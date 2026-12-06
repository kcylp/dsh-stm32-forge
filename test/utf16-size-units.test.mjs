// UTF-16 源码读写 + 构建间体积差的离线用例。
//
// UTF-16 是「Windows 记事本另存为 Unicode」与部分 Keil 工程的真实形态：这类文件里满是
// 0x00 字节，如果按字节扫行、按 UTF-8 拼行尾，切出来就是乱码。这里锁住三件事：
// 识别、解码、以及「写回后 BOM 与中文注释字节不变」。
//
// 体积差锁的是「记账诚实」：没有基线就说没有，有基线就必须给带正负号的差值。

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const { detectEncoding, decodeText, encodeText, describeEncoding } = await import("../lib/engine/text-file.js");
const { patchUserCode } = await import("../lib/engine/code-patch.js");
const { recordSize, readSizeSnapshot, sizePath, diffSize } = await import("../lib/engine/size.js");

function utf16leFile(text) {
  return Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]);
}

function utf16beFile(text) {
  const le = Buffer.from(text, "utf16le");
  const be = Buffer.from(le);
  be.swap16();
  return Buffer.concat([Buffer.from([0xfe, 0xff]), be]);
}

const SOURCE = [
  "/* 中文注释：灯闪一秒 */",
  "int main(void) {",
  "  /* USER CODE BEGIN 0 */",
  "  /* USER CODE END 0 */",
  "  while (1) {}",
  "}",
  "",
].join("\r\n");

test("UTF-16LE：识别 / 解码 / 中文注释", () => {
  const bytes = utf16leFile(SOURCE);
  assert.equal(detectEncoding(bytes), "utf16le");
  assert.equal(describeEncoding("utf16le"), "UTF-16LE（带 BOM）");
  const text = decodeText(bytes, "utf16le");
  assert.match(text, /中文注释/);
  assert.match(text, /USER CODE BEGIN 0/);
  // 纯 ASCII 与中文都要能编码回去（UTF-16 有编码器，这一点和 GBK 不同）
  const encoded = encodeText("中文 + ascii", "utf16le");
  assert.equal(encoded.ok, true);
  assert.equal(encoded.bytes.toString("utf16le"), "中文 + ascii");
});

test("UTF-16LE：patchUserCode 只改 USER CODE 块，BOM 与中文注释字节不变", () => {
  const dir = mkdtempSync(join(tmpdir(), "forge-utf16-"));
  try {
    const file = join(dir, "main.c");
    const before = utf16leFile(SOURCE);
    writeFileSync(file, before);
    const report = patchUserCode({ projectDir: dir, file: "main.c", block: "0", code: "uint32_t t = 0;" });
    assert.equal(report.ok, true, report.errors.join("；"));
    const after = readFileSync(file);
    // BOM 还在
    assert.deepEqual([after[0], after[1]], [0xff, 0xfe]);
    const text = decodeText(after, "utf16le");
    assert.match(text, /uint32_t t = 0;/);
    assert.match(text, /中文注释：灯闪一秒/, "块外的中文注释必须原样保留");
    // 行尾仍是 CRLF（UTF-16 下的 CRLF 是按编码写出来的）
    assert.equal(text.includes("\r\n"), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("UTF-16BE：能读，但写回明确拒绝（按字节拼接会切坏双字节）", () => {
  const bytes = utf16beFile(SOURCE);
  assert.equal(detectEncoding(bytes), "utf16be");
  assert.match(decodeText(bytes, "utf16be"), /中文注释/);
  const encoded = encodeText("hi", "utf16be");
  assert.equal(encoded.ok, false);
  assert.match(encoded.error, /UTF-8 或 UTF-16LE/);
});

test("体积差：第一次只记基线，第二次给带正负号的差值，坏文件当作没有基线", () => {
  const dir = mkdtempSync(join(tmpdir(), "forge-size-"));
  try {
    const first = recordSize(dir, { flash: 1000, ram: 200, artifact: "blink.elf", artifactBytes: 4096, at: "2026-12-06T00:00:00.000Z" });
    assert.equal(first.hasBaseline, false);
    assert.match(first.summary, /基线/);
    assert.equal(readSizeSnapshot(dir)?.flash, 1000);

    const second = recordSize(dir, { flash: 1200, ram: 180, at: "2026-12-06T01:00:00.000Z" });
    assert.equal(second.hasBaseline, true);
    assert.equal(second.flash, 200);
    assert.equal(second.ram, -20);
    assert.match(second.summary, /Flash \+200 B（\+20\.00%）/);
    assert.match(second.summary, /RAM -20 B/);

    const third = recordSize(dir, { flash: 1200, ram: 180 });
    assert.match(third.summary, /±0/, "没变就写 ±0，不要含糊");

    // 损坏的快照：当作没有基线，不抛
    writeFileSync(sizePath(dir), "{not json", "utf8");
    assert.equal(readSizeSnapshot(dir), null);
    const afterCorrupt = recordSize(dir, { flash: 10, ram: 10 });
    assert.equal(afterCorrupt.hasBaseline, false);

    assert.equal(diffSize(null, { flash: 1, ram: 1 }), "");
    assert.match(diffSize({ at: "", flash: 10, ram: 10, artifact: "", artifactBytes: 0 }, { flash: 15, ram: 9 }), /\+5 B/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
