# Tasks: 10 Tribunal

Commits that touch `tribunal/**` must not touch `examples/*/modern/**` (firewall rule 1).

- [ ] T1 New rewrites for `path-to-regexp@0.1.7` and `minimist@1.2.5` with W0 harnesses (commit A, rewrites only).
- [ ] T2 Drop-in builder `scripts/build-dropins.mjs` and `modern/dropin.ts` per target.
- [ ] T3 `tribunal/targets.json` with pinned tags and SHAs (commit B, judges only).
- [ ] T4 Runner lib + W1 Author; validated on legacy and upstream fixed releases as controls.
- [ ] T5 W2 Healer.
- [ ] T6 W3 Strangers (Express 4.19.2 first), with `npm audit` before and after.
- [ ] T7 W4 corpora collector + committed snapshots + runner.
- [ ] T8 W5 Attacker with `recheck` and verbatim PoCs.
- [ ] T9 W6 Typesmith with pinned DefinitelyTyped SHAs.
- [ ] T10 `necro tribunal-gate` + `PreTaskExec` hook (R10.2).
- [ ] T11 `build-matrix.mjs`, `tribunal.yml` with cosign (W7), `action.yml`.
- [ ] T12 Commit Round 1 pre-registration, push, run, commit results.

Exit gate: see requirements.
