// v0.5 改名兼容的离线用例：旧环境变量与旧数据目录必须"接得上"，但不能"悄悄搬走"。
//
// 这三条是不做破坏性迁移的底线：
//   1. 旧变量 DSH_STM32_X 会被复制成 STM32_FORGE_X，新名已存在时**不覆盖**；
//   2. ~/.dsh-stm32 存在而 ~/.stm32-forge 不存在时改名一次；rename 失败就继续用旧目录；
//   3. 两个目录都在时用新的，不动旧的（回滚来源）。

import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const { adoptLegacyEnv, resetEnvAdoptionForTest, forgeEnv, forgeHomeDir, FORGE_HOME_NAME, LEGACY_HOME_NAME } = await import(
  "../lib/engine/paths.js"
);

function freshHome() {
  return mkdtempSync(join(tmpdir(), "forge-home-"));
}

test("旧环境变量被复制成新名；新名已存在时不覆盖", () => {
  resetEnvAdoptionForTest();
  const env = { DSH_STM32_CACHE: "old-cache", DSH_STM32_NO_CONFIG: "1", STM32_FORGE_NO_CONFIG: "keep-me" };
  const adoption = adoptLegacyEnv(env, freshHome());
  assert.deepEqual(adoption.adopted.sort(), ["DSH_STM32_CACHE → STM32_FORGE_CACHE"]);
  assert.equal(env.STM32_FORGE_CACHE, "old-cache");
  assert.equal(env.STM32_FORGE_NO_CONFIG, "keep-me", "新名优先，旧值不许覆盖它");
  // 只做一次：第二次调用不再重复搬运
  const second = adoptLegacyEnv(env, freshHome());
  assert.deepEqual(second.adopted, []);
});

test("forgeEnv / forgeHomeDir：新名优先，旧名兜底", () => {
  assert.equal(forgeEnv("CACHE", { STM32_FORGE_CACHE: "a", DSH_STM32_CACHE: "b" }), "a");
  assert.equal(forgeEnv("CACHE", { DSH_STM32_CACHE: "b" }), "b");
  assert.equal(forgeEnv("CACHE", {}), undefined);
  assert.equal(forgeHomeDir({ STM32_FORGE_HOME: "D:/forge" }), "D:/forge");
  assert.equal(forgeHomeDir({ DSH_STM32_HOME: "D:/legacy" }), "D:/legacy");
});

test("数据目录：旧目录改名成新目录（一次），成功后旧路径消失", () => {
  resetEnvAdoptionForTest();
  const home = freshHome();
  try {
    const legacy = join(home, LEGACY_HOME_NAME);
    mkdirSync(legacy, { recursive: true });
    writeFileSync(join(legacy, "config.json"), "{}", "utf8");
    const adoption = adoptLegacyEnv({}, home);
    const forge = join(home, FORGE_HOME_NAME);
    assert.equal(adoption.home.path, forge);
    assert.equal(adoption.home.migrated, true);
    assert.equal(existsSync(join(forge, "config.json")), true, "内容要跟着走");
    assert.equal(existsSync(legacy), false, "改名之后旧目录不该还在");
    assert.match(adoption.home.note, /已迁移/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("数据目录：两个都存在时用新的，旧的原样留着", () => {
  resetEnvAdoptionForTest();
  const home = freshHome();
  try {
    mkdirSync(join(home, LEGACY_HOME_NAME), { recursive: true });
    mkdirSync(join(home, FORGE_HOME_NAME), { recursive: true });
    writeFileSync(join(home, LEGACY_HOME_NAME, "keep.txt"), "legacy", "utf8");
    const adoption = adoptLegacyEnv({}, home);
    assert.equal(adoption.home.path, join(home, FORGE_HOME_NAME));
    assert.equal(adoption.home.migrated, false);
    assert.equal(existsSync(join(home, LEGACY_HOME_NAME, "keep.txt")), true, "旧目录不许被删");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("数据目录：都没有时给出新路径、什么都不建（不预先造目录）", () => {
  resetEnvAdoptionForTest();
  const home = freshHome();
  try {
    const adoption = adoptLegacyEnv({}, home);
    assert.equal(adoption.home.path, join(home, FORGE_HOME_NAME));
    assert.equal(existsSync(join(home, FORGE_HOME_NAME)), false);
    assert.equal(adoption.home.note, "");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
