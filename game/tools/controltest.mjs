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
    s.setPower([e.id], true); run(s, .5); ok(T0.mIn === 0 && T0.up === 0, id + ' needs a moment to start'); run(s, 3); ok(Math.abs(T0.mIn - m1) <= m1 * .1 + .01 && T0.up === u1 && (T0.eIn > 0) === (e1 > 0), `${id} back on (${T0.mIn.toFixed(2)}/${m1.toFixed(2)} metal, ${T0.eIn.toFixed(1)}/${e1.toFixed(1)} energy)`); ok([T0.radar, T0.sonar, T0.jam].map(a => a.reduce((x, y) => x + y, 0)).every((q, i) => q === far[i]), id + ' function is back');
  }
  if (f === 'a') console.log('switchable', sw.join(' '));
  const s2 = open(f), h = s2.w.starts[0], mk = [0, 1, 2].map(i => s2.spawn(1, 'metal_maker', h.x + i * 14, h.z)); s2.spawn(1, 'energy_storage', h.x, h.z + 30); s2.teams[1].e = 20; const step = () => { s2.step(STEP); s2.autoPower(1); }; for (let i = 0; i < 100; i++) step(); ok(mk.every(e => e.off), 'AI helper switches makers off when energy is short'); for (let i = 0; i < 400; i++) { s2.teams[1].e = s2.teams[1].eMax; step(); } ok(mk.every(e => !e.off), 'and on again');
}
console.log(fail ? `${fail} FAILED` : 'CONTROL RULES OK'); process.exitCode = fail ? 1 : 0;
