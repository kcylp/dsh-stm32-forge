/**
 * Keil MDK 工程文件（`.uvprojx`）的只读解析。
 *
 * 只做「读懂」这一件事：芯片、内存区、编译器版本、头文件路径、宏、源文件清单、
 * 输出产物名、调试器类型。**不执行任何东西**——构建在 engine/keil.ts 里。
 *
 * 为什么值得单独解析：Keil 工程是无数国内 STM32 项目的真实形态，而这套信息
 * （尤其 IROM/IRAM 起点与大小、以及 scatter 文件里的重定位）决定了镜像能不能跑。
 * `<Cpu>` 行只描述芯片的物理内存图，**带 IAP bootloader 的工程真正生效的是 .sct**：
 * 忽略它就会把镜像链到错误基址，表现出来就是「烧进去不启动」。
 *
 * 来源：Lylgj/dsh-stm32-toolkit 的 uvprojx.js（MIT，Copyright (c) 2026 Lylgj），
 * 重写为 TypeScript 并去掉其中的 XML 工具依赖（这里只需要取值，不需要完整 DOM）。
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
/** `IROM(0x08000000,0x100000) IRAM(0x20000000,0x20000) CPUTYPE("Cortex-M4") FPU2 CLOCK(12000000) ELITTLE` */
export function parseCpuLine(text) {
    const raw = String(text ?? "");
    const regions = [];
    const re = /([A-Za-z0-9_]+)\s*\(\s*0x([0-9a-fA-F]+)\s*,\s*0x([0-9a-fA-F]+)\s*\)/gu;
    let match = re.exec(raw);
    while (match !== null) {
        const name = (match[1] ?? "").toUpperCase();
        if (/^(I?ROM|I?RAM|OCR_RVCT\d+)/u.test(name)) {
            regions.push({
                name,
                kind: name.includes("ROM") ? "rom" : "ram",
                start: Number.parseInt(match[2] ?? "0", 16),
                size: Number.parseInt(match[3] ?? "0", 16),
            });
        }
        match = re.exec(raw);
    }
    const core = /CPUTYPE\("?([^)"\s]+)"?\)/u.exec(raw)?.[1] ?? "";
    const fpu = /FPU(\d)/u.exec(raw)?.[1] ?? "";
    const clock = /CLOCK\((\d+)\)/u.exec(raw)?.[1] ?? "";
    const endian = /\bEBIG\b/u.test(raw) ? "big" : /\bELITTLE\b/u.test(raw) ? "little" : "";
    return { raw, core, fpu, clockMHz: clock === "" ? "" : String(Number(clock) / 1_000_000), endian, regions };
}
/** scatter 文件：`LR_IROM1 0x08010000 0x00100000 { ... }` —— IAP 工程的真实基址在这里。 */
export function parseScatterFile(text) {
    const regions = [];
    for (const line of String(text ?? "").split(/\r?\n/u)) {
        const code = line.replace(/;.*$/u, "");
        const match = /^\s*([A-Za-z_]\w*)\s+(0x[0-9A-Fa-f]+)\s+(0x[0-9A-Fa-f]+)/u.exec(code);
        if (match === null)
            continue;
        const name = (match[1] ?? "").toUpperCase();
        const start = Number.parseInt(match[2] ?? "0", 16);
        const size = Number.parseInt(match[3] ?? "0", 16);
        if (size === 0)
            continue;
        if (/IROM/u.test(name))
            regions.push({ name, kind: "rom", start, size });
        else if (/IRAM|XRAM/u.test(name))
            regions.push({ name, kind: "ram", start, size });
    }
    return regions;
}
/** 取第一个 `<tag>…</tag>` 的文本（uvprojx 里这些字段都是单层）。 */
function firstTag(block, tag) {
    const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "u").exec(block);
    return match === null ? "" : decodeXml(match[1] ?? "").trim();
}
function allTags(block, tag) {
    const out = [];
    const re = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "gu");
    let match = re.exec(block);
    while (match !== null) {
        out.push(decodeXml(match[1] ?? "").trim());
        match = re.exec(block);
    }
    return out;
}
function decodeXml(text) {
    return text
        .replace(/&lt;/gu, "<")
        .replace(/&gt;/gu, ">")
        .replace(/&quot;/gu, '"')
        .replace(/&apos;/gu, "'")
        .replace(/&amp;/gu, "&");
}
/** Keil 的宏列表用 `,` 分隔（`USE_HAL_DRIVER,STM32F103xB`），也容忍 `;` 与换行。 */
export function splitKeilDefines(text) {
    if (text === "")
        return [];
    return text
        .split(/[;,\r\n]+/u)
        .map((part) => part.trim())
        .filter((part) => part !== "");
}
/** Keil 的路径列表用 `;` 分隔；只有分号能出现，因为 Windows 路径里可能有逗号。 */
export function splitKeilList(text) {
    if (text === "")
        return [];
    return text
        .split(/[;\r\n]+/u)
        .map((part) => part.trim())
        .filter((part) => part !== "");
}
function parseTarget(block) {
    const cpuText = firstTag(block, "Cpu");
    const sources = [];
    const re = /<FilePath>([\s\S]*?)<\/FilePath>/gu;
    let match = re.exec(block);
    while (match !== null) {
        const value = decodeXml(match[1] ?? "").trim();
        if (value !== "")
            sources.push(value.replace(/\\/gu, "/"));
        match = re.exec(block);
    }
    const compilerText = `${firstTag(block, "uAC6")}${firstTag(block, "pCCUsed")}`;
    const compiler = /uAC6>1|ARMCLANG|AC6/u.test(`${firstTag(block, "uAC6")}${firstTag(block, "pCCUsed")}`)
        ? "ARMCLANG"
        : /ARMCC|AC5|506/u.test(compilerText)
            ? "ARMCC"
            : "unknown";
    return {
        name: firstTag(block, "TargetName"),
        device: firstTag(block, "Device"),
        vendor: firstTag(block, "Vendor"),
        outputDir: firstTag(block, "OutputDirectory").replace(/\\/gu, "/"),
        outputName: firstTag(block, "OutputName"),
        createHexFile: firstTag(block, "CreateHexFile") === "1",
        createBinFile: firstTag(block, "CreateBinFile") === "1",
        includePaths: splitKeilList(firstTag(block, "IncludePath")).map((item) => item.replace(/\\/gu, "/")),
        defines: splitKeilDefines(firstTag(block, "Define")),
        sources,
        compiler,
        cpu: cpuText === "" ? null : parseCpuLine(cpuText),
        debugger: firstTag(block, "pMon"),
        scatterFile: firstTag(block, "ScatterFile").replace(/\\/gu, "/"),
    };
}
/** 解析 `.uvprojx` 文本。目标为空时返回 null——那说明这不是一个 Keil 工程。 */
export function parseUvprojx(xml, file = "") {
    const text = String(xml ?? "");
    // <Project> 常带属性（xmlns:xsi），所以不能要求标签后立刻是 `>`。
    if (!/<Project[\s>]/u.test(text))
        return null;
    const blocks = [];
    const re = /<Target>([\s\S]*?)<\/Target>/gu;
    let match = re.exec(text);
    while (match !== null) {
        blocks.push(match[1] ?? "");
        match = re.exec(text);
    }
    const targets = blocks.map(parseTarget).filter((target) => target.name !== "");
    if (targets.length === 0)
        return null;
    const activeTarget = targets[0]?.name ?? "";
    return { file, dir: file === "" ? "" : dirname(resolve(file)), targets, activeTarget };
}
export function readKeilProject(file) {
    try {
        return parseUvprojx(readFileSync(file, "utf8"), file);
    }
    catch {
        return null;
    }
}
/** 在目录里找 `.uvprojx`（深度 4，跳过 .git/node_modules）。 */
export function findUvprojx(dir, maxDepth = 4) {
    let best = null;
    const walk = (root, depth) => {
        if (depth > maxDepth || best !== null)
            return;
        let entries;
        try {
            entries = readdirSync(root, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const entry of entries) {
            if (best !== null)
                return;
            if (entry.isDirectory()) {
                if (/^(\.git|node_modules|Objects|Listings)$/iu.test(entry.name))
                    continue;
                walk(join(root, entry.name), depth + 1);
                continue;
            }
            if (/\.uvprojx$/iu.test(entry.name))
                best = join(root, entry.name);
        }
    };
    walk(dir, 0);
    return best;
}
/** 选中目标：优先完全匹配，其次第一个。 */
export function pickKeilTarget(project, name) {
    if (name !== undefined && name !== "") {
        const hit = project.targets.find((target) => target.name === name);
        if (hit !== undefined)
            return hit;
    }
    return project.targets[0] ?? null;
}
