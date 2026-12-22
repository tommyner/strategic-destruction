// Vex Collective, round 3 aircraft: ring-gantry builder, stealth bomber, sky fortress.
// Owned by the air-and-naval agent. Centre at the origin, faces +z (starboard is -x).
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {mg, fanGeo, cg, mz, V3, limb, stAt, band, belt, wings2, fins2, bomb, nozzle, canopy, flyBob, pulse, bay, NL, navLights, vloft} from './air_a.js';
import {turret, ciws, pyramid, sensorRing, vls, box} from './sea_v.js';

const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e, hot: 0xffa24a};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
const GL = () => glow(VC.glow), GS = () => glass(0xffc27a), HOT = () => glow(0xffc27a);
const seq = n => Array.from({length: n}, (_, i) => i);
const mir = pts => [...pts, ...pts.slice().reverse().filter(([x]) => x > .01).map(([x, z]) => [-x, z])];
const slit = (par, x, y, z, len, w = .08, ry = 0) => P(par, cap(w, len, 6), GL(), x, y, z, Math.PI / 2, 0, -ry);

function ringFan(par, x, y, z, R, H, lip = AU()) {   // slim horizontal ducted fan with a glowing floor
  const d = G(); d.position.set(x, y, z); par.add(d); const k = `${R}_${H}`;
  P(d, cg('rfS' + k, () => lathe([[R, -H / 2], [R * 1.1, -H * .45], [R * 1.26, H * .1], [R * 1.12, H / 2], [R, H * .4], [R, -H / 2]], 12)), GR());
  P(d, cg('rfL' + k, () => tor(R * 1.07, R * .05, 12).rotateX(Math.PI / 2)), lip, 0, H * .5, 0); P(d, mg('rfG' + k, () => [.26, -.5].map(y => [cyl(R * .97, R * .97, .06, 24), 0, H * y, 0])), glow(0xff9a4a));
  P(d, mg('rfV' + k, () => [...seq(3).map(i => [box(R * 2.02, H * .12, R * .06), 0, H * -.52, 0, 0, i * Math.PI / 3, 0]), [cyl(R * .2, R * .2, H * .6, 6), 0, 0, 0]]), D());
  const f = G(); f.position.y = H * .4; d.add(f); P(f, cg(`rfB${R}`, () => fanGeo(7, R * .15, R * .96, R * .3, .4).clone().rotateX(-Math.PI / 2)), D()); P(f, cg(`rfH${R}`, () => cyl(R * .1, R * .22, R * .22, 6)), ME(), 0, R * .06, 0);
  return {d, f};
}

// ---------------- T2 construction aircraft: twin booms holding a glowing fabricator ring ----------------
export function adv_builder_plane() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -.8, w: 1.4, h: .8, y: .2}, {z: .6, w: 3.0, h: 1.6, y: .2, tt: .3}, {z: 4, w: 2.8, h: 1.7, y: .1, tt: .3}, {z: 6.4, w: 1.5, h: 1.0, tt: .2}, {z: 8.4, w: .2, h: .2, y: -.05}];
  P(b, loft(st), M()); for (const z of [5.4, 2.0]) band(b, st, z, D()); belt(b, st, 0, .12, AU(), .05, .2, 8); canopy(b, 0, .68, 4.6, .66, .48, 1.5, GS(), AU(), [-.3, .3]);
  // forward-swept wing root into two booms
  P(b, wing(mir([[0, 3.4], [3.4, 2.6], [8.4, 4.2], [8.4, 3.0], [3.8, -.2], [0, .2]]), .42), GR(), 0, .2);
  wings2(b, [[3.6, 2.45], [8.25, 3.95], [8.25, 3.6], [3.6, 2.05]], .12, AU(), 0, .4);
  const bm = [{z: -7.4, w: .5, h: .5, y: .2}, {z: -6.2, w: 1.0, h: 1.0, y: .2, n: 3}, {z: 3.2, w: 1.2, h: 1.2, y: .2, n: 3}, {z: 5.0, w: .4, h: .5, y: .2}], noz = [];
  for (const sx of [-1, 1]) {
    P(b, loft(bm), M(), sx * 3.7); band(b, bm, 1.8, AU(), sx * 3.7, .14); band(b, bm, -4.8, D(), sx * 3.7);
    noz.push(nozzle(b, sx * 3.7, .2, -7.2, .42, .6, ME(), VC.hot, AU())); slit(b, sx * 3.7, .84, -.6, 2.6, .06);
    P(b, fin([[0, .8], [2.4, -1.2], [2.4, -2.1], [0, -1.6]], .16), GR(), sx * 3.7, .5, -5.2, 0, 0, -sx * .4); P(b, fin([[1.95, -.82], [2.42, -1.22], [2.42, -2.1], [1.95, -2.0]], .2), AU(), sx * 3.7, .5, -5.2, 0, 0, -sx * .4);
  }
  const fans = [ringFan(b, -8.6, .2, 3.4, 1.55, .9), ringFan(b, 8.6, .2, 3.4, 1.55, .9)]; for (const sx of [-1, 1]) P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 10.55, .3, 3.4);
  // fabricator ring slung between the booms
  const rg = G(); rg.position.set(0, .1, -3.4); b.add(rg);
  P(rg, cg('vabR', () => tor(2.35, .32, 32).rotateX(Math.PI / 2)), GR()); P(rg, cg('vabG', () => tor(2.02, .1, 32).rotateX(Math.PI / 2)), GL());
  for (const sx of [-1, 1]) P(b, box(1.0, .5, 1.4), GR(), sx * 3.0, .1, -3.4);
  const claws = G(); rg.add(claws);
  P(claws, mg('vabC', () => seq(3).map(i => { const a = i * Math.PI * 2 / 3; return [vloft([{z: -1.9, w: .12, h: .14}, {z: -1.0, w: .34, h: .4}, {z: .3, w: .3, h: .5}]), Math.sin(a) * 1.75, 0, Math.cos(a) * 1.75, .5, a, 0, 'YXZ']; })), AU());
  const orb = P(rg, sph(.34, 14, 10), HOT(), 0, -1.35, 0);
  for (const sx of [-1, 1]) { P(b, box(.9, .6, 1.5), GR(), sx * 1.0, 1.0, 1.6); P(b, box(.5, .05, 1.0), GL(), sx * 1.0, 1.32, 1.6); }
  // nose emitter arm
  const arm = G(); arm.position.set(0, -.65, 4.6); b.add(arm); P(arm, sph(.32, 12, 8), D()); limb(arm, V3(0, 0, 0), V3(0, -.9, 1.5), .16, AU()); limb(arm, V3(0, -.9, 1.5), V3(0, -1.3, 3.0), .12, GR()); P(arm, sph(.2, 12, 8), D(), 0, -.9, 1.5); P(arm, sph(.17, 10, 8), GL(), 0, -1.35, 3.2); P(arm, tor(.27, .05, 16), GL(), 0, -1.27, 2.9);
  const tip = mz(arm, 0, -1.38, 3.4), under = mz(rg, 0, -2.0, 0);
  g.userData = {muzzle: tip, muzzles: [tip, under], nano: tip, nanos: [tip, under], anim: t => { flyBob(b, t, .5); fans.forEach((f, i) => { f.f.rotation.y = (i ? -1 : 1) * t * 18; }); claws.rotation.y = t * 1.2; orb.scale.setScalar(1 + Math.sin(t * 5) * .15); arm.rotation.x = Math.sin(t * 1.3) * .14; pulse(noz, t); }};
  return g;
}

// ---------------- T3 stealth bomber: long black dart with saw-tooth tail and two bays ----------------
export function stealth_bomber() {
  const g = G(), b = G(); g.add(b);
  const W = [[0, 13.4], [1.7, 7.0], [3.4, 3.2], [11.0, -6.6], [11.0, -8.0], [7.6, -6.8], [5.4, -9.4], [2.8, -7.4], [1.3, -9.2], [0, -8.2]];
  P(b, wing(mir(W), .5), GR());
  wings2(b, [[1.75, 6.7], [3.4, 3.0], [10.85, -6.65], [10.85, -7.2], [3.3, 1.9], [1.75, 5.4]], .12, M(), 0, .24); wings2(b, [[5.4, -9.05], [7.6, -6.45], [10.7, -7.6], [10.7, -7.3], [7.6, -6.1], [5.3, -8.6], [2.9, -6.8], [2.9, -7.1]], .1, AU(), 0, .24);
  const st = [{z: -8.6, w: 1.4, h: .5, y: .2}, {z: -5, w: 3.6, h: 1.5, y: .3, tt: .3}, {z: 2, w: 3.4, h: 1.9, y: .3, tt: .3}, {z: 6.5, w: 2.0, h: 1.3, y: .2, tt: .25}, {z: 10.5, w: .9, h: .6, y: .05}, {z: 13.8, w: .06, h: .06}];
  P(b, loft(st, 30), toon(0x25252c)); for (const z of [9.0, 4.2, -.4, -4.4]) band(b, st, z, D()); belt(b, st, .15, .12, M(), .05, 5, 13);
  canopy(b, 0, .78, 6.6, .56, .42, 1.7, GS(), D(), [-.3, .3]);
  const noz = [];
  for (const sx of [-1, 1]) {
    const en = [{z: -8.0, w: 1.3, h: .45, y: .3, n: 3}, {z: -5.6, w: 1.8, h: 1.0, y: .4, n: 2.6, tt: .2}, {z: -.4, w: 1.6, h: 1.0, y: .4, n: 2.6, tt: .2}, {z: 1.4, w: 1.2, h: .8, y: .38, n: 2.6}];
    P(b, loft(en), toon(0x25252c), sx * 2.5); band(b, en, 1.2, AU(), sx * 2.5, .1, .04); P(b, loft([{z: 1.3, w: .92, h: .54, y: .42, n: 3}, {z: 1.48, w: .92, h: .54, y: .42, n: 3}]), D(), sx * 2.5);
    const gl = P(b, loft([{z: -8.12, w: 1.05, h: .2, y: .3, n: 6}, {z: -7.9, w: 1.05, h: .2, y: .3, n: 6}]), glow(VC.hot), sx * 2.5); noz.push({id: sx * 2, userData: {glow: gl}});
    slit(b, sx * 2.5, .92, -2.4, 1.6, .05); slit(b, sx * 6.6, .28, -3.6, 3.4, .05, -sx * .66);
    P(b, fin([[0, -4.8], [1.7, -7.6], [1.7, -8.5], [0, -7.8]], .16), M(), sx * 4.2, .15, 0, 0, 0, -sx * .8); P(b, fin([[1.35, -7.02], [1.72, -7.62], [1.72, -8.5], [1.35, -8.38]], .2), AU(), sx * 4.2, .15, 0, 0, 0, -sx * .8);
  }
  navLights(b, 11.0, .05, -7.2);
  P(b, loft([{z: -6.2, w: 1.4, h: .4, y: -.25, n: 4}, {z: -5.0, w: 2.6, h: .85, y: -.28, n: 5}, {z: 4.0, w: 2.4, h: .85, y: -.28, n: 5}, {z: 6.4, w: 1.0, h: .3, y: -.15, n: 4}]), GR());
  const bombBay = bay(b, -.74, -4.9, 3.8, 1.05, .75, D(), GR(), AU());
  for (const z of [-3.4, -.6, 2.2]) for (const sx of [-1, 1]) bomb(b, sx * .48, -1.12, z, .84, GR(), AU(), D());
  g.userData = {muzzle: bombBay, muzzles: [mz(b, -.48, -1.6, .5), mz(b, .48, -1.6, .5)], bombBay, anim: t => { flyBob(b, t, .6); pulse(noz, t); }};
  return g;
}

// ---------------- T4 sky fortress: crescent hull around a burning reactor ring, four fans, five turrets ----------------
export function sky_fortress() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -17, w: 2.4, h: 1.6, y: .2}, {z: -12, w: 6.6, h: 3.8, y: .2, tt: .3, n: 2.8}, {z: 6, w: 7.8, h: 4.6, tt: .3, n: 2.8}, {z: 13, w: 5.6, h: 3.6, tt: .25, n: 2.7}, {z: 18, w: 2.8, h: 2.0, y: -.1}, {z: 22, w: .3, h: .4, y: -.2}];
  P(b, loft(st, 36), GR()); for (const z of [16, 10.5, 2, -6, -11]) band(b, st, z, D(), 0, .16, .07); belt(b, st, -.3, .5, M(), .12, -14, 19); belt(b, st, .45, .1, GL(), .05, -14, 19);
  // crescent wing
  const W = [[0, 9], [3.6, 8.5], [10.5, 6.5], [16.6, .5], [18.6, -8], [17.4, -15.5], [14.6, -9.5], [10.6, -6.6], [6.8, -10.4], [3.4, -9.4], [0, -11]];
  P(b, wing(mir(W), 1.2), GR(), 0, -.2);
  wings2(b, [[4.4, 8.0], [10.4, 6.15], [16.3, .4], [18.2, -8], [17.35, -14.0], [16.7, -11.5], [16.9, -7.6], [15.2, -.2], [9.9, 4.9], [4.4, 6.6]], .18, M(), 0, .46); wings2(b, [[4.4, 8.35], [10.55, 6.35], [16.5, .5], [18.45, -8], [18.1, -8], [16.2, .3], [10.4, 6.05], [4.4, 7.95]], .22, AU(), 0, .5);
  for (const sx of [-1, 1]) { P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 18.65, 0, -8); slit(b, sx * 6.2, .52, -6.6, 3.0, .1, sx * .2); }
  // fans through the wing
  const fans = []; for (const sx of [-1, 1]) for (const [x, z, R] of [[10.6, .4, 2.7], [14.9, -6.6, 1.75]]) fans.push(ringFan(b, sx * x, -.05, z, R, 1.9));
  // spine deck and citadel
  P(b, loft([{z: -13, w: 2.6, h: 1.0, y: 2.0, n: 4}, {z: -11, w: 4.6, h: 1.4, y: 2.1, n: 4, tt: .2}, {z: 10.5, w: 4.8, h: 1.4, y: 2.3, n: 4, tt: .2}, {z: 13, w: 2.6, h: .9, y: 1.9, n: 4}]), GR());
  const dy = 2.9, C = (z0, z1, w, h, y, mat, tt = .42) => { const s = [{z: z0, w: w * .7, h: h * .8 + .8, y: y + h * .4 - .4, n: 3.2, tt}, {z: z0 + 1.4, w, h: h + .8, y: y + h / 2 - .4, n: 3.2, tt}, {z: z1 - 2.2, w, h: h + .8, y: y + h / 2 - .4, n: 3.2, tt}, {z: z1, w: w * .4, h: h * .4 + .8, y: y + h * .2 - .4, n: 3, tt}]; P(b, loft(s), mat); return s; };
  const c1 = C(-8.0, 3.4, 4.6, 2.6, dy, M()); belt(b, c1, dy + .5, .12, AU(), .05); belt(b, c1, dy + 1.4, .34, HOT(), .05, -.4);
  const c2 = C(-6.2, 1.0, 3.2, 2.2, dy + 2.4, GR()); belt(b, c2, dy + 3.4, .14, GL(), .05);
  pyramid(b, 0, dy + 4.3, -3.0, .9, 2.4, .2); const ring = sensorRing(b, 0, dy + 7.4, -3.0, 1.0);
  for (const sx of [-1, 1]) { P(b, fin([[0, 2.4], [4.4, -2.4], [5.0, -4.2], [0, -3.0]], .26), GR(), sx * 1.5, dy + 1.4, -4.6, 0, 0, -sx * .55); P(b, fin([[3.8, -1.75], [4.42, -2.42], [5.02, -4.22], [4.1, -3.96]], .3), AU(), sx * 1.5, dy + 1.4, -4.6, 0, 0, -sx * .55); }
  // turrets: two dorsal triples, two wing twins, ventral lance
  const A = turret(b, 0, dy, 7.6, 0, 1.35, 3, 6.2), X = turret(b, 0, dy - .2, -10.4, Math.PI, 1.2, 3, 5.2), wt = [];
  for (const sx of [-1, 1]) { P(b, cyl(1.5, 1.8, .7, 6), D(), sx * 6.0, .6, 3.2); const q = turret(b, sx * 6.0, .9, 3.2, sx * .3, 1.05, 2, 4.4); q.ry = sx * .3; wt.push(q); vls(b, sx * 6.0, .42, -2.6, 3, 5, .62); ciws(b, sx * 16.6, .4, -3.2 - 7.6, .9); }
  // ventral reactor ring and plasma lance
  const re = G(); re.position.set(0, -2.0, -2.4); b.add(re);
  P(re, cg('vsfR', () => tor(3.2, .5, 36).rotateX(Math.PI / 2)), GR(), 0, -.2, 0); const halo = P(re, cg('vsfG', () => tor(2.6, .16, 36).rotateX(Math.PI / 2)), GL(), 0, -.5, 0); P(re, cg('vsfC', () => lathe([[0, -1.6], [.5, -1.4], [1.5, -.6], [2.3, .2], [2.3, .6], [0, .6]], 24)), D()); const core = P(re, sph(.7, 18, 12), HOT(), 0, -1.6, 0);
  const lance = G(); lance.position.set(0, -1.9, 9.0); b.add(lance); P(lance, loft([{z: -4, w: 1.2, h: 1.0, n: 3}, {z: 0, w: 2.2, h: 1.7, n: 3}, {z: 5.4, w: 1.5, h: 1.2, n: 3}, {z: 6.0, w: 1.1, h: .9, n: 3}]), M()); P(lance, mg('vsfL', () => [0, 1, 2].map(i => [tor(.98 - i * .11, .1, 20), 0, 0, 1.6 + i * 1.5])), AU()); P(lance, barrel(.34, 1.4, 12), D(), 0, 0, 5.8); P(lance, sph(.3, 12, 8), HOT(), 0, 0, 7.2);
  // engines
  const noz = []; for (const [x, y, r] of [[-1.7, .3, .8], [1.7, .3, .8], [0, .3, .95]]) { P(b, loft([{z: -17.4, w: r * 2.1, h: r * 2.0}, {z: -15, w: r * 2.5, h: r * 2.3}, {z: -10.5, w: r * 1.6, h: r * 1.2}]), GR(), x, y); noz.push(nozzle(b, x, y, -17.3, r, 1.3, ME(), VC.hot, AU())); }
  const lt = mz(lance, 0, 0, 7.6);
  g.userData = {muzzle: A.ms[1], muzzles: [...A.ms, ...X.ms, ...wt.flatMap(q => q.ms), lt, mz(b, 6, 1.4, -2.6), mz(b, -6, 1.4, -2.6)], turret: A.t, barrel: A.bg, turrets: [A, X, ...wt].map(q => q.t), bombBay: mz(re, 0, -2.4, 0), anim: t => {
    b.position.y = Math.sin(t * .8) * .3; b.rotation.z = Math.sin(t * .5) * .02; ring.rotation.y = t * 1.8; core.scale.setScalar(1 + Math.sin(t * 4) * .1); halo.rotation.y = t; fans.forEach((f, i) => { f.f.rotation.y = (i % 2 ? -1 : 1) * t * 12; }); pulse(noz, t, 12);
    const a = Math.sin(t * .4) * .45; A.t.rotation.y = a; X.t.rotation.y = Math.PI - a; wt.forEach((q, i) => { q.t.rotation.y = q.ry + Math.sin(t * .55 + i) * .3; });
  }};
  return g;
}
