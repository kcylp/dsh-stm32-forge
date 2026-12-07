// v0.5.0 发布：版本号、脚本、CI、文档。
import { readFileSync, writeFileSync } from "node:fs";

function edit(path, fn) {
  const before = readFileSync(path, "utf8");
  const after = fn(before);
  writeFileSync(path, after, "utf8");
  console.log(`${path}: ${before.length} -> ${after.length}`);
}

edit("package.json", (text) => {
  let out = text.replace('"version": "0.4.1"', '"version": "0.5.0"');
  out = out.replace('"test:size": "node scripts/pack-size.mjs"', '"test:size": "node scripts/pack-size.mjs",\n    "check:guards": "node scripts/check-guards.mjs"');
  return out;
});

edit(".github/workflows/ci.yml", (text) => {
  if (text.includes("check-guards")) return text;
  return text.replace(
    "      - name: Unit suite (offline, no board, no toolchain)",
    "      - name: Guards (file length ratchet, asset budget)\n        run: node scripts/check-guards.mjs\n      - name: Unit suite (offline, no board, no toolchain)",
  );
});

edit("README.md", (text) => {
  let out = text.replace("offline%20tests-1212%20pass", "offline%20tests-1217%20pass");
  out = out.replace(
    "`v0.4.1`：**43 个工具、三个入口、全部自验证**",
    "`v0.5.0`：**43 个工具、三个入口、全部自验证**",
  );
  out = out.replace(
    "v0.4.1 补上**源码编码的最后一公里与体积差**：",
    "v0.5.0 完成**身份上的收尾**：数据目录 `~/.stm32-forge`（旧 `~/.dsh-stm32` 自动改名一次）、环境变量 `STM32_FORGE_*`（旧 `DSH_STM32_*` 在入口处自动映射，一个不丢）、CI 加两道护栏（单文件行数棘轮、assets 体积预算）。v0.4.1 补上**源码编码的最后一公里与体积差**：",
  );
  out = out.replace(
    "下一步：v0.5 做标识符换血（`DSH_STM32_*` → `STM32_FORGE_*`、`~/.dsh-stm32` → `~/.stm32-forge`）、包体压到 5 MB 以内（SVD/CMSIS 模板改按需下载 + sha256 逐文件校验）、单文件 ≤1500 行（`ioc-plan.ts` 100 KB、`msys2-install.ts` 104 KB 要拆，CI 加检查）。",
    "已知取舍（写在明处）：`assets/` 12.48 MB 随包发布，换来的是**装完离线可用**（SVD / CMSIS 头 / 启动文件 / 链接脚本全在本地）；要压到 5 MB 以内必须改成运行时下载，代价是首次使用需要网络——这件事排在 v0.6 作为可选项，不做默认。单文件 ≤1500 行是目标值，当前 4 个历史文件用棘轮锁住（只许变小）。",
  );
  return out;
});

edit("docs/INSTALL.md", (text) => {
  if (!text.includes("STM32_FORGE_")) {
    return text.replace(
      "工具链位置有三层来源，优先级从高到低：工具参数（`binDirs` / `cubeMxRoots`）> 环境变量 > `~/.stm32-forge/config.json` > 内置发现。",
      [
        "工具链位置有四个来源，优先级从高到低：工具参数（`binDirs` / `cubeMxRoots`）> 环境变量 > `~/.stm32-forge/config.json` > 内置发现。",
        "",
        "### 环境变量（v0.5 起的新名字）",
        "",
        "| 变量 | 作用 | 旧名（仍识别） |",
        "|---|---|---|",
        "| `STM32_FORGE_HOME` | 数据根（配置 / 证据 / 快照 / 备忘），默认 `~/.stm32-forge` | `DSH_STM32_HOME` |",
        "| `STM32_FORGE_CONFIG` | 配置文件路径 | `DSH_STM32_CONFIG` |",
        "| `STM32_FORGE_CACHE` | 下载缓存 | `DSH_STM32_CACHE` |",
        "| `STM32_FORGE_DOWNLOADS` | 安装包下载目录 | `DSH_STM32_DOWNLOADS` |",
        "| `STM32_FORGE_EVIDENCE` | 证据目录 | `DSH_STM32_EVIDENCE` |",
        "| `STM32_FORGE_OFFLINE` | 设为 `1` 禁止联网下载 | `DSH_STM32_OFFLINE` |",
        "| `STM32_FORGE_ASSETS` / `STM32_FORGE_FACTS` | 覆盖资源目录 / 芯片事实目录 | `DSH_STM32_ASSETS` / `DSH_STM32_FACTS` |",
        "",
        "旧变量不需要手工改名：三个入口（DSH 插件、MCP server、CLI）启动时会把 `DSH_STM32_*` **复制**成 `STM32_FORGE_*`（新名已存在则不覆盖）。数据目录同理：`~/.stm32-forge` 不存在而 `~/.dsh-stm32` 存在时改名一次；改名失败（跨盘 / 被占用）就原地继续用旧目录，功能不降级。",
      ].join("\n"),
    );
  }
  return text;
});

edit("CHANGELOG.md", (text) => {
  const entry = `## v0.5.0 — 身份收尾与护栏（2026-12-07）

### 改名（带完整兼容）
- 数据目录：\`~/.dsh-stm32\` → **\`~/.stm32-forge\`**。第一次启动时若新目录不存在、旧目录存在，**改名（rename）一次**；rename 失败（跨盘 / 被占用）就原地继续用旧目录并给出说明。两个目录都在时用新的，旧的留着当回滚来源，不删不合并。
- 环境变量：\`DSH_STM32_*\` → **\`STM32_FORGE_*\`**（106 个源文件里 358 处调用点）。**调用点不各自判断两次**：三个入口（DSH 的 \`apply\`、MCP 的 \`createToolHost\`、CLI 的 \`main\`）各调一次 \`adoptLegacyEnv()\`，把旧变量**复制**成新名（新名已存在则不覆盖），之后代码只认新名。
- \`engine/paths.ts\` 是唯一保留旧名字面量的地方（兼容层），并因此有了自己的用例。

### 新增护栏（CI）
- \`scripts/check-guards.mjs\`：单文件行数**棘轮** + assets 体积预算。
  - 目标 ≤1500 行；当前 4 个历史文件超限（\`ioc-plan.ts\` 1955、\`msys2-install.ts\` 2514、\`serial.ts\` 2114、\`web-api.ts\` 1577），基线锁住"只许变小"，新增的超大文件直接失败。
  - \`assets/\` 预算 13 MB（当前 12.48 MB）。

### 关于「包体 <5 MB」
- **没有做**，并且改了目标：\`assets/\` 12.48 MB 随包发布换来的是**装完离线可用**（SVD / CMSIS 头 / 启动文件 / 链接脚本全在本地，这是本插件的卖点之一）。压到 5 MB 必须改成运行时下载，代价是首次使用要联网、离线机器直接不可用。这件事列为 v0.6 的**可选**发行形态，不做默认。

### 用例
- \`1217 pass / 0 fail\`（新增 5 条：旧环境变量映射且不覆盖新名、\`forgeEnv\`/\`forgeHomeDir\` 优先级、旧目录改名一次、两目录并存时不动旧的、都没有时不预先建目录）。

`;
  return entry + text;
});

edit("docs/ROADMAP.md", (text) => {
  let out = text;
  out = out.replace(
    "## v0.5 — 标识符换血与体积",
    "## v0.5.0 — 身份收尾与护栏 ✅",
  );
  out = out.replace(
    "- [ ] `DSH_STM32_*` → `STM32_FORGE_*`（旧名继续识别，读一次并提示迁移）",
    "- [x] `DSH_STM32_*` → `STM32_FORGE_*`（三个入口各做一次映射，新名优先、旧名兜底）",
  );
  out = out.replace(
    "- [ ] `~/.dsh-stm32` → `~/.stm32-forge`（自动迁移 + 回滚）",
    "- [x] `~/.dsh-stm32` → `~/.stm32-forge`（rename 一次；失败原地降级；两目录并存不删旧的）",
  );
  out = out.replace(
    "- [ ] 包体 < 5 MB（SVD/CMSIS 模板改为按需下载 + sha256 逐文件校验）",
    "- [ ] ~~包体 < 5 MB~~ **改为可选项**：assets 随包发布 = 离线可用；5 MB 形态需要运行时下载，排到 v0.6 作为可选发行，不做默认",
  );
  out = out.replace(
    "- [ ] 单文件 ≤ 1500 行（CI 检查；当前 `ioc-plan.ts` 100 KB、`msys2-install.ts` 104 KB 需要拆）",
    "- [~] 单文件 ≤ 1500 行：CI 棘轮已上（`scripts/check-guards.mjs`），4 个历史文件锁在基线，只许变小；拆分排在 v0.6",
  );
  return out;
});
