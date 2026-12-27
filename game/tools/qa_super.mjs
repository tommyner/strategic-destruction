// commander: dives, builds under water, super attack only on order. node tools/simtest.mjs --script tools/qa_super.mjs
const {S, make, getDef = T.D.getDef} = T, ok = (c, t) => { console.log(c ? 'ok  ' : 'FAIL', t); if (!c) process.exitCode = 1; };
const run = (s, t) => { for (let i = 0; i < t * 20; i++) s.step(S.STEP); };
{
  const s = await make('greenvale', 1, {}), c = s.get(s.teams[0].commander), x = c.x, z = c.z; const T0 = s.teams[0];
  const d = getDef('commander_t1', 'a'); ok(d.super && d.maxRange === d.weapons[0].range, 'super attack is not part of the normal range ' + d.maxRange);
  const put = (id, dx) => s.spawn(1, id, x + dx, z), a = put('light_tank', 40), b = put('main_tank', 70); T0.e = 100; for (const q of [a, b]) q.hp = 1e5, q.def = {...q.def, hp: 1e5};
  run(s, 6); ok(!s.waves?.length && !s.cmds.length, 'never fires by itself'); T0.e = 100; ok(!(s.cmd(0, {k: 'order', ids: [c.id], o: {type: 'super', x: x + 70, z}}) && c.orders.length), 'refused without energy');
  T0.e = 2000; a.x = x + 40; b.x = x + 70; a.z = b.z = c.z; a.hp = b.hp = 1e5; const h = [a.hp, b.hp], own = s.spawn(0, 'light_tank', x + 25, c.z), oh = own.hp; s.cmd(0, {k: 'order', ids: [c.id], o: {type: 'super', x: x + 60, z: c.z}}); let e0 = T0.e, min = e0; for (let i = 0; i < 100; i++) { s.step(S.STEP); min = Math.min(min, T0.e); }
  ok(min < 700, 'costs energy: ' + Math.round(e0) + ' to ' + Math.round(min)); ok(h[0] - a.hp > 5000 || h[1] - b.hp > 5000, `burns what is in line: ${Math.round(h[0] - a.hp)} ${Math.round(h[1] - b.hp)}`); ok(own.hp >= oh * .5, 'spares its own');
}
for (const map of (process.env.MAPS || 'coral_atolls').split(',')) {
  const s = await make(map, 2, {sandbox: 0}), W = s.w, c = s.get(s.teams[0].commander), wet = (W.nodes || []).filter(n => s.ground(n.x, n.z) < -5).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)); s.sandbox = -1;
  console.log(map, 'wet deposits', wet.length); if (!wet.length) continue; const n = wet[0]; s.teams[0].m = 1000; s.teams[0].e = 2000;
  const bot = s.spawn(0, 'builder_bot', c.x + 12, c.z); ok(!s.canPlace(0, 'metal_extractor', n.x, n.z).ok, 'land extractor refused: ' + s.canPlace(0, 'metal_extractor', n.x, n.z).reason); s.dryOnly = true; ok(!s.canPlace(0, 'sea_extractor', n.x, n.z).ok, 'land builder refused: ' + s.canPlace(0, 'sea_extractor', n.x, n.z).reason); s.dryOnly = false;
  ok(s.canPlace(0, 'sea_extractor', n.x, n.z).ok, 'underwater extractor allowed ' + (s.canPlace(0, 'sea_extractor', n.x, n.z).reason || ''));
  s.cmd(0, {k: 'order', ids: [c.id], o: {type: 'build', id: 'sea_extractor', x: n.x, z: n.z}}); let sub = false; for (let t = 0; t < 240 && !s.list.some(e => e.type === 'sea_extractor' && e.built >= 1); t++) { run(s, 1); sub ||= c.layer === 'sub'; }
  const e = s.list.find(e => e.type === 'sea_extractor'); ok(e?.built >= 1, `commander builds it (${Math.round(Math.hypot(c.x - n.x, c.z - n.z))} m away, layer ${e?.layer}, y ${e?.y.toFixed(1)})`);
  const p = [[0, 0]]; let deep = null; for (let r = 20; r < 500 && !deep; r += 12) for (let k = 0; k < 16; k++) { const X = c.x + Math.cos(k * .39) * r, Z = c.z + Math.sin(k * .39) * r; if (s.inBounds(X, Z, 30) && s.ground(X, Z) < -9) { deep = [X, Z]; break; } }
  s.cmd(0, {k: 'group', ids: [c.id], type: 'move', x: deep[0], z: deep[1]}); for (let t = 0; t < 120; t++) { run(s, 1); sub ||= c.layer === 'sub'; } ok(sub, `commander goes under water: layer ${c.layer}, depth ${s.ground(c.x, c.z).toFixed(1)}, y ${c.y.toFixed(1)}`);
}
