import { checkDriftTool } from "./check-drift.js";
import { checkSwarmTool } from "./check-swarm.js";
import { exhumeRepoTool } from "./exhume-repo.js";
import { generateReceiptTool } from "./generate-receipt.js";
import { mineScarsTool } from "./mine-scars.js";
import { supersedeReqTool } from "./supersede-req.js";
import { verifyTransmutationTool } from "./verify-transmutation.js";

/** Exactly seven tools (R5.9). */
export const TOOLS = [
  exhumeRepoTool,
  mineScarsTool,
  checkDriftTool,
  supersedeReqTool,
  verifyTransmutationTool,
  generateReceiptTool,
  checkSwarmTool,
] as const;
