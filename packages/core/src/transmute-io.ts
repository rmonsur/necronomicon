import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { capabilityDir, loadCapability, readCapabilityConfig } from "./capability-io.js";
import { detectImpurity } from "./purity.js";
import { NECRO_DIR } from "./drift-io.js";
import { hasForbiddenKey, stableStringify } from "./model.js";
import { generateReceipt, verifyReceipt, type ReceiptCheck, type ReceiptFacts } from "./receipt.js";
import type { Result } from "./result.js";
import { err, ok } from "./result.js";
import { verifyTransmutation, type TransmuteVerdict } from "./transmute.js";

export interface TransmuteOptions {
  /** Absolute path to an alternative modern source (for example a draft). */
  modern?: string;
  trials?: number;
  seed?: number;
}

export interface TransmuteOutcome {
  id: string;
  dir: string;
  verdict: TransmuteVerdict;
  elapsedMs: number;
}

export function resultPath(root: string, id: string): string {
  return join(root, NECRO_DIR, "results", `${id}.json`);
}

/** Runs the differential proof for a capability and stores the verdict for `issueReceipt`. */
export async function transmuteCapability(
  root: string,
  cap: string,
  opts: TransmuteOptions = {},
): Promise<Result<TransmuteOutcome>> {
  const dir = capabilityDir(root, cap);
  const refused = await refuseIfImpure(root, dir);
  if (refused) return refused;
  let loaded;
  try {
    loaded = await loadCapability(dir, opts.modern);
  } catch (error) {
    return err(error instanceof Error ? error.message : String(error));
  }
  const started = performance.now();
  const verdict = verifyTransmutation({
    capability: loaded.capability,
    legacySource: loaded.legacySource,
    modernSource: loaded.modernSource,
    trials: opts.trials ?? loaded.config.trials,
    seed: opts.seed ?? loaded.config.seed,
    isolatedImpurity: loaded.config.isolatedImpurity,
  });
  const elapsedMs = Math.round(performance.now() - started);

  await mkdir(join(root, NECRO_DIR, "results"), { recursive: true });
  await writeFile(resultPath(root, loaded.config.id), stableStringify(verdict), "utf8");
  if (verdict.verdict === "FAILED" && verdict.differential.verdict === "FAILED") {
    await writeFile(
      join(dir, "counterexample.json"),
      stableStringify(verdict.differential),
      "utf8",
    );
  }
  return ok({ id: loaded.config.id, dir, verdict, elapsedMs });
}

/**
 * Purity is judged on the legacy source alone, before any rewrite is loaded: an impure capability
 * is refused even when no rewrite exists (R4.14).
 */
async function refuseIfImpure(
  root: string,
  dir: string,
): Promise<Result<TransmuteOutcome> | undefined> {
  let config;
  let legacySource;
  try {
    config = await readCapabilityConfig(dir);
    legacySource = await readFile(resolve(dir, config.legacy.source), "utf8");
  } catch (error) {
    return err(error instanceof Error ? error.message : String(error));
  }
  const impurity = detectImpurity(legacySource).filter(
    (f) => !config.isolatedImpurity.some((i) => i.rule === f.rule && i.detail === f.detail),
  );
  if (impurity.length === 0) return undefined;
  const verdict: TransmuteVerdict = { verdict: "REFUSED", impurity };
  await mkdir(join(root, NECRO_DIR, "results"), { recursive: true });
  await writeFile(resultPath(root, config.id), stableStringify(verdict), "utf8");
  return ok({ id: config.id, dir, verdict, elapsedMs: 0 });
}

interface StoredVerdict {
  verdict?: string;
  facts?: Omit<ReceiptFacts, "issuedFor">;
}

export interface ReceiptOutcome {
  path: string;
  check: ReceiptCheck;
}

/** Writes CONTRACT_DIFF.md only from a stored VERIFIED_EQUIVALENT verdict (R5.8). */
export async function issueReceipt(
  root: string,
  cap: string,
  issuedFor: string,
): Promise<Result<ReceiptOutcome>> {
  const dir = capabilityDir(root, cap);
  let id: string;
  try {
    id = (await readCapabilityConfig(dir)).id;
  } catch (error) {
    return err(error instanceof Error ? error.message : String(error));
  }
  let stored: StoredVerdict;
  try {
    const parsed: unknown = JSON.parse(await readFile(resultPath(root, id), "utf8"));
    if (hasForbiddenKey(parsed)) throw new Error("forbidden key");
    stored = parsed as StoredVerdict;
  } catch {
    return err(`no stored result for ${id}; run \`necro transmute ${cap}\` first`);
  }
  if (stored.verdict !== "VERIFIED_EQUIVALENT" || !stored.facts) {
    return err(`stored verdict is ${stored.verdict ?? "unknown"}; no receipt issued`);
  }
  const text = generateReceipt({ ...stored.facts, issuedFor });
  if (!text.ok) return text;
  const path = join(dir, "CONTRACT_DIFF.md");
  await writeFile(path, text.value, "utf8");
  return ok({ path, check: verifyReceipt(text.value) });
}
