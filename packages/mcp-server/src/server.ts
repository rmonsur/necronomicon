import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { hasForbiddenKey } from "@necro/core";
import { z } from "zod";
import { ToolFailure, type ToolDefinition, type ToolEnv } from "./tool.js";
import { TOOLS } from "./tools/index.js";

export interface ToolCallResult {
  isError: boolean;
  text: string;
}

/** Validate arguments with the tool's zod schema, run it, and shape the MCP text result (R5.10). */
export async function callTool(
  def: ToolDefinition,
  rawArgs: unknown,
  env: ToolEnv,
): Promise<ToolCallResult> {
  if (hasForbiddenKey(rawArgs)) {
    return { isError: true, text: JSON.stringify({ error: "arguments contain a forbidden key" }) };
  }
  const parsed = z
    .object(def.shape)
    .strict()
    .safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      isError: true,
      text: JSON.stringify({ error: "invalid arguments", issues: parsed.error.issues }),
    };
  }
  try {
    return { isError: false, text: JSON.stringify(await def.run(parsed.data, env), null, 2) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const expected = error instanceof ToolFailure;
    return { isError: true, text: JSON.stringify({ error: message, expected }) };
  }
}

export function createServer(env: ToolEnv): McpServer {
  const server = new McpServer({ name: "necronomicon-mcp", version: "0.1.0" });
  for (const def of TOOLS) {
    server.registerTool(
      def.name,
      { description: def.description, inputSchema: def.shape },
      async (args: unknown) => {
        const result = await callTool(def as unknown as ToolDefinition, args, env);
        return { isError: result.isError, content: [{ type: "text" as const, text: result.text }] };
      },
    );
  }
  return server;
}
