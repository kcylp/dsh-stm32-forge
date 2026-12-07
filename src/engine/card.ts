/**
 * 工程卡：把「这个工程到底是什么」写成一份**与工具链无关**的 JSON。
 *
 * 为什么需要它：换一个会话、换一个模型、换一个人接手，第一件事都是重新猜——
 * 什么芯片、Flash 多大、哪些外设在用、烧的是哪个产物、CE 用的是 Keil 还是 CMake。
 * 猜错的代价很实在（烧错芯片、按错的容量估算、跑错构建后端）。工程卡把这些**事实**
 * 落成一份文件，工具读它而不是各自再猜一遍。
 *
 * 设计约束（这几条就是"取其精华"的部分，来自 airls 的 0.5.0 工程卡）：
 *  1. **工具链无关**：不写 "cmake 3.31 / arm-none-eabi-gcc 13.3" 这种会过期的字符串，
 *     只写「构建系统是哪一种 + 工程文件在哪」；
 *  2. **读要宽容**：未知字段原样保留（`extra`），别的版本/别的插件写的卡不能被我们
 *     一写就抹掉；
 *  3. **事实来自证据**：每个字段都能指回 `.ioc` 的键、源码里的调用、或产物的字节数；
 *  4. **能力清单用人话**：`capabilities` 是给人和模型读的（"串口通信"），
 *     不是给编译器读的（"USART1"），但每一条都带 evidence。
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join, relative } from "node:path";

import { findChipFact } from "../data/device-facts.js";
import { readProjectFamily } from "../data/family.js";
import { sha256OfPath } from "./artifacts.js";
import { findIocFile } from "./generate.js";
import { summarizeIoc } from "./ioc.js";
import type { IocSummary } from "./ioc.js";
import { findSymbolSource, loadSymbolFile } from "./symbols.js";

export const CARD_SCHEMA = "dsh-mcu/2";
/** 卡片默认落在工程的 `dsh/mcu.json`（与 dsh-ecad 交换事实用的约定位置）。 */
export const CARD_RELATIVE_PATH = join("dsh", "mcu.json");

export interface CardCapability {
  /** 稳定 id（uart / i2c / spi / tim / adc / gpio-out …），脚本按它匹配。 */
  id: string;
  /** 人话（中文）；模型读这一条就够判断"这个固件能干什么"。 */
  title: string;
  /** 证据：`.ioc` 的键或源码里的调用原文。 */
  evidence: string[];
}

export interface CardPin {
  pin: string;
  signal: string;
  label: string;
  mode: string;
}

export interface CardArtifact {
  kind: string;
  path: string;
  size: number;
}

export interface McuCard {
  schema: string;
  generatedAt: string;
  projectDir: string;
  ioc: { path: string; sha256: string } | null;
  device: {
    cpn: string;
    family: string;
    core: string;
    packageName: string;
    pinCount: number;
    flashStart: number;
    flashBytes: number;
    ramStart: number;
    ramBytes: number;
  } | null;
  clock: { sysclkHz: number | null; ahbHz: number | null; apb1Hz: number | null; apb2Hz: number | null; source: string } | null;
  debug: { serialWire: boolean; pins: string[] };
  pins: CardPin[];
  peripherals: string[];
  interrupts: string[];
  build: {
    /** cmake | keil | unknown —— 只说种类，不写版本。 */
    kind: "cmake" | "keil" | "unknown";
    /** 工程文件（CMakeLists.txt / *.uvprojx），相对工程目录。 */
    projectFile: string;
    /** 产物目录（相对工程目录），没有就是空串。 */
    outputDir: string;
  };
  artifacts: CardArtifact[];
  /** 镜像体积（来自符号表 or 构建产物），没有就 null。 */
  image: { flash: number; ram: number } | null;
  capabilities: CardCapability[];
  warnings: string[];
  /** 读进来时保留的未知字段（别的版本/别的插件写的）。 */
  extra?: Record<string, unknown>;
}

const CAPABILITY_RULES: { id: string; title: string; peripheral: RegExp; hal: RegExp }[] = [
  { id: "uart", title: "串口通信（UART/USART）", peripheral: /^(USART|UART|LPUART)\d$/u, hal: /HAL_(?:UART|USART)_[A-Za-z]+/u },
  { id: "i2c", title: "I2C 总线（传感器 / EEPROM 等）", peripheral: /^I2C\d$/u, hal: /HAL_I2C_[A-Za-z]+/u },
  { id: "spi", title: "SPI 总线（显示屏 / Flash 等）", peripheral: /^SPI\d$/u, hal: /HAL_SPI_[A-Za-z]+/u },
  { id: "tim", title: "定时器 / PWM 输出", peripheral: /^(TIM|HRTIM)\d+$/u, hal: /HAL_TIM_[A-Za-z]+/u },
  { id: "adc", title: "模拟量采样（ADC）", peripheral: /^ADC\d$/u, hal: /HAL_ADC_[A-Za-z]+/u },
  { id: "dac", title: "模拟量输出（DAC）", peripheral: /^DAC\d?$/u, hal: /HAL_DAC_[A-Za-z]+/u },
  { id: "can", title: "CAN 总线", peripheral: /^(CAN|FDCAN)\d$/u, hal: /HAL_(?:CAN|FDCAN)_[A-Za-z]+/u },
  { id: "usb", title: "USB 设备 / 主机", peripheral: /^USB/u, hal: /HAL_(?:PCD|HCD)_[A-Za-z]+/u },
  { id: "rtc", title: "实时时钟（RTC）", peripheral: /^RTC$/u, hal: /HAL_RTC_[A-Za-z]+/u },
  { id: "wdg", title: "看门狗", peripheral: /^(IWDG|WWDG)$/u, hal: /HAL_(?:IWDG|WWDG)_[A-Za-z]+/u },
];

const SKIP_DIRS = /^(\.git|node_modules|build|Build|Objects|Listings|Drivers|Middlewares|\.stm32-forge|cmake|docs)$/u;

function listSources(projectDir: string, limit = 400): string[] {
  const out: string[] = [];
  const walk = (dir: string, depth: number): void => {
    if (depth > 5 || out.length >= limit) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (out.length >= limit) return;
      if (entry.isDirectory()) {
        if (SKIP_DIRS.test(entry.name)) continue;
        walk(join(dir, entry.name), depth + 1);
        continue;
      }
      if (/\.(c|h|cc|cpp)$/u.test(entry.name)) out.push(join(dir, entry.name));
    }
  };
  walk(projectDir, 0);
  return out;
}

function scanHalCalls(projectDir: string): Map<string, string[]> {
  const hits = new Map<string, string[]>();
  for (const file of listSources(projectDir)) {
    let text: string;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    const rel = relative(projectDir, file).replace(/\\/gu, "/");
    for (const rule of CAPABILITY_RULES) {
      const match = rule.hal.exec(text);
      if (match === null) continue;
      const list = hits.get(rule.id) ?? [];
      if (list.length < 3) list.push(`${rel}: ${match[0]}`);
      hits.set(rule.id, list);
    }
  }
  return hits;
}

function detectBuild(projectDir: string): McuCard["build"] {
  const hasCmake = existsSync(join(projectDir, "CMakeLists.txt"));
  const uvprojx = ((): string => {
    const stack = [projectDir];
    for (let guard = 0; guard < 200 && stack.length > 0; guard += 1) {
      const dir = stack.pop();
      if (dir === undefined) break;
      let entries;
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (entry.isDirectory()) {
          if (SKIP_DIRS.test(entry.name)) continue;
          stack.push(join(dir, entry.name));
          continue;
        }
        if (/\.uvprojx$/iu.test(entry.name)) return join(dir, entry.name);
      }
    }
    return "";
  })();
  if (hasCmake) {
    return { kind: "cmake", projectFile: "CMakeLists.txt", outputDir: existsSync(join(projectDir, "build")) ? "build" : "" };
  }
  if (uvprojx !== "") {
    return {
      kind: "keil",
      projectFile: relative(projectDir, uvprojx).replace(/\\/gu, "/"),
      outputDir: existsSync(join(projectDir, "Objects")) ? "Objects" : "",
    };
  }
  return { kind: "unknown", projectFile: "", outputDir: "" };
}

function collectArtifacts(projectDir: string): CardArtifact[] {
  const out: CardArtifact[] = [];
  const walk = (dir: string, depth: number): void => {
    if (depth > 3 || out.length >= 12) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (out.length >= 12) return;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.test(entry.name)) continue;
        walk(full, depth + 1);
        continue;
      }
      const kind = /\.(elf|axf|hex|bin)$/iu.exec(entry.name)?.[1]?.toLowerCase();
      if (kind === undefined) continue;
      try {
        const info = statSync(full);
        out.push({ kind, path: relative(projectDir, full).replace(/\\/gu, "/"), size: info.size });
      } catch {
        /* 忽略读不到的 */
      }
    }
  };
  walk(projectDir, 0);
  return out;
}

function capabilitiesOf(summary: IocSummary | null, projectDir: string): CardCapability[] {
  const hal = scanHalCalls(projectDir);
  const caps: CardCapability[] = [];
  const peripherals = summary?.peripherals ?? [];
  for (const rule of CAPABILITY_RULES) {
    const evidence: string[] = [];
    for (const peripheral of peripherals) {
      if (rule.peripheral.test(peripheral)) evidence.push(`.ioc: ${peripheral}`);
    }
    for (const hit of hal.get(rule.id) ?? []) evidence.push(`源码: ${hit}`);
    if (evidence.length === 0) continue;
    caps.push({ id: rule.id, title: rule.title, evidence });
  }
  // GPIO：输出/输入分开数，只有 .ioc 有据可查（源码里的 HAL_GPIO_WritePin 不区分方向）。
  const outputs = (summary?.pins ?? []).filter((pin) => /GPIO_Output/u.test(pin.mode));
  const inputs = (summary?.pins ?? []).filter((pin) => /GPIO_Input/u.test(pin.mode) || /GPIO_EXTI/u.test(pin.mode));
  if (outputs.length > 0) {
    caps.push({
      id: "gpio-out",
      title: `数字输出（${String(outputs.length)} 个）`,
      evidence: outputs.slice(0, 6).map((pin) => `.ioc: ${pin.pin} → ${pin.label === "" ? pin.signal : pin.label}`),
    });
  }
  if (inputs.length > 0) {
    caps.push({
      id: "gpio-in",
      title: `数字输入 / 外部中断（${String(inputs.length)} 个）`,
      evidence: inputs.slice(0, 6).map((pin) => `.ioc: ${pin.pin} → ${pin.label === "" ? pin.signal : pin.label}`),
    });
  }
  return caps;
}

export interface BuildCardOptions {
  /** 覆盖生成时间（测试用）。 */
  now?: Date;
  /** 当前时间字符串（测试用）。 */
  generatedAt?: string;
}

/** 采集事实并生成卡片。纯读：不写盘、不改工程。 */
export function buildCard(projectDir: string, options: BuildCardOptions = {}): McuCard {
  const iocFile = findIocFile(projectDir);
  let summary: IocSummary | null = null;
  if (iocFile !== null) {
    try {
      summary = summarizeIoc(readFileSync(iocFile, "utf8"), iocFile);
    } catch {
      summary = null;
    }
  }
  const cpn = summary?.mcu.cpn ?? "";
  const facts = cpn === "" ? null : findChipFact(cpn);
  const family = readProjectFamily(projectDir);
  const symbolFile = findSymbolSource(projectDir);
  const symbols = symbolFile === null ? null : loadSymbolFile(symbolFile);
  const build = detectBuild(projectDir);
  const warnings: string[] = [];

  if (summary === null) warnings.push("工程里没有 .ioc（或读不出来）：芯片与引脚事实缺失，卡里对应字段为空");
  if (facts === null && cpn !== "") warnings.push(`内置设备库里没有 ${cpn}：Flash/RAM 容量按 0 记，别拿这个填链接脚本`);
  if (symbols?.image == null) warnings.push("没有可用的符号表：image 字段为空（先构建一次）");

  const card: McuCard = {
    schema: CARD_SCHEMA,
    generatedAt: options.generatedAt ?? (options.now ?? new Date()).toISOString(),
    projectDir,
    ioc:
      iocFile === null
        ? null
        : { path: basename(iocFile), sha256: sha256OfPath(iocFile) },
    device:
      cpn === ""
        ? null
        : {
            cpn,
            family: family?.id ?? summary?.mcu.family ?? "",
            core: family?.core ?? "",
            packageName: facts?.packageName ?? summary?.mcu.package ?? "",
            pinCount: facts?.pinCount ?? 0,
            flashStart: 0x08000000,
            flashBytes: facts?.flashBytes ?? 0,
            ramStart: 0x20000000,
            ramBytes: facts?.ramBytes ?? 0,
          },
    clock:
      summary === null
        ? null
        : {
            sysclkHz: summary.clocks.sysclkHz,
            ahbHz: summary.clocks.ahbHz,
            apb1Hz: summary.clocks.apb1Hz,
            apb2Hz: summary.clocks.apb2Hz,
            source: summary.clocks.sysclkSource,
          },
    debug: {
      serialWire: summary?.debug.serialWire ?? false,
      pins: summary?.debug.pins ?? [],
    },
    pins: (summary?.pins ?? []).map((pin) => ({ pin: pin.pin, signal: pin.signal, label: pin.label, mode: pin.mode })),
    peripherals: summary?.peripherals ?? [],
    interrupts: summary?.nvicEnabled ?? [],
    build,
    artifacts: collectArtifacts(projectDir),
    image: symbols?.image ?? null,
    capabilities: capabilitiesOf(summary, projectDir),
    warnings,
  };
  return card;
}

export function cardPath(projectDir: string): string {
  return join(projectDir, CARD_RELATIVE_PATH);
}

/** 读卡片：宽容（缺字段补默认、未知字段进 extra），读不出就 null。 */
export function readCard(file: string): McuCard | null {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8")) as unknown;
  } catch {
    return null;
  }
  if (raw === null || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const known = new Set([
    "schema",
    "generatedAt",
    "projectDir",
    "ioc",
    "device",
    "clock",
    "debug",
    "pins",
    "peripherals",
    "interrupts",
    "build",
    "artifacts",
    "image",
    "capabilities",
    "warnings",
  ]);
  const extra: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (!known.has(key)) extra[key] = value;
  }
  const card = record as unknown as McuCard;
  if (Object.keys(extra).length > 0) card.extra = extra;
  return card;
}

export function writeCard(projectDir: string, card: McuCard): { path: string; bytes: number } {
  const path = cardPath(projectDir);
  mkdirSync(join(projectDir, "dsh"), { recursive: true });
  // extra 里的键要**摊平**回顶层：JSON 里不该出现 `"extra": {...}` 这一层，
  // 否则别的工具读我们的卡会看到"嵌套的陌生字段"，写回时越套越深。
  const { extra, ...known } = card;
  const payload: Record<string, unknown> = { ...known };
  if (extra !== undefined) {
    for (const [key, value] of Object.entries(extra)) {
      if (key in payload) continue;
      payload[key] = value;
    }
  }
  const text = `${JSON.stringify(payload, null, 2)}\n`;
  writeFileSync(path, text, "utf8");
  return { path, bytes: Buffer.byteLength(text, "utf8") };
}

/** 两张卡的差异（换芯片/换构建后端时，先看清变了什么再决定要不要重新生成）。 */
export function diffCards(previous: McuCard, next: McuCard): string[] {
  const changes: string[] = [];
  const push = (label: string, a: unknown, b: unknown): void => {
    const left = JSON.stringify(a);
    const right = JSON.stringify(b);
    if (left !== right) changes.push(`${label}: ${left} → ${right}`);
  };
  push("芯片", previous.device?.cpn ?? null, next.device?.cpn ?? null);
  push("Flash 字节", previous.device?.flashBytes ?? null, next.device?.flashBytes ?? null);
  push("RAM 字节", previous.device?.ramBytes ?? null, next.device?.ramBytes ?? null);
  push("SYSCLK", previous.clock?.sysclkHz ?? null, next.clock?.sysclkHz ?? null);
  push("构建系统", previous.build.kind, next.build.kind);
  push("外设", previous.peripherals, next.peripherals);
  push("能力", previous.capabilities.map((item) => item.id), next.capabilities.map((item) => item.id));
  push(".ioc 指纹", previous.ioc?.sha256 ?? null, next.ioc?.sha256 ?? null);
  return changes;
}
