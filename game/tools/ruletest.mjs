// Rule checks for the playtest. Run: node tools/simtest.mjs --script tools/ruletest.mjs   (exit code 1 when something fails)
const {D, make} = T, DEFS = T.E.DEFS, STEP = T.S.STEP; let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else if (process.env.V) console.log('ok  ', m); };
const rich = s => { for (const t of s.teams) { t.bonus = 1; } }, run = (s, sec, each) => { for (let i = 0, n = Math.round(sec / STEP); i < n; i++) { for (const t of s.teams) { t.m = 1e6; t.e = 1e7; } s.step(STEP); each?.(s); for (const ev of s.events) (s.log ||= []).push(ev); s.events = []; } };
const feed = s => { const e = s.economy.bind(s); s.economy = dt => { for (const t of s.teams) { t.m = 9e5; t.e = 9e6; } e(dt); }; const b = s.spawn; s.log = []; s.checkWin = () => {}; return s; };
const open = (map = 'greenvale', o = {}) => { const s = feed(make(map, 7, {mode: 'annihilation', ...o})); for (const t of s.teams) t.m = 1e6; return s; };
// deepest spot with water below d all around within r; maps change, so a smaller lake is searched with a smaller circle
const waterAt = (s, d, r = 40) => { for (; r > 20; r *= .85) { const q = waterIn(s, d, r); if (q) return q; } return null; };
const waterIn = (s, d, r) => { const w = s.w; let best = null, bh = 0; for (let j = 4; j < 60; j++) for (let i = 4; i < 60; i++) { const x = w.x0 + i / 64 * w.size, z = w.z0 + j / 64 * w.size; let mx = -99; for (let a = 0; a < 6.28; a += .5) mx = Math.max(mx, s.ground(x + Math.cos(a) * r, z + Math.sin(a) * r)); if (mx < d && s.ground(x, z) < bh) { bh = s.ground(x, z); best = {x, z}; } } return best; };

// 1. every building can be placed and finished somewhere; every factory of every tier releases each unit it produces
{
  const s = open('mirror_lake'), sea = waterAt(s, -5), home = s.w.starts[0];
  for (const [id, d] of Object.entries(DEFS)) if (d.kind === 'building' && !/_t[234]$/.test(id)) {
    let r = null, f = 0; for (const c of [d.placement === 'water' ? sea : home, sea, {x: 0, z: 0}]) if (!r?.ok && c) r = s.findSpot(0, id, c.x, c.z, 460);
    ok(r?.ok, 'place ' + id); if (!r?.ok) continue; const b = s.spawn(0, id, r.x, r.z, 0); b.yaw = r.yaw || 0; s.level(b); b.built = .999; s.finishBuild(b); ok(b.built === 1 && Number.isFinite(b.y), 'finish ' + id); run(s, .3); s.kill(b, true); run(s, .05);
  }
}
for (const f of ['a', 'v']) for (const fam of ['bot_lab', 'tank_factory', 'airfield', 'sub_yard', 'naval_platform', 'seaplane_base']) {
  const s = open('mirror_lake', {f0: f, f1: f === 'a' ? 'v' : 'a'}), sea = waterAt(s, -6, 70), home = s.w.starts[0], wet = /sub|naval|sea/.test(fam), r = s.findSpot(0, fam + '_t1', wet ? sea.x : home.x + 40, wet ? sea.z : home.z + 40, 460); ok(r, 'site ' + fam); if (!r) continue;
  const b = s.spawn(0, fam + '_t1', r.x, r.z, 1); s.markBuilding(b, -1); b.yaw = r.yaw; s.markBuilding(b, 1); s.level(b); run(s, .2);
  const line = tag => { const fw = s.fwd(b); b.rally = {x: b.x + fw[0] * 110, z: b.z + fw[1] * 110};
    for (const u of b.def.produces) { b.queue = [u]; let n = null; run(s, .2); n = s.get(b.prod); ok(n, `${f} ${tag} starts ${u} (queue ${b.queue}, blocked ${b.blockedT})`); if (!n) continue; n.built = .9999; run(s, 26); const dd = Math.hypot(n.x - b.x, n.z - b.z); ok(n.alive && (n.def.air || (dd > 28 && !s.insideBuilding(n))), `${f} ${u} leaves ${tag} (dist ${dd | 0}, stall ${n.stallT.toFixed(1)})`); s.kill(n, true); run(s, .1); } };
  line(fam + '_t1');
  for (const t of fam === 'seaplane_base' ? [2, 3] : [2, 3, 4]) { const done = s.startUpgrade(b.id); ok(done, `upgrade ${fam} T${t} ${f}`); if (done) { b.upgrade.p = .9999; run(s, .5); line(b.type); } }
  ok(b.type === fam + (fam === 'seaplane_base' ? '_t3' : '_t4'), fam + ' reached the top');
}
// 2. every armed unit and turret hits something it should hit; every projectile event is finite
{
  const s0 = open('mirror_lake'), sea = waterAt(s0, -6, 110);
  for (const f of ['a', 'v']) for (const [id, d0] of Object.entries(DEFS)) {
    const d = D.getDef(id, f); if (!d.armed || d.mine) continue; const s = open('mirror_lake', {f0: f, f1: f === 'a' ? 'v' : 'a'}); for (const e of s.list) s.kill(e, true); s.pending = [];
    const wet = d.sea || d.seaplane || (d.air && !d.weapons.some(w => w.ground || w.air)) || d.placement === 'water' || d.placement === 'shore', land = s.w.starts[0], c = wet ? sea : land, me = s.spawn(0, id, c.x, c.z, 1); s.spawn(0, 'adv_energy_storage', land.x - 60, land.z - 60, 1); if (d.kind === 'building') me.wet = wet;
    for (let wi = 0; wi < d.weapons.length; wi++) {
      const w = d.weapons[wi]; if (w.stock || (d.domain === 'amphib' && w.submergedOnly)) continue; const R = Math.min(w.range * .7, 230), q = Math.max(R, (w.minRange || 0) + 25), a = wet ? .4 : Math.atan2(-c.x, -c.z);
      const tt = w.ground || w.sea ? (wet ? 'battleship' : 'land_dreadnought') : w.air ? 'sky_fortress' : 'apex_sub', t = s.spawn(1, tt, c.x + Math.sin(a) * (w.type === 'bomb' ? 120 : q), c.z + Math.cos(a) * (w.type === 'bomb' ? 120 : q), 1); t.def = {...t.def, weapons: [], speed: 0}; t.layer = s.layerOf(t); if (tt === 'apex_sub') t.layer = 'sub'; t.hp = 1e9; const h0 = t.hp;
      s.spawn(0, 'radar_tower', t.x + 30, t.z + 30, 1); s.updateVision(); const own = me.def; me.def = {...own, weapons: own.weapons.map((x, i) => i === wi ? x : {...x, range: 0, air: false, ground: false, sea: false, sub: false}), mainW: own.mainW}; if (d.kind === 'unit') s.order([me.id], {type: 'attack', target: t.id});
      s.log = []; s.detect = () => 2; if (w.manual) { s.teams[me.team].e = 1e6; s.order([me.id], {type: 'super', x: t.x, z: t.z}); } run(s, Math.max(14, Math.min(40, w.reload * 2 + 12))); ok(t.hp < h0, `${f} ${id} ${w.type}#${wi} damages ${tt} (shots ${s.log.filter(e => e.k === 'shot').length}, dist ${Math.hypot(me.x - t.x, me.z - t.z) | 0}/${w.range})`);
      for (const ev of s.log) if (ev.k === 'shot') { const v = [ev.from.x, ev.from.y, ev.to.x, ev.to.y, ev.to.z, ev.T, ev.g]; if (!v.every(Number.isFinite)) { ok(false, `${id} finite shot`); break; } }
      me.def = own; me.orders = []; s.kill(t, true); if (!me.alive) break;
    }
  }
}
// 3. amphibious tank: into the lake, under water, out again. Hover tank crosses too.
{
  const s = open('mirror_lake'), sea = waterAt(s, -6), h = s.w.starts[0], far = s.w.starts[1];
  for (const id of ['amphibious_tank', 'heavy_amphibious_tank', 'hover_tank', 'heavy_hover_tank']) { const u = s.spawn(0, id, h.x + 40, h.z, 1); let sub = 0; s.order([u.id], {type: 'move', x: sea.x, z: sea.z}); run(s, 170, () => { if (u.layer === 'sub') sub++; }); ok(Math.hypot(u.x - sea.x, u.z - sea.z) < 30, id + ' reaches the lake'); if (/amphib/.test(id)) ok(sub > 0 && u.y < -3, id + ' is submerged'); else ok(u.y >= 0, id + ' floats'); s.order([u.id], {type: 'move', x: h.x + 40, z: h.z}); run(s, 170); ok(u.y > 0 && Math.hypot(u.x - h.x, u.z - h.z) < 70, id + ' returns to land'); s.kill(u, true); }
}
// 4. shield, wall, mines, jammer, orbital sweep
{
  const s = open(), h = s.w.starts[0], g = s.spawn(0, 'shield_generator', h.x, h.z + 30, 1), b = s.spawn(0, 'solar_tracker', h.x + 20, h.z + 30, 1), k = s.spawn(1, 'long_cannon', h.x + 260, h.z + 30, 1); s.detect = () => 2; run(s, 30); ok(s.log.some(e => e.k === 'absorb'), 'shield absorbs shells'); ok(b.hp === b.def.hp, 'nothing under the dome is hurt'); g.sh = 5; run(s, 12); ok(s.log.some(e => e.k === 'shielddown'), 'shield can be shot down'); void k;
}
{
  const s = open(), h = s.w.starts[0]; for (const e of s.list) s.kill(e, true); s.spawn(0, 'solar_tracker', h.x - 60, h.z - 60, 1); s.spawn(1, 'solar_tracker', -h.x, -h.z, 1); const x = Math.round((h.x + 20) / 4) * 4; for (let z = -60; z <= 60; z += 4) { const w = s.spawn(0, 'wall_segment', x, Math.round((h.z + z) / 4) * 4, 1); void w; } const u = s.spawn(1, 'light_tank', h.x + 45, h.z, 1); u.def = {...u.def, weapons: [], armed: false}; s.order([u.id], {type: 'move', x: h.x - 20, z: h.z}); let thru = false; run(s, 5, () => { if (Math.abs(u.x - x) < 2 && Math.abs(u.z - h.z) < 55) thru = true; }); ok(!thru, 'walls stop vehicles');
}
{
  const s = open('mirror_lake'), c = waterAt(s, -6, 60), m = s.spawn(0, 'naval_mine_field', c.x, c.z, 1), u = s.spawn(1, 'builder_boat', c.x + 45, c.z, 1); ok(s.detect(1, m) === 0 || s.teams[1].sonar[s.cell(m.x, m.z)], 'mines are hidden'); s.order([u.id], {type: 'move', x: c.x - 45, z: c.z}); const hp = u.hp; run(s, 35); ok(u.hp < hp, 'mines hurt ships'); ok(m.charges < 6, 'mines are used up');
}
{
  const s = open(), h = s.w.starts[0], e = s.spawn(1, 'solar_tracker', h.x + 230, h.z, 1); s.spawn(0, 'radar_tower', h.x, h.z + 10, 1); s.updateVision(); ok(s.detect(0, e) === 1, 'radar shows a blip'); s.spawn(1, 'radar_jammer', h.x + 230, h.z + 20, 1); s.updateVision(); ok(s.detect(0, e) === 0, 'jammer hides it');
  s.spawn(0, 'orbital_network', h.x - 20, h.z, 1); const seen0 = s.teams[0].seen.reduce((a, b) => a + b, 0); run(s, 32); const n = s.teams[0].seen.reduce((a, b) => a + b, 0) / s.teams[0].seen.length; ok(n > .85, `orbital sweep covers the map (${(n * 100).toFixed(0)}%)`); void seen0;
}
// 5. strategic missiles: silo builds a round, launch, interception, doomsday
for (const [id, need] of [['missile_silo', 1], ['doomsday_silo', 3]]) for (const def of [0, need - 1, need]) {
  const s = open(), h = s.w.starts[0], e = s.w.starts[1], si = s.spawn(0, id, h.x, h.z + 30, 1), t = s.spawn(1, 'solar_tracker', e.x + 20, e.z + 20, 1), am = Array.from({length: def}, (_, i) => s.spawn(1, 'anti_missile', e.x - 30, e.z + (i - 1) * 24, 1)); for (const a of am) a.ammo = 4;
  run(s, si.def.weapons[0].stock.buildTime / 100 + 2); ok(si.ammo >= 1, id + ' builds its missile'); ok(s.launch(si.id, t.x, t.z), id + ' launches'); run(s, 75);
  ok(def === need ? t.alive && s.log.some(x => x.k === 'shotdown') : !t.alive, `${id} against ${def} batteries ${def === need ? 'is intercepted' : 'destroys the target'}`); if (def === need) ok(s.log.filter(x => x.k === 'intercept').length === need, `${id} takes ${need} interceptors`);
}
// 6. every builder builds, two helpers on one upgrade, repair, water structures by boat and sub
for (const f of ['a', 'v']) for (const id of Object.keys(DEFS).filter(i => D.getDef(i, f).builder)) {
  const s = open('mirror_lake', {f0: f, f1: 'a'}), d = D.getDef(id, f), sea = waterAt(s, -6), h = s.w.starts[0], c = d.sea ? sea : {x: h.x + 30, z: h.z}, u = s.spawn(0, id, c.x, c.z, 1); s.spawn(0, 'commander_t4', h.x - 30, h.z, 1); run(s, .1);
  const L = s.legalBuilds(u); ok(L.length > 3, `${id} has a build list (${L.length})`); const pickId = [d.sea ? 'sonar_station' : 'solar_tracker', d.sea ? 'advanced_sonar' : 'adv_solar', 'laser_turret'].find(x => L.includes(x)) || L[0], r = s.findSpot(0, pickId, c.x + 30, c.z, 200); ok(r, `${id} site for ${pickId}`); if (!r) continue; s.order([u.id], {type: 'build', id: pickId, x: r.x, z: r.z, yaw: 0}); run(s, 130); const b = s.list.find(e => e.type === pickId && e.alive); ok(b?.built === 1, `${f} ${id} builds ${pickId} (${b ? b.built.toFixed(2) : 'not started'})`);
  if (b) { b.hp *= .5; const hp = b.hp; s.order([u.id], {type: 'repair', target: b.id}); run(s, 8); ok(b.hp > hp, id + ' repairs'); }
}
{ const s = open(), h = s.w.starts[0], f = s.spawn(0, 'bot_lab_t1', h.x + 50, h.z, 1); s.level(f); const a = s.spawn(0, 'builder_bot', h.x + 25, h.z, 1), b = s.spawn(0, 'builder_vehicle', h.x + 25, h.z + 10, 1); s.startUpgrade(f.id); s.order([a.id, b.id], {type: 'repair', target: f.id}); run(s, 90); ok(f.type === 'bot_lab_t2', 'two helpers finish one upgrade'); }
{ const s = open(), h = s.w.starts[0], n = s.w.nodes.slice().sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0], m = s.spawn(0, 'metal_extractor', n.x, n.z, 1), e = s.spawn(0, 'adv_builder_vehicle', n.x + 25, n.z, 1); s.spawn(0, 'commander_t2', h.x, h.z + 20, 1); run(s, .1); s.order([e.id], {type: 'build', id: 'adv_metal_extractor', x: n.x, z: n.z}); run(s, 70); ok(m.type === 'adv_metal_extractor', 'engineer upgrades an extractor by building on it'); }
for (const f of ['a', 'v']) for (const [c, ok3] of [['commander_t1', false], ['commander_t2', false], ['commander_t3', true]]) { const s = open('greenvale', {f0: f}), h = s.w.starts[0]; s.spawn(0, c, h.x, h.z + 30, 1); run(s, .1); for (const b of ['builder_bot', 'adv_builder_bot', 'adv_builder_vehicle', 'adv_builder_plane', c]) { const e = s.spawn(0, b, h.x + 30, h.z, 1); const has = s.legalBuilds(e).includes('shield_generator'); ok(ok3 ? has || /^builder/.test(b) : !has, `${f} ${b} with ${c}: shield only at tier 3`); } }
{ const s = open(), h = s.w.starts[0], n = s.w.vents[0], e = s.spawn(0, 'builder_vehicle', n.x + 25, n.z, 1); run(s, .1); ok(s.legalBuilds(e).includes('steam_generator'), 'steam generator from the start'); const q = s.snapSpot(0, 'steam_generator', n.x + 6, n.z, 0); ok(q.ok && q.x === n.x, 'steam generator snaps to a vent'); ok(!s.canPlace(0, 'steam_generator', h.x, h.z).ok, 'steam generator only on a vent'); s.order([e.id], {type: 'build', id: 'steam_generator', x: n.x, z: n.z}); run(s, 60); const b = s.list.find(x => x.alive && x.type === 'steam_generator'); ok(b?.built === 1, 'steam generator is built'); if (b) { ok(Math.abs(T.E.ecoOutput?.(b.def, {onVent: true})?.e ?? 110) >= 100, 'steam energy'); s.spawn(0, 'commander_t2', h.x, h.z + 20, 1); const g = s.spawn(0, 'adv_builder_vehicle', n.x - 25, n.z, 1); run(s, .1); s.order([g.id], {type: 'build', id: 'geothermal_plant', x: n.x, z: n.z}); run(s, 160); ok(b.type === 'geothermal_plant' && b.built === 1, 'steam generator becomes a geothermal plant'); } }
// engine-dependent maths and Math.random stay out of the match (see dmath.js)
{ const fs = await import('node:fs'), dir = process.env.SRC || new URL('..', import.meta.url).pathname; for (const f of ['play_sim', 'play_land', 'play_path', 'play_ai', 'play_data', 'economy', 'play_world', 'map_defs', 'map_new', 'map_noise', 'map_nodes', 'maps']) { const l = fs.readFileSync(dir + '/' + f + '.js', 'utf8').split('\n'); ok(l.some(q => q.includes("from './dmath.js'")), f + ' uses dmath.js'); l.forEach((q, i) => { const c = q.replace(/\/\/.*$/, ''); ok(!c.includes('**'), `${f}.js:${i + 1} uses **, write sq(x) or Math.pow`); ok(!/^play_(land|path|ai|data)$|^economy$/.test(f) || !/Math\.random\(|performance\.now|Date\.now/.test(c), `${f}.js:${i + 1} uses Math.random or the clock, write sim.rnd()`); }); } }
console.log(fail ? `${fail} checks failed` : 'all rule checks passed'); process.exitCode = fail ? 1 : 0;
