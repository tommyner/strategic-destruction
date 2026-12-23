// Does anything glitch into the ground? Units of every class drive about on every map; the underside of the real model is compared with the DRAWN ground mesh.
// node tools/fx_lab.mjs --script tools/qa_ground.mjs [--maps greenvale,…|all] [--sec 60] [--view] [--v]     --view: use the matrices play_render.js really draws with
// (needs no browser). PLACE: the building part goes into buildings() at the end.
const {match, D, E, THREE, V3, STEP, arg} = L, {MAPS} = await import(new URL(arg('src', '../') + 'maps.js', import.meta.url)).catch(() => ({MAPS: []}));
const all = 'greenvale,frostspine,verdant_maw,coral_atolls,thunderhead,xeno_tide,last_vein,plated_expanse,red_mesa,glacier_floes,cinder_throne,amberwood,serpent_delta,thousand_isles,mirror_lake,highland,sunset_badlands,mirefen,selene,prism_wastes,twin_shores,gull_cliffs,golden_savanna'.split(','); void MAPS;
const maps = arg('maps', 'all') === 'all' ? all : arg('maps').split(','), sec = +arg('sec', 60), useView = !!arg('view', false), V = !!arg('v', false);
const CLASS = {robots: ['assault_bot', 'heavy_bot', 'sniper_bot', 'titan', 'apex_walker', 'commander_t1'], tracks: ['light_tank', 'main_tank', 'heavy_tank', 'super_tank', 'siege_artillery', 'land_dreadnought'], wheels: ['scout_car', 'aa_vehicle', 'rocket_artillery', 'builder_vehicle'], hover: ['hover_tank', 'heavy_hover_tank'], amphib: ['amphibious_tank', 'heavy_amphibious_tank'], sea: ['patrol_boat', 'destroyer', 'cruiser', 'battleship', 'flagship'], sub: ['attack_sub', 'missile_sub', 'apex_sub'], air: ['fighter', 'bomber', 'heavy_bomber', 'light_gunship', 'sky_fortress', 'builder_plane']};
const pct = (a, p) => a.length ? a.sort((x, y) => x - y)[Math.min(a.length - 1, a.length * p | 0)] : 0; let fail = 0; const total = {};
// drawn surface: the triangles of the 'terrain' mesh, water level at 0
function drawn(m) {
  m.scene.updateMatrixWorld(true); const t = m.scene.getObjectByName('terrain'), P = t.geometry.attributes.position, W = Math.round(Math.sqrt(P.count)), x0 = P.getX(0), z0 = P.getZ(0), st = P.getX(1) - x0, oy = t.matrixWorld.elements[13];
  return (x, z) => { const fx = Math.max(0, Math.min(W - 1.0001, (x - x0) / st)), fz = Math.max(0, Math.min(W - 1.0001, (z - z0) / st)), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * W + i, h = q => P.getY(q) + oy; return a + b <= 1 ? h(k) + (h(k + 1) - h(k)) * a + (h(k + W) - h(k)) * b : h(k + W + 1) + (h(k + W) - h(k + W + 1)) * (1 - a) + (h(k + 1) - h(k + W + 1)) * (1 - b); };
}
// lowest points of a model, one per half metre (lower body only: guns may stick out over a slope)
const cache = new Map(); function under(m, e) {
  const key = e.type + e.f; let l = cache.get(key); if (l) return l; const p = m.bank.proto(e.type, e.f), g = new Map(), v = new V3(), H = p.box.max.y - Math.max(0, p.box.min.y), c = .5 / p.s; let low = 1e9, lim = 1e9;
  for (let pass = 0; pass < 2; pass++) { for (const pt of p.parts) { if (pt.ol || pt.mat.transparent) continue; const a = pt.geo.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (pt.node >= 0) v.applyMatrix4(p.rest?.[pt.node] || p.dyn[pt.node].matrixWorld); if (!pass) { low = Math.min(low, v.y); continue; } if (v.y > lim) continue; const k = Math.round(v.x / c) + ',' + Math.round(v.z / c), o = g.get(k); if (!o || v.y < o.y) g.set(k, v.clone()); } } if (!e.def.air) lim = low + Math.max(.4, H * (e.def.sea ? .5 : .12)); }
  l = {pts: [...g.values()], s: p.s, yOff: p.yOff || 0, low: low * p.s + (p.yOff || 0)}; cache.set(key, l); return l;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Eu = new THREE.Euler(0, 0, 0, 'YXZ'), q3 = new V3(), one = new V3();
for (const map of maps) {
  let line = map.padEnd(16); const m = match(map, 'a'), s = m.sim, N = s.nav, h = drawn(m), rnd = Math.random; for (const e of s.list) s.kill(e, true); s.list = [];
  for (const [cls, ids] of Object.entries(CLASS)) {
    for (const e of s.list) s.kill(e, true); s.list = []; s.pending = []; const L0 = s.navLayer(D.getDef(ids[0], 'a')); let pool = []; const A = L0 === 'air' ? null : N.area(L0); if (A) { if (Math.max(...A.size) < 500) continue; const big = A.size.indexOf(Math.max(...A.size)); for (let k = 0; k < A.id.length; k++) if (A.id[k] === big) pool.push(N.center(k % N.n, (k / N.n) | 0)); if (pool.length < 500) continue; } else for (let i = 0; i < 500; i++) pool.push([(rnd() - .5) * s.w.size * .9, (rnd() - .5) * s.w.size * .9]);
    const at = () => pool[rnd() * pool.length | 0], us = ids.flatMap(id => [0, 1].map(t => { const d = D.getDef(id, 'a'); let p = at(); if (d.sea) for (let k = 0; k < 200 && N.room(L0)[N.cj(p[1]) * N.n + N.ci(p[0])] <= s.margin(d) + 1; k++) p = at(); return s.spawn(t, id, p[0], p[1], 1); })); for (const u of us) { u.def = {...u.def, weapons: [], armed: false, maxRange: 0}; u.wcd = []; u.wt = []; u.yaw = rnd() * 6.28; }
    const sink = [], gap = []; let ws = 0, wsW = '', wg = 0, wgW = ''; s.t += 10;
    for (let i = 0; i < sec / STEP; i++) {
      if (i % 300 === 0) for (const u of us) { const p = at(); s.order([u.id], {type: 'move', x: p[0], z: p[1]}); } s.step(STEP); s.events = []; if (useView && i >= 30) { if (i % 7 === 2 || i === 30) m.look(us[0].x, us[0].z, 400); m.view.frame(STEP, 1); } if (i < 40 || i % 7) continue;
      for (const u of us) { if (!u.alive) continue; const b = under(m, u), r = useView && m.view.rs.get(u.id); if (r?.st && r.body) M4.copy(r.body); else { Eu.set(u.pitch || 0, u.yaw, u.roll || 0); M4.compose(q3.set(u.x, u.y + b.yOff, u.z), Q.setFromEuler(Eu), one.setScalar(b.s)); }
        let a = -1e9, g = 1e9; for (const p of b.pts) { q3.copy(p).applyMatrix4(M4); const y = q3.y - h(q3.x, q3.z); if (-y > a) a = -y; const f = q3.y - (u.def.domain === 'hover' ? Math.max(0, h(q3.x, q3.z)) : h(q3.x, q3.z)); if (f < g) g = f; } if (cls === 'hover') a = -g;
        g -= Math.max(0, b.low); sink.push(a); /* hulls that hover by design show no gap below 1 m */ gap.push(b.low > .4 ? g - .5 : g); if (a > ws) { ws = a; wsW = `${u.type}@${u.x | 0},${u.z | 0}`; } if (g > wg) { wg = g; wgW = `${u.type} ${u.f}@${u.x | 0},${u.z | 0}`; } }
    }
    const land = !['sea', 'sub', 'air'].includes(cls), lim = .25, bad = sink.filter(v => v > lim).length / sink.length * 100, fl = land ? gap.filter(v => v > (cls === 'hover' ? 1 : .5)).length / gap.length * 100 : 0, T = total[cls] ||= {n: 0, bad: 0, fl: 0, ws: 0, wg: 0}; T.n += sink.length; T.bad += bad / 100 * sink.length; T.fl += fl / 100 * gap.length; T.ws = Math.max(T.ws, ws); if (land) T.wg = Math.max(T.wg, wg);
    line += ` | ${cls} ${bad.toFixed(1)}% ${ws.toFixed(2)}${V ? ' ' + wsW : ''}${land ? ` fl ${fl.toFixed(1)}% ${wg.toFixed(2)}${V ? ' ' + wgW : ''}` : ''}`; void pct; void wgW;
  }
  console.log(line); m.bank.dispose?.();
}
for (const [c, t] of Object.entries(total)) { const ok = t.bad / t.n < .01 && t.fl / t.n < .01; if (!ok) fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${c}: deeper than 0.25 in ${(t.bad / t.n * 100).toFixed(2)}% of ${t.n} samples (worst ${t.ws.toFixed(2)}), floating over 0.5 in ${(t.fl / t.n * 100).toFixed(2)}% (worst ${t.wg.toFixed(2)})`); }
process.exitCode = fail ? 1 : 0;
