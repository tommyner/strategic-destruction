// Vex Collective Apex (tier 4) factories, footprint 40x40, exits at least 20 wide. Uses the shared kit in factories_a.js / factories_v.js.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, lathe, cyl, sph} from './lib.js';
import {VC} from './models_v.js';
import {plate, exitAt, pulse, setPulse, phases, waterBlock, waves, nanoArm, cached, merge, box, row, tor} from './factories_a.js';
import {vbase, strip, vhall, spire, vCrane, pod, glowLane, laneArch, cowl, cell, sensorCab, vHull, manta, vBunker, hexBuoy, vPontoon} from './factories_v.js';

const F = 40;
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
const GL = () => glow(VC.glow), PAD = () => toon(0x5a5a64), PADL = () => toon(0x75757f), VGL = () => glass(0xffc27a), PRIM = () => toon(0x8b8b95);

// 20-wide hexagonal launch pad, almost flush with the ground
function greatPad(g, x, z, r, pm, y = .5) {
  P(g, lathe([[0, 0], [r, 0], [r - .35, .34], [0, .34]], 6).rotateY(Math.PI / 6), GR(), x, y, z);
  P(g, lathe([[0, 0], [r * .82, 0], [r * .82, .1], [0, .1]], 48), D(), x, y + .32, z);
  P(g, cached(`gp${r}`, () => merge([[new THREE.TorusGeometry(r * .74, .14, 6, 56), 0, 0, 0, Math.PI / 2], [new THREE.TorusGeometry(r * .42, .1, 6, 40), 0, 0, 0, Math.PI / 2], [new THREE.TorusGeometry(r * .14, .1, 6, 24), 0, 0, 0, Math.PI / 2],
    ...Array.from({length: 6}, (_, i) => { const a = i * Math.PI / 3; return [box(.16, .06, r * .24), Math.sin(a) * r * .58, 0, Math.cos(a) * r * .58, 0, a]; })])), pm, x, y + .46, z);
  P(g, cached(`gpt${r}`, () => merge(Array.from({length: 6}, (_, i) => { const a = i * Math.PI / 3 + Math.PI / 6, d = r * .92; return [plate(1.5, .9, .24, 0, .25), Math.sin(a) * d, 0, Math.cos(a) * d, 0, a]; }))), AU(), x, y + .3, z);
}
// tall curved pylon leaning toward a pad centre (built leaning to +z, then turned)
function pylon(g, x, z, h, ry, p) {
  const o = G(); o.position.set(x, .5, z); o.rotation.y = ry; g.add(o);
  P(o, plate(3, 3, .5, 0, .8), AU());
  // loft runs along +z; after the tilt its z is height, and -y offset leans it to +z
  P(o, cached(`pyl${h}`, () => loft([{z: 0, w: 2.0, h: 2.6, n: 3, tt: .3}, {z: h * .3, w: 1.6, h: 2.0, y: .5, n: 3, tt: .3}, {z: h * .65, w: 1.15, h: 1.5, y: .1, n: 3, tt: .3}, {z: h * .9, w: .8, h: 1.0, y: -1.3, n: 3, tt: .3}, {z: h, w: .25, h: .3, y: -2.4, n: 3}], 20).rotateX(-Math.PI / 2)), GR(), 0, .3, 0);
  P(o, cached(`pyb${h}`, () => merge([.3, .65].map((k, i) => [box(1.9 - i * .42, .35, 2.35 - i * .5), 0, h * k, i ? -.1 : -.5]))), AU(), 0, .3, 0);
  P(o, cached(`pyg${h}`, () => merge([box(.16, h * .24, .1), box(.16, h * .24, .1)].map((b, i) => [b, 0, h * (i ? .47 : .15), i ? .72 : 1.05, i ? .09 : -.05]))), p, 0, .3, 0);
  P(o, sph(.28, 10, 8), GL(), 0, h + .35, 2.4);
}

// ================= ROBOT FACTORY: open launch pad between four pylons carrying a halo =================
export function botLab4() {
  const g = G(), p = pulse(VC.glow), arms = [];
  vbase(g, F, .12);
  const len = 14, zc = -F / 2 + 1 + len / 2, hall = vhall(g, 28, 18, len, 0, .5, zc, {dw: 21.6, leaf: .47, dh: 13.8, bay: 8.6, brow: 2, glow: p}), pz = 8.6;
  greatPad(g, 0, pz, 11.2, p);
  for (const s of [-1, 1]) {
    pylon(g, s * 12.8, pz - 6.4, 21, -s * Math.PI * .36, p); pylon(g, s * 12.8, pz + 6.4, 21, -s * Math.PI * .64, p);
    spire(g, s * 17, .5, -11, 27, 1.15); cell(g, s * 17.2, -5.6); cell(g, s * 17.2, -3.2);
    pod(g, s * 17.2, .5, 8.2, 3.6, 5, 3.6, -s * .0);
    arms.push(nanoArm(g, s * 12.2, .5, -2, s * -.9, [GR(), AU()], p, 1.7), nanoArm(g, s * 9.6, .5, F / 2 - 1.8, s * -2.6, [GR(), AU()], p, 1.5));
    P(hall.g, cached('b4f', () => loft([{z: 0, w: .4, h: 5.4, n: 3}, {z: 6.6, w: .25, h: 2.2, y: 1.4, n: 3}], 14).rotateX(-Math.PI / 2)), M(), s * 7.6, 16, -2.6, 0, 0, s * -.12);
  }
  const ring = G(); ring.position.set(0, 21, pz); g.add(ring);
  P(ring, new THREE.TorusGeometry(8.6, .34, 6, 6).rotateX(Math.PI / 2), AU()); P(ring, new THREE.TorusGeometry(7.9, .14, 6, 6).rotateX(Math.PI / 2), p);
  P(ring, cached('r4d', () => merge(Array.from({length: 6}, (_, i) => { const a = i * Math.PI / 3; return [lathe([[0, -.7], [.5, 0], [0, .7]], 6), Math.cos(a) * 8.6, 0, Math.sin(a) * 8.6]; }))), GL());
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .95, pz), anim: t => {
    setPulse(p, .55 + .45 * Math.sin(t * 3)); arms.forEach((a, i) => a.userData.swing(t * .9 + i * 1.3)); ring.rotation.y = t * .4; ring.position.y = 20.6 + Math.sin(t * .9) * .6;
  }};
  return g;
}

// ================= TANK FACTORY: colossal hall, wide launch lane under twin arches =================
export function tankFactory4() {
  const g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 5);
  vbase(g, F, .05);
  const w = 25, h = 11, len = 21.5, zc = -F / 2 + 1 + len / 2;
  const v = vhall(g, w, h, len, 0, .5, zc, {k: .8, dw: 21.6, leaf: .47, dh: 8.6, bay: 11, brow: 2.2, glow: p}), zf = v.front + 1.9, ad = F / 2 - zf - .4;
  glowLane(g, 0, .5, zf + ad / 2, 15, ad, lane);
  const span = 22.6, e1 = laneArch(g, 0, zf + 2.4, span, 10.2, p, 1.5), e2 = laneArch(g, 0, F / 2 - 3, span, 10.2, p, 1.5);
  for (const s of [-1, 1]) {
    const bx = s * 16.1, b = vhall(g, 5.6, 7.6, 18, bx, .5, zc - .8, {k: .8, door: .72, doorH: .75, glow: p, fin: false, brow: 1.2});
    glowLane(g, bx, .5, (b.front + .9 + F / 2) / 2, 2.6, F / 2 - b.front - 2.2, lane);
    spire(g, s * 7.2, .5 + h * .86, zc + 4, 9.5, .95);
    for (let i = 0; i < 2; i++) cowl(g, s * (3.4 + i * 2.3), .5 + h * .97, zc - 2.6, 2.6 - i * .5);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .7, zf + 1.5), anim: t => {
    setPulse(p, .55 + .45 * Math.sin(t * 2.6)); lane.run(t, 5); e1.position.x = Math.sin(t * .7) * 7; e2.position.x = Math.sin(t * .6 + 2) * 7;
  }};
  return g;
}

// ================= AIRFIELD: wide hangar with a 21-wide hover pad, chevron strip =================
export function airfield4() {
  const g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 6);
  vbase(g, F, .08);
  const rw = 7, rl = 35, rx = 14.9;
  P(g, plate(rw + .5, rl + .5, .1, 0, .8), AU(), rx, .5, 0); glowLane(g, rx, .54, 0, rw, rl, lane);
  const hx = -6.2, len = 13, zc = -F / 2 + 1 + len / 2, hall = vhall(g, 25, 11, len, hx, .5, zc, {dw: 21.6, leaf: .47, dh: 8.4, bay: 8, brow: 1.8, k: .9, glow: p, fin: false}), pz = 7.4;
  greatPad(g, hx, pz, 11.6, p);
  P(g, plate(6.2, 3.4, .16, 0, .05), D(), 8.2, .5, pz); P(g, box(5.4, .05, .16), GL(), 8.2, .68, pz);
  for (const s of [-1, 1]) {
    P(hall.g, cached('a4f', () => loft([{z: 0, w: .4, h: 5, n: 3}, {z: 5.4, w: .25, h: 2, y: 1.3, n: 3}], 14).rotateX(-Math.PI / 2)), M(), s * 6.6, 9.6, -2.4, 0, 0, s * -.14);
    P(g, cached('a4b', () => lathe([[0, 0], [.6, 0], [.45, 1.6], [.2, 2.2], [0, 2.3]], 6)), AU(), hx + s * 11.6, .5, 17.4); P(g, sph(.24, 8, 6), p, hx + s * 11.6, 2.95, 17.4);
  }
  P(hall.g, plate(6, 3.4, 1.5, 0, .8), GR(), 0, 11.2, 1.5); P(hall.g, plate(6.1, 3.5, .6, 0, .8), VGL(), 0, 11.6, 1.5); P(hall.g, plate(6.4, 3.8, .3, 0, .9), M(), 0, 12.6, 1.5);
  const tx = 8.9, tz = -F / 2 + 4.6, th = 19;
  spire(g, tx, .5, tz, th, 1.25); sensorCab(g, tx, .5 + th * .58, tz, 1.5);
  const blade = G(); blade.position.set(tx, th + .55, tz); g.add(blade);
  P(blade, cyl(.2, .4, .7, 8), GR()); P(blade, loft([{z: -3.4, w: .3, h: .4, n: 3}, {z: 0, w: .6, h: .7, n: 3}, {z: 3.4, w: .3, h: .4, n: 3}], 14), AU(), 0, .55); P(blade, box(.16, .12, 6), GL(), 0, .95, 0);
  for (let i = 0; i < 4; i++) cell(g, 8.8, -10.6 + i * 2.5); for (let i = 0; i < 3; i++) cell(g, 8.8, 12.6 + i * 2.4);
  g.userData = {footprint: [F, F], exit: exitAt(g, hx, .95, pz), anim: t => { setPulse(p, .55 + .45 * Math.sin(t * 2.4)); lane.run(t, 6); blade.rotation.y = t * 1.8; }};
  return g;
}

// ================= HARBOR: 21-wide slipway under twin arches =================
export function harbor4() {
  const g = G(), p = pulse(VC.glow), cranes = [];
  const ld = 11.2, qz = -F / 2 + ld, sw = 21, sx = -4, slen = F - ld - .9, px = 16.4, pw = 3.6, wx = sw / 2 + .7;
  const st = waterBlock(g, F, F, 1.2); waves(st, F - 2, F - 2, 24, 14, (x, z) => z > qz + 1 && Math.abs(x - px) > pw / 2 + .8 && Math.abs(x - sx) > wx + 1.4);
  P(g, plate(F + .3, ld + .15, 2.9, 0, 1.6), PAD(), 0, -2.3, -F / 2 + ld / 2 - .08); P(g, plate(F + .5, ld + .3, .42, 0, 1.65), GR(), 0, .58, -F / 2 + ld / 2 - .1);
  P(g, plate(F - 2, ld - 2.2, .06, 0, 1), PADL(), 0, 1, -F / 2 + ld / 2 - .3, 0, 0, 0, false);
  P(g, plate(F + .55, .6, .34, 0, .2), AU(), 0, .78, qz - .3); P(g, cached('h4s', () => row(box(1.6, .06, .16), 10, -F / 2 + 1.8, F / 2 - 1.8, 'x')), p, 0, 1.14, qz - .3);
  vhall(g, 11.5, 6.6, 7.4, -F / 2 + 7, 1, -F / 2 + 4.4, {door: .64, doorH: .64, brow: 1, fin: false, glow: p}); vhall(g, 9, 5.2, 7.2, -F / 2 + 18.6, 1, -F / 2 + 4.2, {door: .62, doorH: .62, brow: .9, fin: false, glow: p});
  for (let i = 0; i < 5; i++) cell(g, 4.9 + i * 2.3, -F / 2 + 2.2, 1); pod(g, 7.4, 1.05, -F / 2 + 7, 5, 4, 3.4);
  spire(g, F / 2 - 3.6, 1, -F / 2 + 4.4, 15, 1.15);
  // slipway
  const ramp = G(); ramp.position.set(sx, .95, qz); ramp.rotation.x = Math.atan2(1.7, slen); g.add(ramp);
  P(ramp, plate(sw + .3, slen, .3, 0, .3), D(), 0, -.3, slen / 2 + .1); P(ramp, cached('h4r', () => row(box(sw * .84, .05, .16), 13, 1, slen - 1.4)), GL(), 0, .01, 0);
  for (const s of [-1, 1]) {
    const x = sx + s * wx;
    P(g, plate(1.5, slen, 2.1, 0, .4), GR(), x, -.9, qz + slen / 2 + .1); strip(g, slen - .6, x - s * .5, 1.24, qz + slen / 2 + .1, 0, AU(), .22);
    P(g, cached('h4g', () => row(box(.08, .4, 1.2), 9, 1.8, slen - 1.8)), p, x + s * .77, .45, qz);
  }
  const hl = slen * .84; vHull(g, sx, 2.35, qz + slen * .5, hl, 19, 2.6, .24); P(g, plate(4.6, 4.4, 1.7, 0, .7), PRIM(), sx, 2.4, qz + slen * .5 - hl * .26); P(g, plate(2.8, 2.6, 1.4, 0, .5), PRIM(), sx, 4.05, qz + slen * .5 - hl * .27);
  // pier
  P(g, plate(pw, slen - .4, .4, 0, .7), GR(), px, .7, qz + slen / 2); strip(g, slen - 2, px - pw / 2 + .05, .92, qz + slen / 2, 0, p, .16);
  P(g, cached('h4l', () => row(lathe([[0, -2.2], [.42, -2.2], [.28, .75], [0, .75]], 6), 8, 1.2, slen - 1.2)), D(), px, 0, qz);
  const e1 = laneArch(g, sx, qz + 6, 2 * wx, 12.5, p, 1.3), e2 = laneArch(g, sx, qz + 20.5, 2 * wx, 12.5, p, 1.3);
  for (const e of [e1, e2]) e.parent.position.y = 1.15;
  cranes.push(vCrane(g, px, 1.1, qz + 13, 18.5, 11.5, 1.5), vCrane(g, -7.4, 1, qz - 1.8, 21, 11.5, 1.5));
  g.userData = {footprint: [F, F], exit: exitAt(g, sx, 0, F / 2 - 1), anim: t => {
    setPulse(p, .55 + .45 * Math.sin(t * 2.8)); e1.position.x = Math.sin(t * .6) * 7; e2.position.x = Math.sin(t * .5 + 2) * 7;
    cranes.forEach((c, i) => { c.rotation.y = (i ? .4 : -1.6) + Math.sin(t * .35 + i * 2.1) * .5; c.userData.hook.position.y = 1.5 + Math.sin(t * .8 + i) * .5; });
  }};
  return g;
}

// ================= SUBMARINE YARD: 20-wide main pen flanked by two small pens =================
export function subYard4() {
  const g = G(), p = pulse(VC.glow), bl = [pulse(VC.glow), pulse(VC.glow)], cranes = [];
  const bw = 37.4, bd = 22.5, bh = 12.4, bz = -F / 2 + .8 + bd / 2, sx = 15.2;
  const {front, rise} = vBunker(g, bw, bd, bh, bz, [{x: -sx, w: 4.8, h: 5.4}, {x: 0, w: 21.3, h: 9.2}, {x: sx, w: 4.8, h: 5.4}], p, 'y4');
  const st = waterBlock(g, F, F, 1.6); waves(st, F - 2, F - 2, 24, 21, (x, z) => z > front + 1.5 && Math.abs(x) > 5);
  manta(g, 0, front - 4.5, 1.5, -.1); for (const s of [-1, 1]) manta(g, s * sx, front - 1.6, .62);
  for (const [i, x] of [-11.4, 11.4, -18, 18].entries()) hexBuoy(g, x, F / 2 - 1.8 - (i > 1 ? 4 : 0), bl[i % 2]);
  const top = bh + rise - .15, cz = bz - bd / 2 + 2.6;
  pod(g, 9.5, top, cz + .6, 5.4, 4.6, 3.8);
  P(g, lathe([[0, 0], [2.4, 0], [2.4, .7], [1.8, 1.9], [0, 2.4]], 6), GR(), 0, top - .3, cz); P(g, tor(2.3, .16, 6), p, 0, top + .5, cz, Math.PI / 2);
  for (const s of [-1, 1]) {
    spire(g, s * 5, top - .2, cz, 13, 1.2);
    P(g, cached('s4f', () => loft([{z: 0, w: .5, h: 10, n: 3}, {z: 6.4, w: .28, h: 3.6, y: 2.4, n: 3}], 14).rotateX(-Math.PI / 2)), GR(), s * 11.4, bh + .1, bz + 2, 0, 0, s * -.14);
  }
  cranes.push(vCrane(g, -15.4, top, cz + .6, 11, 9.5, 1.4), vCrane(g, 15.4, top, cz + .6, 13, 9.5, 1.4));
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, -1, front + 2), anim: t => {
    setPulse(p, .55 + .45 * Math.sin(t * 2.2)); bl.forEach((b, i) => setPulse(b, Math.sin(t * 3.5 + i * 2) > .4 ? 1 : .2));
    cranes.forEach((c, i) => { c.rotation.y = (i ? -.8 : .8) + Math.sin(t * .35 + i * 2) * .5; c.userData.hook.position.y = 1.5 + Math.sin(t + i) * .4; });
  }};
  return g;
}

// ================= NAVAL PLATFORM: hover-hull dock with a 21-wide basin =================
export function navalPlatform4() {
  const g = G(), p = pulse(VC.glow), jet = pulse(VC.glow), cranes = [];
  const dw = 21, wt = 4.4, wh = 5.6, dl = F - 1.6, wx = dw / 2 + wt / 2, top = wh + .1;
  const st = waterBlock(g, F + .3, F + .3, 5); waves(st, F, F, 24, 31, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 18.6 && Math.abs(Math.abs(x) - wx) > wt / 2 + .6 && z > -11 && Math.abs(x) > (z < 14 ? 9 : 0));
  const wall = vPontoon(dl, wt, wh);
  for (const s of [-1, 1]) {
    const x = s * wx;
    P(g, wall, GR(), x, 0, 0); P(g, plate(wt * .74, dl - 3.6, .26, 0, .5), M(), x, wh - .1, -.6); strip(g, dl - 4.4, x - s * wt * .31, wh + .18, -.6, 0, AU(), .22);
    P(g, cached('v4s', () => row(box(.12, .24, 2.4), 8, -dl / 2 + 3, dl / 2 - 5.4)), p, x + s * wt * .5, wh * .55, 0);
    P(g, cached('v4i', () => row(box(.12, .24, 1.4), 8, -dl / 2 + 8, dl / 2 - 5.4)), p, x - s * wt * .5, wh * .55, 0);
    P(g, cached(`v4c${s}`, () => row(lathe([[.5, 0], [1, 0], [.8, .8], [.5, .8]], 14).rotateZ(-s * Math.PI / 2), 5, -dl / 2 + 4, dl / 2 - 6)), ME(), x + s * (wt * .5 - .35), .95, 0);
    P(g, cached('v4j', () => row(cyl(.7, .7, .12, 14).rotateZ(Math.PI / 2), 5, -dl / 2 + 4, dl / 2 - 6)), jet, x + s * (wt * .5 + .16), .95, 0);
  }
  // hexagonal stern with a stepped bridge
  const sr = dw / 2 + 1.4, stern = G(); stern.position.set(0, 0, -dl / 2 + sr * .4 + .2); g.add(stern);
  const hx = pts => lathe(pts, 6).rotateY(Math.PI / 6), sq = (geo, m, y, k = .5) => { P(stern, geo, m, 0, y, 0).scale.set(1, 1, k); };
  sq(hx([[0, -1.4], [sr, -1.4], [sr, wh - .5], [sr - .7, wh], [0, wh]]), GR(), 0, .42); sq(hx([[sr + .02, wh * .6], [sr + .12, wh * .6], [sr + .12, wh * .74], [sr + .02, wh * .74]]), p, 0, .42);
  sq(hx([[0, 0], [6.2, 0], [5.8, 1.8], [0, 1.8]]), M(), wh - .05); sq(hx([[0, 0], [5.6, 0], [5.2, 1], [0, 1]]), VGL(), wh + 1.7); sq(hx([[0, 0], [5.9, 0], [4.6, .8], [0, .8]]), M(), wh + 2.65);
  sq(hx([[0, 0], [3.4, 0], [3, 1.6], [0, 1.6]]), GR(), wh + 3.4); sq(hx([[0, 0], [3.05, 0], [2.8, .7], [0, .7]]), VGL(), wh + 4.9); sq(hx([[0, 0], [3.2, 0], [2.2, .6], [0, .7]]), M(), wh + 5.5);
  spire(stern, 0, wh + 6, 0, 7, .8);
  const hl = 27, hz = 3.9; vHull(g, 0, 2.6, hz, hl, 19, 3.6, .26); P(g, plate(4.8, 5, 2, 0, .8), PRIM(), 0, 2.65, hz - 6); P(g, plate(3, 3, 1.6, 0, .6), PRIM(), 0, 4.6, hz - 6.4); P(g, lathe([[0, 0], [1.7, 0], [1.5, .6], [0, .6]], 6), PRIM(), 0, 2.65, hz - .8);
  const e1 = laneArch(g, 0, -1.5, 2 * wx, 11, p, 1.5), e2 = laneArch(g, 0, 11, 2 * wx, 11, p, 1.5); for (const e of [e1, e2]) e.parent.position.y = top + .1;
  cranes.push(vCrane(g, wx, top, -8.5, 15.5, 10.5, 1.45), vCrane(g, -wx, top, 5, 17.5, 10.5, 1.45));
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, dl / 2 - 1), anim: t => {
    setPulse(p, .55 + .45 * Math.sin(t * 2.4)); setPulse(jet, .7 + .3 * Math.sin(t * 6)); e1.position.x = Math.sin(t * .6) * 7; e2.position.x = Math.sin(t * .5 + 2) * 7;
    cranes.forEach((c, i) => { c.rotation.y = (i ? 1.5 : -1.5) + Math.sin(t * .35 + i * 2.3) * .45; c.userData.hook.position.y = 1.6 + Math.sin(t * .8 + i) * .4; });
  }};
  return g;
}
