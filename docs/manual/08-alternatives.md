# 10 两条替代路线：Keil 与 J-Link

前面所有章节默认"GCC + CMake + OpenOCD + ST-Link"。现实中还有两种情况很常见：**工程本来就在 Keil 里**，或者**手上只有 J-Link**。本章讲这两条路怎么走，以及各自的限制。

## 10.1 Keil 路线（UV4 命令行）

### 10.1.1 前提

1. 装 Keil MDK（含 `UV4.exe`）；
2. 让插件能找到它：设 `KEIL_ROOT`，或把 `UV4.exe` 所在目录放进 `binDirs`。

```powershell
[Environment]::SetEnvironmentVariable('KEIL_ROOT','C:/Keil_v5','User')
# 新开终端
```

3. 工程里有 `.uvprojx`。

### 10.1.2 构建

```jsonc
{ "projectDir": "D:\\work\\keil-proj", "backend": "keil" }
```

| 参数 | 说明 |
|---|---|
| `backend` | `keil` 强制走 Keil；`auto` 在有 `.uvprojx` 且无 `CMakeLists.txt` 时自动走 |
| `clean` | `true` 走全量重建（`UV4 -r`），默认增量（`UV4 -b`） |
| `target` | Keil 的目标名（一个 `.uvprojx` 里可以有多个 Target） |
| `foreground` | 想同步看输出就设 `true` |

### 10.1.3 它到底做了什么

1. 解析 `.uvprojx`（只读）：目标名、芯片、IROM/IRAM、包含路径、宏、源文件清单、输出目录与名字、调试器类型；
2. 调 `UV4.exe -b <工程> -j0 -o <日志>`（`clean` 时用 `-r`）；
3. 读日志（stdout + `Objects/forge-uv4.log`），把诊断归一化成 `file:line:col + severity + code`；
4. 从 `Program Size: Code=… RO-data=… RW-data=… ZI-data=…` 折算体积：**Flash = Code + RO + RW**，**RAM = RW + ZI**；
5. 收集产物（`.axf` / `.hex` / `.bin`）。

### 10.1.4 两个必须知道的点

**① 带 IAP bootloader 的工程，基址在 `.sct` 里**

`<Cpu>` 行给的是芯片物理内存图（`IROM` 一律从 `0x08000000` 开始）。但带 bootloader 的工程，真实加载地址写在 scatter 文件里（例如 `LR_IROM1 0x08010000 0x00100000`）。**忽略它就会把镜像链到错地址，烧进去不启动。** 插件同时解析两者，两个值不一致时会体现在解析结果里。

**② 日志没有 `Program Size` 就不给体积**

如果编译在中途失败，日志里不会有体积行。此时工具会明说"这次没有可用的体积数据"，**不会**拿 `.axf` 文件大小冒充镜像体积。

### 10.1.5 找不到 UV4 时

返回 `unavailable:true` 与安装提示，而不是抛异常。处理顺序：

1. 确认 Keil 真的装了（`C:\Keil_v5\UV4\UV4.exe` 是否存在）；
2. 设 `KEIL_ROOT`；
3. 或在调用里传 `binDirs:["C:/Keil_v5/UV4"]`；
4. 实在没有 Keil → 改用 `backend:"cmake"`（需要把工程转成 CMake，这是另一件事）。

### 10.1.6 Keil 路线的限制（诚实清单）

| 限制 | 说明 |
|---|---|
| 不修改工程文件 | 只读解析，不改 `.uvprojx`、不改源文件 |
| 不碰 GUI | 全程命令行；`UV4` 的窗口不会弹出来（`-j0`） |
| 退出码语义特殊 | UV4 的退出码 0=无错误、1=有警告、≥2=有错误；本工具判定**以日志为准**，退出码只作附注 |
| 未实机验证项 | 本机没有 Keil，`uvprojx` 解析与日志解析用**录制的真实格式**做合约测试；真机首次使用请以 `stm32_build` 返回的诊断为准 |

## 10.2 J-Link 路线

### 10.2.1 前提

1. 装 SEGGER J-Link 软件（`JLink.exe`）；
2. 设 `JLINK_HOME`（或放在默认位置让插件自动找）；
3. 插上 J-Link，板子供电。

### 10.2.2 烧录

```jsonc
{ "projectDir": "D:\\work\\blink", "backend": "jlink" }
{ "projectDir": "D:\\work\\blink", "backend": "jlink", "device": "STM32F103C8", "speedKHz": 1000 }
```

| 参数 | 说明 |
|---|---|
| `device` | J-Link 认的芯片名（如 `STM32F103C8`，**不带封装后缀**）；缺省从 `.ioc` 的 `Mcu.CPN` 推导 |
| `speedKHz` | 接口速度，默认 4000；连不上先降到 1000 |

### 10.2.3 它生成了什么

在 `<工程>/Objects/forge-jlink.jlink` 写一份可复现的 Commander 脚本：

```
device STM32F103C8
si SWD
speed 4000
connect
r
h
loadfile "D:/work/blink/build/Debug/blink.elf"
r
g
qc
```

然后执行：

```
JLink.exe -device STM32F103C8 -if SWD -speed 4000 -autoconnect 1 -CommanderScript Objects/forge-jlink.jlink
```

**你可以手动照抄这份脚本**跑一遍——这是排查"到底是工具的问题还是环境的问题"最快的办法。

### 10.2.4 成功判定

只认 SEGGER 自己的措辞：

| 输出 | 含义 |
|---|---|
| `Downloading file [xxx.elf]...O.K.` | 下载成功 |
| `Verifying flash [xxx.elf]...O.K.` | 校验成功 |
| `Script processing completed.` | 脚本跑完 |
| `Cortex-Mx identified.` | 认到了目标芯片 |

失败时给分类原因（连不上 / 找不到器件 / 擦除失败 / 校验失败），不是一大坨日志。

### 10.2.5 找不到 JLink.exe 时

返回 `unavailable:true` + 安装提示。处理：装 J-Link 软件 → 设 `JLINK_HOME` → 或在调用里传 `binDirs`。

### 10.2.6 J-Link 路线的限制

| 限制 | 说明 |
|---|---|
| 只做烧录 | 调试会话仍走 OpenOCD/gdb（J-Link 的 GDBServer 调试后端尚未接入，见路线图） |
| 依赖 SEGGER 软件版本 | 不同版本的措辞略有差异；判定用的是兼容性最好的几个关键词 |
| 芯片名要对 | `STM32F103C8` 与 `STM32F103C8T6` 在 J-Link 里不是一回事（后者带封装后缀，多数版本不认） |

## 10.3 三条烧录后端横向对比

| | OpenOCD | CubeProgrammer CLI | J-Link Commander |
|---|---|---|---|
| 支持探针 | ST-Link / DAPLink / CMSIS-DAP / J-Link | 仅 ST-LINK | J-Link |
| 依赖 | 开源，随工具链一起装 | ST 官方软件 | SEGGER 软件 |
| 成功证据 | `Programming Finished` + `Verified OK` | `Data downloaded successfully` + `Download verified successfully` | `Downloading … O.K.` + `Verifying … O.K.` |
| 适用场景 | 默认首选 | ST-Link 且 OpenOCD 驱动异常时的备用 | 手上只有 J-Link |

选后端的原则：**先 `auto`，报错再换**。`auto` 会先用 OpenOCD，失败自动回退 CubeProgrammer。

## 10.4 本章验收

| 判据 | 通过标准 |
|---|---|
| Keil | 能解析 `.uvprojx` 并用 UV4 构建；知道 IAP 工程要看 `.sct` |
| J-Link | 能用 `backend:"jlink"` 烧录；能手动复现生成的脚本 |
| 选后端 | 能根据探针与工程类型选对后端，知道失败时换哪个 |
