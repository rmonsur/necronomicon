import type { GateReason } from "@necro/core";
import { gateProject } from "@necro/core/node";
import type { ParsedArgs } from "../args.js";
import { emit, type Context } from "../context.js";

function describe(reason: GateReason): string {
  if (reason.kind === "locked-breach") {
    const scar = reason.scarId ? ` (scar ${reason.scarId})` : "";
    return `locked breach: ${reason.requirementId} symbols=${reason.symbols.join(",")}${scar}`;
  }
  const c = reason.collision;
  return `swarm collision: ${c.requirementId} ${c.file}#${c.symbol} workers=${c.workers.map((w) => w.worker).join(",")}`;
}

/** exit 2 for a locked breach or collision, 1 when state is unreadable, otherwise 0. */
export async function gate(_args: ParsedArgs, ctx: Context): Promise<number> {
  const decision = await gateProject(ctx.root);
  if (!decision.ok) {
    ctx.err(`necro gate: ${decision.error}`);
    return 1;
  }
  const { exitCode, reasons } = decision.value;
  if (exitCode === 2) {
    ctx.err("HARD GATE — EXIT 2 BLOCKED");
    for (const r of reasons) ctx.err(`  ${describe(r)}`);
  }
  emit(ctx, exitCode === 0 ? "gate: ok" : `gate: blocked (${reasons.length})`, decision.value);
  return exitCode;
}
