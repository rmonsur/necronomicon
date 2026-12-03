/**
 * Black-box differential harness for the nth-check capability (legacy 1.0.2).
 * Authored from the legacy public API (nthCheck(formula), nthCheck.parse, nthCheck.compile) and
 * advisory GHSA-rp65-9cf3-cjxr (ReDoS in the parse regex) only. It never imports modern code.
 *
 * Input shapes accepted by run(input):
 *   { kind: "check", formula, positions }  -> { parsed: [a, b], matches: boolean[] }
 *   { kind: "compile", parsed, positions } -> { matches: boolean[] }
 * `matches[i]` is the compiled predicate applied to `positions[i]`.
 */
import fc from "fast-check";
import type { Capability, Outcome } from "@necro/core";

export type NthInput =
  | { kind: "check"; formula: unknown; positions: number[] }
  | { kind: "compile"; parsed: [number, number]; positions: number[] };

type Impl = (input: NthInput) => unknown;
type Observed = { ok: { parsed?: number[]; matches: boolean[] } } | { error: string };

/** Scar ids for CVEs are the CVE id (advisory GHSA-rp65-9cf3-cjxr aliases CVE-2021-3803). */
const ATTACK_ID = "CVE-2021-3803";
const EDGE_ID = ATTACK_ID;
/** Formulas longer than this are in the superseded region; legacy is never run on them. */
const SUPERSEDED_MIN_LENGTH = 1000;

// ---------- arbitraries (all random inputs stay short) ----------

const SIGNS = ["", "+", "-"];
const WS = ["", " ", "  ", "\t", "\n", "\r\n", "\u00a0", "\u2003", "\u2028", "\ufeff", "     "];

const wsRun = fc
  .array(fc.constantFrom(" ", "\t", "\n", "\u00a0", "\u2003", "\u2028", "\ufeff"), { maxLength: 60 })
  .map((a) => a.join(""));

const digits = fc.oneof(
  fc.nat({ max: 120 }).map(String),
  fc.constantFrom("0", "00", "007", "9".repeat(16), "9".repeat(25), "1" + "0".repeat(30)),
);

const structured = fc
  .tuple(
    fc.constantFrom(...WS),
    fc.constantFrom(...SIGNS),
    fc.oneof(digits, fc.constant("")),
    fc.constantFrom("n", "N", "n", ""),
    fc.oneof(fc.constantFrom(...WS), wsRun),
    fc.constantFrom(...SIGNS),
    fc.oneof(fc.constantFrom(...WS), wsRun),
    fc.oneof(digits, fc.constant("")),
    fc.constantFrom(...WS),
  )
  .map((p) => p.join(""));

const ALPHABET = [
  "0", "1", "2", "9", "n", "N", "+", "-", " ", "\t", "\n", "\u00a0", "\u2028", "\ufeff",
  "\u180e", "\u200b", "e", "v", "o", "d", "E", "O", "!", "'", '"', "\\", "\\'", '\\"',
  "٣", "１", "😀", "\ud800", "\udc00", "\u0130", "\u212a", "n\u0307", ".", "e3", "_", "(", ")",
];
const noisy = fc
  .array(fc.constantFrom(...ALPHABET), { maxLength: 14 })
  .map((a) => a.join(""));

const KEYWORDS = [
  "even", "odd", "EVEN", "ODD", "Even", "Odd", " even ", "\todd\n", "ev en", "evenn", "eve", "od", "odd+1",
  "even\u0000", "\u212aeven",
];

const POISON = [
  "__proto__", "constructor", "prototype", "toString", "hasOwnProperty", "valueOf",
  "constructor.prototype", "{}", "[]", "null", "undefined", "NaN", "Infinity", "-Infinity",
  "true", "0x10", "1e3n", "1e3", "2n+1e3", "n+n", "nn", "2nn", "2n+", "2n-", "+", "-", "--1", "+-1",
  "2n++1", "2n+-1", "- 1", "+ 1", "n - 1", "-n+3", "+n", "-n", "n", "N", "0n", "-0n", "+0n", "0n+0",
  "-0n-0", "-0n+0", "0", "-0", "+0", "00", "", " ", "   ", "\t\n", "1", "-1", "2n 1", "2n \n1",
  "2 n", "2n+1 ", " 2n+1", "2n + 1", "2n +1", "2n+ 1", "2n  -  1", "n5", "5n", "5n5", "n 5",
  "\"2n+1\"", "'2n+1'", "2n+\\'1", "2n+1\\", "2n+1\u0000", "2n+\u0661", "\uff12n+1", "2n+1😀",
  "😀", "😀n", "2n😀1", "9007199254740993n", "9007199254740993", "-9007199254740993n+9007199254740993",
  "99999999999999999999999n+99999999999999999999999", "0".repeat(30) + "5n",
  "2147483648n+2147483648", "4294967296n", "1" + "0".repeat(400), "1" + "0".repeat(400) + "n",
  "-" + "1" + "0".repeat(400) + "n+1",
];

const formulaString = fc.oneof(
  { weight: 10, arbitrary: structured },
  { weight: 5, arbitrary: noisy },
  { weight: 3, arbitrary: fc.constantFrom(...KEYWORDS) },
  { weight: 6, arbitrary: fc.constantFrom(...POISON) },
  { weight: 1, arbitrary: fc.string({ maxLength: 12 }) },
  {
    // Quadratic-but-short attack shapes: legacy stays fast because the whitespace run is small.
    weight: 2,
    arbitrary: fc
      .tuple(
        fc.constantFrom("2n", "n", "-n", "+", "-", "1", "2n+", "2n-"),
        fc.nat({ max: 80 }),
        fc.constantFrom("!", "x", "n", "+", "-", "", "1", "\u200b"),
      )
      .map(([head, count, tail]) => head + " ".repeat(count) + tail),
  },
);

const nonString: fc.Arbitrary<unknown> = fc.constantFrom(
  null, undefined, 0, -0, 1, NaN, Infinity, true, false, {}, [], ["2n+1"], { trim: 1 }, { toString: 1 },
  { __proto__: null }, { constructor: "n" },
);

const formula: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 24, arbitrary: formulaString },
  { weight: 1, arbitrary: nonString },
);

const positionValue = fc.oneof(
  { weight: 6, arbitrary: fc.integer({ min: -3, max: 40 }) },
  {
    weight: 2,
    arbitrary: fc.constantFrom(
      0, -0, 1, 2, NaN, Infinity, -Infinity, 0.5, 1.5, -1.5, -1, 2 ** 31, 2 ** 32, 2 ** 53,
      -(2 ** 53), Number.MAX_VALUE, -Number.MAX_VALUE, Number.MIN_VALUE, 1e21,
    ),
  },
  { weight: 1, arbitrary: fc.double({ min: -100, max: 100 }) },
);
const positions = fc.array(positionValue, { minLength: 1, maxLength: 12 });

const coefficient = fc.oneof(
  { weight: 5, arbitrary: fc.integer({ min: -6, max: 6 }) },
  {
    weight: 2,
    arbitrary: fc.constantFrom(
      0, -0, 1, -1, 2, -2, NaN, Infinity, -Infinity, 0.5, -0.5, 1.5, -1.5, 2.5, 2 ** 31, -(2 ** 31),
      2 ** 53, -(2 ** 53), Number.MAX_VALUE, Number.MIN_VALUE, 1e21,
    ),
  },
);

const inputArb: fc.Arbitrary<NthInput> = fc.oneof(
  {
    weight: 4,
    arbitrary: fc
      .tuple(formula, positions)
      .map(([f, p]): NthInput => ({ kind: "check", formula: f, positions: p })),
  },
  {
    weight: 2,
    arbitrary: fc
      .tuple(fc.tuple(coefficient, coefficient), positions)
      .map(([pair, p]): NthInput => ({ kind: "compile", parsed: [pair[0], pair[1]], positions: p })),
  },
);

// ---------- superseded region (GHSA-rp65-9cf3-cjxr) ----------

function supersededBy(input: NthInput): string | undefined {
  return input.kind === "check" &&
    typeof input.formula === "string" &&
    input.formula.length > SUPERSEDED_MIN_LENGTH
    ? ATTACK_ID
    : undefined;
}

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= "0" && c <= "9";
const isSpace = (c: string | undefined): boolean => c !== undefined && /\s/.test(c);

/** Linear-time reference for the nth grammar. Returns [a, b], or null when the formula is invalid. */
function referenceParse(raw: string): [number, number] | null {
  const s = raw.trim().toLowerCase();
  if (s === "even") return [2, 0];
  if (s === "odd") return [2, 1];
  let i = 0;
  let a = 0;
  let j = 0;
  if (s[j] === "+" || s[j] === "-") j++;
  while (isDigit(s[j])) j++;
  if (s[j] === "n") {
    const token = s.slice(0, j + 1);
    a = parseInt(token, 10);
    if (Number.isNaN(a)) a = token[0] === "-" ? -1 : 1;
    i = j + 1;
  }
  while (isSpace(s[i])) i++;
  if (i === s.length) return [a, 0];
  let sign = "";
  if (s[i] === "+" || s[i] === "-") {
    sign = s[i] as string;
    i++;
  }
  while (isSpace(s[i])) i++;
  const start = i;
  while (isDigit(s[i])) i++;
  if (i === start || i !== s.length) return null;
  return [a, parseInt(sign + s.slice(start), 10)];
}

// ---------- observation and comparison ----------

function observe(fn: Impl, input: NthInput): Observed {
  try {
    const out = fn(input) as { parsed?: number[]; matches: boolean[] };
    return { ok: out };
  } catch (error) {
    return { error: error instanceof Error ? error.name : String(error) };
  }
}

function sameList(a: unknown, b: unknown): boolean {
  if (!Array.isArray(a) || !Array.isArray(b)) return a === b;
  return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
}

function sameObserved(a: Observed, b: Observed): boolean {
  if ("error" in a || "error" in b) {
    return "error" in a && "error" in b && a.error === b.error;
  }
  const keysA = Object.keys(a.ok).sort().join(",");
  const keysB = Object.keys(b.ok).sort().join(",");
  return (
    keysA === keysB &&
    sameList(a.ok.parsed, b.ok.parsed) &&
    sameList(a.ok.matches, b.ok.matches)
  );
}

// ---------- regression vectors ----------

const P = [0, 1, 2, 3, 4, 5, -0, -1, NaN, Infinity];

function check(f: unknown, positions: number[] = P): NthInput {
  return { kind: "check", formula: f, positions };
}

const sp = (n: number): string => " ".repeat(n);

const regressionVectors: { scarId: string; input: NthInput }[] = [
  // Advisory proof of concept: "2n" + spaces + "!" (invalid, must throw quickly).
  { scarId: ATTACK_ID, input: check("2n" + sp(10000) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + sp(50000) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + sp(100000) + "!") },
  // Same pattern at the largest size where legacy still runs, so legacy and modern are compared.
  { scarId: ATTACK_ID, input: check("2n" + sp(900) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + sp(500) + "-" + sp(400) + "!") },
  // Overlapping adjacency variants around the sub-pattern \s*(?:([+-]?)\s*(\d+))?
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "+" + sp(20000) + "!") },
  { scarId: ATTACK_ID, input: check("-n" + sp(20000) + "-" + sp(20000) + "x") },
  { scarId: ATTACK_ID, input: check(sp(5000) + "2n" + sp(20000) + "!" + sp(5000)) },
  { scarId: ATTACK_ID, input: check("+" + sp(20000) + "!") },
  { scarId: ATTACK_ID, input: check(sp(20000) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + "\t".repeat(20000) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + "\n".repeat(20000) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + "\u00a0".repeat(20000) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + "\u2028".repeat(20000) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + "\ufeff".repeat(20000) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + " \t".repeat(10000) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "\u200b") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "n") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "1!") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "+1!") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "😀") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "\ud800") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "\\") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "'\"") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "__proto__") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "constructor") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "\n1") },
  // Long inputs that are VALID must still parse (the fix must not reject long whitespace).
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "+" + sp(20000) + "1") },
  { scarId: ATTACK_ID, input: check("2n" + sp(20000) + "1") },
  { scarId: ATTACK_ID, input: check("-n" + sp(20000) + "-" + sp(20000) + "3") },
  { scarId: ATTACK_ID, input: check("n" + sp(20000)) },
  { scarId: ATTACK_ID, input: check(sp(20000) + "even" + sp(20000)) },
  { scarId: ATTACK_ID, input: check(sp(20000) + "ODD" + sp(20000)) },
  { scarId: ATTACK_ID, input: check(sp(20000)) },
  { scarId: ATTACK_ID, input: check("+" + sp(20000) + "7") },
  { scarId: ATTACK_ID, input: check("-" + sp(20000) + "7") },
  { scarId: ATTACK_ID, input: check("1".repeat(5000) + "n") },
  { scarId: ATTACK_ID, input: check("1".repeat(5000) + "n+" + "1".repeat(5000)) },
  { scarId: ATTACK_ID, input: check("1".repeat(5000) + "!") },
  { scarId: ATTACK_ID, input: check("+".repeat(5000)) },
  { scarId: ATTACK_ID, input: check("n".repeat(5000)) },
  { scarId: ATTACK_ID, input: check("0".repeat(5000) + "n+" + "0".repeat(5000)) },
  // Boundary: length exactly at and just below the superseded threshold (legacy runs on these).
  { scarId: ATTACK_ID, input: check("2n" + sp(SUPERSEDED_MIN_LENGTH - 3) + "!") },
  { scarId: ATTACK_ID, input: check("2n" + sp(SUPERSEDED_MIN_LENGTH - 3) + "+1") },
  { scarId: ATTACK_ID, input: check("2n" + sp(SUPERSEDED_MIN_LENGTH - 2) + "+1") },
  // Classic edge cases, deterministic (filed under the same scar; no other scar exists).
  { scarId: EDGE_ID, input: check("") },
  { scarId: EDGE_ID, input: check("   ") },
  { scarId: EDGE_ID, input: check("even") },
  { scarId: EDGE_ID, input: check("  EvEn ") },
  { scarId: EDGE_ID, input: check("odd") },
  { scarId: EDGE_ID, input: check("-0n") },
  { scarId: EDGE_ID, input: check("-0n-0") },
  { scarId: EDGE_ID, input: check("+n") },
  { scarId: EDGE_ID, input: check("-n+3") },
  { scarId: EDGE_ID, input: check("0n+0") },
  { scarId: EDGE_ID, input: check("- 1") },
  { scarId: EDGE_ID, input: check("2n + 1") },
  { scarId: EDGE_ID, input: check("2n+\n1") },
  { scarId: EDGE_ID, input: check("2n+1\n") },
  { scarId: EDGE_ID, input: check("\u180e2n") },
  { scarId: EDGE_ID, input: check("\u200b2n") },
  { scarId: EDGE_ID, input: check("\ufeff2n+1\ufeff") },
  { scarId: EDGE_ID, input: check("\u212an") },
  { scarId: EDGE_ID, input: check("N") },
  { scarId: EDGE_ID, input: check("2N+1") },
  { scarId: EDGE_ID, input: check("\u0661n") },
  { scarId: EDGE_ID, input: check("😀") },
  { scarId: EDGE_ID, input: check("2n+1😀") },
  { scarId: EDGE_ID, input: check("__proto__") },
  { scarId: EDGE_ID, input: check("constructor") },
  { scarId: EDGE_ID, input: check("prototype") },
  { scarId: EDGE_ID, input: check("9007199254740993n+9007199254740993") },
  { scarId: EDGE_ID, input: check("1" + "0".repeat(400) + "n") },
  { scarId: EDGE_ID, input: check("-" + "1" + "0".repeat(400) + "n+1") },
  { scarId: EDGE_ID, input: check("\"2n+1\"") },
  { scarId: EDGE_ID, input: check("2n+\\'1") },
  { scarId: EDGE_ID, input: check(null) },
  { scarId: EDGE_ID, input: check(undefined) },
  { scarId: EDGE_ID, input: check(0) },
  { scarId: EDGE_ID, input: check(-0) },
  { scarId: EDGE_ID, input: check(NaN) },
  { scarId: EDGE_ID, input: check({}) },
  { scarId: EDGE_ID, input: check([]) },
  { scarId: EDGE_ID, input: check(["2n+1"]) },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [0, 0], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [-0, 1], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [0, -1], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [-1, 0], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [1, 0], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [1, 3], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [2, -3], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [-3, 7], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [-3, -7], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [NaN, 1], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [2, NaN], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [Infinity, 1], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [-Infinity, 1], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [2.5, 3], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [2, 1.5], positions: P } },
  { scarId: EDGE_ID, input: { kind: "compile", parsed: [2 ** 53, 2 ** 53], positions: P } },
];

// ---------- capability ----------

export function buildCapability(impl: {
  legacy: Impl;
  modern: Impl;
}): Capability<NthInput, Observed> {
  return {
    id: "nth-check-resurrected",
    legacy: (input) => observe(impl.legacy, input),
    modern: (input) => observe(impl.modern, input),
    input: inputArb,
    equal: (a: Outcome<Observed>, b: Outcome<Observed>): boolean =>
      "value" in a && "value" in b && sameObserved(a.value, b.value),
    regressionVectors,
    supersededBy,
    safety: (input, modern) => {
      if (input.kind !== "check" || typeof input.formula !== "string") return true;
      if (!("value" in modern)) return false;
      const observed = modern.value;

      // Modern must stay fast on adversarial whitespace runs (generous budget to avoid flakiness).
      const started = performance.now();
      try {
        impl.modern(input);
      } catch {
        // A thrown error (e.g. SyntaxError for an invalid formula) is an ordinary outcome.
      }
      if (performance.now() - started > 250) return false;

      const expected = referenceParse(input.formula);
      if (expected === null) {
        return "error" in observed && observed.error === "SyntaxError";
      }
      if (!("ok" in observed)) return false;
      const { parsed, matches } = observed.ok;
      return (
        sameList(parsed, expected) &&
        Array.isArray(matches) &&
        matches.length === input.positions.length &&
        matches.every((m) => typeof m === "boolean")
      );
    },
  };
}

export const inputArbitrary = inputArb;
