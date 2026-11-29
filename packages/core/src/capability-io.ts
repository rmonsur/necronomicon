import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { isAbsolute, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Capability } from "./differential.js";
import { hasForbiddenKey } from "./model.js";
import { tsImport } from "tsx/esm/api";
import { z } from "zod";

const configSchema = z.object({
  id: z.string().min(1),
  legacy: z.object({ source: z.string(), adapter: z.string(), export: z.string() }),
  modern: z.object({ source: z.string(), export: z.string() }).optional(),
  harness: z.string().optional(),
  trials: z.number().int().positive().default(2000),
  seed: z.number().int().default(20261129),
  isolatedImpurity: z
    .array(z.object({ rule: z.string(), detail: z.string(), reason: z.string() }))
    .default([]),
});

export type CapabilityConfig = z.infer<typeof configSchema>;
type Fn = (input: never) => unknown;

export interface LoadedCapability {
  config: CapabilityConfig;
  dir: string;
  legacySource: string;
  modernSource: string;
  modernPath: string;
  capability: Capability<unknown, unknown>;
}

/** `cap` is either an example name under `examples/` or a directory path. */
export function capabilityDir(root: string, cap: string): string {
  return isAbsolute(cap) ? cap : resolve(root, cap.includes("/") ? cap : join("examples", cap));
}

function pickFunction(mod: unknown, name: string, what: string): Fn {
  const value = (mod as Record<string, unknown> | null)?.[name];
  if (typeof value !== "function")
    throw new Error(`${what} does not export a function named "${name}"`);
  return value as Fn;
}

export async function readCapabilityConfig(dir: string): Promise<CapabilityConfig> {
  const raw: unknown = JSON.parse(await readFile(join(dir, "necro.config.json"), "utf8"));
  if (hasForbiddenKey(raw)) throw new Error("necro.config.json contains a forbidden key");
  return configSchema.parse(raw);
}

export async function loadCapability(
  dir: string,
  modernOverride?: string,
): Promise<LoadedCapability> {
  const config = await readCapabilityConfig(dir);
  if (!config.modern || !config.harness) {
    throw new Error(`capability ${config.id} declares no modern rewrite or harness`);
  }
  const legacyPath = resolve(dir, config.legacy.source);
  const modernPath = modernOverride ?? resolve(dir, config.modern.source);
  const legacyMod: unknown = createRequire(import.meta.url)(resolve(dir, config.legacy.adapter));
  const modernMod: unknown = await tsImport(pathToFileURL(modernPath).href, import.meta.url);
  const legacy = pickFunction(legacyMod, config.legacy.export, "legacy adapter");
  const modern = pickFunction(modernMod, config.modern.export, modernPath);

  const harnessMod: unknown = await tsImport(
    pathToFileURL(resolve(dir, config.harness)).href,
    import.meta.url,
  );
  const build = (harnessMod as { buildCapability?: unknown }).buildCapability;
  if (typeof build !== "function")
    throw new Error("harness must export buildCapability({ legacy, modern })");
  const capability = build({ legacy, modern }) as Capability<unknown, unknown>;

  return {
    config,
    dir,
    legacySource: await readFile(legacyPath, "utf8"),
    modernSource: await readFile(modernPath, "utf8"),
    modernPath,
    capability,
  };
}
