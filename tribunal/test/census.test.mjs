import assert from "node:assert/strict";
import { test } from "node:test";
import {
  classify,
  compareVersions,
  compileRange,
  firstError,
  parseAuto,
  parseJestSummary,
  parseMochaSummary,
  parseTapSummary,
  pickAttempt,
  pinsVulnerable,
  rerunCommand,
  strandedLines,
  EXCLUSION_REASONS,
} from "../census/lib.mjs";
import { severityStep, strandedStep } from "../census/filter.mjs";
import { buildRows, tally } from "../census/generate.mjs";

test("compareVersions orders prereleases before releases", () => {
  assert.equal(compareVersions("1.0.0-rc.1", "1.0.0"), -1);
  assert.equal(compareVersions("2.0.1", "1.9.9"), 1);
  assert.equal(compareVersions("1.2.3", "v1.2.3"), 0);
});

test("compileRange reads advisory and dependent ranges", () => {
  const lt = compileRange("< 2.0.1");
  assert.ok(lt("1.0.2") && lt("2.0.0") && !lt("2.0.1"));
  const bounded = compileRange(">= 1.0.0, < 1.9.0");
  assert.ok(bounded("1.5.0") && !bounded("0.9.9") && !bounded("1.9.0"));
  assert.ok(compileRange("^1.0.2")("1.9.9") && !compileRange("^1.0.2")("2.0.0"));
  assert.ok(compileRange("~1.2.3")("1.2.9") && !compileRange("~1.2.3")("1.3.0"));
  assert.ok(compileRange("^0.2.1")("0.2.9") && !compileRange("^0.2.1")("0.3.0"));
  assert.ok(compileRange("1.x")("1.4.0") && !compileRange("1.x")("2.0.0"));
  assert.ok(compileRange("<=1.2.3 || >=3.0.0 <3.1.0")("3.0.5"));
  assert.equal(compileRange("not a range"), undefined);
  assert.equal(compileRange(undefined), undefined);
});

test("strandedLines keeps a line only when the fix is a higher major and the line has no in-line fix", () => {
  const versions = ["0.9.0", "1.0.0", "1.0.2", "2.0.0", "2.0.1", "2.1.1"];
  const lines = strandedLines(versions, compileRange("< 2.0.1"), "2.0.1");
  assert.deepEqual(lines, [
    { major: 0, legacy: "0.9.0" },
    { major: 1, legacy: "1.0.2" },
  ]);
  // The fix lives in the vulnerable major: not stranded.
  assert.deepEqual(strandedLines(["0.1.7", "0.1.13"], compileRange("< 0.1.13"), "0.1.13"), []);
  assert.deepEqual(strandedLines(versions, compileRange("< 2.0.1"), "not-a-version"), []);
});

test("pinsVulnerable needs the range to admit legacy and exclude the fix", () => {
  assert.equal(pinsVulnerable("^1.0.2", "1.0.2", "2.0.1"), true);
  assert.equal(pinsVulnerable("^1.0.2 || ^2.0.1", "1.0.2", "2.0.1"), false);
  assert.equal(pinsVulnerable("*", "1.0.2", "2.0.1"), false);
  assert.equal(pinsVulnerable("garbage", "1.0.2", "2.0.1"), false);
});

const advisories = [
  {
    ghsa_id: "GHSA-aaaa",
    cve_id: "CVE-1",
    severity: "high",
    vulnerabilities: [
      {
        ecosystem: "npm",
        name: "nth-check",
        vulnerable_version_range: "< 2.0.1",
        first_patched_version: "2.0.1",
      },
    ],
  },
  {
    ghsa_id: "GHSA-bbbb",
    severity: "moderate",
    vulnerabilities: [
      {
        ecosystem: "npm",
        name: "low",
        vulnerable_version_range: "< 2.0.0",
        first_patched_version: "2.0.0",
      },
    ],
  },
  {
    ghsa_id: "GHSA-cccc",
    severity: "critical",
    withdrawn_at: "2024-01-01",
    vulnerabilities: [
      {
        ecosystem: "npm",
        name: "gone",
        vulnerable_version_range: "< 2.0.0",
        first_patched_version: "2.0.0",
      },
    ],
  },
  {
    ghsa_id: "GHSA-dddd",
    severity: "critical",
    vulnerabilities: [
      {
        ecosystem: "npm",
        name: "nofix",
        vulnerable_version_range: "< 2.0.0",
        first_patched_version: null,
      },
    ],
  },
];

test("severityStep keeps high or critical, live advisories with a fix", () => {
  const rows = severityStep(advisories);
  assert.deepEqual(
    rows.map((r) => r.package),
    ["nth-check"],
  );
});

test("strandedStep counts unreadable ranges instead of guessing", () => {
  const rows = [
    ...severityStep(advisories),
    { ghsa: "x", package: "odd", range: "???", firstPatched: "2.0.0" },
  ];
  const { out, unparsed } = strandedStep(rows, (n) =>
    n === "nth-check" ? ["1.0.2", "2.0.1"] : ["1.0.0"],
  );
  assert.equal(unparsed, 1);
  assert.deepEqual(
    out.map((r) => [r.package, r.legacy]),
    [["nth-check", "1.0.2"]],
  );
});

const MOCHA_FAIL = `
  135 passing (775ms)
  20 failing

  1) qwery
       pseudo-selectors
         :nth-of-type(expr):
     TypeError: getNCheck is not a function
      at nth-last-of-type (lib/pseudos.js:120:20)

  2) other:
     Error: second
`;

test("mocha summary and first error", () => {
  assert.deepEqual(parseMochaSummary(MOCHA_FAIL), { pass: 135, fail: 20, pending: 0 });
  assert.equal(firstError(MOCHA_FAIL), "TypeError: getNCheck is not a function");
  assert.equal(firstError("  155 passing (1s)\n"), null);
  assert.equal(
    firstError(
      "Error [ERR_REQUIRE_ESM]: require() of ES Module /x/tribunal/.work/census/N2/node_modules/d/src/index.js not supported.\n",
    ),
    "Error [ERR_REQUIRE_ESM]: require() of ES Module ./node_modules/d/src/index.js not supported.",
  );
  assert.equal(
    firstError("  ● Test suite failed to run\n\n    Cannot find module 'h' from 'a.ts'\n"),
    "Cannot find module 'h' from 'a.ts'",
  );
  assert.equal(
    firstError("TAP version 13\nnot ok 1 css transformed\n# fail  1\n"),
    "not ok 1 css transformed",
  );
  assert.deepEqual(parseMochaSummary("  1,286 passing (9s)\n  3 pending\n"), {
    pass: 1286,
    fail: 0,
    pending: 3,
  });
});

test("tap, jest and auto detection", () => {
  assert.deepEqual(parseTapSummary("# tests 5\n# pass 4\n# fail 1\n"), {
    pass: 4,
    fail: 1,
    pending: 0,
  });
  assert.deepEqual(parseJestSummary("Tests:       2 failed, 5 passed, 1 skipped, 8 total"), {
    pass: 5,
    fail: 2,
    pending: 1,
  });
  assert.equal(parseAuto("  7 passing").parser, "mocha");
  assert.equal(parseAuto("Tests: 1 passed, 1 total").parser, "jest");
  assert.equal(parseAuto("# pass 3").parser, "tap");
  assert.equal(parseAuto("nothing").parser, null);
});

const pair = {
  id: "T",
  package: "p",
  legacy: "1.0.0",
  officialFix: "2.0.0",
  expected: "official-fix-breaks",
  dependent: { repo: "o/r", tag: "v1", sha: "a".repeat(40), name: "r" },
  test: { argv: ["npx", "mocha"], parser: "mocha" },
};
const ok = (pass, fail, extra = {}) => ({
  pass,
  fail,
  pending: 0,
  ms: 1000,
  swapProven: true,
  copies: [],
  exit: fail ? 1 : 0,
  timedOut: false,
  firstError: fail ? "Error: x" : null,
  ...extra,
});

test("classify: fix breaks tests, prediction held", () => {
  const r = classify(pair, { baseline: ok(10, 0), official: ok(7, 3) });
  assert.equal(r.verdict, "STUCK");
  assert.equal(r.predictionHeld, true);
  assert.equal(r.firstError, "Error: x");
});

test("classify: fix passes, prediction missed", () => {
  const r = classify(pair, { baseline: ok(10, 0), official: ok(10, 0) });
  assert.equal(r.verdict, "USE OFFICIAL FIX");
  assert.equal(r.predictionHeld, false);
});

test("classify: fewer passes with zero failures still counts as broken", () => {
  assert.equal(classify(pair, { baseline: ok(10, 0), official: ok(4, 0) }).verdict, "STUCK");
});

test("classify excludes with a reason from the closed list", () => {
  const red = classify(pair, { baseline: ok(9, 1) });
  assert.equal(red.exclusion, "baseline-red");
  const slow = classify(pair, { baseline: ok(9, 0, { timedOut: true }) });
  assert.equal(slow.exclusion, "over-3-min");
  const unproven = classify(pair, {
    baseline: ok(9, 0),
    official: ok(9, 0, { swapProven: false }),
  });
  assert.equal(unproven.verdict, "EXCLUDED");
  for (const r of [red, slow, unproven]) {
    assert.ok(EXCLUSION_REASONS.includes(r.exclusion));
    assert.equal(r.predictionHeld, null);
  }
});

test("rerunCommand pins the commit and both versions", () => {
  const cmd = rerunCommand(pair);
  assert.match(cmd, /--sha a{40}/);
  assert.match(cmd, /--legacy 1\.0\.0/);
  assert.match(cmd, /--fix 2\.0\.0/);
  assert.match(cmd, new RegExp(`--pair ${pair.id} `));
});

test("buildRows keeps pre-registered order and tally counts held, missed, excluded", () => {
  const pre = {
    pairs: [
      { ...pair, id: "A" },
      { ...pair, id: "B" },
      { ...pair, id: "C" },
      { ...pair, id: "D" },
    ],
  };
  const results = [
    {
      id: "B",
      verdict: "STUCK",
      predictionHeld: true,
      legacyPass: 10,
      officialPass: 7,
      officialFail: 3,
      rerun: "r",
      source: "local",
    },
    {
      id: "A",
      verdict: "USE OFFICIAL FIX",
      predictionHeld: false,
      legacyPass: 10,
      officialPass: 10,
      officialFail: 0,
      rerun: "r",
      source: "local",
    },
    {
      id: "C",
      verdict: "EXCLUDED",
      exclusion: "flaky",
      predictionHeld: null,
      rerun: "r",
      source: "local",
    },
  ];
  const rows = buildRows(pre, results);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["A", "B", "C", "D"],
  );
  assert.equal(rows[3].status, "not-run");
  const t = tally(rows);
  assert.deepEqual(
    {
      held: t.held,
      judged: t.judged,
      missed: t.missed,
      excluded: t.excluded,
      notRun: t.notRun,
      stuck: t.stuck,
    },
    { held: 1, judged: 2, missed: ["A"], excluded: 1, notRun: 1, stuck: 1 },
  );
});

test("pickAttempt takes the first green run and publishes every attempt", () => {
  const a = (pass, fail, exit = fail ? 1 : 0) => ({ pass, fail, exit, ms: 5, timedOut: false });
  const flaky = pickAttempt([a(1285, 1), a(1286, 0)]);
  assert.equal(flaky.pass, 1286);
  assert.equal(flaky.attempts.length, 2);
  const broken = pickAttempt([a(135, 20), a(135, 20), a(130, 25)]);
  assert.equal(broken.fail, 20);
  assert.equal(pickAttempt([a(5, 0, 0)]).attempts.length, 1);
});

test("classify: a baseline that differs between attempts and never goes green is flaky", () => {
  const b = {
    ...ok(9, 1),
    attempts: [
      { pass: 9, fail: 1 },
      { pass: 8, fail: 2 },
    ],
  };
  assert.equal(classify(pair, { baseline: b }).exclusion, "flaky");
  const same = {
    ...ok(9, 1),
    attempts: [
      { pass: 9, fail: 1 },
      { pass: 9, fail: 1 },
    ],
  };
  assert.equal(classify(pair, { baseline: same }).exclusion, "baseline-red");
});

test("parseAuto: tape's double-space totals and ANSI-coloured old jest output", async () => {
  const { parseAuto } = await import("../census/lib.mjs");
  assert.deepEqual(parseAuto("# tests  5\n# pass  5\n\n# ok\n"), {
    parser: "tap",
    pass: 5,
    fail: 0,
    pending: 0,
  });
  const jest = "\u001b[1mTests:\u001b[22m \u001b[32m14 passed\u001b[39m, 14 total\n";
  assert.equal(parseAuto(jest).pass, 14);
  assert.equal(parseAuto(jest).parser, "jest");
});
