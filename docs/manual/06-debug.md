# 8 调试：断点、内存、反汇编、栈、符号

调试这部分最容易"以为自己会了"：很多人只会按 F5 停在 main，然后继续按 F5 看现象。本章教你的是**用寄存器与内存回答问题**——"它现在停在哪、这个变量是多少、这块内存被谁写了"。

## 8.1 先理解"探针所有权"

同一时刻，**只有一个程序能占用探针**。这是硬件限制，不是软件限制。所以本工具把调试分成两种模式：

| 模式 | 工具 | 生命周期 | 适用场景 |
|---|---|---|---|
| 抓一次现场 | `stm32_debug_run` | 停在 `main` → 抓寄存器/栈/局部变量 → 复位运行 → **释放探针** | 90% 的情况 |
| 连续调试 | `stm32_debug_session` + `stm32_debug_eval` | 显式开启，空闲 90 s 或总时长 10 min 后自动关；`turn/end` 也会关 | 要反复看变量、单步、改断点 |

**为什么默认抓一次就走**：探针被长期占用时，你想在 VS Code 里按 F5 就会失败，而失败信息通常是"连不上目标"，很难联想到"是别的程序占着"。

### 8.1.1 释放探针的三个时机

1. `stm32_flash` 烧完 → 自动 `reset run` + detach；
2. `stm32_debug_run` 抓完 → 自动复位运行 + detach；
3. `stm32_debug_session` 空闲到期 / 总时长到期 / `turn/end` / 显式 `stm32_debug_stop`。

要在 VS Code 里调试之前，先调一次 `stm32_debug_stop`（或在对话里说"释放探针"）。

## 8.2 抓一次现场：`stm32_debug_run`

```jsonc
{ "projectDir": "D:\\work\\blink", "breakAt": "main" }
```

| 参数 | 说明 |
|---|---|
| `breakAt` | 断点位置，默认 `main`；`none` = 只连上读现状不停 |
| `breakpoints` | 额外断点/观察点：`"HAL_Delay"`、`"watch:g_count"`；和 `breakAt` 一起受预算约束 |
| `preCommands` | 停在断点后、continue 之前要执行的 gdb 命令 |
| `elfPath` / `buildDir` | 缺省自动找 |

**返回**：寄存器、调用栈、局部变量、以及"停在哪一行"（例如 `main () at ../Core/Src/main.c:67`）。

### 8.2.1 典型用法：为什么它卡住了

1. 现象：烧完没反应；
2. `stm32_debug_run`；
3. 看栈：如果停在 `HardFault_Handler`，说明进了硬件异常（常见原因：空指针、栈溢出、时钟配置与硬件不符）；
4. 如果停在 `HAL_Init` 里，说明时钟/晶振配置对不上你的板子。

## 8.3 连续调试：会话 + eval

### 8.3.1 开会话

```jsonc
{ "projectDir": "D:\\work\\blink", "reset": "halt", "idleTtlMs": 180000 }
```

| 参数 | 说明 |
|---|---|
| `reset` | `none`（不动）/ `halt`（复位并停住）/ `run`（复位并运行） |
| `idleTtlMs` | 空闲多久自动关，默认 90 s |
| `hardTtlMs` | 总时长上限，默认 10 min |
| `breakpoints` | 本次打算用的断点（起会话前先校验预算，超限不占探针） |

### 8.3.2 执行 gdb 命令

```jsonc
{ "expression": "g_tick_1k" }
{ "commands": ["info registers pc sp", "bt", "p *huart1"] }
{ "commands": ["next"], "keepHalted": true }
```

- `keepHalted:true` = 命令结束后**不要** resume（默认会 resume，保持"看一眼就走"）；
- `continue` / `next` / `step` / `si` / `ni` 走 MI 的 `-exec-*`，会等 `*stopped` 报告停在哪（3 秒窗口）；
- 目标在跑时，下一条命令会先 `-exec-interrupt` 停下。

### 8.3.3 关会话

```jsonc
{ "projectDir": "D:\\work\\blink" }
```

（调用 `stm32_debug_stop`，无参数）

## 8.4 断点：`stm32_breakpoint`

### 8.4.1 四个动作

```jsonc
{ "action": "list" }
{ "action": "add", "location": "main.c:67" }
{ "action": "add", "location": "HAL_Delay", "temporary": true }
{ "action": "remove", "id": "2" }
{ "action": "clear" }
```

### 8.4.2 返回

结构化断点表：编号、类型（`breakpoint` / `hw watchpoint`）、是否使能、命中次数、位置（`main.c:67`）。

### 8.4.3 硬件断点预算（必须知道）

| 芯片 | 硬件断点 | 数据观察点 |
|---|---|---|
| Cortex-M3（F1） | 6 | 4 |
| 多数 Cortex-M4/M7 | 6–8 | 4 |

**超限时工具会在设置之前拒绝**，并告诉你 used/limit 和该删哪个——而不是让 gdb 在目标旁边报 `Cannot insert breakpoint`（那条错误极难定位）。

`stm32_breakpoint` 的返回里始终带当前预算：

```
3 个断点（硬件预算：断点 2/6，观察点 0/4）
```

## 8.5 读内存：`stm32_memory`

```jsonc
{ "address": "0x20000000", "count": "16", "width": "w", "format": "x" }
```

| 参数 | 说明 |
|---|---|
| `address` | 必填，`0x` 开头 |
| `count` | 单元个数，默认 16，最大 256 |
| `width` | `b`/`h`/`w`/`g`（字节/半字/字/双字），默认 `b` |
| `format` | `x`/`d`/`u`/`t`（十六进制/十进制/无符号/二进制） |

返回：每行「地址 + 字节 + ASCII」。`x/4xw` 会按小端拆成字节给你看，不需要自己换算。

### 8.5.1 典型用法

| 想知道 | 怎么读 |
|---|---|
| 缓冲区内容 | `{"address":"0x20000040","count":"32","width":"b"}` |
| 某个 32 位变量的原始值 | `{"address":"0x20000000","count":"1","width":"w","format":"x"}` |
| 栈顶附近有没有被写坏 | `{"address":"0x20004ff0","count":"16","width":"w"}`（先 `info registers sp` 拿 SP） |

## 8.6 反汇编：`stm32_disasm`

```jsonc
{ "symbol": "main" }
{ "start": "0x08000c4c", "end": "0x08000c60" }
{ "count": "10" }
```

返回每行：地址、指令、所属符号（`main+0x4`）、源码行（有调试信息时）。

`=>` 标记的当前指令会被保留在解析结果里。

### 8.6.1 典型用法：编译器把代码优化掉了？

1. `stm32_disasm {symbol:"main"}`；
2. 找不到你写的调用 → 可能被优化掉（`-O2` 下空循环、无用变量会被删）；
3. 处理：改 `volatile`、降优化等级、或用 `__attribute__((used))`。

## 8.7 调用栈：`stm32_stack`

```jsonc
{ "full": true, "limit": "32" }
```

返回帧：帧号、函数、参数、源码位置，**裸地址自动符号化成 `main+0x1c`**。

### 8.7.1 怎么读

| 现象 | 含义 |
|---|---|
| `#0 HardFault_Handler` | 进了硬件异常，往上找 `#1` 就是闯祸的函数 |
| `#0 ?? ()` 只有地址 | 该地址没有符号（汇编写的、被裁剪的库），用 `stm32_symbols lookup` 反查 |
| 栈深超过 `configMINIMAL_STACK_SIZE` 附近 | 栈溢出风险 |

## 8.8 符号：`stm32_symbols`

| 动作 | 用途 | 例子 |
|---|---|---|
| `summary` | 体积 + 最大的符号排行 | `{"action":"summary","limit":"30"}` |
| `list` | 按名字查（先精确、再子串） | `{"action":"list","query":"HAL_UART"}` |
| `lookup` | 地址 → `函数+偏移` | `{"action":"lookup","address":"0x08000c4c"}` |

支持 `.map`（Keil armlink / GNU ld）与 `.elf/.axf` 的符号表，**不需要装 `arm-none-eabi-nm`**。

### 8.8.1 体积估算规则（值得知道）

| section 类型 | 算 Flash | 算 RAM |
|---|---|---|
| `.text` / `.rodata` / `.isr_vector` | ✅ | ❌ |
| `.data` | ✅（LMA 在 Flash） | ✅（运行时要拷贝到 RAM） |
| `.bss` | ❌（文件里不占空间） | ✅ |

所以 `.data` 会被**双算**——这是嵌入式里正确的算法，不是 bug。

## 8.9 观察点：`stm32_watch`

```jsonc
{ "action": "add", "expressions": ["g_tick_1k", "g_adc_dma[0]"], "kind": "value" }
{ "action": "sample" }
```

| `kind` | 含义 |
|---|---|
| `value`（默认） | 每次 `sample` 求值，并给与上次的差值 |
| `write` | 装成硬件观察点：谁写它就停 |
| `read` | 谁读它就停 |
| `access` | 读写都停 |

**观察点与断点共用硬件比较器**（F1：4 个观察点）。超限会在装上之前拒绝。

### 8.9.1 典型用法：变量被谁改了

```jsonc
{ "action": "add", "expressions": ["g_state"], "kind": "write" }
```

然后让目标跑起来（`stm32_debug_eval {"commands":["continue"]}`），命中时会停在写入的那条指令上，再用 `stm32_stack` 看是谁。

## 8.10 一个完整的排查剧本（从"没反应"到"定位那行"）

```
① stm32_doctor                      探针、端口、产物是否就位
② stm32_regs_read GPIOC.ODR         确认芯片在不在跑（ODR 有翻转 = 在跑）
③ stm32_debug_run                   停在 main，看栈与局部变量
④ stm32_breakpoint add main.c:88    怀疑点下断点
⑤ stm32_debug_eval continue         跑过去
⑥ stm32_stack / stm32_memory        看帧与变量
⑦ stm32_disasm symbol:<函数>        看是否被优化掉
⑧ stm32_debug_stop                  收尾，交还探针
```

## 8.11 本章验收

| 判据 | 通过标准 |
|---|---|
| 会开会话 | 知道默认"抓一次就走"，知道三种释放时机 |
| 会下断点 | 知道预算上限，遇到超限知道删哪个 |
| 会看内存 | 能指定宽度/格式读出缓冲区 |
| 会读栈 | 能把 `#0` 的地址翻成函数名 |
| 会收尾 | 每次调试结束都释放探针 |
