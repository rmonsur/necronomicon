# About Necronomicon (Kiroween 2026)

## The idea

Necronomicon is one pipeline: **Extract, lock, rewrite, guard.** It reads a legacy module, records its behaviour and its security scars as EARS clauses bound to AST symbol hashes, checks a clean-room TypeScript rewrite against the legacy code with a seeded differential oracle, and then keeps the clauses guarded: soft drift is quarantined (exit 0), a breach of a scar-locked clause blocks the task (exit 2).

The point is trust. A rewrite is accepted because deterministic code ran 2,000 seeded trials and found no difference, not because a model said it looked right. `necro transmute` refuses to certify code it cannot prove.

## What was built (all in this repository, from an empty repo)

- `@necro/core`: SHA-256 AST symbol hashing (pure JS TypeScript Compiler API), drift engine, two-tier gate, supersede, swarm collision detection, clean-room firewall, differential runner with shrinking, purity detector, 15-line signed receipts. 59 tests, including property tests for whitespace and comment invariance, hash determinism, mutation sensitivity, SHA-256 parity with Node `crypto`, declaration-order independence, quarantine idempotence, scar-lock monotonicity and gate soundness.
- `necro` CLI (7 commands) and `necronomicon-mcp` (7 tools, zod-validated, verified over a real stdio client).
- A static Next.js viewer that runs the prover in a Web Worker. Nine Playwright tests cover Draft 1 failing, Draft 2 proving, bug injection, the firewall, soul-thread provenance and the two-tier drift gate, and assert that no request leaves localhost.
- Four resurrected packages and one refused holdout (table in `README.md`).
- An Agent Plugins v1 power, a custom agent, four hooks, scoped steering, nine specs.
- A companion Kiro Crew app, `necronomicon-crew` (separate repo).

## Pre-existing open-source disclosure

The directories `examples/*/legacy/src/` contain **unmodified third-party source**, kept only as the differential oracle. Licences are retained next to each copy.

| Package    | Version | Licence | Upstream                          |
| :--------- | :------ | :------ | :-------------------------------- |
| optimist   | 0.3.7   | MIT/X11 | github.com/substack/node-optimist |
| JSONSelect | 0.4.0   | ISC     | github.com/lloyd/JSONSelect       |
| ms         | 0.7.1   | MIT     | github.com/vercel/ms              |
| ini        | 1.3.5   | ISC     | github.com/npm/ini                |
| node-uuid  | 1.4.7   | MIT     | github.com/broofa/node-uuid       |

Files named `adapter.cjs` are written for this project and are not upstream. Everything else outside `legacy/src/` is original work from this hackathon.

## Honest limits

- **"Clean-room" means import-level independence, not authorship independence.** The AST firewall proves a rewrite imports nothing from `legacy/`. The rewrites were written by the same AI session that had read the legacy files, so this is not a legal clean room. The equivalence evidence is behavioural.
- **Proof is bounded.** "VERIFIED EQUIVALENT" means 2,000 seeded trials of a generated input space plus mandatory scar vectors found no difference. It is not a formal proof. The mutation check (`scripts/mutation-check.sh`) shows how sensitive the oracle is: 16 of 16 scored mutants killed, one reported separately as unobservable because it only changes output inside the superseded region (see below). One mutant (escaped quote) was only killed at trial #1336 of 2,000, so that area has thin margin.
- **Superseded regions are only safety-checked.** For inputs where the legacy behaviour is the vulnerability (prototype-pollution keys, documents with an own `hasOwnProperty`, quadratic ReDoS input) the legacy code is not run, and the rewrite is only required to be safe. The CVE is named in the receipt's `superseded:` line.
- **The CVE attribution is nuanced.** CVE-2020-7598 is filed against `minimist`. `optimist@0.3.7` has its own parser with the same dotted-key pattern, verified locally: `--__proto__.polluted=1` sets `({}).polluted`. The scope document names `marshall/node-optimist`; the upstream is `substack/node-optimist`. For `ini` the CVE (CVE-2020-7788) is filed against that package itself.
- **Harness authorship.** The `.kiro/necronomicon/conformance/*.differential.ts` files follow the `necro-adversary` rules (written from specs, scars and the public legacy signature, never importing the rewrite). They were authored in the same session as the rewrites, so the "Proposer is not Judge" separation is by construction of the files, not by process isolation. The agent's `deniedPaths` and `excludedTools` are configuration; this build did not run it as a separate Kiro CLI process.
- **Process time.** The `<500 ms` figure in the scope is met for the hashing and file rewrite (21 to 44 ms p95). The whole `necro record` process, including Node start-up and loading the TypeScript compiler, measures 402 to 421 ms p95 on the benchmark machine. That is under 500 ms here but not by a wide margin.
- **Windows.** `ini` line endings differ on Windows in the legacy code. The capability is defined as LF-only and the isolation is recorded in `necro.config.json`.
- **Not exercised:** Kiro CLI v3.0 headless mode, Kiro Web cloud sandbox, Kiro Bots, and running `necronomicon-crew` inside a live Kiro Crew. The IDE was the only surface used to build this. The Crew app is tested against real git worktrees and builds, but was not installed in Crew (see its README).
- **Scope items not done here:** the 2:45 demo video, the blog post and the social post are human tasks and are not in this repository.

## How Kiro was used

| Kiro feature                         | Where                                       | Evidence                                                                                                                                                                                                           |
| :----------------------------------- | :------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spec-driven development, three modes | `.kiro/specs/`                              | Design-First: `01-ast-hashing`, `02-drift-engine`, `04-differential-transmute`. Requirements-First (EARS): `03`, `05` to `08`. Bugfix: `bugfix-01-cve-2020-7598`. Tasks ticked in the commits that implement them. |
| Custom agent with permissions        | `.kiro/agents/necro-adversary.json`         | `deniedPaths` for `modern/src`, `excludedTools: ["web"]`; checked by `packages/core/test/kiro-config.test.ts`.                                                                                                     |
| Hooks (schema v1)                    | `.kiro/hooks/`                              | `SessionStart`, `PostFileSave`, `PreTaskExec`, `Stop`. `necro record` reads the saved path from hook stdin JSON.                                                                                                   |
| Scoped steering                      | `.kiro/steering/`                           | `fileMatch` for code hygiene, schemas and the UI system; `manual` for the benchmark runbook; none are `inclusion: always` (tested).                                                                                |
| MCP                                  | `packages/mcp-server`                       | Seven deterministic tools; the model never self-certifies a rewrite.                                                                                                                                               |
| Property-based testing               | `packages/core/test`, conformance harnesses | Fixed-seed `fast-check`; shrunk counterexamples such as `--a=` (optimist Draft 1, trial #9).                                                                                                                       |
| Power                                | `power/`                                    | `plugin.json` (closed schema, ten permitted fields), `mcp.json`, three skills. Hooks and the agent ship as skill references because the v1 manifest cannot declare them.                                           |
| Context hygiene                      | `.kiro/steering`, `docs/CODE_HYGIENE.md`    | Zero always-on steering. A `.kiroignore` is recommended (see below).                                                                                                                                               |

A `.kiroignore` listing `node_modules/`, `.next/`, `out/`, `dist/`, `coverage/` and `package-lock.json` is recommended but was blocked by a workspace permission rule during the build, so it is not committed.

## Findings worth recording

- Differential fuzzing found real holes in the author's own fixes: the first optimist rewrite blocked `__proto__` but still walked through inherited members such as `toString`, mutating shared built-ins; the harness caught it at trial #68 (`--no-toString.name`) and again at trial #253 for a primitive in the path. Both were fixed and the cases are covered.
- A first harness version let a `>=` to `>` mutant of JSONSelect survive 2,000 trials because boundary values were too rare. Weighting boundary comparisons fixed it (killed at trial #133).
- Prettier reformatting every source file left all AST symbol hashes unchanged and the drift gate reported 0 breaches, which is the whitespace-invariance property observed on the real repository.
