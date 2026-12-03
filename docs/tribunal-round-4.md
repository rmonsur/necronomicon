# Tribunal round 4: repair round

Round 4 is a repair round. It fixes what round 3 found, and it is not blind: the nth-check fix conforms to a witness that had already failed it.

Run: [47051958050](https://github.com/rmonsur/necronomicon/actions/runs/47051958050). Pre-registration in Rekor: [4226119886](https://search.sigstore.dev/?logIndex=4226119886) (Dec 3, 06:41:36 UTC). Matrix in Rekor: [4226157913](https://search.sigstore.dev/?logIndex=4226157913) (06:43:39 UTC). Results: `rounds/round-4/` on [`tribunal-log`](https://github.com/rmonsur/necronomicon/tree/tribunal-log/rounds/round-4).

## What changed, and who changed it

| Change                                                                                                                         | Written by                                                        | Commit    |
| :----------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------- | :-------- |
| W3 installs local subjects (rewrite and poison) with `npm pack` and `file:<tgz>`, and checks every installed copy by tree hash | Kiro IDE session (judge-only commit)                              | `45f2c88` |
| Drop-ins declare the legacy package's runtime dependencies (nth-check: `boolbase ~1.0.0`)                                      | Kiro IDE session (judge-only commit)                              | `45f2c88` |
| The nth-check harness times its call inside `try`/`catch` (defect `W0-NTH-SAFETY-THROWS`)                                      | `necro-adversary`, Kiro CLI headless, 15 s, 0.163 credits         | `5792706` |
| `compile` returns boolbase's shared `falseFunc` and `trueFunc` (scar `R3-W3-NTH-BOOLBASE-IDENTITY`)                            | `necro-raiser`, Kiro CLI headless, sandboxed, 55 s, 0.991 credits | `ce484f7` |

The scar and the defect report the agents received are in `scripts/raise/scars/`. Neither rewrite file nor harness file was edited by hand.

### Why W3 had to change

css-select checks `nthCheck(rule) === falseFunc`, where `falseFunc` comes from its own `require("boolbase")`. Rounds 1 to 3 installed the drop-in as a symlinked `file:` directory. Node resolves a symlinked package from its real path, so the drop-in loaded a second copy of boolbase from outside the dependent, and the identity check would fail even for a correct fix. A published package is copied into `node_modules` and npm dedupes its dependencies, so W3 now installs a packed tarball, the same way a publish would.

The change was validated on legacy and control only, before the pre-registration. css-select passed 155/155 on 1.0.2, Express 1,286/1,286, send 126/126, optionator 147/147 and rc 3/3 twice. The poison control broke the same counts as in round 3. One Express test (`mvc PUT /pet/2`) failed once on legacy during validation and passed on rerun, so the pre-registration names it as flaky.

## Matrix

| Package                |   W0    |      W1       |   W2    |  W3  |  W4  |  W5  |   W6    |  W7  | Verdict              |
| :--------------------- | :-----: | :-----------: | :-----: | :--: | :--: | :--: | :-----: | :--: | :------------------- |
| `word-wrap@1.2.3`      |  PASS   |     PASS      | **RED** | PASS | N/A  | N/A  |   N/A   | PASS | RED (W2)             |
| `nth-check@1.0.2`      |  PASS   | PASS (1 test) |   N/A   | PASS | N/A  | PASS |   N/A   | PASS | **VERIFIED**         |
| `path-to-regexp@0.1.7` |  PASS   |     PASS      | **RED** | PASS | PASS | PASS |   N/A   | PASS | RED (W2)             |
| `minimist@1.2.5`       |  PASS   |     PASS      |  PASS   | PASS | N/A  | PASS |  PASS   | PASS | **VERIFIED**         |
| `ini@1.3.5`            |  PASS   |     PASS      |  PASS   | PASS | N/A  | PASS |  PASS   | PASS | **VERIFIED**         |
| `ms@0.7.1`             |  PASS   |     PASS      |   N/A   | PASS | N/A  | PASS | **RED** | PASS | RED (W6)             |
| `JSONSelect@0.4.0`     |  PASS   |      N/A      |   N/A   | N/A  | N/A  | N/A  |   N/A   | PASS | no external witness  |
| `node-uuid@1.4.7`      | REFUSED |               |         |      |      |      |         | PASS | REFUSED (impure)     |
| `semver@5.7.1`         | REFUSED |               |         |      |      |      |         | PASS | REFUSED (not raised) |

Predictions held: 63 of 63. External cells: 22 PASS, 3 RED. All three red cells were predicted, and the README explains each one.

| Package        | Dependent                 | Green on legacy | Broken by the poison |     Green on the rewrite |
| :------------- | :------------------------ | --------------: | -------------------: | -----------------------: |
| nth-check      | css-select 2.1.0          |             155 |                  155 | **155** (153 in round 3) |
| path-to-regexp | Express 4.19.2            |           1,286 |                1,286 |                    1,286 |
| ms             | send 0.13.2               |             126 |                  126 |                      126 |
| word-wrap      | optionator 0.8.3          |             147 |                  147 |                      147 |
| minimist       | rc 1.2.8 (3 test scripts) |               3 |                    2 |                        3 |
| ini            | rc 1.2.8 (3 test scripts) |               3 |                    3 |                        3 |

W5 ran the advisory's nth-check PoC in 2,054 ms on legacy and 1.8 ms on the rewrite.

## How to read this round

Round 3 is the evidence that the method finds things. Round 4 is the evidence that the loop closes: a stranger's test suite found a bug, the bug became a locked scar, Kiro CLI fixed it unattended for 1.154 credits, and the same stranger's suite now passes. Because the fix was written knowing the witness, the 63 of 63 says the repair worked. It is not a second blind result.
