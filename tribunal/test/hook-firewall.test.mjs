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

const sh = (command, extra = {}) => ({
  tool_name: "shell",
  cwd: ROOT,
  tool_input: { command, ...extra },
});

test("shell reads of protected paths are allowed (write firewall, not a read firewall)", () => {
  for (const c of [
    "cat tribunal/targets.json",
    "node --test tribunal/test/*.test.mjs",
    "git log tribunal-log",
    "git log --oneline origin/tribunal-log -- tribunal/rounds",
    "git fetch origin tribunal-log",
    "git show tribunal-log:tribunal/log.jsonl",
    "git diff main -- tribunal/ .github/",
    "git checkout tribunal-log",
    "git branch --contains tribunal-log",
    "ls .github/workflows",
    "grep -r x tribunal/",
    "head -n 5 examples/nth-check/modern/src/index.ts | wc -l",
    "cp tribunal/targets.json /tmp/t.json",
    "cp .github/workflows/ci.yml docs/ci-copy.yml",
    "diff examples/nth-check/dropin/index.cjs examples/nth-check/legacy/index.js",
    "find tribunal -name '*.json'",
    "sed -n 1,5p tribunal/targets.json",
    "perl -ne 'print if /x/' tribunal/targets.json",
    "node tribunal/census/run-pair.mjs > docs/out.txt 2>&1",
    "cat tribunal/targets.json 2>/dev/null | jq . > /tmp/x.json",
    "cat > docs/notes.md <<'EOF'\nrm -rf tribunal\necho x > tribunal/y\nEOF",
    "node -e \"console.log(require('fs').readFileSync('tribunal/targets.json','utf8'))\"",
    "python3 -c \"print(open('tribunal/targets.json').read())\"",
    "git apply --check docs/x.patch",
    "echo 'rm tribunal/x' && echo \"> tribunal/x\"",
    "ls docs && npm test",
  ]) {
    const r = run(sh(c));
    assert.equal(r.status, 0, `${c}\n${r.stderr}`);
  }
});

test("shell mutations of protected paths are blocked", () => {
  for (const c of [
    "echo hi > tribunal/x.txt",
    "echo hi >> .github/workflows/ci.yml",
    "node x.mjs 2> tribunal/err.log",
    "node x.mjs &> examples/nth-check/modern/out.txt",
    "echo hi>tribunal/x",
    "echo hi | tee tribunal/x.txt",
    "echo hi | tee -a docs/a.md .kiro/necronomicon/conformance/x.json",
    "sed -i s/a/b/ .github/workflows/ci.yml",
    "sed -i.bak 's/a/b/' tribunal/targets.json",
    "perl -pi -e 's/a/b/' tribunal/targets.json",
    "perl -i -pe 's/a/b/' scripts/build-dropins.mjs",
    "rm tribunal/targets.json",
    "rm -rf examples/nth-check/dropin",
    "rmdir tribunal/rounds",
    "unlink tribunal/x",
    "truncate -s 0 tribunal/x",
    "touch tribunal/x",
    "mkdir -p tribunal/new",
    "chmod +x .github/scripts/protected-paths.mjs",
    "chown me tribunal/x",
    "mv docs/x.json tribunal/x.json",
    "mv tribunal/x.json docs/x.json",
    "cp docs/x.json tribunal/",
    "cp -t tribunal docs/x.json",
    "rsync -a docs/ .github/",
    "install -m 644 docs/x scripts/build-dropins.mjs",
    "ln -s /tmp/x tribunal/y",
    "git checkout -- tribunal/targets.json",
    "git checkout HEAD~1 .github/workflows/ci.yml",
    "git restore tribunal/targets.json",
    "git restore --source=HEAD~1 -- .github/",
    "git rm tribunal/x",
    "git mv docs/x tribunal/x",
    "git apply",
    "patch -p1",
    "patch tribunal/targets.json docs/x.diff",
    "git push origin tribunal-log",
    "git push origin HEAD:tribunal-log",
    "git push --force origin refs/heads/tribunal-log",
    "git push --mirror origin",
    "git branch -D tribunal-log",
    "git branch -f tribunal-log HEAD",
    "git branch -d tribunal-log",
    "git update-ref refs/heads/tribunal-log HEAD",
    "node -e \"require('fs').writeFileSync('tribunal/x', 'y')\"",
    "node -e \"const fs=require('fs');fs.appendFileSync('.github/x','y')\"",
    "node -e \"const p=require('path').join('tribunal','x');require('fs').writeFileSync(p,'y')\"",
    "node -e \"require('child_process').execSync('rm -rf tribunal')\"",
    "python3 -c \"open('tribunal/x', 'w').write('y')\"",
    "python -c \"from pathlib import Path; Path('tribunal/x').write_text('y')\"",
    "ls && rm tribunal/x",
    "ls || rm tribunal/x",
    "ls; rm tribunal/x",
    "ls\nrm tribunal/x",
    "cat docs/x | tee tribunal/x",
    "bash -c 'rm tribunal/x'",
    "echo $(rm tribunal/x)",
    "sudo rm tribunal/x",
    "FOO=1 rm tribunal/x",
    "find tribunal -name '*.tmp' -delete",
    "find tribunal -exec rm {} \\;",
    "cd tribunal && rm x",
    "cd docs && echo hi > ../tribunal/x",
    "git -C tribunal rm x",
    "echo hi > Tribunal/X",
    "echo hi > docs/../tribunal/x",
    `echo hi > ${path.join(ROOT, ".github/x")}`,
    "dd if=/dev/zero of=tribunal/x count=1",
    "npx prettier --write tribunal/x.mjs",
  ]) {
    const r = run(sh(c));
    assert.equal(r.status, 2, `${c}\n${r.stderr}`);
    assert.match(r.stderr, /blocked/, c);
  }
});

test("shell working directory from tool_input is honoured", () => {
  assert.equal(run(sh("rm x", { cwd: path.join(ROOT, "tribunal") })).status, 2);
  assert.equal(run(sh("rm x", { working_dir: path.join(ROOT, "docs") })).status, 0);
  assert.equal(run({ ...sh("echo > ../.github/x"), cwd: path.join(ROOT, "docs") }).status, 2);
});

test("a patch file that targets a protected path is blocked; one that does not is allowed", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fw-patch-"));
  const bad = path.join(dir, "bad.diff");
  const good = path.join(dir, "good.diff");
  fs.writeFileSync(
    bad,
    "diff --git a/tribunal/x b/tribunal/x\n--- a/tribunal/x\n+++ b/tribunal/x\n",
  );
  fs.writeFileSync(good, "diff --git a/docs/x b/docs/x\n--- a/docs/x\n+++ b/docs/x\n");
  assert.equal(run(sh(`git apply ${bad}`)).status, 2);
  assert.equal(run(sh(`patch -p1 < ${bad}`)).status, 2);
  assert.equal(run(sh(`git apply ${good}`)).status, 0);
  assert.equal(run(sh(`patch -p1 -i ${good}`)).status, 0);
  fs.rmSync(dir, { recursive: true });
});

test("shell owner override allows a blocked command", () => {
  assert.equal(run(sh("rm tribunal/x"), { NECRO_OWNER_OVERRIDE: "1" }).status, 0);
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

test("a file-write call whose tool_input has an edit-mode command still has its path checked", () => {
  for (const mode of ["create", "str_replace", "strReplace", "insert", "append"]) {
    for (const p of ["tribunal/targets.json", ".github/workflows/ci.yml"]) {
      const r = run(write(p, { command: mode, file_text: "x" }));
      assert.equal(r.status, 2, `${mode} ${p}`);
    }
    assert.equal(run(write("docs/notes.md", { command: mode, file_text: "x" })).status, 0, mode);
  }
  // A shell tool named like a write tool is still path-checked, not shell-parsed.
  const r = run({
    ...sh("cat docs/x"),
    tool_name: "fs_write",
    tool_input: { command: "x", path: "tribunal/x" },
  });
  assert.equal(r.status, 2);
});
