import type { NecroMap, Requirement } from "./model.js";
import { normalizeMap } from "./model.js";
import type { Result } from "./result.js";
import { err, ok } from "./result.js";
import type { SymbolRecord } from "./symbols.js";

export interface BindInput {
  id: string;
  text: string;
  locked: boolean;
  scarId?: string;
  anchors: { file: string; symbol: string }[];
}

export type BindError =
  | { kind: "duplicate"; id: string }
  | { kind: "symbol-not-found"; file: string; symbol: string };

/** Bind a requirement to the current hashes of its anchor symbols. */
export function bindRequirement(
  map: NecroMap,
  input: BindInput,
  symbolsByFile: ReadonlyMap<string, readonly SymbolRecord[]>,
): Result<NecroMap, BindError> {
  if (map.requirements.some((r) => r.id === input.id)) {
    return err({ kind: "duplicate", id: input.id });
  }
  const anchors: Requirement["anchors"] = [];
  for (const a of input.anchors) {
    const sym = symbolsByFile.get(a.file)?.find((s) => s.name === a.symbol);
    if (!sym) return err({ kind: "symbol-not-found", file: a.file, symbol: a.symbol });
    anchors.push({ file: a.file, symbol: a.symbol, hash: sym.hash, state: "match" });
  }
  const requirement: Requirement = {
    id: input.id,
    text: input.text,
    status: "bound",
    locked: input.locked,
    ...(input.scarId !== undefined ? { scarId: input.scarId } : {}),
    anchors,
    history: [],
  };
  return ok(normalizeMap({ ...map, requirements: [...map.requirements, requirement] }));
}
