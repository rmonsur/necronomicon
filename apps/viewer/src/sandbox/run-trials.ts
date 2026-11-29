/**
 * Compiles user-edited TypeScript, runs the clean-room firewall, then the seeded differential
 * oracle against the legacy source. Runs inside the worker; also imported by Node tests.
 * Exception to the no-eval rule: see docs/CODE_HYGIENE.md section 3.4.
 */
import { firewall, receiptFor, verifyTransmutation } from "@necro/core";
import type { Capability } from "@necro/core";
import ts from "typescript";
import { TARGET_DATA } from "../generated/data";
import { buildCapability as buildJsonSelect } from "../generated/harness/jsonselect.differential";
import { buildCapability as buildOptimist } from "../generated/harness/optimist.differential";
import { loadLegacy } from "./legacy";
import type { RunRequest, RunResponse, TargetKey } from "./types";

type Impl = (input: never) => unknown;

const EXPORT_NAME: Readonly<Record<TargetKey, string>> = {
  optimist: "parse",
  jsonselect: "match",
};

export function compileModern(
  target: TargetKey,
  source: string,
): { ok: true; fn: Impl } | { ok: false; message: string } {
  const output = ts.transpileModule(source, {
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const syntax = (output.diagnostics ?? []).filter(
    (d) => d.category === ts.DiagnosticCategory.Error,
  );
  if (syntax.length > 0) {
    const first = syntax[0];
    const text = first ? ts.flattenDiagnosticMessageText(first.messageText, "\n") : "syntax error";
    return { ok: false, message: text };
  }
  try {
    const exports: Record<string, unknown> = {};
    const requireShim = (name: string): never => {
      throw new Error(`imports are not available in the sandbox: ${name}`);
    };
    new Function("exports", "require", output.outputText)(exports, requireShim);
    const fn = exports[EXPORT_NAME[target]];
    if (typeof fn !== "function") {
      return { ok: false, message: `source must export a function named "${EXPORT_NAME[target]}"` };
    }
    return { ok: true, fn: fn as Impl };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

function buildFor(target: TargetKey, legacy: Impl, modern: Impl): Capability<unknown, unknown> {
  const impl = { legacy, modern } as never;
  return (target === "optimist" ? buildOptimist(impl) : buildJsonSelect(impl)) as Capability<
    unknown,
    unknown
  >;
}

export function runTrials(request: RunRequest): RunResponse {
  const started = performance.now();
  const data = TARGET_DATA[request.target];
  const base = { trials: request.trials, firewallImports: 0, legacySha256: "", modernSha256: "" };
  const done = (partial: Omit<RunResponse, "elapsedMs">): RunResponse => ({
    ...partial,
    elapsedMs: Math.round(performance.now() - started),
  });

  const fw = firewall(request.source);
  if (fw.legacyImports > 0) {
    return done({
      ...base,
      verdict: "REJECTED_FIREWALL",
      firewallImports: fw.legacyImports,
      message: fw.findings.map((f) => `L${f.line} ${f.kind}: ${f.specifier}`).join("; "),
    });
  }
  const compiled = compileModern(request.target, request.source);
  if (!compiled.ok) return done({ ...base, verdict: "COMPILE_ERROR", message: compiled.message });

  const capability = buildFor(
    request.target,
    loadLegacy(request.target, data.legacySource),
    compiled.fn,
  );
  const verdict = verifyTransmutation({
    capability,
    legacySource: data.legacySource,
    modernSource: request.source,
    trials: request.trials,
    seed: request.seed,
    checkPurity: false,
  });

  if (verdict.verdict === "VERIFIED_EQUIVALENT") {
    const receipt = receiptFor(verdict, request.today);
    return done({
      ...base,
      verdict: "VERIFIED_EQUIVALENT",
      trials: verdict.facts.trials,
      legacySha256: verdict.facts.legacySha256,
      modernSha256: verdict.facts.modernSha256,
      ...(receipt.ok ? { receipt: receipt.value } : {}),
    });
  }
  if (verdict.verdict === "FAILED" && verdict.differential.verdict === "FAILED") {
    const d = verdict.differential;
    return done({
      ...base,
      verdict: "FAILED",
      failedAtTrial: d.failedAtTrial,
      counterexample: d.counterexample.input,
      failureReason: d.counterexample.reason,
      ...(d.counterexample.scarId !== undefined ? { scarId: d.counterexample.scarId } : {}),
    });
  }
  return done({
    ...base,
    verdict: "COMPILE_ERROR",
    message: `unexpected verdict ${verdict.verdict}`,
  });
}
