// Playtest model bank: builds each catalog model once, bakes it into a few merged geometries per material
// (body + one pivot part for turrets / solar yaw / turbine yaw), and draws every entity of that type with InstancedMeshes.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {P, G, toon, glow, lathe, cyl, sph, loft} from './lib.js';
import * as MA from './models_a.js';
import * as MV from './models_v.js';

const COL = {a: {main: 0x4f7fc4, light: 0xd8dee6, dark: 0x2c3340, glow: 0x7fe6ff}, v: {main: 0xc63c3c, light: 0xe9c46a, dark: 0x34343c, glow: 0xff7a2e}};

// generic fallback building: smooth plinth + dome (+ tower for sensors, + barrel for guns)
function fallbackBuilding(id, f, def) {
  const c = COL[f], g = G(), w = def?.footprint?.[0] || 8, r = w / 2;
  P(g, lathe([[0, 0], [r, 0], [r, r * .12], [r * .9, r * .22], [0, r * .22]], 24), toon(c.dark));
  P(g, lathe([[0, 0], [r * .78, 0], [r * .7, r * .35], [r * .45, r * .55], [0, r * .62]], 24), toon(c.main), 0, r * .22);
  P(g, sph(r * .12, 12, 8), glow(c.glow), 0, r * .9);
  if (/radar|sonar|satellite/.test(id)) { P(g, cyl(r * .06, r * .08, r * 1.4, 8), toon(c.light), 0, r * 1.3); P(g, sph(r * .25, 14, 8), toon(c.light), 0, r * 2); }
  const tur = G(); tur.position.y = r * .7; g.add(tur);
  if (def?.weapons?.length) { const b = G(); tur.add(b); P(b, loft([{z: 0, w: r * .14, h: r * .14}, {z: r * 1.1, w: r * .1, h: r * .1}]), toon(c.light)); const m = new THREE.Object3D(); m.position.z = r * 1.1; b.add(m); g.userData.muzzle = m; }
  g.userData.turret = tur; g.userData.footprint = def?.footprint;
  return g;
}
function fallbackUnit(id, f, def) {
  const M = f === 'v' ? MV : MA, d = def?.domain;
  if (id.startsWith('commander')) return M.commander();
  if (d === 'air') return /gunship/.test(id) ? M.gunship() : M.fighter();
  if (d === 'sea') return M.warship();
  if (d === 'sub') return M.sub();
  if (/artillery/.test(id)) return M.artillery();
  if (/bot|titan/.test(id)) return M.robot();
  return M.tank();
}

const tmpM = new THREE.Matrix4();
function cleanGeo(src, m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', src.getAttribute('position').clone());
  if (src.getAttribute('normal')) g.setAttribute('normal', src.getAttribute('normal').clone());
  if (src.index) g.setIndex(src.index.clone()); else { const n = g.getAttribute('position').count, idx = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  g.applyMatrix4(m); return g;
}
function visibleChain(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }

// bake a model Group into {parts:[{geo, mat, pivot}], pivotM, muzzles:[{p, pivot}], box}
export function bake(root) {
  root.updateMatrixWorld(true);
  const ud = root.userData || {}, piv = ud.turret || ud.yaw || null;
  const inPiv = new Set(); if (piv) piv.traverse(o => inPiv.add(o));
  const pivInv = piv ? piv.matrixWorld.clone().invert() : null;
  const buckets = new Map(), box = new THREE.Box3();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !visibleChain(o)) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material; if (!mat) return;
    const pv = inPiv.has(o) ? 1 : 0, key = mat.uuid + '|' + pv;
    let b = buckets.get(key); if (!b) buckets.set(key, b = {mat, pivot: pv, geos: [], ol: mat.isShaderMaterial && !!mat.uniforms?.t});
    try {
      const gw = cleanGeo(o.geometry, o.matrixWorld); gw.computeBoundingBox(); box.union(gw.boundingBox);
      b.geos.push(pv ? cleanGeo(o.geometry, tmpM.multiplyMatrices(pivInv, o.matrixWorld)) : gw);
    } catch (e) { /* odd geometry: skip */ }
  });
  const parts = [];
  for (const b of buckets.values()) {
    if (!b.geos.length) continue;
    let geo; try { geo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false); } catch (e) { geo = null; }
    if (!geo) continue; geo.computeBoundingSphere();
    parts.push({geo, mat: b.mat, pivot: b.pivot, ol: b.ol});
  }
  const mz = (ud.muzzles?.length ? ud.muzzles : ud.muzzle ? [ud.muzzle] : []).map(m => {
    const w = m.getWorldPosition(new THREE.Vector3()), p = inPiv.has(m);
    return {p: p ? w.applyMatrix4(pivInv) : w, pivot: p};
  });
  const exit = ud.exit ? ud.exit.getWorldPosition(new THREE.Vector3()) : null;
  return {parts, pivotM: piv ? piv.matrixWorld.clone() : null, muzzles: mz, box, exit, hasPivot: !!piv, isYaw: !ud.turret && !!ud.yaw};
}

export class ModelBank {
  constructor(scene, catalogs, getDef) {
    this.scene = scene; this.getDef = getDef; this.cat = new Map(); this.protos = new Map(); this.ghosts = new Map();
    for (const c of catalogs) for (const e of c || []) if (e?.id) this.cat.set(e.id, e);
    this.ghostOk = new THREE.MeshBasicMaterial({color: 0x52ff8a, transparent: true, opacity: .42, depthWrite: false});
    this.ghostBad = new THREE.MeshBasicMaterial({color: 0xff4a3a, transparent: true, opacity: .42, depthWrite: false});
  }
  // proto: {parts, pivotM, muzzles, s (scale), yOff, h, meshes:[InstancedMesh], cap, items:[]}
  proto(id, f) {
    const key = id + '|' + f; let p = this.protos.get(key); if (p) return p;
    const def = this.getDef(id, f); let model = null, src = 'catalog';
    try { const b = this.cat.get(id)?.[f]?.build; if (b) model = b(); } catch (e) { console.warn('model build failed', id, f, e); model = null; }
    if (!model) { src = 'fallback'; try { model = def?.kind === 'building' ? fallbackBuilding(id, f, def) : fallbackUnit(id, f, def); } catch (e) { model = fallbackBuilding(id, f, def); } }
    p = bake(model); p.src = src;
    const sz = p.box.getSize(new THREE.Vector3()), ext = Math.max(sz.x, sz.z, .1);
    const target = def ? (def.kind === 'building' ? Math.max(...def.footprint) : def.size) : ext;
    p.s = Math.min(1.8, Math.max(.55, target / ext));
    if (def?.kind === 'unit' && def.domain === 'air') p.s = Math.min(1.8, Math.max(.4, target / ext));
    p.yOff = (def?.domain === 'land' || def?.kind === 'building') && Math.abs(p.box.min.y) > .4 ? -p.box.min.y * p.s : 0;
    p.h = sz.y * p.s; p.r = ext * p.s * .5;
    p.meshes = []; p.cap = 0; p.n = 0; p.key = key;
    this.protos.set(key, p); return p;
  }
  ensure(p, n) {
    if (n <= p.cap) return;
    const cap = Math.max(8, 1 << Math.ceil(Math.log2(n)));
    for (const m of p.meshes) { this.scene.remove(m); m.dispose(); }
    p.meshes = p.parts.map(pt => {
      const m = new THREE.InstancedMesh(pt.geo, pt.mat, cap); m.frustumCulled = false; m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = !pt.ol && !pt.mat.transparent; m.receiveShadow = !pt.ol;
      if (!pt.ol) { m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
      m.userData.pivot = pt.pivot; this.scene.add(m); return m;
    });
    p.cap = cap;
  }
  begin() { for (const p of this.protos.values()) p.n = 0; }
  // body: Matrix4 of the entity (includes scale), pivot: Matrix4 for the pivot part or null, col: THREE.Color
  add(p, body, pivot, col) {
    this.ensure(p, p.n + 1); const i = p.n++;
    for (const m of p.meshes) { m.setMatrixAt(i, m.userData.pivot && pivot ? pivot : body); if (m.instanceColor) m.setColorAt(i, col); }
  }
  end() {
    for (const p of this.protos.values()) for (const m of p.meshes) {
      m.count = p.n; if (p.n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  }
  ghost(id, f) {
    const key = id + '|' + f; let g = this.ghosts.get(key); if (g) return g;
    const p = this.proto(id, f); g = new THREE.Group();
    for (const pt of p.parts) { if (pt.ol) continue; const m = new THREE.Mesh(pt.geo, this.ghostOk); if (pt.pivot && p.pivotM) m.applyMatrix4(p.pivotM); m.renderOrder = 5; g.add(m); }
    g.scale.setScalar(p.s); const h = new THREE.Group(); h.add(g); h.userData.inner = g; g.position.y = p.yOff / p.s * p.s;
    this.ghosts.set(key, h); return h;
  }
  setGhostOk(h, ok) { h.userData.inner.traverse(o => { if (o.isMesh) o.material = ok ? this.ghostOk : this.ghostBad; }); }
}
