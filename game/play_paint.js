// Team colours: the chosen paint of every side, its shades, the shader that applies it, the colour picker and the saved choice.
// Models are baked once. Their faction paint is white in the material and gets its colour from a small shared table (one row per
// team), so changing a colour is a single uniform write: no new models, no extra memory, no extra draw calls.
import * as THREE from 'three';

export const PRESETS = [['Blue', '#4f7fc4'], ['Sky', '#45b8f5'], ['Teal', '#0fa88a'], ['Green', '#458c12'], ['Lime', '#7ed62e'], ['Yellow', '#ffd500'],
  ['Orange', '#ee7a12'], ['Red', '#c63c3c'], ['Pink', '#ee6fb8'], ['Violet', '#7d45c8'], ['White', '#eef1f5'], ['Charcoal', '#3c424c']];
export const DEFAULTS = {a: '#4f7fc4', v: '#c63c3c'};
const NAMES = {a: 'Argan', v: 'Cavex', x: 'the opponent'};
// which paints of the models follow the choice, and which shade of it they are
const SHADES = ['main', 'mid', 'deep', 'dusk', 'dusk2'];
const ROLE = new Map([[0x4f7fc4, 'main'], [0x3f6aa8, 'mid'], [0x3b629d, 'deep'], [0x35496b, 'dusk'], [0x34435a, 'dusk'], [0x3c4a60, 'dusk'], [0x2a3546, 'dusk'], [0x465670, 'dusk2']].map(q => [q[0], [q[1], 'a']])
  .concat([[0xc63c3c, 'main'], [0xa53030, 'mid'], [0x9e2c30, 'deep'], [0x8f2c32, 'deep']].map(q => [q[0], [q[1], 'v']])));
export const paintRole = c => ROLE.get(c);

// ---------- colour maths (OKLCH: equal steps look equal) ----------
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function toLch(hex) {
  const n = parseInt(hex.slice(1), 16), r = lin((n >> 16) / 255), g = lin((n >> 8 & 255) / 255), b = lin((n & 255) / 255);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
}
function rgbOf([L, C, h]) {
  const A = C * Math.cos(h), B = C * Math.sin(h), l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
}
// lowers the chroma until the screen can show the colour
export function toHex([L, C, h]) {
  let c; for (let i = 0; i < 24; i++) { c = rgbOf([L, C, h]); if (c.every(v => v > -.0005 && v < 1.0005)) break; C *= .93; }
  return '#' + c.map(v => Math.round(clamp(gam(clamp(v, 0, 1)), 0, 1) * 255).toString(16).padStart(2, '0')).join('');
}
export function distance(p, q) { const a = toLch(p), b = toLch(q); return Math.hypot(a[0] - b[0], a[1] * Math.cos(a[2]) - b[1] * Math.cos(b[2]), a[1] * Math.sin(a[2]) - b[1] * Math.sin(b[2])); }
// the paint as it is put on a model: never so dark that tracks and shadows vanish in it, never so bright that light trim and highlights do
export function fitPaint(hex) { const [L, C, h] = toLch(hex), l = clamp(L, .42, C > .06 ? .85 : .81); return l === L ? hex.toLowerCase() : toHex([l, C, h]); }
export function shadesOf(hex) {
  const main = fitPaint(hex), [L, C, h] = toLch(main), dn = L < .47 ? -1 : 1; // on a dark paint the second shade is lighter
  return {main, mid: toHex([L - .065 * dn, C, h]), deep: toHex([L - (L > .7 ? .14 : .105) * dn, C * .95, h]), dusk: toHex([clamp(L * .3 + .235, .36, .47), Math.min(C * .55, .075), h]), dusk2: toHex([clamp(L * .3 + .28, .4, .52), Math.min(C * .5, .065), h]),
    accent: toHex([clamp(L, .44, .575), C, h]), bright: toHex([clamp(L + .1, .72, .88), C, h])};
}
const NEAR = .125; // below this two paints are hard to tell apart in a fight
// the paint for the second side: the wish itself, or the closest change of it that can be told apart from the first
export function apart(first, wish) {
  const a = fitPaint(first), w = fitPaint(wish); if (distance(a, w) >= NEAR) return w; const [L, C, h] = toLch(w), l = [];
  if (C > .05) for (const d of [-55, 55, -80, 80, 120, 180]) l.push([L, Math.max(C, .12), h + d * Math.PI / 180]);
  l.push([L > .6 ? L - .26 : L + .26, C, h]); for (const q of l) { const c = fitPaint(toHex(q)); if (distance(a, c) >= NEAR + .03) return c; } return a === DEFAULTS.v ? DEFAULTS.a : DEFAULTS.v;
}

// ---------- shader ----------
const TEAMS = 12, ROWS = TEAMS + 2, FAC = {a: TEAMS, v: TEAMS + 1}; // rows 0-11: teams of the running match, the last two: the two factions (tabs, portraits, single meshes)
const table = Object.fromEntries(SHADES.map(s => [s, {value: Array.from({length: ROWS}, () => new THREE.Color())}]));
export const PACK = 8; // instanced meshes carry their team in the red channel of the instance colour: red + 8 × row
export const rowOf = (t, f) => t >= 0 && t < TEAMS ? t : FAC[f] ?? FAC.a;
// called from onBeforeCompile in lib.js; m.paintRow is a uniform of this material alone
export function paintShader(s, m) {
  s.uniforms.uPaint = table[m.userData.paint[0]]; s.uniforms.uPaintRow = m.paintRow;
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uPaint[${ROWS}]; uniform float uPaintRow; varying vec3 vPaint;`).replace('#include <color_vertex>', `#include <color_vertex>
{ float pr = uPaintRow;
#ifdef USE_INSTANCING_COLOR
  pr = floor(instanceColor.r / ${PACK}.); vColor.r = instanceColor.r - pr * ${PACK}.;
#endif
  vPaint = uPaint[int(pr + .5)]; }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPaint;').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vPaint;');
}
export function initPaint(m, role) { m.userData.paint = role; m.paintRow = {value: FAC[role[1]]}; m.color.set(0xffffff); }

// ---------- state ----------
const HEX = /^#[0-9a-f]{6}$/i, picks = {a: null, v: null, x: null}; // null = default. x: the opponent when both sides play the same faction
let teams = [], fixed = null, you = 'a', rows = [], fns = new Set(), saveT = 0;  // fixed: a network match, where the lobby has given every team its colour
try { const o = JSON.parse(localStorage.getItem('sh-paint') || '{}'); for (const k in picks) if (HEX.test(o?.[k])) picks[k] = o[k].toLowerCase(); } catch (e) { /* no storage */ }
const pickOf = k => picks[k] || DEFAULTS[k] || pickOf(you), keyOf = i => i > 0 && teams.slice(0, i).includes(teams[i]) ? 'x' : teams[i];
function apply() {
  const foe = you === 'a' ? 'v' : 'a', own = fitPaint(fixed ? fixed.own : pickOf(you)), R = []; R[FAC[you]] = own; R[FAC[foe]] = apart(own, pickOf(foe));
  for (let i = 0; i < TEAMS; i++) { if (fixed?.list[i]) { R[i] = fitPaint(fixed.list[i]); continue; } const k = teams[i] ? keyOf(i) : null; R[i] = !k ? R[TEAMS + (i & 1)] : k === 'x' ? apart(R[FAC[teams[i]]], pickOf('x')) : R[FAC[k]]; }
  rows = R.map(shadesOf); for (const s of SHADES) rows.forEach((q, i) => table[s].value[i].set(q[s]));
}
const row = t => rows[typeof t === 'number' ? (t >= 0 && t < TEAMS ? t : FAC.a) : FAC[t] ?? FAC.a];
function changed(quiet) { apply(); if (quiet) return; for (const f of [...fns]) try { f(); } catch (e) { console.error('paint listener', e); } }
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem('sh-paint', JSON.stringify(picks)); } catch (e) { /* no storage */ } }, 150); }
export const paint = {
  color: t => row(t).main, accent: t => row(t).accent, bright: t => row(t).bright, css: t => ({...row(t)}),
  // ring of a selected unit: green, or white when the team itself is green
  select: t => { const [, C, h] = toLch(row(t).main), d = Math.abs(h * 180 / Math.PI - 142); return C > .08 && d < 32 ? '#ffffff' : '#7dff8a'; },
  picked: k => pickOf(k),
  // key: 'a' | 'v' | 'x', hex or null for the default
  set(k, hex, quiet) { if (!(k in picks) || hex && !HEX.test(hex)) return; picks[k] = hex ? hex.toLowerCase() : null; save(); changed(quiet); },
  // factions of the match by team number and the side of the player, whose own colour is never shifted
  // colours: one hex per team (network match), with the colour of the player's own team, instead of the choices of this player
  match(list, own = list[0], colours = null, ownHex = null) { teams = [...list]; fixed = colours && {list: colours, own: ownHex || colours[0]}; you = own; changed(); },
  you(f) { if (f === you && !fixed || !FAC[f]) return; fixed = null; you = f; changed(); },
  onChange(fn) { fns.add(fn); return () => fns.delete(fn); },
  shifted: k => { const f = k === 'x' ? 1 : k; return (k !== you) && row(f).main !== fitPaint(pickOf(k)); },
  picker
};
apply();

// ---------- picker ----------
const CSS = `.pnt{display:grid;gap:8px;margin:8px 0;text-align:left;font-size:13px}.pnt fieldset{border:0;margin:0;padding:0;min-width:0}
.pnt legend{display:flex;gap:8px;align-items:center;width:100%;padding:0;margin:0 0 5px;color:#c9d6e2}.pnt legend i{flex:none;width:13px;height:13px;border-radius:3px;box-shadow:0 0 0 1px #0008,0 0 0 2px #fff3}.pnt legend b{color:#e2eaf2}.pnt legend span{color:#9fb0c0}
.pnt .sw{display:flex;flex-wrap:wrap;gap:5px}.pnt .sw button,.pnt .sw input{flex:none;width:28px;height:28px;padding:0;margin:0;border:0;border-radius:5px;cursor:pointer;box-shadow:inset 0 0 0 1px #fff4}
.pnt .sw button[aria-checked=true],.pnt .sw label.on{outline:2px solid #fff;outline-offset:2px}.pnt .sw button:focus-visible,.pnt .sw label:focus-within{outline:3px solid #ffcf5a;outline-offset:2px}
.pnt .sw label{position:relative;display:grid;place-items:center;min-width:52px;height:28px;padding:0 9px;border-radius:5px;font-size:12px;color:#e2eaf2;background:#17212c;box-shadow:inset 0 0 0 1px #3a4d61;cursor:pointer}.pnt .sw label input{position:absolute;inset:0;width:100%;height:100%;opacity:0}
.pnt .sw button.rs{width:auto;padding:0 9px;font:inherit;font-size:12px;color:#c9d6e2;background:none}.pnt p{margin:5px 0 0;font-size:12px;color:#ffcf5a}.pnt p:empty{display:none}`;
// list: [{key: 'a' | 'v' | 'x', label}]. Returns a function that removes it
function picker(el, list) {
  if (!document.getElementById('pnt-css')) { const s = document.createElement('style'); s.id = 'pnt-css'; s.textContent = CSS; document.head.appendChild(s); }
  const box = document.createElement('div'); box.className = 'pnt';
  box.innerHTML = list.map(q => `<fieldset data-key="${q.key}"><legend><i></i><b>${q.label}</b><span></span></legend><div class="sw" role="radiogroup" aria-label="Colour of ${q.label}">${PRESETS.map(([n, c]) => `<button type="button" role="radio" data-c="${c}" title="${n}" aria-label="${n}" style="background:${c}"></button>`).join('')}<label title="Any colour">Custom<input type="color" aria-label="Custom colour of ${q.label}"></label><button type="button" class="rs" data-reset>Default</button></div><p role="status"></p></fieldset>`).join('');
  const sync = () => {
    if (box.isConnected) box.dataset.on = 1; else if (box.dataset.on) return off(); // the page around it was drawn again
    for (const f of box.children) {
      const k = f.dataset.key, c = pickOf(k), p = PRESETS.find(q => q[1] === c), T = k === 'x' ? 1 : k, sh = paint.shifted(k); f.querySelector('legend i').style.background = row(T).main; f.querySelector('legend span').textContent = p ? p[0] : 'Custom';
      for (const b of f.querySelectorAll('[data-c]')) { b.setAttribute('aria-checked', b.dataset.c === c); b.tabIndex = b.dataset.c === c || !p && b.dataset.c === PRESETS[0][1] ? 0 : -1; }
      f.querySelector('label').classList.toggle('on', !p); f.querySelector('input').value = c; f.querySelector('[data-reset]').hidden = !picks[k];
      f.querySelector('p').textContent = sh ? `Too close to ${k === 'x' ? 'your own colour' : NAMES[you]}: shown in a shifted colour so both sides stay easy to tell apart.` : '';
    }
  };
  const off = paint.onChange(sync), key = e => e.target.closest('fieldset').dataset.key;
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); paint.set(key(e), b.dataset.c === DEFAULTS[key(e)] ? null : b.dataset.c || null); });
  box.addEventListener('keydown', e => { const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (e.key !== 'Escape') e.stopPropagation(); if (!d || !e.target.dataset.c) return; const l = [...e.target.parentNode.querySelectorAll('[data-c]')], n = l[(l.indexOf(e.target) + d + l.length) % l.length]; e.preventDefault(); n.click(); n.focus(); });
  let t = 0; box.addEventListener('input', e => { if (e.target.type !== 'color') return; e.stopPropagation(); const k = key(e), v = e.target.value; clearTimeout(t); t = setTimeout(() => paint.set(k, v), 40); });
  el.replaceChildren(box); sync(); return off;
}
