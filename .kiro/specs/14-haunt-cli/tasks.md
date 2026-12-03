# Tasks: 14 haunt CLI

Lane D, branch `swarm/p2-haunt-cli`. Write scope: `packages/cli/**`, root `package.json` (the `haunt` script only). Read-only elsewhere.

- [ ] T1 `parseTarget` with accept and reject tests (R14.11), `--dry-run` and `--json` plumbing (R14.10).
- [ ] T2 `banner.ts`: both skulls, `colorizeSkull`, width and environment selection, version from `package.json`; tests for each suppression rule (R14.1, R14.9). Confirm `record` and `gate` still finish in under 500 ms (the existing drift test).
- [ ] T3 Clone, confirmation, baseline run, cleanup in `finally` (R14.2, R14.8).
- [ ] T4 OSV scan, dependency chain, official-fix trial, `RECOMMEND_OFFICIAL` output (R14.3, R14.4).
- [ ] T5 STUCK path: drop-in lookup, tarball install, location check, rerun, `REFUSED` for impure packages (R14.5).
- [ ] T6 Ledger and exit codes (R14.7).
- [ ] T7 Stuck-case gate run for real. Save output to `docs/haunt-runs/css-select-2.1.0.txt`.
- [ ] T8 Not-stuck gate run for real. Save output to `docs/haunt-runs/express-4.19.2.txt`.
- [ ] T9 `--raise` path (R14.6). Optional: build it only after T7 and T8 pass, and never run it against the credit cap without the owner.
- [ ] T10 `npm run typecheck && npm run lint && npm test` green, PR opened, stop for the human.
