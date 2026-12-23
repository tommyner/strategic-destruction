// Seeded random, Perlin noise and shaping helpers for map generation. Owned by the level agent.
import {DMath as Math} from './dmath.js'; // same bits in every browser
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0; let t = s;
    t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export function sm(a, b, x) { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }
export const gauss = (dx, dz, r) => Math.exp(-(dx * dx + dz * dz) / (r * r));
// distance from point to a polyline [[x,z],...]
export function polyDist(px, pz, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az;
    const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1));
    const ex = ax + dx * t - px, ez = az + dz * t - pz, d = ex * ex + ez * ez;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
// round things [x, z, r] sorted into cells, so a point only looks at those near it. reach: how far one acts, in radii
export function buckets(list, reach) {
  const n = 80, L = 1.5, c = v => Math.floor((v + L) / (2 * L) * n), cells = Array.from({length: n * n}, () => []), none = [], cl = i => Math.max(0, Math.min(n - 1, i));
  for (const o of list) for (let j = cl(c(o[1] - o[2] * reach)); j <= cl(c(o[1] + o[2] * reach)); j++) for (let i = cl(c(o[0] - o[2] * reach)); i <= cl(c(o[0] + o[2] * reach)); i++) cells[j * n + i].push(o);
  return (x, z) => { const i = c(x), j = c(z); return i < 0 || j < 0 || i >= n || j >= n ? none : cells[j * n + i]; };
}
// carve a channel: depth below 0 at the centre, smooth banks back to h
export function carve(h, d, w, bottom, bank) { return lerp(bottom, h, sm(w * .5, w + bank, d)); }
// soft terraces: steps of `step` height, k = sharpness 0..1
export function terrace(h, step, k = .8) {
  const f = h / step, i = Math.floor(f), r = f - i;
  return (i + lerp(r, sm(.5 - k * .5, .5 + k * .5, r), 1)) * step;
}
export function makeNoise(seed) {
  const r = rng(seed * 7919 + 17), p = new Uint8Array(512), perm = Array.from({length: 256}, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const gx = new Float32Array(256), gz = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gz[i] = Math.sin(a); }
  function n(x, z) {
    const X = Math.floor(x), Z = Math.floor(z), fx = x - X, fz = z - Z, xi = X & 255, zi = Z & 255;
    // written out in full: this runs millions of times while a map is built
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10), c0 = p[xi] + zi, c1 = p[xi + 1] + zi;
    const h00 = p[c0], h10 = p[c1], h01 = p[c0 + 1], h11 = p[c1 + 1], g00 = gx[h00] * fx + gz[h00] * fz, g01 = gx[h01] * fx + gz[h01] * (fz - 1);
    const a = g00 + u * (gx[h10] * (fx - 1) + gz[h10] * fz - g00), b = g01 + u * (gx[h11] * (fx - 1) + gz[h11] * (fz - 1) - g01);
    return (a + v * (b - a)) * 1.45;
  }
  // fractal sum, roughly -1..1
  function fbm(x, z, oct = 5, lac = 2.03, gain = .5) {
    let s = 0, a = 1, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) { s += a * n(x * f + i * 17.3, z * f - i * 9.1); norm += a; a *= gain; f *= lac; }
    return s / norm;
  }
  // ridged multifractal 0..1 (sharp crests)
  function ridge(x, z, oct = 5) {
    let s = 0, a = .5, f = 1, w = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      let v = 1 - Math.abs(n(x * f + i * 31.7, z * f + i * 5.3)); v *= v; v *= w; w = clamp(v * 2);
      s += v * a; norm += a; a *= .5; f *= 2.1;
    }
    return s / norm;
  }
  // 0..1 noise
  const u01 = (x, z, oct = 4) => clamp(fbm(x, z, oct) * .5 + .5);
  // domain-warped fbm
  const warp = (x, z, k = .6, oct = 5) => fbm(x + k * fbm(x + 5.2, z + 1.3, 3), z + k * fbm(x - 3.1, z + 7.7, 3), oct);
  return {n, fbm, ridge, u01, warp, r};
}
