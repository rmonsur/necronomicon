/**
 * Black-box differential harness for d3-color@1.4.1 (GHSA-36jr-mh4h-2g58, ReDoS in the colour parser).
 * Authored from the legacy source, the adapter contract and the advisory only. It never imports or
 * reads modern code.
 *
 * Input contract (the modern `run` must accept exactly this and return the same shape as the adapter):
 *   { fn, args, from?, ops }
 *     fn:   "color" | "rgb" | "hsl" | "lab" | "lch" | "hcl" | "gray" | "cubehelix"
 *     args: spread into the factory, so arguments.length is observable (rgb(x) converts, rgb(x, y, z) builds).
 *     from: optional { fn, args }; when present, `args` is ignored and the value is fn(factory(...from.args)).
 *     ops:  [{ method, args }], each applied independently as value[method](...args).
 *   Output: { value: Snap, ops: Snap[] } where
 *     Snap = { t: "null" } | { t: "prim", v } | { t: "color", kind, own }
 *     kind = "rgb" | "hsl" | "lab" | "hcl" | "cubehelix" | "other" (instanceof of the public factory)
 *     own  = [[key, value]] of Object.keys(obj), sorted by default code-unit order.
 *   A throw anywhere in run() is compared by error constructor name.
 */
import fc from "fast-check";
import type { Capability, Outcome } from "@necro/core";

type Fn = "color" | "rgb" | "hsl" | "lab" | "lch" | "hcl" | "gray" | "cubehelix";

export interface Construct {
  fn: Fn;
  args: unknown[];
}
export interface Op {
  method: string;
  args: unknown[];
}
export interface ColorInput {
  fn: Fn;
  args: unknown[];
  from?: Construct;
  ops: Op[];
}

type Impl = (input: ColorInput) => unknown;
type Observed = { ok: unknown } | { error: string };

const SCAR = "GHSA-36jr-mh4h-2g58";
const FNS: Fn[] = ["color", "rgb", "hsl", "lab", "lch", "hcl", "gray", "cubehelix"];

// ---------------------------------------------------------------------------------------------
// Scalars (numbers and coercion hazards)
// ---------------------------------------------------------------------------------------------

const EDGE_NUMBERS = [
  0, -0, 1, -1, 0.5, -0.5, 0.7, 1 / 0.7, 50, 100, 254.5, 255, 255.5, 256, 359.999, 360, -360, 720,
  1e-7, 1e21, 1e308, -1e308, 5e-324, Number.MAX_SAFE_INTEGER, NaN, Infinity, -Infinity,
];

const WEIRD_SCALARS: unknown[] = [
  null,
  undefined,
  true,
  false,
  "",
  " ",
  "12",
  " 7 ",
  "1e2",
  "0x1f",
  "abc",
  "Infinity",
  "-0",
  "\u0663",
  "1,5",
  "red",
  "#f00",
  "rgb(1,2,3)",
  "\u{1F600}",
  [],
  [5],
  ["5"],
  [1, 2],
  {},
];

const HOSTILE_KEYS = [
  "__proto__",
  "constructor",
  "prototype",
  "toString",
  "valueOf",
  "hasOwnProperty",
  "r",
  "opacity",
  "0",
  "length",
];

const SIMPLE_VALUES: unknown[] = [1, "x", null, undefined, {}, [], NaN, true, -0];

function fromEntries(entries: [string, unknown][]): Record<string, unknown> {
  // Object.fromEntries defines own data properties, so "__proto__" stays an own key.
  return Object.fromEntries(entries);
}

/** Arrays unwrap through String() ([[5]] -> "5"); objects become "[object Object]". */
const nested = fc
  .tuple(fc.nat({ max: 60 }), fc.constantFrom<unknown>(5, "7", NaN, null, "red", 0.5))
  .map(([depth, leaf]) => {
    let v: unknown = leaf;
    for (let i = 0; i < depth; i++) v = i % 3 === 2 ? { k: v } : [v];
    return v;
  });

const hostileObject = fc
  .array(fc.tuple(fc.constantFrom(...HOSTILE_KEYS), fc.constantFrom(...SIMPLE_VALUES)), {
    maxLength: 3,
  })
  .map((entries) => fromEntries(entries as [string, unknown][]));

const scalar: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 6, arbitrary: fc.constantFrom<unknown>(...EDGE_NUMBERS) },
  { weight: 5, arbitrary: fc.integer({ min: -400, max: 800 }) },
  { weight: 3, arbitrary: fc.double({ min: -2, max: 2, noNaN: true }) },
  { weight: 3, arbitrary: fc.double({ min: -1000, max: 1000, noNaN: true }) },
  { weight: 3, arbitrary: fc.constantFrom<unknown>(...WEIRD_SCALARS) },
  { weight: 1, arbitrary: nested },
  { weight: 1, arbitrary: hostileObject },
);

// ---------------------------------------------------------------------------------------------
// Colour strings (kept short; only the advisory vectors are long)
// ---------------------------------------------------------------------------------------------

const ws = fc.constantFrom("", "", "", " ", "  ", "\t", "\n", "\u00a0", "\ufeff", "\u2028");
const pad = (a: fc.Arbitrary<string>): fc.Arbitrary<string> =>
  fc.tuple(ws, a, ws).map(([l, v, r]) => l + v + r);

const cleanInt = fc.integer({ min: -20, max: 300 }).map(String);
const cleanNum = fc.oneof(
  cleanInt,
  fc.double({ min: 0, max: 1, noNaN: true }).map(String),
  fc.constantFrom("0.5", ".5", "5.", "1e2", "1E-2", "+.5", "-.5e+1", "00.50"),
);
const cleanPct = cleanNum.map((n) => `${n}%`);

const intTok = fc.oneof(
  cleanInt,
  fc.constantFrom("+0", "-0", "+5", "007", "256", "1e2", "1.5", "", "\u0663", "\uff11", "-", "+"),
);
const numTok = fc.oneof(
  cleanNum,
  fc.constantFrom(".", "-", "+", "1e", "e1", "1e400", "-1e400", "0.0000001", "NaN", "inf", "1..2"),
);
const pctTok = fc.oneof(
  cleanPct,
  cleanNum,
  fc.constantFrom("%", "5%%", "50 %", "1e2%", ".%", "-%"),
);
const anyTok = fc.oneof(intTok, numTok, pctTok);

const PREFIXES = [
  "rgb(", "rgb(", "rgb(", "rgba(", "rgba(", "hsl(", "hsl(", "hsla(", "hsla(",
  "RGB(", "Rgba(", "HSLA(", "rgb (", "rgb", "rgb((", "hsl",
];
const SUFFIXES = [")", ")", ")", ")", ")", " )", ")  ", "", "))", ")x", ")\n", "\u2028)"];
const SEPS = [",", ",", ",", ",", "", " ", ",,", ", ", "/", ";"];

const looseFunc = fc
  .tuple(
    fc.constantFrom(...PREFIXES),
    fc.array(pad(anyTok), { maxLength: 5 }),
    fc.constantFrom(...SEPS),
    fc.constantFrom(...SUFFIXES),
  )
  .map(([p, toks, sep, suf]) => p + toks.join(sep) + suf);

const goodFunc = fc.oneof(
  fc
    .tuple(pad(cleanInt), pad(cleanInt), pad(cleanInt))
    .map(([r, g, b]) => `rgb(${r},${g},${b})`),
  fc
    .tuple(pad(cleanPct), pad(cleanPct), pad(cleanPct))
    .map(([r, g, b]) => `rgb(${r},${g},${b})`),
  fc
    .tuple(pad(cleanInt), pad(cleanInt), pad(cleanInt), pad(cleanNum))
    .map(([r, g, b, a]) => `rgba(${r},${g},${b},${a})`),
  fc
    .tuple(pad(cleanPct), pad(cleanPct), pad(cleanPct), pad(cleanNum))
    .map(([r, g, b, a]) => `rgba(${r},${g},${b},${a})`),
  fc
    .tuple(pad(cleanNum), pad(cleanPct), pad(cleanPct))
    .map(([h, s, l]) => `hsl(${h},${s},${l})`),
  fc
    .tuple(pad(cleanNum), pad(cleanPct), pad(cleanPct), pad(cleanNum))
    .map(([h, s, l, a]) => `hsla(${h},${s},${l},${a})`),
  fc
    .tuple(fc.integer({ min: -720, max: 720 }), fc.integer({ min: -10, max: 110 }), fc.integer({ min: -10, max: 110 }))
    .map(([h, s, l]) => `hsl(${h}, ${s}%, ${l}%)`),
);

const hexText = fc
  .tuple(
    fc.constantFrom("#", "#", "#", ""),
    fc.array(fc.constantFrom(..."0123456789abcdefABCDEFgG ".split("")), { maxLength: 10 }),
  )
  .map(([h, d]) => h + d.join(""));

const NAMES = [
  "red", "green", "blue", "black", "white", "transparent", "gray", "grey", "darkgrey",
  "darkslategray", "lightgoldenrodyellow", "rebeccapurple", "aliceblue", "yellowgreen", "khaki",
  "tan", "teal", "navy", "orange", "orangered", "pink", "plum", "salmon", "snow", "wheat",
  "whitesmoke", "mediumspringgreen", "cornflowerblue", "RED", "Red", "  red  ", "TRANSPARENT",
  "\u212ahaki", "\u0130ndigo", "redd", "re d", "gr\u00e9y",
];

const WEIRD_TEXT = [
  "", " ", "#", "#ffff", "#12345", "#1234567", "#12345678", "#FFF", "#ffF000", "#ggg",
  "__proto__", "constructor", "prototype", "toString", "valueOf", "hasOwnProperty",
  "hasownproperty", "isPrototypeOf", "undefined", "null", "NaN", "[object Object]",
  "red\u0000", "\u0000red", "\u{1F600}", "\ud83d", "\ude00red", "red\u{1F600}",
  "rgb(1,2,3)\n", "rgb(1,2,3)\"", "rgb(1,2,3)\\", "\"red\"", "'red'", "\\u0072ed", "rgb(\\s*1,2,3)",
  "rgba(0,0,0,0)", "rgba(255,0,0,-1)", "rgba(1,2,3,.5)", "rgba(1,2,3,1e-400)", "rgb(1e3,-1e3,0)",
  "rgb(0,0,0,0)", "rgba(0,0,0)", "hsl(nan, 50%, 50%)", "hsl(360, 100%, 100%)", "hsl(-120,100%,50%)",
  "hsla(120, 50%, 50%, 0)", "hsla(0,0%,0%,0.5)", "hsl(0, 0%, 0%)", "hsl(1e400, 50%, 50%)",
  "rgb(-0,-0,-0)", "rgb(+0,+0,+0)", "rgb( 1 , 2 , 3 )", "rgb(1 2 3)", "rgb(1,2,3,)",
  "rgb(\uff11,2,3)", "rgb(1\u00a0,2,3)", "rgb(\u2028 1,2,3)",
];

const randomShort = fc.string({ maxLength: 12 });
const uniText = fc
  .array(
    fc.constantFrom("a", "R", "#", "(", ")", "%", ",", " ", "\u00df", "\u0131", "\u0130", "\u212a",
      "\u017f", "\u{1F600}", "\ud83d", "\ude00", "\u0000", "\\", "\"", "\u2028", "\ufeff"),
    { maxLength: 6 },
  )
  .map((a) => a.join(""));

const colorText: fc.Arbitrary<string> = fc.oneof(
  { weight: 6, arbitrary: goodFunc },
  { weight: 5, arbitrary: looseFunc },
  { weight: 4, arbitrary: pad(hexText) },
  { weight: 4, arbitrary: pad(fc.constantFrom(...NAMES)) },
  { weight: 4, arbitrary: fc.constantFrom(...WEIRD_TEXT) },
  { weight: 1, arbitrary: randomShort },
  { weight: 1, arbitrary: uniText },
);

// ---------------------------------------------------------------------------------------------
// Constructor arguments and operations
// ---------------------------------------------------------------------------------------------

const constructArgs: fc.Arbitrary<unknown[]> = fc.oneof(
  { weight: 3, arbitrary: fc.array(scalar, { maxLength: 5 }) },
  { weight: 5, arbitrary: fc.tuple(scalar, scalar, scalar).map((a) => [...a]) },
  { weight: 3, arbitrary: fc.tuple(scalar, scalar, scalar, scalar).map((a) => [...a]) },
  { weight: 3, arbitrary: fc.tuple(colorText).map((a) => [...a]) },
  { weight: 2, arbitrary: fc.tuple(scalar).map((a) => [...a]) },
  { weight: 2, arbitrary: fc.tuple(scalar, scalar).map((a) => [...a]) },
  { weight: 1, arbitrary: fc.constant<unknown[]>([]) },
);

const fnArb = fc.constantFrom<Fn>(...FNS);

const channels: fc.Arbitrary<unknown> = fc.oneof(
  {
    weight: 4,
    arbitrary: fc
      .array(
        fc.tuple(
          fc.constantFrom("r", "g", "b", "h", "s", "l", "c", "a", "opacity", "extra", "0",
            "__proto__", "constructor", "toString"),
          scalar,
        ),
        { maxLength: 4 },
      )
      .map((e) => fromEntries(e as [string, unknown][])),
  },
  { weight: 1, arbitrary: fc.constantFrom<unknown>(null, undefined, "ab", 5, [], [1, 2], true) },
);

const PLAIN_METHODS = [
  "displayable", "formatHex", "hex", "formatHsl", "formatRgb", "toString", "rgb", "copy", "valueOf",
  "nonexistent", "__proto__",
];

const opArb: fc.Arbitrary<Op> = fc.oneof(
  { weight: 5, arbitrary: fc.constantFrom(...PLAIN_METHODS).map((method) => ({ method, args: [] })) },
  {
    weight: 4,
    arbitrary: fc
      .tuple(fc.constantFrom("brighter", "darker"), fc.oneof(fc.constant<unknown[]>([]), fc.tuple(scalar).map((a) => [...a])))
      .map(([method, args]) => ({ method, args })),
  },
  {
    weight: 3,
    arbitrary: channels.map((c) => ({ method: "copy", args: [c] })),
  },
  {
    weight: 1,
    arbitrary: fc
      .constantFrom("r", "h", "l", "opacity", "__proto__", "constructor", "toString")
      .map((k) => ({ method: "hasOwnProperty", args: [k] })),
  },
);

const opsArb: fc.Arbitrary<Op[]> = fc.oneof(
  { weight: 3, arbitrary: fc.constant<Op[]>([]) },
  { weight: 4, arbitrary: fc.array(opArb, { minLength: 1, maxLength: 3 }) },
);

const direct: fc.Arbitrary<ColorInput> = fc.record({ fn: fnArb, args: constructArgs, ops: opsArb });

const converted: fc.Arbitrary<ColorInput> = fc
  .record({
    fn: fnArb,
    from: fc.record({ fn: fnArb, args: constructArgs }),
    ops: opsArb,
  })
  .map((r) => ({ fn: r.fn, args: [], from: r.from, ops: r.ops }));

/** A single colour string through every public factory, with the formatting operations. */
const stringThroughEverything: fc.Arbitrary<ColorInput> = fc
  .record({ fn: fnArb, text: colorText })
  .map(({ fn, text }) => ({
    fn,
    args: [text],
    ops: ["formatHex", "formatRgb", "formatHsl", "displayable", "toString"].map((method) => ({
      method,
      args: [],
    })),
  }));

export const inputArbitrary: fc.Arbitrary<ColorInput> = fc.oneof(
  { weight: 6, arbitrary: direct },
  { weight: 3, arbitrary: converted },
  { weight: 3, arbitrary: stringThroughEverything },
);

// ---------------------------------------------------------------------------------------------
// Advisory regression vectors (deterministic)
// ---------------------------------------------------------------------------------------------

const N = 50_000;
const digits = "1".repeat(N);
const zeros = "0".repeat(N);

function vec(fn: Fn, text: string): { scarId: string; input: ColorInput } {
  return { scarId: SCAR, input: { fn, args: [text], ops: [] } };
}

const attackStrings: string[] = [
  `rgb(${digits}!`,
  `rgb(${digits}%!`,
  `rgb(0%,0%,${digits}!`,
  `rgba(0,0,0,${digits}!`,
  `rgba(0%,0%,0%,${digits}!`,
  `rgba(0,0,0,${zeros}!`,
  `rgba(0,0,0,-${digits}!`,
  `rgba(0,0,0,.${digits}!`,
  `rgba(0,0,0,${digits}.!`,
  `rgba(0,0,0,${digits}e${digits}!`,
  `hsl(${digits}!`,
  `hsl(${digits}%,0%,0%)`,
  `hsl(0,${digits}!`,
  `hsla(0,0%,0%,${digits}!`,
  `RGBA(0,0,0,${digits}!`,
  `  rgba(0,0,0,${digits}!  `,
  `rgba(0,0,0,${" ".repeat(N)}!`,
  `hsl(${" ".repeat(N)}!`,
  `#${"f".repeat(N)}!`,
];

const supersededVectors = attackStrings.map((s) => vec("color", s));

// The same attack through every public factory and through array coercion.
for (const fn of FNS) supersededVectors.push(vec(fn, `rgba(0,0,0,${digits}!`));
supersededVectors.push({
  scarId: SCAR,
  input: { fn: "color", args: [[`rgba(0,0,0,${digits}!`]], ops: [] },
});
supersededVectors.push({
  scarId: SCAR,
  input: { fn: "rgb", args: [], from: { fn: "color", args: [`hsl(${digits}!`] }, ops: [] },
});

// Long but valid strings in the superseded region: modern must stay fast and not throw.
supersededVectors.push(
  vec("color", `rgba(0,0,0,${zeros}1)`),
  vec("color", `rgb(${" ".repeat(N)}1,2,3)`),
  vec("color", `${" ".repeat(N)}red`),
  vec("color", `hsl(${zeros}1, 50%, 50%)`),
);

// Just under the superseded threshold: legacy still runs and must agree exactly.
const boundaryVectors = [
  vec("color", `rgb(${"1".repeat(194)}!`),
  vec("color", `rgba(0,0,0,${"1".repeat(150)}!`),
  vec("color", `hsl(${"1".repeat(150)}%,0%,0%)`),
  vec("color", `rgba(0,0,0,${"0".repeat(150)}1)`),
];

// ---------------------------------------------------------------------------------------------
// Superseded region, safety, equality
// ---------------------------------------------------------------------------------------------

const LONG_STRING = 200;

function hasLongString(v: unknown, depth: number): boolean {
  if (typeof v === "string") return v.length > LONG_STRING;
  if (v === null || typeof v !== "object" || depth > 10) return false;
  for (const k of Object.keys(v)) {
    if (hasLongString((v as Record<string, unknown>)[k], depth + 1)) return true;
  }
  return false;
}

/** Legacy regexes backtrack quadratically on long digit runs; legacy is never run on these. */
function supersededBy(input: ColorInput): string | undefined {
  return hasLongString([input.args, input.from, input.ops], 0) ? SCAR : undefined;
}

function observe(fn: Impl, input: ColorInput): Observed {
  try {
    return { ok: fn(input) };
  } catch (error) {
    return { error: error instanceof Error ? error.constructor.name : typeof error };
  }
}

function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  for (const k of ka) {
    if (!Object.prototype.hasOwnProperty.call(rb, k)) return false;
    if (!same(ra[k], rb[k])) return false;
  }
  return true;
}

function sameObserved(a: Outcome<Observed>, b: Outcome<Observed>): boolean {
  if (!("value" in a) || !("value" in b)) return false;
  return same(a.value, b.value);
}

export function buildCapability(impl: {
  legacy: Impl;
  modern: Impl;
}): Capability<ColorInput, Observed> {
  return {
    id: "d3-color-resurrected",
    legacy: (input) => observe(impl.legacy, input),
    modern: (input) => observe(impl.modern, input),
    input: inputArbitrary,
    equal: sameObserved,
    regressionVectors: [...boundaryVectors, ...supersededVectors],
    supersededBy,
    safety: (input, modernOutput) => {
      if (supersededBy(input) === undefined) return true;
      // Long strings never make a pure construction throw, and strings containing "!" are never colours.
      if (input.ops.length === 0) {
        if (!("value" in modernOutput) || !("ok" in modernOutput.value)) return false;
        const first = input.args[0];
        if (
          input.fn === "color" &&
          input.from === undefined &&
          typeof first === "string" &&
          first.includes("!")
        ) {
          const ok = modernOutput.value.ok as { value?: { t?: string } };
          if (ok.value?.t !== "null") return false;
        }
      }
      // Budget is generous: a linear parser needs well under a millisecond per 50k characters.
      const started = performance.now();
      observe(impl.modern, structuredClone(input));
      return performance.now() - started < 250;
    },
  };
}
