// W0 Self-check (no veto): Necronomicon's own 2,000-trial fast-check differential harness.
// Shown in the matrix for transparency. It can never certify a package and never vetoes one.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "../lib/common.mjs";

export async function w0(target, subject) {
  if (subject !== "rewrite")
    return { observed: "N/A", detail: { reason: "W0 judges the rewrite only" } };
  const { transmuteCapability } = await import(
    pathToFileURL(join(ROOT, "packages/core/dist/node.js")).href
  );
  const out = await transmuteCapability(ROOT, target.example, {});
  if (!out.ok) return { observed: "ERROR", detail: { error: out.error } };
  const v = out.value.verdict;
  if (v.verdict === "VERIFIED_EQUIVALENT") {
    return {
      observed: "PASS",
      detail: { trials: v.facts.trials, seed: v.facts.seed, superseded: v.facts.superseded },
    };
  }
  if (v.verdict === "REFUSED") return { observed: "REFUSED", detail: { impurity: v.impurity } };
  return { observed: "RED", detail: { verdict: v.verdict, differential: v.differential ?? null } };
}
