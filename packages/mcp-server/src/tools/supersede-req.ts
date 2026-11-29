import { readFile } from "node:fs/promises";
import { extractSymbols, supersede, type SymbolRecord } from "@necro/core";
import { loadMap, resolveInside, saveMap } from "@necro/core/node";
import { z } from "zod";
import { defineTool, ToolFailure, unwrap } from "../tool.js";

export const supersedeReqTool = defineTool({
  name: "supersede_req",
  description:
    "Retire a drifted requirement in one step. Locked (scar) requirements need allowLocked=true. An optional replacement text creates a new requirement bound to the current symbol hashes.",
  shape: {
    id: z.string().min(1),
    reason: z.string().min(1),
    replacement: z.string().optional(),
    allowLocked: z.boolean().optional(),
  },
  async run(args, env) {
    const map = unwrap(await loadMap(env.root));
    const target = map.requirements.find((r) => r.id === args.id);
    const symbols = new Map<string, SymbolRecord[]>();
    for (const file of new Set(target?.anchors.map((a) => a.file) ?? [])) {
      const inside = resolveInside(env.root, file);
      if (!inside.ok) continue;
      const text = await readFile(inside.value, "utf8").catch(() => undefined);
      if (text !== undefined) symbols.set(file, extractSymbols(file, text));
    }
    const result = supersede(map, args.id, {
      reason: args.reason,
      at: env.today(),
      allowLocked: args.allowLocked === true,
      currentSymbols: symbols,
      ...(args.replacement !== undefined ? { replacementText: args.replacement } : {}),
    });
    if (!result.ok) throw new ToolFailure(`cannot supersede ${args.id}: ${result.error.kind}`);
    await saveMap(env.root, result.value);
    return { superseded: args.id };
  },
});
