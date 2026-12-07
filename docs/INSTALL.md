# 安装说明

STM32 Forge 有四种用法，选一种装即可；工具集完全一样（同一份 `tools/register-all.ts`），差别只在交互方式。

| 你用什么 | 装哪一段 | 得到什么 |
|---|---|---|
| DeepSeek Harness | [§1](#1-deepseek-harness原生插件) | 37+ 工具、7 条斜杠命令、SKILL、会话内「调试台」面板、设置页 |
| Claude Code / Codex / Kun / WorkBuddy / Cursor | [§2](#2-任何-mcp-客户端claude-code--codex--kun--workbuddy--cursor) | 同一套工具（MCP stdio），没有命令与面板 |
| 终端 / CI | [§3](#3-命令行) | `stm32forge tools\|doctor\|build\|flash\|…` |
| 自己的程序 | [§4](#4-嵌到自己的-host) | `import { createToolHost } from "dsh-stm32-forge/mcp"` |

**先决条件只有两个**：Node ≥ 20、以及一个能跑 `node` 的终端。**编译、烧录、调试所需的工具链不是安装前提**——没有它也能装、能读 `.ioc`、能算时钟、能出体检报告，只是最后两步做不了。

---

## 1. DeepSeek Harness（原生插件）

```powershell
dsh plugin --profile web add github:kcylp/dsh-stm32-forge
```

- `--profile web` 换成你的 profile 名（桌面端通常是 `desktop`）。profile 是**全局层**：装进它，任何工作区、任何模型、任何新会话都能用。
- 装完**完全退出 DSH 再启动**（插件层只在进程启动时加载）。
- 桌面端由 Electron 独占 profile：必须重启应用，热加载不生效。

验证：

```powershell
dsh plugin --profile web why dsh-stm32-forge   # 应显示 0.3.x
```

重启后在对话里说「帮我体检一下 STM32 环境」，模型会调 `stm32_doctor`；侧边栏设置里会出现「STM32 工具链」页；会话页签里出现「调试台」。

升级 / 卸载：

```powershell
dsh plugin --profile web add github:kcylp/dsh-stm32-forge#v0.3.0   # 指定版本
dsh plugin --profile web remove dsh-stm32-forge
```

> ⚠️ 不要与 `dsh-stm32` / `dsh-plugin-stm32-workbench` / `@lylgj/dsh-stm32-toolkit` 同时启用：工具名相同，宿主会拒绝注册（`tool "stm32_build" is already registered`）。本插件已覆盖它们全部固件侧能力，见 [docs/MIGRATION.md](MIGRATION.md)。

---

## 2. 任何 MCP 客户端（Claude Code / Codex / Kun / WorkBuddy / Cursor）

把仓库放到本地任意目录，然后在客户端的 MCP 配置里加一项：

```jsonc
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["D:/path/to/dsh-stm32-forge/lib/mcp/main.js"],
      "cwd": "D:/work/blink"
    }
  }
}
```

- `cwd` 决定工程解析的默认目录，**建议设成你的项目根**；也可以写成 `args` 里的 `--cwd D:/work/blink`。
- 仓库里已经带有编译好的 `lib/`，不需要 `pnpm install`、不需要构建。
- 逐客户端细节（`claude mcp add`、Codex 的 `config.toml`）见 [docs/MCP.md](MCP.md)。

验证：

```powershell
# 手测：贴一行 JSON-RPC，应回 42 个工具
'{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | node D:/path/to/dsh-stm32-forge/lib/mcp/main.js
```

---

## 3. 命令行

```powershell
cd D:/path/to/dsh-stm32-forge
node lib/cli/main.js tools                          # 列出 42 个工具
node lib/cli/main.js doctor --dir D:\work\blink      # 体检：缺什么、探针通不通
node lib/cli/main.js env    --dir D:\work\blink      # 只出安装计划，不动磁盘
node lib/cli/main.js project --dir D:\work\blink --mcu STM32F103C8T6
node lib/cli/main.js build  --dir D:\work\blink
node lib/cli/main.js flash  --dir D:\work\blink
```

想当全局命令用：

```powershell
npm link            # 之后可以直接 stm32forge tools
```

---

## 4. 嵌到自己的 Host

```ts
import { createToolHost, createMcpServer } from "dsh-stm32-forge/mcp";

// 只想拿工具定义
const host = createToolHost({ cwd: "D:/work/blink" });
for (const [name, tool] of host.tools) console.log(name, tool.description);

// 或者直接起一个 MCP server
const server = createMcpServer({ cwd: "D:/work/blink", version: "0.3.0" });
await server.handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/list" });
```

引擎本身零宿主依赖：`import { runBuild } from "dsh-stm32-forge/engine/build"` 也能用，只要给它一个 `SubprocessService`（`createNodeSubprocess()` 就是现成的实现）。

---

## 5. 工具链（可选，做编译/烧录/调试时才需要）

装与不装互不影响：`stm32_doctor` 永远告诉你在哪、缺什么、怎么装。

| 能力 | 需要 | 一条命令（Windows / MSYS2） |
|---|---|---|
| 编译（GCC 路线） | `arm-none-eabi-gcc`、`cmake`、`ninja` | `stm32_env_install` 出计划 → 加 `dryRun:false, confirm:true` 真装 |
| 编译（Keil 路线） | Keil MDK（`UV4.exe`） | 自行安装后设 `KEIL_ROOT=C:/Keil_v5`；构建用 `stm32_build` 的 `backend:"keil"` |
| 烧录/调试（J-Link 路线） | SEGGER J-Link 软件（`JLink.exe`） | 自行安装后设 `JLINK_HOME`；烧录用 `stm32_flash` 的 `backend:"jlink"` |
| 烧录/调试 | `openocd`（或 pyOCD / J-Link）+ 探针 | 同上；打不开探针先看 `stm32_doctor` 的「残留进程」段 |
| 生成代码 | STM32CubeMX（含内置 JRE）+ 对应固件包 | ST 官网装；`stm32_firmware_install` 可代下固件包 |
| 读数据手册 | poppler（`pdftotext` / `pdftoppm`） | `pacman -S mingw-w64-ucrt-x86_64-poppler` |

工具链位置有四个来源，优先级从高到低：工具参数（`binDirs` / `cubeMxRoots`）> 环境变量 > `~/.stm32-forge/config.json` > 内置发现。

### 环境变量（v0.5 起的新名字）

| 变量 | 作用 | 旧名（仍识别） |
|---|---|---|
| `STM32_FORGE_HOME` | 数据根（配置 / 证据 / 快照 / 备忘），默认 `~/.stm32-forge` | `DSH_STM32_HOME` |
| `STM32_FORGE_CONFIG` | 配置文件路径 | `DSH_STM32_CONFIG` |
| `STM32_FORGE_CACHE` | 下载缓存 | `DSH_STM32_CACHE` |
| `STM32_FORGE_DOWNLOADS` | 安装包下载目录 | `DSH_STM32_DOWNLOADS` |
| `STM32_FORGE_EVIDENCE` | 证据目录 | `DSH_STM32_EVIDENCE` |
| `STM32_FORGE_OFFLINE` | 设为 `1` 禁止联网下载 | `DSH_STM32_OFFLINE` |
| `STM32_FORGE_ASSETS` / `STM32_FORGE_FACTS` | 覆盖资源目录 / 芯片事实目录 | `DSH_STM32_ASSETS` / `DSH_STM32_FACTS` |

旧变量不需要手工改名：三个入口（DSH 插件、MCP server、CLI）启动时会把 `DSH_STM32_*` **复制**成 `STM32_FORGE_*`（新名已存在则不覆盖）。数据目录同理：`~/.stm32-forge` 不存在而 `~/.dsh-stm32` 存在时**改名一次**；改名失败（跨盘 / 被占用）就原地继续用旧目录，功能不降级。

---

## 6. 排错

| 现象 | 原因 | 处理 |
|---|---|---|
| `tool "stm32_build" is already registered` | 与上游三个插件之一同时启用 | 卸掉旧插件，两者只能留一个 |
| 装完看不到工具 | 没重启宿主 | 完全退出再启动；桌面端必须重启应用 |
| `dsh plugin … why` 显示 `missing` | 依赖没装上（离线/代理） | 在 profile 目录跑 `dsh plugin --profile <名字> install` |
| MCP 连上但工具为空 | `lib/mcp/main.js` 路径不对 | 用 §2 的手测命令验证路径 |
| 工程被解析到别的目录 | MCP 没设 `cwd` | 显式传 `--cwd` |
| 体检说「找不到探针」 | 线只能供电 / BOOT0 接错 / 调试器被占用 | 按 `stm32_doctor` 列出的设备与提示逐个排 |
| 想退回上游 | — | `dsh plugin remove dsh-stm32-forge` 后装回原插件，配置与工程不动 |

完整对照见 [docs/MIGRATION.md](MIGRATION.md)；验证方式见 [docs/MCP.md](MCP.md) 与 `test/`。
