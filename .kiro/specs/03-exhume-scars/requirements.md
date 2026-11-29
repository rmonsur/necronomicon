# Requirements: Exhume and Scar Mining (Requirements-First)

| ID | Requirement |
| :-- | :-- |
| R3.1 | WHEN `exhume_repo` is called with a root directory THE SYSTEM SHALL list every `.js/.ts/.jsx/.tsx/.mjs/.cjs` file outside `node_modules`, `dist`, and `.git`, in sorted order. |
| R3.2 | WHEN a file is exhumed THE SYSTEM SHALL record its symbols with hashes (spec 01) and its line count. |
| R3.3 | WHEN git history is available THE SYSTEM SHALL compute co-change clusters: file pairs changed together in at least 3 commits. |
| R3.4 | WHEN exhume completes THE SYSTEM SHALL write `.kiro/specs/<cap>/design.md` as a deterministic summary: files, symbols, public exports, clusters. |
| R3.5 | WHEN exhume completes THE SYSTEM SHALL emit a draft `requirements.md` containing one EARS clause stub per exported symbol, marked `FLEXIBLE`. |
| R3.6 | WHEN `mine_scars` receives commit subjects THE SYSTEM SHALL create a scar for each subject matching `revert`, `CVE-\d{4}-\d{4,}`, `security`, `regression`, or `incident` (case-insensitive). |
| R3.7 | WHEN a scar seed file `scars.seed.json` exists THE SYSTEM SHALL merge it, deduplicating by `id`. |
| R3.8 | WHEN a scar carries a `regressionVector` THE SYSTEM SHALL create or update a `locked: true` requirement referencing it (`scarId`). |
| R3.9 | WHEN `exhume_repo` runs twice on an unchanged tree THE SYSTEM SHALL produce byte-identical output. |
| R3.10 | IF the root is not a directory or is unreadable THEN THE SYSTEM SHALL return a typed error naming the path, and SHALL NOT write files. |
| R3.11 | WHEN scar ids are generated THE SYSTEM SHALL derive them from the CVE id or a SHA-256 prefix of the subject, never from the clock. |
