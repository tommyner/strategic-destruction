// What the next click will do: cursor signs, attack brackets, range circles and landing marks. Owned by BATTLE.
import {frame, placeAt} from './play_form.js';
const RED = '#ff4a3a', AMB = '#ffb13d', GRN = '#7dff8a', BLU = '#78e1ff', GRY = '#c3ccd6';
const svg = (col, body, hx = 16, hy = 16, fb = 'crosshair') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#0b0f15" stroke-width="5">${body}</g><g stroke="${col}" stroke-width="2.2">${body}</g></svg>`)}") ${hx} ${hy}, ${fb}`;
const CROSS = '<circle cx="16" cy="16" r="8"/><path d="M16 3v8M16 21v8M3 16h8M21 16h8"/>';
const CUR = {
  attack: svg(RED, CROSS + '<circle cx="16" cy="16" r="1.5"/>'), attackFar: svg(AMB, '<circle cx="16" cy="16" r="8" stroke-dasharray="4 4.4"/><path d="M16 3v6M16 23v6M3 16h6M23 16h6"/>'),
  ground: svg(RED, CROSS + '<path d="M12 16l4 4 4-4M16 11v8"/>'), groundFar: svg(AMB, '<circle cx="16" cy="16" r="9" stroke-dasharray="4 4.4"/><path d="M12 16l4 4 4-4M16 11v8"/>'),
  no: svg(GRY, '<circle cx="16" cy="16" r="10"/><path d="M9 9l14 14"/>', 16, 16, 'not-allowed'), move: svg(GRN, '<path d="M9 8l7 7 7-7M9 17l7 7 7-7"/>', 16, 24, 'pointer'),
  repair: svg(BLU, '<path d="M7 25L17 15M24 7l-4 4 1 1 4-4a6 6 0 0 1-8 7 6 6 0 0 1 7-8z"/>', 16, 16, 'pointer'), assist: svg(BLU, '<circle cx="16" cy="16" r="10"/><path d="M16 11v10M11 16h10"/>', 16, 16, 'pointer'),
  reclaim: svg('#ffd95a', '<path d="M8 13a9 9 0 0 1 15-3l2 2M25 6v6h-6M24 19a9 9 0 0 1-15 3l-2-2M7 26v-6h6"/>', 16, 16, 'pointer'), guard: svg(BLU, '<path d="M16 5l9 3v8c0 6-4 9-9 11-5-2-9-5-9-11V8z"/>', 16, 16, 'pointer'),
  patrol: svg(GRN, '<path d="M6 12h18l-4-4M26 20H8l4 4"/>', 16, 16, 'pointer')
};
const NAME = {repair: 'Repair', assist: 'Assist', reclaim: 'Reclaim', guard: 'Guard', patrol: 'Patrol', move: 'Move'};

export class Hint {
  constructor(input) { this.i = input; this.it = null; this.t = -1; this.css = ''; }
  guns() { const i = this.i; return i.sel().filter(e => e.team === i.team && e.built >= 1 && e.def.armed && (!e.def.silo || e.def.kind === 'unit')); }
  // how the selected guns stand to a target: how many reach it now, how many must drive, how many cannot
  count(l, t) { const n = {in: 0, far: 0, near: 0, no: 0, drive: 0}; for (const e of l) { if (e === t) continue; const q = this.i.sim.aimState(e, t); n[q]++; if (q !== 'no' && e.def.kind === 'unit') n.drive++; } return n; }
  // {act, t, n, text} for the pointer position; the same rules as Input.command and Input.doMode
  think() {
    const i = this.i, s = i.sim, m = i.mouse, own = i.sel().filter(e => e.team === i.team); if (!m.in || i.place || !i.active || i.drag?.k === 'box' || i.drag?.k === 'rot' || !own.length || i.paused?.()) return null;
    const md = i.mode, ctx = md === 'attack' || md === 'launch' || md === 'super' ? 'foe' : md === 'ground' || (!md && i.alt) ? 'force' : md && md !== 'move' && md !== 'patrol' ? 'own' : 'smart', en = md === 'move' || md === 'patrol' ? null : i.target(m.x, m.y, ctx), foe = en && !i.pal(en), mode = i.mode, l = this.guns(), g = foe && !mode ? null : i.pick(m.x, m.y), dragging = i.fireLine(), fl = i.formLine(), force = !mode && i.alt && l.length;
    const aimed = (t, ground) => { const n = this.count(l, t), k = n.in + n.far + n.near; if (!k) return {act: 'no', t, n, text: ground ? 'These guns cannot fire at the ground' : `Cannot hit ${t.def.air ? 'aircraft' : t.layer === 'sub' ? 'something under water' : 'that'}`};
      const some = k > 1 && n.in < k ? ` (${n.in} of ${k})` : '', b = ground ? 'ground' : 'attack', all = n.in > 0; return {act: all ? b : n.drive ? b + 'Far' : 'no', t, n, text: all ? `In range${some}` : n.near === k ? 'Too close' : n.drive ? 'Out of range: moves closer' : `Out of range: ${Math.round(Math.min(...l.map(e => s.dist(e, t))))} m`}; };
    if (mode === 'launch' || mode === 'scan' || mode === 'super') return g ? {act: 'ground', t: null, text: ''} : null;
    if (fl) return {act: 'move', t: null, text: `${i.formName(fl.k)} · ${Math.round(fl.w)} m`, form: fl};
    if (mode === 'patrol') return i.drag?.k === 'pt' || i.pointAt(m.x, m.y) ? {act: 'patrol', t: null, text: 'Pull to move this point'} : {act: 'patrol', t: null, text: i.route ? 'Click: next point · right-click: done' : 'Click where to patrol'};
    if (dragging) return {...aimed(s.spotAt(dragging[1].x, dragging[1].z), true), line: dragging};
    if (mode === 'ground' || force) { if (foe) return aimed(en); if (en && l.some(e => e !== en)) return s.ff ? {...aimed(en), own: true} : {act: 'no', t: en, text: 'Friendly fire is off'}; return g && l.length ? aimed(s.spotAt(g.x, g.z), true) : null; }
    if (mode === 'attack') return foe ? aimed(en) : g ? {act: 'attackFar', t: null, text: 'Attack-move'} : null;
    if (mode) { const ok = mode === 'move' || mode === 'patrol' || mode === 'reclaim' || (en && !foe); return {act: ok ? mode : 'no', t: null, text: ok ? NAME[mode] || mode : `${NAME[mode] || mode}: pick something of your own or of a friend`}; }
    if (foe) return l.length ? aimed(en) : null;
    const bl = own.filter(e => e.def.builder && e !== en);
    if (en && bl.length) { const d = en.def; if (d.builder || d.factory || en.built < 1 || en.upgrade) return {act: 'assist', t: null, text: 'Assist'}; if (en.hp < d.hp) return {act: 'repair', t: null, text: 'Repair'}; }
    const un = own.some(e => e.def.kind === 'unit'); if (bl.length && g && i.pickFeature(g)) return {act: 'reclaim', t: null, text: 'Reclaim'};
    if (en && un && en.def.kind === 'unit' && !i.view.selected.has(en.id)) return {act: 'guard', t: null, text: 'Guard'};
    return (un && !en) || (!un && g && own.some(e => e.def.factory)) ? {act: 'move', t: null, text: ''} : null;
  }
  // the order went to this target: it stays marked, brightly for a moment, then as long as selected units attack it
  light(e) { this.lit = {id: e.id, t: performance.now()}; }
  hover() { const i = this.i, m = i.mouse; if (!m.in || !i.active || i.place || (i.drag && i.drag.k !== 'r')) return 0; const own = i.sel().some(e => e.team === i.team), en = own || i.mode ? this.it?.t?.id : 0; return en || i.target(m.x, m.y, 'sel')?.id || 0; }
  brackets(v, id, col, thick = 2.4, grow = 5) {
    const p = v.screen.get(id), c = v.ctx, dpr = v.overlay.width / Math.max(1, v.overlay.clientWidth); if (!p?.on) return; const x = p.blip ? p.gx : (p.x + p.gx) / 2, y = p.blip ? p.gy : (p.y + p.gy) / 2, r = Math.max(14 * dpr, Math.min(90 * dpr, p.blip ? 0 : Math.max(p.r, Math.abs(p.gy - p.y) / 2) + grow * dpr)), k = r * .45;
    for (const [w, cl] of [[thick + 2.6, 'rgba(8,10,14,.75)'], [thick, col]]) { c.strokeStyle = cl; c.lineWidth = w * dpr; c.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(x + a * r, y + b * (r - k)); c.lineTo(x + a * r, y + b * r); c.lineTo(x + a * (r - k), y + b * r); } c.stroke(); }
  }
  // patrol routes: lines, arrows and numbers; while a route is being drawn also the way to the pointer
  route(v) {
    const i = this.i, c = v.ctx, dpr = v.overlay.width / Math.max(1, v.overlay.clientWidth), L = i.routes(), on = i.mode === 'patrol'; if (!L.length && !on) return;
    const seg = (a, b, dash) => { const p = this.at(v, a.x, a.z), q = this.at(v, b.x, b.z); if (!p || !q) return; for (const [w, cl] of [[5, 'rgba(8,10,14,.55)'], [2.2, BLU]]) { c.strokeStyle = cl; c.lineWidth = w * dpr; c.setLineDash(dash ? [7 * dpr, 6 * dpr] : []); c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); } c.setLineDash([]);
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < 40 * dpr || dash) return; const ux = (q[0] - p[0]) / d, uy = (q[1] - p[1]) / d, x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, s = 6 * dpr; c.fillStyle = BLU; c.beginPath(); c.moveTo(x + ux * s, y + uy * s); c.lineTo(x - ux * s - uy * s, y - uy * s + ux * s); c.lineTo(x - ux * s + uy * s, y - uy * s - ux * s); c.fill(); };
    for (const {pts, loop} of L) { for (let k = 1; k < pts.length; k++) seg(pts[k - 1], pts[k]); if (loop) seg(pts[pts.length - 1], pts[0]);
      pts.forEach((q, k) => { const p = this.at(v, q.x, q.z); if (!p) return; c.beginPath(); c.arc(p[0], p[1], 9 * dpr, 0, 7); c.fillStyle = '#0c1a24'; c.fill(); c.strokeStyle = BLU; c.lineWidth = 2 * dpr; c.stroke(); c.fillStyle = '#fff'; c.font = `700 ${11 * dpr}px Orbitron,system-ui,sans-serif`; c.textAlign = 'center'; c.fillText(String(k + 1), p[0], p[1] + 4 * dpr); c.textAlign = 'left'; }); }
    if (!on) return; if (i.drag?.k === 'pt') { const {r, k} = i.drag.at, g = i.pick(i.mouse.x, i.mouse.y), n = r.pts.length; if (g) { if (k || r.loop) seg(r.pts[(k + n - 1) % n], g, true); if (k < n - 1 || r.loop) seg(g, r.pts[(k + 1) % n], true); } return; } const s = i.stroke?.l; if (s?.length > 1 && i.drag) { for (let k = 1; k < s.length; k++) seg(s[k - 1].g, s[k].g, true); return; }
    const m = i.mouse, g = m.in ? i.pick(m.x, m.y) : null, e = i.sel()[0], l = i.route && L[0] ? L[0].pts[L[0].pts.length - 1] : e; if (g && l) seg(l, g, true);
  }
  update() {
    const now = performance.now(), i = this.i, m = i.mouse, k = `${m.x | 0},${m.y | 0},${m.in},${i.mode},${i.alt},${i.drag?.k},${i.view.selected.size}`; if (k === this.k && now - this.t < 140) return; if (now - this.t < 30) return; this.k = k; this.t = now;
    this.it = this.think(); i.view.hover = this.hover(); const css = this.it ? CUR[this.it.act] || '' : ''; if (css !== this.css) { this.css = css; if (i.dom.style) i.dom.style.cursor = css; }
  }
  clear() { this.i.dom.style.cursor = ''; }
  mark(v, x, z, r, col, turn = 0) { // landing mark: blast circle and four ticks
    const c = v.ctx; v.ring(x, z, Math.max(2.5, r), col, null, 2); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + turn, R = Math.max(2.5, r), p = this.at(v, x + Math.cos(a) * R * .55, z + Math.sin(a) * R * .55), q = this.at(v, x + Math.cos(a) * R * 1.45, z + Math.sin(a) * R * 1.45); if (!p || !q) continue; c.strokeStyle = col; c.lineWidth = 2 * v.overlay.width / Math.max(1, v.overlay.clientWidth); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); }
  }
  at(v, x, z) { const p = v.camera.position.clone().set(x, v.sim.surf(x, z) + .5, z).project(v.camera); return p.z < 1 ? [(p.x * .5 + .5) * v.overlay.width, (-p.y * .5 + .5) * v.overlay.height] : null; }
  blast(l) { return Math.max(0, ...l.slice(0, 40).map(e => { const w = e.def.weapons[e.def.mainW]; return w && (w.ground || w.sea) ? w.aoe || 0 : 0; })); }
  // where everybody will stand: a ring for each unit (grey: no ground for it there, it takes the next free place) and an arrow for the facing
  places(v, q) {
    const i = this.i, s = i.sim, c = v.ctx, dpr = v.overlay.width / Math.max(1, v.overlay.clientWidth), l = i.marchers(), G = '#7dff8a';
    for (const us of [l.filter(e => !e.def.air), l.filter(e => e.def.air)]) { if (!us.length) continue; const fr = frame(us, q, q.x, q.z); for (const {e, u, f} of fr.L.l) { const [x, z] = placeAt(fr.x, fr.z, fr.dir, u, f); v.ring(x, z, e.def.size * .5, s.nav.okAt(s.navLayer(e.def), x, z) ? e.def.air ? '#7fd6ff' : G : GRY, null, 2); } }
    const L = Math.max(10, q.w * .15), sn = Math.sin(q.dir), cs = Math.cos(q.dir), P = [[0, 0], [L, 0], [L * .65, L * .22], [L, 0], [L * .65, -L * .22]].map(([f, u]) => this.at(v, ...placeAt(q.x + sn * 8, q.z + cs * 8, q.dir, u, f))); if (P.every(Boolean)) { c.strokeStyle = G; c.lineWidth = 3 * dpr; c.beginPath(); P.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0], p[1])); c.stroke(); }
  }
  draw(v) {
    const i = this.i, s = i.sim, c = v.ctx, dpr = v.overlay.width / Math.max(1, v.overlay.clientWidth), it = this.it, l = this.guns(); this.route(v);
    { const now = performance.now(), T = this.lit, seen = new Set(), age = T ? (now - T.t) / 900 : 9; if (T && age < 1 && s.get(T.id)) { this.brackets(v, T.id, RED, 3.4, 5 + 12 * (1 - age) ** 2); seen.add(T.id); }
      for (const e of i.sel()) { if (e.team !== i.team) continue; const o = e.orders[0], id = o?.type === 'attack' ? o.target : e.def.kind === 'building' ? e.forceTarget : 0; if (!id || seen.has(id) || seen.size > 12) continue; seen.add(id); if (s.get(id)) this.brackets(v, id, 'rgba(255,74,58,.85)', 1.8); }
      const h = i.view.hover, H = h && !seen.has(h) && !(it?.t?.id === h) && !i.view.selected.has(h) ? s.get(h) : null; if (H) this.brackets(v, h, H.team === i.team ? '#ffffffb0' : '#ff8a7ac0', 1.6); }
    if (it?.form) this.places(v, it.form);
    if (!l.length && !it) return;
    // places under fire by the selection
    const seen = new Set(); for (const e of l) { const q = e.spot || e.orders.find(o => o.type === 'ground'); if (!q) continue; const k = `${q.x / 3 | 0},${q.z / 3 | 0}`; if (seen.has(k) || seen.size > 24) continue; seen.add(k); this.mark(v, q.x, q.z, this.blast([e]), 'rgba(255,90,70,.8)', .785); }
    if (!it) return; const far = /Far$|^no$/.test(it.act), col = it.act === 'no' ? GRY : far ? AMB : RED;
    if (/^ground|^attack/.test(it.act) && it.t || it.act === 'no' && it.t) {
      const t = it.t;
      if (t.spot || i.mode === 'ground') { // reach of the selected guns: one circle per type, the nearest gun of each
        const best = new Map(); for (const e of l) { const o = best.get(e.type); if (!o || s.dist(e, t) < s.dist(o, t)) best.set(e.type, e); }
        for (const e of [...best.values()].slice(0, 4)) { const w = e.def.weapons[e.def.mainW], R = w.range * s.rangeMul(e, w); if (R < 5000) v.ring(e.x, e.z, R, 'rgba(255,70,50,.95)', [12, 7], 2.2); if (w.minRange) v.ring(e.x, e.z, w.minRange, 'rgba(255,190,60,.9)', [4, 6], 1.8); }
      }
      if (it.line) { const [a, b] = it.line, n = Math.min(24, Math.max(2, l.length)), r = this.blast(l), p = this.at(v, a.x, a.z), q = this.at(v, b.x, b.z); if (p && q) { c.strokeStyle = col; c.lineWidth = 2 * dpr; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); } for (let k = 0; k < n; k++) this.mark(v, a.x + (b.x - a.x) * k / (n - 1), a.z + (b.z - a.z) * k / (n - 1), r, col); }
      else if (t.spot) this.mark(v, t.x, t.z, this.blast(l), col);
      else this.brackets(v, t.id, col);
    }
    if (it.text) { const x = i.mouse.x * dpr + 20 * dpr, y = i.mouse.y * dpr + 26 * dpr; c.font = `600 ${12 * dpr}px Orbitron,system-ui,sans-serif`; c.textAlign = 'left'; c.lineWidth = 3.5 * dpr; c.strokeStyle = 'rgba(8,10,14,.85)'; c.strokeText(it.text, x, y); c.fillStyle = it.t ? (it.own && it.act !== 'no' ? AMB : col) : '#fff'; c.fillText(it.text, x, y); if (it.own && it.act !== 'no') { c.strokeText('Your own!', x, y + 15 * dpr); c.fillText('Your own!', x, y + 15 * dpr); } }
  }
}
