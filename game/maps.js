// Map builder. Owned by the level agent. Definitions live in map_defs.js, markers in map_nodes.js, far land in map_surround.js.
// export MAPS (metadata) and buildMap(id, opts) -> {group, size, height, waterLevel, isWater, metalAt, slopeAt, nodes, vents, starts,
//   sky, fog, light, wind, energy, sun, hemi, apply(scene), update(dt, t, focus?), dispose(),
//   setNodeUsed(i, used), setVentUsed(i, used), highlightNodes(on), highlightVents(on)      markers: dim occupied, light up free ones
//   trees: [{x, z, r, kind, h, e, m}], hideTree(i), burnTree(i), clearArea(x, z, w, d) -> [tree indices]   vegetation the game can remove
//   colorAt(x, z) -> [r, g, b] for a minimap in the map's own colours, setOutsideFog(k)  0..1 darkness of the land outside the map, to match the game's unexplored fog}
// opts: {detail: 0..1 vegetation density (default 1), sky, lights, weather, markers, surround (far land; false = old diorama sides): all default true, snd,
//   teams: how many start places are needed; a map with fewer gets more of them (map_starts.js), otherwise nothing changes}
import {DMath as Math, sq} from './dmath.js'; // same bits in every browser
import * as THREE from 'three';
import {DEFS as DEFS1, TEAM, setScale} from './map_defs.js';
import {DEFS_NEW} from './map_new.js';
import {makeNoise, rng, sm, lerp, clamp} from './map_noise.js';
import {waterField, riverFlow, wander} from './map_water.js';
import {terrainMaterial, waterMaterial, vegU, dayU, sunU, glintU, daylight} from './map_shaders.js';
import {instanceKit, tiledKit} from './map_veg.js';
import {MARK} from './map_landmarks.js';
import {groundReach} from './map_reach.js';
import {cutRamps, rampMask} from './map_ramps.js';
import {moreStarts, maxTeams} from './map_starts.js';
import {buildNodeMarkers} from './map_nodes.js';
import {buildSurround} from './map_surround.js';
import {outsideHeight} from './map_outside.js';
import {buildSky, buildWeather} from './map_weather.js';
import {dress, lookKit} from './map_looks.js';
import {buildAmbience} from './map_ambience.js';

export {TEAM, maxTeams};
// Definitions are written for 512-576 m squares; the game needs room for 40x40 factories and 1-2 km guns, so everything is spread out.
const SPREAD = 1.75, BASE = 4;
const DEFS = [...DEFS1, ...DEFS_NEW].map(dress); // looks: map_looks.js
// match sizes: k = side length compared with the ground plan. Hills, woods and canyons keep their real size, there are just more of them.
export const SIZES = {standard: {k: 1.4, label: 'Standard'}, large: {k: 2, label: 'Large'}, huge: {k: 3, label: 'Huge'}};
const sizeOf = (d, k = 1) => Math.round(d.size * SPREAD * k / 16) * 16;
// 'greenvale@large' -> ['greenvale', 'large']
export const splitId = (id, size) => { const [a, b] = String(id).split('@'), s = b || size; return [a, SIZES[s] ? s : 'standard']; };
// the same noise with its features at their real size on a map k times as wide; N.k tells a recipe how much bigger the map is
const scaledNoise = (n, k) => ({n: (x, z) => n.n(x * k, z * k), fbm: (x, z, ...a) => n.fbm(x * k, z * k, ...a), ridge: (x, z, ...a) => n.ridge(x * k, z * k, ...a), u01: (x, z, ...a) => n.u01(x * k, z * k, ...a), warp: (x, z, w = .6, o = 5) => n.warp(x * k, z * k, w, o), r: n.r, k});
export const MAPS = DEFS.map(d => ({id: d.id, seaWar: !!d.seaWar, name: d.name, biome: d.biome, size: sizeOf(d, SIZES.standard.k), sizes: Object.fromEntries(Object.entries(SIZES).map(([s, q]) => [s, sizeOf(d, q.k)])), kind: d.kind || (d.metal === 'everywhere' ? 'metal' : d.nodes.water ? 'coast' : 'land'), players: d.starts.length, metal: d.metal,
  water: d.waterInfo, weather: d.weatherInfo, blurb: d.blurb, energy: d.energy, gravity: d.gravity ?? 1, tags: d.tags || []}));
// vegetation the game treats as a feature: [radius, height, energy, kind, metal]; everything else is ground cover
const TREE = {broadleaf: [2.6, 8, 35, 'tree'], round: [2.2, 7, 30, 'tree'], pine: [2.3, 8, 30, 'tree'], snowpine: [2.3, 8, 30, 'tree'], palm: [2.6, 9, 25, 'tree'], jungle: [4, 11, 55, 'tree'], cypress: [2.6, 7, 35, 'tree'], acacia: [3.4, 7, 30, 'tree'],
  dead: [1.4, 6, 15, 'tree'], cactus: [1.2, 5, 15, 'tree'], alien: [2.8, 7, 40, 'tree'], mushroom: [2.6, 5, 30, 'tree'], tube: [1.6, 6, 25, 'tree'], crystal: [1.8, 7, 60, 'crystal'],
  boulder: [2.6, 2.5, 0, 'rock', 8], spire: [2, 9, 0, 'rock', 10], basalt: [2, 5, 0, 'rock', 8], pillar: [2.6, 5, 0, 'rock', 5], pylon: [2, 14, 0, 'scrap', 45], tank: [3.6, 6, 0, 'scrap', 60], scrap: [2.4, 1.5, 0, 'scrap', 25]};
const GROVE = new Set(['broadleaf', 'round', 'pine', 'snowpine', 'jungle', 'cypress', 'acacia', 'dead', 'cactus', 'alien', 'tube', 'mushroom', 'crystal', 'bush', 'fern']);
// what each graphics setting shows: metres up to which ground cover and ink lines are drawn, shadow map size, plant shadows, trees outside the map, share of rain/snow
export const QUALITY = {low: {cover: 170, ink: 90, shadow: 1024, plantShadow: false, outside: false, weather: .4, plain: true}, medium: {cover: 300, ink: 190, shadow: 2048, plantShadow: true, outside: true, weather: .7}, high: {cover: 430, ink: 330, shadow: 4096, plantShadow: true, outside: true, weather: 1}};
const LOW = new Set(['grass', 'reeds', 'heather', 'lily']);
const BASE_METAL = {nodes: .06, scarce: .02, rich: .1, everywhere: 1};

export function buildMap(id, opts = {}) {
  const [mapId, sizeId] = splitId(id, opts.size), def = DEFS.find(d => d.id === mapId) || DEFS[0], K = SIZES[sizeId].k;
  const o = {detail: 1, sky: true, lights: true, weather: true, markers: true, surround: true, ...opts};
  const S = sizeOf(def, K), S0 = S / K, half = S / 2, CH = 64, N = CH * Math.ceil(S / 4.75 / CH), W = N + 1, step = S / N;
  const noise0 = makeNoise(def.seed), noise = scaledNoise(noise0, K), R = rng(def.seed * 13 + 1);
  const hasWater = def.water.style !== 'none', level = hasWater ? (def.water.level ?? 0) : -1000;
  const st = def.prep ? def.prep(noise, rng(def.seed + 77), K) : null;
  // hills keep some of their steepness when the map is spread out
  const hs = def.hs ?? 1.25, up = h => h < BASE ? h : BASE + (h - BASE) * hs, raw = h => h < BASE ? h : BASE + (h - BASE) / hs;
  // coasts, banks and ridges wander a little instead of following the plain shapes of the recipes
  const wan = wander(noise, (def.wander ?? 1) / K), hDef = (u, v) => { setScale(K); const q = wan(u, v); return def.height(q[0], q[1], noise, st); };
  const H = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = up(hDef(-1 + 2 * i / N, -1 + 2 * j / N));
  let starts = def.starts.map(([u, v]) => ({x: u * half, z: v * half}));
  const wantN = Math.min(o.teams || 0, maxTeams(def.id, sizeId)); if (wantN > starts.length) {
    // rough: how uneven the ground of a base would be there, as height differences within 110 m; lakes, cliffs and mountains are avoided while there is flat land
    const hq = (x, z) => H[clamp(Math.round((z + half) / step), 0, N) * W + clamp(Math.round((x + half) / step), 0, N)], rough = (x, z) => { let a = 0, b = 0, wet = 0; for (let k = 0; k < 24; k++) { const q = k * .2618, r = k % 3 * 45 + 20, h = hq(x + Math.cos(q) * r, z + Math.sin(q) * r); a += h; b += h * h; if (h < level + 1) wet++; } a /= 24; return clamp(Math.sqrt(Math.max(0, b / 24 - a * a)) / 25, 0, 1) + wet / 24 * (def.kind === 'sea' || def.metal === 'everywhere' ? .1 : .5) + clamp((a - 45) / 60, 0, 1); };
    starts = moreStarts(starts, wantN, half, rough, [...(def.nodes.fixed || []), ...(def.ventSpots || [])].map(([u, v]) => ({x: u * half, z: v * half})));
  }
  // flatten start areas: a level core with room for several 40x40 pads, easing out into the landscape (always dry)
  const gk = Math.pow(K, .4), FR = (def.flatR ?? 128) * gk, CORE = (def.coreR ?? 76) * gk;
  const patch = (x0, z0, r, fn) => { // visit grid points within r of (x0, z0)
    const i0 = Math.max(0, Math.floor((x0 - r + half) / step)), i1 = Math.min(N, Math.ceil((x0 + r + half) / step)), j0 = Math.max(0, Math.floor((z0 - r + half) / step)), j1 = Math.min(N, Math.ceil((z0 + r + half) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(-half + i * step - x0, -half + j * step - z0); if (d < r) fn(j * W + i, d); }
  };
  const edgeK = (x, z) => 1 - .24 * noise0.u01(x * .013 + 9.1, z * .013 - 4.7, 3); // the levelled home ground reaches out unevenly, so bases are no perfect discs
  for (const s of starts) {
    let sum = 0, c = 0; patch(s.x, s.z, 40, k => { sum += H[k]; c++; });
    const tgt = Math.max(c ? sum / c : 4, hasWater ? level + 4 : -999);
    patch(s.x, s.z, FR * 1.32, (k, d) => { const w = sm(FR, CORE, d * edgeK(-half + (k % W) * step, -half + ((k / W) | 0) * step)), soft = clamp(H[k] - tgt, -6, 6) * .07; H[k] = lerp(H[k], tgt + soft, w); });
    s.y = tgt;
  }
  const hAt = (x, z) => {
    const fx = clamp((x + half) / step, 0, N - 1e-4), fz = clamp((z + half) / step, 0, N - 1e-4), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j;
    const k = j * W + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + W] * (1 - a) + H[k + W + 1] * a) * b;
  };
  const slopeAt = (x, z) => { const e = step, dx = (hAt(x + e, z) - hAt(x - e, z)) / (2 * e), dz = (hAt(x, z + e) - hAt(x, z - e)) / (2 * e); return 1 - 1 / Math.sqrt(1 + dx * dx + dz * dz); };
  for (const s of starts) s.y = hAt(s.x, s.z);

  // ---------- metal nodes ----------
  const nc = def.nodes, nodes = [], margin = S0 * .06;
  const nearAny = (x, z, list, r) => list.some(p => sq(p.x - x) + sq(p.z - z) < r * r);
  const reach = groundReach({hAt, half, level, starts, coast: hasWater && nc.water}); // no deposit where nobody can walk to
  const okNode = (x, z, sep, sl = .1) => {
    if (hAt(x, z) > level - 1.2 && !reach.ok(x, z)) return false;
    if (Math.abs(x) > half - margin || Math.abs(z) > half - margin) return false;
    const h = hAt(x, z); if (h < level + (nc.water ? -(nc.deep ?? 7) : 1)) return false;
    if (hasWater && h > level - 1.2 && h < level + 1) return false; // clearly on land or clearly under water
    return slopeAt(x, z) < sl && !nearAny(x, z, nodes, sep);
  };
  // home deposits (an all-metal map has none, the whole ground is one): two small groups left and right of the start, so the middle stays free for factories
  const perStart = def.metal === 'scarce' ? nc.perStart : Math.max(5, nc.perStart);
  const plate = def.metal === 'everywhere';
  if (!plate) for (const s of starts) {
    const face = Math.atan2(-s.x, -s.z); let k = 0;
    for (let tries = 0; k < perStart && tries < 900; tries++) {
      const side = k % 2 ? 1 : -1, slack = tries / 900, a = face + side * (1.62 + (R() - .5) * (.75 + slack * 3)), r = 48 + R() * (34 + slack * 40), x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r;
      if (hAt(x, z) > level + 1 && okNode(x, z, 22)) { nodes.push({x, z, amount: (nc.amount ?? 1) * (k < 2 ? 1 : .95 + R() * .15), home: true}); k++; }
    }
  }
  if (!plate) for (const [u, v] of nc.fixed || []) nodes.push({x: u * half, z: v * half, amount: (nc.amount ?? 1) * 1.25});
  const extra = plate ? 0 : Math.round(def.metal === 'scarce' ? (K - 1) * 4.5 : nc.extra * 1.6 * Math.pow(K, 1.5)), sep = (nc.sep ?? 22) * 1.7, clusters = [];
  // about half of the free deposits lie in close groups of three or four: places for a second base
  for (let c = Math.round(extra * .5 / 3.4), tries = 0; c > 0 && tries < 6000; tries++) {
    const x = (R() - .5) * S, z = (R() - .5) * S, n = R() < .4 ? 4 : 3, r = n === 4 ? 14.5 : 11.8, a0 = R() * 6.28; if (nearAny(x, z, starts, 190) || nearAny(x, z, clusters, S0 * .17) || nearAny(x, z, nodes, sep + 14) || !okNode(x, z, sep, .14)) continue;
    const pts = Array.from({length: n}, (_, i) => ({x: x + Math.cos(a0 + i * 6.283 / n) * r, z: z + Math.sin(a0 + i * 6.283 / n) * r})); if (!pts.every(p => okNode(p.x, p.z, 18, .2))) continue;
    const wet = hAt(x, z) < level; if (pts.some(p => hAt(p.x, p.z) < level !== wet)) continue; clusters.push({x, z}); c--;
    for (const p of pts) nodes.push({...p, amount: (nc.amount ?? 1) * (.85 + R() * .4), group: clusters.length});
  }
  for (let k = nodes.filter(n => n.group).length, tries = 0; k < extra && tries < 9000; tries++) {
    const x = (R() - .5) * S, z = (R() - .5) * S;
    if (okNode(x, z, sep) && !nearAny(x, z, starts, 150)) { nodes.push({x, z, amount: (nc.amount ?? 1) * (.8 + R() * .55)}); k++; }
  }
  if (!plate && starts.length > def.starts.length) { // extra start places: about the same number of deposits near every one of them
    const own = n => { let b = -1, bd = 330; starts.forEach((s, i) => { const d = Math.hypot(s.x - n.x, s.z - n.z); if (d < bd) { bd = d; b = i; } }); return b; }, cnt = starts.map(() => 0); for (const n of nodes) { const i = own(n); if (i >= 0) cnt[i]++; }
    const goal = Math.min(perStart + (def.metal === 'scarce' ? 1 : 4), Math.max(...cnt));
    for (let i = nodes.length; i--;) { const k = own(nodes[i]); if (k >= 0 && cnt[k] > goal + 1 && !nodes[i].home) { nodes.splice(i, 1); cnt[k]--; } }
    starts.forEach((s, i) => { for (let t = 0; cnt[i] < goal && t < 1500; t++) { const a = R() * 6.28, r = 130 + R() * 195, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (own({x, z}) === i && okNode(x, z, t < 900 ? sep : 20, t < 900 ? .1 : .2)) { nodes.push({x, z, amount: nc.amount ?? 1}); cnt[i]++; } } });
  }
  // level the ground under each deposit so extractors of every tier sit flat
  const pad = (n, core, r) => { const y = hAt(n.x, n.z); patch(n.x, n.z, r, (k, d) => { H[k] = lerp(H[k], y, sm(r, core, d)); }); };
  clusters.forEach(c => pad(c, 27, 46)); nodes.forEach(n => pad(n, 11, 24));
  nodes.forEach(n => { n.y = hAt(n.x, n.z); n.amount = +n.amount.toFixed(2); });
  // ---------- geothermal vents ----------
  const vents = [];
  for (const [u, v] of def.ventSpots || []) vents.push({x: u * half, z: v * half});
  for (let k = vents.length, tries = 0; k < Math.round((def.vents ?? 3) * K) && tries < 4000; tries++) {
    const x = (R() - .5) * S * .9, z = (R() - .5) * S * .9;
    if (hAt(x, z) > level + 1.2 && slopeAt(x, z) < .12 && !nearAny(x, z, starts, 95) && !nearAny(x, z, nodes, 36) && !nearAny(x, z, vents, 80)) { vents.push({x, z}); k++; }
  }
  vents.forEach(v => pad(v, 10, 22)); vents.forEach(v => { v.y = hAt(v.x, v.z); });
  if (nodes.length) { const tri = (x, z) => { const fx = clamp((x + half) / step, 0, N - 1e-4), fz = clamp((z + half) / step, 0, N - 1e-4), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * W + i; return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + W] - H[k]) * b : H[k + W + 1] + (H[k + W] - H[k + W + 1]) * (1 - a) + (H[k + 1] - H[k + W + 1]) * (1 - b); }; // the match's own ground height
    const r2 = groundReach({steep: .96, hAt: tri, half, level, starts, coast: hasWater && nc.water}); for (let i = nodes.length; i--;) { const n = nodes[i]; if (hAt(n.x, n.z) > level - 1.2 && !r2.at(n.x, n.z)) nodes.splice(i, 1); } } // levelling the ground can cut one off
  // ways down into the water for hovercraft and amphibious units, where the shore has none (not into lava)
  const ramps = hasWater && def.water.style !== 'lava' ? cutRamps({H, hAt, level, size: S, starts, metal: !!def.shade?.metalAll, keep: [...starts.map(s => ({x: s.x, z: s.z, r: 54})), ...nodes.map(n => ({x: n.x, z: n.z, r: 13})), ...vents.map(v => ({x: v.x, z: v.z, r: 11}))],
    visit: (x0, z0, r, fn) => patch(x0, z0, r, k => fn(k, -half + (k % W) * step, -half + ((k / W) | 0) * step))}) : [];
  const metalBase = BASE_METAL[def.metal] ?? .06;
  const metalAt = (x, z) => { let m = metalBase; for (const n of nodes) { const d = Math.hypot(x - n.x, z - n.z); if (d < 8) m = Math.max(m, clamp(n.amount) * sm(8, 3.5, d)); } return +m.toFixed(3); };

  // ---------- terrain mesh ----------
  const root = new THREE.Group(); root.name = 'map:' + def.id;
  const geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2); geo.deleteAttribute('uv');
  // ground colours: x lush, y metal patch, z special (lava, veins), w sand
  const maskAt = (x, z, h) => {
    const [u, v] = wan(x / half, z / half), hr = raw(h);
    let lush = def.lush ? def.lush(u, v, hr, noise) : noise.u01(u * 3 + 10, v * 3 - 4, 3) * .8 + .3 + (def.lushK ?? 0);
    if (hasWater) lush += sm(8, 1, hr - level) * .2; lush -= sm(25, 50, hr) * .35;
    return [clamp(lush), 0, def.special ? def.special(u, v, hr, noise) : 0, def.sandMask ? def.sandMask(u, v, hr, noise) : 0];
  };
  const pos = geo.attributes.position, mask = new Float32Array(pos.count * 4);
  for (let k = 0; k < pos.count; k++) { const h = H[k]; pos.setY(k, h); mask.set(maskAt(-half + (k % W) * step, -half + Math.floor(k / W) * step, h), k * 4); if (ramps.length) { const q = rampMask(ramps, -half + (k % W) * step, -half + Math.floor(k / W) * step); if (def.shade?.metalAll) mask[k * 4 + 3] = q; else if (q > .1) { mask[k * 4 + 3] = Math.max(mask[k * 4 + 3], q); mask[k * 4 + 2] = -q; } } } // z below 0: gravel way, see map_shaders.js
  for (const n of nodes) patch(n.x, n.z, 12, (k, d) => { mask[k * 4 + 1] = Math.max(mask[k * 4 + 1], sm(11.5, 5, d)); });
  geo.setAttribute('aMask', new THREE.BufferAttribute(mask, 4)); geo.computeVertexNormals();
  // land beyond the border: see map_outside.js. recipeOut is only the plain recipe there; the plants below still draw their random numbers from it
  const recipe = (x, z) => up(hDef(x / half, z / half));
  const recipeOut = (x, z) => {
    const cx = clamp(x, -half, half), cz = clamp(z, -half, half), d = Math.max(Math.abs(x - cx), Math.abs(z - cz)), hb = hAt(cx, cz);
    let h = recipe(x, z); if (d < 70) h += (hb - recipe(cx, cz)) * sm(70, 0, d);
    return Math.min(h, Math.max(18 + .36 * d, hb - .6 * d), 130);
  };
  const heightOut = o.surround ? outsideHeight({def, half, step, N, H, level, hasWater, noise: noise0, recipe: def.outside ? (x, z) => { const q = wan(x / half, z / half), h = recipe(x, z); return def.outside(h, q[0], q[1], noise); } : recipe}) : null;
  const hAny = (x, z) => Math.abs(x) <= half && Math.abs(z) <= half ? hAt(x, z) : heightOut(x, z);
  const normalAt = (x, z) => { const e = step, dx = (hAny(x + e, z) - hAny(x - e, z)) / (2 * e), dz = (hAny(x, z + e) - hAny(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz); return [-dx / l, 1 / l, -dz / l]; };
  if (o.surround) for (let i = 0; i <= N; i++) for (const k of [i, N * W + i, i * W, i * W + N]) { const v = normalAt(pos.getX(k), pos.getZ(k)); geo.attributes.normal.setXYZ(k, v[0], v[1], v[2]); }
  const sh = {water: level, sandH: 1.6, snowLine: 9999, rockSlope: .28, strata: .22, wet: hasWater && def.water.style !== 'lava' ? {murk: .9, ...def.water} : null, wind: def.wind, ...def.shade};
  const pal = groundTone(def.pal, def.shade?.tone ?? .84);
  { const t = Math.tan(Math.acos(1 - sh.rockSlope)) * hs / SPREAD * 1.08; sh.rockSlope = 1 - 1 / Math.sqrt(1 + t * t); if (sh.snowLine < 9000) sh.snowLine = up(sh.snowLine); sh.strata /= hs; }
  const tmat = terrainMaterial(pal, sh);
  const {terrain, tiles, lodTiles} = terrainTiles(geo, tmat, {N, CH, S, H, plain: !!def.shade?.metalAll}); root.add(terrain);
  let minH = Infinity; for (let k = 0; k < H.length; k++) minH = Math.min(minH, H[k]);
  // old diorama sides, only without the far land
  if (!o.surround) root.add(buildSkirt(H, N, S, Math.min(minH, level) - 14, def.pal, hasWater ? level : null, def.water));
  // ---------- water ----------
  let wmat = null, sur = null, field = null;
  const style = {water: 0, lava: 1, swamp: 2, alien: 3}[def.water.style] ?? 0;
  if (hasWater) {
    field = waterField({W, step, half, level, H, flow: riverFlow(def.rivers?.map(r => ({...r, w: r.w * Math.pow(K, -.6)})), wan, half)});
    wmat = waterMaterial({...def.water, level, style, wind: def.wind}, field.tex, S, N); wmat.userData.ht = field.tex;
    const wg = new THREE.PlaneGeometry(S, S, Math.round(72 * K), Math.round(72 * K)); wg.rotateX(-Math.PI / 2);
    const wm = new THREE.Mesh(wg, wmat); wm.position.y = level; wm.renderOrder = 2; wm.name = 'water'; root.add(wm);
    if (style === 1) { const l = new THREE.PointLight(0xff6a20, 2.5, S * .5, 1.2); l.position.set(0, level + 30, 0); root.add(l); }
  }
  if (o.surround) { sur = buildSurround({S, N, H, W, K, hAt, heightOut, normalAt, mask: maskAt, tmat, level, hasWater, waterDef: {...def.water, wind: def.wind}, style, field}); root.add(sur.group); }
  // ---------- vegetation ----------
  const zones = [...starts.map(s => ({x: s.x, z: s.z, big: 78, mid: 46, low: 16})), ...nodes.map(n => ({x: n.x, z: n.z, big: 19, mid: 15.5, low: 12.5})), ...vents.map(v => ({x: v.x, z: v.z, big: 18, mid: 15, low: 12})), ...ramps.flatMap(r => Array.from({length: Math.ceil((r.b - r.a + 24) / 16)}, (_, i) => ({x: r.x + r.dx * (r.a - 16 + i * 16), z: r.z + r.dz * (r.a - 16 + i * 16), big: r.hw + 8, mid: r.hw + 5, low: r.hw + 1})))];
  // landmarks first: the nearest suitable spot to where the map wants them, kept clear of trees
  const lms = [];
  const more = (def.marks || []).flatMap((m, i) => [m, ...(K >= 2 ? [{...m, u: -m.v, v: m.u, r: .25}] : []), ...(K >= 3 ? [{...m, u: m.v * .9 + .1, v: -m.u * .9 - .1, r: .3}] : [])]);
  for (const m of more) {
    const [mr] = MARK[m.t], s = m.s ?? 1.25, lo = m.h?.[0] ?? 1, hi = m.h?.[1] ?? 60; let best = null, bs = 1e9;
    for (let k = 0; k < 900; k++) {
      const a = k * 2.39996, r = Math.sqrt(k / 900) * (m.r ?? .16) * half, x = m.u * half + Math.cos(a) * r, z = m.v * half + Math.sin(a) * r, R1 = mr * s * .7;
      if (Math.abs(x) > half - 18 || Math.abs(z) > half - 18 || zones.some(e => sq(e.x - x) + sq(e.z - z) < sq(e.big + mr * s * .8)) || lms.some(l => sq(l.x - x) + sq(l.z - z) < 1600)) continue;
      const hs4 = [[0, 0], [R1, 0], [-R1, 0], [0, R1], [0, -R1]].map(([a, b]) => hAt(x + a, z + b)), mn = Math.min(...hs4), rel = raw(hs4[0]) - level * hasWater; if (rel < lo || rel > hi || (hasWater && !m.wet && mn < level + .4)) continue;
      const sc = (Math.max(...hs4) - mn) * 14 + r; if (sc < bs) { bs = sc; best = {look: m.look, x, y: (m.wet ? Math.max(mn, level - 2.5) : mn) - .2, z, s, ry: m.ry ?? R() * 6.28, c: new THREE.Color(m.c ?? 0xffffff), t: m.t}; }
    }
    if (best) { lms.push(best); zones.push({x: best.x, z: best.z, big: mr * s + 5, mid: mr * s + 2, low: mr * s * .8}); }
  }
  const veg = new THREE.Group(), vegOut = new THREE.Group(); veg.name = 'vegetation'; vegOut.name = 'vegetationOutside'; root.add(veg, vegOut);
  const emitters = [], trees = [], treeRef = [], small = [], plants = [], lod = []; // lod: ground cover tiles, skipped when far away
  let vegCount = 0;
  const OUT = 1.42, RO = rng(def.seed * 31 + 5);
  // woods go on outside just as dense as inside and thin out over `reach` metres. Tries are spread evenly, so the share of hits inside gives the same density outside
  const plantOutside = (vs, count, far, dens0, cols, reach) => {
    if (!count) return; const w = half + reach, per = tried / ((S - 6) * (S - 6));
    const T = Math.min(60000, Math.round(per * (4 * w * w - S * S)));
    for (let k = 0; k < T; k++) {
      // a point in the frame around the map: one of four equal strips
      const a = -half + RO() * (S + reach), b = half + RO() * reach, q = k & 3, x = q === 0 ? a : q === 1 ? b : q === 2 ? -a : -b, z = q === 0 ? -b : q === 1 ? a : q === 2 ? b : -a, d = Math.max(Math.abs(x), Math.abs(z)) - half;
      if (d < 1.5 || RO() < sm(reach * .25, reach, d)) continue;
      if (vs.t !== 'grass' && !vs.w && Math.min(1, dens0(x, z)) < RO()) continue;
      const gr = sur.ground(x, z); if (!gr) continue; const h = gr[0], dep = hasWater ? level - h : -1e3, sl = gr[1]; let y = h;
      if (vs.w === 'on') { if (dep < (vs.d?.[0] ?? 1.5) || dep > (vs.d?.[1] ?? 999)) continue; y = level; }
      else if (vs.w === 'under') { if (dep < (vs.d?.[0] ?? .6) || dep > (vs.d?.[1] ?? 6)) continue; }
      else { const rel = raw(h) - level * hasWater; if (rel < (vs.h?.[0] ?? .7) || rel > (vs.h?.[1] ?? 999) || sl > (vs.sl ?? .2)) continue; }
      let dens = vs.p ?? 1; if (vs.f) dens *= vs.f(x / half, z / half, raw(h), sl, noise); if (vs.wet) dens *= sm(vs.wet, 0, h - level);
      if (RO() > dens) continue;
      const s = lerp(vs.sc?.[0] ?? .8, vs.sc?.[1] ?? 1.3, RO()), c = cols[Math.floor(RO() * cols.length)].clone().multiplyScalar(.9 + RO() * .2), t = Math.tan(Math.acos(1 - sl));
      far.push({x, y: vs.w === 'on' ? y : y - (.15 + .7 * t) * s, z, s, ry: RO() * Math.PI * 2, c, sy: vs.sy ? lerp(vs.sy[0], vs.sy[1], RO()) : 1, tilt: vs.tilt ? [(RO() - .5) * vs.tilt, (RO() - .5) * vs.tilt] : null});
    }
  };
  let tried = 0;
  for (const vs of def.veg) {
    const pts = [], far = [], cols = (vs.c || [0xffffff]).map(c => new THREE.Color(c)), info = vs.decor ? null : TREE[vs.t];
    const pf = (vs.pf ?? 5) * 1.35 * K, ox = R() * 50, oz = R() * 50, zone = info ? 'big' : LOW.has(vs.t) ? 'low' : 'mid', h0 = vs.h?.[0] ?? .7, h1 = vs.h?.[1] ?? 999;
    // woods stand in groups with open ground between them, never as an even sprinkle
    const pc = vs.patch ?? (GROVE.has(vs.t) && !vs.wet ? .48 : null), dens0 = (x, z) => pc == null ? 1 : .04 + sm(pc - .05, pc + .05, noise.u01(x / S * pf + ox, z / S * pf + oz, 3));
    const scatter = (target, list, span, H2, outside) => {
      let tries = 0;
      for (; list.length < target && tries < target * 14; tries++) {
        const x = (R() - .5) * span, z = (R() - .5) * span, inside = Math.abs(x) < half - 3 && Math.abs(z) < half - 3;
        if (outside === inside) continue;
        if (vs.t !== 'grass' && !vs.w && Math.min(1, dens0(x, z)) < R()) continue;
        const h = H2(x, z), dep = hasWater ? level - h : -1e3; let y = h, sl = 0;
        if (vs.w === 'on') { if (dep < (vs.d?.[0] ?? 1.5) || dep > (vs.d?.[1] ?? 999)) continue; y = level; }
        else if (vs.w === 'under') { if (dep < (vs.d?.[0] ?? .6) || dep > (vs.d?.[1] ?? 6)) continue; }
        else { const rel = raw(h) - level * hasWater; if (rel < h0 || rel > h1) continue; sl = outside ? 0 : slopeAt(x, z); if (sl > (vs.sl ?? .2)) continue; }
        let dens = vs.p ?? 1;
        if (vs.f) dens *= vs.f(x / half, z / half, raw(h), sl, noise);
        if (vs.wet) dens *= sm(vs.wet, 0, h - level);
        if (R() > dens) continue;
        if (!outside && zones.some(e => sq(e.x - x) + sq(e.z - z) < sq(e[zone]))) continue;
        const s = lerp(vs.sc?.[0] ?? .8, vs.sc?.[1] ?? 1.3, R()), c = cols[Math.floor(R() * cols.length)].clone().multiplyScalar(.9 + R() * .2);
        if (vs.w !== 'on') { const e = .7 * s; y = Math.min(h, H2(x + e, z), H2(x - e, z), H2(x, z + e), H2(x, z - e)); } // rooted on slopes too
        list.push({x, y: y - (vs.w === 'on' ? 0 : .15 * s), z, s, ry: R() * Math.PI * 2, c, sy: vs.sy ? lerp(vs.sy[0], vs.sy[1], R()) : 1, tilt: vs.tilt ? [(R() - .5) * vs.tilt, (R() - .5) * vs.tilt] : null});
      }
      if (!outside) tried = tries;
    };
    scatter(Math.round(vs.n * 1.18 * Math.pow(K, 1.5) * o.detail), pts, S - 6, hAt, false);
    if (o.surround && !LOW.has(vs.t)) scatter(Math.round(vs.n * .55 * K * o.detail), [], S * OUT, recipeOut, true); // its plants are not shown, but the places of all plants inside the map depend on the random numbers it takes
    vegCount += pts.length;
    const lkO = {half, wind: def.wind, Color: THREE.Color}, tk = lookKit(vs, pts, S0 / 4 * Math.pow(K, .35), {shadow: !!info || !!vs.decor}, lkO), eKey = i => info && !vs.w ? trees0 + i : vs.t + trees0 + '.' + i, trees0 = trees.length; for (const q of tk.groups) { veg.add(q); if (!info) lod.push(...q.children); } for (const e of tk.emit) emitters.push({...e, i: eKey(e.k)});
    if (sur) { plantOutside(vs, pts.length, far, dens0, cols, zone === 'low' ? 90 : zone === 'mid' ? 190 : heightOut.kind === 'sea' ? 850 : 420); if (far.length) { for (const g of lookKit(vs, far, S0 / 4, {shadow: !!info, out: true}, lkO).groups) { vegOut.add(g); if (!info) lod.push(...g.children); } } }
    pts.forEach((p, i) => plants.push({p, ref: tk.refs[i], y0: p.y, on: vs.w === 'on', ti: info && !vs.w ? trees.length + i : -1}));
    if (vs.w) { pts.forEach((p, i) => small.push({x: p.x, z: p.z, r: (vs.t === 'berg' ? 4 : 1.2) * p.s, ref: tk.refs[i]})); continue; }
    pts.forEach((p, i) => {
      if (!info) { small.push({x: p.x, z: p.z, r: 1.2 * p.s, ref: tk.refs[i], em: eKey(i)}); return; }
      treeRef.push(tk.refs[i]); trees.push({x: +p.x.toFixed(2), z: +p.z.toFixed(2), r: +(info[0] * p.s).toFixed(2), kind: info[3], type: vs.t, s: +p.s.toFixed(2), h: +(info[1] * p.s).toFixed(1), e: Math.round(info[2] * p.s), m: Math.round((info[4] || 0) * p.s)});
    });
  }
  for (const l of lms) { const K = lookKit(l, [l], S, {shadow: true}, {half, wind: def.wind, Color: THREE.Color}); veg.add(...K.groups); treeRef.push(K.refs[0]); plants.push({p: l, ref: K.refs[0], y0: l.y, on: false, ti: trees.length}); const [r, h, m] = MARK[l.t]; trees.push({x: +l.x.toFixed(2), z: +l.z.toFixed(2), r: +(r * l.s).toFixed(2), kind: m ? 'rock' : 'tree', type: l.t, s: l.s, h: +(h * l.s).toFixed(1), e: m ? 0 : 120, m}); }
  const gone = new Uint8Array(trees.length); let amb = null; // mist, birds, leaves ... see map_ambience.js
  const hideTree = i => { if (i >= 0 && i < trees.length && !gone[i]) { gone[i] = 1; treeRef[i].g.userData.hide(treeRef[i].k); amb?.off(i); } };
  const burnTree = i => { if (i >= 0 && i < trees.length && !gone[i]) treeRef[i].g.userData.tint(treeRef[i].k, 0x2c2622); };
  const clearArea = (x, z, w, d = w) => {
    const hit = p => Math.abs(p.x - x) < w / 2 + p.r * .6 && Math.abs(p.z - z) < d / 2 + p.r * .6, out = [];
    trees.forEach((p, i) => { if (!gone[i] && hit(p)) { hideTree(i); out.push(i); } });
    for (const p of small) if (!p.gone && hit(p)) { p.gone = true; p.ref.g.userData.hide(p.ref.k); p.ref.gone = true; amb?.off(p.em); }
    return out;
  };
  // The game levels ground under buildings by moving terrain vertices and then asks for new normals. Only the changed part is
  // worked out again (the whole map took several ms each time), and heights, border, water and plants follow.
  let wet = false;
  const vn = geo.attributes.normal, vh = (i, j) => H[(j < 0 ? 0 : j > N ? N : j) * W + (i < 0 ? 0 : i > N ? N : i)];
  geo.computeVertexNormals = () => {
    let i0 = W, i1 = -1, j0 = W, j1 = -1;
    for (let k = 0; k < H.length; k++) { const y = pos.getY(k); if (Math.abs(y - H[k]) < 1e-4) continue; const i = k % W, j = (k / W) | 0; if (y < level + 1 || H[k] < level + 1) wet = true; H[k] = y; sur?.setEdge(k, y); i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
    if (i1 < 0) return;
    { const a = Math.max(0, j0 - 1) * W * 3, n = (Math.min(N, j1 + 1) + 1) * W * 3 - a; pos.addUpdateRange?.(a, n); vn.addUpdateRange?.(a, n); } // only the changed rows go to the graphics card
    for (let j = Math.max(0, j0 - 1); j <= Math.min(N, j1 + 1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(N, i1 + 1); i++) {
      const c = vh(i, j), l = vh(i - 1, j), r = vh(i + 1, j), u = vh(i, j - 1), d = vh(i, j + 1); let nx, nz;
      if (o.surround && (i === 0 || j === 0 || i === N || j === N)) { const v = normalAt(-half + i * step, -half + j * step); vn.setXYZ(j * W + i, v[0], v[1], v[2]); sur?.setEdgeNormal(j * W + i, v); continue; }
      nx = 2 * (r - l) + d - vh(i - 1, j + 1) + vh(i + 1, j - 1) - u; nz = 2 * (d - u) + vh(i - 1, j + 1) - l + r - vh(i + 1, j - 1); // the six triangles around the vertex
      const q = Math.hypot(nx, 6 * step, nz); vn.setXYZ(j * W + i, -nx / q, 6 * step / q, -nz / q);
    }
    const x0 = -half + (i0 - 1) * step, x1 = -half + (i1 + 1) * step, z0 = -half + (j0 - 1) * step, z1 = -half + (j1 + 1) * step;
    for (const q of plants) {
      const p = q.p; if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1 || q.ref.gone || (q.ti >= 0 && gone[q.ti])) continue;
      if (q.on) { if (hAt(p.x, p.z) > level - .3) { q.ref.gone = true; q.ref.g.userData.hide(q.ref.k); } continue; }
      const e = .7 * p.s, y = Math.min(hAt(p.x, p.z), hAt(p.x + e, p.z), hAt(p.x - e, p.z), hAt(p.x, p.z + e), hAt(p.x, p.z - e)) - .15 * p.s; if (Math.abs(y - p.y) < .02) continue; p.y = y; q.ref.g.userData.show(q.ref.k);
    }
  };
  // ---------- markers: nodes, vents, starts ----------
  let marks = null;
  if (o.markers) {
    const mk = new THREE.Group(); mk.name = 'markers'; root.add(mk);
    marks = buildNodeMarkers({nodes, vents, hAt, level, hasWater, wave: def.water.wave ?? .25, wind: def.wind, steam,
      colors: {node: def.mark?.node ?? (def.metal === 'everywhere' ? 0xffd24a : 0x3df0ff), vent: def.mark?.vent ?? 0xff7a1e, rich: def.mark?.rich ?? 0xffe14a, rock: pal.rock}});
    mk.add(marks.group);
    // start positions: team ring, beacon, number
    if (o.startMarkers !== false) starts.forEach((s, i) => {
      const c = new THREE.Color(TEAM[i % TEAM.length]);
      const r = new THREE.Mesh(new THREE.RingGeometry(16, 18, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: c, toneMapped: false, transparent: true, opacity: .8, depthWrite: false}));
      r.position.set(s.x, s.y + .4, s.z); mk.add(r);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 40, 10, 1, true), new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide, toneMapped: false}));
      b.position.set(s.x, s.y + 20, s.z); mk.add(b);
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
      x.fillStyle = '#' + c.getHexString(); x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#14161b'; x.stroke();
      x.fillStyle = '#fff'; x.font = 'bold 34px Orbitron,system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i + 1), 32, 34);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tx, depthTest: false, toneMapped: false})); sp.scale.setScalar(9); sp.position.set(s.x, s.y + 44, s.z); sp.renderOrder = 10; mk.add(sp);
    });
  }
  // ---------- sky, light, fog, weather ----------
  const sk = def.sky, sunDir = new THREE.Vector3(Math.sin(sk.sunAz) * Math.cos(sk.sunEl), Math.sin(sk.sunEl), Math.cos(sk.sunAz) * Math.cos(sk.sunEl)).normalize();
  const hemi = new THREE.HemisphereLight(sk.hemiSky, sk.hemiGround, sk.hemiInt ?? 1.2);
  const sun = new THREE.DirectionalLight(sk.sunCol, sk.sunInt ?? 2.4);
  sun.position.copy(sunDir).multiplyScalar(S * .9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -S * .72, right: S * .72, top: S * .72, bottom: -S * .72, near: 1, far: S * 2.2}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .8;
  if (o.lights) { root.add(hemi, sun, sun.target); }
  let skyG = null; if (o.sky) { skyG = buildSky(def, S, sunDir); root.add(skyG); }
  // haze: near and far follow the camera distance (see update), so the battlefield stays clear at every zoom and the far land melts into the sky
  const f0 = clamp((sk.fog?.[0] ?? .9) * .42, .12, .5) * S0 * 1.25, f1 = clamp((sk.fog?.[1] ?? 3.2) * .5, .8, 1.36) * S0 * 1.25, cam = {p: new THREE.Vector3(0, S * .5, S * .5), d: S * .7, seen: false};
  const fog = new THREE.Fog(sk.fogCol ?? sk.horizon, cam.d + f0, cam.d + f1);
  for (const t of tiles) t.onBeforeRender = (rn, sc, c) => { if (c.isPerspectiveCamera) { cam.p.setFromMatrixPosition(c.matrixWorld); cam.seen = true; } if (!cam.sky) glintU.value = cam.day = clamp((sun.intensity / sunI - .12) / .88); const sd = sunU.value.copy(sun.position).sub(sun.target.position); if (sd.lengthSq() > 1e-6) sd.normalize(); else sd.copy(sunDir); };
  const fogC = fog.color.clone(); let padT = 0, clock = 0, Q = QUALITY.high; let skyScene = null; dayU.value.set(1, 1, 1, 1);
  followShadow(sun, cam, S);
  const wth = o.weather ? buildWeather(def, S, {height: hAt, snd: o.snd}) : null; if (wth) root.add(wth.group);
  if (o.weather && def.fx?.length) { amb = buildAmbience(def.fx, {hAt, level, hasWater, half, wind: def.wind, emitters}); root.add(amb.group); }
  const sunTint = new THREE.Color(0xffffff).lerp(new THREE.Color(sk.sunCol), .7); sunTint.multiplyScalar(1 / Math.max(sunTint.r, sunTint.g, sunTint.b)); // the day cycle keeps the warmth of this map's sun
  for (const g of lod) { const q = g.children[0]?.geometry; if (q) { if (!q.boundingBox) q.computeBoundingBox(); const b = q.boundingBox; g.userData.tall = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) > 4.5; } }
  const inks = [], shades = [], vegTiles = [];
  for (const grp of [veg, vegOut]) for (const kind of grp.children) for (const tile of (kind.children.length && kind.children[0].isGroup ? kind.children : [kind])) {
    const ls = tile.children.filter(m => m.userData.outline), b = tile.children[0]?.boundingSphere; if (b) vegTiles.push([b, tile]); if (b && ls.length) inks.push([b, ls]); for (const m of tile.children) if (m.castShadow) shades.push(m);
  }
  const inv = new THREE.Vector3(), mc = new THREE.Color(), mc2 = new THREE.Color();
  const hemiI = hemi.intensity, sunI = sun.intensity, focus0 = new THREE.Vector3();
  vegU.vWind.value = def.wind.strength;
  return {
    id: def.id, def, sizeId, scale: K, clusters, group: root, size: S, height: hAt, slopeAt, waterLevel: level, isWater: (x, z) => hasWater && hAt(x, z) < level,
    metalAt, nodes, vents, starts, vegCount, trees, hideTree, burnTree, clearArea,
    setNodeUsed: (i, used = true) => marks?.setNodeUsed(i, used), setVentUsed: (i, used = true) => marks?.setVentUsed(i, used),
    highlightNodes: (on = true) => marks?.highlightNodes(on), highlightVents: (on = true) => marks?.highlightVents(on),
    // flat map colour [r, g, b] 0..255 at a point, for the minimap
    colorAt(x, z) {
      const h = hAt(x, z), p = pal, d = level - h; let c;
      if (d > .1) c = mc.set(def.water.shallow).lerp(mc2.set(def.water.deep), clamp(d / (def.water.depth ?? 9)));
      else {
        const sl = slopeAt(x, z), m = maskAt(x, z, h);
        c = mc.set(def.shade?.metalAll ? p.metal : sl > sh.rockSlope ? p.rock : def.shade?.snowAll || h > sh.snowLine ? p.snow : hasWater && h - level < (sh.sandH ?? 1.6) || m[3] > .5 ? p.sand : m[0] > .5 ? p.grass1 : m[0] > .3 ? p.grass2 : p.dirt);
        if (m[2] > .7 && p.special) c.lerp(mc2.set(p.special), .5);
        const e = step, dx = hAt(x + e, z) - hAt(x - e, z), dz = hAt(x, z + e) - hAt(x, z - e); c.multiplyScalar(clamp(1 - (dx + dz) / e * .22, .6, 1.3));
      }
      c.convertLinearToSRGB(); return [Math.min(255, c.r * 255 | 0), Math.min(255, c.g * 255 | 0), Math.min(255, c.b * 255 | 0)];
    },
    // light of the game's day: call after update(), el and az of the sun in radians
    setDay(el, az) {
      const q = daylight(el, az), d = S * .9, c = Math.cos(q.el); cam.sky = true; cam.day = q.day; glintU.value = q.glint; sun.intensity *= q.key; hemi.intensity *= q.fill;
      sun.position.set(Math.sin(q.az) * c * d, Math.sin(q.el) * d, Math.cos(q.az) * c * d); sun.target.position.set(0, 0, 0); if (q.sun) sun.color.setHSL(.13 - .04 * q.warm, .2 + .3 * q.warm, .95 - .2 * q.warm); else sun.color.setHSL(.6, .45, .8); if (q.sun) sun.color.multiply(sunTint);
      if (skyG) skyG.userData.mat.uniforms.sunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      sun.shadow.autoUpdate = q.key > 0 || !sun.shadow.map;
    },
    setOutsideFog(k, rgb) { sur?.setOutsideFog(k, rgb); },
    // 'low' | 'medium' | 'high', can be changed at any time during a match
    setQuality(name) {
      Q = QUALITY[name] || QUALITY.high; vegOut.visible = Q.outside; for (const m of shades) m.castShadow = Q.plantShadow;
      for (const m of [tmat, wmat, sur?.wmat]) if (m && !!m.defines?.LOWQ !== !!Q.plain) { m.defines = {...m.defines}; if (Q.plain) m.defines.LOWQ = 1; else delete m.defines.LOWQ; m.needsUpdate = true; } // simpler ground and water shading
      if (sun.shadow.mapSize.x !== Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      amb?.setQuality(Q.weather); if (wth) wth.group.traverse(p => { if (p.isPoints || p.isLineSegments) { const g = p.geometry, n = g.attributes.position.count; g.setDrawRange(0, 2 * Math.floor(n * Q.weather / 2)); } });
    },
    sky: {top: new THREE.Color(sk.top), horizon: new THREE.Color(sk.horizon), bottom: new THREE.Color(sk.bottom ?? sk.horizon)}, fog,
    light: {dir: sunDir.clone(), color: new THREE.Color(sk.sunCol), intensity: sunI, ambient: {sky: new THREE.Color(sk.hemiSky), ground: new THREE.Color(sk.hemiGround), intensity: hemiI}, elevation: sk.sunEl, azimuth: sk.sunAz},
    wind: {...def.wind}, energy: {...def.energy}, gravity: def.gravity ?? 1, sun, hemi,
    apply(scene) { skyScene = scene; scene.fog = fog; scene.background = new THREE.Color(sk.fogCol ?? sk.horizon); },
    update(dt, t, focus = focus0) {
      // a missing or broken time would turn into NaN in the shaders and paint the ground black: keep an own clock for that case
      dt = Number.isFinite(dt) ? dt : 0; clock = t = Number.isFinite(t) ? t : clock + dt; if (!Number.isFinite(focus.x + focus.y + focus.z)) focus = focus0;
      sur?.setBorder(half - Math.max(Math.abs(focus.x), Math.abs(focus.z)));
      vegU.vTime.value = t; vegU.vWind.value = def.wind.strength; tmat.userData.u.tQ.value.w = t;
      // ground levelled under a building near the coast: refresh depth and shoreline (at most twice a second)
      if (field && wet && Math.abs(t - padT) > .5) { wet = false; field.refresh(k => H[k]); padT = t; }
      if (wmat) wmat.uniforms.uTime.value = t; if (sur?.wmat) sur.wmat.uniforms.uTime.value = t;
      root.worldToLocal(inv.copy(cam.p)); cam.f = focus; cam.d = cam.seen ? Math.hypot(inv.x - focus.x, inv.y - level * hasWater, inv.z - focus.z) : S * .7;
      fog.near = cam.d + f0; fog.far = cam.d + f1;
      { // sky, haze and water follow the daylight the game puts on the sun
        const k = cam.day ?? 1, q = dayU.value; q.set(lerp(.2, 1, k), lerp(.27, 1, k), lerp(.44, 1, k), k); fog.color.copy(fogC); fog.color.r *= q.x; fog.color.g *= q.y; fog.color.b *= q.z;
        if (skyScene?.background?.isColor) skyScene.background.copy(fog.color);
      } if (skyG) skyG.userData.dome.position.copy(inv);
      // small plants and the thin ink lines of trees are skipped where they would be smaller than a pixel
      lodTiles(inv, fog.far); for (const [b, g] of vegTiles) g.visible = b.center.distanceTo(inv) - b.radius < fog.far; // nothing is drawn behind the haze
      for (const g of lod) { const b = g.children[0]?.boundingSphere; if (b) g.visible = b.center.distanceTo(inv) - b.radius < Q.cover * (g.userData.tall ? 2.4 : 1.2); }
      for (const [b, ls] of inks) { const v = b.center.distanceTo(inv) - b.radius < Q.ink; for (const l of ls) l.visible = v; }
      if (skyG) { skyG.userData.mat.uniforms.time.value = t; if (skyG.userData.clouds) for (const c of skyG.userData.clouds) c.rotation.y = t * .004; }
      marks?.update(t); amb?.update(dt, t, focus, cam.d, dayU.value.w, sunU.value);
      if (wth) {
        wth.update(dt, t, focus, cam.d);
        const f = wth.flash; hemi.intensity = hemiI * (1 + f * 2.5); sun.intensity = sunI * (1 + f * 1.5);
        if (skyG) skyG.userData.mat.uniforms.flash.value = f * .55;
      }
    },
    dispose() {
      marks?.dispose(); amb?.dispose(); sur?.dispose(); lodTiles.dispose(); sun.shadow.map?.dispose(); sun.shadow.map = null;
      root.traverse(ob => {
        if (ob.geometry && !ob.geometry.userData.keep && !ob.isInstancedMesh) ob.geometry.dispose();
        if (ob.isInstancedMesh && ob.name !== 'keep') ob.dispose?.();
        const mm = ob.material; if (mm && !mm.userData?.shared && (ob.name === 'ground' || ob.name === 'water' || ob.name === 'skirt' || ob.isSprite)) { mm.map?.dispose(); mm.dispose(); }
      });
      wmat?.userData.ht?.dispose();
      root.removeFromParent();
    }
  };
}

// The ground in square tiles that share one vertex buffer: tiles outside the view are skipped and distant ones drawn with bigger
// triangles. Border edges keep every vertex, so no crack opens between two levels.
// plain: walls of metal maps keep clean edges: squares are cut along their flatter diagonal, and in the distance they are whole squares instead of fans, never more than two steps wide.
function terrainTiles(geo, mat, {N, CH, S, H, plain}) {
  const W = N + 1, step = S / N, half = S / 2, terrain = new THREE.Group(), tiles = [], info = []; terrain.name = 'terrain'; terrain.geometry = geo;
  const index = (ci, cj, s) => { // blocks of s x s squares, each a fan around its middle
    const out = []; if (s === 1) { for (let j = cj; j < cj + CH; j++) for (let i = ci; i < ci + CH; i++) { const a = j * W + i, b = a + W; if (plain && Math.abs(H[a] - H[b + 1]) < Math.abs(H[b] - H[a + 1])) out.push(a, b, b + 1, a, b + 1, a + 1); else out.push(a, b, a + 1, b, b + 1, a + 1); } return out; }
    for (let j = cj; j < cj + CH; j += s) for (let i = ci; i < ci + CH; i += s) {
      const mid = (j + s / 2) * W + i + s / 2, ring = [], side = (x, z, dx, dz, fine) => { for (let q = 0; q < s; q += fine ? 1 : s) ring.push((z + dz * q) * W + x + dx * q); };
      side(i, j, 0, 1, i === ci); side(i, j + s, 1, 0, j + s === cj + CH); side(i + s, j + s, 0, -1, i + s === ci + CH); side(i + s, j, -1, 0, j === cj);
      if (plain && ring.length === 4) { const [a, b, c, d] = ring; if (Math.abs(H[a] - H[c]) < Math.abs(H[b] - H[d])) out.push(a, b, c, a, c, d); else out.push(a, b, d, b, c, d); continue; }
      for (let q = 0; q < ring.length; q++) out.push(mid, ring[q], ring[(q + 1) % ring.length]);
    }
    return out;
  };
  for (let cj = 0; cj < N; cj += CH) for (let ci = 0; ci < N; ci += CH) {
    let lo = 1e9, hi = -1e9; for (let j = cj; j <= cj + CH; j++) for (let i = ci; i <= ci + CH; i++) { const h = H[j * W + i]; lo = Math.min(lo, h); hi = Math.max(hi, h); }
    const r = CH * step / 2, c = new THREE.Vector3(-half + ci * step + r, (lo + hi) / 2, -half + cj * step + r), ball = new THREE.Sphere(c, Math.hypot(r * 1.415, (hi - lo) / 2 + 12)), geos = [];
    const level = k => { if (!geos[k]) { const g = geos[k] = new THREE.BufferGeometry(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(index(ci, cj, 1 << k)), 1)); g.boundingSphere = ball; g.boundingBox = new THREE.Box3().setFromCenterAndSize(c, new THREE.Vector3(r * 2, hi - lo + 24, r * 2)); } return geos[k]; };
    const m = new THREE.Mesh(level(plain ? 1 : 2), mat); m.name = 'ground'; m.receiveShadow = m.castShadow = true; terrain.add(m); tiles.push(m); info.push({m, c, r, level, geos});
  }
  const lodTiles = (p, far) => { for (const q of info) { const d = Math.hypot(Math.max(0, Math.abs(p.x - q.c.x) - q.r), p.y - q.c.y, Math.max(0, Math.abs(p.z - q.c.z) - q.r)); q.m.visible = d < far; if (q.m.visible) { const g = q.level(d < (plain ? 1000 : 750) ? 0 : plain || d < 1500 ? 1 : 2); if (q.m.geometry !== g) q.m.geometry = g; } } };
  lodTiles.dispose = () => { for (const q of info) for (const g of q.geos) g?.dispose(); };
  return {terrain, tiles, lodTiles};
}

// Ground colours a little calmer than the plants and the armies standing on them, so units stand out.
function groundTone(pal, k) {
  const out = {}, c = new THREE.Color(), hsl = {};
  for (const [n, v] of Object.entries(pal)) { if (n === 'special' || n === 'snow') { out[n] = v; continue; } c.set(v).getHSL(hsl); c.setHSL(hsl.h, hsl.s * k, hsl.l * (.9 + .1 * k)); out[n] = c.getHex(); }
  return out;
}

// Keep the sun's shadow map tight around what the camera looks at (crisp shadows on big maps). Only the ortho bounds move,
// so callers may still place the sun however they like.
function followShadow(sun, cam, S) {
  const sh = sun.shadow, c = sh.camera, base = sh.updateMatrices.bind(sh), look = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  sh.updateMatrices = light => {
    a.setFromMatrixPosition(light.matrixWorld); b.setFromMatrixPosition(light.target.matrixWorld); look.lookAt(a, b, up).setPosition(a).invert();
    const st = Math.log2(1.12), rad = Math.min(S * .74, 1300, Math.pow(2, Math.ceil(Math.log2(Math.max(110, cam.d * 1.02 + 30)) / st) * st)), f = cam.f; // in steps, so the grid of the shadows does not swim while zooming
    const se = Math.min(1, Math.ceil(Math.abs(a.y - b.y) / Math.max(1e-6, a.distanceTo(b)) * 10) / 10), ry = f ? Math.min(rad, rad * se + 50) : rad; if (f) v.set(f.x, 0, f.z).applyMatrix4(look); else v.set(0, 0, 0); // seen from a low sun the ground is a flat strip: all lines of the map go there
    const px = 2 * rad / sh.mapSize.x, py = 2 * ry / sh.mapSize.y, x = Math.round(v.x / px) * px, y = Math.round(v.y / py) * py;
    c.left = x - rad; c.right = x + rad; c.top = y + ry; c.bottom = y - ry; c.near = f ? Math.max(1, -v.z - rad * 1.5 - 200) : 1; c.far = f ? -v.z + rad * 1.5 + 200 : S * 2.4; sh.bias = -(.3 + px * .8) / (c.far - c.near); c.updateProjectionMatrix(); sh.normalBias = Math.min(1.6, .12 + px * 1.8);
    base(light);
  };
}

function buildSkirt(H, N, S, base, pal, level, water) {
  const W = N + 1, half = S / 2, step = S / N, g = new THREE.Group(); g.name = 'skirt';
  const rows = [0, .03, .22, .45, .7, 1], cols = [pal.skirtTop ?? pal.dirt, pal.skirtTop ?? pal.dirt, pal.rock, pal.rock2, pal.rock, pal.skirtBot ?? 0x2a2420].map(c => new THREE.Color(c));
  const edges = [i => [i, 0, 0, -1], i => [N, i, 1, 0], i => [N - i, N, 0, 1], i => [0, N - i, -1, 0]];
  const pos = [], col = [], idx = [], wpos = [], widx = [];
  for (const e of edges) {
    const b0 = pos.length / 3, w0 = wpos.length / 3;
    for (let k = 0; k <= N; k++) {
      const [i, j] = e(k), x = -half + i * step, z = -half + j * step, top = H[j * W + i];
      rows.forEach((r, ri) => { const y = r < .04 ? top - r * 40 : lerp(top - 1.2, base, r); pos.push(x, y, z); col.push(cols[ri].r, cols[ri].g, cols[ri].b); });
      if (level != null) { wpos.push(x, level, z, x, Math.min(top, level), z); }
    }
    const R = rows.length;
    for (let k = 0; k < N; k++) for (let r = 0; r < R - 1; r++) { const a = b0 + k * R + r, b = a + R; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    if (level != null) for (let k = 0; k < N; k++) { const a = w0 + k * 2, b = a + 2; widx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sg.setIndex(idx); sg.computeVertexNormals();
  const sm2 = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide});
  const sk = new THREE.Mesh(sg, sm2); sk.name = 'skirt'; g.add(sk);
  if (level != null) {
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wg.setIndex(widx);
    const wm = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({color: water.style === 'lava' ? 0xd8400c : water.deep, transparent: water.style !== 'lava', opacity: .62, side: THREE.DoubleSide, depthWrite: false}));
    wm.name = 'skirt'; wm.renderOrder = 3; g.add(wm);
  }
  return g;
}

function steam(vents, wind, mats) {
  const n = 48, geo = new THREE.BufferGeometry(), p = [], s = [], on = [];
  for (const v of vents) for (let i = 0; i < n; i++) { p.push(v.x, v.y, v.z); s.push(i / n + Math.random() * .02); on.push(1); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 1)); geo.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {t: {value: 0}, wd: {value: new THREE.Vector2(Math.sin(wind.dir), Math.cos(wind.dir)).multiplyScalar(wind.strength * 8)}},
    vertexShader: `uniform float t; uniform vec2 wd; attribute float aS, aOn; varying float vL;
void main(){ float l = fract(t * .22 + aS); vL = l; vec3 p = position + vec3(sin(aS * 91.) * 1.5 * l + wd.x * l, 1.5 + l * 26., cos(aS * 57.) * 1.5 * l + wd.y * l);
  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aOn * (3.5 + l * 11.) * 300. / max(-mv.z, 1.); }`,
    fragmentShader: `varying float vL; void main(){ vec2 q = gl_PointCoord - .5; float r = length(q); if (r > .5) discard;
  float shade = step(.0, -q.x - q.y) * .12; gl_FragColor = vec4(vec3(.95 - shade), (1. - vL) * .75 * (1. - smoothstep(.35, .5, r))); }`
  });
  mats.push(mat); const P = new THREE.Points(geo, mat); P.frustumCulled = false; P.renderOrder = 6; return P;
}
