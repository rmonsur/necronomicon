/**
 * Black-box differential harness for the JSONSelect match capability.
 * Authored from the public signature match({ selector, document }) -> Json[], the JSONSelect
 * grammar and map.json scars only. It never imports modern code: the CLI and the viewer inject
 * `legacy` and `modern`.
 */
import fc from "fast-check";
import type { Capability, Outcome } from "@necro/core";

export interface MatchInput {
  selector: string;
  document: unknown;
}

type Observed = { ok: unknown } | { error: string };
type Impl = (input: MatchInput) => unknown;

const IDENTS = ["a", "b", "c", "name", "id", "x1", "_k", "ünï"];
const TYPES = ["string", "number", "boolean", "null", "array", "object"];
const KEYS = [...IDENTS, 'a"b', "with space"];

const ident = fc.constantFrom(...IDENTS);
const typeName = fc.constantFrom(...TYPES);

const quotedId = fc.constantFrom(
  '."a"',
  '."name"',
  '."with space"',
  '."a\\"b"',
  '."x1"',
  '."\\u0061"',
);

const comparison = fc
  .tuple(
    fc.constantFrom(">=", "<=", ">", "<", "=", "!=", "*", "+", "-", "/", "%"),
    fc.integer({ min: -1, max: 12 }),
  )
  .map(([op, n]) => `:expr(x ${op} ${n})`);

const scalarSelector = fc.oneof(
  comparison,
  comparison,
  typeName,
  fc.constant("*"),
  ident.map((i) => `.${i}`),
  quotedId,
  fc.tuple(typeName, ident).map(([t, i]) => `${t}.${i}`),
  fc.constantFrom(":root", ":first-child", ":last-child", ":only-child"),
  fc.constantFrom(
    ":nth-child(1)",
    ":nth-child(2)",
    ":nth-child(2n+1)",
    ":nth-child(odd)",
    ":nth-child(even)",
    ":nth-child(-n+2)",
    ":nth-last-child(1)",
    ":nth-last-child(2n)",
    ":nth-last-child(3)",
  ),
  fc.constantFrom(
    ':val("a")',
    ':val("x1")',
    ':val("")',
    ":val(1)",
    ':contains("a")',
    ':contains("")',
  ),
  fc.constantFrom(
    ":expr(x > 3)",
    ":expr(x >= 3)",
    ":expr(x <= 3)",
    ":expr(x < 3)",
    ":expr(x >= 0)",
    ":expr(x = 2)",
    ':expr(x = "a")',
    ":expr(x * 2 = 6)",
    ":expr(x % 2 = 0 && x > 1)",
    ":expr(x < 5 || x >= 10)",
    ':expr(x ^= "a")',
    ':expr(x $= "c")',
    ':expr(x *= "b")',
    ":expr(x != 1)",
    ":expr(x = true)",
    ":expr(x = null)",
    ":expr((x + 1) * 2 = 8)",
    ":expr(1 + 2 * x = 7)",
    ":expr(x)",
    ":expr(2 > 1)",
    ":expr(x >)",
  ),
  fc.constantFrom(
    ":bogus",
    ":nth-child(",
    ":val(x)",
    ".",
    '."abc',
    "",
    "   ",
    ")",
    "(",
    "string string",
  ),
);

const compound = fc
  .tuple(fc.option(typeName, { nil: undefined, freq: 3 }), scalarSelector)
  .map(([t, s]) => (t && !/^[a-z]/.test(s) ? `${t}${s}` : s));

const { selectorArb } = fc.letrec<{ selectorArb: string; has: string }>((tie) => ({
  has: fc.tuple(compound, tie("selectorArb")).map(([c, s]) => `${c}:has(${s})`),
  selectorArb: fc.oneof(
    { weight: 8, arbitrary: compound },
    { weight: 3, arbitrary: tie("has") },
    {
      weight: 4,
      arbitrary: fc
        .tuple(compound, fc.constantFrom(" ", " > ", " ~ ", ", ", ","), compound)
        .map(([a, op, b]) => `${a}${op}${b}`),
    },
    {
      weight: 2,
      arbitrary: fc
        .tuple(
          compound,
          fc.constantFrom(" ", " > "),
          compound,
          fc.constantFrom(" ", " > ", ", "),
          compound,
        )
        .map(([a, o1, b, o2, c]) => `${a}${o1}${b}${o2}${c}`),
    },
    {
      weight: 1,
      arbitrary: fc.stringOf(fc.constantFrom(...' .:()>~,*"-\\ax1'.split("")), { maxLength: 10 }),
    },
  ),
}));

const scalar = fc.oneof(
  fc.constant(null),
  fc.boolean(),
  fc.integer({ min: -3, max: 12 }),
  fc.constantFrom(0.5, -0, 1e3),
  fc.constantFrom("", "a", "abc", "hello world", "x1", "ab"),
);

const documentArb: fc.Arbitrary<unknown> = fc.letrec<{ doc: unknown }>((tie) => ({
  doc: fc.oneof(
    { weight: 2, arbitrary: scalar },
    { weight: 3, arbitrary: fc.array(tie("doc"), { maxLength: 5 }) },
    {
      weight: 4,
      arbitrary: fc.dictionary(
        fc.oneof(
          { weight: 600, arbitrary: fc.constantFrom(...IDENTS) },
          { weight: 40, arbitrary: fc.constantFrom(...KEYS) },
          { weight: 1, arbitrary: fc.constant("hasOwnProperty") },
        ),
        tie("doc"),
        {
          maxKeys: 5,
        },
      ),
    },
  ),
})).doc;

function ownsKey(value: unknown, key: string): boolean {
  if (Array.isArray(value)) return value.some((v) => ownsKey(v, key));
  if (value !== null && typeof value === "object") {
    return Object.keys(value).some(
      (k) => k === key || ownsKey((value as Record<string, unknown>)[k], key),
    );
  }
  return false;
}

/** Legacy calls obj.hasOwnProperty(k), so documents that own that key crash it (scar HASOWN-KEY). */
function supersededBy(input: MatchInput): string | undefined {
  return ownsKey(input.document, "hasOwnProperty") ? "HASOWN-KEY" : undefined;
}

function observe(fn: Impl, input: MatchInput): Observed {
  try {
    return { ok: fn(input) };
  } catch (error) {
    return {
      error:
        error instanceof Error ? `${error.name}: ${error.message}` : `thrown: ${String(error)}`,
    };
  }
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a).sort();
  const kb = Object.keys(b).sort();
  if (ka.length !== kb.length || ka.some((k, i) => k !== kb[i])) return false;
  return ka.every((k) =>
    deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
  );
}

export function buildCapability(impl: {
  legacy: Impl;
  modern: Impl;
}): Capability<MatchInput, Observed> {
  return {
    id: "jsonselect-resurrected",
    legacy: (input) => observe(impl.legacy, input),
    modern: (input) => observe(impl.modern, input),
    input: fc.record({ selector: selectorArb, document: documentArb }),
    equal: (a: Outcome<Observed>, b: Outcome<Observed>): boolean =>
      "value" in a && "value" in b && deepEqual(a.value, b.value),
    regressionVectors: [
      {
        scarId: "TYPEOF-NULL",
        input: { selector: "object", document: { a: null, b: { c: null } } },
      },
      { scarId: "TYPEOF-NULL", input: { selector: "null", document: [null, { a: null }] } },
      { scarId: "ESCAPED-QUOTE", input: { selector: '."a\\"b"', document: { 'a"b': 1, a: 2 } } },
      { scarId: "HASOWN-KEY", input: { selector: "*", document: { hasOwnProperty: 1, a: 2 } } },
    ],
    supersededBy,
    safety: (_input, out) =>
      "value" in out && !("error" in out.value && /is not a function/.test(out.value.error)),
  };
}
