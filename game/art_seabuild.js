// NAVY, round 9, both factions: tier 2 engineer ship, engineer submarine and hunter submarine, tier 3 bombardment ship, tier 4 strategic missile submarine.
// Lifting arms are turrets: they swing to the building site, nanos[0] is where the build beam starts. Everything clears the doors in factory_bays.js.
import {Kit, sub, mir, spin, mzl, G, sph, loft, side, plan, bx, slab, turn, turnZ, tubeX, tubeY, ring, ringZ, bar, rod, hose, horn, gun, tubeZ, prism, HP} from './art_kit.js';
import {wrap} from './land5_tags.js';
const A = {}, V = {};
const lamp = (k, x, y, z) => { k.d(bx(.5, .42, .4, .06), x, y, z); k.g(bx(.36, .28, .06, .02), x, y, z + .22); };
const bob = (b, t, a = 1) => { b.position.y = Math.sin(t * .8) * .12 * a; b.rotation.z = Math.sin(t * .55) * .012 * a; b.rotation.x = Math.sin(t * .47) * .006 * a; };

// Argan lifting arm: turntable, slab counterweight, two-part box jib, ring emitter head looking down
function jib(par, x, y, z, s) {
  const t = sub(par, 'a', x, y, z, k => {
    k.d(turn([[0, 0], [1.7 * s, 0], [1.7 * s, .35 * s], [1.35 * s, .55 * s], [0, .55 * s]], 20)); k.hz(ring(1.62 * s, .08 * s, 24), 0, .36 * s, 0);
    k.m(slab(2.3 * s, 2.7 * s, 1.5 * s, .4 * s, .1), 0, .5 * s, -.3 * s); k.l(slab(2.0 * s, 1.0 * s, 1.1 * s, .25 * s, .08), 0, .9 * s, -1.9 * s); k.gs(bx(.9 * s, .6 * s, .1, .03), -.55 * s, 1.5 * s, 1.08 * s);
    const P = [0, 2.0 * s, -.5 * s], Q = [0, 4.9 * s, 2.5 * s], R = [0, 3.5 * s, 6.7 * s];
    mir(m => { k.hz(bar([m * .5 * s, P[1], P[2]], [m * .36 * s, Q[1], Q[2]], .26 * s, .62 * s)); k.me(rod([m * .82 * s, 1.5 * s, .9 * s], [m * .55 * s, 3.75 * s, 1.35 * s], .13 * s)); });
    for (const u of [.3, .55, .8]) k.d(bx(.9 * s, .16 * s, .2 * s, .03), 0, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u);
    k.d(tubeX(.46 * s, 1.35 * s, 14), 0, Q[1], Q[2]); k.l(tubeX(.28 * s, 1.5 * s, 12), 0, Q[1], Q[2]); k.l(bar(Q, R, .5 * s, .6 * s)); k.hz(bar([0, 4.0 * s, 5.2 * s], [0, 3.76 * s, 5.9 * s], .56 * s, .66 * s));
    k.d(hose([[.3 * s, 4.9 * s, 2.2 * s], [.42 * s, 5.35 * s, 3.6 * s], [.3 * s, 4.3 * s, 5.6 * s], [.1 * s, 3.5 * s, 6.6 * s]], .09 * s));
    k.d(tubeX(.36 * s, .8 * s, 12), 0, R[1], R[2]); k.m(turn([[0, 0], [.95 * s, 0], [.95 * s, .4 * s], [.5 * s, .8 * s], [0, .8 * s]], 14), 0, 2.45 * s, 6.8 * s); k.g(ring(.8 * s, .12 * s, 20), 0, 2.4 * s, 6.8 * s);
    spin(3, (a, sx, cz) => k.me(rod([sx * .75 * s, 2.45 * s, 6.8 * s + cz * .75 * s], [sx * .3 * s, 1.7 * s, 6.8 * s + cz * .3 * s], .09 * s, 6))); k.g(sph(.28 * s, 10, 8), 0, 1.75 * s, 6.8 * s);
  });
  return {t, tip: mzl(t, 0, 1.55 * s, 6.8 * s)};
}
// Cavex weaving arm: hexagon base, one swept horn like a sting, open claw around a hot emitter
function sting(par, x, y, z, s) {
  const t = sub(par, 'v', x, y, z, k => {
    k.d(turn([[0, 0], [1.6 * s, 0], [1.25 * s, .6 * s], [0, .6 * s]], 6)); k.g(ring(1.42 * s, .07 * s, 6), 0, .36 * s, 0); k.m(turn([[1.05 * s, .5 * s], [.8 * s, 1.5 * s], [.35 * s, 2.0 * s], [0, 2.0 * s]], 8));
    mir(m => k.l(side([[-2.0 * s, .7 * s], [-.4 * s, .7 * s], [.1 * s, 2.3 * s], [-.5 * s, 2.5 * s]], .22 * s, .05), m * .72 * s));
    k.m(horn([[0, 1.2 * s, -.3 * s, .78 * s], [0, 3.6 * s, -.9 * s, .6 * s], [0, 5.2 * s, 1.4 * s, .46 * s], [0, 4.7 * s, 4.4 * s, .36 * s], [0, 3.2 * s, 6.2 * s, .26 * s]], 8, 18));
    k.l(horn([[0, 2.6 * s, -1.6 * s, .1 * s], [0, 4.6 * s, -.9 * s, .24 * s], [0, 5.9 * s, 1.4 * s, .2 * s], [0, 5.3 * s, 4.2 * s, .06 * s]], 6, 12)); mir(m => k.g(bx(.05, .14 * s, 1.5 * s, .01), m * .43 * s, 5.15 * s, 2.5 * s, .1));
    k.d(sph(.46 * s, 10, 8), 0, 3.1 * s, 6.3 * s); spin(3, (a, sx, cz) => k.l(horn([[sx * .3 * s, 3.1 * s, 6.3 * s + cz * .3 * s, .17 * s], [sx * .95 * s, 2.5 * s, 6.5 * s + cz * .95 * s, .14 * s], [sx * .3 * s, 1.5 * s, 6.6 * s + cz * .3 * s, .04 * s]], 6, 8)), Math.PI);
    k.g(sph(.36 * s, 12, 8), 0, 2.25 * s, 6.5 * s); k.g(ring(.62 * s, .06 * s, 16), 0, 2.5 * s, 6.5 * s);
  });
  return {t, tip: mzl(t, 0, 1.9 * s, 6.5 * s)};
}

// Caisson: broad works barge with a high bow, bridge far forward, four standing legs and two heavy lifting arms. 28 m
A.adv_builder_boat = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a');
  k.m(loft([{z: -13.8, w: 8.6, h: 3.6, y: .3, n: 5, tb: .25}, {z: -6, w: 9.8, h: 3.8, y: .3, n: 5, tb: .3}, {z: 5.5, w: 9.6, h: 3.9, y: .35, n: 4.5, tb: .4}, {z: 11, w: 5.6, h: 4.3, y: .7, n: 3.4, tb: .6}, {z: 14, w: .6, h: 4.2, y: 1.1, n: 3, tb: .8}], 26));
  mir(s => { k.l(bar([s * 4.86, 1.55, -13], [s * 4.94, 1.65, 5.2], .16, .34)); k.l(bar([s * 4.9, 1.65, 5.2], [s * 2.9, 2.2, 10.9], .16, .34)); for (let i = 0; i < 5; i++) k.d(turn([[.2, -.16], [.5, -.16], [.5, .16], [.2, .16], [.2, -.16]], 12), s * (i ? 5.0 : 4.7), .55, -11.4 + i * 3.7, 0, 0, HP); });
  k.co(plan([[-4.2, -13.2], [4.2, -13.2], [4.5, -12.4], [4.5, 5.2], [3.4, 8.6], [-3.4, 8.6], [-4.5, 5.2], [-4.5, -12.4]], .3, .06), 0, 2.1);
  // bridge
  k.l(slab(6.2, 4.6, 1.7, .8, .12), 0, 2.35, 7.4); k.m(slab(4.6, 3.2, 1.5, .6, .1), 0, 4.0, 7.3); k.gs(bx(4.0, .62, .12, .03), 0, 4.85, 8.93); mir(s => k.gs(bx(.12, .62, 2.0, .03), s * 2.32, 4.85, 7.3)); k.l(slab(5.2, 3.7, .26, .6, .06), 0, 5.5, 7.4); k.hz(bx(4.6, .24, .08, .02), 0, 3.5, 9.74);
  mir(s => { lamp(k, s * 1.7, 5.98, 8.9); lamp(k, s * .6, 5.98, 8.9); }); k.d(rod([1.4, 5.7, 6.4], [1.4, 8.4, 6.4], .09)); k.me(rod([.7, 7.5, 6.4], [2.1, 7.5, 6.4], .05, 6)); k.rg(sph(.15, 8, 6), 1.4, 8.45, 6.4);
  // four legs that stand on the sea floor while working
  for (const z of [-7.0, 3.6]) mir(s => { k.d(slab(1.5, 1.5, 1.0, .3, .06), s * 3.85, 2.3, z); k.me(tubeY(.38, 5.0, 10), s * 3.85, 3.0, z); k.hz(tubeY(.43, .5, 10), s * 3.85, 4.5, z); k.l(tubeY(.48, .22, 10), s * 3.85, 5.5, z); });
  // material on deck
  k.hz(slab(1.7, 1.5, 1.1, .15, .05), -3.2, 2.4, -3.2); k.l(slab(1.7, 1.5, 1.1, .15, .05), -3.2, 2.4, -5.0); mir(s => k.d(bx(1.76, .14, .16, .02), -3.2, 3.52, -4.1 + s * .95)); for (const [x, y] of [[2.6, 2.65], [3.2, 2.65], [3.8, 2.65], [2.9, 3.15], [3.5, 3.15]]) k.me(turnZ([[.14, 0], [.28, 0], [.28, 3.6], [.14, 3.6]], 10), x, y, -5.6);
  k.d(turn([[0, 0], [1.5, 0], [1.5, .1], [0, .1]], 20), 0, 2.36, -5.2); k.g(ring(1.2, .09, 20), 0, 2.48, -5.2); mir(s => { k.d(turn([[0, 0], [.55, 0], [.45, 1.7], [0, 1.7]], 10), s * 3.4, 2.35, -11.6); k.rg(sph(.13, 7, 5), s * 4.1, 2.5, -13); }); k.end();
  const c1 = jib(b, 0, 2.3, -3.2, .9), c2 = jib(b, 0, 2.3, -10.2, .82), rad = sub(b, 'a', -1.2, 5.75, 6.5, q => { q.d(tubeY(.1, .7, 8), 0, .35); q.l(bx(1.9, .3, .16, .04), 0, .8); });
  g.userData = {refLen: 28, muzzle: c1.tip, muzzles: [c1.tip, c2.tip], nano: c1.tip, nanos: [c1.tip, c2.tip], turret: c1.t, turrets: [c1.t, c2.t], anim: t => { bob(b, t); rad.rotation.y = t * 1.8; c1.t.rotation.y = Math.sin(t * .4) * .5; c2.t.rotation.y = Math.sin(t * .33 + 2) * .7; }}; return g;
};
// Orbweaver: knife-bowed centre hull carried between two floats on arched struts, a glowing loom pit and two sting arms. 27 m
V.adv_builder_boat = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'v');
  k.d(loft([{z: -12.6, w: 3.0, h: 2.6, y: .5, n: 3, tb: .4}, {z: -6, w: 4.6, h: 3.2, y: .5, n: 3, tb: .5}, {z: 4, w: 4.4, h: 3.2, y: .6, n: 3, tb: .6}, {z: 13.5, w: .14, h: 2.0, y: 1.3, n: 3, tb: .7}], 20));
  k.m(loft([{z: -12.2, w: 2.6, h: .8, y: 1.9, n: 4}, {z: -6, w: 4.7, h: .9, y: 2.1, n: 4}, {z: 5, w: 4.5, h: .9, y: 2.2, n: 4}, {z: 12.4, w: .5, h: .5, y: 2.1, n: 3}], 18));
  mir(s => { // floats and struts
    k.m2(loft([{z: -10.6, w: .7, h: 1.2, y: .3, n: 3, tb: .4}, {z: -7.5, w: 1.6, h: 2.1, y: .3, n: 3, tb: .5}, {z: 1.5, w: 1.5, h: 2.1, y: .35, n: 3, tb: .6}, {z: 8.6, w: .12, h: 1.3, y: .8, n: 3, tb: .6}], 16), s * 4.75);
    for (const z of [-6.6, .4]) k.m(horn([[s * 1.4, 1.9, z, .62], [s * 3.1, 3.0, z - .3, .5], [s * 4.7, 2.3, z - .5, .44], [s * 4.8, 1.0, z - .5, .5]], 8, 12)); k.l(bar([s * 5.52, .95, -8.6], [s * 5.5, 1.05, 1.6], .1, .22)); k.g(bx(.08, .16, 3.4, .01), s * 5.55, .5, -4.0);
    k.l(side([[-10.4, 1.1], [-8.4, 1.1], [-10.0, 4.0], [-10.9, 4.0]], .24, .05), s * 4.75); k.l(bar([s * 2.28, 2.45, -5.8], [s * 2.2, 2.55, 4.6], .12, .2)); k.d(turnZ([[0, 0], [.5, 0], [.62, .5], [.62, 1.8], [.45, 2.1], [0, 2.1]], 10), s * 4.75, 1.75, -7.6); k.g(turnZ([[0, 0], [.42, 0], [0, .1]], 10), s * 4.75, 1.75, -7.66);
  });
  k.m(loft([{z: 4.6, w: 2.6, h: 1.0, y: 2.8, n: 3, tt: .3}, {z: 6.4, w: 2.9, h: 1.9, y: 3.0, n: 3, tt: .35}, {z: 9.0, w: 1.9, h: 1.1, y: 2.7, n: 3, tt: .3}, {z: 10.4, w: .5, h: .4, y: 2.4, n: 3}], 16)); k.gs(loft([{z: 6.7, w: 2.88, h: 1.91, y: 2.97, n: 3, tt: .345}, {z: 9.0, w: 2.0, h: 1.2, y: 2.7, n: 3, tt: .3}, {z: 9.9, w: 1.1, h: .76, y: 2.51, n: 3, tt: .1}], 14)); k.l(side([[4.4, 3.2], [6.4, 3.8], [4.0, 5.6], [3.5, 5.6]], .2, .05)); k.rg(sph(.13, 7, 5), 0, 5.7, 3.75);
  k.l(turn([[1.5, 0], [2.0, 0], [2.0, .45], [1.7, .6], [1.5, .45], [1.5, 0]], 6), 0, 2.45, -3.9); k.d(turn([[0, 0], [1.55, 0], [1.55, .1], [0, .1]], 6), 0, 2.45, -3.9); k.g(ring(1.05, .1, 6), 0, 2.62, -3.9); k.g(turn([[0, 0], [.45, 0], [0, .7]], 6), 0, 2.55, -3.9); k.end();
  const c1 = sting(b, 0, 2.5, .9, 1), c2 = sting(b, 0, 2.25, -9.3, .84);
  g.userData = {refLen: 27, muzzle: c1.tip, muzzles: [c1.tip, c2.tip], nano: c1.tip, nanos: [c1.tip, c2.tip], turret: c1.t, turrets: [c1.t, c2.t], anim: t => { bob(b, t, .8); c1.t.rotation.y = Math.sin(t * .6) * .5; c2.t.rotation.y = Math.sin(t * .5 + 2) * .7; }}; return g;
};

// ---------- submarines ----------
// arm at the bow: shoulder, elbow, hand with an emitter; s = side
function reach(par, f, s, x, y, z, k0 = 1) {
  const t = sub(par, f, s * x, y, z, k => {
    const E = [s * 1.3 * k0, .1, 2.0 * k0], H = [s * .1, -.5 * k0, 4.5 * k0]; k.d(sph(.55 * k0, 12, 8)); k.d(sph(.42 * k0, 12, 8), ...E); k.hz(bar([0, 0, 0], E, .5 * k0, .6 * k0)); k.l(bar(E, H, .38 * k0, .46 * k0));
    k.d(sph(.34 * k0, 10, 8), ...H); mir(m => k.me(bar([H[0] + m * .2, H[1], H[2]], [H[0] + m * .5 * k0, H[1], H[2] + .7 * k0], .12, .2))); k.g(ringZ(.34 * k0, .07, 14), H[0], H[1], H[2] + .4 * k0); k.g(sph(.2 * k0, 10, 7), H[0], H[1], H[2] + .55 * k0);
  });
  return {t, tip: mzl(t, s * .1, -.5 * k0, 5.3 * k0)};
}
const xtail = (k, z, r, w = .2) => { for (let i = 0; i < 4; i++) k.m(prism([[-w / 2, .4], [w / 2, .4], [w / 2, r], [-w / 2, r]], 1.8, .05), 0, 0, z, 0, 0, Math.PI / 4 + i * HP); };
const screw = (b, f, x, y, z, r) => { sub(b, f, x, y, z, k => k.m(turnZ([[r * .92, -r * .45], [r * 1.08, -r * .4], [r * 1.14, r * .4], [r, r * .5], [r * .92, -r * .45]], 20))); return sub(b, f, x, y, z, k => { k.me(turnZ([[0, -r * .5], [r * .24, -r * .25], [r * .26, r * .4], [0, r * .5]], 10)); spin(5, a => k.br(bx(r * .3, r * .72, r * .1, .02), Math.sin(a) * r * .52, Math.cos(a) * r * .52, 0, 0, .5, -a)); }); };
// Anglerfish: thick double hull, big viewing dome under a lamp bar, two bow arms and a lifting arm on its back. 26 m
A.adv_builder_sub = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a'), st = [{z: -12.6, w: 1.4, h: 1.2}, {z: -9.6, w: 4.0, h: 3.3, n: 2.6}, {z: -5, w: 5.2, h: 4.0, n: 2.8}, {z: 6.4, w: 5.2, h: 4.0, n: 2.8}, {z: 9.2, w: 4.3, h: 3.6, n: 2.5}, {z: 10.2, w: 3.6, h: 3.2}];
  k.m(loft(st, 26)); for (const z of [-7.2, -1.2, 4.6]) k.sub(loft([{z: z - .3, w: 5.32, h: 4.12, n: 2.8}, {z: z + .3, w: 5.32, h: 4.12, n: 2.8}], 26));
  k.d(turnZ([[1.4, 0], [1.95, 0], [1.95, .5], [1.7, .7], [1.4, .7]], 24), 0, 0, 9.9); k.gs(sph(1.65, 22, 14), 0, 0, 10.5); for (const a of [-.6, 0, .6]) k.d(bar([Math.sin(a) * 1.7, -1.1, 10.4 + Math.cos(a) * 1.3], [Math.sin(a) * 1.7, 1.1, 10.4 + Math.cos(a) * 1.3], .12)); k.d(bx(1.0, .8, .6, .1), 0, -.5, 10.6);
  k.d(bx(4.6, .2, .24, .04), 0, 2.45, 8.8); mir(s => { k.d(rod([s * 1.6, 1.4, 8.6], [s * 1.6, 2.45, 8.8], .1, 6)); lamp(k, s * 2.0, 2.75, 8.95); lamp(k, s * .75, 2.75, 8.95); });
  mir(s => { // side tanks with yellow collars, planes, skids
    k.l(loft([{z: -8.4, w: .5, h: .6}, {z: -7.2, w: 1.7, h: 1.9, n: 2.6}, {z: 3.6, w: 1.7, h: 1.9, n: 2.6}, {z: 5.0, w: .5, h: .6}], 16), s * 3.05, -.6); for (const z of [-5.4, 1.8]) k.hz(loft([{z: z - .25, w: 1.82, h: 2.02, n: 2.6}, {z: z + .25, w: 1.82, h: 2.02, n: 2.6}], 16), s * 3.05, -.6);
    k.m2(plan([[s * 1.4, -9.2], [s * 4.3, -10.2], [s * 4.3, -11.6], [s * 1.2, -11.4]], .24, .06), 0, -.1); k.g(bx(.05, .16, 2.6, .01), s * 2.63, .65, 2.4); k.d(bar([s * 1.6, -2.05, -6.4], [s * 1.6, -2.05, 5.6], .3, .24)); });
  k.co(slab(3.3, 11.4, .26, .5, .05), 0, 1.9, -1.8); k.l(slab(1.9, 3.0, 1.7, .6, .14), 0, 2.0, 4.6); k.gs(bx(1.3, .4, .1, .02), 0, 3.2, 6.1); k.m(slab(2.1, 3.2, .22, .6, .05), 0, 3.7, 4.6); k.me(rod([.4, 3.8, 3.8], [.4, 5.2, 3.8], .07, 6)); k.rg(sph(.12, 7, 5), .4, 5.25, 3.8);
  mir(s => k.hz(slab(1.1, 1.4, .8, .1, .04), s * .85, 2.14, -6.4)); k.m2(side([[-8.6, 1.2], [-10.6, 3.6], [-12.0, 3.6], [-12.0, .5]], .3, .07)); k.end();
  const pr = [-1, 1].map(s => screw(b, 'a', s * 2.5, -.1, -12.0, 1.15)), arms = [-1, 1].map(s => reach(b, 'a', s, 2.1, -.7, 8.2, .95)), top = jib(b, 0, 2.1, -3.4, .62);
  g.userData = {refLen: 26, muzzle: top.tip, muzzles: [top.tip, ...arms.map(a => a.tip)], nano: top.tip, nanos: [top.tip, ...arms.map(a => a.tip)], turret: top.t, turrets: [top.t], anim: t => { bob(b, t, 1.5); pr.forEach((p, i) => { p.rotation.z = (i ? -5 : 5) * t; }); top.t.rotation.y = Math.sin(t * .4) * .6; arms.forEach((a, i) => { a.t.rotation.y = (i ? 1 : -1) * Math.sin(t * .9) * .14; a.t.rotation.x = Math.sin(t * 1.2 + i) * .1; }); }}; return g;
};
// Weftmaw: broad ray body with an open jaw of two emitter horns, spinning loom core in its back and a sting arm. 25 m
V.adv_builder_sub = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'v');
  k.d(loft([{z: -12.4, w: 1.2, h: .8}, {z: -8.6, w: 4.2, h: 2.5, n: 2.6, tt: .2}, {z: -1, w: 5.8, h: 3.5, n: 2.6, tt: .25}, {z: 4.6, w: 5.0, h: 3.1, n: 2.6, tt: .2}, {z: 7.8, w: 2.6, h: 1.9}, {z: 8.8, w: .8, h: .8}], 24)); k.m(loft([{z: -10.4, w: 1.2, h: .5, y: 1.0, n: 4}, {z: -6, w: 3.4, h: .9, y: 1.35, n: 4}, {z: 3.6, w: 3.4, h: .9, y: 1.45, n: 4}, {z: 7.0, w: 1.2, h: .4, y: 1.0, n: 4}], 16));
  mir(s => { // wing roots and floats, jaw horns
    k.m(plan([[s * 1.8, 3.6], [s * 5.4, 1.2], [s * 5.4, -.6], [s * 1.8, -1.2]], .6, .14), 0, -.4); k.m(plan([[s * 1.8, -5.0], [s * 5.4, -5.6], [s * 5.4, -7.2], [s * 1.6, -8.0]], .5, .12), 0, -.35);
    k.m2(loft([{z: -9.8, w: .3, h: .3}, {z: -7.6, w: 1.7, h: 1.8, n: 2.6}, {z: 1.8, w: 1.8, h: 1.9, n: 2.6}, {z: 4.6, w: .3, h: .4}], 16), s * 5.7, -.1); for (const z of [-5.4, 0]) k.l(loft([{z: z - .22, w: 1.92, h: 2.0, n: 2.6}, {z: z + .22, w: 1.92, h: 2.0, n: 2.6}], 16), s * 5.7, -.1); k.g(bx(.07, .16, 3.2, .01), s * 6.62, .1, -2.7);
    k.m(horn([[s * 1.7, -.2, 5.8, .8], [s * 3.4, -.3, 8.4, .62], [s * 3.0, -.4, 11.0, .4], [s * 1.5, -.5, 12.3, .16]], 8, 14)); k.l(horn([[s * 2.6, .5, 6.2, .1], [s * 3.9, .3, 8.6, .26], [s * 3.4, .1, 10.8, .1]], 6, 10)); k.g(sph(.34, 10, 8), s * 1.35, -.5, 12.45); k.g(ringZ(.5, .07, 14), s * 1.85, -.45, 11.95, 0, -s * .7);
    k.l(side([[-9.6, .6], [-7.8, .8], [-10.2, 3.2], [-11.2, 3.2]], .22, .05), s * 1.5); k.g(bx(.06, .14, 2.4, .01), s * 1.72, 1.55, 3.2); });
  k.gs(sph(1, 20, 12).scale(1.15, .72, 1.9), 0, 1.25, 4.9); for (const z of [4.2, 5.6]) k.d(ringZ(1.0, .08, 20), 0, 1.15, z); k.l(turn([[1.2, 0], [1.6, 0], [1.6, .4], [1.35, .55], [1.2, .4], [1.2, 0]], 6), 0, 1.65, .6); k.end();
  const core = sub(b, 'v', 0, 1.9, .6, q => { q.g(ring(.85, .1, 6)); q.g(turn([[0, 0], [.4, 0], [0, .6]], 6)); }), pr = [-1, 1].map(s => screw(b, 'v', s * 5.7, -.1, -9.8, 1.0)), top = sting(b, 0, 1.7, -4.4, .62), tips = [-1, 1].map(s => mzl(b, s * 1.3, -.5, 12.8));
  g.userData = {refLen: 25, muzzle: top.tip, muzzles: [top.tip, ...tips], nano: top.tip, nanos: [top.tip, ...tips], turret: top.t, turrets: [top.t], anim: t => { bob(b, t, 1.5); core.rotation.y = t * 1.6; pr.forEach((p, i) => { p.rotation.z = (i ? -7 : 7) * t; }); top.t.rotation.y = Math.sin(t * .6) * .6; }}; return g;
};

// ---------- tier 2: hunter submarines, slim and fast, torpedoes only ----------
// Pikestaff: long slim hull with a blunt sonar nose, four torpedo tubes in cheek pods and a sail with swept planes. 25 m
A.hunter_sub = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a');
  k.sub(loft([{z: -12.2, w: .5, h: .5}, {z: -9, w: 1.7, h: 1.7}, {z: -4, w: 2.8, h: 2.7, n: 2.4}, {z: 7.6, w: 2.8, h: 2.7, n: 2.4}, {z: 10.6, w: 2.4, h: 2.3}], 22)); k.l(loft([{z: 10.5, w: 2.42, h: 2.32}, {z: 11.9, w: 1.9, h: 1.8}, {z: 12.6, w: .7, h: .7}], 20)); k.g(ringZ(1.2, .06, 22), 0, 0, 10.5); for (const z of [-3.6, 6.8]) k.m(loft([{z: z - .2, w: 2.92, h: 2.82, n: 2.4}, {z: z + .2, w: 2.92, h: 2.82, n: 2.4}], 22));
  mir(s => { k.m(loft([{z: -.6, w: .3, h: .5}, {z: 1.4, w: 1.1, h: 1.7, n: 3}, {z: 8.0, w: 1.1, h: 1.7, n: 3}, {z: 9.0, w: .9, h: 1.4, n: 3}], 14), s * 1.65, -.15); for (const y of [-.55, .25]) { k.d(turnZ([[0, 0], [.33, 0], [.33, .14], [0, .14]], 12), s * 1.65, y, 8.95); k.g(ringZ(.35, .04, 12), s * 1.65, y, 9.1); } k.hz(bx(.06, .9, .3, .01), s * 2.21, -.15, 6.8); k.m(plan([[s * .3, 3.6], [s * 2.3, 2.4], [s * 2.3, 1.5], [s * .3, 1.7]], .18, .05), 0, 2.3); k.g(bx(.05, .12, 2.2, .01), s * 1.42, .5, -1.6); });
  k.m2(plan([[-.5, 3.0], [0, 4.6], [.5, 3.0], [.36, -.2], [-.36, -.2]], 1.9, .14), 0, 1.2); k.m(plan([[-.54, 3.0], [0, 4.66], [.54, 3.0], [.4, -.26], [-.4, -.26]], .26, .05), 0, 2.9); k.d(rod([0, 3.1, 1.4], [0, 4.6, 1.4], .09)); k.me(rod([.12, 3.1, .7], [.12, 4.2, .7], .05, 6)); xtail(k, -9.4, 2.0); k.end();
  const pr = screw(b, 'a', 0, 0, -12.0, .85), M = [-1, 1].flatMap(s => [.25, -.55].map(y => mzl(b, s * 1.65, y, 9.4, 'torpedo')));
  g.userData = {refLen: 25, muzzle: M[0], muzzles: M, anim: t => { bob(b, t, 1.3); pr.rotation.z = t * 8; }}; return g;
};
// Eelwhip: thin needle between two raked torpedo blades, a crest instead of a tower and a forked tail. 25 m
V.hunter_sub = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'v');
  k.d(loft([{z: -12, w: .7, h: .5}, {z: -6, w: 2.0, h: 1.9, n: 2.6}, {z: 3, w: 2.5, h: 2.3, n: 2.6}, {z: 9, w: 1.7, h: 1.5, n: 2.6}, {z: 13, w: .2, h: .3}], 20)); k.m(loft([{z: -8, w: .6, h: .5, y: .8, n: 4}, {z: -2, w: 1.7, h: .7, y: .9, n: 4}, {z: 6, w: 1.5, h: .7, y: .85, n: 4}, {z: 10.6, w: .4, h: .3, y: .45, n: 4}], 14));
  mir(s => { k.m(plan([[s * .8, 5.0], [s * 3.2, .6], [s * 3.2, -2.6], [s * .8, -1.6]], .34, .09), 0, -.2); k.m2(loft([{z: -5.4, w: .2, h: .3}, {z: -3.6, w: .95, h: 1.3, n: 2.8}, {z: 3.4, w: 1.0, h: 1.4, n: 2.8}, {z: 5.4, w: .7, h: 1.0, n: 2.8}], 12), s * 3.4, -.2); k.l(side([[-4.4, .4], [3.2, .5], [5.0, .2], [3.0, .75], [-4.2, .7]], .2, .03), s * 3.4); for (const y of [-.45, .1]) { k.d(turnZ([[0, 0], [.27, 0], [.27, .14], [0, .14]], 6), s * 3.4, y, 5.36); k.g(ringZ(.28, .04, 6), s * 3.4, y, 5.5); }
    k.m(plan([[s * .3, -8.2], [s * 2.6, -11.6], [s * 2.8, -13.0], [s * .3, -10.8]], .24, .06), 0, .1); k.g(bx(.05, .12, 3.0, .01), s * 1.24, .25, 1.6); });
  k.l(side([[-3.4, 1.0], [2.8, 1.1], [.6, 2.3], [-2.0, 3.1], [-3.6, 3.1]], .4, .08)); k.gs(bx(.46, .3, .9, .06), 0, 1.75, 1.0); k.rg(sph(.11, 7, 5), 0, 3.2, -2.9); k.end();
  const pr = [-1, 1].map(s => screw(b, 'v', s * .85, 0, -11.4, .6)), M = [-1, 1].flatMap(s => [.1, -.45].map(y => mzl(b, s * 3.4, y, 5.8, 'torpedo')));
  g.userData = {refLen: 25, muzzle: M[0], muzzles: M, anim: t => { bob(b, t, 1.3); pr.forEach((p, i) => { p.rotation.z = (i ? -10 : 10) * t; }); }}; return g;
};
// ---------- tier 3: bombardment ships. One giant gun, folding side floats that steady the hull while it fires (unfold) ----------
const floats = (g, f, list, fn) => { const P = list.map(([s, z]) => [sub(g, f, s * 4.1, 2.0, z, k => fn(k, s)), s]), set = q => { for (const [o, s] of P) o.rotation.z = s * (1 - q) * 1.5; }; set(0); return set; };
// Breakwater: low broad monitor with armoured bulges, a round gun house forward and a tall range tower aft. 40 m
A.artillery_ship = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a');
  k.m(loft([{z: -19.8, w: 6.4, h: 3.8, y: .2, n: 4, tb: .4}, {z: -13, w: 10.6, h: 4.4, y: .1, n: 4.5, tb: .4}, {z: 6, w: 11.4, h: 4.4, y: .1, n: 4.5, tb: .4}, {z: 14, w: 7.4, h: 4.6, y: .3, n: 3.6, tb: .6}, {z: 20, w: .6, h: 4.4, y: .9, n: 3, tb: .8}], 26));
  mir(s => { k.m2(loft([{z: -14, w: .6, h: 1.0}, {z: -10, w: 2.2, h: 2.2, n: 3}, {z: 8, w: 2.2, h: 2.2, n: 3}, {z: 12.5, w: .4, h: .8}], 14), s * 5.4, .1); k.l(bar([s * 5.0, 2.2, -14], [s * 5.4, 2.2, 6], .2, .34)); k.l(bar([s * 5.4, 2.2, 6], [s * 3.6, 2.5, 13.8], .2, .34)); k.g(bx(.08, .16, 4, .01), s * 6.5, .7, -2); });
  k.co(plan([[-3.6, -18.6], [3.6, -18.6], [5.0, -13], [5.3, 6], [3.4, 13.6], [1.4, 16.6], [-1.4, 16.6], [-3.4, 13.6], [-5.3, 6], [-5.0, -13]], .3, .06), 0, 2.05); k.hz(ring(4.7, .12, 32), 0, 2.4, 2.5);
  k.l(slab(6.4, 6.6, 2.2, 1.0, .14), 0, 2.3, -12.2); k.m(slab(4.4, 4.6, 2.6, .8, .12), 0, 4.5, -12.4); k.l(slab(3.2, 3.2, 2.8, .7, .12), 0, 7.1, -12.6); k.gs(bx(3.0, .6, .12, .03), 0, 6.3, -10.06); k.gs(bx(2.3, .5, .12, .03), 0, 9.1, -11.0); k.m(slab(3.8, 3.8, .3, .8, .06), 0, 9.9, -12.6); k.d(tubeX(.5, 5.4, 14), 0, 10.9, -12.6); mir(s => { k.l(tubeX(.62, .5, 14), s * 2.6, 10.9, -12.6); k.g(turnZ([[0, 0], [.36, 0], [0, .06]], 12), s * 2.6, 10.9, -12.0); }); k.d(rod([0, 10.2, -13.6], [0, 13.6, -13.6], .1)); k.rg(sph(.17, 8, 6), 0, 13.7, -13.6);
  k.d(turn([[0, 0], [1.0, 0], [.8, 3.2], [0, 3.2]], 12), 0, 2.3, -16.6); for (const [x, z] of [[-3.4, -7.4], [3.4, -7.4]]) { k.d(slab(1.6, 2.2, 1.2, .2, .06), x, 2.35, z); k.hz(bx(1.64, .2, 2.24, .03), x, 3.3, z); } k.end();
  const set = floats(b, 'a', [[-1, -8.5], [1, -8.5], [-1, 8.5], [1, 8.5]], (q, s) => { q.hz(bar([0, 0, 0], [s * 5.0, -.6, 0], .5, .6)); q.d(sph(.5, 10, 8)); q.l(loft([{z: -2.2, w: .3, h: .3}, {z: -1.4, w: 1.3, h: 1.2}, {z: 1.4, w: 1.3, h: 1.2}, {z: 2.2, w: .3, h: .3}], 12), s * 5.2, -1.3); });
  const t = sub(b, 'a', 0, 2.4, 2.5, q => { q.d(turn([[0, 0], [4.4, 0], [4.4, .5], [3.9, .8], [0, .8]], 28)); mir(s => { q.m(side([[-4.6, .7], [3.4, .7], [2.6, 3.6], [.6, 4.6], [-3.4, 4.4], [-4.8, 2.6]], 1.5, .16), s * 2.4); q.l(side([[-3.6, 1.2], [1.8, 1.2], [1.2, 3.2], [-3.2, 3.4]], .2, .06), s * 3.2); q.d(tubeX(.8, .5, 14), s * 3.3, 3.0, 0); }); q.m2(slab(3.4, 3.2, 2.4, .5, .1), 0, .7, -3.6); });
  const bG = sub(t, 'a', 0, 3.0, 0, q => { q.d(tubeX(1.0, 3.2, 16)); q.m(bx(2.7, 2.5, 5.0, .4), 0, 0, -1.4); q.me(gun(23, .78, {seg: 16})); q.l(turnZ([[0, 0], [1.35, 0], [1.35, 3.8], [1.15, 4.2], [0, 4.2]], 16), 0, 0, 1.0); q.l(turnZ([[.8, 0], [1.1, .1], [1.1, 1.0], [.8, 1.1]], 16), 0, 0, 11); mir(s => q.d(tubeZ(.26, 8), s * .95, 1.05, -1)); });
  g.userData = {refLen: 40, muzzle: mzl(bG, 0, 0, 23.2, 'shell'), turret: t, barrel: bG, recoil: 2.2, unfold: set, anim: T => { bob(b, T, .7); const q = Math.min(1, Math.max(0, 1.2 * Math.sin(T * .5) + .5)); set(q); t.rotation.y = Math.sin(T * .3) * .3; bG.rotation.x = -.5 * q; }}; return g;
};
// Longsting: arrow hull between two outer blades, an open twin-rail lance held in a horned cradle. 40 m
V.artillery_ship = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'v');
  k.d(loft([{z: -19.4, w: 4.4, h: 3.0, y: .4, n: 3, tb: .4}, {z: -10, w: 6.6, h: 3.9, y: .3, n: 3, tb: .5}, {z: 5, w: 6.2, h: 4.0, y: .4, n: 3, tb: .6}, {z: 20, w: .16, h: 2.6, y: 1.4, n: 3, tb: .8}], 22)); k.m(loft([{z: -19, w: 4.0, h: .9, y: 2.0, n: 4}, {z: -10, w: 6.8, h: 1.0, y: 2.3, n: 4}, {z: 6, w: 6.4, h: 1.0, y: 2.4, n: 4}, {z: 18.6, w: .6, h: .6, y: 2.6, n: 3}], 18));
  mir(s => { k.m2(loft([{z: -18, w: .8, h: 1.6, y: .4, n: 3}, {z: -12, w: 1.8, h: 2.6, y: .3, n: 3, tb: .5}, {z: 0, w: 1.7, h: 2.6, y: .4, n: 3, tb: .5}, {z: 11, w: .14, h: 1.6, y: .9, n: 3}], 16), s * 6.2); for (const z of [-11.5, -1.5]) k.m(plan([[s * 2.4, z + 1.8], [s * 6.0, z + .5], [s * 6.0, z - 1.4], [s * 2.4, z - 2.0]], .6, .12), 0, 1.4); k.l(bar([s * 7.08, 1.0, -14], [s * 7.05, 1.2, 2], .12, .26)); k.g(bx(.08, .18, 4.4, .01), s * 7.1, .5, -6); k.l(side([[-17.8, 1.4], [-14.8, 1.4], [-17.4, 6.4], [-18.8, 6.4]], .3, .06), s * 6.2); });
  k.m(loft([{z: -18.4, w: 1.6, h: 1.4, y: 3.2, n: 3}, {z: -14.6, w: 3.8, h: 3.4, y: 4.0, n: 3, tt: .4}, {z: -11, w: 3.4, h: 3.0, y: 3.9, n: 3, tt: .4}, {z: -9, w: 1.2, h: 1.0, y: 3.2, n: 3}], 16)); k.gs(loft([{z: -12.8, w: 3.74, h: 3.34, y: 3.95, n: 3, tt: .395}, {z: -11, w: 3.54, h: 3.14, y: 3.9, n: 3, tt: .395}, {z: -9.6, w: 2.04, h: 1.76, y: 3.42, n: 3, tt: .12}], 12)); k.l(side([[-17, 4.2], [-13.4, 5.2], [-16.6, 9.0], [-17.8, 9.0]], .3, .06)); k.rg(sph(.17, 8, 6), 0, 9.2, -17.2); k.g(ring(3.7, .1, 6), 0, 2.98, 1.0); k.end();
  const set = floats(b, 'v', [[-1, -6.4], [1, -6.4], [-1, 6.0], [1, 6.0]], (q, s) => { q.m(horn([[0, 0, 0, .5], [s * 3.4, .9, 0, .42], [s * 6.4, -.4, 0, .24]], 8, 10)); q.l(plan([[s * 5.4, -1.5], [s * 7.0, -.3], [s * 7.0, .5], [s * 5.4, 2.4]], .5, .1), 0, -1.0); q.g(sph(.26, 8, 6), s * 6.3, -.2, 0); });
  const t = sub(b, 'v', 0, 2.8, 1.0, q => { q.d(turn([[0, 0], [3.5, 0], [2.8, .8], [0, .8]], 6)); mir(s => { q.m(horn([[s * 2.2, .5, -1.8, .8], [s * 2.9, 2.6, -1.2, .7], [s * 2.2, 5.0, .4, .5], [s * 1.7, 6.4, 2.6, .12]], 8, 14)); q.l(side([[-4.6, .7], [-1.4, .7], [-1.0, 3.0], [-3.6, 4.2]], .4, .08), s * 1.5); }); q.g(turn([[0, 0], [1.0, 0], [.4, .8], [0, .8]], 6), 0, .8, -2.6); });
  const bG = sub(t, 'v', 0, 3.2, 0, q => { q.me(tubeX(.7, 4.6, 6)); q.d(turnZ([[0, 0], [1.2, .8], [1.7, 3.4], [1.1, 7], [0, 7]], 6), 0, 0, -4.4); mir(s => { q.d(side([[1, -.8], [20, -.3], [23, .05], [20, .45], [1, .9]], .4, .08), s * .62); q.l(side([[1.6, .7], [13, .42], [14, .62], [1.6, 1.2]], .3, .05), s * .64); }); q.g(tubeZ(.2, 20), 0, 0, 1.6); for (let i = 0; i < 5; i++) q[i % 2 ? 'l' : 'm'](turnZ([[.9, 0], [1.5 - i * .07, .1], [1.5 - i * .07, .7], [.9, .8]], 6), 0, 0, 3.4 + i * 3.7); });
  g.userData = {refLen: 40, muzzle: mzl(bG, 0, 0, 23, 'shell'), turret: t, barrel: bG, recoil: 1.8, unfold: set, anim: T => { bob(b, T, .7); const q = Math.min(1, Math.max(0, 1.2 * Math.sin(T * .5) + .5)); set(q); t.rotation.y = Math.sin(T * .3) * .3; bG.rotation.x = -.5 * q; }}; return g;
};
// ---------- tier 4: strategic missile submarines. Two launch wells whose lids open before a launch (openDoors, as in the silo) ----------
const well = (k, x, y, z, r) => { k.d(turn([[0, 0], [r, 0], [r, .5], [r * .86, .5], [r * .82, .1], [0, .1]], 20), x, y, z); k.rg(ring(r * .93, .07, 20), x, y + .5, z); };
const warhead = (par, f, x, y, z, r) => sub(par, f, x, y, z, k => { k.wh(turn([[0, 0], [r * .62, 0], [r * .62, .5], [r * .4, 1.3], [0, 2.0]], 14)); k.red(turn([[r * .63, .1], [r * .65, .1], [r * .65, .4], [r * .63, .4]], 14)); });
// Fathom Vault: fat smooth whale of a boat with a square vault on its back, a low sail far aft and one ducted screw. 44 m
A.nuclear_sub = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a');
  k.sub(loft([{z: -21, w: 1.2, h: 1.2}, {z: -17, w: 4.4, h: 3.8, n: 2.4}, {z: -10, w: 8.4, h: 6.0, n: 2.7}, {z: 12, w: 8.4, h: 6.0, n: 2.7}, {z: 18.4, w: 6.4, h: 4.6, n: 2.4}, {z: 21.4, w: 3.2, h: 2.4}, {z: 22.4, w: .5, h: .4}], 28)); for (const z of [-11.4, 13.2]) k.l(loft([{z: z - .3, w: 8.5, h: 6.1, n: 2.7}, {z: z + .3, w: 8.4, h: 6.0, n: 2.7}], 28));
  k.m(side([[-8.6, 2.4], [-7.0, 4.1], [11.0, 4.1], [12.8, 2.4]], 6.0, .4)); k.co(slab(5.2, 17, .2, .8, .05), 0, 4.05, 2); mir(s => { k.hz(bx(.16, .08, 15.6, .01), s * 2.75, 4.28, 2); k.g(bx(.08, .2, 6, .01), s * 4.2, .8, 2); k.m(plan([[s * 3.4, 15.8], [s * 7.0, 14.4], [s * 7.0, 12.8], [s * 3.8, 12.6]], .34, .1), 0, .5); k.m(plan([[s * 1.4, -16], [s * 6.0, -18], [s * 6.0, -20], [s * 1.0, -19.6]], .36, .1), 0, 0); k.d(turnZ([[0, 0], [.42, 0], [.42, .14], [0, .14]], 14), s * 1.5, -.5, 20.3, .1, s * .5); });
  well(k, 0, 4.2, 7.2, 1.9); well(k, 0, 4.2, -.8, 1.9); k.m(slab(2.4, 5.4, 2.6, .9, .2), 0, 3.2, -11.6); k.l(slab(2.6, 5.6, .3, 1.0, .06), 0, 5.8, -11.6); k.gs(bx(1.7, .4, .1, .02), 0, 5.4, -8.86); k.d(rod([.4, 6, -12.4], [.4, 8.6, -12.4], .12)); k.rg(sph(.14, 8, 6), .4, 8.7, -12.4); k.m(side([[-16.4, 1.4], [-18.6, 5.2], [-20.4, 5.2], [-20.2, .4]], .4, .1)); k.end();
  for (const z of [7.2, -.8]) warhead(b, 'a', 0, 2.5, z, 1.9);
  const lids = [7.2, -.8].flatMap(z => [-1, 1].map(s => [sub(b, 'a', s * 2.0, 4.72, z, q => { q.m(slab(2.0, 4.2, .34, .3, .06), -s * 1.0, 0, 0); q.hz(bx(.24, .06, 3.6, .01), -s * .3, .36, 0); q.d(tubeZ(.2, 3.4, 8), 0, .1, -1.7); }), s])), doors = o => { for (const [l, s] of lids) l.rotation.z = -s * o * 1.75; }; doors(0);
  const pr = screw(b, 'a', 0, 0, -21.6, 1.9), M = [mzl(b, 0, 5, 7.2, 'nuke'), mzl(b, -1.6, -.5, 21, 'torpedo'), mzl(b, 1.6, -.5, 21, 'torpedo')];
  g.userData = {refLen: 44, muzzle: M[0], muzzles: M, openDoors: doors, anim: t => { bob(b, t, 1.2); pr.rotation.z = t * 3; }}; return g;
};
// Blackbloom: flat dark leaf with a raised spine, two wells closed by six petals each and trailing tail blades. 44 m
V.nuclear_sub = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'v');
  k.d(loft([{z: -20, w: 2.0, h: 1.0}, {z: -12, w: 8.6, h: 3.4, n: 2.3, tt: .2}, {z: 1, w: 13.4, h: 5.0, n: 2.2, tt: .25}, {z: 12, w: 9.6, h: 4.0, n: 2.3, tt: .2}, {z: 20, w: 3.0, h: 1.8}, {z: 22.4, w: .5, h: .4}], 30)); k.m(loft([{z: -15, w: 1.4, h: .8, y: 1.2, n: 4}, {z: -8, w: 5.0, h: 1.8, y: 1.9, n: 3.4}, {z: 9, w: 5.4, h: 2.0, y: 2.1, n: 3.4}, {z: 16.4, w: 1.6, h: .6, y: 1.4, n: 4}], 18));
  mir(s => { k.l(horn([[s * 1.2, .4, 20.6, .1], [s * 5.2, .9, 11, .3], [s * 6.7, .9, 1, .34], [s * 4.4, .7, -11, .24], [s * 1.6, .3, -18, .08]], 6, 22)); k.m2(plan([[s * 5.2, 2.6], [s * 9.6, -4.2], [s * 9.2, -7.4], [s * 5.0, -5.4]], .5, .12), 0, -.3); k.m(side([[-14.6, .8], [-11.8, 1.2], [-17.4, 5.4], [-19.6, 5.6]], .4, .08), s * 2.6); k.g(bx(.1, .12, 5, .01), s * 3.4, 2.0, 1, 0, 0, -s * .6); k.d(turnZ([[0, 0], [.42, 0], [.42, .14], [0, .14]], 8), s * 1.0, -.1, 20.6, 0, s * .4); });
  well(k, 0, 2.9, 6.4, 1.9); well(k, 0, 2.7, -2.6, 1.9); k.m(loft([{z: -11.6, w: .8, h: 1.2, y: 3.0, n: 3}, {z: -9.6, w: 1.9, h: 2.4, y: 3.4, n: 3, tt: .4}, {z: -7.4, w: 1.4, h: 1.6, y: 3.2, n: 3, tt: .4}, {z: -6.2, w: .3, h: .4, y: 2.8}], 14)); k.gs(bx(.9, .36, .5, .08), 0, 4.0, -7.4); k.rg(sph(.14, 8, 6), 0, 4.8, -10.2); k.end();
  for (const [y, z] of [[1.2, 6.4], [1.0, -2.6]]) warhead(b, 'v', 0, y, z, 1.9);
  const lids = [[3.4, 6.4], [3.2, -2.6]].flatMap(([y, z]) => Array.from({length: 6}, (_, i) => { const a = i * Math.PI / 3, h = G(); h.position.set(0, y, z); h.rotation.y = a; b.add(h); return sub(h, 'v', 0, 0, 2.05, q => { q[i % 2 ? 'm' : 'm2'](plan([[-1.05, 0], [1.05, 0], [0, -2.0]], .3, .06)); q.l(bx(.14, .08, 1.5, .01), 0, .34, -.8); }); })), doors = o => { for (const l of lids) l.rotation.x = o * 1.8; }; doors(0);
  const pr = [-1, 1].map(s => screw(b, 'v', s * 2.6, 0, -18.6, 1.3)), M = [mzl(b, 0, 4, 6.4, 'nuke'), mzl(b, -1.1, -.1, 21.2, 'torpedo'), mzl(b, 1.1, -.1, 21.2, 'torpedo')];
  g.userData = {refLen: 44, muzzle: M[0], muzzles: M, openDoors: doors, anim: t => { bob(b, t, 1.2); pr.forEach((p, i) => { p.rotation.z = (i ? -4 : 4) * t; }); }}; return g;
};

const e = (id, cat, label, a, v, tier = 2) => ({id, cat, tier, label, a: wrap(id, {...a, build: A[id]}, 'a'), v: wrap(id, {...v, build: V[id]}, 'v')});
export const CATALOG = [
  e('adv_builder_boat', 'Ships', 'Advanced builder boat',
    {name: 'Caisson works ship', role: 'Broad works barge with four standing legs and two heavy lifting arms. Builds Tier 2 to 4 at sea and on the shore.', stats: [4, 2, 1, 1], size: '28 m long'},
    {name: 'Orbweaver works ship', role: 'Knife hull between two floats with two sting arms around a loom pit. Builds Tier 2 to 4 at sea and on the shore.', stats: [2, 4, 1, 3], size: '27 m long'}),
  e('adv_builder_sub', 'Submarines', 'Advanced builder submarine',
    {name: 'Anglerfish deep-works sub', role: 'Viewing dome, two bow arms and a lifting arm on its back. Builds Tier 2 to 4 at sea, unseen without sonar.', stats: [4, 2, 1, 1], size: '26 m long'},
    {name: 'Weftmaw deep-works sub', role: 'Ray hull with a jaw of two emitter horns and a sting arm. Builds Tier 2 to 4 at sea, unseen without sonar.', stats: [2, 4, 1, 3], size: '25 m long'}),
  e('hunter_sub', 'Submarines', 'Hunter submarine',
    {name: 'Pikestaff hunter sub', role: 'Slim fast boat with a big sonar nose and four torpedo tubes. Hunts ships and submarines, harmless to land and aircraft.', stats: [3, 3, 3, 3], size: '25 m long'},
    {name: 'Eelwhip hunter sub', role: 'Thin needle between two torpedo blades, the fastest boat under water. Hunts ships and submarines, harmless to land and aircraft.', stats: [2, 5, 3, 5], size: '25 m long'}),
  e('artillery_ship', 'Ships', 'Bombardment ship',
    {name: 'Breakwater bombardment ship', role: 'Low monitor around one giant gun. Lowers four side floats and stops to fire; helpless up close and against aircraft.', stats: [3, 1, 5, 1], size: '40 m long'},
    {name: 'Longsting bombardment ship', role: 'Arrow hull under a twin-rail lance. Spreads four side fins and stops to fire; helpless up close and against aircraft.', stats: [2, 2, 5, 2], size: '40 m long'}, 3),
  e('nuclear_sub', 'Submarines', 'Nuclear submarine',
    {name: 'Fathom Vault', role: 'Carries two strategic missiles under heavy lids. Hard to find while it lies still, surfaces to launch.', stats: [3, 1, 5, 1], size: '44 m long'},
    {name: 'Blackbloom', role: 'Flat dark leaf with two petal-lidded wells for strategic missiles. Hard to find while it lies still, surfaces to launch.', stats: [2, 2, 5, 2], size: '44 m long'}, 4)
];
