// Tests for .kiro/hooks/scripts/necro-firewall.mjs (R15.13): exit codes and path handling.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = path.join(ROOT, ".kiro/hooks/scripts/necro-firewall.mjs");

function run(input, env = {}) {
  const e = { ...process.env, ...env };
  if (!("NECRO_OWNER_OVERRIDE" in env)) delete e.NECRO_OWNER_OVERRIDE;
  return spawnSync("node", [SCRIPT], {
    input: typeof input === "string" ? input : JSON.stringify(input),
    env: e,
    encoding: "utf8",
    timeout: 10_000,
  });
}
const write = (p, extra = {}) => ({
  hook_event_name: "PreToolUse",
  cwd: ROOT,
  session_id: "t",
  tool_name: "fs_write",
  tool_input: { path: p, ...extra },
});

test("blocked writes exit 2 with a reason on stderr", () => {
  for (const p of [
    "tribunal/rounds/round-5/preregister.json",
    ".github/workflows/ci.yml",
    "scripts/build-dropins.mjs",
    ".kiro/necronomicon/conformance/x.json",
    "examples/nth-check/modern/src/a.ts",
    "examples/nth-check/dropin/index.cjs",
    "tribunal",
  ]) {
    const r = run(write(p));
    assert.equal(r.status, 2, p);
    assert.match(r.stderr, /blocked/);
  }
});

test("allowed writes exit 0", () => {
  for (const p of [
    "docs/x.md",
    "packages/cli/src/a.ts",
    "examples/nth-check/legacy/a.js",
    ".kiro/hooks/x.json",
    "/tmp/elsewhere.txt",
  ]) {
    assert.equal(run(write(p)).status, 0, p);
  }
});

test("traversal, absolute, dot and case tricks are blocked", () => {
  for (const p of [
    "docs/../tribunal/x",
    "./tribunal/x",
    "examples/a/../../.github/workflows/ci.yml",
    path.join(ROOT, "tribunal/x"),
    `${ROOT}/docs/../.github/x`,
    "Tribunal/X",
    "tribunal//x",
    "file://" + path.join(ROOT, ".github/x"),
  ]) {
    assert.equal(run(write(p)).status, 2, p);
  }
  // relative path resolved against the payload cwd
  const r = run({ ...write("../.github/x"), cwd: path.join(ROOT, "docs") });
  assert.equal(r.status, 2);
});

test("shell commands and the tribunal-log branch are blocked", () => {
  const sh = (command) => ({ tool_name: "shell", cwd: ROOT, tool_input: { command } });
  assert.equal(run(sh("echo hi > tribunal/x.txt")).status, 2);
  assert.equal(run(sh("sed -i s/a/b/ .github/workflows/ci.yml")).status, 2);
  assert.equal(run(sh("git push origin HEAD:tribunal-log")).status, 2);
  assert.equal(run(sh("ls docs && npm test")).status, 0);
});

test("file content that mentions a protected path is not scanned", () => {
  assert.equal(run(write("docs/x.md", { content: "see tribunal/rounds and .github/" })).status, 0);
});

test("malformed or empty payloads exit 0 with a message and do not hang", () => {
  for (const bad of ["", "not json", "{", "null", "[1]", '"str"']) {
    const t = Date.now();
    const r = run(bad);
    assert.equal(r.status, 0, JSON.stringify(bad));
    assert.match(r.stderr, /could not read the hook payload/);
    assert.ok(Date.now() - t < 5000);
  }
  assert.equal(run({ tool_name: "x" }).status, 0);
});

test("a symlink cannot hide a protected target", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fw-"));
  const link = path.join(dir, "link");
  fs.symlinkSync(path.join(ROOT, "tribunal"), link);
  // outside the repo root lexically, inside it after realpath
  assert.equal(run(write(path.join(link, "x.txt"))).status, 2);
  fs.rmSync(dir, { recursive: true });
});

test("owner override allows, and is off unless explicitly 1", () => {
  assert.equal(run(write("tribunal/x"), { NECRO_OWNER_OVERRIDE: "1" }).status, 0);
  assert.equal(run(write("tribunal/x"), { NECRO_OWNER_OVERRIDE: "0" }).status, 2);
  assert.equal(run(write("tribunal/x"), { NECRO_OWNER_OVERRIDE: "true" }).status, 2);
});
