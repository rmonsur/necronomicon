#!/usr/bin/env node
// Aggregates a round's cells and pre-registration into matrix.json (spec 10, R10.4, R10.6).
// Usage: node tribunal/build-matrix.mjs <round> <cellsDir> <out> [--notary <json>]
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT, readJson, sh, sha256File, writeJson } from "./lib/common.mjs";

const WITNESSES = ["W0", "W1", "W2", "W3", "W4", "W5", "W6", "W7"];
const EXTERNAL = new Set(["W1", "W2", "W3", "W4", "W5", "W6"]);

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function summarize(cell) {
  const d = cell.detail ?? {};
  switch (cell.witness) {
    case "W0":
      return d.trials ? `${d.trials} self-authored trials` : (d.reason ?? d.verdict ?? "");
    case "W1":
      return d.legacy
        ? `${d.rewrite?.pass ?? "?"}/${d.rewrite?.total ?? "?"} pass on rewrite, ${d.legacy.pass}/${d.legacy.total} on legacy, ${d.diff?.length ?? 0} differences`
        : (d.reason ?? d.error ?? "");
    case "W2":
      return d.healerTests !== undefined
        ? `${d.healerTests} healer tests, ${d.failOnLegacy} fail on legacy, ${d.passOnRewrite ?? "?"} pass on rewrite`
        : (d.reason ?? d.error ?? "");
    case "W3":
      return d.dependents
        ? `${d.judged} dependent(s) judged, ${d.discarded} discarded, ${d.regressions} regressions` +
            (d.swapUnproven !== undefined
              ? `, swap ${
                  d.swapUnproven === 0
                    ? "proven (location + poison control)"
                    : `unproven: ${d.dependents
                        .filter((x) => x.swapFailures)
                        .map((x) => `${x.dependent} (${x.swapFailures.join("; ")})`)
                        .join(", ")}`
                }`
              : "")
        : (d.reason ?? d.error ?? "");
    case "W4":
      return d.n !== undefined
        ? `${d.n} real inputs, ${d.divergences} divergences, ${d.supersededDifferences} differences inside the superseded region`
        : (d.reason ?? d.error ?? "");
    case "W5":
      return d.pocs
        ? `${d.pocs.length} PoC(s), ${d.recheck.length} recheck analyses`
        : (d.reason ?? d.error ?? "");
    case "W6":
      return d.rewrite
        ? `${d.rewrite.errors} type errors against the rewrite`
        : (d.reason ?? d.error ?? "");
    default:
      return "";
  }
}

/** Commits of the blind rewrites relative to the pre-registration (see preregister.mjs). */
function blindStatus() {
  const r = sh(
    process.execPath,
    [join(ROOT, "tribunal/preregister.mjs"), "--round", String(round), "--blind-status"],
    {
      cwd: ROOT,
    },
  );
  try {
    return JSON.parse(r.stdout);
  } catch {
    return { problems: [r.stderr.trim() || "blind status unavailable"] };
  }
}

const round = Number(process.argv[2]);
const cellsDir = process.argv[3];
const out = process.argv[4];
const notary = arg("notary") ? JSON.parse(readFileSync(arg("notary"), "utf8")) : null;
const pre = readJson(join(ROOT, `tribunal/rounds/round-${round}/preregister.json`));
const cells = new Map();
for (const file of readdirSync(cellsDir).filter((f) => f.endsWith(".json"))) {
  const cell = readJson(join(cellsDir, file));
  cells.set(`${cell.target}:${cell.witness}`, cell);
}

const rows = Object.entries(pre.expectations).map(([target, expectations]) => {
  const row = { target, cells: {} };
  for (const w of WITNESSES) {
    const expected = expectations[w] ?? "N/A: not pre-registered";
    const cell = cells.get(`${target}:${w}`);
    let observed;
    if (w === "W7") observed = notary?.matrix?.logIndex !== undefined ? "PASS" : "PENDING";
    else if (/^(N\/A|REFUSED)/.test(expected)) observed = expected.split(":")[0];
    else observed = cell?.observed ?? "MISSING";
    const predicted = expected.split(":")[0];
    row.cells[w] = {
      expected,
      observed,
      predictionHeld: predicted === observed,
      summary: cell
        ? summarize(cell)
        : w === "W7"
          ? "signed with Sigstore, logged in Rekor"
          : expected.split(":").slice(1).join(":").trim(),
      runUrl: cell?.runUrl ?? null,
      detail: cell?.detail ?? null,
    };
  }
  const applicable = Object.entries(row.cells).filter(
    ([w, c]) => EXTERNAL.has(w) && !["N/A", "REFUSED"].includes(c.observed),
  );
  const refused = Object.values(row.cells).some((c) => c.observed === "REFUSED");
  const red = applicable.filter(([, c]) => c.observed !== "PASS").map(([w]) => w);
  row.verdict = refused
    ? "REFUSED"
    : applicable.length === 0
      ? "NO EXTERNAL WITNESS"
      : red.length === 0
        ? row.cells.W7.observed === "PASS"
          ? "VERIFIED"
          : "VERIFIED (unsigned)"
        : `RED (${red.join(", ")})`;
  return row;
});

writeJson(out, {
  round,
  rule: "VERIFIED only when every applicable external witness (W1-W6) observed PASS and the matrix is notarized (W7). W0 is self-authored and has no veto. predictionHeld compares each cell with its pre-registered expectation.",
  preregister: {
    file: `tribunal/rounds/round-${round}/preregister.json`,
    // Rounds 1-2 read a field that was never written, so their matrices show null here.
    sha256: sha256File(join(ROOT, `tribunal/rounds/round-${round}/preregister.json`)),
    createdAt: pre.createdAt,
    ...(pre.blind ? { blind: { ...pre.blind, ...blindStatus() } } : {}),
  },
  counting:
    "Each row has 8 cells (W0-W7). The prediction count is the W0-W6 cells of every row (N/A and REFUSED included, because they are predicted too). W7 is the notary and is reported separately from the Rekor entries.",
  notary,
  generatedAt: new Date().toISOString(),
  rows,
});
console.log(rows.map((r) => `${r.target}: ${r.verdict}`).join("\n"));
