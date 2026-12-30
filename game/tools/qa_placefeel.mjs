// How does placing buildings feel? A hand-made base, then the ghost is asked for hundreds of cursor places.
// node tools/simtest.mjs --script tools/qa_placefeel.mjs   env MAPS=a,b N=probes per building V=1 (reasons per building)
// moved = the ground under the cursor looks free (no building, deposit, water or cliff under the footprint) but the ghost stands more than 4 m away
// hops  = the cursor glides 1 m, the ghost jumps more than 5 m (per 100 m of cursor way); refused = no place at all; click = the ghost is green but the order is refused by the rules
const {make, D} = T, IDS = ['solar_tracker', 'wind_turbine', 'mg_turret', 'radar_tower', 'metal_maker', 'energy_storage', 'cannon_turret', 'missile_turret', 'bot_lab_t1', 'tank_factory_t1', 'airfield_t1'];
const N = +process.env.N || 60, tot = {};
for (const map of (process.env.MAPS || 'greenvale,red_mesa,frostspine,coral_atolls,plated_expanse').split(',')) {
  const s = make(map, 5, {mode: 'annihilation'}); s.checkWin = () => {}; s.knows = () => true; const c = s.w.starts[0]; let seed = 11; const R = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const put = (id, r) => { const b = s.spawn(0, id, r.x, r.z, 1); s.markBuilding(b, -1); b.yaw = r.yaw || 0; s.markBuilding(b, 1); s.level(b); return b; };
  const T1 = ['tank_factory_t1', 'bot_lab_t1', 'solar_tracker', 'solar_tracker', 'solar_tracker', 'airfield_t1', 'energy_storage', 'cannon_turret', 'mg_turret', 'wind_turbine', 'wind_turbine', 'radar_tower', 'metal_maker'];
  for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = 20 + R() * 75, q = s.snapSpot(0, T1[i % T1.length], c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, 0); if (q.ok) put(T1[i % T1.length], q); }
  const B = s.list.filter(e => e.alive && e.def.kind === 'building'), sum = {n: 0, free: 0, moved: 0, refused: 0, far: 0, hops: 0, way: 0, ms: 0, max: 0}, why = {};
  for (const id of IDS) {
    const d = D.getDef(id, 'a'), [w, dd] = d.footprint, mine = {}; 
    for (let k = 0; k < N; k++) {
      const x = c.x + (R() - .5) * 220, z = c.z + (R() - .5) * 220; if (!s.inBounds(x, z, 24)) continue; sum.n++;
      let lo = 1e9, hi = -1e9; for (let a = -1; a <= 1; a += .5) for (let b = -1; b <= 1; b += .5) { const h = s.ground(x + a * w / 2, z + b * dd / 2); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const free = lo > 0 && hi - lo < Math.max(w, dd) * .3 + 2 && !B.some(o => { const [ow, od] = s.fp(o); return Math.abs(o.x - x) * 2 < ow + w + 1.9 && Math.abs(o.z - z) * 2 < od + dd + 1.9; }) && ![...(s.w.nodes || []), ...(s.w.vents || [])].some(n => Math.abs(n.x - x) < w / 2 + 3.5 && Math.abs(n.z - z) < dd / 2 + 3.5);
      const t0 = performance.now(), r = s.snapSpot(0, id, x, z, 0), t = performance.now() - t0; sum.ms += t; sum.max = Math.max(sum.max, t);
      if (!r.ok) { sum.refused++; const q = 'refused: ' + r.reason; mine[q] = (mine[q] || 0) + 1; continue; } sum.far += r.far; if (!s.canPlace(0, id, r.x, r.z, r.yaw).ok) sum.click = (sum.click || 0) + 1;
      if (free) { sum.free++; if (r.far > 4) { sum.moved++; const q = s.canPlace(0, id, x, z, 0), y = (q.ok ? 'legal there, but moved' : q.reason) + (d.factory ? ' [factory]' : ''); mine[y] = (mine[y] || 0) + 1; } }
    }
    for (let l = 0; l < 3; l++) { let x = c.x + (R() - .5) * 150, z = c.z + (R() - .5) * 150, prev = null, last = null; const a = R() * 6.28; for (let k = 0; k < 50; k++) { x += Math.cos(a); z += Math.sin(a); const r = s.snapSpot(0, id, x, z, 0, prev); prev = r.ok ? {x: r.x, z: r.z} : null; if (last && prev && Math.hypot(prev.x - last.x, prev.z - last.z) > 5) sum.hops++; last = prev; sum.way++; } }
    for (const [q, n] of Object.entries(mine)) why[q] = (why[q] || 0) + n; if (process.env.V) console.log('  ', id, JSON.stringify(mine));
  }
  console.log(`${map}: ${sum.n} places, refused ${(sum.refused / sum.n * 100).toFixed(1)}%, looks free ${sum.free}, of these moved ${(sum.moved / sum.free * 100).toFixed(1)}%, mean distance ${(sum.far / (sum.n - sum.refused)).toFixed(1)} m, hops ${(sum.hops / sum.way * 100).toFixed(1)}/100 m, not legal ${sum.click || 0}, ${(sum.ms / sum.n).toFixed(2)} ms (max ${sum.max.toFixed(0)})`);
  console.log('   ', Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 7).map(q => q.join(' ')).join(' · '));
}
