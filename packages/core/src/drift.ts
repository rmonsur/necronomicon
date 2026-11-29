import type { Anchor, NecroMap, Requirement, Status } from "./model.js";
import { normalizeMap } from "./model.js";
import type { SymbolRecord } from "./symbols.js";

function evaluateAnchor(anchor: Anchor, symbols: readonly SymbolRecord[]): Anchor {
  const found = symbols.find((s) => s.name === anchor.symbol);
  const base = { file: anchor.file, symbol: anchor.symbol, hash: anchor.hash };
  if (!found) return { ...base, state: "missing" };
  if (found.hash !== anchor.hash) return { ...base, state: "drift", currentHash: found.hash };
  return { ...base, state: "match" };
}

export function statusFromAnchors(anchors: readonly Anchor[]): Exclude<Status, "superseded"> {
  if (anchors.some((a) => a.state === "missing")) return "orphaned";
  if (anchors.some((a) => a.state === "drift")) return "suspect";
  return "bound";
}

function evaluateRequirement(
  req: Requirement,
  file: string,
  symbols: readonly SymbolRecord[],
): Requirement {
  if (req.status === "superseded") return req;
  const anchors = req.anchors.map((a) => (a.file === file ? evaluateAnchor(a, symbols) : a));
  return { ...req, anchors, status: statusFromAnchors(anchors) };
}

/** Re-evaluate every anchor that lives in `file` against freshly extracted symbols. Pure. */
export function applySymbols(
  map: NecroMap,
  file: string,
  symbols: readonly SymbolRecord[],
): NecroMap {
  const requirements = map.requirements.map((r) => evaluateRequirement(r, file, symbols));
  return normalizeMap({ ...map, requirements });
}

export function evaluateAll(
  map: NecroMap,
  symbolsByFile: ReadonlyMap<string, readonly SymbolRecord[]>,
): NecroMap {
  let current = map;
  for (const [file, symbols] of symbolsByFile) current = applySymbols(current, file, symbols);
  return current;
}

export interface DriftSummary {
  bound: number;
  quarantined: number;
  lockedBreaches: number;
}

export function summarize(map: NecroMap): DriftSummary {
  let bound = 0;
  let quarantined = 0;
  let lockedBreaches = 0;
  for (const r of map.requirements) {
    if (r.status === "bound") bound++;
    if (r.status === "suspect" || r.status === "orphaned") {
      if (r.locked) lockedBreaches++;
      else quarantined++;
    }
  }
  return { bound, quarantined, lockedBreaches };
}
