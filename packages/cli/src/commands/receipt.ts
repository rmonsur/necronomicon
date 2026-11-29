import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { generateReceipt, hasForbiddenKey, verifyReceipt, type ReceiptFacts } from "@necro/core";
import type { ParsedArgs } from "../args.js";
import { capabilityDir, loadCapability } from "../capability-config.js";
import { emit, type Context } from "../context.js";
import { resultPath } from "./transmute.js";

interface StoredVerdict {
  verdict?: string;
  facts?: Omit<ReceiptFacts, "issuedFor">;
}

/** Writes CONTRACT_DIFF.md only from a stored VERIFIED_EQUIVALENT result (R5.8). */
export async function receipt(args: ParsedArgs, ctx: Context): Promise<number> {
  const cap = args.positionals[0];
  if (cap === undefined) {
    ctx.err("necro receipt: capability name required");
    return 1;
  }
  const dir = capabilityDir(ctx.root, cap);
  let id: string;
  try {
    id = (await loadCapability(dir)).config.id;
  } catch (error) {
    ctx.err(`necro receipt: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
  let stored: StoredVerdict;
  try {
    const parsed: unknown = JSON.parse(await readFile(resultPath(ctx.root, id), "utf8"));
    if (hasForbiddenKey(parsed)) throw new Error("forbidden key");
    stored = parsed as StoredVerdict;
  } catch {
    ctx.err(`necro receipt: no stored result for ${id}; run \`necro transmute ${cap}\` first`);
    return 1;
  }
  if (stored.verdict !== "VERIFIED_EQUIVALENT" || !stored.facts) {
    ctx.err(`necro receipt: stored verdict is ${stored.verdict ?? "unknown"}; no receipt issued`);
    return 1;
  }
  const text = generateReceipt({ ...stored.facts, issuedFor: ctx.today() });
  if (!text.ok) {
    ctx.err(`necro receipt: ${text.error}`);
    return 1;
  }
  const path = join(dir, "CONTRACT_DIFF.md");
  await writeFile(path, text.value, "utf8");
  emit(ctx, `wrote ${path} (${verifyReceipt(text.value)})`, { path, check: verifyReceipt(text.value) });
  return 0;
}
