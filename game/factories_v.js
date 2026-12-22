// Vex Collective factories: sleek angular-smooth halls, gold trim, orange glow strips, hover pads.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, lathe, cyl, sph} from './lib.js';
import {VC} from './models_v.js';
import {FOOT, plate, ext, band, comb, exitAt, pulse, setPulse, phases, limb, waterBlock, waves, nanoArm, cached, merge, box, beam, row, cap, tor, hullFrame} from './factories_a.js';

const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
const GL = () => glow(VC.glow), PAD = () => toon(0x5a5a64), PADL = () => toon(0x75757f), VGL = () => glass(0xffc27a);
const INNER = () => glow(0x7a3212), INNERF = () => glow(0x44200f), LIN = () => toon(0x4a4a54), PRIM = () => toon(0x8b8b95);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// faceted hall profile (angular, softened by bevels)
export function hexPts(w, h, k = 1) {
  return [[w / 2, 0], [w / 2, h * .38 * k], [w * .4, h * .8], [w * .2, h], [-w * .2, h], [-w * .4, h * .8], [-w / 2, h * .38 * k], [-w / 2, 0]];
}
const upper = pts => pts.slice(1, -1);
// chamfered door opening; e widens it, u raises it
export const doorPts = (dw, dh, e = 0, u = 0) => { const a = dw / 2 + e, b = dw * .3 + e * .64; return [[a, 0], [a, dh * .7 + u * .4], [b, dh + u], [-b, dh + u], [-a, dh * .7 + u * .4], [-a, 0]]; };
export function vbase(g, F, k = .14) {
  const ch = F * k;
  P(g, plate(F + .4, F + .4, .28, 0, ch + .15), AU());
  P(g, plate(F, F, .5, 0, ch), PAD());
  P(g, plate(F * .8, F * .8, .06, 0, F * .112), PADL(), 0, .5, 0, 0, 0, 0, false);
  // diagonal panel seams from the inner field to the corners
  P(g, cached(`vseam${F}`, () => { const it = [], a = F * .4 - F * .056, b = F * .5 - F * .07 - .3; for (const sx of [-1, 1]) for (const sz of [-1, 1]) it.push([beam([sx * a, 0, sz * a], [sx * b, 0, sz * b], .08)]); for (const s of [-1, 1]) { it.push([box(.08, .03, F * .09), 0, 0, s * F * .447]); it.push([box(F * .09, .03, .08), s * F * .447, 0, 0]); } return merge(it); }), D(), 0, .49, 0, 0, 0, 0, false);
}
export function strip(par, len, x, y, z, ry = 0, mat = GL(), wd = .14) {
  const gg = cached(`st${len.toFixed(2)},${wd}`, () => loft([{z: -len / 2, w: wd * .4, h: wd * .4, n: 4}, {z: -len / 2 + .2, w: wd, h: wd, n: 4}, {z: len / 2 - .2, w: wd, h: wd, n: 4}, {z: len / 2, w: wd * .4, h: wd * .4, n: 4}], 8));
  return P(par, gg, mat, x, y, z, 0, ry, 0);
}
// Vex hall: graphite body with a real lit bay behind split sliding doors, crimson shell with a forward brow, gold frame.
// o: k, brow, ry, door/doorH or dw/dh, bay, glow, fin, shell, seams
export function vhall(par, w, h, len, x, y, z, o = {}) {
  const g = G(); g.position.set(x, y, z); g.rotation.y = o.ry ?? 0; par.add(g);
  const k = o.k ?? 1, brow = o.brow ?? 1.4, gm = o.glow ?? GL(), zf = len / 2, lf = o.leaf ?? .37;
  const dw = o.dw ?? w * (o.door ?? .6), dh = o.dh ?? h * (o.doorH ?? .7), bay = o.bay ?? Math.min(len * .62, Math.max(2.6, dw * .55));
  const key = `vh${[w, h, len, k, brow, dw, dh, bay].map(v => v.toFixed(2))}`, geo = (n, f) => cached(key + n, f);
  const dp = (e, u) => doorPts(dw, dh, e, u), hx = (a, b) => upper(hexPts(w + a, h + b, k));
  P(g, geo('body', () => ext(band(hexPts(w, h, k), dp()), len, .1)), GR());
  P(g, geo('shell', () => ext(band(hx(.5, .35), hx(.02, .02)), len + brow, .08)), o.shell ?? M(), 0, 0, brow / 2);
  // graphite seams and a gold lip over the shell
  const ns = o.seams ?? Math.max(2, Math.round(len / 4));
  P(g, geo('seam', () => { const s = ext(band(hx(.62, .43), hx(.44, .31)), .2, .03), it = []; for (let i = 0; i < ns; i++) it.push([s, 0, 0, -zf + .25 + i * (len - .8) / (ns - .15)]); return merge(it); }), GR());
  P(g, geo('lip', () => ext(band(hx(.7, .5), hx(.44, .31)), .35, .04)), AU(), 0, 0, zf + brow - .2);
  for (const sx of [-1, 1]) strip(g, len - .6, sx * (w / 2 + .06), h * .2 * k, 0);
  // door frame, glowing edge
  const fe = Math.min(.7, (w - dw) / 2 - .04);
  P(g, geo('frame', () => ext(band(dp(fe, .5), dp()), .6, .06)), AU(), 0, 0, zf + .2);
  P(g, geo('edge', () => ext(band(dp(.02, .01), dp(-.16, -.14)), .12, 0)), gm, 0, 0, zf + .44);
  // bay: lining, lit back wall with a machine silhouette, floor, light bars
  P(g, geo('lin', () => ext(band(dp(.05, .03), dp(-.15, -.13)), bay, 0)), LIN(), 0, 0, zf - bay / 2, 0, 0, 0, false);
  P(g, geo('back', () => ext(dp(.05, .03), .1, 0)), INNER(), 0, 0, zf - bay);
  P(g, geo('floor', () => box(dw - .3, .05, bay)), INNERF(), 0, .06, zf - bay / 2);
  P(g, geo('mach', () => { const t = Math.max(.16, dw * .03), it = [];
    for (const sx of [-1, 1]) { it.push([beam([sx * dw * .36, 0, .2], [sx * dw * .2, dh * .8, .2], t)]); it.push([beam([sx * dw * .3, dh * .3, .2], [sx * dw * .06, dh * .55, .45], t)]); }
    it.push([box(dw * .42, t, t), 0, dh * .8, .2]); it.push([box(dw * .1, dh * .1, .3), 0, dh * .73, .25]); return merge(it); }), D(), 0, 0, zf - bay);
  P(g, geo('lights', () => { const it = [], n = Math.max(2, Math.round(bay / 1.8));
    for (const sx of [-1, 1]) { it.push([box(.1, .05, bay * .94), sx * dw * .3, .1, -bay / 2]); for (let i = 0; i < n; i++) it.push([box(.12, .16, bay / n * .55), sx * (dw / 2 - .2), dh * .42, -bay * (i + .55) / n]); }
    return merge(it); }), gm, 0, 0, zf);
  // split doors parked at the sides
  P(g, geo('leaf', () => { const a = dw / 2 - .02, c = dw * lf, yb = dh * .7, yc = yb + dh * .3 * (a - c) / (a - dw * .3); return merge([-1, 1].map(s => [ext([[s * a, 0], [s * a, yb], [s * c, yc - .05], [s * c, 0]], .2, .02)])); }), ME(), 0, 0, zf - .3);
  P(g, geo('leafe', () => merge([-1, 1].map(s => [box(.12, dh * (.7 + 1.5 * (.5 - lf)) - .12, .26), s * dw * lf, dh * (.35 + .75 * (.5 - lf)) - .06, 0]))), AU(), 0, 0, zf - .3);
  // rear: gold-framed recessed panel, chevron louvres, glowing exhaust slot
  P(g, geo('rp', () => ext(dp(.05, .03), .2, 0)), LIN(), 0, 0, -zf + .35);
  P(g, geo('rfr', () => ext(band(dp(.3, .25), dp(-.08, -.06)), .3, .05)), AU(), 0, 0, -zf + .02);
  P(g, geo('rl', () => { const it = []; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) it.push([box(dw * .3, dh * .045, .12), s * dw * .14, dh * (.18 + i * .11), 0, 0, 0, s * -.35]); return merge(it); }), D(), 0, 0, -zf + .2);
  P(g, geo('rs', () => box(dw * .5, dh * .06, .12)), gm, 0, dh * .78, -zf + .2);
  // roof: fin, glow slits in the shoulders, vent blisters
  if (o.fin !== false) P(g, geo('fin', () => ext([[0, 0], [len * .5, 0], [len * .05, h * .35], [-len * .1, h * .35]], .3, .08).rotateY(Math.PI / 2)), AU(), 0, h + .2, len * .15);
  const sa = Math.atan2(h * .2, w * .2);
  P(g, geo('slit', () => merge([-1, 1].flatMap(s => [-1, 1].map(q => [box(Math.max(.2, w * .025), .12, len * .3), s * (w * .3 + .1), h * .9 + .4, q * len * .22, 0, 0, -s * sa])))), gm);
  P(g, geo('blis', () => { const b = loft([{z: -.9, w: .3, h: .1, tt: .4}, {z: -.5, w: .9, h: .6, tt: .4, n: 3}, {z: .7, w: 1.1, h: .8, tt: .4, n: 3}, {z: .75, w: .9, h: .6, tt: .4, n: 3}], 12); return merge([-1, 1].map(s => [b, s * w * .13, h + .3, -len * .32])); }), GR());
  return {g, front: z + zf + .5, dw, dh};
}
export function hoverPad(par, x, y, z, r, pm, prongs = 3) {
  const g = G(); g.position.set(x, y, z); par.add(g);
  P(g, lathe([[0, 0], [r, 0], [r * .96, .3], [r * .85, .38], [0, .38]], 6), GR());
  P(g, lathe([[0, .3], [r * .8, .3], [r * .8, .44], [0, .44]], 32), D());
  P(g, cached(`hpr${r.toFixed(2)}`, () => merge([[new THREE.TorusGeometry(r * .66, .1, 6, 32), 0, .46, 0, Math.PI / 2], [new THREE.TorusGeometry(r * .36, .07, 6, 24), 0, .46, 0, Math.PI / 2]])), pm);
  const pr = cached('prong', () => loft([{z: 0, w: .7, h: .5, tt: .5}, {z: 1.8, w: .45, h: .3, tt: .5}, {z: 2.4, w: .1, h: .1}], 14).rotateX(-Math.PI / 2)), pt = [], gl = [];
  for (let i = 0; i < prongs; i++) { const a = i / prongs * Math.PI * 2 + Math.PI / 6, px = Math.cos(a) * r * .9, pz = Math.sin(a) * r * .9; pt.push([pr, px, .3, pz, 0, -a + Math.PI / 2, 0]); gl.push([sph(.15, 8, 6), px, 2.65, pz]); }
  if (prongs) { P(g, merge(pt), AU()); P(g, merge(gl), pm); }
  return g;
}
export function spire(par, x, y0, z, h, s = 1) {
  const g = G(); g.position.set(x, y0, z); par.add(g);
  P(g, plate(3.2 * s, 2.2 * s, .35, 0, .5 * s), GR());
  P(g, loft([{z: 0, w: 2.6 * s, h: 1.6 * s, n: 3, tt: .2}, {z: h * .3, w: 1.8 * s, h: 1.3 * s, n: 3, tt: .2}, {z: h * .85, w: .7 * s, h: .6 * s, n: 3}, {z: h, w: .1, h: .1}], 24).rotateX(-Math.PI / 2), M());
  P(g, loft([{z: 0, w: .3, h: 1.9 * s, n: 3}, {z: h * .6, w: .2, h: 1.0 * s, n: 3}, {z: h * .8, w: .05, h: .1}], 14).rotateX(-Math.PI / 2), AU(), 0, 0, -.2 * s);
  P(g, tor(1, .1, 6), GL(), 0, h * .45, 0, Math.PI / 2).scale.set(.86 * s, .66 * s, 1);
  P(g, sph(.18, 8, 6), GL(), 0, h + .05, 0);
  return g;
}
// sleek cantilever crane: pylon + curved boom; returns slewing group (boom points to +z at rotation 0)
export function vCrane(par, x, y0, z, h, boom, s = 1) {
  const c = G(); c.position.set(x, y0, z); par.add(c);
  P(c, lathe([[0, 0], [1.0 * s, 0], [.9 * s, .4], [.46 * s, 1], [.34 * s, h], [0, h]], 6), GR());
  P(c, cached(`vcs${h},${s}`, () => merge([0, 1, 2].map(i => { const a = i * Math.PI * 2 / 3 + Math.PI / 6; return [box(.1, h * .66, .1), Math.cos(a) * .37 * s, h * .52, Math.sin(a) * .37 * s, 0, -a]; }))), GL());
  P(c, tor(.55 * s, .1, 6), AU(), 0, 1.05, 0, Math.PI / 2);
  const sl = G(); sl.position.y = h; c.add(sl);
  P(sl, lathe([[0, 0], [.7 * s, 0], [.6 * s, .6], [0, .7]], 6), AU());
  P(sl, loft([{z: -boom * .3, w: .6 * s, h: .9 * s, n: 3, tt: .3}, {z: 0, w: .75 * s, h: .9 * s, n: 3, tt: .3}, {z: boom * .6, w: .5 * s, h: .55 * s, y: .5, n: 3}, {z: boom, w: .3 * s, h: .35 * s, y: 1.1, n: 3}], 18), M(), 0, .7);
  P(sl, cached(`vcb${boom.toFixed(2)},${s}`, () => merge([[beam([0, .7 + .5 * s, 0], [0, 1.6 + 1.3 * s, boom * .18], .16 * s)], [beam([0, 1.6 + 1.3 * s, boom * .18], [0, 1.8, boom * .85], .08)], [beam([0, 1.6 + 1.3 * s, boom * .18], [0, 1.0, -boom * .28], .08)]])), AU());
  P(sl, plate(1.2 * s, 1.0 * s, .9 * s, 0, .3), GR(), 0, .4, -boom * .28);
  P(sl, sph(.16, 8, 6), GL(), 0, 1.85, boom);
  const hook = G(); hook.position.set(0, 1.6, boom * .93); sl.add(hook);
  P(hook, cyl(.04, .04, 3.2, 5), D(), 0, -1.6, 0, 0, 0, 0, false);
  P(hook, lathe([[0, 0], [.4, .1], [.3, .4], [0, .45]], 6), AU(), 0, -3.4, 0);
  P(hook, tor(.3, .05, 12), GL(), 0, -3.35, 0, Math.PI / 2);
  sl.userData.hook = hook;
  return sl;
}
export function pod(par, x, y, z, w, d, h, ry = 0) { // small angular annex with a gold visor and a door
  const g = G(); g.position.set(x, y, z); g.rotation.y = ry; par.add(g);
  const pr = hexPts(w, h, 1.2);
  P(g, cached(`pod${w},${d},${h}`, () => ext(pr, d, .1)), GR());
  P(g, cached(`podr${w},${d},${h}`, () => ext(band(hexPts(w + .24, h + .16, 1.2).slice(2, 6), hexPts(w - .1, h - .06, 1.2).slice(2, 6)), d * .62, .04)), M(), 0, 0, -d * .12);
  P(g, cached(`podv${w},${d},${h}`, () => ext([[w * .4, h * .46], [w * .37, h * .76], [w * .19, h * .92], [-w * .19, h * .92], [-w * .37, h * .76], [-w * .4, h * .46]], .14, .03)), VGL(), 0, 0, d / 2 + .04);
  P(g, plate(w * .3, .14, h * .4, .03), AU(), 0, 0, d / 2 + .05); P(g, plate(w * .2, .1, h * .34, .02), D(), 0, 0, d / 2 + .13);
  for (const s of [-1, 1]) strip(g, d - .4, s * (w / 2 + .03), h * .2, 0);
  return g;
}
// chevrons that chase toward +z; lane = phases() array shared by the whole model
export function glowLane(par, x, y, z, w, len, lane) {
  P(par, plate(w, len, .14, 0, Math.min(.4, w * .2)), D(), x, y, z);
  const n = Math.max(3, Math.floor(len / 1.6)), k = lane.length;
  lane.forEach((m, j) => {
    if (j >= n) return;
    P(par, cached(`chv${w.toFixed(2)},${len.toFixed(2)},${j},${k}`, () => { const c = ext([[0, .35], [w * .35, -.25], [w * .35, -.6], [0, 0], [-w * .35, -.6], [-w * .35, -.25]], .05, 0).rotateX(Math.PI / 2), it = []; for (let i = j; i < n; i += k) it.push([c, 0, 0, -len / 2 + .9 + i * (len - 1.5) / (n - 1)]); return merge(it); }), m, x, y + .155, z);
  });
}

// ================= ROBOT FACTORY =================
export function botLab(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow);
  vbase(g, F);
  const w = 8 + (t - 1) * 2.4, h = 6.6 + (t - 1) * 1.8, len = 8.5 + (t - 1) * 2.8, zc = -F * .14;
  const hall = vhall(g, w, h, len, 0, .5, zc, {door: .56, doorH: .68, glow: p});
  const zf = hall.front + 1.2, ad = F / 2 - zf;
  // materializer hover pad in front
  const pr = Math.min(2.6 + t * .3, ad * .5), pz = zf + ad * .48;
  hoverPad(g, 0, .5, pz, pr, p);
  let ring = null;
  if (t === 3) { ring = G(); ring.position.set(0, 5.1, pz); g.add(ring); P(ring, tor(pr * .8, .16, 6), AU(), 0, 0, 0, Math.PI / 2); P(ring, cached('rdots', () => merge(Array.from({length: 6}, (_, i) => [sph(.16, 8, 6), Math.cos(i * Math.PI / 3) * pr * .8, 0, Math.sin(i * Math.PI / 3) * pr * .8]))), GL()); }
  // spire beside the hall
  spire(g, t === 3 ? F / 2 - 4.6 : w / 2 + 1.95, .5, t === 3 ? -F / 2 + 3.6 : zc - len * .15, h + 4 + t * 1.5, .9 + t * .1);
  if (t === 3) spire(g, -(F / 2 - 4.6), .5, -F / 2 + 3.6, h + 6, 1.1);
  // annex pod
  pod(g, t === 1 ? -(w / 2 + 1.85) : -F / 2 + 3.4, .5, t === 1 ? zc + len * .1 : F / 2 - 5.2, 3.0, 4.2, 3, 0);
  // nano arms (gold-jointed, slender)
  const arms = [];
  for (const sx of [-1, 1]) arms.push(nanoArm(g, sx * (hall.dw / 2 + 1.7), .5, hall.front + 1.5, sx * -1.1, [GR(), AU()], p, .95 + t * .1));
  if (t === 3) for (const sx of [-1, 1]) arms.push(nanoArm(g, sx * (pr + 2.2), .5, zf + ad * .7, sx * -2.4, [GR(), AU()], p, 1.2));
  if (t >= 2) {
    const w2 = w * .5, h2 = h * .6, l2 = len * .72;
    for (const sx of t === 3 ? [-1, 1] : [-1]) vhall(g, w2, h2, l2, sx * (w / 2 + w2 / 2 + .75), .5, zc - len * .1, {door: .6, doorH: .65, fin: false, brow: .9, glow: p});
    // swept roof fins rooted in the shell
    const fg = ext([[0, -.6], [3.4, -.6], [.6, 3.2 + t], [-.4, 3.2 + t]], .28, .06).rotateY(Math.PI / 2);
    for (const sx of [-1, 1]) P(g, fg, M(), sx * w * .27, .5 + h * .93, zc - len * .08, 0, 0, sx * -.12);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .95, pz), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 3.4));
    arms.forEach((a, i) => a.userData.swing(tt * 1.2 + i * 1.3));
    if (ring) { ring.rotation.y = tt * .8; ring.position.y = 5.1 + Math.sin(tt * 1.5) * .3; }
  }};
  return g;
}

// ================= TANK FACTORY =================
// gold arch over a launch lane with a sliding emitter: returns the emitter group
export function laneArch(g, x, z, span, ah, p, s = 1) {
  const a = G(); a.position.set(x, .5, z); g.add(a);
  const leg = cached(`vleg${ah.toFixed(2)},${s}`, () => loft([{z: 0, w: 1.0 * s, h: 1.5 * s, n: 3, tt: .3}, {z: ah, w: .55 * s, h: .85 * s, n: 3}], 18).rotateX(-Math.PI / 2));
  for (const sx of [-1, 1]) { P(a, leg, GR(), sx * span / 2, 0, 0); P(a, box(.12, ah * .62, .1), p, sx * span / 2, ah * .42, .62 * s); P(a, plate(1.4 * s, 2 * s, .3, 0, .35), AU(), sx * span / 2, 0, 0); }
  P(a, loft([{z: -span / 2 - .8 * s, w: .5 * s, h: .5 * s, n: 3, tt: .3, y: -.15}, {z: -span / 2 * .6, w: .8 * s, h: .9 * s, n: 3, tt: .3, y: .1}, {z: span / 2 * .6, w: .8 * s, h: .9 * s, n: 3, tt: .3, y: .1}, {z: span / 2 + .8 * s, w: .5 * s, h: .5 * s, n: 3, tt: .3, y: -.15}], 18).rotateY(Math.PI / 2), AU(), 0, ah + .15 * s, 0);
  const em = G(); em.position.y = ah - .35 * s; a.add(em);
  P(em, lathe([[0, -.1], [.7 * s, .1], [.6 * s, .5], [0, .6]], 6), GR(), 0, -.25 * s, 0);
  P(em, cyl(.07 * s, .32 * s, 1.2 * s, 8), p, 0, -.95 * s, 0);
  return em;
}
export function cowl(g, x, y, z, h) { // angled exhaust cowl standing on a roof
  P(g, loft([{z: 0, w: 1.6, h: 1.1, tt: .4, n: 3}, {z: h, w: 1.1, h: .8, tt: .4, n: 3}], 16).rotateX(-Math.PI / 2), GR(), x, y, z);
  P(g, tor(.42, .09, 6), GL(), x, y + h + .04, z, Math.PI / 2);
}
export function tankFactory(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 5);
  vbase(g, F, .07);
  const w = [10.5, 12, 14][t - 1], h = [4.6, 5.6, 6.6][t - 1], len = [9.5, 13, 16][t - 1];
  const mx = [0, 2.6, 0][t - 1], zc = -F / 2 + 1 + len / 2;
  const v = vhall(g, w, h, len, mx, .5, zc, {k: .8, door: .74, doorH: .78, glow: p, brow: 1.8});
  const zf = v.front + 1.6, ad = F / 2 - zf - .2;
  glowLane(g, mx, .5, zf + ad / 2 - .4, v.dw * .7, ad + .8, lane);
  const span = v.dw + 1.6, em = laneArch(g, mx, zf + ad * .55, span, h * .85, p, 1 + (t - 1) * .15);
  // radiator fins along the free sides
  for (const sx of t === 1 ? [-1, 1] : t === 2 ? [1] : []) {
    const fg = ext([[-.6, 0], [1.3, 0], [.35, h * .5], [-.6, h * .5]].map(([a, b]) => [a * sx, b]), .2, .04), it = [[], []];
    for (let i = 0; i < 3 + t; i++) it[i % 2].push([fg, 0, 0, -len / 2 + 1.2 + i * (len - 2.4) / (2 + t)]);
    P(g, merge(it[0]), GR(), mx + sx * (w / 2 + .1), .5, zc); P(g, merge(it[1]), AU(), mx + sx * (w / 2 + .1), .5, zc);
  }
  for (let i = 0; i < t; i++) cowl(g, mx + w * .33 - i * 1.9, .5 + h * (i ? .96 : .82), zc - len * .16 - (i ? 0 : 0), 2 + i * .4);
  for (const sx of t === 2 ? [-1] : t === 3 ? [-1, 1] : []) {
    const bw = t === 2 ? 5.8 : 6.7, bl = len * .85, bx = mx + sx * (w / 2 + bw / 2 + .8);
    const b = vhall(g, bw, h * .72, bl, bx, .5, zc - len * .05, {k: .8, door: .72, doorH: .75, glow: p, fin: false, brow: 1});
    glowLane(g, bx, .5, (b.front + .7 + F / 2) / 2, b.dw * .55, F / 2 - b.front - 1.9, lane);
  }
  if (t === 3) spire(g, mx - w * .3, .5 + h * .84, zc + len * .1, 7, .7);
  g.userData = {footprint: [F, F], exit: exitAt(g, mx, .65, zf + .8), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 2.8)); lane.run(tt, 5);
    em.position.x = Math.sin(tt * .9) * span * .3;
  }};
  return g;
}

// ================= AIRFIELD =================
export function cell(g, x, z, y = .5) { // energy cell
  P(g, lathe([[0, 0], [.95, 0], [.95, 2.2], [.5, 2.7], [0, 2.7]], 6), GR(), x, y, z);
  P(g, tor(1.0, .1, 6), GL(), x, y + 1.3, z, Math.PI / 2); P(g, tor(.62, .07, 6), AU(), x, y + 2.55, z, Math.PI / 2);
}
export function sensorCab(g, x, y, z, s = 1) { // glazed cab around a spire, with a rotating blade on top; returns the blade
  const cab = G(); cab.position.set(x, y, z); g.add(cab);
  P(cab, lathe([[0, 0], [1.3 * s, .1], [1.75 * s, .6 * s], [1.7 * s, .75 * s], [0, .75 * s]], 6), GR());
  P(cab, lathe([[0, .7 * s], [1.66 * s, .7 * s], [1.3 * s, 1.35 * s], [0, 1.35 * s]], 6), VGL());
  P(cab, lathe([[0, 1.3 * s], [1.5 * s, 1.3 * s], [1.1 * s, 1.65 * s], [0, 1.7 * s]], 6), M());
  return cab;
}
export function airfield(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 6);
  vbase(g, F, .1);
  // short strip with chase chevrons (Vex jets need little runway)
  const rw = 3.4 + t * .7, rl = F * .86, rx = F / 2 - rw / 2 - 1.3;
  P(g, plate(rw + .4, rl + .4, .1, 0, .5), AU(), rx, .5, 0);
  glowLane(g, rx, .54, 0, rw, rl, lane);
  // raised VTOL pads on struts
  const pr = 2.2 + t * .25, y0 = t === 1 ? .5 : .5, px = -F / 2 + pr + 1.2;
  for (let i = 0; i < t; i++) {
    const z = -F / 2 + pr + (t === 1 ? 1.4 : 2.6) + i * (pr * 2 + (t === 3 ? 4.0 : 3.4)), s = G(); s.position.set(px, y0, z); g.add(s);
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; limb(s, V3(Math.cos(a) * pr * .75, 0, Math.sin(a) * pr * .75), V3(Math.cos(a) * pr * .4, 2.25, Math.sin(a) * pr * .4), .18, GR()); P(s, plate(.7, .7, .15, 0, .15), AU(), Math.cos(a) * pr * .75, 0, Math.sin(a) * pr * .75); }
    P(s, cyl(.5, .7, 2.2, 6), D(), 0, 1.1, 0);
    hoverPad(s, 0, 2.2, 0, pr, p);
  }
  // angular hangars, doors toward the runway
  const hw = 4.8 + t * .7, hh = 3 + t * .55, hl = 5 + t;
  const hx = t === 1 ? -F / 2 + hl / 2 + 1 : -F / 2 + pr * 2 + 2.2 + hl / 2;
  const zlo = -F / 2 + 5.2, zhi = F / 2 - 1.2, x0 = hx + hl / 2 + .9, x1 = rx - rw / 2 - .3;
  for (let i = 0; i < t; i++) {
    const z = t === 1 ? (zlo + zhi) / 2 : zlo + hw / 2 + i * (zhi - zlo - hw) / (t - 1);
    vhall(g, hw, hh, hl, hx, .5, z, {ry: Math.PI / 2, door: .78, doorH: .78, fin: false, brow: .8, glow: p});
    P(g, plate(x1 - x0, 1.8, .13, 0, .15), D(), (x1 + x0) / 2, .5, z);
    P(g, box(x1 - x0 - .4, .05, .12), GL(), (x1 + x0) / 2, .64, z);
  }
  // control spire with a rotating sensor blade
  const tx = rx - rw / 2 - (t === 1 ? 1.9 : 2.3), tz = -F / 2 + 2.6, th = 6 + t * 2.2;
  spire(g, tx, .5, tz, th, .8 + t * .1);
  sensorCab(g, tx, .5 + th * .6, tz, .9 + t * .05);
  const blade = G(); blade.position.set(tx, .5 + th + .05, tz); g.add(blade);
  P(blade, cyl(.16, .3, .5, 8), GR(), 0, -.05, 0);
  P(blade, loft([{z: -2.2, w: .2, h: .3, n: 3}, {z: 0, w: .45, h: .5, n: 3}, {z: 2.2, w: .2, h: .3, n: 3}], 14), AU(), 0, .35);
  P(blade, box(.12, .1, 3.8), GL(), 0, .62, 0);
  if (t >= 2) for (let i = 0; i < t; i++) cell(g, tx - 2.9 - i * 2.2, tz - .1);
  g.userData = {footprint: [F, F], exit: exitAt(g, rx, .65, -rl / 2 + 1.5), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 2.6)); lane.run(tt, 6);
    blade.rotation.y = tt * 2.2;
  }};
  return g;
}

// ================= HARBOR =================
// angular trimaran being built: hull frame plus slender outriggers joined by cross beams
export function vHull(par, x, y, z, l, w, hd, t = .14) {
  const g = hullFrame(par, x, y, z, l, w * .62, hd, PRIM(), AU(), {n: 6, seg: 6, t, deck: toon(0x5f5f69), ch: .4});
  const o = loft([{z: -l * .42, w: .15, h: .3}, {z: -l * .34, w: w * .11, h: hd * .5, tb: .5}, {z: l * .08, w: w * .11, h: hd * .5, tb: .5}, {z: l * .22, w: .1, h: hd * .3}], 14);
  for (const s of [-1, 1]) P(g, o, PRIM(), s * w * .44, -hd * .5);
  P(g, merge([-.32, -.12, .02].map(k => [plate(w * .92, l * .05, .16, 0, .05), 0, -hd * .28, l * k])), GR());
  return g;
}
export function harbor(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), cranes = [];
  const ld = F * .34, qz = -F / 2 + ld, sw2 = 4.2 + t * 1.2, slen = F - ld - 1.2, sx = -F * .1;
  const pw = 2.2 + t * .3, px = F / 2 - pw / 2 - 1.2, pl = F - ld - 1;
  const st = waterBlock(g, F, F, 1.2);
  waves(st, F - 2, F - 2, 7 + t * 4, 11 + t, (x, z) => z > qz + 1 && Math.abs(x - px) > pw / 2 + .6 && Math.abs(x - sx) > sw2 / 2 + 1.6);
  P(g, plate(F + .3, ld + .15, 2.9, 0, 1.2), PAD(), 0, -2.3, -F / 2 + ld / 2 - .08);
  P(g, plate(F + .5, ld + .3, .42, 0, 1.25), GR(), 0, .58, -F / 2 + ld / 2 - .1);
  P(g, plate(F - 1.6, ld - 1.6, .06, 0, .8), PADL(), 0, 1.0, -F / 2 + ld / 2 - .2, 0, 0, 0, false);
  P(g, plate(F + .55, .5, .3, 0, .2), AU(), 0, .78, qz - .25);
  P(g, row(box(1.2, .06, .14), 3 + t, -F / 2 + 1.5, F / 2 - 1.5, 'x'), p, 0, 1.1, qz - .25);
  // shed and energy cells
  const sw = 5 + t, sl = Math.min(ld - 1.9, 4 + t);
  vhall(g, sw, 2.8 + t * .5, sl, -F / 2 + sw / 2 + .9, 1.0, -F / 2 + .5 + sl / 2, {door: .6, doorH: .62, fin: false, brow: .6, glow: p});
  for (let i = 0; i < t + 1; i++) cell(g, -F / 2 + sw + 2.8 + i * 2.3, -F / 2 + 1.8, 1.0);
  // hover slipway: glowing ramp from the quay into the water, hull on top
  const ramp = G(); ramp.position.set(sx, .95, qz); ramp.rotation.x = Math.atan2(1.6, slen); g.add(ramp);
  P(ramp, plate(sw2 + .2, slen, .3, 0, .3), D(), 0, -.3, slen / 2 + .1);
  P(ramp, cached(`rs${t}`, () => row(box(sw2 * .8, .05, .12), 4 + t * 2, 1, slen - 1)), GL(), 0, .01, 0);
  for (const s of [-1, 1]) {
    P(g, plate(.8, slen, 1.9, 0, .25), GR(), sx + s * (sw2 / 2 + .4), -.85, qz + slen / 2 + .1);
    strip(g, slen - .5, sx + s * (sw2 / 2 + .4), 1.07, qz + slen / 2 + .1, 0, AU(), .18);
    P(g, cached(`rg${t}`, () => row(box(.06, .3, .8), 3 + t, 1.4, slen - 1.4)), p, sx + s * (sw2 / 2 + .82), .4, qz);
  }
  const hl = slen * .78;
  vHull(g, sx, 1.45 + t * .1, qz + slen * .5, hl, sw2 * .82, 1.3 + t * .15, .12 + t * .012);
  P(g, plate(sw2 * .2, hl * .16, .9, 0, .25), PRIM(), sx, 1.5 + t * .1, qz + slen * .5 - hl * .24);
  // slender pier on legs
  P(g, plate(pw, pl, .35, 0, .5), GR(), px, .7, qz + pl / 2 + .1);
  strip(g, pl - 1.2, px - pw / 2 + .03, .87, qz + pl / 2, 0, p, .12);
  P(g, cached(`vl${t}`, () => row(lathe([[0, -2.2], [.3, -2.2], [.2, .75], [0, .75]], 6), 3 + t, 1, pl - .8)), D(), px, 0, qz);
  // cranes swing over the slip, never outward
  cranes.push(vCrane(g, px, 1.05, qz + pl * .5, 6 + t * 2, 5 + t * 1.5));
  if (t >= 2) cranes.push(vCrane(g, sx - sw2 / 2 - .4, 1.0, qz + 1.3, 8 + t * 2, 5 + t * 1.3));
  if (t === 3) cranes.push(vCrane(g, sx + sw2 / 2 + .4, 1.0, qz + slen * .8, 9, 6));
  if (t >= 2) spire(g, F / 2 - 2.6, 1.0, -F / 2 + 2.2, 5 + t * 2, .8);
  g.userData = {footprint: [F, F], exit: exitAt(g, sx, 0, F / 2 - .8), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 3));
    cranes.forEach((c, i) => { c.rotation.y = [-1.75, 1.4, -1.9][i] + Math.sin(tt * .45 + i * 2.1) * .55; c.userData.hook.position.y = 1.6 + Math.sin(tt + i) * .4 - .3; });
  }};
  return g;
}

// ================= SUBMARINE YARD =================
export function manta(par, x, z, s = 1, y = -.05) {
  const g = G(); g.position.set(x, y, z); par.add(g);
  P(g, loft([{z: -6 * s, w: .8 * s, h: .3 * s}, {z: -4 * s, w: 3.2 * s, h: 1 * s}, {z: 1.5 * s, w: 4.6 * s, h: 1.4 * s}, {z: 4.5 * s, w: 2.4 * s, h: 1 * s}, {z: 6 * s, w: .4 * s, h: .3 * s}], 20), GR());
  P(g, ext([[0, 0], [2.6 * s, 0], [.6 * s, 1.5 * s], [-.4 * s, 1.5 * s]], .5 * s, .06).rotateY(-Math.PI / 2), M(), 0, .5 * s, -.8 * s);
  P(g, merge([-1, 1].map(k => [box(.12, .08, 3.4 * s), k * 1.35 * s, .55 * s, .6 * s, 0, 0, -k * .3])), GL());
  P(g, sph(.2 * s, 8, 6), GL(), 0, .35 * s, 4.9 * s);
  return g;
}
// sloped manta-like bunker with np hexagonal pens. dims: pw pen width, wall, bd depth, bh front height. holes = [{x, w, h}]
export function vBunker(g, bw, bd, bh, bz, holes, p, key) {
  const rise = 1.6, front = bz + bd / 2, zA = bd / 2 - 1.2, zB = -bd / 2 + 2.2;
  // lower body: comb with the pens cut out, full depth; upper wedge on top
  const y1 = bh * .8, out = [[bw / 2, -2], [bw / 2, y1], [-bw / 2, y1], [-bw / 2, -2]];
  const op = (h, e = 0, u = 0) => [[h.w / 2 + e, 0], [h.w / 2 + e, h.h * .6 + u * .3], [h.w * .25 + e * .6, h.h + u], [-h.w * .25 - e * .6, h.h + u], [-h.w / 2 - e, h.h * .6 + u * .3], [-h.w / 2 - e, 0]];
  P(g, cached(`vb${key}`, () => ext(comb(out, holes.map(h => ({x: h.x, pts: op(h)})), -2), bd, .1)), GR(), 0, 0, bz);
  P(g, cached(`vw${key}`, () => ext([[bd / 2, y1 - .1], [bd / 2, bh * .84], [zA, bh], [zB, bh + rise], [-bd / 2, bh + rise - .4], [-bd / 2, y1 - .1]], bw, .1).rotateY(-Math.PI / 2)), GR(), 0, 0, bz);
  P(g, cached(`vr${key}`, () => ext([[bd / 2 + .25, bh * .8], [bd / 2 + .25, bh * .8 + .4], [zA + .1, bh + .4], [zB, bh + rise + .4], [zB, bh + rise - .1], [zA, bh - .1], [bd / 2 - .1, bh * .8]], bw + .3, .06).rotateY(-Math.PI / 2)), M(), 0, 0, bz);
  const side = cached(`vs${key}`, () => ext([[-bd / 2 - .1, -2], [bd / 2 + .15, -2], [bd / 2 + .15, bh * .82], [zA + .1, bh + .12], [zB, bh + rise + .12], [-bd / 2 - .1, bh + rise - .3]], .4, .06).rotateY(-Math.PI / 2));
  for (const s of [-1, 1]) {
    P(g, side, M(), s * (bw / 2 + .12), 0, bz);
    P(g, cached(`vt${key}`, () => merge([[beam([0, bh * .82, bd / 2 + .15], [0, bh + .12, zA + .1], .3)], [beam([0, bh + .12, zA + .1], [0, bh + rise + .12, zB], .3)], [beam([0, bh + rise + .12, zB], [0, bh + rise - .3, -bd / 2 - .1], .3)]])), AU(), s * (bw / 2 + .22), .05, bz);
    P(g, cached(`vsl${key}`, () => row(box(.1, .22, bd * .16), 4, -bd * .34, bd * .34)), p, s * (bw / 2 + .36), bh * .45, bz);
  }
  // roof glow lines between the pens and graphite vent blocks behind the crest
  const a = Math.atan2(rise, zA - zB), L = (zA - zB) * .82, xs = holes.map(h => h.x - h.w / 2 - .65).concat([holes[holes.length - 1].x + holes[holes.length - 1].w / 2 + .65]);
  P(g, cached(`vrl${key}`, () => merge(xs.map(x => [box(.16, .1, L), x, 0, 0]))), p, 0, bh + rise / 2 + .42, bz + (zA + zB) / 2, a);
  P(g, cached(`vrb${key}`, () => row(box(.14, .16, 1.3), Math.round(bw / 1.6), -bw / 2 + 1, bw / 2 - 1, 'x')), ME(), 0, bh + rise - .2, bz - bd / 2 + 1.1, -.18);
  P(g, cached(`vrw${key}`, () => row(box(bw * .09, .2, .1), 6, -bw * .38, bw * .38, 'x')), p, 0, y1 + (bh + rise - .4 - y1) * .45, bz - bd / 2 - .13);
  // pens: frame, lining, lit back wall, lights, walkways, rear blast doors
  const bay = bd * .7;
  holes.forEach((h, i) => {
    const kk = `${key},${h.w.toFixed(2)},${h.h.toFixed(2)}`;
    P(g, cached(`vpf${kk}`, () => ext(band(op(h, .55, .45), op(h, -.02, -.01)), .5, .06)), AU(), h.x, 0, front + .15);
    P(g, cached(`vpg${kk}`, () => ext(band(op(h, .0, .0), op(h, -.18, -.16)), .14, 0)), p, h.x, 0, front + .34);
    P(g, cached(`vpl${kk}`, () => ext(band(op(h, .05, .03), op(h, -.15, -.13)), bay, 0)), LIN(), h.x, 0, front - bay / 2 - .1, 0, 0, 0, false);
    P(g, cached(`vpb${kk}`, () => ext(op(h, .05, .03), .1, 0)), INNER(), h.x, 0, front - bay);
    P(g, cached(`vpi${kk}`, () => { const it = []; for (const s of [-1, 1]) for (let q = 0; q < 4; q++) it.push([box(.12, .18, bay * .13), s * (h.w / 2 - .22), h.h * .42, -bay * (q + .6) / 4.2]); it.push([box(h.w * .4, .16, .12), 0, h.h * .75, -bay + .15]); return merge(it); }), p, h.x, 0, front);
    for (const s of [-1, 1]) P(g, plate(.6, bay - .5, .3, 0, .1), PAD(), h.x + s * (h.w / 2 - (h.w > 10 ? .3 : .45)), .15, front - bay / 2 - .3);
    P(g, cached(`vpr${kk}`, () => merge([[ext(op(h, .05, .03), .3, 0)], ...[.25, .5, .75].map(k => [box(h.w * .7, .16, .3), 0, h.h * k, -.15])])), LIN(), h.x, 0, bz - bd / 2 + .12);
  });
  return {front, rise};
}
export function hexBuoy(g, x, z, m) { P(g, lathe([[0, -.3], [.4, -.3], [.35, .4], [.12, .95], [0, 1]], 6), GR(), x, 0, z); P(g, tor(.38, .06, 6), AU(), x, .25, z, Math.PI / 2); P(g, sph(.15, 8, 6), m, x, 1.05, z); }
export function subYard(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), bl = [pulse(VC.glow), pulse(VC.glow)];
  const np = t, pw = 5.2 + t * .4, wall = 1.3, bw = np * pw + (np + 1) * wall, bd = F * .5 + (t - 1) * .5, bh = 3.4 + t * .6;
  const bz = -F / 2 + .8 + bd / 2, px = i => -bw / 2 + wall + pw / 2 + i * (pw + wall);
  const {front, rise} = vBunker(g, bw, bd, bh, bz, Array.from({length: np}, (_, i) => ({x: px(i), w: pw, h: bh * .7})), p, 'y' + t);
  const st = waterBlock(g, F, F, 1.6);
  waves(st, F - 2, F - 2, 7 + t * 4, 17 + t, (x, z) => z > front + 1.5 && z < F / 2 - 1);
  for (let i = 0; i < np; i += 2) manta(g, px(i), front - .4, .5 + t * .05);
  for (let i = 0; i <= np; i++) hexBuoy(g, -bw / 2 + wall / 2 + i * (pw + wall), F / 2 - 1.3, bl[i % 2]);
  // crest: control pod, twin fins, crane, spire (all rooted in the roof)
  const top = bh + rise - .15, cz = bz - bd / 2 + 2.3;
  pod(g, t === 1 ? 0 : bw / 2 - 2.6, top, cz, 2.8, 2.8, 2.2);
  const fg = cached('yfin' + t, () => ext([[-bd * .3, -1.2], [bd * .16, -1.2], [-bd * .18, 2.4 + t * .6], [-bd * .36, 2.4 + t * .6]], .32, .08).rotateY(-Math.PI / 2));
  for (const sx of [-1, 1]) P(g, fg, GR(), sx * bw * [.36, .17, .26][t - 1], bh + rise * .75, bz + bd * .1, 0, 0, sx * -.14);
  let cr = null;
  if (t >= 2) cr = vCrane(g, -bw / 2 + 1.9, top, cz - .4, 5 + t * 1.3, 4.5 + t);
  if (t === 3) spire(g, 0, top, cz, 8, .9);
  g.userData = {footprint: [F, F], exit: exitAt(g, px(Math.floor(np / 2)), -1.0, front + 1.5), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 2.2));
    bl.forEach((b, i) => setPulse(b, Math.sin(tt * 3.5 + i * 2) > .4 ? 1 : .2));
    if (cr) { cr.rotation.y = .75 + Math.sin(tt * .4) * .6; cr.userData.hook.position.y = 1.4 + Math.sin(tt) * .4; }
  }};
  return g;
}

// ================= NAVAL PLATFORM =================
export function vPontoon(dl, wt, wh) {
  return cached(`vpo${dl.toFixed(2)},${wt.toFixed(2)},${wh.toFixed(2)}`, () => loft([{z: -dl / 2, w: wt * .7, h: wh + 1.4, y: (wh - 1.4) / 2, n: 3.4, tt: .3, tb: .3}, {z: -dl / 2 + 1.2, w: wt, h: wh + 1.4, y: (wh - 1.4) / 2, n: 3.4, tt: .25, tb: .3}, {z: dl / 2 - 2.5, w: wt, h: wh + 1.4, y: (wh - 1.4) / 2, n: 3.4, tt: .25, tb: .3}, {z: dl / 2, w: wt * .25, h: wh + .6, y: (wh - .6) / 2 + .3, n: 3, tb: .6}], 28));
}
export function navalPlatform(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(VC.glow), jet = pulse(VC.glow), cranes = [];
  const dw = 5.4 + t * 2.1, dl = F - 2.2, wt = 1.9 + t * .3, wh = 2.4 + t * .6, wx = dw / 2 + wt / 2;
  const st = waterBlock(g, F + .3, F + .3, F * .16);
  waves(st, F, F, 8 + t * 4, 23 + t, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < F / 2 - 1.2 && Math.abs(Math.abs(x) - wx) > wt / 2 + .6 && Math.abs(x) > dw * .4 && z > -dl / 2 + 3.5);
  const wallG = vPontoon(dl, wt, wh);
  for (const sx of [-1, 1]) {
    const x = sx * wx;
    P(g, wallG, GR(), x, 0, 0);
    P(g, plate(wt * .72, dl - 3, .24, 0, .3), M(), x, wh - .1, -.6);
    strip(g, dl - 3.4, x - sx * wt * .3, wh + .16, -.6, 0, AU(), .16);
    P(g, cached(`vjs${t}`, () => row(box(.1, .16, 1.6), 3 + t, -dl / 2 + 2.4, dl / 2 - 4.4)), p, x + sx * (wt * .5), wh * .5, 0);
    // hover jets: nozzle cowls at the waterline with glowing mouths
    P(g, cached(`vjc${t}${sx}`, () => row(lathe([[.3, 0], [.62, 0], [.5, .5], [.3, .5]], 12).rotateZ(-sx * Math.PI / 2), 2 + t, -dl / 2 + 2.6, dl / 2 - 4)), ME(), x + sx * (wt * .5 - .2), .75, 0);
    P(g, cached(`vjg${t}`, () => row(cyl(.42, .42, .1, 12).rotateZ(Math.PI / 2), 2 + t, -dl / 2 + 2.6, dl / 2 - 4)), jet, x + sx * (wt * .5 + .12), .75, 0);
  }
  // hexagonal stern block with a glazed bridge
  const stern = G(), sr = dw / 2 + .7; stern.position.set(0, 0, -dl / 2 + sr * .4 + .1); g.add(stern);
  const hx = pts => lathe(pts, 6).rotateY(Math.PI / 6);
  P(stern, hx([[0, -1.4], [sr, -1.4], [sr, wh - .3], [sr - .5, wh], [0, wh]]), GR()).scale.set(1, 1, .45);
  P(stern, hx([[sr + .02, wh * .62], [sr + .1, wh * .62], [sr + .1, wh * .78], [sr + .02, wh * .78]]), p).scale.set(1, 1, .45);
  P(stern, hx([[0, 0], [dw * .3, 0], [dw * .28, .9], [0, .9]]), M(), 0, wh - .03).scale.set(1, 1, .5);
  P(stern, hx([[0, .85], [dw * .275, .85], [dw * .25, 1.45], [0, 1.45]]), VGL(), 0, wh).scale.set(1, 1, .5);
  P(stern, hx([[0, 1.4], [dw * .29, 1.4], [dw * .2, 1.9], [0, 2]]), M(), 0, wh).scale.set(1, 1, .5);
  P(stern, cyl(.06, .1, 1.8, 6), AU(), dw * .1, wh + 2.8, 0); P(stern, sph(.15, 8, 6), GL(), dw * .1, wh + 3.75, 0);
  // angular warship hull under construction
  const hl = dl * .74, hz = dl * .09;
  vHull(g, 0, 1.6, hz, hl, dw * .86, 2.2, .15 + t * .015);
  P(g, plate(dw * .28, hl * .16, 1.2, 0, .4), PRIM(), 0, 1.65, hz - hl * .22); P(g, plate(dw * .16, hl * .08, .8, 0, .25), PRIM(), 0, 2.85, hz - hl * .23);
  const cb = dw * .62 + 1.5;
  cranes.push(vCrane(g, wx, wh + .1, -dl * .08, 4 + t * 1.8, cb));
  if (t >= 2) cranes.push(vCrane(g, -wx, wh + .1, dl * .2, 5.2 + t * 1.8, cb));
  if (t === 3) {
    cranes.push(vCrane(g, -wx, wh + .1, -dl * .24, 6, dw * .5));
    spire(g, wx, wh + .1, -dl * .36, 7, .62);
    // landing pad on a bracket at the bow end of the right wall
    limb(g, V3(wx + wt * .4, wh * .3, dl * .27), V3(wx + wt * .7, wh + .1, dl * .27), .2, AU());
    hoverPad(g, wx + .35, wh + .1, dl * .27, 2.0, p, 0);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, dl / 2 + 1), anim: tt => {
    setPulse(p, .55 + .45 * Math.sin(tt * 2.6)); setPulse(jet, .7 + .3 * Math.sin(tt * 6));
    cranes.forEach((c, i) => { c.rotation.y = [-1.5, 1.5, 1.3][i] + Math.sin(tt * .4 + i * 2.3) * .5; c.userData.hook.position.y = 1.4 + Math.sin(tt * .9 + i) * .4; });
  }};
  return g;
}
