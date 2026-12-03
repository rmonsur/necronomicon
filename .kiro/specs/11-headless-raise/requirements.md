# Requirements: Headless RAISE

> **Superseded by spec 13 (Dec 2 2026).** The rows below describe `scripts/raise-batch.sh`, git worktrees under `tribunal/worktrees/` and `tribunal/raise-telemetry.json`. Those were replaced by `scripts/raise.mjs`, exported workspaces under `~/.necronomicon-raise/` and `docs/raise/telemetry.json`. R11.1 (login check), R11.3 (wall-clock cap, exit 124), R11.5 (no estimated credits) and R11.6 (dry run) carry over unchanged; R13.7 to R13.10 replace the rest.

| ID | Requirement |
| :-- | :-- |
| R11.1 | IF `kiro-cli whoami` reports not logged in THEN `scripts/raise-batch.sh` SHALL exit 1 before creating any worktree. |
| R11.2 | WHEN a target is raised THE SYSTEM SHALL use its own git worktree under `tribunal/worktrees/` (gitignored) on branch `raise/<target>`. |
| R11.3 | WHEN an attempt exceeds the wall-clock cap THE SYSTEM SHALL stop it and record `exitCode: 124`. |
| R11.4 | WHEN an attempt finishes THE SYSTEM SHALL run `necro transmute` in the worktree and append a telemetry record to `tribunal/raise-telemetry.json`. |
| R11.5 | THE SYSTEM SHALL NOT estimate credits; it records only a figure printed by the CLI, else `null`. |
| R11.6 | `--dry-run` SHALL print every command without running Kiro CLI. |
| R11.7 | The raise prompt SHALL give the agent the legacy source, the OSV advisory text and the W0 harness command, and SHALL forbid reading `tribunal/**`. |

Exit gate: one pilot attempt on `path-to-regexp` writes a telemetry record (requires the user to log in to Kiro CLI first).
