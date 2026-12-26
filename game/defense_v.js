// Vex Collective defences and sensors: hex bases, angular-smooth armour, gold trim, orange glow.
import * as THREE from 'three';
import {P, G, toon, glow, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {mz, clamp01, ease, rbox} from './defense_a.js';
export {cannon_turret, heavy_cannon_turret, long_cannon, sonar_station} from './vx_def.js';

export const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e, panel: 0x3a1c24};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
const GL = () => glow(VC.glow), HEX = Math.PI / 6;
const mirror = (pts, sx) => sx > 0 ? pts : pts.map(([x, z]) => [-x, z]).reverse();
const blink = (m, t, rate = 2, ph = 0) => m.scale.setScalar(Math.sin(t * rate + ph) > 0 ? 1 : .35);

// chamfered hex plinth with gold trim band and a glowing seam on top
function hexPad(par, r, h, y = 0, mat = GR(), ry = HEX, gr = .76) {
  P(par, lathe([[0, 0], [r, 0], [r, h * .6], [r * .86, h], [0, h]], 6), mat, 0, y, 0, 0, ry);
  P(par, lathe([[r * 1.012, h * .16], [r * 1.012, h * .4], [r * .95, h * .4], [r * .95, h * .16]], 6), AU(), 0, y, 0, 0, ry);
  if (gr) P(par, lathe([[r * gr, h - .03], [r * (gr + .05), h - .03], [r * (gr + .05), h + .04], [r * gr, h + .04]], 6), GL(), 0, y, 0, 0, ry); // none where the next step covers it
}
// angular armoured pod (length along z) with tapered top
const pod = (len, w, h, y = 0) => loft([{z: -len / 2, w: w * .55, h: h * .6, y, tt: .35, n: 3}, {z: -len / 2 + len * .2, w, h, y, tt: .4, n: 3}, {z: len / 2 - len * .25, w: w * .92, h: h * .92, y, tt: .45, n: 3}, {z: len / 2, w: w * .45, h: h * .45, y, n: 3}]);
const spire = (r, h) => lathe([[0, 0], [r, 0], [r * .3, h * .9], [0, h]], 4);

// ---------- SHORT RANGE ----------

// ---------- MID RANGE ----------

export function flak_battery() {
  const g = G();
  hexPad(g, 3.8, 1.2);
  const tur = G(); tur.position.y = 1.2; g.add(tur);
  P(tur, cyl(2.0, 2.2, .4, 6), D(), 0, .2, 0, 0, HEX);
  P(tur, pod(3.6, 2.6, 1.3, 1.0), M());
  P(tur, cyl(.12, .2, .9, 6), GR(), 0, 1.9, -.6);
  P(tur, sph(.5, 16, 12), GL(), 0, 2.5, -.6);
  const ring = G(); ring.position.set(0, 2.5, -.6); tur.add(ring);
  P(ring, tor(.75, .09, 6), AU());
  for (const sx of [-1, 1]) P(tur, fin([[0, -.4], [1.1, -1.4], [1.1, -1.8], [0, -1.5]], .14), AU(), sx * .7, 1.5, 0, 0, 0, sx * -.6);
  const bar = G(); bar.position.set(0, 1.1, .8); bar.rotation.x = -.6; tur.add(bar);
  P(bar, rbox(1.4, 1.0, 1.2, 3, .1), GR());
  const spins = [], muzzles = [];
  for (const sx of [-1, 1]) {
    const pg = G(); pg.position.set(sx * 1.55, 0, 0); bar.add(pg);
    P(pg, cyl(.55, .55, 1.6, 6), M(), 0, 0, 0, Math.PI / 2);
    P(pg, cyl(.2, .2, 1.0, 6), GR(), -sx * .5, 0, 0, 0, 0, Math.PI / 2);
    const sp = G(); sp.position.z = .8; pg.add(sp); spins.push(sp);
    const bg = barrel(.08, 2.6, 8);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; P(sp, bg, ME(), Math.cos(a) * .27, Math.sin(a) * .27, 0); }
    P(sp, cyl(.4, .4, .14, 6), AU(), 0, 0, 2.2, Math.PI / 2);
    muzzles.push(mz(pg, 0, 0, 3.6));
  }
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [8, 8],
    anim: t => { spins.forEach((s, i) => s.rotation.z = t * (i ? -16 : 16)); ring.rotation.y = t * 2; ring.rotation.x = Math.PI / 2 + Math.sin(t) * .4;
      tur.rotation.y = Math.sin(t * 1.2) * 1.2; bar.rotation.x = -.6 + Math.sin(t * 1.5) * .1; }};
  return g;
}

// ---------- LONG RANGE ----------
export function plasma_artillery() {
  const g = G();
  hexPad(g, 7.6, .8, 0, GR(), HEX, 0);
  hexPad(g, 6.2, 1.5, .8);
  const tips = [];
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + Math.PI / 3, x = Math.sin(a) * 6.9, z = Math.cos(a) * 6.9;
    P(g, spire(.6, 3.9), AU(), x, .3, z, 0, a);
    tips.push(P(g, sph(.22, 10, 8), GL(), x, 4.3, z));
  }
  const tur = G(); tur.position.y = 2.3; g.add(tur);
  P(tur, cyl(3.4, 3.7, .5, 6), D(), 0, .25, 0, 0, HEX);
  P(tur, loft([{z: -4.6, w: 3.0, h: 1.6, y: 1.7, tt: .4, n: 3}, {z: -3.8, w: 5.4, h: 2.8, y: 1.9, tt: .45, n: 3}, {z: 1.6, w: 5.0, h: 2.6, y: 1.9, tt: .5, n: 3}, {z: 3.2, w: 3.0, h: 1.6, y: 1.8, n: 3}, {z: 3.7, w: 1.4, h: .6, y: 1.7}]), M());
  P(tur, loft([{z: -4.0, w: 2.0, h: .4, y: 3.3, n: 3}, {z: 1.4, w: 1.4, h: .3, y: 3.2, n: 3}, {z: 2.4, w: .5, h: .1, y: 3.0, n: 3}]), GR());
  for (const sx of [-1, 1]) {
    P(tur, fin([[0, -1.0], [2.4, -3.2], [2.4, -4.0], [0, -3.6]], .2), AU(), sx * 1.75, 2.9, 0, 0, 0, sx * -.6);
    P(tur, wing(mirror([[2.5, 1.4], [3.2, .4], [3.2, -3.4], [2.5, -4.0]], sx), .26), GR(), 0, 1.3);
    P(tur, cap(.09, 4.0, 6), GL(), sx * 2.85, 1.47, -1.3, Math.PI / 2);
  }
  const orb = P(tur, sph(1.0, 20, 14), GL(), 0, 3.9, -3.4);
  const cage = [];
  for (let i = 0; i < 2; i++) { const c = G(); c.position.set(0, 3.9, -3.4); tur.add(c); P(c, tor(1.35, .1, 6), AU(), 0, 0, 0, i ? Math.PI / 2 : 0); cage.push(c); }
  const bar = G(); bar.position.set(0, 2.0, 3.0); bar.rotation.x = -.3; tur.add(bar);
  P(bar, rbox(2.8, 2.0, 2.4, 3, .2), GR());
  for (const sx of [-1, 1]) {
    P(bar, loft([{z: 0, w: .6, h: 1.5, n: 3, tt: .2}, {z: 15.5, w: .5, h: 1.3, n: 3, tt: .2}, {z: 17.2, w: .3, h: .6, n: 3}]), GR(), sx * .85);
    P(bar, loft([{z: .5, w: .2, h: .14, n: 3}, {z: 15.5, w: .16, h: .12, n: 3}]), AU(), sx * .85, .74);
  }
  const core = P(bar, cap(.22, 15, 8), GL(), 0, 0, 8.8, Math.PI / 2);
  const rings = [];
  for (let i = 0; i < 5; i++) { const r = G(); r.position.z = 2.8 + i * 3.0; bar.add(r); P(r, tor(1.44, .17, 6), M()); rings.push(r); }
  g.userData = {muzzle: mz(bar, 0, 0, 17.8), turret: tur, barrel: bar, footprint: [15, 15],
    anim: t => {
      tur.rotation.y = Math.sin(t * .35) * .45; bar.rotation.x = -.3 + Math.sin(t * .5) * .04;
      rings.forEach((r, i) => { r.scale.setScalar(1 + .12 * Math.max(0, Math.sin(t * 5 - i))); });
      cage[0].rotation.y = t * 1.5; cage[1].rotation.x = t * 1.1;
      orb.scale.setScalar(1 + .1 * Math.sin(t * 4)); core.scale.set(1 + .3 * Math.sin(t * 9), 1, 1 + .3 * Math.sin(t * 9));
      tips.forEach((m, i) => blink(m, t, 3, i * 2));
    }};
  return g;
}

export function missile_silo() {
  const g = G();
  hexPad(g, 7.6, .9, 0, GR(), 0);
  P(g, lathe([[0, 0], [5.4, 0], [5.4, 1.2], [4.9, 1.8], [0, 1.8]], 6), M(), 0, .9);
  P(g, lathe([[5.43, .3], [5.43, .55], [5.2, .55], [5.2, .3]], 6), AU(), 0, .9);
  P(g, cyl(4.4, 4.4, .06, 6), D(), 0, 2.73);
  const tips = [];
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3, x = Math.sin(a) * 6.6, z = Math.cos(a) * 6.6;
    P(g, spire(.55, 3.0), AU(), x, .9, z, 0, a);
    tips.push(P(g, sph(.2, 10, 8), GL(), x, 4.0, z));
  }
  // six iris petals, each hinged on an outer edge of the hex collar
  const Rp = 4.35, ap = Rp * Math.cos(Math.PI / 6), petals = [];
  const pg = wing([[-Rp / 2 * .96, 0], [Rp / 2 * .96, 0], [0, -ap * .97]], .3);
  const pg2 = wing([[-Rp / 4, -.4], [Rp / 4, -.4], [0, -ap * .62]], .1);
  for (let i = 0; i < 6; i++) {
    const o = G(); o.rotation.y = HEX + i * Math.PI / 3; o.position.y = 2.88; g.add(o);
    const h = G(); h.position.z = ap; o.add(h);
    P(h, pg, GR()); P(h, pg2, AU(), 0, .13, 0);
    P(h, cyl(.13, .13, Rp * .8, 6), ME(), 0, 0, .05, 0, 0, Math.PI / 2);
    petals.push(h);
  }
  const mis = G(); g.add(mis);
  P(mis, lathe([[0, 0], [1.0, 0], [1.0, 7.0], [.85, 8.2], [.5, 9.3], [.15, 9.95], [0, 10.05]], 24), GR());
  for (const y of [1.2, 6.4]) P(mis, cyl(1.02, 1.02, .4, 24), M(), 0, y);
  P(mis, cyl(1.03, 1.03, .14, 24), GL(), 0, 3.6);
  P(mis, sph(.22, 12, 8), GL(), 0, 9.95);
  P(mis, cyl(.7, .95, .5, 6), D(), 0, -.2);
  const fg = wing([[.95, 0], [2.1, .2], [2.1, -.5], [.95, -2.6]], .14).rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) P(mis, fg, AU(), 0, .3, 0, 0, i * Math.PI / 2 + Math.PI / 4);
  const top = 1.8, rest = top - 10.4;
  const openDoors = k => {
    const kd = ease(k / .55), km = ease((k - .45) / .55);
    for (const h of petals) h.rotation.x = 1.95 * kd;
    mis.visible = km > .001; mis.position.y = mis.visible ? rest + (top - rest) * km : top;
  };
  openDoors(0);
  const u = g.userData = {muzzle: mz(mis, 0, 10.2, 0), missile: mis, openDoors, footprint: [15, 15], demo: false,
    anim: t => { if (u.demo) openDoors(clamp01((.5 - .5 * Math.cos(t * .55)) * 1.5 - .25)); tips.forEach((m, i) => blink(m, t, 4, i * 2)); }};
  return g;
}

// ---------- NAVAL ----------

// ---------- SENSORS ----------
export function radar_tower() {
  const g = G();
  hexPad(g, 2.6, .9);
  P(g, lathe([[0, 0], [1.5, 0], [1.25, 1.2], [.55, 9.5], [.45, 10.4], [0, 10.4]], 6), GR(), 0, .9, 0, 0, HEX);
  const rAt = y => 1.25 - (y - 1.2) * (.7 / 8.3);
  for (const y of [3.2, 6.2]) { const r = rAt(y); P(g, lathe([[r + .08, y], [r + .08, y + .28], [r - .1, y + .28], [r - .1, y]], 6), AU(), 0, .9, 0, 0, HEX); }
  { const r = rAt(8.4); P(g, lathe([[r + .03, 8.4], [r + .03, 8.55], [r - .1, 8.55], [r - .1, 8.4]], 6), GL(), 0, .9, 0, 0, HEX); }
  const vane = fin([[0, 1.0], [3.6, 1.0], [0, 2.9]], .18);
  for (let i = 0; i < 3; i++) P(g, vane, M(), 0, .9, 0, 0, i * Math.PI * 2 / 3);
  const head = G(); head.position.y = 11.3; g.add(head);
  P(head, lathe([[0, -.2], [.6, -.2], [.7, .2], [.4, .5], [0, .55]], 6), D(), 0, 0, 0, 0, HEX);
  for (const sx of [-1, 1]) P(head, wing(mirror([[.4, .5], [3.0, -.1], [3.3, -.6], [.4, -.4]], sx), .14), M(), 0, .2);
  P(head, fin([[0, .3], [1.4, -.3], [1.4, -.6], [0, -.5]], .12), AU(), 0, .4);
  P(head, sph(.22, 12, 8), GL(), 0, .25, .55);
  P(head, cyl(.03, .03, 1.2, 6), ME(), 0, 1.0, -.3);
  const beacon = P(head, sph(.12, 10, 8), GL(), 0, 1.65, -.3);
  g.userData = {footprint: [5, 5], turret: head, anim: t => { head.rotation.y = t * 2; blink(beacon, t, 3.5); }};
  return g;
}

export function advanced_radar() {
  const g = G();
  hexPad(g, 5, 1.0, 0, GR(), HEX, .8);
  hexPad(g, 3.8, 1.4, 1.0);
  P(g, lathe([[0, 0], [1.4, 0], [1.0, 4.5], [.6, 5.4], [0, 5.6]], 6), GR(), 0, 2.4, 0, 0, HEX);
  for (const a of [0, 2.1, 4.2]) P(g, pod(1.8, .9, .7, 0), M(), Math.sin(a) * 3.9, 1.3, Math.cos(a) * 3.9, 0, a);
  const pan = G(); pan.position.y = 4.8; g.add(pan);
  const hexPanel = s => wing([[-1.1, -1.3], [1.1, -1.3], [1.35, 0], [1.1, 1.3], [-1.1, 1.3], [-1.35, 0]].map(([x, z]) => [x * s, z * s]), .2);
  const pf = hexPanel(1), pi = hexPanel(.72);
  for (let i = 0; i < 3; i++) {
    const p = G(); p.rotation.y = i * Math.PI * 2 / 3; pan.add(p);
    P(p, pf, M(), 0, 0, 1.45, Math.PI / 2 - .3);
    P(p, pi, GL(), 0, .03, 1.58, Math.PI / 2 - .3);
    P(p, rbox(.3, .3, 1.0, 4, .05), D(), 0, 0, .8);
  }
  const ring = G(); ring.position.y = 8.9; g.add(ring);
  const tilt = G(); tilt.rotation.z = .42; ring.add(tilt);
  P(tilt, tor(3.3, .24, 6), M(), 0, 0, 0, Math.PI / 2);
  P(tilt, tor(3.3, .09, 6), GL(), 0, .22, 0, Math.PI / 2); for (const a of [0, 1, 2]) P(tilt, cyl(.08, .08, 6.5, 6), ME(), 0, 0, 0, 0, a * Math.PI / 3, Math.PI / 2);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P(tilt, sph(.3, 6, 4), AU(), Math.cos(a) * 3.3, 0, Math.sin(a) * 3.3); }
  P(g, cyl(.06, .06, 1.6, 6), ME(), 0, 8.6);
  const orb = P(g, sph(.45, 16, 12), GL(), 0, 9.0);
  g.userData = {footprint: [10, 10], turret: pan,
    anim: t => { pan.rotation.y = t * .8; ring.rotation.y = -t * .5; ring.position.y = 8.9 + Math.sin(t * 1.2) * .2; orb.scale.setScalar(1 + .15 * Math.sin(t * 3)); }};
  return g;
}
