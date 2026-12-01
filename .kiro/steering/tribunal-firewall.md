---
inclusion: fileMatch
fileMatchPattern: "{tribunal/**,.github/workflows/tribunal.yml,.kiro/specs/10-tribunal/**}"
---

# Tribunal firewall (The One Rule)

Necronomicon writes the rewrite. It may not write, choose or tune anything that decides whether the rewrite passes.

1. No witness runner (`tribunal/witnesses/**`), corpus snapshot (`tribunal/corpora/**`), target config (`tribunal/targets.json`) or expected-verdict file (`tribunal/rounds/*/preregister.json`) may be authored or modified in the same task or commit as a rewrite under `examples/*/modern/**`. Rewrites and judges land in separate commits.
2. Witness runners only execute external graders: upstream test suites at pinned tags, CVE fix-commit tests, dependents' suites, committed real-world corpora, published PoCs, third-party analyzers, DefinitelyTyped tests. They never contain hand-written assertions about the rewrite.
3. A round is immutable once its `preregister.json` is committed. Results go to `tribunal/rounds/round-N/`. Never edit a past round. A new finding becomes a new locked scar and a new round.
4. Before running a witness against a rewrite, `preregister.json` for that round must be committed (the `PreTaskExec` hook and `necro tribunal-gate` enforce this). Runner development uses the legacy package and upstream fixed releases as controls, never the rewrite.
5. Honest red stays red. A divergence, a discarded flaky suite, a budget cut or an impurity refusal is reported with its count and reason. Nothing is dropped silently.
6. Witness runners are plain Node ESM scripts with no LLM calls. Network is allowed only to fetch pinned public artifacts (git tags, npm tarballs, advisory records) and every fetched artifact is pinned by tag, version or SHA in `tribunal/targets.json`.
7. W0 (our fast-check harness) is a pre-check with no veto. It never certifies a package alone.
