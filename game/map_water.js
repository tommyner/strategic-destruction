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
  function distances() {
    for (let k = 0; k < n; k++) {
      const c = k % W, r = (k / W) | 0, a = h[k] - level; let dx = 1e9, dz = 1e9;
      const hit = q => { const b = h[q] - level; return (a > 0) !== (b > 0) ? Math.abs(a) / (Math.abs(a) + Math.abs(b) || 1) * step : 1e9; };
      if (c > 0) dx = hit(k - 1); if (c < W - 1) dx = Math.min(dx, hit(k + 1)); if (r > 0) dz = hit(k - W); if (r < W - 1) dz = Math.min(dz, hit(k + W));
      D[k] = dx > 1e8 && dz > 1e8 ? 1e9 : dx > 1e8 ? dz : dz > 1e8 ? dx : dx * dz / (Math.hypot(dx, dz) || 1);
    }
    // fast sweeping: solves |grad D| = 1 outwards from the shoreline
    const cell = (c, r) => {
      const k = r * W + c, x = Math.min(c > 0 ? D[k - 1] : 1e9, c < W - 1 ? D[k + 1] : 1e9), z = Math.min(r > 0 ? D[k - W] : 1e9, r < W - 1 ? D[k + W] : 1e9), lo = Math.min(x, z); if (lo > 1e8) return;
      const df = Math.abs(x - z), v = df >= step ? lo + step : (x + z + Math.sqrt(2 * step * step - df * df)) / 2; if (v < D[k]) D[k] = v;
    };
    for (const [cf, rf] of [[1, 1], [0, 1], [0, 0], [1, 0]]) for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) cell(cf ? i : W - 1 - i, rf ? j : W - 1 - j);
    for (let k = 0; k < n; k++) { const d = Math.min(FAR, D[k]); D[k] = h[k] > level ? -d : d; }
  }
  distances();
  for (let k = 0; k < n; k++) { const f = flow && D[k] > -step * 2 ? flow(-half + (k % W) * step, -half + ((k / W) | 0) * step) : [0, 0]; data[k * 4] = hf(h[k]); data[k * 4 + 1] = hf(D[k]); data[k * 4 + 2] = hf(f[0]); data[k * 4 + 3] = hf(f[1]); }
  const tex = new THREE.DataTexture(data, W, W, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return {tex, D,
    refresh(get) { let ch = false; for (let k = 0; k < n; k++) { const v = get(k); if (Math.abs(v - h[k]) > .01) { h[k] = v; ch = true; } } if (!ch) return; distances(); for (let k = 0; k < n; k++) { data[k * 4] = hf(h[k]); data[k * 4 + 1] = hf(D[k]); } tex.needsUpdate = true; },
    // same values for one point; outside the map the shore distance comes from depth and slope
    at(x, z, y, out) {
      const f = flow ? flow(x, z) : [0, 0], d = level - y; let s;
      if (!out) s = D[Math.round((z + half) / step) * W + Math.round((x + half) / step)];
      else { const e = 6, g = Math.hypot(out(x + e, z) - out(x - e, z), out(x, z + e) - out(x, z - e)) / (2 * e); s = clamp(d / Math.max(g, .06), -FAR, FAR); }
      return [d, s, f[0], f[1]];
    }};
}
