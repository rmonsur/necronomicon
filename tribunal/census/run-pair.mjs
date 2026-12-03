#!/usr/bin/env node
// Census runner: one (dependent, advisory) pair per run. Zero AI, no Kiro credits.
//   node tribunal/census/run-pair.mjs --pair M1 [--out result.json] [--source local]
//   node tribunal/census/run-pair.mjs --package P --legacy V --fix V --dependent owner/repo@tag --json
//       [--test "cmd args"] [--sha <40-hex>]   ad hoc pair (stuck-intake); prints one JSON line:
//       {"total":N,"passed":N,"failed":N,"firstError":"..."|null}  (the official-fix run)
// Steps, as in W3 (tribunal/witnesses/w3-strangers.mjs) with subject = the official fix:
//   1 check out the dependent at its pinned commit (the release tag is recorded for humans)
//   2 install its dependencies, pin the package to the legacy version, run the suite: baseline
//   3 pin the package to the official fix, run the suite again
//   4 location check: every installed copy of the package has exactly the pinned version
// Helpers `checkout`, `must`, `sh`, `freshDir`, `readJson` come from tribunal/lib/common.mjs (read-only).
import { existsSync, lstatSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { checkout, freshDir, must, readJson, sh, writeJson } from "../lib/common.mjs";
import {
  firstError,
  parseMochaSummary,
  parseTapSummary,
  parseJestSummary,
  parseAuto,
  classify,
  pickAttempt,
  rerunCommand,
} from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const MAX_ATTEMPTS = 3;
const TEST_LIMIT_MS = 180_000; // R15.5: a suite over 3 minutes is excluded as over-3-min

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

/** Same pin as W3: exact spec in the dependent's manifest, plus an override that follows it. */
function pin(dir, pkg, spec) {
  const file = join(dir, "package.json");
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  let direct = false;
  for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
    if (manifest[field]?.[pkg] !== undefined) {
      manifest[field][pkg] = spec;
      direct = true;
    }
  }
  if (!direct) manifest.devDependencies = { ...manifest.devDependencies, [pkg]: spec };
  manifest.overrides = { ...manifest.overrides, [pkg]: `$${pkg}` };
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
  rmSync(join(dir, "package-lock.json"), { force: true });
  rmSync(join(dir, "node_modules"), { recursive: true, force: true });
}

/** Every installed copy of `pkg` under node_modules (nested included): [{ at, version }]. */
export function installedCopies(dir, pkg) {
  const copies = [];
  const visit = (nm) => {
    if (!existsSync(nm)) return;
    for (const name of readdirSync(nm)) {
      if (name.startsWith(".")) continue;
      const entries = name.startsWith("@")
        ? readdirSync(join(nm, name)).map((n) => `${name}/${n}`)
        : [name];
      for (const entry of entries) {
        const at = join(nm, entry);
        if (entry === pkg) {
          try {
            copies.push({
              at: relative(dir, at),
              version: readJson(join(at, "package.json")).version,
            });
          } catch {
            copies.push({ at: relative(dir, at), version: null });
          }
        }
        if (!lstatSync(at).isSymbolicLink()) visit(join(at, "node_modules"));
      }
    }
  };
  visit(join(dir, "node_modules"));
  return copies;
}

function install(dir) {
  return must(
    sh(
      "npm",
      [
        "install",
        "--no-audit",
        "--no-fund",
        "--ignore-scripts",
        "--loglevel=error",
        "--legacy-peer-deps",
      ],
      {
        cwd: dir,
        timeoutMs: 900_000,
      },
    ),
    `npm install in ${dir}`,
  );
}

function runOnce(dir, pair) {
  const [cmd, ...args] = pair.test.argv;
  const r = sh(cmd, args, {
    cwd: dir,
    timeoutMs: TEST_LIMIT_MS,
    env: { CI: "true", FORCE_COLOR: "0" },
  });
  const text = `${r.stdout}\n${r.stderr}`;
  const parse =
    pair.test.parser === "auto"
      ? parseAuto
      : { mocha: parseMochaSummary, tap: parseTapSummary, jest: parseJestSummary }[
          pair.test.parser
        ];
  return {
    ...parse(text),
    exit: r.code,
    timedOut: r.signal !== null,
    ms: r.ms,
    firstError: firstError(text),
    tail: text.slice(-1500),
  };
}

/**
 * Retry policy (same for the baseline and the official fix, fixed before any pair is run):
 * up to 3 runs, stopping at the first green run. The phase reports the first green run, or if
 * none is green the run with the fewest failures. Every attempt's counts are published.
 * A deterministic break (M1) fails all three attempts; a one-off flake is visible in `attempts`.
 */
function runSuite(dir, pair) {
  const attempts = [];
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const run = runOnce(dir, pair);
    attempts.push(run);
    if (run.timedOut || (run.fail === 0 && run.pass > 0 && run.exit === 0)) break;
  }
  return pickAttempt(attempts);
}

function strip(s) {
  const rest = { ...s };
  delete rest.tail;
  return rest;
}

export async function runPair(pair, source) {
  const dir = freshDir("census", pair.id);
  checkout(`https://github.com/${pair.dependent.repo}.git`, pair.dependent.sha, dir);
  const out = { id: pair.id, source, ranAt: new Date().toISOString(), node: process.version };
  const phases = {};
  for (const [label, version] of [
    ["baseline", pair.legacy],
    ["official", pair.officialFix],
  ]) {
    // Each phase starts from the pristine checkout manifest.
    if (label === "official") sh("git", ["checkout", "-q", "--", "package.json"], { cwd: dir });
    pin(dir, pair.package, version);
    install(dir);
    const copies = installedCopies(dir, pair.package);
    const swapProven = copies.length > 0 && copies.every((c) => c.version === version);
    const suite = runSuite(dir, pair);
    phases[label] = { version, copies, swapProven, ...strip(suite) };
    out[`${label}Tail`] = suite.tail;
    if (label === "baseline" && (suite.fail > 0 || suite.pass === 0 || suite.timedOut)) break;
  }
  Object.assign(out, classify(pair, phases));
  out.rerun = rerunCommand(pair);
  return out;
}

const SAFE = {
  package: /^(@[a-z0-9._-]+\/)?[a-z0-9._-]+$/,
  version: /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/,
  dependent: /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+@[A-Za-z0-9._/-]+$/,
  sha: /^[0-9a-f]{40}$/,
};

function resolveSha(repo, tag) {
  const r = sh(
    "git",
    ["ls-remote", `https://github.com/${repo}.git`, `refs/tags/${tag}^{}`, `refs/tags/${tag}`],
    {
      timeoutMs: 60_000,
    },
  );
  const lines = r.stdout.trim().split("\n").filter(Boolean);
  const peeled = lines.find((l) => l.endsWith("^{}")) ?? lines[0];
  const sha = peeled?.split(/\s+/)[0];
  if (!SAFE.sha.test(sha ?? "")) throw new Error(`cannot resolve tag ${tag} of ${repo}`);
  return sha;
}

/** Ad hoc pair from flags. Every value is validated; none is interpolated into a shell. */
function adhocPair() {
  const pkg = arg("package");
  const legacy = arg("legacy");
  const fix = arg("fix");
  const dep = arg("dependent");
  if (
    !SAFE.package.test(pkg ?? "") ||
    !SAFE.version.test(legacy ?? "") ||
    !SAFE.version.test(fix ?? "") ||
    !SAFE.dependent.test(dep ?? "")
  )
    throw new Error(
      "usage: --package P --legacy X.Y.Z --fix X.Y.Z --dependent owner/repo@tag [--test cmd] --json",
    );
  const at = dep.lastIndexOf("@");
  const repo = dep.slice(0, at);
  const tag = dep.slice(at + 1);
  const sha = arg("sha") ?? resolveSha(repo, tag);
  if (!SAFE.sha.test(sha)) throw new Error("bad --sha");
  const test = arg("test");
  const argv = test ? test.split(/\s+/).filter(Boolean) : ["npm", "test", "--silent"];
  return {
    id: "ADHOC",
    package: pkg,
    legacy,
    officialFix: fix,
    expected: "official-fix-passes",
    dependent: { name: repo.split("/")[1], repo, tag, sha },
    test: { argv, parser: "auto" },
  };
}

async function main() {
  if (process.argv.includes("--json") || arg("package") !== undefined) {
    const pair = adhocPair();
    const result = await runPair(pair, arg("source", "intake"));
    const failed = result.officialFail ?? null;
    const passed = result.officialPass ?? null;
    console.log(
      JSON.stringify({
        total: passed === null ? null : passed + (failed ?? 0),
        passed,
        failed,
        firstError: result.firstError ?? null,
        verdict: result.verdict,
        legacyPass: result.legacyPass ?? null,
      }),
    );
    return;
  }
  const id = arg("pair");
  const pre = readJson(arg("preregister", join(here, "preregister.json")));
  const pair = pre.pairs.find((p) => p.id === id);
  if (!pair) throw new Error(`unknown pair ${id}`);
  const result = await runPair(pair, arg("source", "local"));
  const dest = arg("out", join(here, "results", `${id}.json`));
  writeJson(dest, result);
  console.log(
    `${id} ${pair.package} ${pair.legacy} -> ${pair.officialFix} under ${pair.dependent.name} ${pair.dependent.tag}: ` +
      `legacy ${result.legacyPass ?? "?"} pass, official ${result.officialPass ?? "?"} pass / ${result.officialFail ?? "?"} fail, ` +
      `verdict ${result.verdict}, predicted ${pair.expected}, held=${result.predictionHeld}`,
  );
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) await main();
