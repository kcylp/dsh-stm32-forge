// 一次性补丁：把 backend 参数暴露到工具层（stm32_build 的 keil、stm32_flash 的 jlink）。
import { readFileSync, writeFileSync } from "node:fs";

function patch(path, pairs) {
  let text = readFileSync(path, "utf8");
  for (const [from, to, label] of pairs) {
    if (!text.includes(from)) {
      console.error(`MISS ${path}: ${label}`);
      process.exitCode = 1;
      continue;
    }
    text = text.replace(from, to);
    console.log(`ok ${path}: ${label}`);
  }
  writeFileSync(path, text, "utf8");
}

patch("src/tools/build.ts", [
  [
    '        target: { type: "string", description: "只构建某个 CMake target（例如 demo.elf）。" },',
    [
      '        target: { type: "string", description: "只构建某个 CMake target（例如 demo.elf）；keil 后端时是 Keil 的目标名。" },',
      '        backend: {',
      '          type: "string",',
      '          enum: ["cmake", "keil", "auto"],',
      '          description: "构建后端：cmake（默认，GCC + CMake/Ninja）/ keil（Keil MDK 的 UV4 命令行，需要本机装了 Keil）/ auto（工程里有 .uvprojx 且没有 CMakeLists.txt 时走 keil）。",',
      "        },",
    ].join("\n"),
    "build.backend",
  ],
]);

patch("src/tools/flash.ts", [
  [
    '          enum: ["auto", "openocd", "cubeprogrammer"],',
    '          enum: ["auto", "openocd", "cubeprogrammer", "jlink"],',
    "flash backend enum",
  ],
  [
    '          description: "烧录后端：auto（默认，openocd 失败后由 CubeProgrammer CLI 回退）/ openocd（只用 openocd）/ cubeprogrammer（直接走 STM32_Programmer_CLI，只认 ST-LINK）。",',
    '          description: "烧录后端：auto（默认，openocd 失败后由 CubeProgrammer CLI 回退）/ openocd（只用 openocd）/ cubeprogrammer（直接走 STM32_Programmer_CLI，只认 ST-LINK）/ jlink（SEGGER Commander，需要本机装了 J-Link 软件）。",',
    "flash backend description",
  ],
  [
    "        envCheck: ENV_CHECK_SCHEMA,",
    [
      '        device: { type: "string", description: "jlink 后端专用：目标芯片（例如 STM32F103C8）。缺省从 .ioc 的 Mcu.CPN 读。" },',
      '        speedKHz: { type: "number", description: "jlink 后端专用：接口速度 kHz（默认 4000）。" },',
      "        envCheck: ENV_CHECK_SCHEMA,",
    ].join("\n"),
    "flash device/speed params",
  ],
]);
