// Sonar reveal and satellite scan. node tools/simtest.mjs --script tools/qa_scan.mjs
const {make} = T, STEP = T.S.STEP; let fail = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) fail++; };
const open = map => { const s = make(map, 7, {mode: 'annihilation'}); s.checkWin = () => {}; for (const e of s.list) s.kill(e, true); s.list = []; const ec = s.economy.bind(s); s.economy = dt => { ec(dt); for (const t of s.teams) { t.m = 9e5; t.e = 9e5; } }; for (const t of s.teams) t.e = 9e5; return s; };
const run = (s, sec) => { for (let i = 0; i < sec / STEP; i++) { s.step(STEP); s.events = []; } };
const deep = s => { for (let j = 3; j < 29; j++) for (let i = 3; i < 29; i++) { const x = s.w.x0 + i / 32 * s.w.size, z = s.w.z0 + j / 32 * s.w.size; let o = true; for (let a = -1; a <= 1; a += .25) for (let b = -1; b <= 1; b += .25) if (s.ground(x + a * 70, z + b * 70) > -6) o = false; if (o) return {x, z}; } };
const put = (s, t, id, x, z) => { const b = s.spawn(t, id, x, z, 1); if (b.def.kind === 'building') s.level(b); return b; };
{ const s = open('coral_atolls'), p = deep(s);
  for (const [id, near, far] of [['coastal_sonar', 140, 250], ['sonar_boat', 190, 340], ['sonar_plane', 220, 380], ['sonar_vehicle', 180, 330], ['advanced_sonar', 250, 400]]) {
    const w = put(s, 0, id, p.x, p.z), a = put(s, 1, 'nuclear_sub', p.x + near, p.z), b = put(s, 1, 'attack_sub', p.x + far, p.z); s.updateVision(); w.x = p.x; w.z = p.z;
    ok(s.detect(0, a) === 2, `${id}: a still nuclear submarine at ${near} m is seen in full`); ok(s.detect(0, b) === 1, `${id}: a submarine at ${far} m is a dot (${s.detect(0, b)})`); for (const q of [w, a, b]) s.kill(q, true); s.list = []; }
}
{ const s = open('coral_atolls'), p = deep(s), h = s.w.starts[0], r = s.findSpot(0, 'orbital_network', h.x, h.z, 400), u = put(s, 0, 'orbital_network', r.x, r.z), y = put(s, 1, 'sub_yard_t1', p.x, p.z), n = put(s, 1, 'attack_sub', p.x + 60, p.z), j = put(s, 1, 'radar_jammer', s.w.starts[2].x, s.w.starts[2].z); s.updateVision();
  ok(s.detect(0, y) <= 1, 'yard hidden before'); const e0 = s.teams[0].e; ok(s.cmd(0, {k: 'scan', id: u.id, x: p.x, z: p.z}), 'scan starts'); ok(s.teams[0].e <= e0 - 8000, 'costs energy'); s.updateVision(); ok(s.detect(0, y) <= 1, 'the satellite is still on its way'); run(s, u.def.scan.lead + .3); s.updateVision(); ok(s.detect(0, y) === 2 && s.detect(0, n) === 2, 'yard and submarine seen'); ok(!s.cmd(0, {k: 'scan', id: u.id, x: p.x, z: p.z}), 'not twice at once'); ok(!s.cmd(1, {k: 'scan', id: u.id, x: 0, z: 0}), 'not by the enemy');
  run(s, u.def.scan.time + 2); s.updateVision(); ok(s.detect(0, y) <= 1, 'hidden again after the scan'); run(s, 46); ok(s.canScan(u), 'ready again'); }
{ const s = open('greenvale'), h = s.w.starts[0], c = put(s, 0, 'commander_t2', h.x, h.z); s.teams[0].tech = 4; const l = s.buildList ? s.buildList(c) : (Object.getOwnPropertyNames(Object.getPrototypeOf(s)).filter(k => /build|menu/i.test(k))); console.log(typeof l[0] === 'string' && l.includes('coastal_sonar') ? 'FAIL dry map offers sonar' : 'ok   dry map', l.length); }
console.log(fail ? fail + ' FAILED' : 'SCAN OK'); process.exitCode = fail ? 1 : 0;
