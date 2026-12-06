# 架构

## 一句话

**一套引擎，四个入口，一个包。** 引擎是纯 Node 逻辑，DSH 插件 / MCP server / CLI / SKILL 都只是它的壳；同一份工具 schema 在 DSH 与 MCP 各注册一次，行为不会分叉。

```
                        ┌──────────────────────────────┐
  DeepSeek Harness ────▶│ lib/index.js  (DSH 入口)      │  tools / commands / panel / skill
  Claude Code ─────────▶│ lib/mcp/main.js (MCP 入口)    │  v0.2
  Codex / Kun ─────────▶│                               │
  WorkBuddy / Cursor ──▶│                               │
  人 / CI ─────────────▶│ lib/cli/main.js (CLI 入口)    │  v0.2
                        └───────────────┬──────────────┘
                                        │ 只调 engine，不反向依赖
                        ┌───────────────▼──────────────┐
                        │ lib/engine/*   (L1 纯逻辑)    │
                        │  · 无宿主依赖、无 UI、无全局态 │
                        └───────────────┬──────────────┘
                        ┌───────────────▼──────────────┐
                        │ lib/engine/subprocess-runner │  (L0 进程)
                        │  spawn / timeout / kill tree │
                        └──────────────────────────────┘
```

### 分层纪律（写进代码评审清单）

| 层 | 规则 |
|---|---|
| L0 `engine/subprocess-runner` | 唯一允许 `spawn` 的地方。超时、退出码、kill 进程树都在这里做，上层拿到的是结构化结果，不是裸 stdout。 |
| L1 `engine/*` | 纯函数 + 显式依赖注入。不许 `import` 任何 `tools/*`、不许读 `ctx`、不许 `process.exit`。测试直接 `import "../lib/engine/x.js"`。 |
| L2 `data/*` | 事实表（芯片、时钟、引脚、CubeMX 预设、工具链搜索根）。只有数据与纯查表函数。 |
| L3 `tools/*` | 模型可见工具：参数校验（schema）、调用 engine、把结果压成「摘要 + 证据」。这里才允许写 DSH 专属字段。 |
| 入口 `index.ts` / `mcp/` / `cli/` | 只做装配与生命周期（`turn/end` 关调试会话、释放探针）。 |

## 为什么是单包多入口，而不是 monorepo

考虑过 `packages/core` + `packages/dsh` + `packages/mcp` + `packages/cli`。否决理由：

1. **上游 1176 条用例 import 的是 `../lib/engine/*.js`**。拆包就要么重写全部 import，要么加路径映射——前者是几百处机械替换（一次失手就是静默跳过测试），后者是把构建复杂度换成"看起来分了层"。
2. **版本漂移**：四个包四个版本号，`mcp` 依赖 `core@^0.2` 而 `dsh` 依赖 `core@^0.3` 的那一天，就会出现"插件里能用、命令行里另一个行为"——正是要消灭的毛病。
3. 单包用 `exports` 分入口，隔离一样成立：外部只能 `import "dsh-stm32-forge/engine/*"`，物理上拿不到 `tools/*`。

结论：**一个包、三个入口、四份文档**。真需要拆的那天，`engine/` 已经是零宿主依赖的干净边界，拆包是机械操作。

## 关键数据流

### 1. 改 `.ioc`（事务，不可跳步）

```
ioc_inspect ──读──▶ 现状摘要（型号/引脚/时钟/中断）
ioc_plan    ──算──▶ 逐键 diff + planId（不写盘）
ioc_apply   ──写──▶ 源文件 sha256 核对 → 备份 → 原子替换
ioc_verify  ──证──▶ 让 CubeMX 自己重读，指出被静默丢弃的外设
（失败/后悔）ioc_rollback ← 按备份回滚
```

### 2. 改代码（只碰 USER CODE）

```
code_patch → 只写 USER CODE BEGIN/END 之间的字节，块外逐字节保留，写前备份
generate   → CubeMX 重新生成时按标签把 USER CODE 搬回；.ioc 未变则跳过（<1s）
```

### 3. 烧录与调试的探针所有权

```
flash        : program + verify + reset run + detach（不建会话，立刻还探针）
debug_session: 只在需要连续调试时开；turn/end 或空闲到期自动关
debug_run    : 停在 main 抓一次现场 → 复位运行 → 释放
```

任何时刻只有一个持有者。`stm32_doctor` 会列出残留的 openocd/gdb 进程与端口占用。

### 4. 证据

每次工具调用都进 `engine/event-bus`，落盘到 `~/.dsh-stm32/evidence/<日期>/<会话>/`（30 秒 flush，默认留 7 天/20 会话）。面板、导出、回放共用同一份记录——面板不是"另一次执行"，只是同一个事件的另一个视图。

## 将要吸收的两块（保持同样的分层）

| 来源 | 落点 | 约束 |
|---|---|---|
| lylgj（MIT）：GDB/MI 深度调试、J-Link、Keil uvprojx + UV4、ELF | `engine/mi` `engine/jlink` `engine/uvprojx` `engine/elf`，工具挂到「调试」「构建」两组 | 不得把 MI 解析塞进工具层；Keil 只走命令行，不碰 GUI |
| airls（MIT）：工程卡、功能契约、结构化诊断、编码感知读写、map | `engine/card` `engine/contract` `engine/diag` `engine/text` `engine/mapfile` | 不引入私有 HTTP 进程；工程卡作为唯一"工程事实"来源，工具不再各自猜目录 |

## 目录

```
src/
  index.ts          DSH 入口：注册工具、命令、面板路由、SKILL，管生命周期
  tools/            37 个工具的参数 schema 与结果投影
  commands/         7 条斜杠命令
  skill/            随包下发的 stm32-workflow SKILL
  engine/           L1：ioc / gen / build / flash / debug / regs / serial / rtt / probe / evidence …
  data/             L2：芯片事实、时钟、引脚、CubeMX 预设、工具链搜索根
  types.ts          宿主契约的最小声明（不引入 DSH 运行时类型）
client/client.js    调试台面板（纯 JS + react，无打包器）
assets/             芯片事实、.ioc 模板、链接脚本、启动文件、SVD（随包）
templates/          工程模板、寄存器模板、串口桥、RTT
test/               1176 条离线用例（不需要板子、不需要工具链）
```
