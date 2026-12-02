// Shared helpers for witness runners. Plain Node, no LLM, no Kiro credits.
// Network: only git fetches of pinned SHAs and npm installs of pinned versions.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// TRIBUNAL_ROOT lets the reusable action (tribunal/action.yml) judge another repository.
export const ROOT = resolve(
  process.env.TRIBUNAL_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), "../.."),
);
export const WORK = resolve(process.env.TRIBUNAL_WORK ?? join(ROOT, "tribunal/.work"));

export function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

export function sha256File(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

export function loadTarget(id) {
  const targets = readJson(join(ROOT, "tribunal/targets.json"));
  const target = targets.targets.find((t) => t.id === id);
  if (!target) throw new Error(`unknown target ${id}`);
  return target;
}

/** Run a command with an argument array (never a shell string). */
export function sh(cmd, args, { cwd, timeoutMs = 600_000, env, input } = {}) {
  const started = Date.now();
  const r = spawnSync(cmd, args, {
    cwd,
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, ...env },
    ...(input !== undefined ? { input } : {}),
  });
  return {
    code: r.status ?? (r.signal ? 124 : 1),
    signal: r.signal ?? null,
    stdout: r.stdout ?? "",
    stderr: r.stderr ?? "",
    ms: Date.now() - started,
  };
}

export function must(result, what) {
  if (result.code !== 0) {
    throw new Error(
      `${what} failed (exit ${result.code}): ${result.stderr.slice(-2000) || result.stdout.slice(-2000)}`,
    );
  }
  return result;
}

export function freshDir(...parts) {
  const dir = join(WORK, ...parts);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** Shallow checkout of an exact commit. The tag is recorded for humans; the SHA is what runs. */
export function checkout(repo, sha, dir) {
  mkdirSync(dir, { recursive: true });
  must(sh("git", ["init", "-q"], { cwd: dir }), "git init");
  must(sh("git", ["remote", "add", "origin", repo], { cwd: dir }), "git remote");
  must(
    sh("git", ["fetch", "-q", "--depth", "1", "origin", sha], { cwd: dir, timeoutMs: 300_000 }),
    `git fetch ${sha}`,
  );
  must(sh("git", ["checkout", "-q", "FETCH_HEAD"], { cwd: dir }), "git checkout");
  const head = must(sh("git", ["rev-parse", "HEAD"], { cwd: dir }), "rev-parse").stdout.trim();
  if (head !== sha) throw new Error(`checked out ${head}, expected ${sha}`);
  return dir;
}

/** Fetch a single file at a commit without a full checkout. */
export function fileAt(repo, sha, file, dir) {
  if (!existsSync(join(dir, ".git"))) checkout(repo, sha, dir);
  return readFileSync(join(dir, file), "utf8");
}

export function npmInstall(dir, extraArgs = []) {
  return must(
    sh(
      "npm",
      ["install", "--no-audit", "--no-fund", "--ignore-scripts", "--loglevel=error", ...extraArgs],
      {
        cwd: dir,
        timeoutMs: 900_000,
      },
    ),
    `npm install in ${dir}`,
  );
}

/** Parse a mocha `--reporter json` document into a map fullTitle -> "pass" | "fail" | "pending". */
export function parseMochaJson(text) {
  const start = text.indexOf("{");
  const doc = JSON.parse(text.slice(start));
  // `tests` lists every test in run order; duplicate titles are numbered so none is lost.
  const pendingTitles = new Set((doc.pending ?? []).map((t) => t.fullTitle));
  const ordered = doc.tests ?? [];
  const results = new Map();
  const seen = new Map();
  const outcome = (t) => {
    if (Object.keys(t.err ?? {}).length > 0) return "fail";
    if (pendingTitles.has(t.fullTitle) && t.duration === undefined) return "pending";
    return "pass";
  };
  for (const t of ordered) {
    const n = (seen.get(t.fullTitle) ?? 0) + 1;
    seen.set(t.fullTitle, n);
    results.set(`${t.fullTitle}#${n}`, outcome(t));
  }
  // Failures outside any test (hooks) are not in `tests`; keep them visible.
  for (const t of doc.failures ?? []) {
    if (!ordered.some((x) => x.fullTitle === t.fullTitle))
      results.set(`${t.fullTitle}#hook`, "fail");
  }
  return { stats: doc.stats, results };
}

/**
 * Parse tape TAP output into a map "<file> > <test name>#<n>" -> "pass" | "fail".
 * A test (a "# name" header) fails if any of its assertions fails.
 */
export function parseTap(text, file = "") {
  const results = new Map();
  const seen = new Map();
  let current;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const header = /^# (.*)$/.exec(line);
    // Skip TAP summary and timing comments (tape: "# tests 3", node-tap: "# time=6ms").
    if (header && !/^(tests|pass|fail|ok|time=|todo|skip)\b/.test(header[1].trim())) {
      const name = `${file ? `${file} > ` : ""}${header[1].trim()}`;
      const n = (seen.get(name) ?? 0) + 1;
      seen.set(name, n);
      current = `${name}#${n}`;
      results.set(current, "pass");
      continue;
    }
    const m = /^(not ok|ok) \d+/.exec(line);
    if (m && current && m[1] === "not ok") results.set(current, "fail");
  }
  return { stats: count(results), results };
}

export function count(results) {
  const out = { pass: 0, fail: 0, pending: 0, total: results.size };
  for (const v of results.values())
    out[v === "pending" ? "pending" : v === "pass" ? "pass" : "fail"]++;
  return out;
}

/** Tests whose outcome differs between two result maps (missing counts as "missing"). */
export function diffResults(a, b, label = "rewrite") {
  const names = [...new Set([...a.keys(), ...b.keys()])].sort();
  return names
    .filter((n) => (a.get(n) ?? "missing") !== (b.get(n) ?? "missing"))
    .map((n) => ({ test: n, legacy: a.get(n) ?? "missing", [label]: b.get(n) ?? "missing" }));
}

/** Absolute path of the rewrite's drop-in package (built by scripts/build-dropins.mjs). */
export function dropinDir(target) {
  const dir = join(ROOT, "examples", target.example, "dropin");
  if (!existsSync(join(dir, "package.json"))) {
    must(
      sh(process.execPath, [join(ROOT, "scripts/build-dropins.mjs"), target.example]),
      "build-dropins",
    );
  }
  return dir;
}

/**
 * Subject under test. Witness development uses `legacy` and `control` (an upstream fixed
 * release) only; `rewrite` is allowed once the round's pre-registration is committed.
 */
export function subjectPackageDir(target, subject) {
  if (subject === "rewrite") return dropinDir(target);
  const version = subject === "control" ? target.control.version : target.legacy.version;
  const dir = join(WORK, "packages", `${target.legacy.name}@${version}`);
  if (!existsSync(join(dir, "package.json"))) {
    const tmp = freshDir("packages", `.tmp-${target.legacy.name}-${version}`);
    const packed = must(
      sh("npm", ["pack", "--silent", `${target.legacy.name}@${version}`], { cwd: tmp }),
      "npm pack",
    );
    const tgz = packed.stdout.trim().split("\n").pop();
    mkdirSync(dir, { recursive: true });
    must(sh("tar", ["xzf", join(tmp, tgz), "-C", dir, "--strip-components", "1"]), "tar");
    // Packages with runtime dependencies (nth-check needs boolbase) get them installed at the
    // versions their own package.json allows, as `npm install <pkg>` would.
    if (Object.keys(readJson(join(dir, "package.json")).dependencies ?? {}).length > 0) {
      npmInstall(dir, ["--omit=dev", "--no-package-lock"]);
    }
  }
  return dir;
}
