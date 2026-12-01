# Requirements: SUMMON

| ID | Requirement |
| :-- | :-- |
| R9.1 | WHEN `necro summon` runs THE SYSTEM SHALL build the candidate pool from GitHub-reviewed npm advisories with CWE-1333 or CWE-1321 only. |
| R9.2 | WHEN a pool package is scored THE SYSTEM SHALL use its most-downloaded OSV-affected version and that version's weekly downloads. |
| R9.3 | THE SYSTEM SHALL compute `score = weeklyDownloads × yearsStale × hasOsv × pure` and print the formula in the slate. |
| R9.4 | WHEN the main file of a candidate is impure THE SYSTEM SHALL keep the candidate with score 0 and list the impurity findings. |
| R9.5 | WHEN `--include name@version` is given THE SYSTEM SHALL score it the same way and list it under `explicit`, never inside `ranked`. |
| R9.6 | WHEN `--out` is given THE SYSTEM SHALL write JSON with recursively sorted keys and a trailing newline. |
| R9.7 | WHEN the same cache is used twice THE SYSTEM SHALL produce byte-identical output except `snapshotAt`. |
| R9.8 | IF a network request fails THEN THE SYSTEM SHALL retry once, then record the candidate as `unscored` with the reason, and SHALL NOT abort the run. |
| R9.9 | THE SYSTEM SHALL NOT require any API key; `GITHUB_TOKEN` is optional and never written to output or logs. |
| R9.10 | Scoring and ranking SHALL be pure functions with unit tests. |

Exit gate: `npx necro summon --limit 30 --out tribunal/summon-slate.json --include JSONSelect@0.4.0 --include node-uuid@1.4.7` completes and the committed slate shows where `path-to-regexp`, `minimist`, `ini` and `ms` rank, and `node-uuid` as impure. Whatever the ranks are is what gets reported.
