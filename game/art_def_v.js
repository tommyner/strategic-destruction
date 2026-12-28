// Vex Collective defences and sensors, second generation (ART, round 5). Splayed claws, open frames, thin gold edges, one burning core per building.
import {Kit, sub, mir, spin, sym, mzl, G, sph, loft, prism, side, plan, cham, bx, slab, turn, turnZ, tubeX, tubeY, tubeZ, ring, ringZ, bar, rod, hose, horn, gun, rocket, dome, bolts, TAU, HP} from './art_kit.js';
import {pingRing} from './defense_a.js';
import {uplinkRig} from './defense_a.js';
const F = 'v';
// three-legged claw stand: hub at height h, feet at radius r
function claw(k, r, h, n = 3, a0 = Math.PI, w = .8) { spin(n, (a, s, c) => { k.m(side([[.3, h * .55], [.3, h], [r * .5, h * 1.08], [r * .86, h * .5], [r, .12], [r, 0], [r * .74, 0], [r * .5, h * .5]], w, .07), 0, 0, 0, 0, a); k.l(slab(w * 1.5, w * 1.1, .28, .2, .06), s * r * .93, 0, c * r * .93, 0, a); k.on('g', [s * r * .66, h * 4, c * r * .66], [0, -1, 0], w * .3, r * .3, {up: [s, 0, c]}); }, a0); }
// ring on a shaft: three spokes hold it
const wheel = (k, c, r, t, y = 0) => { k[c](ring(r, t, 6), 0, y); spin(3, (a, s, z) => k.d(bar([0, y, 0], [s * r * .86, y, z * r * .86], t * 1.1)), HP / 3); };
const star = (r0, r1, n, a0 = 0) => Array.from({length: n * 2}, (_, i) => { const a = a0 + i * Math.PI / n, r = i % 2 ? r1 : r0; return [Math.sin(a) * r, Math.cos(a) * r]; });

// Razorwind: gatling pod hung under a swept keel fin, on a three-claw stand. 5x5
export function mg_turret() {
  const g = G(), k = new Kit(g, F); claw(k, 2.4, 1.0, 3, Math.PI, .7); k.d(turn([[0, 0], [1.15, 0], [1.3, .55], [1.0, 1.2], [0, 1.2]], 6)); k.g(ring(1.24, .07, 6), 0, .62); k.end();
  const tur = sub(g, F, 0, 1.2, 0, k => { k.d(turn([[0, 0], [.95, 0], [.8, .3], [0, .3]], 12)); k.m(side([[-1.0, .1], [.6, .1], [.95, .7], [.2, 1.6], [-.7, 1.85], [-1.7, 2.7], [-2.1, 2.7], [-1.5, 1.3]], .5, .1)); k.l(side([[-.7, 1.88], [-1.68, 2.74], [-2.14, 2.74], [-1.95, 2.55], [-1.6, 2.5], [-.8, 1.7]], .56, .03)); mir(s => k.m2(side([[-1.0, .3], [.4, .3], [.7, .7], [.1, 1.2], [-.8, 1.2]], .3, .08), s * .42)); });
  const bG = sub(tur, F, 0, .85, .55, k => { mir(s => { k.d(side([[-.7, -.34], [.5, -.34], [.8, 0], [.5, .34], [-.7, .34]], .5, .1), s * .72); k.l(bx(.08, .1, 1.0, .02), s * .98, .16, -.1); }); k.me(tubeX(.16, 1.5)); });
  const M = []; const rots = [-1, 1].map(s => { M.push(mzl(bG, s * .72, 0, 2.8)); return sub(bG, F, s * .72, 0, .6, k => { spin(5, (a, x, y) => k.me(tubeZ(.06, 2.0, 7), x * .16, y * .16)); for (const z of [.5, 1.8]) k.d(turnZ([[0, 0], [.27, 0], [.27, .14], [0, .14]], 10), 0, 0, z); k.g(ringZ(.235, .045, 10), 0, 0, 1.2); }); });
  g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [5, 5], anim: t => { tur.rotation.y = Math.sin(t * .9) * 1.1; bG.rotation.x = -.05 + Math.sin(t * 1.5) * .1; rots.forEach((r, i) => { r.rotation.z = t * 7 * (i ? 1 : -1); }); }}; return g;
}

// Thornspire: six bare missiles spread like a hand of cards on a gold arc, tips up. 6x6
export function missile_turret() {
  const g = G(), k = new Kit(g, F); claw(k, 2.75, .9, 4, Math.PI / 4, .75); k.d(turn([[0, 0], [1.4, 0], [1.5, .5], [1.15, 1.1], [0, 1.1]], 8)); k.g(ring(1.45, .07, 8), 0, .52); k.end();
  const tur = sub(g, F, 0, 1.1, 0, k => { k.d(turn([[0, 0], [1.05, 0], [.9, .3], [.5, .5], [0, .5]], 12)); mir(s => k.m(side([[-.8, .2], [.6, .2], [.3, 1.5], [-.3, 1.7], [-.6, 1.4]], .3, .07), s * .62)); k.m2(side([[-1.6, .5], [-.5, .5], [-.7, 1.1], [-1.8, 2.3], [-2.0, 2.2]], .24, .05)); });
  const P0 = [], bG = sub(tur, F, 0, 1.35, 0, k => { k.me(tubeX(.17, 1.6)); k.l(prism(sym([[0, -.05], [1.3, .1], [2.35, .75], [2.45, 1.0], [2.2, 1.0], [1.2, .45], [0, .32]]).reverse(), .3, .05), 0, 0, -.3); k.d(bx(.8, .55, 1.2, .1), 0, 0, -.2);
    for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5, x = u * 2.15, y = .52 + Math.abs(u) ** 1.8 * .62, a = u * .2; k.d(bx(.12, .16, 2.0, .03), x, y - .24, .25, 0, a); k.m(rocket(.2, 2.5, 10), x - Math.sin(a) * .9, y, -.75, 0, a); k.l(turnZ([[0, 0], [.13, 0], [0, .45]], 8), x + Math.sin(a) * 1.28, y, 1.42, 0, a); spin(4, r => k.d(bx(.03, .52, .4, .01), x - Math.sin(a) * .72, y, -.55, 0, a, r), Math.PI / 4); k.g(turnZ([[0, 0], [.13, 0], [.13, .06], [0, .06]], 8), x - Math.sin(a) * .92, y, -.8, 0, a); P0.push([x + Math.sin(a) * 1.7, y, 1.95]); } }, -.6);
  const M = P0.map(p => mzl(bG, ...p)); g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [6, 6], anim: t => { tur.rotation.y = Math.sin(t * .8) * .9; bG.rotation.x = -.6 + Math.sin(t * 1.3) * .1; }}; return g;
}

// Talon: four long bare lances held by a split claw round a burning seeker core, on a five-legged stand. 12x12
export function long_aa() {
  const g = G(), k = new Kit(g, F); claw(k, 5.6, 1.5, 5, Math.PI, 1.15); k.d(turn([[0, 0], [3.0, 0], [3.15, .8], [2.3, 1.9], [0, 1.9]], 10)); k.g(ring(3.05, .1, 10), 0, .85); k.l(ring(2.5, .1, 10), 0, 1.62); k.end();
  const tur = sub(g, F, 0, 1.9, 0, k => { k.d(turn([[0, 0], [2.1, 0], [1.8, .5], [1.1, .8], [0, .8]], 12)); mir(s => { k.m(side([[-1.7, .3], [1.3, .3], [.75, 2.6], [-.3, 3.5], [-1.2, 2.9]], .5, .1), s * 1.5); k.l(side([[-.9, 2.75], [.3, 2.75], [-.25, 3.42], [-1.0, 2.95]], .56, .02), s * 1.5); });
    k.m2(side([[-3.0, .5], [-.9, .5], [-1.3, 1.9], [-3.4, 5.0], [-3.9, 4.9]], .45, .08)); k.g(side([[-2.6, 2.2], [-2.35, 2.2], [-3.3, 4.3], [-3.45, 4.2]], .5, .01)); });
  const M = [], bG = sub(tur, F, 0, 3.15, 0, k => { k.me(tubeX(.3, 3.6)); k.d(turnZ([[0, 0], [.8, 0], [1.0, 1.0], [.7, 2.2], [0, 2.2]], 8), 0, 0, -1.2); k.g(sph(.62, 14, 10), 0, 0, 1.25); k.l(ringZ(.85, .1, 8), 0, 0, 1.0);
    spin(4, (a, x, y) => { const px = x * 1.75, py = y * 1.75; k.m(prism([[-.3, 0], [.3, 0], [.2, 1.5], [-.2, 1.5]], 1.5, .06), x * .3, y * .3, 0, 0, 0, -a); k.d(bx(.34, .34, 5.0, .06), x * 1.42, y * 1.42, .4, 0, 0, -a); k.m(rocket(.36, 7.2, 12), px, py, -2.6); k.l(turnZ([[0, 0], [.24, 0], [0, .95]], 10), px, py, 3.75); k.l(turnZ([[0, 0], [.39, 0], [.39, .16], [0, .16]], 12), px, py, 1.4); k.g(turnZ([[0, 0], [.28, 0], [.28, .1], [0, .1]], 10), px, py, -2.7); spin(4, r => k.d(bx(.05, 1.15, .95, .02), px, py, -2.0, 0, 0, r), Math.PI / 4); M.push([px, py, 5]); }, Math.PI / 4); }, -.8);
  const halo = sub(tur, F, 0, 5.9, -3.3, k => { k.g(sph(.32, 12, 8)); k.l(ring(.95, .08, 8)); });
  const Z = M.map(p => mzl(bG, ...p)); g.userData = {muzzle: Z[0], muzzles: Z, turret: tur, barrel: bG, footprint: [12, 12], anim: t => { tur.rotation.y = Math.sin(t * .5) * .8; bG.rotation.x = -.8 + Math.sin(t * .9) * .08; halo.rotation.y = t * 1.6; halo.rotation.x = Math.sin(t) * .3; }}; return g;
}

// Hailstorm: four tubes standing in an open thorn crown, each on its own recoil stroke. 10x10
export function mortar_battery() {
  const g = G(), k = new Kit(g, F); k.d(turn([[0, 0], [4.8, 0], [4.6, .5], [0, .5]], 6)); k.l(ring(4.68, .1, 6), 0, .32); k.c2(turn([[0, .5], [3.6, .5], [3.6, .56], [0, .56]], 6)); k.g(ring(3.0, .07, 6), 0, .6);
  spin(6, (a, s, c) => { k.m(side([[-.8, 0], [.9, 0], [.6, .9], [-.6, 3.0], [-1.0, 3.1], [-.35, 1.0]], .7, .1), s * 3.9, .4, c * 3.9, 0, a); k.l(side([[-.42, 2.2], [-.62, 3.04], [-1.08, 3.2], [-.8, 2.2]], .76, .02), s * 3.9, .4, c * 3.9, 0, a); }, 0); k.end();
  const tur = sub(g, F, 0, .56, 0, k => { k.d(turn([[0, 0], [2.2, 0], [2.0, .5], [0, .5]], 12)); mir(s => k.m(side([[-1.0, .3], [1.1, .3], [.5, 2.1], [-.4, 2.3]], .4, .1), s * 1.7)); k.g(turn([[0, 0], [.6, 0], [.5, .3], [0, .4]], 6), 0, .5); });
  const M = [], tubes = [], bG = sub(tur, F, 0, 1.75, 0, k => { k.me(tubeX(.24, 3.3)); k.m2(plan(star(1.7, .75, 4, Math.PI / 4), .4, .08).rotateX(HP), 0, 0, -.3); }, -1.1);
  spin(4, (a, x, y) => { const px = x * 1.02, py = y * 1.02; tubes.push(sub(bG, F, px, py, 0, k => { k.d(turnZ([[0, 0], [.42, 0], [.46, .3], [.46, 2.6], [.56, 2.7], [.56, 3.0], [.38, 3.0], [.38, 2.5], [0, 2.5]], 6), 0, 0, -1.1); k.l(ringZ(.47, .06, 6), 0, 0, 1.0); k.g(ringZ(.47, .05, 6), 0, 0, .2); k.g(ringZ(.47, .05, 6), 0, 0, -.2); })); M.push(mzl(bG, px, py, 2.1)); }, Math.PI / 4);
  g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [10, 10], anim: t => { tur.rotation.y = Math.sin(t * .5) * .7; bG.rotation.x = -1.1 + Math.sin(t * .8) * .08; }}; return g;
}

// Spineray: a ray-shaped float whose raised spine carries two long tubes. 7x9
export function torpedo_launcher() {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, F);
  k.d(plan(sym([[0, 4.2], [.9, 2.6], [3.3, .6], [3.4, -.2], [1.6, -1.6], [1.1, -4.2], [.5, -4.0], [0, -2.6]]).map(p => p), .75, .16), 0, -.25); k.l(plan(sym([[0, 4.32], [.95, 2.68], [3.4, .64], [3.5, -.24], [1.66, -1.66], [1.16, -4.3], [.46, -4.1], [0, -2.7]]), .14, .04), 0, .1); k.m(plan(sym([[0, 3.4], [.75, 2.1], [2.5, .5], [2.5, -.1], [1.1, -1.3], [0, -1.7]]), .4, .14), 0, .45); mir(s => { k.g(bx(1.2, .06, .14, .01), s * 1.65, .87, .75, 0, s * .66); k.m(side([[-4.2, .4], [-2.9, .4], [-3.8, 1.7], [-4.3, 1.7]], .16, .04), s * .82); }); k.g(sph(.18, 8, 6), 0, .72, 3.2); k.end();
  const tur = sub(b, F, 0, .8, -.1, k => { k.d(turn([[0, 0], [1.25, 0], [1.1, .3], [0, .3]], 12)); k.m(side([[-1.3, .1], [.8, .1], [.4, 1.3], [-.4, 1.9], [-1.5, 2.6], [-1.75, 2.5], [-1.2, 1.3]], .42, .08)); k.g(sph(.13, 8, 6), 0, 2.0, -.5); });
  const bG = sub(tur, F, 0, .95, 0, k => { k.me(tubeX(.17, 1.8)); mir(s => { k.d(turnZ([[0, 0], [.3, 0], [.4, .3], [.4, 3.5], [.48, 3.6], [.48, 3.9], [.32, 3.9], [.32, 3.4], [0, 3.4]], 6), s * .78, 0, -1.6); k.m2(turnZ([[.4, 0], [.5, .1], [.5, 1.1], [.4, 1.2]], 6), s * .78, 0, -.6); k.l(ringZ(.44, .06, 6), s * .78, 0, 1.2); k.g(ringZ(.42, .05, 6), s * .78, 0, 1.6); }); });
  const M = [-1, 1].map(s => mzl(bG, s * .78, 0, 2.45)), dp = sub(g, F, 0, -1.6, 0, k => { wheel(k, 'g', .7, .07); k.d(turn([[0, -.8], [.35, 0], [.3, 1.4], [0, 1.4]], 6)); });
  g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [7, 9], anim: t => { b.position.y = Math.sin(t) * .08; b.rotation.z = Math.sin(t * .8) * .015; tur.rotation.y = Math.sin(t * .7) * .7; dp.rotation.y = t; }}; return g;
}

// Starseer: a gold-lined dish of eight petals held in a crimson fork, chasing its satellite. 14x14
export function satellite_uplink() {
  const g = G(), k = new Kit(g, F); k.d(turn([[0, 0], [6.8, 0], [6.6, .6], [0, .6]], 8)); k.l(ring(6.64, .12, 8), 0, .36); k.c2(turn([[0, .6], [5.6, .6], [5.4, 1.0], [0, 1.0]], 8)); k.g(ring(4.4, .1, 8), 0, 1.04); spin(4, (a, s, c) => { k.m(side([[-1.4, 0], [1.2, 0], [.8, 1.2], [-.9, 2.9], [-1.4, 2.9]], .9, .12), s * 5.0, .6, c * 5.0, 0, a); k.on('g', [s * 4.98, 7, c * 4.98], [0, -1, 0], .3, 1.3, {up: [s, 0, c]}); }, Math.PI / 4); k.end();
  const yaw = sub(g, F, 0, 1.0, 0, k => { k.d(turn([[0, 0], [2.7, 0], [2.4, .7], [1.1, 1.2], [0, 1.2]], 12)); k.g(turn([[2.45, .62], [2.62, .5], [2.68, .3], [2.5, .3]], 12)); mir(s => { k.m(horn([[s * 1.2, .6, 0, .75], [s * 2.6, 1.8, -.1, .65], [s * 3.0, 3.4, 0, .5], [s * 2.6, 4.6, 0, .42]], 8)); k.l(tubeX(.62, .3, 12), s * 2.6, 4.5); }); });
  const pit = sub(yaw, F, 0, 4.5, 0, k => { k.me(tubeX(.3, 5.7)); k.d(turnZ([[0, 0], [1.0, 0], [1.3, .5], [1.3, 1.2], [.7, 1.8], [0, 1.8]], 8), 0, 0, -1.5); k.g(turnZ([[0, -.06], [.6, -.06], [.6, 0], [0, 0]], 8), 0, 0, -1.5);
    const pet = loft([{z: .7, w: .9, h: .12, y: .05, n: 4}, {z: 2.2, w: 2.2, h: .12, y: .32, n: 4}, {z: 3.6, w: 3.0, h: .12, y: .95, n: 4}, {z: 4.9, w: 2.1, h: .12, y: 1.8, n: 4}], 8).rotateX(HP).scale(1, -1, 1); });
  const dg = sub(pit, F, 0, 0, .5, k => { spin(8, a => { const pt = (r, w, z) => [[-w, r, z], [w, r, z]]; k.m(loft([{z: .8, w: .7, h: .16, y: .1, n: 5}, {z: 2.4, w: 1.85, h: .16, y: .5, n: 5}, {z: 3.9, w: 2.7, h: .16, y: 1.2, n: 5}, {z: 5.0, w: 1.5, h: .16, y: 1.95, n: 5}], 8).rotateX(-HP).rotateY(Math.PI).rotateX(0), 0, 0, 0, 0, 0, a); k.l(bar([0, 1.0, .3], [0, 4.9, 2.12], .14), 0, 0, 0, 0, 0, a); }); k.g(ringZ(2.4, .06, 32), 0, 0, .68); k.g(ringZ(3.7, .06, 32), 0, 0, 1.22); spin(3, (a, s, c) => k.d(rod([s * 1.9, c * 1.9, .5], [0, 0, 4.2], .07, 6))); k.g(sph(.4, 12, 8), 0, 0, 4.4); k.l(ringZ(.43, .1, 8), 0, 0, 4.4); });
  const tip = mzl(dg, 0, 0, 4.8), orbit = G(); orbit.position.y = 17.5; g.add(orbit);
  const sat = sub(orbit, F, -6.5, 0, 0, k => { k.d(turnZ([[0, 0], [.6, .6], [.6, 1.6], [0, 2.4]], 6), 0, 0, -1.2); k.g(ringZ(.62, .08, 6)); mir(s => { k.cell(plan([[s * .5, .5], [s * 3.4, -.3], [s * 3.8, -1.2], [s * .5, -.6]], .08, .02)); k.l(bar([s * .5, .06, .5], [s * 3.5, .06, -.32], .1)); }); });
  const rig = uplinkRig({g, orbit, sat, yaw, pit, tip, color: 0xff7a2e, speed: .3}); rig(0);
  g.userData = {footprint: [14, 14], turret: yaw, barrel: pit, muzzle: tip, satellite: sat, anim: t => rig(t)}; return g;
}

// Swatter: eight slim interceptors in a V rack that opens like wings around a tracking eye. 10x10
export function anti_missile() {
  const g = G(), k = new Kit(g, F); claw(k, 4.6, 1.2, 4, Math.PI / 4, 1.2); k.d(turn([[0, 0], [2.7, 0], [2.9, .7], [2.2, 1.4], [0, 1.4]], 8)); k.g(ring(2.82, .1, 8), 0, .74); k.l(turn([[2.25, 1.36], [2.35, 1.36], [2.2, 1.55], [2.05, 1.5]], 8)); k.end();
  const tur = sub(g, F, 0, 1.4, 0, k => { k.d(turn([[0, 0], [1.9, 0], [1.6, .5], [0, .5]], 12)); k.m(side([[-1.6, .3], [1.2, .3], [.6, 1.9], [-.6, 2.4], [-1.9, 3.6], [-2.4, 3.6], [-1.7, 1.7]], .8, .14)); k.g(turnZ([[0, 0], [.4, 0], [.25, .18], [0, .22]], 12), 0, 1.38, .84, -.35); k.l(ringZ(.46, .08, 12), 0, 1.35, .8, -.35); });
  const pts = [], bG = sub(tur, F, 0, 2.1, -.1, k => { k.me(tubeX(.24, 2.2)); mir(s => { k.m2(prism([[s * .5, -.35], [s * 3.6, 1.55], [s * 3.6, 2.0], [s * 3.3, 2.0], [s * .5, .35]], .5, .08), 0, 0, -.2); k.m2(prism([[s * .5, -.3], [s * 3.5, 1.5], [s * 3.5, 1.9], [s * 3.3, 1.9], [s * .5, .25]], .3, .06), 0, 0, 1.0); for (let i = 0; i < 4; i++) { const x = s * (1.15 + i * .72), y = .62 + i * .44; k.l(rocket(.22, 3.4, 10), x, y, -1.1); k.d(turnZ([[.21, 0], [.25, .02], [.25, .5], [.21, .52]], 10), x, y, -.6); k.red(turnZ([[0, 0], [.15, 0], [0, .6]], 8), x, y, 1.72); k.g(turnZ([[0, 0], [.16, 0], [.16, .05], [0, .05]], 8), x, y, -1.16); spin(4, r => k.d(bx(.04, .62, .5, .01), x, y, -.8, 0, 0, r), Math.PI / 4); pts.push([x, y, 2.4]); } }); }, -.9);
  const M = pts.map(p => mzl(bG, ...p)); g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [10, 10], anim: t => { tur.rotation.y = Math.sin(t * .7) * 1.1; bG.rotation.x = -.9 + Math.sin(t) * .12; }}; return g;
}

// Ripple: a floating thorn, three gold fins round a burning tip, keel lance below. 4x4
export function sonar_buoy() {
  const g = G(), b = sub(g, F, 0, 0, 0, k => { k.d(turn([[0, -.8], [.8, -.4], [1.5, 0], [1.2, .35], [0, .4]], 6)); k.l(ring(1.42, .08, 6), 0, .08); k.m(turn([[0, .3], [.85, .3], [.5, 1.2], [.22, 2.4], [0, 2.4]], 6)); spin(3, (a, s, c) => { k.l(side([[.4, .35], [1.75, .3], [1.9, .55], [1.1, .8], [.35, 1.7]], .13, .03), 0, 0, 0, 0, a); k.d(turn([[0, -.3], [.32, 0], [0, .3]], 6), s * 1.85, .2, c * 1.85); }); k.g(turn([[0, -.4], [.26, 0], [0, .55]], 6), 0, 2.75); k.g(ring(.62, .06, 6), 0, .95); k.d(turn([[0, -2.9], [.3, -2.2], [.12, -1.6], [.12, -.6], [0, -.6]], 6)); wheel(k, 'g', .5, .06, -2.0); }), ping = pingRing(g, 0xff7a2e, 2.2);
  g.userData = {footprint: [4, 4], anim: t => { b.position.y = Math.sin(t * 1.2) * .12; b.rotation.y = t * .3; b.rotation.z = Math.sin(t) * .06; ping(t); }}; return g;
}

// Trident: a manta-shaped raft; three curved prongs hold turning sensor rings over the opening. 8x8
export function advanced_sonar() {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, F);
  spin(3, (a, s, c) => { k.d(loft([{z: -1.6, w: .4, h: .5, n: 3}, {z: -.8, w: 1.3, h: 1.0, n: 3, tb: .3}, {z: .9, w: 1.3, h: 1.0, n: 3, tb: .3}, {z: 1.9, w: .2, h: .4, y: .15, n: 3}], 12), s * 2.6, 0, c * 2.6, 0, a); k.l(bx(.18, .08, 1.7, .02), s * 2.6, .52, c * 2.6, 0, a); k.m(horn([[s * 2.7, .35, c * 2.7, .55], [s * 2.5, 1.7, c * 2.5, .42], [s * 1.5, 3.0, c * 1.5, .3], [s * .75, 4.6, c * .75, .06]], 7)); k.g(sph(.15, 8, 6), s * 3.6, .45, c * 3.6); }, 0);
  k.m2(turn([[1.3, .1], [2.3, .1], [2.2, .55], [1.3, .55], [1.3, .1]], 6)); k.l(ring(1.36, .1, 6), 0, .58); k.d(rod([0, .4, 0], [0, 3.2, 0], .1, 6)); k.end();
  const r1 = sub(b, F, 0, 1.7, 0, k => { wheel(k, 'g', 1.15, .09); k.d(turn([[0, -.9], [.4, 0], [0, .9]], 6)); }), r2 = sub(b, F, 0, 2.7, 0, k => { wheel(k, 'g', .7, .08); }), low = sub(b, F, 0, -2, 0, k => { k.d(turn([[0, -2], [.4, -1.2], [.2, .4], [.2, 2.6], [0, 2.6]], 6)); wheel(k, 'g', .9, .09, -.6); wheel(k, 'g', .6, .08, .5); }), ping = pingRing(b, 0xff7a2e, 4.2);
  g.userData = {footprint: [8, 8], anim: t => { b.position.y = Math.sin(t * .9) * .09; r1.rotation.y = t * .9; r1.position.y = 1.7 + Math.sin(t * 1.4) * .15; r2.rotation.y = -t * 1.3; low.rotation.y = -t * .6; ping(t); }}; return g;
}

// Ridgeback: a low armoured star block with a blade cross on top; every side joins the next segment. 4x4
export function wall_segment() {
  const g = G(), k = new Kit(g, F), half = [[1.35, 0], [1.2, .7], [.62, 1.3], [.5, 2.5], [0, 2.8]];
  k.d(prism(sym(half), 4, 0)); k.d(prism(sym(half), 4, 0).rotateY(HP)); k.m(prism(sym([[.74, 2.1], [.74, 2.4], [.3, 2.98], [0, 2.98]]), 3.97, 0)); k.m(prism(sym([[.74, 2.1], [.74, 2.4], [.3, 2.98], [0, 2.98]]), 3.97, 0).rotateY(HP));
  k.m(turn([[0, 0], [1.75, 0], [1.6, .8], [1.05, 1.5], [1.1, 2.5], [.7, 3.3], [0, 3.3]], 4)); k.d(turn([[0, 0], [.5, 0], [.4, .3], [0, .3]], 4), 0, 3.28); k.g(turn([[0, 0], [.2, 0], [0, .35]], 4), 0, 3.56); k.l(turn([[1.0, 2.3], [1.16, 2.35], [1.16, 2.52], [1.0, 2.6]], 4)); spin(4, (a, s, c) => { k.l(bx(.1, .12, 1.0, .02), s * 1.45, 2.98, c * 1.45, 0, a); }, 0); k.end();
  g.userData = {footprint: [4, 4], tile: 4}; return g;
}

// Static fork: two tall prongs with an arc of floating rings climbing between them. 6x6
export function radar_jammer() {
  const g = G(), k = new Kit(g, F); claw(k, 2.8, .9, 4, Math.PI / 4, .8); k.d(turn([[0, 0], [1.7, 0], [1.85, .5], [1.3, 1.2], [0, 1.2]], 8)); k.g(ring(1.8, .08, 8), 0, .54); mir(s => { k.m(horn([[s * .8, .9, 0, .5], [s * 1.9, 2.2, 0, .42], [s * 1.9, 4.0, 0, .3], [s * 1.1, 6.0, 0, .05]], 7)); for (let i = 0; i < 3; i++) k.l(bx(.5, .14, .7, .04), s * (1.68 - i * .02), 2.3 + i * .75, 0, 0, 0, s * (.4 - i * .25)); k.g(sph(.14, 8, 6), s * 1.08, 6.05); }); k.d(turn([[0, 1.1], [.7, 1.1], [.3, 2.0], [.1, 2.3], [.08, 5.7], [0, 5.8]], 6)); k.end();
  const rs = [.95, .8, .55].map((r, i) => sub(g, F, 0, 2.6 + i, 0, k => { wheel(k, 'g', r, .07); k.d(turn([[0, -.22], [.2, 0], [0, .22]], 6)); }));
  g.userData = {footprint: [6, 6], anim: t => rs.forEach((r, i) => { const u = ((t * .35 + i / 3) % 1 + 1) % 1; r.position.y = 2.4 + u * 2.9; r.rotation.y = t * (i % 2 ? -1.6 : 1.6); r.scale.setScalar(1.1 - u * .55); })}; return g;
}

// Twin crescent: two tall emitter sails back to back around a mast, turning as one. 12x12
export function long_range_radar() {
  const g = G(), k = new Kit(g, F); claw(k, 5.7, 1.5, 3, Math.PI, 1.5); k.d(turn([[0, 0], [3.0, 0], [3.2, .8], [2.3, 2.0], [0, 2.0]], 6)); k.g(ring(3.1, .1, 6), 0, .86); k.end();
  const tur = sub(g, F, 0, 2.0, 0, k => { k.d(turn([[0, 0], [1.9, 0], [1.5, .6], [.6, 1.0], [.45, 8.8], [0, 9.4]], 12)); mir(s => {
    const n = 7, at = i => { const u = i / (n - 1) * 2 - 1; return [u * 4.9, 5.2 + u * 0, s * (1.0 + 1.9 * u * u)]; };
    for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, h = 6.6 * Math.sqrt(1 - u * u * .72), a = Math.atan2(-s * 3.8 * u, 4.9), x = u * 4.9, z = s * (1.0 + 1.9 * u * u), W = 1.7 / Math.cos(a); k.m(bx(W, h, .3, .08), x, 5.2, z, 0, a); k.d(bx(W - .42, h - .7, .1, .02), x + Math.sin(a) * s * .18, 5.2, z + Math.cos(a) * s * .18, 0, a); for (let j = 0; j < 3; j++) k.g(bx(.8, .12, .06, .01), x + Math.sin(a) * s * .25, 5.2 + (j - 1) * h * .26, z + Math.cos(a) * s * .25, 0, a); k.l(bx(W + .02, .2, .4, .05), x, 5.2 + h / 2, z, 0, a); }
    for (const y of [3.4, 7.0]) k.me(bar([0, y, 0], [0, y, s * 1.0], .3)); mir(q => k.me(bar([0, 5.2, 0], [q * 3.2, 5.2, s * 1.8], .22))); }); k.g(sph(.32, 10, 8), 0, 9.6); });
  g.userData = {footprint: [12, 12], turret: tur, anim: t => { tur.rotation.y = t * .3; }}; return g;
}

// Leviathan ear: crown of six arched ribs over a sounding core, long spines below the water. 12x12
export function deep_sonar_array() {
  const g = G(), k = new Kit(g, F);
  spin(6, (a, s, c) => { k.d(turn([[0, -.9], [.8, -.4], [1.05, .1], [.7, .7], [0, .8]], 6), s * 4.8, 0, c * 4.8); k.m(horn([[s * 4.8, .5, c * 4.8, .62], [s * 4.7, 2.6, c * 4.7, .5], [s * 3.4, 4.6, c * 3.4, .36], [s * 1.6, 5.6, c * 1.6, .14]], 7)); k.l(ring(.72, .09, 6), s * 4.8, .66, c * 4.8); k.d(turn([[0, -6.5], [.35, -5.4], [.16, -4], [.2, -.4], [0, -.4]], 6), s * 4.8, 0, c * 4.8); k.g(sph(.2, 8, 6), s * 1.6, 5.65, c * 1.6); k.d(bar([s * 1.8, .35, c * 1.8], [s * 4.3, .35, c * 4.3], .7, .4)); k.g(bx(.12, .05, 1.8, .01), s * 3.1, .58, c * 3.1, 0, a); }, 0);
  k.m2(turn([[0, .1], [2.4, .1], [2.2, .8], [1.4, 1.3], [0, 1.3]], 6)); k.l(ring(2.3, .1, 6), 0, .5); spin(3, (a, s, c) => k.d(horn([[s * 1.1, 1.1, c * 1.1, .2], [s * 2.0, 2.0, c * 2.0, .16], [s * 1.7, 2.95, c * 1.7, .1]], 6, 6)), HP / 3); k.end();
  const core = sub(g, F, 0, 2.9, 0, k => { k.g(turn([[0, -1.4], [.85, 0], [0, 1.4]], 6)); k.l(ring(1.35, .1, 6)); spin(3, (a, s, c) => k.l(bx(.1, .1, .5, .02), s * 1.35, 0, c * 1.35, 0, a), HP / 3); k.d(turn([[1.62, -.1], [1.82, -.1], [1.82, .1], [1.62, .1], [1.62, -.1]], 24)); }), deep = sub(g, F, 0, -3.5, 0, k => { wheel(k, 'g', 2.2, .12); wheel(k, 'g', 1.4, .1, -1.4); k.d(turn([[0, -3], [.5, -1.5], [.4, 3.4], [0, 3.4]], 6)); }), ping = pingRing(g, 0xff7a2e, 6.2);
  g.userData = {footprint: [12, 12], anim: t => { core.rotation.y = t * .7; core.position.y = 2.9 + Math.sin(t * 1.3) * .2; deep.rotation.y = -t * .5; ping(t); }}; return g;
}
