# 3 安装

本章把插件装上去，并确认"装上了、能用"。**装完不要急着建工程**，先按 3.8 做三层验证——安装环节的错误如果留到第 4 章才暴露，排查成本会翻几倍。

## 3.1 先选一条安装路线

| 你的主要使用方式 | 装哪条 | 得到什么 | 本章小节 |
|---|---|---|---|
| 在 DeepSeek Harness 里用 | 路线 A | 43 个工具 + 7 条斜杠命令 + SKILL + 调试台面板 + 设置页 | 3.2 |
| 在 Claude Code / Codex / Kun / WorkBuddy / Cursor 里用 | 路线 B | 同一套 43 个工具（MCP stdio） | 3.3 |
| 在终端/脚本/CI 里用 | 路线 C | `tools / doctor / env / project / build / flash / call` 子命令 | 3.4 |
| 在自己写的程序里用 | 路线 D | `createToolHost` / `createMcpServer` 编程接口 | 3.5 |

四条路线**互不冲突**，可以都装。工具集完全相同（同一份 `tools/register-all.ts`），不存在"插件里能用、命令行里另一个行为"。

## 3.2 路线 A：DeepSeek Harness 插件

### 3.2.1 确认 profile 名

```powershell
echo $env:DSH_PROFILE
```

- 输出 `web` → 下面命令里的 `--profile web` 照抄；
- 输出 `desktop` → 把 `web` 换成 `desktop`；
- 输出为空 → 把 `web` 换成你启动 `dsh` 时用的 profile 名。

### 3.2.2 安装（从 GitHub，可指定版本）

```powershell
dsh plugin --profile web add github:kcylp/dsh-stm32-forge#v1.0.1
```

预期输出（最后几行）：

```
dependencies:
+ dsh-stm32-forge github:kcylp/dsh-stm32-forge#v1.0.1
Done in 17.4s using pnpm v11.15.1
```

### 3.2.3 完全重启宿主

| 宿主形态 | 操作 |
|---|---|
| Web（在终端跑 `dsh web`） | 在该终端按 `Ctrl+C` 停掉，重新执行 `dsh web`；然后浏览器里按 `Ctrl+F5` 强制刷新 |
| 桌面版 | 从托盘图标退出（不是只关窗口），再启动 |

**为什么必须重启**：插件的 bundle 层只在进程启动时加载。只刷新浏览器，工具是有的，但**面板与设置页可能不挂载**，而且某些注册要等下一次进程启动才生效。

### 3.2.4 验证装上了

```powershell
dsh plugin --profile web why dsh-stm32-forge
```

预期输出包含 `1.0.0`。看不到就按 3.7 排错。

### 3.2.5 离线 / 代理不通时的替代装法

```powershell
# 在能联网的机器上打一个包
cd D:\work\dsh-stm32-forge
npm pack --pack-destination D:\work\packs

# 拷到目标机器后
dsh plugin --profile web add file:D:\work\packs\dsh-stm32-forge-1.0.0.tgz
```

如果安装时报 `Failed to connect ... over proxy 127.0.0.1`，说明本机代理没开。两种处理：打开代理；或清掉代理环境变量后直连重试：

```powershell
$env:HTTP_PROXY=''; $env:HTTPS_PROXY=''; $env:ALL_PROXY=''; $env:https_proxy=''
```

### 3.2.6 改代码时用源码安装（开发模式）

```powershell
git clone https://github.com/kcylp/dsh-stm32-forge.git D:\work\dsh-stm32-forge
cd D:\work\dsh-stm32-forge
pnpm install --frozen-lockfile
pnpm run build
dsh plugin --profile web add link:D:\work\dsh-stm32-forge
```

> **必须用 `link:`，不能用 `file:`**。`file:` 会把包复制进 profile，之后你重新 `pnpm run build` 生成的新 `lib/` 读不到，表现为"改了代码、重启后行为没变"。`link:` 读的是工作区里的 `lib/`。

## 3.3 路线 B：任何 MCP 客户端

### 3.3.1 准备包目录

```powershell
git clone https://github.com/kcylp/dsh-stm32-forge.git D:\work\dsh-stm32-forge
Test-Path D:\work\dsh-stm32-forge\lib\mcp\main.js
```

必须输出 `True`。仓库里**已经带编译好的 `lib/`**，不需要 `pnpm install`、不需要构建。

### 3.3.2 Claude Code

```powershell
claude mcp add stm32-forge --scope user -- node D:/work/dsh-stm32-forge/lib/mcp/main.js --cwd D:/work/blink
```

或者写进项目根的 `.mcp.json`：

```jsonc
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["D:/work/dsh-stm32-forge/lib/mcp/main.js", "--cwd", "D:/work/blink"]
    }
  }
}
```

### 3.3.3 Codex

编辑 `~/.codex/config.toml`：

```toml
[mcp_servers.stm32-forge]
command = "node"
args = ["D:/work/dsh-stm32-forge/lib/mcp/main.js", "--cwd", "D:/work/blink"]
```

### 3.3.4 Kun / WorkBuddy / Cursor / 其它

凡支持 `mcpServers` 的客户端都用这一段：

```jsonc
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["D:/work/dsh-stm32-forge/lib/mcp/main.js"],
      "cwd": "D:/work/blink"
    }
  }
}
```

### 3.3.5 两个必须记住的点

1. **`--cwd` / `cwd` 决定工程解析的默认目录**。不设的话用进程 cwd（通常是客户端安装目录），你的工程永远解析不到。
2. **stdout 只有 JSON-RPC，日志全部走 stderr**。你不要去 stdout 里找"日志"——那里没有日志，只有响应。

## 3.4 路线 C：命令行

```powershell
cd D:\work\dsh-stm32-forge
node lib/cli/main.js tools
```

预期输出的开头：

```
43 个工具：
  stm32_assets              查看 / 校验 / 清理插件内置资源…
  stm32_board_info          MCU 事实文件…
  …
```

想变成全局命令：

```powershell
cd D:\work\dsh-stm32-forge
npm link
stm32forge tools          # 之后任意目录可用
stm32forge doctor --dir D:\work\blink
```

退出码：`0` 成功；`1` 失败（原因在 stderr，结构化结果用 `--json`）。

## 3.5 路线 D：嵌入你自己的 Host

```ts
import { createToolHost, createMcpServer, createNodeSubprocess } from "dsh-stm32-forge/mcp";
import { runBuild } from "dsh-stm32-forge/engine/build";

// 1) 只要工具定义
const host = createToolHost({ cwd: "D:/work/blink" });
console.log(host.tools.size);                       // 43

// 2) 或者起一个 MCP server 实例，自己接传输层
const server = createMcpServer({ cwd: "D:/work/blink", version: "1.0.0" });
const response = await server.handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/list" });

// 3) 或者只用引擎
await runBuild(createNodeSubprocess(), { projectDir: "D:/work/blink" });
```

`exports` 只对外暴露 `"."`、`"./client"`、`"./mcp"`、`"./engine/*"`，`tools/*` 拿不到——边界是物理的，不会出现"依赖内部实现"的意外。

## 3.6 装编译与烧录工具链（可选，但编译烧录要用）

### 3.6.1 先出计划（永远先出计划）

在 DSH 里说：

> 帮我装 STM32 的工具链，先出计划不要动磁盘

模型会调用 `stm32_env_install`（默认 `dryRun:true`）。返回里会列出：装到哪个目录、下载多大、要做哪几步、会改什么（PATH / 配置文件）。

### 3.6.2 确认后真装

调用 `stm32_env_install`，参数 `dryRun:false` + `confirm:true`。它会：

1. 下载 MSYS2（约 300 MB）；
2. `pacman -S` 装 `arm-none-eabi-gcc`、`arm-none-eabi-gdb`、`openocd`、`cmake`、`ninja`；
3. 把 `<msys64>/ucrt64/bin` 追加到**用户级** PATH（写前备份 `HKCU\Environment`，已在其中就不重复写）；
4. 把工具链位置写进 `~/.stm32-forge/config.json`。

### 3.6.3 装完自检

```powershell
arm-none-eabi-gcc --version
cmake --version
ninja --version
openocd --version
```

四条都有版本号输出即合格（**新开终端**再验，PATH 才生效）。

## 3.7 装 CubeMX 与固件包（只有"新建 HAL 工程 / 改完 .ioc 重新生成"需要）

### 3.7.1 CubeMX

到 ST 官网下载 STM32CubeMX（需要 myST 账号），默认安装即可。插件会自动在常见位置找它；也可以显式指定：

```powershell
[Environment]::SetEnvironmentVariable('STM32_CUBEMX_ROOT','C:/Program Files/STMicroelectronics/STM32Cube/STM32CubeMX','User')
```

### 3.7.2 固件包

两个办法：

- **在 CubeMX 里装**（推荐首次这样做）：CubeMX → `Help` → `Manage embedded software packages` → 选 `STM32F1` → `Install`。
- **用插件装**：`stm32_firmware_install`，默认只出计划；加 `dryRun:false, confirm:true` 才真下。

> **首次装某个"族 + 版本"的固件包时，CubeMX 要求你先在它的包管理器里点一次同意**。插件会如实报告"缺少哪个许可标签"，然后回退到 GitHub 拼包通道。这不是失败，是 ST 的许可流程。

## 3.8 安装后三层验证（缺一不可）

### 3.8.1 第一层：进程内工具清单

```powershell
cd D:\work\dsh-stm32-forge
node -e "import('dsh-stm32-forge/mcp').then(m=>{const h=m.createToolHost({});console.log('tools:',h.tools.size)})"
```

预期：`tools: 43`。

### 3.8.2 第二层：MCP 协议握手

```powershell
'{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' | node D:\work\dsh-stm32-forge\lib\mcp\main.js
'{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | node D:\work\dsh-stm32-forge\lib\mcp\main.js
```

第一行预期（节选）：

```
{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18","capabilities":{"tools":{"listChanged":false}},"serverInfo":{"name":"stm32-forge","version":"1.0.0"},"instructions":"STM32 Forge: …"}}
```

第二行预期：`"tools":[…]`，数组长度 43。

### 3.8.3 第三层：在宿主里真能用

在 DSH 里新开一个会话，说：

> 帮我体检一下 STM32 环境，工程目录用 D:\work\blink

预期：模型调用 `stm32_doctor` 并返回逐项结果；侧边栏「设置 → STM32 工具链」出现；会话页签出现「调试台」。

**面板/设置页不出现** → 99% 是浏览器页面没刷新，`Ctrl+F5` 一次。

## 3.9 升级、降级、卸载

### 3.9.1 DSH 插件

```powershell
# 升级/降级到指定版本
dsh plugin --profile web add github:kcylp/dsh-stm32-forge#v1.0.1

# 卸载
dsh plugin --profile web remove dsh-stm32-forge
```

升级/卸载后**完全重启宿主**。配置、工程、证据都在用户目录，卸载插件不会删除它们。

### 3.9.2 MCP / CLI

```powershell
cd D:\work\dsh-stm32-forge
git fetch --tags
git checkout v1.0.1
```

`lib/` 随仓库切换，不需要重新构建。

## 3.10 首次配置（可选）

### 3.10.1 配置文件

位置：`~/.stm32-forge/config.json`（Windows 即 `C:\Users\<你>\.stm32-forge\config.json`）。**可以不存在**，不存在时全部走自动发现。

```json
{
  "version": 1,
  "msys64": "C:/msys64",
  "binDirs": [],
  "cubeMxRoot": "",
  "packages": ["mingw-w64-ucrt-x86_64-arm-none-eabi-gcc", "mingw-w64-ucrt-x86_64-cmake"],
  "updatedAt": "2026-12-07T00:00:00.000Z"
}
```

| 字段 | 作用 | 填错的后果 |
|---|---|---|
| `msys64` | MSYS2 安装根 | 推导不出 `<msys64>/ucrt64/bin` 时报"找不到 gcc"，`stm32_doctor` 会列出搜过哪些目录 |
| `binDirs` | 额外工具链目录（优先于 `msys64` 推导） | 同上 |
| `cubeMxRoot` | CubeMX 安装根 | 生成代码报错；不影响编译烧录 |

优先级（从高到低）：**工具参数 > 环境变量 > 配置文件 > 内置发现**。

### 3.10.2 关键环境变量

| 变量 | 作用 | 默认 |
|---|---|---|
| `STM32_FORGE_HOME` | 数据根（配置/证据/快照） | `~/.stm32-forge` |
| `STM32_FORGE_OFFLINE` | `1` = 禁止联网下载 | 不设 |
| `STM32_BIN_DIRS` | 工具链目录候选，`;` 分隔，整份替换内置列表 | `C:/msys64/ucrt64/bin` 等 |
| `STM32_CUBEMX_ROOT` | CubeMX 安装根 | `C:/Program Files/STMicroelectronics/STM32Cube/STM32CubeMX` |
| `KEIL_ROOT` | Keil 安装根（`UV4.exe` 所在树） | 自动搜 `C:/Keil_v5` 等 |
| `JLINK_HOME` | SEGGER J-Link 安装根 | 自动搜 `Program Files/SEGGER/JLink` |

永久设置（用户级，不需要管理员）：

```powershell
[Environment]::SetEnvironmentVariable('KEIL_ROOT','C:/Keil_v5','User')
# 新开终端才生效
```

旧版本用的是 `DSH_STM32_*` 前缀：三个入口启动时会自动把它们复制成 `STM32_FORGE_*`（新名已存在则不覆盖），所以**旧配置不需要手工改**。
