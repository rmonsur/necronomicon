---
inclusion: fileMatch
fileMatchPattern: "apps/viewer/**"
---

# Obsidian Grimoire UI rules

Tokens (CSS variables, defined once in `apps/viewer/src/styles/tokens.css`):
`--bg-obsidian #07080C`, `--bg-slate #0F1219`, `--bg-slate-hover #151A24`, `--border-brass #3B3224`,
`--border-brass-bright #6B5B40`, `--ink-bone #F1EFEA`, `--ink-muted #94A3B8`,
`--accent-emerald #10B981` (proven, disposed, receipt), `--accent-crimson #E11D48` (exit 2, CVE scar, failed trial),
`--accent-amber #F59E0B` (soft drift, exit 0, supersede).

Fonts: Cinzel (wordmark and panel engravings only), Inter (UI), JetBrains Mono (code, hashes, counterexamples, exit codes).

Rules:

- Every primary pane uses `.grimoire-panel`: 1px brass border, 7px corner registration ticks (top-left, bottom-right).
- No Halloween clipart. Every eerie element encodes system state.
- `<SigilBadge state="failed" | "proven" />`: fractured crimson vs intact emerald polyhedron, with truncated SHA-256.
- `<SoulThread fromId toLine />`: 1.5px SVG Bezier crimson to brass joining a LOCKED spec card to its code line.
- `.quarantined-clause`: amber 0.08 surface, 2px amber left gutter, diagonal scanlines. Hard gate card: crimson 0.12 surface, text `HARD GATE — EXIT 2 BLOCKED`.
- Colour is never the only signal: pair with a text label and icon. Respect `prefers-reduced-motion`.
- Static export only (`output: 'export'`), deployed to GitHub Pages under `/necronomicon` (base path from `NEXT_PUBLIC_BASE_PATH`). No server code.
- No network calls, with one exception: `src/exhume/fetch.ts` (Try Any npm Package) may call `registry.npmjs.org`, `api.osv.dev` and `cdn.jsdelivr.net` only.
- Tribunal cells: PASS emerald, RED crimson, N/A muted, REFUSED amber, "pre-registered, not yet run" muted with dashed border. Always show the text label.
