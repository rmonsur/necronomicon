import { summarize } from "@necro/core";
import { loadCollisions, loadMap, quarantinePath, recordFile } from "@necro/core/node";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { defineTool, unwrap } from "../tool.js";

export const checkDriftTool = defineTool({
  name: "check_drift",
  description:
    "Re-hash a file (when `file` is given) and report bound, quarantined and locked-breach counts plus the quarantine report. Never exits non-zero for soft drift.",
  shape: {
    file: z.string().optional().describe("File to re-hash, relative to the project root"),
  },
  async run(args, env) {
    let elapsedMs: number | undefined;
    if (args.file !== undefined)
      elapsedMs = unwrap(await recordFile(env.root, args.file)).elapsedMs;
    const map = unwrap(await loadMap(env.root));
    const report = await readFile(quarantinePath(env.root), "utf8").catch(() => "");
    return {
      ...summarize(map),
      collisions: (await loadCollisions(env.root)).length,
      ...(elapsedMs !== undefined ? { elapsedMs } : {}),
      quarantine: report,
    };
  },
});
