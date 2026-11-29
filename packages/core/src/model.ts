import { z } from "zod";

export const ANCHOR_STATES = ["match", "drift", "missing"] as const;
export const STATUSES = ["bound", "suspect", "orphaned", "superseded"] as const;

export type AnchorState = (typeof ANCHOR_STATES)[number];
export type Status = (typeof STATUSES)[number];

const anchorSchema = z.object({
  file: z.string().min(1),
  symbol: z.string().min(1),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  state: z.enum(ANCHOR_STATES).default("match"),
  currentHash: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional(),
});

const historySchema = z.object({
  action: z.enum(["supersede", "bind"]),
  at: z.string(),
  reason: z.string(),
  previousHashes: z.array(z.string()).default([]),
});

const requirementSchema = z.object({
  id: z.string().min(1),
  text: z.string(),
  status: z.enum(STATUSES),
  locked: z.boolean(),
  scarId: z.string().optional(),
  supersededBy: z.string().optional(),
  anchors: z.array(anchorSchema),
  history: z.array(historySchema).default([]),
});

const scarSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  kind: z.enum(["cve", "revert", "incident"]),
  source: z.string(),
  regressionVector: z.unknown(),
  requirementIds: z.array(z.string()),
});

export const necroMapSchema = z.object({
  version: z.literal(1),
  requirements: z.array(requirementSchema),
  scars: z.array(scarSchema),
});

export type Anchor = z.infer<typeof anchorSchema>;
export type HistoryEntry = z.infer<typeof historySchema>;
export type Requirement = z.infer<typeof requirementSchema>;
export type Scar = z.infer<typeof scarSchema>;
export type NecroMap = z.infer<typeof necroMapSchema>;

export function emptyMap(): NecroMap {
  return { version: 1, requirements: [], scars: [] };
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** True when a JSON value contains a prototype-polluting key at any depth. */
export function hasForbiddenKey(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasForbiddenKey);
  if (value !== null && typeof value === "object") {
    return Object.entries(value).some(([k, v]) => FORBIDDEN_KEYS.has(k) || hasForbiddenKey(v));
  }
  return false;
}

/** Serialise with recursively sorted keys so diffs are stable (R2.15). */
export function stableStringify(value: unknown): string {
  return `${JSON.stringify(sortKeys(value), null, 2)}\n`;
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = sortKeys((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

/** Normalises ordering of requirements and scars by id. */
export function normalizeMap(map: NecroMap): NecroMap {
  const byId = <T extends { id: string }>(a: T, b: T): number =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  return {
    version: 1,
    requirements: [...map.requirements].sort(byId),
    scars: [...map.scars].sort(byId),
  };
}
