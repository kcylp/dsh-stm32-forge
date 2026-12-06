/**
 * L3：stm32_project_card —— 工程事实卡（读 / 写 / 刷新）。
 *
 * 一次调用回答三个问题：这是什么工程（芯片、时钟、引脚、外设）、它靠什么构建、
 * 它现在能做哪些事（人话能力清单）。写进 `dsh/mcu.json` 后，别的会话/别的插件/
 * 别的模型不必重新猜；换芯片或换构建系统时，`diff` 会先告诉你变了什么。
 */
import { cardPath, buildCard, diffCards, readCard, writeCard } from "../engine/card.js";
import { recordSize } from "../engine/size.js";
import { resolveFirmwareDir } from "./project-dir.js";
export const CARD_TOOL = "stm32_project_card";
const capabilitySchema = {
    type: "object",
    additionalProperties: false,
    properties: {
        id: { type: "string" },
        title: { type: "string" },
        evidence: { type: "array", items: { type: "string" } },
    },
    required: ["id", "title", "evidence"],
};
const outputSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
        ok: { type: "boolean" },
        action: { type: "string" },
        file: { type: "string", description: "卡片文件路径（dsh/mcu.json）。" },
        written: { type: "boolean" },
        device: { type: "string", description: "芯片型号；读不到为空串。" },
        family: { type: "string" },
        core: { type: "string" },
        flashBytes: { type: "number" },
        ramBytes: { type: "number" },
        imageFlash: { type: "number", description: "当前镜像占用 Flash 字节；没有符号表时为 0。" },
        imageRam: { type: "number" },
        buildKind: { type: "string", description: "cmake / keil / unknown。" },
        buildProject: { type: "string", description: "构建工程文件（相对工程目录）。" },
        peripherals: { type: "array", items: { type: "string" } },
        capabilities: { type: "array", items: capabilitySchema },
        warnings: { type: "array", items: { type: "string" } },
        changes: { type: "array", items: { type: "string" }, description: "与磁盘上旧卡相比的变化（第一次写时为空）。" },
        note: { type: "string" },
    },
    required: [
        "ok",
        "action",
        "file",
        "written",
        "device",
        "family",
        "core",
        "flashBytes",
        "ramBytes",
        "imageFlash",
        "imageRam",
        "buildKind",
        "buildProject",
        "peripherals",
        "capabilities",
        "warnings",
        "changes",
        "note",
    ],
};
function project(card, projectDir, action, file) {
    return {
        ok: card !== null,
        action,
        file,
        written: false,
        device: card?.device?.cpn ?? "",
        family: card?.device?.family ?? "",
        core: card?.device?.core ?? "",
        flashBytes: card?.device?.flashBytes ?? 0,
        ramBytes: card?.device?.ramBytes ?? 0,
        imageFlash: card?.image?.flash ?? 0,
        imageRam: card?.image?.ram ?? 0,
        buildKind: card?.build.kind ?? "unknown",
        buildProject: card?.build.projectFile ?? "",
        peripherals: card?.peripherals ?? [],
        capabilities: card?.capabilities ?? [],
        warnings: card?.warnings ?? [],
        changes: [],
        note: card === null ? `还读不出 ${projectDir} 的工程事实（缺 .ioc？）` : "",
    };
}
export function registerCard(ctx) {
    ctx.tools.register({
        name: CARD_TOOL,
        description: "工程事实卡：read 读 dsh/mcu.json（别的会话/插件写的也读，未知字段保留）、write 采集事实并写盘、refresh = 重新采集并对比旧卡给出变化。卡片内容：芯片/Flash/RAM/时钟/调试口/引脚/外设/中断、构建系统种类与工程文件、产物与镜像体积、以及**人话能力清单**（串口通信、I2C 总线、PWM…，每条带 .ioc 键或源码调用作证据）。工具链无关，换模型/换会话不必重新猜。",
        parameters: {
            type: "object",
            additionalProperties: false,
            properties: {
                projectDir: { type: "string", description: "工程根目录；缺省为当前会话工作目录。" },
                action: { type: "string", enum: ["read", "write", "refresh"], description: "默认 refresh（采集 + 写盘 + 对比旧卡）。" },
                file: { type: "string", description: "卡片文件；缺省 <工程>/dsh/mcu.json。" },
            },
        },
        output: {
            schema: outputSchema,
            render: (_args, value) => {
                const report = value;
                const lines = [];
                lines.push(report.device === ""
                    ? `芯片：未识别（${report.file}）`
                    : `芯片：${report.device}（${report.family}${report.core === "" ? "" : " · " + report.core}）  Flash ${String(report.flashBytes)} B / RAM ${String(report.ramBytes)} B`);
                if (report.imageFlash > 0) {
                    lines.push(`镜像：Flash ${String(report.imageFlash)} B / RAM ${String(report.imageRam)} B`);
                }
                lines.push(`构建：${report.buildKind}${report.buildProject === "" ? "" : "（" + report.buildProject + "）"}　外设：${report.peripherals.length === 0 ? "无" : report.peripherals.join(" / ")}`);
                if (report.capabilities.length > 0) {
                    lines.push("能力：");
                    for (const capability of report.capabilities) {
                        lines.push(`  · ${capability.title}${capability.evidence.length === 0 ? "" : "　← " + capability.evidence[0]}`);
                    }
                }
                if (report.changes.length > 0) {
                    lines.push("相对旧卡的变化：");
                    for (const change of report.changes)
                        lines.push(`  · ${change}`);
                }
                if (report.warnings.length > 0) {
                    lines.push("注意：");
                    for (const warning of report.warnings)
                        lines.push(`  · ${warning}`);
                }
                if (report.written)
                    lines.push(`已写入 ${report.file}`);
                if (report.note !== "")
                    lines.push(report.note);
                return [{ type: "text", text: lines.join("\n") }];
            },
        },
        timeoutMs: 60_000,
        async execute(args, exec) {
            const requested = typeof args["projectDir"] === "string" && args["projectDir"] !== "" ? args["projectDir"] : undefined;
            const resolution = await resolveFirmwareDir(ctx, requested, exec);
            const projectDir = resolution.projectDir;
            const file = typeof args["file"] === "string" && args["file"] !== "" ? args["file"] : cardPath(projectDir);
            const action = typeof args["action"] === "string" ? args["action"] : "refresh";
            let pendingSizeNote = "";
            if (action === "read") {
                const existing = readCard(file);
                const report = project(existing, projectDir, action, file);
                if (existing === null)
                    report.note = `${file} 还不存在或读不出来：用 action:"refresh" 采集一次`;
                return report;
            }
            const fresh = buildCard(projectDir);
            const previous = readCard(file);
            const changes = previous === null ? [] : diffCards(previous, fresh);
            // 旧卡里的未知字段带过去，不让我们的写入抹掉别人的东西。
            if (previous?.extra !== undefined)
                fresh.extra = previous.extra;
            const written = writeCard(projectDir, fresh);
            // 卡片带 image 时顺手记一次体积快照：这样「换芯片/改代码前后差多少」与工程事实在同一个动作里完成。
            if (fresh.image !== null && (fresh.image.flash > 0 || fresh.image.ram > 0)) {
                const artifact = fresh.artifacts.find((item) => item.kind === "elf" || item.kind === "axf");
                const delta = recordSize(projectDir, {
                    flash: fresh.image.flash,
                    ram: fresh.image.ram,
                    ...(artifact === undefined ? {} : { artifact: artifact.path, artifactBytes: artifact.size }),
                });
                pendingSizeNote = delta.summary;
            }
            const report = project(fresh, projectDir, action, written.path);
            report.written = true;
            report.changes = changes;
            report.note =
                (previous === null
                    ? "第一次生成工程卡"
                    : changes.length === 0
                        ? "与旧卡一致（事实没变）"
                        : `相对旧卡 ${String(changes.length)} 处变化`) +
                    (pendingSizeNote === "" ? "" : "；" + pendingSizeNote);
            return report;
        },
    });
}
