# 12 系统化排错

排错最怕的不是问题难，而是**乱试**。乱试会同时改动多个变量，最后连"是哪一处修好的"都不知道。本章给你一条固定顺序：先收集证据，再按阶段定位，最后只改一处。

## 12.1 三条铁律

| 铁律 | 解释 |
|---|---|
| **一次只改一个变量** | 改完立刻验证；不要"顺手把路径也改了、代理也关了" |
| **先证据后结论** | "我觉得是探针没插"是猜测；`stm32_doctor` 的 `USB：no-dap` 才是证据 |
| **保留最小可复现** | 出问题的工程先复制一份再折腾；不要在原工程上试错 |

## 12.2 决策树：从"它不工作"开始

```
它不工作
├─ 工具根本没出现（列表里没有 stm32_*）
│   → 第 12.3.1 节（安装期）
├─ 工具在，但工程找不到 / .ioc 读不到
│   → 第 12.3.2 节（工程期）
├─ 工程找到了，编译失败
│   → 第 12.3.3 节（构建期）
├─ 编译过了，烧不进去
│   → 第 12.3.4 节（烧录期）
├─ 烧进去了，但不运行 / 现象不对
│   → 第 12.3.5 节（运行期）
└─ 能跑，但调试/观测拿不到数据
    → 第 12.3.6 节（调试期）
```

## 12.3 分阶段排查

### 12.3.1 安装期：工具不存在

**第 1 步**：确认装了、并且宿主重启过

```powershell
dsh plugin --profile web why dsh-stm32-forge
```

| 输出 | 含义 | 处理 |
|---|---|---|
| 版本号 | 装了 | 宿主没重启 → 完全退出再启动 |
| `missing` | 依赖没装上 | 换 tarball 装法（第 3.2.5 节） |
| 什么都没有 | 没装到这个 profile | 确认 profile 名对不对 |

**第 2 步**：包内自检（不依赖宿主）

```powershell
node D:\work\dsh-stm32-forge\lib\cli\main.js tools --json | ConvertFrom-Json | Measure-Object
```

预期 `Count : 43`。这一步能分清"包本身坏了"还是"宿主没加载"。

**第 3 步**：MCP 协议自检

```powershell
'{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | node D:\work\dsh-stm32-forge\lib\mcp\main.js
```

没有 `"tools"` 字段 → 包不完整（重装）。

### 12.3.2 工程期：找不到工程 / 读不到 `.ioc`

| 症状 | 判据 | 处理 |
|---|---|---|
| `在 … 里没找到 .map / .elf / .axf` | 还没编译过 | 先 `stm32_build` |
| `工程里没有 .ioc` | 目录里确实没有 | 确认 `projectDir` 指向工程根；`.ioc` 必须与源码同级或在约定子目录 |
| 解析到了奇怪的目录（比如 `templates/scaffold`） | 工程根给错了，工具按深度扫描命中别的 `.ioc` | 显式传 `projectDir` |
| 多个 `.ioc` | 工具不知道用哪个 | 用 `iocPath` 指定 |

**工程解析约定**（值得记住）：优先找 `program/`、`firmware/`、`app/`、`user/`、`fw/`、`code/` 或工程根本身；都不命中时按深度 2 扫描 `*.ioc`，命中的父目录就是程序目录。

### 12.3.3 构建期：编译失败

**第 1 步**：看归类结论（`notes` 里的那句"优先修 xxx"）。

**第 2 步**：按归类处理

| 归类 | 第一步做什么 | 常见根因 |
|---|---|---|
| `missing-header` | 查 IncludePath | 固件包没装全、`Drivers/` 缺文件、路径大小写 |
| `undefined-symbol` | 查源文件是否参与编译 | 加了 `.c` 没登记进 `CMakeLists.txt` |
| `type-error` | 对照头文件原型 | HAL 版本差异（F1 与 F4 的 API 不同） |
| `syntax` | 看报错行的上一行 | 漏分号、宏未展开、`#endif` 多余 |
| `region-overflow` | `stm32_symbols summary` | 见第 10.5 节 |

**第 3 步**：缓存类问题

```jsonc
{ "projectDir": "D:\\work\\blink", "reconfigure": true }
```

工程被复制/改名、换工具链版本后，`CMakeCache.txt` 里的绝对路径会失效，表现为"明明文件在，却报找不到"。

**第 4 步**：换后端排除法

```jsonc
{ "backend": "keil" }
```

如果 Keil 能编而 CMake 不能，问题在 CMake 配置；反之在编译器/头文件。**这是最快的二分法**。

### 12.3.4 烧录期：烧不进去

**第 1 步**：读 `probeError`

| kind | 含义 | 处理 |
|---|---|---|
| `probe-busy` | 探针被占用 | 关 VS Code 调试、结束残留 openocd（`stm32_doctor` 列 PID） |
| `no-probe` | 没看到探针 | 换数据线、查跳线、查 BOOT0 |
| `connect-failed` | 连不上目标 | 降 `adapterSpeed` 到 1000/100；查供电；查 SWD 接线 |
| `no-debug`（guard） | `.ioc` 没开 SWD | 回第 6.3 节补，或 `allowNoDebug:true`（危险） |
| `unsupported` | 该芯片没有调试脚本 | 换后端（CubeProgrammer / J-Link） |

**第 2 步**：降速重试

```jsonc
{ "projectDir": "D:\\work\\blink", "adapterSpeed": 1000 }
```

长杜邦线、面包板、劣质 USB 线都会导致高速下握手失败。

**第 3 步**：换后端

```jsonc
{ "backend": "cubeprogrammer" }   // 仅 ST-LINK
{ "backend": "jlink" }             // 仅 J-Link
```

**第 4 步**：救砖（烧完 SWD 失联）

1. 把 BOOT0 接高电平，复位进系统 bootloader；
2. 用 CubeProgrammer 或 ST-LINK Utility 重新烧一个启用了 SWD 的固件；
3. 之后永远确认 `.ioc` 里 Serial Wire 是开的。

### 12.3.5 运行期：烧进去了但不工作

按这个顺序，每一步都有判据：

| 步 | 做什么 | 判据 | 结论 |
|---|---|---|---|
| 1 | `stm32_regs_read {"addresses":["GPIOC.ODR"]}` 读两次 | `ODR13` 在翻转 | 程序在跑，现象问题在别处（LED 接法/引脚） |
| 2 | 同上 | 完全不翻转 | 程序没跑到，进第 3 步 |
| 3 | `stm32_debug_run` | 停在 `main` 且能继续 | 正常，继续单步 |
| 4 | 同上 | 停在 `HardFault_Handler` | 硬件异常：空指针/栈溢出/数组越界 |
| 5 | 同上 | 停在 `HAL_Init` 内部 | 时钟/晶振配置与板子不符 |
| 6 | `stm32_regs_read {"addresses":["AFIO.MAPR"]}` | `SWJ_CFG` 非 0 | 固件把 SWD 关了（`.ioc` 问题） |

### 12.3.6 调试期：拿不到数据

| 症状 | 原因 | 处理 |
|---|---|---|
| `没有调试会话` | 没开会话 | `stm32_debug_session`，或改用不需要会话的工具（`stm32_symbols`、`stm32_regs_read`） |
| `断点超预算` | 硬件比较器不够 | 删掉不用的断点/观察点 |
| `Cannot insert breakpoint` | 代码在 Flash 里且断点太多 | 同上；或改用 `tbreak` |
| `mi 连不上，退回 -batch` | 有别的 gdb 连着同一个 server | 关掉另一个调试器（例如 VS Code） |
| 读内存报 `Cannot access memory` | 地址非法 / 芯片在低功耗 / 调试口被关 | 查地址范围；查 SWD |

## 12.4 症状速查表

| 你看到的现象 | 最可能的原因 | 一条命令验证 |
|---|---|---|
| `tool "stm32_build" is already registered` | 与上游旧插件同时启用 | `dsh plugin --profile web list` 看有没有 `dsh-stm32` |
| 装完看不到工具 | 宿主没重启 | `dsh plugin … why dsh-stm32-forge` |
| 安装报 `Failed to connect … over proxy` | 本地代理没开 | 清 `HTTP_PROXY` 等后重试 |
| 面板/设置页不出现 | 页面没刷新 | `Ctrl+F5` |
| 中文注释变乱码 | 用错编码写过 | 不会发生：GBK 写入非 ASCII 会被拒绝；检查是不是手工改的文件 |
| `.ioc` 改了但代码没变 | 忘了 `stm32_generate` | 生成后再编译 |
| 生成后外设没了 | `.ioc` 键被 CubeMX 静默丢弃 | `stm32_ioc_verify` |
| 编译报找不到 `.h` | 固件包不全 | `stm32_doctor` 看 `cubemx` 一项 |
| 编译报 `overflowed` | 容量不够 | `stm32_symbols summary` |
| 烧录报 `probe-busy` | 探针被占 | `stm32_doctor` 看残留进程 |
| 烧录成功但不跑 | 时钟/晶振/BOOT0 | `stm32_debug_run` 看栈 |
| 串口没输出 | 选错端口/波特率/没初始化 | `stm32_serial list` + `stm32_ioc_inspect` |
| RTT 读不到 | 控制块地址错 | `stm32_symbols list query:"_SEGGER_RTT"` |
| 寄存器读不到 | 地址不可读/调试口关 | 换地址；查 `AFIO.MAPR` |
| MCP 工具列表空 | `args` 路径错 | 手测 `tools/list` |

## 12.5 证据怎么收集（求助前必做）

### 12.5.1 四个来源

| 来源 | 怎么拿 | 用来判断 |
|---|---|---|
| 体检报告 | `stm32_doctor` 或 `stm32forge doctor --dir …` | 环境层问题 |
| 工具返回 | 调用时把完整返回留着（尤其中文 `notes`） | 逻辑层问题 |
| 日志尾部 | `stm32_build` 的 `logTail`、`stm32_flash` 的 `logTail` | 工具链/探针问题 |
| 证据目录 | `~/.stm32-forge/evidence/<日期>/<会话>/` | 时间线（谁在什么时候调了什么、结果如何） |

### 12.5.2 一条命令导出结构化结果

```powershell
stm32forge doctor --dir D:\work\blink --json > doctor.json
stm32forge call stm32_build --args '{"projectDir":"D:\\work\\blink","foreground":true}' --json > build.json
```

`--json` 给的是工具原始返回值（不是渲染后的中文），最适合贴出去。

### 12.5.3 求助模板（照这个贴，别人能一次看懂）

```
【目标】在 STM32F103C8T6 上演 PC13 翻转
【版本】dsh-stm32-forge 1.0.0，DSH 0.2.2-rc.3，Windows 11，PowerShell 7
【做到哪一步】stm32_build 成功，stm32_flash 报错
【完整错误】probeError: {kind:"probe-busy", …}
【stm32_doctor 输出】…（贴 USB 与端口两行）
【最近改了什么】刚把 openocd.cfg 里的 adapter speed 从 4000 改成 1000
```

## 12.6 本章验收

| 判据 | 通过标准 |
|---|---|
| 有顺序 | 遇到问题先走决策树，而不是乱试 |
| 有判据 | 每个判断都有"看到什么"作为依据 |
| 会取证 | 能导出 doctor / build 的结构化结果 |
| 会收敛 | 一次只改一个变量，改完立刻验证 |
