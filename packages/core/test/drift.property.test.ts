import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  applySymbols,
  decideGate,
  renderQuarantine,
  sha256Hex,
  supersede,
  type NecroMap,
  type Requirement,
  type SymbolRecord,
} from "../src/index.js";

const RUNS = { numRuns: 1000, seed: 20261129 };
const HASHES = ["a", "b", "c"].map(sha256Hex);
const NAMES = ["parse", "setKey", "helper"];

function anchor(symbol: string, hash: string): Requirement["anchors"][number] {
  return { file: "src/x.ts", symbol, hash, state: "match" };
}

const requirement = fc.record({
  id: fc.uuid(),
  locked: fc.boolean(),
  names: fc.subarray(NAMES, { minLength: 1 }),
  hashIndex: fc.nat({ max: 2 }),
});

const mapArb: fc.Arbitrary<NecroMap> = fc
  .uniqueArray(requirement, { maxLength: 6, selector: (r) => r.id })
  .map((rs) => ({
    version: 1 as const,
    scars: [],
    requirements: rs
      .map(
        (r): Requirement => ({
          id: r.id,
          text: "clause",
          status: "bound",
          locked: r.locked,
          anchors: r.names.map((n) => anchor(n, HASHES[r.hashIndex] ?? "")),
          history: [],
        }),
      )
      .sort((a, b) => (a.id < b.id ? -1 : 1)),
  }));

const symbolSet = fc
  .array(
    fc.record({ name: fc.constantFrom(...NAMES), hash: fc.constantFrom(...HASHES) }),
    { maxLength: 5 },
  )
  .map((xs): SymbolRecord[] =>
    xs.map((x) => ({
      file: "src/x.ts",
      name: x.name,
      kind: "function",
      startLine: 1,
      endLine: 1,
      hash: x.hash,
    })),
  );

describe("spec 02 properties", () => {
  it("I1 quarantine idempotence (R2.6)", () => {
    fc.assert(
      fc.property(mapArb, symbolSet, (map, symbols) => {
        const once = applySymbols(map, "src/x.ts", symbols);
        const twice = applySymbols(once, "src/x.ts", symbols);
        expect(twice).toEqual(once);
        expect(renderQuarantine(twice)).toBe(renderQuarantine(once));
      }),
      RUNS,
    );
  });

  it("I2 scar-lock monotonicity (R2.13)", () => {
    fc.assert(
      fc.property(mapArb, fc.array(symbolSet, { maxLength: 6 }), (map, steps) => {
        let current = map;
        for (const symbols of steps) current = applySymbols(current, "src/x.ts", symbols);
        const lockedBefore = new Set(map.requirements.filter((r) => r.locked).map((r) => r.id));
        const lockedAfter = new Set(current.requirements.filter((r) => r.locked).map((r) => r.id));
        expect(lockedAfter).toEqual(lockedBefore);
        for (const r of current.requirements) {
          const before = map.requirements.find((x) => x.id === r.id);
          expect(r.locked).toBe(before?.locked);
        }
      }),
      RUNS,
    );
  });

  it("I3 gate soundness (R2.7-R2.9)", () => {
    fc.assert(
      fc.property(mapArb, symbolSet, (map, symbols) => {
        const current = applySymbols(map, "src/x.ts", symbols);
        const decision = decideGate(current, []);
        const hasBreach = current.requirements.some(
          (r) => r.locked && (r.status === "suspect" || r.status === "orphaned"),
        );
        expect(decision.exitCode === 2).toBe(hasBreach);
      }),
      RUNS,
    );
  });

  it("R2.11 supersede refuses locked requirements without allowLocked", () => {
    fc.assert(
      fc.property(mapArb, (map) => {
        for (const r of map.requirements) {
          const result = supersede(map, r.id, { reason: "t", at: "2026-01-01" });
          expect(result.ok).toBe(!r.locked);
        }
      }),
      RUNS,
    );
  });
});
