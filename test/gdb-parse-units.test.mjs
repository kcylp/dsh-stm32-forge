// gdb 文本解析的离线用例：输入是真实 gdb 的输出格式（ARM/ELF 目标），不是编出来的理想文本。
//
// 这三件事在没有板子时最容易出错，所以要锁住：
//   1. x/16xb 的字节序与 ASCII 视图；
//   2. disassemble 的 `=>` 当前指令标记与源码行；
//   3. bt 的三种形态（有符号名 / 有源码行 / 只有 ??）；
//   4. info breakpoints 的主行 + `already hit` 续行。

import assert from "node:assert/strict";
import { test } from "node:test";

const { parseHexDump, parseDisassembly, parseBacktrace, parseBreakpointList } = await import(
  "../lib/engine/gdb-parse.js"
);

test("parseHexDump：x/8xb 的字节与 ASCII", () => {
  const text = ["0x20000000:\t0x48\t0x65\t0x6c\t0x6c\t0x6f\t0x00\t0x01\t0x02"].join("\n");
  const rows = parseHexDump(text);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].address, "0x20000000");
  assert.deepEqual(rows[0].bytes, ["48", "65", "6c", "6c", "6f", "00", "01", "02"]);
  assert.equal(rows[0].ascii, "Hello...");
});

test("parseHexDump：x/4xw 的字按小端拆成字节", () => {
  const text = ["0x20000000 <g_tick>:\t0x00000001\t0xdeadbeef"].join("\n");
  const rows = parseHexDump(text);
  assert.equal(rows.length, 1);
  // 0x00000001 → 01 00 00 00；0xdeadbeef → ef be ad de（小端）
  assert.deepEqual(rows[0].bytes, ["01", "00", "00", "00", "ef", "be", "ad", "de"]);
});

test("parseDisassembly：=> 标记、偏移、源码行", () => {
  const text = [
    "Dump of assembler code for function main:",
    "   0x08000c4c <+0>:\tpush\t{r7, lr}",
    "   0x08000c4e <+2>:\tadd\tr7, sp, #0",
    "=> 0x08000c50 <+4>:\tbl\t0x8000d10 <HAL_Init>",
    "   0x08000c54 <+8>:\tmovs\tr0, #1\tat ../Core/Src/main.c:67",
    "End of assembler dump.",
  ].join("\n");
  const lines = parseDisassembly(text);
  assert.equal(lines.length, 4);
  assert.equal(lines[0].address, "0x08000c4c");
  assert.equal(lines[0].offset, "+0");
  assert.equal(lines[0].instruction, "push\t{r7, lr}");
  assert.equal(lines[2].address, "0x08000c50", "=> 行也要被解析");
  assert.equal(lines[3].source, "../Core/Src/main.c:67");
  assert.equal(lines[3].instruction.startsWith("movs"), true);
});

test("parseBacktrace：有源码行 / 有符号名 / 只有 ??", () => {
  const text = [
    "#0  main () at ../Core/Src/main.c:67",
    "#1  0x08000e1c in HAL_Delay (ms=500) at ../Drivers/STM32F1xx_HAL_Driver/Src/stm32f1xx_hal.c:412",
    "#2  0x08000c4c in ?? ()",
    "#3  0x08000234 in _start ()",
  ].join("\n");
  const frames = parseBacktrace(text);
  assert.equal(frames.length, 4);
  assert.deepEqual(
    frames.map((frame) => [frame.index, frame.function, frame.source]),
    [
      [0, "main", "../Core/Src/main.c:67"],
      [1, "HAL_Delay", "../Drivers/STM32F1xx_HAL_Driver/Src/stm32f1xx_hal.c:412"],
      [2, "??", ""],
      [3, "_start", ""],
    ],
  );
  assert.equal(frames[0].address, "", "#0 没打印地址时保持空串");
  assert.equal(frames[1].address, "0x08000e1c");
  assert.equal(frames[1].arguments, "ms=500");
});

test("parseBreakpointList：主行 + already hit 续行 + 观察点", () => {
  const text = [
    "Num     Type           Disp Enb Address    What",
    "1       breakpoint     keep y   0x08000c4c in main at ../Core/Src/main.c:67",
    "\tbreakpoint already hit 3 times",
    "2       hw watchpoint  keep y          g_led_blink_count",
    "3       breakpoint     del  n   0x08000d10 in HAL_Init at hal.c:12",
  ].join("\n");
  const rows = parseBreakpointList(text);
  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.map((row) => [row.number, row.type, row.enabled, row.hitCount]),
    [
      [1, "breakpoint", true, 3],
      [2, "hw watchpoint", true, 0],
      [3, "breakpoint", false, 0],
    ],
  );
  assert.equal(rows[0].location, "../Core/Src/main.c:67");
  assert.equal(rows[1].detail, "g_led_blink_count");
});

test("parseHexDump / parseDisassembly：认不出的文本返回空数组而不是抛错", () => {
  assert.deepEqual(parseHexDump("Cannot access memory at address 0x0"), []);
  assert.deepEqual(parseDisassembly("The program is not being run."), []);
  assert.deepEqual(parseBacktrace("No stack."), []);
  assert.deepEqual(parseBreakpointList("No breakpoints or watchpoints."), []);
});
