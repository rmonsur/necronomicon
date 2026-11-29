# Kiro Feature Playbook — Necronomicon v4 (Kiroween 2026)

> **Purpose:** Hand this file directly to your Kiro agent alongside `necronomicon-v4-scope.md`. Kiroween 2026's **Technological Implementation (20%)** criterion evaluates *"how thoroughly and skillfully the project uses Kiro, whether there was a thoughtful strategy to AI development, whether a variety of Kiro tools were used impactfully, and whether there was experimentation."* This playbook maps every Kiro 2026 surface and primitive to concrete build actions inside Necronomicon.

---

## 1. Multi-Surface Kiro Strategy (IDE + CLI v3.0 + Kiro Crew + Kiro Web)

Judges explicitly ask: *"Kiro IDE, CLI, Web, Crew? How did they differ, if you tried multiple?"* Use each surface where it is strongest and log the contrast in `ABOUT.md`:

| Kiro Surface | Role in Building Necronomicon v4 | Key 2026 Feature to Leverage |
| :--- | :--- | :--- |
| **Kiro IDE** | Primary spec authoring, `@necro/core` + `apps/viewer` implementation, and interactive debugging. | **Feature Specs** (Requirements-First & Design-First), **Checkpoints & Rewind** before risky refactors, and **Agent Focus Mode**. |
| **Kiro CLI v3.0** | Headless verification loops, running `necro-adversary` in isolation, and executing the 5-package CLI benchmark. | **Headless mode** + **`/autonomous`** + **`Approve for me`** (auto-approves routine read/test commands), **`/compact`** to prevent context rot, and **`/code`** for code intelligence. |
| **Kiro Crew** | Building & testing the companion `necronomicon-crew` repo (`+$1,000` bonus) and simulating parallel-worker AST collisions. | **Conductor Mode** (parallel background workers sharing a goal ledger) + **App SDK** (custom non-chat Referee UI) + **Kiro Bots** (long-running drift-watcher bot). |
| **Kiro Web** | Optional cloud sandbox verification & cross-repo sync check (`necronomicon` + `necronomicon-crew`). | **Cloud Sessions** (isolated sandbox test of `npm install && npm run demo` on a clean environment) + **Configuration Sync** so steering/agents follow across surfaces. |

---

## 2. Feature-by-Feature Execution Checklist for the Agent

### 2.1 Spec-Driven Development (Use All 3 Modes Intentionally)
Do not use one generic spec style for everything. Match the Kiro Spec mode to the engineering constraint:
* **Design-First Specs (`01-ast-hashing`, `02-drift-engine`):** Use Design-First because `@necro/core` has strict non-functional requirements (`<500ms` `PostFileSave` SLA, pure-JS TypeScript Compiler API with zero WASM, deterministic SHA-256 normalization). Start with `design.md` (Architecture, Data Flow, Interfaces) → then derive `requirements.md` → `tasks.md`.
* **Requirements-First Specs (`05-mcp-cli`, `07-viewer-ui`, `08-crew-referee`):** Use Requirements-First with strict **EARS syntax** (`WHEN <trigger> THE SYSTEM SHALL <behavior>`) for user-facing behavior and Obsidian Grimoire UI flows.
* **Bugfix Spec (`bugfix-01-cve-2020-7598`):** Use Kiro's Bugfix spec flow to document the `node-optimist` prototype pollution scar (`--__proto__.polluted=1`) and verify the clean-room `superseded` fix.

### 2.2 Custom Agents + Airtight Tool/Path Permissions (`necro-adversary`)
* **File:** `.kiro/agents/necro-adversary.json`
* **Skillful Kiro Usage:** Pair `deniedPaths` (`examples/**/modern/src/**`, `modern/src/**`) with **`"excludedTools": ["web"]`** (disabling `web_search` and `web_fetch`) so `necro-adversary` is provably air-gapped from both the modern implementation and external web lookups.
* **Workflow:** Run `necro-adversary` via **Kiro CLI v3.0** to generate `.kiro/necronomicon/conformance/*.differential.ts` strictly from `requirements.md` and `map.json`.

### 2.3 Agent Hooks (`v1` Schema — Fast Soft Drift vs. Hard Gate)
* **File:** `.kiro/hooks/necronomicon.json`
* **4 Distinct Triggers:**
  1. `SessionStart` (agent hook): Forces Kiro to read `.kiro/necronomicon/quarantine.md` before trusting any spec.
  2. `PostFileSave` (command hook, `{{filePath}}`): Runs `npx necro record "{{filePath}}"` in `<500ms`, always exits `0`.
  3. `PreTaskExec` (command hook): Runs `npx necro gate`, exits `2` **only** on a `locked: true` scar breach or active `SwarmCollision`.
  4. `Stop` (command hook): Runs `npx necro drift --summary` at the end of every agent turn.

### 2.4 Steering Docs & Context Hygiene (Zero `inclusion: always`)
* **Rule:** Never create an `inclusion: always` steering file. Use:
  * `inclusion: fileMatch` (`.kiro/steering/kiro-schemas.md` scoped to `{power/**,.kiro/hooks/**,necronomicon-crew/**}`).
  * `inclusion: fileMatch` (`.kiro/steering/obsidian-grimoire.md` scoped to `apps/viewer/**` with the exact CSS tokens and `<SigilBadge />` / `<SoulThread />` component rules).
  * `inclusion: manual` (`.kiro/steering/benchmark-runbook.md` invoked only when running the 5-package CLI benchmark).
* **Context Hygiene:** Use Kiro CLI's `/compact` between phases and `.kiroignore` to exclude `node_modules/`, `.next/`, and build artifacts from agent context.

### 2.5 MCP (`necronomicon-mcp`) — 7 Deterministic Tools
* Wire `necronomicon-mcp` so Kiro calls deterministic TypeScript Compiler API code instead of guessing AST diffs or CVE provenance:
  * `exhume_repo`, `mine_scars`, `check_drift`, `supersede_req`, `verify_transmutation`, `generate_receipt`, `check_swarm`.
* **Judge Signal:** Proves the *"code checker behind the model"* pattern—Kiro never self-certifies a rewrite; `verify_transmutation` runs the deterministic `fast-check` oracle and AST import firewall.

### 2.6 Property-Based Testing (PBT with `fast-check`)
* Enable PBT for **all 8 `@necro/core` invariants** (AST whitespace/comment invariance, hash determinism, quarantine idempotence, scar-lock monotonicity) **and** for the **2,000-trial differential equivalence proofs** on `node-optimist`, `JSONSelect`, and the 5-package benchmark.
* Log the exact **shrunk counterexample** (e.g., Trial `#142`, `{ "argv": ["--__proto__.polluted=1"] }`) caught by PBT that standard unit tests missed.

### 2.7 Kiro Powers (`power/plugin.json` & `power/mcp.json`)
* Package Necronomicon as an installable **Kiro Power** bundling `necronomicon-mcp`, the `necro-adversary` Custom Agent, the `v1` hooks, and the `/exhume`, `/haunt`, and `/transmute` workflows so any Kiro user can adopt it in one step.

### 2.8 Kiro Crew (`necronomicon-crew` — Separate Repo, `+$1,000` Bonus)
* **Conductor Mode Test:** Spin up two parallel background worker sessions in Kiro Crew modifying overlapping symbols in `modern/src/parse.ts` to trigger a real `SwarmCollision` alert.
* **Kiro Crew App SDK:** Build the **Necronomicon Crew Referee** view (Screen 4) wrapping `check_swarm`, `necro gate`, and the latest `CONTRACT_DIFF.md` receipt—no chat window required.
* **Kiro Bot (Optional Polish):** Define a lightweight `necro-sentinel` bot that runs `necro drift --summary` on file/PR events and keeps `quarantine.md` fresh.

---

## 3. Agent Execution Protocol (How to Work Through This Build)

1. **Before Phase 1:** Create `.kiro/steering/kiro-schemas.md`, `.kiro/agents/necro-adversary.json`, and `.kiro/hooks/necronomicon.json`. Verify root `/.kiro/` is **not** in `.gitignore`.
2. **During Each Phase:**
   * Create a **Kiro Checkpoint** before major cross-package edits so you can rewind cleanly if a refactor regresses.
   * Run `/compact` after each phase's exit gate passes (`npm test`, `npm run demo`, `npm run build`).
3. **Clean-Room Verification:** Run `npm install && npm run demo` inside a fresh **Kiro Web cloud sandbox** (or clean temp directory) to prove zero-API-key, 30-second local reproducibility before recording the 2:45 YouTube demo.
4. **Evidence Capture for `ABOUT.md`:** As you build, log one concrete example for each of the 8 Kiroween write-up prompts (IDE vs. CLI v3.0 vs. Crew vs. Web, `necro-adversary` Custom Agent, v1 Hooks, 3 Spec modes, Scoped Steering, 7-tool MCP, PBT counterexamples, and Kiro Power).