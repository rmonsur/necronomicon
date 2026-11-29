/**
 * Black-box differential harness for the ini parse/encode capability.
 * Authored from the public signature run({ op, ... }) and the scar records only.
 * It never imports modern code.
 */
import fc from "fast-check";
import type { Capability, Outcome } from "@necro/core";

export type IniInput =
  | { op: "parse"; text: string }
  | { op: "encode"; value: Record<string, unknown>; whitespace: boolean; section?: string };

type Impl = (input: IniInput) => unknown;
type Observed = { result: unknown; leaked: string[] };

const FORBIDDEN = ["__proto__", "constructor", "prototype"];
const INHERITED = new Set([
  ...Object.getOwnPropertyNames(Object.prototype),
  ...Object.getOwnPropertyNames(Array.prototype),
  ...Object.getOwnPropertyNames(Function.prototype),
  "name",
  "length",
]);

const word = fc.constantFrom(
  "a",
  "b",
  "c",
  "name",
  "port",
  "x1",
  "k",
  "ünï",
  "A",
  "key with space",
  "dot\\.ted",
);
const attack = fc.constantFrom(...FORBIDDEN);
const inherited = fc.constantFrom("toString", "valueOf", "hasOwnProperty", "length");

const sectionName = fc.oneof(
  {
    weight: 10,
    arbitrary: fc.array(word, { minLength: 1, maxLength: 3 }).map((xs) => xs.join(".")),
  },
  { weight: 1, arbitrary: fc.tuple(word, attack).map(([a, b]) => `${a}.${b}`) },
  { weight: 1, arbitrary: attack },
  { weight: 1, arbitrary: fc.tuple(inherited, word).map(([a, b]) => `${a}.${b}`) },
  { weight: 1, arbitrary: inherited },
);

const rawValue = fc.constantFrom(
  "",
  "1",
  "true",
  "false",
  "null",
  "hello",
  "hello world",
  '"quoted"',
  "'single'",
  '"a=b"',
  "a\\;b",
  "a ; comment",
  "a # comment",
  "x\\\\y",
  "[bracket",
  "  padded  ",
  '"unterminated',
  "5",
  "-0",
  "{}",
);

const line = fc.oneof(
  { weight: 5, arbitrary: sectionName.map((s) => `[${s}]`) },
  { weight: 8, arbitrary: fc.tuple(word, rawValue).map(([k, v]) => `${k}=${v}`) },
  { weight: 3, arbitrary: fc.tuple(word, rawValue).map(([k, v]) => `${k} = ${v}`) },
  { weight: 2, arbitrary: word },
  { weight: 3, arbitrary: fc.tuple(word, rawValue).map(([k, v]) => `${k}[]=${v}`) },
  { weight: 1, arbitrary: fc.tuple(attack, rawValue).map(([k, v]) => `${k}=${v}`) },
  { weight: 1, arbitrary: fc.tuple(attack, rawValue).map(([k, v]) => `${k}[]=${v}`) },
  {
    weight: 2,
    arbitrary: fc.constantFrom("", "; comment", "# comment", "   ", "[]", "[a", "=", "=x"),
  },
);

const text = fc
  .tuple(fc.array(line, { maxLength: 10 }), fc.constantFrom("\n", "\r\n", "\n\n", "\r"))
  .map(([lines, eol]) => lines.join(eol));

const scalar = fc.oneof(
  fc.string({ maxLength: 6 }),
  fc.constantFrom("a b", "x=y", "[z", " pad ", '"q"', "a;b", "a#b", "", "multi\nline"),
  fc.integer({ min: -2, max: 9 }),
  fc.boolean(),
  fc.constant(null),
);

const valueTree: fc.Arbitrary<Record<string, unknown>> = fc.letrec<{
  obj: Record<string, unknown>;
}>((tie) => ({
  obj: fc.dictionary(
    word,
    fc.oneof(
      { weight: 5, arbitrary: scalar },
      { weight: 2, arbitrary: fc.array(scalar, { maxLength: 3 }) },
      { weight: 2, arbitrary: tie("obj") },
    ),
    { maxKeys: 4 },
  ),
})).obj;

const inputArb: fc.Arbitrary<IniInput> = fc.oneof(
  { weight: 3, arbitrary: text.map((t): IniInput => ({ op: "parse", text: t })) },
  {
    weight: 2,
    arbitrary: fc
      .tuple(valueTree, fc.boolean(), fc.option(word, { nil: undefined }))
      .map(([value, whitespace, section]): IniInput => ({
        op: "encode",
        value,
        whitespace,
        ...(section !== undefined ? { section } : {}),
      })),
  },
);

function segments(name: string): string[] {
  return name.split(".");
}

function isAttackName(name: string): boolean {
  const parts = segments(name);
  return (
    parts.some((p) => FORBIDDEN.includes(p)) ||
    parts.slice(0, -1).some((p) => INHERITED.has(p)) ||
    INHERITED.has(name)
  );
}

/** Legacy writes through prototype and inherited members for these inputs (CVE-2020-7788 class). */
function supersededBy(input: IniInput): string | undefined {
  if (input.op !== "parse") return undefined;
  for (const line of input.text.split(/[\r\n]+/)) {
    const section = /^\[([^\]]*)\]$/.exec(line)?.[1];
    if (section !== undefined && isAttackName(section.trim())) return "CVE-2020-7788";
    const key = /^([^=]+)(=.*)?$/.exec(line)?.[1]?.trim().replace(/\[\]$/, "");
    if (section === undefined && key !== undefined && FORBIDDEN.includes(key))
      return "CVE-2020-7788";
  }
  return undefined;
}

const WATCHED: object[] = [
  Object.prototype,
  Object,
  Function.prototype,
  Array.prototype,
  Object.prototype.toString,
  Object.prototype.valueOf,
  Object.prototype.hasOwnProperty,
];
const BASELINE = WATCHED.map((o) => Object.getOwnPropertyNames(o).sort());

function observe(fn: Impl, input: IniInput): Observed {
  let result: unknown;
  let failure: unknown;
  let failed = false;
  try {
    result = fn(input);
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
  if (failed) throw failure;
  return { result, leaked };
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
}): Capability<IniInput, Observed> {
  return {
    id: "ini-resurrected",
    legacy: (input) => observe(impl.legacy, input),
    modern: (input) => observe(impl.modern, input),
    input: inputArb,
    equal: (a: Outcome<Observed>, b: Outcome<Observed>): boolean => {
      if ("threw" in a || "threw" in b) return "threw" in a && "threw" in b && a.threw === b.threw;
      return deepEqual(a.value.result, b.value.result) && deepEqual(a.value.leaked, b.value.leaked);
    },
    regressionVectors: [
      { scarId: "CVE-2020-7788", input: { op: "parse", text: "[__proto__]\npolluted=1" } },
      { scarId: "CVE-2020-7788", input: { op: "parse", text: "[a.__proto__]\npolluted=1" } },
      { scarId: "CVE-2020-7788", input: { op: "parse", text: "[constructor]\nprototype=1" } },
    ],
    supersededBy,
    safety: (_input, out) => ("threw" in out ? true : out.value.leaked.length === 0),
  };
}
