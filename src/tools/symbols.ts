/**
 * L3：stm32_symbols —— 把地址翻成函数名、把体积算出来、把"谁吃掉了 Flash"排出来。
 *
 * 为什么单独一个工具：模型拿到 `#0 0x08000c4c in ??` 时是没法判断"卡在哪"的；
 * 同理「烧进去 4.3 KB」这种话必须能落到具体符号上，否则优化就是瞎猜。
 *
 * 数据来源按优先级：工程里的 .map（Keil armlink / GNU ld）→ .elf/.axf 的符号表。
 * 不依赖工具链（不需要 arm-none-eabi-nm），所以在没有装编译器的机器上也能用。
 */

import { debugSessions } from "../engine/debug-session.js";
import {
  describeSymbolSource,
  findSymbols,
  largestSymbols,
  loadSymbolFile,
  loadSymbols,
  lookupAddress,
  sortedSymbols,
} from "../engine/symbols.js";
import type { SymbolEntry, SymbolLoad } from "../engine/symbols.js";
import type { DshContext, JsonSchema, ToolExec } from "../types.js";
import { resolveFirmwareDir } from "./project-dir.js";

export const SYMBOLS_TOOL = "stm32_symbols";

export type SymbolsAction = "summary" | "list" | "lookup";

const symbolSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string" },
    address: { type: "string", description: "十六进制地址，例如 0x08000c4c。" },
    size: { type: "number", description: "符号大小（字节）；map/nm 里没有时为 0。" },
    kind: { type: "string", description: "FUNC / OBJECT / OTHER / unknown。" },
    section: { type: "string" },
    object: { type: "string", description: "归属目标文件（map 里有；ELF 里为空）。" },
  },
  required: ["name", "address", "size", "kind", "section", "object"],
};

const sizeSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    flash: { type: "number", description: "占用 Flash 的字节数（按 section flags 估算）。" },
    ram: { type: "number", description: "占用 RAM 的字节数（含 .bss）。" },
  },
  required: ["flash", "ram"],
};

const outputSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    ok: { type: "boolean" },
    action: { type: "string" },
    file: { type: "string", description: "符号表来自哪个文件。" },
    format: { type: "string", description: "elf / keil-map / gnu-map。" },
    note: { type: "string" },
    image: sizeSchema,
    total: { type: "number", description: "符号表里的符号总数。" },
    symbols: { type: "array", items: symbolSchema },
  },
  required: ["ok", "action", "file", "format", "note", "image", "total", "symbols"],
};

export interface SymbolsReport {
  ok: boolean;
  action: SymbolsAction;
  file: string;
  format: string;
  note: string;
  image: { flash: number; ram: number } | null;
  total: number;
  symbols: Array<{
    name: string;
    address: string;
    size: number;
    kind: string;
    section: string;
    object: string;
  }>;
}

function toEntry(symbol: SymbolEntry): SymbolsReport["symbols"][number] {
  return {
    name: symbol.name,
    address: `0x${symbol.address.toString(16)}`,
    size: symbol.size,
    kind: symbol.kind,
    section: symbol.section,
    object: symbol.object,
  };
}

function hex(value: number): string {
  return `0x${value.toString(16)}`;
}

/** 纯函数：给定符号来源与请求，产出报告（单测直接测这个）。 */
export function buildSymbolsReport(
  load: SymbolLoad,
  request: { action: SymbolsAction; query?: string; address?: number; limit?: number },
): SymbolsReport {
  const limit = request.limit ?? 20;
  let symbols: SymbolEntry[] = [];
  let note = describeSymbolSource(load);
  if (request.action === "list") {
    symbols = findSymbols(load.symbols, request.query ?? "", limit);
    if (symbols.length === 0) note += `；没有匹配 "${request.query ?? ""}" 的符号`;
  } else if (request.action === "lookup") {
    const target = request.address ?? 0;
    const hit = lookupAddress(load.symbols, target);
    if (hit === null) {
      note += `；${hex(target)} 不在任何已知符号范围内`;
    } else {
      symbols = [hit.symbol];
      note += `；${hex(target)} = ${hit.symbol.name}+${hex(hit.offset)}`;
    }
  } else {
    symbols = largestSymbols(sortedSymbols(load.symbols), limit);
    note += load.image === null ? "" : `；Flash≈${String(load.image.flash)} B / RAM≈${String(load.image.ram)} B（按 section flags 估算）`;
  }
  return {
    ok: true,
    action: request.action,
    file: load.file,
    format: load.source,
    note,
    image: load.image,
    total: load.symbols.length,
    symbols: symbols.map(toEntry),
  };
}

export function registerSymbols(ctx: DshContext): void {
  ctx.tools.register({
    name: SYMBOLS_TOOL,
    description:
      "解析工程里的符号表（.map 优先，其次 .elf/.axf）：summary=体积与最大的符号、list=按名字查、lookup=按地址反查函数。不需要装 arm-none-eabi-nm；地址用 0x 开头。栈回溯里的 `0x08000c4c in ??` 就用 lookup 翻译。",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        projectDir: { type: "string", description: "工程目录；缺省用当前会话工作目录。" },
        file: { type: "string", description: "直接指定 .map/.elf/.axf；给了就不再搜索工程目录。" },
        action: { type: "string", enum: ["summary", "list", "lookup"], description: "默认 summary。" },
        query: { type: "string", description: "action=list 时的符号名（先精确匹配，再子串）。" },
        address: { type: "string", description: "action=lookup 时的地址，例如 0x08000c4c。" },
        limit: { type: "string", description: "最多返回多少个符号（默认 20，最大 200）。" },
      },
    },
    output: {
      schema: outputSchema,
      render: (_args, value) => {
        const report = value as SymbolsReport;
        const lines: string[] = [report.note];
        if (report.image !== null) {
          lines.push(`镜像：Flash ${hex(report.image.flash)}（${String(report.image.flash)} B）/ RAM ${hex(report.image.ram)}（${String(report.image.ram)} B）`);
        }
        if (report.symbols.length === 0) {
          lines.push("（没有可展示的符号）");
        } else {
          lines.push("");
          lines.push("  地址         大小    类型      名字");
          for (const symbol of report.symbols) {
            lines.push(
              `  ${symbol.address.padEnd(12)} ${String(symbol.size).padStart(6)}  ${symbol.kind.padEnd(8)}  ${symbol.name}`,
            );
          }
        }
        return [{ type: "text", text: lines.join("\n") }];
      },
    },
    timeoutMs: 30_000,
    isConcurrencySafe: () => true,
    async execute(args: Record<string, unknown>, exec: ToolExec): Promise<SymbolsReport> {
      const action = typeof args["action"] === "string" ? (args["action"] as SymbolsAction) : "summary";
      const limitRaw = typeof args["limit"] === "string" ? Number(args["limit"]) : 20;
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.trunc(limitRaw)), 200) : 20;
      const explicit = typeof args["file"] === "string" && args["file"] !== "" ? args["file"] : null;
      const requested = typeof args["projectDir"] === "string" && args["projectDir"] !== "" ? args["projectDir"] : undefined;
      const resolution = await resolveFirmwareDir(ctx, requested, exec);
      const projectDir = resolution.projectDir;

      const load = explicit === null ? loadSymbols(projectDir) : loadSymbolFile(explicit);
      if (load === null) {
        return {
          ok: false,
          action,
          file: explicit ?? "",
          format: "",
          note:
            (explicit === null ? `在 ${projectDir} 里没找到 .map / .elf / .axf` : `读不出 ${explicit}`) +
            "；先跑一次 stm32_build，或直接用 file 指定符号文件",
          image: null,
          total: 0,
          symbols: [],
        };
      }
      let address: number | undefined;
      const addressText = typeof args["address"] === "string" ? args["address"].trim() : "";
      if (addressText !== "") {
        const parsed = Number.parseInt(addressText.replace(/^0x/iu, ""), 16);
        if (!Number.isFinite(parsed)) {
          return {
            ok: false,
            action,
            file: load.file,
            format: load.source,
            note: `address 不是合法十六进制：${addressText}`,
            image: load.image,
            total: load.symbols.length,
            symbols: [],
          };
        }
        address = parsed;
      }
      // 有会话时顺手把当前 PC 也翻出来：排查"卡在哪"时这一步几乎必然要问。
      return buildSymbolsReport(load, {
        action,
        limit,
        ...(typeof args["query"] === "string" ? { query: args["query"] } : {}),
        ...(address === undefined ? {} : { address }),
      });
    },
  });
}
