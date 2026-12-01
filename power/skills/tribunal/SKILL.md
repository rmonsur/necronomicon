---
name: tribunal
description: Judge a resurrected npm package with seven external witnesses it did not write (author tests, CVE fix tests, dependents' suites, real-world inputs, published PoCs, DefinitelyTyped, Sigstore notary). Use after /transmute, before claiming a rewrite is safe.
---

# /tribunal <pkg>

The One Rule: you wrote the rewrite, so you may not write, choose or tune anything that decides whether it passes. Read `.kiro/steering/tribunal-firewall.md` first.

1. **SUMMON.** Run `necro summon --include <pkg>@<version> --out tribunal/summon-slate.json`. Report the score, advisories and main-file purity. If impure, stop: the package is REFUSED.
2. **Pin the graders.** Add the target to `tribunal/targets.json` in its own commit, with no rewrite changes: upstream repo + tag + commit SHA (W1), CVE fix commits from the OSV advisory (W2), dependents that pin the legacy range (W3), a committed real-world corpus (W4), the published PoC verbatim (W5), a DefinitelyTyped commit SHA (W6). Validate each witness with `--subject control` (an upstream fixed release), never with the rewrite.
3. **PRE-REGISTER.** Write `tribunal/rounds/round-N/preregister.json` with an expected verdict for every witness, including honest RED predictions with reasons. Run `node tribunal/preregister.mjs --round N`, write `N` to `tribunal/ACTIVE_ROUND`, commit those files alone and push. The `PreTaskExec` hook (`necro tribunal-gate`) blocks tasks until this is committed.
4. **TRIBUNAL.** The push starts `.github/workflows/tribunal.yml`: the pre-registration is signed and logged in Rekor, then one public job per (target, witness) runs. No LLM, no Kiro credits.
5. **VERDICT.** Read `rounds/round-N/matrix.json` on the `tribunal-log` branch. Report every RED cell with its input or test name. Never edit a past round.
6. **Stranger-to-Scar.** If a witness found a bug W0 missed, add it to the example's `seed.json` as a locked scar, fix the rewrite in a commit that touches no judge files, and pre-register round N+1.
