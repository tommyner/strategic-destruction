// Pictures of the spy satellites (where they are: play_orbit.js): the spacecraft high over the map, the sight pyramid down to the strip it looks at,
// the frame and scan line on the ground, the ground tracks, and the same on the minimap. Drawing only. Everything fades, nothing jumps.
import * as THREE from 'three';
import {satAt, satCount, satLink} from './play_orbit.js';
const H = 230, MAX = 12, M = 32, FADE = 1.3, V = new THREE.Vector3(), L = new THREE.Vector3(), Q0 = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);
const sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, hue = '150,225,255';

// ---------- the spacecraft: one mesh with painted light for the body, one for the telescope ----------
class Mould {
  constructor() { this.p = []; this.c = []; this.m = new THREE.Matrix4(); this.e = new THREE.Euler(); this.q = new THREE.Quaternion(); }
  add(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, col = new THREE.Color(hex), v = new THREE.Vector3(), n = new THREE.Vector3(); this.q.setFromEuler(this.e.set(rx, ry, rz)); this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(1, 1, 1));
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(this.m); n.fromBufferAttribute(N, i).applyQuaternion(this.q); this.p.push(v.x, v.y, v.z); const k = .5 + .5 * Math.max(0, n.x * .35 + n.y * .8 + n.z * .48) + .1 * Math.max(0, -n.y); this.c.push(col.r * k, col.g * k, col.b * k); }
    geo.dispose(); if (g !== geo) g.dispose(); return this;
  }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return new THREE.Mesh(g, mat); }
}
const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open), ring = (r, t) => new THREE.TorusGeometry(r, t, 6, 24);
// a: Argan, square blue wings; v: Cavex, tapered crimson wings with gold
const LOOK = {a: {foil: 0xe0a83c, deck: 0xeef2f6, cell: [0x2b62c4, 0x2454ad], rim: 0xc9d3dc, trim: 0x46d4e8, taper: 0}, v: {foil: 0x3a3440, deck: 0xe6dccb, cell: [0xa3263c, 0x861d33], rim: 0xdcab48, trim: 0xffb347, taper: .17}};
function craft(f, mat) {
  const c = LOOK[f] || LOOK.a, b = new Mould(), t = new Mould(), g = new THREE.Group(), eye = new THREE.Group();
  b.add(cyl(3.1, 3.4, 6.4, 8), c.foil, 0, 0, 0, 0, Math.PI / 8).add(cyl(3.5, 3.5, .7, 8), c.deck, 0, 3.3, 0, 0, Math.PI / 8).add(cyl(3.6, 3.3, .6, 8), c.deck, 0, -3.1, 0, 0, Math.PI / 8);
  for (const s of [-1, 1]) b.add(box(3.6, 4.2, .3), c.deck, 0, 0, s * 3.25).add(box(2.6, .5, .4), c.trim, 0, 1.1, s * 3.3).add(cyl(.45, .45, 2.2, 8), 0x2a3038, s * 1.7, 4.4, -1.9, -.5, 0, s * .3); // radiators, star trackers
  b.add(new THREE.LatheGeometry([[0, 0], [1, .12], [1.9, .45], [2.7, 1.05], [2.8, 1.05], [2, .3], [1, -.08], [0, -.2]].map(q => new THREE.Vector2(...q)), 24), 0xf4f7fa, 0, 4.7, .7, .35).add(cyl(.12, .12, 2.4, 6), c.rim, 0, 5.9, 1.1, .35).add(cyl(.42, .3, .6, 10), c.trim, 0, 7, 1.5, .35).add(cyl(.5, .7, 1.2, 10), 0x59636e, 0, 4.1, .5);
  for (const s of [-1, 1]) { // wings: a yoke and three panels with cells, on both faces
    b.add(cyl(.28, .28, 4, 8), c.rim, s * 5, 0, 0, 0, 0, Math.PI / 2).add(box(.3, .3, 5.2), c.rim, s * 6.9, 0, 0); for (const z of [-1, 1]) b.add(box(3.3, .22, .22), c.rim, s * 5.6, 0, z * 1.35, 0, -s * z * .75);
    for (let i = 0; i < 3; i++) { const w = 5.3, x = s * (7.2 + w / 2 + i * (w + .35)), d = 8 * (1 - c.taper * i); b.add(box(w, .22, d), c.rim, x); for (let j = 0; j < 2; j++) for (let k = 0; k < 4; k++) b.add(box(w / 2 - .3, .34, d / 4 - .24), c.cell[(i + j + k) & 1], x + (j - .5) * (w / 2 - .06), 0, (k - 1.5) * (d / 4 - .06)); if (i < 2) b.add(cyl(.2, .2, d * .8, 6), 0x59636e, x + s * (w / 2 + .17), 0, 0, Math.PI / 2); }
    b.add(box(.5, .5, 1.2), c.trim, s * 24.3);
  }
  t.add(new THREE.SphereGeometry(2.1, 18, 12), 0x59636e).add(cyl(1.9, 1.9, 5.4, 20), c.deck, 0, -3.4).add(cyl(2, 2.35, 1.8, 20, true), 0x20262e, 0, -6.9).add(ring(1.95, .16), c.trim, 0, -5.9, 0, Math.PI / 2).add(ring(2.35, .14), c.rim, 0, -7.8, 0, Math.PI / 2).add(cyl(1.7, 1.7, .2, 20), 0x7fe6ff, 0, -6.4);
  eye.position.y = -3.6; eye.add(t.mesh(mat)); g.add(b.mesh(mat), eye); g.eye = eye; return g;
}

// ---------- outline on the ground, m points: a strip of the track, or the circle a turned camera sees ----------
function foot(q, i, m, out) {
  if (q.mode === 'stare') { const a = i / m * Math.PI * 2; out.x = q.tx + Math.sin(a) * q.r; out.z = q.tz + Math.cos(a) * q.r; return out; }
  const s = Math.floor(i / m * 4) % 4, u = i / m * 4 - s, [a, b] = [[-1 + 2 * u, -1], [1, -1 + 2 * u], [1 - 2 * u, 1], [-1, 1 - 2 * u]][s], l = q.line; out.x = q.x + l.ax * a * q.hw + l.dx * b * q.hd; out.z = q.z + l.az * a * q.hw + l.dz * b * q.hd; return out;
}

export class Sats {
  constructor(scene) { this.g = new THREE.Group(); this.g.renderOrder = 5; scene.add(this.g); this.live = new Map(); this.free = []; this.list = []; this.kinds = new Set(); }
  obj(f) {
    const i = this.free.findIndex(o => o.f === f); if (i >= 0) return this.free.splice(i, 1)[0];
    const mat = new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, side: THREE.DoubleSide, fog: false, toneMapped: false}), sat = craft(f, mat), geo = new THREE.BufferGeometry(), n = M + 1, ix = []; for (let k = 0; k < M; k++) ix.push(0, 1 + k, 1 + (k + 1) % M); ix.push(n, n + 1, n + 2);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 3) * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array((n + 3) * 4), 4)); geo.setIndex(ix);
    const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false})); beam.frustumCulled = false;
    const o = {f, sat, mat, beam, g: new THREE.Group()}; o.g.add(sat, beam); this.g.add(o.g); return o;
  }
  // t: game time of the picture, dt: game seconds since the last one
  update(sim, team, t, dt, cam) {
    const list = this.list = []; this.t = t; if (!(dt > 0)) dt = 0; dt = Math.min(dt, .5);
    for (const e of sim.list) if (e.def.sweep && e.alive && e.built >= 1 && sim.ally(e.team, team)) for (let k = 0; k < satCount(e); k++) {
      const a = satAt(sim, e, k, t), S = sim.w.size, link = satLink(sim, e), d = e.def.sweep, scan = a.mode === 'come' || a.mode === 'stare'; a.id = e.id; a.f = e.f; a.link = link; a.hw = d.width / 2; a.hd = d.depth / 2; a.size = S; a.a = 0; a.see = 0; list.push(a); if (a.mode === 'gap') continue;
      a.key = `${e.id}:${k}:${scan ? 's' + e.scanA.t0 : a.line.i}`; const o = Math.max(0, Math.abs(a.x - sim.w.x0 - S / 2) - S / 2, Math.abs(a.z - sim.w.z0 - S / 2) - S / 2);
      if (scan) { const A = e.scanA; a.left = A.end - t; a.wait = A.arr - t; a.full = e.def.scan.radius; a.a = sm((t - A.t0) / Math.max(1, A.arr - A.t0) * 1.2); a.see = a.mode === 'stare' && link ? sm((t - A.arr) / .7) * sm(a.left / .7) : 0; }
      else { a.a = sm((230 - o) / 210) * sm((t - a.line.t0) / .8) * sm((a.line.t0 + d.pass - t) / .8); a.see = a.over && link ? sm((t - a.line.in) / .5) * sm((a.line.out - t) / .5) : 0; }
    }
    // a satellite that is called away, or whose station is gone, fades while it flies on
    for (const a of list) if (a.key) { let o = this.live.get(a.key); if (!o) { if (this.live.size >= MAX) continue; this.live.set(a.key, o = this.obj(a.f)); o.new = true; o.in = 0; } o.q = a; o.gone = 0; o.in = Math.min(1, o.in + dt / .8); a.a *= o.in; a.see *= o.in; }
    const now = new Set(list.map(a => a.key));
    for (const [key, o] of this.live) { if (now.has(key)) continue; o.gone += dt / FADE; if (o.gone >= 1 || dt === 0 && o.q.a < .02) { o.g.visible = false; this.live.delete(key); this.free.push(o); continue; } const p = o.last || o.q, q = {...p, x: p.x + p.line.dx * p.v * dt, z: p.z + p.line.dz * p.v * dt, a: (o.a0 ?? p.a) * (1 - sm(o.gone)), see: (o.s0 ?? p.see) * Math.max(0, 1 - o.gone * 2), ghost: true}; o.a0 ??= p.a; o.s0 ??= p.see; o.q = o.last = q; list.push(q); }
    for (const [key, o] of this.live) { if (now.has(key)) { o.last = o.q; o.a0 = o.s0 = undefined; } this.pose(sim, o, dt, cam); }
    return list;
  }
  pose(sim, o, dt, cam) {
    const q = o.q, g = o.sat, l = q.line, y = H; g.position.set(q.x, y, q.z); g.rotation.set(0, Math.atan2(l.dx, l.dz), 0); g.updateMatrixWorld();
    // the telescope turns to the target, the body leans a little with it
    const near = sm((cam.distanceTo(g.position) - 90) / 130), a = q.a * near, scan = q.tx !== undefined; if (scan) L.set(q.tx, sim.surf(q.tx, q.tz), q.tz); else L.set(q.x, 0, q.z);
    V.copy(L); g.worldToLocal(V); V.sub(g.eye.position).normalize(); if (V.y > -.25) { V.y = -.25; V.normalize(); } Q0.setFromUnitVectors(DOWN, V); if (o.new) { g.eye.quaternion.identity(); o.lean = 0; o.new = false; } g.eye.quaternion.slerp(Q0, 1 - Math.exp(-dt * 4));
    o.lean += ((scan ? Math.atan2(V.z, -V.y) * -.3 : 0) - o.lean) * (1 - Math.exp(-dt * 3)); g.rotation.x = 0; g.rotateX(o.lean); g.updateMatrixWorld();
    o.g.visible = a > .01; if (!o.g.visible) return; o.mat.opacity = a; o.mat.depthWrite = a > .5; g.visible = true;
    // sight pyramid: brightest at the lens, gone at the ground; it stays out of the way when the camera is below or inside it
    const k = q.see * a * sm((cam.y - 150) / 190); o.beam.visible = k > .01; if (!o.beam.visible) return; const P = o.beam.geometry.attributes.position, C = o.beam.geometry.attributes.color, n = M + 1; V.set(0, -7.5, 0).applyMatrix4(g.eye.matrixWorld); const c = (i, v) => C.setXYZW(i, .62, .9, 1, v);
    P.setXYZ(0, V.x, V.y, V.z); c(0, .13 * k); for (let i = 0; i < M; i++) { foot(q, i, M, L); P.setXYZ(1 + i, L.x, sim.surf(L.x, L.z) + 1, L.z); c(1 + i, .01 * k); }
    const [A, B] = scanLine(q, this.t); P.setXYZ(n, V.x, V.y, V.z); P.setXYZ(n + 1, A.x, sim.surf(A.x, A.z) + 1, A.z); P.setXYZ(n + 2, B.x, sim.surf(B.x, B.z) + 1, B.z); c(n, .15 * k); c(n + 1, .035 * k); c(n + 2, .035 * k); P.needsUpdate = C.needsUpdate = true;
  }
  // on the overlay of the view
  draw(view) {
    const c = view.ctx, W = view.overlay.width, h = view.overlay.height, s = view.sim, dpr = W / Math.max(1, view.overlay.clientWidth), t = this.t;
    const pr = (x, z) => { V.set(x, s.surf(x, z) + 1, z).project(view.camera); return V.z > 1 ? null : [(V.x * .5 + .5) * W, (-V.y * .5 + .5) * h]; };
    const way = (pts, al, w, dash) => { if (al < .015) return; c.strokeStyle = `rgba(${hue},${al.toFixed(3)})`; c.lineWidth = w * dpr; c.setLineDash(dash ? dash.map(v => v * dpr) : []); c.beginPath(); let on = false; for (const [x, z] of pts) { const p = pr(x, z); if (p) on ? c.lineTo(...p) : c.moveTo(...p); on = !!p; } c.stroke(); c.setLineDash([]); };
    const seg = (l, a, b, al, w, dash) => { const n = Math.max(1, Math.ceil((b - a) / 45)), p = []; if (!(b > a)) return; for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; p.push([l.x + l.dx * u, l.z + l.dz * u]); } way(p, al, w, dash); };
    const arrow = (l, u, r, al) => { const x = l.x + l.dx * u, z = l.z + l.dz * u; way([[x - l.dx * r + l.dz * r * .55, z - l.dz * r - l.dx * r * .55], [x, z], [x - l.dx * r - l.dz * r * .55, z - l.dz * r + l.dx * r * .55]], al, 1.5); };
    c.lineJoin = 'round'; const P = {x: 0, z: 0};
    for (const q of this.list) {
      const sel = view.selected.has(q.id), l = q.line, pick = sel ? 1 : .6;
      if (q.next && !q.ghost && q.mode !== 'come' && q.mode !== 'stare') { const n = q.next, w = n.in - t, al = (q.mode === 'gap' || w < 0 ? sm((8 - w) / 3) * .2 : 0) + (sel ? .1 : 0); if (n !== l || q.mode === 'gap') { seg(n, n.lo, n.hi, al * pick, 1, [3, 9]); arrow(n, n.hi - 14, 20, al * pick * 1.3); } }
      if (q.mode === 'gap') continue; const at = q.a * (q.ghost ? .8 : 1);
      if (q.tx === undefined) { const u = Math.max(l.lo, Math.min(l.hi, q.s)); seg(l, l.lo, u, .13 * at * pick, 1, [5, 7]); seg(l, u, l.hi, .42 * at * pick, 1.2, [7, 6]); arrow(l, l.hi - 14, 22, .55 * at * pick); }
      else { const R = q.full * 1.7; seg(l, Math.max(-R, q.s), R, .36 * at, 1.2, [7, 6]); arrow(l, R, 20, .5 * at); }
      if (q.mode === 'come' && !q.ghost) { // a frame closes in on the place
        const r = q.full * (1 + .7 * sm(q.wait / 5)); corners(l, q.tx, q.tz, r * .8, r * .8, r * .22).forEach(p => way(p, .75 * at, 1.8)); view.label(q.tx, q.tz, `Satellite arrives in ${Math.max(1, Math.ceil(q.wait - .01))} s`, '#bfeeff', 4); continue; }
      const k = q.see; if (k < .02) continue; const o = []; for (let i = 0; i <= 64; i++) { foot(q, i % 64, 64, P); o.push([P.x, P.z]); }
      if (q.mode === 'stare') { way(o, .7 * k, 1.5); corners(l, q.tx, q.tz, q.r * .8, q.r * .8, q.r * .2).forEach(p => way(p, .6 * k, 1.8)); if (!q.ghost) view.label(q.tx, q.tz, `Camera on target, ${Math.max(1, Math.ceil(q.left - .01))} s`, '#bfeeff', 4); }
      else { way(o, .2 * k, 1); corners(l, q.x, q.z, q.hw, q.hd, 34).forEach(p => way(p, .7 * k, 1.6)); }
      const [A, B] = scanLine(q, t), p = []; for (let i = 0; i <= 12; i++) p.push([A.x + (B.x - A.x) * i / 12, A.z + (B.z - A.z) * i / 12]); way(p, .5 * k, 1.3);
    }
  }
  // on the minimap: X, Z map metres to pixels, m pixels per metre, u line scale
  mini(c, X, Z, m, u, selected) {
    const P = {x: 0, z: 0}, t = this.t, seg = (l, a, b, al, dash) => { if (al < .02 || !(b > a)) return; c.strokeStyle = `rgba(${hue},${al.toFixed(3)})`; c.lineWidth = u; c.setLineDash(dash.map(v => v * u)); c.beginPath(); c.moveTo(X(l.x + l.dx * a), Z(l.z + l.dz * a)); c.lineTo(X(l.x + l.dx * b), Z(l.z + l.dz * b)); c.stroke(); c.setLineDash([]); };
    const arrow = (l, s, al) => { c.strokeStyle = `rgba(${hue},${al.toFixed(3)})`; c.lineWidth = 1.2 * u; const x = X(l.x + l.dx * s), y = Z(l.z + l.dz * s), r = 4 * u; c.beginPath(); c.moveTo(x - l.dx * r + l.dz * r * .7, y - l.dz * r - l.dx * r * .7); c.lineTo(x, y); c.lineTo(x - l.dx * r - l.dz * r * .7, y - l.dz * r + l.dx * r * .7); c.stroke(); }; c.save();
    for (const q of this.list) {
      const l = q.line, n = q.next, sel = selected?.has(q.id); if (n && !q.ghost && q.mode === 'gap' ) { const al = sm((8 - n.in + t) / 3) * .4 + (sel ? .15 : 0); seg(n, n.lo, n.hi, al, [2, 4]); if (al > .02) arrow(n, n.hi - 3 / m, al); }
      if (q.mode === 'gap' || q.a < .02) continue; const far = q.tx === undefined ? l.hi : q.full * 2, s = Math.min(far, q.s); if (q.tx === undefined) seg(l, l.lo, Math.max(l.lo, s), .22 * q.a, [2, 3]); seg(l, Math.max(s, q.tx === undefined ? l.lo : -1e9), far, .75 * q.a, [3, 3]); arrow(l, far - 3 / m, .85 * q.a);
      if (q.mode === 'come') { c.strokeStyle = `rgba(${hue},${(.9 * q.a).toFixed(3)})`; c.lineWidth = u; c.setLineDash([3 * u, 2 * u]); c.beginPath(); c.arc(X(q.tx), Z(q.tz), q.full * m, 0, 7); c.stroke(); c.setLineDash([]); }
      if (q.see > .02) { c.beginPath(); for (let i = 0; i < 32; i++) { foot(q, i, 32, P); c[i ? 'lineTo' : 'moveTo'](X(P.x), Z(P.z)); } c.closePath(); c.fillStyle = `rgba(${hue},${(.16 * q.see).toFixed(3)})`; c.fill(); c.strokeStyle = `rgba(${hue},${(.8 * q.see).toFixed(3)})`; c.lineWidth = u; c.stroke(); }
      c.save(); c.globalAlpha = q.a; c.translate(X(q.x), Z(q.z)); c.rotate(Math.atan2(l.dz, l.dx)); c.scale(u, u); c.fillStyle = '#0b1420'; c.fillRect(-2.6, -7.6, 5.2, 15.2); c.fillStyle = q.link ? '#8fdcff' : '#8791a0'; c.fillRect(-1.6, -6.6, 3.2, 4); c.fillRect(-1.6, 2.6, 3.2, 4); c.fillStyle = '#fff'; c.fillRect(-1.9, -1.9, 3.8, 3.8); c.restore();
    } c.restore();
  }
  dispose() { this.g.parent?.remove(this.g); for (const o of [...this.live.values(), ...this.free]) { o.g.traverse(q => q.geometry?.dispose()); o.mat.dispose(); o.beam.material.dispose(); } this.live.clear(); this.free = []; }
}
// the line the camera reads out: across the track, ahead of the strip's middle; over a chosen place it runs up and down once in 4 s
function scanLine(q, t) { const l = q.line, st = q.mode === 'stare', u = st ? Math.sin((q.left || 0) * Math.PI / 2) * .86 * q.r : q.hd * .5, w = st ? Math.sqrt(Math.max(0, q.r * q.r - u * u)) : q.hw, x = (st ? q.tx : q.x) + l.dx * u, z = (st ? q.tz : q.z) + l.dz * u; return [{x: x - l.ax * w, z: z - l.az * w}, {x: x + l.ax * w, z: z + l.az * w}]; }
const corners = (l, x, z, w, d, r) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [[w * a - r * a, d * b], [w * a, d * b], [w * a, d * b - r * b]].map(([p, s]) => [x + l.ax * p + l.dx * s, z + l.az * p + l.dz * s]));
