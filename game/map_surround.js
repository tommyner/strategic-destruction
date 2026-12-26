// Far surroundings: the ground and water beyond the playable square, as nested square rings that form one even grid per band and get
// coarser outwards until the haze. The first ring is the map's own border, so there is no seam. Heights: map_outside.js. Owned by the level agent.
import * as THREE from 'three';
import {waterMaterial, outsideFog} from './map_shaders.js';

// o: {S, N, H (map heights), W, K, hAt, heightOut(x,z), normalAt(x,z), mask(x,z,h) -> [4], tmat, level, hasWater, waterDef, style, field}
export function buildSurround(o) {
  const {S, N, H, W, K = 1.4, tmat, level, hasWater, heightOut} = o, half = S / 2, step = S / N, h2 = N / 2, g = new THREE.Group(); g.name = 'surround';
  // rings: R = half side in grid steps, s = spacing. Every band starts at a multiple of the next spacing, so all points line up and no edge has a loose vertex
  const rings = [{R: h2, s: 1}], far = 3.9 * h2, add = (s, to, m) => { let R = rings[rings.length - 1].R; do { R += s; rings.push({R, s}); } while (R < to || R % m); };
  add(1, h2 + (K > 2.5 ? 6 : 8), 2); add(2, h2 + (K > 2.5 ? 190 : K > 1.7 ? 260 : 380) / step, 8); add(K > 1.7 ? 8 : 4, h2 + 1000 / step, 16); add(32, far, 1);
  let n = 0; const byR = new Map(); for (const q of rings) { q.at = n; q.L = 2 * q.R / q.s; q.n = 4 * q.L; n += q.n; byR.set(q.R, q); }
  const E = rings[0].n, pos = new Float32Array(n * 3), mask = new Float32Array(n * 4), dep = hasWater ? new Float32Array(n * 4) : null;
  const xz = (q, e) => { const k = Math.floor(e / q.L), t = (e - k * q.L) * q.s, R = q.R; return k === 0 ? [-R + t, -R] : k === 1 ? [R, -R + t] : k === 2 ? [R - t, R] : [-R, R - t]; };
  // point (i, j) in grid steps from the middle -> vertex
  const vid = (i, j) => { const R = Math.max(Math.abs(i), Math.abs(j)), q = byR.get(R), e = j === -R ? (i + R) / q.s : i === R ? q.L + (j + R) / q.s : j === R ? 2 * q.L + (R - i) / q.s : 3 * q.L + (R - j) / q.s; return q.at + e % q.n; };
  let maxH = -1e9;
  for (const q of rings) for (let e = 0; e < q.n; e++) {
    const [i, j] = xz(q, e), k = q.at + e, x = i * step, z = j * step; let h;
    if (q === rings[0]) h = H[(j + h2) * W + i + h2];
    else if (q.s < 8 || heightOut.metal) h = heightOut(x, z);
    else { const a = q.s * step * .27; h = (heightOut(x - a, z - a) + heightOut(x + a, z - a) + heightOut(x - a, z + a) + heightOut(x + a, z + a)) / 4; } // coarse cells show the mean of their ground
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z; mask.set(o.mask(x, z, h), k * 4); maxH = Math.max(maxH, h);
  }
  // triangles between ring and ring, side by side; the corners are cut along their diagonal. sides[0..3]: near land, sides[4]: far land
  const sides = [[], [], [], [], []], all = [];
  for (let r = 0; r + 1 < rings.length; r++) {
    const A = rings[r], B = rings[r + 1], near = B.R < h2 + 260 / step;
    for (let k = 0; k < 4; k++) {
      const out = near ? sides[k] : sides[4], ia = e => A.at + (k * A.L + e) % A.n, ib = e => B.at + (k * B.L + e) % B.n; let a = 0, b = 0;
      if (A.s === B.s) { // even squares: cut along the diagonal that changes less in height, so banks and walls are not saw-edged
        const y = v => pos[v * 3 + 1]; out.push(ia(0), ib(1), ib(0), ia(A.L), ib(B.L), ib(B.L - 1));
        for (let e = 0; e < A.L; e++) { const p = ia(e), q = ia(e + 1), u = ib(e + 1), v = ib(e + 2); if (Math.abs(y(p) - y(v)) < Math.abs(y(q) - y(u))) out.push(p, q, v, p, v, u); else out.push(p, q, u, q, v, u); }
        continue;
      }
      while (a < A.L || b < B.L) {
        const ta = -A.R + (a + .5) * A.s, tb = -B.R + (b + .5) * B.s;
        if (a >= A.L || (b < B.L && tb <= ta)) { out.push(ia(a), ib(b + 1), ib(b)); b++; } else { out.push(ia(a), ia(a + 1), ib(b)); a++; }
      }
    }
  }
  for (const s of sides) for (const v of s) all.push(v);
  const geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3); geo.setAttribute('position', pa); geo.setAttribute('aMask', new THREE.BufferAttribute(mask, 4)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(all), 1)); geo.computeVertexNormals();
  const nn = geo.attributes.normal; for (let e = 0; e < E; e++) { const v = o.normalAt(pos[e * 3], pos[e * 3 + 2]); nn.setXYZ(e, v[0], v[1], v[2]); }
  sides.forEach((ix, k) => {
    const q = new THREE.BufferGeometry(); for (const a in geo.attributes) q.setAttribute(a, geo.attributes[a]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
    const box = new THREE.Box3(), p = new THREE.Vector3(); for (const v of ix) box.expandByPoint(p.fromArray(pos, v * 3)); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(q, tmat); m.receiveShadow = true; m.castShadow = k < 4; m.name = 'surround'; g.add(m);
  });
  let wmat = null;
  if (hasWater) {
    // metres to the shore, along the edges of the mesh from every place where the ground crosses the water line
    const D = new Float32Array(n).fill(60), wetV = v => pos[v * 3 + 1] <= level, len = (a, b) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 2] - pos[b * 3 + 2]);
    for (let e = 0; e < E; e++) D[e] = Math.min(60, Math.abs(o.field.at(pos[e * 3], pos[e * 3 + 2], 0, null)[1]));
    const edge = (a, b) => { const p = pos[a * 3 + 1] - level, q = pos[b * 3 + 1] - level; if (p > 0 === q > 0) return; const f = Math.abs(p) / (Math.abs(p) + Math.abs(q) || 1), dx = Math.abs(pos[a * 3] - pos[b * 3]), dz = Math.abs(pos[a * 3 + 2] - pos[b * 3 + 2]), l = dx && dz ? Math.min(dx, dz) * 1.2 : dx + dz; if (a >= E) D[a] = Math.min(D[a], f * l); if (b >= E) D[b] = Math.min(D[b], (1 - f) * l); };
    const relax = (a, b) => { if (wetV(a) !== wetV(b)) return; const l = len(a, b); if (D[a] + l < D[b] && b >= E) D[b] = D[a] + l; else if (D[b] + l < D[a] && a >= E) D[a] = D[b] + l; };
    const nearN = Math.min(all.length, sides[0].length + sides[1].length + sides[2].length + sides[3].length);
    for (let t = 0; t < all.length; t += 3) { edge(all[t], all[t + 1]); edge(all[t + 1], all[t + 2]); edge(all[t + 2], all[t]); }
    for (let k = 0; k < 6; k++) if (k & 1) for (let t = nearN - 3; t >= 0; t -= 3) { relax(all[t + 2], all[t]); relax(all[t + 1], all[t + 2]); relax(all[t], all[t + 1]); } else for (let t = 0; t < nearN; t += 3) { relax(all[t], all[t + 1]); relax(all[t + 1], all[t + 2]); relax(all[t + 2], all[t]); }
    const wp = pos.slice(); for (let k = 0; k < n; k++) { wp[k * 3 + 1] = 0; const h = pos[k * 3 + 1], f = o.field.flowAt(wp[k * 3], wp[k * 3 + 2]); dep[k * 4] = level - h; dep[k * 4 + 1] = h > level ? -D[k] : D[k]; dep[k * 4 + 2] = f[0]; dep[k * 4 + 3] = f[1]; }
    const wi = []; for (let t = 0; t < all.length; t += 3) if (Math.min(pos[all[t] * 3 + 1], pos[all[t + 1] * 3 + 1], pos[all[t + 2] * 3 + 1]) < level + 3) wi.push(all[t], all[t + 1], all[t + 2]); // no water under dry land
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('aW', new THREE.BufferAttribute(dep, 4)); wg.setIndex(new THREE.BufferAttribute(new Uint32Array(wi), 1));
    wmat = waterMaterial({...o.waterDef, level, style: o.style, vdepth: true}, null, S, N);
    const w = new THREE.Mesh(wg, wmat); w.position.y = level; w.renderOrder = 2; w.name = 'water'; w.frustumCulled = false; g.add(w);
  }
  // faint dashed line on the map border
  const edge = Array.from({length: E}, (_, e) => xz(rings[0], e).map(v => v + h2));
  const bp = [], bi = []; const top = (x, z) => Math.max(o.hAt(x, z), hasWater ? level + .9 : -1e9) + .5;
  for (let e = 0; e < E; e += 1) { if (e % 6 > 3) continue; const a = edge[e], b = edge[(e + 1) % E], q = bp.length / 3; for (const [i, j] of [a, b]) for (const s of [1, 1 - 1 / half]) { const x = (-half + i * step) * s, z = (-half + j * step) * s; bp.push(x, top(x, z), z); } bi.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setIndex(bi);
  const line = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4})); line.renderOrder = 3; line.name = 'mapBorder'; line.visible = false; g.add(line);
  // the game's fog of war goes on outside: at the border it is the game's own fog there, further out it turns into the even dark of unexplored land
  let sheet = null;
  function setOutsideFog(k, rgb = [8, 12, 20]) { // rgb as in the game's fog texture (read as linear values)
    if (!sheet) {
      if (!(k > 0)) { outsideFog.U.wfK.value = 0; return; }
      const fp = pos.slice(), M = Math.min(256, Math.round(S / 7.5)), lift = (x, z) => Math.max(o.hAt(x, z), hasWater ? level : -1e9) + 3; // border points sit on the edge of the game's own fog sheet (M parts per side)
      for (let v = 0; v < n; v++) {
        if (v >= E) { fp[v * 3 + 1] = Math.max(fp[v * 3 + 1], hasWater ? level : -1e9) + 3; continue; }
        const x = fp[v * 3], z = fp[v * 3 + 2], onX = Math.abs(z) >= half - .01, t = ((onX ? x : z) / S + .5) * M, i = Math.min(M - 1, Math.floor(t)), p = u => (u / M - .5) * S, y = u => onX ? lift(p(u), z) : lift(x, p(u)); fp[v * 3 + 1] = y(i) + (y(i + 1) - y(i)) * (t - i);
      }
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setIndex(geo.index);
      sheet = new THREE.Mesh(fg, outsideFog.material(rgb, half)); sheet.name = 'outsideFog'; sheet.renderOrder = 4; sheet.frustumCulled = false; g.add(sheet);
    }
    outsideFog.U.wfK.value = Math.max(0, Math.min(1, k)); sheet.visible = k > .01;
  }
  // ground height and slope outside, straight from the mesh, as [height, slope]; null beyond the fine bands
  const bands = []; for (const q of rings.slice(1)) { const b = bands[bands.length - 1]; if (b && b.s === q.s) b.to = q.R; else bands.push({s: q.s, from: q.R - q.s, to: q.R}); }
  const ground = (x, z) => {
    const u = x / step, v = z / step, R = Math.max(Math.abs(u), Math.abs(v)), b = bands.find(b => R < b.to); if (!b || R < b.from) return null;
    const s = b.s, i = Math.floor((u + b.from) / s) * s - b.from, j = Math.floor((v + b.from) / s) * s - b.from, a = (u - i) / s, c = (v - j) / s, y = (i, j) => pos[vid(i, j) * 3 + 1], h00 = y(i, j), h10 = y(i + s, j), h01 = y(i, j + s), h11 = y(i + s, j + s);
    const dx = (h10 - h00 + h11 - h01) / (2 * s * step), dz = (h01 - h00 + h11 - h10) / (2 * s * step); return [(h00 * (1 - a) + h10 * a) * (1 - c) + (h01 * (1 - a) + h11 * a) * c, 1 - 1 / Math.sqrt(1 + dx * dx + dz * dz)];
  };
  // the border shows only when the view centre comes near it. d: metres from there to the edge
  const setBorder = d => { const k = Math.max(0, Math.min(1, (150 - d) / 90)); line.visible = k > .01; line.material.opacity = k * .2; };
  // the game may level ground right up to the border: the first ring follows, so no crack opens
  const ringOf = new Map(edge.map(([i, j], e) => [j * W + i, e]));
  const setEdge = (k, y) => { const e = ringOf.get(k); if (e === undefined) return; pa.setY(e, y); pa.needsUpdate = true; };
  const setEdgeNormal = (k, v) => { const e = ringOf.get(k); if (e === undefined) return; nn.setXYZ(e, v[0], v[1], v[2]); nn.needsUpdate = true; };
  return {group: g, wmat, setBorder, setEdge, setEdgeNormal, setOutsideFog, ground, count: n, radius: rings[rings.length - 1].R * step, dispose() { geo.dispose(); for (const m of g.children) { m.geometry.dispose(); if (m.name !== 'surround') m.material.dispose(); } }};
}
