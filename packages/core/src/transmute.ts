import type { Capability, DifferentialResult, RunOptions } from "./differential.js";
import { runDifferential } from "./differential.js";
import { firewall, type FirewallReport } from "./firewall.js";
import { detectImpurity, type ImpurityFinding } from "./purity.js";
import { generateReceipt, type ReceiptFacts } from "./receipt.js";
import type { Result } from "./result.js";
import { err } from "./result.js";
import { sha256Hex } from "./sha256.js";

export type TransmuteVerdict =
  | { verdict: "REFUSED"; impurity: ImpurityFinding[] }
  | { verdict: "REJECTED_FIREWALL"; firewall: FirewallReport }
  | { verdict: "FAILED"; firewall: FirewallReport; differential: DifferentialResult<unknown> }
  | { verdict: "VERIFIED_EQUIVALENT"; facts: Omit<ReceiptFacts, "issuedFor"> };

export interface TransmuteInput<I, O> extends RunOptions {
  capability: Capability<I, O>;
  legacySource: string;
  modernSource: string;
  /** Pure legacy code only. Impure legacy is refused unless an adapter isolates it. */
  checkPurity?: boolean;
  /**
   * Findings an adapter explicitly isolates (matched on rule and detail). Each needs a reason,
   * and anything not listed still causes a refusal.
   */
  isolatedImpurity?: { rule: string; detail: string; reason: string }[];
}

/** Non-blank, non-line-comment lines. Same definition for legacy and modern. */
export function countLoc(source: string): number {
  return source.split("\n").filter((l) => l.trim() !== "" && !l.trim().startsWith("//")).length;
}

export function verifyTransmutation<I, O>(input: TransmuteInput<I, O>): TransmuteVerdict {
  const { capability, legacySource, modernSource } = input;
  if (input.checkPurity !== false) {
    const isolated = input.isolatedImpurity ?? [];
    const impurity = detectImpurity(legacySource).filter(
      (f) => !isolated.some((i) => i.rule === f.rule && i.detail === f.detail),
    );
    if (impurity.length > 0) return { verdict: "REFUSED", impurity };
  }
  const fw = firewall(modernSource);
  if (fw.legacyImports > 0) return { verdict: "REJECTED_FIREWALL", firewall: fw };
  const diff = runDifferential(capability, { trials: input.trials, seed: input.seed });
  if (diff.verdict === "FAILED") {
    return { verdict: "FAILED", firewall: fw, differential: diff as DifferentialResult<unknown> };
  }
  const superseded = [
    ...new Set(
      capability.regressionVectors
        .filter((v) => capability.supersededBy?.(v.input) !== undefined)
        .map((v) => v.scarId),
    ),
  ];
  return {
    verdict: "VERIFIED_EQUIVALENT",
    facts: {
      capability: capability.id,
      verdict: "VERIFIED_EQUIVALENT",
      trials: diff.trials,
      seed: diff.seed,
      legacySha256: sha256Hex(legacySource),
      modernSha256: sha256Hex(modernSource),
      legacyImportsInModern: fw.legacyImports,
      scarsGuarded: [...new Set(capability.regressionVectors.map((v) => v.scarId))],
      superseded,
      legacyLoc: countLoc(legacySource),
      modernLoc: countLoc(modernSource),
    },
  };
}

export function receiptFor(verdict: TransmuteVerdict, issuedFor: string): Result<string> {
  if (verdict.verdict !== "VERIFIED_EQUIVALENT") {
    return err(`refusing to issue a receipt for verdict ${verdict.verdict}`);
  }
  return generateReceipt({ ...verdict.facts, issuedFor });
}
