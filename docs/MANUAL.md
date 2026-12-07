---
title: "STM32 Forge 使用手册"
subtitle: "从零到板子跑起来的完整操作指引"
version: "v1.0.2"
date: "2026-12-07"
---

# 目录

- [1 读这本手册之前](#1-读这本手册之前)
  - [1.1 这本手册解决什么问题](#11-这本手册解决什么问题)
  - [1.2 适合谁读](#12-适合谁读)
  - [1.3 手册的排版约定](#13-手册的排版约定)
  - [1.4 学习路径（建议）](#14-学习路径建议)
- [2 它是什么，以及它的边界](#2-它是什么以及它的边界)
  - [2.1 一句话说明](#21-一句话说明)
  - [2.2 它能做什么（能力矩阵）](#22-它能做什么能力矩阵)
  - [2.3 它不做什么（重要，避免期待错位）](#23-它不做什么重要避免期待错位)
  - [2.4 关键概念（先看一遍，后面会反复用到）](#24-关键概念先看一遍后面会反复用到)
- [3 环境准备](#3-环境准备)
  - [3.1 第一步：确认 Node.js](#31-第一步确认-nodejs)
    - [3.1.1 为什么要 Node](#311-为什么要-node)
    - [3.1.2 检查](#312-检查)
    - [3.1.3 判定与处理](#313-判定与处理)
  - [3.2 第二步：确认终端与路径习惯](#32-第二步确认终端与路径习惯)
    - [3.2.1 用哪个终端](#321-用哪个终端)
    - [3.2.2 建议的工作目录](#322-建议的工作目录)
  - [3.3 第三步：确认 Git（用 GitHub 方式安装时需要）](#33-第三步确认-git用-github-方式安装时需要)
  - [3.4 第四步：确认 DSH（用插件方式时需要）](#34-第四步确认-dsh用插件方式时需要)
  - [3.5 第五步：盘点工具链（可以缺，但要知道缺什么）](#35-第五步盘点工具链可以缺但要知道缺什么)
    - [3.5.1 一次性盘点](#351-一次性盘点)
    - [3.5.2 四条能力分别需要什么](#352-四条能力分别需要什么)
  - [3.6 第六步：确认探针（有板子才需要）](#36-第六步确认探针有板子才需要)
  - [3.7 本章验收](#37-本章验收)
- [4 安装](#4-安装)
  - [4.1 先选一条安装路线](#41-先选一条安装路线)
  - [4.2 路线 A：DeepSeek Harness 插件](#42-路线-adeepseek-harness-插件)
    - [4.2.1 确认 profile 名](#421-确认-profile-名)
    - [4.2.2 安装（从 GitHub，可指定版本）](#422-安装从-github可指定版本)
    - [4.2.3 完全重启宿主](#423-完全重启宿主)
    - [4.2.4 验证装上了](#424-验证装上了)
    - [4.2.5 离线 / 代理不通时的替代装法](#425-离线-代理不通时的替代装法)
    - [4.2.6 改代码时用源码安装（开发模式）](#426-改代码时用源码安装开发模式)
  - [4.3 路线 B：任何 MCP 客户端](#43-路线-b任何-mcp-客户端)
    - [4.3.1 准备包目录](#431-准备包目录)
    - [4.3.2 Claude Code](#432-claude-code)
    - [4.3.3 Codex](#433-codex)
    - [4.3.4 Kun / WorkBuddy / Cursor / 其它](#434-kun-workbuddy-cursor-其它)
    - [4.3.5 两个必须记住的点](#435-两个必须记住的点)
  - [4.4 路线 C：命令行](#44-路线-c命令行)
  - [4.5 路线 D：嵌入你自己的 Host](#45-路线-d嵌入你自己的-host)
  - [4.6 装编译与烧录工具链（可选，但编译烧录要用）](#46-装编译与烧录工具链可选但编译烧录要用)
    - [4.6.1 先出计划（永远先出计划）](#461-先出计划永远先出计划)
    - [4.6.2 确认后真装](#462-确认后真装)
    - [4.6.3 装完自检](#463-装完自检)
  - [4.7 装 CubeMX 与固件包（只有"新建 HAL 工程 / 改完 .ioc 重新生成"需要）](#47-装-cubemx-与固件包只有新建-hal-工程-改完-ioc-重新生成需要)
    - [4.7.1 CubeMX](#471-cubemx)
    - [4.7.2 固件包](#472-固件包)
  - [4.8 安装后三层验证（缺一不可）](#48-安装后三层验证缺一不可)
    - [4.8.1 第一层：进程内工具清单](#481-第一层进程内工具清单)
    - [4.8.2 第二层：MCP 协议握手](#482-第二层mcp-协议握手)
    - [4.8.3 第三层：在宿主里真能用](#483-第三层在宿主里真能用)
  - [4.9 升级、降级、卸载](#49-升级降级卸载)
    - [4.9.1 DSH 插件](#491-dsh-插件)
    - [4.9.2 MCP / CLI](#492-mcp-cli)
  - [4.10 首次配置（可选）](#410-首次配置可选)
    - [4.10.1 配置文件](#4101-配置文件)
    - [4.10.2 关键环境变量](#4102-关键环境变量)
- [5 第一条闭环：从空目录到灯在闪](#5-第一条闭环从空目录到灯在闪)
  - [5.1 第 1 步：体检（约 2 秒）](#51-第-1-步体检约-2-秒)
    - [5.1.1 目的](#511-目的)
    - [5.1.2 操作](#512-操作)
    - [5.1.3 应该看到什么](#513-应该看到什么)
    - [5.1.4 如果没看到预期结果](#514-如果没看到预期结果)
  - [5.2 第 2 步：建工程（约 2 秒）](#52-第-2-步建工程约-2-秒)
    - [5.2.1 目的](#521-目的)
    - [5.2.2 操作](#522-操作)
    - [5.2.3 应该看到什么](#523-应该看到什么)
    - [5.2.4 如果没看到预期结果](#524-如果没看到预期结果)
  - [5.3 第 3 步：生成代码（首次 2–3 分钟）](#53-第-3-步生成代码首次-23-分钟)
    - [5.3.1 目的](#531-目的)
    - [5.3.2 操作](#532-操作)
    - [5.3.3 应该看到什么](#533-应该看到什么)
    - [5.3.4 如果没看到预期结果](#534-如果没看到预期结果)
  - [5.4 第 4 步：写业务代码（只写 USER CODE）](#54-第-4-步写业务代码只写-user-code)
    - [5.4.1 目的](#541-目的)
    - [5.4.2 操作](#542-操作)
    - [5.4.3 应该看到什么](#543-应该看到什么)
    - [5.4.4 如果没看到预期结果](#544-如果没看到预期结果)
  - [5.5 第 5 步：编译（首次约 8 秒）](#55-第-5-步编译首次约-8-秒)
    - [5.5.1 目的](#551-目的)
    - [5.5.2 操作](#552-操作)
    - [5.5.3 应该看到什么](#553-应该看到什么)
    - [5.5.4 如果没看到预期结果](#554-如果没看到预期结果)
  - [5.6 第 6 步：烧录（约 2 秒）](#56-第-6-步烧录约-2-秒)
    - [5.6.1 目的](#561-目的)
    - [5.6.2 操作](#562-操作)
    - [5.6.3 应该看到什么](#563-应该看到什么)
    - [5.6.4 三道门禁（会被直接拒绝，不是警告）](#564-三道门禁会被直接拒绝不是警告)
    - [5.6.5 如果没看到预期结果](#565-如果没看到预期结果)
  - [5.7 第 7 步：回读寄存器，确认真的在跑](#57-第-7-步回读寄存器确认真的在跑)
    - [5.7.1 目的](#571-目的)
    - [5.7.2 操作](#572-操作)
    - [5.7.3 应该看到什么](#573-应该看到什么)
    - [5.7.4 如果没看到预期结果](#574-如果没看到预期结果)
  - [5.8 全流程复盘](#58-全流程复盘)
  - [5.9 灯没闪：五个分支](#59-灯没闪五个分支)
    - [5.9.1 分支一：代码真的进去了吗](#591-分支一代码真的进去了吗)
    - [5.9.2 分支二：产物是新的吗](#592-分支二产物是新的吗)
    - [5.9.3 分支三：烧进去的是这个产物吗](#593-分支三烧进去的是这个产物吗)
    - [5.9.4 分支四：程序卡在哪](#594-分支四程序卡在哪)
    - [5.9.5 分支五：板子上的 LED 到底是哪个脚](#595-分支五板子上的-led-到底是哪个脚)
  - [5.10 本章验收](#510-本章验收)
- [6 日常开发：改代码、编译、烧录、验证](#6-日常开发改代码编译烧录验证)
  - [6.1 一圈的标准动作](#61-一圈的标准动作)
    - [6.1.1 什么时候**不需要**重新生成代码](#611-什么时候不需要重新生成代码)
    - [6.1.2 一圈的实测耗时](#612-一圈的实测耗时)
  - [6.2 `stm32_code_patch` 的完整用法](#62-stm32codepatch-的完整用法)
    - [6.2.1 参数](#621-参数)
    - [6.2.2 三种常见用法](#622-三种常见用法)
    - [6.2.3 它保证什么、不保证什么](#623-它保证什么不保证什么)
    - [6.2.4 改错了怎么回滚](#624-改错了怎么回滚)
  - [6.3 编码：中文注释工程的注意事项](#63-编码中文注释工程的注意事项)
    - [6.3.1 四种情况的处理规则](#631-四种情况的处理规则)
    - [6.3.2 遇到 GBK 文件要写中文怎么办](#632-遇到-gbk-文件要写中文怎么办)
  - [6.4 编译产物与体积](#64-编译产物与体积)
    - [6.4.1 什么时候要 hex / bin](#641-什么时候要-hex-bin)
    - [6.4.2 体积数字从哪来](#642-体积数字从哪来)
    - [6.4.3 体积快照（自动）](#643-体积快照自动)
  - [6.5 编译诊断：怎么看、怎么修](#65-编译诊断怎么看怎么修)
    - [6.5.1 返回结构](#651-返回结构)
    - [6.5.2 归类结论怎么用](#652-归类结论怎么用)
    - [6.5.3 一个实战顺序](#653-一个实战顺序)
  - [6.6 换编译器/换后端](#66-换编译器换后端)
  - [6.7 本章验收](#67-本章验收)
- [7 改硬件配置：`.ioc` 事务](#7-改硬件配置ioc-事务)
  - [7.1 为什么必须走事务](#71-为什么必须走事务)
  - [7.2 第 1 步：看现状](#72-第-1-步看现状)
  - [7.3 补 Serial Wire（新手最容易漏的一步）](#73-补-serial-wire新手最容易漏的一步)
  - [7.4 第 2 步：出计划](#74-第-2-步出计划)
    - [7.4.1 只改时钟](#741-只改时钟)
    - [7.4.2 加一根 GPIO 输出](#742-加一根-gpio-输出)
    - [7.4.3 加一个按键中断](#743-加一个按键中断)
    - [7.4.4 启用外设（预设）](#744-启用外设预设)
    - [7.4.5 直接置某个键（细粒度兜底）](#745-直接置某个键细粒度兜底)
    - [7.4.6 计划里有什么](#746-计划里有什么)
  - [7.5 第 3 步：落盘](#75-第-3-步落盘)
    - [7.5.1 回滚](#751-回滚)
  - [7.6 第 4 步：让 CubeMX 自己确认](#76-第-4-步让-cubemx-自己确认)
  - [7.7 完整的一次配置变更（示例：把串口打开）](#77-完整的一次配置变更示例把串口打开)
  - [7.8 高频改动的参数速查](#78-高频改动的参数速查)
  - [7.9 两个硬要求（写进生成器的检查）](#79-两个硬要求写进生成器的检查)
  - [7.10 本章验收](#710-本章验收)
- [8 调试：断点、内存、反汇编、栈、符号](#8-调试断点内存反汇编栈符号)
  - [8.1 先理解"探针所有权"](#81-先理解探针所有权)
    - [8.1.1 释放探针的三个时机](#811-释放探针的三个时机)
  - [8.2 抓一次现场：`stm32_debug_run`](#82-抓一次现场stm32debugrun)
    - [8.2.1 典型用法：为什么它卡住了](#821-典型用法为什么它卡住了)
  - [8.3 连续调试：会话 + eval](#83-连续调试会话-eval)
    - [8.3.1 开会话](#831-开会话)
    - [8.3.2 执行 gdb 命令](#832-执行-gdb-命令)
    - [8.3.3 关会话](#833-关会话)
  - [8.4 断点：`stm32_breakpoint`](#84-断点stm32breakpoint)
    - [8.4.1 四个动作](#841-四个动作)
    - [8.4.2 返回](#842-返回)
    - [8.4.3 硬件断点预算（必须知道）](#843-硬件断点预算必须知道)
  - [8.5 读内存：`stm32_memory`](#85-读内存stm32memory)
    - [8.5.1 典型用法](#851-典型用法)
  - [8.6 反汇编：`stm32_disasm`](#86-反汇编stm32disasm)
    - [8.6.1 典型用法：编译器把代码优化掉了？](#861-典型用法编译器把代码优化掉了)
  - [8.7 调用栈：`stm32_stack`](#87-调用栈stm32stack)
    - [8.7.1 怎么读](#871-怎么读)
  - [8.8 符号：`stm32_symbols`](#88-符号stm32symbols)
    - [8.8.1 体积估算规则（值得知道）](#881-体积估算规则值得知道)
  - [8.9 观察点：`stm32_watch`](#89-观察点stm32watch)
    - [8.9.1 典型用法：变量被谁改了](#891-典型用法变量被谁改了)
  - [8.10 一个完整的排查剧本（从"没反应"到"定位那行"）](#810-一个完整的排查剧本从没反应到定位那行)
  - [8.11 本章验收](#811-本章验收)
- [9 运行时观测：串口、RTT、寄存器、监视](#9-运行时观测串口rtt寄存器监视)
  - [9.1 串口：`stm32_serial`](#91-串口stm32serial)
    - [9.1.1 七个动作](#911-七个动作)
    - [9.1.2 典型流程](#912-典型流程)
    - [9.1.3 参数默认值与限制](#913-参数默认值与限制)
    - [9.1.4 串口没输出时的排查顺序](#914-串口没输出时的排查顺序)
  - [9.2 RTT：`stm32_rtt`](#92-rttstm32rtt)
    - [9.2.1 它解决什么问题](#921-它解决什么问题)
    - [9.2.2 前提](#922-前提)
    - [9.2.3 四个动作](#923-四个动作)
    - [9.2.4 三个常见坑](#924-三个常见坑)
  - [9.3 寄存器：`stm32_regs_read`](#93-寄存器stm32regsread)
    - [9.3.1 三种写法](#931-三种写法)
    - [9.3.2 返回里的位域解释](#932-返回里的位域解释)
    - [9.3.3 几个立刻可用的判据](#933-几个立刻可用的判据)
    - [9.3.4 读取语义](#934-读取语义)
  - [9.4 表达式监视：`stm32_watch`](#94-表达式监视stm32watch)
  - [9.5 四通道怎么配合](#95-四通道怎么配合)
  - [9.6 本章验收](#96-本章验收)
- [10 两条替代路线：Keil 与 J-Link](#10-两条替代路线keil-与-j-link)
  - [10.1 Keil 路线（UV4 命令行）](#101-keil-路线uv4-命令行)
    - [10.1.1 前提](#1011-前提)
    - [10.1.2 构建](#1012-构建)
    - [10.1.3 它到底做了什么](#1013-它到底做了什么)
    - [10.1.4 两个必须知道的点](#1014-两个必须知道的点)
    - [10.1.5 找不到 UV4 时](#1015-找不到-uv4-时)
    - [10.1.6 Keil 路线的限制（诚实清单）](#1016-keil-路线的限制诚实清单)
  - [10.2 J-Link 路线](#102-j-link-路线)
    - [10.2.1 前提](#1021-前提)
    - [10.2.2 烧录](#1022-烧录)
    - [10.2.3 它生成了什么](#1023-它生成了什么)
    - [10.2.4 成功判定](#1024-成功判定)
    - [10.2.5 找不到 JLink.exe 时](#1025-找不到-jlinkexe-时)
    - [10.2.6 J-Link 路线的限制](#1026-j-link-路线的限制)
  - [10.3 三条烧录后端横向对比](#103-三条烧录后端横向对比)
  - [10.4 本章验收](#104-本章验收)
- [11 工程事实、体积与优化](#11-工程事实体积与优化)
  - [11.1 工程卡：让"这个工程是什么"不必重新猜](#111-工程卡让这个工程是什么不必重新猜)
    - [11.1.1 问题](#1111-问题)
    - [11.1.2 一道命令生成](#1112-一道命令生成)
    - [11.1.3 卡里有什么](#1113-卡里有什么)
    - [11.1.4 能力清单长什么样](#1114-能力清单长什么样)
    - [11.1.5 换芯片/换构建系统时](#1115-换芯片换构建系统时)
    - [11.1.6 为什么它"工具链无关"](#1116-为什么它工具链无关)
  - [11.2 体积：三个数字要看懂](#112-体积三个数字要看懂)
    - [11.2.1 三个来源](#1121-三个来源)
    - [11.2.2 构建间差值（自动）](#1122-构建间差值自动)
  - [11.3 谁吃掉了 Flash：`stm32_symbols summary`](#113-谁吃掉了-flashstm32symbols-summary)
  - [11.4 地址反查：`stm32_symbols lookup`](#114-地址反查stm32symbols-lookup)
  - [11.5 容量超了怎么办（`region-overflow` 的完整处理路径）](#115-容量超了怎么办region-overflow-的完整处理路径)
  - [11.6 和硬件对账：AGENTS 场景下的工程卡用法](#116-和硬件对账agents-场景下的工程卡用法)
  - [11.7 本章验收](#117-本章验收)
- [12 在 MCP 客户端里做同样的活](#12-在-mcp-客户端里做同样的活)
  - [12.1 能力对照：有与没有](#121-能力对照有与没有)
  - [12.2 第一次连上：三句话确认它真的可用](#122-第一次连上三句话确认它真的可用)
  - [12.3 各客户端的话术模板](#123-各客户端的话术模板)
    - [12.3.1 Claude Code](#1231-claude-code)
    - [12.3.2 Codex](#1232-codex)
    - [12.3.3 Kun / WorkBuddy / Cursor](#1233-kun-workbuddy-cursor)
  - [12.4 必须在客户端里说清的两件事](#124-必须在客户端里说清的两件事)
    - [12.4.1 工程在哪](#1241-工程在哪)
    - [12.4.2 目标是什么、怎么算成功](#1242-目标是什么怎么算成功)
  - [12.5 五个高频任务的完整指令模板](#125-五个高频任务的完整指令模板)
    - [12.5.1 新建工程并点灯](#1251-新建工程并点灯)
    - [12.5.2 改时钟到 72 MHz](#1252-改时钟到-72-mhz)
    - [12.5.3 加一路串口](#1253-加一路串口)
    - [12.5.4 排查"烧完没反应"](#1254-排查烧完没反应)
    - [12.5.5 体积优化](#1255-体积优化)
  - [12.6 团队协作的三个约定（建议写进仓库）](#126-团队协作的三个约定建议写进仓库)
  - [12.7 MCP 侧的排错速查](#127-mcp-侧的排错速查)
  - [12.8 本章验收](#128-本章验收)
- [13 系统化排错](#13-系统化排错)
  - [13.1 三条铁律](#131-三条铁律)
  - [13.2 决策树：从"它不工作"开始](#132-决策树从它不工作开始)
  - [13.3 分阶段排查](#133-分阶段排查)
    - [13.3.1 安装期：工具不存在](#1331-安装期工具不存在)
    - [13.3.2 工程期：找不到工程 / 读不到 `.ioc`](#1332-工程期找不到工程-读不到-ioc)
    - [13.3.3 构建期：编译失败](#1333-构建期编译失败)
    - [13.3.4 烧录期：烧不进去](#1334-烧录期烧不进去)
    - [13.3.5 运行期：烧进去了但不工作](#1335-运行期烧进去了但不工作)
    - [13.3.6 调试期：拿不到数据](#1336-调试期拿不到数据)
  - [13.4 症状速查表](#134-症状速查表)
  - [13.5 证据怎么收集（求助前必做）](#135-证据怎么收集求助前必做)
    - [13.5.1 四个来源](#1351-四个来源)
    - [13.5.2 一条命令导出结构化结果](#1352-一条命令导出结构化结果)
    - [13.5.3 求助模板（照这个贴，别人能一次看懂）](#1353-求助模板照这个贴别人能一次看懂)
  - [13.6 本章验收](#136-本章验收)
- [14 附录](#14-附录)
  - [14.1 43 个工具速查表](#141-43-个工具速查表)
  - [14.2 环境变量总表](#142-环境变量总表)
  - [14.3 CLI 子命令速查](#143-cli-子命令速查)
  - [14.4 目录与文件地图](#144-目录与文件地图)
    - [14.4.1 包内（只读）](#1441-包内只读)
    - [14.4.2 用户目录（可删，会重建）](#1442-用户目录可删会重建)
    - [14.4.3 工程内（插件写的）](#1443-工程内插件写的)
  - [14.5 逐章验收清单](#145-逐章验收清单)
  - [14.6 常见问题（FAQ）](#146-常见问题faq)
  - [14.7 版本与变更政策](#147-版本与变更政策)

全书共 14 章、267 个标题（三级编号）。打印版：[PDF](pdf/STM32-Forge-Manual-v1.0.3.pdf)；可编辑版：[Word](word/STM32-Forge-Manual-v1.0.3.docx)。

# 1 读这本手册之前

## 1.1 这本手册解决什么问题

STM32 Forge 是一个把「嵌入式开发里那些最容易卡住的机械环节」交给 AI 执行的工具层：环境探测、`.ioc` 配置事务、代码生成、编译、烧录、调试、寄存器回读。它既能作为 **DeepSeek Harness 插件**使用，也能通过 **MCP** 接入 Claude Code、Codex、Kun、WorkBuddy 等客户端，还能用**命令行**单独跑。

这本手册只回答一件事：**你要完成某个具体任务，应该按什么顺序做什么，看到什么才算成功，没看到怎么办。**

它不是 API 文档（那是《工具参考》），也不是营销材料。手册里出现的每一条命令、每一个参数、每一段输出，都在真实机器上跑过；凡是无法验证的内容，手册会明说"未经实机验证"，不会写成既定事实。

## 1.2 适合谁读

| 读者 | 建议读法 |
|---|---|
| 第一次接触 STM32 的新手 | 从第 2 章顺序读到第 6 章，先把"空目录到灯在闪"走通一遍，再回头看细节 |
| 有经验但没接触过本工具的工程师 | 读第 4 章（安装）、第 5 章（闭环）、第 7 章（`.ioc` 事务）即可上手，其余按需查 |
| 要把这套东西接进团队流程的人 | 读第 3、11、12 章，配合《安装与部署手册》的合规与文件地图 |
| 只想排错的人 | 直接跳到第 13 章的系统化排错，按决策树走 |

## 1.3 手册的排版约定

| 记号 | 含义 |
|---|---|
| `等宽字体` | 命令、文件名、参数名、代码片段 |
| 「」 | 界面上的按钮、菜单、提示原文 |
| **加粗** | 关键动作或容易被忽略的前提 |
| 输出块 | 以 `输出` 开头的代码块是**真实输出样例**，用来对照你屏幕上的结果 |
| 失败分支 | 每个操作后面都写"如果没看到预期结果"，按它给的顺序排查，不要跳步 |

关于路径：手册里出现 `D:\work\blink` 这类路径都是**举例**，你可以换成自己机器上的任意目录；但**第一次操作时建议照抄**，跑通之后再改，避免把"路径写错"误判成"工具坏了"。

关于版本：本手册对应 **v1.0.2**。如果你的版本不是这个，先看第 4.9 节的升级方法。

## 1.4 学习路径（建议）

```
第 1 章  知道它能干什么、不能干什么（5 分钟）
第 2 章  把环境准备好（20 分钟，可跳过已就绪的部分）
第 3 章  安装并验证（15 分钟）
第 4 章  走通第一条闭环：空目录 → 灯在闪（30 分钟，含生成代码的等待）
第 5 章  学会日常循环：改代码 → 编译 → 烧录（10 分钟）
第 6 章  学会改硬件配置（按需，20 分钟）
第 7、8 章  调试与观测（按需）
第 9 章  如果你的工程是 Keil 或你用的是 J-Link（按需）
第 10、11 章  工程事实、体积、多客户端协作（按需）
第 12 章  出问题时回来查
```

第 5 章是分水岭：**没有把灯点亮之前，不要跳去学别的章节**。因为后面所有操作（改 `.ioc`、下断点、读寄存器）都以"这条链已经通了"为前提。

# 2 它是什么，以及它的边界

## 2.1 一句话说明

**STM32 Forge 把"工具链探测 → 建工程 → 改 `.ioc` → 生成代码 → 编译 → 烧录 → 调试 → 回读寄存器"这条链，变成一组模型可以调用的工具，并保证每一步都留下可核对的证据。**

它不替你写业务代码，也不替你做硬件设计。它做的是那条链上**最容易出错、最容易浪费时间、最容易"看起来成功其实没成功"**的部分。

## 2.2 它能做什么（能力矩阵）

| 能力面 | 覆盖范围 | 需要什么 |
|---|---|---|
| 环境探测与体检 | 工具链、探针、端口占用、构建产物、`.ioc` 告警 | 无（只读） |
| 建工程 | HAL 路线 21 个单核族；寄存器路线 21 族 | HAL 路线要 CubeMX + 固件包；寄存器路线不需要 CubeMX |
| 改 `.ioc` | 时钟规划 18 族；引脚/中断/外设预设（串口、SPI、I2C、TIM PWM、ADC） | 无（纯文本事务） |
| 生成代码 | CubeMX 无头生成，`USER CODE` 按标签搬回 | CubeMX（含内置 JRE） |
| 编译 | CMake + Ninja（GCC）；Keil UV4 命令行 | 对应工具链 |
| 烧录 | OpenOCD / STM32CubeProgrammer / J-Link | 对应工具 + 探针 |
| 调试 | GDB/MI：断点、观察点、内存、反汇编、栈、变量 | OpenOCD + gdb（或 J-Link） |
| 运行时观测 | 串口（Windows）、RTT、寄存器（带位域）、表达式监视 | 视功能而定 |
| 代码修改 | 只写 `USER CODE` 块；GBK / UTF-8 / UTF-16LE 编码感知 | 无 |
| 工程事实 | 工程卡 `dsh/mcu.json` + 人话能力清单 | 有 `.ioc` 即可 |
| 体积管理 | 镜像体积、构建间差值、最大符号排行、地址反查 | 有符号表或产物 |
| 读资料 | PDF 数据手册（文字/表格/曲线）、器件检索、KiCad 原理图只读解析 | poppler（PDF 部分） |

## 2.3 它不做什么（重要，避免期待错位）

1. **不做硬件设计**：原理图绘制、PCB、Gerber、BOM、EMC 不在这里（那是另一个插件 `dsh-ecad` 的领域；本工具只保留"只读地看 KiCad 原理图"这一小块，用于和 `.ioc` 对账）。
2. **不替代 IDE**：不提供代码编辑器的完整能力，不做 Git 操作。它改代码只改 `USER CODE` 块，其余交给你的编辑器。
3. **不静默装东西**：所有下载/安装动作默认只出计划，必须显式确认才执行；不写系统级 PATH、不要管理员权限、不装驱动。
4. **不猜**：芯片不支持、时钟不可达、调试脚本缺失时，它会明确说缺哪一项，而不是给一个"看起来能用"的结果。
5. **不包治百病**：业务逻辑正确性、硬件焊接问题、电源问题不在它的能力范围。

## 2.4 关键概念（先看一遍，后面会反复用到）

| 概念 | 说明 | 为什么重要 |
|---|---|---|
| **USER CODE 块** | CubeMX 生成的 `/* USER CODE BEGIN x */ … /* USER CODE END x */` 区域 | 重新生成代码时只有这段会被保留；写在外面会被覆盖 |
| **`.ioc` 文件** | CubeMX 的工程配置（纯文本 `key=value`），记录芯片、引脚、时钟、外设、中断 | 直接手改容易让 CubeMX 静默丢弃外设，所以本工具强制走事务 |
| **事务（plan/apply）** | 先出差异计划（不写盘）→ 校验 → 备份 → 原子替换 → 可回滚 | 让"改配置"变成可撤销、可核对的操作 |
| **探针（probe）** | ST-Link / DAPLink / CMSIS-DAP / J-Link 这类调试硬件 | 烧录和调试都要它；同一时刻只能有一个程序占用 |
| **SWD / Serial Wire** | 两根线的调试接口（PA13=SWDIO、PA14=SWCLK） | `.ioc` 里没启用它，烧录后芯片会"失联"，只能靠 BOOT0 救 |
| **工程卡** | `<工程>/dsh/mcu.json`，工具链无关的工程事实 + 能力清单 | 换会话、换人、换模型时不必重新猜"这个工程是什么" |
| **符号表** | `.elf` / `.axf` / `.map` 里的函数名与地址 | 把 `0x08000c4c` 翻译成 `main+0x1c`，把"卡死"变成"卡在哪个函数" |
| **后端（backend）** | 某个能力的具体实现路线：构建 `cmake`/`keil`，烧录 `openocd`/`cubeprogrammer`/`jlink` | 你的工程是 Keil 的还是 CMake 的、探针是 ST-Link 还是 J-Link，决定选哪个 |
| **证据（evidence）** | 每次工具调用的事件记录，落盘在 `~/.stm32-forge/evidence/` | 出问题时它是唯一可信的时间线 |


# 3 环境准备

本章的目标：**在你动手安装之前，确认这台机器具备运行条件，并知道缺什么、怎么补。** 全部做完大约 20 分钟；已经装过 Node 和编译工具链的人可以只做 3.1 和 3.5。

## 3.1 第一步：确认 Node.js

### 3.1.1 为什么要 Node

STM32 Forge 的引擎、DSH 插件入口、MCP server、CLI 全部运行在 Node 上。没有 Node，工具链再全也跑不起来。

### 3.1.2 检查

打开 **PowerShell**（开始菜单搜 "PowerShell"，用普通窗口即可，不需要管理员）：

```powershell
node -v
```

输出样例：

```
v22.17.0
```

### 3.1.3 判定与处理

| 看到什么 | 含义 | 处理 |
|---|---|---|
| `v20.x` / `v22.x` / `v24.x` 或更高 | 合格 | 继续 2.2 |
| `v18.x` 或更低 | 版本不够（要求 ≥ 20） | 到 <https://nodejs.org> 下载 LTS 版安装，装完**重开一个新终端**再验 |
| `'node' 不是内部或外部命令` | 没装或没进 PATH | 同上；安装时勾选 "Add to PATH" |

> **常见坑**：装完 Node 后不重开终端，`node -v` 仍是旧版本或找不到。PowerShell 的环境变量是进程启动时读取的，必须新开窗口。

## 3.2 第二步：确认终端与路径习惯

### 3.2.1 用哪个终端

手册里所有命令都用 **PowerShell** 语法。如果你用 `cmd.exe`，`$env:X` 这类写法不成立；如果你用 Git Bash，路径要写成 `/d/work/blink`。**建议统一用 PowerShell**，避免两套语法来回换。

### 3.2.2 建议的工作目录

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

## 3.3 第三步：确认 Git（用 GitHub 方式安装时需要）

```powershell
git --version
```

输出样例：

```
git version 2.47.1.windows.1
```

没有就装 <https://git-scm.com/download/win>（一路默认即可）。不用 GitHub 方式安装（改用本地 tarball 或目录）时可以跳过。

## 3.4 第四步：确认 DSH（用插件方式时需要）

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
| 有版本号 + `web`/`desktop` | 正常，记住这个 profile 名，第 4 章要用 |
| 有版本号但 profile 为空 | 当前 Harness 不是用 profile 启动的；第 4 章把命令里的 `web` 换成你的 profile 名 |
| `dsh` 不认识 | 你先用 MCP 或 CLI 方式（第 4.2、4.3 节），DSH 插件那条路以后再说 |

## 3.5 第五步：盘点工具链（可以缺，但要知道缺什么）

STM32 Forge **不需要**工具链就能安装、能读 `.ioc`、能算时钟、能出体检报告。但要做编译/烧录/调试，必须有对应程序。先盘点一遍，避免后面把"缺工具链"误判成"插件坏了"。

### 3.5.1 一次性盘点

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

### 3.5.2 四条能力分别需要什么

| 你要做的事 | 需要的程序 | 装法 |
|---|---|---|
| 编译（GCC 路线） | `arm-none-eabi-gcc`、`cmake`、`ninja` | 第 4.6 节的 `stm32_env_install`（一次性装齐，约 300 MB） |
| 编译（Keil 路线） | Keil MDK（`UV4.exe`） | 自行安装，然后设 `KEIL_ROOT` |
| 烧录 / 调试（OpenOCD 路线） | `openocd`、`arm-none-eabi-gdb`、SWD 探针 | 同上 `stm32_env_install` |
| 烧录（J-Link 路线） | SEGGER J-Link 软件（`JLink.exe`） | 自行安装，然后设 `JLINK_HOME` |
| 生成代码 / 建 HAL 工程 | STM32CubeMX（含内置 JRE）+ 对应固件包 | ST 官网安装（需账号）；固件包可用 `stm32_firmware_install` 代下 |
| 读 PDF 数据手册 | poppler（`pdftotext` / `pdftoppm`） | `pacman -S mingw-w64-ucrt-x86_64-poppler` |

> **不要现在就全装。** 第 4 章装完插件后，用 `stm32_doctor` 体检一次，它会**逐项**告诉你缺什么、装到哪、装完怎么自检——按它给的命令装，比照本表猜更准。

## 3.6 第六步：确认探针（有板子才需要）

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

## 3.7 本章验收

```powershell
node -v          # ≥ 20
git --version    # 用 GitHub 安装时需要
dsh --version    # 用 DSH 插件方式时需要
```

三条都符合预期，就可以进入第 4 章。任何一条不通过，先解决它——**不要带着半个环境往下走**，否则第 5 章的错误信息会把你带偏。


# 4 安装

本章把插件装上去，并确认"装上了、能用"。**装完不要急着建工程**，先按 4.8 做三层验证——安装环节的错误如果留到第 5 章才暴露，排查成本会翻几倍。

## 4.1 先选一条安装路线

| 你的主要使用方式 | 装哪条 | 得到什么 | 本章小节 |
|---|---|---|---|
| 在 DeepSeek Harness 里用 | 路线 A | 43 个工具 + 7 条斜杠命令 + SKILL + 调试台面板 + 设置页 | 4.2 |
| 在 Claude Code / Codex / Kun / WorkBuddy / Cursor 里用 | 路线 B | 同一套 43 个工具（MCP stdio） | 4.3 |
| 在终端/脚本/CI 里用 | 路线 C | `tools / doctor / env / project / build / flash / call` 子命令 | 4.4 |
| 在自己写的程序里用 | 路线 D | `createToolHost` / `createMcpServer` 编程接口 | 4.5 |

四条路线**互不冲突**，可以都装。工具集完全相同（同一份 `tools/register-all.ts`），不存在"插件里能用、命令行里另一个行为"。

## 4.2 路线 A：DeepSeek Harness 插件

### 4.2.1 确认 profile 名

```powershell
echo $env:DSH_PROFILE
```

- 输出 `web` → 下面命令里的 `--profile web` 照抄；
- 输出 `desktop` → 把 `web` 换成 `desktop`；
- 输出为空 → 把 `web` 换成你启动 `dsh` 时用的 profile 名。

### 4.2.2 安装（从 GitHub，可指定版本）

```powershell
dsh plugin --profile web add github:kcylp/dsh-stm32-forge#v1.0.2
```

预期输出（最后几行）：

```
dependencies:
+ dsh-stm32-forge github:kcylp/dsh-stm32-forge#v1.0.2
Done in 17.4s using pnpm v11.15.1
```

### 4.2.3 完全重启宿主

| 宿主形态 | 操作 |
|---|---|
| Web（在终端跑 `dsh web`） | 在该终端按 `Ctrl+C` 停掉，重新执行 `dsh web`；然后浏览器里按 `Ctrl+F5` 强制刷新 |
| 桌面版 | 从托盘图标退出（不是只关窗口），再启动 |

**为什么必须重启**：插件的 bundle 层只在进程启动时加载。只刷新浏览器，工具是有的，但**面板与设置页可能不挂载**，而且某些注册要等下一次进程启动才生效。

### 4.2.4 验证装上了

```powershell
dsh plugin --profile web why dsh-stm32-forge
```

预期输出包含 `1.0.0`。看不到就按 4.7 排错。

### 4.2.5 离线 / 代理不通时的替代装法

```powershell
# 在能联网的机器上打一个包
cd D:\work\dsh-stm32-forge
npm pack --pack-destination D:\work\packs

# 拷到目标机器后
dsh plugin --profile web add file:D:\work\packs\dsh-stm32-forge-1.0.0.tgz
```

如果安装时报 `Failed to connect ... over proxy 127.0.0.1`，说明本机代理没开。两种处理：打开代理；或清掉代理环境变量后直连重试：

```powershell
$env:HTTP_PROXY=''; $env:HTTPS_PROXY=''; $env:ALL_PROXY=''; $env:https_proxy=''
```

### 4.2.6 改代码时用源码安装（开发模式）

```powershell
git clone https://github.com/kcylp/dsh-stm32-forge.git D:\work\dsh-stm32-forge
cd D:\work\dsh-stm32-forge
pnpm install --frozen-lockfile
pnpm run build
dsh plugin --profile web add link:D:\work\dsh-stm32-forge
```

> **必须用 `link:`，不能用 `file:`**。`file:` 会把包复制进 profile，之后你重新 `pnpm run build` 生成的新 `lib/` 读不到，表现为"改了代码、重启后行为没变"。`link:` 读的是工作区里的 `lib/`。

## 4.3 路线 B：任何 MCP 客户端

### 4.3.1 准备包目录

```powershell
git clone https://github.com/kcylp/dsh-stm32-forge.git D:\work\dsh-stm32-forge
Test-Path D:\work\dsh-stm32-forge\lib\mcp\main.js
```

必须输出 `True`。仓库里**已经带编译好的 `lib/`**，不需要 `pnpm install`、不需要构建。

### 4.3.2 Claude Code

```powershell
claude mcp add stm32-forge --scope user -- node D:/work/dsh-stm32-forge/lib/mcp/main.js --cwd D:/work/blink
```

或者写进项目根的 `.mcp.json`：

```jsonc
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["D:/work/dsh-stm32-forge/lib/mcp/main.js", "--cwd", "D:/work/blink"]
    }
  }
}
```

### 4.3.3 Codex

编辑 `~/.codex/config.toml`：

```toml
[mcp_servers.stm32-forge]
command = "node"
args = ["D:/work/dsh-stm32-forge/lib/mcp/main.js", "--cwd", "D:/work/blink"]
```

### 4.3.4 Kun / WorkBuddy / Cursor / 其它

凡支持 `mcpServers` 的客户端都用这一段：

```jsonc
{
  "mcpServers": {
    "stm32-forge": {
      "command": "node",
      "args": ["D:/work/dsh-stm32-forge/lib/mcp/main.js"],
      "cwd": "D:/work/blink"
    }
  }
}
```

### 4.3.5 两个必须记住的点

1. **`--cwd` / `cwd` 决定工程解析的默认目录**。不设的话用进程 cwd（通常是客户端安装目录），你的工程永远解析不到。
2. **stdout 只有 JSON-RPC，日志全部走 stderr**。你不要去 stdout 里找"日志"——那里没有日志，只有响应。

## 4.4 路线 C：命令行

```powershell
cd D:\work\dsh-stm32-forge
node lib/cli/main.js tools
```

预期输出的开头：

```
43 个工具：
  stm32_assets              查看 / 校验 / 清理插件内置资源…
  stm32_board_info          MCU 事实文件…
  …
```

想变成全局命令：

```powershell
cd D:\work\dsh-stm32-forge
npm link
stm32forge tools          # 之后任意目录可用
stm32forge doctor --dir D:\work\blink
```

退出码：`0` 成功；`1` 失败（原因在 stderr，结构化结果用 `--json`）。

## 4.5 路线 D：嵌入你自己的 Host

```ts
import { createToolHost, createMcpServer, createNodeSubprocess } from "dsh-stm32-forge/mcp";
import { runBuild } from "dsh-stm32-forge/engine/build";

// 1) 只要工具定义
const host = createToolHost({ cwd: "D:/work/blink" });
console.log(host.tools.size);                       // 43

// 2) 或者起一个 MCP server 实例，自己接传输层
const server = createMcpServer({ cwd: "D:/work/blink", version: "1.0.0" });
const response = await server.handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/list" });

// 3) 或者只用引擎
await runBuild(createNodeSubprocess(), { projectDir: "D:/work/blink" });
```

`exports` 只对外暴露 `"."`、`"./client"`、`"./mcp"`、`"./engine/*"`，`tools/*` 拿不到——边界是物理的，不会出现"依赖内部实现"的意外。

## 4.6 装编译与烧录工具链（可选，但编译烧录要用）

### 4.6.1 先出计划（永远先出计划）

在 DSH 里说：

> 帮我装 STM32 的工具链，先出计划不要动磁盘

模型会调用 `stm32_env_install`（默认 `dryRun:true`）。返回里会列出：装到哪个目录、下载多大、要做哪几步、会改什么（PATH / 配置文件）。

### 4.6.2 确认后真装

调用 `stm32_env_install`，参数 `dryRun:false` + `confirm:true`。它会：

1. 下载 MSYS2（约 300 MB）；
2. `pacman -S` 装 `arm-none-eabi-gcc`、`arm-none-eabi-gdb`、`openocd`、`cmake`、`ninja`；
3. 把 `<msys64>/ucrt64/bin` 追加到**用户级** PATH（写前备份 `HKCU\Environment`，已在其中就不重复写）；
4. 把工具链位置写进 `~/.stm32-forge/config.json`。

### 4.6.3 装完自检

```powershell
arm-none-eabi-gcc --version
cmake --version
ninja --version
openocd --version
```

四条都有版本号输出即合格（**新开终端**再验，PATH 才生效）。

## 4.7 装 CubeMX 与固件包（只有"新建 HAL 工程 / 改完 .ioc 重新生成"需要）

### 4.7.1 CubeMX

到 ST 官网下载 STM32CubeMX（需要 myST 账号），默认安装即可。插件会自动在常见位置找它；也可以显式指定：

```powershell
[Environment]::SetEnvironmentVariable('STM32_CUBEMX_ROOT','C:/Program Files/STMicroelectronics/STM32Cube/STM32CubeMX','User')
```

### 4.7.2 固件包

两个办法：

- **在 CubeMX 里装**（推荐首次这样做）：CubeMX → `Help` → `Manage embedded software packages` → 选 `STM32F1` → `Install`。
- **用插件装**：`stm32_firmware_install`，默认只出计划；加 `dryRun:false, confirm:true` 才真下。

> **首次装某个"族 + 版本"的固件包时，CubeMX 要求你先在它的包管理器里点一次同意**。插件会如实报告"缺少哪个许可标签"，然后回退到 GitHub 拼包通道。这不是失败，是 ST 的许可流程。

## 4.8 安装后三层验证（缺一不可）

### 4.8.1 第一层：进程内工具清单

```powershell
cd D:\work\dsh-stm32-forge
node -e "import('dsh-stm32-forge/mcp').then(m=>{const h=m.createToolHost({});console.log('tools:',h.tools.size)})"
```

预期：`tools: 43`。

### 4.8.2 第二层：MCP 协议握手

```powershell
'{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' | node D:\work\dsh-stm32-forge\lib\mcp\main.js
'{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | node D:\work\dsh-stm32-forge\lib\mcp\main.js
```

第一行预期（节选）：

```
{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18","capabilities":{"tools":{"listChanged":false}},"serverInfo":{"name":"stm32-forge","version":"1.0.0"},"instructions":"STM32 Forge: …"}}
```

第二行预期：`"tools":[…]`，数组长度 43。

### 4.8.3 第三层：在宿主里真能用

在 DSH 里新开一个会话，说：

> 帮我体检一下 STM32 环境，工程目录用 D:\work\blink

预期：模型调用 `stm32_doctor` 并返回逐项结果；侧边栏「设置 → STM32 工具链」出现；会话页签出现「调试台」。

**面板/设置页不出现** → 99% 是浏览器页面没刷新，`Ctrl+F5` 一次。

## 4.9 升级、降级、卸载

### 4.9.1 DSH 插件

```powershell
# 升级/降级到指定版本
dsh plugin --profile web add github:kcylp/dsh-stm32-forge#v1.0.2

# 卸载
dsh plugin --profile web remove dsh-stm32-forge
```

升级/卸载后**完全重启宿主**。配置、工程、证据都在用户目录，卸载插件不会删除它们。

### 4.9.2 MCP / CLI

```powershell
cd D:\work\dsh-stm32-forge
git fetch --tags
git checkout v1.0.2
```

`lib/` 随仓库切换，不需要重新构建。

## 4.10 首次配置（可选）

### 4.10.1 配置文件

位置：`~/.stm32-forge/config.json`（Windows 即 `C:\Users\<你>\.stm32-forge\config.json`）。**可以不存在**，不存在时全部走自动发现。

```json
{
  "version": 1,
  "msys64": "C:/msys64",
  "binDirs": [],
  "cubeMxRoot": "",
  "packages": ["mingw-w64-ucrt-x86_64-arm-none-eabi-gcc", "mingw-w64-ucrt-x86_64-cmake"],
  "updatedAt": "2026-12-07T00:00:00.000Z"
}
```

| 字段 | 作用 | 填错的后果 |
|---|---|---|
| `msys64` | MSYS2 安装根 | 推导不出 `<msys64>/ucrt64/bin` 时报"找不到 gcc"，`stm32_doctor` 会列出搜过哪些目录 |
| `binDirs` | 额外工具链目录（优先于 `msys64` 推导） | 同上 |
| `cubeMxRoot` | CubeMX 安装根 | 生成代码报错；不影响编译烧录 |

优先级（从高到低）：**工具参数 > 环境变量 > 配置文件 > 内置发现**。

### 4.10.2 关键环境变量

| 变量 | 作用 | 默认 |
|---|---|---|
| `STM32_FORGE_HOME` | 数据根（配置/证据/快照） | `~/.stm32-forge` |
| `STM32_FORGE_OFFLINE` | `1` = 禁止联网下载 | 不设 |
| `STM32_BIN_DIRS` | 工具链目录候选，`;` 分隔，整份替换内置列表 | `C:/msys64/ucrt64/bin` 等 |
| `STM32_CUBEMX_ROOT` | CubeMX 安装根 | `C:/Program Files/STMicroelectronics/STM32Cube/STM32CubeMX` |
| `KEIL_ROOT` | Keil 安装根（`UV4.exe` 所在树） | 自动搜 `C:/Keil_v5` 等 |
| `JLINK_HOME` | SEGGER J-Link 安装根 | 自动搜 `Program Files/SEGGER/JLink` |

永久设置（用户级，不需要管理员）：

```powershell
[Environment]::SetEnvironmentVariable('KEIL_ROOT','C:/Keil_v5','User')
# 新开终端才生效
```

旧版本用的是 `DSH_STM32_*` 前缀：三个入口启动时会自动把它们复制成 `STM32_FORGE_*`（新名已存在则不覆盖），所以**旧配置不需要手工改**。


# 5 第一条闭环：从空目录到灯在闪

本章是整本手册的**分水岭**。走通它，你就掌握了后面所有操作的骨架；走不通，先别往后翻，按 5.9 的五分支排查。

**前提**（缺一条就先回前面补）：

| 前提 | 检查 | 对应章节 |
|---|---|---|
| 插件已装、宿主已重启 | 第 4.8 节三层验证通过 | 4.8 |
| GCC 工具链已就绪 | `arm-none-eabi-gcc --version` 有输出 | 4.6 |
| CubeMX 已装 + F1 固件包已装 | `stm32_doctor` 里 `cubemx` 一项为 OK | 4.7 |
| 探针已插、能被识别 | `stm32_doctor` 里 `USB:` 那一行有探针 | 3.6 |
| 有一块 STM32F103C8T6（蓝板/最小系统板均可） | — | — |

**时间预算**：首次全套约 5–8 分钟，其中 CubeMX 生成代码占 2–3 分钟。

**目标路径**：`D:\work\blink`（纯英文、无空格）。

---

## 5.1 第 1 步：体检（约 2 秒）

### 5.1.1 目的

在任何写盘动作之前，先确认"这台机器现在到底能做什么"。体检是**只读**的：查版本、查进程、查端口、查产物、查 `.ioc` 风险，不写任何文件。

### 5.1.2 操作

在 DSH 里说：

> 体检一下 D:\work\blink 的 STM32 环境

**工具**：`stm32_doctor`

也可以命令行跑：

```powershell
stm32forge doctor --dir D:\work\blink
```

### 5.1.3 应该看到什么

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

### 5.1.4 如果没看到预期结果

| 输出里的关键行 | 含义 | 怎么处理 |
|---|---|---|
| `MISS gcc` / `MISS cmake` / `MISS ninja` | 缺编译工具链 | 回 4.6 装齐，装完**新开终端**再体检 |
| `MISS cubemx` | CubeMX 没装或没被找到 | 装 CubeMX；或设 `STM32_CUBEMX_ROOT` |
| `USB：no-dap` | 没看到调试探针 | 换数据线、检查板载调试器跳线、确认 BOOT0 没接错 |
| `gdb 端口：3333（被占用）` | 有别的 openocd/gdb 在跑 | 关掉 VS Code 的调试会话，或用 `stm32_doctor` 输出里列出的残留进程 PID 结束它 |
| `阻塞项` 里出现 `.ioc 未启用 Serial Wire` | 这个工程烧完会失联 | 这份工程还没建，先忽略；建完工程会自带 SWD |

> **记住这条判据**：体检里 `能力：编译/烧录/调试` 四项全 OK，才继续第 2 步。缺一项就补一项，别硬上。

---

## 5.2 第 2 步：建工程（约 2 秒）

### 5.2.1 目的

生成一个**能直接编译**的 CMake 工程骨架：包含 CubeMX 认可的 `.ioc`（已配好 Serial Wire）、`CMakeLists.txt`、链接脚本、启动文件、`openocd.cfg`，以及 VS Code 的 `launch.json`/`tasks.json`。

### 5.2.2 操作

> 在 D:\work\blink 建一个 STM32F103C8T6 的闪灯工程

**工具**：`stm32_project_create`

| 参数 | 本例取值 | 说明 |
|---|---|---|
| `targetDir` | `D:\work\blink` | 目标目录；非空时默认拒绝（防误覆盖） |
| `route` | `hal`（默认） | 用 CubeMX 固件包建 HAL 工程；`register` 是不依赖 CubeMX 的寄存器版 |
| `mcu` | `STM32F103C8T6` | 决定启动文件、设备宏、链接脚本 |
| `projectName` | 缺省取目录名 | 决定 CMake 工程名 |

### 5.2.3 应该看到什么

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

### 5.2.4 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| `目标目录非空` | 目录里已有文件 | 换一个空目录，或加 `overwrite:true`（会覆盖，慎用） |
| `找不到固件包 STM32Cube_FW_F1_V1.8.7` | CubeMX 里没装 F1 固件包 | 回 4.7.2 装固件包，或用 `stm32_firmware_install` |
| `不支持双核 / MPU 系列` | 你选的芯片不在 HAL 建工程范围 | 换单核芯片，或改用 `route:"register"` |

---

## 5.3 第 3 步：生成代码（首次 2–3 分钟）

### 5.3.1 目的

`stm32_project_create` 放的是**骨架**：`Core/Src/main.c` 等文件由 CubeMX 根据 `.ioc` 生成。这一步就是把 `.ioc` 变成真正的初始化代码。

### 5.3.2 操作

> 用 CubeMX 生成代码

**工具**：`stm32_generate`

| 参数 | 本例取值 | 说明 |
|---|---|---|
| `projectDir` | `D:\work\blink` | 缺省 = 会话工作目录 |
| `layout` | `auto`（默认） | 按现有 `main.c` 的 USER CODE 标签推断布局 |
| `skipIfUnchanged` | `true`（默认） | `.ioc` 与产物都没变时跳过（< 1 秒） |
| `foreground` | `false`（默认） | 走后台 job，能看到进度；想同步等结果就设 `true` |

### 5.3.3 应该看到什么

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

### 5.3.4 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| `找不到 CubeMX` | 没装 / 没找到 | 回 4.7.1；`stm32_doctor` 会列出搜索范围 |
| 卡在启动 90 秒以上 | CubeMX 冷启动慢（正常） | 等到超时上限（默认 30 分钟），或设 `foreground:true` 观察 |
| `CubeMX 异常退出` | 缺内置 JRE | 用 CubeMX 完整安装包（带 JRE），不要用裸 exe |
| 生成完某个外设没有 `MX_xxx_Init` | `.ioc` 键与外设推导不一致（CubeMX 静默丢弃） | 用 `stm32_ioc_verify` 让 CubeMX 自己诊断（第 7.5 节） |

---

## 5.4 第 4 步：写业务代码（只写 USER CODE）

### 5.4.1 目的

让 PC13（蓝板上的板载 LED）每 500 ms 翻转一次。这一步同时演示本工具的核心纪律：**只写 `USER CODE` 块，块外逐字节不动**。

### 5.4.2 操作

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

### 5.4.3 应该看到什么

```
已写入 Core/Src/main.c 的 USER CODE WHILE（replace，3 → 5 行）
备份：D:\work\blink\.stm32-forge\backups\2026-12-07T02-31-11-512Z-main.c-patch\main.c
```

打开 `main.c` 确认：`while (1) { … }` 之间出现了你写的两行，块外的 `HAL_Init()`、`MX_GPIO_Init()` 一字未动。

### 5.4.4 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| `块 "WHILE" 不存在，可用标签：0、1、3、Init、Private variables…` | 标签名写错 | 按返回里列出的标签重试 |
| `要写入的代码里包含 USER CODE 标记` | 你把 END 行也贴进去了 | 去掉标记行，只留业务代码 |
| `编码认不出来` / `GBK 文件不能写非 ASCII` | 文件是 GBK 编码而你的代码里有中文 | 把注释改成英文，或先把文件转成 UTF-8 / UTF-16LE（第 6.6 节） |

---

## 5.5 第 5 步：编译（首次约 8 秒）

### 5.5.1 目的

确认代码能过编译，并拿到体积数据（Flash / RAM 占用）。

### 5.5.2 操作

> 编译一下

**工具**：`stm32_build`

| 参数 | 缺省行为 | 说明 |
|---|---|---|
| `buildDir` | 自动推断（优先含 `Debug` 的 preset 目录） | 首次会自动 `cmake --preset` 配置 |
| `backend` | `cmake` | 你有 Keil 工程时用 `keil` |
| `foreground` | `false`（后台 job） | 想看完整输出设 `true` |
| `artifacts` | 无 | 要 hex/bin 时传 `["hex","bin"]` |

### 5.5.3 应该看到什么

```
编译完成（0 个错误，2 条警告）
体积：Flash 3.2 KB / RAM 1.1 KB
产物：build\Debug\blink.elf（12.4 KB）
```

以及 `notes` 里的归类结论（如果有警告/错误）。

### 5.5.4 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| `找不到 CMakeLists.txt` | 目录不对 | 确认 `projectDir` 是工程根 |
| `CMakeCache.txt ... does not match` | 工程被复制/改名，缓存里是旧绝对路径 | 传 `reconfigure:true` |
| `No such file or directory: stm32f1xx_hal.h` | 缺 IncludePath（固件包没装全） | 回 4.7.2 装固件包；诊断归类是 `missing-header` |
| `undefined reference to HAL_xxx` | 某个驱动 `.c` 没参与编译 | 看诊断归类 `undefined-symbol` 的提示；在 `cmake/stm32cubemx/CMakeLists.txt` 里补源文件 |
| `region FLASH overflowed` | 容量超了 | `stm32_symbols summary` 看谁最占（第 11.4 节） |

---

## 5.6 第 6 步：烧录（约 2 秒）

### 5.6.1 目的

把 `.elf` 烧进芯片，烧完复位运行，并**立刻释放探针**（这样你能马上在 VS Code 里按 F5）。

### 5.6.2 操作

> 烧到板子上

**工具**：`stm32_flash`

| 参数 | 缺省行为 | 说明 |
|---|---|---|
| `backend` | `auto`（openocd → 失败回退 CubeProgrammer） | 用 J-Link 时传 `jlink` |
| `elfPath` | 自动找 `build/<preset>/*.elf` | — |
| `configFile` | 自动找工程内 `openocd.cfg` | 有就以它为准 |
| `adapterSpeed` | 探针默认 | 连不上时降到 `1000` 或 `100` |

### 5.6.3 应该看到什么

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

### 5.6.4 三道门禁（会被直接拒绝，不是警告）

1. **工具链缺件**（按后端各自检查）；
2. **`.ioc` 没启用 Serial Wire**——烧了会失联；
3. **芯片有已知问题清单且 facts 机检没过**（可 `allowUnknownFacts:true` 强制）。

遇到拒绝时，按返回的 `guard` 字段处理：`no-debug` → 回第 7.3 节补 SWD；确实要烧就显式 `allowNoDebug:true`（**危险**，烧完只能靠 BOOT0 救）。

### 5.6.5 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| `probeError: probe-busy` | 探针被 VS Code 或残留 openocd 占用 | 关掉其它调试器；`stm32_doctor` 会列出残留 PID |
| `Error connecting DP / Cannot connect to target` | 供电、接线、BOOT0、探针速度 | 先降 `adapterSpeed:1000`；再查接线与 BOOT0 |
| `no ST-Link`（CubeProgrammer 后端） | 后端只认 ST-Link，你插的是 DAPLink/J-Link | 换 `backend:"openocd"` 或 `"jlink"` |

---

## 5.7 第 7 步：回读寄存器，确认真的在跑

### 5.7.1 目的

"烧录成功"不等于"程序在跑"。这一步用寄存器回读给出**不可争辩的证据**。

### 5.7.2 操作

**工具**：`stm32_regs_read`

```jsonc
{ "addresses": ["GPIOC.ODR"] }
```

等价的地址写法：`{"addresses":["0x4001100C"]}`。
只给外设名 `{"addresses":["GPIOC"]}` 会把该外设全部寄存器 dump 一遍。

### 5.7.3 应该看到什么

```
GPIOC.ODR = 0x00002000   ODR13=1
```

隔 300 ms 再读一次，`ODR13` 应在 `0` / `1` 之间翻转：

```
GPIOC.ODR = 0x00000000   ODR13=0
```

### 5.7.4 如果没看到预期结果

| 现象 | 原因 | 处理 |
|---|---|---|
| 两次读数完全一样 | 程序没跑到 while，或 PC13 不是这颗板子的 LED | 换 `stm32_regs_read` 读 `GPIOA/GPIOB` 全表确认板型；或用 `stm32_debug_run` 看停在哪个函数 |
| `读不到（Cannot access memory）` | 芯片在跑低功耗 / 调试口被关 | `stm32_doctor` 看 SWD 状态；必要时 BOOT0 救砖 |
| `Port busy` | 探针被占用 | 同上，释放占用 |

---

## 5.8 全流程复盘

| 步 | 动作 | 工具 | 实测量级 | 留下的证据 |
|---|---|---|---|---|
| 1 | 体检 | `stm32_doctor` | ~2 s | 四项能力 + 探针 + 端口 |
| 2 | 建工程 | `stm32_project_create` | ~2 s | 文件树 + 固件包来源 |
| 3 | 生成代码 | `stm32_generate` | 首次 130–175 s | 产物清单 + 耗时 |
| 4 | 写代码 | `stm32_code_patch` | < 1 s | 行数变化 + 备份路径 |
| 5 | 编译 | `stm32_build` | 首次 ~8 s | `file:line:col` + 体积 + `.elf` |
| 6 | 烧录 | `stm32_flash` | 2.1–2.6 s | `Programming Finished` + `Verified OK` |
| 7 | 回读 | `stm32_regs_read` | 0.4–1.3 s | `ODR13` 翻转 |

**这条链就是后面所有工作的骨架**：改代码走 4→5→6→7；改配置要先走第 7 章的 `.ioc` 事务，再 3→5→6→7。

---

## 5.9 灯没闪：五个分支

按顺序走，**每一步只改一个变量**，避免同时改两处却不知道是哪一处修好的。

### 5.9.1 分支一：代码真的进去了吗

```powershell
Select-String -Path D:\work\blink\Core\Src\main.c -Pattern "USER CODE BEGIN WHILE" -Context 0,8
```

看不到你写的 `HAL_GPIO_TogglePin` → 回 5.4 重写；看得到就进分支二。

### 5.9.2 分支二：产物是新的吗

```powershell
Get-Item D:\work\blink\build\Debug\blink.elf | Select-Object LastWriteTime, Length
```

时间不新于你改代码的时间 → 回到 5.5 重新编译（注意看 `stm32_build` 是否真的编译了，而不是"跳过"）。

### 5.9.3 分支三：烧进去的是这个产物吗

`stm32_flash` 返回里有 `elfPath`。确认它和分支二里那个 `.elf` 是同一个文件。

### 5.9.4 分支四：程序卡在哪

**工具**：`stm32_debug_run`（默认停在 `main`）

看返回的调用栈与当前位置：如果停在 `HAL_Init` 之后就异常（`HardFault_Handler`），多半是时钟配置对不上你的板子晶振（第 7.2 节改时钟）。

### 5.9.5 分支五：板子上的 LED 到底是哪个脚

不同厂家的 F103 最小系统板，LED 接法不同。用 GPIO 全表扫一遍：

```jsonc
{ "addresses": ["GPIOC", "GPIOA", "GPIOB"] }
```

看哪个 `ODR` 位在你 `HAL_Delay` 周期里翻转；或者直接读原理图（`stm32_sch_read` 只读解析 KiCad 工程）。

---

## 5.10 本章验收

| 判据 | 通过标准 |
|---|---|
| 体检 | 编译 / 烧录 / 调试三项 OK |
| 工程 | `Core/Src/main.c` 存在且含 `USER CODE` 块 |
| 代码 | 你的两行在 `WHILE` 块内，块外未变 |
| 编译 | `ok:true`，有 `.elf` 与体积数字 |
| 烧录 | 有 `Programming Finished` + `Verified OK`（或 CLI 的两条成功证据） |
| 运行 | `GPIOC.ODR` 的 `ODR13` 在翻转 |

六条全过，进入第 6 章。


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


# 7 改硬件配置：`.ioc` 事务

`.ioc` 是 CubeMX 的工程配置：芯片、引脚、时钟树、外设、中断。**它决定了代码生成的结果**。本章讲清楚为什么不能直接手改，以及事务四步怎么走。

## 7.1 为什么必须走事务

直接手改 `.ioc` 会踩三个坑，每一个都很贵：

| 坑 | 现象 | 后果 |
|---|---|---|
| CubeMX 静默丢弃 | 你写了 `USART1` 的键，但生成结果里没有 `MX_USART1_UART_Init` | 代码编译通过、串口没反应，查几小时 |
| `USER CODE` 丢失 | 重新生成后你的业务代码没了 | 白干一轮（`KeepUserCode=false` 时必发生） |
| 时钟链不自洽 | 只改了 `PLLMUL`，没改派生频率与分频 | 外设波特率错、USB 不工作、ADC 采样率不对 |

事务四步就是为这三个坑设计的：**先出差异（不写盘）→ 落盘前校验 → 备份 → 原子替换，随时可回滚**。

## 7.2 第 1 步：看现状

**工具**：`stm32_ioc_inspect`

```jsonc
{ "projectDir": "D:\\work\\blink" }
```

返回内容（要点）：

| 字段 | 内容 |
|---|---|
| 型号 | `Mcu.CPN`、族、封装 |
| 引脚 | 每个引脚的信号、GPIO 标签、模式、是否锁定 |
| 外设 | 已使能的 IP 列表（`USART1`、`TIM2`、`NVIC` …） |
| 中断 | 已使能的中断名 |
| 调试口 | 是否 Serial Wire / JTAG，用的是哪两根脚 |
| 时钟 | SYSCLK / AHB / APB1 / APB2 频率与源 |
| 工程设置 | 工具链、`KeepUserCode`、`CoupleFile` |
| **风险提醒** | 排在最前面的一条通常是「没启用 Serial Wire」 |

**判据**：`调试口` 必须是 Serial Wire。不是的话，先按 7.3 补上，再做别的改动。

## 7.3 补 Serial Wire（新手最容易漏的一步）

`.ioc` 里没有 SWD，CubeMX 会生成 `__HAL_AFIO_REMAP_SWJ_DISABLE()`，烧录后调试口被关掉，芯片"失联"，只能靠 BOOT0 进系统 bootloader 救回来。

```jsonc
{
  "projectDir": "D:\\work\\blink",
  "serialWire": true
}
```

这条计划会把 PA13/PA14 配成 `SYS_JTMS-SWDIO` / `SYS_JTCK-SWCLK`，并清掉残留的 `No_Debug`（`VP_SYS_VS_ND`）。

## 7.4 第 2 步：出计划

**工具**：`stm32_ioc_plan`

### 7.4.1 只改时钟

```jsonc
{ "projectDir": "D:\\work\\blink", "clock": { "targetHz": 72000000 } }
```

返回：最接近的合法档位（不可达时会明写「不可达，已选 X MHz」）、重算后的整套 RCC 派生键、各外设频率、UART 波特率误差。

也可以定点倍频：

```jsonc
{ "clock": { "pllMul": 9, "usb": true } }
```

> `usb:true` 会写 `RCC.USBPrescaler=÷1.5`，只有 `PLLCLK=72 MHz` 才给得出 48 MHz。

### 7.4.2 加一根 GPIO 输出

```jsonc
{
  "pins": [
    { "pin": "PA5", "signal": "output", "label": "LED2", "initial": "high", "speed": "low" }
  ]
}
```

会自动重写 `Mcu.PinN` / `Mcu.PinsNb`，并按芯片引脚表校验（写错脚会直接报，不会静默）。

### 7.4.3 加一个按键中断

```jsonc
{
  "pins": [
    { "pin": "PC13", "signal": "input", "pull": "up", "interrupt": "falling" }
  ]
}
```

一条计划写全：`Signal=GPXTI13` + `GPIO_ModeDefaultEXTI` + GPIO 参数 + `SH.GPXTI13` + 对应的 `NVIC.EXTI*_IRQn`。

### 7.4.4 启用外设（预设）

| 预设 | 引脚 | 默认配置 |
|---|---|---|
| `USART1` / `USART2` / `USART3` | PA9+PA10 / PA2+PA3 / PB10+PB11 | 115200 8N1 |
| `SPI1` / `SPI2` | PA5/PA6/PA7、PB13/PB14/PB15 | **全双工三根脚必须齐** |
| `SPI1:tx` / `SPI1:rx` | SCK+MOSI / SCK+MISO | 单向（`SPI_DIRECTION_1LINE`） |
| `I2C1` / `I2C2` | PB6/PB7、PB10/PB11 | 100 kHz，7 位地址 |
| `TIM2:1` … `TIM4:1` | PA0 / PA6 / PB6 | PWM，1 kHz 50% |
| `ADC1` / `ADC2` | PA1 | 单通道单 rank |

```jsonc
{
  "peripherals": [
    { "name": "USART1" },
    { "name": "TIM2:1", "parameters": [{ "key": "Prescaler", "value": "71" }, { "key": "Period", "value": "999" }] }
  ],
  "interrupts": ["USART1:2:0"]
}
```

> **为什么必须用预设而不是只写 `USART1.VirtualMode`**：CubeMX 靠**引脚的 Mode+Signal** 推导外设。只写虚拟模式，它会静默丢弃。

### 7.4.5 直接置某个键（细粒度兜底）

```jsonc
{ "entries": [{ "key": "RCC.SYSCLKSource", "value": "RCC_SYSCLKSOURCE_PLLCLK" }], "unset": ["RCC.PLLMUL"] }
```

### 7.4.6 计划里有什么

- **逐键 diff**（改前值 → 改后值）；
- `planId`（落盘时要带回来）；
- **源文件 SHA-256**（证明计划是针对当前这份文件算的）。

**此时磁盘上什么都没变**，你可以放心地多看几遍 diff。

## 7.5 第 3 步：落盘

**工具**：`stm32_ioc_apply`

```jsonc
{ "planId": "plan-xxxx" }
```

它做四件事，顺序不可换：

1. 核对源文件 SHA-256（这期间有人改了文件 → 直接拒绝，不会覆盖别人的改动）；
2. 备份到 `~/.stm32-forge/ioc-snapshots` 与工程内 `.stm32-forge/backups`；
3. 原子替换（写临时文件 → 改名，不会出现半份文件）；
4. 返回新的指纹与备份路径。

### 7.5.1 回滚

```jsonc
{ "rollbackFrom": "C:/Users/you/.stm32-forge/ioc-snapshots/2026-12-07T.../blink.ioc" }
```

或者直接把备份拷回去。

## 7.6 第 4 步：让 CubeMX 自己确认

**工具**：`stm32_ioc_verify`

**为什么需要**：`.ioc` 只是一堆键值对，语法合法不代表 CubeMX 认可。CubeMX 对"键写错但格式合法"的处理是**静默丢弃**——外设启用了、生成结果里却没有初始化函数。

`stm32_ioc_verify` 把 `.ioc` 复制一份，让 CubeMX 自己 `config load` + `config save`，然后对比出：

- 哪些外设被 CubeMX 静默丢弃；
- 引脚信号被规范成了什么；
- CubeMX 补了哪些共享信号块（`SH.xxx`）；
- 计划生成哪些 `MX_*_Init`；
- 缺失项提示。

**耗时**：100–180 秒（CubeMX 冷启动 + 保存）。**只在"改了配置但生成结果不对"时用**，不要每次都跑。

## 7.7 完整的一次配置变更（示例：把串口打开）

```
1. stm32_ioc_inspect   确认现状、Serial Wire 已开
2. stm32_ioc_plan      peripherals:[{"name":"USART1"}], interrupts:["USART1:2:0"]
                       → 看 diff：PA9/PA10 变成 USART1_TX/RX，NVIC 多一行
3. stm32_ioc_apply     planId → 落盘（有备份、有指纹校验）
4. stm32_generate      重新生成代码（这次会多出 MX_USART1_UART_Init）
5. stm32_build         编译
6. stm32_flash         烧录
7. stm32_serial        打开串口看有没有输出
```

如果第 4 步生成完发现**没有** `MX_USART1_UART_Init`：跑 `stm32_ioc_verify`，它会点名是哪个键没被接受。

## 7.8 高频改动的参数速查

| 想改什么 | 用什么参数 | 注意 |
|---|---|---|
| 主频 | `clock.targetHz` | 会重算整条 RCC 链；不可达会明说 |
| 外部晶振频率 | `entries: [{"key":"RCC.HSE_VALUE","value":"8000000"}]` | 改完必须重算时钟 |
| 某个 GPIO 初始电平 | `pins: [{... "initial":"high"}]` | 只有 output 有意义 |
| 开串口 | `peripherals: [{"name":"USART1"}]` | 波特率用 `parameters` 覆盖 |
| 开 PWM | `peripherals: [{"name":"TIM2:1"}]` | 频率 = 时钟/((PSC+1)(ARR+1)) |
| 开 ADC | `peripherals: [{"name":"ADC1"}]` | 单通道单 rank；多通道要自己补 |
| 开外部中断 | `pins: [{... "interrupt":"falling"}]` | 自动配 NVIC |
| 改 NVIC 优先级 | `interrupts: ["USART1:2:0"]` | 格式 `名字:抢占:子优先级` |
| 删一个键 | `unset: ["RCC.PLLMUL"]` | 用前先 `inspect` 确认键名存在 |

## 7.9 两个硬要求（写进生成器的检查）

1. **`ProjectManager.KeepUserCode=true`**：否则重新生成会丢掉 USER CODE。
2. **必须 Serial Wire**：否则烧录后 SWD 失联。

这两条在 `stm32_ioc_inspect` 的「风险提醒」里会直接点名。

## 7.10 本章验收

| 判据 | 通过标准 |
|---|---|
| 会看 | 能读懂 `inspect` 的引脚/时钟/中断三张表 |
| 会改 | 能用 `plan` 出 diff，且 diff 里只有你想改的键 |
| 会落盘 | 知道 `apply` 会校验指纹、会备份、能回滚 |
| 会验证 | 生成结果缺东西时，知道用 `verify` 让 CubeMX 自己说 |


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


# 9 运行时观测：串口、RTT、寄存器、监视

编译烧录解决了"代码进去了"，本章解决"它运行得对不对"。四条通道各有适用场景，先看怎么选：

| 想做什么 | 用哪个 | 需要什么 |
|---|---|---|
| 看 `printf` 输出、和 PC 交互命令 | `stm32_serial` | USB 转串口（CH340 等）+ 固件里有串口收发 |
| 看高频日志、不占串口 | `stm32_rtt` | 固件里集成 RTT（控制块放 RAM）+ openocd |
| 看某个外设寄存器的位 | `stm32_regs_read` | 探针 |
| 定时采样几个变量看变化 | `stm32_watch` | 探针 + 调试会话 |

## 9.1 串口：`stm32_serial`

### 9.1.1 七个动作

| 动作 | 作用 |
|---|---|
| `list` | 列出可用端口（含 VID:PID，用来分辨是 CH340 还是 DAPLink 虚拟串口） |
| `open` | 打开端口（单会话，一个进程同时只开一个） |
| `read` | 读输出；给 `cursor` 就只返回新行 |
| `send` | 发一行（自动补换行，可关） |
| `transact` | 发一行并等匹配回包（正则 `until`） |
| `status` | 看当前会话状态 |
| `close` | 关端口 |

### 9.1.2 典型流程

```jsonc
{ "action": "list" }
```

输出里挑出**应用串口**（通常是 CH340/CP210x 那类），不要选 DAPLink 的虚拟串口（`c251:f001`）——它不承载应用数据。

```jsonc
{ "action": "open", "port": "COM5", "baudRate": 115200 }
```

```jsonc
{ "action": "read", "maxLines": 50 }
```

返回里带 `nextCursor`；下一次读把它传回来，就只看到新行：

```jsonc
{ "action": "read", "cursor": 1234 }
```

发一条命令并等回包：

```jsonc
{ "action": "transact", "text": "AT+VERSION", "until": "OK|ERROR", "timeoutMs": 3000 }
```

### 9.1.3 参数默认值与限制

| 项 | 默认 | 说明 |
|---|---|---|
| 波特率 | 115200 | 范围 50–4000000 |
| 数据位/校验/停止位 | 8 / none / 1 | 与固件配置一致 |
| 流控 | none | STM32 板子一般不用 |
| DTR / RTS | 打开时**不**拉高 | 有的板子拉高会复位（尤其 esp 系） |
| 换行 | `crlf` | `send` 自动补；`raw:true` 关掉 |
| 编码 | `utf8` | 中文固件用 `latin1` 或 `utf8` 视固件而定 |
| 空闲自动关 | 10 分钟 | `persist:true` 可跨回合保留 |
| 平台 | **仅 Windows** | Linux/macOS 返回 `unsupported-platform` |

### 9.1.4 串口没输出时的排查顺序

1. `list` 确认端口存在（拔插一次看有没有变化）；
2. 确认选的是**应用串口**，不是调试器的虚拟串口；
3. 确认波特率与固件一致（差一位就是乱码）；
4. 确认固件真的初始化了串口（`stm32_ioc_inspect` 里有没有这个外设、生成结果里有没有 `MX_USARTx_Init`）；
5. 确认 TX/RX 没接反（很多板子丝印与实物相反）；
6. 用 `stm32_regs_read {"addresses":["USART1.SR"]}` 看状态寄存器有没有 `TXE`/`RXNE` 变化。

## 9.2 RTT：`stm32_rtt`

### 9.2.1 它解决什么问题

串口要占用一个外设、要接线、波特率还有上限。RTT 把日志写进 RAM 里的环形缓冲，主机通过调试探针读——**不占串口、不需要接线、速度高得多**。

### 9.2.2 前提

固件里要有 RTT 控制块（SEGGER RTT 标准结构，放在 RAM 固定地址）。模板在包的 `templates/` 目录里（`rtt.h` / `rtt.c`）。

### 9.2.3 四个动作

```jsonc
{ "action": "start", "addr": "0x20000000", "size": 1024, "rttPort": 9090 }
{ "action": "dump", "seconds": 3, "level": 3, "maxRecords": 200 }
{ "action": "follow", "seconds": 10, "maxRecords": 200 }
{ "action": "status" }
{ "action": "stop" }
```

| 动作 | 用途 |
|---|---|
| `start` | 启动 openocd 的 rtt 通道，返回 TCP 端口 |
| `dump` | 读一段时间的记录（按级别过滤、条数截断） |
| `follow` | 持续读一段，只保留最新 N 条，**并读固件侧丢帧计数**（判断有没有丢日志） |
| `stop` | 关闭通道；自动创建的调试会话一并释放 |

### 9.2.4 三个常见坑

| 坑 | 现象 | 处理 |
|---|---|---|
| 控制块地址写错 | `start` 成功但读不到任何记录 | 用 `stm32_symbols list query:"_SEGGER_RTT"` 拿真实地址 |
| 缓冲区太小 | `follow` 里 `dropped` 一直涨 | 增大 `RTT_BUF_SIZE`（C8T6 只有 20 KB RAM，注意权衡） |
| 通道数不对 | 只能读到部分日志 | 确认固件 `RTT_UP_CHANNELS` 与读取侧一致（本工具只读通道 0） |

## 9.3 寄存器：`stm32_regs_read`

### 9.3.1 三种写法

| 写法 | 例子 | 说明 |
|---|---|---|
| 符号名 | `GPIOC.ODR`、`RCC.CR`、`TIM2.CNT` | 需要内置寄存器表（F1 覆盖全系） |
| 物理地址 | `0x4001100C` | 任何芯片都能用 |
| 只给外设名 | `GPIOC` | 把该外设全部寄存器 dump 一遍（最多 64 个） |

```jsonc
{ "addresses": ["GPIOC.ODR", "AFIO.MAPR", "0x4001100C"] }
```

### 9.3.2 返回里的位域解释

有 SVD/寄存器表时，返回会直接给**位域名与值**：

```
GPIOC.ODR = 0x00002000   ODR13=1
```

没有寄存器表时退回纯值：

```
0x4001100C = 0x00002000
```

### 9.3.3 几个立刻可用的判据

| 想知道 | 读哪个 |
|---|---|
| 芯片在不在跑 | `GPIOC.ODR`（看 LED 引脚位有没有翻转） |
| SWD 有没有被固件关掉 | `AFIO.MAPR`（`SWJ_CFG` 位） |
| 串口外设有没有使能 | `USART1.CR1`（`UE`/`TE`/`RE`） |
| 定时器在不在计数 | `TIM2.CNT`（两次读应变化） |
| 时钟源对不对 | `RCC.CFGR`（`SWS` 位） |

### 9.3.4 读取语义

- 读取时**短暂暂停**目标，读完**继续运行**；
- **不复位**芯片（这一点和烧录不同）；
- 走 openocd Tcl 快路径时一次往返几毫秒；Tcl 不可用时回退到调试会话里的 gdb 读。

## 9.4 表达式监视：`stm32_watch`

```jsonc
{ "action": "add", "expressions": ["g_tick_1k", "*(unsigned int *)0x4001100C"] }
{ "action": "sample" }
```

返回：每项当前值、上次值、与上次的**差值**（数字给带符号差值，非数字给"变化"）。

典型用法：让目标跑一会儿，连采几次，看 `g_tick_1k` 每秒涨 1000 —— 说明 1 kHz 节拍正常。

## 9.5 四通道怎么配合

一个真实场景：串口打印正常但偶尔丢数据。

```
① stm32_serial read          确认丢的是哪几条
② stm32_rtt follow           看固件侧有没有 dropped（丢在固件还是丢在串口）
③ stm32_regs_read USART1.SR  看 ORE（溢出）位是否置位
④ stm32_watch g_uart_tx_cnt  采样，看发送是否被阻塞
```

这三步能区分：**固件没发**、**发了但串口溢出**、**发了但主机没读**——三种原因的处理方式完全不同。

## 9.6 本章验收

| 判据 | 通过标准 |
|---|---|
| 串口 | 能列出端口、按游标只读新行、能 transact 等回包 |
| RTT | 能 start → dump → stop，且知道 dropped 是什么意思 |
| 寄存器 | 能用符号名与地址两种写法，能读懂位域名 |
| 监视 | 能采样并看懂差值 |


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


# 11 工程事实、体积与优化

到这一章，你已经能"干活"了。本章讲的是**让别人（或未来的你）能快速接手**，以及**把有限的 Flash/RAM 用在刀刃上**。

## 11.1 工程卡：让"这个工程是什么"不必重新猜

### 11.1.1 问题

换一个会话、换一个模型、换一个同事接手，第一件事都是重新猜：什么芯片？Flash 多大？哪些外设在用？烧的是哪个产物？用 CMake 还是 Keil？猜错的代价很实在——按错的容量估算、跑错的构建后端、烧错芯片。

### 11.1.2 一道命令生成

```jsonc
{ "projectDir": "D:\\work\\blink", "action": "refresh" }
```

三个动作：

| 动作 | 行为 |
|---|---|
| `read` | 读 `dsh/mcu.json`（别的会话/别的插件写的也读，未知字段原样保留） |
| `write` | 采集并写盘 |
| `refresh`（默认） | 采集 + 写盘 + 与旧卡对比，返回变化 |

### 11.1.3 卡里有什么

| 分组 | 字段 |
|---|---|
| 芯片 | 型号、族、内核、封装、引脚数、Flash/RAM 起点与容量 |
| 时钟 | SYSCLK / AHB / APB1 / APB2 与时钟源 |
| 调试 | 是否 Serial Wire、用了哪两根脚 |
| 引脚 | 每个引脚的信号、标签、模式 |
| 外设 / 中断 | 已使能的 IP 与 NVIC 中断名 |
| 构建 | 种类（`cmake` / `keil` / `unknown`）、工程文件、产物目录 |
| 产物 | `.elf/.axf/.hex/.bin` 路径与大小 |
| 镜像 | 当前占用（Flash / RAM） |
| **能力清单** | 人话能力 + 每条的**证据** |
| 告警 | 缺 `.ioc`、缺符号表、芯片不在设备库等 |

### 11.1.4 能力清单长什么样

```
能力：
  · 串口通信（UART/USART）      ← .ioc: USART1
  · 数字输出（1 个）            ← .ioc: PA9 → LED
  · I2C 总线（传感器 / EEPROM 等） ← 源码: Core/Src/bsp_i2c.c: HAL_I2C_Master_Transmit
```

关键点：**每条都带证据**——要么是 `.ioc` 的键，要么是源码里的真实调用（带文件路径）。它**不做业务语义推测**（不会说"这是个温控器"），因为那是猜。

### 11.1.5 换芯片/换构建系统时

`refresh` 会先给 diff：

```
相对旧卡的变化：
  · 芯片: "STM32F103C8T6" → "STM32F103CBT6"
  · Flash 字节: 65536 → 131072
  · .ioc 指纹: "a1b2…" → "c3d4…"
```

看清楚再决定要不要重新生成代码。

### 11.1.6 为什么它"工具链无关"

卡里只写"构建系统是哪一种 + 工程文件在哪"，不写"cmake 3.31.5 / gcc 13.3.0"这类会过期的版本号。这样一张卡在换机器、升级工具链之后依然有效。

## 11.2 体积：三个数字要看懂

### 11.2.1 三个来源

| 数字 | 来源 | 用途 |
|---|---|---|
| `memoryUsage`（构建返回） | 链接器输出的 region 占用 | **最权威**，判断是否超容量看这个 |
| `image`（符号表/工程卡） | 按 section flags 估算 | 没有链接器输出时的近似值；`.data` 双算 Flash+RAM |
| 产物字节数（`.elf/.hex`） | 文件大小 | **不是**镜像体积，含符号与调试信息，通常远大于实际占用 |

**常见误判**：看到 `.elf` 有 80 KB 就以为 Flash 用了 80 KB。错——烧进去的是 `.text + .rodata + .data`，往往只有几 KB。

### 11.2.2 构建间差值（自动）

每次 `stm32_build` 成功后：

```
体积相对上次：Flash +200 B（+20.00%），RAM -20 B（上次 Flash 1000 B / RAM 200 B，2026-12-07T02:31:11.512Z）
```

| 情况 | 输出 |
|---|---|
| 第一次 | `体积基线已记录：Flash … B / RAM … B（下次构建就能给差值）` |
| 没变化 | `Flash ±0 B，RAM ±0 B` |
| 有变化 | 带正负号与百分比 |
| 没有链接器数据（Keil 中途失败） | 不记录，也不编数字 |

快照存在 `<工程>/.stm32-forge/size.json`，只留最近一次。

## 11.3 谁吃掉了 Flash：`stm32_symbols summary`

```jsonc
{ "action": "summary", "limit": "20" }
```

输出（按体积从大到小）：

```
镜像：Flash 0x1A20（6690 B）/ RAM 0x3C0（960 B）
  地址         大小    类型      名字
  0x08000c4c      132  FUNC      main
  0x08000400      420  FUNC      SystemClock_Config
  …
```

典型优化顺序（从收益大到小）：

| 手段 | 收益 | 代价 |
|---|---|---|
| 去掉 `printf`（改用轻量日志或 RTT） | 常省 5–15 KB | 改代码 |
| 提高优化等级 `-Os` | 常省 10–30% | 调试体验变差（可能被优化掉变量） |
| 关闭未用 HAL 模块（`.c` 不参与编译） | 每个模块几百字节到几 KB | 要确认真的没用到 |
| 把常量表放 Flash 而不是 RAM | 省 RAM | 改 `const`/属性 |
| 换更大容量的型号 | 彻底解决 | 硬件成本 |

> 顺序很重要：**先看 `summary` 再动手**。凭感觉删代码经常删错地方。

## 11.4 地址反查：`stm32_symbols lookup`

```jsonc
{ "action": "lookup", "address": "0x08000c4c" }
```

输出：`0x08000c4c = main+0x0`。

用处：
- 栈里出现裸地址（`#2 0x08000c4c in ??`）时翻译；
- 硬件异常时看 `LR`/`PC` 落在哪个函数；
- 反汇编里看到跳转到某个地址，确认是哪个函数。

## 11.5 容量超了怎么办（`region-overflow` 的完整处理路径）

1. **确认数字**：`stm32_build` 的 `memoryUsage` 里哪个 region 超了（Flash 还是 RAM）；
2. **找大头**：`stm32_symbols summary`；
3. **按 11.3 的顺序动手**（去 printf → 提优化等级 → 砍未用模块）；
4. **重编，看差值**：`notes` 里的差值能否看出"这次省了多少"；
5. **RAM 超了另有一招**：把大数组改成 `const` 放 Flash，或改小缓冲；
6. **仍不够**：换型号（工程卡里 `refresh` 能看到新芯片的容量）。

## 11.6 和硬件对账：AGENTS 场景下的工程卡用法

把 `dsh/mcu.json` 提交进仓库，是最实用的团队约定：

- 新人 clone 下来第一天就能问"这个工程是什么"，不用翻 `.ioc`；
- CI 里可以先 `stm32_project_card read` 校验"芯片还是不是原来那颗"（防止有人误提交换芯片的改动）；
- 和硬件同事对账时，卡里的引脚表就是"软件认为的接线"，与原理图一比就知道有没有对错。

## 11.7 本章验收

| 判据 | 通过标准 |
|---|---|
| 会生成卡 | `refresh` 能产出 `dsh/mcu.json`，能力清单带证据 |
| 会看 diff | 换芯片/换后端时先看变化再决定 |
| 会读体积 | 能区分 region 占用、section 估算、文件大小三者 |
| 会优化 | 能按 `summary` 找大头，而不是凭感觉删代码 |


# 12 在 MCP 客户端里做同样的活

如果你主要用 Claude Code、Codex、Kun、WorkBuddy 或 Cursor，而不是 DeepSeek Harness，那么这一章是你的主战场。好消息：**工具完全一样**（同一份注册清单，43 个）；差别只在"怎么说话"和"少了哪些交互层"。

## 12.1 能力对照：有与没有

| 能力 | DSH 插件 | MCP 客户端 |
|---|---|---|
| 43 个工具 | ✅ | ✅（同名同参） |
| 斜杠命令（`/stm32-build` 等） | ✅ | ❌ 用工具代替 |
| 调试台面板 | ✅ | ❌ |
| SKILL 自动提示 | ✅ | ❌ |
| 设置页（工具链配置卡片） | ✅ | ❌ 改配置文件或环境变量 |
| 工程解析默认目录 | 会话工作目录 | `--cwd` / `cwd` |

**这不是"阉割"**：命令与面板是宿主的交互层，MCP 协议里没有对应概念。MCP 里用"直接调工具"来替代，能力一个不少。

## 12.2 第一次连上：三句话确认它真的可用

```text
① 「先跑 stm32_doctor，告诉我这台机器缺什么」
② 「用 stm32_project_card 读一下 dsh/mcu.json，这个工程是什么」
③ 「用 stm32_symbols summary 看看当前镜像的体积和最大的符号」
```

三条都返回有意义的内容 = 接好了。任何一条报"工具不存在" = 客户端没连上，回第 4.3 节。

## 12.3 各客户端的话术模板

### 12.3.1 Claude Code

```
帮我体检一下 D:\work\blink 的 STM32 环境；如果编译/烧录/调试三项都 OK，
就在 main 的 while 里加一行 HAL_GPIO_TogglePin(GPIOC, GPIO_PIN_13) 加 500ms 延时，
然后编译、烧录、读 GPIOC.ODR 两次确认在翻转。
```

适合：一次说清目标与验收标准，让它自己串工具。

### 12.3.2 Codex

```
读取 D:\work\blink\blink.ioc 的现状（stm32_ioc_inspect），
把时钟树、已用引脚、已使能外设列成表格；
然后给出把主频改到 72MHz 的计划（只要 plan，不要 apply）。
```

适合：先要"事实 + 计划"，人审过再落盘。

### 12.3.3 Kun / WorkBuddy / Cursor

```
这个工程烧进去没反应。按这个顺序查：stm32_doctor → stm32_regs_read GPIOC.ODR →
stm32_debug_run 停 main 看栈。把每一步的结论写出来，不要跳步。
```

适合：把排查顺序写成流程，避免它乱试。

## 12.4 必须在客户端里说清的两件事

### 12.4.1 工程在哪

MCP 没有"会话工作目录"概念，默认目录是**进程 cwd**。所以：

- 配置里写 `cwd` / `--cwd`；
- 或者每次在指令里带绝对路径（`projectDir` 参数）。

**不写会怎样**：所有工具都去客户端安装目录里找工作区，报"找不到 .ioc / CMakeLists.txt"。

### 12.4.2 目标是什么、怎么算成功

模型不懂你的验收标准。好的指令包含：

| 要素 | 例子 |
|---|---|
| 目标 | "让 PC13 上的 LED 每 500ms 翻转" |
| 约束 | "只改 USER CODE，不要动生成区；不要改 .ioc" |
| 验收 | "最后读两次 GPIOC.ODR 并告诉我 ODR13 的值" |

坏指令："帮我弄一下开发板"。它会先体检、再猜、再问，来回好几轮。

## 12.5 五个高频任务的完整指令模板

### 12.5.1 新建工程并点灯

```
在 D:\work\blink2 建一个 STM32F103C8T6 的 HAL 工程（stm32_project_create，route=hal），
生成代码（stm32_generate），在 USER CODE WHILE 块里写 PC13 翻转 + 500ms 延时，
编译、烧录，最后读 GPIOC.ODR 两次确认。
每一步失败就把错误原文给我，不要自己换成别的方案。
```

### 12.5.2 改时钟到 72 MHz

```
先 stm32_ioc_inspect 看当前时钟；再用 stm32_ioc_plan 给出 targetHz=72000000 的逐键 diff，
把计划和每个外设的新频率列出来。我确认后你再 apply。
```

### 12.5.3 加一路串口

```
用 stm32_ioc_plan 打开 USART1（默认 PA9/PA10，115200 8N1）并打开 USART1 中断，
只出计划；我确认后 apply → generate → build → flash，
最后用 stm32_serial 打开对应 COM 口读 3 秒，看有没有输出。
```

### 12.5.4 排查"烧完没反应"

```
按这个顺序做，每步给结论：① stm32_doctor；② stm32_regs_read GPIOC.ODR 两次；
③ stm32_debug_run 停 main 并给栈；④ stm32_symbols lookup 把栈里的裸地址翻成函数名。
禁止在没做前一步的情况下跳到下一步。
```

### 12.5.5 体积优化

```
stm32_build 报 region overflow。用 stm32_symbols summary（limit=30）列出最大的符号，
按"能省多少 / 风险"排序给建议；我选一条你再动手改。
```

## 12.6 团队协作的三个约定（建议写进仓库）

1. **`dsh/mcu.json` 进版本库**：它是工具链无关的工程事实，新人第一天就能用。
2. **`.stm32-forge/` 不进版本库**：里面有备份与快照，是本地状态（已经在 `.gitignore` 里）。
3. **`.mcp.json` 进版本库**：团队共享同一份 MCP 配置，路径用相对项目根的写法。

## 12.7 MCP 侧的排错速查

| 现象 | 原因 | 处理 |
|---|---|---|
| 工具列表为空 | `args` 路径错 | 手测：`'{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \| node <包>/lib/mcp/main.js` |
| 工具存在但工程找不到 | 没设 `cwd` | 配置或指令里给绝对路径 |
| 调用返回 `isError:true` | 这是**工具级失败**，不是协议故障 | 看正文的失败原因（缺件/没探针/编码不支持…） |
| 客户端里看不到工具名提示 | 客户端不支持自动补全 | 直接说工具名即可，模型能认 |
| 长任务中途断开 | 客户端超时 | 拆小任务，或先开 `stm32_debug_session` 再连续 eval |

## 12.8 本章验收

| 判据 | 通过标准 |
|---|---|
| 连得上 | 三条确认指令都有有意义返回 |
| 说得清 | 指令里带目标 + 约束 + 验收 |
| 知道缺什么 | 清楚 MCP 侧没有命令/面板，用工具替代 |
| 会排错 | 工具级失败与协议故障能区分 |


# 13 系统化排错

排错最怕的不是问题难，而是**乱试**。乱试会同时改动多个变量，最后连"是哪一处修好的"都不知道。本章给你一条固定顺序：先收集证据，再按阶段定位，最后只改一处。

## 13.1 三条铁律

| 铁律 | 解释 |
|---|---|
| **一次只改一个变量** | 改完立刻验证；不要"顺手把路径也改了、代理也关了" |
| **先证据后结论** | "我觉得是探针没插"是猜测；`stm32_doctor` 的 `USB：no-dap` 才是证据 |
| **保留最小可复现** | 出问题的工程先复制一份再折腾；不要在原工程上试错 |

## 13.2 决策树：从"它不工作"开始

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

## 13.3 分阶段排查

### 13.3.1 安装期：工具不存在

**第 1 步**：确认装了、并且宿主重启过

```powershell
dsh plugin --profile web why dsh-stm32-forge
```

| 输出 | 含义 | 处理 |
|---|---|---|
| 版本号 | 装了 | 宿主没重启 → 完全退出再启动 |
| `missing` | 依赖没装上 | 换 tarball 装法（第 4.2.5 节） |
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

### 13.3.2 工程期：找不到工程 / 读不到 `.ioc`

| 症状 | 判据 | 处理 |
|---|---|---|
| `在 … 里没找到 .map / .elf / .axf` | 还没编译过 | 先 `stm32_build` |
| `工程里没有 .ioc` | 目录里确实没有 | 确认 `projectDir` 指向工程根；`.ioc` 必须与源码同级或在约定子目录 |
| 解析到了奇怪的目录（比如 `templates/scaffold`） | 工程根给错了，工具按深度扫描命中别的 `.ioc` | 显式传 `projectDir` |
| 多个 `.ioc` | 工具不知道用哪个 | 用 `iocPath` 指定 |

**工程解析约定**（值得记住）：优先找 `program/`、`firmware/`、`app/`、`user/`、`fw/`、`code/` 或工程根本身；都不命中时按深度 2 扫描 `*.ioc`，命中的父目录就是程序目录。

### 13.3.3 构建期：编译失败

**第 1 步**：看归类结论（`notes` 里的那句"优先修 xxx"）。

**第 2 步**：按归类处理

| 归类 | 第一步做什么 | 常见根因 |
|---|---|---|
| `missing-header` | 查 IncludePath | 固件包没装全、`Drivers/` 缺文件、路径大小写 |
| `undefined-symbol` | 查源文件是否参与编译 | 加了 `.c` 没登记进 `CMakeLists.txt` |
| `type-error` | 对照头文件原型 | HAL 版本差异（F1 与 F4 的 API 不同） |
| `syntax` | 看报错行的上一行 | 漏分号、宏未展开、`#endif` 多余 |
| `region-overflow` | `stm32_symbols summary` | 见第 11.5 节 |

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

### 13.3.4 烧录期：烧不进去

**第 1 步**：读 `probeError`

| kind | 含义 | 处理 |
|---|---|---|
| `probe-busy` | 探针被占用 | 关 VS Code 调试、结束残留 openocd（`stm32_doctor` 列 PID） |
| `no-probe` | 没看到探针 | 换数据线、查跳线、查 BOOT0 |
| `connect-failed` | 连不上目标 | 降 `adapterSpeed` 到 1000/100；查供电；查 SWD 接线 |
| `no-debug`（guard） | `.ioc` 没开 SWD | 回第 7.3 节补，或 `allowNoDebug:true`（危险） |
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

### 13.3.5 运行期：烧进去了但不工作

按这个顺序，每一步都有判据：

| 步 | 做什么 | 判据 | 结论 |
|---|---|---|---|
| 1 | `stm32_regs_read {"addresses":["GPIOC.ODR"]}` 读两次 | `ODR13` 在翻转 | 程序在跑，现象问题在别处（LED 接法/引脚） |
| 2 | 同上 | 完全不翻转 | 程序没跑到，进第 3 步 |
| 3 | `stm32_debug_run` | 停在 `main` 且能继续 | 正常，继续单步 |
| 4 | 同上 | 停在 `HardFault_Handler` | 硬件异常：空指针/栈溢出/数组越界 |
| 5 | 同上 | 停在 `HAL_Init` 内部 | 时钟/晶振配置与板子不符 |
| 6 | `stm32_regs_read {"addresses":["AFIO.MAPR"]}` | `SWJ_CFG` 非 0 | 固件把 SWD 关了（`.ioc` 问题） |

### 13.3.6 调试期：拿不到数据

| 症状 | 原因 | 处理 |
|---|---|---|
| `没有调试会话` | 没开会话 | `stm32_debug_session`，或改用不需要会话的工具（`stm32_symbols`、`stm32_regs_read`） |
| `断点超预算` | 硬件比较器不够 | 删掉不用的断点/观察点 |
| `Cannot insert breakpoint` | 代码在 Flash 里且断点太多 | 同上；或改用 `tbreak` |
| `mi 连不上，退回 -batch` | 有别的 gdb 连着同一个 server | 关掉另一个调试器（例如 VS Code） |
| 读内存报 `Cannot access memory` | 地址非法 / 芯片在低功耗 / 调试口被关 | 查地址范围；查 SWD |

## 13.4 症状速查表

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

## 13.5 证据怎么收集（求助前必做）

### 13.5.1 四个来源

| 来源 | 怎么拿 | 用来判断 |
|---|---|---|
| 体检报告 | `stm32_doctor` 或 `stm32forge doctor --dir …` | 环境层问题 |
| 工具返回 | 调用时把完整返回留着（尤其中文 `notes`） | 逻辑层问题 |
| 日志尾部 | `stm32_build` 的 `logTail`、`stm32_flash` 的 `logTail` | 工具链/探针问题 |
| 证据目录 | `~/.stm32-forge/evidence/<日期>/<会话>/` | 时间线（谁在什么时候调了什么、结果如何） |

### 13.5.2 一条命令导出结构化结果

```powershell
stm32forge doctor --dir D:\work\blink --json > doctor.json
stm32forge call stm32_build --args '{"projectDir":"D:\\work\\blink","foreground":true}' --json > build.json
```

`--json` 给的是工具原始返回值（不是渲染后的中文），最适合贴出去。

### 13.5.3 求助模板（照这个贴，别人能一次看懂）

```
【目标】在 STM32F103C8T6 上演 PC13 翻转
【版本】dsh-stm32-forge 1.0.0，DSH 0.2.2-rc.3，Windows 11，PowerShell 7
【做到哪一步】stm32_build 成功，stm32_flash 报错
【完整错误】probeError: {kind:"probe-busy", …}
【stm32_doctor 输出】…（贴 USB 与端口两行）
【最近改了什么】刚把 openocd.cfg 里的 adapter speed 从 4000 改成 1000
```

## 13.6 本章验收

| 判据 | 通过标准 |
|---|---|
| 有顺序 | 遇到问题先走决策树，而不是乱试 |
| 有判据 | 每个判断都有"看到什么"作为依据 |
| 会取证 | 能导出 doctor / build 的结构化结果 |
| 会收敛 | 一次只改一个变量，改完立刻验证 |


# 14 附录

## 14.1 43 个工具速查表

**环境与体检**

| 工具 | 用途 |
|---|---|
| `stm32_doctor` | STM32 环境体检（只读）：工具链版本是否齐全、是否存在残留的 openocd/gdb 进程占用探针（CMSIS-DAP / ST-Link）、gdb 端口是否被占用、构建目录与 .elf 是否就位、.ioc 是否存在致命告警（例如未启用 Serial Wire）。 |
| `stm32_env_install` | 安装/补装 STM32 工具链（MSYS2 + arm-none-eabi-gcc / gdb-multiarch / openocd / cmake / ninja）。 |
| `stm32_route_plan` | 评估一个具体工程该走 HAL（.ioc + CubeMX 生成）还是寄存器（手写 main.c）：按这句需求逐个外设给出开发代价与出错风险，并对工具链缺件分流（pacman 能补的 vs 只能人装的 CubeMX/固件包）。 |
| `stm32_download` | 只下载 STM32 相关安装包，不执行安装器。 |

**工程**

| 工具 | 用途 |
|---|---|
| `stm32_project_create` | 空目录 → 可编译的 STM32 工程骨架。 |
| `stm32_project_export` | 把工程打成一个 zip（默认放在工程同级 <工程名>-export.zip）：排除 build/、.stm32-forge/、node_modules/、.git/，因为 build 里的缓存记着本机绝对路径，带过去会让对方 cmake 静默复用旧缓存； |
| `stm32_project_card` | 工程事实卡：read 读 dsh/mcu.json（别的会话/插件写的也读，未知字段保留）、write 采集事实并写盘、refresh = 重新采集并对比旧卡给出变化。 |
| `stm32_layout_fix` | 检查并把工程结构与配置文件归位：工作区索引应在 <工作区>/.stm32-forge/workspace.conf，工程描述应在工程根的 dsh-stm32.conf（ioc/build 相对工程根）。 |
| `stm32_board_info` | MCU 事实文件：把 .ioc 里的事实（型号、封装、时钟、调试口、引脚、外设、中断数）写成 <工程>/dsh/mcu.json，给别的插件或脚本读； |

**.ioc 事务**

| 工具 | 用途 |
|---|---|
| `stm32_ioc_inspect` | 只读解析 STM32CubeMX 的 .ioc：MCU 型号、引脚/信号/GPIO 标签、使能的外设与中断、时钟树频率、工程设置（工具链/落位/KeepUserCode/CoupleFile）。 |
| `stm32_ioc_plan` | 改 STM32CubeMX .ioc 的第一步：只读源文件、算出逐键 diff 与源 SHA-256，返回 planId，不写盘。 |
| `stm32_ioc_apply` | 改 .ioc 的第二步：把 stm32_ioc_plan 生成的计划真正写入（核对源文件与候选文件 SHA-256 → 备份到 .stm32-forge/backups/ → 原子替换）。 |
| `stm32_ioc_verify` | 由 CubeMX 自身诊断一份 .ioc：把 .ioc 复制到 .stm32-forge/verify/ 后用无头脚本 config load + config save 写回「CubeMX 的理解结果」，再对比出「哪些外设被静默丢弃、引脚信号被规范成什么、CubeMX 补了哪些 SH 共享信号块、计划生成哪些 MX_*_Init」，并给出缺失项提示。 |

**生成与代码**

| 工具 | 用途 |
|---|---|
| `stm32_generate` | 用 STM32CubeMX 无头模式（java -jar STM32CubeMX.exe -q）按 .ioc 生成代码，并把产物从 Src/Inc 落位到工程的 Core/Src、Core/Inc； |
| `stm32_code_patch` | 把 C 代码写进某个文件的 USER CODE 块（BEGIN 与 END 标记之间），块外字节原样保留； |

**构建**

| 工具 | 用途 |
|---|---|
| `stm32_build` | 编译 STM32 工程：用 cmake --build 驱动工程自己的构建目录（自动从 CMakePresets.json / build/*/CMakeCache.txt 推断，优先 Debug），返回错误行（file:line:col）、警告数、FLASH/RAM 占用与 .elf 路径。 |

**烧录与现场**

| 工具 | 用途 |
|---|---|
| `stm32_flash` | 只烧录不调试，烧完复位运行并立刻释放探针（不拉调试会话、不停在 main）。 |
| `stm32_debug_run` | 烧录后想看一眼再走：起 openocd + gdb 连上目标，在 breakAt（默认 main）停住，抓寄存器/调用栈/局部变量，然后 monitor reset run + detach 让芯片继续跑并释放探针。 |

**调试**

| 工具 | 用途 |
|---|---|
| `stm32_debug_session` | 显式开启长调试会话（租约：空闲 90 s、总上限 10 min），常驻进程只有 openocd，随后用 stm32_debug_eval 读取变量/寄存器/栈。 |
| `stm32_debug_eval` | 在调试会话里执行 gdb 命令（例如 "print g_led_blink_count"、"info registers pc"、"bt"、"x/4xb 0x20000000"）。 |
| `stm32_debug_stop` | 立刻关闭调试会话并释放探针（turn 结束时同样自动关闭； |
| `stm32_breakpoint` | 断点管理（走当前调试会话）：list 列出现有断点（含命中次数）、add 设置断点（location 可是函数名/文件:行/地址，temporary=true 为 tbreak）、remove 删一个（id）、clear 全删。 |
| `stm32_memory` | 读目标内存（走当前调试会话的 gdb）：address 必填（0x 开头），count 默认 16，width 默认 b（b/h/w/g），format 默认 x（x/d/u/t）。 |
| `stm32_disasm` | 反汇编（走当前调试会话）：给 symbol 就反汇编整个函数，给 start+end 就反汇编区间，都不给就 x/10i $pc 看当前位置。 |
| `stm32_stack` | 调用栈（走当前调试会话）：bt 或 bt full。 |
| `stm32_symbols` | 解析工程里的符号表（.map 优先，其次 .elf/.axf）：summary=体积与最大的符号、list=按名字查、lookup=按地址反查函数。 |

**寄存器与监视**

| 工具 | 用途 |
|---|---|
| `stm32_regs_read` | 读 STM32 内存映射寄存器：addresses 每项可以是物理地址（0x4001100C / GPIOC_ODR=0x4001100C 这种）、符号名（GPIOC.ODR / GPIOC->ODR / RCC.CR），或只给外设名（GPIOC = 把该外设的寄存器整体 dump 一遍，最多 64 个）。 |
| `stm32_watch` | 变量监视与硬件观察点。 |

**运行时通道**

| 工具 | 用途 |
|---|---|
| `stm32_serial` | STM32 串口（仅 Windows，P1）：列端口 / 打开 / 读输出 / 发一行 / 发一行并等回包 / 看状态 / 关端口。 |
| `stm32_rtt` | RTT（Real Time Transfer）：start 启动 openocd 的 rtt 通道并给出 TCP 端口； |

**原理图（只读）**

| 工具 | 用途 |
|---|---|
| `stm32_sch_read` | 读 KiCad 10 原理图（.kicad_sch，文件版本 20260306）：图纸树、元件与引脚网络、网络表、模块框图（按功能模块聚合：主控、NFC 天线与标签、光检测、供电、调试接口、按键，模块之间按总线类型连线，不逐元件罗列）。 |
| `stm32_sch_pins` | 列出主控每个引脚的当前网络，并从 CubeMX 器件库里给出复用候选（按与网络名的吻合度排序）。 |
| `stm32_sch_check` | 检查 KiCad 原理图：调试口/电源/BOOT0 是否接好、元件缺值、网络冲突； |
| `stm32_sch_review` | 一键评审原理图：读图 → 规则检查 → 与 .ioc 对账 → 生成 .ioc 配置草案，给出一个总判据（有 error 即不通过）与需要人决策的清单。 |
| `stm32_sch_to_ioc` | 把原理图的引脚连接转成 .ioc 配置草案：每个主控脚给出建议的 CubeMX 信号、置信度与候选，纯 GPIO 网络给 input/output 建议。 |

**资料与器件**

| 工具 | 用途 |
|---|---|
| `stm32_pdf_read` | 读 PDF：数据手册与原理图都适用。 |
| `stm32_ds_fetch` | 补齐器件的数据手册到本地缓存（~/.stm32-forge/datasheets）：按立创编号（C25137）、按本工程用到的立创器件（all），或手工导入一份 PDF（file）。 |
| `stm32_ds_lookup` | 按用途查已缓存的手册：引脚（pinout）、绝对最大额定值（absolute-maximum）、电气特性（electrical）、时序（timing）、封装（package）。 |
| `stm32_ds_list` | 列出本地数据手册缓存：编号、型号、品牌、大小、抓取时间与来源，附缓存目录与总占用。 |
| `stm32_part_search` | 按型号、参数或立创编号搜器件：回编号、型号、品牌、库存、到手价与阶梯价、手册地址。 |

**运维**

| 工具 | 用途 |
|---|---|
| `stm32_assets` | 查看 / 校验插件内置的 STM32 资源（随包发布，在 assets/：device 事实层 device/<族>/chips.json 与 device/f1/svd、ioc 模板、链接脚本； |
| `stm32_cache` | 看 / 验 / 拉 / 清 插件的下载缓存（默认 %LOCALAPPDATA%\dsh-stm32\cache，可用 STM32_FORGE_CACHE 覆盖）：寄存器版模板（CMSIS 设备头 + 启动文件 + 内核头）第一次用时从网上下载到这里，之后复用。 |
| `stm32_firmware_install` | 下载并组装 STM32 固件包（STM32Cube_FW_<族>_V<版本>），默认装到 <CubeMX>/dsh-firmware（与 Repository 并列，不动官方包）。 |

共 43 个工具。逐个参数与失败语义见仓库 `docs/TOOLS.md`（由运行期 schema 生成）。

## 14.2 环境变量总表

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

## 14.3 CLI 子命令速查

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

## 14.4 目录与文件地图

### 14.4.1 包内（只读）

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

### 14.4.2 用户目录（可删，会重建）

| 路径 | 内容 | 能删吗 |
|---|---|---|
| `~/.stm32-forge/config.json` | 工具链位置 | 能（回到自动发现） |
| `~/.stm32-forge/evidence/<日期>/<会话>/` | 事件与证据 | 能（默认留 7 天） |
| `~/.stm32-forge/ioc-snapshots/` | `.ioc` 基线 | 能（失去"与基线比"的能力） |
| `%LOCALAPPDATA%\dsh-stm32\cache` | CMSIS 模板缓存 | 能（下次重下） |
| `%LOCALAPPDATA%\dsh-stm32\downloads` | 安装包缓存 | 能 |

### 14.4.3 工程内（插件写的）

| 路径 | 内容 |
|---|---|
| `dsh/mcu.json` | 工程卡（事实 + 能力清单） |
| `.stm32-forge/size.json` | 上次构建体积快照 |
| `.stm32-forge/backups/` | `code_patch` 自动备份 |
| `.stm32-forge/workspace.conf` | 工作区索引 |
| `Objects/forge-uv4.log` | Keil 构建日志 |
| `Objects/forge-jlink.jlink` | J-Link Commander 脚本 |

## 14.5 逐章验收清单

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

## 14.6 常见问题（FAQ）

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
升级：`dsh plugin --profile web add github:kcylp/dsh-stm32-forge#v1.0.2`（改 tag 即降级）；升级后完全重启宿主。

**Q16：证据文件会不会越积越多？**
默认留 7 天 / 20 个会话，自动清理；`STM32_FORGE_EVIDENCE_KEEP_DAYS=0` 可关闭清理。

**Q17：能离线用吗？**
能。包内自带芯片事实、SVD、CMSIS 头、启动文件、链接脚本；设 `STM32_FORGE_OFFLINE=1` 可彻底禁网。

**Q18：为什么能力清单里没有我的业务功能？**
能力清单从 `.ioc` 外设与 `HAL_*` 调用推导，**不做业务语义推测**（不会说"这是温控器"）。业务功能写在你的 README 里。

## 14.7 版本与变更政策

| 项 | 约定 |
|---|---|
| 版本号 | 语义化版本。工具名/参数/返回结构的破坏性变更走大版本 |
| 文档同步 | 每次发版必须同步本手册与《工具参考》；`docs:tools` 从运行期 schema 重新生成 |
| 兼容 | 旧环境变量（`DSH_STM32_*`）与旧数据目录（`~/.dsh-stm32`）继续识别 |
| 许可证 | Apache-2.0；上游归属与随包第三方素材见仓库 `NOTICE` |
| 不分发 | OpenOCD（GPL）、CubeMX、ST 固件包等二进制不进仓库 |

---

**手册到此结束。** 遇到本手册没覆盖的问题，先按第 13.5 节收集证据，再带着"目标 / 版本 / 做到哪一步 / 完整错误 / 最近改了什么"去提问——这五样齐了，问题通常一轮就能定位。

