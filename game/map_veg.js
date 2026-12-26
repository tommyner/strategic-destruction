// Vegetation and prop kits (trees, bushes, grass, rocks, crystals, props) as instanced meshes. Owned by the level agent.
import * as THREE from 'three';
import {mergeGeometries, mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {vegMaterial, vegOutline} from './map_shaders.js';
import {rng} from './map_noise.js';

const M4 = THREE.Matrix4, V3 = THREE.Vector3, Q = THREE.Quaternion, E = THREE.Euler;
const tmpC = new THREE.Color();
// prepare a geometry piece: transform, vertex colour (optionally graded by height), non-indexed
function piece(geo, col, {x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, shade = 0, top = null, topK = .5} = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.applyMatrix4(new M4().compose(new V3(x, y, z), new Q().setFromEuler(new E(rx, ry, rz)), new V3(sx, sy, sz)));
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), base = new THREE.Color(col), tc = top != null ? new THREE.Color(top) : null;
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y;
  for (let i = 0; i < p.count; i++) {
    tmpC.copy(base);
    if (shade) tmpC.multiplyScalar(1 - shade + shade * 2 * ((p.getY(i) - y0) / (y1 - y0 || 1)));
    if (tc && n.getY(i) > topK) tmpC.copy(tc);
    c[i * 3] = tmpC.r; c[i * 3 + 1] = tmpC.g; c[i * 3 + 2] = tmpC.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
// organic blob: jittered icosphere with smooth normals
function blob(r, detail = 1, jit = .18, seed = 1, sy = 1) {
  let g = new THREE.IcosahedronGeometry(r, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g); const p = g.attributes.position, R = rng(seed);
  const off = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3);
    if (!off.has(key)) off.set(key, 1 + (R() - .5) * 2 * jit);
    const k = off.get(key); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * sy, p.getZ(i) * k);
  }
  g.computeVertexNormals(); return g;
}
const cyl = (a, b, h, s = 7) => new THREE.CylinderGeometry(a, b, h, s, 1);
const cone = (r, h, s = 9) => new THREE.ConeGeometry(r, h, s, 1);
const merge = list => { const g = mergeGeometries(list); g.computeBoundingSphere(); return g; };
// leaf strip folded into a V, drooping along +x
function frond(len, wid, droop, segs = 6) {
  const pos = [];
  const pt = (t, side) => { const x = t * len, y = -droop * t * t, w = wid * Math.sin(Math.PI * Math.min(1, t * 1.1 + .05)) * (side ? 1 : -1); return [x, y + Math.abs(w) * .25, w]; };
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs, a = pt(t0, 0), b = pt(t1, 0), c = pt(t0, 1), d = pt(t1, 1), m0 = [t0 * len, -droop * t0 * t0, 0], m1 = [t1 * len, -droop * t1 * t1, 0];
    pos.push(...m0, ...a, ...b, ...m0, ...b, ...m1, ...m0, ...m1, ...d, ...m0, ...d, ...c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// thin blade triangle (grass, reeds)
function blades(n, h, w, spread, seed, lean = .3) {
  const pos = [], R = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, r = R() * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, hh = h * (.6 + R() * .6), la = R() * Math.PI * 2, lx = Math.cos(la) * lean * hh, lz = Math.sin(la) * lean * hh;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    pos.push(x - px, 0, z - pz, x + px, 0, z + pz, x + lx, hh, z + lz);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * .3, 1, nn.getZ(i) * .3); g.normalizeNormals();
  return g;
}

// Each kit: parts [{geo, kind:'toon'|'soft'|'glow', tint?, outline?, color?}], sway, shadow
const kits = {};
function kit(name, f) { Object.defineProperty(kits, name, {get() { const v = f(); Object.defineProperty(kits, name, {value: v}); return v; }, configurable: true}); }
const TRUNK = 0x7a5232, DTRUNK = 0x5e4630;
kit('broadleaf', () => ({sway: .012, parts: [
  {geo: merge([piece(cyl(.32, .55, 4.4), TRUNK, {y: 2.2}), piece(cyl(.12, .2, 2), TRUNK, {x: .7, y: 3.6, rz: -.7})]), outline: true},
  {geo: merge([piece(blob(2.6, 1, .16, 3), 0xffffff, {y: 5.6, sy: .85, shade: .25}), piece(blob(1.9, 1, .2, 4), 0xffffff, {x: 1.5, y: 4.7, z: .6, shade: .25}), piece(blob(1.8, 1, .2, 5), 0xffffff, {x: -1.3, y: 4.9, z: -.7, shade: .25})]), tint: true, outline: true}]}));
kit('round', () => ({sway: .012, parts: [
  {geo: piece(cyl(.28, .45, 3.4), TRUNK, {y: 1.7}), outline: true},
  {geo: piece(blob(2.2, 1, .12, 9), 0xffffff, {y: 4.6, sy: 1.15, shade: .3}), tint: true, outline: true}]}));
kit('pine', () => ({sway: .01, parts: [
  {geo: piece(cyl(.22, .38, 2.6), DTRUNK, {y: 1.3}), outline: true},
  {geo: merge([piece(cone(2.5, 3.4), 0xffffff, {y: 3.4, shade: .3}), piece(cone(2, 3), 0xffffff, {y: 5.1, shade: .3}), piece(cone(1.4, 2.6), 0xffffff, {y: 6.7, shade: .3})]), tint: true, outline: true}]}));
kit('snowpine', () => ({sway: .008, parts: [
  {geo: piece(cyl(.22, .38, 2.6), DTRUNK, {y: 1.3}), outline: true},
  {geo: merge([piece(cone(2.5, 3.4), 0x2f5d48, {y: 3.4, top: 0xf2f7fb, topK: .55}), piece(cone(2, 3), 0x2f5d48, {y: 5.1, top: 0xf2f7fb, topK: .55}), piece(cone(1.4, 2.6), 0x34664f, {y: 6.7, top: 0xf2f7fb, topK: .5})]), outline: true}]}));
kit('palm', () => {
  const tr = [], fr = [], R = rng(11); let x = 0, y = 0, ang = 0;
  for (let i = 0; i < 7; i++) { const l = 1.25; ang += .07; const g = piece(cyl(.26 - i * .012, .32 - i * .012, l + .1, 7), i % 2 ? 0x9b7a4e : 0x8a6a42, {x: x + Math.sin(ang) * l / 2, y: y + Math.cos(ang) * l / 2, rz: -ang}); tr.push(g); x += Math.sin(ang) * l; y += Math.cos(ang) * l; }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + R() * .3; fr.push(piece(frond(4.2 + R(), .75, 1.6 + R() * .6), 0xffffff, {x, y, ry: a, rz: .25, shade: .2})); }
  const nuts = merge([0, 1, 2].map(i => piece(new THREE.SphereGeometry(.28, 7, 5), 0x6b4a22, {x: x + Math.cos(i * 2.1) * .35, y: y - .35, z: Math.sin(i * 2.1) * .35})));
  return {sway: .018, parts: [{geo: merge([...tr, nuts]), outline: true}, {geo: merge(fr), kind: 'soft', tint: true}]};
});
kit('jungle', () => {
  const R = rng(21), roots = [], vines = [];
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4; roots.push(piece(cone(.9, 2.6, 4), 0x6b5236, {x: Math.cos(a) * .55, y: 1.1, z: Math.sin(a) * .55, sx: .25, ry: -a})); }
  for (let i = 0; i < 6; i++) { const a = R() * 6.28, r = 1.5 + R() * 2.2; vines.push(piece(cyl(.05, .05, 3 + R() * 3, 4), 0x3d7a2e, {x: Math.cos(a) * r, y: 8.8 - 2.5, z: Math.sin(a) * r})); }
  return {sway: .006, parts: [
    {geo: merge([piece(cyl(.42, .7, 10, 8), 0x6e5a40, {y: 5}), ...roots, piece(cyl(.15, .25, 3), 0x6e5a40, {x: 1.1, y: 8.6, rz: -.9})]), outline: true},
    {geo: merge([piece(blob(3.6, 1, .2, 22, .5), 0xffffff, {y: 10.2, shade: .3}), piece(blob(2.7, 1, .22, 23, .55), 0xffffff, {x: 2.6, y: 9.4, z: 1, shade: .3}), piece(blob(2.5, 1, .22, 24, .55), 0xffffff, {x: -2.3, y: 9.6, z: -1.2, shade: .3})]), tint: true, outline: true},
    {geo: merge(vines), kind: 'soft'}]};
});
kit('fern', () => { const R = rng(31), f = []; for (let i = 0; i < 7; i++) f.push(piece(frond(2 + R() * .8, .45, .9), 0xffffff, {y: .3, ry: i / 7 * 6.28 + R() * .4, rz: .7 + R() * .3, shade: .25})); return {sway: .03, parts: [{geo: merge(f), kind: 'soft', tint: true}]}; });
kit('dead', () => ({sway: .004, parts: [{geo: merge([
  piece(cyl(.18, .45, 6, 6), 0xffffff, {y: 3}), piece(cyl(.06, .16, 2.6, 5), 0xffffff, {x: .8, y: 4.4, rz: -.75}), piece(cyl(.05, .14, 2.2, 5), 0xffffff, {x: -.7, y: 3.8, z: .2, rz: .8}),
  piece(cyl(.04, .1, 1.6, 5), 0xffffff, {x: .1, y: 5.6, z: -.5, rx: -.6}), piece(cyl(.03, .07, 1.2, 4), 0xffffff, {x: 1.5, y: 5.5, rz: -.3})]), tint: true, outline: true}]}));
kit('cypress', () => {
  const R = rng(41), moss = [];
  for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = .8 + R() * 1.6; moss.push(piece(cyl(.08, .02, 1.8 + R() * 1.6, 3), 0x8f9a6a, {x: Math.cos(a) * r, y: 5.2 - .9, z: Math.sin(a) * r})); }
  const roots = []; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; roots.push(piece(cyl(.08, .2, 1.8, 5), 0x5a4a38, {x: Math.cos(a) * .6, y: .5, z: Math.sin(a) * .6, rx: Math.sin(a) * .7, rz: -Math.cos(a) * .7})); }
  return {sway: .006, parts: [
    {geo: merge([piece(cyl(.25, .85, 5.5, 7), 0x5a4a38, {y: 2.7}), ...roots]), outline: true},
    {geo: merge([piece(blob(2.2, 1, .25, 42, .55), 0xffffff, {y: 5.8, shade: .3}), piece(blob(1.5, 1, .25, 43, .6), 0xffffff, {x: 1.2, y: 5.2, shade: .3})]), tint: true, outline: true},
    {geo: merge(moss), kind: 'soft'}]};
});
kit('acacia', () => ({sway: .006, parts: [
  {geo: merge([piece(cyl(.2, .35, 4, 6), 0x6a4e34, {y: 2}), piece(cyl(.12, .2, 2.8, 5), 0x6a4e34, {x: .9, y: 4.6, rz: -.6}), piece(cyl(.12, .2, 2.6, 5), 0x6a4e34, {x: -.8, y: 4.5, rz: .6})]), outline: true},
  {geo: merge([piece(blob(3.4, 1, .18, 51, .3), 0xffffff, {y: 6, shade: .25}), piece(blob(2.2, 1, .2, 52, .35), 0xffffff, {x: 2, y: 5.7, z: .8, shade: .25})]), tint: true, outline: true}]}));
kit('cactus', () => ({sway: 0, parts: [{geo: merge([
  piece(new THREE.CapsuleGeometry(.55, 4.2, 4, 8), 0xffffff, {y: 2.6}), piece(new THREE.CapsuleGeometry(.36, 1.4, 4, 7), 0xffffff, {x: .95, y: 2.8}), piece(new THREE.CapsuleGeometry(.3, .9, 4, 7), 0xffffff, {x: .55, y: 2.15, rz: 1.57}),
  piece(new THREE.CapsuleGeometry(.32, 1.1, 4, 7), 0xffffff, {x: -.85, y: 3.5}), piece(new THREE.CapsuleGeometry(.26, .6, 4, 7), 0xffffff, {x: -.5, y: 3, rz: 1.57})]), tint: true, outline: true}]}));
kit('bush', () => ({sway: .02, parts: [{geo: merge([piece(blob(1.2, 1, .2, 61, .8), 0xffffff, {y: .7, shade: .3}), piece(blob(.9, 1, .2, 62, .8), 0xffffff, {x: .9, y: .5, z: .3, shade: .3}), piece(blob(.85, 1, .2, 63, .8), 0xffffff, {x: -.7, y: .5, z: -.4, shade: .3})]), tint: true, outline: true}]}));
kit('grass', () => ({sway: .09, shadow: false, parts: [{geo: piece(blades(7, 1.1, .09, .5, 71), 0xffffff, {shade: .35}), kind: 'soft', tint: true}]}));
kit('reeds', () => {
  const R = rng(81), heads = [];
  for (let i = 0; i < 4; i++) heads.push(piece(new THREE.CapsuleGeometry(.09, .4, 2, 5), 0x6a4426, {x: (R() - .5) * .8, y: 2 + R() * .5, z: (R() - .5) * .8}));
  return {sway: .05, shadow: false, parts: [{geo: piece(blades(10, 2.4, .07, .5, 82, .12), 0xffffff, {shade: .3}), kind: 'soft', tint: true}, {geo: merge(heads), kind: 'soft'}]};
});
kit('rock', () => ({sway: 0, parts: [{geo: piece(blob(1.4, 1, .32, 91, .7), 0xffffff, {y: .4, shade: .2}), tint: true, outline: true}]}));
kit('boulder', () => ({sway: 0, parts: [{geo: merge([piece(blob(2.2, 1, .3, 92, .75), 0xffffff, {y: .8, shade: .2}), piece(blob(1.3, 1, .3, 93, .7), 0xffffff, {x: 2, y: .4, z: .8, shade: .2})]), tint: true, outline: true}]}));
kit('spire', () => ({sway: 0, parts: [{geo: merge([piece(cone(1.6, 9, 6), 0xffffff, {y: 4.2, shade: .3}), piece(cone(1, 5, 6), 0xffffff, {x: 1.5, y: 2.3, rz: -.15, shade: .3}), piece(cone(.8, 4, 5), 0xffffff, {x: -1.2, y: 1.8, z: .5, rz: .2, shade: .3})]), tint: true, outline: true}]}));
kit('basalt', () => { const R = rng(95), c = []; for (let i = 0; i < 7; i++) { const a = R() * 6.28, r = R() * 1.6, h = 1.5 + R() * 4; c.push(piece(cyl(.6, .6, h, 6), 0xffffff, {x: Math.cos(a) * r, y: h / 2, z: Math.sin(a) * r, shade: .25})); } return {sway: 0, parts: [{geo: merge(c), tint: true, outline: true}]}; });
kit('crystal', () => {
  const R = rng(101), sh = [], core = [];
  for (let i = 0; i < 6; i++) {
    const a = R() * 6.28, tilt = R() * .6, h = 2.5 + R() * 4.5, r = .4 + R() * .5, x = Math.cos(a) * R() * .9, z = Math.sin(a) * R() * .9;
    const g = merge([piece(cyl(r, r, h, 6), 0xffffff, {y: h / 2, shade: .3}), piece(cone(r, r * 2, 6), 0xffffff, {y: h + r, shade: .3})]);
    sh.push(piece(g, 0xffffff, {x, z, rx: Math.sin(a) * tilt, rz: -Math.cos(a) * tilt}));
    if (i < 3) core.push(piece(cyl(r * .35, r * .35, h * .7, 5), 0xffffff, {x, y: h * .4, z, rx: Math.sin(a) * tilt, rz: -Math.cos(a) * tilt}));
  }
  return {sway: 0, parts: [{geo: merge(sh), tint: true, outline: true}, {geo: merge(core), kind: 'glow', color: 0xffffff, tint: true}]};
});
kit('alien', () => {
  const R = rng(111), st = [], bulbs = []; let x = 0, y = 0, a = 0;
  for (let i = 0; i < 6; i++) { a += .12; const l = 1.3; st.push(piece(cyl(.3 - i * .02, .38 - i * .02, l + .1, 7), 0x5b3d7a, {x: x + Math.sin(a) * l / 2, y: y + Math.cos(a) * l / 2, rz: -a})); x += Math.sin(a) * l; y += Math.cos(a) * l; }
  const capG = new THREE.SphereGeometry(2.8, 14, 8, 0, Math.PI * 2, 0, Math.PI * .5);
  for (let i = 0; i < 7; i++) { const b = i / 7 * 6.28; bulbs.push(piece(new THREE.SphereGeometry(.32, 7, 5), 0xffffff, {x: x + Math.cos(b) * 2.3, y: y - .9 - R() * .6, z: Math.sin(b) * 2.3})); }
  return {sway: .01, parts: [{geo: merge(st), outline: true}, {geo: merge([piece(capG, 0xffffff, {x, y: y - .2, sy: .6, shade: .35}), piece(cyl(2.7, 2.2, .5, 14), 0xffffff, {x, y: y - .3, shade: .1})]), tint: true, outline: true}, {geo: merge(bulbs), kind: 'glow', color: 0xffffff, tint: true}]};
});
kit('tube', () => { const R = rng(121), t = [], tips = []; for (let i = 0; i < 5; i++) { const a = R() * 6.28, r = R() * 1.2, h = 2 + R() * 4; t.push(piece(cyl(.35, .5, h, 7), 0xffffff, {x: Math.cos(a) * r, y: h / 2, z: Math.sin(a) * r, shade: .3})); tips.push(piece(new THREE.SphereGeometry(.38, 7, 5), 0xffffff, {x: Math.cos(a) * r, y: h + .1, z: Math.sin(a) * r})); } return {sway: .02, parts: [{geo: merge(t), tint: true, outline: true}, {geo: merge(tips), kind: 'glow', color: 0xffffff, tint: true}]}; });
kit('coral', () => ({sway: 0, shadow: false, parts: [{geo: merge([piece(blob(1.1, 1, .35, 131, .8), 0xffffff, {y: .4}), piece(cyl(.2, .3, 1.6, 6), 0xffffff, {x: .8, y: .8}), piece(blob(.7, 1, .35, 132), 0xffffff, {x: -.8, y: .3})]), tint: true}]}));
kit('lily', () => ({sway: 0, shadow: false, parts: [{geo: merge([piece(new THREE.CircleGeometry(1, 9, .3, 5.8).rotateX(-Math.PI / 2), 0x4f8a3a, {y: .08}), piece(new THREE.CircleGeometry(.6, 8, .3, 5.8).rotateX(-Math.PI / 2), 0x5f9a44, {x: 1.4, y: .07, z: .6, ry: 2}), piece(new THREE.SphereGeometry(.2, 6, 4), 0xf4a0c0, {x: .2, y: .2})]), kind: 'soft'}]}));
kit('floe', () => ({sway: 0, parts: [{geo: piece(blob(4, 1, .25, 141, .14), 0xffffff, {y: .1, top: 0xf6fbff, topK: .6}), tint: true, outline: true}]}));
kit('berg', () => ({sway: 0, parts: [{geo: merge([piece(blob(4, 1, .35, 151, 1.2), 0xffffff, {y: 1.5, shade: .25}), piece(blob(2.6, 1, .3, 152, 1.6), 0xffffff, {x: 2, y: 3.5, z: .5, shade: .25})]), tint: true, outline: true}]}));
kit('pillar', () => ({sway: 0, parts: [{geo: merge([piece(cyl(1, 1.1, 5, 10), 0xffffff, {y: 2.5, shade: .2}), piece(new THREE.BoxGeometry(2.6, .6, 2.6), 0xffffff, {y: .3}), piece(cyl(1.2, 1, .6, 10), 0xffffff, {y: 5.2}),
  piece(cyl(1, 1, 2.4, 10), 0xffffff, {x: 2.6, y: .9, rz: 1.57, rx: .3, shade: .2})]), tint: true, outline: true}]}));
kit('pylon', () => {
  const legs = [], bars = [], lights = [];
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + .785; legs.push(piece(cyl(.14, .22, 12, 5), 0xffffff, {x: Math.cos(a) * 1.1, y: 6, z: Math.sin(a) * 1.1, rx: -Math.sin(a) * .09, rz: Math.cos(a) * .09})); }
  for (let k = 0; k < 4; k++) bars.push(piece(cyl(1.25 - k * .17, 1.25 - k * .17, .25, 4), 0xffffff, {y: 2 + k * 3, ry: .785}));
  lights.push(piece(new THREE.SphereGeometry(.35, 8, 6), 0xff4030, {y: 12.4}));
  return {sway: 0, parts: [{geo: merge([...legs, ...bars, piece(cyl(.1, .1, 3, 5), 0xffffff, {y: 13})]), tint: true, outline: true}, {geo: merge(lights), kind: 'glow', color: 0xff5a3a}]};
});
kit('tank', () => ({sway: 0, parts: [{geo: merge([piece(cyl(3, 3, 5, 18), 0xffffff, {y: 2.5, shade: .15}), piece(new THREE.SphereGeometry(3, 18, 6, 0, 6.28, 0, 1.2), 0xffffff, {y: 5}), piece(cyl(3.05, 3.05, .3, 18), 0x6a7480, {y: 1.6}), piece(cyl(3.05, 3.05, .3, 18), 0x6a7480, {y: 3.6}),
  piece(cyl(.35, .35, 6, 6), 0x59626c, {x: 3.4, y: 3, z: 0})]), tint: true, outline: true}]}));
kit('scrap', () => ({sway: 0, parts: [{geo: merge([piece(new THREE.BoxGeometry(3, .5, 1.6), 0xffffff, {y: .4, ry: .3, rz: .2}), piece(cyl(.5, .5, 3.4, 8), 0xffffff, {x: 1, y: .6, z: 1.4, rz: 1.57, ry: 1}), piece(new THREE.BoxGeometry(1.2, 1.2, 1.2), 0xffffff, {x: -1.5, y: .6, z: -.6, ry: .7})]), tint: true, outline: true}]}));
kit('ore', () => { const R = rng(171), c = []; for (let i = 0; i < 6; i++) { const a = R() * 6.28, r = 1.6 + R() * 2.4; c.push(piece(new THREE.OctahedronGeometry(.6 + R() * .6, 0), 0xffffff, {x: Math.cos(a) * r, y: .4, z: Math.sin(a) * r, sy: 1.6, rx: R(), rz: R(), shade: .3})); } return {sway: 0, parts: [{geo: merge(c), tint: true, outline: true}]}; });
kit('mushroom', () => ({sway: .005, parts: [{geo: piece(cyl(.4, .7, 4.5, 8), 0xe8dcc8, {y: 2.2}), outline: true}, {geo: piece(new THREE.SphereGeometry(2.6, 14, 7, 0, 6.28, 0, 1.4), 0xffffff, {y: 3.6, sy: .55, shade: .3}), tint: true, outline: true}]}));
kit('heather', () => ({sway: .02, shadow: false, parts: [{geo: merge([piece(blob(.8, 1, .3, 181, .6), 0xffffff, {y: .35, shade: .3}), piece(blob(.6, 1, .3, 182, .6), 0xffffff, {x: .7, y: .3, shade: .3})]), tint: true}]}));
// metal deposit: dark rock base, faceted bright steel shards, glowing seams (tinted per map)
const shard = (r, h, o) => { const g = merge([piece(new THREE.CylinderGeometry(r * .8, r, h, 5, 1).toNonIndexed(), 0xffffff, {y: h / 2, shade: .22}), piece(new THREE.ConeGeometry(r * .8, r * 1.1, 5, 1).toNonIndexed(), 0xffffff, {y: h + r * .55})]); g.computeVertexNormals(); return piece(g, o.col ?? 0xdfe9f4, {...o, shade: .18}); };
kit('nodeore', () => {
  const base = [], sh = [], glow = [], R = rng(301);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + R() * .3, r = 3.1 + R() * 1.1; base.push(piece(blob(1.25 + R() * .5, 1, .3, 310 + i, .6), 0x4b525d, {x: Math.cos(a) * r, y: .35, z: Math.sin(a) * r, shade: .25})); }
  base.push(piece(blob(3.4, 1, .16, 330, .32), 0x596170, {y: .3, shade: .25}));
  for (const [x, z, r, h, rx, rz] of [[0, 0, 1.15, 3.2, .06, -.05], [1.7, .6, .85, 2.1, .16, -.42], [-1.5, 1, .8, 2.3, .34, .36], [-.5, -1.8, .9, 1.9, -.46, .1], [1.5, -1.5, .6, 1.4, -.4, -.4], [-2.4, -.7, .55, 1.1, -.1, .6], [.4, 2.3, .6, 1.3, .55, -.05]]) sh.push(shard(r, h, {x, y: .5, z, rx, rz, ry: R() * 6}));
  for (const [x, z, r, h, rx, rz] of [[.95, 1.3, .34, 1.9, .3, -.3], [-1.15, -.5, .36, 2.3, -.12, .3], [.9, -.75, .3, 2.2, -.3, -.2], [-2.3, 1.9, .26, 1, .4, .5], [2.7, -.4, .28, 1.1, 0, -.6]]) glow.push(shard(r, h, {x, y: .6, z, rx, rz, col: 0xffffff}));
  return {sway: 0, parts: [{geo: merge(base), outline: true}, {geo: merge(sh), outline: true}, {geo: merge(glow), kind: 'glow', color: 0xffffff, tint: true}]};
});
// surface buoy that marks a deposit on the sea floor
kit('nodebuoy', () => ({sway: 0, parts: [
  {geo: merge([piece(cyl(1.5, 1.9, 1.1, 14), 0xf2a63a, {y: .35}), piece(cyl(1.95, 1.7, .5, 14), 0x3a424e, {y: -.3}), piece(cyl(.75, 1.35, 1.2, 14), 0xf4f7fa, {y: 1.4}), piece(cyl(.14, .14, 2.6, 6), 0x3a424e, {y: 3}), piece(cyl(.62, .62, .18, 10), 0x3a424e, {y: 4.1})]), outline: true},
  {geo: piece(new THREE.SphereGeometry(.62, 10, 8), 0xffffff, {y: 4.75}), kind: 'glow', color: 0xffffff, tint: true}]}));
// geothermal vent: low cracked cone with a glowing throat
kit('ventcone', () => {
  const R = rng(341), c = [], gl = [];
  c.push(piece(new THREE.CylinderGeometry(2.5, 5, 1.8, 16, 1, true), 0x51474a, {y: .7, shade: .2}), piece(new THREE.CylinderGeometry(2.5, 1.7, .9, 16, 1, true).scale(-1, 1, 1), 0x2e2628, {y: 1.15}));
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + R() * .3, r = 4.3 + R() * .9; c.push(piece(blob(.9 + R() * .6, 1, .3, 350 + i, .75), i % 2 ? 0x5d5254 : 0x463c3e, {x: Math.cos(a) * r, y: .3, z: Math.sin(a) * r, shade: .2})); }
  gl.push(piece(new THREE.CircleGeometry(2.2, 16).rotateX(-Math.PI / 2), 0xffffff, {y: 1.05}));
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .5; gl.push(piece(new THREE.BoxGeometry(2.9, .16, .3), 0xffffff, {x: Math.cos(a) * 3.55, y: .98, z: Math.sin(a) * 3.55, ry: -a, rz: 0, sy: 1}).applyMatrix4(new M4())); }
  // tilt the cracks onto the cone slope
  for (let i = 1; i < gl.length; i++) { const p = gl[i].attributes.position; for (let k = 0; k < p.count; k++) { const rr = Math.hypot(p.getX(k), p.getZ(k)); p.setY(k, p.getY(k) - .98 + 1.68 - (rr - 2.5) * .72); } }
  return {sway: 0, parts: [{geo: merge(c), outline: true}, {geo: merge(gl), kind: 'glow', color: 0xffffff, tint: true}]};
});
export const KITS = Object.keys(kits);
export {piece, blob, cyl, cone, merge, kit, blades, frond};
export const kitEmit = name => kits[name]?.emit; // where smoke leaves a prop // for map_landmarks.js

const ZERO = new M4().makeScale(0, 0, 0);
// Build instanced meshes for a list of placements of one kit. pts: [{x,y,z,s,ry,c(THREE.Color)?}]
// The group carries userData.hide(i) / show(i) / tint(i, colour), i = index in pts.
// all solid parts of a kit as one mesh (aT marks what takes the plant's own colour), and one ink shell around them: fewer draw calls, also for shadows
const fusedKits = new WeakMap();
function fused(K) {
  let f = fusedKits.get(K); if (f) return f;
  const body = K.parts.filter(p => p.kind !== 'glow'), ink = body.filter(p => p.outline); f = K.parts.filter(p => p.kind === 'glow');
  if (body.length) { const geo = merge(body.map(p => { const g = p.geo.clone(); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(p.tint ? 1 : 0), 1)); return g; }));
    f = [{geo, kind: body.some(p => p.kind === 'soft') ? 'soft' : 'toon', tint: body.some(p => p.tint), ink: ink.length ? outlineGeo(ink.length === 1 ? ink[0].geo : merge(ink.map(p => p.geo))) : null}, ...f]; }
  fusedKits.set(K, f); return f;
}
export function instanceKit(name, pts, {shadow = true, cull = false, out = false} = {}) {
  const K = kits[name], g = new THREE.Group(); g.name = 'veg:' + name;
  g.userData = {hide() {}, show() {}, tint() {}};
  if (!K || !pts.length) return g;
  const n = pts.length, m = new M4(), q = new Q(), s = new V3(), p = new V3(), up = new V3(0, 1, 0), tinted = [];
  let shared = null, sphere = null;
  const compose = i => { const o = pts[i]; q.setFromAxisAngle(up, o.ry); if (o.tilt) q.multiply(new Q().setFromEuler(new E(o.tilt[0], 0, o.tilt[1]))); const vs = o.s * (o.vs ?? 1); s.set(vs, vs * (o.sy ?? 1), vs); p.set(o.x, o.y, o.z); return m.compose(p, q, s); };
  if (cull) { const b = new THREE.Box3(); let ms = 1; for (const o of pts) { b.expandByPoint(p.set(o.x, o.y, o.z)); ms = Math.max(ms, o.s * (o.vs ?? 1) * (o.sy ?? 1)); } sphere = b.getBoundingSphere(new THREE.Sphere()); sphere.radius += 20 * ms; }
  const place = im => { if (sphere) { im.boundingSphere = sphere; im.frustumCulled = true; } else im.frustumCulled = false; g.add(im); };
  for (const part of fused(K)) {
    const kind = part.kind || 'toon', mat = vegMaterial(kind, K.sway, part.color ?? 0xffffff, out);
    const im = new THREE.InstancedMesh(part.geo, mat, n);
    if (!shared) { for (let i = 0; i < n; i++) im.setMatrixAt(i, compose(i)); shared = im.instanceMatrix; } else im.instanceMatrix = shared;
    if (part.tint) { for (let i = 0; i < n; i++) im.setColorAt(i, pts[i].c || tmpC.set(0xffffff)); im.instanceColor.needsUpdate = true; tinted.push(im); }
    im.castShadow = K.shadow !== false && shadow && kind !== 'glow'; im.receiveShadow = kind !== 'glow';
    place(im);
    if (part.ink) { const ol = new THREE.InstancedMesh(part.ink, vegOutline(K.sway, .07, out), n); ol.userData.outline = true; ol.instanceMatrix = shared; place(ol); }
  }
  g.userData = {
    hide(i) { ZERO.toArray(shared.array, i * 16); shared.needsUpdate = true; },
    show(i) { compose(i).toArray(shared.array, i * 16); shared.needsUpdate = true; },
    tint(i, c) { for (const im of tinted) { im.setColorAt(i, tmpC.set(c)); im.instanceColor.needsUpdate = true; } }
  };
  return g;
}
// Same, split into square tiles so off-screen parts are skipped. refs[i] = {g, k} finds instance k of tile group g for point i.
export function tiledKit(name, pts, tile, opts = {}) {
  const g = new THREE.Group(), refs = new Array(pts.length), cells = new Map(); g.name = 'veg:' + name;
  const one = pts.length < 90;
  pts.forEach((o, i) => { const k = one ? '0' : Math.floor(o.x / tile) + ',' + Math.floor(o.z / tile); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  for (const ids of cells.values()) { const t = instanceKit(name, ids.map(i => pts[i]), {...opts, cull: true}); ids.forEach((i, k) => { refs[i] = {g: t, k}; }); g.add(t); }
  return {group: g, refs};
}
const olCache = new WeakMap();
function outlineGeo(geo) {
  let g = olCache.get(geo);
  if (!g) { g = new THREE.BufferGeometry(); g.setAttribute('position', geo.getAttribute('position').clone()); g = mergeVertices(g, 1e-3); g.computeVertexNormals(); olCache.set(geo, g); }
  return g;
}
