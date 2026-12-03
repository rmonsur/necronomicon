#!/usr/bin/env node
// Protected-paths check (tribunal firewall, enforced on GitHub). Fails when a change breaks
// one of three rules:
//   1. A single commit touches both a rewrite (examples/*/modern/**) and a judge
//      (tribunal/**, .github/**, scripts/build-dropins.mjs). Firewall rule 1.
//   2. A file that already exists under tribunal/rounds/round-N/ is modified, renamed or
//      deleted. Past rounds are immutable (firewall rule 3); adding files is allowed.
//   3. A bot author (for example kiro-agent[bot]) touches a judge or a W0 harness.
//
//   node .github/scripts/protected-paths.mjs <base-sha> <head-sha> [--bot]
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const REWRITE = /^examples\/[^/]+\/modern\//;
const JUDGE = /^(tribunal\/|\.github\/|scripts\/build-dropins\.mjs$)/;
const ROUND_FILE = /^tribunal\/rounds\/round-\d+\//;
const BOT_FORBIDDEN =
  /^(tribunal\/|\.github\/|scripts\/build-dropins\.mjs$|\.kiro\/necronomicon\/conformance\/)/;

/**
 * Pure rule check.
 * commits: [{ sha, files: [{ status: "A"|"M"|"D"|"R..."|..., path, from? }] }]
 * Returns a list of human-readable violations (empty when the change is allowed).
 */
export function violations(commits, { bot = false } = {}) {
  const out = [];
  for (const c of commits) {
    const paths = c.files.flatMap((f) => (f.from ? [f.from, f.path] : [f.path]));
    const rewrite = paths.filter((p) => REWRITE.test(p));
    const judge = paths.filter((p) => JUDGE.test(p));
    if (rewrite.length > 0 && judge.length > 0) {
      out.push(
        `${c.sha.slice(0, 7)}: touches a rewrite (${rewrite[0]}) and a judge (${judge[0]}) in one commit (firewall rule 1)`,
      );
    }
    for (const f of c.files) {
      const target = f.from ?? f.path;
      if (ROUND_FILE.test(target) && !f.status.startsWith("A")) {
        out.push(
          `${c.sha.slice(0, 7)}: ${f.status} ${target}: files of a past round are never edited (firewall rule 3)`,
        );
      }
    }
    if (bot) {
      for (const p of paths.filter((x) => BOT_FORBIDDEN.test(x))) {
        out.push(
          `${c.sha.slice(0, 7)}: bot author changed ${p}; agents never touch judges or W0 harnesses`,
        );
      }
    }
  }
  return out;
}

function git(args) {
  const r = spawnSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

/** Commits in base..head with their changed files, read from git. */
export function commitsBetween(base, head) {
  return git(["rev-list", "--reverse", "--no-merges", `${base}..${head}`])
    .split("\n")
    .filter(Boolean)
    .map((sha) => ({
      sha,
      files: git(["diff-tree", "--no-commit-id", "-r", "-M", "--name-status", sha])
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [status, a, b] = line.split("\t");
          return b ? { status, from: a, path: b } : { status, path: a };
        }),
    }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [base, head] = process.argv.slice(2);
  if (!base || !head) {
    console.error("usage: protected-paths.mjs <base-sha> <head-sha> [--bot]");
    process.exit(1);
  }
  const commits = commitsBetween(base, head);
  const found = violations(commits, { bot: process.argv.includes("--bot") });
  console.log(`checked ${commits.length} commit(s) in ${base.slice(0, 7)}..${head.slice(0, 7)}`);
  if (found.length > 0) {
    console.error(found.map((v) => `::error::${v}`).join("\n"));
    process.exit(1);
  }
  console.log("protected paths: ok");
}
