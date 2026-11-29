import type { NecroMap } from "./model.js";
import type { SymbolRecord } from "./symbols.js";

export interface WorkerHash {
  worker: string;
  hash: string;
}

export interface SwarmCollision {
  requirementId: string;
  file: string;
  symbol: string;
  workers: WorkerHash[];
}

/** symbols per worker: worker name -> file -> symbols */
export type WorkerSymbols = ReadonlyMap<string, ReadonlyMap<string, readonly SymbolRecord[]>>;

/**
 * A collision exists when two or more workers changed the same anchored symbol
 * away from its bound hash, to different results.
 */
export function detectCollisions(map: NecroMap, workers: WorkerSymbols): SwarmCollision[] {
  const collisions: SwarmCollision[] = [];
  for (const req of map.requirements) {
    if (req.status === "superseded") continue;
    for (const anchor of req.anchors) {
      const changed: WorkerHash[] = [];
      for (const [worker, files] of [...workers].sort(([a], [b]) => (a < b ? -1 : 1))) {
        const sym = files.get(anchor.file)?.find((s) => s.name === anchor.symbol);
        if (sym && sym.hash !== anchor.hash) changed.push({ worker, hash: sym.hash });
      }
      const distinct = new Set(changed.map((c) => c.hash));
      if (changed.length >= 2 && distinct.size >= 2) {
        collisions.push({
          requirementId: req.id,
          file: anchor.file,
          symbol: anchor.symbol,
          workers: changed,
        });
      }
    }
  }
  return collisions;
}
