// Writes play_hull.js: where each unit touches the ground (metres, own directions), measured on the real models. Run again after model changes:
// node tools/fx_lab.mjs --script tools/hull_table.mjs
import fs from 'node:fs'; import {fileURLToPath} from 'node:url';
const {match, D, E, V3} = L, m = match('greenvale', 'a'), v = new V3(), out = {a: {}, v: {}};
for (const [id, d0] of Object.entries(E.DEFS)) if (d0.kind === 'unit') for (const f of ['a', 'v']) {
  const d = D.getDef(id, f), p = m.bank.proto(id, f); if (d.air) continue; let low = 1e9, b = [1e9, -1e9, 1e9, -1e9, 1e9]; const H = p.box.max.y - Math.max(0, p.box.min.y);
  for (let pass = 0; pass < 2; pass++) for (const pt of p.parts) { if (pt.ol || pt.mat.transparent) continue; const a = pt.geo.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (pt.node >= 0) v.applyMatrix4(p.rest?.[pt.node] || p.dyn[pt.node].matrixWorld); if (!pass) { low = Math.min(low, v.y); continue; } if (v.y > low + Math.max(.4, H * (d.sea ? .5 : .12))) continue; b = [Math.min(b[0], v.z), Math.max(b[1], v.z), Math.min(b[2], v.x), Math.max(b[3], v.x), low]; } }
  if (d.sea && d.unfold) b[1] = Math.min(b[1], d.size * .5 / p.s); // the long barrel over the bow is not hull
  out[f][id] = [...b.slice(0, 4).map(q => +(q * p.s).toFixed(1)), +(low * p.s + (p.yOff || 0)).toFixed(2)]; if (d.domain === 'sub') out[f][id].push(+(p.box.max.y * p.s + (p.yOff || 0)).toFixed(1));
}
const file = fileURLToPath(new URL('../play_hull.js', import.meta.url)); fs.writeFileSync(file, `// Made by tools/hull_table.mjs from the models, do not edit. [rear, front, left, right, lowest point, submarines: highest point] of the part of a unit that touches ground or water, in metres.\nexport const HULL = {\n${['a', 'v'].map(f => `  ${f}: {${Object.entries(out[f]).map(([k, q]) => `${k}: [${q}]`).join(', ')}}`).join(',\n')}\n};\n`); console.log('written', file);
