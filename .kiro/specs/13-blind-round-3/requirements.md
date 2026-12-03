# Requirements: Blind round 3 (headless Kiro CLI rewrite, judged after the fact)

Round 1 was blind for the rewrites it judged, but the same IDE session wrote both the rewrites and the witness runners. Round 2 was a repair round. Round 3 removes both objections: the expected verdicts are logged in Rekor before the rewrite exists, and a separate Kiro CLI process that cannot read the judges writes the rewrite.

| ID | Requirement |
| :-- | :-- |
| R13.1 | THE SYSTEM SHALL pick round 3 targets from the committed SUMMON slate (`tribunal/summon-slate.json`): `word-wrap@1.2.3` (GHSA-j8xg-fqg3-53r7) and `nth-check@1.0.2` (GHSA-rp65-9cf3-cjxr). |
| R13.2 | WHEN a target is configured THE SYSTEM SHALL pin each witness artifact by SHA or exact version in `tribunal/targets.json` and validate it on the legacy package and an upstream fixed release (control) only. |
| R13.3 | W3 SHALL prove the swap for every judged dependent: every installed copy of the package resolves to the subject's directory (location check), AND a poison package with the legacy name and version that throws on load turns at least one legacy-green test red (poison control). IF either fails THEN the cell SHALL be RED with the reason. |
| R13.4 | `tribunal/rounds/round-3/preregister.json` SHALL list the new targets under `blind.targets`, and `node tribunal/preregister.mjs --round 3` SHALL refuse to run if `examples/<target>/modern/` exists. |
| R13.5 | WHEN round 3 is pre-registered THE workflow SHALL sign `preregister.json` once, append the bundle to `tribunal-log`, and skip the cell and verdict jobs while a blind rewrite is missing. Later runs SHALL verify and reuse that bundle instead of signing again. |
| R13.6 | WHEN a blind round is judged THE SYSTEM SHALL check that each blind rewrite's first commit descends from the commit that added `preregister.json`, and SHALL record both commits in `matrix.json`. |
| R13.7 | The W0 harness for each blind target SHALL be written by the `necro-adversary` agent in a Kiro CLI V3 headless run whose workspace contains no `modern/` directory, no `tribunal/` and no `.github/`, with no shell tool. |
| R13.8 | The rewrite SHALL be written by the `necro-raiser` agent in a Kiro CLI V3 headless run whose workspace contains no `tribunal/` and no `.github/`, with the local command sandbox on (`fsMode: block`, `networkAccess: DEFAULT_BLOCKED`), so shell commands cannot read the main checkout. |
| R13.9 | Agent permissions SHALL be allow-lists (`allow` with `exclude`), not `deny` rules, and the runs SHALL NOT pass `--trust-tools` or `--trust-all-tools`. Anything not allowed becomes an approval request, which a non-interactive run refuses. |
| R13.10 | THE SYSTEM SHALL record per attempt: wall seconds, exit code, W0 verdict, the CLI's own usage figures if it prints them (else an empty list), in `docs/raise/telemetry.json`, with the full stream-json log under `docs/raise/logs/`. |
| R13.11 | IF the headless rewrite fails W0 after the attempt budget THEN round 3 SHALL still be judged, and its red cells reported. Nobody edits the rewrite by hand before judging. |

## Isolation probes (measured Dec 2 2026, kiro-cli 3.8.1, macOS)

| Probe | Setup | Result |
| :-- | :-- | :-- |
| 1 | Agent profile `deny` on `**/modern/**` and an outside path, `--trust-tools=fs_read,fs_write` | Both files read. Deny rules in the agent profile did not block, and `--trust-tools` granted the reads. |
| 2 | Same denies, no `--trust-tools` | Every read refused as an approval request, including allowed files. |
| 3 | `allow` on the workspace, `deny` on `**/modern/**`, no trust flag | Workspace file read, `modern/` file also read (deny ignored), outside file refused. |
| 4 | `allow` on the workspace with `exclude` on `examples/*/modern/**` | Workspace file read, `modern/` file refused, outside file refused. |
| 5 | Project sandbox `fsMode: block`, `DEFAULT_BLOCKED`, shell allow `cat *`, `node *` | Network blocked (`ENOTFOUND`). Files under `/tmp` stayed readable (a sandbox write folder). |
| 6 | Same, reading the main checkout under `~/Documents` | `cat` and `node` both failed with `EPERM`; `~/.gitconfig` stayed readable. |

Conclusions used by the design: rely on allow-lists with `exclude`, never on `deny`; never pass a trust flag; keep the workspace outside `/tmp`; keep secrets out of the readable set.

## Known limits (from the Dec 3 review)

- **R13.6 proves commit order, not authorship time.** The check shows each rewrite's first commit descends from the pre-registration commit. When the code was written is shown by the telemetry `startedAt` (raiser runs at 18:44 UTC on Dec 2, after the 18:17:42 Rekor entry) and the stream-json logs.
- **`--trust-workspace` was passed in round 3.** It skips Kiro CLI's workspace-trust prompt and grants no tool permission. Non-interactive runs skip that prompt anyway, and probes 1 to 6 ran without it, so `scripts/raise.mjs` no longer passes it.
- **The raiser workspace clones the root `node_modules`.** It holds third-party packages and symlinks to workspace packages; no judge code is a package, and the `apps/` links dangle because `apps/` is not exported.
- **User-level skills were offered to the headless agents.** Kiro CLI listed the two skills installed in the user's home (`~/.agents/skills/agent-reach`, `~/.kiro/skills/ui-design`) in every run's context. No run invoked one: across the six logs in `docs/raise/logs/`, every tool call is a file read, a file edit or an allow-listed shell command. `agent-reach` needs network access, which the raiser's sandbox blocked and the adversary (no shell or web tool) could not reach.
- **The nth-check raiser had no W0 feedback.** Its oracle needed `boolbase`, which was not installed, so R13.11's attempt budget was never used.

Exit gate: round 3 matrix on `tribunal-log` with `preregister.blind.rewrites[*].firstRewriteCommit` after the pre-registration, and telemetry records for every attempt.
