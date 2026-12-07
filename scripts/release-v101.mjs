// v1.0.1：手册（MD + PDF）落地到仓库，README/INSTALL/USAGE 加索引，CHANGELOG/ROADMAP 记账。
import { existsSync, readFileSync, writeFileSync } from "node:fs";

function edit(path, fn) {
  const before = readFileSync(path, "utf8");
  const after = fn(before);
  if (after === before) {
    console.log(`${path}: 无变化`);
    return;
  }
  writeFileSync(path, after, "utf8");
  console.log(`${path}: ${before.length} -> ${after.length}`);
}

// package.json：手册构建脚本
edit("package.json", (text) => {
  if (text.includes('"docs:manual"')) return text;
  return text.replace(
    '"docs:tools": "node scripts/gen-tools-doc.mjs"',
    [
      '"docs:tools": "node scripts/gen-tools-doc.mjs",',
      '    "docs:manual": "node scripts/build-manual.mjs && pwsh -NoProfile -File scripts/docx-typography.ps1 -In build/manual.docx -Out build/manual-styled.docx -HeaderText \\"STM32 Forge 使用手册 v1.0.1\\"",',
      '    "docs:manual:pages": "node scripts/toc-pages.mjs build/pass-a.pdf build/toc-pages.json",',
      '    "docs:manual:verify": "node scripts/verify-manual.mjs build/final.pdf build/toc-pages.json"',
    ].join("\n"),
  );
});

// README：文档索引加入手册 + PDF
edit("README.md", (text) => {
  let out = text;
  if (!out.includes("docs/MANUAL.md")) {
    out = out.replace(
      "**文档索引**：[安装与部署手册](docs/INSTALL.md)",
      "**文档索引**：[**完整使用手册**](docs/MANUAL.md)（[PDF 版](docs/pdf/STM32-Forge-Manual.pdf)，78 页，手把手从空目录到板子跑起来） · [安装与部署手册](docs/INSTALL.md)",
    );
  }
  return out;
});

edit("README_EN.md", (text) => {
  if (text.includes("docs/MANUAL.md")) return text;
  return text.replace(
    "**[Install guide](docs/INSTALL.md)**",
    "**[Manual (Chinese, PDF)](docs/pdf/STM32-Forge-Manual.pdf)** · **[Install guide](docs/INSTALL.md)**",
  );
});

// INSTALL / USAGE 顶部互相指路
for (const [path, anchor, insert] of [
  [
    "docs/INSTALL.md",
    "> 只想知道怎么用、不想看安装细节的人，装完直接翻 [使用手册](USAGE.md)。",
    "> 只想知道怎么用、不想看安装细节的人，装完直接翻 [使用手册](USAGE.md)；想要「从零到板子跑起来」的完整教程，看 [完整使用手册](MANUAL.md)（[PDF](pdf/STM32-Forge-Manual.pdf)）。",
  ],
  [
    "docs/USAGE.md",
    "> 安装还没做？先看 [安装与部署手册](INSTALL.md)。工具逐条查 [工具参考](TOOLS.md)。",
    "> 安装还没做？先看 [安装与部署手册](INSTALL.md)。工具逐条查 [工具参考](TOOLS.md)。\n> 本页是速查版；**逐步骤的教学版**（含每步该看到什么、失败分支、三个专题的完整剧本）见 [完整使用手册](MANUAL.md)（[PDF](pdf/STM32-Forge-Manual.pdf)）。",
  ],
]) {
  edit(path, (text) => (text.includes(insert.slice(0, 20)) ? text : text.replace(anchor, insert)));
}

// CHANGELOG（片段放在 build/changelog-v101.md，避免在脚本里塞大段反引号）
edit("CHANGELOG.md", (text) => {
  if (text.startsWith("## v1.0.1")) return text;
  const entry = readFileSync("build/changelog-v101.md", "utf8");
  return entry + text;
});
// ROADMAP
edit("docs/ROADMAP.md", (text) => {
  if (text.includes("## v1.0.1")) return text;
  return text.replace(
    "## v1.0.0 — 文档发布 ✅",
    [
      "## v1.0.1 — 手把手手册 ✅",
      "",
      "- [x] `docs/MANUAL.md`：13 章、78 页完整手册（空目录→灯在闪的七步闭环、全专题、排错决策树、附录）",
      "- [x] `docs/pdf/STM32-Forge-Manual.pdf`：黑白、三级编号、页眉页码、目录页码两遍法校验（92 条 0 不一致）",
      "- [x] 构建链脚本化：`docs:manual` / `docs:manual:pages` / `docs:manual:verify`",
      "",
      "## v1.0.0 — 文档发布 ✅",
    ].join("\n"),
  );
});

// 确认 PDF 已就位
if (!existsSync("docs/pdf/STM32-Forge-Manual.pdf")) {
  console.error("缺少 docs/pdf/STM32-Forge-Manual.pdf");
}
