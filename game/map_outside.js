// What lies beyond the playable square. Heights only, in metres; map_surround.js turns them into a mesh. Owned by the level agent.
// sea:   islands cut by the border run out into a coast of their own, a few more islands follow, then open deep water
// land:  the same landscape goes on and calms down to rolling ground in the haze; rivers run on, a coast stays a coast
// plate: metal worlds. Blocks and trenches end at one straight wall a few metres behind the border, then clean flat deck with some low square slabs
import {DMath as Math} from './dmath.js'; // same bits in every browser
import {sm, lerp, clamp} from './map_noise.js';

const hash = (i, j, s) => { let t = Math.imul(i * 374761393 + j * 668265263 + s * 974634777 | 0, 1274126177); t = Math.imul(t ^ t >>> 13, 1103515245); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
export const CUT = 6; // grid steps after which the blocks of a metal map end

// o: {def, half, step, N, H, level, hasWater, recipe(x, z), noise} -> f(x, z) height for points on or outside the border. f.kind, f.dist(x, z), f.near (recipe is not needed beyond this distance)
export function outsideHeight(o) {
  const {def, half, step, N, H, level, hasWater, recipe, noise} = o, W = N + 1, metal = !!def.shade?.metalAll, E = 4 * N, no = noise.n, s0 = def.seed | 0;
  let rim = 0; for (let i = 0; i <= N; i++) for (const k of [i, N * W + i, i * W, i * W + N]) if (H[k] < level - 1) rim++; // a map with water (or lava) all around it lies in a sea too
  const kind = def.kind === 'sea' || (metal ? hasWater && def.id !== 'plated_expanse' : rim > 3.7 * N) ? 'sea' : metal && def.id !== 'copper_dunes' ? 'plate' : 'land', blocky = metal && kind !== 'land';
  // the border as one closed line: its height, how far levelled ground differs from the recipe there, smooth means
  const h0 = new Float64Array(E), off = new Float64Array(E);
  for (let e = 0; e < E; e++) { const q = Math.floor(e / N), t = e - q * N, i = q === 0 ? t : q === 1 ? N : q === 2 ? N - t : 0, j = q === 0 ? 0 : q === 1 ? t : q === 2 ? N : N - t; h0[e] = H[j * W + i]; if (!blocky) off[e] = h0[e] - recipe(-half + i * step, -half + j * step); }
  const mean = (get, r) => { const w = Math.max(1, Math.round(r / step)), out = new Float64Array(E); let a = 0; for (let e = -w; e <= w; e++) a += get((e + E) % E); for (let e = 0; e < E; e++) { out[e] = a / (2 * w + 1); a += get((e + w + 1) % E) - get((e - w + E) % E); } return out; };
  const smooth = (get, r) => { const a = mean(get, r); return mean(e => a[e], r); };
  const dry = hasWater ? level + 2.5 : -1e9, land = smooth(e => Math.max(h0[e], dry), 120), high = smooth(e => h0[e], 45), wet = hasWater ? smooth(e => h0[e] < level - .5 ? 1 : 0, 170) : null;
  const sorted = Array.from(h0).sort((a, b) => a - b), dryH = sorted.filter(h => h > level + 1), flat = dryH.length ? dryH[dryH.length >> 1] : level + 5, wets = sorted.filter(h => h < level - 2);
  const deep = Math.min(hasWater ? (wets.length ? wets[wets.length >> 1] : -10) : 0, level - (def.water.depth ?? 9) * 1.15);
  // place on the border line nearest to a point, 0..E
  const near = (x, z) => { const a = Math.abs(x), b = Math.abs(z), cx = clamp((x + half) / step, 0, N), cz = clamp((z + half) / step, 0, N); return b >= half && (b - half >= a - half || a < half) ? z < 0 ? cx : 3 * N - cx : x > 0 ? N + cz : (4 * N - cz) % E; };
  const pick = (a, e) => { const i = Math.floor(e) % E, f = e - Math.floor(e); return a[i] + (a[(i + 1) % E] - a[i]) * f; };
  const dist = (x, z) => { const a = Math.max(0, Math.abs(x) - half), b = Math.max(0, Math.abs(z) - half); return a && b ? Math.hypot(a, b) : a + b; };
  const n01 = (x, z, l, k) => clamp(.5 + .62 * no(x / l + k * 7.3 + s0 * .13, z / l - k * 3.9)); // 0..1, l = size of its features in metres

  // ---------- islands of the open sea: round, with a wandering coast, bigger and rarer further out ----------
  const top = clamp(flat - level, 5, 14), CELL = 230;
  const islands = (x, z, fl) => {
    let h = fl; const i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL);
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      const cx = (i + .25 + .5 * hash(i, j, s0 + 2)) * CELL, cz = (j + .25 + .5 * hash(i, j, s0 + 3)) * CELL, d = dist(cx, cz); if (d < 90 || d > 1250) continue;
      if (hash(i, j, s0) > .52 * (1 - sm(150, 1250, d))) continue;
      const r = Math.min(lerp(34, 78, hash(i, j, s0 + 1)) * (1 + .5 * sm(300, 700, d)), (d - 30) / 1.6), q = Math.hypot(x - cx, z - cz); if (q > r * 2.1) continue;
      const w = q * (1 + .3 * no(x / 95 + i * 5.1, z / 95 + j * 3.7) + .1 * no(x / 34, z / 34 + i)), t = top * lerp(.7, 1.25, hash(i, j, s0 + 4));
      h = Math.max(h, fl + (level + t - fl) * sm(r * 1.45, r * .45, w) + t * .5 * sm(r * .7, 0, w) * n01(x, z, 60, 5));
    }
    return h;
  };
  // ---------- square slabs of metal, on the 8-step grid of the mesh. big: length of a cell in steps ----------
  const slabs = (x, z, base, out, tops, chance) => {
    const u = x / step, v = z / step, C = 40; let h = base; const i = Math.floor(u / C), j = Math.floor(v / C), q = hash(i, j, s0 + 11);
    const d = dist((i + .5) * C * step, (j + .5) * C * step); if (d < 150 || d > out || q > chance * (1 - .6 * d / out)) return h;
    const x0 = i * C + 8 * Math.floor(hash(i, j, s0 + 12) * 2), z0 = j * C + 8 * Math.floor(hash(i, j, s0 + 13) * 2), a = 16 + 8 * Math.floor(hash(i, j, s0 + 14) * 2), b = 16 + 8 * Math.floor(hash(i, j, s0 + 15) * 2);
    const k = clamp(Math.min(u - x0, x0 + a - u, v - z0, z0 + b - v) / 2 + 1); if (k > 0) h = lerp(h, tops[Math.floor(hash(i, j, s0 + 16) * tops.length)], k); return h;
  };

  let f;
  if (kind === 'sea' && metal) {
    const fl = Math.min(wets[wets.length >> 1] ?? -9, level - 7), isl = def.seaWar ? .16 : .5;
    f = (x, z) => { const c = Math.max(Math.abs(x), Math.abs(z)) - half, hb = pick(h0, near(x, z)), k = clamp((c / step - CUT) / 2); const g = hb < level - 2 ? lerp(hb, fl, sm(0, 260, c)) : fl; return k >= 1 ? slabs(x, z, g, 700, def.seaWar ? [level + 4.5] : [level + 5, level + 5, level + 11], isl) : lerp(hb, g, k); };
  } else if (kind === 'sea') {
    f = (x, z) => {
      const d = dist(x, z), fl = deep - 3 * sm(100, 600, d) + (n01(x, z, 210, 1) - .5) * 5, cut = 45 + 230 * sm(.3, .8, n01(x, z, 260, 2)), k = 1 - sm(cut, cut + 95, d); let h = fl;
      if (k > 0) { h = recipe(x, z); if (d < 70) h += pick(off, near(x, z)) * sm(70, 0, d); h = lerp(fl, h, k); }
      return d > 40 ? Math.max(h, islands(x, z, fl)) : h;
    };
  } else if (kind === 'plate') {
    f = (x, z) => {
      const c = Math.max(Math.abs(x), Math.abs(z)) - half, hb = pick(h0, near(x, z)), k = clamp((c / step - CUT) / 2), canal = hasWater && hb < level - 1; if (k <= 0) return hb;
      if (canal) return c < 330 ? lerp(hb, Math.min(hb, level - 8), k) : lerp(level - 8, flat, clamp((c - 330) / step / 4)); // canals run on straight and end at a lock
      return lerp(hb, slabs(x, z, flat, 620, [flat + 6, flat + 9, flat + 13], hasWater ? .3 : .45), k);
    };
  } else {
    const swamp = def.water.style === 'swamp', calm = swamp ? .5 : 1, floor = Math.min(deep, level - 7);
    f = (x, z) => {
      const d = dist(x, z), e = near(x, z), l = pick(land, e), k = sm(30, 520, d) * calm;
      const roll = lerp(l, Math.min(flat, level * hasWater + 22), sm(60, 620, d)) + (n01(x, z, 330, 3) - .5) * 22 * sm(0, 260, d) + (n01(x, z, 120, 4) - .5) * 6 * sm(0, 200, d);
      let h = roll;
      if (d < 900) {
        h = recipe(x, z); if (d < 70) h += pick(off, e) * sm(70, 0, d);
        const w = hasWater ? sm(level + 3, level - .4, h) * (swamp ? 1 : 1 - sm(560, 860, d)) : 0; h = lerp(lerp(h, Math.max(roll, dry), k), h, w); // hills calm down, streams and lakes stay
        const cap = Math.max(18 + .36 * d, pick(high, e) + 6 - .3 * d, Math.min(l, 45) + 8), c0 = cap * .65; if (h > c0) h = lerp(h, c0 + (cap - c0) * (1 - Math.exp(-(h - c0) / (cap - c0))), sm(0, 60, d)); // below the game camera
      } else h = Math.max(roll, dry);
      if (hasWater && !swamp) { const c = sm(.44, .62, pick(wet, e) + (n01(x, z, 230, 6) - .5) * .3) * sm(0, 200, d); if (c > 0) h = lerp(h, floor, c); } // open coast
      return h;
    };
  }
  f.kind = kind; f.dist = dist; f.metal = metal; f.near = kind === 'land' ? 900 : 0; return f;
}
