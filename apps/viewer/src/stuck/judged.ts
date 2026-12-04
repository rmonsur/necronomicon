import type { StuckRow } from "./types";

/** A Tribunal W3 result that the generated census row cannot carry. */
export interface JudgedOverlay {
  /** Dependent tests green on the rewrite, as W3 counted them. */
  pass: number;
  /** Dependent tests W3 counted. Can differ from the census count (d3-hcg: 24 tests, 79 assertions). */
  of: number;
  round: number;
  /** Plain note shown on the row: the unit W3 counted and the rewrite's overall verdict. */
  note: string;
}

/**
 * Rewrites judged after the census ran, keyed by package@legacy. public/stuck-list.json is
 * generated census output and is never edited, so these live here and in
 * docs/evidence-register.md (R21). Source: tribunal-log rounds/round-5/matrix.json, run
 * 47328703087, d3-color W3 PASS (d3-hcg 0.0.7, 24 of 24, poison broke 24 of 24).
 */
export const JUDGED_OVERLAY: Readonly<Record<string, JudgedOverlay>> = {
  "d3-color@1.4.1": {
    pass: 24,
    of: 24,
    round: 5,
    note: "The rewrite passes every one of d3-hcg's 24 tests (the census counts their 79 assertions). It is not VERIFIED yet: in round 5 it failed 1 of d3-color's own 166 tests (hex and formatHex should be one function) and 6 DefinitelyTyped type checks, so its overall verdict is RED.",
  },
};

/** A row's Necronomicon result: from the census row, else from the overlay, else none. */
export function necroResult(
  row: StuckRow,
): { pass: number; of: number; round: number; note?: string } | null {
  if (row.necronomicon) return { ...row.necronomicon, of: row.dependent.tests };
  return JUDGED_OVERLAY[`${row.package}@${row.legacy}`] ?? null;
}

/** Only the pairs where a Necronomicon rewrite was judged on the same dependent's tests. */
export function judgedRows(rows: readonly StuckRow[]): StuckRow[] {
  return rows.filter((row) => necroResult(row) !== null);
}
