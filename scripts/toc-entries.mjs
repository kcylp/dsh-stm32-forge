// 生成目录条目（三级：1 / 1.1 / 1.1.1），可选带真实页码。
//
// 输出 build/toc.json：
//   [{ "level": 1, "title": "4 第一条闭环…", "page": 20 }, …]
//
// 用法：
//   node scripts/toc-entries.mjs                 # 页码一律 0（第一遍排版用）
//   node scripts/toc-entries.mjs build/toc-pages.json
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MANUAL_DIR = "docs/manual";
const OUT = "build/toc.json";
const pagesFile = process.argv[2] ?? "";
const pages = pagesFile === "" ? {} : JSON.parse(readFileSync(pagesFile, "utf8"));

/** 抽 1–3 级标题，跳过代码块与代码块里的 # 注释、"目录"自身。 */
function collect(text) {
  const out = [];
  let inFence = false;
  for (const line of text.split(/\r?\n/u)) {
    if (/^\s*```/u.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^(#{1,3})\s+(.+)$/u.exec(line);
    if (match === null) continue;
    const title = match[2].trim().replace(/\s*#+\s*$/u, "");
    if (title === "目录") continue;
    out.push({ level: match[1].length, title });
  }
  return out;
}

const entries = readdirSync(MANUAL_DIR)
  .filter((name) => name.endsWith(".md"))
  .sort()
  .flatMap((name) => collect(readFileSync(join(MANUAL_DIR, name), "utf8")))
  .map((entry) => ({ ...entry, page: pages[entry.title] ?? 0 }));

writeFileSync(OUT, `${JSON.stringify(entries, null, 2)}\n`, "utf8");
const byLevel = [1, 2, 3].map((level) => `${String(level)} 级 ${String(entries.filter((entry) => entry.level === level).length)} 条`);
console.log(`目录条目 ${String(entries.length)} 条（${byLevel.join("，")}）；页码来源：${pagesFile === "" ? "占位 0" : pagesFile}`);
