# Design: Exhume and Scar Mining

- `exhume.ts` (pure): `buildExhumeReport(files: {path, text}[], commits: Commit[]): ExhumeReport`, `renderDesignDoc`, `renderRequirementStubs`.
- `scars.ts` (pure): `mineScars(subjects: CommitSubject[], seeds: Scar[]): Scar[]`, `scarsToRequirements`.
- `exhume-io.ts` (Node): `readTree(root)`, `readGitLog(root)` (via `git log --name-status --format=...`, argument array, no shell string), `exhumeRepo(root, cap)`.
- Git absence is not an error: clusters are empty and the report says `git: unavailable`.
- Output ordering is sorted lexicographically everywhere (R3.9).
- Heuristics are deliberately simple and documented; the product claim is determinism, not insight.
