// v1.0.0：文档发布（INSTALL/USAGE/TOOLS 齐全）、README 索引、版本号、CHANGELOG、ROADMAP。
import { readFileSync, writeFileSync } from "node:fs";

function edit(path, fn) {
  const before = readFileSync(path, "utf8");
  const after = fn(before);
  if (after === before) {
    console.log(`${path}: 无变化`);
    return;
  }
  writeFileSync(path, after, "utf8");
  console.log(`${path}: ${before.length} -> ${after.length}`);
}

// 1) 生成脚本里去掉不存在的工具名
edit("scripts/gen-tools-doc.mjs", (text) => text.replace('["stm32_doctor", "stm32_env_probe", "stm32_env_install", "stm32_route_plan", "stm32_download"]', '["stm32_doctor", "stm32_env_install", "stm32_route_plan", "stm32_download"]'));

// 2) package.json：版本 1.0.0 + 文档生成脚本
edit("package.json", (text) => {
  let out = text.replace('"version": "0.5.1"', '"version": "1.0.0"');
  out = out.replace('"check:guards": "node scripts/check-guards.mjs"', '"check:guards": "node scripts/check-guards.mjs",\n    "docs:tools": "node scripts/gen-tools-doc.mjs"');
  return out;
});

// 3) README：文档索引（放在开头 meta 行之后）+ 状态段
edit("README.md", (text) => {
  let out = text.replace("offline%20tests-1217%20pass", "offline%20tests-1217%20pass");
  if (!out.includes("docs/USAGE.md")) {
    out = out.replace(
      "[English](README_EN.md) · [**安装说明**](docs/INSTALL.md) · [架构](docs/ARCHITECTURE.md) · [MCP 接入](docs/MCP.md) · [变更与\"不做什么\"](CHANGELOG.md) · [迁移指南](docs/MIGRATION.md) · [路线图](docs/ROADMAP.md)",
      [
        "**文档索引**：[安装与部署手册](docs/INSTALL.md)（手把手，含四种安装方式与排错） · [**使用手册**](docs/USAGE.md)（空目录 → 灯在闪，逐专题讲透） · [工具参考](docs/TOOLS.md)（43 个工具，参数由 schema 生成） · [MCP 接入](docs/MCP.md) · [架构](docs/ARCHITECTURE.md) · [迁移指南](docs/MIGRATION.md) · [路线图](docs/ROADMAP.md) · [变更与「不做什么」](CHANGELOG.md) · [English](README_EN.md)",
      ].join("\n"),
    );
  }
  out = out.replace("`v0.5.1`：", "`v1.0.0`：");
  out = out.replace("`v0.5.0`：", "`v1.0.0`：");
  if (!out.includes("v1.0.0 是一次**文档发布**")) {
    out = out.replace(
      "## 状态\n",
      [
        "## 状态",
        "",
        "v1.0.0 是一次**文档发布**：把安装、使用、工具参考三份手册写全（手把手、可照抄、每一步都有「应该看到什么」），并清理掉历史版本 tag，仓库只保留当前版本。功能面与 v0.5.1 一致，没有行为变更。",
        "",
      ].join("\n"),
    );
  }
  return out;
});

// 4) CHANGELOG
edit("CHANGELOG.md", (text) => {
  const entry = `## v1.0.0 — 文档发布（2026-12-07）

功能面与 v0.5.1 **没有区别**，这一版只解决一件事：**把文档写到"照着做就能学会"的程度**。

### 新增文档
- \`docs/INSTALL.md\` **安装与部署手册**（完整重写）：四种安装方式逐条命令 + 每步预期输出；三层安装后验证；环境变量与配置文件全表（含旧名映射）；可选工具链矩阵；升级/降级/回滚/卸载；文件地图（哪些能删）；**16 条症状的排错手册**；安全与合规声明。
- \`docs/USAGE.md\` **使用手册**（新增）：从空目录到灯在闪的 6 步闭环（每步写清"该说什么 / 调什么工具 / 应该看到什么"）；日常循环；\`.ioc\` 事务四步；USER CODE 与编码矩阵；编译诊断归类；烧录门禁；调试（断点/内存/反汇编/栈/符号）；运行时（串口/RTT/寄存器/监视）；**Keil 路线**；**J-Link 路线**；工程卡与能力清单；体积管理；**MCP 客户端里的话术与限制**；失败语义速查；红线纪律；术语表。
- \`docs/TOOLS.md\` **工具参考**（新增，由 \`scripts/gen-tools-doc.mjs\` 从**运行期 schema** 生成）：43 个工具按 12 组编排，逐个给参数表（名称/类型/必填/说明）与失败语义。因为是从 schema 生成，**参数名与枚举值不会和代码漂移**。

### 仓库整理
- 清理历史版本 tag，只保留当前版本（旧版本仍可从 commit 历史取回）。
- README 顶部改成**文档索引**，三条主入口一眼可见。

### 为什么要单开一个 v1.0.0
"能跑"和"别人能照着跑起来"是两件事。v0.5.1 做到了前者，这一版补后者——所以按语义化版本升到 1.0.0：接口与行为冻结，之后只做兼容性演进。

`;
  return entry + text;
});

// 5) ROADMAP：加 v1.0.0 小节
edit("docs/ROADMAP.md", (text) => {
  if (text.includes("## v1.0.0 — 文档发布")) return text;
  return text.replace(
    "## v1.0 — 稳定承诺",
    [
      "## v1.0.0 — 文档发布 ✅",
      "",
      "- [x] `docs/INSTALL.md` 安装与部署手册（四种方式 / 三层验证 / 环境变量全表 / 排错 / 安全）",
      "- [x] `docs/USAGE.md` 使用手册（六步闭环 + 全专题 + 失败语义 + 术语表）",
      "- [x] `docs/TOOLS.md` 工具参考（43 个，从运行期 schema 生成）",
      "- [x] 清理历史 tag，仓库只保留当前版本",
      "",
      "## v1.0 — 稳定承诺",
    ].join("\n"),
  );
});
