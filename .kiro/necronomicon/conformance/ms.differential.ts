/**
 * Black-box differential harness for the ms duration capability.
 * Authored from the public signature run({ value, long }) -> string | number | undefined and the
 * scar records only. It never imports modern code.
 */
import fc from "fast-check";
import type { Capability, Outcome } from "@necro/core";

export interface MsInput {
  value: string | number;
  long: boolean;
}

type Impl = (input: MsInput) => unknown;
type Observed = { ok: unknown } | { error: string };

const UNITS = [
  "",
  "ms",
  "msec",
  "msecs",
  "millisecond",
  "milliseconds",
  "s",
  "sec",
  "secs",
  "second",
  "seconds",
  "m",
  "min",
  "mins",
  "minute",
  "minutes",
  "h",
  "hr",
  "hrs",
  "hour",
  "hours",
  "d",
  "day",
  "days",
  "y",
  "yr",
  "yrs",
  "year",
  "years",
  "MS",
  "Hours",
  "DAYS",
  "x",
  "week",
];

const numberText = fc.oneof(
  fc.nat({ max: 5000 }).map(String),
  fc.tuple(fc.nat({ max: 99 }), fc.nat({ max: 99 })).map(([a, b]) => `${a}.${b}`),
  fc.nat({ max: 99 }).map((n) => `.${n}`),
  fc.nat({ max: 99 }).map((n) => `${n}.`),
  fc.constantFrom("", "-1", "+5", "1e3", "0x10", "00", "1,5", " 5", "5 ", "NaN", "Infinity", "٣"),
);

const spaces = fc.constantFrom("", " ", "  ", "\t");

const stringInput = fc.oneof(
  {
    weight: 8,
    arbitrary: fc
      .tuple(numberText, spaces, fc.constantFrom(...UNITS))
      .map(([n, s, u]) => `${n}${s}${u}`),
  },
  { weight: 1, arbitrary: fc.string({ maxLength: 12 }) },
  {
    weight: 1,
    arbitrary: fc.constantFrom("1".repeat(10000), "1".repeat(10001), "1".repeat(300) + "!"),
  },
);

const edge = [
  0,
  -0,
  -1,
  1,
  999,
  1000,
  1499,
  1500,
  59999,
  60000,
  89999,
  90000,
  3599999,
  3600000,
  5400000,
  86399999,
  86400000,
  129600000,
  1e15,
  Number.MAX_SAFE_INTEGER,
  NaN,
  Infinity,
  -Infinity,
  0.5,
  1.5,
];
const numberInput = fc.oneof(
  fc.constantFrom(...edge),
  fc.integer({ min: -1000, max: 400_000_000 }),
  fc.double({ min: -1e3, max: 1e9, noNaN: true }),
);

const inputArb: fc.Arbitrary<MsInput> = fc.record({
  value: fc.oneof(stringInput, numberInput),
  long: fc.boolean(),
});

/** Inputs that make the legacy regex backtrack quadratically; legacy is not run for them. */
function supersededBy(input: MsInput): string | undefined {
  return typeof input.value === "string" &&
    input.value.length > 2000 &&
    /^\d+[^\d]/.test(input.value)
    ? "REDOS-MS"
    : undefined;
}

function observe(fn: Impl, input: MsInput): Observed {
  try {
    return { ok: fn(input) };
  } catch (error) {
    return { error: error instanceof Error ? error.name : String(error) };
  }
}

export function buildCapability(impl: {
  legacy: Impl;
  modern: Impl;
}): Capability<MsInput, Observed> {
  return {
    id: "ms-resurrected",
    legacy: (input) => observe(impl.legacy, input),
    modern: (input) => observe(impl.modern, input),
    input: inputArb,
    equal: (a: Outcome<Observed>, b: Outcome<Observed>): boolean =>
      "value" in a &&
      "value" in b &&
      Object.is(readOk(a.value), readOk(b.value)) &&
      sameKind(a.value, b.value),
    regressionVectors: [
      { scarId: "REDOS-MS", input: { value: "1".repeat(9999) + "!", long: false } },
      { scarId: "LENGTH-CAP", input: { value: "1".repeat(10001), long: false } },
    ],
    supersededBy,
    safety: (input) => {
      // Modern must stay fast on adversarial digit runs (budget is generous to avoid flakiness).
      const started = performance.now();
      impl.modern(input);
      return performance.now() - started < 250;
    },
  };
}

function readOk(o: Observed): unknown {
  return "ok" in o ? o.ok : o.error;
}

function sameKind(a: Observed, b: Observed): boolean {
  return "ok" in a === "ok" in b;
}
