// shields: never more than two over one spot; sandbox: endless, everything open, fast building; stop-gap checks of today's rules
const {S, make, D} = T; let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n); };
{ const sim = make('greenvale'); const h = sim.w.starts[0], R = D.getDef('shield_generator', 'a').shield.radius; let n = 0; const put = [];
  for (let k = 0; k < 400; k++) { const x = h.x + (sim.rnd() - .5) * 420, z = h.z + (sim.rnd() - .5) * 420, r = sim.canPlace(0, 'shield_generator', x, z); if (r.ok) { sim.spawn(0, 'shield_generator', r.x, r.z, 1); put.push(r); n++; } }
  let max = 0; for (let x = -400; x <= 400; x += 5) for (let z = -400; z <= 400; z += 5) max = Math.max(max, put.filter(p => (p.x - h.x - x) ** 2 + (p.z - h.z - z) ** 2 < R * R).length);
  ok(`shields placed ${n}, most over one spot ${max}`, n > 5 && max === 2); const r = sim.canPlace(0, 'shield_generator', put[0].x + 12, put[0].z + 12); console.log('     reason:', r.reason); }
{ const sim = make('greenvale', 1, {sandbox: 0}); const T0 = sim.teams[0], c = sim.get(T0.commander), run = s => { for (let i = 0; i < s * 20; i++) sim.step(.05); }; run(1);
  ok('sandbox: tier 4 and full stores', T0.tech === 4 && T0.m >= 1e6 && T0.e >= 1e6); ok('sandbox: many buildings ' + sim.legalBuilds(c).length, sim.legalBuilds(c).includes('orbital_network') && sim.legalBuilds(c).includes('cataclysm_cannon'));
  T0.rush = 20; const p = sim.findSpot(0, 'fusion_reactor', c.x + 40, c.z, 200); const q = sim.cmd(0, {k: 'order', ids: [c.id], o: {type: 'build', id: 'fusion_reactor', x: p.x, z: p.z}}); run(60); const f = sim.list.find(e => e.type === 'fusion_reactor'); ok('sandbox: commander builds a T2 reactor fast: ' + (f?.built ?? 'none'), f?.built >= 1);
  sim.kill(sim.get(sim.teams[1].commander)); run(5); ok('sandbox: no end', !sim.over); }
{ const sim = make('greenvale'), c = sim.get(sim.teams[0].commander), p = sim.findSpot(0, 'solar_tracker', c.x + 25, c.z, 100), e = sim.spawn(0, 'solar_tracker', p.x, p.z, 1); const go = () => sim.cmd(0, {k: 'dismantle', ids: [e.id], only: null});
  const a = go(), t = e.tear; for (let i = 0; i < 10; i++) sim.step(.05); const b = go(); for (let i = 0; i < 400; i++) sim.step(.05); ok(`dismantle ${a}, again ${b}: the building stays`, a === 1 && t && b === -1 && !e.tear && e.alive); go(); for (let i = 0; i < 800; i++) sim.step(.05); ok('dismantle once more: gone', !e.alive); }
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
