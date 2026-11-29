import { sha256Hex } from "./sha256.js";
import type { Result } from "./result.js";
import { err, ok } from "./result.js";

export interface ReceiptFacts {
  capability: string;
  verdict: string;
  trials: number;
  seed: number;
  legacySha256: string;
  modernSha256: string;
  legacyImportsInModern: number;
  scarsGuarded: string[];
  superseded: string[];
  legacyLoc: number;
  modernLoc: number;
  /** Caller-supplied date string. Core never reads the clock. */
  issuedFor: string;
}

export const RECEIPT_LINES = 15;

function body(f: ReceiptFacts): string[] {
  const list = (xs: string[]): string => (xs.length > 0 ? [...xs].sort().join(",") : "none");
  return [
    "# CONTRACT_DIFF",
    `capability: ${f.capability}`,
    `verdict: ${f.verdict}`,
    `trials: ${f.trials}`,
    `seed: ${f.seed}`,
    `legacy_sha256: ${f.legacySha256}`,
    `modern_sha256: ${f.modernSha256}`,
    `legacy_imports_in_modern: ${f.legacyImportsInModern}`,
    `scars_guarded: ${list(f.scarsGuarded)}`,
    `superseded: ${list(f.superseded)}`,
    `legacy_loc: ${f.legacyLoc}`,
    `modern_loc: ${f.modernLoc}`,
    "issued_by: necronomicon-core",
    `issued_for: ${f.issuedFor}`,
  ];
}

/** Exactly 15 lines; the last is the SHA-256 of lines 1-14 joined by "\n" (R4.10). */
export function generateReceipt(facts: ReceiptFacts): Result<string> {
  if (facts.verdict !== "VERIFIED_EQUIVALENT") {
    return err(`refusing to issue a receipt for verdict ${facts.verdict}`);
  }
  const lines = body(facts);
  return ok(`${[...lines, `sha256: ${sha256Hex(lines.join("\n"))}`].join("\n")}\n`);
}

export type ReceiptCheck = "VALID" | "TAMPERED" | "MALFORMED";

export function verifyReceipt(text: string): ReceiptCheck {
  const lines = text.replace(/\n$/, "").split("\n");
  if (lines.length !== RECEIPT_LINES) return "MALFORMED";
  const last = lines[RECEIPT_LINES - 1] ?? "";
  const match = /^sha256: ([0-9a-f]{64})$/.exec(last);
  if (!match || lines[0] !== "# CONTRACT_DIFF") return "MALFORMED";
  return sha256Hex(lines.slice(0, RECEIPT_LINES - 1).join("\n")) === match[1]
    ? "VALID"
    : "TAMPERED";
}
