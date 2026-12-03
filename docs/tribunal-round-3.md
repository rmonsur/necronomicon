# Tribunal round 3: blind, written headless by Kiro CLI

Round 3 judged two rewrites that did not exist when their expected verdicts were logged in Rekor. Kiro CLI wrote both rewrites, unattended, in workspaces that could not read the judges.

Run: [47014469602](https://github.com/rmonsur/necronomicon/actions/runs/47014469602). Results: `rounds/round-3/` on the [`tribunal-log`](https://github.com/rmonsur/necronomicon/tree/tribunal-log/rounds/round-3) branch.

## Timeline

| Time (UTC)            | Event                                                                     | Evidence                                                                               |
| :-------------------- | :------------------------------------------------------------------------ | :------------------------------------------------------------------------------------- |
| Dec 2, 18:17:42       | `preregister.json` for round 3 signed and logged. Neither rewrite exists. | Rekor [4219452524](https://search.sigstore.dev/?logIndex=4219452524), commit `59af64a` |
| Dec 2, 18:29 to 18:41 | `necro-adversary` writes the two W0 harnesses (Kiro CLI, headless).       | commit `3e39ddd`, `docs/raise/logs/*-adversary-*`                                      |
| Dec 2, 18:44 to 18:45 | `necro-raiser` writes the two rewrites (Kiro CLI, headless, sandboxed).   | `docs/raise/logs/*-raiser-*`                                                           |
| Dec 3, 01:46:56       | Rewrites committed unedited.                                              | commit `a90fb17`, a descendant of `59af64a`                                            |
| Dec 3, 01:48:09       | First witness starts judging.                                             | cell files under `runs/47014469602/cells/`                                             |
| Dec 3, 01:50:29       | Matrix signed and logged.                                                 | Rekor [4224080607](https://search.sigstore.dev/?logIndex=4224080607)                   |

The rewrites were committed about 7.5 hours after the pre-registration because the runs finished at 18:45 and the commit waited for the boolbase setup fix described below. The order is what matters, and `tribunal/preregister.mjs --check` verified it in the run: `firstRewriteCommit` `a90fb17` descends from `preregisteredIn` `59af64a`. Both values are in `matrix.json` under `preregister.blind.rewrites`.

## Headless runs

All four runs used `kiro-cli 3.8.1` (`kiro-cli --version`, checked before and after the runs), `chat --v3 --no-interactive --trust-workspace`, and no `--trust-tools` or `--trust-all-tools`. `--trust-workspace` only skips the workspace-trust prompt and grants no tool permission; it has since been dropped from `scripts/raise.mjs`. Credits are the figures the CLI reports in its stream-json output (`_meta.kiro.credits`).

| Target            | Agent           | Wall time |   Credits | Exit | W0 in the workspace               |
| :---------------- | :-------------- | --------: | --------: | :--: | :-------------------------------- |
| `word-wrap@1.2.3` | necro-adversary |     528 s |     3.372 |  0   | not run (no shell)                |
| `nth-check@1.0.2` | necro-adversary |     168 s |     3.169 |  0   | not run (no shell)                |
| `word-wrap@1.2.3` | necro-raiser    |      75 s |     1.386 |  0   | VERIFIED_EQUIVALENT, 2,000 trials |
| `nth-check@1.0.2` | necro-raiser    |      74 s |     1.408 |  0   | could not run (see below)         |
| **Total**         |                 | **845 s** | **9.335** |      |                                   |

Per target, a harness plus a rewrite cost 4.758 credits (word-wrap) and 4.577 credits (nth-check). Source: `docs/raise/telemetry.json`.

The raiser's shell allow-list does not cover `cd`, `git` or `find`. Kiro refused 3 such commands in the word-wrap run and 4 in the nth-check run, and the agent used the read tool instead.

## Matrix

| Package                   |    W0 self     |   W1 Author   |      W2 Healer      |        W3 Strangers        | W4 World | W5 Attacker |    W6 Typesmith     | W7 Notary | Verdict              |
| :------------------------ | :------------: | :-----------: | :-----------------: | :------------------------: | :------: | :---------: | :-----------------: | :-------: | :------------------- |
| `word-wrap@1.2.3` (blind) |      PASS      |     PASS      | **RED** (predicted) |     PASS (optionator)      |   N/A    |     N/A     |         N/A         |   PASS    | RED (W2)             |
| `nth-check@1.0.2` (blind) | **RED** (miss) | PASS (1 test) |         N/A         | **RED** (miss, css-select) |   N/A    |    PASS     |         N/A         |   PASS    | RED (W3)             |
| `path-to-regexp@0.1.7`    |      PASS      |     PASS      | **RED** (predicted) |       PASS (Express)       |   PASS   |    PASS     |         N/A         |   PASS    | RED (W2)             |
| `minimist@1.2.5`          |      PASS      |     PASS      |        PASS         |         PASS (rc)          |   N/A    |    PASS     |        PASS         |   PASS    | **VERIFIED**         |
| `ini@1.3.5`               |      PASS      |     PASS      |        PASS         |         PASS (rc)          |   N/A    |    PASS     |        PASS         |   PASS    | **VERIFIED**         |
| `ms@0.7.1`                |      PASS      |     PASS      |         N/A         |        PASS (send)         |   N/A    |    PASS     | **RED** (predicted) |   PASS    | RED (W6)             |
| `JSONSelect@0.4.0`        |      PASS      |      N/A      |         N/A         |            N/A             |   N/A    |     N/A     |         N/A         |   PASS    | no external witness  |
| `node-uuid@1.4.7`         |    REFUSED     |               |                     |                            |          |             |                     |   PASS    | REFUSED (impure)     |
| `semver@5.7.1`            |    REFUSED     |               |                     |                            |          |             |                     |   PASS    | REFUSED (not raised) |

Predictions held: 61 of 63 (W0 to W6 of 9 rows). External cells (W1 to W6 that ran): 21 PASS, 4 RED. Both misses are nth-check.

## What the blind round found

**css-select caught a behaviour no self-check could see.** css-select 2.1.0 calls `nthCheck(rule)` and then compares the returned function by identity with boolbase's shared `falseFunc` and `trueFunc` (`lib/pseudos.js` lines 63 and 64, `lib/compile.js` lines 120 to 187). That identity check is how css-select drops selectors such as `:nth-child(-n-1)` that can never match. The rewrite returns its own local `() => false` and `() => true` instead of boolbase's. They behave the same when called, so W0 sees no difference, but css-select no longer recognises them. 153 of 155 css-select tests pass. The 2 that fail are "unsatisfiable and universally valid selectors in :not" and "... in :has". The raiser's own report said it had replaced boolbase's functions with local ones; it had no way to know that a dependent compares them by identity.

**The adversary's harness had a bug.** W0 for nth-check reported FAILED at trial 0 on the CVE-2021-3803 attack input. The harness's `safety` check times a second call to `impl.modern(input)` without a `try`/`catch`, and that input throws `SyntaxError` on legacy and on the rewrite alike, so the check itself throws. The rewrite parses the 10,003-character attack input in under 1 ms, and W5 measured the advisory's PoC at 2,172 ms on legacy and 2.2 ms on the rewrite. W0 is self-authored and has no veto. This miss is why.

**word-wrap's red cell is the one we predicted.** The only test added by the CVE-2023-26115 fix asserts `wrap("a \n\nb \n \nc\t", {trim: true}) === "a\n\nb\n\nc"`. That expected value depends on 1.2.4's default indent of `''`, which upstream reverted to `'  '` in 1.2.5. The test fails on 1.2.3, on upstream 1.2.5 and on the rewrite. Everything else passes: 12 of 12 author tests, and 147 of 147 optionator tests.

## What the poison control proved

For every package, W3 now checks where the package resolved and runs a poison package (the legacy name and version, throwing on load) before trusting the suite. The poison throws at load time, so it proves each dependent loads the rewrite, not that each test exercises it. All six dependents loaded the rewrite in this run:

| Package        | Dependent                 | Tests green on legacy | Broken by the poison | Green on the rewrite |
| :------------- | :------------------------ | --------------------: | -------------------: | -------------------: |
| path-to-regexp | Express 4.19.2            |                 1,286 |                1,286 |                1,286 |
| ms             | send 0.13.2               |                   126 |                  126 |                  126 |
| minimist       | rc 1.2.8 (3 test scripts) |                     3 |                    2 |                    3 |
| ini            | rc 1.2.8 (3 test scripts) |                     3 |                    3 |                    3 |
| word-wrap      | optionator 0.8.3          |                   147 |                  147 |                  147 |
| nth-check      | css-select 2.1.0          |                   155 |                  155 |                  153 |

Every installed copy of each package resolved to the rewrite's `dropin/` directory.

## Setup gap, disclosed

nth-check's legacy oracle requires `boolbase`, which this repository did not install. Inside its workspace, the raiser could not run W0, said so, and stopped. After the run, `boolbase@1.0.0` was added as a root devDependency (commit `b09c723`). The rewrite was not changed. The rewrites and harnesses in commits `3e39ddd` and `a90fb17` are byte-for-byte what the agents wrote.

## Next

The css-select finding becomes a locked scar: `compile` must return boolbase's `falseFunc` and `trueFunc` for unsatisfiable and universal formulas. A fix to the rewrite and a round 4 would be a repair round, and would be labelled that way.
