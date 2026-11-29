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
