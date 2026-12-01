# Design: SUMMON (Design-First)

Goal: pick resurrection targets with code, not taste. Output a ranked, reproducible slate.

## Constraints

- Network only through `packages/cli/src/summon/summon-io.ts`. `@necro/core` stays offline.
- Only public, keyless endpoints: GitHub Advisory API (unauthenticated, 60 req/h), OSV, npm registry, npm downloads API, deps.dev, jsDelivr.
- Deterministic given a snapshot: every fetched response is cached under `tribunal/summon-cache/` (gitignored) and the slate records `snapshotAt`. Ranking and serialisation are pure functions with stable sorting.

## Pipeline

```
pool     GitHub reviewed npm advisories with CWE-1333 (ReDoS) or CWE-1321 (prototype pollution)
         -> unique package names (the class filter is external: pure-function bug classes)
versions for each package: OSV-affected versions x npm per-version weekly downloads
         -> the most-downloaded affected version
stale    deps.dev publishedAt of that version -> years_stale
pure     jsDelivr main file of that version -> detectImpurity (from @necro/core)
score    downloads x years_stale x has_osv x pure  (pure is 0 or 1; impure stays listed with score 0)
slate    top N by score, plus explicit includes in a separate list, written with sorted keys
```

## Interfaces

```ts
interface Candidate {
  name: string; version: string; weeklyDownloads: number; publishedAt: string; yearsStale: number;
  advisories: string[]; pure: boolean; impurity: string[]; score: number; source: "pool" | "explicit";
}
interface Slate { snapshotAt: string; pool: { advisories: number; packages: number }; formula: string; ranked: Candidate[]; explicit: Candidate[] }
function scoreCandidate(c: Omit<Candidate, "score">): number;      // pure
function rankSlate(cands: Candidate[], limit: number): Candidate[]; // pure, stable
```

## Risks

- Unauthenticated GitHub API rate limit. Mitigation: cache, page size 100, and a `GITHUB_TOKEN` env var is used if present (never required, never logged).
- Main-file purity is a proxy: a package can be impure in another file. The slate says "main-file purity".
