# Kiro GitHub integration: evidence

What the Kiro Agent GitHub app did when asked to work on an issue. Each row is a fact with a link. Resurrection-by-issue depends on the agent opening the pull request itself.

| Row | Test                                                                      | Result                                                                                                                                                                                                                                                    | Evidence                                                                                                                                                                                            |
| :-- | :------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R13 | Issue #1, `/kiro` comment, Dec 3 2026 13:58:10 UTC                        | The agent replied in 13 s and pushed commit `a989bab` (authored by Kiro Agent) about 6 minutes later. It did not open a pull request. PR #2 was opened manually from that branch and closed unmerged. Repository permissions were changed during the run. | [issue #1](https://github.com/rmonsur/necronomicon/issues/1), [PR #2](https://github.com/rmonsur/necronomicon/pull/2), [session](https://app.kiro.dev/session/d16ce427-01fb-434d-b22b-6843896a159a) |
| R14 | Clean retest with `main` protected and no settings changes during the run | pending                                                                                                                                                                                                                                                   |                                                                                                                                                                                                     |

## Guardrails in place before R14

- `.github/CODEOWNERS`: `tribunal/` and `.github/` need the repository owner's review.
- `.github/workflows/protected-paths.yml`: fails a change when one commit touches a rewrite and a judge, when an existing file of a past round is modified or deleted, or when a bot author touches a judge, CI or a W0 harness. Tests: `tribunal/test/protected-paths.test.mjs`.
- Branch protection on `main` (set by the owner in Settings → Branches): pull request required, `protected-paths` required, code owner review required, no bypass.

## If the agent does not open the pull request

Resurrection-by-issue then becomes two steps: Kiro writes and pushes the branch, and a GitHub Action opens the pull request and runs the Tribunal. The second step is not built yet.
