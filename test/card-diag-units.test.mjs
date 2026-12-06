// 工程卡（dsh/mcu.json）与诊断归类的离线用例。
//
// 工程卡要证明三件事：事实是从真文件里读出来的、能力清单带证据、读写往返不丢别人的字段。
// 诊断归类要证明：同一病根会被归到一类并给出下一步动作，而认不出时老实说"认不出"。

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const { buildCard, readCard, writeCard, diffCards, cardPath } = await import("../lib/engine/card.js");
const { parseGccDiagnostics, fromKeilDiagnostics, summarizeDiagnostics, categorize } = await import("../lib/engine/diag.js");
const { parseKeilLog } = await import("../lib/engine/keil.js");

const IOC = [
  "#MicroXplorer Configuration settings - do not modify",
  "Mcu.CPN=STM32F103C8T6",
  "Mcu.Family=STM32F1",
  "Mcu.Package=LQFP48",
  "Mcu.PinsNb=3",
  "Mcu.Pin0=PA9",
  "Mcu.Pin1=PA13",
  "Mcu.Pin2=PC13",
  "PA9.Signal=GPIO_Output",
  "PA9.GPIO_Label=LED",
  "PA9.Mode=GPIO_Output",
  "PA13.Signal=SYS_JTMS-SWDIO",
  "PA13.Mode=Serial_Wire",
  "PC13.Signal=GPIO_Input",
  "PC13.Mode=GPIO_Input",
  "Mcu.IPNb=2",
  "Mcu.IP0=USART1",
  "Mcu.IP1=NVIC",
  "RCC.SYSCLKFreq_VALUE=72000000",
  "ProjectManager.KeepUserCode=true",
  "ProjectManager.TargetToolchain=CMake",
  "ProjectManager.ProjectName=blink",
  "NVIC.USART1_IRQn=true\\:0\\:0\\:false\\:false\\:true\\:true\\:true\\:true",
  "",
].join("\n");

function makeProject() {
  const dir = mkdtempSync(join(tmpdir(), "forge-card-"));
  writeFileSync(join(dir, "blink.ioc"), IOC, "utf8");
  writeFileSync(join(dir, "CMakeLists.txt"), "cmake_minimum_required(VERSION 3.22)\n", "utf8");
  mkdirSync(join(dir, "Core", "Src"), { recursive: true });
  writeFileSync(
    join(dir, "Core", "Src", "main.c"),
    [
      "#include \"main.h\"",
      "int main(void) {",
      "  HAL_Init();",
      "  HAL_UART_Transmit(&huart1, (uint8_t*)\"ok\", 2, 10);",
      "  HAL_GPIO_WritePin(GPIOC, GPIO_PIN_13, GPIO_PIN_SET);",
      "}",
    ].join("\n"),
    "utf8",
  );
  return dir;
}

test("card：事实来自 .ioc / 设备库 / 源码，能力清单带证据", () => {
  const dir = makeProject();
  try {
    const card = buildCard(dir);
    assert.equal(card.schema, "dsh-mcu/2");
    assert.equal(card.device.cpn, "STM32F103C8T6");
    assert.equal(card.device.family, "STM32F1");
    assert.equal(card.device.flashBytes, 64 * 1024, "C8T6 是 64 KB Flash");
    assert.equal(card.device.ramBytes, 20 * 1024);
    assert.equal(card.clock.sysclkHz, 72000000);
    assert.equal(card.debug.serialWire, true);
    assert.deepEqual(card.interrupts, ["USART1_IRQn"]);
    assert.deepEqual(card.peripherals, ["USART1", "NVIC"]);
    assert.equal(card.build.kind, "cmake");
    const ids = card.capabilities.map((item) => item.id);
    assert.deepEqual(ids.sort(), ["gpio-in", "gpio-out", "uart"]);
    const uart = card.capabilities.find((item) => item.id === "uart");
    assert.ok(uart);
    assert.ok(uart.evidence.some((line) => line.includes(".ioc: USART1")), "能力要指回 .ioc");
    assert.ok(uart.evidence.some((line) => line.includes("HAL_UART_Transmit")), "能力要指回源码");
    // 没有符号表时必须明说，而不是把 image 写成 0 装作有数据
    assert.equal(card.image, null);
    assert.ok(card.warnings.some((line) => line.includes("符号表")));
    assert.ok(card.ioc && card.ioc.sha256.length === 64, ".ioc 指纹要落进卡里");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("card：写盘/读回，未知字段原样保留", () => {
  const dir = makeProject();
  try {
    const card = buildCard(dir, { generatedAt: "2026-12-06T00:00:00.000Z" });
    const written = writeCard(dir, card);
    assert.equal(written.path, cardPath(dir));
    const back = readCard(written.path);
    assert.ok(back);
    assert.equal(back.device.cpn, "STM32F103C8T6");
    assert.equal(back.generatedAt, "2026-12-06T00:00:00.000Z");

    // 模拟"别的插件往卡里加了自己的字段"，我们写回时不能抹掉它
    const raw = JSON.parse(readFileSync(written.path, "utf8"));
    raw.ecad = { bom: "x.csv" };
    writeFileSync(written.path, JSON.stringify(raw), "utf8");
    const withExtra = readCard(written.path);
    assert.deepEqual(withExtra.extra, { ecad: { bom: "x.csv" } });

    const rewritten = buildCard(dir, { generatedAt: "2026-12-06T01:00:00.000Z" });
    if (withExtra.extra !== undefined) rewritten.extra = withExtra.extra;
    writeCard(dir, rewritten);
    const finalCard = readCard(written.path);
    assert.deepEqual(finalCard.extra, { ecad: { bom: "x.csv" } }, "写回时要保留未知字段");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("card：换芯片时 diff 必须点出来", () => {
  const dir = makeProject();
  try {
    const before = buildCard(dir);
    writeFileSync(join(dir, "blink.ioc"), IOC.replace("STM32F103C8T6", "STM32F103CBT6"), "utf8");
    const after = buildCard(dir);
    const changes = diffCards(before, after);
    assert.ok(changes.some((line) => line.startsWith("芯片")), changes.join("\n"));
    assert.ok(changes.some((line) => line.includes(".ioc 指纹")), changes.join("\n"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("card：没有 .ioc 时给空事实 + 明确警告，不是崩掉", () => {
  const dir = mkdtempSync(join(tmpdir(), "forge-empty-"));
  try {
    const card = buildCard(dir);
    assert.equal(card.device, null);
    assert.equal(card.clock, null);
    assert.equal(card.build.kind, "unknown");
    assert.ok(card.warnings.some((line) => line.includes("没有 .ioc")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("diag：gcc 输出归类成同一病根，并给出下一步动作", () => {
  const text = [
    "../Core/Inc/main.h:3:10: fatal error: stm32f1xx_hal.h: No such file or directory",
    "../Core/Src/main.c:12:10: error: 'htim2' undeclared (first use in this function)",
    "../Core/Src/main.c:20:3: warning: unused variable 'x' [-Wunused-variable]",
    "/usr/bin/ld: build/main.o: in function `main':",
    "main.c:(.text+0x1c): undefined reference to `HAL_Init'",
  ].join("\n");
  const items = parseGccDiagnostics(text);
  assert.equal(items.length >= 2, true);
  const summary = summarizeDiagnostics(items);
  assert.equal(summary.errors >= 1, true);
  const categories = summary.byCategory.map((entry) => entry.category);
  assert.ok(categories.includes("missing-header"), JSON.stringify(categories));
  assert.ok(categories.includes("undefined-symbol"), JSON.stringify(categories));
  assert.match(summary.headline, /优先修/);
  const header = items.find((item) => item.file.endsWith("main.h"));
  assert.equal(header.category, "missing-header");
  assert.match(header.hint, /IncludePath/);
  assert.equal(header.severity, "error");
});

test("diag：Keil 的诊断也走同一套归类（两套编译器不能两套说法）", () => {
  const log = [
    "Program Size: Code=1 RO-data=1 RW-data=0 ZI-data=1",
    "..\\Core\\Src\\main.c(67): error:  #20: identifier \"htim2\" is undefined",
    "..\\Core\\Src\\main.c(70): warning:  #177-D: variable \"x\" was declared but never referenced",
  ].join("\n");
  const keil = parseKeilLog(log);
  const items = fromKeilDiagnostics(keil.diagnostics);
  assert.equal(items.length, 2);
  assert.equal(items[0].severity, "error");
  assert.equal(items[0].file, "../Core/Src/main.c");
  assert.ok(items[0].code === "20-D" || items[0].code === "20");
  const summary = summarizeDiagnostics(items);
  assert.equal(summary.errors, 1);
  assert.equal(summary.warnings, 1);
});

test("diag：认不出就老实归到 other，不硬猜", () => {
  assert.equal(categorize("some brand new compiler complaint", "error"), "error-other");
  assert.equal(categorize("some brand new compiler complaint", "warning"), "warning-other");
  assert.equal(categorize("region ER_IROM1 overflowed by 128 bytes", "error"), "region-overflow");
  assert.match(summarizeDiagnostics([]).headline, /没有可归类/);
});
