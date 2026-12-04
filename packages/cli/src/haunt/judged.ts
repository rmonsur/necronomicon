/**
 * Judged drop-in lookup (R14.5). Reads committed data only, never the network:
 *  - `examples/<cap>/legacy/package.upstream.json` and `examples/<cap>/modern/dropin.cjs`
 *    say which package and version a drop-in replaces;
 *  - Tribunal round matrices come from `tribunal/rounds/round-N/matrix.json` when present,
 *    otherwise from the local `origin/tribunal-log` ref through `git show` (the same data the
 *    viewer renders).
 */
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { RunFn } from "./exec.js";

export interface RekorRef {
  logIndex: number;
  url: string;
}

export interface CellSummary {
  witness: string;
  observed: string;
  summary: string;
}

export interface TribunalVerdict {
  round: number;
  verdict: string;
  verified: boolean;
  cells: CellSummary[];
  /** Cells that are neither PASS nor N/A, printed so red cells are never hidden. */
  redCells: CellSummary[];
  preregister: RekorRef | undefined;
  matrix: RekorRef | undefined;
  runUrl: string | undefined;
}

export interface JudgedDropin {
  cap: string;
  dir: string;
  /** Undefined when no committed round has a row for this package. */
  tribunal: TribunalVerdict | undefined;
}

function rec(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v))
    : {};
}

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);

function rekor(v: unknown): RekorRef | undefined {
  const r = rec(v);
  const logIndex = r["logIndex"];
  const url = str(r["url"]);
  return typeof logIndex === "number" && url !== undefined ? { logIndex, url } : undefined;
}

/** Pure: pick a package's row out of one parsed matrix. Exported for tests. */
export function verdictFromMatrix(matrix: unknown, name: string): TribunalVerdict | undefined {
  const m = rec(matrix);
  const rows = Array.isArray(m["rows"]) ? m["rows"] : [];
  const row = rows.map(rec).find((r) => str(r["target"])?.toLowerCase() === name.toLowerCase());
  const round = m["round"];
  if (!row || typeof round !== "number") return undefined;
  const cellMap = rec(row["cells"]);
  const cells = Object.keys(cellMap)
    .sort()
    .map((witness): CellSummary => {
      const c = rec(cellMap[witness]);
      return { witness, observed: str(c["observed"]) ?? "?", summary: str(c["summary"]) ?? "" };
    });
  const notary = rec(m["notary"]);
  const verdict = str(row["verdict"]) ?? "UNKNOWN";
  return {
    round,
    verdict,
    verified: verdict === "VERIFIED",
    cells,
    redCells: cells.filter((c) => c.observed !== "PASS" && c.observed !== "N/A"),
    preregister: rekor(notary["preregister"]),
    matrix: rekor(notary["matrix"]),
    runUrl: str(notary["runUrl"]),
  };
}

async function matricesOnDisk(root: string): Promise<Map<number, unknown>> {
  const out = new Map<number, unknown>();
  const dir = join(root, "tribunal/rounds");
  if (!existsSync(dir)) return out;
  for (const name of await readdir(dir)) {
    const n = /^round-(\d+)$/.exec(name)?.[1];
    const file = join(dir, name, "matrix.json");
    if (n !== undefined && existsSync(file))
      out.set(Number(n), JSON.parse(await readFile(file, "utf8")));
  }
  return out;
}

async function matricesFromLogRef(root: string, run: RunFn): Promise<Map<number, unknown>> {
  const out = new Map<number, unknown>();
  const ls = await run(
    "git",
    ["-C", root, "ls-tree", "--name-only", "origin/tribunal-log", "rounds/"],
    {
      cwd: root,
      timeoutMs: 20_000,
    },
  );
  if (ls.code !== 0) return out;
  for (const line of ls.stdout.split("\n")) {
    const n = /^rounds\/round-(\d+)$/.exec(line.trim())?.[1];
    if (n === undefined) continue;
    const show = await run(
      "git",
      ["-C", root, "show", `origin/tribunal-log:rounds/round-${n}/matrix.json`],
      {
        cwd: root,
        timeoutMs: 20_000,
      },
    );
    if (show.code === 0) out.set(Number(n), JSON.parse(show.stdout));
  }
  return out;
}

/** Finds a drop-in for `name@version` and its latest committed Tribunal verdict. */
export async function findJudgedDropin(
  root: string,
  name: string,
  version: string,
  run: RunFn,
): Promise<JudgedDropin | undefined> {
  const examples = join(root, "examples");
  if (!existsSync(examples)) return undefined;
  let cap: string | undefined;
  for (const dir of (await readdir(examples)).sort()) {
    const upstream = join(examples, dir, "legacy/package.upstream.json");
    if (!existsSync(upstream) || !existsSync(join(examples, dir, "modern/dropin.cjs"))) continue;
    const j = rec(JSON.parse(await readFile(upstream, "utf8")));
    if (j["name"] === name && j["version"] === version) cap = dir;
  }
  if (cap === undefined) return undefined;
  const disk = await matricesOnDisk(root);
  const matrices = disk.size > 0 ? disk : await matricesFromLogRef(root, run);
  let tribunal: TribunalVerdict | undefined;
  for (const round of [...matrices.keys()].sort((a, b) => b - a)) {
    tribunal = verdictFromMatrix(matrices.get(round), name);
    if (tribunal) break;
  }
  return { cap, dir: join(examples, cap, "dropin"), tribunal };
}
