#!/usr/bin/env node
// Protected-paths check (tribunal firewall, enforced on GitHub). The workflow runs this file
// from the base branch (pull_request_target) and passes the pull request's head only as a
// commit SHA, so a pull request cannot change the rules it is judged by.
//
// A change fails when:
//   1. One commit touches both a rewrite (examples/*/modern/**) and a judge (tribunal/**,
//      .github/**, scripts/build-dropins.mjs). Firewall rule 1.
//   2. A file that already exists under tribunal/rounds/round-N/ is modified, renamed or
//      deleted. Past rounds are immutable (firewall rule 3); adding files is allowed.
//   3. A bot change touches a judge, CI or a W0 harness. A commit is a bot commit when its
//      author or committer is a "[bot]" account or the Kiro Agent noreply address, whoever
//      opened the pull request; every commit counts as a bot commit when a bot opened it.
//   4. A pull request not opened by the repository owner adds, changes or deletes anything
//      under .github/workflows/ or .github/scripts/ (no lookalike check, no edited checker).
//
//   node .github/scripts/protected-paths.mjs <base-sha> <head-sha> [--pr-author <login>]
//        [--pr-author-type Bot|User] [--bot]
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const OWNER = "rmonsur";
const REWRITE = /^examples\/[^/]+\/modern\//;
const JUDGE = /^(tribunal\/|\.github\/|scripts\/build-dropins\.mjs$)/;
const ROUND_FILE = /^tribunal\/rounds\/round-\d+\//;
const BOT_FORBIDDEN =
  /^(tribunal\/|\.github\/|scripts\/build-dropins\.mjs$|\.kiro\/necronomicon\/conformance\/)/;
const OWNER_ONLY = /^\.github\/(workflows|scripts)\//;
const KIRO_AGENT_EMAIL = /^(\d+\+)?kiro-agent@users\.noreply\.github\.com$/i;

/** True when a person (name, email) is a bot account or the Kiro Agent. */
export function isBotIdentity({ name = "", email = "" } = {}) {
  return /\[bot\]/i.test(name) || /\[bot\]/i.test(email) || KIRO_AGENT_EMAIL.test(email);
}

export function isBotCommit(c) {
  return isBotIdentity(c.author) || isBotIdentity(c.committer);
}

/**
 * Pure rule check.
 * commits: [{ sha, author: {name, email}, committer: {name, email},
 *             files: [{ status: "A"|"M"|"D"|"R..."|..., path, from? }] }]
 * pr: { author: login, authorIsBot } for a pull request, or undefined for a push to main.
 * Returns a list of violations (empty when the change is allowed).
 */
export function violations(commits, { bot = false, pr } = {}) {
  const out = [];
  const prBot = bot || pr?.authorIsBot === true;
  for (const c of commits) {
    const id = c.sha.slice(0, 7);
    const paths = c.files.flatMap((f) => (f.from ? [f.from, f.path] : [f.path]));
    const rewrite = paths.filter((p) => REWRITE.test(p));
    const judge = paths.filter((p) => JUDGE.test(p));
    if (rewrite.length > 0 && judge.length > 0) {
      out.push(
        `${id}: touches a rewrite (${rewrite[0]}) and a judge (${judge[0]}) in one commit (firewall rule 1)`,
      );
    }
    for (const f of c.files) {
      const target = f.from ?? f.path;
      if (ROUND_FILE.test(target) && !f.status.startsWith("A")) {
        out.push(
          `${id}: ${f.status} ${target}: files of a past round are never edited (firewall rule 3)`,
        );
      }
    }
    if (prBot || isBotCommit(c)) {
      const who = isBotCommit(c)
        ? `bot commit (${c.author?.email ?? c.committer?.email})`
        : "pull request opened by a bot";
      for (const p of paths.filter((x) => BOT_FORBIDDEN.test(x))) {
        out.push(`${id}: ${who} changed ${p}; agents never touch judges, CI or W0 harnesses`);
      }
    }
    if (pr && pr.author !== OWNER) {
      for (const p of paths.filter((x) => OWNER_ONLY.test(x))) {
        out.push(
          `${id}: ${p} may only be changed in a pull request opened by ${OWNER} (opened by ${pr.author})`,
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

/**
 * `git diff-tree -z --name-status` output: NUL-separated "status, path" or, for renames and
 * copies, "status, from, to". Without -z git quotes unusual names ("\303\251.yml" for é.yml),
 * and a quoted path no longer starts with ".github/" or "tribunal/", so no rule matched it.
 */
export function parseNameStatusZ(out) {
  const t = out.split("\0");
  const files = [];
  for (let i = 0; i < t.length && t[i] !== "";) {
    const status = t[i];
    if (/^[RC]/.test(status)) {
      files.push({ status, from: t[i + 1], path: t[i + 2] });
      i += 3;
    } else {
      files.push({ status, path: t[i + 1] });
      i += 2;
    }
  }
  return files;
}

/** Commits in base..head with their identities and changed files, read from git. */
export function commitsBetween(base, head, run = git) {
  const SEP = "\x1f";
  return run(["rev-list", "--reverse", "--no-merges", `${base}..${head}`])
    .split("\n")
    .filter(Boolean)
    .map((sha) => {
      const [an, ae, cn, ce] = run(["show", "-s", `--format=%an${SEP}%ae${SEP}%cn${SEP}%ce`, sha])
        .trim()
        .split(SEP);
      return {
        sha,
        author: { name: an, email: ae },
        committer: { name: cn, email: ce },
        files: parseNameStatusZ(
          run(["diff-tree", "--no-commit-id", "-r", "-M", "-z", "--name-status", sha]),
        ),
      };
    });
}

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  const [base, head] = process.argv.slice(2);
  if (!/^[0-9a-f]{40}$/.test(base ?? "") || !/^[0-9a-f]{40}$/.test(head ?? "")) {
    console.error(
      "usage: protected-paths.mjs <base-sha> <head-sha> [--pr-author <login>] [--pr-author-type Bot|User]",
    );
    process.exit(1);
  }
  const author = arg("pr-author");
  const pr = author ? { author, authorIsBot: arg("pr-author-type") === "Bot" } : undefined;
  const commits = commitsBetween(base, head);
  const found = violations(commits, { bot: process.argv.includes("--bot"), pr });
  console.log(
    `checked ${commits.length} commit(s) in ${base.slice(0, 7)}..${head.slice(0, 7)}${pr ? ` (pull request by ${pr.author})` : ""}`,
  );
  if (found.length > 0) {
    console.error(found.map((v) => `::error::${v}`).join("\n"));
    process.exit(1);
  }
  console.log("protected paths: ok");
}
