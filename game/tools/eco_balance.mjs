// ECONOMY: AI-vs-AI balance sample. Every seed is played twice with the factions swapped, so start position and seed cancel out.
// node tools/simtest.mjs --script tools/eco_balance.mjs --maps a,b --from 1 --seeds 4 --min 45 [--out file.jsonl]
import fs from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const {A, S, make} = globalThis.T, maps = arg('maps', 'greenvale').split(','), from = +arg('from', 1), seeds = +arg('seeds', 2), mins = +arg('min', 45), diff = arg('diff', 'normal'), out = arg('out', '');
const val = d => d.cost.m + d.cost.e / 60, rows = [];
for (const map of maps) for (let seed = from; seed < from + seeds; seed++) for (const f0 of ['a', 'v']) {
  const f1 = f0 === 'a' ? 'v' : 'a', B = A.DIFFICULTY[diff].bonus, sim = make(map, seed, {bonus: [B, B], f0, f1}), ais = [new A.AI(sim, 0, diff), new A.AI(sim, 1, diff)];
  const R = {map, seed, f: [f0, f1], tier: [[], []], broke: [0, 0], flood: [0, 0], both: [0, 0], n: 0, made: [{}, {}], lost: [{}, {}], inc: [[], []], fl: [[], []]}, known = new Map();
  for (let i = 0; i < mins * 60 / S.STEP && !sim.over; i++) {
    for (const a of ais) a.update(S.STEP); sim.step(S.STEP); sim.events = [];
    if (i % Math.round(1 / S.STEP)) continue;
    if (sim.t > 120) { R.n++; for (const t of sim.teams) { const b = t.m < t.mMax * .02, e = t.e > t.eMax * .97; if (b) R.broke[t.i]++; if (e) R.flood[t.i]++; if (b && e) R.both[t.i]++; } }
    for (const t of sim.teams) { R.tier[t.i][t.tech] ??= +(sim.t / 60).toFixed(1); const k = Math.floor(sim.t / 300); R.inc[t.i][k] ??= [Math.round(t.mIn), Math.round(t.eIn)]; const q = R.fl[t.i][k] ??= [0, 0, 0]; q[0]++; if (t.m < t.mMax * .02) { q[1]++; if (t.e > t.eMax * .97) q[2]++; } }
    const now = new Set(); for (const e of sim.list) if (e.alive && e.built >= 1) { now.add(e.id); if (!known.has(e.id)) R.made[e.team][e.type] = (R.made[e.team][e.type] || 0) + 1; known.set(e.id, e); }
    for (const [id, e] of known) if (!now.has(id)) { R.lost[e.team][e.type] = (R.lost[e.team][e.type] || 0) + 1; known.delete(id); }
  }
  R.min = +(sim.t / 60).toFixed(1); R.win = sim.over ? R.f[sim.over.winner] ?? null : null; R.side = sim.over ? sim.over.winner : -1;
  // undecided at the time limit: who holds more standing value (reported apart)
  const v = [0, 0]; for (const e of sim.list) if (e.alive && e.built >= 1) v[e.team] += val(e.def); R.lead = R.f[v[0] > v[1] ? 0 : 1]; rows.push(R);
  if (out) fs.appendFileSync(out, JSON.stringify(R) + '\n');
  console.log(map, seed, f0 + f1, R.min + 'm', R.win ? 'win ' + R.win : 'lead ' + R.lead, 'T', JSON.stringify(R.tier.map(t => t.slice(2))), 'broke%', R.broke.map(x => Math.round(x / R.n * 100)), 'flood%', R.flood.map(x => Math.round(x / R.n * 100)), 'both%', R.both.map(x => Math.round(x / R.n * 100)));
}
