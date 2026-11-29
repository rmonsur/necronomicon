import { createHash } from "node:crypto";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { extractSymbols, sha256Hex } from "../src/index.js";

const RUNS = { numRuns: 1000, seed: 20261129 };

const identifier = fc
  .stringMatching(/^[a-z][a-z0-9]{0,6}$/)
  .filter((s) => !["var", "let", "const", "if", "in", "do", "for", "new", "try", "of"].includes(s));

interface FnSpec {
  name: string;
  params: string[];
  literal: number;
  op: string;
}

const fnSpec = fc.record({
  name: identifier,
  params: fc.array(identifier, { maxLength: 3 }),
  literal: fc.integer({ min: 0, max: 999 }),
  op: fc.constantFrom("+", "-", "*", "&&", "||", "<", "==="),
});

const programSpec = fc.uniqueArray(fnSpec, { minLength: 1, maxLength: 5, selector: (f) => f.name });

function tokensOf(f: FnSpec): string[] {
  const params = f.params.flatMap((p, i) => (i === 0 ? [p] : [",", p]));
  return [
    "function",
    f.name,
    "(",
    ...params,
    ")",
    "{",
    "var",
    "r",
    "=",
    String(f.literal),
    f.op,
    f.params[0] ?? "x",
    ";",
    "}",
  ];
}

function render(specs: FnSpec[], sep: (i: number) => string): string {
  let i = 0;
  return specs
    .flatMap((f) => tokensOf(f))
    .map((t) => `${t}${sep(i++)}`)
    .join("");
}

function hashesByName(source: string): Map<string, string> {
  return new Map(extractSymbols("a.js", source).map((s) => [s.name, s.hash]));
}

const whitespace = fc.constantFrom(" ", "  ", "\n", "\t", "\r\n", " \n ");
const comment = fc.constantFrom("/* c */", "// line\n", "/** doc */", "/* a\nb */ ");

describe("spec 01 properties", () => {
  it("P1 whitespace invariance (R1.2)", () => {
    fc.assert(
      fc.property(
        programSpec,
        fc.array(whitespace, { minLength: 1, maxLength: 8 }),
        (specs, ws) => {
          const base = hashesByName(render(specs, () => " "));
          const varied = hashesByName(render(specs, (i) => ws[i % ws.length] ?? " "));
          expect(varied).toEqual(base);
        },
      ),
      RUNS,
    );
  });

  it("P2 comment invariance (R1.3)", () => {
    fc.assert(
      fc.property(programSpec, fc.array(comment, { minLength: 1, maxLength: 8 }), (specs, cs) => {
        const base = hashesByName(render(specs, () => " "));
        const withComments = hashesByName(render(specs, (i) => ` ${cs[i % cs.length] ?? ""} `));
        expect(withComments).toEqual(base);
      }),
      RUNS,
    );
  });

  it("P3 determinism (R1.4)", () => {
    fc.assert(
      fc.property(programSpec, (specs) => {
        const source = render(specs, () => " ");
        const a = extractSymbols("a.js", source);
        const b = extractSymbols("a.js", source);
        expect(a).toEqual(b);
        for (const s of a) expect(s.hash).toMatch(/^[0-9a-f]{64}$/);
      }),
      RUNS,
    );
  });

  it("P4 mutation sensitivity (R1.5)", () => {
    fc.assert(
      fc.property(programSpec, fc.nat({ max: 4 }), (specs, pick) => {
        const index = pick % specs.length;
        const target = specs[index];
        if (!target) return;
        const mutated = specs.map((s, i) => (i === index ? { ...s, literal: s.literal + 1 } : s));
        const before = hashesByName(render(specs, () => " "));
        const after = hashesByName(render(mutated, () => " "));
        expect(after.get(target.name)).not.toBe(before.get(target.name));
        for (const s of specs) {
          if (s.name !== target.name) expect(after.get(s.name)).toBe(before.get(s.name));
        }
      }),
      RUNS,
    );
  });

  it("P5 sha256 matches node crypto (R1.6)", () => {
    fc.assert(
      fc.property(fc.string16bits({ maxLength: 300 }), (text) => {
        expect(sha256Hex(text)).toBe(createHash("sha256").update(text, "utf8").digest("hex"));
      }),
      RUNS,
    );
  });

  it("P6 declaration-order independence (R1.7)", () => {
    fc.assert(
      fc.property(
        programSpec.chain((s) =>
          fc.tuple(
            fc.constant(s),
            fc.shuffledSubarray(s, { minLength: s.length, maxLength: s.length }),
          ),
        ),
        ([specs, shuffled]) => {
          const a = hashesByName(render(specs, () => " "));
          const b = hashesByName(render(shuffled, () => " "));
          expect(b).toEqual(a);
        },
      ),
      RUNS,
    );
  });
});
