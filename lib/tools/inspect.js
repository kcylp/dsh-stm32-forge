/**
 * L3：调试观测量 —— stm32_memory / stm32_disasm / stm32_stack / stm32_breakpoint。
 *
 * 上游只有 `stm32_debug_eval`（把 gdb 原文丢给模型，让模型自己数十六进制）。这里的四个
 * 工具做的是**同一件事的结构化版本**：调同一条 MI 会话，但把 `x/16xb`、`disassemble`、
 * `bt`、`info breakpoints` 的文本先解析成结构体再回给模型，并把裸地址翻成 `main+0x1c`。
 *
 * 共同的失败语义：没有会话就明确说"先开会话"，而不是抛异常或静默返回空。
 */
import { debugSessions } from "../engine/debug-session.js";
import { parseBacktrace, parseBreakpointList, parseDisassembly, parseHexDump, } from "../engine/gdb-parse.js";
import { loadSymbols, lookupAddress } from "../engine/symbols.js";
export const MEMORY_TOOL = "stm32_memory";
export const DISASM_TOOL = "stm32_disasm";
export const STACK_TOOL = "stm32_stack";
export const BREAKPOINT_TOOL = "stm32_breakpoint";
const NO_SESSION = "没有调试会话：先 stm32_debug_session（连续调试）或 stm32_debug_run（停在 main 抓一次现场）";
function hex(value) {
    return `0x${value.toString(16)}`;
}
function symbolsOf() {
    const status = debugSessions.status();
    if (!status.active || status.projectDir === "")
        return null;
    try {
        return loadSymbols(status.projectDir);
    }
    catch {
        return null;
    }
}
function lookup(symbols, address) {
    if (symbols === null)
        return "";
    const parsed = Number.parseInt(address.replace(/^0x/iu, ""), 16);
    if (!Number.isFinite(parsed))
        return "";
    const hit = lookupAddress(symbols.symbols, parsed);
    if (hit === null)
        return "";
    return `${hit.symbol.name}+${hex(hit.offset)}`;
}
/* ------------------------------------------------------------------ memory */
const memoryRowSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
        address: { type: "string" },
        bytes: { type: "array", items: { type: "string" } },
        ascii: { type: "string" },
    },
    required: ["address", "bytes", "ascii"],
};
const memorySchema = {
    type: "object",
    additionalProperties: false,
    properties: {
        ok: { type: "boolean" },
        command: { type: "string" },
        note: { type: "string" },
        rows: { type: "array", items: memoryRowSchema },
        raw: { type: "string", description: "gdb 原文（解析不出来的部分在这里）。" },
    },
    required: ["ok", "command", "note", "rows", "raw"],
};
/* ------------------------------------------------------------------ disasm */
const disasmLineSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
        address: { type: "string" },
        instruction: { type: "string" },
        offset: { type: "string" },
        source: { type: "string" },
        symbol: { type: "string", description: "地址落在哪个符号里（main+0x4）；查不到为空串。" },
    },
    required: ["address", "instruction", "offset", "source", "symbol"],
};
const disasmSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
        ok: { type: "boolean" },
        command: { type: "string" },
        note: { type: "string" },
        lines: { type: "array", items: disasmLineSchema },
        raw: { type: "string" },
    },
    required: ["ok", "command", "note", "lines", "raw"],
};
/* ------------------------------------------------------------------- stack */
const frameSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
        index: { type: "number" },
        address: { type: "string" },
        function: { type: "string" },
        source: { type: "string" },
        arguments: { type: "string" },
        symbol: { type: "string", description: "地址对应的符号（main+0x1c）；查不到为空串。" },
    },
    required: ["index", "address", "function", "source", "arguments", "symbol"],
};
const stackSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
        ok: { type: "boolean" },
        command: { type: "string" },
        note: { type: "string" },
        frames: { type: "array", items: frameSchema },
        raw: { type: "string" },
    },
    required: ["ok", "command", "note", "frames", "raw"],
};
/* -------------------------------------------------------------- breakpoints */
const breakpointSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
        number: { type: "number" },
        type: { type: "string" },
        enabled: { type: "boolean" },
        hitCount: { type: "number" },
        detail: { type: "string" },
        location: { type: "string" },
    },
    required: ["number", "type", "enabled", "hitCount", "detail", "location"],
};
const breakpointOutputSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
        ok: { type: "boolean" },
        action: { type: "string" },
        command: { type: "string" },
        note: { type: "string" },
        breakpoints: { type: "array", items: breakpointSchema },
        raw: { type: "string" },
    },
    required: ["ok", "action", "command", "note", "breakpoints", "raw"],
};
export function registerInspectTools(ctx) {
    ctx.tools.register({
        name: MEMORY_TOOL,
        description: "读目标内存（走当前调试会话的 gdb）：address 必填（0x 开头），count 默认 16，width 默认 b（b/h/w/g），format 默认 x（x/d/u/t）。返回按行解析好的字节与 ASCII，不是 gdb 原文；解析不了的部分放在 raw。",
        parameters: {
            type: "object",
            additionalProperties: false,
            properties: {
                address: { type: "string", description: "起始地址，例如 0x20000000 或 0x08000000。" },
                count: { type: "string", description: "读取多少个单元（默认 16，最大 256）。" },
                width: { type: "string", enum: ["b", "h", "w", "g"], description: "单元宽度：字节/半字/字/双字，默认 b。" },
                format: { type: "string", enum: ["x", "d", "u", "t"], description: "显示格式：十六进制/十进制/无符号/二进制，默认 x。" },
            },
            required: ["address"],
        },
        output: {
            schema: memorySchema,
            render: (_args, value) => {
                const report = value;
                const lines = [report.note];
                for (const row of report.rows) {
                    lines.push(`${row.address}  ${row.bytes.join(" ").padEnd(48)} ${row.ascii}`);
                }
                if (report.rows.length === 0 && report.raw.trim() !== "")
                    lines.push(report.raw.trim());
                return [{ type: "text", text: lines.join("\n") }];
            },
        },
        timeoutMs: 30_000,
        async execute(args) {
            const address = typeof args["address"] === "string" ? args["address"].trim() : "";
            if (address === "") {
                return { ok: false, command: "", note: "address 必填（例如 0x20000000）", rows: [], raw: "" };
            }
            const countRaw = typeof args["count"] === "string" ? Number(args["count"]) : 16;
            const count = Number.isFinite(countRaw) ? Math.min(Math.max(1, Math.trunc(countRaw)), 256) : 16;
            const width = typeof args["width"] === "string" ? args["width"] : "b";
            const format = typeof args["format"] === "string" ? args["format"] : "x";
            const command = `x/${String(count)}${format}${width} ${address}`;
            const result = await debugSessions.eval({ commands: [command] });
            if (!result.ok) {
                return { ok: false, command, note: result.errors.join("；") || NO_SESSION, rows: [], raw: result.output };
            }
            const rows = parseHexDump(result.output);
            return {
                ok: true,
                command,
                note: rows.length === 0 ? "gdb 没有返回可解析的字节（地址可能不可读，或目标在跑）" : `${String(rows.length)} 行`,
                rows,
                raw: rows.length === 0 ? result.output : "",
            };
        },
    });
    ctx.tools.register({
        name: DISASM_TOOL,
        description: "反汇编（走当前调试会话）：给 symbol 就反汇编整个函数，给 start+end 就反汇编区间，都不给就 x/10i $pc 看当前位置。每行带源码行（有符号时）与所属符号。",
        parameters: {
            type: "object",
            additionalProperties: false,
            properties: {
                symbol: { type: "string", description: "函数名，例如 main。" },
                start: { type: "string", description: "起始地址（与 end 成对使用）。" },
                end: { type: "string", description: "结束地址（不含）。" },
                count: { type: "string", description: "不给区间时从 $pc 起反汇编多少条（默认 10，最大 64）。" },
            },
        },
        output: {
            schema: disasmSchema,
            render: (_args, value) => {
                const report = value;
                const lines = [`${report.command} —— ${report.note}`];
                for (const line of report.lines) {
                    const tail = line.symbol === "" ? line.source : line.symbol;
                    lines.push(`${line.address}  ${line.instruction.padEnd(32)} ${tail}`);
                }
                if (report.lines.length === 0 && report.raw.trim() !== "")
                    lines.push(report.raw.trim());
                return [{ type: "text", text: lines.join("\n") }];
            },
        },
        timeoutMs: 45_000,
        async execute(args) {
            const symbol = typeof args["symbol"] === "string" ? args["symbol"].trim() : "";
            const start = typeof args["start"] === "string" ? args["start"].trim() : "";
            const end = typeof args["end"] === "string" ? args["end"].trim() : "";
            const countRaw = typeof args["count"] === "string" ? Number(args["count"]) : 10;
            const count = Number.isFinite(countRaw) ? Math.min(Math.max(1, Math.trunc(countRaw)), 64) : 10;
            const command = symbol !== "" ? `disassemble ${symbol}` : start !== "" && end !== "" ? `disassemble ${start},${end}` : `x/${String(count)}i $pc`;
            const result = await debugSessions.eval({ commands: [command] });
            if (!result.ok) {
                return { ok: false, command, note: result.errors.join("；") || NO_SESSION, lines: [], raw: result.output };
            }
            const symbols = symbolsOf();
            const lines = parseDisassembly(result.output).map((line) => ({
                ...line,
                symbol: lookup(symbols, line.address),
            }));
            return {
                ok: true,
                command,
                note: lines.length === 0 ? "gdb 没有返回可解析的指令" : `${String(lines.length)} 条指令`,
                lines,
                raw: lines.length === 0 ? result.output : "",
            };
        },
    });
    ctx.tools.register({
        name: STACK_TOOL,
        description: "调用栈（走当前调试会话）：bt 或 bt full。每一帧给出帧号、函数、参数、源码位置，并把裸地址翻成 main+0x1c。",
        parameters: {
            type: "object",
            additionalProperties: false,
            properties: {
                full: { type: "boolean", description: "true = bt full（带局部变量，输出大）。" },
                limit: { type: "string", description: "最多保留多少帧（默认 32）。" },
            },
        },
        output: {
            schema: stackSchema,
            render: (_args, value) => {
                const report = value;
                const lines = [`${report.command} —— ${report.note}`];
                for (const frame of report.frames) {
                    const where = frame.source !== "" ? frame.source : frame.symbol !== "" ? frame.symbol : frame.address;
                    lines.push(`#${String(frame.index).padEnd(2)} ${frame.function}(${frame.arguments})  ${where}`);
                }
                if (report.frames.length === 0 && report.raw.trim() !== "")
                    lines.push(report.raw.trim());
                return [{ type: "text", text: lines.join("\n") }];
            },
        },
        timeoutMs: 45_000,
        async execute(args) {
            const full = args["full"] === true;
            const limitRaw = typeof args["limit"] === "string" ? Number(args["limit"]) : 32;
            const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.trunc(limitRaw)), 256) : 32;
            const command = full ? "bt full" : "bt";
            const result = await debugSessions.eval({ commands: [command] });
            if (!result.ok) {
                return { ok: false, command, note: result.errors.join("；") || NO_SESSION, frames: [], raw: result.output };
            }
            const symbols = symbolsOf();
            const frames = parseBacktrace(result.output)
                .slice(0, limit)
                .map((frame) => ({ ...frame, symbol: lookup(symbols, frame.address) }));
            return {
                ok: true,
                command,
                note: frames.length === 0 ? "gdb 没有返回可解析的栈帧（目标可能在跑）" : `${String(frames.length)} 帧`,
                frames,
                raw: frames.length === 0 ? result.output : "",
            };
        },
    });
    ctx.tools.register({
        name: BREAKPOINT_TOOL,
        description: "断点管理（走当前调试会话）：list 列出现有断点（含命中次数）、add 设置断点（location 可是函数名/文件:行/地址，temporary=true 为 tbreak）、remove 删一个（id）、clear 全删。硬件断点预算（F1：6 个断点 / 4 个观察点）由会话在设置前校验，超限直接拒绝而不是让 gdb 报 Cannot insert。",
        parameters: {
            type: "object",
            additionalProperties: false,
            properties: {
                action: { type: "string", enum: ["list", "add", "remove", "clear"], description: "默认 list。" },
                location: { type: "string", description: "action=add 的位置：函数名、源文件:行、或 0x 地址。" },
                id: { type: "string", description: "action=remove 的断点号。" },
                temporary: { type: "boolean", description: "action=add 时用 tbreak（命中一次即删）。" },
            },
        },
        output: {
            schema: breakpointOutputSchema,
            render: (_args, value) => {
                const report = value;
                const lines = [report.note];
                if (report.command !== "")
                    lines.push(report.command);
                for (const point of report.breakpoints) {
                    const where = point.location !== "" ? point.location : point.detail;
                    lines.push(`#${String(point.number).padEnd(2)} ${point.type.padEnd(14)} ${point.enabled ? "on " : "off"} hit=${String(point.hitCount)}  ${where}`);
                }
                if (report.breakpoints.length === 0 && report.raw.trim() !== "")
                    lines.push(report.raw.trim());
                return [{ type: "text", text: lines.join("\n") }];
            },
        },
        timeoutMs: 45_000,
        async execute(args, _exec) {
            const action = typeof args["action"] === "string" ? args["action"] : "list";
            const location = typeof args["location"] === "string" ? args["location"].trim() : "";
            const id = typeof args["id"] === "string" ? args["id"].trim() : "";
            const temporary = args["temporary"] === true;
            const commands = [];
            if (action === "add") {
                if (location === "") {
                    return { ok: false, action, command: "", note: "action=add 需要 location（函数名 / 文件:行 / 0x 地址）", breakpoints: [], raw: "" };
                }
                commands.push(`${temporary ? "tbreak" : "break"} ${location}`);
            }
            else if (action === "remove") {
                if (id === "") {
                    return { ok: false, action, command: "", note: "action=remove 需要 id（先用 action=list 看断点号）", breakpoints: [], raw: "" };
                }
                commands.push(`delete ${id}`);
            }
            else if (action === "clear") {
                commands.push("delete");
            }
            commands.push("info breakpoints");
            const result = await debugSessions.eval({ commands });
            if (!result.ok) {
                return {
                    ok: false,
                    action,
                    command: commands.join(" ;; "),
                    note: result.errors.join("；") || NO_SESSION,
                    breakpoints: [],
                    raw: result.output,
                };
            }
            const breakpoints = parseBreakpointList(result.output);
            const status = debugSessions.status();
            const quota = `断点 ${String(status.breakpoints.used)}/${String(status.breakpoints.limit)}，观察点 ${String(status.watchpoints.used)}/${String(status.watchpoints.limit)}`;
            return {
                ok: true,
                action,
                command: commands.join(" ;; "),
                note: `${String(breakpoints.length)} 个断点（硬件预算：${quota}）`,
                breakpoints,
                raw: breakpoints.length === 0 ? result.output : "",
            };
        },
    });
}
