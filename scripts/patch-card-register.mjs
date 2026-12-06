// 补丁：注册卡片工具 + 把诊断归类接进 stm32_build 的 notes。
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

patch("src/tools/register-all.ts", [
  [
    'import { registerInspectTools } from "./inspect.js";',
    ['import { registerCard } from "./card.js";', 'import { registerInspectTools } from "./inspect.js";'].join("\n"),
    "import registerCard",
  ],
  [
    "  registerSymbols(ctx);\n  registerInspectTools(ctx);",
    [
      "  registerSymbols(ctx);",
      "  registerInspectTools(ctx);",
      "  // v0.4 吸收自 Airls-bubble/dsh-plugin-stm32-workbench（MIT）：工程事实卡（含人话能力清单）。",
      "  registerCard(ctx);",
    ].join("\n"),
    "call registerCard",
  ],
]);

patch("src/tools/build.ts", [
  [
    'import { runBuild } from "../engine/build.js";',
    ['import { runBuild } from "../engine/build.js";', 'import { parseGccDiagnostics, summarizeDiagnostics } from "../engine/diag.js";'].join("\n"),
    "import diag",
  ],
]);
