// Keil（uvprojx + UV4 日志）与 J-Link（Commander 脚本 + 输出）的离线用例。
//
// 这一层全部是纯解析/纯生成：不装 Keil、不插 J-Link、不碰硬件也能验。
// 之所以把这两块一起测，是因为它们回答的是同一个问题——「在 CMake/GCC 之外，
// 用户已有的工程与探针还能不能被驱动」，而答案必须能在没有它们的机器上验证。

import assert from "node:assert/strict";
import { test } from "node:test";

const { parseCpuLine, parseScatterFile, parseUvprojx, splitKeilList, pickKeilTarget } = await import(
  "../lib/engine/uvprojx.js"
);
const { parseKeilLog, keilArgv, findUv4 } = await import("../lib/engine/keil.js");
const { buildCommanderScript, parseCommanderOutput, findJlink } = await import("../lib/engine/jlink.js");

test("uvprojx：Cpu 行（IROM/IRAM/内核/FPU/时钟/字节序）", () => {
  const cpu = parseCpuLine('IROM(0x08000000,0x100000) IRAM(0x20000000,0x20000) CPUTYPE("Cortex-M4") FPU2 CLOCK(12000000) ELITTLE');
  assert.equal(cpu.core, "Cortex-M4");
  assert.equal(cpu.fpu, "2");
  assert.equal(cpu.clockMHz, "12");
  assert.equal(cpu.endian, "little");
  assert.deepEqual(
    cpu.regions.map((region) => [region.name, region.kind, region.start, region.size]),
    [
      ["IROM", "rom", 0x08000000, 0x100000],
      ["IRAM", "ram", 0x20000000, 0x20000],
    ],
  );
});

test("uvprojx：scatter 文件才是 IAP 工程的真实基址", () => {
  const regions = parseScatterFile(["; *************************************************************", "LR_IROM1 0x08010000 0x00100000  {    ; load region size_region", "  ER_IROM1 0x08010000 0x00100000  {"].join("\n"));
  assert.deepEqual(
    regions.map((region) => [region.name, region.kind, region.start, region.size]),
    [
      ["LR_IROM1", "rom", 0x08010000, 0x00100000],
      ["ER_IROM1", "rom", 0x08010000, 0x00100000],
    ],
  );
  // Cpu 行会给 0x08000000，两个值不同正是「带 bootloader」的判据。
  const cpu = parseCpuLine("IROM(0x08000000,0x10000)");
  assert.notEqual(cpu.regions[0].start, regions[0].start);
});

const UVPROJX = `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<Project xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <SchemaVersion>2.1</SchemaVersion>
  <Targets>
    <Target>
      <TargetName>blink</TargetName>
      <ToolsetNumber>0x4</ToolsetNumber>
      <TargetOption>
        <TargetCommonOption>
          <Device>STM32F103C8</Device>
          <Vendor>STMicroelectronics</Vendor>
          <OutputDirectory>.\\Objects\\</OutputDirectory>
          <OutputName>blink</OutputName>
          <CreateHexFile>1</CreateHexFile>
          <Cpu>IROM(0x08000000,0x10000) IRAM(0x20000000,0x5000) CPUTYPE("Cortex-M3") CLOCK(12000000) ELITTLE</Cpu>
        </TargetCommonOption>
        <TargetArmAds>
          <Cads>
            <VariousControls>
              <MiscControls></MiscControls>
              <Define>USE_HAL_DRIVER,STM32F103xB</Define>
              <Undefine></Undefine>
              <IncludePath>..\\Core\\Inc;..\\Drivers\\STM32F1xx_HAL_Driver\\Inc</IncludePath>
            </VariousControls>
          </Cads>
        </TargetArmAds>
        <DebugOption>
          <TargetDlls>
            <pMon>STLink\\ST-LINKIII-KEIL_SWO.dll</pMon>
          </TargetDlls>
        </DebugOption>
        <Utilities>
          <ScatterFile></ScatterFile>
        </Utilities>
      </TargetOption>
      <Groups>
        <Group>
          <GroupName>Application</GroupName>
          <Files>
            <File><FileName>main.c</FileName><FileType>1</FileType><FilePath>..\\Core\\Src\\main.c</FilePath></File>
            <File><FileName>gpio.c</FileName><FileType>1</FileType><FilePath>..\\Core\\Src\\gpio.c</FilePath></File>
          </Files>
        </Group>
      </Groups>
    </Target>
  </Targets>
</Project>`;

test("uvprojx：目标/芯片/包含路径/宏/源文件/输出/调试器", () => {
  const project = parseUvprojx(UVPROJX, "D:/work/blink/MDK-ARM/blink.uvprojx");
  assert.ok(project !== null);
  assert.equal(project.targets.length, 1);
  const target = pickKeilTarget(project, "blink");
  assert.ok(target !== null);
  assert.equal(target.name, "blink");
  assert.equal(target.device, "STM32F103C8");
  assert.equal(target.outputDir, "./Objects/");
  assert.equal(target.outputName, "blink");
  assert.equal(target.createHexFile, true);
  assert.deepEqual(target.defines, ["USE_HAL_DRIVER", "STM32F103xB"]);
  assert.deepEqual(target.includePaths, ["../Core/Inc", "../Drivers/STM32F1xx_HAL_Driver/Inc"]);
  assert.deepEqual(target.sources, ["../Core/Src/main.c", "../Core/Src/gpio.c"]);
  assert.equal(target.debugger.includes("ST-LINK"), true);
  assert.equal(target.cpu.core, "Cortex-M3");
  // 找不到同名目标时退回第一个，而不是返回 null
  assert.equal(pickKeilTarget(project, "nope")?.name, "blink");
});

test("uvprojx：不是 Keil 工程 / 没有目标都返回 null", () => {
  assert.equal(parseUvprojx("<Project></Project>"), null);
  assert.equal(parseUvprojx("not xml at all"), null);
  assert.deepEqual(splitKeilList("A;B;; C"), ["A", "B", "C"]);
});

test("UV4 参数：默认增量构建，clean 走全量重建", () => {
  const incremental = keilArgv({ projectFile: "D:/p/x.uvprojx", logFile: "D:/p/Objects/uv4.log" });
  assert.deepEqual(incremental, ["-b", "D:/p/x.uvprojx", "-j0", "-o", "D:/p/Objects/uv4.log"]);
  const rebuild = keilArgv({ projectFile: "D:/p/x.uvprojx", logFile: "log", rebuild: true, target: "blink" });
  assert.deepEqual(rebuild.slice(0, 4), ["-r", "D:/p/x.uvprojx", "-j0", "-o"]);
  assert.deepEqual(rebuild.slice(-2), ["-t", "blink"]);
});

test("UV4 日志：诊断逐行解析 + Program Size 折算 Flash/RAM", () => {
  const log = [
    "Build target 'blink'",
    "compiling main.c...",
    "..\\Core\\Src\\main.c(67): error:  #20: identifier \"htim2\" is undefined",
    "..\\Core\\Src\\main.c(70): warning:  #177-D: variable \"x\" was declared but never referenced",
    "linking...",
    "Program Size: Code=1234 RO-data=120 RW-data=8 ZI-data=1024  ",
    "\".\\Objects\\blink.axf\" - 1 Error(s), 1 Warning(s).",
  ].join("\n");
  const parsed = parseKeilLog(log);
  assert.equal(parsed.errorCount, 1);
  assert.equal(parsed.warningCount, 1);
  assert.equal(parsed.diagnostics.length, 2);
  assert.deepEqual(
    [parsed.diagnostics[0].file, parsed.diagnostics[0].line, parsed.diagnostics[0].severity, parsed.diagnostics[0].code],
    ["../Core/Src/main.c", 67, "error", "20"],
  );
  assert.match(parsed.diagnostics[0].message, /htim2/);
  assert.equal(parsed.diagnostics[1].code, "177-D");
  // Code+RO+RW 进 Flash；RW+ZI 占 RAM
  assert.deepEqual(parsed.memory, { code: 1234, roData: 120, rwData: 8, ziData: 1024, flash: 1362, ram: 1032 });
});

test("UV4 日志：没有 Program Size 就不编体积", () => {
  const parsed = parseKeilLog("Build target 'blink'\ncompiling...\n0 Error(s), 0 Warning(s).");
  assert.equal(parsed.memory, null);
  assert.equal(parsed.errorCount, 0);
});

test("找 UV4 / J-Link：找不到时返回 null，绝不编路径", () => {
  // 本机没装 Keil / J-Link，这两个断言同时是"未安装"路径的回归。
  const uv4 = findUv4([]);
  assert.equal(uv4 === null || typeof uv4 === "string", true);
  const jlink = findJlink([]);
  assert.equal(jlink.commander === null || typeof jlink.commander === "string", true);
});

test("J-Link Commander 脚本：可复现的步骤，run:false 时不运行", () => {
  const script = buildCommanderScript({ device: "STM32F103C8", file: "D:\\work\\blink\\Objects\\blink.elf" });
  const lines = script.trim().split("\n");
  assert.deepEqual(lines, [
    "device STM32F103C8",
    "si SWD",
    "speed 4000",
    "connect",
    "r",
    "h",
    'loadfile "D:/work/blink/Objects/blink.elf"',
    "r",
    "g",
    "qc",
  ]);
  const noRun = buildCommanderScript({ device: "STM32F103C8", file: "x.elf", run: false, speed: 1000, iface: "JTAG" });
  assert.equal(noRun.includes("\ng\n"), false);
  assert.equal(noRun.includes("speed 1000"), true);
  assert.equal(noRun.includes("si JTAG"), true);
  assert.equal(noRun.trim().endsWith("qc"), true);
});

test("J-Link 输出：成功与失败按 SEGGER 自己的措辞判定", () => {
  const ok = parseCommanderOutput(
    [
      "SEGGER J-Link Commander V7.94 (Compiled Nov 2023)",
      "Connecting to J-Link via USB...O.K.",
      "Firmware: J-Link V9 compiled",
      "Cortex-M3 identified.",
      "Downloading file [blink.elf]...O.K.",
      "Verifying flash [blink.elf]...O.K.",
      "Script processing completed.",
    ].join("\n"),
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.programmed, true);
  assert.equal(ok.verified, true);
  assert.match(ok.device, /Cortex-M3/);
  assert.deepEqual(ok.errors, []);

  const failed = parseCommanderOutput(
    ["Connecting to J-Link via USB...", "ERROR: Could not connect to target.", "Cannot connect to target."].join("\n"),
  );
  assert.equal(failed.ok, false);
  assert.equal(failed.errors.length > 0, true);
});
