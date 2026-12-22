// TESTER: cost per sim step with N units a side, and heap growth in a long match. node --expose-gc tools/simtest.mjs --script tools/qa_perf.mjs
const {make, A} = T, STEP = T.S.STEP;
for (const n of [50, 100, 150]) {
  const s = make('greenvale', 3, {mode: 'annihilation'}); s.checkWin = () => {}; const K = ['light_tank', 'assault_bot', 'main_tank', 'rocket_bot', 'fighter', 'artillery_vehicle', 'light_gunship'];
  for (const t of [0, 1]) for (let i = 0; i < n; i++) { const c = s.w.starts[t], u = s.spawn(t, K[i % K.length], c.x * .45 + (i % 12 - 6) * 12, c.z * .45 + ((i / 12 | 0) - 6) * 12, 1); s.order([u.id], {type: 'fight', x: -c.x * .5, z: -c.z * .5}); }
  const ts = []; for (let i = 0; i < 1200; i++) { const a = performance.now(); s.step(STEP); ts.push(performance.now() - a); s.events = []; } const first = ts.slice(0, 200).sort((a, b) => a - b); ts.sort((a, b) => a - b);
  console.log(`${n * 2} units: median ${ts[600].toFixed(1)} ms, p95 ${ts[1140].toFixed(1)}, p99 ${ts[1188].toFixed(1)}, max ${ts.at(-1).toFixed(0)}; first 10 s median ${first[100].toFixed(1)} (budget 50 ms at x1, 12.5 at x4); left ${s.list.length}`);
}
{ const s = make('greenvale', 5, {mode: 'annihilation'}); s.checkWin = () => {}; const ai = [new A.AI(s, 0, 'normal'), new A.AI(s, 1, 'normal')], H = [];
  for (let m = 1; m <= 60; m++) { for (let i = 0; i < 1200; i++) { ai.forEach(a => a.update(STEP)); s.step(STEP); s.events = []; } if (m % 10 === 0) { globalThis.gc?.(); H.push(`${m}m ${(process.memoryUsage().heapUsed / 1048576).toFixed(0)}MB ents ${s.list.length} feat ${s.features.size} pend ${s.pending.length} pathQ ${s.pathQ.length}`); } } console.log('60 min match: ' + H.join(' | ')); }
