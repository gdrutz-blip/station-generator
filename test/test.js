// Run: node test/test.js
const R = require('../rotation.js');
let fail = 0;
for (const S of [6, 8]) for (const n of [30, 26, 23]) {
  let worst = 0, worstPairs = 0, ms = 0, twos = [];
  for (let seed = 1; seed <= 10; seed++) {
    const t = Date.now();
    const res = R.generate({ count: n, stations: S, seed });
    ms = Math.max(ms, Date.now() - t);
    const A = res.assign;
    // every student visits every station once
    for (const row of A) if (new Set(row).size !== S) { fail++; console.log('repeat station', n, S, seed); }
    // balanced group sizes each round
    for (let r = 0; r < S; r++) {
      const cnt = Array(S).fill(0); A.forEach(row => cnt[row[r]]++);
      if (Math.max(...cnt) - Math.min(...cnt) > 1) { fail++; console.log('unbalanced', n, S, seed, cnt); }
    }
    const st = res.stats;
    twos.push(st.histogram[2] || 0);
    if (st.maxTogether > worst) { worst = st.maxTogether; worstPairs = st.pairsAtMax; }
    else if (st.maxTogether === worst) worstPairs = Math.max(worstPairs, st.pairsAtMax);
  }
  console.log(`${n} students, ${S} stations: worst max together = ${worst} (up to ${worstPairs} pairs), pairs together twice per run: ${twos.join(',')}, slowest ${ms} ms`);
}
// keep-apart check
const res = R.generate({ count: 26, stations: 6, seed: 7, apart: [[0, 1], [2, 3], [4, 5]] });
console.log('keep apart broken:', res.stats.apartBroken);
if (res.stats.apartBroken) fail++;
// small / odd cases
for (const [n, S, rounds] of [[5, 6, 6], [1, 3, 3], [12, 4, 2], [40, 8, 8]]) {
  const r = R.generate({ count: n, stations: S, rounds, seed: 3 });
  const ok = r.assign.every(row => new Set(row).size === row.length && row.length === Math.min(S, rounds));
  console.log(`n=${n} S=${S} rounds=${rounds}: ${ok ? 'ok' : 'FAIL'} max=${r.stats.maxTogether}`);
  if (!ok) fail++;
}
// balance: 26 students, half tagged each way, 6 stations
{
  const tags = Array.from({ length: 26 }, (_, i) => (i % 2) + 1);
  const r = R.generate({ count: 26, stations: 6, seed: 2, tags });
  const ok = r.assign.every(row => new Set(row).size === 6);
  console.log(`balance 26/6: lone groups ${r.stats.loneGroups}, max together ${r.stats.maxTogether}${ok ? '' : ' FAIL'}`);
  if (!ok || r.stats.loneGroups > 2) fail++;
}
// keep together: pairs and a trio stay in the same group every round, sizes stay even
for (const [n, S, tog] of [[26, 6, [[0, 1]]], [30, 6, [[0, 1], [2, 3, 4]]], [23, 8, [[5, 9]]]]) {
  const r = R.generate({ count: n, stations: S, together: tog, apart: [[6, 7]] });
  const ok = tog.every(g => r.assign[g[0]].every((s, k) => g.every(x => r.assign[x][k] === s)));
  const every = r.assign.every(row => new Set(row).size === r.rounds);
  let sizesOk = true;
  for (let k = 0; k < r.rounds; k++) { const c = new Array(S).fill(0); r.assign.forEach(row => c[row[k]]++); if (Math.max(...c) - Math.min(...c) > 1) sizesOk = false; }
  console.log(`together ${n}/${S}: kept ${ok}, max together ${r.stats.maxTogether}, apart broken ${r.stats.apartBroken}${ok && every && sizesOk ? '' : ' FAIL'}`);
  if (!ok || !every || !sizesOk || r.stats.apartBroken || r.stats.togetherBroken) fail++;
}
// field tables are real fields
for (const q of [2,3,4,5,7,8,9,11]) {
  const F = R._field(q);
  for (let a = 1; a < q; a++) if (!F.mul[a].includes(1)) { fail++; console.log('no inverse', q, a); }
}
console.log(fail ? `FAILURES: ${fail}` : 'All checks passed');
process.exit(fail ? 1 : 0);
