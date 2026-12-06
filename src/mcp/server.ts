/**
 * MCP stdio server（JSON-RPC 2.0，按行分隔）。
 *
 * 已实现的方法：initialize / tools/list / tools/call / ping / notifications/*。
 * 未实现的方法按规范回 -32601，而不是静默成功——客户端要能知道「这个能力没有」。
 *
 * 设计取舍：
 *  - 一个请求一个响应，但多个请求可以并发处理（大工具如 build 会跑几十秒，
 *    不能让另外的 ping 排队）；
 *  - 工具失败回 result.isError=true + 文本原因（JSON-RPC 错误留给协议层错误），
 *    这样客户端能把失败当"工具结果"展示，而不是当成传输故障；
 *  - stdout 只写 JSON-RPC，任何诊断信息走 stderr。
 */

import type { ToolDefinition } from "../types.js";
import { createToolHost } from "./host.js";
import { renderToolResult, toMcpTool } from "./host.js";

export const SERVER_NAME = "stm32-forge";
export const PROTOCOL_VERSION = "2025-06-18";

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;

export interface McpServerOptions {
  cwd?: string;
  version?: string;
  /** 诊断输出（stderr）。 */
  log?: (line: string) => void;
}

export interface McpServer {
  /** 处理一条完整的 JSON-RPC 报文；返回 null 表示这是通知，无需响应。 */
  handleMessage(message: unknown): Promise<JsonRpcResponse | null>;
  tools: Map<string, ToolDefinition>;
}

function errorResponse(
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown,
): JsonRpcResponse {
  return {
    jsonrpc: "2.0",
    id,
    error: data === undefined ? { code, message } : { code, message, data },
  };
}

export function createMcpServer(options: McpServerOptions = {}): McpServer {
  const host = createToolHost({ cwd: options.cwd, onDiagnostic: options.log });
  const version = options.version ?? "0.0.0";
  const log = options.log;

  async function callTool(name: string, rawArgs: unknown): Promise<JsonRpcResponse> {
    const tool = host.tools.get(name);
    if (tool === undefined) {
      return errorResponse(null, INVALID_PARAMS, `unknown tool: ${name}`, { tool: name });
    }
    const args =
      rawArgs === null || rawArgs === undefined || typeof rawArgs !== "object"
        ? {}
        : (rawArgs as Record<string, unknown>);
    const controller = new AbortController();
    const timeoutMs = tool.timeoutMs ?? 120_000;
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
    try {
      const value = await tool.execute(args, { signal: controller.signal });
      return {
        jsonrpc: "2.0",
        id: null,
        result: {
          content: [{ type: "text", text: renderToolResult(tool, args, value) }],
          isError: false,
        },
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const kind = error instanceof Error ? error.name : "Error";
      return {
        jsonrpc: "2.0",
        id: null,
        result: {
          content: [{ type: "text", text: `${kind}: ${message}` }],
          isError: true,
        },
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async function dispatch(request: JsonRpcRequest): Promise<JsonRpcResponse | null> {
    const id = request.id ?? null;
    const params = request.params ?? {};
    switch (request.method) {
      case "initialize": {
        return {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: PROTOCOL_VERSION,
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: SERVER_NAME, version },
            instructions:
              "STM32 Forge: 工具链探测、.ioc 事务、CubeMX 生成、编译、烧录、调试、寄存器与串口。先调 stm32_doctor 看缺什么。",
          },
        };
      }
      case "notifications/initialized":
      case "notifications/cancelled":
        return null;
      case "ping":
        return { jsonrpc: "2.0", id, result: {} };
      case "tools/list": {
        const tools = [...host.tools.values()].map(toMcpTool);
        return { jsonrpc: "2.0", id, result: { tools } };
      }
      case "tools/call": {
        const name = typeof params["name"] === "string" ? params["name"] : "";
        if (name === "") return errorResponse(id, INVALID_PARAMS, "tools/call requires params.name");
        const response = await callTool(name, params["arguments"]);
        return { ...response, id };
      }
      default:
        return errorResponse(id, METHOD_NOT_FOUND, `method not found: ${request.method}`);
    }
  }

  return {
    tools: host.tools,
    async handleMessage(message: unknown): Promise<JsonRpcResponse | null> {
      if (message === null || typeof message !== "object" || Array.isArray(message)) {
        return errorResponse(null, INVALID_REQUEST, "invalid JSON-RPC message");
      }
      const request = message as JsonRpcRequest;
      if (request.jsonrpc !== "2.0" || typeof request.method !== "string") {
        return errorResponse(request.id ?? null, INVALID_REQUEST, "expected a JSON-RPC 2.0 request");
      }
      try {
        return await dispatch(request);
      } catch (error) {
        log?.(`dispatch failed: ${error instanceof Error ? error.message : String(error)}`);
        return errorResponse(request.id ?? null, INTERNAL_ERROR, "internal error");
      }
    },
  };
}

/** 按行切分 stdio 报文：MCP 的 stdio 传输就是 newline-delimited JSON。 */
export function splitLines(buffer: string): { messages: string[]; rest: string } {
  const messages: string[] = [];
  let start = 0;
  for (let index = 0; index < buffer.length; index += 1) {
    if (buffer[index] === "\n") {
      const line = buffer.slice(start, index).trim();
      if (line !== "") messages.push(line);
      start = index + 1;
    }
  }
  return { messages, rest: buffer.slice(start) };
}
