// Maps tab: browse all maps in 3D. Owned by the level agent. api.select(id)
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {MAPS, SIZES, buildMap, TEAM} from './maps.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const METAL = {nodes: 'Metal nodes', scarce: 'Very few nodes', rich: 'Rich: many nodes', everywhere: 'Metal everywhere'};

export default async function create(ctx) {
  const {renderer, panel, overlay, snd} = ctx;
  panel.innerHTML = `<h2>Maps (${MAPS.length})</h2><style>
.mp{display:block;width:100%;font:inherit;color:var(--ink);text-align:left;background:#0f151c;border:1px solid var(--line);border-radius:6px;padding:8px 10px;margin-bottom:6px;cursor:pointer}
.mp:hover{border-color:#4a6580}.mp.on{border-color:var(--acc);background:#2a2614}.mp:focus-visible{outline:2px solid #5fb0ff}
.mp b{display:block;font-size:14px}.mp .m{display:flex;flex-wrap:wrap;gap:4px 8px;font-size:11px;color:var(--acc);margin:2px 0}.mp .m i{font-style:normal;color:#9fb3c6}
.mp p{margin:3px 0 0;font-size:12px;color:var(--dim);line-height:1.35}
.mopt{display:flex;gap:14px;margin:0 2px 10px;color:var(--dim);font-size:13px}.mopt label{display:flex;gap:6px;align-items:center}
.mleg{position:absolute;left:14px;top:12px;background:#0c1117d9;border:1px solid var(--line);border-radius:8px;padding:10px 12px;font-size:12px;color:#c9d6e2;max-width:min(320px,60%)}
.mleg strong{display:block;font-size:16px;color:var(--ink)}.mleg .sub{color:var(--dim);margin:2px 0 6px}
.mleg ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:3px}.mleg li{display:flex;gap:8px;align-items:center}
.mleg .sw{width:14px;height:14px;border-radius:50%;flex:none;border:2px solid #14161b}
.mleg .st{display:block;color:var(--dim);margin-top:6px}
</style><div class="mopt"><label><input type="checkbox" class="o-mk" checked> Markers</label><label><input type="checkbox" class="o-wx" checked> Weather</label><label>Size <select class="o-sz">${Object.entries(SIZES).map(([k, q]) => `<option value="${k}">${q.label}</option>`).join('')}</select></label></div>` +
    MAPS.map(m => `<button class="mp" data-id="${esc(m.id)}"><b>${esc(m.name)}</b><span class="m"><span>${esc(m.biome)}</span><i>${m.players} players</i><i>${esc(METAL[m.metal] || m.metal)}</i><i>${m.sizes.standard}–${m.sizes.huge} m</i></span><p>${esc(m.blurb)}</p></button>`).join('');
  overlay.innerHTML = '<div class="mleg"></div>';
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, 1, 12000);
  const ctl = new OrbitControls(cam, renderer.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = 1.42; ctl.screenSpacePanning = false;
  let map = null, curId = null, opts = {markers: true, weather: true, size: 'standard'};
  const leg = overlay.querySelector('.mleg');
  function select(id) {
    const m = MAPS.find(x => x.id === id) || MAPS[0]; if (!m) return; curId = m.id;
    if (map) { map.dispose(); map = null; }
    const t0 = performance.now();
    map = buildMap(m.id, {...opts, snd});
    const ms = Math.round(performance.now() - t0);
    scene.add(map.group); map.apply(scene);
    const S = map.size; ctl.target.set(0, 0, 0); cam.position.set(-S * .36, S * .62, S * .72); ctl.minDistance = 30; ctl.maxDistance = S * 1.15; cam.far = S * 8; cam.updateProjectionMatrix(); ctl.update();
    panel.querySelectorAll('.mp').forEach(b => b.classList.toggle('on', b.dataset.id === m.id));
    panel.querySelector(`.mp[data-id="${m.id}"]`)?.scrollIntoView({block: 'nearest'});
    const sw = c => `<span class="sw" style="background:${c}"></span>`;
    leg.innerHTML = `<strong>${esc(m.name)}</strong><div class="sub">${esc(m.biome)} · ${m.players} players · ${esc(m.water)} · ${esc(m.weather)}</div>
<ul><li>${sw(m.metal === 'everywhere' ? '#ffd24a' : '#7fe6ff')}${m.metal === 'everywhere' ? 'The whole ground is metal: extractors work anywhere' : 'Metal node · ' + map.nodes.length}</li>
<li>${sw('#ff8a3a')}Geothermal vent · ${map.vents.length}</li>
<li>${map.starts.map((_, i) => sw(TEAM[i])).join('')}Start positions</li></ul>
<span class="st">Wind ${Math.round(map.wind.strength * 100)}% · solar ×${m.energy.solar} · wind ×${m.energy.wind} · tidal ×${m.energy.tidal}${m.gravity !== 1 ? ' · gravity ×' + m.gravity : ''} · built in ${ms} ms<br>Drag turns, right-drag pans, scroll zooms</span>`;
    return {id: m.id, ms, nodes: map.nodes.length, vents: map.vents.length, veg: map.vegCount};
  }
  panel.addEventListener('click', e => { const b = e.target.closest('.mp'); if (b) select(b.dataset.id); });
  panel.querySelector('.o-mk').addEventListener('change', e => { opts.markers = e.target.checked; select(curId); });
  panel.querySelector('.o-wx').addEventListener('change', e => { opts.weather = e.target.checked; select(curId); });
  panel.querySelector('.o-sz').addEventListener('change', e => { opts.size = e.target.value; select(curId); });
  select(MAPS[0].id);
  return {
    api: {select, ids: () => MAPS.map(m => m.id), current: () => map, camera: () => cam, controls: () => ctl,
      view(x, y, z, tx = 0, tz = 0) { ctl.target.set(tx, map ? map.height(tx, tz) : 0, tz); cam.position.set(x, y, z); ctl.update(); }},
    show() { ctl.enabled = true; }, hide() { ctl.enabled = false; },
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
    frame(dt, t) { ctl.update(); map?.update(dt, t, ctl.target); renderer.render(scene, cam); }
  };
}
