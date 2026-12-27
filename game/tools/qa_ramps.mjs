// Can hovercraft and amphibious units get from every start and every island (>= 60 x 60 m) into the sea? Run: node tools/simtest.mjs --script tools/qa_ramps.mjs  (env IDS=a,b TEAMS=n SIZES=standard,large,huge)
// Per map and size: islands that need a way, how many have one on 'hover' and on 'amphib' (sim nav areas), islands with enough exits (at least five path cells wide, about 30 m), number of land regions with a start
import {shores} from '../map_ramps.js';
const {M} = T, ids = process.env.IDS ? process.env.IDS.split(',') : M.MAPS.map(m => m.id), sizes = (process.env.SIZES || 'standard,large,huge').split(','); let bad = 0;
console.log('map@size'.padEnd(27) + 'islands hover amphib exits(short) startLands');
for (const id of ids) for (const sz of sizes) {
  const w = T.W.loadWorld(id, M, {size: sz, teams: +process.env.TEAMS || 0}).world; if (!w.hasWater) { continue; } T.seedRandom(1);
  const nav = new T.S.Sim({...w, trees: []}, [{faction: 'a'}, {faction: 'v'}], {mode: 'commander', bonus: [1, 1]}).nav, S = shores(w.height, w.size, w.starts), {n, c, half, h, land} = S;
  const hv = nav.area('hover').id, am = nav.area('amphib').id, wetH = new Set(), wetA = new Set(); for (let k = 0; k < n * n; k++) if (S.big(k)) { if (hv[k]) wetH.add(hv[k]); if (am[k] && h[k] < -2.6) wetA.add(am[k]); }
  let tot = 0, a = 0, b = 0, few = [], ex = 0; S.islands.forEach((L, i) => { const need = i ? S.need(L) : 0; if (!need) return; tot++; let kh = 0, ka = 0, m = 0; for (let k = 0; k < n * n; k++) if (land.id[k] === i && h[k] > .5) { m++; if (wetH.has(hv[k])) kh++; if (wetA.has(am[k])) ka++; } if (kh > m * .5) a++; if (ka > m * .5) b++; ex += L.exits.length;
    if (L.exits.length < need) { let q = -1; for (let k = 0; k < n * n && q < 0; k++) if (land.id[k] === i && h[k] > .5) q = k; few.push(`${L.exits.length}/${need}${L.starts.length ? '*' : ''} side ${Math.round(L.side)} at ${Math.round(-half + (q % n) * c)},${Math.round(-half + Math.floor(q / n) * c)}`); } });
  const st = new Set(w.starts.map(p => nav.areaAt('land', p.x, p.z))).size, dead = w.starts.filter(p => tot && !wetH.has(nav.areaAt('hover', p.x, p.z)) || tot && !wetA.has(nav.areaAt('amphib', p.x, p.z))).length, ok = a === tot && b === tot && !few.length && !dead; if (!ok) bad++;
  console.log((ok ? 'ok  ' : 'BAD ') + (id + '@' + sz).padEnd(27) + `${tot} ${a} ${b} ${ex} lands ${st}/${w.starts.length}${dead ? ' starts cut off ' + dead : ''}${few.length ? ' few: ' + few.slice(0, 4).join(' | ') : ''}`);
}
console.log(bad ? bad + ' with faults' : 'all fine'); process.exitCode = bad ? 1 : 0;
