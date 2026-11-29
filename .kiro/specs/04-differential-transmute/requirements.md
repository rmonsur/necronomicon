# Requirements: Differential Oracle, Clean-Room Firewall, Receipt, Purity

| ID | Requirement |
| :-- | :-- |
| R4.1 | WHEN `verify_transmutation` runs THE SYSTEM SHALL first run the clean-room firewall on the modern source and abort if any legacy import is found. |
| R4.2 | The firewall SHALL detect `import ... from`, `import()`, `require()`, and `export ... from` whose specifier path contains a `legacy` path segment, and SHALL return the count. |
| R4.3 | WHEN the firewall count is greater than zero THE SYSTEM SHALL return verdict `REJECTED_FIREWALL` and SHALL NOT run trials. |
| R4.4 | WHEN trials run THE SYSTEM SHALL call legacy and modern with the same generated input and compare outputs with the capability's `equal` function. |
| R4.5 | WHEN a trial fails THE SYSTEM SHALL stop, shrink the input, and report `failedAtTrial`, `seed`, and the shrunk `counterexample`. |
| R4.6 | WHEN a capability declares a `regressionVectors` list THE SYSTEM SHALL run every vector before random trials and report failures as `failedAtTrial: 0` with the violated scar id. |
| R4.7 | WHEN a scar is `superseded` for a vector THE SYSTEM SHALL check the capability's `safety` predicate on the modern output instead of equality with legacy. |
| R4.8 | WHEN the same seed and trial count are used THE SYSTEM SHALL reproduce identical results, including the failing trial number. |
| R4.9 | WHEN all trials pass THE SYSTEM SHALL return `VERIFIED_EQUIVALENT` with `trials`, `seed`, legacy hash, modern hash. |
| R4.10 | WHEN `generate_receipt` runs on a verified result THE SYSTEM SHALL write a `CONTRACT_DIFF.md` of exactly 15 lines whose last line is `sha256: <hash of lines 1-14>`. |
| R4.11 | WHEN a receipt is verified THE SYSTEM SHALL recompute the hash and report `TAMPERED` if it differs. |
| R4.12 | WHEN `generate_receipt` receives a non-verified result THE SYSTEM SHALL refuse and write nothing. |
| R4.13 | WHEN `detectImpurity` scans legacy source THE SYSTEM SHALL list uses of `fs`, `net`, `http(s)`, `child_process`, `Date.now`, `new Date()`, `Math.random`, `setTimeout`, `setInterval`, `process.env`, `process.argv`, and writes to module-level state. |
| R4.14 | IF impurity is found and no explicit adapter isolates it THEN `necro transmute` SHALL return `REFUSED`, name the findings, and SHALL NOT emit a receipt. |
| R4.15 | WHEN `necro transmute` completes with `VERIFIED_EQUIVALENT` THE SYSTEM SHALL report legacy LOC and modern LOC. |

## Notes

The fast-check runner supplies `seed` and `numRuns`. The "trial number" is the 1-based index of the failing run as reported by fast-check (`numRuns` when it stops). Numbers in docs are always taken from a real run.
