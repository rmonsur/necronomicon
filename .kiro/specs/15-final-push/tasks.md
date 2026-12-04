# Tasks: 15 Final push

Each task names its lane and the evidence that closes it. Statuses live in `docs/final-push-checklist.md`; this file lists the work.

## Lane A (P0, copy and evidence)

- [ ] A1 Sweep the cut list (register section 5) across README, ABOUT, `docs/devpost.md` and `apps/viewer/src` (not `generated/`). One commit per file, message names the removed phrases (R15.2).
- [ ] A2 Add the built-during-hackathon line, the lights-out sentence and the 29-second pitch to README and ABOUT (R15.3).
- [ ] A3 Replace "Express is stuck" framing with the M2 and M3 "use the official fix" honesty, in README, ABOUT and `docs/devpost.md`.
- [ ] A4 Default the Tribunal tab to Round 3 in `apps/viewer/src/app/page.tsx`; update the Devpost "Testing instructions" to match.
- [ ] A5 Replace every `necro` CLI mention that reads as a public command with `npm run haunt -- <url>` once spec 14 lands; until then say "coming in this release" nowhere. Use the repository's internal command names only where they describe the dev tooling.
- [ ] A6 Correct `docs/devpost.md` "Round 3's four runs took 845 s and 9.335 credits" only if the register says otherwise; it does not (R8, R9), so leave it. Add the 10.49 total and the 0.163 to 3.372 range where credits are discussed.
- [ ] A7 PR, `typecheck`, `lint`, `test` green, stop.

## Lane B (T1, census)

- [ ] B1 Candidate filter script with printed funnel counts (R15.4). Output `docs/stuck-list.md` skeleton.
- [ ] B2 Dependent selection and the closed exclusion list (R15.5).
- [ ] B3 `tribunal/census/preregister.json` with rows 1 to 3 = M1 to M3 first, then the candidates (R15.6). Owner-identity commit.
- [ ] B4 `stuck-list.yml` workflow: sign in Rekor, then one matrix job per pair (R15.6, R15.7). Owner-identity commit.
- [ ] B5 Validate on legacy and the official fixes of rows 1 to 3 before the real run.
- [ ] B6 Real run. Generate `docs/stuck-list.md` and `stuck-list.json` from the results (R15.8).
- [ ] B7 Add a correcting register row for any difference from M1 to M3.

## Lane C (P1, viewer)

- [ ] C1 Read the Lane B JSON contract (design). Build the Stuck List tab against the labelled three-row fixture.
- [ ] C2 Exploit Replay states and timings, Tribunal card flip, round switcher with Round 3 default.
- [ ] C3 Ghost Guide with the register-backed lines, mobile dock, dismiss, no overlap.
- [ ] C4 Notary panel; then decorative surfaces 6 to 10 if time remains.
- [ ] C5 Reduced-motion and contrast pass. Run `impeccable` audit and `review-animations` on the diff.
- [ ] C6 At least 4 new Playwright tests; whole suite and `npm test` green (R15.11).
- [ ] C7 Swap the fixture for `stuck-list.json` once Lane B's file is merged.

## Lane D (P2, CLI)

- [ ] D1 Spec 14, tasks T1 to T10.

## Lane E (P3 and T2)

- [ ] E1 Confirm the hook trigger and path field (R15.13). Record the answer in `kiro-schemas.md`.
- [ ] E2 Hook script plus a test: blocked write exits 2, an allowed write exits 0, a malformed payload exits 0 with a message and does not hang.
- [ ] E3 `stuck.yml` issue form and `stuck-intake.yml` (R15.14). Owner-identity commit.
- [ ] E4 One end-to-end run on a real stuck row. Capture issue, intake comment, Rekor link, `/kiro` PR and Tribunal comment. IF not run before the freeze, THEN label "built, not yet run" everywhere.

## Lane F (Round 5)

- [ ] F1 Wait for B6. Pick stuck, pure packages with an external witness (R15.9). IF none, THEN go to F6.
- [ ] F2 Judge-only commit for the new targets; validate on legacy and control only.
- [ ] F3 Pre-register round 5, confirm the Rekor entry exists, and confirm no `modern/` exists for the targets.
- [ ] F4 `node scripts/raise.mjs adversary <target>`, then `raiser <target>`, under the credit caps. Commit the outputs unchanged.
- [ ] F5 Judge request commit. Read results from `tribunal-log`.
- [ ] F6 `docs/tribunal-round-5.md`, whatever happened (R15.10).

## Close

- [ ] Z1 Freeze at Fri 20:00 (moved from 19:00 by the owner; earlier from 14:00). Only copy sync and checklist from here (R15.15).
- [ ] Z2 Final sync of README, ABOUT, `docs/devpost.md`, `docs/stuck-list.md` with the register. Cut-list grep returns nothing.
- [ ] Z3 Fresh-clone gate: `npm ci`, lint, typecheck, tests, `npm run demo`, Playwright, on the commit that will be submitted.
