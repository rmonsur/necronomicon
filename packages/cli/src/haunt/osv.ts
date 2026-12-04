/** OSV lookup for `haunt` (R14.3). Uses SUMMON's fetcher, so only api.osv.dev is contacted. */
import type { Fetcher } from "../summon/summon-io.js";
import { compareSemver, type OsvEvent } from "../summon/osv-range.js";
import type { LockGraph, LockPackage } from "./lockfile.js";

export interface Advisory {
  id: string;
  summary: string;
  /** First patched version for the installed version, if the advisory names one. */
  fixedIn: string | undefined;
}

export interface VulnerablePackage {
  pkg: LockPackage;
  advisories: Advisory[];
  /** Lowest version that fixes every advisory that has a fix; undefined when none has one. */
  patched: string | undefined;
}

interface OsvAffected {
  package?: { name?: string; ecosystem?: string };
  ranges?: { type?: string; events?: OsvEvent[] }[];
}

interface OsvVuln {
  id: string;
  summary?: string;
  details?: string;
  affected?: OsvAffected[];
}

/** The `fixed` event closing the interval that contains `version`, across all SEMVER ranges. */
export function fixedFor(vuln: OsvVuln, name: string, version: string): string | undefined {
  let best: string | undefined;
  for (const a of vuln.affected ?? []) {
    if (a.package?.name !== name || a.package.ecosystem !== "npm") continue;
    for (const range of a.ranges ?? []) {
      if (range.type !== "SEMVER" && range.type !== "ECOSYSTEM") continue;
      let start: string | undefined;
      for (const e of range.events ?? []) {
        if (e.introduced !== undefined) start = e.introduced;
        else if (e.fixed !== undefined && start !== undefined) {
          const inside = start === "0" || compareSemver(version, start) >= 0;
          if (inside && compareSemver(version, e.fixed) < 0)
            best = best === undefined || compareSemver(e.fixed, best) < 0 ? e.fixed : best;
          start = undefined;
        }
      }
    }
  }
  return best;
}

const BATCH = 500;

/** Scans production packages of the lockfile. Returns `error` text when OSV is unreachable. */
export async function scanLock(
  graph: LockGraph,
  fetcher: Fetcher,
): Promise<{ vulnerable: VulnerablePackage[]; error?: string }> {
  const prod = [...graph.packages.values()].filter((p) => !p.isDev);
  const unique = new Map<string, LockPackage>();
  for (const p of prod)
    if (!unique.has(`${p.name}@${p.version}`)) unique.set(`${p.name}@${p.version}`, p);
  const list = [...unique.values()].sort((a, b) =>
    `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`),
  );
  const ids = new Map<string, string[]>();
  for (let i = 0; i < list.length; i += BATCH) {
    const slice = list.slice(i, i + BATCH);
    const r = await fetcher.json<{ results?: { vulns?: { id: string }[] }[] }>(
      "https://api.osv.dev/v1/querybatch",
      {
        method: "POST",
        body: JSON.stringify({
          queries: slice.map((p) => ({
            package: { name: p.name, ecosystem: "npm" },
            version: p.version,
          })),
        }),
      },
    );
    if (!r.ok || !r.body)
      return { vulnerable: [], error: `OSV querybatch: ${r.error ?? "no body"}` };
    slice.forEach((p, j) => {
      const found = (r.body?.results?.[j]?.vulns ?? []).map((v) => v.id);
      if (found.length > 0) ids.set(`${p.name}@${p.version}`, found);
    });
  }
  const vulns = new Map<string, OsvVuln>();
  for (const id of new Set([...ids.values()].flat())) {
    const r = await fetcher.json<OsvVuln>(`https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`);
    if (!r.ok || !r.body)
      return { vulnerable: [], error: `OSV vulns/${id}: ${r.error ?? "no body"}` };
    vulns.set(id, r.body);
  }
  const vulnerable: VulnerablePackage[] = [];
  for (const [label, found] of ids) {
    const pkg = unique.get(label);
    if (!pkg) continue;
    const advisories = found.sort().map((id): Advisory => {
      const v = vulns.get(id);
      const fixedIn = v ? fixedFor(v, pkg.name, pkg.version) : undefined;
      return { id, summary: v?.summary ?? v?.details?.split("\n")[0] ?? "", fixedIn };
    });
    const fixes = advisories.flatMap((a) => (a.fixedIn === undefined ? [] : [a.fixedIn]));
    const patched =
      fixes.length === 0 ? undefined : fixes.reduce((a, b) => (compareSemver(a, b) >= 0 ? a : b));
    vulnerable.push({ pkg, advisories, patched });
  }
  return { vulnerable };
}
