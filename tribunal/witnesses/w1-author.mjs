// W1 The Author: the package's own test suite at the pinned legacy tag.
// PASS when the per-test pass/fail sets of legacy and subject are identical (quirks included).
import { count, diffResults, subjectPackageDir } from "../lib/common.mjs";
import { runSuite } from "../lib/suite.mjs";

export function w1(target, subject) {
  const cfg = target.w1;
  if (!cfg)
    return { observed: "N/A", detail: { reason: target.na?.W1 ?? "no upstream suite configured" } };
  const legacy = runSuite(cfg, subjectPackageDir(target, "legacy"), `${target.id}-w1-legacy`);
  const other = runSuite(cfg, subjectPackageDir(target, subject), `${target.id}-w1-${subject}`);
  const diff = diffResults(legacy.results, other.results, subject);
  return {
    observed: diff.length === 0 ? "PASS" : "RED",
    detail: {
      suite: `${cfg.repo}@${cfg.tag} (${cfg.sha.slice(0, 12)})`,
      legacy: count(legacy.results),
      [subject]: count(other.results),
      diff,
    },
  };
}
