// Playtest world: wraps maps.js (when it works) or builds a small fallback island map.
// Returns {map: render handle, world: plain query object for the sim}. Water is always at y = 0 in the playtest scene.
import {DMath as Math} from './dmath.js'; // same bits in every browser
import * as THREE from 'three';
import {P, toon, toonSoft, cyl, sph} from './lib.js';

export const FALLBACK_MAPS = [
  {id: 'fb_isles', name: 'Twin Isles (built-in)', biome: 'temperate', size: 1100, players: 2, metal: 'nodes', water: 'Channel between two islands', weather: 'Clear', blurb: 'Built-in test map: two grassy islands joined by shallow fords.'},
  {id: 'fb_plate', name: 'Steel Plate (built-in)', biome: 'metal', size: 900, players: 2, metal: 'everywhere', water: 'Small lakes', weather: 'Clear', blurb: 'Built-in test map: every tile is metal.'}
];

function noise2(seed) {
  const p = new Uint8Array(512); let s = seed;
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const g = (h, x, y) => ((h & 1) ? x : -x) + ((h & 2) ? y : -y);
  const f = t => t * t * t * (t * (t * 6 - 15) + 10);
  const n = (x, y) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y);
    const u = f(x), v = f(y), a = p[X] + Y, b = p[X + 1] + Y;
    return (1 - v) * ((1 - u) * g(p[a], x, y) + u * g(p[b], x - 1, y)) + v * ((1 - u) * g(p[a + 1], x, y - 1) + u * g(p[b + 1], x - 1, y - 1));
  };
  return (x, y, o = 4) => { let a = 0, amp = 1, fr = 1, t = 0; for (let i = 0; i < o; i++) { a += n(x * fr, y * fr) * amp; t += amp; amp *= .5; fr *= 2; } return a / t; };
}

function fallbackMap(id) {
  const meta = FALLBACK_MAPS.find(m => m.id === id) || FALLBACK_MAPS[0], S = meta.size, half = S / 2, plate = meta.metal === 'everywhere';
  const nz = noise2(plate ? 77 : 1234);
  const starts = [{x: -half * .62, z: half * .55}, {x: half * .62, z: -half * .55}];
  const raw = (x, z) => {
    const u = x / half, v = z / half;
    let h;
    if (plate) h = 6 + nz(u * 2.2, v * 2.2) * 14 - Math.max(0, 1 - Math.hypot(u, v) / .25) * 16;
    else {
      const d1 = Math.hypot(u + .5, v - .45), d2 = Math.hypot(u - .5, v + .45);
      h = 22 * Math.max(0, 1 - Math.min(d1, d2) / .75) - 7 + nz(u * 3, v * 3) * 12 + Math.max(0, nz(u * 1.3 + 5, v * 1.3) * 30 - 6);
      h -= Math.max(0, Math.hypot(u, v) - .92) * 60;
      const ford = Math.abs(u + v) < .12 && Math.abs(u - v) < .9; if (ford) h = Math.max(h, -1.2 + nz(u * 9, v * 9) * 1.5);
    }
    for (const s of starts) { const d = Math.hypot(x - s.x, z - s.z); if (d < 60) h = h + (8 - h) * Math.max(0, Math.min(1, (60 - d) / 25)); }
    return h;
  };
  const N = 160, W = N + 1, step = S / N, H = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = raw(-half + i * step, -half + j * step);
  let height = (x, z) => {
    const fx = Math.max(0, Math.min(N - 1e-4, (x + half) / step)), fz = Math.max(0, Math.min(N - 1e-4, (z + half) / step)), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * W + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + W] * (1 - a) + H[k + W + 1] * a) * b;
  };
  // nodes, vents, trees
  let seed = 99; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const nodes = [], vents = [], trees = [];
  if (!plate) for (const s of starts) for (let k = 0, t = 0; k < 4 && t < 200; t++) { const a = R() * 6.28, r = 26 + R() * 30, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (height(x, z) > 1 && !nodes.some(n => Math.hypot(n.x - x, n.z - z) < 16)) { nodes.push({x, z, amount: 1}); k++; } }
  if (!plate) for (let k = 0, t = 0; k < 22 && t < 4000; t++) { const x = (R() - .5) * S * .9, z = (R() - .5) * S * .9; if (height(x, z) > 1.5 && !nodes.some(n => Math.hypot(n.x - x, n.z - z) < 40)) { nodes.push({x, z, amount: .8 + R() * .5}); k++; } }
  for (let k = 0, t = 0; k < 4 && t < 4000; t++) { const x = (R() - .5) * S * .8, z = (R() - .5) * S * .8; if (height(x, z) > 2 && !starts.some(s => Math.hypot(s.x - x, s.z - z) < 90) && !nodes.some(n => Math.hypot(n.x - x, n.z - z) < 20)) { vents.push({x, z}); k++; } }
  if (!plate) for (let t = 0; trees.length < 420 && t < 20000; t++) {
    const x = (R() - .5) * S * .96, z = (R() - .5) * S * .96, h = height(x, z);
    if (h < 2 || h > 26 || nz(x / S * 6, z / S * 6) < 0 || starts.some(s => Math.hypot(s.x - x, s.z - z) < 75) || nodes.some(n => Math.hypot(n.x - x, n.z - z) < 10)) continue;
    trees.push({x, z, r: 3, s: .8 + R() * .6, v: R()});
  }
  const metalAt = (x, z) => { if (plate) return 1; let m = .06; for (const n of nodes) { const d = Math.hypot(x - n.x, z - n.z); if (d < 8) m = Math.max(m, n.amount * Math.min(1, (8 - d) / 4)); } return m; };
  // render
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2), pos = geo.attributes.position, col = [], c = new THREE.Color();
  for (let k = 0; k < pos.count; k++) {
    const i = k % W, j = Math.floor(k / W), h = H[j * W + i]; pos.setY(k, h);
    if (plate) c.set(h < 0 ? 0x5a6470 : (i + j) % 2 ? 0x8d96a3 : 0x828b98); else c.set(h < -1 ? 0xb59d6d : h < 1.6 ? 0xf0dc9a : h < 14 ? 0x7ccf4e : h < 24 ? 0x5fb043 : 0x9a9284);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ter = new THREE.Mesh(geo, toonSoft(0xffffff, {vertexColors: true})); ter.receiveShadow = true; ter.name = 'terrain'; group.add(ter);
  const hf = heightField(geo, S, 0); height = hf.height;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(S * 1.6, S * 1.6).rotateX(-Math.PI / 2), toon(plate ? 0x3f8fb0 : 0x3fb5ff, {transparent: true, opacity: .72}));
  water.position.y = 0; water.renderOrder = 2; group.add(water);
  // nodes and vents
  for (const n of nodes) { const r = new THREE.Mesh(new THREE.RingGeometry(4.5, 5.6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x7fe6ff, transparent: true, opacity: .8, depthWrite: false})); r.position.set(n.x, height(n.x, n.z) + .3, n.z); group.add(r); }
  for (const v of vents) { const r = new THREE.Mesh(new THREE.CircleGeometry(3, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xff8a3a})); r.position.set(v.x, height(v.x, v.z) + .3, v.z); group.add(r); }
  const hemi = new THREE.HemisphereLight(0xffffff, 0x667755, 1.2), sun = new THREE.DirectionalLight(0xfff4e0, 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -half, right: half, top: half, bottom: -half, near: 1, far: S * 2.4}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .8;
  sun.position.set(-half * .5, S * .8, half * .3); group.add(hemi, sun, sun.target);
  const fog = new THREE.Fog(0x9fd6ff, S * .9, S * 3);
  return {
    meta, render: {group, sun, hemi, update() { hf.refresh(); }, dispose() { group.traverse(o => o.geometry?.dispose?.()); group.removeFromParent(); }, apply(scene) { scene.fog = fog; scene.background = new THREE.Color(0x9fd6ff); }},
    world: {size: S, x0: -half, z0: -half, height, metalAt, metalKind: meta.metal, nodes, vents, starts, wind: {dir: .7, strength: .6}, trees, hasWater: true, flatten: hf.flatten, dumpGround: hf.dumpGround, loadGround: hf.loadGround, step: hf.step},
    trees
  };
}

// Editable height field on top of a terrain mesh: fast lookups for the sim, and building pads can be levelled (sim + visuals together).
// geo: PlaneGeometry-style vertices in rows (W x W) with world size S centred on 0; base: y offset (water level) subtracted for the sim.
function heightField(geo, S, base) {
  const pos = geo.attributes.position, W = Math.round(Math.sqrt(pos.count)), N = W - 1, half = S / 2, step = S / N, H = new Float32Array(W * W);
  for (let k = 0; k < H.length; k++) H[k] = pos.getY(k) - base; const H0 = H.slice(); // H0: the untouched land, a saved match keeps only what differs
  const hf = {dirty: false,
    height(x, z) {
      const fx = Math.max(0, Math.min(N - 1e-4, (x + half) / step)), fz = Math.max(0, Math.min(N - 1e-4, (z + half) / step)), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * W + i;
      // on the same two triangles that are drawn, so whatever stands on the ground also looks like it
      return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + W] - H[k]) * b : H[k + W + 1] + (H[k + W] - H[k + W + 1]) * (1 - a) + (H[k + 1] - H[k + W + 1]) * (1 - b);
    },
    step,
    dumpGround() { let n = 0; for (let k = 0; k < H.length; k++) if (H[k] !== H0[k]) n++; const at = new Uint32Array(n), y = new Float32Array(n); n = 0; for (let k = 0; k < H.length; k++) if (H[k] !== H0[k]) { at[n] = k; y[n++] = H[k]; } return {at, y}; },
    loadGround(at, y) { for (let i = 0; i < at.length; i++) { H[at[i]] = y[i]; pos.setY(at[i], y[i] + base); } hf.dirty = true; },
    // Level a w x d pad at height y. Around it the ground is only cut or filled as far as an even embankment needs, so nothing
    // sinks that was not in the way. keep: [{x, z, w, d, y?}] ground that must not change (free deposits; other buildings: y = their floor).
    // o.soft: never touch theirs. o.cut: only take away what stands above y (quays); o.wet: under water. Returns the changed area or null.
    flatten(x, z, w, d, y, keep = [], o = {}) {
      const hw = w / 2 + step * .999, hd = d / 2 + step * .999, sl = .8, R = o.cut ? 18 : 9, m = hw + R, n = hd + R, i0 = Math.max(0, Math.ceil((x - m + half) / step)), i1 = Math.min(N, Math.floor((x + m + half) / step)), j0 = Math.max(0, Math.ceil((z - n + half) / step)), j1 = Math.min(N, Math.floor((z + n + half) / step));
      const near = keep.filter(k => Math.abs(k.x - x) < m + k.w / 2 + step && Math.abs(k.z - z) < n + k.d / 2 + step); let any = false;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = -half + i * step, pz = -half + j * step, q = Math.hypot(Math.max(0, Math.abs(px - x) - hw), Math.max(0, Math.abs(pz - z) - hd)); if (q >= R) continue;
        const k = j * W + i, h = H[k]; let fix = false, low = 1e9; for (const b of near) if (Math.abs(px - b.x) < b.w / 2 + step * .999 * (b.m ?? 1) && Math.abs(pz - b.z) < b.d / 2 + step * .999 * (b.m ?? 1)) { if (b.y != null && q === 0 && !o.soft) low = Math.min(low, b.y); else fix = true; } if (fix) continue;
        let t = Math.max(o.cut && h < .3 ? h : y - q * sl, Math.min(y + q * sl, h)); if (o.cut && q === 0) t = h > .3 ? y : h;
        if (low < 1e9) t = Math.min(t, low, h); // ground shared by two pads follows the lower one, so it never rises through a floor (the higher one has a foundation)
        const e = q / R; if (e > .55) { const f = (e - .55) / .45; t += (h - t) * f * f * (3 - 2 * f); } // cliffs stay cliffs further out
        if (Math.abs(t - h) > .005) { H[k] = t; pos.setY(k, t + base); any = true; }
      }
      if (any) { hf.dirty = true; } return any ? [x - m, z - n, x + m, z + n] : null;
    },
    refresh() { if (!hf.dirty) return; hf.dirty = false; pos.needsUpdate = true; geo.computeVertexNormals(); geo.attributes.normal.needsUpdate = true; }};
  return hf;
}

// Vegetation of a maps.js map: every plant can be hidden under a building; real trees are also reclaimable sim features.
const TREEISH = /tree|pine|palm|oak|fir|birch|acacia|jungle|autumn|maple|willow|cypress|dead|snag|bamboo|alien|mushroom|cactus|saguaro|mangrove|baobab|conifer|spruce|broad/i;
function vegetation(root, base) {
  const all = [], trees = [], veg = root.getObjectByName('vegetation'), m = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const g of veg?.children || []) {
    const ims = g.children.filter(c => c.isInstancedMesh); if (!ims.length) continue; const kind = g.name.replace(/^veg:/, ''), isTree = TREEISH.test(kind);
    for (let i = 0; i < ims[0].count; i++) {
      ims[0].getMatrixAt(i, m); const e = m.elements, s = Math.hypot(e[0], e[1], e[2]), p = {ims, i, x: e[12], z: e[14], y: e[13] - base, s, gone: false};
      if (isTree) { trees.push({x: p.x, z: p.z, s, r: 2.5 * s, e: Math.round(25 + 25 * s), v: 0, ref: p}); }
      all.push(p);
    }
  }
  const drop = p => { if (p.gone) return; p.gone = true; for (const im of new Set(p.ims.map(x => x.instanceMatrix))) { zero.setPosition(p.x, -500, p.z); zero.toArray(im.array, p.i * 16); im.needsUpdate = true; } };
  const black = new THREE.Color(.16, .13, .11);
  return {trees, hide: i => { const t = trees[i]; if (t) drop(t.ref); },
    burn: i => { const t = trees[i]; if (t) for (const im of t.ref.ims) if (im.instanceColor) { im.setColorAt(t.ref.i, black); im.instanceColor.needsUpdate = true; } },
    clear(x, z, w, d) { for (const p of all) if (!p.gone && Math.abs(p.x - x) < w / 2 && Math.abs(p.z - z) < d / 2) drop(p); }};
}

// opts: {size, snd, teams: start places needed (more than the map has of its own: extra ones are made)}
export function loadWorld(mapId, mod, opts = {}) {
  const [baseId, sizeId] = mod?.splitId ? mod.splitId(mapId, opts.size) : [mapId];
  if (mod?.buildMap && mod.MAPS?.some(m => m.id === baseId)) {
    try {
      const m = mod.buildMap(baseId, {size: sizeId, snd: opts.snd, markers: true, startMarkers: false, teams: opts.teams});
      const meta0 = mod.MAPS.find(x => x.id === baseId), meta = {...meta0, size: meta0.sizes?.[sizeId] ?? meta0.size, sizeId};
      const S = m.size, half = S / 2, hasW = m.waterLevel > -500;
      let minH = 1e9; for (let j = 0; j <= 64; j++) for (let i = 0; i <= 64; i++) minH = Math.min(minH, m.height(-half + i * S / 64, -half + j * S / 64));
      const base = hasW ? m.waterLevel : minH - 1;
      m.group.position.y = -base;
      const ter = m.group.getObjectByName('terrain'), hf = ter?.geometry?.attributes?.position ? heightField(ter.geometry, S, base) : null;
      const height = hf ? hf.height : (x, z) => m.height(x, z) - base, veg = m.trees && m.hideTree ? {trees: m.trees.map(t => ({x: t.x, z: t.z, r: t.r, s: t.s ?? 1, e: t.e, m: t.m || 0, v: 0})), hide: i => m.hideTree(i), burn: i => m.burnTree?.(i), clear: (x, z, w, d) => m.clearArea?.(x, z, w, d)} : vegetation(m.group, base);
      // thousands of groups of plants that never move: their places are worked out once and not for every picture
      m.group.updateMatrixWorld(true); m.group.matrixAutoUpdate = false; for (const n of ['vegetation', 'vegetationOutside']) { const v = m.group.getObjectByName(n); if (v) v.matrixWorldAutoUpdate = false; }
      return {
        meta, render: {group: m.group, sun: m.sun, hemi: m.hemi, update: (dt, t, f) => { hf?.refresh(); m.update?.(dt, t, f); }, dispose: () => m.dispose?.(), apply: s => m.apply?.(s), light: m.light, raw: m},
        world: {size: S, x0: -half, z0: -half, height, metalAt: (x, z) => m.metalAt(x, z), metalKind: meta?.metal || 'nodes', nodes: m.nodes || [], vents: m.vents || [], starts: m.starts, wind: m.wind || {dir: .6, strength: .6}, trees: veg.trees, hasWater: hasW, flatten: hf ? hf.flatten : null, dumpGround: hf?.dumpGround, loadGround: hf?.loadGround, step: hf?.step || 4},
        trees: [], veg
      };
    } catch (e) { console.warn('maps.js buildMap failed, using built-in map:', e); }
  }
  return fallbackMap(FALLBACK_MAPS.some(f => f.id === baseId) ? baseId : FALLBACK_MAPS[0].id);
}

// instanced trees for the fallback map (features the sim can reclaim)
export function treeMeshes(trees) {
  const g = new THREE.Group(); if (!trees.length) return {group: g, hide() {}, burn() {}};
  const trunk = new THREE.InstancedMesh(cyl(.35, .55, 3, 7).translate(0, 1.5, 0), toon(0x7a5232), trees.length);
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 5.5, 8).translate(0, 5.2, 0), toon(0x4fae3b), trees.length);
  const crown2 = new THREE.InstancedMesh(sph(1.7, 10, 8).translate(0, 3.6, 0), toon(0x66c24a), trees.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pp = new THREE.Vector3(), C = new THREE.Color();
  const set = (i, t, scale) => { S.setScalar(scale); Pp.set(t.x, t.y ?? 0, t.z); M.compose(Pp, Q, S); trunk.setMatrixAt(i, M); crown.setMatrixAt(i, M); crown2.setMatrixAt(i, M); };
  trees.forEach((t, i) => { set(i, t, t.s); C.setHSL(.27 + t.v * .08, .5, .38 + t.v * .1); crown.setColorAt(i, C); crown2.setColorAt(i, C); });
  for (const m of [trunk, crown, crown2]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  return {group: g,
    hide(i) { set(i, trees[i], 0.0001); for (const m of [trunk, crown, crown2]) m.instanceMatrix.needsUpdate = true; },
    burn(i) { C.set(0x3a3228); crown.setColorAt(i, C); crown2.setColorAt(i, C); crown.instanceColor.needsUpdate = crown2.instanceColor.needsUpdate = true; }};
}
