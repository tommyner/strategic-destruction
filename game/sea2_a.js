// Aegis Union, round 3: construction submarine, heavy and apex submarines, carrier and flagship.
// Owned by the air-and-naval agent. Waterline at y = 0 (ships), centre at y = 0 (subs). Faces +z (starboard is -x).
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {mg, fanGeo, cg, mz, V3, limb, stAt, xAt, band, belt, wings2, fins2, missile, NL, vloft} from './air_a.js';
import {hull, deck, turret, ciws, radarBar, mast, vls, lifeboat, roll, box, dcRack} from './sea_a.js';

const AC = {main: 0x4f7fc4, light: 0xd8dee6, dark: 0x2c3340, metal: 0x8d96a3, glow: 0x7fe6ff};
const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal);
const HULL = () => toon(0x8996a6), DECK = () => toon(0x4a5363), WIN = () => toon(0x1d3550), YE = () => toon(0xf2c14e);
const GLA = () => glow(AC.glow), SUB = () => toon(0x34435a), SUBD = () => toon(0x2a3546), WHT = () => toon(0xf2f5f8);
const LAMP = () => glow(0xfff4c0), TIP = () => toon(0xd9544a);
const seq = n => Array.from({length: n}, (_, i) => i);
const drift = (b, t, k = 1) => { b.position.y = Math.sin(t * .65) * .2 * k; b.rotation.z = Math.sin(t * .5) * .02 * k; };

// ducted propulsor facing -z: returns the spinning fan
function ducted(par, x, y, z, R, duct = M()) {
  P(par, cg('duA' + R, () => lathe([[R * .92, -R * .6], [R * 1.1, -R * .35], [R * 1.12, R * .4], [R * .98, R * .62], [R * .88, R * .4], [R * .9, -R * .4], [R * .92, -R * .6]], 26).rotateX(Math.PI / 2)), duct, x, y, z);
  const f = G(); f.position.set(x, y, z - R * .05); par.add(f);
  P(f, cg('duH' + R, () => lathe([[0, -R * .7], [R * .16, -R * .45], [R * .28, R * .1], [R * .3, R * .7], [0, R * .7]], 14).rotateX(Math.PI / 2)), toon(0x8d96a3));
  P(f, fanGeo(7, R * .2, R * .87, R * .34, .55), ME());
  return f;
}
// rows of round launch hatches: list of [x, z], open ones show a missile nose and a glowing rim
function hatches(par, y, list, r, open = []) {
  const k = `${r}_${list.length}_${list[0]}`;
  P(par, mg('hrA' + k, () => list.map(([x, z]) => [cyl(r * 1.12, r * 1.18, .12, 18), x, 0, z])), D(), 0, y, 0);
  const shut = list.filter((_, i) => !open.includes(i));
  P(par, mg('hlA' + k, () => shut.map(([x, z]) => [cyl(r * .94, r, .12, 18), x, 0, z])), M(), 0, y + .06, 0);
  P(par, mg('hgA' + k, () => shut.map(([x, z]) => [cyl(r * .3, r * .3, .1, 10), x, 0, z])), GLA(), 0, y + .1, 0);
  if (!open.length) return;
  const o = open.map(i => list[i]);
  P(par, mg('hnA' + k, () => o.map(([x, z]) => [lathe([[0, -.4], [r * .74, -.4], [r * .74, .05], [r * .55, .4], [0, .72]], 16), x, 0, z])), L(), 0, y + .06, 0);
  P(par, mg('hoA' + k, () => o.map(([x, z]) => [tor(r * .86, .05, 18), x, 0, z, Math.PI / 2])), GLA(), 0, y + .09, 0);
  P(par, mg('hdA' + k, () => o.map(([x, z]) => [cyl(r * .98, r * .98, .12, 18), x + Math.sign(x || 1) * r * 1.3, r * .8, z, 0, 0, Math.sign(x || 1) * 1.9])), M(), 0, y, 0);
}
// octagonal radar array panel with a glowing core, facing +z of its own group
function arrayPanel(par, x, y, z, ry, r) {
  const p = G(); p.position.set(x, y, z); p.rotation.set(0, ry, 0); par.add(p);
  P(p, cg('apO' + r, () => cyl(r, r, .16, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2)), D());
  P(p, cg('apI' + r, () => cyl(r * .74, r * .74, .2, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2)), GLA());
  return p;
}
const tubes = (par, list, r, z, key, len = .5) => {   // torpedo doors: dark muzzle ring + glowing core
  P(par, mg('ttA' + key, () => list.map(([x, y]) => [cyl(r * 1.25, r * 1.25, len, 16), x, y, .25 - len / 2, Math.PI / 2])), D(), 0, 0, z);
  P(par, mg('tgA' + key, () => list.map(([x, y]) => [cyl(r * .7, r * .7, .54, 12), x, y, 0, Math.PI / 2])), GLA(), 0, 0, z);
  return list.map(([x, y]) => mz(par, x, y, z + .6));
};
// folding nano arm; returns {arm, tip}
function nanoArm(par, x, y, z, sx, s = 1) {
  const a = G(); a.position.set(x, y, z); a.scale.setScalar(s); par.add(a);
  P(a, sph(.42, 14, 10), D());
  const e = V3(sx * 1.35, .55, 1.5), w = V3(sx * .95, -.1, 3.5);
  limb(a, V3(0, 0, 0), e, .24, YE()); P(a, sph(.32, 14, 10), D(), e.x, e.y, e.z);
  limb(a, e, w, .18, L()); limb(a, V3(sx * .35, .5, .35), V3(e.x * .9, e.y + .32, e.z * .9), .07, ME());
  const h = G(); h.position.copy(w); h.rotation.set(.35, -sx * .35, 0); a.add(h);
  P(h, sph(.24, 12, 8), D());
  P(h, cg('naE', () => lathe([[0, 0], [.26, 0], [.3, .25], [.16, .7], [0, .72]], 14).rotateX(Math.PI / 2)), ME());
  P(h, tor(.34, .06, 18), GLA(), 0, 0, .42); P(h, sph(.15, 10, 8), GLA(), 0, 0, .76);
  return {arm: a, tip: mz(h, 0, 0, .95)};
}

// ---------------- T1 construction submarine ----------------
export function builder_sub() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -8.6, w: 1.2, h: 1.0}, {z: -6.6, w: 2.9, h: 2.5}, {z: -3, w: 3.7, h: 3.3}, {z: 4, w: 3.7, h: 3.3}, {z: 6.2, w: 3.1, h: 2.9}, {z: 6.8, w: 2.7, h: 2.5}];
  P(b, loft(st, 32), M()); for (const z of [4.6, .2, -4.4]) band(b, st, z, D()); belt(b, st, -.15, .22, L(), .06, -7.6, 6.6);
  // viewing dome
  P(b, cg('bsRim', () => cyl(1.56, 1.62, .6, 32).rotateX(Math.PI / 2)), D(), 0, 0, 6.95);
  P(b, cg('bsDome', () => sph(1.4, 28, 18)), glass(0x9fe4ff), 0, 0, 7.2);
  for (const ry of [-.6, 0, .6]) P(b, cg('bsFr', () => new THREE.TorusGeometry(1.42, .05, 8, 20, Math.PI).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2)), D(), 0, 0, 7.2, 0, ry, 0);
  P(b, mg('bsSeat', () => [[cap(.3, .5, 10), 0, -.35, 0], [box(1.5, .2, .4), 0, -.55, .55]]), D(), 0, 0, 7.0);
  // work-light bar
  P(b, mg('bsBar', () => [[cyl(.07, .07, 3.2, 8), 0, 1.9, 0, 0, 0, Math.PI / 2], ...[-1.1, 1.1].map(x => [cyl(.07, .07, .9, 8), x, 1.5, -.1])]), D(), 0, 0, 6.0);
  P(b, mg('bsHou', () => [-1.35, -.45, .45, 1.35].map(x => [cyl(.26, .2, .4, 12), x, 1.95, .15, Math.PI / 2])), YE(), 0, 0, 6.0);
  P(b, mg('bsLmp', () => [-1.35, -.45, .45, 1.35].map(x => [cyl(.2, .2, .06, 12), x, 1.95, .37, Math.PI / 2])), LAMP(), 0, 0, 6.0);
  const arms = [-1, 1].map(sx => nanoArm(b, sx * 1.95, -.55, 4.6, sx));
  // side ballast tanks with yellow collars
  const tk = [{z: -5, w: .4, h: .5}, {z: -4.2, w: 1.15, h: 1.2}, {z: 2, w: 1.15, h: 1.2}, {z: 2.8, w: .4, h: .5}];
  for (const sx of [-1, 1]) { const m = P(b, loft(tk), L(), sx * 2.05, -.75); m.position.z = 0; for (const z of [-3, .8]) { const q = band(b, tk, z, YE(), sx * 2.05, .3); q.position.y = -.75; } }
  // back deck: rails, crates and pipe stock
  P(b, loft([{z: -5, w: 2.0, h: .3, y: 1.62, n: 5}, {z: 1, w: 2.2, h: .3, y: 1.62, n: 5}]), SUBD());
  P(b, mg('bsCr', () => [[box(.95, .7, 1.2), -.45, 0, -3.8], [box(.95, .7, 1.2), .55, 0, -3.8]]), YE(), 0, 2.1, 0);
  P(b, mg('bsCrT', () => [[box(1.02, .1, 1.27), -.45, .12, -3.8], [box(1.02, .1, 1.27), .55, .12, -3.8]]), D(), 0, 2.1, 0);
  P(b, mg('bsPi', () => [[-.5, 0], [0, 0], [.5, 0], [-.25, .42], [.25, .42]].map(([x, y]) => [cyl(.22, .22, 2.3, 12), x, y, -1.8, Math.PI / 2])), ME(), 0, 1.92, 0);
  // conning tower
  const sail = [{z: .2, w: .5, h: 1.6, y: 2.2, n: 3}, {z: .9, w: 1.4, h: 1.9, y: 2.3, n: 4}, {z: 2.4, w: 1.4, h: 1.9, y: 2.3, n: 4}, {z: 3.2, w: .7, h: 1.4, y: 2.1, n: 4}];
  P(b, loft(sail), L()); belt(b, sail, 2.7, .3, WIN(), .05, 1.6); band(b, sail, 1.0, M());
  P(b, cyl(.09, .09, 1.1, 8), ME(), -.25, 3.6, 1.2); P(b, cyl(.05, .05, 1.6, 6), D(), .3, 3.8, 1.0); P(b, NL(), glow(0xff4a4a), .3, 4.65, 1.0);
  // twin thrusters and tail
  const fans = [-1, 1].map(sx => { limb(b, V3(sx * .8, 0, -6.8), V3(sx * 1.7, .1, -7.6), .28, D()); return ducted(b, sx * 1.85, .1, -7.9, .85, YE()); });
  P(b, fin([[0, .8], [1.9, -.5], [1.9, -1.5], [0, -1.4]], .18), L(), 0, .7, -7.2);
  P(b, fin([[0, .6], [-1.4, -.4], [-1.4, -1.3], [0, -1.3]], .18), L(), 0, -.6, -7.2);
  g.userData = {muzzle: arms[0].tip, muzzles: arms.map(a => a.tip), nano: arms[0].tip, nanos: arms.map(a => a.tip), anim: t => {
    drift(b, t); fans.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * t * 7; });
    arms.forEach((a, i) => { a.arm.rotation.y = (i ? 1 : -1) * Math.sin(t * 1.1) * .16; a.arm.rotation.x = Math.sin(t * 1.4 + i) * .12; });
  }};
  return g;
}

// ---------------- T3 heavy submarine: broad armoured double hull, deck gun, 8 launch hatches, 10 torpedo tubes ----------------
export function heavy_sub() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -17, w: 1.6, h: .8, n: 2.6}, {z: -13, w: 4.6, h: 2.8, n: 2.6}, {z: -7, w: 6.4, h: 4.0, n: 2.8}, {z: 9, w: 6.4, h: 4.0, n: 2.8}, {z: 13.5, w: 5.2, h: 3.2, n: 2.7}, {z: 16, w: 3.2, h: 2.0, n: 2.5}, {z: 16.9, w: 1.4, h: .9, n: 2.4}];
  P(b, loft(st, 36), SUB()); for (const z of [12, 7, -5.5, -11]) band(b, st, z, D()); belt(b, st, .7, .2, M(), .06, -14, 15.5); belt(b, st, .32, .07, GLA(), .05, -12, 14.5);
  P(b, loft([{z: -13, w: 1.8, h: .8, y: 1.0, n: 4}, {z: -9, w: 3.0, h: 1.4, y: 1.55, n: 4}, {z: 10, w: 3.0, h: 1.4, y: 1.55, n: 4}, {z: 13, w: 1.8, h: .7, y: 1.2, n: 4}]), SUBD());
  // sail
  const sail = [{z: -.8, w: .5, h: 2.4, y: 3.2, n: 3}, {z: .4, w: 1.7, h: 3.0, y: 3.4, n: 4}, {z: 3.4, w: 1.7, h: 3.0, y: 3.4, n: 4}, {z: 4.6, w: .7, h: 2.2, y: 3.1, n: 4}];
  P(b, loft(sail), SUB()); band(b, sail, .9, M(), 0, .5); belt(b, sail, 4.2, .28, GLA(), .05, 2.6);
  wings2(b, [[0, .8], [2.3, .5], [2.3, -.4], [0, -.7]], .18, M(), .8, 3.6, 2.2);
  P(b, mg('hsM', () => [[cyl(.12, .12, 1.4, 8), -.3, 5.4, 1.2], [cyl(.09, .09, 1.9, 8), .3, 5.6, 1.8], [cyl(.16, .1, .5, 10), -.3, 6.1, 1.2]]), ME()); P(b, NL(), glow(0xff4a4a), .3, 6.6, 1.8);
  // deck gun on a collar
  P(b, cyl(1.35, 1.5, .5, 24), SUB(), 0, 2.3, 8.0);
  const gun = turret(b, 0, 2.5, 8.0, 0, .85, 2, 3.4);
  hatches(b, 2.27, seq(4).flatMap(i => [[-.75, -8.0 + i * 1.75], [.75, -8.0 + i * 1.75]]), .56, [3, 6]);
  // side torpedo blisters
  const bl = [{z: -11.5, w: .4, h: .4}, {z: -8.5, w: 1.9, h: 1.9, n: 2.6}, {z: 8.6, w: 2.3, h: 2.3, n: 2.6}, {z: 11.2, w: 1.9, h: 1.9, n: 2.8}];
  for (const sx of [-1, 1]) { const X = sx * 4.75; P(b, loft(bl), M(), X, -.55); for (const z of [-6, 0, 6]) band(b, bl, z, D(), X).position.y = -.55; P(b, wing([[-1.4, 5.5], [1.4, 5.5], [1.4, 2.5], [-1.4, 2.5]], .6), SUBD(), sx * 3.4, -.4); P(b, wing([[-1.4, -3.5], [1.4, -3.5], [1.4, -6.5], [-1.4, -6.5]], .6), SUBD(), sx * 3.4, -.4); }   // side hulls on struts
  const side = tubes(b, [-1, 1].flatMap(sx => [[sx * 4.75 - .4, -.25], [sx * 4.75 + .4, -.25], [sx * 4.75, -.95]]), .22, 11.05, 'hsS');
  const bow = tubes(b, [[-.95, .15], [.95, .15], [-.5, -.45], [.5, -.45]], .26, 16.6, 'hsB', 1.8);
  // stern: twin ducts, planes, rudders
  const fans = [-1, 1].map(sx => { P(b, loft([{z: -16.4, w: .9, h: .9}, {z: -14, w: 1.8, h: 1.7}, {z: -10, w: 1.4, h: 1.4}]), SUB(), sx * 1.75); return ducted(b, sx * 1.75, 0, -16.7, 1.15); });
  wings2(b, [[0, 1.2], [3.2, -.6], [3.2, -1.8], [0, -1.6]], .22, M(), 2.0, 0, -13.6);
  fins2(b, [[0, 1.0], [2.8, -.8], [2.8, -2.0], [0, -1.8]], .22, SUB(), 1.4, .6, -13.4, .25);
  fins2(b, [[0, 1.0], [-2.0, -.6], [-2.0, -1.7], [0, -1.6]], .2, SUB(), 1.4, -.5, -13.4, .2);
  g.userData = {muzzle: gun.ms[0], muzzles: [...gun.ms, ...bow, ...side, mz(b, .75, 3.2, -6.25), mz(b, -.75, 3.2, -2.75)], turret: gun.t, barrel: gun.bg, turrets: [gun.t], anim: t => {
    drift(b, t, .8); fans.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * t * 5; }); gun.t.rotation.y = Math.sin(t * .5) * .4;
  }};
  return g;
}

// ---------------- T4 apex submarine: two triple turrets, 16 launch cells, 14 tubes, four ducts ----------------
export function apex_sub() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -24, w: 2.4, h: 1.2, n: 2.8}, {z: -19, w: 7, h: 4.2, n: 2.8}, {z: -10, w: 10, h: 6.2, n: 3}, {z: 12, w: 10, h: 6.2, n: 3}, {z: 19, w: 8.2, h: 5.0, n: 2.8}, {z: 23.5, w: 5.0, h: 3.0, n: 2.6}, {z: 25.2, w: 2.2, h: 1.3, n: 2.4}];
  P(b, loft(st, 40), SUB()); for (const z of [21, 15.5, 6, -4, -13, -18]) band(b, st, z, D(), 0, .14, .08);
  belt(b, st, .9, .3, M(), .08, -20, 23.5); belt(b, st, .4, .1, GLA(), .07, -19, 23); belt(b, st, -1.0, .16, D(), .07, -20, 23);
  // raised weapons deck
  const dk = [{z: -18, w: 3.4, h: 1.4, y: 1.9, n: 5}, {z: -14, w: 5.8, h: 2.2, y: 2.6, n: 5}, {z: 15.5, w: 5.8, h: 2.2, y: 2.6, n: 5}, {z: 19, w: 3.6, h: 1.4, y: 2.1, n: 5}];
  P(b, wing([[-4, 6], [4, 6], [11.5, -5.5], [11.5, -10.5], [4, -11.5], [-4, -11.5], [-11.5, -10.5], [-11.5, -5.5]], 1.0), SUB(), 0, -.4); wings2(b, [[4.6, 5.6], [11.4, -5.0], [11.4, -6.0], [4.6, 4.4]], .3, M(), 0, .12); for (const sx of [-1, 1]) P(b, loft([{z: -13.5, w: .4, h: .4}, {z: -11, w: 1.8, h: 1.8}, {z: -4.5, w: 1.8, h: 1.8}, {z: -2.5, w: .5, h: .5}]), M(), sx * 11.6, -.4);   // broad fixed planes
  P(b, loft(dk), SUBD()); belt(b, dk, 3.35, .12, M(), .08, -13.5, 15);
  // tiered sail with bridge windows and sensors
  const s1 = [{z: -2.2, w: 1.2, h: 2.8, y: 4.8, n: 3}, {z: -.6, w: 3.4, h: 3.2, y: 5.0, n: 4}, {z: 4.6, w: 3.4, h: 3.2, y: 5.0, n: 4}, {z: 6.6, w: 1.2, h: 2.4, y: 4.6, n: 3.5}];
  P(b, loft(s1), SUB()); band(b, s1, 0, M(), 0, .8, .07); belt(b, s1, 5.4, .1, GLA(), .06, -.5, 5.8);
  const s2 = [{z: -.6, w: .9, h: 1.8, y: 7.1, n: 3}, {z: .4, w: 2.2, h: 2.1, y: 7.2, n: 4}, {z: 3.6, w: 2.2, h: 2.1, y: 7.2, n: 4}, {z: 4.8, w: 1.0, h: 1.4, y: 7.0, n: 3.5}];
  P(b, loft(s2), M()); belt(b, s2, 7.55, .34, GLA(), .06, 1.8);
  wings2(b, [[0, 1.4], [4.0, .7], [4.0, -.6], [0, -1.2]], .28, M(), 1.6, 5.3, 2.4); wings2(b, [[3.3, .75], [4.02, .62], [4.02, -.55], [3.3, -.68]], .32, L(), 1.6, 5.3, 2.4);
  P(b, mg('axM', () => [[cyl(.18, .22, 1.6, 10), -.5, 8.9, 1.2], [cyl(.12, .12, 2.4, 8), .45, 9.3, 1.6], [cyl(.3, .18, .6, 12), -.5, 9.9, 1.2]]), ME()); P(b, NL(), glow(0xff4a4a), .45, 10.6, 1.6);
  const rad = radarBar(b, 0, 8.2, 2.9, 1.9);
  // turrets
  P(b, cyl(2.4, 2.6, .5, 28), SUB(), 0, 3.85, 11.6); P(b, cyl(2.4, 2.6, .5, 28), SUB(), 0, 3.85, -14.0 + 1.6);
  const A = turret(b, 0, 4.05, 11.6, 0, 1.55, 3, 6.6), X = turret(b, 0, 4.05, -12.4, Math.PI, 1.55, 3, 6.0);
  // 16 launch cells between sail and aft turret, in pairs
  hatches(b, 3.72, seq(4).flatMap(i => [-2.05, -.7, .7, 2.05].map(x => [x, -8.6 + i * 1.55])), .55, [1, 6, 11, 12]);
  // side torpedo sponsons
  const bl = [{z: -4, w: .5, h: .6}, {z: -1.5, w: 2.6, h: 2.8, n: 3}, {z: 12, w: 2.6, h: 2.8, n: 3}, {z: 13.6, w: 2.2, h: 2.4, n: 3}];
  for (const sx of [-1, 1]) { const x = sx * 5.0; P(b, loft(bl), M(), x, -.9); for (const z of [1, 9]) band(b, bl, z, D(), x, .14).position.y = -.9; belt(b, bl, .1, .1, GLA(), .06, -1, 13).position.set(x, -.9, 0); }
  const side = tubes(b, [-1, 1].flatMap(sx => [[-.5, .45], [.5, .45], [-.5, -.45], [.5, -.45]].map(([x, y]) => [sx * 5 + x, y - .9])), .34, 13.45, 'axS');
  const bow = tubes(b, [[-1.65, .4], [-.7, .8], [.7, .8], [1.65, .4], [-1.5, -.55], [1.5, -.55]], .36, 24.75, 'axB', 3);
  // four ducts, X tail
  const fans = [];
  for (const sx of [-1, 1]) for (const [x, y] of [[1.7, 1.0], [3.4, -.7]]) { P(b, loft([{z: -22.6, w: 1.0, h: 1.0}, {z: -19.6, w: 2.0, h: 1.9}, {z: -14.5, w: 1.4, h: 1.2}]), SUB(), sx * x, y); fans.push(ducted(b, sx * x, y, -23.0, 1.3)); }
  wings2(b, [[0, 2.0], [5.0, -1.2], [5.0, -3.0], [0, -2.4]], .32, M(), 3.4, -.1, -17.6); wings2(b, [[4.2, -.75], [5.02, -1.25], [5.02, -3.0], [4.2, -2.9]], .36, L(), 3.4, -.1, -17.6);
  fins2(b, [[0, 1.8], [5.0, -1.8], [5.0, -3.6], [0, -2.6]], .34, SUB(), 1.8, 1.6, -17.2, .3); fins2(b, [[4.2, -1.25], [5.02, -1.85], [5.02, -3.6], [4.2, -3.4]], .38, M(), 1.8, 1.6, -17.2, .3);
  P(b, fin([[0, 1.8], [-2.8, -.6], [-2.8, -2.2], [0, -2.2]], .3), SUB(), 0, -1.4, -17.6);
  g.userData = {muzzle: A.ms[1], muzzles: [...A.ms, ...X.ms, ...bow, ...side, mz(b, -.7, 4.8, -8.6), mz(b, .7, 4.8, -7.05)], turret: A.t, barrel: A.bg, turrets: [A.t, X.t], anim: t => {
    drift(b, t, .7); fans.forEach((f, i) => { f.rotation.z = (i % 2 ? -1 : 1) * t * 4; }); rad.rotation.y = t * 1.3;
    const a = Math.sin(t * .4) * .4; A.t.rotation.y = a; X.t.rotation.y = Math.PI - a;
  }};
  return g;
}

// small parked jet for the flight deck (3 merged parts), origin at the wheels
function deckJet(par, x, y, z, ry) {
  const j = G(); j.position.set(x, y, z); j.rotation.y = ry; par.add(j);
  P(j, mg('djB', () => [[loft([{z: -2, w: .8, h: .5}, {z: 0, w: .9, h: .6}, {z: 1.6, w: .5, h: .42}, {z: 2.7, w: .05, h: .05}], 14), 0, .72, 0], ...[[0, 1.4], [-.4, -.6], [.4, -.6]].map(([a, c]) => [cyl(.09, .09, .5, 8), a, .25, c])]), L());
  P(j, mg('djW', () => [[wing([[0, .8], [2.0, -.9], [2.0, -1.4], [0, -1.4], [-2.0, -1.4], [-2.0, -.9]], .1), 0, .72, 0], [wing([[0, -1.5], [1.0, -2.1], [1.0, -2.5], [-1.0, -2.5], [-1.0, -2.1]], .09), 0, .74, 0], ...[-.36, .36].map(a => [fin([[0, -1.1], [.95, -1.8], [.95, -2.2], [0, -2.1]], .08), a, .85, 0, 0, 0, -a * .5])]), M());
  P(j, cg('djC', () => sph(1, 12, 8).scale(.2, .2, .6)), D(), 0, 1.0, 1.05);
}
// ---------------- T3 carrier ----------------
export function carrier() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 56, 10.4, 5.2);
  belt(b, st, dy - 1.6, .12, GLA(), .07, -24, 24);
  // hangar deck, with openings lit from inside
  const hg = [{z: -26, w: 9.6, h: 2.8, y: dy + 1.3, n: 6}, {z: 14, w: 9.8, h: 2.8, y: dy + 1.3, n: 6}, {z: 22, w: 5.6, h: 2.8, y: dy + 1.3, n: 5}, {z: 25.5, w: 2.4, h: 2.6, y: dy + 1.3, n: 4}];
  P(b, loft(hg), HULL());
  for (const sx of [-1, 1]) { P(b, mg('cvOp', () => [-18, -9, 0, 9].map(z => [box(.12, 1.3, 5.4), 0, 0, z])), D(), sx * 4.9, dy + 1.25, 0); P(b, mg('cvOl', () => [-18, -9, 0, 9].map(z => [box(.1, .16, 4.8), 0, .35, z])), LAMP(), sx * 4.95, dy + 1.25, 0); }
  // flight deck (angled extension to port = +x)
  const fy = dy + 3.0;
  P(b, wing([[-6.6, -28.4], [6.0, -28.4], [6.6, -24], [9.4, -14], [9.4, 4], [5.4, 13], [4.4, 27.6], [-4.4, 27.6], [-5.4, 16], [-7.0, 10], [-7.0, -26]], .7), D(), 0, fy - .1);
  P(b, wing([[-6.3, -28.1], [5.8, -28.1], [6.35, -24], [9.1, -14], [9.1, 3.9], [5.15, 12.9], [4.15, 27.3], [-4.15, 27.3], [-5.15, 15.9], [-6.7, 9.9], [-6.7, -25.9]], .12), DECK(), 0, fy + .3);
  const dt = fy + .4;
  // painted marks: bow catapult tracks, angled landing strip
  P(b, mg('cvW', () => [...seq(7).map(i => [box(.22, .05, 1.6), -.2, 0, 8 + i * 2.7]), ...[-2.2, 1.8].map(x => [box(.12, .05, 13), x, 0, 19.5])]), WHT(), 0, dt, 0, 0, 0, 0, false);
  const strip = G(); strip.position.set(2.3, dt, -10.8); strip.rotation.y = .17; b.add(strip);
  P(strip, mg('cvS', () => [...[-2.7, 2.7].map(x => [box(.2, .05, 32), x, 0, 0]), ...seq(8).map(i => [box(.22, .05, 2.2), 0, 0, -14 + i * 4]), ...seq(4).map(i => [box(.5, .05, 1.8), -1.6 + i * 1.07, 0, -16.6])]), WHT(), 0, 0, 0, 0, 0, 0, false);
  P(strip, mg('cvR', () => seq(4).map(i => [cyl(.05, .05, 5.2, 6), 0, .03, -11 + i * 1.7, 0, 0, Math.PI / 2])), ME(), 0, 0, 0, 0, 0, 0, false);
  P(strip, mg('cvG', () => seq(9).flatMap(i => [-2.95, 2.95].map(x => [cyl(.1, .1, .1, 8), x, .02, -15 + i * 3.7]))), GLA());
  // lifts
  for (const [x, z] of [[-4.6, 11.8 - 5], [-4.6, -13]]) { P(b, box(3.4, .06, 4.4), YE(), x, dt - .01, z, 0, 0, 0, false); P(b, box(3.1, .08, 4.1), ME(), x, dt, z, 0, 0, 0, false); }
  // island, starboard
  const ix = -5.3;
  const i1 = [{z: -6.8, w: 2.6, h: 3.4, y: dt + 1.1, n: 6}, {z: 2.2, w: 2.6, h: 3.4, y: dt + 1.1, n: 6}, {z: 3.2, w: 1.8, h: 3.0, y: dt + .9, n: 5}];
  P(b, loft(i1), L(), ix); belt(b, i1, dt + 1.2, .3, M(), .06).position.x = ix;
  const i2 = [{z: -3.0, w: 2.8, h: 2.0, y: dt + 3.7, n: 5}, {z: 1.9, w: 2.8, h: 2.0, y: dt + 3.7, n: 5}, {z: 2.8, w: 2.0, h: 1.5, y: dt + 3.6, n: 4}];
  P(b, loft(i2), L(), ix); belt(b, i2, dt + 4.05, .45, WIN(), .06).position.x = ix; P(b, box(3.6, .16, 6.6), M(), ix, dt + 4.75, -.4);
  const i3 = [{z: -1.6, w: 2.0, h: 1.4, y: dt + 5.5, n: 5}, {z: 1.2, w: 2.0, h: 1.4, y: dt + 5.5, n: 5}, {z: 1.8, w: 1.4, h: 1.0, y: dt + 5.4, n: 4}];
  P(b, loft(i3), L(), ix); belt(b, i3, dt + 5.7, .3, GLA(), .06, -1.5, 1.7).position.x = ix;
  P(b, vloft([{z: 0, w: 1.7, h: 2.6}, {z: 3.0, w: 1.4, h: 2.2}]), M(), ix, dt + 2.7, -5.0); P(b, vloft([{z: 0, w: 1.5, h: 2.3}, {z: .35, w: 1.35, h: 2.1}]), D(), ix, dt + 5.6, -5.0);
  arrayPanel(b, ix - 1.42, dt + 3.6, -1.4, -Math.PI / 2, .7); arrayPanel(b, ix + 1.42, dt + 3.6, -1.4, Math.PI / 2, .7);
  mast(b, ix, dt + 6.1, -.3, 3.4, 3.0); const rad = radarBar(b, ix, dt + 9.4, -.3, 3.0);
  const dish = G(); dish.position.set(ix, dt + 4.9, -2.9); b.add(dish);
  P(dish, cyl(.2, .3, .8, 10), D(), 0, .3); P(dish, cg('cvDish', () => lathe([[0, 0], [1.0, .25], [1.15, .5], [.95, .4], [0, .14]], 22).rotateX(Math.PI / 2.4)), L(), 0, 1.0, 0);
  // air defence on sponsons below the deck edge
  const sp = (x, z) => P(b, cg('cvSp', () => lathe([[0, -1.6], [.7, -1.4], [1.7, -.2], [1.7, .56], [0, .56]], 20)), HULL(), x, fy - .15, z);
  const aa = [];
  for (const [x, z, ry] of [[6.1, 15.4, .3], [-6.9, 13.8, -.3], [7.6, -22.0, Math.PI - .4], [-7.9, -22.5, Math.PI + .4]]) { sp(x, z); const q = turret(b, x, dt + .1, z, ry, 1.0, 2, 2.8); q.t.userData.ry = ry; q.bg.rotation.x = -.35; aa.push(q); }
  for (const [x, z] of [[9.9, -5.5], [-7.8, -15]]) { sp(x, z); ciws(b, x, dt, z).scale.setScalar(1.7); }
  const cells = [];
  for (const [x, z] of [[10.0, 1.2], [-7.9, 4.6]]) {
    sp(x, z); const bx = G(); bx.position.set(x, dt, z); bx.rotation.y = Math.sign(x) * .7; b.add(bx);
    P(bx, cyl(.35, .45, .5, 12), D(), 0, .2); P(bx, box(1.5, 1.0, 2.0), L(), 0, 1.05, 0, -.4);
    P(bx, mg('cvMb', () => [-.36, .36].flatMap(a => [-.22, .22].map(c => [cyl(.17, .17, .1, 10), a, c, 1.0, Math.PI / 2]))), TIP(), 0, 1.05, 0, -.4); cells.push(mz(bx, 0, 1.6, 1.2));
  }
  // parking places: small ones ringed, large ones as long bars (same spots as DECK in play_land.js, model units)
  P(b, mg('cvPk', () => [...[[-2.3, -24.2], [4.4, -16.9], [6.5, -5.8], [5.3, 4.6], [-1.9, 13.1], [1.2, 23.7]].flatMap(([x, z]) => [[tor(1.5, .09, 20).rotateX(Math.PI / 2), x, 0, z], [box(.2, .05, 1.6), x, 0, z + 2.6]]), ...[[0, -19.4], [6.8, -2.4], [-.6, 20.6]].map(([x, z]) => [box(3.6, .05, .16), x, 0, z])]), YE(), 0, dt + .02, 0, 0, 0, 0, false);
  P(b, mg('cvEd', () => seq(12).map(i => [cyl(.1, .1, .1, 8), -6.45, 0, -25 + i * 3.05])), GLA(), 0, dt + .02, 0);
  g.userData = {muzzle: aa[0].ms[0], muzzles: [...aa.flatMap(q => q.ms), ...cells], turret: aa[0].t, barrel: aa[0].bg, turrets: aa.map(q => q.t), exit: mz(b, 0, dt + 1, 26), pad: mz(b, 2.3, dt, -10), anim: t => {
    roll(b, t, .45); rad.rotation.y = t * 1.3; dish.rotation.y = -t * .7; aa.forEach((q, i) => { q.t.rotation.y = q.t.userData.ry + Math.sin(t * .5 + i) * .35; });
  }};
  return g;
}

// ---------------- T4 flagship: twelve giant guns, layered citadel, launch cells ----------------
export function flagship() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 65, 12.6, 6.2);
  belt(b, st, dy - 2.0, 1.3, toon(0x76828f), .16, -24, 23); belt(b, st, dy - 1.15, .14, GLA(), .2, -24, 23);
  // citadel: five stepped decks
  const T = (z0, z1, w, h, y, mat = L()) => { const s = [{z: z0, w: w * .93, h: h + .5, y: y + h * .48 - .3, n: 6}, {z: z0 + .5, w, h: h + .6, y: y + h / 2 - .3, n: 6}, {z: z1 - 1.3, w, h: h + .6, y: y + h / 2 - .3, n: 6}, {z: z1, w: w * .72, h: h * .8 + .6, y: y + h * .4 - .3, n: 5}]; P(b, loft(s), mat); return s; };
  const y1 = dy, y2 = y1 + 3.0, y3 = y2 + 2.6, y4 = y3 + 2.4, y5 = y4 + 2.2, y6 = y5 + 1.7;
  const l1 = T(-10.5, 9.2, 9.4, 3.0, y1); belt(b, l1, y1 + 1.4, .16, D(), .07); belt(b, l1, y1 + 2.2, .12, GLA(), .07);
  const l2 = T(-4.5, 7.0, 6.8, 2.6, y2); belt(b, l2, y2 + 1.5, .4, WIN(), .07, 1);
  const l3 = T(-2.4, 6.0, 5.4, 2.4, y3); belt(b, l3, y3 + 1.4, .16, M(), .07);
  const l4 = T(-1.0, 5.4, 4.6, 2.2, y4); belt(b, l4, y4 + 1.35, .5, GLA(), .07, 1.2);
  P(b, loft([{z: 1.4, w: 8.6, h: .24, y: y4 + .05, n: 6}, {z: 4.6, w: 8.6, h: .24, y: y4 + .05, n: 6}]), M()); P(b, loft([{z: -.6, w: 5.6, h: .2, y: y5 + .05, n: 6}, {z: 5.2, w: 5.6, h: .2, y: y5 + .05, n: 6}]), M());
  T(0, 3.8, 3.2, 1.7, y5);
  for (const sx of [-1, 1]) { arrayPanel(b, sx * 2.36, y4 + 1.05, .2, sx * Math.PI / 2, .85); P(b, cyl(.34, .34, .5, 14), LAMP(), sx * 3.7, y4 + .5, 3.8, Math.PI / 2); }
  const rf = G(); rf.position.set(0, y6, 1.7); b.add(rf);
  P(rf, mg('fsRl', () => [[cyl(.95, 1.15, 1.3, 18), 0, .4], [cap(.32, 5.6, 12), 0, .95, 0, 0, 0, Math.PI / 2]]), L()); P(rf, mg('fsRf', () => [-1, 1].map(s => [cyl(.4, .4, .3, 14), s * 3.05, .95, 0, 0, 0, Math.PI / 2])), GLA());
  P(b, vloft([{z: 0, w: 1.6, h: 1.6}, {z: 5.4, w: .55, h: .55}]), D(), 0, y6 - .2, 1.7); mast(b, 0, y6 + 5.0, 1.7, 2.2, 4.8);
  const rad = radarBar(b, 0, y6 + 5.6, 1.7, 4.2);
  // twin raked funnels
  for (const z of [-3.9, -7.6]) {
    const f = G(); f.position.set(0, z > -5 ? y2 + 1.8 : y2 - .3, z); f.rotation.x = -.14; b.add(f); const h = z > -5 ? 4.4 : 5.6;
    P(f, vloft([{z: 0, w: 3.0, h: 3.2}, {z: h - .4, w: 2.5, h: 2.7}, {z: h, w: 2.4, h: 2.6}]), M()); P(f, vloft([{z: h - .15, w: 2.5, h: 2.7}, {z: h + .45, w: 2.3, h: 2.5}]), D()); P(f, vloft([{z: h - 1.4, w: 2.78, h: 2.98}, {z: h - 1.1, w: 2.74, h: 2.94}]), L());
  }
  // main battery
  const S = 1.95, main = [];
  P(b, cyl(2.9, 3.1, .9, 30), HULL(), 0, dy + .3, 22.4); main.push(turret(b, 0, dy + .78, 22.4, 0, S, 3, 9.4));
  P(b, cyl(2.9, 3.1, 2.8, 30), HULL(), 0, dy + 1.4, 14.2); main.push(turret(b, 0, dy + 2.8, 14.2, 0, S, 3, 9.4));
  P(b, cyl(2.9, 3.1, 2.8, 30), HULL(), 0, dy + 1.4, -15.0); main.push(turret(b, 0, dy + 2.8, -15.0, Math.PI, S, 3, 9.4));
  P(b, cyl(2.9, 3.1, .5, 30), HULL(), 0, dy + .12, -23.2); main.push(turret(b, 0, dy + .4, -23.2, Math.PI, S, 3, 9.4));
  main.forEach(q => { P(q.t, cg('fsSt', () => box(3.6, .1, .3)), GLA(), 0, 1.44 * S, -.2); q.bg.rotation.x = -.07; });
  // secondaries on the first deck shoulders, launch cells beside the funnels
  const sec = [];
  P(b, mg('fsSp', () => [-1, 1].flatMap(s => [8.6, -9.6].flatMap(z => [[lathe([[0, -4.4], [1.2, -4.0], [3.0, -1.2], [3.2, -.5], [3.2, .2], [0, .25]], 28), s * 6.9, dy, z]]))), HULL());
  P(b, mg('fsSr', () => [-1, 1].flatMap(s => [8.6, -9.6].map(z => [tor(3.2, .16, 32), s * 6.9, dy - .1, z, Math.PI / 2]))), M());
  for (const sx of [-1, 1]) for (const [z, ry] of [[8.6, .5], [-9.6, 2.5]]) sec.push(Object.assign(turret(b, sx * 7.2, dy + .2, z, sx * ry, 1.05, 2, 4.2), {ry: sx * ry})), sec.at(-1).t.userData.arc = [sx * 1.6, 1.72]; // over its own side
  for (const sx of [-1, 1]) sec.push(Object.assign(turret(b, sx * 3.5, y2 - .02, 8.45, sx * 1.35, .95, 2, 3.2), {ry: sx * 1.35})), sec.at(-1).t.userData.arc = [sx * 1.5, 1.4];
  for (const sx of [-1, 1]) { P(b, box(2.12, .22, 5.76), GLA(), sx * 3.3, y2 + .02, -6.9); vls(b, sx * 3.3, y2 + .05, -6.9, 3, 9, .56); }
  for (const sx of [-1, 1]) { for (const [x, y, z, a, h] of [[4.9, dy, 11.9, 1.31, 1.55], [5.2, dy, -13.0, 1.75, 1.65], [3.15, y3 - .6, -3.6, 1.6, 1.3]]) { P(b, cyl(1.15, 1.3, .7, 18), HULL(), sx * x, y + .35, z); const c = ciws(b, sx * x, y + .65, z); c.scale.setScalar(1.9); c.userData.arc = [sx * a, h]; }
    lifeboat(b, sx * 4.95, dy + 1.9, -4.5); lifeboat(b, sx * 4.95, dy + 1.9, -7.4); }
  P(b, tor(1.8, .1, 28), GLA(), 0, dy + .14, -29.6, Math.PI / 2, 0, 0).scale.set(1, .7, 1);
  P(b, mg('fsBol', () => seq(5).flatMap(i => [-1, 1].map(s => [cap(.14, .4, 8), s * (2.5 + i * .15), .16, -28 + i * 1.6]))), D(), 0, dy, 0);
  for (const sx of [-1, 1]) dcRack(b, sx * 3.4, dy, -29.6, toon(0x59626f), YE(), 1.4);
  g.userData = {muzzle: main[0].ms[1], muzzles: [...main.flatMap(q => q.ms), ...sec.flatMap(q => q.ms), mz(b, 3.3, y2 + 1, -6.9), mz(b, -3.3, y2 + 1, -6.9)], turret: main[0].t, barrel: main[0].bg, turrets: [...main, ...sec].map(q => q.t), anim: t => {
    roll(b, t, .4); rad.rotation.y = t; rf.rotation.y = Math.sin(t * .35) * .6;
    const a = Math.sin(t * .35) * .4; main[0].t.rotation.y = a; main[1].t.rotation.y = a; main[2].t.rotation.y = Math.PI - a; main[3].t.rotation.y = Math.PI - a;
    const e = Math.max(0, Math.sin(t * .6)) * .16; main.forEach(q => { q.bg.rotation.x = -.07 - e; }); sec.forEach((q, i) => { q.t.rotation.y = q.ry + Math.sin(t * .6 + i) * .3; });
  }};
  return g;
}
