# Submission checklist (Kiroween 2026, due Fri Dec 4 2026, 2:00 PM PT)

Every instruction from the Dec 2 review and the Devpost prep email, with its status. Specs 13 and 14 hold the detail; `.kiro/steering/submission.md` points agents here.

Status: `[x]` done and verified, `[ ]` open, `[user]` needs the account owner, `[n/a]` does not apply (reason given).

## A. Devpost prep email

### Project

- [ ] A1 Working app built with Kiro. Live viewer on GitHub Pages loads every tab (verify `https://rmonsur.github.io/necronomicon/`).
- [x] A2 Started on or after Oct 30 2026. First commit `7a7e67a` is in the submission period.
- [ ] A3 Pre-existing code disclosed in the form. The disclosure covers legacy sources under `examples/*/legacy/` (upstream MIT/ISC/BSD packages, unmodified oracles) and upstream test suites the Tribunal fetches at run time. Text for the form goes in `docs/devpost.md`.

### Repo

- [ ] A4 Public repo, license visible in the About section. `LICENSE` is MIT; confirm GitHub detects it.
- [ ] A5 `/.kiro` at the root and not in `.gitignore`. Check with `git check-ignore .kiro`.
- [ ] A6 Source, assets and setup instructions. README quick start works from a fresh clone.
- [n/a] A7 Skeleton Crew two-folder rule. The submission is Resurrection, not Skeleton Crew.
- [ ] A8 Working app URL in the form (Pages URL). No login needed.
- [ ] A9 Category (Resurrection) and bonus prizes picked. Best Kiro Crew App needs a separate repo (rules, eligibility table: "include a separate repo submission to a Kiro Crew app"), so `necronomicon-crew` stays separate and is linked both ways.
- [ ] A10 Write-up on how Kiro was used (`docs/devpost.md` + README "How Kiro built this").

### Judges

- [ ] A11 Real problem, "would not have built this before Kiro": headless blind round 3 is the proof.
- [ ] A12 "Scare me, then make it easy": viewer has mischief (ghost guide, funny errors) and an obvious next step on every screen.
- [ ] A13 Outlives the hackathon: reusable `tribunal/action.yml`, drop-in packages, MIT.

### Make Kiro impossible to miss

- [ ] A14 Name Kiro features in the description (specs, steering, hooks, custom agents, Powers, MCP, Kiro CLI headless, Kiro Crew).
- [user] A15 "Built With" on Devpost includes Kiro.
- [user] A16 Demo video shows a spec, a hook and steering on screen (shot list in `docs/devpost.md`).
- [ ] A17 `/.kiro` stays at the root.

### Secrets

- [ ] A18 No API keys in the repo or its history (scan with `git grep` and `git log -p` patterns; `.env*` ignored).

### 30-second test

- [ ] A19 README and Devpost first paragraph say what it does, who it is for and why it matters.

## B. Skills to install and apply

- [ ] B1 Writing: `vtno/skills` unslop and technical-writing, installed under `.kiro/skills/`, applied to README, ABOUT, docs.
- [ ] B2 Frontend: `pbakaus/impeccable`, `Nutlope/hallmark`, `emilkowalski/skills`, applied to `apps/viewer`.
- [ ] B3 Engineering: `mattpocock/skills` engineering set, used for a code review, architecture fixes and bug diagnosis (`docs/code-review-2026-12-03.md`).

## C. Honesty fixes from the review

- [ ] C1 Round 1 is the blind test, round 2 a repair round. Say plainly that three of the five red-to-green cells (ini W2, ini W6, minimist W6) were fixed by conforming to witnesses already seen. Lead with round 1 (47 of 49).
- [ ] C2 W3 proves the swap: record the resolved path of every installed copy and require it to be the drop-in; add a poison control (a drop-in that throws on load) that must turn each strangers' suite red. Both are judge changes, so they land before the round 3 pre-registration.
- [ ] C3 Committed round-1 `matrix.json` has null notary fields and 56 cells (9 not held: 7 W7 PENDING + 2 W1). Do not edit it (past round). Point the docs at the Sigstore bundles under `runs/46723708133/`, state the 49 vs 56 counting rule, fix `build-matrix.mjs` so later rounds record the pre-registration hash.
- [ ] C4 Timing wording: Rekor entry 19:31:32, first witness job started 19:31:37 (5 s), witness script began judging 19:31:54 (22 s). Use "before" or the exact pair.
- [ ] C5 SUMMON vs verdicts: one sentence that SUMMON's purity check is a coarse main-file filter and ini's `process.platform` read is isolated as a capability.
- [ ] C6 "Strangers" is one dependent project per package. README and video say so.
- [ ] C7 path-to-regexp W2: show upstream's expected regex and the rewrite's regex side by side; the only difference is where the leading `\/` sits.
- [ ] C8 ms W6: describe as a deliberate type choice. Do not claim DefinitelyTyped has a bug; file nothing upstream.

## D. Blind round 3 (headless Kiro CLI)

- [ ] D1 Targets from the committed SUMMON slate: `word-wrap@1.2.3` (GHSA-j8xg-fqg3-53r7) first, `nth-check@1.0.2` (GHSA-rp65-9cf3-cjxr) second. picomatch left alone.
- [ ] D2 Strangers: optionator@0.8.3 pins `word-wrap ~1.2.3` (11.8M weekly downloads, ESLint's option parser); css-select@2.1.0 pins `nth-check ^1.0.2`.
- [ ] D3 Judges for both targets built and validated on legacy and control only, committed in judge-only commits.
- [ ] D4 Round 3 pre-registered with expected verdicts while `examples/<target>/modern/` does not exist; Rekor entry recorded.
- [ ] D5 Kiro CLI V3 headless: necro-adversary writes the W0 harness, necro-raiser writes the rewrite, each in an exported workspace without `tribunal/`, `.github/` and (adversary) any `modern/`; sandbox `fsMode: block`. Isolation verified by probes (recorded in spec 13).
- [ ] D6 Telemetry: wall time, attempts, exit codes, credits only if the CLI prints them.
- [ ] D7 Tribunal judges round 3; results read from `tribunal-log`; docs report measured numbers.

## E. Housekeeping

- [x] E1 GitHub Pages source set to GitHub Actions (user, Dec 2).
- [ ] E2 Pages deploy succeeds; URL loads.
- [ ] E3 Crew repo question answered: separate repo required by the rules; cross-link both READMEs.
- [ ] E4 Fresh-clone gate (lint, typecheck, tests, demo) green before the final push.
