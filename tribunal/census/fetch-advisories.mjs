#!/usr/bin/env node
// Census step 0: snapshot the SUMMON advisory pool (same two queries as
// packages/cli/src/summon/pipeline.ts: GitHub reviewed npm advisories, CWE-1333 and CWE-1321).
// Writes tribunal/census/data/advisories.json, a trimmed copy, so later steps are offline-repeatable.
//   node tribunal/census/fetch-advisories.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const CWES = ["1333", "1321"];
const SUMMON_PAGES = 3; // the SUMMON default cap, kept so the recount is comparable

function nextLink(link) {
  for (const part of (link ?? "").split(",")) {
    const m = /<([^>]+)>;\s*rel="next"/.exec(part);
    if (m) return m[1];
  }
  return undefined;
}

async function get(url) {
  const headers = { "user-agent": "necronomicon-census", accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return { body: await r.json(), link: r.headers.get("link") };
}

const all = new Map();
const perCwe = {};
let cappedAdvisories = 0;
for (const cwe of CWES) {
  let url = `https://api.github.com/advisories?ecosystem=npm&type=reviewed&cwes=${cwe}&per_page=100`;
  let page = 0;
  perCwe[cwe] = 0;
  while (url) {
    const { body, link } = await get(url);
    page++;
    perCwe[cwe] += body.length;
    if (page <= SUMMON_PAGES) cappedAdvisories += body.length;
    for (const a of body) {
      all.set(a.ghsa_id, {
        ghsa_id: a.ghsa_id,
        cve_id: a.cve_id,
        severity: a.severity,
        summary: a.summary,
        published_at: a.published_at,
        withdrawn_at: a.withdrawn_at,
        cwes: (a.cwes ?? []).map((c) => c.cwe_id),
        vulnerabilities: (a.vulnerabilities ?? []).map((v) => ({
          ecosystem: v.package?.ecosystem,
          name: v.package?.name,
          vulnerable_version_range: v.vulnerable_version_range,
          first_patched_version: v.first_patched_version,
        })),
      });
    }
    url = nextLink(link);
  }
}
const advisories = [...all.values()].sort((a, b) => a.ghsa_id.localeCompare(b.ghsa_id));
const snapshot = {
  fetchedAt: new Date().toISOString(),
  queries: CWES.map((c) => `GitHub reviewed npm advisories, CWE-${c}, per_page=100, all pages`),
  perCweRows: perCwe,
  summonCappedRows: cappedAdvisories,
  advisories,
};
writeFileSync(join(here, "data/advisories.json"), `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `rows per CWE: ${JSON.stringify(perCwe)}; SUMMON-capped (3 pages) rows: ${cappedAdvisories}`,
);
console.log(`distinct advisories: ${advisories.length}`);
