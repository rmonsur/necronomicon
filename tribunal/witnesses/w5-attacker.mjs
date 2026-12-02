// W5 The Attacker: published proof-of-concept code run verbatim in a child process, plus the
// third-party `recheck` ReDoS analyzer on regexes the package generates.
// PASS when every PoC exploits legacy (pollution observed, or wall time over its limit) and
// does not exploit the subject (no pollution, under the safe limit), and recheck reports
// legacy "vulnerable" and the subject "safe".
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { freshDir, sh, subjectPackageDir } from "../lib/common.mjs";
import { tools } from "../lib/suite.mjs";

const HARD_TIMEOUT_MS = 10_000;

function runPoc(poc, pkgDir, label) {
  const dir = freshDir("w5", label);
  // Harness variables use a __tribunal prefix so the verbatim PoC can declare any name.
  const script = [
    `const ${poc.binding} = require(${JSON.stringify(pkgDir)});`,
    "const __tribunalStart = process.hrtime.bigint();",
    `${poc.code};`,
    "const __tribunalMs = Number(process.hrtime.bigint() - __tribunalStart) / 1e6;",
    `const __tribunalPolluted = ${poc.pollutionCheck ?? "false"};`,
    "process.stdout.write(JSON.stringify({ ms: __tribunalMs, polluted: __tribunalPolluted }));",
  ].join("\n");
  writeFileSync(join(dir, "poc.cjs"), script);
  const r = sh(process.execPath, ["poc.cjs"], { cwd: dir, timeoutMs: HARD_TIMEOUT_MS });
  if (r.code === 124 || r.signal) return { ms: HARD_TIMEOUT_MS, timedOut: true, polluted: false };
  try {
    // A verbatim PoC may print its own lines first; the harness record is written last.
    const at = r.stdout.lastIndexOf('{"ms":');
    return { ...JSON.parse(at >= 0 ? r.stdout.slice(at) : r.stdout), timedOut: false };
  } catch {
    return {
      error: (r.stderr || r.stdout).slice(-400),
      timedOut: false,
      polluted: false,
      ms: r.ms,
    };
  }
}

function exploited(poc, result) {
  if (poc.kind === "pollution") return result.polluted === true;
  return result.timedOut || result.ms > poc.exploitMs;
}

function safe(poc, result) {
  if (result.error) return false;
  if (poc.kind === "pollution") return result.polluted === false;
  return !result.timedOut && result.ms < poc.safeMs;
}

function recheckSource(entry, pkgDir, label) {
  const dir = freshDir("w5", `${label}-recheck`);
  const recheckDir = tools(["recheck@4.4.5"]);
  const script = [
    `const { check } = require(${JSON.stringify(join(recheckDir, "node_modules/recheck"))});`,
    `const ${entry.binding} = require(${JSON.stringify(pkgDir)});`,
    `const re = ${entry.build};`,
    "check(re.source, re.flags).then((r) => process.stdout.write(JSON.stringify({ status: r.status, complexity: r.complexity && r.complexity.type, source: re.source })));",
  ].join("\n");
  writeFileSync(join(dir, "recheck.cjs"), script);
  const r = sh(process.execPath, ["recheck.cjs"], { cwd: dir, timeoutMs: 120_000 });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return { status: "error", error: (r.stderr || r.stdout).slice(-400) };
  }
}

export function w5(target, subject) {
  const cfg = target.w5;
  if (!cfg) return { observed: "N/A", detail: { reason: target.na?.W5 ?? "no published PoC" } };
  const legacyDir = subjectPackageDir(target, "legacy");
  const otherDir = subjectPackageDir(target, subject);
  const pocs = (cfg.pocs ?? []).map((poc, i) => {
    const legacy = runPoc(poc, legacyDir, `${target.id}-${i}-legacy`);
    const other = runPoc(poc, otherDir, `${target.id}-${i}-${subject}`);
    return {
      advisory: poc.advisory,
      source: poc.source,
      kind: poc.kind,
      legacy,
      [subject]: other,
      legacyExploited: exploited(poc, legacy),
      subjectSafe: safe(poc, other),
    };
  });
  const rechecks = (cfg.recheck ?? []).map((entry, i) => {
    const legacy = recheckSource(entry, legacyDir, `${target.id}-${i}-legacy`);
    const other = recheckSource(entry, otherDir, `${target.id}-${i}-${subject}`);
    return { input: entry.build, legacy, [subject]: other };
  });
  const ok =
    pocs.every((p) => p.legacyExploited && p.subjectSafe) &&
    rechecks.every((r) => r.legacy.status === "vulnerable" && r[subject].status === "safe");
  return { observed: ok ? "PASS" : "RED", detail: { pocs, recheck: rechecks } };
}
