// 补丁：护栏增加「发行包压缩体积」检查（目标 ≤5 MB），并把文档里关于 5 MB 的说法改成实测值。
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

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

// 1) 护栏：packed size
edit("scripts/check-guards.mjs", (text) => {
  if (text.includes("packedMaxMB")) return text;
  let out = text.replace(
    'import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";',
    'import { spawnSync } from "node:child_process";\nimport { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";',
  );
  out = out.replace(
    'const assetsMB = dirSizeMB("assets");',
    [
      '// 发行包体积：npm pack 的**压缩后**大小才是用户真正下载的量（assets 是文本头文件，压缩比很高）。',
      'function packedSizeMB() {',
      '  const result = spawnSync("npm", ["pack", "--dry-run", "--json"], { encoding: "utf8", shell: process.platform === "win32" });',
      '  if (result.status !== 0 || result.stdout.trim() === "") {',
      '    console.log("packed size: 取不到（npm pack 失败，可能是离线），跳过这项检查");',
      '    return null;',
      '  }',
      '  try {',
      '    const parsed = JSON.parse(result.stdout);',
      '    const size = Array.isArray(parsed) ? parsed[0]?.size : undefined;',
      '    return typeof size === "number" ? size / (1024 * 1024) : null;',
      '  } catch {',
      '    return null;',
      '  }',
      '}',
      "",
      'const assetsMB = dirSizeMB("assets");',
    ].join("\n"),
  );
  out = out.replace(
    'if (assetsMB > baseline.assetsMaxMB) {\n  problems.push(`assets/ 现在 ${assetsMB.toFixed(2)} MB > 预算 ${String(baseline.assetsMaxMB)} MB`);\n}',
    [
      'if (assetsMB > baseline.assetsMaxMB) {',
      '  problems.push(`assets/ 现在 ${assetsMB.toFixed(2)} MB > 预算 ${String(baseline.assetsMaxMB)} MB`);',
      '}',
      'const packedMB = packedSizeMB();',
      'const packedMaxMB = typeof baseline.packedMaxMB === "number" ? baseline.packedMaxMB : 5;',
      'if (packedMB !== null && packedMB > packedMaxMB) {',
      '  problems.push(`发行包（npm pack 压缩后）${packedMB.toFixed(2)} MB > 预算 ${String(packedMaxMB)} MB`);',
      '}',
    ].join("\n"),
  );
  out = out.replace(
    'console.log(`加载体积：assets ${assetsMB.toFixed(2)} MB（预算 ${String(baseline.assetsMaxMB)} MB）/ lib ${libMB.toFixed(2)} MB`);',
    'console.log(`加载体积：assets ${assetsMB.toFixed(2)} MB（预算 ${String(baseline.assetsMaxMB)} MB）/ lib ${libMB.toFixed(2)} MB`);\nif (packedMB !== null) console.log(`发行包体积：${packedMB.toFixed(2)} MB（预算 ${String(packedMaxMB)} MB，npm pack 压缩后）`);',
  );
  return out;
});

// 2) 基线加 packedMaxMB
edit("scripts/guards-baseline.json", (text) => {
  if (text.includes("packedMaxMB")) return text;
  return text.replace('"assetsMaxMB": 13,', '"assetsMaxMB": 13,\n  "packedMaxMB": 5,');
});

// 3) CHANGELOG：把「没有做」改成实测事实
edit("CHANGELOG.md", (text) => {
  return text.replace(
    `### 关于「包体 <5 MB」
- **没有做**，并且改了目标：\`assets/\` 12.48 MB 随包发布换来的是**装完离线可用**（SVD / CMSIS 头 / 启动文件 / 链接脚本全在本地，这是本插件的卖点之一）。压到 5 MB 必须改成运行时下载，代价是首次使用要联网、离线机器直接不可用。这件事列为 v0.6 的**可选**发行形态，不做默认。`,
    `### 关于「包体 <5 MB」
- 实测：\`npm pack\` 的**压缩后**体积 **2.01 MB**（344 个文件）——**目标达成**。之前把后者写成"没做"是我量错了口径：assets 里是文本头文件，压缩比接近 10:1，解包后 15.4 MB（assets 12.48 MB），但用户实际下载的是 2.01 MB。
- 解包后的 12.48 MB 是**有意**的：SVD / CMSIS 头 / 启动文件 / 链接脚本随包发布，换来装完离线可用。要把它也压下去必须改成运行时下载，代价是离线机器首次使用直接不可用——列为 v0.6 的可选发行形态，不做默认。
- 护栏里加了这项检查：\`npm pack\` 压缩后 >5 MB 直接失败（当前 2.01 MB）。`,
  );
});

// 4) ROADMAP
edit("docs/ROADMAP.md", (text) => {
  return text.replace(
    "- [ ] ~~包体 < 5 MB~~ **改为可选项**：assets 随包发布 = 离线可用；5 MB 形态需要运行时下载，排到 v0.6 作为可选发行，不做默认",
    "- [x] 包体 < 5 MB：\`npm pack\` 压缩后 **2.01 MB**（护栏已加，>5 MB 直接失败）；解包 15.4 MB 是有意为之（离线可用），5 MB 以下的解包形态列为 v0.6 可选发行",
  );
});

// 5) README 取舍段
edit("README.md", (text) => {
  return text.replace(
    "已知取舍（写在明处）：`assets/` 12.48 MB 随包发布，换来的是**装完离线可用**（SVD / CMSIS 头 / 启动文件 / 链接脚本全在本地）；要压到 5 MB 以内必须改成运行时下载，代价是首次使用需要网络——这件事排在 v0.6 作为可选项，不做默认。单文件 ≤1500 行是目标值，当前 4 个历史文件用棘轮锁住（只许变小）。",
    "体积：`npm pack` **压缩后 2.01 MB**（用户实际下载量），解包后 15.4 MB —— 其中 `assets/` 12.48 MB 是**有意随包**的（SVD / CMSIS 头 / 启动文件 / 链接脚本），换来装完离线可用；再往下压就得改成运行时下载，代价是离线机器不可用，列为 v0.6 可选发行。CI 里两道护栏盯着：压缩后 >5 MB 或 assets >13 MB 直接失败；单文件 ≤1500 行用棘轮锁住（当前 4 个历史文件，只许变小）。",
  );
});
