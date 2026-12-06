// 一次性补丁脚本：把 Keil（UV4）后端接进 engine/build.ts。
import { readFileSync, writeFileSync } from "node:fs";

const path = "src/engine/build.ts";
let text = readFileSync(path, "utf8");
const before = text.length;

function replaceOnce(from, to, label) {
  if (!text.includes(from)) {
    console.error(`MISS: ${label}`);
    process.exitCode = 1;
    return;
  }
  text = text.replace(from, to);
  console.log(`ok: ${label}`);
}

// 1) 导入 keil 引擎
replaceOnce(
  'import type { SubprocessService } from "../types.js";',
  'import type { SubprocessService } from "../types.js";\nimport { runKeilBuild } from "./keil.js";\nimport type { KeilBuildReport } from "./keil.js";',
  "import keil engine",
);

// 2) BuildRequest 增加 backend
replaceOnce(
  "export interface BuildRequest {\n  projectDir: string;",
  [
    "export interface BuildRequest {",
    "  projectDir: string;",
    '  /**',
    '   * 构建后端：cmake（默认，GCC + CMake/Ninja）、keil（Keil MDK 的 UV4 命令行）、',
    '   * auto（工程里有 .uvprojx 且没有 CMakeLists.txt 时走 keil，否则 cmake）。',
    "   */",
    '  backend?: "cmake" | "keil" | "auto";',
  ].join("\n"),
  "BuildRequest.backend",
);

// 3) 在 runBuild 前插入 keil 路径与映射函数
const keilFn = `/**
 * Keil 报告 → 统一 BuildReport。
 *
 * 映射规则只有一条：**别丢证据**。诊断原文进 errors（保留 file:line:col），
 * 体积按 Keil 的 Program Size 折算成 Flash/RAM 两条——没有芯片总容量时不编百分比。
 */
function keilToBuildReport(projectDir: string, report: KeilBuildReport): BuildReport {
  const errors = report.diagnostics
    .filter((item) => item.severity === "error")
    .map((item) => \`\${item.file}:\${String(item.line)}:\${String(item.column)}: \${item.code === "" ? "" : \`[\${item.code}] \`}\${item.message}\`);
  const memoryUsage: MemoryUsage[] = [];
  if (report.memory !== null) {
    for (const [region, usedBytes, raw] of [
      ["Flash", report.memory.flash, \`Code=\${String(report.memory.code)} RO=\${String(report.memory.roData)} RW=\${String(report.memory.rwData)}\`],
      ["RAM", report.memory.ram, \`RW=\${String(report.memory.rwData)} ZI=\${String(report.memory.ziData)}\`],
    ] as const) {
      memoryUsage.push({ region, usedBytes, totalBytes: 0, percent: 0, raw });
    }
  }
  const axf = report.artifacts.find((item) => item.kind === "axf");
  const notes = [...report.notes];
  if (report.memory !== null) notes.push("Keil 的体积按 Program Size 折算；totalBytes 为 0 表示没有芯片容量数据，所以不给百分比");
  if (report.diagnostics.length > 0) {
    notes.push(\`第一条诊断：\${report.diagnostics[0].raw}\`);
  }
  return {
    ok: report.ok,
    projectDir,
    buildDir: report.projectFile === "" ? "" : report.projectFile.replace(/[^/\\\\]*$/u, ""),
    command: [report.command, ...report.args].join(" "),
    durationMs: report.durationMs,
    ...(report.exitCode === null ? {} : { exitCode: report.exitCode }),
    errors,
    warningCount: report.warningCount,
    memoryUsage,
    ...(axf === undefined ? {} : { elf: { path: axf.path, size: axf.size, mtimeMs: 0 } }),
    message: report.message,
    logTail: report.logTail,
    notes,
  };
}

export async function runBuild(`;

replaceOnce(
  "export async function runBuild(subprocess: SubprocessService, request: BuildRequest): Promise<BuildReport> {",
  keilFn + "subprocess: SubprocessService, request: BuildRequest): Promise<BuildReport> {",
  "insert keilToBuildReport",
);

// 4) runBuild 里分流
replaceOnce(
  "export async function runBuild(subprocess: SubprocessService, request: BuildRequest): Promise<BuildReport> {\n",
  [
    "export async function runBuild(subprocess: SubprocessService, request: BuildRequest): Promise<BuildReport> {",
    "  const backend = request.backend ?? \"cmake\";",
    "  const keilProject = backend === \"cmake\" ? null : findUvprojx(request.projectDir);",
    "  const wantsKeil = backend === \"keil\" || (backend === \"auto\" && keilProject !== null && !existsSync(join(request.projectDir, \"CMakeLists.txt\")));",
    "  if (wantsKeil) {",
    "    const report = await runKeilBuild(subprocess, {",
    "      projectDir: request.projectDir,",
    "      ...(request.target === undefined ? {} : { target: request.target }),",
    "      ...(request.clean === true ? { rebuild: true } : {}),",
    "      ...(request.timeoutMs === undefined ? {} : { timeoutMs: request.timeoutMs }),",
    "      ...(request.signal === undefined ? {} : { signal: request.signal }),",
    "      ...(request.binDirs === undefined ? {} : { binDirs: request.binDirs }),",
    "      ...(request.onProgress === undefined ? {} : { onProgress: request.onProgress }),",
    "    });",
    "    return keilToBuildReport(request.projectDir, report);",
    "  }",
    "",
  ].join("\n"),
  "runBuild branch",
);

// 5) 需要 findUvprojx 与 existsSync/join
replaceOnce(
  'import { runKeilBuild } from "./keil.js";',
  'import { findUvprojx } from "./uvprojx.js";\nimport { runKeilBuild } from "./keil.js";',
  "import findUvprojx",
);

writeFileSync(path, text, "utf8");
console.log(`build.ts: ${before} -> ${text.length} bytes`);
