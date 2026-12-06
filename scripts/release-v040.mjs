// v0.4.0 文档更新：版本号、README 工具表与状态、CHANGELOG、ROADMAP。
import { readFileSync, writeFileSync } from "node:fs";

function edit(path, fn) {
  const before = readFileSync(path, "utf8");
  const after = fn(before);
  writeFileSync(path, after, "utf8");
  console.log(`${path}: ${before.length} -> ${after.length}`);
}

edit("package.json", (text) => text.replace('"version": "0.3.1"', '"version": "0.4.0"'));

edit("README.md", (text) => {
  let out = text.replace("offline%20tests-1191%20pass", "offline%20tests-1208%20pass");
  out = out.replace(
    "| 工程 | `stm32_project_create` `stm32_project_export` |",
    "| 工程 | `stm32_project_create` `stm32_project_export` `stm32_project_card`（工具链无关的工程事实 + 人话能力清单） |",
  );
  const statusStart = out.indexOf("## 状态");
  const licenseStart = out.indexOf("## 许可证");
  if (statusStart < 0 || licenseStart < 0) throw new Error("README 里找不到状态/许可证小节");
  const status = [
    "## 状态",
    "",
    "`v0.4.0`：**43 个工具、三个入口、全部自验证** —— DSH 原生（工具 / 7 命令 / SKILL / 调试台）、MCP stdio（与 DSH 同源同参）、CLI。离线用例 `1208 pass / 0 fail`。",
    "",
    "v0.4.0 从 `Airls-bubble/dsh-plugin-stm32-workbench`（MIT）吸收了**工程事实与可读性**这一层：",
    "",
    "- `stm32_project_card`：采集芯片 / Flash·RAM / 时钟 / 调试口 / 引脚 / 外设 / 中断 / 构建系统 / 产物，写进 `dsh/mcu.json`（schema `dsh-mcu/2`）。**工具链无关**，读别的插件写的卡不认识的字段原样保留，换芯片时先给 diff。",
    "- **人话能力清单**：串口通信、I2C 总线、PWM、模拟采样……每条都带证据（`.ioc` 的键或源码里的 `HAL_*` 调用），不是猜出来的能力表。",
    "- **编译诊断归类**：gcc 与 Keil 两种输出归一化后按病根分组（缺头文件 / 缺符号 / 类型 / 语法 / 容量溢出），并在 `stm32_build` 的 notes 里直接给出「优先修哪一类」。",
    "",
    "v0.3.x：Keil `UV4` 构建与 J-Link 烧录后端；符号表与结构化调试观测量（`stm32_symbols` / `memory` / `disasm` / `stack` / `breakpoint`）。",
    "",
    "下一步：v0.4.1 做 **GBK/UTF-8 编码感知的源码读写**（中文注释工程）与构建间体积差；v0.5 做标识符换血（`STM32_FORGE_*`、`~/.stm32-forge`）与包体瘦身。见 [docs/ROADMAP.md](docs/ROADMAP.md)。",
    "",
  ].join("\n");
  return out.slice(0, statusStart) + status + out.slice(licenseStart);
});

edit("CHANGELOG.md", (text) => {
  const entry = `## v0.4.0 — 工程事实与可读性（2026-12-06）

从 \`Airls-bubble/dsh-plugin-stm32-workbench\`（MIT，Copyright (c) 2026 nexsjournal）吸收工程事实层与诊断可读性。

### 新增工具（42 → 43）
- \`stm32_project_card\`：\`read\` / \`write\` / \`refresh\`。把工程事实落到 \`dsh/mcu.json\`（schema \`dsh-mcu/2\`）：芯片、Flash/RAM 容量与起点、时钟、调试口、引脚、外设、中断、构建系统种类与工程文件、产物、镜像体积，以及**人话能力清单**（串口通信 / I2C / SPI / PWM / 模拟采样 / CAN / USB / RTC / 看门狗 / 数字 IO），每条能力都带证据（\`.ioc\` 键或源码里的 \`HAL_*\` 调用）。

### 新增引擎
- \`engine/card.ts\`：采集 + 读写 + \`diffCards\`。三条设计约束：**工具链无关**（只写"构建系统是哪种 + 工程文件在哪"，不写会过期的版本号）、**读要宽容**（未知字段进 \`extra\`，写回时**摊平**回顶层而不是嵌套成 \`extra: {…}\`）、**事实来自证据**（每个字段能指回 \`.ioc\` 键 / 源码调用 / 产物字节数）。
- \`engine/diag.ts\`：gcc 与 Keil 的编译输出归一化成同一结构，按病根归类（\`missing-header\` / \`undefined-symbol\` / \`type-error\` / \`syntax\` / \`region-overflow\` / \`*-other\`），每类给一句下一步动作；认不出就归 \`other\`，绝不硬猜。

### 改动
- \`stm32_build\` 的 notes 多一条归类结论（例如「共 12 个错误…**优先修 missing-header**（9 条）」）。原文一条不少，归类只是索引。

### 用例
- \`1208 pass / 0 fail\`（新增 7 条：卡片事实/能力证据、写盘读回保留未知字段、换芯片 diff、无 \`.ioc\` 时的降级、gcc 归类、Keil 归类、认不出时的 \`other\`）。

### 尚未做（写在前面，不装作完成）
- GBK/UTF-8 编码感知的源码读写、构建间体积差的独立快照：排在 v0.4.1。
- 能力清单目前靠 \`.ioc\` 外设 + \`HAL_*\` 调用特征；业务语义（"这是个温控器"）不做推测。

`;
  return entry + text;
});

edit("docs/ROADMAP.md", (text) => {
  let out = text;
  out = out.replace("## v0.4 — 工程事实与可读性（吸收 Airls-bubble/dsh-plugin-stm32-workbench，MIT）", "## v0.4.0 — 工程事实与可读性 ✅（吸收 Airls-bubble/dsh-plugin-stm32-workbench 的前两项）");
  out = out.replace("- [ ] `engine/card`：工程卡 `mcu.json` schema v2（向后兼容 0.5.0 字段），作为\"工程事实\"唯一来源", "- [x] `engine/card`：工程卡 `mcu.json` schema v2（读别的插件写的卡时未知字段原样保留）");
  out = out.replace("- [ ] `engine/contract`：功能契约（外设/状态机 ↔ 人话能力清单）", "- [x] `engine/contract`（并入 card）：人话能力清单，每条带 `.ioc` 键或源码调用作证据");
  out = out.replace("- [ ] `engine/diag`：结构化编译诊断（file/line/col/severity/code + 归类 + 修复建议）", "- [x] `engine/diag`：结构化编译诊断（file/line/col/severity/code + 归类 + 修复建议），已接进 `stm32_build` 的 notes");
  out = out.replace("- [ ] `engine/text`：编码感知源码读写（GBK ↔ UTF-8，中文注释工程）", "- [ ] `engine/text`：编码感知源码读写（GBK ↔ UTF-8，中文注释工程）→ **v0.4.1**");
  out = out.replace("- [ ] `engine/mapfile`：FLASH/RAM 占用与两次构建差值", "- [ ] `engine/mapfile`：FLASH/RAM 占用与两次构建差值（卡片已经带 image，差值快照排在 v0.4.1）");
  out = out.replace("- [ ] 新工具：`stm32_project_card` `stm32_code_contract`", "- [x] 新工具：`stm32_project_card`（能力清单并入卡片，不另开 `stm32_code_contract`——避免两个工具说同一件事）");
  out = out.replace("**门**：同一工程连续两次构建的卡文件逐字节稳定（除时间戳）；GBK 工程读改写回来字节一致。", "**门**：同一工程连续两次构建的卡文件逐字节稳定（除时间戳）✅；GBK 工程读改写回来字节一致（v0.4.1）。");
  return out;
});
