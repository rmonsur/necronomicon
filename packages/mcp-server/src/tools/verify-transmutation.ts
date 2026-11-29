import { resolveInside, transmuteCapability } from "@necro/core/node";
import { z } from "zod";
import { defineTool, unwrap } from "../tool.js";

export const verifyTransmutationTool = defineTool({
  name: "verify_transmutation",
  description:
    "Run the clean-room AST firewall, the purity check and the seeded fast-check differential oracle for a capability. The model never self-certifies: the verdict comes from deterministic code.",
  shape: {
    cap: z.string().min(1).describe("Capability name under examples/, or a directory path"),
    modern: z.string().optional().describe("Alternative modern source file (for example a draft)"),
    trials: z.number().int().min(1).max(100000).optional(),
    seed: z.number().int().optional(),
  },
  async run(args, env) {
    const modern =
      args.modern !== undefined ? unwrap(resolveInside(env.root, args.modern)) : undefined;
    const out = unwrap(
      await transmuteCapability(env.root, args.cap, {
        ...(modern !== undefined ? { modern } : {}),
        ...(args.trials !== undefined ? { trials: args.trials } : {}),
        ...(args.seed !== undefined ? { seed: args.seed } : {}),
      }),
    );
    return { id: out.id, elapsedMs: out.elapsedMs, ...out.verdict };
  },
});
