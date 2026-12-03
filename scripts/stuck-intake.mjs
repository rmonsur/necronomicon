#!/usr/bin/env node
// Stuck-intake (R15.14), called by .github/workflows/stuck-intake.yml. No AI.
// The issue form body arrives only through the ISSUE_BODY environment variable and is parsed
// as data. Each value is validated, then passed to the census runner as an argv array
// (spawnSync, no shell). Nothing from the issue reaches a shell string.
//
// Census runner (Lane B, may not exist yet):
//   node tribunal/census/run-pair.mjs --package P --legacy V --fix F [--dependent D] --json
// Expected stdout JSON: { total, passed, failed, firstError? } (also accepts broken, error).
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const RUNNER = "tribunal/census/run-pair.mjs";
const NAME = /^[a-z0-9@/._-]+$/;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9a-z.-]+)?$/;
const GHSA = /^ghsa(-[2-9cfghjmpqrvwx]{4}){3}$/;

/** Reads the `### Label` sections an issue form renders. Returns { label: value }. */
export function parseForm(body) {
  const out = {};
  const parts = String(body ?? "")
    .split(/^### +/m)
    .slice(1);
  for (const part of parts) {
    const nl = part.indexOf("\n");
    const label = (nl < 0 ? part : part.slice(0, nl)).trim().toLowerCase();
    const value = (nl < 0 ? "" : part.slice(nl + 1)).trim();
    out[label] = value === "_No response_" ? "" : value;
  }
  return out;
}

/** Validates the form. Returns { ok, errors, pair }. Values are lower-cased first. */
export function validate(form) {
  const get = (k) => (form[k] ?? "").trim().toLowerCase();
  const pair = {
    package: get("package"),
    legacy: get("vulnerable (legacy) version"),
    advisory: get("advisory"),
    fix: get("official fixed version"),
    dependent: get("dependent package (optional)"),
  };
  const errors = [];
  const bad = (field, why) => errors.push(`${field}: ${why}`);
  if (pair.package.length === 0 || pair.package.length > 214 || !NAME.test(pair.package)) {
    bad("package", "must match ^[a-z0-9@/._-]+$ (max 214 characters)");
  } else if (pair.package.includes("..") || pair.package.startsWith("-")) {
    bad("package", "not a valid npm name");
  }
  if (!SEMVER.test(pair.legacy)) bad("version", "must be an exact semver such as 1.0.2");
  if (!SEMVER.test(pair.fix)) bad("fixed version", "must be an exact semver such as 2.0.1");
  if (!GHSA.test(pair.advisory)) bad("advisory", "must be a GHSA id such as ghsa-rp65-9cf3-cjxr");
  if (pair.dependent !== "") {
    if (
      pair.dependent.length > 214 ||
      !NAME.test(pair.dependent) ||
      pair.dependent.includes("..")
    ) {
      bad("dependent", "must match ^[a-z0-9@/._-]+$");
    }
  }
  return { ok: errors.length === 0, errors, pair };
}

/** Builds the issue comment from a census result. */
export function comment(pair, r) {
  const total = Number(r.total);
  const failed = Number(r.failed ?? r.broken ?? 0);
  const passed = Number(r.passed ?? total - failed);
  const head = `\`${pair.package}\` ${pair.legacy} to ${pair.fix} (${pair.advisory})`;
  if (!Number.isFinite(total) || total <= 0) {
    return `${head}\n\nCensus returned no dependent tests, so no verdict.`;
  }
  if (failed === 0) {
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
  if (pair.dependent) args.push("--dependent", pair.dependent);
  args.push("--json");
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
