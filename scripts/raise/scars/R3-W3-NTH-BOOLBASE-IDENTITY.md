# Scar R3-W3-NTH-BOOLBASE-IDENTITY

Found by: W3 The Strangers, css-select 2.1.0, Tribunal round 3 (run 47014469602).

## What failed

css-select 2.1.0 calls `nthCheck(rule)` and compares the returned function by identity with boolbase's shared functions:

```js
// css-select lib/pseudos.js lines 60 to 64 (v2.1.0)
var func = getNCheck(rule);
if (func === falseFunc) return func;
if (func === trueFunc) return getChildFunc(next, adapter);
```

`falseFunc` and `trueFunc` are `require("boolbase").falseFunc` and `.trueFunc`. Legacy nth-check 1.0.2 returns exactly those objects from `compile` for formulas that never match (for example `[-1, -1]`, from `:nth-child(-n-1)`) and for formulas that match every element (`[1, 0]` and any `a = 1, b <= 0`). The round 3 rewrite returns its own `() => false` and `() => true`. They behave the same when called, but the identity check fails, so css-select stops recognising unsatisfiable and universal selectors. Two css-select tests fail: "unsatisfiable and universally valid selectors in :not" and "... in :has".

## Locked requirement

WHEN `compile` is given a formula that can never match THE SYSTEM SHALL return `require("boolbase").falseFunc` itself. WHEN it is given a formula that matches every position THE SYSTEM SHALL return `require("boolbase").trueFunc` itself. The rewrite may depend on `boolbase` at runtime, as legacy nth-check 1.0.2 does (`"boolbase": "~1.0.0"`).
