#!/usr/bin/env node
// Collects real Express route strings from published npm packages (W4 corpus for path-to-regexp).
// Rule (fixed before any rewrite was judged): npm search "keywords:express", sorted by
// popularity, first N packages; every .js file of the latest version (via jsDelivr), up to
// MAX_FILES per package and MAX_BYTES per file; every string literal starting with "/" passed
// to .get/.post/.put/.delete/.del/.patch/.all/.use/.route/.head/.options. Deduplicated, sorted.
// Usage: node tribunal/corpora/collect-routes.mjs [N] > tribunal/corpora/path-to-regexp.json
const N = Number(process.argv[2] ?? 150);
const MAX_FILES = 60;
const MAX_BYTES = 300_000;
const CALL =
  /\.(?:get|post|put|delete|del|patch|all|use|route|head|options)\(\s*(['"])(\/[^'"\n\\]{0,200})\1/g;

async function json(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(url, { headers: { "user-agent": "necronomicon-tribunal-corpus" } });
    if (r.ok) return r.json();
    if (r.status === 404) return null;
    await new Promise((res) => setTimeout(res, 1000 * (attempt + 1)));
  }
  return null;
}

async function text(url) {
  const r = await fetch(url);
  return r.ok ? r.text() : null;
}

async function searchPackages() {
  const out = [];
  for (let from = 0; out.length < N; from += 250) {
    const page = await json(
      `https://registry.npmjs.org/-/v1/search?text=keywords:express&size=250&from=${from}&popularity=1.0&quality=0.0&maintenance=0.0`,
    );
    if (!page?.objects?.length) break;
    for (const o of page.objects) out.push({ name: o.package.name, version: o.package.version });
  }
  return out.slice(0, N);
}

const packages = await searchPackages();
const found = new Map();
let scannedFiles = 0;
for (const { name, version } of packages) {
  const listing = await json(
    `https://data.jsdelivr.com/v1/packages/npm/${name}@${version}?structure=flat`,
  );
  const files = (listing?.files ?? [])
    .filter((f) => f.name.endsWith(".js") && !f.name.includes(".min.") && f.size <= MAX_BYTES)
    .map((f) => f.name)
    .sort()
    .slice(0, MAX_FILES);
  for (const file of files) {
    const body = await text(`https://cdn.jsdelivr.net/npm/${name}@${version}${file}`);
    if (!body) continue;
    scannedFiles++;
    for (const m of body.matchAll(CALL)) {
      const route = m[2];
      if (!found.has(route)) found.set(route, `${name}@${version}${file}`);
    }
  }
}

const inputs = [...found.entries()]
  .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  .map(([input, source]) => ({ input, source }));
process.stdout.write(
  `${JSON.stringify(
    {
      description: "Real Express route strings found in published npm packages",
      rule: "npm search keywords:express by popularity; .js files via jsDelivr; string literals starting with / passed to router methods",
      collectedAt: new Date().toISOString(),
      packages: packages.length,
      scannedFiles,
      count: inputs.length,
      inputs,
    },
    null,
    2,
  )}\n`,
);
