import fc from "fast-check";

export interface Capability<I, O> {
  id: string;
  legacy: (input: I) => O;
  modern: (input: I) => O;
  input: fc.Arbitrary<I>;
  equal: (legacyOutput: Outcome<O>, modernOutput: Outcome<O>) => boolean;
  /** Mandatory deterministic seeds from scars, run before random trials. */
  regressionVectors: { scarId: string; input: I }[];
  /**
   * Returns a scar id when legacy behaviour for this input is intentionally superseded
   * (e.g. a CVE). Legacy is NOT executed for such inputs; `safety` judges the modern output.
   */
  supersededBy?: (input: I) => string | undefined;
  safety?: (input: I, modernOutput: Outcome<O>) => boolean;
}

export type Outcome<O> = { value: O } | { threw: string };

export interface Counterexample<I> {
  input: I;
  scarId?: string;
  reason: "mismatch" | "safety";
  legacy?: unknown;
  modern: unknown;
}

export type DifferentialResult<I> =
  | { verdict: "PASSED"; trials: number; seed: number }
  | {
      verdict: "FAILED";
      failedAtTrial: number;
      seed: number;
      counterexample: Counterexample<I>;
    };

export interface RunOptions {
  trials: number;
  seed: number;
}

function capture<I, O>(fn: (input: I) => O, input: I): Outcome<O> {
  try {
    return { value: fn(structuredClone(input)) };
  } catch (error) {
    return { threw: error instanceof Error ? error.constructor.name : typeof error };
  }
}

/** A safety predicate that throws counts as unsafe: a crash must never pass silently. */
function isSafe<I, O>(cap: Capability<I, O>, input: I, modern: Outcome<O>): boolean {
  if (!cap.safety) return true;
  try {
    return cap.safety(input, modern);
  } catch {
    return false;
  }
}

/** Returns a counterexample when the modern output is wrong for `input`. */
export function checkInput<I, O>(cap: Capability<I, O>, input: I): Counterexample<I> | undefined {
  const scarId = cap.supersededBy?.(input);
  const modern = capture(cap.modern, input);
  if (scarId !== undefined) {
    if (!isSafe(cap, input, modern)) return { input, scarId, reason: "safety", modern };
    return undefined;
  }
  const legacy = capture(cap.legacy, input);
  if (!cap.equal(legacy, modern)) return { input, reason: "mismatch", legacy, modern };
  if (!isSafe(cap, input, modern)) return { input, reason: "safety", legacy, modern };
  return undefined;
}

/** Runs vectors first (trial 0), then `trials` seeded random trials with shrinking. */
export function runDifferential<I, O>(
  cap: Capability<I, O>,
  opts: RunOptions,
): DifferentialResult<I> {
  for (const vector of cap.regressionVectors) {
    const failure = checkInput(cap, vector.input);
    if (failure) {
      return {
        verdict: "FAILED",
        failedAtTrial: 0,
        seed: opts.seed,
        counterexample: { ...failure, scarId: failure.scarId ?? vector.scarId },
      };
    }
  }
  let last: Counterexample<I> | undefined;
  const property = fc.property(cap.input, (input) => {
    const failure = checkInput(cap, input);
    if (failure) last = failure;
    return failure === undefined;
  });
  const result = fc.check(property, { numRuns: opts.trials, seed: opts.seed });
  if (!result.failed) return { verdict: "PASSED", trials: result.numRuns, seed: opts.seed };
  const shrunkInput = result.counterexample?.[0] as I;
  const counterexample = checkInput(cap, shrunkInput) ?? last;
  if (!counterexample) throw new Error("differential failure without counterexample");
  return {
    verdict: "FAILED",
    failedAtTrial: result.numRuns,
    seed: opts.seed,
    counterexample,
  };
}
