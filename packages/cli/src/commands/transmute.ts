import { resolve } from "node:path";
import type { TransmuteVerdict } from "@necro/core";
import { transmuteCapability } from "@necro/core/node";
import { flagNumber, flagString, type ParsedArgs } from "../args.js";
import { emit, type Context } from "../context.js";

function describe(verdict: TransmuteVerdict, ctx: Context): string[] {
  switch (verdict.verdict) {
    case "REFUSED":
      return [
        "REFUSED: legacy code is impure; differential fuzzing cannot prove equivalence.",
        ...verdict.impurity.map((f) => `  ${f.rule} L${f.line}: ${f.detail}`),
        "No CONTRACT_DIFF.md issued.",
      ];
    case "REJECTED_FIREWALL":
      return [
        `REJECTED_FIREWALL: ${verdict.firewall.legacyImports} legacy import(s) in the rewrite`,
        ...verdict.firewall.findings.map((f) => `  L${f.line} ${f.kind}: ${f.specifier}`),
      ];
    case "FAILED": {
      const d = verdict.differential;
      if (d.verdict !== "FAILED") return ["FAILED"];
      return [
        `FAILED AT TRIAL #${d.failedAtTrial} (seed ${d.seed})`,
        `  counterexample: ${JSON.stringify(d.counterexample.input)}`,
        ...(d.counterexample.scarId ? [`  violated scar: ${d.counterexample.scarId}`] : []),
      ];
    }
    case "VERIFIED_EQUIVALENT": {
      const f = verdict.facts;
      return [
        `VERIFIED_EQUIVALENT ${f.trials}/${f.trials} (seed ${f.seed})`,
        `  legacy LOC ${f.legacyLoc}, modern LOC ${f.modernLoc}, legacy imports ${f.legacyImportsInModern}`,
        `  receipt: necro receipt ${f.capability} (${ctx.today()})`,
      ];
    }
  }
}

/** Exit 0 only for VERIFIED_EQUIVALENT; the verdict is stored for `necro receipt`. */
export async function transmute(args: ParsedArgs, ctx: Context): Promise<number> {
  const cap = args.positionals[0];
  if (cap === undefined) {
    ctx.err(
      "necro transmute: capability name required, e.g. `necro transmute optimist-resurrected`",
    );
    return 1;
  }
  const modern = flagString(args, "modern");
  const trials = flagString(args, "trials");
  const seed = flagString(args, "seed");
  const outcome = await transmuteCapability(ctx.root, cap, {
    ...(modern !== undefined ? { modern: resolve(ctx.root, modern) } : {}),
    ...(trials !== undefined ? { trials: flagNumber(args, "trials", 2000) } : {}),
    ...(seed !== undefined ? { seed: flagNumber(args, "seed", 0) } : {}),
  });
  if (!outcome.ok) {
    ctx.err(`necro transmute: ${outcome.error}`);
    return 1;
  }
  const { verdict, elapsedMs } = outcome.value;
  emit(ctx, [...describe(verdict, ctx), `  elapsed ${elapsedMs}ms`].join("\n"), {
    ...verdict,
    elapsedMs,
  });
  return verdict.verdict === "VERIFIED_EQUIVALENT" ? 0 : 1;
}
