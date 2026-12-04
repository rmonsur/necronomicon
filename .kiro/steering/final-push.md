---
inclusion: fileMatch
fileMatchPattern: "{README.md,ABOUT.md,docs/devpost.md,docs/stuck-list.md,docs/tribunal-round-5.md,docs/final-push-checklist.md,.kiro/specs/14-haunt-cli/**,.kiro/specs/15-final-push/**,apps/viewer/src/**,packages/cli/src/**}"
---

# Final push rules (Kiroween 2026, Dec 3 to Dec 4)

Plan: `.kiro/specs/15-final-push/`. Status: `docs/final-push-checklist.md`. Facts: `docs/evidence-register.md`. Firewall: `tribunal-firewall.md`.

## Evidence rule

1. Every public number, date, name and link must trace to a row in `docs/evidence-register.md`. No row, no claim. To make a new claim, add the row first (URL, commit, Rekor `logIndex`, or a rerun command).
2. Never use a phrase from the register's cut list (section 5). When you meet one in a file you are editing, remove it and say so in the commit message.
3. Rounds 2 and 4 are repair rounds. Never present "63 of 63" or "49 of 49" as blind. The blind totals are 47 of 49, 61 of 63 and 69 of 70 (177 of 182).
4. State the plain disclosures (register section 6) next to the rows they qualify.
5. Say "an auditable evidence trail", never "CRA compliant". Say "advisory no longer applies: package replaced", never "npm audit cleared".
6. Census rows measured on a laptop are labelled `local` wherever they appear (`docs/stuck-list.md`, the viewer). Headline census totals (`N checked, K broke`, predictions held) go into README, ABOUT, Devpost, the pitch or the video only after the pre-registered CI run has produced them, with its run ID. Until then the pitch cites M1 only.

## Frozen

Never edit: anything on `tribunal-log`, an existing file under `tribunal/rounds/round-N/`, a frozen judge file named in a past round's pre-registration, or a committed rewrite under `examples/*/modern/` or `examples/*/dropin/`. New results come from new pre-registered runs only.

## Swarm lanes

- Work one lane per branch and worktree, with one pull request per lane. Write only inside the lane's scope in spec 15 (design, "Lanes").
- A rewrite and its judges never share a pull request or a commit.
- `protected-paths` rejects bot-authored changes to `tribunal/**` and `.github/**`, and any non-owner change to `.github/workflows/**`. Lanes B and E touch those paths, so their commits carry the repository owner's identity and a human merges.
- Only a human merges. Stop at an open pull request.
- Raise runs follow spec 13: `scripts/raise.mjs`, allow-lists with `exclude`, sandbox on, no `--trust-tools` and no `--trust-all-tools`. Cap: 5 credits per run, 50 credits for the batch.

## Voice

Plain sentences, no AI vocabulary, no em-dash chains. Name the mechanism and the number. Name the three red cells and the repair rounds before a reader finds them. Never "no competition", never "unlike every".

## Done means

`npm run typecheck && npm run lint && npm test` pass, plus Playwright for any viewer change, and every checklist item you touched is updated with the commit or run that proves it.
