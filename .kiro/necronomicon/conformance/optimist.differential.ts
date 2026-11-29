/**
 * Black-box differential harness for the optimist argv parser capability.
 * Authored from .kiro/specs/bugfix-01-cve-2020-7598/bugfix.md, map.json scars and the
 * public input/output signature of the legacy adapter only. It never imports modern code:
 * the CLI and the viewer inject `legacy` and `modern`.
 */
import fc from "fast-check";
import type { Capability, Outcome } from "@necro/core";

export interface ParseInput {
  args: string[];
  boolean: string[];
  string: string[];
  alias: Record<string, string | string[]>;
  default: Record<string, unknown>;
}

interface Observed {
  argv: unknown;
  leaked: string[];
}

type Impl = (input: ParseInput) => unknown;

const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);

const SAFE_ATOMS = [
  "a",
  "b",
  "c",
  "x",
  "y",
  "n",
  "v",
  "verbose",
  "name",
  "port",
  "_",
  "k1",
  "toString",
  "valueOf",
  "hasOwnProperty",
  "length",
  "ünï",
  "😀",
  "A",
  "no",
  "no-x",
];
const ATTACK_ATOMS = ["__proto__", "constructor", "prototype"];

const atom = fc.constantFrom(...SAFE_ATOMS);
const attackAtom = fc.constantFrom(...ATTACK_ATOMS);

const safeKey = fc.array(atom, { minLength: 1, maxLength: 3 }).map((xs) => xs.join("."));
const attackKey = fc
  .tuple(
    fc.array(atom, { maxLength: 1 }),
    attackAtom,
    fc.array(fc.oneof(atom, attackAtom), { maxLength: 2 }),
  )
  .map(([pre, bad, post]) => [...pre, bad, ...post].join("."));
const anyKey = fc.oneof({ weight: 12, arbitrary: safeKey }, { weight: 1, arbitrary: attackKey });

const rawValue = fc.constantFrom(
  "",
  " ",
  "0",
  "1",
  "-0",
  "-5",
  "5",
  "1e3",
  "0x10",
  "Infinity",
  "NaN",
  "true",
  "false",
  "null",
  "a b",
  "\ud83d\ude00",
  "x=y",
  "--",
  "-",
  "foo",
  "bar",
  "007",
  ".5",
  "5.",
);

const token = fc.oneof(
  { weight: 4, arbitrary: anyKey.map((k) => `--${k}`) },
  { weight: 4, arbitrary: fc.tuple(anyKey, rawValue).map(([k, v]) => `--${k}=${v}`) },
  { weight: 2, arbitrary: anyKey.map((k) => `--no-${k}`) },
  { weight: 3, arbitrary: fc.stringMatching(/^-[a-z]{1,4}$/) },
  { weight: 1, arbitrary: fc.stringMatching(/^-[a-z][^a-z0-9 ]\w{0,3}$/) },
  { weight: 5, arbitrary: rawValue },
  { weight: 1, arbitrary: fc.constantFrom("--", "--=x", "--==a", "---x", "-", "--a=b=c") },
);

const names = fc.uniqueArray(
  fc.oneof({ weight: 8, arbitrary: atom }, { weight: 1, arbitrary: safeKey }),
  { maxLength: 3 },
);

const aliasMap = fc.dictionary(atom, fc.oneof(atom, fc.array(atom, { maxLength: 2 })), {
  maxKeys: 3,
});
const defaultsMap = fc.dictionary(
  atom,
  fc.oneof(
    fc.string({ maxLength: 4 }),
    fc.integer({ min: -3, max: 3 }),
    fc.boolean(),
    fc.constant(null),
  ),
  { maxKeys: 3 },
);

export const parseInputArbitrary: fc.Arbitrary<ParseInput> = fc.record({
  args: fc.array(token, { maxLength: 8 }),
  boolean: names,
  string: names,
  alias: aliasMap,
  default: defaultsMap,
});

function segmentsOf(key: string): string[] {
  return key.split(".");
}

/** Names that exist on built-in prototypes. Walking *through* one mutates shared built-ins. */
const INHERITED = new Set(
  [
    Object.prototype,
    Array.prototype,
    Function.prototype,
    String.prototype,
    Number.prototype,
    Boolean.prototype,
  ]
    .flatMap((p) => Object.getOwnPropertyNames(p))
    .concat(["name", "length"]),
);

function isAttackKey(key: string): boolean {
  const segments = segmentsOf(key);
  return (
    segments.some((s) => FORBIDDEN.has(s)) || segments.slice(0, -1).some((s) => INHERITED.has(s))
  );
}

function flagKey(arg: string): string | undefined {
  if (!arg.startsWith("--") || arg === "--") return undefined;
  const body = arg.slice(2);
  const eq = body.indexOf("=");
  const key = eq === -1 ? body : body.slice(0, eq);
  return key.startsWith("no-") ? key.slice(3) : key;
}

/** Inputs whose legacy behaviour is the CVE-2020-7598 class: legacy is not run for them. */
function supersededBy(input: ParseInput): string | undefined {
  const keys = [
    ...input.args.map(flagKey).filter((k): k is string => k !== undefined),
    ...input.boolean,
    ...input.string,
    ...Object.keys(input.alias),
    ...Object.values(input.alias).flat(),
  ];
  return keys.some(isAttackKey) ? "CVE-2020-7598" : undefined;
}

const WATCHED: object[] = [
  Object.prototype,
  Object,
  Function.prototype,
  Function,
  Array.prototype,
  Object.prototype.toString,
  Object.prototype.valueOf,
  Object.prototype.hasOwnProperty,
];

function snapshot(): string[][] {
  return WATCHED.map((o) => Object.getOwnPropertyNames(o).sort());
}

const BASELINE = snapshot();

/** Runs `fn`, reports any property it added to a global prototype, and removes it. */
function observe(fn: Impl, input: ParseInput): Observed {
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
    for (const name of Object.getOwnPropertyNames(target)) {
      if (base.has(name)) continue;
      leaked.push(`${i}:${name}`);
      Reflect.deleteProperty(target, name);
    }
  });
  if (failed)
    throw Object.assign(failure instanceof Error ? failure : new Error(String(failure)), {
      leaked,
    });
  return { argv, leaked };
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
}): Capability<ParseInput, Observed> {
  return {
    id: "optimist-resurrected",
    legacy: (input) => observe(impl.legacy, input),
    modern: (input) => observe(impl.modern, input),
    input: parseInputArbitrary,
    equal: (a: Outcome<Observed>, b: Outcome<Observed>): boolean => {
      if ("threw" in a || "threw" in b) return "threw" in a && "threw" in b && a.threw === b.threw;
      return deepEqual(a.value.argv, b.value.argv) && deepEqual(a.value.leaked, b.value.leaked);
    },
    regressionVectors: [
      {
        scarId: "CVE-2020-7598",
        input: {
          args: ["--__proto__.polluted=1"],
          boolean: [],
          string: [],
          alias: {},
          default: {},
        },
      },
    ],
    supersededBy,
    safety: (_input, out) => ("threw" in out ? true : out.value.leaked.length === 0),
  };
}
