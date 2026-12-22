// TESTER: play_ui.py's building sites, headless and many times. Which random spot is chosen, does a click at (x,z) resolve to a legal place, and is the lab ready after 45 s?
const {make, W, M} = T, STEP = T.S.STEP; let fails = 0; const why = new Map();
for (let i = 0; i < 30; i++) {
  const s = make('greenvale', 100 + i, {mode: 'commander'}), ai = new T.A.AI(s, 1, 'normal'), c = s.get(s.teams[0].commander); const st = () => { for (const e of s.list) if (e.def.commander && e.team === 0) e.def = {...e.def, storage: {m: 9e5, e: 9e6}}; s.teams[0].m = 5e5; s.teams[0].e = 5e6; }; st();
  const msgs = [], run = n => { for (let k = 0; k < n / STEP; k++) { ai.update(STEP); s.step(STEP); for (const e of s.events) if (e.k === 'msg' && e.team === 0) msgs.push(e.text); s.events = []; } };
  const n = s.w.nodes.slice().sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0], c0 = [c.x, c.z];
  s.order([c.id], {type: 'build', id: 'metal_extractor', x: n.x, z: n.z}); run(26); s.order([c.id], {type: 'build', id: 'solar_tracker', x: Math.round((c0[0] + 22) / 2) * 2, z: Math.round((c0[1] - 14) / 2) * 2}); run(22);
  const sp = s.findSpot(0, 'bot_lab_t1', c.x, c.z, 60, 0), yaw = Math.round(Math.atan2(-s.w.starts[0].x, -s.w.starts[0].z) / (Math.PI / 2)) * Math.PI / 2; if (!sp) { fails++; why.set('findSpot null', (why.get('findSpot null') || 0) + 1); continue; }
  const q = s.canPlace(0, 'bot_lab_t1', Math.round(sp.x / 2) * 2, Math.round(sp.z / 2) * 2, yaw); s.order([c.id], {type: 'build', id: 'bot_lab_t1', x: q.x ?? sp.x, z: q.z ?? sp.z, yaw}); run(46); const lab = s.list.find(e => e.type === 'bot_lab_t1' && e.team === 0);
  if (!lab || lab.built < 1) { fails++; const k = `yaw0 ok, ghost yaw ${yaw.toFixed(2)}: ${q.ok ? 'legal' : q.reason}; lab ${lab ? lab.built.toFixed(2) : 'none'}; msg ${msgs.at(-1)}`; why.set(k, (why.get(k) || 0) + 1); }
}
console.log(fails + '/30 fail', [...why]);
