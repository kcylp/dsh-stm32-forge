# STM32 Forge

**One engine, four entries.** Hands the whole STM32 chain — probe toolchain → scaffold project → edit `.ioc` (clocks included) → generate code → build → flash → debug → read registers back — to the model: native tools in **DeepSeek Harness**, and the same capabilities over **MCP** in Claude Code, Codex, Kun, WorkBuddy or Cursor.

> A **merged, refactored** work of three upstream plugins — not a thin wrapper: source carried over, restructured, deduplicated, and backed with assertions.
> Attribution and licenses are listed file by file in [NOTICE](NOTICE). Main license: Apache-2.0.

[中文说明](README.md) · **[Manual (Chinese, PDF)](docs/pdf/STM32-Forge-Manual-v1.0.2.pdf)** · **[Install guide](docs/INSTALL.md)** · **[Usage manual](docs/USAGE.md)** · **[Tool reference](docs/TOOLS.md)** · [MCP setup](docs/MCP.md) · [Architecture](docs/ARCHITECTURE.md) · [Migration](docs/MIGRATION.md) · [Changelog](CHANGELOG.md)

## Why another one

The three existing STM32 plugins each have a specialty and each have a hard defect — and they **cannot be installed together**: the DSH tool registry rejects duplicate names, and `stm32_build`, `stm32_flash`, `stm32_serial`, `stm32_watch`, `stm32_doctor`, `stm32_rtt` are each defined twice across them.

| Source | Taken | Left behind |
|---|---|---|
| `JingYu-er/dsh-stm32` (Apache-2.0) | 21-family device database, 18-family clock planning, `.ioc` transactions (plan → verify → backup → rollback), headless CubeMX generation, firmware package installation, register builds, datasheet and part lookup, evidence bus | 12 MB one-size-fits-all assets, hardcoded Windows drive letters, single 100 KB+ files |
| `Lylgj/dsh-stm32-toolkit` (MIT) | GDB/MI debugging (breakpoints, watchpoints, memory, disassembly, stack, variables), **J-Link backend**, **Keil uvprojx + UV4**, ELF symbols and size | colliding tool names, no `.ioc` transaction, assumes a prepared environment |
| `Airls-bubble/dsh-plugin-stm32-workbench` (MIT) | **project card `mcu.json`** (toolchain independent), **feature contract** (code ↔ human-readable capabilities), structured compile diagnostics, encoding-aware source I/O (GBK/UTF-8), map parsing, pin conflicts | private backend process and port, preset-gated UI, bundled GPL OpenOCD binary |

## Red lines enforced by code, not by documentation

- **Write only what we own**: `.ioc` goes through a transaction; source only inside `USER CODE BEGIN/END`, byte-for-byte elsewhere.
- **Flashing never holds the probe**: program + verify + reset run + detach; a debug session is opened only when asked and closes when idle.
- **Serial Wire cannot be disabled**: flashing is refused when `.ioc` has no SWD (that would brick the debug port).
- **Every step returns evidence**: a plan id, `file:line:col`, `Verified OK`, a register bitfield value, a size delta between builds.

All three are assertions plus unit tests. Not hopes.

## Install

### DeepSeek Harness

```powershell
dsh plugin --profile web add github:kcylp/dsh-stm32-forge
# fully restart DSH afterwards (the plugin layer loads at process start)
```

### Any MCP client (v0.2)

```jsonc
{
  "mcpServers": {
    "stm32-forge": { "command": "node", "args": ["C:/path/to/dsh-stm32-forge/lib/mcp/main.js"] }
  }
}
```

### CLI (v0.2)

```powershell
node lib/cli/main.js doctor
node lib/cli/main.js build --project D:\work\blink
```

## Status

`v0.3.0`: **42 tools across three entries** — native DSH plugin (tools / 7 commands / SKILL / debug panel), MCP stdio server (same schemas as the DSH tools, because both read `tools/register-all.ts`), and a CLI. Offline suite: `1191 pass / 0 fail`. This release absorbs symbol tables and structured debug observation from `Lylgj/dsh-stm32-toolkit` (MIT): `stm32_symbols` (address ↔ function, Flash/RAM size, biggest symbols), and `stm32_memory` / `stm32_disasm` / `stm32_stack` / `stm32_breakpoint` (parsed gdb output with symbol names and source lines).

Next: v0.3.1 adds Keil uvprojx + UV4 builds and the J-Link backend; v0.4 absorbs the airls project card, feature contract and encoding-aware source I/O. See [docs/ROADMAP.md](docs/ROADMAP.md).

## License

Apache-2.0. Upstream attribution and bundled third-party material: [NOTICE](NOTICE).
