import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { stableStringify, verifyTransmutation, type TransmuteVerdict } from "@necro/core";
import { NECRO_DIR } from "@necro/core/node";
import { flagNumber, flagString, type ParsedArgs } from "../args.js";
import { capabilityDir, loadCapability } from "../capability-config.js";
import { emit, type Context } from "../context.js";

export function resultPath(root: string, id: string): string {
  return join(root, NECRO_DIR, "results", `${id}.json`);
}

function summarize(verdict: TransmuteVerdict, ctx: Context): string[] {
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
    ctx.err("necro transmute: capability name required, e.g. `necro transmute optimist-resurrected`");
    return 1;
  }
  const modern = flagString(args, "modern");
  let loaded;
  try {
    loaded = await loadCapability(
      capabilityDir(ctx.root, cap),
      modern !== undefined ? resolve(ctx.root, modern) : undefined,
    );
  } catch (error) {
    ctx.err(`necro transmute: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
  const started = performance.now();
  const verdict = verifyTransmutation({
    capability: loaded.capability,
    legacySource: loaded.legacySource,
    modernSource: loaded.modernSource,
    trials: flagNumber(args, "trials", loaded.config.trials),
    seed: flagNumber(args, "seed", loaded.config.seed),
    isolatedImpurity: loaded.config.isolatedImpurity,
  });
  const elapsedMs = Math.round(performance.now() - started);

  await mkdir(join(ctx.root, NECRO_DIR, "results"), { recursive: true });
  await writeFile(resultPath(ctx.root, loaded.config.id), stableStringify(verdict), "utf8");
  if (verdict.verdict === "FAILED" && verdict.differential.verdict === "FAILED") {
    await writeFile(join(loaded.dir, "counterexample.json"), stableStringify(verdict.differential), "utf8");
  }
  emit(ctx, [...summarize(verdict, ctx), `  elapsed ${elapsedMs}ms`].join("\n"), { ...verdict, elapsedMs });
  return verdict.verdict === "VERIFIED_EQUIVALENT" ? 0 : 1;
}
