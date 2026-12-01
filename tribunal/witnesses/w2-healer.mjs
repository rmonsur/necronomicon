// W2 The Healer: regression tests added by the CVE fix commits.
// The tests are found mechanically: every test title added by the fix commit's diff.
// PASS when at least one of them fails on legacy and every one of them passes on the subject.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { WORK, checkout, must, sh, subjectPackageDir } from "../lib/common.mjs";
import { runSuite } from "../lib/suite.mjs";

const TITLE = {
  mocha: /^\+\s*it\(\s*(['"`])((?:\\.|(?!\1).)*)\1/,
  tape: /^\+\s*(?:test|t\.test)\(\s*(['"`])((?:\\.|(?!\1).)*)\1/,
};

/** Test titles added between the fix commit's first parent and the fix commit. */
export function addedTitles(repo, fixSha, files, kind) {
  const dir = join(WORK, "history", fixSha);
  if (!existsSync(join(dir, ".git"))) checkout(repo, fixSha, dir);
  must(
    sh("git", ["fetch", "-q", "--depth", "2", "origin", fixSha], { cwd: dir, timeoutMs: 300_000 }),
    "fetch parent",
  );
  const diff = must(
    sh("git", ["diff", `${fixSha}^1`, fixSha, "--", ...files], { cwd: dir }),
    "git diff",
  ).stdout;
  const titles = [];
  for (const line of diff.split("\n")) {
    const m = TITLE[kind].exec(line);
    if (m) titles.push(m[2].replace(/\\(['"`])/g, "$1"));
  }
  return titles;
}

function outcome(results, title) {
  if (title.startsWith("file:")) {
    const file = title.slice(5);
    const entries = [...results.entries()].filter(([name]) => name.startsWith(`${file} >`));
    if (entries.length === 0) return "missing";
    return entries.every(([, v]) => v === "pass") ? "pass" : "fail";
  }
  const matches = [...results.entries()].filter(([name]) => {
    const bare = name.replace(/#\d+$/, "");
    return bare === title || bare.endsWith(` ${title}`) || bare.endsWith(`> ${title}`);
  });
  if (matches.length === 0) return "missing";
  return matches.every(([, v]) => v === "pass") ? "pass" : "fail";
}

export function w2(target, subject) {
  const fixes = target.w2 ?? [];
  if (fixes.length === 0)
    return { observed: "N/A", detail: { reason: target.na?.W2 ?? "no fix commit with tests" } };
  const tests = [];
  for (const fix of fixes) {
    let titles = addedTitles(fix.repo, fix.sha, fix.testFiles, fix.run.kind);
    // A fix that adds a test file of bare assertions (no named tests) is judged per file.
    if (titles.length === 0 && fix.run.kind === "tape")
      titles = fix.testFiles.map((f) => `file:${f}`);
    if (titles.length === 0) {
      tests.push({
        advisory: fix.advisory,
        fix: fix.sha,
        title: null,
        note: "fix commit added no test",
      });
      continue;
    }
    const suite = { ...fix, entry: fix.entry };
    const only = fix.run.kind === "mocha" ? titles : undefined;
    const legacy = runSuite(
      suite,
      subjectPackageDir(target, "legacy"),
      `${target.id}-w2-${fix.sha.slice(0, 7)}-legacy`,
      { only },
    );
    const other = runSuite(
      suite,
      subjectPackageDir(target, subject),
      `${target.id}-w2-${fix.sha.slice(0, 7)}-${subject}`,
      { only },
    );
    for (const title of titles) {
      tests.push({
        advisory: fix.advisory,
        fix: fix.sha.slice(0, 12),
        title,
        legacy: outcome(legacy.results, title),
        [subject]: outcome(other.results, title),
      });
    }
  }
  const judged = tests.filter((t) => t.title !== null);
  if (judged.length === 0)
    return { observed: "N/A", detail: { reason: "no fix commit added a test", tests } };
  const discriminating = judged.filter((t) => t.legacy === "fail");
  const subjectFailures = judged.filter((t) => t[subject] !== "pass");
  const observed = discriminating.length > 0 && subjectFailures.length === 0 ? "PASS" : "RED";
  return {
    observed,
    detail: {
      healerTests: judged.length,
      failOnLegacy: discriminating.length,
      [`passOn${subject[0].toUpperCase()}${subject.slice(1)}`]:
        judged.length - subjectFailures.length,
      tests,
    },
  };
}
