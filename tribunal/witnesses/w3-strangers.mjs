// W3 The Strangers: test suites of real public dependents that pin the legacy range.
// Each dependent runs twice in a fresh checkout: legacy pinned exactly (baseline), then the
// subject swapped in through package.json (+ overrides for nested copies). A dependent whose
// baseline produces no results is discarded and counted. PASS when every test green on legacy
// is green on the subject. `npm audit` advisory counts are recorded before and after.
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  checkout,
  count,
  freshDir,
  npmInstall,
  parseMochaJson,
  parseTap,
  readJson,
  sh,
  subjectPackageDir,
} from "../lib/common.mjs";

function pin(dir, pkg, spec) {
  const file = join(dir, "package.json");
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
    if (manifest[field]?.[pkg] !== undefined) manifest[field][pkg] = spec;
  }
  if (manifest.dependencies?.[pkg] === undefined && manifest.devDependencies?.[pkg] === undefined) {
    manifest.dependencies = { ...manifest.dependencies, [pkg]: spec };
  }
  manifest.overrides = { ...manifest.overrides, [pkg]: `$${pkg}` };
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
  rmSync(join(dir, "package-lock.json"), { force: true });
  rmSync(join(dir, "node_modules"), { recursive: true, force: true });
}

function installedVersion(dir, pkg) {
  try {
    return readJson(join(dir, "node_modules", pkg, "package.json")).version;
  } catch {
    return null;
  }
}

function audit(dir, pkg) {
  const r = sh("npm", ["audit", "--json", "--omit=dev"], { cwd: dir, timeoutMs: 120_000 });
  try {
    const doc = JSON.parse(r.stdout);
    const v = doc.vulnerabilities?.[pkg];
    return {
      total: doc.metadata?.vulnerabilities?.total ?? null,
      forPackage: v
        ? (v.via ?? []).filter((x) => typeof x === "object").map((x) => x.url ?? x.title)
        : [],
      severity: v?.severity ?? null,
    };
  } catch {
    return { total: null, forPackage: [], severity: null, error: r.stderr.slice(-300) };
  }
}

function runTests(dir, run) {
  if (run.kind === "mocha") {
    const r = sh(join(dir, "node_modules/.bin/mocha"), ["--reporter", "json", ...run.args], {
      cwd: dir,
      timeoutMs: 900_000,
    });
    if (!r.stdout.includes("{")) return { results: new Map(), error: r.stderr.slice(-800) };
    return { results: parseMochaJson(r.stdout).results };
  }
  if (run.kind === "tape") {
    const results = new Map();
    for (const file of run.files) {
      const r = sh(process.execPath, [file], { cwd: dir, timeoutMs: 300_000 });
      const parsed = parseTap(r.stdout, file);
      for (const [k, v] of parsed.results) results.set(k, v);
      if (parsed.results.size === 0)
        results.set(`${file} > (exit ${r.code})#1`, r.code === 0 ? "pass" : "fail");
    }
    return { results };
  }
  if (run.kind === "commands") {
    const results = new Map();
    for (const cmd of run.commands) {
      const r = sh(cmd[0] === "node" ? process.execPath : cmd[0], cmd.slice(1), {
        cwd: dir,
        timeoutMs: 300_000,
      });
      results.set(cmd.join(" "), r.code === 0 ? "pass" : "fail");
    }
    return { results };
  }
  throw new Error(`unknown run kind ${run.kind}`);
}

function runDependent(target, dep, subject) {
  const label = `${target.id}-w3-${dep.name}-${subject}`;
  const dir = freshDir("w3", label);
  checkout(dep.repo, dep.sha, dir);
  const spec =
    subject === "rewrite"
      ? `file:${subjectPackageDir(target, "rewrite")}`
      : subject === "control"
        ? target.control.version
        : target.legacy.version;
  pin(dir, target.legacy.name, spec);
  npmInstall(dir);
  const version = installedVersion(dir, target.legacy.name);
  const tests = runTests(dir, dep.run);
  return { version, audit: audit(dir, target.legacy.name), ...tests };
}

export function w3(target, subject) {
  const deps = target.w3 ?? [];
  if (deps.length === 0)
    return { observed: "N/A", detail: { reason: target.na?.W3 ?? "no dependent configured" } };
  const dependents = [];
  let discarded = 0;
  let regressions = 0;
  for (const dep of deps) {
    const base = runDependent(target, dep, "legacy");
    if (base.results.size === 0 || ![...base.results.values()].includes("pass")) {
      discarded++;
      dependents.push({
        dependent: `${dep.name}@${dep.version}`,
        discarded: true,
        reason: base.error ?? "baseline produced no passing tests",
      });
      continue;
    }
    const other = runDependent(target, dep, subject);
    const broken = [...base.results.entries()]
      .filter(([name, v]) => v === "pass" && other.results.get(name) !== "pass")
      .map(([name]) => ({ test: name, [subject]: other.results.get(name) ?? "missing" }));
    regressions += broken.length;
    dependents.push({
      dependent: `${dep.name}@${dep.version}`,
      installed: { legacy: base.version, [subject]: other.version },
      legacy: count(base.results),
      [subject]: count(other.results),
      greenOnLegacyNotGreenOnSubject: broken,
      audit: {
        legacy: base.audit,
        [subject]: other.audit,
        ...(subject === "rewrite"
          ? {
              note: "npm audit does not evaluate file: dependencies, so the rewrite's advisory count is cleared by the swap itself, not by an audit of its code. W2 and W5 are the security evidence.",
            }
          : {}),
      },
    });
  }
  const judged = dependents.filter((d) => !d.discarded);
  const observed = judged.length === 0 ? "RED" : regressions === 0 ? "PASS" : "RED";
  return { observed, detail: { dependents, discarded, judged: judged.length, regressions } };
}
