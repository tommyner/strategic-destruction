// Weapons and effects: tracers, shells, artillery, rockets, missiles, bombs, torpedoes, depth charges, beams,
// plasma, explosions, shockwaves, sparks, smoke, fire, wrecks. Owned by the combat agent.
// Drawing lives in fx_core.js (batched layers), the very big weapons and the support effects in fx_big.js.
// API rule: methods are only ever added, never removed or renamed. Positions may be a Vector3, an Object3D
// (its world position is used, so a moving unit can be tracked), a projectile ({p}) or a function returning any of them.
import * as THREE from 'three';
import {toon, outlineGeo, outlineMat, loft, P, G, wing, cyl} from './lib.js';
import {Snd} from './fx_sound.js';
import {rgb, Sprites, Lines, Trails, Rings, Decals, Shapes, Shells, domeMaterial, DOME_HITS} from './fx_core.js';
import {installBig} from './fx_big.js';
export {Snd};

const V = THREE.Vector3, Z = new V(0, 0, 1), Y = new V(0, 1, 0), QI = new THREE.Quaternion(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion();
const FARP = new V(), S = new V(), T1 = new V(), T2 = new V(), T3 = new V(), NOP = () => {};
export const R = (a, b) => a + Math.random() * (b - a);
export const rdir = (up = 0) => { const v = new V(R(-1, 1), R(up, 1), R(-1, 1)); return v.normalize(); };
export const qFrom = d => new THREE.Quaternion().setFromUnitVectors(Y, T1.copy(d).normalize());
const easeOut = k => 1 - (1 - k) ** 3, TAU = Math.PI * 2;
const MUTE = new Proxy({}, {get: () => NOP});
// a fault in a sound must never stop an effect: every call is guarded
const quiet = snd => { const fns = new Map(); return new Proxy(snd, {get(t, k) { const v = t[k]; if (typeof v !== 'function') return v; let g = fns.get(k); if (!g || g.v !== v) { g = (...a) => { try { return v.apply(t, a); } catch (e) { if (!g.told) { g.told = true; console.warn('sound failed:', String(k), e.message); } } }; g.v = v; fns.set(k, g); } return g; }, set(t, k, v) { t[k] = v; return true; }}); };
// any position source -> Vector3
export function at3(x, out = new V()) {
  if (x == null) return out.set(0, 0, 0);
  if (x.isVector3) return out.copy(x);
  if (x.isObject3D) return x.getWorldPosition(out);
  if (typeof x === 'function') return at3(x(), out);
  if (x.p && x.p.isVector3) return out.copy(x.p);
  return out.set(x.x || 0, x.y || 0, x.z || 0);
}
export const COL = {aegis: 0x7fe6ff, vex: 0xff7a2e, blue: 0x6fd8ff, orange: 0xff8a2a, dust: 0xcdb68e, smoke: 0x2c2c30, steam: 0xffffff};
const ST = 28, SS = 16, PMAX = 2100, SMAX = 620, DMAX = 240;
// look of each side's weapons: tr tracer, sh shell glow, fl engine flame, s0/s1 exhaust smoke, mz muzzle flash, en energy
const SIDE = {a: {tr: 0xffe9a0, tr2: 0xbfeaff, sh: 0xffd070, fl: 0x8fd6ff, s0: 0xd3dbe2, s1: 0xf6fafc, mz: 0xffc45a, en: 0x6fd8ff, heat: .07},
  v: {tr: 0xff9a2a, tr2: 0xff5a2a, sh: 0xff5c24, fl: 0xff8a2e, s0: 0xb3a9a2, s1: 0xdcd6d0, mz: 0xff8f3a, en: 0xff7a2e, heat: .2}};
// ground kinds: d thrown-up earth, l dust, c debris, dust/spout amounts, spark amount
const SURF = {soil: {k: 'soil', d: 0x5a4a38, l: 0xb79c70, c: [0x2a2a2a, 0x6b5a45, 0x3a3633, 0x514636], dust: 1, spout: 1, spark: 1}, sand: {k: 'sand', d: 0xa98a58, l: 0xe6cf9c, c: [0xa98a58, 0xc9ac74, 0x3a3633, 0x8a7048], dust: 1.35, spout: 1.5, spark: .5},
  snow: {k: 'snow', d: 0xb9c9d8, l: 0xf6fbff, c: [0xe8f2fa, 0xcfdde9, 0x4a4a4e, 0xe8f2fa], dust: 1.3, spout: 1.5, spark: .4}, rock: {k: 'rock', d: 0x6a645c, l: 0xb0a89c, c: [0x6a645c, 0x8a8378, 0x3a3633, 0x7a7268], dust: .8, spout: .6, spark: 1.6},
  metal: {k: 'metal', d: 0x4a525c, l: 0x9aa4b0, c: [0x5d6670, 0x8e99a6, 0x2a2e34, 0x78838f], dust: .35, spout: 0, spark: 2.6}};

export class FX {
  // ground(x,z) -> height (below opts.waterLevel = water). opts: {waterLevel, isWater(x,z), quality 0.3..1}
  constructor(scene, ground, snd, opts = {}) {
    this.scene = scene; this.ground = ground || (() => 0); this.snd = snd ? quiet(snd) : MUTE; this.shake = 0; this.quake = 0; this.quakeDecay = .42; this.screenFlash = 0;
    this.side = opts.side ?? 'a'; this._surfaceOf = opts.surface || null; this.terr = this.watr = null; this.pal = SURF; this.foam = 0xf4fbff; this.foam2 = 0xc9e6f2; // side: default faction look, see setSide
    this.wl = opts.waterLevel ?? 0; this._isW = opts.isWater; this.quality = opts.quality ?? 1; this.time = 0; this._late = 0; this._dl = 1; this.lod = 1; this._cost = 0; this._gap = 16; this._last = 0; // _late: how far into the running step a delayed shot was due
    this.wind = new V(2.2, 0, .6); this.cam = null; this.camP = new V(0, 1e4, 0); this.hot = false; // hot: the "water" is lava
    this.U = {uSunV: {value: new V(0, 1, 0)}, uSunC: {value: new V(2.6, 2.5, 2.3)}, uAmb: {value: new V(1, 1, 1)}, uTime: {value: 0}, uPx: {value: .002}};
    this.sunD = new V(-.4, .8, .4).normalize(); this.envT = 0; this.sunL = this.hemiL = null;
    this.sprites = new Sprites(this.U); this.lines = new Lines(this.U); this.trails = new Trails(this.U); this.rings = new Rings(this.U, this);
    this.decS = new Decals(this.U, this, 40, 11); this.decL = new Decals(this.U, this, 5, 41); this.shapes = new Shapes(scene);
    this.bubs = new Shells(this.U, new THREE.SphereGeometry(1, 40, 26), 30, true); this.discs = new Shells(this.U, new THREE.RingGeometry(.84, 1, 44).rotateX(-Math.PI / 2), 40, false);
    const layers = [this.sprites, this.lines, this.trails, this.rings, this.decS, this.decL, this.bubs, this.discs]; this.layers = layers;
    const sz = new THREE.Vector2(), hook = (r, s, cam) => {
      if (!cam.isPerspectiveCamera) return; this.cam = cam; this.camP.setFromMatrixPosition(cam.matrixWorld); r.getDrawingBufferSize(sz);
      this.U.uPx.value = 2 / (cam.projectionMatrix.elements[5] * Math.max(1, sz.y)) * Math.max(1, sz.y / 900); this.U.uSunV.value.copy(this.sunD).transformDirection(cam.matrixWorldInverse);
    };
    for (const l of layers) { l.mesh.onBeforeRender = hook; scene.add(l.mesh); }
    // debris chunks
    const cg = new THREE.DodecahedronGeometry(1, 0); { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7) * .18 + 1; p.setXYZ(i, p.getX(i) * h, p.getY(i) * h * .62, p.getZ(i) * h * .86); } cg.computeVertexNormals(); }
    this.debIM = new THREE.InstancedMesh(cg, toon(0xffffff), DMAX); this.debIM.setColorAt(0, new THREE.Color(1, 1, 1)); this.debIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debOL = new THREE.InstancedMesh(outlineGeo(cg), outlineMat, DMAX); this.debOL.instanceMatrix = this.debIM.instanceMatrix; this.debIM.castShadow = true;
    for (const m of [this.debIM, this.debOL]) { m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); }
    // whole-screen flash (big bombs)
    this.flashQ = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, uniforms: {a: {value: 0}}, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform float a; void main(){ gl_FragColor = vec4(1., .985, .93, a); }'}));
    this.flashQ.frustumCulled = false; this.flashQ.renderOrder = 50; this.flashQ.visible = false; scene.add(this.flashQ);
    this.pt = new Float32Array(PMAX * ST); this.np = 0; this.sp = new Float32Array(SMAX * SS); this.ns = 0; this.deb = []; this.debFree = [];
    this.F = []; this.beams = []; this.em = []; this.q = []; this.proj = []; this.wrecks = []; this.clouds = []; this.domes = [];
    this.lights = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffa040, 0, 60, 2); scene.add(l); this.lights.push({l, t: 9, i0: 0, dur: .45}); }
    this.cap = {fire: PMAX, smoke: PMAX, deb: DMAX, spark: SMAX};
  }
  isWater(x, z) { return this._isW ? this._isW(x, z) : this.ground(x, z) < this.wl; }
  // which faction's look the next shots get when the call has no o.side: 'a' Aegis or 'v' Vex
  setSide(f) { this.side = f === 'v' ? 'v' : 'a'; return this; }
  _sd(o) { const f = o && (o.side ?? o.faction); return f === 'v' ? 'v' : f === 'a' ? 'a' : this.side; }
  // optional: a surface name or fn(x, z) -> 'soil' | 'sand' | 'snow' | 'rock' | 'metal'. Without it the map's terrain mesh is read.
  setSurface(f) { this._surfaceOf = f || null; }
  surface(x, z) {
    const f = this._surfaceOf; if (f) return this.pal[typeof f === 'function' ? f(x, z) : f] || this.pal.soil; const t = this.terr; if (!t) return this.pal.soil;
    const u = t.material.userData.u, P = u.tP.value; if (u.tQ.value.x > .5) return this.pal.metal; const h = this.ground(x, z), e = 1.5, dx = (this.ground(x + e, z) - h) / e, dz = (this.ground(x, z + e) - h) / e;
    if (1 - 1 / Math.sqrt(1 + dx * dx + dz * dz) > P.w * 1.15) return this.pal.rock; const g = t.geometry, a = g.attributes.aMask, p = g.parameters; let my = 0, mw = 0;
    if (a && p && p.widthSegments) { const N = p.widthSegments, W = N + 1, i = Math.round((x / p.width + .5) * N), j = Math.round((z / p.height + .5) * p.heightSegments); if (i >= 0 && j >= 0 && i < W && j <= p.heightSegments) { const k = j * W + i; my = a.getY(k); mw = a.getW(k); } }
    if (my > .6) return this.pal.metal; if (u.tR.value.y > .5 || h > P.z) return this.pal.snow; return h < P.x + P.y || mw > .5 ? this.pal.sand : this.pal.soil;
  }
  _terrain(t) { // dust takes the colours of the map's own ground
    this.terr = t; const u = t.material.userData.u, c = new THREE.Color(), mk = (base, v) => ({...base, d: c.copy(v).multiplyScalar(.5).getHex(), l: c.copy(v).lerp(new THREE.Color(0xffffff), .28).getHex(), c: [c.copy(v).multiplyScalar(.45).getHex(), c.copy(v).multiplyScalar(.75).getHex(), 0x2c2a29, c.copy(v).getHex()]});
    this.pal = {soil: mk(SURF.soil, u.tDirt.value), sand: mk(SURF.sand, u.tSand.value), rock: mk(SURF.rock, u.tRock.value), metal: mk(SURF.metal, u.tMetal.value), snow: SURF.snow};
  }
  _water(m) { this.watr = m; const u = m.material.uniforms; if (!u.uFoam || !u.uShallow) return; const w = new THREE.Color(0xffffff), c = new THREE.Color(); this.foam = c.copy(u.uFoam.value).lerp(w, .55).getHex(); this.foam2 = c.copy(u.uShallow.value).lerp(w, .62).getHex(); this.hot = u.uStyle?.value === 1; }
  surf(x, z) { const g = this.ground(x, z); return g < this.wl && (!this._isW || this._isW(x, z)) ? this.wl : g; }
  // find the scene's sun and sky light so that smoke is lit like everything else (also at night)
  _env(dt) {
    const ok = l => { for (let o = l; o; o = o.parent) if (o === this.scene) return true; return false; };
    if ((this.envT -= dt) <= 0) {
      this.envT = 1.5; if (!this.sunL || !ok(this.sunL) || (this.terr && !ok(this.terr)) || (this.watr && !ok(this.watr))) { this.sunL = this.hemiL = this.terr = this.watr = null; this.hot = false; this.pal = SURF;
        this.scene.traverse(o => { if (o.isDirectionalLight && (!this.sunL || o.intensity > this.sunL.intensity)) this.sunL = o; else if (o.isHemisphereLight || o.isAmbientLight) this.hemiL = this.hemiL || o; else if (o.name === 'water' && o.material?.uniforms && !this.watr) this._water(o); else if (o.name === 'terrain' && o.material?.userData?.u?.tP && !this.terr) this._terrain(o); }); }
    }
    const s = this.sunL, h = this.hemiL, U = this.U;
    if (s) { this.sunD.copy(s.position); if (s.target) this.sunD.sub(s.target.position); if (this.sunD.lengthSq() < 1e-6) this.sunD.set(0, 1, 0); this.sunD.normalize(); U.uSunC.value.set(s.color.r, s.color.g, s.color.b).multiplyScalar(s.visible === false ? 0 : s.intensity); }
    if (h) { const g = h.groundColor || h.color; U.uAmb.value.set(h.color.r * .7 + g.r * .3, h.color.g * .7 + g.g * .3, h.color.b * .7 + g.b * .3).multiplyScalar(h.intensity); }
  }
  // spawn count, thinned as the pool fills up
  N(c, list = 'smoke') {
    const f = list === 'spark' ? this.ns / SMAX : list === 'deb' ? this.deb.length / DMAX : this.np / PMAX, r = f < .3 ? 1 : Math.max(.1, 1 - (f - .3) * 1.35);
    const x = c * this.quality * r * this.lod * this._dl; return Math.floor(x) + (Math.random() < x % 1 ? 1 : 0);
  }
  // detail by distance: a small blast far away needs fewer puffs. Used by the wrapped effects below the class
  _far(p) { const q = at3(p, FARP), d = this.camP.distanceTo(q); return d < 240 ? 1 : Math.max(.3, 1 - (d - 240) / 700); }
  // run several game steps and draw only the last one (one call per frame, whatever the game speed). Watches the frame rate and thins out effects smoothly when it drops
  advance(total) {
    const t0 = performance.now(), gap = t0 - this._last; this._last = t0; if (gap < 400) this._gap += (gap - this._gap) * .06;
    const n = Math.min(10, Math.max(1, Math.ceil(total / .06))), L = [this.sprites, this.lines, this.trails, this.rings, this.shapes, this.bubs, this.discs];
    for (let i = 0; i < n; i++) { const off = i < n - 1; for (const l of L) l.off = off; this.update(total / n); }
    this._cost += (performance.now() - t0 - this._cost) * .06; const load = (this.np / PMAX + this.ns / SMAX) * .5, want = (this._gap > 26 || this._cost > 6) && load > .06 ? .35 : this._gap < 21 && this._cost < 4 ? 1 : this.lod; this.lod += Math.max(-.012, Math.min(.005, want - this.lod));
  }
  chance(rate, dt, list = 'smoke') { return this.N(rate * dt, list); }
  // ---------- particles ----------
  // one puff. heat > 0: burning (white-hot to red), cools into the colour c0 -> c1. frame 0-7 puff, 8 glow, 9 star flash, 10 solid orb. floor: removed below this height
  pf(x, y, z, vx, vy, vz, max, s0, s1, c0, c1, drag = 2, g = 0, wf = 0, al = .92, heat = 0, frame = -1, floor = -1e9) {
    if (this.np >= PMAX) return; const p = this.pt, i = this.np++ * ST, a = rgb(c0), b = rgb(c1);
    p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = vx; p[i + 4] = vy; p[i + 5] = vz; p[i + 6] = 0; p[i + 7] = max; p[i + 8] = s0; p[i + 9] = s1;
    p[i + 10] = a[0]; p[i + 11] = a[1]; p[i + 12] = a[2]; p[i + 13] = b[0]; p[i + 14] = b[1]; p[i + 15] = b[2]; p[i + 16] = drag; p[i + 17] = g; p[i + 18] = wf;
    p[i + 19] = frame < 0 ? Math.floor(Math.random() * 8) : frame; p[i + 20] = R(0, TAU); p[i + 21] = R(-.5, .5); p[i + 22] = heat; p[i + 23] = al; p[i + 24] = floor; p[i + 25] = Math.random() * 10;
  }
  // old general entry point, still used by a few effects: list 'fire' | 'smoke'
  puff(list, p, v, max, s0, s1, c0, c1, drag = 2, g = 0, fire = false, wf = 0) {
    if (list === 'fire' || fire) { if (c0 || c1) this.pf(p.x, p.y, p.z, v.x, v.y, v.z, max, s0, s1, c1 || c0, c1 || c0, drag, g, wf, .95, 1, 10); else this.pf(p.x, p.y, p.z, v.x, v.y, v.z, max, s0, s1, 0x2c2622, 0x5a5048, drag, g, wf, .95, 1.1); }
    else this.pf(p.x, p.y, p.z, v.x, v.y, v.z, max, s0, s1, c0, c1, drag, g, wf);
  }
  // sprite for this frame only (engine flames, glows on moving things)
  glow(x, y, z, s, col, al = 1, frame = 8, cover = .3) { const c = rgb(col); this.sprites.put(x, y, z, s, c[0], c[1], c[2], al, 0, frame, cover, frame === 10 ? 1 : 0); }
  flash(p, s0, s1, a0, max, col, frame = 8) { this.pf(p.x, p.y, p.z, 0, 0, 0, max, s0, s1, col, col, 0, 0, 0, a0, 0, frame); }
  light(p, i, col = 0xffa040, dist = 60, dur = .45) {
    let s = this.lights[0]; for (const l of this.lights) if (l.t / l.dur > s.t / s.dur) s = l; if (s.t < s.dur && s.i0 > i * 3) return;
    s.l.position.set(p.x, p.y + 3, p.z); s.l.color.set(col); s.l.distance = dist; s.i0 = Math.min(i, 60000); s.t = 0; s.dur = dur;
  }
  addShake(p, a) { const d = this.camP.distanceTo(p); this.shake = Math.min(1.8, this.shake + a * Math.max(0, Math.min(1, 1.35 - d / 420))); }
  after(t, f) { if (this.q.length < 4000) this.q.push({at: this.time + t, f}); }
  // persistent emitter: fn(k 0..1, dt, e) every frame for dur seconds (may be Infinity). Returns {stop()}.
  emit(dur, fn) { const e = {t: 0, dur, fn, dead: false, stop() { this.dead = true; }}; if (this.em.length < 260) this.em.push(e); else e.dead = true; return e; }
  // fading shape: kind ring|bub|flash, from size s0 to s1, alpha a0 to 0 over max seconds. A ring without q lies on the ground.
  fade(kind, p, q, s0, s1, a0, max, col = 0xffffff, pow = 1.6, o = null) {
    if (kind === 'flash') return this.flash(p, s0 * 1.5, s1 * 1.5, a0, max, col);
    if (kind === 'ring' && !q) return this.rings.add(p.x, p.z, s0, s1, a0, max, col, pow, o?.band ?? .28, o?.lift ?? (this.isWater(p.x, p.z) ? .42 : .28));
    if (this.F.length < 66) this.F.push({kind, x: p.x, y: p.y, z: p.z, q: q || QI, s0, s1, a0, max, life: 0, c: rgb(col), pow});
  }
  beam(from, to, o = {}) { // glowing beam between two (possibly moving) points
    const b = {a: from, b: to, w: o.w ?? .12, glow: o.glow ?? .8, c: rgb(o.col ?? 0x7fe6ff), coreDur: o.coreDur ?? (o.dur ?? .3), dur: o.dur ?? .3, t: 0, flick: o.flick ?? false, wob: o.wob ?? 0, pulse: !!o.pulse, pa: new V(), pb: new V()};
    if (this.beams.length < 40) this.beams.push(b); return b;
  }
  trace(p, dir, len, w, col, minPx = .8) { // streak ending at p, for this frame only
    const c = rgb(col), l = Math.hypot(dir.x, dir.y, dir.z) || 1, k = len / l; this.lines.put(p.x - dir.x * k, p.y - dir.y * k, p.z - dir.z * k, p.x, p.y, p.z, w * .4, w, c[0], c[1], c[2], 1, minPx, .8, .5, .1);
  }
  _spark(x, y, z, vx, vy, vz, max, g, drag, col, w, ls) {
    if (this.ns >= SMAX) return; const s = this.sp, i = this.ns++ * SS, c = rgb(col); s[i] = x; s[i + 1] = y; s[i + 2] = z; s[i + 3] = vx; s[i + 4] = vy; s[i + 5] = vz; s[i + 6] = 0; s[i + 7] = max; s[i + 8] = g; s[i + 9] = drag; s[i + 10] = c[0]; s[i + 11] = c[1]; s[i + 12] = c[2]; s[i + 13] = w; s[i + 14] = ls; s[i + 15] = 0;
  }
  // a tongue of water (or lava): a soft streak that rises, bends over and falls back in
  _jet(x, y, z, vx, vy, vz, max, w, col) { const n = this.ns; this._spark(x, y, z, vx, vy, vz, max, 24, .25, col, w, .085); if (this.ns > n) this.sp[n * SS + 15] = 1; }
  // rings on water: three thin ripples; foam: a patch that spreads and breaks up
  ripple(x, z, s0, s1, a = .6, max = 2, col = this.hot ? 0xffb060 : this.foam) { this.rings.add(x, z, s0, s1, a, max, col, 1.1, .62, .4, 1); }
  foamPatch(x, z, s, a = .7, max = 3.4) { if (!this.hot) this.rings.add(x, z, s * .35, s, a, max, this.foam, .5, .98, .36, 3); }
  sparks(p, n = 10, dir = null, o = {}) {
    n = this.N(n, 'spark'); const sp = o.speed ?? 20, cols = o.col == null ? [0xfff0a8, 0xffa52e] : [].concat(o.col), lo = o.life?.[0] ?? .25, hi = o.life?.[1] ?? .65, k = 1 / Math.max(.2, o.spread ?? .7);
    if (dir) T2.copy(dir).normalize().multiplyScalar(k);
    for (let i = 0; i < n; i++) {
      const up = dir ? -1 : (o.up ?? -.2); let x = R(-1, 1), y = R(up, 1), z = R(-1, 1), l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      if (dir) { x += T2.x; y += T2.y; z += T2.z; l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; }
      const v = sp * R(.45, 1.15); this._spark(p.x, p.y, p.z, x * v, y * v, z * v, R(lo, hi), o.g ?? 22, o.drag ?? 1.2, cols[i % cols.length], o.w ?? .07, o.ls ?? .045);
    }
  }
  embers(p, n = 6, sc = 1) {
    for (let i = 0, m = this.N(n, 'spark'); i < m; i++) this._spark(p.x + R(-1, 1) * sc, p.y + R(0, 1) * sc, p.z + R(-1, 1) * sc, R(-1.5, 1.5) + this.wind.x * .4, R(2, 5), R(-1.5, 1.5) + this.wind.z * .4, R(1.2, 2.8), -1, .8, 0xff9a30, .08, .03);
  }
  // debris chunk; trail: leaves a thin smoke line behind it
  chunk(p, v, s, col, max, trail = false, hot = 0) {
    if (this.deb.length >= DMAX) return; const d = this.debFree.pop() || {p: new V(), v: new V(), ax: new V()};
    d.p.copy(p); d.v.copy(v); d.ax.set(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(); d.s = s; d.c = rgb(col); d.max = max; d.life = 0; d.w = R(4, 12); d.wet = false; d.rest = 0; d.hot = hot;
    d.tr = trail && this.trails.list.length < 100 ? this.trails.add({w0: s * .55, w1: s * 1.7, life: 1.1, c0: 0x3a3634, c1: 0x8d8882, alpha: .8, step: 1.1, heat: .22, rise: .5}) : null; this.deb.push(d);
  }
  heatFlash(p, sc = 1, col = 0xffe0a0) { this.flash(p, sc * 2.4, sc * 5.4, .95, .15, col, 9); this.flash(p, sc * 2, sc * 7, .5, .3, col); }
  shockwave(p, sc = 1, o = {}) {
    if (o.air) this.fade('bub', p, null, sc * .6, sc * 7, .5, .32, o.col ?? 0xffffff);
    else this.fade('ring', p, null, sc * .8, sc * 9, .6, .55, o.col ?? (this.isWater(p.x, p.z) ? 0xffffff : 0xf2e6cc));
  }
  dust(p, sc = 1, col = null) {
    const w = this.isWater(p.x, p.z), y = this.surf(p.x, p.z) + .2, S0 = w ? null : this.surface(p.x, p.z), c0 = w ? this.foam : col ?? S0.d, c1 = w ? this.foam2 : col ?? S0.l, q = w ? .7 : .4 + .6 * S0.dust;
    if (w) this.ripple(p.x, p.z, sc * .6, sc * 5, .5, .8); else this.fade('ring', p, null, sc * .7, sc * 5, .3 * q, .45, c1);
    for (let i = 0, n = this.N((7 * sc + 2) * q); i < n; i++) { const a = R(0, TAU), v = R(4, 9) * sc; this.pf(p.x, y, p.z, Math.cos(a) * v, R(.2, 1.6) * sc, Math.sin(a) * v, R(.8, 1.5), sc * .4, sc * R(1, 1.7), w ? c0 : c1, c1, 3, 0, .5, w ? .45 : .62); }
  }
  scorch(p, sc = 1, life = 16, hot = .9) {
    if (this.isWater(p.x, p.z)) return; (sc > 13 ? this.decL : this.decS).add(p.x, p.z, sc * 1.25, life * 1.5, hot, sc > 13 ? 7 : 1.6 + sc * .2);
  }
  // ---------- effects ----------
  // sc: .5 small shell, 1 tank shell, 2 heavy, 4+ building or huge gun. opt: {air, noWater, sound:false}
  explode(p, sc = 1, opt = {}) {
    p = at3(p); const water = this.isWater(p.x, p.z), sf = this.surf(p.x, p.z);
    if (!opt.air && !opt.noWater && water && p.y < this.wl + .8) return this.splash(p, sc * 1.1, true);
    const land = !opt.air && !water && p.y - sf < 2.5 + sc * 3, x = p.x, y = p.y, z = p.z, r = sc * .85 + .45, sq = Math.sqrt(sc), up = opt.air ? -.9 : -.1;
    if (land && y < sf + r * .5) y === sf || (p.y = sf + r * .5);
    this.heatFlash(p, r * 1.15); if (sc >= 2) this.flash(p, r * 3, r * 10, .4, .5, 0xff9a40);
    // fireball: hot puffs that burst out, stall, darken and turn into smoke
    for (let i = 0, n = this.N(7 + 6 * r); i < n; i++) { const d = rdir(up), v = R(4, 9) * r, q = r * R(.1, .8); this.pf(x + d.x * q, p.y + d.y * q, z + d.z * q, d.x * v, d.y * v + R(1, 3) * sq, d.z * v, R(.7, 1.4) * (.7 + .25 * sq), r * R(.6, .9), r * R(1.2, 1.9), 0x2a2320, 0x6b625a, 4.6, -3, .3, .96, R(1.15, 1.7)); }
    // rising smoke, dark at first, drifting off with the wind
    for (let i = 0, n = this.N(4 + 5.5 * r); i < n; i++) { const d = rdir(up * .5), q = r * R(.3, 1.1); this.pf(x + d.x * q, p.y + d.y * q + r * .3, z + d.z * q, d.x * R(1, 3.5) * r, R(2.4, 5.2) * sq, d.z * R(1, 3.5) * r, R(1.9, 3.7) * (.65 + .25 * sq), r * .6, r * R(1.3, 2.1), i % 3 ? 0x3a3634 : 0x544d47, 0xa8a29a, 1.5, -.7, .9, .7, i % 2 ? .45 : 0); }
    if (land) {
      const gy = sf + .25, G0 = this.surface(x, z);
      for (let i = 0, n = this.N((7 + 4 * r) * G0.dust); i < n; i++) { const a = (i + R(-.4, .4)) / n * TAU, v = R(8, 13) * r; this.pf(x + Math.cos(a) * r * .6, gy + r * .2, z + Math.sin(a) * r * .6, Math.cos(a) * v, R(.3, 1.8) * r, Math.sin(a) * v, R(1, 2) * (.7 + .2 * sq), r * .5, r * R(1.1, 1.8), G0.l, G0.l, 3.3, 0, .6, .68); }
      for (let i = 0, n = this.N((3 + 2 * r) * G0.spout); i < n; i++) { const a = R(0, TAU), v = R(1.5, 5) * sq; for (let k = 0; k < 3; k++) this.pf(x, gy, z, Math.cos(a) * v * (1 + k * .15), R(9, 12) * sq * (1 + k * .22), Math.sin(a) * v * (1 + k * .15), R(.8, 1.3), r * (.42 - k * .09), r * (.8 - k * .18), G0.d, G0.l, 1.2, 17, 0, .92, 0, -1, sf - .3); }
      if (G0.k === 'metal') this.sparks(p, 16 * sc, Y, {speed: 30 * sq, spread: 1.1, col: [0xffffff, 0xffd98a, 0xffa030], life: [.4, 1]}); else if (G0.k === 'snow') this.sparks(p, 8 * sc, Y, {speed: 18 * sq, spread: .9, g: 16, col: 0xffffff, life: [.5, 1.1], w: .09});
      this.shockwave(p, r, {col: G0.l}); this.scorch(p, r * 1.9, 14 + sc * 4); if (sc >= 1.8 && this.em.length < 180) this.smoulder(new V(x, sf, z), 3 + sc * 1.3, sc * .45);
    } else if (opt.air) { if (sc >= .9) this.shockwave(p, r * .7, {air: true}); } else if (water) this.ripple(x, z, r, r * 7, .55, 1.4);
    if (sc >= 1.3) this.fade('bub', p, null, r * .5, r * 5.5, .45, .3);
    for (let i = 0, n = this.N(3 + 5 * r, 'deb'), nt = Math.min(5, sc >= .9 ? 1 + sc : 0); i < n; i++) { const d = rdir(opt.air ? -.6 : .25), big = i < nt; this.chunk(p, d.multiplyScalar(R(10, 19) * (.45 + .55 * sq) * (big ? 1.25 : 1)), R(.14, .3) * (big ? 1.5 : 1) * r, (land ? this.surface(x, z) : SURF.soil).c[i % 4], R(1.6, 2.8), big); }
    this.sparks(p, (7 + 6 * sc) * (land ? Math.min(1.5, this.surface(x, z).spark) : 1), null, {speed: 26 * sq, up: opt.air ? -1 : .05}); if (sc >= .9) this.embers(p, 3 + 2 * sc, r);
    this.light(p, 120 * Math.pow(sc, 1.6), 0xffb070, 34 + sc * 12, .5); this.addShake(p, .42 * sc); if (opt.sound !== false) this.snd.boom(sc, {p});
  }
  splash(p, sc = 1, flash = true) {
    if (!this.isWater(p.x, p.z)) { this.dust(p, sc * .8); return; } // never a water column on dry land
    const x = p.x, z = p.z, y = this.wl, hot = this.hot, c0 = hot ? 0xffa03a : this.foam, c1 = hot ? 0x5a2a1c : this.foam2, h = hot ? .8 : 0, sq = Math.sqrt(sc), w = new V(x, y, z);
    // crown: a ring of tongues thrown outward
    for (let i = 0, n = this.N(12 + 6 * sc, 'spark'); i < n; i++) { const a = (i + R(-.35, .35)) / n * TAU, v = R(3.6, 5.6) * sq; this._jet(x + Math.cos(a) * .7 * sc, y, z + Math.sin(a) * .7 * sc, Math.cos(a) * v, R(7, 11) * sq, Math.sin(a) * v, R(.8, 1.15), R(.13, .22) * sc, c0); }
    // column: tall tongues in the middle with a thin core of spray
    for (let i = 0, n = this.N(9 + 8 * sc, 'spark'); i < n; i++) { const k = Math.random(), a = R(0, TAU), v = R(.2, 1.7) * sq * (1.2 - k); this._jet(x + Math.cos(a) * .35 * sc, y, z + Math.sin(a) * .35 * sc, Math.cos(a) * v, R(10, 13) * sq * (1 + .7 * k), Math.sin(a) * v, R(1.1, 1.6), R(.2, .32) * sc * (1.2 - k * .5), i % 3 ? c0 : c1); }
    for (let i = 0, n = this.N(6 + 5 * sc); i < n; i++) { const k = i / n; this.pf(x + R(-.4, .4) * sc, y, z + R(-.4, .4) * sc, R(-1, 1) * sq, R(6, 9) * sq * (1 + k), R(-1, 1) * sq, R(.9, 1.4) * (.7 + .3 * sq), .4 * sc, R(.75, 1.15) * sc * (1.2 - k * .5), c0, c1, .6, 18, .2, .62, h, -1, y - .3); }
    // low spray rolling out, then a veil of mist
    for (let i = 0, n = this.N(6 + 2 * sc); i < n; i++) { const a = i / n * TAU + R(0, .4), v = R(3, 6) * sc; this.pf(x, y + .3, z, Math.cos(a) * v, .5, Math.sin(a) * v, R(.8, 1.4), .4 * sc, 1.2 * sc, c0, c1, 2.6, 0, .2, .36, h * .6); }
    for (let i = 0, n = this.N(2 + 2 * sc); i < n; i++) this.pf(x + R(-1, 1) * sc, y + R(1, 3) * sc, z + R(-1, 1) * sc, R(-.5, .5), R(.2, 1.2), R(-.5, .5), R(1.6, 2.8), .8 * sc, 1.9 * sc, hot ? 0x4a3a36 : c0, hot ? 0x7a706a : c1, 1.2, .3, 1, .24);
    if (hot) { this.embers(w, 8 * sc, sc); for (let i = 0, n = this.N(3 + 2 * sc, 'deb'); i < n; i++) this.chunk(w, rdir(.6).multiplyScalar(R(8, 14) * sq), R(.14, .28) * sc, 0x2a1512, 1.6, i < 2); }
    this.foamPatch(x, z, sc * 3.2, .75, 2.6 + sc * .6); this.ripple(x, z, sc * 1.2, sc * 8, .6, 2.2);
    if (flash) { this.flash(w, sc * 1.4, sc * 3.4, .7, .1, hot ? 0xffc070 : 0xfff2d0, 9); this.light(w, 90 * sc, hot ? 0xff8a30 : 0xffe0b0); }
    this.addShake(w, .3 * sc); this.snd.splash(sc, {p: w}); if (flash) this.snd.boom(sc * .7, {p: w});
  }
  hitSmall(p, o = {}) {
    p = at3(p); const x = p.x, y = p.y, z = p.z;
    if (this.isWater(x, z) && y < this.wl + .6) { // bullet into water: a thin spout and a ripple
      const c = this.hot ? 0xffa03a : this.foam; for (let i = 0, n = this.N(3, 'spark'); i < n; i++) this._jet(x, this.wl, z, R(-.7, .7), R(5, 9), R(-.7, .7), R(.45, .7), R(.07, .12), c);
      this.ripple(x, z, .25, 2.2, .6, .9); return;
    }
    const gnd = y - this.ground(x, z) < 1.6, G0 = gnd && !o.metal ? this.surface(x, z) : null; this.flash(p, .45, 1.15, .9, .07, 0xffe0a0, 9);
    if (!G0 || G0.k === 'metal') { this.sparks(p, 5, G0 ? Y : o.dir ? T3.copy(o.dir).negate() : null, {speed: 20}); if ((o.metal || G0) && Math.random() < .25) this.snd.ricochet({p}); if (Math.random() < .4) this.pf(x, y, z, 0, 1, 0, .5, .12, .4, 0x6a6a6e, 0xb0b0b0, 2, 0, .5, .5); return; }
    // a narrow spurt of earth, sand or snow and a small cloud at its foot
    this.pf(x, y + .1, z, R(-1, 1), R(.6, 2), R(-1, 1), R(.5, .9), .2, R(.55, .85), G0.l, G0.l, 2, 0, .5, .55);
    for (let i = 0; i < 3; i++) this.pf(x, y, z, R(-.5, .5), R(4, 8) * (1 + i * .15), R(-.5, .5), R(.4, .6), .15, R(.24, .36) * (1 - i * .15), G0.d, G0.l, 1.5, 17, 0, .9, 0, -1, y - .3);
    if (Math.random() < .35 * G0.spark) this.sparks(p, 3, Y, {speed: 15});
  }
  flak(p, o = {}) { // Aegis: a pale ball with a ring of golden splinters. Vex: a black burst with a fiery heart
    p = at3(p); const v = this._sd(o) === 'v'; this.flash(p, 2.2, 4.2, 1, .12, v ? 0xffa04a : 0xfff0c0, 9);
    for (let i = 0, n = this.N(v ? 6 : 3); i < n; i++) { const d = rdir(-1); this.pf(p.x, p.y, p.z, d.x * 6, d.y * 6, d.z * 6, R(.3, .5), .7, 1.5, 0x2a2624, 0x4a4644, 5, 0, 0, .95, 1.2); }
    for (let i = 0, n = this.N(6); i < n; i++) { const d = rdir(-1); this.pf(p.x + d.x * .7, p.y + d.y * .7, p.z + d.z * .7, d.x * 3, d.y * 2.4, d.z * 3, R(1.3, 2.4), .7, R(1.2, 1.9), v ? 0x26252a : 0x6b7078, v ? 0x68656a : 0xb9bfc6, 1.6, -.2, 1, .75); }
    this.sparks(p, v ? 7 : 12, null, {speed: v ? 28 : 38, up: -1, col: v ? [0xffb04a, 0xff5a24] : [0xffffff, 0xffd98a], g: 12, life: [.2, .45]}); this.fade('bub', p, null, .4, 4.2, .35, .2); this.snd.flak({p});
  }
  muzzle(p, dir, sc = 1, o = {}) {
    p = at3(p); const d = new V().copy(dir).normalize(), x = p.x, y = p.y, z = p.z; let sx = -d.z, sz = d.x; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
    const c = o.col ?? SIDE[this._sd(o)].mz; this.flash(T1.copy(p).addScaledVector(d, .35 * sc), 1.3 * sc, 2.3 * sc, 1, R(.05, .08), c, 9);
    // tongue of flame straight out of the barrel, side jets for the muzzle brake
    for (let i = 0; i < 3; i++) this.pf(x + d.x * (i * .75 + .2) * sc, y + d.y * (i * .75 + .2) * sc, z + d.z * (i * .75 + .2) * sc, d.x * 9 * sc, d.y * 9 * sc, d.z * 9 * sc, R(.06, .1) + sc * .015, .5 * sc, (.95 - i * .24) * sc, c, c, 6, 0, 0, 1, 1, 10);
    if (sc > .6) for (const s of [-1, 1]) this.pf(x + sx * s * .4 * sc, y, z + sz * s * .4 * sc, sx * s * 9 * sc, 0, sz * s * 9 * sc, R(.06, .09), .3 * sc, .6 * sc, c, c, 7, 0, 0, 1, 1, 10);
    if (sc >= .5) for (let i = 0, n = this.N(sc < .8 ? .4 : 1 + 3 * sc); i < n; i++) { const v = R(3, 8) * sc, s = R(-1.6, 1.6) * sc; this.pf(x + d.x * .8 * sc, y + d.y * .8 * sc, z + d.z * .8 * sc, d.x * v + sx * s, d.y * v + R(-.4, 1.2) * sc, d.z * v + sz * s, R(.8, 1.7), .4 * sc, R(.9, 1.5) * sc, 0x8d8b88, 0xcfcdc9, 2.6, -.6, .8, .6, i % 2 ? .5 : 0); }
    if (sc >= 1.4) this.fade('ring', T1.copy(p).addScaledVector(d, .8 * sc).clone(), qFrom(d), .5 * sc, 3.4 * sc, .5, .26);
    if (sc >= .8 && !o.noDust) { const gy = this.surf(x, z); if (y - gy < 2 + sc * 1.8) this.dust(T3.set(x + d.x * sc, gy, z + d.z * sc), sc * .7); }
    if (sc > .5) this.light(p, 70 * sc, 0xffb060, 30 + sc * 8, .16);
  }
  // ---------- projectiles ----------
  // how much a straight path from a to b must bulge upward to clear the ground
  _lift(a, b) { let h = 0; const L = a.distanceTo(b); if (L < 25) return 0; for (let i = 1; i < 9; i++) { const u = i / 9, y = a.y + (b.y - a.y) * u, g = this.surf(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u) + .8; if (g > y) h = Math.max(h, (g - y) / (4 * u * (1 - u))); } return Math.min(h, L * .3); }
  _proj(type, s = 1, side = this.side) { const pr = {side, p: new V(), v: new V(0, 0, 1), q: new THREE.Quaternion(), t: -this._late, type, s, tr: null, dead: false, tick: null}; this.proj.push(pr); return pr; }
  _face(pr) { if (pr.v.lengthSq() > 1e-8) pr.q.setFromUnitVectors(Z, S.copy(pr.v).normalize()); }
  bullet(from, to, speed = 170, o = {}) {
    const a = at3(from), b = at3(to), L = Math.max(.01, a.distanceTo(b)), T = L / speed, h = this._lift(a, b), len = o.len ?? 7, w = o.w ?? .13, c = rgb(o.col ?? SIDE[this._sd(o)].tr), pr = this._proj(null); pr.p.copy(a); pr.v.copy(b).sub(a).multiplyScalar(1 / T);
    pr.tick = dt => {
      pr.t += dt; if (o.track) at3(o.track, b); /* a moving target: the round ends on it */ const u = Math.max(0, Math.min(1, pr.t / T)), u0 = Math.max(0, u - len / L), y = k => a.y + (b.y - a.y) * k + 4 * h * k * (1 - k); pr.p.set(a.x + (b.x - a.x) * u, y(u), a.z + (b.z - a.z) * u);
      if (pr.t - dt < T) this.lines.put(a.x + (b.x - a.x) * u0, y(u0), a.z + (b.z - a.z) * u0, pr.p.x, pr.p.y, pr.p.z, w * .4, w, c[0], c[1], c[2], 1, .5 + w * 7, .7, .5, .1);
      if (u >= 1) { if (o.onHit) o.onHit(b); else if (o.hit !== false) this.hitSmall(b, {metal: o.metal, dir: pr.v}); return false; } return true;
    };
    return pr;
  }
  ballistic(from, to, T, g) { return to.clone().sub(from).divideScalar(T).add(new V(0, .5 * g * T, 0)); }
  // exact ballistic flight: leaves a, lands on b after T seconds. each(pr, dt) runs every frame, end() on arrival
  _arc(type, a, b, T, g, s, each, end, side = this.side) {
    const v0 = this.ballistic(a, b, T, g), pr = this._proj(type, s, side); pr.p.copy(a); pr.v.copy(v0); pr.T = T; this._face(pr);
    pr.tick = dt => { pr.t += dt; const t = Math.min(T, pr.t); pr.p.set(a.x + v0.x * t, a.y + v0.y * t - .5 * g * t * t, a.z + v0.z * t); pr.v.set(v0.x, v0.y - g * t, v0.z); this._face(pr); if (each) each(pr, dt); if (pr.t >= T) { end(b); return false; } return true; };
    return pr;
  }
  shell(from, to, sc = 1, o = {}) {
    const f = this._sd(o), a = at3(from), b = at3(to), T = Math.max(.05, a.distanceTo(b) / (o.speed ?? 120)), g = Math.max(9, 8 * this._lift(a, b) / (T * T)), s = .5 + sc * .38;
    const tr = this.trails.add({w0: .09 * s, w1: .36 * s, life: .22, c0: 0xd8d2c8, c1: 0xf2efe9, alpha: .26, step: 3}), c = o.col ?? SIDE[f].sh, len = f === 'v' ? 6.5 : 4;
    const pr = this._arc('shell', a, b, T, g, s, pr => { const L = Math.min(len * s, pr.v.length() * pr.t); this.trace(pr.p, pr.v, L, (f === 'v' ? .13 : .18) * s, c, 1.2); this.glow(pr.p.x, pr.p.y, pr.p.z, .75 * s, c, .5); this.trails.push(tr, pr.p.x, pr.p.y, pr.p.z, this.time); }, p => { if (o.onHit) o.onHit(p); else this.explode(p, sc); }, f);
    pr.tr = tr; this.trails.push(tr, a.x, a.y, a.z, this.time); return pr;
  }
  // a gun shell: a solid body with a glowing base and a short hot streak. No smoke trail, that belongs to rockets. o.big: size of the body for heavy guns
  artillery(from, to, sc = 1.6, T = 3, o = {}) {
    const f = this._sd(o), hc = SIDE[f].sh, a = at3(from), b = at3(to), d = a.distanceTo(b), g = o.g ?? Math.min(32, 8 * Math.max(26, d * .4, this._lift(a, b)) / (T * T)), s = Math.max(.55 + Math.min(3.2, sc) * .22, o.big || 0), tr = this.trails.add({w0: .1 * s, w1: .3 * s, life: .38, c0: 0xffe2b8, c1: 0xe9e6e1, alpha: .34, step: Math.max(2, d / T * .04), heat: .5}); let w = false;
    const pr = this._arc(o.body ?? 'arty', a, b, T, g, s, pr => {
      const p = pr.p, v = pr.v, l = v.length() || 1, k = 1.1 * s / l; this.trails.push(tr, p.x, p.y, p.z, this.time); this.trace(T1.set(p.x - v.x * k, p.y - v.y * k, p.z - v.z * k), v, Math.min(5.5 * s, l * pr.t), .24 * s, hc, 1.5); this.glow(p.x - v.x * k, p.y - v.y * k, p.z - v.z * k, 1.15 * s, hc, .75);
      if (!w && T - pr.t < 1.1) { w = true; this.snd.whistle(Math.min(1.05, T - pr.t), {p: b}); }
    }, p => { if (o.onHit) o.onHit(p); else this.explode(p, sc); }, f);
    pr.tr = tr; this.trails.push(tr, a.x, a.y, a.z, this.time); return pr;
  }
  // an explosion as wide as the damage it does: a fireball, a wall of dust that rolls out to the edge (aoe metres), a bright ring that marks it
  areaBlast(p, aoe = 8, sc = 1) {
    p = at3(p).clone(); const k = Math.min(7, Math.max(sc, aoe / 9)); this.explode(p, k); if (aoe < 13) return; const water = this.isWater(p.x, p.z), G0 = this.surface(p.x, p.z), y = (water ? this.wl : this.ground(p.x, p.z)) + .5, t = .35 + aoe / 90, c = water ? this.foam : G0.l;
    this.fade('ring', new V(p.x, y, p.z), null, aoe * .2, aoe * 1.08, .95, t, 0xffe0a8, 1.1, {band: .16}); this.fade('ring', new V(p.x, y + .3, p.z), null, aoe * .15, aoe, .6, t * 2.2, c, 1.3, {band: .34});
    for (let i = 0, n = this.N(8 + aoe * .42); i < n; i++) { const a = (i + R(-.4, .4)) / n * TAU, v = aoe * R(2, 2.7), cs = Math.cos(a), sn = Math.sin(a), x = p.x + cs * aoe * .22, z = p.z + sn * aoe * .22; this.pf(x, y + R(.2, 1.2), z, cs * v, R(.5, 3), sn * v, R(1.1, 2.1), aoe * .07, aoe * R(.15, .24), c, c, 2.9, -.1, .5, .62); }
    if (aoe >= 26) for (let i = 0, n = this.N(4 + aoe * .16); i < n; i++) { const a = R(0, TAU), q = aoe * Math.sqrt(Math.random()) * .62; this.pf(p.x + Math.cos(a) * q, y + 1, p.z + Math.sin(a) * q, Math.cos(a) * 3, R(5, 11), Math.sin(a) * 3, R(.9, 1.6), aoe * .06, aoe * R(.12, .18), 0x2a2320, 0x6b625a, 2.2, -2, .4, .92, R(.8, 1.3)); } // fire over the whole ground it hit
  }
  _burner(pr, back, s, col = SIDE[pr.side].fl) { // rocket flame for this frame: a coloured tongue with a white core
    const l = pr.v.length() || 1, x = pr.p.x - pr.v.x / l * back, y = pr.p.y - pr.v.y / l * back, z = pr.p.z - pr.v.z / l * back, f = R(.85, 1.15) * s, c = rgb(col), L = (pr.side === 'v' ? 2.7 : 1.9) * f;
    this.lines.put(x - pr.v.x / l * L, y - pr.v.y / l * L, z - pr.v.z / l * L, x, y, z, .03 * s, .25 * s, c[0], c[1], c[2], 1, .8, 1, .7, 0); this.glow(x, y, z, 1.15 * f, col, .75);
  }
  missile(from, to, T = 1.6, sc = .8, o = {}) { // o.g: fly the exact ballistic arc of a barrage rocket (leaves in the launcher's direction)
    if (o.g) {
      const f = this._sd(o), F = SIDE[f], a = at3(from), b = at3(to), s = .75 + Math.min(1.2, sc * .35), tr = this.trails.add({w0: .2 * s, w1: .85 * s, life: 1.7, c0: F.s0, c1: F.s1, alpha: .75, step: Math.max(1.5, a.distanceTo(b) / T * .045), heat: F.heat});
      const pr = this._arc(o.body ?? 'rocket', a, b, T, Math.max(o.g, 8 * this._lift(a, b) / (T * T)), s, pr => { if (pr.t < T * .7) this._burner(pr, 1.2 * s, s); this._tail(pr, 1.3 * s); }, p => { if (o.onHit) o.onHit(p); else this.explode(p, sc); }, f);
      pr.tr = tr; this.trails.push(tr, a.x, a.y, a.z, this.time); this.flash(a, 1, 2.2, 1, .1, F.fl, 9); this.snd.rocket({p: a, f}); return pr;
    }
    const f = this._sd(o), F = SIDE[f], a = at3(from), b = at3(to), dx = b.x - a.x, dz = b.z - a.z, L = a.distanceTo(b), sd = R(-.2, .2), c = new V(a.x + dx * .3 - dz * sd, a.y + (b.y - a.y) * .3 + Math.max(L * R(.14, .26), this._lift(a, b) * 1.6), a.z + dz * .3 + dx * sd), s = .75 + Math.min(1.4, sc * .4);
    const tr = this.trails.add({w0: .24 * s, w1: 1.05 * s, life: 2, c0: F.s0, c1: F.s1, alpha: .8, step: Math.max(1.5, L / T * .045), heat: F.heat}), pr = this._proj(o.body ?? (sc < .75 ? 'rocket' : 'missile'), s, f); pr.tr = tr; this.trails.push(tr, a.x, a.y, a.z, this.time); pr.p.copy(a); pr.v.copy(c).sub(a); this._face(pr);
    pr.tick = dt => {
      pr.t += dt; const u = Math.min(1, (Math.max(0, pr.t) / T) ** 1.25), i = 1 - u, p = pr.p, x = p.x, y = p.y, z = p.z;
      p.set(a.x * i * i + 2 * c.x * i * u + b.x * u * u, a.y * i * i + 2 * c.y * i * u + b.y * u * u, a.z * i * i + 2 * c.z * i * u + b.z * u * u); void x; void y; void z;
      pr.v.set((c.x - a.x) * i + (b.x - c.x) * u, (c.y - a.y) * i + (b.y - c.y) * u, (c.z - a.z) * i + (b.z - c.z) * u); this._face(pr); this._burner(pr, 1.3 * s, s); this._tail(pr, 1.4 * s);
      if (u >= 1) { if (o.onHit) o.onHit(b); else this.explode(b, sc); return false; } return true;
    };
    this.snd.missile({p: a, f, v: .7}); return pr;
  }
  _tail(pr, back) { if (!pr.tr) return; const l = pr.v.length() || 1; this.trails.push(pr.tr, pr.p.x - pr.v.x / l * back, pr.p.y - pr.v.y / l * back, pr.p.z - pr.v.z / l * back, this.time); }
  // o.to and o.T: the exact point and moment of impact (the fall is fitted to them)
  bomb(from, vel, sc = 1.4, o = {}) { // leaves the bay level, wobbles, then noses over and falls point first
    const pr = this._proj('bomb', o.scale ?? .75 + sc * .22, this._sd(o)); at3(from, pr.p); pr.v.copy(vel); const a0 = pr.p.clone(), v0 = o.T ? this.ballistic(a0, at3(o.to), o.T, 30) : null; if (v0) pr.v.copy(v0); let w = false; const nose = pr.v.clone(); if (nose.lengthSq() < 1e-4) nose.set(0, -1, 0); nose.normalize(); const ph = R(0, 6), side = new V(-nose.z, 0, nose.x), roll = R(-1.2, 1.2);
    pr.tick = dt => {
      const p = pr.p, x0 = p.x, y0 = p.y, z0 = p.z; pr.t += dt; if (v0) { const t = Math.min(o.T, pr.t); p.set(a0.x + v0.x * t, a0.y + v0.y * t - 15 * t * t, a0.z + v0.z * t); pr.v.set(v0.x, v0.y - 30 * t, v0.z); } else { pr.v.y -= 30 * dt; p.addScaledVector(pr.v, dt); } nose.lerp(S.copy(pr.v).normalize(), 1 - Math.exp(-3.2 * dt)).normalize();
      const wb = .22 * Math.exp(-pr.t * 1.3); T1.copy(nose).addScaledVector(side, Math.sin(pr.t * 7 + ph) * wb); T1.y += Math.cos(pr.t * 6 + ph) * wb; pr.q.setFromUnitVectors(Z, T1.normalize()).multiply(Q1.setFromAxisAngle(Z, pr.t * roll)); const top = this.surf(p.x, p.z);
      if (!w && pr.v.y < 0) { const h = p.y - top, tt = (pr.v.y + Math.sqrt(pr.v.y * pr.v.y + 60 * Math.max(0, h))) / 30; if (tt < 1.6 && this.time - (this._lw || 0) > .5) { w = true; this._lw = this.time; this.snd.whistle(tt, {p, f: 1300}); } }
      if (v0 ? pr.t >= o.T : p.y <= top) { const k = Math.max(0, Math.min(1, (y0 - top) / Math.max(.001, y0 - p.y))); if (v0) p.copy(at3(o.to)); else p.set(x0 + (p.x - x0) * k, top, z0 + (p.z - z0) * k); if (o.onHit) o.onHit(p.clone()); else if (this.isWater(p.x, p.z)) this.splash(p, sc); else this.explode(p, sc); return false; } return true;
    };
    return pr;
  }
  // to: a position or a function (a moving ship): the torpedo keeps after it and hits after exactly o.T seconds. From a tube above water it drops in first
  torpedo(from, to, o = {}) {
    const a = at3(from), b = at3(to), L = Math.max(.1, Math.hypot(b.x - a.x, b.z - a.z)), T = o.T ?? Math.max(.6, L / (o.speed ?? 26)), h = a.y - this.wl, td = h > .2 ? Math.min(T * .5, Math.sqrt(h / 12.5)) : 0, y0 = Math.min(a.y, this.wl - .5), hold = h > .2 ? Math.min(.5, td * .5) : 0;
    this.snd.torpedoLaunch({p: a}); let wet = false; const enter = p => { wet = true; if (!this.isWater(p.x, p.z)) return; if (td) this.hitSplash(p, 1); for (let i = 0, n = this.N(5); i < n; i++) this.pf(p.x + R(-1, 1), this.wl + .1, p.z + R(-1, 1), R(-1, 1), R(1, 3), R(-1, 1), R(.7, 1.2), .25, .65, this.foam, this.foam2, 1.2, 3, 0, .5); this.ripple(p.x, p.z, .8, 5, .5, 1.4); };
    const pr = this._proj('torp', o.scale ?? 1.1, this._sd(o)), mk = () => this.trails.add({w0: .3, w1: 1.9, life: 3.2, c0: this.foam, c1: this.foam2, alpha: .85, step: 1.8, rise: 0, wind: 0, flat: true}); let acc = 0; pr.p.copy(a); pr.v.set(b.x - a.x, 0, b.z - a.z); this._face(pr); if (!td) enter(a);
    pr.tick = dt => {
      pr.t += dt; at3(to, b); const p = pr.p, t = Math.max(0, Math.min(T, pr.t)), u = (t / T) ** 1.2, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u, y1 = Math.min(b.y, this.wl - .9); let y;
      if (t < td) y = a.y - h * (t / td) ** 2; else { if (!wet) enter(T2.set(x, this.wl, z).clone()); const k = Math.min(1, (t - td) / Math.max(.3, (T - td) * .45)), e = k * k * (3 - 2 * k), s0 = td ? this.wl - .1 : y0; y = s0 + (y1 - s0) * e; if (this.isWater(x, z)) y = Math.max(y, Math.min(this.wl - .5, this.ground(x, z) + .5)); }
      pr.v.set(x - p.x, y - p.y, z - p.z); if (pr.v.lengthSq() > 1e-6) this._face(pr); p.set(x, y, z);
      if (t >= td) { const w = this.isWater(x, z); if (w) { if (!pr.tr || pr.tr.dead) pr.tr = mk(); this.trails.push(pr.tr, x, this.wl + .38, z, this.time); } else if (pr.tr) { pr.tr.done = true; pr.tr = null; } if (w && (acc += dt) > .07) { acc = 0; if (this.N(1)) this._jet(x + R(-.25, .25), this.wl, z + R(-.25, .25), R(-1, 1), R(1.6, 3), R(-1, 1), .4, .09, this.foam); } }
      if (pr.t >= T) { if (o.onHit) o.onHit(b.clone()); else { this.uwBlast(new V(b.x, y1, b.z), o.sc ?? 2.2); if (b.y > this.wl - 2.5) this.explode(new V(b.x, this.wl + 1.4, b.z), 1.1, {noWater: true, sound: false}); } return false; } return true;
    };
    return pr;
  }
  drop(o) { o.dead = true; }

  // ---------- guns ----------
  // machine-gun burst. o: {n, rate, spread, tracer (every nth), cal 'mg'|'hmg'|'mini', sc, metal, speed}
  mgBurst(from, to, o = {}) {
    const f = this._sd(o), n = o.n ?? 12, rate = o.rate ?? 11, spread = o.spread ?? 1.6, sc = o.sc ?? .45; this.snd.mgBurst(n, rate, {f, p: at3(from), cal: o.cal || 'mg'});
    for (let i = 0; i < n; i++) this.after(i / rate, () => {
      const m = at3(from), t = at3(to); t.x += R(-1, 1) * spread; t.y += R(-.4, .4) * spread; t.z += R(-1, 1) * spread; if (!o.metal) t.y = Math.max(t.y, this.surf(t.x, t.z));
      this.muzzle(m, T2.copy(t).sub(m).clone(), sc * R(.8, 1.2), {noDust: true, side: f}); const tr = i % (o.tracer ?? 3) === 0;
      this.bullet(m, t, o.speed ?? 200, {col: tr ? SIDE[f].tr2 : SIDE[f].tr, w: tr ? .15 : .07, len: tr ? 9 : 4, metal: o.metal, hit: o.hit, onHit: o.onHit});
    });
  }
  // rotary chaingun / minigun: spin-up, then a continuous stream that can walk across a line. o: {dur, rate, walk: Vector3, sc}
  chaingun(from, to, o = {}) {
    const f = this._sd(o), dur = o.dur ?? 1.6, rate = o.rate ?? 24, n = Math.floor(dur * rate), walk = o.walk || null, sc = o.sc ?? .5; if (o.sound !== false) this.snd.chaingun(dur, {f, p: at3(from), rate: Math.min(rate, 28)});
    for (let i = 0; i < n; i++) this.after((o.spin ?? .22) + i / rate, () => {
      const m = at3(from), t = at3(to), sp = o.spread ?? 1.1; if (walk) t.addScaledVector(walk, i / n - .5); t.x += R(-1, 1) * sp; t.z += R(-1, 1) * sp; t.y += R(-.3, .3) * sp; if (!o.metal) t.y = Math.max(t.y, this.surf(t.x, t.z));
      if (i % 2 === 0) this.muzzle(m, T2.copy(t).sub(m).clone(), sc * R(.8, 1.15), {noDust: true, col: o.mcol, side: f});
      this.bullet(m, t, o.speed ?? 230, {col: o.col ?? (i % 2 ? SIDE[f].tr2 : SIDE[f].tr), w: i % 2 ? .14 : .07, len: i % 2 ? 9 : 4.5, metal: o.metal});
    });
  }
  minigun(from, to, o) { this.chaingun(from, to, o); }
  // charged rail / sniper shot: instant bright line, vapour wake, muzzle shock ring, piercing impact
  rail(from, to, o = {}) {
    const col = o.col ?? 0x7fdcff, charge = o.sniper ? 0 : o.charge ?? .2, sc = o.sc ?? 1; this.snd[o.sniper ? 'sniper' : 'rail']({p: at3(from), charge, f: this._sd(o)});
    if (charge > 0) this.emit(charge, k => { at3(from, T1); this.glow(T1.x, T1.y, T1.z, (.6 + k * 1.8) * sc, col, .4 + k * .6); });
    const go = () => {
      const a = at3(from), b = at3(to), d = b.clone().sub(a), L = d.length() || 1; d.divideScalar(L);
      this.beam(a, b, {w: .13 * sc, glow: o.sniper ? .5 : 1.2, col, dur: o.sniper ? .22 : .45, coreDur: .16}); this.muzzle(a, d, (o.sniper ? .8 : 1.1) * sc, {col: o.sniper ? undefined : col, noDust: o.sniper});
      const q = qFrom(d); if (!o.sniper) for (let i = 0; i < 3; i++) this.fade('ring', a.clone().addScaledVector(d, 1 + i * 2.4), q, .3, (3.4 - i * .8) * sc, .6 - i * .12, .3 + i * .06, i ? 0xffffff : col);
      const tr = this.trails.add({w0: .1 * sc, w1: .55 * sc, life: o.sniper ? .7 : 1.3, c0: 0xe8f6ff, c1: 0xffffff, alpha: o.sniper ? .35 : .6, step: L / 40, rise: .2}); if (tr) { this.trails.push(tr, a.x, a.y, a.z, this.time); for (let i = 1; i <= 5; i++) this.trails.push(tr, a.x + d.x * L * i / 5, a.y + d.y * L * i / 5, a.z + d.z * L * i / 5, this.time); tr.done = true; }
      this.railHit(b, d, sc, col, o.metal);
    };
    if (charge > 0) this.after(charge, go); else go();
  }
  railHit(b, d, sc = 1, col = 0x7fdcff, metal = true) {
    if (metal) this.snd.clang({p: b, rate: sc > 1.2 ? .8 : 1});
    this.flash(b, 2 * sc, 4.4 * sc, 1, .14, col, 9); this.sparks(b, 14 * sc, d.clone().negate(), {speed: 26, col: [0xffffff, col, 0xffb43a]}); this.fade('ring', b, qFrom(d), .3, 3 * sc, .7, .28, col);
    for (let i = 0, n = this.N(3 * sc); i < n; i++) this.pf(b.x, b.y, b.z, R(-1, 1) - d.x * 2, R(1, 3), R(-1, 1) - d.z * 2, R(.9, 1.6), .4 * sc, 1.2 * sc, 0x5d5d62, 0xb9b9b9, 2, -.5, .8, .75, .4);
    if (b.y - this.surf(b.x, b.z) < 1) { this.scorch(b, 1.1 * sc); this.hitSmall(b); } this.light(b, 110 * sc, col); this.addShake(b, .12 * sc);
  }
  // one heavy bullet: a needle of light that crosses in a blink, a thin vapour line that lingers, a hard hit
  sniper(from, to, o = {}) {
    const f = this._sd(o), a = at3(from), b = at3(to), d = b.clone().sub(a), L = d.length() || 1, T = Math.max(.05, L / 900), c = rgb(o.col ?? SIDE[f].tr), pr = this._proj(null, 1, f); d.divideScalar(L); this.snd.sniper({p: a, f}); this.muzzle(a, d, .85, {noDust: true, side: f}); this.fade('ring', a.clone().addScaledVector(d, 1.2), qFrom(d), .3, 2.4, .55, .25);
    pr.p.copy(a); pr.v.copy(d).multiplyScalar(L / T); const tr = this.trails.add({w0: .05, w1: .3, life: .9, c0: 0xf2f6f8, c1: 0xffffff, alpha: .4, step: Math.max(2, L / 40), rise: .15}); pr.tr = tr; this.trails.push(tr, a.x, a.y, a.z, this.time);
    pr.tick = dt => { pr.t += dt; const u = Math.min(1, pr.t / T), u0 = Math.max(0, u - .55); pr.p.copy(a).addScaledVector(d, L * u); this.trails.push(tr, pr.p.x, pr.p.y, pr.p.z, this.time); if (pr.t - dt < T) this.lines.put(a.x + d.x * L * u0, a.y + d.y * L * u0, a.z + d.z * L * u0, pr.p.x, pr.p.y, pr.p.z, .02, .1, c[0], c[1], c[2], 1, .9, 1, .6, 0); if (u >= 1) { if (o.onHit) o.onHit(b); else this.armorHit(b, d, {sc: .9}); return false; } return true; };
    return pr;
  }
  // sustained laser beam, tracks moving ends. o: {dur, col, w}
  laser(from, to, o = {}) {
    const f = this._sd(o), dur = o.dur ?? 1.6, col = o.col ?? SIDE[f].en, w = o.w ?? .13, k0 = Math.min(3, .6 + w * 3), a = new V(), b = new V(); let sm = 0; this.snd.laser(dur, {p: at3(from), f});
    this.beam(from, to, {w, glow: .9, col, dur, coreDur: dur, flick: true, wob: .1, pulse: f === 'v'});
    return this.emit(dur, (k, dt, e) => {
      at3(to, b); at3(from, a); this.glow(b.x, b.y, b.z, R(1.6, 2.3) * k0, col, .95, 9); this.glow(a.x, a.y, a.z, R(1, 1.4) * k0, col, .8); const d = T3.copy(a).sub(b).normalize();
      this.sparks(b, 34 * dt, d.clone(), {speed: 15, col: [0xffffff, col, 0xffc04a], spread: .8}); if ((sm += dt) > .09) { sm = 0; this.pf(b.x, b.y, b.z, R(-.5, .5), R(1.5, 3), R(-.5, .5), R(.9, 1.6), .25 * k0, R(.6, 1) * k0, 0x4a4a4e, 0xa6a6a6, 1.5, -.5, .8, .7, .4); }
      if (!e.sc && k > .5 && b.y - this.surf(b.x, b.z) < 1.2) { e.sc = true; this.scorch(b, .9 * k0); } if (!e.li) { e.li = true; this.light(b, 90 * k0, col, 40, dur); }
    });
  }
  // plasma bolts, glowing blue or orange; arc: true for plasma artillery. o: {col:'blue'|'orange'|hex, n, interval, speed, arc, g, sc, spread}
  plasma(from, to, o = {}) {
    const f = o.side || o.faction ? this._sd(o) : o.col === 'orange' ? 'v' : o.col === 'blue' ? 'a' : this.side, col = o.col === 'orange' ? COL.orange : o.col === 'blue' ? COL.blue : o.col ?? (f === 'v' ? COL.orange : COL.blue), sc = o.sc ?? 1, n = o.n ?? 1;
    const one = () => {
      const a = at3(from), b = at3(to); if (o.spread) { b.x += R(-1, 1) * o.spread; b.z += R(-1, 1) * o.spread; b.y = this.surf(b.x, b.z); }
      this.snd.plasma({p: a, f, rate: o.arc ? .8 : 1}); this.flash(a, 1.4 * sc, 3.4 * sc, .95, .13, col, 9); this.light(a, 60 * sc, col, 40, .2);
      const L = a.distanceTo(b), T = Math.max(.05, L / (o.speed ?? (o.arc ? 55 : 75))), lift = this._lift(a, b), g = Math.max(o.arc ? Math.min(o.g ?? 22, 8 * Math.max(20, L * .35) / (T * T)) : 0, 8 * lift / (T * T));
      const tr = this.trails.add({w0: .5 * sc, w1: .2 * sc, life: .5, c0: col, c1: col, alpha: .55, step: Math.max(1, L / T * .04), rise: 0, wind: 0}); const c = rgb(col);
      const pr = this._arc(null, a, b, T, g, 1, pr => {
        const p = pr.p, q = 1 + .12 * Math.sin(pr.t * 47); this.glow(p.x, p.y, p.z, 2.5 * sc * q, col, .75); this.trails.push(tr, p.x, p.y, p.z, this.time); const l = pr.v.length() || 1, k = Math.min((f === 'v' ? 6 : 3) * sc, pr.v.length() * pr.t) / l;
        if (f === 'v') { const j = .9 * sc / l; this.lines.put(p.x - pr.v.x * j, p.y - pr.v.y * j, p.z - pr.v.z * j, p.x + pr.v.x * j, p.y + pr.v.y * j, p.z + pr.v.z * j, .62 * sc * q, .16 * sc, c[0], c[1], c[2], 1, 1.2, 1, .7, 1); } // Vex: a burning dart
        else { this.glow(p.x, p.y, p.z, 1.05 * sc * q, col, 1, 10); const sl = Math.hypot(pr.v.x, pr.v.z) || 1; for (let i = 0; i < 3; i++) { const an = pr.t * 13 + i * TAU / 3, r = 1.25 * sc, h = Math.cos(an) * r; this.glow(p.x - pr.v.z / sl * h, p.y + Math.sin(an) * r, p.z + pr.v.x / sl * h, .34 * sc, 0xffffff, 1, 10); } } // Aegis: an orb with three circling sparks
        this.lines.put(p.x - pr.v.x * k, p.y - pr.v.y * k, p.z - pr.v.z * k, p.x, p.y, p.z, .05, .5 * sc, c[0], c[1], c[2], .9, 1, .6, .7, 0);
      }, p => { if (o.onHit) o.onHit(p); else this.plasmaHit(p, sc * (o.arc ? 1.6 : 1), col); }); pr.tr = tr; this.trails.push(tr, a.x, a.y, a.z, this.time); return pr;
    };
    for (let i = 1; i < n; i++) this.after(i * (o.interval ?? .14), one); return one();
  }
  halo(col) { return new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}); }
  plasmaHit(p, sc = 1, col = COL.blue) {
    p = at3(p); const water = this.isWater(p.x, p.z) && p.y < this.wl + .8, x = p.x, y = p.y, z = p.z, dk = new THREE.Color(col).multiplyScalar(.55);
    this.flash(p, 2.4 * sc, 5.5 * sc, 1, .16, col, 9); this.flash(p, 2 * sc, 7 * sc, .6, .4, col); this.fade('bub', p, null, sc * .6, sc * 4.6, .75, .35, col);
    for (let i = 0, n = this.N(6 + 7 * sc); i < n; i++) { const d = rdir(-.1), v = R(5, 12) * sc; this.pf(x, y, z, d.x * v, d.y * v, d.z * v, R(.3, .6), sc * .5, sc * R(.25, .5), col, dk, 4.5, -1, 0, .95, 1, 10); }
    for (let i = 0, n = this.N(4 + 4 * sc); i < n; i++) { const d = rdir(0); this.pf(x + d.x * sc, y + d.y * sc, z + d.z * sc, d.x * 2 * sc, R(2, 4) * sc, d.z * 2 * sc, R(1.4, 2.6), sc * .5, sc * R(1.1, 1.9), 0x33333c, 0x8a8a94, 1.6, -.8, .9, .8); }
    this.sparks(p, 12 * sc, null, {col: [0xffffff, col], speed: 24 * Math.sqrt(sc), up: 0});
    if (water) this.splash(p, sc * .8, false); else if (y - this.ground(x, z) < 2) { this.fade('ring', p, null, sc, sc * 7, .8, .5, col); this.scorch(p, sc * 1.6); }
    this.light(p, 200 * sc * sc, col, 50); this.addShake(p, .25 * sc); this.snd.plasmaHit({p, rate: 1.1 - Math.min(.3, sc * .1)});
  }
  // unguided rocket artillery salvo. o: {n, interval, spread, sc, T}
  rocketSalvo(from, center, o = {}) {
    const f = this._sd(o), F = SIDE[f], n = o.n ?? 12, spread = o.spread ?? 12, sc = o.sc ?? .75;
    for (let i = 0; i < n; i++) this.after(i * (o.interval ?? .09), () => {
      const a = at3(Array.isArray(from) ? from[i % from.length] : from), b = at3(center), r = Math.sqrt(Math.random()) * spread, an = R(0, TAU); b.x += Math.cos(an) * r; b.z += Math.sin(an) * r; b.y = this.surf(b.x, b.z);
      const T = o.T ?? (1.4 + a.distanceTo(b) / 85), g = 22, w = R(1, 2.4), ph = R(0, 6), s = .8; this.snd.rocket({p: a, f}); const tr = this.trails.add({w0: .2, w1: .85, life: 1.7, c0: F.s0, c1: F.s1, alpha: .72, step: 2, heat: F.heat});
      const pr = this._arc('rocket', a, b, T, g, s, pr => { const k = Math.min(1, pr.t / T), e = Math.sin(Math.PI * k) * w; pr.p.x += Math.sin(pr.t * 7 + ph) * e; pr.p.z += Math.cos(pr.t * 6 + ph) * e; if (k < .75) this._burner(pr, 1.1 * s, .8); this._tail(pr, 1.2 * s); }, p => this.explode(p, sc), f); pr.tr = tr; this.trails.push(tr, a.x, a.y, a.z, this.time);
      const bk = pr.v.clone().normalize(); this.flash(a, 1, 2.2, 1, .1, 0xffb43a, 9); for (let j = 0, k = this.N(3); j < k; j++) { const v = R(5, 11); this.pf(a.x - bk.x * 1.5, a.y - bk.y * 1.5, a.z - bk.z * 1.5, -bk.x * v + R(-1.5, 1.5), Math.max(-1, -bk.y * v) + R(0, 1.5), -bk.z * v + R(-1.5, 1.5), R(1.3, 2.4), .5, R(1.3, 2.1), 0xb9b6b1, 0xe8e6e2, 2.2, -.4, .8, .75); }
    });
  }
  howitzer(from, to, o = {}) {
    const a = at3(from), b = at3(to), T = o.T ?? Math.min(6, Math.max(2.6, 2 + a.distanceTo(b) / 45)), pr = this.artillery(a, b, o.sc ?? 2.2, T, o);
    this.muzzle(a, pr.v, o.muzzle ?? 2, {side: this._sd(o)}); this.snd.arty({p: a, f: this._sd(o)}); return pr;
  }
  mortar(from, to, o = {}) {
    const f = this._sd(o), a = at3(from), b = at3(to), T = o.T ?? (2.2 + a.distanceTo(b) / 70), sc = o.sc ?? 1.1; let w = false; this.snd.mortar({p: a, f});
    const tr = this.trails.add({w0: .12, w1: .5, life: 1.1, c0: 0xc4c0ba, c1: 0xeae7e2, alpha: .55, step: 1.8}), pr = this._arc('mortar', a, b, T, 40, .95, pr => { this.trails.push(tr, pr.p.x, pr.p.y, pr.p.z, this.time); this.glow(pr.p.x, pr.p.y, pr.p.z, .7, SIDE[f].sh, .4); if (!w && T - pr.t < .8) { w = true; this.snd.whistle(Math.min(.78, T - pr.t), {p: b, f: 2300}); } }, p => this.explode(p, sc), f); pr.tr = tr; this.trails.push(tr, a.x, a.y, a.z, this.time);
    this.muzzle(a, pr.v, .8, {noDust: true, side: f}); this.dust(a, .6); return pr;
  }
  // flak cannon: fast tracers that burst near an aircraft. o: {n, interval, spread, hit: Object3D, hitR, onHit}
  flakSalvo(from, target, o = {}) {
    const f = this._sd(o), n = o.n ?? 10;
    for (let i = 0; i < n; i++) this.after(i * (o.interval ?? .2), () => {
      const a = at3(from), tp = at3(target).add(rdir(-1).multiplyScalar(R(1, o.spread ?? 8))); this.snd.flakGun({p: a, f}); this.muzzle(a, T2.copy(tp).sub(a).clone(), .9, {noDust: true, side: f});
      this.bullet(a, tp, 260, {col: SIDE[f].tr2, w: .13, len: 6, onHit: p => { this.flak(p, {side: f}); if (o.hit && p.distanceTo(at3(o.hit)) < (o.hitR ?? 4.5)) (o.onHit || (t => this.aircraftHit(t)))(o.hit); }});
    });
  }
  // homing anti-air missile: always arrives, however the target turns. o: {speed, sc, T, onHit(target)}
  aaMissile(from, target, o = {}) {
    const a = at3(from), e = at3(target), L = a.distanceTo(e), T = o.T ?? Math.max(.35, .3 + L / (o.speed ?? 80)), s = o.scale ?? .9, f = this._sd(o), F = SIDE[f], cr = !o.body && s >= 1.25, c = o.dir ? a.clone().addScaledVector(at3(o.dir).normalize(), Math.max(6, L * .3)) : new V(a.x + (e.x - a.x) * .18, a.y + Math.max(6, L * .16), a.z + (e.z - a.z) * .18), pr = this._proj(o.body ?? (cr ? 'cruise' : 'missile'), cr ? s * .85 : s, f); this.snd.missile({p: a, f}); this.flash(a, 1, 2.4, .9, .1, F.fl, 9); let wet = a.y < this.wl - .3 && this.isWater(a.x, a.z); if (wet) this.foamPatch(a.x, a.z, 3 * s, .7, 2.4); else if (a.y - this.surf(a.x, a.z) < 6) this.dust(a, .5, 0xd8d8d8);
    pr.tr = this.trails.add({w0: .24, w1: s, life: 2.2, c0: F.s0, c1: F.s1, alpha: .8, step: Math.max(1.5, L / T * .045), heat: F.heat}); pr.p.copy(a); pr.v.copy(c).sub(a); this._face(pr); let hop = 0, lift = 0;
    pr.tick = dt => {
      pr.t += dt; at3(target, e); const u = Math.min(1, (Math.max(0, pr.t) / T) ** 1.35), i = 1 - u, p = pr.p; p.set(a.x * i * i + 2 * c.x * i * u + e.x * u * u, a.y * i * i + 2 * c.y * i * u + e.y * u * u, a.z * i * i + 2 * c.z * i * u + e.z * u * u);
      if (!wet && u > .06 && u < .94) { const g = this.ground(p.x, p.z) + 1.2; if (p.y < g) hop = Math.max(hop, g - p.y); } if (hop) { lift += (hop - lift) * Math.min(1, dt * 9); p.y += lift * Math.min(1, u * 12, (1 - u) * 8); } // follow the ground over a rise
      if (wet && p.y >= this.wl) { wet = false; this.hitSplash(p, 1.6 * s); this.snd.splash(.5, {p}); }
      pr.v.set((c.x - a.x) * i + (e.x - c.x) * u, (c.y - a.y) * i + (e.y - c.y) * u, (c.z - a.z) * i + (e.z - c.z) * u); this._face(pr); if (!wet) { this._burner(pr, (cr ? 1.7 : 1.35) * s, s); this._tail(pr, (cr ? 1.8 : 1.45) * s); }
      if (u >= 1) { if (!o.noBlast) this.explode(p.clone(), o.sc ?? .7, {air: true}); (o.onHit || (t => this.aircraftHit(t, {dur: 1.6})))(target); return false; } return true;
    };
    return pr;
  }
  // an aircraft is hit: air burst plus a trail of fire and black smoke that follows it. Returns the trail {stop()}.
  aircraftHit(obj, o = {}) { const p = at3(obj); this.sparks(p, 14, null, {speed: 22}); this.flash(p, 1.5, 3.5, 1, .12, 0xffd890, 9); this.snd.clang({p}); return this.em.length > 120 ? {stop: NOP} : this.burnTrail(obj, o.dur ?? 6, o.sc ?? 1); } // in a mass fight the bursts are enough
  burnTrail(obj, dur = 6, sc = 1, off = null) {
    const p = new V(), l = new V(1e9, 0, 0), tr = this.trails.add({w0: .6 * sc, w1: 2.1 * sc, life: 2.4, c0: 0x2a2828, c1: 0x6a6664, alpha: .85, step: 2, heat: .3, rise: 1}); let still = 0;
    const em = this.emit(dur, (k, dt) => {
      if (obj.isObject3D && !obj.parent) { em.dead = true; if (tr) tr.done = true; return; } // the aircraft is gone: stop, never burn in empty air
      at3(obj, p); if (off) p.add(off); still = p.distanceToSquared(l) < 1e-4 && dt > 0 ? still + dt : 0; l.copy(p); if (still > .3) { em.dead = true; if (tr) tr.done = true; return; }
      const f = 1 - k * .6; if (tr && !tr.done) { this.trails.push(tr, p.x, p.y, p.z, this.time); if (k >= 1) tr.done = true; }
      for (let i = 0, n = this.chance(22 * f, dt); i < n; i++) this.pf(p.x + R(-.4, .4) * sc, p.y + R(-.3, .3) * sc, p.z + R(-.4, .4) * sc, R(-1, 1), R(-.5, 1.5), R(-1, 1), R(.25, .5), .6 * sc, R(1, 1.5) * sc, 0x2a2422, 0x3a3634, 2, -2, 0, .95, 1.1); if (Math.random() < 5 * dt) this.sparks(p, 3, null, {speed: 12});
    }), stop = em.stop; em.stop = () => { stop.call(em); if (tr) tr.done = true; }; return em;
  }
  // depth charge: lobbed off a ship, sinks, detonates under water. o: {depth, fuse, sc}
  depthCharge(from, to, o = {}) {
    const a = at3(from), b = at3(to), sc = o.sc ?? 2, T = o.T ?? (1.1 + a.distanceTo(b) / 40); b.y = this.surf(b.x, b.z); this.snd.depthCharge({p: a}); this.pf(a.x, a.y, a.z, 0, 3, 0, 1, .4, 1.3, 0xaaa7a2, 0xe2e2e2, 2, -.3, .8, .7);
    const f = this._sd(o); return this._arc('dc', a, b, T, o.g ?? 25, .95, pr => { pr.q.setFromAxisAngle(S.set(1, 0, 0), pr.t * 6); }, () => {
      if (!this.isWater(b.x, b.z)) { b.y = this.surf(b.x, b.z); this.explode(b, sc * .6); return; }
      this.hitSplash(b, .9); this.snd.splash(.4, {p: b}); const dive = this._proj('dc', .95, f), fuse = o.fuse ?? 1.3; dive.p.copy(b); let ac = 0;
      dive.tick = dt => { dive.t += dt; dive.p.y = Math.max(this.wl - (o.depth ?? 7), this.ground(b.x, b.z) + .3, dive.p.y - dt * 6); if ((ac += dt) > .1) { ac = 0; this.pf(b.x + R(-.4, .4), this.wl + .1, b.z + R(-.4, .4), 0, R(.3, .8), 0, R(.6, 1), .15, .38, this.foam, this.foam2, 1, 0, 0, .5); } if (dive.t >= fuse) { this.uwBlast(dive.p, sc); if (o.onHit) o.onHit(dive.p); return false; } return true; };
    }, f);
  }
  hitSplash(p, sc = 1) { // a small splash without flash or boom (bullets, dropped charges, debris)
    if (!this.isWater(p.x, p.z)) return; const y = this.wl, c = this.hot ? 0xffa03a : this.foam;
    for (let i = 0, n = this.N(7 * sc + 2, 'spark'); i < n; i++) { const a = R(0, TAU), v = R(.5, 3) * sc; this._jet(p.x + Math.cos(a) * .3 * sc, y, p.z + Math.sin(a) * .3 * sc, Math.cos(a) * v, R(5, 10) * Math.sqrt(sc), Math.sin(a) * v, R(.6, .95), R(.1, .17) * Math.sqrt(sc), c); }
    this.ripple(p.x, p.z, .4 * sc, 4 * sc, .6, 1.2);
  }
  // underwater detonation: flash in the water, surface dome, then a tall white column and a foam ring
  uwBlast(p, sc = 2, o = {}) {
    p = at3(p); if (!this.isWater(p.x, p.z)) return this.explode(p.setY(this.surf(p.x, p.z)), sc * .7); const s = new V(p.x, this.wl, p.z), sq = Math.sqrt(sc), y = this.wl;
    this.flash(s, sc * 2.4, sc * 6, .6, .3, 0xaef2ff); this.foamPatch(s.x, s.z, sc * 5, .9, 5);
    for (let i = 0, n = this.N(12); i < n; i++) { const a = R(0, TAU), r = R(0, 1) * sc; this.pf(s.x + Math.cos(a) * r, y, s.z + Math.sin(a) * r, Math.cos(a) * 2 * sq, R(2, 5) * sq, Math.sin(a) * 2 * sq, R(.6, .9), .5 * sc, 1.1 * sc, this.foam, this.foam2, 2, 6, 0, .7, 0, -1, y - .4); }
    this.after(.2, () => {
      this.splash(s, sc * 1.25, false);
      for (let i = 0, n = this.N(12 + 7 * sc, 'spark'); i < n; i++) { const k = Math.random(), a = R(0, TAU), v = R(0, 1.6) * (1.2 - k); this._jet(s.x + Math.cos(a) * .4 * sc, y, s.z + Math.sin(a) * .4 * sc, Math.cos(a) * v, R(13, 17) * sq * (1 + .8 * k), Math.sin(a) * v, R(1.5, 2.2), R(.22, .36) * Math.pow(sc, .8), i % 3 ? this.foam : this.foam2); }
      for (let i = 0, n = this.N(5 * sc); i < n; i++) { const k = Math.random(); this.pf(s.x + R(-.4, .4) * sc, y, s.z + R(-.4, .4) * sc, R(-.8, .8), R(12, 25) * sq, R(-.8, .8), R(1.3, 2), .4 * sc, R(.6, .95) * sc * (1.2 - k * .4), this.foam, this.foam2, .6, 21, .3, .62, 0, -1, y - .4); }
      this.ripple(s.x, s.z, sc * 1.5, sc * 13, .55, 3);
    });
    this.addShake(s, .4 * sc); if (!o.noSound) this.snd.uwBoom(sc, {p: s});
  }
  // heavy bomber carpet bombing: bombs released at intervals from a moving plane. o: {n, interval, sc, vel}
  carpetBomb(plane, o = {}) {
    const n = o.n ?? 16, iv = o.interval ?? .12, vel = o.vel ? o.vel.clone() : new V(), cur = new V(), prev = new V(); let have = false, acc = iv, k = 0;
    return this.emit(n * iv + .05, (u, dt) => {
      at3(plane, cur); if (have && !o.vel && dt > 0) vel.lerp(T1.copy(cur).sub(prev).divideScalar(dt), .5); prev.copy(cur); have = true;
      acc += dt; while (acc >= iv && k < n) { acc -= iv; const l = Math.hypot(vel.x, vel.z) || 1, s = k % 2 ? 1.4 : -1.4; this.bomb(new V(cur.x - vel.z / l * s, cur.y - 1.2, cur.z + vel.x / l * s), new V(vel.x * .95 + R(-.5, .5), -2, vel.z * .95 + R(-.5, .5)), o.sc ?? 1.6); k++; }
    });
  }
  // armour / shield impacts
  armorHit(p, dir = null, o = {}) {
    p = at3(p); const sc = o.sc ?? 1, nrm = dir ? new V().copy(dir).normalize().negate().add(T2.set(0, .4, 0)).normalize() : Y.clone();
    this.flash(p, 1.2 * sc, 2.4 * sc, 1, .08, 0xffe6a0, 9); this.sparks(p, 13 * sc, nrm, {speed: 30 * sc, spread: .6, g: 24, life: [.25, .6]}); this._spark(p.x, p.y, p.z, nrm.x * 65 + R(-20, 20), nrm.y * 65 + R(-10, 20), nrm.z * 65 + R(-20, 20), .35, 4, 0, 0xfff2b0, .09, .06);
    this.pf(p.x, p.y, p.z, nrm.x * 2, nrm.y * 2, nrm.z * 2, R(.6, 1), .25 * sc, .8 * sc, 0x55555a, 0xa8a8a8, 2, -.4, .6, .7, .4); if (sc >= 1) { this.snd.clang({p}); this.light(p, 40, 0xffe0a0, 30, .15); } else this.snd.ricochet({p});
  }
  shieldHit(p, center, radius = 6, o = {}) {
    p = at3(p); const c = at3(center), col = o.col ?? COL.aegis, sc = o.sc ?? 1, n = p.clone().sub(c).normalize(), hp = c.clone().addScaledVector(n, radius); let dome = null;
    for (const d of this.domes) if (d.parent && Math.abs(d.getWorldPosition(T1).distanceTo(c)) < radius * .5 + 1) dome = d;
    if (dome) dome.userData.hit(hp, sc); else this.fade('bub', c, null, radius, radius * 1.03, .7, .45, col);
    this.flash(hp, 1.2 * sc, 3 * sc, .95, .16, col, 9); this.fade('ring', hp, qFrom(n), .5, 4 * sc, .8, .35, col); this.sparks(hp, 9, n, {col: [0xffffff, col], speed: 18, g: 6, spread: .9}); this.light(hp, 70, col, 40, .2); this.snd.zap({p: hp});
  }
  // a shield bubble that stays. Returns its mesh: mesh.userData.hit(point, sc) sends a ripple over it, mesh.userData.set(0..1) sets the
  // strength (0 = down). Move or scale the mesh freely; remove it with scene.remove(mesh) or fx.removeDome(mesh).
  shieldDome(center, radius = 6, col = COL.aegis) {
    const m = new THREE.Mesh(this._domeG || (this._domeG = new THREE.SphereGeometry(1, 48, 32)), domeMaterial(this.U, col)), u = m.material.uniforms; at3(center, m.position); m.scale.setScalar(radius); u.uR.value = radius; m.renderOrder = 7; let i = 0;
    m.userData.hit = (p, sc = 1) => { m.updateMatrixWorld(); const l = m.worldToLocal(at3(p)).normalize(); u.uHit.value[i++ % DOME_HITS].set(l.x, l.y, l.z, this.time); void sc; }; m.userData.set = k => { u.uK.value = k; m.visible = k > .01; }; m.userData.isDome = true;
    this.domes.push(m); this.scene.add(m); return m;
  }
  removeDome(m) { if (!m) return; m.removeFromParent(); m.material.dispose(); this.domes = this.domes.filter(d => d !== m); }
  // ---------- fires, smoke and wrecks ----------
  burn(p, dur = 12, sc = 1, o = {}) {
    const spread = o.spread ?? sc * .8, c = at3(p), mv = !(p && p.isVector3), sq = Math.sqrt(sc);
    if (!mv && this.isWater(c.x, c.z) && c.y < this.wl + 1) return this.steam(c, Math.min(dur, 5), sc); // nothing burns on open water
    return this.emit(dur, (k, dt) => {
      if (mv) at3(p, c); const f = k < .7 ? 1 : 1 - (k - .7) / .3;
      for (let i = 0, n = this.chance((8 + 7 * sc) * f, dt); i < n; i++) this.pf(c.x + R(-1, 1) * spread, c.y + R(0, .4) * sc, c.z + R(-1, 1) * spread, R(-.5, .5), R(3, 6) * sq, R(-.5, .5), R(.45, .85), .55 * sc, R(.8, 1.3) * sc, 0x2a2422, 0x3f3936, 1.5, -1, .4, .95, 1.15);
      for (let i = 0, n = this.chance(3 + 3 * sc, dt); i < n; i++) this.pf(c.x + R(-1, 1) * spread, c.y + sc * R(1, 2), c.z + R(-1, 1) * spread, R(-.5, .5), R(3, 5) * sq, R(-.5, .5), R(2.8, 4.8), .7 * sc, R(1.8, 2.9) * sc, 0x2b2928, 0x77726c, .8, -.4, 1, .75, .3);
      if (Math.random() < 3 * dt * sc) this.embers(c, 2, spread);
    });
  }
  steam(p, dur = 4, sc = 1) { const c = at3(p); return this.emit(dur, (k, dt) => { for (let i = 0, n = this.chance((5 + 4 * sc) * (1 - k), dt); i < n; i++) this.pf(c.x + R(-1, 1) * sc, this.surf(c.x, c.z) + .3, c.z + R(-1, 1) * sc, R(-.6, .6), R(1.5, 3.4), R(-.6, .6), R(1.6, 2.8), .5 * sc, 1.7 * sc, 0xf2f7fa, 0xdfeaf0, 1, 0, 1, .5); }); }
  smoulder(p, dur = 15, sc = 1) {
    const c = at3(p), mv = !(p && p.isVector3); if (!mv && this.isWater(c.x, c.z) && c.y < this.wl + 1) return this.steam(c, Math.min(dur, 4), sc);
    return this.emit(dur, (k, dt) => {
      if (mv) at3(p, c); const f = 1 - k;
      for (let i = 0, n = this.chance((2 + 2.5 * sc) * (.4 + f), dt); i < n; i++) this.pf(c.x + R(-.7, .7) * sc, c.y + R(0, .6) * sc, c.z + R(-.7, .7) * sc, R(-.3, .3), R(1.8, 3.4), R(-.3, .3), R(2.4, 4.2), .4 * sc, R(1.1, 1.9) * sc, 0x3a3735, 0x96918a, .7, -.3, 1, .65, f > .5 ? .3 : 0);
      for (let i = 0, n = this.chance(4 * f, dt); i < n; i++) this.pf(c.x + R(-.6, .6) * sc, c.y + R(0, .3), c.z + R(-.6, .6) * sc, 0, R(1, 2.4), 0, R(.35, .6), .35 * sc, .65 * sc, 0x2a2422, 0x3f3936, 2, -1, .3, .95, 1.1);
      if (Math.random() < 1.5 * dt * f) this.embers(c, 1, sc * .6);
    });
  }
  smokeColumn(p, dur = 10, sc = 1, col = 0x2a2a2e) { const c = at3(p); return this.emit(dur, (k, dt) => { at3(p, c); for (let i = 0, n = this.chance(5 * sc, dt); i < n; i++) this.pf(c.x + R(-.5, .5) * sc, c.y, c.z + R(-.5, .5) * sc, R(-.4, .4), R(3, 5) * Math.sqrt(sc), R(-.4, .4), R(3, 5), .7 * sc, R(1.8, 2.9) * sc, col, 0x8a8a90, .7, -.3, 1, .75); }); }
  rubble(p, size = 16, keep = 30) {
    const g = G(), c = at3(p); g.position.set(c.x, this.ground(c.x, c.z), c.z); this.scene.add(g); const rock = this._rockG || (this._rockG = new THREE.DodecahedronGeometry(1, 0)), bar = this._barG || (this._barG = cyl(.18, .18, 1, 6)), cols = [0x3a3633, 0x524b44, 0x2a2726, 0x5e5850];
    const gy = (x, z) => this.ground(c.x + x, c.z + z) - g.position.y;
    for (let i = 0; i < 16; i++) { const r = Math.sqrt(Math.random()) * size * .42, a = R(0, TAU), s = R(.6, 1.7) * size / 14, x = Math.cos(a) * r, z = Math.sin(a) * r, m = P(g, rock, toon(cols[i % 4]), x, gy(x, z) + s * .2, z, R(0, 3), R(0, 3), R(0, 3)); m.scale.set(s, s * R(.4, .8), s); }
    for (let i = 0; i < 6; i++) { const a = R(0, TAU), r = R(0, size * .35), x = Math.cos(a) * r, z = Math.sin(a) * r, m = P(g, bar, toon(0x3d3f44), x, gy(x, z) + size * .06, z, R(-1.2, 1.2), R(0, 3), R(.6, 1.5)); m.scale.set(size / 14, size * R(.25, .5), size / 14); }
    this.wrecks.push({g, life: 0, keep}); while (this.wrecks.length > 14) this.scene.remove(this.wrecks.shift().g); return g;
  }
  // big multi-stage building destruction. o: {obj (sinks and tilts), h, burn, keep}
  buildingDestroy(p, size = 16, o = {}) {
    const c = at3(p), water = this.isWater(c.x, c.z); c.y = this.surf(c.x, c.z); const h = o.h ?? size * .6, q = size / 16; this.snd.collapse({p: c, delay: .8});
    for (let i = 0; i < 5; i++) this.after(i * .24 + R(0, .15), () => this.explode(new V(c.x + R(-.4, .4) * size, c.y + R(.3, .9) * h, c.z + R(-.4, .4) * size), R(.6, 1.1) * Math.min(1.6, .5 + q * .6), {air: true}));
    this.emit(3.2, (k, dt) => { for (let i = 0, n = this.chance(20, dt); i < n; i++) { const a = R(0, TAU), v = R(3, 7); this.pf(c.x + Math.cos(a) * size * .45, c.y + R(.3, 1.5), c.z + Math.sin(a) * size * .45, Math.cos(a) * v, R(1, 3), Math.sin(a) * v, R(2, 3.6), size * .08, size * R(.14, .22), water ? 0xf2fbff : 0xa38d6c, water ? 0xdcecf4 : 0xd2c5ae, 1.4, -.2, .7, .72); } });
    if (o.obj) { const ob = o.obj, y0 = ob.position.y, rz = ob.rotation.z, rx = ob.rotation.x; this.after(.9, () => this.emit(2.4, k => { const e = k * k; ob.position.y = y0 - h * .9 * e; ob.rotation.z = rz + .14 * e; ob.rotation.x = rx - .08 * e; })); }
    this.after(1.4, () => {
      const m = new V(c.x, c.y + h * .35, c.z); this.explode(m, Math.max(1.2, size / 6.5), {sound: false, noWater: true}); this.snd.boom(3, {p: m});
      for (let i = 0, n = this.N(12 + 6 * q, 'deb'); i < n; i++) this.chunk(m, rdir(.35).multiplyScalar(R(11, 24) * (.7 + .3 * q)), R(.4, 1.1) * Math.sqrt(q), [0x3a3633, 0x5e5850, 0x6d7685, 0x2a2726][i % 4], R(2.2, 3.4), i < 6);
      for (let i = 0, n = this.N(20); i < n; i++) { const a = i / n * TAU + R(-.1, .1), v = R(1.1, 1.7) * size; this.pf(c.x + Math.cos(a) * size * .3, c.y + .6, c.z + Math.sin(a) * size * .3, Math.cos(a) * v, R(.5, 2), Math.sin(a) * v, R(1.8, 3.2), size * .1, size * R(.18, .28), water ? 0xffffff : 0x9b8259, water ? 0xe0f0f8 : 0xd6c3a0, 2, 0, .8, .8); }
      this.fade('ring', c, null, size * .4, size * 2.6, .7, 1.1, water ? 0xffffff : 0xe6d9c2); if (water) this.splash(c, Math.min(4, 1 + q), false); this.quake = Math.max(this.quake, .35 * Math.max(0, 1.3 - this.camP.distanceTo(c) / 420)); this.light(m, 900, 0xffb060, 90, .7);
    });
    this.after(2.2, () => { if (water) { this.steam(c, 6, size * .25); if (o.onRubble) o.onRubble(null); return; } const rb = this.rubble(c, size, o.keep ?? 30); this.burn(c, o.burn ?? 14, Math.min(3, Math.max(1, size / 10)), {spread: size * .28}); this.scorch(c, size * .7, 30, .5); if (o.onRubble) o.onRubble(rb); });
  }
  // a unit is destroyed: blast, cook-off pops, then a smouldering wreck. o: {dur}
  unitWreck(p, sc = 1, o = {}) {
    const c = at3(p), water = this.isWater(c.x, c.z), y = this.surf(c.x, c.z); c.y = Math.max(c.y, y); this.explode(new V(c.x, c.y + sc * .8, c.z), sc * 1.1, {noWater: true}); if (water) { this.splash(c, sc * 1.1, false); this.after(1, () => this.steam(c, 4, sc * 1.4)); }
    for (const t of [.45, .95, 1.6]) this.after(t + R(0, .2), () => { const q = new V(c.x + R(-1, 1) * sc, c.y + sc * R(.8, 1.6), c.z + R(-1, 1) * sc); this.flash(q, 1.6 * sc, 3.2 * sc, .95, .12, 0xffc060, 9); for (let i = 0; i < 3; i++) this.pf(q.x, q.y, q.z, R(-2, 2), R(2, 5), R(-2, 2), R(.5, .9), .6 * sc, 1.4 * sc, 0x2a2422, 0x5a534d, 2.5, -1, .5, .95, 1.2); this.sparks(q, 8, Y, {speed: 18}); this.snd.boom(.5, {p: q}); });
    if (!water && c.y - y < sc * 3) { this.smoulder(new V(c.x, y + sc * .4, c.z), o.dur ?? 16, sc); this.scorch(new V(c.x, y, c.z), sc * 2.1, 24); }
  }
  // remove everything in flight and every lingering effect
  clear() {
    for (const o of this.proj) { if (o.m) this.scene.remove(o.m); o.dead = true; } for (const w of this.wrecks) this.scene.remove(w.g); // shield domes belong to buildings and stay
    this.proj = []; this.wrecks = []; this.em = []; this.q = []; this.F = []; this.beams = []; this.clouds = []; this.deb.length = 0; this.np = this.ns = 0; this.trails.clear(); this.rings.list.length = 0; this.decS.clear(); this.decL.clear();
    for (const l of this.lights) { l.t = 9; l.l.intensity = 0; } this.shake = this.quake = this.screenFlash = 0; this.flashQ.visible = false;
  }
  stats() { return {fire: 0, smoke: this.np, deb: this.deb.length, sparks: this.ns, fades: this.F.length + this.rings.list.length, proj: this.proj.length, emitters: this.em.length, trails: this.trails.list.length, queued: this.q.length, clouds: this.clouds.length}; }

  update(dt) {
    this.time += dt; const time = this.time; this.U.uTime.value = time; this._env(dt);
    { const q = this.q, n = q.length; let w = 0, due = null; for (let i = 0; i < n; i++) { const x = q[i]; if (time >= x.at) (due || (due = [])).push(x); else q[w++] = x; } q.length = w; if (due) { due.sort((a, b) => a.at - b.at); for (const x of due) { this._late = Math.max(0, Math.min(dt - 1e-7, dt - (time - x.at))); x.f(); } this._late = 0; } }
    { const E = this.em; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead) continue; e.t += dt; e.fn(Math.min(1, e.t / e.dur), dt, e); if (e.t >= e.dur) e.dead = true; } let w = 0; for (let i = 0; i < E.length; i++) if (!E[i].dead) E[w++] = E[i]; E.length = w; }
    { const L = this.proj; for (let i = 0; i < L.length; i++) { const o = L[i]; if (!o.dead && !o.tick(dt)) o.dead = true; else if (!o.dead && o.type) this.shapes.put(o.type, o.p, o.q, o.s * Math.max(1, Math.min(1.6, this.camP.distanceTo(o.p) / 170)), o.side); } // a little larger from far away, so shots stay readable
      let w = 0; for (let i = 0; i < L.length; i++) { const o = L[i]; if (!o.dead) L[w++] = o; else { if (o.tr) o.tr.done = true; if (o.m) this.scene.remove(o.m); } } L.length = w; }
    { const C = this.clouds; let w = 0; for (let i = 0; i < C.length; i++) if (C[i].tick(dt)) C[w++] = C[i]; C.length = w; }
    // sparks: short bright streaks along their velocity
    { const s = this.sp; for (let i = this.ns - 1; i >= 0; i--) {
      const o = i * SS; s[o + 6] += dt; const k = s[o + 6] / s[o + 7]; if (k >= 1) { const l = --this.ns * SS; if (l !== o) s.copyWithin(o, l, l + SS); continue; }
      if (s[o + 15]) { // water jet
        const f = Math.exp(-s[o + 9] * dt); s[o + 3] *= f; s[o + 4] = s[o + 4] * f - s[o + 8] * dt; s[o + 5] *= f; s[o] += s[o + 3] * dt; s[o + 1] += s[o + 4] * dt; s[o + 2] += s[o + 5] * dt; const w = s[o + 13] * (k < .3 ? .6 + 1.6 * k : 1.08 - .75 * (k - .3)), v = Math.hypot(s[o + 3], s[o + 4], s[o + 5]) || 1, L = Math.min(w * 11, v * s[o + 14] + w) / v;
        if (s[o + 4] < 0 && s[o + 1] < this.wl - .1) { const l = --this.ns * SS; if (l !== o) s.copyWithin(o, l, l + SS); continue; }
        this.lines.put(s[o] - s[o + 3] * L, s[o + 1] - s[o + 4] * L, s[o + 2] - s[o + 5] * L, s[o], s[o + 1], s[o + 2], w * .55, w * 1.15, s[o + 10], s[o + 11], s[o + 12], (k > .5 ? (1 - k) * 2 : 1) * .85, .6, -1, 1, .5); continue;
      }
      const f = Math.exp(-s[o + 9] * dt); s[o + 3] *= f; s[o + 4] = s[o + 4] * f - s[o + 8] * dt; s[o + 5] *= f; s[o] += s[o + 3] * dt; s[o + 1] += s[o + 4] * dt; s[o + 2] += s[o + 5] * dt;
      if (s[o + 4] < 0) { const gy = this.surf(s[o], s[o + 2]); if (s[o + 1] < gy) { s[o + 1] = gy + .05; s[o + 3] *= .5; s[o + 4] *= -.3; s[o + 5] *= .5; } }
      const v = Math.hypot(s[o + 3], s[o + 4], s[o + 5]) || 1, L = Math.min(2.6, Math.max(.15, v * s[o + 14])) / v, w = s[o + 13] * (1 - k * .5), h = 1 - k * .65;
      this.lines.put(s[o] - s[o + 3] * L, s[o + 1] - s[o + 4] * L, s[o + 2] - s[o + 5] * L, s[o], s[o + 1], s[o + 2], w * .3, w, s[o + 10], s[o + 11] * h, s[o + 12] * h * h, k > .8 ? (1 - k) * 5 : 1, .55, .5, .6, .1);
    } }
    // beams: white core inside a coloured glow
    { const L = this.beams; let w = 0; for (let i = 0; i < L.length; i++) {
      const b = L[i]; b.t += dt; if (b.t >= b.dur) continue; L[w++] = b; const a = at3(b.a, b.pa), e = at3(b.b, b.pb); if (b.wob) { e.x += R(-1, 1) * b.wob; e.y += R(-1, 1) * b.wob; e.z += R(-1, 1) * b.wob; }
      const fo = Math.min(1, (b.dur - b.t) / Math.min(.3, b.dur * .5)), fl = b.flick ? R(.8, 1.2) : 1, hold = b.dur === b.coreDur, c = b.c;
      this.lines.put(a.x, a.y, a.z, e.x, e.y, e.z, b.w * 5 * b.glow * fl, b.w * 5 * b.glow * fl, c[0], c[1], c[2], .55 * fo, 3, 0, 2, 1); this.lines.put(a.x, a.y, a.z, e.x, e.y, e.z, b.w * 1.7 * fl, b.w * 1.7 * fl, c[0], c[1], c[2], fo * (hold ? 1 : .8), 1.3, 1, .6, 1);
      if (b.pulse) { const n = 5, l = .09; for (let q = 0; q < n; q++) { const u = (q / n + b.t * 3.4) % 1, u1 = Math.min(1, u + l), X = k => a.x + (e.x - a.x) * k, Y1 = k => a.y + (e.y - a.y) * k, Z1 = k => a.z + (e.z - a.z) * k; this.lines.put(X(u), Y1(u), Z1(u), X(u1), Y1(u1), Z1(u1), b.w * 1.4, b.w * 3, c[0], c[1], c[2], fo * .9, 1.6, .9, .9, .1); } } // Vex beams fire in running pulses
    } L.length = w; }
    // fading rings and bubbles in the air
    { const L = this.F; let w = 0; for (let i = 0; i < L.length; i++) { const f = L[i]; f.life += dt; const k = f.life / f.max; if (k >= 1) continue; L[w++] = f; const s = f.s0 + (f.s1 - f.s0) * easeOut(k); M4.compose(S.set(f.x, f.y, f.z), f.q, T1.set(s, s, s)); (f.kind === 'bub' ? this.bubs : this.discs).put(M4, f.c[0], f.c[1], f.c[2], f.a0 * (1 - k) ** f.pow); } L.length = w; }
    // puffs
    { const p = this.pt, wx = this.wind.x * dt, wz = this.wind.z * dt, sp = this.sprites, thin = 1 - .55 * Math.min(1, Math.max(0, this.np / PMAX - .15) * 2); for (let i = this.np - 1; i >= 0; i--) {
      const o = i * ST; p[o + 6] += dt; const k = p[o + 6] / p[o + 7]; if (k >= 1 || p[o + 1] < p[o + 24]) { const l = --this.np * ST; if (l !== o) p.copyWithin(o, l, l + ST); continue; }
      const f = Math.exp(-p[o + 16] * dt), wf = p[o + 18], fr = p[o + 19], sd = p[o + 25]; p[o + 3] *= f; p[o + 4] = p[o + 4] * f - p[o + 17] * dt; p[o + 5] *= f; p[o] += p[o + 3] * dt; p[o + 1] += p[o + 4] * dt; p[o + 2] += p[o + 5] * dt;
      if (wf) { const c = Math.min(1, k * 2.5) * wf; p[o] += wx * c + Math.sin(sd * 9 + time * 1.7) * dt * wf * .5; p[o + 2] += wz * c + Math.cos(sd * 7 + time * 1.4) * dt * wf * .5; }
      const s0 = p[o + 8], s1 = p[o + 9];
      if (fr > 7.5) { const e = fr === 10 ? (k < .5 ? k * 2 : 1) : 1 - (1 - k) ** 2, s = s0 + (s1 - s0) * e, m = p[o + 22] ? Math.min(1, k * 1.4) : 0; sp.put(p[o], p[o + 1], p[o + 2], fr === 10 ? s * (k > .5 ? 1 - (k - .5) * 1.6 : 1) : s, p[o + 10] + (p[o + 13] - p[o + 10]) * m, p[o + 11] + (p[o + 14] - p[o + 11]) * m, p[o + 12] + (p[o + 15] - p[o + 12]) * m, p[o + 23] * (fr === 10 ? Math.min(1, (1 - k) * 4) : (1 - k) ** 1.4), sd, fr, .45, fr === 10 ? 1 - k : 0); continue; }
      const grow = 1 - (1 - Math.min(1, k * 2.4)) ** 3, s = (s0 + (s1 - s0) * grow) * (1.25 + k * .3), m = Math.min(1, k * 1.5), h0 = p[o + 22], heat = h0 > 0 ? Math.max(0, h0 * (1 - Math.max(0, k - .08) * (h0 > .7 ? 1.5 : 3.4))) : 0;
      sp.put(p[o], p[o + 1], p[o + 2], s, p[o + 10] + (p[o + 13] - p[o + 10]) * m, p[o + 11] + (p[o + 14] - p[o + 11]) * m, p[o + 12] + (p[o + 15] - p[o + 12]) * m, p[o + 23] * (k > .5 ? 1 - ((k - .5) * 2) ** 1.6 : 1) * Math.min(1, k * 12 + .35) * (heat > .05 ? 1 : thin), /* the more smoke there is, the clearer each puff: units stay visible in big fights */ p[o + 20] + p[o + 21] * p[o + 6], fr, (p[o + 24] > -1e8 ? .13 + k * .2 : .03) + (k > .4 ? ((k - .4) / .6) ** 1.4 * .6 : 0), heat);
    } }
    // debris: arcs, bounces, comes to rest on the ground, sinks in water
    { const L = this.deb, im = this.debIM; let w = 0; for (let i = 0; i < L.length; i++) {
      const o = L[i]; o.life += dt; let gone = o.life >= o.max; if (!gone) {
        if (!o.rest) { o.v.y -= 28 * dt; o.p.addScaledVector(o.v, dt); if (o.tr) { this.trails.push(o.tr, o.p.x, o.p.y, o.p.z, time); if (o.life > 1.1) { o.tr.done = true; o.tr = null; } }
          if (o.v.y < 0) { const gy = this.surf(o.p.x, o.p.z); if (o.p.y < gy + o.s * .3) { if (this.isWater(o.p.x, o.p.z)) { if (o.s > .25) this.hitSplash(o.p, Math.min(1.2, .3 + o.s * .5)); gone = true; } else { o.p.y = gy + o.s * .3; if (o.v.y > -5) o.rest = o.life; else { o.v.x *= .5; o.v.z *= .5; o.v.y *= -.32; if (o.s > .35) this.pf(o.p.x, gy + .1, o.p.z, 0, 1, 0, .7, .3, o.s * 1.6, 0xa38a64, 0xd2bf9c, 2, 0, .4, .6); } } } } } }
      if (gone) { if (o.tr) { o.tr.done = true; o.tr = null; } this.debFree.push(o); continue; } L[w] = o; Q1.setFromAxisAngle(o.ax, (o.rest || o.life) * o.w); const s = o.s * (o.life > o.max - .4 ? (o.max - o.life) / .4 : 1); im.setMatrixAt(w, M4.compose(o.p, Q1, S.set(s, s, s))); im.instanceColor.setXYZ(w, o.c[0], o.c[1], o.c[2]); w++;
    } L.length = w; if (w || im.count) { im.count = this.debOL.count = w; im.visible = this.debOL.visible = w > 0; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } }
    { const L = this.wrecks; let w = 0; for (const o of L) { o.life += dt; if (o.life > o.keep) o.g.position.y -= dt * 1.2; if (o.life > o.keep + 4) this.scene.remove(o.g); else L[w++] = o; } L.length = w; }
    if (this.domes.length && this.domes.some(d => !d.parent)) this.domes = this.domes.filter(d => d.parent);
    for (const l of this.lights) { l.t += dt; l.l.intensity = l.t < l.dur ? l.i0 * (1 - l.t / l.dur) ** 2 : 0; }
    this.pixels?.end(); this.sprites.end(this.cam); this.lines.end(); this.lines.mesh.visible = true; this.trails.end(time, this.wind); this.rings.end(dt); this.decS.end(); this.decL.end(); this.shapes.end(); this.bubs.end(); this.discs.end();
    this.shake *= Math.exp(-5 * dt); this.quake *= Math.exp(-this.quakeDecay * dt); if (this.quake < .01) { this.quake = 0; this.quakeDecay = .42; } this.screenFlash *= Math.exp(-2.2 * dt); const fa = Math.min(1, this.screenFlash); this.flashQ.visible = fa > .01; this.flashQ.material.uniforms.a.value = fa;
  }
  shakeOffset() { const s = Math.min(this.shake, 1.8) * .7, t = this.time, q = Math.min(this.quake, 3); return new V(s * Math.sin(t * 61) + q * (Math.sin(t * 23.1) * .5 + Math.sin(t * 37.3) * .3), s * Math.sin(t * 73 + 1) + q * Math.sin(t * 29.7) * .6, s * Math.sin(t * 67 + 2) + q * (Math.sin(t * 19.3) * .4 + Math.sin(t * 41.9) * .25)); }
  // free the GPU memory of this instance (optional, when a match ends)
  dispose() { this.clear(); this.pixels?.dispose(); this.pixels = null; for (const d of this.domes) { d.removeFromParent(); d.material.dispose(); } this.domes = []; for (const l of this.layers) { this.scene.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.dispose(); } for (const m of [this.debIM, this.debOL, this.flashQ]) { m.removeFromParent(); m.geometry.dispose(); m.dispose?.(); } this.flashQ.material.dispose(); this._domeG?.dispose(); }
}
installBig(FX, {R, rdir, qFrom, at3, rgb});
// thin out what is far away: every effect at a place knows its distance to the camera
for (const k of ['explode', 'splash', 'hitSmall', 'flak', 'muzzle', 'plasmaHit', 'uwBlast', 'armorHit', 'railHit', 'dust', 'unitWreck', 'mineBlast']) {
  const f = FX.prototype[k]; FX.prototype[k] = function (p, a, b, c, d) { const o = this._dl; this._dl = Math.min(o, this._far(p)); try { return f.call(this, p, a, b, c, d); } finally { this._dl = o; } };
}
