// Tests for scripts/stuck-intake.mjs (R15.14): form parsing, validation, comment text.
import test from "node:test";
import assert from "node:assert/strict";
import { parseForm, validate, comment, intake } from "../../scripts/stuck-intake.mjs";

const form = (o = {}) => {
  const f = {
    Package: "nth-check",
    "Vulnerable (legacy) version": "1.0.2",
    Advisory: "GHSA-rp65-9cf3-cjxr",
    "Official fixed version": "2.0.1",
    "Dependent package (optional)": "_No response_",
    ...o,
  };
  return Object.entries(f)
    .map(([k, v]) => `### ${k}\n\n${v}`)
    .join("\n\n");
};

test("parses an issue form body and accepts a good pair", () => {
  const v = validate(parseForm(form()));
  assert.equal(v.ok, true, v.errors.join());
  assert.equal(v.pair.advisory, "ghsa-rp65-9cf3-cjxr");
  assert.equal(v.pair.dependent, "");
});

test("rejects shell metacharacters and bad shapes", () => {
  for (const bad of [
    { Package: "x; rm -rf /" },
    { Package: "$(id)" },
    { Package: "a`b`" },
    { Package: "a b" },
    { Package: "../x" },
    { Package: "" },
    { "Vulnerable (legacy) version": "1.0" },
    { "Vulnerable (legacy) version": "1.0.2; id" },
    { Advisory: "CVE-2021-3803" },
    { Advisory: "ghsa-xxxx" },
    { "Official fixed version": "latest" },
    { "Dependent package (optional)": "a&b" },
  ]) {
    assert.equal(validate(parseForm(form(bad))).ok, false, JSON.stringify(bad));
  }
  assert.equal(validate(parseForm("")).ok, false);
  assert.equal(validate(parseForm(undefined)).ok, false);
});

test("comment wording matches R15.14", () => {
  const pair = { package: "p", legacy: "1.0.0", fix: "2.0.0", advisory: "ghsa-aaaa-bbbb-cccc" };
  assert.match(
    comment(pair, { total: 12, passed: 12, failed: 0 }),
    /Official fix works, use overrides \(12 of 12 tests pass\)/,
  );
  const s = comment(pair, { total: 12, passed: 9, failed: 3, firstError: "TypeError: x" });
  assert.match(s, /STUCK: official fix breaks 3 of 12 dependent tests/);
  assert.match(s, /TypeError: x/);
});

test("invalid input never runs the runner; a missing runner degrades with a clear comment", () => {
  let called = false;
  const spawn = () => ((called = true), { status: 0, stdout: "{}" });
  const r1 = intake({ ISSUE_BODY: form({ Package: "x;id" }) }, { spawn });
  assert.match(r1.body, /rejected/);
  const r2 = intake(
    { ISSUE_BODY: form() },
    { runner: "tribunal/census/does-not-exist.mjs", spawn },
  );
  assert.match(r2.body, /census runner not available/);
  assert.equal(called, false);
});

test("a valid pair passes argv, not a shell string, to the runner", () => {
  let seen;
  const spawn = (cmd, args) => {
    seen = [cmd, args];
    return { status: 0, stdout: '{"total":2,"passed":2,"failed":0}\n' };
  };
  const r = intake({ ISSUE_BODY: form() }, { runner: "package.json", spawn });
  assert.deepEqual(seen, [
    "node",
    ["package.json", "--package", "nth-check", "--legacy", "1.0.2", "--fix", "2.0.1", "--json"],
  ]);
  assert.match(r.body, /2 of 2 tests pass/);
});
