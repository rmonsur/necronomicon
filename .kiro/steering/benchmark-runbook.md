---
inclusion: manual
---

# Benchmark runbook (5-package CLI benchmark)

Invoke with `#benchmark-runbook` only when running the benchmark.

1. `npm run build` then `npm run bench`. The bench script writes `docs/benchmark.json` and `docs/benchmark.md`.
2. Every row is measured by the script: legacy LOC, modern LOC, differential trials, scars, p95 `necro record` over 50 runs, verdict.
3. Package 5 is an intentionally impure holdout. The expected verdict is `REFUSED` and no `CONTRACT_DIFF.md` may exist for it. If one appears, that is a bug in the purity detector.
4. Never hand-edit benchmark numbers in README or ABOUT. Copy them from `docs/benchmark.md`.
5. Run `/compact` afterwards.
