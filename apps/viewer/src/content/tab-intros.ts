/** Plain-language intros shown above each tab's original text. Every claim maps to docs/evidence-register.md. */
export type TabKey = "exhume" | "stuck" | "tribunal" | "replay" | "prover" | "specs" | "drift";
export type TabIntro = {
  /** Short headline, 3 to 8 words, the "why it's cool" hook. */
  headline: string;
  /** The intro paragraph: Exhume 3 to 5 sentences; every other tab 4 to 5 sentences. */
  body: string;
};

export const TAB_INTROS: Readonly<Record<TabKey, TabIntro>> = {
  exhume: {
    headline: "See any npm package the way Necronomicon does",
    body:
      "An npm package is a bundle of JavaScript that other projects download and build on, and some old ones still carry known security holes. " +
      "Type the name and version of a package you use, and this page fetches its main file and its published security advisories from public sites, then studies the code inside your browser. " +
      "It gives every function a fingerprint, a SHA-256 hash of the code's structure that ignores spacing, and checks whether the code touches randomness, the clock, or its environment. " +
      "That is the same first look Necronomicon takes before it raises a package from the dead, and it is how node-uuid was turned away for using randomness. " +
      "Nothing needs a login and no server of ours sits in between, so try minimist@1.2.5 and watch its known hole, CVE-2021-44906, appear on your own screen.",
  },
  stuck: {
    headline: "When the security fix breaks your code",
    body:
      "Sometimes the official security fix for a package breaks the projects that depend on it, so those projects stay on the old, vulnerable version. " +
      "Our census checked this in public for 10 package pairs by running a real dependent project's own tests, the checks its authors wrote, against the old version and then against the fix. " +
      "The fix passed in 6 pairs, so those maintainers can upgrade, and it broke the tests in 4, one of them only on Node 22.11. " +
      "The rows below are the pairs where Necronomicon's rewrite also faced the same tests, and the worst case is nth-check, whose fix breaks 20 of css-select's 155 tests while the rewrite passes all 155. " +
      "Every guess for the 7 new pairs was sealed in a public log before CI run 47264220051 started, and all 7 held.",
  },
  tribunal: {
    headline: "Predictions sealed before the trial begins",
    body:
      "The Tribunal is the trial each Necronomicon rewrite must pass, so you can check the evidence instead of taking our word for it. " +
      "Outside judges grade every rewrite, among them the original author's tests, a real project that uses the package, and the attacker's own exploit code. " +
      "Before each round, the team writes down which checks will pass and which will fail, then stamps that list in a public log so nobody can change it after the results come in. " +
      "In the three blind rounds, 1, 3 and 5, the predictions were locked before the judges saw the rewrites, and 177 of 182 held (47 of 49, 61 of 63, then 69 of 70). " +
      "Rounds 2 and 4 were repair rounds, run after fixing what the blind rounds caught, and the misses stay on the board next to them.",
  },
  replay: {
    headline: "Fire a real attack at old and new code",
    body:
      "A security hole is easiest to believe when you watch it happen. " +
      "Exploit Replay takes the attack code that was published for each hole and runs it in your browser, first on the old package and then on Necronomicon's rewrite. " +
      "On nth-check, a crafted input makes the old code freeze while the rewrite answers right away. " +
      "In the Tribunal's round 4 run, that input took 2,054 ms on the old version and 1.8 ms on the rewrite, and your browser's times will differ. " +
      "Anyone, coder or not, can see for themselves whether a fix stops the real attack.",
  },
  prover: {
    headline: "Try to break the rewrite yourself",
    body:
      "The Clean-Room Prover lets you play the attacker against two of Necronomicon's rewrites, node-optimist and JSONSelect. " +
      "It feeds the same random inputs to the original code and to the rewrite, compares every answer, and refuses any rewrite that just imports the original. " +
      "Load the naive first draft, or inject a bug from the package's history, and it shows you the smallest input where the two disagree. " +
      "That gives a developer a quick way to see how an AI rewrite that looks right can still be wrong. " +
      "It is only the first check, since our own 2,000 random trials once missed a bug that css-select's tests caught.",
  },
  specs: {
    headline: "Every rule is tied to its code",
    body:
      "Before rewriting a package, Necronomicon writes down how the old code behaves as short rules in a fixed sentence pattern called EARS. " +
      "This tab pins each rule to the exact functions that carry it out, using a fingerprint, a hash of each function's structure. " +
      "Rules marked LOCKED come from a scar, a real bug or security hole from the package's past, so they cannot change without someone noticing. " +
      "Click a rule to jump to its code and see whether the fingerprint still matches (BOUND) or has changed (DRIFT). " +
      "Reviewers can use it to find which lines of code keep which promise.",
  },
  drift: {
    headline: "Touch a locked rule and the gate shuts",
    body:
      "The Live Drift Gate shows what happens when someone edits a rewrite after it has been checked. " +
      "As you type, it fingerprints each function again and compares it with the rules on the Specs tab, the same check Kiro's hooks run when a file is saved. " +
      "Changing a flexible helper puts its rule aside for review with a warning, while changing code that guards a locked scar blocks Kiro's next task with exit code 2. " +
      "A whitespace-only edit changes nothing, because the fingerprint ignores spacing. " +
      "Anyone editing the code, human or AI, sees what they touched before an old security bug can creep back in.",
  },
};
