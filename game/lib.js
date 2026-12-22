// Shared helpers: cel (toon) materials, outlines, smooth lofted shapes.
import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

export const grad = (() => {
  const t = new THREE.DataTexture(new Uint8Array([70, 150, 215, 255]), 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();

const soft = (() => {
  const t = new THREE.DataTexture(new Uint8Array([205, 255]), 2, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const mats = new Map();
export function toonSoft(color, extra = {}) {
  const k = 's' + color + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshToonMaterial({color, gradientMap: soft, ...extra}));
  return mats.get(k);
}
export function toon(color, extra = {}) {
  const k = color + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshToonMaterial({color, gradientMap: grad, ...extra}));
  return mats.get(k);
}
export function glow(color) {
  const k = 'g' + color;
  if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({color, toneMapped: false}));
  return mats.get(k);
}
export const glass = (c = 0x9fd8ff) => toon(c, {transparent: true, opacity: .85});

export const outlineMat = new THREE.ShaderMaterial({
  uniforms: {t: {value: .055}, c: {value: new THREE.Color(0x14161b)}},
  vertexShader: 'uniform float t;void main(){vec4 w=vec4(position+normal*t,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*w;}',
  fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}',
  side: THREE.BackSide
});
const olCache = new WeakMap();
export function outlineGeo(geo) {
  let g = olCache.get(geo);
  if (!g) {
    g = new THREE.BufferGeometry();
    g.setAttribute('position', geo.getAttribute('position').clone());
    if (geo.index) g.setIndex(geo.index.clone());
    g = mergeVertices(g, 1e-3); g.computeVertexNormals(); olCache.set(geo, g);
  }
  return g;
}

// add a part: mesh + outline child
export function P(par, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, ol = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true;
  if (ol && !mat.isMeshBasicMaterial && !mat.transparent) m.add(new THREE.Mesh(outlineGeo(geo), outlineMat));
  par.add(m); return m;
}
export const G = () => new THREE.Group();

// Smooth loft along +z. Stations: {z,w,h,y=0,n=2.4,tb=0}
// n: superellipse exponent (2 = oval, 4 = rounded box). tb: narrows the bottom into a V (ship hulls).
export function loft(st, seg = 28) {
  const pos = [], idx = [], rows = st.length;
  for (const s of st) {
    const n = s.n ?? 2.4, y0 = s.y ?? 0, tb = s.tb ?? 0, tt = s.tt ?? 0;
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2, c = Math.cos(a), si = Math.sin(a);
      let x = Math.sign(c) * Math.abs(c) ** (2 / n) * s.w / 2;
      const yy = Math.sign(si) * Math.abs(si) ** (2 / n) * s.h / 2;
      if (yy < 0 && tb) x *= 1 - tb * (-yy / (s.h / 2));
      if (yy > 0 && tt) x *= 1 - tt * (yy / (s.h / 2));
      pos.push(x, y0 + yy, s.z);
    }
  }
  for (let r = 0; r < rows - 1; r++) for (let i = 0; i < seg; i++) {
    const a = r * seg + i, b = r * seg + (i + 1) % seg, c = (r + 1) * seg + i, d = (r + 1) * seg + (i + 1) % seg;
    idx.push(a, b, c, b, d, c);
  }
  const c0 = pos.length / 3, f = st[0], l = st[rows - 1];
  pos.push(0, f.y ?? 0, f.z, 0, l.y ?? 0, l.z);
  for (let i = 0; i < seg; i++) {
    idx.push(c0, (i + 1) % seg, i);
    const o = (rows - 1) * seg; idx.push(c0 + 1, o + i, o + (i + 1) % seg);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Flat surface (wing, fin, blade) from [x,z] outline, with rounded bevelled edges. Lies in the XZ plane.
export function wing(pts, thick = .25) {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ExtrudeGeometry(s, {depth: thick * .4, bevelEnabled: true, bevelThickness: thick * .3,
    bevelSize: thick * .45, bevelSegments: 3, curveSegments: 6});
  g.translate(0, 0, -thick * .2); g.rotateX(Math.PI / 2); g.computeVertexNormals();
  return g;
}
// Vertical fin: same outline as wing but in the YZ plane ([y,z] points)
export function fin(pts, thick = .22) { const g = wing(pts.map(([y, z]) => [y, z]), thick); g.rotateZ(Math.PI / 2); return g; }

export const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
export const cyl = (r1, r2, h, seg = 20) => new THREE.CylinderGeometry(r1, r2, h, seg);
export const sph = (r, ws = 20, hs = 14) => new THREE.SphereGeometry(r, ws, hs);
export const cap = (r, l, seg = 14) => new THREE.CapsuleGeometry(r, l, 6, seg);
export const tor = (r, t, seg = 28) => new THREE.TorusGeometry(r, t, 10, seg);
// a barrel pointing along +z, starting at the origin
export function barrel(r, len, seg = 16) { const g = cyl(r, r, len, seg); g.rotateX(Math.PI / 2); g.translate(0, 0, len / 2); return g; }
