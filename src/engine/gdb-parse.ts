/**
 * gdb 文本输出的解析器（纯函数，单测直接喂录下来的原文）。
 *
 * 为什么单独一层：把"跑 gdb"和"看懂 gdb"分开。解析器不认识进程、不认识超时，
 * 只认识文本，所以可以用真实录制的输出做回归——这是没有板子时唯一可靠的验证方式。
 *
 * 这些解析器补的是上游的空白：上游只有 `stm32_debug_eval`（把 gdb 原文丢给模型），
 * 模型要自己数 `x/16xb` 的十六进制；这里把内存、反汇编、栈帧、断点表都变成结构体。
 */

export interface HexDumpRow {
  address: string;
  /** 该行读到的字节（十六进制两位，空格分隔）。 */
  bytes: string[];
  /** 同一行的 ASCII 视图（不可打印字符用 . 表示）。 */
  ascii: string;
}

/**
 * `x/16xb 0x20000000` 或 `x/4xg` 的输出：
 *   0x20000000:	0x01	0x02	0x03	0x04
 * 也兼容 `0x20000000 <g_tick>:	0x00000001` 这种带符号名的形式。
 */
export function parseHexDump(text: string): HexDumpRow[] {
  const rows: HexDumpRow[] = [];
  for (const line of text.split(/\r?\n/u)) {
    const match = /^\s*(0x[0-9a-fA-F]+)\s*(?:<[^>]*>)?\s*:\s*(.+)$/u.exec(line);
    if (match === null) continue;
    const address = match[1] ?? "";
    const body = (match[2] ?? "").trim();
    if (body === "") continue;
    const bytes: string[] = [];
    let ascii = "";
    for (const token of body.split(/\s+/u)) {
      if (token === "") continue;
      if (/^0x[0-9a-fA-F]+$/u.test(token)) {
        const value = BigInt(token);
        const width = token.length - 2;
        // gdb 的 x/xw 会打印 0x00000001：按宽度拆成字节，顺序是小端。
        const hex = value.toString(16).padStart(width, "0");
        for (let index = hex.length - 2; index >= 0; index -= 2) {
          const byte = (hex.slice(index, index + 2) || "00").toLowerCase();
          bytes.push(byte);
          // 单字节时 ASCII 视图有意义；更宽的单元（x/xw）只能给点。
          const code = Number.parseInt(byte, 16);
          ascii += width === 2 && code >= 0x20 && code <= 0x7e ? String.fromCharCode(code) : ".";
        }
        continue;
      }
      if (/^[0-9a-fA-F]{2}$/u.test(token)) {
        bytes.push(token.toLowerCase());
        const code = Number.parseInt(token, 16);
        ascii += code >= 0x20 && code <= 0x7e ? String.fromCharCode(code) : ".";
      }
    }
    rows.push({ address, bytes, ascii });
  }
  return rows;
}

export interface DisasmLine {
  address: string;
  /** 指令原文（含操作数）。 */
  instruction: string;
  /** gdb 的  <+4>  偏移标记（有则给出）。 */
  offset: string;
  /** 该行是否带有源码行（`0x0800... <main+4>:\t...` 之后的 `at main.c:67`）。 */
  source: string;
}

/**
 * `disassemble` / `disassemble /r` / `x/10i $pc` 的输出：
 *   Dump of assembler code for function main:
 *      0x08000c4c <+0>:	movs	r0, #1
 *   => 0x08000c50 <+4>:	b.n	0x8000c4c <main>
 *  `=>` 表示当前 PC。
 */
export function parseDisassembly(text: string): DisasmLine[] {
  const lines: DisasmLine[] = [];
  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.replace(/\s+$/u, "");
    if (/^Dump of assembler code/u.test(line.trim()) || /^End of assembler dump/u.test(line.trim())) continue;
    const match = /^\s*(?:=>\s*)?(0x[0-9a-fA-F]+)\s*(?:<([^>]*)>)?\s*:\s*(.+)$/u.exec(line);
    if (match === null) continue;
    const rest = (match[3] ?? "").trim();
    const at = /\s+at\s+(\S+:\d+)$/u.exec(rest);
    lines.push({
      address: match[1] ?? "",
      offset: match[2] ?? "",
      instruction: at === null ? rest : rest.slice(0, at.index).trim(),
      source: at === null ? "" : (at[1] ?? ""),
    });
  }
  return lines;
}

export interface StackFrame {
  /** 帧号（gdb 的 #N）。 */
  index: number;
  address: string;
  /** 函数名（可能是 ??）。 */
  function: string;
  /** 源码位置（main.c:67），没有就是空串。 */
  source: string;
  /** 参数（gdb 默认打印，可能为空）。 */
  arguments: string;
}

/**
 * `bt` / `backtrace` 的输出：
 *   #0  main () at ../Core/Src/main.c:67
 *   #1  0x08000e1c in HAL_Delay (ms=500) at ../Drivers/.../stm32f1xx_hal.c:412
 *   #2  0x08000c4c in ?? ()
 */
export function parseBacktrace(text: string): StackFrame[] {
  const frames: StackFrame[] = [];
  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.trim();
    const match = /^#(\d+)\s+(.*)$/u.exec(line);
    if (match === null) continue;
    const index = Number(match[1] ?? "0");
    let rest = (match[2] ?? "").trim();
    let address = "";
    const addressMatch = /^(0x[0-9a-fA-F]+)\s+in\s+(.*)$/u.exec(rest);
    if (addressMatch !== null) {
      address = addressMatch[1] ?? "";
      rest = (addressMatch[2] ?? "").trim();
    }
    const atMatch = /\s+at\s+(\S+:\d+)$/u.exec(rest);
    const source = atMatch === null ? "" : (atMatch[1] ?? "");
    if (atMatch !== null) rest = rest.slice(0, atMatch.index).trim();
    let functionName = rest;
    let args = "";
    const paren = /^([^(]*?)\s*\((.*)\)$/u.exec(rest);
    if (paren !== null) {
      functionName = (paren[1] ?? "").trim();
      args = (paren[2] ?? "").trim();
    }
    if (rest.startsWith("in ")) functionName = rest.slice(3).trim();
    frames.push({ index, address, function: functionName === "" ? "??" : functionName, source, arguments: args });
  }
  return frames;
}

export interface BreakpointRow {
  number: number;
  /** breakpoint / hw breakpoint / watchpoint / hw watchpoint。 */
  type: string;
  /** 是否使能（gdb 打印中 `y` 前缀表示使能）。 */
  enabled: boolean;
  /** 触发次数（`breakpoint already hit N times`）。 */
  hitCount: number;
  /** 地址 / 表达式 / 位置原文。 */
  detail: string;
  /** `break main` 之后 gdb 打印的解析结果（`at main.c:67`），没有就是空串。 */
  location: string;
}

/**
 * `info breakpoints` 的输出（三行一组，或 `breakpoint already hit` 形态）：
 *   Num     Type           Disp Enb Address    What
 *   1       breakpoint     keep y   0x08000c4c in main at ../Core/Src/main.c:67
 *           breakpoint already hit 3 times
 *   2       hw watchpoint  keep y          g_led_blink_count
 */
export function parseBreakpointList(text: string): BreakpointRow[] {
  const rows: BreakpointRow[] = [];
  let current: BreakpointRow | null = null;
  const flush = (): void => {
    if (current !== null) rows.push(current);
    current = null;
  };
  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.replace(/\s+$/u, "");
    if (/^Num\s+Type/u.test(line.trim())) continue;
    // 续行：`breakpoint already hit 3 times`
    const hit = /breakpoint already hit\s+(\d+)\s+times/u.exec(line);
    if (hit !== null) {
      if (current !== null) current.hitCount = Number(hit[1] ?? "0");
      continue;
    }
    // 主行：`1  breakpoint  keep y  0x08000c4c in main at ../Core/Src/main.c:67`
    const head = /^\s*(\d+)\s+(.+)$/u.exec(line);
    if (head === null) continue;
    flush();
    const rest = (head[2] ?? "").trim();
    const columns = /^(\S+(?:\s+breakpoint|\s+watchpoint)?)\s+(\S+)\s+([yn])\s+(.*)$/u.exec(rest);
    const type = columns === null ? "breakpoint" : (columns[1] ?? "breakpoint").trim();
    const enabled = columns === null ? true : columns[3] === "y";
    const detail = columns === null ? rest : (columns[4] ?? "").trim();
    const at = /\sin\s+\S+\s+at\s+(\S+:\d+)$/u.exec(detail);
    current = {
      number: Number(head[1] ?? "0"),
      type,
      enabled,
      hitCount: 0,
      detail,
      location: at === null ? "" : (at[1] ?? ""),
    };
  }
  flush();
  return rows;
}

/** 把一组地址换算成 `name+0xNN`（栈帧/反汇编里到处都是裸地址）。 */
export function symboliseAddress(
  address: string,
  lookup: (value: number) => { name: string; offset: number } | null,
): string {
  const parsed = Number.parseInt(address.replace(/^0x/iu, ""), 16);
  if (!Number.isFinite(parsed)) return address;
  const hit = lookup(parsed);
  if (hit === null) return address;
  return `${hit.name}+0x${hit.offset.toString(16)}`;
}
