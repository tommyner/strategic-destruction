// Long-range guns (ARTILLERY, round 7): four buildings and one march gun per faction. Original shapes. +z = forward, y up, ground y = 0.
// userData.recoil = metres the barrel slides back after a shot (play_models.pose), userData.unfold(k) = 0 marching .. 1 ready to fire.
import {sub, mir, spin, mzl, Kit, G, side, plan, bx, slab, turn, turnZ, tubeX, tubeZ, ring, ringZ, bar, rod, gun, prism, TAU, HP} from './art_kit.js';
import {DEFS} from './economy.js';

const base = (g, f, r, h, seg) => { const k = new Kit(g, f); // stepped foot, kerb in paint, steel race
  k.c2(turn([[0, 0], [r, 0], [r, h * .4], [r * .96, h * .5], [0, h * .5]], seg)); k.co(turn([[0, 0], [r * .88, 0], [r * .8, h * .5], [0, h * .5]], seg), 0, h * .48);
  k.m(turn([[r * .9, 0], [r * .91, h * .06], [r * .86, h * .3], [r * .84, h * .3]], seg), 0, h * .48); k.d(turn([[0, 0], [r * .66, 0], [r * .65, h * .24], [0, h * .24]], 28), 0, h * .96); return k; };
const done = (g, tur, bG, len, fp, el, recoil) => { bG.rotation.x = -el; g.userData = {muzzle: mzl(bG, 0, 0, len), turret: tur, barrel: bG, footprint: [fp, fp], recoil, anim: t => { tur.rotation.y = Math.sin(t * .25) * .35; bG.rotation.x = -el + Math.sin(t * .4) * .05; }}; return g; };
const rings = (k, c, n, z0, dz, r0, dr, t, seg) => { for (let i = 0; i < n; i++) k[c](ringZ(r0 + dr * i, t, seg), 0, 0, z0 + dz * i); };

// ---------- tier 2: one heavy short gun ----------
function loneA() { // Anvil: stubby siege tube in an open horseshoe breastwork
  const g = G(), k = base(g, 'a', 5.9, 1.2, 12); for (let i = 0; i < 7; i++) { const a = .75 + i * (TAU - 1.5) / 6; k.co(bx(2.5, 1.2, 1.0, .2), Math.sin(a) * 4.9, 1.55, Math.cos(a) * 4.9, 0, a); k.m(bx(2.3, .25, 1.1, .06), Math.sin(a) * 4.9, 2.2, Math.cos(a) * 4.9, 0, a); }
  mir(s => { for (let i = 0; i < 3; i++) k.br(turn([[0, 0], [.3, 0], [.3, .9], [0, 1.5]], 8), s * 3.75, 1.15, -1.8 + i * .8); }); k.end();
  const tur = sub(g, 'a', 0, 1.35, 0, k => { k.m(slab(4.2, 5.4, .6, 1, .1), 0, 0, -.3); mir(s => { k.l(side([[-2, .5], [1.8, .5], [.9, 3.3], [-.8, 3.3]], .6, .1), s * 1.55); k.d(tubeX(.6, .3), s * 1.95, 2.7, 0); }); k.hz(bx(3, .1, .5, .03), 0, .66, -2.6); });
  const bG = sub(tur, 'a', 0, 2.7, 0, k => { k.d(tubeX(.4, 3)); k.m(bx(2.1, 2, 2.4, .35), 0, 0, -.7); k.l(turnZ([[0, 0], [1.1, 0], [1.05, 2.6], [.9, 3], [0, 3]], 14), 0, 0, .3); k.me(turnZ([[0, 0], [.78, 0], [.7, 5], [0, 5]], 16), 0, 0, 3); k.d(bx(2.3, 1.5, 1.3, .3), 0, 0, 7.6); mir(s => k.me(tubeZ(.2, 4.4), s * .75, 1.1, -.6)); });
  return done(g, tur, bG, 8.6, 12, .75, 1.3);
}
function loneV() { // Ember: coil mortar slung in three claws
  const g = G(), k = base(g, 'v', 5.9, 1.2, 6); spin(3, (a, s, c) => { k.m(prism([[-.7, 0], [.7, 0], [.25, 2.7], [-.25, 2.7]], .8, .12).rotateX(-.35), s * 4.9, .72, c * 4.9, 0, a); k.on('l', [s * 9, 1.9, c * 9], [-s, 0, -c], .34, 1.7, {t: .08}); }, Math.PI); k.end();
  const tur = sub(g, 'v', 0, 1.35, 0, k => { k.d(turn([[0, 0], [3, 0], [2.5, .8], [0, .8]], 6)); mir(s => { k.m(side([[-2.4, .4], [2.4, .4], [.2, 3.8], [-1.2, 2.8]], .5, .1), s * 1.5); k.l(tubeX(.55, .3, 6), s * 1.85, 2.6, 0); }); k.g(ring(2.7, .08, 6), 0, .5); });
  const bG = sub(tur, 'v', 0, 2.6, 0, k => { k.me(tubeX(.4, 2.9)); k.d(turnZ([[0, 0], [.7, .1], [1.2, 1], [1.1, 3.4], [.75, 3.8], [0, 3.8]], 6), 0, 0, -1.8); k.d(turnZ([[0, 0], [.62, 0], [.5, 7], [0, 7]], 6), 0, 0, 1.8); rings(k, 'g', 4, 2.6, 1.4, .68, -.025, .12, 6); k.m(turnZ([[.5, 0], [1.05, .3], [.95, 1.3], [.5, 1]], 6), 0, 0, 7.8); });
  return done(g, tur, bG, 9.1, 12, .75, 1.2);
}
// ---------- tier 3: the long barrel ----------
function farA() { // Farreach: barrel stiffened by a king post and stays
  const g = G(), k = base(g, 'a', 8, 1.6, 8); spin(4, (a, s, c) => { k.c2(bx(2.6, 1.3, 1.8, .25), s * 6.9, .95, c * 6.9, 0, a); k.m(bx(2.2, .24, 1.5, .08), s * 6.9, 1.65, c * 6.9, 0, a); }, Math.PI / 4); k.end();
  const tur = sub(g, 'a', 0, 1.9, 0, k => { k.m(plan([[-2.4, 4.4], [2.4, 4.4], [4, 2], [4, -4.4], [2.8, -6.4], [-2.8, -6.4], [-4, -4.4], [-4, 2]], 1.1, .18)); mir(s => { k.l(side([[-3.4, 1], [2.8, 1], [1, 5.6], [-1.1, 5.6]], .9, .15), s * 2.3); k.d(tubeX(.9, .4), s * 2.9, 4.7, 0); k.l(bx(1.2, 1.7, 3.2, .2), s * 3, 1.9, -4.2); }); k.g(bx(3, .14, .1, .03), 0, .75, 4.45); });
  const bG = sub(tur, 'a', 0, 4.7, 0, k => { k.d(tubeX(.6, 4.6)); k.m(bx(2.6, 2.5, 4.4, .4), 0, 0, -1.2); k.d(bx(2, 1.9, 1.4, .3), 0, 0, -4); k.me(gun(23, .62, {seg: 14}), 0, 0, 1); k.l(turnZ([[0, 0], [1.2, 0], [1.1, 4.4], [.8, 5], [0, 5]], 12), 0, 0, 1);
    k.l(bar([0, .8, 8], [0, 3.4, 8], .5)); mir(s => { k.d(rod([s * .15, 3.3, 8], [s * .15, 1.2, -2.6], .13)); k.d(rod([s * .15, 3.3, 8], [s * .15, .6, 19], .13)); }); k.m(bx(1.7, 1.7, .8, .15), 0, 0, 8); k.m(bx(1.5, 1.5, .7, .15), 0, 0, 14); });
  return done(g, tur, bG, 24, 16, .3, 2.2);
}
function farV() { // Javelin: two long blades with the shell between them
  const g = G(), k = base(g, 'v', 8, 1.6, 6); spin(6, (a, s, c) => k.l(prism([[-.5, 0], [.5, 0], [0, 1.7]], .5, .08).rotateX(-.3), s * 7, .8, c * 7, 0, a), Math.PI / 6); k.end();
  const tur = sub(g, 'v', 0, 1.9, 0, k => { k.d(turn([[0, 0], [4.6, 0], [3.8, 1.1], [0, 1.1]], 6)); k.m(plan([[0, 5.6], [2.8, 1], [3.8, -5.8], [1.6, -4.2], [-1.6, -4.2], [-3.8, -5.8], [-2.8, 1]], 1, .15), 0, .8); mir(s => { k.m(side([[-4.4, 1.2], [2.6, 1.2], [.4, 5.8], [-1.8, 5]], .6, .1), s * 2.1); k.l(tubeX(.8, .4, 6), s * 2.55, 4.5, 0); k.g(tubeZ(.25, 3), s * 3, 2, -4); }); });
  const bG = sub(tur, 'v', 0, 4.5, 0, k => { k.me(tubeX(.55, 4.2)); k.d(turnZ([[0, 0], [1, .3], [1.6, 2], [1.4, 5], [.8, 6], [0, 6]], 6), 0, 0, -4); mir(s => k.d(side([[1, -.9], [21, -.35], [24, 0], [21, .45], [1, 1.1]], .36, .06), s * .62)); k.g(tubeZ(.16, 20), 0, 0, 1.6); for (let i = 0; i < 6; i++) k[i % 2 ? 'l' : 'm'](bx(2 - i * .1, 2.2 - i * .16, .6, .3), 0, 0, 3.5 + i * 3.1); });
  return done(g, tur, bG, 24.2, 16, .3, 1.8);
}
// ---------- tier 4: 1700 m ----------
function highA() { // Highspan: barrel carried between two A-frame towers with a counterweight
  const g = G(), k = base(g, 'a', 11, 2, 8); spin(8, (a, s, c) => k.c2(bx(2.8, 2.2, 1.6, .25), s * 9.9, 1.3, c * 9.9, 0, a)); k.end();
  const tur = sub(g, 'a', 0, 2.4, 0, k => { k.m(slab(11, 15, 1.4, 2.6, .2), 0, 0, -1); mir(s => { k.l(bar([s * 4.2, 1.2, 5], [s * 3.5, 11.4, 0], 1.1)); k.l(bar([s * 4.2, 1.2, -5.4], [s * 3.5, 11.4, 0], 1.1)); k.m(bar([s * 4, 4.8, 3.2], [s * 4, 4.8, -3.5], .7)); k.m(bx(1.7, 2.4, 2.8, .3), s * 3.5, 10.4, 0); k.g(tubeX(.6, .3), s * 4.45, 10.4, 0); k.l(bx(2, 2.6, 4, .25), s * 3.9, 2.6, -5.6); }); k.gs(bx(2.6, 1.1, .2, .05), 0, 2.4, 5.7); k.m(bx(3.4, 1.9, 2.2, .3), 0, 2.2, 4.6); });
  const bG = sub(tur, 'a', 0, 10.4, 0, k => { k.d(tubeX(.9, 6)); k.m(bx(3.6, 3.4, 6, .5), 0, 0, -.6); k.d(bx(4.4, 4, 3, .5), 0, -.2, -6.2); k.me(bx(2.4, 2.2, 1.8, .2), 0, 0, -4.1); k.l(turnZ([[0, 0], [1.6, 0], [1.4, 9], [0, 9]], 12), 0, 0, 2.2); k.me(gun(35, .85, {seg: 14}), 0, 0, 3); mir(s => { k.l(bar([s * .7, -1.6, 3], [s * .4, -1, 28], .35)); for (let i = 0; i < 6; i++) k.d(rod([s * .6, -1.5, 5 + i * 4], [0, 0, 7 + i * 4], .13)); }); for (let i = 0; i < 4; i++) k.m(bx(2.3, 2.3, .8, .3), 0, -.1, 12 + i * 6); });
  return done(g, tur, bG, 38, 22, .32, 3);
}
function highV() { // Stormneedle: a needle through a standing ring cradle
  const g = G(), k = base(g, 'v', 11, 2, 6); spin(6, (a, s, c) => { k.m(prism([[-1.1, 0], [1.1, 0], [.3, 4.6], [-.3, 4.6]], 1.1, .15).rotateX(.3), s * 9.6, .8, c * 9.6, 0, a); k.on('g', [s * 14, 2.8, c * 14], [-s, 0, -c], .5, 2.4, {t: .07}); }); k.end();
  const tur = sub(g, 'v', 0, 2.4, 0, k => { k.d(turn([[0, 0], [7, 0], [6, 1.5], [0, 1.5]], 6)); k.g(ring(6.3, .12, 6), 0, 1.1); mir(s => { k.m(side([[-6.4, .8], [5.6, .8], [2, 7], [-.4, 10.6], [-3, 7]], 1, .15), s * 5); k.l(side([[-4, 1.2], [3, 1.2], [0, 7]], .3, .06), s * 5.7); k.l(tubeX(1.1, .6, 6), s * 5.4, 9.2, -.3); }); });
  const bG = sub(tur, 'v', 0, 9.2, -.3, k => { k.m(ringZ(4.1, .55, 12)); k.g(ringZ(3.45, .14, 24)); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + HP; k.l(bar([Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0], [Math.cos(a) * 3.9, Math.sin(a) * 3.9, 0], .6)); }
    k.d(turnZ([[0, 0], [1.1, 1], [2, 4], [1.8, 8], [1.1, 12], [.5, 34], [0, 46]], 6), 0, 0, -8); rings(k, 'g', 7, 7, 3.6, 1.07, -.098, .15, 6); mir(s => k.l(plan([[s * .8, -7], [s * 3.2, -9.6], [s * 1.2, -2]].slice(0, 3).sort((p, q) => s * (p[0] - q[0])), .3, .05))); });
  return done(g, tur, bG, 38, 22, .32, 2.4);
}
// ---------- tier 4: 2700 m ----------
function worldA() { // Worldspan: a bridge girder carries the tube, side chambers push the shell again and again
  const g = G(), k = base(g, 'a', 15, 2.4, 12); k.me(ring(12.6, .3, 40), 0, 2.4); spin(6, (a, s, c) => { k.c2(bx(4, 3, 2.4, .35), s * 13.3, 1.8, c * 13.3, 0, a); k.hz(bx(3.4, .3, .4, .05), s * 13.3, 3.4, c * 13.3, 0, a); }); k.end();
  const tur = sub(g, 'a', 0, 2.8, 0, k => { k.m(slab(15, 23, 2, 4, .3)); mir(s => { k.l(side([[-9, 1.8], [7.5, 1.8], [2.6, 14.6], [-3.4, 14.6]], 1.8, .3), s * 5); k.m(side([[-6.5, 3], [5, 3], [1.6, 11], [-2.6, 11]], .5, .1), s * 6.1); k.d(tubeX(1.8, .8, 18), s * 6, 12.4, 0); k.g(tubeX(.9, .3), s * 6.5, 12.4, 0); for (let i = 0; i < 3; i++) k.l(turn([[0, 0], [1.1, 0], [1.1, 4], [.7, 4.8], [0, 4.8]], 12), s * 6, 1.9, -5.4 - i * 2.2); });
    k.l(bx(2, 15, 2, .3), 0, 9, -10); k.m(bar([0, 16.4, -10.6], [0, 16.4, -4.4], 1.3)); k.d(rod([0, 16, -5], [0, 12.6, -5], .1)); k.gs(bx(4, 1.4, .2, .05), 0, 3.6, 10); k.m(bx(5, 2.4, 3, .4), 0, 3.2, 8.4); });
  const bG = sub(tur, 'a', 0, 12.4, 0, k => { k.d(tubeX(1.3, 9)); k.m(bx(5.2, 5, 8, .7), 0, 0, -.8); k.d(bx(4, 3.8, 3, .5), 0, 0, -6); k.me(gun(54, 1.25, {seg: 16}), 0, 0, 3); k.l(turnZ([[0, 0], [2.2, 0], [2, 8], [0, 8]], 14), 0, 0, 3);
    mir(s => { k.m(bar([s * 1.5, -2.4, 2], [s * .9, -1.8, 46], .6)); for (let i = 0; i < 8; i++) k.l(rod([s * (1.5 - i * .06), -2.3, 6 + i * 5], [s * .6, 0, 8.5 + i * 5], .2)); for (let i = 0; i < 5; i++) { const z = 14 + i * 7; k.d(rod([s * .8, .2, z], [s * 3.2, .9, z - 3.4], .6)); k.g(rod([s * 3.2, .9, z - 3.4], [s * 3.6, 1.02, z - 4], .62)); } }); for (let i = 0; i < 5; i++) k.m(bx(3.4, 3.4, 1.1, .5), 0, -.3, 14.6 + i * 7); });
  return done(g, tur, bG, 57, 30, .4, 4.5);
}
function worldV() { // Nightfall lance: three spines converge on a chain of growing rings
  const g = G(), k = base(g, 'v', 15, 2.4, 6); spin(6, (a, s, c) => { k.m(prism([[-1.8, 0], [1.8, 0], [.3, 8], [-.3, 8]], 1.5, .2).rotateX(.32), s * 13, 1, c * 13, 0, a); k.l(prism([[-.5, 0], [.5, 0], [0, 5]], .4, .06).rotateX(.32), s * 13.6, 1.6, c * 13.6, 0, a); k.g(bx(2.6, .2, .3, .05), s * 10.9, 2.4, c * 10.9, 0, a); }, Math.PI / 6); k.end();
  const tur = sub(g, 'v', 0, 2.8, 0, k => { k.d(turn([[0, 0], [10, 0], [8.4, 2.2], [0, 2.2]], 6)); k.g(ring(9, .18, 6), 0, 1.6); k.m(plan([[0, 11], [4.4, 3], [7, -11], [2.4, -7.6], [-2.4, -7.6], [-7, -11], [-4.4, 3]], 1.4, .2), 0, 1.8); mir(s => { k.m(side([[-9.6, 2], [6.6, 2], [3, 9], [-.2, 15.4], [-4.4, 10]], 1.4, .2), s * 5); k.l(tubeX(1.7, .9, 6), s * 5.8, 12.4, -.6); k.g(tubeX(.9, 1.1, 6), s * 5.9, 12.4, -.6); k.l(side([[-12, 5], [-5, 3.6], [-3.4, 9]], .4, .08), s * 5.2); }); });
  const bG = sub(tur, 'v', 0, 12.4, -.6, k => { k.me(tubeX(1.2, 9.4)); k.d(turnZ([[0, 0], [1.6, 1], [3.2, 5], [2.8, 11], [1.4, 15], [0, 15]], 6), 0, 0, -8); k.g(tubeZ(.4, 50), 0, 0, 6);
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + HP, c = Math.cos(a), s = Math.sin(a); k.d(bar([c * 1.8, s * 1.8, 2], [c * 1.35, s * 1.35, 56], .7, .9)); k.l(bar([c * 2.5, s * 2.5, 4], [c * 1.8, s * 1.8, 34], .35)); } for (let i = 0; i < 9; i++) k[i % 3 ? 'm' : 'l'](turnZ([[1.5, 0], [2.3 + i * .09, .1], [2.3 + i * .09, .9], [1.5, 1]], 6), 0, 0, 9 + i * 5.4); });
  return done(g, tur, bG, 57.5, 30, .4, 3.6);
}
// ---------- tier 3 on the march: lies flat while driving, spreads its feet and raises the barrel to fire ----------
function march(f) {
  const g = G(), A = f === 'a', k = new Kit(g, f), H = A ? 2.5 : 2.3;
  if (A) { mir(s => { for (const z of [-5.4, 5]) { k.d(side([[z - 4, .7], [z - 3.2, 0], [z + 3.2, 0], [z + 4, .7], [z + 3.4, 1.9], [z - 3.4, 1.9]], 1.5, .12), s * 2.9); for (let i = 0; i < 4; i++) k.me(tubeX(.6, 1.5, 10), s * 3.02, .75, z - 2.4 + i * 1.6); k.m(bx(1.9, .3, 7, .08), s * 2.9, 2.05, z); } }); k.m(slab(4.6, 19, 1, .8, .12), 0, 1.4, -.2); k.l(bx(3.6, 1.7, 2.6, .3), 0, 3.1, 7.6); k.gs(bx(3, .7, .2, .05), 0, 3.4, 8.9); }
  else { mir(s => { for (const z of [-6, 5.4]) { k.d(plan([[-1.5, -2.6], [1.5, -2.6], [1.8, 1.4], [0, 3.6], [-1.8, 1.4]], .8, .15), s * 3, .6, z); k.g(plan([[-1.1, -2], [1.1, -2], [1.3, 1.2], [0, 2.8], [-1.3, 1.2]], .2, .04), s * 3, .4, z); k.l(bar([s * 1, 2, z], [s * 3, 1.3, z], .7)); } }); k.m(plan([[0, 10], [2, 6], [1.5, -3], [2.5, -9.6], [-2.5, -9.6], [-1.5, -3], [-2, 6]], 1, .15), 0, 1.4); k.gs(bx(1.5, .5, 1.8, .15), 0, 2.6, 6.6); }
  k.end();
  const feet = []; for (const s of [-1, 1]) for (const z of [-7.4, .4]) { const o = sub(g, f, s * 2.2, 2, z, k => { k[A ? 'l' : 'm'](bar([0, 0, 0], [s * 4.6, 0, 0], .8)); k.d(bar([s * 4.4, .3, 0], [s * 4.4, -1.1, 0], .9)); k.d(bx(1.9, .4, 2.4, .1), s * 4.4, -1.2, 0); }); feet.push([o, s]); }
  const tur = sub(g, f, 0, H, -3.4, k => { k.d(turn([[0, 0], [2, 0], [1.9, .4], [0, .4]], A ? 20 : 6)); mir(s => k[A ? 'l' : 'm'](side([[-2.6, .3], [1.8, .3], [.7, 2.4], [-.8, 2.6]], .5, .1), s * 1.35)); });
  const bG = sub(tur, f, 0, 1.9, 0, k => { k.me(tubeX(.4, 3)); if (A) { k.m(bx(1.7, 1.6, 3.6, .3), 0, 0, -1.2); k.me(gun(17.5, .42, {seg: 12}), 0, 0, .5); k.l(turnZ([[0, 0], [.8, 0], [.7, 5], [0, 5]], 12), 0, 0, .5); mir(s => k.d(tubeZ(.17, 6), s * .6, .6, -.5)); } else { k.d(turnZ([[0, 0], [.9, .6], [1.1, 2], [.7, 5], [0, 5]], 6), 0, 0, -3); mir(s => k.d(side([[1, -.5], [16, -.2], [18, 0], [16, .3], [1, .6]], .26, .05), s * .4)); k.g(tubeZ(.12, 15), 0, 0, 1.4); for (let i = 0; i < 4; i++) k.l(bx(1.3, 1.4, .5, .2), 0, 0, 3 + i * 3.6); } });
  const unfold = q => { for (const [o, s] of feet) { o.rotation.z = s * (1 - q) * 1.45; o.position.y = 2 - q * .55; } }; unfold(0);
  g.userData = {muzzle: mzl(bG, 0, 0, 18), turret: tur, barrel: bG, recoil: 1.8, refLen: 20, unfold, anim: t => { const q = Math.min(1, Math.max(0, 1.2 * Math.sin(t * .5) + .5)); unfold(q); bG.rotation.x = -.6 * q; }}; return g;
}

const E = (id, cat, tier, label, a, v, build, o = {}) => ({id, cat, tier, label, ...o, a: {name: a[0], role: a[1], stats: a[2], size: a[3] || `Footprint ${(DEFS[id].footprint || []).join('×')}`, build: build[0]}, v: {name: v[0], role: v[1], stats: v[2], size: v[3] || a[3] || `Footprint ${(DEFS[id].footprint || []).join('×')}`, build: build[1]}});
const LR = 'Long-range guns', AP = 'Apex weapons';
export const CATALOG = [
  E('lone_howitzer', LR, 2, 'Lone howitzer', ['Anvil siege howitzer', 'Long range for little metal. One stubby heavy tube in an open breastwork; a slow, loud knock on a far door.', [2, 0, 4, 1]], ['Ember coil mortar', 'Long range for little metal. A coil tube slung between three claws.', [1, 0, 4, 2]], [loneA, loneV]),
  E('farreach_cannon', LR, 3, 'Farreach cannon', ['Farreach king-post gun', 'Very long range. A thin barrel held straight by a king post and steel stays; a slow, heavy shell.', [3, 0, 5, 1]], ['Javelin blade gun', 'Very long range. Two long blades hold the shell between them.', [2, 0, 5, 2]], [farA, farV], {sc: .42}),
  E('highspan_cannon', AP, 4, 'Highspan cannon', ['Highspan tower gun', 'Fires over a large map. Two towers carry the barrel, a counterweight balances it.', [4, 0, 5, 1]], ['Stormneedle', 'Fires over a large map. A long needle hangs in a standing ring.', [3, 0, 5, 1]], [highA, highV], {sc: .24}),
  E('worldspan_cannon', AP, 4, 'Worldspan cannon', ['Worldspan bridge gun', 'The longest gun there is. Side chambers along a bridge girder push the shell on; it drinks a power plant dry.', [5, 0, 5, 1]], ['Nightfall lance', 'The longest gun there is. Three spines and nine rings throw a shell across an ocean.', [4, 0, 5, 1]], [worldA, worldV], {sc: .16})
];
export const UNITS = [E('march_artillery', 'Artillery', 3, 'March gun', ['Drover march gun', 'Drives with the barrel flat, spreads four feet and raises it to fire. Cannot shoot while it moves.', [3, 1, 5, 1], '≈ 28 m with barrel'], ['Outrider lance', 'Hovers with the barrel flat, sets down four feet and raises it to fire. Cannot shoot while it moves.', [2, 2, 5, 1]], [() => march('a'), () => march('v')])];
