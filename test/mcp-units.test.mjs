// MCP / CLI 壳的离线用例：不需要板子、不需要工具链，也不需要任何 MCP 客户端。
//
// 覆盖四件事：
//   1. 工具集合与 DSH 入口同源（都走 tools/register-all.ts），数量与重名可核；
//   2. 每个工具的 schema 属于宿主放行的关键字子集（MCP 客户端更宽松，但没必要更松）；
//   3. tools/call 真能跑通一个只读工具（stm32_assets list），证明 L0 换成 node 实现后引擎没坏；
//   4. CLI 的 `tools` 子命令输出与注册表一致（防"插件改了、命令行没跟上"）。

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { test } from "node:test";

const here = dirname(fileURLToPath(import.meta.url));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { createToolHost } = await import("../lib/mcp/host.js");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { createMcpServer } = await import("../lib/mcp/server.js");

const GOLDEN_TOOL_COUNT = 42;

const SUPPORTED_KEYS = new Set([
  "type",
  "description",
  "title",
  "default",
  "examples",
  "properties",
  "items",
  "required",
  "enum",
  "const",
  "additionalProperties",
  "oneOf",
]);

function assertSchemaSubset(schema, path) {
  assert.equal(typeof schema, "object", `${path} must be an object`);
  assert.ok(schema !== null, `${path} must not be null`);
  for (const key of Object.keys(schema)) {
    assert.ok(SUPPORTED_KEYS.has(key), `${path} uses unsupported schema keyword "${key}"`);
  }
  if (schema.properties !== undefined) {
    for (const [name, child] of Object.entries(schema.properties)) {
      assertSchemaSubset(child, `${path}.properties.${name}`);
    }
  }
  if (schema.items !== undefined) assertSchemaSubset(schema.items, `${path}.items`);
  if (schema.oneOf !== undefined) {
    schema.oneOf.forEach((child, index) => assertSchemaSubset(child, `${path}.oneOf[${index}]`));
  }
}

test("工具集合：数量与 DSH 入口同源，且没有重名", () => {
  const host = createToolHost({ cwd: here });
  const names = [...host.tools.keys()];
  assert.equal(names.length, GOLDEN_TOOL_COUNT, `工具数变了：${names.length}（改了这个数字记得同步 docs/ROADMAP 与 README）`);
  assert.equal(new Set(names).size, names.length, "出现重名工具");
  for (const name of names) assert.match(name, /^stm32_[a-z0-9_]+$/, `工具名不合规：${name}`);
  for (const tool of host.tools.values()) {
    assert.ok(tool.description.trim().length > 0, `${tool.name} 缺 description`);
    assert.equal(tool.parameters.type, "object", `${tool.name} 的 parameters 必须是 object`);
    assertSchemaSubset(tool.parameters, `${tool.name}.parameters`);
    assert.equal(typeof tool.execute, "function", `${tool.name} 缺 execute`);
  }
});

test("tools/list 与 tools/call：只读工具能跑通（L0 换成 node 子进程实现）", async () => {
  const server = createMcpServer({ cwd: here, version: "test" });
  const init = await server.handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(init.result.protocolVersion.length > 0, true);
  assert.equal(init.result.serverInfo.name, "stm32-forge");

  const list = await server.handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.equal(list.result.tools.length, GOLDEN_TOOL_COUNT);
  const doctor = list.result.tools.find((tool) => tool.name === "stm32_assets");
  assert.ok(doctor !== undefined, "tools/list 里没有 stm32_assets");
  assert.equal(doctor.inputSchema.type, "object");

  const call = await server.handleMessage({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "stm32_assets", arguments: { action: "list" } },
  });
  assert.equal(call.id, 3);
  assert.equal(call.result.isError, false);
  const text = call.result.content.map((part) => part.text).join("\n");
  assert.match(text, /内置资源|bundled/);
});

test("未知方法与未知工具都明确失败，不假装成功", async () => {
  const server = createMcpServer({ cwd: here, version: "test" });
  const unknownMethod = await server.handleMessage({ jsonrpc: "2.0", id: 9, method: "tools/does-not-exist" });
  assert.equal(unknownMethod.error.code, -32601);

  const unknownTool = await server.handleMessage({
    jsonrpc: "2.0",
    id: 10,
    method: "tools/call",
    params: { name: "stm32_not_a_tool", arguments: {} },
  });
  assert.equal(unknownTool.error.code, -32602);

  const badJson = await server.handleMessage([]);
  assert.equal(badJson.error.code, -32600);
});

test("CLI 的 tools 子命令与注册表一致", () => {
  const cli = join(here, "..", "lib", "cli", "main.js");
  const stdout = execFileSync(process.execPath, [cli, "tools", "--json"], { encoding: "utf8", cwd: here });
  const parsed = JSON.parse(stdout);
  assert.equal(Array.isArray(parsed), true);
  assert.equal(parsed.length, GOLDEN_TOOL_COUNT);
  const host = createToolHost({ cwd: here });
  const fromHost = [...host.tools.keys()].sort();
  const fromCli = parsed.map((entry) => entry.name).sort();
  assert.deepEqual(fromCli, fromHost, "CLI 与宿主注册表不一致");
});
