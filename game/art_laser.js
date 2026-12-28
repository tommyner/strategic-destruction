// Laser units of both factions. One shared sign: a large glowing emitter. Argan: a crystal rod inside wide focus rings. Cavex: a burning core between two long prongs.
import {Kit, sub, mir, mzl, G, loft, prism, side, bx, slab, bar, turn, turnZ, tubeX, tubeZ, ringZ, dome, sym} from './art_kit.js';
import {aWheels} from './land_a.js';
import {A as LA, V as LV} from './art_land.js';
const A = {}, V = {};
// the emitters, along +z from the origin; l = length, r = radius
const lensA = (k, l, r, n = 3) => { k.d(turnZ([[0, -l * .12], [r * .8, -l * .12], [r * .95, l * .1], [r * .55, l * .24], [0, l * .24]], 12)); k.g(tubeZ(r * .3, l * .8, 10), 0, 0, l * .1); for (let i = 0; i < n; i++) k.l(ringZ(r * (1 - i * .1), r * .17, 18), 0, 0, l * (.4 + i * .5 / n)); mir(s => k.d(bx(r * .2, r * .3, l * .72, .03), s * r * .92, 0, l * .46)); };
const forkV = (k, l, r) => { k.d(bx(r * 1.7, r * 1.3, l * .34, .08), 0, 0, l * .06); mir(s => k.m(side([[l * .1, -r * .5], [l * .85, -r * .28], [l, 0], [l * .8, r * .34], [l * .1, r * .6]], r * .34, .05), s * r * .78)); k.g(turnZ([[0, 0], [r * .5, l * .1], [r * .36, l * .5], [0, l * .82]], 10), 0, 0, l * .16); k.l(bx(r * 2.1, r * .3, l * .1, .04), 0, r * .55, l * .24); };
const done = (g, size, tur, bar, muz, anim) => { g.userData = {refLen: size, muzzle: muz, muzzles: [muz], ...(tur ? {turret: tur, barrel: bar} : {}), ...(anim ? {anim} : {})}; return g; };
const tracks = (k, x, l, h, w, top) => mir(s => { k.k(side([[-l * .5, h * .35], [-l * .38, 0], [l * .38, 0], [l * .5, h * .4], [l * .44, h], [-l * .46, h]], w, .1), s * x); k[top](slab(w * 1.12, l * .9, h * .22, .3), s * x, h * .92, 0); });

// ---------- tier 1: buggy ----------
A.laser_buggy = () => {
  const g = G(); aWheels(g, [-1.9, 1.9], 1.35, .78, .6); const k = new Kit(g, 'a');
  k.m(side([[-2.9, .8], [2.9, .8], [3.1, 1.15], [1.4, 1.75], [-2.8, 1.75], [-3.1, 1.3]], 2.0, .15)); k.gs(bx(1.5, .5, .1, .03), 0, 1.55, 2.05, -1.05); k.l(slab(1.7, 1.5, .4, .3), 0, 1.7, -2.0); k.end();
  const t = sub(g, 'a', 0, 1.8, -.3, q => { q.d(turn([[0, 0], [.8, 0], [.7, .3], [0, .3]], 12)); q.m(bx(1.1, .8, 1.2, .15), 0, .65, -.2); }), b = sub(t, 'a', 0, .75, .4, q => lensA(q, 2.6, .72, 2)); return done(g, 6.5, t, b, mzl(b, 0, 0, 2.6, 'laser'));
};
V.laser_buggy = () => {
  const g = G(), k = new Kit(g, 'v'); k.m(loft([{z: -2.7, w: 1.5, h: .8, y: 1.15, n: 3}, {z: -.6, w: 1.9, h: 1.0, y: 1.15, n: 3}, {z: 1.6, w: 1.1, h: .7, y: 1.0, n: 3}, {z: 3.3, w: .15, h: .2, y: .85}], 16));
  mir(s => { k.k(tubeX(.8, .55, 16), s * 1.45, .8, -1.7); k.k(tubeX(.6, .4, 16), s * 1.15, .6, 1.7); k.l(tubeX(.32, .62, 10), s * 1.45, .8, -1.7); k.l(tubeX(.22, .46, 10), s * 1.15, .6, 1.7); k.d(bar([s * .5, 1.05, -1.5], [s * 1.3, .8, -1.7], .34)); k.d(bar([s * .3, .95, 1.4], [s * 1.05, .6, 1.7], .26)); }); k.end();
  const t = sub(g, 'v', 0, 1.65, -.6, q => { q.d(turn([[0, 0], [.7, 0], [.55, .35], [0, .35]], 12)); }), b = sub(t, 'v', 0, .65, .1, q => forkV(q, 2.9, .62)); return done(g, 6.5, t, b, mzl(b, 0, 0, 2.9, 'laser'));
};
// ---------- tier 2: robot. The walker of the marksman carries a new gun and a power pack ----------
const bot = (f, src, y, z, gun, pack, l) => () => {
  const g = src(), u = g.userData, t = u.turret, b = u.barrel; for (const c of [...b.children]) b.remove(c); sub(b, f, 0, y, z, gun); sub(t, f, 0, 0, 0, pack);
  const m = mzl(b, 0, y, z + l, 'laser'); g.userData = {...u, refLen: 6.5, muzzle: m, muzzles: [m]}; return g;
};
A.laser_bot = bot('a', LA.sniper_bot, 0, .2, k => { k.m(bx(.7, .7, 1.5, .1), 0, 0, -.5); lensA(k, 3.9, .62, 3); }, k => { k.m(bx(1.5, 1.5, .9, .15), 0, 1.0, -1.05); mir(s => k.g(bx(.3, 1.1, .1, .02), s * .4, 1.0, -1.52)); }, 3.9);
V.laser_bot = bot('v', LV.sniper_bot, 0, .1, k => { k.m(bx(.7, .6, 1.8, .12), 0, 0, -.7); forkV(k, 4.6, .6); }, k => mir(s => k.g(side([[-1.5, .5], [-.4, .4], [-.4, .75], [-1.6, .85]], .12, .02), s * .5)), 4.6);
// ---------- tier 3: beam tank ----------
A.beam_tank = () => {
  const g = G(), k = new Kit(g, 'a'); tracks(k, 3.5, 14.4, 2.2, 1.9, 'm'); k.m(side([[-6.6, 1.0], [6.4, 1.0], [7.1, 1.8], [4.4, 3.0], [-6.2, 3.0], [-6.9, 2.2]], 5.2, .2)); k.l(side([[4.6, 2.95], [6.9, 1.95], [6.9, 2.2], [4.6, 3.25]], 4.2, .06));
  mir(s => k.d(tubeZ(.6, 1.5, 12), s * 1.5, 2.65, -6.7)); k.end();
  const t = sub(g, 'a', 0, 3.0, -1.2, q => { q.d(turn([[0, 0], [2.6, 0], [2.5, .4], [0, .4]], 16)); q.m(prism(sym([[2.5, 0], [2.7, 1.0], [1.7, 2.1], [0, 2.1]]), 4.6, .2), 0, .35, -.6); q.l(slab(2.4, 2.4, .35, .5), 0, 2.4, -1.2); }), b = sub(t, 'a', 0, 1.5, 1.5, q => lensA(q, 7.2, 1.35, 4)); return done(g, 15, t, b, mzl(b, 0, 0, 7.2, 'laser'));
};
V.beam_tank = () => {
  const g = G(), k = new Kit(g, 'v'); mir(s => { for (const z of [-4.3, 3.9]) { k.k(side([[-3.0, .5], [-2.0, 0], [2.0, 0], [3.0, .6], [1.4, 2.4], [-1.4, 2.4]], 1.7, .1), s * 3.3, 0, z); k.m(side([[-2.6, 1.7], [2.7, 1.6], [1.5, 2.8], [-1.5, 2.8]], 1.95, .1), s * 3.3, 0, z); k.d(bar([s * .9, 2.0, z * .9], [s * 3.0, 1.6, z], 1.1, .8)); } });
  k.m(loft([{z: -7, w: 3, h: 1.6, y: 2.3, n: 3}, {z: -3, w: 5.0, h: 2.3, y: 2.3, n: 3}, {z: 3, w: 4.2, h: 2.0, y: 2.1, n: 3}, {z: 7.2, w: .8, h: .6, y: 1.5, n: 3}], 18)); k.l(side([[-6.8, 3.0], [-3.6, 3.3], [-7.2, 5.4], [-7.8, 5.4]], .3, .05), 1.4); k.l(side([[-6.8, 3.0], [-3.6, 3.3], [-7.2, 5.4], [-7.8, 5.4]], .3, .05), -1.4); k.end();
  const t = sub(g, 'v', 0, 3.3, -.8, q => { q.d(turn([[0, 0], [2.2, 0], [1.8, .6], [0, .6]], 14)); q.m(loft([{z: -2.8, w: 1.4, h: .9, y: 1.4, n: 3}, {z: -.6, w: 3.4, h: 1.7, y: 1.4, n: 3}, {z: 1.6, w: 2.4, h: 1.3, y: 1.4, n: 3}], 16)); }), b = sub(t, 'v', 0, 1.5, 1.2, q => forkV(q, 7.8, 1.3)); return done(g, 15, t, b, mzl(b, 0, 0, 7.8, 'laser'));
};
// ---------- tier 2: boat ----------
A.laser_boat = () => {
  const g = G(), k = new Kit(g, 'a'); k.m(loft([{z: -11.6, w: 5.2, h: 3.2, y: .2, n: 4, tb: .3}, {z: -4, w: 6.4, h: 3.4, y: .2, n: 4, tb: .4}, {z: 5, w: 5.4, h: 3.6, y: .4, n: 3.6, tb: .5}, {z: 11.8, w: .5, h: 3.4, y: 1.0, n: 3, tb: .8}], 24)); k.l(slab(4.8, 14, .25, 1.2), 0, 1.85, -3.4);
  k.m(prism(sym([[1.9, 0], [1.6, 2.4], [0, 2.4]]), 4.2, .2), 0, 2.0, -6.4); k.gs(bx(2.8, .6, .12, .03), 0, 3.6, -4.25); k.d(bx(.3, 3.2, .4, .05), 0, 5.6, -7.2); k.l(bx(2.8, .25, .5, .05), 0, 6.4, -7.2); k.end();
  const t = sub(g, 'a', 0, 2.0, 1.4, q => { q.d(turn([[0, 0], [2.0, 0], [1.9, .4], [0, .4]], 14)); q.m(prism(sym([[1.8, 0], [1.8, 1.0], [1.1, 1.8], [0, 1.8]]), 3.0, .18), 0, .35, -.3); }), b = sub(t, 'a', 0, 1.35, 1.0, q => lensA(q, 5.4, 1.1, 3)); return done(g, 24, t, b, mzl(b, 0, 0, 5.4, 'laser'));
};
V.laser_boat = () => {
  const g = G(), k = new Kit(g, 'v'); mir(s => k.m(loft([{z: -11.4, w: 1.5, h: 2.4, y: 0, n: 3, tb: .4}, {z: 0, w: 1.9, h: 2.8, y: .1, n: 3, tb: .5}, {z: 11.8, w: .2, h: 1.6, y: .6, tb: .6}], 16), s * 3.4)); k.m(loft([{z: -9, w: 6.6, h: .9, y: 1.7, n: 4}, {z: 1, w: 6.8, h: 1.0, y: 1.7, n: 4}, {z: 7, w: 2.0, h: .6, y: 1.6, n: 3}], 18));
  k.d(loft([{z: -8.6, w: 2.2, h: 1.4, y: 2.8, n: 3}, {z: -4.6, w: 2.6, h: 1.9, y: 2.9, n: 3}, {z: -2.6, w: 1.2, h: .6, y: 2.4, n: 3}], 14)); mir(s => k.l(side([[-9.4, 2.0], [-6.6, 2.0], [-9.6, 5.0], [-10.6, 5.0]], .3, .05), s * 2.6)); k.end();
  const t = sub(g, 'v', 0, 2.2, .8, q => { q.d(turn([[0, 0], [1.8, 0], [1.4, .6], [0, .6]], 14)); }), b = sub(t, 'v', 0, 1.35, 0, q => forkV(q, 6.6, 1.15)); return done(g, 24, t, b, mzl(b, 0, 0, 6.6, 'laser'));
};
// ---------- tier 3: hovering gunship, the emitter is the nose ----------
const fans = (g, f, list, r) => { const R = list.map(([x, y, z]) => { sub(g, f, x, y, z, k => { k.m(turn([[r * .86, -r * .28], [r, -r * .2], [r * 1.04, r * .2], [r * .9, r * .28], [r * .86, -r * .28]], 20)); }); return sub(g, f, x, y, z, k => { k.d(bx(r * 1.66, .1, r * .3, .03)); k.d(bx(r * .3, .1, r * 1.66, .03)); k.l(dome(r * .24, r * .3, 10)); }); }); return t => R.forEach((o, i) => { o.rotation.y = t * (i % 2 ? 14 : -14); }); };
A.laser_gunship = () => {
  const g = G(), k = new Kit(g, 'a'); k.m(loft([{z: -7, w: 1.2, h: 1.2, y: .5, n: 3.4}, {z: -3, w: 3.2, h: 2.6, y: .1, n: 3.4}, {z: 2, w: 3.4, h: 2.8, y: 0, n: 3.4}, {z: 4.2, w: 2.2, h: 2.0, y: -.1, n: 3}], 20)); k.gs(bx(1.9, .8, 1.5, .25), 0, 1.35, 2.0); k.l(bx(10.5, .5, 1.6, .15), 0, .5, -.6); mir(s => k.l(side([[-7.2, .6], [-5.4, .6], [-6.6, 3.0], [-7.6, 3.0]], .25, .05), s * .6)); k.end(); sub(g, 'a', 0, -.3, 4.0, q => lensA(q, 3.9, 1.15, 3));
  return done(g, 15, null, null, mzl(g, 0, -.3, 7.9, 'laser'), fans(g, 'a', [[-5.2, .6, -.6], [5.2, .6, -.6]], 2.4));
};
V.laser_gunship = () => {
  const g = G(), k = new Kit(g, 'v'); k.m(loft([{z: -7.6, w: .5, h: .6, y: .7, n: 3}, {z: -2, w: 2.2, h: 2.0, y: .2, n: 3}, {z: 2, w: 2.6, h: 2.0, y: 0, n: 3}, {z: 3.8, w: 1.4, h: 1.2, y: -.1, n: 3}], 18)); k.gs(bx(1.2, .6, 1.8, .22), 0, 1.0, 1.2);
  mir(s => { k.m(prism([[s * .8, .1], [s * 5.4, 1.3], [s * 5.4, 1.6], [s * .8, .9]], 1.3, .08), 0, 0, -2.4); k.m(prism([[s * .8, .1], [s * 3.6, .5], [s * 3.6, .8], [s * .8, .7]], 1.0, .08), 0, 0, 1.6); }); k.end(); sub(g, 'v', 0, -.2, 3.2, q => forkV(q, 5.0, 1.05));
  return done(g, 15, null, null, mzl(g, 0, -.2, 8.2, 'laser'), fans(g, 'v', [[-5.4, 1.5, -2.4], [5.4, 1.5, -2.4], [-3.7, .7, 1.8], [3.7, .7, 1.8]], 1.6));
};

const E = (id, cat, tier, label, a, v) => ({id, cat, tier, label, a: {...a, build: A[id]}, v: {...v, build: V[id]}});
export const CATALOG = [
  E('laser_buggy', 'Vehicles', 1, 'Laser buggy', {name: 'Glint buggy', role: 'Quick four-wheeler with a two-ring lens gun. Precise, best against single targets.', stats: [1, 4, 3, 4]}, {name: 'Ember trike', role: 'Low racer with a small beam fork. Precise, best against single targets.', stats: [1, 5, 3, 5]}),
  E('laser_bot', 'Robots', 2, 'Laser robot', {name: 'Prism walker', role: 'Lean walker with a long ring lens and a power pack on its back.', stats: [2, 2, 5, 2]}, {name: 'Tine strider', role: 'Tall horn-backed walker that carries a long beam fork.', stats: [1, 3, 5, 3]}),
  E('beam_tank', 'Vehicles', 3, 'Beam tank', {name: 'Meridian beam tank', role: 'Heavy hull around one huge four-ring lens. Burns through big targets, slow against groups.', stats: [5, 1, 4, 1]}, {name: 'Pyre beam tank', role: 'Four track pods and one giant beam fork. Burns through big targets, slow against groups.', stats: [4, 2, 4, 2]}),
  E('laser_boat', 'Ships', 2, 'Laser boat', {name: 'Beacon laser boat', role: 'Steady hull with one ring-lens turret. Also hits aircraft.', stats: [3, 3, 4, 2]}, {name: 'Flare laser catamaran', role: 'Twin-hulled runner with a beam fork. Also hits aircraft.', stats: [2, 4, 4, 4]}),
  E('laser_gunship', 'Aircraft', 3, 'Laser gunship', {name: 'Zenith laser gunship', role: 'Two great fans and a lens for a nose. Hovers and burns one target at a time.', stats: [4, 2, 3, 3]}, {name: 'Scorch laser gunship', role: 'Four-fan wasp with a beam fork for a nose. Hovers and burns one target at a time.', stats: [3, 4, 3, 4]})
];
