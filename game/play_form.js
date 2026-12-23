// Formations: who stands where. Plain numbers, used by the match (play_sim.js) and by the preview on the map (play_aim.js), so both always agree.
import {DMath as Math} from './dmath.js';
export const FORMS = ['line', 'column', 'wedge', 'box'];
export const FORM_LABEL = {line: 'Line', column: 'Column', wedge: 'Wedge', box: 'Box'}, FORM_AIR = {line: 'Abreast', column: 'Trail', wedge: 'V', box: 'Box'};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 0 front, 1 anti-air, scouts and helpers, 2 artillery, 3 builders
export function roleOf(d) { if (d.commander) return 1; if (d.builder) return 3; if (!d.armed) return d.air ? 0 : 1; if (d.air) return 0; const w = d.weapons[d.mainW]; return w && w.air && !w.ground && !w.sea ? 1 : d.maxRange > 160 && d.size < 26 ? 2 : 0; }
// a clean form or null: {k, dir: facing at the goal in radians or null, w: width in metres or 0}
export function cleanForm(f) { if (!f || typeof f !== 'object' || !FORMS.includes(f.k)) return null; const n = v => typeof v === 'number' && Number.isFinite(v); return {k: f.k, dir: n(f.dir) ? Math.atan2(Math.sin(f.dir), Math.cos(f.dir)) : null, w: n(f.w) ? clamp(f.w, 0, 3000) : 0}; }
// Places of the units around the middle of the body: u to the side, f forward. The order inside a rank follows where the units stand now
// (seen along dir), so ways do not cross. Returns {l: [{e, u, f}], w, d}
export function layout(us, form, dir) {
  const sn = Math.sin(dir), cs = Math.cos(dir), loose = form.k === 'box' ? 1.45 : 1, room = e => e.def.size * (e.def.sea ? 1.25 : e.def.air ? 1.2 : 1.05) * loose + 3;
  const a = us.map(e => ({e, r: roleOf(e.def), s: room(e), y: e.x * sn + e.z * cs, x: e.x * cs - e.z * sn})).sort((p, q) => p.r - q.r || q.y - p.y || p.e.id - q.e.id), n = a.length, front = a.filter(q => !q.r).length || n;
  const wide = form.w && form.k !== 'column', cap = form.k === 'column' ? (form.w ? clamp(Math.round(form.w / (Math.max(...a.map(q => q.s)) * 1.5)), 1, 4) : n < 5 ? 1 : n < 25 ? 2 : 3) : form.k === 'box' ? Math.ceil(Math.sqrt(n)) : form.k === 'line' ? Math.max(8, Math.ceil(Math.sqrt(front * 4))) : n <= 7 ? n : Math.ceil(Math.sqrt(n * 3)) | 1;
  const ranks = []; let R = null; for (const q of a) { if (!R || (wide ? R.w + q.s > Math.max(form.w, q.s) + .01 : R.l.length >= cap) || (q.r && !R.l[0].r)) ranks.push(R = {l: [], w: 0}); R.l.push(q); R.w += q.s; }
  let y = 0, W = 0, lo = 0; const k = form.w ? clamp(form.w / Math.max(...ranks.map(r => r.w)), 1, 3) : 1, out = [];
  for (const r of ranks) {
    const deep = Math.max(...r.l.map(q => q.s)); r.l.sort((p, q) => p.x - q.x || p.e.id - q.e.id); let x = -r.w * k / 2; if (y) y -= deep / 2 * (form.k === 'wedge' ? 1.35 : 1.1);
    for (const q of r.l) { const u = x + q.s * k / 2, f = y - (form.k === 'wedge' ? Math.abs(u) * .8 : 0); x += q.s * k; out.push({e: q.e, u, f}); lo = Math.min(lo, f); W = Math.max(W, Math.abs(u) * 2 + q.s); }
    y -= deep / 2 * (form.k === 'wedge' ? 1.35 : 1.1); if (!y) y = -1e-6;
  }
  for (const q of out) q.f -= lo / 2; return {l: out, w: W, d: -lo, k}; // k: how far a drawn width pulls the ranks apart; they march closed and open at the goal
}
// middle and facing of the body for a goal (x, z). A drawn width puts the front rank on the drawn line
export function frame(us, form, x, z, from = null) {
  let cx = 0, cz = 0; for (const e of us) { cx += e.x; cz += e.z; } cx /= us.length; cz /= us.length; if (from) { cx = from.x; cz = from.z; }
  const go = Math.hypot(x - cx, z - cz) > 6 ? Math.atan2(x - cx, z - cz) : us[0].yaw, dir = form.dir ?? go, near = Math.hypot(x - cx, z - cz) < 60, L = layout(us, form, near ? dir : go), back = form.w ? L.d / 2 : 0;
  return {L, dir, go, cx, cz, x: x - Math.sin(dir) * back, z: z - Math.cos(dir) * back};
}
export const placeAt = (x, z, yaw, u, f) => { const s = Math.sin(yaw), c = Math.cos(yaw); return [x + s * f + c * u, z + c * f - s * u]; };
