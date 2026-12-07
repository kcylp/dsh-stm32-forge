// 从第一遍 PDF 里抽出每个标题的真实页码，供第二遍生成目录。
//
// 难点（第一版踩过的）：
//   1. PDF 里标题会**换行**，整行相等匹配会漏掉长标题；
//   2. markdown 标题里的反引号（`stm32_build`）与弯引号在 PDF 里不带这些符号；
//   3. 目录页里也有同名文字（后面跟着页码），不能误命中。
//
// 做法：先找到第一章正文所在页（"0 读这本手册之前" 独占一行），目录页一定在它之前；
// 之后再按「归一化前缀」匹配，只认正文页。
//
// 用法：node scripts/toc-pages.mjs build/pass-a.pdf build/toc-pages.json
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const pdfPath = process.argv[2];
const outPath = process.argv[3] ?? "build/toc-pages.json";
if (!pdfPath) {
  console.error("用法：node scripts/toc-pages.mjs <pdf> [out.json]");
  process.exit(1);
}

const MANUAL_DIR = "docs/manual";
const FIRST_CHAPTER = "0 读这本手册之前";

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
    out.push(title);
  }
  return out;
}

const titles = readdirSync(MANUAL_DIR)
  .filter((name) => name.endsWith(".md"))
  .sort()
  .flatMap((name) => collectHeadings(readFileSync(join(MANUAL_DIR, name), "utf8")));

/** 归一化：去掉 markdown 反引号、把各种引号统一、去掉多余空白。 */
function normalize(text) {
  return text
    .replace(/[`*]/gu, "")
    .replace(/[“”„‟]/gu, '"')
    .replace(/[‘’]/gu, "'")
    .replace(/\s+/gu, "")
    .trim();
}

const pageCount = Number(/Pages:\s+(\d+)/u.exec(execFileSync("pdfinfo", [pdfPath], { encoding: "utf8" }))?.[1] ?? 0);
const pageTexts = [];
for (let page = 1; page <= pageCount; page += 1) {
  const raw = execFileSync("pdftotext", ["-layout", "-f", String(page), "-l", String(page), pdfPath, "-"], { encoding: "utf8" });
  pageTexts.push(raw.split(/\r?\n/u).map((line) => normalize(line)));
}

// 目录页一定在第一章正文之前
const firstChapterPage = pageTexts.findIndex((lines) => lines.includes(normalize(FIRST_CHAPTER)));
const searchFrom = firstChapterPage >= 0 ? firstChapterPage : 0;

const pages = {};
const missing = [];
for (const title of titles) {
  const key = normalize(title);
  // 长标题会被折成两行：把该页所有行拼成一条长字符串再找
  let found = 0;
  for (let index = searchFrom; index < pageTexts.length; index += 1) {
    const joined = pageTexts[index].join("");
    if (joined.includes(key) || (key.length > 30 && joined.includes(key.slice(0, 30)))) {
      found = index + 1;
      break;
    }
  }
  if (found === 0) missing.push(title);
  else pages[title] = found;
}

writeFileSync(outPath, `${JSON.stringify(pages, null, 2)}\n`, "utf8");
console.log(`共 ${String(titles.length)} 个标题，定位 ${String(titles.length - missing.length)} 个；正文起始页 ${String(searchFrom + 1)}；总页数 ${String(pageCount)}`);
if (missing.length > 0) {
  console.log(`未定位（${String(missing.length)}）：`);
  for (const title of missing.slice(0, 15)) console.log(`  · ${title}`);
}
