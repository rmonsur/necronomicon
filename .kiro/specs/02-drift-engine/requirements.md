# Requirements: Drift Engine and Two-Tier Gate

| ID | Requirement |
| :-- | :-- |
| R2.1 | WHEN `necro record <file>` runs THE SYSTEM SHALL re-hash that file, update the status of every anchor in it, rewrite `map.json` and `quarantine.md`, and exit `0`. |
| R2.2 | WHEN `necro record` runs THE SYSTEM SHALL finish within 500 ms for files up to 2,000 lines and SHALL report `elapsedMs`. |
| R2.3 | WHEN an anchor's current symbol hash differs from its bound hash THE SYSTEM SHALL mark the requirement `suspect`. |
| R2.4 | WHEN an anchor's symbol no longer exists THE SYSTEM SHALL mark the requirement `orphaned`. |
| R2.5 | WHEN a suspect requirement's anchors match their bound hashes again THE SYSTEM SHALL mark it `bound`. |
| R2.6 | WHEN `applySymbols` is applied twice with identical input THE SYSTEM SHALL produce an identical map and identical `quarantine.md`. |
| R2.7 | WHEN `necro gate` runs and a `locked: true` requirement is `suspect` or `orphaned` THE SYSTEM SHALL exit `2` and name the requirement, symbol, and scar. |
| R2.8 | WHEN `necro gate` runs and only unlocked requirements are suspect THE SYSTEM SHALL exit `0` and print the quarantined clauses. |
| R2.9 | WHEN `necro gate` runs and `swarm.json` contains an active collision THE SYSTEM SHALL exit `2`. |
| R2.10 | WHEN `necro supersede <id>` runs on an unlocked requirement THE SYSTEM SHALL mark it `superseded`, append a history entry, and exit `0`. |
| R2.11 | IF `necro supersede <id>` targets a locked requirement without `--allow-locked` THEN THE SYSTEM SHALL refuse and exit `1`. |
| R2.12 | WHEN `--replacement <text>` is supplied to supersede THE SYSTEM SHALL create a new requirement bound to the current anchor hashes. |
| R2.13 | WHEN any operation runs THE SYSTEM SHALL NOT change `locked` from `true` to `false`. |
| R2.14 | WHEN `check_swarm` finds two or more worktrees whose symbol hashes differ from the bound hash and from each other THE SYSTEM SHALL record a `SwarmCollision`. |
| R2.15 | WHEN `map.json` is written THE SYSTEM SHALL sort keys and requirements by id so diffs are stable. |
| R2.16 | IF `map.json` is missing or invalid THEN `necro record` SHALL exit `0` with a diagnostic on stderr and `necro gate` SHALL exit `1`. |

## Properties

I1 quarantine idempotence (R2.6), I2 scar-lock monotonicity (R2.13), I3 gate soundness (R2.7 to R2.9).
