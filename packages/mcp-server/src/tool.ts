import type { z, ZodRawShape } from "zod";

export interface ToolEnv {
  /** Project root all file paths are resolved against. */
  root: string;
  /** Date string stamped into receipts (core never reads the clock). */
  today: () => string;
}

export interface ToolDefinition<Shape extends ZodRawShape = ZodRawShape> {
  name: string;
  description: string;
  shape: Shape;
  run: (args: z.objectOutputType<Shape, z.ZodTypeAny>, env: ToolEnv) => Promise<unknown>;
}

export function defineTool<Shape extends ZodRawShape>(
  def: ToolDefinition<Shape>,
): ToolDefinition<Shape> {
  return def;
}

/** Structured failure that the server turns into an MCP error result. */
export class ToolFailure extends Error {}

export function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new ToolFailure(result.error);
  return result.value;
}
