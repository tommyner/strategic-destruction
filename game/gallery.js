// Generic two-faction side-by-side viewer, driven by a catalog.
// Catalog entry: {id, cat, tier, label, a:{name, role, stats?:[armour,speed,range,agility] (0-5), size?, build:()=>Group}, v:{...}}
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {P, G, toon, toonSoft, lathe} from './lib.js';
import {FACTION, stat} from './economy.js';
import {paint} from './play_paint.js';

const side = (k, tag) => ({name: FACTION[k].name, get col() { return paint.bright(k); }, tag, summary: FACTION[k].summary, perks: FACTION[k].perks || []});
export const SIDES = {a: side('a', 'Hold your ground'), v: side('v', 'Stay on the move')};
const STAT = ['Armour', 'Speed', 'Range', 'Agility'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = n => n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(Math.round(n));
const CSS = `<style>
.gl-bar{position:sticky;top:0;z-index:2;background:#1c1410;padding:8px 0 6px;display:grid;gap:6px}
.gl-bar input{font:inherit;color:var(--ink);background:#1f150f;border:1px solid var(--line);border-radius:6px;padding:8px 10px;min-height:38px;width:100%}
.gl-row{display:flex;gap:6px}.gl-row .cat{flex:1;text-align:center;padding:6px 4px;min-height:34px}
.cat[hidden],.gl-sec[hidden]{display:none}.gl-none{color:var(--dim);margin:14px 2px}
.gl-paint{margin:6px 0 2px}.gl-paint summary{cursor:pointer;color:var(--dim);padding:6px 2px}
.gl-bar input:focus-visible{outline:2px solid #ffd9a8}
</style>`;
// catalog order inside a category: by tier, then as listed
function sorted(catalog) { const order = [...new Set(catalog.map(c => c.cat))]; return order.map(c => [c, catalog.filter(i => i.cat === c).map((i, k) => [i, k]).sort((a, b) => (a[0].tier || 0) - (b[0].tier || 0) || a[1] - b[1]).map(q => q[0])]); }
function facts(id, k) { let d; try { d = stat(id, k); } catch (e) { return ''; } if (!d?.cost) return ''; return `<span class="sz">${num(d.cost.m)} metal · ${num(d.cost.e)} energy · ${num(d.hp)} hp</span>`; }

export function gallery(catalog, {sides = false, title = 'Unit type'} = {}) {
  return async ctx => {
    const {renderer, panel, overlay} = ctx, secs = sorted(catalog), flat = secs.flatMap(q => q[1]), tiers = [...new Set(catalog.map(c => c.tier).filter(Boolean))].sort();
    panel.innerHTML = CSS + `<div class="gl-bar"><input type="search" placeholder="Search ${esc(title.toLowerCase())}" aria-label="Search ${esc(title.toLowerCase())}"><div class="gl-row">${['All', ...tiers].map(t => `<button class="cat${t === 'All' ? ' on' : ''}" data-tier="${t === 'All' ? 0 : t}">${t === 'All' ? 'All' : 'T' + t}</button>`).join('')}</div></div><details class="gl-paint"><summary>Faction colours</summary><div data-paint></div></details>` +
      secs.map(([c, l]) => `<div class="gl-sec"><h3>${esc(c)}</h3><div class="cats">` + l.map(i => `<button class="cat" data-id="${esc(i.id)}" data-tr="${i.tier || 0}">${esc(i.label)}${i.tier ? ` <small>T${i.tier}</small>` : ''}</button>`).join('') + '</div></div>').join('') + '<p class="gl-none" hidden>Nothing matches.</p>' +
      (sides ? '<h2>The two factions</h2>' + ['a', 'v'].map(k => { const s = SIDES[k]; return `<div class="side" style="--c:${s.col}"><b>${s.name}</b><i>${s.tag}</i><ul>${s.perks.map(p => `<li class="p">${esc(p.name + ': ' + p.text)}</li>`).join('')}</ul><small>${esc(s.summary)}</small></div>`; }).join('') : '');
    overlay.innerHTML = '<div class="lab" data-s="a"></div><div class="lab" data-s="v"></div><div class="hint">Drag to turn · scroll to zoom · arrow keys for the next one</div>';
    const scene = new THREE.Scene(); { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const q = c.getContext('2d'), g = q.createLinearGradient(0, 0, 0, 256); for (const [k, h] of [[0, '#1d2338'], [.07, '#4a3148'], [.13, '#a04e36'], [.18, '#ee9a52'], [.24, '#8f5535'], [1, '#6b442c']]) g.addColorStop(k, h); q.fillStyle = g; q.fillRect(0, 0, 4, 256); scene.background = new THREE.CanvasTexture(c); scene.background.colorSpace = THREE.SRGBColorSpace; } scene.fog = new THREE.Fog(0x8f5535, 40, 190); // dusk over the wasteland, as in the main menu
    scene.add(new THREE.HemisphereLight(0xffffff, 0x7a6250, 1.25)); // same light as in a match
    const d = new THREE.DirectionalLight(0xfff4e0, 2.4); d.position.set(-40, 80, 40); d.castShadow = true;
    d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, {left: -24, right: 24, top: 24, bottom: -24, near: 5, far: 220}); d.shadow.bias = -.0004; d.shadow.normalBias = .12;
    scene.add(d);
    P(scene, new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2), toonSoft(0x86604a), 0, 0, 0, 0, 0, 0, false).receiveShadow = true;
    for (const [x, c] of [[-8.5, 0x4f7fc4], [8.5, 0xc63c3c]]) {
      P(scene, lathe([[0, 0], [6.2, 0], [6.2, .35], [5.6, .6], [0, .6]], 40), toon(0x6a625c), x, 0);
      P(scene, lathe([[6.25, .1], [6.25, .3], [6.0, .3], [6.0, .1]], 40), toon(c), x, 0);
    }
    const cam = new THREE.PerspectiveCamera(38, 1, .5, 900); cam.position.set(0, 11, 31);
    const ctl = new OrbitControls(cam, renderer.domElement); ctl.target.set(0, 3.6, 0); ctl.enableDamping = true; ctl.maxPolarAngle = 1.45; ctl.minDistance = 10; ctl.maxDistance = 120;
    let items = [], cur = null, tier = 0; const built = new Map(); // the last few models stay ready
    function fit(model, x, it, side) {
      const h = G(); h.add(model); const box = new THREE.Box3().setFromObject(model), sz = box.getSize(new THREE.Vector3());
      const s = it.sc ?? Math.min(1.6, 10.5 / Math.max(sz.x, sz.z, sz.y * .85, .01));
      h.scale.setScalar(s); h.position.set(x, .6 - box.min.y * s + (it.lift ?? 0), 0); h.rotation.y = side === 'a' ? .5 : -.5; return h;
    }
    function get(it, k, x) {
      const key = it.id + k; let h = built.get(key); if (h) { built.delete(key); built.set(key, h); return h; }
      let m; try { m = it[k]?.build?.(); } catch (e) { console.error(it.id, k, e); } if (!m) return null;
      h = fit(m, x, it, k); built.set(key, h); if (built.size > 16) built.delete(built.keys().next().value); return h;
    }
    function select(id) {
      const it = catalog.find(c => c.id === id) || flat[0]; if (!it || it === cur) return; cur = it;
      for (const h of items) scene.remove(h); items = [];
      for (const [k, x] of [['a', -8.5], ['v', 8.5]]) {
        const h = get(it, k, x); if (h) { scene.add(h); items.push(h); }
        const s = it[k] || {}, el = overlay.querySelector(`[data-s=${k}]`);
        el.innerHTML = `<b style="color:${SIDES[k].col}">${SIDES[k].name}${it.tier ? ' · Tier ' + it.tier : ''}</b><strong>${esc(s.name || '—')}</strong><span>${esc(s.role || '')}</span>` +
          (/ hp$/.test(s.size || '') ? '' : facts(it.id, k)) + (s.size ? `<span class="sz">${esc(s.size)}</span>` : '') +
          (s.stats || []).map((v, j) => v ? `<div class="st"><em>${STAT[j]}</em><div class="bar"><i style="width:${v * 20}%;background:${SIDES[k].col}"></i></div></div>` : '').join('');
      }
      panel.querySelectorAll('.cat[data-id]').forEach(b => { const on = b.dataset.id === it.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    }
    const box = panel.querySelector('input');
    function filter() {
      const q = box.value.trim().toLowerCase(); let n = 0;
      panel.querySelectorAll('.cat[data-id]').forEach(b => { const it = catalog.find(c => c.id === b.dataset.id); b.hidden = !!(tier && +b.dataset.tr !== tier) || !!(q && ![it.label, it.cat, it.a?.name, it.v?.name].join(' ').toLowerCase().includes(q)); if (!b.hidden) n++; });
      panel.querySelectorAll('.gl-sec').forEach(s => { s.hidden = !s.querySelector('.cat:not([hidden])'); }); panel.querySelector('.gl-none').hidden = n > 0;
    }
    box.addEventListener('input', filter);
    panel.addEventListener('click', e => { const b = e.target.closest('.cat'); if (!b) return; if (b.dataset.id) select(b.dataset.id); else { tier = +b.dataset.tier; panel.querySelectorAll('[data-tier]').forEach(q => q.classList.toggle('on', q === b)); filter(); } });
    paint.picker(panel.querySelector('[data-paint]'), ['a', 'v'].map(k => ({key: k, label: SIDES[k].name})));
    paint.onChange(() => { for (const k of ['a', 'v']) { const el = overlay.querySelector(`[data-s=${k}]`), c = SIDES[k].col; const b = el.querySelector('b'); if (b) b.style.color = c; for (const i of el.querySelectorAll('.bar i')) i.style.background = c; } panel.querySelectorAll('.side').forEach((e, i) => e.style.setProperty('--c', SIDES['av'[i]].col)); });
    let shown = true;
    addEventListener('keydown', e => {
      const k = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (!shown || !k || e.target.matches?.('input,textarea,select')) return;
      const l = [...panel.querySelectorAll('.cat[data-id]:not([hidden])')]; if (!l.length) return; const i = l.findIndex(b => b.dataset.id === cur?.id), b = l[(i + k + l.length) % l.length]; select(b.dataset.id); b.scrollIntoView({block: 'nearest'}); e.preventDefault();
    });
    select(flat[0]?.id);
    return {
      api: {select, ids: () => catalog.map(c => c.id)},
      show() { ctl.enabled = shown = true; }, hide() { ctl.enabled = shown = false; },
      resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
      frame(dt, t) {
        ctl.update();
        items.forEach((h, i) => { h.rotation.y += dt * .35; h.children[0].userData.anim?.(t + i, .6); });
        renderer.render(scene, cam);
      }
    };
  };
}
