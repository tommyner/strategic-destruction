// Coarse-grid navigation for the playtest: passability layers, connected areas, A*, shared flow fields for groups, string pulling. Plain data, no three.js.
import {DMath as Math, sq} from './dmath.js'; // same bits in every browser
export const LAYERS = ['land', 'sea', 'sub', 'hover', 'amphib'];
// cell size of the path grid for a map with this side length: 6 m, a little coarser only on the largest maps
export const navCell = size => Math.max(6, size / 336);
const HUG = .7, NARROW = 7; // extra cost next to a wall; for very large units in a cell without room on every side

// Way from every cell to one goal, worked out only as far as somebody asks (Dijkstra from the goal, resumable). A whole group shares one.
export class Field {
  constructor(nav, L, big, T) {
    const N = nav.n * nav.n; this.nav = nav; this.L = L; this.big = big; this.T = T; this.ver = nav.ver; this.g = new Float32Array(N).fill(1e9); this.to = new Int32Array(N).fill(-1); this.done = new Uint8Array(N);
    this.room = big ? nav.room(L) : null; this.hk = []; this.hc = []; this.g[T] = 0; this.push(T, 0);
  }
  push(k, c) { const H = this.hk, C = this.hc; let i = H.length; H.push(k); C.push(c); while (i > 0) { const p = (i - 1) >> 1; if (C[p] <= c) break; H[i] = H[p]; C[i] = C[p]; i = p; } H[i] = k; C[i] = c; }
  // is the way from cell S known? expands at most `max` cells
  reach(S, max) {
    if (this.done[S]) return true; const nav = this.nav, n = nav.n, open = nav.open[this.L], tight = nav.tight[this.L], {g, to, done, hk, hc, big} = this;
    while (hk.length && max-- > 0) {
      const k = hk[0], lk = hk.pop(), lc = hc.pop(), hn = hk.length; if (hn) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hc[c + 1] < hc[c]) c++; if (hc[c] >= lc) break; hk[i] = hk[c]; hc[i] = hc[c]; i = c; } hk[i] = lk; hc[i] = lc; }
      if (done[k]) continue; done[k] = 1; nav.work++; const own = (tight[k] === 2 ? HUG : 0) + (big && this.room[k] <= big ? NARROW * (big + 1 - this.room[k]) : 0), g0 = g[k] + own;
      for (let q = 0; q < 8; q++) {
        const m = k + nav.D[q]; if (!open[m] || done[m]) continue; if (q > 3 && (!open[k + nav.DA[q]] || !open[k + nav.DB[q]])) continue;
        const c = g0 + (q > 3 ? 1.414 : 1); if (c < g[m]) { g[m] = c; to[m] = k; this.push(m, c); }
      }
      if (k === S) return true;
    }
    return !!done[S];
  }
}

export class NavGrid {
  // q: {height(x,z) (water at 0), x0, z0, size}
  constructor(q, cell) {
    this.q = q; this.cell = cell; this.n = Math.ceil(q.size / cell); const N = this.n * this.n;
    this.base = {}; this.block = {}; for (const L of LAYERS) { this.base[L] = new Uint8Array(N); this.block[L] = new Uint16Array(N); }
    this.h = new Float32Array(N);
    const n = this.n; this.raw = {}; for (const L of LAYERS) this.raw[L] = new Uint8Array(N);
    this.survey(0, 0, n - 1, n - 1); for (const L of LAYERS) this.settle(L);
    // open: free right now · tight: 0 roomy, 1 a corner is closed, 2 a side is closed · areas: number of the connected region
    this.D = [1, n, -1, -n, n + 1, n - 1, -n - 1, -n + 1]; this.DA = [0, 0, 0, 0, 1, -1, -1, 1]; this.DB = [0, 0, 0, 0, n, n, -n, -n];
    this.open = {}; this.tight = {}; this.areas = {}; this.rooms = {}; this.ver = 1; this.work = 0; this.limit = 1e9; this.later = false; this.fields = new Map(); this.asked = new Map();
    for (const L of LAYERS) { this.open[L] = this.base[L].slice(); this.tight[L] = new Uint8Array(N); this.retouch(L, 0, 0, n - 1, n - 1); }
    const room = () => ({g: new Float32Array(N), f: new Float32Array(N), from: new Int32Array(N), stamp: new Uint32Array(N), closed: new Uint32Array(N), heap: new Int32Array(N * 4 + 8), gen: 0});
    this.once = room(); this.slow = room(); this.job = null; // slow: a long search that is spread over several steps (job)
  }
  // what the ground allows in these cells (no buildings)
  survey(i0, j0, i1, j1) {
    const n = this.n, h = this.h, c = this.cell, ch = new Map(); i0 = Math.max(0, i0); j0 = Math.max(0, j0); i1 = Math.min(n - 1, i1); j1 = Math.min(n - 1, j1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const [x, z] = this.center(i, j); h[j * n + i] = this.q.height(x, z); }
    for (let j = Math.max(1, j0 - 1); j <= Math.min(n - 2, j1 + 1); j++) for (let i = Math.max(1, i0 - 1); i <= Math.min(n - 2, i1 + 1); i++) { // the edges of the map stay closed
      const k = j * n + i, y = h[k], slope = Math.max(Math.abs(h[k + 1] - y), Math.abs(h[k - 1] - y), Math.abs(h[k + n] - y), Math.abs(h[k - n] - y)) / c, land = y > -2.2 && slope < 1, R = this.raw;
      const set = (L, v) => { if (R[L][k] !== v) { R[L][k] = v; if (!ch.has(L)) ch.set(L, []); ch.get(L).push(k); } };
      set('land', land ? 1 : 0); set('sea', y < -2.4 ? 1 : 0); set('sub', y < -5 ? 1 : 0); set('hover', y <= 0 || (land && slope < .8) ? 1 : 0); set('amphib', slope < 1 ? 1 : 0); // amphib drives on land and along the sea floor
    }
    return ch;
  }
  // base = raw without isolated ledges and puddles nobody can leave (regions under 60 cells, unless a side starts there)
  settle(L) {
    const n = this.n, r = this.raw[L], b = this.base[L], q = this.from ||= new Int32Array(n * n), seen = new Uint8Array(n * n), D = [1, -1, n, -n], keep = (this.q.starts || []).map(p => this.cj(p.z) * n + this.ci(p.x));
    for (let s = 0; s < r.length; s++) { if (!r[s]) { b[s] = 0; continue; } if (seen[s]) continue; let h = 0, t = 0; seen[s] = 1; q[t++] = s; while (h < t) { const k = q[h++]; for (const e of D) if (r[k + e] && !seen[k + e]) { seen[k + e] = 1; q[t++] = k + e; } } let v = 1; if (t < 60) { v = 0; for (let i = 0; i < t && !v; i++) if (keep.includes(q[i])) v = 1; } for (let i = 0; i < t; i++) b[q[i]] = v; }
  }
  // the same after a few cells changed: only the regions they touch are looked at. Returns the cells whose base changed
  settleAt(L, cells) {
    const n = this.n, r = this.raw[L], b = this.base[L], D = [1, -1, n, -n], keep = (this.q.starts || []).map(p => this.cj(p.z) * n + this.ci(p.x)), out = [], put = (k, v) => { if (b[k] !== v) { b[k] = v; out.push(k); } }, done = new Set();
    for (const c of cells) { if (!r[c]) put(c, 0); for (const s of [c, c + 1, c - 1, c + n, c - n]) {
      if (!r[s] || done.has(s)) continue; const q = [s], seen = new Set(q); for (let h = 0; h < q.length && q.length < 60; h++) for (const e of D) { const k = q[h] + e; if (r[k] && !seen.has(k)) { seen.add(k); q.push(k); } }
      const v = q.length >= 60 || q.some(k => keep.includes(k)) ? 1 : 0; for (const k of q) { done.add(k); put(k, v); }
      if (v) for (let h = 0; h < q.length; h++) for (const e of D) { const k = q[h] + e; if (r[k] && !b[k]) { put(k, 1); q.push(k); } } // ground that was cut off before belongs to it now
    } }
    return out;
  }
  // the ground was levelled inside this rectangle (world units): look at it again, buildings stay marked
  refresh(x0, z0, x1, z1) {
    const n = this.n, diff = this.survey(this.ci(x0) - 1, this.cj(z0) - 1, this.ci(x1) + 1, this.cj(z1) + 1); let ch = false;
    for (const [L, cells] of diff) { const o = this.open[L], b = this.base[L], bl = this.block[L]; let c = false, i0 = n, i1 = 0, j0 = n, j1 = 0; const on = [], off = []; for (const k of this.settleAt(L, cells)) { const v = b[k] && !bl[k] ? 1 : 0; if (v !== o[k]) { o[k] = v; c = true; (v ? on : off).push(k); const i = k % n, j = (k / n) | 0; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); } } if (c) { this.retouch(L, i0 - 1, j0 - 1, i1 + 1, j1 + 1); this.touched(L, on, off, i0, j0, i1, j1); ch = true; } }
    if (ch) this.ver++;
  }
  retouch(L, i0, j0, i1, j1) {
    const n = this.n, o = this.open[L], t = this.tight[L];
    for (let j = Math.max(1, j0); j <= Math.min(n - 2, j1); j++) for (let i = Math.max(1, i0); i <= Math.min(n - 2, i1); i++) { const k = j * n + i; t[k] = !(o[k + 1] && o[k - 1] && o[k + n] && o[k - n]) ? 2 : !(o[k + n + 1] && o[k + n - 1] && o[k - n + 1] && o[k - n - 1]) ? 1 : 0; }
  }
  // distance of every open cell to the next closed one: 1 = beside it (diagonals count), at most 9
  room(L) {
    let a = this.rooms[L]; if (a) return a; const n = this.n, o = this.open[L]; a = this.rooms[L] = new Uint8Array(n * n);
    for (let k = n + 1; k < n * n - n - 1; k++) if (o[k]) a[k] = Math.min(9, 1 + Math.min(a[k - 1], a[k - n], a[k - n - 1], a[k - n + 1]));
    for (let k = n * n - n - 2; k > n; k--) if (o[k]) a[k] = Math.min(a[k], 1 + Math.min(a[k + 1], a[k + n], a[k + n + 1], a[k + n - 1])); return a;
  }
  center(i, j) { return [this.q.x0 + (i + .5) * this.cell, this.q.z0 + (j + .5) * this.cell]; }
  ci(x) { return Math.max(0, Math.min(this.n - 1, Math.floor((x - this.q.x0) / this.cell))); }
  cj(z) { return Math.max(0, Math.min(this.n - 1, Math.floor((z - this.q.z0) / this.cell))); }
  ok(L, i, j) { return i >= 0 && j >= 0 && i < this.n && j < this.n && this.open[L][j * this.n + i] === 1; }
  // is the straight line between two world points free (checked from the real position, not from cell centres)
  clear(L, x0, z0, x1, z1, big = false) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / (this.cell * .34)), t = big ? this.room(L) : null; for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (!this.okAt(L, x, z) || (t && t[this.cj(z) * this.n + this.ci(x)] <= big)) return false; } return true; }
  // roomy cell: all 8 neighbours are open too (for very large units)
  roomy(L, i, j) { return this.ok(L, i, j) && this.tight[L][j * this.n + i] === 0; }
  okAt(L, x, z) { if (L === 'air') return true; return this.ok(L, this.ci(x), this.cj(z)); }
  // block / unblock a rectangle (buildings). layers: array
  mark(x, z, w, d, layers, delta) {
    const i0 = this.ci(x - w / 2 + .1), i1 = this.ci(x + w / 2 - .1), j0 = this.cj(z - d / 2 + .1), j1 = this.cj(z + d / 2 - .1); let ch = false;
    for (const L of layers) {
      let c = false; const on = [], off = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.n + i, b = this.block[L][k] = Math.max(0, this.block[L][k] + delta), o = this.base[L][k] && !b ? 1 : 0; if (o !== this.open[L][k]) { this.open[L][k] = o; c = true; (o ? on : off).push(k); } }
      if (c) { this.retouch(L, i0 - 1, j0 - 1, i1 + 1, j1 + 1); this.touched(L, on, off, i0, j0, i1, j1); ch = true; }
    }
    if (ch) this.ver++;
  }
  // cells inside this rectangle opened (on) or closed (off): keep `areas` and `rooms` right without going through the whole map again
  touched(L, on, off, i0, j0, i1, j1) {
    const n = this.n, o = this.open[L], a = this.areas[L], r = this.rooms[L];
    if (a && !(on.length ? !off.length && this.joined(a, on) : this.unsplit(L, a, off, i0, j0, i1, j1))) this.areas[L] = null;
    if (r) { // a change is felt 8 cells away at most
      i0 = Math.max(1, i0 - 8); j0 = Math.max(1, j0 - 8); i1 = Math.min(n - 2, i1 + 8); j1 = Math.min(n - 2, j1 + 8);
      for (let j = j0; j <= j1; j++) for (let k = j * n + i0, e = j * n + i1; k <= e; k++) r[k] = o[k] ? Math.min(9, 1 + Math.min(r[k - 1], r[k - n], r[k - n - 1], r[k - n + 1])) : 0;
      for (let j = j1; j >= j0; j--) for (let k = j * n + i1, e = j * n + i0; k >= e; k--) if (o[k]) r[k] = Math.min(r[k], 1 + Math.min(r[k + 1], r[k + n], r[k + n + 1], r[k + n - 1]));
    }
  }
  // opened cells take the number of the region they touch; false when they join two regions
  joined(a, on) {
    const D = this.D, id = a.id, left = new Set(on);
    for (const s of on) {
      if (!left.delete(s)) continue; const q = [s]; let c = 0;
      for (let h = 0; h < q.length; h++) for (let e = 0; e < 4; e++) { const m = q[h] + D[e]; if (left.delete(m)) q.push(m); else if (id[m] && id[m] !== c) { if (c) return false; c = id[m]; } }
      if (!c) { c = a.size.length; a.size.push(0); } for (const k of q) id[k] = c; a.size[c] += q.length;
    }
    return true;
  }
  // cells were closed: true when their open neighbours still reach each other close by, so no region fell apart
  unsplit(L, a, off, i0, j0, i1, j1) {
    const n = this.n, D = this.D, o = this.open[L], id = a.id, c = id[off[0]], ask = new Set();
    for (const k of off) { if (id[k] !== c) return false; for (let e = 0; e < 4; e++) if (o[k + D[e]]) ask.add(k + D[e]); }
    if (ask.size > 1) {
      const M = 10, s = ask.values().next().value, seen = new Set([s]), q = [s]; ask.delete(s); i0 -= M; j0 -= M; i1 += M; j1 += M;
      for (let h = 0; h < q.length && ask.size; h++) for (let e = 0; e < 4; e++) { const m = q[h] + D[e], i = m % n, j = (m / n) | 0; if (!o[m] || seen.has(m) || i < i0 || i > i1 || j < j0 || j > j1) continue; seen.add(m); ask.delete(m); q.push(m); }
      if (ask.size) return false;
    }
    for (const k of off) id[k] = 0; a.size[c] -= off.length; return true;
  }
  // connected regions: {id: region of every cell (0 = closed), size: cells per region}
  area(L) {
    let a = this.areas[L]; if (a) return a; const n = this.n, o = this.open[L], id = new Int32Array(n * n), size = [0], q = this.from; let c = 0;
    for (let s = 0; s < id.length; s++) if (o[s] && !id[s]) { let h = 0, t = 0; id[s] = ++c; q[t++] = s; while (h < t) { const k = q[h++]; for (let e = 0; e < 4; e++) { const m = k + this.D[e]; if (o[m] && !id[m]) { id[m] = c; q[t++] = m; } } } size.push(t); }
    return this.areas[L] = {id, size};
  }
  areaAt(L, x, z) { return this.area(L).id[this.cj(z) * this.n + this.ci(x)]; }
  // closest cell that passes `test(k)`, searching outwards
  search(i, j, R, test) {
    const n = this.n; let best = null, bd = 1e9;
    for (let r = 0; r <= R; r++) {
      if (r * r > bd) break; // a ring further out cannot be closer
      for (let dj = -r; dj <= r; dj++) { const b = j + dj; if (b < 0 || b >= n) continue; const st = Math.abs(dj) === r ? 1 : 2 * r; for (let di = -r; di <= r; di += st || 1) { const a = i + di; if (a < 0 || a >= n) continue; const d = di * di + dj * dj; if (d < bd && test(b * n + a)) { bd = d; best = [a, b]; } } }
    }
    return best;
  }
  nearestOk(L, i, j, R = 14) { const o = this.open[L]; return this.ok(L, i, j) ? [i, j] : this.search(i, j, R, k => o[k] === 1); }
  los(L, i0, j0, i1, j1, big = 0) {
    const n = this.n, o = this.open[L], tg = big ? this.room(L) : null;
    let di = Math.abs(i1 - i0), dj = Math.abs(j1 - j0), si = i0 < i1 ? 1 : -1, sj = j0 < j1 ? 1 : -1, err = di - dj, i = i0, j = j0;
    for (let guard = 0; guard < 2000; guard++) {
      const k = j * n + i; if (!o[k] || (big && tg[k] <= big)) return false;
      if (i === i1 && j === j1) return true;
      const e2 = 2 * err, a = e2 > -dj, b = e2 < di;
      if (a) { err -= dj; i += si; }
      if (b) { err += di; j += sj; }
      if (a && b && (!o[j * n + i - si] || !o[(j - sj) * n + i])) return false; // never squeeze diagonally past a corner
    }
    return false;
  }
  // start and goal cell for a trip: the goal is moved to the closest place that can be reached from here. null = no way at all
  ends(L, sx, sz, tx, tz) {
    const n = this.n, A = this.area(L), gi = this.ci(tx), gj = this.cj(tz), gk = gj * n + gi; let s = [this.ci(sx), this.cj(sz)];
    if (!A.id[s[1] * n + s[0]]) { const c0 = A.id[gk]; s = (c0 && this.search(s[0], s[1], 3, k => A.id[k] === c0)) || this.search(s[0], s[1], 6, k => A.id[k] > 0); if (!s) return null; }
    const c = A.id[s[1] * n + s[0]], S = s[1] * n + s[0], key = L + gk + '/' + c; if (this.endVer !== this.ver || this.endC.size > 800) { this.endVer = this.ver; this.endC = new Map(); } const hit = this.endC.get(key); if (hit) return {S, ...hit};
    let t = [gi, gj], partial = false;
    if (A.id[gk] !== c) {
      t = this.search(gi, gj, n, k => A.id[k] === c); const far = Math.max(Math.abs(t[0] - gi), Math.abs(t[1] - gj)); partial = far > 4 || A.id[gk] > 0;
      if (!partial && far > 1) { const o = this.search(gi, gj, 5, k => A.id[k] > 0); if (o && Math.hypot(t[0] - gi, t[1] - gj) > Math.hypot(o[0] - gi, o[1] - gj) + 1.5) partial = true; } // a better spot exists, but across a wall or a river
    }
    const r = {T: t[1] * n + t[0], exact: A.id[gk] === c, partial, area: A.size[c]}; this.endC.set(key, r); return {S, ...r};
  }
  // returns [[x,z],...] (excluding start) or null. this.partial = the goal cell could not be reached (path ends at the nearest point).
  // big: cells of margin that a large hull keeps to walls and shores where possible. group: a point [x,z] near the goal that many units share.
  path(L, sx, sz, tx, tz, big = false, group = null) {
    this.partial = this.later = false; this.end = [tx, tz]; if (L === 'air') return [[tx, tz]];
    const e = this.ends(L, sx, sz, tx, tz); if (!e) { this.partial = true; return null; }
    this.partial = e.partial; this.home = e.area; const n = this.n, {S, T} = e, si = S % n, sj = (S / n) | 0, end = e.exact ? [tx, tz] : this.center(T % n, (T / n) | 0); this.end = end;
    if (S === T || this.los(L, si, sj, T % n, (T / n) | 0, big)) return [end];
    let cells = null;
    if (group) { // everybody takes the shared way to the middle of the group and turns off to the own place as soon as it is in sight
      const q = this.ends(L, sx, sz, group[0], group[1]), F = q && this.field(L, big, q.T);
      if (F && !F.reach(S, this.limit) && F.hk.length) { this.later = true; return null; } // the shared way is still being worked out: ask again next step
      if (F && F.done[S]) { cells = this.trace(F, S); let a = Math.max(0, cells.length - 40), hit = -1; for (; a < cells.length; a++) if (this.los(L, cells[a] % n, (cells[a] / n) | 0, T % n, (T / n) | 0, false)) { hit = a; break; } if (hit >= 0) { cells.length = hit + 1; cells.push(T); } else { const r = this.astar(L, cells[cells.length - 1], T, big); if (r) cells.push(...r.slice(1)); } }
    }
    if (!cells && !(this.limit < 1e9 && this.going(L, S, T, big))) { // the third unit that asks for the same goal gets a shared field built
      const key = L + (big | 0) + ':' + T, F = this.fields.get(key), c = (this.asked.get(key) || 0) + 1; if (this.asked.size > 400) this.asked.clear(); this.asked.set(key, c);
      if (this.limit < 1e9 ? (F && F.ver === this.ver) || c > 2 : F && F.ver === this.ver && F.done[S]) { const f = this.field(L, big, T); if (f.reach(S, this.limit)) cells = this.trace(f, S); else if (f.hk.length) { this.later = true; return null; } }
    }
    if (!cells) cells = this.astar(L, S, T, big); if (this.later) return null; if (!cells) { this.partial = true; return null; }
    const out = this.pull(L, cells, big); out[out.length - 1] = end; return out;
  }
  field(L, big, T) {
    const key = L + (big | 0) + ':' + T; let F = this.fields.get(key); if (F && F.ver === this.ver) return F;
    this.fields.delete(key); if (this.fields.size >= 14) this.fields.delete(this.fields.keys().next().value); this.fields.set(key, F = new Field(this, L, big, T)); return F;
  }
  trace(F, S) { const c = [S]; for (let k = S; k !== F.T && c.length < 4000;) { k = F.to[k]; if (k < 0) break; c.push(k); } this.work += 40; return c; }
  // is a search for this trip under way? (the unit may have moved on a little since it began)
  going(L, S, T, big) { const j = this.job, n = this.n; return j && j.ver === this.ver && j.L === L && j.T === T && j.big === big && Math.abs(S % n - j.S % n) < 4 && Math.abs(((S / n) | 0) - ((j.S / n) | 0)) < 4 ? j : null; }
  // cells of the cheapest way from S to T (same region, so there always is one). With this.limit set it stops after so many cells, sets `later` and goes on at the next call
  astar(L, S, T, big) {
    if (S === T) return [S]; const n = this.n, ti = T % n, tj = (T / n) | 0, open = this.open[L], tight = this.tight[L], room = big ? this.room(L) : null, part = this.limit < 1e9, W = part ? this.slow : this.once, {g, f, from, stamp, closed, heap} = W, cap = heap.length, D = this.D, DA = this.DA, DB = this.DB;
    const old = part ? this.going(L, S, T, big) : null, gen = old ? W.gen : ++W.gen; let hn = 0, found = false, left = part ? this.limit : 1e9; if (part) this.job = null;
    if (old) hn = old.hn; else { const dx = Math.abs(S % n - ti), dz = Math.abs(((S / n) | 0) - tj); stamp[S] = gen; g[S] = 0; f[S] = Math.max(dx, dz) + .414 * Math.min(dx, dz); from[S] = -1; heap[hn++] = S; }
    while (hn > 0) {
      if (left-- <= 0) { this.job = {L, S: old ? old.S : S, T, big, ver: this.ver, hn}; this.later = true; return null; }
      const k = heap[0], last = heap[--hn], fl = f[last]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; let fc = f[heap[c]]; if (c + 1 < hn) { const f2 = f[heap[c + 1]]; if (f2 < fc) { c++; fc = f2; } } if (fc >= fl) break; heap[i] = heap[c]; i = c; } heap[i] = last;
      if (closed[k] === gen) continue; closed[k] = gen; this.work++; if (k === T) { found = true; break; } const gk = g[k];
      for (let q = 0; q < 8; q++) {
        const m = k + D[q]; if (!open[m] || closed[m] === gen) continue; if (q > 3 && (!open[k + DA[q]] || !open[k + DB[q]])) continue;
        const ng = gk + (q > 3 ? 1.414 : 1) + (tight[m] === 2 ? HUG : 0) + (big && room[m] <= big ? NARROW * (big + 1 - room[m]) : 0);
        if (stamp[m] !== gen || ng < g[m]) {
          stamp[m] = gen; g[m] = ng; from[m] = k; const mj = (m / n) | 0, dx = Math.abs(m - mj * n - ti), dz = Math.abs(mj - tj); f[m] = ng + (dx > dz ? dx + .414 * dz : dz + .414 * dx) * 1.05;
          if (hn < cap) { const v = f[m]; let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (f[heap[p]] <= v) break; heap[i] = heap[p]; i = p; } heap[i] = m; }
        }
      }
    }
    if (!found) return null; const cells = []; for (let k = T; k !== -1; k = from[k]) cells.push(k); return cells.reverse();
  }
  // string pulling: keep only the corners. Looks ahead in doubling steps, so long ways stay cheap
  pull(L, cells, big) {
    const n = this.n, out = [], N = cells.length, see = (a, b) => this.los(L, cells[a] % n, (cells[a] / n) | 0, cells[b] % n, (cells[b] / n) | 0, big); let a = 0;
    while (a < N - 1) { let lo = a + 1, st = 2; while (a + st < N && see(a, a + st)) { lo = a + st; st *= 2; } let hi = Math.min(N, a + st); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (see(a, m)) lo = m; else hi = m; } out.push(cells[lo]); a = lo; }
    if (!out.length) out.push(cells[N - 1]); return out.map(k => this.center(k % n, (k / n) | 0));
  }
  // places for a group: sizes[] (large first) around cell T, all reachable on foot from it. taken: [{x,z,r}] occupied discs. dir: heading, back[i]: 0..1 how far to the rear
  slots(L, tx, tz, sizes, taken = [], dir = 0, back = [], margin = null, rooms = null) { // rooms: radius of the place of each one
    const n = this.n, o = this.open[L], tg = this.tight[L], c = this.cell, n2 = n * 2, f = c / 2, T = this.cj(tz) * n + this.ci(tx); if (!o[T]) return null;
    // candidate points: four per cell, spreading from the goal over open ground only
    const seen = this.sl ||= new Int32Array(n * n), at = this.sp ||= new Int32Array(n2 * n2), q = [T], need = Math.min(9000, sizes.reduce((a, s, i) => a + sq(rooms ? rooms[i] * 2 + .4 : s + 2), 0) / (c * c) * 1.9 + 24 + taken.length * 2); seen.fill(0); at.fill(0); seen[T] = 1;
    for (let h = 0; h < q.length && q.length < need; h++) { const k = q[h], d = seen[k] + 1; for (let e = 0; e < 4; e++) { const m = k + this.D[e]; if (o[m] && !seen[m]) { seen[m] = d; q.push(m); } } }
    const N = q.length * 4, X = new Float32Array(N + 1), Z = new Float32Array(N + 1), S = new Float32Array(N + 1), A = new Float32Array(N + 1), room = new Float32Array(N + 1).fill(1e9), G = new Uint8Array(N + 1), K0 = new Uint8Array(N + 1), wide = margin ? this.room(L) : null, sn = Math.sin(dir), cs = Math.cos(dir), x0 = this.q.x0 + f / 2, z0 = this.q.z0 + f / 2; let p = 1;
    for (const k of q) { const i = k % n, j = (k / n) | 0, way = (seen[k] - 1) * c * .72; for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { const x = x0 + (i * 2 + u) * f, z = z0 + (j * 2 + v) * f; at[(j * 2 + v) * n2 + i * 2 + u] = p; X[p] = x; Z[p] = z; S[p] = Math.max(Math.hypot(x - tx, z - tz), way); A[p] = (x - tx) * sn + (z - tz) * cs; G[p] = tg[k]; K0[p] = margin ? wide[k] : 0; p++; } }
    if (sizes.length === 1 && !taken.length) return [[tx, tz]];
    // room[p]: free radius around a point. A new disc only changes the points close to it
    const put = (x, z, r, reach) => { const R = r + reach, i0 = Math.max(0, Math.ceil((x - R - x0) / f)), i1 = Math.min(n2 - 1, Math.floor((x + R - x0) / f)), j0 = Math.max(0, Math.ceil((z - R - z0) / f)), j1 = Math.min(n2 - 1, Math.floor((z + R - z0) / f)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = at[j * n2 + i]; if (k) { const w = Math.hypot(X[k] - x, Z[k] - z) - r; if (w < room[k]) room[k] = w; } } };
    for (const t of taken) put(t.x, t.z, t.r, rooms ? Math.max(...rooms) : sizes[0] * .5 + 1);
    const lists = new Map(), out = [];
    sizes.forEach((s, si) => {
      const w = Math.round((back[si] || 0) * 4) / 4, r = rooms ? rooms[si] : s * .5 + .8; let l = lists.get(w), hit = 0; if (!l) { const K = new Float32Array(N + 1); for (let i = 1; i <= N; i++) K[i] = S[i] + A[i] * w * .9; lists.set(w, l = {from: new Map(), p: Uint32Array.from({length: N}, (_, i) => i + 1).sort((a, b) => K[a] - K[b])}); }
      for (let pass = 0; pass < 3 && !hit; pass++) { const R = pass === 2 ? r * .6 : r, key = s * 4 + pass; let i = l.from.get(key) || 0; for (; i < N; i++) { const k = l.p[i]; if (room[k] >= R && !(pass === 0 && (margin && margin(s) ? K0[k] <= margin(s) : s > 7 && G[k] === 2))) { hit = k; break; } } l.from.set(key, i); } // what was too small for this size before still is
      if (hit) put(X[hit], Z[hit], r, r); out.push(hit ? [X[hit], Z[hit]] : [tx, tz]);
    });
    return out;
  }
}
