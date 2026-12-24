// The unit limit of a match (Sim option unitCap): clamped, honoured for both sides, factories wait and go on after losses, the AI lives with a low one.
// Run: node tools/simtest.mjs --script tools/qa_cap.mjs [--ai 12 (minutes of AI matches, 0 = none)] [--onlyai] [--caps 100,1000] [--bonus 1.7] [--perf]
const {make, S, A} = T, STEP = S.STEP, arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }; let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); }, open = cap => { const s = make('greenvale', 7, {mode: 'annihilation', unitCap: cap}); s.checkWin = () => {}; return s; };
const run = (s, sec, each) => { for (let i = 0, n = Math.round(sec / STEP); i < n; i++) { s.step(STEP); for (const e of s.events) if (e.k === 'msg') (s.log ||= []).push(e); s.events = []; each?.(); } }, count = (s, t) => s.list.filter(e => e.alive && e.team === t && e.def.kind === 'unit').length;
for (const [v, w] of [[undefined, S.UNIT_CAP], [100, 100], ['300', 300], [333.4, 333], [3, 50], [99999, 2000], [NaN, S.UNIT_CAP], [null, S.UNIT_CAP], ['', S.UNIT_CAP], [{}, S.UNIT_CAP]]) { const c = S.cleanCap(v); ok(c === w, `unitCap ${typeof v === 'object' ? JSON.stringify(v) : String(v)} gives ${c}`); }
{ const a = open(100), b = open(1000); ok(a.unitCap === 100 && b.unitCap === 1000, 'kept on the sim'); ok(a.stateHash() !== b.stateHash(), 'part of the state hash'); }
if (!process.argv.includes('--onlyai')) for (const cap of [100, 1000]) {
  const s = open(cap), top = [0, 0], facs = [[], []];
  for (const t of [0, 1]) { const c = s.get(s.teams[t].commander); c.def = {...c.def, storage: {m: 1e7, e: 1e8}}; s.teams[t].m = 9e6; s.teams[t].e = 9e7;
    for (let i = 0; i < cap - 8; i++) s.spawn(t, 'light_tank', c.x * .5 + (i % 32 - 16) * 8, c.z * .5 + ((i / 32 | 0) - 8) * 8, 1);
    for (let i = 0; i < 4; i++) { const id = 'bot_lab_t1', r = s.findSpot(t, id, c.x, c.z, 400); if (r) { const f = s.spawn(t, id, r.x, r.z, 1); f.yaw = r.yaw ?? 0; facs[t].push(f); } } }
  for (const e of s.list) if (e.def.armed) e.wcd = e.wcd.map(() => 1e9); // nobody shoots: only the limit counts here
  run(s, .1); for (const l of facs) for (const f of l) s.queueUnit(f.id, 'assault_bot', 12);
  const watch = () => { for (const t of [0, 1]) top[t] = Math.max(top[t], count(s, t)); }; run(s, 90, watch);
  ok(top[0] === cap && top[1] === cap, `limit ${cap}: both sides reach exactly it and never more (${top})`); ok(facs.every(l => l.some(f => f.capped && f.queue.length)), 'factories wait with their queue');
  const m = (s.log || []).filter(m => /limit reached/i.test(m.text)); ok(m.length && m.every(q => q.text.includes(`${cap}/${cap}`)), 'message: ' + m[0]?.text);
  const q0 = facs[0].reduce((a, f) => a + f.queue.length, 0); let n = 0; for (const e of [...s.list]) if (e.team === 0 && e.type === 'light_tank' && n < 6) { s.kill(e); n++; } run(s, .2); const after = count(s, 0); run(s, 90, watch);
  ok(after < cap && count(s, 0) === cap && facs[0].reduce((a, f) => a + f.queue.length, 0) <= q0 - 5, `after 6 losses production goes on (${after} back to ${count(s, 0)}, queue ${q0} to ${facs[0].reduce((a, f) => a + f.queue.length, 0)})`); ok(top[0] === cap, 'still never above the limit');
}
const mins = +arg('ai', 12);
if (mins) for (const cap of arg('caps', '100,1000').split(',').map(Number)) { // --bonus 6: rich sides that reach their limit
  const B = +arg('bonus', 1.7), s = make('greenvale', 5, {mode: 'annihilation', bonus: [B, B], unitCap: cap}); s.checkWin = () => {}; const ai = [0, 1].map(t => new A.AI(s, t, 'brutal')), top = [0, 0], t0 = Date.now(); let last;
  for (let i = 0; i < mins * 1200; i++) { ai.forEach(a => a.update(STEP)); s.step(STEP); s.events = []; for (const t of [0, 1]) top[t] = Math.max(top[t], s.teams[t].units); } last = [0, 1].map(t => { const l = s.list.filter(e => e.alive && e.team === t && e.def.kind === 'unit'); return {units: l.length, builders: l.filter(e => e.def.builder && !e.def.commander).length, armed: l.filter(e => e.def.armed && !e.def.commander).length}; });
  ok(top.every(n => n <= cap) && last.every(q => q.builders >= 3 && q.armed >= 8), `AI at limit ${cap}, ${mins} min: most units ${top}, now ${JSON.stringify(last)}, kills ${s.teams.map(t => t.kills)} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
if (process.argv.includes('--perf')) for (const n of [150, 500, 1000]) {
  const s = open(n), K = ['light_tank', 'assault_bot', 'main_tank', 'rocket_bot', 'fighter', 'artillery_vehicle', 'light_gunship'];
  for (const t of [0, 1]) { const c = s.w.starts[t], ids = []; for (let i = 0; i < n - 1; i++) ids.push(s.spawn(t, K[i % K.length], c.x * .5 + (i % 32 - 16) * 9, c.z * .5 + ((i / 32 | 0) - n / 64) * 9, 1).id); s.cmd(t, {k: 'group', ids, type: 'fight', x: -c.x * .5, z: -c.z * .5}); }
  const ts = []; for (let i = 0; i < 1200; i++) { const a = performance.now(); s.step(STEP); ts.push(performance.now() - a); s.events = []; } const q = (l, p) => { const o = [...l].sort((a, b) => a - b); return o[Math.min(o.length - 1, Math.floor(o.length * p))].toFixed(1); };
  console.log(`perf 2 x ${n}: first 10 s median ${q(ts.slice(0, 200), .5)} ms, p95 ${q(ts.slice(0, 200), .95)}; whole minute median ${q(ts, .5)}, p95 ${q(ts, .95)}, max ${q(ts, 1)}; left ${[0, 1].map(t => count(s, t))}, waiting ways ${s.pathQ.length} (a step is due every 50 ms at speed 1)`);
}
console.log(bad ? bad + ' FAILED' : 'unit limit ok'); process.exitCode = bad ? 1 : 0;
