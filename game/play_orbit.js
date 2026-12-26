// Spy satellites: where they are and what they look at. A pure function of game time, building and map, the same on every machine.
// Each satellite flies straight ground tracks that lean 22 degrees off north-south. While it is below the horizon the earth turns on, so the next pass runs
// on the neighbouring track to the west; n passes cover the whole map strip by strip, then it starts again. A second satellite flies the crossing direction.
// Economy: visionSweep {width of the strip, depth along the track, pass, gap (s), sats}. Order 'scan': e.scanA = {x, z, k satellite, t0 ordered, arr picture on, end}.
import {DMath as Math} from './dmath.js';
const TILT = 22 * Math.PI / 180, SN = Math.sin(TILT), CS = Math.cos(TILT), FAR = .6; // FAR: distance to the target at which a retasked satellite starts and stops looking, in map sizes
// flight direction (x, z) of satellite k; across the track, to the west: (dz, -dx) of the southbound, mirrored for the northbound one
const dir = k => k & 1 ? {dx: -SN, dz: -CS, ax: -CS, az: SN} : {dx: -SN, dz: CS, ax: -CS, az: -SN};
export function orbit(w, q) {
  const H = w.size / 2 * (SN + CS), n = Math.max(1, Math.ceil(2 * H / q.width - .02)), step = 2 * H / n, v = (2 * H + q.depth) / q.pass;
  return {H, n, step, v, cyc: q.pass + q.gap, cx: w.x0 + w.size / 2, cz: w.z0 + w.size / 2, h: w.size / 2};
}
// the part [lo, hi] of a line through (x, z) that lies over the map
const chord = (o, d, x, z) => { let lo = -1e9, hi = 1e9; for (const [p, c, s] of [[x, o.cx, d.dx], [z, o.cz, d.dz]]) { const a = (c - o.h - p) / s, b = (c + o.h - p) / s; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); } return [lo, hi]; };
// pass number i of satellite k: its line, the time it starts, the part [lo, hi] over the map, and in/out: when its strip touches the map
function track(o, q, e, k, i) {
  const d = dir(k), j = (i % o.n + o.n) % o.n, off = (j + .5) * o.step - o.H, x = o.cx + d.ax * off, z = o.cz + d.az * off, t0 = i * o.cyc - e.id * 7 - k * o.cyc / 2, [lo, hi] = chord(o, d, x, z), hw = q.width / 2; let a = lo, b = hi;
  for (const m of [-hw, hw]) { const [l, h] = chord(o, d, x + d.ax * m, z + d.az * m); if (l < h) { a = Math.min(a, l); b = Math.max(b, h); } }
  for (const m of [-1, 1]) for (const n of [-1, 1]) { const u = o.cx + m * o.h - x, v = o.cz + n * o.h - z, s = u * d.dx + v * d.dz; if (Math.abs(u * d.ax + v * d.az) <= hw) { a = Math.min(a, s); b = Math.max(b, s); } }
  const s0 = -o.H - q.depth / 2; return {i, j, x, z, ...d, t0, s0, lo, hi, in: t0 + (a - q.depth / 2 - s0) / o.v, out: t0 + (b + q.depth / 2 - s0) / o.v};
}
const line = (w, A, d, v) => ({x: A.x, z: A.z, ...d, v, s0: -FAR * w.size});
// Satellite k of building e at time t: {mode, x, z, s place along the line, v, line, over the map?, next: the next pass, ...}
//   'pass'  on a normal pass   'gap' below the horizon   'come' called in, on its way   'stare' camera on the chosen place
export function satAt(sim, e, k, t = sim.t) {
  const q = e.def.sweep, w = sim.w, o = orbit(w, q), A = e.scanA && e.scanA.k === k ? e.scanA : null, busy = A ? A.end : -1e9; let i = Math.floor((t + e.id * 7 + k * o.cyc / 2) / o.cyc), c = track(o, q, e, k, i), n = c;
  const mine = c.t0 >= busy; if (!mine || t >= c.in) { i++; n = track(o, q, e, k, i); } for (let g = 0; g < 40 && n.t0 < busy; g++) n = track(o, q, e, k, ++i);
  const r = {k, n: o.n, next: n, mode: 'gap', x: 0, z: 0, v: o.v, line: c, pass: c.j + 1, over: false};
  if (A && t < A.end) {
    const time = A.end - A.arr, v = 2 * FAR * w.size / time, s = -FAR * w.size + (t - A.arr) * v, l = line(w, A, dir(k), v); r.mode = t < A.arr ? 'come' : 'stare'; r.v = v; r.s = s; r.x = A.x + l.dx * s; r.z = A.z + l.dz * s; r.line = l; r.over = r.mode === 'stare'; r.tx = A.x; r.tz = A.z;
    const m = s / (FAR * w.size); r.r = e.def.scan.radius * (1 + .2 * Math.max(0, 1 - m * m)); return r; // straight above the target it sees 20% more
  }
  if (!mine || t - c.t0 >= q.pass) return r; const s = c.s0 + (t - c.t0) * o.v; r.mode = 'pass'; r.s = s; r.x = c.x + c.dx * s; r.z = c.z + c.dz * s; r.over = t >= c.in && t < c.out; return r;
}
export const satCount = e => e.def.sweep?.sats || 1;
// pictures reach the ground: built, switched on, and the side is not in a blackout
export const satLink = (sim, e) => !!e.alive && e.built >= 1 && sim.powered(e) && !(sim.teams[e.team].eSat < .05 && e.def.upkeep.e);
// who takes an order: the satellite that is not over the map now and would be the last to come back
export function satPick(sim, e) { let b = 0, m = -1e9; for (let k = 0; k < satCount(e); k++) { const a = satAt(sim, e, k), v = a.over ? -1 : a.next.in - sim.t; if (v > m) { m = v; b = k; } } return b; }

// ---------- words for the info line ----------
const up = v => Math.ceil(v - .01), clock = s => { const n = Math.max(0, up(s)); return `${Math.floor(n / 60)}:${n % 60 < 10 ? '0' : ''}${n % 60}`; };
const one = (sim, a, e, short) => a.mode === 'come' ? `arrives in ${up(e.scanA.arr - sim.t)} s` : a.mode === 'stare' ? `camera on target, ${up(e.scanA.end - sim.t)} s left` : a.over ? short ? `over the map (${a.pass}/${a.n})` : `pass ${a.pass} of ${a.n} · over the map` : `${short ? '' : 'below the horizon, '}next pass in ${clock(a.next.in - sim.t)}`;
export function satText(sim, e) {
  if (!satLink(sim, e)) return 'No energy: the link to the satellite is lost'; const N = satCount(e), l = []; for (let k = 0; k < N; k++) l.push(one(sim, satAt(sim, e, k), e, N > 1));
  const d = e.def.scan, c = (e.scanT || 0) - sim.t, aim = !d || e.scanA && sim.t < e.scanA.end ? '' : c > 0 ? `aim again in ${up(c)} s` : sim.teams[e.team].e < d.e ? `aiming needs ${d.e.toLocaleString('en-US')} energy` : N > 1 ? 'L: aim one' : 'press L to aim it';
  return (N > 1 ? l.map((s, k) => `Sat ${k + 1}: ${s}`) : [l[0][0].toUpperCase() + l[0].slice(1)]).concat(aim || []).join(' · ');
}
