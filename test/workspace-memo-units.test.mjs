import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { recallWorkspace, rememberWorkspace, workspaceMemoPath } from "../lib/engine/workspace-memo.js";

function tempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test("workspaceMemoPath：默认在 ~/.stm32-forge 下，可用 STM32_FORGE_HOME 覆盖", () => {
  const home = tempDir("memo-home-");
  const env = { STM32_FORGE_HOME: home };
  assert.equal(workspaceMemoPath(env), path.join(home, "last-workspace.txt"));
  assert.match(workspaceMemoPath({}), /\.stm32-forge[\\/]last-workspace\.txt$/u);
});

test("rememberWorkspace：写入后可读回，空白目录不覆盖已有记录", () => {
  const env = { STM32_FORGE_HOME: tempDir("memo-write-") };
  assert.equal(recallWorkspace(env), "", "没写过时读回空串");

  rememberWorkspace("D:/work/demo", env);
  assert.equal(recallWorkspace(env), "D:/work/demo");

  rememberWorkspace("   ", env);
  assert.equal(recallWorkspace(env), "D:/work/demo", "空白目录不该把记录清掉");

  rememberWorkspace("D:/work/other", env);
  assert.equal(recallWorkspace(env), "D:/work/other", "后写覆盖前写");
});

test("recallWorkspace：目录不存在时返回空串而不是抛错", () => {
  const env = { STM32_FORGE_HOME: path.join(tempDir("memo-missing-"), "nope") };
  assert.equal(recallWorkspace(env), "");
});
