# Necronomicon

**A clean-room compiler and behavioral lock for legacy code, built with Kiro.**

AI can rewrite an old library in minutes and silently drop every security fix inside it. Necronomicon turns the rewrite into a checked artifact: it extracts the legacy contract and its CVE scars, then proves a new TypeScript implementation equivalent with a seeded differential oracle, issues a signed receipt, and keeps the contract guarded with sub-second drift gates.

Kiroween 2026 · Category: Resurrection · MIT licensed

## Try it (about 30 seconds, no API keys, no network)

```bash
git clone https://github.com/rmonsur/necronomicon && cd necronomicon
npm install && npm run demo
```

`npm run demo` builds the packages, then runs 16 checks and exits non-zero if any fails:

- all `@necro/core` property and unit suites (59 tests, including the `fast-check` invariants);
- `necro record` on a flexible clause: soft drift, exit 0, quarantined, logic time well under 500 ms;
- `necro gate`: exit 2 after a locked CVE scar is mutated;
- for `optimist`, `JSONSelect`, `ms` and `ini`: a naive Draft 1 is rejected (where one exists), the scar-verified rewrite is proven 2,000/2,000 with 0 legacy imports, and a 15-line `CONTRACT_DIFF.md` is written and verified;
- `node-uuid` (impure) is **refused** and no receipt exists;
- the MCP server lists its seven tools over stdio.

The static viewer (`apps/viewer`) runs the same prover in the browser:

```bash
npm run build -w viewer && node apps/viewer/scripts/serve-out.mjs   # http://localhost:3100
```

## Measured results

From `npm run bench` (`docs/benchmark.md`, Node 22, darwin/arm64, 30 `necro record` runs each):

| Package                      | Verdict                      | Legacy LOC deleted | Modern TS LOC | Trials | Scars guarded                          | p95 `necro record` (logic / whole process) |
| :--------------------------- | :--------------------------- | -----------------: | ------------: | -----: | :------------------------------------- | -----------------------------------------: |
| optimist 0.3.7 (MIT, 2014)   | **VERIFIED EQUIVALENT**      |                399 |           163 |  2,000 | CVE-2020-7598 class                    |                           30.7 ms / 405 ms |
| JSONSelect 0.4.0 (ISC, 2012) | **VERIFIED EQUIVALENT**      |                485 |           476 |  2,000 | TYPEOF-NULL, ESCAPED-QUOTE, HASOWN-KEY |                           44.2 ms / 421 ms |
| ms 0.7.1 (MIT)               | **VERIFIED EQUIVALENT**      |                114 |            79 |  2,000 | REDOS-MS, LENGTH-CAP                   |                           21.4 ms / 413 ms |
| ini 1.3.5 (ISC)              | **VERIFIED EQUIVALENT**      |                164 |           180 |  2,000 | CVE-2020-7788                          |                           32.4 ms / 421 ms |
| node-uuid 1.4.7 (MIT)        | **REFUSED (honest holdout)** |   0 (161 retained) |           N/A | halted | `Math.random`, `crypto`, `new Date()`  |                           31.2 ms / 402 ms |

"Legacy LOC deleted" means lines the rewrite no longer needs. The legacy sources stay in `examples/*/legacy/` unmodified as the differential oracle (see `ABOUT.md`).

Draft 1 (a plausible naive rewrite) is caught: optimist at trial #9 (shrunk to `--a=`), JSONSelect at trial #0 by the `typeof null` scar vector. Both numbers are reproducible with the fixed seed `20261129`.

## What is in the repo

| Path                  | What                                                                                                                                                                                        |
| :-------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/core`       | `@necro/core`: pure-JS AST hashing (TypeScript Compiler API, no WASM), drift engine, gate, supersede, swarm collisions, clean-room firewall, differential runner, purity detector, receipts |
| `packages/cli`        | `necro init / record / gate / drift / supersede / transmute / receipt`                                                                                                                      |
| `packages/mcp-server` | `necronomicon-mcp`: `exhume_repo`, `mine_scars`, `check_drift`, `supersede_req`, `verify_transmutation`, `generate_receipt`, `check_swarm`                                                  |
| `apps/viewer`         | Obsidian Grimoire static viewer: in-browser prover, specs and anchors, drift gate. Playwright e2e                                                                                           |
| `examples/*`          | Four resurrected packages plus the impure holdout, each with legacy oracle, adapter, rewrite, drafts, seed, receipt                                                                         |
| `power/`              | Agent Plugins v1 power: `/exhume`, `/haunt`, `/transmute` skills and the MCP server config                                                                                                  |
| `.kiro/`              | Specs 01 to 08 and bugfix-01, steering, `necro-adversary` custom agent, hooks, conformance harnesses                                                                                        |
| `docs/`               | `CODE_HYGIENE.md`, scope v4, playbook, `benchmark.md`                                                                                                                                       |

Companion Kiro Crew app: `necronomicon-crew` (separate repo, same account).

## Commands

```bash
npm test                    # build, then all workspace tests
npm run typecheck && npm run lint && npm run format:check
npm run bench               # regenerates docs/benchmark.md and docs/benchmark.json
scripts/mutation-check.sh   # every mutant of a verified rewrite must be killed
npm run test:e2e -w viewer  # Playwright (needs `npx playwright install chromium`)
```

Code standards for humans and agents are in [`docs/CODE_HYGIENE.md`](docs/CODE_HYGIENE.md).
