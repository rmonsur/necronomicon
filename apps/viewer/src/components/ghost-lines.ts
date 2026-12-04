/**
 * The Clerk of the Tribunal speaks one line per context. Each line is quoted from the
 * evidence trail (docs/evidence-register.md, R7, R11, E2, M1 to M3). Do not paraphrase.
 */
export const GHOST_LINES = {
  stuck: "The cure that kills: nth-check's fix breaks 20 of css-select's tests.",
  useOfficial: "This one needs no necromancy. Take the official fix.",
  matrix: "Every card was dealt before the trial. Flip Round 3's missed one first.",
  redCell: "We said this would happen. In writing. With a timestamp.",
  missed: "Our 2,000 trials missed this. A stranger's tests didn't.",
  replay: "Press Fire the PoC. The old code will freeze. That freeze is the vulnerability.",
  nodeUuid: "This one has a pulse: randomness. We only raise the dead.",
  semver: "Not raised: the budget ran out. Left in the ground, for now.",
  registryError: "The spirits of registry.npmjs.org are not answering. Try again.",
} as const;
