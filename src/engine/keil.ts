/**
 * Keil MDK 命令行构建（UV4.exe）。
 *
 * 为什么要在 CMake 之外支持 Keil：国内大量 STM32 项目就是 Keil 工程，重建成 CMake
 * 等于替用户改项目结构。这里只做**不侵入**的事：找到 UV4、按工程里已有的目标构建、
 * 把日志解析成和 CMake 路线同一套诊断（`file:line:col` + Severity + 代码）。
 *
 * 硬规则：
 *  - 不修改工程文件、不改源文件；
 *  - 找不到 UV4 时返回「未安装 + 怎么装」，不是异常；
 *  - 日志里没有 `Program Size` 就不编体积，绝不含糊其辞。
 */

import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { findUvprojx, pickKeilTarget, readKeilProject } from "./uvprojx.js";

import { runStreaming } from "./subprocess-runner.js";
import type { RunOutcome } from "./subprocess-runner.js";
import type { SubprocessService } from "../types.js";

export interface KeilDiagnostic {
  file: string;
  line: number;
  column: number;
  severity: "error" | "warning";
  /** 编译器给的编号（Keil 形如 `#20-D`），没有就是空串。 */
  code: string;
  message: string;
  /** 原文（排查时比结构化字段更可信）。 */
  raw: string;
}

export interface KeilMemory {
  code: number;
  roData: number;
  rwData: number;
  ziData: number;
  /** Code + RO-data + RW-data —— 真正烧进 Flash 的字节数。 */
  flash: number;
  /** RW-data + ZI-data —— 运行时占用的 RAM。 */
  ram: number;
}

export interface KeilBuildReport {
  ok: boolean;
  /** 找不到 UV4 时为 true：这不是构建失败，是环境缺件。 */
  unavailable: boolean;
  projectFile: string;
  target: string;
  command: string;
  args: string[];
  durationMs: number;
  exitCode: number | null;
  diagnostics: KeilDiagnostic[];
  errorCount: number;
  warningCount: number;
  memory: KeilMemory | null;
  /** 产物（.axf/.hex/.bin）路径与大小。 */
  artifacts: { kind: "axf" | "hex" | "bin"; path: string; size: number }[];
  logTail: string;
  message: string;
  notes: string[];
}

/** 找 UV4.exe：环境变量 > 常见安装位置。不猜盘符以外的魔法路径。 */
export function findUv4(binDirs: readonly string[] = []): string | null {
  const candidates: string[] = [];
  for (const key of ["KEIL_UV4", "KEIL_UV4_PATH"]) {
    const value = process.env[key];
    if (typeof value === "string" && value !== "") candidates.push(value);
  }
  for (const key of ["KEIL_ROOT", "KEIL_PATH"]) {
    const value = process.env[key];
    if (typeof value === "string" && value !== "") candidates.push(join(value, "UV4", "UV4.exe"));
  }
  for (const dir of binDirs) candidates.push(join(dir, "UV4.exe"));
  for (const root of ["C:", "D:", "E:", "F:"]) {
    candidates.push(`${root}/Keil_v5/UV4/UV4.exe`);
    candidates.push(`${root}/Keil/UV4/UV4.exe`);
    candidates.push(`${root}/Program Files (x86)/Keil_v5/UV4/UV4.exe`);
    candidates.push(`${root}/Program Files/Keil_v5/UV4/UV4.exe`);
  }
  for (const candidate of candidates) {
    try {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
    } catch {
      /* 继续找下一个 */
    }
  }
  return null;
}

/** UV4 的参数：`-b` 增量构建、`-r` 全量重建、`-t <target>` 选目标、`-j0` 不弹窗、`-o <log>`。 */
export function keilArgv(options: {
  projectFile: string;
  logFile: string;
  target?: string;
  rebuild?: boolean;
}): string[] {
  const argv = [options.rebuild === true ? "-r" : "-b", options.projectFile, "-j0", "-o", options.logFile];
  if (options.target !== undefined && options.target !== "") argv.push("-t", options.target);
  return argv;
}

/**
 * 解析 UV4 的输出/日志。Keil 的两种写法都认：
 *   ..\Core\Src\main.c(67): error:  #20: identifier "x" is undefined
 *   ..\Core\Src\main.c(67): warning:  #177-D: variable "y" was declared but never referenced
 *   Program Size: Code=1234 RO-data=120 RW-data=8 ZI-data=1024
 *   ".\Objects\blink.axf" - 1 Error(s), 2 Warning(s).
 */
export function parseKeilLog(text: string): {
  diagnostics: KeilDiagnostic[];
  errorCount: number;
  warningCount: number;
  memory: KeilMemory | null;
} {
  const diagnostics: KeilDiagnostic[] = [];
  let errorCount = 0;
  let warningCount = 0;
  let memory: KeilMemory | null = null;

  for (const raw of String(text ?? "").split(/\r?\n/u)) {
    const line = raw.replace(/\s+$/u, "");
    const size = /Program Size:\s*Code=(\d+)\s+RO-data=(\d+)\s+RW-data=(\d+)\s+ZI-data=(\d+)/u.exec(line);
    if (size !== null) {
      const code = Number(size[1] ?? "0");
      const roData = Number(size[2] ?? "0");
      const rwData = Number(size[3] ?? "0");
      const ziData = Number(size[4] ?? "0");
      memory = { code, roData, rwData, ziData, flash: code + roData + rwData, ram: rwData + ziData };
      continue;
    }
    const summary = /(\d+)\s+Error\(s\),\s*(\d+)\s+Warning\(s\)/u.exec(line);
    if (summary !== null) {
      errorCount = Number(summary[1] ?? "0");
      warningCount = Number(summary[2] ?? "0");
      continue;
    }
    // 诊断行：文件(行[,列]): severity: #code: message
    const diag = /^\s*(.+?)\((\d+)(?:,\s*(\d+))?\)\s*:\s*(fatal error|error|warning)\s*:\s*(?:#([0-9]+(?:-[A-Za-z]+)?)\s*:\s*)?(.*)$/u.exec(
      line,
    );
    if (diag === null) continue;
    const severity = (diag[4] ?? "").includes("error") ? "error" : "warning";
    diagnostics.push({
      file: (diag[1] ?? "").replace(/\\/gu, "/").trim(),
      line: Number(diag[2] ?? "0"),
      column: diag[3] === undefined ? 0 : Number(diag[3]),
      severity,
      code: diag[5] ?? "",
      message: (diag[6] ?? "").trim(),
      raw: line.trim(),
    });
  }
  // 汇总行的数字比逐行扫描更权威（可能只打印了汇总），但逐行扫描更细。
  const counted = diagnostics.filter((item) => item.severity === "error").length;
  const countedWarnings = diagnostics.filter((item) => item.severity === "warning").length;
  return {
    diagnostics,
    errorCount: Math.max(errorCount, counted),
    warningCount: Math.max(warningCount, countedWarnings),
    memory,
  };
}

function collectArtifacts(
  target: { outputDir: string; outputName: string },
  projectDir: string,
): KeilBuildReport["artifacts"] {
  const out: KeilBuildReport["artifacts"] = [];
  const dir = target.outputDir === "" ? join(projectDir, "Objects") : join(projectDir, target.outputDir);
  const base = target.outputName === "" ? "" : target.outputName;
  if (base === "") return out;
  for (const kind of ["axf", "hex", "bin"] as const) {
    const path = join(dir, `${base}.${kind}`);
    try {
      const info = statSync(path);
      if (info.isFile()) out.push({ kind, path, size: info.size });
    } catch {
      /* 没有这个产物就算了 */
    }
  }
  return out;
}

export interface KeilBuildRequest {
  projectDir: string;
  /** 显式 .uvprojx；缺省在工程目录里找。 */
  projectFile?: string;
  target?: string;
  rebuild?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
  binDirs?: string[];
  onProgress?: (line: string) => void;
}

export async function runKeilBuild(
  subprocess: SubprocessService,
  request: KeilBuildRequest,
): Promise<KeilBuildReport> {
  const startedAt = Date.now();
  const uv4 = findUv4(request.binDirs ?? []);
  const empty = (patch: Partial<KeilBuildReport>): KeilBuildReport => ({
    ok: false,
    unavailable: false,
    projectFile: request.projectFile ?? "",
    target: request.target ?? "",
    command: "",
    args: [],
    durationMs: Date.now() - startedAt,
    exitCode: null,
    diagnostics: [],
    errorCount: 0,
    warningCount: 0,
    memory: null,
    artifacts: [],
    logTail: "",
    message: "",
    notes: [],
    ...patch,
  });
  if (uv4 === null) {
    return empty({
      unavailable: true,
      message:
        "没找到 Keil UV4.exe。装了 Keil MDK 的话，把安装根目录写进环境变量 KEIL_ROOT（例如 C:/Keil_v5），或改用 backend:\"cmake\" 走 GCC 路线。",
      notes: ["搜索过：KEIL_UV4 / KEIL_ROOT / <盘>:/Keil_v5/UV4 / <盘>:/Program Files (x86)/Keil_v5/UV4"],
    });
  }

  const projectFile = request.projectFile ?? findUvprojx(request.projectDir);
  if (projectFile === null) {
    return empty({
      message: `在 ${request.projectDir} 里没找到 .uvprojx；Keil 路线需要一个 Keil 工程文件`,
    });
  }
  const logFile = join(request.projectDir, "Objects", "forge-uv4.log");
  const argv = keilArgv({
    projectFile,
    logFile,
    ...(request.target === undefined ? {} : { target: request.target }),
    ...(request.rebuild === undefined ? {} : { rebuild: request.rebuild }),
  });

  const outcome: RunOutcome = await runStreaming(subprocess, {
    argv: [uv4, ...argv],
    cwd: request.projectDir,
    timeoutMs: request.timeoutMs ?? 600_000,
    maxBytes: 2 * 1024 * 1024,
    ...(request.signal === undefined ? {} : { signal: request.signal }),
    ...(request.onProgress === undefined
      ? {}
      : {
          onOutput: (stream, text) => {
            if (stream === "stdout") request.onProgress?.(text);
          },
        }),
  });

  // UV4 的退出码语义与常规工具不同（0 = 无错误，1 = 有警告，≥2 = 有错误），
  // 所以判定以日志为准，退出码只作为附注。
  let logText = `${outcome.stdout}\n${outcome.stderr}`;
  try {
    if (existsSync(logFile)) logText += `\n${readFileSync(logFile, "utf8")}`;
  } catch {
    /* 日志读不出来不影响判定：stdout 里一般也有 */
  }
  const parsed = parseKeilLog(logText);
  const ok = parsed.errorCount === 0 && outcome.spawnError === null;
  const tail = logText.trim().split(/\r?\n/u).slice(-30).join("\n");
  const notes: string[] = [];
  if (outcome.spawnError !== null) notes.push(`启动 UV4 失败：${outcome.spawnError}`);
  if (outcome.timedOut) notes.push("UV4 超时被终止");
  if (parsed.memory !== null) {
    notes.push(
      `体积：Flash ${String(parsed.memory.flash)} B（Code ${String(parsed.memory.code)} + RO ${String(parsed.memory.roData)} + RW ${String(parsed.memory.rwData)}），RAM ${String(parsed.memory.ram)} B`,
    );
  } else {
    notes.push("日志里没有 Program Size 行：这次没有可用的体积数据（不猜）");
  }
  const project = projectFile === null ? null : readKeilProject(projectFile);
  const target = project === null ? null : pickKeilTarget(project, request.target);
  const artifacts = collectArtifacts(
    { outputDir: target?.outputDir ?? "", outputName: target?.outputName ?? "" },
    request.projectDir,
  );
  return {
    ok,
    unavailable: false,
    projectFile,
    target: request.target ?? "",
    command: uv4,
    args: argv,
    durationMs: Date.now() - startedAt,
    exitCode: outcome.exitCode,
    diagnostics: parsed.diagnostics,
    errorCount: parsed.errorCount,
    warningCount: parsed.warningCount,
    memory: parsed.memory,
    artifacts,
    logTail: tail,
    message: ok
      ? `Keil 构建完成（${String(parsed.warningCount)} 条警告）`
      : `Keil 构建失败：${String(parsed.errorCount)} 个错误`,
    notes,
  };
}
