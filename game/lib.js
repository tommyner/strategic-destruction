// Shared helpers: cel (toon) materials, outlines, smooth lofted shapes.
import * as THREE from 'three';
import {paintRole, paintShader, initPaint} from './play_paint.js';

export const grad = (() => {
  const t = new THREE.DataTexture(new Uint8Array([70, 150, 215, 255]), 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();

const soft = (() => {
  const t = new THREE.DataTexture(new Uint8Array([205, 255]), 2, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const mats = new Map();
let fixed = null, fixedN = 0; // materials handed out by toon() and glow(): many models share them, so no model animates them
export function isFixed(m) { if (fixedN !== mats.size) { fixed = new Set(mats.values()); fixedN = mats.size; } return fixed.has(m); }
// Surface finishes on top of the toon ramp: a hard-edged glint and a thin rim, different for painted armour, bare metal, rubber and glass.
// The glint needs direct light, so it goes out in shadow, at night and on dark (switched off, wrecked) instances.
const FINISH = {
  paint: 'k = .2 * smoothstep(.972, .98, sp) * lit + .1 * rim;',
  metal: 'k = (.34 * smoothstep(.925, .935, sp) + .13 * smoothstep(.78, .79, sp)) * lit + .1 * smoothstep(.55, .57, up) * (1. - smoothstep(.8, .82, up)) + .1 * rim;',
  rubber: 'k = .05 * smoothstep(.72, .74, sp) * lit + .07 * rim;',
  glass: 'k = .75 * smoothstep(.95, .96, sp) * lit + .2 * smoothstep(.62, .64, up) * (1. - smoothstep(.76, .78, up)) + .2 * rim;'
};
const FIN = new Map([['paint', [0x4f7fc4, 0xd8dee6, 0x3b629d, 0x3f6aa8, 0xf1f3f6, 0x35496b, 0xc63c3c, 0x8f2c32, 0x9e2c30, 0xe0463b, 0x5f6b4c]], ['metal', [0x8d96a3, 0x707079, 0x8a9098, 0xc9a24a, 0xe9c46a]], ['rubber', [0x22262e, 0x24272e, 0x2c3340, 0x34343c, 0x1e1e24]]].flatMap(([k, l]) => l.map(c => [c, k])));
export function finish(m, kind) {
  const team = !!m.paintRow; // faction paint: recoloured by play_paint.js
  m.onBeforeCompile = s => {
    if (team) paintShader(s, m);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
#if NUM_DIR_LIGHTS > 0
{ vec3 fV = normalize(vViewPosition), fL = directionalLights[0].direction; float k = 0., sp = max(dot(normal, normalize(fL + fV)), 0.), up = dot(reflect(-fV, normal), normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz));
  float ref = dot(diffuseColor.rgb * directionalLights[0].color, vec3(.333)) * RECIPROCAL_PI, lit = smoothstep(.5, .8, dot(reflectedLight.directDiffuse, vec3(.333)) / max(ref, 1e-4)), rim = smoothstep(.72, .76, 1. - max(dot(normal, fV), 0.));
  ${FINISH[kind]}
#ifdef USE_COLOR
  k *= smoothstep(.3, 1., vColor.g);
#endif
  outgoingLight *= mix(.84, 1.2, smoothstep(.1, .85, dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)))); // light decks, darker sides: the form reads from above
  outgoingLight += k * mix(vec3(1.), diffuseColor.rgb, .3) * min(vec3(1.), directionalLights[0].color); }
#endif
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fin-' + kind + (team ? '-team' : ''); m.userData.finish = kind;
  m.clone = function () { const c = THREE.MeshToonMaterial.prototype.clone.call(this); if (team) c.paintRow = {value: this.paintRow.value}; return finish(c, kind); }; // clones (construction, upgrades) keep the look
  return m;
}
export function toonSoft(color, extra = {}) {
  const k = 's' + color + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshToonMaterial({color, gradientMap: soft, ...extra}));
  return mats.get(k);
}
export function toon(color, extra = {}) {
  const k = color + JSON.stringify(extra);
  if (!mats.has(k)) { const m = new THREE.MeshToonMaterial({color, gradientMap: grad, ...extra}), plain = !extra.vertexColors && !extra.transparent, role = plain && paintRole(color), fin = plain && (role ? 'paint' : FIN.get(color)); if (role) initPaint(m, role); mats.set(k, fin ? finish(m, fin) : m); }
  return mats.get(k);
}
export function glow(color) {
  const k = 'g' + color;
  if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({color, toneMapped: false}));
  return mats.get(k);
}
export function glass(c = 0x9fd8ff) { const k = 'gl' + c; if (!mats.has(k)) mats.set(k, finish(new THREE.MeshToonMaterial({color: c, gradientMap: grad, transparent: true, opacity: .85}), 'glass')); return mats.get(k); }

// Ink outline. Its width follows the distance (about one screen pixel), within limits: never a thick cartoon border up close, still there when zoomed out.
export const outlineMat = new THREE.ShaderMaterial({
  uniforms: {t: {value: .055}, c: {value: new THREE.Color(0x14161b)}},
  vertexShader: `uniform float t;void main(){vec4 w=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
w=instanceMatrix*w;n=mat3(instanceMatrix)*n;
#endif
vec4 v=modelViewMatrix*w;float px=projectionMatrix[2][3]<0.?-v.z/(projectionMatrix[1][1]*430.):t;n=normalize(normalMatrix*n);
v.xyz+=n*clamp(px*1.25,t*.6,t*2.3);float o=projectionMatrix[2][3]<0.?clamp((-v.z-60.)/90.,0.,1.)*1.1:0.;v.xyz*=1.+o/max(1.,-v.z); // from afar only the contour of big shapes is inked: lines inside a model sink into it
gl_Position=projectionMatrix*v;}`,
  fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}',
  side: THREE.BackSide
});
// the points of a mesh, those at the same place (to a thousandth) joined: what mergeVertices(position, 1e-3) of three.js makes, without its text keys, which took a large part of the time that a model needs
function joined(geo) {
  const A = geo.getAttribute('position'), J = geo.index, n = J ? J.count : A.count, size = 1 << Math.ceil(Math.log2(n * 2 + 2)), mask = size - 1, head = new Int32Array(size).fill(-1), K = new Int32Array(n * 3), P = new Float32Array(n * 3), I = new Array(n); let m = 0;
  for (let i = 0; i < n; i++) { const q = J ? J.getX(i) : i, x = A.getX(q), y = A.getY(q), z = A.getZ(q), a = ~~(x * 1000 + .5), b = ~~(y * 1000 + .5), c = ~~(z * 1000 + .5); let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & mask;
    for (;;) { const v = head[h]; if (v < 0) { head[h] = m; K[m * 3] = a; K[m * 3 + 1] = b; K[m * 3 + 2] = c; P[m * 3] = x; P[m * 3 + 1] = y; P[m * 3 + 2] = z; I[i] = m++; break; } if (K[v * 3] === a && K[v * 3 + 1] === b && K[v * 3 + 2] === c) { I[i] = v; break; } h = h + 1 & mask; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.slice(0, m * 3), 3)); g.setIndex(I); return g;
}
const olCache = new WeakMap();
export function outlineGeo(geo) {
  let g = olCache.get(geo);
  if (!g) {
    g = joined(geo); g.computeVertexNormals(); olCache.set(geo, g);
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
