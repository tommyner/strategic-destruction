// Maps tab: browse all maps in 3D. Owned by the level agent. api.select(id)
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {MAPS, SIZES, buildMap, TEAM, maxTeams} from './maps.js';
import {CSS, chips, seg, mark, nowBar} from './guide_kit.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const METAL = {nodes: 'Metal deposits', scarce: 'Very little metal', rich: 'Much metal', everywhere: 'Metal everywhere'};

export default async function create(ctx) {
  const {renderer, panel, overlay, snd} = ctx;
  let curId = null; const kindOf = x => x.kind || (x.metal === 'everywhere' ? 'metal' : 'coast'), KINDS = [['all', 'All'], ['land', 'Land'], ['coast', 'Coast'], ['sea', 'Sea'], ['metal', 'Metal']], has = (x, k) => k === 'all' || (k === 'sea' && x.seaWar) || kindOf(x) === k, st = {k: 'all', q: ''}; let list = [...MAPS];
  panel.innerHTML = `<style>${CSS}.mc{grid-column:1/-1}.mc .im{aspect-ratio:3/1.25}.mc .t{display:block!important;padding:9px 12px 11px!important}.mc .t b{display:block;font-size:16px}.mc .t small{font-size:13px;font-weight:500;color:var(--dim)}
.mleg{position:absolute;left:14px;bottom:14px;max-width:min(560px,calc(100% - 28px))}.mleg .k{display:flex;flex-wrap:wrap;gap:5px 16px;font-size:13px;color:var(--dim)}.mleg .k span{display:flex;gap:7px;align-items:center}.mleg .sw{width:12px;height:12px;border-radius:50%;border:1px solid #000}
.mr{display:flex;gap:10px;flex-wrap:wrap}.mr>button{font:600 14px Saira,system-ui,sans-serif;color:var(--ink);background:#14161ce6;border:1px solid var(--line);border-radius:6px;padding:0 14px;min-height:46px;align-self:flex-start;cursor:pointer}.mr>button[aria-pressed=true]{background:#e9cfa6;color:#14161c}</style>
    <div class="gk-top"><input type="search" placeholder="Search maps" aria-label="Search maps"><div class="gk-chips">${chips(KINDS.map(([k, n]) => [k, n, MAPS.filter(x => has(x, k)).length]), 'all')}</div></div><div class="gk-grid ml-l"></div>`;
  overlay.innerHTML = `<div class="gk-nav">${nowBar()}<div class="mr">${seg('size', Object.entries(SIZES).map(([k, q]) => [k, q.label]), 'standard')}<button class="o-mk" aria-pressed="true">Markers</button><button class="o-wx" aria-pressed="true">Weather</button></div></div><div class="gk-info mleg"></div>`;
  const pics = new URL('./ui/maps/', import.meta.url).href, listEl = panel.querySelector('.ml-l');
  function drawList() {
    list = MAPS.filter(x => (st.q || has(x, st.k)) && (!st.q || [x.name, x.biome, x.blurb].join(' ').toLowerCase().includes(st.q)));
    listEl.innerHTML = list.length ? list.map(x => `<button class="gk-card mc${x.id === curId ? ' on' : ''}" data-id="${esc(x.id)}" aria-pressed="${x.id === curId}"><span class="im" style="background-image:url(${pics + esc(x.id)}.jpg)"></span><span class="t"><b>${esc(x.name)}</b><small>${esc(x.biome)} · ${esc(METAL[x.metal] || x.metal)}</small></span></button>`).join('') : '<p class="gk-none">No map found.</p>';
  }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, 1, 12000);
  const ctl = new OrbitControls(cam, renderer.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = 1.42; ctl.screenSpacePanning = false;
  let map = null, opts = {markers: true, weather: true, size: 'standard'};
  const leg = overlay.querySelector('.mleg');
  function select(id, look) {
    const m = MAPS.find(x => x.id === id) || MAPS[0]; if (!m) return; curId = m.id;
    if (map) { map.dispose(); map = null; }
    const t0 = performance.now();
    map = buildMap(m.id, {...opts, snd});
    const ms = Math.round(performance.now() - t0);
    scene.add(map.group); map.apply(scene);
    const S = map.size; ctl.target.set(0, 0, 0); cam.position.set(-S * .2, S * .74, S * .78); ctl.minDistance = 30; ctl.maxDistance = S * 1.15; cam.far = S * 8; cam.updateProjectionMatrix(); ctl.update();
    for (const b of listEl.querySelectorAll('.gk-card')) { const on = b.dataset.id === m.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (on && look) b.scrollIntoView({block: 'nearest'}); }
    const at = list.findIndex(x => x.id === m.id); overlay.querySelector('.now b').textContent = m.name; overlay.querySelector('.now span').textContent = `${m.biome}${at >= 0 ? ` · ${at + 1} of ${list.length}` : ''}`;
    const sw = c => `<i class="sw" style="background:${c}"></i>`, much = (v, a, b, c) => v < .75 ? a : v > 1.15 ? c : b;
    leg.innerHTML = `<h3>${esc(m.name)}</h3><p>${esc(m.blurb)}</p><div class="gk-facts"><div><b>${maxTeams(m.id, opts.size)}</b><span>players at most</span></div><div><b>${m.metal === 'everywhere' ? 'Everywhere' : map.nodes.length}</b><span>${m.metal === 'everywhere' ? 'metal' : 'metal deposits'}</span></div>${map.vents.length ? `<div><b>${map.vents.length}</b><span>steam vents</span></div>` : ''}<div><b>${m.sizes[opts.size]} m</b><span>wide</span></div><div><b>${much(m.energy.solar, 'Weak', 'Normal', 'Strong')}</b><span>sun</span></div><div><b>${much(m.energy.wind, 'Weak', 'Normal', 'Strong')}</b><span>wind</span></div></div>
<div class="k"><span>${sw('#7fe6ff')}Metal</span><span>${sw('#ff8a3a')}Steam vent</span><span>${map.starts.slice(0, 4).map((_, i) => sw(TEAM[i])).join('')}Start places</span></div>`;
    return {id: m.id, ms, nodes: map.nodes.length, vents: map.vents.length, veg: map.vegCount};
  }
  panel.querySelector('input').addEventListener('input', e => { st.q = e.target.value.trim().toLowerCase(); if (st.q && st.k !== 'all') { st.k = 'all'; const c = panel.querySelector('.gk-chips'); mark(c, c.querySelector('button')); } drawList(); });
  panel.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.id) select(b.dataset.id); else if (b.dataset.chip) { st.k = b.dataset.chip; mark(b.parentNode, b); drawList(); document.getElementById('panel').scrollTop = 0; } });
  const step = n => { if (list.length) select(list[(Math.max(0, list.findIndex(x => x.id === curId)) + n + list.length) % list.length].id, true); };
  overlay.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.step) step(+b.dataset.step); else if (b.dataset.v) { opts.size = b.dataset.v; mark(b.parentNode, b); select(curId); } else { const k = b.matches('.o-mk') ? 'markers' : 'weather'; opts[k] = !opts[k]; b.setAttribute('aria-pressed', opts[k]); select(curId); } });
  drawList();
  select(MAPS[0].id);
  return {
    api: {select, ids: () => MAPS.map(m => m.id), current: () => map, camera: () => cam, controls: () => ctl,
      view(x, y, z, tx = 0, tz = 0) { ctl.target.set(tx, map ? map.height(tx, tz) : 0, tz); cam.position.set(x, y, z); ctl.update(); }},
    show() { ctl.enabled = true; }, hide() { ctl.enabled = false; },
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
    frame(dt, t) { ctl.update(); map?.update(dt, t, ctl.target); renderer.render(scene, cam); }
  };
}
