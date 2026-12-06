// 符号表解析的离线用例：不需要工具链，也不需要板子。
//
// ELF 夹具是**当场拼出来的二进制**（ELF32 小端，1 个 .text + 1 个 .data + 1 个 .bss +
// 2 个符号），所以这条用例同时验了两件事：解析器读得对，以及体积估算的规则是对的
// （.data 既算 Flash 也算 RAM，.bss 只算 RAM）。

import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const { parseElf, loadSymbolFile, findSymbols, lookupAddress, largestSymbols, resetSymbolCache } = await import(
  "../lib/engine/symbols.js"
);

/** 拼一个最小的 ELF32（ARM, little-endian）：.text/.data/.bss + main/g_tick 两个符号。 */
function buildElf() {
  const SHOFF = 0x240;
  const SHNUM = 7;
  const SHSTR = 0x40;
  const SYMSTR = 0x80;
  const SYMTAB = 0xc0;
  const TEXT = 0x100;
  const DATA = 0x200;
  const buf = Buffer.alloc(0x400);

  // e_ident
  buf.write("\u007fELF", 0, "latin1");
  buf[4] = 1; // ELFCLASS32
  buf[5] = 1; // little endian
  buf[6] = 1; // version
  buf.writeUInt16LE(2, 16); // e_type = ET_EXEC
  buf.writeUInt16LE(40, 18); // e_machine = ARM
  buf.writeUInt32LE(1, 20); // e_version
  buf.writeUInt32LE(0x08000000, 24); // e_entry
  buf.writeUInt32LE(0, 28); // e_phoff
  buf.writeUInt32LE(SHOFF, 32); // e_shoff
  buf.writeUInt32LE(0, 36); // e_flags
  buf.writeUInt16LE(52, 40); // e_ehsize
  buf.writeUInt16LE(0, 42); // e_phentsize
  buf.writeUInt16LE(0, 44); // e_phnum
  buf.writeUInt16LE(40, 46); // e_shentsize
  buf.writeUInt16LE(SHNUM, 48); // e_shnum
  buf.writeUInt16LE(1, 50); // e_shstrndx

  // section 名字表
  const shNames = [".shstrtab", ".symtab", ".strtab", ".text", ".data", ".bss"];
  const shOffsets = new Map();
  let cursor = 0;
  for (const name of shNames) {
    shOffsets.set(name, cursor);
    buf.write(name, SHSTR + cursor, "latin1");
    cursor += name.length + 1;
  }

  // 符号名字表
  const symNames = ["main", "g_tick"];
  const symOffsets = new Map();
  cursor = 0;
  for (const name of symNames) {
    symOffsets.set(name, cursor);
    buf.write(name, SYMSTR + cursor, "latin1");
    cursor += name.length + 1;
  }

  // .symtab：0 号空 + main(FUNC, .text) + g_tick(OBJECT, .data)
  buf.writeUInt32LE(symOffsets.get("main"), SYMTAB + 16);
  buf.writeUInt32LE(0x08000000, SYMTAB + 20);
  buf.writeUInt32LE(0x40, SYMTAB + 24);
  buf[SYMTAB + 28] = 0x12; // GLOBAL | FUNC
  buf.writeUInt16LE(4, SYMTAB + 30); // .text

  buf.writeUInt32LE(symOffsets.get("g_tick"), SYMTAB + 32);
  buf.writeUInt32LE(0x20000000, SYMTAB + 36);
  buf.writeUInt32LE(4, SYMTAB + 40);
  buf[SYMTAB + 44] = 0x11; // GLOBAL | OBJECT
  buf.writeUInt16LE(5, SYMTAB + 48);

  const sh = (index, { name, type, flags, addr, offset, size, link = 0, entsize = 0 }) => {
    const base = SHOFF + index * 40;
    buf.writeUInt32LE(shOffsets.get(name) ?? 0, base);
    buf.writeUInt32LE(type, base + 4);
    buf.writeUInt32LE(flags, base + 8);
    buf.writeUInt32LE(addr, base + 12);
    buf.writeUInt32LE(offset, base + 16);
    buf.writeUInt32LE(size, base + 20);
    buf.writeUInt32LE(link, base + 24);
    buf.writeUInt32LE(0, base + 28);
    buf.writeUInt32LE(4, base + 32);
    buf.writeUInt32LE(entsize, base + 36);
  };
  sh(1, { name: ".shstrtab", type: 3, flags: 0, addr: 0, offset: SHSTR, size: 64 });
  sh(2, { name: ".symtab", type: 2, flags: 0, addr: 0, offset: SYMTAB, size: 48, link: 3, entsize: 16 });
  sh(3, { name: ".strtab", type: 3, flags: 0, addr: 0, offset: SYMSTR, size: 64 });
  sh(4, { name: ".text", type: 1, flags: 0x6, addr: 0x08000000, offset: TEXT, size: 0x100 }); // ALLOC|EXEC
  sh(5, { name: ".data", type: 1, flags: 0x3, addr: 0x20000000, offset: DATA, size: 0x40 }); // ALLOC|WRITE
  sh(6, { name: ".bss", type: 8, flags: 0x3, addr: 0x20000040, offset: DATA, size: 0x100 }); // NOBITS|ALLOC|WRITE

  return buf;
}

test("ELF：符号、段、体积（.data 双算 Flash+RAM，.bss 只算 RAM）", () => {
  const parsed = parseElf(buildElf());
  assert.ok(parsed !== null, "解析失败");
  assert.deepEqual(
    parsed.symbols.map((symbol) => [symbol.name, symbol.address, symbol.size, symbol.kind]),
    [
      ["main", 0x08000000, 0x40, "FUNC"],
      ["g_tick", 0x20000000, 4, "OBJECT"],
    ],
  );
  // .text 0x100 与 .data 0x40 都占 Flash；RAM 是 .data 0x40 + .bss 0x100。
  assert.deepEqual(parsed.image, { flash: 0x140, ram: 0x140 });
  const text = parsed.sections.find((section) => section.name === ".text");
  assert.deepEqual([text.flash, text.ram], [true, false]);
  const bss = parsed.sections.find((section) => section.name === ".bss");
  assert.deepEqual([bss.flash, bss.ram], [false, true]);
});

test("ELF：非 ELF / 大端 / 截断文件都返回 null，不抛异常", () => {
  assert.equal(parseElf(Buffer.from("not an elf at all")), null);
  const bigEndian = buildElf();
  bigEndian[5] = 2;
  assert.equal(parseElf(bigEndian), null);
  assert.equal(parseElf(buildElf().subarray(0, 20)), null);
});

test("loadSymbolFile：走磁盘并命中 mtime 缓存", () => {
  resetSymbolCache();
  const dir = mkdtempSync(join(tmpdir(), "forge-sym-"));
  try {
    const file = join(dir, "demo.elf");
    writeFileSync(file, buildElf());
    const first = loadSymbolFile(file);
    assert.ok(first !== null);
    assert.equal(first.source, "elf");
    assert.equal(first.symbols.length, 2);
    const second = loadSymbolFile(file);
    assert.equal(first, second, "同一 mtime 应该命中缓存（同一个对象）");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("查询：精确优先、地址反查带偏移、最大的符号排序", () => {
  const parsed = parseElf(buildElf());
  assert.ok(parsed !== null);
  const symbols = parsed.symbols;
  assert.equal(findSymbols(symbols, "main")[0].name, "main");
  assert.equal(findSymbols(symbols, "mai")[0].name, "main");
  const hit = lookupAddress(symbols, 0x0800001c);
  assert.ok(hit !== null);
  assert.equal(hit.symbol.name, "main");
  assert.equal(hit.offset, 0x1c);
  assert.equal(lookupAddress(symbols, 0x08000050), null, "超出 main 的体积就不该再归属它");
  assert.deepEqual(
    largestSymbols(symbols, 5).map((symbol) => symbol.name),
    ["main", "g_tick"],
  );
});

test("map 文件：Keil 与 GNU 两种格式都能认", async () => {
  const { parseKeilMap, parseGnuMap } = await import("../lib/engine/symbols.js");
  const keil = [
    "Image Symbol Table",
    "    Local Symbols",
    "    Symbol Name                Value     Obj  Flags  Type    Size  Object(Section)",
    "    main                       0x08000c4d   Thumb Code   132  main.o(.text.main)",
    "Memory Map of the image",
    "    Execution Region ER_IROM1 (Exec base: 0x08000000, Load base: 0x08000000)",
    "    Base Addr    Size         Type   Attr      Idx    E Section Name        Object",
    "    0x08000000   0x00000123   Code   RO            1    .text               main.o",
    "    0x20000000   0x00000004   Data   RW            2    .data               main.o",
  ].join("\n");
  const parsedKeil = parseKeilMap(keil);
  assert.equal(parsedKeil.symbols.length, 1);
  assert.equal(parsedKeil.symbols[0].name, "main");
  assert.equal(parsedKeil.symbols[0].size, 132);
  assert.equal(parsedKeil.sections.length, 2);

  const gnu = [
    ".text           0x0000000008000000      0x100",
    "                0x0000000008000000                main",
    ".bss            0x0000000020000000       0x40",
  ].join("\n");
  const parsedGnu = parseGnuMap(gnu);
  assert.equal(parsedGnu.sections.length, 2);
  assert.equal(parsedGnu.symbols[0].name, "main");
});
