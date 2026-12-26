// Model kit (round 5): crisp shapes that are collected by material and merged, so a detailed model stays a handful of parts.
// const k = new Kit(group, 'a'|'v'); k.m(geo, x, y, z, rx, ry, rz) ...; k.end()     letters = materials, see MAT
import * as THREE from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {P, G, toon, glow, glass, loft, sph} from './lib.js';
import {merge} from './factories_a.js';

export {G, sph, loft};
export const TAU = Math.PI * 2, HP = Math.PI / 2;
const both = {me: () => toon(0x8d96a3), k: () => toon(0x22262e), hz: () => toon(0xf2c230), red: () => toon(0xe0463b), rg: () => glow(0xff4a3a), ol: () => toon(0x5f6b4c), br: () => toon(0xc9a24a), cell: () => toon(0x1d3a6e), wh: () => toon(0xf1f3f6), rock: () => toon(0x4a4440), lava: () => glow(0xff8a3a)};
export const MAT = {
  a: {...both, m: () => toon(0x4f7fc4), m2: () => toon(0x3b629d), l: () => toon(0xd8dee6), d: () => toon(0x2c3340), g: () => glow(0x7fe6ff), co: () => toon(0xaaa89f), c2: () => toon(0x8b8981), gs: () => glass(0x9fe6ff), sub: () => toon(0x35496b)},
  v: {...both, m: () => toon(0xc63c3c), m2: () => toon(0x8f2c32), l: () => toon(0xe9c46a), d: () => toon(0x34343c), g: () => glow(0xff7a2e), co: () => toon(0x4a4a54), c2: () => toon(0x5a5a64), gs: () => glass(0xffc27a), sub: () => toon(0x2a2a32)}
};
export class Kit {
  constructor(par, f) { this.par = par; this.f = f; this.bins = new Map(); for (const c of Object.keys(MAT[f])) this[c] = (geo, ...p) => { let b = this.bins.get(c); if (!b) this.bins.set(c, b = []); b.push([geo, ...p]); return this; }; }
  // plate that lies on the parts already in this kit: rays from o along d find the surface, so windows, slits and stripes follow walls, drums and horns. w across, h along q.up (default y)
  on(c, o, d, w, h, q = {}) { const l = []; for (const b of this.bins.values()) for (const e of b) l.push(e.tr ??= trisOf(e)); const g = flush(l, o, d, w, h, q); if (g) this[c](g); return this; }
  end() { const out = {}; for (const [c, it] of this.bins) out[c] = P(this.par, merge(it), MAT[this.f][c]()); this.bins.clear(); return out; }
}
// ---- flush plates: see Kit.on; flush() works on lists from trisOf, onto() on the meshes of a finished group ----
const fA = new THREE.Vector3(), fB = new THREE.Vector3(), fC = new THREE.Vector3(), fH = new THREE.Vector3();
function trisOf([geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0], m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))) {
  const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count, box = new THREE.Box3(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { fA.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m).toArray(a, i * 3); box.expandByPoint(fA); } return {a, box}; }
export function flush(list, o, d, w, h, q = {}) {
  const D = new THREE.Vector3(...d).normalize(), U = new THREE.Vector3(...(q.up || (Math.abs(D.y) > .9 ? [0, 0, 1] : [0, 1, 0]))); U.addScaledVector(D, -U.dot(D)).normalize(); const R = new THREE.Vector3().crossVectors(D, U), O = new THREE.Vector3(...o), t = q.t ?? .05, ray = new THREE.Ray();
  const hit = (u, v) => { ray.origin.copy(O).addScaledVector(R, u).addScaledVector(U, v); ray.direction.copy(D); let b = null; for (const {a, box} of list) { if (!ray.intersectsBox(box)) continue; for (let i = 0; i < a.length; i += 9) if (ray.intersectTriangle(fA.fromArray(a, i), fB.fromArray(a, i + 3), fC.fromArray(a, i + 6), false, fH)) { const l = fH.distanceTo(ray.origin); if (!b || l < b.l) { const n = fB.sub(fA).cross(fC.sub(fA)).normalize().clone(); if (n.dot(D) > 0) n.negate(); b = {l, p: fH.clone(), n}; } } } return b; };
  const grid = (nx, ny) => { const g = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = hit((i / nx - .5) * w, (j / ny - .5) * h); if (!k || -k.n.dot(D) < .2) return null; g.push(k); } for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = g[j * (nx + 1) + i], a = i && g[j * (nx + 1) + i - 1], b = j && g[(j - 1) * (nx + 1) + i]; if (a && Math.abs(a.l - k.l) > w / nx * 1.6 + .02 || b && Math.abs(b.l - k.l) > h / ny * 1.6 + .02) return null; } return g; };
  let G5 = null; for (let i = 0; i < 9 && !(G5 = grid(4, 4)); i++) { w *= .9; h *= .9; } if (!G5) { globalThis.__flush?.(o, d); return null; }
  const at = (i, j) => G5[j * 5 + i].l, bent = f => { for (let k = 0; k < 5; k++) { const a = f(0, k), b = f(4, k); for (let i = 1; i < 4; i++) if (Math.abs(f(i, k) - a - (b - a) * i / 4) > t * .3) return true; } return false; }, nx = q.n?.[0] ?? (bent(at) ? 5 : 1), ny = q.n?.[1] ?? (bent((i, k) => at(k, i)) ? 6 : 1), g = grid(nx, ny); if (!g) return null;
  const pos = [], P = (i, j, k) => { const e = g[j * (nx + 1) + i]; return fA.copy(e.p).addScaledVector(e.n, k ? t : -.03).toArray(); }, quad = (a, b, c, e) => pos.push(...a, ...c, ...b, ...a, ...e, ...c);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) quad(P(i, j, 1), P(i, j + 1, 1), P(i + 1, j + 1, 1), P(i + 1, j, 1));
  for (let i = 0; i < nx; i++) { quad(P(i, 0, 0), P(i, 0, 1), P(i + 1, 0, 1), P(i + 1, 0, 0)); quad(P(i + 1, ny, 0), P(i + 1, ny, 1), P(i, ny, 1), P(i, ny, 0)); } for (let j = 0; j < ny; j++) { quad(P(0, j + 1, 0), P(0, j + 1, 1), P(0, j, 1), P(0, j, 0)); quad(P(nx, j, 0), P(nx, j, 1), P(nx, j + 1, 1), P(nx, j + 1, 0)); }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.computeVertexNormals(); return m;
}
// flush plate on the finished meshes of a group (its own space): geometry to hand to P(), or null
export function onto(root, o, d, w, h, q) { root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), l = []; root.traverse(m => { if (m.isMesh && !m.material.isShaderMaterial && !m.material.transparent) l.push(trisOf([m.geometry], inv.clone().multiply(m.matrixWorld))); }); return flush(l, o, d, w, h, q); }
// child group with its own kit: sub(parent, f, x, y, z, k => ..., rx) -> group
export function sub(par, f, x, y, z, fn, rx = 0, ry = 0, rz = 0) { const g = G(); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); par.add(g); const k = new Kit(g, f); fn(k, g); k.end(); return g; }
export const mir = fn => { fn(-1); fn(1); };
export const spin = (n, fn, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + i * TAU / n; fn(a, Math.sin(a), Math.cos(a), i); } };
export const mzl = (par, x, y, z, wt) => { const o = new THREE.Object3D(); o.position.set(x, y, z); if (wt) o.userData.wt = [].concat(wt); par.add(o); return o; };

const cr = (g, a = .55) => toCreasedNormals(g, a);
// outline [x, y] extruded along z, centred, with chamfered edges; the outline is the outer size
export function prism(pts, len, b = .07) {
  if (THREE.ShapeUtils.isClockWise(pts.map(p => new THREE.Vector2(...p)))) pts = pts.slice().reverse();
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), {depth: Math.max(.01, len - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 6});
  g.translate(0, 0, -Math.max(.01, len - 2 * b) / 2); return cr(g);
}
export const side = (pts, w, b = .07) => prism(pts, w, b).rotateY(-HP);                                                  // [z, y] profile, thickness w along x
export const plan = (pts, h, b = .07) => prism(pts.map(([x, z]) => [x, -z]), h, b).rotateX(-HP).translate(0, h / 2, 0);  // [x, z] outline standing on y = 0
export const cham = (w, d, c) => { const x = w / 2, z = d / 2; return [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]]; };
export const bx = (w, h, d, c = Math.min(w, h, d) * .16) => prism([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], d, c);
export const slab = (w, d, h, c = .5, b = .1) => plan(cham(w, d, c), h, b);                                             // chamfered plate on y = 0
export const sym = pts => pts.concat(pts.slice().reverse().filter(p => Math.abs(p[0]) > 1e-6).map(([x, y]) => [-x, y])); // mirror half an outline
// solid of revolution around y; few segments = faceted with a flat face toward +z
export function turn(pts, seg = 20) { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); if (seg <= 12) g.rotateY(Math.PI / seg); return cr(g, seg <= 12 ? .3 : .6); }
export const turnZ = (pts, seg = 16) => turn(pts, seg).rotateX(HP);                                                      // same, along +z ([r, z])
export const tubeX = (r, len, seg = 14) => cr(new THREE.CylinderGeometry(r, r, len, seg).rotateZ(HP));
export const tubeY = (r, len, seg = 14, r2 = r) => cr(new THREE.CylinderGeometry(r2, r, len, seg));
export const tubeZ = (r, len, seg = 12) => cr(new THREE.CylinderGeometry(r, r, len, seg).rotateX(HP).translate(0, 0, len / 2));
export const ring = (r, t, seg = 24) => { const g = new THREE.TorusGeometry(r, t, 6, seg).rotateX(HP); if (seg <= 8) g.rotateY(Math.PI / seg + HP); return g; };
export const ringZ = (r, t, seg = 24) => new THREE.TorusGeometry(r, t, 6, seg);
export function bar(a, b, w, h = w) { // square beam between two points
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = bx(w, h, d.length(), Math.min(w, h) * .15);
  const m = new THREE.Matrix4().lookAt(d, new THREE.Vector3(), Math.abs(d.y) > d.length() * .98 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)); g.applyMatrix4(m);
  return g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
}
export function rod(a, b, r, seg = 8, r2 = r) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return cr(g).translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2); }
export const hose = (pts, r, n = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, 7, false);
// curved horn: path of [x, y, z, radius]; flat < 1 squeezes it sideways
export function horn(path, seg = 8, n = 12) {
  const c = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(p[0], p[1], p[2]))), fr = c.computeFrenetFrames(n), pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const u = i / n, q = c.getPoint(u), f = u * (path.length - 1), j = Math.min(path.length - 2, Math.floor(f)), r = path[j][3] + (path[j + 1][3] - path[j][3]) * (f - j);
    for (let s = 0; s < seg; s++) { const a = s / seg * TAU, N = fr.normals[i], B = fr.binormals[i], x = Math.cos(a) * r, y = Math.sin(a) * r; pos.push(q.x + N.x * x + B.x * y, q.y + N.y * x + B.y * y, q.z + N.z * x + B.z * y); } }
  for (let i = 0; i < n; i++) for (let s = 0; s < seg; s++) { const a = i * seg + s, b = i * seg + (s + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); }
  const e = pos.length / 3, p0 = path[0], p1 = path[path.length - 1]; pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
  for (let s = 0; s < seg; s++) { idx.push(e, (s + 1) % seg, s, e + 1, n * seg + s, n * seg + (s + 1) % seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return cr(g, .9);
}
// gun tube along +z with sleeve, collar and a hollow muzzle; returns geometry, bore depth is dark by shading
export const gun = (len, r, o = {}) => turnZ([[0, 0], [r * 1.5, 0], [r * 1.5, len * .3], [r * 1.12, len * .34], [r, len * .86], ...(o.brake === false ? [] : [[r * 1.55, len * .88], [r * 1.6, len * .97]]), [r * (o.brake === false ? 1 : 1.3), len], [r * .62, len], [r * .62, len - r * 2], [0, len - r * 2]], o.seg ?? 14);
export const rocket = (r, len, seg = 10) => turnZ([[0, 0], [r * .8, 0], [r, len * .08], [r, len * .66], [r * .72, len * .82], [r * .3, len * .95], [0, len]], seg);
export const dome = (r, h = r, seg = 20) => turn([[r, 0], [r * .97, h * .26], [r * .87, h * .5], [r * .7, h * .72], [r * .45, h * .9], [r * .2, h * .98], [0, h]], seg);
export const bolts = (n, r, y, s = .1) => merge(Array.from({length: n}, (_, i) => { const a = (i + .5) * TAU / n; return [new THREE.CylinderGeometry(s, s, s, 6), Math.sin(a) * r, y, Math.cos(a) * r]; }));
export const ladder = (h, w = .42) => { const it = [[bx(.07, h, .07), -w / 2, h / 2], [bx(.07, h, .07), w / 2, h / 2]]; for (let y = .3; y < h; y += .42) it.push([bx(w, .06, .06), 0, y]); return merge(it); };
export const pulseMat = c => new THREE.MeshBasicMaterial({color: c, toneMapped: false});
