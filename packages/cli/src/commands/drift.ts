import { readFile } from "node:fs/promises";
import { summarize } from "@necro/core";
import { loadCollisions, loadMap, quarantinePath } from "@necro/core/node";
import type { ParsedArgs } from "../args.js";
import { emit, type Context } from "../context.js";

/** Prints a one-line summary (Stop hook) or the full quarantine report. Always exit 0 (R5.5). */
export async function drift(args: ParsedArgs, ctx: Context): Promise<number> {
  const loaded = await loadMap(ctx.root);
  if (!loaded.ok) {
    ctx.err(`necro drift: ${loaded.error}`);
    return 0;
  }
  const summary = summarize(loaded.value);
  const collisions = (await loadCollisions(ctx.root)).length;
  const line = `bound=${summary.bound} quarantined=${summary.quarantined} locked_breaches=${summary.lockedBreaches} collisions=${collisions}`;
  if (args.flags.has("summary")) {
    emit(ctx, line, { ...summary, collisions });
    return 0;
  }
  const report = await readFile(quarantinePath(ctx.root), "utf8").catch(() => "");
  emit(ctx, `${report}\n${line}`, { ...summary, collisions, report });
  return 0;
}
