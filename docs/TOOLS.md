# 工具参考

> 适用版本 **v1.0.0**。本文由 `scripts/gen-tools-doc.mjs` 从**运行期 schema** 生成，不是手抄——所以参数名、枚举值、必填项与代码永远一致。
> 用法与场景见 [使用手册](USAGE.md)；安装见 [安装与部署手册](INSTALL.md)。

共 **43** 个工具。DSH 与 MCP 两侧**同名同参**（同一份 `tools/register-all.ts`），所以本文对两边都适用。

## 通用约定

| 约定 | 说明 |
|---|---|
| 参数 `projectDir` | 缺省 = 当前会话工作目录（MCP 侧 = 启动时的 `cwd`）。工程解析会按约定找 `program/` `firmware/` `app/` `user/` `fw/` `code/`，都没有则按深度 2 扫 `*.ioc` |
| 失败语义 | 一律 `ok:false` + 原因 + 下一步；工具链缺件会给出安装方式；探针问题给结构化 `probeError`（kind/cause/hint/evidence/retryable） |
| 只读 vs 写入 | 文档里标了「只读」的工具不写磁盘；凡是写盘的工具都先备份，且写前校验目标文件指纹 |
| 超时 | 每个工具有默认超时（5s–30min 不等，按耗时任务设定）；超时返回 `timedOut:true` + 日志尾部 |
| 证据 | 每次调用进事件总线，落盘到 `~/.stm32-forge/evidence/<日期>/<会话>/`（默认留 7 天 / 20 会话） |

## 环境与体检

先做体检再动手：缺什么、探针通不通、端口有没有被占、怎么装。

### `stm32_doctor`

STM32 环境体检（只读）：工具链版本是否齐全、是否存在残留的 openocd/gdb 进程占用探针（CMSIS-DAP / ST-Link）、gdb 端口是否被占用、构建目录与 .elf 是否就位、.ioc 是否存在致命告警（例如未启用 Serial Wire）。烧录/调试失败时先执行此项检查。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `binDirs` | array<string> | 否 | 工具链目录候选，优先于默认值/环境变量。 |
| `cubeMxRoots` | array<string> | 否 | STM32CubeMX 安装根目录候选。 |
| `port` | number | 否 | gdb 端口，默认 3333。 |
| `timeoutMs` | number | 否 | 单项版本命令超时，默认 15000。 |

### `stm32_env_install`

安装/补装 STM32 工具链（MSYS2 + arm-none-eabi-gcc / gdb-multiarch / openocd / cmake / ninja）。默认只出计划：列出装到哪、安装包多大、要做哪几步，不下载、不建目录、不写注册表、不改配置。真装必须同时给 dryRun:false 与 confirm:true；装到哪先按 targetDir > 配置 msys64 > 自动发现决定，都没有就返回 needsDecision 并建议 C:/msys64，绝不猜路径。PATH 只写用户级（HKCU\Environment，写前备份，已在其中就不重复写），不请求管理员权限。刻意不做卸载：要删就删安装目录并去掉配置里的 msys64 / binDirs。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `targetDir` | string | 否 | MSYS2 安装根目录（正斜杠绝对路径，例如 D:/msys64）；不给就从配置/自动发现里找 |
| `packages` | array<string> | 否 | 要 pacman 装的包；不给就用默认的 5 个工具链组件 |
| `dryRun` | boolean | 否 | 默认 true：只出计划。必须是 false 才可能真装（且还要 confirm:true） |
| `confirm` | boolean | 否 | 确认真的动磁盘/网络/注册表；默认 false |
| `writePath` | boolean | 否 | 是否把 <msys64>/ucrt64/bin 追加到用户级 PATH；默认 true（失败不致命） |
| `foreground` | boolean | 否 | true = 同步等装完再返回；默认后台 job（用 job_output 看进度） |
| `timeoutMs` | number | 否 | 下载/解压/pacman 单步超时，默认 15 分钟 |

### `stm32_route_plan`

评估一个具体工程该走 HAL（.ioc + CubeMX 生成）还是寄存器（手写 main.c）：按这句需求逐个外设给出开发代价与出错风险，并对工具链缺件分流（pacman 能补的 vs 只能人装的 CubeMX/固件包）。必须绑具体工程与一句需求；不做通用对照表。只读：不写盘、不改 .ioc。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `requirement` | string | 是 | 一句话说清要做什么，例如「按键控制 LED，串口每秒打印状态」。识别外设靠这句话。 |
| `peripherals` | array<string> | 否 | 显式点名的外设（可选），例如 ["usart-poll", "tim-pwm", "adc-single"] 或中文「串口」「PWM」。 |
| `projectDir` | string | 否 | 工程根目录；缺省为会话工作目录。 |
| `mcu` | string | 否 | 芯片型号，例如 STM32F103C8T6；缺省取 .ioc 里的 Mcu.CPN。 |
| `envCheck` | `block` \| `warn` \| `off` | 否 | 工具链检查档位：block（默认，缺件时明确返回）／warn（仅警告）／off（不检查）。 |

### `stm32_download`

只下载 STM32 相关安装包，不执行安装器。component=jlink 时从 SEGGER 官方直链下载并校验 SHA256；component=cubemx / cubeprogrammer 默认只返回 ST 官方下载页（需要 myST 登录/许可），也可把已下载的 file 路径传进来只做校验。默认 dryRun:true 只出计划；真正下载/打开官方页要 dryRun:false + confirm:true。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `component` | `jlink` \| `cubemx` \| `cubeprogrammer` | 是 | 要下载/校验的组件。 |
| `dryRun` | boolean | 否 | 默认 true：只返回计划，不下载、不打开页面。 |
| `confirm` | boolean | 否 | dryRun:false 时必须为 true 才下载或打开官方页。 |
| `file` | string | 否 | 用户已下载的安装包路径；只校验，不复制、不执行。 |
| `outDir` | string | 否 | 覆盖下载目录（默认 %LOCALAPPDATA%\dsh-stm32\downloads）。 |
| `openPage` | boolean | 否 | manual 模式是否打开官方页，默认 true；只有 confirm:true 才执行。 |
| `timeoutMs` | number | 否 | 下载超时，默认 600000 ms。 |

## 工程

建工程、看工程事实、打包工程。

### `stm32_project_create`

空目录 → 可编译的 STM32 工程骨架。route=hal（默认）：拷 CMake 工程文件、链接脚本、.ioc 与 .vscode，并从本机 CubeMX 固件包复制 Drivers/、startup、system（Core/ 的 C 源还要 stm32_generate 生成，要 CubeMX）。route=register：不用 CubeMX、不用固件包，CMSIS 设备头与启动文件从下载缓存取（第一次联网、之后复用），直接给出寄存器版 main.c，建完即可编译（需要 gcc/cmake/ninja）。寄存器版按内置资源 chips.json 覆盖 21 族：C0/F0/F1/F2/F3/F4/F7/G0/G4/H5/H7/L0/L1/L4/L4+/L5/U0/U3/U5/WBA/WL（时钟留复位默认，按族生成 GPIO；其余族会明确拒绝而不是猜文件名）。目标目录非空时默认拒绝…

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `targetDir` | string | 是 | 新工程目录（可以是还不存在的路径）。 |
| `route` | `hal` \| `register` | 否 | hal（默认，要 CubeMX 固件包）或 register（寄存器版，不要 CubeMX） |
| `projectName` | string | 否 | 工程名（C 标识符）；缺省取目录名。 |
| `mcu` | string | 否 | 芯片型号，例如 STM32F103C8T6 / STM32F401CBU6 / STM32G431CBT6（两条路线都吃）。route=hal：决定启动文件、设备宏与链接脚本（按 <DeviceId>_FLASH.ld 命名），缺省 STM32F103C8T6；route=register：从内置资源 chips.js… |
| `family` | string | 否 | 只给族时写这里，例如 F1。route=register 需要芯片级启动文件名，所以只给族且不给 mcu 时会拒绝（同一族不同 line 的启动文件不同）；route=hal 给族即可。 |
| `firmwarePackage` | string | 否 | CubeMX 固件包目录名，默认 STM32Cube_FW_F1_V1.8.7（只 route=hal 用）。 |
| `cubeMxRoots` | array<string> | 否 | STM32CubeMX 安装根目录候选（固件包在 <root>/Repository 下）；缺省用默认值/环境变量（只 route=hal 用）。 |
| `envCheck` | `block` \| `warn` \| `off` | 否 | 工具链检查：block 缺件就拒绝（默认）、warn 只警告、off 不检查 |
| `overwrite` | boolean | 否 | 目标目录非空时是否继续（默认 false）。 |

### `stm32_project_export`

把工程打成一个 zip（默认放在工程同级 <工程名>-export.zip）：排除 build/、.stm32-forge/、node_modules/、.git/，因为 build 里的缓存记着本机绝对路径，带过去会让对方 cmake 静默复用旧缓存；可选 includePrebuilt 把 build 里的 elf/hex/bin 拷进包内 prebuilt/（拿到就能烧），并自动写一份包内 README（怎么编译、build 为什么不在）。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `outDir` | string | 否 | zip 输出目录；缺省为工程目录的上一级。 |
| `includePrebuilt` | boolean | 否 | 把编译产物（elf/hex/bin）拷进包内 prebuilt/；默认 false（只带源码）。 |
| `readme` | boolean | 否 | 是否自动写包内 README（怎么编译、build/ 为什么不在）；默认 true。 |

### `stm32_project_card`

工程事实卡：read 读 dsh/mcu.json（别的会话/插件写的也读，未知字段保留）、write 采集事实并写盘、refresh = 重新采集并对比旧卡给出变化。卡片内容：芯片/Flash/RAM/时钟/调试口/引脚/外设/中断、构建系统种类与工程文件、产物与镜像体积、以及**人话能力清单**（串口通信、I2C 总线、PWM…，每条带 .ioc 键或源码调用作证据）。工具链无关，换模型/换会话不必重新猜。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前会话工作目录。 |
| `action` | `read` \| `write` \| `refresh` | 否 | 默认 refresh（采集 + 写盘 + 对比旧卡）。 |
| `file` | string | 否 | 卡片文件；缺省 <工程>/dsh/mcu.json。 |

### `stm32_layout_fix`

检查并把工程结构与配置文件归位：工作区索引应在 <工作区>/.stm32-forge/workspace.conf，工程描述应在工程根的 dsh-stm32.conf（ioc/build 相对工程根）。默认只报计划，apply=true 才改文件，改动前备份成 .bak。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工作区或工程目录；缺省为会话工作目录。 |
| `apply` | boolean | 否 | true 才真正改文件；默认只规划。 |

### `stm32_board_info`

MCU 事实文件：把 .ioc 里的事实（型号、封装、时钟、调试口、引脚、外设、中断数）写成 <工程>/dsh/mcu.json，给别的插件或脚本读；默认只回事实，`write: true` 才落盘。文件带 .ioc 的 sha256 指纹，改过 .ioc 后要重新生成。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前调试会话的工程。 |
| `write` | boolean | 否 | true 才写进 <工程>/dsh/mcu.json；默认只回事实。 |
| `file` | string | 否 | 覆盖输出路径（相对工程根）；缺省 dsh/mcu.json。 |

## .ioc 配置（事务）

看 → 出计划 → 落盘 → 让 CubeMX 自己验证。四步不可跳。

### `stm32_ioc_inspect`

只读解析 STM32CubeMX 的 .ioc：MCU 型号、引脚/信号/GPIO 标签、使能的外设与中断、时钟树频率、工程设置（工具链/落位/KeepUserCode/CoupleFile）。会给出风险提醒，尤其是「没启用 Serial Wire 调试口会生成 SWJ_DISABLE 导致烧录后连不上」。不写盘、不起进程。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `iocPath` | string | 否 | 显式 .ioc 路径（相对路径按 projectDir 解析）；缺省在 projectDir 里找唯一的 *.ioc。 |

### `stm32_ioc_plan`

改 STM32CubeMX .ioc 的第一步：只读源文件、算出逐键 diff 与源 SHA-256，返回 planId，不写盘。支持 peripherals(启用外设预设：USART/TIM PWM/ADC，自动写引脚 Mode+Signal 与 IPParameters)/entries(设键)/unset(删键)/pins(加 GPIO 引脚，可配开漏/初始电平/EXTI)/interrupts(打开 NVIC 中断)/serialWire(补 Serial Wire 调试口)/clock(改时钟：targetHz 就近或 pllMul 定点，自动重算整套 RCC 派生键并给逐外设频率与 UART 波特率误差)。确认 diff 之后必须用 stm32_ioc_apply({planId}) 才真正写入。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `iocPath` | string | 否 | 显式指定 .ioc（相对工程目录）；默认找工程里唯一的 *.ioc。 |
| `entries` | array<object> | 否 | 直接设置/新增的键，例如 RCC.SYSCLKSource。 |
| `unset` | array<string> | 否 | 要删除的键。 |
| `pins` | array<object> | 否 | 新增 GPIO 引脚（会重写 Mcu.PinN / Mcu.PinsNb 并校验芯片引脚表）。 |
| `interrupts` | array<string> | 否 | 打开中断（写 NVIC.<名字>_IRQn，9 段 true:pre:sub:false:false:true:true:true:true）。名字用外设实例（USART1、TIM2）或 EXTI 组（EXTI9_5），带不带 _IRQn 都认；名字会按 db 实例 / SVD 中断表校验。 |
| `peripherals` | array<object> | 否 | 启用外设（预设键集）：一次写全引脚 Mode/Signal、Mcu.IPn、<ip>.IPParameters。内置：USART1/2/3、TIM2/3/4（CH1 PWM）、ADC1/ADC2（IN1-PA1）。为什么需要：CubeMX 靠引脚 Mode+Signal 推导外设，只写 USART1.VirtualMo… |
| `serialWire` | boolean | 否 | 确保 PA13/PA14 是 Serial Wire，并清掉 No_Debug（VP_SYS_VS_ND）残留。 |
| `clock` | object | 否 | 改时钟：给 targetHz 就近取最接近的合法档（不可达时报告明写「不可达，已选 X MHz」），或给 pllMul 定点；只会重算 RCC 的派生键，不动引脚。 |

### `stm32_ioc_apply`

改 .ioc 的第二步：把 stm32_ioc_plan 生成的计划真正写入（核对源文件与候选文件 SHA-256 → 备份到 .stm32-forge/backups/ → 原子替换）。传 rollbackFrom 则是回滚：把某次备份的 .ioc 写回去。写完后用 stm32_generate 让 CubeMX 按新配置重写非 USER CODE 区。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `planId` | string | 否 | stm32_ioc_plan 返回的 planId（apply 必填）。 |
| `rollbackFrom` | string | 否 | 回滚：.stm32-forge/backups/ 下某次备份的 .ioc 路径（绝对或相对工程目录）。 |

### `stm32_ioc_verify`

由 CubeMX 自身诊断一份 .ioc：把 .ioc 复制到 .stm32-forge/verify/ 后用无头脚本 config load + config save 写回「CubeMX 的理解结果」，再对比出「哪些外设被静默丢弃、引脚信号被规范成什么、CubeMX 补了哪些 SH 共享信号块、计划生成哪些 MX_*_Init」，并给出缺失项提示。实测一次 100–180 s（load 约需 98 s，保存完成后进程有时不退出，按日志里的 SaveConfig 判定），不生成代码、不改动工程 .ioc。改完 .ioc 却不生效、或生成结果缺少某个外设时用该工具定位。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `iocPath` | string | 否 | 显式 .ioc 路径（相对路径按 projectDir 解析）；缺省在 projectDir 里找唯一的 *.ioc。 |
| `timeoutMs` | number | 否 | 超时毫秒数，默认 180000。 |

## 代码生成与修改

生成代码（搬回 USER CODE）与只写 USER CODE 的补丁。

### `stm32_generate`

用 STM32CubeMX 无头模式（java -jar STM32CubeMX.exe -q）按 .ioc 生成代码，并把产物从 Src/Inc 落位到工程的 Core/Src、Core/Inc；目标文件已存在时搬运 USER CODE 区内容，覆盖前备份到 .stm32-forge/backups。默认后台运行（首次 3–4 分钟），返回 jobId，用 job_output 看进度；foreground=true 则同步返回完整报告。dryRun=true 只生成不改工程（CubeMX 仍会写 Src/Inc）。skipIfUnchanged（默认 true）让 .ioc 没变时直接复用上次产物、跳过 CubeMX；thirdpartyPacks=auto 在没有 X-CUBE 扩展包的工程里生成期间临时停放第三方包索引（省约 25 s，结束自动还原）。只改 USER CODE、不动…

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录（含 .ioc 与 CMakeLists.txt）；缺省为当前工作目录。 |
| `iocPath` | string | 否 | 显式指定 .ioc 路径；缺省在工程根目录里找唯一的 *.ioc。 |
| `layout` | `auto` \| `coupled` \| `per-ip` | 否 | 生成布局。auto 按现有 Core/Src/main.c 的 USER CODE 标签推断；coupled 把外设初始化并入 main.c（ST 默认工程）；per-ip 每外设一对 .c/.h。 |
| `dryRun` | boolean | 否 | 只跑 CubeMX 并给出落位计划，不改动 Core/**。 |
| `skipIfUnchanged` | boolean | 否 | 默认 true：.ioc、CubeMX 版本、布局都没变且产物 hash 全部一致时直接复用上次结果，不跑 CubeMX（3–4 分钟 → 0 s）。传 false 强制重新生成。 |
| `thirdpartyPacks` | `auto` \| `keep` | 否 | 第三方包索引（~/.stm32cubemx/thirdparties/pdsc）策略。auto（默认）= .ioc 没有 X-CUBE/第三方包时生成期间临时停放，省约 25 s，结束后自动还原；keep = 始终原样加载。 |
| `foreground` | boolean | 否 | 同步执行并返回完整报告（默认 false，走后台 job）。 |
| `cubeMxRoots` | array<string> | 否 | STM32CubeMX 安装根目录候选，优先于默认值/环境变量。 |
| `envCheck` | `block` \| `warn` \| `off` | 否 | 工具链检查：block 缺件就拒绝（默认）、warn 只警告、off 不检查 |
| `timeoutMs` | number | 否 | 超时毫秒数，默认 1800000（30 分钟）。冷启动首次建索引实测 8–12 分钟，10 分钟会把正常的一轮判成超时。 |

### `stm32_code_patch`

把 C 代码写进某个文件的 USER CODE 块（BEGIN 与 END 标记之间），块外字节原样保留；块不存在就失败并列出可用标签。写入前自动备份到 .stm32-forge/backups，写完请接着 stm32_build。replace 替换块内全部内容，append 追加到块尾。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `file` | string | 是 | 相对工程目录的源文件，例如 Core/Src/main.c。 |
| `block` | string | 是 | USER CODE 标签，例如 3、WHILE、Init、Private variables。 |
| `code` | string | 是 | 要写入的 C 代码（不含 USER CODE 标记行）。 |
| `mode` | `replace` \| `append` | 否 | replace（默认）替换块内内容；append 追加到块尾。 |

## 构建

cmake / keil 两条路线，诊断归一化 + 归类 + 体积快照。

### `stm32_build`

编译 STM32 工程：用 cmake --build 驱动工程自己的构建目录（自动从 CMakePresets.json / build/*/CMakeCache.txt 推断，优先 Debug），返回错误行（file:line:col）、警告数、FLASH/RAM 占用与 .elf 路径。默认后台 job；foreground=true 同步返回。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `buildDir` | string | 否 | 显式构建目录；缺省自动推断（优先含 Debug 的 preset 目录）。 |
| `target` | string | 否 | 只构建某个 CMake target（例如 demo.elf）；keil 后端时是 Keil 的目标名。 |
| `backend` | `cmake` \| `keil` \| `auto` | 否 | 构建后端：cmake（默认，GCC + CMake/Ninja）/ keil（Keil MDK 的 UV4 命令行，需要本机装了 Keil）/ auto（工程里有 .uvprojx 且没有 CMakeLists.txt 时走 keil）。 |
| `clean` | boolean | 否 | 先 clean 再编译（全量，慢）。 |
| `reconfigure` | boolean | 否 | 构建缓存（CMakeCache.txt）与当前工程不匹配时，先清掉缓存重新配置再编译；默认 false 只在报告里说明。 |
| `artifacts` | array<`elf` \| `hex` \| `bin`> | 否 | 编译成功后额外转出的产物格式（默认只有 elf）：hex 给产线烧录器 / CubeProgrammer，bin 给串口 ISP 与 OTA 镜像。转换失败不判编译失败，只写 warning。 |
| `foreground` | boolean | 否 | 同步返回完整报告（默认 false，走后台 job）。 |
| `binDirs` | array<string> | 否 | 工具链目录候选，优先于默认值/环境变量。 |
| `envCheck` | `block` \| `warn` \| `off` | 否 | 工具链检查：block 缺件就拒绝（默认）、warn 只警告、off 不检查 |
| `timeoutMs` | number | 否 | 超时毫秒数，默认 300000（5 分钟）。 |

## 烧录

openocd / cubeprogrammer / jlink 三条后端，烧前过三道门禁。

### `stm32_flash`

只烧录不调试，烧完复位运行并立刻释放探针（不拉调试会话、不停在 main）。后端三选一（backend）：auto（默认）= openocd 先烧、失败再试 STM32CubeProgrammer CLI；openocd = 只用 openocd；cubeprogrammer = 直接用 CLI（只认 ST-LINK，不依赖 openocd 的 target/flash 脚本——H5/WBA/WB0/WL3 只能走该后端）。烧录前过三道门禁：工具链缺件直接拒（cubeprogrammer 后端不看 openocd）；.ioc 没启用 Serial Wire 也拒（会把 SWD 烧失联，确实要烧带 allowNoDebug=true）；这颗芯片有 rm-topics 主题清单但 facts 机检没过同样拒（allowUnknownFacts=true 强制）。openocd 路径按 USB …

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `elfPath` | string | 否 | 显式指定要烧的 .elf；缺省从构建目录推断。 |
| `buildDir` | string | 否 | 显式构建目录；缺省自动推断（优先 Debug）。 |
| `configFile` | string | 否 | openocd 配置文件（相对工程目录）；缺省查找 openocd.cfg。指定且该文件存在时以其为准：不按探针修改 interface，也不自动切换 interface 重试。 |
| `iocPath` | string | 否 | SWD 守卫检查的 .ioc（工程存在多个 .ioc 时由此参数指定）。 |
| `adapterSpeed` | number | 否 | adapter speed（kHz）；连接失败时可降至 1000 或 100。openocd 与 CubeProgrammer 回退路径均使用该值。 |
| `timeoutMs` | number | 否 | 超时毫秒数，默认 120000。 |
| `allowNoDebug` | boolean | 否 | .ioc 里没有 Serial Wire 时是否仍然烧录（默认 false：拒绝，避免烧掉 SWD）。 |
| `allowUnknownFacts` | boolean | 否 | 芯片存在 rm-topics 主题清单（已记录已知问题）但 facts 语义未通过机检时，是否仍然烧录（默认 false：拒绝）。 |
| `binDirs` | array<string> | 否 | 工具链目录候选，优先于默认值。 |
| `backend` | `auto` \| `openocd` \| `cubeprogrammer` \| `jlink` | 否 | 烧录后端：auto（默认，openocd 失败后由 CubeProgrammer CLI 回退）/ openocd（只用 openocd）/ cubeprogrammer（直接走 STM32_Programmer_CLI，只认 ST-LINK）/ jlink（SEGGER Commander，需要本机装了 J-Link… |
| `device` | string | 否 | jlink 后端专用：目标芯片（例如 STM32F103C8）。缺省从 .ioc 的 Mcu.CPN 读。 |
| `speedKHz` | number | 否 | jlink 后端专用：接口速度 kHz（默认 4000）。 |
| `envCheck` | `block` \| `warn` \| `off` | 否 | 工具链检查：block 缺件就拒绝（默认）、warn 只警告、off 不检查 |

### `stm32_debug_run`

烧录后想看一眼再走：起 openocd + gdb 连上目标，在 breakAt（默认 main）停住，抓寄存器/调用栈/局部变量，然后 monitor reset run + detach 让芯片继续跑并释放探针。不写 Flash、不常驻会话。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `elfPath` | string | 否 | 显式 .elf；缺省从构建目录推断。 |
| `buildDir` | string | 否 | 显式构建目录；缺省自动推断（优先 Debug）。 |
| `breakAt` | string | 否 | 断点位置，默认 main；none 表示只连上读现状不停。 |
| `preCommands` | array<string> | 否 | 在 break 之后、continue 之前执行的 gdb 命令。 |
| `breakpoints` | array<string> | 否 | 额外断点（和 breakAt、preCommands 一起算硬件断点预算）："main"、"HAL_Delay"、"watch:g_count"（观察点）。F1 上限 6 个硬件断点 / 4 个观察点，超了会在起 openocd 之前直接失败并说明删哪个。 |
| `port` | number | 否 | gdb 端口；缺省 3333，占用则顺延。 |
| `configFile` | string | 否 | openocd 配置文件（相对工程目录）。 |
| `adapterSpeed` | number | 否 | adapter speed（kHz）。 |
| `timeoutMs` | number | 否 | gdb 超时，默认 45000。 |
| `binDirs` | array<string> | 否 | 工具链目录候选。 |
| `envCheck` | `block` \| `warn` \| `off` | 否 | 工具链检查：block 缺件就拒绝（默认）、warn 只警告、off 不检查 |

## 调试

会话、断点、内存、反汇编、栈、符号。

### `stm32_debug_session`

显式开启长调试会话（租约：空闲 90 s、总上限 10 min），常驻进程只有 openocd，随后用 stm32_debug_eval 读取变量/寄存器/栈。turn 结束（agent 输出结束、等待用户回复）时自动关闭，保证在 VS Code 里随时可按 F5。短任务直接使用 stm32_debug_run，该工具在单次调用内开启并关闭会话。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为当前工作目录。 |
| `elfPath` | string | 否 | 调试符号 .elf；缺省自动找 build/<preset>/*.elf。 |
| `port` | number | 否 | gdb server 端口；缺省 3333，占用则顺延。 |
| `adapterSpeed` | number | 否 | adapter speed（kHz）。 |
| `configFile` | string | 否 | openocd 配置文件（相对工程目录）。 |
| `idleTtlMs` | number | 否 | 空闲超时毫秒数，默认 90000。 |
| `hardTtlMs` | number | 否 | 总时长上限毫秒数，默认 600000。 |
| `reset` | `none` \| `halt` \| `run` | 否 | 起会话时对目标做什么，默认 none（不动芯片）。 |
| `breakpoints` | array<string> | 否 | 这次会话打算用的断点（"main"、"watch:g_count"）：起会话之前先按芯片预算校验，F1 上限 6 个硬件断点 / 4 个观察点，超了不占探针直接失败。 |
| `binDirs` | array<string> | 否 | 工具链目录候选。 |
| `envCheck` | `block` \| `warn` \| `off` | 否 | 工具链检查：block 缺件就拒绝（默认）、warn 只警告、off 不检查 |

### `stm32_debug_eval`

在调试会话里执行 gdb 命令（例如 "print g_led_blink_count"、"info registers pc"、"bt"、"x/4xb 0x20000000"）。B3 起没有会话时会先起一个（空闲 90 s 自动关、turn 结束也关）并复用该会话的 gdb server，不重复起 openocd。P3 起首次 eval 会启动一个常驻 gdb MI 进程（--interpreter=mi2）：断点/变量/栈跨调用保留，单条命令约 20–70 ms；MI 连不上（比如 VS Code 正连着）才退回每次 gdb -batch 的老路径（约 1.5 s）。continue/next/step/si/ni 走 MI 的 -exec-*（si/ni 是单指令步进），会等 *stopped 报「停在哪」（3 s 窗口）；目标在跑时下条命令先 -exec-interrupt 停下，…

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `commands` | array<string> | 否 | gdb 命令列表，例如 ["info registers pc sp", "bt"]。 |
| `expression` | string | 否 | 单个表达式，等价于 commands:["print <expression>"]。 |
| `keepHalted` | boolean | 否 | true = 结束时不要 resume（默认会 resume，让芯片继续跑）。 |
| `timeoutMs` | number | 否 | 单次 gdb 超时毫秒数，默认 30000。 |

### `stm32_debug_stop`

立刻关闭调试会话并释放探针（turn 结束时同样自动关闭；显式关闭更可靠，例如需要在 VS Code 里按 F5 之前）。

参数：无。

### `stm32_breakpoint`

断点管理（走当前调试会话）：list 列出现有断点（含命中次数）、add 设置断点（location 可是函数名/文件:行/地址，temporary=true 为 tbreak）、remove 删一个（id）、clear 全删。硬件断点预算（F1：6 个断点 / 4 个观察点）由会话在设置前校验，超限直接拒绝而不是让 gdb 报 Cannot insert。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `action` | `list` \| `add` \| `remove` \| `clear` | 否 | 默认 list。 |
| `location` | string | 否 | action=add 的位置：函数名、源文件:行、或 0x 地址。 |
| `id` | string | 否 | action=remove 的断点号。 |
| `temporary` | boolean | 否 | action=add 时用 tbreak（命中一次即删）。 |

### `stm32_memory`

读目标内存（走当前调试会话的 gdb）：address 必填（0x 开头），count 默认 16，width 默认 b（b/h/w/g），format 默认 x（x/d/u/t）。返回按行解析好的字节与 ASCII，不是 gdb 原文；解析不了的部分放在 raw。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `address` | string | 是 | 起始地址，例如 0x20000000 或 0x08000000。 |
| `count` | string | 否 | 读取多少个单元（默认 16，最大 256）。 |
| `width` | `b` \| `h` \| `w` \| `g` | 否 | 单元宽度：字节/半字/字/双字，默认 b。 |
| `format` | `x` \| `d` \| `u` \| `t` | 否 | 显示格式：十六进制/十进制/无符号/二进制，默认 x。 |

### `stm32_disasm`

反汇编（走当前调试会话）：给 symbol 就反汇编整个函数，给 start+end 就反汇编区间，都不给就 x/10i $pc 看当前位置。每行带源码行（有符号时）与所属符号。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `symbol` | string | 否 | 函数名，例如 main。 |
| `start` | string | 否 | 起始地址（与 end 成对使用）。 |
| `end` | string | 否 | 结束地址（不含）。 |
| `count` | string | 否 | 不给区间时从 $pc 起反汇编多少条（默认 10，最大 64）。 |

### `stm32_stack`

调用栈（走当前调试会话）：bt 或 bt full。每一帧给出帧号、函数、参数、源码位置，并把裸地址翻成 main+0x1c。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `full` | boolean | 否 | true = bt full（带局部变量，输出大）。 |
| `limit` | string | 否 | 最多保留多少帧（默认 32）。 |

### `stm32_symbols`

解析工程里的符号表（.map 优先，其次 .elf/.axf）：summary=体积与最大的符号、list=按名字查、lookup=按地址反查函数。不需要装 arm-none-eabi-nm；地址用 0x 开头。栈回溯里的 `0x08000c4c in ??` 就用 lookup 翻译。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程目录；缺省用当前会话工作目录。 |
| `file` | string | 否 | 直接指定 .map/.elf/.axf；给了就不再搜索工程目录。 |
| `action` | `summary` \| `list` \| `lookup` | 否 | 默认 summary。 |
| `query` | string | 否 | action=list 时的符号名（先精确匹配，再子串）。 |
| `address` | string | 否 | action=lookup 时的地址，例如 0x08000c4c。 |
| `limit` | string | 否 | 最多返回多少个符号（默认 20，最大 200）。 |

## 寄存器与监视

读寄存器（带位域）、登记表达式采样、装硬件观察点。

### `stm32_regs_read`

读 STM32 内存映射寄存器：addresses 每项可以是物理地址（0x4001100C / GPIOC_ODR=0x4001100C 这种）、符号名（GPIOC.ODR / GPIOC->ODR / RCC.CR），或只给外设名（GPIOC = 把该外设的寄存器整体 dump 一遍，最多 64 个）。有 SVD（随插件内置，profile=full 也随包安装）时每条样本带规范化名 name 与置位位域 fields；没有 SVD 时自动退回纯地址读，只是没有名字/位域。复用常驻调试会话的 openocd（B3：Tcl RPC 直读，毫秒级；没有会话就先起一个并保留到租约到期），halt → mdw → resume 不复位芯片；Tcl 不可用时回退 gdb。用来自证固件在跑（例如看 ODR 位在翻转）。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录（用于找 openocd.cfg 与 .ioc 里的型号）；缺省为当前工作目录。 |
| `addresses` | array<string> | 是 | 要读的寄存器，每项可以是：物理地址（0x4001100C，可带或不带 0x）、符号名（GPIOC.ODR、GPIOC->ODR、RCC.CR），或外设名（GPIOC = dump 该外设全部寄存器）。 |
| `configFile` | string | 否 | openocd 配置文件（相对工程目录；新起会话时生效）。 |
| `adapterSpeed` | number | 否 | adapter speed（kHz；新起会话时生效）。 |
| `timeoutMs` | number | 否 | 超时毫秒数，默认 30000。 |
| `binDirs` | array<string> | 否 | 工具链目录候选。 |
| `envCheck` | `block` \| `warn` \| `off` | 否 | 工具链检查：block 缺件就拒绝（默认）、warn 只警告、off 不检查 |

### `stm32_watch`

变量监视与硬件观察点。action=add 登记表达式（kind=value 每次 sample 求值；kind=write/read/access 装真正的硬件观察点，F1 只有 4 个数据比较器，与硬件断点共用）；action=sample 把目标停下读一遍、给与上次的差值、再按原状态放回去；action=list/remove/clear 管理登记表。值监视项每次 sample 都会求值，观察点是被动拦截（命中时由 gdb 报停）。会话关闭时登记表随之清空。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `action` | `add` \| `sample` \| `list` \| `remove` \| `clear` | 否 | 要做什么，默认 list（看登记表）。 |
| `expressions` | array<string> | 否 | action=add 要监视的表达式，例如 g_tick_1k、g_adc_dma[0]、*(unsigned int *)0x4001100C。 |
| `kind` | `value` \| `write` \| `read` \| `access` | 否 | action=add 的类型：value（默认，采样求值）、write（写观察点）、read（读观察点）、access（读写观察点）。 |
| `ids` | array<number> | 否 | action=remove 要删的 id（action=list 里能看到）。 |
| `timeoutMs` | number | 否 | 单条求值/装观察点的超时毫秒数，默认 20000。 |
| `resume` | boolean | 否 | 采样时目标原本在跑：采完是否放回去（默认 true）。 |

## 运行时通道

串口与 RTT。

### `stm32_serial`

STM32 串口（仅 Windows，P1）：列端口 / 打开 / 读输出 / 发一行 / 发一行并等回包 / 看状态 / 关端口。常驻 PowerShell 桥（System.IO.Ports），没有 UI，全程 AI 可调用；单会话（一个进程同时只开一个口）。默认 115200 8N1、无流控、DTR/RTS 不拉高、UTF-8、自动补 CRLF；按 USB 序列号记住端口参数，换 COM 号也能复用。turn 结束时默认自动关（persist=true 除外）。典型用法：先 list 找 COM 号，再 open，然后 read（给上次的 nextCursor 就只拿新行）或 transact（等 OK/ERROR）。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `action` | `list` \| `open` \| `read` \| `send` \| `transact` \| `status` \| `close` | 是 | list=列端口；open=打开端口（单会话）；read=读串口输出（给 cursor 就只返回新行）；send=发一行；transact=发一行并等回包（until 是正则）；status=看会话/桥状态；close=关端口 |
| `port` | string | 否 | COM 号，例如 COM3（open 省略时用 serial.json 里上次成功的端口） |
| `text` | string | 否 | send/transact 要发的文本（不含自动补的换行） |
| `hex` | string | 否 | 要发的字节（十六进制，例如 "48 65 6C"）；和 text 二选一，按会话编码解成文本后发送 |
| `raw` | boolean | 否 | true = 原样发，不补换行（默认 false） |
| `until` | string | 否 | transact 期望出现的行（正则，例如 "OK\|ERROR"）；不给就只等 timeoutMs 收尾 |
| `cursor` | number | 否 | read 的增量起点（上次返回的 nextCursor）；不给就读最新尾部 |
| `sessionId` | string | 否 | 显式指定会话 id（一般不用：单会话，省略就是当前那个） |
| `baudRate` | integer | 否 | 波特率 50…4000000，默认 115200 |
| `dataBits` | `5` \| `6` \| `7` \| `8` | 否 | 数据位 5…8，默认 8 |
| `stopBits` | `1` \| `1.5` \| `2` | 否 | 停止位，默认 1 |
| `parity` | `none` \| `odd` \| `even` \| `mark` \| `space` | 否 | 校验位，默认 none |
| `flow` | `none` \| `xonxoff` \| `rtscts` | 否 | 流控，默认 none（STM32 板子一般不用） |
| `dtr` | boolean | 否 | 打开时把 DTR 拉低（默认 false；有的板子拉高会复位） |
| `rts` | boolean | 否 | 打开时把 RTS 拉低（默认 false） |
| `encoding` | `utf8` \| `ascii` \| `latin1` | 否 | 文本编码，默认 utf8 |
| `newline` | `crlf` \| `lf` \| `none` | 否 | send 自动补的换行，默认 crlf |
| `timeoutMs` | integer | 否 | 读/等回包超时（ms）0…30000，默认 1000 |
| `maxLines` | integer | 否 | read 一次最多返回多少行 1…2000，默认 200 |
| `maxBytes` | integer | 否 | read 一次最多读多少字节 256…1048576，默认 65536 |
| `idleTimeoutMs` | integer | 否 | 多久没人碰就自动放口（ms）0…86400000，0 = 不自动关，默认 600000 |
| `persist` | boolean | 否 | true = 会话跨 turn 保留（默认 false：turn 结束就关） |

### `stm32_rtt`

RTT（Real Time Transfer）：start 启动 openocd 的 rtt 通道并给出 TCP 端口；dump 读取一段时间的记录（级别过滤/条数截断）；follow 连续读取一段（只保留最新 N 条，并读取固件侧 s_dropped 丢帧计数，用于确认是否发生丢帧）；stop 关闭通道（由 start 自行创建的调试会话一并释放、探针归还）；status 查看状态。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `action` | `start` \| `dump` \| `follow` \| `stop` \| `status` | 是 | start（起 RTT）/ dump（读一段记录）/ follow（持续读一段，只留最新 N 条，顺带读固件侧丢帧数）/ stop（停）/ status（看状态） |
| `projectDir` | string | 否 | 工程目录；缺省取会话工作目录 |
| `addr` | string | 否 | RTT 控制块起始地址（十六进制，例如 0x20000000）；action=start 必填 |
| `size` | number | 否 | 控制块预留字节数，默认 1024 |
| `banner` | string | 否 | 控制块标识（openocd rtt setup 的第三个参数）；一般不用填 |
| `rttPort` | number | 否 | RTT 通道的 TCP 端口，默认 9090 |
| `seconds` | number | 否 | 采集窗口（秒）：dump 默认 3（0.2..60），follow 默认 10（0.2..300） |
| `level` | number | 否 | dump 保留到哪一级：1=error 2=warn 3=info 4=debug（默认 4，全要） |
| `maxRecords` | number | 否 | dump 最多返回多少条，默认 200 |
| `timeoutMs` | number | 否 | Tcl 往返 / 连通道的超时毫秒数 |
| `binDirs` | array<string> | 否 | 工具链目录候选（覆盖默认搜索路径） |
| `envCheck` | `block` \| `warn` \| `off` | 否 | 工具链检查：block 缺件就拒绝（默认）、warn 只警告、off 不检查 |

## 原理图（只读）

KiCad 10 工程只读解析，可与 .ioc 对账。

### `stm32_sch_read`

读 KiCad 10 原理图（.kicad_sch，文件版本 20260306）：图纸树、元件与引脚网络、网络表、模块框图（按功能模块聚合：主控、NFC 天线与标签、光检测、供电、调试接口、按键，模块之间按总线类型连线，不逐元件罗列）。只读，不写盘；接 PCB 对账与 .ioc 对照用 stm32_sch_check。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为会话工作目录。 |
| `rootFile` | string | 否 | 入口 .kicad_sch 路径；缺省按 .kicad_pro 同名文件推断。 |
| `includeComponents` | boolean | 否 | 是否列出元件明细（含每个引脚的当前网络）；默认 false，只给主控。 |
| `includeNets` | boolean | 否 | 是否列出网络明细；默认 false，只给数量。 |

### `stm32_sch_pins`

列出主控每个引脚的当前网络，并从 CubeMX 器件库里给出复用候选（按与网络名的吻合度排序）。写 .ioc 前用它确认引脚用途；只读。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为会话工作目录。 |
| `rootFile` | string | 否 | 入口 .kicad_sch 路径；缺省按 .kicad_pro 同名文件推断。 |
| `cubeMxRoots` | array<string> | 否 | CubeMX 安装根目录候选。 |

### `stm32_sch_check`

检查 KiCad 原理图：调试口/电源/BOOT0 是否接好、元件缺值、网络冲突；可同时对 PCB 做连通性对账、对 .ioc 做引脚对照。只读。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为会话工作目录。 |
| `rootFile` | string | 否 | 入口 .kicad_sch 路径；缺省按 .kicad_pro 同名文件推断。 |
| `pcbFile` | string | 否 | 同工程的 .kicad_pcb 路径；缺省不对比。 |
| `iocFile` | string | 否 | 同工程的 .ioc 路径；缺省不对比。 |
| `severity` | `all` \| `warning` \| `error` | 否 | 只返回不低于该级别的发现；默认 all。 |

### `stm32_sch_review`

一键评审原理图：读图 → 规则检查 → 与 .ioc 对账 → 生成 .ioc 配置草案，给出一个总判据（有 error 即不通过）与需要人决策的清单。只读。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为会话工作目录。 |
| `rootFile` | string | 否 | 显式指定 .kicad_sch；缺省按工程约定在 hardware/ 下找。 |

### `stm32_sch_to_ioc`

把原理图的引脚连接转成 .ioc 配置草案：每个主控脚给出建议的 CubeMX 信号、置信度与候选，纯 GPIO 网络给 input/output 建议。只读，不写 .ioc。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为会话工作目录。 |
| `rootFile` | string | 否 | 入口 .kicad_sch 路径；缺省按 .kicad_pro 同名文件推断。 |
| `cubeMxRoots` | array<string> | 否 | CubeMX 安装根目录候选；缺省按默认搜索。 |
| `datasheet` | string | 否 | 厂商手册的立创编号或型号：器件库缺这个脚的信号时，用手册引脚表兜底；先用 stm32_ds_fetch 缓存。 |

## 资料与器件

数据手册、器件检索。

### `stm32_pdf_read`

读 PDF：数据手册与原理图都适用。mode=info 看页数与有无文字层；text 取指定页文字（-layout 保版面，表格可读）；figures 列图与表；render 把页面或局部渲染成 PNG 并返回路径，供视觉读曲线与框图。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `file` | string | 是 | PDF 路径；相对工程根或当前目录。 |
| `mode` | `info` \| `text` \| `figures` \| `table` \| `render` \| `curve` \| `schematic` | 否 | info（默认）/ text / figures / table / render / curve / schematic。 |
| `first` | number | 否 | text 与 figures 的起始页（默认 1）。 |
| `last` | number | 否 | text / figures / table 的结束页（默认同 first；text 最多 20 页）。 |
| `page` | number | 否 | render 的页码（从 1 开始）。 |
| `dpi` | number | 否 | render 的分辨率 72–600，默认 150；抠字用 400。 |
| `crop` | object | 否 | render 的裁切区域：按该 dpi 渲染后的像素坐标，用于放大某一张图。 |

### `stm32_ds_fetch`

补齐器件的数据手册到本地缓存（~/.stm32-forge/datasheets）：按立创编号（C25137）、按本工程用到的立创器件（all），或手工导入一份 PDF（file）。命中缓存时不联网；抓取失败会记 24 小时负缓存。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `projectDir` | string | 否 | 工程根目录；缺省为会话工作目录。 |
| `code` | string | 否 | 立创商品编号，例如 C25137。与 all / file 三选一。 |
| `all` | boolean | 否 | 补齐本工程 circuit 源码里出现的全部 jlcpcb 器件。 |
| `file` | string | 否 | 手工导入的 PDF 路径（反爬或无编号时的退路）。 |
| `mpn` | string | 否 | 手工导入时一并记录的型号。 |
| `refresh` | boolean | 否 | 忽略缓存与负缓存，强制重抓。 |

### `stm32_ds_lookup`

按用途查已缓存的手册：引脚（pinout）、绝对最大额定值（absolute-maximum）、电气特性（electrical）、时序（timing）、封装（package）。返回页号、标题与该页开头正文；索引不存在时会先建索引。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `code` | string | 是 | 立创商品编号或型号，例如 C25137。 |
| `kind` | `pinout` \| `absolute-maximum` \| `electrical` \| `timing` \| `package` \| `all` | 否 | 查哪一类；默认 all。 |
| `excerptChars` | number | 否 | 每段附带的正文长度，默认 1200，最多 4000。 |

### `stm32_ds_list`

列出本地数据手册缓存：编号、型号、品牌、大小、抓取时间与来源，附缓存目录与总占用。传 remove 或 olderThanDays 时顺带清理——不做自动过期，删多少由人决定。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `remove` | array<string> | 否 | 要删的编号（C25137 或 lcsc:C25137）；先看不传参数的列表。 |
| `olderThanDays` | number | 否 | 删掉超过这么多天没再抓过的条目；不给表示不按时间删。 |

### `stm32_part_search`

按型号、参数或立创编号搜器件：回编号、型号、品牌、库存、到手价与阶梯价、手册地址。立创的公开搜索接口不需要登录；结果按查询缓存 24 小时。接口不给封装字段时如实留空，不用型号猜。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `query` | string | 是 | 搜索关键词：型号（STM32F103C8T6）、参数（0603 100nF 50V）或立创编号（C8734）。 |
| `limit` | number | 否 | 返回条数，默认 10，最多 50。 |
| `page` | number | 否 | 第几页，从 1 开始。 |
| `refresh` | boolean | 否 | 跳过本地缓存，重新联网。 |

## 运维

内置资源、下载缓存、固件包。

### `stm32_assets`

查看 / 校验插件内置的 STM32 资源（随包发布，在 assets/：device 事实层 device/<族>/chips.json 与 device/f1/svd、ioc 模板、链接脚本；profile=full 另含 startup/ 与 headers/）。不需要联网下载：action=list 看当前版本、文件清单、在不在、占多大；refresh 是 verify 的旧名（等价，保留兼容）；verify 逐文件复核 manifest 的 sha256（怀疑装坏时用）；prune 只清 STM32_FORGE_ASSETS 覆盖目录下的历史版本，内置资源永不删除。缺文件说明插件安装不完整：返回 ok=false + 人话原因，建议重装插件，而不是去联网刷新——下载通道已经移除。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `action` | `list` \| `refresh` \| `verify` \| `prune` | 否 | list（默认，看内置版本/清单/占用）/ refresh（= verify，旧名保留）/ verify（逐文件 sha256 复核）/ prune（只清 STM32_FORGE_ASSETS 下历史版本）。 |
| `profile` | `core` \| `full` | 否 | core（默认：device/ + ioc/ + ld/，建工程够用）/ full（再加 startup/ + headers/ + svd/）。 |
| `version` | string | 否 | list / verify 指定版本；不填用内置版本（或 STM32_FORGE_ASSETS 下最新历史版本）。 |
| `keep` | number | 否 | prune 保留几个历史版本（≥1 的整数），默认 2（内置资源不受影响）。 |

### `stm32_cache`

看 / 验 / 拉 / 清 插件的下载缓存（默认 %LOCALAPPDATA%\dsh-stm32\cache，可用 STM32_FORGE_CACHE 覆盖）：寄存器版模板（CMSIS 设备头 + 启动文件 + 内核头）第一次用时从网上下载到这里，之后复用。action=list 列出条目、verify 逐文件校验、fetch 按型号拉一次（已缓存则直接复用）、purge 删条目（不给 id 就清空）。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `action` | `list` \| `verify` \| `fetch` \| `gc` \| `purge` | 否 | list（默认）/ verify / fetch / gc（清掉已被新 id 取代的旧条目）/ purge |
| `id` | string | 否 | 条目 id，例如 cmsis:F1:103xb（purge/verify 用）；也认 cmsis:F1:startup_stm32f103xb、F1:B、STM32F103C8T6 这些写法。 |
| `mcu` | string | 否 | 芯片型号，例如 STM32F103C8T6（fetch 用）。 |
| `family` | string | 否 | 只给族时写这里，例如 F1（fetch 用；按中容量档处理）。 |
| `confirm` | boolean | 否 | purge 且不给 id 时（清空整个缓存）必须为 true；只删一条用 id 即可。 |

### `stm32_firmware_install`

下载并组装 STM32 固件包（STM32Cube_FW_<族>_V<版本>），默认装到 <CubeMX>/dsh-firmware（与 Repository 并列，不动官方包）。两条通道（source 默认 auto）：官网直取 = 按 db 的 FwLibrary 拼官网 zip 地址（sw-center.st.com），校验 Content-Length 与每条 CRC32 后交给 CubeMX 的 swmgr install 装进 Repository（许可按「族+版本」记账，首装要先在 CubeMX 里点一次同意：插件从 CubeMX 日志读 Accepted Firmware Licenses，缺 FW.<族>.<版本> 则直接报告缺少的标签并回退 GitHub 拼包，不再等待；等待 CubeMX 的上限为 5 分钟）；回退通道 = 从 GitHub 拉 HAL 驱动与 CMS…

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `family` | string | 否 | 芯片族，例如 F1；不给就用 mcu 推 |
| `mcu` | string | 否 | 芯片型号，例如 STM32F103C8T6 |
| `version` | string | 否 | 包版本（不带 V），默认 1.8.7 |
| `target` | `auto` \| `repository` \| `cache` | 否 | 安装位置：auto（默认，装到 <CubeMX>/dsh-firmware；CubeMX 目录不可写时落到用户缓存）/ repository（强制装入官方仓库）/ cache（只落到用户缓存） |
| `targetDir` | string | 否 | 直接指定包目录（自定义布局用，跳过自动选址） |
| `cubeMxRoot` | string | 否 | CubeMX 安装根；不给就用配置/自动发现 |
| `source` | `auto` \| `official` \| `github` | 否 | 走哪条通道：auto（默认，先官网直取、失败回退 GitHub 拼包）/ official（只走官网；失败就报错不换源）/ github（只拼包） |
| `dryRun` | boolean | 否 | 默认 true：只出计划。必须是 false 才可能真下 |
| `confirm` | boolean | 否 | 确认真的联网下载并写磁盘；默认 false |
| `foreground` | boolean | 否 | true = 同步等装完；默认后台 job |

## 失败语义速查

| 情况 | 返回 | 下一步 |
|---|---|---|
| 没有调试会话 | `ok:false` + 提示先 `stm32_debug_session` / `stm32_debug_run` | 开会话，或改用不需要会话的工具（如 `stm32_symbols`） |
| 工具链缺件 | `ok:false` + 缺哪个 + 装到哪 + 自检命令 | 按提示装；或换后端（keil / jlink / cubeprogrammer） |
| 没探针 / 探针被占 | `probeError{kind,cause,hint,evidence,retryable}` | 按 `hint` 排查；`retryable:true` 可重试 |
| 编码不支持写入 | `ok:false` + 原因 + 转换建议 | 转 UTF-8 / UTF-16LE（GBK 只接受 ASCII 写入，UTF-16BE 只读） |
| 断点/观察点超预算 | `ok:false` + used/limit + 建议删哪个 | 先删不用的 |
| 烧录被门禁拦 | `ok:false` + `guard`（目前 `no-debug`） | 补 SWD；或显式 `allowNoDebug:true`（危险） |
| 超时 | `ok:false` + `timedOut:true` + 最后 30 行日志 | 加超时 / 查探针占用 / 拆小任务 |

> 生成时间：2026-12-07T02:30:55.473Z；工具数 43。

