// Ramps from the land down into the water, so hovercraft and amphibious units (nav layers 'hover' and 'amphib' of play_path.js) can leave every island and
// every walled shore. Deterministic, no random numbers, no three.js. Owned by the level agent (WORLD). Checked by tools/qa_ramps.mjs.
import {DMath as Math} from './dmath.js';
import {navCell} from './play_path.js';
const G1 = .33, G2 = .48; // slope above and just under the waterline, slope further down

// What the shores of a map look like now. hAt(x, z): height above the water. Returns {islands: [{cells, flat, side, exits, starts, coast}], ...}.
// exits: places at least 5 path cells (30 m) wide where the ground runs gently from dry land down to the sea floor; a long beach counts once per 80 m
export function shores(hAt, size, starts) {
  const half = size / 2, c = navCell(size), n = Math.ceil(size / c), N = n * n, h = new Float32Array(N), sl = new Float32Array(N).fill(9), D = [1, -1, n, -n], at = v => Math.max(0, Math.min(n - 1, Math.floor((v + half) / c)));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = hAt(-half + (i + .5) * c, -half + (j + .5) * c);
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i, y = h[k]; sl[k] = Math.max(Math.abs(h[k + 1] - y), Math.abs(h[k - 1] - y), Math.abs(h[k + n] - y), Math.abs(h[k - n] - y)) / c; }
  const flood = ok => { const id = new Int32Array(N), size = [0], q = new Int32Array(N); let m = 0; for (let s = 0; s < N; s++) if (!id[s] && ok(s)) { let a = 0, b = 0; id[s] = ++m; q[b++] = s; while (a < b) { const k = q[a++]; for (const e of D) { const p = k + e; if (p >= 0 && p < N && !id[p] && ok(p)) { id[p] = m; q[b++] = p; } } } size.push(b); } return {id, size}; };
  // free squares: for every cell the side of the largest square of good cells that ends there
  const square = ok => { const q = new Uint16Array(N); for (let k = 0; k < N; k++) if (k >= n && k % n && ok(k)) q[k] = 1 + Math.min(q[k - 1], q[k - n], q[k - n - 1]); return q; };
  const land = flood(k => sl[k] < 1 && h[k] > -2.2), sea = flood(k => h[k] < -2.4), big = k => sea.id[k] && sea.size[sea.id[k]] * c * c > 14000;
  // a cell and its four sides whose neighbours are all level enough too: 5 cells of smooth ground
  const E = new Uint8Array(N), ok5 = k => sl[k] < .72; for (let j = 2; j < n - 2; j++) for (let i = 2; i < n - 2; i++) { const k = j * n + i; if (ok5(k) && ok5(k + 1) && ok5(k - 1) && ok5(k + n) && ok5(k - n)) E[k] = 1; }
  const wet = flood(k => E[k] && h[k] <= 0), deep = new Set(); for (let k = 0; k < N; k++) if (wet.id[k] && wet.size[wet.id[k]] > 150 && big(k)) deep.add(wet.id[k]);
  const dry = flood(k => E[k] && h[k] > 0), flat = square(k => sl[k] < .5 && h[k] > .5), isl = land.size.map(s => ({cells: s, flat: 0, side: 0, exits: [], starts: [], coast: false}));
  for (let k = 0; k < N; k++) { const a = land.id[k]; if (!a) continue; if (flat[k]) isl[a].flat++; if (flat[k] * c > isl[a].side) isl[a].side = flat[k] * c; if (!isl[a].coast && h[k] > -2.2) for (const e of [1, -1, n, -n, 6, -6, 6 * n, -6 * n]) if (h[k + e] !== undefined && big(k + e)) isl[a].coast = true; }
  const cross = new Uint8Array(N); for (let k = 0; k < N; k++) if (dry.id[k] && dry.size[dry.id[k]] >= 25) for (const e of D) if (deep.has(wet.id[k + e])) cross[k] = 1;
  for (let s = 0; s < N; s++) if (cross[s] === 1) { // clusters of crossing cells
    const q = [s]; cross[s] = 2; for (let a = 0; a < q.length; a++) for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const p = q[a] + v * n + u; if (cross[p] === 1) { cross[p] = 2; q.push(p); } }
    const L = isl[land.id[s]], m = Math.max(1, Math.floor(q.length * c / 80)); if (L) for (let a = 0; a < m; a++) { const k = q[Math.floor((a + .5) * q.length / m)]; L.exits.push({x: -half + (k % n + .5) * c, z: -half + (Math.floor(k / n) + .5) * c}); }
  }
  starts.forEach((s, i) => { const L = isl[land.id[at(s.z) * n + at(s.x)]]; if (L) L.starts.push(i); });
  const need = L => !L.coast || (L.side < 60 && !L.starts.length) ? 0 : Math.max(L.flat * c * c > 45000 ? 3 : 2, Math.min(8, L.starts.length));
  return {islands: isl, need, n, c, half, h, sl, flood, land, big};
}

// A start whose hovercraft cannot get to the sea although its tanks can walk there (a slope between .8 and 1 is in the way): one even road through the narrowest barrier
function passes({H, visit, g, size, starts, keep}) {
  for (const s of starts) {
    const {n, c, half, h, sl, flood, big, land} = shores(g, size, starts), hov = flood(k => h[k] <= 0 ? sl[k] < 9 : sl[k] < .78), at = v => Math.max(0, Math.min(n - 1, Math.floor((v + half) / c))), k0 = at(s.z) * n + at(s.x), A = hov.id[k0], wet = new Set(), walk = new Set();
    for (let k = 0; k < n * n; k++) if (big(k) && hov.id[k]) wet.add(hov.id[k]); if (!A || wet.has(A)) continue; for (let k = 0; k < n * n; k++) if (wet.has(hov.id[k]) && land.id[k]) walk.add(land.id[k]); if (!walk.has(land.id[k0])) continue;
    const X = k => -half + (k % n + .5) * c, Z = k => -half + (Math.floor(k / n) + .5) * c; let best = null, bs = 1e9;
    for (let j = 8; j < n - 8; j++) for (let i = 8; i < n - 8; i++) { const k = j * n + i; if (hov.id[k] !== A) continue; for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) { const p = k + v * n + u; if (hov.id[p] === A || !wet.has(hov.id[p]) || h[p] < 1) continue; const e = Math.hypot(u, v) * c, q = e * .4 + Math.abs(h[p] - h[k]) + Math.hypot(X(k) - s.x, Z(k) - s.z) * .02; if (q < bs && !keep.some(o => Math.hypot(o.x - X(k), o.z - Z(k)) < o.r + 50)) { bs = q; best = [k, p]; } } }
    if (!best) continue; let [ax, az, bx, bz] = [X(best[0]), Z(best[0]), X(best[1]), Z(best[1])]; const l0 = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l0, dz = (bz - az) / l0;
    for (let i = 0; i < 24 && Math.abs(g(bx, bz) - g(ax, az)) > .42 * Math.hypot(bx - ax, bz - az); i++) { ax -= dx * 4; az -= dz * 4; bx += dx * 4; bz += dz * 4; }
    const L = Math.hypot(bx - ax, bz - az), y0 = g(ax, az), y1 = g(bx, bz), W = 17; visit((ax + bx) / 2, (az + bz) / 2, L / 2 + 50, (k, px, pz, level) => { const q = (px - ax) * dx + (pz - az) * dz, t = Math.abs((pz - az) * dx - (px - ax) * dz), f = H[k], y = y0 + (y1 - y0) * Math.max(0, Math.min(1, q / L)) + level, side = 6 + Math.min(26, Math.abs(y - f) * 1.1), o = Math.max(0, -q, q - L); if (t > W + side || o > 16) return; let w = Math.min(1, (W + side - t) / side); w = w * w * (3 - 2 * w) * (1 - o / 16); H[k] = f + (y - f) * w; });
  }
}

// Cuts and fills the ramps that are missing. hAt, set(x, z, r, fn(k, x, z)): visit the grid points of the height field; H: heights; keep: [{x, z, r}] spots that stay as they are.
// Returns [{x, z, dx, dz, a, b}]: axis, a = first and b = last metre along it
export const rampHalf = size => Math.max(19, navCell(size) * 2.6); // half width in m: the path grid is coarser on very large maps
export function cutRamps({H, hAt, level, visit, size, starts, keep, metal}) {
  const HW = rampHalf(size), g = (x, z) => hAt(x, z) - level, S = (passes({H, visit: (x, z, r, fn) => visit(x, z, r, (k, a, b) => fn(k, a, b, level)), g, size, starts, keep}), shores(g, size, starts)), {n, c, half, h, land, big} = S, out = [];
  S.islands.forEach((L, id) => {
    const need = S.need(L); if (!id || L.exits.length >= need) return; const done = L.exits.slice(), cand = [], spread = Math.min(420, Math.sqrt(L.flat) * c);
    for (let j = 9; j < n - 9; j++) for (let i = 9 + j % 2; i < n - 9; i += 2) {
      const k = j * n + i; if (land.id[k] !== id || h[k] < .3) continue; let dx = 0, dz = 0, m = 0, near = 9;
      for (let v = -8; v <= 8; v++) for (let u = -8; u <= 8; u++) { const e = Math.hypot(u, v); if (e > 8.2 || h[k + v * n + u] > -1) continue; dx += u; dz += v; m++; if (e < near) near = e; }
      if (!m || near > 7) continue; const l = Math.hypot(dx, dz); if (l < m * 1.5) continue; dx /= l; dz /= l; const X = -half + (i + .5) * c, Z = -half + (j + .5) * c, r = plan(X, Z, dx, dz, G1, 1) || plan(X, Z, dx, dz, .43, .3); if (r) cand.push(r);
    }
    for (let q = done.length; q < need && cand.length; q++) {
      const home = L.starts.length ? starts[L.starts[q % L.starts.length]] : null; let best = null, bs = -1e9;
      for (const r of cand) { let d = 1e9; for (const e of done) d = Math.min(d, Math.hypot(e.x - r.x, e.z - r.z)); if (d < Math.min(90, L.side * .7)) continue; const s = r.open / 90 - r.work / (metal ? 60 : 14) + Math.min(1, d / spread) * 6 - (home ? Math.max(0, Math.hypot(home.x - r.x, home.z - r.z) - 150) / 60 : 0); if (s > bs) { bs = s; best = r; } }
      if (!best) break; done.push(best); out.push(best); best.hw = HW;
    }
  });
  // a ramp from the edge (x, z) outwards, or null when there is no room for it
  function plan(x, z, dx, dz, g1, back) { // g1: slope, back: how far it cuts into the land
    const P = (s, t) => g(x + dx * s - dz * t, z + dz * s + dx * t); let lo = 1e9, hi = -1e9, y0 = 0; for (const s of [-10, -21]) for (const t of [-HW, 0, HW]) { const y = P(s, t); lo = Math.min(lo, y); hi = Math.max(hi, y); y0 += y / 6; }
    if (lo < .6 || hi - lo > (metal ? 2.5 : 6)) return null; const a = -Math.min(metal ? 14 : 40, y0 / g1 * .55) * back, base = Math.max(P(a, 0), .8), y = s => { const q = base - (s - a) * g1; return q > -3 ? q : -3 - (s - a - (base + 3) / g1) * G2; };
    // b: from there on the sea floor itself is gentle enough
    let b = 0, work = 0, wl = a + base / g1; for (let s = a; ; s += 5) { const q = P(s, 0); if (s > wl && [0, 6, 12, 18, 24, 30].every(e => [-HW * .7, 0, HW * .7].every(t => P(s + e, t) >= y(s + e) - .3 && P(s + e, t) - P(s + e + 6, t) < 3.4))) { b = s; break; } work += Math.abs(q - y(s)) * .5; if (s > 210) return null; }
    const ex = x + dx * (b + 24), ez = z + dz * (b + 24); if (Math.max(Math.abs(ex), Math.abs(ez)) > half - 24) return null;
    for (let s = wl + 32; s < b + 60; s += 8) for (const t of [-HW - 6, 0, HW + 6]) if (P(s, t) > -2.6) return null; // open water ahead, never a bridge to somewhere else
    for (const p of keep) { const s = Math.max(a - 8, Math.min(b, (p.x - x) * dx + (p.z - z) * dz)), e = Math.hypot(x + dx * s - p.x, z + dz * s - p.z); if (e < HW + p.r) return null; }
    let open = 0; while (open < 420 && P(wl + 12 + open, 0) < -2) open += 14; return {x, z, dx, dz, a, b, wl, base, open, work, y};
  }
  for (const r of out) {
    const m = (r.a + r.b) / 2, R = (r.b - r.a) / 2 + 60; visit(r.x + r.dx * m, r.z + r.dz * m, R, (k, px, pz) => {
      const X = px - r.x, Z = pz - r.z, s = X * r.dx + Z * r.dz, t = Math.abs(-X * r.dz + Z * r.dx); if (s < r.a - 14 || s > r.b + 6) return;
      const q = (s < r.a ? r.base : r.y(s)) + level, f = H[k], side = metal ? 4.6 : 6 + Math.min(26, Math.abs(q - f) * 1.1); if (t > HW + side || (q < f && f < level - 1.2 && s > r.b - 8)) return;
      let w = Math.min(1, (HW + side - t) / side); w = w * w * (3 - 2 * w); if (s < r.a) w *= 1 - (r.a - s) / 14; H[k] = f + (q - f) * w;
    });
  }
  return out;
}
// 0..1 how much a point belongs to a ramp: 1 on the axis, .5 at the edge of the driving surface
export const rampMask = (list, x, z) => { let m = 0; for (const r of list) { const X = x - r.x, Z = z - r.z, s = X * r.dx + Z * r.dz; if (s < r.a - 8 || s > r.b + 4) continue; m = Math.max(m, Math.min(1 - Math.abs(-X * r.dz + Z * r.dx) / (r.hw * 2), .5 + (s - r.a + 1) / 14)); } return m; };
