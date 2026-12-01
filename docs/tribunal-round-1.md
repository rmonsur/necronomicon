# Tribunal Round 1: what the external witnesses found

Round 1 ran in public GitHub Actions: <https://github.com/rmonsur/necronomicon/actions/runs/46723708133>.
Raw cells, bundles and the matrix are on the append-only `tribunal-log` branch under
`rounds/round-1/runs/46723708133/`. Round 1 is immutable; nothing below edits it.

## Notary (W7)

| What was signed        | SHA-256           | Rekor logIndex | Logged at (UTC)     |
| :--------------------- | :---------------- | -------------: | :------------------ |
| `preregister.json`     | `4e93bb56…84fc10` |     4203912743 | 2026-12-01 19:12:56 |
| `matrix.unsigned.json` | `0e9d4c5e…313500` |     4203917522 | 2026-12-01 19:15:14 |

The pre-registration entry predates the first witness cell (started 19:13:26 UTC). Both entries were
fetched from `rekor.sigstore.dev` and their hashes match the committed files.

**Defect in our notary step:** the Round 1 matrix shows W7 as `PENDING`. cosign 2.x wrote the legacy
bundle shape (`rekorBundle.Payload.logIndex`) and the verdict job only read the newer
`verificationMaterial.tlogEntries` shape, so it recorded `null`. The signatures and log entries exist
(table above). The parser is fixed in `tribunal/lib/rekor.mjs` for Round 2. Round 1's file is left as it was.

## Findings

| Target            | Witness      | Pre-registered | Observed | What happened                                                                                                                                                        |
| :---------------- | :----------- | :------------- | :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| path-to-regexp    | W1 Author    | PASS           | **RED**  | `should do case sensitive matches` fails on the rewrite. W0 (2,000 trials) missed it.                                                                                |
| path-to-regexp    | W2 Healer    | RED            | RED      | The CVE-2026-4867 test passes on the rewrite and fails on legacy. The CVE-2024-52798 test asserts upstream's exact regex string, which the rewrite does not produce. |
| ini               | W1 Author    | PASS           | **RED**  | `test/win32.js` fails on the rewrite: on Windows legacy ini writes `\r\n`; the rewrite always writes `\n`. W0 runs on macOS and could not see it.                    |
| ini               | W2 Healer    | RED            | RED      | The fix test expects `[kid.__proto__.foo]` to keep `kid.foo`; the rewrite drops the whole hazardous section.                                                         |
| minimist, ini, ms | W6 Typesmith | RED            | RED      | The drop-in declarations do not match DefinitelyTyped (11, 1 and 2 type errors).                                                                                     |
| all four          | W3 Strangers | PASS           | PASS     | Express 4.19.2 (1,286 tests), rc 1.2.8 and send 0.13.2 suites stay green with the rewrite swapped in.                                                                |
| path-to-regexp    | W4 World     | PASS           | PASS     | 267 real Express routes from 150 npm packages: 0 divergences, 2 differences inside the pre-registered superseded region.                                             |
| all four          | W5 Attacker  | PASS           | PASS     | Published PoCs exploit legacy (path-to-regexp hung past 10 s, ms 587 ms in the control run, pollution for minimist and ini) and not the rewrite.                     |

Predictions held in 47 of 49 non-W7 cells (counting N/A and REFUSED cells). The two misses are the
W1 findings above: W1 found bugs that our own 2,000-trial W0 harness did not.

## Round 2

Round 2 (<https://github.com/rmonsur/necronomicon/actions/runs/46727270133>) judged the fixed
rewrites with the same witnesses. Pre-registration logged in Rekor at index 4203945940
(19:31:32 UTC, before the first cell started at 19:31:54 UTC); matrix at index 4203948736.
All 49 non-W7 predictions held. External cells: 17 PASS, 2 RED.

| Target         | Round 1          | Round 2      |
| :------------- | :--------------- | :----------- |
| path-to-regexp | RED (W1, W2)     | RED (W2)     |
| minimist       | RED (W6)         | **VERIFIED** |
| ini            | RED (W1, W2, W6) | **VERIFIED** |
| ms             | RED (W6)         | RED (W6)     |

The two red cells left are kept on purpose and explained in `tribunal/rounds/round-2/preregister.json`.

## Stranger-to-Scar

Each W1 finding becomes a locked scar with the failing input, and the fix is judged in Round 2.
No witness, corpus or target pin is changed to make a cell pass.
