# 安装与部署手册

> 适用版本：**v1.0.0**（本文与仓库同版本发布；版本不一致时以 `package.json` 为准）
> 本文是**手把手**的：每条命令都可以照抄，每一步都写清"应该看到什么"和"没看到怎么办"。
> 只想知道怎么用、不想看安装细节的人，装完直接翻 [使用手册](USAGE.md)。

---

## 目录

1. [先搞清楚你要装到哪](#1-先搞清楚你要装到哪)
2. [前置条件](#2-前置条件)
3. [安装方式 A：DeepSeek Harness 插件（推荐）](#3-安装方式-adeepseek-harness-插件推荐)
4. [安装方式 B：任何 MCP 客户端（Claude Code / Codex / Kun / WorkBuddy / Cursor）](#4-安装方式-b任何-mcp-客户端)
5. [安装方式 C：命令行](#5-安装方式-c命令行)
6. [安装方式 D：嵌入你自己的 Host](#6-安装方式-d嵌入你自己的-host)
7. [安装后验证（三层，缺一不可）](#7-安装后验证三层缺一不可)
8. [首次配置：环境变量与配置文件](#8-首次配置环境变量与配置文件)
9. [可选工具链：编译 / 烧录 / 调试 / 生成代码 / 读手册](#9-可选工具链)
10. [升级、降级、回滚、卸载](#10-升级降级回滚卸载)
11. [文件地图：装完多出了什么，哪些能删](#11-文件地图)
12. [排错手册（按症状查）](#12-排错手册)
13. [安全与合规](#13-安全与合规)

---

## 1. 先搞清楚你要装到哪

STM32 Forge 是**一套引擎、四个入口**。你只需要装其中一种，工具集完全一样（同一份 `tools/register-all.ts`，CI 里有集合比对）。

```
                    ┌─────────────────────────────────────────┐
   DeepSeek Harness │ lib/index.js      DSH 插件入口           │ 工具 + 7 命令 + SKILL + 调试台面板
   Claude Code      │ lib/mcp/main.js   MCP stdio 入口         │ 43 个工具（与 DSH 同名同参）
   Codex / Kun      │                                         │
   WorkBuddy/Cursor │                                         │
   终端 / CI        │ lib/cli/main.js   CLI 入口               │ tools / doctor / build / flash …
   你的程序         │ lib/mcp/index.js  编程接口               │ createToolHost / createMcpServer
                    └──────────────────┬──────────────────────┘
                                       │ 只依赖 types.ts 里的服务契约
                    ┌──────────────────▼──────────────────────┐
                    │ lib/engine/*   纯 Node 引擎（零宿主依赖） │
                    └─────────────────────────────────────────┘
```

想清楚三件事再动手：

| 问题 | 影响 |
|---|---|
| 你主要在哪用？ | 决定装 A / B / C / D（也可以都装，互不冲突） |
| 用不用 DSH 桌面版？ | 桌面版由 Electron 独占 profile，**必须重启应用**；Web 版刷新页面 + 重启宿主即可 |
| 有没有板子和工具链？ | 没有也能装、能读 `.ioc`、能出体检报告；编译烧录调试才需要工具链（见 §9） |

---

## 2. 前置条件

### 2.1 必须有

| 项 | 要求 | 检查命令 | 说明 |
|---|---|---|---|
| Node.js | **≥ 20**（推荐 22 LTS 或 24） | `node -v` | 引擎与三个入口都跑在 Node 上 |
| 终端 | PowerShell 5.1+ / Windows Terminal / bash | `$PSVersionTable.PSVersion` | Windows 是一等公民；Linux/macOS 除 CubeMX 生成外均可用 |
| 磁盘 | ≥ 100 MB（包 + 缓存） | — | 解包 15.4 MB；缓存按需增长 |
| 网络 | 安装时需要；之后可离线运行 | `Test-NetConnection github.com -Port 443` | 编译/烧录本身不联网 |

### 2.2 强烈建议有

| 项 | 用途 | 没有会怎样 |
|---|---|---|
| Git | 用 `github:` 方式安装、升级 | 只能用本地 tarball / 目录方式安装 |
| `gh` CLI（可选） | 创建仓库、查 CI | 与本插件使用无关 |

### 2.3 工具链（**不是安装前提**）

这些**装完插件之后再补**，缺什么 `stm32_doctor` 会逐条告诉你，并给出安装命令：

| 能力 | 需要的程序 | 一条命令装（Windows / MSYS2） |
|---|---|---|
| 编译（GCC 路线） | `arm-none-eabi-gcc`、`cmake`、`ninja` | `stm32_env_install` 出计划 → `dryRun:false, confirm:true` 真装 |
| 编译（Keil 路线） | Keil MDK（`UV4.exe`） | 自行安装，设 `KEIL_ROOT=C:/Keil_v5` |
| 烧录 / 调试（OpenOCD 路线） | `openocd`、`arm-none-eabi-gdb` 或 `gdb-multiarch`、SWD 探针 | 同 `stm32_env_install` |
| 烧录（J-Link 路线） | SEGGER J-Link 软件（`JLink.exe`） | 自行安装，设 `JLINK_HOME` |
| 烧录（ST-LINK 备用） | STM32CubeProgrammer CLI | ST 官网下载 |
| 生成代码 / 新建 HAL 工程 | STM32CubeMX（含内置 JRE）+ 对应固件包 | ST 官网下载（需 ST 账号），固件包可在插件里装 |
| 读数据手册 / 原理图 PDF | poppler（`pdftotext` / `pdftoppm`） | `pacman -S mingw-w64-ucrt-x86_64-poppler` |
| 读 KiCad 原理图 | 不需要装 KiCad（纯解析） | — |

---

## 3. 安装方式 A：DeepSeek Harness 插件（推荐）

装进 profile 就是**全局**生效：换工作区、换模型、换会话都能用，因为工具是宿主层注册的，与模型无关。

### 3.1 确认你的 profile 名字

```powershell
echo $env:DSH_PROFILE          # 例如 web、desktop
```

- 看到 `web` / `desktop` 就直接用；
- 空值说明当前 Harness 不是用 profile 启动的，改用 `dsh plugin --profile <你的profile> ...`。

### 3.2 安装（三种来源，选一种）

**① 从 GitHub 装（推荐，可指定版本）**

```powershell
dsh plugin --profile web add github:kcylp/dsh-stm32-forge#v1.0.0
```

**② 从本地 tarball 装（离线 / 代理不通时）**

```powershell
# 先在一台能上网的机器上：
npm pack --pack-destination D:\packs          # 产出 dsh-stm32-forge-<版本>.tgz
# 拷到目标机器后：
dsh plugin --profile web add file:D:\packs\dsh-stm32-forge-1.0.0.tgz
```

**③ 从源码目录装（要改代码时）**

```powershell
git clone https://github.com/kcylp/dsh-stm32-forge.git
cd dsh-stm32-forge
pnpm install --frozen-lockfile
pnpm run build
dsh plugin --profile web add link:D:\work\dsh-stm32-forge
```

> **为什么源码用 `link:` 而不是 `file:`**：`file:` 会把包**复制**进 profile，之后你 `pnpm run build` 出的新 `lib/` 不会被宿主读到，表现为"改了代码、重启后行为没变"。`link:` 读的是你工作区里的 `lib/`。

### 3.3 重启

| 宿主 | 怎么做 |
|---|---|
| Web（`dsh web`） | 在运行 `dsh web` 的终端按 `Ctrl+C`，再重新 `dsh web`；然后刷新浏览器页面 |
| 桌面版 | **完全退出应用**（托盘图标也要退），再启动 |

**为什么必须重启**：插件层（`cordis.patch.yml` / bundle）只在进程启动时加载。热更新只对客户端 UI 模块生效。

### 3.4 确认装上了

```powershell
dsh plugin --profile web list | Select-String stm32-forge
dsh plugin --profile web why dsh-stm32-forge
```

预期看到 `dsh-stm32-forge` 与版本号（`1.0.0`）。看不到就翻 [§12 排错手册](#12-排错手册)。

---

## 4. 安装方式 B：任何 MCP 客户端

Claude Code、Codex、Kun、WorkBuddy、Cursor、Cline 等凡是支持 **MCP stdio** 的客户端都能用。仓库里**已经带编译好的 `lib/`**，所以不需要 `pnpm install`、不需要构建。

### 4.1 准备包目录

把仓库放到一个固定位置（下面假设 `D:\apps\dsh-stm32-forge`）：

```powershell
git clone https://github.com/kcylp/dsh-stm32-forge.git D:\apps\dsh-stm32-forge
Test-Path D:\apps\dsh-stm32-forge\lib\mcp\main.js     # 必须是 True
```

### 4.2 各客户端配置

**Claude Code**

```powershell
claude mcp add stm32-forge --scope user -- node D:/apps/dsh-stm32-forge/lib/mcp/main.js --cwd D:/work/blink
```

或写进项目的 `.mcp.json`：

```jsonc
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["D:/apps/dsh-stm32-forge/lib/mcp/main.js", "--cwd", "D:/work/blink"]
    }
  }
}
```

**Codex**（`~/.codex/config.toml`）

```toml
[mcp_servers.stm32-forge]
command = "node"
args = ["D:/apps/dsh-stm32-forge/lib/mcp/main.js", "--cwd", "D:/work/blink"]
```

**Kun / WorkBuddy / Cursor / 其它**（通用的 `mcpServers` 结构）

```jsonc
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["D:/apps/dsh-stm32-forge/lib/mcp/main.js"],
      "cwd": "D:/work/blink"
    }
  }
}
```

### 4.3 两个关键点

1. **`--cwd` 或 `cwd` 决定工程解析的默认目录**，建议设成你的项目根。不设的话用进程 cwd（通常是客户端安装目录，几乎一定不是你的工程）。
2. **stdout 只写 JSON-RPC，日志全走 stderr**。所以你不需要、也不应该看 stdout 里的"日志"——没有日志，只有响应。

### 4.4 客户端里的用法差异

MCP 侧没有斜杠命令、没有面板。你要么直接对模型说"帮我体检一下 STM32 环境"，要么让它调具体工具（43 个工具见 [工具参考](TOOLS.md)）。命令与面板属于 DSH 宿主那一层。

---

## 5. 安装方式 C：命令行

适合脚本、CI、以及不想开 GUI 的时候。

```powershell
cd D:\apps\dsh-stm32-forge
node lib/cli/main.js tools                          # 43 个工具一览
node lib/cli/main.js doctor  --dir D:\work\blink     # 体检
node lib/cli/main.js env     --dir D:\work\blink     # 工具链缺什么、怎么装（只出计划）
node lib/cli/main.js project --dir D:\work\blink --mcu STM32F103C8T6
node lib/cli/main.js build   --dir D:\work\blink
node lib/cli/main.js flash   --dir D:\work\blink
node lib/cli/main.js call stm32_symbols --args '{"action":"summary"}'
```

想当全局命令用：

```powershell
cd D:\apps\dsh-stm32-forge
npm link                     # 之后可直接：stm32forge doctor --dir .
```

退出码约定：`0` = 成功；`1` = 失败（原因在 stderr，结构化结果在 `--json` 的 stdout 里）。

---

## 6. 安装方式 D：嵌入你自己的 Host

```ts
import { createToolHost, createMcpServer, createNodeSubprocess } from "dsh-stm32-forge/mcp";

// 只要工具定义
const host = createToolHost({ cwd: "D:/work/blink" });
console.log(host.tools.size);                       // 43
const tool = host.tools.get("stm32_doctor")!;
const report = await tool.execute({ projectDir: "D:/work/blink" }, { signal: AbortSignal.timeout(60_000) });

// 或者直接拿一个 MCP server 实例（自己接传输层）
const server = createMcpServer({ cwd: "D:/work/blink", version: "1.0.0" });
const response = await server.handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/list" });

// 只想要引擎
import { runBuild } from "dsh-stm32-forge/engine/build";
await runBuild(createNodeSubprocess(), { projectDir: "D:/work/blink" });
```

`exports` 对外只暴露 `"."`（DSH 入口）、`"./client"`、`"./mcp"`、`"./engine/*"`——`tools/*` 拿不到，边界是物理的。

---

## 7. 安装后验证（三层，缺一不可）

### 第 1 层：进程内工具清单

```powershell
node -e "import('dsh-stm32-forge/mcp').then(m=>{const h=m.createToolHost({});console.log('tools:',h.tools.size)})"
```

预期：`tools: 43`（在包目录里执行；全局装过则任意目录可执行）。

### 第 2 层：MCP 协议握手

```powershell
'{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' | node <包目录>\lib\mcp\main.js
'{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | node <包目录>\lib\mcp\main.js
```

预期：第一行返回 `serverInfo.name = stm32-forge`、`protocolVersion = 2025-06-18`；第二行返回 `"tools":[...43 项]`。

### 第 3 层：DSH 里真的能用

在 DSH 里新开一个会话，说一句：

> 帮我体检一下 STM32 环境，工作目录用 `D:\work\blink`

预期：模型调用 `stm32_doctor`，返回逐项体检结果（缺 arm-none-eabi-gcc / cmake / ninja、探针通不通、端口占用、`.ioc` 告警）。同时侧边栏「设置 → STM32 工具链」出现，会话页签出现「调试台」。

> **面板/设置页不出现**：99% 是浏览器页面没刷新。按 `Ctrl+F5` 强制刷新一次。

---

## 8. 首次配置：环境变量与配置文件

### 8.1 配置文件（最常用）

位置：`~/.stm32-forge/config.json`（Windows 即 `C:\Users\<你>\.stm32-forge\config.json`）。**可以不存在**——不存在时全部走自动发现。

```json
{
  "version": 1,
  "msys64": "E:/msys64",
  "binDirs": [],
  "packages": ["mingw-w64-ucrt-x86_64-arm-none-eabi-gcc", "mingw-w64-ucrt-x86_64-cmake"],
  "cubeMxRoot": "",
  "updatedAt": "2026-12-07T00:00:00.000Z"
}
```

| 字段 | 含义 | 填错会怎样 |
|---|---|---|
| `msys64` | MSYS2 安装根 | 推导不出 `<msys64>/ucrt64/bin` 时工具会报"找不到 gcc"，`stm32_doctor` 会列出搜过哪些目录 |
| `binDirs` | 额外工具链目录（优先于 `msys64` 推导） | 同上 |
| `cubeMxRoot` | CubeMX 安装根 | 生成代码时报"找不到 CubeMX"，不影响编译烧录 |
| `packages` | `stm32_env_install` 默认装的 pacman 包 | 只在安装工具链时用 |

配置文件优先级（从高到低）：**工具参数（`binDirs` / `cubeMxRoots`）> 环境变量 > 配置文件 > 内置发现**。文件 JSON 非法时视为不存在，不影响其它功能。

### 8.2 环境变量（v0.5 起的新名字）

| 变量 | 作用 | 默认 | 旧名（仍识别） |
|---|---|---|---|
| `STM32_FORGE_HOME` | 数据根（配置 / 证据 / 快照 / 备忘） | `~/.stm32-forge` | `DSH_STM32_HOME` |
| `STM32_FORGE_CONFIG` | 配置文件路径 | `%USERPROFILE%\.stm32-forge\config.json` | `DSH_STM32_CONFIG` |
| `STM32_FORGE_CACHE` | 下载缓存（CMSIS 模板等） | `%LOCALAPPDATA%\dsh-stm32\cache` | `DSH_STM32_CACHE` |
| `STM32_FORGE_DOWNLOADS` | 安装包下载目录 | `%LOCALAPPDATA%\dsh-stm32\downloads` | `DSH_STM32_DOWNLOADS` |
| `STM32_FORGE_EVIDENCE` | 证据目录 | `~/.stm32-forge/evidence` | `DSH_STM32_EVIDENCE` |
| `STM32_FORGE_EVIDENCE_FLUSH_SECONDS` | 证据落盘间隔（5–3600） | `30` | `DSH_STM32_EVIDENCE_FLUSH_SECONDS` |
| `STM32_FORGE_EVIDENCE_KEEP_DAYS` | 证据保留天数（0 = 不清理） | `7` | `DSH_STM32_EVIDENCE_KEEP_DAYS` |
| `STM32_FORGE_OFFLINE` | `1` = 禁止联网下载 | 不设 | `DSH_STM32_OFFLINE` |
| `STM32_FORGE_ASSETS` / `STM32_FORGE_FACTS` | 覆盖资源 / 芯片事实目录（开发用） | 包内 `assets/` | `DSH_STM32_ASSETS` / `DSH_STM32_FACTS` |
| `STM32_BIN_DIRS` | 工具链目录候选，`;` 分隔，**整份替换**内置列表 | `C:/msys64/ucrt64/bin` 等 | — |
| `STM32_CUBEMX_ROOT` | CubeMX 安装根，整份替换内置列表 | `C:/Program Files/STMicroelectronics/STM32Cube/STM32CubeMX` | — |
| `STM32_NO_DISCOVER` | `1` = 关闭自动发现（只用内置列表） | 不设 | — |
| `KEIL_ROOT` | Keil 安装根（`UV4.exe` 所在树） | 自动搜 `C:/Keil_v5` 等 | — |
| `JLINK_HOME` | SEGGER J-Link 安装根 | 自动搜 `Program Files/SEGGER/JLink` | — |
| `MSYS2_MIRROR` + `MSYS2_INSTALLER_SHA256` | 覆盖 MSYS2 安装包镜像与校验和（必须成对） | 官方 → TUNA → NJU → 阿里云 | — |

**旧变量不用手工改**：三个入口（DSH `apply`、MCP `createToolHost`、CLI `main`）启动时会把 `DSH_STM32_*` 复制成 `STM32_FORGE_*`（**新名已存在则不覆盖**）。数据目录同理：`~/.stm32-forge` 不存在而 `~/.dsh-stm32` 存在时**改名一次**；改名失败（跨盘 / 被占用）就原地继续用旧目录，功能不降级。

永久设置（Windows，用户级，不碰系统级）：

```powershell
[Environment]::SetEnvironmentVariable('KEIL_ROOT','C:/Keil_v5','User')
# 新开一个终端才生效
```

---

## 9. 可选工具链

**原则：插件不替你静默装东西。** 每个安装动作先出计划，你确认了才动磁盘；不写注册表、不要管理员权限、不装驱动。

### 9.1 一条命令看缺什么

在 DSH 里说"体检一下"，或：

```powershell
node lib/cli/main.js doctor --dir D:\work\blink
```

输出会逐项列出：`gcc / gdb / openocd / cmake / ninja / poppler / cubemx / cubeprogrammer / kicad` 的**在不在、版本、要装到哪、装完怎么自检**。

### 9.2 装 GCC 工具链

```powershell
# DSH 里：
#   stm32_env_install                                          ← 只出计划
#   stm32_env_install(dryRun:false, confirm:true)              ← 真装
```

它会：下载 MSYS2（约 300 MB）→ `pacman -S` 装 gcc/gdb/openocd/cmake/ninja → 只把 `<msys64>/ucrt64/bin` 追加到**用户级 PATH**（写前备份 HKCU\Environment，已在其中就不重复写）→ 写进 `~/.stm32-forge/config.json`。

### 9.3 CubeMX 与固件包

- CubeMX 需要你去 ST 官网下载（要账号），装完插件自动定位；也可设 `STM32_CUBEMX_ROOT`。
- 固件包：`stm32_firmware_install` 可代下（官网直取 → GitHub 拼包回退），默认只出计划；**首次装某个族+版本时，CubeMX 要求你先在它的包管理器里点一次同意**，插件会如实报告缺少哪个许可标签并回退。

### 9.4 板子与探针

`stm32_doctor` 会列出 USB 上实见的探针（ST-Link / DAPLink / CMSIS-DAP / J-Link）。看不到探针时它会给出排查顺序：线是不是只能供电、板上调试器跳线、BOOT0 是否接错。

---

## 10. 升级、降级、回滚、卸载

### 10.1 DSH 插件

```powershell
# 升级到指定版本（可回退到任意旧 tag）
dsh plugin --profile web add github:kcylp/dsh-stm32-forge#v1.0.0

# 卸载
dsh plugin --profile web remove dsh-stm32-forge

# 只看装了什么
dsh plugin --profile web why dsh-stm32-forge
```

升级/卸载后**都要完全重启宿主**。配置、工程、证据都在用户目录，卸载插件**不会删除**它们。

### 10.2 MCP / CLI

```powershell
cd D:\apps\dsh-stm32-forge
git fetch --tags
git checkout v1.0.0            # 或任意历史 tag
# lib/ 随仓库一起切换，不需要重新构建
```

卸载 = 从客户端 MCP 配置里删掉那一段 + 删目录。

### 10.3 回滚

| 想退回什么 | 怎么做 |
|---|---|
| 上一个版本 | 用 `#v0.5.1` 之类的旧 tag 重装（tag 列表见仓库 Releases） |
| 旧数据目录 | 把 `~/.stm32-forge` 改回 `~/.dsh-stm32`；或用 `STM32_FORGE_HOME` / `DSH_STM32_HOME` 显式指定 |
| 改坏的 `.ioc` | 每份基线在 `~/.stm32-forge/ioc-snapshots`；`stm32_ioc_apply` 的每一步都有备份，回滚用备份路径 |
| 改坏的源码 | `stm32_code_patch` 每次写前备份到 `<工程>/.stm32-forge/backups/<时间>-<文件>-patch/` |

---

## 11. 文件地图

### 11.1 包内（只读，别手改）

```
<包目录>/
  lib/                 编译产物（engine / tools / mcp / cli / client.js）——随包发布，不需要构建
  assets/              芯片事实、.ioc 模板、链接脚本、启动文件、CMSIS 头、SVD（12.48 MB，离线可用）
  templates/           工程模板、寄存器模板、串口桥、RTT
  client/client.js     调试台面板（DSH 用）
  cordis.patch.yml     DSH bundle 层：只插一行
  docs/                INSTALL / USAGE / TOOLS / MCP / ARCHITECTURE / MIGRATION / ROADMAP
```

### 11.2 用户目录（可以删，删了会重新生成）

| 路径 | 内容 | 能删吗 |
|---|---|---|
| `~/.stm32-forge/config.json` | 工具链位置 | 能（删了回到自动发现） |
| `~/.stm32-forge/evidence/<日期>/<会话>/` | 每次工具调用的事件与证据 | 能（默认留 7 天 / 20 会话） |
| `~/.stm32-forge/ioc-snapshots/` | `.ioc` 基线 | 能（删了就没有"和基线比"的能力） |
| `%LOCALAPPDATA%\dsh-stm32\cache` | CMSIS 模板缓存 | 能（下次重新下载） |
| `%LOCALAPPDATA%\dsh-stm32\downloads` | 安装包缓存 | 能 |

### 11.3 工程内（插件写的文件）

| 路径 | 内容 |
|---|---|
| `<工程>/dsh/mcu.json` | **工程卡**（事实 + 人话能力清单），唯一的"工程是什么"来源 |
| `<工程>/.stm32-forge/size.json` | 上一次构建的体积快照（算差值用） |
| `<工程>/.stm32-forge/backups/` | `code_patch` 的自动备份 |
| `<工程>/.stm32-forge/workspace.conf` | 工作区索引（`stm32_layout_fix` 维护） |
| `<工程>/Objects/forge-uv4.log`、`forge-jlink.jlink` | Keil / J-Link 路线的工作文件 |

---

## 12. 排错手册

| 症状 | 最可能的原因 | 怎么办 |
|---|---|---|
| `tool "stm32_build" is already registered` | 与上游插件（`dsh-stm32` / `dsh-stm32-workbench` / `dsh-stm32-toolkit`）同时启用 | 只留一个：`dsh plugin remove <旧的>`，重启 |
| 装完在 DSH 里看不到工具 | 没重启宿主 | 完全退出再启动；桌面版连托盘一起退 |
| `dsh plugin why` 显示 `missing` | 依赖没装上（离线 / 代理不通） | 换 tarball 方式装（§3.2 ②），或检查代理 |
| 安装时报 `Failed to connect ... over proxy 127.0.0.1` | 本地代理没开 | 开代理，或清掉 `HTTP_PROXY`/`HTTPS_PROXY`/`ALL_PROXY` 后直连重试 |
| 侧边栏设置里没有「STM32 工具链」 | 页面没刷新 | `Ctrl+F5` |
| MCP 连上但工具列表为空 | `args` 里的路径不对 | 按 §7 第 2 层手测一遍，确认 `lib/mcp/main.js` 存在 |
| MCP 里工程解析到了奇怪目录 | 没设 `cwd` / `--cwd` | 显式传项目根 |
| `stm32_doctor` 说"找不到探针" | 线只能供电 / BOOT0 接错 / 被 VS Code 占用 | 按它列出的设备与提示排查；关掉其它调试器 |
| 烧录后 SWD 连不上 | `.ioc` 没启用 Serial Wire | 用 `stm32_ioc_plan` 的 `serialWire:true` 补齐，重新生成再烧；救砖用 BOOT0 |
| 生成代码后外设"消失" | `.ioc` 键与外设推导不一致 | `stm32_ioc_verify` 让 CubeMX 自己诊断 |
| 编译报 `No such file or directory: xxx.h` | 缺 IncludePath | 插件会归类为 `missing-header` 并指出下一步（§USAGE 第 9 节） |
| `CMakeCache.txt ... does not match` | 工程被复制/改名，缓存里的绝对路径失效 | `stm32_build` 带 `reconfigure:true` |
| Keil 路线报"找不到 UV4.exe" | 没装 Keil 或没设 `KEIL_ROOT` | 设 `KEIL_ROOT=C:/Keil_v5`，或改用 `backend:"cmake"` |
| J-Link 路线报"没找到 JLink.exe" | 没装 SEGGER 软件 | 装后设 `JLINK_HOME`，或改用 `backend:"openocd"` |
| 面板空白 / 数据不更新 | 服务端改动没重启 | 完全退出 DSH 再启动；面板状态条会提示"有新构建" |
| 中文注释变乱码 | 用错编码写回 | 不会发生：GBK 文件里的非 ASCII 写入会被**拒绝**而不是写坏；UTF-16BE 只读。先把文件转 UTF-8 / UTF-16LE |

排查顺序建议：**先 `stm32_doctor` → 再 `node lib/cli/main.js tools --json` → 再 MCP 手测 → 最后看宿主日志**。这三步能定位 90% 的问题。

---

## 13. 安全与合规

| 项 | 事实 |
|---|---|
| 权限 | 全程**不需要管理员**；只写用户级 PATH（写前备份 `HKCU\Environment`），不写系统级、不装驱动 |
| 静默安装 | 没有。所有下载/安装动作默认 `dryRun`，必须显式 `confirm:true` |
| 网络 | 只在"下载工具链 / 固件包 / 数据手册 / 查器件"时联网；编译烧录调试不联网。`STM32_FORGE_OFFLINE=1` 可全禁 |
| 数据落点 | 全部在用户目录与工程目录（见 §11），不往系统盘根目录、不往 `Program Files` 写 |
| 代码改动 | 只写 `USER CODE BEGIN/END` 之间；`.ioc` 走事务（计划 → 校验 → 备份 → 原子替换 → 回滚） |
| 许可证 | 本工程 Apache-2.0；上游归属与随包第三方素材逐项列在 [NOTICE](../NOTICE)。**不分发** OpenOCD（GPL）、CubeMX、ST 固件包等二进制 |
| 上报 | 无遥测。证据文件只在本机 |

---

装完了？翻 [使用手册](USAGE.md) 从"空目录 → 灯在闪"走一遍；工具逐条查 [工具参考](TOOLS.md)。
