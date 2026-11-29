---
name: transmute
description: Prove a clean-room TypeScript rewrite equivalent to a legacy module with a seeded differential oracle, then issue a signed CONTRACT_DIFF.md receipt. Use after /exhume, before deleting legacy code.
---

# /transmute

The model never certifies a rewrite. `verify_transmutation` does, with deterministic code.

1. Make sure a capability folder exists with `necro.config.json`, a `legacy/` oracle, and a `modern/` rewrite. See `references/capability-layout.md`.
2. Hand harness writing to the `necro-adversary` custom agent (`references/necro-adversary.json`). It may read only `requirements.md`, `map.json` and `legacy/src`, never `modern/src`. It writes `.kiro/necronomicon/conformance/<cap>.differential.ts`. Do not edit that file yourself.
3. Call `verify_transmutation` with `cap`. Outcomes:
   - `REFUSED`: the legacy code is impure (I/O, time, randomness, global state). Report the findings. Do not try to bypass it. No receipt exists for this capability.
   - `REJECTED_FIREWALL`: the rewrite imports legacy code. Remove the import.
   - `FAILED`: show `failedAtTrial`, the shrunk counterexample and the violated scar. Fix the rewrite, never the harness, then retry.
   - `VERIFIED_EQUIVALENT`: continue.
4. Call `generate_receipt`. Report the receipt path and its SHA-256.
5. Only now may the user delete the legacy source. Keep `legacy/` out of the shipped package.

Install the guard hooks from `references/hooks.json` into `.kiro/hooks/` so drift is checked on every save and at every task start.
