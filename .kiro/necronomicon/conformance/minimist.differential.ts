/**
 * W0 self-check (no veto) for minimist@1.2.5. Authored from GHSA-xvch-5gv4-984h, the public
 * signature minimist(args, opts) and the legacy adapter. It never imports modern code.
 */
import fc from "fast-check";
import type { Capability, Outcome } from "@necro/core";

export interface MinimistInput {
  args: string[];
  opts: {
    string?: string[];
    boolean?: string[] | boolean;
    alias?: Record<string, string | string[]>;
    default?: Record<string, unknown>;
    stopEarly?: boolean;
    "--"?: boolean;
  };
}

interface Observed {
  argv: unknown;
  leaked: string[];
}

type Impl = (input: MinimistInput) => unknown;

const name = fc.constantFrom("a", "b", "x", "verbose", "name", "port", "n", "_", "k1", "toString", "length", "concat");
const attack = fc.constantFrom("__proto__", "constructor", "prototype");
const path = fc.oneof(
  { weight: 12, arbitrary: fc.array(name, { minLength: 1, maxLength: 3 }).map((xs) => xs.join(".")) },
  { weight: 1, arbitrary: fc.tuple(fc.array(name, { maxLength: 2 }), attack, fc.array(fc.oneof(name, attack), { maxLength: 2 })).map(([a, b, c]) => [...a, b, ...c].join(".")) },
);
const value = fc.constantFrom("", "0", "1", "-1", "0x1f", "1e3", "1.5", ".5", "true", "false", "foo", "a b", "--", "-", "=", "null", "NaN");

const token = fc.oneof(
  { weight: 4, arbitrary: path.map((k) => `--${k}`) },
  { weight: 4, arbitrary: fc.tuple(path, value).map(([k, v]) => `--${k}=${v}`) },
  { weight: 2, arbitrary: path.map((k) => `--no-${k}`) },
  { weight: 3, arbitrary: fc.stringMatching(/^-[a-z]{1,4}$/) },
  { weight: 1, arbitrary: fc.constantFrom("-x=1", "-n5", "-abc5", "-a-", "-b=", "-xyz-1.5e3") },
  { weight: 5, arbitrary: value },
  { weight: 1, arbitrary: fc.constantFrom("--", "-", "---x", "--=x") },
);

const names = fc.uniqueArray(name, { maxLength: 3 });

export const inputArbitrary: fc.Arbitrary<MinimistInput> = fc.record({
  args: fc.array(token, { maxLength: 8 }),
  opts: fc.record(
    {
      string: names,
      boolean: fc.oneof(names, fc.constant(true)),
      alias: fc.dictionary(name, fc.oneof(name, fc.array(name, { maxLength: 2 })), { maxKeys: 2 }),
      default: fc.dictionary(name, fc.oneof(fc.integer({ min: -2, max: 2 }), fc.boolean(), fc.string({ maxLength: 3 })), { maxKeys: 2 }),
      stopEarly: fc.boolean(),
      "--": fc.boolean(),
    },
    { requiredKeys: [] },
  ),
});

const FORBIDDEN = /(^|\.)(__proto__|constructor|prototype)(\.|=|$)/;

/** Pre-registered superseded region (GHSA-xvch-5gv4-984h): key paths naming a prototype key. */
export function inSupersededRegion(input: MinimistInput): boolean {
  const keys = [
    ...input.args.filter((a) => a.startsWith("-")).map((a) => a.replace(/^-+(no-)?/, "")),
    ...Object.keys(input.opts.alias ?? {}),
    ...Object.values(input.opts.alias ?? {}).flat(),
    ...Object.keys(input.opts.default ?? {}),
  ];
  return keys.some((k) => FORBIDDEN.test(k));
}

const WATCHED: object[] = [Object.prototype, Function.prototype, Array.prototype, Object, Function, Array.prototype.concat];
const BASELINE = WATCHED.map((o) => Object.getOwnPropertyNames(o).sort());

function observe(fn: Impl, input: MinimistInput): Observed {
  let argv: unknown;
  let failure: unknown;
  let failed = false;
  try {
    argv = fn(input);
  } catch (error) {
    failed = true;
    failure = error;
  }
  const leaked: string[] = [];
  WATCHED.forEach((target, i) => {
    const base = new Set(BASELINE[i]);
    for (const n of Object.getOwnPropertyNames(target)) {
      if (base.has(n)) continue;
      leaked.push(`${i}:${n}`);
      Reflect.deleteProperty(target, n);
    }
  });
  if (failed) throw failure;
  return { argv, leaked };
}

function stable(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, (v as Record<string, unknown>)[k]]))
      : v,
  );
}

export function buildCapability(impl: { legacy: Impl; modern: Impl }): Capability<MinimistInput, Observed> {
  return {
    id: "minimist-resurrected",
    legacy: (input) => observe(impl.legacy, input),
    modern: (input) => observe(impl.modern, input),
    input: inputArbitrary,
    equal: (a: Outcome<Observed>, b: Outcome<Observed>): boolean => {
      if ("threw" in a || "threw" in b) return "threw" in a && "threw" in b && a.threw === b.threw;
      return stable(a.value) === stable(b.value);
    },
    regressionVectors: [
      { scarId: "CVE-2021-44906", input: { args: ["--_.concat.constructor.prototype.y", "123"], opts: {} } },
      { scarId: "CVE-2021-44906", input: { args: "--_.constructor.constructor.prototype.foo bar".split(" "), opts: {} } },
      { scarId: "CVE-2020-7598", input: { args: ["--__proto__.x", "123"], opts: {} } },
    ],
    supersededBy: (input) => (inSupersededRegion(input) ? "CVE-2021-44906" : undefined),
    safety: (input, out) => !inSupersededRegion(input) || ("threw" in out ? true : out.value.leaked.length === 0),
  };
}
