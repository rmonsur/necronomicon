#!/usr/bin/env node
// Census plan and pre-registration check. Zero AI.
//   node tribunal/census/plan.mjs --hash     print the SHA-256 map to paste into preregister.json
//   node tribunal/census/plan.mjs --check    exit 1 unless the committed hashes still match, rows 1 to 3
//                                            are M1 to M3 and every pair is well formed
//   node tribunal/census/plan.mjs            print the GitHub matrix JSON: {"include":[{"pair":"M1"},...]}
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { sha256Of, EXCLUSION_REASONS } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, "../..");

// Everything that can change a number: the scripts and the recorded data they read.
export const HASHED = [
  "tribunal/census/lib.mjs",
  "tribunal/census/fetch-advisories.mjs",
  "tribunal/census/filter.mjs",
  "tribunal/census/dependents.mjs",
  "tribunal/census/probe.mjs",
  "tribunal/census/run-pair.mjs",
  "tribunal/census/generate.mjs",
  "tribunal/census/plan.mjs",
  "tribunal/census/data/advisories.json",
  "tribunal/census/data/candidates.json",
  "tribunal/census/data/dependents.json",
  "tribunal/census/data/selection-log.json",
];

export function hashes() {
  return Object.fromEntries(HASHED.map((f) => [f, sha256Of(join(ROOT, f))]));
}

export function validate(pre, actual) {
  const problems = [];
  for (const [f, h] of Object.entries(pre.scripts ?? {})) {
    if (actual[f] !== h) problems.push(`hash mismatch: ${f}`);
  }
  for (const f of HASHED) if (!(f in (pre.scripts ?? {}))) problems.push(`unhashed: ${f}`);
  const ids = pre.pairs.map((p) => p.id);
  if (new Set(ids).size !== ids.length) problems.push("duplicate pair ids");
  if (ids.slice(0, 3).join(",") !== "M1,M2,M3") problems.push("rows 1 to 3 must be M1, M2, M3");
  for (const p of pre.pairs) {
    if (!/^[A-Za-z0-9-]{1,16}$/.test(p.id)) problems.push(`bad id ${p.id}`);
    if (!["official-fix-breaks", "official-fix-passes"].includes(p.expected))
      problems.push(`${p.id}: bad expected`);
    if (!/^[0-9a-f]{40}$/.test(p.dependent?.sha ?? ""))
      problems.push(`${p.id}: dependent sha must be a 40-hex commit`);
    if (!p.dependent?.tag) problems.push(`${p.id}: dependent tag missing`);
    if (!Array.isArray(p.test?.argv) || p.test.argv.length === 0)
      problems.push(`${p.id}: test argv missing`);
    if (!p.rationale) problems.push(`${p.id}: rationale missing`);
  }
  void EXCLUSION_REASONS;
  return problems;
}

const mode = process.argv[2];
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const pre = JSON.parse(readFileSync(join(here, "preregister.json"), "utf8"));
  if (mode === "--hash") console.log(JSON.stringify(hashes(), null, 2));
  else if (mode === "--check") {
    const problems = validate(pre, hashes());
    for (const p of problems) console.error(p);
    if (problems.length) process.exit(1);
    console.log(
      `pre-registration ok: ${pre.pairs.length} pairs, ${Object.keys(pre.scripts).length} hashes match`,
    );
  } else console.log(JSON.stringify({ include: pre.pairs.map((p) => ({ pair: p.id })) }));
}
