import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  bindRequirement,
  emptyMap,
  extractSymbols,
  hasForbiddenKey,
  scarsToRequirements,
  type NecroMap,
  type SymbolRecord,
} from "@necro/core";
import { initProject, resolveInside, saveMap } from "@necro/core/node";
import { z } from "zod";
import { flagString, type ParsedArgs } from "../args.js";
import { emit, type Context } from "../context.js";

const seedSchema = z.object({
  requirements: z.array(
    z.object({
      id: z.string().min(1),
      text: z.string(),
      locked: z.boolean(),
      scarId: z.string().optional(),
      anchors: z.array(z.object({ file: z.string(), symbol: z.string() })),
    }),
  ),
  scars: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string(),
        kind: z.enum(["cve", "revert", "incident"]),
        source: z.string(),
        regressionVector: z.unknown(),
        requirementIds: z.array(z.string()).default([]),
      }),
    )
    .default([]),
});

async function symbolsFor(
  root: string,
  files: readonly string[],
): Promise<Map<string, SymbolRecord[]> | string> {
  const out = new Map<string, SymbolRecord[]>();
  for (const file of new Set(files)) {
    const inside = resolveInside(root, file);
    if (!inside.ok) return inside.error;
    try {
      out.set(file, extractSymbols(file, await readFile(inside.value, "utf8")));
    } catch {
      return `cannot read anchor file ${file}`;
    }
  }
  return out;
}

async function bindSeed(root: string, seedPath: string): Promise<NecroMap | string> {
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(resolve(root, seedPath), "utf8"));
  } catch {
    return `cannot read seed file ${seedPath}`;
  }
  if (hasForbiddenKey(raw)) return "seed file contains a forbidden key";
  const parsed = seedSchema.safeParse(raw);
  if (!parsed.success) return `seed file invalid: ${parsed.error.message}`;
  const symbols = await symbolsFor(root, parsed.data.requirements.flatMap((r) => r.anchors.map((a) => a.file)));
  if (typeof symbols === "string") return symbols;
  let map: NecroMap = { ...emptyMap(), scars: parsed.data.scars };
  for (const req of parsed.data.requirements) {
    const input = { id: req.id, text: req.text, locked: req.locked, anchors: req.anchors, ...(req.scarId !== undefined ? { scarId: req.scarId } : {}) };
    const bound = bindRequirement(map, input, symbols);
    if (!bound.ok) return `cannot bind ${req.id}: ${JSON.stringify(bound.error)}`;
    map = bound.value;
  }
  const { scars } = scarsToRequirements(map.scars);
  return { ...map, scars };
}

export async function init(args: ParsedArgs, ctx: Context): Promise<number> {
  const force = args.flags.has("force");
  const seedPath = flagString(args, "seed-file");
  const created = await initProject(ctx.root, force);
  if (!created.ok) {
    ctx.err(`necro init: ${created.error}`);
    return 1;
  }
  if (seedPath !== undefined) {
    const seeded = await bindSeed(ctx.root, seedPath);
    if (typeof seeded === "string") {
      ctx.err(`necro init: ${seeded}`);
      return 1;
    }
    await saveMap(ctx.root, seeded);
  }
  emit(ctx, `initialised ${created.value.length} files`, { files: created.value });
  return 0;
}
