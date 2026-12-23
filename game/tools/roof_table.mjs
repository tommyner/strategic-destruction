// Writes play_roof.js: height of the tall buildings above their ground, measured on the models (aircraft climb over them). Run again after model changes:
// node tools/fx_lab.mjs --script tools/roof_table.mjs
import fs from 'node:fs'; import {fileURLToPath} from 'node:url';
const {match, D, E} = L, m = match('greenvale', 'a'), out = {a: {}, v: {}};
for (const [id, q] of Object.entries(E.DEFS)) if (q.kind === 'building') for (const f of ['a', 'v']) { if (!D.getDef(id, f)) continue; const p = m.bank.proto(id, f), h = Math.ceil(p.box.max.y * p.s + (p.yOff || 0)); if (h > 9) out[f][id] = h; }
fs.writeFileSync(fileURLToPath(new URL('../play_roof.js', import.meta.url)), `// Made by tools/roof_table.mjs from the models, do not edit. Height of tall buildings in metres (finished, full size).\nexport const ROOF = {\n${['a', 'v'].map(f => `  ${f}: {${Object.entries(out[f]).map(([k, h]) => `${k}: ${h}`).join(', ')}}`).join(',\n')}\n};\n`);
