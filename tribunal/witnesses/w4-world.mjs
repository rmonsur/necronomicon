// W4 The World: committed snapshots of real-world inputs, run through legacy and subject.
// PASS when there are 0 divergences outside the pre-registered superseded region.
import { join } from "node:path";
import { ROOT, readJson, sh, subjectPackageDir } from "../lib/common.mjs";
import { DRIVERS, REGIONS } from "../lib/drivers.mjs";

function evaluate(pkgDir, driver, inputs) {
  // Each subject runs in its own process so a polluted or hung legacy cannot affect the other.
  const script = `
    const pkg = require(${JSON.stringify(pkgDir)});
    const drive = ${DRIVERS[driver].toString()};
    const inputs = JSON.parse(require("fs").readFileSync(0, "utf8"));
    const out = inputs.map((input) => {
      try { return { ok: drive(pkg, input) }; } catch (e) { return { threw: e && e.constructor ? e.constructor.name : typeof e }; }
    });
    process.stdout.write(JSON.stringify(out));`;
  const r = sh(process.execPath, ["-e", script], {
    input: JSON.stringify(inputs),
    timeoutMs: 600_000,
  });
  if (r.code !== 0) throw new Error(`driver ${driver} failed: ${r.stderr.slice(-800)}`);
  return JSON.parse(r.stdout);
}

export function w4(target, subject) {
  const cfg = target.w4;
  if (!cfg) return { observed: "N/A", detail: { reason: target.na?.W4 ?? "no corpus" } };
  const corpus = readJson(join(ROOT, cfg.corpus));
  const inputs = corpus.inputs.map((x) => x.input);
  const inRegion = REGIONS[cfg.region] ?? (() => false);
  const legacy = evaluate(subjectPackageDir(target, "legacy"), cfg.driver, inputs);
  const other = evaluate(subjectPackageDir(target, subject), cfg.driver, inputs);
  const divergences = [];
  const superseded = [];
  inputs.forEach((input, i) => {
    if (JSON.stringify(legacy[i]) === JSON.stringify(other[i])) return;
    const entry = {
      input,
      source: corpus.inputs[i].source,
      legacy: legacy[i],
      [subject]: other[i],
    };
    (inRegion(input) ? superseded : divergences).push(entry);
  });
  return {
    observed: divergences.length === 0 ? "PASS" : "RED",
    detail: {
      corpus: cfg.corpus,
      n: inputs.length,
      inSupersededRegion: inputs.filter(inRegion).length,
      divergences: divergences.length,
      divergentInputs: divergences.slice(0, 50),
      supersededDifferences: superseded.length,
      supersededExamples: superseded.slice(0, 10),
    },
  };
}

export const _test = { sh };
