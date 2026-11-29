import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { performance } from "node:perf_hooks";
import { applySymbols, summarize, type DriftSummary } from "./drift.js";
import { decideGate, type GateDecision } from "./gate.js";
import {
  emptyMap,
  hasForbiddenKey,
  necroMapSchema,
  stableStringify,
  type NecroMap,
} from "./model.js";
import { renderQuarantine } from "./quarantine.js";
import type { Result } from "./result.js";
import { err, ok } from "./result.js";
import type { SwarmCollision } from "./swarm.js";
import { extractSymbols } from "./symbols.js";

export const NECRO_DIR = ".kiro/necronomicon";

export function mapPath(root: string): string {
  return join(root, NECRO_DIR, "map.json");
}

export function quarantinePath(root: string): string {
  return join(root, NECRO_DIR, "quarantine.md");
}

export function swarmPath(root: string): string {
  return join(root, NECRO_DIR, "swarm.json");
}

/** Resolve `candidate` under `root`; fail if it escapes (R5.13). */
export function resolveInside(root: string, candidate: string): Result<string> {
  const absolute = resolve(root, candidate);
  const rel = relative(resolve(root), absolute);
  if (rel === "" || rel.startsWith(`..${sep}`) || rel === ".." || isAbsolute(rel)) {
    return err(`path escapes project root: ${candidate}`);
  }
  return ok(absolute);
}

export async function loadMap(root: string): Promise<Result<NecroMap>> {
  let raw: string;
  try {
    raw = await readFile(mapPath(root), "utf8");
  } catch {
    return err(`cannot read ${mapPath(root)}; run \`necro init\` first`);
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return err(`${mapPath(root)} is not valid JSON`);
  }
  if (hasForbiddenKey(json)) return err(`${mapPath(root)} contains a forbidden key`);
  const parsed = necroMapSchema.safeParse(json);
  if (!parsed.success) return err(`${mapPath(root)} failed validation: ${parsed.error.message}`);
  return ok(parsed.data);
}

export async function saveMap(root: string, map: NecroMap): Promise<void> {
  await mkdir(join(root, NECRO_DIR), { recursive: true });
  await writeFile(mapPath(root), stableStringify(map), "utf8");
  await writeFile(quarantinePath(root), renderQuarantine(map), "utf8");
}

export async function initProject(root: string, force: boolean): Promise<Result<string[]>> {
  const existing = await loadMap(root);
  if (existing.ok && !force) return err("already initialised; pass --force to overwrite");
  await saveMap(root, emptyMap());
  return ok([mapPath(root), quarantinePath(root)]);
}

export interface RecordOutcome {
  elapsedMs: number;
  summary: DriftSummary;
}

/** Re-hash one file and update map + quarantine. Never throws (R2.1). */
export async function recordFile(root: string, file: string): Promise<Result<RecordOutcome>> {
  const started = performance.now();
  const inside = resolveInside(root, file);
  if (!inside.ok) return inside;
  const loaded = await loadMap(root);
  if (!loaded.ok) return loaded;
  let text: string;
  try {
    text = await readFile(inside.value, "utf8");
  } catch {
    return err(`cannot read ${file}`);
  }
  const rel = relative(resolve(root), inside.value).split(sep).join("/");
  const next = applySymbols(loaded.value, rel, extractSymbols(rel, text));
  await saveMap(root, next);
  return ok({ elapsedMs: performance.now() - started, summary: summarize(next) });
}

export async function loadCollisions(root: string): Promise<SwarmCollision[]> {
  try {
    const parsed: unknown = JSON.parse(await readFile(swarmPath(root), "utf8"));
    if (hasForbiddenKey(parsed) || !Array.isArray(parsed)) return [];
    return parsed as SwarmCollision[];
  } catch {
    return [];
  }
}

export async function saveCollisions(root: string, collisions: SwarmCollision[]): Promise<void> {
  await mkdir(dirname(swarmPath(root)), { recursive: true });
  await writeFile(swarmPath(root), stableStringify(collisions), "utf8");
}

export async function gateProject(root: string): Promise<Result<GateDecision>> {
  const loaded = await loadMap(root);
  if (!loaded.ok) return loaded;
  return ok(decideGate(loaded.value, await loadCollisions(root)));
}
