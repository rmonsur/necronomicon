# Stuck intake runbook (task E4, owner-run)

Status: **built, not yet run.** Until the steps below are done, say "built, not yet run" wherever the issue flow is mentioned (R15.14).

Files: `.github/ISSUE_TEMPLATE/stuck.yml`, `.github/workflows/stuck-intake.yml`, `scripts/stuck-intake.mjs`.

## Before you start

1. Merge the Lane E pull request and the Lane B census pull request. The intake needs `tribunal/census/run-pair.mjs` on `main`. If it is missing, the comment says "census runner not available" and the run does not count.
2. Confirm the runner prints one JSON line `{ "total", "passed", "failed", "firstError" }`. If Lane B uses other key names, edit `comment()` in `scripts/stuck-intake.mjs` first.
3. Pick one real stuck row from the census (a pair where the official fix breaks dependents). Note package, legacy version, advisory id, fixed version, and the dependent as `owner/repo@tag` (for example `fb55/css-select@v2.1.0` for M1).

## Run

1. Open a new issue from the "Stuck package" form on GitHub, signed in as the owner (the job only runs for OWNER, MEMBER or COLLABORATOR). Fill the fields in lower case.
2. Wait for the `stuck-intake` workflow run, then read the comment. Expected: `STUCK: official fix breaks K of M dependent tests` plus the first error.
3. Comment `/kiro` on the issue. This is the proven R13 and R14 flow. Wait for Kiro to open a pull request.
4. When the pull request exists, let `protected-paths` and the Tribunal run. Do not merge anything you have not read.
5. Find the Tribunal comment and the Rekor entry it links.

## Capture

Add one row to `docs/evidence-register.md` first, then tick E4 in `docs/final-push-checklist.md`.

| Item                 | Where                                           |
| :------------------- | :---------------------------------------------- |
| Issue URL            | the issue you opened                            |
| Intake comment       | permalink of the workflow comment, plus run URL |
| Rekor link           | `logIndex` and URL from the Tribunal comment    |
| `/kiro` pull request | PR URL, author, branch, head SHA                |
| Tribunal comment     | permalink                                       |

Screenshot the intake comment and the Tribunal comment into `docs/evidence/`.

## If it fails

Say what happened. A rejected input, a missing runner or a census error is a result, not a reason to edit the evidence. If the run does not happen before the freeze, keep "built, not yet run".
