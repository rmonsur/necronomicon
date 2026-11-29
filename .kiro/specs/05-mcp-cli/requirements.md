# Requirements: MCP Server and CLI (Requirements-First)

| ID | Requirement |
| :-- | :-- |
| R5.1 | WHEN `necro init` runs THE SYSTEM SHALL create `.kiro/necronomicon/map.json` (empty, version 1) and `quarantine.md`, and SHALL NOT overwrite existing files without `--force`. |
| R5.2 | WHEN `necro record [file]` runs without a path argument THE SYSTEM SHALL read stdin JSON and use its saved file path field if present. |
| R5.3 | WHEN `necro record` fails for any reason THE SYSTEM SHALL print a diagnostic to stderr and exit `0`. |
| R5.4 | WHEN `necro gate` runs THE SYSTEM SHALL exit `2` for a locked breach or swarm collision, `1` for unreadable state, otherwise `0`. |
| R5.5 | WHEN `necro drift --summary` runs THE SYSTEM SHALL print one line: `bound=<n> quarantined=<n> locked_breaches=<n> collisions=<n>` and exit `0`. |
| R5.6 | WHEN `necro supersede <id>` runs THE SYSTEM SHALL follow spec 02 R2.10 to R2.12. |
| R5.7 | WHEN `necro transmute <cap>` runs THE SYSTEM SHALL load the capability from `examples/<cap>/capability.ts`-style config, run `verify_transmutation`, print the verdict, and write the counterexample to `counterexample.json` on failure. |
| R5.8 | WHEN `necro receipt <cap>` runs THE SYSTEM SHALL write `CONTRACT_DIFF.md` only from a stored verified result. |
| R5.9 | WHEN the MCP server starts THE SYSTEM SHALL expose exactly seven tools: `exhume_repo`, `mine_scars`, `check_drift`, `supersede_req`, `verify_transmutation`, `generate_receipt`, `check_swarm`. |
| R5.10 | WHEN an MCP tool receives arguments THE SYSTEM SHALL validate them with a zod schema and return a structured error on mismatch. |
| R5.11 | WHEN an MCP tool is called THE SYSTEM SHALL make no network request. |
| R5.12 | WHEN any command receives `--json` THE SYSTEM SHALL print a single JSON document on stdout. |
| R5.13 | WHEN a path argument escapes the project root THE SYSTEM SHALL reject it. |
