// Cavexlion building kit: shapes shared by vx_def.js and vx_eco.js. Built on the helpers in factories_a.js.
import * as THREE from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {P, G, toon, glow, glass, loft, cyl, sph} from './lib.js';
import {VC} from './models_v.js';
import {plate, ext, band, cached, merge, box, beam, tor, pulse, limb} from './factories_a.js';

export const doorPts = (dw, dh, e = 0, u = 0) => { const a = dw / 2 + e, b = dw * .3 + e * .64; return [[a, 0], [a, dh * .7 + u * .4], [b, dh + u], [-b, dh + u], [-a, dh * .7 + u * .4], [-a, 0]]; };
export const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
export const GL = () => glow(VC.glow), PAD = () => toon(0x5a5a64), PADL = () => toon(0x75757f), VGL = () => glass(0xffc27a), PRIM = () => toon(0x8b8b95), DR = () => toon(0x8f2c32);
export const INNER = () => glow(0x7a3212), INNERF = () => glow(0x44200f), LIN = () => toon(0x4a4a54), BEAM = () => toon(0xff9a4a, {transparent: true, opacity: .22, depthWrite: false});
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const mir = f => { f(-1); f(1); };

// vertical loft: stations {h, w (x), d (z), z = forward offset, n}
export const rise = (st, seg = 14) => toCreasedNormals(loft(st.map(s => ({z: s.h, w: s.w, h: s.d, y: -(s.z || 0), n: s.n ?? 3.4})), seg).rotateX(-Math.PI / 2), .7);
// curved talon: leans by `lean` toward +z at the tip, bulging backward on the way
export const talonG = (h, w, lean = 2, o = {}) => cached(`tal${h},${w},${lean},${o.d ?? 1.25},${o.back ?? .35},${o.tip ?? .16}`, () => {
  const k = [0, .22, .45, .68, .87, 1], it = k.map(u => ({h: h * u, w: w * (1 - (1 - (o.tip ?? .16)) * u ** 1.5), d: w * (o.d ?? 1.25) * (1 - .84 * u ** 1.4), z: lean * u ** 2.6 - (o.back ?? .35) * lean * Math.sin(u * Math.PI)}));
  return rise(it, 12);
});
// side profile [z, y] extruded across x; front profile is ext(); plan profile [x, z] extruded up from y = 0 to h
export const side = (pts, t, b = .06) => ext(pts, t, b).rotateY(-Math.PI / 2);
export const plan = (pts, h, b = .08) => ext(pts.map(([x, z]) => [x, -z]), h, b).rotateX(-Math.PI / 2).translate(0, h / 2, 0);
export const mx = pts => pts.concat(pts.slice().reverse().filter(p => p[0] !== 0).map(([x, y]) => [-x, y])); // mirror a half outline (right half given)
// faceted solid of revolution; flat face toward +z when seg is even
export const facet = (pts, seg = 6, turn = true) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); if (turn) g.rotateY(Math.PI / seg); return toCreasedNormals(g, .35); };
export const ringG = (r, t, seg = 6, turn = true) => cached(`rg${r},${t},${seg},${turn}`, () => { const g = new THREE.TorusGeometry(r, t, 5, seg).rotateX(Math.PI / 2).rotateY(Math.PI / 2); if (turn) g.rotateY(Math.PI / seg); return g; });
// n copies of a geometry around the y axis (from a0 to a1), each facing outward (+z out)
export const around = (geo, n, r, y = 0, a0 = 0, a1 = a0 + Math.PI * 2, rx = 0) => merge(Array.from({length: n}, (_, i) => { const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6, a = a0 + (a1 - a0) * i / (full ? n : Math.max(1, n - 1)); return [rx ? geo.clone().rotateX(rx) : geo, Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0]; }));

// ---- ground works, one kind per tier ----
export function baseT1(g, F) { // folding field mat: spine, wings and four corner jacks
  const a = F / 2;
  P(g, plate(F * .64, F, .4, 0, 1.4), PAD()); P(g, plate(F, F * .5, .32, 0, 1.4), GR(), 0, 0, -F * .06);
  P(g, plate(F * .56, F * .92, .05, 0, 1.1), PADL(), 0, .4, 0, 0, 0, 0, false);
  P(g, cached(`b1h${F}`, () => merge([-1, 1].flatMap(s => [-.24, .02, .28].map(k => [box(.5, .16, .9), s * F * .32, .4, F * k])))), AU());
  P(g, cached(`b1a${F}`, () => merge([-1, 1].flatMap(s => [-1, 1].map(q => [beam([s * a * .52, .26, q * a * .5], [s * (a - 1), .26, q * (a - 1)], .42)])))), ME());
  const f = cached('b1f', () => facet([[0, 0], [1, 0], [.85, .3], [.4, .42], [.3, .75], [0, .75]], 6));
  P(g, cached(`b1p${F}`, () => merge([-1, 1].flatMap(s => [-1, 1].map(q => [f, s * (a - 1), 0, q * (a - 1)])))), AU());
}
export function baseT2(g, F, c = .1) {
  P(g, plate(F + .3, F + .3, .26, 0, F * c + .12), AU()); P(g, plate(F, F, .5, 0, F * c), PAD());
  P(g, plate(F * .84, F * .84, .05, 0, F * c * .8), PADL(), 0, .5, 0, 0, 0, 0, false);
}
export function baseT3(g, F, p) { // octagon with a glowing trench
  const c = F * .24;
  P(g, plate(F + .3, F + .3, .3, 0, c + .12), GR()); P(g, plate(F - .6, F - .6, .5, 0, c - .2), PAD());
  P(g, cached(`b3t${F}`, () => plan(band8(F - 1.6, c - .5, .5), .06, 0)), p, 0, .49, 0, 0, 0, 0, false);
  P(g, plate(F * .8, F * .8, .06, 0, c * .8), PADL(), 0, .49, 0, 0, 0, 0, false);
}
function band8(w, c, t) { // open octagon ring as one outline (slit at the back)
  const o = (w, c) => { const a = w / 2; return [[.001, -a], [a - c, -a], [a, -a + c], [a, a - c], [a - c, a], [-a + c, a], [-a, a - c], [-a, -a + c], [-a + c, -a], [-.001, -a]]; };
  return o(w, c).concat(o(w - 2 * t, c - t * .59).reverse());
}
export function baseT4(g, F, p, corners = true) { // two steps, heavy corner buttresses
  P(g, plate(F, F, .28, 0, F * .1), AU()); P(g, plate(F - .7, F - .7, .5, 0, F * .1 - .3), GR());
  P(g, plate(F * .9, F * .9, .06, 0, F * .1), PAD(), 0, .49, 0, 0, 0, 0, false);
  if (!corners) return;
  const b = cached('b4b', () => side([[-2.2, 0], [2.4, 0], [1.2, 1.1], [-1.4, 2.4], [-2.2, 2.4]], 2.2, .1)), a = F / 2 - 3.9;
  P(g, cached(`b4c${F}`, () => merge([-1, 1].flatMap(s => [-1, 1].map(q => [b, s * a, .3, q * a, 0, Math.atan2(s, q)])))), M());
  P(g, cached(`b4g${F}`, () => merge([-1, 1].flatMap(s => [-1, 1].map(q => [box(1.3, .24, 1.5).rotateX(.42).translate(0, 1.9, -.1), s * a, .3, q * a, 0, Math.atan2(s, q)])))), p);
}
// ---- openings: lit production bay behind a gold frame; front plane at zf, floor at y ----
export function bay(par, dw, dh, depth, x, y, zf, gm, o = {}) {
  const g = G(); g.position.set(x, y, zf); par.add(g); const key = `bay${dw},${dh},${depth}`, geo = (n, f) => cached(key + n, f), dp = (e, u) => doorPts(dw, dh, e, u), fe = o.frame ?? .6;
  if (fe) P(g, geo('f' + fe, () => ext(band(dp(fe, fe * .75), dp()), .6, .06)), o.fm ?? AU(), 0, 0, .1);
  P(g, geo('e', () => ext(band(dp(.02, .01), dp(-.16, -.14)), .12, 0)), gm, 0, 0, .36);
  P(g, geo('l', () => ext(band(dp(.05, .03), dp(-.3, -.27)), depth, 0)), LIN(), 0, 0, -depth / 2 - .06, 0, 0, 0, false);
  P(g, geo('b', () => ext(dp(-.06, -.05), .1, 0)), INNER(), 0, 0, -depth);
  if (o.floor !== false) P(g, geo('fl', () => box(dw - .3, .05, depth)), INNERF(), 0, .06, -depth / 2);
  P(g, geo('m', () => { const t = Math.max(.16, dw * .03), it = []; for (const s of [-1, 1]) { it.push([beam([s * dw * .36, 0, .2], [s * dw * .2, dh * .8, .2], t)]); it.push([beam([s * dw * .3, dh * .3, .2], [s * dw * .06, dh * .55, .45], t)]); } it.push([box(dw * .42, t, t), 0, dh * .8, .2]); return merge(it); }), D(), 0, 0, -depth);
  P(g, geo('li', () => { const it = [], n = Math.max(2, Math.round(depth / 1.8)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) it.push([box(.12, .16, depth / n * .55), s * (dw / 2 - .33), dh * .42, -depth * (i + .55) / n]); return merge(it); }), gm);
  return g;
}
// block with a door cut through it; outer = right foot over the top to left foot (starting and ending at y 0)
export const gateG = (key, outer, dw, dh, len, b = .1) => cached(`gate${key}`, () => ext(band(outer, doorPts(dw, dh)), len, b));

// ---- landing / build pads ----
export function hexPad(par, x, y, z, r, pm, seg = 6) { // flat hexagonal pad, rings and tick marks
  const g = G(); g.position.set(x, y, z); par.add(g); const k = `hp${r},${seg}`;
  P(g, cached(k, () => facet([[0, 0], [r, 0], [r - .3, .3], [0, .3]], seg)), GR());
  P(g, cached(k + 'b', () => facet([[0, .28], [r * .84, .28], [r * .84, .36], [0, .36]], seg)), D(), 0, 0, 0, 0, 0, 0, false);
  P(g, cached(k + 'g', () => merge([[ringG(r * .76, .08, seg), 0, .38, 0], [new THREE.TorusGeometry(r * .4, .08, 5, 30), 0, .38, 0, Math.PI / 2], ...Array.from({length: seg}, (_, i) => { const a = (i + .5) * 2 * Math.PI / seg; return [box(.14, .05, r * .2), Math.sin(a) * r * .57, .37, Math.cos(a) * r * .57, 0, a]; })])), pm, 0, 0, 0, 0, 0, 0, false);
  P(g, cached(k + 't', () => around(plate(r * .16, .5, .18, 0, .12), seg, r * .84, .28, Math.PI / seg)), AU());
  return g;
}
export function talon(par, x, y, z, h, w, lean, ry, mat, o = {}) {
  const g = G(); g.position.set(x, y, z); g.rotation.y = ry; par.add(g);
  P(g, talonG(h, w, lean, o), mat);
  if (o.foot !== false) P(g, plate(w * 1.35, w * 1.25 * (o.d ?? 1.25), Math.min(.5, h * .06), 0, w * .3), AU());
  if (o.glow) P(g, cached(`tg${h},${w},${lean}`, () => { const it = [], n = 5; const at = u => [0, h * u, lean * u ** 2.6 - (o.back ?? .35) * lean * Math.sin(u * Math.PI) + w * (o.d ?? 1.25) * (1 - .84 * u ** 1.4) / 2 + .02]; for (let i = 0; i < n; i++) it.push([beam(at(.14 + i * .13), at(.14 + (i + .72) * .13), .16)]); return merge(it); }), o.glow);
  if (o.tip2) P(g, sph(.2, 8, 6), o.tip2, 0, h, lean);
  return g;
}
export const octa = (r, h) => cached(`oc${r},${h}`, () => facet([[0, -h * .62], [r, 0], [0, h * .38]], 6));
export function tank(par, x, y, z, r, h, pm) { // glowing culture / plasma tank
  P(par, cached(`tk${r},${h}`, () => merge([[facet([[0, 0], [r * 1.15, 0], [r * 1.05, h * .16], [0, h * .16]], 8)], [facet([[0, h * .84], [r * 1.05, h * .84], [r * .7, h], [0, h]], 8)], ...[0, 1, 2, 3].map(i => [box(.14, h * .74, .14), Math.sin(i * Math.PI / 2 + .8) * r, h * .5, Math.cos(i * Math.PI / 2 + .8) * r])])), GR(), x, y, z);
  P(par, cached(`tki${r},${h}`, () => cyl(r * .82, r * .82, h * .72, 10)), pm, x, y + h * .5, z);
  P(par, cached(`tkr${r},${h}`, () => merge([[ringG(r * 1.05, .07, 8), 0, h * .17, 0], [ringG(r * 1.05, .07, 8), 0, h * .84, 0]])), AU(), x, y, z);
}
export function cabin(par, x, y, z, w, h, d, ry = 0) { // faceted control cabin: graphite foot, amber window band, crimson cap
  const g = G(); g.position.set(x, y, z); g.rotation.y = ry; par.add(g);
  P(g, plate(w, d, h * .42, 0, w * .2), GR()); P(g, plate(w * .94, d * .94, h * .34, 0, w * .19), VGL(), 0, h * .4, 0); P(g, plate(w * 1.12, d * 1.12, h * .26, 0, w * .22), M(), 0, h * .73, 0);
  P(g, plate(w * .5, d * .5, h * .1, 0, w * .1), AU(), 0, h * .97, 0); return g;
}
export function carcass(par, x, y, z, w, l, h) { // vehicle hull being assembled in a lane
  const g = G(); g.position.set(x, y, z); par.add(g);
  P(g, cached(`cc${w},${l}`, () => loft([{z: -l / 2, w: w * .8, h: h * .7, n: 4}, {z: -l * .36, w: w * .95, h, n: 4}, {z: l * .12, w: w * .95, h, n: 4}], 16)), PRIM(), 0, h / 2);
  P(g, cached(`cr${w},${l}`, () => { const it = [], sec = (z, k) => { const a = w * .46 * k, t = h * (.4 + .6 * k), q = [[-a, .1, z], [-a, t * .6, z], [-a * .6, t, z], [a * .6, t, z], [a, t * .6, z], [a, .1, z]]; q.forEach((v, i) => it.push([beam(v, q[(i + 1) % 6], .13)])); return q; }; const A = sec(l * .22, .98), B = sec(l * .34, .9), C = sec(l * .46, .62); for (let i = 0; i < 6; i++) { it.push([beam(A[i], B[i], .12)], [beam(B[i], C[i], .12)]); } for (const i of [0, 1, 4, 5]) it.push([beam([A[i][0], A[i][1], l * .1], A[i], .12)]); return merge(it); }), AU());
  P(g, cached(`ct${w}`, () => facet([[0, 0], [w * .27, 0], [w * .25, .3], [0, .3]], 8)), ME(), 0, h, -l * .1);
  return g;
}
// closes the rear of a gate block: recessed panel, gold frame, chevron louvres, glowing slot. z = rear face
export function backDoor(par, dw, dh, x, y, z, gm) {
  const g = G(); g.position.set(x, y, z); par.add(g); const key = `bd${dw},${dh}`, dp = (e, u) => doorPts(dw, dh, e, u);
  P(g, cached(key + 'p', () => ext(dp(.05, .03), .3, 0)), LIN(), 0, 0, .35);
  P(g, cached(key + 'f', () => ext(band(dp(.4, .3), dp(-.08, -.06)), .3, .05)), AU(), 0, 0, .02);
  P(g, cached(key + 'l', () => { const it = []; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) it.push([box(dw * .3, dh * .05, .14), s * dw * .14, dh * (.16 + i * .13), 0, 0, 0, s * -.3]); return merge(it); }), D(), 0, 0, .16);
  P(g, cached(key + 's', () => box(dw * .5, dh * .07, .14)), gm, 0, dh * .8, .16);
}
