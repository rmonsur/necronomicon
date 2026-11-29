import { resolveInside, exhumeRepo } from "@necro/core/node";
import { z } from "zod";
import { defineTool, unwrap } from "../tool.js";

export const exhumeRepoTool = defineTool({
  name: "exhume_repo",
  description:
    "Walk a directory, hash every top-level symbol, compute git co-change clusters, and write a deterministic .kiro/specs/<cap>/design.md plus requirements.draft.md.",
  shape: {
    dir: z.string().min(1).describe("Directory to exhume, relative to the project root"),
    cap: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]*$/)
      .describe("Capability name for the spec folder"),
    force: z.boolean().optional().describe("Overwrite hand-written spec files"),
  },
  async run(args, env) {
    const dir = unwrap(resolveInside(env.root, args.dir));
    const out = unwrap(await exhumeRepo(dir, env.root, args.cap, args.force === true));
    return {
      files: out.report.files.map((f) => ({
        path: f.path,
        lines: f.lines,
        symbols: f.symbols.length,
      })),
      clusters: out.report.clusters,
      gitAvailable: out.report.gitAvailable,
      scars: out.scars,
      written: out.written,
    };
  },
});
