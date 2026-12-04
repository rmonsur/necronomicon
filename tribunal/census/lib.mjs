// Census helpers (spec 15, Lane B). Plain Node ESM, no LLM calls, no dependencies.
// Network: only pinned public artifacts (GitHub advisories, npm registry and download counts,
// git tags). Nothing here decides a verdict: it counts and filters recorded data.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

/** Parse "1.2.3" (optionally "v" prefix and prerelease) into {major,minor,patch,pre}. */
export function parseVersion(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(String(v).trim());
  if (!m) return undefined;
  return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split(".") : [] };
}

function cmpPre(a, b) {
  if (!a.length && !b.length) return 0;
  if (!a.length) return 1;
  if (!b.length) return -1;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i];
    const y = b[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = /^\d+$/.test(x) ? +x : undefined;
    const ny = /^\d+$/.test(y) ? +y : undefined;
    if (nx !== undefined && ny !== undefined) {
      if (nx !== ny) return nx < ny ? -1 : 1;
    } else if (nx !== undefined) return -1;
    else if (ny !== undefined) return 1;
    else if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

export function compareVersions(a, b) {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) throw new Error(`unparseable version: ${!pa ? a : b}`);
  for (const k of ["major", "minor", "patch"]) if (pa[k] !== pb[k]) return pa[k] < pb[k] ? -1 : 1;
  return cmpPre(pa.pre, pb.pre);
}

function comparatorTest(op, ref) {
  const c = (v) => compareVersions(v, ref);
  switch (op) {
    case "<":
      return (v) => c(v) < 0;
    case "<=":
      return (v) => c(v) <= 0;
    case ">":
      return (v) => c(v) > 0;
    case ">=":
      return (v) => c(v) >= 0;
    default:
      return (v) => c(v) === 0;
  }
}

/** Expand ^, ~, x-ranges and bare versions into [op, version] comparators; undefined if unsupported. */
function expandToken(op, raw) {
  const t = raw.replace(/^v/, "");
  if (t === "*" || t === "x" || t === "X" || t === "") return [[">=", "0.0.0"]];
  const parts = t.split(".");
  const wild = (p) => p === undefined || p === "x" || p === "X" || p === "*";
  const [maj, min, pat] = parts;
  if (!/^\d+$/.test(maj ?? "")) return undefined;
  const M = +maj;
  const hasMin = !wild(min);
  const hasPat = !wild(pat);
  const lo = `${M}.${hasMin ? +min : 0}.${hasPat ? parseInt(pat, 10) : 0}`;
  const prerelease = pat?.includes("-") ? t : undefined;
  const base = prerelease && hasPat ? prerelease : lo;
  if (op === "^") {
    if (M > 0 || !hasMin)
      return [
        [">=", base],
        ["<", `${M + 1}.0.0`],
      ];
    const m = +min;
    if (m > 0 || !hasPat)
      return [
        [">=", base],
        ["<", `0.${m + 1}.0`],
      ];
    return [
      [">=", base],
      ["<", `0.0.${parseInt(pat, 10) + 1}`],
    ];
  }
  if (op === "~") {
    if (!hasMin)
      return [
        [">=", base],
        ["<", `${M + 1}.0.0`],
      ];
    return [
      [">=", base],
      ["<", `${M}.${+min + 1}.0`],
    ];
  }
  if (op === "" || op === "=") {
    if (hasPat) return [["=", base]];
    if (!hasMin)
      return [
        [">=", `${M}.0.0`],
        ["<", `${M + 1}.0.0`],
      ];
    return [
      [">=", `${M}.${+min}.0`],
      ["<", `${M}.${+min + 1}.0`],
    ];
  }
  // >, >=, <, <= with partial versions
  if (op === ">=" || op === "<") return [[op, lo]];
  if (op === ">")
    return hasPat ? [[">", lo]] : [[">=", hasMin ? `${M}.${+min + 1}.0` : `${M + 1}.0.0`]];
  if (op === "<=")
    return hasPat ? [["<=", lo]] : [["<", hasMin ? `${M}.${+min + 1}.0` : `${M + 1}.0.0`]];
  return undefined;
}

/**
 * Compile an npm or GitHub-advisory range into a predicate. Supports `||`, space or comma
 * separated comparators, ^, ~, x-ranges and "a - b" hyphen ranges. Returns undefined for a range it
 * cannot read (callers count those as `unparsed`, never guess).
 */
export function compileRange(range) {
  if (typeof range !== "string") return undefined;
  const sets = [];
  for (const alt of range.split("||")) {
    let text = alt.trim();
    const hy = /^(\S+)\s+-\s+(\S+)$/.exec(text);
    if (hy) text = `>=${hy[1]} <=${hy[2]}`;
    text = text.replace(/,/g, " ").replace(/(>=|<=|>|<|=|\^|~)\s+/g, "$1");
    const tokens = text.split(/\s+/).filter(Boolean);
    const tests = [];
    for (const tok of tokens) {
      const m = /^(>=|<=|>|<|=|\^|~)?(.*)$/.exec(tok);
      const comps = expandToken(m[1] ?? "", m[2]);
      if (!comps) return undefined;
      for (const [op, ref] of comps) {
        if (!parseVersion(ref)) return undefined;
        tests.push(comparatorTest(op, ref));
      }
    }
    if (tests.length === 0) return undefined;
    sets.push(tests);
  }
  return (v) => {
    const p = parseVersion(v);
    if (!p) return false;
    return sets.some((tests) => tests.every((t) => t(v)));
  };
}

/** Highest stable-or-pre version in a list that satisfies the predicate, by major line. */
export function strandedLines(versions, isVulnerable, firstPatched) {
  const patchedMajor = parseVersion(firstPatched)?.major;
  if (patchedMajor === undefined) return [];
  const affected = versions.filter((v) => parseVersion(v) && isVulnerable(v));
  const byMajor = new Map();
  for (const v of affected) {
    const m = parseVersion(v).major;
    if (m >= patchedMajor) continue; // the fix is inside this major line: pinning it is fine
    if (!byMajor.has(m) || compareVersions(v, byMajor.get(m)) > 0) byMajor.set(m, v);
  }
  return [...byMajor.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([major, legacy]) => ({ major, legacy }));
}

/** A dependent range "pins" the vulnerable line when it admits `legacy` but not `firstPatched`. */
export function pinsVulnerable(dependentRange, legacy, firstPatched) {
  const t = compileRange(dependentRange);
  if (!t) return false;
  return t(legacy) && !t(firstPatched);
}

/** Closed list of reasons a dependent can be excluded (R15.5). */
export const EXCLUSION_REASONS = [
  "flaky",
  "not-headless",
  "missing-build-tool",
  "baseline-red",
  "over-3-min",
];

export function sha256Text(text) {
  return createHash("sha256").update(text).digest("hex");
}

export function sha256Of(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

/** Parse mocha's default `dot`/`spec` summary lines: "N passing", "M failing", "K pending". */
// eslint-disable-next-line no-control-regex -- ESC is the ANSI escape being stripped
export const stripAnsi = (t) => t.replace(/\u001b\[[0-9;]*[A-Za-z]/g, "");

export function parseMochaSummary(text) {
  text = stripAnsi(text);
  const grab = (re) => {
    const m = re.exec(text);
    return m ? Number(m[1].replace(/,/g, "")) : 0;
  };
  return {
    pass: grab(/^\s*([\d,]+) passing/m),
    fail: grab(/^\s*([\d,]+) failing/m),
    pending: grab(/^\s*([\d,]+) pending/m),
  };
}

/**
 * First error line of the first failure. Mocha: after "N failing". Otherwise (jest, tape): the first
 * "SomeError: message" line anywhere in the output, which is the first failure printed.
 */
export function firstError(raw) {
  const text = stripAnsi(raw);
  const lines = text.split("\n");
  // Absolute work-dir paths are replaced by the path inside the dependent checkout.
  const clean = (l) =>
    l
      .trim()
      .replace(/\S*\/\.work\/census\/[^/\s]+\//g, "./")
      .slice(0, 300);
  const failing = lines.findIndex((l) => /^\s*[\d,]+ failing/.test(l));
  if (failing >= 0) {
    const at = lines.findIndex((l, i) => i > failing && /^\s*1\) /.test(l));
    if (at >= 0) {
      for (let i = at + 1; i < Math.min(lines.length, at + 40); i++) {
        const l = lines[i].trim();
        if (/^(?:[A-Za-z]*Error|Error)\b/.test(l)) return clean(l);
      }
    }
  }
  // jest: a test file that cannot load ("Test suite failed to run") reports its reason next.
  const suite = lines.findIndex((l) => /●\s+Test suite failed to run/.test(l));
  if (suite >= 0) {
    const reason = lines.slice(suite + 1, suite + 10).find((l) => l.trim());
    if (reason) return clean(reason);
  }
  // An uncaught error, including Node's "Error [ERR_CODE]: ..." form.
  const thrown = lines.find((l) =>
    /^\s*(?:at )?(?:[A-Za-z]*Error)(?: \[[A-Z0-9_]+\])?.{0,3}:/.test(l),
  );
  if (thrown) return clean(thrown);
  // tap/tape: the first failed assertion.
  const notOk = lines.find((l) => /^not ok \d+ /.test(l));
  return notOk ? clean(notOk) : null;
}

/** Parse tap-style totals: "# pass N", "# fail N" (node-tap/tape) or node:test "ℹ pass N". */
export function parseTapSummary(text) {
  text = stripAnsi(text);
  const grab = (re) => {
    const m = re.exec(text);
    return m ? Number(m[1]) : 0;
  };
  return {
    pass: grab(/^(?:#|ℹ) pass\s+(\d+)/m),
    fail: grab(/^(?:#|ℹ) fail\s+(\d+)/m),
    pending: 0,
  };
}

/** Jest summary: "Tests:       2 failed, 5 passed, 7 total". */
export function parseJestSummary(text) {
  text = stripAnsi(text);
  const line = /^Tests:\s+(.*)$/m.exec(text)?.[1] ?? "";
  const grab = (word) => {
    const m = new RegExp(`(\\d+) ${word}`).exec(line);
    return m ? Number(m[1]) : 0;
  };
  return { pass: grab("passed"), fail: grab("failed"), pending: grab("skipped") + grab("todo") };
}

/**
 * Turn the two measured phases into the result row fields. Baseline must be green and proven
 * swapped; otherwise the pair is excluded with a reason from the closed list (R15.5).
 * "Breaks" means any failing test, a suite that stopped early (fewer passes than legacy), or a timeout.
 */
export function pickAttempt(attempts) {
  const green = attempts.find((a) => a.fail === 0 && a.pass > 0 && a.exit === 0 && !a.timedOut);
  const timedOut = attempts.find((a) => a.timedOut);
  const chosen = green ?? timedOut ?? [...attempts].sort((x, y) => x.fail - y.fail)[0];
  return {
    ...chosen,
    attempts: attempts.map((a) => ({ pass: a.pass, fail: a.fail, exit: a.exit, ms: a.ms })),
  };
}

export function classify(pair, phases) {
  const b = phases.baseline;
  const o = phases.official;
  const res = {
    legacyPass: b?.pass ?? null,
    legacyFail: b?.fail ?? null,
    baseline: b
      ? { ms: b.ms, swapProven: b.swapProven, copies: b.copies, attempts: b.attempts ?? null }
      : null,
  };
  if (!b || b.timedOut || b.ms > 180_000)
    return { ...res, verdict: "EXCLUDED", exclusion: "over-3-min", predictionHeld: null };
  if (b.fail > 0 || b.pass === 0 || b.exit !== 0) {
    const counts = new Set((b.attempts ?? []).map((a) => `${a.pass}/${a.fail}`));
    return {
      ...res,
      verdict: "EXCLUDED",
      exclusion: counts.size > 1 ? "flaky" : "baseline-red",
      predictionHeld: null,
    };
  }
  if (!b.swapProven)
    return {
      ...res,
      verdict: "EXCLUDED",
      exclusion: "baseline-red",
      note: "location check failed on legacy",
      predictionHeld: null,
    };
  if (!o) return { ...res, verdict: "EXCLUDED", exclusion: "baseline-red", predictionHeld: null };
  const breaks = o.timedOut || o.fail > 0 || o.pass < b.pass;
  const verdict = o.swapProven ? (breaks ? "STUCK" : "USE OFFICIAL FIX") : "EXCLUDED";
  const outcome = breaks ? "official-fix-breaks" : "official-fix-passes";
  return {
    ...res,
    officialPass: o.pass,
    officialFail: o.fail,
    officialPending: o.pending,
    official: {
      ms: o.ms,
      swapProven: o.swapProven,
      copies: o.copies,
      exit: o.exit,
      timedOut: o.timedOut,
      attempts: o.attempts ?? null,
    },
    // Only a breaking run has a first error; stray error lines in a green run are not published.
    firstError: breaks ? o.firstError : null,
    outcome,
    verdict,
    ...(verdict === "EXCLUDED"
      ? { exclusion: "baseline-red", note: "location check failed on official fix" }
      : {}),
    predictionHeld: verdict === "EXCLUDED" ? null : outcome === pair.expected,
  };
}

/**
 * Copy-paste rerun command for a pair (design: every row carries one). The census command is the
 * exact procedure (it pins every nested copy through `overrides` and checks each installed copy);
 * the ad hoc form needs no preregister.json and prints one JSON line for the official fix.
 */
export function rerunCommand(pair) {
  const d = pair.dependent;
  const t = pair.test.argv.join(" ");
  return [
    `git clone https://github.com/rmonsur/necronomicon.git && cd necronomicon`,
    `node tribunal/census/run-pair.mjs --pair ${pair.id} --out /tmp/${pair.id}.json`,
    `# same pair without preregister.json (dependent ${d.repo} at ${d.tag} = ${d.sha}):`,
    `node tribunal/census/run-pair.mjs --package ${pair.package} --legacy ${pair.legacy} --fix ${pair.officialFix} --dependent ${d.repo}@${d.tag} --sha ${d.sha} --test "${t}" --json`,
  ].join("\n");
}

/** Pick a summary parser from the output itself: mocha, then jest, then tap/node:test. */
export function parseAuto(text) {
  text = stripAnsi(text);
  if (/^\s*[\d,]+ (passing|failing)/m.test(text))
    return { parser: "mocha", ...parseMochaSummary(text) };
  if (/^Tests:\s+/m.test(text)) return { parser: "jest", ...parseJestSummary(text) };
  if (/^(?:#|ℹ) pass\s+\d+/m.test(text)) return { parser: "tap", ...parseTapSummary(text) };
  return { parser: null, pass: 0, fail: 0, pending: 0 };
}
