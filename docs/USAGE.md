# 使用手册

> 适用版本 **v1.0.0**。本文从"空目录"一直走到"灯在闪、寄存器能回读"，再逐个专题讲透。
> 每条都写清：**你该说什么 / 调什么工具 / 应该看到什么 / 看不到怎么办**。
> 安装还没做？先看 [安装与部署手册](INSTALL.md)。工具逐条查 [工具参考](TOOLS.md)。

---

## 目录

1. [5 分钟闭环：空目录 → 灯在闪](#1-5-分钟闭环空目录--灯在闪)
2. [日常循环：改代码 → 编译 → 烧录](#2-日常循环改代码--编译--烧录)
3. [改配置：`.ioc` 事务](#3-改配置ioc-事务)
4. [写代码：只碰 USER CODE](#4-写代码只碰-user-code)
5. [编译与诊断归类](#5-编译与诊断归类)
6. [烧录](#6-烧录)
7. [调试：断点、内存、反汇编、栈](#7-调试断点内存反汇编栈)
8. [运行时观测：串口 / RTT / 寄存器 / 监视](#8-运行时观测串口--rtt--寄存器--监视)
9. [Keil 路线（UV4）](#9-keil-路线uv4)
10. [J-Link 路线](#10-j-link-路线)
11. [工程卡与能力清单](#11-工程卡与能力清单)
12. [体积管理](#12-体积管理)
13. [在 MCP 客户端里怎么用（Claude Code / Codex / Kun / WorkBuddy）](#13-在-mcp-客户端里怎么用)
14. [失败语义速查](#14-失败语义速查)
15. [红线与纪律](#15-红线与纪律)
16. [术语表](#16-术语表)

---

## 1. 5 分钟闭环：空目录 → 灯在闪

这条链在真板上验证过，全程由模型调用工具完成。前提：MSYS2 工具链已装（§INSTALL 9.2），探针插好（`stm32_doctor` 能看到）。

### 第 0 步：体检（约 2 秒）

**你说**：`体检一下 STM32 环境，工程目录用 D:\work\blink`

**调用**：`stm32_doctor`

**看什么**：
- `能力：编译 / 烧录 / 调试 / 生成` 四项是否齐；
- `USB：` 那一行有没有实见探针（`ST-LINK` / `DAPLink` / `J-Link`）；
- `阻塞项` 里列出的缺件。

**看不到探针**：按输出里的排查顺序（线只能供电 / 板载调试器跳线 / BOOT0 接错）。

### 第 1 步：建工程（约 2 秒）

**你说**：`在 D:\work\blink 建一个 STM32F103C8T6 的闪灯工程`

**调用**：`stm32_project_create`

**生成**：`CMakeLists.txt`、`CMakePresets.json`、`*.ioc`（已配好 Serial Wire）、`Core/`、`Drivers/`、`startup/`、链接脚本、`openocd.cfg`、`.vscode/launch.json` + `tasks.json`。

**两条路线**：
- `route:"hal"`（默认）：从本机 CubeMX 固件包复制 HAL 驱动；
- `route:"register"`：不依赖 CubeMX，寄存器直写版（21 族覆盖）。

### 第 2 步：生成代码（首次 2–3 分钟）

**调用**：`stm32_generate`

**它做什么**：无头跑 CubeMX，把产物落到 `Core/`，并把 `USER CODE` 按标签搬回。
**证据**：返回里有耗时与产物清单；`.ioc` 与产物都没变时会跳过（< 1 秒）。

### 第 3 步：写业务代码（只写 USER CODE）

**你说**：`在 main 的 while 循环里让 PC13 每 500ms 翻转一次`

**调用**：`stm32_code_patch`（block = `WHILE`）

```c
/* USER CODE BEGIN WHILE */
while (1) {
  HAL_GPIO_TogglePin(GPIOC, GPIO_PIN_13);
  HAL_Delay(500);
  /* USER CODE END WHILE */
```

**证据**：返回"已写入 … 的 USER CODE WHILE（replace，N → M 行）"+ 备份路径。

### 第 4 步：编译（首次约 8 秒）

**调用**：`stm32_build`

**看什么**：`errors` / `warningCount` / `memoryUsage`（Flash、RAM 各占多少）/ `elf`。
**首次**会自动 `cmake --preset` 配置。

### 第 5 步：烧录（约 2 秒）

**调用**：`stm32_flash`

**证据**：openocd 路线是 `Programming Finished` + `Verified OK`；CLI 路线是 `Data downloaded successfully` + `Download verified successfully`。烧完 `reset run` 并**立刻释放探针**。

### 第 6 步：回读寄存器确认在跑

**调用**：`stm32_regs_read`，`addresses: ["GPIOC.ODR"]`（或 `0x4001100C`）

**看什么**：两次采样之间 `ODR13` 在 0/1 之间翻转。翻不动 = 代码没跑到，回去看第 4 步的产物与第 3 步的块标签。

> 这条链没有任何"闪灯专用步骤"——真实项目走的是同一条，差别只在 `.ioc` 里外设多少、USER CODE 块多少、代码规模。

---

## 2. 日常循环：改代码 → 编译 → 烧录

```
stm32_code_patch   改 USER CODE（块外字节不动，写前备份）
stm32_build        编译（返回 file:line:col + 归类）
stm32_flash        烧录（烧完即释放探针）
stm32_regs_read    回读证据
```

**不需要重新 `stm32_generate`**：只改 USER CODE、不动 `.ioc` 时，生成一次就够。改动 `.ioc` 才需要重新生成。

**改了 `.ioc` 之后的标准顺序**：

```
stm32_ioc_plan  →  stm32_ioc_apply  →  stm32_generate  →  stm32_build  →  stm32_flash
（只出 diff）      （校验+备份+替换）    （搬回 USER CODE）  （编译）        （烧录）
```

---

## 3. 改配置：`.ioc` 事务

`.ioc` 是 CubeMX 的工程配置。**直接手改会踩两件事**：CubeMX 静默丢弃不认识的外设、`USER CODE` 在重新生成时丢失。所以这里强制走事务。

### 3.1 看现状

**调用**：`stm32_ioc_inspect`

**返回**：型号、封装、引脚/信号/标签、使能的外设、中断、时钟树频率、工程设置（工具链 / KeepUserCode / CoupleFile）、以及**风险提醒**（最要紧的一条：没启用 Serial Wire 会生成 `SWJ_DISABLE`，烧完 SWD 连不上）。

### 3.2 出计划（不写盘）

**调用**：`stm32_ioc_plan`，常用参数：

| 参数 | 例子 | 效果 |
|---|---|---|
| `clock` | `{"targetHz": 72000000}` | 就近取合法档位，自动重算整套 RCC 派生键，并给出各外设频率与 UART 波特率误差 |
| `clock` | `{"pllMul": 9}` | 定点倍频（×2..×16） |
| `pins` | `[{"pin":"PA5","signal":"output","label":"LED2","initial":"high"}]` | 新增 GPIO（自动重写 `Mcu.PinN` / `PinsNb`，按芯片引脚表校验） |
| `pins` | `[{"pin":"PC13","signal":"input","pull":"up","interrupt":"falling"}]` | 配成 EXTI（一次写全 Signal/Mode/GPIO 参数/NVIC） |
| `peripherals` | `[{"name":"USART1"},{"name":"TIM2:1","parameters":[{"key":"Prescaler","value":"71"}]}]` | 外设预设：串口 / SPI（全双工或单向）/ I2C / TIM PWM / ADC |
| `interrupts` | `["USART1:2:0"]` | 打开 NVIC 并给抢占/子优先级 |
| `serialWire` | `true` | 补齐 SWD 调试口（PA13/PA14），并清掉 `No_Debug` |
| `entries` / `unset` | `[{"key":"RCC.SYSCLKSource","value":"RCC_SYSCLKSOURCE_PLLCLK"}]` | 直接置/删任意键（细粒度兜底） |

**返回**：逐键 diff + `planId` + 源文件 SHA-256。**此时磁盘上什么都没变。**

### 3.3 落盘

**调用**：`stm32_ioc_apply`，`planId` 来自上一步。

**它做什么**：核对源文件 SHA-256（防止这期间文件被别人改了）→ 备份到 `~/.stm32-forge/ioc-snapshots` 与工程内 `.stm32-forge/backups` → **原子替换**。

**回滚**：`stm32_ioc_apply` 传 `rollbackFrom`（某次备份路径），或直接把备份 `.ioc` 拷回去。

### 3.4 让 CubeMX 自己确认

**调用**：`stm32_ioc_verify`

**为什么需要**：CubeMX 对"键写错但语法合法"的处理是**静默丢弃**——外设启用了、生成结果里却没有 `MX_SPI1_Init`。这个工具让 CubeMX 自己 load + save 一遍，然后对比：哪些外设被丢了、信号被规范成了什么、补了哪些共享信号块、计划生成哪些 `MX_*_Init`。

**耗时**：100–180 秒（CubeMX 冷启动）。只在"改了配置但生成结果不对"时用。

### 3.5 外设预设速查

| 预设 | 引脚 | 备注 |
|---|---|---|
| `USART1/2/3` | PA9+PA10 / PA2+PA3 / PB10+PB11 | 115200 8N1 |
| `SPI1/2` | SCK+MISO+MOSI | **三根脚必须齐**，缺一根 CubeMX 会把整个外设静默丢掉 |
| `SPI1:tx` / `SPI1:rx` | SCK+MOSI / SCK+MISO | 单向 |
| `I2C1/2` | PB6/PB7、PB10/PB11 | 100 kHz、7 位地址，外部上拉自备 |
| `TIM2:1` … `TIM4:1` | PA0 / PA6 / PB6 | PWM，1 kHz 50% |
| `ADC1/2` | PA1 | 单通道单 rank |

---

## 4. 写代码：只碰 USER CODE

**调用**：`stm32_code_patch`

| 参数 | 说明 |
|---|---|
| `file` | 相对工程目录，例如 `Core/Src/main.c` |
| `block` | USER CODE 标签：`0` `1` `WHILE` `3` `Init` `Private variables` … |
| `mode` | `replace`（默认，替换块内全部）/ `append`（追加到块尾） |
| `code` | 要写的 C 代码（**不要**带 BEGIN/END 标记行） |

**它保证**：
- 块外**逐字节**保留（编码、行尾、BOM 都不动）；
- 写前备份到 `<工程>/.stm32-forge/backups/<时间>-<文件>-patch/`；
- 标签写错时**列出该文件所有可用标签**，不会瞎猜。

**编码（中文注释工程）**：

| 文件编码 | 读 | 写 | 说明 |
|---|---|---|---|
| UTF-8 / UTF-8 BOM | ✅ | ✅ | BOM 原样保留 |
| GB18030 / GBK | ✅ | **仅 ASCII 内容** | 写非 ASCII 会被**拒绝**（Node 只有 GBK 解码器）——宁可报错，不写坏 |
| UTF-16LE（带 BOM） | ✅ | ✅ | 记事本"另存为 Unicode"常见 |
| UTF-16BE | ✅ | ❌ 明确拒绝 | BE 行分割是双字节对齐，按字节拼接会切坏 |
| 认不出 | ❌ 拒绝改写 | — | 先另存为 UTF-8 |

---

## 5. 编译与诊断归类

**调用**：`stm32_build`

| 参数 | 说明 |
|---|---|
| `projectDir` | 缺省 = 会话工作目录 |
| `buildDir` | 缺省自动推断（优先含 `Debug` 的 preset 目录） |
| `backend` | `cmake`（默认）/ `keil` / `auto`（有 `.uvprojx` 且无 `CMakeLists.txt` 时走 Keil） |
| `clean` | 先全清再编（慢） |
| `reconfigure` | 缓存与工程不匹配时清 `CMakeCache.txt` 重配 |
| `artifacts` | `["hex","bin"]` 额外转出（产线烧录器 / 串口 ISP / OTA 镜像要这两个） |
| `foreground` | `true` = 同步返回（默认走后台 job） |

**返回**：`ok` / `errors`（`file:line:col`）/ `warningCount` / `memoryUsage`（Flash、RAM）/ `elf` / `logTail` / `notes`。

**`notes` 里还有一条归类结论**，例如：

> 共 12 个错误、3 条警告；**优先修 missing-header**（9 条）：缺头文件 → 先确认 IncludePath 里有这个目录…

归类分五类：`missing-header` / `undefined-symbol` / `type-error` / `syntax` / `region-overflow`，认不出的归 `*-other`（**不硬猜**）。原文一条不少地留在 `logTail` 与 `errors` 里——归类只是索引。

**修错顺序建议**：先修归类里最多的那一类。40 条错误里常常 37 条同一个病根，修一处掉一片。

---

## 6. 烧录

**调用**：`stm32_flash`

| 参数 | 说明 |
|---|---|
| `backend` | `auto`（默认：openocd → 失败回退 CubeProgrammer）/ `openocd` / `cubeprogrammer` / `jlink` |
| `elfPath` / `buildDir` | 缺省自动找 `build/<preset>/*.elf` |
| `configFile` | 工程内 `openocd.cfg`（默认自动找；有就以它为准） |
| `adapterSpeed` | kHz；连不上时先降到 `1000` 或 `100` |
| `allowNoDebug` | `.ioc` 没 SWD 时仍要烧（**危险**，会烧到 SWD 失联） |
| `device` / `speedKHz` | jlink 专用；`device` 缺省从 `.ioc` 的 `Mcu.CPN` 读 |

**烧录前的三道门禁**（会直接拒绝，不是警告）：
1. 工具链缺件（按后端各自检查）；
2. `.ioc` 没启用 Serial Wire；
3. 这颗芯片有 rm-topics 主题清单但 facts 机检没过（`allowUnknownFacts:true` 可强制）。

**成功后**：`reset run` + 立刻释放探针——所以可以马上在 VS Code 里按 F5，不会抢探针。

---

## 7. 调试：断点、内存、反汇编、栈

### 7.1 抓一次现场就走

**调用**：`stm32_debug_run`（默认停在 `main`）。返回寄存器 + 调用栈 + 局部变量，然后复位运行并释放探针。

### 7.2 连续调试

```
stm32_debug_session   开长会话（空闲 90 s 自动关，总时长上限 10 min）
stm32_debug_eval      执行 gdb 命令：读变量、寄存器、栈、内存
stm32_debug_stop      手动关，交还探针（要在 VS Code 里按 F5 之前先调它）
```

> 会话在 `turn/end`（本轮输出结束、等你回复）时**自动关闭**，保证探针不会被长期占用。

### 7.3 结构化观测（不需要自己数十六进制）

| 工具 | 用途 | 例子 |
|---|---|---|
| `stm32_breakpoint` | `list` / `add` / `remove` / `clear`，带命中次数与源码位置 | `{"action":"add","location":"main.c:67"}`、`{"action":"add","location":"HAL_Delay","temporary":true}` |
| `stm32_memory` | 读内存，返回「地址 + 字节 + ASCII」行 | `{"address":"0x20000000","count":"16","width":"w","format":"x"}` |
| `stm32_disasm` | 反汇编，返回「地址 + 指令 + 所属符号 + 源码行」，保留 `=>` 当前位置 | `{"symbol":"main"}` 或 `{"start":"0x08000c4c","end":"0x08000c60"}` |
| `stm32_stack` | `bt` / `bt full` 解析成帧，裸地址自动符号化成 `main+0x1c` | `{"full":true,"limit":"32"}` |
| `stm32_symbols` | 地址 ↔ 函数、Flash/RAM 体积、谁最占空间 | `{"action":"lookup","address":"0x08000c4c"}` |

**断点预算**（F1 为例：6 个硬件断点 / 4 个数据观察点）在**设置之前**校验：超了直接拒绝并告诉你要删哪个，而不是让 gdb 在目标旁边报 `Cannot insert breakpoint`。

---

## 8. 运行时观测：串口 / RTT / 寄存器 / 监视

| 工具 | 用途 | 关键点 |
|---|---|---|
| `stm32_serial` | Windows 串口交互：`list` / `open` / `read` / `send` / `transact` / `status` / `close` | 一次一个端口；`read` 支持游标（只返回新行）；`transact` 等正则回包；`persist:true` 跨回合保留；默认 115200 8N1、DTR/RTS 不拉高 |
| `stm32_rtt` | RTT 通道（固件把控制块放 RAM，主机经 openocd 读） | `start` / `dump` / `follow` / `stop`；`follow` 会顺带读固件侧丢帧计数 |
| `stm32_regs_read` | 读任意寄存器：符号名 `GPIOC.ODR` / `RCC.CR`、地址 `0x4001100C`、或只给外设名 `GPIOC`（整体 dump，最多 64 个） | 有 SVD 时给**位域名与值**（`ODR13=1`）；读取时短暂暂停、读完继续、**不复位** |
| `stm32_watch` | 登记表达式并采样（带差值）；`kind:write/read/access` 装硬件观察点 | 观察点数量受芯片限制，与断点共用比较器 |

**串口排错第一步**：`stm32_serial list` 确认端口。**别选 DAPLink 的虚拟串口**（`c251:f001` 那种）——它不承载应用数据；应用串口通常在 CH340 之类的 USB 转串口上。

---

## 9. Keil 路线（UV4）

适合：工程本来就是 Keil 的，不想改成 CMake。

**准备**：装 Keil MDK，设 `KEIL_ROOT`（例如 `C:/Keil_v5`）。

**看工程**：`stm32_build` 之外没有单独的解析工具——`stm32_build(backend:"keil")` 会先解析 `.uvprojx`（目标名、芯片、IROM/IRAM、包含路径、宏、源文件、输出名、调试器），再调 `UV4.exe`。

```
stm32_build { "backend": "keil", "projectDir": "D:/work/blink" }
stm32_build { "backend": "keil", "clean": true }          // -r 全量重建
stm32_build { "backend": "keil", "target": "blink" }      // 指定 Keil 目标
```

**返回**：诊断归一化成和 GCC 路线同一套（`file:line:col` + severity + code），体积按日志里的 `Program Size: Code/RO/RW/ZI` 折算成 Flash / RAM。

**两个已知点**：
1. **带 IAP bootloader 的工程**，真实基址写在 `.sct`（scatter 文件）里，而不是 `<Cpu>` 行——插件同时解析两者；
2. 日志里没有 `Program Size` 时**不编体积**（不拿产物大小冒充镜像体积），`notes` 会明说。

---

## 10. J-Link 路线

**准备**：装 SEGGER J-Link 软件，设 `JLINK_HOME`。

```
stm32_flash { "backend": "jlink", "projectDir": "D:/work/blink" }
stm32_flash { "backend": "jlink", "device": "STM32F103C8", "speedKHz": 1000 }
```

**它做什么**：在 `<工程>/Objects/forge-jlink.jlink` 生成一份可复现的 Commander 脚本：

```
device STM32F103C8
si SWD
speed 4000
connect
r
h
loadfile "D:/work/blink/Objects/blink.elf"
r
g
qc
```

然后跑 `JLink.exe -device … -CommanderScript …`。

**判定只认 SEGGER 自己的措辞**：`Downloading … O.K.` / `Verifying flash … O.K.` / `Script processing completed.`。失败时给分类后的原因（连不上 / 找不到器件 / 擦除失败…），不是一大坨日志。

---

## 11. 工程卡与能力清单

**调用**：`stm32_project_card`

| 动作 | 行为 |
|---|---|
| `read` | 读 `<工程>/dsh/mcu.json`（**别的会话/别的插件写的也读**，未知字段原样保留） |
| `write` | 采集事实并写盘 |
| `refresh`（默认） | 采集 + 写盘 + 跟旧卡对比，返回变化清单 |

**卡里有什么**：芯片（型号/族/内核/封装/引脚数）、Flash/RAM（起点 + 容量）、时钟、调试口、引脚表、外设、中断、构建系统种类与工程文件、产物、镜像体积、**人话能力清单**、告警。

**能力清单长这样**（每条都带证据）：

```
能力：
  · 串口通信（UART/USART）      ← .ioc: USART1
  · 数字输出（1 个）            ← .ioc: PA9 → LED
```

证据是 `.ioc` 的键或源码里的真实调用（`HAL_UART_Transmit` + 文件路径）。**不做业务语义推测**（不会说"这是个温控器"）。

**换芯片/换构建系统时**：`refresh` 会先给 diff（`.ioc` 指纹、芯片、Flash/RAM、SYSCLK、构建系统、外设、能力），你确认再动。

---

## 12. 体积管理

| 工具/机制 | 用途 |
|---|---|
| `stm32_build` 的 `memoryUsage` | 本次 Flash / RAM 占用 |
| `stm32_symbols` `summary` | 镜像体积 + **体积最大的符号**（谁吃掉 Flash） |
| `stm32_symbols` `lookup` | `0x08000c4c` → `main+0x1c` |
| 体积快照（自动） | 每次 `stm32_build` 成功后写 `<工程>/.stm32-forge/size.json`，`notes` 里给「Flash +200 B（+20.00%），RAM -20 B」；没基线就说"基线已记录"，没变写 `±0` |

**容量溢出时**（诊断归类是 `region-overflow`）：先 `stm32_symbols summary` 看谁最占 → 再决定裁剪、改优化等级、或换型号。

---

## 13. 在 MCP 客户端里怎么用

三个客户端都用同一段配置（见 [MCP 接入](MCP.md)）。差别在"怎么跟它说话"：

| 客户端 | 建议话术 | 注意 |
|---|---|---|
| Claude Code | "先 `stm32_doctor` 体检，然后按体检结果告诉我缺什么" | 可以用 `.mcp.json` 项目级配置，团队共享 |
| Codex | "读一下这个工程的 `.ioc`，把时钟树和外设列出来" | 走 `~/.codex/config.toml` |
| Kun / WorkBuddy / Cursor | "帮我在这块板子上跑通串口打印" | 一定要设 `cwd`，否则工程解析到客户端目录 |

**MCP 侧没有的东西**：斜杠命令、调试台面板、SKILL 自动提示。这些属于 DSH 宿主层。MCP 侧用"直接调工具"代替——43 个工具足够，[工具参考](TOOLS.md) 里每个都有参数与失败语义。

**团队协作场景**（值得知道）：工程卡 `dsh/mcu.json` 是**工具链无关**的工程事实，把它提交进仓库，别人 clone 下来第一天就能问"这个工程是什么"，不用重新猜。

---

## 14. 失败语义速查

所有工具都遵循同一套约定，**没有例外**：

| 情况 | 返回什么 | 你该做什么 |
|---|---|---|
| 没有调试会话 | `ok:false` + "先 stm32_debug_session（或 stm32_debug_run）" | 按提示开会话 |
| 工具链缺件 | `ok:false` + 缺哪个 + 装到哪 + 装完怎么自检 | 按提示装，或改用别的前端（Keil/J-Link/CubeProgrammer） |
| 硬件不可用（没探针） | `probeError` 结构化对象（kind/cause/hint/evidence/retryable） | 按 `hint` 排查；`retryable:true` 的可以直接重试 |
| 编码不支持写入 | `ok:false` + 说明为什么 + 怎么转 | 转 UTF-8 / UTF-16LE |
| 断点超预算 | `ok:false` + 预算明细（used/limit）+ 删哪个 | 先删不用的断点 |
| 烧录被门禁拦 | `ok:false` + `guard` 标识（目前 `no-debug`）+ 说明 | 补 SWD 或显式 `allowNoDebug:true`（危险） |
| 命令执行超时 | `ok:false` + `timedOut:true` + 最后 30 行日志 | 加超时、或先 `stm32_doctor` 看是不是探针被占 |

**永远不会有**：只返回"失败"而不给原因的；把 `null` 当字段值返回的（宿主 schema 不接受 `null`）。

---

## 15. 红线与纪律

这四条在代码里是**断言 + 单测**，不是 README 里的祈祷：

1. **只写自有区域**
   `.ioc` 走事务（计划 → 校验 → 备份 → 原子替换 → 回滚）；源码只写 `USER CODE BEGIN/END` 之间，块外逐字节保留。

2. **烧录不与调试抢探针**
   只烧录不建会话，烧完 `reset run` + detach；要调试才开，`turn/end` 或空闲到期自动关。

3. **Serial Wire 不能关**
   `.ioc` 没有 SWD 时烧录前直接拒绝（会烧到失联，只能靠 BOOT0 救）。

4. **缺什么就说什么**
   不支持的芯片/时钟/调试脚本会在调用时明确说明缺哪一项，不猜、不静默跳过。

配套的操作纪律：

- 改 `.ioc` 之后**必须** `stm32_generate` 再编译（否则改的是配置、编的是旧代码）；
- 只改 USER CODE 时**不要**重新生成（没必要，还会多花 2 分钟）；
- 升级芯片/换封装后，先 `stm32_project_card refresh` 看 diff，再决定要不要重生成；
- 任何"看起来成功了但行为不对"，先 `stm32_regs_read` 回读一次——寄存器不会说谎。

---

## 16. 术语表

| 词 | 含义 |
|---|---|
| **USER CODE 块** | CubeMX 生成的 `/* USER CODE BEGIN x */ … /* USER CODE END x */` 区域。重新生成时这段会被保留 |
| **`.ioc`** | CubeMX 的工程配置文件（纯文本 key=value），记录芯片、引脚、时钟、外设、NVIC |
| **事务（transaction）** | 计划 → 校验 → 备份 → 原子替换；失败可回滚。本插件改 `.ioc` 只走这条路 |
| **工程卡（`dsh/mcu.json`）** | 工具链无关的工程事实 + 人话能力清单 |
| **探针（probe）** | ST-Link / DAPLink / J-Link 这类调试器硬件 |
| **serial wire / SWD** | 两根线的调试接口（PA13=SWDIO、PA14=SWCLK）。`.ioc` 里必须有，否则烧完连不上 |
| **SVD** | 芯片寄存器描述文件，用来把 `0x4001100C` 解释成 `GPIOC.ODR` 与 `ODR13=1` |
| **MI（GDB/MI）** | gdb 的机器接口，本插件的调试会话走它 |
| **RTT** | SEGGER 的实时传输：固件把控制块放 RAM，主机经调试器读，不占串口 |
| **region overflow** | 链接期容量溢出（Flash 或 RAM 装不下），诊断归类之一 |
| **backend** | 某个能力的具体实现路线：构建 `cmake`/`keil`，烧录 `openocd`/`cubeprogrammer`/`jlink` |
| **MCP** | Model Context Protocol，让 Claude Code / Codex / Kun / WorkBuddy 这类客户端调用外部工具的协议 |

---

有哪一步卡住了？先跑 `node lib/cli/main.js doctor --dir <你的工程>`，把输出贴出来——它基本能直接指出问题在哪。安装问题看 [安装与部署手册](INSTALL.md) 的 §12 排错手册。
