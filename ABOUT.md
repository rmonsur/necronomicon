# About Necronomicon: The Tribunal

Built from an empty repository during Kiroween 2026. Every number below is backed by a public GitHub Actions log, a Sigstore Rekor timestamp, or a copy-paste rerun command.

Necronomicon finds the npm security fixes that break the code depending on them, the reason millions of installs stay vulnerable, and uses Kiro to rebuild those packages so the fix lands without breaking anything, judged by the dependents' own tests.

**The 29-second pitch**

Millions of installs stay vulnerable because the security fix is a breaking major version. `css-select@2.1.0`'s own 155 tests pass on `nth-check@1.0.2` and 20 fail on the official fix, 2.0.1. CI run [47264220051](https://github.com/rmonsur/necronomicon/actions/runs/47264220051) reproduced it; the rerun commands are in `docs/evidence-register.md` (M1).

The Stuck List ran 10 such pairs in public CI (run [47264220051](https://github.com/rmonsur/necronomicon/actions/runs/47264220051)), with its predictions sealed in Rekor ([4243605708](https://search.sigstore.dev/?logIndex=4243605708)) before any pair ran. The official fix broke the dependent's own tests in 4 pairs, one of them only on Node 22.11, and passed them in 6. All 7 blind predictions held.

Necronomicon uses Kiro to rewrite the old package so the fix lands without that break. Every prediction is sealed in Sigstore Rekor before the rewrite is judged by the dependent's tests, the original author's tests and the attacker's own exploit. In round 3, css-select's suite caught our rewrite (153 of 155). Kiro CLI repaired it headless for 1.154 credits, and 155 of 155 now pass. That was a repair round.

Not every vulnerable package is stuck. Express 4.19.2 passes 1,286 of 1,286 tests on `path-to-regexp@0.1.13`, and optionator 0.8.3 passes 147 of 147 on `word-wrap@1.2.5`. For those, use the official fix. Across the two blind rounds, 108 of 112 predictions held, and three cells stay red in public.

> [Origin hook: one or two sentences in your own words about why this matters to you. Left blank on purpose; it should not be written by an AI.]

## The idea

AI can rewrite an abandoned npm package in minutes, and an AI-written harness will happily agree that the rewrite is fine. Necronomicon is built around one rule: **it writes the rewrite, and it may not write, choose or tune anything that decides whether the rewrite passes.** Every judge in the Tribunal is somebody else's code, pinned in public, and every verdict is predicted, committed and notarized in Sigstore Rekor before the judges run.

The pipeline: SUMMON (pick targets from public advisories by score, not taste) → EXHUME (AST symbol hashes, purity, scars) → RAISE (clean-room rewrite, checked by our own W0 fast-check harness, which has no veto) → PRE-REGISTER → TRIBUNAL (public GitHub Actions, no LLM) → NOTARIZE → DISPLAY.

## The seven witnesses

| #   | Witness              | Grader                                                                                                                                                                                                                                                                              | Written by             |
| :-- | :------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------- |
| W0  | Self-check (no veto) | 2,000-trial fast-check differential                                                                                                                                                                                                                                                 | us                     |
| W1  | The Author           | the package's own suite at the legacy tag (per-test pass/fail sets must match)                                                                                                                                                                                                      | original maintainer    |
| W2  | The Healer           | tests added by the CVE fix commits (legacy must fail, rewrite must pass)                                                                                                                                                                                                            | security patch author  |
| W3  | The Strangers        | one dependent's suite per package with the rewrite swapped in, with a location check and a load-time poison control proving the dependent loads the rewrite (Express 4.19.2: 1,286 tests, rc 1.2.8: 3 test scripts, send 0.13.2: 126, optionator 0.8.3: 147, css-select 2.1.0: 155) | unrelated developers   |
| W4  | The World            | 267 real Express routes scraped from 150 published npm packages                                                                                                                                                                                                                     | production code        |
| W5  | The Attacker         | published PoCs run verbatim, plus `recheck` on generated regexes                                                                                                                                                                                                                    | security researchers   |
| W6  | The Typesmith        | DefinitelyTyped tests compiled against the rewrite's `.d.ts`                                                                                                                                                                                                                        | community type authors |
| W7  | The Notary           | keyless `cosign sign-blob` → Rekor, public Actions logs                                                                                                                                                                                                                             | Sigstore, GitHub       |

## Results

Four public rounds. Raw cells, Sigstore bundles and matrices are on the append-only `tribunal-log` branch.

|                             | Round 1 (blind)                                                                    | Round 2 (repair)                                                                   | Round 3 (blind, headless)                                                          | Round 4 (repair)                                                                   |
| :-------------------------- | :--------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- |
| Run                         | [46723708133](https://github.com/rmonsur/necronomicon/actions/runs/46723708133)    | [46727270133](https://github.com/rmonsur/necronomicon/actions/runs/46727270133)    | [47014469602](https://github.com/rmonsur/necronomicon/actions/runs/47014469602)    | [47051958050](https://github.com/rmonsur/necronomicon/actions/runs/47051958050)    |
| Pre-registration in Rekor   | [4203912743](https://search.sigstore.dev/?logIndex=4203912743), Dec 1 19:12:56 UTC | [4203945940](https://search.sigstore.dev/?logIndex=4203945940), Dec 1 19:31:32 UTC | [4219452524](https://search.sigstore.dev/?logIndex=4219452524), Dec 2 18:17:42 UTC | [4226119886](https://search.sigstore.dev/?logIndex=4226119886), Dec 3 06:41:36 UTC |
| First witness began judging | 19:13:26 UTC                                                                       | 19:31:54 UTC (first job started 19:31:37)                                          | Dec 3 01:48:09 UTC, after the rewrites were written                                | after the repairs were committed                                                   |
| Matrix in Rekor             | [4203917522](https://search.sigstore.dev/?logIndex=4203917522)                     | [4203948736](https://search.sigstore.dev/?logIndex=4203948736)                     | [4224080607](https://search.sigstore.dev/?logIndex=4224080607)                     | [4226157913](https://search.sigstore.dev/?logIndex=4226157913)                     |
| Predictions held (W0 to W6) | 47 of 49                                                                           | 49 of 49                                                                           | 61 of 63                                                                           | 63 of 63                                                                           |
| External cells PASS / RED   | 12 / 7                                                                             | 17 / 2                                                                             | 21 / 4                                                                             | 22 / 3                                                                             |
| VERIFIED packages           | none                                                                               | minimist@1.2.5, ini@1.3.5                                                          | minimist@1.2.5, ini@1.3.5                                                          | minimist@1.2.5, ini@1.3.5, nth-check@1.0.2                                         |

**Round 1 was the blind test. Round 2 was a repair round.** Five cells went from red to green between them. Two were real bugs found by W1, the original authors' tests, which our own 2,000 trials had missed: `path-to-regexp` crashed on `null` keys, and `ini` wrote `\n` instead of `\r\n` on Windows. The other three (ini W2, ini W6, minimist W6) were fixed by changing the rewrite to conform to witnesses we had already seen in round 1. The One Rule allows that, and no judge changed, but it means round 2 is not blind for those cells. Details: [`docs/tribunal-round-1.md`](docs/tribunal-round-1.md).

**Round 3 is blind and headless.** Its expected verdicts were logged before `word-wrap@1.2.3` and `nth-check@1.0.2` had rewrites. Kiro CLI then wrote the W0 harnesses and the rewrites in four unattended runs (845 s, 9.335 credits as reported by the CLI) in workspaces that held no judge code. The Tribunal found a real incompatibility: css-select compares `nthCheck()`'s result by identity with boolbase's `falseFunc`, and the rewrite returns its own function, so 2 of css-select's 155 tests fail. It also found a bug in the adversary's own harness, which is why W0 has no veto. Details: [`docs/tribunal-round-3.md`](docs/tribunal-round-3.md).

**Round 4 is a repair round.** The css-select finding became a locked scar, and Kiro CLI fixed it headless (55 s, 0.991 credits). The adversary repaired its own harness (15 s, 0.163 credits). The repair cost 1.154 credits together. W3 now installs drop-ins from a packed tarball, because a symlinked package loads its own copy of boolbase. All 63 predictions held, and css-select passed 155 of 155. Because the fix was written knowing the witness, this is not a blind result. The blind totals are 47 of 49 (round 1) and 61 of 63 (round 3), 108 of 112. Details: [`docs/tribunal-round-4.md`](docs/tribunal-round-4.md).

**Counting rule.** Each `matrix.json` row has 8 cells. "Predictions held" counts W0 to W6 of every row, N/A and REFUSED included. W7 is reported through its Rekor entries. Round 1's committed `matrix.json` shows 56 cells with 9 not held, because its 7 W7 cells read PENDING (see limits).

I fetched each Rekor entry from `rekor.sigstore.dev` and checked that its hash matches the committed `preregister.json` or `matrix.unsigned.json`.

**Honest red cells after round 4:** `path-to-regexp` W2 (one healer test compares the whole regex string, and the rewrite keeps 0.1.7's equivalent layout), `ms` W6 (our types say `ms(string)` can return `undefined`, which matches runtime behaviour), `word-wrap` W2 (the fix's only test depends on 1.2.4's default indent, which upstream reverted in 1.2.5). All three were predicted RED. Round 3's `nth-check` W3 red cell was fixed in round 4.

**Stuck, and not stuck.** Measured on Dec 3 with Node 22.11.0 on macOS, running each dependent's own tests against the official fix. CI run [47264220051](https://github.com/rmonsur/necronomicon/actions/runs/47264220051) reproduced every number on Dec 4; the rerun commands are in `docs/evidence-register.md`.

| Dependent's tests        | Legacy                             | Official fix                         | Necronomicon (round 4) | Verdict                              |
| :----------------------- | :--------------------------------- | :----------------------------------- | :--------------------- | :----------------------------------- |
| `css-select@2.1.0` (155) | `nth-check@1.0.2`: 155 pass        | `nth-check@2.0.1`: 135 pass, 20 fail | 155 pass               | stuck (M1)                           |
| `express@4.19.2` (1,286) | `path-to-regexp@0.1.7`: 1,286 pass | `0.1.13`: 1,286 pass                 | 1,286 pass; W2 red     | not stuck, use the official fix (M2) |
| `optionator@0.8.3` (147) | `word-wrap@1.2.3`: 147 pass        | `1.2.5`: 147 pass                    | 147 pass; W2 red       | not stuck, use the official fix (M3) |

For `path-to-regexp` and `word-wrap`, Necronomicon's rewrites are not the recommended route. The official fix works for the dependent we tested.

[The Stuck List](docs/stuck-list.md) runs the same check on seven more pairs, with predictions committed first and signed in Rekor before the CI run. Beyond M1, `html-minifier` 3.5.21 (N3) and `loader-utils` 0.2.17 (N6) are stuck on every Node version we know of. `d3-color` 1.4.1 (N2) is stuck only on Node 22.11, the version the census pins: on Node 24 its official fix passes all 79 of `d3-hcg`'s tests.

**Refused:** `node-uuid@1.4.7` is impure (`Math.random`, `crypto`, `new Date`) and gets no rewrite. `semver@5.7.1` was not raised (budget cut; SUMMON also flags `process.env` in its main file).

**SUMMON and ini.** SUMMON's purity check is a coarse filter on a package's main file, so it scores `ini@1.3.5` 0 for reading `process.platform`. The Tribunal still judges ini, because its config declares that read as an isolated impurity that only picks the line ending, and upstream's `test/win32.js` checks the Windows branch.

## Pre-existing open-source disclosure

`examples/*/legacy/src/` contains **unmodified third-party source**, kept only as the differential oracle and for the witnesses. Licences are kept next to each copy. None of it ships in a rewrite.

| Package        | Version | Licence      | Upstream                                        |
| :------------- | :------ | :----------- | :---------------------------------------------- |
| path-to-regexp | 0.1.7   | MIT          | github.com/pillarjs/path-to-regexp (tag v0.1.7) |
| minimist       | 1.2.5   | MIT          | github.com/minimistjs/minimist (tag v1.2.5)     |
| ini            | 1.3.5   | ISC          | github.com/npm/ini                              |
| ms             | 0.7.1   | MIT          | github.com/vercel/ms                            |
| JSONSelect     | 0.4.0   | ISC          | github.com/lloyd/JSONSelect                     |
| word-wrap      | 1.2.3   | MIT          | github.com/jonschlinkert/word-wrap (tag 1.2.3)  |
| nth-check      | 1.0.2   | BSD-2-Clause | github.com/fb55/nth-check (tag v1.0.2)          |
| optimist       | 0.3.7   | MIT/X11      | github.com/substack/node-optimist               |
| node-uuid      | 1.4.7   | MIT          | github.com/broofa/node-uuid                     |

Witness runs also fetch, at pinned commits, the test suites of those packages and of Express 4.19.2, rc 1.2.8, send 0.13.2, optionator 0.8.3 and css-select 2.1.0, plus DefinitelyTyped. Those suites are executed at run time, not copied into this repository. Third-party Kiro skills are different: they are copied into `.kiro/skills/` verbatim, with their licences, and listed in `.kiro/skills/VENDORED.md`. `adapter.cjs` files and everything outside `legacy/src/` are original work.

## Honest limits

- **Clean-room means import-level independence.** An AST firewall proves no rewrite imports `legacy/`. Every rewrite was written by an AI agent that read the legacy files, so this is not a legal clean room. The evidence is behavioural, and since round 1 it is external.
- **Who wrote what.** The round 1 and 2 rewrites, their harnesses and the witness runners were written in the same Kiro IDE session. Round 3's two rewrites and harnesses were written by separate Kiro CLI processes that could not read `tribunal/` or `.github/`; the witness runners were still written in the IDE session, before those rewrites existed.
- **Witness configuration is ours.** We did not write the graders, but we chose which upstream suites, fix commits, dependents and PoCs to pin, and we wrote the runners that execute them. All choices are in `tribunal/targets.json`, were made before any witness saw a rewrite, and are hashed into each pre-registration. Deviations are recorded per witness (for example, upstream's mocha 1.x does not install on Node 22, so the same `test.js` runs under mocha 10.8.2).
- **`npm audit` cannot judge a `file:` dependency.** W3 records Express's advisory count before the swap (3 path-to-regexp advisories, HIGH). After the swap the count drops because npm does not audit local packages, not because it audited the rewrite. The security evidence is W2 and W5.
- **W4 covers path-to-regexp only.** No real-world corpus was committed for the other packages, so their W4 cells are N/A.
- **One stranger per package.** W3 runs one dependent project for each package, not a sample of the ecosystem.
- **Headless runs needed one setup fix.** nth-check's legacy oracle requires `boolbase`, which was not installed, so the raiser could not run W0 inside its workspace. `boolbase` was added afterwards; the rewrite was not touched.
- **Round 1's W7 cell reads PENDING.** cosign 2.x wrote the older bundle shape and our verdict job did not parse it. The signatures and Rekor entries exist (table above); the parser was fixed before round 2. Round 1's file was not edited.
- **Bounded proof.** W0's 2,000 trials found no difference, and the witnesses still found three bugs (two in round 1, one in round 3). Neither is a formal proof.
- **Credits are measured for the six Kiro CLI runs only.** They cost 0.163 to 3.372 credits each and 10.49 in total (round 3's four runs 9.335, round 4's two repair runs 1.154). The IDE sessions that built everything else did not report per-task figures, so none are given.
- **Not run:** Kiro Web, Kiro Bots, and `necronomicon-crew` inside a live Kiro Crew (it is tested against real git worktrees).
- **Round 5 not run.** The plan was one headless rewrite of `loader-utils@0.2.17` (N6), judged against `cssnext-loader`'s tests. It could not be pre-registered before the cutoff, so no round 5 exists.
- **Not done here:** publishing any package to npm, the demo video, the blog post and the social post. `npm run haunt -- <github-url>` (spec 14) runs from the clone: it tests a project with the official fix first, and swaps in a judged drop-in only when the official fix breaks the project's own tests. Its winged-skull banner art was generated by the author with Google Gemini.

## How Kiro was used

| Kiro feature                         | Where                                                               | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| :----------------------------------- | :------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spec-driven development, three modes | `.kiro/specs/`                                                      | Design-First: `01`, `02`, `04`, `09-summon`, `11-headless-raise`. Requirements-First (EARS): `03`, `05` to `08`, `10-tribunal` (one clause group per witness), `12-viewer-tribunal-and-exhume`. Bugfix: `bugfix-01-cve-2020-7598`.                                                                                                                                                                                                                                       |
| Custom agents with permissions       | `.kiro/agents/`                                                     | V3 `permissions.rules` allow-lists. `necro-adversary`: read and write tools only, no `modern/` code. `necro-raiser`: no `tribunal/**` or `.github/**`, short shell allow-list. Checked by `packages/core/test/kiro-config.test.ts`.                                                                                                                                                                                                                                      |
| Hooks (v1)                           | `.kiro/hooks/`                                                      | `SessionStart`, `PostFileSave` (`necro record`), `PreTaskExec` (`necro gate`, `necro tribunal-gate`), `Stop`.                                                                                                                                                                                                                                                                                                                                                            |
| Scoped steering                      | `.kiro/steering/`                                                   | `tribunal-firewall.md` (`fileMatch` on `tribunal/**`), code hygiene, schemas, UI; benchmark runbook is `manual`; none `inclusion: always` (tested).                                                                                                                                                                                                                                                                                                                      |
| MCP                                  | `packages/mcp-server`                                               | Seven deterministic tools.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Property-based testing               | W0 harnesses, core tests                                            | Fixed-seed fast-check. Labelled as self-authored and given no veto.                                                                                                                                                                                                                                                                                                                                                                                                      |
| Power                                | `power/`                                                            | Agent Plugins v1 manifest, `mcp.json`, skills `/exhume`, `/haunt`, `/transmute`, `/tribunal`.                                                                                                                                                                                                                                                                                                                                                                            |
| CLI (headless)                       | `scripts/raise.mjs`                                                 | Round 3: `kiro-cli chat --v3 --no-interactive`, no `--trust-tools` or `--trust-all-tools` (`--trust-workspace` was passed; it only skips the workspace-trust prompt), local command sandbox (`fsMode: block`, network blocked). Telemetry and full stream-json logs in `docs/raise/`.                                                                                                                                                                                    |
| Skills                               | `.kiro/skills/`                                                     | Eleven vendored skills (`.kiro/skills/VENDORED.md`): `unslop`, `technical-writing`, `impeccable`, `hallmark`, Emil Kowalski's `find-animation-opportunities`, `review-animations`, `improve-animations` and `fix-layout-shift`, and Matt Pocock's `code-review`, `diagnosing-bugs` and `improve-codebase-architecture`. Applied: the writing skills to the docs, `impeccable` and two animation skills to the viewer, `code-review` to `docs/code-review-2026-12-03.md`. |
| Crew                                 | [`necronomicon-crew`](https://github.com/rmonsur/necronomicon-crew) | Separate repository, as the Best Kiro Crew App rules require. Tested against real git worktrees. Not yet run inside a live Kiro Crew.                                                                                                                                                                                                                                                                                                                                    |

Kiro never lets an agent write `.kiroignore` or `.kiro/settings/`, so those files are created by hand.

**What Kiro CLI's permissions taught us (spec 13).** In Kiro CLI 3.8.1 headless runs, `deny` rules in an agent profile did not stop reads, and `--trust-tools` let the agent read files the profile denied. Only `allow` rules with `exclude`, and no trust flag, kept the adversary out of `modern/`. The probes are in `.kiro/specs/13-blind-round-3/requirements.md`.

## Earlier findings (W0, still true)

- The first optimist rewrite blocked `__proto__` but walked through inherited members such as `toString`; W0 caught it at trial #68 (`--no-toString.name`).
- A JSONSelect `>=`→`>` mutant survived 2,000 trials until boundary comparisons were weighted; it was then killed at trial #133.
- `scripts/mutation-check.sh`: 16 of 16 scored mutants killed.
