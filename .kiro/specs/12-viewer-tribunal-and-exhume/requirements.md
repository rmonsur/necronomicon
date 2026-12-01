# Requirements: Viewer Tribunal, Try Any npm Package, Exploit Replay

| ID | Requirement |
| :-- | :-- |
| R12.1 | WHEN the viewer is built in CI THE SYSTEM SHALL deploy the static export to GitHub Pages under the `/necronomicon` base path. |
| R12.2 | WHEN the Tribunal tab loads THE SYSTEM SHALL render the latest round's matrix: one row per target, one column per witness W0 to W7, each cell labelled PASS, RED, N/A or REFUSED in text and colour. |
| R12.3 | WHEN a cell has a run URL or Rekor index THE SYSTEM SHALL link to the public Actions run and to `search.sigstore.dev` for that index. |
| R12.4 | WHEN more than one round exists THE SYSTEM SHALL show the round history and which cells changed between rounds. |
| R12.5 | WHEN no round has been run THE SYSTEM SHALL show the pre-registered expectations labelled "pre-registered, not yet run", never as results. |
| R12.6 | WHEN a user enters `name@version` in Try Any npm Package THE SYSTEM SHALL fetch only `registry.npmjs.org`, `api.osv.dev` and `cdn.jsdelivr.net`, then show advisories, the main file's symbol map with AST hashes, and the purity verdict, computed in the browser by `@necro/core`. |
| R12.7 | IF any of those requests fails THEN THE SYSTEM SHALL show which one and why, and SHALL NOT show partial results as complete. |
| R12.8 | WHEN the user runs Exploit Replay THE SYSTEM SHALL run the published PoC against legacy and rewrite in a Web Worker and show the measured times and pollution result, with a hard timeout for the legacy run. |
| R12.9 | Outside Try Any npm Package THE SYSTEM SHALL make no network request (existing R7.12 still holds). |
| R12.10 | The site SHALL be usable on a 375 px wide screen. |

Exit gate: `npm run build -w viewer` succeeds with the Pages base path, Playwright passes, and the Pages URL serves the site.
