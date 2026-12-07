# 4 第一条闭环：从空目录到灯在闪

本章是整本手册的**分水岭**。走通它，你就掌握了后面所有操作的骨架；走不通，先别往后翻，按 4.9 的五分支排查。

**前提**（缺一条就先回前面补）：

| 前提 | 检查 | 对应章节 |
|---|---|---|
| 插件已装、宿主已重启 | 第 3.8 节三层验证通过 | 3.8 |
| GCC 工具链已就绪 | `arm-none-eabi-gcc --version` 有输出 | 3.6 |
| CubeMX 已装 + F1 固件包已装 | `stm32_doctor` 里 `cubemx` 一项为 OK | 3.7 |
| 探针已插、能被识别 | `stm32_doctor` 里 `USB:` 那一行有探针 | 2.6 |
| 有一块 STM32F103C8T6（蓝板/最小系统板均可） | — | — |

**时间预算**：首次全套约 5–8 分钟，其中 CubeMX 生成代码占 2–3 分钟。

**目标路径**：`D:\work\blink`（纯英文、无空格）。

---

## 4.1 第 1 步：体检（约 2 秒）

### 4.1.1 目的

在任何写盘动作之前，先确认"这台机器现在到底能做什么"。体检是**只读**的：查版本、查进程、查端口、查产物、查 `.ioc` 风险，不写任何文件。

### 4.1.2 操作

在 DSH 里说：

> 体检一下 D:\work\blink 的 STM32 环境

**工具**：`stm32_doctor`

也可以命令行跑：

```powershell
stm32forge doctor --dir D:\work\blink
```

### 4.1.3 应该看到什么

```
工程：D:\work\blink
能力：编译 OK / 烧录 OK / 调试 OK / 建工程 OK
  OK   gcc        13.3.0   C:/msys64/ucrt64/bin/arm-none-eabi-gcc.exe
  OK   gdb        …
  OK   openocd    0.12.0
  OK   cmake      3.31.5
  OK   ninja      1.12.1
  OK   cubemx     C:/Program Files/STMicroelectronics/STM32Cube/STM32CubeMX
gdb 端口：3333（空闲）
USB：ST-Link（0483:3748）—— 可以作为 SWD 探针
```

目录还不存在时，体检照样能跑完——它检查的是**这台机器**，不是这个目录。

### 4.1.4 如果没看到预期结果

| 输出里的关键行 | 含义 | 怎么处理 |
|---|---|---|
| `MISS gcc` / `MISS cmake` / `MISS ninja` | 缺编译工具链 | 回 3.6 装齐，装完**新开终端**再体检 |
| `MISS cubemx` | CubeMX 没装或没被找到 | 装 CubeMX；或设 `STM32_CUBEMX_ROOT` |
| `USB：no-dap` | 没看到调试探针 | 换数据线、检查板载调试器跳线、确认 BOOT0 没接错 |
| `gdb 端口：3333（被占用）` | 有别的 openocd/gdb 在跑 | 关掉 VS Code 的调试会话，或用 `stm32_doctor` 输出里列出的残留进程 PID 结束它 |
| `阻塞项` 里出现 `.ioc 未启用 Serial Wire` | 这个工程烧完会失联 | 这份工程还没建，先忽略；建完工程会自带 SWD |

> **记住这条判据**：体检里 `能力：编译/烧录/调试` 四项全 OK，才继续第 2 步。缺一项就补一项，别硬上。

---

## 4.2 第 2 步：建工程（约 2 秒）

### 4.2.1 目的

生成一个**能直接编译**的 CMake 工程骨架：包含 CubeMX 认可的 `.ioc`（已配好 Serial Wire）、`CMakeLists.txt`、链接脚本、启动文件、`openocd.cfg`，以及 VS Code 的 `launch.json`/`tasks.json`。

### 4.2.2 操作

> 在 D:\work\blink 建一个 STM32F103C8T6 的闪灯工程

**工具**：`stm32_project_create`

| 参数 | 本例取值 | 说明 |
|---|---|---|
| `targetDir` | `D:\work\blink` | 目标目录；非空时默认拒绝（防误覆盖） |
| `route` | `hal`（默认） | 用 CubeMX 固件包建 HAL 工程；`register` 是不依赖 CubeMX 的寄存器版 |
| `mcu` | `STM32F103C8T6` | 决定启动文件、设备宏、链接脚本 |
| `projectName` | 缺省取目录名 | 决定 CMake 工程名 |

### 4.2.3 应该看到什么

目录结构（关键部分）：

```
D:\work\blink\
  CMakeLists.txt
  CMakePresets.json
  blink.ioc                 ← CubeMX 配置，已含 SYS_JTMS-SWDIO / SYS_JTCK-SWCLK
  Core\Inc\  Core\Src\
  Drivers\
  startup_stm32f103xb.s
  STM32F103C8Tx_FLASH.ld
  openocd.cfg
  .vscode\launch.json  .vscode\tasks.json
```

返回里会说明"用了哪个固件包、从哪个目录复制的驱动"。

### 4.2.4 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| `目标目录非空` | 目录里已有文件 | 换一个空目录，或加 `overwrite:true`（会覆盖，慎用） |
| `找不到固件包 STM32Cube_FW_F1_V1.8.7` | CubeMX 里没装 F1 固件包 | 回 3.7.2 装固件包，或用 `stm32_firmware_install` |
| `不支持双核 / MPU 系列` | 你选的芯片不在 HAL 建工程范围 | 换单核芯片，或改用 `route:"register"` |

---

## 4.3 第 3 步：生成代码（首次 2–3 分钟）

### 4.3.1 目的

`stm32_project_create` 放的是**骨架**：`Core/Src/main.c` 等文件由 CubeMX 根据 `.ioc` 生成。这一步就是把 `.ioc` 变成真正的初始化代码。

### 4.3.2 操作

> 用 CubeMX 生成代码

**工具**：`stm32_generate`

| 参数 | 本例取值 | 说明 |
|---|---|---|
| `projectDir` | `D:\work\blink` | 缺省 = 会话工作目录 |
| `layout` | `auto`（默认） | 按现有 `main.c` 的 USER CODE 标签推断布局 |
| `skipIfUnchanged` | `true`（默认） | `.ioc` 与产物都没变时跳过（< 1 秒） |
| `foreground` | `false`（默认） | 走后台 job，能看到进度；想同步等结果就设 `true` |

### 4.3.3 应该看到什么

返回里包含：执行的命令、耗时（首次 130–175 秒）、生成的产物清单。日志里能看到 CubeMX 启动与保存配置的过程。

生成后，`Core/Src/main.c` 里会出现标准的 CubeMX 结构：

```c
int main(void)
{
  HAL_Init();
  SystemClock_Config();
  MX_GPIO_Init();
  while (1)
  {
    /* USER CODE BEGIN WHILE */
    /* USER CODE END WHILE */

    /* USER CODE BEGIN 3 */
  }
  /* USER CODE END 3 */
}
```

### 4.3.4 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| `找不到 CubeMX` | 没装 / 没找到 | 回 3.7.1；`stm32_doctor` 会列出搜索范围 |
| 卡在启动 90 秒以上 | CubeMX 冷启动慢（正常） | 等到超时上限（默认 30 分钟），或设 `foreground:true` 观察 |
| `CubeMX 异常退出` | 缺内置 JRE | 用 CubeMX 完整安装包（带 JRE），不要用裸 exe |
| 生成完某个外设没有 `MX_xxx_Init` | `.ioc` 键与外设推导不一致（CubeMX 静默丢弃） | 用 `stm32_ioc_verify` 让 CubeMX 自己诊断（第 6.5 节） |

---

## 4.4 第 4 步：写业务代码（只写 USER CODE）

### 4.4.1 目的

让 PC13（蓝板上的板载 LED）每 500 ms 翻转一次。这一步同时演示本工具的核心纪律：**只写 `USER CODE` 块，块外逐字节不动**。

### 4.4.2 操作

> 在 main 的 while 循环里让 PC13 每 500ms 翻转一次

**工具**：`stm32_code_patch`

| 参数 | 取值 | 说明 |
|---|---|---|
| `file` | `Core/Src/main.c` | 相对工程目录 |
| `block` | `WHILE` | USER CODE 标签名 |
| `mode` | `replace`（默认） | 替换块内全部内容；`append` 是追加到块尾 |
| `code` | 见下 | **不要**带 `BEGIN`/`END` 标记行 |

写入的代码：

```c
while (1)
{
  HAL_GPIO_TogglePin(GPIOC, GPIO_PIN_13);
  HAL_Delay(500);

  /* USER CODE END WHILE */
```

> **只写块内的业务代码**：不要带 `/* USER CODE BEGIN … */` 与 `/* USER CODE END … */` 这两行标记（带了会被直接拒绝，因为会破坏块配对）。`replace` 会替换 BEGIN 与 END 之间的内容，END 行本身由工具保留；`append` 则把新行追加到 END 行之前。写完请打开文件确认一次块外没有任何改动。

### 4.4.3 应该看到什么

```
已写入 Core/Src/main.c 的 USER CODE WHILE（replace，3 → 5 行）
备份：D:\work\blink\.stm32-forge\backups\2026-12-07T02-31-11-512Z-main.c-patch\main.c
```

打开 `main.c` 确认：`while (1) { … }` 之间出现了你写的两行，块外的 `HAL_Init()`、`MX_GPIO_Init()` 一字未动。

### 4.4.4 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| `块 "WHILE" 不存在，可用标签：0、1、3、Init、Private variables…` | 标签名写错 | 按返回里列出的标签重试 |
| `要写入的代码里包含 USER CODE 标记` | 你把 END 行也贴进去了 | 去掉标记行，只留业务代码 |
| `编码认不出来` / `GBK 文件不能写非 ASCII` | 文件是 GBK 编码而你的代码里有中文 | 把注释改成英文，或先把文件转成 UTF-8 / UTF-16LE（第 5.6 节） |

---

## 4.5 第 5 步：编译（首次约 8 秒）

### 4.5.1 目的

确认代码能过编译，并拿到体积数据（Flash / RAM 占用）。

### 4.5.2 操作

> 编译一下

**工具**：`stm32_build`

| 参数 | 缺省行为 | 说明 |
|---|---|---|
| `buildDir` | 自动推断（优先含 `Debug` 的 preset 目录） | 首次会自动 `cmake --preset` 配置 |
| `backend` | `cmake` | 你有 Keil 工程时用 `keil` |
| `foreground` | `false`（后台 job） | 想看完整输出设 `true` |
| `artifacts` | 无 | 要 hex/bin 时传 `["hex","bin"]` |

### 4.5.3 应该看到什么

```
编译完成（0 个错误，2 条警告）
体积：Flash 3.2 KB / RAM 1.1 KB
产物：build\Debug\blink.elf（12.4 KB）
```

以及 `notes` 里的归类结论（如果有警告/错误）。

### 4.5.4 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| `找不到 CMakeLists.txt` | 目录不对 | 确认 `projectDir` 是工程根 |
| `CMakeCache.txt ... does not match` | 工程被复制/改名，缓存里是旧绝对路径 | 传 `reconfigure:true` |
| `No such file or directory: stm32f1xx_hal.h` | 缺 IncludePath（固件包没装全） | 回 3.7.2 装固件包；诊断归类是 `missing-header` |
| `undefined reference to HAL_xxx` | 某个驱动 `.c` 没参与编译 | 看诊断归类 `undefined-symbol` 的提示；在 `cmake/stm32cubemx/CMakeLists.txt` 里补源文件 |
| `region FLASH overflowed` | 容量超了 | `stm32_symbols summary` 看谁最占（第 10.4 节） |

---

## 4.6 第 6 步：烧录（约 2 秒）

### 4.6.1 目的

把 `.elf` 烧进芯片，烧完复位运行，并**立刻释放探针**（这样你能马上在 VS Code 里按 F5）。

### 4.6.2 操作

> 烧到板子上

**工具**：`stm32_flash`

| 参数 | 缺省行为 | 说明 |
|---|---|---|
| `backend` | `auto`（openocd → 失败回退 CubeProgrammer） | 用 J-Link 时传 `jlink` |
| `elfPath` | 自动找 `build/<preset>/*.elf` | — |
| `configFile` | 自动找工程内 `openocd.cfg` | 有就以它为准 |
| `adapterSpeed` | 探针默认 | 连不上时降到 `1000` 或 `100` |

### 4.6.3 应该看到什么

openocd 后端：

```
Programming Finished
Verified OK
```

CubeProgrammer 后端：

```
Data downloaded successfully
Download verified successfully
```

### 4.6.4 三道门禁（会被直接拒绝，不是警告）

1. **工具链缺件**（按后端各自检查）；
2. **`.ioc` 没启用 Serial Wire**——烧了会失联；
3. **芯片有已知问题清单且 facts 机检没过**（可 `allowUnknownFacts:true` 强制）。

遇到拒绝时，按返回的 `guard` 字段处理：`no-debug` → 回第 6.3 节补 SWD；确实要烧就显式 `allowNoDebug:true`（**危险**，烧完只能靠 BOOT0 救）。

### 4.6.5 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| `probeError: probe-busy` | 探针被 VS Code 或残留 openocd 占用 | 关掉其它调试器；`stm32_doctor` 会列出残留 PID |
| `Error connecting DP / Cannot connect to target` | 供电、接线、BOOT0、探针速度 | 先降 `adapterSpeed:1000`；再查接线与 BOOT0 |
| `no ST-Link`（CubeProgrammer 后端） | 后端只认 ST-Link，你插的是 DAPLink/J-Link | 换 `backend:"openocd"` 或 `"jlink"` |

---

## 4.7 第 7 步：回读寄存器，确认真的在跑

### 4.7.1 目的

"烧录成功"不等于"程序在跑"。这一步用寄存器回读给出**不可争辩的证据**。

### 4.7.2 操作

**工具**：`stm32_regs_read`

```jsonc
{ "addresses": ["GPIOC.ODR"] }
```

等价的地址写法：`{"addresses":["0x4001100C"]}`。
只给外设名 `{"addresses":["GPIOC"]}` 会把该外设全部寄存器 dump 一遍。

### 4.7.3 应该看到什么

```
GPIOC.ODR = 0x00002000   ODR13=1
```

隔 300 ms 再读一次，`ODR13` 应在 `0` / `1` 之间翻转：

```
GPIOC.ODR = 0x00000000   ODR13=0
```

### 4.7.4 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| 两次读数完全一样 | 程序没跑到 while，或 PC13 不是这颗板子的 LED | 换 `stm32_regs_read` 读 `GPIOA/GPIOB` 全表确认板型；或用 `stm32_debug_run` 看停在哪个函数 |
| `读不到（Cannot access memory）` | 芯片在跑低功耗 / 调试口被关 | `stm32_doctor` 看 SWD 状态；必要时 BOOT0 救砖 |
| `Port busy` | 探针被占用 | 同上，释放占用 |

---

## 4.8 全流程复盘

| 步 | 动作 | 工具 | 实测量级 | 留下的证据 |
|---|---|---|---|---|
| 1 | 体检 | `stm32_doctor` | ~2 s | 四项能力 + 探针 + 端口 |
| 2 | 建工程 | `stm32_project_create` | ~2 s | 文件树 + 固件包来源 |
| 3 | 生成代码 | `stm32_generate` | 首次 130–175 s | 产物清单 + 耗时 |
| 4 | 写代码 | `stm32_code_patch` | < 1 s | 行数变化 + 备份路径 |
| 5 | 编译 | `stm32_build` | 首次 ~8 s | `file:line:col` + 体积 + `.elf` |
| 6 | 烧录 | `stm32_flash` | 2.1–2.6 s | `Programming Finished` + `Verified OK` |
| 7 | 回读 | `stm32_regs_read` | 0.4–1.3 s | `ODR13` 翻转 |

**这条链就是后面所有工作的骨架**：改代码走 4→5→6→7；改配置要先走第 6 章的 `.ioc` 事务，再 3→5→6→7。

---

## 4.9 灯没闪：五个分支

按顺序走，**每一步只改一个变量**，避免同时改两处却不知道是哪一处修好的。

### 4.9.1 分支一：代码真的进去了吗

```powershell
Select-String -Path D:\work\blink\Core\Src\main.c -Pattern "USER CODE BEGIN WHILE" -Context 0,8
```

看不到你写的 `HAL_GPIO_TogglePin` → 回 4.4 重写；看得到就进分支二。

### 4.9.2 分支二：产物是新的吗

```powershell
Get-Item D:\work\blink\build\Debug\blink.elf | Select-Object LastWriteTime, Length
```

时间不新于你改代码的时间 → 回到 4.5 重新编译（注意看 `stm32_build` 是否真的编译了，而不是"跳过"）。

### 4.9.3 分支三：烧进去的是这个产物吗

`stm32_flash` 返回里有 `elfPath`。确认它和分支二里那个 `.elf` 是同一个文件。

### 4.9.4 分支四：程序卡在哪

**工具**：`stm32_debug_run`（默认停在 `main`）

看返回的调用栈与当前位置：如果停在 `HAL_Init` 之后就异常（`HardFault_Handler`），多半是时钟配置对不上你的板子晶振（第 6.2 节改时钟）。

### 4.9.5 分支五：板子上的 LED 到底是哪个脚

不同厂家的 F103 最小系统板，LED 接法不同。用 GPIO 全表扫一遍：

```jsonc
{ "addresses": ["GPIOC", "GPIOA", "GPIOB"] }
```

看哪个 `ODR` 位在你 `HAL_Delay` 周期里翻转；或者直接读原理图（`stm32_sch_read` 只读解析 KiCad 工程）。

---

## 4.10 本章验收

| 判据 | 通过标准 |
|---|---|
| 体检 | 编译 / 烧录 / 调试三项 OK |
| 工程 | `Core/Src/main.c` 存在且含 `USER CODE` 块 |
| 代码 | 你的两行在 `WHILE` 块内，块外未变 |
| 编译 | `ok:true`，有 `.elf` 与体积数字 |
| 烧录 | 有 `Programming Finished` + `Verified OK`（或 CLI 的两条成功证据） |
| 运行 | `GPIOC.ODR` 的 `ODR13` 在翻转 |

六条全过，进入第 5 章。
