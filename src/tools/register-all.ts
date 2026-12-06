/**
 * 工具注册的唯一清单。
 *
 * DSH 入口（index.ts）与 MCP/CLI 入口（mcp/host.ts、cli/main.ts）**都只调这里**。
 * 这条约束是「同一份 schema 两处注册」的落地方式：想加一个工具，只能在本文加一行，
 * 漏了任何一侧都会立刻被 test/mcp-units.test.mjs 的集合比对抓住。
 */

import type { DshContext } from "../types.js";
import { registerAssets } from "./assets.js";
import { registerBuild } from "./build.js";
import { registerCache } from "./cache.js";
import { registerCodePatch } from "./code-patch.js";
import { registerDatasheetTools } from "./datasheet.js";
import { registerDebugRun } from "./debug.js";
import { registerDebugSession } from "./debug-session.js";
import { registerDoctor } from "./doctor.js";
import { registerDownload } from "./download.js";
import { registerEnvInstall } from "./env-install.js";
import { registerFirmwareInstall } from "./firmware-install.js";
import { registerFlash } from "./flash.js";
import { registerGenerate } from "./generate.js";
import { registerIocApply } from "./ioc-apply.js";
import { registerIocInspect } from "./ioc-inspect.js";
import { registerIocPlan } from "./ioc-plan.js";
import { registerIocVerify } from "./ioc-verify.js";
import { registerLayoutTools } from "./layout.js";
import { registerMcuInfoTools } from "./mcu-info.js";
import { registerPdfTools } from "./pdf.js";
import { registerProjectCreate } from "./project-create.js";
import { registerProjectExport } from "./project-export.js";
import { registerRegsRead } from "./regs.js";
import { registerRoutePlan } from "./route-plan.js";
import { registerRtt } from "./rtt.js";
import { registerSchematicTools } from "./schematic.js";
import { registerSerial } from "./serial.js";
import { registerSymbols } from "./symbols.js";
import { registerCard } from "./card.js";
import { registerInspectTools } from "./inspect.js";
import { registerWatchTool } from "./watch.js";

/** 注册全部 stm32_* 工具。ctx 只需提供 tools / subprocess / workingDirectory（可选 jobs）。 */
export function registerAllTools(ctx: DshContext): void {
  registerEnvInstall(ctx);
  registerDownload(ctx);
  registerFirmwareInstall(ctx);
  registerProjectCreate(ctx);
  registerProjectExport(ctx);
  registerCodePatch(ctx);
  registerGenerate(ctx);
  registerIocInspect(ctx);
  registerIocPlan(ctx);
  registerIocApply(ctx);
  registerIocVerify(ctx);
  registerBuild(ctx);
  registerFlash(ctx);
  registerDebugRun(ctx);
  registerDebugSession(ctx);
  registerRegsRead(ctx);
  registerRoutePlan(ctx);
  registerSchematicTools(ctx);
  registerMcuInfoTools(ctx);
  registerLayoutTools(ctx);
  registerDatasheetTools(ctx);
  registerPdfTools(ctx);
  registerRtt(ctx);
  registerWatchTool(ctx);
  registerAssets(ctx);
  registerCache(ctx);
  registerDoctor(ctx);
  registerSerial(ctx);
  // v0.3 吸收自 Lylgj/dsh-stm32-toolkit（MIT）：符号表 + 调试观测量结构化。
  registerSymbols(ctx);
  registerInspectTools(ctx);
  // v0.4 吸收自 Airls-bubble/dsh-plugin-stm32-workbench（MIT）：工程事实卡（含人话能力清单）。
  registerCard(ctx);
}
