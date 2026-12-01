/**
 * W0 self-check (no veto) for path-to-regexp@0.1.7. Authored from the advisory texts
 * (GHSA-9wv6-86v2-598j, GHSA-rhx6-c78j-4q9w, GHSA-37ch-88jc-xwx2), the public signature
 * pathToRegexp(path, keys, options) and the legacy adapter. It never imports modern code.
 */
import fc from "fast-check";
import type { Capability, Outcome } from "@necro/core";

export interface PtrInput {
  path: string | string[] | { regexp: string; flags: string };
  options: { strict?: boolean; end?: boolean; sensitive?: boolean };
  tests: string[];
}

interface Observed {
  source: string;
  flags: string;
  keys: { name: string | number; optional: boolean; offset: number }[];
  matches: (string | null)[][] | null[];
}

type Impl = (input: PtrInput) => unknown;

const lit = fc.constantFrom("user", "api", "v1", "files", "a", "b", "x.json", "-", "~", "@", "", "123");
const param = fc
  .tuple(
    fc.constantFrom("id", "name", "a", "b", "c", "x", "file", "format", "0"),
    fc.constantFrom("", "", "", "(\\d+)", "([a-z]+)", "(.*)", "(*)", "(\\w+)"),
    fc.constantFrom("", "", "", "?", "*", "*?"),
  )
  .map(([n, cap, suffix]) => `:${n}${cap}${suffix}`);

const segment = fc.oneof(
  { weight: 4, arbitrary: lit },
  { weight: 5, arbitrary: param },
  { weight: 2, arbitrary: fc.tuple(param, fc.constantFrom(".", ".", "-", "~", "@", "_"), param).map(([a, s, b]) => `${a}${s}${b}`) },
  { weight: 1, arbitrary: fc.tuple(lit, param).map(([l, p]) => `${l}${p}`) },
  { weight: 1, arbitrary: fc.constantFrom("*", "(\\d+)", "(foo|bar)", "\\(", "\\.", ":a.:b.:c") },
);

const route = fc
  .tuple(fc.array(segment, { minLength: 0, maxLength: 4 }), fc.constantFrom("", "", "/"))
  .map(([segs, tail]) => `/${segs.join("/")}${tail}`);

const testPath = fc.oneof(
  fc
    .array(fc.constantFrom("user", "123", "a", "b", "x.json", "a-b", "a.b", "files", "test", "v1", "@", "", "%20", "ü"), {
      maxLength: 5,
    })
    .map((xs) => `/${xs.join("/")}`),
  fc.constantFrom("/", "", "//", "/user/123/", "/a-b-c", "/1-2", "/a.b.c", "/files/x/y.json", "/API/V1"),
);

const pathArb = fc.oneof(
  { weight: 10, arbitrary: route },
  { weight: 1, arbitrary: fc.array(route, { minLength: 1, maxLength: 3 }) },
  {
    weight: 1,
    arbitrary: fc
      .constantFrom("^\\/(\\d+)$", "^\\/(?:foo|bar)\\/(\\w+)$", "\\/test\\(x\\)", "(a)(?:b)(c)")
      .map((regexp) => ({ regexp, flags: "" })),
  },
);

const inputArb: fc.Arbitrary<PtrInput> = fc.record({
  path: pathArb,
  options: fc.record(
    { strict: fc.boolean(), end: fc.boolean(), sensitive: fc.boolean() },
    { requiredKeys: [] },
  ),
  tests: fc.array(testPath, { maxLength: 4 }),
});

/**
 * Pre-registered superseded region (advisory text): a string route with two or more
 * parameters in one segment, separated by something other than "." and without a custom
 * pattern on the later parameter. Legacy is not run there; only safety is judged.
 */
export function inSupersededRegion(path: PtrInput["path"]): boolean {
  const routes = typeof path === "string" ? [path] : Array.isArray(path) ? path : [];
  return routes.some((r) => r.split("/").some(segmentInRegion));
}

function segmentInRegion(segment: string): boolean {
  const params = [...segment.matchAll(/:(\w+)(\([^)]*\))?(\*)?/g)];
  for (let i = 1; i < params.length; i++) {
    const prev = params[i - 1];
    const cur = params[i];
    if (!prev || !cur || prev.index === undefined || cur.index === undefined) continue;
    const between = segment.slice(prev.index + prev[0].length, cur.index).replace(/^\?/, "");
    const plain = between !== "" && !between.endsWith(".") && !/[*()\\]/.test(between);
    if (plain && cur[2] === undefined && prev[3] === undefined) return true;
  }
  return false;
}

function observe(fn: Impl, input: PtrInput): Observed {
  return fn(input) as Observed;
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const ATTACK = `/${"a-".repeat(4000)}/z`;

export function buildCapability(impl: { legacy: Impl; modern: Impl }): Capability<PtrInput, Observed> {
  return {
    id: "path-to-regexp-resurrected",
    legacy: (input) => observe(impl.legacy, input),
    modern: (input) => observe(impl.modern, input),
    input: inputArb,
    equal: (a: Outcome<Observed>, b: Outcome<Observed>): boolean => {
      if ("threw" in a || "threw" in b) return "threw" in a && "threw" in b && a.threw === b.threw;
      return deepEqual(a.value, b.value);
    },
    regressionVectors: [
      { scarId: "CVE-2024-45296", input: { path: "/:a-:b", options: {}, tests: [ATTACK, "/1-2"] } },
      { scarId: "CVE-2026-4867", input: { path: "/:a-:b-:c-:d", options: {}, tests: [ATTACK] } },
      { scarId: "CVE-2024-52798", input: { path: "/:a-:b-:c", options: { end: false }, tests: [ATTACK] } },
    ],
    supersededBy: (input) => (inSupersededRegion(input.path) ? "CVE-2024-45296" : undefined),
    safety: (input) => {
      // Outside the superseded region the rewrite must equal legacy, slow or not.
      if (!inSupersededRegion(input.path)) return true;
      const started = performance.now();
      try {
        impl.modern({ ...input, tests: [...input.tests, ATTACK] });
      } catch {
        // An invalid route throws in legacy too (same RegExp construction); only time is judged here.
      }
      return performance.now() - started < 50;
    },
  };
}
