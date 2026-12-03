/** Ledger types and text output for `haunt` (R14.7). */
import { formatCounts, type TestCounts } from "./counts.js";
import type { TribunalVerdict } from "./judged.js";
import type { SwapProof } from "./swap.js";

export type FindingStatus =
  | "RECOMMEND_OFFICIAL"
  | "SWAPPED"
  | "SWAP_RED"
  | "NOT_JUDGED"
  | "REFUSED"
  | "NO_REWRITE"
  | "NO_PATCH"
  | "RAISED_UNJUDGED"
  | "RAISE_BLOCKED";

export interface Finding {
  name: string;
  version: string;
  chain: string[];
  advisories: { id: string; summary: string }[];
  patched: string | undefined;
  status: FindingStatus;
  official: TestCounts | undefined;
  overridesSnippet: string | undefined;
  dropin:
    | {
        cap: string;
        tests: TestCounts | undefined;
        swapProof: SwapProof | undefined;
        tribunal: TribunalVerdict | undefined;
      }
    | undefined;
  /** Why a finding ended without a fix: refusal reason, missing drop-in, blocked raise. */
  reason: string | undefined;
  /** Set when a red result comes only from a run that stopped at the first failure. */
  caveat: string | undefined;
}

export interface Ledger {
  target: string;
  ref: string | undefined;
  date: string;
  node: string;
  baseline: TestCounts | undefined;
  scope: string;
  findings: Finding[];
  credits: number;
  notes: string[];
  exitCode: number;
}

/** The only wording allowed for a swap. Never "npm audit cleared" (final-push evidence rule 5). */
export const REPLACED_LINE = "advisory no longer applies: package replaced";

/** The only end states where the tests stay green with the advisory addressed (R14.7). */
const GREEN_END: ReadonlySet<FindingStatus> = new Set(["RECOMMEND_OFFICIAL", "SWAPPED"]);

/**
 * R14.7: exit 0 only when the tests stay green. Every finding must end on a green official fix
 * or a green swap (SWAPPED requires a passing swap proof and green tests); anything else exits 1.
 */
export function exitCodeFor(findings: readonly Finding[]): number {
  return findings.every((f) => GREEN_END.has(f.status)) ? 0 : 1;
}

/** Set the exit code from the findings and name every finding that keeps it non-zero. */
export function settleExit(l: Ledger): void {
  l.exitCode = exitCodeFor(l.findings);
  const open = l.findings.filter((f) => !GREEN_END.has(f.status));
  if (open.length > 0)
    l.notes.push(
      `exit 1: ${open.length} dependency(ies) ended without the official fix or a green swap: ${open
        .map((f) => `${f.name}@${f.version} ${f.status}`)
        .join(", ")}`,
    );
}

const short = (hash: string): string => hash.slice(0, 16);

function tribunalLines(t: TribunalVerdict): string[] {
  const lines = [
    `  Tribunal: round ${t.round} ${t.verdict}`,
    `    cells: ${t.cells.map((c) => `${c.witness} ${c.observed}`).join("  ")}  (W0 is self-authored and has no veto)`,
  ];
  if (t.preregister)
    lines.push(`    pre-registration Rekor ${t.preregister.logIndex}  ${t.preregister.url}`);
  if (t.matrix) lines.push(`    matrix Rekor ${t.matrix.logIndex}  ${t.matrix.url}`);
  if (t.runUrl) lines.push(`    run ${t.runUrl}`);
  if (t.redCells.length === 0) lines.push("    red cells: none");
  for (const c of t.redCells) lines.push(`    red cell ${c.witness} ${c.observed}: ${c.summary}`);
  return lines;
}

function findingLines(f: Finding, baseline: TestCounts | undefined): string[] {
  const lines = [`${f.name}@${f.version}  ${f.status}`];
  for (const a of f.advisories)
    lines.push(`  advisory ${a.id}${a.summary ? `: ${a.summary}` : ""}`);
  lines.push(`  chain: ${f.chain.join(" -> ")}`);
  if (baseline) lines.push(`  tests before: ${formatCounts(baseline)}`);
  if (f.patched && f.official) {
    const err = f.official.firstError ? `  (first error: ${f.official.firstError})` : "";
    lines.push(`  official fix ${f.patched}: ${formatCounts(f.official)}${err}`);
  }
  if (f.status === "RECOMMEND_OFFICIAL" && f.overridesSnippet)
    lines.push("  add to package.json:", ...f.overridesSnippet.split("\n").map((l) => `    ${l}`));
  if (f.dropin) {
    lines.push(
      `  drop-in examples/${f.dropin.cap}/dropin: ${f.dropin.tests ? formatCounts(f.dropin.tests) : "not run"}`,
    );
    const p = f.dropin.swapProof;
    if (p)
      lines.push(
        `  swap proof: ${p.ok ? "ok" : "FAILED"}, ${p.copies.length} installed copy, expected tree sha256 ${short(p.expectedTreeSha256)}...`,
        ...p.copies.map((c) => `    ${c.at} tree sha256 ${short(c.treeSha256)}...`),
      );
    if (f.dropin.tribunal) lines.push(...tribunalLines(f.dropin.tribunal));
    else lines.push("  Tribunal: no committed round has a row for this package");
  }
  if (f.reason) lines.push(`  ${f.reason}`);
  if (f.caveat) lines.push(`  caveat: ${f.caveat}`);
  if (f.status === "SWAPPED") lines.push(`  ${REPLACED_LINE}`);
  return lines;
}

export function formatLedger(l: Ledger): string {
  const out = [
    `HAUNT LEDGER  ${l.target}${l.ref ? ` @ ${l.ref}` : ""}`,
    `  date ${l.date}  node ${l.node}`,
    `  baseline npm test: ${l.baseline ? formatCounts(l.baseline) : "not run"}${l.baseline?.firstError ? `  (first error: ${l.baseline.firstError})` : ""}`,
    `  scope: ${l.scope}`,
    "",
  ];
  if (l.findings.length === 0) out.push("no vulnerable production dependency found", "");
  for (const f of l.findings) out.push(...findingLines(f, l.baseline), "");
  for (const n of l.notes) out.push(`note: ${n}`);
  out.push(`credits spent: ${l.credits}`, `exit ${l.exitCode}`);
  return out.join("\n");
}
