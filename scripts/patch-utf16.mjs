// 补丁：给 text-file.ts 加 UTF-16LE/BE 识别（LE 可写回，BE 只读），并让行尾字节跟随编码。
import { readFileSync, writeFileSync } from "node:fs";

const path = "src/engine/text-file.ts";
let text = readFileSync(path, "utf8");

function replaceOnce(from, to, label) {
  if (!text.includes(from)) {
    console.error(`MISS: ${label}`);
    process.exitCode = 1;
    return;
  }
  text = text.replace(from, to);
  console.log(`ok: ${label}`);
}

replaceOnce(
  'export type TextEncoding = "utf8" | "utf8-bom" | "gb18030" | "unknown";',
  'export type TextEncoding = "utf8" | "utf8-bom" | "gb18030" | "utf16le" | "utf16be" | "unknown";',
  "encoding union",
);

replaceOnce(
  'const BOM_UTF8: readonly number[] = [0xef, 0xbb, 0xbf];',
  [
    'const BOM_UTF8: readonly number[] = [0xef, 0xbb, 0xbf];',
    '/** Windows 记事本另存为「Unicode」时就是 UTF-16LE + BOM；Keil 老工程里也见得到。 */',
    'const BOM_UTF16LE: readonly number[] = [0xff, 0xfe];',
    'const BOM_UTF16BE: readonly number[] = [0xfe, 0xff];',
  ].join("\n"),
  "utf16 BOM constants",
);

replaceOnce(
  'export function detectEncoding(buffer: Buffer): TextEncoding {\n  if (buffer.length >= 3',
  [
    'export function detectEncoding(buffer: Buffer): TextEncoding {',
    '  // UTF-16 必须先判：它的 BOM 与 UTF-8 不冲突，但内容里满是 0x00，落到后面会被当成「认不出」。',
    '  if (buffer.length >= 2 && buffer[0] === BOM_UTF16LE[0] && buffer[1] === BOM_UTF16LE[1]) return "utf16le";',
    '  if (buffer.length >= 2 && buffer[0] === BOM_UTF16BE[0] && buffer[1] === BOM_UTF16BE[1]) return "utf16be";',
    '  if (buffer.length >= 3',
  ].join("\n"),
  "detect utf16",
);

replaceOnce(
  '  if (encoding === "gb18030") return "GB18030/GBK";\n  return "认不出";',
  '  if (encoding === "gb18030") return "GB18030/GBK";\n  if (encoding === "utf16le") return "UTF-16LE（带 BOM）";\n  if (encoding === "utf16be") return "UTF-16BE（带 BOM，只读）";\n  return "认不出";',
  "describe utf16",
);

replaceOnce(
  '  if (encoding === "gb18030") {\n    try {\n      return new TextDecoder("gb18030").decode(buffer);\n    } catch {\n      return "";\n    }\n  }\n  return "";',
  [
    '  if (encoding === "gb18030") {',
    '    try {',
    '      return new TextDecoder("gb18030").decode(buffer);',
    '    } catch {',
    '      return "";',
    '    }',
    '  }',
    '  if (encoding === "utf16le" || encoding === "utf16be") {',
    '    try {',
    '      return new TextDecoder(encoding === "utf16le" ? "utf-16le" : "utf-16be").decode(buffer.subarray(2));',
    '    } catch {',
    '      return "";',
    '    }',
    '  }',
    '  return "";',
  ].join("\n"),
  "decode utf16",
);

replaceOnce(
  '  return {\n    ok: false,\n    bytes: Buffer.alloc(0),\n    error: "这个文件的编码认不出来（既不是 UTF-8 也不是 GB18030），为避免写坏不做改动。",\n  };',
  [
    '  if (encoding === "utf16le") {',
    '    const body = Buffer.from(text, "utf16le");',
    '    // 写入的片段不带 BOM：BOM 在文件头，由 replaceLineRange 原字节保留。',
    '    return { ok: true, bytes: body, error: "" };',
    '  }',
    '  if (encoding === "utf16be") {',
    '    return {',
    '      ok: false,',
    '      bytes: Buffer.alloc(0),',
    '      error: "UTF-16BE 只支持读取、暂不支持写回：另存为 UTF-8 或 UTF-16LE 再改（BE 的行分割是双字节对齐的，按字节拼接会切坏）。",',
    '    };',
    '  }',
    '  return {',
    '    ok: false,',
    '    bytes: Buffer.alloc(0),',
    '    error: "这个文件的编码认不出来（既不是 UTF-8 / GB18030 / UTF-16），为避免写坏不做改动。",',
    '  };',
  ].join("\n"),
  "encode utf16",
);

// 行尾字节要跟随编码：UTF-16 下 Buffer.from(eol, "utf8") 会写进半个字符。
replaceOnce(
  "  const body = encodeText(newLines.join(eol), encoding);\n  if (!body.ok) return body;\n  return { ok: true, bytes: Buffer.concat([head, body.bytes, Buffer.from(eol, \"utf8\"), tail]), error: \"\" };",
  [
    "  const body = encodeText(newLines.join(eol), encoding);",
    "  if (!body.ok) return body;",
    "  const eolBytes = encodeText(eol, encoding);",
    "  if (!eolBytes.ok) return eolBytes;",
    '  return { ok: true, bytes: Buffer.concat([head, body.bytes, eolBytes.bytes, tail]), error: "" };',
  ].join("\n"),
  "eol bytes follow encoding",
);

writeFileSync(path, text, "utf8");
console.log(`text-file.ts: ${text.length} bytes`);
