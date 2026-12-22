// Weapons and effects: tracers, shells, artillery, rockets, missiles, bombs, torpedoes, depth charges, beams,
// plasma, explosions, shockwaves, sparks, smoke, fire, wrecks, strategic strikes. Owned by the combat agent.
// Cel look: toon smoke puffs with outlines, bright unlit fire; plus fading rings, flashes and beams.
// API rule: methods are only ever added, never removed or renamed. Positions may be a Vector3, an Object3D
// (its world position is used, so a moving unit can be tracked) or a function returning a Vector3.
import * as THREE from 'three';
import {toon, outlineGeo, outlineMat, loft, glow, P, G, cap, wing, cyl} from './lib.js';
import {Snd} from './fx_sound.js';
export {Snd};

const V = THREE.Vector3, Z = new V(0, 0, 1), Y = new V(0, 1, 0), Q = new THREE.Quaternion(), QI = new THREE.Quaternion(), M4 = new THREE.Matrix4();
const S = new V(), T1 = new V(), C1 = new THREE.Color();
const R = (a, b) => a + Math.random() * (b - a);
const rdir = (up = 0) => { const v = new V(R(-1, 1), R(up, 1), R(-1, 1)); return v.normalize(); };
const FIRE = [new THREE.Color(0xfffbe8), new THREE.Color(0xffd84a), new THREE.Color(0xff7a1a), new THREE.Color(0xa8261c)];
function fireCol(k, out) { const x = Math.min(.999, k) * 3, i = Math.floor(x); return out.copy(FIRE[i]).lerp(FIRE[i + 1], x - i); }
const qFrom = d => new THREE.Quaternion().setFromUnitVectors(Y, T1.copy(d).normalize());
const easeOut = k => 1 - (1 - k) ** 3;
const MUTE = new Proxy({}, {get: () => () => {}});
// any position source -> Vector3
export function at3(x, out = new V()) {
  if (x == null) return out.set(0, 0, 0);
  if (x.isVector3) return out.copy(x);
  if (x.isObject3D) return x.getWorldPosition(out);
  if (typeof x === 'function') return at3(x(), out);
  return out.set(x.x || 0, x.y || 0, x.z || 0);
}
const COL = {aegis: 0x7fe6ff, vex: 0xff7a2e, blue: 0x6fd8ff, orange: 0xff8a2a, dust: 0xcdb68e, smoke: 0x2c2c30, steam: 0xffffff};

function inst(geo, mat, n) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, C1.set(0xffffff));
  m.count = 0; m.frustumCulled = false; return m;
}
// transparent instanced shapes with a per-instance alpha (rings, shock bubbles, flashes, beam glow)
function fadeMat(add, rim) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {rim: {value: rim ? 1 : 0}},
    vertexShader: `attribute float aA; varying float vA; varying vec3 vC; varying vec3 vN; varying vec3 vV;
void main(){ vA = aA; vC = vec3(1.);
#ifdef USE_INSTANCING_COLOR
vC = instanceColor;
#endif
mat4 im = mat4(1.);
#ifdef USE_INSTANCING
im = instanceMatrix;
#endif
vec4 mv = modelViewMatrix * im * vec4(position, 1.); vV = -mv.xyz;
vN = normalize(mat3(modelViewMatrix) * mat3(im) * normal); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float rim; varying float vA; varying vec3 vC; varying vec3 vN; varying vec3 vV;
void main(){ float a = vA; if (rim > .5) { float f = 1. - abs(dot(normalize(vN), normalize(vV))); a *= .12 + .88 * f * f; }
gl_FragColor = vec4(vC, a); }`
  });
}
function fadeIM(geo, mat, n) {
  geo = geo.clone(); const a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aA', a); const m = inst(geo, mat, n); m.renderOrder = 3; m.aA = a; return m;
}
function scorchGeo(seed) {
  const n = 22, pts = []; let s = seed;
  for (let i = 0; i < n; i++) { s = (s * 9301 + 49297) % 233280; const a = i / n * Math.PI * 2, r = .75 + .35 * (s / 233280); pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); }
  return new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(-Math.PI / 2);
}

export class FX {
  // ground(x,z) -> height (below opts.waterLevel = water). opts: {waterLevel, isWater(x,z), quality 0.3..1}
  constructor(scene, ground, snd, opts = {}) {
    this.scene = scene; this.ground = ground || (() => 0); this.snd = snd || MUTE; this.shake = 0; this.quake = 0; this.screenFlash = 0;
    this.wl = opts.waterLevel ?? 0; this._isW = opts.isWater; this.quality = opts.quality ?? 1; this.time = 0;
    this.wind = new V(2.2, 0, .6);
    const ico = new THREE.IcosahedronGeometry(1, 1);
    this.cap = {fire: 1300, smoke: 1500, deb: 450, spark: 520};
    this.fireIM = inst(ico, new THREE.MeshBasicMaterial({toneMapped: false}), 1400);
    this.smokeIM = inst(ico, toon(0xffffff), 1600);
    this.smokeOL = inst(outlineGeo(ico), outlineMat, 1600); this.smokeOL.instanceMatrix = this.smokeIM.instanceMatrix;
    this.debIM = inst(new THREE.IcosahedronGeometry(1, 0), toon(0xffffff), 500);
    const tg = new THREE.CylinderGeometry(1, 1, 1, 6); tg.rotateX(Math.PI / 2);
    this.trIM = inst(tg, new THREE.MeshBasicMaterial({toneMapped: false}), 1000);
    this.smokeIM.castShadow = true; this.debIM.castShadow = true;
    const ringG = new THREE.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), sphG = new THREE.SphereGeometry(1, 20, 14), beamG = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2);
    this.FM = {ring: fadeIM(ringG, fadeMat(false, false), 80), bub: fadeIM(sphG, fadeMat(false, true), 40), flash: fadeIM(sphG, fadeMat(false, false), 48), beam: fadeIM(beamG, fadeMat(false, false), 64)};
    for (const m of [this.fireIM, this.smokeIM, this.smokeOL, this.debIM, this.trIM, ...Object.values(this.FM)]) scene.add(m);
    this.L = {fire: [], smoke: [], deb: []}; this.sp = []; this.F = []; this.beams = []; this.em = []; this.q = []; this.proj = []; this.decals = []; this.wrecks = [];
    this.lights = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffa040, 0, 60, 2); scene.add(l); this.lights.push({l, t: 1, i0: 0}); }
    this.geo = {
      shell: cap(.18, .5, 8).rotateX(Math.PI / 2),
      arty: cap(.3, .9, 8).rotateX(Math.PI / 2),
      bomb: loft([{z: -1, w: .1, h: .1}, {z: -.6, w: .5, h: .5}, {z: .6, w: .55, h: .55}, {z: 1, w: .1, h: .1}], 12),
      torp: cap(.25, 2, 8).rotateX(Math.PI / 2),
      missile: loft([{z: -.9, w: .2, h: .2}, {z: .7, w: .22, h: .22}, {z: 1.1, w: .02, h: .02}], 10),
      dc: cyl(.45, .45, 1, 10).rotateX(Math.PI / 2),
      orb: new THREE.SphereGeometry(1, 12, 8)
    };
    this.scorchG = [scorchGeo(3), scorchGeo(17), scorchGeo(41)];
    this.scorchM = toon(0x3a2f25, {transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
    this.decalGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
    this.haloM = {};
  }
  isWater(x, z) { return this._isW ? this._isW(x, z) : this.ground(x, z) < this.wl; }
  surf(x, z) { return Math.max(this.ground(x, z), this.isWater(x, z) ? this.wl : -1e9); }
  // spawn count for a list, thinned when the list is getting full (keeps the software renderer alive)
  N(c, list = 'smoke') {
    const n = list === 'spark' ? this.sp.length : this.L[list].length, r = Math.max(.12, Math.min(1, 1.3 - 1.25 * n / this.cap[list]));
    const x = c * this.quality * r; return Math.floor(x) + (Math.random() < x % 1 ? 1 : 0);
  }
  chance(rate, dt, list = 'smoke') { return this.N(rate * dt, list); }
  puff(list, p, v, max, s0, s1, c0, c1, drag = 2, g = 0, fire = false, wf = 0) {
    const L = this.L[list]; if (L.length >= this.cap[list]) return;
    L.push({p: p.clone(), v: v.clone(), life: 0, max, s0, s1, c0: new THREE.Color(c0), c1: new THREE.Color(c1), drag, g, fire, wf});
  }
  light(p, i, col = 0xffa040) {
    const s = this.lights.reduce((a, b) => (a.t > b.t ? a : b)); s.l.position.copy(p).y += 2; s.l.color.set(col); s.i0 = i; s.t = 0;
  }
  after(t, f) { this.q.push({at: this.time + t, f}); }
  // persistent emitter: fn(k 0..1, dt, e) every frame for dur seconds. Returns {stop()}.
  emit(dur, fn) { const e = {t: 0, dur, fn, dead: false, stop() { this.dead = true; }}; this.em.push(e); return e; }
  // fading shape: kind ring|bub|flash, from size s0 to s1, alpha a0 to 0 over max seconds
  fade(kind, p, q, s0, s1, a0, max, col = 0xffffff, pow = 1.6) {
    if (this.F.length > 200) return; this.F.push({kind, p: p.clone(), q: q || null, s0, s1, a0, max, life: 0, col: new THREE.Color(col), pow});
  }
  beam(from, to, o = {}) { // glowing beam between two (possibly moving) points
    const b = {a: from, b: to, w: o.w ?? .12, glow: o.glow ?? .8, col: new THREE.Color(o.col ?? 0x7fe6ff), core: o.core ?? 0xffffff, coreDur: o.coreDur ?? (o.dur ?? .3), dur: o.dur ?? .3, t: 0, flick: o.flick ?? false, wob: o.wob ?? 0};
    if (this.beams.length < 30) this.beams.push(b); return b;
  }
  trace(p, dir, len, w, col) {
    if (this._nt >= 1000) return; const tr = this.trIM; Q.setFromUnitVectors(Z, T1.copy(dir).normalize());
    M4.compose(S.copy(p).addScaledVector(T1, -len / 2), Q, new V(w, w, len)); tr.setMatrixAt(this._nt, M4); tr.setColorAt(this._nt++, C1.set(col));
  }
  sparks(p, n = 10, dir = null, o = {}) {
    n = this.N(n, 'spark'); const sp = o.speed ?? 20, cols = [].concat(o.col ?? [0xfff6c0, 0xffb43a]);
    for (let i = 0; i < n; i++) {
      if (this.sp.length >= this.cap.spark) return;
      const d = dir ? T1.copy(dir).normalize().multiplyScalar(1 / Math.max(.2, o.spread ?? .7)).add(rdir(-1)).normalize() : rdir(o.up ?? -.2);
      this.sp.push({p: p.clone(), v: d.clone().multiplyScalar(sp * R(.45, 1.15)), life: 0, max: R(...(o.life ?? [.2, .55])), g: o.g ?? 22, drag: o.drag ?? 1.2,
        c: new THREE.Color(cols[i % cols.length]), w: o.w ?? .055, ls: o.ls ?? .035});
    }
  }
  embers(p, n = 6, sc = 1) {
    for (let i = 0; i < this.N(n, 'fire'); i++) this.puff('fire', p.clone().add(new V(R(-1, 1) * sc, R(0, 1) * sc, R(-1, 1) * sc)), new V(R(-1.5, 1.5), R(1.5, 4), R(-1.5, 1.5)), R(1.2, 2.6), .1, .16, 0xffc04a, 0xc8321c, .9, -1.2, true, .5);
  }
  heatFlash(p, sc = 1, col = 0xfff0c0) { this.fade('flash', p, null, sc * .6, sc * 4.2, .85, .17, col, 1.3); }
  shockwave(p, sc = 1, o = {}) {
    if (o.air) this.fade('bub', p, null, sc * .6, sc * 7, .55, .32, o.col ?? 0xffffff);
    else this.fade('ring', new V(p.x, this.surf(p.x, p.z) + .15, p.z), null, sc * .8, sc * 9, .6, .55, o.col ?? 0xf6ecd8);
  }
  dust(p, sc = 1, col = COL.dust) {
    const g = new V(p.x, this.surf(p.x, p.z) + .2, p.z);
    this.fade('ring', g, null, sc * .7, sc * 6, .45, .5, col);
    for (let i = 0, n = this.N(10 * sc); i < n; i++) { const a = R(0, 6.283); this.puff('smoke', g, new V(Math.cos(a), R(.05, .4), Math.sin(a)).multiplyScalar(R(5, 10) * sc), R(.8, 1.4), sc * .35, sc * R(.9, 1.5), 0xa58d68, col, 3, 0, false, .4); }
  }
  scorch(p, sc = 1, life = 16) {
    if (this.isWater(p.x, p.z)) return;
    const d = new THREE.Mesh(this.scorchG[Math.floor(Math.random() * 3)], this.scorchM); d.position.set(p.x, this.ground(p.x, p.z) + .07, p.z);
    d.rotation.y = R(0, 6.283); d.scale.setScalar(sc); d.receiveShadow = true; this.scene.add(d); this.decals.push({m: d, life: 0, s: sc, max: life});
    while (this.decals.length > 45) this.scene.remove(this.decals.shift().m);
  }
  // ---------- effects ----------
  explode(p, sc = 1, opt = {}) {
    p = at3(p);
    if (!opt.air && !opt.noWater && this.isWater(p.x, p.z) && p.y < this.wl + .8) return this.splash(p, sc * 1.1, true);
    this.puff('fire', p, new V(), .12, sc * .8, sc * 2.4, 0xfffbe8, 0xffd84a, 0, 0, true);
    this.heatFlash(p, sc);
    for (let i = 0, n = this.N(8 + 10 * sc, 'fire'); i < n; i++) this.puff('fire', p.clone().addScaledVector(rdir(), sc * R(.3, 1.2)), rdir(-.1).multiplyScalar(R(4, 11) * sc), R(.35, .7), sc * .4, sc * R(.9, 1.6), 0, 0, 4.5, -2, true);
    for (let i = 0, n = this.N(8 + 12 * sc); i < n; i++) this.puff('smoke', p.clone().addScaledVector(rdir(0), sc * R(.6, 2.2)), rdir(-.2).multiplyScalar(R(1, 3) * sc).add(new V(0, R(2.5, 5) * sc, 0)), R(1.6, 3.2), sc * .35, sc * R(1, 1.9), 0x2c2c30, 0xa9a7a2, 1.6, -1.2, false, .5);
    if (!opt.air) {
      const gy = this.ground(p.x, p.z);
      for (let i = 0, n = this.N(12); i < n; i++) { const a = i / n * Math.PI * 2; this.puff('smoke', new V(p.x, gy + .3, p.z), new V(Math.cos(a), .15, Math.sin(a)).multiplyScalar(R(8, 12) * sc), R(.9, 1.5), sc * .5, sc * 1.7, 0x8b7454, 0xd6c3a0, 3.2, 0, false, .3); }
      for (let i = 0, n = this.N(3 + 2 * sc); i < n; i++) this.puff('smoke', new V(p.x + R(-1, 1) * sc, gy + .3, p.z + R(-1, 1) * sc), new V(R(-2, 2), R(8, 15) * sc, R(-2, 2)), R(.8, 1.2), sc * .3, sc * R(.6, .9), 0x6b5a45, 0xb9a68a, 2.2, 9);
      this.shockwave(p, sc); this.scorch(p, sc * 2.4, 14 + sc * 4);
    } else if (sc >= 1) this.shockwave(p, sc * .8, {air: true});
    if (sc >= 1.3) this.fade('bub', p, null, sc * .5, sc * 5.5, .4, .28);
    for (let i = 0, n = this.N(5 + 7 * sc, 'deb'); i < n; i++) {
      const L = this.L.deb; if (L.length >= this.cap.deb) break;
      L.push({p: p.clone(), v: rdir(.2).multiplyScalar(R(9, 20) * sc), life: 0, max: R(1.6, 2.6), s: R(.15, .45) * sc, c: new THREE.Color(Math.random() < .5 ? 0x2a2a2a : 0x6b5a45), ax: rdir(-1), w: R(4, 12)});
    }
    for (let i = 0, n = this.N(10, 'fire'); i < n; i++) this.puff('fire', p, rdir(0).multiplyScalar(R(18, 38) * sc), R(.3, .6), .12 * sc, .2 * sc, 0, 0, 1, 30, true);
    this.sparks(p, 8 + 6 * sc, null, {speed: 26 * Math.sqrt(sc), up: .1});
    if (sc >= .9) this.after(.35, () => this.embers(p, 4 + 2 * sc, sc));
    if (sc >= 1.8 && !opt.air) this.smoulder(p, 3 + sc * 1.2, sc * .4);
    this.light(p, 260 * sc * sc); this.shake += .55 * sc; if (opt.sound !== false) this.snd.boom(sc, {p});
  }
  splash(p, sc = 1, flash = true) {
    const w = new V(p.x, this.wl, p.z);
    for (let i = 0, n = this.N(22 * sc); i < n; i++) this.puff('smoke', w.clone().add(new V(R(-1, 1) * sc, 0, R(-1, 1) * sc)), new V(R(-2, 2), R(10, 24) * sc, R(-2, 2)), R(1.2, 1.9), .4 * sc, R(.7, 1.2) * sc, 0xffffff, 0xbfe4ff, .6, 22);
    for (let i = 0, n = this.N(10); i < n; i++) { const a = R(0, 6.283); this.puff('smoke', w, new V(Math.cos(a) * 5, R(9, 15), Math.sin(a) * 5).multiplyScalar(Math.sqrt(sc)), R(1, 1.5), .3 * sc, .8 * sc, 0xffffff, 0xd8f0ff, .8, 20); }
    for (let i = 0, n = this.N(16); i < n; i++) { const a = i / n * Math.PI * 2; this.puff('smoke', w, new V(Math.cos(a) * 7 * sc, 1, Math.sin(a) * 7 * sc), 1.3, .5 * sc, 1.5 * sc, 0xffffff, 0xd8f0ff, 2.6); }
    for (let i = 0, n = this.N(5); i < n; i++) this.puff('smoke', w.clone().add(new V(R(-1.5, 1.5) * sc, .3, R(-1.5, 1.5) * sc)), new V(R(-.5, .5), R(.5, 1.5), R(-.5, .5)), R(2.2, 3.4), .6 * sc, 1.6 * sc, 0xf4fbff, 0xe2f2ff, 1.2, -.1, false, .6);
    this.fade('ring', new V(w.x, this.wl + .06, w.z), null, sc, sc * 7.5, .75, 1.3, 0xffffff, 1.2);
    this.sparks(w, 10 * sc, Y, {col: [0xffffff, 0xdff4ff], speed: 18 * Math.sqrt(sc), g: 26, spread: .5, life: [.5, .9], w: .08});
    if (flash) { this.puff('fire', w, new V(), .12, sc * .5, sc * 1.5, 0xfffbe8, 0xffd84a, 0, 0, true); this.light(w, 160 * sc); }
    this.shake += .4 * sc; this.snd.splash(sc, {p: w}); if (flash) this.snd.boom(sc * .7, {p: w});
  }
  hitSmall(p, o = {}) {
    p = at3(p);
    if (this.isWater(p.x, p.z) && p.y < this.wl + .6) { // bullet into water: small spout and ring
      const w = new V(p.x, this.wl, p.z);
      for (let i = 0; i < 3; i++) this.puff('smoke', w, new V(R(-.6, .6), R(6, 11), R(-.6, .6)), R(.5, .8), .12, R(.28, .4), 0xffffff, 0xd8f0ff, .5, 22);
      this.fade('ring', new V(w.x, this.wl + .05, w.z), null, .3, 1.8, .7, .6); return;
    }
    if (o.metal) { this.sparks(p, 5, o.dir ? T1.copy(o.dir).negate() : null, {speed: 22}); if (Math.random() < .25) this.snd.ricochet({p}); this.puff('fire', p, new V(), .06, .15, .5, 0xfffbe8, 0xffd84a, 0, 0, true); return; }
    for (let i = 0; i < 2; i++) this.puff('fire', p, rdir(0).multiplyScalar(R(10, 22)), R(.15, .3), .08, .12, 0, 0, 1, 25, true);
    this.puff('smoke', p, new V(R(-1, 1), R(1, 3), R(-1, 1)), R(.6, 1), .25, R(.8, 1.2), 0x8b7454, 0xcbb894, 2, 0, false, .4);
    this.puff('smoke', p, new V(R(-.5, .5), R(6, 9), R(-.5, .5)), R(.5, .75), .15, R(.4, .6), 0x7a6548, 0xb9a68a, 1.5, 14);
    this.puff('fire', p, new V(), .05, .15, .45, 0xfffbe8, 0xffd84a, 0, 0, true);
    if (Math.random() < .3) this.sparks(p, 2, Y, {speed: 16});
  }
  flak(p) {
    p = at3(p);
    this.puff('fire', p, new V(), .12, .5, 2.2, 0xfffbe8, 0xffb43a, 0, 0, true);
    this.fade('flash', p, null, .5, 3, .7, .12, 0xffe6a0);
    for (let i = 0, n = this.N(6); i < n; i++) this.puff('smoke', p.clone().addScaledVector(rdir(-1), .6), rdir(-1).multiplyScalar(R(1, 3)), R(1.6, 2.6), .5, R(1.2, 1.9), 0x1f1f22, 0x5d5d62, 1.5, -.3, false, .6);
    for (let i = 0, n = this.N(6, 'fire'); i < n; i++) this.puff('fire', p, rdir(-1).multiplyScalar(R(15, 30)), .35, .1, .15, 0, 0, 1, 20, true);
    this.sparks(p, 10, null, {speed: 34, up: -1, col: [0xffd27a, 0x8a5a2a], g: 12, life: [.25, .5]});
    this.fade('bub', p, null, .4, 4.5, .35, .2);
    this.snd.flak({p});
  }
  muzzle(p, dir, sc = 1, o = {}) {
    p = at3(p); dir = T1.copy(dir).normalize().clone();
    for (let i = 0; i < 3; i++) this.puff('fire', p.clone().addScaledVector(dir, i * .5 * sc), dir.clone().multiplyScalar(8 * sc), R(.07, .13), .25 * sc, (1 - i * .25) * 1.1 * sc, 0xfffbe8, 0xffb43a, 6, 0, true);
    if (sc > .6) { const side = new V().crossVectors(dir, Y).normalize(); for (const s of [-1, 1]) this.puff('fire', p.clone().addScaledVector(dir, .3 * sc), side.clone().multiplyScalar(s * 7 * sc), R(.06, .1), .2 * sc, .65 * sc, 0xfffbe8, 0xffc04a, 7, 0, true); }
    if (sc >= .8) this.fade('flash', p, null, .3 * sc, 1.7 * sc, .8, .09, 0xfff2b0, 1.2);
    for (let i = 0, n = this.N(2 + 2 * sc); i < n; i++) this.puff('smoke', p.clone().addScaledVector(dir, .6 * sc), dir.clone().multiplyScalar(R(2, 5) * sc).add(rdir(-1).multiplyScalar(1.5 * sc)), R(.8, 1.5), .25 * sc, R(.8, 1.3) * sc, 0x6d6d70, 0xc9c9c9, 2.2, -1, false, .4);
    if (sc >= 1.4) this.fade('ring', p.clone().addScaledVector(dir, .6 * sc), qFrom(dir), .4 * sc, 3.4 * sc, .55, .3, 0xffffff);
    if (sc >= .8 && !o.noDust) { const gy = this.surf(p.x, p.z); if (p.y - gy < 2 + sc * 1.6) this.dust(new V(p.x, gy, p.z).addScaledVector(dir, sc), sc * .7, this.isWater(p.x, p.z) ? 0xffffff : COL.dust); }
    if (sc > .5) this.light(p, 70 * sc);
  }
  // ---------- projectiles ----------
  bullet(from, to, speed = 170, o = {}) {
    const a = at3(from), b = at3(to), d = b.clone().sub(a), L = d.length(), v = d.normalize().multiplyScalar(speed);
    const pr = {p: a, v, gone: 0, tick: dt => {
      pr.p.addScaledVector(pr.v, dt); pr.gone += speed * dt;
      if (pr.gone >= L) { if (o.onHit) o.onHit(b); else if (o.hit !== false) this.hitSmall(b, {metal: o.metal, dir: v}); return false; }
      this.trace(pr.p, pr.v, Math.min(o.len ?? 3.2, pr.gone), o.w ?? .07, o.col ?? 0xfff2a8); return true;
    }};
    this.proj.push(pr); return pr;
  }
  ballistic(from, to, T, g) { return to.clone().sub(from).divideScalar(T).add(new V(0, .5 * g * T, 0)); }
  shell(from, to, sc = 1, o = {}) {
    const a = at3(from), b = at3(to), T = a.distanceTo(b) / (o.speed ?? 120), g = 9;
    const pr = {p: a, v: this.ballistic(a, b, T, g), t: 0, m: this.mesh('shell', 0x333333), tick: dt => {
      pr.t += dt; pr.v.y -= g * dt; pr.p.addScaledVector(pr.v, dt); this.orient(pr);
      this.trace(pr.p, pr.v, 2.4, .12, o.col ?? 0xffa040);
      if (pr.t >= T) { if (o.onHit) o.onHit(b); else this.explode(b, sc); return false; } return true;
    }};
    this.proj.push(pr); return pr;
  }
  artillery(from, to, sc = 1.6, T = 3, o = {}) {
    const a = at3(from), b = at3(to), g = o.g ?? 32;
    const pr = {p: a, v: this.ballistic(a, b, T, g), t: 0, tr: 0, w: false, m: this.mesh('arty', 0x2d2d2d), tick: dt => {
      pr.t += dt; pr.v.y -= g * dt; pr.p.addScaledVector(pr.v, dt); this.orient(pr);
      this.trace(pr.p, pr.v, 1.4, .18, 0xff8a30);
      if ((pr.tr += dt) > .03) { pr.tr = 0; this.puff('smoke', pr.p, new V(R(-.4, .4), R(.2, .8), R(-.4, .4)), R(.9, 1.4), .25, .7, 0x9a9a9a, 0xe2e2e2, 1, -.3, false, .3); }
      if (!pr.w && T - pr.t < 1.1) { pr.w = true; this.snd.whistle(1.05, {p: b}); }
      if (pr.t >= T) { if (o.onHit) o.onHit(b); else this.explode(b, sc); return false; } return true;
    }};
    this.proj.push(pr); return pr;
  }
  missile(from, to, T = 1.6, sc = .8, o = {}) {
    const a = at3(from), b = at3(to), d = b.clone().sub(a), side = new V(-d.z, 0, d.x).normalize().multiplyScalar(R(-1, 1) * d.length() * .25);
    const c = a.clone().addScaledVector(d, .3).add(side).add(new V(0, d.length() * R(.15, .3), 0));
    const pr = {p: a.clone(), t: 0, tr: 0, m: this.mesh('missile', 0xe6e6e6), tick: dt => {
      pr.t += dt; const u = Math.min(1, (pr.t / T) ** 1.25), iu = 1 - u;
      const np = new V().addScaledVector(a, iu * iu).addScaledVector(c, 2 * iu * u).addScaledVector(b, u * u);
      const dir = np.clone().sub(pr.p); if (dir.lengthSq() > 1e-6) pr.m.quaternion.setFromUnitVectors(Z, dir.normalize());
      pr.p.copy(np); pr.m.position.copy(np);
      this.puff('fire', pr.p.clone().addScaledVector(dir, -1.1), dir.clone().multiplyScalar(-6), .07, .2, .45, 0xfffbe8, 0xff8a30, 2, 0, true);
      if ((pr.tr += dt) > .018) { pr.tr = 0; this.puff('smoke', pr.p.clone().addScaledVector(dir, -1.2), new V(R(-.5, .5), R(0, .6), R(-.5, .5)), R(1.2, 1.9), .25, R(.8, 1.2), 0xd6d6d6, 0xf4f4f4, 1.2, -.4, false, .4); }
      if (u >= 1) { if (o.onHit) o.onHit(b); else this.explode(b, sc); return false; } return true;
    }};
    this.proj.push(pr); this.snd.missile({p: a, v: .7}); return pr;
  }
  bomb(from, vel, sc = 1.4, o = {}) {
    const pr = {p: at3(from), v: vel.clone(), m: this.mesh('bomb', o.col ?? 0x3b3f2d), w: false, tick: dt => {
      pr.v.y -= 30 * dt; pr.p.addScaledVector(pr.v, dt); this.orient(pr);
      const gy = this.ground(pr.p.x, pr.p.z), top = Math.max(gy, this.wl);
      if (!pr.w && pr.v.y < 0) { const h = pr.p.y - top, tt = (pr.v.y + Math.sqrt(pr.v.y * pr.v.y + 60 * Math.max(0, h))) / 30; if (tt < 1.6 && this.time - (this._lw || 0) > .5) { pr.w = true; this._lw = this.time; this.snd.whistle(tt, {p: pr.p, f: 1300}); } }
      if (pr.p.y <= top) { if (this.isWater(pr.p.x, pr.p.z)) this.splash(pr.p, sc); else this.explode(new V(pr.p.x, gy, pr.p.z), sc); return false; } return true;
    }};
    this.proj.push(pr); return pr;
  }
  torpedo(from, to, o = {}) {
    const a = at3(from), b = at3(to), d = b.clone().sub(a); d.y = 0; d.normalize();
    const side = new V(-d.z, 0, d.x), depth = a.y;
    this.snd.torpedoLaunch({p: a});
    for (let i = 0; i < this.N(10); i++) this.puff('smoke', a.clone().add(rdir().multiplyScalar(R(.3, 1.2))), new V(R(-1, 1), R(2, 5), R(-1, 1)), R(.6, 1.1), .15, .4, 0xffffff, 0xd8f0ff, 1.2, -2);
    const pr = {p: a.clone(), t: 0, tr: 0, m: this.mesh('torp', 0x2a2d33), tick: dt => {
      pr.t += dt; const spd = Math.min(o.speed ?? 26, 8 + pr.t * 22); pr.p.addScaledVector(d, spd * dt); pr.p.y = depth; pr.m.position.copy(pr.p); pr.m.quaternion.setFromUnitVectors(Z, d);
      if ((pr.tr += dt) > .035) {
        pr.tr = 0; const s = new V(pr.p.x, this.wl + .05, pr.p.z);
        this.puff('smoke', pr.p, new V(R(-.4, .4), R(2, 4), R(-.4, .4)), R(.8, 1.2), .15, .35, 0xffffff, 0xd8f0ff, 1, 0);
        for (const k of [-1, 1]) this.puff('smoke', s, side.clone().multiplyScalar(k * R(2, 3.5)).addScaledVector(d, -1), R(1.4, 2), .25, .75, 0xffffff, 0xe6f6ff, 1.4);
      }
      if (pr.p.distanceTo(b) < 1.4 || pr.t > 12) {
        if (o.onHit) o.onHit(b); else { this.uwBlast(new V(b.x, Math.min(b.y, this.wl - 1), b.z), 2.2, {noSound: false}); this.explode(new V(b.x, this.wl + 1.2, b.z), 1.2, {air: true, sound: false}); }
        return false;
      } return true;
    }};
    this.proj.push(pr); return pr;
  }
  mesh(type, col) { const m = new THREE.Mesh(this.geo[type], type === 'orb' ? glow(col) : toon(col)); m.castShadow = type !== 'orb'; this.scene.add(m); return m; }
  orient(pr) { pr.m.position.copy(pr.p); if (pr.v.lengthSq() > 1e-6) pr.m.quaternion.setFromUnitVectors(Z, T1.copy(pr.v).normalize()); }
  drop(o) { if (o.m) this.scene.remove(o.m); o.dead = true; }

  // ---------- new weapons ----------
  // machine-gun burst. o: {n, rate, spread, tracer (every nth), cal 'mg'|'hmg'|'mini', sc, metal, speed}
  mgBurst(from, to, o = {}) {
    const n = o.n ?? 12, rate = o.rate ?? 11, spread = o.spread ?? 1.6, sc = o.sc ?? .45;
    this.snd.mgBurst(n, rate, {p: at3(from), cal: o.cal || 'mg'});
    for (let i = 0; i < n; i++) this.after(i / rate, () => {
      const m = at3(from), t = at3(to).add(new V(R(-1, 1) * spread, R(-.4, .4) * spread, R(-1, 1) * spread)), dir = t.clone().sub(m).normalize();
      this.muzzle(m, dir, sc * R(.8, 1.2), {noDust: true});
      const tr = i % (o.tracer ?? 3) === 0;
      this.bullet(m, t, o.speed ?? 200, {col: tr ? 0xffe27a : 0xfff6d0, w: tr ? .13 : .06, len: tr ? 5 : 2, metal: o.metal, hit: o.hit, onHit: o.onHit});
    });
  }
  // rotary chaingun / minigun: spin-up, then a continuous stream that can walk across a line. o: {dur, rate, walk: Vector3, sc}
  chaingun(from, to, o = {}) {
    const dur = o.dur ?? 1.6, rate = o.rate ?? 24, n = Math.floor(dur * rate), walk = o.walk || null, sc = o.sc ?? .5;
    this.snd.chaingun(dur, {p: at3(from), rate: Math.min(rate, 28)});
    for (let i = 0; i < n; i++) this.after(.22 + i / rate, () => {
      const k = i / n, m = at3(from), t = at3(to); if (walk) t.addScaledVector(walk, k - .5);
      t.add(new V(R(-1, 1), R(-.3, .3), R(-1, 1)).multiplyScalar(o.spread ?? 1.1)); const dir = t.clone().sub(m).normalize();
      if (i % 2 === 0) this.muzzle(m, dir, sc * R(.8, 1.15), {noDust: true});
      this.bullet(m, t, 230, {col: i % 2 ? 0xffd860 : 0xfff0b0, w: i % 2 ? .08 : .05, len: i % 2 ? 5 : 2.2, metal: o.metal});
    });
  }
  minigun(from, to, o) { this.chaingun(from, to, o); }
  // charged rail / sniper shot: instant bright line, vapour wake, muzzle shock ring, piercing impact
  rail(from, to, o = {}) {
    const col = o.col ?? 0x9fe8ff, charge = o.charge ?? .2, sc = o.sc ?? 1;
    this.snd[o.sniper ? 'sniper' : 'rail']({p: at3(from)});
    this.emit(charge, (k) => { const a = at3(from); this.puff('fire', a, new V(), .06, .1, .25 + k * .5 * sc, 0xffffff, col, 0, 0, true); });
    this.after(o.sniper ? 0 : charge, () => {
      const a = at3(from), b = at3(to), dir = b.clone().sub(a).normalize(), L = a.distanceTo(b);
      this.beam(a.clone(), b.clone(), {w: .13 * sc, glow: o.sniper ? .35 : 1.1, col, dur: o.sniper ? .35 : .6, coreDur: .14});
      this.muzzle(a, dir, 1.1 * sc);
      this.fade('ring', a.clone().addScaledVector(dir, .8), qFrom(dir), .3, 3.4 * sc, .75, .35);
      this.fade('ring', a.clone().addScaledVector(dir, 2.5), qFrom(dir), .2, 2.2 * sc, .5, .45);
      for (let i = 0, n = this.N(Math.min(26, L / 2.6)); i < n; i++) this.puff('smoke', a.clone().lerp(b, (i + Math.random()) / n), rdir().multiplyScalar(R(.3, 1)), R(.6, 1.2), .12, R(.3, .55), 0xe8f6ff, 0xffffff, 2, -.2, false, .3);
      this.heatFlash(b, .8 * sc, col); this.sparks(b, 16, dir.clone().negate(), {speed: 26, col: [0xffffff, col]});
      this.fade('ring', b, qFrom(dir), .3, 3 * sc, .7, .3, col);
      this.puff('smoke', b, new V(0, 2, 0), 1.2, .3, 1.1 * sc, 0x5d5d62, 0xb9b9b9, 2, -.5);
      if (b.y - this.surf(b.x, b.z) < 1) { this.scorch(b, 1.1 * sc); this.hitSmall(b); }
      this.light(b, 120, col); this.shake += .15;
    });
  }
  sniper(from, to, o = {}) { this.rail(from, to, {col: 0xfff2c0, charge: 0, sc: .8, sniper: true, ...o}); }
  // sustained laser beam, tracks moving ends. o: {dur, col, w}
  laser(from, to, o = {}) {
    const dur = o.dur ?? 1.6, col = o.col ?? 0x66e8ff;
    this.snd.laser(dur, {p: at3(from)});
    this.beam(from, to, {w: o.w ?? .13, glow: .75, col, dur, coreDur: dur, flick: true, wob: .12});
    return this.emit(dur, (k, dt) => {
      const b = at3(to), a = at3(from), dir = a.sub(b).normalize();
      this.puff('fire', b, new V(), .08, .3, R(.6, 1), 0xffffff, col, 0, 0, true);
      this.sparks(b, 30 * dt, dir, {speed: 14, col: [0xffffff, col, 0xffc04a], spread: .8});
      if (Math.random() < 10 * dt) this.puff('smoke', b, new V(R(-.5, .5), R(1.5, 3), R(-.5, .5)), R(1, 1.6), .2, R(.5, .9), 0x3a3a3e, 0x9a9a9a, 1.5, -.5, false, .5);
      if (Math.random() < 3 * dt) this.fade('flash', b, null, .3, 1.6, .6, .12, col);
      if (k > .98 && !this._lz) { this._lz = 1; this.scorch(b, .9); this.after(.1, () => { this._lz = 0; }); }
    });
  }
  // plasma bolts, glowing blue or orange; arc: true for plasma artillery. o: {col:'blue'|'orange'|hex, n, interval, speed, arc, g, sc, spread}
  plasma(from, to, o = {}) {
    const col = o.col === 'orange' ? COL.orange : (o.col === 'blue' || o.col == null) ? COL.blue : o.col, sc = o.sc ?? 1, n = o.n ?? 1;
    for (let i = 0; i < n; i++) this.after(i * (o.interval ?? .14), () => {
      const a = at3(from), b = at3(to).add(new V(R(-1, 1), 0, R(-1, 1)).multiplyScalar(o.spread ?? 0)); b.y = o.spread ? this.surf(b.x, b.z) : b.y;
      this.snd.plasma({p: a, rate: o.arc ? .8 : 1}); this.fade('flash', a, null, .3 * sc, 2.2 * sc, .9, .14, col); this.light(a, 60 * sc, col);
      const m = new THREE.Group(), core = new THREE.Mesh(this.geo.orb, glow(0xffffff)), halo = new THREE.Mesh(this.geo.orb, this.halo(col));
      core.scale.setScalar(.32 * sc); halo.scale.setScalar(.85 * sc); halo.renderOrder = 4; m.add(core, halo); this.scene.add(m);
      const T = a.distanceTo(b) / (o.speed ?? (o.arc ? 55 : 75)), g = o.arc ? (o.g ?? 22) : 0;
      const pr = {p: a.clone(), v: this.ballistic(a, b, T, g), t: 0, m, tick: dt => {
        pr.t += dt; pr.v.y -= g * dt; pr.p.addScaledVector(pr.v, dt); m.position.copy(pr.p); halo.scale.setScalar(sc * (.75 + .2 * Math.sin(pr.t * 40)));
        for (let j = 0; j < 2; j++) this.puff('fire', pr.p.clone().addScaledVector(pr.v, -dt * j * .5), rdir().multiplyScalar(.6), R(.18, .32), .35 * sc, .1 * sc, 0xffffff, col, 2, 0, true);
        if (o.arc && Math.random() < .5) this.puff('smoke', pr.p, new V(0, .3, 0), R(.6, 1), .15 * sc, .45 * sc, col, 0x34343c, 1.5, -.2);
        if (pr.t >= T) { if (o.onHit) o.onHit(b); else this.plasmaHit(b, sc * (o.arc ? 1.6 : 1), col); return false; } return true;
      }};
      this.proj.push(pr);
    });
  }
  halo(col) { return this.haloM[col] || (this.haloM[col] = new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false})); }
  plasmaHit(p, sc = 1, col = COL.blue) {
    p = at3(p); const water = this.isWater(p.x, p.z) && p.y < this.wl + .8;
    this.fade('flash', p, null, sc, sc * 5, .95, .22, col, 1.2); this.fade('bub', p, null, sc * .6, sc * 4.6, .7, .35, col);
    this.puff('fire', p, new V(), .14, sc * .6, sc * 2, 0xffffff, col, 0, 0, true);
    for (let i = 0, n = this.N(12 * sc, 'fire'); i < n; i++) this.puff('fire', p, rdir(-.1).multiplyScalar(R(4, 10) * sc), R(.3, .6), sc * .35, sc * R(.6, 1.1), 0xffffff, col, 4.5, -1, true);
    for (let i = 0, n = this.N(6 * sc); i < n; i++) this.puff('smoke', p.clone().addScaledVector(rdir(0), sc), new V(R(-1, 1), R(2, 4), R(-1, 1)).multiplyScalar(sc), R(1.4, 2.4), sc * .3, sc * R(.9, 1.5), 0x23232a, 0x7d7d86, 1.6, -1, false, .5);
    this.sparks(p, 14 * sc, null, {col: [0xffffff, col], speed: 24 * Math.sqrt(sc), up: 0});
    if (water) this.splash(p, sc * .8, false);
    else if (p.y - this.ground(p.x, p.z) < 1.5) { this.fade('ring', new V(p.x, this.ground(p.x, p.z) + .15, p.z), null, sc, sc * 7, .7, .5, col); this.scorch(p, sc * 1.6); }
    this.light(p, 200 * sc * sc, col); this.shake += .3 * sc; this.snd.plasmaHit({p, rate: 1.1 - Math.min(.3, sc * .1)});
  }
  // unguided rocket artillery salvo. o: {n, interval, spread, sc, T}
  rocketSalvo(from, center, o = {}) {
    const n = o.n ?? 12, spread = o.spread ?? 12, sc = o.sc ?? .75;
    for (let i = 0; i < n; i++) this.after(i * (o.interval ?? .09), () => {
      const a = at3(Array.isArray(from) ? from[i % from.length] : from), c = at3(center), r = Math.sqrt(Math.random()) * spread, an = R(0, 6.283);
      const b = new V(c.x + Math.cos(an) * r, 0, c.z + Math.sin(an) * r); b.y = this.surf(b.x, b.z);
      const T = o.T ?? (1.4 + a.distanceTo(b) / 85), g = 22, v = this.ballistic(a, b, T, g), back = v.clone().normalize().negate();
      this.snd.rocket({p: a});
      this.puff('fire', a, v.clone().multiplyScalar(.05), .1, .3, 1.1, 0xfffbe8, 0xffb43a, 4, 0, true);
      for (let j = 0, k = this.N(4); j < k; j++) this.puff('smoke', a.clone().addScaledVector(back, 1.5), back.clone().multiplyScalar(R(5, 10)).add(rdir().multiplyScalar(2)), R(1.4, 2.4), .4, R(1.2, 1.9), 0xb5b5b5, 0xe8e8e8, 2, -.5, false, .5);
      const wob = new V(R(-1, 1), R(-.5, .5), R(-1, 1)).multiplyScalar(R(1, 3)), ph = R(0, 6), m = this.mesh('missile', 0xcfcfcf); m.scale.setScalar(.8);
      const pr = {p: a.clone(), base: a.clone(), v, t: 0, tr: 0, m, tick: dt => {
        pr.t += dt; pr.v.y -= g * dt; pr.base.addScaledVector(pr.v, dt); const k = pr.t / T;
        const np = pr.base.clone().addScaledVector(wob, Math.sin(Math.PI * Math.min(1, k)) * (1 + .3 * Math.sin(pr.t * 9 + ph)));
        const dir = np.clone().sub(pr.p); pr.p.copy(np); m.position.copy(np); if (dir.lengthSq() > 1e-7) m.quaternion.setFromUnitVectors(Z, dir.normalize());
        if (k < .7) this.puff('fire', pr.p.clone().addScaledVector(dir, -.9), dir.clone().multiplyScalar(-5), .06, .18, .4, 0xfffbe8, 0xff8a30, 2, 0, true);
        if ((pr.tr += dt) > .03) { pr.tr = 0; this.puff('smoke', pr.p.clone().addScaledVector(dir, -1), new V(R(-.4, .4), R(0, .5), R(-.4, .4)), R(1, 1.6), .2, R(.6, 1), 0xd0d0d0, 0xf2f2f2, 1.2, -.3, false, .4); }
        if (pr.t >= T) { this.explode(b, sc); return false; } return true;
      }};
      this.proj.push(pr);
    });
  }
  howitzer(from, to, o = {}) {
    const a = at3(from), b = at3(to), dir = b.clone().sub(a).setY(0).normalize().setY(.6).normalize(), T = o.T ?? Math.min(6, Math.max(2.6, 2 + a.distanceTo(b) / 45));
    this.muzzle(a, dir, o.muzzle ?? 2.4); this.snd.arty({p: a}); return this.artillery(a, b, o.sc ?? 2.2, T, o);
  }
  mortar(from, to, o = {}) {
    const a = at3(from), b = at3(to), T = o.T ?? (2.2 + a.distanceTo(b) / 70), g = 40, sc = o.sc ?? 1.1;
    this.snd.mortar({p: a}); this.muzzle(a, Y, .7, {noDust: true}); this.dust(new V(a.x, this.surf(a.x, a.z), a.z), .6);
    const pr = {p: a.clone(), v: this.ballistic(a, b, T, g), t: 0, w: false, m: this.mesh('shell', 0x3d4030), tick: dt => {
      pr.t += dt; pr.v.y -= g * dt; pr.p.addScaledVector(pr.v, dt); this.orient(pr);
      if (!pr.w && T - pr.t < .8) { pr.w = true; this.snd.whistle(.78, {p: b, f: 2300}); }
      if (pr.t >= T) { this.explode(b, sc); return false; } return true;
    }};
    pr.m.scale.setScalar(1.4); this.proj.push(pr); return pr;
  }
  // flak cannon: fast tracers that burst near an aircraft. o: {n, interval, spread, hit: Object3D, hitR, onHit}
  flakSalvo(from, target, o = {}) {
    const n = o.n ?? 10;
    for (let i = 0; i < n; i++) this.after(i * (o.interval ?? .2), () => {
      const a = at3(from), tp = at3(target).add(rdir(-1).multiplyScalar(R(1, o.spread ?? 8))), dir = tp.clone().sub(a).normalize();
      this.snd.flakGun({p: a}); this.muzzle(a, dir, .9, {noDust: true});
      this.bullet(a, tp, 260, {col: 0xffb050, w: .11, len: 4, onHit: p => {
        this.flak(p); if (o.hit && p.distanceTo(at3(o.hit)) < (o.hitR ?? 4.5)) (o.onHit || (t => this.aircraftHit(t)))(o.hit);
      }});
    });
  }
  // homing anti-air missile; on hit the aircraft gets a burning smoke trail. o: {speed, sc, onHit(target)}
  aaMissile(from, target, o = {}) {
    const a = at3(from), d0 = at3(target).sub(a).normalize(), spd = o.speed ?? 80;
    this.snd.missile({p: a}); this.dust(new V(a.x, this.surf(a.x, a.z), a.z), .5, 0xd8d8d8);
    const m = this.mesh('missile', 0xf2f2f2); m.scale.setScalar(o.scale ?? 1);
    const pr = {p: a.clone(), v: new V(0, 16, 0).addScaledVector(d0, 10), t: 0, tr: 0, m, tick: dt => {
      pr.t += dt; const tp = at3(target), want = tp.clone().sub(pr.p), dist = want.length();
      want.normalize().multiplyScalar(Math.min(spd, 25 + pr.t * 90)); pr.v.lerp(want, 1 - Math.exp(-dt * (pr.t < .3 ? 1 : 4)));
      pr.p.addScaledVector(pr.v, dt); this.orient(pr);
      this.puff('fire', pr.p.clone().addScaledVector(pr.v, -.012), pr.v.clone().multiplyScalar(-.08), .06, .22, .5, 0xfffbe8, 0xff8a30, 2, 0, true);
      if ((pr.tr += dt) > .016) { pr.tr = 0; this.puff('smoke', pr.p, new V(R(-.4, .4), R(0, .4), R(-.4, .4)), R(1.8, 2.8), .25, R(.8, 1.3), 0xdedede, 0xfafafa, 1.4, -.2, false, .5); }
      if (dist < 2.6 || pr.t > 8) {
        this.explode(pr.p, o.sc ?? .7, {air: true});
        if (dist < 2.6) (o.onHit || (t => this.aircraftHit(t)))(target);
        return false;
      } return true;
    }};
    this.proj.push(pr); return pr;
  }
  // an aircraft is hit: air burst plus a trail of fire and black smoke that follows it. Returns the trail {stop()}.
  aircraftHit(obj, o = {}) {
    const p = at3(obj); this.sparks(p, 14, null, {speed: 22});
    this.puff('fire', p, new V(), .12, .5, 2.6, 0xfffbe8, 0xffd84a, 0, 0, true); this.snd.clang({p});
    return this.burnTrail(obj, o.dur ?? 6, o.sc ?? 1);
  }
  burnTrail(obj, dur = 6, sc = 1, off = null) {
    return this.emit(dur, (k, dt) => {
      const p = at3(obj); if (off) p.add(off); const f = 1 - k * .6;
      for (let i = 0, n = this.chance(34 * f, dt, 'fire'); i < n; i++) this.puff('fire', p.clone().add(rdir().multiplyScalar(.4 * sc)), rdir().multiplyScalar(1.5), R(.2, .4), .5 * sc, R(.9, 1.4) * sc, 0, 0, 2, -2, true);
      for (let i = 0, n = this.chance(24, dt); i < n; i++) this.puff('smoke', p.clone().add(rdir().multiplyScalar(.6 * sc)), new V(R(-1, 1), R(.5, 2), R(-1, 1)), R(2.2, 3.4), .4 * sc, R(1.4, 2.2) * sc, 0x18181b, 0x4d4d52, 1.2, -.5, false, .7);
      if (Math.random() < 5 * dt) this.sparks(p, 3, null, {speed: 12});
    });
  }
  // depth charge: lobbed off a ship, sinks, detonates under water. o: {depth, fuse, sc}
  depthCharge(from, to, o = {}) {
    const a = at3(from), b = at3(to); b.y = this.wl; const T = o.T ?? (1.1 + a.distanceTo(b) / 40), g = 25, sc = o.sc ?? 2;
    this.snd.depthCharge({p: a}); this.puff('smoke', a, new V(0, 3, 0), 1, .3, 1.2, 0x9a9a9a, 0xe2e2e2, 2, -.3);
    const pr = {p: a.clone(), v: this.ballistic(a, b, T, g), t: 0, ph: 0, m: this.mesh('dc', 0x3a3f36), tick: dt => {
      pr.t += dt;
      if (pr.ph === 0) {
        pr.v.y -= g * dt; pr.p.addScaledVector(pr.v, dt); pr.m.position.copy(pr.p); pr.m.rotation.x += dt * 6;
        if (pr.t >= T) { pr.ph = 1; pr.t = 0; pr.p.copy(b); this.hitSplash(b, .9); this.snd.splash(.4, {p: b}); }
      } else {
        pr.p.y = Math.max(this.wl - (o.depth ?? 7), pr.p.y - dt * 6); pr.m.position.copy(pr.p);
        if (Math.random() < 12 * dt) this.puff('smoke', new V(pr.p.x + R(-.4, .4), this.wl + .05, pr.p.z + R(-.4, .4)), new V(0, R(.4, 1), 0), R(.6, 1), .15, .4, 0xffffff, 0xe6f6ff, 1);
        if (pr.t >= (o.fuse ?? 1.3)) { this.uwBlast(pr.p, sc); if (o.onHit) o.onHit(pr.p); return false; }
      } return true;
    }};
    this.proj.push(pr); return pr;
  }
  hitSplash(p, sc = 1) { // a small splash without flash or boom (bullets, dropped charges, debris)
    const w = new V(p.x, this.wl, p.z);
    for (let i = 0, n = this.N(8 * sc); i < n; i++) this.puff('smoke', w.clone().add(new V(R(-.5, .5) * sc, 0, R(-.5, .5) * sc)), new V(R(-1.5, 1.5), R(6, 12) * sc, R(-1.5, 1.5)), R(.8, 1.2), .25 * sc, .6 * sc, 0xffffff, 0xd8f0ff, .7, 22);
    this.fade('ring', new V(w.x, this.wl + .05, w.z), null, .5 * sc, 3.5 * sc, .7, .8);
  }
  // underwater detonation: flash in the water, surface dome, then a tall white column and a foam ring
  uwBlast(p, sc = 2, o = {}) {
    p = at3(p); const s = new V(p.x, this.wl, p.z);
    this.fade('flash', p, null, sc * .6, sc * 3.4, .7, .25, 0xd8fbff);
    for (let i = 0, n = this.N(16); i < n; i++) { const a = R(0, 6.283), r = R(0, 1) * sc; this.puff('smoke', s.clone().add(new V(Math.cos(a) * r, 0, Math.sin(a) * r)), new V(Math.cos(a) * 2, R(2, 4), Math.sin(a) * 2).multiplyScalar(Math.sqrt(sc)), R(.5, .8), .5 * sc, 1.2 * sc, 0xffffff, 0xe6f6ff, 2, 3); }
    this.fade('ring', new V(s.x, this.wl + .05, s.z), null, sc * .4, sc * 5, .9, .35);
    this.after(.22, () => {
      this.splash(s, sc * 1.3, false);
      for (let i = 0, n = this.N(14 * sc); i < n; i++) this.puff('smoke', s.clone().add(new V(R(-.6, .6) * sc, 0, R(-.6, .6) * sc)), new V(R(-1, 1), R(20, 34) * Math.sqrt(sc), R(-1, 1)), R(1.6, 2.2), .5 * sc, R(.9, 1.4) * sc, 0xffffff, 0xcfe9ff, .5, 22);
      this.fade('ring', new V(s.x, this.wl + .07, s.z), null, sc * 1.2, sc * 11, .8, 1.9, 0xffffff, 1.1);
    });
    this.shake += .5 * sc; if (!o.noSound) this.snd.uwBoom(sc, {p: s});
  }
  // heavy bomber carpet bombing: bombs released at intervals from a moving plane. o: {n, interval, sc, vel}
  carpetBomb(plane, o = {}) {
    const n = o.n ?? 16, iv = o.interval ?? .12; let prev = null, vel = o.vel ? o.vel.clone() : new V(), acc = iv, k = 0;
    return this.emit(n * iv + .05, (u, dt) => {
      const cur = at3(plane); if (prev && !o.vel && dt > 0) vel.lerp(cur.clone().sub(prev).divideScalar(dt), prev.vel ? .3 : 1); if (prev) prev.vel = 1; prev = prev ? prev.copy(cur) : cur.clone(); prev.vel = 1;
      acc += dt; while (acc >= iv && k < n) { acc -= iv; const side = new V(-vel.z, 0, vel.x).normalize().multiplyScalar(k % 2 ? 1.4 : -1.4);
        this.bomb(cur.clone().add(side).add(new V(0, -1.2, 0)), vel.clone().multiplyScalar(.95).add(new V(R(-.5, .5), -2, R(-.5, .5))), o.sc ?? 1.6); k++; }
    });
  }
  // armour / shield impacts
  armorHit(p, dir = null, o = {}) {
    p = at3(p); const sc = o.sc ?? 1, nrm = dir ? T1.copy(dir).normalize().negate().add(new V(0, .4, 0)).normalize().clone() : Y.clone();
    this.puff('fire', p, new V(), .07, .2 * sc, .9 * sc, 0xffffff, 0xffd84a, 0, 0, true);
    this.sparks(p, 14 * sc, nrm, {speed: 30 * sc, spread: .6, g: 24, life: [.25, .6]});
    if (this.sp.length < this.cap.spark) this.sp.push({p: p.clone(), v: nrm.clone().add(rdir().multiplyScalar(.5)).normalize().multiplyScalar(70), life: 0, max: .35, g: 4, drag: 0, c: new THREE.Color(0xfff2b0), w: .07, ls: .05});
    this.puff('smoke', p, nrm.clone().multiplyScalar(2), R(.6, .9), .15, .6 * sc, 0x4a4a4e, 0xa0a0a0, 2, -.4);
    if (sc >= 1) { this.snd.clang({p}); this.light(p, 40, 0xffe0a0); } else this.snd.ricochet({p});
  }
  shieldHit(p, center, radius = 6, o = {}) {
    p = at3(p); const c = at3(center), col = o.col ?? COL.aegis, n = p.clone().sub(c).normalize(), hp = c.clone().addScaledVector(n, radius);
    this.fade('bub', c, null, radius, radius * 1.03, .6, .45, col);
    this.fade('flash', hp, null, .4, 3 * (o.sc ?? 1), .9, .2, col);
    this.fade('ring', hp, qFrom(n), .5, 4.5 * (o.sc ?? 1), .9, .4, col);
    this.sparks(hp, 14, n, {col: [0xffffff, col], speed: 18, g: 6, spread: .9});
    this.light(hp, 80, col); this.snd.zap({p: hp});
  }
  // a faint shield bubble that stays (returns the mesh; remove it with scene.remove)
  shieldDome(center, radius = 6, col = COL.aegis) {
    const mat = fadeMat(false, true), g = this.geo.orb.clone(), n = g.attributes.position.count;
    g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(n).fill(.35), 1));
    mat.vertexShader = mat.vertexShader.replace('vC = vec3(1.);', `vC = vec3(${new THREE.Color(col).toArray().map(x => x.toFixed(3)).join(',')});`);
    const m = new THREE.Mesh(g, mat); m.position.copy(at3(center)); m.scale.setScalar(radius); m.renderOrder = 3; this.scene.add(m); return m;
  }
  // ---------- fires, smoke and wrecks ----------
  burn(p, dur = 12, sc = 1, o = {}) {
    const spread = o.spread ?? sc * .8;
    return this.emit(dur, (k, dt) => {
      const c = at3(p), f = k < .7 ? 1 : 1 - (k - .7) / .3;
      for (let i = 0, n = this.chance(16 * sc * f, dt, 'fire'); i < n; i++) this.puff('fire', c.clone().add(new V(R(-1, 1) * spread, R(0, .5) * sc, R(-1, 1) * spread)), new V(R(-.6, .6), R(3, 6) * Math.sqrt(sc), R(-.6, .6)), R(.4, .8), .45 * sc, R(.8, 1.3) * sc, 0, 0, 1.5, -1, true, .3);
      for (let i = 0, n = this.chance(7 * sc, dt); i < n; i++) this.puff('smoke', c.clone().add(new V(R(-1, 1) * spread, sc * R(1, 2), R(-1, 1) * spread)), new V(R(-.5, .5), R(3, 5) * Math.sqrt(sc), R(-.5, .5)), R(3, 5), .5 * sc, R(1.6, 2.6) * sc, f > .5 ? 0x141416 : 0x3a3a3e, 0x6d6d72, .8, -.4, false, 1);
      if (Math.random() < 3 * dt * sc) this.embers(c, 2, spread);
    });
  }
  smoulder(p, dur = 15, sc = 1) {
    return this.emit(dur, (k, dt) => {
      const c = at3(p), f = 1 - k;
      for (let i = 0, n = this.chance(5 * sc * (.4 + f), dt); i < n; i++) this.puff('smoke', c.clone().add(new V(R(-.7, .7) * sc, R(0, .6) * sc, R(-.7, .7) * sc)), new V(R(-.3, .3), R(1.6, 3), R(-.3, .3)), R(2.4, 4), .25 * sc, R(.9, 1.5) * sc, 0x2b2b2e, 0x8a8a8e, .7, -.3, false, 1);
      if (Math.random() < 4 * dt * f) this.puff('fire', c.clone().add(new V(R(-.6, .6) * sc, R(0, .4), R(-.6, .6) * sc)), new V(0, R(1, 2), 0), R(.3, .5), .25 * sc, .55 * sc, 0, 0, 2, -1, true);
      if (Math.random() < 1.5 * dt * f) this.embers(c, 1, sc * .6);
    });
  }
  smokeColumn(p, dur = 10, sc = 1, col = 0x2a2a2e) {
    return this.emit(dur, (k, dt) => { const c = at3(p); for (let i = 0, n = this.chance(6 * sc, dt); i < n; i++) this.puff('smoke', c.clone().add(rdir().multiplyScalar(.5 * sc)), new V(R(-.4, .4), R(3, 5), R(-.4, .4)).multiplyScalar(Math.sqrt(sc)), R(3.5, 5.5), .5 * sc, R(1.6, 2.6) * sc, col, 0x8a8a90, .7, -.3, false, 1); });
  }
  rubble(p, size = 16, keep = 30) {
    const g = G(), c = at3(p); g.position.set(c.x, this.ground(c.x, c.z), c.z); this.scene.add(g);
    const rock = new THREE.IcosahedronGeometry(1, 0), bar = cyl(.18, .18, 1, 6), cols = [0x3a3633, 0x524b44, 0x2a2726, 0x5e5850];
    for (let i = 0; i < 14; i++) { const r = Math.sqrt(Math.random()) * size * .42, a = R(0, 6.283), s = R(.6, 1.6) * size / 14, m = P(g, rock, toon(cols[i % 4]), Math.cos(a) * r, s * .35, Math.sin(a) * r, R(0, 3), R(0, 3), R(0, 3)); m.scale.set(s, s * R(.4, .8), s); }
    for (let i = 0; i < 6; i++) { const a = R(0, 6.283), r = R(0, size * .35), m = P(g, bar, toon(0x3d3f44), Math.cos(a) * r, size * .06, Math.sin(a) * r, R(-1.2, 1.2), R(0, 3), R(.6, 1.5)); m.scale.set(size / 14, size * R(.25, .5), size / 14); }
    const w = {g, life: 0, keep}; this.wrecks.push(w); return g;
  }
  // big multi-stage building destruction. o: {obj (sinks and tilts), h, burn, keep}
  buildingDestroy(p, size = 16, o = {}) {
    const c = at3(p); c.y = this.ground(c.x, c.z); const h = o.h ?? size * .6;
    this.snd.collapse({p: c, delay: .8});
    for (let i = 0; i < 5; i++) this.after(i * .26 + R(0, .15), () => { const q = c.clone().add(new V(R(-.4, .4) * size, R(.3, .9) * h, R(-.4, .4) * size)); this.explode(q, R(.7, 1.2), {air: true}); this.sparks(q, 10); });
    this.emit(3.4, (k, dt) => {
      for (let i = 0, n = this.chance(26, dt); i < n; i++) { const a = R(0, 6.283); this.puff('smoke', c.clone().add(new V(Math.cos(a) * size * .5, R(.3, 1.5), Math.sin(a) * size * .5)), new V(Math.cos(a) * R(3, 7), R(1, 3), Math.sin(a) * R(3, 7)), R(2.6, 4), size * R(.09, .14), size * R(.16, .24), 0x8d7a60, 0xcfc2ac, 1.4, -.2, false, .4); }
    });
    if (o.obj) {
      const ob = o.obj, y0 = ob.position.y, rz = ob.rotation.z, rx = ob.rotation.x;
      this.after(.9, () => this.emit(2.4, k => { const e = k * k; ob.position.y = y0 - h * .9 * e; ob.rotation.z = rz + .14 * e; ob.rotation.x = rx - .08 * e; }));
    }
    this.after(1.45, () => {
      const m = c.clone().add(new V(0, h * .35, 0)); this.explode(m, size / 7, {sound: false}); this.snd.boom(3, {p: m});
      for (let i = 0, n = this.N(22, 'deb'); i < n; i++) { if (this.L.deb.length >= this.cap.deb) break; this.L.deb.push({p: m.clone().add(rdir().multiplyScalar(size * .2)), v: rdir(.3).multiplyScalar(R(10, 24)), life: 0, max: R(2.2, 3.4), s: R(.5, 1.4) * size / 16, c: new THREE.Color([0x3a3633, 0x5e5850, 0x4f7fc4, 0x2a2726][i % 4]), ax: rdir(-1), w: R(2, 7)}); }
      this.fade('ring', new V(c.x, c.y + .2, c.z), null, size * .4, size * 2.6, .7, 1.1, 0xe6d9c2); this.quake = Math.max(this.quake, .7); this.light(m, 900, 0xffb060);
    });
    this.after(2.3, () => { const rb = this.rubble(c, size, o.keep ?? 30); this.burn(c, o.burn ?? 14, Math.max(1, size / 9), {spread: size * .3}); this.scorch(c, size * .75, 40); if (o.onRubble) o.onRubble(rb); });
  }
  // a unit is destroyed: blast, cook-off pops, then a smouldering wreck. o: {dur}
  unitWreck(p, sc = 1, o = {}) {
    const c = at3(p); this.explode(c.clone().add(new V(0, sc * .8, 0)), sc * 1.1);
    for (const t of [.45, .95, 1.6]) this.after(t + R(0, .2), () => { const q = c.clone().add(new V(R(-1, 1) * sc, sc * R(.8, 1.6), R(-1, 1) * sc)); this.puff('fire', q, new V(0, 2, 0), .35, .4 * sc, 1.6 * sc, 0, 0, 3, -1, true); this.sparks(q, 8, Y, {speed: 18}); this.snd.boom(.5, {p: q}); });
    this.smoulder(c.clone().add(new V(0, sc * .6, 0)), o.dur ?? 16, sc); this.scorch(c, sc * 2.4, 30);
  }
  // ---------- strategic strike ----------
  // missile silo launch: hatch blast, huge smoke column, climb, arc across the map, re-entry, then nuke().
  // o: {sc, T (flight seconds), h (apex height), onImpact}. Returns the projectile ({p} is its live position).
  strategicStrike(silo, target, o = {}) {
    const s = at3(silo), tg = at3(target); tg.y = this.surf(tg.x, tg.z); const T = o.T ?? 7, climb = o.climb ?? 1.8, sc = o.sc ?? 5, H = o.climbH ?? 40;
    const base = new V(s.x, this.surf(s.x, s.z), s.z);
    this.snd.siloLaunch({p: s}); this.light(s, 600, 0xffc070);
    this.fade('ring', base.clone().setY(base.y + .3), null, 2, 26, .7, 1.4, 0xe9e2d4);
    for (let i = 0, n = this.N(26); i < n; i++) { const a = R(0, 6.283); this.puff('smoke', base.clone().add(new V(0, 1, 0)), new V(Math.cos(a) * R(8, 16), R(1, 4), Math.sin(a) * R(8, 16)), R(3, 5), 1, R(2.6, 4), 0xd9d6d0, 0xf4f2ee, 1.1, -.2, false, .3); }
    this.emit(3, (k, dt) => { for (let i = 0, n = this.chance(14 * (1 - k * .6), dt); i < n; i++) { const a = R(0, 6.283); this.puff('smoke', base.clone().add(new V(Math.cos(a) * 2, R(.5, 2), Math.sin(a) * 2)), new V(Math.cos(a) * R(4, 10), R(1, 3), Math.sin(a) * R(4, 10)), R(4, 6.5), 1.2, R(3, 4.6), 0xc9c6c0, 0xf0eee9, 1.2, -.15, false, .35); } });
    const m = this.icbm(); m.position.copy(s); this.scene.add(m);
    const P1 = s.clone().add(new V(0, H, 0)), C1v = P1.clone().add(new V(0, o.h ?? 90, 0)), C2 = tg.clone().add(new V(0, (o.h ?? 90) * 1.2, 0));
    const bez = (u, out) => { const iu = 1 - u; return out.set(0, 0, 0).addScaledVector(P1, iu * iu * iu).addScaledVector(C1v, 3 * iu * iu * u).addScaledVector(C2, 3 * iu * u * u).addScaledVector(tg, u * u * u); };
    let whist = false;
    const pr = {p: s.clone(), t: 0, m, tick: dt => {
      pr.t += dt; const prev = pr.p.clone();
      if (pr.t < climb) { const k = pr.t / climb; pr.p.copy(s).y += H * k * k; }
      else { const u = Math.min(1, (pr.t - climb) / T); bez(u ** 1.15, pr.p); }
      const dir = pr.p.clone().sub(prev); if (dir.lengthSq() > 1e-6) m.quaternion.setFromUnitVectors(Y, dir.normalize()); else dir.copy(Y);
      m.position.copy(pr.p); const tail = pr.p.clone().addScaledVector(dir, -4.5);
      const climbing = pr.t < climb + T * .25, n = this.chance(climbing ? 46 : 26, dt);
      for (let i = 0; i < 3; i++) this.puff('fire', tail.clone().addScaledVector(dir, -i * 1.2), dir.clone().multiplyScalar(-10), R(.08, .16), 1, climbing ? 2.6 : 1.6, 0xfffbe8, 0xffb43a, 3, 0, true);
      for (let i = 0; i < n; i++) this.puff('smoke', tail.clone().add(rdir().multiplyScalar(.8)), dir.clone().multiplyScalar(-R(2, 5)).add(rdir().multiplyScalar(1.2)), climbing ? R(5, 8) : R(3, 4.5), 1, climbing ? R(2.6, 4.2) : R(1.4, 2.2), 0xd6d3cd, 0xf6f5f2, 1.3, -.1, false, .35);
      const left = climb + T - pr.t;
      if (left < T * .22) for (let i = 0; i < 2; i++) this.puff('fire', pr.p.clone().addScaledVector(dir, 2.5), rdir().multiplyScalar(2), R(.1, .2), .8, 1.8, 0xffe0a0, 0xff5a1a, 3, 0, true);
      if (!whist && left < 2.6) { whist = true; this.snd.whistle(2.5, {p: tg, f: 950, v: 1.6}); }
      if (pr.t >= climb + T) { this.nuke(tg, sc); if (o.onImpact) o.onImpact(tg); return false; } return true;
    }};
    this.proj.push(pr); return pr;
  }
  icbm() {
    if (!this._icbm) {
      const g = G(), w = toon(0xeceff2), d = toon(0x2c3340), r = toon(0xc63c3c);
      P(g, loft([{z: -4.5, w: 1.3, h: 1.3}, {z: 2.5, w: 1.3, h: 1.3}, {z: 3.8, w: .8, h: .8}, {z: 4.6, w: .1, h: .1}], 16).rotateX(-Math.PI / 2), w);
      P(g, cyl(.68, .68, .6, 16), d, 0, 1.2, 0); P(g, cyl(.68, .68, .4, 16), r, 0, -2.6, 0);
      for (let i = 0; i < 4; i++) { const f = P(g, wing([[0, 0], [1.5, -1.2], [1.5, -2], [0, -2]], .12), d, 0, -2.5, 0, 0, i * Math.PI / 2 + Math.PI / 4, Math.PI / 2); f.position.set(Math.cos(i * Math.PI / 2 + Math.PI / 4) * .6, -2.6, -Math.sin(i * Math.PI / 2 + Math.PI / 4) * .6); }
      this._icbm = g;
    }
    return this._icbm.clone();
  }
  // strategic warhead detonation: blinding flash, shock dome, ground shockwave, fireball, mushroom cloud, long quake
  nuke(p, sc = 5) {
    const g = at3(p); g.y = this.surf(g.x, g.z); const c = g.clone().add(new V(0, sc, 0));
    this.screenFlash = 1; this.quake = Math.max(this.quake, 2.4); this.shake += 3;
    this.fade('flash', c, null, sc * 1.5, sc * 16, 1, .7, 0xffffff, 1.1);
    this.fade('flash', c, null, sc, sc * 9, .9, 1.4, 0xffc070, 1.4);
    this.fade('bub', c, null, sc, sc * 32, .6, 1.5, 0xffffff, 1.3);
    this.fade('ring', g.clone().setY(g.y + .3), null, sc, sc * 44, .85, 3, 0xf4e8d0, 1.2);
    this.fade('ring', g.clone().setY(g.y + .35), null, sc * .5, sc * 24, .7, 2, 0xffd27a, 1.4);
    for (const l of this.lights) { l.l.position.copy(c).y += sc * 2; l.l.color.set(0xffe0a0); l.l.distance = 400; l.i0 = 9000; l.t = -.4; }
    this.after(2.2, () => { for (const l of this.lights) l.l.distance = 60; });
    for (let i = 0, n = this.N(46, 'fire'); i < n; i++) this.puff('fire', c.clone().addScaledVector(rdir(-.3), sc * R(0, 1.4)), new V(R(-2, 2), R(3, 9), R(-2, 2)), R(1.4, 2.8), sc * .6, sc * R(1.1, 2.3), 0, 0, 1.5, -1.5, true);
    for (let i = 0, n = this.N(60); i < n; i++) { const a = i / n * 6.283 + R(0, .1); this.puff('smoke', g.clone().add(new V(0, .8, 0)), new V(Math.cos(a), R(.02, .12), Math.sin(a)).multiplyScalar(R(30, 55)), R(2.6, 4), sc * .4, sc * R(.9, 1.5), 0x8b7454, 0xd6c3a0, 1.1, 0, false, .3); }
    for (let i = 0, n = this.N(40, 'deb'); i < n; i++) { if (this.L.deb.length >= this.cap.deb) break; this.L.deb.push({p: c.clone(), v: rdir(.3).multiplyScalar(R(20, 50)), life: 0, max: R(2, 3.5), s: R(.3, 1), c: new THREE.Color(i % 2 ? 0x2a2a2a : 0x6b5a45), ax: rdir(-1), w: R(3, 9)}); }
    this.sparks(c, 60, null, {speed: 60, up: 0, life: [.4, 1]});
    this.scorch(g, sc * 8, 60);
    this.emit(10, (k, dt) => { // mushroom: stem rising into a rolling cap
      const capY = sc * 3 + sc * 13 * (1 - Math.exp(-k * 3.4)), ring = sc * (1.8 + 2.6 * k), early = k < .22, ck = Math.min(1, k * 3);
      const c0 = new THREE.Color(0xff8a3a).lerp(new THREE.Color(0x4a3a30), ck), c1 = new THREE.Color(0x6b5a50).lerp(new THREE.Color(0x9a9690), ck);
      for (let i = 0, n = this.chance(26, dt); i < n; i++) { const a = R(0, 6.283), r = R(0, sc * .8); this.puff('smoke', g.clone().add(new V(Math.cos(a) * r, R(0, capY * .9), Math.sin(a) * r)), new V(0, R(3, 6), 0), R(2, 3), sc * .3, sc * R(.6, 1.1), c0, c1, 1, -.2, false, .2); }
      for (let i = 0, n = this.chance(42, dt); i < n; i++) { const a = R(0, 6.283), y = capY + R(-.4, .4) * sc; this.puff('smoke', g.clone().add(new V(Math.cos(a) * ring * R(.2, 1), y, Math.sin(a) * ring * R(.2, 1))), new V(Math.cos(a) * R(1.5, 4), R(.5, 2.5), Math.sin(a) * R(1.5, 4)), R(3, 4.4), sc * .5, sc * R(1, 1.8), c0, c1, .9, -.1, false, .25); }
      if (early) for (let i = 0, n = this.chance(40, dt, 'fire'); i < n; i++) this.puff('fire', g.clone().add(new V(R(-1, 1) * ring * .6, capY + R(-1, 1) * sc, R(-1, 1) * ring * .6)), new V(0, R(1, 4), 0), R(.6, 1.1), sc * .5, sc * R(1, 1.6), 0, 0, 1.5, -1, true);
    });
    this.after(.8, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + R(0, .5), r = sc * R(2, 6); this.burn(g.clone().add(new V(Math.cos(a) * r, 0, Math.sin(a) * r)), R(10, 16), .9); } });
    this.light(c, 9000, 0xffe0a0); this.snd.nuke({p: g});
  }
  // remove everything in flight and every lingering effect
  clear() {
    for (const o of this.proj) if (o.m) this.scene.remove(o.m);
    for (const d of this.decals) this.scene.remove(d.m);
    for (const w of this.wrecks) this.scene.remove(w.g);
    this.proj = []; this.decals = []; this.wrecks = []; this.em = []; this.q = []; this.F = []; this.beams = []; this.sp = [];
    for (const k in this.L) this.L[k] = []; this.shake = this.quake = this.screenFlash = 0;
  }
  stats() { return {fire: this.L.fire.length, smoke: this.L.smoke.length, deb: this.L.deb.length, sparks: this.sp.length, fades: this.F.length, proj: this.proj.length, emitters: this.em.length}; }

  update(dt) {
    this.time += dt; this._nt = 0; const tr = this.trIM;
    if (this.q.length) { const due = this.q.filter(x => this.time >= x.at); if (due.length) { this.q = this.q.filter(x => this.time < x.at); for (const x of due) x.f(); } }
    for (const e of this.em) { if (e.dead) continue; e.t += dt; e.fn(Math.min(1, e.t / e.dur), dt, e); if (e.t >= e.dur) e.dead = true; }
    this.em = this.em.filter(e => !e.dead);
    for (const o of this.proj) {
      if (o.dead) continue;
      if (o.tick) { if (!o.tick(dt)) { if (o.m) this.scene.remove(o.m); o.dead = true; } }
    }
    this.proj = this.proj.filter(o => !o.dead);
    // sparks: short bright streaks along their velocity
    for (let i = this.sp.length - 1; i >= 0; i--) {
      const s = this.sp[i]; s.life += dt; const k = s.life / s.max;
      if (k >= 1) { this.sp[i] = this.sp[this.sp.length - 1]; this.sp.pop(); continue; }
      s.v.multiplyScalar(Math.exp(-s.drag * dt)); s.v.y -= s.g * dt; s.p.addScaledVector(s.v, dt);
      const gy = this.surf(s.p.x, s.p.z); if (s.p.y < gy) { s.p.y = gy; s.v.y = Math.abs(s.v.y) * .3; s.v.multiplyScalar(.5); }
      const sp = s.v.length(); if (sp < .01) continue;
      this.trace(s.p, s.v, Math.min(2.2, Math.max(.12, sp * s.ls)), s.w * (1 - k * .6), C1.copy(s.c).lerp(FIRE[3], k * .7).getHex());
    }
    // beams: white core in the tracer mesh, coloured glow in the additive mesh
    { const bm = this.FM.beam; let n = 0;
      for (let i = this.beams.length - 1; i >= 0; i--) {
        const b = this.beams[i]; b.t += dt; if (b.t >= b.dur) { this.beams.splice(i, 1); continue; }
        const a = at3(b.a), e = at3(b.b); if (b.wob) e.add(rdir().multiplyScalar(b.wob));
        const d = e.clone().sub(a), L = d.length(); if (L < .01) continue; d.divideScalar(L);
        const fo = Math.min(1, (b.dur - b.t) / Math.min(.3, b.dur * .5)), fl = b.flick ? .75 + .5 * Math.random() : 1;
        if (b.t < b.coreDur) this.trace(e, d, L, b.w * fl * (b.dur === b.coreDur ? 1 : Math.max(.2, 1 - b.t / b.coreDur)), b.core);
        const mid = a.clone().addScaledVector(d, L / 2); Q.setFromUnitVectors(Z, d);
        for (const [wm, al] of [[2.2, .55], [4.5, .2]]) { if (n >= 64) break; const w = b.w * b.glow * wm * fl * (b.dur > .8 ? 1 : 1 + b.t * 2); M4.compose(mid, Q, S.set(w, w, L)); bm.setMatrixAt(n, M4); bm.setColorAt(n, b.col); bm.aA.array[n++] = al * fo; }
      }
      bm.count = n; bm.instanceMatrix.needsUpdate = true; if (bm.instanceColor) bm.instanceColor.needsUpdate = true; bm.aA.needsUpdate = true; }
    tr.count = this._nt; tr.instanceMatrix.needsUpdate = true; if (tr.instanceColor) tr.instanceColor.needsUpdate = true;
    // fading rings, bubbles, flashes
    { const cnt = {ring: 0, bub: 0, flash: 0};
      for (let i = this.F.length - 1; i >= 0; i--) {
        const f = this.F[i]; f.life += dt; const k = f.life / f.max;
        if (k >= 1) { this.F[i] = this.F[this.F.length - 1]; this.F.pop(); continue; }
        const im = this.FM[f.kind], j = cnt[f.kind]; if (j >= im.aA.count) continue;
        const s = f.s0 + (f.s1 - f.s0) * easeOut(k); M4.compose(f.p, f.q || QI, S.set(s, s, s)); im.setMatrixAt(j, M4); im.setColorAt(j, f.col); im.aA.array[j] = f.a0 * (1 - k) ** f.pow; cnt[f.kind]++;
      }
      for (const k in cnt) { const im = this.FM[k]; im.count = cnt[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.aA.needsUpdate = true; } }
    // puffs
    const wx = this.wind.x * dt, wz = this.wind.z * dt;
    for (const [name, im, ol] of [['fire', this.fireIM], ['smoke', this.smokeIM, this.smokeOL]]) {
      const L = this.L[name]; let n = 0; const max = im.count = 0, lim = im.instanceMatrix.count;
      for (let i = L.length - 1; i >= 0; i--) {
        const o = L[i]; o.life += dt; const k = o.life / o.max;
        if (k >= 1 || n >= lim) { L[i] = L[L.length - 1]; L.pop(); continue; }
        o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.v.y -= o.g * dt; o.p.addScaledVector(o.v, dt); if (o.wf) { o.p.x += wx * o.wf; o.p.z += wz * o.wf; }
        const grow = 1 - (1 - Math.min(1, k * 2.2)) ** 3, s = (o.s0 + (o.s1 - o.s0) * grow) * (k > .6 ? 1 - (k - .6) / .4 : 1);
        M4.compose(o.p, QI, S.set(s, s, s)); im.setMatrixAt(n, M4);
        if (o.fire && o.c0.r === 0 && o.c0.g === 0 && o.c0.b === 0) fireCol(k, C1); else C1.copy(o.c0).lerp(o.c1, Math.min(1, k * 1.4));
        im.setColorAt(n++, C1);
      }
      im.count = n + max; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      if (ol) ol.count = im.count;
    }
    { const L = this.L.deb, im = this.debIM; let n = 0;
      for (let i = L.length - 1; i >= 0; i--) {
        const o = L[i]; o.life += dt; if (o.life >= o.max || n >= 500) { L[i] = L[L.length - 1]; L.pop(); continue; }
        o.v.y -= 30 * dt; o.p.addScaledVector(o.v, dt); const gy = this.surf(o.p.x, o.p.z);
        if (o.p.y < gy) { if (!o.hit && this.isWater(o.p.x, o.p.z) && o.s > .3) { o.hit = 1; this.hitSplash(o.p, .5); } o.p.y = gy; o.v.multiplyScalar(.35); o.v.y = Math.abs(o.v.y) * .4; }
        else if (o.s > .3 && (o.tr = (o.tr || 0) + dt) > .09) { o.tr = 0; this.puff('smoke', o.p, new V(0, .5, 0), .7, .12, .4, 0x444444, 0x9a9a9a, 1); }
        Q.setFromAxisAngle(o.ax, o.life * o.w); const s = o.s * (o.life > o.max - .3 ? (o.max - o.life) / .3 : 1);
        M4.compose(o.p, Q, S.set(s, s * .7, s)); im.setMatrixAt(n, M4); im.setColorAt(n++, o.c);
      }
      im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    for (const d of this.decals) { d.life += dt; const fo = d.max * .8; if (d.life > fo) d.m.scale.setScalar(Math.max(.001, d.s * (1 - (d.life - fo) / (d.max - fo)))); }
    this.decals = this.decals.filter(d => { if (d.life > d.max) { this.scene.remove(d.m); return false; } return true; });
    for (const w of this.wrecks) { w.life += dt; if (w.life > w.keep) w.g.position.y -= dt * 1.2; }
    this.wrecks = this.wrecks.filter(w => { if (w.life > w.keep + 4) { this.scene.remove(w.g); return false; } return true; });
    for (const l of this.lights) { l.t += dt; l.l.intensity = l.t < 0 ? l.i0 : l.t < .45 ? l.i0 * (1 - l.t / .45) ** 2 : 0; }
    this.shake *= Math.exp(-5 * dt); this.quake *= Math.exp(-.42 * dt); if (this.quake < .01) this.quake = 0; this.screenFlash *= Math.exp(-2.6 * dt);
  }
  shakeOffset() {
    const s = Math.min(this.shake, 2.5), t = this.time, q = this.quake;
    return new V(R(-1, 1) * s + q * (Math.sin(t * 23.1) * .6 + Math.sin(t * 37.3) * .4), R(-1, 1) * s + q * Math.sin(t * 29.7) * .8, R(-1, 1) * s + q * (Math.sin(t * 19.3) * .5 + Math.sin(t * 41.9) * .3));
  }
}
