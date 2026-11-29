#!/usr/bin/env bash
set -u
N=node
BIN=packages/cli/dist/bin.js
J=examples/jsonselect-resurrected
echo "== 2000 trials"; $N $BIN transmute jsonselect-resurrected
echo "== 20000 trials seed 99"; $N $BIN transmute jsonselect-resurrected --trials 20000 --seed 99
echo "== mutant: nth-child off by one"
sed 's/else n++;/else n += 2;/' $J/modern/src/jsonselect.ts > $J/modern/src/zz-mutant1.ts
$N $BIN transmute jsonselect-resurrected --modern $J/modern/src/zz-mutant1.ts
echo "== mutant: >= to >"
sed 's/num(l) >= num(r)/num(l) > num(r)/' $J/modern/src/jsonselect.ts > $J/modern/src/zz-mutant2.ts
$N $BIN transmute jsonselect-resurrected --modern $J/modern/src/zz-mutant2.ts
echo "== mutant: parseNth odd/even swapped"
sed 's/g\[5\] === "odd" ? 1 : 0/g[5] === "odd" ? 0 : 1/' $J/modern/src/jsonselect.ts > $J/modern/src/zz-mutant3.ts
$N $BIN transmute jsonselect-resurrected --modern $J/modern/src/zz-mutant3.ts
rm -f $J/modern/src/zz-mutant*.ts
echo "== restore"; $N $BIN transmute jsonselect-resurrected
