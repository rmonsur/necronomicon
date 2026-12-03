// W3 swap proof helpers: installedCopies (location check) and poisonPackageDir (poison control).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const work = mkdtempSync(join(tmpdir(), "tribunal-w3-"));
process.env.TRIBUNAL_WORK = work;
const { installedCopies, packLocal, poisonPackageDir, treeHash } =
  await import("../witnesses/w3-strangers.mjs");

test("treeHash covers paths and contents, ignores node_modules", () => {
  const a = mkdtempSync(join(tmpdir(), "tribunal-tree-"));
  pkg(a, "x", "1.0.0");
  writeFileSync(join(a, "index.js"), "module.exports = 1;\n");
  const before = treeHash(a);
  pkg(join(a, "node_modules", "dep"), "dep", "1.0.0");
  assert.equal(treeHash(a), before);
  writeFileSync(join(a, "index.js"), "module.exports = 2;\n");
  assert.notEqual(treeHash(a), before);
});

test("packLocal's tree hash equals the source package's, so an installed copy can be matched", () => {
  const src = mkdtempSync(join(tmpdir(), "tribunal-src-"));
  pkg(src, "demo-pkg", "1.2.3");
  writeFileSync(join(src, "index.js"), "module.exports = 42;\n");
  const packed = packLocal(src, "demo");
  assert.match(packed.tgz, /demo-pkg-1\.2\.3\.tgz$/);
  assert.equal(packed.treeSha256, treeHash(src));
});

function pkg(dir, name, version) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name, version }));
}

test("installedCopies finds top-level, nested and scoped copies and resolves symlinks", () => {
  const dep = mkdtempSync(join(tmpdir(), "tribunal-dep-"));
  const dropin = mkdtempSync(join(tmpdir(), "tribunal-dropin-"));
  pkg(dropin, "nth-check", "1.0.2");
  mkdirSync(join(dep, "node_modules"), { recursive: true });
  symlinkSync(dropin, join(dep, "node_modules", "nth-check"));
  pkg(join(dep, "node_modules", "css-select"), "css-select", "2.1.0");
  pkg(join(dep, "node_modules", "css-select", "node_modules", "nth-check"), "nth-check", "1.0.2");
  pkg(join(dep, "node_modules", "@scope", "x"), "@scope/x", "1.0.0");
  // A copy inside the symlinked drop-in must not be counted as the dependent's.
  pkg(join(dropin, "node_modules", "nth-check"), "nth-check", "9.9.9");

  const copies = installedCopies(dep, "nth-check");
  assert.deepEqual(copies.map((c) => c.at).sort(), [
    join("node_modules", "css-select", "node_modules", "nth-check"),
    join("node_modules", "nth-check"),
  ]);
  const top = copies.find((c) => c.at === join("node_modules", "nth-check"));
  assert.equal(top.resolved, realpathSync(dropin));
  assert.deepEqual(installedCopies(dep, "@scope/x").length, 1);
});

test("installedCopies returns nothing when node_modules is missing", () => {
  assert.deepEqual(installedCopies(mkdtempSync(join(tmpdir(), "tribunal-empty-")), "ms"), []);
});

test("the poison package has the legacy name and version and throws on load", () => {
  const target = { legacy: { name: "word-wrap", version: "1.2.3" } };
  const dir = poisonPackageDir(target);
  assert.ok(dir.startsWith(work));
  const manifest = JSON.parse(
    spawnSync(process.execPath, ["-p", "JSON.stringify(require('./package.json'))"], {
      cwd: dir,
      encoding: "utf8",
    }).stdout,
  );
  assert.equal(manifest.name, "word-wrap");
  assert.equal(manifest.version, "1.2.3");
  const load = spawnSync(process.execPath, ["-e", `require(${JSON.stringify(dir)})`], {
    encoding: "utf8",
  });
  assert.notEqual(load.status, 0);
  assert.match(load.stderr, /tribunal poison control: word-wrap was loaded/);
  // A different legacy version gets its own poison package.
  const other = poisonPackageDir({ legacy: { name: "word-wrap", version: "1.2.5" } });
  assert.notEqual(other, dir);
});
