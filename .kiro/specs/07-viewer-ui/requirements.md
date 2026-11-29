# Requirements: Viewer UI (Requirements-First)

| ID | Requirement |
| :-- | :-- |
| R7.1 | WHEN the viewer builds THE SYSTEM SHALL produce a static export (`output: 'export'`) with zero errors and no server code. |
| R7.2 | WHEN the app loads THE SYSTEM SHALL show Screen 1 (Clean-Room Prover) for the selected target, with a switcher for `node-optimist` and `JSONSelect`. |
| R7.3 | WHEN the user clicks Load Draft 1 THE SYSTEM SHALL load the naive rewrite into the editor. |
| R7.4 | WHEN the user clicks Run Trials with Draft 1 THE SYSTEM SHALL halt at the first failing trial and show the shrunk counterexample, violated scar, and a failed `SigilBadge`. |
| R7.5 | WHEN the user clicks Load Draft 2 and Run Trials THE SYSTEM SHALL show `N / N PROVEN`, mark `legacy/` as DISPOSED, show a proven `SigilBadge`, and render the receipt. |
| R7.6 | WHEN the user clicks an Inject Historical Bug button THE SYSTEM SHALL mutate the editor source with that bug. |
| R7.7 | WHEN the editor text changes THE SYSTEM SHALL invalidate the previous result until trials run again. |
| R7.8 | WHEN the user opens Screen 2 THE SYSTEM SHALL list specs with LOCKED/FLEXIBLE/SUPERSEDED badges and, on click, draw a `SoulThread` to the anchored line with its AST hash. |
| R7.9 | WHEN the user opens Screen 3 and edits a flexible helper THE SYSTEM SHALL show amber quarantine and elapsed ms with exit 0 and a Supersede button. |
| R7.10 | WHEN the user edits a locked scar on Screen 3 THE SYSTEM SHALL show the crimson card `HARD GATE — EXIT 2 BLOCKED`. |
| R7.11 | WHEN trials run THE SYSTEM SHALL execute them in a Web Worker so the UI stays responsive. |
| R7.12 | The viewer SHALL make no network requests at runtime. |
| R7.13 | Every state shown by colour SHALL also carry a text label. |
| R7.14 | WHEN `prefers-reduced-motion` is set THE SYSTEM SHALL disable animations. |
| R7.15 | Playwright SHALL verify R7.4, R7.5, and that live-editing causes a real failure. |
