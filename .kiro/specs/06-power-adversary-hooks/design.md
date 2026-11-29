# Design: Power, Adversary, Hooks

- `power/` holds `plugin.json`, `mcp.json`, `workflows/{exhume,haunt,transmute}.md`, and `README.md`.
- Workflows are plain markdown prompts that call the MCP tools in a fixed order (exhume: `exhume_repo` then `mine_scars`; haunt: `check_drift` then `supersede_req` if the user agrees; transmute: adversary writes harness, `verify_transmutation`, `generate_receipt`).
- Config conformance is enforced by `packages/core/test/kiro-config.test.ts` reading the repo files (R6.7, R6.8).
- Honesty note recorded in `ABOUT.md`: the adversary's path denial is Kiro-enforced configuration. In this repo the harnesses were authored by the same operator, and the repo documents which were agent-authored.
