# 路线图与验收门

每个版本都必须**在无板、无工具链的机器上**通过离线夹具，才允许发版。

## v0.1.0 — 引擎合并 ✅

- [x] 以 JingYu-er/dsh-stm32 v0.1.11 为底座吸收引擎（Apache-2.0，NOTICE 归属）
- [x] 37 工具 / 7 命令 / SKILL / 调试台面板
- [x] 离线用例 `1176 pass / 0 fail`
- [x] 删除引用已拆出模块（`ecad/pcb/ipc`）的死用例

**门**：`pnpm typecheck && pnpm build && node test/run-units.mjs` 全绿；`lib/` 与 `src/` 一致（CI 校验 `git diff --exit-code -- lib`）。

## v0.2 — 调试深度 + 跨 Agent 入口

### 吸收 lylgj（MIT）
- [ ] `engine/mi`：异步 MI 解析（`*stopped` / `=breakpoint-modified` / 变量 / 栈 / 内存 / 反汇编）
- [ ] `engine/breakpoint`：断点与观察点预算（F1：6 硬件断点 / 4 观察点），超限在起探针前拒绝
- [ ] `engine/jlink`：J-Link Commander + GDBServer 后端
- [ ] `engine/uvprojx` + `engine/keil`：Keil 工程解析 + UV4 命令行构建，诊断归一化
- [ ] `engine/elf`：符号表 / 段 / 体积 / 两次构建差值
- [ ] 新工具：`stm32_breakpoint` `stm32_memory` `stm32_disasm` `stm32_stack` `stm32_symbols`

### 入口
- [ ] `lib/mcp/main.js`：MCP stdio，工具与 DSH 同名同参（一份 schema 两处注册）
- [ ] `lib/cli/main.js`：`doctor | build | flash | debug | regs | serial`
- [ ] 四个 Agent 接入文档 + 各跑一次实录（Claude Code / Codex / Kun / WorkBuddy）

**门**：
- 录制真实 MI 流回放测试通过；假 J-Link/假 UV4 输出合约测试通过
- MCP 侧 `tools/list` 与 DSH 侧工具集合的差集为空（CI 里做集合比对）
- 无 Keil / 无 J-Link / 无探针的机器上，相关工具返回「未安装 + 怎么装」，不是异常堆栈

## v0.3 — 工程事实与可读性

### 吸收 airls（MIT）
- [ ] `engine/card`：工程卡 `mcu.json` schema v2（向后兼容 0.5.0 字段），作为"工程事实"唯一来源
- [ ] `engine/contract`：功能契约（外设/状态机 ↔ 人话能力清单）
- [ ] `engine/diag`：结构化编译诊断（file/line/col/severity/code + 归类 + 修复建议）
- [ ] `engine/text`：编码感知源码读写（GBK ↔ UTF-8，中文注释工程）
- [ ] `engine/mapfile`：FLASH/RAM 占用与两次构建差值
- [ ] 新工具：`stm32_project_card` `stm32_code_contract`

**门**：同一工程连续两次构建的卡文件逐字节稳定（除时间戳）；GBK 工程读改写回来字节一致。

## v0.4 — 标识符换血与体积

- [ ] `DSH_STM32_*` → `STM32_FORGE_*`（旧名继续识别，读一次并提示迁移）
- [ ] `~/.dsh-stm32` → `~/.stm32-forge`（自动迁移 + 回滚）
- [ ] 包体 < 5 MB（SVD/CMSIS 模板改为按需下载 + sha256 逐文件校验）
- [ ] 单文件 ≤ 1500 行（CI 检查；当前 `ioc-plan.ts` 100 KB、`msys2-install.ts` 104 KB 需要拆）

## v1.0 — 稳定承诺

- [ ] 工具名、参数、返回结构冻结，之后的破坏性变更走 major
- [ ] 三个平台矩阵：Windows（一等，真板验证）、Linux、macOS（尽力，CI 只做纯逻辑）
- [ ] 迁移指南覆盖三个上游插件的用户

## 明确的非目标

- 不做硬件侧（画原理图 / PCB / Gerber / BOM / EMC）——那块在 `dsh-ecad`。
- 不接管 Git、不接管 IDE、不做代码编辑器的替代品。
- 不随包分发任何 GPL 或专有二进制。
