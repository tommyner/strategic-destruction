// Life in the air of a map: mist, blowing snow and sand, birds, butterflies and fireflies, falling leaves, light shafts, dust devils, sea spray,
// smoke of chimneys. Only a hint, at every zoom: what lives in a box around the view grows with the distance of the camera (z); nothing here touches the
// match (Math.random is fine).
// Owned by the environment artist. A map lists what it wants:  fx: [{t: 'mist', ...}, {t: 'birds', ...}]
import * as THREE from 'three';
import {dayU} from './map_shaders.js';
import {U as FOW} from './play_fow.js';

const rnd = Math.random, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, wrap = (v, L) => ((v % L) + L) % L - L / 2;
FOW.box.value ??= new THREE.Vector4(0, 0, 1, 0); // the match sets it, the map viewer has none
const scr = c => new THREE.Color(c).convertLinearToSRGB(); // these shaders write screen colours directly
const FOG = `uniform sampler2D wfTex; uniform vec4 wfBox; uniform float wfOn; float seen(vec2 p){ return wfOn > .5 ? clamp(1. - texture2D(wfTex, (p - wfBox.xy) / wfBox.z).a * 1.25, 0., 1.) : 1.; }`;
const mat = (o, vs, fs, u) => new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
  uniforms: {t: {value: 0}, k: {value: 1}, zs: {value: 1}, uDay: dayU, wfTex: FOW.tex, wfBox: FOW.box, wfOn: FOW.on, ...u}, vertexShader: FOG + vs, fragmentShader: fs});
let softTex = null; // a cloud: round, with an uneven edge
function cloudTex() {
  if (softTex) return softTex; const N = 64, d = new Uint8Array(N * N * 4), R = Array.from({length: 7}, () => [rnd() * .5 + .25, rnd() * .5 + .25, .12 + rnd() * .16]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5) / N, y = (j + .5) / N; let a = 0; for (const [cx, cy, r] of R) a += Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r)) * .5; a = Math.min(1, a) * ss(.5, .2, Math.hypot(x - .5, y - .5)); d.set([255, 255, 255, a * 255 | 0], (j * N + i) * 4); }
  softTex = new THREE.DataTexture(d, N, N); softTex.minFilter = softTex.magFilter = THREE.LinearFilter; softTex.needsUpdate = true; return softTex;
}
const inst = (geo, n, attrs) => { const g = new THREE.InstancedBufferGeometry(); if (geo.index) g.setIndex(geo.index); g.setAttribute('position', geo.getAttribute('position')); for (const [k, a, s, dyn] of attrs) { const b = new THREE.InstancedBufferAttribute(a, s); if (dyn) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); } g.instanceCount = n; return g; };

// ctx: {hAt, level, hasWater, half, wind, emitters: [{x, y, z, i}]}
const KIND = {
  // flat soft sheets near the ground. mist: big, slow; streaks of snow or sand: long, quick. o: {c, n, y, w, l, op, sp (m/s along the wind), L}
  mist(o, C) {
    const n = o.n ?? 22, L = o.L ?? 520, A = new Float32Array(n * 4), B = new Float32Array(n * 3), P = [], long = o.l && o.w && o.l > o.w * 3, dx = Math.sin(C.wind.dir), dz = Math.cos(C.wind.dir), yaw = Math.atan2(dx, dz);
    for (let i = 0; i < n; i++) { P.push({x: rnd() * L, z: rnd() * L, v: .7 + rnd() * .6}); B[i * 3] = (o.w ?? 60) * (.7 + rnd() * .7); B[i * 3 + 1] = (o.l ?? 80) * (.7 + rnd() * .7); B[i * 3 + 2] = long ? yaw : rnd() * 6.28; }
    const g = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), n, [['aI', A, 4, true], ['aB', B, 3]]), m = mat(o, `
attribute vec4 aI; attribute vec3 aB; uniform float zs; varying vec2 vU; varying float vA, vS;
void main(){ vU = position.xz + .5; vS = aB.z * 7. + aB.x; vec2 q = position.xz * aB.xy * zs; float c = cos(aB.z), s = sin(aB.z); vec3 p = aI.xyz + vec3(q.x * c + q.y * s, 0., -q.x * s + q.y * c); vA = aI.w * seen(p.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    `uniform sampler2D tx; uniform vec3 c; uniform vec4 uDay; uniform float k; varying vec2 vU; varying float vA, vS; void main(){ vec2 u = vU;${long ? '' : ' vec2 q = vU - .5; u += vec2(sin(q.y * 9. + vS), sin(q.x * 8. + vS * 1.7)) * .1 + vec2(sin(q.y * 21. - vS), sin(q.x * 19. + vS)) * .035; /* torn edges, no two alike */'} float a = texture2D(tx, u).a * vA * k; ${long ? '' : 'a *= (.62 + .38 * sin(q.x * 11. + vS) * sin(q.y * 10. - vS)) * smoothstep(.5, .3, abs(q.x)) * smoothstep(.5, .3, abs(q.y));'} if (a < .004) discard; gl_FragColor = vec4(c * mix(vec3(1.), uDay.rgb, .85), a); }`,
    {tx: {value: cloudTex()}, c: {value: scr(o.c ?? 0xffffff)}}), M = new THREE.Mesh(g, m), sp = o.sp ?? 2, op = o.op ?? .2; M.renderOrder = 6;
    return {o: M, from: long ? 200 : 340, update(f, t, dt, sun, z) { for (let i = 0; i < n; i++) { const p = P[i], ex = wrap(p.x + dx * sp * p.v * t - f.x / z, L), ez = wrap(p.z + dz * sp * p.v * t - f.z / z, L), x = f.x + ex * z, y = f.z + ez * z, h = Math.max(C.hAt(x, y), C.hasWater ? C.level : -1e9); A[i * 4] = x; A[i * 4 + 1] = h + (o.y ?? 6) * (z * .5 + .5) + (i % 5) * .5; A[i * 4 + 2] = y; A[i * 4 + 3] = op * ss(L * .5, L * .32, Math.hypot(ex, ez)) * (o.lowOnly ? ss(o.lowOnly + 6, o.lowOnly, h - C.level) : 1) * (o.dry && C.hasWater && h <= C.level ? 0 : 1); } g.attributes.aI.needsUpdate = true; }, share: s => { g.instanceCount = Math.ceil(n * s); }};
  },
  // flocks on wide circles. o: {c, c2 (wing tips), flocks, n, size, y, glow}
  birds(o, C) {
    const F = Math.min(4, o.flocks ?? 2), n = (o.n ?? 8) * F, A = new Float32Array(n * 4), S = o.size ?? 1.7, v = [], q = (...p) => v.push(...p);
    q(0, 0, .55, .13, 0, -.3, -.13, 0, -.3, 0, .1, .3, .1, 0, -.75, -.1, 0, -.75); // body and tail
    for (const s of [-1, 1]) q(s * .06, .02, .26, s * .62, .02, .16, s * .06, .02, -.2, s * .62, .02, .16, s * .5, .02, -.12, s * .06, .02, -.2, s * .62, .02, .16, s * 1.15, .02, -.2, s * .5, .02, -.12);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = 3 + rnd() * 16; A.set([Math.cos(a) * r, (rnd() - .5) * 7, rnd() * 6.28, i % F], i * 4); }
    const fc = Array.from({length: 4}, () => new THREE.Vector4(1e5, 0, 0, 40)), fd = Array.from({length: 4}, () => new THREE.Vector4(.2, 0, 0, 0)), st = Array.from({length: F}, () => ({s: 0, out: true}));
    const g = inst(geo, n, [['aI', A, 4]]), m = mat({}, `
attribute vec4 aI; uniform float t; uniform vec4 fc[4], fd[4]; uniform float sz; varying float vW, vA;
void main(){ int f = int(aI.w + .5); vec4 c = fc[f], d = fd[f]; float a = d.x * t + d.y + aI.x * .02, dir = sign(d.x); float cs = cos(a), sn = sin(a), r = c.w + aI.x; vec3 o = c.xyz + vec3(cs * r, aI.y + sin(t * .4 + aI.z) * 2., sn * r);
  float glide = smoothstep(-.2, .5, sin(t * .5 + aI.z)), fl = sin(t * 9. + aI.z * 5.) * .75 * mix(1., .12, glide) + .12; vec3 p = position; float w = abs(p.x); p.y += w * fl; p.x *= 1. - .25 * abs(fl); p *= sz * d.z;
  vec2 fw = vec2(-sn, cs) * dir, rt = vec2(fw.y, -fw.x); o.xz += rt * p.x + fw * p.z; o.y += p.y + p.x * dir * .25; vW = w; vA = seen(o.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(o, 1.); }`,
    `uniform vec3 c, c2; uniform vec4 uDay; uniform float k, glow; varying float vW, vA; void main(){ if (vA < .3) discard; gl_FragColor = vec4(mix(c, c2, smoothstep(.55, .75, vW)) * mix(uDay.rgb, vec3(1.), glow), k * vA); }`,
    {fc: {value: fc}, fd: {value: fd}, sz: {value: S}, c: {value: scr(o.c ?? 0xffffff)}, c2: {value: scr(o.c2 ?? 0x5a6068)}, glow: {value: o.glow ? 1 : 0}}), M = new THREE.Mesh(g, m); M.renderOrder = 7;
    return {o: M, from: 300, update(f, t, dt, sun, z) { m.uniforms.sz.value = S * z ** .8; for (let i = 0; i < F; i++) { const c = fc[i], d = fd[i], q = st[i]; if (Math.hypot(c.x - f.x, c.z - f.z) > 300 * z) q.out = true; q.s += ((q.out ? 0 : 1) - q.s) * Math.min(1, dt * 1.2); if (q.out && q.s < .04) { const a = rnd() * 6.28, r = (40 + rnd() * 170) * z; c.set(f.x + Math.cos(a) * r, 0, f.z + Math.sin(a) * r, 26 + rnd() * 46); c.y = Math.max(C.hAt(c.x, c.z), C.hasWater ? C.level : -1e9) + (o.y ?? 34) + rnd() * 14; d.set((rnd() < .5 ? -1 : 1) * (.16 + rnd() * .12), rnd() * 6.28, 0, 0); q.out = false; } d.z = q.s; } }, share: s => { g.instanceCount = Math.ceil(n * s); }};
  },
  // small things just above the ground: glow = fireflies and sparks of light, otherwise butterflies. o: {c, c2, n, size, y, glow}
  motes(o, C) {
    const n = o.n ?? 130, L = o.L ?? 280, P = new Float32Array(n * 3), S = new Float32Array(n * 2), B = []; for (let i = 0; i < n; i++) { B.push([rnd() * L, rnd() * L, rnd()]); S[i * 2] = rnd(); S[i * 2 + 1] = rnd(); P[i * 3] = 1e6; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aS', new THREE.BufferAttribute(S, 2));
    const m = mat({add: o.glow}, `
attribute vec2 aS; uniform float t, sz; varying vec2 vS; varying float vA;
void main(){ vec3 p = position + vec3(sin(t * .7 + aS.x * 40.) * 2.6 + sin(t * 1.9 + aS.y * 20.), sin(t * 1.1 + aS.y * 30.) * .9, cos(t * .6 + aS.y * 50.) * 2.6); vS = aS; vA = seen(p.xz); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(sz * (.7 + aS.x * .6) * 900. / max(-mv.z, 1.), 1.5, 40.); }`,
    o.glow ? `uniform vec3 c, c2; uniform float k, t; varying vec2 vS; varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; float b = pow(.5 + .5 * sin(t * (.8 + vS.y) + vS.x * 60.), 2.); float a = (exp(-r * r * 9.) + exp(-r * r * 60.)) * (1. - smoothstep(.8, 1., r)); gl_FragColor = vec4(mix(c, c2, step(.5, vS.x)), a * b * k * vA); }`
      : `uniform vec3 c, c2; uniform vec4 uDay; uniform float k, t; varying vec2 vS; varying float vA; void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float a = t * .5 + vS.x * 50.; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; float fl = .35 + .65 * abs(sin(t * 7. + vS.y * 60.)); q.x = abs(q.x) / fl; float w = min(length((q - vec2(.42, -.2)) / vec2(.42, .4)), length((q - vec2(.34, .32)) / vec2(.32, .3))); if (w > 1.) discard; gl_FragColor = vec4(mix(mix(c, c2, step(.5, vS.y)), vec3(.12, .1, .12), smoothstep(.72, .9, w)) * uDay.rgb, k * vA); }`,
    {sz: {value: o.size ?? .5}, c: {value: scr(o.c ?? 0xffffff)}, c2: {value: scr(o.c2 ?? o.c ?? 0xffffff)}}), M = new THREE.Points(g, m); M.renderOrder = 6;
    return {o: M, from: 180, update(f, t, dt, sun, Z) { let ch = false; m.uniforms.sz.value = (o.size ?? .5) * Z; for (let i = 0; i < n; i++) { const x = f.x + wrap(B[i][0] - f.x / Z, L) * Z, z = f.z + wrap(B[i][1] - f.z / Z, L) * Z; if (Math.abs(P[i * 3] - x) + Math.abs(P[i * 3 + 2] - z) > .01) { const h = C.hAt(x, z), wet = C.hasWater && h < C.level; P[i * 3] = x; P[i * 3 + 2] = z; P[i * 3 + 1] = wet && !o.wet ? -1e5 : Math.max(h, wet ? C.level : -1e9) + (o.y ?? 1.5) + B[i][2] * (o.dy ?? 3); ch = true; } } if (ch) g.attributes.position.needsUpdate = true; }, share: s => g.setDrawRange(0, Math.ceil(n * s))};
  },
  // leaves and petals that tumble down. o: {c, c2, c3, n, size, fall (m/s), sp}
  leaves(o, C) {
    const n = o.n ?? 500, X = [300, 120, 300], P = new Float32Array(n * 3), S = new Float32Array(n * 2); for (let i = 0; i < n; i++) { P.set([rnd() * X[0], rnd() * X[1], rnd() * X[2]], i * 3); S[i * 2] = rnd(); S[i * 2 + 1] = rnd(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 2)); const w = C.wind, sp = o.sp ?? 8;
    const m = mat({}, `
attribute vec2 aS; uniform float t, sz, zs; uniform vec3 ctr, vel, box; varying vec2 vS; varying float vA;
void main(){ vec3 p = position + vel * (.7 + aS.x * .6) * t + vec3(sin(t * 1.1 + aS.y * 40.), 0., cos(t * .9 + aS.x * 40.)) * 2.4; p = mod(p - ctr / zs + box * .5, box) - box * .5; float fy = p.y / box.y + .5; p = p * zs + ctr; vS = aS; vA = seen(p.xz) * smoothstep(0., .1, fy) * (1. - smoothstep(.8, 1., fy)); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(sz * zs * (.7 + aS.x * .7) * 900. / max(-mv.z, 1.), 1.5, 30.); }`,
    `uniform vec3 c, c2, c3; uniform vec4 uDay; uniform float k, t; varying vec2 vS; varying float vA; void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float a = t * (1. + vS.x * 2.) + vS.y * 40.; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; float fl = .25 + .75 * abs(cos(t * (1.5 + vS.y * 2.) + vS.x * 30.)); q.y /= fl * .62; float e = length(q) + abs(q.x) * .25; if (e > 1.) discard; vec3 b = vS.x < .4 ? c : vS.x < .75 ? c2 : c3; gl_FragColor = vec4(b * (.8 + .25 * fl) * uDay.rgb, k * vA); }`,
    {ctr: {value: new THREE.Vector3()}, box: {value: new THREE.Vector3(...X)}, vel: {value: new THREE.Vector3(Math.sin(w.dir) * w.strength * sp, -(o.fall ?? 3), Math.cos(w.dir) * w.strength * sp)}, sz: {value: o.size ?? .55}, c: {value: scr(o.c)}, c2: {value: scr(o.c2 ?? o.c)}, c3: {value: scr(o.c3 ?? o.c)}}), M = new THREE.Points(g, m); M.renderOrder = 6;
    return {o: M, from: 220, update(f, t, dt, sun, z) { m.uniforms.ctr.value.set(f.x, Math.max(C.hAt(f.x, f.z), C.hasWater ? C.level : -1e9) + X[1] * .42 * z, f.z); }, share: s => g.setDrawRange(0, Math.ceil(n * s))};
  },
  // beams of sunlight through the canopy or the haze. o: {c, n, op, h, w}
  shafts(o, C) {
    const n = o.n ?? 9, L = 260, A = new Float32Array(n * 4), P = Array.from({length: n}, () => [rnd() * L, rnd() * L, rnd()]), H = o.h ?? 34, g = inst(new THREE.PlaneGeometry(1, 1, 1, 4).translate(0, .5, 0), n, [['aI', A, 4, true]]);
    const m = mat({add: true}, `
attribute vec4 aI; uniform vec3 sd; uniform vec2 dim; varying vec2 vU; varying float vA; uniform float t, zs;
void main(){ vec3 b = aI.xyz, ax = normalize(vec3(sd.x, max(sd.y, .55), sd.z)), p = b + ax * position.y * dim.y * zs; vec3 sde = normalize(cross(ax, cameraPosition - (modelMatrix * vec4(p, 1.)).xyz)); p += sde * position.x * dim.x * zs * (.7 + aI.w * .8) * (1. + position.y * .35); vU = vec2(position.x + .5, position.y); vA = seen(b.xz) * (.55 + .45 * sin(t * .35 + aI.w * 40.)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    `uniform vec3 c; uniform vec4 uDay; uniform float k; varying vec2 vU; varying float vA; void main(){ float x = vU.x * 2. - 1.; float a = (1. - x * x); a *= a * (.75 + .25 * sin(vU.x * 31.)) * smoothstep(0., .12, vU.y) * (1. - smoothstep(.45, 1., vU.y)); gl_FragColor = vec4(c, a * k * vA * smoothstep(.55, .95, uDay.a)); }`,
    {sd: {value: new THREE.Vector3(.3, 1, .2)}, dim: {value: new THREE.Vector2(o.w ?? 7, H)}, c: {value: scr(o.c ?? 0xfff0b8).multiplyScalar(o.op ?? .22)}}), M = new THREE.Mesh(g, m); M.renderOrder = 7;
    return {o: M, from: 210, update(f, t, dt, sun, Z) { if (sun) m.uniforms.sd.value.copy(sun); for (let i = 0; i < n; i++) { const x = f.x + wrap(P[i][0] - f.x / Z, L) * Z, z = f.z + wrap(P[i][1] - f.z / Z, L) * Z; A[i * 4] = x; A[i * 4 + 1] = C.hAt(x, z) + .5; A[i * 4 + 2] = z; A[i * 4 + 3] = P[i][2]; } g.attributes.aI.needsUpdate = true; }, share: s => { g.instanceCount = Math.ceil(n * s); }};
  },
  // whirls of dust that wander with the wind. o: {c, n (how many), h}
  devils(o, C) {
    const D = Math.min(3, o.n ?? 2), N = 130, P = new Float32Array(D * N * 3), S = new Float32Array(D * N * 3); for (let i = 0; i < D * N; i++) { S[i * 3] = rnd(); S[i * 3 + 1] = rnd(); S[i * 3 + 2] = i % D; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 3)); const at = Array.from({length: 3}, () => new THREE.Vector4(1e5, 0, 0, 0)), st = Array.from({length: D}, () => ({l: -rnd() * 8, T: 0}));
    const m = mat({}, `
attribute vec3 aS; uniform float t, hh, zs; uniform vec4 at[3]; varying float vA, vS;
void main(){ vec4 c = at[int(aS.z + .5)]; float l = fract(aS.x + t * .16), r = (.5 + pow(l, 1.4) * 5.5) * (.7 + aS.y * .5), a = aS.y * 44. - t * (6.5 - l * 3.); vec3 p = c.xyz + vec3(cos(a) * r + sin(t * .9 + l * 3.) * l * 2.5, l * hh, sin(a) * r + cos(t * .7 + l * 3.) * l * 2.5) * zs; vS = aS.y; vA = c.w * seen(p.xz) * (1. - smoothstep(.55, 1., l)) * smoothstep(0., .05, l); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((.9 + l * 2.6) * zs * 900. / max(-mv.z, 1.), 1., 60.); }`,
    `uniform vec3 c; uniform vec4 uDay; uniform float k; varying float vA, vS; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(c * (.86 + vS * .2) * uDay.rgb, (1. - r * r) * .34 * vA * k); }`,
    {at: {value: at}, hh: {value: o.h ?? 24}, c: {value: scr(o.c ?? 0xd8b888)}}), M = new THREE.Points(g, m); M.renderOrder = 7; const wx = Math.sin(C.wind.dir) * 5, wz = Math.cos(C.wind.dir) * 5;
    return {o: M, from: 260, soft: .7, update(f, t, dt, sun, Z) { for (let i = 0; i < D; i++) { const q = st[i], c = at[i]; q.l += dt; if (q.l > q.T) { for (let k = 0; k < 12; k++) { const a = rnd() * 6.28, r = (50 + rnd() * 130) * Z, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; if (C.hasWater && C.hAt(x, z) < C.level + 1) continue; c.set(x, 0, z, 0); q.T = 12 + rnd() * 10; q.l = q.T ? 0 : 0; break; } if (q.l > 0) { c.w = 0; q.l = -4; q.T = 0; continue; } } if (q.l < 0) { c.w = 0; continue; } c.x += (wx + Math.sin(t * .5 + i * 9) * 3) * dt; c.z += (wz + Math.cos(t * .4 + i * 7) * 3) * dt; c.y = C.hAt(c.x, c.z); if (C.hasWater && c.y < C.level) q.l = Math.max(q.l, q.T - 1); c.w = ss(0, 3, q.l) * ss(q.T, q.T - 3, q.l); } }, share: () => {}};
  },
  // surf breaking on steep shores; with deep: a breath of something big, far out. o: {c, h, n, deep}
  spray(o, C) {
    const spots = [], want = o.n ?? 90, L = C.level; for (let k = 0; k < 16000 && spots.length < want; k++) { const x = (rnd() - .5) * C.half * 1.96, z = (rnd() - .5) * C.half * 1.96, h = C.hAt(x, z); if (o.deep) { if (h < L - 9) spots.push([x, z]); continue; } if (h > L - .3 || h < L - 4) continue; const e = 5, hi = Math.max(C.hAt(x + e, z), C.hAt(x - e, z), C.hAt(x, z + e), C.hAt(x, z - e)); if (hi > L + (o.steep ?? 2)) spots.push([x, z]); }
    if (!spots.length) return null; const N = o.deep ? 22 : 18, n = spots.length * N, P = new Float32Array(n * 3), S = new Float32Array(n * 3); spots.forEach(([x, z], j) => { const ph = rnd(); for (let i = 0; i < N; i++) { const q = (j * N + i) * 3; P.set([x, L, z], q); S.set([rnd(), rnd(), ph], q); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 3));
    const m = mat({}, `
attribute vec3 aS; uniform float t, hh, per, wide, zs; uniform vec2 wd; varying float vA;
void main(){ float T = per * (.75 + aS.z * .5), q = fract(t / T + aS.z * 7.) * T, l = (q - aS.x * .35) / (1.3 + aS.y * .7); vA = step(0., l) * (1. - smoothstep(.45, 1., l)); l = clamp(l, 0., 1.); float a = aS.x * 6.283 * 3., v = .45 + aS.y * .75; vec3 p = position + vec3(cos(a) * wide * l * (1. - aS.y * .5), hh * v * (l * 2.6 - l * l * 2.4), sin(a) * wide * l * (1. - aS.y * .5)); p.xz += wd * l; vA *= seen(p.xz); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = vA < .01 ? 0. : clamp((1. + l * 2.6) * zs * 900. / max(-mv.z, 1.), 1., 50.); }`,
    `uniform vec3 c; uniform vec4 uDay; uniform float k; varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1. || vA < .01) discard; gl_FragColor = vec4(c * uDay.rgb, (1. - r * r) * .55 * vA * k); }`,
    {hh: {value: o.h ?? 6}, per: {value: o.per ?? 6}, wide: {value: o.deep ? 2.2 : 4}, wd: {value: new THREE.Vector2(Math.sin(C.wind.dir), Math.cos(C.wind.dir)).multiplyScalar(C.wind.strength * 4)}, c: {value: scr(o.c ?? 0xf4faff)}}), M = new THREE.Points(g, m); M.renderOrder = 6;
    return {o: M, from: 280, soft: .7, update() {}, share: s => g.setDrawRange(0, Math.floor(spots.length * s) * N)};
  },
  // smoke, steam or sparks from chimneys, pipes and vents of the props (kits with `emit`). o: {c, h, size, op, spark}
  smoke(o, C) {
    const E = C.emitters.slice(0, 160); if (!E.length) return null; const N = o.spark ? 7 : 11, n = E.length * N, P = new Float32Array(n * 3), S = new Float32Array(n * 3); E.forEach((e, j) => { const ph = rnd(); for (let i = 0; i < N; i++) { const q = (j * N + i) * 3; P.set([e.x, e.y, e.z], q); S.set([i / N + rnd() * .04, rnd() + ph, 1], q); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 3));
    const m = mat({add: o.spark}, `
attribute vec3 aS; uniform float t, hh, sz, zs; uniform vec2 wd; varying float vA, vL;
void main(){ float l = fract(t * ${o.spark ? '.9' : '.13'} + aS.x); vL = l; vec3 p = position; ${o.spark ? 'float a = floor(t * .9 + aS.x) * 2.7 + aS.y * 40.; p += vec3(cos(a) * 3. * l, 1.5 * l - 5. * l * l, sin(a) * 3. * l);' : 'p += vec3(sin(aS.y * 40. + t * .4) * l * 1.6, l * hh, cos(aS.y * 57. + t * .3) * l * 1.6); p.xz += wd * l * l;'}
  vA = aS.z * seen(position.xz) * smoothstep(0., .08, l) * (1. - l); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aS.z * clamp(sz * zs * ${o.spark ? '1.' : '(.5 + l * 2.2)'} * 900. / max(-mv.z, 1.), 1., 70.); }`,
    `uniform vec3 c; uniform vec4 uDay; uniform float k, op; varying float vA, vL; void main(){ vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; if (r > 1.) discard; ${o.spark ? 'gl_FragColor = vec4(c, (1. - r) * vA * k * 2.);' : 'gl_FragColor = vec4(c * (1. - step(0., q.y + q.x * .4) * .09) * uDay.rgb, (1. - smoothstep(.7, 1., r)) * vA * k * op);'} }`,
    {hh: {value: o.h ?? 16}, sz: {value: o.size ?? (o.spark ? .5 : 1.7)}, op: {value: o.op ?? .42}, wd: {value: new THREE.Vector2(Math.sin(C.wind.dir), Math.cos(C.wind.dir)).multiplyScalar(3 + C.wind.strength * 12)}, c: {value: scr(o.c ?? 0xf0f4f6)}}), M = new THREE.Points(g, m); M.renderOrder = 6;
    const by = new Map(E.map((e, j) => [e.i, j]));
    return {o: M, from: 380, soft: .7, update() {}, share() {}, off(i) { const j = by.get(i); if (j === undefined) return; for (let q = 0; q < N; q++) S[(j * N + q) * 3 + 2] = 0; g.attributes.aS.needsUpdate = true; }};
  }
};

// list: def.fx, each with t and optionally when: 'day' | 'night'
export function buildAmbience(list, C) {
  const group = new THREE.Group(); group.name = 'ambience'; const sys = [];
  for (const o of list || []) { const s = KIND[o.t]?.(o, C); if (!s) continue; s.when = o.when; s.o.frustumCulled = false; s.o.visible = false; group.add(s.o); sys.push(s); }
  return {group,
    // f: point the camera looks at, camD: distance of the camera, day: 0 night .. 1 day, sun: direction to the sun
    update(dt, t, f, camD, day, sun) { for (const s of sys) { const z = Math.max(1, camD / s.from) ** (s.soft || 1), k = (1 - .35 * ss(400, 1100, camD)) * (s.when === 'night' ? 1 - ss(.3, .75, day) : s.when === 'day' ? ss(.35, .8, day) : 1); if (!(s.o.visible = k > .01)) continue; s.o.material.uniforms.t.value = t % 5000; s.o.material.uniforms.k.value = k; s.o.material.uniforms.zs.value = z; s.update(f, t % 5000, Math.min(dt, .1), sun, z); } },
    setQuality(share) { for (const s of sys) s.share(share); }, off(i) { for (const s of sys) s.off?.(i); },
    dispose() { for (const s of sys) { s.o.geometry.dispose(); s.o.material.dispose(); } }};
}
