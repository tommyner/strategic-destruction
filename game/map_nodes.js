// Metal deposit and geothermal vent markers: outcrop, one plain circle on the ground (green: metal, orange: vent), glints and surface buoys. Owned by the level agent.
import {DMath as Math} from './dmath.js'; // same bits in every browser
import * as THREE from 'three';
import {instanceKit} from './map_veg.js';

const R_OUT = 14;            // outer radius of the ring decal in metres

// grade 1..3 from the deposit's amount
export const nodeGrade = a => a >= 1.18 ? 3 : a >= .96 ? 2 : 1;

const RING_VS = `attribute vec2 aL; attribute vec4 aD; varying vec2 vL; varying vec4 vD;
void main(){ vL = aL; vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// aD: x phase, y grade, z kind (0 metal, 1 vent), w used. One plain thin circle, a little stronger while something is placed on it.
const RING_FS = `uniform vec2 hi; uniform vec3 cN, cV; varying vec2 vL; varying vec4 vD;
void main(){ float vent = step(.5, vD.z), h = mix(hi.x, hi.y, vent), r = length(vL), w = fwidth(r), half_ = max(mix(.22, .4, h), w * .8);
  float a = (1. - smoothstep(half_ - w * .5, half_ + w * .7, abs(r - 9.))) * mix(vent > .5 ? .5 : .2, .95, h) * (1. - vD.w); if (a < .01) discard; gl_FragColor = vec4(mix(cN, cV, vent), a); }`;

const GLINT_VS = `uniform float t; attribute vec4 aD; attribute float aP; varying float vA;
void main(){ float k = sin(t * 1.5 + aP * 6.283 + vD0()); vA = pow(max(k, 0.), 8.) * (1. - aD.w); vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(64., (3.2 + aD.y * .8) * vA * 900. / max(-mv.z, 1.)); }`.replace('vD0()', 'aD.x');
const GLINT_FS = `varying float vA; void main(){ vec2 q = abs(gl_PointCoord - .5) * 2.; float s = max(0., 1. - (q.x * 7. + q.y)) + max(0., 1. - (q.y * 7. + q.x)); s = min(1., s * 1.6); if (s < .05) discard; gl_FragColor = vec4(1., 1., 1., s * min(1., vA * 1.5)); }`;

// o: {nodes, vents, hAt(x,z), level, hasWater, wave, wind, colors: {node, vent, rich}, steam(vents, wind, mats) -> Points}
export function buildNodeMarkers(o) {
  const g = new THREE.Group(); g.name = 'nodeMarkers';
  const {nodes, vents, hAt, level, hasWater} = o, all = [...nodes.map((n, i) => ({...n, kind: 0, i})), ...vents.map((n, i) => ({...n, kind: 1, i}))];
  const cN = new THREE.Color(o.colors.node), cV = new THREE.Color(o.colors.vent), cR = new THREE.Color(o.colors.rich);
  const scr = c => c.clone().convertLinearToSRGB(); // these shaders write screen colours directly
  const U = {t: {value: 0}, hi: {value: new THREE.Vector2()}, cN: {value: scr(new THREE.Color(0x5fe07a))}, cV: {value: scr(cV)}};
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
  // ---- glints on the metal
  const GN = 4, gp = [], gd = [], ga = [];
  nodes.forEach((n, i) => { const p = all[i]; for (let k = 0; k < GN; k++) { const a = k * 1.9 + i, r = .6 + (k % 3) * .9; gp.push(p.x + Math.cos(a) * r, p.top + (p.sub ? 4.6 : 3.4 - k * .5) * (.85 + p.g * .1), p.z + Math.sin(a) * r); gd.push(p.ph, p.g, 0, 0); ga.push((k * .27 + i * .13) % 1); } });
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', f(gp, 3)); gg.setAttribute('aD', f(gd, 4)); gg.setAttribute('aP', f(ga, 1));
  const gm = new THREE.ShaderMaterial({uniforms: U, vertexShader: GLINT_VS, fragmentShader: GLINT_FS, transparent: true, depthWrite: false});
  const add = (m, order) => { m.frustumCulled = false; m.renderOrder = order; g.add(m); return m; };
  if (all.length) { add(new THREE.Mesh(rg, rm), 5); }
  if (nodes.length) add(new THREE.Points(gg, gm), 8);
  // ---- solid models
  const rock = new THREE.Color(o.colors.rock ?? 0x7d7a72); // the outcrop is made of the rock of the map
  const nk = instanceKit('nodeore', nodes.map((n, i) => ({x: n.x, y: n.y - .35, z: n.z, s: [.86, 1.06, 1.3][all[i].g - 1], ry: i * 1.7, c: rock.clone().multiplyScalar(.82 + (i * .37 % 1) * .2)}))); g.add(nk);
  const subs = [], buoyOf = new Map(); all.forEach(p => { if (p.sub && !p.kind) { buoyOf.set(p.i, subs.length); subs.push({x: p.x, y: level, z: p.z, s: 1.05, ry: 0, c: p.g === 3 ? cR : cN}); } });
  const bk = instanceKit('nodebuoy', subs); g.add(bk);
  const vk = instanceKit('ventcone', vents.map((v, i) => ({x: v.x, y: v.y - .15, z: v.z, s: 1.1, ry: i * 1.3, c: cV}))); g.add(vk);
  const steamMats = []; let steam = null; if (vents.length && o.steam) { steam = o.steam(vents, o.wind, steamMats); g.add(steam); }
  const used = all.map(() => false);
  const want = [false, false];
  const stamp = (geo, k, per, v) => { const a = geo.attributes.aD; for (let i = k * per; i < (k + 1) * per; i++) a.setW(i, v); a.needsUpdate = true; };
  function setUsed(k, u) {
    u = !!u; if (!all[k] || used[k] === u) return; used[k] = u; const p = all[k], v = u ? 1 : 0;
    stamp(rg, k, RV, v);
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
    },
    dispose() { for (const x of [rg, gg, rm, gm]) x.dispose(); if (steam) { steam.geometry.dispose(); steam.material.dispose(); } }
  };
}
