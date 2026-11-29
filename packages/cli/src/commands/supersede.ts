import { readFile } from "node:fs/promises";
import { extractSymbols, supersede as supersedeRequirement, type SymbolRecord } from "@necro/core";
import { loadMap, resolveInside, saveMap } from "@necro/core/node";
import { flagString, type ParsedArgs } from "../args.js";
import { emit, type Context } from "../context.js";

async function currentSymbols(
  root: string,
  files: readonly string[],
): Promise<Map<string, SymbolRecord[]>> {
  const out = new Map<string, SymbolRecord[]>();
  for (const file of new Set(files)) {
    const inside = resolveInside(root, file);
    if (!inside.ok) continue;
    try {
      out.set(file, extractSymbols(file, await readFile(inside.value, "utf8")));
    } catch {
      // an unreadable anchor file simply yields no symbols; the replacement binds as orphaned
    }
  }
  return out;
}

/** R2.10-R2.12: retire a clause; refuse locked ones without --allow-locked. */
export async function supersede(args: ParsedArgs, ctx: Context): Promise<number> {
  const id = args.positionals[0];
  if (id === undefined) {
    ctx.err("necro supersede: requirement id required, e.g. `necro supersede R1`");
    return 1;
  }
  const loaded = await loadMap(ctx.root);
  if (!loaded.ok) {
    ctx.err(`necro supersede: ${loaded.error}`);
    return 1;
  }
  const target = loaded.value.requirements.find((r) => r.id === id);
  const replacement = flagString(args, "replacement");
  const symbols = await currentSymbols(ctx.root, target?.anchors.map((a) => a.file) ?? []);
  const result = supersedeRequirement(loaded.value, id, {
    reason: flagString(args, "reason") ?? "superseded via CLI",
    at: ctx.today(),
    allowLocked: args.flags.has("allow-locked"),
    currentSymbols: symbols,
    ...(replacement !== undefined ? { replacementText: replacement } : {}),
  });
  if (!result.ok) {
    const e = result.error;
    ctx.err(
      e.kind === "locked"
        ? `necro supersede: ${id} is locked by a scar; pass --allow-locked to override`
        : `necro supersede: ${e.kind} (${id})`,
    );
    return 1;
  }
  await saveMap(ctx.root, result.value);
  emit(ctx, `superseded ${id}`, { superseded: id });
  return 0;
}
