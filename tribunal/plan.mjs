#!/usr/bin/env node
// Prints the GitHub Actions job matrix for a round: one entry per (target, witness) that the
// pre-registration expects to run. N/A and REFUSED cells are recorded without a job.
//   node tribunal/plan.mjs <round>            {"include":[...]}
//   node tribunal/plan.mjs <round> --pending  "true" while a blind target has no rewrite yet
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, readJson } from "./lib/common.mjs";

const round = Number(process.argv[2] ?? "1");
const pre = readJson(join(ROOT, `tribunal/rounds/round-${round}/preregister.json`));
const targets = readJson(join(ROOT, "tribunal/targets.json")).targets;
const pending = (pre.blind?.targets ?? []).filter((id) => {
  const t = targets.find((x) => x.id === id);
  return !t?.example || !existsSync(join(ROOT, "examples", t.example, "modern"));
});

if (process.argv.includes("--pending")) {
  process.stdout.write(pending.length > 0 ? "true" : "false");
} else {
  const include = [];
  for (const [target, cells] of Object.entries(pre.expectations)) {
    for (const [witness, expected] of Object.entries(cells)) {
      if (witness === "W7") continue;
      if (/^(N\/A|REFUSED)/.test(expected)) continue;
      include.push({ target, witness });
    }
  }
  process.stdout.write(JSON.stringify({ include }));
}
