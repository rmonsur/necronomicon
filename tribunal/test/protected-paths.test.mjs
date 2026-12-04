// The protected-paths rules (.github/scripts/protected-paths.mjs).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  commitsBetween,
  isBotIdentity,
  parseNameStatusZ,
  violations,
} from "../../.github/scripts/protected-paths.mjs";

const CHECKER = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../.github/scripts/protected-paths.mjs",
);
const HUMAN = { name: "Reshad Monsur", email: "reshad@example.com" };
const KIRO = { name: "Kiro Agent", email: "244629292+kiro-agent@users.noreply.github.com" };
const OWNER_PR = { author: "rmonsur", authorIsBot: false };

const commit = (sha, files, { author = HUMAN, committer = author } = {}) => ({
  sha: sha.padEnd(40, "0"),
  author,
  committer,
  files: files.map(([status, path, from]) => (from ? { status, path, from } : { status, path })),
});

test("rule 1: a rewrite and a judge in one commit is refused; in separate commits it is allowed", () => {
  const mixed = commit("a1", [
    ["M", "examples/nth-check-resurrected/modern/src/nth-check.ts"],
    ["M", "tribunal/targets.json"],
  ]);
  assert.match(violations([mixed])[0], /firewall rule 1/);
  const split = [
    commit("b1", [["M", "examples/nth-check-resurrected/modern/src/nth-check.ts"]]),
    commit("b2", [["M", "tribunal/targets.json"]]),
  ];
  assert.deepEqual(violations(split), []);
});

test("rule 2: editing or deleting a past round's file is refused; adding one is allowed", () => {
  assert.match(
    violations([commit("c1", [["M", "tribunal/rounds/round-3/preregister.json"]])])[0],
    /firewall rule 3/,
  );
  assert.equal(
    violations([commit("c2", [["D", "tribunal/rounds/round-1/preregister.json"]])]).length,
    1,
  );
  assert.equal(
    violations([
      commit("c3", [["R100", "tribunal/rounds/round-9/x.json", "tribunal/rounds/round-2/x.json"]]),
    ]).length,
    1,
  );
  assert.deepEqual(
    violations([commit("c4", [["A", "tribunal/rounds/round-3/judge-request.json"]])]),
    [],
  );
});

test("bot identities: [bot] accounts and the Kiro Agent noreply address, not ordinary people", () => {
  assert.equal(isBotIdentity(KIRO), true);
  assert.equal(isBotIdentity({ name: "x", email: "kiro-agent@users.noreply.github.com" }), true);
  assert.equal(
    isBotIdentity({
      name: "github-actions[bot]",
      email: "41898282+github-actions[bot]@users.noreply.github.com",
    }),
    true,
  );
  assert.equal(isBotIdentity(HUMAN), false);
  assert.equal(isBotIdentity({ name: "Kiro Fan", email: "kiro-agent-fan@example.com" }), false);
});

test("rule 3: a bot-authored commit cannot touch judges even in a pull request a human opened (the PR #2 gap)", () => {
  const c = commit("d1", [["M", "tribunal/witnesses/w3-strangers.mjs"]], { author: KIRO });
  const found = violations([c], { pr: OWNER_PR });
  assert.equal(found.length, 1);
  assert.match(found[0], /bot commit/);
  // A bot committer counts too, even when a human is the author.
  assert.equal(
    violations(
      [
        commit("d2", [["M", ".kiro/necronomicon/conformance/x.differential.ts"]], {
          committer: KIRO,
        }),
      ],
      { pr: OWNER_PR },
    ).length,
    1,
  );
  // The same push to main (no pull request) is caught as well.
  assert.equal(violations([c]).length, 1);
  // A bot may still change ordinary files and rewrites.
  assert.deepEqual(
    violations(
      [
        commit(
          "d3",
          [
            ["A", ".gitattributes"],
            ["M", "examples/x/modern/src/x.ts"],
          ],
          { author: KIRO },
        ),
      ],
      { pr: OWNER_PR },
    ),
    [],
  );
});

test("rule 3: every commit counts as a bot commit when a bot opened the pull request", () => {
  for (const p of [
    "tribunal/witnesses/w3-strangers.mjs",
    ".github/workflows/tribunal.yml",
    "scripts/build-dropins.mjs",
  ]) {
    assert.ok(
      violations([commit("e1", [["M", p]])], {
        pr: { author: "kiro-agent[bot]", authorIsBot: true },
      }).length >= 1,
      p,
    );
  }
});

test("rule 4: only the owner's pull requests may add, change or delete workflows or the checker", () => {
  const stranger = { author: "mallory", authorIsBot: false };
  for (const [status, path] of [
    ["A", ".github/workflows/protected-paths-2.yml"], // a lookalike `protected-paths` job
    ["M", ".github/workflows/protected-paths.yml"],
    ["D", ".github/workflows/ci.yml"],
    ["M", ".github/scripts/protected-paths.mjs"],
  ]) {
    const found = violations([commit("f1", [[status, path]])], { pr: stranger });
    assert.equal(found.length, 1, `${status} ${path}`);
    assert.match(found[0], /may only be changed in a pull request opened by rmonsur/);
  }
  assert.deepEqual(
    violations([commit("f2", [["M", ".github/workflows/protected-paths.yml"]])], { pr: OWNER_PR }),
    [],
  );
  // Other .github files (CODEOWNERS) are not owner-only, and a push to main is not a pull request.
  assert.deepEqual(violations([commit("f3", [["M", ".github/CODEOWNERS"]])], { pr: stranger }), []);
  assert.deepEqual(violations([commit("f4", [["M", ".github/workflows/ci.yml"]])]), []);
});

function git(cwd, ...args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}

test("a pull request that edits the checker itself still fails: the base checker judges it", () => {
  const repo = mkdtempSync(join(tmpdir(), "protected-paths-"));
  git(repo, "init", "-q");
  mkdirSync(join(repo, ".github/scripts"), { recursive: true });
  mkdirSync(join(repo, "tribunal"), { recursive: true });
  cpSync(CHECKER, join(repo, ".github/scripts/protected-paths.mjs"));
  writeFileSync(join(repo, "tribunal/targets.json"), "{}\n");
  git(repo, "add", "-A");
  git(
    repo,
    "-c",
    "user.name=Reshad Monsur",
    "-c",
    "user.email=reshad@example.com",
    "commit",
    "-q",
    "-m",
    "base",
  );
  const base = git(repo, "rev-parse", "HEAD");
  // Head: neuter the checker and change a judge, as the Kiro Agent.
  writeFileSync(join(repo, ".github/scripts/protected-paths.mjs"), "process.exit(0);\n");
  writeFileSync(join(repo, "tribunal/targets.json"), '{"tuned":true}\n');
  git(repo, "add", "-A");
  git(
    repo,
    "-c",
    `user.name=${KIRO.name}`,
    "-c",
    `user.email=${KIRO.email}`,
    "commit",
    "-q",
    "-m",
    "make it pass",
  );
  const head = git(repo, "rev-parse", "HEAD");
  // Run the checker as it was at base (what pull_request_target runs), not the head's copy.
  const baseChecker = join(mkdtempSync(join(tmpdir(), "base-checker-")), "protected-paths.mjs");
  writeFileSync(baseChecker, git(repo, "show", `${base}:.github/scripts/protected-paths.mjs`));
  const r = spawnSync(
    process.execPath,
    [baseChecker, base, head, "--pr-author", "mallory", "--pr-author-type", "User"],
    {
      cwd: repo,
      encoding: "utf8",
    },
  );
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /may only be changed in a pull request opened by rmonsur/);
  assert.match(r.stderr, /bot commit .* changed tribunal\/targets\.json/);
  rmSync(repo, { recursive: true, force: true });
});

test("a non-ASCII file name under .github/ or tribunal/ is still read as that path (diff-tree -z)", () => {
  const repo = mkdtempSync(join(tmpdir(), "protected-paths-z-"));
  const g = (...a) => spawnSync("git", ["-C", repo, ...a], { encoding: "utf8" }).stdout;
  g("init", "-q");
  writeFileSync(join(repo, "README.md"), "x\n");
  const id = ["-c", "user.name=Mallory", "-c", "user.email=m@example.com"];
  g("add", "-A");
  g(...id, "commit", "-q", "-m", "base");
  const base = g("rev-parse", "HEAD").trim();
  mkdirSync(join(repo, ".github/workflows"), { recursive: true });
  mkdirSync(join(repo, "tribunal/rounds/round-1"), { recursive: true });
  writeFileSync(join(repo, ".github/workflows/é.yml"), "on: push\n");
  writeFileSync(join(repo, "tribunal/rounds/round-1/é\tx.json"), "{}\n");
  g("add", "-A");
  g(...id, "commit", "-q", "-m", "head");
  const head = g("rev-parse", "HEAD").trim();
  const [c] = commitsBetween(base, head, (args) => g(...args));
  assert.deepEqual(c.files.map((f) => f.path).sort(), [
    ".github/workflows/é.yml",
    "tribunal/rounds/round-1/é\tx.json",
  ]);
  const v = violations([c], { pr: { author: "mallory", authorIsBot: false } });
  assert.ok(
    v.some((m) => m.includes(".github/workflows/é.yml")),
    v.join("\n"),
  );
  rmSync(repo, { recursive: true, force: true });
});

test("parseNameStatusZ reads renames as from and to", () => {
  assert.deepEqual(parseNameStatusZ("R100\0a.txt\0tribunal/b.txt\0M\0c.txt\0"), [
    { status: "R100", from: "a.txt", path: "tribunal/b.txt" },
    { status: "M", path: "c.txt" },
  ]);
});
