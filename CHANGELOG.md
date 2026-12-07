## v1.0.3 — 目录页码越界修复、编号从 1 开始、Word 版（2026-12-08）

三个问题一起修，都是上一版实打实的缺陷。

### 1. 目录页码越过右边界
- **原因**：OOXML 里 `w:tab w:pos` 是**相对左页边距**的量，我把它当成了绝对位置用了右边距值 10772 twips；LibreOffice 再加一次左页边距，页码与点线就被推到 11906 twips（= 595.4 pt），正好压在纸张边缘。页眉的"第 N 页"同病。
- **修法**：制表位改成正文宽度 `11906 − 1134 × 2 = 9638` twips（481.9 pt），页眉与目录一致。
- **验证**：对目录 7 页做 `pdftotext -bbox` 逐词测坐标，最大 `xMax = 538.7 pt`，正文右边界 538.6 pt（误差 0.1 pt 为取整）；修复前是 595.4 pt（纸张边缘）。

### 2. 章节编号从 1 开始
- 原来的第 0 章「读这本手册之前」把整套编号拖成 0.1 / 0.2，目录看起来从 0 起。
- 现在整本 +1：**1 读这本手册之前 … 14 附录**，二级/三级编号与正文里的交叉引用（`第 N 章`、`第 N.M 节`、`按 4.9` 这类裸引用、表格里的节号列）**一起搬迁**。
- **验证**：脚本逐行改写后做一致性检查——所有 `第 N 章 / 第 N.M 节` 与动词裸引用都能在标题集合里找到对应项，**失配 0 条**；另有 2 处漏改（"只做 2.1 和 2.5"、"第 3.2、3.3 节"）人工补上。

### 3. 正文另起一页
- 目录结束后插一个分页符，正文从新页开始（目录最后一页不再和第一章挤在一起）。

### 新增 Word 版
- `docs/word/STM32-Forge-Manual-v1.0.3.docx`：与 PDF **同一份排版源**（黑体/宋体/等宽、A4、页眉页码、三级目录段落），可直接在 Word 里编辑。
- 说明：Word 里的目录是**静态段落**（不是域），改内容后页码不会自动更新——需要重跑 `pnpm run docs:manual` 生成。

### 校验汇总（本次）
- 82 页；目录 2–8 页；正文自第 9 页起
- 目录页码逐条核对：**267 条，0 条不一致**（三级全覆盖）
- 页眉逐页检查：**缺失 0 页**，页码连续
- 正文空白页：文字量 < 300 字符的页 **0**（仅全书末页 276 字符）
- 目录右边界：最大 `xMax = 538.7 pt`（正文右边界 538.6 pt）
- 字体内嵌 SimSun / SimHei / Consolas；全文黑色

## v1.0.2 — 目录重做：三级编号 + 点线引导（2026-12-08）

上一版的目录是**表格**：只有两级编号、长标题换行后第二行掉回章节级左边界、标题与页码之间没有引导线、跨页时表格行还会被切断。这一版把目录按书籍排版重做。

### 目录（重做）
- **三级编号**：1 / 1.1 / 1.1.1 全部进目录（1 级 14 条、2 级 101 条、3 级 152 条，共 267 条）。
- **点线引导 + 右对齐页码**：标题与页码之间是点线（dot leader），页码统一贴右边界。
- **悬挂缩进**：长标题换行后，续行与标题文字左对齐，不再掉回上一级左边距。
- **整条不分页**：每条目录项设置「段中不分页」，跨页时整条移到下一页，不会被切成两半。
- **层级字号**：1 级黑体 10.5pt 加粗、2 级宋体 10pt、3 级宋体 9pt，缩进 0 / 1.2 / 2.0 cm。

### 实现方式（可复现）
- 目录不再是 Word 域、也不再是表格，而是**按 `build/toc.json` 生成的 OOXML 段落**（`scripts/docx-toc.mjs` + `scripts/replace-docx-placeholder.ps1`）：pandoc 产出的 docx 里留一个原生 OOXML 占位段落，排版脚本按条目逐段生成并整体替换。
- 页码仍是**两遍法**：第一遍出 PDF → 从 PDF 文本逐页定位标题 → 第二遍写回真实页码。
- 校验：`docs:manual:verify` 逐条比对目录页码（本次 239 条，**0 条不一致**）、逐页检查页眉与空白页（**页眉缺失 0 页**）。

### 交付
- `docs/pdf/STM32-Forge-Manual-v1.0.3.pdf`：**82 页**（目录 6 页 + 正文 76 页），黑白、页眉页码、字体内嵌。
- Release 附件 `STM32-Forge-Manual.pdf`：稳定下载地址 <https://github.com/kcylp/dsh-stm32-forge/releases/latest/download/STM32-Forge-Manual.pdf>。

## v1.0.1 — 手把手手册（Markdown + PDF）（2026-12-08）

功能面与 v1.0.0 **没有区别**。这一版只做一件事：把"看完就能自己动手"的完整手册写出来，并排版成可打印的 PDF。

### 新增
- `docs/MANUAL.md` + `docs/pdf/STM32-Forge-Manual-v1.0.3.pdf`：**78 页**完整使用手册，13 章，三级编号（1 / 1.1 / 1.1.1）。
  - 第 0–1 章：这本手册怎么用、能做什么 / 不做什么、关键概念
  - 第 2–3 章：环境准备与安装（四个入口逐条命令 + 每步预期输出 + 三层验证 + 失败分支）
  - 第 4 章：**空目录 → 灯在闪的七步闭环**（每步：目的 / 操作 / 预期输出 / 失败处理），外加"灯没闪"的五分支排查
  - 第 5–6 章：日常循环（USER CODE、编码矩阵、诊断归类、体积快照）、`.ioc` 事务四步
  - 第 7–8 章：调试（断点预算、内存、反汇编、栈、符号、观察点）、运行时（串口 / RTT / 寄存器 / 监视）
  - 第 9–11 章：Keil 与 J-Link 两条替代路线、工程卡与体积优化、MCP 客户端里的五个高频指令模板
  - 第 12–13 章：系统化排错（决策树 + 症状表 + 证据收集 + 求助模板）、附录（43 工具速查、环境变量、CLI、文件地图、验收清单、18 条 FAQ）

### 排版（PDF）
- **全黑白**：所有样式颜色归零、去掉底纹；代码块用**黑色左侧竖线**标识，不依赖彩色。
- **页眉**：纯文字 + 页码（第 N 页），宋体 9pt 黑色，无彩色、无底色。
- **分页**：只在标题页与目录之间分页，正文连续排版、不硬插分页；逐页校验，正文中文字量少于 300 字符的页为 **0**。
- **目录**：静态表格 + 真实页码（两遍法：第一遍出 PDF、抽页码，第二遍写回）；实测抽查 92 条 **0 条不一致**；PDF 侧边栏另有三级书签。
- **字体**：正文宋体、标题黑体、代码 Consolas，全部内嵌子集（`pdffonts` 可验）。
- 版面 A4、页边距 2.2 / 2.0 cm、表格 9pt 细黑框、行距 1.3。

### 工程化（可复现）
- `pnpm run docs:manual`：Markdown 合并 → 目录注入 → pandoc docx → OOXML 排版（`scripts/docx-typography.ps1`，纯 XML 操作，不依赖 Word、不会卡在 COM 对话框）。
- `pnpm run docs:manual:pages` / `docs:manual:verify`：两遍法取页码、校验页码 / 页眉 / 空白页。
- `docs:tools` 继续从运行期 schema 生成工具参考。

## v1.0.0 — 文档发布（2026-12-07）

功能面与 v0.5.1 **没有区别**，这一版只解决一件事：**把文档写到"照着做就能学会"的程度**。

### 新增文档
- `docs/INSTALL.md` **安装与部署手册**（完整重写）：四种安装方式逐条命令 + 每步预期输出；三层安装后验证；环境变量与配置文件全表（含旧名映射）；可选工具链矩阵；升级/降级/回滚/卸载；文件地图（哪些能删）；**16 条症状的排错手册**；安全与合规声明。
- `docs/USAGE.md` **使用手册**（新增）：从空目录到灯在闪的 6 步闭环（每步写清"该说什么 / 调什么工具 / 应该看到什么"）；日常循环；`.ioc` 事务四步；USER CODE 与编码矩阵；编译诊断归类；烧录门禁；调试（断点/内存/反汇编/栈/符号）；运行时（串口/RTT/寄存器/监视）；**Keil 路线**；**J-Link 路线**；工程卡与能力清单；体积管理；**MCP 客户端里的话术与限制**；失败语义速查；红线纪律；术语表。
- `docs/TOOLS.md` **工具参考**（新增，由 `scripts/gen-tools-doc.mjs` 从**运行期 schema** 生成）：43 个工具按 12 组编排，逐个给参数表（名称/类型/必填/说明）与失败语义。因为是从 schema 生成，**参数名与枚举值不会和代码漂移**。

### 仓库整理
- 清理历史版本 tag，只保留当前版本（旧版本仍可从 commit 历史取回）。
- README 顶部改成**文档索引**，三条主入口一眼可见。

### 为什么要单开一个 v1.0.0
"能跑"和"别人能照着跑起来"是两件事。v0.5.1 做到了前者，这一版补后者——所以按语义化版本升到 1.0.0：接口与行为冻结，之后只做兼容性演进。

## v0.5.0 — 身份收尾与护栏（2026-12-07）

### 改名（带完整兼容）
- 数据目录：`~/.dsh-stm32` → **`~/.stm32-forge`**。第一次启动时若新目录不存在、旧目录存在，**改名（rename）一次**；rename 失败（跨盘 / 被占用）就原地继续用旧目录并给出说明。两个目录都在时用新的，旧的留着当回滚来源，不删不合并。
- 环境变量：`DSH_STM32_*` → **`STM32_FORGE_*`**（106 个源文件里 358 处调用点）。**调用点不各自判断两次**：三个入口（DSH 的 `apply`、MCP 的 `createToolHost`、CLI 的 `main`）各调一次 `adoptLegacyEnv()`，把旧变量**复制**成新名（新名已存在则不覆盖），之后代码只认新名。
- `engine/paths.ts` 是唯一保留旧名字面量的地方（兼容层），并因此有了自己的用例。

### 新增护栏（CI）
- `scripts/check-guards.mjs`：单文件行数**棘轮** + assets 体积预算。
  - 目标 ≤1500 行；当前 4 个历史文件超限（`ioc-plan.ts` 1955、`msys2-install.ts` 2514、`serial.ts` 2114、`web-api.ts` 1577），基线锁住"只许变小"，新增的超大文件直接失败。
  - `assets/` 预算 13 MB（当前 12.48 MB）。

### 关于「包体 <5 MB」
- 实测：`npm pack` 的**压缩后**体积 **2.01 MB**（344 个文件）——**目标达成**。之前把后者写成"没做"是我量错了口径：assets 里是文本头文件，压缩比接近 10:1，解包后 15.4 MB（assets 12.48 MB），但用户实际下载的是 2.01 MB。
- 解包后的 12.48 MB 是**有意**的：SVD / CMSIS 头 / 启动文件 / 链接脚本随包发布，换来装完离线可用。要把它也压下去必须改成运行时下载，代价是离线机器首次使用直接不可用——列为 v0.6 的可选发行形态，不做默认。
- 护栏里加了这项检查：`npm pack` 压缩后 >5 MB 直接失败（当前 2.01 MB）。

### 用例
- `1217 pass / 0 fail`（新增 5 条：旧环境变量映射且不覆盖新名、`forgeEnv`/`forgeHomeDir` 优先级、旧目录改名一次、两目录并存时不动旧的、都没有时不预先建目录）。

## v0.4.1 — 编码的最后一公里与体积差（2026-12-06）

### 新增
- **UTF-16 源文件**：`engine/text-file.ts` 现在识别 UTF-16LE/BE（Windows 记事本「另存为 Unicode」、部分 Keil 老工程的真实形态）。LE 可读也可写回（BOM 与中文注释字节不变），BE 只读、写回时明确拒绝——因为 BE 的行分割是双字节对齐的，按字节拼接会切坏。
- `engine/size.ts`：构建间体积快照（`<工程>/.dsh-stm32/size.json`）。`stm32_build` 成功后记一次并在 notes 里给带正负号的差值；工程卡刷新时也会记。没有基线就说"基线已记录"，没变就写 `±0`，绝不编一个数。
- GBK 这一层不需要新写：上游（jingyu，Apache-2.0）已有「检测 → 按行字节级拼接 → 非 ASCII 写入 GBK 时拒绝」的完整实现，本仓库保留并用原有 9 条用例继续守着（`patchUserCode` 在 GBK 文件里只改 USER CODE 块，中文注释字节不变）。

### 修
- `lineStarts()` 按单字节 `+1` 找行首：UTF-16 下换行字节是 `0a 00`，行首会落在半个字符上，插进去的第一行必然乱码。改成按编码跨 1 或 2 字节。这条是写 UTF-16 用例时当场红出来的。
- `replaceLineRange()` 的行尾字节原来固定按 UTF-8 写，UTF-16 下会多出半个字符；现在走 `encodeText(eol, encoding)`。

### 用例
- `1212 pass / 0 fail`（新增 4 条：UTF-16LE 识别/解码、UTF-16LE 下 patch 后 BOM 与中文注释字节不变、UTF-16BE 只读、体积差的基线与正负号与坏文件降级）。

## v0.4.0 — 工程事实与可读性（2026-12-06）

从 `Airls-bubble/dsh-plugin-stm32-workbench`（MIT，Copyright (c) 2026 nexsjournal）吸收工程事实层与诊断可读性。

### 新增工具（42 → 43）
- `stm32_project_card`：`read` / `write` / `refresh`。把工程事实落到 `dsh/mcu.json`（schema `dsh-mcu/2`）：芯片、Flash/RAM 容量与起点、时钟、调试口、引脚、外设、中断、构建系统种类与工程文件、产物、镜像体积，以及**人话能力清单**（串口通信 / I2C / SPI / PWM / 模拟采样 / CAN / USB / RTC / 看门狗 / 数字 IO），每条能力都带证据（`.ioc` 键或源码里的 `HAL_*` 调用）。

### 新增引擎
- `engine/card.ts`：采集 + 读写 + `diffCards`。三条设计约束：**工具链无关**（只写"构建系统是哪种 + 工程文件在哪"，不写会过期的版本号）、**读要宽容**（未知字段进 `extra`，写回时**摊平**回顶层而不是嵌套成 `extra: {…}`）、**事实来自证据**（每个字段能指回 `.ioc` 键 / 源码调用 / 产物字节数）。
- `engine/diag.ts`：gcc 与 Keil 的编译输出归一化成同一结构，按病根归类（`missing-header` / `undefined-symbol` / `type-error` / `syntax` / `region-overflow` / `*-other`），每类给一句下一步动作；认不出就归 `other`，绝不硬猜。

### 改动
- `stm32_build` 的 notes 多一条归类结论（例如「共 12 个错误…**优先修 missing-header**（9 条）」）。原文一条不少，归类只是索引。

### 用例
- `1208 pass / 0 fail`（新增 7 条：卡片事实/能力证据、写盘读回保留未知字段、换芯片 diff、无 `.ioc` 时的降级、gcc 归类、Keil 归类、认不出时的 `other`）。

### 尚未做（写在前面，不装作完成）
- GBK/UTF-8 编码感知的源码读写、构建间体积差的独立快照：排在 v0.4.1。
- 能力清单目前靠 `.ioc` 外设 + `HAL_*` 调用特征；业务语义（"这是个温控器"）不做推测。

# Changelog

本项目遵守 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## v0.3.1 — 构建与烧录的另一半：Keil 与 J-Link（2026-12-06）

补上 `Lylgj/dsh-stm32-toolkit`（MIT）的另一半：**不是所有人都用 GCC + CMake，也不是所有探针都是 ST-Link。**

### 新增
- `engine/uvprojx.ts`：Keil 工程只读解析——目标名、芯片、IROM/IRAM、内核/FPU/时钟/字节序、包含路径、宏、源文件清单、输出名、调试器；另含 **scatter 文件解析**（带 IAP bootloader 的工程，真实基址在 `.sct` 里而不是 `<Cpu>` 行，忽略它就是把镜像链到错地址）。
- `engine/keil.ts`：找 `UV4.exe`（`KEIL_UV4` / `KEIL_ROOT` / 常见安装位置，**不猜魔法路径**）→ `-b/-r -j0 -o <log>` → 日志解析成 `file:line:col + severity + code`，体积按 `Program Size: Code/RO/RW/ZI` 折算成 Flash（Code+RO+RW）与 RAM（RW+ZI）；找不到 UV4 时返回「未安装 + 怎么装」，不是异常。
- `engine/jlink.ts`：找 SEGGER Commander → 生成**可复现的脚本**（`device / si SWD / speed / connect / r / h / loadfile / r / g / qc`）→ 判定只看 SEGGER 自己的 `O.K.` 与 `Downloading`，失败给分类后的原因。
- `stm32_build`：`backend: "cmake" | "keil" | "auto"`（auto = 有 `.uvprojx` 且没有 `CMakeLists.txt` 时走 Keil）。
- `stm32_flash`：`backend` 增加 `"jlink"`，并新增 `device` / `speedKHz`（芯片名缺省从 `.ioc` 的 `Mcu.CPN` 读）。

### 修
- **定位并修掉了那个「偶发失败」**：`test/serial-units.test.mjs` 的 idle 用例。根因有两层——窗口只留了 `idle + 800 ms`（桥的空闲检查是定时轮询，负载高时还没轮到），而探测用的 `read` 本身会刷新桥的空闲计时，越探越不退出。改成 `idle + 4 s` + 最多两次尝试，并把两次仍存活的现场打印出来。连跑 3 次全绿。
- Keil `<Project>` 标签常带 `xmlns:xsi` 属性，原来的 `/<Project>/` 判断会把合法工程判成「不是 Keil 工程」。
- Keil 的宏列表用逗号分隔（`USE_HAL_DRIVER,STM32F103xB`），路径列表用分号：拆成 `splitKeilDefines` / `splitKeilList` 两个函数，不再互相将就。
- J-Link 的 `Verifying flash ... O.K.` 中间没有空格，原正则漏判 `verified`。

### 文档
- `docs/INSTALL.md` 的工具链表补上 Keil MDK（UV4 命令行）与 SEGGER J-Link（Commander）两行。

### 用例
- `1200 pass / 0 fail`（新增 10 条：uvprojx / UV4 日志 / Commander 脚本与输出，全部离线，不需要装 Keil 或 J-Link）。

## v0.3.0 — 符号表与调试观测量（2026-12-06）

从 `Lylgj/dsh-stm32-toolkit`（MIT，Copyright (c) 2026 Lylgj）吸收**符号与调试观测**部分，重写为 TS 并补上体积估算与地址符号化。

### 新增工具（37 → 42）
- `stm32_symbols`：解析 `.map`（Keil armlink / GNU ld）与 `.elf/.axf` 符号表；`summary` 给 Flash/RAM 体积与最占空间的符号、`list` 按名字查、`lookup` 把 `0x08000c4c` 翻成 `main+0x1c`。**不需要 arm-none-eabi-nm**。
- `stm32_breakpoint`：`list` / `add` / `remove` / `clear`，返回带命中次数与源码位置的结构化断点表；断点/观察点预算由会话在设置前校验（超限直接拒绝，而不是让 gdb 报 `Cannot insert breakpoint`）。
- `stm32_memory`：`x/Nxw` 的输出解析成「地址 + 字节 + ASCII」行。
- `stm32_disasm`：`disassemble` / `x/Ni $pc` 的输出解析成「地址 + 指令 + 所属符号 + 源码行」，`=>` 当前指令保留。
- `stm32_stack`：`bt` / `bt full` 解析成帧（帧号、函数、参数、源码位置），裸地址自动符号化。

### 新增引擎
- `engine/symbols.ts`：ELF32/64 小端解析（section flags 判 Flash/RAM：`.data` 双算、`.bss` 只算 RAM）、Keil/GNU map、mtime 缓存；非 ELF / 大端 / 截断文件一律返回 null 而不抛。
- `engine/gdb-parse.ts`：`parseHexDump` / `parseDisassembly` / `parseBacktrace` / `parseBreakpointList` 四个纯函数——「跑 gdb」与「看懂 gdb」分开，没有板子也能用真实格式做回归。

### 文档
- 新增 [docs/INSTALL.md](docs/INSTALL.md)：四种用法（DSH / MCP / CLI / 嵌 Host）、工具链可选说明、升级卸载、排错表。

### 修
- Keil map 的类型列（`Thumb Code` / `ARM Code` 带空格）用 `[A-Za-z ]+?` 会把两列吃在一起，改成显式枚举；Memory Map 的「Section Name + Object」按列拆开。
- `x/Nxb` 里 `0x` 前缀的字节也要给出 ASCII（原来一律给点）。

### 已知
- 全套用例偶尔出现一次偶发失败（重跑即过），尚未定位到具体套件；不掩盖，记在 [docs/ROADMAP.md](docs/ROADMAP.md) 的「待办」里。

## v0.2.0 — 四个入口里的后两个（2026-12-06）

**MCP stdio 入口 + CLI 入口落地**，与 DSH 入口吃同一份工具定义。

### 新增
- `src/mcp/subprocess-node.ts`：用 `node:child_process` 实现宿主的 `SubprocessService` 契约（argv 数组、输出收集式偏移读取、超限标 `lossy`、`terminate()` 连带进程树、abort 即终止）。引擎一行没改，只是换了这个接缝的另一侧。
- `src/mcp/host.ts`：给引擎一份"不是 DSH 的 DSH 环境"（tools.register 收集、jobs 进程内执行、workingDirectory = 启动 cwd）。不注册命令/SKILL/web 路由，也不往 `~/.dsh-stm32` 落证据。
- `src/mcp/server.ts` + `main.ts`：JSON-RPC 2.0 over stdio，实现 `initialize` / `tools/list` / `tools/call` / `ping`；未知方法回 `-32601`，未知工具回 `-32602`，工具失败回 `result.isError=true`（协议层不脏）。stdout 只写 JSON-RPC，日志一律 stderr。
- `src/cli/main.ts`：`tools | call | doctor | env | ioc | project | build | flash | mcp`。
- `src/tools/register-all.ts`：工具清单**收敛成唯一一处**，DSH / MCP / CLI 三个入口都只调它——想加工具只能加一行，漏了任何一侧都会被集合比对抓住。
- `docs/MCP.md`：Claude Code / Codex / Kun / WorkBuddy / Cursor 的接法与排错。
- package.json：`bin` 增加 `stm32forge`、`stm32forge-mcp`；`exports` 增加 `./mcp`。

### 修
- `test/run-units.mjs` 的套件清单是硬编码的：新增 `*.test.mjs` 不会自动跑、也不报错（等于假装测过）。改为与目录做**并集**，漏写会在输出里警告并补入。
- 基线从 `1176` 提到 `1180 pass / 0 fail`（新增 4 条 MCP/CLI 用例：工具数与重名、schema 关键字子集、`tools/call` 真跑只读工具、CLI 与注册表一致）。

### 验证
- 真 stdio 握手：`initialize` → `serverInfo.name=stm32-forge` / `protocolVersion=2025-06-18`；`tools/list` → 37 个工具；`tools/call stm32_assets` → 返回内置资源清单。
- CLI 实录：`node lib/cli/main.js doctor --dir <仓库>` 输出完整体检（缺 arm-none-eabi-gcc / cmake / ninja，无探针，gdb 端口空闲）。

## v0.1.0 — 引擎合并（2026-12-06）

第一个可安装版本：**DSH 入口完整可用**，MCP / CLI 入口排在 v0.2。

### 合并
- 以 `JingYu-er/dsh-stm32` v0.1.11（Apache-2.0）为引擎底座吸收：工具链探测与安装计划、`.ioc` 事务（计划 / 校验 / 备份 / 原子替换 / 回滚）、CubeMX 无头生成、18 族时钟规划、21 族设备库与寄存器模板、固件包安装、工程新建与导出、数据手册与器件检索、KiCad 读图、证据总线、调试台面板。
- 保留 37 个 `stm32_*` 工具、7 条斜杠命令、`stm32-workflow` SKILL 与调试台面板。
- 包名与 bundle 行改为 `dsh-stm32-forge`，可与上游插件并存安装而不冲突（**但请不要同时启用**：两者工具名相同，宿主会拒绝注册同名工具）。

### 修
- 删除上游遗留的 `test/web-api-units.test.mjs` 中引用 `lib/engine/ecad/pcb/ipc.js` 的用例：硬件侧在 0.1.9 已拆到 `dsh-ecad`，该 import 必然 `ERR_MODULE_NOT_FOUND`，整套夹具必红。留着它等于假装测过，故删除而非补桩。
- 基线：`1176 pass / 0 fail`（离线，不需要板子、不需要工具链）。

### 不做什么（写下来，免得后人再犯）
- 不随包分发 OpenOCD / J-Link / CubeMX / ST 固件包：一律「检测 → 出计划 → 用户确认 → 官方源安装 + sha256 校验」。GPL 与专有二进制不进仓库。
- 不起私有 backend 进程、不占私有端口、不要求切「单片机模式」才能用工具。
- 不做「12 MB 资源一刀切」：芯片事实随包，SVD / CMSIS 模板按需下载并逐文件校验。
- 不写死 Windows 盘符：路径全部来自配置、环境变量或发现结果。

## 路线
- v0.3：吸收 `Lylgj/dsh-stm32-toolkit`（MIT）的 GDB/MI 深度调试、J-Link、Keil uvprojx + UV4、ELF 体积。
- v0.4：吸收 `Airls-bubble/dsh-plugin-stm32-workbench`（MIT）的工程卡 `mcu.json`、功能契约、结构化编译诊断、编码感知源码读写、map 解析。
- v0.5：标识符换血与包体瘦身。
- v0.4：标识符彻底换血（`DSH_STM32_*` → `STM32_FORGE_*`，`~/.dsh-stm32` → `~/.stm32-forge`，保留旧名兼容读取）。
