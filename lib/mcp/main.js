#!/usr/bin/env node
/**
 * MCP stdio 入口：`node lib/mcp/main.js [--cwd <目录>]`
 *
 * 接进任何 MCP 客户端（Claude Code / Codex / Kun / WorkBuddy / Cursor）：
 *
 *   { "mcpServers": { "stm32-forge": {
 *       "command": "node",
 *       "args": ["<包目录>/lib/mcp/main.js"],
 *       "cwd": "D:/work/blink"
 *   } } }
 *
 * `cwd` 决定工程解析的默认目录，建议设成项目根。
 * stdout 只写 JSON-RPC；日志与告警一律 stderr。
 */
import { readFileSync } from "node:fs";
import { createMcpServer, splitLines } from "./server.js";
function readVersion() {
    try {
        const url = new URL("../../package.json", import.meta.url);
        const raw = readFileSync(url, "utf8");
        const parsed = JSON.parse(raw);
        return typeof parsed.version === "string" ? parsed.version : "0.0.0";
    }
    catch {
        return "0.0.0";
    }
}
function parseArgs(argv) {
    let cwd;
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg === "--cwd") {
            cwd = argv[index + 1];
            index += 1;
            continue;
        }
        if (arg !== undefined && arg.startsWith("--cwd="))
            cwd = arg.slice("--cwd=".length);
    }
    return { cwd };
}
function main() {
    const { cwd } = parseArgs(process.argv.slice(2));
    const server = createMcpServer({
        cwd,
        version: readVersion(),
        log: (line) => {
            process.stderr.write(`[stm32-forge] ${line}\n`);
        },
    });
    const pending = new Set();
    let buffer = "";
    const send = (payload) => {
        process.stdout.write(`${JSON.stringify(payload)}\n`);
    };
    const handleLine = (line) => {
        let message;
        try {
            message = JSON.parse(line);
        }
        catch (error) {
            send({
                jsonrpc: "2.0",
                id: null,
                error: {
                    code: -32700,
                    message: `parse error: ${error instanceof Error ? error.message : String(error)}`,
                },
            });
            return;
        }
        const task = (async () => {
            const response = await server.handleMessage(message);
            if (response !== null)
                send(response);
        })().catch((error) => {
            process.stderr.write(`[stm32-forge] handler crashed: ${error instanceof Error ? error.message : String(error)}\n`);
        });
        pending.add(task);
        void task.finally(() => pending.delete(task));
    };
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
        buffer += chunk;
        const { messages, rest } = splitLines(buffer);
        buffer = rest;
        for (const line of messages)
            handleLine(line);
    });
    process.stdin.on("end", () => {
        if (buffer.trim() !== "")
            handleLine(buffer.trim());
        buffer = "";
        // 等所有在途请求写完再退出，否则大工具的响应会被截断。
        void Promise.allSettled([...pending]).then(() => {
            process.exit(0);
        });
    });
    process.stdin.resume();
}
main();
