// Aegis Union factories, tiers 1-3 (tier 4 is in factories4_a.js). Every tier is its own building:
// T1 open field yard -> T2 enclosed hall -> T3 multi-level complex -> T4 monumental works.
// The shape kit lives in factories_a.js. Units leave through x = 0 at the front (+z), so every main door is centred there.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, lathe, cyl, sph} from './lib.js';
import {AC} from './models_a.js';
import {FOOT, plate, ext, band, comb, archPts, exitAt, pulse, setPulse, phases, waterBlock, waves, nanoArm, cached, merge, box, beam, row, cap, tor,
  latticeMast, latticeJib, hullFrame, hangar, stack, radarDish, tower, towerCrane, lamp, base, treads, runway, fuelTank, dockedSub, pen, pontoon} from './factories_a.js';

export const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal);
export const CON = () => toon(0xb3b7bd), COD = () => toon(0x8a9098), ASP = () => toon(0x4a5059), WOOD = () => toon(0xc98a4a), SKIN = () => toon(0x9aa3ab);
export const AMB = () => glow(0xffc35a), RED = () => glow(0xff4a3a), HOT = () => glow(0xff9a3c), WIN = () => glass(0x9fd8ff);
const INNER = () => glow(0x1c5a78), INNERF = () => glow(0x133a50), LIN = () => toon(0x46505f), PI = Math.PI, H = PI / 2;

// ---------- kit ----------
// block with its underside at y
export const slab = (par, w, h, d, mat, x, y, z, r = .2, ry = 0) => P(par, plate(w, d, h, r), mat, x, y, z, 0, ry, 0);
// [z, y] outline extruded along x
export const prof = (par, pts, len, mat, x = 0, y = 0, z = 0) => P(par, ext(pts.map(([a, b]) => [-a, b]), len, .06), mat, x, y, z, 0, H, 0);
// many square beams as one part: [from, to, thickness]
export const beams = (par, list, mat, x = 0, y = 0, z = 0) => P(par, merge(list.map(([a, b, t = .2]) => [beam(a, b, t)])), mat, x, y, z);
export const many = (par, items, mat, x = 0, y = 0, z = 0, ol = true) => P(par, merge(items), mat, x, y, z, 0, 0, 0, ol);
const doorPts = (w, h, c) => [[w / 2, 0], [w / 2, h - c], [w / 2 - c, h], [-w / 2 + c, h], [-w / 2, h - c], [-w / 2, 0]];
// building of any outline (right foot over the roof to left foot) with a real lit bay behind a rectangular gate in the front (+z)
export function hall(par, outer, len, dw, dh, x, y, z, o = {}) {
  const g = G(); g.position.set(x, y, z); par.add(g);
  const c = o.c ?? .5, zf = len / 2, bay = o.bay ?? Math.min(len * .7, Math.max(3, dw * .6)), p = o.p, d = (e = 0, u = 0, k = c) => doorPts(dw + e, dh + u, k);
  P(g, ext(band(outer, d()), len, .08), o.body ?? L());
  P(g, ext(band(d(o.fw ?? 1.4, (o.fw ?? 1.4) * .55, c + .25), d()), .7, .08), o.frame ?? M(), 0, 0, zf + .2);
  P(g, ext(band(d(.1, .05), d(-.3, -.15)), bay, 0), LIN(), 0, 0, zf - bay / 2 - .07, 0, 0, 0, false);
  P(g, ext(d(), .1, 0), INNER(), 0, 0, zf - bay); P(g, box(dw - .3, .05, bay), INNERF(), 0, .06, zf - bay / 2);
  const t = Math.max(.18, dw * .025), mach = [[box(dw * .6, t, t), 0, dh * .72, .2], [box(dw * .16, dh * .12, .4), 0, dh * .64, .25]], li = [], n = Math.max(2, Math.round(bay / 2));
  for (const s of [-1, 1]) {
    mach.push([box(t, dh * .74, t), s * dw * .27, dh * .37, .2], [box(dw * .14, dh * .28, .3), s * dw * .37, dh * .14, .2]);
    li.push([box(.12, .05, bay * .94), s * dw * .3, .1, -bay / 2]); for (let i = 0; i < n; i++) li.push([box(.12, dh * .3, .18), s * (dw / 2 - .22), dh * .42, -bay * (i + .6) / n]);
  }
  many(g, mach, D(), 0, 0, zf - bay); li.push([box(dw * .5, .16, .16), 0, dh + (o.fw ?? 1.4) * .28, .6]); many(g, li, p, 0, 0, zf);
  P(g, box(dw - .25, dh * .13, .5), ME(), 0, dh * .92, zf - .5); P(g, box(dw - .3, .16, .56), AMB(), 0, dh * .85, zf - .5);
  P(g, ext(d(), .2, 0), COD(), 0, 0, -zf + .35);
  many(g, [0, 1, 2, 3, 4].map(i => [box(dw * .8, dh * .07, .16), 0, dh * (.16 + i * .16), 0, .5]), D(), 0, 0, -zf + .16);
  return {g, front: z + zf + .55, zf};
}
export function chimney(par, x, y, z, h, r, mat = L()) {
  P(par, lathe([[0, 0], [r * 1.5, 0], [r * 1.45, .8], [r * 1.2, 1.1], [r * .92, h - 1], [r * 1.12, h - .8], [r * 1.12, h], [r * .78, h], [r * .78, h - .4], [0, h - .4]], 20), mat, x, y, z);
  many(par, [.62, .78].map(k => [new THREE.CylinderGeometry(r * 1.06, r * 1.1, h * .06, 20), 0, h * k, 0]), M(), x, y, z);
  many(par, [0, 1, 2].map(i => [sph(.15, 8, 6), Math.sin(i * 2.1) * r * 1.13, h - .4, Math.cos(i * 2.1) * r * 1.13]), RED(), x, y, z);
}
// box office: window bands, roof slab, roof gear
export function office(par, x, y, z, w, d, h, floors = 1, door = 1) {
  const o = G(); o.position.set(x, y, z); par.add(o); const fh = h / floors;
  slab(o, w, h, d, L(), 0, 0, 0, .4);
  many(o, Array.from({length: floors}, (_, i) => [plate(w + .12, d + .12, fh * .32, .4), 0, fh * (i + .48), 0]), WIN());
  slab(o, w + .35, .3, d + .35, M(), 0, h - .05, 0, .5);
  many(o, [[plate(w * .3, d * .25, .5, .1), -w * .2, 0, -d * .2], [cyl(.35, .35, .5, 12), w * .2, .25, d * .15]], ME(), 0, h + .22, 0);
  if (door) P(o, plate(1, .14, 1.6, .05), D(), 0, 0, d / 2 + .06);
  return o;
}
const tyre = () => cached('tyre', () => new THREE.TorusGeometry(.42, .2, 6, 12));
const drum = () => cached('drum', () => cyl(.36, .36, .95, 12));
const crate = () => cached('crt', () => plate(1.3, 1.3, 1, .06));

// ================= TANK FACTORY =================
// T1 field workshop: an open canopy, a tank on the lift, its turret on the hoist
function tank1() {
  const F = 16, g = G(), p = pulse(AC.glow); base(g, F); const k = G(); k.position.y = .5; g.add(k);
  P(k, plate(8.4, 5.2, .06, .3), ASP(), 0, 0, 5.1); treads(k, 0, .06, 5.1, 4.8, 1.3);
  const ry = z => 4.5 + (z + 7.6) * .2, col = [];
  for (const s of [-1, 1]) for (const z of [1.6, -2.8, -7]) col.push([box(.5, ry(z), .5), s * 5.7, ry(z) / 2, z], [box(.95, .3, .95), s * 5.7, .15, z]);
  many(k, col, ME());
  prof(k, [[2.8, ry(2.8)], [2.8, ry(2.8) + .4], [-7.6, ry(-7.6) + .4], [-7.6, ry(-7.6)]], 13, M());
  beams(k, [-6, -3, 0, 3, 6].map(x => [[x, ry(2.8) + .5, 2.86], [x, ry(-7.6) + .5, -7.66], .28]), L());
  for (const s of [-1, 1]) P(k, plate(2.0, 5, .14, .15), WIN(), s * 1.5, ry(-2.4) + .38, -2.4, -.197);
  const tr = []; for (const z of [1.6, -2.8, -7]) { const y = ry(z) - .16; tr.push([[-5.7, y, z], [5.7, y, z], .28]); for (const s of [-1, 1]) tr.push([[s * 5.7, y - 1.6, z], [s * 4.1, y, z], .18]); } beams(k, tr, D());
  // rear tool wall, container office, workbench, drums
  slab(k, 10.9, 2.8, .25, L(), 0, 0, -7, .1);
  many(k, Array.from({length: 7}, (_, i) => [box(.25 + (i % 3) * .2, 1.1 - (i % 2) * .4, .1), -3.6 + i * 1.1, 1.8, .18]), D(), 0, 0, -7);
  slab(k, 2.5, 2.8, 5, M(), -4.1, 0, -4, .12); many(k, [-1.4, 0, 1.4].map(z => [box(.1, .8, .95), 1.28, 1.7, z]), WIN(), -4.1, 0, -4);
  slab(k, 1.3, 1, 4.2, ME(), 4.5, 0, -4.4, .08); many(k, [[box(.7, .5, .6), 0, 1.25, -1.2], [cyl(.25, .3, .7, 10), 0, 1.35, 0], [box(.5, .3, 1), 0, 1.15, 1.2]], D(), 4.5, 0, -4.4);
  many(k, [[drum(), 4.3, .48, -.4], [drum(), 5, .48, .3], [drum(), 4.2, .48, .5]], WOOD());
  many(k, [0, 1, 2, 3].map(i => [tyre(), 0, .2 + i * .38, 0, H]), D(), -6.6, 0, 4.2); many(k, [[crate(), 0, 0, 0], [crate(), 0, 0, 1.6], [crate(), .1, 1, .7, 0, .3]], WOOD(), -6.6, 0, 5.6);
  // tank on the lift
  const lz = -2.4; many(k, [-1, 1].map(s => [box(.9, .55, 6.2), s * 1.3, .28, 0]), AMB(), 0, 0, lz);
  const trk = loft([{z: -2.7, w: .85, h: .6, y: .15, n: 4}, {z: -2.1, w: .85, h: 1.15, n: 4}, {z: 2.1, w: .85, h: 1.15, n: 4}, {z: 2.7, w: .85, h: .6, y: .15, n: 4}], 16);
  for (const s of [-1, 1]) P(k, trk, D(), s * 1.35, 1.13, lz);
  P(k, loft([{z: -2.4, w: 2.2, h: .7, n: 4}, {z: 1.6, w: 2.5, h: .9, n: 4}, {z: 2.5, w: 2.1, h: .3, y: -.2, n: 4}], 16), L(), 0, 1.75, lz); P(k, cyl(.95, .95, .14, 20), D(), 0, 2.2, lz - .2);
  P(k, box(.35, .4, 11), AMB(), 0, 4.45, -1.4);
  const tur = G(); tur.position.set(0, 3, lz - .2); k.add(tur);
  P(tur, loft([{z: -1.1, w: 1.2, h: .5, n: 3}, {z: -.7, w: 1.8, h: .75, n: 3}, {z: .6, w: 1.8, h: .75, n: 3}, {z: 1.1, w: 1, h: .45, n: 3}], 16), M()); P(tur, cyl(.13, .13, 2.4, 10), ME(), 0, 0, 2.1, H); P(tur, cyl(.05, .05, 1.2, 5), D(), 0, .85, 0);
  const arm = nanoArm(k, 6.5, 0, 3.9, -2.2, [M(), ME()], p, .95); lamp(k, 6.9, 0, 7, p, 2.6); lamp(k, -6.9, 0, 7.2, p, 2.6);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .6, 5), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.6)); tur.position.y = 3.05 + Math.sin(t * .7) * .25; arm.userData.swing(t); }};
  return g;
}
// T2 assembly hall: glazed saw-tooth roof, brick stack, boiler
function tank2() {
  const F = 24, g = G(), p = pulse(AC.glow); base(g, F); const k = G(); k.position.y = .5; g.add(k);
  const w = 17, n = 4, tw = w / n, e = 6.6, pk = 9.4, len = 14.5, zc = -3.8, out = [[w / 2, 0]], caps = [], win = [], mul = [];
  for (let i = 0; i < n; i++) { const a = w / 2 - i * tw, b = a - tw; out.push([a, i ? e + .01 : e], [a, pk], [b, e]);
    caps.push([ext([[a + .22, pk - .1], [a + .22, pk + .22], [b + .1, e + .32], [b + .1, e]], len + .5, .05)]); win.push([box(.14, 1.75, len - 1), a + .04, e + 1.55, 0]); for (let j = 0; j < 6; j++) mul.push([box(.12, 2, .22), a + .1, e + 1.5, -len / 2 + .5 + j * (len - 1) / 5]); }
  out.push([-w / 2, 0]);
  const v = hall(k, out, len, 9.6, 5.5, 0, 0, zc, {p}), zf = v.front;
  many(v.g, caps, M()); many(v.g, win, WIN()); many(v.g, mul, ME());
  // blue plinth and pilasters along the walls
  const pil = []; for (const s of [-1, 1]) { pil.push([box(.24, 1.2, len - .1), s * (w / 2 + .06), .6, 0]); for (let j = 0; j < 5; j++) pil.push([box(.4, e, .55), s * (w / 2 + .08), e / 2, -len / 2 + .8 + j * (len - 1.6) / 4]); }
  many(v.g, pil, M());
  const ad = F / 2 - zf - .3; P(k, plate(12, ad, .06, .3), ASP(), 0, 0, zf + ad / 2); treads(k, 0, .06, zf + ad / 2, ad - .6, 1.6);
  // left: two-storey drawing office. right: boiler house with the tall brick stack
  office(k, -10.2, 0, -2.6, 2.6, 8.4, 5.4, 2); slab(k, 2.4, 1.6, 2.4, COD(), -10.2, 0, -9.6, .2); many(k, [-.6, .6].map(z => [cyl(.42, .42, .3, 14), 0, 1.7, z]), D(), -10.2, 0, -9.6);
  slab(k, 2.8, 2.2, 2.8, COD(), 10.2, 0, -9.8, .2); chimney(k, 10.2, 2, -9.8, 14.5, 1, toon(0xb8674c));
  P(k, new THREE.CapsuleGeometry(1.15, 4.2, 4, 16), ME(), 10.3, 1.75, -4.4, H); many(k, [-1.6, 0, 1.6].map(z => [box(2, 1, .5), 10.3, .5, -4.4 + z]), D()); many(k, [-1.4, 1.4].map(z => [new THREE.TorusGeometry(1.17, .1, 6, 20), 10.3, 1.75, -4.4 + z]), M());
  beams(k, [[[10.3, 2.8, -5], [10.3, 4.4, -5], .4], [[10.3, 4.4, -5], [8.4, 4.4, -5], .4], [[10.3, 2, -7], [10.3, 2, -8.6], .5]], ME());
  // rail siding with a flat car that brings hull plates
  many(k, [[box(.14, .14, 9.6), 9.3, .1, 6.6], [box(.14, .14, 9.6), 11, .1, 6.6], ...Array.from({length: 8}, (_, i) => [box(2.4, .08, .3), 10.15, .04, 2.4 + i * 1.2])], D());
  const car = G(); car.position.set(10.15, 0, 6); k.add(car); slab(car, 2, .35, 4.6, M(), 0, .55, 0, .1); many(car, [-1.5, 1.5].flatMap(z => [-.85, .85].map(x => [cyl(.32, .32, .22, 12), x, .42, z, 0, 0, H])), D()); many(car, [0, 1, 2].map(i => [box(1.6 - i * .15, .22, 3.8), 0, 1.05 + i * .26, 0]), ME());
  const arms = [-1, 1].map(s => nanoArm(k, s * 6.9, 0, zf + 1.2, s * -1.2, [M(), ME()], p, 1.25)); for (const s of [-1, 1]) lamp(k, s * 7, 0, F / 2 - 1, p, 3);
  many(k, [[crate(), 0, 0, 0], [crate(), 0, 0, 1.6], [crate(), 0, 1, .8], [crate(), 1.5, 0, .2]], WOOD(), -10.8, 0, 7);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .6, zf + 1.6), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.6)); arms.forEach((a, i) => a.userData.swing(t + i * 1.7)); car.position.z = 6 + Math.sin(t * .35) * 1.6; }};
  return g;
}
// T3 arsenal complex: armoured base hall, a glazed vault across its roof, a long ore conveyor and a proof tower
function tank3() {
  const F = 32, g = G(), p = pulse(AC.glow); base(g, F); const k = G(); k.position.y = .5; g.add(k);
  const w = 24, h = 8.4, len = 16.5, zc = -F / 2 + .9 + len / 2, v = hall(k, [[w / 2, 0], [w / 2 - .5, h - 1.4], [w / 2 - 2, h], [-w / 2 + 2, h], [-w / 2 + .5, h - 1.4], [-w / 2, 0]], len, 12.4, 6.5, 0, 0, zc, {p, fw: 1.9, body: CON()}), zf = v.front;
  many(k, [-1, 1].flatMap(s => [0, 1, 2].map(i => [plate(.7, .3, 2.6, .1), s * (7.9 + i * 1.3), 2.4, 0])), WIN(), 0, 0, zf - .5);
  const but = ext([[0, 0], [1.3, 0], [0, h - 2]], .9, .06); many(k, [-1, 1].flatMap(s => [0, 1, 2, 3].map(i => [but, s * (w / 2 - .25), 0, zc - len / 2 + 2 + i * 4.1, 0, s < 0 ? PI : 0, 0])), M());
  // upper hall: vault lying across the base, glazed ends
  const u = G(); u.position.set(0, h, zc - 1.4); u.rotation.y = H; k.add(u); const ul = 19, ua = archPts(10.4, 6.6, 2.4, 18);
  P(u, ext(ua, ul, .1), L()); const rib = ext(band(archPts(10.9, 6.9, 2.4, 18), archPts(10.3, 6.5, 2.4, 18)), .6, .05); many(u, [0, 1, 2, 3, 4].map(i => [rib, 0, 0, -ul / 2 + .4 + i * (ul - .8) / 4]), M());
  for (const s of [-1, 1]) { P(u, ext(archPts(8.4, 5.2, 2.4, 14), .2, 0), WIN(), 0, .3, s * (ul / 2 + .06)); many(u, [[box(.22, 5.2, .2), 0, 2.8, 0], [box(.2, 4.6, .2), 2.2, 2.5, 0], [box(.2, 4.6, .2), -2.2, 2.5, 0], [box(8.2, .22, .2), 0, 2.4, 0]], M(), 0, 0, s * (ul / 2 + .16)); }
  many(u, [-1, 0, 1].map(i => [plate(2.4, 2.4, 1, .3), 0, 6.4, i * 4.6]), ME());
  // roof terrace with a turret on the proof stand
  slab(k, 4.4, .7, 4, COD(), 3, h - .1, zf - 3, .5); const tt = G(); tt.position.set(3, h + .6, zf - 3); k.add(tt); P(tt, cyl(1.4, 1.5, .3, 24), ME(), 0, .15);
  P(tt, loft([{z: -1.7, w: 1.8, h: .8, n: 3}, {z: -1.1, w: 2.7, h: 1.2, n: 3}, {z: .8, w: 2.7, h: 1.2, n: 3}, {z: 1.6, w: 1.6, h: .7, n: 3}], 18), M(), 0, .9); many(tt, [-.4, .4].map(x => [cyl(.17, .17, 3.4, 10), x, .95, 2.9, H]), ME());
  slab(k, 8, 1.1, .3, L(), -5.4, h - .1, zf - 1, .1);
  // ore conveyor from the hopper on the ground up into the vault
  const A = [-13, 1.8, 13], B = [-7.4, h + 4.6, zc + 1.6]; P(k, beam(A, B, 1.9), M());
  const an = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], at = (q, dy = 0) => [A[0] + an[0] * q, A[1] + an[1] * q + dy, A[2] + an[2] * q];
  beams(k, [.08, .24, .4, .56, .72].map(q => [at(q, .98), at(q + .1, .98), 1.2]), WIN()); beams(k, [.3, .62].flatMap(q => { const c = at(q, -.8); return [-1, 1].map(s => [[c[0] + s * 1.5, 0, c[2]], [c[0] + s * .6, c[1], c[2]], .35]); }), ME());
  P(k, lathe([[0, 0], [1.5, 0], [1.5, .9], [2.3, 2.6], [2.1, 2.6], [1.3, 1.2], [0, 1.2]], 4), COD(), -13.1, 0, 13.1, 0, PI / 4); P(k, sph(1.3, 10, 6), toon(0x7a5a44), -13.1, 1.6, 13.1);
  many(k, [0, 1, 2].map(i => [lathe([[0, 0], [1.35, 0], [1.35, 9.4], [.5, 10.6], [0, 10.7]], 18), -14.2, 0, -13.6 + i * 3.1]), L()); many(k, [0, 1, 2].flatMap(i => [2.5, 7.5].map(y => [new THREE.TorusGeometry(1.36, .12, 6, 20), -14.2, y, -13.6 + i * 3.1, H])), M());
  // proof tower with a skybridge to the terrace
  const T = office(k, 12.6, 0, 8.2, 4.4, 4.4, 13, 4); slab(T, 5.6, 1.8, 5.6, M(), 0, 13.2, 0, 1.2); slab(T, 5.8, 1, 5.8, WIN(), 0, 13.7, 0, 1.2); slab(T, 6.1, .4, 6.1, L(), 0, 15, 0, 1.3); const rad = radarDish(T, 0, 15.3, 0, 1);
  const bl = 7.2; slab(k, 2, 2.1, bl, M(), 11, h - .2, 6 - bl / 2, .3); slab(k, 2.1, .8, bl - .6, WIN(), 11, h + .7, 6 - bl / 2, .1);
  for (const x of [5.2, 7.4, 9.6]) chimney(k, x, h - .1, zc - len / 2 + 1, 10 + (x - 5) * .5, .62);
  const ad = F / 2 - zf - .3; P(k, plate(15, ad, .06, .4), ASP(), 0, 0, zf + ad / 2); treads(k, 0, .06, zf + ad / 2, ad - .6, 2.1); many(k, [-1, 1].map(s => [box(.35, .06, ad - .5), s * 7, .08, 0]), AMB(), 0, 0, zf + ad / 2);
  const arms = [-1, 1].map(s => nanoArm(k, s * 8.6, 0, zf + 2, s * -1.2, [M(), ME()], p, 1.6)); lamp(k, 8.8, 0, 14.8, p, 3.4); lamp(k, -8.8, 0, 14.8, p, 3.4);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .6, zf + 1.6), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.6)); arms.forEach((a, i) => a.userData.swing(t * .9 + i * 1.7)); tt.rotation.y = Math.sin(t * .4) * .6; rad.rotation.y = t * 1.1; }};
  return g;
}
export function tankFactory(t) { return [tank1, tank2, tank3][t - 1](); }

// ================= ROBOT FACTORY =================
// robot under construction: bare frame about 5 high
export function robotFrame(par, x, y, z, s = 1, mat = ME()) {
  const r = G(); r.position.set(x, y, z); r.scale.setScalar(s); par.add(r); const j = sph(.34, 10, 8), leg = [], jo = [];
  for (const q of [-1, 1]) { leg.push([beam([q * .75, 2.4, 0], [q * .85, 1.3, .3], .4)], [beam([q * .85, 1.3, .3], [q * .85, .25, 0], .4)], [box(.75, .3, 1.3), q * .85, .15, .15], [beam([q * 1.15, 4.1, 0], [q * 1.6, 3, .1], .34)], [beam([q * 1.6, 3, .1], [q * 1.5, 2.2, .7], .3)]); jo.push([j, q * .75, 2.4, 0], [j, q * .85, 1.3, .3], [j, q * 1.15, 4.1, 0], [j, q * 1.6, 3, .1]); }
  many(r, leg, mat); many(r, jo, D()); P(r, loft([{z: 2.4, w: 1.4, h: .8, n: 3}, {z: 3.2, w: 1.3, h: .8, n: 3}, {z: 4.2, w: 2.1, h: 1.2, n: 3}, {z: 4.6, w: 1.3, h: .8, n: 3}], 16).rotateX(-H), M()); P(r, sph(.42, 12, 8), L(), 0, 4.95, 0); P(r, box(.5, .14, .2), glow(AC.glow), 0, 5, .36);
  return r;
}
const pad = (k, r, z, p, ph = .3) => { P(k, lathe([[0, 0], [r, 0], [r, ph * .6], [r - .25, ph], [0, ph]], 40), COD(), 0, 0, z); P(k, tor(r - .7, .08, 40), p, 0, ph + .03, z, H); };
// T1 assembly cradle: open hoops over a pad with a robot frame hanging in them
function bot1() {
  const F = 16, g = G(), p = pulse(AC.glow); base(g, F); const k = G(); k.position.y = .5; g.add(k); const cz = -2.2;
  pad(k, 4.6, cz, p, .5); P(k, plate(5, 5, .06, .3), ASP(), 0, 0, 5);
  const hoop = new THREE.TorusGeometry(4.9, .32, 8, 26, PI), hz = [-3, 0, 3];
  hz.forEach((z, i) => P(k, hoop, i === 1 ? L() : M(), 0, .9, cz + z, 0, 0, 0)); many(k, hz.flatMap(z => [-1, 1].map(s => [plate(1.1, 1.1, 1.1, .2), s * 4.9, 0, cz + z])), D());
  beams(k, [[[0, 6, cz - 3.5], [0, 6, cz + 4], .42], [[-3.5, 4.35, cz - 3], [-3.5, 4.35, cz + 3], .24], [[3.5, 4.35, cz - 3], [3.5, 4.35, cz + 3], .24]], ME());
  many(k, [-1.5, 1.5].flatMap(z => [-1, 0, 1].map(s => [cap(.12, .7), s * 3.36, s ? 4.22 : 5.74, z, H])), p, 0, 0, cz);
  const rb = robotFrame(k, 0, .5, cz, .92); P(k, cyl(.05, .05, .9, 5), D(), 0, 5.6, cz);
  const arms = [-1, 1].map(s => nanoArm(k, s * 3.3, .4, cz + 2.1, s * -2.1, [M(), ME()], p, .95));
  // drum cabin and a rack of finished limbs
  P(k, lathe([[0, 0], [1.75, 0], [1.75, 3], [1.9, 3], [1.9, 3.35], [1.2, 4], [0, 4.3]], 24), L(), -5.9, 0, 5); P(k, cyl(1.79, 1.79, .8, 24), WIN(), -5.9, 2.1, 5); P(k, tor(1.85, .14, 24), M(), -5.9, 3.15, 5, H); P(k, plate(.9, .3, 1.7, .05), D(), -4.55, 0, 6.1, 0, .75); P(k, cyl(.05, .05, 2, 6), ME(), -5.9, 5.1, 5); P(k, sph(.14, 8, 6), RED(), -5.9, 6.1, 5);
  many(k, [[box(2.2, .25, 3), 0, .15, 0], [box(.2, 2.2, .2), -.9, 1.1, -1.3], [box(.2, 2.2, .2), .9, 1.1, -1.3], [box(2, .2, .2), 0, 2.2, -1.3]], D(), 5.9, 0, 5.2); many(k, [-.6, 0, .6].flatMap(x => [[cap(.2, 1.5), x, 1.3, -1.05], [sph(.28, 8, 6), x, 2, -1], [box(.4, .3, .8), x, .42, .4]]), ME(), 5.9, 0, 5.2);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .6, 5), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 3)); arms.forEach((a, i) => a.userData.swing(t + i * 1.7)); rb.position.y = .55 + Math.sin(t * .8) * .05; }};
  return g;
}
// T2 rotunda: a ribbed dome with a lantern, a deep arched porch and two side domes
function bot2() {
  const F = 24, g = G(), p = pulse(AC.glow); base(g, F); const k = G(); k.position.y = .5; g.add(k); const cz = -4, R = 7.3, h = 6.2, dome = a => { const q = a * H; return [Math.cos(q) * R, h + Math.sin(q) * 6.4]; };
  P(k, lathe([[0, 0], [R + .5, 0], [R + .5, .9], [R, 1.1], [R, h], [0, h]], 40), L(), 0, 0, cz);
  many(k, Array.from({length: 14}, (_, i) => { const a = i / 14 * PI * 2 + .22; return [box(1.5, 1.9, .2), Math.sin(a) * (R + .02), 3.6, Math.cos(a) * (R + .02), 0, a]; }).filter(q => !(q[3] > 4)), WIN(), 0, 0, cz);
  P(k, lathe([[R, 0], [R + .55, .1], [R + .55, .75], [R, .85]], 40), M(), 0, h - .5, cz);
  P(k, lathe([...Array.from({length: 11}, (_, i) => dome(i / 10 * .86)), [0, dome(.86)[1]]], 40), M(), 0, 0, cz);
  const seg = Array.from({length: 7}, (_, i) => dome(i / 6 * .84)); many(k, Array.from({length: 12}, (_, j) => j).flatMap(j => { const a = j * PI / 6, m = new THREE.Matrix4().makeRotationY(a); return seg.slice(1).map((q, i) => [beam([seg[i][0] + .05, seg[i][1] + .05, 0], [q[0] + .05, q[1] + .05, 0], .34).applyMatrix4(m)]); }), L(), 0, 0, cz);
  const ty = dome(.86)[1]; P(k, lathe([[0, 0], [1.9, 0], [1.9, .4], [1.5, .5], [1.5, 1.9], [0, 1.9]], 20), L(), 0, ty - .15, cz); P(k, cyl(1.54, 1.54, .9, 20), p, 0, ty + 1.05, cz); P(k, lathe([[0, 0], [1.9, 0], [1.2, .8], [0, 1.1]], 20), M(), 0, ty + 1.7, cz); P(k, cyl(.05, .07, 1.6, 6), ME(), 0, ty + 3.4, cz); P(k, sph(.16, 8, 6), RED(), 0, ty + 4.2, cz);
  const hl = hangar(k, 9.8, 8, 6.6, 0, 0, 3.8, {ribs: 3, dw: 6.6, dh: 6, p, bay: 3.1, vents: false}), zf = hl.front, ad = F / 2 - zf - .4;
  P(k, plate(9, ad, .06, .3), ASP(), 0, 0, zf + ad / 2); P(k, lathe([[0, 0], [2.4, 0], [2.4, .12], [0, .12]], 32), COD(), 0, .06, zf + ad / 2); P(k, tor(2.1, .07, 32), p, 0, .22, zf + ad / 2, H);
  for (const s of [-1, 1]) { P(k, lathe([[0, 0], [2.6, 0], [2.6, 2.4], [2.75, 2.5], [2.75, 2.9], [2.3, 4], [1.3, 4.8], [0, 5.1]], 24), L(), s * 8.6, 0, 4.6); P(k, tor(2.68, .2, 24), M(), s * 8.6, 2.7, 4.6, H); P(k, plate(1.2, .3, 1.8, .05), D(), s * 8.6, 0, 7.15); P(k, cyl(.5, .6, .7, 14), ME(), s * 8.6, 5.2, 4.6); lamp(k, s * 11, 0, 11, p, 2.8); }
  const arms = [-1, 1].map(s => nanoArm(k, s * 5.4, 0, zf + 1.6, s * -1.3, [M(), ME()], p, 1.25)); for (const s of [-1, 1]) stack(k, s * 9.4, -9, 0, 7.6, .65);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .68, zf + ad / 2), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 3)); arms.forEach((a, i) => a.userData.swing(t + i * 1.7)); }};
  return g;
}
// T3 twin towers: two unequal drums, a two-floor bridge between them and a titan frame hanging in the gate
function bot3() {
  const F = 32, g = G(), p = pulse(AC.glow), arms = []; base(g, F); const k = G(); k.position.y = .5; g.add(k); const tz = -5.6;
  const rear = hangar(k, 17, 13, 9.5, 0, 0, -F / 2 + .8 + 4.75, {ribs: 3, dw: 9.4, dh: 10, p, bay: 6.5}); void rear;
  const heights = [[-1, 20], [1, 25]], rads = [];
  for (const [s, h] of heights) {
    const x = s * 10.4, r = 4.7; P(k, lathe([[0, 0], [r + .8, 0], [r + .8, 1.2], [r, 2], [r - .25, h * .55], [r - .45, h], [0, h]], 32), L(), x, 0, tz);
    many(k, [.22, .5, .8].map(q => [new THREE.CylinderGeometry(r * .985, r * 1.0, .7, 32), 0, h * q, 0]), M(), x, 0, tz);
    many(k, [.3, .38, .59, .67].flatMap(q => Array.from({length: 10}, (_, i) => { const a = i / 10 * PI * 2 + .3, rr = r - .12 - .3 * q; return [box(.55, .95, .18), Math.sin(a) * rr, h * q, Math.cos(a) * rr, 0, a]; })), WIN(), x, 0, tz);
    if (s < 0) { P(k, lathe([[0, 0], [r + .4, 0], [r + .4, .7], [r - .6, 2.6], [r * .5, 4], [0, 4.5]], 32), M(), x, h, tz); P(k, tor(r + .3, .14, 32), p, x, h + .35, tz, H); }
    else { P(k, lathe([[0, 0], [r - .4, 0], [r + 1.1, 1.6], [r + 1.1, 2.1], [0, 2.1]], 32), M(), x, h, tz); P(k, lathe([[0, 0], [2.4, 0], [2.4, 1.7], [2.7, 1.8], [2.7, 2.2], [0, 2.3]], 24), L(), x, h + 2, tz); P(k, cyl(2.46, 2.46, .7, 24), WIN(), x, h + 3, tz); rads.push(radarDish(k, x, h + 4.2, tz, 1.4)); }
  }
  // bridge
  slab(k, 13, 4.4, 5, M(), 0, 13.6, tz, .5); many(k, [0, 1].map(i => [plate(12.4, 5.15, .95, .4), 0, 14.4 + i * 1.8, tz]), WIN()); slab(k, 13.4, .5, 5.5, L(), 0, 17.9, tz, .5); slab(k, 13.4, .5, 5.5, L(), 0, 13.2, tz, .5);
  many(k, [-3, 0, 3].map(x => [cyl(.7, .7, .8, 14), x, 18.7, tz]), ME()); many(k, [-4, -2, 0, 2, 4].map(x => [box(1.2, .14, .3), x, 13.15, tz + 2]), p);
  // hanging titan frame and its cable
  const hang = G(); hang.position.set(0, 13.2, tz + .4); k.add(hang); beams(hang, [[[-2.2, 0, 0], [-1.6, -2.4, 0], .16], [[2.2, 0, 0], [1.6, -2.4, 0], .16], [[-2.4, -2.4, 0], [2.4, -2.4, 0], .5]], D()); robotFrame(hang, 0, -10.4, 0, 1.5, SKIN());
  // terraces with heavy arms, round launch pad
  for (const s of [-1, 1]) { slab(k, 7, 2.4, 9, CON(), s * 11.6, 0, 7.2, .6); slab(k, 7.2, .35, 9.2, M(), s * 11.6, 2.3, 7.2, .6); arms.push(nanoArm(k, s * 9.3, 2.6, 4.6, s * -1.1, [M(), ME()], p, 2), nanoArm(k, s * 9.3, 2.6, 10, s * -1.9, [M(), ME()], p, 1.7)); office(k, s * 13.2, 2.6, 7.4, 3, 5, 2.8, 1, 0); many(k, [0, 1, 2].map(i => [box(.2, .9, 1.5), s * 8.05, 1.1, 4.4 + i * 2.8]), D()); }
  P(k, plate(15, 16.4, .06, .4), ASP(), 0, 0, 7); pad(k, 5.6, 6.6, p, .24); many(k, [0, 1, 2, 3].map(i => [box(.3, .05, 2.6), Math.sin(i * H + .785) * 3.4, .27, 6.6 + Math.cos(i * H + .785) * 3.4, 0, i * H + .785]), L(), 0, 0, 0, false);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .76, 6.6), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 3)); arms.forEach((a, i) => a.userData.swing(t * .8 + i * 1.7)); rads.forEach(r => { r.rotation.y = t * 1.2; }); hang.rotation.y = Math.sin(t * .4) * .08; }};
  return g;
}
export function botLab(t) { return [bot1, bot2, bot3][t - 1](); }

// ================= AIRFIELD =================
// small parked aircraft, nose toward +z
export function parkedPlane(par, x, y, z, ry, s = 1, mat = L()) {
  const a = G(); a.position.set(x, y, z); a.rotation.y = ry; a.scale.setScalar(s); par.add(a);
  P(a, loft([{z: -2.4, w: .25, h: .5, y: .95}, {z: -.8, w: .75, h: .85, y: .85}, {z: .9, w: .85, h: .9, y: .8}, {z: 2, w: .5, h: .5, y: .75}, {z: 2.4, w: .1, h: .1, y: .72}], 14), mat);
  many(a, [[plate(5, 1.1, .12, .3), 0, .74, 0], [plate(1.9, .6, .1, .15), 0, 1.05, -2.1], [box(.1, .9, .7), 0, 1.5, -2.1]], M()); P(a, sph(.3, 10, 8).scale(1, .8, 1.8), WIN(), 0, 1.2, .7);
  many(a, [[cyl(.05, .05, .6, 6), 0, .3, 1.4], [cyl(.05, .05, .6, 6), .8, .4, -.2], [cyl(.05, .05, .6, 6), -.8, .4, -.2], [cyl(.2, .2, .14, 10), 0, .2, 1.4, 0, 0, H], [cyl(.2, .2, .14, 10), .8, .2, -.2, 0, 0, H], [cyl(.2, .2, .14, 10), -.8, .2, -.2, 0, 0, H]], D()); return a;
}
function windsock(k, x, z) {
  P(k, cyl(.06, .08, 3, 6), ME(), x, 1.5, z); const s = G(); s.position.set(x, 2.95, z); k.add(s);
  P(s, new THREE.CylinderGeometry(.13, .27, 1.5, 10).rotateX(H), toon(0xf08a3c), 0, 0, .75);
  return t => { s.rotation.y = Math.sin(t * .7) * .5; s.rotation.x = .12 + Math.sin(t * 3) * .05; };
}
// T1 forward strip: canvas shelters and a watch cabin on stilts
function air1() {
  const F = 16, g = G(), p = pulse(AC.glow), ph = phases(AC.glow, 4); base(g, F); const k = G(); k.position.y = .5; g.add(k);
  runway(g, 4.75, 4.1, 14.6, ph); P(k, plate(3, 11.4, .07, .2), ASP(), .4, 0, -1.6); P(k, box(1.6, .04, .14), AMB(), 1.9, .09, -1.6);
  const strip = q => ext(band(archPts(5 - q, 3.7 - q * .5, 2.1, 14), archPts(4.6 - q, 3.45 - q * .5, 2.1, 14)), .98, .03);
  for (const z of [-4.9, 1]) {
    many(k, [0, 2, 4].map(i => [strip(0), -6.6 + i, 0, z, 0, H, 0]), L()); many(k, [1, 3].map(i => [strip(.12), -6.6 + i, 0, z, 0, H, 0]), M());
    beams(k, [-1, 1].flatMap(s => [-6.6, -2.6].map(x => [[x, 2.4, z + s * 1.95], [x, .1, z + s * 3], .07])), D());
  }
  const pl = parkedPlane(k, -4.2, .02, -4.9, H, .78); void pl; many(k, [[crate(), -5.6, 0, .4], [crate(), -5.6, 0, 1.9], [crate(), -5.6, 1, 1.1], [drum(), -3.6, .48, 2.2], [drum(), -3.7, .48, .1]], WOOD());
  // cabin on stilts
  const T = G(); T.position.set(-5, 0, 5.9); k.add(T); beams(T, [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b], i, q) => { const n = q[(i + 1) % 4]; return [[[a * 1.25, 0, b * 1.25], [a * .95, 4, b * .95], .24], [[a * 1.2, .5, b * 1.2], [n[0] * 1, 3.4, n[1] * 1], .12]]; }), ME());
  slab(T, 3.2, .3, 3.2, D(), 0, 3.95, 0, .2); slab(T, 2.6, 1.9, 2.6, L(), 0, 4.2, 0, .25); slab(T, 2.7, .8, 2.7, WIN(), 0, 4.95, 0, .25); prof(T, [[-1.8, 6], [1.8, 6.5], [1.8, 6.8], [-1.8, 6.3]], 3.5, M()); P(T, cyl(.04, .05, 1.8, 6), ME(), -.9, 7.3, -.8); P(T, sph(.13, 8, 6), RED(), -.9, 8.2, -.8);
  beams(T, [[[1.7, 0, 1.9], [1.7, 4.2, 1.3], .1], [[1.2, 0, 1.9], [1.2, 4.2, 1.3], .1], ...[0, 1, 2, 3, 4, 5].map(i => [[1.2, .5 + i * .62, 1.83 - i * .09], [1.7, .5 + i * .62, 1.83 - i * .09], .08])], D());
  const ws = windsock(k, 1.5, 7); many(k, [[drum(), 0, .48, 5.2], [drum(), .8, .48, 5.5], [drum(), .2, .48, 6.1]], WOOD());
  g.userData = {footprint: [F, F], exit: exitAt(g, 4.75, .62, -5.3), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.2)); ph.run(t, 5); ws(t); }};
  return g;
}
// T2 air station: one wide shallow hangar and a tall mushroom tower
function air2() {
  const F = 24, g = G(), p = pulse(AC.glow), ph = phases(AC.glow, 4); base(g, F); const k = G(); k.position.y = .5; g.add(k);
  runway(g, 8, 5.2, 22.6, ph); P(k, plate(6, 16, .07, .4), ASP(), 1.8, 0, -3.2); many(k, [[box(4.4, .04, .16), 2.6, 0, -3.2], [box(.16, .04, 13), .6, 0, -3.2]], AMB(), 0, .09, 0);
  const hg = hangar(k, 16.4, 7.4, 9.4, -6.4, 0, -3.2, {ry: H, n: 2, ribs: 6, dw: 12.6, dh: 4.9, doorN: 3, p, vents: false});
  many(hg.g, [-1, 1].flatMap(s => [0, 1, 2, 3].map(i => [plate(2.2, 1.2, .16, .15), s * 3.4, 6.55, -3.3 + i * 2.2, 0, 0, -s * .4])), WIN());
  parkedPlane(k, 1.9, .06, -.2, .9, 1); parkedPlane(k, 1.9, .06, -7.4, 1.3, 1);
  const tw = tower(k, -1.6, 8.3, 0, 13, 1.45, {radar: true}); slab(k, 5.4, 2.6, 4.6, L(), -5.6, 0, 8.3, .4); slab(k, 5.5, .8, 4.7, WIN(), -5.6, 1.2, 8.3, .4); slab(k, 5.8, .3, 5, M(), -5.6, 2.55, 8.3, .5); P(k, plate(1.2, .14, 1.8, .05), D(), -5.6, 0, 10.65);
  for (const z of [6.2, 9]) { P(k, new THREE.CapsuleGeometry(.85, 1.7, 4, 14), L(), -10.2, 1.25, z, 0, 0, H); many(k, [-.7, .7].map(x => [box(.4, .8, 1.5), -10.2 + x, .4, z]), D()); }
  const ws = windsock(k, 4.6, 10.6); for (const z of [-10.6, 4.6]) lamp(k, 4.7, 0, z, p, 2.8);
  g.userData = {footprint: [F, F], exit: exitAt(g, 8, .62, -9.3), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.2)); ph.run(t, 5); tw.rad.rotation.y = t * 1.5; ws(t); }};
  return g;
}
// T3 air base: hangars below a raised flight deck with a take-off ramp, a lift and an island tower
function air3() {
  const F = 32, g = G(), p = pulse(AC.glow), ph = phases(AC.glow, 4), Y = 7.4; base(g, F); const k = G(); k.position.y = .5; g.add(k);
  for (const x of [-9.5, 0, 9.5]) hall(k, [[4.7, 0], [4.7, 6.4], [-4.7, 6.4], [-4.7, 0]], 23, 7.2, 4.7, x, 0, -3.4, {p, bay: 6.5, fw: 1, body: CON()});
  P(k, plate(29, 7.4, .06, .4), ASP(), 0, 0, 12); many(k, [-9.5, 0, 9.5].map(x => [box(.16, .05, 6.6), x, .08, 12]), AMB());
  slab(k, 31, 1.2, 27, COD(), 0, Y - 1.2, -2, .8); slab(k, 31.3, .5, 27.3, M(), 0, Y - .9, -2, .9); P(k, plate(30, 26, .08, .7), ASP(), 0, Y, -2);
  many(k, [-13.8, -4.75, 4.75, 13.8].map(x => [box(.9, 6.3, .9), x, 3.15, 10.4]), ME()); many(k, [-15.2, 15.2].flatMap(x => [0, 1, 2, 3, 4].map(i => [box(.7, 6.3, 1), x * .98, 3.15, -13.4 + i * 5])), M());
  // runway, take-off ramp
  const rg = G(); rg.position.set(0, Y - .44, -2); k.add(rg); runway(rg, 8.6, 6.4, 25.6, ph);
  prof(k, [[11.2, Y + .12], [13.4, Y + .75], [15.6, Y + 2], [15.6, Y + 1.5], [13.6, Y - .3], [11.2, Y - 1.1]], 7.2, L(), 8.6); beams(k, [-1.6, 1.6].flatMap(x => [[[8.6 + x, Y + .22, 11.3], [8.6 + x, Y + .82, 13.4], .16], [[8.6 + x, Y + .82, 13.4], [8.6 + x, Y + 2.06, 15.5], .16]]), AMB()); beams(k, [-3, 3].map(x => [[8.6 + x, Y - 1.4, 11], [8.6 + x, Y + 1.4, 15.3], .4]), ME());
  // island
  const I = G(); I.position.set(-12.2, Y, -4.5); k.add(I); office(I, 0, 0, 0, 4.6, 11, 5.4, 2); office(I, 0, 5.6, .8, 3.8, 6.4, 3.4, 1, 0); slab(I, 5.4, 1.5, 4.6, WIN(), .2, 9.3, 2, .8); slab(I, 5.8, .4, 5, M(), .2, 10.8, 2, .9);
  P(I, latticeMast(1.1, 6, .14), M(), 0, 9.2, -1.6); P(I, sph(1.25, 18, 12), toon(0xf1f3f6), 0, 6.8, -4); const rad = radarDish(I, .4, 11.2, 2.4, 1.3); const bar = G(); bar.position.set(0, 15.5, -1.6); I.add(bar); slab(I, 1.4, .2, 1.4, D(), 0, 15.15, -1.6, .1); P(bar, plate(4.6, .35, .8, .1), L()); P(bar, cyl(.1, .1, .6, 8), ME()); P(I, sph(.18, 8, 6), RED(), 0, 15.95, -1.6);
  // deck lift with a plane on it, helipad, parked aircraft
  P(k, plate(7, 7, .1, .2), ME(), -.6, Y + .06, -10); many(k, [[box(6.8, .05, .22), 0, 0, 3.3], [box(6.8, .05, .22), 0, 0, -3.3], [box(.22, .05, 6.8), 3.3, 0, 0], [box(.22, .05, 6.8), -3.3, 0, 0]], AMB(), -.6, Y + .18, -10); parkedPlane(k, -.6, Y + .16, -10, .5, 1.2);
  P(k, tor(2.5, .1, 32), p, -1.6, Y + .14, 5.4, H); many(k, [[box(.4, .05, 2.6), -.8], [box(.4, .05, 2.6), .8], [box(1.6, .05, .4)]], L(), -1.6, Y + .12, 5.4, false); parkedPlane(k, -8.8, Y + .1, 7.4, 2.3, 1.1); parkedPlane(k, 1.2, Y + .1, -2, 1.1, 1.1);
  g.userData = {footprint: [F, F], exit: exitAt(g, 8.6, Y + .7, -10), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.2)); ph.run(t, 5); rad.rotation.y = t * 1.3; bar.rotation.y = -t * 1.8; }};
  return g;
}
export function airfield(t) { return [air1, air2, air3][t - 1](); }

// ================= HARBOR =================
const boll = () => cached('boll', () => lathe([[0, 0], [.22, 0], [.2, .35], [.3, .45], [0, .5]], 10));
const pile = () => cached('pile', () => cyl(.28, .28, 3.2, 10));
// sea wall with a concrete deck (top at y = 1), blue edge, bollards and fenders; gap = half width kept free around x = 0
export function quay(g, F, ld, nb, gap = 0) {
  const qz = -F / 2 + ld, fr = x => Math.abs(x) > gap, xs = Array.from({length: nb}, (_, i) => -F / 2 + 1 + i * (F - 2) / (nb - 1)).filter(fr);
  P(g, plate(F + .3, ld + .15, 2.9, .8), COD(), 0, -2.3, -F / 2 + ld / 2 - .08); P(g, plate(F + .5, ld + .3, .42, .8), CON(), 0, .58, -F / 2 + ld / 2 - .1);
  if (gap) many(g, [-1, 1].map(s => [plate(F / 2 - .3 - gap, .5, .16, .1), s * (F / 2 - .2 + gap) / 2, 0, 0]), M(), 0, 1, qz - .35); else P(g, plate(F - .4, .5, .16, .1), M(), 0, 1, qz - .35);
  many(g, xs.map(x => [boll(), x, 1, qz - 1]), D()); many(g, xs.map(x => [box(.4, 1.1, .25), x * .96, .1, qz + .12]), D()); return qz;
}
const pier = (g, x, z0, z1, w, mat = CON()) => { P(g, plate(w, z1 - z0, .4, .2), mat, x, .6, (z0 + z1) / 2); const n = Math.max(3, Math.round((z1 - z0) / 2.6)); many(g, [-1, 1].flatMap(s => Array.from({length: n}, (_, i) => [pile(), x + s * (w / 2 - .3), -1, z0 + .7 + i * (z1 - z0 - 1.4) / (n - 1)])), D()); };
export function beacon(g, x, y, z, h, r) {
  P(g, lathe([[0, 0], [r * 1.3, 0], [r, h * .9], [r * 1.35, h * .91], [r * 1.35, h * .95], [0, h * .95]], 18), L(), x, y, z); many(g, [0, 1, 2].map(i => [new THREE.CylinderGeometry(r * (1.2 - i * .09), r * (1.24 - i * .09), h * .1, 18), 0, h * (.15 + i * .28), 0]), M(), x, y, z);
  const p = pulse(AC.glow); P(g, cyl(r * .75, r * .75, r * 1.2, 14), p, x, y + h * .95 + r * .6, z); P(g, lathe([[0, 0], [r * 1.05, 0], [r * .8, r * .5], [0, r * .9]], 16), M(), x, y + h * .95 + r * 1.2, z); return t => setPulse(p, .55 + .45 * Math.sin(t * 1.8));
}
// T1 boat ramp: a small hull on a cradle, a timber boathouse and a hand derrick
function harbor1() {
  const F = 16, g = G(), p = pulse(AC.glow), st = waterBlock(g, F, F, 1.2), qz = quay(g, F, 5.8, 7, 2.9); waves(st, F - 2, F - 2, 10, 1, (x, z) => z > qz + 1 && Math.abs(x) > 3.5 && x < 4.6);
  const z0 = qz - 1.6, z1 = F / 2 - .8, y1 = -1.75, sl = (1.02 - y1) / (z1 - z0), yy = z => 1.02 - (z - z0) * sl, an = Math.atan(sl);
  prof(g, [[z0, 1.05], [z1, y1], [z1, -2.15], [z0, -2.15]], 5.4, CON()); for (const s of [-1, 1]) prof(g, [[z0, 1.25], [z1 - 3.2, yy(z1 - 3.2) + .55], [z1 - 3.2, -2.1], [z0, -2.1]], .4, M(), s * 2.8);
  beams(g, [-1, 1].map(s => [[s * 1.1, yy(z0) + .12, z0 + .2], [s * 1.1, yy(z1 - .4) + .12, z1 - .4], .2]), D()); many(g, Array.from({length: 8}, (_, i) => [box(3.2, .12, .35), 0, yy(z0 + 1 + i * 1.25) + .03, z0 + 1 + i * 1.25, an]), WOOD());
  const b = G(); b.position.set(0, yy(1) + .2, 1); b.rotation.x = an; g.add(b); hullFrame(b, 0, 2.3, 0, 7.4, 2.9, 1.7, SKIN(), ME(), {t: .13, cut: .1}); slab(b, 1.3, 1, 1.5, L(), 0, 2.28, -1.4, .2); slab(b, 1.35, .4, 1.55, WIN(), 0, 2.7, -1.4, .2); many(b, [-2, 0, 1.6].flatMap(z => [[box(2.6, .35, .3), 0, .3, z], [box(.25, 1.3, .3), 1.35, .8, z], [box(.25, 1.3, .3), -1.35, .8, z]]), WOOD()); many(b, [-2, 1.6].flatMap(z => [-1, 1].map(s => [cyl(.26, .26, .2, 10), s * 1.1, .1, z, 0, 0, H])), D());
  // boathouse
  const h = G(); h.position.set(-5.2, 1, -5.3); g.add(h); P(h, ext([[2.1, 0], [2.1, 2.6], [0, 4.4], [-2.1, 2.6], [-2.1, 0]], 4.2, .06), L()); many(h, [-1, 1].map(s => [plate(2.95, 4.9, .22, .08), s * 1.14, 3.42, 0, 0, 0, -s * .706]), M()); P(h, plate(2.4, .16, 2.4, .1), D(), 0, 0, 2.12); many(h, [[box(.14, 2.3, .1), -.4, 1.15, 0], [box(.14, 2.3, .1), .4, 1.15, 0]], WOOD(), 0, 0, 2.24); P(h, cyl(.5, .5, .14, 16), WIN(), 0, 3.3, 2.1, H);
  // derrick, timber jetty, stores
  const dz = -4.2; P(g, lathe([[0, 0], [.9, 0], [.7, .7], [0, .7]], 14), COD(), 4.6, 1, dz); beams(g, [[[4.6, 1.4, dz], [4.6, 8, dz], .32], [[4.6, 7, dz], [6.8, 1, -6.8], .16], [[4.6, 7, dz], [7.2, 1, -3.6], .16]], M());
  const dk = G(); dk.position.set(4.6, 2, dz); g.add(dk); beams(dk, [[[0, 0, 0], [0, 4.6, 5.4], .26]], M()); beams(dk, [[[0, 5.6, 0], [0, 4.6, 5.3], .08], [[0, 4.6, 5.35], [0, 2.4, 5.35], .06]], D()); slab(dk, .6, .45, .6, AMB(), 0, 1.95, 5.35, .1); P(g, cyl(.45, .45, .4, 12), ME(), 4.6, 2, dz);
  pier(g, 6.1, qz + .1, 6.8, 2, WOOD()); many(g, [[boll(), 5.4, 1, 1], [boll(), 5.4, 1, 5.9]], D()); lamp(g, 6.8, 1, 6.3, p, 2); many(g, [[crate(), 6.9, 1, -7], [crate(), .4, 1, -7], [crate(), 1.9, 1, -7.1], [crate(), 1.1, 2, -7]], WOOD()); lamp(g, -7.3, 1, -2.8, p, 2);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, F / 2 - .8), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.4)); dk.rotation.y = -1.1 + Math.sin(t * .4) * .5; }};
  return g;
}
// T2 covered shipyard: a tall vaulted hall that stands over the water
function harbor2() {
  const F = 24, g = G(), p = pulse(AC.glow), st = waterBlock(g, F, F, 1.2), qz = quay(g, F, 8.6, 9, 8), w = 15.4, hh = 11.6, len = 17.6, zc = .6, zf = zc + len / 2;
  waves(st, F - 2, F - 2, 14, 2, (x, z) => z > qz + 1 && Math.abs(x) > 8.3 && x < 8 || z > zf + 1 && Math.abs(x) < 7);
  const foot = (a, b, n) => { const q = archPts(a, b, n, 20); return [[a / 2, -2], ...q, [-a / 2, -2]]; }, out = foot(w, hh, 2.7), inn = foot(11.4, 9.4, 3);
  P(g, ext(band(out, inn), len, .1), L(), 0, 0, zc); const rib = ext(band(foot(w + .6, hh + .35, 2.7), foot(w - .1, hh - .05, 2.7)), .6, .05); many(g, [0, 1, 2, 3, 4].map(i => [rib, 0, 0, zc - len / 2 + .5 + i * (len - 1) / 4]), M());
  P(g, ext(band(foot(12.9, 10.2, 3), inn), .7, .08), M(), 0, 0, zf + .2); P(g, ext(archPts(11.4, 9.4, 3, 18), .2, 0), INNER(), 0, 0, zc - len / 2 + .6); P(g, ext(archPts(11.5, 9.45, 3, 18), .2, 0), COD(), 0, 0, zc - len / 2 + .18); many(g, [0, 1, 2, 3].map(i => [box(8.6, .5, .16), 0, 2.4 + i * 1.5, 0, .5]), D(), 0, 0, zc - len / 2 - .08);
  const cut = 7.6, sh = archPts(11.4, 9.4, 3, 28).filter(q => q[1] >= cut); P(g, ext([[sh[0][0], cut], ...sh, [-sh[0][0], cut]], .2, .02), ME(), 0, 0, zf - .4); P(g, box(sh[0][0] * 2, .22, .3), AMB(), 0, cut, zf - .4);
  many(g, [0, 1, 2, 3].map(i => [plate(3, 3, .3, .2), 0, hh + .02, zc - len / 2 + 2.6 + i * 4.15]), WIN()); many(g, [-1, 1].flatMap(s => [0, 1, 2, 3].map(i => [box(.14, 2.4, 1), s * 5.55, 3.6, zc - 6 + i * 4.2])), p);
  hullFrame(g, 0, 1.7, 3, 11.6, 6.4, 2.4, SKIN(), ME(), {t: .16}); slab(g, 3, 1.4, 2.6, toon(0xb9c0c7), 0, 1.75, .2, .2);
  // quay side: yard office, beacon; water side: moored tug, crane pier
  office(g, -9.8, 1, -8.6, 3.4, 5.4, 4.4, 2); const bc = beacon(g, 10, 1, -10, 6.2, .8); many(g, [[crate(), 9.4, 1, -5.6], [crate(), 10.9, 1, -5.7], [crate(), 10.2, 2, -5.6]], WOOD());
  const tug = G(); tug.position.set(-10, 0, 3.6); g.add(tug); P(tug, loft([{z: -2.6, w: 1.7, h: 1.4, y: .1, n: 4, tb: .3}, {z: 1, w: 2, h: 1.5, y: .1, n: 4, tb: .3}, {z: 2.7, w: .4, h: 1.5, y: .3, n: 3, tb: .5}], 18), M()); slab(tug, 1.3, 1.2, 1.6, L(), 0, .8, -.1, .2); slab(tug, 1.35, .45, 1.65, WIN(), 0, 1.35, -.1, .2); P(tug, cyl(.22, .26, 1, 10), D(), 0, 2, -1.2);
  pier(g, 10.2, qz + .1, 10.6, 2.6); many(g, [[boll(), 9.2, 1, 0], [boll(), 9.2, 1, 9.6]], D()); const cr = towerCrane(g, 10.3, 5, 1, 14.5, 7.6, 1); lamp(g, 11.1, 1, 10, p, 2.2); lamp(g, -8.6, 1, qz - 1.6, p, 2.2);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, F / 2 - .8), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.4)); bc(t); cr.rotation.y = -1.7 + Math.sin(t * .35) * .5; cr.userData.hook.position.y = Math.sin(t * .9) * .4; tug.position.y = Math.sin(t) * .06; }};
  return g;
}
// T3 fitting-out dock: a giant hammerhead crane over an open basin and a stepped headquarters
function harbor3() {
  const F = 32, g = G(), p = pulse(AC.glow), st = waterBlock(g, F, F, 1.2), dw = 13, qz = quay(g, F, 11.4, 13); waves(st, F - 2, F - 2, 20, 3, (x, z) => z > qz + 1 && (Math.abs(x) > 9 ? x < 11 && (z > 9 || x > 0) : z > 13.4));
  const dl = F - 11.4 - 1.4;
  for (const s of [-1, 1]) { const x = s * (dw / 2 + .9); P(g, plate(1.8, dl, 3.1, .3), CON(), x, -2.2, qz + dl / 2 + .1); P(g, plate(1.9, dl + .1, .22, .3), M(), x, .85, qz + dl / 2 + .1); many(g, [0, 1, 2, 3, 4].map(i => [box(.1, .35, .9), x - s * .92, .35, qz + 2 + i * 3.8]), p); for (const z of [qz + 6, F / 2 - 1.8]) lamp(g, x + s * .5, 1.05, z, p, 2.4); }
  const hz = qz + dl * .47; hullFrame(g, 0, 1.7, hz, dl * .84, 8.8, 2.7, SKIN(), ME(), {t: .19}); slab(g, 4.2, 1.5, 3, toon(0xb9c0c7), 0, 1.75, hz - 4.4, .3); slab(g, 2.6, 1.3, 2, toon(0xb9c0c7), 0, 3.2, hz - 4.6, .2); P(g, cyl(1.2, 1.3, .5, 20), D(), 0, 1.95, hz - 1);
  // hammerhead crane on its own block
  const cx = -12.2, cz = 3; P(g, plate(6.4, 8.6, 3.3, .6), CON(), cx, -2.2, cz); P(g, plate(6.6, 8.8, .25, .6), M(), cx, .95, cz); P(g, latticeMast(4, 17, .42), M(), cx, 1.1, cz); many(g, [[-2, -2], [2, -2], [2, 2], [-2, 2]].map(([a, b]) => [plate(1.2, 1.2, .8, .15), a, 0, b]), D(), cx, 1.15, cz); slab(g, 5, .7, 5, L(), cx, 18, cz, .5);
  const cr = G(); cr.position.set(cx, 18.7, cz); g.add(cr); P(cr, cyl(2, 2.2, .9, 24), ME(), 0, .45); P(cr, latticeJib(-6.4, 16.5, 2.8, 2.6, .36), M(), 0, 1.1); slab(cr, 3.4, 2.4, 2.9, COD(), 0, -.1, -5.1, .3); slab(cr, 2.8, 2.4, 3.4, L(), 0, 3.4, -1.2, .3); slab(cr, 2.9, .8, 3.5, WIN(), 0, 4.4, -1.2, .3); slab(cr, 3.1, .3, 3.7, M(), 0, 5.7, -1.2, .4); P(cr, cyl(.06, .08, 2.4, 6), ME(), 0, 7, -1.2); P(cr, sph(.2, 8, 6), RED(), 0, 8.2, -1.2);
  const tr = G(); tr.position.set(0, 1, 11); cr.add(tr); slab(tr, 2.4, .6, 2, D(), 0, -.6, 0, .1); beams(tr, [[[-.6, -.5, 0], [-.6, -6, 0], .08], [[.6, -.5, 0], [.6, -6, 0], .08]], D()); slab(tr, 2, .8, 1.1, AMB(), 0, -6.8, 0, .2);
  // stepped headquarters, warehouse vault, beacon
  office(g, 9.4, 1, -9.6, 11, 6.4, 4.6, 2); office(g, 11, 5.8, -10.2, 6.6, 4.6, 4.2, 2, 0); const rad = radarDish(g, 11, 10.3, -10.2, 1.1); hangar(g, 11, 7, 8, -9.6, 1, -11, {ribs: 4, door: .66, doorH: .66, n: 2.6, p}); const bc = beacon(g, 0, 1, -13.4, 11, 1.1);
  pier(g, 13.2, qz + .1, 14, 3.8);
  const box2 = plate(1.7, 3.2, 1.4, .06); for (const [q, m] of [[0, M()], [1, L()], [2, WOOD()]]) many(g, [0, 1, 2, 3, 4, 5].filter(i => i % 3 === q).map(i => [box2, 12.3 + (i % 2) * 1.9, 1 + (i > 3 ? 1.4 : 0), .4 + (i % 4 >> 1) * 3.7]), m);
  many(g, [0, 1, 2, 3].map(i => [boll(), 11.7, 1, -3 + i * 5]), D());
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, F / 2 - .8), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.4)); bc(t); cr.rotation.y = 1.45 + Math.sin(t * .22) * .5; tr.position.z = 11 + Math.sin(t * .4) * 3; rad.rotation.y = t * 1.2; }};
  return g;
}
export function harbor(t) { return [harbor1, harbor2, harbor3][t - 1](); }

// ================= SUBMARINE YARD =================
export function buoys(g, list) { // [x, z, isRed]; returns the blink function
  const m = [pulse(0xff4a3a), pulse(0x5aff7a)], bg = lathe([[0, -.3], [.4, -.3], [.45, .15], [.2, .9], [0, .95]], 12);
  for (const red of [true, false]) { const l = list.filter(b => b[2] === red); if (!l.length) continue; many(g, l.map(b => [bg, b[0], 0, b[1]]), red ? toon(0xd84a3a) : toon(0x3ea65a)); many(g, l.map(b => [sph(.16, 8, 6), b[0], 1.05, b[1]]), m[red ? 0 : 1]); }
  return t => m.forEach((q, i) => setPulse(q, Math.sin(t * 3 + i * 2) > .5 ? 1 : .2));
}
const bunkerFace = (outer, holes, len) => ext(comb(outer, holes, -2), len, .1);
// T1 ship lift: two floats, two portal frames and a boat hoisted on the grid between them
function sub1() {
  const F = 16, g = G(), p = pulse(AC.glow), st = waterBlock(g, F, F, 1.6); waves(st, F - 2, F - 2, 9, 4, (x, z) => Math.abs(x) > 6 || z > 7);
  for (const s of [-1, 1]) { P(g, pontoon(13.4, 2.4, 1.1), M(), s * 4.4, 0, 0); P(g, plate(2.1, 12, .2, .3), L(), s * 4.4, 1.05, -.3); many(g, [-4.6, -1.4, 1.8, 5].map(z => [boll(), s * 3.7, 1.25, z]), D()); }
  slab(g, 7, 1.2, 1.8, M(), 0, -.1, -5.8, .3); slab(g, 7, .2, 1.9, L(), 0, 1.05, -5.8, .3);
  for (const z of [-3, 3]) { beams(g, [-1, 1].flatMap(s => [[[s * 5.1, 1.2, z - .9], [s * 4.4, 6.8, z], .3], [[s * 5.1, 1.2, z + .9], [s * 4.4, 6.8, z], .3], [[s * 4.95, 2.8, z - .65], [s * 4.95, 2.8, z + .65], .2]]), M()); slab(g, 10.2, 1, .9, M(), 0, 6.4, z, .1); P(g, box(8, .16, .06), AMB(), 0, 6.9, z + .48); many(g, [-1, 1].map(s => [cyl(.5, .5, .7, 14), s * 2.5, 7.6, z, 0, 0, H]), ME()); many(g, [-1, 1].map(s => [sph(.14, 8, 6), s * 4.9, 7.5, z]), RED()); }
  const lift = G(); g.add(lift); many(lift, [...[-1, 1].map(s => [box(.35, .4, 9.4), s * 2.5, 0, 0]), ...[-4, -2, 0, 2, 4].map(z => [box(5.2, .3, .4), 0, 0, z])], ME()); many(lift, [-2.4, 1.6].flatMap(z => [-1, 1].map(s => [box(.5, 1.1, .6), s * .95, .5, z, 0, 0, s * .35])), WOOD()); beams(lift, [-3, 3].flatMap(z => [-1, 1].map(s => [[s * 2.5, 0, z], [s * 2.5, 6.1, z], .09])), D()); dockedSub(lift, 0, -.2, .9, 1.25);
  office(g, 4.5, 1.2, -5, 1.9, 2.4, 2, 1); P(g, cyl(.05, .05, 2, 6), ME(), 4.6, 4.4, -5.6); P(g, sph(.13, 8, 6), RED(), 4.6, 5.4, -5.6); many(g, [[drum(), 0, .48, 0], [drum(), .1, .48, .9], [drum(), -.1, .48, -4.8]], WOOD(), -4.5, 1.2, -.4);
  for (const s of [-1, 1]) lamp(g, s * 5.1, 1.2, 5.6, p, 2); const b = buoys(g, [[-3, 7.3, true], [3, 7.3, false]]);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, -1, 7), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2)); b(t); lift.position.y = .55 + Math.sin(t * .45) * .4; }};
  return g;
}
// T2 whaleback bunker: one deep pen under a curved concrete back that carries a conning tower
function sub2() {
  const F = 24, g = G(), p = pulse(AC.glow), st = waterBlock(g, F, F, 1.6), bd = 15, bz = -F / 2 + .7 + bd / 2, zf = bz + bd / 2, w = 18; waves(st, F - 2, F - 2, 14, 5, (x, z) => z > zf + 1 && Math.abs(Math.abs(x) - 6.6) > 1.6 && Math.abs(x) > 2);
  const arch = (a, h) => [[a / 2, -2], ...archPts(a, h, 2.5, 22), [-a / 2, -2]]; P(g, bunkerFace(arch(w, 9.4), [{x: 0, pts: archPts(8.8, 5.9, 3, 16)}], bd), CON(), 0, 0, bz);
  const rib = ext(band(arch(w + 1.1, 9.95), arch(w - .1, 9.35)), 1, .1); many(g, [0, 1, 2, 3].map(i => [rib, 0, 0, bz - bd / 2 + 1 + i * (bd - 2.6) / 3]), COD()); P(g, plate(1.5, bd - 1.4, .5, .3), M(), 0, 9.6, bz);
  pen(g, 0, bz, bd, 8.8, 5.9, p); dockedSub(g, 0, zf - 1.8, 1.35, -.4);
  // conning tower on the back
  const sail = loft([{z: -2.6, w: .5, h: 3.6, n: 3}, {z: -1.6, w: 1.9, h: 3.9, n: 3}, {z: .9, w: 2.1, h: 4, n: 3}, {z: 2.3, w: .8, h: 3.8, n: 3}], 20); P(g, sail, M(), 0, 11.6, bz + 1); P(g, loft([{z: -1.7, w: 1.94, h: .6, n: 3}, {z: .9, w: 2.16, h: .6, n: 3}, {z: 2, w: 1.2, h: .6, n: 3}], 20), WIN(), 0, 12.6, bz + 1); P(g, plate(6.4, 1.5, .24, .3), L(), 0, 11.6, bz + 1.4);
  const rd = G(); rd.position.set(0, 15.4, bz + .2); g.add(rd); P(rd, plate(2.8, .3, .6, .1), L()); many(g, [[cyl(.12, .14, 2.2, 8), 0, 14.4, .2], [cyl(.09, .09, 3, 8), 0, 14.8, 1.5], [box(.3, .3, .5), 0, 16.3, 1.6], [cyl(.06, .06, 2.4, 6), 0, 14.6, -.9]], ME(), 0, 0, bz);
  const vent = lathe([[0, 0], [.55, 0], [.55, 1.8], [.8, 1.9], [.8, 2.3], [0, 2.5]], 14); many(g, [-1, 1].flatMap(s => [-3.4, 1.4].map(z => [vent, s * 5.4, 7.3, bz + z])), L());
  for (const s of [-1, 1]) { pier(g, s * 6.7, zf + .7, 10.6, 1.8); P(g, plate(1.9, 10 - zf, .14, .2), M(), s * 6.7, .96, zf / 2 + 5.6); many(g, [0, 1, 2].map(i => [boll(), s * 6.1, 1.1, zf + 2 + i * 2.6]), D()); lamp(g, s * 7.3, 1.1, 10, p, 2.2); }
  const b = buoys(g, [[-9.6, 9.6, true], [9.6, 9.6, false], [-9.6, 5.6, true], [9.6, 5.6, false]]);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, -1, zf + 1.5), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2)); b(t); rd.rotation.y = t * 1.6; }};
  return g;
}
// T3 terraced base: three pens, two set-back floors and a glass dive tower with a test boat inside
function sub3() {
  const F = 32, g = G(), p = pulse(AC.glow), st = waterBlock(g, F, F, 1.6), bd = 16, bz = -F / 2 + .8 + bd / 2, zf = bz + bd / 2, w = 29, h = 7.8, e = 1.2; waves(st, F - 2, F - 2, 18, 6, (x, z) => z > zf + 1.5 && Math.abs(x) > 2.5);
  P(g, bunkerFace([[w / 2, -2], [w / 2, h - e], [w / 2 - e, h], [-w / 2 + e, h], [-w / 2, h - e], [-w / 2, -2]], [{x: -9.8, pts: archPts(5.8, 4.7, 3, 14)}, {x: 0, pts: archPts(9.6, 6.1, 3, 16)}, {x: 9.8, pts: archPts(5.8, 4.7, 3, 14)}], bd), CON(), 0, 0, bz);
  pen(g, -9.8, bz, bd, 5.8, 4.7, p); pen(g, 9.8, bz, bd, 5.8, 4.7, p); pen(g, 0, bz, bd, 9.6, 6.1, p); dockedSub(g, 0, zf - 1.8, 1.45, -.4); dockedSub(g, 9.8, zf - 1.4, .9);
  P(g, plate(w - 1.6, bd - .8, .3, .8), M(), 0, h - .06, bz);
  slab(g, 18.6, 4, 9.6, CON(), 3.4, h + .2, bz - 1.6, 1); many(g, [0, 1, 2, 3, 4, 5, 6].map(i => [plate(1.7, .3, 1.1, .1), -4.1 + i * 2.5, h + 1.7, bz + 3.2]), WIN()); slab(g, 19, .4, 10, M(), 3.4, h + 4.1, bz - 1.6, 1); slab(g, 11, 3.4, 6, L(), .2, h + 4.4, bz - 2.4, .8); slab(g, 11.1, 1, 6.1, WIN(), .2, h + 5.9, bz - 2.4, .8); slab(g, 11.5, .4, 6.4, M(), .2, h + 7.7, bz - 2.4, .9);
  P(g, lathe([[0, 0], [2.3, 0], [2.3, .7], [2, .8], [1.9, 1.6], [1.2, 2.5], [0, 2.9]], 26), L(), 9.2, h + 4.4, bz - 1.8); P(g, tor(2.2, .13, 28), p, 9.2, h + 5.15, bz - 1.8, H); const rad = radarDish(g, -2.4, h + 8, bz - 2.4, 1.2); P(g, latticeMast(.8, 5.4, .12), ME(), 2.8, h + 8, bz - 3); slab(g, 1.1, .2, 1.1, D(), 2.8, h + 13.35, bz - 3, .1); P(g, sph(.18, 8, 6), RED(), 2.8, h + 13.65, bz - 3);
  // dive tower on the roof, pump room at its foot
  const tx = -10.4, tz = bz - .6, B = h + .1; P(g, lathe([[0, 0], [3.7, 0], [3.7, 1.3], [2.9, 2], [0, 2]], 28), COD(), tx, B, tz); P(g, cyl(2.3, 2.3, 14, 28), toon(0x49b4ea, {transparent: true, opacity: .42, depthWrite: false}), tx, B + 9, tz); const tr = new THREE.TorusGeometry(2.4, .16, 6, 28);
  many(g, [2.1, 5.6, 9, 12.4, 15.9].map(y => [tr, 0, y, 0, H]), M(), tx, B, tz); many(g, [0, 1, 2, 3].map(i => [box(.3, 14, .3), Math.sin(i * H + .785) * 2.42, 9, Math.cos(i * H + .785) * 2.42, 0, i * H + .785]), ME(), tx, B, tz);
  P(g, lathe([[0, 0], [2.9, 0], [2.9, 1.6], [2.2, 2.4], [0, 2.6]], 28), L(), tx, B + 15.9, tz); P(g, cyl(2.94, 2.94, .6, 28), WIN(), tx, B + 16.8, tz); P(g, cyl(.05, .07, 2.4, 6), ME(), tx, B + 19.5, tz); P(g, sph(.18, 8, 6), RED(), tx, B + 20.8, tz);
  const test = G(); test.position.set(tx, B + 8, tz); g.add(test); P(test, loft([{z: -1.7, w: .2, h: .2}, {z: -1.1, w: .75, h: .75}, {z: 1, w: .85, h: .85}, {z: 1.75, w: .3, h: .3}], 14).rotateX(-H), toon(0xf2c230)); many(test, [[box(.2, .9, .7), 0, .3, .55], [box(1.4, .12, .4), 0, -1.3, 0], [box(.12, .5, 1.2), 0, -1.4, 0]], D());
  beams(g, [[[tx + 2.2, B + 1, tz], [-5, B + 1, tz], 1.2]], ME());
  // roof crane and stores at the front edge
  const cr = towerCrane(g, 11.6, zf - 2.4, h + .2, 7, 8.4, 1.15); many(g, [[crate(), -3, 0, 0], [crate(), -1.5, 0, 0], [crate(), -2.2, 1, 0], [crate(), 4, 0, .3]], WOOD(), 0, h + .24, zf - 2.6); for (const s of [-1, 1]) lamp(g, s * 13, h + .2, zf - 1, p, 2);
  const b = buoys(g, [[-5.6, 13.6, true], [5.6, 13.6, false], [-5.6, 8, true], [5.6, 8, false]]);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, -1, zf + 1.5), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2)); b(t); rad.rotation.y = t * 1.1; cr.rotation.y = -.9 + Math.sin(t * .3) * .5; test.position.y = B + 9 + Math.sin(t * .35) * 4.2; test.rotation.y = t * .5; }};
  return g;
}
export function subYard(t) { return [sub1, sub2, sub3][t - 1](); }

// ================= NAVAL PLATFORM =================
// floating dock wall with white deck, bollards, inner lights. side = -1 / 1
function dockWall(g, s, x, dl, wt, wh, p, nb = 6) {
  P(g, pontoon(dl, wt, wh), M(), s * x, 0, 0); P(g, plate(wt * .94, dl - 1.7, .25, .3), L(), s * x, wh - .05, -.35); const n = Math.max(3, Math.round(dl / 4.6));
  many(g, [[box(.08, .28, dl - 2.6), 0, .7, 0], ...Array.from({length: n}, (_, i) => [plate(.12, 1.4, wh * .4, .05), 0, wh * .42, -dl / 2 + 2.2 + i * (dl - 5) / (n - 1)])], L(), s * (x + wt / 2 + .01), 0, 0);
  many(g, Array.from({length: nb}, (_, i) => [boll(), 0, 0, -dl / 2 + 1.5 + i * (dl - 3.5) / (nb - 1)]), D(), s * (x - wt / 2 + .35), wh + .2, 0); many(g, Array.from({length: n}, (_, i) => [box(.12, .35, .7), 0, 0, -dl / 2 + 3 + i * (dl - 6) / (n - 1)]), p, s * (x - wt / 2), wh * .55, 0);
}
// T1 floating dry dock: low walls, one light crane
function nav1() {
  const F = 16, g = G(), p = pulse(AC.glow), st = waterBlock(g, F + .3, F + .3, 2.6); waves(st, F, F, 9, 8, (x, z) => Math.abs(x) > 7.4 && Math.abs(x) < 7.8 || z > 7.2 && z < 7.8);
  const dl = 13.8, wh = 2.1; for (const s of [-1, 1]) { dockWall(g, s, 5.1, dl, 2.3, wh, p, 5); many(g, [-4, -1, 2, 5].map(z => [tyre(), s * 6.35, .9, z, 0, H]), D()); lamp(g, s * 5.9, wh + .2, 5.6, p, 1.8); }
  slab(g, 8.2, wh + 1.2, 2.4, M(), 0, -1.3, -5.6, .3); slab(g, 8.2, .25, 2.5, L(), 0, wh - .15, -5.6, .3); hullFrame(g, 0, 1.6, .9, 10, 5.2, 2.2, SKIN(), ME(), {t: .16}); slab(g, 2.4, 1.1, 1.8, toon(0xb9c0c7), 0, 1.65, -1.6, .2);
  office(g, -1.6, wh + .1, -5.6, 3, 1.9, 2.1, 1); many(g, [[crate(), 1.6, 0, 0], [crate(), 3, 0, 0]], WOOD(), 0, wh + .1, -5.7); const cr = towerCrane(g, 5.2, -1.6, wh + .15, 5.6, 5.8, .8); const b = buoys(g, [[-7.2, 7.2, true], [7.2, 7.2, false]]);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, 7.9), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.4)); b(t); cr.rotation.y = -1.45 + Math.sin(t * .3) * .5; cr.userData.hook.position.y = .9 + Math.sin(t * .8) * .3; }};
  return g;
}
// T2 jack-up rig: a high working deck on four lattice legs, the ship floats in below it
function nav2() {
  const F = 24, g = G(), p = pulse(AC.glow), st = waterBlock(g, F + .3, F + .3, 3.8), Y = 8.6, lx = 9.3, lz = 8.2; waves(st, F, F, 12, 9, (x, z) => Math.abs(x) < 6.6 && Math.abs(x) > 4.6 || z > 10.6 && z < 11);
  for (const s of [-1, 1]) { P(g, pontoon(21.4, 3.4, .9), D(), s * lx, 0, 0); P(g, plate(3.1, 20, .2, .3), COD(), s * lx, .85, -.3); for (const z of [-lz, lz]) { P(g, latticeMast(2, 21, .3), M(), s * lx, .9, z); slab(g, 3.4, 3, 3.4, L(), s * lx, Y + .9, z, .4); slab(g, 3.6, .3, 3.6, M(), s * lx, Y + 3.8, z, .5); slab(g, 2.5, .5, 2.5, ME(), s * lx, 21.8, z, .2); P(g, sph(.18, 8, 6), RED(), s * lx, 22.5, z); } }
  // U-shaped deck
  for (const s of [-1, 1]) { slab(g, 4.4, 1.4, 21.6, CON(), s * lx, Y - .5, 0, .5); slab(g, 4.6, .5, 21.8, M(), s * lx, Y - .2, 0, .5); many(g, [0, 1, 2, 3, 4].map(i => [box(.14, .4, 1.1), s * (lx - 2.26), Y - .2, -7 + i * 4]), p); }
  slab(g, 14.6, 1.4, 6.8, CON(), 0, Y - .5, -7.4, .1); slab(g, 14.6, .5, 7, M(), 0, Y - .2, -7.4, .1); beams(g, [-1, 1].flatMap(s => [[[s * lx, 1, -3.6], [s * lx, Y - .4, 1], .4], [[s * lx, Y - .4, -3.6], [s * lx, 1, 1], .4]]), ME());
  office(g, -1.8, Y + .9, -7.6, 8, 4.8, 6.6, 3); P(g, lathe([[0, 0], [1.6, 0], [2.9, .5], [2.9, .85], [0, .85]], 32), D(), -1.8, Y + 8, -7.4); P(g, tor(2.3, .1, 28), AMB(), -1.8, Y + 8.88, -7.4, H); many(g, [[box(.35, .05, 2), -.6], [box(.35, .05, 2), .6], [box(1.2, .05, .35)]], L(), -1.8, Y + 8.88, -7.4, false);
  hullFrame(g, 0, 1.7, 1.6, 16.4, 7.8, 2.6, SKIN(), ME(), {t: .19}); slab(g, 3.6, 1.5, 2.6, toon(0xb9c0c7), 0, 1.75, -2, .3); slab(g, 2.2, 1.1, 1.6, toon(0xb9c0c7), 0, 3.2, -2.2, .2);
  // travelling bridge crane over the open well, flare boom at the stern
  many(g, [-1, 1].map(s => [box(.3, .4, 10.8), s * 7.8, Y + 1.1, .9]), ME()); const br = G(); br.position.y = Y + 1.3; g.add(br); slab(br, 16.2, 1.2, 1.3, M(), 0, 0, 0, .15); P(br, box(13, .18, .06), AMB(), 0, .7, .68); const tr = G(); br.add(tr); slab(tr, 1.8, .7, 1.9, L(), 0, 1.15, 0, .15); beams(tr, [[[0, .2, 0], [0, -3, 0], .1]], D()); slab(tr, 1.2, .5, .7, AMB(), 0, -3.4, 0, .1);
  const cr = towerCrane(g, 5.2, -8, Y + .9, 7.4, 7, .95); beams(g, [[[4, Y + .8, -10.2], [8, Y + 7.4, -11.4], .4], [[5.2, Y + .8, -10.2], [8, Y + 7.4, -11.4], .25]], ME());
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, 11.9), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.4)); br.position.z = 1.4 + Math.sin(t * .4) * 3.8; tr.position.x = Math.sin(t * .7) * 4.6; cr.rotation.y = .5 + Math.sin(t * .3) * .6; cr.userData.hook.position.y = Math.sin(t * .8) * .4; }};
  return g;
}
// T3 battle dock: tall walls joined by a bridge house that ships pass under
function nav3() {
  const F = 32, g = G(), p = pulse(AC.glow), st = waterBlock(g, F + .3, F + .3, 5), dl = 29.6, dw = 13.4, wt = 4, wh = 6.4, x = dw / 2 + wt / 2, bz = -2.6; waves(st, F, F, 18, 10, (a, z) => Math.abs(a) > 11.8 && Math.abs(a) < 13.6 && Math.abs(z) < 13);
  for (const s of [-1, 1]) { dockWall(g, s, x, dl, wt, wh, p, 8); for (const z of [4, 12.4]) lamp(g, s * (x + 1.4), wh + .2, z, p, 2.4); }
  slab(g, dw + .5, wh + 1.4, 5, M(), 0, -1.4, -dl / 2 + 2.7, .3); slab(g, dw + .5, .25, 5.1, L(), 0, wh - .06, -dl / 2 + 2.7, .3); slab(g, 7.6, 3.6, .3, D(), 0, .3, -dl / 2 + 5.2, .15); many(g, [0, 1, 2, 3, 4].map(i => [box(.3, 2.4, .12), -2.8 + i * 1.4, 2.1, -dl / 2 + 5.4]), p);
  hullFrame(g, 0, 2, 2.2, 22.6, 9.6, 3.2, SKIN(), ME(), {t: .22, seg: 11}); slab(g, 4.6, 1.9, 3.6, toon(0xb9c0c7), 0, 2.05, -3, .3); slab(g, 3, 1.6, 2.4, toon(0xb9c0c7), 0, 3.9, -3.2, .3); P(g, lathe([[0, 0], [1.4, 0], [1.3, .7], [0, .7]], 24), toon(0x7f8890), 0, 2.05, 1.2);
  // bridge house: two leg towers and a double-storey span
  for (const s of [-1, 1]) { P(g, loft([{z: 0, w: 3.7, h: 7.6, n: 5}, {z: 9, w: 3.3, h: 5.6, n: 5}], 24).rotateX(-H), L(), s * x, wh + .1, bz); many(g, [1.8, 4.4, 7].map((y, i) => [box(.1, .9, 3.4 - i * .5), s * (1.84 - y * .022), y, 0]), WIN(), s * x, wh + .1, bz); slab(g, 1.4, .12, .5, D(), s * x, wh + .2, bz + 3.7, .05); }
  slab(g, 23, 5.4, 6.4, M(), 0, wh + 8.6, bz, .8); many(g, [0, 1].map(i => [plate(22.4, 6.55, 1.1, .7), 0, wh + 9.6 + i * 2.2, bz]), WIN()); slab(g, 23.6, .5, 7, L(), 0, wh + 13.9, bz, .9); slab(g, 21, .5, 5, COD(), 0, wh + 8.2, bz, .3); many(g, [-6, -3, 0, 3, 6].map(a => [box(1.5, .14, .4), a, wh + 8.12, bz + 1.6]), p);
  const top = wh + 14.4; office(g, -6.6, top, bz, 6, 4.4, 3, 1, 0); const rad = radarDish(g, -6.6, top + 3.3, bz, 1.4); P(g, latticeMast(1, 5.6, .13), ME(), -1.8, top, bz); slab(g, 1.3, .2, 1.3, D(), -1.8, top + 5.5, bz, .1); const bar = G(); bar.position.set(-1.8, top + 5.8, bz); g.add(bar); P(bar, plate(4.4, .35, .8, .1), L()); P(bar, cyl(.12, .12, .5, 8), ME());
  P(g, lathe([[0, 0], [2.4, 0], [3.7, .5], [3.7, .9], [0, .9]], 32), D(), 7, top - .1, bz); P(g, tor(3, .1, 32), AMB(), 7, top + .84, bz, H); many(g, [[box(.45, .05, 2.6), -.8], [box(.45, .05, 2.6), .8], [box(1.6, .05, .45)]], L(), 7, top + .83, bz, false);
  const cranes = [towerCrane(g, x, 8, wh + .15, 9.4, 9.6, 1.15), towerCrane(g, -x, 8, wh + .15, 11.6, 9.6, 1.15)];
  office(g, 0, wh + .15, -dl / 2 + 2.6, 7, 3.6, 3.2, 1); for (const s of [-1, 1]) chimney(g, s * 5.6, wh + .1, -dl / 2 + 2.6, 6.4, .6);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, dl / 2 + 1), anim: t => { setPulse(p, .5 + .5 * Math.sin(t * 2.4)); rad.rotation.y = t * 1.2; bar.rotation.y = -t * 1.7; cranes.forEach((c, i) => { c.rotation.y = (i ? 1.2 : -1.2) + Math.sin(t * .3 + i * 2.5) * .45; c.userData.hook.position.y = .2 + Math.sin(t * .8 + i) * .4; }); }};
  return g;
}
export function navalPlatform(t) { return [nav1, nav2, nav3][t - 1](); }
