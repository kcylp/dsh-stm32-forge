/**
 * SEGGER J-Link 后端（烧录用 Commander，调试用 GDB Server）。
 *
 * 为什么需要它：ST-Link 只是探针里的一种。J-Link 在教育板、量产工装、以及「板子自带
 * J-Link OB」的场景里非常常见，而 OpenOCD 对它的支持依赖驱动版本。这里走 SEGGER 自己的
 * 命令行，把「连接 → 复位 → 下载 → 复位 → 运行 → 退出」写成一份可复现的脚本，
 * 失败时给的是分类后的原因，不是一大坨日志。
 *
 * 硬规则：
 *  - 找不到 J-Link 软件就报「未安装 + 怎么装」，不抛异常；
 *  - 只写临时脚本到工程目录，不改工程文件；
 *  - 判定以 SEGGER 自己的输出为准（`O.K.` / `Downloading flash`），不靠退出码。
 *
 * 来源：Lylgj/dsh-stm32-toolkit 的 jlink.js（MIT，Copyright (c) 2026 Lylgj），
 * 重写为 TypeScript 并补上脚本/输出两侧的纯函数，便于离线回归。
 */
import { existsSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runCapture } from "./subprocess-runner.js";
/** 找 SEGGER 软件：环境变量 > 常见安装位置。 */
export function findJlink(binDirs = []) {
    const exe = process.platform === "win32" ? ".exe" : "";
    const candidates = (name) => {
        const list = [];
        for (const dir of binDirs)
            list.push(join(dir, `${name}${exe}`));
        for (const root of ["C:", "D:", "E:", "F:"]) {
            list.push(`${root}/Program Files/SEGGER/JLink/JLink${exe}`);
            list.push(`${root}/Program Files (x86)/SEGGER/JLink/JLink${exe}`);
            list.push(`${root}/Program Files/SEGGER/JLink_V794/JLink${exe}`);
        }
        return list;
    };
    const pick = (name, envKeys) => {
        for (const key of envKeys) {
            const value = process.env[key];
            if (typeof value === "string" && value !== "") {
                const direct = value.endsWith(exe) ? value : join(value, `${name}${exe}`);
                try {
                    if (existsSync(direct) && statSync(direct).isFile())
                        return direct;
                }
                catch {
                    /* 继续 */
                }
            }
        }
        for (const candidate of candidates(name)) {
            try {
                if (existsSync(candidate) && statSync(candidate).isFile())
                    return candidate;
            }
            catch {
                /* 继续 */
            }
        }
        return null;
    };
    return {
        commander: pick("JLink", ["JLINK_PATH", "JLINK_HOME", "SEGGER_JLINK_PATH"]),
        gdbserver: pick("JLinkGDBServerCL", ["JLINK_GDB_SERVER", "JLINK_HOME", "SEGGER_JLINK_PATH"]),
    };
}
/**
 * Commander 脚本。SEGGER 的命令行是"一行一条命令"，所以这份脚本本身就是可读的复现步骤：
 *   si SWD / speed 4000 / connect / r / h / loadfile "x.elf" / r / g / qc
 * `qc` 是"退出且不等待回车"——没有它，自动化会被卡在交互提示上。
 */
export function buildCommanderScript(options) {
    const speed = options.speed ?? 4000;
    const iface = options.iface ?? "SWD";
    const native = options.file.replace(/\\/gu, "/");
    const lines = [
        `device ${options.device}`,
        `si ${iface}`,
        `speed ${String(speed)}`,
        "connect",
        "r",
        "h",
        `loadfile "${native}"`,
        "r",
        ...(options.run === false ? [] : ["g"]),
        "qc",
    ];
    return `${lines.join("\n")}\n`;
}
/** 解析 Commander 的输出。判定只认 SEGGER 自己的措辞。 */
export function parseCommanderOutput(text) {
    const lines = String(text ?? "").split(/\r?\n/u);
    const errors = [];
    let programmed = false;
    let verified = false;
    let device = "";
    let okLines = 0;
    for (const raw of lines) {
        const line = raw.trim();
        if (line === "")
            continue;
        if (/^(O\.K\.|Script processing completed)/u.test(line))
            okLines += 1;
        if (/Downloading (?:file|flash)/iu.test(line))
            programmed = true;
        if (/(Download|Verifying|Verify)\b.*O\.K\./iu.test(line))
            verified = true;
        if (/Cortex-M\d+ identified/iu.test(line) && device === "")
            device = line;
        if (/(Cannot connect|Could not connect|Failed to connect|No emulator|Unknown device|ERROR:|Error:|Failed to (?:open|load|erase|program))/u.test(line)) {
            errors.push(line);
        }
    }
    const ok = errors.length === 0 && (programmed || verified || okLines >= 2);
    return {
        ok,
        programmed,
        verified,
        device,
        errors,
        logTail: lines.slice(-25).join("\n"),
    };
}
export async function runJlinkFlash(subprocess, request) {
    const startedAt = Date.now();
    const tools = findJlink(request.binDirs ?? []);
    const base = {
        ok: false,
        unavailable: false,
        command: "",
        args: [],
        scriptPath: "",
        durationMs: 0,
        exitCode: null,
        programmed: false,
        verified: false,
        errors: [],
        logTail: "",
        message: "",
        notes: [],
    };
    if (tools.commander === null) {
        return {
            ...base,
            unavailable: true,
            durationMs: Date.now() - startedAt,
            message: "没找到 J-Link 命令行（JLink.exe）。装了 SEGGER J-Link 软件的话，把安装目录写进 JLINK_HOME，或改用 backend:\"openocd\"。",
            notes: ["搜索过：JLINK_HOME / JLINK_PATH / <盘>:/Program Files/SEGGER/JLink"],
        };
    }
    const scriptPath = join(request.projectDir, "Objects", "forge-jlink.jlink");
    const script = buildCommanderScript({
        device: request.device,
        file: request.file,
        ...(request.speed === undefined ? {} : { speed: request.speed }),
        ...(request.iface === undefined ? {} : { iface: request.iface }),
        ...(request.run === undefined ? {} : { run: request.run }),
    });
    try {
        writeFileSync(scriptPath, script, "utf8");
    }
    catch (error) {
        return {
            ...base,
            durationMs: Date.now() - startedAt,
            message: `写不了 Commander 脚本：${error instanceof Error ? error.message : String(error)}（Objects 目录要先存在，通常构建过就有）`,
        };
    }
    const args = ["-device", request.device, "-if", request.iface ?? "SWD", "-speed", String(request.speed ?? 4000), "-autoconnect", "1", "-CommanderScript", scriptPath];
    const outcome = await runCapture(subprocess, {
        argv: [tools.commander, ...args],
        cwd: request.projectDir,
        timeoutMs: request.timeoutMs ?? 180_000,
        maxBytes: 512 * 1024,
        awaitQuiescence: true,
        ...(request.signal === undefined ? {} : { signal: request.signal }),
    });
    const text = `${outcome.stdout}\n${outcome.stderr}`;
    const verdict = parseCommanderOutput(text);
    const notes = [];
    if (outcome.spawnError !== null)
        notes.push(`启动 J-Link 失败：${outcome.spawnError}`);
    if (outcome.timedOut)
        notes.push("J-Link 超时被终止");
    if (verdict.device !== "")
        notes.push(verdict.device);
    return {
        ok: verdict.ok,
        unavailable: false,
        command: tools.commander,
        args,
        scriptPath,
        durationMs: Date.now() - startedAt,
        exitCode: outcome.exitCode,
        programmed: verdict.programmed,
        verified: verdict.verified,
        errors: verdict.errors.length > 0 ? verdict.errors : outcome.spawnError === null ? [] : [outcome.spawnError],
        logTail: verdict.logTail,
        message: verdict.ok ? "J-Link 烧录成功" : "J-Link 烧录失败",
        notes,
    };
}
