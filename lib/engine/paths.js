/**
 * 路径与环境的唯一入口：把「本插件把东西放哪、读哪些环境变量」收拢到一处。
 *
 * v0.5 起名字从 `dsh-` 前缀换成了一条自己的线：数据目录 `~/.stm32-forge`、
 * 环境变量 `STM32_FORGE_*`。换名字的理由很实在——它已经不只是一个 DSH 插件了
 * （MCP server、CLI、嵌到别人 Host 里都在用），继续叫 `dsh-stm32` 会让人以为只能配 DSH。
 *
 * 兼容策略（不做破坏性迁移）：
 *  1. **环境变量**：先认 `STM32_FORGE_<X>`，没有再认旧的 `DSH_STM32_<X>`；
 *     `adoptLegacyEnv()` 在入口处把旧变量**复制**成新变量，其余代码只读新名，
 *     所以 106 处调用点不需要各自判断两次。
 *  2. **数据目录**：`~/.stm32-forge` 不存在而 `~/.dsh-stm32` 存在时，**改名（rename）**一次；
 *     rename 失败（跨盘、被占用）就原地继续用旧目录，功能不降级——绝不复制一半就删。
 *  3. 两台目录都存在时：用新的，旧的只作为回滚来源（不合并、不删除）。
 */
import { existsSync, renameSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
export const FORGE_ENV_PREFIX = "STM32_FORGE_";
export const LEGACY_ENV_PREFIX = "DSH_STM32_";
export const FORGE_HOME_NAME = ".stm32-forge";
export const LEGACY_HOME_NAME = ".dsh-stm32";
/** 数据根：`STM32_FORGE_HOME` > 旧 `DSH_STM32_HOME` > `~/.stm32-forge`。 */
export function forgeHomeDir(env = process.env) {
    const direct = env[`${FORGE_ENV_PREFIX}HOME`];
    if (typeof direct === "string" && direct !== "")
        return direct;
    const legacy = env[`${LEGACY_ENV_PREFIX}HOME`];
    if (typeof legacy === "string" && legacy !== "")
        return legacy;
    return join(homedir(), FORGE_HOME_NAME);
}
let adoption = null;
/**
 * 入口处调用一次（DSH 的 apply、MCP 的 createToolHost、CLI 的 main）。
 * 幂等：重复调用只会在第一次真正做事。
 */
export function adoptLegacyEnv(env = process.env, home = homedir()) {
    // 第二次调用不再搬：返回记忆下来的 home，但 adopted 为空，免得调用方重复打印"已映射 N 个"。
    if (adoption !== null)
        return { adopted: [], home: adoption.home, alreadyAdopted: true };
    const adopted = [];
    for (const [key, value] of Object.entries(env)) {
        if (!key.startsWith(LEGACY_ENV_PREFIX) || key === `${LEGACY_ENV_PREFIX}HOME`)
            continue;
        if (value === undefined)
            continue;
        const next = FORGE_ENV_PREFIX + key.slice(LEGACY_ENV_PREFIX.length);
        if (env[next] !== undefined)
            continue;
        env[next] = value;
        adopted.push(`${key} → ${next}`);
    }
    adoption = { adopted, home: migrateHome(env, home) };
    return adoption;
}
/** 只在第一次调用时尝试把 `~/.dsh-stm32` 改名成 `~/.stm32-forge`。 */
function migrateHome(env, home = homedir()) {
    const legacy = env[`${LEGACY_ENV_PREFIX}HOME`];
    if (typeof legacy === "string" && legacy !== "") {
        return { path: legacy, migrated: false, note: "用的是 DSH_STM32_HOME 指定的目录（旧变量，仍有效）" };
    }
    const legacyPath = join(home, LEGACY_HOME_NAME);
    const forgePath = join(home, FORGE_HOME_NAME);
    if (existsSync(forgePath)) {
        return { path: forgePath, migrated: false, note: "" };
    }
    if (!existsSync(legacyPath)) {
        return { path: forgePath, migrated: false, note: "" };
    }
    try {
        renameSync(legacyPath, forgePath);
        return { path: forgePath, migrated: true, note: `数据目录已迁移：${LEGACY_HOME_NAME} → ${FORGE_HOME_NAME}` };
    }
    catch (error) {
        return {
            path: legacyPath,
            migrated: false,
            note: `数据目录迁移失败（${error instanceof Error ? error.message : String(error)}），继续使用 ${LEGACY_HOME_NAME}`,
        };
    }
}
/** 测试用：清掉"只做一次"的记忆。 */
export function resetEnvAdoptionForTest() {
    adoption = null;
}
/** 读一个配置项：新名优先、旧名兜底（对 env 的读取只应该走这里）。 */
export function forgeEnv(name, env = process.env) {
    const next = env[FORGE_ENV_PREFIX + name];
    if (next !== undefined)
        return next;
    return env[LEGACY_ENV_PREFIX + name];
}
