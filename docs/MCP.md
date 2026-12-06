# 接入任意 MCP 客户端

STM32 Forge 的引擎不依赖 DeepSeek Harness。装好本包后，用 **MCP stdio** 把它挂进任何支持 MCP 的客户端，工具集与 DSH 里一模一样（同一份 `tools/register-all.ts`，CI 里有集合比对）。

## 入口

| 用途 | 命令 |
|---|---|
| MCP server | `node <包目录>/lib/mcp/main.js`（或 bin：`stm32forge-mcp`） |
| 命令行 | `node <包目录>/lib/cli/main.js <verb>`（或 bin：`stm32forge`） |
| 编程调用 | `import { createToolHost, createMcpServer } from "dsh-stm32-forge/mcp"` |

`--cwd <目录>`（MCP 里对应配置项的 `cwd`）决定工程解析的默认目录，**建议设成项目根**。不设时用进程 cwd。

## Claude Code

```powershell
claude mcp add stm32-forge --scope user -- node D:/kun_work/dsh-stm32-forge/lib/mcp/main.js --cwd D:\work\blink
```

或者写项目里的 `.mcp.json`：

```jsonc
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["D:/kun_work/dsh-stm32-forge/lib/mcp/main.js", "--cwd", "D:/work/blink"]
    }
  }
}
```

## Codex

`~/.codex/config.toml`：

```toml
[mcp_servers.stm32-forge]
command = "node"
args = ["D:/kun_work/dsh-stm32-forge/lib/mcp/main.js", "--cwd", "D:/work/blink"]
```

## Kun / WorkBuddy / Cursor / 其它

凡支持 "mcpServers + command/args" 的客户端，粘这一段即可：

```jsonc
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["D:/kun_work/dsh-stm32-forge/lib/mcp/main.js"],
      "cwd": "D:/work/blink"
    }
  }
}
```

## 客户端里怎么用

模型看到的工具与 DSH 一样，第一步永远是体检：

```text
stm32_doctor                  → 缺哪个工具链、探针有没有插、端口有没有被占
stm32_env_install(dryRun)     → 出安装计划（不写盘）
stm32_project_create          → 空目录出可编译工程
stm32_ioc_inspect/plan/apply  → 改配置走事务
stm32_generate                → CubeMX 无头生成
stm32_build → stm32_flash → stm32_regs_read
```

## 为什么不给 MCP 客户端注册命令与面板

斜杠命令与调试台是 DSH 宿主的交互层。MCP 里用 `stm32_*` 工具 + CLI 子命令代替；这不是"阉割"，是让每个壳只承担它那一层的交互。需要面板就用 DSH。

## 排错

| 现象 | 原因与处理 |
|---|---|
| 客户端连上但工具列表为空 | 用 `node lib/mcp/main.js` 手测：贴一行 `{"jsonrpc":"2.0","id":1,"method":"tools/list"}`，应回 37 个工具 |
| 工程解析到了别的目录 | 没设 `cwd`：MCP 的默认目录是进程 cwd，显式传 `--cwd` |
| 工具有输出但失败 | 失败是 `result.isError=true`（协议层正常），正文是最初的错误原因；不要把它当传输故障 |
| stdout 里混进日志 | 不可能：日志一律走 stderr，stdout 只写 JSON-RPC（有单测守着） |

## 已验证

- `initialize` → `serverInfo.name = stm32-forge`，`protocolVersion = 2025-06-18`
- `tools/list` → 37 个工具
- `tools/call` → `stm32_assets list` 返回内置资源清单
- `test/mcp-units.test.mjs` 4 条用例覆盖以上三点 + CLI 与注册表一致性
