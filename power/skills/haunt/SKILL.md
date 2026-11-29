---
name: haunt
description: Investigate drifted or orphaned spec clauses and decide, with the user, whether to fix the code or supersede the clause. Use when quarantine.md lists SUSPECT clauses or necro gate exits 2.
---

# /haunt

1. Call `check_drift` (pass `file` for the file just edited). Read `quarantine`.
2. For each clause:
   - **FLEXIBLE and SUSPECT** (soft drift, exit 0): show the user what changed. If the change is intended, call `supersede_req` with a reason and a `replacement` text. If not, restore the code.
   - **LOCKED and SUSPECT or ORPHANED** (hard gate, exit 2): this clause is guarded by a scar. Do not supersede it on your own. Explain which scar it protects, show the `regressionVector`, and ask the user. Only with an explicit instruction call `supersede_req` with `allowLocked: true`.
3. If two Kiro Crew workers touched the same symbol, call `check_swarm` and report the `SwarmCollision`. Ask which worker's version wins; do not merge silently.
4. Re-run `check_drift` and report the final counts.
