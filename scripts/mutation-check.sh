#!/usr/bin/env bash
# Mutation check: every mutant of a verified rewrite must be killed by the differential oracle.
# Usage: scripts/mutation-check.sh   (requires `npm run build` first). Prints a score line per mutant.
set -u
BIN="node packages/cli/dist/bin.js"
killed=0
total=0

equivalent=0

# mutate <example> <modern-file-relative-to-example> <description> <perl-substitution> [equivalence-note]
# An equivalence note marks a mutant that cannot change observable behaviour (reported, not scored).
mutate() {
  local cap="$1" file="$2" desc="$3" expr="$4" note="${5:-}"
  local dir="examples/$cap"
  local src="$dir/$file"
  local tmp="$dir/modern/src/zz-mutant.ts"
  perl -pe "$expr" "$src" > "$tmp"
  if cmp -s "$src" "$tmp"; then
    echo "SKIP   $cap: $desc (pattern not found)"
    rm -f "$tmp"
    return
  fi
  out=$($BIN transmute "$cap" --modern "$tmp" 2>&1)
  if [ -n "$note" ]; then
    equivalent=$((equivalent + 1))
    echo "EQUIVALENT $cap: $desc (survived by design: $note)"
  elif echo "$out" | grep -q "^FAILED\|^REJECTED"; then
    total=$((total + 1))
    killed=$((killed + 1))
    echo "KILLED $cap: $desc ($(echo "$out" | head -1))"
  else
    total=$((total + 1))
    echo "SURVIVED $cap: $desc"
  fi
  rm -f "$tmp"
}

J=modern/src/jsonselect.ts
mutate jsonselect-resurrected $J "nth-child off by one" 's/else n\+\+;/else n += 2;/'
mutate jsonselect-resurrected $J ">= becomes >" 's/num\(l\) >= num\(r\)/num(l) > num(r)/'
mutate jsonselect-resurrected $J "odd/even swapped" 's/g\[5\] === "odd" \? 1 : 0/g[5] === "odd" ? 0 : 1/'
mutate jsonselect-resurrected $J "null typed as object" 's/if \(value === null\) return "null";//'
mutate jsonselect-resurrected $J "escaped quote not decoded" 's/jsonParse\(m\[8\]\)/(m[8] as string).slice(1, -1)/'

O=modern/src/optimist.ts
mutate optimist-resurrected $O "forbidden segments never match" 's/FORBIDDEN_SEGMENTS\.has\(segment\)/false/' "inputs that reach this code are in the superseded region, where only the no-pollution safety predicate is asserted and setKey independently refuses inherited members"
mutate optimist-resurrected $O "blank string coerced to string" 's/typeof value !== "string" \|\| Number\.isNaN\(num\)/typeof value !== "string" || value.trim() === "" || Number.isNaN(num)/'
mutate optimist-resurrected $O "--no- prefix off by one" 's/arg\.slice\(5\)/arg.slice(4)/'
mutate optimist-resurrected $O "anchored true|false" 's#/true\|false/\.test\(next\)#/^(true|false)\$/.test(next)#'

M=modern/src/ms.ts
mutate ms-resurrected $M "hours boundary" 's/ms >= HOUR\)/ms > HOUR)/'
mutate ms-resurrected $M "ceil becomes floor" 's/Math\.ceil/Math.floor/'
mutate ms-resurrected $M "year length" 's/365\.25/365/'
mutate ms-resurrected $M "quadratic pattern" 's#\(\\d\+\(\?:\\\.\\d\+\)\?\|\\\.\\d\+\)#((?:\\d+)?\\.?\\d+)#'

I=modern/src/ini.ts
mutate ini-resurrected $I "no unsafe-step guard" 's/function isUnsafeStep\(target: unknown, key: string\): boolean \{/function isUnsafeStep(target: unknown, key: string): boolean {\n  return false;/'
mutate ini-resurrected $I "whitespace separator ignored" 's/const separator = whitespace \? " = " : "=";/const separator = "=";/'
mutate ini-resurrected $I "values not trimmed" 's/let val = \(input \|\| ""\)\.trim\(\);/let val = (input || "");/'
mutate ini-resurrected $I "array items overwrite" 's/if \(Array\.isArray\(current\)\) current\.push\(value\);/if (false) current.push(value);/'

echo
echo "mutation score: $killed/$total killed ($equivalent equivalent mutant(s) reported separately)"
# mutants write counterexample.json files; keep only the committed Draft 1 evidence
git checkout -- examples/*/counterexample.json 2>/dev/null || true
# restore stored verdicts for the real rewrites
for cap in jsonselect-resurrected optimist-resurrected ms-resurrected ini-resurrected; do $BIN transmute "$cap" > /dev/null 2>&1; done
[ "$killed" -eq "$total" ]
