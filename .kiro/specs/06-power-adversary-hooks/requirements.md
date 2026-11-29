# Requirements: Kiro Power, Adversary Agent, Hooks

| ID | Requirement |
| :-- | :-- |
| R6.1 | WHEN the power is installed THE SYSTEM SHALL register `necronomicon-mcp` through `power/mcp.json`. |
| R6.2 | `power/plugin.json` SHALL bundle the MCP server, the `necro-adversary` agent, the four hooks, and the `/exhume`, `/haunt`, `/transmute` workflows. |
| R6.3 | WHEN `necro-adversary` runs THE SYSTEM SHALL deny reads of `examples/**/modern/src/**` and `modern/src/**` and exclude web tools. |
| R6.4 | WHEN `necro-adversary` writes THE SYSTEM SHALL allow only `.kiro/necronomicon/conformance/**/*.differential.ts`. |
| R6.5 | Every harness SHALL include each scar `regressionVector` as a mandatory seed. |
| R6.6 | The hooks SHALL use schema `v1`; `PostFileSave` SHALL always exit `0`; `PreTaskExec` SHALL exit `2` only per spec 02. |
| R6.7 | A test SHALL parse every JSON file under `power/` and `.kiro/hooks/` and `.kiro/agents/` and assert required fields. |
| R6.8 | No steering file SHALL set `inclusion: always` (checked by test). |
