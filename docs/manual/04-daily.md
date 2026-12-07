# 6 日常开发：改代码、编译、烧录、验证

第 5 章把链路跑通了。真实开发里的 90% 时间在重复一件事：**改一点代码 → 编译 → 烧录 → 看现象**。本章把这一圈讲清楚，包括它的边界（什么时候必须重新生成代码）和安全的恢复手段。

## 6.1 一圈的标准动作

```
① stm32_code_patch   只改 USER CODE，块外不动
② stm32_build        编译，拿到 file:line:col 与体积
③ stm32_flash        烧录，烧完自动释放探针
④ stm32_regs_read    回读一次，确认状态真的变了
```

### 6.1.1 什么时候**不需要**重新生成代码

| 你改了什么 | 要不要 `stm32_generate` |
|---|---|
| USER CODE 块里的业务逻辑 | **不要**。重新生成只会浪费时间（首次 2–3 分钟） |
| 新增一个 `.c/.h` 文件（自己写的模块） | 不要，但要在 `cmake/user/CMakeLists.txt` 里登记新源文件 |
| 改了 `.ioc`（引脚、时钟、外设、中断） | **必须**。否则编的还是旧的初始化代码 |
| 换了芯片型号 | 必须先生成，再编译 |

### 6.1.2 一圈的实测耗时

| 步 | 量级 | 说明 |
|---|---|---|
| `stm32_code_patch` | < 1 s | 纯文本改写 + 备份 |
| `stm32_build`（增量） | 2–5 s | 改一个文件通常只重编一个目标 |
| `stm32_flash` | 2–3 s | program + verify + reset |
| `stm32_regs_read` | 0.4–1.3 s | 走 openocd Tcl 快路径 |

也就是说：**改一行代码到看见现象，通常 5–10 秒**。

## 6.2 `stm32_code_patch` 的完整用法

### 6.2.1 参数

| 参数 | 必填 | 说明 |
|---|---|---|
| `projectDir` | 否 | 缺省 = 会话工作目录 |
| `file` | 是 | 相对工程目录，例如 `Core/Src/main.c`；必须是工程内路径 |
| `block` | 是 | USER CODE 标签：`0` `1` `2` `3` `WHILE` `Init` `Private variables` `Private function prototypes` … |
| `mode` | 否 | `replace`（默认，替换块内内容） / `append`（追加到块尾） |
| `code` | 是 | 要写入的代码，**不含** BEGIN/END 标记行 |

### 6.2.2 三种常见用法

**① 往某个块里追加一行（最安全）**

```jsonc
{
  "file": "Core/Src/main.c",
  "block": "3",
  "mode": "append",
  "code": "  HAL_GPIO_TogglePin(GPIOC, GPIO_PIN_13);"
}
```

**② 整体替换某个块的实现**

```jsonc
{
  "file": "Core/Src/main.c",
  "block": "WHILE",
  "mode": "replace",
  "code": "while (1)\n{\n  do_work();\n  HAL_Delay(10);\n}"
}
```

**③ 在头文件里加私有变量**

```jsonc
{
  "file": "Core/Inc/main.h",
  "block": "Private variables",
  "mode": "append",
  "code": "extern volatile uint32_t g_tick_1k;"
}
```

### 6.2.3 它保证什么、不保证什么

| 保证 | 说明 |
|---|---|
| 块外**逐字节**不变 | 包括缩进、行尾（CRLF/LF）、BOM、非 ASCII 注释 |
| 写前备份 | `<工程>/.stm32-forge/backups/<时间>-<文件名>-patch/` |
| 标签写错会说清楚 | 返回里列出该文件所有可用标签 |
| 拒绝危险内容 | 代码里含 BEGIN/END 标记、路径越界、编码不支持的写入，一律拒绝 |

**不保证**：业务逻辑正确。它只保证"写进去的位置对、编码没坏、能回滚"。

### 6.2.4 改错了怎么回滚

```powershell
# 看备份
Get-ChildItem D:\work\blink\.stm32-forge\backups -Recurse -Filter main.c |
  Sort-Object LastWriteTime -Descending | Select-Object -First 5 FullName, LastWriteTime

# 拷回最近一次
Copy-Item <上面的路径> D:\work\blink\Core\Src\main.c -Force
```

## 6.3 编码：中文注释工程的注意事项

### 6.3.1 四种情况的处理规则

| 文件编码 | 读 | 写（纯 ASCII 内容） | 写（含中文） | 说明 |
|---|---|---|---|---|
| UTF-8 | ✅ | ✅ | ✅ | 最省心 |
| UTF-8 with BOM | ✅ | ✅ | ✅ | BOM 原样保留 |
| GB18030 / GBK | ✅ | ✅ | ❌ 拒绝 | Node 只有 GBK 解码器、没有编码器；写出去会变乱码，所以宁可报错 |
| UTF-16LE（带 BOM） | ✅ | ✅ | ✅ | 记事本「另存为 Unicode」就是它 |
| UTF-16BE | ✅ | ❌ 拒绝 | ❌ 拒绝 | BE 行分割是双字节对齐，按字节拼接会切坏 |
| 认不出 | ❌ | ❌ | ❌ | 先另存为 UTF-8 |

### 6.3.2 遇到 GBK 文件要写中文怎么办

三条路，按推荐顺序：

1. **把注释写成英文**（最快，也最符合嵌入式代码惯例）；
2. **把文件转成 UTF-8**：VS Code 右下角编码 → `Save with Encoding` → `UTF-8`；
3. 把文件转成 UTF-16LE（Keil 用户常见），本工具支持读写。

> **为什么不偷偷帮你转码**：一次静默的转码会让整个仓库的 `git diff` 炸开，而且可能破坏与同事的工具链约定。宁可报错让你选。

## 6.4 编译产物与体积

### 6.4.1 什么时候要 hex / bin

| 用途 | 需要 |
|---|---|
| 用烧录器（产线工装、J-Flash） | `.hex` |
| 串口 ISP 下载、OTA 升级包 | `.bin` |
| 调试、符号还原 | `.elf`（始终有） |

```jsonc
{ "projectDir": "D:\\work\\blink", "artifacts": ["hex", "bin"] }
```

转换失败**不会**把编译判为失败，只在 `notes` 里写一条 warning。

### 6.4.2 体积数字从哪来

`stm32_build` 返回的 `memoryUsage` 是链接器给出的 region 占用；`.elf` 里的 section flags 能给出另一份估算（`stm32_symbols summary`）。两者在极少数情况下会有几十字节差异（对齐/填充），**以链接器为准**。

### 6.4.3 体积快照（自动）

每次编译成功后，工具会把本次体积记进 `<工程>/.stm32-forge/size.json`，并在 `notes` 里给出与上次的差：

```
体积相对上次：Flash +200 B（+20.00%），RAM -20 B（上次 Flash 1000 B / RAM 200 B）
```

第一次编译只有"基线已记录"，没有差值；体积没变会写 `±0`。

## 6.5 编译诊断：怎么看、怎么修

### 6.5.1 返回结构

| 字段 | 内容 |
|---|---|
| `ok` | 是否成功 |
| `errors` | 归一化后的错误行，形如 `../Core/Src/main.c:67:5: [20] identifier "htim2" is undefined` |
| `warningCount` | 警告条数 |
| `memoryUsage` | 各 region 占用 |
| `logTail` | 最后 30 行原始日志（**排查时最可信**） |
| `notes` | 含一条归类结论 |

### 6.5.2 归类结论怎么用

```
共 12 个错误、3 条警告；**优先修 missing-header**（9 条）：缺头文件 → 先确认 IncludePath 里有这个目录…
```

五类病根与对应动作：

| 归类 | 典型信息 | 下一步 |
|---|---|---|
| `missing-header` | `No such file or directory: xxx.h` | 补 IncludePath；确认固件包/HAL 驱动已安装；确认 `Drivers/` 目录存在 |
| `undefined-symbol` | `undefined reference to 'HAL_xxx'` | 缺 `.c`：在 `cmake/stm32cubemx/CMakeLists.txt` 的 `STM32_Drivers_Src` 补，或写进 `cmake/user/CMakeLists.txt` |
| `type-error` | `conflicting types` / `invalid conversion` | 对照头文件原型改调用，别用强转掩盖 |
| `syntax` | `expected ';' before …` | 先看报错行的**上一行**是否漏分号/括号 |
| `region-overflow` | `region FLASH overflowed by N bytes` | `stm32_symbols summary` 看谁最占，再裁剪或换型号 |
| `*-other` | 认不出的 | 按原文逐条看（归类只是索引，不是判决） |

### 6.5.3 一个实战顺序

1. 先看 `notes` 里的归类，修**条数最多**的那一类；
2. 重新编译；
3. 重复，直到只剩 `*-other` 与警告；
4. 最后处理警告（`-Werror` 项目里警告就是错误）。

## 6.6 换编译器/换后端

| 你的工程 | 用哪个 backend | 前提 |
|---|---|---|
| CMake + Ninja + GCC | `cmake`（默认） | MSYS2 工具链 |
| Keil MDK 工程 | `keil` | 装 Keil，设 `KEIL_ROOT`（第 10.1 节） |
| 不确定 | `auto` | 有 `.uvprojx` 且没有 `CMakeLists.txt` 时自动走 Keil |

```jsonc
{ "projectDir": "D:\\work\\keil-proj", "backend": "keil", "clean": true }
```

## 6.7 本章验收

| 判据 | 通过标准 |
|---|---|
| 会改代码 | 能只改 USER CODE（不改生成区）、能回滚 |
| 会编译 | 能读懂 `file:line:col` 与归类结论 |
| 会烧录 | 知道三道门禁，知道烧完探针自动释放 |
| 会验证 | 每次改完都用寄存器或现象确认，而不是"应该没问题" |
