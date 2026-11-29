# Necronomicon-Scope-v4: Master Kiro Handoff Specification

---

## 1. The Single Unified Thesis & 25-Second Hook

Necronomicon is one product: a **Clean-Room Compiler & Behavioral Lock for Legacy Code in Kiro**. Every capability (Exhume, Scar Mining, `<500ms` Quarantine, Crew Referee) is a stage in one linear pipeline: **Extract → Lock → Delete & Re-Compile → Guard Forever.**

### 1.1 The 25-Second Hook (68 Words)

> "AI can rewrite a 10-year-old codebase in two minutes—and silently break every security fix inside it. Necronomicon turns Kiro into a clean-room compiler for dead code. Point it at an abandoned 2011 library, extract its specs and CVE scars, **delete 100% of the legacy source code**, and watch Kiro synthesize modern TypeScript—mathematically proven equivalent across 2,000 differential fuzz tests, with sub-second drift locks that keep specs alive afterward."

### 1.2 Category Positioning

* **Primary Category:** **Resurrection** — Revives two iconic pre-2014 abandoned npm libraries (`node-optimist`, deprecated 2014 with real **CVE-2020-7598**, and `JSONSelect`, last updated 2012) by deleting their ES3/ES5 source and compiling verified 2026 strict TypeScript replacements.
* **Stacked Bonus Targets:** Best Kiro Crew App (`+$1,000`), Best Demo (`+$1,000`), Bonus Blog (`2,000 credits`), Social Blitz (`3-mo Kiro Pro+`).

### 1.3 Real-World Supply-Chain Stakes (Impact Anchor)

Thousands of production applications still ship unmaintained 2012–2016 npm packages containing prototype pollution and ReDoS CVEs because engineering teams are terrified to rewrite code whose undocumented edge cases could break production. Just as Kiroween 2025's 1st-place winner elevated a developer SDK through human accessibility impact, Necronomicon turns Kiro into a supply-chain safety engine that makes retiring dead, vulnerable dependencies mathematically safe.

---

## 2. The "Teflon Demo" Architecture (Zero-Brittleness Guarantee)

Every hackathon demo breaks in one of four ways: native/WASM build failures, external API key/rate-limit failures, non-deterministic LLM output during judging, or multi-step install scripts. Necronomicon v4 eliminates all four:

1. **Zero WASM / Zero Native Addons:** Replace `web-tree-sitter` with the pure-JS **TypeScript Compiler API** (`ts.createSourceFile` with `allowJs: true`). The exact same `@necro/core` AST normalizer and SHA-256 symbol hasher runs identically in Node CLI, MCP, and the browser with zero `.wasm` bundling issues.
2. **Zero Runtime LLM Calls / `$0.00` Hosting Cost:** `@necro/core`, `necronomicon-mcp`, and the static Next.js Viewer make zero outbound network calls. The hosted URL stays 100% functional through the **January 29, 2027** judging cutoff.
3. **100% Built with Kiro (Zero External LLMs):** All specs, code, and adversarial `fast-check` harnesses are authored inside Kiro using a native **`necro-adversary` Custom Agent** (`Proposer != Judge` firewall).
4. **One-Command Local Install & Verification:** Any judge cloning the repo runs one command:

```bash
git clone https://github.com/<you>/necronomicon && cd necronomicon
npm install && npm run demo
```

`npm run demo` executes:
* All 8 `@necro/core` `fast-check` property suites
* A `<500ms` `necro record` drift quarantine test
* An `exit 2` `necro gate` locked-scar block
* Live `necro transmute` on `node-optimist` and `JSONSelect` (Draft 1 fail → Draft 2 `2,000/2,000` pass + `CONTRACT_DIFF.md`)

5. **Unfakeable 30-Second Reproducibility Guarantee:** Built from an empty repository during Kiroween 2026. Any judge can re-run the full 2,000-trial differential proof, `<500ms` drift quarantine, and `exit 2` scar lock locally in 30 seconds with zero API keys (`npm install && npm run demo`). Deterministic `fast-check` seeds and SHA-256 `CONTRACT_DIFF.md` hashes guarantee anyone can reproduce the exact Draft-1 Trial `#142` counterexample on their own machine.

---

## 3. Consolidated v4 Scope (40% Cut, Higher Impact)

| Dimension | Locked v4 Decision |
| :--- | :--- |
| **Repositories (2 Total)** | 1. `necronomicon` (primary monorepo: `packages/{core,mcp-server,cli}`, `power/`, `apps/viewer`, `examples/{optimist,jsonselect}-resurrected`, root `/.kiro/`)<br>2. `necronomicon-crew` (separate public repo under the **exact same GitHub account** for Best Kiro Crew App `+$1,000`) |
| **Legacy Targets (2 Interactive Showcases)** | 1. `marshall/node-optimist` (MIT, deprecated 2014) — Proves 2,000-trial benign parity and intentional `superseded` fix for **CVE-2020-7598** (`--__proto__.polluted=1`).<br>2. `lloyd/JSONSelect` (ISC, 2012 ES3) — Proves clean-room deletion + catches `typeof null === "object"` scar at trial `#142`. *(Dropped `flatiron/director`.)* |
| **MCP Tools (7 Core Tools)** | `exhume_repo` (AST + git clusters + `design.md`), `mine_scars` (reverts/CVEs/incidents), `check_drift` (`<500ms` hash diff + `quarantine.md`), `supersede_req` (1-step soft-drift retirement), `verify_transmutation` (clean-room AST firewall + `fast-check` differential oracle), `generate_receipt` (15-line `CONTRACT_DIFF.md`), `check_swarm` (cross-worktree collision check). *(Consolidated from 14.)* |
| **CLI Commands (6 Core)** | `necro init`, `necro record [filePath]`, `necro gate`, `necro supersede <id>`, `necro transmute <cap>`, `necro receipt <cap>` |
| **Kiro Features Used (All 8)** | IDE + CLI + Crew; Custom Agent (`necro-adversary`); v1 Hooks (`SessionStart`, `PostFileSave`, `PreTaskExec`, `Stop`); All 3 Spec Modes (Requirements-First, Design-First, Bugfix); Scoped `fileMatch` & `manual` Steering (zero `inclusion: always`); MCP (`necronomicon-mcp`); PBT (`fast-check`); Kiro Power (`power/plugin.json`) |

---

## 4. Real-World 5-Package Benchmark & Honest Failure Disclosure

While `node-optimist` and `JSONSelect` remain the two interactive browser showcases, `README.md` and `ABOUT.md` publish a measured **5-package real-world CLI benchmark table** that explicitly includes **1 intentionally impure/stateful legacy package** where Necronomicon refuses to certify:

| Package (Pre-2016) | Legacy LOC Deleted | Modern TS LOC | Differential Trials | Scars / CVEs Guarded | p95 `necro record` | Certification Verdict |
| :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| `marshall/node-optimist` (MIT, 2014) | `[Measured]` | `[Measured]` | `2,000 / 2,000` | `CVE-2020-7598` (`__proto__`) | `<500ms` | **VERIFIED EQUIVALENT** |
| `lloyd/JSONSelect` (ISC, 2012) | `[Measured]` | `[Measured]` | `2,000 / 2,000` | `typeof null === "object"`, escaped quotes | `<500ms` | **VERIFIED EQUIVALENT** |
| Pure Legacy Target #3 (e.g., `ms` or `minimist` / querystring-era util) | `[Measured]` | `[Measured]` | `2,000 / 2,000` | Boundary / `NaN` / edge-case scars | `<500ms` | **VERIFIED EQUIVALENT** |
| Pure Legacy Target #4 (e.g., `ini` or semver-era parser) | `[Measured]` | `[Measured]` | `2,000 / 2,000` | Prototype / parser edge scars | `<500ms` | **VERIFIED EQUIVALENT** |
| Impure / Stateful Holdout Target #5 (filesystem/timer/global-state legacy util) | `0` (Retained) | `N/A` | Halted | Non-deterministic I/O / side effects | `<500ms` | **REFUSED (Honest Holdout)** |

> **Honest Failure Boundary:** Non-deterministic I/O, network calls, and global-state side effects cannot be black-box proven via pure differential fuzzing—Necronomicon detects impurity and explicitly refuses to emit a `CONTRACT_DIFF.md` receipt rather than faking a pass.

---

## 5. Machine-Checkable Exit Gates (For Autonomous Kiro Execution)

Every phase in `.kiro/specs/*/tasks.md` ends with a hard verification command Kiro must pass before advancing:

* **Phase 1 (`@necro/core` — Specs 01–04):** `npm test --workspace=@necro/core` passes `8/8` `fast-check` suites (1,000 runs each) in under 3 seconds.
* **Phase 2 (`mcp-server`, `cli`, `power`, `necro-adversary` — Specs 05–06 + `bugfix-01`):** `npm run demo` completes end-to-end: `necro record` runs in under 500ms (`exit 0`), `necro gate` returns `exit 2` on a mutated locked scar, and `necro transmute` rejects Draft 1 (`counterexample.json`) and proves Draft 2 (`2,000/2,000`, `0` legacy imports, `CONTRACT_DIFF.md` signed).
* **Phase 3 (`apps/viewer` + `necronomicon-crew` — Specs 07–08):** `npm run build --workspace=viewer` produces a zero-error static export (`output: 'export'`), and Playwright verifies Draft 1 fails, Draft 2 passes 1,000 trials, and live-editing the code box triggers a real `fast-check` failure.

---

## 6. Kiroween 2026 Official Rules Compliance Lock

* **Pre-Existing OSS Disclosure:** Retain original MIT (`node-optimist`) and ISC (`JSONSelect`) licenses inside `examples/*/legacy/` and explicitly disclose in `ABOUT.md` that `legacy/src/` is unmodified pre-existing open-source code used strictly as the differential oracle benchmark.
* **Visible OSI License & Root `/.kiro/`:** Both repos public on GitHub under the **exact same account** with `LICENSE` (MIT) detected in GitHub's top-right **About** panel; root `/.kiro/` committed and never gitignored.
* **Bonus Requirements:**
  * **Social Blitz:** Post starts literally with `#KiroweenHackathon26` as the very first token (human-written, matching Devpost/GitHub identity).
  * **Bonus Blog:** Published on DEV / AWS Builder Center mentioning **Kiroween Hackathon 2026** during the Submission Period.
  * **Live Hosting:** Static Next.js export remains free and unrestricted through **January 29, 2027 @ 1:00 PM PT**.

---

## 7. Native `necro-adversary` Custom Agent, v1 Hooks & Scoped Steering

### 7.1 Native Kiro Custom Agent (`.kiro/agents/necro-adversary.json`)

```json
{
  "name": "necro-adversary",
  "description": "Independent adversarial red-team agent that authors black-box fast-check differential harnesses strictly from EARS specs and Scar records without reading modern implementation code.",
  "tools": ["read", "write", "shell"],
  "allowedPaths": {
    "read": [
      ".kiro/specs/**/requirements.md",
      ".kiro/necronomicon/map.json",
      "examples/**/legacy/src/**"
    ],
    "write": [
      ".kiro/necronomicon/conformance/**/*.differential.ts"
    ]
  },
  "deniedPaths": [
    "examples/**/modern/src/**",
    "modern/src/**"
  ],
  "prompt": "You are the Necronomicon Adversarial Red-Teamer. Your sole job is to break clean-room TypeScript rewrites by authoring ruthless black-box fast-check arbitraries in .kiro/necronomicon/conformance/<cap>.differential.ts. NEVER read or inspect modern/src/. Read ONLY requirements.md, map.json (scars), and legacy public I/O signatures. Target classic JS/TS edge cases: typeof null === 'object', __proto__/constructor/prototype pollution keys, escaped quotes, unicode surrogate pairs, -0/NaN/Infinity, empty arrays/strings, and deeply nested objects. Every Scar.regressionVector MUST be included as a mandatory deterministic seed."
}
```

### 7.2 Official Kiro v1 Hooks (`.kiro/hooks/necronomicon.json`)

```json
{
  "version": "v1",
  "hooks": [
    {
      "name": "necro-quarantine-context",
      "trigger": "SessionStart",
      "action": {
        "type": "agent",
        "prompt": "Read .kiro/necronomicon/quarantine.md before relying on .kiro/specs/. Any clause marked SUSPECT has drifted from current AST symbol hashes—verify the source symbol directly or run /haunt."
      }
    },
    {
      "name": "necro-record-on-save",
      "trigger": "PostFileSave",
      "matcher": "\\.(ts|tsx|js|jsx|mjs)$",
      "action": {
        "type": "command",
        "command": "npx necro record \"{{filePath}}\""
      }
    },
    {
      "name": "necro-gate-locked-and-swarm",
      "trigger": "PreTaskExec",
      "action": {
        "type": "command",
        "command": "npx necro gate"
      }
    },
    {
      "name": "necro-turn-drift-summary",
      "trigger": "Stop",
      "action": {
        "type": "command",
        "command": "npx necro drift --summary"
      }
    }
  ]
}
```

### 7.3 Scoped Schema Steering (`.kiro/steering/kiro-schemas.md`)

```markdown
---
inclusion: fileMatch
fileMatchPattern: "{power/**,.kiro/hooks/**,necronomicon-crew/**}"
---
# Verified Kiro v1 & Power Schema Constraints
1. Hooks in `.kiro/hooks/*.json` MUST use `"version": "v1"` and `{{filePath}}` for `PostFileSave`. Never use legacy `userTriggered` hooks.
2. `PostFileSave` (`necro record`) MUST always exit `0` and finish in <500ms.
3. `PreTaskExec` (`necro gate`) MUST exit `2` ONLY when a `locked: true` requirement is `suspect`/`orphaned` or a `SwarmCollision` is active.
4. `power/plugin.json` and `power/mcp.json` MUST conform to agent-plugins.org v1.0.0 schemas.
5. Never create `inclusion: always` steering files. Use `inclusion: fileMatch` or `inclusion: manual`.
```

---

## 8. High-Craft UI System, Full Interaction Flow & All 4 Screens

### 8.1 Visual Direction: "Obsidian Grimoire" (Occult Precision Compiler)

Replaces generic dark-mode SaaS cards with a Linear/Vercel-grade forensic compiler infused with subtle alchemical-blueprint craft. Zero cheesy Halloween clipart, pumpkins, or cartoons—every eerie visual element directly encodes deterministic system state.

#### Color & Surface Tokens (Tailwind v4 / CSS Variables)

```css
:root {
  --bg-obsidian: #07080C;         /* Deep pitch-obsidian canvas */
  --bg-slate: #0F1219;            /* Elevated charcoal-slate panels */
  --bg-slate-hover: #151A24;      /* Interactive row/card hover */
  --border-brass: #3B3224;        /* 1px antique-brass hairline borders */
  --border-brass-bright: #6B5B40; /* Active tab / focus hairline */
  --ink-bone: #F1EFEA;            /* Primary pale bone-white text */
  --ink-muted: #94A3B8;           /* Secondary slate metadata */
  --accent-emerald: #10B981;      /* Ectoplasmic Emerald: 2,000/2,000 Proven, Disposed, Receipt */
  --accent-crimson: #E11D48;      /* Surgical Crimson: exit 2 Hard Block, CVE Scar, Failed Trial */
  --accent-amber: #F59E0B;        /* Spectral Amber: <500ms Soft Drift (exit 0), 1-Click Supersede */
}
```

#### Typography Triad

* **Display & Wordmark:** `Cinzel` (or `Cormorant Garamond`, weight `600`, tracking `0.08em`) strictly for the `NECRONOMICON` wordmark and top-level panel engravings.
* **UI Controls & Prose:** `Inter` (clean plain-English tabs, badges, buttons, and descriptions).
* **Forensics & Code:** `JetBrains Mono` (code editors, AST SHA-256 hashes, shrunk counterexamples, hook traces, exit codes).

#### Signature Panel Framing: Brass Hairlines + Geometric Corner Registration Ticks

Every primary workbench pane uses a `1px` `--border-brass` border with `7px` geometric corner registration ticks (`::before` / `::after` or subtle SVG corner brackets) reminiscent of an engraved astrolabe or archival ledger:

```css
.grimoire-panel {
  position: relative;
  background: var(--bg-slate);
  border: 1px solid var(--border-brass);
  border-radius: 2px;
}
.grimoire-panel::before,
.grimoire-panel::after {
  content: "";
  position: absolute;
  width: 7px;
  height: 7px;
  border-color: var(--border-brass-bright);
  pointer-events: none;
}
.grimoire-panel::before {
  top: -1px; left: -1px;
  border-top: 1px solid; border-left: 1px solid;
}
.grimoire-panel::after {
  bottom: -1px; right: -1px;
  border-bottom: 1px solid; border-right: 1px solid;
}
```

#### Three Signature Functional Spooky Components

1. **Cryptographic Wax-Seal Sigil (`<SigilBadge state="failed" | "proven" />`):** Minimalist geometric wireframe polyhedron SVG representing the signed `CONTRACT_DIFF.md` SHA-256 receipt. `failed` state (Draft 1 or tampered receipt): Fractured crimson (`#E11D48`) geometry with subtle fracture lines and `SHA-256 FAIL` tag. `proven` state (Draft 2, `2,000/2,000`): Intact glowing ectoplasmic emerald (`#10B981`) geometry with `2,000 / 2,000 PROVEN` and truncated SHA-256 hash.
2. **The Soul-Thread AST Tether (`<SoulThread fromId toLine />`):** On Screen 2 (Specs & Code Anchors), renders a thin `1.5px` SVG Bezier curve in glowing crimson-and-brass (`#E11D48` → `#6B5B40`) with endpoint nodes physically connecting the selected `LOCKED` EARS spec card in the left pane to the exact highlighted line and inline AST SHA-256 badge in the right code editor.
3. **Spectral Quarantine Treatment (`.quarantined-clause`):** On Screen 3 (Live Drift Gate), soft-drifted clauses (`<500ms`, `exit 0`) render with a frosted-amber surface (`rgba(245, 158, 11, 0.08)`), a `2px` glowing amber left gutter bar, and subtle diagonal scanline texture until cleared via the **1-Click Supersede** CTA. Locked scar breaches switch immediately to a stark crimson fracture card (`rgba(225, 29, 72, 0.12)`, `#E11D48` border) displaying `HARD GATE — EXIT 2 BLOCKED`.

* **Plain-English Navigation:** Top bar with `NECRONOMICON` serif wordmark, Repo Switcher (`node-optimist [CVE-2020-7598]` | `JSONSelect [2012 ES3]`), and 3 crisp tabs: **1. Clean-Room Prover** (default landing), **2. Specs & Code Anchors**, **3. Live Drift Gate**.

---

### 8.2 Full Judge Interaction Flow (60-Second Golden Path)

1. **Land on Screen 1 (Clean-Room Prover):** Judge immediately sees `legacy/src/optimist.js` (`ORACLE ONLY` / `DISPOSED`) vs. live-editable `modern/src/optimist.ts`.
2. **Trigger Failure (5s):** Click **Load Draft 1 (Naive AI Rewrite)** → click **Run 1,000 Differential Trials** → halts in `~120ms` at **Trial `#142`** with crimson Shrunk Counterexample (`--__proto__.polluted=1` or `{ a: null }`).
3. **Trigger Proof (5s):** Click **Load Draft 2 (Scar-Verified)** → click **Run 1,000 Differential Trials** → sweeps to `1,000 / 1,000 PROVEN` in `~350ms` → `legacy/` flips to `DISPOSED` → signed 15-line `CONTRACT_DIFF.md` receipt slides in.
4. **Break It Yourself (10s):** Judge can free-edit `modern/src` or click any of the 3 **"Inject Historical Bug"** buttons (`[ Inject CVE-2020-7598 (__proto__) ]`, `[ Inject typeof null Bug ]`, `[ Inject Escaped-Quote Regression ]`) to mutate `modern/src` live, then click **Run 1,000 Trials** to watch `necro-adversary` catch the bug live in-browser.
5. **Inspect Provenance (15s):** Switch to **Tab 2 (Specs & Code Anchors)** → click a `LOCKED` EARS clause → code pane scrolls to exact function, draws the glowing Soul-Thread tether, highlights the AST SHA-256 hash, and opens the Scar Provenance Card.
6. **Test Two-Tier Drift (15s):** Switch to **Tab 3 (Live Drift Gate)** → edit a `FLEXIBLE` helper → `<500ms` Amber Quarantine (`exit 0`) + **1-Click Supersede**; edit a `LOCKED` scar → Crimson `PreTaskExec` **`exit 2` Hard Block**.

---

### 8.3 All 4 UI Screens

#### Screen 1: Clean-Room Equivalence Prover (Default Hero Landing)
* **Top bar:** Target switcher + 3 tabs.
* **Control strip:** Draft 1 (Naive AI Rewrite) / Draft 2 (Scar-Verified) presets + **"Break the Rewrite: You vs. `necro-adversary`"** strip with 3 one-click "Inject Historical Bug" buttons (`[ Inject CVE-2020-7598 (__proto__) ]`, `[ Inject typeof null Bug ]`, `[ Inject Escaped-Quote Regression ]`) + **Run 1,000 Trials** button.
* **Left pane:** Live-editable `modern/src/parse.ts` code editor.
* **Right pane:** Differential Oracle Output showing Clean-Room Firewall status (`0` legacy imports), Trial status (`FAILED AT TRIAL #142` or `1,000/1,000 PROVEN`), Shrunk Counterexample JSON, Violated Scar badge, Cryptographic Wax-Seal Sigil (`<SigilBadge />`), and signed 15-line `CONTRACT_DIFF.md` receipt.

#### Screen 2: Specs & Code Anchors (Bidirectional Traceability)
* **Left pane:** Exhumed EARS specs (`.kiro/specs/`) with `LOCKED`, `FLEXIBLE`, and `SUPERSEDED` badges and expandable Scar Provenance Cards (`CVE-2020-7598`, regression vectors).
* **Right pane:** Anchored source code connected to left-pane `LOCKED` EARS cards via SVG Soul-Thread AST Tethers (`<SoulThread />`), with inline AST SHA-256 hash badges and AST Symbol Inspector (symbol name, normalized hash, `BOUND`/`DRIFT` status).

#### Screen 3: Live Drift Gate (`<500ms` Two-Tier Simulator)
* **Top strip:** Quick-simulate buttons (Edit Flexible Helper for Soft Drift vs. Edit Locked Scar for Hard Block).
* **Left pane:** Live code editor running `@necro/core` on change to demonstrate whitespace invariance vs. real AST mutation.
* **Right pane:** Hook Execution Trace showing `PostFileSave` (`necro record`, elapsed ms, `exit 0`, `quarantine.md` updated with Spectral Quarantine styling) and `PreTaskExec` (`necro gate`: Amber Soft Drift `exit 0` + **1-Click Supersede** vs. Crimson Hard Gate `exit 2`), plus compact `necronomicon-crew` dock.

#### Screen 4: `necronomicon-crew` Referee Panel (Companion Kiro Crew App — `+$1,000` Bonus)
* **4 live StatCards:** Bound Contracts, Quarantined (`exit 0`), Locked Breaches (`exit 2`), Cross-Worker Collisions.
* **Active Collision Alert card:** Displays conflicting AST symbol hashes across parallel Kiro Crew worktrees (Worker A vs. Worker B) with 1-click **Launch `/haunt` in Kiro Crew Chat** button.
* **Footer:** Latest Transmutation Receipt summary with SHA-256 certificate.

---

## 9. 5-Day Final Sprint Runbook (Sun Nov 29 – Thu Dec 3, 2026)

* **Day 1 (Sun Nov 29):** Finalize v4 edits → Kiro builds `@necro/core` (TypeScript Compiler API, 8 PBT suites) + 7-tool MCP + CLI (`npm test` green in `<3s`).
* **Day 2 (Mon Nov 30):** Kiro builds Power + `necro-adversary` Custom Agent + v1 Hooks → run live `necro transmute` on `node-optimist` & `JSONSelect` (`npm run demo` green end-to-end).
* **Day 3 (Tue Dec 1 — Hard Feature Freeze Night):** Kiro builds static Next.js Viewer (including Screen 1's 3 "Inject Historical Bug" buttons + live editor + Obsidian Grimoire components) + `necronomicon-crew` companion repo under the same GitHub account.
* **Day 4 (Wed Dec 2):** Half-day dedicated to running the 5-package real-world benchmark (including 1 honest impure holdout refusal) and logging exact measured numbers; record 2:45 climax-first narrated YouTube demo.
* **Day 5 (Thu Dec 3 — Internal Submit, 24h Early):** Finalize `README.md`, `ABOUT.md` (with 5-package benchmark + failure table + OSS disclosure), publish Bonus Blog (mentioning Kiroween Hackathon 2026) + human-written `#KiroweenHackathon26` Social Blitz post, incognito-verify all links, submit before **Fri Dec 4 @ 2:00 PM PST**.