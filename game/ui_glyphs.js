// Class badges over the units: outline = how it moves (square: wheels and tracks, round: legs, diamond: air, hull: sea), sign = its job, dots = tier.
const SHAPE = {vehicle: 'square', bot: 'round', air: 'diamond', sea: 'hull', sub: 'hull'};
export function classOf(d) {
  if (d.cls) return d.cls; const id = d.id || '', w = (d.weapons || []).map(q => q.type), has = r => r.test(id);
  const job = d.commander || has(/^commander/) ? 'star' : d.builder || has(/builder/) ? 'build' : has(/jammer/) ? 'jam' : has(/radar/) ? 'radar' : has(/laser|beam_tank/) ? 'laser' : has(/sniper/) ? 'scope'
    : has(/scout/) ? 'scout' : has(/bomber/) ? 'bomb' : has(/gunship|fortress/) ? 'rotor' : has(/fighter/) ? 'dart' : has(/_sub$/) ? 'sub' : has(/carrier/) ? 'deck' : has(/^aa_|flak|rocket_bot/) ? 'aa' : has(/rocket_art/) ? 'salvo' : has(/artillery/) ? 'arc'
    : has(/bot|titan|walker/) ? 'fist' : w.length ? 'gun' : 'scout';
  const move = d.air || d.domain === 'air' ? 'air' : d.domain === 'sub' ? 'sub' : d.domain === 'sea' ? 'sea' : has(/bot|titan|walker|commander/) ? 'bot' : 'vehicle';
  return d.cls = {job, shape: SHAPE[move]};
}
// drawn on a 20 × 20 field, centre 0,0
const L = (c, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.stroke(); };
const F = (c, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.closePath(); c.fill(); };
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const arc = (c, x, y, r, a, b) => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
const SIGN = {
  gun: c => { c.fillRect(-5, -1.5, 6, 5); c.fillRect(0, -.7, 6, 2.2); },
  fist: c => { F(c, -5, -4, 5, -4, 3, 1, -3, 1); L(c, -2.4, 1, -3.4, 5); L(c, 2.4, 1, 3.4, 5); },
  aa: c => { for (const x of [-2.8, 2.8]) { L(c, x, 5, x, -2); F(c, x - 2.5, -1, x + 2.5, -1, x, -5.5); } },
  arc: c => { arc(c, 0, 4, 5.2, Math.PI, Math.PI * 1.85); dot(c, 4.8, 3.4, 1.9); },
  salvo: c => { for (const y of [-3.4, 0, 3.4]) L(c, -4 - y * .4, y + 1, 4.5 - y * .4, y - 1.4); },
  scope: c => { arc(c, 0, 0, 3.4, 0, 7); L(c, 0, -6, 0, -2); L(c, 0, 6, 0, 2); L(c, -6, 0, -2, 0); L(c, 6, 0, 2, 0); },
  laser: c => { L(c, -6, 0, 6, 0); L(c, -1, -4.5, 3, 4.5); L(c, 3, -4.5, -1, 4.5); },
  build: c => { L(c, -4, 5, 1.5, -.8); F(c, -2.6, -3.4, 1.4, -6, 5.6, -.6, 2.4, 2.2); },
  radar: c => { dot(c, -3, 3.4, 1.9); arc(c, -3, 3.4, 4.6, -Math.PI / 2, 0); arc(c, -3, 3.4, 8, -Math.PI / 2, 0); },
  jam: c => L(c, -6, 0, -3.5, -4.5, -.8, 4.5, 1.8, -4.5, 3.8, 2.5, 6, 0),
  scout: c => { L(c, -4, -4, 0, 0, -4, 4); L(c, 1, -4, 5, 0, 1, 4); },
  star: c => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 2.7 : 6.4; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.fill(); },
  dart: c => F(c, 0, -5.5, 4.6, 4.2, 0, 1.8, -4.6, 4.2),
  bomb: c => { c.beginPath(); c.ellipse(0, 1.2, 2.6, 4, 0, 0, 7); c.fill(); F(c, -2.6, -5, 2.6, -5, 0, -1.4); },
  rotor: c => { L(c, -4.2, -4.2, 4.2, 4.2); L(c, 4.2, -4.2, -4.2, 4.2); dot(c, 0, 0, 2.2); },
  sub: c => { c.beginPath(); c.ellipse(0, 1.4, 6, 2.5, 0, 0, 7); c.fill(); c.fillRect(-1.6, -3.6, 3.2, 3.6); },
  deck: c => { c.fillRect(-6.5, -.6, 13, 2.8); c.fillRect(1.5, -4, 2.6, 3.6); }
};
const cache = new Map();
export function badge(d, color, dpr) {
  const {job, shape} = classOf(d), key = job + shape + d.tier + color + dpr; let k = cache.get(key); if (k) return k;
  if (cache.size > 400) cache.clear(); k = document.createElement('canvas'); const u = dpr * .95; k.width = Math.ceil(24 * u); k.height = Math.ceil(27 * u); const c = k.getContext('2d'); c.scale(u, u); c.translate(12, 12);
  c.beginPath(); if (shape === 'round') c.arc(0, 0, 9.4, 0, 7); else { const P = {square: [-9, -9, 9, -9, 9, 9, -9, 9], diamond: [0, -11, 11, 0, 0, 11, -11, 0], hull: [-11, -7, 11, -7, 6.5, 8.5, -6.5, 8.5]}[shape]; for (let i = 0; i < 8; i += 2) c.lineTo(P[i], P[i + 1]); c.closePath(); }
  c.lineJoin = c.lineCap = 'round'; c.fillStyle = '#10151c'; c.fill(); c.lineWidth = 2; c.strokeStyle = color; c.stroke(); c.globalAlpha = .3; c.fillStyle = color; c.fill(); c.globalAlpha = 1;
  c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 1.7; SIGN[job](c);
  const n = d.tier || 1; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 4.6; c.fillStyle = '#10151c'; dot(c, x, 12.6, 2.3); c.fillStyle = '#ffd86a'; dot(c, x, 12.6, 1.5); }
  cache.set(key, k); return k;
}
// setting: auto (when zoomed out), always, off. Kept between visits.
const MODES = ['auto', 'always', 'off'];
export const icons = {mode: 'auto', MODES, set(v) { this.mode = MODES.includes(v) ? v : 'auto'; try { localStorage.setItem('sh-icons', this.mode); } catch (e) { /* no storage */ } }, next() { this.set(MODES[(MODES.indexOf(this.mode) + 1) % 3]); return this.mode; }};
try { const v = localStorage.getItem('sh-icons'); if (MODES.includes(v)) icons.mode = v; } catch (e) { /* no storage */ }
export const ICON_LABEL = {auto: 'when zoomed out', always: 'always', off: 'off'};
