// Vex Collective factories: sleek angular-smooth halls, gold trim, orange glow strips, hover pads.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, lathe, cyl, sph, cap, tor} from './lib.js';
import {VC} from './models_v.js';
import {FOOT, plate, ext, band, exitAt, pulse, setPulse, limb, waterBlock, waves, nanoArm} from './factories_a.js';

const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
const GL = () => glow(VC.glow), PAD = () => toon(0x5a5a64), PADL = () => toon(0x75757f), VGL = () => glass(0xffc27a);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const geo = new Map(), cached = (k, f) => { if (!geo.has(k)) geo.set(k, f()); return geo.get(k); };

// faceted hall profile (angular, softened by bevels)
function hexPts(w, h, k = 1) {
  return [[w / 2, 0], [w / 2, h * .38 * k], [w * .4, h * .8], [w * .2, h], [-w * .2, h], [-w * .4, h * .8], [-w / 2, h * .38 * k], [-w / 2, 0]];
}
function upper(pts) { return pts.slice(1, -1); }
function vbase(g, F) {
  const ch = F * .14;
  P(g, plate(F + .4, F + .4, .28, 0, ch + .15), AU());
  P(g, plate(F, F, .5, 0, ch), PAD());
  P(g, plate(F * .8, F * .8, .06, 0, ch * .8), PADL(), 0, .5, 0, 0, 0, 0, false);
}
function strip(par, len, x, y, z, ry = 0, mat = GL(), wd = .14) {
  const gg = cached(`st${len},${wd}`, () => loft([{z: -len / 2, w: wd * .4, h: wd * .4, n: 4}, {z: -len / 2 + .2, w: wd, h: wd, n: 4}, {z: len / 2 - .2, w: wd, h: wd, n: 4}, {z: len / 2, w: wd * .4, h: wd * .4, n: 4}], 8));
  return P(par, gg, mat, x, y, z, 0, ry, 0);
}
// Vex hall: graphite body, crimson shell with a forward brow, gold door frame, glowing door outline
function vhall(par, w, h, len, x, y, z, o = {}) {
  const g = G(); g.position.set(x, y, z); g.rotation.y = o.ry ?? 0; par.add(g);
  const pr = hexPts(w, h, o.k ?? 1);
  P(g, ext(pr, len, .12), GR());
  const brow = o.brow ?? 1.4;
  const shell = ext(band(upper(hexPts(w + .5, h + .35, o.k ?? 1)), upper(hexPts(w + .02, h + .02, o.k ?? 1))), len + brow, .08);
  P(g, shell, o.shell ?? M(), 0, 0, brow / 2);
  for (const sx of [-1, 1]) strip(g, len - .6, sx * (w / 2 + .03), h * .3, 0);
  P(g, ext(band(upper(hexPts(w + .7, h + .5, o.k ?? 1)), upper(hexPts(w + .5, h + .35, o.k ?? 1))), .35, .04), AU(), 0, 0, len / 2 + brow - .2);
  const dw = w * (o.door ?? .6), dh = h * (o.doorH ?? .7);
  const dp = [[dw / 2, 0], [dw / 2, dh * .7], [dw * .3, dh], [-dw * .3, dh], [-dw / 2, dh * .7], [-dw / 2, 0]];
  const dpo = [[dw / 2 + .7, 0], [dw / 2 + .7, dh * .72], [dw * .3 + .45, dh + .5], [-dw * .3 - .45, dh + .5], [-dw / 2 - .7, dh * .72], [-dw / 2 - .7, 0]];
  P(g, ext(band(dpo, dp), .6, .06), AU(), 0, 0, len / 2 + .2);
  P(g, ext(dp, .2, .02), D(), 0, 0, len / 2 + .05);
  const dpg = [[dw / 2 - .15, 0], [dw / 2 - .15, dh * .7 - .1], [dw * .3 - .1, dh - .15], [-dw * .3 + .1, dh - .15], [-dw / 2 + .15, dh * .7 - .1], [-dw / 2 + .15, 0]];
  P(g, ext(band(dp, dpg), .1, 0), o.glow ?? GL(), 0, 0, len / 2 + .5);
  // roof fin
  if (o.fin !== false) P(g, ext([[0, 0], [len * .5, 0], [len * .05, h * .35], [-len * .1, h * .35]].map(([zz, yy]) => [zz, yy]), .3, .08).rotateY(Math.PI / 2), AU(), 0, h + .2, len * .15);
  return {g, front: z + len / 2 + .5, dw, dh};
}
function hoverPad(par, x, y, z, r, pm) {
  const g = G(); g.position.set(x, y, z); par.add(g);
  P(g, lathe([[0, 0], [r, 0], [r * .96, .3], [r * .85, .38], [0, .38]], 6), GR());
  P(g, lathe([[0, .3], [r * .8, .3], [r * .8, .42], [0, .42]], 32), D());
  P(g, tor(r * .66, .1, 32), pm, 0, .45, 0, Math.PI / 2);
  P(g, tor(r * .36, .07, 24), pm, 0, .45, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + Math.PI / 6, px = Math.cos(a) * r * .9, pz = Math.sin(a) * r * .9;
    P(g, loft([{z: 0, w: .7, h: .5, tt: .5}, {z: 1.8, w: .45, h: .3, tt: .5}, {z: 2.4, w: .1, h: .1}]).rotateX(-Math.PI / 2), AU(), px, .3, pz, 0, -a + Math.PI / 2, 0);
    P(g, sph(.15, 8, 6), pm, px, 2.6, pz);
  }
  return g;
}
function spire(par, x, y0, z, h, s = 1) {
  const g = G(); g.position.set(x, y0, z); par.add(g);
  P(g, loft([{z: 0, w: 2.6 * s, h: 1.6 * s, n: 3, tt: .2}, {z: h * .3, w: 1.8 * s, h: 1.3 * s, n: 3, tt: .2}, {z: h * .85, w: .7 * s, h: .6 * s, n: 3}, {z: h, w: .08, h: .08}]).rotateX(-Math.PI / 2), M());
  P(g, loft([{z: 0, w: .3, h: 1.9 * s, n: 3}, {z: h * .6, w: .2, h: 1.0 * s, n: 3}, {z: h * .8, w: .05, h: .1}]).rotateX(-Math.PI / 2), AU(), 0, 0, -.2 * s);
  P(g, tor(1.05 * s, .09, 6), GL(), 0, h * .45, 0, Math.PI / 2).scale.set(1, .7, 1);
  P(g, sph(.18, 8, 6), GL(), 0, h + .1, 0);
  return g;
}
// sleek cantilever crane: pylon + curved boom; returns slewing group
function vCrane(par, x, y0, z, h, boom, s = 1) {
  const c = G(); c.position.set(x, y0, z); par.add(c);
  P(c, lathe([[0, 0], [1.0 * s, 0], [.9 * s, .4], [.42 * s, 1], [.32 * s, h], [0, h]], 6), GR());
  strip(c, h * .7, .33 * s, h * .5, 0, 0, GL(), .1).rotation.x = Math.PI / 2;
  const sl = G(); sl.position.y = h; c.add(sl);
  P(sl, lathe([[0, 0], [.7 * s, 0], [.6 * s, .6], [0, .7]], 6), AU());
  P(sl, loft([{z: -boom * .3, w: .6, h: .9, n: 3, tt: .3}, {z: 0, w: .7, h: .8, n: 3, tt: .3}, {z: boom * .6, w: .45, h: .5, y: .5, n: 3}, {z: boom, w: .25, h: .3, y: 1.1, n: 3}]), M(), 0, .6);
  P(sl, plate(1.2, 1.0, .9, 0, .3), GR(), 0, .4, -boom * .28);
  P(sl, sph(.14, 8, 6), GL(), 0, 1.8, boom);
  const hook = G(); hook.position.set(0, 1.5, boom * .95); sl.add(hook);
  P(hook, cyl(.03, .03, 3, 5), D(), 0, -1.5, 0);
  P(hook, lathe([[0, 0], [.4, .1], [.3, .4], [0, .45]], 6), AU(), 0, -3.4, 0);
  P(hook, tor(.3, .05, 12), GL(), 0, -3.3, 0, Math.PI / 2);
  sl.userData.hook = hook;
  return sl;
}
function pod(par, x, y, z, w, d, h, ry = 0) { // small angular annex with a gold visor
  const g = G(); g.position.set(x, y, z); g.rotation.y = ry; par.add(g);
  P(g, ext(hexPts(w, h, 1.2), d, .1), GR());
  P(g, ext(upper(hexPts(w + .2, h + .15, 1.2)).slice(1, 5).concat([[-w * .2, h * .7], [w * .2, h * .7]]), d * .6, .04), VGL(), 0, 0, d * .25);
  strip(g, d - .4, w / 2 + .02, h * .2, 0);
  return g;
}
function glowLane(par, x, y, z, w, len, mats) { // chevrons that chase
  P(par, plate(w, len, .06, 0, .4), D(), x, y, z);
  const n = Math.max(3, Math.floor(len / 1.6)), chev = cached(`chev${w}`, () => ext([[0, .35], [w * .35, -.25], [w * .35, -.6], [0, 0], [-w * .35, -.6], [-w * .35, -.25]], .06, 0).rotateX(-Math.PI / 2));
  for (let i = 0; i < n; i++) { const m = pulse(VC.glow); P(par, chev, m, x, y + .1, z - len / 2 + .8 + i * (len - 1.2) / (n - 1)); mats.push(m); }
}

// ================= ROBOT FACTORY =================
export function botLab(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), lane = [];
  vbase(g, F);
  const w = 8 + (t - 1) * 2.4, h = 6.6 + (t - 1) * 1.8, len = 8.5 + (t - 1) * 2.8, zc = -F * .14;
  const hall = vhall(g, w, h, len, 0, .5, zc, {door: .56, doorH: .68, glow: p});
  const zf = hall.front + 1.2, ad = F / 2 - zf;
  // materializer hover pad in front
  const pr = Math.min(2.6 + t * .3, ad * .5);
  hoverPad(g, 0, .5, zf + ad * .48, pr, p);
  let ring = null;
  if (t === 3) { ring = G(); ring.position.set(0, .5 + 4.6, zf + ad * .48); g.add(ring); P(ring, tor(pr * .8, .16, 6), AU(), 0, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) P(ring, sph(.14, 8, 6), GL(), Math.cos(i * Math.PI / 3) * pr * .8, 0, Math.sin(i * Math.PI / 3) * pr * .8); }
  // spire beside the hall
  const sx0 = t === 3 ? F / 2 - 3 : w / 2 + 1.9;
  spire(g, sx0, .5, t === 3 ? -F / 2 + 3 : zc - len * .15, h + 4 + t * 1.5, .9 + t * .1);
  if (t === 3) spire(g, -(F / 2 - 3), .5, -F / 2 + 3, h + 6, 1.1);
  // annex pod
  pod(g, -(w / 2 + 1.9), .5, t === 1 ? zc + len * .1 : F / 2 - 4, 3.2, 4.2, 3, 0);
  // nano arms (gold-jointed, slender)
  const arms = [];
  for (const sx of [-1, 1]) arms.push(nanoArm(g, sx * (hall.dw / 2 + 1.6), .5, hall.front + .8, sx * -1.1, [GR(), AU()], p, .95 + t * .1));
  if (t === 3) for (const sx of [-1, 1]) arms.push(nanoArm(g, sx * (pr + 2.2), .5, zf + ad * .7, sx * -2.4, [GR(), AU()], p, 1.2));
  if (t >= 2) {
    const w2 = w * .5, h2 = h * .6, l2 = len * .72;
    for (const sx of t === 3 ? [-1, 1] : [-1]) {
      const wing = vhall(g, w2, h2, l2, sx * (w / 2 + w2 / 2 + .3), .5, zc - len * .12, {door: .6, doorH: .65, ry: sx * -.12, fin: false, brow: .9, glow: p});
      void wing;
    }
    for (const sx of [-1, 1]) P(g, ext([[0, 0], [3.4, 0], [.6, 3.2 + t], [-.4, 3.2 + t]], .25, .06).rotateY(Math.PI / 2), M(), sx * w * .3, .5 + h, zc - len * .25, 0, 0, sx * .12);
    for (let i = 0; i < t + 1; i++) strip(g, len * .8, -w * .2 + i * w * .4 / t, .5 + h + .27, zc - .2, 0, p, .12);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .95, zf + ad * .48), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 3.4));
    arms.forEach((a, i) => a.userData.swing(tt * 1.2 + i * 1.3));
    if (ring) { ring.rotation.y = tt * .8; ring.position.y = 5.1 + Math.sin(tt * 1.5) * .3; }
  }};
  return g;
}

// ================= TANK FACTORY =================
export function tankFactory(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), lane = [];
  vbase(g, F);
  const w = [10.5, 12.5, 14.5][t - 1], h = [4.6, 5.6, 6.6][t - 1], len = [9.5, 13, 16][t - 1];
  const mx = [0, 2.4, 0][t - 1], zc = -F / 2 + 1 + len / 2;
  const v = vhall(g, w, h, len, mx, .5, zc, {k: .8, door: .74, doorH: .78, glow: p, brow: 1.8});
  const zf = v.front + 1.6, ad = F / 2 - zf - .2;
  glowLane(g, mx, .5, zf + ad / 2 - .4, v.dw * .7, ad + .8, lane);
  // gold arch gantry over the lane with a sliding emitter
  const span = v.dw + 2.2, ah = h * .85;
  const arch = G(); arch.position.set(mx, .5, zf + ad / 2); g.add(arch);
  for (const sx of [-1, 1]) {
    P(arch, loft([{z: 0, w: 1.0, h: 1.4, n: 3, tt: .3}, {z: ah, w: .5, h: .8, n: 3}]).rotateX(-Math.PI / 2), GR(), sx * span / 2, 0, 0, 0, 0, sx * .08);
    strip(arch, ah * .7, sx * span / 2, ah * .45, .45, 0, p, .1).rotation.x = Math.PI / 2;
  }
  P(arch, loft([{z: -span / 2 - .4, w: .7, h: .9, n: 3, tt: .3}, {z: span / 2 + .4, w: .7, h: .9, n: 3, tt: .3}]).rotateY(Math.PI / 2), AU(), 0, ah + .2, 0);
  const em = G(); em.position.y = ah - .4; arch.add(em);
  P(em, lathe([[0, 0], [.7, .2], [.6, .6], [0, .7]], 6), GR(), 0, -.2, 0);
  P(em, cyl(.06, .3, 1.4, 8), p, 0, -.9, 0);
  // radiator fins along the sides
  for (const sx of t === 1 ? [-1, 1] : t === 2 ? [1] : []) {
    const fg = ext([[-.6, 0], [1.4, 0], [.4, h * .55], [-.6, h * .55]].map(([a, b]) => [a * sx, b]), .18, .04);
    for (let i = 0; i < 3 + t; i++) P(g, fg, i % 2 ? AU() : GR(), mx + sx * (w / 2 - .1), .5, zc - len / 2 + 1.2 + i * (len - 2.4) / (2 + t));
  }
  // vent exhaust cowls
  for (let i = 0; i < t; i++) {
    const x = mx - w * .25 + i * 2.2;
    P(g, loft([{z: 0, w: 1.6, h: 1.0, tt: .4}, {z: 1.8 + i * .4, w: 1.1, h: .7, tt: .4}]).rotateX(-Math.PI / 2), GR(), x, .5 + h * .9, zc - len * .3);
    P(g, tor(.38, .08, 6), GL(), x, .5 + h * .9 + 1.85 + i * .4, zc - len * .3, Math.PI / 2);
  }
  const bays = t === 2 ? [-1] : t === 3 ? [-1, 1] : [];
  for (const sx of bays) {
    const bw = t === 2 ? 6 : 7, bl = len * .85;
    const bx = mx + sx * (w / 2 + bw / 2 + (t === 3 ? .7 : .6));
    const b = vhall(g, bw, h * .72, bl, bx, .5, zc - len * .05, {k: .8, door: .72, doorH: .75, glow: p, fin: false, brow: 1});
    glowLane(g, bx, .5, (b.front + .6 + F / 2) / 2, b.dw * .5, F / 2 - b.front - 1.4, lane);
  }
  let sp = null;
  if (t === 3) sp = spire(g, mx - w * .28, .5 + h * .95, zc + len * .1, 7, .8);
  g.userData = {footprint: [F, F], exit: exitAt(g, mx, .6, zf + .8), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 2.8));
    lane.forEach((m, i) => setPulse(m, ((i - tt * 5) % 5 + 5) % 5 < 1 ? 1 : .2));
    em.position.y = ah - .4; em.position.z = 0; em.position.x = Math.sin(tt * .9) * span * .3;
    void sp;
  }};
  return g;
}

// ================= AIRFIELD =================
export function airfield(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), lane = [], pads = [];
  vbase(g, F);
  // short angled strip with chase chevrons (Vex jets need little runway)
  const rw = 3.4 + t * .7, rl = F * .86, rx = F / 2 - rw / 2 - 1.6;
  P(g, plate(rw + .3, rl + .3, .06, 0, .9), AU(), rx, .5, 0);
  glowLane(g, rx, .52, 0, rw, rl, lane);
  // raised VTOL pads on struts
  const pr = 2.2 + t * .25;
  for (let i = 0; i < t; i++) {
    const z = -F / 2 + pr + 1.5 + i * (pr * 2 + 1.6), x = -F / 2 + pr + 1.2;
    const s = G(); s.position.set(x, .5, z); g.add(s);
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; limb(s, V3(Math.cos(a) * pr * .7, 0, Math.sin(a) * pr * .7), V3(Math.cos(a) * pr * .35, 2.2, Math.sin(a) * pr * .35), .18, GR()); }
    pads.push(hoverPad(s, 0, 2.2, 0, pr, p));
  }
  // angular hangars, doors toward the runway
  const hw = 4.8 + t * .7, hh = 3 + t * .55, hl = 5 + t;
  const hx = t === 1 ? -F / 2 + hl / 2 + 1 : -F / 2 + pr * 2 + 2.4 + hl / 2;
  const nh = t, zlo = -F / 2 + 5, zhi = F / 2 - 1;
  for (let i = 0; i < nh; i++) {
    const z = nh === 1 ? (zlo + zhi) / 2 : zlo + hw / 2 + i * (zhi - zlo - hw) / (nh - 1);
    vhall(g, hw, hh, hl, hx, .5, z, {ry: Math.PI / 2, door: .78, doorH: .78, fin: false, brow: .8, glow: p});
    P(g, plate(rx - rw / 2 - (hx + hl / 2 + .6), 1.8, .06, 0, .3), D(), (rx - rw / 2 + hx + hl / 2 + .6) / 2, .5, z);
  }
  // control spire with a rotating sensor blade
  const tx = rx - rw / 2 - 2.2, tz = -F / 2 + 2.6, th = 6 + t * 2.2;
  spire(g, tx, .5, tz, th, .8 + t * .1);
  const cab = G(); cab.position.set(tx, .5 + th * .62, tz); g.add(cab);
  P(cab, lathe([[0, 0], [1.3, .1], [1.7, .7], [1.2, 1.2], [0, 1.25]], 6), GR());
  P(cab, lathe([[1.65, .55], [1.75, .75], [1.3, 1.1], [1.2, .95]], 6), VGL());
  const blade = G(); blade.position.y = th * .38 + .3; cab.add(blade);
  P(blade, loft([{z: -2.2, w: .2, h: .3, n: 3}, {z: 0, w: .45, h: .5, n: 3}, {z: 2.2, w: .2, h: .3, n: 3}]), AU());
  P(blade, cap(.05, 3.6), GL(), 0, .3, 0, Math.PI / 2);
  if (t >= 2) for (let i = 0; i < t; i++) { // energy cells
    const x = tx - 2.7 - i * 2.1, z = tz - .3;
    P(g, lathe([[0, 0], [.9, 0], [.9, 2.2], [.5, 2.6], [0, 2.6]], 6), GR(), x, .5, z);
    P(g, tor(.92, .08, 6), GL(), x, 1.8, z, Math.PI / 2);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, rx, .6, -rl / 2 + 1.5), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 2.6));
    lane.forEach((m, i) => setPulse(m, ((i - tt * 6) % 6 + 6) % 6 < 1.2 ? 1 : .2));
    blade.rotation.y = tt * 2.2;
  }};
  return g;
}

// ================= HARBOR =================
function vHull(par, x, y, z, l, w, mat) { // angular trimaran hull frame
  const g = G(); g.position.set(x, y, z); par.add(g);
  P(g, loft([{z: -l / 2, w: w * .7, h: 1.6, y: .3, n: 3, tt: .35, tb: .4}, {z: l * .2, w: w * .8, h: 1.7, y: .3, n: 3, tt: .35, tb: .5}, {z: l * .42, w: w * .4, h: 1.7, y: .4, n: 3, tt: .4, tb: .8}, {z: l / 2, w: .08, h: 1.6, y: .5, n: 3, tb: .9}]), mat);
  for (const sx of [-1, 1]) P(g, loft([{z: -l * .4, w: .1, h: .2}, {z: -l * .3, w: .45, h: .7, tb: .5}, {z: l * .1, w: .45, h: .7, tb: .5}, {z: l * .22, w: .08, h: .3}]), mat, sx * w * .75, .2);
  const rib = cached(`vrib${w}`, () => new THREE.TorusGeometry(w * .5, .06, 6, 6, Math.PI));
  for (let i = 0; i < 4; i++) P(g, rib, AU(), 0, .5, -l * .3 + i * l * .2);
  return g;
}
export function harbor(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), lane = [], cranes = [];
  waterBlock(g, F, F, 1.2);
  waves(g, F, F * .55, 6 + t * 3, 11 + t);
  const ld = F * .34, qz = -F / 2 + ld;
  P(g, plate(F, ld, 3.2, 0, 1.2), PAD(), 0, -2.2, -F / 2 + ld / 2);
  P(g, plate(F + .1, .5, .3, 0, .2), AU(), 0, .75, qz - .2);
  for (let i = 0; i < 3 + t; i++) strip(g, 1.2, -F / 2 + 1.5 + i * (F - 3) / (2 + t), 1.06, qz - .2, Math.PI / 2, p, .12);
  // shed
  const sw = 5 + t, sl = Math.min(ld - 1.3, 4 + t);
  vhall(g, sw, 2.8 + t * .5, sl, -F / 2 + sw / 2 + 1, 1.0, -F / 2 + .5 + sl / 2, {door: .6, doorH: .6, fin: false, brow: .6, glow: p});
  // hover slipway: glowing ramp from the quay into the water, hull on top
  const sw2 = 4.2 + t * 1.2, slen = F - ld - 1.2, sx = -F * .1;
  const ramp = G(); ramp.position.set(sx, 1.0, qz); ramp.rotation.x = Math.atan2(1.8, slen); g.add(ramp);
  P(ramp, plate(sw2, slen, .3, 0, .5), D(), 0, -.3, slen / 2);
  for (const s of [-1, 1]) strip(ramp, slen - .4, s * (sw2 / 2 - .15), .05, slen / 2, 0, p, .14);
  vHull(g, sx, .2, qz + slen * .55, slen * .72, sw2 * .55, toon(0x7d7d86));
  for (const s of [-1, 1]) {
    P(g, plate(.7, slen, 1.6, 0, .25), GR(), sx + s * (sw2 / 2 + .5), -.6, qz + slen / 2);
    strip(g, slen - .5, sx + s * (sw2 / 2 + .5), 1.02, qz + slen / 2, 0, AU(), .16);
  }
  // slender pier on legs
  const pw = 2.2 + t * .3, px = F / 2 - pw / 2 - 1.2, pl = F - ld - 1;
  P(g, plate(pw, pl, .35, 0, .5), GR(), px, .7, qz + pl / 2);
  strip(g, pl - .6, px - pw / 2 + .02, .87, qz + pl / 2, 0, p, .1);
  const leg = cached('vleg', () => lathe([[0, -2.2], [.25, -2.2], [.18, .7], [0, .7]], 6));
  for (let i = 0; i < 3 + t; i++) P(g, leg, D(), px, 0, qz + 1 + i * (pl - 1.6) / (2 + t));
  cranes.push(vCrane(g, px, 1.05, qz + pl * .5, 6 + t * 2, 5 + t * 1.5));
  if (t >= 2) cranes.push(vCrane(g, sx - sw2 / 2 - .5, 1.0, qz + slen * .25, 6 + t * 2, 5 + t * 1.4));
  if (t === 3) cranes.push(vCrane(g, sx + sw2 / 2 + .5, 1.0, qz + slen * .75, 9, 6));
  if (t >= 2) spire(g, F / 2 - 2, 1.0, -F / 2 + 2, 5 + t * 2, .8);
  g.userData = {footprint: [F, F], exit: exitAt(g, sx, 0, F / 2 - .8), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 3));
    cranes.forEach((c, i) => { c.rotation.y = Math.sin(tt * .45 + i * 2.1) * 1.2 + (i === 1 ? .8 : -.8); c.userData.hook.position.y = 1.5 + Math.sin(tt + i) * .6; });
  }};
  return g;
}

// ================= SUBMARINE YARD =================
function manta(par, x, z, s = 1) {
  const g = G(); g.position.set(x, -.1, z); par.add(g);
  P(g, loft([{z: -6 * s, w: .8 * s, h: .3 * s}, {z: -4 * s, w: 3.6 * s, h: .9 * s}, {z: 1.5 * s, w: 5 * s, h: 1.2 * s}, {z: 4.5 * s, w: 2.6 * s, h: .9 * s}, {z: 6 * s, w: .4 * s, h: .3 * s}], 18), GR());
  P(g, ext([[0, 0], [2.6 * s, 0], [.6 * s, 1.3 * s], [-.4 * s, 1.3 * s]], .3, .06).rotateY(Math.PI / 2), M(), 0, .4 * s, 1.6 * s);
  P(g, tor(.5 * s, .1, 16), GL(), 0, 0, -6 * s);
  return g;
}
export function subYard(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), buoys = [];
  waterBlock(g, F, F, 1.6);
  waves(g, F, F, 8 + t * 3, 17 + t);
  const np = t, pw = 5.2 + t * .4, wall = 1.3, bw = np * pw + (np + 1) * wall, bd = F * .5 + (t - 1) * .5, bh = 3 + t * .6;
  const bz = -F / 2 + .8 + bd / 2, front = bz + bd / 2;
  // sloped manta-like bunker: profile low at the front, rising to the back
  const prof = [[-bd / 2, -2], [bd / 2, -2], [bd / 2, bh * .75], [bd / 2 - 1.2, bh], [-bd / 2 + 2.2, bh + 1.6], [-bd / 2, bh + 1.2]];
  P(g, ext(prof, bw, .2).rotateY(-Math.PI / 2), GR(), 0, 0, bz);
  P(g, ext([[bd / 2 - 1.2, bh], [bd / 2 + .1, bh * .75], [bd / 2 + .1, bh * .75 + .35], [bd / 2 - 1.1, bh + .4], [-bd / 2 + 2.2, bh + 2.0], [-bd / 2 + 2.2, bh + 1.6]], bw + .3, .06).rotateY(-Math.PI / 2), M(), 0, 0, bz);
  for (const sx of [-1, 1]) P(g, ext([[0, -2], [bd, -2], [bd, bh * .78], [bd - 1.1, bh + .1], [2.2, bh + 1.75], [0, bh + 1.35]].map(([a, b]) => [a - bd / 2, b]), .4, .06).rotateY(-Math.PI / 2), AU(), sx * (bw / 2 + .15), 0, bz);
  for (let i = 0; i < np; i++) {
    const x = -bw / 2 + wall + pw / 2 + i * (pw + wall), ph = bh * .68;
    const op = [[pw / 2, 0], [pw / 2, ph * .6], [pw * .25, ph], [-pw * .25, ph], [-pw / 2, ph * .6], [-pw / 2, 0]];
    const og = [[pw / 2 + .35, 0], [pw / 2 + .35, ph * .62], [pw * .25 + .2, ph + .35], [-pw * .25 - .2, ph + .35], [-pw / 2 - .35, ph * .62], [-pw / 2 - .35, 0]];
    P(g, ext(op, .3, .02), D(), x, -.01, front + .05);
    P(g, ext(band(og, op), .2, 0), p, x, -.01, front + .25);
    if (i % 2 === 0) manta(g, x, front + .6, .55 + t * .06);
    for (const sx of [-1, 1]) {
      const b = pulse(VC.glow);
      P(g, lathe([[0, -.3], [.35, -.3], [.3, .4], [.1, .9], [0, .95]], 6), GR(), x + sx * (pw / 2 + .3), 0, F / 2 - 1.3);
      P(g, sph(.12, 8, 6), b, x + sx * (pw / 2 + .3), 1.0, F / 2 - 1.3); buoys.push(b);
    }
  }
  { const zA = bd / 2 - 1.2, zB = -bd / 2 + 2.2, a = Math.atan2(1.6, zA - zB), L = (zA - zB) * .8;
    for (let i = 0; i < np + 1; i++) strip(g, L, -bw / 2 + wall / 2 + i * (pw + wall), bh + .8 + .12, bz + (zA + zB) / 2, 0, p, .14).rotation.x = a; }
  pod(g, bw / 2 - 2, bh + 1.0, bz - bd * .3, 2.8, 2.6, 2.2);
  for (const sx of [-1, 1]) P(g, ext([[-bd * .35, 0], [bd * .2, 0], [-bd * .2, 2.4 + t * .6], [-bd * .42, 2.4 + t * .6]], .3, .08).rotateY(-Math.PI / 2), M(), sx * bw * .32, bh + .9, bz - .4, 0, 0, sx * -.18);
  let cr = null, sp = null;
  if (t >= 2) cr = vCrane(g, -bw / 2 + 1.8, bh + 1.3, bz - bd * .3, 4 + t * 1.5, 4.5 + t);
  if (t === 3) sp = spire(g, 0, bh + 1.4, bz - bd * .35, 8, .9);
  g.userData = {footprint: [F, F], exit: exitAt(g, -bw / 2 + wall + pw / 2 + Math.floor(np / 2) * (pw + wall), -1.0, front + 1.5), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 2.2));
    buoys.forEach((b, i) => setPulse(b, Math.sin(tt * 3.5 + i * .9) > .5 ? 1 : .2));
    if (cr) { cr.rotation.y = Math.sin(tt * .4) * 1.3 + .5; cr.userData.hook.position.y = 1.5 + Math.sin(tt) * .5; }
    void sp;
  }};
  return g;
}

// ================= NAVAL PLATFORM =================
export function navalPlatform(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), cranes = [], jets = [];
  waterBlock(g, F + 1.5, F + 1.5, 0, true, 2.2);
  waves(g, F * .9, F * .9, 10 + t * 3, 23 + t);
  const dw = 5.4 + t * 2.1, dl = F - 2.6, wt = 1.7 + t * .3, wh = 2.4 + t * .6;
  // two angular hover-hull walls joined by a hexagonal stern block
  const wallG = loft([{z: -dl / 2, w: wt * .7, h: wh + 1.4, y: (wh - 1.4) / 2, n: 3, tt: .35, tb: .3}, {z: -dl / 2 + 1.2, w: wt, h: wh + 1.4, y: (wh - 1.4) / 2, n: 3, tt: .3, tb: .3}, {z: dl / 2 - 2.5, w: wt, h: wh + 1.4, y: (wh - 1.4) / 2, n: 3, tt: .3, tb: .3}, {z: dl / 2, w: wt * .25, h: wh + .6, y: (wh - .6) / 2 + .3, n: 3, tb: .6}], 24);
  for (const sx of [-1, 1]) {
    const x = sx * (dw / 2 + wt / 2);
    P(g, wallG, GR(), x, 0, 0);
    P(g, plate(wt * .7, dl - 3, .2, 0, .3), M(), x, wh - .05, -.6);
    strip(g, dl - 3, x + sx * (wt * .47), wh * .55, -.6, 0, GL(), .14);
    strip(g, dl - 3.4, x - sx * (wt * .35), wh + .17, -.6, 0, AU(), .16);
    for (let i = 0; i < 2 + t; i++) { const m = pulse(VC.glow); P(g, tor(.55, .1, 16), m, x + sx * (wt / 2 + .05), .25, -dl / 2 + 2 + i * (dl - 5) / (1 + t), 0, Math.PI / 2, 0); jets.push(m); }
  }
  const stern = G(); stern.position.set(0, 0, -dl / 2 + 1.6); g.add(stern);
  P(stern, lathe([[0, -1.4], [dw / 2 + .6, -1.4], [dw / 2 + .6, wh - .3], [dw / 2, wh], [0, wh]], 6).rotateY(Math.PI / 6), GR()).scale.set(1, 1, .45);
  P(stern, lathe([[0, 0], [dw * .3, 0], [dw * .26, 1.8], [0, 2.0]], 6).rotateY(Math.PI / 6), M(), 0, wh, -.2).scale.set(1, 1, .6);
  P(stern, lathe([[dw * .27, 1.0], [dw * .28, 1.5], [dw * .2, 1.85], [dw * .19, 1.5]], 6).rotateY(Math.PI / 6), VGL(), 0, wh, -.2).scale.set(1, 1, .6);
  // hull under construction: angular battleship hull
  vHull(g, 0, .3, .8, dl * .72, dw * .62, toon(0x7d7d86));
  P(g, plate(dw * .4, dl * .2, 1.4, 0, .4), toon(0x9a9aa3), 0, 1.4, .3);
  cranes.push(vCrane(g, dw / 2 + wt / 2, wh + .15, -dl * .05, 4 + t * 1.8, dw * .7 + 1.5));
  if (t >= 2) cranes.push(vCrane(g, -(dw / 2 + wt / 2), wh + .15, dl * .25, 4 + t * 1.8, dw * .7 + 1.5));
  let sp = null;
  if (t === 3) {
    cranes.push(vCrane(g, -(dw / 2 + wt / 2), wh + .15, -dl * .3, 6, dw * .6));
    sp = spire(g, dw / 2 + wt / 2, wh + .15, -dl * .36, 7, .7);
    hoverPad(g, dw / 2 + wt / 2, wh + .15, dl * .28, wt * .55 + .6, p);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, dl / 2 + 1), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 2.6));
    jets.forEach((m, i) => setPulse(m, .6 + .4 * Math.sin(tt * 6 + i)));
    cranes.forEach((c, i) => { c.rotation.y = Math.sin(tt * .4 + i * 2.3) * .9 + (i % 2 ? -1.3 : 1.3); c.userData.hook.position.y = 1.5 + Math.sin(tt * .9 + i) * .6; });
    void sp;
  }};
  return g;
}
