// Rendering core for the effects: a handful of batched, camera-facing layers, each drawn with one call.
//   Sprites  smoke, fire, dust, water, flashes (irregular puffs from a generated atlas, lit, eroding away)
//   Lines    tracers, sparks, beams (never thinner than about a pixel, so they read from the game camera)
//   Trails   continuous smoke ribbons behind shells, rockets and missiles
//   Rings    shock and foam rings draped over the ground
//   Decals   scorch marks draped over the ground
//   Shapes   instanced projectile bodies with outlines
// Owned by the combat agent. Everything lives in fixed typed arrays: no per-frame allocation.
import * as THREE from 'three';
import {toon, outlineGeo, outlineMat} from './lib.js';
import {bodies} from './fx_bodies.js';

const V = THREE.Vector3;
const CUSTOM = {transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor};

// ---------- colours: hex -> linear rgb, cached ----------
const colMap = new Map(), tmpC = new THREE.Color();
export function rgb(c) {
  if (c && c.isColor) return [c.r, c.g, c.b];
  let a = colMap.get(c); if (!a) { tmpC.set(c); a = [tmpC.r, tmpC.g, tmpC.b]; if (colMap.size < 500) colMap.set(c, a); }
  return a;
}

// ---------- generated textures ----------
let TEX = null;
function tileNoise(n) { // tileable fbm, n x n floats 0..1
  const out = new Float32Array(n * n); let s = 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let amp = .5, tot = 0;
  for (let f = 4; f <= 32; f *= 2) {
    const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = rnd();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * f, v = y / n * f, i = Math.floor(u), j = Math.floor(v); let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      const p = (p, q) => g[(q % f) * f + p % f];
      out[y * n + x] += amp * ((p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b);
    }
    tot += amp; amp *= .55;
  }
  let lo = 9, hi = -9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo); return out;
}
export function textures() {
  if (TEX) return TEX;
  const NN = 128, no = tileNoise(NN), nd = new Uint8Array(NN * NN * 4);
  for (let i = 0; i < NN * NN; i++) nd[i * 4] = nd[i * 4 + 1] = nd[i * 4 + 2] = no[i] * 255, nd[i * 4 + 3] = 255;
  const noise = new THREE.DataTexture(nd, NN, NN); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.magFilter = THREE.LinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true;
  // puff atlas, 4 x 2 cells: rg = normal, b = density (for eroding), each a different cauliflower-like cloud
  const C = 128, W = C * 4, H = C * 2, d = new Uint8Array(W * H * 4); let s = 4211; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hgt = new Float32Array(C * C);
  for (let k = 0; k < 8; k++) {
    const L = []; L.push([0, 0, .5]);
    const n = 9 + (k % 3) * 2, sq = .82 + rnd() * .3;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd() * .5, r = .3 + rnd() * .3; L.push([Math.cos(a) * r, Math.sin(a) * r * sq, .2 + rnd() * .17]); }
    for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, r = rnd() * .34; L.push([Math.cos(a) * r, Math.sin(a) * r, .17 + rnd() * .13, .22]); }
    const ox = Math.floor(rnd() * NN), oy = Math.floor(rnd() * NN);
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const nn = no[((y + oy) % NN) * NN + (x + ox) % NN], n2 = no[((y * 2 + ox) % NN) * NN + (x * 2 + oy) % NN];
      const u = (x + .5) / C * 2 - 1 + (nn - .5) * .2, v = (y + .5) / C * 2 - 1 + (n2 - .5) * .2; let h = 0;
      for (const [cx, cy, r, z = 0] of L) { const q = r * r - (u - cx) ** 2 - (v - cy) ** 2; if (q > 0) { const z1 = Math.sqrt(q) + z * Math.min(1, q / (r * r) * 3); if (z1 > h) h = z1; } }
      const e = Math.max(Math.abs((x + .5) / C * 2 - 1), Math.abs((y + .5) / C * 2 - 1)); hgt[y * C + x] = e > .95 ? 0 : h;
    }
    const cx0 = (k % 4) * C, cy0 = Math.floor(k / 4) * C, at = (x, y) => hgt[Math.max(0, Math.min(C - 1, y)) * C + Math.max(0, Math.min(C - 1, x))];
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const h = at(x, y), gx = (at(x - 2, y) - at(x + 2, y)) * C / 8, gy = (at(x, y - 2) - at(x, y + 2)) * C / 8, l = Math.hypot(gx, gy, 1);
      const nn = no[((y * 2 + oy) % NN) * NN + (x * 2 + ox) % NN], o = ((cy0 + y) * W + cx0 + x) * 4;
      d[o] = 128 + 127 * gx / l; d[o + 1] = 128 + 127 * gy / l;
      d[o + 2] = h <= 0 ? 0 : Math.min(255, 255 * Math.min(1, h * 1.65) * (.42 + .58 * nn) + 10); d[o + 3] = 255;
    }
  }
  const atlas = new THREE.DataTexture(d, W, H); atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.generateMipmaps = true; atlas.needsUpdate = true;
  return (TEX = {noise, atlas});
}

// ---------- shared shader pieces ----------
const HEAD = `uniform vec3 uSunV, uSunC, uAmb; uniform float uTime;
#include <fog_pars_fragment>
vec3 fireRamp(float f){ vec3 c = mix(vec3(.10, .012, .006), vec3(.55, .045, .008), smoothstep(.1, .32, f)); c = mix(c, vec3(1., .20, .012), smoothstep(.3, .5, f));
  c = mix(c, vec3(1., .55, .06), smoothstep(.5, .72, f)); return mix(c, vec3(1., .93, .62), smoothstep(.72, 1., f)); }
vec3 litBy(vec3 c, vec3 n){ float d = dot(n, uSunV) * .5 + .5; float t = .34 + .34 * smoothstep(.26, .56, d) + .32 * smoothstep(.54, .88, d); return c * (uAmb + uSunC * t) * .3183; }
void put(vec3 c, float a, float cover){ vec4 e = linearToOutputTexel(vec4(c, 1.)); vec3 q = min(e.rgb, vec3(1.));
#ifdef USE_FOG
  float ff = smoothstep(fogNear, fogFar, vFogDepth); q = mix(q, fogColor * cover, ff);
#endif
  gl_FragColor = vec4(q * a, a * cover); }`;
function material(shared, vs, fs, extra = {}) {
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]); Object.assign(u, shared);
  return new THREE.ShaderMaterial({...CUSTOM, uniforms: u, vertexShader: vs, fragmentShader: fs, ...extra});
}
function quadGeo() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; return g;
}
function ibuf(g, arr, stride, parts) { // one interleaved instance buffer, returns it
  const b = new THREE.InstancedInterleavedBuffer(arr, stride, 1); b.setUsage(THREE.DynamicDrawUsage); let o = 0;
  for (const [name, n, off] of parts) { g.setAttribute(name, new THREE.InterleavedBufferAttribute(b, n, off ?? o)); o += n; } return b;
}
function flush(b, floats) { b.clearUpdateRanges(); if (floats > 0) { b.addUpdateRange(0, floats); b.needsUpdate = true; } }
function layer(geo, mat, order) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.matrixAutoUpdate = false; return m; }

// ---------- sprites ----------
export class Sprites {
  constructor(shared, max = 2800) {
    this.max = max; this.n = 0; this.a = new Float32Array(max * 12); this.o = new Float32Array(max * 12); this.key = new Uint32Array(max);
    const g = quadGeo(); this.buf = ibuf(g, this.o, 12, [['iP', 4], ['iC', 4], ['iM', 4]]);
    const mat = material({...shared, atlas: {value: textures().atlas}}, `attribute vec4 iP, iC, iM; uniform float uPx; varying vec2 vU; varying vec4 vC; varying vec4 vM; varying vec2 vR;
#include <fog_pars_vertex>
void main(){ vU = position.xy; vC = iC; vM = iM; vec4 mvPosition = viewMatrix * vec4(iP.xyz, 1.); float dist = max(.01, -mvPosition.z);
  float s = max(iP.w, uPx * dist * (iM.y > 7.5 ? 1.6 : .6)); vR = vec2(cos(iM.x), sin(iM.x)); vec2 c = position.xy * s;
  mvPosition.xy += vec2(c.x * vR.x - c.y * vR.y, c.x * vR.y + c.y * vR.x);
  gl_Position = projectionMatrix * mvPosition; float push = min(s * .85, dist * .5); vec4 q = projectionMatrix * vec4(mvPosition.xyz * (1. - push / dist), 1.); gl_Position.z = q.z / q.w * gl_Position.w;
  if (iM.y < 7.5) vC.a *= smoothstep(iP.w * .5, iP.w * 1.7 + 1., dist);
#include <fog_vertex>
}`, HEAD + `uniform sampler2D atlas; varying vec2 vU; varying vec4 vC; varying vec4 vM; varying vec2 vR;
void main(){ float f = vM.y;
  if (f > 7.5) { float d = length(vU); if (d >= 1.) discard; float e = 1. - d;
    if (f > 9.5) { float a = smoothstep(0., .28, e); put(mix(vC.rgb, vec3(1.), smoothstep(.35, .8, e) * vM.w), a * vC.a, 1.); return; }
    float g = e * e; if (f > 8.5) { vec2 q = abs(vU); g = max(g, (.02 / (q.y + .02) * (1. - q.x) + .02 / (q.x + .02) * (1. - q.y)) * e * .9); g = min(1., g + smoothstep(.55, .85, e)); }
    put(mix(vC.rgb, vec3(1.), smoothstep(.45, .95, g) * .9), g * vC.a, vM.z); return; }
  vec2 cell = vec2(mod(f, 4.), floor(f / 4.)); vec4 t = texture2D(atlas, (cell + vU * .485 + .5) / vec2(4., 2.));
  float er = vM.z, dn = t.b, a = smoothstep(er, er + .2 + er * .6, dn) * vC.a; if (a < .01) discard;
  vec2 nn = (t.rg * 2. - 1.) * .8; vec3 n = vec3(nn.x * vR.x - nn.y * vR.y, nn.x * vR.y + nn.y * vR.x, 0.); n.z = sqrt(max(.05, 1. - dot(n.xy, n.xy)));
  vec3 c = litBy(vC.rgb, normalize(n)) * mix(.76 + er * .3, 1., smoothstep(er + .02, er + .2, dn));
  if (vM.w > .01) { float h = vM.w * (.3 + .85 * dn) * (.55 + .5 * n.z); c = mix(c, fireRamp(h), smoothstep(.1, .3, h)); }
  put(c, a, 1.); }`);
    this.mesh = layer(g, mat, 5);
  }
  put(x, y, z, s, r, g, b, al, rot, frame, erode, heat) {
    if (this.off || this.n >= this.max) return; const a = this.a, i = this.n++ * 12;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = s; a[i + 4] = r; a[i + 5] = g; a[i + 6] = b; a[i + 7] = al; a[i + 8] = rot; a[i + 9] = frame; a[i + 10] = erode; a[i + 11] = heat;
  }
  end(cam) { // back-to-front sort, then upload
    if (this.off) return;
    const n = this.n, a = this.a, o = this.o, key = this.key;
    if (cam && n) {
      const e = cam.matrixWorld.elements, dx = -e[8], dy = -e[9], dz = -e[10], c = e[12] * dx + e[13] * dy + e[14] * dz;
      for (let i = 0; i < n; i++) { const j = i * 12; let d = a[j] * dx + a[j + 1] * dy + a[j + 2] * dz - c - (a[j + 9] > 7.5 ? a[j + 3] : 0); d = d < 0 ? 0 : d > 5200 ? 5200 : d; key[i] = ((1048575 - (d * 200 | 0)) << 12 | i) >>> 0; }
      key.subarray(0, n).sort();
      for (let i = 0; i < n; i++) { const s = (key[i] & 4095) * 12, t = i * 12; for (let k = 0; k < 12; k++) o[t + k] = a[s + k]; }
    } else o.set(a.subarray(0, n * 12));
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; flush(this.buf, n * 12); this.n = 0;
  }
}

// ---------- lines ----------
export class Lines {
  constructor(shared, max = 1500) {
    this.max = max; this.n = 0; this.a = new Float32Array(max * 16); const g = quadGeo(); this.buf = ibuf(g, this.a, 16, [['iA', 4], ['iB', 4], ['iC', 4], ['iK', 4]]);
    this.mesh = layer(g, material(shared, `attribute vec4 iA, iB, iC, iK; uniform float uPx, uAsp; varying vec2 vU; varying vec4 vC; varying vec4 vK;
#include <fog_pars_vertex>
void main(){ vec4 a = viewMatrix * vec4(iA.xyz, 1.), b = viewMatrix * vec4(iB.xyz, 1.); float nz = -.6;
  if (a.z > nz && b.z > nz) { gl_Position = vec4(2., 2., 2., 1.); vU = vec2(0.); vC = vec4(0.); vK = iK;
#ifdef USE_FOG
    vFogDepth = 0.;
#endif
    return; }
  if (a.z > nz) a = mix(b, a, (nz - b.z) / (a.z - b.z)); if (b.z > nz) b = mix(a, b, (nz - a.z) / (b.z - a.z));
  float e = step(0., position.x); vec4 mvPosition = mix(a, b, e); vec2 pa = a.xy / -a.z, pb = b.xy / -b.z, d = pb - pa; float l = length(d); d = l > 1e-5 ? d / l : vec2(0., 1.);
  float dist = -mvPosition.z, w = mix(iA.w, iB.w, e), m = iK.x * uPx * dist, ww = max(w, m); vC = iC; vC.a *= mix(iK.w, 1., e) * mix(.75, 1., min(1., w / max(1e-5, m))); vU = vec2(position.x, position.y); vK = iK;
  mvPosition.xy += (vec2(-d.y, d.x) * position.y + d * position.x * .9) * ww; gl_Position = projectionMatrix * mvPosition; gl_Position.z -= .0004 * gl_Position.w;
#include <fog_vertex>
}`, HEAD + `varying vec2 vU; varying vec4 vC; varying vec4 vK;
void main(){ float e = 1. - abs(vU.y);
  if (vK.y < 0.) { float x = vU.x, q = length(vec2(max(0., abs(x) - .35) / .65, vU.y)); float g = 1. - smoothstep(.35, 1., q); if (g < .01) discard; put(vC.rgb, g * vC.a, 1.); return; } // a drop with round ends
  if (vK.z > 1.) { float g = e * e; put(vC.rgb, g * vC.a, .25); return; }
  put(mix(vC.rgb, vec3(1.), vK.y * smoothstep(.3, .75, e)), smoothstep(0., vK.z, e) * vC.a, 1.); }`), 6);
  }
  // from a (tail) to b (head). wa/wb half widths, minPx: smallest half width in pixels, hot: white core 0..1, soft <=1 edge softness (>1 = glow), tail: alpha at a
  put(ax, ay, az, bx, by, bz, wa, wb, r, g, b, al, minPx = .8, hot = 0, soft = .5, tail = 1) {
    if (this.off || this.n >= this.max) return; const o = this.a, i = this.n++ * 16;
    o[i] = ax; o[i + 1] = ay; o[i + 2] = az; o[i + 3] = wa; o[i + 4] = bx; o[i + 5] = by; o[i + 6] = bz; o[i + 7] = wb; o[i + 8] = r; o[i + 9] = g; o[i + 10] = b; o[i + 11] = al; o[i + 12] = minPx; o[i + 13] = hot; o[i + 14] = soft; o[i + 15] = tail;
  }
  end() { if (this.off) return; this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; flush(this.buf, this.n * 16); this.n = 0; }
}

// ---------- trails ----------
const TP = 48; // points per trail
export class Trails {
  constructor(shared, max = 5200) {
    this.max = max; this.a = new Float32Array((max + 1) * 16); this.list = []; this.pool = []; this.n = 0;
    const g = quadGeo(), b = this.buf = new THREE.InstancedInterleavedBuffer(this.a, 16, 1); b.setUsage(THREE.DynamicDrawUsage);
    const at = (n, sz, o) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, sz, o));
    at('aP', 4, 0); at('aT', 4, 4); at('aC', 4, 8); at('aE', 4, 12);
    // the second point of a segment is simply the next record in the same buffer
    this.b2 = new THREE.InstancedInterleavedBuffer(this.a.subarray(16), 16, 1); this.b2.setUsage(THREE.DynamicDrawUsage);
    const bt = (n, sz, o) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.b2, sz, o)); bt('bP', 4, 0); bt('bT', 4, 4); bt('bC', 4, 8); bt('bE', 4, 12);
    this.mesh = layer(g, material({...shared, noise: {value: textures().noise}}, `attribute vec4 aP, aT, aC, aE, bP, bT, bC, bE; uniform float uPx; varying vec2 vU; varying vec4 vC; varying vec4 vE; varying vec2 vS; varying float vF;
#include <fog_pars_vertex>
void main(){ float e = step(0., position.x); vec4 P = mix(aP, bP, e), T = mix(aT, bT, e); vC = mix(aC, bC, e); vE = mix(aE, bE, e);
  vF = step(1.5, aE.z); vec4 mvPosition = viewMatrix * vec4(P.xyz, 1.); vec3 t = mat3(viewMatrix) * T.xyz; vec3 sd = vF > .5 ? mat3(viewMatrix) * vec3(-T.z, 0., T.x) : cross(t, normalize(-mvPosition.xyz)); float l = length(sd); sd = l > 1e-4 ? sd / l : vec3(1., 0., 0.);
  float w = max(P.w, uPx * -mvPosition.z * .9); mvPosition.xyz += sd * position.y * w; vU = vec2(T.w, position.y); vS = normalize(sd.xy + 1e-5);
  vC.a *= min(1., aE.z) * smoothstep(1., 6., -mvPosition.z); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`, HEAD + `uniform sampler2D noise; varying vec2 vU; varying vec4 vC; varying vec4 vE; varying vec2 vS; varying float vF;
void main(){ float v = vU.y, nz = texture2D(noise, vec2(vU.x, v * .16 + vE.w)).r, n2 = texture2D(noise, vec2(vU.x * 2.7 + .3, v * .3 - vE.w)).r; float bod = 1. - v * v;
  if (vF > .5) { float q = abs(v), ag = vE.x, rim = smoothstep(.45, .8, q + (nz - .5) * .25) * (1. - smoothstep(.86, 1., q)), core = (1. - smoothstep(.12, .5, q)) * (1. - ag); float fo = max(rim * .7, core * .8) * (.15 + 1.15 * nz) + .25 * bod * n2, k = smoothstep(ag * .55, ag * .55 + .3, fo) * vC.a * (1. - ag * .75); if (k < .01) discard; put(litBy(vC.rgb, vec3(0., .6, .8)), k, 1.); return; }
  float dn = bod * (.35 + .8 * nz) + (n2 - .5) * .3 * bod, er = vE.x, a = smoothstep(er, er + .14, dn) * vC.a; if (a < .01) discard;
  float x = v * .85 + (nz - .5) * .7; vec3 n = normalize(vec3(vS * x, sqrt(max(.1, 1. - x * x)))); vec3 c = litBy(vC.rgb, n) * mix(.72, 1., smoothstep(er, er + .3, dn));
  if (vE.y > .01) { float h = vE.y * (.45 + .7 * dn); c = mix(c, fireRamp(h), smoothstep(.1, .35, h)); } put(c, a, 1.); }`, {side: THREE.DoubleSide}), 4);
  }
  // o: {w0, w1, life, c0, c1, alpha, step, heat (seconds of glow near the head), rise, wind}
  add(o = {}) {
    if (this.list.length >= 150) return null; const t = this.pool.pop() || {p: new Float32Array(TP * 5)};
    t.i = 0; t.n = 0; t.t0 = undefined; t.w0 = o.w0 ?? .3; t.w1 = o.w1 ?? 1; t.life = o.life ?? 1.8; t.c0 = rgb(o.c0 ?? 0xd8d8d8); t.c1 = rgb(o.c1 ?? 0xf4f4f4); t.alpha = o.alpha ?? .85; t.step = o.step ?? 2; t.heat = o.heat ?? 0; t.rise = o.rise ?? .4; t.wind = o.wind ?? .5; t.flat = o.flat ? 2 : 1;
    t.dist = 0; t.seed = Math.random(); t.done = false; t.lx = t.ly = t.lz = 0; t.hx = null; t.hy = t.hz = 0; this.list.push(t); return t;
  }
  push(t, x, y, z, time) { // call every frame with the emitter position
    if (!t) return; if (t.n === 0) { this._pt(t, x, y, z, time); this._pt(t, x, y, z, time); t.hx = x; t.hy = y; t.hz = z; return; }
    const d = Math.hypot(x - t.lx, y - t.ly, z - t.lz); let base = t.dist;
    if (d >= t.step) { const k = Math.min(8, Math.floor(d / t.step)), x0 = t.lx, y0 = t.ly, z0 = t.lz; for (let i = 1; i <= k; i++) { t.dist = base + d * i / k; this._head(t, x0 + (x - x0) * i / k, y0 + (y - y0) * i / k, z0 + (z - z0) * i / k, time); t.lx = x; t.ly = y; t.lz = z; this._pt(t, x, y, z, time); } }
    else this._head(t, x, y, z, time, base + d);
  }
  _pt(t, x, y, z, time) { const o = t.i * 5, p = t.p; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = time; p[o + 4] = t.dist; t.cur = t.i; t.i = (t.i + 1) % TP; t.n = Math.min(TP, t.n + 1); if (t.n === 1) { t.lx = x; t.ly = y; t.lz = z; } }
  _head(t, x, y, z, time, dist = t.dist) { const o = t.cur * 5, p = t.p; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = time; p[o + 4] = dist; }
  end(time, wind) {
    if (this.off) return;
    const a = this.a; let n = 0;
    for (let q = this.list.length - 1; q >= 0; q--) {
      const t = this.list[q], p = t.p, first = (t.i - t.n + TP) % TP; let alive = 0, start = n;
      for (let k = 0; k < t.n; k++) {
        const o = ((first + k) % TP) * 5, age = time - p[o + 3]; if (age > t.life && k < t.n - 1) { const o2 = ((first + k + 1) % TP) * 5; if (time - p[o2 + 3] > t.life) continue; }
        if (n >= this.max) break; const u = Math.min(1, age / t.life), i = n * 16; if (u < 1) alive++;
        const wob = age * .35, d = p[o + 4], s1 = Math.sin(d * .31 + t.seed * 40), s2 = Math.cos(d * .23 + t.seed * 70);
        a[i] = p[o] + wind.x * age * t.wind * .5 + s1 * wob; a[i + 1] = p[o + 1] + (t.flat > 1 ? 0 : t.rise * age + s2 * wob * .6); a[i + 2] = p[o + 2] + wind.z * age * t.wind * .5 + s2 * wob; a[i + 3] = t.w0 + (t.w1 - t.w0) * (1 - Math.exp(-age * 2.4));
        a[i + 7] = d / (t.w1 * 9 + 2) + t.seed; for (let c = 0; c < 3; c++) a[i + 8 + c] = t.c0[c] + (t.c1[c] - t.c0[c]) * u; a[i + 11] = t.alpha * (u > .75 ? (1 - u) * 4 : 1);
        a[i + 12] = .04 + u * .8; a[i + 13] = t.heat > 0 ? Math.max(0, 1.15 * (1 - age / t.heat)) : 0; a[i + 14] = t.flat; a[i + 15] = t.seed; n++;
      }
      const c = n - start; { const ln = p[t.cur * 5 + 4], w = t.w0 + t.w1; for (let k = start, q0 = t.n - c; k < n; k++, q0++) { const d = p[((first + q0) % TP) * 5 + 4]; let e = Math.min(1, d / w); if (t.done) e = Math.min(e, (ln - d) / w); a[k * 16 + 11] *= e; } }
      if (c < 2) n = start; // one point is no ribbon
      else { for (let k = start; k < n; k++) { const A = Math.max(start, k - 1) * 16, B = Math.min(n - 1, k + 1) * 16, i = k * 16; let x = a[B] - a[A], y = a[B + 1] - a[A + 1], z = a[B + 2] - a[A + 2]; const l = Math.hypot(x, y, z) || 1; a[i + 4] = x / l; a[i + 5] = y / l; a[i + 6] = z / l; } a[(n - 1) * 16 + 14] = 0; }
      if (t.done && !alive || !t.done && time - (t.n ? p[t.cur * 5 + 3] : (t.t0 ??= time)) > 3) { this.list[q] = this.list[this.list.length - 1]; this.list.pop(); t.dead = true; if (t.done) this.pool.push(t); }
    }
    this.n = n; const m = Math.max(0, n - 1); this.mesh.geometry.instanceCount = m; this.mesh.visible = m > 0; flush(this.buf, n * 16); flush(this.b2, m * 16);
  }
  clear() { this.list.length = 0; }
}

// ---------- rings draped over the ground ----------
const RS = 72, RL = 4;
export class Rings {
  constructor(shared, fx, max = 28) {
    this.max = max; this.fx = fx; this.list = []; const nv = max * (RS + 1) * RL; this.p = new Float32Array(nv * 3); this.c = new Float32Array(nv * 4); this.u = new Float32Array(nv * 3);
    const g = new THREE.BufferGeometry(), at = (n, a, s) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    this.ap = at('position', this.p, 3); this.ac = at('aC', this.c, 4); this.au = at('aU', this.u, 3); const ix = [];
    for (let r = 0; r < max; r++) for (let s = 0; s < RS; s++) for (let l = 0; l < RL - 1; l++) { const a = (r * (RS + 1) + s) * RL + l, b = a + RL; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setIndex(ix); g.setDrawRange(0, 0);
    this.mesh = layer(g, material({...shared, noise: {value: textures().noise}}, `attribute vec4 aC; attribute vec3 aU; varying vec4 vC; varying vec3 vU; varying vec2 vP;
#include <fog_pars_vertex>
void main(){ vC = aC; vU = aU; vP = position.xz; vec4 mvPosition = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition; gl_Position.z -= .0012 * gl_Position.w;
#include <fog_vertex>
}`, HEAD + `uniform sampler2D noise; varying vec4 vC; varying vec3 vU; varying vec2 vP;
void main(){ float n = texture2D(noise, vec2(vU.y, vU.x * .2)).r, u = vU.x;
  if (vU.z > 2.5) { float k = vU.z - 3., n1 = texture2D(noise, vP * .045 + uTime * .006).r, n2 = texture2D(noise, vP * .13 - uTime * .01).r, f = n1 * .6 + n2 * .4; float e = (1. - smoothstep(.35, 1., u + (n1 - .5) * .5)); float th = .22 + k * .62; float q = smoothstep(th, th + .1, f * (.55 + .75 * e)) * e; if (q * vC.a < .01) discard; put(vC.rgb, q * vC.a, 1.); return; }
  if (vU.z > .5) { float k = vU.z - 1., s = u * 3., g = abs(fract(s) - .5) * 2.; float l = smoothstep(.62 - .2 * (1. - k), .95, g) * smoothstep(0., .5, u) * (1. - smoothstep(.93, 1., u)) * (.35 + .65 * u); l *= smoothstep(.25, .5, n + .25 * (1. - k)); if (l * vC.a < .01) discard; put(vC.rgb, l * vC.a, 1.); return; }
  float a = smoothstep(0., .75, u) * (1. - smoothstep(.86, 1., u)) * (.6 + .6 * n); a = max(a, smoothstep(.62, .8, u) * (1. - smoothstep(.9, .98, u))); put(vC.rgb, a * vC.a, 1.); }`, {side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6}), 3);
  }
  add(x, z, s0, s1, a0, max, col, pow = 1.6, band = .28, lift = .3, mode = 0) { if (this.list.length >= this.max) this.list.shift(); this.list.push({x, z, s0, s1, a0, max, mode, life: 0, c: rgb(col), pow, band, lift, seed: Math.random()}); }
  end(dt) {
    const L = this.list, p = this.p, c = this.c, u = this.u; let v = 0, w = 0;
    for (let q = 0; q < L.length; q++) { const r = L[q]; r.life += dt; if (r.life < r.max) L[w++] = r; } L.length = w; if (this.off) return;
    for (const r of L) {
      const k = r.life / r.max, e = 1 - (1 - k) ** (r.s1 > r.s0 ? 2.4 : 1), R = r.s0 + (r.s1 - r.s0) * e, al = r.a0 * (1 - k) ** r.pow, segW = 6.2832 / RS;
      const N = r.mode ? (R < 8 ? 9 : 24) : R < 5 ? 9 : R < 22 ? 24 : RS, G = this.g || (this.g = new Float32Array((RS + 1) * 2)); // ground heights, sampled only as densely as the size needs
      for (let s = 0; s < N; s++) { const an = s / N * 6.2832, cs = Math.cos(an), sn = Math.sin(an); G[s * 2] = this.fx.surf(r.x + cs * R * (1 - r.band), r.z + sn * R * (1 - r.band)); G[s * 2 + 1] = this.fx.surf(r.x + cs * R, r.z + sn * R); } G[N * 2] = G[0]; G[N * 2 + 1] = G[1];
      for (let s = 0; s <= RS; s++) { const an = (s % RS) * segW, cs = Math.cos(an), sn = Math.sin(an), q = s / RS * N, q0 = Math.min(N - 1, Math.floor(q)), qf = q - q0, h0 = G[q0 * 2] + (G[q0 * 2 + 2] - G[q0 * 2]) * qf, h1 = G[q0 * 2 + 1] + (G[q0 * 2 + 3] - G[q0 * 2 + 1]) * qf;
        for (let l = 0; l < RL; l++) { const f = l / (RL - 1), rr = R * (1 - r.band * (1 - f)), x = r.x + cs * rr, z = r.z + sn * rr, i = v * 3, j = v * 4; const wet = !r.mode || (f < .5 ? h0 : h1) < this.fx.wl + .4; // ripples and foam stay on the water and stop at the shore
          p[i] = x; p[i + 1] = r.mode ? this.fx.wl + r.lift : (r.band * R > 14 ? this.fx.surf(x, z) : h0 + (h1 - h0) * f) + r.lift; p[i + 2] = z; c[j] = r.c[0]; c[j + 1] = r.c[1]; c[j + 2] = r.c[2]; c[j + 3] = wet ? al : 0; u[v * 3] = f; u[v * 3 + 1] = s / RS * 5 + r.seed; u[v * 3 + 2] = r.mode ? r.mode + k * .999 : 0; v++; } }
    }
    const g = this.mesh.geometry; g.setDrawRange(0, L.length * RS * (RL - 1) * 6); this.mesh.visible = L.length > 0;
    if (v) for (const [b, s] of [[this.ap, 3], [this.ac, 4], [this.au, 3]]) flush(b, v * s);
  }
}

// ---------- scorch decals draped over the ground ----------
export class Decals {
  constructor(shared, fx, slots, N) {
    this.slots = slots; this.N = N; this.fx = fx; this.i = 0; const nv = slots * N * N; this.nv = N * N; this.p = new Float32Array(nv * 3); this.d = new Float32Array(nv * 4); this.t = new Float32Array(nv * 4).fill(-1);
    const g = new THREE.BufferGeometry(), at = (n, a, s) => { const b = new THREE.BufferAttribute(a, s); g.setAttribute(n, b); return b; }; this.at = [at('position', this.p, 3), at('aD', this.d, 4), at('aT', this.t, 4)];
    const ix = []; for (let s = 0; s < slots; s++) for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const a = s * N * N + y * N + x; ix.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); }
    g.setIndex(ix);
    this.mesh = layer(g, material({...shared, noise: {value: textures().noise}}, `attribute vec4 aD, aT; varying vec4 vD; varying vec4 vT;
#include <fog_pars_vertex>
void main(){ vD = aD; vT = aT; vec4 mvPosition = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition; gl_Position.z -= .0005 * gl_Position.w;
#include <fog_vertex>
}`, HEAD + `uniform sampler2D noise; varying vec4 vD; varying vec4 vT;
void main(){ float age = uTime - vT.x; if (age < 0. || age > vT.y) discard; float r = length(vD.xy); if (r > 1.) discard; float an = atan(vD.y, vD.x);
  float n = texture2D(noise, vD.xy * .33 + vD.z).r, st = texture2D(noise, vec2(an * .4775 + vD.z, .3 + r * .06)).r; float edge = .5 + .42 * st + (n - .5) * .3;
  float a = (1. - smoothstep(edge - .3, edge, r)) * .82 * vD.w * (1. - smoothstep(vT.y * .7, vT.y, age)); if (a < .01) discard;
  vec3 c = mix(vec3(.012, .010, .009), vec3(.055, .038, .022), smoothstep(.1, .65, r + (n - .5) * .4)) * (uAmb + uSunC * .6) * .45;
  float hot = vT.z * (1. - smoothstep(0., 1., age / max(.01, vT.w))) * (1. - r * 1.5) * (.4 + n); if (hot > .02) c = mix(c, fireRamp(hot), smoothstep(.1, .4, hot)); put(c, a, 1.); }`, {polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}), 1);
    this.mesh.visible = false;
  }
  add(x, z, r, life, hot = 1, hotT = 2.5) {
    const N = this.N, fx = this.fx, s = this.i++ % this.slots, b = s * this.nv, sd = Math.random(), lift = .1 + Math.min(.35, r * .012), an = Math.random() * 6.28, cs = Math.cos(an), sn = Math.sin(an);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / (N - 1) * 2 - 1, v = j / (N - 1) * 2 - 1, k = b + j * N + i, X = x + (u * cs - v * sn) * r, Z = z + (u * sn + v * cs) * r, gy = fx.ground(X, Z);
      this.p[k * 3] = X; this.p[k * 3 + 1] = gy + lift; this.p[k * 3 + 2] = Z; this.d.set([u, v, sd, fx.isWater(X, Z) ? 0 : 1], k * 4); this.t.set([fx.time, life, hot, hotT], k * 4); }
    for (let q = 0; q < 3; q++) { const a = this.at[q], w = a.itemSize; a.addUpdateRange(b * w, this.nv * w); if (a.updateRanges.length > this.slots) { a.clearUpdateRanges(); } a.needsUpdate = true; }
    this.until = Math.max(this.until || 0, fx.time + life); this.mesh.visible = true;
  }
  end() { if (this.mesh.visible && this.fx.time > this.until) this.mesh.visible = false; }
  clear() { this.t.fill(-1); for (const a of this.at) { a.clearUpdateRanges(); a.needsUpdate = true; } this.until = 0; this.mesh.visible = false; }
}

// ---------- instanced projectile bodies (designs in fx_bodies.js: one per weapon class and faction) ----------
export class Shapes {
  constructor(scene, max = 140) {
    this.T = {}; this.max = max; const g = bodies(), M4 = this.M = new THREE.Matrix4(); this.S = new V(); void M4;
    for (const k in g) { const im = new THREE.InstancedMesh(g[k], toon(0xffffff, {vertexColors: true}), max), ol = new THREE.InstancedMesh(outlineGeo(g[k]), outlineMat, max); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ol.instanceMatrix = im.instanceMatrix; im.frustumCulled = ol.frustumCulled = false; im.count = ol.count = 0; im.visible = ol.visible = false; scene.add(im, ol); this.T[k] = {im, ol, n: 0}; }
  }
  put(type, p, q, s, side = 'a') { const t = this.T[type + '_' + side]; if (this.off || !t || t.n >= this.max) return; this.M.compose(p, q, this.S.set(s, s, s)); t.im.setMatrixAt(t.n++, this.M); }
  end() { if (this.off) return; for (const k in this.T) { const t = this.T[k]; if (t.n || t.im.count) { t.im.count = t.ol.count = t.n; t.im.visible = t.ol.visible = t.n > 0; t.im.instanceMatrix.needsUpdate = true; } t.n = 0; } }
}

// ---------- faint shells: shock domes and flat rings in the air ----------
export class Shells {
  constructor(shared, geo, max, rim) {
    this.max = max; this.n = 0; const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal']) g.setAttribute(k, geo.attributes[k]);
    this.m = new THREE.InstancedBufferAttribute(new Float32Array(max * 16), 16); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.m.setUsage(THREE.DynamicDrawUsage); this.c.setUsage(THREE.DynamicDrawUsage);
    const mb = new THREE.InstancedInterleavedBuffer(this.m.array, 16, 1); mb.setUsage(THREE.DynamicDrawUsage); this.mb = mb; for (let i = 0; i < 4; i++) g.setAttribute('m' + i, new THREE.InterleavedBufferAttribute(mb, 4, i * 4)); g.setAttribute('iC', this.c); g.instanceCount = 0;
    this.mesh = layer(g, material(shared, `attribute vec4 m0, m1, m2, m3, iC; varying vec4 vC; varying vec3 vN, vV;
#include <fog_pars_vertex>
void main(){ vC = iC; mat4 im = mat4(m0, m1, m2, m3); vec4 mvPosition = viewMatrix * im * vec4(position, 1.); vV = -mvPosition.xyz; vN = mat3(viewMatrix) * mat3(im) * normal; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`, HEAD + `varying vec4 vC; varying vec3 vN, vV; void main(){ float a = vC.a; ${rim ? 'float f = 1. - abs(dot(normalize(vN), normalize(vV))); a *= .05 + .95 * f * f * f;' : ''} put(vC.rgb, a, ${rim ? '.6' : '1.'}); }`, {side: rim ? THREE.FrontSide : THREE.DoubleSide}), 3);
  }
  put(M, r, g, b, a) { if (this.off || this.n >= this.max) return; const i = this.n++; this.m.array.set(M.elements, i * 16); const c = this.c.array; c[i * 4] = r; c[i * 4 + 1] = g; c[i * 4 + 2] = b; c[i * 4 + 3] = a; }
  end() { if (this.off) return; this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; flush(this.mb, this.n * 16); flush(this.c, this.n * 4); this.n = 0; }
}

// ---------- shield dome material ----------
export const DOME_HITS = 6;
export function domeMaterial(shared, col) {
  const hits = []; for (let i = 0; i < DOME_HITS; i++) hits.push(new THREE.Vector4(0, 1, 0, -99));
  return material({...shared, uCol: {value: new THREE.Color(col)}, uK: {value: 1}, uHit: {value: hits}, uR: {value: 1}}, `varying vec3 vO, vN, vV;
#include <fog_pars_vertex>
void main(){ vO = normalize(position); vec4 mvPosition = modelViewMatrix * vec4(position, 1.); vV = -mvPosition.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`, HEAD + `uniform vec3 uCol; uniform float uK, uR; uniform vec4 uHit[${DOME_HITS}]; varying vec3 vO, vN, vV;
float hex(vec2 p){ p *= vec2(1.1547, 1.); p.x += .5 * mod(floor(p.y), 2.); vec2 f = abs(fract(p) - .5); return smoothstep(.40, .49, max(f.x + f.y * .5, f.y)); }
void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))), rim = f * f * f; float rip = 0., near = 0.;
  for (int i = 0; i < ${DOME_HITS}; i++) { float t = uTime - uHit[i].w; if (t > 0. && t < 1.3) { float d = acos(clamp(dot(vO, uHit[i].xyz), -1., 1.)) * uR, fr = t * (10. + uR * .5); float fade = 1. - t / 1.3; rip += (1. - smoothstep(0., .5 + uR * .05, abs(d - fr))) * fade; near += exp(-d * d / (4. + uR * .5)) * fade * fade; } }
  vec2 g = vec2(atan(vO.z, vO.x) * 3.82, vO.y * 5.); float hx = hex(g * max(1., floor(uR / 9.)));
  float a = (.05 + .55 * rim + hx * (.05 + .1 * rim + near * .7) + rip * .65 + near * .45) * uK; a *= .92 + .08 * sin(uTime * 2.2 + vO.y * 6.);
  put(mix(uCol, vec3(1.), clamp(near * .4 + rip * .35, 0., .7)), clamp(a, 0., .9), .9); }`, {side: THREE.DoubleSide});
}
