# 2 环境准备

本章的目标：**在你动手安装之前，确认这台机器具备运行条件，并知道缺什么、怎么补。** 全部做完大约 20 分钟；已经装过 Node 和编译工具链的人可以只做 2.1 和 2.5。

## 2.1 第一步：确认 Node.js

### 2.1.1 为什么要 Node

STM32 Forge 的引擎、DSH 插件入口、MCP server、CLI 全部运行在 Node 上。没有 Node，工具链再全也跑不起来。

### 2.1.2 检查

打开 **PowerShell**（开始菜单搜 "PowerShell"，用普通窗口即可，不需要管理员）：

```powershell
node -v
```

输出样例：

```
v22.17.0
```

### 2.1.3 判定与处理

| 看到什么 | 含义 | 处理 |
|---|---|---|
| `v20.x` / `v22.x` / `v24.x` 或更高 | 合格 | 继续 2.2 |
| `v18.x` 或更低 | 版本不够（要求 ≥ 20） | 到 <https://nodejs.org> 下载 LTS 版安装，装完**重开一个新终端**再验 |
| `'node' 不是内部或外部命令` | 没装或没进 PATH | 同上；安装时勾选 "Add to PATH" |

> **常见坑**：装完 Node 后不重开终端，`node -v` 仍是旧版本或找不到。PowerShell 的环境变量是进程启动时读取的，必须新开窗口。

## 2.2 第二步：确认终端与路径习惯

### 2.2.1 用哪个终端

手册里所有命令都用 **PowerShell** 语法。如果你用 `cmd.exe`，`$env:X` 这类写法不成立；如果你用 Git Bash，路径要写成 `/d/work/blink`。**建议统一用 PowerShell**，避免两套语法来回换。

### 2.2.2 建议的工作目录

新建一个专门放工程与插件的目录，后面所有例子都以它为基础：

```powershell
New-Item -ItemType Directory -Force -Path D:\work | Out-Null
Set-Location D:\work
pwd
```

输出样例：

```
Path
----
D:\work
```

> 为什么强调这一点：工具的"工程解析"需要一个明确的起点。路径里带空格、带中文、带 `OneDrive` 同步目录，都会在某些工具链上引发难查的问题。**第一次跑通之前，请用纯英文、无空格的路径。**

## 2.3 第三步：确认 Git（用 GitHub 方式安装时需要）

```powershell
git --version
```

输出样例：

```
git version 2.47.1.windows.1
```

没有就装 <https://git-scm.com/download/win>（一路默认即可）。不用 GitHub 方式安装（改用本地 tarball 或目录）时可以跳过。

## 2.4 第四步：确认 DSH（用插件方式时需要）

```powershell
dsh --version
echo $env:DSH_PROFILE
```

输出样例：

```
0.2.2-rc.3
web
```

| 看到什么 | 含义 |
|---|---|
| 有版本号 + `web`/`desktop` | 正常，记住这个 profile 名，第 3 章要用 |
| 有版本号但 profile 为空 | 当前 Harness 不是用 profile 启动的；第 3 章把命令里的 `web` 换成你的 profile 名 |
| `dsh` 不认识 | 你先用 MCP 或 CLI 方式（第 3.2、3.3 节），DSH 插件那条路以后再说 |

## 2.5 第五步：盘点工具链（可以缺，但要知道缺什么）

STM32 Forge **不需要**工具链就能安装、能读 `.ioc`、能算时钟、能出体检报告。但要做编译/烧录/调试，必须有对应程序。先盘点一遍，避免后面把"缺工具链"误判成"插件坏了"。

### 2.5.1 一次性盘点

```powershell
foreach ($t in 'arm-none-eabi-gcc','cmake','ninja','openocd','arm-none-eabi-gdb','gdb-multiarch','pdftotext') {
  $p = (Get-Command $t -ErrorAction SilentlyContinue).Source
  if ($p) { "{0,-22} OK   {1}" -f $t, $p } else { "{0,-22} MISS" -f $t }
}
```

输出样例（一台什么都没装的机器）：

```
arm-none-eabi-gcc       MISS
cmake                   MISS
ninja                   MISS
openocd                 MISS
arm-none-eabi-gdb       MISS
gdb-multiarch           MISS
pdftotext               MISS
```

### 2.5.2 四条能力分别需要什么

| 你要做的事 | 需要的程序 | 装法 |
|---|---|---|
| 编译（GCC 路线） | `arm-none-eabi-gcc`、`cmake`、`ninja` | 第 3.6 节的 `stm32_env_install`（一次性装齐，约 300 MB） |
| 编译（Keil 路线） | Keil MDK（`UV4.exe`） | 自行安装，然后设 `KEIL_ROOT` |
| 烧录 / 调试（OpenOCD 路线） | `openocd`、`arm-none-eabi-gdb`、SWD 探针 | 同上 `stm32_env_install` |
| 烧录（J-Link 路线） | SEGGER J-Link 软件（`JLink.exe`） | 自行安装，然后设 `JLINK_HOME` |
| 生成代码 / 建 HAL 工程 | STM32CubeMX（含内置 JRE）+ 对应固件包 | ST 官网安装（需账号）；固件包可用 `stm32_firmware_install` 代下 |
| 读 PDF 数据手册 | poppler（`pdftotext` / `pdftoppm`） | `pacman -S mingw-w64-ucrt-x86_64-poppler` |

> **不要现在就全装。** 第 3 章装完插件后，用 `stm32_doctor` 体检一次，它会**逐项**告诉你缺什么、装到哪、装完怎么自检——按它给的命令装，比照本表猜更准。

## 2.6 第六步：确认探针（有板子才需要）

插上开发板，等 3 秒，然后：

```powershell
Get-PnpDevice -Class USB -ErrorAction SilentlyContinue |
  Where-Object { $_.FriendlyName -match 'ST-?Link|DAP|CMSIS|J-?Link|CH340|CP210|FTDI' } |
  Select-Object Status, FriendlyName
```

输出样例：

```
Status FriendlyName
------ ------------
OK     STMicroelectronics STLink Virtual COM Port
OK     STM32 STLink
```

| 看到什么 | 含义 | 处理 |
|---|---|---|
| 有 `STM32 STLink` / `DAPLink` / `J-Link` | 探针可用 | 继续 |
| 只有 `CH340` 之类 | 那是 USB 转串口，不是调试探针 | 串口能用，烧录仍需另接调试器 |
| 什么都没有 | 没插好或线只能供电 | 换根**数据线**，检查板上调试器跳线 |

## 2.7 本章验收

```powershell
node -v          # ≥ 20
git --version    # 用 GitHub 安装时需要
dsh --version    # 用 DSH 插件方式时需要
```

三条都符合预期，就可以进入第 3 章。任何一条不通过，先解决它——**不要带着半个环境往下走**，否则第 4 章的错误信息会把你带偏。
