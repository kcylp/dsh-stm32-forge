/**
 * 编译诊断的结构化与归类。
 *
 * 上游只把 `file:line:col` 的字符串丢给模型。问题在于：模型看到 40 条错误时，
 * 真正有用的是「这 40 条里有 37 条都是同一个缺头文件」——一条归类能省掉整轮往返。
 * 这里做的事：把 gcc / armcc(Keil) 两种格式归一化成同一结构，按**病根**归类，
 * 每类给一句下一步动作。
 *
 * 归类是启发式的，所以：
 *  - 永远保留 `raw`（原文），归类只是索引，不是判决；
 *  - 认不出就归 `error-other` / `warning-other`，绝不硬猜成某个具体类；
 *  - 归类函数的单测用真实编译器输出（gcc 与 Keil 各一套）。
 */

export type DiagSeverity = "error" | "warning" | "note";

export type DiagCategory =
  | "missing-header"
  | "undefined-symbol"
  | "type-error"
  | "syntax"
  | "region-overflow"
  | "warning-other"
  | "error-other";

export interface Diagnostic {
  file: string;
  line: number;
  column: number;
  severity: DiagSeverity;
  /** 编译器编号（gcc 一般没有，Keil 有 `#20` / `L6218E`）。 */
  code: string;
  category: DiagCategory;
  message: string;
  /** 下一步动作（一句中文）。 */
  hint: string;
  raw: string;
}

const HINTS: Record<DiagCategory, string> = {
  "missing-header": "缺头文件：先确认 IncludePath 里有这个目录（CMake 看 target_include_directories，Keil 看 C/C++ → Include Paths），再确认驱动源文件是否已加入构建",
  "undefined-symbol": "链接期缺符号：多半是某个 .c 没参与编译（CMake 看 add_executable 的源列表 / STM32_Drivers_Src，Keil 看工程里是否 Add 了该文件），或外设句柄没定义",
  "type-error": "类型/签名不匹配：对照头文件里的原型改调用，别强转掩盖——强转会让下一条错误更难查",
  syntax: "语法错误：先看报错行**前一行**是否漏了分号/括号；宏展开后的错误常常指向别处",
  "region-overflow": "容量超了：Flash/RAM 装不下。先看「谁最占」（stm32_symbols summary），再考虑裁剪、改优化等级、或换容量更大的型号",
  "warning-other": "警告可以攒着，但 `-Werror` 的项目里它就是要命的：先按原始信息逐条看，别只看归类",
  "error-other": "未归类的错误：按原文逐条处理（归类只是索引，不是判决）",
};

const RULES: { category: DiagCategory; test: RegExp }[] = [
  { category: "missing-header", test: /No such file or directory|cannot open source file|C1083|fatal error:.*\.h/iu },
  { category: "undefined-symbol", test: /undefined reference to|undefined symbol|L6218E|L6915E|unresolved external/iu },
  { category: "region-overflow", test: /region .* overflowed|will not fit|L6406E|L6407E|section .* overflow|\.text will not fit/iu },
  { category: "type-error", test: /conflicting types|expected .* before|incompatible|invalid conversion|invalid operands|C2440|#167-D|#147-D/iu },
  { category: "syntax", test: /syntax error|expected ['";)]|stray|C2059|#65|#18/iu },
];

export function categorize(message: string, severity: DiagSeverity): DiagCategory {
  for (const rule of RULES) {
    if (rule.test.test(message)) return rule.category;
  }
  return severity === "warning" ? "warning-other" : "error-other";
}

function make(partial: Omit<Diagnostic, "category" | "hint">): Diagnostic {
  const category = categorize(`${partial.message} ${partial.raw}`, partial.severity);
  return { ...partial, category, hint: HINTS[category] };
}

/**
 * gcc / clang 的输出：
 *   ../Core/Src/main.c:67:5: error: 'htim2' undeclared (first use in this function)
 *   ../Core/Src/main.c:70:9: warning: unused variable 'x' [-Wunused-variable]
 *   /usr/bin/ld: build/main.o: in function `main': main.c:(.text+0x1c): undefined reference to `HAL_Init'
 *   collect2: error: ld returned 1 exit status
 */
export function parseGccDiagnostics(text: string): Diagnostic[] {
  const out: Diagnostic[] = [];
  for (const raw of String(text ?? "").split(/\r?\n/u)) {
    const line = raw.replace(/\s+$/u, "");
    if (line.trim() === "") continue;
    const located = /^(.*?):(\d+):(?:(\d+):)?\s*(fatal error|error|warning|note):\s*(.*)$/u.exec(line);
    if (located !== null) {
      const severityText = located[4] ?? "error";
      const severity: DiagSeverity = severityText === "warning" ? "warning" : severityText === "note" ? "note" : "error";
      const message = (located[5] ?? "").trim();
      out.push(
        make({
          file: (located[1] ?? "").replace(/\\/gu, "/"),
          line: Number(located[2] ?? "0"),
          column: located[3] === undefined ? 0 : Number(located[3]),
          severity,
          code: /\[(-W[\w=-]+)\]/u.exec(message)?.[1] ?? "",
          message,
          raw: line.trim(),
        }),
      );
      continue;
    }
    // 链接错误：没有 file:line:col 的位置信息，但仍然必须进结构化列表。
    if (/undefined reference to|ld returned \d+ exit status|collect2:/u.test(line)) {
      out.push(
        make({
          file: "",
          line: 0,
          column: 0,
          severity: /warning/u.test(line) ? "warning" : "error",
          code: "",
          message: line.trim(),
          raw: line.trim(),
        }),
      );
    }
  }
  return out;
}

/** 把 Keil（engine/keil.ts）的诊断映射成同一结构——两套编译器不能有两套说法。 */
export function fromKeilDiagnostics(
  items: readonly { file: string; line: number; column: number; severity: "error" | "warning"; code: string; message: string; raw: string }[],
): Diagnostic[] {
  return items.map((item) =>
    make({
      file: item.file,
      line: item.line,
      column: item.column,
      severity: item.severity,
      code: item.code,
      message: item.message,
      raw: item.raw,
    }),
  );
}

export interface DiagSummary {
  errors: number;
  warnings: number;
  byCategory: { category: DiagCategory; count: number; hint: string }[];
  /** 归类的第一句话：给 notes 用（"缺头文件 ×37，优先修这一类"）。 */
  headline: string;
}

export function summarizeDiagnostics(items: readonly Diagnostic[]): DiagSummary {
  const counts = new Map<DiagCategory, number>();
  let errors = 0;
  let warnings = 0;
  for (const item of items) {
    if (item.severity === "error") errors += 1;
    else if (item.severity === "warning") warnings += 1;
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }
  const byCategory = [...counts.entries()]
    .map(([category, count]) => ({ category, count, hint: HINTS[category] }))
    .sort((a, b) => b.count - a.count);
  const top = byCategory[0];
  const headline =
    top === undefined
      ? "没有可归类的诊断"
      : errors === 0
        ? `只有 ${String(warnings)} 条警告，最多的一类是 ${top.category}（${String(top.count)} 条）`
        : `共 ${String(errors)} 个错误、${String(warnings)} 条警告；**优先修 ${top.category}**（${String(top.count)} 条）：${top.hint}`;
  return { errors, warnings, byCategory, headline };
}
