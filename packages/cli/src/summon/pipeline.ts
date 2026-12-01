/** SUMMON pipeline (spec 09 design): pool -> version -> staleness -> purity -> score. */
import { detectImpurity } from "@necro/core";
import {
  FORMULA,
  pickVersion,
  rankSlate,
  scoreCandidate,
  yearsBetween,
  type Candidate,
} from "./score.js";
import { affectedAmong, type OsvEvent } from "./osv-range.js";
import { nextLink, type Fetcher } from "./summon-io.js";

export interface Slate {
  snapshotAt: string;
  formula: string;
  purity: string;
  pool: { query: string[]; advisories: number; packages: number; unscored: number };
  ranked: Candidate[];
  explicit: Candidate[];
}

export interface SummonOptions {
  limit: number;
  snapshotAt: string;
  include: string[];
  pages: number;
  concurrency: number;
  log: (line: string) => void;
}

const CWES = ["1333", "1321"];

interface GhsaAdvisory {
  ghsa_id: string;
  vulnerabilities?: { package?: { ecosystem?: string; name?: string } }[];
}

interface OsvVuln {
  id: string;
  affected?: {
    package?: { name?: string; ecosystem?: string };
    versions?: string[];
    ranges?: { type?: string; events?: OsvEvent[] }[];
  }[];
}

interface Packument {
  time?: Record<string, string>;
  versions?: Record<string, { main?: string; deprecated?: string }>;
}

async function collectPool(
  fetcher: Fetcher,
  pages: number,
): Promise<{ names: string[]; advisories: number }> {
  const names = new Set<string>();
  let advisories = 0;
  for (const cwe of CWES) {
    let url: string | undefined =
      `https://api.github.com/advisories?ecosystem=npm&type=reviewed&cwes=${cwe}&per_page=100`;
    for (let page = 0; url && page < pages; page++) {
      const r: Awaited<ReturnType<typeof fetcher.json<GhsaAdvisory[]>>> =
        await fetcher.json<GhsaAdvisory[]>(url);
      if (!r.ok || !r.body) break;
      advisories += r.body.length;
      for (const a of r.body) {
        for (const v of a.vulnerabilities ?? []) {
          if (v.package?.ecosystem === "npm" && v.package.name) names.add(v.package.name);
        }
      }
      url = nextLink(r.link);
    }
  }
  return { names: [...names].sort(), advisories };
}

/** Map of affected version -> advisory ids, computed from OSV ranges and the registry list. */
async function affectedVersions(
  fetcher: Fetcher,
  name: string,
  registryVersions: readonly string[],
): Promise<{ versions: Map<string, string[]> } | string> {
  const r = await fetcher.json<{ vulns?: OsvVuln[] }>("https://api.osv.dev/v1/query", {
    method: "POST",
    body: JSON.stringify({ package: { name, ecosystem: "npm" } }),
  });
  if (!r.ok || !r.body) return `osv: ${r.error ?? "no body"}`;
  const versions = new Map<string, string[]>();
  for (const vuln of r.body.vulns ?? []) {
    const hits = new Set<string>();
    for (const a of vuln.affected ?? []) {
      if (a.package?.name !== name) continue;
      for (const v of a.versions ?? []) hits.add(v);
      const ranges = (a.ranges ?? []).filter((x) => x.type !== "GIT").map((x) => x.events ?? []);
      for (const v of affectedAmong(registryVersions, ranges)) hits.add(v);
    }
    for (const v of hits)
      versions.set(v, [...new Set([...(versions.get(v) ?? []), vuln.id])].sort());
  }
  return { versions };
}

function encodeName(name: string): string {
  return name.startsWith("@") ? `@${encodeURIComponent(name.slice(1))}` : encodeURIComponent(name);
}

/** Candidate main-file paths in the order Node would try them. */
export function mainCandidates(main: string | undefined): string[] {
  const m = (main ?? "index.js").replace(/^\.\//, "").replace(/\/$/, "");
  if (/\.(c|m)?js$/.test(m)) return [m];
  return [`${m}.js`, `${m}/index.js`, m];
}

async function purityOf(
  fetcher: Fetcher,
  name: string,
  version: string,
  main: string | undefined,
): Promise<{ pure: boolean; impurity: string[] } | string> {
  for (const file of mainCandidates(main)) {
    const r = await fetcher.text(`https://cdn.jsdelivr.net/npm/${name}@${version}/${file}`);
    if (r.ok && r.body !== undefined) {
      const findings = detectImpurity(r.body, file);
      const impurity = [...new Set(findings.map((f) => `${f.rule}: ${f.detail}`))].sort();
      return { pure: impurity.length === 0, impurity };
    }
  }
  return "jsdelivr: main file not found";
}

async function evaluate(
  fetcher: Fetcher,
  name: string,
  pinned: string | undefined,
  source: Candidate["source"],
  snapshotAt: string,
): Promise<Candidate> {
  const empty: Omit<Candidate, "score"> = {
    name,
    version: pinned ?? "",
    weeklyDownloads: 0,
    publishedAt: "",
    yearsStale: 0,
    advisories: [],
    pure: false,
    impurity: [],
    source,
  };
  const unscored = (reason: string): Candidate => ({ ...empty, score: 0, unscoredReason: reason });

  const pack = await fetcher.json<Packument>(`https://registry.npmjs.org/${encodeName(name)}`);
  if (!pack.ok || !pack.body) return unscored(`registry: ${pack.error ?? "no body"}`);
  const affected = await affectedVersions(fetcher, name, Object.keys(pack.body.versions ?? {}));
  if (typeof affected === "string") return unscored(affected);
  const dl = await fetcher.json<{ downloads?: Record<string, number> }>(
    `https://api.npmjs.org/versions/${encodeName(name)}/last-week`,
  );
  const downloads = dl.body?.downloads ?? {};
  let version = pinned;
  let weeklyDownloads = pinned ? (downloads[pinned] ?? 0) : 0;
  if (!version) {
    const pick = pickVersion([...affected.versions.keys()], downloads);
    if (!pick) return unscored("no affected versions in OSV");
    ({ version, weeklyDownloads } = pick);
  }
  const publishedAt = pack.body.time?.[version] ?? "";
  const purity = await purityOf(fetcher, name, version, pack.body.versions?.[version]?.main);
  if (typeof purity === "string")
    return { ...unscored(purity), version, weeklyDownloads, publishedAt };
  const candidate: Omit<Candidate, "score"> = {
    name,
    version,
    weeklyDownloads,
    publishedAt,
    yearsStale: yearsBetween(publishedAt, snapshotAt),
    advisories: affected.versions.get(version) ?? [],
    pure: purity.pure,
    impurity: purity.impurity,
    source,
  };
  return { ...candidate, score: scoreCandidate(candidate) };
}

async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, limit) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i] as T);
    }
  });
  await Promise.all(workers);
  return out;
}

export async function summon(fetcher: Fetcher, opts: SummonOptions): Promise<Slate> {
  const pool = await collectPool(fetcher, opts.pages);
  opts.log(`pool: ${pool.advisories} advisories, ${pool.names.length} packages`);
  let done = 0;
  const scored = await mapLimit(pool.names, opts.concurrency, async (name) => {
    const c = await evaluate(fetcher, name, undefined, "pool", opts.snapshotAt);
    if (++done % 25 === 0) opts.log(`scored ${done}/${pool.names.length}`);
    return c;
  });
  const explicit = await mapLimit(opts.include, opts.concurrency, async (spec) => {
    const at = spec.lastIndexOf("@");
    const name = at > 0 ? spec.slice(0, at) : spec;
    const version = at > 0 ? spec.slice(at + 1) : undefined;
    return evaluate(fetcher, name, version, "explicit", opts.snapshotAt);
  });
  return {
    snapshotAt: opts.snapshotAt,
    formula: FORMULA,
    purity: "main-file purity via @necro/core detectImpurity (proxy: other files are not checked)",
    pool: {
      query: CWES.map(
        (c) => `GitHub reviewed npm advisories, CWE-${c}, ${opts.pages} page(s) of 100`,
      ),
      advisories: pool.advisories,
      packages: pool.names.length,
      unscored: scored.filter((c) => c.unscoredReason).length,
    },
    ranked: rankSlate(scored, opts.limit),
    explicit: [...explicit].sort((a, b) => (a.name < b.name ? -1 : 1)),
  };
}
