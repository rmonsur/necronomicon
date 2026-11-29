import { issueReceipt } from "@necro/core/node";
import type { ParsedArgs } from "../args.js";
import { emit, type Context } from "../context.js";

/** Writes CONTRACT_DIFF.md only from a stored VERIFIED_EQUIVALENT result (R5.8). */
export async function receipt(args: ParsedArgs, ctx: Context): Promise<number> {
  const cap = args.positionals[0];
  if (cap === undefined) {
    ctx.err("necro receipt: capability name required");
    return 1;
  }
  const outcome = await issueReceipt(ctx.root, cap, ctx.today());
  if (!outcome.ok) {
    ctx.err(`necro receipt: ${outcome.error}`);
    return 1;
  }
  emit(ctx, `wrote ${outcome.value.path} (${outcome.value.check})`, outcome.value);
  return 0;
}
