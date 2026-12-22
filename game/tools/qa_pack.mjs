// TESTER: checklist 1-3 headless. 60 buildings packed as tightly as the player path allows, overlaps, ground change, units trapped. node tools/simtest.mjs --script tools/qa_pack.mjs [MAP env]
const {make, D} = T, STEP = T.S.STEP;
const IDS = ['solar_tracker', 'wind_turbine', 'bot_lab_t1', 'mg_turret', 'metal_maker', 'tank_factory_t1', 'energy_storage', 'radar_tower', 'airfield_t1', 'cannon_turret', 'solar_tracker', 'metal_storage'];
for (const map of (process.env.MAP || 'greenvale,plated_expanse,frostspine,coral_atolls,red_mesa').split(',')) {
  const s = make(map, 5, {mode: 'annihilation'}); s.checkWin = () => {}; const c = s.w.starts[0], G0 = new Map(), key = (x, z) => x + ',' + z; for (let i = -100; i <= 100; i += 4) for (let j = -100; j <= 100; j += 4) G0.set(key(i, j), s.ground(c.x + i, c.z + j));
  const why = {}, placed = []; let moved = 0, maxMove = 0, tries = 0, ms = 0;
  for (let k = 0; k < 60; k++) {
    const id = IDS[k % IDS.length], tx = c.x + 25 + (k % 8) * 13, tz = c.z - 45 + (k / 8 | 0) * 13; tries++; const t0 = performance.now(); let r = s.snapSpot ? s.snapSpot(0, id, tx, tz, 0) : s.canPlace(0, id, tx, tz, 0); ms += performance.now() - t0;
    if (!r?.ok) { why[id + ': ' + r?.reason] = (why[id + ': ' + r?.reason] || 0) + 1; continue; }
    const d = Math.hypot(r.x - tx, r.z - tz); moved += d; maxMove = Math.max(maxMove, d); const b = s.spawn(0, id, r.x, r.z, 1); s.markBuilding(b, -1); b.yaw = r.yaw || 0; if (r.fit) b.fit = r.fit; s.markBuilding(b, 1); s.level(b); placed.push(b);
  }
  let ov = 0, ex = ''; for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) { const a = placed[i], b = placed[j], A = s.fp(a), B = s.fp(b); if (Math.abs(a.x - b.x) < (A[0] + B[0]) / 2 - .1 && Math.abs(a.z - b.z) < (A[1] + B[1]) / 2 - .1) { ov++; ex ||= `${a.type} x ${b.type}`; } }
  let sink = 0, rise = 0; for (const [k, h] of G0) { const [i, j] = k.split(',').map(Number), q = s.ground(c.x + i, c.z + j) - h; sink = Math.min(sink, q); rise = Math.max(rise, q); }
  const fl = placed.map(b => { const [w, d] = s.fp(b); let m = 0; for (const [u, v] of [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]]) m = Math.max(m, Math.abs(b.y - Math.max(0, s.ground(b.x + u * w, b.z + v * d)))); return [m, b.type]; }).sort((a, b) => b[0] - a[0])[0];
  for (const f of placed.filter(b => b.def.factory)) for (let q = 0; q < 2; q++) s.queueUnit(f.id, f.def.produces[1]); for (let i = 0; i < 90 / STEP; i++) { s.teams[0].m = 1e5; s.teams[0].e = 1e6; for (const e of placed) if (!e.def._s) e.def = {...e.def, _s: 1, storage: {m: 1e5, e: 1e6}}; s.step(STEP); s.events = []; }
  const us = s.list.filter(e => e.team === 0 && e.def.kind === 'unit' && e.built >= 1 && !e.def.commander && !e.def.air), t = {x: c.x - 60, z: c.z + 90}; for (const u of us) s.order([u.id], {type: 'move', x: t.x, z: t.z}); for (let i = 0; i < 60 / STEP; i++) { s.step(STEP); s.events = []; } const trapped = us.filter(u => Math.hypot(u.x - t.x, u.z - t.z) > 60);
  console.log(`${map}: placed ${placed.length}/60, shift mean ${(moved / placed.length).toFixed(1)} max ${maxMove.toFixed(0)}, ${(ms / tries).toFixed(1)} ms each, overlaps ${ov} ${ex}, ground sink ${sink.toFixed(1)} rise ${rise.toFixed(1)}, corner gap ${fl[0].toFixed(1)} ${fl[1]}, units out ${us.length - trapped.length}/${us.length}, refused ${JSON.stringify(why)}`);
}
