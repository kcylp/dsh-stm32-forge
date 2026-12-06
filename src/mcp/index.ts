/**
 * MCP / CLI 壳的公开入口（`import "dsh-stm32-forge/mcp"`）。
 *
 * 给别的程序复用：想在自己的 Host 里挂 STM32 Forge 的工具，不必抄一遍注册清单。
 */

export { createMcpServer, splitLines, PROTOCOL_VERSION, SERVER_NAME } from "./server.js";
export { createToolHost, renderToolResult, toMcpTool } from "./host.js";
export { createNodeSubprocess } from "./subprocess-node.js";
export type { McpServer, McpServerOptions } from "./server.js";
export type { ToolHost, ToolHostOptions } from "./host.js";
