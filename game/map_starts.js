// Start places for matches of 2 to 12 teams: how many a map holds, extra places when it has too few of its own, and who starts where.
// Pure data and deterministic: the lobby, the server and every computer in a match get the same answers. No three.js in here.
import {DMath as Math} from './dmath.js'; // same bits in every browser
import {DEFS as DEFS1} from './map_defs.js';
import {DEFS_NEW} from './map_new.js';

const DEFS = [...DEFS1, ...DEFS_NEW], RING = .72, CAP = {standard: 6, large: 8, huge: 12};
// maps whose ground has no more good places than this (found with TEAMS=max tools/mapcheck.mjs)
const LESS = {'seven_anvils@standard': 7, 'seven_anvils@large': 7, 'seven_anvils@huge': 7, 'thunderhead@standard': 5, 'gull_cliffs@standard': 5, 'gull_cliffs@large': 5};
// most teams a map can hold at this size ('standard' | 'large' | 'huge'); its own start places always count
export function maxTeams(mapId, mapSize) {
  const [id, at] = String(mapId).split('@'), size = CAP[at || mapSize] ? at || mapSize : 'standard', d = DEFS.find(q => q.id === id); if (!d) return 2;
  return Math.max(d.starts.length, Math.min(CAP[size], LESS[id + '@' + size] ?? 99));
}
// position along a square ring round the middle, 0..8, corners at 1, 3, 5, 7
const ringPos = (u, v) => { const m = Math.max(Math.abs(u), Math.abs(v)) || 1; u /= m; v /= m; return v <= -1 ? 1 + u : u >= 1 ? 3 + v : v >= 1 ? 5 - u : 7 - v; };
const ringAt = p => { p = (p + 8) % 8; return p < 2 ? [p - 1, -1] : p < 4 ? [1, p - 3] : p < 6 ? [5 - p, 1] : [-1, 7 - p]; };
// Extra places between the map's own ones, spread evenly round the map. starts: own places in metres, rough(x, z): how bad the ground is (0 flat .. 1 no use),
// avoid: [{x, z}] spots that keep their distance. Returns the list with n places, the map's own first
export function moreStarts(starts, n, half, rough, avoid = []) {
  const out = starts.map(s => ({x: s.x, z: s.z})), own = out.map(s => ringPos(s.x, s.z)).sort((a, b) => a - b), gaps = own.map((p, i) => ({p, w: i + 1 < own.length ? own[i + 1] - p : own[0] + 8 - p, k: 0}));
  for (let i = out.length; i < n; i++) { let g = gaps[0]; for (const q of gaps) if (q.w / (q.k + 1) > g.w / (g.k + 1) + 1e-9) g = q; g.k++; }
  for (const g of gaps) for (let i = 1; i <= g.k; i++) {
    const [u, v] = ringAt(g.p + g.w * i / (g.k + 1)), c = {x: u * RING * half, z: v * RING * half}; let best = c, bs = 1e9;
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
      const x = c.x + a * 26, z = c.z + b * 26; if (Math.max(Math.abs(x), Math.abs(z)) > half - 165) continue; let near = 1e9, free = 1e9; for (const s of out) near = Math.min(near, Math.hypot(s.x - x, s.z - z)); for (const s of avoid) free = Math.min(free, Math.hypot(s.x - x, s.z - z));
      const s = rough(x, z) * 3 + Math.hypot(a, b) * .06 + Math.max(0, 520 - near) / 90 + Math.max(0, 130 - free) / 60; if (s < bs) { bs = s; best = {x, z}; }
    }
    out.push(best);
  }
  return out;
}
// Who starts where. slots: the teams of a match in order, [{side, start: null | index in world.starts}]. Returns one index per team.
// Friends stand next to each other and the sides as far apart as the map allows; a wish (slot.start) comes first.
export function startPlaces(world, slots) {
  const S = world.starts, n = slots.length, at = new Array(n).fill(-1), free = new Set(S.map((_, i) => i)), side = slots.map((s, i) => s.side ?? 'own' + i);
  slots.forEach((s, i) => { if (Number.isInteger(s.start) && free.has(s.start)) { at[i] = s.start; free.delete(s.start); } });
  const fixed = at.map(v => v >= 0); if (n === 2 && !fixed[0] && !fixed[1]) return [0, 1]; // a duel uses the two places it always had
  for (let i = 0; i < n; i++) if (at[i] < 0) { const [k] = free; if (k === undefined) { at[i] = i % S.length; continue; } at[i] = k; free.delete(k); }
  if (n > S.length) return at; // cannot happen when the lobby keeps to maxTeams()
  const D = S.map(a => S.map(b => Math.hypot(a.x - b.x, a.z - b.z)));
  // low is good: near friends; the nearest enemy far away, for the worst placed team most of all
  const cost = () => { let c = 0, worst = 1e9; for (let i = 0; i < n; i++) { let foe = 1e9, mate = 0, m = 0; for (let j = 0; j < n; j++) if (j !== i) { const d = D[at[i]][at[j]]; if (side[i] === side[j]) { mate += d; m++; } else foe = Math.min(foe, d); } if (foe < 1e9) { c -= foe; worst = Math.min(worst, foe); } if (m) c += mate / m; } return c - (worst < 1e9 ? worst * 2 : 0); };
  let c = cost(); for (let round = 0, better = true; better && round < 40; round++) {
    better = false; const rest = S.map((_, i) => i).filter(k => !at.includes(k));
    for (let i = 0; i < n; i++) if (!fixed[i]) {
      for (let j = i + 1; j < n; j++) if (!fixed[j] && side[i] !== side[j]) { const a = at[i]; at[i] = at[j]; at[j] = a; const q = cost(); if (q < c - 1e-6) { c = q; better = true; } else { at[j] = at[i]; at[i] = a; } }
      for (let k = 0; k < rest.length; k++) { const a = at[i]; at[i] = rest[k]; const q = cost(); if (q < c - 1e-6) { c = q; rest[k] = a; better = true; } else at[i] = a; }
    }
  }
  return at;
}
