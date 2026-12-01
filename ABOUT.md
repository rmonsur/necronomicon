# About Necronomicon: The Tribunal

**Built during Kiroween 2026**, from an empty repository.

> [Origin hook: one or two sentences in your own words about why this matters to you. Left blank on purpose; it should not be written by an AI.]

## The idea

AI can rewrite an abandoned npm package in minutes, and an AI-written harness will happily agree that the rewrite is fine. Necronomicon is built around one rule: **it writes the rewrite, and it may not write, choose or tune anything that decides whether the rewrite passes.** Every judge in the Tribunal is somebody else's code, pinned in public, and every verdict is predicted, committed and notarized in Sigstore Rekor before the judges run.

The pipeline: SUMMON (pick targets from public advisories by score, not taste) → EXHUME (AST symbol hashes, purity, scars) → RAISE (clean-room rewrite, checked by our own W0 fast-check harness, which has no veto) → PRE-REGISTER → TRIBUNAL (public GitHub Actions, no LLM) → NOTARIZE → DISPLAY.

## The seven witnesses

| #   | Witness              | Grader                                                                                 | Written by             |
| :-- | :------------------- | :------------------------------------------------------------------------------------- | :--------------------- |
| W0  | Self-check (no veto) | 2,000-trial fast-check differential                                                    | us                     |
| W1  | The Author           | the package's own suite at the legacy tag (per-test pass/fail sets must match)         | original maintainer    |
| W2  | The Healer           | tests added by the CVE fix commits (legacy must fail, rewrite must pass)               | security patch author  |
| W3  | The Strangers        | dependents' suites with the rewrite swapped in (Express 4.19.2, rc 1.2.8, send 0.13.2) | unrelated developers   |
| W4  | The World            | 267 real Express routes scraped from 150 published npm packages                        | production code        |
| W5  | The Attacker         | published PoCs run verbatim, plus `recheck` on generated regexes                       | security researchers   |
| W6  | The Typesmith        | DefinitelyTyped tests compiled against the rewrite's `.d.ts`                           | community type authors |
| W7  | The Notary           | keyless `cosign sign-blob` → Rekor, public Actions logs                                | Sigstore, GitHub       |

## Results

Two public rounds. Raw cells, Sigstore bundles and matrices are on the append-only `tribunal-log` branch.

|                                 | Round 1                                                                         | Round 2                                                                         |
| :------------------------------ | :------------------------------------------------------------------------------ | :------------------------------------------------------------------------------ |
| Run                             | [46723708133](https://github.com/rmonsur/necronomicon/actions/runs/46723708133) | [46727270133](https://github.com/rmonsur/necronomicon/actions/runs/46727270133) |
| Pre-registration in Rekor       | [4203912743](https://search.sigstore.dev/?logIndex=4203912743), 19:12:56 UTC    | [4203945940](https://search.sigstore.dev/?logIndex=4203945940), 19:31:32 UTC    |
| First witness started           | 19:13:26 UTC                                                                    | 19:31:54 UTC                                                                    |
| Matrix in Rekor                 | [4203917522](https://search.sigstore.dev/?logIndex=4203917522)                  | [4203948736](https://search.sigstore.dev/?logIndex=4203948736)                  |
| Predictions held (non-W7 cells) | 47 of 49                                                                        | 49 of 49                                                                        |
| External cells PASS / RED       | 12 / 7                                                                          | 17 / 2                                                                          |
| VERIFIED packages               | none                                                                            | minimist@1.2.5, ini@1.3.5                                                       |

I fetched each Rekor entry from `rekor.sigstore.dev` and checked that its hash matches the committed `preregister.json` or `matrix.unsigned.json`.

**Stranger-to-Scar.** Round 1's two missed predictions were real bugs that our 2,000 self-authored trials did not find, both caught by W1 (the original authors' tests): `path-to-regexp` crashed on `null` keys, and `ini` wrote `\n` instead of `\r\n` on Windows. They became locked scars, were fixed in commits that touched no judge file, and were judged again in round 2 by the same witnesses. Details: [`docs/tribunal-round-1.md`](docs/tribunal-round-1.md).

**Honest red cells after round 2:** `path-to-regexp` W2 (one healer test pins upstream's exact regex string) and `ms` W6 (our types say `ms(string)` can return `undefined`, which is true; DefinitelyTyped says `number`). Both were predicted RED and are explained in the pre-registration.

**Refused:** `node-uuid@1.4.7` is impure (`Math.random`, `crypto`, `new Date`) and gets no rewrite. `semver@5.7.1` was not raised (budget cut; SUMMON also flags `process.env` in its main file).

## Pre-existing open-source disclosure

`examples/*/legacy/src/` contains **unmodified third-party source**, kept only as the differential oracle and for the witnesses. Licences are kept next to each copy. None of it ships in a rewrite.

| Package        | Version | Licence | Upstream                                        |
| :------------- | :------ | :------ | :---------------------------------------------- |
| path-to-regexp | 0.1.7   | MIT     | github.com/pillarjs/path-to-regexp (tag v0.1.7) |
| minimist       | 1.2.5   | MIT     | github.com/minimistjs/minimist (tag v1.2.5)     |
| ini            | 1.3.5   | ISC     | github.com/npm/ini                              |
| ms             | 0.7.1   | MIT     | github.com/vercel/ms                            |
| JSONSelect     | 0.4.0   | ISC     | github.com/lloyd/JSONSelect                     |
| optimist       | 0.3.7   | MIT/X11 | github.com/substack/node-optimist               |
| node-uuid      | 1.4.7   | MIT     | github.com/broofa/node-uuid                     |

Witness runs also fetch, at pinned commits, the test suites of those packages and of Express 4.19.2, rc 1.2.8 and send 0.13.2, plus DefinitelyTyped. They are executed, not copied into this repository. `adapter.cjs` files and everything outside `legacy/src/` are original work.

## Honest limits

- **Clean-room means import-level independence.** An AST firewall proves no rewrite imports `legacy/`. The rewrites were written by the same AI session that read the legacy files, so this is not a legal clean room. The evidence is behavioural, and since round 1 it is external.
- **Witness configuration is ours.** We did not write the graders, but we chose which upstream suites, fix commits, dependents and PoCs to pin, and we wrote the runners that execute them. All choices are in `tribunal/targets.json`, were made before any witness saw a rewrite, and are hashed into each pre-registration. Deviations are recorded per witness (for example, upstream's mocha 1.x does not install on Node 22, so the same `test.js` runs under mocha 10.8.2).
- **`npm audit` cannot judge a `file:` dependency.** W3 records Express's advisory count before the swap (3 path-to-regexp advisories, HIGH). After the swap the count drops because npm does not audit local packages, not because it audited the rewrite. The security evidence is W2 and W5.
- **W4 covers path-to-regexp only.** No real-world corpus was committed for minimist, ini or ms in these rounds, so their W4 cells are N/A.
- **Round 1's W7 cell reads PENDING.** cosign 2.x wrote the older bundle shape and our verdict job did not parse it. The signatures and Rekor entries exist (table above); the parser was fixed before round 2. Round 1's file was not edited.
- **Bounded proof.** W0's 2,000 trials found no difference, and the witnesses still found two bugs. Neither is a formal proof.
- **Not run:** headless RAISE with Kiro CLI (`scripts/raise-batch.sh`). Kiro CLI on the build machine is 2.5.1 and was not logged in, so the script refuses to start (by design). The rewrites in this repository were written in the Kiro IDE. No Kiro credit or cost figures are reported because none were measured. Also not run: Kiro Web, Kiro Bots, and `necronomicon-crew` inside a live Kiro Crew (it is tested against real git worktrees).
- **Not done here:** npm `--provenance` publishing, the demo video, the blog post and the social post.

## How Kiro was used

| Kiro feature                         | Where                    | Evidence                                                                                                                                                                                                                           |
| :----------------------------------- | :----------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spec-driven development, three modes | `.kiro/specs/`           | Design-First: `01`, `02`, `04`, `09-summon`, `11-headless-raise`. Requirements-First (EARS): `03`, `05` to `08`, `10-tribunal` (one clause group per witness), `12-viewer-tribunal-and-exhume`. Bugfix: `bugfix-01-cve-2020-7598`. |
| Custom agents with permissions       | `.kiro/agents/`          | `necro-adversary` (cannot read `modern/src`, no web), `necro-raiser` (cannot read or write `tribunal/**` or `.github/**`). Checked by `packages/core/test/kiro-config.test.ts`.                                                    |
| Hooks (v1)                           | `.kiro/hooks/`           | `SessionStart`, `PostFileSave` (`necro record`), `PreTaskExec` (`necro gate`, `necro tribunal-gate`), `Stop`.                                                                                                                      |
| Scoped steering                      | `.kiro/steering/`        | `tribunal-firewall.md` (`fileMatch` on `tribunal/**`), code hygiene, schemas, UI; benchmark runbook is `manual`; none `inclusion: always` (tested).                                                                                |
| MCP                                  | `packages/mcp-server`    | Seven deterministic tools.                                                                                                                                                                                                         |
| Property-based testing               | W0 harnesses, core tests | Fixed-seed fast-check. Labelled as self-authored and given no veto.                                                                                                                                                                |
| Power                                | `power/`                 | Agent Plugins v1 manifest, `mcp.json`, skills `/exhume`, `/haunt`, `/transmute`, `/tribunal`.                                                                                                                                      |
| CLI (headless)                       | `scripts/raise-batch.sh` | Written and dry-run tested; not run (see limits).                                                                                                                                                                                  |
| Crew                                 | `necronomicon-crew`      | Referee app with a real two-worktree collision test.                                                                                                                                                                               |

A `.kiroignore` (`node_modules/`, `.next/`, `out/`, `dist/`, `tribunal/worktrees/`, `tribunal/.work/`) was blocked by a workspace permission rule and must be committed by hand.

## Earlier findings (W0, still true)

- The first optimist rewrite blocked `__proto__` but walked through inherited members such as `toString`; W0 caught it at trial #68 (`--no-toString.name`).
- A JSONSelect `>=`→`>` mutant survived 2,000 trials until boundary comparisons were weighted; it was then killed at trial #133.
- `scripts/mutation-check.sh`: 16 of 16 scored mutants killed.
