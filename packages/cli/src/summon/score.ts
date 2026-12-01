/** Pure scoring and ranking for SUMMON (spec 09, R9.3, R9.5, R9.10). */

export interface Candidate {
  name: string;
  version: string;
  weeklyDownloads: number;
  publishedAt: string;
  yearsStale: number;
  advisories: string[];
  pure: boolean;
  impurity: string[];
  score: number;
  source: "pool" | "explicit";
  unscoredReason?: string;
}

export const FORMULA = "score = weeklyDownloads × yearsStale × hasOsv × pure";

const MS_PER_YEAR = 365.25 * 24 * 3600 * 1000;

/** Years between a version's publish date and the snapshot date, rounded to 2 decimals. */
export function yearsBetween(publishedAt: string, snapshotAt: string): number {
  const ms = Date.parse(snapshotAt) - Date.parse(publishedAt);
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.round((ms / MS_PER_YEAR) * 100) / 100;
}

export function scoreCandidate(c: Omit<Candidate, "score">): number {
  const hasOsv = c.advisories.length > 0 ? 1 : 0;
  const pure = c.pure ? 1 : 0;
  return Math.round(c.weeklyDownloads * c.yearsStale * hasOsv * pure);
}

/** Highest score first; ties by name then version so the order never depends on fetch order. */
export function compareCandidates(a: Candidate, b: Candidate): number {
  if (b.score !== a.score) return b.score - a.score;
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  return a.version < b.version ? -1 : a.version > b.version ? 1 : 0;
}

export function rankSlate(candidates: readonly Candidate[], limit: number): Candidate[] {
  return [...candidates].sort(compareCandidates).slice(0, Math.max(0, limit));
}

/** Pick the version with the most weekly downloads among the affected ones. */
export function pickVersion(
  affected: readonly string[],
  downloads: Readonly<Record<string, number>>,
): { version: string; weeklyDownloads: number } | undefined {
  let best: { version: string; weeklyDownloads: number } | undefined;
  for (const version of [...affected].sort()) {
    const n = downloads[version] ?? 0;
    if (!best || n > best.weeklyDownloads) best = { version, weeklyDownloads: n };
  }
  return best;
}
