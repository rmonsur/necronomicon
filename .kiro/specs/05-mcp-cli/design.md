# Design: MCP Server and CLI

- `packages/cli`: `commander`-free argv switch (small surface), one file per command under `src/commands/`, shared `context.ts` resolving project root and I/O. `bin` name `necro`.
- `packages/mcp-server`: `@modelcontextprotocol/sdk` stdio server. One file per tool under `src/tools/`; each exports `{ name, description, schema, handler }`. Handlers call `@necro/core` and return JSON text content.
- Both packages are adapters; no business logic beyond argument parsing and formatting.
- Path safety: `resolveInside(root, p)` rejects paths outside root (R5.13).
- Capability loading for `transmute`: `capability.config.json` pointing at `legacy/` adapter, `modern/` source, and a harness module under `.kiro/necronomicon/conformance/`. Loaded with dynamic `import()` in the CLI only (documented exception to the no-dynamic-import rule).
