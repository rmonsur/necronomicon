# Harness defect W0-NTH-SAFETY-THROWS

Found by: running W0 (`node packages/cli/dist/bin.js transmute nth-check-resurrected`) after round 3.

W0 reported `FAILED` at trial 0. The counterexample was the GHSA-rp65-9cf3-cjxr attack vector (`"2n" + " ".repeat(10000) + "!"`, kind `check`), with reason `safety`.

The cause is in the harness, not in the implementation under test. In `buildCapability(...).safety`, the timing check calls `impl.modern(input)` directly:

```ts
const started = performance.now();
impl.modern(input);
if (performance.now() - started > 250) return false;
```

For an invalid formula, nth-check throws `SyntaxError`. Legacy 1.0.2 throws it too, after a long backtrack. The direct call is not inside a `try`/`catch`, so the safety predicate itself throws, and the runner counts that as a safety failure. The observed value passed into `safety` already records `{ error: "SyntaxError" }`, which is the expected result for that input.

Repair the harness so that `safety` cannot throw: time the call inside a `try`/`catch` and treat a thrown error as an ordinary outcome. Keep every other property of the harness unchanged.
