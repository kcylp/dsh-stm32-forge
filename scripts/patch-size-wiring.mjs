// 补丁：把体积快照接进 stm32_build 与 stm32_project_card。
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
    'import { parseGccDiagnostics, summarizeDiagnostics } from "../engine/diag.js";',
    ['import { parseGccDiagnostics, summarizeDiagnostics } from "../engine/diag.js";', 'import { recordSize } from "../engine/size.js";'].join("\n"),
    "import recordSize",
  ],
  [
    "function annotateDiagnostics(report: BuildReport): BuildReport {",
    [
      "function annotateDiagnostics(report: BuildReport, projectDir: string): BuildReport {",
      "  // 体积快照：只在本机留一份「上次」，回答「刚改的这行代码贵不贵」。",
      "  // 没有 memoryUsage（例如 Keil 日志里没有 Program Size）就不记，绝不拿产物大小冒充镜像体积。",
      "  const flash = report.memoryUsage.find((item) => item.region === \"Flash\")?.usedBytes;",
      "  const ram = report.memoryUsage.find((item) => item.region === \"RAM\")?.usedBytes;",
      "  if (flash !== undefined && ram !== undefined && (flash > 0 || ram > 0)) {",
      "    const artifact = report.elf === undefined ? \"\" : report.elf.path.split(/[\\\\/]/u).pop() ?? \"\";",
      "    const delta = recordSize(projectDir, {",
      "      flash,",
      "      ram,",
      "      ...(artifact === \"\" ? {} : { artifact }),",
      "      ...(report.elf === undefined ? {} : { artifactBytes: report.elf.size }),",
      "    });",
      "    report.notes.push(delta.summary);",
      "  }",
    ].join("\n"),
    "size snapshot in annotateDiagnostics",
  ],
  [
    "        annotateDiagnostics(report);",
    "        annotateDiagnostics(report, projectDir);",
    "sync path pass projectDir",
  ],
  [
    "            annotateDiagnostics(report);",
    "            annotateDiagnostics(report, projectDir);",
    "job path pass projectDir",
  ],
]);

patch("src/tools/card.ts", [
  [
    'import { resolveFirmwareDir } from "./project-dir.js";',
    ['import { recordSize } from "../engine/size.js";', 'import { resolveFirmwareDir } from "./project-dir.js";'].join("\n"),
    "import recordSize",
  ],
  [
    "      const written = writeCard(projectDir, fresh);",
    [
      "      const written = writeCard(projectDir, fresh);",
      "      // 卡片带 image 时顺手记一次体积快照：这样「换芯片/改代码前后差多少」与工程事实在同一个动作里完成。",
      "      if (fresh.image !== null && (fresh.image.flash > 0 || fresh.image.ram > 0)) {",
      "        const artifact = fresh.artifacts.find((item) => item.kind === \"elf\" || item.kind === \"axf\");",
      "        const delta = recordSize(projectDir, {",
      "          flash: fresh.image.flash,",
      "          ram: fresh.image.ram,",
      "          ...(artifact === undefined ? {} : { artifact: artifact.path, artifactBytes: artifact.size }),",
      "        });",
      "        pendingSizeNote = delta.summary;",
      "      }",
    ].join("\n"),
    "record size on card refresh",
  ],
  [
    "      const action = typeof args[\"action\"] === \"string\" ? (args[\"action\"] as CardAction) : \"refresh\";",
    ['      const action = typeof args["action"] === "string" ? (args["action"] as CardAction) : "refresh";', '      let pendingSizeNote = "";'].join("\n"),
    "declare pendingSizeNote",
  ],
  [
    '      report.note =\n        previous === null\n          ? "第一次生成工程卡"\n          : changes.length === 0\n            ? "与旧卡一致（事实没变）"\n            : `相对旧卡 ${String(changes.length)} 处变化`;',
    [
      '      report.note =',
      '        (previous === null',
      '          ? "第一次生成工程卡"',
      '          : changes.length === 0',
      '            ? "与旧卡一致（事实没变）"',
      '            : `相对旧卡 ${String(changes.length)} 处变化`) +',
      '        (pendingSizeNote === "" ? "" : "；" + pendingSizeNote);',
    ].join("\n"),
    "append size note",
  ],
]);
