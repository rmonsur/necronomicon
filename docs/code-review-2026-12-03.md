# Code review, Dec 3 2026

Two-axis review (`code-review` skill, Matt Pocock's engineering skills) of `2523ef1...HEAD`: 18 commits, the work on blind round 3, headless Kiro CLI and the viewer polish. Each axis ran as a separate sub-agent with a fresh context. Vendored skills, raise logs, the lockfile and legacy oracles were excluded.

The agent-written round 3 files (the word-wrap and nth-check rewrites and harnesses) were reviewed but not changed, because a past round is never edited.

## Standards

| Finding                                                                                                                       | Kind      | Resolution                                                                                                                          |
| :---------------------------------------------------------------------------------------------------------------------------- | :-------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `tribunal.yml`: the `workflow_dispatch` round input was interpolated into shell (script injection by anyone who can dispatch) | bug       | Fixed. The input goes through `env` and must match `^[0-9]{1,4}$`.                                                                  |
| `raise.mjs`: `--workspace` went straight into a recursive delete                                                              | bug       | Fixed. The workspace must resolve inside `~/.necronomicon-raise/`.                                                                  |
| `raise.mjs`: `--attempt 2` without `--workspace` exported a clean tree and told the agent its files were still there          | bug       | Fixed. Attempts after the first require `--workspace`.                                                                              |
| `raise.mjs`: `CODE_HYGIENE.md` was copied from the working tree, not `HEAD`                                                   | bug       | Fixed. It is now exported from `HEAD` like everything else.                                                                         |
| `raise.mjs`: parallel runs could lose a telemetry record                                                                      | bug       | Fixed with an exclusive lock file.                                                                                                  |
| `replay-worker.ts`: a circular `require` recursed forever                                                                     | bug       | Fixed. Modules are cached before they run, as Node does.                                                                            |
| `raise.mjs` makes network and LLM calls outside the three places CODE_HYGIENE §3.2 allows; tooling is `.mjs` (§1.1)           | standard  | The rule now documents both exceptions. `raise.mjs` is a developer tool, nothing imports it, and its telemetry is a committed file. |
| No tests for `creditsFrom`, `installedCopies`, `poisonPackageDir` or `checkBlind` (§6.1)                                      | standard  | Fixed. `tribunal/test/` adds 8 tests and now runs in `npm test`.                                                                    |
| Poison package cached as `<name>@poison` and reused across legacy versions                                                    | smell     | Fixed. The cache key includes the version.                                                                                          |
| Raw `rgba()` copies of the accent tokens; unused `--ease-in-out`; a 700 ms animation against a "300 ms" comment               | standard  | Fixed. Tints use `color-mix()` on the tokens, the unused token is gone, and the comment names the one exception.                    |
| `--dry-run` deletes and re-exports a workspace                                                                                | doc       | The usage text now says so. It only touches `~/.necronomicon-raise/`.                                                               |
| `raise.mjs` is 400+ lines and `main()` is long (§2.1)                                                                         | judgement | Deferred. It is a one-file developer script with a single caller.                                                                   |
| Duplicated list of external witnesses (viewer, `build-matrix.mjs`) and duplicated "pending blind" logic                       | judgement | Deferred. The two copies are in different runtimes (browser and CI).                                                                |
| `ROUND_KIND` hard-codes each round's description in UI code                                                                   | judgement | Kept. The text says what kind of round it was, a human judgement that no file records.                                              |
| Commit `a86ec98` mixed telemetry, lint config and vendored skills                                                             | judgement | Noted. History is not rewritten.                                                                                                    |
| `as` casts without guards in the agent-written rewrites and harnesses (§1.4)                                                  | standard  | Not changed (frozen, round 3). The same pattern is in older rewrites.                                                               |

## Spec

| Finding                                                                                                | Requirement    | Resolution                                                                                                 |
| :----------------------------------------------------------------------------------------------------- | :------------- | :--------------------------------------------------------------------------------------------------------- |
| An unproven W3 swap said only "unproven for N", not which check failed                                 | R13.3          | Fixed. Each dependent records `swapFailures`, and the summary lists them.                                  |
| Spec 11 still described the deleted batch script and worktrees; task T5 was open                       | R11.1 to R11.7 | Fixed. Spec 11 is marked superseded by spec 13, and T5 is ticked.                                          |
| `telemetry.json` mixed hand-added notes with script output                                             | R13.10         | Fixed. Hand-added fields sit under `annotations`, labelled as such.                                        |
| `--trust-workspace` was passed but never probed                                                        | R13.9          | Documented in spec 13 (it only skips the trust prompt) and dropped from `raise.mjs`.                       |
| The commit-order check proves order, not authorship time                                               | R13.6          | Documented in spec 13. The telemetry `startedAt` and the logs are the timing evidence.                     |
| The nth-check raiser never used its attempt budget                                                     | R13.11         | Already disclosed in `docs/tribunal-round-3.md`. Recorded in spec 13 too.                                  |
| "All four runs used kiro-cli 3.8.1" had no recorded source                                             | doc            | `telemetry.json` now carries an `environment` block, and `raise.mjs` records `kiro-cli --version` per run. |
| ABOUT said "no trust flags"                                                                            | doc            | Narrowed to "no `--trust-tools` or `--trust-all-tools`".                                                   |
| README said the rewrite passed W0 "inside its sandbox", but the telemetry verdict came from outside it | doc            | Both runs are now stated: the raiser's own W0 run inside the sandbox, and `raise.mjs`'s rerun outside it.  |
| Viewer polish goes beyond spec 12                                                                      | scope          | Kept. It covers checklist items A12 and B2, not a spec.                                                    |

## Verified, no change needed

- Every round 3 number in README, ABOUT and `docs/tribunal-round-3.md` matches `rounds/round-3/matrix.json` on `tribunal-log` and `docs/raise/telemetry.json`. That covers 61 of 63, 21 PASS and 4 RED, 845 s, 9.335 credits, the poison-control counts and the Rekor times.
- The committed harnesses and rewrites are byte-identical to the agent workspaces.
- No commit changes both a rewrite and a judge (tribunal-firewall rule 1).

## Effect on past rounds

This review changes judge files (`w3-strangers.mjs`, `build-matrix.mjs`). Round 3's frozen hashes therefore no longer match `HEAD`, the same way round 2's stopped matching when round 3's judges landed. That is expected: past rounds are judged by the code at their own commits, and the next round pre-registers the new hashes.
