// Vex Collective, round 3: construction ray, heavy and apex submarines, twin-hull carrier and trimaran flagship.
// Owned by the air-and-naval agent. Waterline at y = 0 (ships), centre at y = 0 (subs). Faces +z (starboard is -x).
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {mg, fanGeo, cg, mz, V3, limb, stAt, xAt, band, belt, wings2, fins2, NL, vloft} from './air_a.js';
import {hull, deck, turret, ciws, pyramid, vls, sensorRing, slit, roll, box} from './sea_v.js';
import {dcRack} from './sea_a.js';

const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e, hot: 0xffc27a};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
const GL = () => glow(VC.glow), DIM = () => glow(0x7a2a10), WIN = () => toon(0x3a2418), HULL = () => toon(0x4a4a55), DECK = () => toon(0x2a2a31), HOT = () => glow(VC.hot);
const seq = n => Array.from({length: n}, (_, i) => i);
const drift = (b, t, k = 1) => { b.position.y = Math.sin(t * .75) * .2 * k; b.rotation.z = Math.sin(t * .55) * .03 * k; };
const mir = pts => [...pts, ...pts.slice().reverse().filter(([x]) => x > .01).map(([x, z]) => [-x, z])];

// faceted propulsor facing -z with a glowing core; returns the fan
function jet(par, x, y, z, R) {
  P(par, cg('vjA' + R, () => lathe([[R * .9, -R * .7], [R * 1.08, -R * .3], [R * 1.12, R * .5], [R * .9, R * .8], [R * .84, R * .5], [R * .86, -R * .4], [R * .9, -R * .7]], 12).rotateX(Math.PI / 2)), GR(), x, y, z);
  P(par, cg('vjR' + R, () => tor(R * .96, R * .08, 24)), AU(), x, y, z - R * .68);
  P(par, cg('vjG' + R, () => cyl(R * .84, R * .84, .06, 20).rotateX(Math.PI / 2)), GL(), x, y, z + R * .45);
  const f = G(); f.position.set(x, y, z); par.add(f);
  P(f, cg('vjH' + R, () => lathe([[0, -R * .6], [R * .2, -R * .2], [R * .24, R * .4], [0, R * .4]], 12).rotateX(Math.PI / 2)), ME()); P(f, fanGeo(6, R * .16, R * .82, R * .34, .6), D());
  return f;
}
function hatches(par, y, list, r) {   // hexagonal launch hatches with alternating glow rims
  const k = `${r}_${list.length}_${list[0]}`;
  P(par, mg('vhA' + k, () => list.map(([x, z]) => [cyl(r, r * 1.1, .14, 6), x, 0, z])), D(), 0, y, 0);
  P(par, mg('vhB' + k, () => list.map(([x, z]) => [cyl(r * .62, r * .7, .12, 6), x, 0, z])), M(), 0, y + .06, 0);
  P(par, mg('vhC' + k, () => list.map(([x, z]) => [tor(r * .86, .05, 6), x, 0, z, Math.PI / 2])), GL(), 0, y + .08, 0);
}
function tubes(par, list, r, z, key, len = .6) {
  P(par, mg('vtA' + key, () => list.map(([x, y]) => [cyl(r * 1.25, r * 1.25, len, 6), x, y, .3 - len / 2, Math.PI / 2])), D(), 0, 0, z);
  P(par, mg('vtG' + key, () => list.map(([x, y]) => [cyl(r * .75, r * .75, .64, 6), x, y, 0, Math.PI / 2])), GL(), 0, 0, z);
  return list.map(([x, y]) => mz(par, x, y, z + .6));
}

// ---------------- T1 construction submarine: a ray with two emitter horns and folding claw arms ----------------
export function builder_sub() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -7, w: 1.6, h: .7}, {z: -5, w: 4.0, h: 1.7, tt: .2}, {z: 1, w: 5.0, h: 2.3, tt: .2}, {z: 4, w: 3.6, h: 1.9, tt: .15}, {z: 6, w: 1.8, h: 1.1}, {z: 6.7, w: .6, h: .5}];
  P(b, loft(st, 32), M()); band(b, st, 2.6, D()); band(b, st, -3, D()); belt(b, st, -.1, .16, AU(), .05, -5, 6.5);
  // wings
  P(b, wing([[-3.8, .9], [3.8, .9], [3.8, -.5], [-3.8, -.5]], .5), GR(), 0, -.1); P(b, wing([[-3.8, -3.0], [3.8, -3.0], [3.8, -4.2], [-3.8, -4.2]], .45), GR(), 0, -.1);
  { const pd = [{z: -5.4, w: .5, h: .5}, {z: -4.4, w: 1.6, h: 1.6}, {z: 1.8, w: 1.7, h: 1.7}, {z: 3.2, w: .9, h: .9}]; for (const sx of [-1, 1]) { P(b, loft(pd), GR(), sx * 4.1, -.1); for (const z of [-3.6, -.2]) band(b, pd, z, AU(), sx * 4.1, .5).position.y = -.1; } }   // ballast floats: a stout working boat, not a delta
  for (const sx of [-1, 1]) slit(b, sx * 4.1, .74, -1.9, 2.0, .06);
  // bubble
  P(b, sph(1, 24, 16), glass(0xffc27a), 0, .62, 3.3).scale.set(1.05, .8, 1.5);
  P(b, mg('vbsF', () => [-.45, .35].map(f => [tor(1.07 * Math.sqrt(1 - f * f), .05, 24).scale(1, .78, 1), 0, 0, f * 1.5])), D(), 0, .62, 3.3);
  // horns with the main emitters
  const tips = [];
  for (const sx of [-1, 1]) {
    limb(b, V3(sx * 1.7, -.2, 3.4), V3(sx * 2.0, -.35, 6.2), .34, GR()); limb(b, V3(sx * 2.0, -.35, 6.2), V3(sx * 1.35, -.45, 7.9), .24, AU());
    P(b, sph(.4, 12, 8), D(), sx * 2.0, -.35, 6.2); P(b, sph(.24, 12, 8), GL(), sx * 1.32, -.46, 8.1); P(b, tor(.32, .05, 14), GL(), sx * 1.5, -.42, 7.5, 0, -sx * .4);
    tips.push(mz(b, sx * 1.25, -.47, 8.35));
  }
  // folding claw arms below
  const arms = [-1, 1].map(sx => {
    const a = G(); a.position.set(sx * 1.5, -1.0, 2.0); b.add(a);
    P(a, sph(.36, 12, 8), D()); const e = V3(sx * 1.5, -.7, 1.0), w = V3(sx * .7, -1.1, 3.1);
    limb(a, V3(0, 0, 0), e, .2, AU()); P(a, sph(.26, 12, 8), D(), e.x, e.y, e.z); limb(a, e, w, .15, GR());
    P(a, mg('vbsC', () => [0, 1, 2].map(i => { const q = i * Math.PI * 2 / 3; return [cap(.07, .6, 8), Math.cos(q) * .26, Math.sin(q) * .26, .3, Math.PI / 2 + Math.sin(q) * .25, 0, Math.cos(q) * .25]; })), AU(), w.x, w.y, w.z);
    P(a, sph(.16, 10, 8), GL(), w.x, w.y, w.z + .3); return a;
  });
  // work lights under the nose and a dorsal cargo spine
  P(b, mg('vbsL', () => [-.75, 0, .75].map(x => [cyl(.2, .26, .3, 12), x, 0, 0, Math.PI / 2 + .3])), D(), 0, -.35, 5.95 - .1); P(b, mg('vbsLl', () => [-.75, 0, .75].map(x => [cyl(.17, .17, .06, 12), x, -.05, .17, Math.PI / 2 + .3])), glow(0xfff0c8), 0, -.35, 5.85);
  P(b, mg('vbsP', () => [[-.95, 0], [.95, 0], [-.95, -1.7], [.95, -1.7]].map(([x, z]) => [loft([{z: -.7, w: .9, h: .6, n: 5, tt: .2}, {z: .7, w: .9, h: .6, n: 5, tt: .2}], 14), x, 0, z])), GR(), 0, 1.15, -.6);
  P(b, mg('vbsPg', () => [[-.95, 0], [.95, 0], [-.95, -1.7], [.95, -1.7]].map(([x, z]) => [box(.5, .05, .9), x, .3, z])), GL(), 0, 1.15, -.6);
  P(b, fin([[0, .4], [1.7, -1.6], [1.7, -2.5], [0, -2.4]], .16), AU(), 0, .7, -3.4); P(b, NL(), glow(0xff4a4a), 0, 2.5, -5.5);
  const fans = [-1, 1].map(sx => jet(b, sx * 1.5, 0, -6.0, .8));
  g.userData = {muzzle: tips[0], muzzles: tips, nano: tips[0], nanos: tips, anim: t => { drift(b, t); fans.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * t * 8; }); arms.forEach((a, i) => { a.rotation.y = (i ? 1 : -1) * Math.sin(t * 1.2) * .2; a.rotation.x = Math.sin(t * 1.5 + i) * .14; }); }};
  return g;
}

// ---------------- T3 heavy submarine: blade hull, twin torpedo fangs, dorsal rail turret, eight hatches ----------------
export function heavy_sub() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -16, w: 1.6, h: 1.4}, {z: -12, w: 3.6, h: 2.6, tt: .2}, {z: -5, w: 5.0, h: 3.4, tt: .3}, {z: 8, w: 4.8, h: 3.3, tt: .3}, {z: 13, w: 2.8, h: 2.1, tt: .2}, {z: 17, w: .3, h: .5}];
  P(b, loft(st, 34), GR()); for (const z of [11, 5.8, -4, -10]) band(b, st, z, D()); belt(b, st, -.2, .24, M(), .05, -14, 16.5); belt(b, st, .3, .07, GL(), .04, -12, 14);
  const hp = [{z: -11, w: 1.4, h: .8, y: 1.0, n: 3}, {z: -8.5, w: 3.0, h: 1.6, y: 1.35, n: 3.5, tt: .3}, {z: 9, w: 3.0, h: 1.6, y: 1.35, n: 3.5, tt: .3}, {z: 12, w: 1.2, h: .8, y: .95, n: 3}];
  P(b, loft(hp), GR()); belt(b, hp, 1.75, .08, AU(), .04, -8.5, 9.5);
  const sail = [{z: -1.6, w: .3, h: 1.6, y: 2.8, n: 3}, {z: .4, w: 1.5, h: 2.4, y: 3.0, n: 3, tt: .45}, {z: 3.4, w: 1.3, h: 2.2, y: 2.9, n: 3, tt: .45}, {z: 5.0, w: .3, h: 1.2, y: 2.4}];
  P(b, loft(sail), M()); band(b, sail, .6, AU()); belt(b, sail, 3.2, .16, GL(), .04, 1.4);
  wings2(b, [[0, .8], [2.4, -.6], [2.4, -1.3], [0, -.9]], .16, GR(), .5, 3.0, 2.0); P(b, cyl(.06, .06, 1.6, 6), D(), 0, 4.8, 1.4); P(b, NL(), glow(0xff4a4a), 0, 5.65, 1.4);
  P(b, cyl(1.15, 1.4, .4, 6), D(), 0, 2.2, 8.0); const gun = turret(b, 0, 2.35, 8.0, 0, .85, 2, 3.4);
  hatches(b, 2.17, seq(4).flatMap(i => [[-.62, -7.6 + i * 1.55], [.62, -7.6 + i * 1.55]]), .52);
  // fangs on swept struts
  const fg = [{z: -7, w: .3, h: .4}, {z: -5, w: 1.5, h: 1.4, n: 3}, {z: 6, w: 1.6, h: 1.5, n: 3}, {z: 8.6, w: 1.2, h: 1.1, n: 3}];
  P(b, wing(mir([[0, 4], [2.4, 3.6], [5.0, 1.4], [5.0, -2.4], [2.4, -3.4], [0, -3]]), .36), GR(), 0, -.35);
  wings2(b, [[2.6, 3.35], [4.4, 1.85], [4.4, 1.5], [2.6, 2.95]], .1, AU(), 0, -.14);
  for (const sx of [-1, 1]) { P(b, loft(fg), M(), sx * 5.0, -.4); band(b, fg, 4.6, AU(), sx * 5.0).position.y = -.4; band(b, fg, -3.4, D(), sx * 5.0).position.y = -.4; slit(b, sx * 5.0, .36, .6, 5, .06); P(b, fin([[0, .8], [1.4, -.6], [1.4, -1.3], [0, -1.2]], .14), GR(), sx * 5.0, .15, -4.6); }
  const side = tubes(b, [-1, 1].flatMap(sx => [[sx * 5 - .28, -.18], [sx * 5 + .28, -.18], [sx * 5, -.66]]), .2, 8.4, 'hsS'), bow = tubes(b, [[-.62, .1], [.62, .1]], .24, 15.1, 'hsB', 2.2);
  for (const a of [.7, 2.44, 3.84, 5.58]) P(b, cg('vhsX', () => wing([[0, .4], [3.6, -1.4], [3.6, -2.5], [0, -2.0]], .2)), M(), Math.cos(a) * .7, Math.sin(a) * .55, -12.4, 0, 0, a);
  const fan = jet(b, 0, 0, -16.2, 1.25);
  g.userData = {muzzle: gun.ms[0], muzzles: [...gun.ms, ...bow, ...side, mz(b, .62, 3, -7.6), mz(b, -.62, 3, -4.5)], turret: gun.t, barrel: gun.bg, turrets: [gun.t], anim: t => { drift(b, t, .8); fan.rotation.z = t * 6; gun.t.rotation.y = Math.sin(t * .55) * .4; }};
  return g;
}

// ---------------- T4 apex submarine: winged leviathan with a split-jaw plasma bow ----------------
export function apex_sub() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -23, w: 3, h: 1.8}, {z: -17, w: 6.4, h: 4.0, tt: .2}, {z: -6, w: 8.6, h: 5.4, tt: .3}, {z: 9, w: 8.2, h: 5.2, tt: .3}, {z: 15.5, w: 6.4, h: 4.2, tt: .25}, {z: 18, w: 5.0, h: 3.2, tt: .2}];
  P(b, loft(st, 38), GR()); for (const z of [14, 6.5, -2, -9, -15]) band(b, st, z, D(), 0, .14, .07); belt(b, st, -.3, .34, M(), .06, -20, 17.5); belt(b, st, .5, .1, GL(), .05, -19, 17.5);
  // jaws and plasma core
  const jw = [{z: 13, w: .8, h: 2.2, n: 3}, {z: 17, w: 2.2, h: 3.2, n: 3}, {z: 22, w: 1.5, h: 2.2, n: 3}, {z: 27, w: .25, h: .5}];
  for (const sx of [-1, 1]) { const j = G(); j.position.set(sx * 1.9, 0, 0); j.rotation.y = -sx * .012; b.add(j); P(j, loft(jw), M()); band(j, jw, 19.5, AU(), 0, .16); band(j, jw, 22.6, AU(), 0, .14); P(j, box(.1, .5, 6.5), GL(), -sx * .92, 0, 19.2, 0, -sx * .1); }
  P(b, cyl(1.0, 1.35, 1.6, 12), D(), 0, 0, 18.4, Math.PI / 2); const core = P(b, sph(.85, 20, 14), HOT(), 0, 0, 19.5); P(b, mg('vaxR', () => [0, 1].map(i => [tor(1.02 - i * .12, .09, 24), 0, 0, 19.0 + i * 1.6])), AU());
  // wings
  const W = [[0, 7], [4.2, 5.5], [13.4, -6.5], [14.2, -11], [10.8, -9.4], [7.6, -13.4], [4.4, -11.2], [0, -14]];
  P(b, wing(mir(W), .9), GR(), 0, -.5);
  wings2(b, [[4.6, 4.85], [13.2, -6.45], [13.85, -10.3], [13.1, -10.0], [12.3, -6.4], [4.4, 3.9]], .16, AU(), 0, -.02); wings2(b, [[5.2, 2.6], [11.4, -5.6], [11.7, -9.0], [10.8, -8.7], [7.6, -12.4], [5.2, -10.8]], .14, M(), 0, -.02);
  for (const sx of [-1, 1]) for (const [x, z, l] of [[6.6, -3.2, 5.4], [8.6, -5.0, 4.4], [10.3, -6.4, 2.6]]) slit(b, sx * x, .1, z, l, .1);
  // wing nacelles
  const nc = [{z: -5, w: .3, h: .4}, {z: -3, w: 1.7, h: 1.6, n: 3}, {z: 5, w: 1.8, h: 1.7, n: 3}, {z: 7.2, w: 1.4, h: 1.3, n: 3}], tb = [];
  for (const sx of [-1, 1]) { const x = sx * 7.4, z0 = -3.4; const n = G(); n.position.set(x, -1.3, z0); b.add(n); P(n, loft(nc), M()); band(n, nc, 3.6, AU(), 0, .16); tb.push(...tubes(n, [[-.36, .3], [.36, .3], [-.36, -.34], [.36, -.34]], .24, 7.0, 'axN')); }
  // spine deck
  const sp = [{z: -17, w: 1.6, h: 1.2, y: 1.6, n: 3}, {z: -13.5, w: 4.8, h: 2.4, y: 2.1, n: 3.5, tt: .3}, {z: 11, w: 4.8, h: 2.4, y: 2.1, n: 3.5, tt: .3}, {z: 15, w: 2.0, h: 1.2, y: 1.7, n: 3}];
  P(b, loft(sp), GR()); belt(b, sp, 2.8, .1, AU(), .05, -13.5, 11.5);
  const s1 = [{z: -4.2, w: .5, h: 2.4, y: 4.0, n: 3}, {z: -1.4, w: 2.8, h: 3.4, y: 4.4, n: 3, tt: .45}, {z: 3.2, w: 2.5, h: 3.2, y: 4.3, n: 3, tt: .45}, {z: 5.8, w: .5, h: 1.6, y: 3.6}];
  P(b, loft(s1), M()); band(b, s1, -1.0, AU(), 0, .16); belt(b, s1, 4.7, .22, GL(), .05, .2);
  wings2(b, [[0, 1.2], [4.4, -1.4], [4.4, -2.5], [0, -1.6]], .24, GR(), .9, 4.4, 1.4); wings2(b, [[3.7, -1.0], [4.42, -1.42], [4.42, -2.5], [3.7, -2.36]], .28, AU(), .9, 4.4, 1.4);
  P(b, fin([[0, .8], [2.6, -2.0], [2.6, -2.8], [0, -2.2]], .2), GR(), 0, 5.8, .4); const ring = sensorRing(b, 0, 6.9, 2.0, 1.25);
  P(b, cyl(2.0, 2.3, .5, 6), D(), 0, 3.35, 9.4); P(b, cyl(2.0, 2.3, .5, 6), D(), 0, 3.35, -11.6);
  const A = turret(b, 0, 3.55, 9.4, 0, 1.5, 3, 6.4), X = turret(b, 0, 3.55, -11.6, Math.PI, 1.5, 3, 6.0);
  hatches(b, 3.33, seq(3).flatMap(i => [[-1.05, -8.4 + i * 1.65], [0, -7.6 + i * 1.65], [1.05, -8.4 + i * 1.65]]).slice(0, 8), .56);
  hatches(b, 2.35 - .5, [-1, 1].flatMap(sx => seq(3).map(i => [sx * 3.35, -4 + i * 1.8])), .5);
  fins2(b, [[0, 2], [5.4, -2.6], [5.4, -4.4], [0, -3.0]], .32, M(), 2.0, 1.0, -17.0, .5); fins2(b, [[4.6, -1.9], [5.42, -2.62], [5.42, -4.4], [4.6, -4.2]], .36, AU(), 2.0, 1.0, -17.0, .5);
  P(b, fin([[0, 1.4], [-3.0, -1.4], [-3.0, -2.6], [0, -2.4]], .28), M(), 0, -1.2, -17.4);
  const fans = [[-2.4, 0], [0, .1], [2.4, 0]].map(([x, y], i) => { P(b, loft([{z: -22, w: 2.2, h: 2.2}, {z: -18, w: 2.2, h: 2.0}, {z: -13, w: 1.0, h: .8}]), GR(), x, y); return jet(b, x, y, i === 1 ? -23.4 : -22.6, i === 1 ? 1.4 : 1.15); });
  g.userData = {muzzle: A.ms[1], muzzles: [...A.ms, ...X.ms, mz(b, 0, 0, 25.4), ...tb, mz(b, 0, 4.2, -7.6), mz(b, 3.35, 2.8, -4)], turret: A.t, barrel: A.bg, turrets: [A.t, X.t], anim: t => {
    drift(b, t, .8); ring.rotation.y = t * 1.6; core.scale.setScalar(1 + Math.sin(t * 5) * .08); fans.forEach((f, i) => { f.rotation.z = (i % 2 ? -1 : 1) * t * 4.5; }); const a = Math.sin(t * .4) * .4; A.t.rotation.y = a; X.t.rotation.y = Math.PI - a;
  }};
  return g;
}

function drone(par, x, y, z, ry) {   // parked delta drone
  const j = G(); j.position.set(x, y, z); j.rotation.y = ry; par.add(j);
  P(j, mg('vdW', () => [[wing(mir([[0, 2.2], [.5, .6], [2.1, -1.2], [2.1, -1.7], [.7, -1.2], [0, -1.5]]), .16), 0, .62, 0], ...[-.5, .5].map(a => [fin([[0, -.4], [.8, -1.2], [.8, -1.6], [0, -1.3]], .08), a, .66, 0, 0, 0, -a * .7])]), M());
  P(j, mg('vdB', () => [[loft([{z: -1.6, w: .7, h: .4}, {z: 0, w: .8, h: .55}, {z: 1.9, w: .2, h: .2}], 14), 0, .7, 0], ...[[0, 1.2], [-.5, -.7], [.5, -.7]].map(([a, c]) => [cyl(.07, .07, .5, 6), a, .25, c])]), GR());
  P(j, cg('vdG', () => box(.16, .06, .7)), GL(), 0, 1.0, .3);
}
// ---------------- T3 carrier: twin hulls, notched flight deck, bridge arch ----------------
export function carrier() {
  const g = G(), b = G(); g.add(b);
  const hs = [{z: -26, w: 2.6, h: 4.2, y: 1.2, n: 3, tt: .2, tb: .4}, {z: -20, w: 3.6, h: 4.8, y: 1.0, n: 3, tt: .2, tb: .5}, {z: 12, w: 3.6, h: 4.8, y: 1.0, n: 3, tt: .2, tb: .5}, {z: 21, w: 2.2, h: 4.4, y: 1.2, n: 3, tt: .2, tb: .7}, {z: 28, w: .15, h: 3.6, y: 1.6, n: 3, tb: .9}];
  for (const sx of [-1, 1]) { const o = G(); o.position.x = sx * 5.0; b.add(o); P(o, loft(hs, 30), HULL()); belt(o, hs, .25, .34, M(), .06); belt(o, hs, 1.9, .1, GL(), .05, -24, 25); }
  P(b, loft([{z: -25, w: 9.4, h: 1.7, y: 2.5, n: 5}, {z: 12, w: 9.4, h: 1.7, y: 2.5, n: 5}, {z: 15.5, w: 7, h: .8, y: 2.8, n: 5}]), GR());
  const F = [[0, 22.6], [3.4, 23.6], [5.6, 27.4], [7.2, 21], [8.2, 10], [10.0, 1], [10.0, -15], [7.6, -20], [7.0, -27.6], [3.4, -26.0], [0, -27.6]], fy = 3.55;
  P(b, wing(mir(F), .8), GR(), 0, fy); P(b, wing(mir(F.map(([x, z]) => [x * .965, z > 0 ? z * .975 : z * .985])), .12), DECK(), 0, fy + .42);
  const dt = fy + .5;
  const dl = P(b, mg('vcL', () => [-1, 1].flatMap(s => [[box(.16, .05, 34), s * 2.5, 0, -7.5], ...seq(5).map(i => [box(.5, .05, 1.2), s * (3.6 + i * .42), 0, 13.6 + i * 2.6, 0, s * .28, 0])])), GL(), 0, dt, 0);
  P(b, mg('vcY', () => [...seq(8).map(i => [box(.24, .05, 1.8), 0, 0, -23 + i * 4]), ...[-1, 1].flatMap(s => [[box(.14, .05, 30), s * 8.8, 0, -6.5], [box(.14, .05, 3.6), s * 3.9, 0, -24]])]), AU(), 0, dt, 0, 0, 0, 0, false);
  for (const sx of [-1, 1]) { P(b, cyl(1.9, 1.9, .06, 6), AU(), sx * 6.3, dt - .01, 4.5, 0, 0, 0, false); P(b, cyl(1.7, 1.7, .08, 6), ME(), sx * 6.3, dt, 4.5, 0, 0, 0, false); }
  // bridge arch across the deck: two swept legs, bridge pod on top
  const leg = vloft([{z: 0, w: 1.7, h: 7.0}, {z: 2.6, w: 1.4, h: 5.4}, {z: 5.6, w: 1.2, h: 3.8}]);
  for (const sx of [-1, 1]) { P(b, leg, M(), sx * 8.0, dt - .5, -9.0, 0, 0, sx * .32); slit(b, sx * 8.05, dt + 2.0, -9.0, 3.0, .08); }
  const br = [{z: -12.4, w: 9.0, h: 1.0, y: dt + 5.4, n: 3}, {z: -10.8, w: 13.2, h: 1.7, y: dt + 5.4, n: 3, tt: .3}, {z: -7.6, w: 13.2, h: 1.7, y: dt + 5.4, n: 3, tt: .3}, {z: -5.8, w: 8.0, h: .9, y: dt + 5.3, n: 3}];
  P(b, loft(br, 34), M()); belt(b, br, dt + 5.5, .36, HOT(), .05, -8.4); belt(b, br, dt + 4.9, .09, AU(), .05);
  const tw = [{z: -11.6, w: 2.0, h: 1.8, y: dt + 6.9, n: 3}, {z: -10.4, w: 3.2, h: 2.4, y: dt + 7.0, n: 3, tt: .5}, {z: -8.0, w: 3.0, h: 2.2, y: dt + 6.9, n: 3, tt: .5}, {z: -7.0, w: 1.2, h: 1.1, y: dt + 6.5, n: 3}];
  P(b, loft(tw), GR()); belt(b, tw, dt + 7.0, .24, WIN(), .05, -9);
  pyramid(b, 0, dt + 7.9, -9.4, 1.0, 2.8, .2); const ring = sensorRing(b, 0, dt + 11.0, -9.4, 1.5);
  P(b, mg('vcSt', () => [-1, 1].map(s => [cyl(.4, .7, 1.1, 6), s * 4.2, 0, 0])), D(), 0, dt + 6.6, -9.3);
  const rings = [-1, 1].map(sx => {  return sensorRing(b, sx * 4.2, dt + 7.2, -9.3, 1.4); });
  // air defence
  const aa = [];
  for (const [x, z, ry] of [[8.7, 16.6, .3], [-8.7, 16.6, -.3], [8.8, -22.6, Math.PI - .4], [-8.8, -22.6, Math.PI + .4]]) { P(b, cyl(1.9, 1.0, .9, 6), GR(), x, fy + .05, z); const q = turret(b, x, dt, z, ry, 1.0, 2, 3.0); q.t.userData.ry = ry; q.bg.rotation.x = -.3; aa.push(q); }
  for (const sx of [-1, 1]) { P(b, cyl(1.6, .9, .8, 6), GR(), sx * 9.9, fy + .1, -2.4); ciws(b, sx * 9.9, dt, -2.4, 1.8); vls(b, sx * 9.0, dt - .02, -13.8, 2, 5); P(b, cyl(.9, 1.0, .5, 6), D(), sx * 5.3, dt + 6.2, -7.9); ciws(b, sx * 5.3, dt + 6.4, -7.9, 1.5).userData.arc = [sx * .9, 1.75]; }
  // parking places: small ones as gold hexagons, large ones as glowing bars (same spots as DECK in play_land.js, model units)
  P(b, mg('vcPk', () => [[-5.6, -22.8], [5.6, -19.6], [-5.6, 2.6], [5.6, 3.7], [-4.7, 13.4], [4.4, 14.5]].flatMap(([x, z]) => [[tor(1.6, .1, 6).rotateX(Math.PI / 2), x, 0, z], [box(.22, .05, 1.7), x, 0, z + 2.6]])), AU(), 0, dt + .05, 0, 0, 0, 0, false);
  P(b, mg('vcPl', () => [-24, 5.1, 22.1].map(z => [box(3.4, .05, .14), 0, 0, z])), GL(), 0, dt + .02, 0);
  for (const sx of [-1, 1]) P(b, box(1.6, 1.0, .1), GL(), sx * 5.0, 2.3, -26.0);
  g.userData = {muzzle: aa[0].ms[0], muzzles: [...aa.flatMap(q => q.ms), mz(b, 9, dt + 1, -13), mz(b, -9, dt + 1, -13)], turret: aa[0].t, barrel: aa[0].bg, turrets: aa.map(q => q.t), exit: mz(b, 0, dt + 1, 16), pad: mz(b, 0, dt, 0), anim: t => {
    roll(b, t, .35); ring.rotation.y = t * 1.8; rings.forEach((q, i) => { q.rotation.y = (i ? -1 : 1) * t * 2.4; }); aa.forEach((q, i) => { q.t.rotation.y = q.t.userData.ry + Math.sin(t * .6 + i) * .35; });
  }};
  return g;
}

// ---------------- T4 flagship: trimaran with nine giant rails, side batteries and a crown plasma lance ----------------
export function flagship() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 65, 10.6, 6.0);
  const os = [{z: -25, w: .4, h: .8, y: .6}, {z: -21.5, w: 2.6, h: 3.2, y: .6, tb: .5, tt: .3, n: 3}, {z: 10, w: 2.6, h: 3.2, y: .6, tb: .5, tt: .3, n: 3}, {z: 21, w: .15, h: 1.4, y: .9}], side = [];
  P(b, wing(mir([[0, 11], [5, 9.5], [10.4, 3.5], [10.4, -15.5], [5, -18.5], [0, -18]]), .6), GR(), 0, 1.95);
  wings2(b, [[5.2, 8.6], [9.6, 3.4], [9.6, 2.7], [5.2, 7.7]], .14, AU(), 0, 2.28);
  for (const sx of [-1, 1]) {
    const o = G(); o.position.x = sx * 10.4; b.add(o); P(o, loft(os), HULL()); belt(o, os, .1, .32, M(), .06, -22, 17); belt(o, os, 1.2, .09, GL(), .05, -21, 14);
    P(b, cyl(1.7, 2.0, .7, 6), D(), sx * 9.6, 2.35, -1.0); side.push(turret(b, sx * 9.6, 2.65, -1.0, 0, 1.1, 2, 4.6));
    for (const z of [-7, -12]) { P(b, cyl(.8, .95, .5, 6), GR(), sx * 9.8, 2.3, z); ciws(b, sx * 9.8, 2.5, z, 1.9); }
    vls(b, sx * 7.0, 2.24, -11.5, 4, 8, .62); for (const z of [2.6, -3.0]) slit(b, sx * 7.0, 2.3, z, 2.8, .09);
    P(b, fin([[0, 1.2], [3.4, -1.8], [3.4, -3.0], [0, -2.6]], .22), M(), sx * 10.4, 2.0, -18.5, 0, 0, -sx * .25);
  }
  // citadel
  const C = (z0, z1, w, h, y, mat, tt = .4) => { const s = [{z: z0, w: w * .8, h: h * .85 + .8, y: y + h * .42 - .4, n: 3.4, tt}, {z: z0 + 1.6, w, h: h + .8, y: y + h / 2 - .4, n: 3.4, tt}, {z: z1 - 3.0, w, h: h + .8, y: y + h / 2 - .4, n: 3.4, tt}, {z: z1, w: w * .4, h: h * .45 + .8, y: y + h * .22 - .4, n: 3, tt}]; P(b, loft(s, 32), mat); return s; };
  const l1 = C(-12.5, 9.0, 8.8, 3.6, dy, M()); belt(b, l1, dy + .5, .13, AU(), .06); belt(b, l1, dy + 1.7, .12, GL(), .06);
  const y2 = dy + 3.3, l2 = C(-7.5, 7.0, 6.4, 3.4, y2, GR()); belt(b, l2, y2 + 1.3, .4, WIN(), .06, 0);
  const y3 = y2 + 3.1, l3 = C(-5.0, 5.6, 4.6, 3.0, y3, M()); belt(b, l3, y3 + .5, .11, AU(), .06); belt(b, l3, y3 + 1.3, .34, HOT(), .06, 1.0);
  const y4 = y3 + 2.8; C(-3.4, 3.4, 3.0, 1.8, y4, GR());
  for (const sx of [-1, 1]) {
    P(b, fin([[0, 3.2], [5.6, -2.2], [6.4, -4.2], [2.4, -3.8], [0, -3.4]], .3), GR(), sx * 1.6, y3 + .6, -2.2, 0, 0, -sx * .42);   // citadel blades
    P(b, fin([[4.9, -1.55], [5.62, -2.22], [6.42, -4.22], [5.4, -4.1]], .34), AU(), sx * 1.6, y3 + .6, -2.2, 0, 0, -sx * .42);
    for (const z of [-5.0, -2.2, .6]) slit(b, sx * 2.72, y2 + 1.7, z, 1.5, .1, 0, 0, sx * .4);
    ciws(b, sx * 3.05, y2 - .2, 6.3, 1.7).userData.arc = [sx * .85, 1.5]; P(b, box(1.0, .8, .12), GL(), sx * 3.0, dy + 1.5, -12.55);
  }
  // crown lance: a plasma sphere held by three prongs
  const cr = G(); cr.position.set(0, y4 + 1.6, .2); b.add(cr); P(cr, cyl(.9, 1.3, 1.0, 6), D(), 0, .3);
  P(cr, mg('vfsP', () => seq(3).flatMap(i => { const a = i * Math.PI * 2 / 3; return [[vloft([{z: 0, w: .55, h: .7}, {z: 1.8, w: .45, h: .5}, {z: 3.6, w: .1, h: .1}]), Math.sin(a) * 1.0, .5, Math.cos(a) * 1.0, .22, a, 0, 'YXZ']]; })), AU());
  const orb = P(cr, sph(.8, 20, 14), HOT(), 0, 2.2); const halo = G(); halo.position.y = 2.2; cr.add(halo); P(halo, tor(1.95, .09, 36), GL(), 0, 0, 0, Math.PI / 2);
  P(halo, mg('vfsT', () => seq(4).map(i => { const a = i * Math.PI / 2; return [box(.7, .5, .12), Math.sin(a) * 1.95, 0, Math.cos(a) * 1.95, 0, a, 0]; })), D());
  // exhaust stacks aft
  P(b, loft([{z: -11.6, w: 3.4, h: 2.4, y: y2 + .4, n: 3.4, tt: .3}, {z: -8.0, w: 3.8, h: 3.0, y: y2 + .6, n: 3.4, tt: .3}]), GR()); P(b, mg('vfsE', () => seq(4).map(i => [box(2.0, .1, .42), 0, -.26 + i * .1, -10.8 + i * .8])), GL(), 0, y2 + 1.95, 0);
  // main battery
  const S = 1.85, A = turret(b, 0, dy, 22.0, 0, S, 3, 9.0); P(b, cyl(2.6, 3.0, 2.5, 6), HULL(), 0, dy + 1.25, 14.0, 0, Math.PI / 6);
  const B = turret(b, 0, dy + 2.5, 14.0, 0, S, 3, 9.0), X = turret(b, 0, dy + 1.25, -20.0, Math.PI, S, 3, 8.4), main = [A, B, X];
  P(b, cyl(2.6, 3.0, 1.3, 6), HULL(), 0, dy + .58, -20.0, 0, Math.PI / 6);
  main.forEach(q => { P(q.t, cg('vfsS', () => wing([[-1.0, 1.0], [1.0, 1.0], [1.3, -1.6], [-1.3, -1.6]], .12)), M(), 0, 1.2 * S, -.1); q.bg.rotation.x = -.05; });
  vls(b, 0, dy, -14.4, 5, 3, .6); P(b, tor(2.2, .1, 6), GL(), 0, dy + .1, -27.3, Math.PI / 2);
  for (const sx of [-1, 1]) dcRack(b, sx * 1.9, dy, -27.6, GR(), GL(), 1.3);
  g.userData = {muzzle: A.ms[1], muzzles: [...main.flatMap(q => q.ms), ...side.flatMap(q => q.ms), mz(b, 7, 3.2, -11), mz(b, -7, 3.2, -11), mz(cr, 0, 2.2, 1)], turret: A.t, barrel: A.bg, turrets: [...main, ...side].map(q => q.t), anim: t => {
    roll(b, t, .35); halo.rotation.y = t * 1.2; orb.scale.setScalar(1 + Math.sin(t * 4) * .07);
    const a = Math.sin(t * .35) * .4, e = Math.max(0, Math.sin(t * .6)) * .14; A.t.rotation.y = a; B.t.rotation.y = a; X.t.rotation.y = Math.PI - a; main.forEach(q => { q.bg.rotation.x = -.05 - e; });
    side.forEach((q, i) => { q.t.rotation.y = (i ? 1 : -1) * (.35 + Math.sin(t * .5) * .3); });
  }};
  return g;
}
