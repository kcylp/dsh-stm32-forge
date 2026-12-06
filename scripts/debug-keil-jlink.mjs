import { readFileSync } from "node:fs";
import { parseCommanderOutput } from "../lib/engine/jlink.js";
import { parseUvprojx } from "../lib/engine/uvprojx.js";

const text = [
  "SEGGER J-Link Commander V7.94 (Compiled Nov 2023)",
  "Connecting to J-Link via USB...O.K.",
  "Firmware: J-Link V9 compiled",
  "Cortex-M3 identified.",
  "Downloading file [blink.elf]...O.K.",
  "Verifying flash [blink.elf]...O.K.",
  "Script processing completed.",
].join("\n");
console.log("JLink:", JSON.stringify(parseCommanderOutput(text), null, 1));

const source = readFileSync(new URL("../test/keil-jlink-units.test.mjs", import.meta.url), "utf8");
const start = source.indexOf("const UVPROJX = `") + "const UVPROJX = `".length;
const end = source.indexOf("`;", start);
const xml = source.slice(start, end);
const project = parseUvprojx(xml, "D:/work/blink/MDK-ARM/blink.uvprojx");
const target = project?.targets[0];
console.log(
  "Uvprojx:",
  JSON.stringify(
    {
      name: target?.name,
      hex: target?.createHexFile,
      debugger: target?.debugger,
      core: target?.cpu?.core,
      defines: target?.defines,
      includes: target?.includePaths,
      sources: target?.sources,
      outputDir: target?.outputDir,
      outputName: target?.outputName,
    },
    null,
    1,
  ),
);
