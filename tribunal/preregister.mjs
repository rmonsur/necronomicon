#!/usr/bin/env node
// Fills the frozen-state section of a round's pre-registration (R10.1): SHA-256 of every judge
// file and of every rewrite, plus the git commit that last touched each rewrite.
// The expectations are written by a human before this runs and are not changed by it.
//   node tribunal/preregister.mjs --round 1          fill hashes into preregister.json
//   node tribunal/preregister.mjs --round 1 --check  exit 1 if any frozen file changed since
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

const round = Number(arg("round", "1"));
const file = join(ROOT, `tribunal/rounds/round-${round}/preregister.json`);
const pre = readJson(file);
const targets = readJson(join(ROOT, "tribunal/targets.json")).targets.filter(
  (t) =>
    pre.expectations[t.id] && t.example && existsSync(join(ROOT, "examples", t.example, "modern")),
);
const now = frozen(targets);

if (process.argv.includes("--check")) {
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
  writeJson(file, { ...pre, frozen: now });
  console.log(
    `wrote frozen state for round ${round}: ${Object.keys(now.judges).length} judge files, ${targets.length} rewrites`,
  );
}
