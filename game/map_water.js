// Data behind the water surface: depth, distance to the shore and river flow, on the terrain grid. Owned by the level agent (WORLD).
import * as THREE from 'three';
import {clamp, sm} from './map_noise.js';

// Gentle irregular offset of map coordinates (-1..1), so shores and hills are never ruler-straight or perfectly round. k = strength.
export function wander(noise, k) {
  if (!k) return (u, v) => [u, v];
  const n = noise.n, a = .026 * k, b = .0135 * k;
  return (u, v) => [u + a * n(u * 3.1 + 41.3, v * 3.1 - 17.9) + b * n(u * 10.7 - 5.1, v * 10.7 + 63.7), v + a * n(u * 3.1 - 88.2, v * 3.1 + 29.4) + b * n(u * 10.7 + 71.9, v * 10.7 - 33.3)];
}

// rivers: [{p: [[u, v], ...] from source to mouth, w: half width in map units}] -> f(x, z) = [fx, fz], length 0..1
export function riverFlow(rivers, wan, half) {
  if (!rivers?.length) return null;
  return (x, z) => {
    const [u, v] = wan(x / half, z / half); let fx = 0, fz = 0;
    for (const r of rivers) for (let i = 0; i < r.p.length - 1; i++) { // every nearby stretch pulls a little, so bends and forks stay smooth
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, t = clamp(((u - ax) * dx + (v - az) * dz) / (l * l));
      const d = Math.hypot(ax + dx * t - u, az + dz * t - v) / r.w; if (d > 2.2) continue;
      const g = Math.exp(-d * d * 1.4); fx += dx / l * g; fz += dz / l * g;
    }
    const l = Math.hypot(fx, fz); if (l < .02) return [0, 0]; const s = sm(.08, .6, l) / l; return [fx * s, fz * s];
  };
}

const FAR = 60;
// o: {W, step, half, level, H, flow} -> {tex (RGBA half float: height, metres to shore (minus = on land), flow x, flow z), refresh(getHeight), at(x,z,h,heightOut)}
export function waterField(o) {
  const {W, step, half, level, flow} = o, n = W * W, D = new Float32Array(n), data = new Uint16Array(n * 4), hf = THREE.DataUtils.toHalfFloat, h = Float32Array.from(o.H);
  // box: only these columns and rows are worked out again; the values around them stay and lead in
  function distances(c0 = 0, r0 = 0, c1 = W - 1, r1 = W - 1) {
    for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) {
      const k = r * W + q;
      const c = q, a = h[k] - level; let dx = 1e9, dz = 1e9;
      const hit = p => { const b = h[p] - level; return (a > 0) !== (b > 0) ? Math.abs(a) / (Math.abs(a) + Math.abs(b) || 1) * step : 1e9; };
      if (c > 0) dx = hit(k - 1); if (c < W - 1) dx = Math.min(dx, hit(k + 1)); if (r > 0) dz = hit(k - W); if (r < W - 1) dz = Math.min(dz, hit(k + W));
      D[k] = dx > 1e8 && dz > 1e8 ? 1e9 : dx > 1e8 ? dz : dz > 1e8 ? dx : dx * dz / (Math.hypot(dx, dz) || 1);
    }
    // fast sweeping: solves |grad D| = 1 outwards from the shoreline
    const cell = (c, r) => {
      const k = r * W + c, A = (p, on) => on ? Math.abs(D[p]) : 1e9, x = Math.min(A(k - 1, c > 0), A(k + 1, c < W - 1)), z = Math.min(A(k - W, r > 0), A(k + W, r < W - 1)), lo = Math.min(x, z); if (lo > 1e8) return;
      const df = Math.abs(x - z), v = df >= step ? lo + step : (x + z + Math.sqrt(2 * step * step - df * df)) / 2; if (v < D[k]) D[k] = v;
    };
    for (const [cf, rf] of [[1, 1], [0, 1], [0, 0], [1, 0]]) for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) cell(cf ? i : c0 + c1 - i, rf ? j : r0 + r1 - j);
    for (let r = r0; r <= r1; r++) for (let k = r * W + c0; k <= r * W + c1; k++) { const d = Math.min(FAR, Math.abs(D[k])); D[k] = h[k] > level ? -d : d; }
  }
  distances();
  for (let k = 0; k < n; k++) { const f = flow && D[k] > -step * 2 ? flow(-half + (k % W) * step, -half + ((k / W) | 0) * step) : [0, 0]; data[k * 4] = hf(h[k]); data[k * 4 + 1] = hf(D[k]); data[k * 4 + 2] = hf(f[0]); data[k * 4 + 3] = hf(f[1]); }
  const tex = new THREE.DataTexture(data, W, W, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return {tex, D, flowAt: (x, z) => flow ? flow(x, z) : [0, 0],
    refresh(get) {
      let i0 = W, i1 = -1, j0 = W, j1 = -1; for (let k = 0; k < n; k++) { const v = get(k); if (Math.abs(v - h[k]) > .01) { h[k] = v; const i = k % W, j = (k / W) | 0; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); } }
      if (i1 < 0) return; const m = Math.ceil(FAR / step) + 2; i0 = Math.max(0, i0 - m); i1 = Math.min(W - 1, i1 + m); j0 = Math.max(0, j0 - m); j1 = Math.min(W - 1, j1 + m); distances(i0, j0, i1, j1);
      for (let j = j0; j <= j1; j++) for (let k = j * W + i0; k <= j * W + i1; k++) { data[k * 4] = hf(h[k]); data[k * 4 + 1] = hf(D[k]); } tex.needsUpdate = true;
    },
    // same values for one point; outside the map the shore distance comes from depth and slope
    at(x, z, y, out) {
      const f = flow ? flow(x, z) : [0, 0], d = level - y; let s;
      if (!out) s = D[Math.round((z + half) / step) * W + Math.round((x + half) / step)];
      else { const e = 6, g = Math.hypot(out(x + e, z) - out(x - e, z), out(x, z + e) - out(x, z - e)) / (2 * e); s = clamp(d / Math.max(g, .06), -FAR, FAR); }
      return [d, s, f[0], f[1]];
    }};
}
