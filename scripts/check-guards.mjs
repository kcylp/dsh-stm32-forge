// CI 护栏：单文件行数棘轮 + 包体预算。
//
// 为什么用「棘轮」而不是直接写死 1500 行：当前有 4 个文件已经超过 1500（历史包袱），
// 一刀切会让 CI 立刻变红，然后大家学会忽略红灯。棘轮的含义是——**不许变胖，只能变瘦**：
// 基线里的数字是上限，任何文件超过它（或出现新的超限文件）立即失败；把文件拆小了之后，
// 顺手把基线数字改小（提交里能看到"这次真的瘦了"）。
//
// 用法：
//   node scripts/check-guards.mjs           检查
//   node scripts/check-guards.mjs --update  按当前状态重写基线（只在真的拆完文件后用）

import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const TARGET_LINES = 1500;
const BASELINE_PATH = "scripts/guards-baseline.json";

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (/^(node_modules|lib|\.git)$/u.test(entry.name)) continue;
      out.push(...walk(full));
      continue;
    }
    if (entry.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

function lineCount(file) {
  const text = readFileSync(file, "utf8");
  let lines = 0;
  for (const ch of text) {
    if (ch === "\n") lines += 1;
  }
  return text.endsWith("\n") ? lines : lines + 1;
}

function dirSizeMB(dir) {
  if (!existsSync(dir)) return 0;
  let bytes = 0;
  const walkAll = (root) => {
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      const full = join(root, entry.name);
      if (entry.isDirectory()) walkAll(full);
      else bytes += statSync(full).size;
    }
  };
  walkAll(dir);
  return bytes / (1024 * 1024);
}

const files = walk("src").map((file) => ({
  path: relative(process.cwd(), file).split("\\").join("/"),
  lines: lineCount(file),
}));

const overTarget = files.filter((file) => file.lines > TARGET_LINES);
const baseline = existsSync(BASELINE_PATH)
  ? JSON.parse(readFileSync(BASELINE_PATH, "utf8"))
  : { files: {}, assetsMaxMB: 13, note: "" };

if (process.argv.includes("--update")) {
  const next = {
    files: Object.fromEntries(overTarget.map((file) => [file.path, file.lines])),
    assetsMaxMB: 13,
    note: `目标 ≤${String(TARGET_LINES)} 行；这张表只许变小。生成于 ${new Date().toISOString().slice(0, 10)}`,
  };
  writeFileSync(BASELINE_PATH, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  console.log(`已更新基线：${String(overTarget.length)} 个文件仍超 ${String(TARGET_LINES)} 行`);
  process.exit(0);
}

const problems = [];
for (const file of overTarget) {
  const limit = baseline.files[file.path];
  if (limit === undefined) {
    problems.push(`${file.path}: ${String(file.lines)} 行，超过目标 ${String(TARGET_LINES)} 且不在基线里（新增的超大文件）`);
    continue;
  }
  if (file.lines > limit) {
    problems.push(`${file.path}: ${String(file.lines)} 行 > 基线 ${String(limit)} 行（只许变小）`);
  }
}
// 基线里记过、现在已达标：提示可以把基线删掉（不算失败）
for (const [path, limit] of Object.entries(baseline.files)) {
  const now = files.find((file) => file.path === path);
  if (now !== undefined && now.lines <= TARGET_LINES) {
    console.log(`可以更新基线了：${path} 已降到 ${String(now.lines)} 行（基线 ${String(limit)}）`);
  }
}

// 发行包体积：npm pack 的**压缩后**大小才是用户真正下载的量（assets 是文本头文件，压缩比很高）。
function packedSizeMB() {
  const result = spawnSync("npm", ["pack", "--dry-run", "--json"], { encoding: "utf8", shell: process.platform === "win32" });
  if (result.status !== 0 || result.stdout.trim() === "") {
    console.log("packed size: 取不到（npm pack 失败，可能是离线），跳过这项检查");
    return null;
  }
  try {
    const parsed = JSON.parse(result.stdout);
    const size = Array.isArray(parsed) ? parsed[0]?.size : undefined;
    return typeof size === "number" ? size / (1024 * 1024) : null;
  } catch {
    return null;
  }
}

const assetsMB = dirSizeMB("assets");
if (assetsMB > baseline.assetsMaxMB) {
  problems.push(`assets/ 现在 ${assetsMB.toFixed(2)} MB > 预算 ${String(baseline.assetsMaxMB)} MB`);
}
const packedMB = packedSizeMB();
const packedMaxMB = typeof baseline.packedMaxMB === "number" ? baseline.packedMaxMB : 5;
if (packedMB !== null && packedMB > packedMaxMB) {
  problems.push(`发行包（npm pack 压缩后）${packedMB.toFixed(2)} MB > 预算 ${String(packedMaxMB)} MB`);
}

const libMB = dirSizeMB("lib");
console.log(`加载体积：assets ${assetsMB.toFixed(2)} MB（预算 ${String(baseline.assetsMaxMB)} MB）/ lib ${libMB.toFixed(2)} MB`);
if (packedMB !== null) console.log(`发行包体积：${packedMB.toFixed(2)} MB（预算 ${String(packedMaxMB)} MB，npm pack 压缩后）`);
console.log(`超 ${String(TARGET_LINES)} 行的文件：${overTarget.length === 0 ? "无" : overTarget.map((file) => `${file.path}(${String(file.lines)})`).join("、")}`);

if (problems.length > 0) {
  console.error("\n护栏未通过：");
  for (const problem of problems) console.error(`  ! ${problem}`);
  process.exit(1);
}
console.log("护栏通过");
