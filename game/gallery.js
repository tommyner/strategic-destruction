// Generic two-faction side-by-side viewer, driven by a catalog. Owned by the lead (do not edit in agents).
// Catalog entry: {id, cat, tier, label, a:{name, role, stats?:[armour,speed,range,agility] (0-5), size?, build:()=>Group}, v:{...}}
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {P, G, toon, toonSoft, lathe} from './lib.js';

export const SIDES = {
  a: {name: 'Aegis Union', col: '#4f7fc4', tag: 'Hold the line',
    plus: ['Thicker armour on every unit', 'Longer-range turrets and artillery', 'Strongest battleships and heavy bombers'],
    minus: ['Slower units, planes turn wider', 'Costs more metal'], style: 'Defend, build up, then push with heavy armour.'},
  v: {name: 'Vex Collective', col: '#c63c3c', tag: 'Strike first',
    plus: ['Faster, more agile units', 'Hover tanks cross water', 'Stealthier subs, cheaper to build'],
    minus: ['Lighter armour', 'Shorter weapon range, weaker defences'], style: 'Raid, flank, hit and run.'}
};
const STAT = ['Armour', 'Speed', 'Range', 'Agility'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

export function gallery(catalog, {sides = false, title = 'Unit type'} = {}) {
  return async ctx => {
    const {renderer, panel, overlay} = ctx;
    const cats = [...new Set(catalog.map(c => c.cat))];
    panel.innerHTML = `<h2>${esc(title)}</h2>` + cats.map(c => `<h3>${esc(c)}</h3><div class="cats">` +
      catalog.filter(i => i.cat === c).map(i => `<button class="cat" data-id="${esc(i.id)}">${esc(i.label)}${i.tier ? ` <small>T${i.tier}</small>` : ''}</button>`).join('') + '</div>').join('') +
      (sides ? '<h2>The two factions</h2>' + ['a', 'v'].map(k => { const s = SIDES[k]; return `<div class="side" style="--c:${s.col}"><b>${s.name}</b><i>${s.tag}</i><ul>${s.plus.map(x => `<li class="p">${x}</li>`).join('')}${s.minus.map(x => `<li class="m">${x}</li>`).join('')}</ul><small>${s.style}</small></div>`; }).join('') : '');
    overlay.innerHTML = '<div class="lab" data-s="a"></div><div class="lab" data-s="v"></div><div class="hint">Drag to turn · scroll to zoom</div>';
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9dcff); scene.fog = new THREE.Fog(0xa9dcff, 120, 400);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x667755, 1.25));
    const d = new THREE.DirectionalLight(0xfff4e0, 2.6); d.position.set(-40, 80, 40); d.castShadow = true;
    d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, {left: -40, right: 40, top: 40, bottom: -40, near: 5, far: 220}); d.shadow.bias = -.0004; d.shadow.normalBias = .3;
    scene.add(d);
    P(scene, new THREE.CircleGeometry(80, 48).rotateX(-Math.PI / 2), toonSoft(0x8fd36a), 0, 0, 0, 0, 0, 0, false).receiveShadow = true;
    for (const [x, c] of [[-8.5, 0x4f7fc4], [8.5, 0xc63c3c]]) {
      P(scene, lathe([[0, 0], [6.2, 0], [6.2, .35], [5.6, .6], [0, .6]], 40), toon(0xe9edf2), x, 0);
      P(scene, lathe([[6.25, .1], [6.25, .3], [6.0, .3], [6.0, .1]], 40), toon(c), x, 0);
    }
    const cam = new THREE.PerspectiveCamera(38, 1, .5, 900); cam.position.set(0, 11, 31);
    const ctl = new OrbitControls(cam, renderer.domElement); ctl.target.set(0, 3.6, 0); ctl.enableDamping = true; ctl.maxPolarAngle = 1.45; ctl.minDistance = 10; ctl.maxDistance = 120;
    let items = [], cur = null;
    function fit(model, x, it, side) {
      const h = G(); h.add(model); const box = new THREE.Box3().setFromObject(model), sz = box.getSize(new THREE.Vector3());
      const s = it.sc ?? Math.min(1.6, 10.5 / Math.max(sz.x, sz.z, sz.y * .85, .01));
      h.scale.setScalar(s); h.position.set(x, .6 - box.min.y * s + (it.lift ?? 0), 0); h.rotation.y = side === 'a' ? .5 : -.5; return h;
    }
    function select(id) {
      const it = catalog.find(c => c.id === id) || catalog[0]; if (!it || it === cur) return; cur = it;
      for (const h of items) scene.remove(h); items = [];
      for (const [k, x] of [['a', -8.5], ['v', 8.5]]) {
        let m; try { m = it[k]?.build?.(); } catch (e) { console.error(it.id, k, e); }
        if (m) { const h = fit(m, x, it, k); scene.add(h); items.push(h); }
        const s = it[k] || {}, el = overlay.querySelector(`[data-s=${k}]`);
        el.innerHTML = `<b style="color:${SIDES[k].col}">${SIDES[k].name}${it.tier ? ' · Tier ' + it.tier : ''}</b><strong>${esc(s.name || '—')}</strong><span>${esc(s.role || '')}</span>` +
          (s.size ? `<span class="sz">${esc(s.size)}</span>` : '') +
          (s.stats || []).map((v, j) => v ? `<div class="st"><em>${STAT[j]}</em><div class="bar"><i style="width:${v * 20}%;background:${SIDES[k].col}"></i></div></div>` : '').join('');
      }
      panel.querySelectorAll('.cat').forEach(b => b.classList.toggle('on', b.dataset.id === it.id));
    }
    panel.addEventListener('click', e => { const b = e.target.closest('.cat'); if (b) select(b.dataset.id); });
    select(catalog[0]?.id);
    return {
      api: {select, ids: () => catalog.map(c => c.id)},
      show() { ctl.enabled = true; }, hide() { ctl.enabled = false; },
      resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
      frame(dt, t) {
        ctl.update();
        items.forEach((h, i) => { h.rotation.y += dt * .35; h.children[0].userData.anim?.(t + i, .6); });
        renderer.render(scene, cam);
      }
    };
  };
}
