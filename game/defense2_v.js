// Vex Collective ROUND 3 defences and sensors: hex plinths, swept blades, gold trim, orange glow.
// Conventions: faces +z, y up, ground (or waterline) at y = 0. Negative barrel.rotation.x raises the gun.
import * as THREE from 'three';
import {P, G, toon, glow, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {V3, vloft, mz, clamp01, ease, rbox, rod, dish, noseGeo, pingRing} from './defense_a.js';
import {VC} from './defense_v.js';
import {rise, DR} from './vx_kit.js';
import {blink, xprism, course, collar, idle} from './defense2_a.js';

const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal), GL = () => glow(VC.glow);
const PI = Math.PI, H = PI / 2, HEX = PI / 6;
const mir = (pts, s) => s > 0 ? pts : pts.map(([x, z]) => [-x, z]).reverse();
const hexL = (pts, ry = HEX) => lathe(pts, 6).rotateY(ry);
function hexPad(par, r, h, y = 0, mat = GR(), ry = HEX) {
  P(par, lathe([[0, 0], [r, 0], [r, h * .6], [r * .86, h], [0, h]], 6), mat, 0, y, 0, 0, ry);
  P(par, lathe([[r * .95, h * .16], [r * 1.012, h * .16], [r * 1.012, h * .4], [r * .95, h * .4]], 6), AU(), 0, y, 0, 0, ry);
  P(par, lathe([[r * .76, h - .03], [r * .81, h - .03], [r * .81, h + .04], [r * .76, h + .04]], 6), GL(), 0, y, 0, 0, ry);
}
const pod = (len, w, h, y = 0) => loft([{z: -len / 2, w: w * .55, h: h * .6, y, tt: .35, n: 3}, {z: -len / 2 + len * .2, w, h, y, tt: .4, n: 3}, {z: len / 2 - len * .25, w: w * .92, h: h * .92, y, tt: .45, n: 3}, {z: len / 2, w: w * .45, h: h * .45, y, n: 3}]);
// swept wedge turret shell
const shell = (len, w, h, y) => loft([{z: -len * .5, w: w * .5, h: h * .5, y: y - h * .05, tt: .4, n: 3}, {z: -len * .36, w, h, y, tt: .45, n: 3}, {z: len * .22, w: w * .92, h: h * .94, y, tt: .5, n: 3}, {z: len * .42, w: w * .5, h: h * .5, y: y - h * .08, tt: .3, n: 3}, {z: len * .5, w: w * .2, h: h * .2, y: y - h * .12, n: 3}]);
// tapered claw rising from the ground, bowing toward -z (inward when placed at +z)
// `off` shifts a trim strip so that it follows the outer face of a claw with that half depth
const claw = (h, w, d, bow, tip, off = 0) => vloft([0, .15, .35, .55, .75, .9, 1].map(k => ({z: h * k, w: w * (1 - .82 * k), h: d * (1 - .85 * k), y: bow * -Math.sin(k * PI * .62) + tip * k * k * k - off * (1 - .85 * k), n: 2.8})));
const blade = (len, w, h, tip = .4) => loft([{z: 0, w, h, n: 4}, {z: len * .93, w: w * .9, h: h * .9, n: 4}, {z: len, w: w * .4, h: h * tip, n: 4}]);

// ---------- SHORT RANGE ----------
export function gatling_tower() {
  const g = G();
  hexPad(g, 2.05, .8);
  P(g, hexL([[0, 0], [1.25, 0], [.8, 1.8], [.7, 3.2], [1.1, 3.9], [0, 3.9]]), GR(), 0, .75);
  for (let i = 0; i < 3; i++) P(g, fin([[0, .5], [0, 1.65], [2.6, .75], [2.9, .5]], .16), M(), 0, .75, 0, 0, i * PI * 2 / 3);
  P(g, hexL([[.74, 3.3], [1.0, 3.62], [1.04, 3.62], [.82, 3.3]]), GL(), 0, .72);
  const tur = G(); tur.position.y = 4.65; g.add(tur);
  P(tur, hexL([[0, 0], [1.0, 0], [.9, .3], [0, .3]]), D()); P(tur, shell(3.0, 1.9, 1.1, .8), M());
  P(tur, fin([[0, -.1], [.9, -1.1], [.9, -1.5], [0, -1.2]], .12), AU(), 0, 1.2); P(tur, sph(.15, 10, 8), GL(), 0, 1.22, .35);
  const bar = G(); bar.position.set(0, .85, .55); tur.add(bar); P(bar, cyl(.3, .3, 2.0, 6), ME(), 0, 0, 0, 0, 0, H);
  const spins = [], muzzles = [], bg = barrel(.065, 1.8, 8);
  for (const s of [-1, 1]) { const q = G(); q.position.set(s * 1.15, 0, 0); bar.add(q); P(q, pod(1.7, .85, .85), GR(), 0, 0, -.1); const sp = G(); sp.position.z = .55; q.add(sp); spins.push(sp);
    for (let i = 0; i < 5; i++) { const a = i * PI * .4; P(sp, bg, ME(), Math.cos(a) * .19, Math.sin(a) * .19, 0); } P(sp, cyl(.3, .3, .12, 6), AU(), 0, 0, .85, H); P(sp, cyl(.28, .28, .12, 6), D(), 0, 0, 1.6, H); muzzles.push(mz(q, 0, 0, 2.45)); }
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [4, 4], anim: idle(tur, bar, 1.2, 1.1, -.05, .1, t => spins.forEach((s, i) => { s.rotation.z = t * (i ? -14 : 14); }))};
  return g;
}

// Tiles every 4 units along x; the cross fin reaches z = +-2 so rotated segments close corners.
export function wall_segment() {
  const g = G();
  course(g, [[-1.2, 0], [1.2, 0], [1.2, .55], [.5, 1.2], [.82, 2.3], [.3, 3.1], [-.3, 3.1], [-.82, 2.3], [-.5, 1.2], [-1.2, .55]], 4, GR());
  course(g, [[-.38, 3.0], [.38, 3.0], [.16, 3.4], [-.16, 3.4]], 3.9, AU());
  course(g, [[-.79, 1.92], [.79, 1.92], [.9, 2.3], [.68, 2.62], [-.68, 2.62], [-.9, 2.3]], 3.94, M());
  course(g, [[-.6, 1.12], [.6, 1.12], [.6, 1.26], [-.6, 1.26]], 3.97, GL());
  P(g, xprism([[-2, 0], [2, 0], [2, 1.0], [1.3, 1.7], [1.0, 3.2], [.5, 3.8], [-.5, 3.8], [-1.0, 3.2], [-1.3, 1.7], [-2, 1.0]], .8), M());
  P(g, xprism([[-1.06, 3.1], [1.06, 3.1], [.54, 3.92], [-.54, 3.92]], .5), AU());
  for (const s of [-1, 1]) { P(g, rbox(.3, .8, .1, 4, .03), GL(), 0, 2.45, s * 1.17, s * -.2); P(g, xprism([[1.1, .2], [1.9, .2], [1.9, .6], [1.1, .6]].map(([z, y]) => [z * s, y]), .92), AU()); }
  g.userData = {footprint: [4, 4], tile: 4};
  return g;
}

// ---------- ULTIMATE WEAPON ----------
export function doomsday_silo() {
  const g = G();
  hexPad(g, 13.4, 1.4, 0, GR(), 0);
  P(g, hexL([[0, 0], [9.6, 0], [9.6, 1.0], [8.7, 1.9], [0, 1.9]], 0), M(), 0, 1.3); P(g, hexL([[9.2, .3], [9.7, .3], [9.7, .7], [9.2, .7]], 0), AU(), 0, 1.3);
  P(g, cyl(7.6, 7.6, .06, 6), D(), 0, 3.23); P(g, collar(7.3, 7.65, .22, 6), GL(), 0, 3.18);
  // six blast petals: thick plates with a red spine, hinged on the collar
  const Rp = 7.3, ap = Rp * Math.cos(HEX), petals = [], pg = wing([[-Rp * .485, 0], [Rp * .485, 0], [0, -ap * .985]], .6), p2 = wing([[-Rp * .3, -.7], [Rp * .3, -.7], [0, -ap * .72]], .34), p3 = wing([[-Rp * .14, -1.2], [Rp * .14, -1.2], [0, -ap * .5]], .24);
  for (let i = 0; i < 6; i++) { const o = G(); o.rotation.y = HEX + i * PI / 3; o.position.y = 3.62; g.add(o); const h = G(); h.position.z = ap; o.add(h); P(h, pg, GR()); P(h, p2, M(), 0, .34); P(h, p3, GL(), 0, .5); P(h, cyl(.34, .34, Rp * .82, 8), ME(), 0, 0, .12, 0, 0, H); for (const s of [-1, 1]) P(o, rbox(.6, .9, 1.0, 4, .1), AU(), s * Rp * .4, -.25, ap + .35); petals.push(h); }
  // three great claws on the hex corners cradle the missile and lean away on launch
  const claws = [], tips = [], cg = claw(20, 2.6, 3.4, 0, 0), sg = claw(19.2, 1.0, .5, 0, 0, 1.68);
  for (let i = 0; i < 3; i++) { const o = G(); o.rotation.y = i * PI * 2 / 3; g.add(o); P(o, pod(4.4, 3.6, 2.4), GR(), 0, 2.0, 10.6); P(o, pod(3.6, 2.6, 1.0), AU(), 0, 3.1, 10.6);
    const c = G(); c.position.set(0, 2.6, 10.8); o.add(c); P(c, cg, GR()); P(c, sg, M(), 0, .1, 0); P(c, cyl(.9, .9, 3.2, 8), ME(), 0, .5, 0, 0, 0, H);
    for (const [y, l] of [[7, 1.4], [12, 1.1]]) P(c, fin([[-.4, 0], [.4, 0], [.9, -l - 1.0], [.5, -l - 1.3]], .5), AU(), 0, y, -.4); tips.push(P(c, sph(.4, 12, 8), GL(), 0, 20.1, 0)); claws.push(c); }
  // power pods between the claws
  for (let i = 0; i < 3; i++) { const o = G(); o.rotation.y = i * PI * 2 / 3 + PI / 3; g.add(o); P(o, pod(3.4, 3.2, 1.8), M(), 0, 2.0, 11.0); for (const s of [-1, 1]) { P(o, cyl(.5, .6, 1.6, 6), GR(), s * 1.9, 2.0, 11.0); P(o, sph(.42, 12, 8), GL(), s * 1.9, 3.0, 11.0); } P(o, fin([[0, .6], [2.0, -.9], [2.0, -1.5], [0, -1.2]], .2), AU(), 0, 2.8, 11.0); }
  // missile: dark spear with gold strakes and swept boosters
  const mis = G(); g.add(mis);
  P(mis, lathe([[0, 0], [2.1, 0], [2.25, 3], [2.0, 10], [1.75, 14], [1.2, 17.6], [.5, 20.2], [0, 21.4]], 24), GR());
  for (const [y, r] of [[2.4, 2.28], [9.4, 2.08], [13.6, 1.84]]) P(mis, cyl(r - .04, r, .6, 24), M(), 0, y); P(mis, cyl(2.17, 2.2, .3, 24), GL(), 0, 6.2); P(mis, lathe([[1.24, 17.55], [.54, 20.2], [0, 21.5]], 24), AU()); P(mis, cyl(1.4, 1.9, .8, 6), D(), 0, -.35);
  const fg = wing([[1.8, .8], [4.0, -.8], [4.0, -2.2], [1.8, -4.6]], .26).rotateX(H), sk = wing([[1.7, 5], [2.4, 4.2], [2.5, -2], [1.7, -3]], .2).rotateX(H), bo = lathe([[0, 0], [.62, 0], [.7, 2], [.4, 5.6], [0, 6.8]], 12);
  for (let i = 0; i < 4; i++) { const b = G(); b.rotation.y = i * H + PI / 4; mis.add(b); P(b, fg, AU(), 0, .8); P(b, sk, M(), 0, 10.4); const c = G(); c.rotation.y = PI / 4; b.add(c); P(c, bo, M(), 2.6, .3); P(c, cyl(.35, .55, .4, 6), D(), 2.6, .12); }
  const top = 4.2, rest = top - 22.4;
  const openDoors = k => {
    const kd = ease(k / .4), km = ease((k - .35) / .5), kc = ease(k / .45);
    for (const h of petals) h.rotation.x = 1.75 * kd;
    for (const c of claws) c.rotation.x = -.16 + .3 * kc;
    mis.visible = km > .001; mis.position.y = mis.visible ? rest + (top - rest) * km : top;
  };
  openDoors(0);
  const u = g.userData = {muzzle: mz(g, 0, 25.6, 0), missile: mis, openDoors, footprint: [24, 24], demo: false,
    anim: t => { if (u.demo) openDoors(clamp01((.5 - .5 * Math.cos(t * .42)) * 1.6 - .3)); tips.forEach((m, i) => blink(m, t, 5, i * 2)); }};
  return g;
}

// ---------- LONG GUNS ----------
export function rail_artillery() {
  const g = G();
  hexPad(g, 6, .8); hexPad(g, 4.7, 1.0, .75);
  const tur = G(); tur.position.y = 1.75; g.add(tur);
  P(tur, cyl(3.0, 3.3, .4, 6), D(), 0, .2, 0, 0, HEX); P(tur, shell(8.0, 4.4, 1.7, 1.15), M());
  for (const s of [-1, 1]) { P(tur, fin([[0, 1.2], [2.6, .5], [2.6, -.9], [0, -2.2]], .5), GR(), s * 1.35, 1.3); P(tur, cyl(.6, .6, .3, 6), AU(), s * 1.75, 3.4, -.2, 0, 0, H);
    P(tur, fin([[0, -1.4], [1.9, -3.2], [1.9, -3.9], [0, -3.2]], .18), AU(), s * 1.6, 1.5, 0, 0, 0, s * -.5); P(tur, cap(.32, 2.4, 10), GR(), s * 2.4, 1.1, -1.4, H); for (let i = 0; i < 3; i++) P(tur, tor(.36, .07, 6), GL(), s * 2.4, 1.1, -2.2 + i * .8); }
  const bar = G(); bar.position.set(0, 3.4, -.2); tur.add(bar);
  P(bar, cyl(.4, .4, 2.8, 6), ME(), 0, 0, 0, 0, 0, H); P(bar, pod(4.6, 1.9, 1.7), GR(), 0, 0, -.6); P(bar, sph(.42, 14, 10), GL(), 0, .1, -2.7);
  // three-rail harpoon: upper spine and two lower blades around a glowing core
  P(bar, barrel(.13, 14.2, 8), GL(), 0, 0, 1.0);
  P(bar, blade(16.4, .34, .8), D(), 0, .5, .6); for (const s of [-1, 1]) P(bar, blade(15.2, .3, .72), D(), s * .46, -.3, .6, 0, 0, s * 2.1);
  const br = lathe([[.62, -.22], [1.0, -.22], [1.0, .22], [.62, .22], [.62, -.22]], 6).rotateX(H); for (let i = 0; i < 5; i++) P(bar, br, i % 2 ? AU() : M(), 0, 0, 3.0 + i * 2.7).scale.setScalar(1 - i * .03);
  P(bar, fin([[.8, 1.8], [2.0, .2], [2.0, -.6], [.8, .2]], .14), M(), 0, 0, 1.0);
  bar.rotation.x = -.13;
  g.userData = {muzzle: mz(bar, 0, 0, 17), turret: tur, barrel: bar, footprint: [12, 12], anim: idle(tur, bar, .5, .55, -.13, .05)};
  return g;
}

export function rapid_howitzer() {
  const g = G();
  hexPad(g, 6, .9); P(g, hexL([[0, 0], [4.6, 0], [4.2, .8], [0, .8]]), M(), 0, .85);
  const tur = G(); tur.position.y = 1.65; g.add(tur);
  P(tur, cyl(3.4, 3.7, .4, 6), D(), 0, .2, 0, 0, HEX); P(tur, pod(7.4, 5.0, 1.4, .95), GR());
  for (const s of [-1, 1]) { P(tur, fin([[0, 1.5], [3.4, .7], [3.4, -.8], [0, -2.2]], .55), M(), s * 2.55, .9); P(tur, cyl(.7, .7, .3, 6), AU(), s * 2.95, 3.6, 0, 0, 0, H); P(tur, fin([[0, -1.6], [2.0, -3.2], [2.0, -3.9], [0, -3.2]], .18), AU(), s * 2.0, 1.4, 0, 0, 0, s * -.5); }
  P(tur, pod(2.0, 3.0, 1.6, 0), M(), 0, 1.9, -3.2); for (let i = -1; i <= 1; i++) P(tur, cap(.08, .7, 6), GL(), i * .7, 1.9, -4.18, 0, 0, H);
  const bar = G(); bar.position.set(0, 3.9, 0); tur.add(bar);
  P(bar, cyl(.42, .42, 5.4, 6), ME(), 0, 0, 0, 0, 0, H); P(bar, rbox(4.3, 2.1, 2.6, 3, .2), GR(), 0, 0, 0); P(bar, rbox(4.36, .4, 1.8, 4, .06), AU(), 0, 0, 0);
  // two staggered rows of three tubes; each tube recoils on its own
  const muzzles = [], tubes = [], bg = barrel(.36, 6.6, 6), sl = barrel(.46, 1.6, 6), mb = lathe([[.3, 0], [.5, 0], [.56, .8], [.3, .8], [.3, 0]], 6).rotateX(H), rg = tor(.42, .07, 6);
  for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * 1.35, up = i < 3, y = up ? .55 : -.55, q = G(); q.position.set(x, y, up ? .9 : 1.3); bar.add(q); P(q, bg, D()); P(q, sl, M(), 0, 0, .5); P(q, mb, AU(), 0, 0, 6.0); P(q, rg, GL(), 0, 0, 3.6); P(q, rg, GL(), 0, 0, 4.6); tubes.push(q); muzzles.push(mz(bar, x, y, (up ? .9 : 1.3) + 6.95)); }
  bar.rotation.x = -.66;
  g.userData = {muzzle: muzzles[1], muzzles, turret: tur, barrel: bar, tubes, footprint: [12, 12], anim: idle(tur, bar, .55, .55, -.66, .06, t => tubes.forEach((q, i) => { const k = (t * .7 + i / 6) % 1; q.position.z = (i < 3 ? .9 : 1.3) - (k < .04 ? k / .04 : 1 - ease((k - .04) / .4)) * .7; }))};
  return g;
}

export function continental_cannon() {
  const g = G();
  hexPad(g, 11, 1.1); hexPad(g, 9.2, 1.2, 1.0);
  const tips = []; for (let i = 0; i < 6; i++) { const a = i * PI / 3 + HEX, o = G(); o.rotation.y = a; g.add(o); P(o, fin([[0, 1.2], [0, -1.0], [2.3, -.1], [2.6, .5]], .5), AU(), 0, .7, 9.4); tips.push(P(o, sph(.22, 10, 8), GL(), 0, 3.4, 9.8)); }
  const tur = G(); tur.position.y = 2.2; g.add(tur);
  P(tur, cyl(7.2, 7.7, .7, 6), D(), 0, .35, 0, 0, HEX); P(tur, hexL([[0, 0], [7.0, 0], [6.4, 1.2], [0, 1.2]]), M(), 0, .65); P(tur, hexL([[5.0, 1.17], [5.4, 1.17], [5.4, 1.26], [5.0, 1.26]]), GL(), 0, .65);
  for (const s of [-1, 1]) {
    // swept trunnion blades
    P(tur, fin([[0, 4.2], [4.6, 2.2], [7.4, 1.4], [8.2, .4], [8.2, -1.0], [4.0, -3.2], [0, -5.6]], 1.3), M(), s * 3.3, 1.6); P(tur, fin([[.4, 2.8], [5.0, 1.2], [5.0, -1.6], [.4, -3.8]], .4), GR(), s * 4.0, 1.8);
    P(tur, cyl(1.5, 1.5, .5, 6), AU(), s * 4.15, 8.4, 0, 0, 0, H); P(tur, cyl(.7, .7, .7, 6), GL(), s * 4.15, 8.4, 0, 0, 0, H);
    P(tur, fin([[0, -3.0], [5.0, -7.2], [5.6, -8.6], [0, -6.0]], .3), AU(), s * 3.6, 2.0, 0, 0, 0, s * -.35);
    P(tur, cap(.7, 3.6, 12), GR(), s * 5.2, 2.5, -1.5, H); for (let i = 0; i < 3; i++) P(tur, tor(.76, .1, 6), GL(), s * 5.2, 2.5, -2.9 + i * 1.4);
  }
  P(tur, pod(3.6, 4.6, 2.2), GR(), 0, 2.6, 4.4); P(tur, rbox(2.2, .34, .2, 4, .04), GL(), 0, 2.9, 6.05);
  // loading crane: a scorpion arm on the left rear
  const crane = G(); crane.position.set(-4.4, 1.8, -5.0); tur.add(crane); P(crane, hexL([[0, 0], [1.0, 0], [.7, .9], [0, .9]]), D()); P(crane, sph(.6, 14, 10), AU(), 0, 1.0); rod(crane, V3(0, 1, 0), V3(0, 5.6, -2.4), .34, M()); P(crane, sph(.5, 14, 10), AU(), 0, 5.6, -2.4); rod(crane, V3(0, 5.6, -2.4), V3(0, 7.6, 1.4), .26, M()); P(crane, sph(.36, 12, 8), AU(), 0, 7.6, 1.4);
  P(crane, cyl(.05, .05, 1.8, 6), D(), 0, 6.7, 1.4); const sh = P(crane, lathe([[0, 0], [.5, 0], [.55, 1.2], [.25, 2.4], [0, 2.8]], 6), GL(), 0, 3.1, 1.4); P(crane, rbox(.7, .4, .7, 4, .08), D(), 0, 5.9, 1.4);
  // open-lattice accelerator, 45 units from breech to muzzle
  const bar = G(); bar.position.set(0, 8.4, 0); tur.add(bar); P(bar, cyl(.9, .9, 6.4, 6), ME(), 0, 0, 0, 0, 0, H);
  P(bar, loft([{z: -4.4, w: 2.6, h: 2.4, tt: .3, n: 3}, {z: -3.2, w: 4.0, h: 3.8, tt: .4, n: 3}, {z: 4.2, w: 3.8, h: 3.6, tt: .4, n: 3}, {z: 7.4, w: 2.4, h: 2.2, tt: .3, n: 3}]), M()); P(bar, loft([{z: -3.0, w: 1.6, h: .5, y: 1.9, n: 3}, {z: 4.4, w: 1.2, h: .4, y: 1.8, n: 3}, {z: 6.4, w: .5, h: .2, y: 1.4, n: 3}]), GR());
  const gun = G(); bar.add(gun);
  P(gun, lathe([[0, -8], [.8, -8], [1.3, -7], [1.2, -3.6], [0, -3.6]], 6).rotateX(H), GR()); P(gun, sph(.7, 16, 12), GL(), 0, 0, -8.0); P(gun, tor(1.36, .16, 6), AU(), 0, 0, -6.4);
  P(gun, lathe([[0, 0], [.62, 0], [.5, 28], [0, 28]], 12).rotateX(H), ME(), 0, 0, 7); const core = P(gun, barrel(.3, 1.6, 10), GL(), 0, 0, 34.6);
  for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + H, q = G(); q.rotation.z = a; gun.add(q); P(q, loft([{z: 5.4, w: .8, h: .6, n: 3}, {z: 33.6, w: .5, h: .4, n: 3}, {z: 37, w: .2, h: .2, n: 3}]), GR(), 1.35); P(q, loft([{z: 7.4, w: .14, h: .22, n: 3}, {z: 33, w: .14, h: .18, n: 3}]), AU(), 1.72); }
  const rings = [], rg = lathe([[1.0, -.3], [1.75, -.3], [1.95, 0], [1.75, .3], [1.0, .3], [1.0, -.3]], 6).rotateX(H); for (let i = 0; i < 7; i++) { const r = G(); r.position.z = 9.6 + i * 3.8; r.scale.setScalar(1 - i * .025); gun.add(r); P(r, rg, i % 3 === 1 ? AU() : M()); rings.push(P(r, tor(1.3, .12, 6), GL(), 0, 0, .34)); }
  for (const s of [-1, 1]) P(bar, barrel(.3, 6.4, 8), ME(), s * 1.35, -1.2, 5.0);
  P(gun, rbox(3.2, 1.0, .5, 4, .1), D(), 0, -1.2, 11.8);
  bar.rotation.x = -.4;
  g.userData = {muzzle: mz(bar, 0, 0, 37.2), turret: tur, barrel: bar, gun, footprint: [20, 20],
    anim: idle(tur, bar, .26, .4, -.4, .03, t => { const k = (t * .18) % 1; gun.position.z = k < .02 ? -2.2 * (k / .02) : -2.2 * (1 - ease((k - .02) / .22)); rings.forEach((r, i) => r.scale.setScalar(1 + .16 * Math.max(0, Math.sin(t * 5 - i * .8)))); core.scale.set(1 + .2 * Math.sin(t * 8), 1 + .2 * Math.sin(t * 8), 1); crane.rotation.y = .5 + Math.sin(t * .5) * .45; tips.forEach((m, i) => blink(m, t, 3, i)); })};
  crane.rotation.y = .5;
  return g;
}

// ---------- MID RANGE / AREA ----------
export function laser_turret() {
  const g = G();
  hexPad(g, 3, .9); P(g, hexL([[0, 0], [1.6, 0], [.8, 1.3], [.95, 1.8], [0, 1.8]]), GR(), 0, .85); for (let i = 0; i < 3; i++) P(g, fin([[0, .6], [0, 2.1], [1.2, 1.0], [1.4, .6]], .18), AU(), 0, .85, 0, 0, i * PI * 2 / 3);
  const tur = G(); tur.position.y = 2.6; g.add(tur);
  P(tur, hexL([[0, 0], [1.2, 0], [1.05, .3], [0, .3]]), D()); P(tur, shell(4.0, 2.0, 1.1, .8), M()); for (const s of [-1, 1]) { P(tur, fin([[0, .3], [1.3, -1.0], [1.3, -1.6], [0, -1.3]], .14), AU(), s * .55, 1.1, 0, 0, 0, s * -.5); P(tur, cap(.09, .9, 6), GL(), s * .82, .75, -.5, H); }
  const bar = G(); bar.position.set(0, .85, .9); tur.add(bar); P(bar, cyl(.36, .5, .8, 6), GR(), 0, 0, .5, H);
  // three swept prongs hold a crystal in front of the emitter
  const pr = loft([{z: 0, w: .22, h: .34, y: .3, n: 3}, {z: 1.0, w: .2, h: .32, y: .72, n: 3}, {z: 2.0, w: .16, h: .26, y: .62, n: 3}, {z: 2.8, w: .08, h: .1, y: .3, n: 3}]); for (let i = 0; i < 3; i++) P(bar, pr, i ? GR() : AU(), 0, 0, .5, 0, 0, i * PI * 2 / 3);
  const cr = G(); cr.position.z = 1.95; bar.add(cr); P(cr, new THREE.OctahedronGeometry(.42), GL()).scale.set(1, 1, 1.9); const rg = P(bar, tor(.62, .07, 6), M(), 0, 0, 1.4);
  g.userData = {muzzle: mz(bar, 0, 0, 3.45), turret: tur, barrel: bar, footprint: [6, 6], anim: idle(tur, bar, .9, 1, -.06, .1, t => { cr.rotation.z = t * 3; rg.rotation.z = -t; })};
  return g;
}

export function shield_generator() {
  const g = G();
  hexPad(g, 4.1, .8); P(g, hexL([[0, 0], [2.6, 0], [1.6, 1.1], [1.2, 1.6], [0, 1.6]]), M(), 0, .75); P(g, hexL([[1.5, 1.05], [1.8, 1.05], [1.8, 1.2], [1.5, 1.2]]), GL(), 0, .75);
  const cg = claw(5.6, .9, 1.3, .5, -.9), cc = claw(5.4, .36, .26, .5, -.9, .64); for (let i = 0; i < 3; i++) { const o = G(); o.rotation.y = i * PI * 2 / 3; g.add(o); P(o, cg, GR(), 0, .7, 2.7); P(o, cc, AU(), 0, .7, 2.7); P(o, pod(1.6, 1.3, .8), M(), 0, 1.0, 2.9); }
  const cry = G(); cry.position.y = 4.5; g.add(cry); P(cry, new THREE.OctahedronGeometry(.95), GL()).scale.y = 1.7; P(g, hexL([[0, 0], [.7, 0], [.9, .3], [.3, .7], [0, .7]]), D(), 0, 2.2); P(g, cyl(.09, .16, 1.0, 6), ME(), 0, 2.9);
  const halos = []; for (let i = 0; i < 2; i++) { const h = G(); h.position.y = 4.5; h.rotation.set(H + (i ? .5 : -.5), 0, 0); g.add(h); P(h, tor(1.3 + i * .22, .08, 6), i ? AU() : M()); halos.push(h); }
  const sh = P(g, sph(1.18, 24, 16), toon(VC.glow, {transparent: true, opacity: .25, depthWrite: false}), 0, 4.5); sh.scale.y = 1.5;
  g.userData = {footprint: [8, 8], shieldRadius: 180, emitter: cry, anim: t => { cry.rotation.y = t * 1.2; cry.position.y = 4.5 + Math.sin(t * 1.6) * .1; halos.forEach((h, i) => { h.rotation.x = H + Math.sin(t * .9 + i * 2) * .55; h.rotation.y = Math.cos(t * .7 + i * 2) * .5; }); sh.scale.set(1 + .06 * Math.sin(t * 2), 1.5 + .08 * Math.sin(t * 2), 1 + .06 * Math.sin(t * 2)); }};
  return g;
}

export function anti_missile() {
  const g = G();
  hexPad(g, 5.2, .9); P(g, hexL([[0, 0], [3.4, 0], [2.8, .8], [0, .8]]), D(), 0, .85); const tips = [];
  for (let i = 0; i < 3; i++) { const o = G(); o.rotation.y = i * PI * 2 / 3 + PI; g.add(o); P(o, fin([[0, .7], [2.8, .1], [2.8, -.3], [0, -.7]], .3), AU(), 0, .7, 4.0); tips.push(P(o, sph(.2, 10, 8), GL(), 0, 3.62, 3.95)); }
  const tur = G(); tur.position.y = 1.65; g.add(tur);
  P(tur, cyl(2.3, 2.5, .4, 6), GR(), 0, .2, 0, 0, HEX); P(tur, pod(4.4, 3.2, 1.2, .85), M()); for (const s of [-1, 1]) P(tur, fin([[0, 1.0], [2.8, .5], [2.8, -.6], [0, -1.4]], .4), GR(), s * 1.35, .7);
  P(tur, sph(.36, 14, 10), GL(), 0, 1.15, 1.75);
  const bar = G(); bar.position.set(0, 3.2, 0); tur.add(bar); P(bar, cyl(.34, .34, 3.2, 6), ME(), 0, 0, 0, 0, 0, H); P(bar, hexL([[0, -1.4], [.7, -1.4], [.95, -.6], [.8, 1.4], [0, 1.6]]).rotateX(H), GR());
  // eight interceptors on two swept wing racks
  const muzzles = [], ms = cap(.17, 2.6, 8), fn = wing([[-.42, -.3], [.42, -.3], [0, .5]], .06);
  for (const s of [-1, 1]) { P(bar, wing(mir([[.6, 1.6], [3.9, .2], [3.9, -1.0], [.6, -1.4]], s), .24), M()); P(bar, wing(mir([[3.7, .3], [4.0, .15], [4.0, -1.0], [3.7, -1.0]], s), .3), AU());
    for (let i = 0; i < 4; i++) { const x = s * (1.15 + i * .8), z = .75 - i * .28, y = i % 2 ? .42 : -.42; P(bar, ms, GR(), x, y, z, H); P(bar, noseGeo, AU(), x, y, z + 1.4).scale.setScalar(.84); P(bar, fn, AU(), x, y, z - 1.1); P(bar, cyl(.12, .12, .06, 8), GL(), x, y, z - 1.48, H); P(bar, rbox(.1, .3, 1.2, 4, .03), D(), x, y * .5, z - .2); muzzles.push(mz(bar, x, y, z + 2.0)); } }
  bar.rotation.x = -.95;
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [10, 10], anim: idle(tur, bar, .7, .8, -.95, .1, t => tips.forEach((m, i) => blink(m, t, 4, i * 2)))};
  return g;
}

export function coastal_gun() {
  const g = G();
  hexPad(g, 4.1, 1.1); P(g, hexL([[0, 0], [3.2, 0], [2.8, .8], [0, .8]]), D(), 0, 1.05); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + HEX; P(g, rbox(1.3, .22, .1, 4, .03), GL(), Math.sin(a) * 2.68, 1.5, Math.cos(a) * 2.68, -.46, a); }
  const tur = G(); tur.position.y = 1.85; g.add(tur);
  P(tur, cyl(2.4, 2.6, .35, 6), GR(), 0, .17, 0, 0, HEX); P(tur, shell(6.2, 4.0, 1.9, 1.15), M()); P(tur, loft([{z: -2.0, w: 1.4, h: .3, y: 2.02, n: 3}, {z: .8, w: 1.0, h: .24, y: 1.96, n: 3}, {z: 1.6, w: .3, h: .1, y: 1.7, n: 3}]), GR());
  for (const s of [-1, 1]) { P(tur, wing(mir([[1.6, 1.4], [2.7, -.6], [2.9, -2.6], [1.6, -2.0]], s), .24), AU(), 0, .85); P(tur, fin([[0, -.8], [1.3, -2.1], [1.3, -2.6], [0, -2.2]], .14), GR(), s * .9, 1.75, 0, 0, 0, s * -.45); }
  P(tur, sph(.24, 12, 8), GL(), 0, 2.2, .4);
  const bar = G(); bar.position.set(0, 1.1, 1.6); tur.add(bar); P(bar, hexL([[0, -.6], [.8, -.6], [.95, .2], [.6, 1.6], [0, 1.6]]).rotateX(H), GR());
  P(bar, lathe([[0, 0], [.36, 0], [.24, 7.4], [0, 7.4]], 12).rotateX(H), ME(), 0, 0, .8); for (const s of [-1, 1]) P(bar, blade(7.0, .18, .7), D(), s * .42, 0, 1.0); for (let i = 0; i < 3; i++) P(bar, tor(.68, .1, 6), i === 1 ? AU() : GL(), 0, 0, 2.6 + i * 2.1); P(bar, lathe([[.22, 0], [.4, 0], [.46, .7], [.22, .7], [.22, 0]], 6).rotateX(H), AU(), 0, 0, 7.8);
  bar.rotation.x = -.15;
  g.userData = {muzzle: mz(bar, 0, 0, 8.7), turret: tur, barrel: bar, footprint: [8, 8], anim: idle(tur, bar, .5, .75, -.15, .07)};
  return g;
}

// ---------- NAVAL ----------
export function naval_mine_field() {
  const g = G(), ms = [], core = new THREE.OctahedronGeometry(.62, 0), bl = wing([[.35, -.34], [1.25, 0], [.35, .34]], .14), ch = cyl(.045, .045, 2.0, 6), wt = lathe([[0, 0], [.45, 0], [.2, .5], [0, .5]], 6), rg = tor(.66, .07, 6);
  [[-3.7, 1.9], [-.3, 3.8], [3.5, 2.6], [3.8, -1.9], [.3, -3.8], [-3.4, -2.6]].forEach(([x, z], k) => {
    const m = G(); m.position.set(x, 0, z); g.add(m); ms.push(m); P(m, hexL([[0, -.75], [.5, -.45], [.75, 0], [.5, .45], [0, .75]]), GR()); P(m, rg, GL(), 0, .2, 0, H).scale.setScalar(.95);
    for (let i = 0; i < 3; i++) P(m, bl, M(), 0, 0, 0, 0, i * PI * 2 / 3); P(m, hexL([[0, 0], [.16, 0], [0, .5]]), AU(), 0, .65); P(m, ch, ME(), 0, -1.7); P(m, wt, D(), 0, -3.1); m.rotation.y = k; });
  const b = G(); g.add(b); P(b, hexL([[0, -.7], [.7, -.5], [1.15, 0], [.8, .45], [0, .45]]), M()); P(b, hexL([[.95, -.08], [1.17, -.08], [1.17, .1], [.95, .1]]), AU()); P(b, hexL([[0, 0], [.4, 0], [.1, 1.8], [0, 1.9]]), GR(), 0, .4); const lt = P(b, sph(.18, 12, 8), GL(), 0, 2.35);
  g.userData = {footprint: [10, 10], mines: ms, anim: t => { ms.forEach((m, i) => { m.position.y = Math.sin(t + i * 1.7) * .1; m.rotation.y = i + t * .3; }); b.position.y = Math.sin(t * 1.1) * .08; blink(lt, t, 3); }};
  return g;
}

export function sonar_buoy() {
  const g = G(), b = G(); g.add(b);
  P(b, hexL([[0, -.6], [1.0, -.6], [1.85, 0], [1.3, .45], [0, .45]]), GR()); P(b, hexL([[1.6, -.07], [1.88, -.07], [1.88, .1], [1.6, .1]]), AU()); P(b, hexL([[1.0, .42], [1.15, .42], [1.15, .5], [1.0, .5]]), GL());
  P(b, hexL([[0, 0], [.7, 0], [.25, 1.9], [0, 2.1]]), M(), 0, .4); for (let i = 0; i < 3; i++) P(b, fin([[0, .4], [0, .9], [1.5, .35], [1.6, .15]], .1), AU(), 0, .4, 0, 0, i * PI * 2 / 3); const lt = P(b, sph(.2, 12, 8), GL(), 0, 2.6);
  P(b, hexL([[0, -2.4], [.1, -2.3], [.5, -.4], [0, -.2]]), M(), 0, -.3); P(b, tor(.42, .07, 6), GL(), 0, -1.7, 0, H); const ping = pingRing(b, VC.glow, 2.0);
  g.userData = {footprint: [4, 4], anim: t => { b.position.y = Math.sin(t * 1.2) * .1; b.rotation.x = Math.sin(t * .9) * .05; blink(lt, t, 4); ping(t); }};
  return g;
}

export function advanced_sonar() {
  const g = G(), b = G(); g.add(b);
  P(b, hexL([[0, -.6], [1.9, -.6], [2.5, 0], [2.1, .6], [0, .6]]), GR()); P(b, hexL([[2.2, -.08], [2.53, -.08], [2.53, .12], [2.2, .12]]), AU());
  const fl = loft([{z: -1.8, w: .3, h: .3, n: 2.4}, {z: -.6, w: 1.2, h: 1.0, n: 2.4}, {z: .8, w: 1.1, h: .9, n: 2.4}, {z: 1.6, w: .2, h: .2, n: 2.4}]);
  for (let i = 0; i < 3; i++) { const o = G(); o.rotation.y = i * PI * 2 / 3; b.add(o); P(o, wing([[-.55, 1.6], [.55, 1.6], [.35, 3.6], [-.35, 3.6]], .28), M(), 0, .3); P(o, fl, GR(), 0, 0, 3.2, 0, H); P(o, fin([[0, .2], [1.2, -.5], [1.2, -.9], [0, -.7]], .12), AU(), 0, .5, 3.5); P(o, sph(.13, 10, 8), GL(), 0, .62, 3.3); }
  P(b, hexL([[0, 0], [1.5, 0], [.9, 1.1], [.5, 3.0], [0, 3.2]]), M(), 0, .55); P(b, hexL([[.85, 1.05], [1.02, 1.05], [.98, 1.2], [.85, 1.2]]), GL(), 0, .55);
  const head = G(); head.position.y = 3.9; b.add(head); P(head, sph(.42, 16, 12), GL()); P(head, tor(.8, .1, 6), AU(), 0, 0, 0, H); for (let i = 0; i < 3; i++) P(head, fin([[-.1, .7], [.1, .7], [.9, 1.5], [.5, 1.5]], .1), M(), 0, 0, 0, 0, i * PI * 2 / 3);
  // keel spike with three stepped sensor rings
  P(b, hexL([[0, -4.4], [.15, -4.2], [.8, -.4], [0, -.3]]), M(), 0, -.2); const rings = []; for (let i = 0; i < 3; i++) { const y = -1.4 - i * 1.0, r = 1.5 - i * .35, k = G(); k.position.y = y; b.add(k); P(k, tor(r, .13, 6), GR(), 0, 0, 0, H); for (let j = 0; j < 3; j++) P(k, cyl(.06, .06, r * 2, 6), ME(), 0, 0, 0, 0, j * PI / 3, H); P(k, tor(r, .06, 6), GL(), 0, .13, 0, H); rings.push(k); }
  const ping = pingRing(b, VC.glow, 4.3);
  g.userData = {footprint: [8, 8], turret: head, anim: t => { b.position.y = Math.sin(t * .9) * .08; head.rotation.y = t * 1.4; rings.forEach((r, i) => { r.rotation.y = t * (i % 2 ? -.5 : .5); }); ping(t); }};
  return g;
}

export function deep_sonar_array() {
  const g = G();
  P(g, hexL([[0, -.8], [2.9, -.8], [3.7, 0], [3.2, .9], [0, .9]]), GR()); P(g, hexL([[3.35, -.1], [3.74, -.1], [3.74, .2], [3.35, .2]]), AU()); P(g, hexL([[2.4, .87], [2.6, .87], [2.6, .97], [2.4, .97]]), GL());
  const tips = [], arm = loft([{z: 2.8, w: 1.4, h: .7, n: 3}, {z: 5.4, w: .8, h: .5, y: .5, n: 3}, {z: 6.0, w: .4, h: .3, y: .5, n: 3}]);
  // six arms, each with a surface float and a spine that hangs deep
  for (let i = 0; i < 6; i++) { const o = G(); o.rotation.y = i * PI / 3; g.add(o); P(o, arm, i % 2 ? GR() : M(), 0, .1); P(o, hexL([[0, -.7], [.5, -.5], [.8, 0], [.5, .6], [0, .8]]), M(), 0, 0, 5.4); P(o, hexL([[.7, -.07], [.84, -.07], [.84, .1], [.7, .1]]), AU(), 0, 0, 5.4); const d = i % 2 ? 3.6 : 5.0; P(o, hexL([[0, -d], [.06, -d + .1], [.34, -.5], [0, -.4]]), GR(), 0, 0, 5.4); P(o, tor(.36, .07, 6), GL(), 0, -d * .45, 5.4, H); P(o, tor(.28, .06, 6), GL(), 0, -d * .7, 5.4, H); tips.push(P(o, sph(.17, 10, 8), GL(), 0, .95, 5.4)); }
  // central spire with floating halo; deep core below
  P(g, hexL([[0, 0], [1.9, 0], [1.1, 1.5], [.45, 6.4], [0, 6.8]]), M(), 0, .85); P(g, hexL([[1.05, 1.42], [1.25, 1.42], [1.2, 1.6], [1.05, 1.6]]), GL(), 0, .85); for (let i = 0; i < 3; i++) P(g, fin([[0, .8], [0, 2.4], [3.6, .8], [4.4, .3]], .2), AU(), 0, .85, 0, 0, i * PI * 2 / 3 + PI / 3); const orb = P(g, sph(.45, 16, 12), GL(), 0, 7.9);
  const halo = G(); halo.position.y = 6.2; g.add(halo); P(halo, tor(1.9, .17, 6), M(), 0, 0, 0, H); P(halo, tor(1.9, .07, 6), GL(), 0, .17, 0, H); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; rod(halo, V3(0, .2, 0), V3(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9), .07, AU(), 6); }
  P(g, hexL([[0, -6.4], [.3, -6.1], [1.4, -2.0], [1.8, -.6], [0, -.5]]), M()); const rings = []; for (let i = 0; i < 4; i++) rings.push(P(g, tor(1.72 - i * .26, .12, 6), GL(), 0, -1.5 - i * 1.0, 0, H)); const ping = pingRing(g, VC.glow, 6.8);
  g.userData = {footprint: [12, 12], anim: t => { halo.rotation.y = t * .8; halo.rotation.z = Math.sin(t * .8) * .1; orb.scale.setScalar(1 + .15 * Math.sin(t * 4)); rings.forEach((r, i) => r.scale.setScalar(1 + .14 * Math.max(0, Math.sin(t * 4 - i)))); tips.forEach((m, i) => blink(m, t, 3, i)); ping(t); }};
  return g;
}

// ---------- SENSORS ----------
export function radar_jammer() {
  const g = G();
  hexPad(g, 3.1, .9); P(g, hexL([[0, 0], [1.8, 0], [.8, 2.0], [.6, 3.4], [0, 3.4]]), GR(), 0, .85); for (let i = 0; i < 3; i++) P(g, pod(1.3, .9, .7), M(), Math.sin(i * 2.094) * 2.0, 1.1, Math.cos(i * 2.094) * 2.0, 0, i * 2.094); P(g, hexL([[.74, 2.4], [.86, 2.4], [.84, 2.6], [.72, 2.6]]), GL(), 0, .85);
  const tur = G(); tur.position.y = 4.25; g.add(tur); P(tur, hexL([[0, -.1], [.8, -.1], [1.0, .3], [.6, .7], [0, .7]]), D());
  // tall split fork with a spitting core between the tines
  for (const s of [-1, 1]) { P(tur, loft([{z: 0, w: .8, h: .5, y: 0, n: 3}, {z: 1.2, w: .7, h: .45, y: .9, n: 3}, {z: 3.0, w: .5, h: .35, y: 1.0, n: 3}, {z: 4.6, w: .15, h: .12, y: .55, n: 3}]).rotateX(-H).rotateY(s * H), M(), 0, .3); P(tur, wing(mir([[1.1, .5], [2.7, -.2], [2.9, -.8], [1.1, -.5]], s), .12), AU(), 0, 1.5); }
  const core = P(tur, sph(.36, 14, 10), GL(), 0, 2.3); P(tur, cyl(.08, .14, 1.4, 6), ME(), 0, 1.3); const rs = []; for (let i = 0; i < 3; i++) { const m = new THREE.MeshBasicMaterial({color: VC.glow, transparent: true, opacity: .5, depthWrite: false, toneMapped: false}), r = new THREE.Mesh(new THREE.TorusGeometry(1.5, .06, 6, 6), m); r.rotation.x = H; r.position.y = 2.3; g.add(r); r.position.y = 6.55; rs.push([r, m]); }
  g.userData = {footprint: [6, 6], turret: tur, anim: t => { tur.rotation.y = t * 1.5; core.scale.setScalar(1 + .3 * Math.sin(t * 11) * Math.sin(t * 3)); rs.forEach(([r, m], i) => { const k = (t * .6 + i / 3) % 1; r.scale.setScalar(.7 + k * 1.3); m.opacity = .65 * (1 - k); }); }};
  return g;
}

export function long_range_radar() {
  const g = G();
  hexPad(g, 6.2, 1.0); P(g, hexL([[0, 0], [3.6, 0], [2.0, 1.6], [1.5, 3.2], [2.1, 3.9], [0, 3.9]]), GR(), 0, .95); P(g, hexL([[1.5, 3.2], [2.08, 3.72], [2.14, 3.72], [1.62, 3.2]]), GL(), 0, .92); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; P(g, fin([[0, .8], [0, 3.6], [1.1, 2.6], [2.9, 1.0]], .3), AU(), 0, .95, 0, 0, a); P(g, pod(2.2, 1.5, 1.0), M(), Math.sin(a + PI) * 4.3, 1.3, Math.cos(a + PI) * 4.3, 0, a); }
  const tur = G(); tur.position.y = 4.85; g.add(tur); P(tur, cyl(1.7, 1.9, .4, 6), D(), 0, .2, 0, 0, HEX); P(tur, pod(4.2, 2.2, 1.4, 1.0), GR()); P(tur, vloft([{z: 0, w: 1.0, h: 1.6, n: 3}, {z: 4.6, w: .5, h: .7, n: 3}, {z: 7.0, w: .2, h: .3, n: 3}]), M(), 0, 1.4, -.3); P(tur, sph(.24, 12, 8), GL(), 0, 8.6, -.3);
  // twin crescent sails, each faced with hex emitter cells
  const cell = lathe([[0, 0], [.42, 0], [.42, .1], [0, .1]], 6).rotateX(H), cells = [];
  for (const s of [-1, 1]) { const q = G(); q.position.set(s * .45, 3.9, .1); q.rotation.y = s * -.32; tur.add(q); const pts = mir([[0, -1.8], [2.2, -2.7], [5.2, -1.5], [6.4, 1.9], [6.0, 2.1], [4.6, 1.3], [2.2, 1.5], [0, 2.2]], s); P(q, wing(pts, .4).rotateX(-H), M()); P(q, wing(mir([[0, 2.0], [2.2, 1.3], [4.6, 1.1], [6.2, 2.1], [4.5, 1.65], [2.2, 1.85], [0, 2.5]], s), .5).rotateX(-H), AU());
    for (const [x, y] of [[1.0, 1.0], [1.0, 0], [1.0, -1.0], [2.0, .5], [2.0, -.5], [2.0, -1.5], [3.0, 0], [3.0, -1.0], [4.0, .5], [4.0, -.5], [4.0, -1.5], [5.0, 0], [5.0, 1.0]]) cells.push(P(q, cell, (x * 2 + y * 2 + 9) % 4 < 1 ? GL() : toon(VC.panel), s * x, -y * -1, .2)); rod(tur, V3(s * .4, 1.4, -1.0), V3(s * 3.0, 3.7, -.85), .13, AU(), 6); }
  g.userData = {footprint: [12, 12], turret: tur, anim: t => { tur.rotation.y = t * .7; cells.forEach((c, i) => c.scale.setScalar(.88 + .12 * Math.sin(t * 4 - i * .6))); }};
  return g;
}

export function orbital_network() {
  const g = G();
  hexPad(g, 10.8, 1.1); hexPad(g, 8.6, 1.2, 1.05); P(g, hexL([[0, 0], [5.2, 0], [3.0, 2.2], [1.7, 6.0], [1.0, 11.5], [0, 12]]), GR(), 0, 2.2); P(g, hexL([[2.8, 2.15], [3.2, 2.15], [3.05, 2.5], [2.8, 2.5]]), GL(), 0, 2.2); P(g, hexL([[1.3, 8], [1.55, 8], [1.5, 8.4], [1.3, 8.4]]), AU(), 0, 2.2);
  const tips = [], cg = claw(9.5, 1.5, 2.2, 2.2, 1.0), dishes = [];
  for (let i = 0; i < 3; i++) { const o = G(); o.rotation.y = i * PI * 2 / 3; g.add(o); P(o, cg, M(), 0, 1.9, 7.2); P(o, pod(2.8, 2.2, 1.2), AU(), 0, 2.3, 7.4); tips.push(P(o, sph(.28, 12, 8), GL(), 0, 11.45, 7.35 + .95 - 0)); 
    const q = G(); q.rotation.y = PI / 3; o.add(q); P(q, hexL([[0, 0], [1.1, 0], [.6, 1.1], [.7, 1.4], [0, 1.4]]), GR(), 0, 2.2, 6.4); const p = G(); p.position.set(0, 4.1, 6.4); p.rotation.x = -.8; q.add(p); P(p, sph(.55, 14, 10), D()); P(p, dish(2.2, .7, .16, 6), M(), 0, 0, .35, H); P(p, cyl(.05, .1, 2.2, 6), AU(), 0, 0, 1.4, H); P(p, sph(.24, 10, 8), GL(), 0, 0, 2.5); dishes.push(p); }
  // armillary crown: nested rings turning around a captive star
  const crown = G(); crown.position.y = 17.4; g.add(crown); const star = P(crown, sph(1.0, 22, 16), GL()); P(g, lathe([[0, 0], [.5, 0], [1.5, .9], [1.3, 1.1], [0, .5]], 6), AU(), 0, 14.0); P(g, cyl(.12, .2, 2.2, 6), ME(), 0, 15.2);
  const rs = []; for (let i = 0; i < 3; i++) { const r = G(); crown.add(r); P(r, tor(2.2 + i * .75, .17 - i * .02, 6, 40), i === 1 ? AU() : M()); P(r, new THREE.OctahedronGeometry(.34), GL(), 2.2 + i * .75, 0, 0); P(r, new THREE.OctahedronGeometry(.34), GL(), -2.2 - i * .75, 0, 0); r.rotation.set(i * 1.05, i * .7, 0); rs.push(r); }
  const orbs = []; for (let i = 0; i < 3; i++) { const o = G(); o.rotation.set(.4 * Math.cos(i * 2.1 + 1), 0, .4 * Math.sin(i * 2.1 + 1)); crown.add(o); const R = 5.6 + i * 1.3, tr = new THREE.Mesh(new THREE.TorusGeometry(R, .045, 6, 60), new THREE.MeshBasicMaterial({color: VC.glow, transparent: true, opacity: .45, depthWrite: false})); tr.rotation.x = H; o.add(tr); const r = G(); r.rotation.y = i * 2.1; o.add(r); const s = G(); s.position.x = R; r.add(s);
    P(s, hexL([[0, -.9], [.4, -.3], [.4, .3], [0, .9]]).rotateX(H), GR()); for (const k of [-1, 1]) P(s, wing(mir([[.3, .3], [2.0, -.3], [2.1, -.8], [.3, -.45]], k), .07), M()); P(s, tor(.42, .06, 6), GL()); orbs.push(r); }
  g.userData = {footprint: [20, 20], anim: t => { star.scale.setScalar(1 + .1 * Math.sin(t * 3)); rs.forEach((r, i) => r.rotation.set(i * 1.05 + t * (.5 + i * .2), i * .7 + t * .35, 0)); orbs.forEach((o, i) => { o.rotation.y = i * 2.1 + t * (.7 - i * .15); }); dishes.forEach((d, i) => { d.rotation.x = -.8 + Math.sin(t * .5 + i * 2) * .22; }); tips.forEach((m, i) => blink(m, t, 3, i * 2)); }};
  return g;
}

// ---------- APEX ----------
export function apex_turret() {
  const g = G();
  hexPad(g, 8.8, 1.3); hexPad(g, 7.2, 1.6, 1.2); const minis = [];
  for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 3, o = G(); o.rotation.y = a; g.add(o); if (i % 2) { P(o, claw(2.9, 1.5, 1.9, .1, -.5), M(), 0, .9, 7.4); P(o, claw(2.8, .6, .4, .1, -.5, .92), AU(), 0, .9, 7.4); } else { P(o, hexL([[0, 0], [1.3, 0], [.9, .8], [0, .8]]), GR(), 0, 1.2, 7.2); const m = G(); m.position.set(0, 2.0, 7.2); o.add(m); P(m, pod(1.8, 1.3, .8, .4), M()); for (const s of [-1, 1]) P(m, barrel(.09, 1.6, 6), ME(), s * .25, .4, .6); P(m, sph(.12, 8, 6), GL(), 0, .85, 0); minis.push(m); } }
  const tur = G(); tur.position.y = 2.8; g.add(tur);
  P(tur, cyl(4.6, 5.0, .6, 6), D(), 0, .3, 0, 0, HEX); P(tur, shell(12.4, 8.0, 2.8, 2.0), GR());
  P(tur, rise([{h: 0, w: 5, d: 6, z: .4, n: 4}, {h: 2.4, w: 3.6, d: 4.2, n: 4}, {h: 6, w: 2.2, d: 2.6, z: -1, n: 4}, {h: 9.4, w: 1, d: 1.2, z: -2.6, n: 4}, {h: 11, w: .2, d: .2, z: -3.6, n: 4}], 14), M(), 0, 2.4, -1.6); // the spire
  P(tur, rise([{h: .6, w: .5, d: .6, z: 3.3}, {h: 2.5, w: .45, d: .5, z: 2.15}, {h: 6, w: .4, d: .45, z: .35}, {h: 10.4, w: .1, d: .1, z: -2.9}], 8), AU(), 0, 2.4, -1.6); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P(tur, rbox(.12, .4, 1.5 - i * .3, 3, .03), GL(), s * (1.72 - i * .3), 5.2 + i * 1.5, -1.8 - i * .5, 0, 0, s * .2);
  for (const s of [-1, 1]) {
    P(tur, wing(mir([[3.2, 3.4], [5.4, 1.0], [5.8, -4.0], [3.2, -4.8]], s), .5), GR(), 0, 1.6); P(tur, wing(mir([[5.2, .9], [5.6, .6], [6.0, -4.0], [5.5, -3.9]], s), .56), AU(), 0, 1.6);
    P(tur, fin([[0, -1.2], [4.6, -4.2], [4.8, -5.2], [0, -4.6]], .34), DR(), s * 2.9, 2.6, 0, 0, 0, s * -.55);
    P(tur, sph(.72, 18, 12), GL(), s * 4.4, 2.6, -.6); P(tur, tor(.9, .12, 6), AU(), s * 4.4, 2.6, -.6, H); P(tur, sph(.6, 18, 12), GL(), s * 4.4, 2.5, -2.8); P(tur, tor(.76, .11, 6), AU(), s * 4.4, 2.5, -2.8, H); for (const z of [-.6, -2.8]) P(tur, hexL([[0, 0], [.6, 0], [.45, .5], [0, .5]]), D(), s * 4.4, 1.65, z);
  }
  const orb = G(); orb.position.set(0, 10.6, -2.6); tur.add(orb); P(orb, sph(.55, 16, 12), GL()); P(tur, cyl(.14, .24, 1.8, 6), GR(), 0, 9.4, -2.7); const ring = G(); orb.add(ring); P(ring, tor(.95, .11, 6), AU());
  const bar = G(); bar.position.set(0, 2.1, 3.6); tur.add(bar); P(bar, rbox(5.4, 1.9, 2.6, 3, .2), GR(), 0, 0, .2); const muzzles = [], cores = [];
  // centre plasma lance flanked by two rail guns
  for (const s of [-1, 1]) { P(bar, blade(12.0, .42, 1.3), D(), s * .72, 0, 1.0); P(bar, loft([{z: 1.6, w: .16, h: .14, n: 3}, {z: 12.0, w: .12, h: .1, n: 3}]), AU(), s * .72, .66); const x = s * 2.3; for (const k of [-1, 1]) P(bar, blade(9.4, .22, .8), D(), x + k * .34, 0, 1.0); P(bar, barrel(.15, 8.6, 8), ME(), x, 0, 1.2); for (let i = 0; i < 4; i++) P(bar, tor(.66, .1, 6), i % 2 ? AU() : GL(), x, 0, 3.0 + i * 1.9); muzzles.push(mz(bar, x, 0, 10.6)); }
  cores.push(P(bar, barrel(.24, 11.0, 10), GL(), 0, 0, 1.2)); const br = lathe([[.95, -.25], [1.35, -.25], [1.35, .25], [.95, .25], [.95, -.25]], 6).rotateX(H); for (let i = 0; i < 3; i++) P(bar, br, M(), 0, 0, 3.6 + i * 3.2).scale.set(1, .92, 1); muzzles.splice(1, 0, mz(bar, 0, 0, 13.2));
  bar.rotation.x = -.09;
  g.userData = {muzzle: muzzles[1], muzzles, turret: tur, barrel: bar, footprint: [16, 16], anim: idle(tur, bar, .45, .65, -.09, .06, t => { ring.rotation.set(t * 1.3, t * .9, 0); minis.forEach((m, i) => { m.rotation.y = Math.sin(t * 1.2 + i * 2) * .8; }); cores.forEach(c => { const k = 1 + .25 * Math.sin(t * 8); c.scale.set(k, k, 1); }); })};
  return g;
}
