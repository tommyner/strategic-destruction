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
  // gun mounts that the model has as a group of its own but does not name: they turn to their target like the named ones
  if (turrets.length && def && !def.air && def.domain !== 'sub') { root.updateMatrixWorld(true); const bx = new THREE.Box3(), v = new THREE.Vector3(), w = new THREE.Vector3(), all = bx.setFromObject(root).getSize(v).length();
    for (const m of ud.muzzles || []) { if (!m?.isObject3D || (m.userData.wt || []).some(k => /torp|depth|mine/.test(k)) || Math.abs(v.set(0, 0, 1).transformDirection(m.matrixWorld).y) > .7) continue; let top = null, own = false;
      for (let p = m.parent; p && p !== root; p = p.parent) { if (turrets.includes(p)) { own = true; break; } let n = 0; p.traverse(c => { if (c.isMesh) n++; }); if (!n || n > 34) break; const s = bx.setFromObject(p).getSize(v).length(); p.getWorldPosition(w); m.getWorldPosition(v); if (s < all * .36 && Math.hypot(v.x - w.x, v.z - w.z) < s) top = p; }
      if (!own && top) turrets.push(top); } }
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
  const wm = new Map(chain.map(o => [o, new THREE.Matrix4()])), still = chain.filter(o => !idx.has(o)).map(o => ({o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone()})); // drawn as part of the fixed body: a slight sway of such a group must not move the mounts on it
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
  for (const t of tur) { const ty = t.own.flatMap(m => m.wt || ['main']); t.free = !tur.some(q => q !== t && Math.abs(wrap(q.bearing - t.bearing)) > 1.5 && q.own.some(m => (m.wt || ['main']).some(k => ty.includes(k)))) || Math.abs(t.wpos.x) < .8 && !t.on; } // a mount on the centre line can turn all the way round
  // rest elevation of the main barrel: from its own rotation, or read from the muzzle line of a long gun
  if (T0?.bar) { const q = T0.own[0]; let el = -T0.barRest; if (Math.abs(el) < .02 && q) { const b = T0.bar.getWorldPosition(new THREE.Vector3()), dy = q.w.y - b.y, dz = Math.hypot(q.w.x - b.x, q.w.z - b.z); if (dz > 3 && dy / dz > .3) el = Math.atan2(dy, dz); } T0.elev = el; T0.long = q ? q.w.distanceTo(T0.bar.getWorldPosition(new THREE.Vector3())) > 1.6 : false;
    const W = def?.weapons?.[def.mainW ?? 0]; if (q && T0.long && W?.range >= 300 && /artillery|shell|rail|plasma/.test(W.type)) ud.recoil = Math.max((ud.recoil || 0) * 1.6, q.w.distanceTo(T0.bar.getWorldPosition(new THREE.Vector3())) * (W.range > 1500 ? .19 : .15)); } // long guns kick back a good part of their length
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
  return {root, ud, parts, dyn, chain, still, wm, tur, turO: [...tur].sort((a, b) => { const k = t => { let n = 0; for (let q = t.on; q; q = q.on) n++; return n; }; return k(a) - k(b); }), gun, legs, // turO: a mount that rides on another one is posed after it
    stride, muzzles: mz, nano: pt(u0), nanos: (ud.nanos || []).map(pt).filter(Boolean), bay: pt(ud.bombBay?.isObject3D ? ud.bombBay : null), box, footprint: ud.footprint || null,
    animated: !!ud.anim && dyn.some(o => !turrets.includes(o) && o !== ud.barrel) || !!ud.sunTrack || !!ud.setWind, spin: typeof ud.spin === 'number' ? ud.spin : 0,
    mats: dyn.map(() => new THREE.Matrix4()), rest: null, hasPivot: tur.length > 0};
}

// ---------- one draw call per material ----------
// All parts of a model that share a material are one geometry. Every point knows its moving node (aNode, 0 = the body), every instance knows where the
// matrices of its nodes start in one small table for all models (aBase): three rows of numbers per node, sent once per picture.
const NW = 128, NODES = {value: null}, NODE_VS = `
#ifdef USE_INSTANCING
attribute float aNode, aBase; uniform highp sampler2D uNodes; mat4 nIM;
mat4 nodeIM() { if (aNode < .5 || aBase < .5) return instanceMatrix; int k = int(aNode + aBase - 1.5), y = k / ${NW}, x = (k - y * ${NW}) * 3;
  vec4 a = texelFetch(uNodes, ivec2(x, y), 0), b = texelFetch(uNodes, ivec2(x + 1, y), 0), c = texelFetch(uNodes, ivec2(x + 2, y), 0);
  return instanceMatrix * mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); }
#define instanceMatrix nIM
#ifdef NODE_COL
#ifdef USE_INSTANCING_COLOR
vec3 nIC; vec3 nodeIC() { vec3 c = vec3(instanceColor.r - floor(instanceColor.r / ${PACK}.) * ${PACK}., instanceColor.gb); NODE_DIM return c; }
#define instanceColor nIC
#endif
#endif
#endif
`, noCompile = THREE.Material.prototype.onBeforeCompile;
function nodePatch(m) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m), team = !!m.paintRow, lamp = !!m.isMeshBasicMaterial;
  m.onBeforeCompile = function (s, r) {
    if (prev !== noCompile) prev.call(m, s, r); s.uniforms.uNodes = NODES; // faction paint takes its team out of the red channel itself (play_paint.js)
    const head = (team || m.isShaderMaterial || m.isMeshDepthMaterial ? '' : '#define NODE_COL\n') + NODE_VS.replace('NODE_DIM', lamp ? 'if (aBase > .5 && c.g < .8 && c.g < c.b * 1.4) c = c * c * c;' : ''); // lamps go out on wrecks and on switched-off buildings
    s.vertexShader = s.vertexShader.replace(/void\s+main\s*\(\s*\)\s*\{/, q => head + q + '\n#ifdef USE_INSTANCING\nnIM = nodeIM();\n#if defined(NODE_COL) && defined(USE_INSTANCING_COLOR)\nnIC = nodeIC();\n#endif\n#endif\n');
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '|node' + (team ? 't' : '') + (lamp ? 'l' : ''); m.needsUpdate = true; return m;
}
const nodeMats = new Map(), nodeOwn = new WeakSet();
// shared materials get a second version for the match, materials that a model animates itself are extended in place
function nodeMaterial(mat) {
  if (mat.isShaderMaterial && !mat.uniforms?.t || !isFixed(mat) && !mat.isShaderMaterial && ![...shared.values()].includes(mat)) { if (!nodeOwn.has(mat)) { nodeOwn.add(mat); nodePatch(mat); } return mat; }
  let m = nodeMats.get(mat); if (!m) { m = mat.clone(); if (mat.isShaderMaterial) m.uniforms = {...mat.uniforms}; nodePatch(m); nodeMats.set(mat, m); } return m;
}
// Shadows: one simplified body per model. Its material exists only while the shadow map is drawn, so the model costs nothing extra in the picture itself.
const SHADOW = [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide].map(side => { const m = new THREE.MeshBasicMaterial({side}); m.visible = false; return m; }); let nodeDepth = null;
export function hookShadows(renderer) { const S = renderer.shadowMap; if (S.hooked) return; S.hooked = true; const f = S.render; S.render = function (...a) { for (const m of SHADOW) m.visible = true; try { f.apply(this, a); } finally { for (const m of SHADOW) m.visible = false; } }; }
// joins parts. rest: node matrices to bake in (null = keep the node number per point), bare: places only, big: only the big pieces of each part
function fuse(parts, {rest = null, bare = false, big = false} = {}) {
  let nv = 0, ni = 0; const count = p => big ? Math.min(p.nb, p.geo.index.count) : p.geo.index.count; for (const p of parts) { nv += p.geo.attributes.position.count; ni += count(p); }
  const col = !bare && !!parts[0].geo.attributes.color, P = new Float32Array(nv * 3), N = bare ? null : new Float32Array(nv * 3), C = col ? new Float32Array(nv * 3) : null, K = rest ? null : new Float32Array(nv), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni), nm = new THREE.Matrix3(); let v = 0, o = 0;
  for (const p of parts) {
    const A = p.geo.attributes, n = A.position.count, M = rest && p.node >= 0 ? rest[p.node] : null; P.set(A.position.array.subarray(0, n * 3), v * 3); if (N) N.set(A.normal.array.subarray(0, n * 3), v * 3); if (C && A.color) C.set(A.color.array.subarray(0, n * 3), v * 3); if (K) K.fill(p.node + 1, v, v + n);
    if (M) { const e = M.elements, g = nm.getNormalMatrix(M).elements; for (let i = v * 3; i < (v + n) * 3; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; P[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (N) { const a = N[i], b = N[i + 1], c = N[i + 2], X = g[0] * a + g[3] * b + g[6] * c, Y = g[1] * a + g[4] * b + g[7] * c, Z = g[2] * a + g[5] * b + g[8] * c, l = Math.hypot(X, Y, Z) || 1; N[i] = X / l; N[i + 1] = Y / l; N[i + 2] = Z / l; } } }
    const J = p.geo.index.array, c = count(p); for (let i = 0; i < c; i++) I[o++] = J[i] + v; v += n;
  }
  return geoOf(P, N, C, K, I);
}
function geoOf(P, N, C, K, I) { const g = new THREE.BufferGeometry(), at = (k, a, s) => a && g.setAttribute(k, new THREE.BufferAttribute(a, s)); at('position', P, 3); at('normal', N, 3); at('color', C, 3); at('aNode', K, 1); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; }
// welds points that lie closer together than a cell (same node, same colour, similar normal) and drops the triangles that vanish
function weld(g, cell) {
  const A = g.attributes, P = A.position.array, N = A.normal?.array, C = A.color?.array, K = A.aNode?.array, n = P.length / 3, size = 1 << Math.ceil(Math.log2(n * 2 + 2)), mask = size - 1, head = new Int32Array(size).fill(-1), to = new Int32Array(n), keep = new Int32Array(n), H = new Int32Array(n * 3), F = N || C ? new Int32Array(n) : null, q = 1 / cell; let m = 0;
  for (let i = 0; i < n; i++) {
    const x = Math.round(P[i * 3] * q), y = Math.round(P[i * 3 + 1] * q), z = Math.round(P[i * 3 + 2] * q), k = K ? K[i] : 0; let f = 0; if (N) f = (Math.round(N[i * 3] * 1.3) + 1) * 9 + (Math.round(N[i * 3 + 1] * 1.3) + 1) * 3 + Math.round(N[i * 3 + 2] * 1.3) + 1; if (C) f += 27 * ((C[i * 3] * 63 | 0) + 64 * (C[i * 3 + 1] * 63 | 0) + 4096 * (C[i * 3 + 2] * 63 | 0));
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(k, 2654435) ^ Math.imul(f, 961748927)) & mask;
    for (;;) { const v = head[h]; if (v < 0) { head[h] = m; keep[m] = i; H[m * 3] = x; H[m * 3 + 1] = y; H[m * 3 + 2] = z; if (F) F[m] = f; to[i] = m++; break; } if (H[v * 3] === x && H[v * 3 + 1] === y && H[v * 3 + 2] === z && (!K || K[keep[v]] === k) && (!F || F[v] === f)) { to[i] = v; break; } h = h + 1 & mask; }
  }
  const J = g.index.array, I = new (m > 65535 ? Uint32Array : Uint16Array)(J.length); let o = 0; const same = (a, b) => a === b || H[a * 3] === H[b * 3] && H[a * 3 + 1] === H[b * 3 + 1] && H[a * 3 + 2] === H[b * 3 + 2] && (!K || K[keep[a]] === K[keep[b]]);
  for (let i = 0; i < J.length; i += 3) { const a = to[J[i]], b = to[J[i + 1]], c = to[J[i + 2]]; if (same(a, b) || same(b, c) || same(a, c)) continue; I[o++] = a; I[o++] = b; I[o++] = c; }
  const pick = (S, w) => { if (!S) return null; const T = new Float32Array(m * w); for (let i = 0; i < m; i++) for (let k = 0; k < w; k++) T[i * w + k] = S[keep[i] * w + k]; return T; }; g.dispose(); return geoOf(pick(P, 3), pick(N, 3), pick(C, 3), pick(K, 1), I.slice(0, o));
}
const byMat = parts => { const g = new Map(); for (const p of parts) { let l = g.get(p.mat); if (!l) g.set(p.mat, l = []); l.push(p); } return g; };
// everything the pictures of a model are drawn with, made when the first one appears
function drawSet(p) {
  const L = p.box.getSize(new THREE.Vector3()).length(), out = [], solid = new Map();
  for (const [mat, l] of byMat(p.parts)) out.push({geo: fuse(l), mat: nodeMaterial(mat), ol: l[0].ol});
  for (const q of p.parts) if (!q.ol && !q.mat.transparent && !q.mat.isMeshBasicMaterial && q.nb && q.geo.boundingSphere.radius > L * .075) { const s = q.mat.shadowSide ?? q.mat.side; let l = solid.get(s); if (!l) solid.set(s, l = []); l.push(q); } // lamps and tiny parts: nobody sees their shadow
  for (const [side, l] of solid) out.push({geo: weld(fuse(l, {bare: true, big: true}), Math.min(.1 / p.s, L * .012)), mat: SHADOW[side], shadow: true});
  return out;
}
// The same pictures with fewer triangles, for models that are far away: points closer together than a cell become one. LODS: size of a cell in metres. A step is used when its cell is smaller than LODPX pixels
const LODS = [.14, .3], LODPX = 1.05, KEEPS = ['position', 'normal', 'color', 'aNode'];
function coarse(p, i) { return p.draw.map(q => { const g = new THREE.BufferGeometry(); for (const k of KEEPS) if (q.geo.attributes[k]) g.setAttribute(k, q.geo.attributes[k]); g.setIndex(q.geo.index); return {...q, geo: weld(g, LODS[i] * (q.shadow ? 1.4 : 1) / p.s)}; }); }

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
// send only the part of an instance buffer that is in use
export function used(a, n) { a.clearUpdateRanges(); if (n > 0) { a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }
export class CutBatch {
  constructor(scene, geo, mat, shadow = false, receive = shadow) { this.scene = scene; this.src = geo; this.mat = mat; this.shadow = shadow; this.receive = receive; this.n = 0; this.cap = 0; this.m = null; }
  grow() {
    const cap = Math.max(8, this.cap * 2), g = new THREE.BufferGeometry(), old = this.m; for (const k in this.src.attributes) g.setAttribute(k, this.src.attributes[k]); g.setIndex(this.src.index); for (const q of this.src.groups) g.addGroup(q.start, q.count, q.materialIndex);
    const cut = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); cut.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCut', cut);
    const m = new THREE.InstancedMesh(g, this.mat, cap); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = this.shadow; m.receiveShadow = this.receive; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; if (this.shadow) m.customDepthMaterial = cutDepth ||= cutPatch(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide}));
    if (this.order) m.renderOrder = this.order; if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.instanceColor.array.set(old.instanceColor.array); cut.array.set(this.cut.array); } this.dispose(); this.m = m; this.cut = cut; this.cap = cap; this.scene.add(m);
  }
  add(M, col, y = 1e9, sign = 1) { if (this.n >= this.cap) this.grow(); const i = this.n++; this.m.setMatrixAt(i, M); this.m.setColorAt(i, col); this.cut.array[i * 2] = y; this.cut.array[i * 2 + 1] = sign; }
  end() { const m = this.m; if (!m) return; m.count = this.n; m.visible = this.n > 0; used(m.instanceMatrix, this.n); used(m.instanceColor, this.n); used(this.cut, this.n); }
  dispose() { if (this.m) { this.scene.remove(this.m); this.m.geometry.deleteAttribute('aCut'); this.m.dispose(); this.m = null; } }
}

// Guns rise over what stands in their way. For every tilting barrel: the lowest tilt per direction (CL steps round) at which it passes above the hull, the bridge and
// the other mounts. More than CMAX would point visibly away from the target: there another mount fires (hold), or the gun keeps its aim.
const TAU = Math.PI * 2, CL = 72, CMAX = .24, LOW = -.2, SINT = Float64Array.from({length: CL}, (_, i) => Math.sin(i / CL * TAU)), COST = Float64Array.from({length: CL}, (_, i) => Math.cos(i / CL * TAU));
function clearance(p) {
  const T = p.tur.filter(t => t.bar || t.sb); if (!T.length || !p.def?.weapons?.length) return; const v = new THREE.Vector3(), w = new THREE.Vector3(), I = new THREE.Matrix4(), at = n => n < 0 ? I : p.rest[n], sub = (n, o) => { for (let q = n < 0 ? null : p.dyn[n]; q; q = q.parent) if (q === o) return true; return false; }, S = Math.max(.5, p.box.getSize(w).length() * .012), PT = new Map();
  const once = l => { // the corners and edges that triangles share are looked at once
    const n = l.length / 3, F = new Float64Array(l), size = 1 << Math.ceil(Math.log2(n * 2 + 2)), mask = size - 1, head = new Int32Array(size).fill(-1); let m = 0; for (let i = 0; i < n; i++) { const x = F[i * 3], y = F[i * 3 + 1], z = F[i * 3 + 2]; let h = (Math.imul(Math.round(x * 4096), 73856093) ^ Math.imul(Math.round(y * 4096), 19349663) ^ Math.imul(Math.round(z * 4096), 83492791)) & mask; for (;;) { const v = head[h]; if (v < 0) { head[h] = m; F[m * 3] = x; F[m * 3 + 1] = y; F[m * 3 + 2] = z; m++; break; } if (Math.abs(F[v * 3] - x) + Math.abs(F[v * 3 + 1] - y) + Math.abs(F[v * 3 + 2] - z) < 1e-6) break; h = h + 1 & mask; } } return F.subarray(0, m * 3); };
  const pts = i => { let l = PT.get(i); if (l) return l; const q = p.parts[i], A = q.geo.attributes.position, J = q.geo.index.array, M = at(q.node), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); l = []; for (let j = 0; j < J.length; j += 3) { a.fromBufferAttribute(A, J[j]).applyMatrix4(M); b.fromBufferAttribute(A, J[j + 1]).applyMatrix4(M); c.fromBufferAttribute(A, J[j + 2]).applyMatrix4(M); const n = Math.min(24, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), a.distanceTo(c)) / S)); for (let x = 0; x <= n; x++) for (let y = 0; y <= n - x; y++) l.push(a.x + (b.x - a.x) * x / n + (c.x - a.x) * y / n, a.y + (b.y - a.y) * x / n + (c.y - a.y) * y / n, a.z + (b.z - a.z) * x / n + (c.z - a.z) * y / n); } l = once(l); PT.set(i, l); return l; };
  for (const t of T) {
    const bar = t.bar || t.sb, bi = p.dyn.indexOf(bar); if (bi < 0) continue; const el = t.bar ? t.elev || 0 : -bar.rotation.x, piv = v.setFromMatrixPosition(p.rest[bi]).clone(), ax = t.wpos, off = Math.hypot(piv.x - ax.x, piv.z - ax.z) * Math.sign((piv.x - ax.x) * Math.sin(t.bearing) + (piv.z - ax.z) * Math.cos(t.bearing) || 1);
    // the barrel as slices along its line: half width and how far it hangs below the line
    const N = 24, W = new Float32Array(N), D = new Float32Array(N), c0 = Math.cos(el), s0 = Math.sin(el); let len = 0; const own = []; p.parts.forEach((q, i) => { if (q.ol || q.mat.transparent || !sub(q.node, bar)) return; const l = pts(i), sb = Math.sin(t.bearing), cb = Math.cos(t.bearing); for (let k = 0; k < l.length; k += 3) { const x = l[k] - piv.x, y = l[k + 1] - piv.y, z = l[k + 2] - piv.z, f = x * sb + z * cb; own.push(Math.abs(x * cb - z * sb), y * c0 - f * s0, f * c0 + y * s0); } });
    for (let k = 2; k < own.length; k += 3) len = Math.max(len, own[k]); if (len < .8) continue; for (let k = 0; k < own.length; k += 3) { const z = own[k + 2]; if (z < 0) continue; const i = Math.min(N - 1, z / len * N | 0); W[i] = Math.max(W[i], own[k]); D[i] = Math.max(D[i], -own[k + 1]); }
    const lo = new Float32Array(CL).fill(LOW), no = new Uint8Array(CL), m = .05 / p.s; p.parts.forEach((q, i) => { if (q.ol || q.mat.transparent || sub(q.node, t.o)) return; const l = pts(i); // everything that does not turn with this mount
      for (let k = 0; k < l.length; k += 3) { const y = l[k + 1] - piv.y; if (y < -len * .5 - 2) continue; const x = l[k] - ax.x, z = l[k + 2] - ax.z, r = Math.sqrt(x * x + z * z); if (r - off > len || r < .3) continue; const a = Math.atan2(x, z), span = Math.min(CL >> 1, Math.ceil(Math.asin(Math.min(1, (W[0] + 1) / r)) / TAU * CL) + 1), k0 = Math.round(a / TAU * CL);
        for (let j = -span; j <= span; j++) { const g = ((k0 + j) % CL + CL) % CL; if (no[g] && lo[g] >= CMAX - 1e-6) continue; const sh = SINT[g], ch = COST[g], f = x * sh + z * ch - off; if (f < len * .06) continue; const R2 = f * f + y * y; if (R2 > len * len) continue; const R = Math.sqrt(R2), n = Math.min(N - 1, R / len * N | 0); if (Math.abs(x * ch - z * sh) > W[n] + m) continue;
          const q = (D[n] + m) / R; if (y <= 0 && lo[g] >= 0 && q < 1 && (D[n] + m) <= -y) continue; const need = Math.atan2(y, f) + Math.asin(Math.min(1, q)); if (need > CMAX) no[g] = 1; else if (need > lo[g]) lo[g] = need; } } });
    const wide = lo.slice(); for (let g = 0; g < CL; g++) wide[g] = Math.max(lo[g], lo[(g + 1) % CL], lo[(g + CL - 1) % CL]); for (let r = 0; r < 2; r++) for (let g = 0; g < CL * 2; g++) { const i = g % CL, j = (g + CL - 1) % CL, b = CL - 1 - i, e = (b + 1) % CL; wide[i] = Math.max(wide[i], wide[j] - .09); wide[b] = Math.max(wide[b], wide[e] - .09); } // it starts to rise before it gets there
    if (wide.some(x => x > LOW + .01)) t.lo = wide; if (no.some(x => x) && !no.every(x => x)) t.no = no.map((x, g) => x || no[(g + 1) % CL] || no[(g + CL - 1) % CL] ? 1 : 0);
  }
  // blocked arcs count only where another mount of the same kind can take over; hold[i]: the direction this mount keeps while the target is in such an arc
  const open = T.map(t => t.no); T.forEach((t, i) => { const A = open[i]; t.no = null; if (!A || Math.abs(t.wpos.x) > .8 || p.legs) return; const B = A.map((x, g) => x && T.some((q, j) => j !== i && q.main === t.main && q.own.length && !(open[j]?.[g])) ? 1 : 0); if (!B.some(x => x) || B.every(x => x)) return; t.no = B;
    t.hold = holds(B); });
}
// hold angles of a blocked arc: near its edges the mount waits there, in the middle it swings to the other edge, round the free side
function holds(B) { const H = new Float32Array(CL);
    for (let g = 0; g < CL; g++) { if (!B[g]) continue; let a = 0, b = 0; while (B[(g - a + CL * 2) % CL]) a++; while (B[(g + b) % CL]) b++; const m = Math.min(1, Math.max(.3, 5 / (a + b))), k = Math.max(0, Math.min(1, (a / (a + b) - .5) / m + .5)); H[g] = (-a - (CL - a - b) * k) / CL * TAU; } return H;
}
// A side mount with a fixed arc of its own: the model says userData.arc = [middle, half width] (own frame). Outside it another mount fires.
function arcs(p) { for (const t of p.tur) { const q = t.o.userData.arc; if (!q) continue; const B = new Uint8Array(CL).map((_, g) => Math.abs(wrap(g / CL * TAU - q[0])) > q[1] || t.no?.[g] ? 1 : 0); if (!B.some(x => x) || B.every(x => x)) continue; t.no = B; t.hold = holds(B); } }
// is direction a (own frame of the model) blocked for this mount, while another one is free to fire there?
export const blocked = (t, a) => !!t.no && !!t.no[((Math.round(a / TAU * CL) % CL) + CL) % CL];
const holdOf = (t, a) => { if (!t.no) return 0; const u = ((a / TAU * CL) % CL + CL) % CL, i = Math.floor(u), k = u - i; return t.hold[i % CL] + wrap(t.hold[(i + 1) % CL] - t.hold[i % CL]) * k; };
const lowest = (t, a) => { if (!t.lo) return LOW; const u = ((a / TAU * CL) % CL + CL) % CL, i = Math.floor(u), k = u - i; return t.lo[i % CL] * (1 - k) + t.lo[(i + 1) % CL] * k; };

export class ModelBank {
  constructor(scene, catalogs, getDef, maxShade = 1200) { // maxShade: most contact shadows at once (units and buildings of both sides)
    this.scene = scene; this.getDef = getDef; this.node = new Float32Array(NW * 8 * 12); this.nNode = 0; this.cat = new Map(); this.protos = new Map(); this.ghosts = new Map();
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
    p.meshes = []; p.cap = p.n = p.nInk = 0; p.key = key;
    this.pose(p, null); p.rest = p.mats.map(m => m.clone()); try { clearance(p); } catch (e) { console.warn('no clearance', id, f, e); } arcs(p);
    this.protos.set(key, p); return p;
  }
  // Models made before the match, for at most ms: building one takes from ten to some hundred ms, which would be seen as a stop of the picture later. Returns what is left
  async preload(list, ms, told) {
    const t0 = performance.now(); let t1 = t0, i = 0; for (; i < list.length && performance.now() - t0 < ms; i++) { const p = this.proto(...list[i]); p.draw ||= drawSet(p); if (performance.now() - t1 > 60) { told?.(i / list.length); await new Promise(r => setTimeout(r, 0)); t1 = performance.now(); } } return list.slice(i);
  }
  // refresh the matrices of the moving nodes. s: {t, walk, tr: main aim (rel. yaw), tp: pitch, sec: second aim | null, door, sun:[az, el], wind:[dir, k], aim: bool}
  pose(p, s) {
    if (!p.dyn.length) return p.mats; const ud = p.ud;
    if (s) {
      if (s.sun && ud.sunTrack) ud.sunTrack(s.sun[0], s.sun[1]); if (s.wind && ud.setWind) ud.setWind(s.wind[0], s.wind[1]);
      if (ud.anim && s.t !== undefined) try { ud.anim(s.t, s.walk || 0); } catch (e) { ud.anim = null; }
      for (const q of p.still) { q.o.position.copy(q.p); q.o.rotation.copy(q.r); q.o.scale.copy(q.s); }
      if (s.hold) { for (const g of p.gun) { const z = g.o.rotation.z; g.o.position.copy(g.p); g.o.rotation.copy(g.r); g.o.scale.copy(g.s); if (s.fire) g.o.rotation.z = z; } for (const t of p.tur) for (const o of [t.o, t.bar]) if (o) { const r0 = o.userData.r0; o.rotation.x = r0.x; if (!s.fire) o.rotation.z = r0.z; if (o === t.bar) o.rotation.y = r0.y; } if (!s.aim) for (const t of p.tur) { t.o.rotation.y = t.rest; if (t.bar) t.bar.rotation.x = t.barRest; } } // guns never search on their own; barrels spin only while firing
      if (s.aim) for (const t of p.turO) {
        const A = t.main || s.sec == null ? s.mA : s.sA, a = A ? Math.atan2(A.x - t.wpos.x, A.z - t.wpos.z) : t.main || s.sec == null ? s.tr : s.sec, ride = t.on ? t.on.o.rotation.y - t.on.rest : 0, rel = wrap(a + holdOf(t, a) - t.bearing - ride), lim = t === p.tur[0] || t.free || t.no ? 9 : 2.45;
        t.o.rotation.y = t.rest + (Math.abs(rel) > lim ? 0 : rel);
        const low = lowest(t, t.bearing + ride + t.o.rotation.y - t.rest);
        if (t.bar) t.bar.rotation.x = t.long ? t.barRest - (Math.max(low, s.idle ? t.elev : s.tp) - t.elev) : t.barRest - Math.max(0, low - (t.elev || 0));
        else if (t.sb && s.mA) { const q = t.main ? s.tp : s.sp; if (q != null) t.sb.rotation.x = -Math.max(low, q); }
      }
      if (s.door !== undefined && ud.openDoors) ud.openDoors(s.door);
      if (s.unf !== undefined && ud.unfold) ud.unfold(s.unf);
      if (ud.recoil && ud.barrel) { const b = ud.barrel, p0 = b.userData.p0 ||= b.position.clone(), k = (s.rec || 0) * ud.recoil; b.rotation.x -= .05 * (s.rec || 0) * (s.rec || 0) * (s.rec || 0); /* the muzzle jumps */ b.position.set(p0.x, p0.y + Math.sin(b.rotation.x) * k, p0.z - Math.cos(b.rotation.x) * k); }
    }
    for (const o of p.chain) { o.updateMatrix(); const w = p.wm.get(o), par = p.wm.get(o.parent); if (par) w.multiplyMatrices(par, o.matrix); else w.copy(o.matrix); }
    for (let i = 0; i < p.dyn.length; i++) p.mats[i].copy(p.wm.get(p.dyn[i]));
    return p.mats;
  }
  // One tiny picture with every kind of material that models, building sites and their shadows can need. Drawn once before the match: the graphics driver makes its programs then, and not in the middle of a battle,
  // where each of them stops the game for up to half a second
  samples(M) {
    const out = [], seen = new Set(), white = new THREE.Color(1, 1, 1), once = k => !seen.has(k) && !!seen.add(k);
    for (const p of this.protos.values()) {
      for (const q of p.draw || []) { const A = q.geo.attributes; if (!once([q.mat.uuid, q.shadow, KEEPS.filter(k => A[k]).join()].join())) continue; const g = new THREE.BufferGeometry(); for (const k of KEEPS) if (A[k]) g.setAttribute(k, A[k]); g.setIndex(q.geo.index); g.setAttribute('aBase', new THREE.InstancedBufferAttribute(new Float32Array(1), 1));
        const m = new THREE.InstancedMesh(g, q.mat, 1); m.setMatrixAt(0, M); if (!q.ol && !q.shadow) m.setColorAt(0, white); m.frustumCulled = false; m.receiveShadow = !q.ol && !q.shadow; m.castShadow = !!q.shadow; if (q.shadow) m.customDepthMaterial = nodeDepth ||= nodePatch(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking})); this.scene.add(m); out.push(() => { this.scene.remove(m); m.dispose(); }); }
      for (const pt of p.parts) { if (pt.ol || !once('cut' + pt.mat.uuid)) continue; const solid = !pt.mat.transparent && !pt.mat.isMeshBasicMaterial, L = [new CutBatch(this.scene, fuse([pt], {rest: p.rest}), cutMaterial(pt.mat), false, solid)]; if (solid && once('cut shadow')) L.push(new CutBatch(this.scene, fuse([pt], {rest: p.rest, bare: true}), SHADOW[THREE.DoubleSide], true)); for (const b of L) { b.add(M, white); b.end(); out.push(() => { b.dispose(); b.src.dispose(); }); } }
    }
    return () => { for (const f of out) f(); };
  }
  // room for n pictures of this model. All its meshes share the places, colours and node numbers of the instances
  ensure(p, n) {
    if (n <= p.cap) return;
    const cap = Math.max(4, 1 << Math.ceil(Math.log2(n))), at = (k, w) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * w), w), o = p[k]; if (o) a.array.set(o.array); a.setUsage(THREE.DynamicDrawUsage); return p[k] = a; };
    const IM = at('IM', 16), IC = at('IC', 3), IB = at('IB', 1), old = p.meshes; p.draw ||= drawSet(p); p.lods ||= [p.draw];
    p.meshes = []; p.sets = p.lods.map(l => this.meshSet(p, l));
    for (const m of old) { this.scene.remove(m); m.dispose(); }
    p.cap = cap;
  }
  meshSet(p, draw) {
    const {IM, IC, IB} = p, set = draw.map(q => {
      q.geo.setAttribute('aBase', IB); const m = new THREE.InstancedMesh(q.geo, q.mat, 0); m.instanceMatrix = IM; if (!q.ol && !q.shadow) m.instanceColor = IC;
      m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.frustumCulled = false; m.count = 0; m.visible = false; m.receiveShadow = !q.ol && !q.shadow; m.castShadow = !!q.shadow; if (q.shadow) m.customDepthMaterial = nodeDepth ||= nodePatch(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking}));
      m.name = p.key + (q.ol ? ' ink' : q.shadow ? ' shadow' : ''); m.userData.ol = q.ol; this.scene.add(m); return m;
    }); p.meshes.push(...set); return set;
  }
  // which step this model is drawn with: by its nearest picture. A missing one is made later, at most one in a few pictures, and until then the finer one stays
  lodOf(p) { let k = 0; while (k < LODS.length && p.near * LODPX > LODS[k] * (this.ppu || 1e9)) k++; if (k >= p.lods.length) { if (this.lodAt > 0 || p.n < 1) return p.lods.length - 1; this.lodAt = 4; const l = coarse(p, p.lods.length - 1); p.lods.push(l); p.sets.push(this.meshSet(p, l)); return p.lods.length - 1; } return k; }
  // copies the node matrices of one picture into the table and returns where they start
  nodesOf(p, mats) {
    const n = mats.length; if (!n) return 1; const rest = mats === p.rest, one = p.shared && mats === p.mats; if (rest && p.bRest) return p.bRest; if (one && p.bOne) return p.bOne;
    const b = this.nNode, need = b + n; if (need * 12 > this.node.length) { const a = new Float32Array(this.node.length * 2); a.set(this.node); this.node = a; }
    const T = this.node; let o = b * 12; for (let i = 0; i < n; i++) { const e = mats[i].elements; T[o++] = e[0]; T[o++] = e[4]; T[o++] = e[8]; T[o++] = e[12]; T[o++] = e[1]; T[o++] = e[5]; T[o++] = e[9]; T[o++] = e[13]; T[o++] = e[2]; T[o++] = e[6]; T[o++] = e[10]; T[o++] = e[14]; }
    this.nNode = need; if (rest) p.bRest = b + 1; else if (one) p.bOne = b + 1; return b + 1;
  }
  begin() { this.lodAt = (this.lodAt || 0) - 1; this.nShade = this.nNode = 0; for (const p of this.protos.values()) { p.n = p.nInk = p.bRest = p.bOne = 0; p.near = 1e9; p.shared = false; if (p.cuts) for (const b of p.cuts) b.n = 0; } }
  // body: matrix of the entity (includes scale); mats: node matrices from pose(); far: skip the ink outline
  add(p, body, mats, col, far = false, team = -1, dist = 0) { // dist: from the camera
    if (dist < p.near) p.near = dist;
    const i0 = p.n; if (i0 >= p.cap) this.ensure(p, i0 + 1); p.n++; let i = i0; const M = p.IM.array, C = p.IC.array, B = p.IB.array;
    if (!far) { i = p.nInk++; if (i < i0) { M.copyWithin(i0 * 16, i * 16, i * 16 + 16); C.copyWithin(i0 * 3, i * 3, i * 3 + 3); B[i0] = B[i]; } } // those with ink lines stand first
    if (!far && p.contact && this.nShade < this.maxShade) this.shade.setMatrixAt(this.nShade++, tmpA.multiplyMatrices(body, p.contact));
    M.set(body.elements, i * 16); C[i * 3] = col.r + PACK * rowOf(team, p.f); C[i * 3 + 1] = col.g; C[i * 3 + 2] = col.b; B[i] = this.nodesOf(p, mats); // red also says whose paint: a team of the match, or the colour of the faction
  }
  end() {
    for (const p of this.protos.values()) if (p.cuts) for (const b of p.cuts) b.end();
    this.shade.count = this.nShade; used(this.shade.instanceMatrix, this.nShade);
    if (this.nNode) { const rows = Math.ceil(this.node.length / 12 / NW); if (!this.nodeT || this.nodeT.image.data !== this.node) { this.nodeT?.dispose(); this.nodeT = new THREE.DataTexture(this.node, NW * 3, rows, THREE.RGBAFormat, THREE.FloatType); } this.nodeT.needsUpdate = true; NODES.value = this.nodeT; }
    for (const p of this.protos.values()) if (p.cap) { used(p.IM, p.n); used(p.IC, p.n); used(p.IB, p.n); const on = p.n ? p.sets[this.lodOf(p)] : null; for (const l of p.sets) for (const m of l) { m.count = l !== on ? 0 : m.userData.ol ? p.nInk : p.n; m.visible = m.count > 0; } }
  }
  // a model cut off at height y: sign 1 keeps what is below, -1 what is above. For construction and upgrades; all of one type are one draw call per part
  addCut(p, body, col, team, y, sign) {
    p.cuts ||= (() => {
      const S = p.parts.filter(q => !q.ol), solid = S.filter(q => !q.mat.transparent && !q.mat.isMeshBasicMaterial), L = [...byMat(S)].map(([mat, l]) => { const b = new CutBatch(this.scene, fuse(l, {rest: p.rest}), cutMaterial(mat), false, solid.includes(l[0])); b.team = !!mat.paintRow; return b; });
      if (solid.length) L.push(new CutBatch(this.scene, weld(fuse(solid, {rest: p.rest, bare: true}), Math.min(.1 / p.s, p.r / p.s * .024)), SHADOW[THREE.DoubleSide], true)); return L; })();
    const row = rowOf(team, p.f); for (const b of p.cuts) { tmpC.copy(col); if (b.team) tmpC.r += PACK * row; b.add(body, tmpC, y, sign); }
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
    for (const p of this.protos.values()) { for (const m of p.meshes) { this.scene.remove(m); m.dispose(); } p.meshes = []; p.cap = 0; if (p.lods) for (const l of p.lods) for (const q of l) q.geo.dispose(); p.draw = p.lods = p.sets = null; if (p.cuts) for (const b of p.cuts) { b.dispose(); b.src.dispose(); } p.cuts = null; for (const pt of p.parts) pt.geo.dispose(); }
    this.nodeT?.dispose(); this.nodeT = null;
    this.scene.remove(this.shade); this.shade.material.alphaMap?.dispose(); this.shade.material.dispose(); this.shade.geometry.dispose(); this.shade.dispose(); this.ghostOk.dispose(); this.ghostBad.dispose(); this.ghosts.clear();
  }
  ghostCopy(id, f) { const g = this.ghost(id, f), h = new THREE.Group(), n = g.userData.inner.clone(); h.add(n); h.userData.inner = n; return h; } // shares geometry and materials
  setGhostOk(h, ok) { h.userData.inner.traverse(o => { if (o.isMesh) o.material = ok ? this.ghostOk : this.ghostBad; }); }
}
const tmpC = new THREE.Color(), tmpA = new THREE.Matrix4(), wrap = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
