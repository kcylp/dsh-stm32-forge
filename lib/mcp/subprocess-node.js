/**
 * MCP / CLI 壳的 L0：用 node:child_process 实现宿主 subprocess 服务。
 *
 * 引擎（engine/*）从不直接 spawn，只认 types.ts 里的 SubprocessService 契约。
 * DSH 里由宿主提供这份服务；MCP server 与 CLI 里由本文件提供——**同一套引擎，
 * 换一个 L0，行为不变**。这不是「另一条实现路线」，而是同一个接缝的另一侧。
 *
 * 语义与宿主保持一致：
 *  - argv 永远是数组，不解释 shell；
 *  - 输出是「收集式、偏移读取、永不消费」，超过上限的部分丢弃并标记 lossy；
 *  - terminate() 连带子进程树（Windows 用 taskkill /T /F）；
 *  - spec.signal abort 即终止。
 */
import { execFile, spawn as nodeSpawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { delimiter, extname, isAbsolute, join } from "node:path";
const DEFAULT_MAX_BYTES = 256 * 1024;
const KILL_GRACE_MS = 3_000;
function createSink(limit) {
    let text = "";
    let lossy = false;
    return {
        push(chunk) {
            if (chunk === "")
                return;
            if (text.length >= limit) {
                lossy = true;
                return;
            }
            const room = limit - text.length;
            if (chunk.length > room) {
                text += chunk.slice(0, room);
                lossy = true;
                return;
            }
            text += chunk;
        },
        readFrom(offset) {
            const start = Number.isFinite(offset) ? Math.max(0, Math.min(Math.trunc(offset), text.length)) : 0;
            return { text: text.slice(start), lossy, nextOffset: text.length };
        },
    };
}
function limitOf(stream) {
    if (stream !== undefined && typeof stream === "object")
        return stream.maxBytes;
    return DEFAULT_MAX_BYTES;
}
function envOf(spec) {
    if (spec.env === undefined)
        return process.env;
    const out = {};
    for (const [key, value] of Object.entries(spec.env)) {
        if (value !== undefined)
            out[key] = value;
    }
    return out;
}
function terminateTree(child) {
    if (child.pid === undefined)
        return;
    if (process.platform === "win32") {
        // /T 连带整棵进程树：cmake → ninja → arm-none-eabi-gcc 是一串子进程，
        // 只杀父进程会留下占着探针或构建目录的孤儿。
        execFile("taskkill", ["/PID", String(child.pid), "/T", "/F"], () => undefined);
        return;
    }
    child.kill("SIGTERM");
    const timer = setTimeout(() => {
        child.kill("SIGKILL");
    }, KILL_GRACE_MS);
    timer.unref?.();
}
function makeHandle(child, stdout, stderr) {
    child.stdout?.setEncoding("utf8");
    child.stderr?.setEncoding("utf8");
    child.stdout?.on("data", (chunk) => {
        stdout.push(chunk);
    });
    child.stderr?.on("data", (chunk) => {
        stderr.push(chunk);
    });
    const done = new Promise((resolve, reject) => {
        child.once("error", (error) => {
            reject(error instanceof Error ? error : new Error(String(error)));
        });
        child.once("close", (code, signal) => {
            resolve({ exitCode: code, signal });
        });
    });
    // 未消费的拒绝会变成 unhandledRejection；调用方一定会 await done，这里只是兜底。
    done.catch(() => undefined);
    const exited = new Promise((resolve) => {
        child.once("close", () => {
            resolve();
        });
        child.once("error", () => {
            resolve();
        });
    });
    return {
        done,
        collected: { stdout, stderr },
        terminate() {
            terminateTree(child);
        },
        async waitForExit() {
            await exited;
        },
    };
}
const WIN_EXTENSIONS = [".exe", ".cmd", ".bat", ".com"];
function isExecutableFile(path) {
    try {
        const info = statSync(path);
        if (!info.isFile())
            return false;
        return true;
    }
    catch {
        return false;
    }
}
export function createNodeSubprocess() {
    return {
        spawn(spec) {
            const argv = spec.argv;
            const command = argv[0];
            if (typeof command !== "string" || command === "") {
                throw new Error("spawn: argv[0] is required");
            }
            const stdout = createSink(limitOf(spec.stdio?.stdout));
            const stderr = createSink(limitOf(spec.stdio?.stderr));
            const child = nodeSpawn(command, argv.slice(1), {
                cwd: spec.cwd,
                env: envOf(spec),
                stdio: ["ignore", "pipe", "pipe"],
                windowsHide: true,
            });
            const handle = makeHandle(child, stdout, stderr);
            const signal = spec.signal;
            if (signal !== undefined) {
                if (signal.aborted)
                    handle.terminate();
                else
                    signal.addEventListener("abort", () => handle.terminate(), { once: true });
            }
            return handle;
        },
        async resolveExecutable(command, env) {
            if (command === "")
                throw new Error("resolveExecutable: empty command");
            const explicit = command.trim();
            if (isAbsolute(explicit)) {
                if (isExecutableFile(explicit))
                    return explicit;
                throw new Error(`可执行文件不存在：${explicit}`);
            }
            const pathValue = env?.["PATH"] ?? env?.["Path"] ?? process.env["PATH"] ?? process.env["Path"] ?? "";
            const dirs = pathValue.split(delimiter).filter((dir) => dir !== "");
            const names = process.platform === "win32" && extname(explicit) === ""
                ? [explicit, ...WIN_EXTENSIONS.map((ext) => `${explicit}${ext}`)]
                : [explicit];
            for (const dir of dirs) {
                for (const name of names) {
                    const candidate = join(dir, name);
                    if (isExecutableFile(candidate))
                        return candidate;
                }
            }
            throw new Error(`在 PATH 中找不到可执行文件：${explicit}`);
        },
    };
}
/** 供测试与诊断使用：某个路径是否可执行（不做 PATH 搜索）。 */
export function existsExecutable(path) {
    return existsSync(path) && isExecutableFile(path);
}
