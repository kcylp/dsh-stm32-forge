#!/usr/bin/env node
/**
 * CLI 入口：`node lib/cli/main.js <verb> [options]`
 *
 * 它和 DSH 插件、MCP server 吃的是**同一份工具定义**（tools/register-all.ts），
 * 所以不存在「命令行行为和插件不一样」这种漂移。
 *
 *   stm32forge tools                       列出全部工具（--json 给脚本用）
 *   stm32forge doctor --dir D:\work\blink  体检
 *   stm32forge env     --dir ...           工具链缺什么、怎么装（只出计划）
 *   stm32forge ioc     --dir ...           解析 .ioc（型号/引脚/时钟/中断）
 *   stm32forge project --dir ... --mcu STM32F103C8T6 [--route hal|register]
 *   stm32forge build   --dir ... [--clean]
 *   stm32forge flash   --dir ...
 *   stm32forge call <tool> --args '{"...":1}'
 *   stm32forge mcp                         以 MCP stdio server 方式运行
 */
import { readFileSync } from "node:fs";
import { adoptLegacyEnv } from "../engine/paths.js";
import { createToolHost, renderToolResult } from "../mcp/host.js";
function readVersion() {
    try {
        const raw = readFileSync(new URL("../../package.json", import.meta.url), "utf8");
        const parsed = JSON.parse(raw);
        return typeof parsed.version === "string" ? parsed.version : "0.0.0";
    }
    catch {
        return "0.0.0";
    }
}
function parse(argv) {
    const rest = [];
    const flags = new Map();
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg === undefined)
            continue;
        if (arg.startsWith("--")) {
            const body = arg.slice(2);
            const eq = body.indexOf("=");
            if (eq >= 0) {
                flags.set(body.slice(0, eq), body.slice(eq + 1));
                continue;
            }
            const next = argv[index + 1];
            if (next !== undefined && !next.startsWith("--")) {
                flags.set(body, next);
                index += 1;
                continue;
            }
            flags.set(body, true);
            continue;
        }
        rest.push(arg);
    }
    return { argv: rest, flags };
}
function scalar(raw) {
    const text = raw.trim();
    if (text === "true")
        return true;
    if (text === "false")
        return false;
    if (text === "null")
        return null;
    if (/^-?\d+(\.\d+)?$/.test(text))
        return Number(text);
    if (text.startsWith("{") || text.startsWith("[")) {
        try {
            return JSON.parse(text);
        }
        catch {
            return raw;
        }
    }
    return raw;
}
function argsFromFlags(flags, mapping) {
    const out = {};
    for (const [key, value] of flags) {
        const target = mapping[key];
        if (target === undefined || value === true)
            continue;
        out[target] = scalar(value);
    }
    return out;
}
const HELP = `STM32 Forge ${readVersion()}

用法：stm32forge <verb> [选项]

  tools                              列出全部工具（--json 供脚本）
  call <tool> --args '{...}'         直接调用任意工具（--json 输出原始结果）
  doctor   --dir <工程目录>            体检：工具链 / 残留进程 / 端口 / 产物 / .ioc 告警
  env      --dir <工程目录>            工具链缺什么、装在哪（只出计划，不动磁盘）
  ioc      --dir <工程目录> [--file x.ioc]
  project  --dir <新目录> [--mcu STM32F103C8T6] [--route hal|register]
  build    --dir <工程目录> [--clean]
  flash    --dir <工程目录>
  mcp                                以 MCP stdio server 运行（给 Claude Code / Codex / Kun）

所有命令都可以加 --set key=value 覆盖工具参数，例如
  stm32forge build --dir . --set background=false
`;
function pick(host, name) {
    const tool = host.tools.get(name);
    if (tool === undefined) {
        const names = [...host.tools.keys()].sort().join(", ");
        throw new Error(`没有这个工具：${name}\n可用工具：${names}`);
    }
    return tool;
}
async function runTool(host, name, args, asJson) {
    const tool = pick(host, name);
    const controller = new AbortController();
    const timeoutMs = tool.timeoutMs ?? 600_000;
    const timer = setTimeout(() => {
        controller.abort();
    }, timeoutMs);
    try {
        const value = await tool.execute(args, { signal: controller.signal });
        if (asJson)
            process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
        else
            process.stdout.write(`${renderToolResult(tool, args, value)}\n`);
        return 0;
    }
    catch (error) {
        process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
        return 1;
    }
    finally {
        clearTimeout(timer);
    }
}
async function main() {
    adoptLegacyEnv();
    const parsed = parse(process.argv.slice(2));
    const verb = parsed.argv[0] ?? "help";
    const asJson = parsed.flags.get("json") === true;
    if (verb === "help" || verb === "--help" || verb === "-h") {
        process.stdout.write(HELP);
        return 0;
    }
    if (verb === "version" || verb === "--version") {
        process.stdout.write(`${readVersion()}\n`);
        return 0;
    }
    if (verb === "mcp") {
        await import("../mcp/main.js");
        return 0;
    }
    const dirFlag = parsed.flags.get("dir");
    const cwd = typeof dirFlag === "string" ? dirFlag : process.cwd();
    const host = createToolHost({ cwd, onDiagnostic: (line) => process.stderr.write(`[forge] ${line}\n`) });
    const extra = argsFromFlags(parsed.flags, {
        dir: "projectDir",
        file: "iocPath",
        mcu: "mcu",
        route: "route",
        elf: "elfPath",
        build: "buildDir",
    });
    const setArgs = (() => {
        const raw = parsed.flags.get("set");
        if (typeof raw !== "string")
            return {};
        const out = {};
        for (const pair of raw.split(",")) {
            const eq = pair.indexOf("=");
            if (eq <= 0)
                continue;
            out[pair.slice(0, eq).trim()] = scalar(pair.slice(eq + 1));
        }
        return out;
    })();
    switch (verb) {
        case "tools": {
            const tools = [...host.tools.values()]
                .map((tool) => ({ name: tool.name, description: tool.description }))
                .sort((a, b) => a.name.localeCompare(b.name));
            if (asJson)
                process.stdout.write(`${JSON.stringify(tools, null, 2)}\n`);
            else {
                process.stdout.write(`${tools.length} 个工具：\n`);
                for (const tool of tools)
                    process.stdout.write(`  ${tool.name.padEnd(26)} ${tool.description.split("\n")[0] ?? ""}\n`);
            }
            return 0;
        }
        case "call": {
            const name = parsed.argv[1];
            if (name === undefined) {
                process.stderr.write(HELP);
                return 1;
            }
            const rawArgs = parsed.flags.get("args");
            let args = {};
            if (typeof rawArgs === "string") {
                try {
                    args = JSON.parse(rawArgs);
                }
                catch (error) {
                    process.stderr.write(`--args 不是合法 JSON：${error instanceof Error ? error.message : String(error)}\n`);
                    return 1;
                }
            }
            return runTool(host, name, { ...args, ...setArgs }, asJson);
        }
        case "doctor":
            return runTool(host, "stm32_doctor", { ...extra, ...setArgs }, asJson);
        case "env":
            return runTool(host, "stm32_env_install", { ...extra, dryRun: true, ...setArgs }, asJson);
        case "ioc":
            return runTool(host, "stm32_ioc_inspect", { ...extra, ...setArgs }, asJson);
        case "project":
            return runTool(host, "stm32_project_create", { ...extra, ...setArgs }, asJson);
        case "build":
            if (parsed.flags.get("clean") === true)
                setArgs["clean"] = true;
            return runTool(host, "stm32_build", { ...extra, ...setArgs }, asJson);
        case "flash":
            return runTool(host, "stm32_flash", { ...extra, ...setArgs }, asJson);
        default:
            process.stderr.write(`未知子命令：${verb}\n\n${HELP}`);
            return 1;
    }
}
void main().then((code) => {
    process.exitCode = code;
}, (error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
});
