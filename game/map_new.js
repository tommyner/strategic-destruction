// More maps: island seas for naval war and all-metal worlds. Same format as map_defs.js. Owned by the level agent (WORLD).
// Recipes here think in ground units: 1 unit = half the ground plan (about 500 m) on every match size, N.k = how many of them fit from the middle to the edge.
import {DMath as Math, sq} from './dmath.js'; // same bits in every browser
import {sm, lerp, clamp, terrace, buckets} from './map_noise.js';
import {pal, water, sky, grass, rocks} from './map_defs.js';

const abs = Math.abs, hyp = Math.hypot, sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, floor = Math.floor;
const P4 = k => [[-k, -k], [k, k], [-k, k], [k, -k]];
// repeatable random number 0..1 of a grid cell
const hash = (i, j, s = 0) => { let t = Math.imul(i * 374761393 + j * 668265263 + s * 974634777 | 0, 1274126177); t = Math.imul(t ^ t >>> 13, 1103515245); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
// height of land on a deep sea: 0 = open sea, 1 = land, soft beaches between
const isle = (U, V, N, k, x, z, r) => { const dx = U - x * k, dz = V - z * k, d = hyp(dx, dz); return d > r * 1.9 ? 0 : sm(r * 1.22, r * .78, d * (1 + .3 * N.n(U / k * 3.1 + x * 7, V / k * 3.1 + z * 5))); };
// islands strewn over the sea, one try per cell. chance and radius in ground units
const strewn = (U, V, N, k, {cell, chance, r0, r1, s = 0}) => {
  let b = 0; const i0 = floor(U / cell), j0 = floor(V / cell);
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { if (hash(i, j, s) > chance) continue; const r = lerp(r0, r1, hash(i, j, s + 1)); b = max(b, isle(U, V, N, k, (i + .25 + .5 * hash(i, j, s + 2)) * cell / k, (j + .25 + .5 * hash(i, j, s + 3)) * cell / k, r)); }
  return b;
};
// home islands: big enough for a base, with a deep bay on the side of the enemy as a harbour
const harbourHomes = (h, U, V, N, k, starts, top, deep, r0 = .37) => {
  const r = r0 * Math.pow(k, .4);
  for (const [x, z] of starts) {
    const d = hyp(U - x * k, V - z * k); if (d > r * 2.2) continue;
    h = lerp(h, max(h, top + N.fbm(U / k * 5, V / k * 5, 3) * 3), isle(U, V, N, k, x, z, r));
    const l = hyp(x, z), bx = x * k - x / l * r, bz = z * k - z / l * r; h = lerp(h, deep, sm(.24, .13, hyp(U - bx, V - bz)));
  }
  return h;
};
const SEA = {kind: 'sea', flatR: 104, coreR: 72, size: 576};
const seaNodes = (extra, o = {}) => ({perStart: 5, extra, water: true, deep: 17, ...o});
const METAL = {kind: 'metal', metal: 'everywhere', size: 576, wander: 0, nodes: {perStart: 0, extra: 0}};
const plate = (c, o = {}) => ({grass1: c, grass2: c, dirt: c, sand: c, metal: c, rock: 0xa7b0ba, rock2: 0x5d6670, snow: 0xffffff, seabed: 0x46525a, ore: 0xd8b04a, skirtTop: 0x5d6670, skirtBot: 0x2a2e34, ...o});
const works = (a, b, n = 1) => [{t: 'pylon', n: 40 * n, sl: .1, c: [a, b]}, {t: 'tank', n: 26 * n, sl: .08, c: [0xc8ccd0, b], sc: [.9, 1.3]}, {t: 'scrap', n: 90 * n, sl: .4, c: [a, b, 0x5d6670]}, rocks([a], 80, {sc: [.5, 1]})];
// a steel deck standing in the deep sea: straight sides (n corners), sheer edges, one flat top. x, z, r in ground units
const deckAt = (U, V, x, z, r, n = 6, rot = 0) => { const a = Math.atan2(V - z, U - x) - rot, w = 2 * Math.PI / n, d = hyp(U - x, V - z) * cos(a - w * Math.round(a / w)); return sm(r + .018, r - .012, d); };
// all metal, all water: every side starts on its own deck, nothing on land joins them. rafts: [x, z, r, corners, height] in map halves
const decks = ({starts, r0 = .33, n = 6, rot = .26, floor: fl = -21, rafts = [], sea = null}) => function (u, v, N) {
  const k = N.k, U = u * k, V = v * k, g = Math.pow(k, .4); let h = fl + terrace(N.fbm(U * 1.3, V * 1.3, 3) * 7, 2, .8); if (sea) h = sea(h, u, v, N);
  for (const [x, z, r, m = 4, y = 4.5] of rafts) h = lerp(h, y, deckAt(U, V, x * k, z * k, r * g, m, rot * 2));
  for (const [x, z] of starts) { const r = r0 * g; h = lerp(h, 6, deckAt(U, V, x * k, z * k, r, n, rot)); }
  return h;
};
const near = f => abs(f - Math.round(f)); // distance to the next whole number, 0..0.5

const S_BRACK = P4(.66), S_STORM = [[-.68, -.62], [.68, .62], [-.68, .62], [.68, -.62]], S_LANTERN = [[-.72, -.6], [.72, .6], [-.74, .5], [.74, -.5], [0, -.76], [0, .76]], S_DEEP = [[-.68, .1], [.68, -.1]], S_SHIVER = [[0, -.72], [0, .72], [-.72, 0], [.72, 0]], S_EMBER = P4(.68);

const S_ANCHOR = [[-.62, -.5], [.62, .5]], S_RAFT = P4(.62), S_FOUND = [[-.68, 0], [.68, 0], [0, -.68], [0, .68]];
// seven steel islands with straight, uneven outlines, each its own shape: corners round the middle in units of the island's radius, long shore bays are harbours
const ANVILS = [
  [.70, -.08, .29, [[-1, -.35], [-.35, -.95], [.5, -.9], [1, -.2], [.55, .1], [.95, .7], [.1, .98], [-.75, .7]]],
  [-.72, .10, .30, [[-.95, -.7], [.25, -.98], [.95, -.5], [.8, .45], [.3, .55], [.2, 1], [-.65, .9], [-1, .2]]],
  [.36, .67, .27, [[-.9, -.5], [0, -.95], [.95, -.45], [1, .55], [.35, .5], [-.1, 1], [-.95, .5]]],
  [-.22, -.74, .28, [[-1, -.1], [-.55, -.85], [.6, -.9], [1.02, .15], [.45, .9], [-.05, .5], [-.7, .85]]],
  [-.31, .73, .28, [[-.85, -.75], [.7, -.9], [.98, 0], [.6, .85], [-.2, .95], [-.45, .4], [-1, .35]]],
  [.40, -.65, .27, [[-.95, -.55], [-.2, -.6], [.15, -1], [.95, -.6], [.85, .6], [-.1, .98], [-.9, .5]]],
  [-.66, -.42, .25, [[-.9, .15], [-.75, -.8], [.35, -.95], [.98, -.2], [.65, .85], [-.35, .95]]]];
// metres (in units of the radius) into a shape with corners p, negative outside
const inShape = (x, z, p) => { let d = 9, on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, az] = p[j], [bx, bz] = p[i], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1); d = min(d, hyp(x - ax - ex * t, z - az - ez * t)); if ((az > z) !== (bz > z) && x < ax + (z - az) / ez * ex) on = !on; } return on ? d : -d; };
export const DEFS_NEW = [
// ---------- sea ----------
{...SEA, id: 'brackwater_ring', name: 'Brackwater Ring', biome: 'Broken atoll', seed: 307, metal: 'nodes',
  waterInfo: 'Deep open sea inside a broken ring of islets', weatherInfo: 'Fresh breeze', weather: 'clear',
  blurb: 'Four harbour islands around a wide deep basin. A broken ring of islets guards the richest deposits, many more lie on the sea floor.',
  starts: S_BRACK, nodes: seaNodes(22), vents: 2, wind: {dir: .8, strength: .8}, energy: {solar: 1.1, wind: 1.2, tidal: 1.5},
  height(u, v, N) {
    const k = N.k, U = u * k, V = v * k; let h = -13 + N.fbm(u * 2, v * 2, 4) * 3;
    const d = hyp(u, v), ring = sm(.1, .04, abs(d - .4) * Math.pow(k, .7)) * sm(.02, .3, N.n(u * 2.6 + 4, v * 2.6));
    h = lerp(h, 5 + N.fbm(u * 6, v * 6, 3) * 5, ring); h = lerp(h, 6 + N.u01(u * 5, v * 5) * 9, strewn(U, V, N, k, {cell: .62, chance: .34, r0: .07, r1: .16}));
    return harbourHomes(h, U, V, N, k, S_BRACK, 8, -12);
  },
  marks: [{t: 'lm_light', u: .3, v: -.25, r: .3, h: [2, 30], s: 1.3}, {t: 'lm_wreck', u: 0, v: .4, r: .4, h: [-2, 3], wet: 1, s: 1.3}],
  pal: pal({grass1: 0x86bf5a, grass2: 0x68a24a, sand: 0xeedcae, seabed: 0xb8b890, rock: 0x8e8674, rock2: 0xa49c88}), water: water({shallow: 0x58d0d0, deep: 0x1a5598, depth: 12, wave: .35}), shade: {sandH: 2.4},
  sky: sky({top: 0x3f93e4, horizon: 0xcdeaf8, sunEl: .9}),
  veg: [{t: 'round', n: 260, h: [2, 99], patch: .5, c: [0x6cba48, 0x58a43e]}, {t: 'palm', n: 260, h: [.8, 8], c: [0x5ab83a, 0x6ac84a]}, {t: 'bush', n: 300, h: [1.5, 99], c: [0x6cae3f, 0x86c04c]}, grass([0x86bf5a, 0x98cf66], 1500, {h: [2, 99]}), {t: 'coral', n: 420, w: 'under', d: [1, 7], c: [0xff9a7a, 0xffd06a, 0xc87ad0]}, rocks([0x8e8674], 140)]},
{...SEA, id: 'stormglass_straits', name: 'Stormglass Straits', biome: 'Storm sea', seed: 311, metal: 'nodes',
  waterInfo: 'Two long straits between rocky island chains', weatherInfo: 'Heavy rain, lightning', weather: 'storm',
  blurb: 'Two rugged island chains run through a black, rain-swept sea. Whoever closes the straits between them starves the other side.',
  starts: S_STORM, nodes: seaNodes(22), vents: 3, wind: {dir: 1.4, strength: 1.1}, energy: {solar: .5, wind: 1.7, tidal: 1.7},
  height(u, v, N) {
    const k = N.k, U = u * k, V = v * k; let h = -14 + N.fbm(u * 2.4, v * 2.4, 4) * 3.5;
    for (const [c, s] of [[-.2, 1], [.22, 2]]) { const a = abs(u - c - .06 * sin(v * 4 + s)) * Math.pow(k, .6), seg = sm(-.12, .1, N.n(v * 1.9 + s * 9, s * 3)); h = lerp(h, 7 + N.ridge(u * 4, v * 4, 4) * 20, sm(.13, .06, a + .05 * N.n(u * 5, v * 5)) * seg); }
    h = lerp(h, 5 + N.u01(u * 5, v * 5) * 12, strewn(U, V, N, k, {cell: .7, chance: .3, r0: .06, r1: .14, s: 5}));
    return harbourHomes(h, U, V, N, k, S_STORM, 9, -12);
  },
  marks: [{t: 'lm_light', u: -.2, v: 0, r: .3, h: [4, 40], s: 1.5}, {t: 'lm_wreck', u: .2, v: .2, r: .4, h: [-2, 3], wet: 1}],
  pal: pal({grass1: 0x5e8a50, grass2: 0x4c7844, dirt: 0x66594a, sand: 0xb4a88a, rock: 0x5a6068, rock2: 0x6c727a, seabed: 0x46585a}), water: water({shallow: 0x568e9c, deep: 0x162c44, foam: 0xdce8f0, wave: .7, alpha: .88, depth: 11}), shade: {rockSlope: .26, lineDark: .45},
  sky: sky({top: 0x202834, horizon: 0x566472, bottom: 0x3a4450, fogCol: 0x505c68, fog: [.5, 2], sunCol: 0xb8c8dc, sunInt: 1.4, sunEl: .9, hemiSky: 0xacb8c8, hemiGround: 0x4a5a4e, hemiInt: 1.9, clouds: {n: 28, color: 0x4a5460, y: .16, scale: 1.4, inner: .6}}),
  veg: [{t: 'pine', n: 420, h: [2, 40], patch: .5, c: [0x2f5a42, 0x3a6a48]}, {t: 'bush', n: 260, h: [1, 99], c: [0x44783e]}, grass([0x5e8a50, 0x4c7844], 1500, {h: [1.5, 99]}), rocks([0x6c727a], 300), {t: 'boulder', n: 90, h: [.2, 6], sl: .5, c: [0x6c727a]}]},
{...SEA, id: 'lantern_shoals', name: 'Lantern Shoals', biome: 'Dusk lagoon', seed: 313, metal: 'nodes',
  waterInfo: 'Countless sandbanks, channels and deep pools', weatherInfo: 'Warm dusk, drifting light', weather: 'spores', sporeCol: 0xffd27a, sporeCol2: 0xffa86a,
  blurb: 'Low sandbanks and palm islets glow in the last light. Small ships and hovercraft slip through the shoals, heavy ships need the deep pools.',
  starts: S_LANTERN, nodes: seaNodes(26, {perStart: 5}), vents: 2, wind: {dir: 2.9, strength: .45}, energy: {solar: .8, wind: .8, tidal: 1.4},
  height(u, v, N) {
    const k = N.k, U = u * k, V = v * k; let h = -10.5 + N.fbm(u * 2.2, v * 2.2, 4) * 4;
    h = lerp(h, -1.4 + N.n(u * 8, v * 8) * 1.2, sm(.6, .68, N.u01(u * 3.4 + 7, v * 3.4 - 2, 3)));
    h = lerp(h, 3.5 + N.u01(u * 6, v * 6) * 4, strewn(U, V, N, k, {cell: .48, chance: .42, r0: .05, r1: .13, s: 11}));
    return harbourHomes(h, U, V, N, k, S_LANTERN, 6, -11, .33);
  },
  marks: [{t: 'lm_light', u: 0, v: 0, r: .3, h: [1.5, 20], s: 1.5}, {t: 'lm_stilts', u: .35, v: .1, r: .3, h: [-1.6, 2.5], wet: 1, s: 1.3}],
  pal: pal({grass1: 0x8eb45a, grass2: 0x6f984c, sand: 0xf0cf9a, dirt: 0xa07a56, seabed: 0xc8a888, rock: 0x86706a, rock2: 0x9c8480}), water: water({shallow: 0x68c8c0, deep: 0x2c4a88, foam: 0xfff0dc, depth: 9, wave: .16}), shade: {sandH: 2.6},
  sky: sky({top: 0x3a4a92, horizon: 0xf4a878, bottom: 0xb07a78, fogCol: 0xd8a08c, sunCol: 0xffc48a, sunEl: .42, sunAz: -1.1, sunInt: 2.3, hemiSky: 0xe0c8e8, hemiGround: 0x6a6a60, clouds: {n: 16, color: 0xffc8a8, y: .2}}),
  veg: [{t: 'palm', n: 520, h: [.6, 9], sl: .25, c: [0x6aa83a, 0x86b84a]}, {t: 'bush', n: 300, h: [1.2, 99], c: [0x7cae45, 0xd88a5a]}, grass([0x8eb45a, 0xb0c46a], 1500, {h: [1.5, 99]}), {t: 'reeds', n: 260, h: [.2, 2], wet: 2.5, c: [0xb0a050]}, {t: 'coral', n: 500, w: 'under', d: [.7, 6], c: [0xffa05a, 0xff7a8a, 0xffd86a]}]},
{...SEA, id: 'leviathan_deep', name: 'Leviathan Deep', biome: 'Open ocean', seed: 317, metal: 'nodes',
  waterInfo: 'One vast ocean, almost no land between the bases', weatherInfo: 'Long swell, sun', weather: 'clear',
  blurb: 'Two large islands face each other across an ocean. Nearly all metal lies on the sea floor: fleets, submarines and platforms decide.',
  starts: S_DEEP, nodes: seaNodes(26, {perStart: 6}), vents: 2, wind: {dir: 5.6, strength: 1}, energy: {solar: 1, wind: 1.3, tidal: 1.8},
  height(u, v, N) {
    const k = N.k, U = u * k, V = v * k; let h = -14.5 + N.fbm(u * 1.8, v * 1.8, 4) * 3 + N.ridge(u * 1.6 + 2, v * 1.6, 3) * 5;
    h = lerp(h, 5 + N.u01(u * 5, v * 5) * 7, strewn(U, V, N, k, {cell: .95, chance: .24, r0: .05, r1: .11, s: 17}));
    return harbourHomes(h, U, V, N, k, S_DEEP, 9, -13, .44);
  },
  marks: [{t: 'lm_wreck', u: 0, v: 0, r: .6, h: [-3, 3], wet: 1, s: 1.5}, {t: 'lm_light', u: -.6, v: .1, r: .25, h: [2, 30], s: 1.4}],
  pal: pal({grass1: 0x74b858, grass2: 0x589a46, sand: 0xe8d8a8, seabed: 0x6c8c92, rock: 0x7e8684, rock2: 0x949c98}), water: water({shallow: 0x44b4d4, deep: 0x103e80, depth: 14, wave: .5}), shade: {sandH: 2.2},
  sky: sky({top: 0x2c84dc, horizon: 0xbfe0f4, sunEl: 1, clouds: {n: 22, color: 0xffffff, y: .2}}),
  veg: [{t: 'broadleaf', n: 320, h: [2, 99], patch: .5, c: [0x58a83e, 0x4a9638]}, {t: 'palm', n: 160, h: [.8, 6], c: [0x5ab83a]}, {t: 'bush', n: 260, h: [1.5, 99], c: [0x64ae40]}, grass([0x74b858, 0x86c866], 1300, {h: [2, 99]}), {t: 'coral', n: 360, w: 'under', d: [2, 9], c: [0x7ad8e8, 0xffa05a, 0xd06ad8]}, rocks([0x7e8684], 120)]},
{...SEA, id: 'shiverwake', name: 'Shiverwake', biome: 'Polar sea', seed: 331, metal: 'nodes',
  waterInfo: 'Ice-cold sea with shelves and drifting bergs', weatherInfo: 'Snow', weather: 'snow',
  blurb: 'White islands in steel-blue water, one at every compass point. Bergs crowd the lanes, a frozen crown in the middle holds a cluster of deposits.',
  starts: S_SHIVER, nodes: seaNodes(22), vents: 4, wind: {dir: 3.6, strength: 1}, energy: {solar: .6, wind: 1.5, tidal: 1.2},
  height(u, v, N) {
    const k = N.k, U = u * k, V = v * k, d = hyp(U, V), a = Math.atan2(V, U); let h = -12.5 + N.fbm(u * 2.2, v * 2.2, 4) * 3;
    h = lerp(h, 6 + N.ridge(u * 4, v * 4, 4) * 9, sm(.08, .03, abs(d - .34 * Math.pow(k, .5))) * sm(.15, .5, abs(sin(a * 2 + .6))));
    h = lerp(h, 7 + N.ridge(u * 3, v * 3, 4) * 20, strewn(U, V, N, k, {cell: .72, chance: .36, r0: .07, r1: .17, s: 23}));
    return harbourHomes(h, U, V, N, k, S_SHIVER, 8, -12);
  },
  marks: [{t: 'lm_ice', u: .35, v: .35, r: .3, h: [2, 30], s: 1.5}, {t: 'lm_ice', u: -.35, v: -.3, r: .3, h: [2, 30], s: 1.4}],
  pal: pal({grass1: 0xe6eff6, grass2: 0xd4e2ee, dirt: 0xb8c8d6, sand: 0xc8d8e2, rock: 0x74889c, rock2: 0x8ea2b4, seabed: 0x56788c}), water: water({shallow: 0x74c4d8, deep: 0x17466e, foam: 0xffffff, depth: 11, wave: .35}), shade: {snowAll: true, rockSlope: .28},
  sky: sky({top: 0x6a9ccc, horizon: 0xe4eef6, fogCol: 0xdae6f0, fog: [.7, 2.4], sunEl: .5, sunCol: 0xffeedc, hemiGround: 0x8aa0b4, clouds: {n: 18, color: 0xf0f6fc, y: .22}}),
  veg: [{t: 'snowpine', n: 340, h: [2, 40], sl: .25, patch: .5, sc: [.8, 1.3]}, {t: 'berg', n: 70, w: 'on', d: [6, 99], c: [0xf0f8ff, 0xd8ecf8], sc: [.7, 1.5]}, {t: 'boulder', n: 110, h: [.5, 30], sl: .5, c: [0x8ea2b4, 0xd8e4ee]}, rocks([0x8ea2b4], 220)]},
{...SEA, id: 'ember_isles', name: 'Ember Isles', biome: 'Volcanic sea', seed: 337, metal: 'rich',
  waterInfo: 'Dark warm sea between volcanic cones', weatherInfo: 'Ash fall', weather: 'ash',
  blurb: 'Young volcanoes push out of a dark sea. Rich deposits and many hot vents, but the black cones leave little flat ground outside the harbours.',
  starts: S_EMBER, nodes: seaNodes(32, {sep: 18, amount: 1.1}), vents: 9, wind: {dir: 4.5, strength: .6}, energy: {solar: .7, wind: .9, tidal: 1.2, geo: 1.5},
  height(u, v, N) {
    const k = N.k, U = u * k, V = v * k; let h = -12 + N.fbm(u * 2.4, v * 2.4, 4) * 3.5; const c = strewn(U, V, N, k, {cell: .8, chance: .46, r0: .1, r1: .22, s: 29});
    h = lerp(h, 3 + 34 * Math.pow(c, 3) * N.u01(u * 2 + 3, v * 2) + N.ridge(u * 5, v * 5, 3) * 5, sm(0, .45, c)); if (c > .97) h -= 9 * sm(.97, 1, c);
    return harbourHomes(h, U, V, N, k, S_EMBER, 8, -12);
  },
  special: (u, v, h, N) => sm(.72, .82, N.u01(u * 5, v * 5, 2)) * sm(3, 9, h) * .9,
  marks: [{t: 'lm_fangs', u: 0, v: 0, r: .5, h: [2, 16], s: 1.4}],
  pal: pal({grass1: 0x6a6258, grass2: 0x575048, dirt: 0x5c4a42, sand: 0x4e4644, rock: 0x3c353a, rock2: 0x564b4e, seabed: 0x3c4448, special: 0xff7a24}), water: water({shallow: 0x4a9a98, deep: 0x142f40, foam: 0xe8e0d8, depth: 9, wave: .3}), shade: {specKind: 1, glow: 1.5, rockSlope: .27},
  sky: sky({top: 0x3a3440, horizon: 0xc07a5a, bottom: 0x5a4444, fogCol: 0x8c6456, fog: [.6, 2.3], sunCol: 0xffb888, sunEl: .55, sunInt: 2.2, hemiSky: 0xd8b8b0, hemiGround: 0x54484a, clouds: {n: 20, color: 0x6a5a5c, y: .18}}),
  veg: [{t: 'dead', n: 160, h: [1, 20], c: [0x4a4040, 0x5a4c48]}, {t: 'basalt', n: 120, h: [.5, 30], sl: .3, c: [0x4a4248, 0x3c353a]}, {t: 'bush', n: 260, h: [1.5, 14], c: [0x8a7a40, 0x6a7a44]}, grass([0x8a8050, 0x746c48], 1100, {h: [1.5, 14]}), rocks([0x564b4e, 0x3c353a], 320)]},
// ---------- all metal ----------
{...METAL, id: 'rivet_canyons', name: 'Rivet Canyons', biome: 'Metal canyons', seed: 401,
  waterInfo: 'None', weatherInfo: 'Clear, dry', weather: 'clear',
  blurb: 'Huge bolted blocks with straight canyons between them. Ramps lead up to every block: fight along the canyon floors or hold the roofs. All ground is metal.',
  starts: P4(.7), vents: 6, wind: {dir: .5, strength: .8}, energy: {solar: 1.1, wind: 1.1, tidal: 0},
  height(u, v, N) {
    const f = 1.5, A = u * N.k * f, B = v * N.k * f, i = floor(A), j = floor(B), a = A - i - .5, b = B - j - .5, top = 14 + 7 * floor(hash(i, j) * 3), ea = .5 - abs(a), eb = .5 - abs(b);
    const ra = sm(.13, .09, abs(b)) * (hash(i, j, 1) < .5 === a > 0 ? 1 : 0), rb = sm(.13, .09, abs(a)) * (hash(i, j, 2) < .5 === b > 0 ? 1 : 0); // one ramp on two sides of each block
    let h = 4 + (top - 4) * min(sm(.12, lerp(.15, .4, ra), ea), sm(.12, lerp(.15, .4, rb), eb)); return h + .5 * sm(.02, .03, near(A * 4)) * sm(.02, .03, near(B * 4));
  },
  marks: [{t: 'lm_dish', u: .3, v: -.3, r: .3, h: [3, 60], s: 1.5}],
  pal: plate(0x93a0a8, {rock: 0xb08a5a, rock2: 0x4f5a63}), water: {style: 'none'}, shade: {metalAll: true, rockSlope: .25, lineDark: .3},
  sky: sky({top: 0x5a8ab8, horizon: 0xe8d8c0, fogCol: 0xd8ccb8, sunCol: 0xffe4c0, sunEl: .7, hemiGround: 0x7a7064, clouds: {n: 8, color: 0xfff4e8, y: .3}}), veg: works(0x7a828c, 0xb08a5a)},
{...METAL, id: 'slagbreak_isles', name: 'Slagbreak Isles', biome: 'Plate islands', seed: 409, nodes: {perStart: 0, extra: 0, water: true},
  waterInfo: 'Coolant sea with plated floor, some bridges', weatherInfo: 'Steam and drizzle', weather: 'clear',
  blurb: 'Square islands of plate stand in a coolant sea, some joined by bridges, some not. Ships, hovercraft and tanks all have their own roads. All ground is metal, even the sea floor.',
  starts: P4(.68), vents: 6, wind: {dir: 2.2, strength: .7}, energy: {solar: .9, wind: .9, tidal: 1.3}, flatR: 110, coreR: 74,
  height(u, v, N) {
    const f = 1.35, A = u * N.k * f, B = v * N.k * f, i = floor(A), j = floor(B), a = A - i - .5, b = B - j - .5; let h = -9 + terrace(N.fbm(u * 2, v * 2, 3) * 4, 1.5, .8);
    const s = .22 + .15 * hash(i, j, 1), on = hash(i, j) < .82, q = max(abs(a), abs(b), (abs(a) + abs(b)) * .72); if (on) { h = lerp(h, 5, sm(s + .035, s, q)); h = lerp(h, 11, sm(s * .55 + .06, s * .55 - .04, q) * (hash(i, j, 2) < .5 ? 1 : 0)); }
    const bx = hash(floor(A + .5), j, 3) < .5, bz = hash(i, floor(B + .5), 4) < .5; // bridges to the neighbours
    if (bx) h = max(h, lerp(-9, 5, sm(.05, .032, abs(b)))); if (bz) h = max(h, lerp(-9, 5, sm(.05, .032, abs(a))));
    for (const [x, z] of P4(.68)) h = lerp(h, 6, sm(.37 * Math.pow(N.k, .3), .33 * Math.pow(N.k, .3), max(abs(u - x), abs(v - z)) * N.k)); return h;
  },
  marks: [{t: 'lm_dish', u: 0, v: 0, r: .4, h: [3, 60], s: 1.5}],
  pal: plate(0x86969a, {rock2: 0x4c5a60}), water: water({shallow: 0x62d0b0, deep: 0x1a5a5a, foam: 0xdcfff0, depth: 9, wave: .2}), shade: {metalAll: true, rockSlope: .25, lineDark: .3},
  sky: sky({top: 0x4a6a78, horizon: 0xb8d0c8, fogCol: 0xa8c0ba, fog: [.7, 2.4], sunCol: 0xf0ffe8, sunEl: .75, hemiGround: 0x54645e, clouds: {n: 20, color: 0xc8d8d4, y: .2}}), veg: works(0x64747a, 0x4aa890)},
// ---------- pure sea war on metal: one steel deck each, open water between ----------
{...METAL, id: 'anchor_fields', name: 'Anchor Fields', biome: 'Steel decks, open sea', seed: 503, size: 700, nodes: {perStart: 0, extra: 0, water: true}, seaWar: true,
  waterInfo: 'Deep sea everywhere, metal floor', weatherInfo: 'Fresh wind', weather: 'clear',
  blurb: 'Two great steel decks, a long way apart, and nothing but deep water between them. Room for a base and a few ground units each; the war is won by ships, submarines and aircraft. Metal can be drawn from the sea floor anywhere.',
  starts: S_ANCHOR, vents: 4, wind: {dir: .7, strength: .9}, energy: {solar: 1, wind: 1.3, tidal: 1.6}, flatR: 104, coreR: 72, height: decks({starts: S_ANCHOR, r0: .33, n: 6}),
  pal: plate(0x7f8d99, {rock2: 0x3f4c57}), water: water({shallow: 0x3f9fb4, deep: 0x0d3f58, foam: 0xe0f6ff, depth: 16, wave: .32}), shade: {metalAll: true, rockSlope: .25, lineDark: .3},
  sky: sky({top: 0x3f78b0, horizon: 0xc4dcec, fogCol: 0xb4d0e2, fog: [.8, 2.6], sunCol: 0xfff6e0, sunEl: .85, hemiGround: 0x4a5a66, clouds: {n: 24, color: 0xeef4f8, y: .22}}), veg: works(0x5f6d7a, 0xd8a040, .7)},
{...METAL, id: 'ironraft_sea', name: 'Ironraft Sea', biome: 'Steel decks and rafts', seed: 509, size: 700, nodes: {perStart: 0, extra: 0, water: true}, seaWar: true,
  waterInfo: 'Deep sea with small steel rafts', weatherInfo: 'Overcast', weather: 'clear',
  blurb: 'Four home decks in the corners of a dark sea. Small rafts between them are too small for a base but just right for guns, radar and repair pads. Whoever holds the rafts holds the sea lanes.',
  starts: S_RAFT, vents: 5, wind: {dir: 2.4, strength: .8}, energy: {solar: .9, wind: 1.2, tidal: 1.5}, flatR: 104, coreR: 72,
  height: decks({starts: S_RAFT, r0: .32, n: 8, rot: .39, rafts: [[0, 0, .15, 8], [-.3, .02, .07], [.3, -.02, .07], [.02, .32, .07], [-.02, -.32, .07], [0, .68, .09, 6], [0, -.68, .09, 6], [.7, 0, .09, 6], [-.7, 0, .09, 6]]}),
  pal: plate(0x8a8f92, {rock2: 0x4a5054}), water: water({shallow: 0x58a8a0, deep: 0x123f48, foam: 0xe4fff8, depth: 16, wave: .3}), shade: {metalAll: true, rockSlope: .25, lineDark: .3},
  sky: sky({top: 0x5a7484, horizon: 0xc0ccd0, fogCol: 0xaebcc2, fog: [.75, 2.4], sunCol: 0xf4f6f0, sunEl: .75, hemiGround: 0x4c585c, clouds: {n: 34, color: 0xc4ccd0, y: .2}}), veg: works(0x646c70, 0xc85a3a, .7)},
{...METAL, id: 'drowned_foundry', name: 'Drowned Foundry', biome: 'Sunken works', seed: 521, size: 700, nodes: {perStart: 0, extra: 0, water: true}, seaWar: true,
  waterInfo: 'Deep sea around a sunken steel works', weatherInfo: 'Sunset haze', weather: 'clear',
  blurb: 'Four decks look at a foundry that sank long ago. Its walls lie just under the waves: hovercraft and floating guns can use them, deep ships have to go around or through the gates. No land road leads to anyone.',
  starts: S_FOUND, vents: 6, wind: {dir: 1.4, strength: .7}, energy: {solar: 1.1, wind: 1, tidal: 1.5}, flatR: 104, coreR: 72,
  height: decks({starts: S_FOUND, r0: .33, n: 5, rot: .3, rafts: [[.36, .36, .09, 5], [-.36, -.36, .09, 5], [-.36, .36, .09, 5], [.36, -.36, .09, 5]], sea: (h, u, v) => { const d = max(abs(u), abs(v)), gate = min(abs(u), abs(v)) > .075 ? 1 : 0; return max(h, lerp(-24, -2, sm(.03, .018, abs(d - .27)) * gate), lerp(-24, -11, sm(.17, .15, d))); }}),
  pal: plate(0x93877c, {rock2: 0x4b4744}), water: water({shallow: 0x7fa88c, deep: 0x24424a, foam: 0xfff2dc, depth: 16, wave: .24}), shade: {metalAll: true, rockSlope: .25, lineDark: .3},
  sky: sky({top: 0x54608c, horizon: 0xf0c49a, fogCol: 0xd8b498, fog: [.8, 2.5], sunCol: 0xffd8a0, sunEl: .45, hemiGround: 0x5c5048, clouds: {n: 22, color: 0xf4d8c0, y: .2}}), veg: works(0x70645a, 0xe0803a, .7)},
{...METAL, id: 'seven_anvils', name: 'Seven Anvils', biome: 'Steel islands, open sea', seed: 547, size: 780, nodes: {perStart: 0, extra: 0, water: true}, seaWar: true,
  waterInfo: 'Wide open sea with a steel floor', weatherInfo: 'Calm air, strong tide', weather: 'clear',
  blurb: 'Seven forge islands stand in a loose ring round an open sea, no two cut alike. Ramps lead from every deck down to the sea floor, and all of it, above and below the waves, is metal. Hardly any wind and no steam vents: live from the sun and the tide, and win with ships.',
  starts: ANVILS.map(a => [a[0], a[1]]), vents: 0, wind: {dir: 1.9, strength: .3}, energy: {solar: 1, wind: .4, tidal: 1.8}, flatR: 92, coreR: 66,
  height(u, v, N) {
    const k = N.k, U = u * k, V = v * k, g = Math.pow(k, .4), d0 = hyp(u, v); let h = -19 + N.fbm(U * 1.1, V * 1.1, 3) * 6 - 7 * sm(.5, .15, d0) + 5 * sm(.86, 1, max(abs(u), abs(v))); // deepest in the middle of the ring
    for (const [x, z, r, p] of ANVILS) { const R = r * g, a = (U - x * k) / R, b = (V - z * k) / R; if (abs(a) > 1.3 || abs(b) > 1.3) continue; const q = inShape(a, b, p) * R; h = lerp(h, 6, sm(-.02, .01, q)); }
    return h;
  },
  marks: [{t: 'lm_beacon', u: -.02, v: .74, r: .9, h: [2, 40], s: 1.4}],
  pal: plate(0x8b8f98, {rock2: 0x474c58, seabed: 0x4a5866}), water: water({shallow: 0x54a4c0, deep: 0x16365e, foam: 0xf0f6ff, depth: 15, wave: .22}), shade: {metalAll: true, rockSlope: .25, lineDark: .3},
  sky: sky({top: 0x4668a4, horizon: 0xe6d2c4, fogCol: 0xc6c4cc, fog: [.8, 2.6], sunCol: 0xffecd0, sunEl: .7, hemiGround: 0x50566a, clouds: {n: 16, color: 0xf8ece4, y: .2}}), veg: works(0x6a7080, 0xc87848, .7)},
{...METAL, id: 'hammerfall', name: 'Hammerfall', biome: 'Cratered plate', seed: 419,
  waterInfo: 'None', weatherInfo: 'Dust', weather: 'clear',
  blurb: 'A dead steel plain, beaten full of craters by old bombardments. Rims give cover and firing positions, bowls hide whole armies. All ground is metal.',
  starts: P4(.7), vents: 7, wind: {dir: 1.1, strength: .6}, energy: {solar: 1.2, wind: .9, tidal: 0}, gravity: .8,
  prep(N, R, K = 1) { const c = []; for (let i = 0; i < 46 * K * K; i++) c.push([(R() - .5) * 2.1, (R() - .5) * 2.1, (.05 + Math.pow(R(), 2.4) * .3) / K]); return buckets(c, 1.7); },
  height(u, v, N, cr) {
    let h = 12 + N.fbm(u * 1.8, v * 1.8, 4) * 7;
    for (const [x, z, r] of cr(u, v)) { const dx = u - x, dz = v - z; if (abs(dx) > r * 1.7 || abs(dz) > r * 1.7) continue; const d = hyp(dx, dz) / r; if (d < 1.7) h += r * N.k * 105 * (d < 1 ? -.6 * (1 - d * d) + .32 * Math.pow(d, 6) : .32 * Math.exp(-(sq((d - 1) / .3)))); }
    return terrace(h, 3, .55);
  },
  marks: [{t: 'lm_lander', u: .1, v: -.1, r: .3, h: [2, 40], s: 1.5}],
  pal: plate(0x9a938c, {rock: 0x7c746e, rock2: 0x4e4c4e}), water: {style: 'none'}, shade: {metalAll: true, rockSlope: .27, lineDark: .3},
  sky: sky({top: 0x54505c, horizon: 0xd8b898, fogCol: 0xc0a48c, sunCol: 0xffdcb4, sunEl: .5, sunAz: .8, hemiGround: 0x6a6058, clouds: {n: 6, color: 0xd8c0ac, y: .3}}), veg: works(0x746c66, 0x9a6a4a)},
{...METAL, id: 'stairworks', name: 'The Stairworks', biome: 'Metal terraces', seed: 421,
  waterInfo: 'None', weatherInfo: 'Clear', weather: 'clear',
  blurb: 'A stepped steel mountain. Wide stairways climb from every side to the platform on top, which overlooks the whole map. All ground is metal.',
  starts: P4(.76), vents: 6, wind: {dir: 3.9, strength: 1}, energy: {solar: 1.1, wind: 1.4, tidal: 0},
  height(u, v, N) {
    const k = N.k, d = max(abs(u), abs(v), (abs(u) + abs(v)) * .62), st = clamp((.92 - d) * 7.2, 0, 6), w = min(min(abs(u), abs(v)), abs(abs(u) - abs(v)) * .7) * k, way = sm(.13, .09, w), sharp = floor(st) + sm(.5 - .045 * 3 / k, .5 + .045 * 3 / k, st - floor(st));
    let h = 5 + 8 * lerp(sharp, st, way); const i = floor(u * k * 3), j = floor(v * k * 3), q = hash(i, j, 3); // loose blocks as cover
    const a = abs(u * k * 3 - i - .5), b = abs(v * k * 3 - j - .5); if (q < .16) h += (1 - sm(.1, .16, w) < .5 ? 1 : 0) * 5 * sm(.3, .25, max(a, b)); return h;
  },
  marks: [{t: 'lm_beacon', u: .04, v: .04, r: .1, h: [20, 70], s: 1.6}],
  pal: plate(0x98a2b0, {rock: 0xc8b878, rock2: 0x525c69}), water: {style: 'none'}, shade: {metalAll: true, rockSlope: .24, lineDark: .3},
  sky: sky({top: 0x3a78c0, horizon: 0xcfe0f0, sunEl: .8, hemiGround: 0x70767e, clouds: {n: 14, color: 0xffffff, y: .2}}), veg: works(0x74808e, 0xc8a84a)},
{...METAL, id: 'halo_deck', name: 'Halo Deck', biome: 'Orbital deck', seed: 431, tags: ['fiction'],
  waterInfo: 'None', weatherInfo: 'Vacuum', weather: 'clear',
  blurb: 'The outer deck of a giant station, high above a blue planet. Six-sided hull plates, service trenches with bridges, low gravity. All ground is metal.',
  starts: P4(.7), vents: 5, wind: {dir: 0, strength: 0}, energy: {solar: 1.6, wind: 0, tidal: 0}, gravity: .45,
  height(u, v, N) {
    // six-sided plates: the two nearest plate centres give the distance to the seam
    const c = .62, U = u * N.k / c, V = v * N.k / c / .866; let d1 = 9, d2 = 9, id = 0, hx = 0, hz = 0; const j0 = Math.round(V);
    for (let j = j0 - 1; j <= j0 + 1; j++) { const o = (j & 1) * .5, i0 = Math.round(U - o); for (let i = i0 - 1; i <= i0 + 1; i++) { const x = U - i - o, z = (V - j) * .866, d = hyp(x, z); if (d < d1) { d2 = d1; d1 = d; id = hash(i, j); hx = x; hz = z; } else if (d < d2) d2 = d; } }
    const seam = (d2 - d1) / 2, an = Math.atan2(hz, hx) / 1.0472, bridge = sm(.16, .1, near(an) * d1 * 2); // a bridge in the middle of every side
    let h = lerp(-3, 9, sm(.05, .075, seam)); h = lerp(h, 9, bridge * sm(.12, .07, seam));
    h += 7 * sm(.17, .2, seam) * (id < .3 ? 1 : 0) * (1 - bridge) - 5 * sm(.17, .3, seam) * (id > .75 ? 1 : 0); return h;
  },
  marks: [{t: 'lm_dish', u: .1, v: .1, r: .3, h: [2, 40], s: 1.6}],
  pal: plate(0xb4bcc8, {rock: 0x6a7890, rock2: 0x3e4858, sand: 0xb4bcc8}), water: {style: 'none'}, shade: {metalAll: true, rockSlope: .25, strata: .08, lineDark: .35},
  sky: sky({top: 0x05070f, horizon: 0x1c2c4c, bottom: 0x2a5a9a, stars: 1, fogCol: 0x16223c, fog: [1, 3.2], sunCol: 0xffffff, sunInt: 2.7, sunEl: .7, hemiSky: 0xa8c0e8, hemiGround: 0x3a4a68, hemiInt: 1, bodies: [{az: 2.4, el: .12, r: .5, color: 0x4a90d8, glow: .5}, {az: .7, el: .5, r: .04, color: 0xd8d8d0}], clouds: null}), veg: works(0x8a94a4, 0x4a90d8, .8)},
{...METAL, id: 'copper_dunes', name: 'Copper Dunes', biome: 'Metal dunes', seed: 433,
  waterInfo: 'None', weatherInfo: 'Metal dust storm', weather: 'sand',
  blurb: 'Long smooth waves of copper, polished by dust storms. No walls and no choke points: fast armies and wide flanks win here. All ground is metal.',
  starts: P4(.7), vents: 6, wind: {dir: .9, strength: 1.4}, energy: {solar: 1, wind: 1.7, tidal: 0}, wander: 1,
  height(u, v, N) {
    const q = u * 9 * N.k + v * 4 * N.k + N.fbm(u * 1.4, v * 1.4, 3) * 5, s = .5 + .5 * sin(q); return 6 + 20 * Math.pow(s, 1.6) * N.u01(u * 1.5 + 2, v * 1.5, 3) * 1.5 + N.fbm(u * 1.2, v * 1.2, 3) * 7;
  },
  marks: [{t: 'lm_ribs', u: 0, v: 0, r: .4, h: [2, 40], s: 1.6}],
  pal: plate(0xb8805a, {rock: 0x8a5a40, rock2: 0x5c4a46}), water: {style: 'none'}, shade: {metalAll: true, rockSlope: .3, lineDark: .25},
  sky: sky({top: 0x8a8a90, horizon: 0xf0c898, fogCol: 0xe0b88c, fog: [.6, 2.2], sunCol: 0xffe0b0, sunEl: .6, hemiGround: 0x8a6448, clouds: {n: 8, color: 0xf0d8b8, y: .3}}), veg: works(0x8a6a54, 0x5aa08a, .7)},
{...METAL, id: 'gearheart', name: 'Gearheart', biome: 'Machine world', seed: 439,
  waterInfo: 'None', weatherInfo: 'Sparks and haze', weather: 'clear',
  blurb: 'Giant toothed rings lie one inside the other like a stopped clockwork. The gaps between the teeth are the only gates to the hub. All ground is metal.',
  starts: P4(.7), vents: 8, wind: {dir: 5.2, strength: .5}, energy: {solar: .9, wind: .7, tidal: 0, geo: 1.3},
  height(u, v, N) {
    const d = hyp(u, v) * N.k, a = Math.atan2(v, u) / 6.2832 + .5, p = .42, n = Math.round(d / p), r = d - n * p; let h = 5;
    if (n > 0) { const teeth = Math.round(n * 2.6) + 3, g = near(a * teeth + n * .31) * 6.2832 * d / teeth, wall = sm(.085, .06, abs(r)); h += 13 * wall * sm(.06, .085, g); h += 3 * sm(.02, 0, abs(abs(r) - .15)) * sm(.1, .13, g); }
    else h += 9 * sm(.17, .06, d); return h;
  },
  marks: [{t: 'lm_dish', u: 0, v: 0, r: .2, h: [2, 40], s: 1.6}],
  pal: plate(0x9c9484, {rock: 0xc09a50, rock2: 0x504e4b}), water: {style: 'none'}, shade: {metalAll: true, rockSlope: .25, lineDark: .3},
  sky: sky({top: 0x383440, horizon: 0xc89868, bottom: 0x504840, fogCol: 0xa88464, fog: [.7, 2.4], sunCol: 0xffd8a0, sunEl: .5, sunAz: 2.2, hemiGround: 0x645848, clouds: {n: 14, color: 0x9a8478, y: .2}}), veg: works(0x7c7464, 0xc09a50)},
];
