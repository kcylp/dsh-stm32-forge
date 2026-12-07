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

// 目录前插一个真正的分页符（原生 OOXML）：标题页归标题页，目录从第 2 页开始
const tocLines = [
  "```{=openxml}",
  '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
  "```",
  "",
  "# 目录",
  "",
  "| 章节 | 页码 |",
  "|---|---|",
];
for (const heading of headings) {
  const page = pages[heading.title];
  const label = heading.level === 1 ? heading.title : `　　${heading.title}`;
  tocLines.push(`| ${label.replace(/\|/gu, "\\|")} | ${page === undefined ? "0" : String(page)} |`);
}
tocLines.push("", `全书共 ${String(headings.filter((h) => h.level === 1).length)} 章；PDF 侧边栏的书签可跳到三级标题。`);
const toc = tocLines.join("\n");

/* ---------------------------------------------------------------- 合并 */

const parts = [];
for (const source of sources) {
  let text = source.text;
  if (text.includes(TOC_MARK)) text = text.replace(TOC_MARK, toc);
  if (text.includes("<!--TOOLS_TABLE-->")) text = text.replace("<!--TOOLS_TABLE-->", toolsTable);
  parts.push(text);
}
const markdown = `${parts.join("\n\n")}\n`;
writeFileSync(OUT_MD, markdown, "utf8");
console.log(`已合并 ${String(chapters.length)} 个章节 → ${OUT_MD}；目录条目 ${String(headings.length)} 条（页码来源：${pagesFile === "" ? "占位 0" : pagesFile}）`);

/* ---------------------------------------------------------------- docx */

mkdirSync("build", { recursive: true });
execFileSync(
  "pandoc",
  [OUT_MD, "-o", OUT_DOCX, "--from=markdown+raw_attribute", "--resource-path=docs", "-V", "pagetitle=STM32 Forge 使用手册"],
  { stdio: "inherit" },
);
console.log(`已生成 ${OUT_DOCX}`);
