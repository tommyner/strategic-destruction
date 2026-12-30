// Every factory that a player could place, with buildings packed around it wherever the game allows, must reach its last tier (1% may fail).
// node tools/simtest.mjs --script tools/qa_upgraderoom.mjs   env MAPS N=bases per map
const {make, D} = T, IDS = ['tank_factory_t1', 'solar_tracker', 'mg_turret', 'bot_lab_t1', 'metal_maker', 'wind_turbine', 'cannon_turret', 'solar_tracker', 'airfield_t1', 'energy_storage', 'radar_tower', 'mg_turret']; let fail = 0;
for (const map of (process.env.MAPS || 'greenvale,red_mesa,plated_expanse,coral_atolls').split(',')) { let up = 0, no = 0, over = 0, n = 0; const why = {};
  for (let k = 0; k < (+process.env.N || 12); k++) {
    const s = make(map, 5 + k, {mode: 'annihilation'}); s.checkWin = () => {}; s.knows = () => true; s.teams[0].tech = 5; const c = s.w.starts[0]; let seed = 77 + k * 31; const R = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let i = 0; i < 45; i++) { const id = IDS[Math.floor(R() * IDS.length)], q = s.snapSpot(0, id, c.x + (R() - .5) * 130, c.z + (R() - .5) * 130, Math.floor(R() * 4) * Math.PI / 2); if (!q.ok) continue; const b = s.spawn(0, id, q.x, q.z, 1); s.markBuilding(b, -1); b.yaw = q.yaw || 0; s.markBuilding(b, 1); s.level(b); n++; }
    const F = s.list.filter(e => e.alive && e.def.factory && e.team === 0); for (let g = 0; g < 200; g++) { const L = F.filter(e => e.def.upgradeTo && !e.dead1); if (!L.length) break; const e = L[Math.floor(R() * L.length)]; if (!s.startUpgrade(e.id)) { no++; e.dead1 = 1; const m = s.events.filter(v => v.k === 'msg').at(-1)?.text; why[m] = (why[m] || 0) + 1; continue; } s.finishUpgrade(e); up++; }
    const B = s.list.filter(e => e.alive && e.def.kind === 'building'); for (let i = 0; i < B.length; i++) for (let j = 0; j < i; j++) { const a = s.fp(B[i]), b = s.fp(B[j]); if (Math.abs(B[i].x - B[j].x) * 2 < a[0] + b[0] - 1.2 && Math.abs(B[i].z - B[j].z) * 2 < a[1] + b[1] - 1.2) over++; }
  }
  console.log(`${map}: ${n} buildings, upgrades done ${up}, refused ${no}, overlaps ${over}`, no ? JSON.stringify(why) : ''); fail += over + (no > up * .01 ? no : 0); }
console.log(fail ? 'UPGRADE ROOM FAILED' : 'UPGRADE ROOM OK'); process.exitCode = fail ? 1 : 0;
