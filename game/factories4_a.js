// Aegis Union Apex (tier 4) factories, footprint 40x40, exits at least 20 wide. Uses the shared kit in factories_a.js.
import * as THREE from 'three';
import {P, G, toon, glow, glass, lathe, cyl, sph} from './lib.js';
import {AC} from './models_a.js';
import {plate, ext, archPts, comb, exitAt, pulse, setPulse, phases, waterBlock, waves, nanoArm, cached, merge, box, row, tor, latticeMast,
  hullFrame, hangar, stack, radarDish, tower, towerCrane, gantry, lamp, base, drumTower, skylights, treads, runway, fuelTank, dockedSub, pen, pontoon} from './factories_a.js';

const F = 40;
const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal);
const CON = () => toon(0xb3b7bd), COD = () => toon(0x8a9098), ASP = () => toon(0x4a5059);
const AMB = () => glow(0xffc35a), RED = () => glow(0xff4a3a), WIN = () => glass(0x9fd8ff);
const hMark = () => cached('hmark', () => merge([[box(.35, .05, 2), -.6], [box(.35, .05, 2), .6], [box(1.2, .05, .35)]]));

// control block with a window band, roof slab and roof gear
function office(g, x, y, z, w, d, h, ry = 0) {
  const o = G(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o);
  P(o, plate(w, d, h, .5), L()); P(o, plate(w + .12, d + .12, h * .2, .5), WIN(), 0, h * .62, 0); P(o, plate(w + .3, d + .3, .35, .55), M(), 0, h - .1, 0);
  P(o, cached(`offr${w},${d}`, () => merge([[plate(w * .3, d * .25, .5, .1), -w * .2, 0, -d * .2], [cyl(.45, .45, .5, 12), w * .22, .25, -d * .2], [cyl(.45, .45, .5, 12), w * .22, .25, d * .12]])), ME(), 0, h + .22, 0);
  P(o, plate(1.2, .15, 2.0, .05), D(), 0, 0, d / 2 + .05);
  return o;
}
// tall assembly tower beside the launch pad: lattice mast, work platforms, boom toward the pad (dir = -1 / 1 in x)
function serviceTower(g, x, z, h, dir, p) {
  const s = G(); s.position.set(x, .5, z); g.add(s);
  P(s, plate(3.8, 3.8, .6, .4), COD()); P(s, latticeMast(2.2, h, .24), M(), 0, .5);
  P(s, cached(`stp${h}`, () => merge([.3, .55, .8].map(k => [plate(3.1, 3.1, .25, .3), 0, h * k, 0]))), L());
  P(s, cached(`stg${h}${dir}`, () => merge([.3, .55, .8].map((k, i) => [plate(2.6 - i * .5, .9, .22, .1), dir * (2.4 - i * .2), h * k + .02, 0]))), ME());
  P(s, cached(`stl${h}${dir}`, () => merge([.3, .55, .8].map((k, i) => [sph(.24, 8, 6), dir * (3.7 - i * .45), h * k + .14, 0]))), p);
  P(s, plate(2.6, 2.6, 1.2, .3), M(), 0, h + .5); P(s, plate(2.7, 1.8, .5, .2), WIN(), 0, h + .85);
  P(s, cyl(.08, .1, 2, 6), ME(), 0, h + 2.6); P(s, sph(.2, 8, 6), RED(), 0, h + 3.7);
}

// ================= ROBOT FACTORY: the hall opens onto a 20-wide launch pad between two service towers =================
export function botLab4() {
  const g = G(), p = pulse(AC.glow), rads = [], arms = [];
  base(g, F);
  const h = 18.5, len = 15, zc = -F / 2 + 1 + len / 2, hall = hangar(g, 28.5, h, len, 0, .5, zc, {ribs: 5, dw: 20.6, dh: 14.5, p, bay: 9}), zf = hall.front;
  P(hall.g, tor(1.35, .2, 28), glow(AC.glow), 0, h * .895, len / 2 + .14);
  for (const s of [-1, 1]) P(hall.g, cached('b4r', () => merge([[box(.4, .4, len - .5)], ...[-1, 0, 1].map(k => [box(.28, 1.2, .28), 0, -.6, k * len * .36])])), D(), s * 5.6, h * .975 + .35, 0);
  const ad = F / 2 - zf - .4, pz = zf + ad * .52, pr = 10.2;
  P(g, plate(24, ad, .06, .5), ASP(), 0, .5, zf + ad / 2);
  P(g, lathe([[0, 0], [pr, 0], [pr - .15, .22], [0, .22]], 48), COD(), 0, .54, pz);
  P(g, cached('pad4', () => merge([[new THREE.TorusGeometry(pr - .9, .12, 6, 56), 0, 0, 0, Math.PI / 2], [new THREE.TorusGeometry(3.2, .1, 6, 32), 0, 0, 0, Math.PI / 2]])), p, 0, .78, pz);
  P(g, cached('padm4', () => merge(Array.from({length: 8}, (_, i) => { const a = i * Math.PI / 4 + Math.PI / 8; return [box(.35, .05, 3.6), Math.sin(a) * 6.3, 0, Math.cos(a) * 6.3, 0, a]; }))), L(), 0, .775, pz, 0, 0, 0, false);
  for (const s of [-1, 1]) {
    drumTower(g, s * 16.9, -F / 2 + 3.4, h + 3 + (s > 0 ? 3 : 0), 1.2, p);
    stack(g, s * 17, -11.2, .5, h * .72, .9); stack(g, s * 17, -7.4, .5, h * .6, .9);
    serviceTower(g, s * 14.6, pz + .6, 21, -s, p);
    arms.push(nanoArm(g, s * 12, .5, zf + 1.4, s * -.9, [M(), ME()], p, 1.9), nanoArm(g, s * 11.6, .5, F / 2 - 2, s * -2.4, [M(), ME()], p, 1.7));
    office(g, s * 16.9, .5, F / 2 - 4, 4.6, 5.4, 3.6);
    lamp(g, s * 12.4, .5, zf + 6, p, 3.4);
  }
  rads.push(radarDish(g, 16.9, .5 + h + 6 + 2.6, -F / 2 + 3.4, 1.3));
  P(g, cyl(.08, .1, 2.6, 6), ME(), -16.9, h + 7.2, -F / 2 + 3.4); P(g, sph(.2, 8, 6), RED(), -16.9, h + 8.6, -F / 2 + 3.4);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .78, pz), anim: t => {
    setPulse(p, .5 + .5 * Math.sin(t * 3)); arms.forEach((a, i) => a.userData.swing(t * .8 + i * 1.7)); rads.forEach(r => { r.rotation.y = t; });
  }};
  return g;
}

// ================= TANK FACTORY: one 20-wide vault, two side bays, heavy gantry =================
export function tankFactory4() {
  const g = G(), p = pulse(AC.glow);
  base(g, F);
  const w = 25.4, h = 12, len = 22, n = 3.4, zc = -F / 2 + .9 + len / 2;
  const v = hangar(g, w, h, len, 0, .5, zc, {n, ribs: 7, dw: 20.6, dh: 9.3, doorN: 5, p, vents: false, bay: 11}), zf = v.front, ad = F / 2 - zf - .3;
  skylights(v.g, w, h, len - 1, n, 6);
  P(v.g, cached('amb4', () => merge([-1, 1].flatMap(s => [0, 1, 2].map(i => [sph(.26, 10, 8), s * 10.6, 1 + i * 1.7, 0])))), AMB(), 0, 0, len / 2 + .62);
  P(g, plate(24.4, ad, .06, .4), ASP(), 0, .5, zf + ad / 2);
  treads(g, 0, .56, zf + ad / 2, ad - .6, 2.6); treads(g, 0, .56, zf + ad / 2, ad - .6, 4.4);
  const span = 22.7, gz = zf + ad / 2, gt = ad / 2 - 2.5;
  for (const s of [-1, 1]) P(g, plate(.5, ad, .16, .05), ME(), s * span / 2, .56, gz);
  const gc = gantry(g, span, 11.6, 0, .7, gz, 1.6);
  for (const s of [-1, 1]) {
    const bx = s * 16.15, b = hangar(g, 6.1, 8, 18.5, bx, .5, zc - 1, {n, ribs: 4, door: .74, doorH: .74, doorN: 5, p});
    P(g, plate(b.dw + .8, F / 2 - b.front - .3, .06, .2), ASP(), bx, .5, (b.front + F / 2 - .3) / 2);
    lamp(g, s * 12.9, .5, F / 2 - 1.2, p, 3.6); lamp(g, s * 12.9, .5, zf + 2, p, 3.6);
    for (let i = 0; i < 2; i++) stack(g, s * (w / 2 - 2.2 - i * 2.4), zc - len / 2 + 2, .5 + h * .66, 6.2 + i * 1.2, .8);
  }
  P(g, lathe([[0, 0], [1.6, 0], [1.3, 2.2], [0, 2.2]], 18), L(), -5.4, .5 + h * .9, zc + 1); const rad = radarDish(g, -5.4, .5 + h * .9 + 2.15, zc + 1, 1.7);
  office(g, 5.4, .5 + h * .94, zc + 1, 4.4, 5, 2.6);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .6, zf + 2), anim: t => {
    setPulse(p, .5 + .5 * Math.sin(t * 2.6)); gc.g.position.z = gz + Math.sin(t * .35 + 1.2) * gt; gc.tr.position.x = Math.sin(t * .6) * span * .36; rad.rotation.y = t;
  }};
  return g;
}

// ================= AIRFIELD: heavy runway plus a giant hangar with a 21-wide launch pad =================
export function airfield4() {
  const g = G(), p = pulse(AC.glow), ph = phases(AC.glow, 4);
  base(g, F);
  const rw = 7.6, rl = F - 1.6, rx = 15;
  runway(g, rx, rw, rl, ph);
  const hx = -6.3, len = 14, zc = -F / 2 + .7 + len / 2, hall = hangar(g, 25.6, 11.6, len, hx, .5, zc, {n: 2.6, ribs: 5, dw: 20.8, dh: 8.6, p, bay: 9});
  const zf = hall.front, pz = zf + (F / 2 - zf) / 2, s0 = F / 2 - zf - .8;
  P(g, plate(22.6, s0, .07, .8), ASP(), hx, .5, pz);
  P(g, plate(rx - rw / 2 - .2 - hx - 11.3, 4, .07, .05), ASP(), (rx - rw / 2 - .2 + hx + 11.3) / 2, .5, pz);
  P(g, lathe([[0, 0], [10.4, 0], [10.3, .14], [0, .14]], 48), COD(), hx, .55, pz);
  P(g, cached('ap4', () => merge([[new THREE.TorusGeometry(9.7, .12, 6, 56), 0, 0, 0, Math.PI / 2], ...Array.from({length: 12}, (_, i) => { const a = i * Math.PI / 6; return [sph(.2, 8, 6), Math.cos(a) * 10.35, .05, Math.sin(a) * 10.35]; })])), p, hx, .72, pz);
  P(g, tor(6.2, .1, 40), AMB(), hx, .7, pz, Math.PI / 2);
  P(g, cached('hm4', () => merge([[box(1, .05, 6), -1.9], [box(1, .05, 6), 1.9], [box(3, .05, 1)]])), L(), hx, .71, pz, 0, 0, 0, false);
  P(g, cached('tx4', () => merge([[box(rx - rw / 2 - hx - 10.6, .04, .16), 0, 0, 0]])), AMB(), (rx - rw / 2 + hx + 10.4) / 2, .59, pz);
  const tw = tower(g, 7.9, F / 2 - 4, .5, 13, 1.35, {radar: true});
  for (let i = 0; i < 3; i++) fuelTank(g, 7.9, zf + 1.6 + i * 2.6);
  P(g, lathe([[0, 0], [1.6, 0], [1.2, 5.4], [0, 5.4]], 16), L(), 8.8, .5, -F / 2 + 3.4); const big = radarDish(g, 8.8, 5.8, -F / 2 + 3.4, 1.6);
  const sock = G(); P(g, cyl(.06, .08, 3, 6), ME(), 9.9, 2, F / 2 - 1); sock.position.set(9.9, 3.45, F / 2 - 1); g.add(sock);
  P(sock, new THREE.CylinderGeometry(.13, .27, 1.5, 10).rotateX(Math.PI / 2), toon(0xf08a3c), 0, 0, .75);
  P(hall.g, plate(5, 4, 1.6, .5), L(), 0, 11.4, -2); P(hall.g, plate(5.1, 4.1, .5, .5), WIN(), 0, 12.1, -2); P(hall.g, plate(5.3, 4.3, .3, .5), M(), 0, 12.9, -2);
  g.userData = {footprint: [F, F], exit: exitAt(g, hx, .72, pz), anim: t => {
    setPulse(p, .5 + .5 * Math.sin(t * 2.2)); ph.run(t, 6); tw.rad.rotation.y = t * 1.4; big.rotation.y = -t * .8;
    sock.rotation.y = Math.sin(t * .7) * .5; sock.rotation.x = .12 + Math.sin(t * 3) * .05;
  }};
  return g;
}

// ================= HARBOR: 21-wide building dock under two gantries =================
export function harbor4() {
  const g = G(), p = pulse(AC.glow), cranes = [];
  const ld = 11.6, qz = -F / 2 + ld, dw = 21, dx = -4, ww = 1.8, dl = F - ld - .9, pw = 3.8, px = 16.7, pl = dl - .4;
  const st = waterBlock(g, F, F, 1.2);
  waves(st, F - 2, F - 2, 26, 4, (x, z) => z > qz + 1 && Math.abs(x - px) > pw / 2 + .8 && Math.abs(Math.abs(x - dx) - dw / 2 - ww / 2) > 1.8 && Math.abs(x - dx) > (z < 10 ? 7 : 0));
  P(g, plate(F + .3, ld + .15, 2.9, .8), COD(), 0, -2.3, -F / 2 + ld / 2 - .08);
  P(g, plate(F + .5, ld + .3, .42, .8), CON(), 0, .58, -F / 2 + ld / 2 - .1);
  P(g, plate(F - .4, .6, .18, .1), M(), 0, 1, qz - .4);
  const boll = cached('boll4', () => lathe([[0, 0], [.3, 0], [.27, .5], [.42, .62], [0, .7]], 10));
  P(g, cached('hb4', () => row(boll, 12, -F / 2 + 1, F / 2 - 1, 'x')), D(), 0, 1, qz - 1.2);
  P(g, cached('hf4', () => row(box(.5, 1.2, .3), 13, -F / 2 + 1.4, F / 2 - 1.4, 'x')), D(), 0, .1, qz + .12);
  hangar(g, 11, 7, 7.4, -F / 2 + 6.4, 1, -F / 2 + 4.3, {ribs: 4, door: .64, doorH: .64, n: 2.6, p}); hangar(g, 9, 5.6, 7.2, -F / 2 + 17.3, 1, -F / 2 + 4.2, {ribs: 3, door: .62, doorH: .62, n: 2.6, p});
  const crate = plate(1.7, 3, 1.3, .06);
  for (const [k, mat] of [[0, M()], [1, L()], [2, toon(0xc98a4a)]]) { const it = []; for (let i = 0; i < 6; i++) { if (i % 3 === k) it.push([crate, 3.6 + i * 2.2, 0, -F / 2 + 2.4]); if (i < 5 && (i + 1) % 3 === k && i !== 2) it.push([crate, 3.8 + i * 2.2, 1.3, -F / 2 + 2.3]); } P(g, merge(it), mat, 0, 1, 0); }
  office(g, 6.6, 1, -F / 2 + 7.2, 6, 3.4, 3.4);
  const lh = G(); lh.position.set(F / 2 - 2.4, 1, -F / 2 + 2.6); g.add(lh);
  P(lh, lathe([[0, 0], [1.5, 0], [1.1, 9], [1.5, 9.1], [1.5, 9.4], [0, 9.4]], 20), L()); for (let i = 0; i < 4; i++) P(lh, tor(1.42 - i * .08, .16), M(), 0, 1.6 + i * 2, 0, Math.PI / 2);
  P(lh, cyl(.7, .7, 1.3, 14), p, 0, 10.05); P(lh, lathe([[0, 0], [1, 0], [.8, .5], [0, .9]], 16), M(), 0, 10.7);
  for (const s of [-1, 1]) {
    const x = dx + s * (dw / 2 + ww / 2);
    P(g, plate(ww, dl, 3.1, .3), CON(), x, -2.2, qz + dl / 2 + .1); P(g, plate(ww + .1, dl + .1, .24, .3), M(), x, .85, qz + dl / 2 + .1);
    P(g, cached('hd4', () => row(box(.1, .35, .9), 7, 2, dl - 2)), p, x - s * (ww / 2 + .02), .35, qz);
    for (const z of [0, 1]) lamp(g, x + s * .62, 1.05, z ? F / 2 - 1.4 : qz + 1, p, 2.6);
  }
  const hz = qz + dl * .5;
  hullFrame(g, dx, 1.9, hz, dl * .88, 13.5, 3, toon(0x9aa3ab), ME(), {t: .24, seg: 11});
  P(g, plate(6, 4.6, 1.8, .4), toon(0xb9c0c7), dx, 1.95, hz - 7); P(g, plate(3.6, 2.8, 1.6, .3), toon(0xb9c0c7), dx, 3.7, hz - 7.4);
  P(g, plate(pw, pl, .45, .3), CON(), px, .6, qz + pl / 2 + .1);
  for (const s of [-1, 1]) P(g, cached('hp4', () => row(cyl(.36, .36, 3.2, 10), 8, qz + 1, qz + pl - .6)), D(), px + s * (pw / 2 - .4), -1, 0);
  P(g, cached('hpb4', () => row(boll, 7, qz + 1.2, qz + pl - 1.2)), D(), px - pw / 2 + .5, 1.05, 0);
  const span = dw + ww, g1 = gantry(g, span, 12.4, dx, 1.05, qz + 9, 1.7), g2 = gantry(g, span, 12.4, dx, 1.05, qz + 21, 1.7);
  cranes.push(towerCrane(g, px - .2, qz + 11, 1.05, 21, 11.5, 1.5), towerCrane(g, -8.1, qz - 1.7, 1, 24, 12.5, 1.5));
  g.userData = {footprint: [F, F], exit: exitAt(g, dx, 0, F / 2 - 1), anim: t => {
    setPulse(p, .5 + .5 * Math.sin(t * 2.4));
    cranes.forEach((c, i) => { c.rotation.y = (i ? .45 : -1.6) + Math.sin(t * .28 + i * 2) * .5; c.userData.hook.position.y = .1 + Math.sin(t * .8 + i) * .4; });
    g1.g.position.z = qz + 8 + Math.sin(t * .3) * 3; g2.g.position.z = qz + 21 + Math.sin(t * .26 + 2) * 3; g1.tr.position.x = Math.sin(t * .5) * 7; g2.tr.position.x = Math.sin(t * .6 + 2) * 7;
  }};
  return g;
}

// ================= SUBMARINE YARD: 20-wide main pen flanked by two small pens =================
export function subYard4() {
  const g = G(), p = pulse(AC.glow), bl = [pulse(0xff4a3a), pulse(0x5aff7a)], cranes = [];
  const bw = 37.6, bd = 23, bh = 12, bz = -F / 2 + .7 + bd / 2, front = bz + bd / 2, sx = 15.1;
  const st = waterBlock(g, F, F, 1.6); waves(st, F - 2, F - 2, 24, 6, (x, z) => z > front + 1.5 && Math.abs(x) > 3);
  const holes = [{x: -sx, w: 5, h: 5.6}, {x: 0, w: 21.3, h: 9.4}, {x: sx, w: 5, h: 5.6}], e = 2;
  P(g, cached('bunk4', () => ext(comb([[bw / 2, -2], [bw / 2, bh - e], [bw / 2 - e * .4, bh - e * .3], [bw / 2 - e, bh], [-bw / 2 + e, bh], [-bw / 2 + e * .4, bh - e * .3], [-bw / 2, bh - e], [-bw / 2, -2]], holes.map(q => ({x: q.x, pts: archPts(q.w, q.h, 3, 18)})), -2), bd, .15)), CON(), 0, 0, bz);
  P(g, plate(bw - .6, bd + .4, .8, 1.4, 0, .25), COD(), 0, bh - .3, bz); P(g, plate(bw - 3, bd - 2, .9, 1, 0, .3), CON(), 0, bh + .4, bz);
  const ry = bh + 1.25; P(g, cached('bfl4', () => row(plate(bw - 4, .6, .24, .12), 5, -bd / 2 + 2.4, bd / 2 - 2.4)), M(), 0, ry, bz);
  for (const s of [-1, 1]) P(g, cached('but4', () => row(ext([[0, -2], [1, -2], [0, bh - 3]], 1.1, .08), 5, -bd / 2 + 2, bd / 2 - 2)), COD(), s * (bw / 2 - .1), 0, bz, 0, s < 0 ? Math.PI : 0);
  for (const q of holes) pen(g, q.x, bz, bd, q.w, q.h, p);
  dockedSub(g, 0, front - 3, 1.9, -.5); for (const s of [-1, 1]) dockedSub(g, s * sx, front - 1.6, .95);
  P(g, cached('mt4', () => new THREE.TorusGeometry(1, .18, 8, 24)), glow(AC.glow), 0, 10.85, front + .2);
  for (const [i, x] of [-11.4, 11.4, -18, 18].entries()) { const r = x < 0; P(g, lathe([[0, -.4], [.6, -.4], [.65, .2], [.3, 1.4], [0, 1.5]], 12), r ? toon(0xd84a3a) : toon(0x3ea65a), x, 0, F / 2 - 1.8 - (i > 1 ? 4 : 0)); P(g, sph(.2, 8, 6), bl[r ? 0 : 1], x, 1.65, F / 2 - 1.8 - (i > 1 ? 4 : 0)); }
  // roof: command block with radar, sonar dome, vents, cranes
  office(g, 10.5, ry, bz + 5, 7, 6, 3.6); const rad = radarDish(g, 10.5, ry + 3.6, bz + 6, 1.6);
  P(g, lathe([[0, 0], [3.1, 0], [3.1, .8], [2.7, .9], [2.5, 2], [1.6, 3], [0, 3.4]], 28), L(), 0, ry, bz - 5.5); P(g, tor(3, .16, 32), p, 0, ry + .85, bz - 5.5, Math.PI / 2); P(g, tor(2.05, .1, 28), M(), 0, ry + 2.6, bz - 5.5, Math.PI / 2);
  P(g, cached('vt4', () => row(lathe([[0, 0], [.75, 0], [.75, 1.8], [1, 1.95], [1, 2.4], [0, 2.6]], 14), 3, 7.5, 15, 'x')), L(), 0, ry, bz - 8.4);
  P(g, latticeMast(1, 8, .14), ME(), -7.5, ry, bz - 8); P(g, sph(.22, 8, 6), RED(), -7.5, ry + 8.2, bz - 8);
  cranes.push(towerCrane(g, -14.5, bz + 6, ry, 9, 11, 1.4), towerCrane(g, -14.5, bz - 6, ry, 13, 10, 1.4));
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, -1, front + 2), anim: t => {
    setPulse(p, .5 + .5 * Math.sin(t * 2)); bl.forEach((b, i) => setPulse(b, Math.sin(t * 3 + i * 2) > .5 ? 1 : .2)); rad.rotation.y = t;
    cranes.forEach((c, i) => { c.rotation.y = (i ? 1.5 : 1.1) + Math.sin(t * .3 + i * 2) * .5; c.userData.hook.position.y = .1 + Math.sin(t * .8 + i) * .4; });
  }};
  return g;
}

// ================= NAVAL PLATFORM: floating dock with a 21-wide basin =================
export function navalPlatform4() {
  const g = G(), p = pulse(AC.glow), cranes = [];
  const dw = 21, wt = 4.4, wh = 6, dl = F - 2, wx = dw / 2 + wt / 2, sd = 6, sz = -dl / 2 + sd / 2 + .1, top = wh + .2;
  const st = waterBlock(g, F + .3, F + .3, 5); waves(st, F, F, 26, 9, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 18.6 && Math.abs(Math.abs(x) - wx) > wt / 2 + .5 && z > sz + sd / 2 + 1 && Math.abs(x) > (z < 13 ? 7.5 : 0));
  const wall = pontoon(dl, wt, wh), boll = cached('boll4', () => lathe([[0, 0], [.3, 0], [.27, .5], [.42, .62], [0, .7]], 10));
  for (const s of [-1, 1]) {
    const x = s * wx;
    P(g, wall, M(), x, 0, 0); P(g, plate(wt * .94, dl - 1.8, .28, .4), L(), x, wh - .05, -.35);
    P(g, cached('n4p', () => merge([[box(.1, .4, dl - 2.8), 0, 1, 0], ...Array.from({length: 8}, (_, i) => [plate(.14, 1.9, 2.2, .05), 0, 2.4, -dl / 2 + 3 + i * (dl - 6.5) / 7])])), L(), x + s * (wt / 2 + .01), 0, 0);
    P(g, cached('n4b', () => row(boll, 9, -dl / 2 + 8, dl / 2 - 2)), D(), x - s * (wt / 2 - .45), top, 0);
    P(g, cached('n4l', () => row(box(.12, .5, .9), 9, -dl / 2 + 7.5, dl / 2 - 3)), p, x - s * wt / 2, wh * .6, 0);
    P(g, plate(.5, dl - 8, .16, .05), ME(), x, top, 1.6);
    lamp(g, x + s * 1.7, top, dl / 2 - 2.4, p, 2.6); lamp(g, x + s * 1.7, top, 0, p, 2.6);
  }
  P(g, plate(dw + .5, sd, wh + 1.4, .4), M(), 0, -1.4, sz); P(g, plate(dw + .5, sd + .1, .28, .4), L(), 0, wh - .06, sz);
  P(g, plate(12, .3, 3.8, .2), D(), 0, .3, sz + sd / 2); P(g, cached('n4s', () => row(box(.35, 2.6, .12), 8, -5, 5, 'x')), p, 0, 2.2, sz + sd / 2 + .18);
  const hz = sd / 2 + .4;
  hullFrame(g, 0, 2.6, hz, 28.5, 14, 4, toon(0x9aa3ab), ME(), {t: .26, seg: 11});
  P(g, plate(7, 5.4, 2, .4), toon(0xb9c0c7), 0, 2.65, hz - 6.4); P(g, plate(4.4, 3.4, 2, .3), toon(0xb9c0c7), 0, 4.6, hz - 6.8); P(g, lathe([[0, 0], [1.9, 0], [1.9, .5], [0, .5]], 24), toon(0x7f8890), 0, 2.65, hz - 1.2);
  // command island, helipad, radar on the stern
  office(g, -5.2, top, sz, 9, 4.8, 3.8); P(g, plate(4.6, 3, 2.2, .4), L(), -5.2, top + 4, sz); P(g, plate(4.8, 3.2, .8, .4), WIN(), -5.2, top + 4.7, sz); P(g, plate(5, 3.4, .3, .4), M(), -5.2, top + 6.1, sz);
  const rad = radarDish(g, -5.2, top + 6.35, sz, 1.5);
  P(g, lathe([[0, 0], [2.9, 0], [2.8, .3], [0, .3]], 32), D(), 5.4, top, sz); P(g, tor(2.4, .1, 32), AMB(), 5.4, top + .32, sz, Math.PI / 2); P(g, hMark(), L(), 5.4, top + .32, sz, 0, 0, 0, false);
  const g1 = gantry(g, 2 * wx, 11.5, 0, top + .16, -2, 1.8), g2 = gantry(g, 2 * wx, 11.5, 0, top + .16, 10, 1.8);
  cranes.push(towerCrane(g, wx, sz + .4, top, 19.5, 12, 1.4), towerCrane(g, -wx, sz + .4, top, 21.5, 11, 1.4));
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, dl / 2 - 1), anim: t => {
    setPulse(p, .5 + .5 * Math.sin(t * 2.4)); rad.rotation.y = t;
    cranes.forEach((c, i) => { c.rotation.y = (i ? 1.1 : -1.1) + Math.sin(t * .28 + i * 2.5) * .45; c.userData.hook.position.y = .2 + Math.sin(t * .8 + i) * .4; });
    g1.g.position.z = -4 + Math.sin(t * .3) * 3; g2.g.position.z = 9.5 + Math.sin(t * .26 + 2) * 3; g1.tr.position.x = Math.sin(t * .5) * 8; g2.tr.position.x = Math.sin(t * .6 + 2) * 8;
  }};
  return g;
}
