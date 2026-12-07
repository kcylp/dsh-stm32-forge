// 生成 docs/TOOLS.md：43 个工具的完整参考，参数直接来自运行期 schema（不手抄，避免和代码不一致）。
//
// 用法：pnpm run build && node scripts/gen-tools-doc.mjs
import { writeFileSync } from "node:fs";

const { createToolHost } = await import("../lib/mcp/host.js");

const GROUPS = [
  {
    title: "环境与体检",
    intro: "先做体检再动手：缺什么、探针通不通、端口有没有被占、怎么装。",
    names: ["stm32_doctor", "stm32_env_install", "stm32_route_plan", "stm32_download"],
  },
  {
    title: "工程",
    intro: "建工程、看工程事实、打包工程。",
    names: ["stm32_project_create", "stm32_project_export", "stm32_project_card", "stm32_layout_fix", "stm32_board_info"],
  },
  {
    title: ".ioc 配置（事务）",
    intro: "看 → 出计划 → 落盘 → 让 CubeMX 自己验证。四步不可跳。",
    names: ["stm32_ioc_inspect", "stm32_ioc_plan", "stm32_ioc_apply", "stm32_ioc_verify"],
  },
  {
    title: "代码生成与修改",
    intro: "生成代码（搬回 USER CODE）与只写 USER CODE 的补丁。",
    names: ["stm32_generate", "stm32_code_patch"],
  },
  {
    title: "构建",
    intro: "cmake / keil 两条路线，诊断归一化 + 归类 + 体积快照。",
    names: ["stm32_build"],
  },
  {
    title: "烧录",
    intro: "openocd / cubeprogrammer / jlink 三条后端，烧前过三道门禁。",
    names: ["stm32_flash", "stm32_debug_run"],
  },
  {
    title: "调试",
    intro: "会话、断点、内存、反汇编、栈、符号。",
    names: ["stm32_debug_session", "stm32_debug_eval", "stm32_debug_stop", "stm32_breakpoint", "stm32_memory", "stm32_disasm", "stm32_stack", "stm32_symbols"],
  },
  {
    title: "寄存器与监视",
    intro: "读寄存器（带位域）、登记表达式采样、装硬件观察点。",
    names: ["stm32_regs_read", "stm32_watch"],
  },
  {
    title: "运行时通道",
    intro: "串口与 RTT。",
    names: ["stm32_serial", "stm32_rtt"],
  },
  {
    title: "原理图（只读）",
    intro: "KiCad 10 工程只读解析，可与 .ioc 对账。",
    names: ["stm32_sch_read", "stm32_sch_pins", "stm32_sch_check", "stm32_sch_review", "stm32_sch_to_ioc"],
  },
  {
    title: "资料与器件",
    intro: "数据手册、器件检索。",
    names: ["stm32_pdf_read", "stm32_ds_fetch", "stm32_ds_lookup", "stm32_ds_list", "stm32_part_search"],
  },
  {
    title: "运维",
    intro: "内置资源、下载缓存、固件包。",
    names: ["stm32_assets", "stm32_cache", "stm32_firmware_install"],
  },
];

const host = createToolHost({ cwd: process.cwd() });
const tools = [...host.tools.values()];
const byName = new Map(tools.map((tool) => [tool.name, tool]));

function short(text, limit) {
  const one = text.replace(/\s+/gu, " ").trim();
  return one.length <= limit ? one : `${one.slice(0, limit)}…`;
}

function typeOf(schema) {
  if (schema === undefined) return "—";
  if (Array.isArray(schema.enum)) return schema.enum.map((value) => `\`${String(value)}\``).join(" \\| ");
  if (schema.type === "array") return `array<${typeOf(schema.items)}>`;
  if (schema.type === "object") return "object";
  return schema.type ?? "—";
}

const lines = [];
lines.push("# 工具参考");
lines.push("");
lines.push("> 适用版本 **v1.0.0**。本文由 `scripts/gen-tools-doc.mjs` 从**运行期 schema** 生成，不是手抄——所以参数名、枚举值、必填项与代码永远一致。");
lines.push("> 用法与场景见 [使用手册](USAGE.md)；安装见 [安装与部署手册](INSTALL.md)。");
lines.push("");
lines.push(`共 **${String(tools.length)}** 个工具。DSH 与 MCP 两侧**同名同参**（同一份 \`tools/register-all.ts\`），所以本文对两边都适用。`);
lines.push("");
lines.push("## 通用约定");
lines.push("");
lines.push("| 约定 | 说明 |");
lines.push("|---|---|");
lines.push("| 参数 `projectDir` | 缺省 = 当前会话工作目录（MCP 侧 = 启动时的 `cwd`）。工程解析会按约定找 `program/` `firmware/` `app/` `user/` `fw/` `code/`，都没有则按深度 2 扫 `*.ioc` |");
lines.push("| 失败语义 | 一律 `ok:false` + 原因 + 下一步；工具链缺件会给出安装方式；探针问题给结构化 `probeError`（kind/cause/hint/evidence/retryable） |");
lines.push("| 只读 vs 写入 | 文档里标了「只读」的工具不写磁盘；凡是写盘的工具都先备份，且写前校验目标文件指纹 |");
lines.push("| 超时 | 每个工具有默认超时（5s–30min 不等，按耗时任务设定）；超时返回 `timedOut:true` + 日志尾部 |");
lines.push("| 证据 | 每次调用进事件总线，落盘到 `~/.stm32-forge/evidence/<日期>/<会话>/`（默认留 7 天 / 20 会话） |");
lines.push("");

const missing = [];
for (const group of GROUPS) {
  lines.push(`## ${group.title}`);
  lines.push("");
  lines.push(group.intro);
  lines.push("");
  for (const name of group.names) {
    const tool = byName.get(name);
    if (tool === undefined) {
      missing.push(name);
      continue;
    }
    byName.delete(name);
    const params = tool.parameters.properties ?? {};
    const required = new Set(tool.parameters.required ?? []);
    lines.push(`### \`${tool.name}\``);
    lines.push("");
    lines.push(short(tool.description, 400));
    lines.push("");
    const keys = Object.keys(params);
    if (keys.length === 0) {
      lines.push("参数：无。");
      lines.push("");
      continue;
    }
    lines.push("| 参数 | 类型 | 必填 | 说明 |");
    lines.push("|---|---|---|---|");
    for (const key of keys) {
      const schema = params[key] ?? {};
      lines.push(
        `| \`${key}\` | ${typeOf(schema)} | ${required.has(key) ? "是" : "否"} | ${short(schema.description ?? "", 160).replace(/\|/gu, "\\|")} |`,
      );
    }
    lines.push("");
  }
}

const leftovers = [...byName.values()];
if (leftovers.length > 0) {
  lines.push("## 未分组（生成脚本里漏登记的工具）");
  lines.push("");
  for (const tool of leftovers) {
    lines.push(`- \`${tool.name}\` — ${short(tool.description, 120)}`);
  }
  lines.push("");
}

lines.push("## 失败语义速查");
lines.push("");
lines.push("| 情况 | 返回 | 下一步 |");
lines.push("|---|---|---|");
lines.push("| 没有调试会话 | `ok:false` + 提示先 `stm32_debug_session` / `stm32_debug_run` | 开会话，或改用不需要会话的工具（如 `stm32_symbols`） |");
lines.push("| 工具链缺件 | `ok:false` + 缺哪个 + 装到哪 + 自检命令 | 按提示装；或换后端（keil / jlink / cubeprogrammer） |");
lines.push("| 没探针 / 探针被占 | `probeError{kind,cause,hint,evidence,retryable}` | 按 `hint` 排查；`retryable:true` 可重试 |");
lines.push("| 编码不支持写入 | `ok:false` + 原因 + 转换建议 | 转 UTF-8 / UTF-16LE（GBK 只接受 ASCII 写入，UTF-16BE 只读） |");
lines.push("| 断点/观察点超预算 | `ok:false` + used/limit + 建议删哪个 | 先删不用的 |");
lines.push("| 烧录被门禁拦 | `ok:false` + `guard`（目前 `no-debug`） | 补 SWD；或显式 `allowNoDebug:true`（危险） |");
lines.push("| 超时 | `ok:false` + `timedOut:true` + 最后 30 行日志 | 加超时 / 查探针占用 / 拆小任务 |");
lines.push("");
lines.push(`> 生成时间：${new Date().toISOString()}；工具数 ${String(tools.length)}${leftovers.length > 0 ? `（另有 ${String(leftovers.length)} 个未分组）` : ""}。`);
lines.push("");

writeFileSync("docs/TOOLS.md", `${lines.join("\n")}\n`, "utf8");
console.log(`docs/TOOLS.md 已生成：${String(tools.length)} 个工具`);
if (missing.length > 0) console.error(`分组里登记了但不存在的工具：${missing.join(", ")}`);
if (leftovers.length > 0) console.error(`未分组工具：${leftovers.map((tool) => tool.name).join(", ")}`);
