// The very big weapons (strategic strike, doomsday, continental cannon, rail artillery) and the support effects
// (interceptors, mines, gatling, construction spray, underwater wake). Installed onto FX by fx.js. Owned by the combat agent.
import * as THREE from 'three';
import {rgb as rgbOf} from './fx_core.js';
import {siloMissile, doomBody} from './fx_bodies.js';

const V = THREE.Vector3, Y = new V(0, 1, 0), TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// Mushroom cloud: a fixed set of puffs moving on a rolling ring (the cap), a rising column (the stem) and a ground surge (the skirt).
class Cloud {
  constructor(fx, g, o) {
    this.fx = fx; this.g = g; this.o = o; this.t = 0; this.gc = rgbOf(fx.surface(g.x, g.z).l).map(v => v * .72); const n = this.n = Math.round(o.n * (.55 + .45 * fx.quality)), b = this.b = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) { const u = i / n, k = u < .5 ? 0 : u < .74 ? 1 : u < .93 ? 2 : 3, j = i * 8; b[j] = k; b[j + 1] = Math.random() * TAU; b[j + 2] = Math.random() * TAU; b[j + 3] = Math.sqrt(Math.random()); b[j + 4] = Math.floor(Math.random() * 8); b[j + 5] = Math.random(); b[j + 6] = .75 + Math.random() * .5; b[j + 7] = Math.random() * TAU; }
  }
  tick(dt) {
    const {fx, g, o, b} = this, t = (this.t += dt), D = o.dur, k = t / D; if (k >= 1) return false;
    const rise = 1 - Math.exp(-t / o.rise), H = o.h * (.12 + .88 * rise) + o.h * .1 * k, R = o.cap * (.22 + .78 * (1 - Math.exp(-t / (o.rise * 1.25)))) * (1 + k * .25), r = R * .5, roll = 2.6 * o.rise * (1 - Math.exp(-t / (o.rise * 2.2))) * 1.1;
    const cool = clamp(t / o.cool), dis = sm(.55, 1, k), wx = fx.wind.x * t * t * .035, wz = fx.wind.z * t * t * .035, S = fx.sprites, al = .95 * (1 - sm(.72, 1, k));
    // lit from inside while hot, then brown, then pale grey
    const c0 = .20 + .24 * sm(0, 1, t / (o.cool * 2)), cr = c0 * 1.16, cg = c0 * .98, cb = c0 * .86;
    for (let i = 0; i < this.n; i++) {
      const j = i * 8, kind = b[j], a = b[j + 1], ph = b[j + 2], m = b[j + 3], fr = b[j + 4], q = b[j + 5], sz = b[j + 6], rot = b[j + 7] + t * (q - .5) * .25;
      if (kind === 0) { // rolling cap
        const f = ph - roll, c = Math.cos(f), s = Math.sin(f), rr = r * (.35 + .65 * m), rad = Math.max(0, R * .62 + rr * c * 1.02), y = H + rr * s * .82 + (R - rad) * .16, hot = clamp(1.35 - cool * 1.35 + (c < 0 ? .25 : 0) - (s > .3 ? .28 * cool : 0) - m * .2 * cool), sh = 1 + s * .3 - (c < 0 ? .1 : 0);
        S.put(g.x + Math.cos(a) * rad + wx, g.y + y, g.z + Math.sin(a) * rad + wz, r * .74 * sz * (.6 + .4 * rise), cr * sh, cg * sh, cb * sh, al, rot, fr, .04 + dis * (.55 + q * .3), hot * (1 - cool) + (cool < 1 ? .12 * (1 - cool) : 0) + Math.max(0, .42 * (1 - t / (o.cool * 2.4))) * (c < -.2 && s < .4 ? 1 : 0));
      } else if (kind === 1) { // stem: flows upward for ever, flares at the base and under the cap
        const u = (q + t * .085 * (1 + .4 * (1 - k))) % 1, e = Math.min(1, Math.min(u, 1 - u) * 7), w = o.stem * (.8 + 1.1 * (1 - u) ** 4 + .55 * u ** 3) * (.6 + .4 * rise), sp = a + t * .22, x = Math.cos(sp) * w * m * .8, z = Math.sin(sp) * w * m * .8;
        S.put(g.x + x + wx * u, g.y + u * H * .97, g.z + z + wz * u, w * .82 * sz * (.35 + .65 * e), cr * .92, cg * .9, cb * .88, al * e, rot, fr, .04 + dis * (.6 + q * .25), clamp(1.25 - cool * 1.5) * (1 - u * .25));
      } else if (kind === 2) { // base surge
        const sr = o.surge * (1 - Math.exp(-t / (o.rise * 1.3))) * (.35 + .75 * q) + o.stem, x = g.x + Math.cos(a) * sr, z = g.z + Math.sin(a) * sr, fd = 1 - sm(.12, .5, k), s = (sr * .15 + o.surge * .03) * sz;
        if (fd > .02) { const w = fx.isWater(x, z); S.put(x + wx * .5, fx.surf(x, z) + s * .3, z + wz * .5, s, w ? .8 : this.gc[0], w ? .9 : this.gc[1], w ? .95 : this.gc[2], .8 * fd * clamp(t * 1.5), rot, fr, .04 + (1 - fd) * .6, clamp(.7 - t * .9)); }
      } else { // thin white collar round the rising stem
        const v = sm(.6, 1.6, t / o.rise) * (1 - sm(2.2, 4.2, t / o.rise)); if (v < .02) continue; const rad = R * (.75 + .55 * sm(.6, 3.5, t / o.rise)) * (.95 + .1 * m);
        S.put(g.x + Math.cos(a) * rad + wx, g.y + H * .7 + Math.sin(ph) * r * .05, g.z + Math.sin(a) * rad + wz, r * .24 * sz, .9, .93, .97, .5 * v, rot, fr, .1 + .3 * q, 0);
      }
    }
    if (o.front && t < 5) { // dust wall right behind the shock front: a closed ring of puffs
      const F = 84, rad = o.stem + o.front * (1 - Math.exp(-t * .75)), al2 = .7 * (1 - sm(1.2, 5, t)) * clamp(t * 4), s = rad * TAU / F * 1.25 + 2;
      for (let i = 0; i < F; i++) { const h1 = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1, h2 = Math.abs(Math.sin(i * 78.233) * 12543.1) % 1, a = (i + h1 * .5) / F * TAU, rr = rad * (.9 + .12 * h2), x = g.x + Math.cos(a) * rr, z = g.z + Math.sin(a) * rr, w = fx.isWater(x, z), ss = s * (.8 + .5 * h1); S.put(x, fx.surf(x, z) + ss * .22, z, ss, w ? .84 : this.gc[0], w ? .92 : this.gc[1], w ? .96 : this.gc[2], al2, h1 * TAU + t * .3, Math.floor(h2 * 8), .05 + .1 * t, 0); }
    }
    return true;
  }
}

// Soft round motes of light with a bright core, true to size but never smaller than about two pixels. One draw call for all builders.
class Pixels {
  constructor(scene, max = 14000) {
    this.max = max; this.n = 0; const g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); this.c = new THREE.BufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.p); g.setAttribute('aC', this.c); g.setAttribute('position', this.p); g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({uniforms: {res: {value: new THREE.Vector2(1, 1)}}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 aP; attribute vec4 aC; uniform vec2 res; varying vec4 vC;
void main(){ vC = aC; vec4 m = viewMatrix * vec4(aP.xyz, 1.); gl_Position = projectionMatrix * m; gl_Position.z -= .0006 * gl_Position.w; float s = aP.w * projectionMatrix[1][1] * res.y * .5 / max(1., -m.z), lo = res.y / 340.; vC.a *= clamp(s / lo, .35, 1.); gl_PointSize = clamp(s, lo, lo * 14.); }`,
    fragmentShader: `varying vec4 vC; void main(){ vec2 q = abs(gl_PointCoord - .5) * 2.; float d = max(q.x, q.y), core = 1. - smoothstep(.46, .56, d), halo = (1. - d) * (1. - d); vec3 c = mix(vC.rgb, vec3(1.), core * .28);
  gl_FragColor = linearToOutputTexel(vec4(c, 1.)); float a = clamp(halo * .3 + core, 0., 1.) * vC.a; gl_FragColor = vec4(gl_FragColor.rgb * a, a * .85); }`}); // light on top of the picture, but still visible on snow
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; const sz = new THREE.Vector2(); this.mesh.onBeforeRender = r => { r.getDrawingBufferSize(sz); this.mat.uniforms.res.value.copy(sz); }; scene.add(this.mesh);
  }
  put(x, y, z, s, c, al) { if (this.n >= this.max) return; const i = this.n++ * 4, a = this.p.array, b = this.c.array; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = s; b[i] = c[0]; b[i + 1] = c[1]; b[i + 2] = c[2]; b[i + 3] = al; }
  end() { const g = this.mesh.geometry; g.setDrawRange(0, this.n); this.mesh.visible = this.n > 0; if (this.n) for (const b of [this.p, this.c]) { b.clearUpdateRanges?.(); b.addUpdateRange?.(0, this.n * 4); b.needsUpdate = true; } this.n = 0; }
  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); }
}

export function installBig(FX, {R, rdir, qFrom, at3, rgb}) {
  const T1 = new V(), T2 = new V(), T3 = new V(), M = {};

  M.icbm = function (side) { return siloMissile(side || this.side); };
  M._doomBody = function (side) { return doomBody(side || this.side); };

  // shared flight of the two silo missiles. The body's +y points forward.
  M._heavyFlight = function (s, tg, o) { // o: {climb, H, h, T, size, body, col}
    const {climb, H, T, size: z} = o, m = o.body; m.position.copy(s); m.scale.setScalar(o.scale); this.scene.add(m);
    const P1 = new V(s.x, s.y + H, s.z), C1 = new V(P1.x, P1.y + o.h, P1.z), C2 = new V(tg.x + (s.x - tg.x) * .12, tg.y + o.h * 1.25, tg.z + (s.z - tg.z) * .12);
    const tr = this.trails.add({w0: .8 * z, w1: 3 * z, life: 5.5, c0: 0xc9c5be, c1: 0xefece7, alpha: .95, step: Math.max(4, (H + o.h * 2 + s.distanceTo(tg)) / (climb + T) * .13), heat: .35, rise: 0});
    const pr = {p: s.clone(), v: new V(0, 1, 0), t: 0, T: climb + T, m, dead: false, type: null, tr, whist: false, last: false}, fx = this;
    // stop it in the air (used by interceptors)
    pr.kill = (boom = true) => { if (pr.dead || pr.last) return false; pr.last = true; if (boom) fx._airKill(pr.p.clone(), z, pr.v); if (o.onKill) o.onKill(pr.p.clone()); return true; };
    pr.tick = dt => {
      if (pr.last) return false; pr.t += dt; const p = pr.p;
      if (pr.t < climb) { const k = pr.t / climb; p.set(s.x, s.y + H * k * k, s.z); pr.v.set(0, 1, 0); }
      else { const u = clamp((pr.t - climb) / T) ** 1.12, i = 1 - u, a = i * i * i, b = 3 * i * i * u, c = 3 * i * u * u, d = u * u * u; pr.v.set(3 * i * i * (C1.x - P1.x) + 6 * i * u * (C2.x - C1.x) + 3 * u * u * (tg.x - C2.x), 3 * i * i * (C1.y - P1.y) + 6 * i * u * (C2.y - C1.y) + 3 * u * u * (tg.y - C2.y), 3 * i * i * (C1.z - P1.z) + 6 * i * u * (C2.z - C1.z) + 3 * u * u * (tg.z - C2.z)).normalize(); p.set(P1.x * a + C1.x * b + C2.x * c + tg.x * d, P1.y * a + C1.y * b + C2.y * c + tg.y * d, P1.z * a + C1.z * b + C2.z * c + tg.z * d); }
      m.position.copy(p); m.quaternion.setFromUnitVectors(Y, pr.v); const left = climb + T - pr.t, bk = o.back, x = p.x - pr.v.x * bk, y = p.y - pr.v.y * bk, zz = p.z - pr.v.z * bk, bn = left > T * .3, f = z * R(.85, 1.15), c = rgb(o.col ?? 0xffa63c);
      if (bn) { fx.lines.put(x - pr.v.x * 7 * f, y - pr.v.y * 7 * f, zz - pr.v.z * 7 * f, x, y, zz, .1 * z, 1.05 * z, c[0], c[1], c[2], 1, 1, 1, .7, 0); fx.glow(x, y, zz, 4.6 * f, o.col ?? 0xffa63c, .95); fx.trails.push(tr, x, y, zz, fx.time); }
      else { if (tr) tr.done = true; const n = bk * .9; fx.glow(p.x + pr.v.x * n, p.y + pr.v.y * n, p.z + pr.v.z * n, 3.4 * f, 0xff6a24, .95); fx.lines.put(p.x - pr.v.x * 26 * z, p.y - pr.v.y * 26 * z, p.z - pr.v.z * 26 * z, p.x + pr.v.x * n, p.y + pr.v.y * n, p.z + pr.v.z * n, .1, 1.3 * z, 1, .32, .06, .85, 1, .7, .9, 0); }
      if (!pr.whist && left < 2.6) { pr.whist = true; fx.snd.whistle(2.5, {p: tg, f: 950, v: 1.6}); }
      if (left <= 0) { pr.last = true; o.hit(); return false; } return true;
    };
    this.proj.push(pr); return pr;
  };
  M._launchCloud = function (base, z, dur) { // smoke rolling out of the silo
    this.fade('ring', base, null, 2 * z, 26 * z, .7, 1.4, 0xe9e2d4);
    this.emit(dur, (k, dt) => { for (let i = 0, n = this.chance((k < .15 ? 60 : 20 * (1 - k * .6)), dt); i < n; i++) { const a = R(0, TAU), v = R(5, 14) * z * (1 - k * .5); this.pf(base.x + Math.cos(a) * 2 * z, base.y + R(.5, 2) * z, base.z + Math.sin(a) * 2 * z, Math.cos(a) * v, R(.6, 3) * z, Math.sin(a) * v, R(3, 5.5), 1.3 * z, R(3, 4.8) * z, 0xc4bfb7, 0xeeebe6, 1.15, -.15, .6, .85, k < .4 && i % 3 === 0 ? .5 : 0); } });
  };
  M._airKill = function (p, z, vel) { // a warhead broken up in mid-air
    this.explode(p, 1.4 + z, {air: true}); this.flash(p, 5 * z, 15 * z, 1, .3, 0xcfeeff, 9); this.fade('bub', p, null, 2, 24 * z, .7, .7, 0xdff4ff); this.fade('ring', p, qFrom(vel || Y), 2, 20 * z, .7, .6, 0xffffff);
    for (let i = 0, n = 5 + Math.round(3 * z); i < n; i++) this.chunk(p, rdir(-.5).multiplyScalar(R(8, 20) * z).addScaledVector(vel || Y, 9), R(.35, .8) * z, [0xd9dde3, 0x2b2e36, 0xb5302a][i % 3], R(3.5, 5), true); this.snd.interceptHit({p});
  };

  // missile silo launch: hatch blast, smoke column, climb, arc across the map, re-entry, then nuke().
  // o: {sc, T (flight seconds after the climb), climb, h (apex height), onImpact, onKill}. Returns the projectile: {p (live position), kill()}.
  M.strategicStrike = function (silo, target, o = {}) {
    const s = at3(silo), tg = at3(target); tg.y = this.surf(tg.x, tg.z); const sc = o.sc ?? 5, base = new V(s.x, this.surf(s.x, s.z), s.z); this.snd.siloLaunch({p: s}); this.light(s, 600, 0xffc070, 90, 1.5); this._launchCloud(base, 1, 3);
    return this._heavyFlight(s, tg, {climb: o.climb ?? 1.8, H: o.climbH ?? 40, T: o.T ?? 7, h: o.h ?? Math.max(90, Math.min(320, s.distanceTo(tg) * .3)), size: 1, scale: 1, back: 4.9, col: this._sd(o) === 'v' ? 0xff8a34 : 0xffc46a, body: this.icbm(this._sd(o)), onKill: o.onKill, hit: () => { this.nuke(tg, sc); if (o.onImpact) o.onImpact(tg); }});
  };
  // strategic warhead detonation. sc 5 is the missile silo
  M.nuke = function (p, sc = 5) {
    const g = at3(p); g.y = this.surf(g.x, g.z); const c = new V(g.x, g.y + sc, g.z), near = clamp(1.4 - this.camP.distanceTo(g) / 1400, .25, 1); this.screenFlash = Math.max(this.screenFlash, .95 * near); this.quake = Math.max(this.quake, 1.9 * near);
    this.flash(c, sc * 10, sc * 22, 1, .6, 0xfff0c8, 9); this.flash(c, sc * 6, sc * 18, .7, 1.8, 0xff9a44); this.fade('bub', c, null, sc, sc * 26, .75, 1.3, 0xffffff, 1.2); this.fade('ring', g, null, sc, sc * 40, .85, 2.6, 0xf4e8d0, 1.2, {band: .16, lift: .5}); this.after(.25, () => this.fade('ring', g, null, sc, sc * 24, .7, 2.2, 0xffd27a, 1.3, {band: .2, lift: .5}));
    this.light(c.clone().setY(c.y + sc * 2), 16000, 0xffd9a0, 420, 2.2);
    for (let i = 0; i < 8; i++) this.chunk(c, rdir(.3).multiplyScalar(R(24, 46)), R(.5, 1.1), 0x4a3e32, R(2.4, 3.6), true); this.sparks(c, 40, null, {speed: 60, up: 0, life: [.5, 1.2], w: .16});
    this.scorch(g, sc * 7, 45, 1.1); this.clouds.push(new Cloud(this, g, {n: 210, dur: 15, front: sc * 24, h: sc * 13, cap: sc * 6.4, stem: sc * 1.5, surge: sc * 13, rise: 2.6, cool: 4.5}));
    this.after(.9, () => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + R(0, .5), r = sc * R(2, 6), x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r; if (!this.isWater(x, z)) this.burn(new V(x, this.ground(x, z), z), R(9, 14), 1.1); } }); if (this.isWater(g.x, g.z)) this.splash(g, sc * 1.2, false); this.snd.nuke({p: g});
  };

  // THE ultimate weapon. from: silo, to: target, T: seconds from this call until impact (at least 4).
  // o: {sc (default 10), warn (seconds of red warning rings at the target, default 5), h, sound, onImpact(point), onKill(point)}.
  // Returns the projectile: {p (live position), T, kill()}; kill() breaks it up in the air and cancels the warning and the impact.
  M.doomsday = function (from, to, T = 12, o = {}) {
    T = Math.max(4, T); const s = at3(from), tg = at3(to), sc = o.sc ?? 10; tg.y = this.surf(tg.x, tg.z); const base = new V(s.x, this.surf(s.x, s.z), s.z), climb = Math.min(3.4, T * .35);
    this.snd.doomsdayLaunch({p: s}); this.light(s, 2600, 0xffb060, 160, climb); this._launchCloud(base, 2.3, 4.5); this.quake = Math.max(this.quake, 1.1 * clamp(1.4 - this.camP.distanceTo(s) / 700)); for (let i = 1; i < 4; i++) this.after(i * .45, () => this.fade('ring', base, null, 4, 60, .5, 1.5, 0xf0e4cc, 1.4, {band: .22}));
    const pr = this._heavyFlight(s, tg, {climb, H: 70, T: T - climb, h: o.h ?? Math.max(170, Math.min(480, s.distanceTo(tg) * .4)), size: 2.2, scale: 1.25, back: 11, body: this._doomBody(this._sd(o)), col: this._sd(o) === 'v' ? 0xff7a2e : 0xffc85a, onKill: o.onKill, hit: () => { this.doomsdayImpact(tg, sc); if (o.onImpact) o.onImpact(tg); }});
    const w = Math.min(o.warn ?? 5, T - .5); this.after(T - w, () => { // the target glows red, rings close in on it
      if (pr.dead) return; const al = this.snd.alarm(w, {p: tg}); let n = 0; this.emit(w, (k, dt, e) => { if (pr.dead) { al?.stop?.(); e.stop(); return; } const pu = .55 + .45 * Math.sin(e.t * (7 + k * 14)); this.glow(tg.x, tg.y + 1.5, tg.z, sc * (1.4 + 1.6 * k) * (.8 + .3 * pu), 0xff2a14, .35 + .5 * k); if (e.t > n * .55) { n++; this.fade('ring', tg, null, sc * 8, sc * 1.2, .95, 1.3, 0xff3a1c, .5, {band: .1, lift: .5}); this.light(tg, 900, 0xff2a14, 110, .5); } });
    });
    return pr;
  };
  // the impact alone (white flash, shock dome, base surge, a cloud that towers for ~20 s, ash, long rumble)
  M.doomsdayImpact = function (p, sc = 10) {
    const g = at3(p); g.y = this.surf(g.x, g.z); const c = new V(g.x, g.y + sc, g.z), near = clamp(1.5 - this.camP.distanceTo(g) / 2200, .35, 1); this.screenFlash = 2.6 * near; this.quake = Math.max(this.quake, 3 * near); this.quakeDecay = .2; this.snd.doomsdayImpact({p: g});
    this.flash(c, sc * 14, sc * 34, 1, .9, 0xfff4d8, 9); this.flash(c, sc * 9, sc * 24, .8, 3.4, 0xff8a3a); this.light(c.clone().setY(c.y + sc * 4), 60000, 0xffd9a0, 900, 4);
    this.fade('bub', c, null, sc, sc * 34, .95, 2.4, 0xffffff, .9); this.after(.35, () => this.fade('bub', c, null, sc, sc * 25, .7, 2.4, 0xffd9a0, 1)); this.after(1.1, () => this.fade('bub', c, null, sc * 4, sc * 42, .4, 3, 0xe6f2ff, 1.1));
    for (const [t, r, a, d, col, b] of [[0, 62, .95, 4.6, 0xfff6e4, .1], [.3, 46, .85, 4.2, 0xffb45a, .14], [.9, 34, .7, 4, 0xe6d3ae, .3]]) this.after(t, () => this.fade('ring', g, null, sc, sc * r, a, d, col, 1, {band: b, lift: .8}));
    for (let i = 0; i < 16; i++) this.chunk(c, rdir(.35).multiplyScalar(R(34, 70)), R(.9, 2.2), i % 2 ? 0x3a3633 : 0x6b5a45, R(3.4, 5), true); this.sparks(c, 80, null, {speed: 95, up: 0, life: [.7, 1.8], w: .24, g: 16});
    this.scorch(g, sc * 9, 90, 1.25); this.clouds.push(new Cloud(this, g, {n: 400, dur: 27, front: sc * 40, h: sc * 17, cap: sc * 8.5, stem: sc * 1.9, surge: sc * 20, rise: 3.6, cool: 8}));
    this.after(1.2, () => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R(0, .5), r = sc * R(3, 13), x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r; if (!this.isWater(x, z)) this.burn(new V(x, this.ground(x, z), z), R(14, 22), R(1.2, 2)); } }); this.after(3.5, () => this.ashFall(g, sc * 17, 24));
  };
  // grey flakes and a few glowing embers sinking over an area
  M.ashFall = function (p, radius = 120, dur = 20, rate = 34) {
    const c = at3(p); return this.emit(dur, (k, dt) => { for (let i = 0, n = this.chance(rate * Math.min(1, k * 6) * (k > .8 ? (1 - k) * 5 : 1), dt); i < n; i++) { const a = R(0, TAU), r = Math.sqrt(Math.random()) * radius, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = this.surf(x, z), h = R(16, 55), v = R(4.5, 8); if (i % 6 === 0) this._spark(x, y + h * .5, z, this.wind.x, -4, this.wind.z, h * .5 / 4, 0, 0, 0xff8a30, .14, .05); else this.pf(x, y + h, z, 0, -v, 0, h / v + .4, .22, .34, 0x6a6764, 0x9a9794, 0, 0, 1.6, .9, 0, 10, y); } });
  };

  // anti-missile shot. target: the projectile returned by strategicStrike/doomsday, or any position source.
  // o: {T (seconds to the meeting point), sc, kill (default true: also calls target.kill(); false: the caller breaks the target up itself, no blast here), onHit(point)}
  M.interceptor = function (from, target, o = {}) {
    const a = at3(from), e = at3(target), T = o.T ?? clamp(.35 + a.distanceTo(e) / 260, .5, 2.4), sc = o.sc ?? 1, s = 1.05 * sc, c = new V(a.x + (e.x - a.x) * .1, a.y + Math.max(14, (e.y - a.y) * .55), a.z + (e.z - a.z) * .1), side = this._sd(o), pr = this._proj('interceptor', s, side), col = o.col ?? (side === 'v' ? 0xffa050 : 0x9fe6ff);
    pr.p.copy(a); pr.v.set(0, 1, 0); this._face(pr); pr.tr = this.trails.add({w0: .22 * s, w1: 1.15 * s, life: 2.8, c0: 0xe4eef4, c1: 0xffffff, alpha: .95, step: Math.max(2.5, a.distanceTo(e) / T * .055), heat: 0}); this.snd.interceptor({p: a, f: side}); this.flash(a, 2 * sc, 4.5 * sc, 1, .16, col, 9); this.dust(a, .9 * sc, 0xe6e6e6); this.light(a, 160, col, 40, .25);
    for (let i = 0, n = this.N(7); i < n; i++) this.pf(a.x, a.y, a.z, R(-5, 5), R(-1, 3), R(-5, 5), R(1.4, 2.4), .6 * sc, 1.9 * sc, 0xd2d6d8, 0xf6f6f6, 2, -.2, .8, .8);
    pr.tick = dt => {
      pr.t += dt; at3(target, e); const u = clamp(pr.t / T) ** 1.5, i = 1 - u, p = pr.p; p.set(a.x * i * i + 2 * c.x * i * u + e.x * u * u, a.y * i * i + 2 * c.y * i * u + e.y * u * u, a.z * i * i + 2 * c.z * i * u + e.z * u * u); pr.v.set((c.x - a.x) * i + (e.x - c.x) * u, (c.y - a.y) * i + (e.y - c.y) * u, (c.z - a.z) * i + (e.z - c.z) * u); this._face(pr); this._burner(pr, 1.7 * s, 1.3 * s, col); this._tail(pr, 1.8 * s);
      if (u >= 1) { const q = p.clone(); if (o.kill !== false && !(target && typeof target.kill === 'function' && target.kill())) this._airKill(q, .8 * sc, pr.v.clone().normalize()); else if (o.kill === false) this.after(.12, () => { if (target && !target.dead) this._airKill(q, .4 * sc, pr.v.clone().normalize()); }); // a hit that was not enough
        if (o.onHit) o.onHit(q); return false; } return true;
    };
    return pr;
  };
  // every projectile body side by side, floating and turning (Aegis row and Vex row). For the weapons tab.
  M.showBodies = function (center, dur = 9) {
    const c = at3(center), kinds = ['shell', 'arty', 'mortar', 'rocket', 'missile', 'cruise', 'interceptor', 'torp', 'bomb', 'slug', 'dc'];
    for (const [r, side] of ['a', 'v'].entries()) kinds.forEach((k, i) => { const pr = this._proj(k, 1, side), y = c.y + 6 - r * 4; pr.p.set(c.x + (i - 5) * 3.4, y, c.z); pr.tick = dt => { pr.t += dt; pr.q.setFromAxisAngle(T1.set(.12, 1, 0).normalize(), Math.PI / 2 + Math.sin(pr.t * .8 + i * .15) * .9); return pr.t < dur; }; });
  };
  // a mine going off: under water a sharp column and foam, on land a tall fountain of earth
  M.mineBlast = function (p, sc = 1.6) {
    p = at3(p); const x = p.x, z = p.z, y = this.surf(x, z), w = this.isWater(x, z), q = new V(x, y, z); this.snd.mine({p: q, water: w}); this.flash(new V(x, y + .6, z), 3 * sc, 6 * sc, 1, .12, w ? 0xdff8ff : 0xffd890, 9);
    if (w) this.uwBlast(new V(x, y - 1.5, z), sc * 1.05, {noSound: true}); else { this.explode(new V(x, y + .3, z), sc * .8, {sound: false}); const G0 = this.surface(x, z); for (let i = 0, n = this.N(14 * Math.max(.3, G0.spout)); i < n; i++) { const k = Math.random(); this.pf(x + R(-.4, .4) * sc, y, z + R(-.4, .4) * sc, R(-1.6, 1.6), R(8, 19) * Math.sqrt(sc) * (.5 + k), R(-1.6, 1.6), R(1, 1.6), .5 * sc, R(.8, 1.2) * sc * (1.2 - k * .5), G0.d, G0.l, .7, 19, .2, .92, 0, -1, y - .4); } }
    for (let i = 0; i < 6; i++) this.chunk(new V(x, y + .5, z), rdir(.5).multiplyScalar(R(12, 24)), R(.14, .32) * sc, 0x3a3f46, R(1.3, 2), i < 3);
  };
  // rail artillery: a flat, very fast glowing slug with a vapour lane. o: {T (flight seconds), col, sc, charge, onHit}
  // With charge the muzzle flash comes that much later; T counts from the muzzle flash.
  M.railArtillery = function (from, to, o = {}) {
    const side = this._sd(o), col = o.col ?? (side === 'v' ? 0xff9a4a : 0x7fdcff), sc = o.sc ?? 1.6, charge = o.charge ?? 0, c = rgb(col), go = () => {
      const a = at3(from), b = at3(to), L = a.distanceTo(b), T = Math.max(.08, o.T ?? L / 900), g = 8 * Math.max(L * .012, this._lift(a, b)) / (T * T), d = b.clone().sub(a).normalize(), q = qFrom(d), tr = this.trails.add({w0: .16 * sc, w1: .95 * sc, life: 1.9, c0: 0xdff4ff, c1: 0xffffff, alpha: .7, step: Math.max(3, L / 40), rise: .3});
      const pr = this._arc('slug', a, b, T, g, .8 * sc, pr => { const p = pr.p, v = pr.v, l = v.length() || 1, k = Math.min(30 * sc, l * pr.t) / l; this.lines.put(p.x - v.x * k, p.y - v.y * k, p.z - v.z * k, p.x, p.y, p.z, .05, .3 * sc, c[0], c[1], c[2], 1, 1.4, 1, .6, 0); this.lines.put(p.x - v.x * k * .6, p.y - v.y * k * .6, p.z - v.z * k * .6, p.x, p.y, p.z, .1, 1.1 * sc, c[0], c[1], c[2], .7, 3, 0, 2, 0); this.glow(p.x, p.y, p.z, 2.4 * sc, col, .9); this.trails.push(tr, p.x, p.y, p.z, this.time); }, p => { if (o.onHit) o.onHit(p); else { this.explode(p, sc, {}); this.railHit(p, d, sc, col); } }, side); pr.tr = tr; this.trails.push(tr, a.x, a.y, a.z, this.time);
      this.snd.railArty({p: a}); this.muzzle(a, d, 1.5 * sc, {col}); for (let i = 0; i < 4; i++) this.fade('ring', a.clone().addScaledVector(d, 1 + i * 3.2 * sc), q, .4, (4.6 - i * .8) * sc, .7 - i * .12, .3 + i * .08, i ? 0xffffff : col); this.beam(a, a.clone().addScaledVector(d, Math.min(L, 40)), {w: .2 * sc, col, dur: .22, coreDur: .12}); this.addShake(a, .35 * sc); return pr;
    };
    if (charge > 0) { this.emit(charge, k => { at3(from, T1); this.glow(T1.x, T1.y, T1.z, (.8 + 2.6 * k) * sc, col, .3 + .7 * k); }); this.after(charge, go); return null; } return go();
  };
  // continental cannon: a mountain-shaking muzzle blast, a glowing shell high over the map, a building-sized blast.
  // o: {T (flight seconds, default 7), sc (blast, default 4), h (peak height), onHit}
  M.continentalCannon = function (from, to, o = {}) {
    const a = at3(from), b = at3(to), L = a.distanceTo(b), T = o.T ?? 7, sc = o.sc ?? 4, h = o.h ?? clamp(L * .32, 60, 420), side = this._sd(o), hc = side === 'v' ? 0xff6a24 : 0xffb04a, tr = this.trails.add({w0: .5, w1: 1.1, life: .8, c0: 0xffe2b8, c1: 0xece9e4, alpha: .42, step: Math.max(4, Math.hypot(L, h * 2) / T * .08), heat: .3}); let w = false;
    const pr = this._arc('arty', a, b, T, 8 * h / (T * T), 3.4, pr => { const p = pr.p; this.trails.push(tr, p.x, p.y, p.z, this.time); this.trace(pr.p, pr.v, Math.min(20, pr.v.length() * pr.t), 1, hc, 1.8); this.glow(p.x, p.y, p.z, 5, hc, .8); if (!w && T - pr.t < 2.2) { w = true; this.snd.whistle(Math.min(2.1, T - pr.t), {p: b, f: 1050, v: 1.4}); } }, p => { if (o.onHit) o.onHit(p); else { if (o.aoe) { this.areaBlast(p, o.aoe, sc); this.flash(p, o.aoe * .3, o.aoe * .9, .9, .3, 0xffd9a0); } else this.explode(p, sc); this.fade('ring', p, null, sc, o.aoe ? o.aoe * 1.5 : sc * 16, .8, 1.5, this.isWater(p.x, p.z) ? 0xffffff : 0xf2e2c2, 1.2, {band: .18}); this.quake = Math.max(this.quake, .6 * clamp(1.4 - this.camP.distanceTo(p) / 500)); } }, side); pr.tr = tr; this.trails.push(tr, a.x, a.y, a.z, this.time);
    const d = pr.v.clone().normalize(), q = qFrom(d); this.snd.continental({p: a}); this.muzzle(a, d, 4.4); this.flash(a, 9, 20, 1, .22, 0xffc870, 9); this.light(a, 2400, 0xffb060, 130, .5); for (let i = 0; i < 3; i++) this.fade('ring', a.clone().addScaledVector(d, 2 + i * 6), q, 2, 17 - i * 4, .65 - i * .12, .5 + i * .12);
    for (let i = 0, n = this.N(16); i < n; i++) { const v = R(8, 30); this.pf(a.x + d.x * 2, a.y + d.y * 2, a.z + d.z * 2, d.x * v + R(-4, 4), d.y * v + R(-3, 3), d.z * v + R(-4, 4), R(1.8, 3.6), 1.6, R(3, 5), 0x8a8681, 0xd2cfca, 2.2, -.4, .9, .8, i % 2 ? .75 : 0); }
    const gx = a.x + d.x * 3, gz = a.z + d.z * 3; this.fade('ring', new V(gx, 0, gz), null, 3, 42, .75, 1.2, 0xeadcbe, 1.3, {band: .24}); this.dust(new V(gx, 0, gz), 3); this.quake = Math.max(this.quake, .8 * clamp(1.5 - this.camP.distanceTo(a) / 400)); return pr;
  };
  // gatling tower: spin-up, a dense stream, spent cases and a smoking barrel. o: {dur, rate, sc, spread, metal, walk}
  M.gatling = function (from, to, o = {}) {
    const dur = o.dur ?? 1.4, sc = o.sc ?? .6; this.snd.gatling(dur, {p: at3(from), f: this._sd(o)}); this.chaingun(from, to, {spread: 1, speed: 260, rate: 26, spin: .28, ...o, dur, sc, sound: false});
    this.emit(dur + .28, (k, dt) => { if (k > .2 && Math.random() < 9 * dt * this.quality) { at3(from, T1); at3(to, T2).sub(T1).normalize(); this.chunk(T1.addScaledVector(T2, -1.6), T3.set(-T2.z * 4 + R(-1, 1), R(3, 5), T2.x * 4 + R(-1, 1)), .11, 0xe0b04a, 1); } });
    this.after(dur + .3, () => this.emit(1.4, (k, dt) => { if (Math.random() < 12 * dt * (1 - k)) { at3(from, T1); this.pf(T1.x, T1.y, T1.z, 0, R(1, 2), 0, R(.8, 1.4), .15, .7, 0xb5b5b5, 0xe2e2e2, 1, -.5, .8, .55); } }));
  };
  // construction spray from a builder's nozzle to the thing being built. Very cheap (no particles are stored).
  // o: {dur (default .6; Infinity until stop()), w (width of the spray at the target), sound}. Returns {stop()}. Call again every ~.5 s or keep one handle.
  M.nano = function (from, to, color = 0x7fe6ff, o = {}) {
    const a = new V(), b = new V(), c = rgb(color), w = o.w ?? 2.2, seed = Math.random() * 100, dur = o.dur ?? .6; if (o.sound !== false) this.snd.nano(Math.min(dur, 1.2), {p: at3(from)}); let sp = 0;
    return this.emit(dur, (k, dt, e) => {
      at3(from, a); at3(to, b); const L = a.distanceTo(b), n = Math.round(6 + 9 * this.quality), up = Math.min(3, L * .1);
      this.glow(a.x, a.y, a.z, .9 + .2 * Math.sin(e.t * 30), color, .75); this.lines.put(a.x, a.y, a.z, b.x, b.y, b.z, .12, w * .75, c[0], c[1], c[2], .34, 1, 0, 2, 1);
      for (let i = 0; i < n; i++) { const ph = e.t * 1.9 + i / n + seed, u = ph % 1, id = Math.floor(ph) * 7.3 + i * 3.1 + seed, ox = Math.sin(id * 12.9) * w, oy = Math.sin(id * 4.7) * w * .6, oz = Math.cos(id * 9.1) * w, u0 = Math.max(0, u - .09), X = v => a.x + (b.x + ox - a.x) * v, Yy = v => a.y + (b.y + oy - a.y) * v + 4 * up * v * (1 - v), Zz = v => a.z + (b.z + oz - a.z) * v; this.lines.put(X(u0), Yy(u0), Zz(u0), X(u), Yy(u), Zz(u), .05, .17, c[0], c[1], c[2], Math.min(1, (1 - u) * 5), 1.2, .6, .5, .1); if (i % 3 === 0 && u > .75) this.glow(X(1), Yy(1), Zz(1), .7 * (1 - u) * 4, color, .8); }
      if ((sp += dt) > .16) { sp = 0; T1.set(b.x + R(-.6, .6) * w, b.y + R(-.4, .6) * w, b.z + R(-.6, .6) * w); this.sparks(T1, 2, Y, {speed: 8, col: [0xffffff, color], life: [.2, .45]}); }
    });
  };
  // construction: a shower of small glowing squares. They leave the nozzle close together, fan out in a cone, fly in a shallow arc at slightly
  // different speeds and settle all over the thing being built, where they flash, slide a little and go out. No line, no beam: only the squares.
  // Nothing is stored per square (Pixels above draws them): place and look follow from its number and the time.
  // from: position or function, or (i, n, out) => out when each jet has its own emitter. area(out) fills {x, y, z, r, yaw, h, y0}: the work. o: {n, dur}
  M.construct = function (from, area, color = 0x5dff9a, o = {}) {
    const J = o.n ?? 6, c = rgb(color), multi = o.multi, a = new V(), sd = Math.random() * 60, A = {x: 0, y: 0, z: 0, r: 3, yaw: 0, h: 1, y0: null}, px = this.pixels ||= new Pixels(this.scene);
    const pale = c.map(v => v * .45 + .55), deep = c.map(v => v * .62), h = (i, k) => { const q = Math.sin(i * 12.9898 + k * 78.233 + sd) * 43758.5453; return q - Math.floor(q); };
    return this.emit(o.dur ?? Infinity, (k, dt, e) => {
      area(A); const t = e.t, cs = Math.cos(A.yaw), sn = Math.sin(A.yaw), jets = multi ? J : 1, low = A.y0 == null ? A.y - Math.min(3, A.h * .4) : A.y0, near = this.camP ? Math.hypot(this.camP.x - A.x, this.camP.y - A.y, this.camP.z - A.z) : 100;
      const all = Math.round((multi ? 38 : 48 + J * 12) * (.55 + .45 * this.quality) * (near > 700 ? .5 : 1) * (this.sprays > 14 ? Math.pow(14 / this.sprays, .62) : 1)), fat = Math.min(1.7, Math.max(1, near / 190));
      for (let i = 0; i < jets; i++) {
        if (multi) from(i, J, a); else at3(from, a); this.glow(a.x, a.y, a.z, (multi ? .8 : 1.15) + .18 * Math.sin(t * 11 + i * 2), color, .6);
        const L = Math.hypot(A.x - a.x, A.y - a.y, A.z - a.z) || 1, T = Math.min(1.5, Math.max(.45, L / 34)), cnt = Math.round(all * Math.min(1.8, Math.max(1, L / 30))), arc = Math.min(3.2, .5 + L * .055);
        for (let n = 0; n < cnt; n++) {
          const sp = .8 + .45 * h(n + i * 97, 8), ph = t / T * sp * .8 + n / cnt * 7.3 + i * .137, id = Math.floor(ph) * 31 + n * 7 + i * 101, v = ph - Math.floor(ph);
          // its own spot on the work: anywhere on the footprint, between the ground and the rising edge, mostly near the edge
          const u1 = h(id, 1) * 2 - 1, u2 = h(id, 2) * 2 - 1, lx = u1 * A.r * .95, lz = u2 * A.r * .95, up = Math.sqrt(h(id, 3)), tx = A.x + lx * cs + lz * sn, tz = A.z - lx * sn + lz * cs, ty = low + (A.y - low) * up + .15;
          const g = h(id, 5), col = g < .3 ? pale : g < .78 ? c : deep, s0 = (.62 + .6 * h(id, 6)) * fat, tw = .72 + .28 * Math.sin(t * 23 + id);
          if (v < .8) {
            const w = v / .8, q = w * (1.25 - .25 * w), wob = Math.sin(w * Math.PI) * (.25 + L * .012), j1 = (h(id, 7) - .5) * wob * 2, j2 = (h(id, 9) - .5) * wob * 2, j3 = (h(id, 10) - .5) * wob * 2;
            px.put(a.x + (tx - a.x) * q + j1, a.y + (ty - a.y) * q + 4 * arc * (.55 + .7 * h(id, 11)) * w * (1 - w) + j2, a.z + (tz - a.z) * q + j3, s0 * (.62 + .5 * w), col, Math.min(1, w * 12) * tw);
          } else { // landed: a short flash, then it slides down the wall and fades
            const w = (v - .8) / .2, fl = w < .25 ? 1.7 : 1.15 * (1 - w * .5); px.put(tx + lx * .05 * w, ty - w * .5, tz + lz * .05 * w, s0 * fl, w < .25 ? pale : c, (1 - w) * (w < .25 ? 1 : .85));
          }
        }
      }
    });
  };
  // foam and bubbles above something moving under water (amphibious tanks, submarines). o: {dur (default Infinity), w}. Returns {stop()}.
  M.underwaterTrail = function (obj, o = {}) {
    const w = o.w ?? 1.6, p = new V(), l = new V(1e9, 0, 0); let tr = null, ac = 0; const cut = () => { if (tr) { tr.done = true; tr = null; } };
    const em = this.emit(o.dur ?? Infinity, (k, dt, e) => {
      if (obj && obj.isObject3D && !obj.parent) { e.stop(); return; } at3(obj, p); const wet = this.isWater(p.x, p.z) && p.y < this.wl + .5, mv = dt > 0 ? Math.hypot(p.x - l.x, p.z - l.z) / dt : 0; if (dt > 0) l.copy(p);
      if (!wet || mv < .4 || mv > 300) cut(); else { if (tr && tr.dead) tr = null; if (!tr) tr = this.trails.add({w0: w * .5, w1: w * 1.6, life: 3, c0: this.foam, c1: this.foam2, alpha: .7, step: 1.6, rise: 0, wind: 0, flat: true}); this.trails.push(tr, p.x, this.wl + .36, p.z, this.time); }
      if (wet && (ac += dt * this.quality) > (mv > .4 ? .09 : .3)) { ac = 0; this.pf(p.x + R(-.5, .5) * w, this.wl + .12, p.z + R(-.5, .5) * w, 0, R(.2, .9), 0, R(.5, 1), .12, R(.25, .5), this.foam, this.foam2, 1, 1, 0, .5); }
    }), st = em.stop; em.stop = () => { st.call(em); cut(); }; return em;
  };
  // a shield going up (or coming back): the dome grows with a bright rim. dome: mesh from shieldDome
  M.shieldRaise = function (dome, dur = .8) { const c = at3(dome), r = dome.userData.r ?? dome.scale.x; dome.userData.r = r; this.snd.shieldUp({p: c}); this.fade('ring', c, null, r * .3, r * 1.15, .8, dur, dome.material.uniforms.uCol.value, 1); return this.emit(dur, k => { const e = 1 - (1 - k) ** 3; dome.userData.set(.2 + .8 * k); dome.scale.setScalar(r * (.3 + .7 * e)); }); };
  // a shield collapsing under fire
  M.shieldBreak = function (dome) { const c = at3(dome), r = dome.scale.x, col = dome.material.uniforms.uCol.value; this.snd.shieldDown({p: c}); this.fade('bub', c, null, r, r * 1.25, .95, .5, col); this.sparks(new V(c.x, c.y + r * .5, c.z), 40, null, {speed: 24, col: [0xffffff, 0x9fe6ff], up: -.5, life: [.4, .9]}); return this.emit(.45, k => dome.userData.set(k >= 1 ? 0 : (1 - k) * (Math.random() < .5 ? .5 : 1.4))); };
  for (const k in M) FX.prototype[k] = M[k];
}
