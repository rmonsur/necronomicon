/**
 * OSV range evaluation for npm (SEMVER ranges). OSV query responses do not list affected
 * versions for npm, so affected versions are computed from `introduced` / `fixed` /
 * `last_affected` events against the registry's version list.
 */

export interface OsvEvent {
  introduced?: string;
  fixed?: string;
  last_affected?: string;
}

interface Parsed {
  core: [number, number, number];
  pre: string[];
}

function parse(version: string): Parsed | undefined {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(version.trim());
  if (!m) return undefined;
  return {
    core: [Number(m[1]), Number(m[2]), Number(m[3])],
    pre: m[4] ? m[4].split(".") : [],
  };
}

function comparePre(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 0;
  if (a.length === 0) return 1;
  if (b.length === 0) return -1;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i];
    const y = b[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = /^\d+$/.test(x) ? Number(x) : undefined;
    const ny = /^\d+$/.test(y) ? Number(y) : undefined;
    if (nx !== undefined && ny !== undefined) {
      if (nx !== ny) return nx < ny ? -1 : 1;
    } else if (nx !== undefined) {
      return -1;
    } else if (ny !== undefined) {
      return 1;
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}

/** Semver precedence. Unparseable versions sort before everything and never match a range. */
export function compareSemver(a: string, b: string): number {
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return pa ? 1 : pb ? -1 : 0;
  for (let i = 0; i < 3; i++) {
    const d = (pa.core[i] ?? 0) - (pb.core[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return comparePre(pa.pre, pb.pre);
}

/** True when `version` falls in any introduced..fixed (or ..last_affected) interval. */
export function isAffected(version: string, events: readonly OsvEvent[]): boolean {
  if (!parse(version)) return false;
  let affected = false;
  for (const e of events) {
    if (e.introduced !== undefined) {
      if (e.introduced === "0" || compareSemver(version, e.introduced) >= 0) affected = true;
    } else if (e.fixed !== undefined) {
      if (compareSemver(version, e.fixed) >= 0) affected = false;
    } else if (e.last_affected !== undefined) {
      if (compareSemver(version, e.last_affected) > 0) affected = false;
    }
  }
  return affected;
}

export function affectedAmong(
  versions: readonly string[],
  ranges: readonly (readonly OsvEvent[])[],
): string[] {
  return versions.filter((v) => ranges.some((events) => isAffected(v, events))).sort(compareSemver);
}
