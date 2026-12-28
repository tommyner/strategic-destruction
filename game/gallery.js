// "Maps and units": units and buildings. Categories, picture cards, one or both factions in 3D, facts in plain words.
// Catalog entry: {id, cat, tier, label, a:{name, role, stats?, size?, build:()=>Group}, v:{...}}
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {P, G, toon, toonSoft, lathe} from './lib.js';
import {FACTION, DEFS} from './economy.js';
import {paint} from './play_paint.js';
import {infoOf, shortName} from './ui_info.js';
import {CSS, esc, chips, seg, mark, nowBar, pictures, moon} from './guide_kit.js';

export const SIDES = Object.fromEntries(['a', 'v'].map(k => [k, {name: FACTION[k].name, get col() { return paint.bright(k); }}]));
const num = n => n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(Math.round(n));
const time = s => s >= 90 ? Math.round(s / 60) + ' min' : Math.round(s) + ' s';
// what the groups are called for players, in the order in which they are needed
const GROUPS = [['commander', 'Commander'], ['builder', 'Builders'], ['robot', 'Robots'], ['vehicle', 'Tanks and vehicles'], ['artillery', 'Artillery'], ['aircraft', 'Planes'], ['gunship', 'Helicopters'], ['ship', 'Ships'], ['sub', 'Submarines'],
  ['metal', 'Metal'], ['energy', 'Energy'], ['store', 'Storage'], ['factory', 'Factories'], ['defence', 'Defences'], ['bigguns', 'Big guns and missiles'], ['sensor', 'Radar and sonar']];
const groupOf = it => { const d = DEFS[it.id]; if (!d) return 'defence'; if (d.group === 'eco') return /storage/.test(it.id) ? 'store' : d.income?.m || /extractor|metal/.test(it.id) ? 'metal' : 'energy'; if (d.group === 'defence') return /silo|anti_missile|artillery|howitzer|cannon$|apex_turret/.test(it.id) && !/turret$|depth/.test(it.id) || it.id === 'apex_turret' ? 'bigguns' : 'defence'; return d.group; };
const WHO = {}; for (const [k, d] of Object.entries(DEFS)) for (const p of d.produces || []) (WHO[p] ??= []).push(k);

export function gallery(catalog, {title = 'units'} = {}) {
  return async ctx => {
    const {renderer, panel, overlay} = ctx, seen = new Set(), all = catalog.filter(i => DEFS[i.id] && !seen.has(i.id) && seen.add(i.id)).map(i => ({...i, g: groupOf(i), tier: DEFS[i.id].tier || i.tier || 1})), groups = GROUPS.filter(([k]) => all.some(i => i.g === k)), tiers = [...new Set(all.map(i => i.tier))].sort();
    const st = {g: 'all', tier: 0, q: '', side: innerWidth < 1150 ? 'a' : 'both'}; let cur = null, list = [], pics = null;
    panel.innerHTML = `<style>${CSS}.gl-cards{position:absolute;left:14px;right:14px;bottom:14px;display:flex;gap:14px;justify-content:space-between;align-items:flex-end;pointer-events:none}.gl-cards .gk-info{pointer-events:auto;flex:0 1 430px}.gl-cards[data-n="1"]{justify-content:center}.gl-cards[data-n="1"] .gk-info{flex:0 1 640px}.gl-col{position:relative}.gl-pop{position:absolute;right:0;top:52px;width:300px;background:#14161cf7;border:1px solid var(--line);border-radius:8px;padding:12px 14px}.gl-r{display:flex;gap:10px}.gl-r>button{font:600 14px Saira,sans-serif;color:var(--ink);background:#14161ce6;border:1px solid var(--line);border-radius:6px;padding:0 16px;min-height:44px;cursor:pointer}</style>
      <div class="gk-top"><input type="search" placeholder="Search ${esc(title)}" aria-label="Search ${esc(title)}"><div class="gk-chips" data-k="g">${chips([['all', 'All', all.length], ...groups.map(([k, n]) => [k, n, all.filter(i => i.g === k).length])], 'all')}</div>${seg('tier', [[0, 'All'], ...tiers.map(t => [t, 'T' + t])], 0)}</div><div class="gl-list"></div>`;
    overlay.innerHTML = `<div class="gk-nav">${nowBar()}<div class="gl-r">${seg('side', [['a', SIDES.a.name], ['both', 'Both'], ['v', SIDES.v.name]], st.side)}<div class="gl-col"><button class="gl-c" aria-expanded="false" style="font:600 14px Saira,sans-serif;color:var(--ink);background:#14161ce6;border:1px solid var(--line);border-radius:6px;padding:0 16px;min-height:46px;cursor:pointer">Colours</button><div class="gl-pop" hidden data-paint></div></div></div></div><div class="gl-cards"></div>`;
    const box = panel.querySelector('.gl-list'), cards = overlay.querySelector('.gl-cards'), face = () => st.side === 'v' ? 'v' : 'a';

    // ---------- the list ----------
    const card = i => `<button class="gk-card${i === cur ? ' on' : ''}" data-id="${esc(i.id)}" aria-pressed="${i === cur}"><span class="im" data-pic="${esc(i.id)}"></span><span class="t">${esc(shortName(i.id, i.label))}</span><em>T${i.tier}</em></button>`;
    function draw() {
      const q = st.q; list = groups.filter(([k]) => q || st.g === 'all' || k === st.g).flatMap(([k]) => all.filter(i => i.g === k).sort((a, b) => a.tier - b.tier)).filter(i => (!st.tier || i.tier === st.tier) && (!q || [i.label, i.cat, i.a?.name, i.v?.name, i.a?.desc, i.v?.desc, i.a?.note, i.v?.note, GROUPS.find(g => g[0] === i.g)?.[1]].join(' ').toLowerCase().includes(q)));
      box.innerHTML = !list.length ? '<p class="gk-none">Nothing found. Try another word.</p>' : groups.filter(([k]) => list.some(i => i.g === k)).map(([k, n]) => (q || st.g === 'all' ? `<h3 class="gk-h">${esc(n)}</h3>` : '') + `<div class="gk-grid">${list.filter(i => i.g === k).map(card).join('')}</div>`).join('');
      for (const n of box.querySelectorAll('[data-pic]')) io.observe(n); bar();
    }
    const put = n => { const u = pics?.get(n.dataset.pic, face()); if (u) n.style.backgroundImage = `url(${u})`; };
    const io = new IntersectionObserver(es => { for (const e of es) { e.target.near = e.isIntersecting; if (e.isIntersecting) put(e.target); } }, {root: document.getElementById('panel'), rootMargin: '300px'}); // only what is close to the screen is drawn
    pictures(renderer).then(p => { pics = p; p.onReady((id, f, u) => { if (f === face()) for (const n of box.querySelectorAll(`[data-pic="${id}"]`)) n.style.backgroundImage = `url(${u})`; }); for (const n of box.querySelectorAll('[data-pic]')) if (n.near) put(n); });
    const bar = () => { const i = list.indexOf(cur); overlay.querySelector('.now b').textContent = cur ? shortName(cur.id, cur.label) : ''; overlay.querySelector('.now span').textContent = `${GROUPS.find(g => g[0] === cur?.g)?.[1] || ''} · tier ${cur?.tier}${i >= 0 ? ` · ${i + 1} of ${list.length}` : ''}`; };

    // ---------- the stage ----------
    const scene = new THREE.Scene(); const sky = moon(scene); scene.add(new THREE.HemisphereLight(0xffffff, 0x6d6c78, 1.3)); const d = new THREE.DirectionalLight(0xfff6e8, 2.5); d.position.set(-40, 80, 40); d.castShadow = true;
    d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, {left: -24, right: 24, top: 24, bottom: -24, near: 5, far: 220}); d.shadow.bias = -.0004; d.shadow.normalBias = .12; scene.add(d);
    P(scene, new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2), toonSoft(0x74767e), 0, 0, 0, 0, 0, 0, false).receiveShadow = true;
    { const m = toonSoft(0x676971), r = toonSoft(0x85878f); for (const [x, z, s] of [[-24, -14, 5], [21, -26, 8], [4, -34, 6], [-8, -52, 11], [36, -8, 4], [-38, -36, 9], [27, 10, 3], [-23, 9, 2.6], [0, 15, 2]]) { P(scene, new THREE.CircleGeometry(s * .86, 40).rotateX(-Math.PI / 2), m, x, .03, z, 0, 0, 0, false).receiveShadow = true; P(scene, lathe([[s * 1.12, 0], [s * 1.0, s * .07], [s * .9, s * .05], [s * .86, .02]], 40), r, x, .01, z, 0, 0, 0, false).receiveShadow = true; } }
    const stand = {}; for (const [k, x, c] of [['a', -8.5, 0x4f7fc4], ['v', 8.5, 0xc63c3c]]) { const g = stand[k] = G(); scene.add(g); P(g, lathe([[0, 0], [6.2, 0], [6.2, .35], [5.6, .6], [0, .6]], 48), toon(0x4e525b), x, 0); P(g, lathe([[6.25, .1], [6.25, .3], [6.0, .3], [6.0, .1]], 48), toon(c), x, 0); }
    const cam = new THREE.PerspectiveCamera(34, 1, .5, 900), ctl = new OrbitControls(cam, renderer.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = 1.5; ctl.minDistance = 8; ctl.maxDistance = 130; ctl.enablePan = false; let W = 1, H = 1;
    // the models always fit in the free space between the bar at the top and the cards at the bottom
    function frameUp(keep) {
      const both = st.side === 'both', x = both ? 0 : st.side === 'a' ? -8.5 : 8.5, free0 = 74, ch = cards.offsetHeight + 26, fh = Math.max(180, H - free0 - ch), t = Math.tan(cam.fov / 2 * Math.PI / 180); const wide = both ? 16.4 : 8, tall = 11.5, D = Math.max(wide / (t * W / H), tall / 2 / (t * fh / H), 14);
      cam.aspect = W / H; cam.setViewOffset(W, H, 0, (ch - free0) / 2, W, H); const dir = keep ? cam.position.clone().sub(ctl.target).normalize() : new THREE.Vector3(0, .1, 1).normalize(); ctl.target.set(x, 4.2, 0); cam.position.copy(ctl.target).addScaledVector(dir, D); cam.updateProjectionMatrix(); ctl.update();
    }
    const items = {}, built = new Map(); // the last few models stay ready
    function get(it, k) {
      const key = it.id + k; let h = built.get(key); if (h) { built.delete(key); built.set(key, h); return h; } let m; try { m = it[k]?.build?.(); } catch (e) { console.error(it.id, k, e); } if (!m) return null;
      h = G(); h.add(m); const b = new THREE.Box3().setFromObject(m), z = b.getSize(new THREE.Vector3()), s = it.sc ?? Math.min(1.6, 10.8 / Math.max(z.x, z.z, z.y * 1.05, .01)); h.scale.setScalar(s); h.position.set(k === 'a' ? -8.5 : 8.5, .6 - b.min.y * s + (it.lift ?? 0), 0); h.rotation.y = k === 'a' ? .5 : -.5; built.set(key, h); if (built.size > 16) built.delete(built.keys().next().value); return h;
    }
    function facts(it, k, one) {
      const I = infoOf(it.id, k), D = I?.d, s = it[k] || {}; if (!D) return ''; const by = (WHO[it.id] || []).filter(q => (DEFS[q].tier || 1) === Math.min(...WHO[it.id].map(w => DEFS[w].tier || 1))).map(q => `${DEFS[q].label.toLowerCase()}${/t\d$/i.test(DEFS[q].label) ? '' : ` (tier ${DEFS[q].tier || 1})`}`), rows = I.rows.filter(([n]) => !/^(Health|Sight|Speed)$/.test(n)).slice(0, one ? 5 : 3), low = it.tier === 1 || !!WHO[it.id] || D.commander;
      return `<div class="gk-info" style="--c:${SIDES[k].col}"><span class="f">${SIDES[k].name}</span><h3>${esc(s.name || it.label)}</h3><p>${esc(s.role || I.what)}</p><div class="gk-facts">${D.cost.m ? `<div><b>${num(D.cost.m)}</b><span>metal</span></div><div><b>${num(D.cost.e)}</b><span>energy</span></div>` : ''}<div><b>${num(D.hp)}</b><span>health</span></div>${D.speed ? `<div><b>${num(D.speed)}</b><span>speed</span></div>` : ''}${rows.map(([n, v]) => `<div><b>${esc(v)}</b><span>${esc(n.toLowerCase())}</span></div>`).join('')}</div>${I.good ? `<div class="good"><b>Good against</b>${esc(I.good)}</div>` : ''}${I.bad ? `<div class="bad"><b>Weak against</b>${esc(I.bad)}</div>` : ''}${by.length ? `<div class="good"><b style="color:var(--dim)">Made in</b>${esc([...new Set(by)].slice(0, 2).join(' or '))}</div>` : ''}</div>`;
    }
    function show() {
      const ks = st.side === 'both' ? ['a', 'v'] : [st.side]; for (const k of ['a', 'v']) { if (items[k]) scene.remove(items[k]); items[k] = null; stand[k].visible = ks.includes(k); if (ks.includes(k)) { items[k] = get(cur, k); if (items[k]) scene.add(items[k]); } }
      cards.dataset.n = ks.length; cards.innerHTML = ks.map(k => facts(cur, k, ks.length === 1)).join('');
    }
    function select(id, look) { const it = all.find(c => c.id === id) || list[0] || all[0]; if (!it) return; cur = it; show(); frameUp(true); bar(); for (const b of box.querySelectorAll('.gk-card')) { const on = b.dataset.id === it.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (on && look) b.scrollIntoView({block: 'nearest'}); } }
    const step = n => { if (!list.length) return; const i = list.indexOf(cur); select(list[(i < 0 ? 0 : i + n + list.length) % list.length].id, true); };
    const filter = () => { draw(); if (list.length && !list.includes(cur)) select(list[0].id); document.getElementById('panel').scrollTop = 0; };
    panel.querySelector('input').addEventListener('input', e => { st.q = e.target.value.trim().toLowerCase(); if (st.q && st.g !== 'all') { st.g = 'all'; const c = panel.querySelector('.gk-chips'); mark(c, c.querySelector('button')); } filter(); });
    panel.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.id) select(b.dataset.id); else if (b.dataset.chip) { st.g = b.dataset.chip; mark(b.parentNode, b); filter(); } else if (b.dataset.v !== undefined) { st.tier = +b.dataset.v; mark(b.parentNode, b); filter(); } });
    overlay.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.closest('.gl-pop')) return; if (b.dataset.step) step(+b.dataset.step); else if (b.dataset.v) { st.side = b.dataset.v; mark(b.parentNode, b); show(); frameUp(); for (const n of box.querySelectorAll('[data-pic]')) if (n.near) put(n); } else if (b.matches('.gl-c')) { const p = overlay.querySelector('.gl-pop'); p.hidden = !p.hidden; b.setAttribute('aria-expanded', !p.hidden); } });
    paint.picker(overlay.querySelector('[data-paint]'), ['a', 'v'].map(k => ({key: k, label: SIDES[k].name}))); paint.onChange(() => { cards.querySelectorAll('.gk-info').forEach((n, i) => n.style.setProperty('--c', SIDES[st.side === 'both' ? 'av'[i] : st.side].col)); });
    let shown = true; addEventListener('keydown', e => { const k = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (!shown || !k || e.target.matches?.('input,textarea,select')) return; step(k); e.preventDefault(); });
    new ResizeObserver(() => frameUp(true)).observe(cards);
    draw(); select(list[0]?.id); frameUp();
    return {
      api: {select, ids: () => all.map(c => c.id)}, show() { ctl.enabled = shown = true; }, hide() { ctl.enabled = shown = false; },
      resize(w, h) { W = w; H = h; sky(w, h); frameUp(true); },
      frame(dt, t) { pics?.tick(performance.now()); ctl.update(); ['a', 'v'].forEach((k, i) => { const h = items[k]; if (h) { h.rotation.y += dt * .3; h.children[0].userData.anim?.(t + i, .6); } }); renderer.render(scene, cam); }
    };
  };
}
