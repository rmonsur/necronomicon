#!/usr/bin/env node
// W7 helper for the verdict job.
//   node tribunal/notarize.mjs notary <preregister.sigstore.json> <out notary.json>
//   node tribunal/notarize.mjs stamp <matrix.unsigned.json> <matrix.sigstore.json> <out matrix.json>
import { readFileSync, writeFileSync } from "node:fs";
import { rekorEntry, rekorSearchUrl } from "./lib/rekor.mjs";

const [mode, a, b, c] = process.argv.slice(2);
const read = (f) => JSON.parse(readFileSync(f, "utf8"));

if (mode === "notary") {
  const entry = rekorEntry(read(a));
  const runUrl = process.env.GITHUB_RUN_ID
    ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : null;
  writeFileSync(
    b,
    JSON.stringify({ runUrl, preregister: { ...entry, url: rekorSearchUrl(entry.logIndex) } }),
  );
  console.log(`pre-registration Rekor logIndex ${entry.logIndex}`);
} else if (mode === "stamp") {
  const matrix = read(a);
  const entry = rekorEntry(read(b));
  matrix.notary = {
    ...matrix.notary,
    matrix: { ...entry, url: rekorSearchUrl(entry.logIndex), signs: "matrix.unsigned.json" },
  };
  for (const row of matrix.rows) {
    const w7 = row.cells.W7;
    if (!w7) continue;
    w7.observed = entry.logIndex !== null ? "PASS" : "PENDING";
    w7.predictionHeld = w7.expected.split(":")[0] === w7.observed;
    if (row.verdict === "VERIFIED (unsigned)" && w7.observed === "PASS") row.verdict = "VERIFIED";
  }
  writeFileSync(c, `${JSON.stringify(matrix, null, 2)}\n`);
  console.log(`matrix Rekor logIndex ${entry.logIndex}`);
} else {
  console.error("usage: notarize.mjs notary <bundle> <out> | stamp <unsigned> <bundle> <out>");
  process.exit(1);
}
