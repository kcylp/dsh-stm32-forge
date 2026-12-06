# Changelog

本项目遵守 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## v0.1.0 — 引擎合并（2026-12-06）

第一个可安装版本：**DSH 入口完整可用**，MCP / CLI 入口排在 v0.2。

### 合并
- 以 `JingYu-er/dsh-stm32` v0.1.11（Apache-2.0）为引擎底座吸收：工具链探测与安装计划、`.ioc` 事务（计划 / 校验 / 备份 / 原子替换 / 回滚）、CubeMX 无头生成、18 族时钟规划、21 族设备库与寄存器模板、固件包安装、工程新建与导出、数据手册与器件检索、KiCad 读图、证据总线、调试台面板。
- 保留 37 个 `stm32_*` 工具、7 条斜杠命令、`stm32-workflow` SKILL 与调试台面板。
- 包名与 bundle 行改为 `dsh-stm32-forge`，可与上游插件并存安装而不冲突（**但请不要同时启用**：两者工具名相同，宿主会拒绝注册同名工具）。

### 修
- 删除上游遗留的 `test/web-api-units.test.mjs` 中引用 `lib/engine/ecad/pcb/ipc.js` 的用例：硬件侧在 0.1.9 已拆到 `dsh-ecad`，该 import 必然 `ERR_MODULE_NOT_FOUND`，整套夹具必红。留着它等于假装测过，故删除而非补桩。
- 基线：`1176 pass / 0 fail`（离线，不需要板子、不需要工具链）。

### 不做什么（写下来，免得后人再犯）
- 不随包分发 OpenOCD / J-Link / CubeMX / ST 固件包：一律「检测 → 出计划 → 用户确认 → 官方源安装 + sha256 校验」。GPL 与专有二进制不进仓库。
- 不起私有 backend 进程、不占私有端口、不要求切「单片机模式」才能用工具。
- 不做「12 MB 资源一刀切」：芯片事实随包，SVD / CMSIS 模板按需下载并逐文件校验。
- 不写死 Windows 盘符：路径全部来自配置、环境变量或发现结果。

## 路线
- v0.2：吸收 `Lylgj/dsh-stm32-toolkit`（MIT）的 GDB/MI 深度调试、J-Link、Keil uvprojx + UV4、ELF 体积；MCP stdio 入口 + CLI 入口。
- v0.3：吸收 `Airls-bubble/dsh-plugin-stm32-workbench`（MIT）的工程卡 `mcu.json`、功能契约、结构化编译诊断、编码感知源码读写、map 解析。
- v0.4：标识符彻底换血（`DSH_STM32_*` → `STM32_FORGE_*`，`~/.dsh-stm32` → `~/.stm32-forge`，保留旧名兼容读取）。
