// Vex Collective ships and submarines: stealth tumblehome hulls, trimarans, hydrofoils, rail turrets, flat stealth subs.
// Owned by the air-and-naval agent. Waterline at y = 0 (ships), centre at y = 0 (subs). Faces +z.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {fanGeo, mg, cg, mz, V3, limb, stAt, xAt, band, belt, wings2, fins2, NL, vloft} from './air_a.js';
import {dcRack} from './sea_a.js';

const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
const GL = () => glow(VC.glow), DIM = () => glow(0x7a2a10), WIN = () => toon(0x3a2418), HULL = () => toon(0x4a4a55), DECK = () => toon(0x2a2a31);
export const box = (w, h, d) => cg(`vbx${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
export const slit = (par, x, y, z, len, w = .07, rx = Math.PI / 2, ry = 0, rz = 0) => P(par, cap(w, len, 6), GL(), x, y, z, rx, ry, rz);

// flat deck plate following a loft at height dy
export function deck(par, st, dy, mat, z0 = -1e9, z1 = 1e9) {
  const a = Math.max(z0, st[0].z), b = Math.min(z1, st[st.length - 1].z), R = [];
  for (let i = 0; i <= 18; i++) { const z = a + (b - a) * i / 18; R.push([Math.max(.05, xAt(stAt(st, z), dy - .16) - .04), z]); }
  return P(par, wing([...R, ...R.slice().reverse().map(([x, z]) => [-x, z])], .34), mat, 0, dy - .1);
}
// tumblehome wave-piercer hull
export function hull(par, Lg, B, H) {
  const sz = Lg / 26, sw = B / 3.6, sh = H / 2.8;
  const st = [{z: -12, w: 3, h: 2.6, y: .6, n: 3, tt: .35, tb: .4}, {z: -8, w: 3.5, h: 2.8, y: .6, n: 3, tt: .35, tb: .45}, {z: 6, w: 3.6, h: 2.8, y: .6, n: 3, tt: .35, tb: .5}, {z: 11, w: 2, h: 2.8, y: .7, n: 3, tt: .4, tb: .8}, {z: 14, w: .1, h: 2.6, y: .9, n: 3, tb: .9}]
    .map(s => ({...s, z: s.z * sz, w: s.w * sw, h: s.h * sh, y: s.y * sh}));
  P(par, loft(st, 32), HULL());
  const dy = 2.0 * sh;
  deck(par, st, dy, DECK(), -11.9 * sz, 13.4 * sz);
  belt(par, st, .22 * sh, .3 * sh, M(), .06);
  belt(par, st, 1.15 * sh, .08, DIM(), .04, -10 * sz, 11 * sz);
  return {st, dy, sz, sw, sh};
}
// rail turret: hex base, faceted house, slab rails with glowing coils
export function turret(par, x, y, z, ry, s, nb, blen) {
  const t = G(); t.position.set(x, y, z); t.rotation.y = ry; par.add(t);
  P(t, cyl(1.15 * s, 1.25 * s, .3 * s, 6), D(), 0, .15 * s);
  const hs = [{z: -1.5 * s, w: 1.7 * s, h: .7 * s, y: .6 * s, n: 3, tt: .45}, {z: -1.05 * s, w: 2.4 * s, h: 1.0 * s, y: .7 * s, n: 3, tt: .45}, {z: .9 * s, w: 1.9 * s, h: .85 * s, y: .65 * s, n: 3, tt: .45}, {z: 1.4 * s, w: .7 * s, h: .4 * s, y: .55 * s, n: 3}];
  P(t, loft(hs), GR()); band(t, hs, -.2 * s, AU(), 0, .12 * s, .04);
  P(t, cyl(.16 * s, .2 * s, .35 * s, 6), D(), .55 * s, 1.25 * s, -.8 * s); P(t, sph(.1 * s, 8, 6), GL(), .55 * s, 1.45 * s, -.8 * s);
  const bg = G(); bg.position.set(0, .68 * s, 1.0 * s); t.add(bg);
  const ms = [], X = Array.from({length: nb}, (_, i) => (i - (nb - 1) / 2) * .58 * s), k = `${s}_${nb}_${blen}`;
  P(bg, mg('vtb' + k, () => X.map(x => [loft([{z: -.2 * s, w: .3 * s, h: .42 * s, n: 4}, {z: blen, w: .24 * s, h: .34 * s, n: 4}, {z: blen + .15 * s, w: .14 * s, h: .2 * s, n: 4}], 16), x])), D());
  P(bg, mg('vtc' + k, () => X.flatMap(x => [0, 1, 2].map(i => [tor(.23 * s, .045 * s, 12), x, 0, blen * (.35 + i * .22)]))), GL());
  for (const xo of X) {
    ms.push(mz(bg, xo, 0, blen + .3 * s));
  }
  return {t, bg, ms};
}
export function ciws(par, x, y, z, s = 1) {
  const c = G(); c.position.set(x, y, z); c.scale.setScalar(s); par.add(c);
  P(c, cyl(.45, .55, .4, 6), GR(), 0, .2);
  P(c, loft([{z: -.5, w: .7, h: .5, y: .65, n: 3, tt: .4}, {z: .4, w: .7, h: .5, y: .65, n: 3, tt: .4}, {z: .6, w: .3, h: .25, y: .62}]), M());
  for (const sx of [-1, 1]) P(c, barrel(.05, .9), ME(), sx * .14, .62, .5);
  mz(c, 0, .62, 1.45).userData.wt = ['flak', 'mg'];
  return c;
}
// faceted sensor pyramid with glowing panels
export function pyramid(par, x, y, z, w, h, top) {
  P(par, cyl(top, w, h, 4), GR(), x, y + h / 2, z, 0, Math.PI / 4);
  const ang = Math.atan2(w - top, h);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, r = (w + top) / 2 * .72;
    P(par, box(w * .5, h * .35, .05), i === 0 ? GL() : DIM(), x + Math.sin(a) * r, y + h * .55, z + Math.cos(a) * r, 0, a, 0).rotation.x = 0;
  }
  return ang;
}
export const sensorRing = (par, x, y, z, r) => { const g = G(); g.position.set(x, y, z); par.add(g); P(g, tor(r, .07, 24), GL(), 0, 0, 0, Math.PI / 2); P(g, mg('srg' + r, () => [[cyl(.08, .1, .8, 6), 0, -.4], ...[0, 1, 2].map(i => [cyl(.03, .03, r * 2, 6), 0, 0, 0, 0, i * Math.PI / 3, Math.PI / 2])]), D()); return g; };
export function vls(par, x, y, z, nx, nz, cell = .5) {
  P(par, box(nx * cell + .2, .16, nz * cell + .2), D(), x, y + .08, z);
  for (const lit of [0, 1]) P(par, mg(`vvls${lit}_${nx}_${nz}_${cell}`, () => { const q = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (!((i + j) % 3) == !!lit) q.push([box(cell * .78, .05, cell * .78), (i - (nx - 1) / 2) * cell, 0, (j - (nz - 1) / 2) * cell]); return q; }), lit ? GL() : GR(), x, y + .18, z);
  mz(par, x, y + .5, z).userData.wt = ['missile'];
}
export const outrigger = (par, x, len, y, mat) => P(par, loft([{z: -len / 2, w: .2, h: .3, y}, {z: -len / 2 + .8, w: .9, h: 1.2, y, tb: .5}, {z: len * .3, w: .9, h: 1.2, y, tb: .5}, {z: len / 2, w: .1, h: .5, y}]), mat, x);
export const roll = (b, t, k = 1) => { b.rotation.z = Math.sin(t * 1.1) * .022 * k; b.rotation.x = Math.sin(t * .7) * .008 * k; };

// ---------------- ships ----------------
// hydrofoil catamaran tender with a nano crane
export function builder_boat() {
  const g = G(), b = G(); g.add(b);
  const hs = [{z: -8, w: .4, h: .8, y: .5}, {z: -6.5, w: 1.5, h: 1.8, y: .5, tb: .5, tt: .2}, {z: 4, w: 1.5, h: 1.8, y: .5, tb: .5, tt: .2}, {z: 8, w: .1, h: 1.4, y: .7, tb: .8}];
  for (const sx of [-1, 1]) {
    P(b, loft(hs), HULL(), sx * 2.2); belt(b, hs, .1, .25, M(), .05).position.x = sx * 2.2;
    P(b, fin([[0, .5], [-1.6, .2], [-1.6, -.3], [0, -.6]], .14), D(), sx * 2.2, -.1, 4.5);
    P(b, fin([[0, .5], [-1.6, .2], [-1.6, -.3], [0, -.6]], .14), D(), sx * 2.2, -.1, -5.5);
  }
  for (const z of [4.5, -5.5]) P(b, wing([[-3, .5], [3, .5], [2.8, -.5], [-2.8, -.5]], .16), GR(), 0, -1.65, z);
  P(b, wing([[-2.8, -7], [2.8, -7], [2.8, 4.5], [1.2, 6.5], [-1.2, 6.5], [-2.8, 4.5]], .4), GR(), 0, 1.55);
  belt(b, [{z: -7, w: 5.7, h: .42, y: 1.55, n: 8}, {z: 4.5, w: 5.7, h: .42, y: 1.55, n: 8}], 1.55, .1, AU(), .05);
  const cab = [{z: 1, w: 3.4, h: 1.6, y: 2.5, n: 3, tt: .45}, {z: 4.0, w: 3.2, h: 1.6, y: 2.5, n: 3, tt: .45}, {z: 5.4, w: 1.6, h: .8, y: 2.1, n: 3, tt: .4}];
  P(b, loft(cab), M()); belt(b, cab, 2.75, .3, WIN(), .04, 3); belt(b, cab, 2.0, .08, GL(), .04);
  pyramid(b, 0, 3.3, 2.3, .9, 1.6, .2);
  const ring = sensorRing(b, 0, 5.4, 2.3, .55);
  for (const [x, z] of [[-1.5, -5], [1.4, -5.6], [-1.2, -3.2]]) { P(b, box(1.4, .9, 1.4), GR(), x, 2.2, z); P(b, box(1.45, .08, 1.45), GL(), x, 2.4, z); }
  const crane = G(); crane.position.set(.8, 1.75, -1.6); b.add(crane);
  P(crane, cyl(.7, .85, .6, 6), GR(), 0, .3);
  const arm = G(); arm.position.y = .6; crane.add(arm);
  limb(arm, V3(0, 0, 0), V3(0, 3.2, -2.6), .22, AU());
  limb(arm, V3(0, 3.2, -2.6), V3(0, 2.2, -4.6), .17, GR());
  P(arm, sph(.28, 12, 8), D(), 0, 3.2, -2.6);
  P(arm, cyl(.22, .12, .45, 6), D(), 0, 2.05, -4.75, -2.5);
  P(arm, sph(.16, 10, 8), GL(), 0, 1.85, -4.95);
  P(arm, tor(.28, .05, 12), GL(), 0, 1.92, -4.9, -2.5);
  const tip = mz(arm, 0, 1.8, -5.0);
  g.userData = {muzzle: tip, nano: tip, turret: crane, anim: t => { roll(b, t, 1.3); ring.rotation.y = t * 2.5; crane.rotation.y = Math.sin(t * .55) * .7; }};
  return g;
}

// hydrofoil patrol craft: twin rail gun, missile box, foils
export function patrol_boat() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -9, w: 2.4, h: 1.6, y: 1.5, n: 3, tt: .35, tb: .4}, {z: 4, w: 3.0, h: 1.8, y: 1.5, n: 3, tt: .35, tb: .5}, {z: 8, w: 1.4, h: 1.8, y: 1.55, n: 3, tt: .4, tb: .8}, {z: 10.6, w: .1, h: 1.6, y: 1.7, n: 3, tb: .9}];
  P(b, loft(st, 32), HULL()); belt(b, st, 1.0, .22, M(), .05); belt(b, st, 1.95, .07, DIM(), .04, -8, 8);
  const dy = 2.4; deck(b, st, dy, DECK(), -8.9, 10.4);
  for (const [z, sp] of [[6, 1.8], [-6.5, 2.6]]) {
    for (const sx of [-1, 1]) P(b, fin([[.5, .4], [-2.4, .15], [-2.4, -.4], [.5, -.6]], .14), D(), sx * Math.min(.95, sp * .4), 1.0, z, 0, 0, sx * .1);
    P(b, wing([[-sp, .5], [sp, .5], [sp, -.3], [-sp, -.3]], .16), GR(), 0, -1.35, z);
    slit(b, 0, -1.25, z + .35, sp * 2 - .4, .04, 0, 0, Math.PI / 2);
  }
  const sup = [{z: -3.6, w: 2.4, h: 1.8, y: dy + .9, n: 3, tt: .5}, {z: 1.4, w: 2.5, h: 1.9, y: dy + .95, n: 3, tt: .5}, {z: 3.0, w: 1.2, h: .9, y: dy + .45, n: 3, tt: .4}];
  P(b, loft(sup), M()); belt(b, sup, dy + 1.2, .3, WIN(), .04, -.4); belt(b, sup, dy + .3, .07, AU(), .04);
  pyramid(b, 0, dy + 1.8, -1.4, .7, 1.4, .15);
  const ring = sensorRing(b, 0, dy + 3.6, -1.4, .5);
  const gun = turret(b, 0, dy, 5.4, 0, .5, 2, 2.4);
  const mb = G(); mb.position.set(0, dy, -6.2); b.add(mb);
  for (const sx of [-1, 1]) { P(mb, box(.8, .7, 2.4), GR(), sx * .55, .55, 0, -.3); P(mb, box(.6, .5, .06), GL(), sx * .55, .9, 1.18, -.3); }
  dcRack(b, 0, dy, -8.0, GR(), GL(), .72);
  g.userData = {muzzle: gun.ms[0], muzzles: [...gun.ms, mz(mb, .55, 1.0, 1.4), mz(mb, -.55, 1.0, 1.4)], turret: gun.t, barrel: gun.bg, turrets: [gun.t], anim: t => {
    b.position.y = Math.sin(t * 1.6) * .08; b.rotation.z = Math.sin(t * 1.2) * .015; b.rotation.x = -.02; ring.rotation.y = t * 3; gun.t.rotation.y = Math.sin(t * .7) * .5;
  }};
  return g;
}

// stealth trimaran destroyer
export function destroyer() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 28, 3.9, 2.8);
  for (const sx of [-1, 1]) {
    outrigger(b, sx * 4.6, 13, .35, HULL()); belt(b, [{z: -6.5, w: .9, h: 1.2, y: .35}, {z: 4, w: .9, h: 1.2, y: .35}], .2, .2, M(), .04).position.x = sx * 4.6;
    P(b, wing([[0, -6.5], [4.4, -7.5], [4.4, -3.2], [0, -1]].map(([x, z]) => [x * sx, z]), .22), GR(), 0, 1.1);
  }
  const sup = [{z: -5.4, w: 3.2, h: 2.6, y: dy + 1.3, n: 3, tt: .45}, {z: 2.2, w: 3.4, h: 3.0, y: dy + 1.5, n: 3, tt: .45}, {z: 3.8, w: 2.0, h: 2.0, y: dy + 1.0, n: 3, tt: .5}, {z: 4.2, w: .4, h: .5, y: dy + .3}];
  P(b, loft(sup), M()); belt(b, sup, dy + .4, .08, AU(), .04);
  const br = [{z: -2.4, w: 2.1, h: 2.2, y: dy + 3.6, n: 3, tt: .6}, {z: 1.2, w: 2.2, h: 2.4, y: dy + 3.6, n: 3, tt: .6}, {z: 1.9, w: .7, h: .9, y: dy + 3.4, n: 3}];
  P(b, loft(br), GR()); belt(b, br, dy + 3.7, .25, WIN(), .04, -.5);
  for (const sx of [-1, 1]) slit(b, sx * .66, dy + 3.8, .5, .8, .05, 0, 0, sx * .35);
  pyramid(b, 0, dy + 4.6, -.8, .9, 2.2, .18);
  const ring = sensorRing(b, 0, dy + 7.3, -.8, .7);
  const t1 = turret(b, 0, dy, 8.2, 0, .8, 2, 3.4);
  vls(b, 0, dy, 5.4, 3, 3);
  vls(b, 0, dy, -9.4, 2, 4);
  const c1 = ciws(b, 0, dy + 2.55, -4.5), c2 = ciws(b, 0, dy + 4.72, .75, .7);
  P(b, tor(1.3, .05, 6), GL(), 0, dy + .12, -11.4, Math.PI / 2);
  dcRack(b, 0, dy, -11.6, GR(), GL(), .95);
  g.userData = {muzzle: t1.ms[0], muzzles: t1.ms, turret: t1.t, barrel: t1.bg, turrets: [t1.t], anim: t => { roll(b, t, .7); ring.rotation.y = t * 2; t1.t.rotation.y = Math.sin(t * .6) * .5; c1.rotation.y = Math.sin(t * 1.3) * 1.2; }};
  return g;
}

// wave-piercing cruiser: integrated pyramid tower, fore/aft rail turrets, VLS fields
export function cruiser() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 34, 5.0, 3.3);
  const sup = [{z: -6.5, w: 4.0, h: 3.0, y: dy + 1.5, n: 3, tt: .5}, {z: 3.5, w: 4.4, h: 3.4, y: dy + 1.7, n: 3, tt: .5}, {z: 5.5, w: 2.4, h: 2.2, y: dy + 1.1, n: 3, tt: .5}, {z: 6.0, w: .5, h: .5, y: dy + .3}];
  P(b, loft(sup), M()); belt(b, sup, dy + .45, .09, AU(), .04); belt(b, sup, dy + 2.4, .08, DIM(), .04);
  const tw = [{z: -3.5, w: 2.8, h: 3.4, y: dy + 4.6, n: 3, tt: .65}, {z: 2.4, w: 3.0, h: 3.8, y: dy + 4.8, n: 3, tt: .65}, {z: 3.3, w: 1.0, h: 1.4, y: dy + 4.2, n: 3}];
  P(b, loft(tw), GR()); belt(b, tw, dy + 4.5, .3, WIN(), .04, 0);
  for (const sx of [-1, 1]) for (const z of [-2, .5]) slit(b, sx * 1.05, dy + 5.0, z, .9, .06, 0, 0, sx * .5);
  pyramid(b, 0, dy + 6.4, -.6, 1.1, 2.8, .2);
  const ring = sensorRing(b, 0, dy + 9.8, -.6, .9);
  const ring2 = sensorRing(b, 0, dy + 3.75, -5.7, .6);
  // arrowhead stabiliser wings with floats: the only Vex ship that looks like a swept wing from above
  P(b, wing([[0, 6.0], [2.2, 4.4], [7.4, -6.2], [7.4, -9.6], [2.2, -7.6], [-2.2, -7.6], [-7.4, -9.6], [-7.4, -6.2], [-2.2, 4.4]], .5), GR(), 0, dy - .55);
  for (const sx of [-1, 1]) { outrigger(b, sx * 7.4, 8.5, .35, HULL()).position.z = -7.6; slit(b, sx * 5.0, dy - .22, -3.4, 5.6, .06, Math.PI / 2, 0, sx * .46); P(b, fin([[0, -7.4], [2.0, -9.4], [2.0, -10.2], [0, -9.6]], .16), M(), sx * 7.4, .8, 0, 0, 0, -sx * .2); }
  const A = turret(b, 0, dy, 11.0, 0, .95, 2, 4.2);
  const X = turret(b, 0, dy, -11.4, Math.PI, .85, 2, 3.6);
  vls(b, 0, dy, 7.6, 4, 4); vls(b, 0, dy, -8.0, 4, 2);
  for (const sx of [-1, 1]) {
    P(b, loft([{z: -3, w: .9, h: .8, n: 3, tt: .4}, {z: 2, w: .9, h: .8, n: 3, tt: .4}]), GR(), sx * 2.35, dy + .35);
    ciws(b, sx * 2.4, dy + .7, 0, .8);
    slit(b, sx * 2.4, dy + .1, -1, 4.2, .04);
  }
  P(b, tor(1.5, .05, 6), GL(), 0, dy + .12, -14.2, Math.PI / 2);
  g.userData = {muzzle: A.ms[0], muzzles: [...A.ms, ...X.ms], turret: A.t, barrel: A.bg, turrets: [A.t, X.t], anim: t => {
    roll(b, t, .6); ring.rotation.y = t * 1.8; ring2.rotation.y = -t * 2.4; const a = Math.sin(t * .5) * .5; A.t.rotation.y = a; X.t.rotation.y = Math.PI - a;
  }};
  return g;
}

// stealth trimaran battleship: three triple rail turrets, faceted citadel, sensor crown
export function battleship() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 44, 7.4, 4.2);
  for (const sx of [-1, 1]) {
    P(b, loft([{z: -18, w: .3, h: .6, y: .4}, {z: -16, w: 1.5, h: 2.0, y: .4, tb: .5, tt: .3}, {z: 10, w: 1.5, h: 2.0, y: .4, tb: .5, tt: .3}, {z: 16, w: .1, h: .8, y: .5}]), HULL(), sx * 7.2);
    belt(b, [{z: -16, w: 1.5, h: 2.0, y: .4}, {z: 10, w: 1.5, h: 2.0, y: .4}], .1, .26, M(), .04).position.x = sx * 7.2;
    P(b, wing([[0, -12], [3.6, -13], [3.6, 6], [0, 8]].map(([x, z]) => [x * sx, z]), .3), GR(), sx * 3.6, 1.4);
    for (const z of [-8, -2, 4]) ciws(b, sx * 6.4, 1.6, z, .9);
    slit(b, sx * 6.6, 1.5, -2, 15, .05);
  }
  const l1 = [{z: -9, w: 5.6, h: 3.0, y: dy + 1.5, n: 3, tt: .45}, {z: 4.5, w: 6.0, h: 3.2, y: dy + 1.6, n: 3, tt: .45}, {z: 6.6, w: 3.4, h: 2.2, y: dy + 1.1, n: 3, tt: .5}, {z: 7.2, w: .6, h: .5, y: dy + .3}];
  P(b, loft(l1), M()); belt(b, l1, dy + .4, .1, AU(), .04); belt(b, l1, dy + 2.2, .1, DIM(), .04);
  const l2 = [{z: -5, w: 4.0, h: 3.2, y: dy + 4.4, n: 3, tt: .55}, {z: 2.8, w: 4.4, h: 3.6, y: dy + 4.6, n: 3, tt: .55}, {z: 4.0, w: 1.4, h: 1.6, y: dy + 4.0, n: 3}];
  P(b, loft(l2), GR()); belt(b, l2, dy + 4.3, .3, WIN(), .04, -.5);
  const l3 = [{z: -3, w: 2.6, h: 2.6, y: dy + 7.2, n: 3, tt: .6}, {z: 1.6, w: 2.8, h: 2.8, y: dy + 7.3, n: 3, tt: .6}, {z: 2.4, w: .8, h: 1.0, y: dy + 7.0, n: 3}];
  P(b, loft(l3), M()); belt(b, l3, dy + 7.2, .22, WIN(), .04, .2);
  for (const sx of [-1, 1]) for (const z of [-3.5, -1, 1.5]) slit(b, sx * 1.55, dy + 4.8, z, 1.4, .07, 0, 0, sx * .45);
  pyramid(b, 0, dy + 8.4, -.6, 1.0, 2.8, .18);
  const crown = sensorRing(b, 0, dy + 11.8, -.6, 1.1);
  const crown2 = G(); crown2.position.set(0, dy + 10.4, -.6); b.add(crown2);
  P(crown2, tor(.92, .07, 24), D(), 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) P(crown2, box(1.6, .5, .06), GL(), Math.sin(i * 2.09) * .9, 0, Math.cos(i * 2.09) * .9, 0, i * 2.09, 0);
  const fun = [{z: -8.6, w: 2.0, h: 1.6, y: dy + 3.6, n: 3, tt: .3}, {z: -5.6, w: 2.4, h: 2.0, y: dy + 3.8, n: 3, tt: .3}];
  P(b, loft(fun), GR()); P(b, box(1.6, .06, 2.4), GL(), 0, dy + 4.82, -7.1);
  const A = turret(b, 0, dy, 15.0, 0, 1.35, 3, 6.4);
  P(b, cyl(1.9, 2.1, 1.3, 6), HULL(), 0, dy + .65, 9.6, 0, Math.PI / 6);
  const B2 = turret(b, 0, dy + 1.3, 9.6, 0, 1.35, 3, 6.4);
  const X = turret(b, 0, dy, -14.0, Math.PI, 1.35, 3, 6.4);
  vls(b, 0, dy, -10.0, 4, 2); vls(b, 0, dy, 12.2, 3, 2);
  P(b, tor(1.6, .06, 6), GL(), 0, dy + .12, -18.6, Math.PI / 2);
  g.userData = {muzzle: A.ms[1], muzzles: [...A.ms, ...B2.ms, ...X.ms], turret: A.t, barrel: A.bg, turrets: [A.t, B2.t, X.t], anim: t => {
    roll(b, t, .5); crown.rotation.y = t * 1.5; crown2.rotation.y = -t * .8;
    const a = Math.sin(t * .4) * .45; A.t.rotation.y = a; B2.t.rotation.y = a; X.t.rotation.y = Math.PI - a;
    const e = Math.max(0, Math.sin(t * .7)) * .18; A.bg.rotation.x = -e; B2.bg.rotation.x = -e; X.bg.rotation.x = -e;
  }};
  return g;
}

// ---------------- submarines ----------------
// flat manta stealth attack sub: blended wings, twin pump-jets
export function attack_sub() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -8, w: 1, h: .4}, {z: -6, w: 5, h: 1.2}, {z: 2, w: 7, h: 1.6}, {z: 6, w: 4, h: 1.3}, {z: 8.5, w: .6, h: .4}];
  P(b, loft(st, 32), GR());
  band(b, st, 4.5, D()); band(b, st, -3, D());
  P(b, wing([[3.3, 2], [7.4, -3.2], [7.4, -4], [3.2, -3.4], [-3.2, -3.4], [-7.4, -4], [-7.4, -3.2], [-3.3, 2]], .3), GR());
  wings2(b, [[3.1, 1.6], [7.2, -3.25], [7.2, -3.5], [3.0, 1.1]], .1, AU(), 0, .16);
  wings2(b, [[4.0, -3.3], [7.2, -3.75], [7.2, -3.95], [4.0, -3.5]], .1, M(), 0, .16);
  const hump = [{z: -2.5, w: .8, h: .5, y: .7}, {z: -1, w: 1.6, h: 1.0, y: .8, tt: .3}, {z: 2.4, w: 1.4, h: .9, y: .8, tt: .3}, {z: 4.4, w: .4, h: .3, y: .6}];
  P(b, loft(hump), M()); band(b, hump, .7, AU());
  P(b, fin([[0, -.5], [1.6, -2.4], [1.6, -3], [0, -2.6]], .16), M(), 0, .6);
  fins2(b, [[0, -4.8], [1.2, -6.0], [1.2, -6.5], [0, -6.3]], .14, M(), 2.0, .4, 0, .6);
  const fans = [];
  for (const sx of [-1, 1]) {
    P(b, loft([{z: -7.8, w: 1.0, h: .8}, {z: -6.2, w: 1.3, h: 1.0}, {z: -3, w: 1.2, h: .9}, {z: -2, w: .6, h: .5}]), GR(), sx * 1.7, 0);
    P(b, tor(.55, .1, 18), AU(), sx * 1.7, 0, -7.85);
    P(b, cyl(.5, .5, .04, 18), GL(), sx * 1.7, 0, -7.7, Math.PI / 2);
    P(b, cap(.06, 2.4, 6), GL(), sx * 5.0, .17, -2.4, Math.PI / 2, 0, 0).rotation.y = sx * .78;
    P(b, cap(.1, .4, 6), GL(), sx * .9, .25, 7.4, 0, 0, Math.PI / 2);
  }
  g.userData = {muzzle: mz(b, 0, 0, 8.8), muzzles: [mz(b, -.9, .25, 7.9), mz(b, .9, .25, 7.9)], anim: t => { b.position.y = Math.sin(t * .8) * .2; b.rotation.z = Math.sin(t * .6) * .04; }};
  return g;
}

// long stealth missile sub: blended missile hump with glowing hatches, X-tail, pump-jet duct
export function missile_sub() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -14, w: .4, h: .3}, {z: -12, w: 2.4, h: 1.5}, {z: -6, w: 4.2, h: 2.4, tt: .2}, {z: 8, w: 4.2, h: 2.4, tt: .2}, {z: 11.5, w: 2.8, h: 1.7}, {z: 13.4, w: .5, h: .4}];
  P(b, loft(st, 32), GR());
  for (const z of [10.6, 7.6, -7, -10]) band(b, st, z, D());
  belt(b, st, -.1, .2, M(), .05, -12, 13);
  const hump = [{z: -8, w: 2.0, h: .8, y: .9, n: 3}, {z: -6.4, w: 3.2, h: 1.4, y: 1.0, n: 3, tt: .3}, {z: 5.0, w: 3.2, h: 1.4, y: 1.0, n: 3, tt: .3}, {z: 7.4, w: 1.4, h: .8, y: .9, n: 3}];
  P(b, loft(hump), GR()); belt(b, hump, 1.25, .08, AU(), .04, -6.5, 5.5);
  for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) {
    const z = -4.8 + i * 2.2, x = sx * .62;
    P(b, cg('vh', () => cyl(.42, .42, .1, 6)), D(), x, 1.66, z);
    P(b, cg('vhr', () => tor(.42, .05, 6)), (i + (sx > 0 ? 1 : 0)) % 2 ? GL() : DIM(), x, 1.72, z, Math.PI / 2);
  }
  const sail = [{z: 6.6, w: .3, h: 2.0, y: 1.6, n: 3}, {z: 7.6, w: 1.1, h: 2.2, y: 1.7, n: 3, tt: .45}, {z: 9.6, w: 1.0, h: 2.0, y: 1.6, n: 3, tt: .45}, {z: 10.8, w: .3, h: 1.4, y: 1.2}];
  P(b, loft(sail), M()); band(b, sail, 8.6, AU());
  slit(b, 0, 2.55, 8.4, 1.2, .04);
  wings2(b, [[0, .6], [2.0, .2], [2.0, -.4], [0, -.6]], .16, GR(), 1.9, 0, 8.4);
  for (const a of [.785, 2.356, 3.927, 5.498]) P(b, cg('xt', () => wing([[0, 0], [2.4, -.8], [2.4, -1.6], [0, -1.8]], .16)), M(), Math.cos(a) * .5, Math.sin(a) * .5, -10.6, 0, 0, a);
  P(b, lathe([[1.2, -.8], [1.35, -.5], [1.3, .6], [1.1, .8], [1.0, .4], [1.05, -.5]], 6).rotateX(Math.PI / 2), GR(), 0, 0, -13.2);
  P(b, cyl(1.0, 1.0, .04, 6), GL(), 0, 0, -13.4, Math.PI / 2);
  const pr = G(); pr.position.z = -13.1; b.add(pr);
  P(pr, fanGeo(7, .15, 1.0, .24), ME());
  for (const sx of [-1, 1]) P(b, cap(.09, .5, 6), GL(), sx * .7, .2, 13.0, 0, 0, Math.PI / 2);
  g.userData = {muzzle: mz(b, .62, 1.9, -.4), muzzles: [mz(b, .62, 1.9, -.4), mz(b, -.62, 1.9, 1.8), mz(b, 0, 0, 13.6)], anim: t => { pr.rotation.z = t * 5; b.position.y = Math.sin(t * .65) * .2; b.rotation.z = Math.sin(t * .5) * .03; }};
  return g;
}
