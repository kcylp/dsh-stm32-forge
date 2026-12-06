# 迁移指南

从三个上游插件迁移到 STM32 Forge。

## 0. 一句话

三个上游**不能同时启用**（工具重名宿主拒载）。装 Forge 之前先卸掉它们，Forge 覆盖三者的全部固件侧能力。

## 1. 卸载上游

```powershell
dsh plugin --profile web remove dsh-stm32
dsh plugin --profile web remove dsh-plugin-stm32-workbench
dsh plugin --profile web remove @lylgj/dsh-stm32-toolkit
# 删完完全退出 DSH 再启动
```

装 Forge：

```powershell
dsh plugin --profile web add github:kcylp/dsh-stm32-forge
```

## 2. 工具对照

### 从 `JingYu-er/dsh-stm32`

| 上游工具 | Forge | 变化 |
|---|---|---|
| `stm32_doctor` `stm32_env_install` `stm32_route_plan` | 同名 | 无 |
| `stm32_ioc_inspect` `stm32_ioc_plan` `stm32_ioc_apply` `stm32_ioc_verify` | 同名 | 新增 `stm32_ioc_rollback`（v0.2） |
| `stm32_generate` | 同名 | 无 |
| `stm32_code_patch` | 同名 | 无 |
| `stm32_build` `stm32_flash` | 同名 | v0.2 起返回里带结构化诊断（`file:line:col` + 归类） |
| `stm32_debug_run` `stm32_debug_session` `stm32_debug_eval` `stm32_debug_stop` | 同名 | 无 |
| `stm32_regs_read` `stm32_watch` `stm32_serial` `stm32_rtt` | 同名 | 无 |
| `stm32_project_create` `stm32_project_export` | 同名 | 新增 `stm32_project_card`（v0.3） |
| `stm32_pdf_read` `stm32_ds_*` `stm32_part_search` | 同名 | 无 |
| `stm32_assets` `stm32_cache` `stm32_download` `stm32_firmware_install` `stm32_layout_fix` `stm32_board_info` | 同名 | 无 |

配置文件 `~/.dsh-stm32/config.json` **继续被读取**，不用重配工具链路径。v0.4 才迁移到 `~/.stm32-forge`（自动迁移 + 回滚）。

### 从 `Lylgj/dsh-stm32-toolkit`

| 上游工具 | Forge（v0.2） |
|---|---|
| `stm32_build` `stm32_flash` | 同名（合并了 CMake/UV4 两条构建路线） |
| `stm32_debug` | `stm32_debug_session` + `stm32_debug_run` |
| `stm32_breakpoint` `stm32_memory` `stm32_disasm` `stm32_stack` `stm32_symbols` | 同名 |
| `stm32_registers` | `stm32_regs_read`（符号名 / 地址 / 外设整体 dump 三种写法） |
| `stm32_pins` | `stm32_sch_pins`（原理图）/ `stm32_ioc_inspect`（.ioc） |
| `stm32_ioc` | `stm32_ioc_inspect` / `plan` / `apply` / `verify`（事务化，不是单次读） |
| `stm32_env` | `stm32_doctor` |
| `stm32_config` | 设置页「STM32 工具链」或 `engine/toolchain-config` |
| `stm32_export` | `stm32_project_export` |
| `stm32_serial` `stm32_rtt` `stm32_watch` | 同名 |

侧栏 STM32 图标对应的调试窗口 → Forge 的「调试台」页签（会话内，数据同源、可导出）。

### 从 `Airls-bubble/dsh-plugin-stm32-workbench`

| 上游 | Forge |
|---|---|
| `mcu` 工具的 19 个 action | 拆成 19+ 个单一动词工具（模型省 token、参数有 schema、错误可分类） |
| `action=project`（工程卡） | `stm32_project_card`（v0.3，schema v2，兼容 0.5.0 字段） |
| `action=spec`（功能契约） | `stm32_code_contract`（v0.3） |
| `action=build`（Keil AC5） | `stm32_build`（v0.2 起支持 cmake/make/UV4） |
| `action=flash` | `stm32_flash` |
| `action=readmem` `action=symbols` `action=watch` `action=regs` | `stm32_memory` `stm32_symbols` `stm32_watch` `stm32_regs_read` |
| `action=pins` | `stm32_sch_pins` / `stm32_ioc_plan` |
| `action=gfx` | v0.3 评估（需要屏幕/帧缓冲数据源） |
| 会话内工作台 UI + 「单片机模式」preset | Forge 不用切模式：所有会话都能用工具，面板按会话自动挂载 |

## 3. 行为差异（会咬人的地方）

| 上游行为 | Forge |
|---|---|
| airls 起一个私有 backend 进程、占私有端口 | 不另起进程，全部在宿主进程内完成；不会出现 `EADDRINUSE` |
| airls 必须切「单片机模式」才能用 `mcu` 工具 | 不需要：工具对任何会话可见 |
| airls 随包带便携 OpenOCD | 只检测与引导安装（官方源 + sha256），仓库不带 GPL 二进制 |
| jingyu 只在 Windows 验证 | 同样以 Windows 为一等公民；路径全部来自配置/发现，不写死盘符 |
| lylgj 假设工具链已装好 | `stm32_doctor` 先报缺件与安装位置，再决定要不要装 |

## 4. 回滚

```powershell
dsh plugin --profile web remove dsh-stm32-forge
dsh plugin --profile web add dsh-stm32        # 需要退回上游时
```
配置、工程、证据都在用户目录，删除插件不会动它们。
