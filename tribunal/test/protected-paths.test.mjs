// The protected-paths rules (.github/scripts/protected-paths.mjs), on synthetic commits.
import assert from "node:assert/strict";
import { test } from "node:test";
import { violations } from "../../.github/scripts/protected-paths.mjs";

const commit = (sha, ...files) => ({
  sha: sha.padEnd(40, "0"),
  files: files.map(([status, path, from]) => (from ? { status, path, from } : { status, path })),
});

test("a rewrite and a judge in one commit is refused; in separate commits it is allowed", () => {
  const mixed = commit(
    "a1",
    ["M", "examples/nth-check-resurrected/modern/src/nth-check.ts"],
    ["M", "tribunal/targets.json"],
  );
  assert.equal(violations([mixed]).length, 1);
  assert.match(violations([mixed])[0], /firewall rule 1/);
  const split = [
    commit("b1", ["M", "examples/nth-check-resurrected/modern/src/nth-check.ts"]),
    commit("b2", ["M", "tribunal/targets.json"]),
  ];
  assert.deepEqual(violations(split), []);
});

test("editing or deleting a past round's file is refused; adding a file to a round is allowed", () => {
  assert.match(
    violations([commit("c1", ["M", "tribunal/rounds/round-3/preregister.json"])])[0],
    /firewall rule 3/,
  );
  assert.equal(
    violations([commit("c2", ["D", "tribunal/rounds/round-1/preregister.json"])]).length,
    1,
  );
  assert.equal(
    violations([
      commit("c3", ["R100", "tribunal/rounds/round-9/x.json", "tribunal/rounds/round-2/x.json"]),
    ]).length,
    1,
  );
  assert.deepEqual(
    violations([commit("c4", ["A", "tribunal/rounds/round-3/judge-request.json"])]),
    [],
  );
});

test("a bot may change docs and rewrites but never judges, CI or W0 harnesses", () => {
  assert.deepEqual(
    violations([commit("d1", ["M", ".prettierignore"], ["A", "examples/x/modern/src/x.ts"])], {
      bot: true,
    }),
    [],
  );
  for (const p of [
    "tribunal/witnesses/w3-strangers.mjs",
    ".github/workflows/tribunal.yml",
    "scripts/build-dropins.mjs",
    ".kiro/necronomicon/conformance/nth-check.differential.ts",
  ]) {
    assert.equal(violations([commit("d2", ["M", p])], { bot: true }).length, 1, p);
  }
  // The same judge edit by a human only needs to respect rules 1 and 2.
  assert.deepEqual(violations([commit("d3", ["M", "tribunal/witnesses/w3-strangers.mjs"])]), []);
});
