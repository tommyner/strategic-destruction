// Rule checks for assisting and the power switch. Run: node tools/simtest.mjs --script tools/controltest.mjs   (exit code 1 when something fails)
const {D, E, make} = T, DEFS = E.DEFS, STEP = T.S.STEP; let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else if (process.env.V) console.log('ok  ', m); };
const open = (f = 'a', map = 'greenvale') => { const s = make(map, 7, {mode: 'annihilation', f0: f, f1: f === 'a' ? 'v' : 'a'}); s.checkWin = () => {}; s.log = []; for (const e of [...s.list]) s.kill(e, true); s.list = []; return s; };
const run = (s, sec, each, rich = true) => { for (let i = 0, n = Math.round(sec / STEP); i < n; i++) { if (rich) for (const t of s.teams) { t.m = 900; t.e = 900; } s.step(STEP); s.log.push(...s.events); s.events = []; if (each?.(s) === true) return true; } return false; };
const waterAt = (s, d, r = 40) => { for (const [k, q] of [[1, 1], [.7, .7], [.5, .5], [.4, .3]]) { const w = findWater(s, d * k, r * q); if (w) return w; } return null; };
const findWater = (s, d, r) => { const w = s.w; let best = null, bh = 0; for (let j = 4; j < 60; j++) for (let i = 4; i < 60; i++) { const x = w.x0 + i / 64 * w.size, z = w.z0 + j / 64 * w.size; let mx = -99; for (let a = 0; a < 6.28; a += .5) mx = Math.max(mx, s.ground(x + Math.cos(a) * r, z + Math.sin(a) * r)); if (mx < d && s.ground(x, z) < bh) { bh = s.ground(x, z); best = {x, z}; } } return best; };
const builders = Object.keys(DEFS).filter(id => D.getDef(id, 'a')?.builder);
console.log('builder types', builders.join(' '));
// 1. every builder type assists a commander: joins the building, then the next one, and the beams stop when the work is done
for (const f of ['a', 'v']) for (const id of builders) {
  const d = D.getDef(id, f), wet = d.sea, s = open(f, wet ? 'mirror_lake' : 'greenvale'), c = wet ? waterAt(s, -6, 60) : s.w.starts[0];
  const lead = s.spawn(0, wet ? 'builder_boat' : 'commander_t1', c.x, c.z), e = s.spawn(0, id, c.x + 34, c.z + 6); if (lead.def.weapons) lead.def = {...lead.def, buildPower: 30};
  const bid = wet ? 'tidal_generator' : 'solar_tracker', p = s.findSpot(0, bid, c.x, c.z - 20, 120), q = p && s.findSpot(0, bid, c.x + 30, c.z + 40, 120, 0, 10, r => Math.hypot(r.x - p.x, r.z - p.z) > 25); ok(p && q, `${f} ${id} sites`); if (!p || !q) continue;
  s.order([lead.id], {type: 'build', id: bid, x: p.x, z: p.z}); s.order([lead.id], {type: 'build', id: bid, x: q.x, z: q.z}, true); s.order([e.id], {type: 'assist', target: lead.id});
  run(s, .1); ok(s.log.some(v => v.k === 'assist' && v.ids.includes(e.id) && v.team === 0), `${f} ${id} assist event`);
  const done = new Set(); run(s, 90, () => { if (e.nanoOn && e.nanoT) done.add(e.nanoT); return !lead.orders.length; }); run(s, .3);
  ok(done.size === 2, `${f} ${id} joined both sites (${done.size})`); ok(!lead.orders.length, `${f} ${id} work finished`); ok(!e.nanoOn && e.orders[0]?.type === 'assist', `${f} ${id} beams off, still assisting`);
  s.order([lead.id], {type: 'move', x: c.x + 0, z: c.z + (wet ? 30 : 90)}); run(s, 25); ok(s.dist(e, lead) < 75, `${f} ${id} follows (${s.dist(e, lead) | 0})`);
}
// 2. assist a factory, an upgrade, a reclaim, a repair, a chain and a loop
{
  const s = open(), c = s.w.starts[0], r = s.findSpot(0, 'bot_lab_t1', c.x, c.z, 200), lab = s.spawn(0, 'bot_lab_t1', r.x, r.z), a = s.spawn(0, 'builder_bot', r.x + 24, r.z + 4), b = s.spawn(0, 'builder_vehicle', r.x + 30, r.z - 8), z = s.spawn(0, 'builder_plane', r.x - 30, r.z);
  const time = n => { lab.queue = []; if (lab.prod) s.scrapProd(lab); lab.queue = ['assault_bot']; let t0 = s.t; run(s, 90, () => s.log.some(v => v.k === 'done' && v.type === 'assault_bot')); s.log = []; return s.t - t0; };
  for (const e of [a, b, z]) { e.orders = [{type: 'move', x: e.x, z: e.z - 60}]; } run(s, 8); for (const e of [a, b, z]) s.order([e.id], {type: 'move', x: e.x, z: e.z - 200}); const t1 = time(); s.order([a.id, b.id, z.id], {type: 'assist', target: lab.id}); run(s, 40); const t2 = time(); ok(t2 < t1 * .8, `helpers speed a factory up (${t1.toFixed(1)} -> ${t2.toFixed(1)} s)`);
  ok(a.orders[0]?.type === 'assist', 'keeps assisting the factory between units');
  s.startUpgrade(lab.id); run(s, 5); ok(a.work === lab.id && a.nanoOn, 'joins the factory upgrade'); const up = lab.upgrade; ok(up?.rate > 0, 'upgrade rate known'); s.cancelUpgrade(lab.id);
  const cmd = s.spawn(0, 'commander_t1', r.x + 60, r.z + 60); s.order([a.id], {type: 'assist', target: cmd.id}); s.order([b.id], {type: 'assist', target: a.id}); run(s, 12); s.startUpgrade(cmd.id); run(s, 25); ok(a.nanoT === cmd.id && a.nanoOn, 'joins a commander upgrade'); ok(b.nanoT === cmd.id && b.nanoOn, 'a helper of a helper joins too'); s.cancelUpgrade(cmd.id);
  const f = s.addFeature({kind: 'wreck', x: cmd.x + 20, z: cmd.z + 10, m: 900, e: 0, r: 4, src: 'light_tank', f: 'a', size: 6}); s.order([cmd.id], {type: 'reclaim', fid: f.id}); run(s, 8); ok(a.nanoOn && a.nanoF === f.id && b.nanoF === f.id, 'joins a reclaim'); s.features.delete(f.id); run(s, .2); ok(!a.nanoOn, 'beam stops when the wreck is gone');
  const wall = s.spawn(0, 'solar_tracker', cmd.x + 20, cmd.z - 20); wall.hp = 20; wall.def = {...wall.def, hp: 50000}; s.order([cmd.id], {type: 'repair', target: wall.id}); run(s, 8); ok(a.nanoOn && a.nanoT === wall.id, 'joins a repair'); s.order([cmd.id], {type: 'reclaim', target: wall.id}); run(s, 1); ok(b.nanoT === wall.id && b.nanoOn, 'joins recycling');
  s.order([cmd.id], {type: 'stop'}); s.kill(wall, true); s.order([a.id], {type: 'assist', target: b.id}); run(s, .5); ok(!(a.orders[0] && b.orders[0]), 'two builders never wait for each other');
  s.order([a.id], {type: 'assist', target: a.id}); ok(a.orders[0]?.target !== a.id, 'no self assist'); const tank = s.spawn(0, 'light_tank', cmd.x, cmd.z + 40); s.order([tank.id], {type: 'assist', target: cmd.id}); ok(!tank.orders.length, 'tanks cannot assist');
  s.order([a.id, b.id, z.id, cmd.id], {type: 'stop'}); const site = s.spawn(0, 'solar_tracker', a.x + 40, a.z, 0); run(s, 30); ok(site.built >= 1, 'idle builders finish a site nearby by themselves');
}
// 3. moving away, no resources and a kill stop the beams
{
  const s = open('v'), c = s.w.starts[0], e = s.spawn(0, 'builder_vehicle', c.x, c.z), p = s.findSpot(0, 'fusion_reactor', c.x, c.z, 150), t = s.spawn(0, 'fusion_reactor', p.x, p.z, 0); s.order([e.id], {type: 'repair', target: t.id}); run(s, 20); ok(e.nanoOn, 'builds');
  s.teams[0].m = 0; s.teams[0].e = 0; run(s, 1, () => { s.teams[0].m = 0; s.teams[0].e = 0; }, false); ok(!e.nanoOn, 'no beam without resources'); run(s, 1); ok(e.nanoOn, 'beam is back'); s.order([e.id], {type: 'move', x: c.x, z: c.z + 90}); run(s, .15); ok(!e.nanoOn, 'no beam while leaving');
}
// 4. power switch
for (const f of ['a', 'v']) {
  const s = open(f, 'mirror_lake'), land = s.w.starts[0], sea = waterAt(s, -5), T0 = s.teams[0], sw = [];
  for (const [id, d0] of Object.entries(DEFS)) {
    const d = D.getDef(id, f); if (d.kind !== 'building') continue; for (const e of [...s.list]) s.kill(e, true); s.list = []; const c = d.placement === 'water' ? sea : land, e = s.spawn(0, id, c.x, c.z); e.yieldF = 1; s.env.sunElev = 1; if (!s.canSwitch(e)) { ok(!s.setPower([e.id], false), id + ' has no switch'); continue; } sw.push(id);
    s.env.day = .5; run(s, 3); const m1 = T0.mIn, e1 = T0.eIn, u1 = T0.up, cell = s.cell(e.x, e.z), far = [T0.radar, T0.sonar, T0.jam].map(a => a.reduce((x, y) => x + y, 0)); s.log = [];
    ok(s.setPower([e.id], false) === 1 && s.setPower([e.id], false) === 0, id + ' switches off once'); run(s, 1); ok(s.log.some(v => v.k === 'power' && v.id === e.id && v.on === false && v.team === 0), id + ' event');
    ok(T0.mIn === 0 && T0.eIn === 0 && T0.up === 0, `${id} off: no income, no upkeep`); ok([T0.radar, T0.sonar, T0.jam].every(a => a.every(q => !q)) && !T0.fullRadar && !T0.fullSonar && !s.shields.length, id + ' off: no function'); ok(e.fm === 0 && e.fe === 0 && e.fu === 0, id + ' panel shows zero');
    s.setPower([e.id], true); run(s, .5); ok(T0.mIn === 0 && T0.up === 0, id + ' needs a moment to start'); run(s, 3); ok(Math.abs(T0.mIn - m1) <= m1 * .1 + .01 && T0.up === u1 && (d.wind || (T0.eIn > 0) === (e1 > 0)), `${id} back on (${T0.mIn.toFixed(2)}/${m1.toFixed(2)} metal, ${T0.eIn.toFixed(1)}/${e1.toFixed(1)} energy)`); ok([T0.radar, T0.sonar, T0.jam].map(a => a.reduce((x, y) => x + y, 0)).every((q, i) => q === far[i]), id + ' function is back');
  }
  if (f === 'a') console.log('switchable', sw.join(' '));
  const s2 = open(f), h = s2.w.starts[0], mk = [0, 1, 2].map(i => s2.spawn(1, 'metal_maker', h.x + i * 14, h.z)); s2.spawn(1, 'energy_storage', h.x, h.z + 30); s2.teams[1].e = 20; const step = () => { s2.step(STEP); s2.autoPower(1); }; for (let i = 0; i < 100; i++) step(); ok(mk.every(e => e.off), 'AI helper switches makers off when energy is short'); for (let i = 0; i < 400; i++) { s2.teams[1].e = s2.teams[1].eMax; step(); } ok(mk.every(e => !e.off), 'and on again');
}
// 5. the owner removes his own things
for (const f of ['a', 'v']) {
  const s = open(f), c = s.w.starts[0], T0 = s.teams[0], cmd = s.spawn(0, 'commander_t1', c.x, c.z), at = (id, r = 160) => { const q = s.findSpot(0, id, c.x, c.z, r); const e = s.spawn(0, id, q.x, q.z); s.level(e); return e; }, cellsFree = e => s.canPlace(0, e.type, e.x, e.z, e.yaw).ok, wrecks = () => [...s.features.values()].filter(q => q.kind === 'wreck').length;
  let b = at('solar_tracker'); const w0 = wrecks(), walk = () => s.nav.okAt('land', b.x, b.z); ok(!walk() && !cellsFree(b), f + ' ground taken'); ok(s.destroy([b.id]) === 1 && s.log.concat(s.events).some(v => v.k === 'destroy' && v.on && v.team === 0), f + ' destroy event'); ok(cellsFree(b), f + ' can be planned on during the countdown');
  run(s, 2.8); ok(b.alive, f + ' still there after 2.8 s'); run(s, .4); ok(!b.alive && walk() && wrecks() === w0 && cellsFree(b), f + ' gone after 3 s, free ground, no wreck');
  b = at('solar_tracker'); s.destroy([b.id]); run(s, 1); s.destroy([b.id], false); run(s, 4); ok(b.alive, f + ' cancel'); s.destroy([b.id]); s.order([b.id], {type: 'stop'}); run(s, 4); ok(b.alive, f + ' Stop cancels');
  ok(s.destroy([cmd.id]) === 0 && !cmd.doom, f + ' commander refused'); ok(s.destroy([b.id], true, 1) === 0, f + ' not for the other side');
  b = at('fusion_reactor'); b.built = .5; T0.m = 100; T0.mMax = 1e5; s.destroy([b.id]); ok(!b.alive && Math.abs(T0.m - 100 - b.def.cost.m * .5) < 1, f + ' unfinished: gone at once with refund');
  const lab = at('bot_lab_t1', 260); lab.queue = ['assault_bot', 'assault_bot']; run(s, 3); const pr = s.get(lab.prod); ok(!!pr, f + ' factory works'); s.destroy([lab.id]); run(s, 3.3); ok(!lab.alive && !s.list.some(q => q.alive && q.def.kind === 'unit' && q.built < 1), f + ' factory with queue');
  const lab2 = at('bot_lab_t1', 260); s.startUpgrade(lab2.id); lab2.upgrade.p = .5; s.destroy([lab2.id]); let got = 0, last = 0; run(s, 3.3, () => { T0.mMax = 1e6; if (lab2.alive) last = T0.m; else if (!got) got = T0.m - last; }, false); ok(!lab2.alive && got > 50, `${f} upgrade cancelled with refund (${got | 0})`);
  const wl = [0, 1, 2, 3, 4].map(i => s.spawn(0, 'wall_segment', c.x + 60 + i * 4, c.z + 40)); ok(s.destroy(wl.map(e => e.id)) === 5, f + ' wall row'); run(s, 3.2); ok(wl.every(e => !e.alive && s.nav.okAt('land', e.x, e.z)), f + ' wall row gone');
  b = at('solar_tracker'); const nb = s.spawn(0, 'solar_tracker', b.x + 9, b.z); s.destroy([b.id]); run(s, 4); ok(nb.alive && nb.hp === nb.def.hp, f + ' neighbour unharmed');
  for (const ff of [true, false]) { s.ff = ff; const r = at('fusion_reactor', 300), n = s.spawn(0, 'metal_storage', r.x + 13, r.z); s.destroy([r.id]); run(s, 4); ok(ff ? !n.alive || n.hp < n.def.hp : n.hp === n.def.hp, `${f} reactor blast, friendly fire ${ff}`); if (n.alive) s.kill(n, true); } s.ff = true;
  // plan on the spot during the countdown
  b = at('solar_tracker'); const e = s.spawn(0, 'builder_bot', b.x + 16, b.z); s.destroy([b.id]); s.order([e.id], {type: 'build', id: 'wind_turbine', x: b.x, z: b.z}); run(s, 60, () => s.list.some(q => q.alive && q.type === 'wind_turbine' && q.built >= 1)); ok(s.list.some(q => q.alive && q.type === 'wind_turbine' && Math.hypot(q.x - b.x, q.z - b.z) < 1), f + ' new building on the spot, begun during the countdown');
  // dismantling: all the metal within a minute, a part later; many buildings at once; a new plan on top
  const val = (age, w) => { const q = at('metal_storage', 260); q.doneT = s.t - age; const v = s.scrapValue(q); ok(Math.abs(v - w * q.def.cost.m) < 1, `${f} value after ${age} s: ${v | 0}`); return q; }; const n1 = val(10, 1), n2 = val(100, s.recycleFrac(0)), m0 = wrecks(); s.log = []; let gain = 0; ok(s.dismantle([n1.id, n2.id]) === 2, f + ' dismantle two'); run(s, 120, () => { for (const v of s.log.splice(0)) if (v.k === 'gain') gain += v.m; return !n1.alive && !n2.alive; }); ok(!n1.alive && !n2.alive && wrecks() === m0 && Math.abs(gain - n1.def.cost.m * (1 + s.recycleFrac(0))) < 3, `${f} metal back ${gain | 0}`);
  const g = at('metal_storage'); s.dismantle([g.id], [e.id]); run(s, .1); s.order([e.id], {type: 'build', id: 'metal_maker', x: g.x, z: g.z}); run(s, 160, () => s.list.some(q => q.alive && q.type === 'metal_maker' && q.built >= 1)); ok(!g.alive && s.list.some(q => q.alive && q.type === 'metal_maker' && Math.hypot(q.x - g.x, q.z - g.z) < 1), f + ' replaced while being dismantled');
  // one spot ordered five times, by two builders: one building. A planned one can be taken back
  for (const q of [...s.list]) if (q.type === 'wind_turbine') s.kill(q, true); const p = s.findSpot(0, 'wind_turbine', c.x, c.z, 160), e2 = s.spawn(0, 'builder_bot', p.x + 14, p.z); for (let i = 0; i < 5; i++) s.order([e.id, e2.id], {type: 'build', id: 'wind_turbine', x: p.x, z: p.z}, i > 0); run(s, 90, () => !e.orders.length && !e2.orders.length); const cnt = s.list.filter(q => q.alive && q.type === 'wind_turbine').length; ok(cnt === 1, `${f} five orders for one spot: ${cnt} building`);
  const p2 = s.findSpot(0, 'wind_turbine', c.x, c.z, 160); s.order([e.id], {type: 'move', x: e.x + 40, z: e.z}); s.order([e.id], {type: 'build', id: 'wind_turbine', x: p2.x, z: p2.z}, true); ok(s.plans(0).length === 1 && s.unplan(0, p2.x + 1, p2.z)?.id === 'wind_turbine' && !s.plans(0).length && e.orders.length === 1, f + ' planned building removed');
}
// 6. patrol: a route of three points for a group; a builder repairs on the way
for (const [f, ty] of [['a', 'light_tank'], ['v', 'light_tank'], ['a', 'builder_bot'], ['v', 'light_gunship'], ['a', 'fighter']]) {
  const s = open(f), c = s.w.starts[0], kx = Math.sign(-c.x) * 100, kz = Math.sign(-c.z) * 100, us = [0, 1, 2].map(i => s.spawn(0, ty, c.x + i * 9, c.z)), ids = us.map(e => e.id), W = [[c.x + kx, c.z], [c.x + kx, c.z + kz], [c.x, c.z + kz]]; W.forEach((p, i) => s.addPatrol(ids, p[0], p[1], i === 0)); ok(us.every(e => e.orders.length === 1 && e.orders[0].pts.length === 3), `${f} ${ty} one route of three`);
  let b = null; if (us[0].def.builder) { b = s.spawn(0, 'solar_tracker', W[0][0] + 12, W[0][1] + kz * .3); b.hp *= .3; } const legs = us.map(() => 0), L = us.map(() => 0); run(s, 150, () => us.forEach((e, i) => { const q = e.orders[0]?.leg; if (q !== L[i]) { L[i] = q; legs[i]++; } })); ok(legs.every(n => n >= 4), `${f} ${ty} walks the route (${legs})`); if (b) ok(b.hp > b.def.hp * .8, 'repairs along the way');
}
console.log(fail ? `${fail} FAILED` : 'CONTROL RULES OK'); process.exitCode = fail ? 1 : 0;
