import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ParsedArgs } from "../args.js";
import { emit, type Context } from "../context.js";

function git(root: string, args: string[]): { code: number; out: string } {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  return { code: r.status ?? 1, out: r.stdout ?? "" };
}

/**
 * R10.2: exit 2 when a Tribunal round is active (tribunal/ACTIVE_ROUND exists) and its
 * preregister.json is missing, untracked, or modified relative to HEAD. Exit 0 otherwise.
 */
export async function tribunalGate(_args: ParsedArgs, ctx: Context): Promise<number> {
  const active = join(ctx.root, "tribunal", "ACTIVE_ROUND");
  if (!existsSync(active)) {
    emit(ctx, "tribunal-gate: no active round", { active: false });
    return 0;
  }
  const round = readFileSync(active, "utf8").trim();
  if (!/^\d+$/.test(round)) {
    ctx.err(`tribunal-gate: tribunal/ACTIVE_ROUND must contain a round number, found "${round}"`);
    return 2;
  }
  const file = `tribunal/rounds/round-${round}/preregister.json`;
  const reasons: string[] = [];
  if (!existsSync(join(ctx.root, file))) reasons.push(`${file} does not exist`);
  else if (git(ctx.root, ["ls-files", "--error-unmatch", file]).code !== 0)
    reasons.push(`${file} is not committed`);
  else if (git(ctx.root, ["status", "--porcelain", "--", file]).out.trim() !== "")
    reasons.push(`${file} has uncommitted changes`);
  if (reasons.length > 0) {
    ctx.err("TRIBUNAL GATE — EXIT 2 BLOCKED: pre-register before judging");
    for (const r of reasons) ctx.err(`  ${r}`);
    emit(ctx, "tribunal-gate: blocked", { active: true, round: Number(round), reasons });
    return 2;
  }
  emit(ctx, `tribunal-gate: round ${round} pre-registered`, {
    active: true,
    round: Number(round),
    reasons,
  });
  return 0;
}
