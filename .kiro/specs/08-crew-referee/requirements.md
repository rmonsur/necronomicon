# Requirements: Crew Referee (separate repo `necronomicon-crew`)

| ID | Requirement |
| :-- | :-- |
| R8.1 | WHEN the Referee view loads THE SYSTEM SHALL show four StatCards: Bound Contracts, Quarantined, Locked Breaches, Cross-Worker Collisions. |
| R8.2 | WHEN `check_swarm` reports a collision THE SYSTEM SHALL show the Active Collision card with both workers' symbol hashes. |
| R8.3 | WHEN the user clicks Launch /haunt THE SYSTEM SHALL start the `/haunt` workflow in Kiro Crew chat. |
| R8.4 | The footer SHALL show the latest `CONTRACT_DIFF.md` summary and whether its SHA-256 verifies. |
| R8.5 | The app SHALL need no chat window to display state. |
| R8.6 | The repo SHALL have an OSI licence, a root `/.kiro/`, and live under the same GitHub account as `necronomicon`. |
| R8.7 | A script SHALL create two git worktrees editing the same symbol and assert a `SwarmCollision`. |
