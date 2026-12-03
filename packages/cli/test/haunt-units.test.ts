import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { detectBail, PARTIAL_NOTE, scriptBails, testScriptText } from "../src/haunt/bail.js";
import { formatCounts, isGreen, parseCounts } from "../src/haunt/counts.js";
import {
  REPLACED_LINE,
  formatLedger,
  type Finding,
  type FindingStatus,
  type Ledger,
} from "../src/haunt/ledger.js";
import { exitCodeFor } from "../src/haunt/pipeline.js";
import { chainTo, parseLock } from "../src/haunt/lockfile.js";
import { fixedFor } from "../src/haunt/osv.js";
import { verdictFromMatrix } from "../src/haunt/judged.js";
import { overridesSnippet, pinManifest } from "../src/haunt/trial.js";

const MOCHA_RED = `
  135 passing (2s)
  20 failing

  1) nth
       :nth-child:
     TypeError: getNCheck is not a function
      at foo (x.js:1:1)
`;

describe("haunt test-count parsing", () => {
  it("reads mocha, tap, node:test and jest output", () => {
    expect(parseCounts("  1286 passing (9s)\n", 0)).toMatchObject({ pass: 1286, fail: 0 });
    const red = parseCounts(MOCHA_RED, 1);
    expect(red).toMatchObject({
      pass: 135,
      fail: 20,
      firstError: "TypeError: getNCheck is not a function",
    });
    expect(parseCounts("# tests 3\n# pass 2\n# fail 1\n", 1)).toMatchObject({ pass: 2, fail: 1 });
    expect(parseCounts("ℹ pass 4\nℹ fail 0\n", 0)).toMatchObject({ pass: 4, fail: 0 });
    expect(parseCounts("Tests:       1 failed, 5 passed, 6 total\n", 1)).toMatchObject({
      pass: 5,
      fail: 1,
    });
  });

  it("is green on zero failures even when a later lint step exits non-zero", () => {
    expect(isGreen(parseCounts("  155 passing\n", 1))).toBe(true);
    expect(isGreen(parseCounts(MOCHA_RED, 1))).toBe(false);
    expect(isGreen(parseCounts("no counts here", 0))).toBe(true);
    expect(isGreen(parseCounts("no counts here", 1))).toBe(false);
    expect(formatCounts(parseCounts(MOCHA_RED, 1))).toBe("135 pass, 20 fail");
  });

  it("marks bailed counts as partial, never as totals", () => {
    const c = { ...parseCounts("  585 passing\n  1 failing\n", 1), partial: PARTIAL_NOTE };
    expect(formatCounts(c)).toBe(
      "585 pass, 1 fail (partial: suite stops at first failure, not totals)",
    );
    expect(JSON.parse(JSON.stringify(c))).toMatchObject({ partial: PARTIAL_NOTE });
  });
});

describe("haunt bail detection", () => {
  it("finds a bail flag passed to a test runner in the test script", () => {
    const express =
      "mocha --require test/support/env --reporter spec --bail --check-leaks test/ test/acceptance/";
    expect(scriptBails(express)).toBe(true);
    expect(scriptBails("mocha -b test/")).toBe(true);
    expect(scriptBails("jest --bail=1")).toBe(true);
    expect(scriptBails("jest --bail")).toBe(true);
    expect(scriptBails("mocha --reporter spec test/")).toBe(false);
    expect(scriptBails("tsc -b && mocha test/")).toBe(false);
    expect(scriptBails("mocha --no-bail")).toBe(false);
  });

  it("follows npm run into other scripts", () => {
    const m = { scripts: { test: "npm run lint && npm run test-ci", "test-ci": "mocha --bail" } };
    expect(testScriptText(m)).toContain("mocha --bail");
    expect(scriptBails(testScriptText(m))).toBe(true);
  });

  it("reads package.json, .mocharc and test/mocha.opts", async () => {
    const dir = await mkdtemp(join(tmpdir(), "haunt-bail-"));
    try {
      await writeFile(join(dir, "package.json"), JSON.stringify({ scripts: { test: "mocha" } }));
      expect(await detectBail(dir)).toBe(false);
      await writeFile(join(dir, ".mocharc.json"), JSON.stringify({ bail: true }));
      expect(await detectBail(dir)).toBe(true);
      await rm(join(dir, ".mocharc.json"));
      await mkdir(join(dir, "test"));
      await writeFile(join(dir, "test/mocha.opts"), "--require x\n--bail\n");
      expect(await detectBail(dir)).toBe(true);
      await rm(join(dir, "test/mocha.opts"));
      await writeFile(
        join(dir, "package.json"),
        JSON.stringify({ scripts: { test: "jest" }, jest: { bail: 1 } }),
      );
      expect(await detectBail(dir)).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("haunt exit code (R14.7)", () => {
  const f = (status: FindingStatus) => ({ status }) as Finding;
  it("exits 0 only when every finding ends on the official fix or a green swap", () => {
    expect(exitCodeFor([])).toBe(0);
    expect(exitCodeFor([f("RECOMMEND_OFFICIAL"), f("SWAPPED")])).toBe(0);
    for (const s of [
      "SWAP_RED",
      "NOT_JUDGED",
      "REFUSED",
      "NO_REWRITE",
      "NO_PATCH",
      "RAISED_UNJUDGED",
      "RAISE_BLOCKED",
    ] as const)
      expect(exitCodeFor([f("RECOMMEND_OFFICIAL"), f(s)])).toBe(1);
  });
});

describe("haunt lockfile graph", () => {
  const lock = JSON.stringify({
    packages: {
      "": { name: "app", version: "1.0.0" },
      "node_modules/a": { version: "1.0.0", dependencies: { b: "^1" } },
      "node_modules/b": { version: "1.0.0" },
      "node_modules/a/node_modules/b": { version: "2.0.0", dependencies: { c: "^1" } },
      "node_modules/c": { version: "3.0.0" },
      "node_modules/d": { version: "1.0.0", dev: true },
    },
  });
  const manifest = JSON.stringify({
    name: "app",
    version: "1.0.0",
    dependencies: { a: "^1" },
    devDependencies: { d: "^1" },
  });

  it("finds the chain with nearest-node_modules resolution", () => {
    const g = parseLock(lock, manifest);
    expect(g).toBeDefined();
    if (!g) return;
    expect(chainTo(g, "node_modules/a/node_modules/b")).toEqual([
      "app@1.0.0",
      "a@1.0.0",
      "b@2.0.0",
    ]);
    expect(chainTo(g, "node_modules/c")).toEqual(["app@1.0.0", "a@1.0.0", "b@2.0.0", "c@3.0.0"]);
    expect(g.directNames.has("d")).toBe(true);
    expect(g.packages.get("node_modules/d")?.isDev).toBe(true);
  });

  it("rejects unreadable input", () => {
    expect(parseLock("{", manifest)).toBeUndefined();
    expect(parseLock("{}", manifest)).toBeUndefined();
  });
});

describe("haunt OSV ranges and manifest pinning", () => {
  const vuln = {
    id: "X",
    affected: [
      {
        package: { name: "p", ecosystem: "npm" },
        ranges: [
          {
            type: "SEMVER",
            events: [
              { introduced: "0" },
              { fixed: "0.1.10" },
              { introduced: "1.0.0" },
              { fixed: "1.9.0" },
            ],
          },
        ],
      },
    ],
  };

  it("takes the fix of the interval that contains the installed version", () => {
    expect(fixedFor(vuln, "p", "0.1.7")).toBe("0.1.10");
    expect(fixedFor(vuln, "p", "1.2.0")).toBe("1.9.0");
    expect(fixedFor(vuln, "p", "2.0.0")).toBeUndefined();
    expect(fixedFor(vuln, "other", "0.1.7")).toBeUndefined();
  });

  it("overrides a transitive package and rewrites a direct one without an EOVERRIDE conflict", () => {
    expect(pinManifest({ dependencies: { a: "1" } }, "p", "2.0.1", false)).toEqual({
      dependencies: { a: "1" },
      overrides: { p: "2.0.1" },
    });
    expect(pinManifest({ dependencies: { p: "^1" } }, "p", "2.0.1", false)).toEqual({
      dependencies: { p: "2.0.1" },
      overrides: { p: "$p" },
    });
    expect(pinManifest({}, "p", "file:/x.tgz", true)).toEqual({
      dependencies: { p: "file:/x.tgz" },
      overrides: { p: "$p" },
    });
    expect(JSON.parse(overridesSnippet("nth-check", "2.0.1"))).toEqual({
      overrides: { "nth-check": "2.0.1" },
    });
  });
});

const matrix = {
  round: 4,
  notary: {
    runUrl: "https://example.test/run/1",
    preregister: { logIndex: 11, url: "https://rekor.test/11" },
    matrix: { logIndex: 22, url: "https://rekor.test/22" },
  },
  rows: [
    {
      target: "good",
      verdict: "VERIFIED",
      cells: { W0: { observed: "PASS", summary: "s" }, W2: { observed: "N/A", summary: "n" } },
    },
    {
      target: "bad",
      verdict: "RED (W2)",
      cells: {
        W0: { observed: "PASS", summary: "s" },
        W2: { observed: "RED", summary: "one test fails" },
      },
    },
  ],
};

describe("haunt Tribunal verdict lookup (committed data)", () => {
  it("reads VERIFIED with Rekor links and prints red cells for other packages", () => {
    const good = verdictFromMatrix(matrix, "good");
    expect(good).toMatchObject({
      round: 4,
      verified: true,
      preregister: { logIndex: 11 },
      matrix: { logIndex: 22 },
    });
    expect(good?.redCells).toEqual([]);
    const bad = verdictFromMatrix(matrix, "BAD");
    expect(bad?.verified).toBe(false);
    expect(bad?.redCells).toEqual([{ witness: "W2", observed: "RED", summary: "one test fails" }]);
    expect(verdictFromMatrix(matrix, "missing")).toBeUndefined();
  });
});

function ledgerWith(finding: Finding): Ledger {
  return {
    target: "o/r",
    ref: "v1",
    date: "2026-12-03",
    node: "v22.0.0",
    baseline: { pass: 155, fail: 0, exitCode: 0, firstError: undefined },
    scope: "production dependencies in the lockfile",
    findings: [finding],
    credits: 0,
    notes: [],
    exitCode: 0,
  };
}

describe("haunt ledger formatting (R14.7)", () => {
  const swapped: Finding = {
    name: "p",
    version: "1.0.2",
    chain: ["o/r@1.0.0", "p@1.0.2"],
    advisories: [{ id: "GHSA-x", summary: "ReDoS" }],
    patched: "2.0.1",
    status: "SWAPPED",
    official: {
      pass: 135,
      fail: 20,
      exitCode: 1,
      firstError: "TypeError: getNCheck is not a function",
    },
    overridesSnippet: undefined,
    dropin: {
      cap: "p-resurrected",
      tests: { pass: 155, fail: 0, exitCode: 0, firstError: undefined },
      swapProof: {
        ok: true,
        expectedTreeSha256: "a".repeat(64),
        copies: [{ at: "node_modules/p", treeSha256: "a".repeat(64) }],
      },
      tribunal: verdictFromMatrix(matrix, "bad"),
    },
    reason: undefined,
    caveat: undefined,
  };

  it("prints counts, error, swap proof, Rekor links, red cells and the replaced line", () => {
    const text = formatLedger(ledgerWith(swapped));
    expect(text).toContain("tests before: 155 pass, 0 fail");
    expect(text).toContain(
      "official fix 2.0.1: 135 pass, 20 fail  (first error: TypeError: getNCheck is not a function)",
    );
    expect(text).toContain("drop-in examples/p-resurrected/dropin: 155 pass, 0 fail");
    expect(text).toContain("swap proof: ok");
    expect(text).toContain("pre-registration Rekor 11");
    expect(text).toContain("red cell W2 RED: one test fails");
    expect(text).toContain(REPLACED_LINE);
    expect(text).toContain("credits spent: 0");
    expect(text.toLowerCase()).not.toContain("audit cleared");
  });

  it("does not claim a replacement for any other status", () => {
    for (const status of [
      "RECOMMEND_OFFICIAL",
      "NO_REWRITE",
      "REFUSED",
      "NOT_JUDGED",
      "SWAP_RED",
    ] as const)
      expect(formatLedger(ledgerWith({ ...swapped, status }))).not.toContain(REPLACED_LINE);
  });
});
