import type { NecroMap, Requirement } from "./model.js";
import { normalizeMap } from "./model.js";
import type { Result } from "./result.js";
import { err, ok } from "./result.js";
import type { SymbolRecord } from "./symbols.js";

export interface SupersedeOptions {
  reason: string;
  /** Caller-supplied timestamp string (core never reads the clock). */
  at: string;
  allowLocked?: boolean;
  replacementText?: string;
  /** Current symbols per file, needed to bind a replacement requirement. */
  currentSymbols?: ReadonlyMap<string, readonly SymbolRecord[]>;
}

export type SupersedeError =
  | { kind: "not-found"; id: string }
  | { kind: "locked"; id: string }
  | { kind: "already-superseded"; id: string };

function bindReplacement(
  original: Requirement,
  newId: string,
  opts: SupersedeOptions,
): Requirement {
  const anchors = original.anchors.map((a) => {
    const current = opts.currentSymbols?.get(a.file)?.find((s) => s.name === a.symbol);
    return current
      ? { file: a.file, symbol: a.symbol, hash: current.hash, state: "match" as const }
      : { ...a, state: "missing" as const };
  });
  return {
    id: newId,
    text: opts.replacementText ?? original.text,
    status: anchors.some((a) => a.state === "missing") ? "orphaned" : "bound",
    locked: original.locked,
    ...(original.scarId !== undefined ? { scarId: original.scarId } : {}),
    anchors,
    history: [
      { action: "bind", at: opts.at, reason: `replaces ${original.id}`, previousHashes: [] },
    ],
  };
}

export function supersede(
  map: NecroMap,
  id: string,
  opts: SupersedeOptions,
): Result<NecroMap, SupersedeError> {
  const target = map.requirements.find((r) => r.id === id);
  if (!target) return err({ kind: "not-found", id });
  if (target.status === "superseded") return err({ kind: "already-superseded", id });
  if (target.locked && opts.allowLocked !== true) return err({ kind: "locked", id });

  const replacementId = opts.replacementText !== undefined ? `${id}.v2` : undefined;
  const retired: Requirement = {
    ...target,
    status: "superseded",
    ...(replacementId !== undefined ? { supersededBy: replacementId } : {}),
    history: [
      ...target.history,
      {
        action: "supersede",
        at: opts.at,
        reason: opts.reason,
        previousHashes: target.anchors.map((a) => a.hash),
      },
    ],
  };
  const requirements = map.requirements.map((r) => (r.id === id ? retired : r));
  if (replacementId !== undefined) requirements.push(bindReplacement(target, replacementId, opts));
  return ok(normalizeMap({ ...map, requirements }));
}
