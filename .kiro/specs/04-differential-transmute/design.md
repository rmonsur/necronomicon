# Design: Differential Oracle, Firewall, Receipt, Purity (Design-First)

Files: `packages/core/src/{firewall,differential,receipt,purity}.ts`.

## Capability contract

```ts
interface Capability<I, O> {
  id: string;
  legacy: (input: I) => O;
  modern: (input: I) => O;
  input: fc.Arbitrary<I>;
  equal: (a: O, b: O) => boolean;
  regressionVectors: { scarId: string; input: I; superseded?: boolean }[];
  safety?: (input: I, modernOutput: O) => boolean; // used for superseded vectors
}
```

## Flow

`verifyTransmutation(cap, modernSource, { trials, seed })`
1. `firewall(modernSource)` returns `{ legacyImports: n, findings }`. n > 0 returns `REJECTED_FIREWALL`.
2. Run regression vectors (trial 0). Superseded vectors check `safety` instead of equality.
3. `fc.check(fc.property(cap.input, ...), { numRuns: trials, seed })`. On failure return `{ verdict: "FAILED", failedAtTrial: runId + 1, counterexample: shrunk, seed }`.
4. On success return `VERIFIED_EQUIVALENT` with hashes of legacy and modern source (spec 01 `sha256Hex` over canonical text).

Thrown errors in either implementation are captured as `{ threw: message }` values and compared, so a legacy throw must be matched by a modern throw (message ignored, type name compared).

## Receipt (15 lines)

```
1  # CONTRACT_DIFF
2  capability: <id>
3  verdict: VERIFIED_EQUIVALENT
4  trials: <n>
5  seed: <n>
6  legacy_sha256: <hex>
7  modern_sha256: <hex>
8  legacy_imports_in_modern: 0
9  scars_guarded: <comma ids>
10 superseded: <comma ids or none>
11 legacy_loc: <n>
12 modern_loc: <n>
13 issued_by: necronomicon-core
14 issued_for: <caller-supplied ISO date string>
15 sha256: <hex of lines 1-14 joined with \n>
```
Date is supplied by the caller (determinism rule).

## Purity detector

AST walk over legacy source flagging: `require` of `fs|net|http|https|child_process|dgram|dns|tls|os`, identifiers `Date.now`, `Math.random`, `new Date()`, `setTimeout`, `setInterval`, `process.env|argv|cwd|exit|stdin|stdout`, `global`/`globalThis` writes, assignments to module-level `let`/`var` from inside functions. Returns findings with line numbers.
