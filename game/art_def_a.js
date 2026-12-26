// Aegis Union defences and sensors, second generation (ART, round 5). Broad stepped armour, open working parts, one clear outline per job.
import {Kit, sub, mir, spin, sym, mzl, G, sph, loft, prism, side, plan, cham, bx, slab, turn, turnZ, tubeX, tubeY, tubeZ, ring, ringZ, bar, rod, hose, gun, rocket, dome, bolts, ladder, TAU, HP} from './art_kit.js';
import {pingRing, dish, ease} from './defense_a.js';
const F = 'a';
// dug-in ring: chamfered foot, blue kerb, bolted steel race for the turret
function ringBase(g, r, h, race) { const k = new Kit(g, F); k.c2(turn([[0, 0], [r, 0], [r, h * .35], [r * .97, h * .42], [0, h * .42]], 8)); k.co(turn([[0, 0], [r * .93, 0], [r * .84, h * .92], [r * .8, h], [0, h]], 8), 0, 0, 0); k.m(turn([[r * .945, h * .42], [r * .925, h * .62], [r * .8, h * .62], [r * .8, h * .42]], 8)); k.d(turn([[0, 0], [race, 0], [race * .96, .16], [0, .16]], 28), 0, h); k.me(bolts(12, race * .88, h + .19, .07)); return k; }

// Picket: twin machine guns on an open cradle behind a wedge shield, belt drums at both sides. 5x5
export function mg_turret() {
  const g = G(), b = ringBase(g, 2.55, .85, 1.5); spin(4, (a, s, c) => { b.c2(bx(1.05, .62, .5, .12), s * 2.0, .98, c * 2.0, 0, a); }, Math.PI / 4); b.end();
  const tur = sub(g, F, 0, 1.0, 0, k => { k.m(turn([[0, 0], [1.25, 0], [1.25, .3], [.95, .5], [0, .5]], 16)); mir(s => { k.l(side([[-.75, .35], [.55, .35], [.3, 1.45], [-.25, 1.45]], .2, .05), s * .72); k.ol(tubeX(.46, .5, 14), s * 1.12, .95, -.35); k.me(tubeX(.2, .56, 10), s * 1.12, .95, -.35); }); k.d(bx(.7, .7, .5), 0, .8, -.95); k.d(rod([.3, 1.1, -1.05], [.3, 2.5, -1.15], .035, 6)); k.g(sph(.08, 8, 6), .3, 2.52, -1.15); });
  const bG = sub(tur, F, 0, 1.25, .05, k => {
    k.d(tubeX(.2, 1.7)); k.d(bx(.95, .42, 1.35, .08), 0, 0, -.15); k.me(bx(.5, .2, .5), 0, .3, -.4);
    mir(s => { k.m(prism([[s * .1, -.6], [s * 1.18, -.42], [s * 1.18, .32], [s * .78, .84], [s * .1, .84]], .14, .04), 0, 0, .82, 0, s * .32); k.on('l', [s * .7, .5, 3], [0, 0, -1], .56, .2); k.me(gun(2.1, .085, {seg: 10}), s * .28, .02, .55); k.d(turnZ([[0, 0], [.16, 0], [.16, .9], [0, .9]], 8), s * .28, .02, .9); }); k.g(sph(.1, 8, 6), 0, .26, .34); });
  const muzzles = [-1, 1].map(s => mzl(bG, s * .28, .02, 2.7));
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bG, footprint: [5, 5], anim: t => { tur.rotation.y = Math.sin(t * .7) * .9; bG.rotation.x = -.08 + Math.sin(t * 1.3) * .08; }}; return g;
}

// Skyward: one raised eight-cell launch box in a tall fork, search panel under it, reload rounds on the deck. 6x6
export function missile_turret() {
  const g = G(), b = ringBase(g, 3, .8, 1.75); for (let i = 0; i < 3; i++) { b.wh(rocket(.15, 1.5, 8), -2.0 + i * .02, 1.0 + .001 * i, -.9 + i * .42, 0, HP); b.red(turnZ([[0, 0], [.12, 0], [0, .35]], 8), -.72 + i * .02, 1.0, -.9 + i * .42, 0, HP); } b.end();
  const tur = sub(g, F, 0, .95, 0, k => { k.m(turn([[0, 0], [1.5, 0], [1.45, .35], [.9, .75], [0, .75]], 16)); mir(s => { k.l(side([[-.85, .3], [.75, .3], [.4, 2.5], [-.4, 2.7], [-.75, 2.4]], .28, .07), s * 1.22); k.m(tubeX(.4, .16, 14), s * 1.42, 2.15, -.12); }); k.d(bx(1.1, .75, .8), 0, 1.0, -.75); k.d(rod([-.9, 2.4, -.6], [-.9, 3.9, -.7], .035, 6)); });
  sub(tur, F, 0, 1.12, .82, k => { k.d(bx(1.5, .95, .18, .05)); k.cell(bx(1.3, .75, .1, .02), 0, 0, .1); k.g(bx(1.1, .06, .04, .01), 0, .2, .17); }, -.35);
  const muzzles = [], bG = sub(tur, F, 0, 2.15, -.12, k => { k.me(tubeX(.24, 2.3)); k.l(bx(2.05, 1.32, 2.5, .16), 0, .42, .05); k.m(bx(2.12, .3, 1.7, .06), 0, 1.02, -.1); k.m(bx(2.13, .22, 1.7, .05), 0, -.12, -.1); k.d(bx(1.86, 1.1, .1, .03), 0, .42, 1.3); k.d(bx(1.7, .95, .3, .06), 0, .42, -1.32);
    for (let i = 0; i < 8; i++) { const x = (i % 4 - 1.5) * .45, y = .42 + (i < 4 ? .26 : -.26); k.me(ringZ(.18, .035, 12), x, y, 1.36); k.red(turnZ([[0, 0], [.14, 0], [.1, .2], [0, .32]], 10), x, y, 1.3); muzzles.push([x, y, 1.75]); } }, -.5);
  const M = muzzles.map(p => mzl(bG, ...p));
  g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [6, 6], anim: t => { tur.rotation.y = Math.sin(t * .6) * .8; bG.rotation.x = -.5 + Math.sin(t * 1.1) * .1; }}; return g;
}

// Farwatch: four tall launch tubes in one raised cradle between two side towers, a flat search radar on its own mast at the back. 12x12
export function long_aa() {
  const g = G(), k = new Kit(g, F); k.c2(slab(11.6, 11.6, .7, 2.6, .14)); k.co(slab(10, 10, .9, 2.4, .16), 0, .5); k.m(slab(10.14, 10.14, .3, 2.45, .08), 0, .85); k.d(turn([[0, 0], [3.7, 0], [3.6, .3], [0, .3]], 28), 0, 1.4);
  spin(4, (a, s, c) => { k.co(side([[-.9, 0], [1.1, 0], [.6, 1.1], [-.9, 1.4]], 1.7, .12), s * 4.9, .5, c * 4.9, 0, a); }, Math.PI / 4); mir(s => { k.ol(bx(1.5, 1.1, 2.6, .12), s * 4.5, 1.9, .4); k.d(bx(1.2, .16, 2.2, .04), s * 4.5, 2.5, .4); }); k.end();
  const tur = sub(g, F, 0, 1.7, 0, k => {
    k.m2(turn([[0, 0], [3.3, 0], [3.35, .45], [2.9, .7], [0, .7]], 24)); k.m(plan([[-2.6, 2.4], [2.6, 2.4], [3, 1.6], [3, -2.8], [2.3, -3.5], [-2.3, -3.5], [-3, -2.8], [-3, 1.6]], .7, .16), 0, .6);
    mir(s => { k.l(side([[-1.5, 1.2], [1.4, 1.2], [.75, 4.4], [-.65, 4.7], [-1.3, 4.2]], .5, .1), s * 2.55); k.m(tubeX(.72, .2, 18), s * 2.9, 3.7, 0); k.me(tubeX(.3, .3, 12), s * 3.05, 3.7, 0); k.d(rod([s * 1.7, 1.4, 1.8], [s * 1.5, 3.3, 1.5], .16, 10)); });
    k.d(bx(3.4, 1.3, 1.3, .14), 0, 1.9, -2.7); k.l(bx(2.4, .5, .3, .06), 0, 2.1, -3.4); k.g(bx(1.6, .1, .06, .02), 0, 2.1, -3.58); });
  const M = [], bG = sub(tur, F, 0, 3.7, 0, k => { k.me(tubeX(.38, 5)); k.d(bx(3.9, .6, 3.2, .14), 0, -.05, 0);
    for (const x of [-1.05, 1.05]) for (const y of [-.95, .95]) { k.l(bx(1.86, 1.7, 7.2, .3), x, y, .3); k.m(bx(1.94, 1.78, .7, .16), x, y, 2.5); k.m(bx(1.94, 1.78, .7, .16), x, y, -1.9); k.d(ringZ(.66, .1, 20), x, y, 3.92); k.d(turnZ([[0, 0], [.64, 0], [.64, .06], [0, .06]], 18), x, y, 3.88); k.wh(turnZ([[0, 0], [.42, 0], [.3, .5], [.1, .86], [0, .92]], 14), x, y, 3.9); k.red(turnZ([[0, .62], [.24, .62], [.1, .92], [0, .98]], 12), x, y, 3.92); k.d(bx(1.3, 1.2, .5, .1), x, y, -3.5); M.push([x, y, 5]); } }, -.75);
  const rad = sub(g, F, -3.9, 1.4, -4.0, k => { k.d(turn([[0, 0], [.7, 0], [.5, .8], [0, .8]], 12)); k.me(rod([0, .6, 0], [0, 4.6, 0], .2, 10)); }), head = sub(rad, F, 0, 4.9, 0, k => { k.d(bx(.6, .8, .6, .08)); k.l(bx(3.6, 1.7, .26, .08), 0, .3, .45); k.cell(bx(3.2, 1.35, .06, .02), 0, .3, .6); k.g(bx(2.6, .07, .04, .01), 0, 1.0, .64); });
  const Z = M.map(p => mzl(bG, ...p));
  g.userData = {muzzle: Z[0], muzzles: Z, turret: tur, barrel: bG, footprint: [12, 12], anim: t => { tur.rotation.y = Math.sin(t * .4) * .7; bG.rotation.x = -.75 + Math.sin(t * .7) * .08; head.rotation.y = t * 1.3; }}; return g;
}

// Citadel: wide wedge turret with split cheek armour and two sleeved guns, on a stepped bastion with corner buttresses. 10x10
export function heavy_cannon_turret() {
  const g = G(), k = new Kit(g, F); k.c2(slab(9.6, 9.6, .7, 2.3, .14)); k.co(slab(8.2, 8.2, 1.5, 2.1, .16), 0, .4); k.m(slab(8.36, 8.36, .32, 2.15, .08), 0, 1.15); spin(4, (a, s, c) => { k.co(side([[-1, 0], [1.2, 0], [.75, 1.3], [-1, 1.75]], 1.5, .12), s * 3.7, .5, c * 3.7, 0, a); k.on('hz', [s * 3.6, 6, c * 3.6], [0, -1, 0], 1.05, .5, {up: [s, 0, c], t: .07}); }, Math.PI / 4); k.d(turn([[0, 0], [2.95, 0], [2.85, .3], [0, .3]], 28), 0, 1.9); k.me(bolts(16, 2.6, 2.22, .1)); k.end();
  const tur = sub(g, F, 0, 2.2, 0, k => {
    k.m2(turn([[0, 0], [2.5, 0], [2.6, .4], [0, .4]], 24)); // neck
    k.m(plan([[-1.5, 3.0], [1.5, 3.0], [2.75, 1.5], [2.9, -1.4], [2.1, -2.5], [-2.1, -2.5], [-2.9, -1.4], [-2.75, 1.5]], 1.1, .28), 0, .35); k.l(plan([[-1.05, 2.0], [1.05, 2.0], [2.0, .9], [2.15, -1.2], [1.6, -2.1], [-1.6, -2.1], [-2.15, -1.2], [-2.0, .9]], .75, .26), 0, 1.3);
    mir(s => { k.l(side([[-1.3, .1], [1.4, .1], [1.1, 1.05], [-1.0, 1.05]], .22, .06), s * 2.95, .4, -.05, 0, s * -.03); for (let i = 0; i < 3; i++) k.d(turnZ([[0, 0], [.14, 0], [.14, .5], [0, .5]], 8), s * 2.2, 1.6, .9 + i * .02 - i * .34, -.7, s * .5); k.d(bx(.5, .5, 1.3, .08), s * 1.25, 1.1, -2.9); });
    k.d(bx(3.6, .85, .9, .12), 0, .95, -2.75); k.ol(bx(1.7, .6, .5, .08), 0, 1.65, -2.55); k.m(turn([[0, 0], [.62, 0], [.62, .32], [.4, .5], [0, .5]], 12), -.95, 2.05, -.7); k.g(bx(.5, .12, .1, .02), -.95, 2.25, -.06); k.d(bx(.5, .42, .7, .06), 1.05, 2.2, .1); k.g(bx(.34, .2, .06, .02), 1.05, 2.22, .47); k.d(rod([1.6, 1.9, -1.7], [1.6, 4.3, -1.95], .04, 6)); });
  const bG = sub(tur, F, 0, 1.0, 2.5, k => { k.d(tubeX(.62, 2.5, 16)); k.l(bx(2.7, .95, .75, .2), 0, 0, .35); mir(s => { k.me(gun(6.9, .24, {seg: 14}), s * .74, 0, .5); k.m(turnZ([[0, 0], [.42, 0], [.42, 1.5], [.34, 1.7], [0, 1.7]], 12), s * .74, 0, .6); k.d(tubeZ(.1, 1.9, 8), s * .74, .4, .5); }); });
  const M = [-1, 1].map(s => mzl(bG, s * .74, 0, 7.5));
  g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [10, 10], anim: t => { tur.rotation.y = Math.sin(t * .4) * .6; bG.rotation.x = -.08 + Math.sin(t * .8) * .06; }}; return g;
}

// Rainmaker: three great tubes standing on their recoil plates behind a horseshoe wall, a shell carousel at the back. 10x10
export function mortar_battery() {
  const g = G(), k = new Kit(g, F); k.c2(slab(9.7, 9.7, .5, 2.6, .12)); k.d(turn([[0, 0], [3.2, 0], [3.1, .14], [0, .14]], 28), 0, .5);
  for (let i = 0; i < 7; i++) { const a = (i - 3) * .52; k.co(side([[-.55, 0], [.75, 0], [.35, 1.5], [-.3, 1.5]], 2.15, .1), Math.sin(a) * 4.0, .45, Math.cos(a) * 4.0, 0, a); k.m(bx(2.0, .2, .8, .06), Math.sin(a) * 4.0, 1.98, Math.cos(a) * 4.0, 0, a); } k.end();
  const car = sub(g, F, 0, .5, -3.35, k => { k.d(turn([[0, 0], [1.1, 0], [1.1, .3], [.3, .4], [.3, 1.2], [0, 1.2]], 14)); spin(6, (a, s, c) => { k.br(turn([[0, 0], [.21, 0], [.21, .7], [.1, 1.05], [0, 1.12]], 10), s * .72, .32, c * .72); }); });
  const tur = sub(g, F, 0, .62, 0, k => { k.m(plan([[-2.3, 1.5], [2.3, 1.5], [2.6, .6], [2.2, -1.7], [-2.2, -1.7], [-2.6, .6]], .5, .1)); mir(s => { k.l(side([[-1.0, .4], [1.0, .4], [.45, 2.3], [-.45, 2.3]], .34, .08), s * 2.12); k.d(tubeX(.3, .2, 12), s * 2.36, 1.95, 0); k.me(rod([s * 1.6, .5, 1.1], [s * 1.2, 2.3, .55], .1)); }); k.l(bx(.7, .8, .6, .08), -1.5, .9, -1.3); });
  const bG = sub(tur, F, 0, 1.95, 0, k => { k.me(tubeX(.26, 4.3)); mir(s => k.m(bx(.24, 1.1, 1.5, .06), s * .62, 0, .2)); for (const i of [-1, 0, 1]) { const x = i * 1.2; k.d(turnZ([[0, 0], [.5, 0], [.55, .3], [.44, .5], [.44, 3.0], [.54, 3.05], [.54, 3.4], [.4, 3.4], [.4, 2.9], [0, 2.9]], 16), x, 0, -1.4); k.l(turnZ([[.46, 0], [.52, .04], [.52, .3], [.46, .34]], 16), x, 0, .95); k.m(turnZ([[.46, 0], [.56, .05], [.56, .6], [.46, .65]], 16), x, 0, -.3); } k.d(bx(3.7, .3, .4, .06), 0, -.42, .55); }, -1.05);
  const M = [-1, 0, 1].map(i => mzl(bG, i * 1.2, 0, 2.1));
  g.userData = {muzzle: M[1], muzzles: M, turret: tur, barrel: bG, footprint: [10, 10], anim: t => { tur.rotation.y = Math.sin(t * .35) * .5; bG.rotation.x = -1.05 + Math.sin(t * .7) * .08; car.rotation.y = t * .25; }}; return g;
}

// Thunderhead: a single long gun slung in two trunnion towers, recoil rams above it, breech crew deck and shell lift behind. 12x12
export function long_cannon() {
  const g = G(), k = new Kit(g, F); k.c2(turn([[0, 0], [5.9, 0], [5.9, .4], [5.7, .55], [0, .55]], 12)); k.co(turn([[0, 0], [5.1, 0], [4.7, 1.0], [0, 1.0]], 12), 0, .3); k.m(turn([[5.1, 0], [5.15, .05], [5.0, .4], [4.8, .4]], 12), 0, .5); k.d(turn([[0, 0], [3.9, 0], [3.8, .2], [0, .2]], 32), 0, 1.3); k.me(bolts(20, 4.3, 1.33, .12)); k.end();
  const tur = sub(g, F, 0, 1.5, 0, k => { k.m(plan([[-1.7, 3.3], [1.7, 3.3], [2.9, 1.7], [2.9, -2.6], [2.0, -4.4], [-2.0, -4.4], [-2.9, -2.6], [-2.9, 1.7]], .8, .16));
    mir(s => { k.l(side([[-2.4, .7], [2.3, .7], [1.0, 3.8], [.4, 4.3], [-.7, 4.3], [-1.3, 3.7]], .7, .14), s * 1.75); k.m(side([[-1.3, .9], [1.4, .9], [.5, 2.9], [-.7, 2.9]], .16, .04), s * 2.14); k.d(tubeX(.62, .3, 16), s * 2.15, 3.55, -.1); k.g(ring(.4, .05, 16), s * 2.32, 3.55, -.1, 0, 0, HP); k.me(rod([s * 1.35, .8, 2.6], [s * 1.1, 2.6, 1.7], .13)); });
    k.d(bx(2.4, .12, 1.7, .03), 0, 1.5, -3.2); for (const x of [-1.15, 1.15]) for (const z of [-3.95, -2.45]) k.me(rod([x, .7, z], [x, 2.35, z], .05, 6)); mir(s => k.me(bar([s * 1.15, 2.3, -3.95], [s * 1.15, 2.3, -2.45], .07))); for (let i = 0; i < 3; i++) k.br(turnZ([[0, 0], [.24, 0], [.24, .9], [.12, 1.3], [0, 1.4]], 10), -.6 + i * .6, 1.82, -3.9); });
  const bG = sub(tur, F, 0, 3.55, -.1, k => { k.d(tubeX(.4, 3.4)); k.m(bx(1.9, 1.7, 2.6, .3), 0, 0, -.5); k.d(bx(1.5, 1.4, .9, .18), 0, 0, -2.1); k.me(tubeX(.16, 1.9), 0, -.2, -2.5); k.me(gun(12.4, .44, {seg: 16}), 0, 0, .7); k.l(turnZ([[0, 0], [.86, 0], [.86, 2.4], [.7, 2.8], [0, 2.8]], 14), 0, 0, .7); k.m(ringZ(.72, .1, 16), 0, 0, 3.9); mir(s => { k.d(tubeZ(.2, 4.6, 10), s * .42, .95, -1.2); k.me(tubeZ(.11, 1.3, 8), s * .42, .95, 3.3); }); k.l(bx(1.3, .5, .3, .06), 0, .85, 4.5); }, -.32);
  g.userData = {muzzle: mzl(bG, 0, 0, 13.2), turret: tur, barrel: bG, footprint: [12, 12], anim: t => { tur.rotation.y = Math.sin(t * .3) * .4; bG.rotation.x = -.32 + Math.sin(t * .5) * .05; }}; return g;
}

// Riptide: twin-hull raft, a drum of three tubes on a ring at the bow, loading crane and spare torpedoes aft. 7x9
export function torpedo_launcher() {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, F);
  mir(s => { k.m(loft([{z: -4.3, w: 1.1, h: 1.0, y: .1, n: 4}, {z: -3.8, w: 1.7, h: 1.5, n: 4, tb: .25}, {z: 2.6, w: 1.7, h: 1.5, n: 4, tb: .25}, {z: 4.4, w: .4, h: .7, y: .3, n: 3}], 14), s * 2.4, 0); k.l(bx(1.75, .16, 7, .04), s * 2.4, .72, -.5); k.k(bx(.16, .5, 6, .05), s * 3.28, .35, -.6); });
  k.c2(slab(4.6, 6.4, .35, .5, .08), 0, .6, -.7); k.hz(bx(4.4, .05, .22, .01), 0, .97, 2.2); k.wh(turnZ([[0, 0], [.18, 0], [.3, .3], [.3, 2.3], [0, 2.8]], 12), -1.45, 1.25, -3.9); k.wh(turnZ([[0, 0], [.18, 0], [.3, .3], [.3, 2.3], [0, 2.8]], 12), -.75, 1.25, -3.9); k.d(bx(1.7, .18, .3, .04), -1.1, 1.02, -3.3); k.d(bx(1.7, .18, .3, .04), -1.1, 1.02, -2.0);
  k.l(bx(1.4, 1.5, 1.6, .16), 1.45, 1.65, -2.9); k.m(bx(1.6, .2, 1.8, .06), 1.45, 2.45, -2.9); k.g(bx(1.0, .34, .06, .02), 1.45, 1.95, -2.08); k.d(rod([1.45, 2.5, -3.2], [1.45, 4.3, -3.2], .07, 8)); k.end();
  const rad = sub(b, F, 1.45, 4.35, -3.2, k => { k.l(bx(1.5, .34, .14, .05)); k.d(bx(.2, .3, .3, .05), 0, 0, -.16); k.rg(sph(.1, 8, 6), 0, .23); });
  const tur = sub(b, F, 0, .95, .6, k => { k.d(turn([[0, 0], [1.6, 0], [1.5, .25], [0, .25]], 20)); k.m(side([[-1.4, .2], [1.0, .2], [.7, .75], [-1.1, .75]], 1.7, .1)); mir(s => k.l(side([[-.8, .12], [.8, .12], [.4, 1.7], [-.4, 1.7]], .2, .05), s * 1.22)); });
  const bG = sub(tur, F, 0, 1.3, 0, k => { k.me(tubeX(.2, 2.7)); for (let i = 0; i < 3; i++) { const x = (i - 1) * .74, y = i === 1 ? .34 : -.1; k.l(turnZ([[0, 0], [.3, 0], [.38, .15], [.38, 3.7], [.42, 3.75], [.42, 4.0], [.31, 4.0], [.31, 3.6], [0, 3.6]], 14), x, y, -1.5); k.m(turnZ([[.38, 0], [.44, .04], [.44, .4], [.38, .44]], 14), x, y, .7); k.red(dome(.27, .2, 12), x, y, 2.1, HP); } k.d(bx(2.2, .3, .5, .08), 0, -.1, -.5); });
  const M = [0, 1, 2].map(i => mzl(bG, (i - 1) * .74, i === 1 ? .34 : -.1, 2.6));
  g.userData = {muzzle: M[1], muzzles: M, turret: tur, barrel: bG, footprint: [7, 9], anim: t => { b.position.y = Math.sin(t * .9) * .08; b.rotation.z = Math.sin(t * .7) * .012; tur.rotation.y = Math.sin(t * .5) * .6; rad.rotation.y = t * 1.6; }}; return g;
}

// Listening buoy: ring float with three hydrophone pods on outrigger arms and a mast lantern. 7x7
export function sonar_station() {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, F); k.m(turn([[1.0, -.5], [1.9, -.45], [2.15, 0], [1.9, .5], [1.0, .55]], 24)); k.l(turn([[0, .5], [1.75, .5], [1.6, .72], [0, .72]], 24)); k.k(ring(2.13, .1, 24), 0, .02);
  spin(3, (a, s, c) => { k.me(bar([s * 1.7, .45, c * 1.7], [s * 3.0, .5, c * 3.0], .26, .18)); k.m(turn([[0, -.45], [.4, -.4], [.5, 0], [.4, .45], [.2, .75], [0, .75]], 12), s * 3.0, .1, c * 3.0); k.g(ring(.34, .06, 12), s * 3.0, .72, c * 3.0); k.me(rod([s * 3, -.3, c * 3], [s * 3, -2.0, c * 3], .06, 6)); k.d(turn([[0, -.4], [.24, -.3], [.24, .3], [0, .4]], 10), s * 3, -2.1, c * 3); }, 0);
  k.l(turn([[0, 0], [1.05, 0], [1.0, .9], [.8, 1.2], [0, 1.2]], 10), 0, .7); k.gs(turn([[1.04, .4], [1.06, .4], [1.0, .8], [.98, .8]], 10), 0, .72); k.d(turn([[0, 0], [1.1, 0], [.8, .2], [0, .2]], 10), 0, 1.86); k.me(rod([0, 2, 0], [0, 3.6, 0], .07)); k.me(rod([0, .6, 0], [0, -.6, 0], .16)); k.d(turn([[0, 0], [.5, -.2], [.62, -1.0], [.4, -1.7], [0, -1.9]].reverse(), 14), 0, -.3); k.end();
  const head = sub(b, F, 0, 3.6, 0, k => { k.l(bx(1.3, .22, .16, .05)); k.hz(sph(.17, 10, 8), 0, .3); }); const ping = pingRing(b, 0x7fe6ff, 3.6);
  g.userData = {footprint: [7, 7], anim: t => { b.position.y = Math.sin(t * .9) * .1; b.rotation.x = Math.sin(t * .8) * .02; head.rotation.y = t; ping(t); }}; return g;
}

// Deepwell: open tripod gantry over a moon pool; the winch lowers a bell-shaped sensor through it. 8x8
export function advanced_sonar() {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, F);
  spin(3, (a, s, c) => { k.m(turn([[0, -1.0], [.9, -.8], [1.25, 0], [1.1, .7], [0, .75]], 14), s * 2.75, 0, c * 2.75); k.k(ring(1.22, .1, 16), s * 2.75, .1, c * 2.75); k.l(bar([s * 2.5, .9, c * 2.5], [s * .35, 5.0, c * .35], .34)); k.hz(bar([s * 2.02, 1.8, c * 2.02], [s * 1.78, 2.26, c * 1.78], .37)); const a2 = a + TAU / 3; k.me(bar([s * 1.45, 2.9, c * 1.45], [Math.sin(a2) * 1.45, 2.9, Math.cos(a2) * 1.45], .16)); }, Math.PI);
  k.c2(turn([[1.45, .7], [3.3, .7], [3.3, 1.0], [1.45, 1.0], [1.45, .7]], 6), 0, 0, 0, 0, Math.PI / 6); k.g(ring(1.5, .07, 24), 0, 1.02); k.d(turn([[0, 0], [.75, 0], [.75, .4], [.4, .7], [0, .7]], 12), 0, 4.8); k.l(bx(1.6, 1.2, 1.1, .14), 0, 1.6, 2.5); k.m(bx(1.8, .18, 1.3, .05), 0, 2.25, 2.5); k.g(bx(1.1, .3, .06, .01), 0, 1.75, 3.06); k.rg(sph(.13, 8, 6), 0, 5.65); k.end();
  const drum = sub(b, F, 0, 2.95, -1.0, k => { k.d(tubeX(.45, 1.1, 14)); mir(s => k.m(tubeX(.62, .12, 14), s * .6)); k.br(tubeX(.49, .7, 14)); });
  const bell = sub(b, F, 0, 1.6, 0, k => { k.me(rod([0, .9, 0], [0, 6, 0], .05, 6)); k.l(turn([[0, 1.0], [.35, .95], [.55, .5], [1.0, -.4], [1.1, -.9], [0, -.9]], 16)); k.m(turn([[1.02, -.4], [1.12, -.45], [1.16, -.8], [1.06, -.85]], 16)); k.g(turn([[0, -1.0], [.85, -.95], [.85, -.88], [0, -.88]], 16)); }); bell.scale.y = 1;
  const ping = pingRing(b, 0x7fe6ff, 4.3); g.userData = {footprint: [8, 8], anim: t => { b.position.y = Math.sin(t * .8) * .08; const d = .5 + .5 * Math.sin(t * .35); bell.position.y = 1.7 - d * 3.4; bell.children.forEach((m, i) => { if (!i) m.scale.y = 1; }); drum.rotation.x = d * 9; ping(t); }}; return g;
}

// Abyssal platform: round sea fort on four caissons, a wheel of hydrophone drums turning under a lit bridge. 12x12
export function deep_sonar_array() {
  const g = G(), k = new Kit(g, F);
  spin(4, (a, s, c) => { k.co(turn([[0, -4], [1.0, -4], [.8, 1.8], [0, 1.8]], 12), s * 4.6, 0, c * 4.6); k.m(turn([[1.2, 0], [1.25, .1], [1.15, .6], [.7, .6]], 12), s * 4.6, 1.2, c * 4.6); k.hz(turn([[.84, 0], [.9, .02], [.89, .4], [.82, .42]], 12), s * 4.6, .3, c * 4.6); k.l(turn([[0, 0], [.7, 0], [.7, .5], [.45, .9], [0, .9]], 10), s * 4.7, 2.5, c * 4.7); k.g(ring(.5, .06, 12), s * 4.7, 3.05, c * 4.7); }, Math.PI / 4);
  k.c2(turn([[0, 1.7], [5.6, 1.7], [5.8, 2.0], [5.8, 2.4], [0, 2.4]], 16)); k.l(turn([[5.62, 2.4], [5.8, 2.42], [5.8, 2.95], [5.62, 2.95]], 16)); k.d(turn([[0, 0], [2.9, 0], [2.7, .3], [0, .3]], 20), 0, 2.4); k.l(turn([[0, 0], [2.1, 0], [2.1, 1.1], [0, 1.1]], 12), 0, 4.0); k.m(turn([[0, 0], [2.4, 0], [2.2, .3], [1.3, .75], [0, .75]], 12), 0, 5.1); k.gs(turn([[2.12, .35], [2.16, .35], [2.16, .85], [2.12, .85]], 12), 0, 4.0); k.d(turn([[0, 0], [1.5, 0], [1.5, 1.6], [0, 1.6]], 12), 0, 2.6); k.me(rod([.6, 5.8, -.4], [.6, 8.6, -.4], .1)); k.me(rod([.1, 7.7, -.4], [1.1, 7.7, -.4], .05, 6)); k.rg(sph(.15, 8, 6), .6, 8.7, -.4); k.me(turn([[0, -7], [.45, -6.8], [.45, 1.8], [0, 1.8]], 10)); k.end();
  const wheel = sub(g, F, 0, 3.1, 0, k => { k.me(ring(3.7, .16, 28)); spin(8, (a, s, c) => { k.me(bar([s * 1.4, 0, c * 1.4], [s * 3.6, 0, c * 3.6], .14)); k.m(turn([[0, -.45], [.4, -.45], [.46, 0], [.4, .45], [0, .45]], 10), s * 3.7, 0, c * 3.7); k.g(turn([[0, 0], [.22, 0], [.22, .06], [0, .06]], 10), s * 3.7, .46, c * 3.7); }); });
  const deep = sub(g, F, 0, -5, 0, k => { spin(6, (a, s, c) => k.g(turn([[0, -.5], [.3, 0], [0, .5]], 8), s * 1.5, 0, c * 1.5)); k.me(ring(1.5, .1, 20)); mir(s => k.me(bar([0, 0, 0], [s * 1.45, 0, 0], .16))); k.me(bar([0, 0, -1.45], [0, 0, 1.45], .16)); }), ping = pingRing(g, 0x7fe6ff, 6.2);
  g.userData = {footprint: [12, 12], anim: t => { wheel.rotation.y = t * .35; deep.rotation.y = -t * .6; ping(t); }}; return g;
}

// Bobber: egg float with a collar of fins and a dipping lamp mast. 4x4
export function sonar_buoy() {
  const g = G(), b = sub(g, F, 0, 0, 0, k => { k.m(turn([[0, -.9], [.9, -.7], [1.4, 0], [1.25, .5], [.7, .75], [0, .75]], 18)); k.k(ring(1.4, .15, 20), 0, .08); k.l(turn([[0, .7], [.75, .7], [.55, 1.5], [.3, 1.8], [0, 1.8]], 12)); k.g(ring(.66, .07, 16), 0, 1.15); spin(3, (a, s, c) => { k.hz(side([[.55, .7], [1.2, .6], [1.05, .95], [.4, 1.9]], .12, .03), 0, 0, 0, 0, a); }); k.d(rod([0, 1.7, 0], [0, 3.3, 0], .06, 6)); k.d(turn([[0, 0], [.22, 0], [.22, .3], [0, .4]], 8), 0, 3.0); k.g(sph(.15, 8, 6), 0, 3.5); k.me(rod([0, -.8, 0], [0, -2.4, 0], .06, 6)); k.d(turn([[0, -.45], [.28, -.3], [.28, .3], [0, .45]], 10), 0, -2.6); });
  const ping = pingRing(g, 0x7fe6ff, 2.2); g.userData = {footprint: [4, 4], anim: t => { b.position.y = Math.sin(t * 1.1) * .12; b.rotation.z = Math.sin(t * .9) * .07; b.rotation.x = Math.cos(t * .7) * .05; ping(t); }}; return g;
}

// Rampart: a square bastion block, the same from all four sides, so runs join in both directions and at corners. 4x4
export function wall_segment() {
  const g = G(), k = new Kit(g, F), half = [[1.25, 0], [1.25, .5], [.85, .8], [.78, 2.5], [1.0, 2.62], [1.0, 3.0], [0, 3.0]];
  k.co(prism(sym(half), 4, 0)); k.co(prism(sym(half), 4, 0).rotateY(HP)); k.co(turn([[0, 0], [1.75, 0], [1.7, .7], [1.35, 1.0], [1.3, 2.6], [1.45, 2.8], [1.45, 3.15], [0, 3.15]], 8)); k.m(turn([[0, 0], [1.5, 0], [1.5, .28], [1.15, .5], [0, .5]], 8), 0, 3.12); mir(s => { k.m(bx(.85, .14, 1.0, .04), s * 1.57, 3.04, 0, 0, HP); k.m(bx(.85, .14, 1.0, .04), 0, 3.04, s * 1.57); });
  spin(4, (a, s, c) => { k.on('d', [s * 3, 2.1, c * 3], [-s, 0, -c], .7, .32); k.on('g', [s * 3, 2.1, c * 3], [-s, 0, -c], .5, .12, {t: .04}); }, Math.PI / 4); k.d(turn([[0, 0], [.4, 0], [.36, .12], [0, .12]], 12), 0, 3.6); k.end();
  g.userData = {footprint: [4, 4], tile: 4}; return g;
}

// Umbrella: a round magazine of six upright interceptor tubes that leans toward the threat, flanked by two fixed radar faces. 10x10
export function anti_missile() {
  const g = G(), k = new Kit(g, F); k.c2(slab(9.7, 9.7, .5, 2.4, .12)); k.co(turn([[0, 0], [3.3, 0], [3.0, .9], [0, .9]], 12), 0, .4); k.d(turn([[0, 0], [2.4, 0], [2.3, .18], [0, .18]], 24), 0, 1.3);
  mir(s => { k.m(side([[-1.3, 0], [1.1, 0], [.35, 2.5], [-.8, 2.7]], 1.5, .14), s * 3.7, .45, 2.4, 0, s * .6); const X = Math.sin(s * .6), Z = Math.cos(.6), at = [s * 3.7 + X * 3, 1.6, 2.4 + Z * 3]; k.on('cell', at, [-X, 0, -Z], 1.15, 1.7); k.on('g', at, [-X, 0, -Z], .9, .08); k.ol(bx(1.5, .7, .9, .1), s * 3.4, .85, -3.2, 0, s * -.4); }); k.end();
  const tur = sub(g, F, 0, 1.45, 0, k => { k.m(turn([[0, 0], [1.95, 0], [1.9, .45], [1.5, .7], [0, .7]], 16)); mir(s => { k.l(side([[-1.1, .4], [1.1, .4], [.5, 2.7], [-.5, 2.7]], .36, .08), s * 1.85); k.d(tubeX(.4, .16, 14), s * 2.08, 2.3); }); k.d(bx(1.2, .9, .6), 0, 1.0, -1.35); });
  const bG = sub(tur, F, 0, 2.3, 0, k => { k.me(tubeX(.28, 3.6)); k.m(turnZ([[0, 0], [1.2, 0], [1.45, .25], [1.45, .7], [0, .7]], 12), 0, 0, -1.2); k.l(turnZ([[1.4, 0], [1.5, .05], [1.5, .45], [1.4, .5]], 12), 0, 0, .75); k.d(turnZ([[0, 0], [.4, 0], [.4, 2.6], [0, 2.7]], 10), 0, 0, -.6);
    spin(6, (a, s, c) => { k.l(turnZ([[0, 0], [.42, 0], [.42, 2.7], [.47, 2.72], [.47, 2.95], [.33, 2.95], [.33, 2.7], [0, 2.7]], 12), s * .96, c * .96, -.8); k.red(turnZ([[0, 0], [.27, 0], [.2, .25], [0, .42]], 10), s * .96, c * .96, 1.85); k.g(ringZ(.44, .03, 12), s * .96, c * .96, 1.7); }); }, -1.0);
  const M = Array.from({length: 6}, (_, i) => mzl(bG, Math.sin(i * TAU / 6) * .96, Math.cos(i * TAU / 6) * .96, 2.4));
  g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [10, 10], anim: t => { tur.rotation.y = Math.sin(t * .5) * .9; bG.rotation.x = -1.0 + Math.sin(t * .8) * .12; }}; return g;
}

// Breakwater: long twin guns in a low sloped house, on a sea wall bastion with a wave-breaking prow. 8x8
export function coastal_gun() {
  const g = G(), k = new Kit(g, F); k.c2(plan([[-2.6, -3.9], [2.6, -3.9], [3.9, -2.4], [3.9, 1.4], [0, 4.3], [-3.9, 1.4], [-3.9, -2.4]], 1.4, .16), 0, -.9); k.co(plan([[-2.3, -3.5], [2.3, -3.5], [3.4, -2.2], [3.4, 1.2], [0, 3.7], [-3.4, 1.2], [-3.4, -2.2]], .9, .14), 0, .4); k.m(plan([[-2.4, -3.6], [2.4, -3.6], [3.52, -2.25], [3.52, 1.25], [0, 3.85], [-3.52, 1.25], [-3.52, -2.25]], .26, .06), 0, .72); k.k(bx(.3, .7, 1.2, .1), 3.75, -.1, -.6); k.k(bx(.3, .7, 1.2, .1), -3.75, -.1, -.6); k.d(turn([[0, 0], [2.55, 0], [2.45, .2], [0, .2]], 28), 0, 1.3); k.end();
  const tur = sub(g, F, 0, 1.5, -.2, k => { k.m(side([[-2.4, 0], [1.9, 0], [2.5, .5], [1.2, 1.75], [-1.9, 1.75], [-2.6, .9]], 3.4, .3)); mir(s => { k.l(side([[-2.1, .15], [1.5, .15], [1.95, .5], [.95, 1.45], [-1.7, 1.45], [-2.2, .8]], .2, .06), s * 1.75); k.d(bx(.14, .3, 1.2, .03), s * 1.87, .85, -.6); }); k.l(plan([[-1.1, .7], [1.1, .7], [1.1, -1.5], [-1.1, -1.5]], .3, .1), 0, 1.7); k.d(bx(3.6, .34, .5, .1), 0, 2.12, -.7); mir(s => k.g(sph(.15, 8, 6), s * 1.68, 2.12, -.5)); k.d(bx(1.6, .8, .5, .08), 0, .9, -2.6); k.d(rod([.9, 2, -1.3], [.9, 3.8, -1.5], .035, 6)); });
  const bG = sub(tur, F, 0, .95, 1.7, k => { k.d(tubeX(.55, 2.2, 14)); k.l(bx(2.4, .8, .6, .16), 0, 0, .4); mir(s => { k.me(gun(6.3, .19, {seg: 12}), s * .62, 0, .5); k.k(turnZ([[0, 0], [.34, 0], [.3, .8], [0, .8]], 10), s * .62, 0, .6); }); }, -.06);
  const M = [-1, 1].map(s => mzl(bG, s * .62, 0, 6.9)); g.userData = {muzzle: M[0], muzzles: M, turret: tur, barrel: bG, footprint: [8, 8], anim: t => { tur.rotation.y = Math.sin(t * .4) * .6; bG.rotation.x = -.06 + Math.sin(t * .7) * .06; }}; return g;
}

// Sentinel: a slim armoured watchtower on four raking legs with an open rotary gun gallery. 4x4
export function gatling_tower() {
  const g = G(), k = new Kit(g, F); k.c2(slab(4, 4, .4, .8, .1)); spin(4, (a, s, c) => { k.co(bar([s * 2.1, .3, c * 2.1], [s * 1.05, 4.3, c * 1.05], .5)); k.me(bar([s * 1.62, 2.1, c * 1.62], [c * 1.62, 2.1, -s * 1.62], .16)); }, Math.PI / 4); k.l(turn([[0, 0], [.75, 0], [.6, 3.8], [0, 3.8]], 8), 0, .4); k.m(turn([[0, 0], [1.2, 0], [1.75, .5], [1.75, .75], [0, .75]], 8), 0, 4.0); k.on('g', [0, 2.4, .95], [0, 0, -1], .18, 1.6); k.d(ladder(3.6), 0, .5, -.95); k.end();
  const tur = sub(g, F, 0, 4.75, 0, k => { k.d(turn([[0, 0], [1.3, 0], [1.25, .14], [0, .14]], 20)); k.m(turn([[0, 0], [1.05, 0], [1.05, .4], [.7, .6], [0, .6]], 12), 0, .1); mir(s => k.l(side([[-.7, .3], [.6, .3], [.25, 1.7], [-.4, 1.7]], .2, .05), s * .82)); k.ol(tubeX(.42, .7, 14), 0, .85, -.95); k.m(plan([[-1.1, .9], [1.1, .9], [1.2, -.9], [-1.2, -.9]], .18, .05), 0, 2.15, -.1); mir(s => { for (const z of [-.32, .16]) k.d(rod([s * .82, 1.5, z], [s * .82, 2.2, z], .07, 6)); }); k.g(sph(.1, 8, 6), .9, 2.38, -.7); });
  const bG = sub(tur, F, 0, 1.3, .05, k => { k.d(tubeX(.2, 1.8)); k.m(bx(.9, .75, 1.3, .12), 0, 0, -.1); k.l(turnZ([[0, 0], [.42, 0], [.42, .3], [0, .3]], 12), 0, 0, .55); }), rot = sub(bG, F, 0, 0, .8, k => { spin(6, (a, s, c) => k.me(tubeZ(.075, 2.3, 8), s * .23, c * .23)); for (const z of [.7, 2.05]) k.d(turnZ([[0, 0], [.36, 0], [.36, .16], [0, .16]], 12), 0, 0, z); });
  g.userData = {muzzle: mzl(bG, 0, 0, 3.2), turret: tur, barrel: bG, footprint: [4, 4], anim: t => { tur.rotation.y = Math.sin(t * .7) * 1; bG.rotation.x = -.02 + Math.sin(t * 1.2) * .1; rot.rotation.z = t * 6; }}; return g;
}
