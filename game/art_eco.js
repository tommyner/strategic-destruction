// Economy buildings of both factions, second generation (ART, round 5): the working part is always in plain sight.
import {Kit, sub, mir, spin, sym, G, sph, loft, prism, side, plan, cham, bx, slab, turn, turnZ, tubeX, tubeY, tubeZ, ring, ringZ, bar, rod, hose, horn, dome, bolts, ladder, pulseMat, TAU, HP} from './art_kit.js';
import {P, toonSoft} from './lib.js';
import {pingRing} from './defense_a.js';

function steam(par, x, y, z, n = 4, spread = .4) { const mat = toonSoft(0xf4f7fa), puffs = Array.from({length: n}, (_, i) => { const m = P(par, sph(1, 10, 7), mat, x, y, z); m.castShadow = false; m.visible = false; return {m, ph: i / n}; });
  return t => { for (const p of puffs) { const k = (t * .35 + p.ph) % 1; p.m.position.set(x + Math.sin(p.ph * 9 + t * .3) * spread * k * 2, y + k * 5.5, z + Math.cos(p.ph * 7) * spread * k); p.m.scale.setScalar(.3 + k * .7); p.m.visible = k < .92; } }; }
const padA = (k, w, h, c = 1.6) => { k.c2(slab(w, w, h * .55, c, .08)); k.l(slab(w * .94, w * .94, h * .6, c * .94, .08), 0, h * .4); k.m(slab(w * .97, w * .97, h * .22, c * .97, .04), 0, h * .4); return h; };
const ingot = (w = .9, l = 1.5, h = .4) => prism([[-w / 2, 0], [w / 2, 0], [w * .34, h], [-w * .34, h]], l, .04);
const padV = (k, r, h, n = 6) => { k.d(turn([[0, 0], [r, 0], [r * .96, h], [0, h]], n)); k.l(ring(r * .975, .08, n), 0, h * .6); k.g(ring(r * .72, .06, n), 0, h + .02); return h; };

const A = {}, V = {};
// Deepcore: a toothed ring cutter hangs in an open portal frame and bites into the pit, ore climbs a belt into a hopper. 8x8
A.adv_metal_extractor = () => {
  const g = G(), k = new Kit(g, 'a'); padA(k, 7.9, .6); k.rock(turn([[0, .62], [2.35, .62], [2.35, .7], [0, .7]], 16), 0, 0, .3); k.d(turn([[2.2, .6], [2.75, .6], [2.75, .95], [2.4, 1.1], [2.2, .9], [2.2, .6]], 16), 0, 0, .3);
  mir(s => { k.m(prism([[s * 3.4, .5], [s * 2.5, .5], [s * 1.35, 5.2], [s * 1.35, 6.0], [s * 1.9, 6.0]], 1.2, .12), 0, 0, .3); k.l(bx(.3, 1.7, .14, .04), s * 2.62, 2.6, .95, 0, 0, s * .24); k.me(rod([s * 2.6, 1.0, 1.7], [s * 1.5, 4.7, .9], .12)); k.hz(bx(1.3, .34, 1.5, .06), s * 2.92, .72, .3); }); k.m(bx(3.9, .9, 1.9, .2), 0, 5.8, .3); k.l(bx(2.2, .55, 1.4, .14), 0, 6.45, .3); k.g(bx(1.6, .14, .06, .01), 0, 5.8, 1.28); k.rg(sph(.13, 8, 6), 0, 6.85, .3);
  k.d(side([[-3.6, .6], [-1.6, .6], [-2.2, 3.0], [-3.7, 3.0]], 1.7, .12), 0, 0); k.l(side([[-3.75, 2.9], [-1.9, 2.9], [-1.9, 3.3], [-3.75, 3.3]], 1.9, .06)); k.br(bx(1.3, .25, 1.1, .08), 0, 3.3, -2.85); k.k(bar([1.5, 1.0, .9], [.95, 3.7, -2.4], .55, .16)); k.end();
  const cut = sub(g, 'a', 0, 2.2, .3, k => { k.me(tubeY(.42, 4, 14), 0, 1.8); k.l(turn([[0, .4], [1.0, .4], [1.35, .1], [1.35, -.25], [0, -.25]], 14)); k.d(ring(1.75, .28, 20), 0, -.5); spin(6, (a, s, c) => { k.m(bar([s * .9, -.1, c * .9], [s * 1.75, -.5, c * 1.75], .3)); }); spin(12, (a, s, c) => k.me(turn([[0, 0], [.22, .5], [0, .6]], 5), s * 1.78, -1.2, c * 1.78, 0, a)); k.g(ring(1.05, .07, 20), 0, .42); });
  g.userData = {footprint: [8, 8], anim: t => { cut.rotation.y = t * 1.3; cut.position.y = 2.2 + Math.sin(t * .9) * .35; }}; return g;
};
// Forge: a four-post press hammers a glowing billet, furnace and flue behind, finished ingots roll out in front. 8x8
A.metal_maker = () => {
  const g = G(), k = new Kit(g, 'a'); padA(k, 7.9, .5);
  k.d(bx(4.6, 2.6, 2.4, .2), 0, 1.75, -2.2); k.m(prism([[-2.5, 3.0], [2.5, 3.0], [1.6, 3.9], [-1.6, 3.9]], 2.7, .1), 0, 0, -2.2); k.lava(bx(1.7, .9, .1, .02), 0, 1.45, -.98); k.l(prism([[-1.25, .9], [1.25, .9], [1.25, 2.3], [-1.25, 2.3]], .2, .05), 0, 0, -1.08); k.l(turn([[0, 0], [.62, 0], [.5, 2.9], [.62, 3.0], [.62, 3.3], [0, 3.3]], 12), 1.55, 3.5, -2.5); k.m(turn([[.5, 0], [.6, 0], [.58, .4], [.5, .4]], 12), 1.55, 5.4, -2.5); k.lava(turn([[0, 0], [.42, 0], [0, .02]], 12), 1.55, 6.81, -2.5);
  mir(s => mir(q => k.me(tubeY(.17, 4.1, 10), s * 1.25, 2.5, .55 + q * .8))); k.l(slab(3.3, 2.5, .6, .4, .1), 0, 4.3, .55); k.m(turn([[0, 0], [.75, 0], [.75, .6], [.5, .9], [0, .9]], 14), 0, 4.8, .55); k.d(slab(2.2, 1.8, .7, .3, .1), 0, .5, .55); k.lava(bx(1.1, .3, .8, .08), 0, 1.32, .55);
  k.k(bx(1.3, .42, 1.9, .06), 0, .68, 2.7); for (let i = 0; i < 4; i++) k.me(tubeX(.09, 1.1, 8), 0, .9, 1.95 + i * .46); k.me(ingot(.8, .95, .34).rotateY(HP), 0, .98, 2.9); mir(s => { k.g(bx(.1, .8, .5, .02), s * 2.32, 1.9, -2.2); for (let i = 0; i < 2; i++) k.me(ingot(.8, 1.2, .36), s * 2.7, .49 + i * .35, 2.1); k.me(ingot(.8, 1.2, .36), s * 2.7, .49, .8); }); k.me(hose([[-2.2, 2.6, -1.6], [-2.9, 3.4, -.7], [-1.9, 4.9, .3], [-.6, 5.2, .5]], .14)); k.end();
  const ham = sub(g, 'a', 0, 3.1, .55, k => { k.me(tubeY(.34, 1.8, 12), 0, .9); k.l(slab(2.7, 2.2, .55, .3, .1), 0, -.3); k.d(slab(1.3, 1.1, .4, .2, .06), 0, -.68); });
  g.userData = {footprint: [8, 8], anim: t => { const u = (t * .7 % 1 + 1) % 1; ham.position.y = u < .12 ? 3.35 - u / .12 * 1.05 : 2.3 + Math.min(1, (u - .2 > 0 ? u - .2 : 0) / .5) * 1.05; }}; return g;
};
// Tidewheel: twin floats with two big paddle wheels turning in the current and a generator bridge between. 8x8
A.tidal_generator = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a');
  for (const x of [-3.3, 0, 3.3]) { const w = x ? 1.1 : 1.7; k.m(loft([{z: -3.9, w: w * .5, h: .6, y: .15, n: 4}, {z: -3.0, w, h: 1.3, n: 4, tb: .25}, {z: 3.0, w, h: 1.3, n: 4, tb: .25}, {z: 3.9, w: w * .5, h: .6, y: .15, n: 4}], 14), x); k.l(bx(w * .96, .14, 5.8, .04), x, .66); }
  k.l(slab(1.6, 3.2, 1.5, .3, .12), 0, .7, -.2); k.m(slab(1.8, 3.4, .35, .35, .1), 0, 2.15, -.2); k.g(bx(.06, .3, 1.8, .01), .82, 1.6, -.2); k.g(bx(.06, .3, 1.8, .01), -.82, 1.6, -.2); k.d(turn([[0, 0], [.4, 0], [.34, .7], [0, .7]], 12), 0, 2.45, -1.1); k.rg(sph(.13, 8, 6), 0, 3.3, -1.1); mir(s => { k.d(bx(.5, 1.0, .8, .08), s * 3.3, 1.2, 0); k.hz(bx(.52, .14, .82, .03), s * 3.3, 1.75, 0); k.me(tubeX(.16, 2.2, 10), s * 2.0, 1.25, 0); k.me(bar([s * .7, .75, 3.0], [s * 3.3, .75, 3.0], .2)); k.me(bar([s * .7, .75, -3.0], [s * 3.3, .75, -3.0], .2)); }); k.end();
  const wh = [-1, 1].map(s => sub(b, 'a', s * 1.82, 1.25, 0, k => { for (const x of [-.55, .55]) k.l(ringZ(2.1, .11, 24), x, 0, 0, 0, HP); k.d(tubeX(.36, 1.3, 12)); spin(8, a => { k.me(bx(.14, 1.9, .12, .02), .5, Math.cos(a) * 1.05, Math.sin(a) * 1.05, a); k.me(bx(.14, 1.9, .12, .02), -.5, Math.cos(a) * 1.05, Math.sin(a) * 1.05, a); k.m(bx(1.1, .75, .1, .03), 0, Math.cos(a) * 1.95, Math.sin(a) * 1.95, a); }); }));
  g.userData = {footprint: [8, 8], anim: t => { b.position.y = Math.sin(t * .9) * .07; wh[0].rotation.x = t * .8; wh[1].rotation.x = t * .8 + .4; }}; return g;
};
// Aurora: eight standing magnet coils carry an open ring of plasma around a tall core column; pump house and coolers around it. 14x14
A.fusion_reactor = () => {
  const g = G(), k = new Kit(g, 'a'); padA(k, 13.8, .7, 3.6); k.d(turn([[0, .6], [5.2, .6], [4.9, 1.3], [0, 1.3]], 24)); k.m(turn([[4.6, 1.2], [5.3, 1.2], [5.2, 1.7], [4.7, 1.7]], 24));
  k.l(turn([[0, 1.2], [1.35, 1.2], [1.05, 2.1], [1.05, 5.4], [1.4, 6.1], [1.4, 6.5], [0, 6.5]], 16)); k.m(turn([[0, 6.4], [1.7, 6.4], [1.4, 7.0], [.6, 7.3], [0, 7.3]], 16)); for (const y of [2.6, 3.7, 4.8]) k.g(ring(1.08, .09, 20), 0, y);
  spin(8, (a, s, c) => { const D = [[1.0, 1.4], [3.9, 1.4], [4.9, 2.4], [4.9, 4.9], [3.9, 6.0], [1.0, 6.0], [1.0, 5.2], [3.5, 5.2], [4.1, 4.6], [4.1, 2.8], [3.5, 2.2], [1.0, 2.2]]; k.l(side(D, .72, .1), 0, 0, 0, 0, a); k.m(side([[4.75, 2.5], [5.15, 2.7], [5.15, 4.6], [4.75, 4.8]], .9, .08), 0, 0, 0, 0, a); k.d(side([[3.2, 5.9], [4.2, 5.6], [4.4, 6.0], [3.3, 6.4]], .4, .05), 0, 0, 0, 0, a); }, Math.PI / 8);
  k.l(slab(3.6, 2.2, 1.7, .4, .14), 0, .7, 5.6); k.m(slab(3.8, 2.4, .35, .5, .08), 0, 2.35, 5.6); k.g(bx(2.4, .4, .06, .01), 0, 1.7, 6.72); mir(s => { k.d(bx(1.7, 1.5, 3.4, .14), s * 5.8, 1.4, -1.6); for (let i = 0; i < 3; i++) k.me(turn([[0, 0], [.45, 0], [.45, .12], [0, .12]], 12), s * 5.8, 2.14, -2.6 + i); k.me(hose([[s * 5.7, 1.4, .2], [s * 5.6, 1.7, 1.6], [s * 4.6, 1.5, 2.4]], .22)); k.hz(bx(.9, .06, .3, .01), s * 3.2, .74, 5.6); }); k.end();
  const pm = pulseMat(0x7fe6ff), pl = G(); pl.position.y = 3.7; g.add(pl); P(pl, ring(2.75, .72, 36), pm); const orb = sub(g, 'a', 0, 3.7, 0, k => spin(4, (a, s, c) => k.wh(sph(.3, 8, 6), s * 2.75, .55, c * 2.75)));
  g.userData = {footprint: [14, 14], anim: t => { const u = .5 + .5 * Math.sin(t * 2.4); pl.scale.set(1, .9 + .16 * u, 1); pm.color.setHSL(.52, 1, .6 + .16 * u); orb.rotation.y = t * 1.6; }}; return g;
};
// Vault tower: open octagonal high rack, three floors of ingots round a lift that keeps sorting them. 12x12
A.adv_metal_storage = () => {
  const g = G(), k = new Kit(g, 'a'); padA(k, 11.8, .7, 3.2); k.d(turn([[0, .7], [1.1, .7], [1.1, 8.2], [0, 8.2]], 8));
  for (let f = 0; f < 3; f++) { const y = .95 + f * 2.35; k.d(turn([[1.0, 0], [4.7, 0], [4.7, .25], [1.0, .25], [1.0, 0]], 8), 0, y); k.m(turn([[4.6, .02], [4.85, .02], [4.85, .32], [4.6, .32]], 8), 0, y); spin(8, (a, s, c, i) => { if (f === 0 && i === 0) return; const q = new Array(3).fill(0); q.forEach((_, j) => { const n = j === 2 ? 1 : 2; for (let m = 0; m < n; m++) { const o = (m - (n - 1) / 2) * 1.12; k.me(ingot(1.0, 1.9, .5), s * 3.35 + c * o, y + .27 + j * .52, c * 3.35 - s * o, 0, a); } }); }, 0); }
  spin(8, (a, s, c) => { k.l(bx(.5, 7.4, .6, .1), s * 4.85, 4.4, c * 4.85, 0, a); }, Math.PI / 8); k.m(turn([[1.3, 7.95], [5.35, 7.95], [5.35, 8.3], [3.6, 9.2], [1.3, 9.2], [1.3, 7.95]], 8)); k.l(turn([[5.3, 7.9], [5.5, 7.9], [5.5, 8.35], [5.3, 8.35]], 8)); k.gs(turn([[0, 9.1], [1.4, 9.1], [.8, 9.8], [0, 9.9]], 8)); k.g(ring(3.0, .07, 8), 0, 9.24 - .02); k.hz(bx(2.4, .06, .4, .01), 0, .72, 5.2); k.end();
  const lift = sub(g, 'a', 0, 3, 0, k => { k.hz(bx(1.0, .5, .9, .1), 0, 0, 1.45); k.me(ingot(.8, 1.0, .4), 0, .25, 1.6); });
  g.userData = {footprint: [12, 12], anim: t => { lift.rotation.y = Math.floor(t / 4) * TAU / 8 + Math.min(1, t % 4) * TAU / 8; lift.position.y = 1.6 + (.5 + .5 * Math.sin(t * .8)) * 5; }}; return g;
};

// Talon borer: three bent horns grip a fat fluted drill, spoil glows in the pit under it. 6x6
V.metal_extractor = () => {
  const g = G(), k = new Kit(g, 'v'); padV(k, 3.0, .45); k.lava(turn([[0, 0], [1.1, 0], [0, .05]], 12), 0, .5); k.rock(turn([[1.0, 0], [1.5, 0], [1.25, .35], [1.0, .1]], 9), 0, .45);
  spin(3, (a, s, c) => { k.m(horn([[s * 2.4, .3, c * 2.4, .5], [s * 2.5, 2.0, c * 2.5, .42], [s * 1.8, 3.6, c * 1.8, .36], [s * .75, 4.2, c * .75, .3]], 7)); k.l(slab(1.0, .9, .3, .2, .05), s * 2.4, .42, c * 2.4, 0, a); k.on('g', [s * 4, 1.9, c * 4], [-s, 0, -c], .16, 1); }, Math.PI); k.d(turn([[0, 0], [.95, 0], [.95, .5], [.6, .95], [0, .95]], 6), 0, 3.9); k.l(ring(.95, .09, 6), 0, 4.2); k.g(turn([[0, 0], [.22, 0], [0, .5]], 6), 0, 4.85); k.end();
  const dr = sub(g, 'v', 0, 0, 0, k => { k.me(turn([[0, .4], [.3, 1.1], [.85, 2.5], [.85, 2.9], [.5, 3.2], [.3, 3.2], [.3, 4.1], [0, 4.1]], 10)); for (let q = 0; q < 2; q++) { const p = []; for (let i = 0; i <= 16; i++) { const u = i / 16, a = u * TAU * 1.5 + q * Math.PI, r = .12 + u * .84; p.push([Math.sin(a) * r, .55 + u * 2.2, Math.cos(a) * r]); } k.l(hose(p, .11, 30)); } });
  g.userData = {footprint: [6, 6], anim: t => { dr.rotation.y = -t * 2.2; dr.position.y = Math.sin(t * 1.4) * .18; }}; return g;
};
// Undertow: a steep duct ring stands half out of the water between two blade floats, five vanes turning inside. 8x8
V.tidal_generator = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'v');
  mir(s => { k.d(loft([{z: -3.9, w: .3, h: .5, y: .2, n: 3}, {z: -2.4, w: 1.2, h: 1.1, n: 3, tb: .3}, {z: 2.0, w: 1.2, h: 1.1, n: 3, tb: .3}, {z: 4.0, w: .15, h: .4, y: .3, n: 3}], 12), s * 3.1); k.l(bx(.26, .1, 4.4, .02), s * 3.1, .56, -.2); k.m(side([[-1.6, .4], [1.5, .4], [.8, 1.7], [-.2, 2.9], [-1.1, 3.0], [-.9, 1.6]], .5, .1), s * 2.95); k.g(sph(.15, 8, 6), s * 3.1, .55, 3.0); k.g(bx(.08, .14, 1.0, .02), s * 3.23, 1.5, -.1); });
  k.m(turnZ([[2.35, -.7], [2.75, -.5], [2.7, .5], [2.35, .7], [2.2, 0], [2.35, -.7]], 24), 0, .5, -.2); k.l(ringZ(2.5, .11, 24), 0, .5, .48); k.g(ringZ(2.28, .06, 24), 0, .5, .3); k.d(bar([-2.5, .5, -.5], [2.5, .5, -.5], .3, .24)); k.m2(side([[-1.2, 2.6], [.4, 2.6], [-.5, 3.9], [-1.3, 4.0]], .3, .06), 0, .45); k.end();
  const r = sub(b, 'v', 0, .5, -.1, k => { k.l(turnZ([[0, -.6], [.5, -.4], [.5, .1], [0, .8]], 6)); spin(5, a => k.me(loft([{z: .3, w: .3, h: .14, n: 3}, {z: 1.4, w: .8, h: .12, n: 3}, {z: 2.1, w: .5, h: .08, n: 3}], 8).rotateZ(.6).rotateX(-HP), 0, 0, 0, 0, 0, a)); });
  g.userData = {footprint: [8, 8], anim: t => { b.position.y = Math.sin(t) * .08; b.rotation.x = Math.sin(t * .8) * .015; r.rotation.z = t * 1.8; }}; return g;
};
// Hex strongbox: six thorn ribs clutch an open stack of gold bars; a seal plate turns on top. 8x8
V.metal_storage = () => {
  const g = G(), k = new Kit(g, 'v'); padV(k, 4.0, .5); k.c2(turn([[0, 0], [2.9, 0], [2.8, .3], [0, .3]], 6), 0, .5);
  const bar1 = ingot(.95, 1.95, .48); for (let f = 0; f < 5; f++) { const n = 6, r = 1.75 - f * .08; spin(n, (a, s, c) => k.l(bar1, s * r, .82 + f * .5, c * r, 0, a + HP), f % 2 ? Math.PI / 6 : 0); } k.d(turn([[0, .8], [1.3, .8], [1.2, 3.3], [0, 3.3]], 6));
  spin(6, (a, s, c) => { k.m(horn([[s * 3.4, .4, c * 3.4, .46], [s * 3.3, 1.9, c * 3.3, .4], [s * 2.6, 3.4, c * 2.6, .34], [s * 1.5, 3.95, c * 1.5, .24]], 7)); k.d(slab(.95, .8, .4, .2, .05), s * 3.4, .45, c * 3.4, 0, a); k.on('g', [s * 5, 1.85, c * 5], [-s, 0, -c], .16, 1); }, Math.PI / 6); k.m2(turn([[0, 0], [1.7, 0], [1.5, .4], [0, .45]], 6), 0, 3.65); k.end();
  const lid = sub(g, 'v', 0, 4.08, 0, k => { k.d(turn([[0, 0], [1.05, 0], [.85, .35], [0, .4]], 6)); k.g(ring(.72, .07, 6), 0, .4); spin(3, (a, s, c) => k.l(bx(.24, .16, .9, .03), s * .6, .42, c * .6, 0, a)); });
  g.userData = {footprint: [8, 8], anim: t => { lid.rotation.y = t * .5; }}; return g;
};
// Helix: two coils wind round a tall burning crystal between four insulator horns. 8x8
V.energy_storage = () => {
  const g = G(), k = new Kit(g, 'v'); padV(k, 4.0, .5, 8); k.d(turn([[0, .5], [2.2, .5], [1.7, 1.2], [.6, 1.75], [0, 1.75]], 8)); k.l(ring(1.75, .1, 8), 0, 1.16);
  spin(4, (a, s, c) => { k.m(horn([[s * 3.0, .4, c * 3.0, .5], [s * 3.1, 1.9, c * 3.1, .38], [s * 2.6, 3.3, c * 2.6, .2]], 7)); for (let i = 0; i < 3; i++) k.d(turn([[0, 0], [.5 - i * .07, .02], [.5 - i * .07, .16], [0, .2]], 10), s * (3.08 - i * .04), 1.3 + i * .5, c * (3.08 - i * .04)); k.g(sph(.24, 8, 6), s * 2.56, 3.5, c * 2.56); }, Math.PI / 4); k.end();
  const cry = sub(g, 'v', 0, 3.5, 0, k => { k.g(turn([[0, -1.9], [.75, -.8], [.75, .9], [0, 2.2]], 6)); }), co = sub(g, 'v', 0, 1.3, 0, k => { for (let q = 0; q < 2; q++) { const p = []; for (let i = 0; i <= 24; i++) { const u = i / 24, a = u * TAU * 1.6 + q * Math.PI; p.push([Math.sin(a) * (1.45 - u * .35), u * 4.4, Math.cos(a) * (1.45 - u * .35)]); } k.l(hose(p, .15, 44)); } k.d(ring(1.12, .14, 12), 0, 4.45); });
  g.userData = {footprint: [8, 8], anim: t => { co.rotation.y = t * .8; cry.rotation.y = -t * .5; cry.position.y = 3.5 + Math.sin(t * 1.5) * .15; }}; return g;
};
// Fumarole crown: horned collar over the open vent; rising steam drives a wide bladed ring. 10x10
V.geothermal_plant = () => {
  const g = G(), k = new Kit(g, 'v'); k.rock(turn([[0, 0], [5.0, 0], [4.6, .5], [3.2, .9], [0, .9]], 9)); spin(6, (a, s, c) => { if (Math.abs(c) > .1) k.on('lava', [s * 4.1, 4, c * 4.1], [0, -1, 0], .28, 1.1, {up: [s, 0, c]}); }, .5); k.d(turn([[1.5, .8], [3.3, .8], [3.0, 1.7], [1.9, 2.3], [1.5, 2.3], [1.5, .8]], 6)); k.l(ring(3.1, .1, 6), 0, 1.5); k.lava(turn([[0, 0], [1.5, 0], [0, .1]], 12), 0, 1.5);
  spin(6, (a, s, c) => { k.m(horn([[s * 2.9, .9, c * 2.9, .55], [s * 3.4, 2.5, c * 3.4, .46], [s * 2.9, 4.4, c * 2.9, .34], [s * 1.7, 6.2, c * 1.7, .06]], 7)); k.on('g', [s * 5, 2.5, c * 5], [-s, 0, -c], .16, 1.2); }, 0); k.d(tubeY(.32, 2.2, 8), 0, 2.4); mir(s => { k.d(turn([[0, 0], [.7, 0], [.7, 1.5], [.5, 1.9], [0, 1.9]], 8), s * 4.0, .5, 0); k.l(ring(.7, .08, 8), s * 4.0, 1.8, 0); k.g(turn([[0, 0], [.4, 0], [0, .1]], 8), s * 4.0, 2.4, 0); }); k.end();
  const rot = sub(g, 'v', 0, 3.7, 0, k => { k.l(ring(2.35, .16, 24)); k.d(turn([[0, -.5], [.6, -.2], [.5, .4], [0, .8]], 6)); spin(9, a => k.me(loft([{z: .4, w: .5, h: .1, n: 3}, {z: 2.3, w: .95, h: .08, n: 3}], 8).rotateZ(.5), 0, 0, 0, 0, a)); k.g(ring(1.4, .05, 24), 0, .12); }), st = steam(g, 0, 4.6, 0, 5, .5);
  g.userData = {footprint: [10, 10], anim: t => { rot.rotation.y = t * 1.7; st(t); }}; return g;
};
// Kettle: the first machine for a steam vent. A pressure dome sits on the vent, four pipes feed a turbine drum, a short stack lets the rest go. 10x10
A.steam_generator = () => {
  const g = G(), k = new Kit(g, 'a'); k.rock(turn([[0, 0], [5.0, 0], [4.6, .45], [3.4, .75], [0, .75]], 11)); spin(5, (a, s, c) => k.on('lava', [s * 4.1, 4, c * 4.1], [0, -1, 0], .2, .9, {up: [s, 0, c]}), .4);
  k.c2(turn([[0, 0], [3.5, 0], [3.5, .3], [3.2, .45], [0, .45]], 8), 0, .7); k.hz(ring(3.3, .06, 8), 0, 1.12);
  // dome with ribs, bolted flange, valve wheel
  k.m(turn([[0, 0], [2.0, 0], [2.0, .22], [1.75, .3], [1.72, .9], [1.5, 1.55], [1.05, 2.05], [.45, 2.3], [0, 2.32]], 24), -.9, 1.1, -.5); k.l(turn([[1.7, 0], [2.12, 0], [2.12, .2], [1.7, .2]], 24), -.9, 1.1, -.5); k.d(bolts(16, 1.92, .22, .07), -.9, 1.1, -.5); k.d(turn([[1.6, .85], [1.78, .85], [1.76, 1.0], [1.6, 1.0]], 24), -.9, 1.1, -.5); k.g(turn([[1.62, .74], [1.76, .74], [1.76, .81], [1.62, .81]], 24), -.9, 1.1, -.5);
  k.me(tubeY(.42, .5, 14), -.9, 3.5, -.5); k.d(turn([[0, 0], [.62, 0], [.62, .16], [0, .16]], 14), -.9, 3.7, -.5); k.red(ringZ(.3, .06, 14), -.9, 2.5, 1.0, -.5); k.d(rod([-.9, 2.35, .7], [-.9, 2.5, 1.0], .07, 8));
  // turbine drum with cooling ribs and a generator house, pipes in between
  k.l(turnZ([[0, 0], [.95, 0], [1.1, .15], [1.1, 2.9], [.95, 3.05], [0, 3.05]], 22), 2.1, 2.15, -1.9); for (let i = 0; i < 5; i++) k.m(turnZ([[1.0, 0], [1.17, 0], [1.17, .16], [1.0, .16]], 22), 2.1, 2.15, -1.55 + i * .56); k.d(bx(1.7, .7, 2.6, .1), 2.1, 1.3, -.4); k.m(side([[1.2, 1.1], [3.0, 1.1], [3.0, 2.3], [2.6, 2.9], [1.2, 2.9]], 2.2, .14), 2.1); k.on('gs', [2.1, 2.0, 6], [0, 0, -1], 1.4, .5, {t: .05}); k.on('d', [6, 2.0, 2.0], [-1, 0, 0], 1.1, .7, {t: .05}); for (let i = 0; i < 4; i++) k.on('me', [6, 1.75 + i * .17, 2.0], [-1, 0, 0], 1.0, .07, {t: .09}); k.l(slab(1.9, 1.5, .12, .2, .03), 2.1, 2.88, 1.9);
  for (const [x, z] of [[-1.6, 1.35], [-.1, 1.4]]) k.me(hose([[x, 1.9, z - .5], [x + .1, 2.0, z + .7], [x + .9, 1.5, z + 1.1], [1.1, 1.5, z + .7 - x * .3]], .2, 16)); k.me(hose([[-.4, 3.35, -.5], [.5, 3.7, -.9], [1.4, 3.6, -1.4], [2.1, 3.1, -1.5]], .24, 16)); k.d(turn([[0, 0], [.36, 0], [.36, .14], [0, .14]], 12), 2.1, 3.15, -1.5);
  // stack
  k.d(tubeY(.62, .5, 16), -2.3, 1.3, 2.2); k.l(turn([[0, 0], [.55, 0], [.42, 2.4], [.5, 2.75], [.36, 2.75], [.3, 2.2], [0, 2.2]], 18), -2.3, 1.4, 2.2); k.m(turn([[.44, 0], [.53, 0], [.51, .35], [.42, .35]], 18), -2.3, 3.1, 2.2); k.end();
  const fan = sub(g, 'a', 2.1, 2.15, -2.0, q => { q.d(turnZ([[0, -.22], [.3, -.1], [.3, .1], [0, .1]], 12)); spin(9, a => q.me(bx(.2, .66, .08, .02).translate(0, .56, 0).rotateY(.5), 0, 0, 0, 0, 0, a)); q.g(ringZ(.28, .04, 14), 0, 0, -.12); }), st = steam(g, -2.3, 4.2, 2.2, 4, .4);
  g.userData = {footprint: [10, 10], anim: t => { fan.rotation.z = t * 6; st(t); }}; return g;
};
// Ventjaw: four claws bite into the rim of the vent, the steam turns a bladed crown above the throat. 10x10
V.steam_generator = () => {
  const g = G(), k = new Kit(g, 'v'); k.rock(turn([[0, 0], [5.0, 0], [4.5, .5], [3.0, .85], [0, .85]], 9)); spin(4, (a, s, c) => k.on('lava', [s * 3.9, 4, c * 3.9], [0, -1, 0], .22, 1.0, {up: [s, 0, c]}), .3);
  k.d(turn([[1.2, .6], [2.9, .6], [2.7, 1.3], [1.7, 1.75], [1.2, 1.75], [1.2, .6]], 8)); k.l(turn([[2.66, 1.2], [2.8, 1.2], [2.72, 1.36], [2.58, 1.36]], 8)); k.lava(turn([[0, 0], [1.2, 0], [0, .1]], 12), 0, 1.2);
  spin(4, (a, s, c) => { k.m(horn([[s * 3.4, .5, c * 3.4, .55], [s * 3.7, 1.9, c * 3.7, .5], [s * 3.0, 3.3, c * 3.0, .36], [s * 1.9, 3.9, c * 1.9, .07]], 8, 12)); k.on('l', [s * 8, 1.7, c * 8], [-s, 0, -c], .2, 1.3); k.on('d', [s * 8, 2.75, c * 8], [-s, -.35, -c], .3, .5); k.d(bx(1.2, .6, 1.3, .14).rotateY(a), s * 3.5, .7, c * 3.5); k.g(bx(.5, .1, .06, .01).rotateY(a), s * 4.17, .82, c * 4.17); }, Math.PI / 4);
  // two pressure flasks and a low power block with vents
  mir(s => { k.d(turn([[0, 0], [.7, 0], [.76, .3], [.76, 1.4], [.5, 1.9], [0, 1.95]], 12), s * 3.3, .55, 0); k.m(turn([[.7, 0], [.84, 0], [.84, .5], [.7, .5]], 12), s * 3.3, 1.2, 0); k.g(turn([[.7, 0], [.8, 0], [.8, .09], [.7, .09]], 12), s * 3.3, 1.02, 0); k.me(hose([[s * 3.3, 2.45, 0], [s * 3.0, 2.8, 0], [s * 2.3, 2.3, 0], [s * 1.9, 1.6, 0]], .14, 12)); });
  k.m(side([[-4.4, .5], [-2.5, .5], [-2.6, 1.7], [-3.4, 2.1], [-4.3, 1.5]], 2.0, .14)); k.on('d', [0, 5, -3.1], [0, -1, 0], 1.3, .5, {t: .05}); k.on('g', [0, 1.1, -8], [0, 0, 1], 1.2, .1, {t: .05}); k.end();
  const rot = sub(g, 'v', 0, 2.5, 0, q => { q.l(ring(1.75, .11, 24)); q.d(turn([[0, -.5], [.45, -.2], [.4, .3], [0, .75]], 8)); spin(7, a => q.me(loft([{z: .3, w: .4, h: .08, n: 3}, {z: 1.72, w: .75, h: .07, n: 3}], 8).rotateZ(.55), 0, 0, 0, 0, a)); q.g(ring(1.05, .04, 20), 0, .1); }), st = steam(g, 0, 3.4, 0, 4, .4);
  g.userData = {footprint: [10, 10], anim: t => { rot.rotation.y = t * 2.4; st(t); }}; return g;
};
export {A, V};
