// Which places ground units can really walk to. Uses the same rules as the match's path grid (play_path.js): 6 m cells,
// slope below 1, water no deeper than 2.2 m. Owned by the level agent (WORLD).
// groundReach({hAt, half, level, starts, coast}) -> {ok(x, z): joined to a start by land, at(x, z)}
import {navCell} from './play_path.js';
export function groundReach({hAt, half, level, starts, coast = false, steep = 1}) { // coast: places that hover and amphibious units reach from the water count too
  const S = half * 2, cell = navCell(S), n = Math.ceil(S / cell), h = new Float32Array(n * n), open = new Uint8Array(n * n), hit = new Uint8Array(n * n);
  const c = v => Math.max(0, Math.min(n - 1, Math.floor((v + half) / cell)));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = hAt(-half + (i + .5) * cell, -half + (j + .5) * cell);
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i, y = h[k]; open[k] = y > level - 2.2 && Math.max(Math.abs(h[k + 1] - y), Math.abs(h[k - 1] - y), Math.abs(h[k + n] - y), Math.abs(h[k - n] - y)) < cell * steep ? 1 : 0; }
  const q = []; for (const s of starts) { const k = c(s.z) * n + c(s.x); if (open[k] && !hit[k]) { hit[k] = 1; q.push(k); } }
  if (coast) for (let k = 0; k < n * n; k++) if (open[k] && !hit[k] && h[k] < level + .5) { hit[k] = 1; q.push(k); }
  while (q.length) { const k = q.pop(); for (const b of [k - 1, k + 1, k - n, k + n]) if (open[b] && !hit[b]) { hit[b] = 1; q.push(b); } }
  // a cell counts when it or a direct neighbour is joined
  const ok = (x, z) => { const i = c(x), j = c(z); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const I = i + a, J = j + b; if (I >= 0 && J >= 0 && I < n && J < n && hit[J * n + I]) return true; } return false; };
  return {ok, at: (x, z) => hit[c(z) * n + c(x)] === 1};
}
