import { describe, expect, it } from "vitest";
import { TARGET_DATA } from "../src/generated/data";
import { applyInjection, INJECTIONS } from "../src/sandbox/injections";
import { compileModern, runTrials } from "../src/sandbox/run-trials";
import type { TargetKey } from "../src/sandbox/types";

const TARGETS: TargetKey[] = ["optimist", "jsonselect"];
const request = (target: TargetKey, source: string, trials = 300) => ({
  target,
  source,
  trials,
  seed: 20261129,
  today: "2026-11-29",
});

describe.each(TARGETS)("%s sandbox", (target) => {
  const data = TARGET_DATA[target];

  it("Draft 2 is proven and yields a 15-line receipt", () => {
    const result = runTrials(request(target, data.modernSource));
    expect(result.verdict).toBe("VERIFIED_EQUIVALENT");
    expect(result.firewallImports).toBe(0);
    expect(result.receipt?.trimEnd().split("\n")).toHaveLength(15);
  });

  it("Draft 1 fails with a counterexample", () => {
    const result = runTrials(request(target, data.draft1Source));
    expect(result.verdict).toBe("FAILED");
    expect(result.counterexample).toBeDefined();
  });

  it.each(INJECTIONS[target].map((i) => [i.id, i] as const))(
    "injection %s compiles and is caught by the oracle",
    (_id, injection) => {
      const mutated = applyInjection(data.modernSource, injection);
      expect(mutated).not.toBe(data.modernSource);
      expect(compileModern(target, mutated).ok).toBe(true);
      expect(runTrials(request(target, mutated, 2000)).verdict).toBe("FAILED");
    },
  );

  it("rejects a rewrite that imports legacy code before running trials", () => {
    const result = runTrials(
      request(target, `import x from "../legacy/src/x.js";\n${data.modernSource}`),
    );
    expect(result.verdict).toBe("REJECTED_FIREWALL");
    expect(result.firewallImports).toBe(1);
  });

  it("reports a compile error for source without the expected export", () => {
    expect(runTrials(request(target, "export const nothing = 1;")).verdict).toBe("COMPILE_ERROR");
  });
});
