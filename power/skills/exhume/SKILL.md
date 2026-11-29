---
name: exhume
description: Extract specs and CVE scars from a legacy directory before rewriting it. Use when the user wants to resurrect, rewrite or retire an old dependency.
---

# /exhume

Goal: turn a legacy directory into a locked contract. All steps are deterministic MCP calls. Do not summarise code from memory.

1. Call `exhume_repo` with `dir` (the legacy folder) and a kebab-case `cap`. It writes `.kiro/specs/<cap>/design.md` and `requirements.draft.md`. Existing hand-written specs are never overwritten.
2. Call `mine_scars` with `dir` and `apply: false`. Show the user the scars. Ask which ones carry a `regressionVector`; scars without a vector cannot be locked.
3. Ask the user to confirm. Then call `mine_scars` again with `apply: true` so each scar with a vector becomes a `locked: true` requirement.
4. Rewrite `requirements.draft.md` into EARS clauses (`WHEN <trigger> THE SYSTEM SHALL <behavior>`) and keep scar clauses marked LOCKED.
5. Finish by calling `check_drift` and reporting the counts.

Never delete the legacy source in this step. Deletion happens only after `/transmute` returns `VERIFIED_EQUIVALENT`.
