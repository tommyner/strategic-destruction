// Guns must stand still without a target: every armed model of both sides, 30 s of idle drawing. Then: gun stays on the last target, ground fire, friendly fire, lasers.
// Run: node tools/fx_lab.mjs --script tools/qa_turret.mjs
const {match, D, E, THREE, V3, STEP} = L; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } else console.log('ok  ', m); }, wr = a => Math.atan2(Math.sin(a), Math.cos(a));
const m = match('greenvale', 'a'), S = m.sim, V = m.view, home = S.w.starts[0]; S.checkWin = () => {}; let n = 0; const moving = [];
// 1 models
for (const f of ['a', 'v']) for (const [id] of Object.entries(E.DEFS)) {
  const d = D.getDef(id, f); if (!d.weapons.length) continue; const p = m.bank.proto(id, f); if (!p.muzzles.length) continue; n++; let dev = 0, first = null;
  const st = {hold: true, fire: false, aim: d.armed && d.turreted && p.tur.length > 0, tr: .7, tp: .1, sec: -.6, walk: 0, idle: false};
  for (let t = 0; t < 30; t += .37) { st.t = t; m.bank.pose(p, st); const q = p.muzzles.filter(z => z.node >= 0).map(z => { const M = new THREE.Matrix4().copy(p.mats[z.node]); return [new V3(0, 0, 1).transformDirection(M), new V3(1, 0, 0).transformDirection(M)]; }); if (!first) first = q; else q.forEach((a, i) => { dev = Math.max(dev, a[0].angleTo(first[i][0]), a[1].angleTo(first[i][1])); }); }
  if (dev > (d.air || !d.turreted ? .2 : .06)) moving.push(`${f} ${id} ${dev.toFixed(2)}`);
}
ok(!moving.length, `${n} armed models keep their guns still (moving: ${moving.join(', ') || 'none'})`);
// 2 aim memory
const run = (s, fn) => { for (let i = 0; i < s / STEP; i++) { S.teams[0].e = S.teams[1].e = 1e6; S.step(STEP); fn?.(); S.events = []; } };
for (const e of [...S.list]) S.kill(e, true); S.detect = () => 2; S.features.clear();
let P = null; for (let r = 0; r < 400 && !P; r += 20) for (let a = 0; a < 6.2; a += .4) { const x = home.x + Math.cos(a) * r, z = home.z + Math.sin(a) * r; let lo = 99, hi = -99; for (let i = -140; i <= 140; i += 20) for (let j = -140; j <= 140; j += 20) { const h = S.ground(x + i, z + j); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (lo > .5 && hi - lo < 14) { P = {x, z}; break; } } P ||= home;
const put = (t, id, dx, dz) => S.spawn(t, id, P.x + dx, P.z + dz, 1), clear = () => { for (const e of [...S.list]) S.kill(e, true); S.list = S.list.filter(e => e.alive); S.pending = []; S.events = []; S.features.clear(); };
for (const id of ['cannon_turret', 'laser_turret', 'main_tank', 'beam_tank']) {
  clear(); const e = put(0, id, 0, 0), t = put(1, 'metal_storage', 70, 30); run(6); const want = Math.atan2(t.x - e.x, t.z - e.z); S.kill(t, true); let turn = 0, last = e.tr + e.yaw; run(40, () => { turn += Math.abs(wr(e.tr + e.yaw - last)); last = e.tr + e.yaw; });
  ok(Math.abs(wr(e.tr + e.yaw - want)) < .12 && turn < .1, `${id} stays on its last target for 40 s (off ${wr(e.tr + e.yaw - want).toFixed(3)} rad, turned ${turn.toFixed(3)})`);
}
{ clear(); const e = put(0, 'main_tank', 0, 0), t = put(1, 'metal_storage', 70, 0); run(5); S.kill(t, true); const w = e.tr + e.yaw; S.order([e.id], {type: 'move', x: P.x, z: P.z + 60}); run(5); ok(Math.abs(wr(e.tr + e.yaw - w)) < .15, 'tank gun keeps its direction while it drives off'); for (let k = 0; k < 8; k++) S.order([e.id], {type: 'move', x: P.x, z: P.z + (k & 1 ? 60 : -60)}, true); run(30); ok(Math.abs(e.tr) < .1, `after 20 s of driving it is at the front (${e.tr.toFixed(2)})`); }
// 3 ground fire
for (const [id, r] of [['main_tank', 200], ['artillery_vehicle', 220], ['cannon_turret', 80], ['laser_bot', 120], ['laser_gunship', 160], ['bomber', 120], ['light_gunship', 120], ['mortar_battery', 130]]) {
  clear(); const e = put(0, id, 0, 0); let shots = 0, worst = 0; const em = S.emit; S.emit = ev => { if (ev.k === 'shot' && ev.src === e.id) { shots++; worst = Math.max(worst, Math.hypot(ev.to.x - P.x - r * .8, ev.to.z - P.z - r * .6)); } em.call(S, ev); };
  S.order([e.id], {type: 'ground', x: P.x + r * .8, z: P.z + r * .6}); run(45); const a = shots; run(30); const b = shots - a; S.order([e.id], {type: 'stop'}); run(3); const c = shots; run(15); S.emit = em; ok(a > 0 && b > 0 && shots === c && worst < 40, `${id} fires at a place ${r} m away: ${a} shots, then ${b}, after stop ${shots - c}, widest miss ${worst.toFixed(0)} m`); }
{ clear(); const e = put(0, 'cannon_turret', 0, 0); S.events = []; S.order([e.id], {type: 'ground', x: P.x + 900, z: P.z}); ok(S.events.some(v => v.k === 'msg' && /out of range/.test(v.text)) && !e.spot, 'turret says out of range: ' + S.events.find(v => v.k === 'msg')?.text); }
// 4 friendly fire
for (const ff of [true, false]) { S.ff = ff; clear(); const e = put(0, 'artillery_vehicle', 0, 0), o = put(0, 'light_tank', 120, 0); S.order([e.id], {type: 'ground', x: o.x, z: o.z}); run(40); ok(ff === (o.hp < o.def.hp), `friendly fire ${ff ? 'on' : 'off'}: own tank in the blast at ${Math.round(o.hp)}/${o.def.hp}`); }
S.ff = true; { clear(); const e = put(0, 'main_tank', 0, 0), o = put(0, 'metal_storage', 60, 0); S.order([e.id], {type: 'attack', target: o.id, force: true}); run(12); ok(o.hp < o.def.hp, 'forced attack on an own building'); S.order([e.id], {type: 'attack', target: o.id}); ok(e.orders[0]?.force, 'without force own things are refused'); }
{ for (const ai of [false, true]) { S.careful.clear(); if (ai) S.careful.add(0); clear(); const e = put(0, 'artillery_vehicle', 0, 0), t = put(1, 'scout_car', 120, 0), o = put(0, 'heavy_tank', 128, 0); o.def = {...o.def, weapons: [], armed: false}; t.def = {...t.def, weapons: [], armed: false, hp: 1e6, speed: 0}; t.hp = 1e6; run(25); ok(ai === (o.hp >= o.def.hp), `${ai ? 'AI holds its fire' : 'player gun fires anyway'} when own tank is beside the target (${Math.round(o.hp)}/${o.def.hp})`); } S.careful.clear(); }
// 5 lasers: single target and crowd, against the usual unit for the same metal
const duel = (a, na, b, nb) => { clear(); const A = [], B = []; for (let i = 0; i < na; i++) A.push(put(0, a, -55 - (i / 6 | 0) * 9, (i % 6 - 2.5) * 11)); for (let i = 0; i < nb; i++) B.push(put(1, b, 55 + (i / 6 | 0) * 9, (i % 6 - 2.5) * 11)); S.order(A.map(e => e.id), {type: 'fight', x: P.x + 50, z: P.z}); S.order(B.map(e => e.id), {type: 'fight', x: P.x - 50, z: P.z}); let t = 0; while (t < 150 && A.some(e => e.alive) && B.some(e => e.alive)) { run(1); t++; } const v = l => l.reduce((s, e) => s + (e.alive ? e.hp / e.def.hp : 0), 0) / l.length; return `${na} ${a} ${(v(A) * 100).toFixed(0)}% : ${(v(B) * 100).toFixed(0)}% ${nb} ${b} (${t} s)`; };
for (const q of [['laser_buggy', 10, 'light_tank', 9], ['laser_buggy', 10, 'assault_bot', 16], ['laser_bot', 6, 'main_tank', 7], ['laser_bot', 6, 'assault_bot', 32], ['beam_tank', 1, 'super_tank', 1], ['beam_tank', 1, 'main_tank', 11], ['beam_tank', 1, 'assault_bot', 48]]) console.log('duel', duel(...q));
console.log(bad ? `${bad} FAILED` : 'ALL OK'); process.exitCode = bad ? 1 : 0;
