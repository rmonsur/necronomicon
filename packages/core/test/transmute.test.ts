import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  detectImpurity,
  firewall,
  generateReceipt,
  receiptFor,
  runDifferential,
  verifyReceipt,
  verifyTransmutation,
  type Capability,
} from "../src/index.js";

const legacyAbs = (n: number): number => (n < 0 ? -n : n);

function capability(modern: (n: number) => number): Capability<number, number> {
  return {
    id: "abs",
    legacy: legacyAbs,
    modern,
    input: fc.integer({ min: -1000, max: 1000 }),
    equal: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    regressionVectors: [{ scarId: "SCAR-NEG", input: -1 }],
  };
}

const LEGACY_SRC = "function abs(n){return n<0?-n:n}\n";
const MODERN_SRC = "export function abs(n: number): number {\n  return n < 0 ? -n : n;\n}\n";

describe("firewall (R4.1-R4.3)", () => {
  it.each([
    ['import { a } from "../legacy/src/a.js";', 1],
    ['export * from "./legacy/x";', 1],
    ['const a = require("../../legacy/src/a");', 1],
    ['const a = await import("../legacy/a.js");', 1],
    ["const a = require(name);", 1],
    ['import { a } from "./util.js"; const b = require("path");', 0],
  ])("counts legacy imports in %s", (source, expected) => {
    expect(firewall(source).legacyImports).toBe(expected);
  });
});

describe("differential runner", () => {
  it("R4.8 same seed reproduces the same failing trial", () => {
    const cap = capability((n) => (n > 900 ? 0 : legacyAbs(n)));
    const a = runDifferential(cap, { trials: 2000, seed: 7 });
    const b = runDifferential(cap, { trials: 2000, seed: 7 });
    expect(a).toEqual(b);
    expect(a.verdict).toBe("FAILED");
  });

  it("R4.5 shrinks to a minimal counterexample", () => {
    const cap = capability((n) => (n > 10 ? -1 : legacyAbs(n)));
    const result = runDifferential(cap, { trials: 500, seed: 1 });
    expect(result.verdict).toBe("FAILED");
    if (result.verdict === "FAILED") expect(result.counterexample.input).toBe(11);
  });

  it("R4.6 vectors run first at trial 0", () => {
    const cap = capability((n) => (n === -1 ? 99 : legacyAbs(n)));
    const result = runDifferential(cap, { trials: 100, seed: 1 });
    expect(result).toMatchObject({ verdict: "FAILED", failedAtTrial: 0 });
  });

  it("R4.7 superseded inputs are judged by safety, and legacy is not executed", () => {
    let legacyCalls = 0;
    const cap: Capability<number, number> = {
      ...capability(() => 0),
      legacy: (n) => {
        if (n === 5) legacyCalls++;
        return legacyAbs(n);
      },
      modern: (n) => (n === 5 ? 0 : legacyAbs(n)),
      regressionVectors: [{ scarId: "CVE", input: 5 }],
      supersededBy: (n) => (n === 5 ? "CVE" : undefined),
      safety: (_n, out) =>
        ("value" in out && out.value === 0) || ("value" in out && out.value >= 0),
    };
    expect(runDifferential(cap, { trials: 300, seed: 3 }).verdict).toBe("PASSED");
    expect(legacyCalls).toBe(0);
  });

  it("treats a throwing safety predicate as a safety failure instead of crashing", () => {
    const cap: Capability<number, number> = {
      ...capability(legacyAbs),
      safety: () => {
        throw new Error("boom");
      },
    };
    const result = runDifferential(cap, { trials: 10, seed: 1 });
    expect(result.verdict).toBe("FAILED");
    if (result.verdict === "FAILED") expect(result.counterexample.reason).toBe("safety");
  });

  it("captures thrown errors as comparable outcomes", () => {
    const cap: Capability<number, number> = {
      ...capability(legacyAbs),
      legacy: () => {
        throw new TypeError("x");
      },
      modern: () => {
        throw new TypeError("y");
      },
    };
    expect(runDifferential(cap, { trials: 50, seed: 1 }).verdict).toBe("PASSED");
  });
});

describe("verifyTransmutation and receipt (R4.9-R4.12)", () => {
  const facts = (m: (n: number) => number, modernSource = MODERN_SRC) =>
    verifyTransmutation({
      capability: capability(m),
      legacySource: LEGACY_SRC,
      modernSource,
      trials: 2000,
      seed: 42,
    });

  it("verifies, issues a 15-line receipt, and detects tampering", () => {
    const verdict = facts(legacyAbs);
    expect(verdict.verdict).toBe("VERIFIED_EQUIVALENT");
    const receipt = receiptFor(verdict, "2026-11-29");
    expect(receipt.ok).toBe(true);
    if (!receipt.ok) return;
    expect(receipt.value.trimEnd().split("\n")).toHaveLength(15);
    expect(verifyReceipt(receipt.value)).toBe("VALID");
    expect(verifyReceipt(receipt.value.replace("trials: 2000", "trials: 9999"))).toBe("TAMPERED");
    expect(verifyReceipt("nope")).toBe("MALFORMED");
  });

  it("rejects a rewrite that imports legacy without running trials", () => {
    const verdict = facts(legacyAbs, 'import { abs } from "../legacy/abs.js";\n');
    expect(verdict.verdict).toBe("REJECTED_FIREWALL");
  });

  it("R4.12 refuses receipts for non-verified results", () => {
    expect(
      receiptFor(
        facts((n) => n),
        "2026-11-29",
      ).ok,
    ).toBe(false);
    expect(
      generateReceipt({
        capability: "x",
        verdict: "FAILED",
        trials: 0,
        seed: 0,
        legacySha256: "",
        modernSha256: "",
        legacyImportsInModern: 0,
        scarsGuarded: [],
        superseded: [],
        legacyLoc: 0,
        modernLoc: 0,
        issuedFor: "x",
      }).ok,
    ).toBe(false);
  });

  it("R4.14 refuses impure legacy and issues no receipt", () => {
    const verdict = verifyTransmutation({
      capability: capability(legacyAbs),
      legacySource: 'var fs = require("fs");\nfunction f(){ return Date.now(); }\n',
      modernSource: MODERN_SRC,
      trials: 10,
      seed: 1,
    });
    expect(verdict.verdict).toBe("REFUSED");
    expect(receiptFor(verdict, "2026-11-29").ok).toBe(false);
  });

  it("allows only explicitly isolated findings", () => {
    const source = "function f(){ return process.cwd(); }\n";
    const base = {
      capability: capability(legacyAbs),
      legacySource: source,
      modernSource: MODERN_SRC,
      trials: 10,
      seed: 1,
    };
    expect(verifyTransmutation(base).verdict).toBe("REFUSED");
    expect(
      verifyTransmutation({
        ...base,
        isolatedImpurity: [
          {
            rule: "nondeterministic-or-process",
            detail: "process.cwd",
            reason: "unused in output",
          },
        ],
      }).verdict,
    ).toBe("VERIFIED_EQUIVALENT");
  });
});

describe("detectImpurity (R4.13)", () => {
  it.each([
    ['const fs = require("fs");', "io-module"],
    ["const t = Date.now();", "nondeterministic-or-process"],
    ["const d = new Date();", "clock"],
    ["const r = Math.random();", "nondeterministic-or-process"],
    ["setTimeout(function(){}, 1);", "timer"],
    ["let count = 0; function inc(){ count = count + 1; }", "module-state-write"],
    ["function f(){ globalThis.x = 1; }", "global-write"],
  ])("flags %s", (source, rule) => {
    expect(detectImpurity(source).map((f) => f.rule)).toContain(rule);
  });

  it("passes a pure function", () => {
    expect(detectImpurity("function add(a, b){ return a + b; }")).toEqual([]);
  });
});
