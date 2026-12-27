// Decorative or secondary guns must not search on their own: every swinging (yaw) node of every model at rest, both sides.
// Run: node tools/fx_lab.mjs --script tools/qa_restguns.mjs
const {match, D, E, THREE} = L; const m = match('greenvale', 'a'), out = [];
for (const f of ['a', 'v']) for (const id of Object.keys(E.DEFS)) {
  const d = D.getDef(id, f); if (!d) continue; const p = m.bank.proto(id, f), st = {hold: true, fire: false, aim: d.armed && d.turreted && p.tur.length > 0, tr: .7, tp: .1, sec: null, walk: 0, idle: false}, R = p.dyn.map(() => []);
  for (let t = 0; t < 24; t += .37) { st.t = t; m.bank.pose(p, st); p.dyn.forEach((o, i) => R[i].push(o.rotation.y)); }
  p.dyn.forEach((o, i) => { const a = Math.max(...R[i]) - Math.min(...R[i]); if (a < .15) return; let n = 0, thin = 0; const b = new THREE.Box3(), q = new THREE.Vector3(); o.traverse(c => { if (!c.isMesh || c.material.isShaderMaterial) return; c.geometry.computeBoundingBox(); b.copy(c.geometry.boundingBox).getSize(q); n++; const s = [q.x, q.y, q.z].sort((x, y) => x - y); if (q.z === s[2] && s[2] > s[1] * 4) thin++; }); const w = o.getWorldPosition(q); out.push({f, id, a: +a.toFixed(2), mono: R[i].every((v, k) => !k || v >= R[i][k - 1]) || R[i].every((v, k) => !k || v <= R[i][k - 1]), n, thin, tur: p.tur.some(t => t.o === o), at: [w.x, w.y, w.z].map(v => +v.toFixed(1)).join(',')}); });
}
const FINE = /builder|naval_platform|orbital_network|uplink|solar|wind/, gun = out.filter(o => o.thin >= 1 && !FINE.test(o.id)); /* cranes, dishes, sun trackers and mills may move */ for (const o of (process.env.ALL ? out : gun)) console.log(JSON.stringify(o)); console.log(gun.length ? 'CHECK ' + gun.length : 'ALL OK'); process.exitCode = gun.length ? 1 : 0;
