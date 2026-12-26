// Playtest model bank: builds each catalog model once and merges it into a few geometries: one static body plus one part per moving
// node (turrets, barrels, legs, rotors, dishes, cranes, silo doors). Every entity is drawn with InstancedMeshes. The original model is
// kept as a hidden puppet: posing it gives the matrices of the moving parts for one entity.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {P, G, toon, glow, lathe, cyl, sph, loft, isFixed} from './lib.js';
import * as MA from './models_a.js';
import * as MV from './models_v.js';
import {PACK, rowOf} from './play_paint.js';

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

const tmpM = new THREE.Matrix4(), tmpB = new THREE.Box3();
// rounded soft square, darkest in the middle
let ctTex = null;
function contactTex() {
  if (ctTex) return ctTex; const N = 64, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = Math.abs(x / (N - 1) * 2 - 1), v = Math.abs(y / (N - 1) * 2 - 1), r = (u ** 4 + v ** 4) ** .25, k = Math.max(0, Math.min(1, (1 - r) / .38)), i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.round(255 * k * k * (3 - 2 * k)); d[i + 3] = 255; }
  ctTex = new THREE.DataTexture(d, N, N); ctTex.magFilter = ctTex.minFilter = THREE.LinearFilter; ctTex.needsUpdate = true; return ctTex;
}
// place and size of the patch in model space: footprint for buildings, the lower body for units (guns and dishes high up do not count)
function contactOf(p, def, wet) {
  if (!def || wet || def.domain === 'air' || def.domain === 'sea' || def.domain === 'sub') return null; const b = new THREE.Box3(), v = new THREE.Vector3(), H = p.box.max.y - Math.max(0, p.box.min.y), lim = Math.max(.6, H * .3);
  if (def.kind === 'building') { const f = p.footprint || def.footprint; b.min.set(-f[0] / 2, 0, -f[1] / 2); b.max.set(f[0] / 2, 0, f[1] / 2); }
  else for (const pt of p.parts) { if (pt.ol || pt.mat.transparent) continue; const a = pt.geo.attributes.position, st = Math.max(1, Math.floor(a.count / 400)); for (let i = 0; i < a.count; i += st) { v.fromBufferAttribute(a, i); if (pt.node >= 0) v.applyMatrix4(p.dyn[pt.node].matrixWorld); if (v.y < lim) b.expandByPoint(v); } }
  if (b.isEmpty()) return null; const g = def.kind === 'building' ? 1.16 : 1.3, c = b.getCenter(new THREE.Vector3()), s = b.getSize(v);
  return new THREE.Matrix4().compose(new THREE.Vector3(c.x, .1 - (p.yOff || 0) / p.s, c.z), new THREE.Quaternion(), new THREE.Vector3(s.x * g / 2, 1, s.z * g / 2));
}
function cleanGeo(src, m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', src.getAttribute('position').clone());
  if (src.getAttribute('normal')) g.setAttribute('normal', src.getAttribute('normal').clone());
  if (src.index) g.setIndex(src.index.clone()); else { const n = g.getAttribute('position').count, idx = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  g.applyMatrix4(m); return g;
}
// plain toon colours with the same finish (and plain lamps) share one material; the colour goes into the vertices
const shared = new Map();
function shareOf(mat) {
  const toon = mat.isMeshToonMaterial; if (!isFixed(mat) || !(toon || mat.isMeshBasicMaterial) || mat.paintRow || mat.transparent || mat.vertexColors || mat.map || mat.alphaMap || mat.emissiveMap || (toon && mat.emissive.getHex()) || mat.userData.own || (!toon && !/^(MeshBasicMaterial)$/.test(mat.type))) return null;
  if (!toon && (mat.name === 'live' || mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile)) return null;
  const k = [mat.type, mat.userData.finish || '', mat.gradientMap?.uuid || '', mat.side, mat.toneMapped, mat.fog, mat.polygonOffset, mat.flatShading || ''].join('|'); let m = shared.get(k); if (!m) { m = mat.clone(); m.color.set(0xffffff); m.vertexColors = true; m.userData = {...m.userData, finish: mat.userData.finish}; shared.set(k, m); } return m;
}
function tint(g, c) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function visibleChain(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }

// barrel group of a gun mount other than the first one: the group right under the mount that carries all its muzzles. Only main guns and quick guns tilt.
function sideBars(ud, turrets) {
  const M = (ud.muzzles?.length ? ud.muzzles : ud.muzzle ? [ud.muzzle] : []).filter(m => m?.isObject3D), on = (m, t) => { let q = null; for (let p = m; p; q = p, p = p.parent) if (p === t) return q; return null; }, out = new Map(), T0 = turrets[0], k0 = M.filter(m => on(m, T0)).flatMap(m => m.userData.wt || ['main']);
  for (const t of turrets) { if (t === T0) continue; const own = M.filter(m => on(m, t) && !turrets.some(q => q !== t && on(m, q) && on(q, t))), b = own.length ? on(own[0], t) : null; if (!b || b === own[0] || b.isMesh || turrets.includes(b) || own.some(m => on(m, t) !== b)) continue; if (own.some(m => (m.userData.wt || ['main']).some(k => /flak|^mg/.test(k) || k0.includes(k)))) out.set(t, b); }
  return out;
}
// find the nodes of a model that move: named turrets/barrels plus everything its animation functions touch
function findDynamic(root, def) {
  const ud = root.userData || {}, set = new Set(), turrets = [...new Set([ud.turret, ...(ud.turrets || [])].filter(o => o?.isObject3D))];
  for (const t of turrets) set.add(t); if (ud.barrel?.isObject3D) set.add(ud.barrel);
  const snap = new Map(); root.traverse(o => { if (o !== root) { o.updateMatrix(); snap.set(o, {m: o.matrix.clone(), d: 0}); } });
  const cmp = () => { for (const [o, q] of snap) { o.updateMatrix(); const a = o.matrix.elements, b = q.m.elements; let d = 0; for (let i = 0; i < 12; i++) d = Math.max(d, Math.abs(a[i] - b[i])); for (let i = 12; i < 15; i++) d = Math.max(d, Math.abs(a[i] - b[i])); q.d = Math.max(q.d, d); } };
  const legs = /bot|commander|titan|walker/.test(def?.id || ''), run = f => { try { f(); cmp(); } catch (e) { /* model without this function */ } };
  if (ud.sunTrack) run(() => ud.sunTrack(1.2, .8)); if (ud.setWind) run(() => ud.setWind(2, .8));
  if (ud.anim) for (const t of [.21, .9, 1.7, 3.3, 5.2]) run(() => ud.anim(t, legs ? 1 : 0));
  if (ud.openDoors) for (const k of [.3, .6, 1]) run(() => ud.openDoors(k));
  // back to rest
  if (ud.openDoors) try { ud.openDoors(0); } catch (e) { /* none */ }
  for (const [o, q] of snap) if (q.d < .02 || ud.openDoors && q.d < .02) { /* static */ } else set.add(o);
  // restore the transforms the model was built with (the animation may have left it mid-stride)
  for (const [o, q] of snap) { q.m.decompose(o.position, o.quaternion, o.scale); }
  // drop tiny trinkets (blinking lamps, small antennas): they stay part of their parent
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).length(), box = new THREE.Box3(), keep = new Set([...turrets, ud.barrel, ...sideBars(ud, turrets).values()].filter(Boolean)), fix = keep.size;
  const scored = []; root.updateMatrixWorld(true);
  for (const o of set) { if (keep.has(o)) continue; let has = false; o.traverse(m => { if (m.isMesh) has = true; }); if (!has) { let anc = false; continue; } const k = box.setFromObject(o).getSize(new THREE.Vector3()).length() / size; scored.push([o, k]); }
  scored.sort((a, b) => b[1] - a[1]); const max = legs ? 22 : 10, min = legs ? .035 : .07;
  for (const [o, k] of scored) if (keep.size < max + fix && k > min) keep.add(o);
  // parents first
  const order = []; root.traverse(o => { if (keep.has(o)) order.push(o); });
  return {dyn: order, turrets, legs};
}

// bake a model Group into {parts:[{geo, mat, node, ol}], dyn nodes, muzzles, box}. node -1 = static body
export function bake(root, def) {
  root.updateMatrixWorld(true);
  const ud = root.userData || {}; if ('demo' in ud) ud.demo = false;
  root.traverse(o => { if (o.userData?.isStand) o.visible = false; });
  const {dyn, turrets, legs} = findDynamic(root, def); root.updateMatrixWorld(true);
  const idx = new Map(dyn.map((o, i) => [o, i])), owner = o => { for (let p = o; p && p !== root; p = p.parent) if (idx.has(p)) return idx.get(p); return -1; };
  const inv = dyn.map(o => o.matrixWorld.clone().invert()), buckets = new Map(), box = new THREE.Box3();
  // calm shapes: what is too small to see from the game camera is left out, small parts lose their ink line and small bright trims take the body paint
  const unit = def?.kind !== 'building', all = new THREE.Box3().setFromObject(root), L = Math.max(...all.getSize(new THREE.Vector3()).toArray(), .1), q0 = new THREE.Vector3(), area = new Map();
  root.traverse(o => { if (o.isMesh && o.material?.paintRow && visibleChain(o)) area.set(o.material, (area.get(o.material) || 0) + tmpB.setFromBufferAttribute(o.geometry.getAttribute('position')).getSize(q0).length()); });
  const bodyMat = [...area].sort((a, b) => b[1] - a[1])[0]?.[0], CUT = unit ? [.045, .14] : [.018, .06];
  const calm = (o, mat) => { tmpB.setFromBufferAttribute(o.geometry.getAttribute('position')).applyMatrix4(o.matrixWorld).getSize(q0); const k = Math.max(q0.x, q0.y, q0.z) / L, ink = mat.isShaderMaterial; if (k < CUT[0] && !(mat.isMeshBasicMaterial && k > .03) || ink && k < CUT[1]) return null;
    return unit && bodyMat && k < CUT[1] && mat.isMeshToonMaterial && !mat.paintRow && !mat.transparent && !mat.vertexColors && mat.color.r * .3 + mat.color.g * .6 + mat.color.b * .1 > .22 ? bodyMat : mat; };
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !visibleChain(o)) return;
    let mat = Array.isArray(o.material) ? o.material[0] : o.material; if (mat) mat = calm(o, mat); if (!mat) return;
    const sm = shareOf(mat), tone = sm && mat.color; if (sm) mat = sm;
    const node = owner(o), key = mat.uuid + '|' + node;
    let b = buckets.get(key); if (!b) buckets.set(key, b = {mat, node, geos: [], ol: mat.isShaderMaterial && !!mat.uniforms?.t});
    try {
      const gw = cleanGeo(o.geometry, o.matrixWorld); gw.computeBoundingBox(); box.union(gw.boundingBox);
      const pg = node >= 0 ? cleanGeo(o.geometry, tmpM.multiplyMatrices(inv[node], o.matrixWorld)) : gw; b.geos.push(tone ? tint(pg, tone) : pg);
    } catch (e) { /* odd geometry: skip */ }
  });
  const parts = [];
  for (const b of buckets.values()) {
    if (!b.geos.length) continue;
    // big pieces first: the shadow is drawn from those alone (see ensure)
    const lim = L * .045; for (const q of b.geos) q.computeBoundingSphere(); b.geos.sort((x, y) => y.boundingSphere.radius - x.boundingSphere.radius); let nb = 0; for (const q of b.geos) if (q.boundingSphere.radius > lim) nb += q.index.count;
    let geo; try { geo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false); } catch (e) { geo = null; }
    if (!geo) continue; geo.computeBoundingSphere(); parts.push({geo, mat: b.mat, node: b.node, ol: b.ol, nb});
  }
  // chain of objects whose matrices must be refreshed to pose the moving nodes (parents first)
  const chain = [], seen = new Set(); for (const o of dyn) { const up = []; for (let p = o; p && p !== root; p = p.parent) if (!seen.has(p)) { seen.add(p); up.unshift(p); } chain.push(...up); }
  const wm = new Map(chain.map(o => [o, new THREE.Matrix4()]));
  // turrets: rest yaw, tilting barrel group, size class (main battery or secondary)
  const point = m => { const n = owner(m), w = m.getWorldPosition(new THREE.Vector3()); return {p: n >= 0 ? w.applyMatrix4(inv[n]) : w.clone(), node: n, w: m.getWorldPosition(new THREE.Vector3())}; };
  const mz = (ud.muzzles?.length ? ud.muzzles : ud.muzzle ? [ud.muzzle] : []).filter(m => m?.isObject3D).map(m => { const q = point(m); q.obj = m; q.wt = m.userData.wt || null; return q; });
  const sb = sideBars(ud, turrets), tb = new THREE.Box3(), tur = turrets.map(o => {
    o.rotation.reorder('YXZ'); // yaw first: a rear mount (yaw 180) is otherwise stored as x = z = 180, y = 0 and turns the wrong way
    const sz = tb.setFromObject(o).getSize(new THREE.Vector3()).length(), own = mz.filter(m => { for (let p = m.obj; p; p = p.parent) if (p === o) return true; return false; });
    let bar = o === ud.turret && ud.barrel?.isObject3D ? ud.barrel : null; const wq = new THREE.Quaternion(); o.getWorldQuaternion(wq); const e = new THREE.Euler().setFromQuaternion(wq, 'YXZ');
    return {o, node: idx.get(o), size: sz, rest: o.rotation.y, bearing: e.y, bar, barRest: bar ? bar.rotation.x : 0, sb: sb.get(o) || null, own, wpos: o.getWorldPosition(new THREE.Vector3())};
  });
  // a mount that rides on another turret
  for (const t of tur) t.on = tur.find(q => { for (let p = t.o.parent; p; p = p.parent) if (p === q.o) return true; return false; }) || null;
  const T0 = tur[0]; for (const t of tur) t.main = t === T0 || (T0 && t.size > T0.size * .72 && t.own.length > 0 && Math.abs(t.own.length - T0.own.length) <= 1);
  for (const m of mz) { m.tur = tur.find(t => t.own.includes(m)) || null; delete m.obj; }
  // a mount without a partner that covers the other end of the hull may turn all the way round
  for (const t of tur) { const ty = t.own.flatMap(m => m.wt || ['main']); t.free = !tur.some(q => q !== t && Math.abs(wrap(q.bearing - t.bearing)) > 1.5 && q.own.some(m => (m.wt || ['main']).some(k => ty.includes(k)))); }
  // rest elevation of the main barrel: from its own rotation, or read from the muzzle line of a long gun
  if (T0?.bar) { const q = T0.own[0]; let el = -T0.barRest; if (Math.abs(el) < .02 && q) { const b = T0.bar.getWorldPosition(new THREE.Vector3()), dy = q.w.y - b.y, dz = Math.hypot(q.w.x - b.x, q.w.z - b.z); if (dz > 3 && dy / dz > .3) el = Math.atan2(dy, dz); } T0.elev = el; T0.long = q ? q.w.distanceTo(T0.bar.getWorldPosition(new THREE.Vector3())) > 1.6 : false; }
  // stride: metres walked per unit of animation time, so that feet do not slide
  let stride = 0;
  if (legs && ud.anim) {
    const keepM = chain.map(o => [o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); let best = null;
    const cand = dyn.filter(o => !turrets.some(t => { for (let p = o; p; p = p.parent) if (p === t) return true; return false; }) && o !== ud.barrel), H = box.max.y;
    const tr = cand.map(() => []); try { for (let i = 0; i < 160; i++) { ud.anim(i * .05, 1); cand.forEach((o, k) => tr[k].push(o.rotation.x)); } } catch (e) { /* no walk */ }
    cand.forEach((o, k) => { const v = tr[k], mx = Math.max(...v), mn = Math.min(...v), mid = (mx + mn) / 2; let c = 0; for (let i = 1; i < v.length; i++) if ((v[i - 1] < mid) !== (v[i] < mid)) c++; const y = o.getWorldPosition(new THREE.Vector3()).y, sc = (mx - mn) * y; if (mx - mn > .1 && c >= 2 && y > H * .15 && (!best || sc > best.sc)) best = {sc, amp: (mx - mn) / 2, f: c / 2 / 8, y}; });
    if (best) stride = best.f * 4 * Math.sin(best.amp) * best.y;
    for (const [o, a, b, c] of keepM) { o.position.copy(a); o.quaternion.copy(b); o.scale.copy(c); }
  }
  // parts of a gun that its idle animation would move (spinning barrels, searching dishes on the turret): they keep still, see pose()
  const M0 = (ud.muzzles?.length ? ud.muzzles : ud.muzzle ? [ud.muzzle] : []).filter(m => m?.isObject3D), inside = (o, l) => l.some(q => { for (let p = q; p; p = p.parent) if (p === o) return true; return false; }), under = o => { for (let p = o.parent; p; p = p.parent) if (turrets.includes(p)) return true; return false; };
  const gb = new THREE.Box3(), gs = box.getSize(new THREE.Vector3()).length(); for (const o of [...turrets, ud.barrel]) if (o?.isObject3D) o.userData.r0 = o.rotation.clone();
  const gun = def?.weapons?.length ? dyn.filter(o => !turrets.includes(o) && o !== ud.barrel && (under(o) ? !legs || inside(o, M0) : inside(o, M0) && !inside(o, turrets) && gb.setFromObject(o).getSize(new THREE.Vector3()).length() < gs * .5)).map(o => ({o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone()})) : [];
  const pt = o => o?.isObject3D ? point(o) : null, u0 = ud.nanos?.[0] || ud.nano;
  return {root, ud, parts, dyn, chain, wm, tur, turO: [...tur].sort((a, b) => { const k = t => { let n = 0; for (let q = t.on; q; q = q.on) n++; return n; }; return k(a) - k(b); }), gun, legs, // turO: a mount that rides on another one is posed after it
    stride, muzzles: mz, nano: pt(u0), nanos: (ud.nanos || []).map(pt).filter(Boolean), bay: pt(ud.bombBay?.isObject3D ? ud.bombBay : null), box, footprint: ud.footprint || null,
    animated: !!ud.anim && dyn.some(o => !turrets.includes(o) && o !== ud.barrel) || !!ud.sunTrack || !!ud.setWind, spin: typeof ud.spin === 'number' ? ud.spin : 0,
    mats: dyn.map(() => new THREE.Matrix4()), rest: null, hasPivot: tur.length > 0};
}

// ---------- instances that are cut off at a height ----------
export function cutPatch(m) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = function (s, r) {
    prev?.call(m, s, r);
    s.vertexShader = 'attribute vec2 aCut;\nvarying vec2 vCut;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvCut = vec2((modelMatrix * instanceMatrix * vec4(transformed, 1.)).y - aCut.x, aCut.y);');
    s.fragmentShader = 'varying vec2 vCut;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vCut.x * vCut.y > 0.) discard;');
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '|cut'; return m;
}
const cutMats = new Map(); let cutDepth = null;
function cutMaterial(mat) { let m = cutMats.get(mat); if (!m) { m = mat.clone(); m.side = THREE.DoubleSide; cutPatch(m); cutMats.set(mat, m); } return m; }
export class CutBatch {
  constructor(scene, geo, mat, shadow = false) { this.scene = scene; this.src = geo; this.mat = mat; this.shadow = shadow; this.n = 0; this.cap = 0; this.m = null; }
  grow() {
    const cap = Math.max(8, this.cap * 2), g = new THREE.BufferGeometry(), old = this.m; for (const k in this.src.attributes) g.setAttribute(k, this.src.attributes[k]); g.setIndex(this.src.index); for (const q of this.src.groups) g.addGroup(q.start, q.count, q.materialIndex);
    const cut = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); cut.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCut', cut);
    const m = new THREE.InstancedMesh(g, this.mat, cap); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = this.shadow; m.receiveShadow = this.shadow; if (this.shadow) m.customDepthMaterial = cutDepth ||= cutPatch(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide}));
    if (this.order) m.renderOrder = this.order; if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.instanceColor.array.set(old.instanceColor.array); cut.array.set(this.cut.array); } this.dispose(); this.m = m; this.cut = cut; this.cap = cap; this.scene.add(m);
  }
  add(M, col, y = 1e9, sign = 1) { if (this.n >= this.cap) this.grow(); const i = this.n++; this.m.setMatrixAt(i, M); this.m.setColorAt(i, col); this.cut.array[i * 2] = y; this.cut.array[i * 2 + 1] = sign; }
  end() { const m = this.m; if (!m) return; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = this.cut.needsUpdate = true; } }
  dispose() { if (this.m) { this.scene.remove(this.m); this.m.geometry.deleteAttribute('aCut'); this.m.dispose(); this.m = null; } }
}

export class ModelBank {
  constructor(scene, catalogs, getDef, maxShade = 1200) { // maxShade: most contact shadows at once (units and buildings of both sides)
    this.scene = scene; this.getDef = getDef; this.cat = new Map(); this.protos = new Map(); this.ghosts = new Map();
    for (const c of catalogs) for (const e of c || []) if (e?.id) this.cat.set(e.id, e);
    // soft contact shadows: one dark patch under every building and ground unit, so nothing seems to float
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x0a0e16, alphaMap: contactTex(), transparent: true, opacity: .42, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6}), this.maxShade = maxShade);
    this.shade.frustumCulled = false; this.shade.count = 0; this.shade.renderOrder = 1; this.shade.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.shade); this.nShade = 0;
    this.ghostOk = new THREE.MeshBasicMaterial({color: 0x52ff8a, transparent: true, opacity: .42, depthWrite: false});
    this.ghostBad = new THREE.MeshBasicMaterial({color: 0xff4a3a, transparent: true, opacity: .42, depthWrite: false});
  }
  proto(id, f) {
    const key = id + '|' + f; let p = this.protos.get(key); if (p) return p;
    const def = this.getDef(id, f); let model = null, src = 'catalog';
    try { const b = (this.cat.get(id) || this.cat.get(def?.look))?.[f]?.build; if (b) model = b(); } catch (e) { console.warn('model build failed', id, f, e); model = null; }
    const fallback = () => { src = 'fallback'; try { return def?.kind === 'building' ? fallbackBuilding(id, f, def) : fallbackUnit(id, f, def); } catch (e) { return fallbackBuilding(id, f, def); } };
    if (!model) model = fallback();
    try { p = bake(model, def); } catch (e) { console.warn('model bake failed', id, f, e); p = bake(fallback(), def); }
    p.src = src; p.def = def; p.f = f; { const x = p.ud.exit; p.exitY = x?.isObject3D ? x.getWorldPosition(new THREE.Vector3()).y : typeof x?.y === 'number' ? x.y : Array.isArray(x) ? x[1] : .5; }
    const sz = p.box.getSize(new THREE.Vector3()), ext = Math.max(sz.x, sz.z, .1), wet = def?.domain === 'water_building' || def?.placement === 'water' || def?.placement === 'shore';
    // buildings scale by footprint (a long barrel must not shrink the gun); units by overall length
    if (def?.kind === 'building') { const mf = p.footprint ? Math.max(...p.footprint) : ext; p.s = Math.min(1.7, Math.max(.6, Math.max(...def.footprint) / mf)); }
    else { const target = def ? def.size : ext; const ref = p.ud.refLen || ext; p.s = Math.min(1.8, Math.max(def?.domain === 'air' ? .4 : .55, target / ref)); }
    p.yOff = !wet && (def?.domain === 'land' || def?.domain === 'amphib' || def?.kind === 'building') && p.box.min.y < -.4 && p.box.min.y > -3 ? -p.box.min.y * p.s : 0;
    p.h = Math.max(1, p.box.max.y) * p.s; p.r = (def?.kind === 'building' ? Math.max(...def.footprint) * .5 : (p.ud.refLen || ext) * p.s * .5);
    p.contact = contactOf(p, def, wet);
    p.meshes = []; p.cap = 0; p.n = 0; p.key = key;
    this.pose(p, null); p.rest = p.mats.map(m => m.clone());
    this.protos.set(key, p); return p;
  }
  // refresh the matrices of the moving nodes. s: {t, walk, tr: main aim (rel. yaw), tp: pitch, sec: second aim | null, door, sun:[az, el], wind:[dir, k], aim: bool}
  pose(p, s) {
    if (!p.dyn.length) return p.mats; const ud = p.ud;
    if (s) {
      if (s.sun && ud.sunTrack) ud.sunTrack(s.sun[0], s.sun[1]); if (s.wind && ud.setWind) ud.setWind(s.wind[0], s.wind[1]);
      if (ud.anim && s.t !== undefined) try { ud.anim(s.t, s.walk || 0); } catch (e) { ud.anim = null; }
      if (s.hold) { for (const g of p.gun) { const z = g.o.rotation.z; g.o.position.copy(g.p); g.o.rotation.copy(g.r); g.o.scale.copy(g.s); if (s.fire) g.o.rotation.z = z; } for (const t of p.tur) for (const o of [t.o, t.bar]) if (o) { const r0 = o.userData.r0; o.rotation.x = r0.x; if (!s.fire) o.rotation.z = r0.z; if (o === t.bar) o.rotation.y = r0.y; } if (!s.aim) for (const t of p.tur) { t.o.rotation.y = t.rest; if (t.bar) t.bar.rotation.x = t.barRest; } } // guns never search on their own; barrels spin only while firing
      if (s.aim) for (const t of p.turO) {
        const A = t.main || s.sec == null ? s.mA : s.sA, a = A ? Math.atan2(A.x - t.wpos.x, A.z - t.wpos.z) : t.main || s.sec == null ? s.tr : s.sec, ride = t.on ? t.on.o.rotation.y - t.on.rest : 0, rel = wrap(a - t.bearing - ride), lim = t === p.tur[0] || t.free ? 9 : 2.45;
        t.o.rotation.y = t.rest + (Math.abs(rel) > lim ? 0 : rel);
        if (t.bar) t.bar.rotation.x = t.long ? t.barRest - (Math.max(-.2, s.idle ? t.elev : s.tp) - t.elev) : t.barRest;
        else if (t.sb && s.mA) { const q = t.main ? s.tp : s.sp; if (q != null) t.sb.rotation.x = -Math.max(-.2, q); }
      }
      if (s.door !== undefined && ud.openDoors) ud.openDoors(s.door);
      if (s.unf !== undefined && ud.unfold) ud.unfold(s.unf);
      if (ud.recoil && ud.barrel) { const b = ud.barrel, p0 = b.userData.p0 ||= b.position.clone(), k = (s.rec || 0) * ud.recoil; b.position.set(p0.x, p0.y + Math.sin(b.rotation.x) * k, p0.z - Math.cos(b.rotation.x) * k); }
    }
    for (const o of p.chain) { o.updateMatrix(); const w = p.wm.get(o), par = p.wm.get(o.parent); if (par) w.multiplyMatrices(par, o.matrix); else w.copy(o.matrix); }
    for (let i = 0; i < p.dyn.length; i++) p.mats[i].copy(p.wm.get(p.dyn[i]));
    return p.mats;
  }
  ensure(p, n) {
    if (n <= p.cap) return;
    const cap = Math.max(4, 1 << Math.ceil(Math.log2(n)));
    const old = p.meshes, small = p.box.getSize(new THREE.Vector3()).length() * .075;
    p.meshes = p.parts.map((pt, k) => {
      const m = new THREE.InstancedMesh(pt.geo, pt.mat, cap); m.matrixAutoUpdate = false; m.frustumCulled = false; m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = !pt.ol && !pt.mat.transparent && !pt.mat.isMeshBasicMaterial && pt.geo.boundingSphere.radius > small; m.receiveShadow = !pt.ol; // lamps and tiny parts: nobody sees their shadow
      if (m.castShadow && pt.nb < pt.geo.index.count) { if (!pt.nb) m.castShadow = false; else { m.onBeforeShadow = (r, o, c, sc, g) => g.setDrawRange(0, pt.nb); m.onAfterShadow = (r, o, c, sc, g) => g.setDrawRange(0, Infinity); } }
      if (!pt.ol) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
      if (old[k]) { m.instanceMatrix.array.set(old[k].instanceMatrix.array); if (m.instanceColor && old[k].instanceColor) m.instanceColor.array.set(old[k].instanceColor.array); m.userData.n = old[k].userData.n; } else m.userData.n = 0;
      m.userData.node = pt.node; m.userData.glow = pt.mat.isMeshBasicMaterial; m.userData.team = !!pt.mat.paintRow; m.userData.ol = pt.ol; this.scene.add(m); return m;
    });
    for (const m of old) { this.scene.remove(m); m.dispose(); }
    p.cap = cap;
  }
  begin() { this.nShade = 0; for (const p of this.protos.values()) { p.n = 0; p.shared = false; if (p.cuts) for (const b of p.cuts) b.n = 0; for (const m of p.meshes) m.userData.n = 0; } }
  // body: matrix of the entity (includes scale); mats: node matrices from pose(); far: skip the ink outline
  add(p, body, mats, col, far = false, team = -1) {
    const row = rowOf(team, p.f); // whose paint: a team of the match, or the colour of the faction
    this.ensure(p, p.n + 1); p.n++;
    if (!far && p.contact && this.nShade < this.maxShade) this.shade.setMatrixAt(this.nShade++, tmpA.multiplyMatrices(body, p.contact));
    const dim = col.g < .8 && col.g < col.b * 1.4;
    for (const m of p.meshes) {
      const u = m.userData; if (far && u.ol) continue; const i = u.n++;
      if (u.node >= 0) { tmpA.multiplyMatrices(body, mats[u.node]); m.setMatrixAt(i, tmpA); } else m.setMatrixAt(i, body);
      if (u.team) { tmpC.copy(col).r += PACK * row; m.setColorAt(i, tmpC); }
      else if (m.instanceColor) m.setColorAt(i, dim && u.glow ? tmpC.copy(col).multiply(col).multiply(col) : col); // lamps go out on wrecks and on switched-off buildings
    }
  }
  end() {
    for (const p of this.protos.values()) if (p.cuts) for (const b of p.cuts) b.end();
    this.shade.count = this.nShade; if (this.nShade) this.shade.instanceMatrix.needsUpdate = true;
    for (const p of this.protos.values()) for (const m of p.meshes) {
      m.count = m.userData.n; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  }
  // a model cut off at height y: sign 1 keeps what is below, -1 what is above. For construction and upgrades; all of one type are one draw call per part
  addCut(p, body, col, team, y, sign) {
    p.cuts ||= p.parts.filter(pt => !pt.ol).map(pt => { const b = new CutBatch(this.scene, pt.geo, cutMaterial(pt.mat), !pt.mat.transparent && !pt.mat.isMeshBasicMaterial); b.node = pt.node; b.team = !!pt.mat.paintRow; return b; });
    const row = rowOf(team, p.f); for (const b of p.cuts) { tmpC.copy(col); if (b.team) tmpC.r += PACK * row; b.add(b.node >= 0 ? tmpA.multiplyMatrices(body, p.rest[b.node]) : body, tmpC, y, sign); }
  }
  ghost(id, f) {
    const key = id + '|' + f; let g = this.ghosts.get(key); if (g) return g;
    const p = this.proto(id, f); g = new THREE.Group();
    for (const pt of p.parts) { if (pt.ol) continue; const m = new THREE.Mesh(pt.geo, this.ghostOk); if (pt.node >= 0) m.applyMatrix4(p.rest[pt.node]); m.renderOrder = 5; g.add(m); }
    g.scale.setScalar(p.s); g.position.y = p.yOff; const h = new THREE.Group(); h.add(g); h.userData.inner = g;
    this.ghosts.set(key, h); return h;
  }
  // end of the match: free what the models hold in graphics memory
  dispose() {
    for (const p of this.protos.values()) { for (const m of p.meshes) { this.scene.remove(m); m.dispose(); } if (p.cuts) for (const b of p.cuts) b.dispose(true); p.cuts = null; for (const pt of p.parts) pt.geo.dispose(); }
    this.scene.remove(this.shade); this.shade.material.alphaMap?.dispose(); this.shade.material.dispose(); this.shade.geometry.dispose(); this.shade.dispose(); this.ghostOk.dispose(); this.ghostBad.dispose(); this.ghosts.clear();
  }
  ghostCopy(id, f) { const g = this.ghost(id, f), h = new THREE.Group(), n = g.userData.inner.clone(); h.add(n); h.userData.inner = n; return h; } // shares geometry and materials
  setGhostOk(h, ok) { h.userData.inner.traverse(o => { if (o.isMesh) o.material = ok ? this.ghostOk : this.ghostBad; }); }
}
const tmpC = new THREE.Color(), tmpA = new THREE.Matrix4(), wrap = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
