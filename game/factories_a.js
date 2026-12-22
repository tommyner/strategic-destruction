// Aegis Union factories: heavy concrete and steel, rounded hangar roofs, blue/white.
// Also exports the shape helpers that factories_v.js reuses.
import * as THREE from 'three';
import {mergeGeometries, toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {P, G, toon, glow, glass, loft, lathe, cyl, sph} from './lib.js';
import {AC} from './models_a.js';

export const FOOT = [16, 24, 32, 40];
const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal);
const CON = () => toon(0xb3b7bd), COD = () => toon(0x8a9098), ASP = () => toon(0x4a5059);
const INNER = () => glow(0x1c5a78), INNERF = () => glow(0x133a50), LIN = () => toon(0x46505f);
const GLW = () => glow(AC.glow), AMB = () => glow(0xffc35a), RED = () => glow(0xff4a3a);

// ---------- shared helpers ----------
export function rrShape(w, d, r = 0, ch = 0) {
  const s = new THREE.Shape(), x = w / 2, z = d / 2;
  if (ch > 0) {
    s.moveTo(-x + ch, -z); s.lineTo(x - ch, -z); s.lineTo(x, -z + ch); s.lineTo(x, z - ch);
    s.lineTo(x - ch, z); s.lineTo(-x + ch, z); s.lineTo(-x, z - ch); s.lineTo(-x, -z + ch);
  } else if (r > 0) {
    r = Math.min(r, x * .99, z * .99);
    s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r); s.lineTo(x, z - r);
    s.quadraticCurveTo(x, z, x - r, z); s.lineTo(-x + r, z); s.quadraticCurveTo(-x, z, -x, z - r);
    s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z);
  } else { s.moveTo(-x, -z); s.lineTo(x, -z); s.lineTo(x, z); s.lineTo(-x, z); }
  s.closePath(); return s;
}
const geoCache = new Map();
export const cached = (k, f) => { if (!geoCache.has(k)) geoCache.set(k, f()); return geoCache.get(k); };
// leaner versions of the lib primitives: these buildings use many small rods and rings
export const cap = (r, l, seg = 8) => cached(`cap${r.toFixed(3)},${l.toFixed(3)},${seg}`, () => new THREE.CapsuleGeometry(r, l, 3, seg));
export const tor = (r, t, seg = 24) => cached(`tor${r.toFixed(3)},${t},${seg}`, () => new THREE.TorusGeometry(r, t, 6, seg));
// merge [geo, x, y, z, rx, ry, rz] items into one geometry (one part, one draw)
const mE = new THREE.Euler(), mQ = new THREE.Quaternion(), mM = new THREE.Matrix4(), m1 = new THREE.Vector3(1, 1, 1);
export function merge(items) {
  return mergeGeometries(items.map(([geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(mM.compose(new THREE.Vector3(x, y, z), mQ.setFromEuler(mE.set(rx, ry, rz)), m1)); return g;
  }), false);
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// square beam between two [x,y,z] points
export function beam(a, b, t) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = box(t, t, d.length());
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g;
}
// open lattice: square mast along +y
export function latticeMast(w, h, t = .13) {
  return cached(`lm${w},${h.toFixed(2)},${t}`, () => {
    const o = w / 2, c = [[-o, -o], [o, -o], [o, o], [-o, o]], n = Math.max(2, Math.round(h / (w * 1.5))), it = [];
    for (const [x, z] of c) it.push([beam([x, 0, z], [x, h, z], t)]);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
      const p = c[k], q = c[(k + 1) % 4], y0 = h * i / n, y1 = h * (i + 1) / n;
      it.push([beam(i % 2 ? [p[0], y0, p[1]] : [q[0], y0, q[1]], i % 2 ? [q[0], y1, q[1]] : [p[0], y1, p[1]], t * .65)]);
    }
    return merge(it);
  });
}
// open lattice: triangular jib along z from z0 to z1 (flat side down)
export function latticeJib(z0, z1, w, h, t = .12) {
  return cached(`lj${z0.toFixed(2)},${z1.toFixed(2)},${w},${h},${t}`, () => {
    const it = [], n = Math.max(3, Math.round((z1 - z0) / (h * 1.5))), o = w / 2;
    for (const x of [-o, o]) it.push([beam([x, 0, z0], [x, 0, z1], t)]);
    it.push([beam([0, h, z0 + .2], [0, h, z1 - h], t)]); it.push([beam([0, h, z1 - h], [0, 0, z1], t)]); it.push([beam([-o, 0, z1], [o, 0, z1], t)]);
    for (let i = 0; i < n; i++) { const a = z0 + (z1 - z0 - h) * i / n, b = z0 + (z1 - z0 - h) * (i + 1) / n, m = (a + b) / 2;
      for (const x of [-o, o]) { it.push([beam([x, 0, a], [0, h, m], t * .6)]); it.push([beam([0, h, m], [x, 0, b], t * .6)]); } }
    return merge(it);
  });
}
// a ship being built: skinned stern half, bare ribs, keel and stringers toward the bow (+z). yd = deck height
export function hullFrame(par, x, y, z, hl, hw, hd, skin, ribM, o = {}) {
  const g = G(); g.position.set(x, y, z); par.add(g);
  const n = o.n ?? 7, cut = hl * (o.cut ?? .04), sg = o.seg ?? 9, tk = o.t ?? .16;
  P(g, loft([{z: -hl / 2, w: hw * .72, h: hd * .8, y: -hd * .4, n, tb: .3}, {z: -hl / 2 + hl * .06, w: hw * .84, h: hd * .9, y: -hd * .45, n, tb: .3}, {z: -hl * .2, w: hw, h: hd, y: -hd / 2, n, tb: .3}, {z: cut, w: hw, h: hd, y: -hd / 2, n, tb: .3}], 24), skin);
  P(g, plate(hw * .82, hl * .36, .1, .2, o.ch ?? 0, .03), o.deck ?? toon(0x6f7780), 0, -.02, -hl * .22);
  const it = [], w = u => hw * Math.max(0, 1 - u ** 2.3), nr = Math.max(4, Math.round((hl / 2 - cut) / 1.5)), pts = [];
  for (let i = 0; i <= nr; i++) {
    const u = i / nr, zz = cut + (hl / 2 - cut) * u, ww = Math.max(.12, w(u) * .97), dd = hd * (1 - .25 * u * u), up = .5 * u * u, row = [];
    for (let k = 0; k <= sg; k++) { const a = k / sg * Math.PI, c = Math.cos(a); row.push([Math.sign(c) * Math.abs(c) ** .8 * ww / 2, up - Math.sin(a) ** .62 * dd, zz]); }
    pts.push(row);
    if (i < nr) for (let k = 0; k < sg; k++) it.push([beam(row[k], row[k + 1], tk)]);
  }
  const mid = Math.floor(sg / 2);
  for (let i = 0; i < nr; i++) for (const k of [0, 2, mid, sg - 2, sg]) it.push([beam(pts[i][k], pts[i + 1][k], k === mid ? tk * 1.7 : tk)]);
  P(g, merge(it), ribM);
  return g;
}
// n glow materials that light up one after another; ph.run(t, speed) animates them
export function phases(color, n) { const a = Array.from({length: n}, () => pulse(color)); a.run = (t, sp) => a.forEach((m, i) => setPulse(m, ((i - t * sp) % n + n) % n < 1.2 ? 1 : .2)); return a; }
// rounded (r) or chamfered (ch) slab, w (x) by d (z), from y=0 up to y=h
export function plate(w, d, h, r = .5, ch = 0, b = .1) {
  return cached(`p${w},${d},${h},${r},${ch},${b}`, () => {
    b = Math.min(b, h * .3, w * .2, d * .2);
    const g = new THREE.ExtrudeGeometry(rrShape(w - 2 * b, d - 2 * b, Math.max(0, r - b), Math.max(0, ch - b * .6)),
      {depth: Math.max(.01, h - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 5});
    g.translate(0, 0, b); g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g;
  });
}
// profile [x,y] points extruded along z, centred on z
export function ext(pts, depth, b = .06) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, {depth: Math.max(.01, depth - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 4});
  g.translate(0, 0, -depth / 2 + b); return toCreasedNormals(g, .5);
}
// [x,y] outline with openings cut up from the bottom edge (openings: archPts-style point lists, right foot to left foot, moved to x)
export function comb(outer, holes, y0) {
  const p = outer.slice();
  for (const {x, pts} of holes) { const q = pts.map(([a, b]) => [a + x, b]).reverse(); p.push([q[0][0], y0], ...q, [q[q.length - 1][0], y0]); }
  return p;
}
// upper half of a superellipse: rounded arch, from right foot over the top to left foot
export function archPts(w, h, n = 2.2, seg = 18) {
  const p = [];
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI, c = Math.cos(a), s = Math.sin(a);
    p.push([Math.sign(c) * Math.abs(c) ** (2 / n) * w / 2, Math.abs(s) ** (2 / n) * h]);
  }
  return p;
}
export const band = (outer, inner) => outer.concat(inner.slice().reverse());
export function exitAt(par, x, y, z, ry = 0) { const o = new THREE.Object3D(); o.name = 'exit'; o.position.set(x, y, z); o.rotation.y = ry; par.add(o); return o; }
// per-model glow material that can pulse without affecting other models
export function pulse(color) { const m = new THREE.MeshBasicMaterial({color, toneMapped: false}); m.userData.base = new THREE.Color(color); return m; }
export const setPulse = (m, k) => m.color.copy(m.userData.base).multiplyScalar(.35 + .65 * Math.max(0, Math.min(1, k)));
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);
export function limb(par, a, b, r, mat) {
  const d = b.clone().sub(a), m = P(par, cap(r, d.length()), mat);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}
// Diorama water block (top at y = 0) for the gallery. Its own child group 'stand' (userData.isStand), so the game can hide it.
export function waterBlock(par, w, d, r = 2, round = false, depth = 2.2) {
  const g = G(); g.name = 'stand'; g.userData.isStand = true; par.add(g);
  if (round) {
    const R = w / 2;
    P(g, lathe([[0, -depth], [R, -depth], [R, -.4], [0, -.4]], 48), toon(0x2c6aa8), 0, 0, 0, 0, 0, 0, false);
    P(g, lathe([[0, -.4], [R + .06, -.4], [R + .06, 0], [0, 0]], 48), toon(0x4aa6e2), 0, 0, 0, 0, 0, 0, false);
  } else {
    P(g, plate(w, d, depth - .35, r, 0, .15), toon(0x2c6aa8), 0, -depth, 0, 0, 0, 0, false);
    P(g, plate(w + .1, d + .1, .4, r, 0, .08), toon(0x4aa6e2), 0, -.4, 0, 0, 0, 0, false);
  }
  return g;
}
// light wave streaks on the water block; clear(x, z) returns false where something stands in the water
export function waves(stand, w, d, n, seed = 1, clear = () => true) {
  const g = cached('wave', () => loft([{z: -.9, w: .05, h: .03}, {z: 0, w: .22, h: .05}, {z: .9, w: .05, h: .03}], 6)), it = [];
  let s = seed;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < n * 6 && it.length < n; i++) { const x = (r() - .5) * w, z = (r() - .5) * d, a = r() * .6 - .3; if (clear(x, z)) it.push([g, x, .02, z, 0, a, 0]); }
  if (it.length) P(stand, merge(it), toon(0xe4f6ff), 0, 0, 0, 0, 0, 0, false);
}
// nano-construction arm: returns group; animate with arm.userData.swing(t)
export function nanoArm(par, x, y, z, ry, mats, tipMat, s = 1) {
  const a = new THREE.Group(); a.position.set(x, y, z); a.rotation.y = ry; par.add(a);
  P(a, cyl(.55 * s, .7 * s, .5 * s, 16), mats[0]);
  const up = new THREE.Group(); up.position.y = .5 * s; a.add(up);
  P(up, sph(.42 * s, 14, 10), mats[1]);
  limb(up, V3(0, 0, 0), V3(0, 2.4 * s, .6 * s), .24 * s, mats[0]);
  const fore = new THREE.Group(); fore.position.set(0, 2.4 * s, .6 * s); up.add(fore);
  P(fore, sph(.3 * s, 12, 8), mats[1]);
  limb(fore, V3(0, 0, 0), V3(0, -.4 * s, 2 * s), .18 * s, mats[0]);
  P(fore, cyl(.14 * s, .26 * s, .45 * s, 10), mats[1], 0, -.45 * s, 2.15 * s, Math.PI / 2 - .2);
  P(fore, sph(.16 * s, 10, 8), tipMat, 0, -.5 * s, 2.45 * s);
  a.userData.swing = t => { up.rotation.y = Math.sin(t * .9) * .5; up.rotation.x = Math.sin(t * 1.3) * .15; fore.rotation.x = .2 + Math.sin(t * 1.7 + 1) * .3; };
  return a;
}

// ---------- Aegis parts ----------
// Rounded hangar with a real, lit production bay behind a rolled-up shutter; front faces +z.
// o: n, dn (curve exponents), door, doorH (fractions) or dw, dh, ribs, ry, bay (depth), p (glow material), vents
export function hangar(par, w, h, len, x, y, z, o = {}) {
  const g = G(); g.position.set(x, y, z); g.rotation.y = o.ry ?? 0; par.add(g);
  const n = o.n ?? 2.3, p = o.p ?? GLW();
  const dw = o.dw ?? w * (o.door ?? .62), dh = o.dh ?? h * (o.doorH ?? .68), dn = o.doorN ?? n;
  const bay = o.bay ?? Math.min(len * .62, Math.max(2.6, dw * .55)), zf = len / 2, key = `hg${[w, h, len, n, dw, dh, dn, bay].map(v => v.toFixed(2))}`;
  const geo = (k, f) => cached(key + k, f), arch = (q, e = 0, u = 0) => archPts(dw + e, dh + u, dn, q ?? 16);
  P(g, geo('body', () => ext(band(archPts(w, h, n, 20), arch()), len, .08)), o.body ?? L());
  const rib = geo('rib', () => ext(band(archPts(w + .45, h + .25, n, 20), archPts(w - .05, h - .03, n, 20)), .45, .05));
  const ribs = o.ribs ?? 4;
  for (let i = 0; i < ribs; i++) P(g, rib, o.rib ?? M(), 0, 0, -zf + .3 + i * (len - .6) / (ribs - 1));
  // front frame, inside lining, lit back wall and floor
  P(g, geo('frame', () => ext(band(arch(16, 1.2, .7), arch()), .7, .08)), o.frame ?? M(), 0, 0, zf + .2);
  P(g, geo('lin', () => ext(band(arch(16, .1, .05), arch(16, -.3, -.15)), bay, 0)), LIN(), 0, 0, zf - bay / 2, 0, 0, 0, false);
  P(g, geo('back', () => ext(arch(16), .1, 0)), INNER(), 0, 0, zf - bay);
  P(g, geo('floor', () => box(dw - .3, .05, bay)), INNERF(), 0, .06, zf - bay / 2);
  // back wall machinery silhouettes + light bars on the walls and floor lines
  P(g, geo('mach', () => { const it = [], t = Math.max(.16, dw * .03);
    for (const sx of [-1, 1]) { it.push([box(t, dh * .72, t), sx * dw * .27, dh * .36, .2]); it.push([box(dw * .14, dh * .26, .3), sx * dw * .36, dh * .13, .2]); }
    it.push([box(dw * .62, t, t), 0, dh * .7, .2]); it.push([box(dw * .16, dh * .1, .4), 0, dh * .64, .25]); return merge(it); }), D(), 0, 0, zf - bay);
  P(g, geo('lights', () => { const it = [], k = Math.max(2, Math.round(bay / 1.8));
    for (const sx of [-1, 1]) { it.push([box(.1, .05, bay * .94), sx * dw * .3, .1, -bay / 2]);
      for (let i = 0; i < k; i++) it.push([box(.12, dh * .3, .16), sx * (dw / 2 - .22), dh * .26, -bay * (i + .6) / k]); }
    return merge(it); }), p, 0, 0, zf);
  // shutter rolled up under the arch, amber safety edge
  const cut = dh * .8, sh = arch(28).filter(q => q[1] >= cut), hx = sh[0][0];
  P(g, geo('shut', () => ext([[hx, cut], ...sh, [-hx, cut]], .16, .02)), ME(), 0, 0, zf - .3);
  P(g, geo('slat', () => merge([.87, .94].map(k => { const y = dh * k, a = Math.abs(y / dh) ** (dn / 2), wx = dw * Math.max(0, 1 - a ** 2) ** (1 / dn); return [box(wx * .92, .05, .06), 0, y, 0]; }))), D(), 0, 0, zf - .2, 0, 0, 0, false);
  P(g, geo('edge', () => box(hx * 2, .16, .26)), AMB(), 0, cut, zf - .3);
  // rear service wall: recessed panel, frame, louvres and two fans
  P(g, geo('rw', () => ext(arch(16, .1, .05), .2, 0)), COD(), 0, 0, -zf + .35);
  P(g, geo('rf', () => ext(band(arch(16, .5, .3), arch(16, -.1, -.05)), .3, .05)), ME(), 0, 0, -zf + .02);
  P(g, geo('louv', () => { const it = [], fr = Math.min(dw * .13, dh * .17);
    for (let i = 0; i < 4; i++) it.push([box(dw * .56, dh * .035, .12), 0, dh * (.14 + i * .085), 0, .5]);
    for (const sx of [-1, 1]) { it.push([new THREE.TorusGeometry(fr, fr * .16, 6, 16), sx * dw * .17, dh * .64, 0]); it.push([box(fr * 1.9, fr * .2, .08), sx * dw * .17, dh * .64, 0, 0, 0, .8]); it.push([box(fr * 1.9, fr * .2, .08), sx * dw * .17, dh * .64, 0, 0, 0, -.8]); }
    return merge(it); }), D(), 0, 0, -zf + .2);
  // roof ridge duct with vent boxes
  const rw = Math.min(1.4, w * .14);
  P(g, geo('ridge', () => loft([{z: -zf + .3, w: rw, h: .45, n: 4}, {z: zf - .3, w: rw, h: .45, n: 4}], 12)), ME(), 0, h + .08);
  if (o.vents !== false) P(g, geo('vent', () => { const it = [], k = Math.max(1, Math.round(len / 4.5)); for (let i = 0; i < k; i++) it.push([plate(rw * 1.5, 1.1, .42, .15), 0, h + .16, -zf + len * (i + .5) / k]); return merge(it); }), o.rib ?? M());
  // door light bar
  P(g, cap(.12, dw * .55), p, 0, dh + .33, zf + .6, 0, 0, Math.PI / 2);
  return {g, front: z + zf + .5, dw, dh};
}
export function stack(par, x, z, y0, h, r = .7) {
  P(par, lathe([[0, 0], [r * 1.35, 0], [r * 1.3, .6], [r * 1.05, .9], [r, h - .7], [r * 1.12, h - .6], [r * 1.12, h], [r * .8, h], [r * .8, h - .2], [0, h - .2]], 20), L(), x, y0, z);
  P(par, tor(r * 1.02, .09, 20), M(), x, y0 + h * .55, z, Math.PI / 2);
  P(par, tor(r * 1.0, .09, 20), M(), x, y0 + h * .7, z, Math.PI / 2);
  P(par, sph(.12, 8, 6), RED(), x + r * 1.12, y0 + h - .3, z);
}
export function radarDish(par, x, y, z, s = 1) {
  const r = G(); r.position.set(x, y, z); par.add(r);
  P(r, cyl(.25 * s, .35 * s, .8 * s, 12), ME(), 0, .4 * s, 0);
  const d = G(); d.position.y = 1 * s; d.rotation.x = -.5; r.add(d);
  P(d, lathe([[0, 0], [1.4 * s, .35 * s], [1.55 * s, .6 * s], [1.45 * s, .62 * s], [0, .18 * s]], 24), L(), 0, 0, 0, Math.PI / 2, 0, 0);
  P(d, cyl(.05 * s, .05 * s, 1.1 * s, 6), ME(), 0, 0, .55 * s, Math.PI / 2);
  P(d, sph(.14 * s, 10, 8), GLW(), 0, 0, 1.1 * s);
  return r;
}
export function tower(par, x, z, y0, h, s = 1, o = {}) {
  const t = G(); t.position.set(x, y0, z); par.add(t);
  P(t, lathe([[0, 0], [1.2 * s, 0], [1.0 * s, .5], [.85 * s, h], [0, h]], 20), L());
  P(t, tor(.9 * s, .1, 20), M(), 0, h * .35, 0, Math.PI / 2);
  P(t, lathe([[0, 0], [1.5 * s, 0], [2.2 * s, 1.6 * s], [2.0 * s, 1.75 * s], [0, 1.75 * s]], 24), M(), 0, h);
  P(t, lathe([[2.05 * s, 0], [2.35 * s, 1.0 * s], [1.95 * s, 1.0 * s], [1.7 * s, 0]], 24), glass(0x9fd8ff), 0, h + 1.75 * s);
  P(t, lathe([[0, 0], [2.4 * s, 0], [2.3 * s, .35 * s], [1.2 * s, .7 * s], [0, .75 * s]], 24), L(), 0, h + 2.75 * s);
  P(t, cyl(.06, .06, 2.4 * s, 6), ME(), .5 * s, h + 4.6 * s, 0);
  P(t, sph(.14, 8, 6), RED(), .5 * s, h + 5.85 * s, 0);
  let rad = null;
  if (o.radar) rad = radarDish(t, -.6 * s, h + 3.4 * s, 0, .7 * s);
  return {t, rad, top: h + 3.5 * s};
}
// lattice tower crane: returns the slewing group (jib points to +z at rotation 0)
export function towerCrane(par, x, z, y0, h, jib, s = 1) {
  const c = G(); c.position.set(x, y0, z); par.add(c);
  P(c, plate(1.6 * s, 1.6 * s, .5, .2), COD());
  P(c, latticeMast(.8 * s, h, .15 * s), M(), 0, .4);
  const sl = G(); sl.position.y = h + .4; c.add(sl);
  P(sl, cyl(.62 * s, .62 * s, .35, 14), ME(), 0, .1);
  P(sl, latticeJib(-jib * .34, jib, .7 * s, .7 * s, .14 * s), M(), 0, .35);
  P(sl, plate(.9 * s, 1.2 * s, 1 * s, .15), L(), .75 * s, -.35 * s, .55 * s);
  P(sl, plate(.94 * s, .3, .45 * s, .08), glass(0x9fd8ff), .75 * s, 0, 1.08 * s);
  P(sl, plate(1.1 * s, 1.2 * s, .9 * s, .15), COD(), 0, -.25 * s, -jib * .27);
  P(sl, cyl(.07, .09, 1.7 * s, 6), ME(), 0, 1.2 + .5 * s, 0);
  P(sl, cached(`stay${jib.toFixed(2)},${s}`, () => merge([[beam([0, 1.2 + 1.3 * s, 0], [0, .35 + .7 * s, jib * .82], .06)], [beam([0, 1.2 + 1.3 * s, 0], [0, .35 + .7 * s, -jib * .3], .06)]])), D(), 0, 0, 0, 0, 0, 0, false);
  P(sl, sph(.14, 8, 6), RED(), 0, 1.3 + 1.35 * s, 0);
  const hook = G(); hook.position.set(0, .3, jib * .7); sl.add(hook);
  P(hook, plate(.8 * s, .7, .22, .08), D(), 0, -.12, 0);
  P(hook, cyl(.04, .04, 3, 5), D(), 0, -1.5, 0, 0, 0, 0, false);
  P(hook, plate(.55, .35, .45, .1), AMB(), 0, -3.3, 0);
  sl.userData.hook = hook;
  return sl;
}
// gantry crane spanning `span` along x, h = underside of the girder; returns {g, tr (trolley)}
export function gantry(par, span, h, x, y0, z, s = 1) {
  const g = G(); g.position.set(x, y0, z); par.add(g);
  const foot = plate(.7 * s, 2.8 * s, .5, .2);
  for (const sx of [-1, 1]) {
    P(g, foot, D(), sx * span / 2, 0);
    for (const sz of [-1, 1]) limb(g, V3(sx * span / 2, .4, sz * 1.05 * s), V3(sx * span / 2, h, sz * .3 * s), .17 * s, M());
    P(g, cached(`gbr${h.toFixed(2)},${s}`, () => beam([0, h * .45, -.72 * s], [0, h * .45, .72 * s], .16 * s)), M(), sx * span / 2);
  }
  P(g, cached(`gird${span.toFixed(2)},${s}`, () => plate(span + 1.4 * s, .9 * s, .85 * s, .15)), M(), 0, h);
  P(g, cached(`grail${span.toFixed(2)},${s}`, () => merge([-1, 1].map(k => [box(span + .8 * s, .12, .12), 0, 0, k * .28 * s]))), ME(), 0, h + .9 * s, 0);
  P(g, cached(`gstr${span.toFixed(2)},${s}`, () => merge([-1, 1].map(k => [box(span * .8, .14 * s, .05), 0, 0, k * .46 * s]))), AMB(), 0, h + .42 * s, 0);
  for (const sx of [-1, 1]) P(g, sph(.14 * s, 8, 6), RED(), sx * (span / 2 + .5 * s), h + .95 * s, 0);
  const tr = G(); tr.position.y = h; g.add(tr);
  P(tr, plate(1.3 * s, 1.35 * s, .5 * s, .15), L(), 0, .92 * s, 0);
  P(tr, plate(1.1 * s, 1.0 * s, .3 * s, .1), D(), 0, -.3 * s, 0);
  P(tr, cyl(.05, .05, h * .4, 5), D(), 0, -h * .2 - .1, 0, 0, 0, 0, false);
  P(tr, plate(.8 * s, .5 * s, .4 * s, .1), AMB(), 0, -h * .4 - .4 * s, 0);
  return {g, tr};
}
export function lamp(par, x, y0, z, mat, h = 2.4) { P(par, cyl(.06, .08, h, 6), D(), x, y0 + h / 2, z); P(par, sph(.16, 8, 6), mat, x, y0 + h + .1, z); }
export function base(g, F, extra = 0) {
  P(g, plate(F + .4, F + .4, .28, 1.0 + extra), M());
  P(g, plate(F, F, .5, .9 + extra), CON());
  P(g, cached('seam' + F, () => { const it = [], n = F / 4; for (let i = 1; i < n; i++) { const a = -F / 2 + i * 4; it.push([box(.07, .03, F - .8), a, 0, 0]); it.push([box(F - .8, .03, .07), 0, 0, a]); } return merge(it); }), COD(), 0, .5, 0, 0, 0, 0, false);
}
const bollardG = () => cached('boll', () => lathe([[0, 0], [.22, 0], [.2, .35], [.3, .45], [0, .5]], 10));
const pileG = () => cached('pile', () => cyl(.28, .28, 3.2, 10));

// ================= ROBOT FACTORY =================
// signature assembly tower: tall drum with a dome
export function drumTower(g, tx, tz, th, s, p) {
  P(g, lathe([[0, 0], [2.0 * s, 0], [1.8 * s, .6], [1.7 * s, th], [0, th]], 24), L(), tx, .5, tz);
  for (let i = 1; i <= 3; i++) P(g, tor(1.75 * s, .14), M(), tx, .5 + th * i / 4, tz, Math.PI / 2);
  P(g, lathe([[0, 0], [1.9 * s, 0], [1.9 * s, .3], [1.5 * s, 1.4 * s], [.8 * s, 2.1 * s], [0, 2.3 * s]], 24), M(), tx, .5 + th, tz);
  P(g, cached(`dw${s},${th}`, () => merge([0, 1, 2].map(i => [box(.5 * s, th * .13, .2), (i - 1) * .75 * s, 0, 1.72 * s - Math.abs(i - 1) * .17 * s, 0, (i - 1) * .45]))), p, tx, .5 + th * .62, tz);
  P(g, plate(1.2 * s, .5, 2.0 * s, .1), ME(), tx, .5, tz + 1.75 * s);
  P(g, plate(.8 * s, .1, 1.6 * s, .05), D(), tx, .5, tz + 1.75 * s + .28);
}
export function botLab(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow), radars = [];
  base(g, F);
  const w = 8.5 + (t - 1) * 2.5, h = 7 + (t - 1) * 2, len = 9 + (t - 1) * 3, zc = -F * .1;
  const hall = hangar(g, w, h, len, 0, .5, zc, {ribs: 3 + t, door: .58, doorH: .66, p});
  const zf = hall.front, ad = F / 2 - zf - .3;
  // apron and boot pad in front of the door
  P(g, plate(hall.dw + 2, ad, .06, .3), ASP(), 0, .5, zf + ad / 2);
  P(g, lathe([[0, 0], [2.2, 0], [2.2, .12], [0, .12]], 32), COD(), 0, .56, zf + ad * .5);
  P(g, tor(2.0, .07, 32), p, 0, .7, zf + ad * .5, Math.PI / 2);
  P(g, cached('padx', () => merge([[box(2.2, .03, .16)], [box(.16, .03, 2.2)]])), L(), 0, .69, zf + ad * .5, 0, Math.PI / 4, 0, false);
  for (const sx of [-1, 1]) P(hall.g, sph(.22, 10, 8), p, sx * (hall.dw / 2 + .3), hall.dh * .3, len / 2 + .62);
  P(hall.g, tor(h * .08, .13, 20), GLW(), 0, h * .87, len / 2 + .12);
  const tx = t === 3 ? F / 2 - 3.2 : w / 2 + 2.05, tz = t === 3 ? -F / 2 + 3.2 : zc - len * .2, th = h + 2 + t;
  drumTower(g, tx, tz, th, 1, p);
  if (t === 3) radars.push(radarDish(g, tx, .5 + th + 2.1, tz, .9));
  else { P(g, cyl(.05, .05, 1.6, 6), ME(), tx, th + 3.4, tz); P(g, sph(.13, 8, 6), RED(), tx, th + 4.25, tz); }
  // control annex
  const ax = t === 1 ? -(w / 2 + 1.7) : -F / 2 + 2.9, az = t === 1 ? zc + len * .15 : F / 2 - 4.2;
  P(g, plate(3.4, 4.2, 3.2, .6), L(), ax, .5, az);
  P(g, cached('annexwin', () => merge([[plate(3.5, .5, .9, .15), 0, 0, 1.75], [plate(.5, 2.4, .9, .15), -1.55, 0, .4]])), glass(0x9fd8ff), ax, 2.4, az);
  P(g, plate(3.6, 4.4, .3, .6), M(), ax, 3.7, az);
  P(g, cached('annexroof', () => merge([[cyl(.45, .45, .5, 14), -.7, .25, -.8], [cyl(.45, .45, .5, 14), .6, .25, -.8], [plate(1.2, .8, .4, .1), 0, 0, .8]])), ME(), ax, 4, az);
  P(g, plate(.9, .12, 1.7, .05), D(), ax + .6, .5, az + 2.1);
  // nano arms flanking the door
  const arms = [], armX = hall.dw / 2 + 1.4;
  for (const sx of [-1, 1]) arms.push(nanoArm(g, sx * armX, .5, zf + .9, sx * -1.2, [M(), ME()], p, 1 + (t - 1) * .15));
  if (t === 3) for (const sx of [-1, 1]) arms.push(nanoArm(g, sx * (armX + 1.6), .5, zf + ad - 1.4, sx * -2.2, [M(), ME()], p, 1.2));
  // tier 2+: side wings, stacks, roof rails
  if (t >= 2) {
    const w2 = w * .55, h2 = h * .55, l2 = len * .75;
    for (const sx of t === 3 ? [-1, 1] : [-1]) hangar(g, w2, h2, l2, sx * (w / 2 + w2 / 2 + .3), .5, zc - len * .08, {ribs: 3, door: .6, doorH: .62, p});
    const ns = t === 3 ? 4 : 2, sz = zc - len / 2 - (t === 3 ? 1.6 : 1.5);
    for (let i = 0; i < ns; i++) stack(g, -w * .36 + i * (w * .72) / (ns - 1), sz, .5, h * .85 + (i % 2) * 1.2, .65);
    for (const sx of [-1, 1]) P(g, cached(`rail${len}`, () => merge([[box(.28, .28, len - .4)], ...[-1, 0, 1].map(k => [box(.2, .9, .2), 0, -.4, k * len * .36])])), D(), sx * w * .22, .5 + h * .97 + .3, zc);
  }
  if (t === 3) for (const [x, z] of [[-F / 2 + 1, F / 2 - 1], [F / 2 - 1, F / 2 - 1], [-F / 2 + 1, -F / 2 + 1]]) lamp(g, x, .5, z, p, 3);
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .68, zf + ad * .5), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 3));
    arms.forEach((a, i) => a.userData.swing(tt + i * 1.7));
    radars.forEach(r => { r.rotation.y = tt * 1.2; });
  }};
  return g;
}

// ================= TANK FACTORY =================
export function skylights(par, w, h, len, n, count, zc = 0) { // glass strips lying on the vault, either side of the ridge
  const x = w * .2, y = h * (1 - (2 * x / w) ** n) ** (1 / n), sl = Math.atan2(h * (1 - (2 * (x + .3) / w) ** n) ** (1 / n) - h * (1 - (2 * (x - .3) / w) ** n) ** (1 / n), .6);
  const it = [], pane = plate(w * .16, 1.0, .2, .15);
  for (let i = 0; i < count; i++) for (const s of [-1, 1]) it.push([pane, s * x, y - .08, -len / 2 + len * (i + .5) / count, 0, 0, s * sl]);
  P(par, merge(it), glass(0x9fd8ff), 0, 0, zc);
}
export function treads(par, x, y, z, len, gap) { // track marks on an apron, one part
  const it = [], tr = plate(.5, 1.0, .02, .05), n = Math.floor(len / 1.4);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) it.push([tr, s * gap, 0, -len / 2 + .7 + i * (len - 1.4) / Math.max(1, n - 1)]);
  P(par, merge(it), D(), x, y, z, 0, 0, 0, false);
}
export function tankFactory(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow);
  base(g, F);
  const w = [11, 13, 15][t - 1], h = [5.2, 6.4, 7.6][t - 1], len = [9.5, 13, 16][t - 1];
  const mx = [0, 2.4, 0][t - 1], zc = -F / 2 + .8 + len / 2, n = 3.4;
  const v = hangar(g, w, h, len, mx, .5, zc, {n, ribs: 3 + t, door: .78, doorH: .78, doorN: 5, p, vents: false});
  const zf = v.front, ad = F / 2 - zf - .2;
  P(v.g, cached('amb2' + v.dw, () => merge([-1, 1].flatMap(sx => [0, 1].map(i => [sph(.2, 10, 8), sx * (v.dw / 2 + .32), .8 + i * 1.2, 0])))), AMB(), 0, 0, len / 2 + .62);
  skylights(v.g, w, h, len - 1, n, 2 + t);
  // apron with tread marks and rails for the gantry crane
  P(g, plate(v.dw + 3, ad, .06, .3), ASP(), mx, .5, zf + ad / 2);
  treads(g, mx, .56, zf + ad / 2, ad - .6, 1.3);
  const span = v.dw + 2.4, gs = 1 + (t - 1) * .2, gz = zf + ad / 2, gt = Math.max(0, ad / 2 - 1.45 * gs);
  for (const sx of [-1, 1]) P(g, plate(.4, ad, .14, .05), ME(), mx + sx * span / 2, .56, gz);
  const gc = gantry(g, span, h * .92, mx, .66, gz, gs);
  // side lean-to sheds with vents
  for (const sx of t === 1 ? [-1, 1] : t === 2 ? [1] : []) {
    const sw = 2.3 + t * .1, sh = h * .52, sl = len * .7;
    const gg = G(); gg.position.set(mx + sx * (w / 2 + sw / 2 - .25), .5, zc - len * .1); g.add(gg);
    P(gg, ext([[sw / 2, 0], [sw / 2, sh * .6], [-sw / 2, sh], [-sw / 2, 0]].map(([x, y]) => [x * sx, y]), sl, .08), M());
    P(gg, cached(`shv${t}`, () => merge([-1, 0, 1].map(k => [cyl(.32, .32, .7, 12), 0, 0, k * sl / 3]))), ME(), 0, sh * .85, 0);
    P(gg, cached(`shw${t}`, () => merge([-1, 0, 1].map(k => [box(.1, sh * .22, sl * .2), 0, 0, k * sl * .29]))), glass(0x9fd8ff), sx * (sw / 2 + .02), sh * .36, 0);
  }
  // smoke stacks at the rear
  for (let i = 0; i < t; i++) stack(g, mx + w / 2 - 1.4 - i * 1.9, zc - len / 2 + 1.4, .5 + h * .62, 3.9 + i * .8, .55);
  // parallel production bays for tier 2+
  for (const sx of t === 2 ? [-1] : t === 3 ? [-1, 1] : []) {
    const bw = t === 2 ? 6 : 7.2, bh = h * .7, bl = len * .85, bx = mx + sx * (w / 2 + bw / 2 + .4);
    const b = hangar(g, bw, bh, bl, bx, .5, zc - len * .05, {n, ribs: 3, door: .72, doorH: .75, doorN: 5, p});
    P(g, plate(b.dw + .8, F / 2 - b.front - .2, .06, .2), ASP(), bx, .5, (b.front + F / 2 - .2) / 2);
  }
  let rad = null;
  if (t === 3) { P(g, lathe([[0, 0], [1.1, 0], [.9, 1.4], [0, 1.4]], 16), L(), mx - w * .28, .5 + h * .84, zc - len * .3); rad = radarDish(g, mx - w * .28, .5 + h * .84 + 1.35, zc - len * .3, 1.1); }
  if (t >= 2) for (const sx of [-1, 1]) lamp(g, mx + sx * (span / 2 + 1.1), .5, F / 2 - 1.2, p, 3.2);
  g.userData = {footprint: [F, F], exit: exitAt(g, mx, .6, zf + 1.2), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 2.6));
    gc.g.position.z = gz + Math.sin(tt * .5 + 1.2) * gt;
    gc.tr.position.x = Math.sin(tt * .8) * span * .35;
    if (rad) rad.rotation.y = tt * 1.2;
  }};
  return g;
}

// ================= AIRFIELD =================
// runway along z with markings and chasing edge lights
export function runway(g, x, rw, rl, ph) {
  P(g, plate(rw + .4, rl + .4, .06, .45), L(), x, .5, 0);
  P(g, plate(rw, rl, .1, .4), ASP(), x, .5, 0);
  P(g, cached(`rwm${rw.toFixed(2)},${rl}`, () => {
    const it = [], dash = box(.24, .05, 1.2), th = box(rw * .08, .05, 1.6), n = Math.floor((rl - 6) / 2.2);
    for (let i = 0; i <= n; i++) it.push([dash, 0, 0, -((n * 2.2) / 2) + i * 2.2]);
    for (const ez of [-1, 1]) for (let i = 0; i < 6; i++) it.push([th, -rw * .38 + i * rw * .76 / 5, 0, ez * (rl / 2 - 1.2)]);
    return merge(it);
  }), L(), x, .62, 0, 0, 0, 0, false);
  const n = Math.round(rl / 1.8), k = ph.length, lg = sph(.12, 8, 6);
  ph.forEach((m, j) => { const it = []; for (let i = j; i < n; i += k) for (const sx of [-1, 1]) it.push([lg, sx * (rw / 2 + .5), 0, -rl / 2 + .5 + i * (rl - 1) / (n - 1)]); P(g, merge(it), m, x, .62, 0); });
}
export function fuelTank(g, x, z) {
  P(g, lathe([[0, 0], [1.1, 0], [1.1, 1.6], [.8, 2.0], [0, 2.1]], 20), L(), x, .5, z);
  P(g, tor(1.12, .08), M(), x, 1.5, z, Math.PI / 2);
  P(g, cyl(.12, .12, .5, 8), D(), x, 2.7, z);
}
export function airfield(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow), ph = phases(AC.glow, 4);
  base(g, F);
  const rw = 3.2 + t * .9, rl = F - 1.4, rx = F / 2 - rw / 2 - 1.2 - (t - 1) * .5;
  runway(g, rx, rw, rl, ph);
  // hangars (doors face the runway)
  const hw = 5 + t * .8, hh = 3.2 + t * .6, hl = 5.5 + t, hx = -F / 2 + hl / 2 + .7, nh = t, hz = i => nh === 1 ? -F * .1 : -F / 2 + hw / 2 + .8 + i * (F - hw - 1.6) / (nh - 1);
  // taxiway from the hangar row to the runway, with a yellow guide line
  const tx0 = hx + hl / 2 + 1.7, tzl = t === 1 ? 5 : F - 2.4, rEdge = rx - rw / 2 - .2;
  P(g, plate(2.4, tzl, .07, .2), ASP(), tx0, .5, t === 1 ? -F * .1 : 0);
  P(g, plate(rEdge - tx0 - 1.2, 2.2 + t * .3, .07, .1), ASP(), (rEdge + tx0 + 1.2) / 2, .5, -F * .1);
  P(g, cached('taxi' + t, () => merge([[box(.14, .04, tzl - 1), tx0, 0, t === 1 ? -F * .1 : 0], [box(rEdge - tx0, .04, .14), (rEdge + tx0) / 2, 0, -F * .1]])), AMB(), 0, .585, 0);
  for (let i = 0; i < nh; i++) hangar(g, hw, hh, hl, hx, .5, hz(i), {ry: Math.PI / 2, ribs: 3, door: .78, doorH: .76, n: 2.6, p});
  // control tower
  const twx = rx - rw / 2 - 2.6 - (t - 1) * .4, tw = tower(g, twx, F / 2 - 3.2 - (t - 1) * .6, .5, 4 + t * 2, .8 + t * .15, {radar: t >= 2});
  // windsock
  const wx = rx - rw / 2 - 1.2;
  P(g, cyl(.06, .08, 3, 6), ME(), wx, 2, -F / 2 + 1.5);
  const sock = G(); sock.position.set(wx, 3.45, -F / 2 + 1.5); g.add(sock);
  P(sock, loft([{z: 0, w: .5, h: .5, n: 2}, {z: 1.5, w: .25, h: .25, n: 2}], 10), toon(0xf08a3c));
  P(sock, loft([{z: .5, w: .47, h: .47, n: 2}, {z: .9, w: .39, h: .39, n: 2}], 10), L(), 0, 0, 0, 0, 0, 0, false);
  // fuel tanks beside the tower, clear of the hangar doors
  if (t === 2) for (let i = 0; i < 2; i++) fuelTank(g, twx - 2.4 + i * 2.5, -F / 2 + 2);
  let big = null;
  if (t === 3) {
    for (let i = 0; i < 3; i++) fuelTank(g, twx - 8 + i * 2.5, F / 2 - 2);
    P(g, lathe([[0, 0], [1.4, 0], [1.2, 2.5], [0, 2.5]], 16), L(), 1, .5, -F / 2 + 4); big = radarDish(g, 1, 2.95, -F / 2 + 4, 1.3);
    P(g, cached('heli', () => merge([[plate(5, 5, .06, 1.2)]])), ASP(), 1, .5, 5.5);
    P(g, tor(1.9, .07, 32), p, 1, .6, 5.5, Math.PI / 2);
    P(g, cached('hmark', () => merge([[box(.35, .05, 2), -.6], [box(.35, .05, 2), .6], [box(1.2, .05, .35)]])), L(), 1, .575, 5.5, 0, 0, 0, false);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, rx, .62, -rl / 2 + 2), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 2.2)); ph.run(tt, 5);
    if (tw.rad) tw.rad.rotation.y = tt * 1.5;
    if (big) big.rotation.y = -tt * .8;
    sock.rotation.y = Math.sin(tt * .7) * .5; sock.rotation.x = .12 + Math.sin(tt * 3) * .05;
  }};
  return g;
}

// ================= HARBOR (surface shipyard on the shore) =================
export function row(geo, n, a, b, axis = 'z') { // n copies of geo spread from a to b along an axis, one part
  return merge(Array.from({length: n}, (_, i) => { const v = a + (b - a) * i / Math.max(1, n - 1); return axis === 'z' ? [geo, 0, 0, v] : [geo, v, 0, 0]; }));
}
export function harbor(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow), cranes = [];
  const ld = F * .36, qz = -F / 2 + ld; // quay edge z
  const dw = 5 + t * 1.6, dl = F - ld - 1.2, dx = -F * .12;
  const st = waterBlock(g, F, F, 1.2);
  const pw = 2.4 + t * .3, px = F / 2 - pw / 2 - 1.2, pl = F - ld - 1;
  waves(st, F - 2, F - 2, 8 + t * 4, t, (x, z) => z > qz + 1 && Math.abs(x - px) > pw / 2 + .6 && Math.abs(x - dx) > dw / 2 + 2);
  // quay: solid sea wall (slightly proud of the water block), concrete deck, blue edge, fenders
  P(g, plate(F + .3, ld + .15, 2.9, .8), COD(), 0, -2.3, -F / 2 + ld / 2 - .08);
  P(g, plate(F + .5, ld + .3, .42, .8), CON(), 0, .58, -F / 2 + ld / 2 - .1);
  P(g, plate(F - .4, .5, .16, .1), M(), 0, 1.0, qz - .35);
  const nb = 5 + t * 2;
  P(g, row(bollardG(), nb, -F / 2 + 1, F / 2 - 1, 'x'), D(), 0, 1.0, qz - 1);
  P(g, row(box(.4, 1.1, .25), nb, -F / 2 + 1.6, F / 2 - 1.6, 'x'), D(), 0, .1, qz + .12);
  // warehouse shed + crates on land
  const sw = 5 + t, sl = Math.min(ld - 1.7, 4 + t);
  const shed = hangar(g, sw, 3 + t * .5, sl, -F / 2 + sw / 2 + .8, 1.0, -F / 2 + .5 + sl / 2, {ribs: 3, door: .6, doorH: .62, n: 2.6, p}); void shed;
  const cx = -F / 2 + sw + 2.6, crate = plate(1.5, 2.4, 1.1, .06), sp = F / 2 - (t >= 2 ? 3.4 : 1.2) - cx, nc = Math.max(1, Math.floor(sp / 2.1));
  for (const [k, mat] of [[0, M()], [1, L()], [2, toon(0xc98a4a)]]) {
    const it = []; for (let i = 0; i < nc; i++) { if (i % 3 === k) it.push([crate, cx + i * 2.1, 0, -F / 2 + 2.1]); if (i % 2 === 0 && i < nc - 1 && (i + 1) % 3 === k) it.push([crate, cx + i * 2.1 + .1, 1.1, -F / 2 + 2.0]); }
    if (it.length) P(g, merge(it), mat, 0, 1.0, 0);
  }
  // dry dock basin: two walls out into the water with a hull under construction
  for (const sx of [-1, 1]) {
    const x = dx + sx * (dw / 2 + .7);
    P(g, plate(1.4, dl, 3.1, .3), CON(), x, -2.2, qz + dl / 2 + .1);
    P(g, plate(1.5, dl + .1, .22, .3), M(), x, .85, qz + dl / 2 + .1);
    for (let i = 0; i < 3; i++) lamp(g, x + sx * .5, 1.05, qz + 1.2 + i * (dl - 2) / 2, p, 2);
  }
  const hl = dl * .84, hw = dw * .66, hz = qz + dl * .5;
  hullFrame(g, dx, 1.35, hz, hl, hw, 2.1, toon(0x9aa3ab), ME(), {t: .13 + t * .015});
  P(g, plate(hw * .5, hl * .14, 1.1, .2), toon(0xb9c0c7), dx, 1.4, hz - hl * .24);
  // pier with pilings
  P(g, plate(pw, pl, .4, .2), CON(), px, .6, qz + pl / 2 + .1);
  const piles = row(pileG(), 4 + t, qz + .9, qz + pl - .4);
  for (const sx of [-1, 1]) P(g, piles, D(), px + sx * (pw / 2 - .25), -1.0, 0);
  P(g, row(bollardG(), 3 + t, qz + 1, qz + pl - .8), D(), px - pw / 2 + .3, 1.0, 0);
  // cranes: they swing over the dock, never outward
  cranes.push(towerCrane(g, px + pw * .1, qz + pl * .55, 1.0, 7 + t * 2, 5 + t * 1.5));
  if (t >= 2) cranes.push(towerCrane(g, dx - dw / 2 - .7, qz + 1.1, 1.05, 9 + t * 2, 5 + t * 1.3));
  let gc = null;
  if (t === 3) gc = gantry(g, dw + 1.4, 8, dx, 1.05, hz, 1.3);
  if (t >= 2) { const b = G(); b.position.set(F / 2 - 1.8, 1.0, -F / 2 + 1.8); g.add(b); P(b, lathe([[0, 0], [.9, 0], [.7, 5], [.95, 5.05], [.95, 5.25], [0, 5.25]], 16), L()); for (let i = 0; i < 3; i++) P(b, tor(.84 - i * .055, .12), M(), 0, 1.2 + i * 1.4, 0, Math.PI / 2); P(b, cyl(.42, .42, .8, 12), p, 0, 5.65, 0); P(b, lathe([[0, 0], [.62, 0], [.5, .3], [0, .5]], 14), M(), 0, 6.05, 0); }
  g.userData = {footprint: [F, F], exit: exitAt(g, dx, 0, F / 2 - .8), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 2.4));
    cranes.forEach((c, i) => { c.rotation.y = (i ? 1.45 : -1.75) + Math.sin(tt * .35 + i * 2) * .55; c.userData.hook.position.y = .3 + Math.sin(tt * .9 + i) * .4 - .3; });
    if (gc) { gc.g.position.z = hz + hl * .12 + Math.sin(tt * .4) * hl * .22; gc.tr.position.x = Math.sin(tt * .9) * dw * .3; }
  }};
  return g;
}

// ================= SUBMARINE YARD (pens in the water) =================
export function dockedSub(par, x, z, s = 1, y = -.35) {
  const g = G(); g.position.set(x, y, z); par.add(g); const N = toon(0x34435a);
  P(g, loft([{z: -4.5 * s, w: .5, h: .5}, {z: -3 * s, w: 1.7 * s, h: 1.7 * s}, {z: 2.8 * s, w: 2 * s, h: 2 * s}, {z: 4.2 * s, w: 1.4 * s, h: 1.3 * s}, {z: 4.8 * s, w: .4, h: .4}], 18), N);
  P(g, loft([{z: 0, w: .7 * s, h: 2.4 * s, n: 3}, {z: 1.7 * s, w: .6 * s, h: 2.1 * s, n: 3}, {z: 1.85 * s, w: .5 * s, h: 1.9 * s, n: 3}], 14).rotateX(-Math.PI / 2), N, 0, .7 * s, .8 * s);
  P(g, merge([[box(2.4 * s, .14 * s, .8 * s), 0, 1.75 * s, 1.0 * s], [cyl(.05 * s, .05 * s, 1.1 * s, 6), 0, 3 * s, 1.1 * s], [cyl(.05 * s, .05 * s, .7 * s, 6), 0, 2.8 * s, .5 * s]]), D());
  P(g, sph(.12 * s, 8, 6), GLW(), 0, 1.9 * s, 1.95 * s);
  return g;
}
// one submarine pen in a bunker: frame, lining, lit back wall, mooring walkways, lights, rolled-up door, rear blast door
export function pen(g, x, bz, bd, pw, ah, p) {
  const front = bz + bd / 2, bay = bd * .7, k = `${pw.toFixed(2)},${ah.toFixed(2)},${bd.toFixed(2)}`, a = (e, u, q = 16) => archPts(pw + e, ah + u, 3, q);
  P(g, cached('plin' + k, () => ext(band(a(.1, .05), a(-.3, -.15)), bay, 0)), LIN(), x, 0, front - bay / 2 - .1, 0, 0, 0, false);
  P(g, cached('pback' + k, () => ext(a(.1, .05), .1, 0)), INNER(), x, 0, front - bay);
  P(g, cached('pfr' + k, () => ext(band(a(.9, .45), a(-.05, -.02)), .6, .06)), M(), x, 0, front + .2);
  P(g, cached('plt' + k, () => { const it = [], n = Math.max(4, Math.round(bay / 3)); for (const sx of [-1, 1]) for (let i = 0; i < n; i++) it.push([box(.12, .5 + ah * .04, .3), sx * (pw / 2 - .22), ah * .45, -.8 - i * bay / (n + .4)]); it.push([box(pw * .5, .16, .12), 0, ah * .7, -bay + .15]); return merge(it); }), p, x, 0, front);
  P(g, cached('pdoor' + k, () => { const y = ah * .82, q = a(-.1, -.05, 28).filter(v => v[1] >= y); return ext([[q[0][0], y], ...q, [-q[0][0], y]], .18, .02); }), ME(), x, 0, front - .35);
  for (const sx of [-1, 1]) P(g, plate(.7, bay - .5, .3, .1), COD(), x + sx * (pw / 2 - (pw > 10 ? .3 : .5)), .15, front - bay / 2 - .3);
  P(g, cap(.1, pw * .5), p, x, ah + .72, front + .4, 0, 0, Math.PI / 2);
  P(g, cached('prear' + k, () => merge([[ext(a(.1, .05), .3, 0)], ...[.25, .45, .65].map(q => [box(pw * .85, .18, .3), 0, ah * q, -.15])])), COD(), x, 0, bz - bd / 2 + .12);
}
export function subYard(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow), bl = [pulse(0xff4a3a), pulse(0x5aff7a)];
  const np = t, pw = 5.4 + t * .4, wall = 1.4, bw = np * pw + (np + 1) * wall, bd = F * .55 + (t - 1) * .5, bh = 3.4 + t * .7;
  const bz = -F / 2 + .8 + bd / 2, front = bz + bd / 2, px = i => -bw / 2 + wall + pw / 2 + i * (pw + wall), ah = bh * .78;
  const st = waterBlock(g, F, F, 1.6);
  waves(st, F - 2, F - 2, 6 + t * 4, 3 + t, (x, z) => z > front + 1.5 && z < F / 2 - 1);
  // thick concrete bunker with real pens running into it
  const e = .9, out = [[bw / 2, -2], [bw / 2, bh - e], [bw / 2 - e * .4, bh - e * .3], [bw / 2 - e, bh], [-bw / 2 + e, bh], [-bw / 2 + e * .4, bh - e * .3], [-bw / 2, bh - e], [-bw / 2, -2]];
  const holes = Array.from({length: np}, (_, i) => ({x: px(i), pts: archPts(pw, ah, 3, 16)}));
  P(g, cached('bunk' + t, () => ext(comb(out, holes, -2), bd, .1)), CON(), 0, 0, bz);
  P(g, plate(bw + .3, bd + .3, .55, 1.1, 0, .2), COD(), 0, bh - .1, bz);
  P(g, plate(bw - 1.2, bd - 1.2, .7, .8, 0, .25), CON(), 0, bh + .3, bz);
  P(g, cached('bfl' + t, () => row(plate(bw - 1.8, .45, .2, .1), 2 + t, -bd / 2 + 1.5, bd / 2 - 1.5)), M(), 0, bh + .98, bz);
  for (let i = 0; i < np; i++) { pen(g, px(i), bz, bd, pw, ah, p); if (i % 2 === 0) dockedSub(g, px(i), front - 1.2, .85 + t * .06); }
  // channel buoys: red to port, green to starboard
  for (let i = 0; i <= np; i++) {
    const r = i % 2 === 0, x = -bw / 2 + wall / 2 + i * (pw + wall);
    P(g, lathe([[0, -.3], [.4, -.3], [.45, .15], [.2, .9], [0, .95]], 12), r ? toon(0xd84a3a) : toon(0x3ea65a), x, 0, F / 2 - 1.4);
    P(g, sph(.14, 8, 6), bl[r ? 0 : 1], x, 1.05, F / 2 - 1.4);
  }
  // roof: vents over the walls, control room, crane, mast
  const vent = lathe([[0, 0], [.55, 0], [.55, 1.2], [.75, 1.3], [.75, 1.6], [0, 1.75]], 14), vx = bw / 2 - 1.7;
  P(g, row(vent, np + 1, -vx, vx, 'x'), L(), 0, bh + .95, bz - bd / 2 + (t === 1 ? 2.6 : 3));
  const cx = bw / 2 - 2.4, cz = bz + bd * .2, ry = bh + .95;
  P(g, plate(2.6, 2.6, 1.8, .4), L(), cx, ry, cz); P(g, plate(2.8, 2.8, .25, .4), M(), cx, ry + 1.75, cz);
  P(g, plate(2.7, 2.0, .6, .1), glass(0x9fd8ff), cx, ry + .85, cz + .4);
  let rad = null, cr = null;
  if (t >= 2) cr = towerCrane(g, -bw / 2 + 2, bz + bd * .1, ry, 5 + t, 4 + t);
  if (t === 3) {
    rad = radarDish(g, cx, ry + 1.95, cz, 1);
    P(g, cached('mast3', () => merge([[cyl(.15, .22, 6, 8), 0, 3, 0], ...[0, 1, 2].map(i => [cyl(.05, .05, 2 - i * .4, 6), 0, 2.8 + i * 1.2, 0, 0, 0, Math.PI / 2])])), ME(), 0, ry, bz - bd * .28);
    P(g, sph(.17, 8, 6), RED(), 0, ry + 6.1, bz - bd * .28);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, px(Math.floor(np / 2)), -1.0, front + 1.5), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 2));
    bl.forEach((b, i) => setPulse(b, Math.sin(tt * 3 + i * 2) > .5 ? 1 : .2));
    if (rad) rad.rotation.y = tt * 1.1;
    if (cr) { cr.rotation.y = .9 + Math.sin(tt * .3) * .8; cr.userData.hook.position.y = .2 + Math.sin(tt) * .4; }
  }};
  return g;
}
// ================= NAVAL PLATFORM (floating yard in open water) =================
export function pontoon(dl, wt, wh) { // floating dock wall, hull shaped, along z
  return cached(`pont${dl},${wt.toFixed(2)},${wh.toFixed(2)}`, () => loft([{z: -dl / 2, w: wt * .85, h: wh + 1.4, y: (wh - 1.4) / 2, n: 5, tb: .2}, {z: -dl / 2 + .8, w: wt, h: wh + 1.4, y: (wh - 1.4) / 2, n: 5, tb: .2}, {z: dl / 2 - 1.4, w: wt, h: wh + 1.4, y: (wh - 1.4) / 2, n: 5, tb: .2}, {z: dl / 2, w: wt * .5, h: wh + 1.2, y: (wh - 1.2) / 2 + .1, n: 4, tb: .4}], 28));
}
export function navalPlatform(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow), cranes = [];
  const dw = 5.6 + t * 2.2, dl = F - 2.2, wt = 1.8 + t * .3, wh = 2.6 + t * .7, wx = dw / 2 + wt / 2, sd = 2 + t * .7, sz = -dl / 2 + sd / 2 + .1;
  const st = waterBlock(g, F + .3, F + .3, F * .16);
  waves(st, F, F, 8 + t * 4, 7 + t, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < F / 2 - 1.2 && Math.abs(Math.abs(x) - wx) > wt / 2 + .5 && z > sz + sd / 2 + .5 && Math.abs(x) > dw * .4);
  // two pontoon walls joined at the stern, open at the bow (+z)
  const wallG = pontoon(dl, wt, wh), np = 3 + t;
  for (const sx of [-1, 1]) {
    const x = sx * wx;
    P(g, wallG, M(), x, 0, 0);
    P(g, plate(wt * .94, dl - 1.7, .25, .3), L(), x, wh - .05, -.35);
    P(g, cached(`pp${t}`, () => merge([[box(.08, .28, dl - 2.6), 0, .7, 0], ...Array.from({length: np}, (_, i) => [plate(.12, 1.2, wh * .4, .05), 0, wh * .42, -dl / 2 + 2.2 + i * (dl - 5) / (np - 1)])])), L(), x + sx * (wt / 2 + .01), 0, 0);
    P(g, cached(`pr${t}`, () => row(bollardG(), 4 + t, -dl / 2 + 1.5, dl / 2 - 2)), D(), x - sx * (wt / 2 - .32), wh + .2, 0);
    for (let i = 0; i < 3; i++) lamp(g, x + sx * (wt / 2 - .25), wh + .2, -dl / 2 + 2.4 + i * (dl - 5) / 2, p, 2);
    P(g, cached(`pl${t}`, () => row(box(.1, .3, .5), 5, -dl / 2 + 3, dl / 2 - 3)), p, x - sx * (wt / 2 + .0), wh * .55, 0);
  }
  P(g, plate(dw + .4, sd, wh + 1.4, .3), M(), 0, -1.4, sz);
  P(g, plate(dw + .4, sd + .1, .25, .3), L(), 0, wh - .06, sz);
  P(g, plate(dw * .5, .3, wh * .62, .15), D(), 0, .2, sz + sd / 2);
  P(g, cached(`sg${t}`, () => row(box(.22, wh * .4, .12), 5, -dw * .2, dw * .2, 'x')), p, 0, wh * .38, sz + sd / 2 + .18);
  // warship hull under construction inside the dock
  const hl = (dl - sd) * .84, hw = dw * .68, hz = sd / 2 + .2;
  hullFrame(g, 0, 1.75, hz, hl, hw, 2.6, toon(0x9aa3ab), ME(), {t: .15 + t * .02});
  P(g, plate(hw * .55, hl * .16, 1.4, .2), toon(0xb9c0c7), 0, 1.8, hz - hl * .2);
  P(g, plate(hw * .34, hl * .08, .9, .2), toon(0xb9c0c7), 0, 3.2, hz - hl * .21);
  // control house on the stern, helipad on top at tier 3
  const cw = 2.6 + t * .8, cd = sd - .5, ch = 1.9 + t * .2, cxx = -dw / 2 + cw / 2 - .2, top = wh + .15;
  P(g, plate(cw, cd, ch, .35), L(), cxx, top, sz); P(g, plate(cw + .1, cd + .1, .55, .3), glass(0x9fd8ff), cxx, top + ch * .5, sz);
  P(g, plate(cw + .25, cd + .25, .25, .4), M(), cxx, top + ch - .05, sz);
  const mx = dw / 2 - .8;
  P(g, latticeMast(.6, 3.4, .1), ME(), mx, top, sz); if (t < 3) P(g, sph(.17, 8, 6), RED(), mx, top + 3.55, sz);
  cranes.push(towerCrane(g, wx, t === 3 ? -dl * .22 : -dl * .1, wh + .15, 4 + t * 2, dw * .62 + 1.5));
  if (t >= 2) cranes.push(towerCrane(g, -wx, t === 3 ? -dl * .22 : dl * .22, wh + .15, 5 + t * 2, dw * .62 + 1.5));
  let gc = null, rad = null;
  if (t === 3) {
    gc = gantry(g, 2 * wx, 7.2, 0, wh + .15, dl * .15, 1.3);
    rad = radarDish(g, mx, top + 3.3, sz, .9);
    P(g, lathe([[0, 0], [2.0, 0], [2.0, .2], [0, .2]], 28), D(), cxx, top + ch + .18, sz);
    P(g, tor(1.55, .08), AMB(), cxx, top + ch + .4, sz, Math.PI / 2);
    P(g, cached('hmark', () => merge([[box(.35, .05, 2), -.6], [box(.35, .05, 2), .6], [box(1.2, .05, .35)]])), L(), cxx, top + ch + .4, sz, 0, 0, 0, false).scale.set(.7, 1, .7);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, dl / 2 + 1), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 2.4));
    cranes.forEach((c, i) => { c.rotation.y = (i ? 1.45 : -1.45) + Math.sin(tt * .3 + i * 2.5) * .5; c.userData.hook.position.y = .2 + Math.sin(tt * .8 + i) * .4; });
    if (gc) { gc.g.position.z = dl * .17 + Math.sin(tt * .35) * dl * .2; gc.tr.position.x = Math.sin(tt * .8) * dw * .35; }
    if (rad) rad.rotation.y = tt * 1.3;
  }};
  return g;
}
