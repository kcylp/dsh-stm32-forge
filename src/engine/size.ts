/**
 * 构建间体积差：把「这次比上次多了多少字节」变成可核对的数字。
 *
 * 为什么不做成另一个工具：体积差本身没有独立价值，它的价值在于**和别的事实放一起看**
 * ——工程卡（芯片容量、当前占用）、符号表（谁最占）、诊断（容量溢出）。所以这里只提供
 * 「记录 + 读回 + 算差」三个纯函数，由工程卡与构建流程调用。
 *
 * 存放位置：`<工程>/.stm32-forge/size.json`（与 .ioc 基线、证据目录同级，已被 .gitignore 覆盖）。
 * 只留最近一次：历史体积属于 CI 的活，插件里留一份"上一次"就够回答"刚改的这行代码贵不贵"。
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface SizeSnapshot {
  /** ISO 时间。 */
  at: string;
  flash: number;
  ram: number;
  /** 产物的文件名（不是完整路径：换机器/换目录不该让差值为空）。 */
  artifact: string;
  /** 产物字节数（刷入文件大小，和 image.flash 不是一回事：后者按 section flags 估算）。 */
  artifactBytes: number;
}

export interface SizeDelta {
  /** 有上一次记录时为 true；第一次记录没有可比的基线。 */
  hasBaseline: boolean;
  flash: number;
  ram: number;
  previous: SizeSnapshot | null;
  current: SizeSnapshot;
  /** 给人/模型读的一句话（含正负号）。 */
  summary: string;
}

export const SIZE_RELATIVE_PATH = join(".stm32-forge", "size.json");

export function sizePath(projectDir: string): string {
  return join(projectDir, SIZE_RELATIVE_PATH);
}

/** 读上次的体积快照。文件不存在/损坏一律当作"没有基线"，不抛异常。 */
export function readSizeSnapshot(projectDir: string): SizeSnapshot | null {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(sizePath(projectDir), "utf8")) as unknown;
  } catch {
    return null;
  }
  if (raw === null || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const flash = record["flash"];
  const ram = record["ram"];
  if (typeof flash !== "number" || typeof ram !== "number") return null;
  return {
    at: typeof record["at"] === "string" ? record["at"] : "",
    flash,
    ram,
    artifact: typeof record["artifact"] === "string" ? record["artifact"] : "",
    artifactBytes: typeof record["artifactBytes"] === "number" ? record["artifactBytes"] : 0,
  };
}

function signed(value: number): string {
  if (value === 0) return "±0";
  return value > 0 ? `+${String(value)}` : String(value);
}

function percent(delta: number, base: number): string {
  if (base <= 0) return "";
  const ratio = (delta / base) * 100;
  return `${ratio > 0 ? "+" : ""}${ratio.toFixed(2)}%`;
}

/** 记录一次体积并给出与上次的差。 */
export function recordSize(
  projectDir: string,
  next: { flash: number; ram: number; artifact?: string; artifactBytes?: number; at?: string },
): SizeDelta {
  const previous = readSizeSnapshot(projectDir);
  const current: SizeSnapshot = {
    at: next.at ?? new Date().toISOString(),
    flash: Math.max(0, Math.round(next.flash)),
    ram: Math.max(0, Math.round(next.ram)),
    artifact: next.artifact ?? "",
    artifactBytes: Math.max(0, Math.round(next.artifactBytes ?? 0)),
  };
  try {
    mkdirSync(join(projectDir, ".stm32-forge"), { recursive: true });
    writeFileSync(sizePath(projectDir), `${JSON.stringify(current, null, 2)}\n`, "utf8");
  } catch {
    /* 写不了快照不影响构建结果：差值为"没有基线"即可。 */
  }
  if (previous === null) {
    return {
      hasBaseline: false,
      flash: 0,
      ram: 0,
      previous: null,
      current,
      summary: `体积基线已记录：Flash ${String(current.flash)} B / RAM ${String(current.ram)} B（下次构建就能给差值）`,
    };
  }
  const flash = current.flash - previous.flash;
  const ram = current.ram - previous.ram;
  const parts: string[] = [`Flash ${signed(flash)} B`];
  const flashPct = percent(flash, previous.flash);
  if (flashPct !== "") parts[0] += `（${flashPct}）`;
  parts.push(`RAM ${signed(ram)} B`);
  const ramPct = percent(ram, previous.ram);
  if (ramPct !== "") parts[1] += `（${ramPct}）`;
  return {
    hasBaseline: true,
    flash,
    ram,
    previous,
    current,
    summary: `体积相对上次：${parts.join("，")}（上次 Flash ${String(previous.flash)} B / RAM ${String(previous.ram)} B${previous.at === "" ? "" : "，" + previous.at}）`,
  };
}

/** 只算差、不写盘（读旧卡对比时用）。 */
export function diffSize(previous: SizeSnapshot | null, current: { flash: number; ram: number }): string {
  if (previous === null) return "";
  return `体积相对上次：Flash ${signed(current.flash - previous.flash)} B，RAM ${signed(current.ram - previous.ram)} B`;
}
