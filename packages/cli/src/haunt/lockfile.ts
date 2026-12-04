/** Lockfile graph for `haunt`: which installed packages exist and the chain that reaches one. */

export interface LockPackage {
  key: string;
  name: string;
  version: string;
  isDev: boolean;
  deps: readonly string[];
}

export interface LockGraph {
  rootLabel: string;
  packages: ReadonlyMap<string, LockPackage>;
  /** Names the root declares in `dependencies` and `optionalDependencies`. */
  rootDeps: readonly string[];
  /** Names declared in `dependencies`, `devDependencies` or `optionalDependencies` of the root. */
  directNames: ReadonlySet<string>;
}

function obj(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : {};
}

function keysOf(value: unknown): string[] {
  return Object.keys(obj(value)).filter(
    (k) => !["__proto__", "constructor", "prototype"].includes(k),
  );
}

function nameFromKey(key: string): string {
  const i = key.lastIndexOf("node_modules/");
  return key.slice(i + "node_modules/".length);
}

/** Parses `package-lock.json` (v2/v3) or `node_modules/.package-lock.json`. Root data from package.json. */
export function parseLock(lockText: string, manifestText: string): LockGraph | undefined {
  let lock: unknown;
  let manifest: unknown;
  try {
    lock = JSON.parse(lockText);
    manifest = JSON.parse(manifestText);
  } catch {
    return undefined;
  }
  const entries = obj(obj(lock)["packages"]);
  if (Object.keys(entries).length === 0) return undefined;
  const m = obj(manifest);
  const packages = new Map<string, LockPackage>();
  for (const [key, raw] of Object.entries(entries)) {
    if (key === "" || !key.includes("node_modules/")) continue;
    const e = obj(raw);
    if (e["link"] === true || typeof e["version"] !== "string") continue;
    const name = typeof e["name"] === "string" ? e["name"] : nameFromKey(key);
    packages.set(key, {
      key,
      name,
      version: e["version"],
      isDev: e["dev"] === true,
      deps: [
        ...new Set([
          ...keysOf(e["dependencies"]),
          ...keysOf(e["optionalDependencies"]),
          ...keysOf(e["peerDependencies"]),
        ]),
      ],
    });
  }
  const name = typeof m["name"] === "string" ? m["name"] : "(root)";
  const version = typeof m["version"] === "string" ? m["version"] : "0.0.0";
  return {
    rootLabel: `${name}@${version}`,
    packages,
    rootDeps: [...new Set([...keysOf(m["dependencies"]), ...keysOf(m["optionalDependencies"])])],
    directNames: new Set([
      ...keysOf(m["dependencies"]),
      ...keysOf(m["devDependencies"]),
      ...keysOf(m["optionalDependencies"]),
    ]),
  };
}

/** Node resolution over lock keys: nearest `node_modules/<dep>` walking up from `fromKey`. */
function resolveKey(graph: LockGraph, fromKey: string, dep: string): string | undefined {
  let base = fromKey;
  for (;;) {
    const candidate = base === "" ? `node_modules/${dep}` : `${base}/node_modules/${dep}`;
    if (graph.packages.has(candidate)) return candidate;
    if (base === "") return undefined;
    const i = base.lastIndexOf("/node_modules/");
    base = i === -1 ? "" : base.slice(0, i);
  }
}

/** Breadth-first chain from the root to `targetKey`: `["root@1", "a@2", "target@3"]`. */
export function chainTo(graph: LockGraph, targetKey: string): string[] | undefined {
  const parent = new Map<string, string>();
  const seen = new Set<string>([""]);
  const queue: string[] = [""];
  const label = (k: string): string => {
    const p = graph.packages.get(k);
    return p ? `${p.name}@${p.version}` : graph.rootLabel;
  };
  for (let head = 0; head < queue.length; head++) {
    const from = queue[head] ?? "";
    const deps = from === "" ? graph.rootDeps : (graph.packages.get(from)?.deps ?? []);
    for (const dep of deps) {
      const key = resolveKey(graph, from, dep);
      if (key === undefined || seen.has(key)) continue;
      seen.add(key);
      parent.set(key, from);
      if (key === targetKey) {
        const chain: string[] = [];
        for (let k: string | undefined = key; k !== undefined; k = parent.get(k))
          chain.unshift(label(k));
        return chain;
      }
      queue.push(key);
    }
  }
  return undefined;
}
