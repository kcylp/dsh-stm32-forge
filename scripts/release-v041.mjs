// v0.4.1 文档更新：版本号、README、CHANGELOG、ROADMAP。
import { readFileSync, writeFileSync } from "node:fs";

function edit(path, fn) {
  const before = readFileSync(path, "utf8");
  const after = fn(before);
  writeFileSync(path, after, "utf8");
  console.log(`${path}: ${before.length} -> ${after.length}`);
}

edit("package.json", (text) => text.replace('"version": "0.4.0"', '"version": "0.4.1"'));

edit("README.md", (text) => {
  let out = text.replace("offline%20tests-1208%20pass", "offline%20tests-1212%20pass");
  out = out.replace(
    "`v0.4.0`：**43 个工具、三个入口、全部自验证**",
    "`v0.4.1`：**43 个工具、三个入口、全部自验证**",
  );
  out = out.replace(
    "v0.4.0 从 `Airls-bubble/dsh-plugin-stm32-workbench`（MIT）吸收了**工程事实与可读性**这一层：",
    "v0.4.1 补上**源码编码的最后一公里与体积差**：UTF-16LE 源文件可读可写（BOM 与中文注释字节不变）、UTF-16BE 只读且明确拒绝写回、`stm32_build` 每次成功后记一次体积快照并在 notes 里给「Flash +200 B（+20.00%），RAM -20 B」。v0.4.0 从 `Airls-bubble/dsh-plugin-stm32-workbench`（MIT）吸收了**工程事实与可读性**：",
  );
  out = out.replace(
    "下一步：v0.4.1 做 **GBK/UTF-8 编码感知的源码读写**（中文注释工程）与构建间体积差；v0.5 做标识符换血（`STM32_FORGE_*`、`~/.stm32-forge`）与包体瘦身。",
    "下一步：v0.5 做标识符换血（`STM32_FORGE_*` → `STM32_FORGE_*`、`~/.stm32-forge` → `~/.stm32-forge`）、包体压到 5 MB 以内、单文件 ≤1500 行。",
  );
  return out;
});

edit("CHANGELOG.md", (text) => {
  const entry = `## v0.4.1 — 编码的最后一公里与体积差（2026-12-06）

### 新增
- **UTF-16 源文件**：\`engine/text-file.ts\` 现在识别 UTF-16LE/BE（Windows 记事本「另存为 Unicode」、部分 Keil 老工程的真实形态）。LE 可读也可写回（BOM 与中文注释字节不变），BE 只读、写回时明确拒绝——因为 BE 的行分割是双字节对齐的，按字节拼接会切坏。
- \`engine/size.ts\`：构建间体积快照（\`<工程>/.stm32-forge/size.json\`）。\`stm32_build\` 成功后记一次并在 notes 里给带正负号的差值；工程卡刷新时也会记。没有基线就说"基线已记录"，没变就写 \`±0\`，绝不编一个数。
- GBK 这一层不需要新写：上游（jingyu，Apache-2.0）已有「检测 → 按行字节级拼接 → 非 ASCII 写入 GBK 时拒绝」的完整实现，本仓库保留并用原有 9 条用例继续守着（\`patchUserCode\` 在 GBK 文件里只改 USER CODE 块，中文注释字节不变）。

### 修
- \`lineStarts()\` 按单字节 \`+1\` 找行首：UTF-16 下换行字节是 \`0a 00\`，行首会落在半个字符上，插进去的第一行必然乱码。改成按编码跨 1 或 2 字节。这条是写 UTF-16 用例时当场红出来的。
- \`replaceLineRange()\` 的行尾字节原来固定按 UTF-8 写，UTF-16 下会多出半个字符；现在走 \`encodeText(eol, encoding)\`。

### 用例
- \`1212 pass / 0 fail\`（新增 4 条：UTF-16LE 识别/解码、UTF-16LE 下 patch 后 BOM 与中文注释字节不变、UTF-16BE 只读、体积差的基线与正负号与坏文件降级）。

`;
  return entry + text;
});

edit("docs/ROADMAP.md", (text) => {
  let out = text;
  out = out.replace(
    "- [ ] `engine/text`：编码感知源码读写（GBK ↔ UTF-8，中文注释工程）→ **v0.4.1**",
    "- [x] `engine/text`：编码感知源码读写——GBK（上游既有，9 条用例守着）+ **UTF-16LE/BE（v0.4.1 新增）**",
  );
  out = out.replace(
    "- [ ] `engine/mapfile`：FLASH/RAM 占用与两次构建差值（卡片已经带 image，差值快照排在 v0.4.1）",
    "- [x] `engine/mapfile`：FLASH/RAM 占用与两次构建差值（\`engine/size.ts\` 快照 + \`stm32_build\` notes）",
  );
  out = out.replace(
    "## v0.4.0 — 工程事实与可读性 ✅",
    "## v0.4.1 — 编码与体积差 ✅\n\n- [x] UTF-16LE/BE 识别；LE 可写回（BOM/中文字节不变），BE 只读且拒绝写回\n- [x] 体积快照与差值（\`recordSize\` / \`readSizeSnapshot\` / \`diffSize\`）\n\n## v0.4.0 — 工程事实与可读性 ✅",
  );
  return out;
});
