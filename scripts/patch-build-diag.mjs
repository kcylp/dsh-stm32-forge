// 补丁：把诊断归类接进 stm32_build（同步与后台两条路径都要）。
import { readFileSync, writeFileSync } from "node:fs";

const path = "src/tools/build.ts";
let text = readFileSync(path, "utf8");

function replaceOnce(from, to, label) {
  if (!text.includes(from)) {
    console.error(`MISS: ${label}`);
    process.exitCode = 1;
    return;
  }
  text = text.replace(from, to);
  console.log(`ok: ${label}`);
}

// 1) 在 registerBuild 之前插入注解函数
const helper = `/**
 * 编译完给 notes 补一条「归类」。模型看到 40 条错误时，最有用的是"其中 37 条是同一个病根"。
 * 归类是启发式的，所以原文一条不少地留在 logTail 与 errors 里，这条只是索引。
 */
function annotateDiagnostics(report: BuildReport): BuildReport {
  const diagnostics = parseGccDiagnostics(report.logTail);
  if (diagnostics.length === 0) return report;
  const summary = summarizeDiagnostics(diagnostics);
  if (summary.errors === 0 && summary.warnings < 3) return report;
  report.notes.push(summary.headline);
  return report;
}

export function registerBuild(ctx: DshContext): void {`;

replaceOnce("export function registerBuild(ctx: DshContext): void {", helper, "insert annotateDiagnostics");

// 2) 同步路径
replaceOnce(
  "        if (gateNote !== null) report.notes.unshift(gateNote);\n        if (released !== null) report.notes.push(released);\n        if (resolution.note !== null) report.notes.push(resolution.note);\n        return { mode: \"report\", jobId: \"\", message: report.message, report };",
  "        if (gateNote !== null) report.notes.unshift(gateNote);\n        if (released !== null) report.notes.push(released);\n        if (resolution.note !== null) report.notes.push(resolution.note);\n        annotateDiagnostics(report);\n        return { mode: \"report\", jobId: \"\", message: report.message, report };",
  "sync path annotate",
);

// 3) 后台路径
replaceOnce(
  "          }).then((report) => {\n            handle.append(\"\\n\" + formatReport(report).join(\"\\n\") + \"\\n\");",
  "          }).then((report) => {\n            annotateDiagnostics(report);\n            handle.append(\"\\n\" + formatReport(report).join(\"\\n\") + \"\\n\");",
  "job path annotate",
);

writeFileSync(path, text, "utf8");
console.log(`build.ts: ${text.length} bytes`);
