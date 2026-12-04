# Tribunal round 5: blind, d3-color, written headless by Kiro CLI

Round 5 judged one rewrite, `d3-color@1.4.1`, that did not exist when its expected verdicts were logged in Rekor. Kiro CLI wrote the harness and the rewrite unattended, in workspaces that could not read the judges. 69 of 70 predictions held. The one miss is real: d3-color's own test suite caught a difference that our 2,000 self-check trials could not see.

Run: [47328703087](https://github.com/rmonsur/necronomicon/actions/runs/47328703087). Pre-registration in Rekor: [4251676236](https://search.sigstore.dev/?logIndex=4251676236) (Dec 4, 11:22:15 UTC, run [47324521194](https://github.com/rmonsur/necronomicon/actions/runs/47324521194)). Matrix in Rekor: [4252107682](https://search.sigstore.dev/?logIndex=4252107682) (11:52:40 UTC). Times are Rekor's integrated times; cosign printed "tlog entry created" in the job logs at 11:22:19 and 11:52:41. Results: `rounds/round-5/` on [`tribunal-log`](https://github.com/rmonsur/necronomicon/tree/tribunal-log/rounds/round-5).

## Why d3-color

The target comes from the Stuck List census, row N2. `d3-color` 1.4.1 has a ReDoS advisory (GHSA-36jr-mh4h-2g58). Its only fixed release, 3.1.0, is ESM only. On Node 22.11.0, the version the census pins, `d3-hcg` v0.0.7 cannot load 3.1.0 at all (`ERR_REQUIRE_ESM`), so all 79 of its assertions fail.

That finding has a caveat, C1 in `docs/evidence-register.md`. From Node 22.12, `require()` can load ES modules by default, and 3.1.0 works. N2 is stuck only on Node 22.11. A Necronomicon rewrite is a CommonJS drop-in, so it does not depend on the Node version. Round 5 asks whether such a drop-in survives the same strangers' tests and the original author's tests.

## Who changed the judges

The judge-only commit and the pre-registration were written by the agent, with the owner's written permission. A `PreToolUse` firewall hook blocks this agent's sessions from writing `tribunal/**` and `.github/**` in the main checkout. These two commits were made outside that hook, in a separate worktree, because the owner allowed it in writing. Both landed before any rewrite existed. The pre-registration records the SHA-256 of every judge file, and Rekor logged the pre-registration itself.

| Change                                                                                                                  | Commit    |
| :---------------------------------------------------------------------------------------------------------------------- | :-------- |
| `tribunal/targets.json` entry for `d3-color@1.4.1` (suite, dependent, PoC, DefinitelyTyped path)                        | `4be447b` |
| W1 creates the entry file's directory, because d3-color's `main` is `dist/d3-color.js`, which the tag does not commit   | `4be447b` |
| W3 runs a dependent's `prepare` commands after install (d3-hcg builds `build/d3-hcg.js` with its own `npm run pretest`) | `4be447b` |
| W6 lets a target set `lib` (d3-color: `es6` and `dom`, as DefinitelyTyped's `types/d3-color/v1/tsconfig.json` does)     | `4be447b` |
| `tribunal/rounds/round-5/preregister.json` and `tribunal/ACTIVE_ROUND`                                                  | `bc0fd06` |

The W1, W3 and W6 changes are no-ops for the nine earlier targets. The controls were measured before the pre-registration, on legacy and on the official fix only. On Node 22.11.0, legacy passed W1 166 of 166 and W3 24 of 24, and the poison broke 24 of 24. 3.1.0 loaded none of W1's 8 files and none of d3-hcg's 24 tests. On Node 22.23.5, 3.1.0 passed W1 166 of 166, W3 24 of 24 and the PoC in 6 ms (`controlsMeasuredBeforeThisFile` in the pre-registration).

## Order of events

All times are UTC on Dec 4.

| Time              | Event                                                                                  | Evidence                                                                              |
| :---------------- | :------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------ |
| 11:08:56          | Unmodified legacy oracle for d3-color 1.4.1 (npm tarball) committed.                   | commit `3643aaf`                                                                      |
| 11:09:04          | Judge-only commit.                                                                     | commit `4be447b`                                                                      |
| 11:18:38          | `preregister.json` for round 5 committed. No rewrite exists.                           | commit `bc0fd06`, merged in PR #24                                                    |
| 11:22:15          | Pre-registration signed and logged.                                                    | Rekor [4251676236](https://search.sigstore.dev/?logIndex=4251676236), run 47324521194 |
| 11:29:12, 229 s   | `necro-adversary` writes the W0 harness (Kiro CLI, headless).                          | commit `3596443` at 11:34:23                                                          |
| 11:34:38, 170 s   | `necro-raiser` writes the rewrite (Kiro CLI, headless, sandboxed).                     | commit `2071a3e` at 11:38:37                                                          |
| 11:41:49 to 11:43 | Lockfile entry and a lint rule for drop-in `.d.ts` files. Neither touches the rewrite. | commits `c2b7ce2`, `fcf3f5b`, merged in PR #25                                        |
| 11:47:02          | Judge request committed.                                                               | commit `6761f9b`, merged in PR #26 at 11:49:47                                        |
| 11:49:52          | Tribunal run queued. Its notary job reuses the round 5 pre-registration entry.         | run 47328703087                                                                       |
| 11:50:05          | First d3-color witness job (W1) starts.                                                | job log                                                                               |
| 11:52:40          | Matrix signed and logged.                                                              | Rekor [4252107682](https://search.sigstore.dev/?logIndex=4252107682)                  |

`tribunal/preregister.mjs --check` verified the order in the run. The rewrite's first commit, `2071a3e`, descends from `bc0fd06`, the commit that added the pre-registration. Both values are in `matrix.json` under `preregister.blind.rewrites`.

## Headless runs

Both runs used `kiro-cli 3.8.2`, `chat --v3 --no-interactive`, and no `--trust-tools` or `--trust-all-tools`. Credits are the figures the CLI reports in its stream-json output. Source: `docs/raise/telemetry.json`.

| Agent           | Wall time |   Credits | Exit | W0 in the workspace                      |
| :-------------- | --------: | --------: | :--: | :--------------------------------------- |
| necro-adversary |     229 s |     4.050 |  0   | not run (no shell)                       |
| necro-raiser    |     170 s |     3.746 |  0   | VERIFIED_EQUIVALENT on the first attempt |
| **Total**       | **399 s** | **7.796** |      |                                          |

Across all eight headless runs (rounds 3, 4 and 5), the total is 18.285 credits.

## Matrix

| Package                  |   W0    |   W1 Author    | W2 Healer | W3 Strangers  |  W4  | W5 Attacker |    W6 Typesmith     |  W7  | Verdict              |
| :----------------------- | :-----: | :------------: | :-------: | :-----------: | :--: | :---------: | :-----------------: | :--: | :------------------- |
| `d3-color@1.4.1` (blind) |  PASS   | **RED** (miss) |    N/A    | PASS (d3-hcg) | N/A  |    PASS     | **RED** (predicted) | PASS | RED (W1, W6)         |
| `word-wrap@1.2.3`        |  PASS   |      PASS      |  **RED**  |     PASS      | N/A  |     N/A     |         N/A         | PASS | RED (W2)             |
| `nth-check@1.0.2`        |  PASS   | PASS (1 test)  |    N/A    |     PASS      | N/A  |    PASS     |         N/A         | PASS | **VERIFIED**         |
| `path-to-regexp@0.1.7`   |  PASS   |      PASS      |  **RED**  |     PASS      | PASS |    PASS     |         N/A         | PASS | RED (W2)             |
| `minimist@1.2.5`         |  PASS   |      PASS      |   PASS    |     PASS      | N/A  |    PASS     |        PASS         | PASS | **VERIFIED**         |
| `ini@1.3.5`              |  PASS   |      PASS      |   PASS    |     PASS      | N/A  |    PASS     |        PASS         | PASS | **VERIFIED**         |
| `ms@0.7.1`               |  PASS   |      PASS      |    N/A    |     PASS      | N/A  |    PASS     |       **RED**       | PASS | RED (W6)             |
| `JSONSelect@0.4.0`       |  PASS   |      N/A       |    N/A    |      N/A      | N/A  |     N/A     |         N/A         | PASS | no external witness  |
| `node-uuid@1.4.7`        | REFUSED |                |           |               |      |             |                     | PASS | REFUSED (impure)     |
| `semver@5.7.1`           | REFUSED |                |           |               |      |             |                     | PASS | REFUSED (not raised) |

Predictions held: 69 of 70 (W0 to W6 of 10 rows, N/A and REFUSED included). External cells: 24 PASS, 5 RED. The nine earlier rows match round 4 cell for cell.

## The d3-color cells

**W0, self-check: PASS (predicted PASS).** 2,000 trials, seed 20261203. W0 is self-authored and has no veto.

**W1, the author's tests: RED (predicted PASS, the miss).** d3-color's suite at v1.4.1 passed 166 of 166 on legacy and 165 of 166 on the rewrite. W1 counts tape tests, one per `# name` header, not assertions. The failing test is `rgb.hex() is an alias for rgb.formatHex()` in `test/rgb-test.js`. It asserts `color.prototype.hex === color.prototype.formatHex` and the same for `rgb.prototype`. Legacy assigns one function to both names (`legacy/src/esm/color.js`, lines 177, 178, 260 and 261). The rewrite defines `hex()` and `formatHex()` as two methods that return the same string (`examples/d3-color-resurrected/modern/src/d3-color.ts`, lines 32 to 38 and 98 to 104). Calling them gives identical output, so W0's input/output trials cannot see the difference. Comparing them by identity can.

**W2, the healer's tests: N/A (predicted N/A).** Fix commit `994d8fd` (PR #100, released in 3.1.0) changed only `src/color.js` and added no test.

**W3, the strangers' tests: PASS (predicted PASS).** `d3-hcg@0.0.7` passed 24 of 24 tests on legacy and 24 of 24 on the rewrite. The poison control broke 24 of 24, and the one installed copy of `d3-color` had the rewrite's tree hash (`b0d93f2f...b07f`). The pre-registration listed what d3-hcg relies on: `instanceof rgb`, `rgb(o)` on its own colors, and `Object.create(color.prototype)`. Its whole suite passes on the rewrite.

**W4, the world: N/A (predicted N/A).** No real-world corpus is committed for d3-color.

**W5, the attacker: PASS (predicted PASS).** The Snyk PoC, cut to its i = 50000 iteration (50,005 characters), took 2,106 ms on legacy and 8.2 ms on the rewrite. The thresholds are 500 ms for "exploited" and 50 ms for "safe".

**W6, the typesmith: RED (predicted RED, for a different reason).** DefinitelyTyped `types/d3-color/v1` at `451dc8fc1938` compiles with 0 errors against its own declarations and with 6 errors against the rewrite's `.d.ts`. We predicted red because we expected the raiser not to know DefinitelyTyped's interface names. It did use them: `RGBColor`, `HSLColor`, `LabColor`, `HCLColor` and `CubehelixColor` are all in its `.d.ts`. The errors come from narrowing. The test file declares a union and checks `color instanceof d3Color.rgb`. DefinitelyTyped declares each factory with a `prototype` of its interface type, so `instanceof` narrows the union. The rewrite declares plain function overloads (`export function rgb(...): RGBColor`), so TypeScript cannot narrow, and the 5 assignments in the `instanceof` chain and the 1 in the `null` branch fail. The cell held, but our stated reason was wrong.

**W7, the notary: PASS.** The pre-registration and the matrix are both in Rekor (indices above).

## Limits

- **W3 counts tests, the census counts assertions.** W3 counted 24 tape tests in d3-hcg. The census row N2 counts the 79 assertions inside them. Both are correct, and they are different units.
- **CI's Node is newer than 22.11.** The Tribunal runs on `setup-node` version 22, which resolved to v22.23.5 in this run. On that version the official fix 3.1.0 loads and passes W1, W3 and W5. The stuck finding holds on Node 22.11 only, so the rewrite matters for projects pinned to that version or older, not for every project on Node 22.
- **W6 is red for a reason we did not predict.** The prediction counts as held because the cell is red, but the cause is `instanceof` narrowing, not missing interface names.
- **One stranger.** W3 runs one dependent project, d3-hcg 0.0.7.

## Next

The W1 finding can become a locked scar: `hex` and `formatHex` must be the same function on `color.prototype` and `rgb.prototype`. A fix to the rewrite would be judged in a repair round and labelled that way. Round 5 stays as it is: blind, 69 of 70, with d3-color RED.
