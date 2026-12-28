// Health and build bars over units and buildings: one clean, unbroken bar in a steel frame, no divisions (the player's wish).
//   Argan: slanted ends and a chevron shield in team colour. Cavex: straight front, cut end and a hooked claw. What was just shot off glows and cools down.
//   Build bar: smooth gold with a bright welding point at its head. Upgrade: the same in violet.
// Finished pieces are kept as small pictures, so hundreds of bars cost one or two drawImage each.
const cache = new Map(), MAX = 900;
function piece(key, w, h, draw) {
  let q = cache.get(key); if (q) return q; if (cache.size > MAX) { let n = MAX / 3; for (const k of cache.keys()) { cache.delete(k); if (--n < 0) break; } }
  q = document.createElement('canvas'); q.width = Math.max(1, Math.ceil(w)); q.height = Math.max(1, Math.ceil(h)); draw(q.getContext('2d')); cache.set(key, q); return q;
}
const BAND = [['#d9fff0', '#5fe0b0', '#1f8f74'], ['#fff2c4', '#ffbf3d', '#b56a10'], ['#ffd3c4', '#ff5a3c', '#9c1c14']]; // sound, worn, critical: light edge, face, foot
export const bandOf = f => f > .6 ? 0 : f > .3 ? 1 : 2;
const poly = (c, p) => { c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); };
// outline of the bar inside w x h
const body = (v, w, h) => v ? [[0, 0], [w, 0], [w - h * .5, h], [0, h]] : [[h * .5, 0], [w, 0], [w - h * .5, h], [0, h]];
// frame with the empty bar
function frame(v, team, w, h, u, hot) {
  const m = Math.max(1, Math.round(1.1 * u)), cap = Math.round(h + 3 * u), H = h + m * 2;
  const q = piece(`f${v}${team}${w}|${h}|${u}|${hot}`, cap + w + m * 3, H + 1, c => {
    const X = cap + m, R = X + w + m * 1.5;
    poly(c, v ? [[X - m, 0], [R, 0], [R - m, h * .55 + m], [R - m * 2.5, H], [X - m, H]] : [[X - m, 0], [R, 0], [R - H * .5, H], [X - m, H]]); c.fillStyle = 'rgba(9,12,17,.86)'; c.fill();
    c.strokeStyle = hot ? 'rgba(255,255,255,.85)' : 'rgba(150,170,190,.34)'; c.lineWidth = Math.max(1, .8 * u); c.stroke();
    // emblem plate: whose it is
    poly(c, v ? [[cap, 0], [cap * .45, 0], [0, H * .62], [cap * .3, H * .5], [cap * .52, H], [cap, H]] : [[0, 0], [cap, 0], [cap, H], [cap * .5, H], [0, H * .55]]); c.fillStyle = '#080b10'; c.fill(); c.save(); c.clip();
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, team); g.addColorStop(1, team + '99'); c.fillStyle = g; c.fillRect(0, 0, cap, H); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(0, 0, cap, Math.max(1, .9 * u)); c.restore();
    c.strokeStyle = 'rgba(8,11,16,.9)'; c.lineWidth = Math.max(1, 1.3 * u); c.beginPath(); if (v) { c.moveTo(cap * .8, H * .22); c.lineTo(cap * .56, H * .5); c.lineTo(cap * .74, H * .82); } else { c.moveTo(cap * .22, H * .3); c.lineTo(cap * .52, H * .62); c.lineTo(cap * .82, H * .3); } c.stroke();
    c.translate(X, m); poly(c, body(v, w, h)); c.fillStyle = 'rgba(120,138,155,.2)'; c.fill();
  }); q.ox = cap + m; q.oy = m; return q;
}
function fill(v, b, w, h) {
  return piece(`p${v}${b}|${w}|${h}`, w + 1, h + 1, c => {
    const [hi, md, lo] = BAND[b] || ['#fffbe8', '#ffc26a', '#ff5a1e'], g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, hi); g.addColorStop(.28, md); g.addColorStop(.62, md); g.addColorStop(1, lo);
    c.fillStyle = g; poly(c, body(v, w, h)); c.fill();
  });
}
// part of the bar from share a to b, cut along its slant
function upTo(c, im, x, y, w, h, v, a, b) {
  if (b <= a) return; const s = h * .5, W = w - s, l = a * W, r = b * W; c.save(); c.beginPath(); c.moveTo(x + (a > 0 || !v ? l + s : 0), y); c.lineTo(x + r + s, y); c.lineTo(x + r, y + h); c.lineTo(x + l, y + h); c.closePath(); c.clip(); c.drawImage(im, x, y); c.restore();
}
// x, y: top left of the bar. Returns nothing; size of the whole thing see hullBox
export function hullBox(w, h, u) { const m = Math.max(1, Math.round(1.1 * u)), cap = Math.round(h + 3 * u); return {l: cap + m, t: m, w: cap + w + m * 3, h: h + m * 2}; }
export function hullBar(c, o) {
  const {x, y, w, h, v, team, f, lag, heat, u, hot, time} = o, fr = frame(v, team, w, h, u, hot); c.drawImage(fr, x - fr.ox, y - fr.oy);
  if (lag > f + .004) { c.globalAlpha = Math.max(.25, Math.min(1, heat)); upTo(c, fill(v, 9, w, h), x, y, w, h, v, f, Math.min(1, lag)); c.globalAlpha = 1; } // just lost: still glowing
  const b = bandOf(f), im = fill(v, b, w, h); if (b === 2) c.globalAlpha = .72 + .28 * Math.sin(time * 7); if (f > .995) c.drawImage(im, x, y); else if (f > 0) upTo(c, im, x, y, w, h, v, 0, Math.max(f, 1.5 / w)); c.globalAlpha = 1;
}
const TAPE = {build: ['#ffc93f', '#2a2110', '#fff3c8'], up: ['#c884ff', '#25143a', '#f3dcff'], make: ['#62d3ff', '#0f2a38', '#e2f8ff']};
// smooth bar with a welding point at its head. kind: build | up | make. slim: under a health bar, without text
export function workBar(c, o) {
  const {x, y, w, h, v, team, p, kind = 'build', u, time, text = '', slim = false, busy = true} = o, [A, B, C] = TAPE[kind], m = Math.max(1, Math.round((slim ? .7 : 1.2) * u));
  const bk = piece(`b${kind}${w}|${h}|${u}|${slim}${v}${slim ? '' : team}`, w + m * 2 + 1, h + m * 2 + 1, c => {
    const W = w + m * 2, H = h + m * 2, k = slim ? 0 : H * .32; poly(c, v ? [[0, 0], [W, 0], [W, H - k], [W - k, H], [k, H], [0, H - k]] : [[k, 0], [W, 0], [W, H - k], [W - k, H], [0, H], [0, k]]); c.fillStyle = 'rgba(9,12,17,.88)'; c.fill(); if (!slim) { c.strokeStyle = 'rgba(150,170,190,.3)'; c.lineWidth = Math.max(1, .8 * u); c.stroke(); }
    c.save(); c.beginPath(); c.rect(m, m, w, h); c.clip(); c.fillStyle = B; c.fillRect(m, m, w, h); c.restore();
    if (!slim) { const t = Math.max(2, 1.6 * u), L = h * .55; c.fillStyle = team; c.fillRect(0, 0, L, t); c.fillRect(0, 0, t, L); c.fillRect(W - L, H - t, L, t); c.fillRect(W - t, H - L, t, L); } // corner brackets in team colour
  }); c.drawImage(bk, x - m, y - m);
  const L = Math.round(w * Math.max(0, Math.min(1, p))); if (L > 0) {
    const im = piece(`t${kind}${w}|${h}`, w, h, c => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, C); g.addColorStop(.3, A); g.addColorStop(1, A + 'b0'); c.fillStyle = g; c.fillRect(0, 0, w, h); }); c.drawImage(im, 0, 0, L, h, x, y, L, h);
    if (p < .995 && busy) { const r = h * (slim ? 1.5 : 1.25), sp = piece(`s${kind}${Math.round(r)}`, r * 2, r * 2, c => { const g = c.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, '#fff'); g.addColorStop(.28, C); g.addColorStop(.5, A + '80'); g.addColorStop(1, A + '00'); c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2); }); c.globalAlpha = .7 + .3 * Math.sin(time * 31 + x); c.drawImage(sp, x + L - r, y + h / 2 - r); c.globalAlpha = 1; c.fillStyle = '#fff'; c.fillRect(x + L - Math.max(1, u), y - Math.round(u * .5), Math.max(1, Math.round(1.4 * u)), h + Math.round(u)); }
  }
  if (text) { c.font = `700 ${Math.round(h * .92 + 1.5 * u)}px Orbitron,system-ui,sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineWidth = 3 * u; c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,10,14,.9)'; c.strokeText(text, x + w / 2, y + h / 2 + .5 * u); c.fillStyle = '#fff'; c.fillText(text, x + w / 2, y + h / 2 + .5 * u); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; }
}
