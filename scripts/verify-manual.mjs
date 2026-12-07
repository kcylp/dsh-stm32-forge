// 校验生成的 PDF：目录页码是否与正文一致、页眉是否每页都在、有没有大面积空白页。
//
// 用法：node scripts/verify-manual.mjs build/final.pdf build/toc-pages.json
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const pdfPath = process.argv[2];
const tocPagesPath = process.argv[3] ?? "build/toc-pages.json";
if (!pdfPath) {
  console.error("用法：node scripts/verify-manual.mjs <pdf> [toc-pages.json]");
  process.exit(1);
}

// 第一章标题从源文件里取（不要写死章节号，改编号时会失配）
const FIRST_CHAPTER = (() => {
  for (const name of readdirSync("docs/manual").filter((file) => file.endsWith(".md")).sort()) {
    const match = /^#\s+(.+)$/mu.exec(readFileSync(join("docs/manual", name), "utf8"));
    if (match !== null) return match[1].trim();
  }
  return "";
})();
const normalize = (text) =>
  text
    .replace(/[`*]/gu, "")
    .replace(/[“”„‟]/gu, '"')
    .replace(/[‘’]/gu, "'")
    .replace(/\s+/gu, "")
    .trim();

const tocPages = JSON.parse(readFileSync(tocPagesPath, "utf8"));
const pageCount = Number(/Pages:\s+(\d+)/u.exec(execFileSync("pdfinfo", [pdfPath], { encoding: "utf8" }))?.[1] ?? 0);

const texts = [];
for (let page = 1; page <= pageCount; page += 1) {
  texts.push(execFileSync("pdftotext", ["-layout", "-f", String(page), "-l", String(page), pdfPath, "-"], { encoding: "utf8" }));
}

// 目录页判定：出现 6 个以上连续点线（正文里不会有）
const isTocPage = texts.map((text) => /[.．]{6,}/u.test(text));
const lastTocIndex = isTocPage.reduce((last, flag, index) => (flag ? index : last), -1);
const firstChapterPage = lastTocIndex + 1;
const tocEnd = firstChapterPage >= 0 ? firstChapterPage : 1;

/* 1) 目录页码 vs 正文实际页码：逐行解析目录表格（标题 + 页码） */
const byNormalized = new Map(Object.entries(tocPages).map(([title, page]) => [normalize(title), page]));
const mismatches = [];
let checked = 0;
for (let page = 2; page <= tocEnd; page += 1) {
  for (const line of texts[page - 1].split(/\r?\n/u)) {
    const match = /^\s*(.+?)[\s.．…]{2,}(\d{1,3})\s*$/u.exec(line);
    if (match === null) continue;
    const label = normalize(match[1]);
    if (label === "章节" || label === "") continue;
    const expected = byNormalized.get(label);
    if (expected === undefined) continue;
    checked += 1;
    if (Number(match[2]) !== expected) mismatches.push(`${match[1].trim()}：目录写 ${match[2]}，实际 ${String(expected)}`);
  }
}

/* 2) 页眉每页都在，页码连续 */
const headerMissing = [];
for (let index = 0; index < texts.length; index += 1) {
  const first = (texts[index].split(/\r?\n/u)[0] ?? "").trim();
  if (!/STM32 Forge 使用手册 v[\d.]+/u.test(first) || !new RegExp(`第 ${String(index + 1)} 页`, "u").test(first)) {
    headerMissing.push(index + 1);
  }
}

/* 3) 空白页：正文页里文字量极少的页（目录页单独统计） */
const sparse = [];
for (let index = tocEnd; index < texts.length; index += 1) {
  const chars = texts[index].replace(/\s+/gu, "").length;
  if (chars < 300) sparse.push({ page: index + 1, chars });
}

console.log(`页数 ${String(pageCount)}；目录 2–${String(tocEnd)} 页；正文自第 ${String(tocEnd + 1)} 页起`);
console.log(`目录页码核对：比较 ${String(checked)} 条，不一致 ${String(mismatches.length)} 条`);
for (const item of mismatches.slice(0, 10)) console.log(`  ! ${item}`);
console.log(`页眉缺失页：${headerMissing.length === 0 ? "无" : headerMissing.join("、")}`);
console.log(`文字量偏少的正文页（<300 字符）：${sparse.length === 0 ? "无" : sparse.map((item) => `${String(item.page)}页(${String(item.chars)})`).join("、")}`);
