// 补丁：把新参数接到引擎请求上（否则 schema 收下了、引擎收不到）。
import { readFileSync, writeFileSync } from "node:fs";

function patch(path, pairs) {
  let text = readFileSync(path, "utf8");
  for (const [from, to, label, all] of pairs) {
    if (!text.includes(from)) {
      console.error(`MISS ${path}: ${label}`);
      process.exitCode = 1;
      continue;
    }
    text = all === true ? text.split(from).join(to) : text.replace(from, to);
    console.log(`ok ${path}: ${label}`);
  }
  writeFileSync(path, text, "utf8");
}

patch("src/tools/flash.ts", [
  [
    '...(args.backend === "auto" || args.backend === "openocd" || args.backend === "cubeprogrammer" ? { backend: args.backend } : {}),',
    [
      '...(args.backend === "auto" || args.backend === "openocd" || args.backend === "cubeprogrammer" || args.backend === "jlink"',
      '          ? { backend: args.backend }',
      '          : {}),',
      '        ...(args.device === undefined ? {} : { device: args.device }),',
      '        ...(args.speedKHz === undefined ? {} : { speedKHz: args.speedKHz }),',
    ].join("\n"),
    "flash request backend/device/speed",
  ],
]);

patch("src/tools/build.ts", [
  [
    "...(args.clean === undefined ? {} : { clean: args.clean }),",
    [
      "...(args.clean === undefined ? {} : { clean: args.clean }),",
      '        ...(args.backend === "cmake" || args.backend === "keil" || args.backend === "auto" ? { backend: args.backend } : {}),',
    ].join("\n"),
    "build request backend (all call sites)",
    true,
  ],
]);
