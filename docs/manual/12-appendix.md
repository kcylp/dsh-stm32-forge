# 13 附录

## 13.1 43 个工具速查表

<!--TOOLS_TABLE-->

## 13.2 环境变量总表

| 变量 | 作用 | 默认 | 旧名（仍识别） |
|---|---|---|---|
| `STM32_FORGE_HOME` | 数据根（配置/证据/快照） | `~/.stm32-forge` | `DSH_STM32_HOME` |
| `STM32_FORGE_CONFIG` | 配置文件路径 | `~/.stm32-forge/config.json` | `DSH_STM32_CONFIG` |
| `STM32_FORGE_CACHE` | 下载缓存 | `%LOCALAPPDATA%\dsh-stm32\cache` | `DSH_STM32_CACHE` |
| `STM32_FORGE_DOWNLOADS` | 安装包下载目录 | `%LOCALAPPDATA%\dsh-stm32\downloads` | `DSH_STM32_DOWNLOADS` |
| `STM32_FORGE_EVIDENCE` | 证据目录 | `~/.stm32-forge/evidence` | `DSH_STM32_EVIDENCE` |
| `STM32_FORGE_EVIDENCE_FLUSH_SECONDS` | 证据落盘间隔（5–3600） | `30` | `DSH_STM32_EVIDENCE_FLUSH_SECONDS` |
| `STM32_FORGE_EVIDENCE_KEEP_DAYS` | 证据保留天数（0 = 不清理） | `7` | `DSH_STM32_EVIDENCE_KEEP_DAYS` |
| `STM32_FORGE_OFFLINE` | `1` = 禁止联网下载 | 不设 | `DSH_STM32_OFFLINE` |
| `STM32_FORGE_ASSETS` / `_FACTS` | 覆盖资源 / 芯片事实目录 | 包内 `assets/` | `DSH_STM32_ASSETS` / `_FACTS` |
| `STM32_BIN_DIRS` | 工具链目录候选，`;` 分隔，**整份替换**内置列表 | `C:/msys64/ucrt64/bin` 等 | — |
| `STM32_CUBEMX_ROOT` | CubeMX 安装根，整份替换内置列表 | `C:/Program Files/STMicroelectronics/STM32Cube/STM32CubeMX` | — |
| `STM32_NO_DISCOVER` | `1` = 关闭自动发现 | 不设 | — |
| `KEIL_ROOT` / `KEIL_UV4` | Keil 安装根 / 直接指定 `UV4.exe` | 自动搜 `C:/Keil_v5` 等 | — |
| `JLINK_HOME` / `JLINK_PATH` | SEGGER 安装根 / 直接指定 `JLink.exe` | 自动搜 `Program Files/SEGGER/JLink` | — |
| `MSYS2_MIRROR` + `MSYS2_INSTALLER_SHA256` | 覆盖 MSYS2 镜像与校验和（必须成对） | 官方 → TUNA → NJU → 阿里云 | — |

## 13.3 CLI 子命令速查

| 子命令 | 作用 | 例子 |
|---|---|---|
| `tools` | 列出全部工具 | `stm32forge tools --json` |
| `call <tool>` | 直接调任意工具 | `stm32forge call stm32_symbols --args '{"action":"summary"}'` |
| `doctor` | 体检 | `stm32forge doctor --dir D:\work\blink` |
| `env` | 工具链计划（只出方案） | `stm32forge env --dir D:\work\blink` |
| `ioc` | 解析 `.ioc` | `stm32forge ioc --dir D:\work\blink` |
| `project` | 建工程 | `stm32forge project --dir D:\work\blink2 --mcu STM32F103C8T6` |
| `build` | 编译 | `stm32forge build --dir D:\work\blink --clean` |
| `flash` | 烧录 | `stm32forge flash --dir D:\work\blink` |
| `mcp` | 以 MCP server 运行 | `stm32forge mcp` |

所有子命令都支持 `--set key=value` 覆盖工具参数，例如：

```powershell
stm32forge build --dir . --set background=false --set backend=keil
```

## 13.4 目录与文件地图

### 13.4.1 包内（只读）

```
<包目录>/
  lib/           编译产物（engine / tools / mcp / cli / client.js）
  assets/        芯片事实、.ioc 模板、链接脚本、启动文件、CMSIS 头、SVD
  templates/     工程模板、寄存器模板、串口桥、RTT
  client/        调试台面板（DSH 用）
  cordis.patch.yml  DSH bundle 层
  docs/          INSTALL / USAGE / TOOLS / MANUAL / MCP / ARCHITECTURE / MIGRATION / ROADMAP
  pdf/           本手册的 PDF 版
```

### 13.4.2 用户目录（可删，会重建）

| 路径 | 内容 | 能删吗 |
|---|---|---|
| `~/.stm32-forge/config.json` | 工具链位置 | 能（回到自动发现） |
| `~/.stm32-forge/evidence/<日期>/<会话>/` | 事件与证据 | 能（默认留 7 天） |
| `~/.stm32-forge/ioc-snapshots/` | `.ioc` 基线 | 能（失去"与基线比"的能力） |
| `%LOCALAPPDATA%\dsh-stm32\cache` | CMSIS 模板缓存 | 能（下次重下） |
| `%LOCALAPPDATA%\dsh-stm32\downloads` | 安装包缓存 | 能 |

### 13.4.3 工程内（插件写的）

| 路径 | 内容 |
|---|---|
| `dsh/mcu.json` | 工程卡（事实 + 能力清单） |
| `.stm32-forge/size.json` | 上次构建体积快照 |
| `.stm32-forge/backups/` | `code_patch` 自动备份 |
| `.stm32-forge/workspace.conf` | 工作区索引 |
| `Objects/forge-uv4.log` | Keil 构建日志 |
| `Objects/forge-jlink.jlink` | J-Link Commander 脚本 |

## 13.5 逐章验收清单

把下面每一条都打勾，说明你已经真正掌握了：

| 章 | 判据 | 打勾 |
|---|---|---|
| 3 | `stm32_doctor` 的三项能力 OK；MCP 手测返回 43 个工具 | ☐ |
| 4 | 空目录 → 灯在闪，`GPIOC.ODR` 的 `ODR13` 在翻转 | ☐ |
| 5 | 只改 USER CODE 完成一次改动；能回滚；能读懂归类结论 | ☐ |
| 6 | 能用 `plan` 出时钟/引脚/外设的 diff；能 `apply` 并回滚 | ☐ |
| 7 | 能下断点、读内存、读栈、把裸地址翻成函数名；会话能释放 | ☐ |
| 8 | 串口能按游标读新行；RTT 能 start/dump/stop；寄存器能读位域 | ☐ |
| 9 | Keil 工程能构建；J-Link 能烧录（或明确知道自己不需要） | ☐ |
| 10 | 工程卡能生成、能看 diff；体积超了知道按 `summary` 找大头 | ☐ |
| 11 | MCP 客户端里三条确认指令都有意义返回 | ☐ |
| 12 | 遇到问题先看决策树，能导出 `--json` 证据 | ☐ |

## 13.6 常见问题（FAQ）

**Q1：我没有板子，能用吗？**
能。装完可以体检、读 `.ioc`、算时钟、生成工程卡、看编译诊断、算体积——只有烧录/调试/运行观测需要硬件。

**Q2：我不用 DSH，只用 Claude Code，功能会少吗？**
工具一个不少（43 个同名同参）。少的是斜杠命令、调试台面板、SKILL 提示——那些是 DSH 的交互层。

**Q3：能不能同时装上游那几个插件？**
不能。工具重名，宿主会拒绝注册（`tool "stm32_build" is already registered`）。本插件已覆盖它们的固件侧能力。

**Q4：会不会偷偷改我的源码？**
不会。改代码只走 `stm32_code_patch`，只写 `USER CODE` 块，块外逐字节不动，且写前备份。

**Q5：改 `.ioc` 会不会把工程改坏？**
走事务就不会：计划（不写盘）→ 校验指纹 → 备份 → 原子替换 → 可回滚。手改才会坏。

**Q6：为什么我写中文会被拒绝？**
如果文件是 GBK 编码，Node 只有 GBK 解码器、没有编码器，写出去会变乱码。工具宁可报错也不写坏。解决：改成英文注释，或把文件转 UTF-8 / UTF-16LE。

**Q7：编译说找不到 `stm32f1xx_hal.h`**
固件包没装全。CubeMX → Manage embedded software packages → 装 `STM32F1` 对应版本；或用 `stm32_firmware_install`。

**Q8：烧录报 `probe-busy`**
探针被占用：关掉 VS Code 的调试会话；`stm32_doctor` 会列出残留的 openocd/gdb 进程。

**Q9：烧完 SWD 连不上了（变砖）**
`.ioc` 没启用 Serial Wire。救砖：BOOT0 拉高进 bootloader → 重新烧一个开了 SWD 的固件 → 以后确认 `.ioc` 里 SWD 是开的。

**Q10：为什么 `.elf` 80 KB，但 Flash 只用了 5 KB？**
`.elf` 含符号表与调试信息，不是镜像体积。镜像看 `memoryUsage` 或 `stm32_symbols` 的 `image`。

**Q11：断点下多了报 `Cannot insert breakpoint`**
硬件比较器有限（F1：6 断点 / 4 观察点）。工具会提前拒绝并告诉你要删哪个。

**Q12：Keil 工程能用吗？**
能，`backend:"keil"`。需要装 Keil 并设 `KEIL_ROOT`；带 IAP bootloader 的工程要注意 `.sct` 里的真实基址。

**Q13：只有 J-Link 怎么办？**
`stm32_flash` 传 `backend:"jlink"`，需要装 SEGGER 软件并设 `JLINK_HOME`。

**Q14：怎么换工具链目录？**
三层：调用参数 `binDirs` > 环境变量 `STM32_BIN_DIRS` > `~/.stm32-forge/config.json` 的 `binDirs`/`msys64`。

**Q15：怎么升级/回滚？**
升级：`dsh plugin --profile web add github:kcylp/dsh-stm32-forge#v1.0.1`（改 tag 即降级）；升级后完全重启宿主。

**Q16：证据文件会不会越积越多？**
默认留 7 天 / 20 个会话，自动清理；`STM32_FORGE_EVIDENCE_KEEP_DAYS=0` 可关闭清理。

**Q17：能离线用吗？**
能。包内自带芯片事实、SVD、CMSIS 头、启动文件、链接脚本；设 `STM32_FORGE_OFFLINE=1` 可彻底禁网。

**Q18：为什么能力清单里没有我的业务功能？**
能力清单从 `.ioc` 外设与 `HAL_*` 调用推导，**不做业务语义推测**（不会说"这是温控器"）。业务功能写在你的 README 里。

## 13.7 版本与变更政策

| 项 | 约定 |
|---|---|
| 版本号 | 语义化版本。工具名/参数/返回结构的破坏性变更走大版本 |
| 文档同步 | 每次发版必须同步本手册与《工具参考》；`docs:tools` 从运行期 schema 重新生成 |
| 兼容 | 旧环境变量（`DSH_STM32_*`）与旧数据目录（`~/.dsh-stm32`）继续识别 |
| 许可证 | Apache-2.0；上游归属与随包第三方素材见仓库 `NOTICE` |
| 不分发 | OpenOCD（GPL）、CubeMX、ST 固件包等二进制不进仓库 |

---

**手册到此结束。** 遇到本手册没覆盖的问题，先按第 12.5 节收集证据，再带着"目标 / 版本 / 做到哪一步 / 完整错误 / 最近改了什么"去提问——这五样齐了，问题通常一轮就能定位。
