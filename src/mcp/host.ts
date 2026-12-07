/**
 * 工具宿主：给引擎一份「不是 DSH 的 DSH 环境」。
 *
 * engine/* 只认 types.ts 里的服务契约，所以这里用一份最小实现就能把全部 37 个工具
 * 跑在 MCP server 或 CLI 里：subprocess 换成 node 实现，jobs 换成进程内执行，
 * workingDirectory 换成「启动时的 cwd」。
 *
 * 明确不做的事：
 *  - 不注册命令与 SKILL（那是 DSH 壳的交互层，MCP/CLI 用子命令代替）；
 *  - 不注册 web 路由（面板属于 DSH 壳）；
 *  - 不写证据日志到用户目录（MCP 客户端不该在后台往 ~/.stm32-forge 落盘），
 *    需要审计时由 MCP 客户端自己记录。
 */

import type {
  DshContext,
  JobHandleForRun,
  JobOutcome,
  JobSpec,
  JobsService,
  ToolDefinition,
  WorkingDirectoryService,
} from "../types.js";
import { registerAllTools } from "../tools/register-all.js";
import { adoptLegacyEnv } from "../engine/paths.js";
import { createNodeSubprocess } from "./subprocess-node.js";

export interface ToolHostOptions {
  /** 工程解析与子进程的默认工作目录。MCP 客户端通常把它设成打开的项目根。 */
  cwd?: string;
  /** 诊断输出（一律走 stderr，stdout 属于 JSON-RPC）。 */
  onDiagnostic?: (line: string) => void;
}

export interface ToolHost {
  ctx: DshContext;
  /** 已注册的工具，按注册顺序。 */
  tools: Map<string, ToolDefinition>;
  cwd: string;
  /** 后台 job 的最近一次状态（CLI/MCP 里没有 job 面板，留作诊断）。 */
  jobsState: Map<string, JobOutcome | { status: "running" }>;
}

function createJobs(state: Map<string, JobOutcome | { status: "running" }>): JobsService {
  let seq = 0;
  return {
    start(spec: JobSpec): string {
      seq += 1;
      const id = `local-${String(seq)}`;
      state.set(id, { status: "running" });
      const handle: JobHandleForRun = {
        id,
        append(): void {
          /* 进程内 job 不落盘：需要看输出请用同步路径（background:false）。 */
        },
        updateProgress(): void {
          /* 同上 */
        },
      };
      let runner: { done: Promise<JobOutcome>; cancel(reason?: string): void };
      try {
        runner = spec.run(handle);
      } catch (error) {
        state.set(id, { status: "failed", detail: error instanceof Error ? error.message : String(error) });
        return id;
      }
      void runner.done.then(
        (outcome) => {
          state.set(id, outcome);
        },
        (error: unknown) => {
          state.set(id, { status: "failed", detail: error instanceof Error ? error.message : String(error) });
        },
      );
      return id;
    },
  };
}

export function createToolHost(options: ToolHostOptions = {}): ToolHost {
  // MCP/CLI 入口同样要认旧环境变量：用户不会为了换入口重写一遍 shell 配置。
  const adoption = adoptLegacyEnv();
  if (adoption.home.note !== "") options.onDiagnostic?.(adoption.home.note);
  const cwd = options.cwd ?? process.cwd();
  const tools = new Map<string, ToolDefinition>();
  const jobsState = new Map<string, JobOutcome | { status: "running" }>();
  const jobs = createJobs(jobsState);
  const subprocess = createNodeSubprocess();
  const workingDirectory: WorkingDirectoryService = {
    async ensure(): Promise<string> {
      return cwd;
    },
  };

  const ctx: DshContext = {
    tools: {
      register(tool: ToolDefinition): () => void {
        if (tools.has(tool.name)) {
          // 宿主也会这样拒绝：重名不是警告，是必须修的冲突。
          throw new Error(`tool "${tool.name}" is already registered`);
        }
        tools.set(tool.name, tool);
        return () => {
          tools.delete(tool.name);
        };
      },
    },
    subprocess,
    get<T = unknown>(name: string): T | undefined {
      if (name === "jobs") return jobs as unknown as T;
      if (name === "subprocess") return subprocess as unknown as T;
      if (name === "workingDirectory") return workingDirectory as unknown as T;
      return undefined;
    },
    workingDirectory,
    logger: {
      info(message: string): void {
        options.onDiagnostic?.(message);
      },
      warn(message: string): void {
        options.onDiagnostic?.(message);
      },
    },
  };

  registerAllTools(ctx);
  return { ctx, tools, cwd, jobsState };
}

/** 供 CLI/测试用：把工具定义的 schema 规整成 MCP 的 inputSchema（去掉 output 等宿主字段）。 */
export function toMcpTool(tool: ToolDefinition): {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
} {
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: tool.parameters as unknown as Record<string, unknown>,
  };
}

/** 把工具的返回值渲染成给人/模型读的文本（复用工具自己的 render，避免两套措辞）。 */
export function renderToolResult(
  tool: ToolDefinition,
  args: Record<string, unknown>,
  value: unknown,
): string {
  try {
    const parts = tool.output.render(args, value);
    const text = parts
      .map((part) => part.text)
      .filter((text) => typeof text === "string" && text !== "")
      .join("\n");
    if (text !== "") return text;
  } catch {
    /* 渲染失败就退回 JSON：宁可难看，不要吞掉结果。 */
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export type { JobHandleForRun, JobOutcome, JobSpec };
