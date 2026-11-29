import { issueReceipt } from "@necro/core/node";
import { z } from "zod";
import { defineTool, unwrap } from "../tool.js";

export const generateReceiptTool = defineTool({
  name: "generate_receipt",
  description:
    "Write the 15-line CONTRACT_DIFF.md for a capability, only from a stored VERIFIED_EQUIVALENT verdict. Refuses failed, rejected and refused results.",
  shape: { cap: z.string().min(1) },
  async run(args, env) {
    return unwrap(await issueReceipt(env.root, args.cap, env.today()));
  },
});
