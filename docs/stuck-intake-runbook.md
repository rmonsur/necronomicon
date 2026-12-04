# Stuck intake runbook (task E4, owner-run)

Status: **run once, Dec 4** (issue #18, register R18). The intake posted its verdict 29 s after the issue opened. On `/kiro`, Kiro's agent followed the repository's steering: it recognised a duplicate of M1, refused to touch rewrites or judges, and made only a local docs note. It opened no pull request because its session had no push tool.

Files: `.github/ISSUE_TEMPLATE/stuck.yml`, `.github/workflows/stuck-intake.yml`, `scripts/stuck-intake.mjs`.

## Before you start

1. Merge the Lane E pull request and the Lane B census pull request. The intake needs `tribunal/census/run-pair.mjs` on `main`. If it is missing, the comment says "census runner not available" and the run does not count.
2. Confirm the runner prints one JSON line `{ "total", "passed", "failed", "firstError" }`. If Lane B uses other key names, edit `comment()` in `scripts/stuck-intake.mjs` first.
3. Pick one real stuck row from the census (a pair where the official fix breaks dependents). Note package, legacy version, advisory id, fixed version, and the dependent as `owner/repo@tag` (for example `fb55/css-select@v2.1.0` for M1).

## Run

1. Open a new issue from the "Stuck package" form on GitHub, signed in as the owner (the job only runs for OWNER, MEMBER or COLLABORATOR). Fill the fields in lower case. The Package field is the bare name (`nth-check`), with the version in its own field.
2. Wait for the `stuck-intake` workflow run, then read the comment. Expected: `STUCK: official fix breaks K of M dependent tests` plus the first error.
3. Comment `/kiro` on the issue. This is the proven R13 and R14 flow. Wait for Kiro to open a pull request.
4. When the pull request exists, read it and let `protected-paths` and `test` run. Close it unmerged if it touches `tribunal/` or `.github/`. Do not merge a bot's rewrite: a Tribunal round judges rewrites, and the Tribunal does not comment on pull requests.

## Capture

Add one row to `docs/evidence-register.md` first, then tick E4 in `docs/final-push-checklist.md`.

| Item                 | Where                                           |
| :------------------- | :---------------------------------------------- |
| Issue URL            | the issue you opened                            |
| Intake comment       | permalink of the workflow comment, plus run URL |
| `/kiro` pull request | PR URL, author, branch, head SHA                |
| `protected-paths`    | the check result on the pull request            |

Screenshot the intake comment and the pull request into `docs/evidence/`.

## If it fails

Say what happened. A rejected input, a missing runner or a census error is a result, not a reason to edit the evidence. If the run does not happen before the freeze, keep "built, not yet run".
