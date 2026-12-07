// v0.5：标识符换血（src/test/scripts），paths.ts 例外——它必须保留旧名字面量做兼容。
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOTS = ["src", "test", "scripts"];
const SKIP_FILES = new Set(["src/engine/paths.ts", "scripts/rename-v050.mjs"]);

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (/^(node_modules|lib|\.git)$/u.test(entry.name)) continue;
      out.push(...walk(full));
      continue;
    }
    if (/\.(ts|mjs|js)$/u.test(entry.name)) out.push(full);
  }
  return out;
}

let changedFiles = 0;
let envHits = 0;
let homeHits = 0;
for (const root of ROOTS) {
  let files;
  try {
    files = walk(root);
  } catch {
    continue;
  }
  for (const file of files) {
    const rel = relative(process.cwd(), file).split("\\").join("/");
    if (SKIP_FILES.has(rel)) continue;
    const before = readFileSync(file, "utf8");
    const envCount = (before.match(/DSH_STM32_/gu) ?? []).length;
    const homeCount = (before.match(/\.dsh-stm32/gu) ?? []).length;
    if (envCount === 0 && homeCount === 0) continue;
    let after = before.split("DSH_STM32_").join("STM32_FORGE_");
    after = after.split(".dsh-stm32").join(".stm32-forge");
    writeFileSync(file, after, "utf8");
    changedFiles += 1;
    envHits += envCount;
    homeHits += homeCount;
    console.log(`${rel}: env=${String(envCount)} home=${String(homeCount)}`);
  }
}
console.log(`\n改文件 ${String(changedFiles)} 个；env ${String(envHits)} 处；目录 ${String(homeHits)} 处`);
