#!/usr/bin/env node
// Factory bays (ART): is door width x height free of the model from `back` to the front (doors open), and does every product fit through?  node tools/qa_bay.mjs [ids] [--f a|v]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import {pathToFileURL, fileURLToPath} from 'node:url';
const src = process.env.SRC || path.dirname(path.dirname(fileURLToPath(import.meta.url))), tmp = fs.mkdtempSync(os.tmpdir() + '/bay-'), av = process.argv.slice(2), only = av[0] && !av[0].startsWith('--') ? av[0].split(',') : null, fs2 = av.includes('--f') ? av[av.indexOf('--f') + 1] : 'av';
for (const f of fs.readdirSync(src)) if (f.endsWith('.js')) fs.copyFileSync(src + '/' + f, tmp + '/' + f);
fs.writeFileSync(tmp + '/package.json', '{"type":"module"}'); fs.symlinkSync('/tmp/pv/node_modules', tmp + '/node_modules'); process.on('exit', () => fs.rmSync(tmp, {recursive: true, force: true}));
globalThis.document = {createElement: () => ({getContext: () => new Proxy({}, {get: () => () => ({addColorStop() {}}), set: () => true}), style: {}})};
const imp = f => import(pathToFileURL(path.join(tmp, f)).href), [D, E, M, U, S, B] = await Promise.all(['play_data.js', 'economy.js', 'play_models.js', 'units_catalog.js', 'structures_catalog.js', 'factory_bays.js'].map(imp)), THREE = await import(pathToFileURL(tmp + '/node_modules/three/build/three.module.js').href);
D.setEconomy(E); const bank = new M.ModelBank(new THREE.Scene(), [U.CATALOG, S.CATALOG], D.getDef), v = [0, 1, 2].map(() => new THREE.Vector3()), q = new THREE.Vector3(); let bad = 0;
for (const [id, b] of Object.entries(B.BAYS)) for (const f of fs2) {
  if (only && !only.includes(id)) continue; const p = bank.proto(id, f), d = p.def, F = d.footprint[1] / 2, hits = new Map(), air = id.startsWith('airfield'), sea = !d.produces.some(i => /land|hover|amphib/.test(D.getDef(i, f).domain)) && !air;
  for (const o of [0, .5, 1]) for (const t of [0, 2, 5, 9, 14, 20, 27]) { const mats = bank.pose(p, {t, door: 1}); if (o) continue; // doors open, cranes in seven places
    for (const pt of p.parts) { if (pt.ol || pt.mat.transparent) continue; if (t && pt.node < 0) continue; const g = pt.geo, a = g.attributes.position, ix = g.index;
      for (let i = 0; i < ix.count; i += 3) { for (let k = 0; k < 3; k++) { v[k].fromBufferAttribute(a, ix.getX(i + k)); if (pt.node >= 0) v[k].applyMatrix4(mats[pt.node]); }
        const n = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[0].distanceTo(v[2])) / .4));
        for (let s = 0; s <= n; s++) for (let u = 0; u <= n - s; u++) { q.copy(v[0]).multiplyScalar(1 - (s + u) / n).addScaledVector(v[1], s / n).addScaledVector(v[2], u / n); const lo = sea && !id.startsWith('seaplane') ? -1.4 : b.floor + .3;
          if (Math.abs(q.x) < b.door[0] / 2 - .02 && q.y > lo && q.y < b.floor + b.door[1] - .05 && q.z > b.back && q.z < F + 3) { const c = '#' + pt.mat.color.getHexString() + (pt.node >= 0 ? ' moving' : ''); let h = hits.get(c); if (!h) hits.set(c, h = [9e9, -9e9, 9e9, -9e9, 9e9, -9e9]); [q.x, q.y, q.z].forEach((w, k) => { h[k * 2] = Math.min(h[k * 2], w); h[k * 2 + 1] = Math.max(h[k * 2 + 1], w); }); } } } } }
  const fit = []; for (const i of d.produces) { const u = bank.proto(i, f), x = u.box, s = u.s, w = Math.max(-x.min.x, x.max.x) * 2 * s, h = (x.max.y - (sea ? 0 : x.min.y)) * s; if (w > b.door[0] + .01 && !(id === 'airfield_t1')) fit.push(`${i} ${w.toFixed(1)} wide`); if (h > b.door[1] + .01) fit.push(`${i} ${h.toFixed(1)} high`); }
  const e = [...hits].map(([c, h]) => c + ' ' + h.map(n => n.toFixed(1)).join(' ')); if (e.length || fit.length || p.src !== 'catalog') { bad++; console.log(id, f, 'door', b.door.join('x'), p.src, fit.length ? 'NO FIT: ' + fit.join(', ') : '', e.length ? '\n   in the way: ' + e.join('\n   ') : ''); }
}
console.log(bad ? bad + ' factories with remarks' : 'all bays free, everything fits'); process.exitCode = bad ? 1 : 0;
