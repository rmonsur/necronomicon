import { checkSwarm, listWorktrees, resolveInside } from "@necro/core/node";
import { z } from "zod";
import { defineTool, unwrap } from "../tool.js";

export const checkSwarmTool = defineTool({
  name: "check_swarm",
  description:
    "Compare anchored symbol hashes across git worktrees (parallel Kiro Crew workers). Two workers that changed the same symbol to different results are a SwarmCollision, recorded in swarm.json so `necro gate` exits 2.",
  shape: {
    worktrees: z
      .array(z.string())
      .optional()
      .describe("Worker roots; default: `git worktree list`"),
  },
  async run(args, env) {
    const roots =
      args.worktrees !== undefined
        ? args.worktrees.map((w) => unwrap(resolveInside(env.root, w)))
        : await listWorktrees(env.root);
    return unwrap(await checkSwarm(env.root, roots));
  },
});
