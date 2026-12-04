---
inclusion: fileMatch
fileMatchPattern: "{power/**,.kiro/hooks/**,necronomicon-crew/**}"
---

# Verified Kiro v1 & Power Schema Constraints

1. Hooks in `.kiro/hooks/*.json` MUST use `"version": "v1"`. Command hooks receive session JSON on stdin; `necro record` accepts an explicit path argument or reads the saved file path from that stdin JSON. Never use legacy `userTriggered` hooks.
2. `PostFileSave` (`necro record`) MUST always exit `0` and finish in <500ms.
3. `PreTaskExec` (`necro gate`) MUST exit `2` ONLY when a `locked: true` requirement is `suspect`/`orphaned` or a `SwarmCollision` is active.
4. `power/plugin.json` and `power/mcp.json` MUST conform to the agent-plugins.org v1.0.0 schemas. The `plugin.json` schema is closed: only `$schema`, `name`, `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords` and `extensions` are allowed. Hooks and agents cannot be declared there. Bundle them as skill references (`power/skills/transmute/references/`) and document the copy step.
5. Never create `inclusion: always` steering files. Use `inclusion: fileMatch`, `inclusion: auto`, or `inclusion: manual`.
6. **PreToolUse is verified (E1, Dec 2026).** Sources: https://kiro.dev/docs/hooks/types/ (Pre Tool Use: IDE, CLI and Web), https://kiro.dev/docs/hooks/ (v1 schema), https://kiro.dev/docs/hooks/actions/ (exit codes). The `kiro-cli` 3.8.1 binary also contains the `preToolUse` hook event. I ran no live probe, so the stdin shape below comes from the docs.
   - Trigger name in `.kiro/hooks/*.json`: `"PreToolUse"` (PascalCase). `matcher` is a tool selector: a tool ID, a category (`read`, `write`, `shell`, `web`, `spec`), `@mcp`, `@<server>`, a wildcard, or a regex against the tool ID. Empty matches every tool.
   - stdin JSON: `{ "hook_event_name": "PreToolUse", "cwd", "session_id", "tool_name", "tool_input": { ... } }`. There is no single path field. `tool_input` carries the tool's own arguments (the documented example for `read_file` is `tool_input.path`). Write-tool argument names are not documented, so `.kiro/hooks/scripts/necro-firewall.mjs` scans every string in `tool_input` except content keys.
   - Exit codes: 0 allows and adds stdout to the agent context. Any other code blocks the tool call and sends stderr to the agent. The firewall uses exit `2`.
   - Not verified: a live blocked write inside a Kiro session. `.kiro/agents/*.json` `permissions.rules` (`fs_write` allow with `exclude`) is a separate, already used mechanism.
