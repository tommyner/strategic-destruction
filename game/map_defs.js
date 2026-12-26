// Map definitions: height recipes, palettes, sky, weather, vegetation. Owned by the level agent.
// Height functions take normalised coords u,v in -1..1 (x = u * size/2) and return world height; water level is 0.
import {DMath as Math, sq} from './dmath.js'; // same bits in every browser
import {sm, lerp, clamp, polyDist, carve as carve0, terrace, gauss, rng, buckets} from './map_noise.js';
// rivers and canals grow slower than the map (k = side length compared with the ground plan)
let RIV = 1; export const setScale = k => { RIV = Math.pow(k, -.6); };
const carve = (h, d, w, bottom, bank) => carve0(h, d, w * RIV, bottom, bank * RIV);

export const TEAM = ['#4f7fc4', '#c63c3c', '#3fae5a', '#e9c46a', '#9a5fd0', '#e07a2e', '#3fc0c0', '#d05f9a'];
const P4 = (k = .72) => [[-k, -k], [k, k], [-k, k], [k, -k]];
const P2 = (k = .72) => [[-k, -k], [k, k]];
const abs = Math.abs, hyp = Math.hypot, sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min;
// polyline of a river given as a function of one axis; ax = 'v': u = f(v), ax = 'u': v = f(u)
const course = (ax, f, n = 26) => Array.from({length: n + 1}, (_, i) => { const t = -1.3 + 2.6 * i / n; return ax === 'v' ? [f(t), t] : [t, f(t)]; });
// raise ground to at least hh around each start (keeps homes on land)
export const homes = (h, u, v, starts, r, hh) => { for (const [x, z] of starts) h = max(h, lerp(h, hh, sm(r, r * .45, hyp(u - x, v - z)))); return h; };

const PAL = {
  temperate: {grass1: 0x7cc94e, grass2: 0x5faa3f, dirt: 0x9a7a4e, sand: 0xe8d590, rock: 0x8a8378, rock2: 0x9d968a, snow: 0xf4f8fc, seabed: 0x6f8f78, ore: 0x8a96a8},
};
export const pal = (o = {}) => ({...PAL.temperate, ...o});
const W = {
  blue: {style: 'water', shallow: 0x5fc8e0, deep: 0x1f5fa8, foam: 0xf2fbff, depth: 10, alpha: .82, wave: .25},
};
export const water = (o = {}) => ({...W.blue, ...o});
export const sky = o => ({top: 0x4f9fe8, horizon: 0xbfe2ff, bottom: 0x9fc8e8, sunCol: 0xfff2dc, sunInt: 2.4, sunEl: .85, sunAz: -2.3, hemiSky: 0xffffff, hemiGround: 0x667755, hemiInt: 1.15,
  clouds: {n: 16, color: 0xffffff, y: .22}, ...o});

// vegetation presets
export const grass = (c, n = 2600, o = {}) => ({t: 'grass', n, c, sc: [.8, 1.4], sl: .3, p: .9, ...o});
export const rocks = (c, n = 220, o = {}) => ({t: 'rock', n, c, sc: [.6, 1.8], sl: 1, tilt: .5, f: (u, v, h, s) => .25 + s * 3, ...o});

export const DEFS = [
// 1 ---------------------------------------------------------------
{id: 'greenvale', name: 'Greenvale Crossing', biome: 'Temperate hills', size: 512, seed: 11, metal: 'nodes',
  waterInfo: 'River with two fords, small lake', weatherInfo: 'Clear morning', weather: 'clear',
  blurb: 'Rolling green hills split by a winding river. Two shallow fords are the only dry crossings for tanks.',
  starts: P4(), nodes: {perStart: 4, extra: 14}, vents: 2, wind: {dir: .6, strength: .45}, energy: {solar: 1, wind: .9, tidal: .4},
  rivers: [{p: course('v', v => .12 * sin(v * 3.6) + .05 * sin(v * 9)), w: .06}],
  height(u, v, N) {
    let h = 7 + N.fbm(u * 1.8, v * 1.8, 5) * 9 + N.ridge(u * 2.4 + 5, v * 2.4) * 12 * sm(.2, .8, abs(u));
    h += sm(.55, 1, abs(u)) * 14 * N.u01(u * 3, v * 3);
    const rx = .12 * sin(v * 3.6) + .05 * sin(v * 9), ford = max(gauss(0, v + .35, .06), gauss(0, v - .4, .06));
    h = carve(h, abs(u - rx), .045, lerp(-3.5, -.5, ford), .07);
    return lerp(h, -3, sm(.17, .08, hyp(u - .5, v + .3)));
  },
  marks: [{t: 'lm_mill', u: .3, v: .12, h: [4, 18]}],
  pal: pal(), water: water(), shade: {}, sky: sky({}),
  veg: [{t: 'broadleaf', n: 700, patch: .55, c: [0x5fae3b, 0x6cc24a, 0x4f9a35], sc: [.9, 1.4]}, {t: 'round', n: 250, patch: .5, c: [0x7ccf4e, 0x5fb043]},
    {t: 'pine', n: 300, h: [12, 99], c: [0x3f8a4a, 0x2f7a44]}, {t: 'bush', n: 350, c: [0x5fae3b, 0x7cbf45]}, grass([0x7cc94e, 0x6ab846], 2800),
    {t: 'reeds', n: 300, h: [.3, 2.5], wet: 3, c: [0x8ab04a]}, rocks([0x9a948a, 0x8a8378])]},
// 2 ---------------------------------------------------------------
{id: 'frostspine', name: 'Frostspine Passes', biome: 'Alpine mountains', size: 576, seed: 23, metal: 'nodes',
  waterInfo: 'Two glacial lakes', weatherInfo: 'Light snow', weather: 'snow',
  blurb: 'A wall of snowy peaks splits north from south. Three narrow passes decide every battle; whoever holds the high ground sees everything.',
  starts: [[-.7, -.8], [.68, -.8], [-.68, .8], [.7, .8]], nodes: {perStart: 3, extra: 14}, vents: 3, wind: {dir: 1.9, strength: .8}, energy: {solar: .8, wind: 1.4, tidal: .2},
  height(u, v, N) {
    const band = sm(.6, .12, abs(v + .08 * sin(u * 3)));
    let pass = 0; for (const px of [-.55, .05, .6]) pass = max(pass, gauss(u - px, 0, .09));
    let h = 6 + N.fbm(u * 2.5, v * 2.5, 4) * 5 + (16 + N.ridge(u * 2.2, v * 2.2, 6) * 70) * band * (1 - pass * .82);
    h += sm(.72, 1, max(abs(u), abs(v))) * N.ridge(u * 3 + 9, v * 3) * 44;
    h = lerp(h, -5, sm(.13, .06, hyp(u + .2, v - .7)));
    return lerp(h, -5, sm(.12, .05, hyp(u - .2, v + .68)));
  },
  marks: [{t: 'lm_beacon', u: .05, v: -.2, h: [5, 60], s: 1.5}, {t: 'lm_beacon', u: -.3, v: .3, h: [5, 60], s: 1.5}],
  pal: pal({grass1: 0x7ab86a, grass2: 0x5e9a5a, dirt: 0x8a7a62, rock: 0x7d7f86, rock2: 0x92949a, seabed: 0x5a7a88}),
  water: water({shallow: 0x6ad0e0, deep: 0x1a5a8a}), shade: {snowLine: 30, rockSlope: .3},
  sky: sky({top: 0x3f8fe0, horizon: 0xdbeeff, sunEl: .7, fogCol: 0xdbe8f4, fog: [.8, 2.6], clouds: {n: 14, color: 0xf4f8ff, y: .3}}),
  veg: [{t: 'pine', n: 700, h: [1, 26], patch: .45, c: [0x2f6a44, 0x3a7a4a, 0x2a5a3e], sc: [.9, 1.5]}, {t: 'snowpine', n: 450, h: [18, 45], sl: .25, sc: [.9, 1.4]},
    grass([0x7ab86a, 0x6aa85e], 1800, {h: [.7, 26]}), rocks([0x8a8c92, 0x7a7c82], 400), {t: 'boulder', n: 90, sl: .5, c: [0x8a8c92], sc: [.7, 1.4]}]},
// 3 ---------------------------------------------------------------
{id: 'verdant_maw', name: 'Verdant Maw', biome: 'Jungle', size: 512, seed: 37, metal: 'nodes',
  waterInfo: 'Muddy river and tributary', weatherInfo: 'Humid haze, drifting spores', weather: 'spores', sporeCol: 0xd8ff7a, sporeCol2: 0xfff2a0,
  blurb: 'Dense rainforest with towering karst pillars and overgrown ruins. Sight lines are short; ambushes are everywhere.',
  starts: P4(), nodes: {perStart: 4, extra: 14}, vents: 3, wind: {dir: 2.6, strength: .2}, energy: {solar: .75, wind: .4, tidal: .5},
  rivers: [{p: course('u', u => .18 * sin(u * 3.2 + 1) + .06 * sin(u * 8)), w: .07}, {p: [[-.25, .75], [-.3, .45], [-.1, .2]], w: .035}],
  height(u, v, N) {
    let h = 4 + N.fbm(u * 2, v * 2, 5) * 6;
    const k = N.u01(u * 4.5 + 3, v * 4.5 - 2, 3); h += sm(.62, .7, k) * (20 + N.n(u * 9, v * 9) * 8);
    h += sm(.6, 1, abs(v)) * N.ridge(u * 3, v * 3) * 24;
    const ford = max(gauss(u + .55, 0, .055), gauss(u - .12, 0, .05), gauss(u - .66, 0, .055)); // log fords for tanks
    h = carve(h, abs(v - .18 * sin(u * 3.2 + 1) - .06 * sin(u * 8)), .05, lerp(-3.4, -1, ford), .08);
    return carve(h, polyDist(u, v, [[-.25, .75], [-.3, .45], [-.1, .2]]), .025, -1.8, .05);
  },
  marks: [{t: 'lm_temple', u: -.05, v: -.4, h: [2, 14], s: 1.5}],
  pal: pal({grass1: 0x4fa83a, grass2: 0x3a8a30, dirt: 0x6a5232, sand: 0xb89a62, rock: 0x6a7262, rock2: 0x7a8270, seabed: 0x5a5a3a}),
  water: water({shallow: 0x8aa860, deep: 0x3a5a3a, foam: 0xe8f0c8, depth: 5, alpha: .88, wave: .12}), shade: {rockSlope: .3},
  sky: sky({top: 0x6aa8c8, horizon: 0xc8e0c0, fogCol: 0xb8d0b0, fog: [.65, 2.3], sunCol: 0xfff0c8, hemiGround: 0x4a6a3a, clouds: {n: 18, color: 0xf0f8f0, y: .2}}),
  veg: [{t: 'jungle', n: 1100, sl: .3, p: .85, c: [0x3f9a35, 0x2f8a30, 0x4fae3a, 0x5aa040], sc: [.8, 1.3]}, {t: 'fern', n: 1400, sl: .4, c: [0x4fae3a, 0x3f9a30, 0x6ac04a], sc: [.8, 1.5]},
    {t: 'broadleaf', n: 250, c: [0x3f9a35, 0x5ab040]}, {t: 'palm', n: 160, h: [.5, 4], wet: 5, c: [0x5ab040, 0x4fa83a]}, {t: 'bush', n: 400, c: [0x3f9a35, 0x4fae3a]},
    grass([0x4fa83a, 0x5ab846], 2000), {t: 'reeds', n: 250, h: [.3, 2], wet: 2.5, c: [0x7aa040]}, {t: 'pillar', n: 18, sl: .15, c: [0xa8a088, 0x9a9a80], sc: [.9, 1.3], tilt: .25}, rocks([0x7a8270], 120)]},
// 4 ---------------------------------------------------------------
{kind: 'sea', id: 'coral_atolls', name: 'Coral Atolls', biome: 'Tropical islands', size: 576, seed: 41, metal: 'nodes',
  waterInfo: 'Open sea, reefs and lagoons', weatherInfo: 'Sunny', weather: 'clear',
  blurb: 'Palm-lined islands in a turquoise sea. Bases are island-bound, so navies and air decide who controls the reefs.',
  starts: [[-.6, -.55], [.6, .55], [-.55, .6], [.58, -.6]], nodes: {perStart: 4, extra: 12, water: true}, vents: 2, wind: {dir: .3, strength: .6}, energy: {solar: 1.25, wind: 1, tidal: 1.2},
  height(u, v, N) {
    let h = -12 + N.fbm(u * 2, v * 2, 4) * 3;
    const q = Math.pow(N.k, -.45); for (const [x, z, r0] of [[-.6, -.55, .3], [.6, .55, .3], [-.55, .6, .26], [.58, -.6, .26], [0, 0, .2], [.05, -.62, .1], [-.05, .64, .1], [-.75, 0, .12], [.74, .05, .12]]) {
      const r = r0 * q, d = hyp(u - x, v - z) * (1 + .3 * N.n(u * 4 + x * 9, v * 4 + z * 7));
      h = max(h, -12 + 22 * sm(r * 1.35, r * .3, d) + 10 * sm(r * .65, 0, d) * N.u01(u * 5, v * 5));
    }
    const dc = hyp(u, v), reef = sm(.09, 0, abs(dc - .4)) * sm(-.35, .15, N.n(u * 5 + 2, v * 5)); // broken ring reef, deep water inside and out
    return max(h, lerp(-14, .6 + 1.6 * N.n(u * 9, v * 9), reef));
  },
  marks: [{t: 'lm_wreck', u: 0, v: 0, r: .3, h: [.4, 3], s: 1.2, wet: 1}, {t: 'lm_light', u: -.75, v: 0, h: [2, 30]}],
  pal: pal({grass1: 0x7ad04a, grass2: 0x5ab83a, sand: 0xf6e6b0, seabed: 0xe8dca8, rock: 0x9a8a78, rock2: 0xaa9a88}),
  water: water({shallow: 0x5ff0e0, deep: 0x1a6ac0, depth: 11, alpha: .78, wave: .3}), shade: {sandH: 2.6},
  sky: sky({top: 0x2f9af0, horizon: 0xc8f0ff, sunEl: 1.05, sunCol: 0xfff8e8, clouds: {n: 20, color: 0xffffff, y: .2}}),
  veg: [{t: 'palm', n: 650, h: [.6, 9], sl: .25, c: [0x5ab83a, 0x6ac84a, 0x4aa83a], sc: [.8, 1.3]}, {t: 'broadleaf', n: 220, h: [6, 99], c: [0x4fae3b, 0x5fbf45]},
    {t: 'bush', n: 300, h: [1.5, 99], c: [0x5fae3b, 0x7cbf45]}, grass([0x7ad04a, 0x8ad85a], 1800, {h: [2, 99]}), {t: 'coral', n: 600, w: 'under', d: [.8, 7], c: [0xff7a8a, 0xffa05a, 0xd06ad8, 0xffd05a], sc: [.8, 1.8]},
    rocks([0x9a8a78], 120)]},
// 5 ---------------------------------------------------------------
{id: 'thunderhead', name: 'Thunderhead Bay', biome: 'Stormy coast', size: 512, seed: 53, metal: 'nodes',
  waterInfo: 'Rough sea bay', weatherInfo: 'Heavy rain, lightning', weather: 'storm',
  blurb: 'Two cliff headlands guard a storm-lashed bay. Rain cuts sight range; lightning lights up the battlefield.',
  starts: [[-.55, .18], [.55, .18], [-.55, -.72], [.55, -.72]], nodes: {perStart: 4, extra: 12, water: true}, vents: 2, wind: {dir: 1.2, strength: 1}, energy: {solar: .45, wind: 1.6, tidal: 1.4},
  height(u, v, N) {
    const coast = .15 + .18 * sin(u * 2.4) + .07 * N.n(u * 3, 2) + .35 * gauss(u + .55, 0, .16) + .35 * gauss(u - .55, 0, .16);
    const land = sm(coast + .1, coast - .05, v);
    let hl = 10 + N.fbm(u * 2.2, v * 2.2, 5) * 9 + N.ridge(u * 2 + 4, v * 2) * 18 * sm(0, -.8, v);
    hl = lerp(hl, terrace(hl, 6, .75), .8);
    return lerp(-13 + N.fbm(u * 3, v * 3) * 2, hl, land);
  },
  marks: [{t: 'lm_light', u: .5, v: .42, r: .22, h: [3, 40], s: 1.4}, {t: 'lm_wreck', u: -.05, v: .25, r: .3, h: [-1.5, 2], wet: 1}],
  pal: pal({grass1: 0x5a8a4a, grass2: 0x4a7a40, dirt: 0x6a5a48, sand: 0xb8aa88, rock: 0x5e626a, rock2: 0x6e727a, seabed: 0x4a5a5a}),
  water: water({shallow: 0x5a8a9a, deep: 0x1a3048, foam: 0xdce8f0, wave: .65, alpha: .88}), shade: {rockSlope: .26, lineDark: .45},
  sky: sky({top: 0x1e2430, horizon: 0x525e6c, bottom: 0x3a4450, fogCol: 0x4c5662, fog: [.35, 1.7], sunCol: 0xb8c4d8, sunInt: 1.3, sunEl: .9, hemiSky: 0xa8b4c4, hemiGround: 0x4a5a4a, hemiInt: 1.9,
    clouds: {n: 30, color: 0x48505c, y: .16, scale: 1.4, inner: .6}}),
  veg: [{t: 'pine', n: 500, patch: .5, c: [0x2f5a3e, 0x3a6a44]}, {t: 'broadleaf', n: 300, patch: .5, c: [0x3f7a3a, 0x4a8a40]}, {t: 'bush', n: 300, c: [0x3f7a3a]},
    grass([0x5a8a4a, 0x4a7a40], 2200), rocks([0x6e727a], 300), {t: 'boulder', n: 80, h: [.2, 4], sl: .5, c: [0x6e727a]}]},
// 6 ---------------------------------------------------------------
{kind: 'sea', id: 'xeno_tide', name: 'Xeno Tide', biome: 'Alien ocean world', size: 576, seed: 67, metal: 'rich',
  waterInfo: 'Glowing alien sea, wide shallows', weatherInfo: 'Bioluminescent spores', weather: 'spores', sporeCol: 0xff7ae8, sporeCol2: 0x6afff0,
  blurb: 'A violet world under a ringed giant. Mushroom-cap islands rise from a glowing sea packed with metal deposits, many in the shallows.',
  starts: P4(.68), nodes: {perStart: 6, extra: 42, water: true, sep: 16}, vents: 5, wind: {dir: 4, strength: .5}, energy: {solar: .7, wind: .8, tidal: 1.6}, gravity: .8, tags: ['fiction'],
  height(u, v, N) {
    let h = -9 + N.fbm(u * 2.5, v * 2.5, 4) * 4;
    const k = N.u01(u * 3.2 + 7, v * 3.2 - 3, 4);
    h = max(h, lerp(-9, -2.2, sm(.5, .56, k)));
    const plate = sm(.56, .6, k); h = lerp(h, 6 + N.fbm(u * 6, v * 6, 3) * 3, plate);
    h += sm(.68, .76, N.u01(u * 7, v * 7, 2)) * 22 * plate;
    return homes(h, u, v, P4(.68), .27, 7);
  },
  special: (u, v, h, N) => clamp(N.u01(u * 6, v * 6, 2) * 1.3 - .25) * sm(1, 3, h),
  marks: [{t: 'lm_horns', u: 0, v: 0, r: .4, h: [3, 14], s: 1.5}],
  pal: {grass1: 0x3fc0b0, grass2: 0x2f98a0, dirt: 0x6a5aa0, sand: 0xe08ae0, rock: 0x4a3a72, rock2: 0x5f4a8a, snow: 0xffffff, seabed: 0x4a3a8a, special: 0x6afff0, ore: 0x9aa8d8, skirtTop: 0x4a3a72},
  water: {style: 'alien', shallow: 0x3ae8d0, deep: 0x2a1a6a, foam: 0xb8fff4, depth: 9, alpha: .8, wave: .3}, shade: {glow: 1.3, specKind: 2, sandH: 1.8},
  sky: sky({top: 0x140c34, horizon: 0xc0509a, bottom: 0x4a2a6a, stars: .7, sunCol: 0xffd4b0, sunInt: 2, sunEl: .55, sunAz: -1.2, hemiSky: 0xd8a8ff, hemiGround: 0x2a4a6a, hemiInt: 1.2, fogCol: 0x9a4a8a, fog: [.8, 2.8],
    bodies: [{az: 1.9, el: .35, r: .22, color: 0xe8a060, ring: 0xf0d0a0, glow: .35}, {az: 2.7, el: .6, r: .05, color: 0xc8d8ff, glow: .5}, {az: 1.2, el: .2, r: .035, color: 0xffb0d0, glow: .5}],
    clouds: {n: 12, color: 0xe0a8e8, y: .22}}),
  veg: [{t: 'alien', n: 550, sl: .25, c: [0x3fe0c8, 0xd06ae8, 0x6a9aff], sc: [.8, 1.4]}, {t: 'tube', n: 450, c: [0xff7ae8, 0x6afff0, 0xffd06a]}, {t: 'mushroom', n: 160, c: [0xd06ae8, 0x5ac8ff]},
    {t: 'crystal', n: 120, sl: .5, c: [0x8a7aff, 0x6afff0]}, {t: 'bush', n: 300, c: [0x8a5ad8, 0x3fc0b0]}, grass([0x3fc0b0, 0x5ad8c0], 1600), {t: 'coral', n: 400, w: 'under', d: [.6, 6], c: [0xff7ae8, 0x6afff0, 0xffd06a], sc: [1, 2]}]},
// 7 ---------------------------------------------------------------
{id: 'last_vein', name: 'Last Vein', biome: 'Dry steppe', size: 512, seed: 71, metal: 'scarce',
  waterInfo: 'Two small oasis ponds', weatherInfo: 'Dry, windy', weather: 'clear',
  blurb: 'Almost no metal: one deposit per base and three contested veins on the central rise. Every extractor matters; reclaim wrecks to survive.',
  starts: P2(), nodes: {perStart: 1, extra: 0, fixed: [[0, 0], [-.35, .38], [.35, -.38]], amount: 1.2}, vents: 2, wind: {dir: .2, strength: 1.1}, energy: {solar: 1.3, wind: 1.5, tidal: 0},
  height(u, v, N) {
    let h = 5 + N.fbm(u * 2, v * 2, 5) * 9 + N.ridge(u * 2.5, v * 2.5) * 30 * sm(.4, 1, abs(u - v) * .8);
    h += 18 * sm(.36, .16, hyp(u, v)); h = lerp(h, terrace(h, 5, .8), .6);
    h = lerp(h, -2.5, sm(.09, .04, hyp(u + .45, v - .1))); return lerp(h, -2.5, sm(.09, .04, hyp(u - .45, v + .1)));
  },
  sandMask: (u, v) => sm(.06, .02, polyDist(u, v, [[-2.6, .3], [-1.6, .75], [-1, .6], [-.4, .5], [.1, .75], [.6, .55], [1, .7], [1.6, .5], [2.6, .8]])),
  marks: [{t: 'lm_ribs', u: .15, v: .3, h: [2, 40], s: 1.5}],
  pal: pal({grass1: 0xc0b468, grass2: 0xa8a058, dirt: 0xb0905a, sand: 0xdcc490, rock: 0x8a7058, rock2: 0xa08066, seabed: 0x7a8a6a}), lushK: -.15,
  water: water({shallow: 0x6ac0b0, deep: 0x2a6a7a, depth: 3}), shade: {},
  sky: sky({top: 0x6aa0d8, horizon: 0xf0e0b8, sunCol: 0xffe8c0, sunEl: .7, fogCol: 0xe8dcc0, fog: [.7, 2.6], hemiGround: 0x8a7a55, clouds: {n: 8, color: 0xfff8ec, y: .3}}),
  veg: [{t: 'dead', n: 160, c: [0x8a7a68, 0x7a6a58]}, {t: 'bush', n: 450, c: [0x9a9a50, 0x8a8a48, 0xa8a060], sc: [.6, 1.1]}, {t: 'acacia', n: 50, c: [0x8a9a48]},
    grass([0xc8b868, 0xb0a058, 0xd8c878], 3000), rocks([0x9a8068, 0x8a7058], 320), {t: 'boulder', n: 60, c: [0x9a8068]}, {t: 'palm', n: 14, h: [.3, 3], wet: 3, c: [0x6ab040]}]},
// 8 ---------------------------------------------------------------
{id: 'plated_expanse', name: 'Plated Expanse', biome: 'Metal world', size: 512, seed: 83, metal: 'everywhere',
  waterInfo: 'Coolant lake and canals with causeways, plated sea floor', weatherInfo: 'Industrial haze', weather: 'clear',
  blurb: 'An ancient machine-planet. Every surface is metal plating: land, shore and sea floor. Extractors work anywhere; rich deposits glow gold.',
  starts: P4(), nodes: {perStart: 2, extra: 12, water: true, amount: 1.4, sep: 30}, vents: 6, wind: {dir: 3.3, strength: .5}, energy: {solar: .9, wind: .7, tidal: .8}, tags: ['fiction'],
  wander: 0,
  height(u, v, N) {
    let h = terrace(5 + N.fbm(u * 1.6, v * 1.6, 4) * 16 + N.ridge(u * 2, v * 2, 3) * 8, 6, .92);
    const d = hyp(u, v); h = lerp(h, -8, sm(.34, .28, d));
    const canal = min(abs(u), abs(v)) + .04 * sin(d * 20); h = lerp(-8, h, sm(.035, .07, canal));
    const road = max(sm(.05, .036, abs(abs(v) - .62)) * sm(.17, .06, abs(u)), sm(.05, .036, abs(abs(u) - .62)) * sm(.17, .06, abs(v))); h = lerp(h, 5, road);
    return max(h, lerp(-8, 12, sm(.1, .085, max(abs(u), abs(v)))));
  },
  marks: [{t: 'lm_dish', u: .45, v: -.4, h: [3, 60], s: 1.5}, {t: 'lm_dish', u: -.45, v: .4, h: [3, 60], s: 1.5}],
  pal: {grass1: 0x8e99a6, grass2: 0x8e99a6, dirt: 0x8e99a6, sand: 0x8e99a6, rock: 0xa7b0ba, rock2: 0x4a535d, snow: 0xffffff, seabed: 0x46525a, metal: 0x8e99a6, ore: 0xd8b04a, skirtTop: 0x5d6670, skirtBot: 0x2a2e34},
  water: water({shallow: 0x5ac8c8, deep: 0x1e5a66, foam: 0xd8fff8, depth: 8}), shade: {metalAll: true, rockSlope: .25, lineDark: .3},
  sky: sky({top: 0x2e3440, horizon: 0xd0906a, bottom: 0x4a4440, sunCol: 0xffd0a0, sunEl: .45, sunAz: 2.6, sunInt: 2.2, hemiSky: 0xd8d8e8, hemiGround: 0x5a5048, fogCol: 0xb08a70, fog: [.6, 2.4], clouds: {n: 14, color: 0x9a8a88, y: .18}}),
  veg: [{t: 'pylon', n: 36, sl: .1, c: [0x6a7480, 0x8a6a4a]}, {t: 'tank', n: 26, sl: .08, c: [0xc8ccd0, 0xd8b04a, 0x8a96a4], sc: [.9, 1.3]}, {t: 'scrap', n: 90, sl: .4, c: [0x7a828c, 0x8a6a4a, 0x5d6670]},
    rocks([0x6a7480], 80, {sc: [.5, 1]})]},
// 9 ---------------------------------------------------------------
{id: 'red_mesa', name: 'Red Mesa Canyons', biome: 'Desert canyons', size: 576, seed: 97, metal: 'nodes',
  waterInfo: 'Thin river at the canyon floor', weatherInfo: 'Sandstorm', weather: 'sand',
  blurb: 'High red plateaus cut by a maze of canyons. Artillery rules the rims, raiders rule the canyon floors. Sandstorms blind radar-less armies.',
  starts: P4(.7), nodes: {perStart: 4, extra: 14}, vents: 3, wind: {dir: .9, strength: 1.3}, energy: {solar: 1.4, wind: 1.3, tidal: .1},
  rivers: [{p: course('u', u => .25 * sin(u * 2.1) + .1 * sin(u * 5)), w: .07}],
  height(u, v, N) {
    const r = N.ridge(u * 2 + 3, v * 2 + 1, 4);
    let h = 26 + N.fbm(u * 3, v * 3, 3) * 4;
    h = lerp(h, 4 + N.fbm(u * 6, v * 6, 2) * 1.5, sm(.5, .7, r));
    const ford = max(gauss(u + .6, 0, .06), gauss(u, 0, .06), gauss(u - .62, 0, .06));
    h = min(h, lerp(lerp(-3, -.9, ford), 40, sm(.035, .16, abs(v - .25 * sin(u * 2.1) - .1 * sin(u * 5)))));
    h = homes(terrace(h, 5, .85), u, v, P4(.7), .2, 26);
    for (const [x, z] of P4(.7)) { const t = clamp((x * (x - u) + z * (z - v)) / (x * x + z * z)), d = hyp(u - x * (1 - t), v - z * (1 - t)); if (t > .1 && t < .5) h = lerp(h, lerp(26, 4, sm(.14, .42, t)), sm(.085, .045, d) * sm(.5, .43, t) * sm(.1, .16, t)); }
    { const rv = .25 * sin(u * 2.1) + .1 * sin(u * 5), dd = rv - .05 - v; if (dd > 0 && dd < .5) h = lerp(h, 2 + 55 * dd, sm(.075, .04, abs(u - .62)) * sm(.5, .42, dd) * sm(0, .04, dd)); } // the eastern ford leads up onto the northern plateau
    return h;
  },
  marks: [{t: 'lm_arch', u: .1, v: -.25, r: .25, h: [2, 14], s: 1.6, c: 0xc0704a}],
  pal: pal({grass1: 0xc0a058, grass2: 0xb09050, dirt: 0xc88a50, sand: 0xe6b070, rock: 0xb0583a, rock2: 0xd08050, seabed: 0x8a6a4a}), lushK: -.2,
  water: water({shallow: 0x5ab0a0, deep: 0x2a6a70, depth: 4}), shade: {rockSlope: .22, strata: .35, tone: .74},
  sky: sky({top: 0xa88a6a, horizon: 0xe8b880, bottom: 0xc89a6a, sunCol: 0xffd8a0, sunEl: .75, fogCol: 0xd8a070, fog: [.55, 2.2], hemiGround: 0x9a6a4a, clouds: {n: 0}}),
  veg: [{t: 'cactus', n: 260, c: [0x5a8a4a, 0x6a9a50], sc: [.8, 1.4]}, {t: 'dead', n: 80, c: [0x8a6a50]}, {t: 'bush', n: 300, c: [0x9a9a5a, 0x8a8a50], sc: [.5, 1]},
    grass([0xc8a860, 0xb89a50], 1500), rocks([0xb0583a, 0xc06a40], 380), {t: 'boulder', n: 120, sl: .5, c: [0xb0583a, 0xa04a30]}]},
// 10 --------------------------------------------------------------
{kind: 'sea', id: 'glacier_floes', name: 'Glacier Floes', biome: 'Arctic', size: 576, seed: 101, metal: 'nodes',
  waterInfo: 'Icy sea with drifting floes and icebergs', weatherInfo: 'Snowfall', weather: 'snow',
  blurb: 'Frozen islands in a dark polar sea. Ice floes and bergs break up naval lanes; submarines hunt beneath them.',
  starts: P4(.7), nodes: {perStart: 4, extra: 12, water: true}, vents: 4, wind: {dir: 2.2, strength: .9}, energy: {solar: .5, wind: 1.5, tidal: 1.1},
  height(u, v, N) {
    let h = -10 + N.fbm(u * 2, v * 2, 4) * 4;
    const k = N.u01(u * 2.6 + 2, v * 2.6 + 8, 5);
    h = max(h, lerp(-10, 6 + N.ridge(u * 3, v * 3, 5) * 30, sm(.5, .6, k)));
    h = homes(h, u, v, P4(.7), .26, 6);
    for (const [x, z] of P4(.7)) h = lerp(h, -9, sm(.075, .035, polyDist(u, v, [[x * .74, z * .74], [0, 0]]))); // a fjord from the inner sea to every base
    return h;
  },
  marks: [{t: 'lm_ice', u: 0, v: 0, r: .4, h: [2, 30], s: 1.5}],
  pal: pal({grass1: 0xdfe8ee, grass2: 0xcfdce6, dirt: 0x9aa4ac, sand: 0x8a9098, rock: 0x5e6a78, rock2: 0x72808e, snow: 0xf4f9fd, seabed: 0x3a5468}),
  water: water({shallow: 0x5a9ab8, deep: 0x102a48, foam: 0xf0f8ff, depth: 10}), shade: {snowAll: true, snowLine: 4, rockSlope: .3},
  sky: sky({top: 0x6a8ab8, horizon: 0xdce6f0, sunCol: 0xffeedd, sunEl: .3, sunAz: -2.8, sunInt: 2, fogCol: 0xd8e2ec, fog: [.5, 2], hemiSky: 0xe8f0ff, hemiGround: 0x8a9aaa, clouds: {n: 16, color: 0xe8eef4}}),
  veg: [{t: 'snowpine', n: 320, patch: .55, sc: [.8, 1.3]}, {t: 'floe', n: 190, w: 'on', d: [2, 99], c: [0xdcecf6, 0xc8e0f0], sc: [.6, 2], sy: [1, 1]}, {t: 'berg', n: 40, w: 'on', d: [5, 99], c: [0xe0f0fa, 0xb8dcf0], sc: [.8, 2]},
    rocks([0x6a7684], 220), {t: 'boulder', n: 60, c: [0x72808e]}]},
// 11 --------------------------------------------------------------
{id: 'cinder_throne', name: 'Cinder Throne', biome: 'Volcanic', size: 512, seed: 113, metal: 'nodes',
  waterInfo: 'Lava sea and lava channels', weatherInfo: 'Ash and embers', weather: 'ash',
  blurb: 'A smoking volcano ringed by a sea of lava. Geothermal vents everywhere make energy cheap; the crater rim is the ultimate artillery perch.',
  starts: P4(.68), nodes: {perStart: 4, extra: 12}, vents: 10, wind: {dir: 5, strength: .4}, energy: {solar: .6, wind: .6, tidal: 0, geo: 1.6},
  height(u, v, N) {
    const d = hyp(u, v);
    let h = 3 + N.fbm(u * 2.5, v * 2.5, 5) * 6 + N.ridge(u * 3, v * 3, 4) * 9;
    h += 78 * Math.pow(sm(.46, .06, d), 1.4) * (1 + .12 * N.n(u * 8, v * 8)); h = lerp(h, -2, sm(.09, .055, d));
    for (const a of [.6, 2.4, 4.1, 5.5]) { const pts = []; for (let i = 0; i <= 6; i++) { const r = .36 + i * .12, b = a + .25 * sin(i * 1.7 + a); pts.push([cos(b) * r, sin(b) * r]); } h = carve(h, polyDist(u, v, pts), .02, -2, .04); }
    return lerp(h, -6, sm(.85, 1, max(abs(u), abs(v)) + .05 * N.n(u * 5, v * 5)));
  },
  special: (u, v, h, N) => clamp(sm(4, .5, h) + sm(.75, .85, N.u01(u * 5, v * 5, 2)) * .9 + sm(.12, .08, hyp(u, v))),
  marks: [{t: 'lm_fangs', u: .55, v: 0, r: .2, h: [2, 14], s: 1.3}, {t: 'lm_fangs', u: -.55, v: 0, r: .2, h: [2, 14], s: 1.3}],
  pal: {grass1: 0x5a504c, grass2: 0x4a4240, dirt: 0x5e4a40, sand: 0x6e5a50, rock: 0x3a3236, rock2: 0x54484a, snow: 0x9a9090, seabed: 0x3a2a26, special: 0xff6a1a, ore: 0x8a96a8, skirtTop: 0x2c282a, skirtBot: 0x1a1414},
  water: {style: 'lava', shallow: 0xff6a10, deep: 0xd8340a, foam: 0xffd84a, depth: 6, wave: .08}, shade: {specKind: 1, glow: 1.8, rockSlope: .26, sandH: .8},
  sky: sky({top: 0x140808, horizon: 0x8a3a1a, bottom: 0x3a1a10, sunCol: 0xffb080, sunInt: 2.8, sunEl: .55, hemiSky: 0xffc0a0, hemiGround: 0x4a3030, hemiInt: 1.15, fogCol: 0x5a2a1a, fog: [.5, 2], clouds: {n: 22, color: 0x3a3030, y: .2, scale: 1.3}}),
  veg: [{t: 'dead', n: 300, c: [0x2a2422, 0x3a302c], sc: [.8, 1.3]}, {t: 'basalt', n: 160, sl: .5, c: [0x2c2a2e, 0x3a3438], sc: [.8, 1.6]}, rocks([0x2c282a, 0x3e3436], 350), {t: 'boulder', n: 80, c: [0x2c282a]},
    grass([0x5a4a3a], 400, {f: (u, v, h) => sm(10, 4, h)})]},
// 12 --------------------------------------------------------------
{id: 'amberwood', name: 'Amberwood', biome: 'Autumn forest', size: 512, seed: 127, metal: 'nodes',
  waterInfo: 'Two lakes joined by a stream', weatherInfo: 'Falling leaves, golden hour', weather: 'leaves',
  blurb: 'Red and gold forests around quiet lakes in the late afternoon sun. Woods hide units from sight; clearings become killing grounds.',
  starts: P4(), nodes: {perStart: 4, extra: 14}, vents: 3, wind: {dir: 3.8, strength: .55}, energy: {solar: .9, wind: 1, tidal: .5},
  rivers: [{p: [[-.1, .12], [.15, .0], [.3, -.15], [.5, -.22]], w: .035}],
  height(u, v, N) {
    let h = 7 + N.fbm(u * 2, v * 2, 5) * 15 + N.ridge(u * 2.6, v * 2.6) * 30 * N.u01(u * 1.5 + 4, v * 1.5);
    h = lerp(h, -4, sm(.2, .1, hyp(u + .1, v - .12) * (1 + .3 * N.n(u * 5, v * 5))));
    h = lerp(h, -3, sm(.12, .05, hyp(u - .5, v + .22)));
    return carve(h, polyDist(u, v, [[-.1, .12], [.15, .0], [.3, -.15], [.5, -.22]]), .02, -2, .04);
  },
  marks: [{t: 'lm_oldtree', u: .15, v: .28, h: [2, 20], s: 1.4, c: 0xf0b030}],
  pal: pal({grass1: 0xa8b84a, grass2: 0x8aa040, dirt: 0x9a6a3a, sand: 0xd8c08a, rock: 0x8a7a6a, rock2: 0x9a8a78}),
  water: water({shallow: 0x6ab8c8, deep: 0x1e4a7a}), shade: {},
  sky: sky({top: 0x5a7ab8, horizon: 0xffc890, sunCol: 0xffb070, sunInt: 2.6, sunEl: .26, sunAz: -2.6, hemiSky: 0xffe0c0, hemiGround: 0x6a5a3a, fogCol: 0xf0c898, fog: [.8, 2.6], clouds: {n: 14, color: 0xffe0c8, y: .2}}),
  veg: [{t: 'broadleaf', n: 640, patch: .45, c: [0xe07a2a, 0xc8402a, 0xe8b830, 0xd85a20, 0x9aa040], sc: [.9, 1.4]}, {t: 'round', n: 300, patch: .45, c: [0xe8a030, 0xc84a2a, 0xf0c040]},
    {t: 'pine', n: 200, c: [0x3a6a44]}, {t: 'bush', n: 280, c: [0xc8602a, 0xd89a30, 0x8a9a40]}, grass([0xb8b04a, 0xc8a850, 0x9aa848], 2600), rocks([0x8a7a6a], 200), {t: 'reeds', n: 200, h: [.3, 2], wet: 2.5, c: [0xa8a050]}]},
// 13 --------------------------------------------------------------
{id: 'serpent_delta', name: 'Serpent Delta', biome: 'River delta', size: 576, seed: 131, metal: 'nodes',
  waterInfo: 'Great river splitting into three mouths', weatherInfo: 'Warm, humid', weather: 'clear',
  blurb: 'A great river fans into three channels before the sea. Marshy islands, reeds and ferry points make it a hovercraft paradise.',
  starts: [[-.72, -.72], [.72, -.72], [-.8, .42], [.82, .36]], nodes: {perStart: 4, extra: 14, water: true}, vents: 2, wind: {dir: 1.6, strength: .5}, energy: {solar: 1.1, wind: .9, tidal: 1.3},
  rivers: [{p: [[.05, -1.4], [.05, -1.1], [-.05, -.6], [.04, -.25], [0, -.1]], w: .075}, {p: [[0, -.1], [-.25, .15], [-.5, .45], [-.62, .75]], w: .05}, {p: [[0, -.1], [.05, .25], [-.05, .5], [0, .75]], w: .05}, {p: [[0, -.1], [.3, .12], [.45, .4], [.57, .75]], w: .05}],
  height(u, v, N) {
    let h = lerp(14, 1, sm(-.9, .6, v)) + N.fbm(u * 3, v * 3, 5) * 4;
    h = lerp(h, -8, sm(.62, .85, v + .06 * N.n(u * 4, 3)));
    const ford = max(gauss(u, v + .46, .07), gauss(u + .4, v - .32, .07), gauss(u - .4, v - .3, .07), gauss(u, v - .38, .07)); // ferry points
    h = carve(h, polyDist(u, v, [[.05, -1.1], [-.05, -.6], [.04, -.25], [0, -.1]]), .05, lerp(-3.4, -1, ford), .06);
    for (const b of [[[0, -.1], [-.25, .15], [-.5, .45], [-.62, .9]], [[0, -.1], [.05, .25], [-.05, .5], [.02, .9]], [[0, -.1], [.3, .12], [.45, .4], [.62, .9]]]) h = carve(h, polyDist(u, v, b), .03, lerp(-3.2, -1, ford), .05);
    return h - 3 * sm(.62, .72, N.u01(u * 7, v * 7)) * sm(-.2, .3, v);
  },
  outside: (h, u, v) => carve(h, polyDist(u, v, [[.05, -1.1], [.16, -1.4], [-.06, -1.8], [.1, -2.6]]), .05, -3.4, .06), // the great river comes from afar
  marks: [{t: 'lm_stilts', u: -.12, v: .15, r: .2, h: [-.8, 2.5], wet: 1, s: 1.3}, {t: 'lm_stilts', u: .3, v: .5, r: .2, h: [-.8, 2.5], wet: 1, s: 1.2}],
  pal: pal({grass1: 0x7ac850, grass2: 0x5aa840, dirt: 0x7a6a48, sand: 0xd8c890, seabed: 0x6a7a5a}),
  water: water({shallow: 0x6ac0a8, deep: 0x2a6a8a, depth: 6}), shade: {sandH: 1.2},
  sky: sky({top: 0x5aa0e0, horizon: 0xd8ecf0, fogCol: 0xd0e4e8, fog: [.7, 2.4], sunEl: .9}),
  veg: [{t: 'broadleaf', n: 450, patch: .5, c: [0x5fae3b, 0x6cc24a]}, {t: 'cypress', n: 260, h: [.4, 5], wet: 6, c: [0x4a7a3a, 0x5a8a40]}, {t: 'reeds', n: 1100, h: [.2, 2.5], wet: 3, c: [0x8ab04a, 0x9ab858]},
    {t: 'lily', n: 300, w: 'on', d: [.3, 2.5], sc: [.8, 1.5]}, {t: 'bush', n: 300, c: [0x5fae3b]}, grass([0x7ac850, 0x8ad058], 2600), {t: 'palm', n: 60, h: [.4, 3], c: [0x6ab040]}, rocks([0x8a8378], 100)]},
// 14 --------------------------------------------------------------
{kind: 'sea', id: 'thousand_isles', name: 'Thousand Isles', biome: 'Archipelago', size: 576, seed: 139, metal: 'nodes',
  waterInfo: 'Shallow straits between dozens of islands', weatherInfo: 'Overcast', weather: 'clear',
  blurb: 'Six players, dozens of rocky pine islands and narrow straits. A naval knife fight where destroyers and subs rule.',
  starts: [[-.72, -.7], [0, -.78], [.72, -.7], [-.72, .7], [0, .78], [.72, .7]], nodes: {perStart: 3, extra: 20, water: true}, vents: 3, wind: {dir: 2.8, strength: .8}, energy: {solar: .8, wind: 1.3, tidal: 1.4},
  height(u, v, N) {
    const k = N.u01(u * 4.5, v * 4.5, 5);
    let h = lerp(-9 + N.fbm(u * 3, v * 3) * 3, 3 + N.fbm(u * 6, v * 6, 3) * 5 + N.ridge(u * 5, v * 5, 4) * 14 * sm(.6, .75, k), sm(.54, .62, k));
    return homes(h, u, v, [[-.72, -.7], [0, -.78], [.72, -.7], [-.72, .7], [0, .78], [.72, .7]], .2, 5);
  },
  marks: [{t: 'lm_light', u: 0, v: 0, r: .3, h: [2, 30], s: 1.3}, {t: 'lm_wreck', u: .3, v: .25, r: .3, h: [-1, 3], wet: 1}],
  pal: pal({grass1: 0x6ab85a, grass2: 0x4f9a4a, rock: 0x7a7a80, rock2: 0x8a8a90, sand: 0xd8ccaa, seabed: 0x5a7a7a}),
  water: water({shallow: 0x4ab0b8, deep: 0x1a4a7a}), shade: {},
  sky: sky({top: 0x7a90a8, horizon: 0xd0d8e0, sunCol: 0xf0f0f0, sunInt: 1.9, hemiInt: 1.3, fogCol: 0xc8d0d8, fog: [.6, 2.2], clouds: {n: 26, color: 0xd8dce4, y: .2, scale: 1.2}}),
  veg: [{t: 'pine', n: 800, patch: .4, c: [0x2f6a44, 0x3a7a4a, 0x2a5a3e], sc: [.8, 1.4]}, {t: 'broadleaf', n: 200, c: [0x4f9a3b]}, {t: 'bush', n: 250, c: [0x4f9a4a]}, grass([0x6ab85a], 1800), rocks([0x7a7a80], 300), {t: 'boulder', n: 80, h: [.2, 3], c: [0x8a8a90]}]},
// 15 --------------------------------------------------------------
{id: 'mirror_lake', name: 'Mirror Lake', biome: 'Great lake', size: 512, seed: 149, metal: 'nodes',
  waterInfo: 'Huge central lake with an island', weatherInfo: 'Morning mist', weather: 'clear',
  blurb: 'Four shores of one huge, calm lake. The central island is a natural fortress; mountains guard the corners.',
  starts: [[0, -.8], [0, .8], [-.8, 0], [.8, 0]], nodes: {perStart: 4, extra: 12, fixed: [[0, 0]], water: true}, vents: 3, wind: {dir: .4, strength: .3}, energy: {solar: 1, wind: .6, tidal: .8},
  height(u, v, N) {
    let h = 6 + N.fbm(u * 2, v * 2, 5) * 6 + sm(.7, 1.3, hyp(u, v)) * N.ridge(u * 3, v * 3) * 55;
    h = lerp(h, -9 + N.fbm(u * 3, v * 3) * 2, sm(.44, .3, hyp(u * 1.05, v) + .06 * N.n(u * 3, v * 3)));
    return max(h, lerp(-9, 9, sm(.14, .05, hyp(u, v))) + N.n(u * 12, v * 12) * 1.5);
  },
  marks: [{t: 'lm_stones', u: .0, v: -.5, h: [2, 14], r: .2, s: 1.3}, {t: 'lm_mill', u: .5, v: .5, r: .2, h: [2, 16]}],
  pal: pal({grass1: 0x7cc458, grass2: 0x5fa848}),
  water: water({shallow: 0x7ad0e0, deep: 0x1a4a8a, wave: .12, alpha: .8}), shade: {snowLine: 38},
  sky: sky({top: 0x7aa0d8, horizon: 0xf8dcd0, sunCol: 0xffe0c8, sunEl: .35, sunAz: -.6, fogCol: 0xece0dc, fog: [.45, 2], clouds: {n: 10, color: 0xfff0ec, y: .2}}),
  veg: [{t: 'pine', n: 500, h: [4, 60], patch: .45, c: [0x2f6a44, 0x3a7a4a]}, {t: 'broadleaf', n: 400, h: [1, 20], patch: .5, c: [0x5fae3b, 0x6cc24a]}, {t: 'snowpine', n: 120, h: [28, 60]},
    {t: 'reeds', n: 400, h: [.2, 2], wet: 2.5, c: [0x8ab04a]}, {t: 'bush', n: 250, c: [0x5fae3b]}, grass([0x7cc458], 2400), rocks([0x8a8378], 250)]},
// 16 --------------------------------------------------------------
{id: 'highland', name: 'Highland Tablelands', biome: 'Highland plateaus', size: 576, seed: 157, metal: 'nodes',
  waterInfo: 'Streams in the valleys', weatherInfo: 'Windy, bright', weather: 'clear',
  blurb: 'Flat-topped tablelands stacked in tiers, linked by ramps. Hold a plateau and you hold the valleys below it.',
  starts: P4(), nodes: {perStart: 4, extra: 14}, vents: 3, wind: {dir: 5.3, strength: 1.3}, energy: {solar: 1, wind: 1.7, tidal: .3},
  rivers: [{p: [[-1.3, .1], [-1, .1], [-.5, .0], [-.1, .2], [.4, .05], [1, .2], [1.3, .2]], w: .04}, {p: [[.1, -1.3], [.1, -1], [.0, -.5], [.2, -.1]], w: .04}],
  height(u, v, N) {
    const k = N.u01(u * 2.4 + 1, v * 2.4 + 4, 4);
    let h = 4 + terrace(max(0, k - .22) * 100 + N.fbm(u * 6, v * 6, 2) * 2, 12, .88);
    for (const p of [[[-1, .1], [-.5, .0], [-.1, .2], [.4, .05], [1, .2]], [[.1, -1], [.0, -.5], [.2, -.1]]]) h = carve(h, polyDist(u, v, p), .025, -2, .05);
    return h;
  },
  outside(h, u, v) { for (const p of [[[-1, .1], [-1.35, .22], [-1.8, .05], [-2.6, .3]], [[1, .2], [1.4, .1], [1.8, .3], [2.6, .15]], [[.1, -1], [.02, -1.4], [.2, -1.9], [.05, -2.6]]]) h = carve(h, polyDist(u, v, p), .025, -2, .05); return h; }, // the streams run on beyond the border
  marks: [{t: 'lm_stones', u: .25, v: .3, r: .25, h: [6, 60], s: 1.4}],
  pal: pal({grass1: 0x8ac458, grass2: 0x6aa648, dirt: 0x8a7458, rock: 0x7a7068, rock2: 0x8e8478}),
  water: water({shallow: 0x6ac8d8, deep: 0x2a6a9a, depth: 4}), shade: {rockSlope: .24, strata: .3},
  sky: sky({top: 0x3a8ae8, horizon: 0xd0ecff, sunEl: .95, sunAz: -1.8, clouds: {n: 22, color: 0xffffff, y: .25}}),
  veg: [{t: 'heather', n: 900, patch: .45, c: [0x9a5aa8, 0xb86ab8, 0x8a4a98], sc: [.8, 1.5]}, {t: 'pine', n: 260, patch: .55, c: [0x2f6a44]}, {t: 'round', n: 200, patch: .55, c: [0x5fae3b]},
    grass([0x8ac458, 0x9ad060], 2600), rocks([0x8e8478], 350), {t: 'boulder', n: 90, c: [0x8e8478]}]},
// 17 --------------------------------------------------------------
{id: 'sunset_badlands', name: 'Sunset Badlands', biome: 'Badlands mesas', size: 512, seed: 163, metal: 'nodes',
  waterInfo: 'One muddy waterhole', weatherInfo: 'Dusk', weather: 'clear',
  blurb: 'Striped buttes and mesas glowing at dusk. Each mesa is a fortress with one way up; the flats between are open ground.',
  starts: P2(), nodes: {perStart: 5, extra: 12}, vents: 3, wind: {dir: 1, strength: .7}, energy: {solar: .7, wind: 1.1, tidal: 0},
  height(u, v, N) {
    const k = N.u01(u * 3.5, v * 3.5, 4);
    let h = 3 + N.fbm(u * 2, v * 2, 3) * 2 + sm(.58, .62, k) * (16 + 10 * sm(.66, .7, k));
    h = lerp(h, terrace(h, 4, .6), .7);
    return lerp(h, -2, sm(.08, .04, hyp(u, v)));
  },
  sandMask: (u, v) => sm(.05, .015, polyDist(u, v, [[-2.6, -.2], [-1.6, -.5], [-1, -.3], [-.4, -.1], [0, 0], [.5, .15], [1, .4], [1.6, .3], [2.6, .7]])),
  marks: [{t: 'lm_hoodoo', u: .2, v: -.15, h: [1, 8], s: 1.5}, {t: 'lm_hoodoo', u: -.25, v: .2, h: [1, 8], s: 1.3}],
  pal: pal({grass1: 0xb0a070, grass2: 0x9a9468, dirt: 0xc89a6a, sand: 0xe0b888, rock: 0xb85a3a, rock2: 0xd8885a, seabed: 0x8a6a4a}), lushK: -.2,
  water: water({shallow: 0x8aa070, deep: 0x4a5a40, depth: 3}), shade: {rockSlope: .22, strata: .32, tone: .68},
  sky: sky({top: 0x3a3a7a, horizon: 0xff9a6a, bottom: 0x8a5a6a, sunCol: 0xffb488, sunInt: 2.3, sunEl: .3, sunAz: -2.9, hemiSky: 0xe0c0d8, hemiGround: 0x6a4a5a, hemiInt: 1.35, fogCol: 0xe8907a, fog: [.8, 2.6], clouds: {n: 14, color: 0xff9a8a, y: .2}}),
  veg: [{t: 'dead', n: 120, c: [0x8a6a58]}, {t: 'bush', n: 450, c: [0x9a9a6a, 0x8a8a5a], sc: [.5, 1]}, {t: 'cactus', n: 60, c: [0x6a8a50]}, grass([0xb0a070, 0xc0a878], 1600),
    rocks([0xb85a3a], 300), {t: 'boulder', n: 110, sl: .5, c: [0xb85a3a, 0xc86a48]}]},
// 18 --------------------------------------------------------------
{id: 'mirefen', name: 'Mirefen', biome: 'Swamp', size: 512, seed: 173, metal: 'nodes',
  waterInfo: 'Murky pools everywhere', weatherInfo: 'Thick fog, fireflies', weather: 'fireflies',
  blurb: 'A foggy swamp of pools, hummocks and drowned trees. Tanks bog down in the channels; hovercraft and amphibious bots thrive.',
  starts: P4(.7), nodes: {perStart: 4, extra: 14, water: true}, vents: 4, wind: {dir: 2, strength: .15}, energy: {solar: .6, wind: .4, tidal: .6},
  height(u, v, N) {
    let h = -.25 + N.fbm(u * 3, v * 3, 4) * 3 + N.fbm(u * 9, v * 9, 2) * .9;
    return h + sm(.62, .76, N.u01(u * 2, v * 2)) * 9;
  },
  marks: [{t: 'lm_hollow', u: .05, v: 0, r: .25, h: [-.6, 4], s: 1.7, wet: 1}],
  pal: pal({grass1: 0x6a8a3a, grass2: 0x566e34, dirt: 0x5a4a32, sand: 0x7a6a48, rock: 0x5a5a4a, rock2: 0x6a6a58, seabed: 0x3a3a26}),
  water: {style: 'swamp', shallow: 0x6a9a88, deep: 0x26443e, foam: 0xc8d0a0, depth: 3, alpha: .88, wave: .05}, shade: {sandH: .5},
  sky: sky({top: 0x5a6a5a, horizon: 0xa8b098, bottom: 0x6a7a62, sunCol: 0xf0ecc8, sunInt: 2, sunEl: .6, hemiSky: 0xd8dcc4, hemiGround: 0x4a5a34, hemiInt: 1.45, fogCol: 0x9aa48a, fog: [.15, 1.1], clouds: {n: 0}}),
  veg: [{t: 'cypress', n: 500, h: [.1, 99], c: [0x4a6a34, 0x5a7a3a, 0x3e5a2e], sc: [.9, 1.5]}, {t: 'dead', n: 250, h: [-1, 99], c: [0x5a5048, 0x4a4238]}, {t: 'reeds', n: 1300, h: [-.3, 2], sl: .4, c: [0x7a8a3a, 0x8a9a48]},
    {t: 'lily', n: 500, w: 'on', d: [.2, 3], sc: [.8, 1.6]}, {t: 'bush', n: 300, c: [0x4a6a34]}, grass([0x6a8a3a, 0x7a9a42], 2400), {t: 'mushroom', n: 40, c: [0xc8a070, 0xb04a3a], sc: [.3, .55]}]},
// 19 --------------------------------------------------------------
{id: 'selene', name: 'Selene Craters', biome: 'Moon', size: 512, seed: 181, metal: 'nodes',
  waterInfo: 'None (airless)', weatherInfo: 'Vacuum, harsh sun', weather: 'none',
  blurb: 'A cratered moon under a black sky. Low gravity: shells fly further and jets climb faster. No wind, no water, only solar and fusion power.',
  starts: P4(.7), nodes: {perStart: 4, extra: 14}, vents: 0, wind: {dir: 0, strength: 0}, energy: {solar: 1.5, wind: 0, tidal: 0}, gravity: .35, tags: ['fiction'],
  wander: .4,
  prep(N, R, K = 1) { const c = []; for (let i = 0; i < 55 * K * K; i++) { const r = (.02 + Math.pow(R(), 2.2) * .24) / K; c.push([(R() - .5) * 2.1, (R() - .5) * 2.1, r]); } return buckets(c, 1.6); },
  height(u, v, N, cr) {
    let h = 6 + N.fbm(u * 2, v * 2, 5) * 5;
    for (const [x, z, r] of cr(u, v)) { const d = hyp(u - x, v - z) / r; if (d < 1.6) h += r * N.k * 95 * (d < 1 ? -.55 * (1 - d * d) + .3 * Math.pow(d, 4) : .3 * Math.exp(-(sq((d - 1) / .25)))); }
    return h;
  },
  outside(h, u, v, N) { // more craters all around
    const c = .34 / N.k, i0 = Math.floor(u / c), j0 = Math.floor(v / c), q = (i, j, s) => { const a = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return a - Math.floor(a); };
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { const r = c * (.12 + .4 * Math.pow(q(i, j, 1), 2)), x = (i + .3 + .4 * q(i, j, 2)) * c, z = (j + .3 + .4 * q(i, j, 3)) * c, d = hyp(u - x, v - z) / r; if (d < 1.6 && max(abs(x), abs(z)) > 1.02 + r * 1.6) h += r * N.k * 95 * (d < 1 ? -.55 * (1 - d * d) + .3 * Math.pow(d, 4) : .3 * Math.exp(-(sq((d - 1) / .25)))); }
    return h;
  },
  marks: [{t: 'lm_lander', u: .15, v: .2, r: .25, h: [2, 20], s: 1.4}],
  pal: {grass1: 0xa6a6ac, grass2: 0x9a9aa2, dirt: 0x8c8c94, sand: 0xa0a0a8, rock: 0x6a6a74, rock2: 0x7c7c86, snow: 0xffffff, seabed: 0x666666, ore: 0x9aa8c8, skirtTop: 0x6a6a74, skirtBot: 0x2a2a30},
  water: {style: 'none'}, shade: {rockSlope: .3, strata: .1, lineDark: .3},
  sky: sky({top: 0x020308, horizon: 0x0c0e1a, bottom: 0x05060c, stars: 1, sunCol: 0xffffff, sunInt: 3, sunEl: .5, sunAz: -2, hemiSky: 0x8a90a8, hemiGround: 0x484850, hemiInt: 1.15, fogCol: 0x0c0e1a, fog: [2, 6],
    bodies: [{az: 1.6, el: .3, r: .12, color: 0x4a8ad8, glow: .3}], clouds: {n: 0}}),
  veg: [rocks([0x8c8c94, 0x7c7c86], 600, {f: (u, v, h, s) => .4 + s * 3}), {t: 'boulder', n: 160, sl: .6, c: [0x8c8c94, 0x9a9aa2]}]},
// 20 --------------------------------------------------------------
{id: 'prism_wastes', name: 'Prism Wastes', biome: 'Crystal world', size: 512, seed: 191, metal: 'nodes',
  waterInfo: 'Glowing pink pools', weatherInfo: 'Aurora twilight, drifting motes', weather: 'spores', sporeCol: 0x9afcff, sporeCol2: 0xffa8f0,
  blurb: 'A twilight plain of giant glowing crystals under an aurora. Crystal forests block movement and line of fire.',
  starts: P4(), nodes: {perStart: 4, extra: 14}, vents: 4, wind: {dir: 4.4, strength: .4}, energy: {solar: .6, wind: .8, tidal: .4}, tags: ['fiction'],
  height(u, v, N) { return 5 + N.fbm(u * 2, v * 2, 5) * 7 + N.ridge(u * 3, v * 3) * 22 * sm(.3, 1, N.u01(u * 2 + 3, v * 2)) - sm(.62, .74, N.u01(u * 3 + 9, v * 3 - 5)) * 9; },
  special: (u, v, h, N) => clamp(N.u01(u * 4, v * 4, 2) * 1.6 - .72),
  marks: [{t: 'lm_prism', u: 0, v: 0, r: .25, h: [2, 30], s: 1.7}],
  pal: {grass1: 0xbcaee0, grass2: 0xa898cc, dirt: 0x9a88b8, sand: 0xecdcf4, rock: 0x5e4e8e, rock2: 0x7e6cae, snow: 0xffffff, seabed: 0x6a4a8a, special: 0x8afcff, ore: 0xa8b0d8, skirtTop: 0x5e4e8e},
  water: {style: 'alien', shallow: 0xff8ad8, deep: 0x6a2a9a, foam: 0xffe0f8, depth: 5, alpha: .85, wave: .1}, shade: {specKind: 2, glow: 1.1, rockSlope: .28},
  sky: sky({top: 0x0c0e28, horizon: 0x6a4a9a, bottom: 0x2a1e4a, stars: .7, aurora: 1, sunCol: 0xc8b8ff, sunInt: 1.8, sunEl: .3, sunAz: 2.2, hemiSky: 0xb8a8ff, hemiGround: 0x3a2a5a, hemiInt: 1.3, fogCol: 0x4a3a7a, fog: [.7, 2.4],
    bodies: [{az: -1, el: .45, r: .06, color: 0xe8e8ff, glow: .5}], clouds: {n: 0}}),
  veg: [{t: 'crystal', n: 420, patch: .45, sl: .4, c: [0x7af0ff, 0xff7ae0, 0xa88aff, 0xf0f0ff], sc: [.8, 2]}, {t: 'spire', n: 140, sl: .5, c: [0x9a88d8, 0xb8a8e8], sc: [.8, 1.6]},
    {t: 'tube', n: 140, c: [0x8afcff, 0xffa8f0]}, rocks([0x7e6cae], 200), grass([0xc8b8f0, 0xb0a0e0], 1500)]},
// 21 --------------------------------------------------------------
{id: 'twin_shores', name: 'Twin Shores', biome: 'Twin continents', size: 576, seed: 197, metal: 'nodes',
  waterInfo: 'Deep channel with shoal islands', weatherInfo: 'Fair', weather: 'clear',
  blurb: 'Two continents face each other across a deep channel. Three shoal islands are the stepping stones for any invasion.',
  starts: [[-.72, -.6], [.72, .6], [-.72, .6], [.72, -.6]], nodes: {perStart: 4, extra: 14, water: true}, vents: 3, wind: {dir: 0, strength: .7}, energy: {solar: 1, wind: 1.1, tidal: 1.2},
  height(u, v, N) {
    let h = 7 + N.fbm(u * 2, v * 2, 5) * 8 + N.ridge(u * 2.5, v * 2.5) * 18 * sm(.5, 1, abs(u));
    h = lerp(h, -11 + N.fbm(u * 4, v * 4) * 2, sm(.2, .09, abs(u - .08 * sin(v * 4))));
    for (const z of [-.5, 0, .5]) h = max(h, lerp(-11, 5, sm(.08, .04, hyp(u - .08 * sin(z * 4), v - z))) + N.n(u * 10, v * 10));
    return h;
  },
  marks: [{t: 'lm_light', u: -.33, v: -.1, h: [2, 24], s: 1.3}, {t: 'lm_light', u: .33, v: .1, h: [2, 24], s: 1.3}],
  pal: pal(), water: water({deep: 0x15488a}), shade: {},
  sky: sky({sunEl: .8, sunAz: -1.4}),
  veg: [{t: 'broadleaf', n: 600, patch: .5, c: [0x5fae3b, 0x6cc24a, 0x4f9a35]}, {t: 'pine', n: 350, patch: .5, c: [0x2f6a44, 0x3a7a4a]}, {t: 'bush', n: 300, c: [0x5fae3b]},
    grass([0x7cc94e, 0x6ab846], 2600), rocks([0x9a948a], 250), {t: 'palm', n: 40, h: [.5, 3], c: [0x6ab040]}]},
// 22 --------------------------------------------------------------
{id: 'gull_cliffs', name: 'Gull Cliffs', biome: 'Coastal cliffs', size: 512, seed: 211, metal: 'nodes',
  waterInfo: 'Open sea, coves and sea stacks', weatherInfo: 'Breezy, scattered clouds', weather: 'clear',
  blurb: 'Sheer white cliffs above a churning sea, broken by a few sandy coves and one river valley. A third base sits on a cliff island offshore.',
  starts: [[-.62, -.55], [-.62, .55], [.72, 0]], nodes: {perStart: 4, extra: 10, water: true}, vents: 2, wind: {dir: 3.1, strength: 1.2}, energy: {solar: 1, wind: 1.6, tidal: 1.5},
  height(u, v, N) {
    const coast = .2 + .12 * sin(v * 5) + .06 * N.n(v * 6, 3), x = u - coast, cove = max(gauss(0, v - .35, .1), gauss(0, v + .5, .08));
    const wid = .025 + .22 * cove;
    let h = lerp(-11, lerp(30 + N.fbm(u * 3, v * 3) * 6, 10, cove * sm(-.3, 0, x)), sm(wid, -wid * .3, x));
    const isl = hyp(u - .72, v); h = max(h, lerp(-11, 24 + N.fbm(u * 5, v * 5) * 4, sm(.24, .2, isl * (1 + .15 * N.n(u * 6, v * 6)))));
    for (const [sx, sz] of [[.38, -.2], [.42, .6], [.33, .1], [.5, -.75]]) h = max(h, -11 + 34 * sm(.035, .015, hyp(u - sx, v - sz)));
    return lerp(h, lerp(3, h, sm(.03, .16, polyDist(u, v, [[-1, -.05], [-.4, .0], [0, -.1], [.3, -.1]]))), sm(.3, .1, x));
  },
  marks: [{t: 'lm_light', u: .05, v: .1, r: .2, h: [12, 60], s: 1.4}],
  pal: pal({grass1: 0x7cc458, grass2: 0x62ac48, rock: 0xc8c4b8, rock2: 0xdcd8cc, sand: 0xf0e2b0, seabed: 0x7a9a8a}),
  water: water({shallow: 0x5ad0d8, deep: 0x1a5a9a, wave: .4}), shade: {rockSlope: .25, strata: .18},
  sky: sky({top: 0x3a90f0, horizon: 0xd8f0ff, sunEl: .75, sunAz: -2, clouds: {n: 24, color: 0xffffff, y: .2}}),
  veg: [{t: 'broadleaf', n: 300, patch: .55, c: [0x5fae3b, 0x6cc24a]}, {t: 'pine', n: 200, patch: .55, c: [0x3a7a4a]}, {t: 'bush', n: 350, c: [0x5fae3b, 0x7cbf45]}, grass([0x7cc458, 0x8ad060], 3000),
    rocks([0xc8c4b8], 260), {t: 'boulder', n: 70, h: [.2, 4], sl: .5, c: [0xc8c4b8]}]},
// 23 --------------------------------------------------------------
{id: 'golden_savanna', name: 'Golden Savanna', biome: 'Savanna', size: 576, seed: 223, metal: 'nodes',
  waterInfo: 'Scattered waterholes, seasonal river', weatherInfo: 'Hot, clear', weather: 'clear',
  blurb: 'Open golden grassland dotted with umbrella trees and granite outcrops. Long sight lines favour fast raiders and long guns.',
  starts: P4(), nodes: {perStart: 4, extra: 14}, vents: 3, wind: {dir: 4.9, strength: .8}, energy: {solar: 1.4, wind: 1.1, tidal: .2},
  rivers: [{p: [[-1.6, -.42], [-1, -.3], [-.4, -.2], [.1, -.02], [.6, .15], [1, .3], [1.6, .5]], w: .035}],
  height(u, v, N) {
    let h = 5 + N.fbm(u * 2, v * 2, 5) * 9 + sm(.66, .74, N.u01(u * 5, v * 5, 2)) * 22 * N.u01(u * 9, v * 9, 2);
    for (const [x, z] of [[-.3, -.2], [.35, .3], [.1, -.55], [-.45, .5]]) h = lerp(h, -2, sm(.07, .03, hyp(u - x, v - z)));
    return carve(h, polyDist(u, v, [[-1.6, -.42], [-1, -.3], [-.4, -.2], [.1, -.02], [.6, .15], [1, .3], [1.6, .5]]), .02, -1.5, .05);
  },
  marks: [{t: 'lm_bottle', u: .05, v: .25, h: [2, 20], s: 1.5, c: 0x7f9a40}, {t: 'lm_bottle', u: .3, v: -.25, h: [2, 20], s: 1.3, c: 0x8aa040}],
  pal: pal({grass1: 0xd0b858, grass2: 0xb8a048, dirt: 0xb08a50, sand: 0xdcc080, rock: 0x9a8070, rock2: 0xb09080, seabed: 0x8a7a50}),
  water: water({shallow: 0x7ab8a0, deep: 0x3a7a7a, depth: 3}), shade: {},
  sky: sky({top: 0x4a90e0, horizon: 0xf8e8c0, sunCol: 0xfff0c8, sunEl: .9, fogCol: 0xf0e0c0, fog: [.8, 2.8], hemiGround: 0x8a7a45, clouds: {n: 10, color: 0xffffff, y: .25}}),
  veg: [{t: 'acacia', n: 260, c: [0x7a9a3a, 0x8aa040, 0x6a8a34], sc: [.9, 1.4]}, {t: 'bush', n: 300, c: [0x8a9a40, 0x9aa048]}, grass([0xd8c060, 0xc8b050, 0xe0c870], 3200),
    {t: 'boulder', n: 160, f: (u, v, h) => .2 + sm(8, 12, h), c: [0x9a8070, 0xa89080]}, rocks([0x9a8070], 200), {t: 'dead', n: 40, c: [0x8a7058]}]}
];
