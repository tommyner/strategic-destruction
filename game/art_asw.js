// Submarine hunters of both factions: two depth charge guns for the shore and a torpedo plane that flies from land. Lengths in metres, faces +z,
// ground at y = 0. Negative barrel.rotation.x raises the gun. a: round steel drums and cradles. v: claws, open rails and glowing charges.
import {Kit, sub, mir, spin, mzl, G, sph, loft, side, plan, bx, slab, turn, turnZ, tubeX, tubeZ, ring, ringZ, rod, rocket, bolts, TAU, HP} from './art_kit.js';
import {facet} from './art_rework.js';
import {DEFS} from './economy.js';
import {wrap} from './land5_tags.js';
const A = {}, V = {};
// a depth charge: a steel drum with two bands, lying along +z, centred
const drum = (k, x, y, z, r, l, band = 'hz') => { k.ol(turnZ([[0, -l / 2], [r * .88, -l / 2], [r, -l / 2 + r * .14], [r, l / 2 - r * .14], [r * .88, l / 2], [0, l / 2]], 14), x, y, z); for (const s of [-1, 1]) k[band](ringZ(r, r * .1, 14), x, y, z + s * l * .22); };
const aim = (tur, bG, up, w = .6) => t => { tur.rotation.y = Math.sin(t * w) * .6; bG.rotation.x = up + Math.sin(t * .8) * .07; };

// Plunge: one short wide barrel in a fork, a rack with four drums behind it, a listening dome at the side. 7x7
A.depth_cannon = () => {
  const g = G(), k = new Kit(g, 'a'); k.c2(turn([[0, 0], [3.4, 0], [3.4, .3], [3.2, .42], [0, .42]], 8)); k.co(turn([[0, 0], [3.0, 0], [2.7, .85], [0, .85]], 8)); k.m(turn([[3.05, .42], [3.0, .6], [2.75, .6], [2.75, .42]], 8)); k.d(turn([[0, 0], [1.95, 0], [1.9, .16], [0, .16]], 24), 0, .85); k.me(bolts(12, 1.75, 1.04, .07)); spin(4, (a, s, c) => k.hz(bx(.8, .08, .3, .02), s * 2.24, .87, c * 2.24, 0, a), Math.PI / 4); k.end();
  const tur = sub(g, 'a', 0, 1.0, 0, k => {
    k.m(plan([[-1.5, 1.5], [1.5, 1.5], [1.9, .7], [1.7, -2.3], [-1.7, -2.3], [-1.9, .7]], .5, .1)); mir(s => { k.l(side([[-.8, .4], [.95, .4], [.5, 2.3], [-.4, 2.3]], .3, .08), s * 1.25); k.d(tubeX(.34, .16, 14), s * 1.46, 1.85, .05); });
    k.d(bx(2.7, .24, 1.5, .04), 0, .58, -1.75); for (let i = 0; i < 3; i++) drum(k, (i - 1) * .84, 1.08, -1.75, .38, 1.15); drum(k, -.42, 1.72, -1.75, .38, 1.15); mir(s => k.me(rod([s * 1.32, .6, -2.35], [s * 1.32, 1.9, -2.35], .06))); k.me(rod([-1.32, 1.9, -2.35], [1.32, 1.9, -2.35], .06));
    k.m2(turn([[0, 0], [.42, 0], [.46, .3], [.3, .62], [0, .7]], 14), 1.5, .5, 1.15); k.g(ring(.4, .05, 14), 1.5, .84, 1.15); });
  const bG = sub(tur, 'a', 0, 1.85, .05, k => { k.me(tubeX(.2, 2.6)); k.d(turnZ([[0, -1.0], [.62, -1.0], [.78, -.7], [.78, .2], [.66, .3], [.66, 1.9], [.8, 1.95], [.8, 2.35], [.62, 2.35], [.62, 1.6], [0, 1.6]], 18)); k.l(turnZ([[.68, .5], [.76, .55], [.76, 1.2], [.68, 1.25]], 18)); k.hz(ringZ(.8, .05, 18), 0, 0, 2.15); drum(k, 0, 0, 1.95, .5, 1.0); mir(s => k.d(tubeZ(.12, 1.5, 8), s * .5, .72, .2)); }, -.7);
  const m = mzl(bG, 0, 0, 2.6); g.userData = {muzzle: m, muzzles: [m], turret: tur, barrel: bG, footprint: [7, 7], anim: aim(tur, bG, -.7)}; return g;
};
// Undertow: two wide barrels side by side on a stepped bastion, a turning drum store behind, a tall listening mast. 10x10
A.heavy_depth_cannon = () => {
  const g = G(), k = new Kit(g, 'a'); k.c2(slab(9.7, 9.7, .7, 2.6, .14)); k.co(slab(8.4, 8.4, 1.2, 2.3, .16), 0, .4); k.m(slab(8.56, 8.56, .26, 2.35, .06), 0, 1.0); k.d(turn([[0, 0], [3.2, 0], [3.1, .24], [0, .24]], 28), 0, 1.6); k.me(bolts(16, 2.85, 1.87, .1));
  spin(4, (a, s, c) => { k.co(side([[-.9, 0], [1.0, 0], [.6, 1.1], [-.9, 1.5]], 1.3, .1), s * 3.75, .5, c * 3.75, 0, a); k.on('hz', [s * 3.65, 6, c * 3.65], [0, -1, 0], .9, .42, {up: [s, 0, c], t: .06}); }, Math.PI / 4); k.end();
  const tur = sub(g, 'a', 0, 1.8, 0, k => {
    k.m2(turn([[0, 0], [2.6, 0], [2.6, .35], [0, .35]], 24)); k.m(plan([[-2.3, 2.1], [2.3, 2.1], [2.8, 1.0], [2.5, -2.5], [-2.5, -2.5], [-2.8, 1.0]], .7, .16), 0, .3); mir(s => { k.l(side([[-1.2, .8], [1.4, .8], [.7, 3.3], [-.6, 3.3]], .4, .1), s * 2.15); k.d(tubeX(.46, .2, 16), s * 2.44, 2.75, .05); k.me(rod([s * 1.7, 1.0, 1.7], [s * 1.35, 2.7, 1.2], .11)); }); k.l(side([[-.7, .8], [.9, .8], [.4, 3.1], [-.4, 3.1]], .34, .08));
    k.d(rod([-2.0, 1.0, -2.1], [-2.0, 5.6, -2.3], .1, 8)); k.l(bx(1.0, .3, .3, .06), -2.0, 4.6, -2.25); k.g(sph(.2, 10, 8), -2.0, 5.7, -2.3); k.m2(turn([[0, 0], [.6, 0], [.66, .4], [.42, .85], [0, .95]], 16), 2.0, 1.0, -1.9); k.g(ring(.6, .06, 16), 2.0, 1.45, -1.9); });
  const car = sub(tur, 'a', 0, 1.05, -2.35, k => { k.d(turn([[0, 0], [1.25, 0], [1.25, .2], [.3, .3], [.3, 1.5], [0, 1.5]], 16)); spin(6, (a, s, c) => { k.ol(turn([[0, 0], [.34, 0], [.38, .06], [.38, 1.0], [.34, 1.06], [0, 1.06]], 12), s * .82, .2, c * .82); k.hz(ring(.38, .04, 12), s * .82, .5, c * .82); k.hz(ring(.38, .04, 12), s * .82, .95, c * .82); }); });
  const bG = sub(tur, 'a', 0, 2.75, .05, k => { k.me(tubeX(.28, 4.2)); mir(s => { const x = s * 1.05; k.d(turnZ([[0, -1.5], [.8, -1.5], [.98, -1.1], [.98, .3], [.82, .45], [.82, 3.0], [1.0, 3.05], [1.0, 3.6], [.78, 3.6], [.78, 2.6], [0, 2.6]], 20), x); k.l(turnZ([[.84, .8], [.94, .86], [.94, 1.9], [.84, 1.96]], 20), x); k.m(turnZ([[.99, -.9], [1.05, -.85], [1.05, -.1], [.99, -.05]], 20), x); k.hz(ringZ(1.0, .06, 20), x, 0, 3.32); drum(k, x, 0, 3.1, .64, 1.3); k.d(tubeZ(.15, 2.4, 8), x, .98, .4); }); }, -.7);
  const M = [-1, 1].map(s => mzl(bG, s * 1.05, 0, 3.9)); g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [10, 10], anim: t => { aim(tur, bG, -.7, .45)(t); car.rotation.y = t * .4; }}; return g;
};
// Diver: stout low-wing plane with one propeller and a full-size torpedo under its belly, a listening pod on the fin. 14 m
A.torpedo_plane = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a');
  const F = (z, w, t, c, m) => ({z, p: [[0, t], [w * .45, t], [w, c], [w * .72, m], [0, m]]}); // stout jet: faceted hull, two shoulder engines, cranked wing, H tail
  k.l(facet([F(-6.4, .45, 3.0, 2.8, 2.5), F(-3.6, .85, 3.35, 2.6, 1.95), F(-.5, 1.1, 3.4, 2.4, 1.55), F(2.8, 1.1, 3.3, 2.3, 1.5), F(5.0, .8, 2.75, 2.15, 1.55), F(7.0, .22, 2.2, 2.05, 1.85)])); k.gs(facet([{z: .6, p: [[0, 3.95], [.35, 3.9], [.7, 3.2], [0, 3.1]]}, {z: 2.4, p: [[0, 3.9], [.33, 3.84], [.72, 3.05], [0, 3.0]]}, {z: 4.7, p: [[0, 2.98], [.2, 2.95], [.5, 2.6], [0, 2.55]]}])); k.d(bx(.1, .16, 2.4, .02), 0, 3.5, 3.55, .38); k.m(facet([{z: -4.6, p: [[0, 3.3], [.2, 3.3], [.35, 3.1], [0, 3.1]]}, {z: .7, p: [[0, 3.98], [.32, 3.94], [.62, 3.25], [0, 3.2]]}]));
  for (const s of [-1, 1]) {
    k.m(plan([[s * .8, 3.4], [s * 3.2, 2.0], [s * 7.3, .2], [s * 7.5, -1.4], [s * 3.4, -1.0], [s * .8, -1.6]], .34, .08), 0, 2.0, 0, 0, 0, s * .05); k.l(plan([[s * 3.2, 2.05], [s * 7.3, .25], [s * 7.35, -.15], [s * 3.2, 1.55]], .4, .03), 0, 1.98, 0, 0, 0, s * .05); k.d(plan([[s * 3.8, -.55], [s * 7.0, -.95], [s * 7.0, -1.3], [s * 3.8, -.95]], .4, .03), 0, 1.98, 0, 0, 0, s * .05); k.hz(bx(.4, .05, 2.0, .01), s * 5.0, 2.68, .1, 0, 0, s * .05);
    k.m(side([[1.6, 2.75], [2.3, 3.55], [1.7, 4.0], [-2.6, 4.0], [-3.5, 3.6], [-3.5, 2.9], [-2.4, 2.6]], 1.25, .12), s * 1.75); k.d(side([[1.65, 2.9], [2.15, 3.5], [1.7, 3.82], [1.2, 3.82], [1.2, 2.9]], .95, .03), s * 1.75, 0, .14); k.d(bx(.9, .85, .4, .1), s * 1.75, 3.25, -3.5); k.g(bx(.68, .6, .12, .06), s * 1.75, 3.25, -3.72); for (let i = 0; i < 4; i++) k.d(bx(.8, .1, .22, .02), s * 1.75, 4.02, .5 - i * .55);
    k.m(side([[-4.9, 2.3], [-6.0, 4.9], [-7.0, 4.9], [-6.8, 2.3]], .2, .05), s * 2.4); k.l(side([[-5.8, 4.3], [-6.05, 4.98], [-7.05, 4.98], [-7.0, 4.3]], .25, .03), s * 2.4);
  }
  k.m(plan([[-2.5, -5.2], [2.5, -5.2], [2.5, -6.6], [-2.5, -6.6]], .22, .06), 0, 2.85); k.g(bx(.5, .1, .1, .02), 0, 2.02, 6.95);
  k.wh(rocket(.42, 6.4, 14), 0, .92, -3.0); k.red(turnZ([[0, 0], [.39, 0], [.3, .45], [0, .65]], 14), 0, .92, 2.8); spin(4, a => k.d(bx(.05, 1.25, .55, .01), 0, .92, -2.75, 0, 0, a), .78); for (const z of [-1.2, 1.4]) k.d(bx(.3, .5, .4, .04), 0, 1.5, z); k.rg(sph(.12, 7, 5), -7.45, 2.5, -.6); k.g(sph(.12, 7, 5), 7.45, 2.5, -.6); k.end();
  const m = mzl(b, 0, .92, 3.5, 'torpedo'); g.userData = {refLen: 14, muzzle: m, muzzles: [m], anim: t => { b.position.y = Math.sin(t * 1.3) * .08; b.rotation.z = Math.sin(t * .9) * .012; }}; return g;
};

// a glowing charge in a cage, along +z, centred
const cage = (k, x, y, z, r, l) => { k.g(turnZ([[0, -l / 2], [r * .6, -l / 2], [r * .8, -l * .3], [r * .8, l * .3], [r * .6, l / 2], [0, l / 2]], 6), x, y, z); spin(6, a => k.d(bx(r * .2, r * .2, l, .01), x + Math.sin(a) * r * .84, y + Math.cos(a) * r * .84, z)); for (const s of [-1, 1]) k.l(ringZ(r * .84, r * .13, 6), x, y, z + s * l * .46); };
// Gaff: a claw foot and two open prongs that sling a caged charge. 7x7
V.depth_cannon = () => {
  const g = G(), k = new Kit(g, 'v'); k.c2(turn([[0, 0], [2.4, 0], [2.3, .6], [1.7, 1.0], [0, 1.0]], 6)); k.g(ring(2.36, .08, 6), 0, .55); spin(3, (a) => { const p = G(); k.m(side([[1.1, .1], [3.3, 0], [3.45, .35], [2.2, 1.0], [1.2, 1.5]], .85, .1), 0, 0, 0, 0, a - HP); }, Math.PI); k.end();
  const tur = sub(g, 'v', 0, 1.05, 0, k => { k.m(turn([[0, 0], [1.7, 0], [1.9, .4], [1.5, .95], [.7, 1.2], [0, 1.2]], 8)); k.l(ring(1.78, .1, 8), 0, .3); mir(s => { k.m2(side([[-1.0, .5], [.8, .5], [.35, 2.3], [-.5, 2.5]], .3, .08), s * 1.12); k.l(tubeX(.3, .18, 6), s * 1.32, 1.95, -.05); }); k.m(side([[-2.4, .4], [-.9, .6], [-1.7, 2.9], [-2.5, 2.9]], .34, .07)); k.g(sph(.18, 8, 6), 0, 2.95, -2.1); cage(k, -.72, 1.25, -1.35, .42, 1.1); cage(k, .72, 1.25, -1.35, .42, 1.1); });
  const bG = sub(tur, 'v', 0, 1.95, -.05, k => { k.me(tubeX(.18, 2.4)); k.d(turnZ([[0, -.9], [.5, -.9], [.8, -.5], [.8, .3], [0, .5]], 6)); mir(s => { k.m(plan([[s * .5, -.5], [s * .95, -.2], [s * 1.02, 1.8], [s * .72, 3.0], [s * .6, 3.0], [s * .72, 1.7], [s * .62, .3]], .5, .08), 0, -.25); k.l(plan([[s * .96, .1], [s * 1.06, 1.8], [s * .74, 3.06], [s * .7, 2.9], [s * .92, 1.7]], .3, .02), 0, -.15); }); k.d(turnZ([[0, .3], [.26, .3], [.26, 1.1], [0, 1.1]], 6)); cage(k, 0, 0, 1.6, .56, 1.3); }, -.7);
  const m = mzl(bG, 0, 0, 2.35); g.userData = {muzzle: m, muzzles: [m], turret: tur, barrel: bG, footprint: [7, 7], anim: aim(tur, bG, -.7, .7)}; return g;
};
// Maw: four hexagonal tubes fanned over a horned bastion, charges glowing in their mouths. 10x10
V.heavy_depth_cannon = () => {
  const g = G(), k = new Kit(g, 'v'); k.c2(turn([[0, 0], [4.7, 0], [4.6, .6], [3.9, 1.3], [0, 1.3]], 8)); k.l(ring(4.62, .12, 8), 0, .4); k.d(turn([[0, 0], [3.1, 0], [3.0, .3], [0, .3]], 24), 0, 1.25); spin(4, a => { k.m(side([[3.2, .5], [4.9, .1], [4.7, 2.2], [3.6, 3.2], [3.7, 1.6]], .8, .1), 0, 0, 0, 0, a - HP); }, Math.PI / 4); spin(4, (a, s, c) => k.g(bx(.9, .09, .16, .01), s * 3.5, 1.32, c * 3.5, 0, a)); k.end();
  const tur = sub(g, 'v', 0, 1.5, 0, k => { k.m(turn([[0, 0], [2.7, 0], [2.9, .5], [2.3, 1.2], [0, 1.4]], 8)); k.l(ring(2.78, .12, 8), 0, .35); mir(s => { k.m2(side([[-1.5, .7], [1.2, .7], [.6, 3.1], [-.7, 3.4]], .42, .1), s * 2.35); k.l(side([[-.75, 3.2], [.62, 2.9], [.5, 3.2], [-.8, 3.55]], .48, .03), s * 2.35); k.l(tubeX(.42, .2, 6), s * 2.62, 2.6, 0); }); k.m(side([[-3.4, .6], [-1.4, .9], [-2.4, 4.6], [-3.3, 5.0]], .5, .1)); k.on('g', [0, 2.9, 0], [0, 0, -1], .16, 2); k.g(sph(.26, 8, 6), 0, 5.1, -3.0); });
  const M = [], P = [-1.5, -.5, .5, 1.5], bG = sub(tur, 'v', 0, 2.6, 0, k => { k.me(tubeX(.26, 4.6)); for (const i of P) { const x = i * 1.04, a = i * .09; k.d(turnZ([[0, -1.6], [.38, -1.6], [.54, -1.2], [.54, 3.0], [.44, 3.0], [.44, 2.2], [0, 2.2]], 6), x, 0, 0, 0, a); k.m(turnZ([[.5, -.7], [.62, -.6], [.62, .7], [.5, .8]], 6), x, 0, 0, 0, a); k.l(turnZ([[.5, 2.6], [.6, 2.65], [.6, 3.02], [.5, 3.05]], 6), x, 0, 0, 0, a); k.g(turnZ([[0, 2.3], [.4, 2.3], [.34, 2.8], [0, 2.95]], 6), x, 0, 0, 0, a); } k.m2(bx(4.2, .3, 1.0, .08), 0, .58, .1); }, -.7);
  for (const i of [P[1], P[2], P[0], P[3]]) M.push(mzl(bG, i * 1.04 + Math.sin(i * .09) * 3.2, 0, 3.3)); g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [10, 10], anim: aim(tur, bG, -.7, .5)}; return g;
};
// Gannet: dart with swept gull wings and one jet, a long torpedo half sunk in its belly. 14 m
V.torpedo_plane = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'v');
  k.m(loft([{z: -5.6, w: 1.0, h: 1.0, y: 2.6, n: 3}, {z: -2, w: 1.7, h: 1.5, y: 2.5, n: 3}, {z: 2, w: 1.6, h: 1.5, y: 2.4, n: 3}, {z: 5, w: .9, h: .9, y: 2.25}, {z: 8.2, w: .05, h: .05, y: 2.0}], 16)); k.gs(loft([{z: .8, w: 1.0, h: .8, y: 3.05}, {z: 2.8, w: .95, h: .8, y: 2.9}, {z: 4.8, w: .3, h: .2, y: 2.6}], 12)); k.l(loft([{z: -2, w: 1.78, h: .18, y: 2.45, n: 3}, {z: 2, w: 1.68, h: .18, y: 2.35, n: 3}, {z: 5, w: .96, h: .14, y: 2.2}], 14));
  for (const s of [-1, 1]) { k.d(plan([[s * .5, 2.6], [s * 3.3, .4], [s * 3.3, -2.2], [s * .5, -2.4]], .32, .08), 0, 2.5, 0, 0, 0, s * .28); k.m(plan([[s * 3.0, .7], [s * 7.0, -3.4], [s * 7.2, -4.6], [s * 3.0, -2.2]], .3, .08), 0, 4.2, 0, 0, 0, s * -.24); k.l(plan([[s * 3.0, .8], [s * 7.05, -3.35], [s * 6.9, -3.6], [s * 3.0, .25]], .34, .02), 0, 4.18, 0, 0, 0, s * -.24); k.m(side([[-3.4, 0], [-5.5, 2.2], [-6.6, 2.2], [-5.6, -.1]], .2, .05), s * .42, 2.6, 0, 0, 0, s * -.4); }
  k.d(turnZ([[0, 0], [.62, 0], [.7, .5], [.62, 1.2], [0, 1.2]], 14), 0, 2.6, -6.5); k.g(turnZ([[0, 0], [.46, 0], [.4, .1], [0, .1]], 14), 0, 2.6, -6.58);
  k.d(turnZ([[0, 0], [.3, .3], [.4, 1.2], [.4, 6.0], [.24, 6.8], [0, 7.1]], 8), 0, 1.35, -3.5); k.g(ringZ(.42, .05, 8), 0, 1.35, 2.0); k.g(ringZ(.42, .05, 8), 0, 1.35, -1.6); spin(3, a => k.l(bx(.05, 1.2, .6, .01), 0, 1.35, -3.0, 0, 0, a)); k.end();
  const m = mzl(b, 0, 1.3, 4.0, 'torpedo'); g.userData = {refLen: 14, muzzle: m, muzzles: [m], anim: t => { b.position.y = Math.sin(t * 1.4) * .08; b.rotation.z = Math.sin(t) * .015; }}; return g;
};

const fp = id => `Footprint ${DEFS[id].footprint.join('×')}`, d = (id, tier, label, a, v) => ({id, cat: 'Naval defences', tier, label, a: {name: a[0], role: a[1], stats: a[2], size: fp(id), build: A[id]}, v: {name: v[0], role: v[1], stats: v[2], size: fp(id), build: V[id]}});
export const GUNS = [
  d('depth_cannon', 1, 'Depth charge cannon', ['Plunge drum thrower', 'Stands on the shore and throws drums of explosive on submarines. Has its own sonar.', [3, 0, 2, 2]], ['Gaff charge slinger', 'Stands on the shore and slings caged charges on submarines. Has its own sonar.', [2, 0, 2, 3]]),
  d('heavy_depth_cannon', 2, 'Heavy depth cannon', ['Undertow twin thrower', 'Long reach against submarines: reaches further than a missile submarine. Far-reaching sonar.', [4, 0, 4, 1]], ['Maw four-tube thrower', 'Long reach against submarines: reaches further than a missile submarine. Far-reaching sonar.', [3, 0, 4, 2]])
];
export const PLANES = [{id: 'torpedo_plane', cat: 'Aircraft', tier: 1, label: 'Torpedo plane',
  a: wrap('torpedo_plane', {name: 'Diver torpedo plane', role: 'Stout twin-engine jet with one heavy torpedo against ships and submarines.', stats: [2, 3, 2, 2], size: '14 m long', build: A.torpedo_plane}, 'a'), v: wrap('torpedo_plane', {name: 'Gannet torpedo dart', role: 'Fast gull-winged jet with one long torpedo against ships and submarines.', stats: [1, 4, 2, 3], size: '14 m long', build: V.torpedo_plane}, 'v')}];
