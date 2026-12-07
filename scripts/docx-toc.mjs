// 把 docx 里的 @@TOC@@ 占位段落替换成真正的目录：三级编号 + 点线引导 + 悬挂缩进 + 右对齐页码。
//
// 为什么不生成 Word 目录域：pandoc/LibreOffice 无头转换不更新域，导出会是一页空白；
// 为什么不用表格：长标题换行后第二行会掉回章节级左边界（第一版就被这样吐槽）。
//
// 用法：node scripts/docx-toc.mjs build/manual-styled.docx build/toc.json
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const docxPath = process.argv[2] ?? "build/manual-styled.docx";
const tocPath = process.argv[3] ?? "build/toc.json";

const entries = JSON.parse(readFileSync(tocPath, "utf8"));
if (entries.length === 0) {
  console.error("toc.json 为空");
  process.exit(1);
}

/* zlib 解开 docx（zip）→ 改 document.xml → 重新打包：用 PowerShell 的 ZipFile 更省事，
   这里用 node 调用一下，逻辑集中在 PS 脚本里；此文件只负责给出 XML 片段供其插入。 */

const LEVELS = {
  1: { left: 0, hanging: 0, size: 21, bold: true, before: 160, font: "黑体" },
  2: { left: 680, hanging: 226, size: 20, bold: false, before: 40, font: "宋体" },
  3: { left: 1134, hanging: 226, size: 18, bold: false, before: 20, font: "宋体" },
};

const escapeXml = (text) =>
  text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");

function paragraph(entry) {
  const rule = LEVELS[entry.level] ?? LEVELS[3];
  const rpr = `<w:rPr><w:rFonts w:ascii="${rule.font}" w:hAnsi="${rule.font}" w:eastAsia="${rule.font}"/>${
    rule.bold ? "<w:b/>" : ""
  }<w:sz w:val="${String(rule.size)}"/><w:szCs w:val="${String(rule.size)}"/><w:color w:val="000000"/></w:rPr>`;
  return (
    `<w:p><w:pPr><w:keepLines/><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9638"/></w:tabs>` +
    `<w:ind w:left="${String(rule.left)}" w:hanging="${String(rule.hanging)}"/>` +
    `<w:spacing w:before="${String(rule.before)}" w:after="0" w:line="250" w:lineRule="auto"/>${rpr}</w:pPr>` +
    `<w:r>${rpr}<w:t xml:space="preserve">${escapeXml(entry.title)}</w:t></w:r>` +
    `<w:r>${rpr}<w:tab/><w:t>${entry.page === 0 ? "" : String(entry.page)}</w:t></w:r></w:p>`
  );
}

const xml = entries.map(paragraph).join("") + '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
writeFileSync("build/toc.xml", xml, "utf8");

/* 用 PowerShell 做 zip 内替换（node 没有内置 zip） */
execFileSync(
  "pwsh",
  [
    "-NoProfile",
    "-File",
    "scripts/replace-docx-placeholder.ps1",
    "-Docx",
    docxPath,
    "-Placeholder",
    "@@TOC@@",
    "-Fragment",
    "build/toc.xml",
  ],
  { stdio: "inherit" },
);
console.log(`目录已生成：${String(entries.length)} 条（1 级 ${String(entries.filter((e) => e.level === 1).length)} / 2 级 ${String(entries.filter((e) => e.level === 2).length)} / 3 级 ${String(entries.filter((e) => e.level === 3).length)}）`);
