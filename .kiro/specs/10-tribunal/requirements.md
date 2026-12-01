# Requirements: The Tribunal (Requirements-First, one clause group per witness)

The One Rule: Necronomicon writes the rewrite. It may not write, choose or tune anything that decides whether the rewrite passes. See `.kiro/steering/tribunal-firewall.md`.

## Pre-registration and rounds

| ID | Requirement |
| :-- | :-- |
| R10.1 | WHEN a round starts THE SYSTEM SHALL require `tribunal/rounds/round-N/preregister.json` to be committed in git, listing for every target and witness the expected verdict (`PASS`, `N/A` with reason, or `REFUSED` with reason) and the SHA-256 of `tribunal/targets.json`, every corpus snapshot and every runner. |
| R10.2 | IF `preregister.json` for the active round is missing, untracked or modified relative to HEAD THEN `necro tribunal-gate` SHALL exit 2 (wired to the `PreTaskExec` hook). |
| R10.3 | WHEN the public workflow runs THE SYSTEM SHALL sign `preregister.json` with keyless `cosign sign-blob` in a job that every witness job depends on, so the Rekor entry predates every witness run. |
| R10.4 | WHEN a round finishes THE SYSTEM SHALL write `tribunal/rounds/round-N/matrix.json` and never modify an earlier round. |
| R10.5 | WHEN W3 or W4 finds a real divergence that W0 missed THE SYSTEM SHALL record it as a new `locked: true` scar with the failing input, without changing any witness, and the fix SHALL be judged in round N+1. |
| R10.6 | A cell is VERIFIED only when the observed verdict equals the pre-registered verdict. A mismatch is RED and is shown with its input or log. |

## Witnesses

| ID | Witness | Requirement |
| :-- | :-- | :-- |
| R10.10 | W0 Self-check | WHEN the matrix is built THE SYSTEM SHALL show W0 (2,000-trial fast-check differential) labelled "self-authored, no veto"; W0 SHALL NOT change a package verdict. |
| R10.11 | W1 Author | WHEN W1 runs THE SYSTEM SHALL check out the upstream repository at the pinned legacy tag, run its own test suite on legacy and on the rewrite, and PASS only if the per-test pass/fail sets are identical. |
| R10.12 | W2 Healer | WHEN W2 runs THE SYSTEM SHALL run the regression tests added by the pinned CVE fix commits and PASS only if legacy FAILS and the rewrite PASSES every one. IF no fix commit added a test THEN W2 SHALL be `N/A` with that reason. |
| R10.13 | W3 Strangers | WHEN W3 runs THE SYSTEM SHALL install each pinned dependent, run its suite with the legacy package (baseline), discard and count dependents whose baseline is not green, then swap in the rewrite with `npm overrides` and PASS only if every test green on legacy is green on the rewrite. It SHALL record `npm audit` advisory counts before and after the swap. |
| R10.14 | W4 World | WHEN W4 runs THE SYSTEM SHALL feed every input in the committed corpus snapshot to legacy and rewrite and PASS only with 0 divergences outside the superseded region; it SHALL report N, the divergence count and every divergent input. The superseded region is defined from the advisory text and pre-registered. |
| R10.15 | W5 Attacker | WHEN W5 runs THE SYSTEM SHALL run each published PoC verbatim and `recheck` on generated regexes where applicable, and PASS only if legacy is exploited (pollution observed, or wall time over 1,000 ms, or `recheck` vulnerable) and the rewrite is not (no pollution, under 50 ms, `recheck` safe). |
| R10.16 | W6 Typesmith | WHEN DefinitelyTyped types exist for the legacy major.minor THE SYSTEM SHALL compile the pinned DefinitelyTyped test file against the rewrite's emitted `.d.ts` with `tsc --noEmit` and PASS on zero errors; otherwise `N/A` with reason. |
| R10.17 | W7 Notary | WHEN a round finishes in GitHub Actions THE SYSTEM SHALL sign `matrix.json` keyless with `cosign sign-blob`, store the Sigstore bundle, and write the Rekor log index and the Actions run URL into `matrix.json` metadata and each receipt. |

## Runners and CI

| ID | Requirement |
| :-- | :-- |
| R10.20 | Every witness SHALL run locally with `node tribunal/run.mjs --witness Wn --target <id>` and produce the same JSON shape as in CI. |
| R10.21 | Witness runners SHALL make no LLM calls and use no Kiro credits. |
| R10.22 | `.github/workflows/tribunal.yml` SHALL run one job per (target, witness) on public GitHub-hosted runners and upload every cell result. |
| R10.23 | `tribunal/action.yml` SHALL expose the runner as a composite action usable from other repositories. |
| R10.24 | Every external artifact SHALL be pinned (git tag plus commit SHA, npm version, DefinitelyTyped commit SHA) in `tribunal/targets.json`. |

Exit gate: Round 1 runs in public GitHub Actions, `matrix.json` carries a Rekor log index, and the W3 cell for `path-to-regexp` reports the Express 4.19.2 suite result on the rewrite.
