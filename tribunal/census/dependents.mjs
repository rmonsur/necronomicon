#!/usr/bin/env node
// Census step 4 (R15.4/R15.5): for each candidate line find dependents that pin the vulnerable
// range. Zero AI. Discovery uses GitHub code search for the package name inside a root
// package.json (needs GITHUB_TOKEN; code search has no anonymous access). A dependent counts only
// when, at its newest release tag, its declared range admits the legacy version and excludes the
// first patched version. Output: data/dependents.json (committed, so later steps are offline).
//   GITHUB_TOKEN=... node tribunal/census/dependents.mjs [--limit-packages N]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { compileRange, parseVersion, compareVersions, pinsVulnerable } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const CACHE = join(here, "../.work/census-cache");
mkdirSync(CACHE, { recursive: true });

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}
const MAX_PER_PACKAGE = 6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.error("GITHUB_TOKEN is required for code search");
  process.exit(1);
}

async function ghSearch(q, page) {
  const url = `https://api.github.com/search/code?q=${encodeURIComponent(q)}&per_page=100&page=${page}`;
  for (let i = 0; i < 4; i++) {
    let r;
    try {
      r = await fetch(url, {
        headers: {
          authorization: `Bearer ${token}`,
          "user-agent": "necronomicon-census",
          accept: "application/vnd.github+json",
        },
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      await sleep(20_000);
      continue;
    }
    if (r.ok) return r.json();
    if (r.status === 403 || r.status === 429) {
      await sleep(65_000);
      continue;
    }
    return { items: [] };
  }
  return { items: [] };
}

export function listTags(repo) {
  const r = spawnSync("git", ["ls-remote", "--tags", `https://github.com/${repo}.git`], {
    encoding: "utf8",
    timeout: 60_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
  if (r.status !== 0) return [];
  // Annotated tags list twice; the peeled "^{}" line holds the commit SHA, which is what runs.
  const commits = new Map();
  for (const l of r.stdout.split("\n")) {
    const m = /^([0-9a-f]{40})\trefs\/tags\/(.+?)(\^\{\})?$/.exec(l);
    if (m && (m[3] || !commits.has(m[2]))) commits.set(m[2], m[1]);
  }
  return [...commits.entries()]
    .map(([tag, sha]) => ({ sha, tag }))
    .filter((t) => parseVersion(t.tag) && parseVersion(t.tag).pre.length === 0)
    .sort((a, b) => compareVersions(b.tag, a.tag));
}

async function rawPackageJson(repo, ref) {
  const key = `pj-${repo}-${ref}`.replace(/[^\w.@-]/g, "_");
  const file = join(CACHE, `${key}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const r = await fetch(`https://raw.githubusercontent.com/${repo}/${ref}/package.json`, {
    signal: AbortSignal.timeout(30_000),
  });
  const value = r.ok ? await r.json().catch(() => null) : null;
  writeFileSync(file, JSON.stringify(value));
  return value;
}

const rangeOf = (pj, pkg) =>
  pj?.dependencies?.[pkg] ?? pj?.devDependencies?.[pkg] ?? pj?.peerDependencies?.[pkg];

const lastFix = (c) =>
  c.advisories
    .map((a) => a.firstPatched)
    .sort(compareVersions)
    .pop();

async function mapLimit(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

async function main() {
  const cand = JSON.parse(readFileSync(join(here, "data/candidates.json"), "utf8"));
  const byPkg = new Map();
  for (const c of cand.candidates) byPkg.set(c.package, [...(byPkg.get(c.package) ?? []), c]);
  let pkgs = [...byPkg.keys()];
  const limit = Number(arg("limit-packages", "0"));
  if (limit > 0) pkgs = pkgs.slice(0, limit);
  const found = [];
  const repoCache = new Map();
  for (const pkg of pkgs) {
    const hits = new Map();
    for (const page of [1, 2]) {
      const res = await ghSearch(`"${pkg}" in:file filename:package.json path:/`, page);
      for (const it of res.items ?? [])
        if (it.path === "package.json") hits.set(it.repository.full_name, it.repository.fork);
      if ((res.items ?? []).length < 100) break;
      await sleep(7000);
    }
    await sleep(7000);
    console.log(`${pkg}: ${hits.size} repos with a root package.json mentioning it`);
    const repos = [...hits].filter(([, fork]) => !fork).map(([repo]) => repo);
    // Cheap pass first: the default branch must already pin the vulnerable range.
    const heads = await mapLimit(repos, 8, async (repo) => ({
      repo,
      pj: await rawPackageJson(repo, "HEAD"),
    }));
    const pinned = heads.filter(({ pj }) => {
      const range = rangeOf(pj, pkg);
      return range && byPkg.get(pkg).some((c) => pinsVulnerable(range, c.legacy, lastFix(c)));
    });
    console.log(`  ${pinned.length} pin it at HEAD`);
    let kept = 0;
    for (const { repo } of pinned) {
      if (kept >= MAX_PER_PACKAGE) break; // enough to choose from; the cap is published in the funnel
      if (!repoCache.has(repo)) repoCache.set(repo, listTags(repo)[0] ?? null);
      const t = repoCache.get(repo);
      if (!t) continue;
      const pj = await rawPackageJson(repo, t.tag);
      if (!pj?.name || pj.private) continue;
      const range = rangeOf(pj, pkg);
      if (!range) continue;
      for (const c of byPkg.get(pkg)) {
        if (pinsVulnerable(range, c.legacy, lastFix(c))) {
          kept++;
          found.push({
            package: pkg,
            legacy: c.legacy,
            dependent: pj.name,
            repo,
            tag: t.tag,
            sha: t.sha,
            range,
            scripts: { test: pj.scripts?.test ?? null },
            devOnly: !pj.dependencies?.[pkg],
          });
        }
      }
    }
  }
  writeFileSync(
    join(here, "data/dependents.json"),
    `${JSON.stringify(
      {
        searchedAt: new Date().toISOString(),
        packagesSearched: pkgs.length,
        maxDependentsPerPackage: MAX_PER_PACKAGE,
        linesSearched: cand.candidates.filter((c) => pkgs.includes(c.package)).length,
        found,
      },
      null,
      2,
    )}\n`,
  );
  const lines = new Set(found.map((f) => `${f.package}@${f.legacy}`));
  console.log(
    `step 4  dependents pinning the vulnerable range: package@legacy=${lines.size}  dependents=${found.length}`,
  );
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) await main();
