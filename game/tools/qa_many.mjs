// Every map in every size with as many players as it may hold: start places, distances, and do all computers get going?
// node tools/simtest.mjs --script tools/qa_many.mjs   env: MIN=5 PART=0/2 MAPS=a,b
const {A, S, D, W: PW, M} = T, E = process.env, MS = await import(new URL("../map_starts.js", import.meta.url)); const all = (E.MAPS ? E.MAPS.split(',') : (M.MAPLIST || M.MAPS).map(m => m.id || m)), [p, q] = (E.PART || '0/1').split('/').map(Number); let bad = 0;
for (const [i, map] of all.entries()) { if (i % q !== p) continue; for (const size of (E.SIZES || 'standard,large,huge').split(',')) { const n = Math.min(9, MS.maxTeams(map, size)); try {
  const w = PW.loadWorld(map, M, {size, teams: n}).world, tm = Array.from({length: n}, (_, i) => ({faction: i & 1 ? 'v' : 'a', name: 'c' + i, side: i + 1, team: i, bonus: 1})), at = MS.startPlaces(w, tm), s = new S.Sim(w, tm.map((t, i) => ({...t, start: at[i]})), {mode: 'commander', seed: 5, unitCap: 100}), ai = tm.map((_, i) => new A.AI(s, i, 'normal'));
  const c = s.teams.map(t => s.get(t.commander)); let near = 1e9; c.forEach((a, i) => c.slice(i + 1).forEach(b => { near = Math.min(near, Math.hypot(a.x - b.x, a.z - b.z)); })); const t0 = performance.now();
  while (s.t < +(E.MIN || 5) * 60) { for (const a of ai) a.update(S.STEP); s.step(S.STEP); s.events = []; }
  const b = s.teams.map(t => s.list.filter(e => e.alive && e.team === t.i && e.def.kind === 'building' && e.built >= 1).length), mex = s.teams.map(t => s.list.filter(e => e.alive && e.team === t.i && e.def.group === 'metal' || e.alive && e.team === t.i && /extractor/.test(e.type)).length), slow = b.map((v, i) => s.teams[i].alive && v < Math.max(...b) * .4 ? i : -1).filter(i => i >= 0), f = near < 200 || slow.length || new Set(at).size < n; if (f) bad++;
  console.log(f ? 'BAD' : 'ok ', map, size, n, 'near', near | 0, 'buildings', b.join(' '), 'extractors', mex.join(' '), slow.length ? 'SLOW ' + slow.map(i => `${i}@${c[i].x | 0},${c[i].z | 0}`).join(' ') : '', ((performance.now() - t0) / 1000).toFixed(0) + 's');
} catch (e) { bad++; console.log('BAD', map, size, n, e.stack.slice(0, 300)); } } }
console.log(bad, 'bad');
