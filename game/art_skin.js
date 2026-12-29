// Finishing coat for finished unit models: fitted armour plates with bevelled edges, seams, vents, light slits, beaks, wing panels and work markings.
// Every plate is cut from the real surface of the hull below it (cross sections of the mesh), so it follows curves and tapers and never floats or sinks in.
// coat(id, faction, build) wraps a build function of the catalogs; the plates hang on the group of the hull and move with it.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {P} from './lib.js';
import {MAT, Kit, bx, turn, tubeZ, mzl} from './art_kit.js';

const BUILDER = /builder/, V3 = THREE.Vector3;
// per model: no = left alone, hull = part of the model length from which a body gets plates, only = parts of the scheme, top = most plates sit on these many bodies
const OPT = {v: {missile_bot: {no: 1}, flak_tank: {no: 1}, aa_walker: {no: 1}, aa_tank: {no: 1}, march_artillery: {no: 1}, artillery_ship: {no: 1}, sky_fortress: {hull: .3}, laser_buggy: {hull: .7}, flagship: {no: 1}, carrier: {no: 1}, apex_walker: {no: 1}, laser_gunship: {no: 1}}, a: {}};
const PLAIN = /^(laser_|beam_tank|sonar_|patrol_seaplane|hunter_sub|attack_sub|nuclear_sub|apex_sub|heavy_sub)/; // Argan models that were bare
const BOT = /_bot$|^commander|^titan$/;

// connected pieces of a mesh, as triangle lists in the space of its parent
function pieces(o) {
  const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, id = new Map(), key = new Int32Array(n), up = [], v = new V3(), a = new Float32Array(n * 3);
  const root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i); const k = `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`; let q = id.get(k); if (q === undefined) { id.set(k, q = up.length); up.push(q); } key[i] = q; v.applyMatrix4(o.matrix).toArray(a, i * 3); }
  for (let i = 0; i < n; i += 3) { const r = root(key[i]); up[root(key[i + 1])] = r; up[root(key[i + 2])] = r; }
  const out = new Map(); for (let i = 0; i < n; i += 3) { const r = root(key[i]); let l = out.get(r); if (!l) out.set(r, l = []); for (let k = 0; k < 9; k++) l.push(a[i * 3 + k]); }
  return [...out.values()].map(t => { const box = new THREE.Box3().setFromArray(t); return {t, box, size: box.getSize(new V3()), mat: o.material, par: o.parent}; });
}
// surface of a body in (s, u): s 0..1 from tail to nose, u -1..1 round the upper side from left to right (beyond 1: below the waist)
class Surf {
  constructor(b, ax = 'z') { this.b = b; this.ax = ax; this.c = new Map(); const i = ax === 'z' ? 2 : 0; this.i = i; this.j = 2 - i; this.lo = b.box.min[ax]; this.len = b.size[ax]; }
  cut(s) {
    const z = this.lo + this.len * Math.min(.995, Math.max(.005, s)), k = Math.round(s * 4000); let c = this.c.get(k); if (c) return c;
    const {t} = this.b, {i, j} = this, sg = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let q = 0; q < t.length; q += 9) { const pt = []; for (let e = 0; e < 3; e++) { const a = q + e * 3, b = q + (e + 1) % 3 * 3, za = t[a + i] - z, zb = t[b + i] - z; if (za * zb < 0 || (za === 0) !== (zb === 0)) { const f = za / (za - zb); pt.push(t[a + j] + (t[b + j] - t[a + j]) * f, t[a + 1] + (t[b + 1] - t[a + 1]) * f); } } if (pt.length >= 4) { sg.push(pt); for (let m = 0; m < 4; m += 2) { x0 = Math.min(x0, pt[m]); x1 = Math.max(x1, pt[m]); y0 = Math.min(y0, pt[m + 1]); y1 = Math.max(y1, pt[m + 1]); } } }
    this.c.set(k, c = {z, sg, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2, ok: sg.length > 2}); return c;
  }
  at(s, u, out = new V3()) {
    const c = this.cut(s); if (!c.ok || c.w < 1e-3 || c.h < 1e-3) return null; const a = Math.PI / 2 * (1 - u), dx = Math.cos(a) * c.w, dy = Math.sin(a) * c.h; let best = 0;
    for (const [ax, ay, bx, by] of c.sg) { const ex = bx - ax, ey = by - ay, D = dx * -ey + ex * dy; if (Math.abs(D) < 1e-9) continue; const px = ax - c.cx, py = ay - c.cy, r = (px * -ey + ex * py) / D, f = (dx * py - dy * px) / D; if (f >= -1e-4 && f <= 1.0001 && r > best) best = r; }
    if (!best) return null; const x = c.cx + dx * best, y = c.cy + dy * best; return this.i === 2 ? out.set(x, y, c.z) : out.set(c.z, y, x);
  }
  normal(s, u) { const e = .012, a = this.at(s + e, u), b = this.at(s - e, u), c = this.at(s, u + e * 2), d = this.at(s, u - e * 2); if (!a || !b || !c || !d) return null; const n = a.sub(b).cross(c.sub(d)); if (n.lengthSq() < 1e-14) return null; n.normalize(); const m = this.cut(s), p = this.at(s, u), k = this.i === 2 ? n.x * (p.x - m.cx) + n.y * (p.y - m.cy) : n.z * (p.z - m.cx) + n.y * (p.y - m.cy); return k < 0 ? n.negate() : n; }
}
// one bevelled plate. q: s0, s1, u0, u1, sweep (the plate leans back towards the sides), t lift, b bevel in model units
export function plate(S, q, blocked) {
  const {s0, s1, u0, u1, sweep = 0, t, b = t * 1.1, base = 0} = q, mid = S.cut((s0 + s1) / 2); if (!mid.ok) return null;
  const bs = Math.min(.3, b / Math.max(.01, (s1 - s0) * S.len)), arc = Math.abs(u1 - u0) * 1.35 * (Math.abs((u0 + u1) / 2) > .7 ? mid.h : mid.w), bu = Math.min(.3, b / Math.max(.01, arc)), nu = q.nu || (Math.abs(u1 - u0) > .5 ? 6 : Math.abs(u1 - u0) > .16 ? 3 : 1), ns = q.ns || Math.max(1, Math.min(6, Math.round((s1 - s0) * 14)));
  const pt = (f, g, h) => { const u = u0 + (u1 - u0) * f, s = s0 + (s1 - s0) * g - sweep * Math.abs(u); if (s < .012 || s > .988) return null; const p = S.at(s, u), n = p && S.normal(s, u); return n ? p.addScaledVector(n, h) : null; };
  const F = Array.from({length: nu + 1}, (_, i) => bu + (1 - 2 * bu) * i / nu), Gs = Array.from({length: ns + 1}, (_, i) => bs + (1 - 2 * bs) * i / ns), top = [], rim = [];
  for (const g of Gs) { const r = []; for (const f of F) { const p = pt(f, g, base + t); if (!p) return null; r.push(p); } top.push(r); }
  const edge = [...F.map(f => [f, 0, f, 0]), ...Gs.map(g => [1, g]), ...F.slice().reverse().map(f => [f, 1]), ...Gs.slice().reverse().map(g => [0, g])], inner = [...top[0], ...top.map(r => r[nu]), ...top[ns].slice().reverse(), ...top.map(r => r[0]).reverse()];
  for (const [f, g] of edge) { const p = pt(f, g, base - t * .5); if (!p) return null; rim.push(p); }
  if (blocked) { let n = 0, k = 0; for (const r of top) for (const p of r) { k++; if (blocked(p)) n++; } if (n > k * (q.lim ?? .45)) return null; }
  const pos = [], flip = (S.i === 2) !== (u1 < u0), tri = (a, b2, c) => { for (const p of flip ? [a, c, b2] : [a, b2, c]) pos.push(p.x, p.y, p.z); };
  for (let j = 0; j < ns; j++) for (let i = 0; i < nu; i++) { const a = top[j][i], b2 = top[j][i + 1], c = top[j + 1][i + 1], d = top[j + 1][i]; tri(a, b2, c); tri(a, c, d); }
  for (let i = 0; i < rim.length; i++) { const j = (i + 1) % rim.length; tri(rim[i], rim[j], inner[j]); tri(rim[i], inner[j], inner[i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

const solid = t => { let v = 0; for (let i = 0; i < t.length; i += 9) v += t[i] * (t[i + 4] * t[i + 8] - t[i + 5] * t[i + 7]) - t[i + 1] * (t[i + 3] * t[i + 8] - t[i + 5] * t[i + 6]) + t[i + 2] * (t[i + 3] * t[i + 7] - t[i + 4] * t[i + 6]); return Math.abs(v) / 6; };
// torpedo launchers on deck, one on each side: [z as part of the length from the stern, x as part of the half beam, tubes, size]
const TUBES = {patrol_boat: {a: [.36, .8, 1, .55], v: [.585, .55, 1, .5]}, destroyer: {a: [.27, .78, 3, .62], v: [.27, .72, 3, .62]}, cruiser: {a: [.4, .84, 3, .75], v: [.24, .7, 3, .7]}, flagship: {a: [.44, .86, 4, .95], v: [.25, .8, 4, .95]}};
function tubes(g, f, [fz, fx, n, sc]) {
  g.updateMatrixWorld(true); const M = MAT[f], tr = [], box = new THREE.Box3(), v = new V3(); g.traverse(m => { if (!m.isMesh || m.material.isShaderMaterial || m.material.transparent) return; const p = m.geometry.attributes.position, ix = m.geometry.index, c = ix ? ix.count : p.count, b = new THREE.Box3().setFromObject(m); if (b.max.z - b.min.z > 6) box.union(b); for (let i = 0; i < c; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld); tr.push(v.x, v.y, v.z); } });
  const z = box.min.z + (box.max.z - box.min.z) * fz, top = (x, z) => { let h = -1e9; for (let i = 0; i < tr.length; i += 9) { const x0 = tr[i], z0 = tr[i + 2], x1 = tr[i + 3], z1 = tr[i + 5], x2 = tr[i + 6], z2 = tr[i + 8], d = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0); if (Math.abs(d) < 1e-9) continue; const a = ((x - x0) * (z2 - z0) - (x2 - x0) * (z - z0)) / d, e = ((x1 - x0) * (z - z0) - (x - x0) * (z1 - z0)) / d; if (a >= 0 && e >= 0 && a + e <= 1) h = Math.max(h, tr[i + 1] + (tr[i + 4] - tr[i + 1]) * a + (tr[i + 7] - tr[i + 1]) * e); } return h; };
  let hw = 0; for (let x = .2; x < 30; x += .2) { if (top(x, z) < -50) break; hw = x; } const u = g.userData, list = u.muzzles?.length ? u.muzzles : u.muzzle ? [u.muzzle] : [];
  for (const s of [-1, 1]) { const x = s * hw * fx, L = new THREE.Group(); L.position.set(x, Math.max(top(x, z), top(x, z + 1.2), top(x, z - 1.2)), z); L.rotation.y = s * .62; L.scale.setScalar(sc); g.add(L); const k = new Kit(L, f), w = n * .62; k.d(turn([[0, 0], [.75, 0], [.65, .3], [0, .3]], 14)); k.d(bx(w + .2, .5, 1.5, .08), 0, .55, -.2); k.m(bx(w + .34, .34, .7, .08), 0, .95, -.75); for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * .62; k.l(tubeZ(.29, 3.6, 12), q, .72, -1.5); k.k(tubeZ(.21, .06, 10), q, .72, 2.08); k.red(tubeZ(.14, .1, 8), q, .72, 2.06); } k.me(bx(w + .1, .12, .16, .02), 0, 1.0, 1.2); k.end(); for (let i = 0; i < Math.min(n, 2); i++) { const o = mzl(L, (i - (Math.min(n, 2) - 1) / 2) * .62, .72, 2.2, 'torpedo'); list.push(o); } }
  u.muzzles = list;
}
export function coat(id, f, build) {
  const o = OPT[f]?.[id] || {}, work = BUILDER.test(id), tb = TUBES[id]?.[f]; if (build && tb) { const b0 = build; build = () => { const g = b0(); tubes(g, f, tb); return g; }; } if (!build || o.no || (f === 'a' && !work && !PLAIN.test(id))) return build;
  return () => { const g = build(); try { dress(g, id, f, work, o); } catch (e) { console.warn('finish of', id, f, e); } return g; };
}
function dress(g, id, f, work, o) {
  g.updateMatrixWorld(true); const all = [], M = MAT[f], q = new THREE.Quaternion(), main = new Set([M.m(), M.m2(), M.l(), M.d()]), Lm = new THREE.Box3();
  g.traverse(m => { if (!m.isMesh || m.isInstancedMesh || m.material.isShaderMaterial || m.material.transparent) return; for (let p = m; p; p = p.parent) if (!p.visible || p.userData?.isStand) return; const l = pieces(m), up = Math.abs(m.parent.getWorldQuaternion(q).x) + Math.abs(q.z) < .22 && Math.abs(q.y) < .02, w = m.parent.getWorldPosition(new V3()); for (const b of l) { b.up = up; b.w = w; b.wb = b.box.clone().translate(w); if (main.has(m.material) || m.material.paintRow) Lm.union(b.wb); all.push(b); } });
  const L = Math.max(...Lm.getSize(new V3()).toArray()), bot = BOT.test(id), bins = new Map(), put = (b, c, geo) => { if (!geo) return false; let k = bins.get(b.par); if (!k) bins.set(b.par, k = new Map()); if (!k.has(c)) k.set(c, []); k.get(c).push(geo); return true; };
  // another part lies on this spot: no plate there
  const cover = b => p => { const x = p.x + b.w.x, y = p.y + b.w.y, z = p.z + b.w.z; for (const c of all) { if (c === b || c.wb.min.x > x || c.wb.max.x < x || c.wb.min.z > z || c.wb.max.z < z || c.wb.max.y < y - .02 || c.wb.min.y > y + L * .05) continue; const t = c.t, X = x - c.w.x, Z = z - c.w.z; let lo = 1e9, hi = -1e9; for (let i = 0; i < t.length; i += 9) { const x0 = t[i], z0 = t[i + 2], x1 = t[i + 3], z1 = t[i + 5], x2 = t[i + 6], z2 = t[i + 8], d = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0); if (Math.abs(d) < 1e-9) continue; const a = ((X - x0) * (z2 - z0) - (x2 - x0) * (Z - z0)) / d, e = ((x1 - x0) * (Z - z0) - (X - x0) * (z1 - z0)) / d; if (a < 0 || e < 0 || a + e > 1) continue; const h = t[i + 1] + (t[i + 4] - t[i + 1]) * a + (t[i + 7] - t[i + 1]) * e + c.w.y; lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi > y && lo < y + L * .04) return true; } return false; };
  const bodies = all.filter(b => b.up && (b.mat.paintRow || (work || f === 'a') && b.mat === M.l() || (b.mat === M.d() && b.size.z > L * .3))).map(b => { const {x, y, z} = b.size, thin = solid(b.t) < x * y * z * .16, flat = y < Math.min(x, z) * .2; return {...b, src: b, vol: x * y * z, kind: work && z > L * .2 && x > L * .12 && (b.mat.paintRow || b.mat === M.l() || b.mat === M.d()) && (!flat || x > L * .3) ? 'hull' : flat && x > L * .1 && z > L * .07 && x > z * .45 ? 'wing' : !flat && !thin && z > L * (o.hull || (bot ? .2 : .17)) && x > L * .045 && y > L * .03 && z > x * .7 ? 'hull' : ''}; }).filter(b => b.kind).sort((a, b) => b.vol - a.vol).slice(0, 14);
  const t = Math.min(.17, Math.max(.05, L * .0085)); let done = 0;
  for (const b of bodies) {
    const cov = cover(b.src); if (b.kind === 'wing') { if (!bot) wings(b, put, cov, t, M, f); continue; }
    const S = new Surf(b), dark = b.mat === M.d(), big = b.vol > bodies[0].vol * .3, slim = b.size.x < b.size.z * .2, m = S.cut(.5); if (!m.ok) continue;
    const pl = (c, s0, s1, u0, u1, sweep = 0, x = {}) => put(b, c, plate(S, {s0, s1, u0, u1, sweep, t: t * (x.k || 1), ...x}, cov)), two = (c, s0, s1, u0, u1, sweep, x) => [pl(c, s0, s1, u0, u1, sweep, x), pl(c, s0, s1, -u1, -u0, sweep, x)].some(Boolean);
    if (work && big && !done) {
      // working machines: yellow work plates with black bars, warning lamps. No other unit carries these
      const ws = [[.6, .8], [.14, .36], [.38, .58]]; for (const [a, e] of ws) if (done < 2 && two('hz', a, e, .24, .86, .05, {lim: bot ? .85 : .45}) && ++done) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const u = .33 + i * .135; put(b, 'k', plate(S, {s0: a + .035, s1: e - .035, u0: s * u, u1: s * (u + .06), sweep: .05, lim: work ? .85 : .45, t: t * .5, base: t * .95, b: .02, nu: 1, ns: 2}, cov)); }
      for (const s of [-1, 1]) for (const e of [.47, .5, .44]) { const p = S.at(e, s * .72), n = p && S.normal(e, s * .72); if (!p || cov(p)) continue; const r = L * .02; p.addScaledVector(n, -r * .3); const y = new V3(0, 1, 0), Q = new THREE.Quaternion().setFromUnitVectors(y, n), mk = (g2, h) => g2.translate(0, h, 0).applyQuaternion(Q).translate(p.x, p.y, p.z).toNonIndexed(); put(b, 'k', strip(mk(new THREE.CylinderGeometry(r * 1.25, r * 1.4, r, 10), r * .5))); put(b, 'beacon', strip(mk(new THREE.CapsuleGeometry(r * .85, r * .9, 3, 10), r * 1.5))); break; }
      if (f === 'v') pl('d', .84, .985, -.86, .86, 0); continue;
    }
    if (f === 'a') { // Argan: square white armour, dark joints, hatches and slats, thin blue light
      if (slim) { pl('l', .3, .72, -.5, .5); pl('d', .76, .785, -.95, .95, 0, {k: .6}); pl('d', .22, .245, -.95, .95, 0, {k: .6}); continue; }
      for (const e of [.8, .5, .2]) pl('d', e, e + .012, -1.0, 1.0, 0, {k: .5, b: .015}); two('l', .54, .77, .26, .7); two('m2', .24, .47, .26, .7); two('l', .24, .47, .78, 1.02); two('m2', .54, .77, .78, 1.02);
      if (two('d', .27, .42, .34, .62, 0, {k: 1.5})) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(b, 'me', plate(S, {s0: .285 + i * .032, s1: .3 + i * .032, u0: s * .38, u1: s * .58, t: t * .5, base: t * 1.45, b: .015, ns: 1}, cov));
      pl('d', .56, .74, -.14, .14); pl('l', .6, .7, -.08, .08, 0, {k: 1.6}); two('g', .56, .74, 1.1, 1.15, 0, {k: .7}); two('g', .26, .44, 1.1, 1.15, 0, {k: .7}); pl('sub', .84, .97, -.8, .8); continue;
    }
    if (dark) { if (big && !slim) { two('m2', .5, .78, .26, .8, .06); two('m', .16, .42, .3, .82, .05); two('g', .44, .47, .3, .7, .05, {k: .7}); } continue; }
    if (slim) { pl('d', .8, .95, -.85, .85, 0); pl('m2', .4, .74, -.5, .5, .03); pl('d', .1, .3, -.62, .62, .03); pl('l', .33, .355, -.8, .8, .02, {k: .7}); continue; }
    // beak, collar, shoulder plates, spine with a light slit, louvres, side strakes, side lights
    pl('d', .85, .985, -.9, .9, 0); pl('l', .815, .835, -.95, .95, .0, {k: .8});
    two('m2', .56, .785, .2, .62, .07); two('m2', .53, .74, .7, 1.05, .04); two('m2', .26, .5, .2, .62, .07); two('d', .2, .46, .7, 1.05, .04);
    if (pl('d', .3, .76, -.13, .13, 0)) for (const e of [.36, .5, .64]) put(b, 'g', plate(S, {s0: e, s1: e + .08, u0: -.045, u1: .045, t: t * .4, base: t * .95, b: .02, nu: 1, ns: 1}, cov));
    if (two('d', .08, .24, .2, .66, .07)) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) put(b, i === 1 ? 'g' : 'me', plate(S, {s0: .105 + i * .04, s1: .12 + i * .04, u0: s * .28, u1: s * .58, sweep: .07, t: t * .45, base: t * .95, b: .02, ns: 1}, cov));
    two('g', .57, .72, 1.12, 1.17, 0, {k: .7}); two('l', .1, .5, 1.12, 1.18, 0, {k: .7});
  }
  for (const [par, k] of bins) for (const [c, l] of k) { const geo = mergeGeometries(l, false); if (!geo) continue; P(par, geo, c === 'beacon' ? both.beacon() : M[c](), 0, 0, 0, 0, 0, 0, c !== 'g' && c !== 'beacon'); }
}
import {glow} from './lib.js';
const both = {beacon: () => glow(0xffb020)}, strip = g => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
// wings: sections run along x, plates between the leading and the trailing edge, both sides of the body
function wings(b, put, cov, t, M, f) {
  const tip = f === 'a' ? 'l' : 'd', mid = 'm2';
  const S = new Surf(b, 'x'), two = b.box.min.x < -.2 && b.box.max.x > .2, dark = b.mat === M.d(), T = Math.min(t * .6, .07), seg = two ? [[.03, .14], [.16, .3], [.7, .84], [.86, .97]] : b.box.min.x < 0 ? [[.05, .4], [.44, .92]] : [[.08, .56], [.6, .95]];
  for (const [a, e] of seg) { const s = (a + e) / 2, c = S.cut(s); if (!c.ok || c.w < .35) continue; const out = two ? Math.abs(s - .5) > .33 : (b.box.min.x < 0 ? s < .42 : s > .58);
    // u runs over the chord here: negative = trailing edge
    put(b, dark ? 'm2' : out ? tip : mid, plate(S, {s0: a, s1: e, u0: -.42, u1: .36, t: T, b: T, nu: 4, ns: 4, lim: .1}, cov)); put(b, dark ? 'me' : 'd', plate(S, {s0: a, s1: e, u0: -.86, u1: -.5, t: T, b: T, nu: 2, ns: 3, lim: .1}, cov)); }
}
// all catalogs: the coat goes on every unit that has a model of its own
export function coatAll(cat) { for (const e of cat) for (const f of ['a', 'v']) if (e[f]?.build && !e[f].coated) { e[f].build = coat(e.id, f, e[f].build); e[f].coated = true; } return cat; }
