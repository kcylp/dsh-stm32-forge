# STM32 Forge

[![ci](https://github.com/kcylp/dsh-stm32-forge/actions/workflows/ci.yml/badge.svg)](https://github.com/kcylp/dsh-stm32-forge/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
[![tests](https://img.shields.io/badge/offline%20tests-1217%20pass-brightgreen)](docs/ROADMAP.md)
[![dsh](https://img.shields.io/badge/DeepSeek%20Harness-plugin-4a6cf7)](https://github.com/deepseek-ai/deepseek-harness)
[![mcp](https://img.shields.io/badge/MCP%20stdio-ready-purple)](docs/MCP.md)

**一套引擎，四个入口。** 把 STM32 从「探测工具链 → 建工程 → 改 `.ioc`（含时钟）→ 生成代码 → 编译 → 烧录 → 调试 → 回读寄存器」整条链交给模型执行，在 **DeepSeek Harness** 里是原生工具，在 **Claude Code / Codex / Kun / WorkBuddy / Cursor** 里通过 MCP 用同一套能力——因为两边吃的是同一份工具定义。

> Fork 自三个上游的**合并重构版**，不是薄包装：源码级吸收后重写、去重、补断言。
> 出处与许可证逐项列在 [NOTICE](NOTICE)。主许可 Apache-2.0。

**文档索引**：[**完整使用手册**](docs/MANUAL.md)（[PDF 版](docs/pdf/STM32-Forge-Manual-v1.0.3.pdf) / [Word 版](docs/word/STM32-Forge-Manual-v1.0.3.docx)，78 页，手把手从空目录到板子跑起来） · [安装与部署手册](docs/INSTALL.md)（手把手，含四种安装方式与排错） · [**使用手册**](docs/USAGE.md)（空目录 → 灯在闪，逐专题讲透） · [工具参考](docs/TOOLS.md)（43 个工具，参数由 schema 生成） · [MCP 接入](docs/MCP.md) · [架构](docs/ARCHITECTURE.md) · [迁移指南](docs/MIGRATION.md) · [路线图](docs/ROADMAP.md) · [变更与「不做什么」](CHANGELOG.md) · [English](README_EN.md)

---

## 为什么再做一个

现存的三个 STM32 插件各有绝活，也各有硬伤，而且**互相装不到一起**——DSH 的工具注册表重名直接抛错（`dsh-tools/lib/index.js:385`），`stm32_build` / `stm32_flash` / `stm32_serial` / `stm32_watch` / `stm32_doctor` / `stm32_rtt` 六个名字在两个上游里各写了一遍。

STM32 Forge 的处理方式：

| 来源 | 拿过来 | 丢掉 |
|---|---|---|
| `JingYu-er/dsh-stm32` (Apache-2.0) | 21 族设备库、18 族时钟规划、`.ioc` 事务（计划→校验→备份→回滚）、CubeMX 无头生成、固件包安装、寄存器版工程、数据手册与器件检索、证据总线 | 12 MB 资源一刀切、Windows 盘符硬编码、单个 10 万行文件 |
| `Lylgj/dsh-stm32-toolkit` (MIT) | GDB/MI 深度调试、J-Link 后端、Keil uvprojx + UV4、ELF 符号与体积（v0.3 吸收中） | 与别人撞车的工具名、没有 `.ioc` 事务、假设环境已就绪 |
| `Airls-bubble/dsh-plugin-stm32-workbench` (MIT) | 工程卡 `mcu.json`、功能契约、结构化编译诊断、编码感知读写（GBK/UTF-8）、map 解析（v0.4 吸收中） | 私有 backend 进程与端口、必须切「单片机模式」、随包分发 GPL 的 OpenOCD |

## 三条红线由代码保证

- **只写自有区域**：`.ioc` 走事务（计划 → 校验 → 备份 → 原子替换 → 失败回滚）；源码只写 `USER CODE BEGIN/END`，块外逐字节保留。
- **烧录不与调试抢探针**：只烧录就不开会话，烧完 `monitor reset run` + detach；要调试才开，空闲自动关。
- **Serial Wire 不能关**：`.ioc` 没有 SWD 时烧录前直接拒绝（会烧到失联）。
- **每一步都带证据**：计划编号、`file:line:col`、`Verified OK`、寄存器位域值、两次构建的体积差。

这些在代码里是断言 + 单测，不是 README 里的祈祷。

## 安装

### DeepSeek Harness（原生工具 + 面板 + 命令 + SKILL）

```powershell
dsh plugin --profile web add github:kcylp/dsh-stm32-forge
# 装完完全重启 DSH（插件层只在进程启动时加载）
```

### 任何 MCP 客户端（Claude Code / Codex / Kun / WorkBuddy / Cursor）

```jsonc
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["<包目录>/lib/mcp/main.js"],
      "cwd": "D:/work/blink"
    }
  }
}
```

逐客户端的接法、验证方式与排错见 [docs/MCP.md](docs/MCP.md)。

### 命令行

```powershell
node lib/cli/main.js tools                        # 37 个工具一览
node lib/cli/main.js doctor --dir D:\work\blink   # 体检：缺什么、探针通不通
node lib/cli/main.js build  --dir D:\work\blink
node lib/cli/main.js flash  --dir D:\work\blink
```

## 工具面（DSH 与 MCP 同名同参）

| 组 | 工具 |
|---|---|
| 环境 | `stm32_doctor` `stm32_env_install` `stm32_route_plan` |
| 工程 | `stm32_project_create` `stm32_project_export` `stm32_project_card`（工具链无关的工程事实 + 人话能力清单） |
| `.ioc` | `stm32_ioc_inspect` `stm32_ioc_plan` `stm32_ioc_apply` `stm32_ioc_verify` |
| 生成 | `stm32_generate` |
| 代码 | `stm32_code_patch` |
| 构建 | `stm32_build`（`backend: cmake \| keil \| auto`） |
| 烧录 | `stm32_flash`（`backend: openocd \| cubeprogrammer \| jlink`） `stm32_debug_run` |
| 调试 | `stm32_debug_session` `stm32_debug_eval` `stm32_debug_stop` `stm32_breakpoint` `stm32_memory` `stm32_disasm` `stm32_stack` |
| 寄存器 | `stm32_regs_read` `stm32_watch` |
| 运行时 | `stm32_serial` `stm32_rtt` |
| 设计 | `stm32_sch_read` `stm32_sch_pins` `stm32_sch_check` `stm32_sch_review` `stm32_sch_to_ioc` |
| 资料 | `stm32_pdf_read` `stm32_ds_fetch` `stm32_ds_lookup` `stm32_ds_list` `stm32_part_search` |
| 符号 | `stm32_symbols`（地址↔函数、Flash/RAM 体积、谁最占空间） |
| 运维 | `stm32_assets` `stm32_cache` `stm32_download` `stm32_firmware_install` `stm32_layout_fix` `stm32_board_info` |

命令（DSH 壳）：`/stm32-doctor` `/stm32-env` `/stm32-setup` `/stm32-build` `/stm32-flash` `/stm32-debug` `/stm32-stop`

## 状态

v1.0.0 是一次**文档发布**：把安装、使用、工具参考三份手册写全（手把手、可照抄、每一步都有「应该看到什么」），并清理掉历史版本 tag，仓库只保留当前版本。功能面与 v0.5.1 一致，没有行为变更。

`v1.0.0`：**43 个工具、三个入口、全部自验证** —— DSH 原生（工具 / 7 命令 / SKILL / 调试台）、MCP stdio（与 DSH 同源同参）、CLI。离线用例 `1217 pass / 0 fail`。

v0.5.0 完成**身份上的收尾**：数据目录 `~/.stm32-forge`（旧 `~/.dsh-stm32` 自动改名一次）、环境变量 `STM32_FORGE_*`（旧 `DSH_STM32_*` 在入口处自动映射，一个不丢）、CI 加两道护栏（单文件行数棘轮、assets 体积预算）。v0.4.1 补上**源码编码的最后一公里与体积差**：UTF-16LE 源文件可读可写（BOM 与中文注释字节不变）、UTF-16BE 只读且明确拒绝写回、`stm32_build` 每次成功后记一次体积快照并在 notes 里给「Flash +200 B（+20.00%），RAM -20 B」。v0.4.0 从 `Airls-bubble/dsh-plugin-stm32-workbench`（MIT）吸收了**工程事实与可读性**：

- `stm32_project_card`：采集芯片 / Flash·RAM / 时钟 / 调试口 / 引脚 / 外设 / 中断 / 构建系统 / 产物，写进 `dsh/mcu.json`（schema `dsh-mcu/2`）。**工具链无关**，读别的插件写的卡不认识的字段原样保留，换芯片时先给 diff。
- **人话能力清单**：串口通信、I2C 总线、PWM、模拟采样……每条都带证据（`.ioc` 的键或源码里的 `HAL_*` 调用），不是猜出来的能力表。
- **编译诊断归类**：gcc 与 Keil 两种输出归一化后按病根分组（缺头文件 / 缺符号 / 类型 / 语法 / 容量溢出），并在 `stm32_build` 的 notes 里直接给出「优先修哪一类」。

v0.3.x：Keil `UV4` 构建与 J-Link 烧录后端；符号表与结构化调试观测量（`stm32_symbols` / `memory` / `disasm` / `stack` / `breakpoint`）。

**体积**：`npm pack` 压缩后 **2.01 MB**（用户实际下载量，护栏上限 5 MB），解包 15.4 MB —— 其中 `assets/` 12.48 MB 是**有意随包**的（SVD / CMSIS 头 / 启动文件 / 链接脚本），换来装完**离线可用**；再往下压就得改成运行时下载，代价是离线机器首次使用不可用，列为 v0.6 的可选发行形态。单文件 ≤1500 行用 CI 棘轮锁住（当前 4 个历史文件，只许变小）。

后续可选项（不是待修的缺陷）见 [docs/ROADMAP.md](docs/ROADMAP.md)：可选「瘦身发行版」、把 4 个历史大文件拆开。
## 许可证

Apache-2.0。上游归属与随包第三方素材见 [NOTICE](NOTICE)。
