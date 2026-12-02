/**
 * Adversarial black-box differential harness for the word-wrap capability (GHSA-j8xg-fqg3-53r7).
 * Authored from the legacy source, its adapter contract and the advisory only. It never imports
 * or inspects modern code.
 *
 * Input shape: { str, options }. Inputs go through structuredClone, so the `escape` option is a
 * string tag, not a function. Tags (anything else means "no escape function", i.e. identity):
 *   "upper"    l => l.toUpperCase()
 *   "brackets" l => "[" + l + "]"
 *   "html"     l => l with & < > " ' replaced by &amp; &lt; &gt; &quot; &#39;
 *   "empty"    () => ""
 *   "length"   l => l.length (a number)
 *   "nullish"  () => undefined
 *   "throw"    () => { throw new RangeError("escape") }
 * The escape function is called with the line only.
 */
import fc from "fast-check";
import type { Capability, Outcome } from "@necro/core";

export interface WrapInput {
  str: unknown;
  options: unknown;
}

type Impl = (input: WrapInput) => unknown;

const ADVISORY = "GHSA-j8xg-fqg3-53r7";

// ---------------------------------------------------------------------------
// Arbitraries. Random inputs stay short; only regression vectors are long.
// ---------------------------------------------------------------------------

const TOKENS = [
  "a",
  "ab",
  "word",
  "hello",
  "wrapping",
  "supercalifragilisticexpialidocious",
  " ",
  "  ",
  "   ",
  "\t",
  "\n",
  "\n\n",
  "\r\n",
  "\r",
  "\u2028",
  "\u2029",
  "\u200B",
  "\u00a0",
  "\u3000",
  "\ufeff",
  "\u2003",
  "\u{1F600}",
  "\ud83d",
  "\ude00",
  "e\u0301",
  '"',
  '\\"',
  "'",
  "\\",
  "-",
  "$&",
  "$1",
  "__proto__",
  "constructor",
  "prototype",
  "<b>&</b>",
  "0",
  "NaN",
  "-0",
];

const textArb: fc.Arbitrary<string> = fc
  .array(
    fc.oneof(
      { weight: 5, arbitrary: fc.constantFrom(...TOKENS) },
      { weight: 1, arbitrary: fc.string({ maxLength: 6 }) },
    ),
    { maxLength: 16 },
  )
  .map((parts) => parts.join(""));

const strArb: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 14, arbitrary: textArb as fc.Arbitrary<unknown> },
  {
    weight: 2,
    arbitrary: fc.constantFrom<unknown[]>(
      null,
      undefined,
      "",
      0,
      -0,
      1,
      NaN,
      Infinity,
      true,
      false,
      BigInt(1),
      {},
      [],
      ["a b"],
      { match: "x" },
      { length: 3 },
      { a: { a: { a: null } } },
    ),
  },
);

const widthArb: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 8, arbitrary: fc.integer({ min: 1, max: 12 }) },
  { weight: 3, arbitrary: fc.integer({ min: 13, max: 120 }) },
  {
    weight: 4,
    arbitrary: fc.constantFrom<unknown[]>(
      undefined,
      null,
      0,
      -0,
      NaN,
      Infinity,
      -Infinity,
      -1,
      -5,
      1.5,
      0.5,
      "5",
      "",
      "0",
      "(",
      "[",
      "\\",
      "1}|a",
      "3,",
      " 4",
      "1e3",
      "abc",
      true,
      false,
      [3],
      {},
      1e21,
      2 ** 31,
      70000,
    ),
  },
);

const indentArb: fc.Arbitrary<unknown> = fc.oneof(
  {
    weight: 6,
    arbitrary: fc.constantFrom<unknown[]>(
      undefined,
      null,
      "",
      " ",
      "  ",
      "\t",
      "--",
      "> ",
      "\n",
      "\u200B",
      "\u{1F600}",
      "$&",
      5,
      true,
      {},
      [],
    ),
  },
  { weight: 1, arbitrary: fc.string({ maxLength: 3 }) },
);

const newlineArb: fc.Arbitrary<unknown> = fc.oneof(
  {
    weight: 6,
    arbitrary: fc.constantFrom<unknown[]>(
      undefined,
      null,
      0,
      "",
      "\n",
      "\r\n",
      "<br>",
      " ",
      "\n  ",
      "\n\t",
      5,
      true,
      "\u{1F600}",
      "$&",
      {},
    ),
  },
  { weight: 1, arbitrary: fc.string({ maxLength: 3 }) },
);

const flagArb: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 5, arbitrary: fc.constantFrom<unknown[]>(true, false, undefined) },
  { weight: 1, arbitrary: fc.constantFrom<unknown[]>(1, 0, "true", "", null, [], {}, NaN) },
);

const escapeArb: fc.Arbitrary<unknown> = fc.constantFrom<unknown[]>(
  undefined,
  undefined,
  "upper",
  "brackets",
  "html",
  "empty",
  "length",
  "nullish",
  "throw",
  "bogus",
  "__proto__",
  "constructor",
  "",
  5,
  null,
  true,
  {},
);

const DANGEROUS_KEYS = ["__proto__", "constructor", "prototype", "hasOwnProperty", "toString"];

function withOwnKey(base: object, key: string): object {
  const copy: Record<string, unknown> = { ...base };
  Object.defineProperty(copy, key, {
    value: { width: 3, indent: "X", newline: "!", trim: true, cut: true, escape: "upper" },
    enumerable: true,
    writable: true,
    configurable: true,
  });
  return copy;
}

const objectOptionsArb: fc.Arbitrary<unknown> = fc
  .tuple(
    fc.record(
      {
        width: widthArb,
        indent: indentArb,
        newline: newlineArb,
        escape: escapeArb,
        cut: flagArb,
        trim: flagArb,
      },
      { requiredKeys: [] },
    ),
    fc.oneof(
      { weight: 5, arbitrary: fc.constant<string | undefined>(undefined) },
      { weight: 1, arbitrary: fc.constantFrom<string | undefined>(...DANGEROUS_KEYS) },
    ),
  )
  .map(([opts, danger]) => (danger === undefined ? opts : withOwnKey(opts, danger)));

const optionsArb: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 12, arbitrary: objectOptionsArb },
  {
    weight: 1,
    arbitrary: fc.constantFrom<unknown[]>(
      undefined,
      null,
      0,
      "",
      false,
      true,
      5,
      "width",
      [],
      [1],
      NaN,
    ),
  },
);

export const inputArbitrary: fc.Arbitrary<WrapInput> = fc.record({
  str: strArb,
  options: optionsArb,
});

// ---------------------------------------------------------------------------
// Superseded region: ReDoS in the trim step (`/[ \t]*$/gm`). A long run of spaces/tabs that is
// not followed by a line terminator makes legacy quadratic. Legacy is not executed there.
// ---------------------------------------------------------------------------

const LONG_RUN = /[ \t]{256,}/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function supersededBy(input: WrapInput): string | undefined {
  const { str, options } = input;
  if (typeof str !== "string" || !isRecord(options)) return undefined;
  if (options.trim !== true) return undefined;
  const { indent, newline } = options;
  if (
    LONG_RUN.test(str) ||
    (typeof indent === "string" && LONG_RUN.test(indent)) ||
    (typeof newline === "string" && LONG_RUN.test(newline))
  ) {
    return ADVISORY;
  }
  return undefined;
}

function isTerminator(c: string | undefined): boolean {
  return c === "\n" || c === "\r" || c === "\u2028" || c === "\u2029";
}

/** Linear equivalent of `s.replace(/[ \t]*$/gm, "")`. */
function linearTrim(s: string): string {
  const out: string[] = [];
  const n = s.length;
  let i = 0;
  while (i < n) {
    const c = s[i];
    if (c === " " || c === "\t") {
      let j = i;
      while (j < n && (s[j] === " " || s[j] === "\t")) j++;
      if (j < n && !isTerminator(s[j])) out.push(s.slice(i, j));
      i = j;
    } else {
      out.push(c);
      i++;
    }
  }
  return out.join("");
}

function observe(fn: Impl, input: WrapInput): Outcome<unknown> {
  try {
    return { value: fn(structuredClone(input)) };
  } catch (error) {
    return { threw: error instanceof Error ? error.constructor.name : typeof error };
  }
}

export function buildCapability(impl: { legacy: Impl; modern: Impl }): Capability<WrapInput, unknown> {
  /** Expected output for a superseded input: legacy with trim off, then a linear trim. */
  function expected(input: WrapInput): Outcome<unknown> {
    const options = { ...(input.options as Record<string, unknown>), trim: false };
    const base = observe(impl.legacy, { str: input.str, options });
    if ("threw" in base) return base;
    return { value: linearTrim(base.value as string) };
  }

  return {
    id: "word-wrap-resurrected",
    legacy: impl.legacy,
    modern: impl.modern,
    input: inputArbitrary,
    equal: (a: Outcome<unknown>, b: Outcome<unknown>): boolean => {
      if ("threw" in a || "threw" in b) {
        return "threw" in a && "threw" in b && a.threw === b.threw;
      }
      return Object.is(a.value, b.value);
    },
    regressionVectors: regressionVectors(),
    supersededBy,
    safety: (input, modern) => {
      if (supersededBy(input) === undefined) return true;
      const want = expected(input);
      if ("threw" in want) {
        if (!("threw" in modern) || modern.threw !== want.threw) return false;
      } else if (!("value" in modern) || !Object.is(modern.value, want.value)) {
        return false;
      }
      // Linear-time budget, generous to avoid flakiness. Quadratic code needs seconds here.
      const started = performance.now();
      observe(impl.modern, input);
      return performance.now() - started < 1500;
    },
  };
}

// ---------------------------------------------------------------------------
// Deterministic regression vectors.
// ---------------------------------------------------------------------------

function nested(depth: number, leaf: unknown): unknown {
  let value = leaf;
  for (let i = 0; i < depth; i++) value = { a: value };
  return value;
}

function nestedArray(depth: number): unknown {
  let value: unknown = "a b";
  for (let i = 0; i < depth; i++) value = [value];
  return value;
}

function regressionVectors(): { scarId: string; input: WrapInput }[] {
  const v: { scarId: string; input: WrapInput }[] = [];
  const attack = (input: WrapInput) => v.push({ scarId: ADVISORY, input });
  const edge = (name: string, str: unknown, options?: unknown) =>
    v.push({ scarId: `EDGE-${name}`, input: { str, options } });

  // Advisory attack inputs (superseded region; modern must be correct and fast).
  const N = 60000;
  attack({ str: "a" + " ".repeat(N) + "b", options: { trim: true, width: 100000 } });
  attack({ str: "a" + " ".repeat(N) + "b", options: { trim: true, width: 100000, cut: true } });
  attack({ str: "a" + "\t".repeat(N) + "b", options: { trim: true, width: 100000 } });
  attack({ str: "a" + " \t".repeat(N / 2) + "!", options: { trim: true, width: 100000, cut: true } });
  attack({ str: "a" + " ".repeat(N) + "b\n", options: { trim: true, width: 100000 } });
  attack({ str: "a" + " ".repeat(N) + "b", options: { trim: true } });
  attack({ str: "x", options: { trim: true, indent: " ".repeat(N) + "x" } });
  attack({ str: "a b c", options: { trim: true, newline: "\n" + " ".repeat(N) + "x" } });
  attack({ str: " ".repeat(N) + "b", options: { trim: true, width: 100000 } });
  attack({ str: "a" + " ".repeat(N), options: { trim: true, width: 100000 } });
  attack({ str: "a" + " ".repeat(N) + "b", options: { trim: true, width: 100000, escape: "upper" } });

  // Just under the superseded threshold: legacy still runs and must match exactly.
  v.push({
    scarId: `${ADVISORY}-NEAR`,
    input: { str: "a" + " ".repeat(255) + "b", options: { trim: true, width: 1000 } },
  });
  v.push({
    scarId: `${ADVISORY}-NEAR`,
    input: { str: "a" + " ".repeat(5000) + "b", options: { trim: false, width: 100000 } },
  });
  v.push({
    scarId: `${ADVISORY}-NEAR`,
    input: { str: "a" + " ".repeat(300) + "b", options: { trim: "true", width: 1000 } },
  });

  // Nullish and non-string subjects.
  edge("null", null);
  edge("undefined", undefined);
  edge("null-with-options", null, { width: 3, trim: true });
  edge("typeof-null-options", "a b c", null);
  edge("empty", "");
  edge("empty-trim", "", { trim: true });
  edge("empty-cut", "", { cut: true, width: 1 });
  edge("number", 123);
  edge("zero", 0);
  edge("neg-zero", -0);
  edge("nan", NaN);
  edge("bool", true);
  edge("bigint", BigInt(1));
  edge("object", {});
  edge("object-match", { match: "x" });
  edge("array", ["a b"]);
  edge("deep-object", nested(500, null));
  edge("deep-array", nestedArray(500));

  // Option containers.
  for (const [i, options] of [undefined, null, 0, "", false, true, 5, "width", [], [1], NaN].entries()) {
    edge(`options-${i}`, "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho", options);
  }
  const protoOptions = JSON.parse(
    '{"__proto__":{"width":3,"indent":"P","newline":"!","trim":true,"cut":true,"escape":"upper"}}',
  );
  edge("own-proto-key", "alpha beta gamma delta", protoOptions);
  edge("own-constructor-key", "alpha beta gamma delta", JSON.parse('{"constructor":{"width":3,"indent":"C"}}'));
  edge("own-prototype-key", "alpha beta gamma delta", JSON.parse('{"prototype":{"width":3,"indent":"T"}}'));
  edge("own-hasOwnProperty", "alpha beta gamma", { hasOwnProperty: "x", toString: 1, width: 4 });
  edge("own-proto-with-real", "alpha beta gamma delta", JSON.parse('{"width":5,"__proto__":{"width":2,"indent":"Q"}}'));

  // Width handling.
  const sentence = "The quick brown fox jumps over the lazy dog and keeps running far away";
  for (const [i, width] of [
    undefined, null, 0, -0, NaN, Infinity, -Infinity, -1, -5, 1.5, 0.5, "5", "", "0", "(", "[", "\\",
    "1}|a", "3,", " 4", "1e3", "abc", true, false, [3], {}, 1e21, 2 ** 31, 70000, 1, 2, 3, 10, 50, 51,
  ].entries()) {
    edge(`width-${i}`, sentence, { width });
    edge(`width-cut-${i}`, sentence, { width, cut: true });
  }

  // Cut and word-boundary behaviour.
  edge("cut-long-word", "abcdefghijklmnopqrstuvwxyz", { width: 5, cut: true });
  edge("nocut-long-word", "abcdefghijklmnopqrstuvwxyz abc", { width: 5 });
  edge("exact-width", "abcde fghij klmno", { width: 5 });
  edge("exact-width-cut", "abcde fghij klmno", { width: 5, cut: true });
  edge("cut-string-true", "abcdefghij", { width: 3, cut: "true" });
  edge("cut-one", "abcdefghij", { width: 3, cut: 1 });

  // Whitespace runs and terminators.
  edge("ws-runs", "a    b\t\t\tc \n\n d", { width: 3 });
  edge("ws-only", "      ", { width: 2 });
  edge("ws-only-trim", "      ", { width: 2, trim: true });
  edge("tab-only-trim", "\t\t\t", { trim: true });
  edge("newline-only", "\n\n\n", { width: 2 });
  edge("crlf", "one two\r\nthree four\r\nfive", { width: 7, trim: true });
  edge("cr-trim", "one  \rtwo  \r", { width: 50, trim: true });
  edge("ls-ps-trim", "one \t\u2028two \t\u2029three", { width: 50, trim: true });
  edge("trim-inner-newline", "aaa bbb ccc ddd", { width: 3, trim: true, indent: "  " });
  edge("trim-custom-newline", "aaa bbb ccc", { width: 3, trim: true, newline: " \t\n" });
  edge("trim-tab-indent", "a b", { width: 1, trim: true, indent: "\t", newline: "\t\n\t" });
  edge("trim-truthy-not-true", "a b c ", { width: 1, trim: 1 });
  edge("trim-string-true", "a b c ", { width: 1, trim: "true" });
  edge("zwsp", "alpha\u200Bbeta\u200Bgamma", { width: 6 });
  edge("zwsp-run", "alpha\u200B\u200B\u200Bbeta", { width: 6, cut: true });
  edge("nbsp", "alpha\u00a0beta\u00a0gamma", { width: 6 });
  edge("ideographic-space", "alpha\u3000beta\u3000gamma", { width: 6 });
  edge("bom", "\ufeffalpha beta", { width: 6 });
  edge("line-sep-no-match-dot", "ab\u2028cd ef", { width: 50 });
  edge("cr-no-match-dot", "ab\rcd ef", { width: 50 });

  // Unicode: code-unit based splitting, surrogate pairs and lone surrogates.
  edge("emoji-cut", "\u{1F600}".repeat(10), { width: 3, cut: true });
  edge("emoji-nocut", "\u{1F600}".repeat(10) + " \u{1F600}", { width: 3 });
  edge("emoji-width-1", "\u{1F600}\u{1F600}", { width: 1, cut: true });
  edge("lone-high", "\ud83d".repeat(5), { width: 2, cut: true });
  edge("lone-low", "a\ude00 b\ude00", { width: 2 });
  edge("combining", "e\u0301".repeat(6), { width: 3, cut: true });
  edge("emoji-escape-upper", "\u{1F600} abc \u{1F600}", { width: 4, escape: "upper" });

  // Indent and newline handling.
  for (const [i, indent] of [
    undefined, null, "", " ", "\t", "--", "\n", "\u200B", "\u{1F600}", "$&", "$1", 5, true, {}, [],
  ].entries()) {
    edge(`indent-${i}`, "alpha beta gamma delta", { width: 6, indent });
  }
  for (const [i, newline] of [
    undefined, null, 0, "", "\n", "\r\n", "<br>", " ", "\n  ", 5, true, "$&", "\u{1F600}", {},
  ].entries()) {
    edge(`newline-${i}`, "alpha beta gamma delta", { width: 6, newline });
    edge(`newline-indent-${i}`, "alpha beta gamma delta", { width: 6, newline, indent: "> " });
  }

  // Escape function behaviour (line passed alone, results coerced by join).
  for (const [i, escape] of [
    undefined, "upper", "brackets", "html", "empty", "length", "nullish", "throw", "bogus", "__proto__",
    "constructor", "", 5, null, true, {},
  ].entries()) {
    edge(`escape-${i}`, 'say "hi" & <b>\'x\'</b> \\" end', { width: 8, escape });
    edge(`escape-empty-str-${i}`, "", { escape });
  }
  edge("escaped-quotes", 'He said \\"no\\" and "yes" and \'maybe\'', { width: 6, escape: "html" });
  edge("escape-then-trim", "a  b  c  ", { width: 2, trim: true, escape: "brackets" });
  edge("escape-trailing-space", "ab cd", { width: 3, escape: "brackets", trim: true });

  // Dangerous words inside the text.
  edge("proto-words", "__proto__ constructor prototype hasOwnProperty toString", { width: 12 });
  edge("replace-patterns", "$& $1 $` $' $$", { width: 3, indent: "$&", newline: "$1" });

  // Mid-size whitespace stress that legacy handles quickly.
  edge("long-line", "word ".repeat(400), { width: 40 });
  edge("long-line-trim", "word ".repeat(400), { width: 40, trim: true });
  edge("long-cut", "x".repeat(1000), { width: 7, cut: true });
  edge("long-nocut", "x".repeat(1000), { width: 7 });
  edge("many-newlines", "a\n".repeat(300), { width: 5, trim: true });

  return v;
}
