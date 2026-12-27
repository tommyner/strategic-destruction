// The character of every map: which plants and props are shown, what the ground is like, what moves in the air, colour of the light.
// map_defs.js / map_new.js hold what the match needs (heights, deposits, number and places of the trees); this file only dresses it, so looks can
// change without changing a match. Owned by the environment artist.
//   veg: {n: look}   n = index in the map's veg list, look = kit name or [{k: kit, w: weight, c: [colours], s: size, sy, face: true (leans with the wind), f: (u, v) => bool}]
//   mark: {n: kit}   other landmark in the same place      add: [...]  more ground cover, format of veg in map_defs.js, no features of the match
//   ground: see map_ground.js      fx: see map_ambience.js      sky, pal, shade, water: laid over the map's own
import {tiledKit, kitEmit} from './map_veg.js';
import {rng} from './map_noise.js';
import './map_flora.js';

const grassy = (c, n, o = {}) => ({t: 'tallgrass', n, c, sc: [1.1, 1.8], sl: .25, patch: .55, pf: 12, ...o});
const flowers = (c, n, o = {}) => ({t: 'flowerbush', n, c, sc: [.6, 1.1], sl: .22, pf: 8, ...o});
const gulls = (o = {}) => ({t: 'birds', c: 0xffffff, c2: 0x59626c, n: 9, flocks: 3, size: 1.7, y: 26, when: 'day', ...o});
const fireflies = (c = 0xd8ff6a, c2 = 0xffe27a, o = {}) => ({t: 'motes', glow: true, c, c2, n: 150, size: .55, y: .8, dy: 4, when: 'night', ...o});
const butterflies = (c, c2, o = {}) => ({t: 'motes', c, c2, n: 70, size: .62, y: 1.4, dy: 3, when: 'day', ...o});
const blowing = (c, o = {}) => ({t: 'mist', c, n: 60, w: 1.3, l: 26, y: 1.1, sp: 20, op: .5, L: 300, ...o});
const windy = (c, o = {}) => ({t: 'mist', c, n: 40, w: 1, l: 22, y: 2, sp: 26, op: .3, L: 300, ...o});
const FIR = [{k: 'frostfir', w: 3}, {k: 'snowpine', w: 1}];
// props of the metal worlds take the places of the three kinds in works(): masts, tanks, scrap
const works = (a, b, c) => ({0: a, 1: b, 2: c});

export const LOOKS = {
greenvale: { // farmland in bloom: flower meadows, blossom trees, poplar rows, cloud shadows
  veg: {0: [{k: 'broadleaf', w: 3}, {k: 'blossom', w: 1.8, c: [0xffc4dc, 0xfff0f4, 0xffaecb]}], 1: [{k: 'poplar', w: 2, c: [0x79b83e, 0x8cc84a]}, {k: 'round', w: 1}], 2: 'pine'},
  add: [flowers([0xff5a4a, 0xffe14a, 0xffffff, 0xff8ad0], 500), grassy([0x9ad85a, 0x6ab846, 0xc8d86a], 1200)],
  ground: {k: 'meadow', a: 0xffe652, b: 0xfff6f0, c: 0xff5a4a, p: [1, 0, 0, 0]},
  fx: [butterflies(0xfff0a0, 0xff9a5a), fireflies(), {t: 'birds', c: 0x3a3f4a, c2: 0x2a2e38, n: 11, flocks: 2, size: 1.2, y: 30, when: 'day'}]},
frostspine: { // high mountains: snow-laden firs, rime on the meadows, frozen ponds, ice spikes, aurora
  veg: {0: [{k: 'frostfir', w: 3}, {k: 'spruce', w: 2, c: [0x2f6a54, 0x3a7a60]}], 1: 'frostfir', 4: [{k: 'boulder', w: 1}, {k: 'icespikes', w: 1, c: [0xffffff, 0xd8f0ff], s: .8}]},
  add: [{t: 'icespikes', n: 130, h: [2, 60], sl: .35, c: [0xffffff, 0xcdeaff], sc: [.5, 1]}, {t: 'snowbank', n: 420, h: [1, 70], sl: .3, sc: [.7, 1.6]}],
  pal: {grass1: 0xa9c6b4, grass2: 0x86aa98, dirt: 0x9a9890, sand: 0xc4ccd0}, shade: {snowLine: 24},
  ground: {k: 'frost', a: 0xf2f9ff, b: 0xaedcf0, c: 0xb8cfe6, p: [.5, .8, 1, 0]},
  sky: {top: 0x4a90d8, horizon: 0xe4f0fa, sunCol: 0xfff0e0, hemiSky: 0xe4f0ff}, wsize: .75,
  fx: [blowing(0xffffff), {t: 'mist', c: 0xeaf4ff, n: 16, w: 70, l: 90, y: 7, sp: 4, op: .2}, {t: 'birds', c: 0x2e3440, c2: 0x20242c, n: 5, flocks: 2, size: 1.8, y: 44, when: 'day'}]},
verdant_maw: { // rainforest: kapok giants with buttress roots and lianas over dense lower wood, broad leaves, moss, mist and light shafts
  veg: {0: [{k: 'kapok', w: 1.1, c: [0x3f9a3a, 0x58b040, 0x2f8a40]}, {k: 'jungle', w: 3.2, s: .9}], 1: [{k: 'fern', w: 1}, {k: 'broadleafplant', w: 1.2, c: [0x58b83a, 0x7ac848, 0x3f9f3a], s: .85}], 2: [{k: 'jungle', w: 1, s: .75, c: [0x7ab83a, 0x5aa83a]}, {k: 'broadleaf', w: 1}], 4: [{k: 'flowerbush', w: 1, c: [0xff4a6a, 0xffb02a, 0xe85ae0]}, {k: 'bush', w: 1}]},
  add: [{t: 'broadleafplant', n: 900, sl: .35, patch: .46, c: [0x4fae3a, 0x6ac04a, 0x8acc50], sc: [.7, 1.2]}, {t: 'fern', n: 700, sl: .4, patch: .46, c: [0x3f9a30, 0x5ab04a], sc: [.8, 1.4]}],
  pal: {grass1: 0x458f38, grass2: 0x2f7434, dirt: 0x5c4a30, rock: 0x5f6f58, rock2: 0x71826a},
  ground: {k: 'jungle', a: 0x24602e, b: 0x33392a, c: 0xff7ab0, p: [1, 1, 0, 0]},
  sky: {sunCol: 0xffeeb8, fogCol: 0xa8ccac, hemiSky: 0xe4f6dc, hemiGround: 0x3a6034},
  fx: [{t: 'mist', c: 0xdcf0dc, n: 26, w: 64, l: 90, y: 9, sp: 1.6, op: .24}, {t: 'shafts', c: 0xfff2b0, n: 11, op: .2, h: 40}, {t: 'birds', c: 0xf04a3a, c2: 0x2a6ae0, n: 7, flocks: 2, size: 1.7, y: 27, when: 'day'}, butterflies(0x4ab0ff, 0xffb02a, {n: 90, size: .8}), fireflies(0xb8ff6a, 0x6affc0)]},
coral_atolls: { // holiday islands: bent palms, hibiscus, rippled sand, tide lines
  veg: {1: [{k: 'palm', w: 2, s: 1.1, c: [0x5ab83a, 0x7ac848]}, {k: 'broadleaf', w: 1}], 2: [{k: 'flowerbush', w: 2, c: [0xff3a6a, 0xff8a2a, 0xfff0f0]}, {k: 'broadleafplant', w: 1, s: .7}]},
  ground: {k: 'beach', a: 0xe2c078, b: 0xffffff, c: 0xff5a8a, p: [1, 0, 0, 0]},
  fx: [gulls(), butterflies(0xff8a3a, 0xffe04a, {n: 40}), {t: 'spray', n: 60, steep: 1.2, h: 3.5}, fireflies(0x7affe0, 0x5ab0ff, {wet: true, y: .3, dy: .6})]},
thunderhead: { // storm coast: pines bent by the wind, soaked ground with ringing puddles, surf on the cliffs
  veg: {0: [{k: 'windpine', w: 3, face: true, s: 1.2, c: [0x39694a, 0x467a52]}, {k: 'pine', w: 1}], 1: [{k: 'windpine', w: 2, face: true, c: [0x4f8046, 0x5a8c4c]}, {k: 'dead', w: 1, c: [0x6a6460]}], 5: [{k: 'boulder', w: 1}, {k: 'totemrock', w: 1, c: [0x5f646c], s: .9}]},
  add: [grassy([0x6f9a58, 0x5a8a4a], 1100)],
  ground: {k: 'rain', a: 0xb8ccd8, b: 0x3f5058, p: [1, 1, 0, 0]},
  fx: [{t: 'spray', n: 130, h: 9, steep: 2.5}, {t: 'mist', c: 0x9aa8b4, n: 22, w: 70, l: 130, y: 9, sp: 16, op: .22}, gulls({flocks: 2, c: 0xdfe6ea})]},
xeno_tide: { // alien sea: hanging light bulbs, shelf caps, cells that pulse in the ground, glowing swarms
  veg: {0: [{k: 'alien', w: 2}, {k: 'bulbstalk', w: 2, c: [0x6afff0, 0xff8af0, 0xffe07a]}], 2: 'shelfcap'},
  ground: {k: 'alien', a: 0x6afff0, b: 0x7a4ab8, c: 0xff8af0, p: [1, 1, 0, 0]},
  fx: [{t: 'birds', c: 0x7afff0, c2: 0xff8af0, n: 8, flocks: 3, size: 2.1, y: 26, glow: true}, {t: 'motes', glow: true, c: 0xff7ae8, c2: 0x6afff0, n: 130, size: .7, y: 1, dy: 7, wet: true}, {t: 'mist', c: 0xb07ae0, n: 16, w: 70, l: 90, y: 6, sp: 2, op: .18}]},
last_vein: { // steppe: tall grass running in the wind, white plumes, dust whirls
  veg: {0: 'dead', 1: [{k: 'plume', w: 2, s: 1.3}, {k: 'bush', w: 1}], 5: [{k: 'boulder', w: 1}, {k: 'menhir', w: 1, c: [0xb8a084]}]},
  add: [grassy([0xf4e29a, 0xe8d080, 0xd8bc68], 2700, {patch: .52}), {t: 'plume', n: 800, sc: [1.2, 1.9], pf: 9, sl: .25}],
  ground: {k: 'steppe', a: 0xb48c58, b: 0xead890, c: 0xf6ecc8, p: [1, 1, 0, 0]},
  fx: [{t: 'devils', c: 0xdcc090, n: 2, h: 22}, windy(0xf4e6bc), {t: 'birds', c: 0x4a3a2e, c2: 0x2e2620, n: 3, flocks: 3, size: 2.2, y: 42, when: 'day'}]},
plated_expanse: { // machine planet: rows of amber lights, chimneys, steaming pipes
  veg: works([{k: 'mast', w: 1, c: [0xffd890]}, {k: 'pylon', w: 1}], [{k: 'stack', w: 1, c: [0xa8b0b8, 0x8a96a4]}, {k: 'tank', w: 1}], [{k: 'pipes', w: 1, c: [0xb08050, 0x8a949e]}, {k: 'scrap', w: 1}]),
  add: [{t: 'pipes', n: 90, sl: .06, c: [0xb08050, 0x8a949e, 0x6a7a8a], sc: [.9, 1.3]}, {t: 'hatch', n: 60, sl: .06, c: [0x8a949e], sc: [.9, 1.3]}],
  ground: {k: 'steel', a: 0xffb040, b: 0x7c6a58, c: 0x55606a, p: [1, .8, 54, .6]},
  fx: [{t: 'smoke', c: 0xd8d0c8, h: 18}, {t: 'mist', c: 0xe0b898, n: 14, w: 80, l: 110, y: 10, sp: 3, op: .14}]},
red_mesa: { // red canyons: giant cacti, small arches and balanced rocks, dune ripples, whirling dust
  veg: {0: [{k: 'saguaro', w: 3, c: [0x5f9450, 0x6fa458]}, {k: 'cactus', w: 1}], 1: 'torchtree', 5: [{k: 'boulder', w: 2}, {k: 'rockarch', w: 1, c: [0xc0643e, 0xb0563a]}, {k: 'totemrock', w: 1, c: [0xc0643e, 0xcc7448]}]},
  ground: {k: 'dune', a: 0xf2c88c, b: 0xa86238, c: 0x8a4a30, p: [8, 1, 0, 0]},
  sky: {sunCol: 0xffd498, hemiSky: 0xffe8d0},
  fx: [{t: 'devils', c: 0xe0a06a, n: 3, h: 28}, blowing(0xf0c890, {op: .4}), {t: 'birds', c: 0x3a2a24, c2: 0x241a18, n: 3, flocks: 3, size: 2.4, y: 44, when: 'day'}]},
glacier_floes: { // arctic: ice spikes and arches, cracked ice, blowing snow, aurora on the snow
  veg: {0: [{k: 'icespikes', w: 2, c: [0xffffff, 0xc4e8ff], s: 1.15}, {k: 'frostfir', w: 1}], 2: [{k: 'berg', w: 1}, {k: 'icearch', w: 1, c: [0xd8f0ff, 0xf0faff], s: .9}], 4: [{k: 'boulder', w: 1}, {k: 'icespikes', w: 1, c: [0xd8f0ff]}]},
  add: [{t: 'snowbank', n: 420, sl: .3, sc: [.8, 1.9]}],
  pal: {snow: 0xeef6fc, rock: 0x5a7890, rock2: 0x7698b0},
  ground: {k: 'frost', a: 0xffffff, b: 0x86c4e4, c: 0xa8c6e4, p: [.3, 1.05, 1, 0]},
  sky: {top: 0x5a86c0, horizon: 0xd4e6f6, fogCol: 0xcfe0f0, sunCol: 0xffe4cc, hemiSky: 0xdcebff, hemiGround: 0x7e98b4}, wsize: .75,
  fx: [blowing(0xffffff, {n: 75}), {t: 'mist', c: 0xe2f0ff, n: 18, w: 80, l: 110, y: 6, sp: 5, op: .22}, gulls({flocks: 1})]},
cinder_throne: { // volcano: charred trunks still glowing inside, smoking chimneys, ash drifts, embers
  veg: {0: 'charred', 1: [{k: 'basalt', w: 2}, {k: 'smoker', w: 1}], 3: [{k: 'boulder', w: 1}, {k: 'smoker', w: 1, s: 1.1}]},
  ground: {k: 'ash', a: 0x9c9898, b: 0x2c2628, c: 0xff6a1a, p: [1, 1, 0, 0]},
  fx: [{t: 'smoke', c: 0x5a5050, h: 26, size: 2.2, op: .5}, {t: 'motes', glow: true, c: 0xff7a2a, c2: 0xffc04a, n: 120, size: .5, y: 1, dy: 9, wet: true}, {t: 'mist', c: 0x6a4a40, n: 16, w: 80, l: 110, y: 11, sp: 3, op: .2}]},
amberwood: { // autumn: golden birches and red maples, thick leaf litter, leaves in the air
  veg: {0: [{k: 'broadleaf', w: 3}, {k: 'birch', w: 2, c: [0xffc830, 0xf0b028, 0xffdc58]}], 1: [{k: 'birch', w: 2, c: [0xffc22a, 0xf8d850]}, {k: 'round', w: 1}], 3: [{k: 'bush', w: 2}, {k: 'mushroom', w: 1, c: [0xd8402a, 0xc87a3a], s: .32}]},
  add: [grassy([0xd8b050, 0xc89040, 0xb8a848], 900)],
  ground: {k: 'leaves', a: 0xe8862a, b: 0xc8402a, c: 0xf4c43a, p: [1, 0, 0, 0]}, weather: 'none',
  sky: {sunCol: 0xffbc78},
  fx: [{t: 'leaves', c: 0xf09a2a, c2: 0xd04a2a, c3: 0xf8d050, n: 800, size: .72, fall: 3.2, sp: 9}, {t: 'shafts', c: 0xffcf80, n: 8, op: .17, h: 34}, {t: 'birds', c: 0x3a3430, c2: 0x2a2624, n: 14, flocks: 2, size: 1.3, y: 34, when: 'day'}, fireflies(0xffd06a, 0xffa84a)]},
serpent_delta: { // river delta: mangroves on stilt roots, papyrus, lotus, white herons
  veg: {0: [{k: 'willow', w: 1, c: [0x7cc04a, 0x92cc58]}, {k: 'broadleaf', w: 2}], 1: 'mangrove', 4: [{k: 'broadleafplant', w: 1, s: .8, c: [0x6cbc40]}, {k: 'bush', w: 1}]},
  add: [{t: 'plume', n: 700, h: [.2, 3], wet: 4, sc: [.9, 1.5]}, {t: 'mangrove', n: 170, w: 'under', d: [.2, 1.6], c: [0x4a8a40, 0x5a9a48], sc: [.8, 1.2]}],
  ground: {k: 'jungle', a: 0x5c9440, b: 0x5e5236, c: 0xfff0b0, p: [1, 1, 0, 0]},
  sky: {sunCol: 0xfff2d0, horizon: 0xe4f0dc, fogCol: 0xd4e8dc},
  fx: [{t: 'birds', c: 0xffffff, c2: 0xf4f0e8, n: 10, flocks: 3, size: 2, y: 24, when: 'day'}, {t: 'mist', c: 0xf0faf4, n: 16, w: 60, l: 100, y: 5, sp: 2, op: .17, lowOnly: 5}, {t: 'motes', c: 0x4ad0e0, c2: 0x5ae08a, n: 60, size: .5, y: 1, when: 'day', wet: true}, fireflies()]},
thousand_isles: { // grey north: tall dark spruces on mossy rock, low cloud between the islands
  veg: {0: 'spruce', 1: [{k: 'birch', w: 2, c: [0x9ab858, 0xa8c460]}, {k: 'broadleaf', w: 1}], 5: [{k: 'boulder', w: 2, c: [0x7f9072]}, {k: 'menhir', w: 1, c: [0x9aa09a]}]},
  add: [{t: 'heather', n: 500, patch: .5, c: [0x7a8a5a, 0x9a8ab0], sc: [.8, 1.4], sl: .3}],
  pal: {grass1: 0x7ba068, grass2: 0x5d8658},
  ground: {k: 'moor', a: 0x5c7a4c, b: 0x7c8e54, c: 0xd4d8c0, p: [1, 0, 0, 0]},
  fx: [{t: 'mist', c: 0xe4eaee, n: 34, w: 80, l: 140, y: 8, sp: 5, op: .22}, gulls({flocks: 4}), {t: 'spray', n: 90, h: 5}]},
mirror_lake: { // calm lake in the pink morning: weeping willows, birches, mist on the water
  veg: {0: [{k: 'spruce', w: 2, c: [0x3f7a5a, 0x4a8a62]}, {k: 'pine', w: 1}], 1: [{k: 'willow', w: 2, c: [0x9ccc5a, 0x86bc50]}, {k: 'birch', w: 2, c: [0x9cc860, 0xb4d468]}], 2: 'frostfir', 4: [{k: 'flowerbush', w: 1, c: [0xc89aff, 0xffffff, 0xffb0d8]}, {k: 'bush', w: 1}]},
  add: [{t: 'lily', n: 420, w: 'on', d: [.3, 3], sc: [1, 1.9]}, grassy([0xa8d470, 0x8ac85a], 900)],
  ground: {k: 'meadow', a: 0xd8c0ff, b: 0xffd8ec, c: 0xffffff, p: [.9, 0, 0, 0]},
  sky: {sunCol: 0xffdcc4, hemiSky: 0xfff0f0},
  fx: [{t: 'mist', c: 0xfff2f0, n: 36, w: 80, l: 130, y: 3.5, sp: 1.5, op: .24, lowOnly: 5}, {t: 'birds', c: 0xffffff, c2: 0xe8e8ee, n: 6, flocks: 2, size: 2.2, y: 18, when: 'day'}, butterflies(0xffffff, 0xd0b0ff, {n: 50}), fireflies(0xfff0b0, 0xd8ff9a)]},
highland: { // heath: purple carpets, wind-shaped scots pines, standing stones, fast cloud shadows
  veg: {1: 'scotspine', 2: [{k: 'scotspine', w: 1, c: [0x5a8a4a]}, {k: 'round', w: 1}], 5: [{k: 'menhir', w: 1, c: [0xb8b4aa], s: 1.1}, {k: 'boulder', w: 1}]},
  add: [{t: 'heather', n: 1500, patch: .44, c: [0xa860b8, 0xc87ac4, 0x8a4a9c], sc: [1, 1.8], sl: .25}, flowers([0xffd83a, 0xffc82a], 260)],
  ground: {k: 'moor', a: 0x9a58a8, b: 0xbc74bc, c: 0xe8e4c8, p: [1, 1, 0, 0]},
  fx: [windy(0xffffff, {op: .16}), {t: 'birds', c: 0x4a3a30, c2: 0x2e2622, n: 2, flocks: 3, size: 2.5, y: 46, when: 'day'}, butterflies(0xe0a0ff, 0xffe07a, {n: 50})]},
sunset_badlands: { // dusk over cracked earth: torch trees, striped rock totems, bats
  veg: {0: 'torchtree', 1: [{k: 'plume', w: 1}, {k: 'bush', w: 1, c: [0xa87a5a, 0x9a8a5a]}], 2: 'saguaro', 5: [{k: 'totemrock', w: 2, c: [0xc8643e, 0xd87a4e], s: 1.15}, {k: 'boulder', w: 1}]},
  add: [{t: 'totemrock', n: 70, sl: .3, c: [0xc8643e, 0xe08858], sc: [.7, 1.2]}],
  ground: {k: 'crack', a: 0x7a4634, b: 0xe8b884, p: [6.5, 1.12, 0, 0]},
  sky: {sunCol: 0xffa878, hemiSky: 0xf0c4d4, horizon: 0xff8a5e},
  fx: [{t: 'birds', c: 0x2a1e2a, c2: 0x1c141e, n: 14, flocks: 3, size: 1.1, y: 22}, {t: 'devils', c: 0xe8a880, n: 1, h: 20}, windy(0xffc8a0, {op: .22})]},
mirefen: { // swamp: moss-hung cypresses over black pools, glowing fungus, thick low fog
  veg: {1: [{k: 'dead', w: 1}, {k: 'glowstump', w: 1, c: [0x7affb0, 0xb8ff6a]}], 6: [{k: 'shelfcap', w: 1, c: [0xc8a070, 0xa8c878]}]},
  add: [{t: 'glowstump', n: 160, h: [-.3, 3], c: [0x7affb0, 0xb8ff6a, 0x5ae0d0], sc: [.7, 1.2]}],
  ground: {k: 'swamp', a: 0x8aa83a, b: 0x222c22, c: 0x48602c, p: [1, 1, 0, 0]},
  fx: [{t: 'mist', c: 0xc4d2b4, n: 34, w: 80, l: 110, y: 4, sp: 1, op: .21}, fireflies(0xd8ff6a, 0x8affa0, {when: null, n: 170, wet: true}), {t: 'motes', c: 0x5ac8a0, c2: 0x8ab04a, n: 40, size: .5, wet: true, when: 'day'}]},
selene: { // moon: small sharp craters, survey probes, glassy splashes of old impacts
  veg: {1: [{k: 'boulder', w: 2}, {k: 'probe', w: 1}]},
  add: [{t: 'fulgurite', n: 60, sl: .3, sc: [.4, .8]}],
  ground: {k: 'moon', a: 0xd4d4dc, b: 0x5e5e6c, p: [1, 1, 0, 0]}, fx: []},
prism_wastes: { // crystal plain: trees of glass leaves, facets with light in the seams, aurora
  veg: {2: 'prismtree', 1: [{k: 'spire', w: 1}, {k: 'crystal', w: 1, c: [0xd8c8ff, 0xa8f0ff]}]},
  add: [{t: 'prismtree', n: 260, patch: .5, c: [0xff9ae8, 0x8af0ff, 0xc8b0ff], sc: [.8, 1.3]}],
  ground: {k: 'crystal', a: 0x8afcff, b: 0xffd8ff, p: [1, 1, 0, 0]},
  fx: [{t: 'birds', c: 0xb8faff, c2: 0xffb8f4, n: 6, flocks: 2, size: 1.6, y: 24, glow: true}, {t: 'motes', glow: true, c: 0x9afcff, c2: 0xffa8f0, n: 120, size: .65, y: 1, dy: 8, wet: true}, {t: 'mist', c: 0xc8a8f0, n: 14, w: 70, l: 100, y: 6, sp: 2, op: .17}]},
twin_shores: { // two different continents: green oak country in the west, cherry blossom in the east
  veg: {0: [{k: 'broadleaf', w: 1, f: u => u < 0}, {k: 'blossom', w: 1, f: u => u >= 0, c: [0xff9cc8, 0xffbcd8, 0xffd8e8, 0xf884b4], s: 1.1}], 1: [{k: 'pine', w: 1, f: u => u < 0}, {k: 'poplar', w: 1, f: u => u < 0, c: [0x6cb440]}, {k: 'blossom', w: 1, f: u => u >= 0, c: [0xffe4ee, 0xffc8dc]}, {k: 'pine', w: 1, f: u => u >= 0, c: [0x4a8a6a]}], 2: [{k: 'bush', w: 1, f: u => u < 0}, {k: 'flowerbush', w: 1, f: u => u >= 0, c: [0xff6aa0, 0xffffff]}]},
  ground: {k: 'meadow', a: 0xfff4f8, b: 0xfff0a0, c: 0xffb0d0, p: [1, 1, 0, 0]},
  fx: [{t: 'leaves', c: 0xffc0d8, c2: 0xffe4ee, c3: 0xff9cc0, n: 380, size: .5, fall: 2.2, sp: 7}, gulls(), butterflies(0xffffff, 0xffb0d0), fireflies()]},
gull_cliffs: { // chalk coast: gorse in yellow bloom, wind-bent thorn trees, clouds of gulls, surf at the foot of the cliffs
  veg: {0: [{k: 'windpine', w: 2, face: true, c: [0x6ca848, 0x7cb850]}, {k: 'broadleaf', w: 1}], 1: [{k: 'scotspine', w: 1, c: [0x4a8a4a]}, {k: 'windpine', w: 1, face: true, c: [0x4f8a4c]}], 2: [{k: 'flowerbush', w: 3, c: [0xffd82a, 0xffe85a]}, {k: 'bush', w: 1}]},
  add: [flowers([0xffd82a, 0xffc81a, 0xffe85a], 700, {patch: .46}), grassy([0xa8d470, 0xc4dc88], 900)],
  ground: {k: 'meadow', a: 0xffe13a, b: 0xffffff, c: 0xe8a0d0, p: [.9, 0, 0, 0]},
  fx: [gulls({flocks: 4, n: 14, y: 22}), {t: 'spray', n: 150, h: 9, steep: 3}, windy(0xffffff, {op: .14})]},
golden_savanna: { // savanna: umbrella trees, termite towers, waving gold, vultures in the heat
  veg: {1: [{k: 'plume', w: 1, s: 1.2}, {k: 'bush', w: 2}], 3: [{k: 'boulder', w: 2}, {k: 'termite', w: 1, c: [0xb87048, 0xa8623e], s: 1.3}]},
  add: [grassy([0xffe28a, 0xf4d068, 0xe8b848], 2700, {patch: .52}), {t: 'termite', n: 110, sl: .12, c: [0xc07a4e, 0xa8623e], sc: [.7, 1.4]}],
  ground: {k: 'steppe', a: 0xb87a4a, b: 0xf6de86, c: 0xfff0b0, p: [1, 1, 0, 0]},
  fx: [{t: 'devils', c: 0xe0b878, n: 1, h: 20}, {t: 'birds', c: 0x3a2e28, c2: 0x241c1a, n: 5, flocks: 2, size: 2.3, y: 42, when: 'day'}, {t: 'birds', c: 0xff9ab0, c2: 0xe05a7a, n: 12, flocks: 2, size: 1.5, y: 24, when: 'day'}, butterflies(0xfff0b0, 0xff9a4a, {n: 40})]},
brackwater_ring: { // lagoon of the stilt roots: mangroves in the shallows, screw pines, olive water light
  veg: {0: 'mangrove', 1: 'pandanus', 2: [{k: 'broadleafplant', w: 1, s: .8, c: [0x86c04c]}, {k: 'bush', w: 1}]},
  add: [{t: 'mangrove', n: 420, w: 'under', d: [.2, 2.2], c: [0x5a9a3e, 0x74ac48, 0x4a8a3c], sc: [.8, 1.4]}, {t: 'reeds', n: 260, h: [.1, 2], wet: 3, c: [0xa8b85a]}],
  pal: {grass1: 0x94b45c, grass2: 0x74984c, sand: 0xe0cca0}, ground: {k: 'beach', a: 0xb49c6c, b: 0xf4f0e0, c: 0xffd84a, p: [.8, 0, 0, 0]},
  sky: {top: 0x4fa0d0, horizon: 0xdcecdc, sunCol: 0xfff0cc}, water: {shallow: 0x7fd0b0, deep: 0x1d5e84},
  fx: [{t: 'birds', c: 0xf4f0ea, c2: 0xff9a7a, n: 12, flocks: 3, size: 1.9, y: 22, when: 'day'}, {t: 'mist', c: 0xeef6ea, n: 14, w: 70, l: 110, y: 4, sp: 3, op: .15, lowOnly: 5}, fireflies(0xb0ffd0, 0xfff0a0, {wet: true})]},
stormglass_straits: { // black basalt and green storm glass: lightning has melted the sand into spikes
  veg: {0: [{k: 'windpine', w: 1, face: true, c: [0x2f5f52, 0x3a7060]}, {k: 'spruce', w: 1, c: [0x2a5248, 0x336054]}], 4: [{k: 'fulgurite', w: 1, s: 1.2}, {k: 'basalt', w: 1, c: [0x3c434c]}]},
  add: [{t: 'fulgurite', n: 200, h: [.4, 14], sl: .3, sc: [1, 2]}, {t: 'basalt', n: 170, h: [.2, 30], sl: .5, c: [0x343b44, 0x474f59], sc: [.8, 1.5]}],
  pal: {grass1: 0x74a090, grass2: 0x588578, rock: 0x3e454f, rock2: 0x535c66, sand: 0x8c9492}, water: {shallow: 0x4a9c98, deep: 0x10283c},
  ground: {k: 'rain', a: 0x9ae8d8, b: 0x2c4448, p: [1, 1, 0, 0]}, sky: {sunInt: 1.9, hemiInt: 2.2},
  fx: [{t: 'spray', n: 130, h: 8}, {t: 'mist', c: 0x8aa8ac, n: 22, w: 70, l: 140, y: 8, sp: 18, op: .2}, {t: 'motes', glow: true, c: 0x8affe8, c2: 0xb8fff4, n: 60, size: .6, y: .5, dy: 4}]},
lantern_shoals: { // dusk lagoon: lanterns on poles in the shallows, palms, drifting lights
  veg: {1: [{k: 'flowerbush', w: 1, c: [0xff8a5a, 0xffc86a]}, {k: 'bush', w: 1}]},
  add: [{t: 'lanternpost', n: 700, w: 'under', d: [.2, 3], c: [0xffb84a, 0xff8a4a, 0xffd87a], sc: [1.1, 1.7]}, {t: 'lanternpost', n: 160, h: [.3, 4], c: [0xffb84a, 0xffd87a], sc: [.8, 1.1]}],
  ground: {k: 'beach', a: 0xd89a68, b: 0xfff4e0, c: 0xff9a5a, p: [1, 0, 0, 0]}, sky: {sunCol: 0xffb87c},
  fx: [{t: 'motes', glow: true, c: 0xffc86a, c2: 0xff9a5a, n: 140, size: .7, y: 1, dy: 6, wet: true}, {t: 'birds', c: 0x3a2e48, c2: 0x2a2238, n: 9, flocks: 2, size: 1.6, y: 28}, {t: 'mist', c: 0xffd0b0, n: 14, w: 80, l: 120, y: 4, sp: 2, op: .16, lowOnly: 5}]},
leviathan_deep: { // open ocean: bones of sea giants on the beaches, something breathing out there
  veg: {0: [{k: 'broadleaf', w: 1, c: [0x3f9a4a, 0x4aa850]}, {k: 'pandanus', w: 1, c: [0x5ab04a]}], 2: [{k: 'broadleafplant', w: 1, s: .8}, {k: 'bush', w: 1}]}, mark: {1: 'lm_ribs'},
  add: [{t: 'lm_ribs', n: 7, h: [.3, 4], sl: .12, sc: [.7, 1.1]}, grassy([0xa0cc70, 0x86bc5c], 700)],
  ground: {k: 'beach', a: 0xc8b484, b: 0xffffff, c: 0x7ad0ff, p: [.8, 0, 0, 0]},
  fx: [{t: 'spray', deep: true, n: 40, h: 15, per: 22}, gulls({flocks: 3, n: 11}), {t: 'spray', n: 80, h: 5}]},
shiverwake: { // blue ice: arches and spikes of clear ice, drifting snow
  veg: {0: [{k: 'frostfir', w: 2}, {k: 'icespikes', w: 1, c: [0xa8dcff, 0xc8ecff], s: 1.1}], 1: [{k: 'icearch', w: 2, c: [0xa8dcf8, 0xc8ecff]}, {k: 'berg', w: 1, c: [0xb0e0fa, 0xd8f2ff]}], 2: [{k: 'icespikes', w: 2, c: [0x9cd4fa, 0xbce6ff]}, {k: 'boulder', w: 1}]},
  add: [{t: 'icespikes', n: 160, h: [.5, 30], sl: .3, c: [0x9cd4fa, 0xc8ecff], sc: [.6, 1.2]}, {t: 'floe', n: 160, w: 'on', d: [2, 99], c: [0xd0ecfa, 0xb4dcf2], sc: [.6, 1.8]}],
  pal: {snow: 0xe2f0fc, rock: 0x4f8cb8, rock2: 0x7ab4d8, grass1: 0xdcecf8, grass2: 0xc4dcf0},
  ground: {k: 'frost', a: 0xffffff, b: 0x6cbcec, c: 0x98c4ec, p: [.3, 1.08, 1, 0]}, sky: {sunCol: 0xffe8d8, hemiSky: 0xd4e8ff, hemiGround: 0x7496bc}, wsize: .75,
  fx: [blowing(0xffffff), {t: 'mist', c: 0xd8ecff, n: 16, w: 80, l: 110, y: 6, sp: 5, op: .2}, gulls({flocks: 2})]},
ember_isles: { // young volcanoes: black sand, fresh green between charred trunks, smoke and glowing cracks
  veg: {0: 'charred', 1: [{k: 'smoker', w: 1}, {k: 'basalt', w: 1}], 2: [{k: 'fern', w: 2, c: [0x6cc040, 0x8ad048], s: .8}, {k: 'bush', w: 1, c: [0x5aa83c]}]},
  add: [{t: 'palm', n: 150, h: [.6, 8], sl: .25, c: [0x6cc040, 0x58ac3c], sc: [.8, 1.2]}, {t: 'fern', n: 380, h: [1, 14], c: [0x6cc040, 0x54a83a], sc: [.7, 1.2]}],
  ground: {k: 'ash', a: 0x837872, b: 0x2a2628, c: 0xff7a24, p: [.8, 1, 0, 0]},
  fx: [{t: 'smoke', c: 0x6a5c58, h: 26, size: 2.2, op: .45}, {t: 'motes', glow: true, c: 0xff7a2a, c2: 0xffc04a, n: 90, size: .5, y: 1, dy: 8}, {t: 'spray', n: 70, h: 5}, {t: 'mist', c: 0xa08078, n: 12, w: 80, l: 110, y: 9, sp: 3, op: .16}]},
// ---------- metal worlds ----------
rivet_canyons: { // copper pipework and giant bolts between the blocks
  mark: {0: {k: 'rivethead', s: 2.6, c: [0xc08a4a]}},
  veg: works([{k: 'mast', w: 1, c: [0xfff0d0]}, {k: 'pylon', w: 1}], [{k: 'rivethead', w: 2, c: [0xc08a4a, 0xa87848], s: 1.2}, {k: 'tank', w: 1, c: [0xc08a4a]}], [{k: 'pipes', w: 2, c: [0xc8844a, 0xb87440]}, {k: 'girders', w: 1, c: [0xa86a40]}]),
  add: [{t: 'rivethead', n: 130, sl: .06, c: [0xc08a4a, 0xa87848, 0x8a949c], sc: [.9, 1.7]}, {t: 'pipes', n: 120, sl: .06, c: [0xc8844a, 0xb87440], sc: [.9, 1.5]}],
  ground: {k: 'steel', a: 0xffe0a0, b: 0xa8683a, c: 0x5c6a70, p: [.45, 1, 72, 0]}, fx: [{t: 'smoke', c: 0xffffff, h: 12}, {t: 'devils', c: 0xd8b890, n: 1}]},
slagbreak_isles: { // green coolant works: cooling stacks, dripping pipes, drizzle and steam
  mark: {0: {k: 'stack', s: 1.7, c: [0x8ac0ac]}},
  veg: works([{k: 'stack', w: 1, c: [0x8ab0a4, 0x7a9a94]}, {k: 'mast', w: 1, c: [0xa0ffd8]}], [{k: 'tank', w: 2, c: [0x5ac8a0, 0x8ab8ac]}, {k: 'hatch', w: 1, c: [0x7affc8]}], [{k: 'pipes', w: 2, c: [0x5aa890, 0x7a9a94]}, {k: 'scrap', w: 1}]),
  add: [{t: 'pipes', n: 100, sl: .06, c: [0x5aa890, 0x7a9a94], sc: [.9, 1.4]}, {t: 'stack', n: 26, sl: .05, c: [0x8ab0a4], sc: [.9, 1.3]}],
  ground: {k: 'steel', a: 0x7affc0, b: 0x3e7a68, c: 0x46585a, p: [1, 1, 48, .8]}, weather: 'rain', fx: [{t: 'smoke', c: 0xe4fff4, h: 20, size: 2.1, op: .5}, {t: 'mist', c: 0xc8f0dc, n: 22, w: 80, l: 110, y: 6, sp: 4, op: .2}]},
anchor_fields: { // naval decks: great anchors, cranes, bollards with chains
  veg: works([{k: 'crane', w: 1, c: [0xf0a030, 0xe08a28]}, {k: 'mast', w: 1, c: [0xf4faff]}], [{k: 'greatanchor', w: 1, c: [0x4a5a6a, 0x5a6a7a]}, {k: 'tank', w: 1}], [{k: 'bollard', w: 2, c: [0x5a6a7a, 0xe0a030]}, {k: 'container', w: 1, c: [0xe08a30, 0x4a80b0]}]),
  add: [{t: 'bollard', n: 60, sl: .05, c: [0x5a6a7a, 0xe0a030], sc: [.9, 1.3]}, {t: 'greatanchor', n: 14, sl: .05, c: [0x4a5a6a], sc: [1, 1.4]}],
  ground: {k: 'steel', a: 0xffc050, b: 0x5a7080, c: 0x9a6a4a, p: [.7, .7, 60, 0]}, fx: [gulls({flocks: 4}), {t: 'spray', n: 150, h: 7}]},
ironraft_sea: { // rafts of rust red: stacked containers, floodlights, fog
  veg: works([{k: 'mast', w: 2, c: [0xffe8c0]}, {k: 'crane', w: 1, c: [0xd8543a]}], [{k: 'container', w: 2, c: [0xd8543a, 0x4a7a8a, 0xd8a040]}, {k: 'stack', w: 1, c: [0x9a8a84]}], [{k: 'container', w: 1, c: [0xd8543a, 0x5a8a7a], s: .8}, {k: 'bollard', w: 1, c: [0xc85a3a]}, {k: 'scrap', w: 1}]),
  add: [{t: 'container', n: 60, sl: .05, c: [0xd8543a, 0x4a7a8a, 0xd8a040, 0x7a8a5a], sc: [.9, 1.2]}],
  ground: {k: 'steel', a: 0xff7a4a, b: 0x94503a, c: 0x54605e, p: [.7, 1.1, 60, .8]}, fx: [{t: 'mist', c: 0xdce6e8, n: 30, w: 80, l: 140, y: 7, sp: 5, op: .26}, gulls({flocks: 2}), {t: 'spray', n: 150, h: 7}, {t: 'smoke', c: 0x8a8684, h: 20}]},
drowned_foundry: { // sunken steelworks: chimneys, ladles of molten metal, old gears in an orange haze
  veg: works([{k: 'stack', w: 2, c: [0x9a7a68, 0x8a6a5a]}, {k: 'crane', w: 1, c: [0xb87a40]}], [{k: 'ladle', w: 1, c: [0x8a6a54, 0x7a6458]}], [{k: 'gear', w: 1, c: [0xa87a50, 0x8a6a4a]}, {k: 'girders', w: 1, c: [0x9a6a4a]}, {k: 'pipes', w: 1, c: [0x9a7050]}]),
  add: [{t: 'stack', n: 14, sl: .05, c: [0x9a7a68], sc: [1, 1.4]}, {t: 'gear', n: 36, sl: .05, c: [0xa87a50, 0x8a6a4a], sc: [.9, 1.5]}],
  ground: {k: 'steel', a: 0xff8a30, b: 0x8a4e30, c: 0x3e3834, p: [1, 1.2, 54, .9]}, fx: [{t: 'smoke', c: 0x7a6a62, h: 28, size: 2.4, op: .5}, {t: 'motes', glow: true, c: 0xff8a2a, c2: 0xffc86a, n: 90, size: .5, y: 1, dy: 9}, {t: 'mist', c: 0xf0c098, n: 16, w: 80, l: 120, y: 8, sp: 3, op: .18}]},
seven_anvils: { // forge islands: ladles, cranes and rivet heads in warm copper on blue steel, gulls and light haze
  veg: works([{k: 'crane', w: 1, c: [0xc87848, 0xa86a50]}, {k: 'stack', w: 1, c: [0x7a8094]}], [{k: 'ladle', w: 2, c: [0x8a6450, 0x6a7084]}, {k: 'tank', w: 1, c: [0xc87848]}], [{k: 'rivethead', w: 2, c: [0x8a90a4, 0xc08458]}, {k: 'bollard', w: 1, c: [0x5a6278, 0xc87848]}]),
  add: [{t: 'bollard', n: 70, sl: .05, c: [0x5a6278, 0xc87848], sc: [.9, 1.3]}, {t: 'rivethead', n: 70, sl: .05, c: [0x8a90a4, 0xc08458], sc: [.9, 1.4]}],
  ground: {k: 'steel', a: 0xffb070, b: 0x5e6684, c: 0x94644c, p: [0, .9, 60, 0]}, fx: [gulls({flocks: 4}), {t: 'mist', c: 0xe8e4ec, n: 14, w: 80, l: 130, y: 6, sp: 2, op: .16}, {t: 'smoke', c: 0xd8d4da, h: 18}]},
hammerfall: { // old battlefield: unexploded shells, twisted girders, soot
  veg: works([{k: 'girders', w: 2, c: [0x8a6a58, 0x6e6058], s: 1.2}, {k: 'pylon', w: 1}], [{k: 'dudshell', w: 1, c: [0xa8a070, 0x8a8a80], s: 1.25}], [{k: 'scrap', w: 1}, {k: 'girders', w: 1, c: [0x7a6a60]}, {k: 'dudshell', w: 1, c: [0xa8a070]}]),
  add: [{t: 'dudshell', n: 80, sl: .3, c: [0xa8a070, 0x8a8a80, 0xb08a5a], sc: [.8, 1.7]}, {t: 'girders', n: 90, sl: .3, c: [0x8a6a58, 0x6e6058], sc: [.8, 1.4]}],
  shade: {soft: 1}, ground: {k: 'steel', a: 0xff8a4a, b: 0x3c3632, c: 0x8a5a3e, p: [0, 1.3, 90, 0]}, fx: [{t: 'devils', c: 0xb8a088, n: 2}, windy(0xd8c0a4, {op: .28}), {t: 'birds', c: 0x2a2624, c2: 0x1a1816, n: 6, flocks: 2, size: 1.7, y: 34, when: 'day'}]},
stairworks: { // ceremonial steel mountain: rows of white light pillars
  mark: {0: {k: 'lightpillar', s: 1.7, c: [0xfff0b8]}},
  veg: works([{k: 'lightpillar', w: 1, c: [0xfff0b8, 0xffe08a]}], [{k: 'hatch', w: 1, c: [0xe8d088]}, {k: 'tank', w: 1, c: [0xe8d088]}], [{k: 'lightpillar', w: 1, c: [0xfff0b8], s: .7}, {k: 'rivethead', w: 1, c: [0xd8b860]}]),
  add: [{t: 'lightpillar', n: 120, sl: .06, c: [0xfff0b8, 0xffe08a], sc: [.9, 1.3]}],
  ground: {k: 'steel', a: 0xffe08a, b: 0xb8c0cc, c: 0xc8a860, p: [.9, .7, 62, .2]}, fx: [{t: 'birds', c: 0xffffff, c2: 0xe8d8a0, n: 9, flocks: 2, size: 1.6, y: 34, when: 'day'}, {t: 'mist', c: 0xffffff, n: 12, w: 80, l: 110, y: 9, sp: 5, op: .14}]},
halo_deck: { // hull of a station: six-sided plates, antenna fields, solar wings, blue light rings
  veg: works([{k: 'antennas', w: 1, c: [0xd8e0ea]}], [{k: 'hatch', w: 1, c: [0x7ac8ff, 0xc8e4ff]}], [{k: 'solarwing', w: 1, c: [0xe4eaf2]}, {k: 'antennas', w: 1, c: [0xd8e0ea], s: .8}]),
  add: [{t: 'solarwing', n: 110, sl: .06, c: [0xe4eaf2], sc: [1, 1.5]}, {t: 'antennas', n: 70, sl: .06, c: [0xd8e0ea, 0xff9a7a], sc: [.8, 1.3]}],
  ground: {k: 'hull', a: 0x5ab8ff, b: 0x8a98b4, p: [1, 1, 18, 0]}, fx: [{t: 'motes', glow: true, c: 0x9ad8ff, c2: 0xffffff, n: 60, size: .4, y: 1, dy: 8}]},
copper_dunes: { // copper turning green: verdigris in the hollows, half-buried coils and arcs, singing dust
  mark: {0: {k: 'coil', s: 2.2, c: [0x5ab498]}},
  veg: works([{k: 'coil', w: 1, c: [0x5ab498, 0xc07a50]}, {k: 'pylon', w: 1, c: [0x5a9a88]}], [{k: 'coil', w: 1, c: [0x5ab498], s: 1.2}, {k: 'tank', w: 1, c: [0x5ab498, 0xc88a5a]}], [{k: 'gear', w: 1, c: [0x5ab498, 0xb87850]}, {k: 'scrap', w: 1, c: [0xb87850]}]),
  add: [{t: 'gear', n: 70, sl: .2, c: [0x5ab498, 0xb87850], sc: [.9, 1.7]}],
  ground: {k: 'dune', a: 0xeab088, b: 0x7f8a68, c: 0x5ab498, p: [9, 1.1, 1, 0]}, fx: [blowing(0xf4d0a0, {op: .42}), {t: 'devils', c: 0xe0b080, n: 3, h: 30}, {t: 'smoke', spark: true, c: 0x9affe0}]},
gearheart: { // stopped clockwork: brass gears everywhere, coils that spark
  mark: {0: {k: 'gear', s: 2.8, c: [0xd8a848]}},
  veg: works([{k: 'coil', w: 2, c: [0xd8a848, 0xb88a40]}, {k: 'mast', w: 1, c: [0xffd890]}], [{k: 'gear', w: 2, c: [0xd8a848, 0xa8884a], s: 1.5}, {k: 'tank', w: 1, c: [0xc09a50]}], [{k: 'gear', w: 2, c: [0xc09a50, 0x8a7a58]}, {k: 'pipes', w: 1, c: [0xc88a48]}]),
  add: [{t: 'gear', n: 130, sl: .06, c: [0xd8a848, 0xa8884a, 0x8a8478], sc: [1, 2.1]}, {t: 'coil', n: 40, sl: .06, c: [0xd8a848], sc: [.9, 1.3]}],
  ground: {k: 'steel', a: 0xffc860, b: 0x8a6a3a, c: 0x4a443c, p: [1, 1, 45, 1]}, fx: [{t: 'smoke', spark: true, c: 0xffd890}, {t: 'mist', c: 0xd8b088, n: 14, w: 80, l: 110, y: 9, sp: 2, op: .16}]}
};

// Lay the look over a definition. The match part (n, places, sizes, yields of the features) stays exactly as it was; more ground cover comes last,
// so it takes no random numbers from the plants that count.
export function dress(d) {
  const L = LOOKS[d.id]; if (!L) return d; const o = {...d, look: L, fx: L.fx ?? []};
  for (const k of ['sky', 'pal', 'water']) if (L[k]) o[k] = {...d[k], ...L[k]}; o.shade = {...d.shade, ...L.shade, ground: L.ground}; if (L.weather) o.weather = L.weather;
  o.veg = [...d.veg.map((v, i) => L.veg?.[i] ? {...v, look: typeof L.veg[i] === 'string' ? [{k: L.veg[i], w: 1}] : L.veg[i]} : v), ...(L.add || []).map(v => ({...v, decor: true}))];
  if (L.mark) o.marks = d.marks.map((m, i) => L.mark[i] ? {...m, look: [typeof L.mark[i] === 'string' ? {k: L.mark[i], w: 1} : L.mark[i]]} : m);
  return o;
}

const cell = (x, z) => { let t = Math.imul(Math.round(x * 97) | 0, 374761393) ^ Math.imul(Math.round(z * 89) | 0, 668265263); t = Math.imul(t ^ t >>> 13, 1274126177); return rng(t ^ t >>> 16); };
// Instanced plants for one entry of the veg list, shared out over the kits of its look. Same result shape as tiledKit, plus emitters for smoke.
export function lookKit(vs, pts, tile, opts, {half, wind, Color}) {
  const out = {groups: [], refs: new Array(pts.length), emit: []}, L = vs.look || [{k: vs.t, w: 1}], lists = L.map(() => []);
  pts.forEach((p, i) => {
    let j = 0; if (vs.look) {
      const r = cell(p.x, p.z), ok = L.map(l => !l.f || l.f(p.x / half, p.z / half) ? l.w ?? 1 : 0); let q = r() * ok.reduce((a, b) => a + b, 0); while (j < L.length - 1 && (q -= ok[j]) >= 0) j++; while (j > 0 && !ok[j]) j--; const l = L[j];
      if (l.c) { const n = r(), m = .9 + r() * .2; p.c = new Color(l.c[Math.floor(n * l.c.length)]).multiplyScalar(m); } if (l.s) p.vs = l.s; if (l.face) p.ry = (wind?.dir ?? 0) - Math.PI / 2 + (r() - .5) * .6;
    }
    lists[j].push(i);
  });
  lists.forEach((ids, j) => { if (!ids.length) return; const k = L[j].k, tk = tiledKit(k, ids.map(i => pts[i]), tile, opts), e = kitEmit(k); out.groups.push(tk.group); ids.forEach((i, n) => { out.refs[i] = tk.refs[n]; if (e) { const p = pts[i], s = p.s * (p.vs ?? 1), c = Math.cos(p.ry), q = Math.sin(p.ry); out.emit.push({x: p.x + (e[0] * c + e[2] * q) * s, y: p.y + e[1] * s, z: p.z + (e[2] * c - e[0] * q) * s, k: i}); } }); });
  return out;
}
