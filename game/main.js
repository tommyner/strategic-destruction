// Lead-owned shell: tabs, shared renderer, sound. Each tab lives in its own module.
// A tab module default-exports async create(ctx) -> {frame(dt,t), resize(w,h), show?(), hide?(), api?}
// ctx = {renderer, panel, overlay, page, snd, THREE}. Set `export const kind = 'html'` in a tab that draws no 3D (it uses ctx.page).
import * as THREE from 'three';
import {Snd} from './fx.js';
import {gallery} from './gallery.js';

const TABS = [
  ['units', 'Units', async () => ({create: gallery((await import('./units_catalog.js')).CATALOG, {title: 'units'})})],
  ['structures', 'Buildings', async () => ({create: gallery((await import('./structures_catalog.js')).CATALOG, {title: 'buildings'})})],
  ['effects', 'Weapons', () => import('./effects_tab.js').then(m => ({create: m.default, kind: m.kind}))],
  ['maps', 'Maps', () => import('./maps_tab.js').then(m => ({create: m.default, kind: m.kind}))],
  ['economy', 'Tech and economy', () => import('./economy_tab.js').then(m => ({create: m.default, kind: m.kind}))],
  ['ui', 'Interface styles', () => import('./ui_tab.js').then(m => ({create: m.default, kind: m.kind}))],
  ['play', '‹ Back to menu', () => import('./play_tab.js').then(m => ({create: m.default, kind: m.kind}))]
];
{
const $ = id => document.getElementById(id);
$('tabs').innerHTML = TABS.filter(([id]) => id !== 'ui').map(([id, n]) => `<button class="tab${id === 'play' ? ' back' : ''}" data-t="${id}"><span>${n}</span></button>`).join('');
const view = $('view'), renderer = new THREE.WebGLRenderer({antialias: true});
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
view.appendChild(renderer.domElement);
const snd = new Snd(); addEventListener('pointerdown', () => snd.init());
const live = {}; let cur = null, curId = '';
async function open(id) {
  const def = TABS.find(t => t[0] === id) || TABS[0]; id = def[0];
  if (id === curId) return; curId = id;
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.t === id));
  if (cur) { cur.hide?.(); cur.el.forEach(e => e.hidden = true); }
  if (!live[id]) {
    const panel = document.createElement('div'), overlay = document.createElement('div'), page = document.createElement('div');
    overlay.className = 'ov'; page.className = 'page';
    $('panel').append(panel); $('overlays').append(overlay); $('pages').append(page);
    $('load').hidden = false; $('load').textContent = 'Loading…';
    try {
      const m = await def[2]();
      const t = await m.create({renderer, panel, overlay, page, snd, THREE});
      t.kind = m.kind || '3d'; t.el = [panel, overlay, page]; live[id] = t;
    } catch (e) { console.error(e); panel.innerHTML = '<h2>Could not load this tab</h2><p class="err"></p>'; panel.querySelector('.err').textContent = String(e); live[id] = {el: [panel, overlay, page], kind: 'html', frame() {}}; }
    $('load').hidden = true;
    if (curId !== id) { live[id].el.forEach(e => e.hidden = true); return; }
  }
  cur = live[id]; cur.el.forEach(e => e.hidden = false);
  document.body.dataset.kind = cur.kind; cur.show?.(); resize();
}
window.preview = {open: id => { location.hash = id; return open(id); }, tab: id => live[id]};
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => { location.hash = b.dataset.t; }));
addEventListener('hashchange', () => open(location.hash.slice(1)));
function resize() { const w = view.clientWidth || 1, h = view.clientHeight || 1; renderer.setSize(w, h); cur?.resize?.(w, h); }
new ResizeObserver(resize).observe(view);
function failBox(tab, e) {
  const d = document.createElement('div'); d.className = 'fail'; d.setAttribute('role', 'alertdialog');
  d.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:#0009';
  d.innerHTML = '<div style="max-width:420px;padding:20px;background:var(--pan);border:1px solid var(--line);border-radius:8px"><b>The picture has stopped</b><p style="margin:8px 0 14px;color:var(--dim)"></p><button class="act" data-k="go">Try to continue</button> <button class="act" data-k="out">Leave and reload</button></div>';
  d.querySelector('p').textContent = 'The same error came up 60 times in a row: ' + (e?.message || e);
  d.onclick = q => { const k = q.target.dataset?.k; if (k === 'go') { tab.fails = 0; tab.stopped = false; d.remove(); } else if (k === 'out') location.reload(); };
  document.body.append(d); d.querySelector('button').focus();
}
const clock = new THREE.Clock();
(function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  if (!cur || cur.kind === 'html' || cur.stopped) return;
  // a failed frame is skipped; only a long unbroken row of failures stops the tab, with a message and a way out
  try { cur.frame(dt, t); cur.fails = 0; } catch (e) {
    const n = cur.fails = (cur.fails || 0) + 1; if (n === 1 || n === 60) console.error('frame failed (' + n + ' in a row)', e);
    if (n >= 60) { cur.stopped = true; failBox(cur, e); }
  }
})();
open(location.hash.slice(1) || 'play');
}
