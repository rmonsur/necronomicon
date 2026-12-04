#!/usr/bin/env node
// Census dependent selection (R15.5): run ONLY the legacy baseline of one dependent and record
// either "ok" with the test count, or one exclusion reason from the closed list. This never runs
// an official fix, so it produces no result for any pre-registered prediction.
//   node tribunal/census/probe.mjs <package> <legacy> <owner/repo> <tag> <commit-sha> [test-command...]
// The outcome is appended to data/selection-log.json (idempotent per package/legacy/repo/tag).
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkout, freshDir, readJson, sh } from "../lib/common.mjs";
import { parseAuto, EXCLUSION_REASONS } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const LOG = join(here, "data/selection-log.json");
const [pkg, legacy, repo, tag, sha, ...testArgv] = process.argv.slice(2);
if (!sha) {
  console.error("usage: probe.mjs <package> <legacy> <owner/repo> <tag> <sha> [test-command...]");
  process.exit(2);
}

const BROWSER = /\b(karma|playwright|cypress|puppeteer|webdriver|wdio|selenium|testcafe)\b/i;
const NEEDS_BUILD =
  /(command not found|does not yet support your current environment|MODULE_NOT_FOUND|ENOENT|Cannot find module|gyp ERR|tsc: not found|node-gyp|not found: )/i;

function decide() {
  const dir = freshDir("census-probe", `${repo.replace("/", "__")}-${tag}`);
  checkout(`https://github.com/${repo}.git`, sha, dir);
  const manifest = readJson(join(dir, "package.json"));
  const script = manifest.scripts?.test ?? "";
  const base = { package: pkg, legacy, repo, tag, sha, testScript: script || null };
  if (!script && testArgv.length === 0)
    return { ...base, reason: "not-headless", detail: "no test script" };
  if (BROWSER.test(script))
    return { ...base, reason: "not-headless", detail: "test script names a browser runner" };
  const pj = join(dir, "package.json");
  const m = JSON.parse(readFileSync(pj, "utf8"));
  for (const f of ["dependencies", "devDependencies", "optionalDependencies"])
    if (m[f]?.[pkg] !== undefined) m[f][pkg] = legacy;
  m.overrides = { ...m.overrides, [pkg]: `$${pkg}` };
  writeFileSync(pj, JSON.stringify(m, null, 2));
  rmSync(join(dir, "package-lock.json"), { force: true });
  const inst = sh(
    "npm",
    [
      "install",
      "--no-audit",
      "--no-fund",
      "--ignore-scripts",
      "--loglevel=error",
      "--legacy-peer-deps",
    ],
    { cwd: dir, timeoutMs: 600_000 },
  );
  if (inst.code !== 0)
    return {
      ...base,
      reason: "missing-build-tool",
      detail: `install failed: ${inst.stderr.slice(-200)}`,
    };
  const [cmd, ...args] = testArgv.length ? testArgv : ["npm", "test", "--silent"];
  const runs = [0, 1].map(() => {
    const r = sh(cmd, args, {
      cwd: dir,
      timeoutMs: 180_000,
      env: { CI: "true", FORCE_COLOR: "0" },
    });
    return { r, ...parseAuto(`${r.stdout}\n${r.stderr}`) };
  });
  const [a, b] = runs;
  if (a.r.signal || b.r.signal || a.r.ms > 180_000)
    return { ...base, reason: "over-3-min", detail: `${a.r.ms} ms` };
  const text = `${a.r.stdout}\n${a.r.stderr}`;
  if (a.pass === 0 && a.fail === 0)
    return {
      ...base,
      reason: NEEDS_BUILD.test(text) ? "missing-build-tool" : "not-headless",
      detail: `no parsable result, exit ${a.r.code}: ${text.slice(-200).replace(/\s+/g, " ")}`,
    };
  if (a.pass !== b.pass || a.fail !== b.fail)
    return {
      ...base,
      reason: "flaky",
      detail: `run 1 ${a.pass}/${a.fail}, run 2 ${b.pass}/${b.fail}`,
    };
  if (a.fail > 0 || a.r.code !== 0)
    return {
      ...base,
      reason: "baseline-red",
      detail: `${a.pass} pass, ${a.fail} fail, exit ${a.r.code}`,
    };
  return {
    ...base,
    reason: null,
    tests: a.pass,
    parser: a.parser,
    ms: a.r.ms,
    testArgv: testArgv.length ? testArgv : ["npm", "test", "--silent"],
  };
}

const entry = decide();
if (entry.reason !== null && !EXCLUSION_REASONS.includes(entry.reason))
  throw new Error("reason outside the closed list");
const log = existsSync(LOG) ? JSON.parse(readFileSync(LOG, "utf8")) : { entries: [] };
log.entries = log.entries.filter(
  (e) => !(e.package === pkg && e.legacy === legacy && e.repo === repo && e.tag === tag),
);
log.entries.push(entry);
log.entries.sort((x, y) => `${x.package}${x.repo}`.localeCompare(`${y.package}${y.repo}`));
writeFileSync(LOG, `${JSON.stringify(log, null, 2)}\n`);
console.log(
  entry.reason
    ? `EXCLUDED ${repo}@${tag}: ${entry.reason} (${entry.detail})`
    : `OK ${repo}@${tag}: ${entry.tests} tests, ${entry.ms} ms`,
);
