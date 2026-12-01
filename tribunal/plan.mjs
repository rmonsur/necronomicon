#!/usr/bin/env node
// Prints the GitHub Actions job matrix for a round: one entry per (target, witness) that the
// pre-registration expects to run. N/A and REFUSED cells are recorded without a job.
import { join } from "node:path";
import { ROOT, readJson } from "./lib/common.mjs";

const round = Number(process.argv[2] ?? "1");
const pre = readJson(join(ROOT, `tribunal/rounds/round-${round}/preregister.json`));
const include = [];
for (const [target, cells] of Object.entries(pre.expectations)) {
  for (const [witness, expected] of Object.entries(cells)) {
    if (witness === "W7") continue;
    if (/^(N\/A|REFUSED)/.test(expected)) continue;
    include.push({ target, witness });
  }
}
process.stdout.write(JSON.stringify({ include }));
