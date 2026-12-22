// Aegis Union aircraft (jets, bombers, radar plane, helicopters) + the shared air/sea kit used by air_v, sea_a, sea_v.
// Owned by the air-and-naval agent.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {vloft} from './models_a.js';
export {vloft};

// ============================== kit ==============================
const gc = new Map();
export const cg = (k, f) => { let g = gc.get(k); if (!g) gc.set(k, g = f()); return g; };
// merged geometry, cached by key. parts: [geo, x, y, z, rx, ry, rz, order, scale]. One mesh + one outline instead of many.
export const mg = (key, parts) => cg('mg_' + key, () => mergeGeometries(parts().map(([geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, ord = 'XYZ', sc = 1]) => {
  const src = geo.index ? geo.toNonIndexed() : geo, o = new THREE.BufferGeometry();
  o.setAttribute('position', src.getAttribute('position').clone()); o.setAttribute('normal', src.getAttribute('normal').clone());
  return o.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, ord)), new THREE.Vector3(sc, sc, sc)));
})));
const range = n => Array.from({length: n}, (_, i) => i);
// fan disc turning about z: n pitched blades from radius r0 to R, merged into one mesh. Vertical axis: put it in a group turned -90 deg about x.
export const fanGeo = (n, r0, R, chord, pitch = .4) => mg(`fan${n}_${r0}_${R}_${chord}_${pitch}`, () => { const g = wing([[-chord * .4, r0], [chord * .4, r0], [chord * .5, R], [-chord * .5, R]], .045); return range(n).map(i => [g, 0, 0, 0, Math.PI / 2, pitch, i * Math.PI * 2 / n, 'ZYX']); });
export const mz = (par, x = 0, y = 0, z = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); par.add(o); return o; };
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
export function limb(par, a, b, r, mat) {
  const d = b.clone().sub(a), m = P(par, cap(r, Math.max(.01, d.length())), mat);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}
// cross-section of a loft at any z (linear blend of the stations)
export function stAt(st, z) {
  let i = 0; while (i < st.length - 2 && st[i + 1].z < z) i++;
  const a = st[i], b = st[i + 1], f = Math.min(1, Math.max(0, (z - a.z) / ((b.z - a.z) || 1)));
  const L = (p, d) => (a[p] ?? d) + ((b[p] ?? d) - (a[p] ?? d)) * f;
  return {z, w: L('w', 0), h: L('h', 0), y: L('y', 0), n: L('n', 2.4), tb: L('tb', 0), tt: L('tt', 0)};
}
// thin ring hugging a loft at z: panel line / stripe
export function band(par, st, z, mat, x = 0, t = .09, grow = .05) {
  const s = stAt(st, z), r = {...s, w: s.w + grow, h: s.h + grow};
  return P(par, loft([{...r, z: z - t / 2}, {...r, z: z + t / 2}], 24), mat, x);
}
// half width of a loft station at height yt
export function xAt(s, yt) {
  const hh = s.h / 2, yy = yt - (s.y ?? 0), n = s.n ?? 2.4;
  if (Math.abs(yy) >= hh) return 0;
  const si = (Math.abs(yy) / hh) ** (n / 2), c = Math.sqrt(Math.max(0, 1 - si * si));
  let x = c ** (2 / n) * s.w / 2;
  if (yy < 0 && s.tb) x *= 1 - s.tb * (-yy / hh);
  if (yy > 0 && s.tt) x *= 1 - s.tt * (yy / hh);
  return x;
}
// horizontal stripe hugging a hull at height yt (boot topping, armour belt, deck edge)
export function belt(par, st, yt, th, mat, grow = .07, z0 = -1e9, z1 = 1e9) {
  const lo = st[0].z, hi = st[st.length - 1].z, a = Math.max(z0, lo), b = Math.min(z1, hi), zs = [];
  for (let i = 0; i <= 16; i++) zs.push(a + (b - a) * i / 16);
  for (const s of st) if (s.z > a && s.z < b) zs.push(s.z);   // hit every station, so corners follow the hull exactly
  const X = z => 2 * xAt(stAt(st, z), yt);
  zs.sort((p, q) => p - q); const zz = zs.filter((z, i) => !i || z - zs[i - 1] > .02);
  while (zz.length > 3 && X(zz[zz.length - 1]) === 0) zz.pop();   // stripe leaves the surface: stop there, no drip
  while (zz.length > 3 && X(zz[0]) === 0) zz.shift();
  const R = zz.map((z, i) => {   // widen on slanted faces so the stripe keeps an even height over the surface
    const p = zz[Math.max(0, i - 1)], q = zz[Math.min(zz.length - 1, i + 1)], sl = Math.max(Math.abs((X(z) - X(p)) / ((z - p) || 1)), Math.abs((X(q) - X(z)) / ((q - z) || 1))) / 2;
    const k = grow < .1 ? Math.min(3.5, Math.hypot(1, sl)) : Math.min(1, (z - a) / 1.5, (b - z) / 1.5);
    return {z, w: X(z) + grow * k, h: th, y: yt, n: 8};
  });
  if (grow < .1) { if (zz[zz.length - 1] === hi && X(hi) > .1) R[R.length - 1].z += grow * .6; if (zz[0] === lo && X(lo) > .1) R[0].z -= grow * .6; }
  return P(par, loft(R, 20), mat);
}
// mirrored pair of flat surfaces; pts for the right side, x measured from the root at +x
export function wings2(par, pts, th, mat, x = 0, y = 0, z = 0, dih = 0) {
  return [P(par, wing(pts, th), mat, x, y, z, 0, 0, dih), P(par, wing(pts.map(([a, b]) => [-a, b]), th), mat, -x, y, z, 0, 0, -dih)];
}
// mirrored pair of vertical fins canted outward by `cant`
export function fins2(par, pts, th, mat, x, y = 0, z = 0, cant = 0) {
  const g = fin(pts, th); return [-1, 1].map(sx => P(par, g, mat, sx * x, y, z, 0, 0, -sx * cant));
}
export function pylon(par, x, y, z, len, h, mat) {
  return P(par, cg(`py${len}_${h}`, () => fin([[0, len * .5], [-h, len * .32], [-h, -len * .42], [0, -len * .5]], .09)), mat, x, y, z);
}
// free-fall bomb (nose +z), ~3 long at s = 1: ogive nose, fuze, arming band, cruciform fins in a ring
export function bomb(par, x, y, z, s, body, acc, finMat = body, strakes = null) {
  const b = G(); b.position.set(x, y, z); b.scale.setScalar(s); par.add(b);
  const fg = cg('bmbFin', () => wing([[.12, -.9], [.47, -1.25], [.47, -1.6], [.13, -1.52]], .05));
  P(b, cg('bmb', () => lathe([[0, -1.5], [.12, -1.5], [.15, -1.3], [.24, -.85], [.3, -.3], [.31, .2], [.3, .62], [.26, .95], [.19, 1.2], [.1, 1.38], [.05, 1.46], [0, 1.47]], 16).rotateX(Math.PI / 2)), body);
  P(b, mg('bmbAcc', () => [[cyl(.318, .318, .1, 16).rotateX(Math.PI / 2), 0, 0, .7], [cyl(.315, .315, .05, 16).rotateX(Math.PI / 2), 0, 0, .45], [cyl(.035, .05, .14, 8).rotateX(Math.PI / 2), 0, 0, 1.5]]), acc);
  P(b, mg('bmbTail', () => [...range(4).map(i => [fg, 0, 0, 0, 0, 0, i * Math.PI / 2 + Math.PI / 4]), [tor(.47, .035, 16), 0, 0, -1.43], [cyl(.04, .04, .2, 6), 0, .36, .15]]), finMat);
  if (strakes) P(b, cg('bmbStr', () => wing([[-.25, .4], [.25, .4], [.62, -.1], [.62, -.4], [.25, -.6], [-.25, -.6], [-.62, -.4], [-.62, -.1]], .05)), strakes);
  return b;
}
// missile (nose +z), centred on z; userData.tip = Object3D at the nose
export function missile(par, x, y, z, len, r, body, tip, finMat = body) {
  const k = `m${len}_${r}`, g = G(); g.position.set(x, y, z - len / 2); par.add(g);
  P(g, cg(k + 'b', () => lathe([[0, 0], [r * .8, 0], [r, len * .05], [r, len * .76], [0, len * .76]], 16).rotateX(Math.PI / 2)), body);
  P(g, cg(k + 'n', () => lathe([[0, len * .755], [r, len * .755], [r * .82, len * .88], [r * .4, len * .97], [0, len]], 16).rotateX(Math.PI / 2)), tip);
  const tf = cg(k + 'f', () => wing([[r * .8, len * .03], [r * 3.3, 0], [r * 3.3, len * .1], [r * .8, len * .2]], Math.max(.04, r * .35)));
  const mf = cg(k + 'm', () => wing([[r * .8, len * .5], [r * 2.2, len * .55], [r * 2.2, len * .6], [r * .8, len * .66]], Math.max(.035, r * .3)));
  P(g, mg(k + 'fins', () => range(4).flatMap(i => [tf, mf].map(q => [q, 0, 0, 0, 0, 0, i * Math.PI / 2 + Math.PI / 4]))), finMat);
  g.userData.tip = mz(g, 0, 0, len); return g;
}
// jet nozzle facing -z with a hot core; userData.glow = the core disc
export function nozzle(par, x, y, z, r, len, mat, hot, petal) {
  const n = G(); n.position.set(x, y, z); par.add(n);
  P(n, cg(`nz${r}_${len}`, () => lathe([[r * .6, len * .25], [r * .82, 0], [r, len * .06], [r * .97, len * .5], [r * .87, len], [r * .76, len], [r * .66, len * .45]], 24).rotateX(-Math.PI / 2)), mat);
  const gl = P(n, cg(`nzg${r}`, () => cyl(r * .66, r * .66, .05, 20).rotateX(Math.PI / 2)), glow(hot), 0, 0, -len * .32);
  P(n, cg(`nzc${r}`, () => lathe([[0, 0], [r * .3, 0], [0, r * .5]], 12).rotateX(-Math.PI / 2)), toon(0x3a3f48), 0, 0, -len * .3);
  if (petal) P(n, cg(`nzp${r}_${len}`, () => tor(r * .83, Math.max(.035, r * .07), 24)), petal, 0, 0, -len);
  n.userData.glow = gl; return n;
}
export function canopy(par, x, y, z, sx, sy, sz, gmat, frameMat, rings = []) {
  const c = P(par, cg('canS', () => sph(1, 26, 16)), gmat, x, y, z); c.scale.set(sx, sy, sz);
  for (const f of rings) { const k = Math.sqrt(1 - f * f), r = P(par, tor(sx * k, .045, 28), frameMat, x, y, z + f * sz); r.scale.y = sy / sx; }
  return c;
}
// helicopter rotor turning about y
export function rotor(par, x, y, z, n, R, chord, blade, hub, tipMat) {
  const r = G(); r.position.set(x, y, z); par.add(r);
  P(r, lathe([[0, -.35], [.45, -.35], [.5, -.1], [.42, .15], [.2, .32], [0, .35]], 18), hub);
  const bg = wing([[.35, -chord * .5], [R * .9, -chord * .45], [R, -chord * .15], [R, chord * .3], [R * .9, chord * .5], [.35, chord * .5]], .09);
  const tg = wing([[R * .88, -chord * .47], [R, -chord * .15], [R, chord * .3], [R * .88, chord * .5]], .1);
  const k = `rot${n}_${R}_${chord}`, an = range(n).map(i => i * Math.PI * 2 / n);
  P(r, mg(k, () => an.map(a => [bg, 0, .05, 0, 0, a, 0])), blade);
  if (tipMat) P(r, mg(k + 't', () => an.map(a => [tg, 0, .06, 0, 0, a, 0])), tipMat);
  P(r, mg(k + 'h', () => an.map(a => [cyl(.09, .09, .5, 8), Math.cos(a) * .45, .05, -Math.sin(a) * .45, 0, a, Math.PI / 2])), hub);
  return r;
}
// propeller turning about z (blades in the xy plane), spinner pointing +z
export function prop(par, x, y, z, n, R, chord, blade, spinner) {
  const p = G(); p.position.set(x, y, z); par.add(p);
  P(p, lathe([[0, -.3], [R * .16, -.3], [R * .15, .1], [R * .08, .45], [0, .6]], 18).rotateX(Math.PI / 2), spinner);
  const bg = wing([[-chord * .5, R * .12], [chord * .5, R * .12], [chord * .45, R * .8], [chord * .2, R], [-chord * .3, R]], .07);
  P(p, mg(`prop${n}_${R}_${chord}`, () => range(n).map(i => [bg, 0, 0, 0, Math.PI / 2, .35, i * Math.PI * 2 / n, 'ZYX'])), blade);
  return p;
}
// tail rotor / fenestron fan turning about x
export function sideFan(par, x, y, z, n, R, chord, blade, hub) {
  const o = G(); o.position.set(x, y, z); o.rotation.y = Math.PI / 2; par.add(o);
  const p = prop(o, 0, 0, 0, n, R, chord, blade, hub); return p;
}
export const flyBob = (b, t, k = 1) => { b.position.y = Math.sin(t * 1.2) * .2 * k; b.rotation.z = Math.sin(t * .8) * .1 * k; b.rotation.x = Math.sin(t * .6) * .025 * k; };
export const pulse = (list, t, f = 18) => { for (const n of list) n.userData.glow?.scale.setScalar(1 + Math.sin(t * f + n.id) * .08); };
// open bomb bay: dark ceiling, two doors hanging down; returns Object3D at the drop point
export function bay(par, y, z0, z1, hw, doorH, inner, door, edge) {
  P(par, wing([[-hw, z0], [hw, z0], [hw, z1], [-hw, z1]], .06), inner, 0, y);
  for (const sx of [-1, 1]) {
    const pts = [[0, z0 + .05], [doorH, z0 + .05], [doorH, z1 - .05], [0, z1 - .05]].map(([a, b]) => [a * sx, b]);
    P(par, wing(pts, .07), door, sx * hw, y, 0, 0, 0, -sx * 1.05);
    if (edge) P(par, cap(.05, z1 - z0 - .2, 6), edge, sx * (hw + doorH * .5), y - doorH * .87, (z0 + z1) / 2, Math.PI / 2);
  }
  return mz(par, 0, y - .6, (z0 + z1) / 2);
}
// blade drawn as [chord, radial] points, spun about z by a, pitched by p
export function blade(par, geo, mat, a, p = .35) { const m = P(par, geo, mat); m.rotation.order = 'ZYX'; m.rotation.set(Math.PI / 2, p, a); return m; }
export const NL = () => cg('navl', () => sph(.11, 8, 6));
export function navLights(par, x, y, z) { P(par, NL(), glow(0x55ff77), x, y, z); P(par, NL(), glow(0xff4a4a), -x, y, z); }

// ============================== Aegis ==============================
export const AC = {main: 0x4f7fc4, light: 0xd8dee6, dark: 0x2c3340, metal: 0x8d96a3, glow: 0x7fe6ff, hot: 0xaef4ff, bomb: 0x59626f, band: 0xf2c14e};
const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal);
const GLA = () => glow(AC.glow), GS = () => glass(0x9fd8ff);
const BB = () => toon(AC.bomb), BY = () => toon(AC.band), RED = () => toon(0xd9544a);
const aBomb = (par, x, y, z, s) => bomb(par, x, y, z, s, BB(), BY(), BB());
const aMis = (par, x, y, z, len, r) => missile(par, x, y, z, len, r, L(), D(), M());

// twin-engine air-superiority fighter
export function fighter() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -5.5, w: 2.5, h: 1.05, n: 3}, {z: -4.3, w: 3.0, h: 1.3, n: 3}, {z: -.6, w: 3.0, h: 1.42, n: 2.8}, {z: 2.4, w: 1.95, h: 1.35, y: .12, n: 2.6}, {z: 4.5, w: 1.25, h: 1.02, y: .1}, {z: 6.0, w: .68, h: .58, y: .05}, {z: 7.0, w: .06, h: .06, y: 0}];
  P(b, loft(st), L());
  const ns = stAt(st, 5.75); P(b, loft([{...ns, w: ns.w + .03, h: ns.h + .03}, {z: 7.04, w: .07, h: .07}]), D());
  for (const z of [4.7, 1.3, -1.8, -4.0]) band(b, st, z, D());
  const noz = [];
  for (const sx of [-1, 1]) {
    const nac = [{z: -6.0, w: .98, h: .98, y: -.14}, {z: -5.3, w: 1.12, h: 1.12, y: -.14}, {z: -1, w: 1.15, h: 1.2, y: -.1}, {z: 1, w: 1.0, h: 1.1, y: -.1}];
    P(b, loft(nac), M(), sx * .82); band(b, nac, -5.1, D(), sx * .82);
    noz.push(nozzle(b, sx * .82, -.14, -5.95, .5, .85, ME(), AC.hot, D()));
    const it = [{z: -1.2, w: .72, h: 1.0, y: -.12, n: 4}, {z: 1.9, w: .95, h: 1.28, y: -.06, n: 4}, {z: 2.55, w: .95, h: 1.3, y: -.04, n: 4}];
    P(b, loft(it), L(), sx * 1.58);
    P(b, loft([{z: 2.5, w: .74, h: 1.08, y: -.04, n: 4}, {z: 2.6, w: .74, h: 1.08, y: -.04, n: 4}]), D(), sx * 1.58);
    band(b, it, 2.42, ME(), sx * 1.58, .1, .04);
    P(b, wing([[-.2, -1], [.2, -1], [.2, -3], [-.2, -3]], .05), D(), sx * .82, -.74);   // main gear doors
    P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 2.07, .15, 1.6);
  }
  P(b, wing([[-.18, 1.7], [.18, 1.7], [.18, 3.6], [-.18, 3.6]], .04), D(), 0, -.6);   // nose gear door
  canopy(b, 0, .74, 3.0, .5, .48, 1.55, GS(), D(), [-.35, .3]);
  P(b, loft([{z: -3.8, w: .4, h: .2, y: .66}, {z: -.5, w: .95, h: .5, y: .72}, {z: 1.6, w: .9, h: .62, y: .74}, {z: 2.0, w: .5, h: .3, y: .74}]), L());
  P(b, wing([[-.4, -.5], [.4, -.5], [.34, -1.9], [-.34, -1.9]], .06), M(), 0, .99);
  wings2(b, [[0, 1.5], [5.1, -2.1], [5.1, -3.0], [0, -3.4]], .24, M(), 1.35, 0, 0);
  wings2(b, [[.4, -2.78], [4.6, -2.5], [4.6, -2.9], [.4, -3.32]], .08, L(), 1.35, .13);
  wings2(b, [[.2, 1.2], [4.9, -1.85], [4.9, -2.05], [.2, .85]], .08, L(), 1.35, .13);
  fins2(b, [[0, -3.7], [2.5, -5.3], [2.5, -6.2], [0, -6.4]], .18, M(), 1.05, .55, 0, .22);
  fins2(b, [[2.1, -5.05], [2.5, -5.3], [2.5, -6.2], [2.1, -6.15]], .2, L(), 1.05, .55, 0, .22);
  fins2(b, [[.3, -5.8], [2.05, -5.95], [2.05, -6.2], [.3, -6.38]], .2, D(), 1.05, .55, 0, .22);
  wings2(b, [[0, -4.6], [2.6, -5.8], [2.6, -6.6], [0, -6.5]], .16, M(), 1.25, -.12);
  fins2(b, [[0, -3.3], [-.85, -3.9], [-.85, -4.4], [0, -4.65]], .1, D(), 1.0, -.66, 0, -.25);
  const mzs = [];
  for (const sx of [-1, 1]) {
    pylon(b, sx * 3.0, -.1, -1.1, 2.6, .32, D()); mzs.push(aMis(b, sx * 3.0, -.56, -1.1, 3.0, .15).userData.tip);
    pylon(b, sx * 4.45, -.1, -2.0, 2.0, .3, D()); mzs.push(aMis(b, sx * 4.45, -.52, -2.0, 2.4, .12).userData.tip);
    mzs.push(missile(b, sx * 6.58, .02, -2.3, 2.5, .11, L(), RED(), M()).userData.tip);
  }
  P(b, barrel(.05, .9), ME(), .82, .5, 2.6);
  g.userData = {muzzle: mz(b, .82, .5, 3.55), muzzles: mzs, anim: t => { flyBob(b, t); pulse(noz, t); }};
  return g;
}

// two-seat strike fighter: tandem canopy, cranked wing, bombs + standoff missiles
export function strike_fighter() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -6.4, w: 2.6, h: 1.1, n: 3}, {z: -5, w: 3.3, h: 1.4, n: 3}, {z: -1, w: 3.5, h: 1.55, n: 3}, {z: 2.6, w: 2.2, h: 1.45, y: .12, n: 2.6}, {z: 5, w: 1.4, h: 1.1, y: .1}, {z: 6.8, w: .75, h: .6, y: .05}, {z: 8, w: .07, h: .07}];
  P(b, loft(st), M());
  const ns = stAt(st, 6.6); P(b, loft([{...ns, w: ns.w + .03, h: ns.h + .03}, {z: 8.04, w: .08, h: .08}]), D());
  for (const z of [5.3, 1.0, -2.6, -4.8]) band(b, st, z, D());
  const noz = [];
  for (const sx of [-1, 1]) {
    P(b, loft([{z: -4.8, w: .5, h: .25, y: .5}, {z: -3.8, w: 1.0, h: .6, y: .58}, {z: .6, w: 1.0, h: .62, y: .6}, {z: 1.8, w: .5, h: .3, y: .58}]), L(), sx * 1.15);   // conformal tanks
    noz.push(nozzle(b, sx * .78, -.08, -6.3, .55, .9, ME(), AC.hot, D()));
    const it = [{z: -1.4, w: .8, h: 1.05, y: -.2, n: 4}, {z: 2.2, w: 1.0, h: 1.3, y: -.16, n: 4}, {z: 2.9, w: 1.0, h: 1.32, y: -.12, n: 4}];
    P(b, loft(it), L(), sx * 1.75);
    P(b, loft([{z: 2.85, w: .78, h: 1.1, y: -.12, n: 4}, {z: 2.95, w: .78, h: 1.1, y: -.12, n: 4}]), D(), sx * 1.75);
    band(b, it, 2.75, ME(), sx * 1.75, .1, .04);
    P(b, wing([[-.22, -1.4], [.22, -1.4], [.22, -3.4], [-.22, -3.4]], .05), D(), sx * .8, -.76);
    P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 2.26, .15, 2);
  }
  canopy(b, 0, .78, 3.5, .52, .5, 2.4, GS(), D(), [-.55, -.05, .45]);
  P(b, loft([{z: -4.4, w: .5, h: .25, y: .74}, {z: -.5, w: 1.0, h: .55, y: .78}, {z: 1.2, w: .9, h: .6, y: .8}, {z: 1.5, w: .4, h: .3, y: .8}]), L());
  wings2(b, [[0, 3.0], [1.7, .2], [5.6, -2.5], [5.6, -4.6], [4.4, -5.4], [0, -6.5]], .26, M(), 1.6, -.05);
  wings2(b, [[.2, 6.0], [1.0, 4.3], [1.75, 2.9], [1.75, 1.2], [.2, 1.2]], .14, M(), 0, .02);   // chines running into the intakes
  wings2(b, [[.4, -5.6], [4.3, -4.65], [4.3, -5.2], [.4, -6.2]], .09, L(), 1.6, .09);
  P(b, fin([[0, -3], [3.4, -5.6], [3.4, -6.6], [0, -6.8]], .22), M(), 0, .7);
  P(b, fin([[2.9, -5.2], [3.4, -5.6], [3.4, -6.6], [2.9, -6.5]], .24), L(), 0, .7);
  P(b, fin([[.3, -6.25], [2.9, -6.35], [2.9, -6.6], [.3, -6.78]], .24), D(), 0, .7);
  wings2(b, [[0, 6.0], [2.5, 4.1], [2.5, 3.2], [0, 3.9]], .15, L(), .55, .28);   // canards
  fins2(b, [[0, -3.8], [-.9, -4.4], [-.9, -4.9], [0, -5.2]], .1, D(), .95, -.7, 0, -.3);
  const mzs = [];
  for (const sx of [-1, 1]) {
    pylon(b, sx * 2.8, -.12, -1.3, 3.8, .32, D());
    P(b, loft([{z: -3.2, w: .5, h: .2, n: 4}, {z: .6, w: .5, h: .2, n: 4}]), D(), sx * 2.8, -.55);
    aBomb(b, sx * 2.8, -.86, -.25, .55); aBomb(b, sx * 2.8, -.86, -2.15, .55);
    pylon(b, sx * 4.6, -.12, -2.4, 2.0, .3, D()); mzs.push(aMis(b, sx * 4.6, -.55, -2.4, 2.3, .12).userData.tip);
    mzs.push(missile(b, sx * 7.27, .02, -3.0, 2.3, .1, L(), RED(), M()).userData.tip);
    mzs.push(missile(b, sx * .62, -.98, -1.2, 3.6, .2, D(), BY(), D()).userData.tip);   // centreline standoff missiles
  }
  P(b, lathe([[0, -.9], [.22, -.8], [.24, .7], [.12, 1.0], [0, 1.05]], 14).rotateX(Math.PI / 2), D(), 1.75, -.98, 1.6);   // targeting pod
  P(b, sph(.12, 10, 8), GLA(), 1.75, -.98, 2.62);
  P(b, barrel(.05, .9), ME(), -.85, .52, 2.9);
  g.userData = {muzzle: mz(b, -.85, .52, 3.85), muzzles: mzs, anim: t => { flyBob(b, t, .9); pulse(noz, t); }};
  return g;
}

// twin-jet medium bomber: shoulder wing, T-tail, open bay, wing bombs, tail turret
export function bomber() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -10.5, w: .45, h: .6, y: 1.2}, {z: -8, w: 1.6, h: 1.9, y: .8}, {z: -4, w: 2.6, h: 2.7, y: .2}, {z: 5, w: 2.7, h: 2.8, y: 0}, {z: 8.5, w: 2.3, h: 2.4, y: -.05}, {z: 10.4, w: 1.5, h: 1.6, y: -.15}, {z: 11.2, w: .6, h: .7, y: -.2}];
  P(b, loft(st), L());
  for (const z of [9.2, 6, 1.5, -5, -7.5]) band(b, st, z, D());
  belt(b, st, -.35, .14, M(), .06, -8, 10.6);
  P(b, cg('canS', () => sph(1, 26, 16)), toon(0x6fb0d6), 0, -.18, 10.8).scale.set(.7, .7, 1.02);
  canopy(b, 0, -.18, 10.8, .78, .78, 1.1, GS(), D(), [-.2, .35]);
  canopy(b, 0, 1.05, 8.4, .92, .55, 1.5, GS(), D(), [-.3, .25]);
  wings2(b, [[0, 2.6], [10.5, -1.0], [10.5, -2.6], [0, -2.4]], .42, M(), 1.1, .95, 0, -.03);
  wings2(b, [[.6, -1.95], [9.6, -1.75], [9.6, -2.25], [.6, -2.37]], .1, L(), 1.1, 1.18, 0, -.03);
  const noz = [], fans = [];
  for (const sx of [-1, 1]) {
    const x = sx * 4.3;
    P(b, fin([[0, 1.4], [-.9, 1.2], [-.9, -1.3], [0, -1.6]], .14), D(), x, .78);
    const nc = [{z: -1.8, w: .95, h: .95, y: -.45}, {z: -1, w: 1.35, h: 1.35, y: -.45}, {z: 2.4, w: 1.55, h: 1.55, y: -.45}, {z: 3.4, w: 1.48, h: 1.48, y: -.45}];
    P(b, loft(nc), L(), x); band(b, nc, 3.3, ME(), x, .14); band(b, nc, .2, D(), x);
    P(b, cyl(.62, .62, .06, 20), D(), x, -.45, 3.36, Math.PI / 2);
    const f = G(); f.position.set(x, -.45, 3.33); b.add(f); fans.push(f);
    P(f, lathe([[0, 0], [.22, 0], [.12, .35], [0, .45]], 14).rotateX(Math.PI / 2), ME());
    P(f, fanGeo(8, .15, .6, .2), ME());
    noz.push(nozzle(b, x, -.45, -1.75, .48, .7, ME(), AC.hot, D()));
    pylon(b, sx * 7.4, .8, -1.0, 2.0, .32, D());
    aBomb(b, sx * 7.4, .14, -.9, .85);
    P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 11.55, .65, -1.2);
  }
  P(b, fin([[0, -6], [4.2, -9.2], [4.2, -10.6], [0, -10.4]], .32), M(), 0, 1.4);
  P(b, fin([[.3, -9.7], [4.0, -10.2], [4.0, -10.55], [.3, -10.38]], .34), D(), 0, 1.4);
  wings2(b, [[0, -8.7], [4.4, -10.2], [4.4, -11], [0, -10.6]], .24, M(), 0, 5.55);
  P(b, NL(), glow(0xffffff), 0, 5.75, -10.7);
  const bombBay = bay(b, -1.33, -3, 4.2, .82, .75, D(), L(), M());
  for (const z of [-1.8, .6, 3.0]) for (const sx of [-1, 1]) aBomb(b, sx * .4, -1.62, z, .7);
  const tt = G(); tt.position.set(0, 1.2, -10.4); b.add(tt);
  P(tt, sph(.5, 16, 12), GS());
  P(tt, cyl(.5, .5, .2, 16), D(), 0, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) P(tt, barrel(.05, 1.2), ME(), sx * .14, 0, -.2, 0, Math.PI);
  P(b, cyl(.03, .03, 1.2, 6), D(), 0, 1.9, 4, .35);
  g.userData = {muzzle: mz(tt, 0, 0, -1.5), muzzles: [mz(tt, -.14, 0, -1.45), mz(tt, .14, 0, -1.45)], bombBay, anim: t => {
    flyBob(b, t, .6); pulse(noz, t); for (const f of fans) f.rotation.z = t * 22; tt.rotation.y = Math.sin(t * .7) * .4;
  }};
  return g;
}

// four-engine strategic bomber: long bay, huge wing bombs, H-tail, dorsal + tail turrets
export function heavy_bomber() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -14, w: .6, h: .8, y: 1.4}, {z: -11, w: 2.2, h: 2.4, y: .8}, {z: -6, w: 3.4, h: 3.6, y: .2}, {z: 8, w: 3.5, h: 3.7, y: 0}, {z: 12, w: 3.0, h: 3.2, y: -.1}, {z: 14.5, w: 1.9, h: 2.0, y: -.3}, {z: 15.9, w: .45, h: .5, y: -.45}];
  P(b, loft(st), L());
  const ns = stAt(st, 14.9); P(b, loft([{...ns, w: ns.w + .03, h: ns.h + .03}, {z: 15.95, w: .4, h: .45, y: -.45}]), D());
  for (const z of [13.6, 10.5, 4, -2, -8, -11.5]) band(b, st, z, D());
  belt(b, st, .5, .2, M(), .06, -12, 14.6);
  canopy(b, 0, 1.3, 12.6, 1.15, .7, 1.8, GS(), D(), [-.4, .05, .45]);
  wings2(b, [[0, 4.2], [15, .4], [15, -2.0], [0, -3.6]], .56, M(), 1.6, -.6, 0, .06);
  wings2(b, [[1.2, -2.9], [14, -1.5], [14, -2.05], [1.2, -3.4]], .12, L(), 1.6, -.25, 0, .06);
  wings2(b, [[.4, 3.8], [14.5, .35], [14.5, .05], [.4, 3.35]], .12, L(), 1.6, -.25, 0, .06);
  const noz = [], fans = [];
  for (const sx of [-1, 1]) for (const lx of [4.6, 9.2]) {
    const x = sx * (1.6 + lx), le = 4.2 - 3.8 * lx / 15, y0 = -.6 + lx * Math.sin(.06) - 1.25;
    P(b, fin([[0, 1.3], [-.95, 1.0], [-.95, -1.8], [0, -2.2]], .16), D(), x, y0 + 1.0, le - 1.2);
    const nc = [{z: le - 4.6, w: .95, h: .95, y: y0}, {z: le - 3.8, w: 1.4, h: 1.4, y: y0}, {z: le - .2, w: 1.65, h: 1.65, y: y0}, {z: le + .9, w: 1.55, h: 1.55, y: y0}];
    P(b, loft(nc), L(), x); band(b, nc, le + .8, ME(), x, .15); band(b, nc, le - 2.2, D(), x);
    P(b, cyl(.66, .66, .06, 20), D(), x, y0, le + .86, Math.PI / 2);
    const f = G(); f.position.set(x, y0, le + .84); b.add(f); fans.push(f);
    P(f, lathe([[0, 0], [.24, 0], [.12, .38], [0, .5]], 14).rotateX(Math.PI / 2), ME());
    P(f, fanGeo(8, .15, .64, .22), ME());
    noz.push(nozzle(b, x, y0, le - 4.55, .5, .75, ME(), AC.hot, D()));
  }
  for (const sx of [-1, 1]) {
    pylon(b, sx * 3.6, -.9, .4, 2.6, .4, D()); aBomb(b, sx * 3.6, -1.85, .6, 1.35);
    P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 16.6, .3, -.8);
    { const bm = [{z: -14.2, w: .5, h: .6, y: 1.2}, {z: -12.6, w: 1.0, h: 1.2, y: 1.1}, {z: -3, w: 1.5, h: 1.6, y: -.1}, {z: 2.6, w: 1.5, h: 1.5, y: -.3}, {z: 4.2, w: .7, h: .7, y: -.35}]; P(b, loft(bm), M(), sx * 6.6); band(b, bm, -5, D(), sx * 6.6); band(b, bm, -9.5, L(), sx * 6.6, .5); }   // tail booms
    P(b, fin([[-1.6, -11.4], [3.4, -12.5], [3.4, -14.1], [-1.6, -14.3]], .26), M(), sx * 6.6, 1.25);
    P(b, fin([[2.9, -12.4], [3.4, -12.5], [3.4, -14.1], [2.9, -14.0]], .28), L(), sx * 6.6, 1.25);
  }
  wings2(b, [[0, -10.6], [6.4, -12.6], [6.4, -14.1], [0, -13.7]], .3, M(), .3, 1.25);
  P(b, fin([[0, -9.5], [2.0, -11.6], [2.0, -12.6], [0, -12.8]], .26), M(), 0, 1.7);
  const bombBay = bay(b, -1.8, -8.2, 5.6, 1.1, .9, D(), L(), M());
  for (const z of [-6.5, -3.1, .3, 3.7]) for (const sx of [-1, 1]) aBomb(b, sx * .55, -2.14, z, .93);
  const turs = [];
  for (const [z, y, ry, sc] of [[8.3, 1.85, 0, 1], [-14.0, 1.45, Math.PI, .9], [8.6, -1.76, Math.PI, .85]]) {
    const t = G(); t.position.set(0, y, z); t.rotation.set(0, ry, y < 0 ? Math.PI : 0); t.scale.setScalar(sc); b.add(t); turs.push(t);
    P(t, cyl(.78, .78, .16, 18), D());
    P(t, cg('hbt', () => new THREE.SphereGeometry(.72, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)), M());
    P(t, sph(.3, 12, 8), GS(), 0, .45, .35);
    for (const sx of [-1, 1]) P(t, barrel(.07, 1.7), ME(), sx * .22, .25, .4);
  }
  P(b, cyl(.035, .035, 1.6, 6), D(), 0, 2.4, 6, .3); P(b, cyl(.035, .035, 1.2, 6), D(), 0, -2.2, 9, -.3);
  g.userData = {muzzle: mz(turs[0], .22, .25, 2.1), muzzles: turs.flatMap(t => [mz(t, -.22, .25, 2.1), mz(t, .22, .25, 2.1)]), bombBay, turrets: [...turs], anim: t => {
    flyBob(b, t, .45); pulse(noz, t); for (const f of fans) f.rotation.z = t * 20;
    turs[0].rotation.y = Math.sin(t * .5) * .8; turs[1].rotation.y = Math.PI + Math.sin(t * .6) * .5;
  }};
  return g;
}

// turboprop early-warning plane with a rotating radar dome
export function radar_plane() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -9.5, w: .6, h: .8, y: 1.3}, {z: -7, w: 1.8, h: 2.0, y: .7}, {z: -3, w: 2.8, h: 2.9, y: .1}, {z: 5, w: 2.8, h: 2.9, y: 0}, {z: 8, w: 2.2, h: 2.3, y: -.1}, {z: 9.6, w: 1.1, h: 1.2, y: -.25}, {z: 10.3, w: .2, h: .2, y: -.3}];
  P(b, loft(st), L());
  for (const z of [8.6, 6, 0, -4.5]) band(b, st, z, D());
  belt(b, st, .3, .22, M(), .06, -7.5, 9.8);
  canopy(b, 0, .65, 8.3, .95, .55, 1.3, GS(), D(), [-.2, .3]);
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) P(b, cg('rpw', () => sph(.16, 10, 8)), GS(), sx * 1.38, .55, 4 - i * 1.6).scale.set(.4, 1, 1);
  wings2(b, [[0, 2], [11, .6], [11, -.8], [0, -1.6]], .38, M(), 1.0, 1.4);
  wings2(b, [[.5, -1.0], [10.2, -.35], [10.2, -.7], [.5, -1.52]], .1, L(), 1.0, 1.6);
  const props = [];
  for (const sx of [-1, 1]) {
    const x = sx * 4.1, nc = [{z: -3.4, w: .5, h: .6, y: 1.05}, {z: -1.5, w: 1.1, h: 1.35, y: 1.05}, {z: 2.6, w: 1.15, h: 1.4, y: 1.1}, {z: 3.5, w: .85, h: .95, y: 1.15}];
    P(b, loft(nc), L(), x); band(b, nc, 1.2, D(), x);
    P(b, loft([{z: -.5, w: .6, h: .3, n: 4}, {z: 2.6, w: .6, h: .35, n: 4}]), D(), x, .38);   // oil cooler scoop
    props.push(prop(b, x, 1.15, 3.6, 6, 2.15, .38, D(), M()));
    for (const sz of [.9, -.2]) P(b, cg('exs', () => cyl(.12, .12, .5, 10)), D(), x + sx * .6, 1.25, sz, Math.PI / 2);
    P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 12.05, 1.45, .35);
    P(b, loft([{z: -2, w: .6, h: .5, y: -.95, n: 3}, {z: -1.2, w: .8, h: .8, y: -.95, n: 3}, {z: 2.2, w: .8, h: .8, y: -.95, n: 3}, {z: 3, w: .5, h: .5, y: -.95, n: 3}]), L(), sx * 1.4);   // gear sponsons
  }
  P(b, fin([[0, -6.5], [3.6, -8.6], [3.6, -9.8], [0, -9.8]], .26), M(), 0, 1.4);
  wings2(b, [[0, -7.6], [4.2, -8.8], [4.2, -9.8], [0, -9.9]], .2, M(), 0, 1.3, 0, .12);
  for (const sx of [-1, 1]) P(b, fin([[-.8, -8.4], [1.6, -8.9], [1.6, -9.8], [-.8, -9.8]], .18), M(), sx * 4.17, 1.3 + 4.2 * Math.sin(.12));
  for (const sx of [-1, 1]) P(b, fin([[0, .5], [2.0, .3], [2.0, -.4], [0, -.7]], .2), D(), sx * .5, 1.35, -2.6, 0, 0, -sx * .22);
  const dome = G(); dome.position.set(0, 3.55, -2.8); b.add(dome);
  P(dome, lathe([[0, -.3], [2.6, -.24], [3.2, 0], [2.6, .24], [0, .3]], 36), L());
  P(dome, lathe([[3.12, -.08], [3.24, 0], [3.12, .08]], 36), M());
  P(dome, cyl(1.2, 1.2, .64, 24), D());
  P(dome, cg('dmb', () => new THREE.BoxGeometry(5.6, .05, .5)), D(), 0, .31, 0);
  P(dome, cyl(.12, .12, .1, 10), glow(0xff4a4a), 0, .34, 0);
  for (const z of [-3, 1.8]) P(b, cyl(.03, .03, .9, 6), D(), 0, -1.7, z);
  g.userData = {muzzle: mz(b, 0, -.2, 10.3), anim: t => { flyBob(b, t, .5); dome.rotation.y = t * 1.2; for (const p of props) p.rotation.z = t * 16; }};
  return g;
}

// tilt-rotor construction plane with a nano-lathe arm
export function builder_plane() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -5.5, w: .5, h: .6, y: .9}, {z: -3.5, w: 1.8, h: 1.8, y: .4}, {z: 0, w: 2.6, h: 2.5}, {z: 3, w: 2.5, h: 2.4}, {z: 4.6, w: 1.8, h: 1.8, y: -.1}, {z: 5.6, w: .6, h: .7, y: -.15}];
  P(b, loft(st), L());
  for (const z of [3.6, 1, -2.2]) band(b, st, z, D());
  belt(b, st, -.35, .2, M(), .06, -4, 5.2);
  canopy(b, 0, .35, 4.0, 1.0, .8, 1.45, GS(), D(), [-.25, .3]);
  wings2(b, [[0, 1.4], [4.2, 1.2], [4.2, -.6], [0, -.8]], .32, M(), .9, 1.35);
  const rots = [];
  for (const sx of [-1, 1]) {
    const nc = vloft([{z: -.6, w: 1.0, h: 1.4}, {z: 0, w: 1.3, h: 1.9}, {z: 1.8, w: 1.25, h: 1.8}, {z: 2.4, w: .9, h: 1.2}]);
    P(b, nc, L(), sx * 5.4, .2, .3);
    P(b, vloft([{z: 1.05, w: 1.36, h: 1.95}, {z: 1.22, w: 1.36, h: 1.95}]), M(), sx * 5.4, .2, .3);
    rots.push(rotor(b, sx * 5.4, 2.85, .3, 3, 2.7, .55, D(), ME(), BY()));
    P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 6.05, 1.0, .3);
    P(b, loft([{z: -1.6, w: .5, h: .6, n: 3}, {z: -1, w: .9, h: 1.0, n: 3}, {z: 1.4, w: .9, h: 1.0, n: 3}, {z: 1.9, w: .5, h: .6, n: 3}]), M(), sx * 1.45, -.7, -.2);   // cargo pods
    P(b, loft([{z: -.05, w: .95, h: 1.05, n: 3}, {z: .05, w: .95, h: 1.05, n: 3}]), D(), sx * 1.45, -.7, .3);
  }
  wings2(b, [[0, -3.8], [2.4, -4.6], [2.4, -5.4], [0, -5.4]], .18, M(), .2, .9);
  for (const sx of [-1, 1]) P(b, fin([[-.3, -4.4], [1.6, -4.9], [1.6, -5.6], [-.3, -5.6]], .16), M(), sx * 2.6, .9);
  const arm = G(); arm.position.set(0, -1.05, 2.8); b.add(arm);
  P(arm, sph(.32, 14, 10), ME());
  limb(arm, V3(0, 0, 0), V3(0, -.6, 1.6), .16, BY());
  limb(arm, V3(0, -.6, 1.6), V3(0, -1.3, 2.7), .13, ME());
  P(arm, sph(.2, 12, 8), D(), 0, -.6, 1.6);
  P(arm, cyl(.22, .12, .4, 12), D(), 0, -1.35, 2.75, 1.0);
  P(arm, sph(.14, 10, 8), GLA(), 0, -1.48, 2.95);
  P(arm, tor(.24, .04, 16), GLA(), 0, -1.45, 2.92, 1.0);
  const tip = mz(arm, 0, -1.5, 3.0);
  g.userData = {muzzle: tip, nano: tip, anim: t => { flyBob(b, t, .6); rots[0].rotation.y = t * 14; rots[1].rotation.y = -t * 14; arm.rotation.x = Math.sin(t * 1.3) * .15; }};
  return g;
}

// ---------- helicopters ----------
function skids(par, x, y, z0, z1, mat, strut) {
  for (const sx of [-1, 1]) {
    P(par, cyl(.08, .08, z1 - z0, 10), mat, sx * x, y, (z0 + z1) / 2, Math.PI / 2);
    P(par, sph(.08, 8, 6), mat, sx * x, y + .06, z1 + .02).scale.set(1, 1.6, 1);
    for (const z of [z0 + .5, z1 - .9]) limb(par, V3(sx * x, y, z), V3(sx * x * .55, y + .9, z), .06, strut);
  }
}
function rocketPod(par, x, y, z, len, r, body, face) {
  P(par, lathe([[0, -len / 2], [r * .7, -len / 2], [r, -len / 2 + .2], [r, len / 2 - .05], [r * .9, len / 2], [0, len / 2]], 18).rotateX(Math.PI / 2), body, x, y, z);
  P(par, cyl(r * .8, r * .8, .04, 18), face, x, y, z + len / 2, Math.PI / 2);
  P(par, mg('rpH' + r, () => range(7).map(i => { const a = i * Math.PI / 3, k = i < 6 ? r * .52 : 0; return [cyl(.06, .06, .05, 8), Math.cos(a) * k, Math.sin(a) * k, 0, Math.PI / 2]; })), toon(0x111317), x, y, z + len / 2 + .01);
  return mz(par, x, y, z + len / 2 + .1);
}

// light scout helicopter: bubble canopy, fenestron tail, rocket pods
export function light_gunship() {
  const g = G(), o = G(), b = G(); o.position.y = -2.2; g.add(o); o.add(b);
  const st = [{z: -1.8, w: 1.0, h: 1.2, y: 1.7}, {z: -.6, w: 1.75, h: 1.95, y: 1.6}, {z: 1.2, w: 1.85, h: 2.0, y: 1.55}, {z: 2.4, w: 1.4, h: 1.6, y: 1.4}, {z: 3.1, w: .6, h: .8, y: 1.25}];
  P(b, loft(st), M());
  band(b, st, -.3, D()); belt(b, st, 1.05, .14, L(), .05, -1.6, 2.9);
  canopy(b, 0, 1.75, 1.85, .84, .82, 1.25, GS(), D(), [-.1]);
  P(b, loft([{z: -1.6, w: .7, h: .5, y: 2.6}, {z: -.8, w: 1.1, h: .8, y: 2.7}, {z: .6, w: 1.0, h: .75, y: 2.7}, {z: 1.0, w: .5, h: .3, y: 2.65}]), L());
  const boom = [{z: -5.6, w: .3, h: .4, y: 2.35}, {z: -5.2, w: .34, h: .44, y: 2.3}, {z: -1.2, w: .75, h: .85, y: 2.0}];
  P(b, loft(boom), M()); band(b, boom, -3.2, D());
  P(b, fin([[-.5, -5.0], [1.3, -5.5], [1.5, -6.6], [-.6, -6.7], [-.75, -5.8]], .34), M(), 0, 2.3);
  P(b, tor(.48, .1, 20), D(), 0, 2.45, -5.95, 0, Math.PI / 2);
  const tf = sideFan(b, 0, 2.45, -5.95, 7, .45, .14, ME(), D());
  wings2(b, [[0, -4.2], [1.0, -4.5], [1.0, -4.9], [0, -4.9]], .12, M(), .2, 2.25);
  skids(b, .95, .12, -1.4, 2.4, ME(), D());
  wings2(b, [[0, .35], [1.25, .25], [1.25, -.3], [0, -.4]], .14, D(), .85, 1.15);
  const mzs = [];
  for (const sx of [-1, 1]) { pylon(b, sx * 1.9, 1.08, 0, .7, .2, D()); mzs.push(rocketPod(b, sx * 1.9, .7, 0, 1.6, .28, L(), D())); }
  P(b, sph(.24, 12, 8), D(), 0, .58, 2.1); P(b, barrel(.06, .8), ME(), 0, .55, 2.15);
  const rot = rotor(b, 0, 3.15, -.2, 4, 4.3, .36, D(), ME(), BY());
  g.userData = {muzzle: mz(b, 0, .55, 3.0), muzzles: mzs, anim: t => { rot.rotation.y = t * 16; tf.rotation.z = t * 30; b.position.y = Math.sin(t * 1.4) * .2; b.rotation.x = .04 + Math.sin(t * .9) * .03; }};
  return g;
}

// tandem-seat attack helicopter: chin cannon, rocket pods, missile racks
export function medium_gunship() {
  const g = G(), o = G(), b = G(); o.position.y = -2.2; g.add(o); o.add(b);
  const st = [{z: -2.6, w: 1.2, h: 1.6, y: 1.75}, {z: -1, w: 1.7, h: 2.1, y: 1.7}, {z: 2, w: 1.6, h: 2.0, y: 1.6}, {z: 3.6, w: 1.2, h: 1.5, y: 1.35}, {z: 4.8, w: .6, h: .8, y: 1.1}, {z: 5.4, w: .2, h: .25, y: 1.0}];
  P(b, loft(st), M());
  for (const z of [3, .2, -1.8]) band(b, st, z, D());
  belt(b, st, 1.0, .14, L(), .05, -2.4, 5);
  canopy(b, 0, 2.0, 3.55, .56, .52, .95, GS(), D(), [-.2, .35]);
  canopy(b, 0, 2.5, 2.0, .6, .56, 1.0, GS(), D(), [-.1, .4]);
  const boom = [{z: -8.5, w: .3, h: .4, y: 2.5}, {z: -8, w: .4, h: .55, y: 2.45}, {z: -2.2, w: 1.0, h: 1.2, y: 1.9}];
  P(b, loft(boom), M()); band(b, boom, -5, D());
  fins2(b, [[-.2, -6.4], [2.2, -7.9], [2.2, -8.8], [-.2, -8.4]], .2, M(), .1, 2.4, 0, .75);
  const rots = [-1, 1].map(sx => {   // rotor outriggers
    wings2(b, [[0, .75], [3.6, .45], [3.6, -.55], [0, -.95]], .34, M(), .5, 2.95, 0, .14);
    P(b, loft([{z: -1.5, w: .4, h: .4}, {z: -.7, w: 1.0, h: .95}, {z: .8, w: 1.0, h: .95}, {z: 1.6, w: .4, h: .4}]), L(), sx * 4.3, 3.45);
    return rotor(b, sx * 4.3, 4.25, 0, 3, 3.7, .42, D(), ME(), BY());
  });
  const noz = [];
  for (const sx of [-1, 1]) {
    const en = [{z: -1.8, w: .5, h: .5, y: 2.75}, {z: -1.2, w: .8, h: .8, y: 2.75}, {z: .8, w: .82, h: .82, y: 2.75}, {z: 1.2, w: .6, h: .6, y: 2.75}];
    P(b, loft(en), L(), sx * .9); P(b, cyl(.32, .32, .04, 14), D(), sx * .9, 2.75, 1.22, Math.PI / 2);
    noz.push(nozzle(b, sx * .98, 2.75, -1.75, .3, .45, D(), 0xffb070));
  }
  P(b, loft([{z: -1.6, w: .9, h: .6, y: 3.15}, {z: .8, w: .9, h: .6, y: 3.15}]), L());
  wings2(b, [[0, .7], [2.4, .5], [2.4, -.5], [0, -.7]], .18, M(), .8, 1.5, 0, -.08);
  const mzs = [];
  for (const sx of [-1, 1]) {
    pylon(b, sx * 1.9, 1.38, 0, .9, .25, D()); mzs.push(rocketPod(b, sx * 1.9, .95, .1, 1.9, .32, L(), D()));
    pylon(b, sx * 3.0, 1.32, 0, .9, .22, D());
    P(b, loft([{z: -.8, w: .7, h: .1, n: 4}, {z: .8, w: .7, h: .1, n: 4}]), D(), sx * 3.0, 1.05);
    for (const dx of [-.2, .2]) for (const dy of [0, -.38]) mzs.push(missile(b, sx * 3.0 + dx, .8 + dy, .2, 1.5, .085, L(), D(), D()).userData.tip);
    P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 3.25, 1.3, .5);
    limb(b, V3(sx * .75, .9, 1.2), V3(sx * 1.05, .3, 1.3), .07, D());
    P(b, cyl(.3, .3, .2, 14), D(), sx * 1.12, .3, 1.3, 0, 0, Math.PI / 2);
  }
  const chin = G(); chin.position.set(0, .72, 4.0); b.add(chin);
  P(chin, sph(.36, 14, 10), D());
  P(chin, barrel(.07, 1.6), ME(), 0, -.05, .2); P(chin, barrel(.11, .5), D(), 0, -.05, .25);
  P(b, sph(.3, 14, 10), D(), 0, 1.1, 5.05); P(b, sph(.17, 10, 8), GLA(), 0, 1.12, 5.25);
  
  g.userData = {muzzle: mz(chin, 0, -.05, 1.85), muzzles: mzs, turret: chin, anim: t => {
    rots[0].rotation.y = t * 15; rots[1].rotation.y = -t * 15; chin.rotation.y = Math.sin(t * .9) * .35; pulse(noz, t, 10);
    b.position.y = Math.sin(t * 1.3) * .22; b.rotation.x = .05 + Math.sin(t * .8) * .03; b.rotation.z = Math.sin(t * .7) * .04;
  }};
  return g;
}

// tandem-rotor heavy gunship: side gatlings, chin cannon, rocket pods on sponsons
export function heavy_gunship() {
  const g = G(), o = G(), b = G(); o.position.y = -2.2; g.add(o); o.add(b);
  const st = [{z: -8.2, w: 1.4, h: 1.4, y: 2.75, n: 3}, {z: -6.6, w: 2.8, h: 2.9, y: 2.2, n: 3.2}, {z: 4, w: 3.0, h: 3.0, y: 2.0, n: 3.2}, {z: 6.2, w: 2.6, h: 2.6, y: 1.9, n: 3}, {z: 7.5, w: 1.6, h: 1.6, y: 1.7}, {z: 8.1, w: .4, h: .5, y: 1.6}];
  P(b, loft(st), M());
  for (const z of [5.4, 2.4, -.8, -4]) band(b, st, z, D());
  belt(b, st, 1.4, .16, L(), .05, -7, 7.6); belt(b, st, 3.1, .12, D(), .05, -6.5, 6);
  canopy(b, 0, 2.6, 6.5, 1.12, .75, 1.2, GS(), D(), [-.2, .3]);
  P(b, sph(1, 20, 12), GS(), 0, 1.15, 7.3).scale.set(.6, .35, .55);
  P(b, vloft([{z: 3.2, w: 1.6, h: 2.4}, {z: 4.4, w: 1.2, h: 2.0}, {z: 4.9, w: .8, h: 1.6}]), L(), 0, 0, 5.2);   // front pylon
  const rp = vloft([{z: 2.6, w: 2.4, h: 3.0}, {z: 4.6, w: 2.0, h: 2.6}, {z: 5.6, w: 1.4, h: 2.0}, {z: 5.9, w: .9, h: 1.4}]);
  P(b, rp, L(), 0, 0, -6.6);
  P(b, fin([[2.4, -4.6], [5.0, -5.6], [5.0, -7.0], [2.4, -7.6]], .3), M(), 0, 0);
  const noz = [];
  for (const sx of [-1, 1]) {
    const en = [{z: -7.6, w: .7, h: .7, y: 4.35}, {z: -7, w: 1.0, h: 1.0, y: 4.35}, {z: -4.6, w: 1.0, h: 1.0, y: 4.35}, {z: -4.1, w: .8, h: .8, y: 4.35}];
    P(b, loft(en), M(), sx * 1.45); P(b, cyl(.38, .38, .05, 14), D(), sx * 1.45, 4.35, -4.08, Math.PI / 2);
    noz.push(nozzle(b, sx * 1.45, 4.35, -7.55, .36, .5, D(), 0xffb070));
    const sp = [{z: -3.4, w: .7, h: .9, y: .85}, {z: -2.6, w: 1.1, h: 1.3, y: .85}, {z: 2.8, w: 1.1, h: 1.3, y: .85}, {z: 3.5, w: .7, h: .9, y: .85}];
    P(b, loft(sp), L(), sx * 1.6);
    for (const z of [-2.2, 2.4]) { P(b, cyl(.4, .4, .3, 16), D(), sx * 1.75, .4, z, 0, 0, Math.PI / 2); P(b, cyl(.2, .2, .32, 12), ME(), sx * 1.75, .4, z, 0, 0, Math.PI / 2); }
  }
  wings2(b, [[0, .8], [2.2, .6], [2.2, -.7], [0, -.9]], .22, D(), 1.9, 1.5, -.3, -.05);
  const mzs = [];
  for (const sx of [-1, 1]) {
    for (const [lx, h] of [[.9, .3], [1.85, .26]]) { pylon(b, sx * (1.9 + lx), 1.4, -.3, .9, h, D()); mzs.push(rocketPod(b, sx * (1.9 + lx), 1.0 - h * .3, -.2, 2.0, .34, L(), D())); }
    const gg = G(); gg.position.set(sx * 1.55, 2.4, 3.4); gg.rotation.y = sx * .9; b.add(gg);
    P(gg, sph(.3, 12, 8), D());
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; P(gg, barrel(.05, 1.4), ME(), Math.cos(a) * .1, Math.sin(a) * .1, 0); }
    P(gg, cyl(.16, .16, .2, 12), D(), 0, 0, 1.1, Math.PI / 2);
    mzs.push(mz(gg, 0, 0, 1.5));
    P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 4.15, 1.5, -.6);
  }
  const chin = G(); chin.position.set(0, .65, 6.6); b.add(chin);
  P(chin, sph(.48, 14, 10), D());
  for (const sx of [-1, 1]) P(chin, barrel(.09, 1.8), ME(), sx * .18, -.08, .2);
  P(b, wing([[-1, 0], [1, 0], [.9, -1.9], [-.9, -1.9]], .1), D(), 0, .9, -6.7, .45);   // rear ramp
  P(b, cg('hgw', () => new THREE.BoxGeometry(.3, 1, .3)), D(), 0, .5, 5.6);
  P(b, cyl(.3, .3, .24, 14), D(), 0, 0, 5.6, 0, 0, Math.PI / 2);
  const r1 = rotor(b, 0, 4.35, 5.4, 3, 6.6, .6, D(), ME(), BY()), r2 = rotor(b, 0, 5.75, -6.5, 3, 6.6, .6, D(), ME(), BY());
  g.userData = {muzzle: mz(chin, .18, -.08, 2.05), muzzles: mzs, turret: chin, anim: t => {
    r1.rotation.y = t * 11; r2.rotation.y = -t * 11; chin.rotation.y = Math.sin(t * .8) * .3; pulse(noz, t, 10);
    b.position.y = Math.sin(t * 1.1) * .22; b.rotation.z = Math.sin(t * .6) * .03; b.rotation.x = Math.sin(t * .5) * .02;
  }};
  return g;
}
