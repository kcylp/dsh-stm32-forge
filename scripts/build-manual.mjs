// 组装《STM32 Forge 使用手册》：章节合并 → 目录（带真实页码）→ 工具速查表 → pandoc docx
//
// 用法：
//   node scripts/build-manual.mjs                          # 目录页码全为占位 0
//   node scripts/build-manual.mjs --toc-pages toc.json     # 用第一遍 PDF 抽出的真实页码
//
// 目录为什么自己做：pandoc 生成的 docx 目录是一个 Word 域，LibreOffice/pandoc 无头转换时
// 不会更新它，导出的 PDF 里就是一页空白的 "Table of Contents"。所以这里按章节标题生成
// 静态表格，页码由第一遍 PDF 的文本抽取得到（两遍法），保证印出来的页码是真的。
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MANUAL_DIR = "docs/manual";
const OUT_MD = "docs/MANUAL.md";
const OUT_DOCX = "build/manual.docx";
const TOC_MARK = "<!--TOC-->";

/* ------------------------------------------------------------ 工具速查表 */

const { createToolHost } = await import("../lib/mcp/host.js");
const host = createToolHost({ cwd: process.cwd() });
const tools = [...host.tools.values()];

const GROUPS = [
  { title: "环境与体检", match: ["stm32_doctor", "stm32_env_install", "stm32_route_plan", "stm32_download"] },
  { title: "工程", match: ["stm32_project_create", "stm32_project_export", "stm32_project_card", "stm32_layout_fix", "stm32_board_info"] },
  { title: ".ioc 事务", match: ["stm32_ioc_inspect", "stm32_ioc_plan", "stm32_ioc_apply", "stm32_ioc_verify"] },
  { title: "生成与代码", match: ["stm32_generate", "stm32_code_patch"] },
  { title: "构建", match: ["stm32_build"] },
  { title: "烧录与现场", match: ["stm32_flash", "stm32_debug_run"] },
  { title: "调试", match: ["stm32_debug_session", "stm32_debug_eval", "stm32_debug_stop", "stm32_breakpoint", "stm32_memory", "stm32_disasm", "stm32_stack", "stm32_symbols"] },
  { title: "寄存器与监视", match: ["stm32_regs_read", "stm32_watch"] },
  { title: "运行时通道", match: ["stm32_serial", "stm32_rtt"] },
  { title: "原理图（只读）", match: ["stm32_sch_read", "stm32_sch_pins", "stm32_sch_check", "stm32_sch_review", "stm32_sch_to_ioc"] },
  { title: "资料与器件", match: ["stm32_pdf_read", "stm32_ds_fetch", "stm32_ds_lookup", "stm32_ds_list", "stm32_part_search"] },
  { title: "运维", match: ["stm32_assets", "stm32_cache", "stm32_firmware_install"] },
];

const byName = new Map(tools.map((tool) => [tool.name, tool]));
const oneLine = (text) => {
  const flat = text.replace(/\s+/gu, " ").trim();
  const cut = flat.search(/[。；]/u);
  return cut > 0 ? flat.slice(0, cut + 1) : flat.slice(0, 60);
};

const tableLines = [];
for (const group of GROUPS) {
  const rows = group.match.map((name) => byName.get(name)).filter((tool) => tool !== undefined);
  if (rows.length === 0) continue;
  tableLines.push(`**${group.title}**`, "", "| 工具 | 用途 |", "|---|---|");
  for (const tool of rows) {
    byName.delete(tool.name);
    tableLines.push(`| \`${tool.name}\` | ${oneLine(tool.description).replace(/\|/gu, "\\|")} |`);
  }
  tableLines.push("");
}
const leftovers = [...byName.values()];
if (leftovers.length > 0) {
  tableLines.push("**其它**", "", "| 工具 | 用途 |", "|---|---|");
  for (const tool of leftovers) tableLines.push(`| \`${tool.name}\` | ${oneLine(tool.description).replace(/\|/gu, "\\|")} |`);
  tableLines.push("");
}
tableLines.push(`共 ${String(tools.length)} 个工具。逐个参数与失败语义见仓库 \`docs/TOOLS.md\`（由运行期 schema 生成）。`);
const toolsTable = tableLines.join("\n");

/* ---------------------------------------------------------------- 章节 */

const chapters = readdirSync(MANUAL_DIR).filter((name) => name.endsWith(".md")).sort();
const sources = chapters.map((name) => ({ name, text: readFileSync(join(MANUAL_DIR, name), "utf8") }));

/* ---------------------------------------------------------------- 目录 */

const tocArgIndex = process.argv.indexOf("--toc-pages");
const pagesFile = tocArgIndex > 0 ? process.argv[tocArgIndex + 1] : "";
const pages = pagesFile !== "" && existsSync(pagesFile) ? JSON.parse(readFileSync(pagesFile, "utf8")) : {};

/** 抽出「一级 + 二级」标题（正文里的 `# 1 …` 与 `## 1.1 …`），跳过代码块内的 #。 */
function collectHeadings(text) {
  const out = [];
  let inFence = false;
  for (const line of text.split(/\r?\n/u)) {
    if (/^\s*```/u.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^(#{1,2})\s+(.+)$/u.exec(line);
    if (match === null) continue;
    const title = match[2].trim().replace(/\s*#+\s*$/u, "");
    if (title === "目录") continue;
    out.push({ level: match[1].length, title });
  }
  return out;
}

const headings = sources.flatMap((source) => collectHeadings(source.text));

// 目录：占位段落 @@TOC@@，真目录由 scripts/docx-typography.ps1 按 build/toc.json
// 生成 OOXML 段落（右对齐点线引导 + 悬挂缩进 + 三级编号），这样长标题换行不会错位。
// 占位段落用原生 OOXML 写，避免 pandoc 把 @@TOC@@ 拆成多个 run（它会在 @ 处断词）
const toc = [
  "```{=openxml}",
  '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
  "```",
  "",
  "# 目录",
  "",
  "```{=openxml}",
  '<w:p><w:r><w:t>@@TOC@@</w:t></w:r></w:p>',
  "```",
].join("\n");

/* ---------------------------------------------------------------- 合并 */

// 两个变体：pandoc 用（目录是原生 OOXML 占位，供 docx-toc.mjs 生成点线目录）、
// 仓库里给人读的（目录是带锚点的 Markdown 列表）
const tocForDocx = [
  "```{=openxml}",
  '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
  "```",
  "",
  "# 目录",
  "",
  "```{=openxml}",
  '<w:p><w:r><w:t>@@TOC@@</w:t></w:r></w:p>',
  "```",
].join("\n");

const tocEntries = JSON.parse(readFileSync("build/toc.json", "utf8"));
const slug = (title) =>
  title
    .trim()
    .toLowerCase()
    .replace(/[`*]/gu, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/gu, "-");
const tocForRepo = [
  "# 目录",
  "",
  ...tocEntries.map((entry) => {
    const indent = entry.level === 1 ? "" : entry.level === 2 ? "  " : "    ";
    return `${indent}- [${entry.title}](#${slug(entry.title)})`;
  }),
  "",
  "全书共 14 章、267 个标题（三级编号）。打印版：[PDF](pdf/STM32-Forge-Manual-v1.0.3.pdf)；可编辑版：[Word](word/STM32-Forge-Manual-v1.0.3.docx)。",
].join("\n");

function assemble(tocText) {
  return sources
    .map((source) => {
      let text = source.text;
      if (text.includes(TOC_MARK)) text = text.replace(TOC_MARK, tocText);
      if (text.includes("<!--TOOLS_TABLE-->")) text = text.replace("<!--TOOLS_TABLE-->", toolsTable);
      return text;
    })
    .join("\n\n");
}

const pandocMarkdown = `${assemble(tocForDocx)}\n`;
writeFileSync("build/manual-for-pandoc.md", pandocMarkdown, "utf8");

const repoMarkdown = `${assemble(tocForRepo)}\n`;
writeFileSync(OUT_MD, repoMarkdown, "utf8");
console.log(`已合并 ${String(chapters.length)} 个章节；Markdown 目录 ${String(tocEntries.length)} 条 → ${OUT_MD}；pandoc 源 build/manual-for-pandoc.md（页码来源：${pagesFile === "" ? "占位 0" : pagesFile}）`);
/* ---------------------------------------------------------------- docx */

mkdirSync("build", { recursive: true });
execFileSync(
  "pandoc",
  ["build/manual-for-pandoc.md", "-o", OUT_DOCX, "--from=markdown+raw_attribute", "--resource-path=docs", "-V", "pagetitle=STM32 Forge 使用手册"],
  { stdio: "inherit" },
);
console.log(`已生成 ${OUT_DOCX}`);
