import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { promisify } from "node:util";
import { loadMap, saveCollisions } from "./drift-io.js";
import type { Result } from "./result.js";
import { err, ok } from "./result.js";
import { detectCollisions, type SwarmCollision } from "./swarm.js";
import { extractSymbols, type SymbolRecord } from "./symbols.js";

const run = promisify(execFile);

/** Worktree roots from `git worktree list --porcelain`, excluding the main checkout `root`. */
export async function listWorktrees(root: string): Promise<string[]> {
  try {
    const { stdout } = await run("git", ["worktree", "list", "--porcelain"], { cwd: root });
    return stdout
      .split("\n")
      .filter((l) => l.startsWith("worktree "))
      .map((l) => l.slice("worktree ".length));
  } catch {
    return [];
  }
}

export interface SwarmReport {
  workers: string[];
  collisions: SwarmCollision[];
}

/** Hash every anchored symbol in each worker root and record collisions in swarm.json (R2.14). */
export async function checkSwarm(
  root: string,
  workerRoots: readonly string[],
): Promise<Result<SwarmReport>> {
  const loaded = await loadMap(root);
  if (!loaded.ok) return loaded;
  const files = [
    ...new Set(loaded.value.requirements.flatMap((r) => r.anchors.map((a) => a.file))),
  ].sort();
  const workers = new Map<string, Map<string, SymbolRecord[]>>();
  for (const workerRoot of workerRoots) {
    const symbols = new Map<string, SymbolRecord[]>();
    for (const file of files) {
      try {
        symbols.set(file, extractSymbols(file, await readFile(join(workerRoot, file), "utf8")));
      } catch {
        // a worker that lacks the file simply has no symbols there
      }
    }
    workers.set(uniqueName(workers, workerRoot), symbols);
  }
  if (workers.size === 0) return err("no worker roots given");
  const collisions = detectCollisions(loaded.value, workers);
  await saveCollisions(root, collisions);
  return ok({ workers: [...workers.keys()], collisions });
}

function uniqueName(existing: ReadonlyMap<string, unknown>, root: string): string {
  const base = basename(root) || root;
  let name = base;
  for (let i = 2; existing.has(name); i++) name = `${base}#${i}`;
  return name;
}
