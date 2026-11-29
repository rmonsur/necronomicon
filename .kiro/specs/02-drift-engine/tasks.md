# Tasks: 02 Drift engine

- [ ] T1 `model.ts` types plus zod schemas for `map.json` (R2.15, R2.16).
- [ ] T2 `drift.ts` `applySymbols`, `evaluateAll` (R2.3 to R2.5).
- [ ] T3 `quarantine.ts` renderer (R2.6).
- [ ] T4 `gate.ts` `decideGate` (R2.7 to R2.9).
- [ ] T5 `supersede.ts` (R2.10 to R2.13).
- [ ] T6 `swarm.ts` collision detection (R2.14).
- [ ] T7 `drift-io.ts` file wrappers with `elapsedMs` (R2.1, R2.2).
- [ ] T8 Property suites I1, I2 and gate soundness I3.
- [ ] T9 Perf test: `recordFile` under 500 ms on a 2,000-line file.

Exit gate: `npm test --workspace=@necro/core` shows 8 property suites green in under 3 seconds.
