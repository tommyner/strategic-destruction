// What is under the pointer. One answer for the click, the cursor sign and the highlight: the triangles that are drawn, in the pose, size and place of the
// picture on screen (r.body, r.pst and the camera of the last frame), nearest to the camera first and never through a hill. Only when nothing is hit, the nearest within a few pixels.
import * as THREE from 'three';
const V3 = THREE.Vector3, M4 = THREE.Matrix4, W = new M4(), I = new M4(), VP = new M4(), C = new V3(), c2 = new V3(), O = new V3(), D = new V3(), Q = new THREE.Quaternion(), P0 = new V3(), S0 = new V3(), E1 = 1e-7;
let SX = new Float32Array(4096), SY = new Float32Array(4096), SW = new Float32Array(4096);
const scaleOf = m => { const e = m.elements; return Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); };
// nearest triangle along a ray in the space of the geometry; good(x, y, z): does this point count (models that are cut off while they grow)
function rayGeo(g, o, d, good) {
  const p = g.attributes.position, a = p.array, st = p.isInterleavedBufferAttribute ? p.data.stride : 3, x = g.index?.array, n = x ? x.length : p.count, ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z; let best = Infinity;
  for (let i = 0; i < n; i += 3) {
    const A = (x ? x[i] : i) * st, B = (x ? x[i + 1] : i + 1) * st, K = (x ? x[i + 2] : i + 2) * st, ax = a[A], ay = a[A + 1], az = a[A + 2], ux = a[B] - ax, uy = a[B + 1] - ay, uz = a[B + 2] - az, vx = a[K] - ax, vy = a[K + 1] - ay, vz = a[K + 2] - az;
    const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (det === 0) continue; const f = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * f; if (u < -E1 || u > 1 + E1) continue;
    const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (dx * qx + dy * qy + dz * qz) * f; if (v < -E1 || u + v > 1 + E1) continue; const t = (vx * qx + vy * qy + vz * qz) * f; if (t > 0 && t < best && (!good || good(ox + dx * t, oy + dy * t, oz + dz * t))) best = t;
  }
  return best;
}
const seg = (x, y, ax, ay, bx, by) => { const ux = bx - ax, uy = by - ay, L = ux * ux + uy * uy, u = L ? Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / L)) : 0, dx = x - ax - ux * u, dy = y - ay - uy * u; return dx * dx + dy * dy; };
export class Picker {
  constructor(input) { this.i = input; this.ray = new THREE.Ray(); this.key = ''; this.memo = new Map(); }
  // the drawn models of something: [{p, m: matrix, n: node matrices, cut, sg}]. While it is built or upgraded the models are cut at a height
  shapes(e, r) {
    const b = this.i.view.bank, p = b.proto(e.type, e.f), foot = r.foot;
    if (foot && r.footN === this.i.view.fN) {
      r.body.decompose(P0, Q, S0); const at = (q, x, z, fit) => new M4().compose(new V3(x, foot.y + q.yOff * fit, z), Q, S0.setScalar(q.s * fit)), fa = e.fit || 1;
      if (e.upgrade) { const u = this.i.view.ups.live.get(e.id); if (u) return [{p: u.b, m: at(u.b, foot.x, foot.z, e.upgrade.fit || 1), n: u.b.rest, cut: u.cut, sg: 1}, {p: u.a, m: at(u.a, foot.x - (e.upgrade.ox || 0), foot.z - (e.upgrade.oz || 0), fa), n: u.a.rest, cut: u.cut, sg: -1}]; }
      else if (e.built < 1) return [{p, m: at(p, foot.x, foot.z, fa), n: p.rest}];
    }
    return [{p, m: r.body, n: r.pst ? b.pose(p, r.pst) : p.rest}];
  }
  hit(L) { // distance along the ray, in metres
    const o = this.ray.origin, d = this.ray.direction; let best = Infinity;
    for (const q of L) for (const t of q.p.parts) {
      if (t.ol) continue; W.copy(q.m); if (t.node >= 0) W.multiply(q.n[t.node]); const s = t.geo.boundingSphere; C.copy(s.center).applyMatrix4(W); const R = s.radius * scaleOf(W); if (this.ray.distanceSqToPoint(C) > R * R * 1.02) continue;
      I.copy(W).invert(); O.copy(o).applyMatrix4(I); D.copy(d).transformDirection(I); const el = I.elements, k = Math.hypot(el[0] * d.x + el[4] * d.y + el[8] * d.z, el[1] * d.x + el[5] * d.y + el[9] * d.z, el[2] * d.x + el[6] * d.y + el[10] * d.z), we = W.elements; // k: lengths of the model for one metre
      const h = rayGeo(t.geo, O, D, q.cut === undefined ? null : (x, y, z) => (q.cut - (we[1] * x + we[5] * y + we[9] * z + we[13])) * q.sg >= 0) / k; if (h < best) best = h;
    } return best;
  }
  // how far the drawn shape is from the pointer, in pixels; more than lim: Infinity
  gap(L, x, y, lim) {
    const w = this.w / 2, h = this.h / 2; let best = lim * lim;
    for (const q of L) for (const t of q.p.parts) {
      if (t.ol) continue; W.copy(q.m); if (t.node >= 0) W.multiply(q.n[t.node]); const c = this.disc(C.copy(t.geo.boundingSphere.center).applyMatrix4(W), t.geo.boundingSphere.radius * scaleOf(W)); if (!c || Math.hypot(c[0] - x, c[1] - y) - c[2] > Math.sqrt(best)) continue;
      const e = I.multiplyMatrices(VP, W).elements, g = t.geo, p = g.attributes.position, a = p.array, st = p.isInterleavedBufferAttribute ? p.data.stride : 3, n = p.count, ix = g.index?.array, m = ix ? ix.length : n, step = 3 * Math.max(1, Math.ceil(m / 6000)); if (n > SX.length) { SX = new Float32Array(n * 2); SY = new Float32Array(n * 2); SW = new Float32Array(n * 2); }
      for (let i = 0, j = 0; i < n; i++, j += st) { const X = a[j], Y = a[j + 1], Z = a[j + 2], u = e[3] * X + e[7] * Y + e[11] * Z + e[15]; SW[i] = u; SX[i] = ((e[0] * X + e[4] * Y + e[8] * Z + e[12]) / u + 1) * w; SY[i] = (1 - (e[1] * X + e[5] * Y + e[9] * Z + e[13]) / u) * h; }
      for (let i = 0; i < m; i += step) { const A = ix ? ix[i] : i, B = ix ? ix[i + 1] : i + 1, K = ix ? ix[i + 2] : i + 2; if (SW[A] <= 0 || SW[B] <= 0 || SW[K] <= 0) continue; best = Math.min(best, seg(x, y, SX[A], SY[A], SX[B], SY[B]), seg(x, y, SX[B], SY[B], SX[K], SY[K]), seg(x, y, SX[K], SY[K], SX[A], SY[A])); }
    } return best < lim * lim ? Math.sqrt(best) : Infinity;
  }
  disc(c, R) { const e = VP.elements, u = e[3] * c.x + e[7] * c.y + e[11] * c.z + e[15]; if (u <= .1) return u > -R ? [0, 0, 1e5] : null; return [((e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12]) / u + 1) * this.w / 2, (1 - (e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13]) / u) * this.h / 2, R / Math.max(.1, u - R) * this.focal * 1.05]; } // circle on the screen around a ball
  // where the line of sight meets the ground (not the water: what is under it can be seen), at most max metres away
  ground(o, d, max) {
    const s = this.i.sim; let t = 0, was = 0; for (let i = 0; i < 900 && t < max; i++) { const y = o.y + d.y * t - s.ground(o.x + d.x * t, o.z + d.z * t); if (y <= 0) { let a = was, b = t; for (let j = 0; j < 10; j++) { const m = (a + b) / 2; if (o.y + d.y * m <= s.ground(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return b; } was = t; t += Math.max(1, Math.min(t * .008, 5), d.y < 0 ? y * .25 : 0); } return Infinity;
  }
  aim(px, py) { const i = this.i, cam = i.camera, H = i.overlay.clientHeight || 1; this.w = i.overlay.clientWidth || 1; this.h = H; this.focal = H / 2 / Math.tan(cam.fov * Math.PI / 360); VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.ray.copy(i.aimRay(px, py).ray); }
  find(px, py, ctx, want) {
    const i = this.i, V = i.view, k = `${V.fN}|${px}|${py}|${i.sim.tick}|${i.place ? 1 : 0}${i.mode}|${V.selected.size}`, id = ctx + (want ? '+' : ''); if (k !== this.key || this.selRef !== V.selected) { this.key = k; this.selRef = V.selected; this.memo.clear(); } // asked several times for one picture
    if (!want && this.memo.has(id)) return i.sim.get(this.memo.get(id)) || null; const e = this.look(px, py, ctx, want); if (!want) this.memo.set(id, e?.id || 0); return e;
  }
  look(px, py, ctx, want) {
    const e = this.under(px, py, ctx, want); if (e || !this.holes.length) return e; const o = this.ray.origin, d = this.ray.direction, t = this.ground(o, d, 5000); if (t === Infinity) return null; // through an opening in a building onto the ground inside its walls: the building
    const x = o.x + d.x * t, z = o.z + d.z * t, s = this.i.sim; return this.holes.find(b => { const [w, l] = s.fp(b); return Math.abs(x - b.x) * 2 < w && Math.abs(z - b.z) * 2 < l; }) || null;
  }
  under(px, py, ctx, want) {
    const i = this.i, V = i.view, s = i.sim, dpr = i.overlay.width / Math.max(1, i.overlay.clientWidth), smart = ctx === 'smart', atk = smart || ctx === 'foe', sel = i.sel().filter(e => e.team === i.team), guns = atk ? i.hint.guns() : null, silo = sel.some(e => e.def.silo && e.def.kind === 'building'), helper = smart && sel.some(e => e.def.builder);
    const kinds = guns && [...new Map(guns.map(e => [e.type, e])).values()].slice(0, 12), hits = new Map(), canHit = e => { const k = e.type + e.layer; if (!hits.has(k)) hits.set(k, silo || kinds.some(g => s.aimState(g, e) !== 'no')); return hits.get(k); };
    this.aim(px, py); const o = this.ray.origin, d = this.ray.direction, on = [], near = [], blips = []; let far = 0; this.holes = [];
    for (const [id, p] of V.screen) {
      if (p.blip && (!atk || !p.on)) continue; let e = s.get(id); if (!e) continue; const own = ctx === 'sel' ? e.team === i.team : i.pal(e), unit = e.def.kind === 'unit';
      if (ctx === 'own' ? !own : ctx === 'foe' && own) continue; if (smart && !own && !guns.length && !silo) continue; // nothing to attack with: the click is meant for the ground
      if (p.blip) { const v = Math.hypot(px - p.gx / dpr, py - p.gy / dpr); if (v < 24 && canHit(e)) blips.push([v, e]); continue; }
      const r = V.rs.get(id); if (!r?.body || r.bf !== V.fN || !r.drawn) continue; const baby = unit && e.built < 1; if (baby && !(e = s.list.find(q => q.alive && q.prod === id))) continue; // still in the hands of its factory: the click is for the factory
      const m = V.bank.proto(baby ? s.get(id).type : e.type, e.f), big = e.upgrade ? 1.5 : 1.15, c = this.disc(C.copy(m.box.getCenter(c2)).applyMatrix4(r.body), m.box.getSize(c2).length() / 2 * scaleOf(r.body) * big); if (!c) continue;
      const wide = ctx === 'sel' ? 8 : ctx === 'own' ? 12 : ctx === 'force' ? 10 : own ? 1 : 18, tol = (unit ? wide + Math.max(0, 9 - c[2]) * .5 : 3) + (id === V.hover && unit ? 3 : 0), v = Math.hypot(c[0] - px, c[1] - py) - c[2]; if (v > tol + 60) continue;
      const it = {e, r, own, unit, tol, id, c, v, L: null}; if (v <= 0) { const t = this.hit(this.shapes(baby ? s.get(id) : e, r)); if (t < Infinity) { on.push([t, it]); far = Math.max(far, t); } } if (!baby) near.push(it); if (!unit && v <= 0 && (!atk || own || canHit(e)) && (!want || want(e))) this.holes.push(e);
    }
    if (on.length) { // a hill in front hides it; a metre and a half, because the drawn ground is coarser far away
      const g = this.ground(o, d, far), l = on.filter(q => q[0] <= g + 1.5 + q[0] * .004).sort((a, b) => a[0] - b[0]); let q = want && l.find(q => want(q[1].e)); if (!q && want && l.length) { const n = this.close(near.filter(q => want(q.e)), px, py, 4); if (n) return n; }
      if (!q && smart && l.length > 1) q = l.find(q => !V.selected.has(q[1].e.id)); q ||= l[0]; if (q) return q[1].e; // those that get the order do not cover its target
    }
    const foes = atk ? near.filter(q => !q.own && canHit(q.e)) : null, bl = blips.sort((a, b) => a[0] - b[0])[0]; if (foes) { const n = this.close(foes, px, py, helper ? 4 : 99); if (n) return n; if (bl) return bl[1]; return smart ? this.close(near.filter(q => q.own), px, py, 99) : null; }
    return (want && this.close(near.filter(q => want(q.e)), px, py, 99)) || this.close(near, px, py, 99);
  }
  // nothing is right under the pointer: the closest shape, each within its own tolerance
  close(L, px, py, max) {
    const i = this.i, V = i.view, o = this.ray.origin; let best = null, bs = Infinity;
    for (const q of L) {
      const tol = Math.min(q.tol, max), e = q.e; let g = q.v <= tol && q.v < bs ? this.gap(this.shapes(e, q.r), px, py, tol + .01) : Infinity;
      if (g === Infinity && q.unit && e.px !== undefined && tol > 4) { // the eye and the hand are a moment late: where it was a sixth of a second ago still counts, which matters at high game speed
        const k = 20 * (V.rate || 1) / 6, vx = (e.x - e.px) * k, vz = (e.z - e.pz) * k; if (Math.hypot(vx, vz) > .5) { const el = q.r.body.elements, a = this.disc(C.set(el[12], el[13], el[14]), 1), b = this.disc(C.set(el[12] - vx, el[13], el[14] - vz), 1); if (a && b) { const v = Math.sqrt(seg(px, py, a[0], a[1], b[0], b[1])); if (v <= tol) g = v + tol; } } }
      if (g === Infinity) continue; const s = g - (q.id === V.hover ? .7 : 0); if (s >= bs) continue;
      C.copy(V.bank.proto(e.type, e.f).box.getCenter(c2)).applyMatrix4(q.r.body); c2.copy(C).sub(o); const dist = c2.length(), top = C.y; c2.divideScalar(dist); if (this.ground(o, c2, dist) < dist - Math.max(2, (top - V.sim.ground(C.x, C.z)) * 1.5) - dist * .004) continue; // behind a hill
      bs = s; best = e;
    } return best;
  }
  // trees and wrecks: the wreck that is drawn there, a tree by its trunk and crown, then whatever lies at the place on the ground
  feature(px, py, g) {
    const i = this.i, V = i.view, s = i.sim; this.aim(px, py); const o = this.ray.origin, d = this.ray.direction; let best = null, bt = Infinity;
    for (const f of s.features.values()) {
      if (f.from > s.t) continue; C.set(f.x, f.y ?? 0, f.z).sub(o); const t = C.dot(d); if (t < 0 || t > bt + 30 || C.lengthSq() - t * t > 900) continue; const m = V.wreckM?.get(f.id); let q = Infinity;
      if (m) q = this.hit([{p: V.bank.proto(f.src, f.f), m, n: V.bank.proto(f.src, f.f).rest}]); else if (f.kind === 'tree') { const R = Math.max(1.2, (f.r || 3) * .6), H = 7 * (f.s || 1); for (let h = R; h <= H; h += R) { C.set(f.x, (f.y ?? 0) + h, f.z); if (this.ray.distanceSqToPoint(C) < R * R) q = Math.min(q, C.sub(o).dot(d)); } }
      if (q < bt) { bt = q; best = f; }
    }
    if (best && bt <= this.ground(o, d, bt) + 2) return best; best = null; if (!g) return null; let bd = 1e9; for (const f of s.features.values()) { if (f.from > s.t) continue; const v = Math.hypot(f.x - g.x, f.z - g.z); if (v < (f.r || 4) + 4 && v < bd) { bd = v; best = f; } } return best;
  }
}
