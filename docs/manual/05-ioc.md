# 6 改硬件配置：`.ioc` 事务

`.ioc` 是 CubeMX 的工程配置：芯片、引脚、时钟树、外设、中断。**它决定了代码生成的结果**。本章讲清楚为什么不能直接手改，以及事务四步怎么走。

## 6.1 为什么必须走事务

直接手改 `.ioc` 会踩三个坑，每一个都很贵：

| 坑 | 现象 | 后果 |
|---|---|---|
| CubeMX 静默丢弃 | 你写了 `USART1` 的键，但生成结果里没有 `MX_USART1_UART_Init` | 代码编译通过、串口没反应，查几小时 |
| `USER CODE` 丢失 | 重新生成后你的业务代码没了 | 白干一轮（`KeepUserCode=false` 时必发生） |
| 时钟链不自洽 | 只改了 `PLLMUL`，没改派生频率与分频 | 外设波特率错、USB 不工作、ADC 采样率不对 |

事务四步就是为这三个坑设计的：**先出差异（不写盘）→ 落盘前校验 → 备份 → 原子替换，随时可回滚**。

## 6.2 第 1 步：看现状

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

**判据**：`调试口` 必须是 Serial Wire。不是的话，先按 6.3 补上，再做别的改动。

## 6.3 补 Serial Wire（新手最容易漏的一步）

`.ioc` 里没有 SWD，CubeMX 会生成 `__HAL_AFIO_REMAP_SWJ_DISABLE()`，烧录后调试口被关掉，芯片"失联"，只能靠 BOOT0 进系统 bootloader 救回来。

```jsonc
{
  "projectDir": "D:\\work\\blink",
  "serialWire": true
}
```

这条计划会把 PA13/PA14 配成 `SYS_JTMS-SWDIO` / `SYS_JTCK-SWCLK`，并清掉残留的 `No_Debug`（`VP_SYS_VS_ND`）。

## 6.4 第 2 步：出计划

**工具**：`stm32_ioc_plan`

### 6.4.1 只改时钟

```jsonc
{ "projectDir": "D:\\work\\blink", "clock": { "targetHz": 72000000 } }
```

返回：最接近的合法档位（不可达时会明写「不可达，已选 X MHz」）、重算后的整套 RCC 派生键、各外设频率、UART 波特率误差。

也可以定点倍频：

```jsonc
{ "clock": { "pllMul": 9, "usb": true } }
```

> `usb:true` 会写 `RCC.USBPrescaler=÷1.5`，只有 `PLLCLK=72 MHz` 才给得出 48 MHz。

### 6.4.2 加一根 GPIO 输出

```jsonc
{
  "pins": [
    { "pin": "PA5", "signal": "output", "label": "LED2", "initial": "high", "speed": "low" }
  ]
}
```

会自动重写 `Mcu.PinN` / `Mcu.PinsNb`，并按芯片引脚表校验（写错脚会直接报，不会静默）。

### 6.4.3 加一个按键中断

```jsonc
{
  "pins": [
    { "pin": "PC13", "signal": "input", "pull": "up", "interrupt": "falling" }
  ]
}
```

一条计划写全：`Signal=GPXTI13` + `GPIO_ModeDefaultEXTI` + GPIO 参数 + `SH.GPXTI13` + 对应的 `NVIC.EXTI*_IRQn`。

### 6.4.4 启用外设（预设）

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

### 6.4.5 直接置某个键（细粒度兜底）

```jsonc
{ "entries": [{ "key": "RCC.SYSCLKSource", "value": "RCC_SYSCLKSOURCE_PLLCLK" }], "unset": ["RCC.PLLMUL"] }
```

### 6.4.6 计划里有什么

- **逐键 diff**（改前值 → 改后值）；
- `planId`（落盘时要带回来）；
- **源文件 SHA-256**（证明计划是针对当前这份文件算的）。

**此时磁盘上什么都没变**，你可以放心地多看几遍 diff。

## 6.5 第 3 步：落盘

**工具**：`stm32_ioc_apply`

```jsonc
{ "planId": "plan-xxxx" }
```

它做四件事，顺序不可换：

1. 核对源文件 SHA-256（这期间有人改了文件 → 直接拒绝，不会覆盖别人的改动）；
2. 备份到 `~/.stm32-forge/ioc-snapshots` 与工程内 `.stm32-forge/backups`；
3. 原子替换（写临时文件 → 改名，不会出现半份文件）；
4. 返回新的指纹与备份路径。

### 6.5.1 回滚

```jsonc
{ "rollbackFrom": "C:/Users/you/.stm32-forge/ioc-snapshots/2026-12-07T.../blink.ioc" }
```

或者直接把备份拷回去。

## 6.6 第 4 步：让 CubeMX 自己确认

**工具**：`stm32_ioc_verify`

**为什么需要**：`.ioc` 只是一堆键值对，语法合法不代表 CubeMX 认可。CubeMX 对"键写错但格式合法"的处理是**静默丢弃**——外设启用了、生成结果里却没有初始化函数。

`stm32_ioc_verify` 把 `.ioc` 复制一份，让 CubeMX 自己 `config load` + `config save`，然后对比出：

- 哪些外设被 CubeMX 静默丢弃；
- 引脚信号被规范成了什么；
- CubeMX 补了哪些共享信号块（`SH.xxx`）；
- 计划生成哪些 `MX_*_Init`；
- 缺失项提示。

**耗时**：100–180 秒（CubeMX 冷启动 + 保存）。**只在"改了配置但生成结果不对"时用**，不要每次都跑。

## 6.7 完整的一次配置变更（示例：把串口打开）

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

## 6.8 高频改动的参数速查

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

## 6.9 两个硬要求（写进生成器的检查）

1. **`ProjectManager.KeepUserCode=true`**：否则重新生成会丢掉 USER CODE。
2. **必须 Serial Wire**：否则烧录后 SWD 失联。

这两条在 `stm32_ioc_inspect` 的「风险提醒」里会直接点名。

## 6.10 本章验收

| 判据 | 通过标准 |
|---|---|
| 会看 | 能读懂 `inspect` 的引脚/时钟/中断三张表 |
| 会改 | 能用 `plan` 出 diff，且 diff 里只有你想改的键 |
| 会落盘 | 知道 `apply` 会校验指纹、会备份、能回滚 |
| 会验证 | 生成结果缺东西时，知道用 `verify` 让 CubeMX 自己说 |
