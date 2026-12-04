// W3 The Strangers: test suites of real public dependents that pin the legacy range.
// Each dependent runs twice in a fresh checkout: legacy pinned exactly (baseline), then the
// subject swapped in through package.json (+ overrides for nested copies). A dependent whose
// baseline produces no results is discarded and counted. Since round 3 the swap itself is
// proven twice: every installed copy must hold the subject's exact files (location check, by
// tree hash; since round 4 local subjects install from a packed tarball),
// and a poison package that throws on load must turn at least one legacy-green test red
// (poison control). PASS when the swap is proven and every test green on legacy is green on
// the subject. `npm audit` advisory counts are recorded before and after.
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, sep } from "node:path";
import {
  ROOT,
  WORK,
  checkout,
  must,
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

/**
 * Every installed copy of `pkg` under the dependent's node_modules (nested copies included),
 * as { at, resolved }: where npm put it and the real directory it points to. Version strings
 * cannot tell the rewrite from legacy (the drop-in reports the legacy version on purpose), so
 * the swap is proven by location instead.
 */
export function installedCopies(dir, pkg) {
  const copies = [];
  const visit = (nm) => {
    if (!existsSync(nm)) return;
    for (const name of readdirSync(nm)) {
      if (name.startsWith(".")) continue;
      const entries = name.startsWith("@")
        ? readdirSync(join(nm, name)).map((n) => `${name}/${n}`)
        : [name];
      for (const entry of entries) {
        const at = join(nm, entry);
        if (entry === pkg) copies.push({ at: relative(dir, at), resolved: realpathSync(at) });
        // Only real directories are walked; a symlinked package (file: dependency) is not
        // descended into, so the drop-in's own tree is never mistaken for the dependent's.
        if (!lstatSync(at).isSymbolicLink()) visit(join(at, "node_modules"));
      }
    }
  };
  visit(join(dir, "node_modules"));
  return copies;
}

/** SHA-256 over a package tree's relative paths and contents, ignoring its node_modules. */
export function treeHash(dir) {
  const files = [];
  const walk = (d) => {
    for (const name of readdirSync(d).sort()) {
      if (name === "node_modules") continue;
      const path = join(d, name);
      if (lstatSync(path).isDirectory()) walk(path);
      else files.push(path);
    }
  };
  walk(dir);
  const hash = createHash("sha256");
  for (const f of files) {
    hash.update(relative(dir, f).split(sep).join("/"));
    hash.update("\0");
    hash.update(readFileSync(f));
    hash.update("\0");
  }
  return hash.digest("hex");
}

/** `npm pack` a local package; returns the tarball and the tree hash of its contents. */
export function packLocal(sourceDir, label) {
  const out = freshDir("w3-packs", label);
  const packed = must(
    sh("npm", ["pack", "--silent", "--pack-destination", out, sourceDir], { cwd: out }),
    `npm pack ${sourceDir}`,
  );
  const tgz = join(out, packed.stdout.trim().split("\n").pop());
  const extracted = join(out, "contents");
  mkdirSync(extracted, { recursive: true });
  must(sh("tar", ["xzf", tgz, "-C", extracted, "--strip-components", "1"]), "tar");
  return { tgz, treeSha256: treeHash(extracted) };
}

/**
 * Poison control: a package with the legacy name and version whose entry throws on load.
 * If the dependent's suite still passes with it installed, the suite never loads the package
 * and cannot vouch for the rewrite.
 */
export function poisonPackageDir(target) {
  const dir = join(WORK, "packages", `${target.legacy.name}@${target.legacy.version}-poison`);
  if (!existsSync(join(dir, "package.json"))) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "package.json"),
      `${JSON.stringify({ name: target.legacy.name, version: target.legacy.version, main: "index.js", license: "MIT" }, null, 2)}\n`,
    );
    writeFileSync(
      join(dir, "index.js"),
      `throw new Error(${JSON.stringify(`tribunal poison control: ${target.legacy.name} was loaded`)});\n`,
    );
  }
  return dir;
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
  const local =
    subject === "rewrite"
      ? subjectPackageDir(target, "rewrite")
      : subject === "poison"
        ? poisonPackageDir(target)
        : null;
  // Since round 4 a local subject is installed from a packed tarball, as a published package
  // would be: npm copies it into node_modules and dedupes its dependencies with the
  // dependent's. A symlinked file: directory would load its own copy of every dependency.
  const packed = local ? packLocal(local, label) : null;
  const spec = packed
    ? `file:${packed.tgz}`
    : subject === "control"
      ? target.control.version
      : target.legacy.version;
  pin(dir, target.legacy.name, spec);
  npmInstall(dir);
  // Since round 5: a dependent whose main file is built, not committed (d3-hcg's build/), runs
  // its own build step first. Each command is an argument array and must exit 0.
  for (const cmd of dep.prepare ?? []) {
    must(
      sh(cmd[0] === "node" ? process.execPath : cmd[0], cmd.slice(1), { cwd: dir }),
      cmd.join(" "),
    );
  }
  const version = installedVersion(dir, target.legacy.name);
  const copies = installedCopies(dir, target.legacy.name);
  // Location check: with a local subject, every installed copy must hold exactly the packed
  // subject's files (same tree hash), so the dependent cannot be running another build.
  const location = packed
    ? {
        expected: { source: relative(ROOT, local) || local, treeSha256: packed.treeSha256 },
        copies: copies.map((c) => ({ at: c.at, treeSha256: treeHash(c.resolved) })),
        ok: copies.length > 0 && copies.every((c) => treeHash(c.resolved) === packed.treeSha256),
      }
    : { copies: copies.map((c) => ({ at: c.at })), ok: copies.length > 0 };
  const tests = runTests(dir, dep.run);
  return {
    version,
    location,
    audit: subject === "poison" ? null : audit(dir, target.legacy.name),
    ...tests,
  };
}

/** Tests green on the baseline that are not green on the other run. */
function brokenTests(base, other, label) {
  return [...base.results.entries()]
    .filter(([name, v]) => v === "pass" && other.results.get(name) !== "pass")
    .map(([name]) => ({ test: name, [label]: other.results.get(name) ?? "missing" }));
}

export function w3(target, subject) {
  const deps = target.w3 ?? [];
  if (deps.length === 0)
    return { observed: "N/A", detail: { reason: target.na?.W3 ?? "no dependent configured" } };
  const dependents = [];
  let discarded = 0;
  let regressions = 0;
  let unproven = 0;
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
    // Poison control: the suite must go red when the package throws on load.
    const poison = runDependent(target, dep, "poison");
    const poisoned = brokenTests(base, poison, "poison");
    const other = runDependent(target, dep, subject);
    const broken = brokenTests(base, other, subject);
    const swapFailures = [
      ...(poisoned.length === 0 ? ["poison control broke no legacy-green test"] : []),
      ...(poison.location.ok ? [] : ["poison package did not resolve where it was installed"]),
      ...(other.location.ok ? [] : [`not every installed copy resolves to the ${subject}`]),
    ];
    const swapProven = swapFailures.length === 0;
    if (!swapProven) unproven++;
    regressions += broken.length;
    dependents.push({
      dependent: `${dep.name}@${dep.version}`,
      installed: { legacy: base.version, [subject]: other.version },
      location: { legacy: base.location, poison: poison.location, [subject]: other.location },
      poisonControl: {
        greenOnLegacyNotGreenOnPoison: poisoned.length,
        of: count(base.results).pass,
        poison: count(poison.results),
        error: poison.error ?? null,
      },
      swapProven,
      ...(swapProven ? {} : { swapFailures }),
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
  // PASS needs at least one judged dependent, no regressions, and a proven swap for every
  // judged dependent (location check + poison control).
  const observed = judged.length > 0 && regressions === 0 && unproven === 0 ? "PASS" : "RED";
  return {
    observed,
    detail: { dependents, discarded, judged: judged.length, regressions, swapUnproven: unproven },
  };
}
