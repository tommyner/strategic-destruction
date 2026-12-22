// Coarse-grid navigation for the playtest: passability layers + A* with string pulling. Plain data, no three.js.
export const LAYERS = ['land', 'sea', 'sub', 'hover', 'amphib'];

export class NavGrid {
  // q: {height(x,z) (water at 0), x0, z0, size}
  constructor(q, cell) {
    this.q = q; this.cell = cell; this.n = Math.ceil(q.size / cell); const N = this.n * this.n;
    this.base = {}; this.block = {}; for (const L of LAYERS) { this.base[L] = new Uint8Array(N); this.block[L] = new Uint16Array(N); }
    this.h = new Float32Array(N);
    const n = this.n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [x, z] = this.center(i, j); this.h[j * n + i] = q.height(x, z); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, h = this.h[k];
      let slope = 0;
      for (const [di, dj] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < n && b < n) slope = Math.max(slope, Math.abs(this.h[b * n + a] - h) / cell); }
      const land = h > -2.2 && slope < 1.0, sea = h < -2.4, sub = h < -5;
      this.base.land[k] = land ? 1 : 0; this.base.sea[k] = sea ? 1 : 0; this.base.sub[k] = sub ? 1 : 0;
      this.base.hover[k] = (h <= 0 || (land && slope < .8)) ? 1 : 0;
      this.base.amphib[k] = slope < 1.0 ? 1 : 0; // drives on land and along the sea floor
    }
    // edges of the map are closed
    for (let i = 0; i < n; i++) for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1]) for (const L of LAYERS) this.base[L][k] = 0;
    this.g = new Float32Array(N); this.f = new Float32Array(N); this.from = new Int32Array(N); this.stamp = new Uint32Array(N); this.closed = new Uint32Array(N); this.gen = 1;
    this.heap = new Int32Array(N + 8);
  }
  center(i, j) { return [this.q.x0 + (i + .5) * this.cell, this.q.z0 + (j + .5) * this.cell]; }
  ci(x) { return Math.max(0, Math.min(this.n - 1, Math.floor((x - this.q.x0) / this.cell))); }
  cj(z) { return Math.max(0, Math.min(this.n - 1, Math.floor((z - this.q.z0) / this.cell))); }
  ok(L, i, j) { if (i < 0 || j < 0 || i >= this.n || j >= this.n) return false; const k = j * this.n + i; return this.base[L][k] === 1 && this.block[L][k] === 0; }
  // is the straight line between two world points free (checked from the real position, not from cell centres)
  clear(L, x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / (this.cell * .34)); for (let i = 1; i <= n; i++) if (!this.okAt(L, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false; return true; }
  // roomy cell: all 8 neighbours are open too (for very large units)
  roomy(L, i, j) { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!this.ok(L, i + a, j + b)) return false; return true; }
  okAt(L, x, z) { if (L === 'air') return true; return this.ok(L, this.ci(x), this.cj(z)); }
  // block / unblock a rectangle (buildings). layers: array
  mark(x, z, w, d, layers, delta) {
    const i0 = this.ci(x - w / 2 + .1), i1 = this.ci(x + w / 2 - .1), j0 = this.cj(z - d / 2 + .1), j1 = this.cj(z + d / 2 - .1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const L of layers) { const k = j * this.n + i; this.block[L][k] = Math.max(0, this.block[L][k] + delta); }
  }
  nearestOk(L, i, j, R = 14) {
    if (this.ok(L, i, j)) return [i, j];
    for (let r = 1; r <= R; r++) {
      let best = null, bd = 1e9;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        if (this.ok(L, i + di, j + dj)) { const d = di * di + dj * dj; if (d < bd) { bd = d; best = [i + di, j + dj]; } }
      }
      if (best) return best;
    }
    return null;
  }
  los(L, i0, j0, i1, j1, test = null) {
    let di = Math.abs(i1 - i0), dj = Math.abs(j1 - j0), si = i0 < i1 ? 1 : -1, sj = j0 < j1 ? 1 : -1, err = di - dj, i = i0, j = j0;
    for (let guard = 0; guard < 2000; guard++) {
      if (test ? !test(i, j) : !this.ok(L, i, j)) return false;
      if (i === i1 && j === j1) return true;
      const e2 = 2 * err;
      if (e2 > -dj) { err -= dj; i += si; }
      if (e2 < di) { err += di; j += sj; }
      if (e2 > -dj && e2 < di && !this.ok(L, i - si, j) && !this.ok(L, i, j - sj)) return false;
    }
    return false;
  }
  // returns [[x,z],...] (excluding start) or null. this.partial = the goal cell could not be reached (path ends at the nearest point).
  // big: keep a one-cell margin to walls and buildings where possible (falls back to the tight route)
  path(L, sx, sz, tx, tz, big = false) {
    this.partial = false; if (L === 'air') return [[tx, tz]];
    if (big) { const p = this.route(L, sx, sz, tx, tz, true); if (p && !this.partial) return p; this.partial = false; }
    return this.route(L, sx, sz, tx, tz, false);
  }
  route(L, sx, sz, tx, tz, big, maxExpand = 24000) {
    const n = this.n;
    const s = this.nearestOk(L, this.ci(sx), this.cj(sz), 6); if (!s) return null;
    const t = this.nearestOk(L, this.ci(tx), this.cj(tz), 20); if (!t) return null;
    const S = s[1] * n + s[0], T = t[1] * n + t[0];
    const exact = t[0] === this.ci(tx) && t[1] === this.cj(tz);
    const test = big ? (i, j) => this.ok(L, i, j) && (this.roomy(L, i, j) || Math.max(Math.abs(i - s[0]), Math.abs(j - s[1])) < 3 || Math.max(Math.abs(i - t[0]), Math.abs(j - t[1])) < 3) : (i, j) => this.ok(L, i, j);
    if (!exact && Math.max(Math.abs(t[0] - this.ci(tx)), Math.abs(t[1] - this.cj(tz))) > 4) this.partial = true;
    if (S === T || this.los(L, s[0], s[1], t[0], t[1], test)) return [exact ? [tx, tz] : this.center(t[0], t[1])];
    const gen = ++this.gen, g = this.g, f = this.f, from = this.from, stamp = this.stamp, closed = this.closed, heap = this.heap;
    let hn = 0;
    const H = k => { const dx = Math.abs(k % n - t[0]), dz = Math.abs(((k / n) | 0) - t[1]); return Math.max(dx, dz) + .414 * Math.min(dx, dz); };
    const push = k => { let i = hn++; heap[i] = k; while (i > 0) { const p = (i - 1) >> 1; if (f[heap[p]] <= f[k]) break; heap[i] = heap[p]; i = p; } heap[i] = k; };
    const pop = () => { const top = heap[0], last = heap[--hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && f[heap[c + 1]] < f[heap[c]]) c++; if (f[heap[c]] >= f[last]) break; heap[i] = heap[c]; i = c; } heap[i] = last; return top; };
    stamp[S] = gen; g[S] = 0; f[S] = H(S); from[S] = -1; push(S);
    let best = S, bestH = H(S), found = false, exp = 0;
    while (hn > 0 && exp++ < maxExpand) {
      const k = pop(); if (closed[k] === gen) continue; closed[k] = gen;
      if (k === T) { found = true; best = T; break; }
      const hk = f[k] - g[k]; if (hk < bestH) { bestH = hk; best = k; }
      const ki = k % n, kj = (k / n) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const a = ki + di, b = kj + dj;
        if (!test(a, b)) continue;
        if (di && dj && (!this.ok(L, ki + di, kj) || !this.ok(L, ki, kj + dj))) continue;
        const m = b * n + a; if (closed[m] === gen) continue;
        let ng = g[k] + (di && dj ? 1.414 : 1);
        if (!this.ok(L, a + 1, b) || !this.ok(L, a - 1, b) || !this.ok(L, a, b + 1) || !this.ok(L, a, b - 1)) ng += .7; // hugging walls costs extra
        if (stamp[m] !== gen || ng < g[m]) { stamp[m] = gen; g[m] = ng; from[m] = k; f[m] = ng + H(m) * 1.05; push(m); }
      }
    }
    if (!found) this.partial = true;
    const cells = []; for (let k = best; k !== -1; k = from[k]) cells.push(k); cells.reverse();
    // string pulling
    const out = []; let anchor = cells[0], i = 1;
    while (i < cells.length) {
      let j = i;
      while (j + 1 < cells.length && this.los(L, anchor % n, (anchor / n) | 0, cells[j + 1] % n, (cells[j + 1] / n) | 0, test)) j++;
      out.push(cells[j]); anchor = cells[j]; i = j + 1;
    }
    const pts = out.map(k => this.center(k % n, (k / n) | 0));
    if (found && exact && pts.length) pts[pts.length - 1] = [tx, tz];
    return pts.length ? pts : null;
  }
}
