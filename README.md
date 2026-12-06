# STM32 Forge

[![ci](https://github.com/kcylp/dsh-stm32-forge/actions/workflows/ci.yml/badge.svg)](https://github.com/kcylp/dsh-stm32-forge/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
[![tests](https://img.shields.io/badge/offline%20tests-1176%20pass-brightgreen)](docs/ROADMAP.md)
[![dsh](https://img.shields.io/badge/DeepSeek%20Harness-plugin-4a6cf7)](https://github.com/deepseek-ai/deepseek-harness)

**一套引擎，四个入口。** 把 STM32 从「探测工具链 → 建工程 → 改 `.ioc`（含时钟）→ 生成代码 → 编译 → 烧录 → 调试 → 回读寄存器」整条链交给模型执行，在 **DeepSeek Harness** 里是原生工具，在 **Claude Code / Codex / Kun / WorkBuddy / Cursor** 里通过 MCP 用同一套能力。

> Fork 自三个上游的**合并重构版**，不是薄包装：源码级吸收后重写、去重、补断言。
> 出处与许可证逐项列在 [NOTICE](NOTICE)。主许可 Apache-2.0。

[English](README_EN.md) · [架构](docs/ARCHITECTURE.md) · [变更与"不做什么"](CHANGELOG.md) · [迁移指南](docs/MIGRATION.md)

---

## 为什么再做一个

现存的三个 STM32 插件各有绝活，也各有硬伤，而且**互相装不到一起**——DSH 的工具注册表重名直接抛错，`stm32_build` / `stm32_flash` / `stm32_serial` / `stm32_watch` / `stm32_doctor` / `stm32_rtt` 六个名字在两个上游里各写了一遍。

STM32 Forge 的处理方式：

| 来源 | 拿过来 | 丢掉 |
|---|---|---|
| `JingYu-er/dsh-stm32` (Apache-2.0) | 21 族设备库、18 族时钟规划、`.ioc` 事务（计划→校验→备份→回滚）、CubeMX 无头生成、固件包安装、寄存器版工程、数据手册与器件检索、证据总线 | 12 MB 资源一刀切、Windows 盘符硬编码、单个 10 万行文件 |
| `Lylgj/dsh-stm32-toolkit` (MIT) | GDB/MI 深度调试（断点、观察点、内存、反汇编、栈、变量）、**J-Link 后端**、**Keil uvprojx + UV4**、ELF 符号与体积 | 与别人撞车的工具名、没有 `.ioc` 事务、假设环境已就绪 |
| `Airls-bubble/dsh-plugin-stm32-workbench` (MIT) | **工程卡 `mcu.json`**（工具链无关）、**功能契约**（代码 ↔ 人话能力清单）、结构化编译诊断、编码感知源码读写（GBK/UTF-8）、map 解析、引脚冲突 | 私有 backend 进程与私有端口、必须切「单片机模式」才能用、随包分发 GPL 的 OpenOCD 二进制 |

## 一旦装上，红线由代码保证

- **只写自有区域**：`.ioc` 走事务（计划 → 校验 → 备份 → 原子替换 → 失败回滚）；源码只写 `USER CODE BEGIN/END` 块，块外逐字节保留。
- **烧录不与调试抢探针**：只烧录就不开会话，烧完 `monitor reset run` + detach；要调试才开，空闲自动关。
- **Serial Wire 不能关**：`.ioc` 没有 SWD 时烧录前直接拒绝（会烧到失联）。
- **每一步都带证据**：计划编号、`file:line:col`、`Verified OK`、寄存器位域值、两次构建的体积差；失败给分类与下一步，不给"失败了"。

这三条在代码里是断言 + 单测，不是 README 里的祈祷。

## 安装

### DeepSeek Harness

```powershell
dsh plugin --profile web add github:kcylp/dsh-stm32-forge
# 装完完全重启 DSH（插件层只在进程启动时加载）
```

### Claude Code / Codex / Kun / WorkBuddy（MCP）

```jsonc
// claude_desktop_config.json / .mcp.json / 对应客户端的 MCP 配置
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["C:/path/to/dsh-stm32-forge/lib/mcp/main.js"]
    }
  }
}
```

### 命令行

```powershell
node lib/cli/main.js doctor
node lib/cli/main.js build  --project D:\work\blink
node lib/cli/main.js flash  --project D:\work\blink
```

## 工具面（DSH 与 MCP 同名同参）

| 组 | 工具 |
|---|---|
| 环境 | `stm32_doctor` `stm32_env_install` `stm32_route_plan` |
| 工程 | `stm32_project_create` `stm32_project_export` `stm32_project_card` |
| `.ioc` | `stm32_ioc_inspect` `stm32_ioc_plan` `stm32_ioc_apply` `stm32_ioc_verify` `stm32_ioc_rollback` |
| 生成 | `stm32_generate` |
| 代码 | `stm32_code_patch` `stm32_code_contract` |
| 构建 | `stm32_build` |
| 烧录 | `stm32_flash` `stm32_debug_run` |
| 调试 | `stm32_debug_session` `stm32_debug_eval` `stm32_debug_stop` `stm32_breakpoint` `stm32_memory` `stm32_disasm` `stm32_stack` `stm32_symbols` |
| 寄存器 | `stm32_regs_read` `stm32_watch` |
| 运行时 | `stm32_serial` `stm32_rtt` |
| 设计 | `stm32_sch_read` `stm32_sch_pins` `stm32_sch_check` `stm32_sch_review` `stm32_sch_to_ioc` |
| 资料 | `stm32_pdf_read` `stm32_ds_fetch` `stm32_ds_lookup` `stm32_ds_list` `stm32_part_search` |
| 运维 | `stm32_assets` `stm32_cache` `stm32_download` `stm32_firmware_install` `stm32_layout_fix` `stm32_board_info` |

命令：`/stm32-doctor` `/stm32-env` `/stm32-setup` `/stm32-build` `/stm32-flash` `/stm32-debug` `/stm32-stop`

## 状态

`v0.1.0` = 引擎合并完成（DSH 入口可用，MCP/CLI 入口在 v0.2 落地）。路线与验收门见 [docs/ROADMAP.md](docs/ROADMAP.md)。

## 许可证

Apache-2.0。上游归属与随包第三方素材见 [NOTICE](NOTICE)。
