#!/usr/bin/env node
// Stuck-intake (R15.14), called by .github/workflows/stuck-intake.yml. No AI.
// The issue form body arrives only through the ISSUE_BODY environment variable and is parsed
// as data. Each value is validated, then passed to the census runner as an argv array
// (spawnSync, no shell). Nothing from the issue reaches a shell string.
//
// Census runner (Lane B, may not exist yet):
//   node tribunal/census/run-pair.mjs --package P --legacy V --fix F --dependent owner/repo@tag --json
// Stdout: one JSON line { total, passed, failed, firstError, verdict, legacyPass }. The runner's
// verdict ("STUCK", "USE OFFICIAL FIX" or "EXCLUDED") decides the comment; counts only describe it.
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const RUNNER = "tribunal/census/run-pair.mjs";
const NAME = /^[a-z0-9@/._-]+$/;
// Same pattern tribunal/census/run-pair.mjs accepts: a bare npm name, optionally @scope/name.
const PACKAGE = /^(@[a-z0-9._-]+\/)?[a-z0-9._-]+$/;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9a-z.-]+)?$/;
const GHSA = /^ghsa(-[2-9cfghjmpqrvwx]{4}){3}$/;
// Same shape run-pair.mjs accepts. Case is kept: git tags and repo names can contain capitals.
const DEPENDENT = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+@[A-Za-z0-9._/-]+$/;

/** Reads the `### Label` sections an issue form renders. Returns { label: value }. */
export function parseForm(body) {
  const out = Object.create(null);
  const parts = String(body ?? "")
    .split(/^### +/m)
    .slice(1);
  for (const part of parts) {
    const nl = part.indexOf("\n");
    const label = (nl < 0 ? part : part.slice(0, nl)).trim().toLowerCase();
    const value = (nl < 0 ? "" : part.slice(nl + 1)).trim();
    // The first section wins: a "### package" line typed inside a later free-text answer
    // must not replace the real field.
    if (Object.hasOwn(out, label)) continue;
    out[label] = value === "_No response_" ? "" : value;
  }
  return out;
}

/** Validates the form. Returns { ok, errors, pair }. Values except the dependent are lower-cased. */
export function validate(form) {
  const get = (k) => (form[k] ?? "").trim().toLowerCase();
  const raw = (k) => (form[k] ?? "").trim();
  const pair = {
    package: get("package"),
    legacy: get("vulnerable (legacy) version"),
    advisory: get("advisory"),
    fix: get("official fixed version"),
    dependent: raw("dependent repository"),
  };
  const errors = [];
  const bad = (field, why) => errors.push(`${field}: ${why}`);
  if (pair.package.length === 0 || pair.package.length > 214 || !NAME.test(pair.package)) {
    bad("package", "must match ^[a-z0-9@/._-]+$ (max 214 characters)");
  } else if (pair.package.includes("..") || pair.package.startsWith("-")) {
    bad("package", "not a valid npm name");
  } else if (!PACKAGE.test(pair.package)) {
    bad("package", "the bare npm name only, such as nth-check (the version goes in its own field)");
  }
  if (!SEMVER.test(pair.legacy)) bad("version", "must be an exact semver such as 1.0.2");
  if (!SEMVER.test(pair.fix)) bad("fixed version", "must be an exact semver such as 2.0.1");
  if (!GHSA.test(pair.advisory)) bad("advisory", "must be a GHSA id such as ghsa-rp65-9cf3-cjxr");
  if (
    pair.dependent.length === 0 ||
    pair.dependent.length > 214 ||
    !DEPENDENT.test(pair.dependent) ||
    pair.dependent.includes("..")
  ) {
    bad("dependent", "must be owner/repo@tag, such as fb55/css-select@v2.1.0");
  }
  return { ok: errors.length === 0, errors, pair };
}

/** Builds the issue comment from a census result. */
export function comment(pair, r) {
  const passed = Number(r.passed ?? 0);
  // Denominator: the tests that pass on legacy. A suite that fails to load on the fix reports
  // fewer tests, and those missing tests count as broken.
  const total = Number(r.legacyPass ?? r.total);
  const failed = Math.max(Number(r.failed ?? 0), total - passed);
  const head = `\`${pair.package}\` ${pair.legacy} to ${pair.fix}, under ${pair.dependent} (${pair.advisory})`;
  if (!Number.isFinite(total) || total <= 0) {
    return `${head}\n\nCensus returned no dependent tests, so no verdict.`;
  }
  const verdict = r.verdict ?? (failed === 0 ? "USE OFFICIAL FIX" : "STUCK");
  if (verdict === "EXCLUDED") {
    return (
      `${head}\n\nNo verdict: the census excluded this pair. Its rules exclude a pair when the ` +
      "dependent's tests are red, flaky or over 3 minutes on the vulnerable version, or when " +
      "the run cannot prove the dependent loaded the swapped copy. See R15.5."
    );
  }
  if (verdict === "USE OFFICIAL FIX" && failed === 0) {
    return `${head}\n\nOfficial fix works, use overrides (${passed} of ${total} tests pass)`;
  }
  const first = String(r.firstError ?? r.error ?? "").slice(0, 600);
  return (
    `${head}\n\nSTUCK: official fix breaks ${failed} of ${total} dependent tests` +
    (first ? `\n\nFirst error:\n\n\`\`\`text\n${first.replace(/```/g, "'''")}\n\`\`\`` : "") +
    "\n\nA maintainer can comment `/kiro` to start the resurrection flow."
  );
}

export function intake(env = process.env, { runner = RUNNER, spawn = spawnSync } = {}) {
  const v = validate(parseForm(env.ISSUE_BODY));
  if (!v.ok) {
    return {
      body: `Intake rejected, no census run:\n\n${v.errors.map((e) => `- ${e}`).join("\n")}`,
      code: 0,
    };
  }
  if (!existsSync(runner)) {
    return {
      body: `${v.pair.package}@${v.pair.legacy}: census runner not available (${runner} is not in this checkout). Nothing was run.`,
      code: 0,
    };
  }
  const { pair } = v;
  const args = [runner, "--package", pair.package, "--legacy", pair.legacy, "--fix", pair.fix];
  args.push("--dependent", pair.dependent, "--json");
  const r = spawn("node", args, { encoding: "utf8", timeout: 20 * 60_000, maxBuffer: 8_000_000 });
  let parsed;
  try {
    parsed = JSON.parse(String(r.stdout).trim().split("\n").pop());
  } catch {
    return {
      body: `${pair.package}@${pair.legacy}: the census runner exited ${r.status} without JSON output. Nothing to report.`,
      code: 1,
    };
  }
  return { body: comment(pair, parsed), code: 0 };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = process.env.COMMENT_FILE || "stuck-intake-comment.md";
  const { body, code } = intake();
  writeFileSync(out, body + "\n");
  process.exit(code);
}
