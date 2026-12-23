// Metal deposit and geothermal vent markers: outcrop, terrain-draped ring, light shaft, glints, surface buoys,
// and the "free node" arrows shown while an extractor is being placed. Owned by the level agent.
import {DMath as Math} from './dmath.js'; // same bits in every browser
import * as THREE from 'three';
import {instanceKit} from './map_veg.js';

const R_OUT = 14;            // outer radius of the ring decal in metres
const INK = new THREE.Color(0x10141b);

// grade 1..3 from the deposit's amount
export const nodeGrade = a => a >= 1.18 ? 3 : a >= .96 ? 2 : 1;

const RING_VS = `attribute vec2 aL; attribute vec4 aD; varying vec2 vL; varying vec4 vD;
void main(){ vL = aL; vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// aD: x phase, y grade, z kind (0 metal, 1 vent), w used
const RING_FS = `uniform float t; uniform vec2 hi; uniform vec3 cN, cV, cRich, ink; varying vec2 vL; varying vec4 vD;
float band(float r, float a, float b){ float w = fwidth(r) * .8 + .02; return smoothstep(a - w, a + w, r) * (1. - smoothstep(b - w, b + w, r)); }
void main(){
  float r = length(vL), an = atan(vL.y, vL.x + 1e-5) / 6.2831853 + .5, vent = step(.5, vD.z), used = vD.w;
  vec3 c = mix(cN, cV, vent); float h = mix(hi.x, hi.y, vent) * (1. - used), pulse = .5 + .5 * sin(t * 2.4 + vD.x);
  vec4 o = vec4(0.);
  // soft glow on the ground, brighter towards the ring
  float glow = smoothstep(3., 9.4, r) * (1. - smoothstep(9.4, 13.6, r));
  o = vec4(c, glow * (.05 + .4 * h));
  // travelling pulse
  float pr = mix(4., 13., fract(t * .42 + vD.x * .159)); float pw = 1. - smoothstep(0., .9, abs(r - pr));
  float pk = pw * (1. - pr / 14.) * 1.1; o.rgb = mix(o.rgb, mix(c, vec3(1.), .4), pk); pk *= h; o.a = max(o.a, pk * .8);
  // grade marks: short bars outside the ring, more of them on richer deposits
  float n = vD.y * 4.; float seg = abs(fract((an + t * .012) * n) - .5) * 6.2831853 * r / n;
  float tk = band(r, 11., 12.2) * (1. - smoothstep(.75, 1., seg)); vec3 tc = mix(c, cRich, step(2.5, vD.y) * (1. - vent));
  float tki = band(r, 10.7, 12.5) * (1. - smoothstep(1., 1.3, seg));
  o = mix(o, vec4(ink, .6), tki * h); o = mix(o, vec4(tc, 1.), tk * h);
  // main ring with an ink edge on both sides
  float ringI = band(r, 8.25, 10.15), ringC = band(r, mix(9.05, 8.7, h), mix(9.4, 9.7, h));
  o = mix(o, vec4(ink, .7), ringI * h); o = mix(o, vec4(mix(c, vec3(1.), .1 + .35 * pulse * h), mix(.3, .92, h)), ringC);
  // occupied: only a thin quiet ring stays
  float q = band(r, 9.2, 10.); vec4 uq = vec4(mix(c, vec3(.5), .5), q * .14);
  o = mix(o, uq, used);
  o.a *= 1. - smoothstep(13.2, 14., r);
  if (o.a < .01) discard; gl_FragColor = o; }`;

const SHAFT_VS = `attribute vec3 aN; attribute float aH; attribute vec4 aD; varying float vH, vF, vZ; varying vec4 vD;
void main(){ vH = aH; vD = aD; vec4 mv = modelViewMatrix * vec4(position, 1.); vZ = -mv.z; vF = abs(dot(normalize(normalMatrix * aN), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`;
const SHAFT_FS = `uniform float t; uniform vec2 hi; uniform vec3 cN, cV; varying float vH, vF, vZ; varying vec4 vD;
void main(){ float vent = step(.5, vD.z), h = mix(hi.x, hi.y, vent); vec3 c = mix(cN, cV, vent);
  float a = pow(clamp(1. - vH, 0., 1.), 1.7) * smoothstep(.12, .95, vF) * (.6 * h) * (.85 + .15 * sin(t * 2.4 + vD.x));
  a *= .85 + .15 * step(.5, fract(vH * 7. - t * .35)); a *= (1. - vD.w) * smoothstep(30., 110., vZ); if (a < .008) discard;
  gl_FragColor = vec4(mix(c, vec3(1.), .35 * (1. - vH) * vF), a); }`;
const GLINT_VS = `uniform float t; attribute vec4 aD; attribute float aP; varying float vA;
void main(){ float k = sin(t * 1.5 + aP * 6.283 + vD0()); vA = pow(max(k, 0.), 8.) * (1. - aD.w); vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(64., (3.2 + aD.y * .8) * vA * 900. / max(-mv.z, 1.)); }`.replace('vD0()', 'aD.x');
const GLINT_FS = `varying float vA; void main(){ vec2 q = abs(gl_PointCoord - .5) * 2.; float s = max(0., 1. - (q.x * 7. + q.y)) + max(0., 1. - (q.y * 7. + q.x)); s = min(1., s * 1.6); if (s < .05) discard; gl_FragColor = vec4(1., 1., 1., s * min(1., vA * 1.5)); }`;

// o: {nodes, vents, hAt(x,z), level, hasWater, wave, wind, colors: {node, vent, rich}, steam(vents, wind, mats) -> Points}
export function buildNodeMarkers(o) {
  const g = new THREE.Group(); g.name = 'nodeMarkers';
  const {nodes, vents, hAt, level, hasWater} = o, all = [...nodes.map((n, i) => ({...n, kind: 0, i})), ...vents.map((n, i) => ({...n, kind: 1, i}))];
  const cN = new THREE.Color(o.colors.node), cV = new THREE.Color(o.colors.vent), cR = new THREE.Color(o.colors.rich);
  const scr = c => c.clone().convertLinearToSRGB(); // these shaders write screen colours directly
  const U = {t: {value: 0}, hi: {value: new THREE.Vector2()}, cN: {value: scr(cN)}, cV: {value: scr(cV)}, cRich: {value: scr(cR)}, ink: {value: scr(INK)}};
  const lift = (o.wave ?? .2) * 1.3 + .25;
  for (const p of all) { p.sub = hasWater && p.y < level - .4; p.top = p.sub ? level + lift : p.y; p.g = p.kind ? 3 : nodeGrade(p.amount); p.ph = (p.x * .37 + p.z * .61) % 6.283; }
  // ---- rings: polar grid draped over the ground (or flat on the water)
  const rad = [0, 3.5, 7.5, 9, 10.6, 12.3, R_OUT], A = 36, RV = rad.length * (A + 1);
  const pos = [], loc = [], dat = [], idx = [];
  all.forEach((p, k) => {
    for (const r of rad) for (let a = 0; a <= A; a++) {
      const c = Math.cos(a / A * 6.283185), s = Math.sin(a / A * 6.283185), x = p.x + c * r, z = p.z + s * r, h = hAt(x, z);
      pos.push(x, p.sub ? p.top : Math.max(h + .45, hasWater ? level + lift : -1e9), z); loc.push(c * r, s * r); dat.push(p.ph, p.g, p.kind, 0);
    }
    const b = k * RV; for (let i = 0; i < rad.length - 1; i++) for (let a = 0; a < A; a++) { const q = b + i * (A + 1) + a, w = q + A + 1; idx.push(q, q + 1, w, w, q + 1, w + 1); }
  });
  const f = (arr, n) => new THREE.Float32BufferAttribute(arr, n);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', f(pos, 3)); rg.setAttribute('aL', f(loc, 2)); rg.setAttribute('aD', f(dat, 4)); rg.setIndex(idx);
  const rm = new THREE.ShaderMaterial({uniforms: U, vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6});
  // ---- light shafts
  const SA = 14, SR = 4, SV = SR * (SA + 1), sp = [], sn = [], sh = [], sd = [], si = [];
  all.forEach((p, k) => {
    const H = p.kind ? 34 : 24 + p.g * 7, r0 = 3.2, r1 = 5.2;
    for (let j = 0; j < SR; j++) for (let a = 0; a <= SA; a++) { const h = j / (SR - 1), c = Math.cos(a / SA * 6.283185), s = Math.sin(a / SA * 6.283185), r = r0 + (r1 - r0) * h; sp.push(p.x + c * r, p.top + .3 + H * h, p.z + s * r); sn.push(c, 0, s); sh.push(h); sd.push(p.ph, p.g, p.kind, 0); }
    const b = k * SV; for (let j = 0; j < SR - 1; j++) for (let a = 0; a < SA; a++) { const q = b + j * (SA + 1) + a, w = q + SA + 1; si.push(q, w, q + 1, w, w + 1, q + 1); }
  });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', f(sp, 3)); sg.setAttribute('aN', f(sn, 3)); sg.setAttribute('aH', f(sh, 1)); sg.setAttribute('aD', f(sd, 4)); sg.setIndex(si);
  const smt = new THREE.ShaderMaterial({uniforms: U, vertexShader: SHAFT_VS, fragmentShader: SHAFT_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide});
  // ---- glints on the metal
  const GN = 4, gp = [], gd = [], ga = [];
  nodes.forEach((n, i) => { const p = all[i]; for (let k = 0; k < GN; k++) { const a = k * 1.9 + i, r = .6 + (k % 3) * .9; gp.push(p.x + Math.cos(a) * r, p.top + (p.sub ? 4.6 : 3.4 - k * .5) * (.85 + p.g * .1), p.z + Math.sin(a) * r); gd.push(p.ph, p.g, 0, 0); ga.push((k * .27 + i * .13) % 1); } });
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', f(gp, 3)); gg.setAttribute('aD', f(gd, 4)); gg.setAttribute('aP', f(ga, 1));
  const gm = new THREE.ShaderMaterial({uniforms: U, vertexShader: GLINT_VS, fragmentShader: GLINT_FS, transparent: true, depthWrite: false});
  const add = (m, order) => { m.frustumCulled = false; m.renderOrder = order; g.add(m); return m; };
  if (all.length) { add(new THREE.Mesh(rg, rm), 5); add(new THREE.Mesh(sg, smt), 7); }
  if (nodes.length) add(new THREE.Points(gg, gm), 8);
  // ---- solid models
  const nk = instanceKit('nodeore', nodes.map((n, i) => ({x: n.x, y: n.y - .35, z: n.z, s: [.86, 1.06, 1.3][all[i].g - 1], ry: i * 1.7, c: all[i].g === 3 ? cR : cN}))); g.add(nk);
  const subs = [], buoyOf = new Map(); all.forEach(p => { if (p.sub && !p.kind) { buoyOf.set(p.i, subs.length); subs.push({x: p.x, y: level, z: p.z, s: 1.05, ry: 0, c: p.g === 3 ? cR : cN}); } });
  const bk = instanceKit('nodebuoy', subs); g.add(bk);
  const vk = instanceKit('ventcone', vents.map((v, i) => ({x: v.x, y: v.y - .15, z: v.z, s: 1.1, ry: i * 1.3, c: cV}))); g.add(vk);
  const steamMats = []; let steam = null; if (vents.length && o.steam) { steam = o.steam(vents, o.wind, steamMats); g.add(steam); }
  // ---- arrows over free nodes while placing
  const ag = new THREE.ConeGeometry(2.1, 3.6, 4).rotateX(Math.PI), aIn = new THREE.ConeGeometry(2.65, 4.7, 4).rotateX(Math.PI).translate(0, -.1, 0);
  const am = new THREE.InstancedMesh(ag, new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false}), Math.max(1, all.length)), ao = new THREE.InstancedMesh(aIn, new THREE.MeshBasicMaterial({color: INK, side: THREE.BackSide, toneMapped: false}), Math.max(1, all.length));
  ao.instanceMatrix = am.instanceMatrix; add(ao, 9).visible = false; add(am, 9).visible = false;
  all.forEach((p, i) => am.setColorAt(i, p.kind ? cV : p.g === 3 ? cR : cN));
  const used = all.map(() => false), M = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), S1 = new THREE.Vector3(1.7, 1.7, 1.7), V = new THREE.Vector3();
  const want = [false, false];
  const stamp = (geo, k, per, v) => { const a = geo.attributes.aD; for (let i = k * per; i < (k + 1) * per; i++) a.setW(i, v); a.needsUpdate = true; };
  function setUsed(k, u) {
    u = !!u; if (!all[k] || used[k] === u) return; used[k] = u; const p = all[k], v = u ? 1 : 0;
    stamp(rg, k, RV, v); stamp(sg, k, SV, v);
    if (p.kind) { u ? vk.userData.hide(p.i) : vk.userData.show(p.i); if (steam) { const a = steam.geometry.attributes.aOn, n = a.count / vents.length; for (let i = p.i * n; i < (p.i + 1) * n; i++) a.setX(i, 1 - v); a.needsUpdate = true; } }
    else { stamp(gg, k, GN, v); u ? nk.userData.hide(p.i) : nk.userData.show(p.i); const b = buoyOf.get(p.i); if (b != null) u ? bk.userData.hide(b) : bk.userData.show(b); }
  }
  let last = 0;
  return {
    group: g, setNodeUsed: (i, u) => { if (i >= 0 && i < nodes.length) setUsed(i, u); }, setVentUsed: (i, u) => { if (i >= 0 && i < vents.length) setUsed(nodes.length + i, u); },
    isUsed: i => used[i], highlightNodes: on => { want[0] = !!on; }, highlightVents: on => { want[1] = !!on; },
    update(t) {
      const dt = Math.min(.1, Math.max(0, t - last)); last = t; U.t.value = t; for (const s of steamMats) s.uniforms.t.value = t;
      const h = U.hi.value; h.x += ((want[0] ? 1 : 0) - h.x) * Math.min(1, dt * 8 + .02); h.y += ((want[1] ? 1 : 0) - h.y) * Math.min(1, dt * 8 + .02);
      const vis = want[0] || want[1]; am.visible = ao.visible = vis;
      if (vis) { Q.setFromAxisAngle(UP, t * 1.6); all.forEach((p, i) => { am.setMatrixAt(i, want[p.kind] && !used[i] ? M.compose(V.set(p.x, p.top + 16 + Math.sin(t * 3.2 + p.ph) * 1.4, p.z), Q, S1) : Z); }); am.instanceMatrix.needsUpdate = true; }
    },
    dispose() { for (const x of [rg, sg, gg, ag, aIn, rm, smt, gm, am.material, ao.material]) x.dispose(); if (steam) { steam.geometry.dispose(); steam.material.dispose(); } }
  };
}
