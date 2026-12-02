#!/usr/bin/env node
// Fills the frozen-state section of a round's pre-registration (R10.1): SHA-256 of every judge
// file and of every rewrite, plus the git commit that last touched each rewrite.
// The expectations are written by a human before this runs and are not changed by it.
//   node tribunal/preregister.mjs --round 1          fill hashes into preregister.json
//   node tribunal/preregister.mjs --round 1 --check  exit 1 if any frozen file changed since
//   node tribunal/preregister.mjs --round 3 --blind-status  JSON: blind rewrites pending/found
// Blind targets (listed in "blind.targets") have no rewrite yet; they are not frozen here and
// are checked against git history instead (checkBlind).
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT, readJson, sh, sha256File, writeJson } from "./lib/common.mjs";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

function judgeFiles() {
  const files = [
    "tribunal/targets.json",
    "tribunal/run.mjs",
    "tribunal/build-matrix.mjs",
    "tribunal/plan.mjs",
    "scripts/build-dropins.mjs",
  ];
  for (const dir of ["tribunal/lib", "tribunal/witnesses", "tribunal/corpora"]) {
    for (const f of walk(join(ROOT, dir))) files.push(relative(ROOT, f));
  }
  return [...new Set(files)].sort();
}

function frozen(targets) {
  const judges = Object.fromEntries(judgeFiles().map((f) => [f, sha256File(join(ROOT, f))]));
  const rewrites = {};
  for (const t of targets) {
    const modern = `examples/${t.example}/modern`;
    const files = walk(join(ROOT, modern)).map((f) => relative(ROOT, f));
    rewrites[t.id] = {
      commit: sh("git", ["log", "-1", "--format=%H", "--", modern], { cwd: ROOT }).stdout.trim(),
      files: Object.fromEntries(files.map((f) => [f, sha256File(join(ROOT, f))])),
    };
  }
  return { judges, rewrites };
}

/**
 * Blind targets (round 3 onward): their rewrite did not exist when the pre-registration was
 * committed. Each must still be absent at that commit, and the first commit that adds it must
 * descend from that commit. Returns a list of problems and the rewrite commits found.
 */
function checkBlind(pre, relFile, allTargets) {
  const problems = [];
  const rewrites = {};
  const blind = pre.blind?.targets ?? [];
  if (blind.length === 0) return { problems, rewrites, pending: [] };
  const added = sh("git", ["log", "--diff-filter=A", "--format=%H", "-1", "--", relFile], {
    cwd: ROOT,
  }).stdout.trim();
  if (!added) return { problems: [`${relFile} is not committed`], rewrites, pending: blind };
  const pending = [];
  for (const id of blind) {
    const t = allTargets.find((x) => x.id === id);
    if (!t?.example) {
      problems.push(`${id}: blind target without an example directory name`);
      continue;
    }
    const modern = `examples/${t.example}/modern`;
    const atPre = sh("git", ["ls-tree", "-r", "--name-only", added, "--", modern], { cwd: ROOT });
    if (atPre.stdout.trim() !== "") problems.push(`${id}: ${modern} already existed at ${added}`);
    const history = sh("git", ["log", "--reverse", "--format=%H %cI", "--", modern], { cwd: ROOT })
      .stdout.trim()
      .split("\n")
      .filter(Boolean);
    if (history.length === 0) {
      pending.push(id);
      continue;
    }
    const [first, firstAt] = history[0].split(" ");
    const ancestor = sh("git", ["merge-base", "--is-ancestor", added, first], { cwd: ROOT });
    if (ancestor.code !== 0 || first === added)
      problems.push(`${id}: first rewrite commit ${first} does not come after ${added}`);
    rewrites[id] = {
      preregisteredIn: added,
      firstRewriteCommit: first,
      firstRewriteCommittedAt: firstAt,
      lastRewriteCommit: history.at(-1).split(" ")[0],
    };
  }
  return { problems, rewrites, pending };
}

const round = Number(arg("round", "1"));
const relFile = `tribunal/rounds/round-${round}/preregister.json`;
const file = join(ROOT, relFile);
const pre = readJson(file);
const allTargets = readJson(join(ROOT, "tribunal/targets.json")).targets;
const blindIds = new Set(pre.blind?.targets ?? []);
const targets = allTargets.filter(
  (t) =>
    pre.expectations[t.id] &&
    t.example &&
    !blindIds.has(t.id) &&
    existsSync(join(ROOT, "examples", t.example, "modern")),
);
const now = frozen(targets);

if (process.argv.includes("--blind-status")) {
  // Prints {"pending":[...],"rewrites":{...},"problems":[...]}; exit 1 on a problem.
  const status = checkBlind(pre, relFile, allTargets);
  process.stdout.write(JSON.stringify(status));
  process.exit(status.problems.length > 0 ? 1 : 0);
}

if (process.argv.includes("--check")) {
  const blind = checkBlind(pre, relFile, allTargets);
  if (blind.problems.length > 0) {
    console.error(`blind targets of round ${round}:\n  ${blind.problems.join("\n  ")}`);
    process.exit(1);
  }
  const changed = [];
  for (const [f, h] of Object.entries(pre.frozen?.judges ?? {}))
    if (now.judges[f] !== h) changed.push(f);
  for (const [id, r] of Object.entries(pre.frozen?.rewrites ?? {})) {
    for (const [f, h] of Object.entries(r.files))
      if (now.rewrites[id]?.files[f] !== h) changed.push(f);
  }
  if (changed.length > 0) {
    console.error(
      `frozen files changed since pre-registration of round ${round}:\n  ${changed.join("\n  ")}`,
    );
    process.exit(1);
  }
  console.log(
    `round ${round}: ${Object.keys(pre.frozen.judges).length} judge files and ${Object.keys(pre.frozen.rewrites).length} rewrites unchanged`,
  );
} else {
  for (const id of blindIds) {
    const t = allTargets.find((x) => x.id === id);
    if (t?.example && existsSync(join(ROOT, "examples", t.example, "modern"))) {
      console.error(`${id} is blind but examples/${t.example}/modern already exists`);
      process.exit(1);
    }
  }
  writeJson(file, { ...pre, frozen: now });
  console.log(
    `wrote frozen state for round ${round}: ${Object.keys(now.judges).length} judge files, ${targets.length} rewrites`,
  );
}
