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
