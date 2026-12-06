// 一次性补丁脚本：把 J-Link 后端接进 engine/flash.ts。
// 用 Node 做字符串替换（PowerShell 的 here-string 在这条命令里被解析器吃掉了）。
import { readFileSync, writeFileSync } from "node:fs";

const path = "src/engine/flash.ts";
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

replaceOnce(
  'export type FlashBackend = "auto" | "openocd" | "cubeprogrammer";',
  'export type FlashBackend = "auto" | "openocd" | "cubeprogrammer" | "jlink";',
  "backend union",
);

replaceOnce(
  "export interface FlashRequest {\n  projectDir: string;",
  [
    "export interface FlashRequest {",
    "  projectDir: string;",
    "  /** jlink 后端专用：目标芯片（例如 STM32F103C8）。缺省从 .ioc 的 Mcu.CPN 读。 */",
    "  device?: string;",
    "  /** jlink 后端专用：接口速度 kHz（默认 4000）。 */",
    "  speedKHz?: number;",
  ].join("\n"),
  "FlashRequest fields",
);

const jlinkFn = `/**
 * jlink 后端：走 SEGGER Commander，判定以它自己的输出为准。
 *
 * 单独成函数而不是塞进 runFlash：openocd 那条路要为「探针类型 / interface 选择 /
 * 驱动不匹配重试」做一堆判断，J-Link 不需要这些，混在一起只会让两条路互相污染。
 */
async function runJlinkPath(
  subprocess: SubprocessService,
  request: FlashRequest,
): Promise<FlashReport> {
  const projectDir = resolve(request.projectDir);
  const elfResolution = resolveElf(projectDir, request);
  const empty = (patch: Partial<FlashReport>): FlashReport => ({
    ok: false,
    projectDir,
    elfPath: elfResolution.elf ?? "",
    elfSize: 0,
    command: "",
    args: [],
    configs: [],
    durationMs: 0,
    programmed: false,
    verified: false,
    probeError: null,
    errors: [],
    message: "",
    logTail: "",
    notes: [elfResolution.note],
    ...patch,
  });
  if (elfResolution.elf === null) {
    return empty({ message: "没找到可烧录的产物（.elf/.hex/.bin）：先跑一次 stm32_build" });
  }
  let device = request.device ?? "";
  if (device === "") {
    try {
      const iocFile = findIocFile(projectDir);
      const text = iocFile === null ? "" : readFileSync(iocFile, "utf8");
      device = /^Mcu\\.CPN=(.+)$/mu.exec(text)?.[1]?.trim() ?? "";
    } catch {
      device = "";
    }
  }
  if (device === "") {
    return empty({ message: "jlink 后端需要目标芯片名：.ioc 里没有 Mcu.CPN 时请在调用里传 device" });
  }
  let elfSize = 0;
  try {
    elfSize = statSync(elfResolution.elf).size;
  } catch {
    elfSize = 0;
  }
  const result = await runJlinkFlash(subprocess, {
    projectDir,
    device,
    file: elfResolution.elf,
    ...(request.speedKHz === undefined ? {} : { speed: request.speedKHz }),
    ...(request.signal === undefined ? {} : { signal: request.signal }),
  });
  return {
    ok: result.ok,
    projectDir,
    elfPath: elfResolution.elf,
    elfSize,
    command: result.command,
    args: result.args,
    configs: result.scriptPath === "" ? [] : [result.scriptPath],
    durationMs: result.durationMs,
    ...(result.exitCode === null ? {} : { exitCode: result.exitCode }),
    programmed: result.programmed,
    verified: result.verified,
    probeError: result.unavailable
      ? makeProbeError("no-probe", ["没有安装 SEGGER J-Link 命令行"], result.message)
      : null,
    errors: result.errors,
    message: result.message,
    logTail: result.logTail,
    notes: [...result.notes, elfResolution.note],
  };
}

export async function runFlash(`;

replaceOnce(
  "export async function runFlash(subprocess: SubprocessService, request: FlashRequest): Promise<FlashReport> {",
  jlinkFn + "subprocess: SubprocessService, request: FlashRequest): Promise<FlashReport> {",
  "insert runJlinkPath",
);

replaceOnce(
  '  const backend: FlashBackend = request.backend ?? "auto";\n  const hasProjectCfg',
  '  const backend: FlashBackend = request.backend ?? "auto";\n  // jlink 后端自己判定一切（不探测 openocd、不看 interface 配置），提前分流。\n  if (backend === "jlink") return runJlinkPath(subprocess, request);\n  const hasProjectCfg',
  "runFlash branch",
);

replaceOnce(
  'import { runStreaming } from "./subprocess-runner.js";',
  'import { runJlinkFlash } from "./jlink.js";\nimport { runStreaming } from "./subprocess-runner.js";',
  "import jlink engine",
);

writeFileSync(path, text, "utf8");
console.log(`flash.ts: ${before} -> ${text.length} bytes`);
