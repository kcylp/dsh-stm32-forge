# 路线图与验收门

每个版本都必须**在无板、无工具链的机器上**通过离线夹具，才允许发版。

## v0.1.0 — 引擎合并 ✅

- [x] 以 JingYu-er/dsh-stm32 v0.1.11 为底座吸收引擎（Apache-2.0，NOTICE 归属）
- [x] 37 工具 / 7 命令 / SKILL / 调试台面板
- [x] 离线用例 `1176 pass / 0 fail`
- [x] 删除引用已拆出模块（`ecad/pcb/ipc`）的死用例

**门**：`pnpm typecheck && pnpm build && node test/run-units.mjs` 全绿；`lib/` 与 `src/` 一致（CI 校验 `git diff --exit-code -- lib`）。

## v0.2.0 — 跨 Agent 入口 ✅

- [x] `src/mcp/*`：用 `node:child_process` 实现宿主 `SubprocessService`，把引擎搬出 DSH
- [x] MCP stdio server：`initialize` / `tools/list` / `tools/call` / `ping`，错误码明确
- [x] CLI：`tools | call | doctor | env | ioc | project | build | flash | mcp`
- [x] 工具清单收敛为 `tools/register-all.ts`，三个入口同源
- [x] 用例 `1180 pass / 0 fail`（新增 MCP/CLI 4 条）

**门**：
- `tools/list` 的数量与 DSH 注册表相等，且集合差集为空（`test/mcp-units.test.mjs` 守着）
- stdout 只写 JSON-RPC（日志走 stderr），未知方法/工具必须明确失败
- 真 stdio 握手实录：`serverInfo.name=stm32-forge`、37 工具、`stm32_assets` 可调用

## v0.3.0 — 符号表与调试观测量 ✅（吸收 Lylgj/dsh-stm32-toolkit 的前半）

- [x] `engine/symbols.ts`：ELF32/64 + Keil map + GNU map，Flash/RAM 按 section flags 估算，mtime 缓存
- [x] `engine/gdb-parse.ts`：`parseHexDump` / `parseDisassembly` / `parseBacktrace` / `parseBreakpointList`
- [x] 新工具：`stm32_symbols` `stm32_memory` `stm32_disasm` `stm32_stack` `stm32_breakpoint`（37 → 42）
- [x] 地址符号化：栈帧/反汇编里的裸地址自动翻成 `main+0x1c`
- [x] 用例 `1191 pass / 0 fail`（新增 11 条：ELF 夹具当场拼二进制 + 四类 gdb 文本解析）

**门**：解析器对「非 ELF / 大端 / 截断 / 认不出的 gdb 输出」一律返回 null 或空数组，绝不抛异常；`.data` 双算 Flash+RAM、`.bss` 只算 RAM 有单测守着。

## v0.3.1 — 构建与烧录的另一半 ✅（吸收 Lylgj 的后半）

- [x] `engine/uvprojx` + `engine/keil`：Keil 工程解析 + UV4 命令行构建，诊断归一化成 `file:line:col`
- [x] `engine/jlink`：J-Link Commander 烧录后端（GDBServer 调试后端待接）
- [x] `stm32_build` 增加 `backend: cmake | keil | auto`；`stm32_flash` 增加 `backend: jlink`（pyocd 待接）

**门**：无 Keil / 无 J-Link 的机器上返回「未安装 + 怎么装」，不是异常堆栈；UV4 日志与 J-Link 输出的解析用录制的假日志做合约测试。

## 待办（不掩盖的缺陷）

- [x] ~~全套用例偶发失败~~ **已定位并修复**：`serial-units` 的 idle 用例窗口是 `idle+800ms`、又用 read 轮询（read 会刷新桥的空闲计时），负载高时必红。改成 `idle+4s` + 最多两次尝试，连跑 3 次全绿（见 CHANGELOG v0.3.1）。

## v0.4.1 — 编码与体积差 ✅

- [x] UTF-16LE/BE 识别；LE 可写回（BOM/中文字节不变），BE 只读且拒绝写回
- [x] 体积快照与差值（`recordSize` / `readSizeSnapshot` / `diffSize`）

## v0.4.0 — 工程事实与可读性 ✅（吸收 Airls-bubble/dsh-plugin-stm32-workbench 的前两项）

- [x] `engine/card`：工程卡 `mcu.json` schema v2（读别的插件写的卡时未知字段原样保留）
- [x] `engine/contract`（并入 card）：人话能力清单，每条带 `.ioc` 键或源码调用作证据
- [x] `engine/diag`：结构化编译诊断（file/line/col/severity/code + 归类 + 修复建议），已接进 `stm32_build` 的 notes
- [x] `engine/text`：编码感知源码读写——GBK（上游既有，9 条用例守着）+ **UTF-16LE/BE（v0.4.1 新增）**
- [x] `engine/mapfile`：FLASH/RAM 占用与两次构建差值（`engine/size.ts` 快照 + `stm32_build` notes）
- [x] 新工具：`stm32_project_card`（能力清单并入卡片，不另开 `stm32_code_contract`——避免两个工具说同一件事）

**门**：同一工程连续两次构建的卡文件逐字节稳定（除时间戳）✅；GBK 工程读改写回来字节一致（v0.4.1）。

## v0.5.0 — 身份收尾与护栏 ✅

- [x] `DSH_STM32_*` → `STM32_FORGE_*`（三个入口各做一次映射，新名优先、旧名兜底）
- [x] `~/.dsh-stm32` → `~/.stm32-forge`（rename 一次；失败原地降级；两目录并存不删旧的）
- [x] 包体 < 5 MB：`npm pack` 压缩后 **2.01 MB**（护栏已加，>5 MB 直接失败）；解包 15.4 MB 是有意为之（离线可用），5 MB 以下的解包形态列为 v0.6 可选发行
- [~] 单文件 ≤ 1500 行：CI 棘轮已上（`scripts/check-guards.mjs`），4 个历史文件锁在基线，只许变小；拆分排在 v0.6

## v1.0.1 — 手把手手册 ✅

- [x] `docs/MANUAL.md`：13 章、78 页完整手册（空目录→灯在闪的七步闭环、全专题、排错决策树、附录）
- [x] `docs/pdf/STM32-Forge-Manual.pdf`：黑白、三级编号、页眉页码、目录页码两遍法校验（92 条 0 不一致）
- [x] 构建链脚本化：`docs:manual` / `docs:manual:pages` / `docs:manual:verify`

## v1.0.0 — 文档发布 ✅

- [x] `docs/INSTALL.md` 安装与部署手册（四种方式 / 三层验证 / 环境变量全表 / 排错 / 安全）
- [x] `docs/USAGE.md` 使用手册（六步闭环 + 全专题 + 失败语义 + 术语表）
- [x] `docs/TOOLS.md` 工具参考（43 个，从运行期 schema 生成）
- [x] 清理历史 tag，仓库只保留当前版本

## v1.0 — 稳定承诺

- [ ] 工具名、参数、返回结构冻结，之后的破坏性变更走 major
- [ ] 三个平台矩阵：Windows（一等，真板验证）、Linux、macOS（尽力，CI 只做纯逻辑）
- [ ] 迁移指南覆盖三个上游插件的用户

## 明确的非目标

- 不做硬件侧（画原理图 / PCB / Gerber / BOM / EMC）——那块在 `dsh-ecad`。
- 不接管 Git、不接管 IDE、不做代码编辑器的替代品。
- 不随包分发任何 GPL 或专有二进制。
