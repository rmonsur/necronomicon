import { recordFile } from "@necro/core/lite";
import type { ParsedArgs } from "../args.js";
import { emit, type Context } from "../context.js";

const PATH_KEYS = new Set(["filePath", "file_path", "file", "path"]);

/** Find a saved-file path in hook stdin JSON without assuming its exact shape. */
export function findPath(value: unknown, depth = 0): string | undefined {
  if (depth > 4 || value === null || typeof value !== "object") return undefined;
  for (const [key, v] of Object.entries(value)) {
    if (PATH_KEYS.has(key) && typeof v === "string") return v;
  }
  for (const v of Object.values(value)) {
    const found = findPath(v, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}

async function pathFromStdin(ctx: Context): Promise<string | undefined> {
  try {
    const raw = await ctx.readStdin();
    return raw.trim() === "" ? undefined : findPath(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

/** Always exits 0 (R5.3): hooks must never block the editor. */
export async function record(args: ParsedArgs, ctx: Context): Promise<number> {
  try {
    const file = args.positionals[0] ?? (await pathFromStdin(ctx));
    if (file === undefined) {
      ctx.err("necro record: no file path given; nothing to do");
      return 0;
    }
    const result = await recordFile(ctx.root, file);
    if (!result.ok) {
      ctx.err(`necro record: ${result.error}`);
      return 0;
    }
    const { elapsedMs, summary } = result.value;
    emit(
      ctx,
      `recorded ${file} in ${elapsedMs.toFixed(1)}ms (quarantined=${summary.quarantined})`,
      {
        file,
        elapsedMs,
        ...summary,
      },
    );
  } catch (error) {
    ctx.err(
      `necro record: unexpected error: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  return 0;
}
