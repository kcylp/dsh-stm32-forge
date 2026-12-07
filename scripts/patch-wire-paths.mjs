// 补丁：三个入口各调一次 adoptLegacyEnv()，让旧环境变量/旧数据目录自动接上。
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

patch("src/index.ts", [
  [
    'import { registerAllTools } from "./tools/register-all.js";',
    ['import { adoptLegacyEnv } from "./engine/paths.js";', 'import { registerAllTools } from "./tools/register-all.js";'].join("\n"),
    "import adoptLegacyEnv",
  ],
  [
    "export function apply(ctx: DshContext): void {",
    [
      "export function apply(ctx: DshContext): void {",
      "  // v0.5：旧环境变量（DSH_STM32_*）与旧数据目录（~/.dsh-stm32）在这里一次性接上，",
      "  // 之后的代码只认新名字。失败不阻塞加载——迁移只是体验，不能变成启动门槛。",
      "  const adoption = adoptLegacyEnv();",
      "  if (adoption.adopted.length > 0) {",
      "    ctx.logger?.info?.(`stm32-forge: 识别到旧环境变量 ${String(adoption.adopted.length)} 个，已映射到 STM32_FORGE_*`);",
      "  }",
      "  if (adoption.home.note !== \"\") ctx.logger?.info?.(`stm32-forge: ${adoption.home.note}`);",
    ].join("\n"),
    "call in apply",
  ],
]);

patch("src/mcp/host.ts", [
  [
    'import { createNodeSubprocess } from "./subprocess-node.js";',
    ['import { adoptLegacyEnv } from "../engine/paths.js";', 'import { createNodeSubprocess } from "./subprocess-node.js";'].join("\n"),
    "import adoptLegacyEnv",
  ],
  [
    "export function createToolHost(options: ToolHostOptions = {}): ToolHost {",
    [
      "export function createToolHost(options: ToolHostOptions = {}): ToolHost {",
      "  // MCP/CLI 入口同样要认旧环境变量：用户不会为了换入口重写一遍 shell 配置。",
      "  const adoption = adoptLegacyEnv();",
      "  if (adoption.home.note !== \"\") options.onDiagnostic?.(adoption.home.note);",
    ].join("\n"),
    "call in createToolHost",
  ],
]);

patch("src/cli/main.ts", [
  [
    'import { createToolHost, renderToolResult } from "../mcp/host.js";',
    ['import { adoptLegacyEnv } from "../engine/paths.js";', 'import { createToolHost, renderToolResult } from "../mcp/host.js";'].join("\n"),
    "import adoptLegacyEnv",
  ],
  [
    "async function main(): Promise<number> {",
    "async function main(): Promise<number> {\n  adoptLegacyEnv();",
    "call in main",
  ],
]);
