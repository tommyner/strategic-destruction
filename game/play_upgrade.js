// Upgrade in place, made visible: a glowing work line climbs from the ground; below it stands the new tier, above it what is left of the old one.
import * as THREE from 'three';
import {P, toon, glow} from './lib.js';
import {paint} from './play_paint.js';
import {CutBatch, cutPatch} from './play_models.js';

// The pictures of all sites and upgrades share their draw calls: models are cut instances (ModelBank.addCut), the bars, curtains, blueprints and
// drones below are one batch each. n sites of one type cost as much as one.
const BAR = new THREE.BoxGeometry(1, 1, 1), WALL = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, true).rotateY(Math.PI / 4).translate(0, -.5, 0);
const Mt = new THREE.Matrix4(), Qi = new THREE.Quaternion(), Qd = new THREE.Quaternion(), Ed = new THREE.Euler(), Sv = new THREE.Vector3(), Pv = new THREE.Vector3(), Cv = new THREE.Color(), OLD = new THREE.Color(.8, .8, .8), NEW = new THREE.Color(1, 1, 1);
const place = (x, y, z, sx, sy, sz, q = Qi) => Mt.compose(Pv.set(x, y, z), q, Sv.set(sx, sy, sz));
// glowing square frames (four bars) with a light curtain below; scaled every frame, so they stay visible from far away
class Frames {
  constructor(scene) {
    this.bar = new CutBatch(scene, BAR, cutPatch(new THREE.MeshBasicMaterial({toneMapped: false, transparent: true, opacity: .95, depthWrite: false})));
    this.wall = new CutBatch(scene, WALL, cutPatch(new THREE.MeshBasicMaterial({toneMapped: false, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending})));
  }
  begin() { this.bar.n = this.wall.n = 0; }
  // w, d: size on the ground, th: bar thickness, drop: height of the curtain below the line, a: brightness, k: strength of the curtain
  add(x, y, z, w, d, th, drop, col, a, k) {
    Cv.set(col).multiplyScalar(a); this.bar.add(place(x, y, z + d / 2, w + th, th, th), Cv); this.bar.add(place(x, y, z - d / 2, w + th, th, th), Cv); this.bar.add(place(x + w / 2, y, z, th, th, d + th), Cv); this.bar.add(place(x - w / 2, y, z, th, th, d + th), Cv);
    if (drop > .05) this.wall.add(place(x, y, z, w, drop, d), Cv.set(col).multiplyScalar(a * k));
  }
  end() { this.bar.end(); this.wall.end(); }
  dispose() { this.bar.dispose(); this.wall.dispose(); }
}
// line drawings of many models of one type in one call, only what is above the work line
const wireMat = () => new THREE.ShaderMaterial({transparent: true, depthWrite: false, toneMapped: false,
  vertexShader: 'attribute mat4 iM; attribute vec4 iC; varying vec4 vC; varying float vY; void main(){ vec4 w = iM * vec4(position, 1.); vY = w.y - iC.w; vC = iC; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'varying vec4 vC; varying float vY; uniform float k; void main(){ if (vY < 0.) discard; gl_FragColor = vec4(vC.rgb, k);\n#include <colorspace_fragment>\n}', uniforms: {k: {value: .4}}});
class Wires {
  constructor(scene, pos, mat) { this.scene = scene; this.pos = pos; this.mat = mat; this.n = 0; this.cap = 0; this.o = null; }
  add(M, col, y) {
    if (this.n >= this.cap) { const cap = Math.max(8, this.cap * 2), g = new THREE.InstancedBufferGeometry(), a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16), c = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); if (this.o) { a.array.set(this.a.array); c.array.set(this.c.array); } this.dispose();
      a.setUsage(THREE.DynamicDrawUsage); c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('iM', a); g.setAttribute('iC', c); this.o = new THREE.LineSegments(g, this.mat); this.o.frustumCulled = false; this.scene.add(this.o); this.a = a; this.c = c; this.cap = cap; }
    const i = this.n++; M.toArray(this.a.array, i * 16); this.c.array.set([col.r, col.g, col.b, y], i * 4);
  }
  end() { if (!this.o) return; this.o.visible = this.n > 0; this.o.geometry.instanceCount = this.n; if (this.n) this.a.needsUpdate = this.c.needsUpdate = true; }
  dispose() { if (this.o) { this.scene.remove(this.o); this.o.geometry.dispose(); this.o = null; } }
}
// the sharp edges of a triangle soup (9 numbers per triangle), as pairs of points: edges with one triangle, or where two meet at more than about 38 degrees
function edgesOf(t, out) {
  const n = t.length / 9, bits = Math.max(6, Math.ceil(Math.log2(n * 3 + 1)) + 1), size = 1 << bits, mask = size - 1, head = new Int32Array(size).fill(-1), P = new Int32Array(n * 9), id = new Int32Array(n * 3), nr = new Float32Array(n * 3); let nv = 0;
  const vert = q => { const x = Math.round(t[q] * 2000), y = Math.round(t[q + 1] * 2000), z = Math.round(t[q + 2] * 2000); let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask; for (;;) { const v = head[h]; if (v < 0) { P[nv * 3] = x; P[nv * 3 + 1] = y; P[nv * 3 + 2] = z; head[h] = nv; return nv++; } if (P[v * 3] === x && P[v * 3 + 1] === y && P[v * 3 + 2] === z) return v; h = h + 1 & mask; } };
  for (let k = 0; k < n; k++) {
    const o = k * 9, ux = t[o + 3] - t[o], uy = t[o + 4] - t[o + 1], uz = t[o + 5] - t[o + 2], vx = t[o + 6] - t[o], vy = t[o + 7] - t[o + 1], vz = t[o + 8] - t[o + 2], a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx, l = Math.hypot(a, b, c) || 1;
    nr[k * 3] = a / l; nr[k * 3 + 1] = b / l; nr[k * 3 + 2] = c / l; for (let e = 0; e < 3; e++) id[k * 3 + e] = vert(o + e * 3);
  }
  const eh = new Int32Array(size * 2).fill(-1), em = size * 2 - 1, A = new Int32Array(n * 3), B = new Int32Array(n * 3), F = new Int32Array(n * 3), S = new Uint8Array(n * 3); let ne = 0; // F: first triangle, S: 0 open, 1 smooth, 2 sharp
  for (let k = 0; k < n; k++) { const i0 = id[k * 3], i1 = id[k * 3 + 1], i2 = id[k * 3 + 2]; if (i0 === i1 || i1 === i2 || i0 === i2) continue;
    for (let e = 0; e < 3; e++) { let a = id[k * 3 + e], b = id[k * 3 + (e + 1) % 3]; if (a > b) { const q = a; a = b; b = q; } let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) & em;
      for (;;) { const v = eh[h]; if (v < 0) { A[ne] = a; B[ne] = b; F[ne] = k; eh[h] = ne++; break; } if (A[v] === a && B[v] === b) { const f = F[v]; if (S[v] !== 2) S[v] = nr[f * 3] * nr[k * 3] + nr[f * 3 + 1] * nr[k * 3 + 1] + nr[f * 3 + 2] * nr[k * 3 + 2] < .788 ? 2 : 1; break; } h = h + 1 & em; } } }
  for (let v = 0; v < ne; v++) if (S[v] !== 1) for (const q of [A[v], B[v]]) out.push(P[q * 3] / 2000, P[q * 3 + 1] / 2000, P[q * 3 + 2] / 2000);
}
// all parts of a model in one: triangles for the pale body, sharp edges for the drawing. Kept with the model
function flatOf(p) {
  if (p.flat) return p.flat; const L = p.parts.filter(pt => !pt.ol), size = pt => (pt.geo.index ? pt.geo.index.count : pt.geo.attributes.position.count), tri = new Float32Array(L.reduce((a, pt) => a + size(pt), 0) * 3), seg = []; let o = 0;
  for (const pt of L) {
    const m = pt.node >= 0 ? p.rest[pt.node].elements : null, a = pt.geo.attributes.position, I = pt.geo.index, n = size(pt), o0 = o;
    for (let i = 0; i < n; i++) { const q = I ? I.getX(i) : i, x = a.getX(q), y = a.getY(q), z = a.getZ(q); if (m) { tri[o++] = m[0] * x + m[4] * y + m[8] * z + m[12]; tri[o++] = m[1] * x + m[5] * y + m[9] * z + m[13]; tri[o++] = m[2] * x + m[6] * y + m[10] * z + m[14]; } else { tri[o++] = x; tri[o++] = y; tri[o++] = z; } }
    edgesOf(tri.subarray(o0, o), seg);
  }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.BufferAttribute(tri, 3)); return p.flat = {body, seg: new THREE.Float32BufferAttribute(seg, 3)};
}
// Small construction drones that fly around the work line; their beams are drawn by play_render.js (support).
const droneGeo = {};
function drone(f) {
  const g = new THREE.Group();
  if (f === 'v') { // swept dart with an amber eye
    const D = droneGeo.v ||= {hull: new THREE.ConeGeometry(.42, 1.9, 6).rotateX(Math.PI / 2).scale(1, .55, 1), wing: fin([[0, .5], [1.35, -.7], [1.2, -1], [0, -.55]], .1), eye: new THREE.SphereGeometry(.2, 10, 8)};
    P(g, D.hull, toon(0xc63c3c)); P(g, D.wing, toon(0x34343c), .15, .05); P(g, D.wing, toon(0x34343c), -.15, .05, 0, 0, 0, Math.PI); P(g, D.eye, glow(0xffa04a), 0, -.18, .55);
  } else { // round pod between two ducted rotors
    const D = droneGeo.a ||= {hull: new THREE.SphereGeometry(.55, 14, 10).scale(1, .7, 1.2), duct: new THREE.TorusGeometry(.5, .11, 8, 18).rotateX(Math.PI / 2), arm: new THREE.CylinderGeometry(.08, .08, 1.8, 8).rotateZ(Math.PI / 2), eye: new THREE.SphereGeometry(.22, 10, 8)};
    P(g, D.arm, toon(0x2c3340), 0, .1); P(g, D.hull, toon(0x4f7fc4)); for (const x of [-1.15, 1.15]) P(g, D.duct, toon(0xd8dee6), x, .12); P(g, D.eye, glow(0x7fe6ff), 0, -.22, .5);
  }
  return g;
}
function fin(pts, h) { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); return new THREE.ExtrudeGeometry(s, {depth: h, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 1}).rotateX(-Math.PI / 2); }

export class UpgradeShow {
  constructor(scene, bank) { this.scene = scene; this.bank = bank; this.live = new Map(); this.fin = []; this.fr = new Frames(scene); this.dr = {}; }
  drones(f) { return this.dr[f] ||= (() => { const g = drone(f), L = []; g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh) { const b = new CutBatch(this.scene, o.geometry, cutPatch(o.material.clone())); b.at = o.matrixWorld.clone(); b.white = !o.material.paintRow; L.push(b); } }); return L; })(); }
  // called every frame for each visible entity that is upgrading; pos = ground position of the entity,
  // o: {fp: [w, d] in world directions (buildings), dist: camera distance, dt, busy: work is going on}
  show(e, pos, q, time, o = {}) {
    let u = this.live.get(e.id); const id = e.upgrade.to, bld = e.def.kind === 'building', col = e.f === 'v' ? 0xffa04a : 0x8ff0ff;
    if (!u || u.id !== id) { const a = this.bank.proto(e.type, e.f), b = this.bank.proto(id, e.f), n = e.def.commander || b.r > 9 ? 4 : 3; this.live.set(e.id, u = {id, a, b, col, f: e.f, drones: Array.from({length: n}, () => new THREE.Vector3()), ds: 1, spin: e.id * 1.7, y: null, pos: new THREE.Vector3()}); }
    const fa = e.fit || 1, fb = e.upgrade.fit || 1, ox = e.upgrade.ox || 0, oz = e.upgrade.oz || 0, ha = u.a.h * fa, hb = u.b.h * fb, H = Math.max(ha, hb) + 1, cut = pos.y - .5 + (H + .5) * Math.min(1, e.upgrade.p), dt = o.dt || .016; u.seen = u.shown = true; u.cut = cut; u.time = time;
    this.bank.addCut(u.b, place(pos.x, pos.y + u.b.yOff * fb, pos.z, u.b.s * fb, u.b.s * fb, u.b.s * fb, q), NEW, e.team, cut, 1);
    if (cut < pos.y + ha + .5) this.bank.addCut(u.a, place(pos.x - ox, pos.y + u.a.yOff * fa, pos.z - oz, u.a.s * fa, u.a.s * fa, u.a.s * fa, q), OLD, e.team, cut, -1);
    const w = (bld && o.fp ? o.fp[0] : u.b.r * 1.8) + 1, d = (bld && o.fp ? o.fp[1] : u.b.r * 1.8) + 1, th = Math.max(.3, (o.dist || 100) * .0032); u.w = w; u.d = d; u.pos.copy(pos);
    this.fr.add(pos.x, cut, pos.z, w, d, th, Math.min(cut - pos.y, 2 + H * .22), col, o.busy ? .8 + .2 * Math.sin(time * 7) : .45, .2);
    // drones: circle just above the line while working, wait higher up when the work has stopped
    u.spin += dt * (o.busy ? .75 : .2); const ty = cut + (o.busy ? 2.6 : 6); u.y = u.y == null ? ty : u.y + (ty - u.y) * Math.min(1, dt * 3); u.ds = Math.min(2.2, Math.max(.9, u.b.r * .11)) * Math.max(1, Math.min(1.8, (o.dist || 100) / 170)); const D = this.drones(e.f);
    u.drones.forEach((g, i) => { const a = u.spin + i / u.drones.length * Math.PI * 2, x = Math.sin(a) * (w * .62 + 2), z = Math.cos(a) * (d * .62 + 2); g.set(pos.x + x, u.y + Math.sin(time * 2.3 + i * 2) * .5, pos.z + z); Qd.setFromEuler(Ed.set(.25, Math.atan2(-x, -z), 0)); const M = place(g.x, g.y, g.z, u.ds, u.ds, u.ds, Qd); for (const b of D) b.add(Md.multiplyMatrices(M, b.at), NEW); });
  }
  // beam start under drone i
  emitter(id, i, out) { const u = this.live.get(id); if (!u) return out; const g = u.drones[i % u.drones.length]; return out.copy(g).setY(g.y - .3 * u.ds); }
  // drop what no longer upgrades; a finished one leaves a short flash of light behind
  end(sim, time = 0) {
    for (const [id, u] of this.live) { const e = sim.get(id); if (!e?.upgrade) { if (e && e.type === u.id && u.shown) this.fin.push({t: time, col: u.col, w: u.w, d: u.d, x: u.pos.x, y: u.pos.y, z: u.pos.z, h: u.b.h * (e.fit || 1), k: e.def.factory || e.def.kind === 'unit' ? 1 : .3}); this.live.delete(id); } else if (!u.seen) u.shown = false; u.seen = false; }
    this.fin = this.fin.filter(q => { const k = (time - q.t) / .9; if (k >= 1 || k < 0) return false; const s = 1 + .35 * k * (2 - k), h = q.h * (1 + .5 * k); this.fr.add(q.x, q.y + h, q.z, q.w * s, q.d * s, .5 * (1 - k) + .1, h, q.col, (1 - k) * (1 - k) * q.k, .5); return true; });
    this.fr.end(); this.fr.begin(); for (const f in this.dr) for (const b of this.dr[f]) { b.end(); b.n = 0; }
  }
  dispose() { this.fr.dispose(); for (const f in this.dr) for (const b of this.dr[f]) b.dispose(); this.dr = {}; this.live.clear(); this.fin = []; }
}
const Md = new THREE.Matrix4();

// Construction: the finished model rises from the ground up to the work line, above it stands its blueprint
export class BuildShow {
  constructor(scene, bank) { this.scene = scene; this.bank = bank; this.live = new Map(); this.fr = new Frames(scene); this.sets = new Map(); this.wm = wireMat(); this.gm = cutPatch(new THREE.MeshBasicMaterial({transparent: true, opacity: .1, depthWrite: false, toneMapped: false})); }
  warm(id, f) { flatOf(this.bank.proto(id, f)); } // the drawing of a model takes some milliseconds: made ahead, so the first site of a kind does not stutter
  show(e, pos, q, time, o = {}) {
    let u = this.live.get(e.id); const b = u?.b || this.bank.proto(e.type, e.f); if (!u) this.live.set(e.id, u = {b, w: e.def.kind === 'building' ? Math.max(e.def.size || 4, 3) * .5 : b.r * .8, col: e.f === 'v' ? 0xffa04a : 0x8ff0ff});
    let S = this.sets.get(b.key); if (!S) { const F = flatOf(b); this.sets.set(b.key, S = {g: new CutBatch(this.scene, F.body, this.gm), w: new Wires(this.scene, F.seg, this.wm)}); }
    const bs = b.s * (e.fit || 1), yo = b.yOff * (e.fit || 1), y0 = pos.y + yo + b.box.min.y * bs, y1 = pos.y + yo + b.box.max.y * bs, lo = e.def.kind === 'building' ? Math.max(y0, pos.y - .6) : y0, cut = lo + (y1 - lo + .1) * Math.min(1, e.built);
    const M = place(pos.x, pos.y + yo, pos.z, bs, bs, bs, q); this.bank.addCut(b, M, NEW, e.team, cut, 1); Cv.set(paint.bright(e.team)); S.g.add(M, Cv, cut, -1); S.w.add(M, Cv, cut);
    const fw = o.fp ? o.fp[0] : u.w * 2, fd = o.fp ? o.fp[1] : u.w * 2; this.fr.add(pos.x, cut, pos.z, fw, fd, Math.max(.16, (o.dist || 100) * .0018), Math.min(1.6, Math.max(0, cut - pos.y)), u.col, o.busy === false ? .5 : .8 + .2 * Math.sin(time * 7), .1);
    this.wm.uniforms.k.value = .36 + .1 * Math.sin(time * 3); u.cut = cut; return true;
  }
  end(sim) { for (const id of this.live.keys()) { const e = sim.get(id); if (!e || e.built >= 1) this.live.delete(id); } this.fr.end(); this.fr.begin(); for (const S of this.sets.values()) { S.g.end(); S.g.n = 0; S.w.end(); S.w.n = 0; } }
  dispose() { this.fr.dispose(); for (const S of this.sets.values()) { S.g.dispose(); S.w.dispose(); } this.sets.clear(); this.live.clear(); }
}
