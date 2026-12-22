// Far surroundings: the same terrain recipe, colours and water continued far beyond the playable square, in rings that get
// coarser with distance and end inside the haze. The border vertices are the map's own, so there is no seam. Owned by the level agent.
import * as THREE from 'three';
import {waterMaterial} from './map_shaders.js';

export const RINGS = [1, 1.012, 1.03, 1.055, 1.09, 1.135, 1.19, 1.26, 1.35, 1.46, 1.6, 1.78, 2, 2.3, 2.7, 3.2, 3.9];

// o: {S, N, H (map heights), W, heightOut(x,z), normalAt(x,z), mask(x,z,h) -> [4], tmat, level, hasWater, waterDef, style}
export function buildSurround(o) {
  const {S, N, H, W, tmat, level, hasWater} = o, half = S / 2, step = S / N, g = new THREE.Group(); g.name = 'surround';
  // border points, clockwise, corners once
  const edge = []; for (let i = 0; i < N; i++) edge.push([i, 0]); for (let i = 0; i < N; i++) edge.push([N, i]); for (let i = N; i > 0; i--) edge.push([i, N]); for (let i = N; i > 0; i--) edge.push([0, i]);
  const E = edge.length, R = RINGS.length, n = E * R, pos = new Float32Array(n * 3), mask = new Float32Array(n * 4), dep = new Float32Array(n * 4), idx = [];
  let maxH = -1e9;
  for (let r = 0; r < R; r++) for (let e = 0; e < E; e++) {
    const k = r * E + e, [i, j] = edge[e], x = (-half + i * step) * RINGS[r], z = (-half + j * step) * RINGS[r], h = r ? o.heightOut(x, z) : H[j * W + i];
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z; mask.set(o.mask(x, z, h), k * 4); if (hasWater) dep.set(o.field.at(x, z, h, r ? o.heightOut : null), k * 4); maxH = Math.max(maxH, h);
    if (r < R - 1) { const f = (e + 1) % E, a = k, b = r * E + f, c = a + E, d = b + E; idx.push(a, b, c, b, d, c); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aMask', new THREE.BufferAttribute(mask, 4)); geo.setIndex(idx); geo.computeVertexNormals();
  const nn = geo.attributes.normal; for (let e = 0; e < E; e++) { const v = o.normalAt(pos[e * 3], pos[e * 3 + 2]); nn.setXYZ(e, v[0], v[1], v[2]); }
  const ter = new THREE.Mesh(geo, tmat); ter.receiveShadow = true; ter.name = 'surround'; ter.frustumCulled = false; g.add(ter);
  let wmat = null;
  if (hasWater) {
    const wp = pos.slice(); for (let k = 0; k < n; k++) wp[k * 3 + 1] = 0;
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('aW', new THREE.BufferAttribute(dep, 4)); wg.setIndex(idx);
    wmat = waterMaterial({...o.waterDef, level, style: o.style, vdepth: true}, null, S, N);
    const w = new THREE.Mesh(wg, wmat); w.position.y = level; w.renderOrder = 2; w.name = 'water'; w.frustumCulled = false; g.add(w);
  }
  // faint dashed line on the map border
  const bp = [], bi = []; const top = (x, z) => Math.max(o.hAt(x, z), hasWater ? level + .9 : -1e9) + .5;
  for (let e = 0; e < E; e += 1) { if (e % 6 > 3) continue; const a = edge[e], b = edge[(e + 1) % E], q = bp.length / 3; for (const [i, j] of [a, b]) for (const s of [1, 1 - 1 / half]) { const x = (-half + i * step) * s, z = (-half + j * step) * s; bp.push(x, top(x, z), z); } bi.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setIndex(bi);
  const line = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4})); line.renderOrder = 3; line.name = 'mapBorder'; line.visible = false; g.add(line);
  // dark sheet that continues the game's fog of war outside the map (off until asked for)
  let sheet = null;
  function setOutsideFog(k, rgb = [8, 12, 20]) { // rgb as in the game's fog texture (read as linear values)
    if (!sheet) {
      if (!(k > 0)) return;
      const fp = pos.slice(); for (let v = 0; v < n; v++) { if (v < E) { fp[v * 3] *= .996; fp[v * 3 + 2] *= .996; } fp[v * 3 + 1] = Math.max(fp[v * 3 + 1], hasWater ? level : -1e9) + 3; }
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setIndex(idx);
      sheet = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({color: new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.LinearSRGBColorSpace), transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4})); sheet.renderOrder = 4; sheet.frustumCulled = false; g.add(sheet);
    }
    sheet.material.opacity = Math.max(0, Math.min(1, k)); sheet.visible = k > .01;
  }
  // the border shows only when the view centre comes near it. d: metres from there to the edge
  const setBorder = d => { const k = Math.max(0, Math.min(1, (150 - d) / 90)); line.visible = k > .01; line.material.opacity = k * .2; };
  // the game may level ground right up to the border: the first ring follows, so no crack opens
  const ringOf = new Map(edge.map(([i, j], e) => [j * W + i, e]));
  const setEdge = (k, y) => { const e = ringOf.get(k); if (e === undefined) return; geo.attributes.position.setY(e, y); geo.attributes.position.needsUpdate = true; };
  return {group: g, wmat, setBorder, setEdge, setOutsideFog, radius: half * RINGS[R - 1], dispose() { for (const m of g.children) { m.geometry.dispose(); if (m !== ter) m.material.dispose(); } }};
}
