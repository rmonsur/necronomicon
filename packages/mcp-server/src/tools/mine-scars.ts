import { mineScars, normalizeMap, scarsToRequirements } from "@necro/core";
import { loadMap, readGitLog, resolveInside, saveMap } from "@necro/core/node";
import { z } from "zod";
import { defineTool, unwrap } from "../tool.js";

export const mineScarsTool = defineTool({
  name: "mine_scars",
  description:
    "Mine reverts, CVE ids, security fixes and regressions from git commit subjects. With apply=true, merge the scars into map.json and lock a requirement for each scar that has a regression vector.",
  shape: {
    dir: z
      .string()
      .optional()
      .describe("Git directory relative to the project root (default: root)"),
    apply: z.boolean().optional(),
  },
  async run(args, env) {
    const dir = unwrap(resolveInside(env.root, args.dir ?? "."));
    const commits = (await readGitLog(dir)) ?? [];
    const scars = mineScars(commits, []);
    if (args.apply !== true) return { scars, applied: false };
    const map = unwrap(await loadMap(env.root));
    const merged = scarsToRequirements([
      ...map.scars,
      ...scars.filter((s) => !map.scars.some((m) => m.id === s.id)),
    ]);
    const existing = new Set(map.requirements.map((r) => r.id));
    const next = normalizeMap({
      ...map,
      scars: merged.scars,
      requirements: [
        ...map.requirements,
        ...merged.requirements.filter((r) => !existing.has(r.id)),
      ],
    });
    await saveMap(env.root, next);
    return { scars: merged.scars, applied: true };
  },
});
