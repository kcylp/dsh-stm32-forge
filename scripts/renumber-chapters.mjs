// v1.0.3：章节编号从 1 开始（去掉第 0 章），并把正文里的交叉引用一起搬过去。
//
// 规则：
//   · 标题（# / ## / ### 开头的 "N …"）：首段数字 +1
//   · 正文引用："第 N 章" / "第 N.M 节" / "第 N.M.Z 节" → +1
//   · 正文里不带"第…章/节"的裸引用（"按 4.9" / "见 6.3" / "（2.1）"）→ 按动词/括号语境 +1
//   · 不改：代码块里的内容、文件名、版本号（v1.0.x）、时间与尺寸数字
//
// 用法：node scripts/renumber-chapters.mjs [--check]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DIR = "docs/manual";
const checkOnly = process.argv.includes("--check");

const bump = (value) => String(Number(value) + 1);

/** 正文引用：带"章/节"的写法 */
function bumpExplicit(line) {
  return line
    .replace(/第\s*(\d+)\s*章/gu, (_, n) => `第 ${bump(n)} 章`)
    .replace(/第\s*(\d+)\.(\d+)(\.(\d+))?\s*节/gu, (_, a, b, __, c) => `第 ${bump(a)}.${b}${c === undefined ? "" : `.${c}`} 节`);
}

/** 裸引用：只在明确的语境词/括号里动，避免误伤尺寸、版本、时间 */
const VERBS = "(?:按|见|回|看|跳|参考|对应|参见|跳到|回到|查)";
function bumpBare(line) {
  const patterns = [
    new RegExp(`${VERBS}\\s*(\\d+)\\.(\\d+)(\\.(\\d+))?`, "gu"),
    /（(\d+)\.(\d+)(\.(\d+))?）/gu,
    /\((\d+)\.(\d+)(\.(\d+))?\)/gu,
    /「(\d+)\.(\d+)(\.(\d+))?」/gu,
  ];
  let out = line;
  for (const pattern of patterns) {
    out = out.replace(pattern, (match, a, b, __, c) => {
      // 版本号形态（1.0.x / 0.5.x）不动
      if (a === "1" && b === "0") return match;
      if (a === "0" && b === "5") return match;
      const tail = c === undefined ? "" : `.${c}`;
      return match.replace(`${a}.${b}${tail}`, `${bump(a)}.${b}${tail}`);
    });
  }
  return out;
}

let changed = 0;
let headingChanges = 0;
let refChanges = 0;

for (const name of readdirSync(DIR).filter((file) => file.endsWith(".md")).sort()) {
  const path = join(DIR, name);
  const before = readFileSync(path, "utf8");
  const lines = before.split(/\r?\n/u);
  let inFence = false;
  const after = lines.map((line) => {
    if (/^\s*```/u.test(line)) {
      inFence = !inFence;
      return line;
    }
    if (inFence) return line;

    const heading = /^(#{1,3})\s+(\d+)(\.[\d.]+)?\s+(.*)$/u.exec(line);
    if (heading !== null) {
      const [, hashes, first, rest, title] = heading;
      const replaced = `${hashes} ${bump(first)}${rest ?? ""} ${title}`;
      if (replaced !== line) headingChanges += 1;
      return replaced;
    }

    // 表格行里"整格就是节号"的情况（例如最后那列写 3.8）
    if (/^\s*\|/u.test(line)) {
      const cells = line.split("|");
      for (let index = 0; index < cells.length; index += 1) {
        const cell = cells[index].trim();
        const cellMatch = /^(\d+)\.(\d+)(\.(\d+))?$/u.exec(cell);
        if (cellMatch === null) continue;
        const tail = cellMatch[4] === undefined ? "" : `.${cellMatch[4]}`;
        cells[index] = ` ${bump(cellMatch[1])}.${cellMatch[2]}${tail} `;
      }
      line = cells.join("|");
    }

    const explicit = bumpExplicit(line);
    const bare = bumpBare(explicit);
    if (bare !== line) refChanges += 1;
    return bare;
  });

  const text = after.join("\n");
  if (text !== before) {
    changed += 1;
    if (!checkOnly) writeFileSync(path, text, "utf8");
    console.log(`${name}: 标题 ${String(headingChanges)} 处、引用行 ${String(refChanges)} 行`);
  }
  headingChanges = 0;
  refChanges = 0;
}

console.log(`${checkOnly ? "（预演）" : ""}改动文件 ${String(changed)} 个`);
