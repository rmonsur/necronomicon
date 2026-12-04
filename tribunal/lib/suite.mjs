// Run an upstream test suite at a pinned commit against a chosen subject package.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { WORK, checkout, freshDir, must, parseMochaJson, parseTap, sh } from "./common.mjs";

/** Install pinned test tooling once into an isolated tools dir and return its node_modules/.bin. */
export function tools(specs) {
  const key = specs.join("+").replace(/[^\w.@+-]/g, "_");
  const dir = join(WORK, "tools", key);
  if (!existsSync(join(dir, "node_modules"))) {
    freshDir("tools", key);
    writeFileSync(join(dir, "package.json"), '{"name":"tribunal-tools","private":true}\n');
    must(
      sh(
        "npm",
        ["install", "--no-audit", "--no-fund", "--ignore-scripts", "--loglevel=error", ...specs],
        {
          cwd: dir,
          timeoutMs: 600_000,
        },
      ),
      `install tools ${specs.join(" ")}`,
    );
  }
  return dir;
}

/**
 * suite = { repo, sha, entry: ["index.js"], tools: ["mocha@10.8.2"], deps?: ["tape@4.13.3"],
 *           run: { kind: "mocha", files: ["test.js"] } | { kind: "tape", files: ["test/*.js"] } }
 */
export function runSuite(suite, subjectDir, label, { only, perTestTimeoutMs = 60_000 } = {}) {
  const dir = freshDir("suites", `${label}`);
  checkout(suite.repo, suite.sha, dir);
  // Point every entry file at the subject package. The tests keep requiring "./" or "../".
  for (const entry of suite.entry) {
    // An entry under a build directory the checkout does not commit (d3-color's dist/).
    mkdirSync(dirname(join(dir, entry)), { recursive: true });
    writeFileSync(join(dir, entry), `module.exports = require(${JSON.stringify(subjectDir)});\n`);
  }
  if (suite.deps?.length) {
    must(
      sh(
        "npm",
        [
          "install",
          "--no-save",
          "--no-package-lock",
          "--no-audit",
          "--no-fund",
          "--ignore-scripts",
          "--loglevel=error",
          ...suite.deps,
        ],
        {
          cwd: dir,
          timeoutMs: 600_000,
        },
      ),
      "install suite deps",
    );
  }
  if (suite.run.kind === "mocha") {
    const bin = join(tools(suite.tools), "node_modules/.bin/mocha");
    if (only) {
      // One process per test, so a test that hangs (a ReDoS on legacy) cannot hide the others.
      const results = new Map();
      for (const title of only) {
        const r = sh(bin, ["--reporter", "json", "--fgrep", title, ...suite.run.files], {
          cwd: dir,
          timeoutMs: perTestTimeoutMs,
        });
        if (r.code === 124 || r.signal) {
          results.set(`${title}#1`, "fail");
          results.set(`${title}#timeout`, "fail");
          continue;
        }
        if (!r.stdout.includes("{")) {
          results.set(`${title}#1`, "fail");
          continue;
        }
        for (const [k, v] of parseMochaJson(r.stdout).results) results.set(k, v);
      }
      return { stats: undefined, results, exitCode: 0 };
    }
    const r = sh(bin, ["--reporter", "json", ...suite.run.files], { cwd: dir, timeoutMs: 600_000 });
    if (!r.stdout.includes("{"))
      throw new Error(`mocha produced no JSON: ${r.stderr.slice(-1500)}`);
    return { ...parseMochaJson(r.stdout), exitCode: r.code };
  }
  if (suite.run.kind === "tape") {
    const results = new Map();
    const files = expandFiles(dir, suite.run.files);
    for (const file of files) {
      const r = sh(process.execPath, [file], { cwd: dir, timeoutMs: 120_000 });
      const parsed = parseTap(r.stdout, file);
      if (
        parsed.results.size === 0 ||
        (r.code !== 0 && ![...parsed.results.values()].includes("fail"))
      ) {
        results.set(`${file} > (file exit ${r.code})#1`, r.code === 0 ? "pass" : "fail");
      }
      for (const [k, v] of parsed.results) results.set(k, v);
    }
    return { stats: undefined, results, exitCode: 0 };
  }
  throw new Error(`unknown suite kind ${suite.run.kind}`);
}

function expandFiles(dir, patterns) {
  const out = [];
  for (const p of patterns) {
    const m = /^(.*)\/\*\.js$/.exec(p);
    if (!m) {
      out.push(p);
      continue;
    }
    for (const f of readdirSync(join(dir, m[1]))
      .filter((x) => x.endsWith(".js"))
      .sort())
      out.push(`${m[1]}/${f}`);
  }
  return out;
}
