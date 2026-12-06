/**
 * 符号表：ELF / Keil armlink map / GNU ld map / nm 输出。
 *
 * 为什么需要它：模型看不到板子，也看不懂 0x08000c4c 是哪一行代码。把「地址 ↔ 函数名 ↔
 * 体积」变成结构化数据后，`stm32_stack` 能把 `#0  0x08000c4c in ??` 翻译成
 * `main+0x1c (Core/Src/main.c:67)`，`stm32_build` 能说「这次比上次多了 132 字节，
 * 全在 main 里」。
 *
 * 来源：Lylgj/dsh-stm32-toolkit 的 symbols.js（MIT，Copyright (c) 2026 Lylgj），
 * 按本项目的分层重写为 TypeScript，并补上：
 *  - ELF 的 Flash/RAM 估算（按 section flags，而不是猜段名）；
 *  - 按 mtime 缓存（一次构建后会连续被问十几次）；
 *  - 解析失败一律返回 null，不抛异常（符号不是必需品）。
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import type { Dirent } from "node:fs";
import { basename, extname, join } from "node:path";

export type SymbolKind = "FUNC" | "OBJECT" | "OTHER" | "unknown";

export interface SymbolEntry {
  name: string;
  address: number;
  size: number;
  kind: SymbolKind;
  /** bind：0=LOCAL 1=GLOBAL 2=WEAK（ELF 的 st_info 高 4 位）。 */
  bind: number;
  /** 归属的 section 名（ELF 里已解析；map/nm 里可能是空串）。 */
  section: string;
  /** 归属的目标文件（map 里有；ELF/nm 里是空串）。 */
  object: string;
}

export interface SymbolSection {
  name: string;
  address: number;
  size: number;
  /** 是否占用 Flash（可执行或只读且已分配）。 */
  flash: boolean;
  /** 是否占用 RAM（可写已分配，含 NOBITS 的 .bss）。 */
  ram: boolean;
}

export interface SymbolLoad {
  source: "elf" | "keil-map" | "gnu-map" | "nm";
  file: string;
  mtime: number;
  symbols: SymbolEntry[];
  sections: SymbolSection[];
  /** 镜像体积估算（字节）；sections 里没有分配信息时为 null。 */
  image: { flash: number; ram: number } | null;
}

const ELF_MAGIC = Buffer.from([0x7f, 0x45, 0x4c, 0x46]);

/** section header 的 type/flags 常量（只用到的几个）。 */
const SHT_SYMTAB = 2;
const SHT_STRTAB = 3;
const SHT_NOBITS = 8;
const SHF_WRITE = 0x1;
const SHF_ALLOC = 0x2;
const SHF_EXECINSTR = 0x4;

const SYMBOL_CACHE = new Map<string, SymbolLoad>();

function readdirSafe(dir: string): Dirent[] {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

function fileStatSafe(file: string): { size: number; mtime: number } | null {
  try {
    const info = statSync(file);
    if (!info.isFile()) return null;
    return { size: info.size, mtime: info.mtimeMs };
  } catch {
    return null;
  }
}

function sectionName(table: Buffer, offset: number): string {
  if (offset < 0 || offset >= table.length) return "";
  const end = table.indexOf(0, offset);
  return table.subarray(offset, end === -1 ? table.length : end).toString("utf8");
}

/**
 * 读 ELF32/ELF64 小端符号表与段表。只认小端——ARM 与 RISC-V 的 STM32 目标都是小端；
 * 大端 ELF 直接返回 null，而不是给出错误的名字。
 */
export function parseElf(data: Buffer): {
  symbols: SymbolEntry[];
  sections: SymbolSection[];
  image: { flash: number; ram: number };
} | null {
  if (data.length < 52) return null;
  if (!data.subarray(0, 4).equals(ELF_MAGIC)) return null;
  const is64 = data[4] === 2;
  const littleEndian = data[5] === 1;
  if (!littleEndian) return null;

  const read = (bytes: number, offset: number): number => {
    if (offset < 0 || offset + bytes > data.length) return 0;
    if (bytes === 2) return data.readUInt16LE(offset);
    if (bytes === 4) return data.readUInt32LE(offset);
    return is64 ? Number(data.readBigUInt64LE(offset)) : data.readUInt32LE(offset);
  };

  const shoff = read(is64 ? 8 : 4, is64 ? 0x28 : 0x20);
  const shentsize = read(2, is64 ? 0x3a : 0x2e);
  const shnum = read(2, is64 ? 0x3c : 0x30);
  const shstrndx = read(2, is64 ? 0x3e : 0x32);
  if (shoff === 0 || shentsize === 0 || shnum === 0) return null;
  if (shoff >= data.length) return null;

  interface RawSection {
    nameOffset: number;
    type: number;
    flags: number;
    address: number;
    offset: number;
    size: number;
    link: number;
    entsize: number;
  }
  const raw: RawSection[] = [];
  for (let index = 0; index < shnum; index += 1) {
    const base = shoff + index * shentsize;
    if (base + shentsize > data.length) break;
    raw.push({
      nameOffset: read(4, base),
      type: read(4, base + 4),
      flags: read(is64 ? 8 : 4, base + (is64 ? 0x8 : 0x8)),
      address: read(is64 ? 8 : 4, base + (is64 ? 0x10 : 0x0c)),
      offset: read(is64 ? 8 : 4, base + (is64 ? 0x18 : 0x10)),
      size: read(is64 ? 8 : 4, base + (is64 ? 0x20 : 0x14)),
      link: read(4, base + (is64 ? 0x28 : 0x18)),
      entsize: read(is64 ? 8 : 4, base + (is64 ? 0x38 : 0x24)),
    });
  }
  if (raw.length === 0) return null;

  const nameTableSection = raw[shstrndx];
  const nameTable =
    nameTableSection === undefined
      ? Buffer.alloc(0)
      : data.subarray(nameTableSection.offset, Math.min(nameTableSection.offset + nameTableSection.size, data.length));

  const sections: SymbolSection[] = [];
  let flash = 0;
  let ram = 0;
  for (const section of raw) {
    if (section.type === 0) continue; // SHT_NULL
    const name = sectionName(nameTable, section.nameOffset);
    const allocated = (section.flags & SHF_ALLOC) !== 0;
    const executable = (section.flags & SHF_EXECINSTR) !== 0;
    const writable = (section.flags & SHF_WRITE) !== 0;
    const nobits = section.type === SHT_NOBITS;
    // .bss 在文件里不占空间（NOBITS），但运行时占 RAM；.data 既占 Flash（LMA）又占 RAM。
    // 所以：占 Flash = 已分配且**在文件里有字节**（text/rodata/data/isr_vector），
    //       占 RAM   = 已分配且**可写或 NOBITS**（data/bss/noinit/ccmram）。
    const isFlash = allocated && !nobits;
    const isRam = allocated && (writable || nobits);
    if (isFlash) flash += section.size;
    if (isRam) ram += section.size;
    sections.push({ name, address: section.address, size: section.size, flash: isFlash, ram: isRam });
  }

  const symtab = raw.find((section) => section.type === SHT_SYMTAB);
  if (symtab === undefined) return { symbols: [], sections, image: { flash, ram } };
  const strtabSection = raw[symtab.link] ?? raw.find((section) => section.type === SHT_STRTAB);
  if (strtabSection === undefined) return { symbols: [], sections, image: { flash, ram } };
  const strtab = data.subarray(strtabSection.offset, Math.min(strtabSection.offset + strtabSection.size, data.length));

  const entrySize = symtab.entsize === 0 ? (is64 ? 24 : 16) : symtab.entsize;
  const count = Math.floor(symtab.size / entrySize);
  const symbols: SymbolEntry[] = [];
  for (let index = 1; index < count; index += 1) {
    // 0 号是保留的空符号，跳过。
    const base = symtab.offset + index * entrySize;
    if (base + entrySize > data.length) break;
    const nameOffset = read(4, base);
    const value = read(is64 ? 8 : 4, base + (is64 ? 0x8 : 0x4));
    const size = read(is64 ? 8 : 4, base + (is64 ? 0x10 : 0x8));
    const info = is64 ? data[base + 4] : data[base + 12];
    const shndx = is64 ? read(2, base + 6) : read(2, base + 14);
    if (info === undefined) continue;
    const name = sectionName(strtab, nameOffset);
    if (name === "") continue;
    const type = info & 0x0f;
    const sectionEntry = raw[shndx];
    symbols.push({
      name,
      address: value,
      size,
      kind: type === 2 ? "FUNC" : type === 1 ? "OBJECT" : "OTHER",
      bind: info >> 4,
      section: sectionEntry === undefined ? "" : sectionName(nameTable, sectionEntry.nameOffset),
      object: "",
    });
  }
  return { symbols, sections, image: { flash, ram } };
}

const KEIL_TYPES = new Set(["Code", "Data", "Zero", "RO", "RW", "ZI", "Thumb Code", "ARM Code", "Number", "Section"]);

/** Keil armlink 的 map：Image Symbol Table 段 + Memory Map 段。 */
export function parseKeilMap(text: string): { symbols: SymbolEntry[]; sections: SymbolSection[] } {
  const symbols: SymbolEntry[] = [];
  const sections: SymbolSection[] = [];
  let mode: "none" | "symbols" | "sections" = "none";
  for (const line of text.split(/\r?\n/u)) {
    const trimmed = line.trim();
    if (/^Image Symbol Table/i.test(trimmed)) {
      mode = "symbols";
      continue;
    }
    if (/^Memory Map of the image/i.test(trimmed)) {
      mode = "sections";
      continue;
    }
    if (/^Image component sizes/i.test(trimmed)) {
      mode = "none";
      continue;
    }
    if (mode === "symbols") {
      // main   0x08000c4d   Thumb Code   132  main.o(.text.main)
      // 类型列是「Code / Thumb Code / ARM Code / Data / Zero / RO / RW / ZI / Number / Section」，
      // 必须显式列举：用 [A-Za-z ]+? 会把 "Code   Thumb Code" 整段吃掉，后面就对不上类型表了。
      const match =
        /^\s*(\S+)\s+(0x[0-9a-fA-F]+)\s+(Thumb Code|ARM Code|Code|Data|Zero|RO|RW|ZI|Number|Section)\s+(\d+)\s+(.*)$/u.exec(
          line,
        );
      if (match === null) continue;
      const kind = (match[3] ?? "").trim();
      if (!KEIL_TYPES.has(kind)) continue;
      const object = (match[5] ?? "").trim();
      const section = /\(([^)]+)\)/u.exec(object)?.[1] ?? "";
      symbols.push({
        name: match[1] ?? "",
        address: Number.parseInt(match[2] ?? "0", 16),
        size: Number(match[4] ?? "0"),
        kind: kind === "Thumb Code" || kind === "ARM Code" || kind === "Code" ? "FUNC" : "OBJECT",
        bind: 1,
        section,
        object,
      });
      continue;
    }
    if (mode === "sections") {
      // 0x08000000   0x00000123   Code   RO   1234    main.o(.text.main)
      const match = /^\s*(0x[0-9a-fA-F]+)\s+(0x[0-9a-fA-F]+)\s+(Code|Data|Zero|RO|RW|ZI)\s+(?:RO|RW|ZI)\s+(\d+)\s+(.*)$/u.exec(line);
      if (match === null) continue;
      const type = match[3] ?? "";
      // 第 5 组是「Section Name + Object」两列：名字只取第一个词，其余算归属目标文件。
      const tail = (match[5] ?? "").trim().split(/\s+/u);
      sections.push({
        address: Number.parseInt(match[1] ?? "0", 16),
        size: Number.parseInt(match[2] ?? "0", 16),
        name: tail[0] ?? "",
        flash: type === "Code" || type === "RO",
        ram: type === "Data" || type === "RW" || type === "ZI" || type === "Zero",
      });
    }
  }
  return { symbols, sections };
}

/** GNU ld 的 map。 */
export function parseGnuMap(text: string): { symbols: SymbolEntry[]; sections: SymbolSection[] } {
  const symbols: SymbolEntry[] = [];
  const sections: SymbolSection[] = [];
  for (const line of text.split(/\r?\n/u)) {
    const section = /^\s*\.(\S+)\s+(0x[0-9a-fA-F]+)\s+(0x[0-9a-fA-F]+)/u.exec(line);
    if (section !== null) {
      const name = section[1] ?? "";
      sections.push({
        name: `.${name}`,
        address: Number.parseInt(section[2] ?? "0", 16),
        size: Number.parseInt(section[3] ?? "0", 16),
        flash: /^(text|rodata|isr_vector|init_array|ARM\.extab)/u.test(name),
        ram: /^(data|bss|noinit|ccmram|ARM\.attributes)/u.test(name),
      });
      continue;
    }
    const symbol = /^\s+(0x[0-9a-fA-F]+)\s+(\S+)$/u.exec(line);
    if (symbol !== null) {
      symbols.push({
        name: symbol[2] ?? "",
        address: Number.parseInt(symbol[1] ?? "0", 16),
        size: 0,
        kind: "unknown",
        bind: 1,
        section: "",
        object: "",
      });
    }
  }
  return { symbols, sections };
}

/** `arm-none-eabi-nm -S` 或裸 `nm` 的输出。 */
export function parseNmOutput(text: string): SymbolEntry[] {
  const symbols: SymbolEntry[] = [];
  for (const line of text.split(/\r?\n/u)) {
    const withSize = /^\s*([0-9a-fA-F]+)\s+([0-9a-fA-F]+)\s+([A-Za-z?])\s+(\S+)\s*$/u.exec(line);
    if (withSize !== null) {
      const letter = withSize[3] ?? "?";
      symbols.push({
        name: withSize[4] ?? "",
        address: Number.parseInt(withSize[1] ?? "0", 16),
        size: Number.parseInt(withSize[2] ?? "0", 16),
        kind: letter === "T" || letter === "t" ? "FUNC" : letter === "D" || letter === "d" || letter === "B" || letter === "b" ? "OBJECT" : "unknown",
        bind: letter === letter.toUpperCase() ? 1 : 0,
        section: "",
        object: "",
      });
      continue;
    }
    const plain = /^\s*([0-9a-fA-F]+)?\s*([A-Za-z?])\s+(\S+)\s*$/u.exec(line);
    if (plain !== null && plain[3] !== undefined && plain[2] !== "type") {
      const letter = plain[2] ?? "?";
      symbols.push({
        name: plain[3],
        address: plain[1] === undefined ? 0 : Number.parseInt(plain[1], 16),
        size: 0,
        kind: letter === "T" || letter === "t" ? "FUNC" : "unknown",
        bind: letter === letter.toUpperCase() ? 1 : 0,
        section: "",
        object: "",
      });
    }
  }
  return symbols;
}

function imageFromSections(sections: readonly SymbolSection[]): { flash: number; ram: number } | null {
  if (sections.length === 0) return null;
  let flash = 0;
  let ram = 0;
  for (const section of sections) {
    if (section.flash) flash += section.size;
    if (section.ram) ram += section.size;
  }
  return { flash, ram };
}

function describe(file: string): string {
  return basename(file);
}

/** 解析一个明确的文件（.elf/.axf/.map）。失败返回 null，并说明原因给调用方去拼。 */
export function loadSymbolFile(file: string): SymbolLoad | null {
  const info = fileStatSafe(file);
  if (info === null) return null;
  const cached = SYMBOL_CACHE.get(file);
  if (cached !== undefined && cached.mtime === info.mtime) return cached;

  const ext = extname(file).toLowerCase();
  let load: SymbolLoad | null = null;
  if (ext === ".map") {
    const text = readFileSync(file, "utf8");
    const parsed = /image symbol table/i.test(text) ? parseKeilMap(text) : parseGnuMap(text);
    load = {
      source: /image symbol table/i.test(text) ? "keil-map" : "gnu-map",
      file,
      mtime: info.mtime,
      symbols: parsed.symbols,
      sections: parsed.sections,
      image: imageFromSections(parsed.sections),
    };
  } else {
    const parsed = parseElf(readFileSync(file));
    if (parsed !== null) {
      load = {
        source: "elf",
        file,
        mtime: info.mtime,
        symbols: parsed.symbols,
        sections: parsed.sections,
        image: parsed.image,
      };
    }
  }
  if (load !== null) SYMBOL_CACHE.set(file, load);
  return load;
}

/** 在工程目录里找符号来源：.map 优先（快），其次 .elf/.axf。深度限制 4，跳过 .git 等目录。 */
export function findSymbolSource(dir: string, maxDepth = 4): string | null {
  const candidates: string[] = [];
  const walk = (root: string, depth: number): void => {
    if (depth > maxDepth) return;
    for (const entry of readdirSafe(root)) {
      if (entry.isDirectory()) {
        if (/^(\.git|node_modules|objects)$/iu.test(entry.name)) continue;
        walk(join(root, entry.name), depth + 1);
        continue;
      }
      if (/\.(map|elf|axf)$/iu.test(entry.name)) candidates.push(join(root, entry.name));
    }
  };
  walk(dir, 0);
  if (candidates.length === 0) return null;
  const weight = (file: string): number => (extname(file).toLowerCase() === ".map" ? 0 : 1);
  candidates.sort((a, b) => weight(a) - weight(b) || a.length - b.length);
  return candidates[0] ?? null;
}

export function loadSymbols(dir: string): SymbolLoad | null {
  const file = findSymbolSource(dir);
  if (file === null) return null;
  return loadSymbolFile(file);
}

export function sortedSymbols(symbols: readonly SymbolEntry[]): SymbolEntry[] {
  return [...symbols].sort((a, b) => a.address - b.address || a.name.localeCompare(b.name));
}

/** 找 address 落在哪个符号里（用 size 判断归属；size=0 的符号只做"最近一个"回退）。 */
export function lookupAddress(
  symbols: readonly SymbolEntry[],
  address: number,
  maxDistance = 0x10000,
): { symbol: SymbolEntry; offset: number } | null {
  const list = sortedSymbols(symbols).filter((symbol) => symbol.address <= address && symbol.address !== 0);
  const last = list[list.length - 1];
  if (last === undefined) return null;
  const offset = address - last.address;
  if (offset > maxDistance) return null;
  if (last.size > 0 && offset >= last.size) return null;
  return { symbol: last, offset };
}

/** 按名字查：先精确，再子串。 */
export function findSymbols(symbols: readonly SymbolEntry[], query: string, limit = 50): SymbolEntry[] {
  const text = query.trim();
  if (text === "") return [];
  const exact = symbols.filter((symbol) => symbol.name === text);
  if (exact.length > 0) return exact;
  const lowered = text.toLowerCase();
  return symbols.filter((symbol) => symbol.name.toLowerCase().includes(lowered)).slice(0, limit);
}

/** 体积最大的前 N 个符号（"谁把 Flash 吃掉了"）。 */
export function largestSymbols(symbols: readonly SymbolEntry[], limit = 20): SymbolEntry[] {
  return [...symbols]
    .filter((symbol) => symbol.size > 0)
    .sort((a, b) => b.size - a.size)
    .slice(0, limit);
}

/** 测试与诊断用：清空 mtime 缓存。 */
export function resetSymbolCache(): void {
  SYMBOL_CACHE.clear();
}

/** 诊断文案：这份符号表来自哪个文件（面板/CLI 都要如实回报）。 */
export function describeSymbolSource(load: SymbolLoad): string {
  return `${describe(load.file)}（${load.source}，${String(load.symbols.length)} 个符号）`;
}
