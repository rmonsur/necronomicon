// Blind-round checks in preregister.mjs and plan.mjs, run against a throwaway git repository.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "../..");

function git(cwd, ...args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}

/** A repository with the real judge files, one blind target and an uncommitted pre-registration. */
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "tribunal-blind-"));
  for (const p of ["tribunal/lib", "tribunal/witnesses", "tribunal/corpora"])
    cpSync(join(REPO, p), join(root, p), { recursive: true });
  for (const f of [
    "tribunal/run.mjs",
    "tribunal/build-matrix.mjs",
    "tribunal/plan.mjs",
    "tribunal/preregister.mjs",
    "scripts/build-dropins.mjs",
  ]) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    cpSync(join(REPO, f), join(root, f));
  }
  writeFileSync(
    join(root, "tribunal/targets.json"),
    JSON.stringify({
      targets: [
        { id: "demo", example: "demo-resurrected", legacy: { name: "demo", version: "1.0.0" } },
      ],
    }),
  );
  mkdirSync(join(root, "tribunal/rounds/round-9"), { recursive: true });
  writeFileSync(
    join(root, "tribunal/rounds/round-9/preregister.json"),
    JSON.stringify({
      round: 9,
      blind: { targets: ["demo"] },
      expectations: { demo: { W0: "PASS", W1: "PASS" } },
    }),
  );
  git(root, "init", "-q");
  git(root, "config", "user.email", "t@example.com");
  git(root, "config", "user.name", "t");
  return root;
}

function node(root, script, ...args) {
  return spawnSync(process.execPath, [join(root, script), ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, TRIBUNAL_ROOT: root },
  });
}

function writeRewrite(root) {
  mkdirSync(join(root, "examples/demo-resurrected/modern/src"), { recursive: true });
  writeFileSync(
    join(root, "examples/demo-resurrected/modern/src/demo.ts"),
    "export const run = () => 1;\n",
  );
}

test("a blind rewrite committed after the pre-registration passes, and plan stops waiting", () => {
  const root = fixture();
  assert.equal(node(root, "tribunal/preregister.mjs", "--round", "9").status, 0);
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "pre-register");
  assert.equal(node(root, "tribunal/plan.mjs", "9", "--pending").stdout, "true");
  const pending = JSON.parse(
    node(root, "tribunal/preregister.mjs", "--round", "9", "--blind-status").stdout,
  );
  assert.deepEqual(pending.pending, ["demo"]);

  writeRewrite(root);
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "rewrite");
  const r = node(root, "tribunal/preregister.mjs", "--round", "9", "--blind-status");
  assert.equal(r.status, 0, r.stderr);
  const status = JSON.parse(r.stdout);
  assert.deepEqual(status.problems, []);
  assert.equal(status.rewrites.demo.firstRewriteCommit, git(root, "rev-parse", "HEAD"));
  assert.equal(node(root, "tribunal/plan.mjs", "9", "--pending").stdout, "false");
  assert.equal(node(root, "tribunal/preregister.mjs", "--round", "9", "--check").status, 0);
  rmSync(root, { recursive: true, force: true });
});

test("a blind target whose rewrite already exists cannot be pre-registered or judged", () => {
  const root = fixture();
  writeRewrite(root);
  const fill = node(root, "tribunal/preregister.mjs", "--round", "9");
  assert.notEqual(fill.status, 0);
  assert.match(fill.stderr, /demo is blind but examples\/demo-resurrected\/modern already exists/);

  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "rewrite and pre-registration together");
  const check = node(root, "tribunal/preregister.mjs", "--round", "9", "--check");
  assert.notEqual(check.status, 0);
  assert.match(check.stderr, /already existed at/);
  rmSync(root, { recursive: true, force: true });
});
