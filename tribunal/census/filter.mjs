#!/usr/bin/env node
// Census candidate filter (R15.4). Zero AI. Reads tribunal/census/data/advisories.json (the
// SUMMON advisory pool) and prints the count at every filter step.
//   node tribunal/census/filter.mjs [--min-downloads 100000]
// Steps (each prints its count):
//   0 pool                      advisories, vulnerability rows, packages
//   1 severity                  high or critical, not withdrawn, with a first patched version
//   2 stranded major line       the fix is in a higher MAJOR than a vulnerable line, and that line has
//                               no in-line fix (the highest affected version of the line is the legacy)
//   3 downloads                 weekly downloads of that exact legacy version above the threshold
// Step 4 (a dependent that pins the range) is census/dependents.mjs. Output: data/candidates.json.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compileRange, strandedLines } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const CACHE = join(here, "../.work/census-cache");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}
const MIN_DOWNLOADS = Number(arg("min-downloads", "100000"));

/** Steps 0 to 2 are pure functions of the advisory rows and the registry version list. */
export function severityStep(advisories) {
  const rows = [];
  for (const a of advisories) {
    if (a.withdrawn_at) continue;
    if (a.severity !== "high" && a.severity !== "critical") continue;
    for (const v of a.vulnerabilities) {
      if (v.ecosystem !== "npm" || !v.name || !v.first_patched_version) continue;
      rows.push({
        ghsa: a.ghsa_id,
        cve: a.cve_id,
        severity: a.severity,
        package: v.name,
        range: v.vulnerable_version_range,
        firstPatched: v.first_patched_version,
      });
    }
  }
  return rows;
}

export function strandedStep(rows, versionsOf) {
  const out = [];
  let unparsed = 0;
  for (const r of rows) {
    const versions = versionsOf(r.package);
    const test = compileRange(r.range);
    if (!test || !versions) {
      unparsed++;
      continue;
    }
    for (const line of strandedLines(versions, test, r.firstPatched)) {
      out.push({ ...r, line: line.major, legacy: line.legacy });
    }
  }
  return { out, unparsed };
}

async function cached(key, fetcher) {
  mkdirSync(CACHE, { recursive: true });
  const file = join(CACHE, `${key.replace(/[^\w.@-]/g, "_")}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const value = await fetcher();
  writeFileSync(file, JSON.stringify(value));
  return value;
}

const enc = (n) =>
  n.startsWith("@") ? `@${encodeURIComponent(n.slice(1))}` : encodeURIComponent(n);

async function fetchJson(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, {
        headers: { "user-agent": "necronomicon-census" },
        signal: AbortSignal.timeout(30_000),
      });
      if (r.status === 404) return null;
      if (r.ok) return await r.json();
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
  }
  return undefined; // unavailable after retries: counted, never guessed
}

async function pool(items, n, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    }),
  );
  return results;
}

async function main() {
  const snap = JSON.parse(readFileSync(join(here, "data/advisories.json"), "utf8"));
  const funnel = [];
  const note = (step, label, counts) => {
    funnel.push({ step, label, ...counts });
    console.log(
      `step ${step}  ${label.padEnd(44)} ${Object.entries(counts)
        .map(([k, v]) => `${k}=${v}`)
        .join("  ")}`,
    );
  };

  const vulnRows = snap.advisories.flatMap((a) =>
    a.vulnerabilities.filter((v) => v.ecosystem === "npm"),
  );
  note(0, "pool (SUMMON queries, all pages)", {
    advisories: snap.advisories.length,
    vulnerabilities: vulnRows.length,
    packages: new Set(vulnRows.map((v) => v.name)).size,
  });

  const sev = severityStep(snap.advisories);
  note(1, "high or critical, not withdrawn, has a fix", {
    advisories: new Set(sev.map((r) => r.ghsa)).size,
    vulnerabilities: sev.length,
    packages: new Set(sev.map((r) => r.package)).size,
  });

  const names = [...new Set(sev.map((r) => r.package))].sort();
  const versions = new Map();
  await pool(names, 8, async (name) => {
    const doc = await cached(`packument-${name}`, async () => {
      const d = await fetchJson(`https://registry.npmjs.org/${enc(name)}`);
      return d ? { versions: Object.keys(d.versions ?? {}) } : null;
    });
    if (doc) versions.set(name, doc.versions);
  });
  const { out: stranded, unparsed } = strandedStep(sev, (n) => versions.get(n));
  const lineKey = (r) => `${r.package}@${r.legacy}`;
  const strandedLinesN = new Set(stranded.map(lineKey)).size;
  note(2, "fix is a higher major than a vulnerable line", {
    advisories: new Set(stranded.map((r) => r.ghsa)).size,
    vulnerabilities: stranded.length,
    packages: new Set(stranded.map((r) => r.package)).size,
    "package@legacy": strandedLinesN,
    unparsed,
  });

  // Group advisories by (package, legacy): one candidate may carry several advisories.
  const byLine = new Map();
  for (const r of stranded) {
    const k = lineKey(r);
    const c = byLine.get(k) ?? {
      package: r.package,
      legacy: r.legacy,
      line: r.line,
      advisories: [],
    };
    c.advisories.push({
      ghsa: r.ghsa,
      cve: r.cve,
      severity: r.severity,
      range: r.range,
      firstPatched: r.firstPatched,
    });
    byLine.set(k, c);
  }
  const pkgNames = [...new Set([...byLine.values()].map((c) => c.package))].sort();
  const dl = new Map();
  const unavailable = [];
  await pool(pkgNames, 2, async (name) => {
    const doc = await cached(`downloads-${name}`, async () => {
      const d = await fetchJson(`https://api.npmjs.org/versions/${enc(name)}/last-week`);
      return d === undefined ? { unavailable: true } : d;
    });
    if (doc?.unavailable) unavailable.push(name);
    dl.set(name, doc?.downloads ?? {});
  });
  const withDl = [...byLine.values()].map((c) => ({
    ...c,
    weeklyDownloads: dl.get(c.package)?.[c.legacy] ?? 0,
  }));
  const kept = withDl
    .filter((c) => c.weeklyDownloads > MIN_DOWNLOADS)
    .sort((a, b) => b.weeklyDownloads - a.weeklyDownloads);
  note(3, `weekly downloads of legacy version > ${MIN_DOWNLOADS}`, {
    "package@legacy": kept.length,
    packages: new Set(kept.map((c) => c.package)).size,
    advisories: new Set(kept.flatMap((c) => c.advisories.map((a) => a.ghsa))).size,
    "download-stats-unavailable": unavailable.length,
  });

  writeFileSync(
    join(here, "data/candidates.json"),
    `${JSON.stringify({ advisoriesFetchedAt: snap.fetchedAt, minWeeklyDownloads: MIN_DOWNLOADS, funnel, candidates: kept }, null, 2)}\n`,
  );
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) await main();
