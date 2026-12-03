# Submission checklist (Kiroween 2026, due Fri Dec 4 2026, 2:00 PM PT)

Every instruction from the Dec 2 review and the Devpost prep email, with its status. Specs 13 and 14 hold the detail; `.kiro/steering/submission.md` points agents here.

Status: `[x]` done and verified, `[ ]` open, `[user]` needs the account owner, `[n/a]` does not apply (reason given).

## A. Devpost prep email

### Project

- [x] A1 Working app built with Kiro. Live viewer on GitHub Pages loads every tab (verify `https://rmonsur.github.io/necronomicon/`). Verified Dec 3: `/`, `/prover/`, `/specs/`, `/drift/`, `/replay/` and `/exhume/` return 200, and `/` shows round 3.
- [x] A2 Started on or after Oct 30 2026. First commit `7a7e67a` is in the submission period.
- [x] A3 Pre-existing code disclosed in the form. The disclosure covers legacy sources under `examples/*/legacy/` (upstream MIT/ISC/BSD packages, unmodified oracles) and upstream test suites the Tribunal fetches at run time. Text for the form goes in `docs/devpost.md`. Text is in `docs/devpost.md`.

### Repo

- [user] A4 Public repo, license visible in the About section. `LICENSE` is MIT; confirm GitHub detects it. GitHub detects MIT (API, Dec 3). The About section has no description, website or topics yet; set them in the repo page gear icon.
- [x] A5 `/.kiro` at the root and not in `.gitignore`. Check with `git check-ignore .kiro`. `git check-ignore .kiro` exits 1, so the folder is tracked.
- [x] A6 Source, assets and setup instructions. README quick start works from a fresh clone. Fresh clone of bfa8dad on Dec 3: npm ci, lint, typecheck, all tests (cli 15, core 60, mcp 6, viewer 14, tribunal 8) and demo 16/16 pass.
- [n/a] A7 Skeleton Crew two-folder rule. The submission is Resurrection, not Skeleton Crew.
- [ ] A8 Working app URL in the form (Pages URL). No login needed.
- [ ] A9 Category (Resurrection) and bonus prizes picked. Best Kiro Crew App needs a separate repo (rules, eligibility table: "include a separate repo submission to a Kiro Crew app"), so `necronomicon-crew` stays separate and is linked both ways.
- [x] A10 Write-up on how Kiro was used (`docs/devpost.md` + README "How Kiro built this"). `docs/devpost.md` and the README section "How Kiro built this".

### Judges

- [ ] A11 Real problem, "would not have built this before Kiro": headless blind round 3 is the proof.
- [ ] A12 "Scare me, then make it easy": viewer has mischief (ghost guide, funny errors) and an obvious next step on every screen.
- [ ] A13 Outlives the hackathon: reusable `tribunal/action.yml`, drop-in packages, MIT.

### Make Kiro impossible to miss

- [x] A14 Name Kiro features in the description (specs, steering, hooks, custom agents, Powers, MCP, Kiro CLI headless, Kiro Crew). `docs/devpost.md` names each feature and where it lives.
- [user] A15 "Built With" on Devpost includes Kiro.
- [user] A16 Demo video shows a spec, a hook and steering on screen (shot list in `docs/devpost.md`).
- [x] A17 `/.kiro` stays at the root.

### Secrets

- [x] A18 No API keys in the repo or its history (scan with `git grep` and `git log -p` patterns; `.env*` ignored). Dec 3 scan found no key patterns in tracked files or in history. `.env*` is ignored.

### 30-second test

- [x] A19 README and Devpost first paragraph say what it does, who it is for and why it matters. README and `docs/devpost.md` open with the problem, who it is for and the result.

## B. Skills to install and apply

- [x] B1 Writing: `vtno/skills` unslop and technical-writing, installed under `.kiro/skills/`, applied to README, ABOUT, docs. Vendored in `.kiro/skills/` and applied to README, ABOUT and the round 3 write-up.
- [x] B2 Frontend skills on `apps/viewer`: `impeccable` polish pass, then `find-animation-opportunities` and `review-animations` (4 of 9 motion candidates kept). `hallmark` not applied: its own rules limit it to new designs unless named.
- [x] B3 Engineering: `mattpocock/skills` engineering set, used for a code review, architecture fixes and bug diagnosis (`docs/code-review-2026-12-03.md`). Done: `docs/code-review-2026-12-03.md`; 6 bugs fixed, 8 tests added.

## C. Honesty fixes from the review

- [x] C1 Round 1 is the blind test, round 2 a repair round. Say plainly that three of the five red-to-green cells (ini W2, ini W6, minimist W6) were fixed by conforming to witnesses already seen. Lead with round 1 (47 of 49).
- [x] C2 W3 proves the swap: record the resolved path of every installed copy and require it to be the drop-in; add a poison control (a drop-in that throws on load) that must turn each strangers' suite red. Both are judge changes, so they land before the round 3 pre-registration. Measured in round 3: all six swaps proven.
- [x] C3 Committed round-1 `matrix.json` has null notary fields and 56 cells (9 not held: 7 W7 PENDING + 2 W1). Do not edit it (past round). Point the docs at the Sigstore bundles under `runs/46723708133/`, state the 49 vs 56 counting rule, fix `build-matrix.mjs` so later rounds record the pre-registration hash. README and ABOUT state the rule. The round 3 matrix records the pre-registration hash.
- [x] C4 Timing wording: Rekor entry 19:31:32, first witness job started 19:31:37 (5 s), witness script began judging 19:31:54 (22 s). Use "before" or the exact pair.
- [x] C5 SUMMON vs verdicts: one sentence that SUMMON's purity check is a coarse main-file filter and ini's `process.platform` read is isolated as a capability.
- [x] C6 "Strangers" is one dependent project per package. README and video say so.
- [x] C7 path-to-regexp W2: show upstream's expected regex and the rewrite's regex side by side; the only difference is where the leading `\/` sits.
- [x] C8 ms W6: describe as a deliberate type choice. Do not claim DefinitelyTyped has a bug; file nothing upstream.

## D. Blind round 3 (headless Kiro CLI)

- [x] D1 Targets from the committed SUMMON slate: `word-wrap@1.2.3` (GHSA-j8xg-fqg3-53r7) first, `nth-check@1.0.2` (GHSA-rp65-9cf3-cjxr) second. picomatch left alone.
- [x] D2 Strangers: optionator@0.8.3 pins `word-wrap ~1.2.3` (11.8M weekly downloads, ESLint's option parser); css-select@2.1.0 pins `nth-check ^1.0.2`.
- [x] D3 Judges for both targets built and validated on legacy and control only, committed in judge-only commits.
- [x] D4 Round 3 pre-registered with expected verdicts while `examples/<target>/modern/` does not exist; Rekor entry recorded. Rekor 4219452524.
- [x] D5 Kiro CLI V3 headless: necro-adversary writes the W0 harness, necro-raiser writes the rewrite, each in an exported workspace without `tribunal/`, `.github/` and (adversary) any `modern/`; sandbox `fsMode: block`. Isolation verified by probes (recorded in spec 13).
- [x] D6 Telemetry: wall time, attempts, exit codes, credits only if the CLI prints them. `docs/raise/telemetry.json`: 845 s, 9.335 credits.
- [x] D7 Tribunal judges round 3; results read from `tribunal-log`; docs report measured numbers. Run 47014469602, 61 of 63 held. See `docs/tribunal-round-3.md`.

- [x] D8 Round 4 (repair, labelled): css-select scar fixed headless by necro-raiser (55 s, 0.991 credits), harness defect fixed by necro-adversary (15 s, 0.163 credits), W3 installs drop-ins from a tarball. Run 47051958050: 63 of 63 held, nth-check VERIFIED. See `docs/tribunal-round-4.md`.

## E. Housekeeping

- [x] E1 GitHub Pages source set to GitHub Actions (user, Dec 2).
- [x] E2 Pages deploy succeeds; URL loads.
- [x] E3 Separate Crew repo is required by the rules. Both READMEs link to each other.
- [x] E4 Fresh-clone gate (lint, typecheck, tests, demo) green before the final push. Dec 3: lint, typecheck, tests (core 60, cli 15, mcp 6, viewer 14) and demo 16/16 pass. CI is green on 300130f.
