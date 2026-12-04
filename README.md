# Necronomicon: The Tribunal

**Live viewer:** <https://rmonsur.github.io/necronomicon/>
· Category: Resurrection · MIT

Built from an empty repository during Kiroween 2026. Every number below is backed by a public GitHub Actions log, a Sigstore Rekor timestamp, or a copy-paste rerun command.

**The Elevator Pitch**

Necronomicon finds the npm security fixes that break the code depending on them, the reason millions of installs stay vulnerable, and uses Kiro to rebuild those packages so the fix lands without breaking anything, judged by the dependents' OWN TESTS so AI doesn't judge AI code.

**The Longer Version**

Millions of installs stay vulnerable because the security fix is a breaking major version.

Necronomicon uses Kiro to rewrite the old package so the fix lands without that break. Every prediction is sealed in Sigstore Rekor before the rewrite is judged by the dependent's tests, the original author's tests and the attacker's own exploit across five rounds. In round 3, css-select's suite caught our rewrite (153 of 155). Kiro CLI repaired it headless for 1.154 credits only, and 155 of 155 now pass. That was a repair round.

`css-select@2.1.0`'s own 155 tests pass on `nth-check@1.0.2` and 20 fail on the official fix, 2.0.1. CI run [47264220051](https://github.com/rmonsur/necronomicon/actions/runs/47264220051) reproduced it; the rerun commands are in `docs/evidence-register.md` (M1).

The Stuck List feature ran 10 such pairs in public CI (run [47264220051](https://github.com/rmonsur/necronomicon/actions/runs/47264220051)), with its predictions sealed in Rekor ([4243605708](https://search.sigstore.dev/?logIndex=4243605708)) before any pair ran. The official fix broke the dependent's own tests in 4 pairs, one of them only on Node 22.11, and passed them in 6. All 7 blind predictions held.

Not every vulnerable package is stuck. Express 4.19.2 passes 1,286 of 1,286 tests on `path-to-regexp@0.1.13`, and optionator 0.8.3 passes 147 of 147 on `word-wrap@1.2.5`. For those, use the official fix. Across the three blind rounds, 177 of 182 predictions held. Five cells stay red in public, and each one is explained below.

Millions of projects still install npm packages that have a known CVE and no maintainer. Necronomicon rewrites such a package as clean-room TypeScript that fixes the CVE and keeps every other behaviour. It then asks seven witnesses it did not write whether the rewrite is safe to drop in: the original author's tests, the tests that came with the CVE fix, the test suite of a real project that depends on the package, real-world inputs, the attacker's published proof of concept, DefinitelyTyped's type tests, and a public Sigstore notary.

It is for maintainers who are stuck on an old, vulnerable version because the fixed release breaks them, or because no fixed release exists. Many are not stuck. Measured on Node 22.11.0 locally on Dec 3 and reproduced in CI run [47264220051](https://github.com/rmonsur/necronomicon/actions/runs/47264220051) on Dec 4 (rerun commands in `docs/evidence-register.md`):

| Dependent's tests        | Legacy                             | Official fix                         | Necronomicon (round 4) | Verdict                              |
| :----------------------- | :--------------------------------- | :----------------------------------- | :--------------------- | :----------------------------------- |
| `css-select@2.1.0` (155) | `nth-check@1.0.2`: 155 pass        | `nth-check@2.0.1`: 135 pass, 20 fail | 155 pass               | stuck (M1)                           |
| `express@4.19.2` (1,286) | `path-to-regexp@0.1.7`: 1,286 pass | `0.1.13`: 1,286 pass                 | 1,286 pass; W2 red     | not stuck, use the official fix (M2) |
| `optionator@0.8.3` (147) | `word-wrap@1.2.3`: 147 pass        | `1.2.5`: 147 pass                    | 147 pass; W2 red       | not stuck, use the official fix (M3) |

[The Stuck List](docs/stuck-list.md) runs the same check on seven more pairs, with predictions committed first and signed in Rekor before the CI run. Beyond M1, two rows are stuck on every Node version we know of: `html-minifier` 3.5.21 (N3) and `loader-utils` 0.2.17 (N6). A third, `d3-color` 1.4.1 (N2), is stuck only on Node 22.11: on Node 24 its official fix passes all 79 of the dependent's tests. In blind round 5, Kiro CLI wrote a d3-color rewrite headless, and `d3-hcg`'s 24 tests pass on it. d3-color's own suite caught one miss, so the rewrite is not VERIFIED.

One exception to "fixes the CVE": the `word-wrap@1.2.3` row is behavioural evidence only. Its W2 is red for an unrelated reason (the fix's only test depends on an indent default that upstream reverted in 1.2.5), its W5 is N/A because the published proof of concept exploits nothing, and Snyk's advisory page says the vulnerable regex is not reachable as shipped.

**The One Rule:** Necronomicon writes the rewrite. It may not write, choose or tune anything that decides whether the rewrite passes.

Our own 2,000 fast-check trials said the nth-check rewrite was equivalent to the original. css-select's test suite disagreed: it checks the function `nthCheck()` returns by identity, a difference input/output fuzzing cannot see, and 2 of its 155 tests failed.

Kiro CLI fixed it unattended, in a sandbox that could not read the judges, for 1.154 credits (harness 0.163, rewrite 0.991). That was a repair round, so the fix was written knowing the witness. The same 155-test suite now passes, and `nth-check@1.0.2` is VERIFIED ([round 3](docs/tribunal-round-3.md), [round 4](docs/tribunal-round-4.md)).

## Rounds

Each round commits its expected verdicts (`preregister.json`) before any witness runs, and a public GitHub Actions job logs that file in Sigstore's Rekor transparency log. Results go to the append-only [`tribunal-log`](https://github.com/rmonsur/necronomicon/tree/tribunal-log) branch.

| Round                                                                 | What it tests                                                                                     | Predictions held | External cells | Rekor (pre-registration, matrix)                                                                                               |
| :-------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ | :--------------- | :------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| [1](https://github.com/rmonsur/necronomicon/actions/runs/46723708133) | **Blind test.** No witness W1 to W6 had seen the rewrites.                                        | 47 of 49         | 12 PASS, 7 RED | [4203912743](https://search.sigstore.dev/?logIndex=4203912743), [4203917522](https://search.sigstore.dev/?logIndex=4203917522) |
| [2](https://github.com/rmonsur/necronomicon/actions/runs/46727270133) | **Repair round.** Same witnesses, rewrites fixed after round 1.                                   | 49 of 49         | 17 PASS, 2 RED | [4203945940](https://search.sigstore.dev/?logIndex=4203945940), [4203948736](https://search.sigstore.dev/?logIndex=4203948736) |
| [3](https://github.com/rmonsur/necronomicon/actions/runs/47014469602) | **Blind and headless.** Verdicts logged before Kiro CLI wrote two new rewrites.                   | 61 of 63         | 21 PASS, 4 RED | [4219452524](https://search.sigstore.dev/?logIndex=4219452524), [4224080607](https://search.sigstore.dev/?logIndex=4224080607) |
| [4](https://github.com/rmonsur/necronomicon/actions/runs/47051958050) | **Repair round.** Kiro CLI fixed what round 3 found; W3 installs drop-ins from a tarball.         | 63 of 63         | 22 PASS, 3 RED | [4226119886](https://search.sigstore.dev/?logIndex=4226119886), [4226157913](https://search.sigstore.dev/?logIndex=4226157913) |
| [5](https://github.com/rmonsur/necronomicon/actions/runs/47328703087) | **Blind and headless.** Verdicts logged before Kiro CLI wrote the `d3-color` rewrite (census N2). | 69 of 70         | 24 PASS, 5 RED | [4251676236](https://search.sigstore.dev/?logIndex=4251676236), [4252107682](https://search.sigstore.dev/?logIndex=4252107682) |

### Round 1 was the blind test

Round 1 judged four rewrites (path-to-regexp 0.1.7, minimist 1.2.5, ini 1.3.5, ms 0.7.1) that no external witness had run against. It predicted 49 cells and got 47 right. Both misses were W1, the original author's tests, and both were bugs our own 2,000 fast-check trials (W0) had not found:

- `path-to-regexp`: `pathToRegExp('/test', null, { sensitive: true })` crashed on the rewrite. Legacy accepts `null` keys.
- `ini`: on Windows, ini 1.3.5 writes `\r\n`. The rewrite wrote `\n`. W0 runs on macOS and cannot see it.

Round 1 also had five cells we predicted RED before it ran: W2 for path-to-regexp and ini, and W6 for minimist, ini and ms.

### Round 2 was a repair round

Between rounds, five cells went from red to green. Two were the W1 bugs above. The other three were fixed by changing the rewrite to conform to witnesses we had already seen in round 1:

- `ini` W2: the rewrite now skips `__proto__` sections the way upstream's 1.3.6 fix does, which the fix commit's test checks.
- `ini` W6 and `minimist` W6: the drop-in type declarations now follow DefinitelyTyped's shape of the public API.

The One Rule allows this. The witnesses did not change, and each fix landed in a commit that touched no judge file. It does mean round 2 is not blind for those three cells, and its 49 of 49 should be read as "the repairs worked", not as a second blind test.

### Round 3 is blind and headless

Round 3 adds `word-wrap@1.2.3` (CVE-2023-26115) and `nth-check@1.0.2` (CVE-2021-3803), both from the committed SUMMON slate. Its pre-registration was signed in Rekor at 18:17:42 UTC on Dec 2, when neither rewrite existed. Two separate Kiro CLI V3 processes then wrote them without access to the judges (details in [spec 13](.kiro/specs/13-blind-round-3/)):

1. `necro-adversary` wrote the W0 harness in a workspace with no rewrite code, no `tribunal/` and no `.github/`, and with no shell tool.
2. `necro-raiser` wrote the rewrite in a second workspace with no `tribunal/` and no `.github/`, with Kiro's local command sandbox blocking file access outside the workspace and all network access.

`tribunal/preregister.mjs --check` refuses to judge a blind rewrite unless its first commit comes after the commit that added the pre-registration. In round 3 it did: the rewrites landed in `a90fb17`, a descendant of `59af64a`.

The four headless runs took 845 s of wall time and 9.335 credits as reported by Kiro CLI. Across all six headless runs (rounds 3 and 4), each cost 0.163 to 3.372 credits, 10.49 in total. The word-wrap raiser ran W0 itself inside its sandbox and got VERIFIED_EQUIVALENT on the first attempt; `scripts/raise.mjs` then ran W0 again outside the sandbox with the same verdict.

Round 3 held 61 of 63 predictions. Both misses were nth-check, and both are worth reading in [the round 3 write-up](docs/tribunal-round-3.md):

- **W3, css-select.** css-select 2.1.0 compares the function `nthCheck()` returns by identity with boolbase's shared `falseFunc` and `trueFunc`, to drop selectors that can never match. The rewrite returns its own `() => false`, which behaves the same when called. W0 cannot see the difference. css-select can: 153 of 155 tests pass, and the 2 that fail are about unsatisfiable selectors in `:not` and `:has`.
- **W0, the adversary's own harness.** Its safety check calls the implementation again without a `try`/`catch`, so it throws on the attack input that both legacy and the rewrite reject with `SyntaxError`. W5 measured the advisory's PoC at 2,172 ms on legacy and 2.2 ms on the rewrite. W0 has no veto, and this is why.

Round 3 also strengthens W3 for every package. A drop-in reports the legacy version on purpose, so a version string cannot prove that a dependent's suite loaded the rewrite. W3 now checks that every installed copy resolves to the drop-in's directory, and runs a poison control: a package with the legacy name and version that throws on load. In the round 3 run the poison broke 1,286 of 1,286 Express tests, 126 of 126 send tests, 3 of 3 rc test scripts (ini), 2 of 3 rc test scripts (minimist), 147 of 147 optionator tests and 155 of 155 css-select tests, and every installed copy resolved to the drop-in. The poison throws when it is loaded, so this proves each dependent loads the rewrite. It does not prove that each test exercises it: a load-time crash fails the whole suite before any test runs.

### Round 4 closed the loop

Round 3's css-select finding became a locked scar (`scripts/raise/scars/R3-W3-NTH-BOOLBASE-IDENTITY.md`). Kiro CLI fixed it headless in 55 s for 0.991 credits (1.154 with the adversary's 15 s, 0.163-credit harness repair): `compile` now returns boolbase's own `falseFunc` and `trueFunc`. The adversary fixed its harness bug in a separate 15 s run. W3 changed too, in a judge-only commit validated on legacy and control. It now installs drop-ins from a packed tarball, as a publish would, because a symlinked `file:` package loads its own copy of boolbase and could never pass css-select's identity check.

Round 4 held 63 of 63 predictions, css-select passed 155 of 155, and `nth-check@1.0.2` is VERIFIED. It is a repair round: the fix was written knowing the witness. Details: [the round 4 write-up](docs/tribunal-round-4.md).

### Round 5 is blind and headless, on a census row

Round 5 takes its target from the Stuck List: `d3-color@1.4.1` (N2), whose only fix, 3.1.0, is ESM only and cannot load under `d3-hcg`'s tests on Node 22.11. The judge-only commit (`4be447b`) and the pre-registration (`bc0fd06`) were written by the agent with the owner's written permission, outside the firewall hook that blocks its writes to `tribunal/**`. The pre-registration was signed in Rekor at 11:22:15 UTC on Dec 4, before the rewrite existed. Kiro CLI 3.8.2 then wrote the harness (229 s, 4.05 credits) and the rewrite (170 s, 3.746 credits) headless: 399 s and 7.796 credits together.

Round 5 held 69 of 70 predictions. The miss is d3-color's W1:

- **W1, d3-color's own tests: 165 of 166.** The test `rgb.hex() is an alias for rgb.formatHex()` asserts that `hex` and `formatHex` are the same function. Legacy assigns one function to both names. The rewrite defines two methods that return the same string, so W0's input/output trials could not see it.
- **W3, d3-hcg 0.0.7: 24 of 24**, with the poison breaking 24 of 24. The census counts the 79 assertions inside those 24 tests.
- **W5: 2,106 ms on legacy, 8.2 ms on the rewrite** for the Snyk PoC.
- **W6: 6 type errors, predicted RED.** The rewrite uses DefinitelyTyped's interface names, but its factories are plain functions, so `instanceof d3Color.rgb` does not narrow a union. We had predicted red for a different reason (missing names).

The d3-color verdict is RED (W1, W6). CI ran on Node 22.23.5, where the official fix also passes, so the rewrite matters only for projects pinned to Node 22.11 or older. The blind totals are 47 of 49 (round 1), 61 of 63 (round 3) and 69 of 70 (round 5), 177 of 182. Details: [the round 5 write-up](docs/tribunal-round-5.md).

## Round 5 matrix

| Package                  | W0 self |         W1 Author          | W2 Healer |      W3 Strangers       |     W4 World      | W5 Attacker | W6 Typesmith | W7 Notary | Verdict                              |
| :----------------------- | :-----: | :------------------------: | :-------: | :---------------------: | :---------------: | :---------: | :----------: | :-------: | :----------------------------------- |
| `d3-color@1.4.1` (blind) |  PASS   | **RED** (miss, 165 of 166) |    N/A    | PASS (d3-hcg, 24 tests) |        N/A        |    PASS     |   **RED**    |   PASS    | RED (W1, W6)                         |
| `word-wrap@1.2.3`        |  PASS   |            PASS            |  **RED**  |    PASS (optionator)    |        N/A        |     N/A     |     N/A      |   PASS    | RED (W2)                             |
| `nth-check@1.0.2`        |  PASS   |       PASS (1 test)        |    N/A    |    PASS (css-select)    |        N/A        |    PASS     |     N/A      |   PASS    | **VERIFIED**                         |
| `path-to-regexp@0.1.7`   |  PASS   |            PASS            |  **RED**  |  PASS (Express 4.19.2)  | PASS (267 routes) |    PASS     |     N/A      |   PASS    | RED (W2)                             |
| `minimist@1.2.5`         |  PASS   |            PASS            |   PASS    |  PASS (rc, 3 scripts)   |        N/A        |    PASS     |     PASS     |   PASS    | **VERIFIED**                         |
| `ini@1.3.5`              |  PASS   |            PASS            |   PASS    |  PASS (rc, 3 scripts)   |        N/A        |    PASS     |     PASS     |   PASS    | **VERIFIED**                         |
| `ms@0.7.1`               |  PASS   |            PASS            |    N/A    |       PASS (send)       |        N/A        |    PASS     |   **RED**    |   PASS    | RED (W6)                             |
| `JSONSelect@0.4.0`       |  PASS   |            N/A             |    N/A    |           N/A           |        N/A        |     N/A     |     N/A      |   PASS    | no external witness yet              |
| `node-uuid@1.4.7`        | REFUSED |                            |           |                         |                   |             |              |   PASS    | **REFUSED (impure)**                 |
| `semver@5.7.1`           | REFUSED |                            |           |                         |                   |             |              |   PASS    | **REFUSED (not raised: budget cut)** |

Matrix: `rounds/round-5/matrix.json` on `tribunal-log`. The nine earlier rows match round 4 cell for cell. The round 3 matrix, with nth-check's two missed predictions, is in [the round 3 write-up](docs/tribunal-round-3.md).

The six package versions judged in round 4 had 25.0M weekly downloads between them in the week of Nov 26 to Dec 2, and the three VERIFIED ones (`minimist@1.2.5`, `ini@1.3.5`, `nth-check@1.0.2`) had 10.4M (`api.npmjs.org/versions/<pkg>/last-week`). W3 runs one dependent project per package: Express 4.19.2 (1,286 tests), send 0.13.2 (126 tests), rc 1.2.8 (3 test scripts, used for both minimist and ini), optionator 0.8.3 (147 tests), css-select 2.1.0 (155 tests) and d3-hcg 0.0.7 (24 tests, round 5).

### The red cells we predicted

**`path-to-regexp` W2.** The CVE-2024-52798 fix commit adds one test, and it compares the whole regex for `/:a-:b` with `deepEqual`:

```
upstream expects   ^(?:\/([^/]+?))-(?:((?:(?!\/|-).)+?))\/?$
rewrite produces   ^\/(?:([^\/]+?))-(?:((?:(?!\/|-).)+?))\/?$
legacy 0.1.7       ^\/(?:([^\/]+?))-(?:([^\/]+?))\/?$
```

The second capture group, the part that stops the backtracking, is identical to upstream's. The rest is 0.1.7's own layout: the leading `\/` outside the group and an escaped `/` in the character class. The two regexes are equivalent: moving `\/` out of a non-capturing group, and escaping `/` inside a character class, change no match. The rewrite keeps 0.1.7's layout because W4 compares its output byte for byte with 0.1.7 on 267 real routes. The CVE-2026-4867 healer test passes, the PoC runs in under 1 ms, and `recheck` rates the generated regexes safe. The cell stays red.

**`ms` W6.** The rewrite types `ms(string)` as `number | undefined`, because `ms('x')` returns `undefined` at runtime. DefinitelyTyped's test file passes `ms(string)` into functions that take a `number`, so it does not type-check against the rewrite. This is our type choice. We have not checked current `@types/ms` against current `ms`, and we make no claim about DefinitelyTyped.

**`word-wrap` W2.** The only test added by the CVE-2023-26115 fix expects `wrap("a \n\nb \n \nc\t", {trim: true})` to be `"a\n\nb\n\nc"`. That value depends on 1.2.4's default indent of `''`, which upstream reverted to `'  '` in 1.2.5. The test fails on 1.2.3, on upstream 1.2.5 and on the rewrite. We predicted this before the rewrite existed.

**`d3-color` W6.** DefinitelyTyped's `types/d3-color/v1` test file checks `color instanceof d3Color.rgb` to narrow a union of color types. DefinitelyTyped declares each factory with a typed `prototype`, so the check narrows. The rewrite declares plain function overloads, so it does not, and 6 assignments fail. We predicted RED because we expected the raiser not to know DefinitelyTyped's interface names. It used them, so the cell is red for a reason we did not predict.

d3-color's W1 cell is red too, and that one was a miss: see round 5 above.

### How the cells are counted

Each `matrix.json` row has 8 cells, W0 to W7. "Predictions held" counts the 49 cells W0 to W6 of the 7 rows, N/A and REFUSED included. W7, the notary, is reported separately through its Rekor entries.

Round 1's committed [`matrix.json`](https://github.com/rmonsur/necronomicon/blob/tribunal-log/rounds/round-1/matrix.json) shows 56 cells with 9 marked not held: the 2 W1 misses and all 7 W7 cells, which read PENDING. The W7 cells are PENDING because our verdict job could not parse the bundle format that cosign 2.x wrote, so it left the `notary` fields null. The signatures exist. They are the `preregister.sigstore.json` and `matrix.sigstore.json` files in [`runs/46723708133/`](https://github.com/rmonsur/necronomicon/tree/tribunal-log/rounds/round-1/runs/46723708133), and Rekor entries 4203912743 and 4203917522 above. The parser was fixed before round 2. Past rounds are never edited, so round 1's file keeps its nulls. Its `preregister.sha256` is also null, because `build-matrix.mjs` read a field that was never written. Round 3 onward records the hash.

Round 2's pre-registration entry (19:31:32 UTC) is 5 s before the first witness job started (19:31:37) and 22 s before the first witness began judging (19:31:54).

## How it works

```
SUMMON        necro summon: GitHub advisories (ReDoS, prototype pollution) x OSV x npm downloads x main-file purity
EXHUME        AST symbol hashes (TypeScript Compiler API), purity detector, OSV scars
RAISE         clean-room rewrite + W0 fast-check self-check (2,000 trials, no veto)
PRE-REGISTER  tribunal/rounds/round-N/preregister.json: expected verdict per cell + SHA-256 of every judge file and rewrite
TRIBUNAL      .github/workflows/tribunal.yml: one public job per (package, witness), no LLM, no Kiro credits
NOTARIZE      keyless cosign sign-blob of the pre-registration (before any witness) and of matrix.json, logged in Rekor
DISPLAY       viewer: Tribunal matrix, Exploit Replay, Try Any npm Package, prover, drift gate
```

Every grader is pinned in [`tribunal/targets.json`](tribunal/targets.json) by commit SHA or exact version. Each was developed against the legacy package and an upstream fixed release, never against the rewrite. The rule is in [`.kiro/steering/tribunal-firewall.md`](.kiro/steering/tribunal-firewall.md), and `necro tribunal-gate` enforces it as a `PreTaskExec` hook that exits 2 if the active round is not pre-registered.

SUMMON's purity check is a coarse filter on a package's main file. It scores `ini@1.3.5` 0 because the main file reads `process.platform`. The Tribunal still judges ini, because `examples/ini-resurrected/necro.config.json` declares that read as an isolated impurity: it only picks `\r\n` or `\n` line endings. The drop-in makes the same choice, and upstream's `test/win32.js` (W1) checks the Windows branch.

## How Kiro built this

| Kiro feature       | Where                                                               | What it does here                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| :----------------- | :------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Specs              | `.kiro/specs/01-*` to `13-*`, `bugfix-01`                           | Requirements, design and tasks for every part, written before the code. Spec 13 records the Kiro CLI isolation probes.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Steering           | `.kiro/steering/`                                                   | `tribunal-firewall.md` (The One Rule) loads whenever a judge file is open. `code-hygiene.md` and `kiro-schemas.md` load always.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Hooks              | `.kiro/hooks/`                                                      | `tribunal-preregister-gate` blocks a task while the active round is not pre-registered. Others record AST hashes on save and gate drift.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Custom agents      | `.kiro/agents/`                                                     | `necro-adversary` and `necro-raiser`, with V3 allow-list permissions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Kiro CLI, headless | `scripts/raise.mjs`                                                 | The harnesses and rewrites of rounds 3 to 5, written unattended by `kiro-cli chat --v3 --no-interactive`. Telemetry in `docs/raise/telemetry.json`.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Skills             | `.kiro/skills/`                                                     | Eleven vendored skills (`.kiro/skills/VENDORED.md`): `unslop`, `technical-writing`, `impeccable`, `hallmark`, Emil Kowalski's `find-animation-opportunities`, `review-animations`, `improve-animations` and `fix-layout-shift`, and Matt Pocock's `code-review`, `diagnosing-bugs` and `improve-codebase-architecture`. Applied: the writing skills to the docs, `impeccable` and two animation skills to the viewer, `code-review` to `docs/code-review-2026-12-03.md`.                                                                                                             |
| MCP                | `packages/mcp-server`                                               | Seven deterministic tools: `exhume_repo`, `mine_scars`, `check_drift`, `check_swarm`, `verify_transmutation`, `supersede_req`, `generate_receipt`.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Powers             | `power/`                                                            | `/exhume`, `/haunt`, `/transmute`, `/tribunal`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Kiro Crew          | [`necronomicon-crew`](https://github.com/rmonsur/necronomicon-crew) | Separate repository, as the Best Kiro Crew App rules require. Installed and run inside a live Kiro Crew on Dec 5 as "Necronomicon Referee". On this repository it shows 13 bound contracts, 0 quarantined, 0 locked breaches, 0 cross-worker collisions, and four transmutation receipts (ini, jsonselect, ms, optimist), each VERIFIED_EQUIVALENT and VALID ([screenshot](docs/evidence/crew-referee-receipts.png)). On a separate project it shows 7 bound contracts ([screenshot](docs/evidence/crew-referee-live.png)). The collision path is tested against real git worktrees. |

## Try it

```bash
git clone https://github.com/rmonsur/necronomicon && cd necronomicon
npm install && npm run demo          # 16 local checks, no network, about 30 s
```

Check a real project. This clones it, runs its own tests, tries the official fix first, and swaps in a judged drop-in only if the official fix breaks those tests (spec 14). It asks before running the project's install and test scripts:

```bash
npm run build && npm run haunt -- https://github.com/fb55/css-select/tree/v2.1.0 --target nth-check
```

The recorded runs are in `docs/haunt-runs/`: css-select 2.1.0 fails 20 of 155 tests on `nth-check@2.0.1` and passes 155 of 155 on the drop-in. Express 4.19.2 passes 1,286 of 1,286 on `path-to-regexp@0.1.13`, so haunt recommends the official fix.

Run one witness yourself. This needs network access to fetch the pinned upstream repositories:

```bash
npm run build -w @necro/core -w @necro/cli && node scripts/build-dropins.mjs
node tribunal/run.mjs --witness W3 --target path-to-regexp --subject control   # Express 4.19.2 suite on upstream 0.1.13
```

`--subject rewrite` refuses to run unless the active round's pre-registration is committed and its frozen files are unchanged.

To rank resurrection candidates from public advisories, run `node packages/cli/dist/bin.js summon --limit 30`. The [committed slate](tribunal/summon-slate.json) scores 384 packages from 517 advisories.

## Use the Tribunal in your own repo

`tribunal/` is a reusable GitHub Action. Each call runs one witness on one target, with no AI model and no keys. Your repository provides `tribunal/targets.json`, the rewrite under `examples/`, and a committed pre-registration for `subject: rewrite`. Setup, inputs, verdicts and security notes: [docs/github-action.md](docs/github-action.md).

```yaml
steps:
  - uses: actions/checkout@v4
    with:
      fetch-depth: 0
  - id: judge
    uses: rmonsur/necronomicon/tribunal@v1
    with:
      witness: W1
      target: my-package
      subject: rewrite
  - run: echo "W1 says ${{ steps.judge.outputs.observed }}"
```

## Repository

| Path                  | What                                                                                                                |
| :-------------------- | :------------------------------------------------------------------------------------------------------------------ |
| `packages/core`       | `@necro/core`: AST hashing, drift gate, differential runner (W0), firewall, purity, receipts                        |
| `packages/cli`        | `necro init / record / gate / drift / supersede / transmute / receipt / summon / tribunal-gate`                     |
| `packages/mcp-server` | `necronomicon-mcp`: seven deterministic tools                                                                       |
| `tribunal/`           | witness runners W0 to W6, pinned targets, corpora, pre-registrations, matrix builder, notary, reusable `action.yml` |
| `scripts/raise.mjs`   | headless Kiro CLI raise (spec 13)                                                                                   |
| `apps/viewer`         | static Next.js viewer, deployed to GitHub Pages by `.github/workflows/pages.yml`                                    |
| `examples/*`          | legacy oracles (unmodified, licences kept), rewrites, drop-in packages                                              |
| `power/`              | Kiro Power: `/exhume`, `/haunt`, `/transmute`, `/tribunal`                                                          |
| `.kiro/`              | specs, steering, skills, agents, hooks                                                                              |

Honest limits, the open-source disclosure and more on Kiro usage are in [`ABOUT.md`](ABOUT.md).

## Acknowledgements

Everything below is open source, under the license named in its row.

| What                                            | Where we use it                                     | Source                                                                                                                                                                                                                                                                                                                  | License                                                                                                                                                                                                                                    |
| :---------------------------------------------- | :-------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Butcherman font, by Typomondo                   | viewer wordmark, Exhume heading and button          | [Google Fonts](https://fonts.google.com/specimen/Butcherman), npm [`@fontsource/butcherman`](https://fontsource.org/fonts/butcherman); found via [1001fonts.com](https://www.1001fonts.com/)                                                                                                                            | SIL Open Font License 1.1                                                                                                                                                                                                                  |
| Creepster font, by Font Diner                   | Stuck List red and green counts                     | [Google Fonts](https://fonts.google.com/specimen/Creepster), npm [`@fontsource/creepster`](https://fontsource.org/fonts/creepster); found via [codepen.io/creativeocean/pen/RNrpQxB](https://codepen.io/creativeocean/pen/RNrpQxB), listed on [freefrontend.com/css-halloween](https://freefrontend.com/css-halloween/) | SIL Open Font License 1.1                                                                                                                                                                                                                  |
| Cinzel, Inter, JetBrains Mono                   | panel titles, UI text, code                         | npm [`@fontsource/cinzel`](https://fontsource.org/fonts/cinzel), [`@fontsource/inter`](https://fontsource.org/fonts/inter), [`@fontsource/jetbrains-mono`](https://fontsource.org/fonts/jetbrains-mono)                                                                                                                 | SIL Open Font License 1.1                                                                                                                                                                                                                  |
| Icons by Evergrow (with icons), Halloween style | heading icons, the REFUSED skull, the Exhume shovel | [withicons.com](https://withicons.com), npm [`@withicons/react`](https://www.npmjs.com/package/@withicons/react)                                                                                                                                                                                                        | MIT                                                                                                                                                                                                                                        |
| Vendored Kiro skills in `.kiro/skills/`         | design, writing and review passes                   | upstream repositories listed in [`.kiro/skills/VENDORED.md`](.kiro/skills/VENDORED.md)                                                                                                                                                                                                                                  | `impeccable`: Apache-2.0. `unslop`, `technical-writing`, `hallmark`, `improve-animations`, `review-animations`, `fix-layout-shift`, `find-animation-opportunities`, `code-review`, `diagnosing-bugs`, `improve-codebase-architecture`: MIT |

All fonts are self-hosted from npm, so the viewer makes no font requests to other sites. The winged-skull banner art was generated by the author with Google Gemini. No CodePen code was copied; [`apps/viewer/CREDITS.md`](apps/viewer/CREDITS.md) lists what the viewer draws itself and what it imports.
