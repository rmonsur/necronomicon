import type { NecroMap } from "./model.js";
import type { SwarmCollision } from "./swarm.js";

export type GateReason =
  | { kind: "locked-breach"; requirementId: string; symbols: string[]; scarId?: string }
  | { kind: "swarm-collision"; collision: SwarmCollision };

export interface GateDecision {
  exitCode: 0 | 2;
  reasons: GateReason[];
}

/** exit 2 only for a locked requirement that is suspect/orphaned, or an active collision (R2.7-R2.9). */
export function decideGate(map: NecroMap, collisions: readonly SwarmCollision[]): GateDecision {
  const reasons: GateReason[] = [];
  for (const r of map.requirements) {
    if (!r.locked || (r.status !== "suspect" && r.status !== "orphaned")) continue;
    const symbols = r.anchors.filter((a) => a.state !== "match").map((a) => a.symbol);
    reasons.push({
      kind: "locked-breach",
      requirementId: r.id,
      symbols,
      ...(r.scarId !== undefined ? { scarId: r.scarId } : {}),
    });
  }
  for (const collision of collisions) reasons.push({ kind: "swarm-collision", collision });
  return { exitCode: reasons.length > 0 ? 2 : 0, reasons };
}
