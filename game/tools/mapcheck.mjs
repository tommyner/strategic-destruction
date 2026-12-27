// Fairness check of every map and size. Run: node tools/simtest.mjs --script tools/mapcheck.mjs   (env IDS=a,b  SIZES=standard,large,huge  TEAMS=max|n: with extra start places)
// For every start: flat room for factories, free deposits near it that can be built and reached, room for a shipyard on sea maps, and a way to every other start.
const {M} = T, ids = process.env.IDS ? process.env.IDS.split(',') : M.MAPS.map(m => m.id), sizes = (process.env.SIZES || 'standard,large,huge').split(','); let bad = 0;
for (const id of ids) for (const sz of sizes) {
  const err = [], meta = M.MAPS.find(m => m.id === id); let info = '';
  try {
    const t0 = performance.now(), w = T.W.loadWorld(id, M, {size: sz, teams: process.env.TEAMS === 'max' ? 12 : +process.env.TEAMS || 0}).world, ms = performance.now() - t0; T.seedRandom(1); if (w.metalKind !== meta.metal) err.push('fell back to a built-in map');
    const s = new T.S.Sim({...w, trees: []}, [{faction: 'a'}, {faction: 'v'}], {mode: 'commander', bonus: [1, 1]}), nav = s.nav, at = (L, x, z) => nav.areaAt(L, x, z), plate = w.metalKind === 'everywhere', H = 'naval_platform_t1';
    const touch = (L, p, R, min) => { const A = nav.area(L), out = new Set(); for (let z = p.z - R; z <= p.z + R; z += 8) for (let x = p.x - R; x <= p.x + R; x += 8) if (Math.abs(x) < w.size / 2 && Math.abs(z) < w.size / 2 && Math.hypot(x - p.x, z - p.z) < R) { const c = at(L, x, z); if (c && A.size[c] > min) out.add(c); } return out; };
    const rooms = [], home = [], seas = w.starts.map(p => touch('sea', p, meta.kind === 'sea' ? 330 : w.size * .42, 600)), land = w.starts.map(p => at('land', p.x, p.z)), hov = w.starts.map(p => at('hover', p.x, p.z)); let badN = 0, far = 0;
    const ok = w.nodes.map(n => { const r0 = s.canPlace(0, 'metal_extractor', n.x, n.z, 0), r = r0.ok ? r0 : s.canPlace(0, 'sea_extractor', n.x, n.z, 0).ok ? {ok: true} : r0, own = (k, L) => land.includes(k) && L === 'land'; if (!r.ok && !/explor|busy|too close to another/i.test(r.why || '')) { badN++; if (process.env.V) console.log(id, sz, Math.round(n.x), Math.round(n.z), 'y', w.height(n.x, n.z).toFixed(1), r.why); return false; }
      const reach = own(at('land', n.x, n.z), 'land') || hov.includes(at('hover', n.x, n.z)) || w.starts.some(p => at('amphib', n.x, n.z) === at('amphib', p.x, p.z)) || seas.some(q => q.has(at('sea', n.x, n.z))); if (!reach) far++; return reach; });
    w.starts.forEach((p, i) => {
      let c = 0; for (let z = -160; z <= 160; z += 44) for (let x = -160; x <= 160; x += 44) if (Math.hypot(x, z) < 170 && s.canPlace(0, 'tank_factory_t1', p.x + x, p.z + z, 0).ok) c++; rooms.push(c); if (c < 7) err.push(`start ${i + 1}: only ${c} factory sites`);
      const n = w.nodes.filter((q, k) => ok[k] && Math.hypot(q.x - p.x, q.z - p.z) < 170).length; home.push(n); if (!plate && n < (w.metalKind === 'scarce' ? 1 : 4)) err.push(`start ${i + 1}: ${n} home deposits`);
      if (meta.kind === 'sea') { let y = 0; for (let z = -330; z <= 330; z += 22) for (let x = -330; x <= 330; x += 22) if (Math.hypot(x, z) < 330 && s.canPlace(0, H, p.x + x, p.z + z, 0).ok) y++; if (y < 3) err.push(`start ${i + 1}: ${y} shipyard sites`); }
    });
    const ways = new Set(); for (let a = 0; a < w.starts.length; a++) for (let b = a + 1; b < w.starts.length; b++) { const k = [...seas[a]].some(c => seas[b].has(c)), l = land[a] && land[a] === land[b]; ways.add(l ? k ? 'land+sea' : 'land' : k ? 'sea' : hov[a] === hov[b] ? 'hover' : 'air'); if (meta.kind === 'sea' && !k) err.push(`no sea way ${a + 1}-${b + 1}`); if (meta.kind !== 'sea' && !l && !k && hov[a] !== hov[b]) err.push(`only air ${a + 1}-${b + 1}`); }
    if (badN) err.push(badN + ' deposits cannot be built on'); if (far) err.push(far + ' deposits out of reach');
    info = `${w.size} m, sites ${Math.min(...rooms)}, home ${Math.min(...home)}, deposits ${w.nodes.length}, way ${[...ways].join('/')}, ${Math.round(ms)} ms`;
  } catch (e) { err.push('EXCEPTION ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
  if (err.length) bad++; console.log(err.length ? 'BAD ' : 'ok  ', id + '@' + sz, info); for (const e of err) console.log('     !', e);
}
console.log(bad ? bad + ' map sizes with faults' : 'all fine'); process.exitCode = bad ? 1 : 0;
