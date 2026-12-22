// Aegis Union Apex (tier 4) factories, footprint 40x40, exits at least 20 wide: each one is a monument of its own.
// Shape kit: factories_a.js. Building kit (hall, office, chimney, slab ...): factories_tiers_a.js.
import * as THREE from 'three';
import {P, G, toon, glow, loft, lathe, cyl, sph} from './lib.js';
import {AC} from './models_a.js';
import {plate, ext, band, archPts, exitAt, pulse, setPulse, phases, waterBlock, waves, nanoArm, cached, comb, box, beam, row, cap, tor,
  latticeMast, latticeJib, hullFrame, hangar, radarDish, towerCrane, lamp, base, treads, dockedSub, pen, pontoon} from './factories_a.js';
import {M, L, D, ME, CON, COD, ASP, WOOD, SKIN, AMB, RED, HOT, WIN, slab, prof, beams, many, hall, chimney, office, quay, buoys} from './factories_tiers_a.js';

const F = 40, PI = Math.PI, H = PI / 2;
const taper = (w0, d0, w1, d1, h, n = 5) => loft([{z: 0, w: w0, h: d0, n}, {z: h, w: w1, h: d1, n}], 24).rotateX(-H);

// ================= TANK FACTORY: a blast furnace behind a fortress gate with glowing slag channels =================
export function tankFactory4() {
  const g = G(), p = pulse(AC.glow), hot = pulse(0xff9a3c); base(g, F); const k = G(); k.position.y = .5; g.add(k);
  // furnace
  const fz = -11.6; P(k, lathe([[0, 0], [7.6, 0], [7.6, 2.6], [6.7, 3.6], [7.1, 10], [6.2, 14.5], [4.2, 19.5], [3.6, 23.5], [0, 23.5]], 36), L(), 0, 0, fz);
  many(k, [[new THREE.CylinderGeometry(7.12, 7.05, 1, 36), 0, 9, 0], [new THREE.CylinderGeometry(6.05, 6.55, 1, 36), 0, 14.2, 0], [new THREE.CylinderGeometry(4.1, 4.5, .9, 36), 0, 19.4, 0]], M(), 0, 0, fz);
  P(k, lathe([[3.4, 0], [5.3, 0], [5.3, .5], [3.4, .5]], 32), ME(), 0, 23, fz); P(k, tor(5.2, .09, 32), M(), 0, 24.6, fz, H); many(k, Array.from({length: 12}, (_, i) => [box(.12, 1.2, .12), Math.sin(i * PI / 6) * 5.2, 24, Math.cos(i * PI / 6) * 5.2]), M(), 0, 0, fz);
  P(k, lathe([[2.6, 0], [3.1, 0], [2.6, 3], [2.9, 4.4], [2.3, 4.4], [2.1, 3]], 28), D(), 0, 23.4, fz); P(k, sph(2.05, 18, 10), hot, 0, 26.6, fz);
  many(k, Array.from({length: 18}, (_, i) => { const a = i / 18 * PI * 2; return [box(.6, 2.6, .25), Math.sin(a) * 6.72, 12, Math.cos(a) * 6.72, -.17, a]; }), hot, 0, 0, fz);
  P(k, tor(8, .7, 44), ME(), 0, 6.4, fz, H); many(k, Array.from({length: 10}, (_, i) => { const a = i / 10 * PI * 2 + .2; return [beam([Math.sin(a) * 8, 6.2, Math.cos(a) * 8], [Math.sin(a) * 6.6, 4, Math.cos(a) * 6.6], .5)]; }), D(), 0, 0, fz);
  // downcomers to the two great stacks
  for (const s of [-1, 1]) {
    chimney(k, s * 15.6, 0, -15.4, 31, 1.75); chimney(k, s * 16.4, 0, -9.6, 24, 1.2, toon(0xb8674c));
    beams(k, [[[s * 3.6, 21.6, fz], [s * 9.6, 21.6, fz - 1], 1.3], [[s * 9.4, 22, fz - 1], [s * 14.6, 12, -15], 1.3]], ME()); P(k, sph(.95, 14, 10), D(), s * 9.5, 21.6, fz - 1);
  }
  // gate block
  const h = 14.4, len = 12.6, zc = -.6, v = hall(k, [[17.2, 0], [16, 11.6], [13.6, h], [-13.6, h], [-16, 11.6], [-17.2, 0]], len, 20.6, 10.4, 0, 0, zc, {p, fw: .9, bay: 10, body: CON(), c: 1.2}), zf = v.front;
  many(k, [-1, 1].flatMap(s => [0, 1, 2].map(i => [ext([[0, 0], [2.2, 0], [0, 10]], 1.3, .1), s * 16.5, 0, zc - 4.6 + i * 3.9, 0, s < 0 ? PI : 0, 0])), M());
  slab(k, 19, 2.6, 7, L(), 0, h - .1, zc - .6, .6); slab(k, 19.15, .8, 7.15, WIN(), 0, h + .9, zc - .6, .6); slab(k, 19.6, .4, 7.6, M(), 0, h + 2.4, zc - .6, .7);
  // pylons with molten channels, ladle rail between them
  for (const s of [-1, 1]) {
    P(k, taper(5, 5.4, 3.5, 3.8, 20), L(), s * 13.7, 0, zf + .3); P(k, taper(4.1, 4.4, 3, 3.2, 1.6), M(), s * 13.7, 19.8, zf + .3); many(k, [0, 1, 2, 3].map(i => [box(.7 - i * .06, 3.4, .3), 0, 3 + i * 4.3, 2.63 - i * .185, -.04]), hot, s * 13.7, 0, zf + .3); P(k, sph(.3, 8, 6), RED(), s * 13.7, 21.7, zf + .3);
    slab(k, 1.5, .5, 12, COD(), s * 11.7, 0, 13, .1); P(k, box(.8, .06, 11.5), hot, s * 11.7, .53, 13); slab(k, 4.4, 1.5, 4.4, COD(), s * 15.7, 0, 16, .4); P(k, lathe([[0, 0], [1.6, 0], [1.9, 1.4], [1.7, 1.4], [1.5, .9], [0, .9]], 20), D(), s * 15.7, 1.4, 16); P(k, cyl(1.55, 1.55, .1, 20), hot, s * 15.7, 2.4, 16);
  }
  slab(k, 25, 1.7, 1.8, M(), 0, 15.4, zf + 2.4, .2); many(k, [[box(24, .3, .1), 0, 16.3, .95]], AMB(), 0, 0, zf + 2.4);
  const lad = G(); lad.position.set(0, 15.4, zf + 2.4); k.add(lad); slab(lad, 2.6, .8, 2.4, D(), 0, -.7, 0); beams(lad, [[[-1.5, -3, 0], [-.7, -.5, 0], .16], [[1.5, -3, 0], [.7, -.5, 0], .16]], D()); P(lad, lathe([[0, -4.6], [1.1, -4.6], [1.6, -2.6], [1.4, -2.6], [1.3, -3], [0, -3]], 20), ME()); P(lad, cyl(1.3, 1.3, .1, 20), hot, 0, -2.92, 0);
  const ad = F / 2 - zf - .4; P(k, plate(21.6, ad, .06, .4), ASP(), 0, 0, zf + ad / 2); for (const q of [2.6, 4.6]) treads(k, 0, .06, zf + ad / 2, ad - .6, q);
  for (const s of [-1, 1]) lamp(k, s * 18.6, 0, 18.6, p, 4);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .6, zf + 2.4), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.6)); setPulse(hot, .75 + .25 * Math.sin(t * 1.7)); lad.position.x = Math.sin(t * .35) * 8.5; }};
  return g;
}

// ================= ROBOT FACTORY: a stepped octagon tower with a cathedral gate, flying buttresses and a halo =================
export function botLab4() {
  const g = G(), p = pulse(AC.glow), arms = []; base(g, F); const k = G(); k.position.y = .5; g.add(k); const cz = -8;
  const oct = pts => { const q = lathe(pts, 8); q.rotateY(PI / 8); return q; };
  P(k, oct([[0, 0], [11.9, 0], [11.9, 1.4], [11.4, 2], [11.1, 12.4], [10.3, 13.4], [0, 13.4]]), L(), 0, 0, cz); P(k, oct([[0, 0], [9.3, 0], [8.9, 8], [8, 8.9], [0, 8.9]]), L(), 0, 13.2, cz); P(k, oct([[0, 0], [6.9, 0], [6.4, 7], [5.6, 7.8], [0, 7.8]]), L(), 0, 22, cz);
  P(k, lathe([[0, 0], [4.4, 0], [4.4, 1], [2.6, 3.4], [1.2, 7.6], [.3, 9.6], [0, 9.6]], 28), M(), 0, 29.6, cz); P(k, sph(.55, 12, 8), p, 0, 39.4, cz);
  P(k, oct([[10.6, 0], [11.8, 0], [11.8, .9], [10.6, .9]]), M(), 0, 12.2, cz); P(k, oct([[8.6, 0], [9.6, 0], [9.6, .8], [8.6, .8]]), M(), 0, 21, cz); P(k, oct([[6.1, 0], [7.1, 0], [7.1, .7], [6.1, .7]]), M(), 0, 28.6, cz);
  // tall lancet windows on every face
  const lan = [], put = (r, y, h, w, n, skip) => { for (let i = 0; i < 8; i++) { if (skip && i === 0) continue; const a = i * PI / 4; for (let j = 0; j < n; j++) { const o = (j - (n - 1) / 2) * w * 2.1; lan.push([ext(archPts(w, h, 1.6, 8), .3, 0), Math.sin(a) * r + Math.cos(a) * o, y, Math.cos(a) * r - Math.sin(a) * o, 0, a]); } } };
  put(10.62, 4, 6, 1.4, 2, true); put(8.66, 15, 4.6, 1.1, 2, false); put(6.48, 23.4, 3.8, .95, 2, false); many(k, lan, WIN(), 0, 0, cz);
  // flying buttresses on the diagonals
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = sx * 16.8, z = sz > 0 ? 3.4 : -17.4; P(k, taper(3.6, 3.6, 2.4, 2.4, 17), M(), x, 0, z); P(k, lathe([[0, 0], [1.5, 0], [0, 3.6]], 4).rotateY(PI / 4), L(), x, 16.9, z); beams(k, [[[x, 15.4, z], [sx * 5.8, 20.6, cz + sz * 5.8], 1.3], [[x, 9, z], [sx * 7.6, 12.2, cz + sz * 7.6], 1.1]], L()); }
  // cathedral gate
  for (const s of [-1, 1]) { P(k, lathe([[0, 0], [3.4, 0], [3.4, 5], [3.7, 5.1], [3.7, 5.7], [3, 7.2], [1.6, 8.4], [0, 8.8]], 28), L(), s * 15.6, 0, -8.4); P(k, tor(3.6, .22, 28), M(), s * 15.6, 5.4, -8.4, H); P(k, cyl(3.44, 3.44, 1.2, 28), WIN(), s * 15.6, 3.2, -8.4); P(k, cyl(.5, .6, .9, 14), ME(), s * 15.6, 8.9, -8.4); }
  const v = hangar(k, 25.4, 19.6, 11, 0, 0, 3.2, {n: 2, ribs: 3, dw: 20.6, dh: 16, doorN: 2.4, p, bay: 5.2, vents: false}), zf = v.front; P(k, tor(1.2, .2, 28), glow(AC.glow), 0, 18, zf - .35);
  const ad = F / 2 - zf - .4, pz = zf + ad / 2 + .2; P(k, plate(24, ad, .06, .5), ASP(), 0, 0, zf + ad / 2);
  P(k, lathe([[0, 0], [10.4, 0], [10.4, .12], [10, .24], [0, .24]], 48), COD(), 0, .02, F / 2 - 10.6); many(k, [[new THREE.TorusGeometry(9.5, .12, 6, 56), 0, 0, 0, H], [new THREE.TorusGeometry(3.4, .1, 6, 32), 0, 0, 0, H]], p, 0, .3, F / 2 - 10.6);
  for (const s of [-1, 1]) { arms.push(nanoArm(k, s * 13.4, 0, 11, s * -1.2, [M(), ME()], p, 2.3), nanoArm(k, s * 13.6, 0, 17, s * -1.9, [M(), ME()], p, 2)); office(k, s * 17.4, 0, 15, 3.6, 6, 4.4, 1); }
  // halo around the spire
  const halo = G(); halo.position.set(0, 34, cz); k.add(halo); P(halo, tor(7.4, .42, 56), L(), 0, 0, 0, H); P(halo, tor(7.4, .16, 56), p, 0, .42, 0, H); for (let i = 0; i < 4; i++) { const a = i * H; P(halo, beam([Math.sin(a) * 1.6, -.4, Math.cos(a) * 1.6], [Math.sin(a) * 7.2, 0, Math.cos(a) * 7.2], .4), M()); }
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .78, pz), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 3)); arms.forEach((a, i) => a.userData.swing(t * .8 + i * 1.7)); halo.rotation.y = t * .3; }};
  return g;
}

// ================= AIRFIELD: a horseshoe terminal round a launch pad, with a control spire and two catapults =================
export function airfield4() {
  const g = G(), p = pulse(AC.glow), ph = phases(AC.glow, 4); base(g, F); const k = G(); k.position.y = .5; g.add(k); const cz = -.4, gap = .98, sw = PI * 2 - gap * 2;
  const arc = (pts, seg, mat, a = gap, l = sw) => P(k, new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, a, l), mat, 0, 0, cz);
  arc([[12.7, 0], [19.2, 0], [19.2, 6.2], [18.4, 8], [16, 9], [13.6, 7.8], [12.7, 6.2], [12.7, 0]], 40, L()); arc([[19, 5.2], [19.5, 5.2], [19.5, 6], [19, 6]], 40, M()); arc([[12.5, 6.1], [12.9, 6.1], [12.9, 6.9], [12.5, 6.9]], 40, M()); arc([[14.7, 8.6], [17.2, 8.6], [16.8, 9.5], [15.1, 9.5]], 40, M()); arc([[19.24, 2.4], [19.3, 2.4], [19.3, 4], [19.24, 4]], 40, WIN());
  // hangar gates facing the pad
  const N = 7, an = Array.from({length: N}, (_, i) => gap + .36 + i * (sw - .72) / (N - 1)), at = (geo, r, y, a) => [geo, Math.sin(a) * r, y, Math.cos(a) * r, 0, a + PI], ga = archPts(5.4, 4.7, 3, 14);
  many(k, an.map(a => at(ext(ga, .3, 0), 12.66, 0, a)), glow(0x1c5a78), 0, 0, cz); many(k, an.map(a => at(ext(band(archPts(6.6, 5.3, 3, 14), ga), .7, .06), 12.55, 0, a)), M(), 0, 0, cz); many(k, an.flatMap(a => [at(box(3.4, .18, .2), 12.42, 3.7, a), at(box(.2, 3.4, .2), 12.42, 1.7, a)]), D(), 0, 0, cz); many(k, an.map(a => at(box(4.6, .16, .2), 12.1, 4.98, a)), AMB(), 0, 0, cz);
  many(k, an.slice(0, -1).map((a, i) => { const m = (a + an[i + 1]) / 2; return at(plate(1.3, 1.6, 10.2, .3), 16, 0, m); }), M(), 0, 0, cz);
  // end towers close the horseshoe
  for (const s of [-1, 1]) { const x = s * Math.sin(gap) * 15.95, z = cz + Math.cos(gap) * 15.95; P(k, lathe([[0, 0], [4.1, 0], [4.1, .8], [3.8, 1.2], [3.6, 11], [0, 11]], 30), L(), x, 0, z); P(k, cyl(3.68, 3.68, 1.4, 30), WIN(), x, 9.2, z); P(k, lathe([[0, 0], [4.1, 0], [4.1, .7], [2.6, 2], [0, 2.6]], 30), M(), x, 10.9, z); P(k, cyl(.06, .08, 2.6, 6), ME(), x, 14.6, z); P(k, sph(.24, 8, 6), RED(), x, 16, z); }
  // launch pad
  P(k, lathe([[0, 0], [11.6, 0], [11.6, .3], [11, .9], [0, .9]], 56), COD(), 0, 0, cz); P(k, cyl(10.4, 10.4, .1, 56), ASP(), 0, .92, cz); many(k, [[new THREE.TorusGeometry(10.7, .16, 6, 64), 0, 0, 0, H], ...Array.from({length: 16}, (_, i) => [sph(.24, 8, 6), Math.sin(i * PI / 8) * 11.2, -.1, Math.cos(i * PI / 8) * 11.2])], p, 0, .98, cz); P(k, tor(6.6, .12, 44), AMB(), 0, .99, cz, H); many(k, [[box(1.1, .05, 6.4), -2], [box(1.1, .05, 6.4), 2], [box(3.2, .05, 1.1)]], L(), 0, .99, cz, false);
  // twin catapults
  P(k, plate(12.6, 9.6, .3, .3), ASP(), 0, 0, 14.7); for (const s of [-1, 1]) { slab(k, 1.5, .5, 11.4, ME(), s * 3.6, .2, 13.6, .15); P(k, box(.3, .1, 11), D(), s * 3.6, .74, 13.6); slab(k, 1.2, .5, 1.6, AMB(), s * 3.6, .7, 9.6, .1); ph.forEach((m, j) => many(k, [0, 1, 2].map(i => [box(.3, .12, .6), s * 5.4, .36, 10.7 + (i * 4 + j) * .72]), m)); }
  P(k, box(.2, .04, 9), L(), 0, .32, 14.7); for (const s of [-1, 1]) { P(k, lathe([[0, 0], [2.2, 0], [2.2, 3], [1.6, 4], [0, 4.2]], 22), L(), s * 16.6, 0, 16.4); P(k, tor(2.24, .14, 22), M(), s * 16.6, 2.2, 16.4, H); P(k, lathe([[0, 0], [1.5, 0], [1.5, 2.2], [1.1, 2.9], [0, 3]], 20), L(), s * 12.4, 0, 17.8); }
  // control spire at the back of the ring
  const S = G(); S.position.set(0, 0, -16.2); k.add(S); P(S, lathe([[0, 0], [3.4, 0], [3.2, 9], [1.9, 14], [1.6, 24], [0, 24]], 32), L()); many(S, [11, 15.4, 19.6].map((y, i) => [new THREE.CylinderGeometry([2.62, 1.9, 1.76][i], [2.9, 1.98, 1.84][i], .8, 32), 0, y, 0]), M());
  P(S, lathe([[0, 0], [1.8, 0], [4.6, 2], [4.6, 2.4], [0, 2.4]], 36), M(), 0, 23); P(S, lathe([[4.3, 0], [4.8, 1.5], [4.2, 1.5], [3.8, 0]], 36), WIN(), 0, 25.4); P(S, lathe([[0, 0], [4.9, 0], [4.8, .5], [2.6, 1.3], [0, 1.4]], 36), L(), 0, 26.9); P(S, cyl(.5, .7, 2, 14), ME(), 0, 29); P(S, sph(.26, 8, 6), RED(), 0, 32.6);
  const bar = G(); bar.position.y = 30.15; S.add(bar); P(bar, plate(8.6, .6, 1.9, .2), L(), 0, 0, .4); P(bar, plate(8.7, .3, .4, .1), M(), 0, .7, .75); P(bar, cyl(.5, .6, 1.8, 12), D(), 0, .6, -.2); P(S, cyl(.07, .1, 1.4, 6), ME(), 0, 32);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 1.6, cz), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.2)); ph.run(t, 6); bar.rotation.y = t; }};
  return g;
}

// ================= HARBOR: a goliath portal straddling the building dock, a tiered harbour fort =================
export function harbor4() {
  const g = G(), p = pulse(AC.glow), st = waterBlock(g, F, F, 1.2), ld = 11.4, qz = quay(g, F, ld, 14), dw = 21, ww = 2, dl = F - ld - .9;
  waves(st, F - 2, F - 2, 22, 4, (x, z) => z > qz + 1 && (Math.abs(x) > 13.4 ? Math.hypot(Math.abs(x) - 16.4, z - 14.6) > 4.4 : Math.abs(x) > (z < 13 ? 7.6 : 0) && Math.abs(x) < 9.8));
  for (const s of [-1, 1]) {
    const x = s * (dw / 2 + ww / 2); P(g, plate(ww, dl, 3.1, .3), CON(), x, -2.2, qz + dl / 2 + .1); P(g, plate(ww + .1, dl + .1, .24, .3), M(), x, .85, qz + dl / 2 + .1); many(g, [box(.36, .2, dl - 1)].map(q => [q, x, 1.12, qz + dl / 2]), ME()); many(g, Array.from({length: 7}, (_, i) => [box(.1, .35, .9), x - s * (ww / 2 + .02), .35, qz + 2 + i * (dl - 4) / 6]), p);
    // round breakwater bastions at the mouth
    P(g, lathe([[0, -2.2], [3.5, -2.2], [3.5, 2.6], [3.9, 2.7], [3.9, 3.5], [0, 3.5]], 28), CON(), s * 16.2, 0, 14.6); P(g, tor(3.6, .2, 28), M(), s * 16.2, 1.6, 14.6, H); P(g, lathe([[0, 0], [2, 0], [1.6, 3], [2.1, 3.1], [2.1, 3.5], [0, 3.5]], 22), L(), s * 16.2, 3.4, 14.6); P(g, cyl(1.2, 1.2, 1.3, 16), s < 0 ? RED() : glow(0x5aff7a), s * 16.2, 7.4, 14.6); P(g, lathe([[0, 0], [1.8, 0], [1.3, .7], [0, 1.2]], 20), M(), s * 16.2, 8, 14.6); beams(g, [[[s * 12.6, 1.6, 14.6], [s * 13.2, 1.6, 14.6], 1.4]], ME());
  }
  const hz = qz + dl * .5; hullFrame(g, 0, 1.9, hz, dl * .88, 13.5, 3, SKIN(), ME(), {t: .24, seg: 11}); slab(g, 6, 1.8, 4.6, toon(0xb9c0c7), 0, 1.95, hz - 7, .4); slab(g, 3.6, 1.6, 2.8, toon(0xb9c0c7), 0, 3.7, hz - 7.4, .3); P(g, lathe([[0, 0], [1.9, 0], [1.8, .8], [0, .8]], 24), toon(0x7f8890), 0, 1.95, hz - 2);
  // goliath portal: tapered box legs on bogies, twin girders, control pods
  const gol = G(); gol.position.y = 1.2; g.add(gol); const gw = dw / 2 + ww / 2, gh = 25;
  for (const s of [-1, 1]) { slab(gol, 1.6, 1.3, 11, D(), s * gw, 0, 0, .3); for (const z of [-1, 1]) { const leg = P(gol, loft([{z: 0, w: 1.9, h: 2, n: 5}, {z: gh, w: 1.9, h: 2.8, n: 5}], 20).rotateX(-H), L(), s * gw, .9, z * 4.2); leg.rotation.x = -z * .098; } slab(gol, 1.96, 1.2, 6.6, M(), s * gw, 9.4, 0, .3); slab(gol, 1.96, 1, 5.4, M(), s * gw, 17, 0, .3); many(gol, [-1, 1].map(z => [cyl(.7, .7, .4, 14), s * (gw + .98), .5, z * 3.6, 0, 0, H]), ME()); }
  slab(gol, dw + 7, 3.2, 2, M(), 0, gh - .2, -2, .3); slab(gol, dw + 7, 3.2, 2, M(), 0, gh - .2, 2, .3); many(gol, [-3.04, 3.04].flatMap(z => Array.from({length: 9}, (_, i) => [box(1.5, .5, .08), -12 + i * 3, gh + 1.4, z])), AMB()); slab(gol, 3.4, 2.4, 5.4, L(), -gw - .6, gh + 2.9, 0, .4); slab(gol, 3.5, .8, 5.5, WIN(), -gw - .6, gh + 4, 0, .4); for (const s of [-1, 1]) P(gol, sph(.26, 8, 6), RED(), s * 13.6, gh + 3.3, 2);
  const trs = [-4.5, 5].map((x, i) => { const t = G(); t.position.set(x, gh + 3, 0); gol.add(t); slab(t, 3, 1.2, 5, i ? L() : COD(), 0, 0, 0, .2); beams(t, [-1, 1].map(s => [[s * .7, 0, 0], [s * .7, -14 - i * 3, 0], .12]), D()); slab(t, 2.6, 1, 1.6, AMB(), 0, -15 - i * 3, 0, .2); return t; });
  // harbour fort on the quay: round keep in three tiers with the beacon, big ship hall, office
  P(g, lathe([[0, 0], [4.6, 0], [4.4, 7], [4.9, 7.2], [4.9, 8], [3.4, 8], [3.2, 14], [3.7, 14.2], [3.7, 15], [2.2, 15], [2, 20], [2.6, 20.2], [2.6, 20.8], [0, 20.8]], 34), L(), 14.6, 1, -14.4); many(g, [[new THREE.CylinderGeometry(4.95, 4.95, .5, 34), 0, 7.6, 0], [new THREE.CylinderGeometry(3.75, 3.75, .5, 34), 0, 14.6, 0]], M(), 14.6, 1, -14.4); many(g, [[4.42, 3.6, 10], [3.24, 11, 8]].flatMap(([r, y, n]) => Array.from({length: n}, (_, i) => [box(.8, 1.7, .2), Math.sin(i / n * PI * 2) * r, y, Math.cos(i / n * PI * 2) * r, 0, i / n * PI * 2])), WIN(), 14.6, 1, -14.4);
  const bm = pulse(AC.glow); P(g, cyl(1.7, 1.7, 2, 20), bm, 14.6, 22.8, -14.4); P(g, lathe([[0, 0], [2.4, 0], [1.8, 1.2], [0, 2.2]], 24), M(), 14.6, 23.7, -14.4);
  hangar(g, 15, 10, 9, -11.6, 1, -15, {ribs: 5, door: .7, doorH: .68, n: 2.8, p}); office(g, 2.6, 1, -15.6, 9, 5.4, 6, 3); const rad = radarDish(g, 3, 7.4, -15.6, 1.4);
  const c2 = plate(1.7, 3, 1.3, .06); for (const [q, m] of [[0, M()], [1, L()], [2, WOOD()]]) many(g, Array.from({length: 9}, (_, i) => i).filter(i => i % 3 === q).map(i => [c2, -1 + (i % 5) * 2, 1 + (i > 4 ? 1.3 : 0), -10.9]), m);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, F / 2 - 1), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.4)); setPulse(bm, .55 + .45 * Math.sin(t * 1.6)); gol.position.z = qz + 14.4 + Math.sin(t * .22) * 6.5; trs[0].position.x = -4.6 + Math.sin(t * .4) * 3; trs[1].position.x = 5 + Math.sin(t * .5 + 2) * 3; rad.rotation.y = t; }};
  return g;
}

// ================= SUBMARINE YARD: a banded sea dome with a 21-wide sea gate and a sonar crown =================
export function subYard4() {
  const g = G(), p = pulse(AC.glow), st = waterBlock(g, F, F, 1.6), R = 15, cz = -4.7, dh = 16.5, zf = 17.6, bd = 10.6, bz = zf - bd / 2; waves(st, F - 2, F - 2, 18, 6, (x, z) => (Math.abs(x) > 14.5 && z > 8) || z > 18.5);
  // stepped shells
  const rr = y => R * Math.sqrt(Math.max(0, 1 - (y / (dh * 1.04)) ** 2)), ys = [0, 4.4, 8.4, 11.8, 14.4], prof2 = [[0, -2], [R + .8, -2], [R + .8, .9]]; for (let i = 0; i < ys.length; i++) { const a = rr(ys[i]), b = i < ys.length - 1 ? rr(ys[i + 1]) + .55 : 4.6, y1 = i < ys.length - 1 ? ys[i + 1] : dh; prof2.push([a, ys[i] + (i ? 0 : .9)], [b, y1 - .4], [b - .1, y1]); } prof2.push([0, dh]);
  P(g, lathe(prof2, 48), CON(), 0, 0, cz); many(g, ys.slice(1).map(y => [new THREE.TorusGeometry(rr(y) + .45, .24, 6, 48), 0, y - .1, 0, H]), M(), 0, 0, cz);
  const port = new THREE.CylinderGeometry(.95, .95, .5, 18).rotateX(H), rim = new THREE.TorusGeometry(1, .2, 6, 18), pl = []; for (const [y, n, o] of [[2.7, 14, .22], [6.4, 12, 0], [10.1, 8, .39]]) for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + o, r = (rr(y - 1.9) + rr(y + 1.9)) / 2 + .32; if (y < 7 && Math.cos(a) > .3) continue; pl.push([Math.sin(a) * r, y, Math.cos(a) * r, -.18 - y * .035, a]); }
  many(g, pl.map(([x, y, z, rx, a]) => { const m = port.clone().rotateX(rx).rotateY(a); return [m, x, y, z]; }), p, 0, 0, cz); many(g, pl.map(([x, y, z, rx, a]) => { const m = rim.clone().rotateX(rx).rotateY(a).translate(Math.sin(a) * .2, 0, Math.cos(a) * .2); return [m, x, y, z]; }), M(), 0, 0, cz);
  // sea gate
  const w = 27.6, h = 13, e = 2.4; P(g, ext(comb([[w / 2 + 1.4, -2], [w / 2, h - e], [w / 2 - e, h], [-w / 2 + e, h], [-w / 2, h - e], [-w / 2 - 1.4, -2]], [{x: 0, pts: archPts(21.3, 9.4, 3, 20)}], -2), bd, .15), CON(), 0, 0, bz); pen(g, 0, bz, bd, 21.3, 9.4, p); dockedSub(g, 0, zf - 6.6, 1.7, -.5);
  slab(g, w - 4, .5, bd + .5, M(), 0, h - .1, bz, .5); slab(g, 10, 2.2, 4.6, L(), 0, h + .3, bz + 1.4, .6); slab(g, 10.1, .8, 4.7, WIN(), 0, h + 1.1, bz + 1.4, .6); slab(g, 10.5, .35, 5, M(), 0, h + 2.4, bz + 1.4, .7); P(g, new THREE.TorusGeometry(1.1, .2, 8, 24), glow(AC.glow), 0, 11.3, zf + .16);
  // flank pressure tanks and sonar masts
  for (const s of [-1, 1]) {
    const x = s * 17.4; P(g, new THREE.CapsuleGeometry(2, 9.4, 5, 20), L(), x, 1.5, -3, H); many(g, [-4, 0, 4].map(z => [new THREE.TorusGeometry(2.03, .16, 6, 24), 0, 0, z]), M(), x, 1.5, -3); many(g, [-3, 3].map(z => [box(3, 3.4, 1), 0, -1.2, z]), COD(), x, .4, -3);
    P(g, lathe([[0, -2], [2.1, -2], [2.1, 1], [1.7, 1.6], [0, 1.6]], 22), COD(), s * 17.3, 0, 11); P(g, latticeMast(1.5, 13, .2), M(), s * 17.3, 1.5, 11); P(g, lathe([[0, 0], [1.6, 0], [1.6, 1.8], [1, 2.6], [0, 2.8]], 22), L(), s * 17.3, 14.4, 11); P(g, tor(1.64, .13, 24), p, s * 17.3, 15.3, 11, H); P(g, sph(.24, 8, 6), RED(), s * 17.3, 17.4, 11);
  }
  // crown: command drum and a turning sonar ring
  P(g, lathe([[0, 0], [4.2, 0], [4.2, 2.4], [3.4, 3.2], [1.2, 3.4], [1, 9], [0, 9]], 32), L(), 0, dh - .1, cz); P(g, cyl(4.26, 4.26, 1, 32), WIN(), 0, dh + 1.4, cz); const cr = G(); cr.position.set(0, dh + 6, cz); g.add(cr); P(cr, tor(4.8, .5, 40), M(), 0, 0, 0, H); P(cr, tor(4.8, .2, 40), p, 0, .5, 0, H); beams(cr, [0, 1, 2].map(i => [[Math.sin(i * 2.094) * .8, 0, Math.cos(i * 2.094) * .8], [Math.sin(i * 2.094) * 4.7, 0, Math.cos(i * 2.094) * 4.7], .4]), ME()); many(cr, Array.from({length: 9}, (_, i) => [cyl(.34, .34, 2, 10), Math.sin(i * PI * 2 / 9) * 4.8, -.9, Math.cos(i * PI * 2 / 9) * 4.8]), D()); P(g, sph(.6, 12, 8), glow(AC.glow), 0, dh + 9.2, cz);
  const b = buoys(g, [[-14.6, 18.4, true], [14.6, 18.4, false]]);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, -1, zf + 1.6), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2)); b(t); cr.rotation.y = t * .4; }};
  return g;
}

// ================= NAVAL PLATFORM: a sea fortress with four bastions, a stepped citadel and arching hull clamps =================
export function navalPlatform4() {
  const g = G(), p = pulse(AC.glow), st = waterBlock(g, F + .3, F + .3, 3), bx = 15.2, bzz = 14.6, wh = 7; waves(st, F, F, 14, 9, (x, z) => Math.abs(x) < 9.6 && z > 16);
  for (const s of [-1, 1]) {
    // side walls
    P(g, loft([{z: -14, w: 5.4, h: wh + 2, y: wh / 2 - 1, n: 6, tb: .15}, {z: 13, w: 5.4, h: wh + 2, y: wh / 2 - 1, n: 6, tb: .15}], 24), M(), s * 13.4, 0, 0); slab(g, 5.1, .3, 26, L(), s * 13.4, wh - .06, -.5, .3); many(g, Array.from({length: 6}, (_, i) => [plate(.14, 2, 2.4, .05), s * 2.73, 2.6, -8.5 + i * 3.4]), L(), s * 13.4, 0, 0); many(g, Array.from({length: 8}, (_, i) => [box(.14, .5, 1), -s * 2.72, 4.2, -9 + i * 3]), p, s * 13.4, 0, 0);
    // bastions
    for (const f of [-1, 1]) {
      const T = G(); T.position.set(s * bx, 0, f * bzz); g.add(T); P(T, lathe([[0, -2], [4.7, -2], [4.7, .6], [4.4, 1], [4.2, 10.6], [4.8, 11.4], [4.8, 13], [4.1, 13], [4.1, 12.2], [0, 12.2]], 34), L()); many(T, [[new THREE.CylinderGeometry(4.32, 4.36, 1, 34), 0, 5, 0], [new THREE.CylinderGeometry(4.86, 4.86, .5, 34), 0, 12, 0]], M()); many(T, Array.from({length: 9}, (_, i) => [box(.7, 1.5, .2), Math.sin(i * .698) * 4.26, 8, Math.cos(i * .698) * 4.26, 0, i * .698]), WIN());
      if (f > 0) { P(T, lathe([[0, 0], [2.6, 0], [2.4, 1.6], [1.4, 2.6], [0, 2.9]], 28), M(), 0, 12.1); many(T, [-.6, .6].map(q => [cyl(.24, .24, 4.4, 10), q, 13.5, 3.2, H - .12]), ME()); P(T, sph(.24, 8, 6), RED(), 0, 15.2, 0); }
      else { P(T, lathe([[0, 0], [2.2, 0], [1.9, 3.4], [2.5, 3.6], [2.5, 4.2], [0, 5]], 28), L(), 0, 12.1); P(T, cyl(2.06, 2.12, 1, 28), p, 0, 13.8); }
    }
    many(g, [1, 2, 3].map(i => [cached('b4', () => lathe([[0, 0], [.3, 0], [.27, .5], [.42, .62], [0, .7]], 10)), s * 11.4, wh + .2, -10 + i * 5.4]), D());
  }
  // stern wall and citadel
  slab(g, 22.4, wh + 2, 6, M(), 0, -2, -15, .4); slab(g, 22.4, .3, 6.1, L(), 0, wh - .06, -15, .4); slab(g, 12, 4.4, .4, D(), 0, .4, -11.95, .2); many(g, Array.from({length: 7}, (_, i) => [box(.36, 3, .14), -4.8 + i * 1.6, 2.6, -11.7]), p);
  office(g, 0, wh + .2, -15.2, 15, 5.8, 6.4, 3); office(g, 0, wh + 6.8, -15.2, 10, 5, 5.4, 2, 0); office(g, 0, wh + 12.4, -15.2, 5.6, 4.2, 5, 2, 0); slab(g, 8.4, 1.8, 4.6, WIN(), 0, wh + 17.7, -15.2, 1); slab(g, 9, .5, 5.2, M(), 0, wh + 19.4, -15.2, 1.1); slab(g, 8, .5, 4.4, L(), 0, wh + 17.4, -15.2, 1); P(g, latticeMast(1.3, 6, .17), ME(), 0, wh + 19.8, -15.2); slab(g, 1.7, .25, 1.7, D(), 0, wh + 25.7, -15.2, .1); const bar = G(); bar.position.set(0, wh + 26, -15.2); g.add(bar); P(bar, plate(7, .5, 1.3, .15), L()); P(bar, cyl(.2, .2, .8, 8), ME()); const rad = radarDish(g, -3, wh + 19.8, -15, 1.3); P(g, sph(.24, 8, 6), RED(), 0, wh + 27.3, -15.2); P(g, cyl(.06, .08, 1, 6), ME(), 0, wh + 26.8, -15.2);
  // hull and the arching clamps over it
  const hz = 3.2; hullFrame(g, 0, 2.6, hz, 28, 13.6, 4, SKIN(), ME(), {t: .26, seg: 11}); slab(g, 7, 2, 5.4, toon(0xb9c0c7), 0, 2.65, hz - 6.4, .4); slab(g, 4.4, 2, 3.4, toon(0xb9c0c7), 0, 4.6, hz - 6.8, .3); P(g, lathe([[0, 0], [1.9, 0], [1.9, .8], [0, .8]], 24), toon(0x7f8890), 0, 2.65, hz - 1.2);
  const arc = new THREE.TorusGeometry(10.4, .75, 8, 22, PI * .47), arc2 = new THREE.TorusGeometry(11.5, .22, 6, 22, PI * .42), tips = [];
  for (const z of [-3.6, 7.4]) for (const s of [-1, 1]) { const A = G(); A.position.set(s * 13.4, wh + .1, z); A.rotation.y = s > 0 ? 0 : PI; g.add(A); slab(A, 3.2, 2, 3.6, L(), 0, 0, 0, .4); slab(A, 3.3, .4, 3.7, M(), 0, 1.7, 0, .4); P(A, arc, M(), -10.4, 1, 0); P(A, arc2, L(), -10.4, 1, 0); const tip = G(); tip.position.set(-10.1, 11.4, 0); A.add(tip); P(tip, cyl(.9, .7, 1.4, 14), D(), 0, -.4); P(tip, cyl(.1, .1, 4, 6), D(), 0, -2.6); slab(tip, 1.2, .8, 1.8, AMB(), 0, -5, 0, .15); tips.push(tip); }
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, 19), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.4)); bar.rotation.y = -t * 1.2; rad.rotation.y = t; tips.forEach((q, i) => { q.rotation.z = Math.sin(t * .7 + i * 1.4) * .08; }); }};
  return g;
}
