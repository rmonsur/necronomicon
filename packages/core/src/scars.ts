import type { Requirement, Scar } from "./model.js";
import { sha256Hex } from "./sha256.js";

export interface CommitSubject {
  hash: string;
  subject: string;
}

const CVE = /CVE-\d{4}-\d{4,}/i;
const SCAR_WORDS = /\b(revert|security|regression|incident)\b/i;

function classify(subject: string): Scar["kind"] {
  if (CVE.test(subject)) return "cve";
  if (/revert/i.test(subject)) return "revert";
  return "incident";
}

/** Ids come from the CVE or a hash of the subject, never the clock (R3.11). */
export function scarId(subject: string): string {
  const cve = CVE.exec(subject);
  return cve ? cve[0].toUpperCase() : `SCAR-${sha256Hex(subject).slice(0, 8)}`;
}

/** Mine scars from commit subjects and merge seeds, deduplicating by id (R3.6, R3.7). */
export function mineScars(subjects: readonly CommitSubject[], seeds: readonly Scar[]): Scar[] {
  const byId = new Map<string, Scar>();
  for (const { hash, subject } of subjects) {
    if (!CVE.test(subject) && !SCAR_WORDS.test(subject)) continue;
    const id = scarId(subject);
    if (!byId.has(id)) {
      byId.set(id, {
        id,
        title: subject,
        kind: classify(subject),
        source: `git:${hash}`,
        requirementIds: [],
      });
    }
  }
  for (const seed of seeds) byId.set(seed.id, { ...byId.get(seed.id), ...seed });
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** One locked requirement per scar that carries a regression vector (R3.8). */
export function scarsToRequirements(scars: readonly Scar[]): {
  scars: Scar[];
  requirements: Requirement[];
} {
  const requirements: Requirement[] = [];
  const updated = scars.map((scar) => {
    if (scar.regressionVector === undefined || scar.regressionVector === null) return scar;
    const id = `R-${scar.id}`;
    requirements.push({
      id,
      text: `WHEN the regression vector for ${scar.id} is applied THE SYSTEM SHALL NOT reproduce: ${scar.title}`,
      status: "bound",
      locked: true,
      scarId: scar.id,
      anchors: [],
      history: [],
    });
    return { ...scar, requirementIds: [...new Set([...scar.requirementIds, id])].sort() };
  });
  return { scars: updated, requirements };
}
