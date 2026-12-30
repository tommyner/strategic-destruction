// Shared parts of the "Maps and units" pages: look, filter chips, picture cards, the bar with previous / next, unit pictures.
import * as THREE from 'three';
import * as ECO from './economy.js';
import {setEconomy, getDef} from './play_data.js';
import {createPortraits} from './ui_portraits.js';
setEconomy(ECO);

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const CSS = `
.gk-top{position:sticky;top:0;z-index:2;background:#14161cf5;padding:0 0 10px;display:grid;gap:9px;box-shadow:0 10px 12px -8px #000}
.gk-top input{font:inherit;font-size:16px;color:var(--ink);background:#0b0d12;border:1px solid var(--line);border-radius:6px;padding:9px 12px;min-height:42px;width:100%}
.gk-chips{display:flex;flex-wrap:wrap;gap:6px}
.gk-chips button,.gk-seg button{font:600 14px/1.1 Saira,system-ui,sans-serif;color:var(--ink);background:#23262e;border:1px solid var(--line);border-radius:6px;padding:8px 11px;min-height:36px;cursor:pointer}
.gk-chips button i{font-style:normal;color:var(--dim);font-weight:500;margin-left:5px;font-size:12px}
.gk-chips button:hover,.gk-seg button:hover,.gk-card:hover{border-color:#a9b0bd}.gk-chips .on,.gk-seg .on{background:#e9cfa6!important;color:#14161c;border-color:#e9cfa6}.gk-chips .on i{color:#4a4335}
.gk-seg{display:flex;gap:0}.gk-seg button{border-radius:0;margin-left:-1px;flex:1}.gk-seg button:first-child{border-radius:6px 0 0 6px;margin:0}.gk-seg button:last-child{border-radius:0 6px 6px 0}
.gk-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:11px}
.gk-card{position:relative;display:flex;flex-direction:column;padding:0;overflow:hidden;font:600 14px/1.25 Saira,system-ui,sans-serif;color:var(--ink);text-align:left;background:#1d2027;border:2px solid #3b404b;border-radius:7px;cursor:pointer}
.gk-card .im{display:block;width:100%;aspect-ratio:4/2.6;background:#2b3039 center/cover;border-bottom:1px solid #0008}.gk-card span.t{padding:7px 9px 8px;min-height:50px;display:flex;align-items:center}
.gk-card em{position:absolute;right:6px;top:6px;font:700 12px/1 Saira,sans-serif;background:#0b0d12d9;color:#e8ebf0;border-radius:4px;padding:4px 6px}
.gk-card.on{border-color:var(--acc);background:#33363d;box-shadow:0 0 0 1px var(--acc)}
.gk-h{font:700 15px/1.2 Orbitron,system-ui,sans-serif;color:var(--acc);margin:18px 0 0;letter-spacing:.03em}.gk-none{color:var(--dim);margin:20px 2px;font-size:15px}
.gk-card:focus-visible,.gk-chips button:focus-visible,.gk-seg button:focus-visible,.gk-nav button:focus-visible,.gk-top input:focus-visible{outline:3px solid #fff;outline-offset:1px}
.gk-nav{position:absolute;left:14px;right:14px;top:14px;display:flex;gap:10px;align-items:stretch;justify-content:space-between;flex-wrap:wrap;pointer-events:none}.gk-nav>*{pointer-events:auto}
.gk-nav .now{display:flex;align-items:stretch;background:#14161ce6;border:1px solid var(--line);border-radius:8px;overflow:hidden}.gk-nav .now>button{font:700 22px/1 Saira,sans-serif;width:52px;color:var(--ink);background:#23262e;border:0;cursor:pointer}.gk-nav .now>button:hover{background:#3a3f4a}
.gk-nav .now div{padding:7px 18px;min-width:210px;text-align:center}.gk-nav .now b{display:block;font:700 18px/1.2 Orbitron,system-ui,sans-serif;color:var(--ink)}.gk-nav .now span{font-size:13px;color:var(--dim)}
.gk-nav .gk-seg{background:#14161ce6;border-radius:6px;align-self:flex-start}.gk-nav .gk-seg button{min-height:44px;padding:8px 16px;flex:auto;white-space:nowrap}
.gk-info{background:#14161cee;border:1px solid var(--line);border-top:4px solid var(--c,var(--acc));border-radius:8px;padding:13px 17px 15px;font-size:14px;color:#d5d9e0;box-shadow:0 8px 22px #0009}
.gk-info h3{margin:0;font:700 19px/1.2 Saira,system-ui,sans-serif;color:var(--ink)}.gk-info .f{font-weight:700;color:var(--c,var(--acc));font-size:13px}.gk-info p{margin:5px 0 9px;line-height:1.42}.gk-info :is(p,.good,.bad),.gk-card span.t,.wl span{text-wrap:pretty}
.gk-info .good,.gk-info .bad{display:flex;gap:8px;margin:3px 0;line-height:1.35}.gk-info .good b{color:#8fdc92}.gk-info .bad b{color:#ff9c8f}.gk-info .good b,.gk-info .bad b{flex:none;width:104px}
.gk-facts{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 0 10px}.gk-facts div{line-height:1.2}.gk-facts b{display:block;font-size:17px;color:var(--ink);font-variant-numeric:tabular-nums}.gk-facts span{font-size:12px;color:var(--dim)}
`;
export const chips = (list, on) => list.map(([k, n, c]) => `<button data-chip="${esc(k)}" class="${String(k) === String(on) ? 'on' : ''}" aria-pressed="${String(k) === String(on)}">${esc(n)}${c != null ? `<i>${c}</i>` : ''}</button>`).join('');
export const seg = (name, list, on) => `<div class="gk-seg" data-seg="${name}" role="group">${list.map(([k, n]) => `<button data-v="${k}" class="${k === on ? 'on' : ''}" aria-pressed="${k === on}">${esc(n)}</button>`).join('')}</div>`;
export const mark = (box, b) => { for (const x of box.querySelectorAll('button')) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); } };
export const nowBar = () => '<div class="now"><button data-step="-1" aria-label="Previous">‹</button><div><b></b><span></span></div><button data-step="1" aria-label="Next">›</button></div>';

// pictures of units and buildings, drawn once by the game's own picture maker
let shots = null;
export async function pictures(renderer) {
  if (shots) return shots; const [{ModelBank}, {CATALOG: U}, {CATALOG: S}] = await Promise.all([import('./play_models.js'), import('./units_catalog.js'), import('./structures_catalog.js')]);
  const bank = new ModelBank(new THREE.Scene(), [U, S], getDef, 8); return shots = createPortraits({renderer, bank, getDef});
}
// the moon of the main menu behind the models
export function moon(scene) {
  const c = document.createElement('canvas'), q = c.getContext('2d'); let t = null, S = [], w0 = 0, h0 = 0; scene.fog = new THREE.Fog(0x4a4a56, 45, 210); scene.background = new THREE.Color(0x0a0e1a);
  const pic = n => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = new URL('./ui/' + n, import.meta.url); });
  function size(w, h) { // drawn for the shape of the window, so the planets stay round
    w0 = w; h0 = h; const W = c.width = 1600, H = c.height = Math.max(200, Math.min(4000, Math.round(1600 * h / w))), y = H * .4, u = Math.min(W * .15, H * .19); q.fillStyle = '#0a0e1a'; q.fillRect(0, 0, W, H); const [s, e, n, j] = S; if (s) q.drawImage(s, 900, 0, 1600, 760, 0, 0, W, Math.max(y, W * .475) + 4);
    const g = q.createLinearGradient(0, y * .74, 0, y); g.addColorStop(0, '#4a4a5600'); g.addColorStop(1, '#4a4a56'); q.fillStyle = g; q.fillRect(0, y * .74, W, y * .26); q.fillStyle = '#4a4a56'; q.fillRect(0, y - 1, W, H);
    if (n) q.drawImage(n, W * .17, y * .5, u * .42, u * .42); if (j) q.drawImage(j, W * .34, y * .74, u * .22, u * .22); if (e) q.drawImage(e, W * .5 - u * .5, y * .36, u, u); t?.dispose(); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
  }
  Promise.all(['sky.jpg', 'earth.webp', 'neptune.webp', 'jupiter.webp'].map(pic)).then(l => { S = l; if (w0) size(w0, h0); }); return size;
}
