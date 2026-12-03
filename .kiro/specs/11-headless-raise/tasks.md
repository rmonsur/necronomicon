# Tasks: 11 Headless RAISE

- [x] T1 Raise prompt and `.kiro/agents/necro-raiser.json`.
- [x] T2 `scripts/raise-batch.sh` with login check, worktrees, caps, `--dry-run` (R11.1 to R11.6).
- [x] T3 Dry-run verified locally.
- [x] T4 Superseded by spec 13 (Dec 2): the Kiro CLI 3.8.1 probes showed that `--trust-tools` overrides agent deny rules and that a git worktree inside the repository leaves the judges readable. `scripts/raise.mjs` replaces `raise-batch.sh` with exported workspaces, allow-list permissions, no trust flags and the local sandbox. The prompt moved to `scripts/raise/raiser-prompt.md`; telemetry moved to `docs/raise/telemetry.json`.
- [x] T5 Pilot: round 3 (spec 13). Four runs, 845 s, 9.335 credits; see `docs/tribunal-round-3.md`.
