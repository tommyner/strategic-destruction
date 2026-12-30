// Playtest tab: setup screen -> a full skirmish vs the AI (or AI vs AI with autoplay).
// Modules: play_sim (rules), play_ai, play_input, play_render, play_models, play_world, play_data. Other agents' modules
// (economy.js, maps.js, hud.js, fx.js, catalogs) are loaded dynamically, with small fallbacks if one is missing.
import {satText} from './play_orbit.js';
import {aboard, DECK} from './play_land.js';
import {ORDERS, GLOBAL} from './keys.js';
import {icons, ICON_LABEL} from './ui_glyphs.js';
import {createGameAudio} from './snd_game.js';
import * as THREE from 'three';
import {Sim, STEP, UNIT_CAP} from './play_sim.js';
import {AI, DIFFICULTY} from './play_ai.js';
import {Input} from './play_input.js';
import {View} from './play_render.js';
import {ModelBank} from './play_models.js';
import {menu} from './play_menu.js';
import {lobby} from './play_lobby.js';
import {netMatch} from './play_netmatch.js';
import {matchSim, matchAIs, resumeSim} from './play_net.js';
import {describe} from './play_netsave.js';
import {startPlaces, maxTeams} from './map_starts.js';
import {colourOf} from './play_lobby.js';
import {paint, PRESETS, distance as paintGap} from './play_paint.js';
import {freeze, thaw, squeeze, unsqueeze, store} from './play_save.js';
import {Field} from './play_path.js';
import {gameVersion} from './play_lobby.js';
import {loadWorld, FALLBACK_MAPS} from './play_world.js';
import {GRID, isPlant, solarOutput, getDef, getPerk, factionInfo, setEconomy, clearDefCache, ecoReady} from './play_data.js';

const tryImport = async p => { try { return await import(p); } catch (e) { console.warn('playtest: could not load', p, e); return null; } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const FACTIONS = {a: {name: 'Argan', get col() { return paint.color('a'); }, tag: 'Hold your ground'}, v: {name: 'Cavex', get col() { return paint.color('v'); }, tag: 'Stay on the move'}};
const keyLine = l => l.map(k => `${ORDERS[k][1]} ${ORDERS[k][0].toLowerCase()}`).join(' · ');
// graphics levels: name, render scale, effect density. The map scales its own shadows and plants (maps.js QUALITY)
const GFX = {low: ['Low', .7, .4], medium: ['Medium', 1, .55], high: ['High', 1, .7]};
const CAPS = [100, 150, 200, 300, 500, 750, 1000, 1500, 2000]; // unit limits on offer; UNIT_CAP is the usual one
const MODES = {commander: 'Commander kill — lose your commander, lose the game', annihilation: 'Last base standing — destroy everything'};

const CSS = `
body.play-full #panel{display:none}body.play-full #view,body.play-full #overlays,body.play-full #pages,body.play-full #load{left:0!important}
.pl-root{position:absolute;inset:0;pointer-events:none!important;font:14px/1.4 Saira,"Segoe UI",system-ui,sans-serif;color:#e2eaf2}
.pl-root canvas.pl-ov{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.pl-hud{position:absolute;inset:0;pointer-events:none}
.pl-setup{position:absolute;inset:0;pointer-events:auto}.pl-wait .pl-setup{z-index:60}.pl-wait>:not(.pl-setup):not(canvas){visibility:hidden!important}
.pl-card{width:min(980px,100%);background:#101820ee;border:1px solid #2a3a4b;border-radius:12px;padding:22px 24px;box-shadow:0 20px 60px #0008}
.pl-card h2{margin:0 0 4px;font-size:22px}.pl-card>p{margin:0 0 16px;color:#8ea0b2}
.pl-card h3{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8ea0b2;margin:0 0 8px}
.pl-btn:focus-visible{outline:2px solid #5fb0ff}
.pl-modal{position:absolute;inset:0;display:grid;grid-template-rows:minmax(0,1fr);place-items:center;background:#000a;pointer-events:auto;z-index:20}
.pl-modal .pl-card{border-style:solid;border-width:40px 36px;border-radius:0;border-image:url(${new URL('./ui/panel.webp', import.meta.url).href}) 62 fill;background:none;box-shadow:none;padding:0;color:#ffeedd;width:min(460px,92%);text-align:center;max-height:calc(100% - 16px);overflow:auto}
.pl-foot{padding:6px 0 0}.pl-modal h2{color:#ffb066;letter-spacing:.05em}.pl-modal select,.pl-modal fieldset{border-color:#8a6a52!important;color:#ffeedd!important}.pl-modal select{background:#2a1c15!important}.pl-modal input{accent-color:#ff9a4a}
.pl-btn{font:800 15px/1.1 Orbitron,system-ui,sans-serif;letter-spacing:.03em;color:#ffeedd;text-shadow:0 1px 2px #000;background:none;border-style:solid;border-color:transparent;border-width:16px 24px;border-image:url(${new URL('./ui/chip.webp', import.meta.url).href}) 20 26 fill;padding:0;cursor:pointer;margin:4px;height:48px;min-width:130px}
.pl-btn:hover{filter:brightness(1.3)}.pl-btn.pri{border-image-source:url(${new URL('./ui/chipon.webp', import.meta.url).href});color:#ffb066;min-width:220px}
.pl-stats{display:grid;grid-template-columns:auto 1fr 1fr;gap:4px 14px;text-align:left;margin:12px 0;font-size:13px}
/* top right: one slim bar (pause, speed, clock, units, idle builders), and under it the next step of the guide */
.pl-bar{display:flex;align-items:center;height:30px;background:var(--pb);border:1px solid var(--pl);border-radius:min(var(--pr),8px);color:var(--pi);font-size:12.5px;pointer-events:auto;white-space:nowrap}.pl-bar>*+*{border-left:1px solid color-mix(in srgb,var(--pi) 14%,transparent)}
.pl-tag{padding:0 11px;line-height:28px;font-variant-numeric:tabular-nums}.pl-tag i{font-style:normal;opacity:.35;margin:0 7px}.pl-tag span{opacity:.85}
.pl-side{position:absolute;right:10px;top:84px;display:flex;flex-direction:column;gap:6px;align-items:flex-end;z-index:7;pointer-events:none;max-width:340px}.pl-side[hidden]{display:none}

.pl-sandbar{display:grid;gap:5px;padding:7px 9px;width:250px;box-sizing:border-box;background:var(--pb);border:1px solid #3f9a68;border-radius:min(var(--pr),10px);color:var(--pi);font-size:12px;pointer-events:auto}.pl-sandbar[hidden]{display:none}
.pl-sandbar{grid-template-columns:auto 1fr;align-items:center}.pl-sandbar b{grid-column:1/-1;color:#7df0ae;letter-spacing:.08em;font-size:12px}.pl-sandbar i{display:flex;gap:4px;font-style:normal}.pl-sandbar i:last-child{grid-column:1/-1}
.pl-sandbar button{flex:1;font:inherit;font-weight:600;min-height:30px;padding:2px 6px;color:inherit;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:6px;cursor:pointer;white-space:nowrap}.pl-sandbar button:hover{background:rgba(255,255,255,.18)}.pl-sandbar button[aria-pressed=true]{background:#2f8a5a;color:#fff}
.pl-root{--pb:#0c1117dd;--pl:#2a3a4b;--pi:#c9d6e2;--pa:#ffcf5a;--pt:#14181d;--pr:6px}
.pl-root[data-hud=classic]{--pb:linear-gradient(#3d454f,#262c33);--pl:#0a0c0f;--pi:#dbe3ea;--pa:#ffc24a;--pr:2px}
.pl-root[data-hud=modern]{--pb:rgba(18,24,32,.72);--pl:rgba(255,255,255,.16);--pi:#f3f6f9;--pa:#f3f6f9;--pr:17px}
.pl-speed{position:relative;display:flex;height:28px}.pl-speed button{height:28px;min-width:32px;display:grid;place-items:center;font:600 12px/1 inherit;font-family:inherit;color:inherit;background:none;border:0;padding:0 7px;margin:0;cursor:pointer;font-variant-numeric:tabular-nums;border-radius:4px}.pl-speed button[data-p]{font-size:12px}.pl-speed button[data-cur]{padding:0 9px}
.pl-speed button:hover{background:color-mix(in srgb,var(--pi) 16%,transparent);opacity:1}.pl-speed button:focus-visible{outline:2px solid #5fb0ff;outline-offset:-2px}.pl-speed div{position:absolute;right:0;top:28px;display:none;padding:3px;background:var(--pb);border:1px solid var(--pl);border-radius:min(var(--pr),8px);z-index:3;box-shadow:0 6px 18px #0008}
.pl-speed:is(:hover,:focus-within,.open) div{display:flex}.pl-speed div button[aria-pressed=true]{background:var(--pa);color:var(--pt)}
.pl-idle{font:inherit;color:inherit;background:none;border:0;height:28px;padding:0 9px;cursor:pointer;display:flex;align-items:center;gap:5px}.pl-idle[hidden]{display:none}.pl-idle:hover{background:color-mix(in srgb,var(--pi) 16%,transparent)}.pl-idle svg{width:13px;height:13px;color:#ffcf5a}
.pl-card h2{font-family:Orbitron,system-ui,sans-serif}.pl-hint kbd{font:600 12px Saira,monospace;background:color-mix(in srgb,var(--pi) 18%,transparent);border-radius:3px;padding:0 5px;margin:0 1px}
.pl-hint{display:flex;align-items:center;gap:8px;max-width:330px;padding:4px 4px 4px 11px;font-size:12.5px;line-height:1.3;color:var(--pi);background:var(--pb);border:1px solid var(--pl);border-radius:min(var(--pr),8px);opacity:.96;pointer-events:auto;transition:opacity .2s}.pl-hint[hidden]{display:none}.pl-hint:hover{opacity:1}.pl-hint small{font-size:12px;opacity:.85;font-variant-numeric:tabular-nums;white-space:nowrap}.pl-hint button{font:14px/1 system-ui;width:24px;height:24px;color:inherit;opacity:.85;background:none;border:0;border-radius:4px;cursor:pointer;flex:none}.pl-hint button:hover{opacity:1;background:color-mix(in srgb,var(--pi) 18%,transparent)}
@media(max-width:900px){.pl-hint{display:none}}
.pl-tip{position:absolute;left:50%;top:74px;transform:translateX(-50%);background:#0c1117dd;border:1px solid #ffcf5a;border-radius:6px;padding:6px 14px;font-size:13px;z-index:7;pointer-events:none;white-space:nowrap}
.pl-fb{position:absolute;inset:0;pointer-events:none}.pl-fb>*{pointer-events:auto;position:absolute;background:#0c1117dd;border:1px solid #2a3a4b;border-radius:6px;padding:6px 8px;font-size:12px}
.pl-fb .res{top:6px;left:6px}.pl-fb .sel{bottom:6px;left:6px;max-width:300px}.pl-fb .bld{bottom:6px;left:320px;right:200px;display:flex;flex-wrap:wrap;gap:4px}
.pl-fb .bld button,.pl-fb .ord button{font:inherit;font-size:11px;color:#e2eaf2;background:#17212c;border:1px solid #2a3a4b;border-radius:4px;padding:4px 6px;cursor:pointer}
.pl-fb .ord{top:6px;right:6px;display:flex;gap:4px}.pl-fb .mm{bottom:6px;right:6px;width:180px;height:180px;padding:0}.pl-fb .mm canvas{width:100%;height:100%}
.pl-fb .feed{top:40px;left:6px;background:none;border:0}
`;

// minimal DOM HUD used only if hud.js fails to load
function fallbackHUD(root) {
  const el = document.createElement('div'); el.className = 'pl-fb'; root.appendChild(el);
  el.innerHTML = '<div class="res"></div><div class="feed"></div><div class="sel"></div><div class="bld"></div><div class="ord"></div><div class="mm"><canvas width="180" height="180"></canvas></div>';
  const $ = s => el.querySelector(s), cv = $('canvas'), cx = cv.getContext('2d'); let draw = null, mmFn = null, pickB = null, pickO = null;
  const raf = setInterval(() => { if (draw) { cx.setTransform(1, 0, 0, 1, 0, 0); draw(cx, 180, 180, performance.now() / 1000); } }, 80);
  cv.onpointerdown = e => { const r = cv.getBoundingClientRect(); mmFn?.((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  $('.bld').onclick = e => { const b = e.target.closest('button'); if (b) pickB?.(b.dataset.id, null, {remove: false, shift: e.shiftKey}); };
  $('.bld').oncontextmenu = e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); pickB?.(b.dataset.id, null, {remove: true}); } };
  $('.ord').onclick = e => { const b = e.target.closest('button'); if (b) pickO?.(b.dataset.id); };
  return {el, setResources(r) { $('.res').textContent = `Metal ${Math.round(r.m)}/${Math.round(r.mMax)} (+${r.mIn.toFixed(1)} −${r.mOut.toFixed(1)})   Energy ${Math.round(r.e)}/${Math.round(r.eMax)} (+${r.eIn.toFixed(0)} −${r.eOut.toFixed(0)})`; },
    setSelection(l) { $('.sel').textContent = l.length ? l.length === 1 ? `${l[0].label} ${Math.round(l[0].hp)}/${Math.round(l[0].maxHp)} ${l[0].info || ''}` : `${l.length} selected` : 'Nothing selected'; },
    setBuildMenu(items, onPick) { pickB = onPick; $('.bld').innerHTML = items.map(i => `<button data-id="${esc(i.id)}" ${i.locked ? 'disabled' : ''}>${esc(i.label)}${i.queued ? ' ×' + i.queued : ''}</button>`).join(''); },
    setOrders(b, onPick) { pickO = onPick; $('.ord').innerHTML = b.map(o => `<button data-id="${o.id}">${esc(o.label)}</button>`).join(''); },
    setMinimap(fn) { draw = fn; }, onMinimap(fn) { mmFn = fn; }, setTime() {},
    message(t) { const d = document.createElement('div'); d.textContent = t; $('.feed').prepend(d); setTimeout(() => d.remove(), 6000); },
    destroy() { clearInterval(raf); el.remove(); }};
}

export default async function create(ctx) {
  const {renderer, panel, overlay, snd, demo} = ctx; // demo: the match on the page "Interface styles" (ui_tab.js): keeps no settings and no saves
  if (!document.getElementById('pl-css')) { const st = document.createElement('style'); st.id = 'pl-css'; st.textContent = CSS; document.head.appendChild(st); }
  const [eco, maps, hudM, fxM, uc, sc] = await Promise.all(['./economy.js', './maps.js', './hud.js', './fx.js', './units_catalog.js', './structures_catalog.js'].map(tryImport));
  setEconomy(eco); clearDefCache();
  const MAPLIST = maps?.MAPS?.length ? [...maps.MAPS] : FALLBACK_MAPS; // the plain built-in maps are only there in case the real ones do not load
  const STYLES = hudM?.STYLES?.length ? hudM.STYLES : [{id: 'basic', name: 'Basic', blurb: 'Fallback HUD'}];
  const MAPSIZES = maps?.SIZES || {standard: {label: 'Standard'}}, MAPKINDS = {all: 'All', land: 'Land', coast: 'Coast', sea: 'Islands and sea', metal: 'All metal'};
  const mapSide = (x, s) => x?.sizes?.[s] ?? x?.size, METALS = {nodes: 'deposits', rich: 'many deposits', scarce: 'very few deposits', everywhere: 'metal everywhere'};
  const cfg = {faction: 'a', map: MAPLIST[0]?.id, mapSize: 'standard', hud: STYLES[0].id, difficulty: 'normal', mode: 'commander', autoplay: false, reveal: false, friendlyFire: true, unitCap: UNIT_CAP, gfx: 'high'};
  // the last settings come back on the next visit (only values that still exist)
  try {
    const o = JSON.parse(localStorage.getItem('sh-setup') || '{}'), ok = {faction: v => !!FACTIONS[v], map: v => MAPLIST.some(m => m.id === v), mapSize: v => Object.hasOwn(MAPSIZES, v), hud: v => STYLES.some(s => s.id === v), difficulty: v => Object.hasOwn(DIFFICULTY, v), mode: v => Object.hasOwn(MODES, v), unitCap: v => CAPS.includes(v), gfx: v => Object.hasOwn(GFX, v), autoplay: v => typeof v === 'boolean', reveal: v => typeof v === 'boolean', friendlyFire: v => typeof v === 'boolean', vol: v => !!v && Object.values(v).every(x => x >= 0 && x <= 1)};
    for (const k in ok) if (o && o[k] !== undefined && ok[k](o[k])) cfg[k] = o[k];
  } catch (e) { /* no storage */ }
  // the computers of a single player match: f faction, d difficulty, s side (1 = with the player), c colour (number in PRESETS, or null: any free one)
  const other = f => f === 'a' ? 'v' : 'a', cleanFoes = l => (Array.isArray(l) ? l : []).filter(q => q && FACTIONS[q.f] && Object.hasOwn(DIFFICULTY, q.d)).slice(0, 8).map(q => ({f: q.f, d: q.d, s: Math.min(9, Math.max(1, q.s | 0)), c: Number.isInteger(q.c) ? q.c % PRESETS.length : null}));
  let sizeWish = cfg.mapSize;
  function foesFit() { // at least one enemy, and a map size with room for everybody
    let l = cleanFoes(cfg.foes); if (!l.some(q => q.s !== 1)) { if (l.length) l[l.length - 1].s = 2; else l = [{f: other(cfg.faction), d: cfg.difficulty, s: 2, c: null}]; }
    if (sizeWish && maxTeams(cfg.map, sizeWish) > l.length) cfg.mapSize = sizeWish; // back to the size the player chose
    if (maxTeams(cfg.map, cfg.mapSize) < l.length + 1) { const k = Object.keys(MAPSIZES).find(k => maxTeams(cfg.map, k) > l.length); if (k) cfg.mapSize = k; else { cfg.mapSize = Object.keys(MAPSIZES).pop(); l = l.slice(0, Math.max(1, maxTeams(cfg.map, cfg.mapSize) - 1)); if (!l.some(q => q.s !== 1)) l[l.length - 1].s = 2; } }
    cfg.foes = l; cfg.difficulty = l.find(q => q.s !== 1).d;
  }
  const foeColours = () => { const own = paint.picked(cfg.faction), used = [own], far = h => Math.min(...used.map(u => paintGap(u, h))), out = cfg.foes.map(q => q.c === null ? null : PRESETS[q.c][1]); for (const h of out) if (h) used.push(h); const first = cfg.foes.findIndex((q, i) => q.s !== 1 && !out[i]); if (first >= 0) { const h = paint.picked(other(cfg.faction)); if (far(h) > .1) { out[first] = h; used.push(h); } } return [own, ...out.map(h => { if (!h) { h = PRESETS.map(q => q[1]).sort((a, b) => far(b) - far(a))[0]; used.push(h); } return h; })]; };
  cfg.foes = cleanFoes((() => { try { return JSON.parse(localStorage.getItem('sh-setup') || '{}').foes; } catch { return null; } })()); foesFit();
  const vols = {...cfg.vol}; // sound sliders, kept on this device
  let mine = null; // the player's own choices while a Quick 1v1 runs with fixed ones: these are saved and come back after it
  const saveCfg = () => { if (!demo) try { localStorage.setItem('sh-setup', JSON.stringify({...cfg, ...mine})); } catch (e) { /* no storage */ } };

  panel.innerHTML = `<h2>Playtest</h2><p style="color:#8ea0b2;margin:0 2px 10px">A small skirmish against the AI to try the economy, building and combat rules.</p>
    <h3>Camera</h3><ul style="margin:0 0 8px;padding-left:18px;font-size:13px">
    <li>Move the view: press the mouse wheel and drag, push the pointer against the edge of the screen, or W A S D and the arrow keys</li><li>Turn the wheel: zoom · Q / E: rotate · Alt + wheel button and drag: tilt and turn</li><li>Minimap: click to jump, right-click to send units, attack or set a factory's waypoint (Shift adds points) · ${GLOBAL.home[1]}: find commander</li></ul>
    <h3>Units</h3><ul style="margin:0 0 8px;padding-left:18px;font-size:13px">
    <li>Click, drag a box, Shift adds, double-click selects that type</li><li>Ctrl+1–9 sets a group, 1–9 recalls (twice to jump)</li>
    <li>${ORDERS.form[1]}: formation of the selected units (line, column, wedge, box), kept by the group. Right-drag sets width and facing</li>
    <li>F2: next factory, F3: next builder (Shift: back). Changing the selection never stops anyone's work</li><li>Right-click: move / attack / assist / repair / reclaim (Shift queues)</li><li>${ORDERS.ground[1]} then click: fire at that place until Stop. Right-drag draws a line of fire. Alt+click attacks anything, your own things too</li><li>${keyLine(['attack', 'stop', 'patrol', 'guard', 'reclaim', 'move', 'upgrade'])}</li><li>${ORDERS.patrol[1]} then click: patrol between here and there. Every further click adds a point; right-click or Enter ends it. Pull a point to move it, drag to draw a way. Also on the minimap. Quicker: hold Ctrl and right-click, once for each point</li><li>Patrol works on a factory too: every armed unit it builds goes on that patrol</li><li>${ORDERS.assist[1]} assist: builders follow another builder, factory or site and join its work</li><li>${ORDERS.power[1]} switches power plants, extractors, metal makers, sensors, jammers and shields off and on</li></ul>
    <h3>Building</h3><ul style="margin:0 0 8px;padding-left:18px;font-size:13px">
    <li>Select a builder, pick from the build menu, left-click to place (Shift for more, R rotates)</li>
    <li>Factory selected: left-click a unit to queue, right-click to remove, right-click the map for a rally point</li></ul>
    <h3>Game</h3><ul style="margin:0;padding-left:18px;font-size:13px"><li>Esc: cancel, then deselect, then pause menu · + / −: game speed</li><li>The letter on a build button builds it at once · ${GLOBAL.menu[1]}: next build page · ${GLOBAL.idle[1]}: next idle builder · ${GLOBAL.badges[1]}: unit badges · ${ORDERS.repair[1]}: repair · ${ORDERS.launch[1]}: launch a missile</li><li>Drag with walls to place a line. Economy buildings: hold the button for a growing block, drag to fill an area</li><li>${ORDERS.destroy[1]} or Backspace: destroy your selected buildings or units after 3 seconds (again or ${ORDERS.stop[1]} cancels; never the commander). Over a planned building: take it off the plan</li><li>Dismantle button: builders take the building apart and return metal, all of it in the first minute</li></ul>
    <p style="color:#8ea0b2;font-size:12px;margin-top:12px">Modules: economy ${ecoReady() ? 'loaded' : 'fallback'}, maps ${maps?.MAPS?.length ? maps.MAPS.length + ' loaded' : 'fallback'}, HUD ${hudM ? 'loaded' : 'fallback'}, effects ${fxM ? 'loaded' : 'missing'}.</p>`;

  const root = document.createElement('div'); root.className = 'pl-root'; overlay.appendChild(root);
  const ov = document.createElement('canvas'); ov.className = 'pl-ov'; root.appendChild(ov);
  const hudRoot = document.createElement('div'); hudRoot.className = 'pl-hud'; root.appendChild(hudRoot);
  const SPEEDS = [.5, 1, 2, 3, 4, 6, 8], speedB = document.createElement('div'); speedB.className = 'pl-speed'; speedB.setAttribute('role', 'group'); speedB.setAttribute('aria-label', 'Game speed');
  speedB.innerHTML = '<button data-p="1" title="Pause (Esc)" aria-label="Pause">❚❚</button><button data-cur title="Game speed (+ and − keys)" aria-label="Game speed">1×</button><div>' + SPEEDS.map(v => `<button data-v="${v}" title="Game speed ×${v} (+ and − keys)">${v === .5 ? '½' : v}×</button>`).join('') + '</div>';
  speedB.onclick = e => { const b = e.target.closest('button'); if (!b || !G) return; if (b.dataset.cur !== undefined) { speedB.classList.toggle('open'); return; } speedB.classList.remove('open'); if (b.dataset.p) { if (G.net) G.net.pause(); else setPause(true); } else pickSpeed(+b.dataset.v); b.blur(); };
  const tag = document.createElement('div'); tag.className = 'pl-tag'; tag.hidden = true;
  const side = document.createElement('div'); side.className = 'pl-side'; side.hidden = true; root.appendChild(side); const bar = document.createElement('div'); bar.className = 'pl-bar'; bar.append(speedB, tag); side.append(bar);
  const idleB = document.createElement('button'); idleB.className = 'pl-idle'; idleB.hidden = true; idleB.onclick = () => { G?.input.nextIdle(); idleB.blur(); }; bar.appendChild(idleB);
  // sandbox: what can be switched while testing
  const sand = document.createElement('div'); sand.className = 'pl-sandbar'; sand.hidden = true; side.appendChild(sand);
  sand.onclick = e => { const b = e.target.closest('button'); if (!b || !G) return; const t = G.sim.teams[G.team]; if (b.dataset.r) t.rush = +b.dataset.r; else if (b.dataset.a === 'foe') { G.sleep = !G.sleep; G.hud.message(G.sleep ? 'The enemy sleeps' : 'The enemy is awake', G.sleep ? 'info' : 'warn'); } else G.view.setReveal(!G.view.reveal); b.blur(); sandbar(); };
  const sandbar = () => { sand.hidden = !cfg.sandbox || !G || demo; if (sand.hidden) return; const r = G.sim.teams[G.team].rush || 1, p = (on, a, t, h) => `<button ${a} aria-pressed="${on}" title="${h}">${t}</button>`;
    sand.innerHTML = `<b>SANDBOX</b><span>Build speed</span><i>${[1, 5, 20].map(v => p(r === v, `data-r="${v}"`, v + '×', `Everything is built ${v} times as fast`)).join('')}</i><i>${p(!G.sleep, 'data-a="foe"', G.sleep ? 'Wake the enemy' : 'Enemy awake', 'Let the computer play, or stop it')}${p(G.view.reveal, 'data-a="fog"', G.view.reveal ? 'Map shown' : 'Show the map', 'Fog of war on or off')}</i>`; };
  const hint = document.createElement('div'); hint.className = 'pl-hint'; hint.hidden = true; side.appendChild(hint);
  const tip = document.createElement('div'); tip.className = 'pl-tip'; tip.hidden = true; root.appendChild(tip);
  const setupEl = document.createElement('div'); setupEl.className = 'pl-setup'; root.appendChild(setupEl);
  let modal = null;
  // interface sounds: one listener for every button of the match (HUD, side bar, menus)
  const REFUSED = /^can't|needs tech|not enough room|not ready|cannot|too close|already|nothing selected/i;
  root.addEventListener('click', e => { const b = e.target.closest?.('button'); if (b && e.detail && G) b.blur(); /* or Space and Enter would press it again later, for another selection */ if (!b || !G?.audio || b.dataset.v) return; G.audio.ui(b.closest('.tabs') ? 'tab' : b.classList.contains('lk') ? 'error' : 'click'); }, true);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 1, 4000);
  let G = null, shown = false, W = 1, H = 1;

  // ---------- setup screen ----------
  const LB = lobby({store, cfg, STYLES, FACTIONS, DIFFICULTY, MODES, CAPS, MAPS: MAPLIST, SIZES: MAPSIZES, METALS, sideOf: mapSide, snd, play: () => netStart()});
  const MN = menu(setupEl, {lobby: LB, saves: () => store.list(), dropSave: id => store.remove(id), version: gameVersion, clock: t => fmtT(t), load: id => loadMatch(id).catch(e => { failed(e); MN.fail(/save/.test(e?.message) ? e.message : 'This save cannot be loaded. It may come from another version of the game.'); }), cfg, FACTIONS, DIFFICULTY, MODES, CAPS, UNIT_CAP, STYLES, GFX, MAPS: MAPLIST, SIZES: MAPSIZES, KINDS: MAPKINDS, METALS, sideOf: mapSide, perks: factionInfo, paintBox: el => paintBox(el),
    foes: l => { if (l) { cfg.foes = l; foesFit(); saveCfg(); } return cfg.foes; }, foeColours, room: (m, k) => maxTeams(m, k), PRESETS,
    set(k, v) { if (k === 'guide') { guide(v === 'on'); return; } const was = cfg.faction; cfg[k] = v; if (k === 'mapSize') sizeWish = v; if (k === 'faction' && cfg.foes.length === 1 && cfg.foes[0].f === other(was)) cfg.foes[0].f = other(was) === v ? other(v) : cfg.foes[0].f; if (k === 'difficulty') for (const q of cfg.foes) q.d = v; if (/^(faction|difficulty|map|mapSize)$/.test(k)) foesFit(); if (k === 'faction') { paint.you(v); hudPaint(); } saveCfg(); }, volume(k, v) { if (v === undefined) return vols[k] ?? snd.getVolume?.(k) ?? 1; snd.setVolume?.(k, v); vols[k] = v; cfg.vol = {...vols}; saveCfg(); },
    start(sandbox) { snd.init?.(); if (sandbox) mine = {autoplay: cfg.autoplay, reveal: cfg.reveal}; start(sandbox ? {autoplay: false, sandbox: true} : {sandbox: false}).catch(failed); }});
  const renderSetup = () => { paint.you(cfg.faction); MN.draw(); }, inMenu = () => { if (!demo) document.body.classList.toggle('in-menu', shown); }, full = on => { if (!demo) document.body.classList.toggle('play-full', on); };
  // ---------- team colours (play_paint.js) ----------
  function paintBox(el) { const foe = cfg.faction === 'a' ? 'v' : 'a'; if (el) paint.picker(el, [{key: cfg.faction, label: `You (${FACTIONS[cfg.faction].name})`}, {key: foe, label: `Opponent (${FACTIONS[foe].name})`}]); }
  function hudPaint() { // accents of the interface follow the colour
    for (const f in FACTIONS) if (hudM?.FACTIONS?.[f]) hudM.FACTIONS[f].acc = paint.accent(f);
    G?.hud.setFaction?.(cfg.faction);
  }
  paint.onChange(hudPaint); hudPaint();
  renderSetup();

  // ---------- network match (play_lobby.js, play_netmatch.js) ----------
  // 'match' from the server: a new match, one to come back to, or the same one again after this computer got out of step. One start at a time, the newest counts
  let netBusy = false;
  async function netStart() {
    if (netBusy) return; netBusy = true; const net = LB.net;
    try { for (let m = null; net.match && net.match !== m;) { m = net.match; if (setupEl.hidden || setupEl.dataset.at !== 'net') MN.go('net'); await start({net, m}); if (net.match !== m) continue; net.loaded(); } if (!net.match && G?.net && !G.net.ended) stop(); }
    catch (e) { failed(e); net.leaveRoom(); } finally { netBusy = false; }
  }
  // ---------- game ----------
  function failed(e) { root.classList.remove('pl-wait'); console.error('match did not start', e); if (G) stop(); else { scene.clear(); scene.fog = null; scene.background = null; back(); setupEl.hidden = false; renderSetup(); } MN.fail(/save[d ]/i.test(e?.message) ? e.message : 'The match could not be started. Try again or pick another map.'); }
  function back() { if (mine) { Object.assign(cfg, mine); mine = null; saveCfg(); } }
  // ---------- saved matches (play_save.js) ----------
  const saveKit = () => ({ids: Object.keys(eco?.DEFS || {}), getDef, classes: {Field}});
  // auto: 'auto' replaces the oldest of two automatic saves. The state is taken at once, packing and writing go on beside the match
  async function saveMatch(name, auto = false) {
    const N = G; if (N?.net) return N.net.save(String(name || '')); if (!N || N.over) return false;
    try {
      const raw = freeze(N.sim, N.ais, saveKit()), c = N.input.cam, view = {cam: {x: c.x, z: c.z, dist: c.dist, yaw: c.yaw, pitch: c.pitch}, groups: N.input.groups, forms: [...N.input.forms], groupForm: N.input.groupForm, mem: [...N.view.mem], sleep: N.sleep, speed: N.speed, reveal: N.view.reveal, hint: hintDone};
      const olds = auto ? (await store.list()).filter(q => q.auto && q.kind !== 'net') : [], info = {id: auto && olds.length > 1 ? olds[olds.length - 1].id : 's' + Date.now(), name: String(name || '').trim().slice(0, 60) || cfg.map, auto, when: Date.now(), map: cfg.map, mapName: N.wl.meta?.name || cfg.map, t: N.sim.t, faction: cfg.faction, units: N.sim.teams[N.team].units, version: await gameVersion(), cfg: Object.fromEntries(['faction', 'map', 'mapSize', 'difficulty', 'mode', 'autoplay', 'reveal', 'friendlyFire', 'unitCap', 'sandbox', 'foes'].map(k => [k, cfg[k]])), view};
      const bytes = await squeeze(raw); info.bytes = bytes.length; await store.put(info, bytes); if (G === N) N.hud.message(auto ? 'Saved automatically' : `Saved: ${info.name}`, auto ? 'info' : 'good'); return true;
    } catch (e) { console.warn('save failed', e); if (G === N) N.hud.message(/quota/i.test(e?.name || '') ? 'No room for another save. Delete an old one first' : 'The match could not be saved', 'warn'); return false; }
  }
  // a network match: the picture is taken inside the step that brought the order to save, the same one on every computer
  async function netSnapshot(N, m, c) {
    try {
      const raw = freeze(N.sim, c.ais, saveKit()), q = N.input.cam, name = c.name || (N.wl.meta?.name || cfg.map) + ' ' + fmtT(N.sim.t);
      const info = describe(m, N.sim, c.ais, {id: c.id, name: c.auto ? `Automatic save, ${N.wl.meta?.name || cfg.map}` : name, auto: c.auto, mapName: N.wl.meta?.name || cfg.map, version: '', view: {cam: {x: q.x, z: q.z, dist: q.dist, yaw: q.yaw, pitch: q.pitch}, groups: structuredClone(N.input.groups), forms: [...N.input.forms], groupForm: {...N.input.groupForm}, mem: structuredClone([...N.view.mem]), hint: hintDone}});
      info.version = await gameVersion(); await LB.share.keep(info, raw); if (G === N) N.hud.message(c.auto ? 'Saved automatically' : `Saved: ${info.name}`, c.auto ? 'info' : 'good'); return true;
    } catch (e) { console.warn('save failed', e); if (G === N) N.hud.message('The match could not be saved', 'warn'); return false; }
  }
  async function loadMatch(id) {
    { const q = await store.info(id); if (q?.kind === 'net') { MN.go('net'); LB.openSave(q); return; } }
    const info = await store.info(id), bytes = await store.get(id); if (!info || !bytes) throw new Error('This save is gone'); mine ||= Object.fromEntries([...new Set([...Object.keys(info.cfg), 'foes', 'mapSize'])].map(k => [k, cfg[k]]));
    const load = {info, raw: await unsqueeze(bytes)}; return start({...info.cfg, load});
  }
  async function start({net, m, load, ...o} = {}) {
    if (net) { const s = m.settings, T = m.teams[m.team ?? 0]; mine ||= Object.fromEntries(['faction', 'map', 'mapSize', 'mode', 'friendlyFire', 'unitCap', 'autoplay', 'reveal'].map(k => [k, cfg[k]])); o = {faction: T.faction, map: s.map, mapSize: s.mapSize, mode: s.mode, friendlyFire: s.friendlyFire, unitCap: s.unitCap, autoplay: false, reveal: s.reveal || m.team === null, sandbox: false}; }
    if (!net) { if (load) o.foes ||= [{f: other(o.faction), d: o.difficulty, s: 2, c: null}]; else if (!o.foes && (o.faction || o.difficulty)) o.foes = [{f: other(o.faction || cfg.faction), d: o.difficulty || cfg.difficulty, s: 2, c: null}]; }
    Object.assign(cfg, o); if (!net) { sizeWish = cfg.mapSize; foesFit(); } saveCfg(); stop(true); if (net) setupEl.hidden = false;
    if (setupEl.hidden) { setupEl.hidden = false; renderSetup(); } /* "Play again": without this the screen stays empty while the map loads */ root.classList.add('pl-wait'); MN.loading(); /* nothing but the loading page is seen until the map is drawn */
    await new Promise(r => setTimeout(r, 30));
    const pic = net ? await LB.share.forMatch(m) : null, here = net ? new Set((await store.list().catch(() => [])).map(q => q.id)) : null; // pic: the state this network match starts from, when it does not start at zero
    const crew = !net && cfg.foes.length > 1 ? [{faction: cfg.faction, name: 'You', side: 1, bonus: cfg.autoplay ? DIFFICULTY[cfg.difficulty].bonus : 1}, ...cfg.foes.map((q, i) => ({faction: q.f, name: `Computer ${i + 1}`, side: q.s, bonus: DIFFICULTY[q.d].bonus}))].map((t, i) => ({...t, team: i})) : null; // more than one against one
    const wl = loadWorld(cfg.map, maps, {snd, size: cfg.mapSize, teams: net ? m.teams.length : crew ? crew.length : undefined});
    scene.add(wl.render.group); wl.render.apply?.(scene);
    if (!scene.background) scene.background = new THREE.Color(0x9fd6ff);
    const enemy = net ? other(cfg.faction) : (cfg.foes.find(q => q.f !== cfg.faction && q.s !== 1) || cfg.foes.find(q => q.s !== 1)).f, team = net ? m.team ?? 0 : 0;
    const D = DIFFICULTY[cfg.difficulty] || DIFFICULTY.normal;
    const sim = net ? matchSim({Sim, DIFFICULTY, startPlaces}, wl.world, m) : crew ? (at => new Sim(wl.world, crew.map((t, i) => ({...t, start: at[i]})), {mode: cfg.mode, friendlyFire: cfg.friendlyFire, unitCap: cfg.unitCap, sandbox: cfg.sandbox ? team : -1}))(startPlaces(wl.world, crew)) : new Sim(wl.world, [{faction: cfg.faction, name: 'You'}, {faction: enemy, name: 'AI'}], {mode: cfg.mode, friendlyFire: cfg.friendlyFire, unitCap: cfg.unitCap, sandbox: cfg.sandbox ? team : -1, bonus: [cfg.autoplay ? D.bonus : 1, D.bonus]});
    // a saved match: the computer players are made first, then everything takes the state of the save, before anything is drawn
    let ais = null; if (load || pic) { if (pic) { ais = resumeSim({AI, thaw, kit: saveKit()}, sim, pic.raw, pic.save, m.teams, !pic.skip); pic.raw = null; if (pic.skip) net.skip(sim.tick / 2); } else { ais = cfg.foes.map((q, i) => new AI(sim, i + 1, q.d)); if (cfg.autoplay) ais.push(new AI(sim, 0, cfg.difficulty)); thaw(load.raw, sim, ais, saveKit()); } const left = new Set(); for (const f of sim.features.values()) if (f.kind === 'tree') left.add(f.ti); const V = wl.veg || null; if (V) { (wl.world.trees || []).forEach((_, i) => { if (!left.has(i)) V.hide(i); }); for (const e of sim.list) if (e.def.kind === 'building' && !e.def.mine) { const [w, d] = sim.fp(e); V.clear?.(e.x, e.z, w + 3, d + 3); } } }
    if (net) { const C = m.teams.map(t => colourOf(t.color)); paint.match(m.teams.map(t => t.faction), cfg.faction, C, C[team]); } else if (crew || cfg.foes[0].f === cfg.faction) { const C = foeColours(); paint.match([cfg.faction, ...cfg.foes.map(q => q.f)], cfg.faction, C, C[0]); } else paint.match([cfg.faction, enemy]);
    const bank = new ModelBank(scene, [uc?.CATALOG, sc?.CATALOG], getDef, Math.min(7000, sim.unitCap * Math.max(2, sim.teams.length) + 900));
    const fx = fxM?.FX ? new fxM.FX(scene, (x, z) => sim.ground(x, z), snd, {waterLevel: 0, isWater: (x, z) => wl.world.hasWater !== false && sim.ground(x, z) < 0, quality: .7}) : null;
    const fxSafe = fx || new Proxy({}, {get: (t, k) => k === 'snd' ? snd : k === 'after' ? (d, f) => setTimeout(f, d * 1000) : () => {}});
    const view = new View({renderer, scene, camera, sim, bank, fx: fxSafe, team, overlay: ov, worldLoad: wl});
    view.featureIdx = new Map([...sim.features.values()].filter(f => f.kind === 'tree').map(f => [f.id, f.ti]));
    view.setReveal(!!cfg.reveal || !!cfg.autoplay);
    // pre-bake commanders so the first frames do not hitch
    for (const t of sim.teams) bank.proto('commander_t1', t.faction);
    for (const id of ['metal_extractor', 'solar_tracker', 'wind_turbine', 'bot_lab_t1', 'tank_factory_t1', 'builder_bot', 'builder_vehicle']) bank.proto(id, cfg.faction);
    // the other models of the first two tiers are prepared one by one in quiet moments, so new types do not stutter in
    const warm = [...bank.cat.keys()].map(id => [id, getDef(id, cfg.faction)?.tier ?? 9]).filter(q => q[1] <= 4).sort((a, b) => a[1] - b[1]).flatMap(q => [[q[0], cfg.faction], [q[0], enemy]]);
    const hud = hudM ? hudM.createHUD(hudRoot, cfg.hud, {faction: cfg.faction, renderer, bank, onMenu: a => { if (a === 'quit') stop(); else if (a === 'resume') setPause(false); else setPause(true); }}) : fallbackHUD(hudRoot);
    { const m = hud.message; hud.message = (t, k) => m(t, k, sim.t); } // messages carry the game clock
    // models and pictures of the own side are made ready before the match, so the build bar is complete from the first click and nothing pops in later
    if (hud.preload) { const own = [...bank.cat.keys()].filter(id => getDef(id, cfg.faction)).sort((a, b) => getDef(a, cfg.faction).tier - getDef(b, cfg.faction).tier).map(id => [id, cfg.faction]), n0 = performance.now(); await hud.preload(own, (i, n) => { MN.progress(i / n * (demo ? 1 : .65)); if (net && performance.now() - (api.netT || 0) > 700) { api.netT = performance.now(); net.loading(i / n * 95); } }); api.loadMs = Math.round(performance.now() - n0); }
    if (!demo) { const rest = await bank.preload(warm, pic ? 3000 : 12000, k => { MN.progress(.65 + k * .35); if (net && performance.now() - (api.netT || 0) > 700) { api.netT = performance.now(); net.loading(95 + k * 4); } }); warm.splice(0, warm.length, ...rest); } // of both sides: made during the match, each of them stopped the picture for a moment
    ais ||= net ? matchAIs({AI}, sim, m.teams) : cfg.foes.map((q, i) => new AI(sim, i + 1, q.d)); if (!load && cfg.autoplay) ais.push(new AI(sim, 0, cfg.difficulty));
    G = {auto: !!cfg.autoplay, sleep: !!cfg.sandbox, sim, wl, bank, fx, view, hud, ais, team, acc: 0, speed: 1, paused: false, hudT: 0, selSig: '', mm: null, warm, warmT: 3, flashes: [], fps: 0, frames: 0, fpsT: 0, sunI: wl.render.sun?.intensity ?? 2.4, hemiI: wl.render.hemi?.intensity ?? 1.2, over: false};
    const input = new Input({dom: renderer.domElement, overlay: ov, camera, view, sim, team, bank, scene, paused: () => G?.paused || G?.over,
      cb: {onPause: () => setPause(!G.paused), onSelect: () => { G.selSig = ''; updateHUD(true); }, onMode: m => { G.mode = m; updateHUD(true); }, onMsg: (t, k) => { hud.message(t, k); if (k === 'warn') G.audio?.ui('error'); },
        onUpgrade: () => upgradeSel(), onSpeed: d => setSpeed(d), onOrderKey: k => orderKey(k), onDestroy: () => destroySel(), onBuildKey: (k, e) => !!hud.pressBuild?.(k, e), onBuildTab: d => !!hud.nextPage?.(d), onBadges: () => hud.message('Unit badges: ' + ICON_LABEL[icons.next()], 'info'),
        onPlace: d => { const raw = wl.render.raw; raw?.highlightNodes?.(d?.placement === 'node'); raw?.highlightVents?.(d?.placement === 'vent'); }, onFlash: (x, z, c) => G.flashes.push({x, z, c, t: 0})}});
    if (net) {
      input.jump(sim.teams[team].home.x, sim.teams[team].home.z); const N = G; N.net = netMatch({saved: here, snapshot: c => netSnapshot(N, m, c), net, m, sim, ais, k: {AI, STEP}, root, side, view, hud, input: () => N.input, G: () => G === N ? N : null, changed: () => { N.hudT = 0; view.planT = -1; }, fmt: fmtT, active: () => shown, closeMenu: () => { modal?.remove(); modal = null; }, leave: () => stop(), sound: k => N.audio?.ui(k), voice: w => N.audio?.over(w),
        watch: t => { N.net.pend.clear(); N.team = view.team = input.team = t; N.selSig = ''; input.setSelection([]); updateHUD(true); }}); view.pend = input.pend = m.team === null ? null : N.net.pend;
    }
    { const v = pic?.info?.view; if (v && pic.info.me === m.team && m.team !== null) try { Object.assign(input.cam, v.cam); Object.assign(input.groups, v.groups); Object.assign(input.groupForm, v.groupForm); for (const [k, f] of v.forms) input.forms.set(k, f); for (const [k, q] of v.mem) view.mem.set(k, q); } catch (e) { console.warn('view of the save', e); } }
    if (load) { const v = load.info.view, c = input.cam; Object.assign(c, v.cam); input.jump?.(v.cam.x, v.cam.z); Object.assign(input.groups, v.groups); Object.assign(input.groupForm, v.groupForm); for (const [k, f] of v.forms) input.forms.set(k, f); for (const [k, q] of v.mem) view.mem.set(k, q); G.sleep = v.sleep; if (v.reveal) view.setReveal(true); G.speed = SPEEDS.includes(v.speed) ? v.speed : 1; }
    G.saveAt = demo ? 1e9 : (load ? sim.t : 0) + 300;
    setGfx(cfg.gfx);
    sandbar(); G.input = input; input.active = shown; root.dataset.hud = cfg.hud; side.hidden = false; startHints(); if (load || pic) hintDone = (load || pic).info?.view?.hint || 0;
    view.onMsg = (t, k) => { hud.message(t, k === 'warn' ? 'warn' : k); if (k === 'warn' && REFUSED.test(t)) G.audio?.ui('error'); };
    view.onOver = w => gameOver(w); markSpeed();
    for (const k in vols) snd.setVolume?.(k, vols[k]);
    try { G.audio = createGameAudio({snd, sim, view, team, meta: wl.meta, autoplay: cfg.autoplay}); } catch (e) { console.warn('match audio off', e); }
    hud.onMinimap?.((x, y, e) => input.mini(x, y, e, hud.minimapCanvas?.clientWidth || 200));
    G.mm = minimap(sim, view, input, wl.render.raw); hud.setMinimap(G.mm);
    if (net) hud.message(`${m.teams.length} players on ${wl.meta?.name || cfg.map}. Enter: chat`, 'info'); else if (load) hud.message(`Loaded: ${load.info.name}`, 'good'); else if (crew) { const L = cfg.foes.filter(q => q.s === 1).length; hud.message(`${L ? `You and ${L} ${L > 1 ? 'friends' : 'friend'}` : 'You'} against ${cfg.foes.length - L} computers on ${wl.meta?.name || cfg.map}`, 'info'); } else hud.message(`${FACTIONS[cfg.faction].name} vs ${FACTIONS[enemy].name} AI (${D.label}) on ${wl.meta?.name || cfg.map}`, 'info');
    full(true); tag.hidden = false; updateHUD(true); root.classList.add('pl-wait');
    // the loading page stays until the map has really been drawn a few times: the first pictures take long, and the interface alone looks broken. Nothing runs meanwhile
    if (!demo) await view.rehearse(); if (!G || G.view !== view) return; // left meanwhile
    const N = G; N.cover = 4; await new Promise(ok => { N.shown = () => { if (!N.cover && N.done) return; N.cover = 0; N.done = true; N.hudT = 0; root.classList.remove('pl-wait'); if (G === N) setupEl.hidden = true; ok(); }; setTimeout(N.shown, document.hidden || !shown ? 50 : 20000); });
    return api.debug();
  }
  function stop(silent) {
    if (!G) { if (!silent) { back(); setupEl.hidden = false; renderSetup(); } return; }
    const cut = G.cover ? G.shown : null; root.classList.remove('pl-wait'); G.net?.dispose(); G.audio?.dispose(); G.input.dispose(); G.view.dispose(); G.hud.destroy(); G.fx?.clear?.(); G.fx?.dispose?.();
    G.bank.dispose();
    G.wl.render.dispose?.(); scene.clear(); scene.fog = null; scene.background = null;
    modal?.remove(); modal = null; G = null; cut?.(); pixels(); full(false); tag.hidden = true; side.hidden = true; sand.hidden = true; hint.hidden = true; tip.hidden = true;
    const c = ov.getContext('2d'); c.clearRect(0, 0, ov.width, ov.height);
    if (demo && !silent) { location.hash = 'play'; return; } if (!silent) { back(); setupEl.hidden = false; setupEl.dataset.at === 'load' ? MN.go('main') : renderSetup(); }
  }
  // graphics level, also during a match. The render scale only applies while the playtest is on screen
  function setGfx(k) { if (!GFX[k]) return; cfg.gfx = k; saveCfg(); if (!G) return; G.wl.render.raw?.setQuality?.(k); if (G.fx) G.fx.quality = GFX[k][2]; G.ez = null; G.view.inkFar = 0; pixels(); }
  // when the picture gets slow in a big battle: first thinner effects and no ink lines on small far units, then the shadow every 2nd or 3rd picture, last
  // a slightly coarser picture. It comes back by itself when there is room again
  const EASE = [[1, 0, 1, 1], [.75, 420, 2, 1], [.55, 260, 2, .88], [.4, 170, 3, .76]];
  // called right before the picture is drawn (setDay switches the shadow on for every picture). A moving view always gets a fresh shadow
  function thinShadow(cam) {
    const Z = G?.ez, sh = G?.wl.render.sun?.shadow; if (!Z?.l || !sh?.map || !sh.autoUpdate) return; const p = cam.position, moved = !Z.c || Math.abs(p.x - Z.c[0]) + Math.abs(p.y - Z.c[1]) + Math.abs(p.z - Z.c[2]) > p.y * .02;
    sh.autoUpdate = false; if (moved || Z.f % EASE[Z.l][2] === 0) { sh.needsUpdate = true; Z.c = [p.x, p.y, p.z]; }
  }
  function ease(dt) {
    const Z = G.ez ||= {l: 0, t: 0, n: 0, ok: 0, f: 0}; Z.f++;
    if (document.hidden || dt > .5) return; Z.t += dt; Z.n++; if (Z.t < 1.2) return; const ms = Z.t / Z.n * 1000; Z.t = Z.n = 0;
    let l = Z.l; if (ms > 25 && l < 3) { l++; Z.ok = 0; } else if (ms < 18.5 && l) { if (++Z.ok > 6 + (Z.fall || 0) * 6) { l--; Z.ok = 0; Z.fall = Math.min(5, (Z.fall || 0) + 1); } } else Z.ok = 0;
    if (l !== Z.l) { Z.l = l; if (G.fx) G.fx.quality = GFX[cfg.gfx][2] * EASE[l][0]; G.view.inkFar = EASE[l][1]; pixels(); }
  }
  function pixels() { const r = (G && shown ? GFX[cfg.gfx][1] : 1) * (G?.ez ? EASE[G.ez.l][3] : 1); if (renderer.getPixelRatio() !== r) renderer.setPixelRatio(r); }
  function setSpeed(d) { if (!G) return; let i = SPEEDS.indexOf(G.speed); i = Math.max(0, Math.min(SPEEDS.length - 1, i + d)); pickSpeed(SPEEDS[i]); }
  function pickSpeed(v) { if (!G || !SPEEDS.includes(v)) return; if (G.net) { G.net.speed(v); return; } if (G.speed !== v) G.spdSnd = true; G.speed = v; markSpeed(); }
  function markSpeed() { for (const b of speedB.querySelectorAll('[data-v]')) b.setAttribute('aria-pressed', String(+b.dataset.v === G?.speed)); const v = G?.speed ?? 1; speedB.querySelector('[data-cur]').textContent = (v === .5 ? '½' : v) + '×'; }
  function setPause(v) {
    if (!G || (G.over && !G.free)) return; if (!G.net) G.paused = v; modal?.remove(); modal = null; if (!v) return; const N = G.net;
    modal = document.createElement('div'); modal.className = 'pl-modal';
    modal.innerHTML = `<div class="pl-card" role="dialog" aria-label="${N ? 'Menu' : 'Paused'}"><h2>${N ? 'Menu' : 'Paused'}</h2><p style="color:#e6d3c3">Game time ${fmtT(G.sim.t)} · speed ×${G.speed}</p>
      <button class="pl-btn pri" data-a="resume">${N ? 'Back to the match' : 'Resume'}</button><label ${N ? 'hidden' : ''} style="display:flex;align-items:center;gap:8px;margin:8px 0;color:#f0dfd0">Game speed <select data-speed style="font:inherit;font-size:16px;padding:6px;background:#17212c;color:#e2eaf2;border:1px solid #2a3a4b;border-radius:6px">${SPEEDS.map(v => `<option value="${v}" ${v === G.speed ? "selected" : ""}>${v}×</option>`).join("")}</select></label>
      <label style="display:flex;align-items:center;gap:8px;margin:8px 0;color:#f0dfd0">Graphics <select data-gfx style="font:inherit;font-size:16px;padding:6px;background:#17212c;color:#e2eaf2;border:1px solid #2a3a4b;border-radius:6px">${Object.entries(GFX).map(([k, q]) => `<option value="${k}" ${k === cfg.gfx ? 'selected' : ''}>${q[0]}</option>`).join('')}</select></label>
      <fieldset style="border:1px solid #2a3a4b;border-radius:6px;margin:8px 0;padding:6px 10px;color:#f0dfd0"><legend>Sound</legend>${[['master', 'Overall'], ['effects', 'Battle'], ['units', 'Units and engines'], ['interface', 'Interface'], ['ambience', 'Surroundings']].map(([k, n]) => `<label style="display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:14px;margin:3px 0">${n}<input type="range" min="0" max="1" step=".05" data-vol="${k}" value="${snd.getVolume?.(k) ?? 1}" style="width:170px"></label>`).join('')}</fieldset>
      <label style="display:flex;align-items:center;gap:8px;margin:8px 0;color:#f0dfd0">Unit badges (J) <select data-icons style="font:inherit;font-size:16px;padding:6px;background:#17212c;color:#e2eaf2;border:1px solid #2a3a4b;border-radius:6px">${icons.MODES.map(k => `<option value="${k}" ${k === icons.mode ? 'selected' : ''}>${ICON_LABEL[k]}</option>`).join('')}</select></label>
      <label style="display:flex;align-items:center;gap:8px;margin:8px 0;color:#f0dfd0"><input type="checkbox" data-guide ${hintOff ? '' : 'checked'} style="width:18px;height:18px">Show the guide for beginners</label>
      <div data-paint></div>
      <div class="pl-foot">${N && !N.mayHost ? '' : `<form data-save style="display:flex;gap:8px;width:100%"><input name="name" maxlength="60" autocomplete="off" aria-label="Name of the save" value="${esc((G.wl.meta?.name || cfg.map) + ' ' + fmtT(G.sim.t))}" style="flex:1;min-width:0;font:inherit;font-size:16px;padding:8px;background:#120c0a;color:#f3e4d6;border:1px solid #8a6b52;border-radius:4px"><button class="pl-btn" type="submit">Save game</button></form>`}${N ? N.menu() : `<button class="pl-btn" data-a="reveal">${G.view.reveal ? 'Hide' : 'Reveal'} map</button><button class="pl-btn" data-a="quit">Exit to menu</button>`}</div></div>`;
    modal.onclick = e => { const nb = e.target.closest('[data-n]'); if (nb && N) { if (N.menuClick(nb.dataset.n, nb)) { modal?.remove(); modal = null; } return; } const a = e.target.closest('button')?.dataset.a; if (!a) return;
      if (a === 'resume') setPause(false); else if (a === 'quit') stop(); else if (a === 'reveal') { G.view.setReveal(!G.view.reveal); setPause(true); } };
    const sf = modal.querySelector('[data-save]'); if (sf) sf.onsubmit = async e => { e.preventDefault(); const b = sf.querySelector('button'); b.disabled = true; b.textContent = 'Saving…'; const ok = await saveMatch(sf.elements.name.value); b.textContent = ok ? 'Saved' : 'Not saved'; setTimeout(() => { b.disabled = false; b.textContent = 'Save game'; }, 1500); };
    for (const r of modal.querySelectorAll('[data-vol]')) r.oninput = () => { snd.setVolume?.(r.dataset.vol, +r.value); vols[r.dataset.vol] = +r.value; cfg.vol = {...vols}; saveCfg(); };
    modal.querySelector('[data-guide]').onchange = e => guide(e.target.checked);
    modal.querySelector('[data-icons]').onchange = e => icons.set(e.target.value);
    modal.querySelector('[data-speed]').onchange = e => pickSpeed(+e.target.value); modal.querySelector('[data-gfx]').onchange = e => setGfx(e.target.value); if (!N) paintBox(modal.querySelector('[data-paint]'));
    root.appendChild(modal); modal.querySelector('button').focus();
  }
  const fmtT = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  function gameOver(w) {
    if (!G || G.over || G.free) return; G.input.dropDrag(); G.input.cancel(); G.over = true; G.speed = 1; markSpeed(); modal?.remove();
    const mine = G.sim.teams[G.team].side, win = w >= 0 && G.sim.teams[w]?.side === mine, st = G.sim.stats(), many = G.sim.teams.length > 2;
    modal = document.createElement('div'); modal.className = 'pl-modal';
    modal.innerHTML = `<div class="pl-card" role="dialog" aria-label="Game over"><h2>${G.auto ? `${FACTIONS[G.sim.teams[w]?.faction]?.name || 'Nobody'} wins` : win ? 'Victory' : w === -1 ? 'Draw' : 'Defeat'}</h2><p style="color:#e6d3c3">${w === -1 ? 'Both sides fell at the same moment.' : G.auto ? 'The other side has been destroyed.' : win ? many ? 'All enemies have been destroyed.' : 'The enemy has been destroyed.' : 'Your forces have been destroyed.'} Game time ${fmtT(st.t)}.</p>
      ${many ? `<div class="pl-stats" style="grid-template-columns:auto repeat(5,auto);gap:4px 14px"><b></b><b>Kills</b><b>Losses</b><b>Units</b><b>Buildings</b><b>Tier</b>${G.sim.teams.map((t, i) => `<span style="color:${paint.bright(i)}">${i === G.team ? 'You' : esc(t.name)}${i !== G.team && t.side === mine ? ' (friend)' : ''}</span>` + ['kills', 'losses', 'units', 'buildings', 'tech'].map(k => `<span>${st.teams[i][k]}</span>`).join('')).join('')}</div>` : ''}<div class="pl-stats" ${many ? 'hidden' : ''}><b></b><b>You</b><b>AI</b>${[['Kills', 'kills'], ['Losses', 'losses'], ['Units left', 'units'], ['Buildings left', 'buildings'], ['Tech tier', 'tech']].map(([n, k]) => `<span>${n}</span><span>${st.teams[0][k]}</span><span>${st.teams[1][k]}</span>`).join('')}</div>
      <button class="pl-btn pri" data-a="again">Play again</button><button class="pl-btn" data-a="watch">Keep watching</button><button class="pl-btn" data-a="quit">Exit to menu</button></div>`;
    modal.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a === 'again') start().catch(failed); else if (a === 'quit') stop(); else if (a === 'watch') { modal.remove(); modal = null; G.over = false; G.free = G.sim.free = true; } };
    root.appendChild(modal); modal.querySelector('.pri').focus();
  }
  function upgradeSel() {
    if (!G) return; let n = 0;
    for (const id of G.view.selected) { const e = G.sim.get(id); if (e && e.team === G.team && e.def.upgradeTo && G.sim.cmd(G.team, {k: 'upgrade', id})) n++; }
    if (n) G.hud.message(`Upgrade started (${n})`, 'info'); else { G.hud.message('Nothing selected can upgrade right now', 'warn'); G.audio?.ui('error'); }
  }

  // power switch: when anything selected is on, all of it goes off, otherwise all of it comes on
  function powerSel() {
    if (!G) return; const sw = selection().filter(e => e.team === G.team && e.built >= 1 && G.sim.canSwitch(e)), on = !sw.some(e => !e.off); if (!sw.length) { G.hud.message('Nothing selected has a power switch', 'info'); G.audio?.ui('error'); return; }
    const n = G.sim.cmd(G.team, {k: 'power', ids: sw.map(e => e.id), on}); G.hud.message(`${n === 1 ? (sw.find(e => !e.off === on) || sw[0]).def.label : n + ' buildings'} switched ${on ? 'on' : 'off'}`, 'info'); G.selSig = ''; updateHUD(true);
  }
  function destroySel() {
    if (!G || G.auto) return; const all = selection().filter(e => e.team === G.team), l = all.filter(e => !e.def.commander); if (!l.length) { if (all.length) { G.hud.message('The commander cannot be destroyed', 'warn'); G.audio?.ui('error'); } return; }
    const off = l.every(e => e.doom), n = G.sim.cmd(G.team, {k: 'destroy', ids: l.map(e => e.id), on: !off}), w = n === 1 ? l[0].def.label : n + ' selected'; if (n) G.hud.message(off ? `${w}: destruction cancelled` : l.every(e => !e.alive) ? `${w} removed, metal returned` : `${w}: destroyed in 3 seconds, ${ORDERS.destroy[1]} again or ${ORDERS.stop[1]} cancels${all.length > l.length ? '. The commander stays' : ''}`, off ? 'info' : 'warn'); G.selSig = ''; updateHUD(true);
  }
  function dismantleSel() {
    const l = selection().filter(e => e.team === G.team && e.def.kind === 'building'), b = selection().filter(e => e.team === G.team && e.def.builder && e.def.kind === 'unit').map(e => e.id), m = l.reduce((a, e) => a + G.sim.scrapValue(e), 0), n = G.sim.cmd(G.team, {k: 'dismantle', ids: l.map(e => e.id), only: b.length ? b : null});
    if (n < 0) G.hud.message('Dismantling stopped', 'info'); else if (n) G.hud.message(`Dismantling ${n === 1 ? l[0].def.label : n + ' buildings'} for ${Math.round(m)} metal`, 'info'); else { G.hud.message('No builder can get there', 'warn'); G.audio?.ui('error'); } G.selSig = ''; updateHUD(true);
  }
  // a key does what the order button carrying it does, so keys and buttons can never differ
  function orderKey(k) { const b = G.btns?.find(q => q.key === k); if (!b) return false; if (b.disabled) G.audio?.ui('error'); else G.pickOrder(b.id); return true; }
  // ---------- first-minutes hints ----------
  const own = f => G.sim.list.reduce((n, e) => n + (e.alive && e.team === G.team && e.built >= 1 && f(e) ? 1 : 0), 0);
  const HINTS = [
    ['Select your commander <kbd>' + GLOBAL.home[1] + '</kbd>', () => own(e => e.def.kind === 'building') > 0 || selection().some(e => e.def.commander)],
    [() => G.sim.w.metalKind === 'everywhere' ? 'Build 2 metal extractors, anywhere on the metal ground' : 'Build 2 metal extractors on metal deposits', () => own(e => e.def.extractor) >= 2],
    ['Build 3 solar panels or wind turbines', () => own(e => e.def.solar || e.def.wind || e.def.tidal) >= 3],
    ['Build a bot lab or tank factory', () => own(e => e.def.factory) >= 1],
    ['Click the factory, queue 2 builders', () => own(e => e.def.builder && !e.def.commander) >= 2],
    ['Add a radar tower and 2 turrets', () => own(e => e.def.radar && e.def.kind === 'building') >= 1 && own(e => e.def.armed && e.def.kind === 'building') >= 2],
    ['Upgrade a factory to T2 <kbd>' + ORDERS.upgrade[1] + '</kbd>, then build engineers', () => G.sim.teams[G.team].tech >= 2],
    ['Box-select your army, <kbd>' + ORDERS.attack[1] + '</kbd> + click to attack', () => G.sim.teams[G.team].kills > 0]];
  let hintDone = 0, hintOff = false; try { hintOff = localStorage.getItem('sh-hints') === 'off'; } catch (e) { /* private mode */ }
  const hud0 = t => G?.hud.message(t, 'info');
  // the guide for beginners, on or off for good: its own ✕, the settings page and the menu in a match
  function guide(on) { hintOff = !on; cfg.guide = on ? 'on' : 'off'; try { localStorage.setItem('sh-hints', cfg.guide); } catch (e) { /* private mode */ } if (G) { const n = hintDone; startHints(); hintDone = n; updateHints(); } }
  cfg.guide = hintOff ? 'off' : 'on';
  function startHints() { hintDone = 0; hint.dataset.n = ''; hint.hidden = demo || hintOff || cfg.autoplay || !!G.net && G.net.team === null; }
  function updateHints() {
    if (hint.hidden || !G) return; while (hintDone < HINTS.length && HINTS[hintDone][1]()) hintDone++;
    if (hint.dataset.n === String(hintDone)) return; hint.dataset.n = hintDone; if (hintDone >= HINTS.length) { hint.hidden = true; return; }
    { const t = HINTS[hintDone][0]; hint.innerHTML = `<small>${hintDone + 1}/${HINTS.length}</small><span>${typeof t === 'function' ? t() : t}</span><button title="Turn the guide off (on again in the settings)" aria-label="Turn the guide off">✕</button>`; hint.querySelector('button').onclick = () => { guide(false); hud0('The guide is off. Settings and the menu (Esc) turn it on again'); }; return; }
  }

  // ---------- HUD sync ----------
  function selection() { const P = G?.net?.pend; return G ? [...G.view.selected].map(id => P ? P.look(G.sim.get(id)) : G.sim.get(id)).filter(Boolean) : []; } // in a network match with the orders that are on their way
  function updateHUD(force) {
    if (!G) return; const {sim, hud, team} = G, T = sim.teams[team], env = sim.env;
    { // an empty store: show what the builders ask for, not the little that they get, so the gap between green and red is what is missing
      const mW = T.dm / STEP, eW = (T.de + T.up * STEP + T.dg) / STEP, low = (q, want) => q <= want * STEP * 2 + 1;
      hud.setResources({m: T.m, e: T.e, mMax: T.mMax, eMax: T.eMax, mIn: T.mIn, mOut: low(T.m, mW) ? Math.max(mW, T.mOut) : T.mOut, eIn: T.eIn, eOut: low(T.e, eW) ? Math.max(eW, T.eOut) : T.eOut}); }
    hud.setTime({dayFrac: env.day, sunElev: env.sunElev, solar: solarOutput(env.sunElev, 1), windDir: Math.PI - env.windDir, windStrength: Math.min(1, env.windStrength)});
    const sel = selection(); G.view.selected = new Set(sel.map(e => e.id));
    hud.setSelection(sel.map((e, i) => ({id: e.type, label: e.def.label, sub: (e.team === team ? '' : sim.ally(e.team, team) ? `${G.net ? sim.teams[e.team].name + ' · ' : ''}Ally · ` : G.net ? `${sim.teams[e.team].name} · ` : 'Enemy · ') + FACTIONS[e.f].name, tier: e.def.tier, faction: e.f, queue: e.team === team && e.def.factory ? e.queue.slice() : null, prod: e.team === team && e.prod ? sim.get(e.prod)?.type : null, state: e.upgrade ? 'up' : e.off ? 'off' : e.orders?.[0]?.type === 'assist' ? 'assist' : '', noVet: !e.def.armed, vet: Math.min(3, Math.floor((e.kills || 0) / 3)), hp: e.hp, maxHp: e.def.hp,
      info: i > 59 ? '' : [info(e), gunState(e), bonus(e)].filter(Boolean).join(' · '), progress: e.built < 1 ? e.built : e.upgrade ? e.upgrade.p : e.def.factory && e.prod ? sim.get(e.prod)?.built : e.def.weapons.some(w => w.stock) && !e.ammo ? e.ammoP : undefined})),
      id => { G.input.setSelection(selection().filter(e => e.type === id).map(e => e.id)); }, flowSum(sel));
    const own = sel.filter(e => e.team === team && e.built >= 1);
    let sig = own.map(e => e.type + (e.def.factory ? e.queue.join() + (e.prod || '') : '') + (e.upgrade ? 'u' : '') + (e.off ? 'o' : '') + (e.tear ? 't' : '') + (e.def.silo ? e.ammo + ':' + !!e.launching : '') + (e.def.scan ? 's' + sim.canScan(e) : '') + (e.def.super ? 'x' + sim.superReady(e) : '')).join('|') + '|' + T.tech + '|' + Math.floor(T.m / 50) + Math.floor(T.e / 500);
    sig += '|' + (G.mode || '') + sel.map(e => e.team !== team ? '' : e.doom ? 'd' + Math.ceil(e.doom - sim.t) : e.built < 1 ? 'n' : e.doneT !== undefined && sim.t - e.doneT < 60 ? 'f' : '').join('');
    if (sig !== G.selSig || force) {
      G.selSig = sig;
      const b = own.find(e => e.def.builder), facs = own.filter(e => e.def.factory);
      if (b) {
        // what this builder can start now on this map; items one tier up stay visible as locked goals
        const legal = new Set(sim.legalBuilds(b)), next = b.def.builds.filter(id => { const d = getDef(id, b.f); return d && !/_t[234]$/.test(id) && d.tier === T.tech + 1 && (sim.hasWater || !/water|shore/.test(d.placement)) && (d.placement !== 'vent' || sim.hasVents); });
        const ids = sim.sandbox === team ? [...legal] : [...b.def.builds.filter(id => legal.has(id)), ...next];
        hud.setBuildMenu(ids.map(id => { const d = getDef(id, b.f); return {id, label: d.label, tier: d.tier, cost: d.cost, time: Math.round(d.buildTime / b.def.buildPower), locked: d.tier > T.tech, lockedReason: `Needs tech tier ${d.tier}: upgrade a factory or your commander (U)`, desc: desc(d)}; }), (id, it, o) => { if (!o?.remove) G.input.startPlace(id); });
      } else if (facs.length) {
        const f = facs[0], ids = f.def.produces.filter(id => getDef(id, f.f) && sim.offers(f, id));
        hud.setBuildMenu(ids.map(id => { const d = getDef(id, f.f); const q = facs.reduce((a, x) => a + x.queue.filter(z => z === id).length + (sim.get(x.prod)?.type === id ? 1 : 0), 0);
          return {id, label: d.label, tier: d.tier, cost: d.cost, cat: 'fac', queued: q, time: Math.round(d.buildTime / f.def.buildPower), desc: desc(d)}; }),
          (id, it, o) => { for (const x of facs) o?.remove ? sim.cmd(G.team, {k: 'unmake', id: x.id, unit: id, n: o.shift ? 5 : 1}) : sim.cmd(G.team, {k: 'make', id: x.id, unit: id, n: o?.shift ? 5 : 1}); G.selSig = ''; updateHUD(); });
      } else hud.setBuildMenu([], () => {});
      const can = own.filter(e => e.def.upgradeTo && !e.upgrade && e.built >= 1), up = can[0], upD = up && getDef(up.def.upgradeTo, up.f), upN = can.filter(e => e.type === up.type).length, upping = own.some(e => e.upgrade), upTech = !!upD && upD.tier > T.tech + (up.def.factory || up.def.commander ? 1 : 0);
      const orders = own.some(e => e.def.kind === 'unit') ? ['move', 'attack', ...(own.some(e => e.def.armed) ? ['ground'] : []), ...(own.some(e => e.def.silo) ? ['launch'] : []), ...(own.some(e => e.def.super) ? ['super'] : []), 'patrol', 'guard', 'stop', ...(own.some(e => e.def.air) ? ['land'] : []), ...(own.some(e => e.def.builder) ? ['reclaim', 'repair', 'assist'] : [])] : own.some(e => e.def.factory) ? ['patrol', 'stop'] : own.some(e => e.def.silo) ? ['launch'] : own.some(e => e.def.scan) ? ['scan'] : own.some(e => e.def.armed) ? ['ground', 'stop'] : [];
      const btns = orders.map(id => ({id, label: ORDERS[id][0], key: ORDERS[id][1], title: id === 'super' ? (q => `Super attack: click where to fire. A bolt runs ${Math.round(q.range)} m over the ground, or under water, and burns every enemy in its line. It costs ${q.energyPerShot.toLocaleString('en-US')} energy and never fires by itself`)(own.find(e => e.def.super).def.super) : id === 'scan' ? (q => `Aim the satellite: click a place on the map or minimap. It arrives after ${q.lead} s, keeps its camera there while it flies past and shows everything within ${q.radius} m for ${q.time} s, even under water and behind jammers. ${q.e.toLocaleString('en-US')} energy, ready again after ${q.cool} s`)(own.find(e => e.def.scan).def.scan) : id === 'land' ? 'Land: click a place, water for seaplanes, a repair pad or a carrier' : id === 'ground' ? 'Attack a place: click the map, or drag a line to spread the fire. The guns keep firing there until you press Stop' : id === 'assist' ? 'Assist: follow a builder, factory or site and join its work' : undefined, disabled: id === 'super' && !own.some(e => sim.superReady(e)) || id === 'launch' && !own.some(e => sim.canLaunch(e.id)) || id === 'scan' && !own.some(e => sim.canScan(e)), ...(id === 'patrol' && {active: own.some(e => e.rally?.pts || e.orders[0]?.type === 'patrol'), title: own.some(e => e.def.kind === 'unit') ? 'Patrol: click where to, then more points if you like. Right-click or Enter: done. Pull a point to move it, drag to draw a way' : 'Patrol for new units: click where to, or drag a way. Armed units go there by themselves when they are built. Right-click the map for an ordinary waypoint again'})}));
      const sw = own.filter(e => sim.canSwitch(e)), swOn = sw.filter(e => !e.off).length; if (sw.length) btns.push({id: 'power', label: swOn ? 'Switch off' : 'Switch on', key: ORDERS.power[1], active: swOn > 0, title: `${swOn ? 'Switch off' : 'Switch on'} ${sw.length === 1 ? sw[0].def.label : (swOn || sw.length) + ' buildings'}. Off: no income, no use, no function`});
      const fly = own.filter(e => e.def.air && e.def.kind === 'unit'), stay = fly.some(e => e.stay); if (fly.length) btns.push({id: 'perch', label: stay ? 'Keep circling' : 'Land when idle', icon: stay ? 'circling' : 'perch', key: '', active: !stay, title: stay ? 'These aircraft stay in the air when idle. Click: land when idle' : 'These aircraft land by themselves when idle. Click: keep circling'});
      if (own.filter(e => e.def.kind === 'unit').length > 1) { const k = G.input.formOf(); btns.push({id: 'form', icon: k ? 'form_' + k : 'form', label: k ? G.input.formName(k) : 'Formation', key: ORDERS.form[1], active: !!k, title: 'Formation: off, line, column, wedge, box (Shift steps back). Right-drag on the map sets width and facing. The slowest sets the pace, artillery and anti-air stay behind the front'}); }
      if (upD) btns.unshift({id: 'upgrade', label: `Upgrade to T${upD.tier}`, title: upTech ? `${upD.label} needs tech tier ${upD.tier}: upgrade a factory or your commander first` : `Upgrade ${upN > 1 ? upN + ' × ' : ''}to ${upD.label} (tier ${upD.tier}): ${(upD.cost.m * upN).toLocaleString('en-US')} metal, ${(upD.cost.e * upN).toLocaleString('en-US')} energy.${newIn(up.def, upD)} Builders nearby make it faster`, key: ORDERS.upgrade[1], icon: 'up', disabled: upTech});
      if (upping) { for (let i = btns.length - 1; i >= 0; i--) if (btns[i].id === 'stop') btns.splice(i, 1); btns.push({id: 'stop', label: 'Cancel upgrade', key: ORDERS.stop[1]}); }
      const mine = sel.filter(e => e.team === team && !e.def.commander), doomed = mine.filter(e => e.doom), blds = mine.filter(e => e.def.kind === 'building');
      if (doomed.length && !btns.some(b => b.id === 'stop')) btns.push({id: 'stop', label: 'Stop', key: ORDERS.stop[1]});
      if (blds.length && sim.wreckers(blds[0]).length) { const m = Math.round(blds.reduce((a, e) => a + sim.scrapValue(e), 0)); btns.push({id: 'dismantle', icon: 'reclaim', label: `Dismantle +${m < 1e4 ? m : (m / 1000).toFixed(1) + 'k'}`, key: ORDERS.dismantle[1], active: blds.every(e => e.tear), title: `Dismantle: builders take ${blds.length > 1 ? `these ${blds.length} buildings` : 'it'} apart and return ${m.toLocaleString('en-US')} metal. Within a minute of completion all the metal comes back. The ground can be planned on at once. Press again to stop`}); }
      if (mine.length) { const all = doomed.length === mine.length, bang = mine.some(e => e.def.kind === 'building' && (e.def.deathAoe || e.def.deathBoom)); btns.push({id: 'destroy', icon: 'destroy', label: all ? `Keep (${Math.max(1, Math.ceil(Math.min(...doomed.map(e => e.doom)) - sim.t))})` : 'Destroy', key: ORDERS.destroy[1], active: doomed.length > 0, title: all ? 'Cancel the destruction' : `Destroy: blows up after 3 seconds, no metal back, clear ground. Press again to cancel. Unfinished buildings go at once and are refunded${bang ? '. WARNING: the explosion damages everything near it' : ''}`}); }
      for (const b of btns) if (b.id === G.input.mode) b.active = true; G.btns = btns;
      hud.setOrders(btns, G.pickOrder = id => { if (id === 'stop') { sim.cmd(G.team, {k: 'order', ids: [...G.view.selected], o: {type: 'stop'}}); } else if (id === 'upgrade') upgradeSel(); else if (id === 'power') powerSel(); else if (id === 'form') G.input.nextForm(); else if (id === 'perch') { const l = selection().filter(e => e.team === G.team && e.def.air); sim.cmd(G.team, {k: 'stay', ids: l.map(e => e.id), on: !l.some(e => e.stay)}); G.selSig = ''; updateHUD(); } else if (id === 'destroy') destroySel(); else if (id === 'dismantle') dismantleSel(); else G.input.setMode(id); });
    }
  }
  function desc(d) { const w = d.weapons.filter(x => !x.strategic), note = d.note || (d.silo ? 'Builds a missile, then you pick the target' : ''); return [d.kind === 'unit' ? `${d.domain}, speed ${d.speed}` : `footprint ${d.footprint?.join('×')}`, `${Math.round(d.hp)} hp`, w.length ? `range ${Math.round(d.maxRange)}` : '', d.income?.m ? `+${d.income.m} metal/s` : '', d.income?.e ? `+${d.income.e} energy/s` : '', d.radar ? `radar ${d.radar >= 50000 ? 'map-wide' : d.radar}` : '', d.sonar ? `sonar ${d.sonar >= 50000 ? 'map-wide' : d.sonar}` : '', d.jam ? `hides friends within ${d.jam}` : '', d.shield ? `shield ${d.shield.hp} hp, radius ${d.shield.radius}` : '', d.upkeep?.e ? `uses ${d.upkeep.e} energy/s` : '', d.buildPower ? `build power ${d.buildPower}` : '', note].filter(Boolean).join(' · '); }
  // while placing an energy building: what its neighbours here will give
  function gridText(pl) { const d = getDef(pl.id, G.sim.teams[G.team].faction); if (!d || !isPlant(d)) return ''; const n = G.sim.plants(G.team, pl.x, pl.z, G.sim.fp({yaw: pl.face}, d), null, true); return n ? `Side by side: +${Math.round(n * GRID.per * 100)}% energy` : ''; }
  // aircraft on a pad or carrier
  function deckInfo(e) { const l = aboard(G.sim, e), n = DECK[e.type].n, bad = l.filter(o => o.hp < o.def.hp * .995); return `Aircraft on board ${l.length} / ${n}${bad.length ? ` · repairing ${bad.slice(0, 3).map(o => `${o.def.label} ${Math.round(o.hp / o.def.hp * 100)}%`).join(', ')}` : l.length ? ' · all in order' : ''}`; }
  function info(e) {
    const s = G.sim, d = e.def;
    if (e.built < 1) return `Under construction ${Math.round(e.built * 100)}%`;
    if (e.upgrade) { const u = e.upgrade, t = u.rate > 1e-5 ? (1 - u.p) / u.rate : -1; return `Upgrading to ${getDef(u.to, e.f)?.label || 'the next tier'} · ${Math.floor(u.p * 100)}%${t < 0 ? ` · waiting for ${s.teams[e.team].short || 'resources'}` : t < 5999 ? ' · ' + fmtT(t) + ' left' : ''}`; }
    if (e.off) return d.income.m || d.income.e ? 'Switched off: no output, no use' : 'Switched off: no function, no use';
    if (!s.powered(e)) return 'Starting up';
    if (d.scan) return satText(s, e);
    if (d.silo) return e.launching ? 'Launching' : e.ammo ? `${e.ammo} ready · press L and click a target` : `Building missile ${Math.round(e.ammoP * 100)}%`;
    if (d.antiMissile) return `${e.ammo} interceptors ready${e.ammo < 4 ? `, next ${Math.round(e.ammoP * 100)}%` : ''}`;
    if (d.shield) return (e.shDown > 0 ? `Shield down, ${Math.ceil(e.shDown)} s` : `Shield ${Math.round(e.sh)} / ${d.shield.hp}`) + ' · ' + flow(e);
    if (d.mine) return `${e.charges} mines left`;
    if (d.factory) return e.capped && e.queue.length && !e.prod ? `Unit limit reached (${s.teams[e.team].units}/${s.unitCap}), waits for room` : e.prod ? `Building ${s.get(e.prod)?.def.label || ''} (${e.queue.length} queued)` : e.queue.length ? `${e.queue.length} queued` : 'Idle';
    if (d.extractor) { const v = s.veins(e); return `Yield ${Math.round((e.yieldF ?? 0) * 100)}% · ${flow(e)}${v > 1.004 ? ` · Deep Veins +${Math.round((v - 1) * 100)}%` : ''}`; }
    if (isPlant(d)) return `${flow(e)}${e.gridN ? ` · side by side +${Math.round(e.gridN * GRID.per * 100)}%` : ''}${d.solar || d.wind ? ` · aligned ${Math.round((e.align ?? 0) * 100)}%` : ''}`;
    if (d.converter) return e.on === false ? 'Resting: stored energy is low' : flow(e);
    if (s.canSwitch(e)) return flow(e) + (d.radar ? ` · radar ${d.radar >= 50000 ? 'map-wide' : d.radar}` : d.sonar ? ` · sonar ${d.sonar >= 50000 ? 'map-wide' : d.sonar}` : '');
    const dk = s.isDeck(e) && deckInfo(e); if (dk) return dk;
    const o = e.orders[0]; if (d.air && e.down === 1 && (!o || o.type === 'dock' || o.type === 'land')) return e.dock?.host ? (e.hp < d.hp ? `Being repaired ${Math.round(e.hp / d.hp * 100)}%` : `On the ${s.get(e.dock.host)?.def.label.toLowerCase() || 'deck'}`) : e.dock?.k === 'sea' ? 'On the water' : 'Parked'; if (d.air && !o && e.dock) return 'Landing'; if (o?.type === 'assist') { const t = s.get(o.target), j = o.job && o.job !== o.target ? s.get(o.job) : null; return `Assisting ${t?.def.label || ''}${j && e.nanoOn ? ` · ${j.def.label}` : ''}`; }
    if (!o && d.builder && e.nanoOn && e.help) return `Helping: ${s.get(e.help)?.def.label || ''}`;
    if (o) return {build: `Building ${getDef(o.id, e.f)?.label || ''}`, move: 'Moving', fight: 'Attack-moving', attack: 'Attacking', ground: 'Firing at a place', patrol: 'Patrolling', guard: 'Guarding', reclaim: 'Reclaiming', repair: 'Repairing', land: 'Landing', dock: 'Flying to a repair place'}[o.type] || o.type;
    return d.kind === 'unit' ? 'Idle' : '';
  }
  // current output and use per second: '+2.5 metal, −3 energy'
  const num1 = v => v >= 100 ? Math.round(v).toLocaleString('en-US') : String(+v.toFixed(1));
  function flow(e) { const m = e.fm || 0, en = e.fe || 0, u = e.fu || 0, l = []; if (m || e.def.income.m) l.push(`+${num1(m)} metal`); if (en || e.def.income.e) l.push(`+${num1(en)} energy`); if (u) l.push(`−${num1(u)} energy`); return l.join(', ') || 'no use'; }
  function flowSum(l) { const q = l.filter(e => e.team === G.team && G.sim.canSwitch(e)); if (q.length < 2) return ''; const S = k => q.reduce((a, e) => a + (e[k] || 0), 0), off = q.filter(e => e.off).length; return [S('fm') && `+${num1(S('fm'))} metal`, S('fe') && `+${num1(S('fe'))} energy`, S('fu') && `−${num1(S('fu'))} energy`, off && `${off} off`].filter(Boolean).join(', '); }
  // a gun that unfolds or needs energy for its shot: what it is waiting for
  const newIn = (a, b) => { const l = (b.produces || []).filter(i => !(a.produces || []).includes(i)).map(i => getDef(i, b.f || G.sim.teams[G.team].faction)?.label).filter(Boolean); return l.length ? ` New units: ${l.join(', ')}.` : ''; }; // what an upgrade adds
  function gunState(e) {
    const d = e.def; if (e.team !== G.team || e.built < 1 || e.upgrade || e.off || !d.armed) return ''; const E = Math.max(0, ...d.weapons.map(w => w.energyPerShot || 0));
    return [d.unfold && ((e.unf || 0) >= 1 ? 'Unfolded' : e.unf > 0 && !e.goal ? `Unfolding ${Math.floor(e.unf * 100)}%` : 'Folded: stop to unfold'), E && G.sim.teams[G.team].e < E && !d.commander && (Math.max(0, ...(e.chg || [])) > 0 ? `Charging ${Math.min(99, Math.floor(Math.max(...e.chg) / E * 100))}%` : 'Low energy: shots wait'), E >= 1000 && `${E.toLocaleString('en-US')} energy per shot`].filter(Boolean).join(' · ');
  }
  // faction bonus that is active on this unit right now
  function bonus(e) {
    const s = G.sim, n = id => getPerk(e.f, id)?.name; if (e.built < 1 || e.upgrade) return '';
    if (e.def.kind === 'building') return e.mend > s.t - 1 ? n('masonry') : e.scrapT > s.t - 1 ? `Recycling ${Math.round(e.scrap * 100)}%` : '';
    return [s.braced(e) && [n('dug_in'), e.def.armed && n('steady_aim')].filter(Boolean).join(' + '), s.boosted(e) > 1 && n('skimmers'), s.slipping(e) && n('slipstream'), s.ambushReady(e) && n('first_blood') + ' ready'].filter(Boolean).join(' · ');
  }
  // ---------- minimap ----------
  function minimap(sim, view, input, worldRaw) {
    const N = 128, base = document.createElement('canvas'); base.width = base.height = N; const bx = base.getContext('2d'), img = bx.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = sim.w.x0 + (i + .5) / N * sim.w.size, z = sim.w.z0 + (j + .5) / N * sim.w.size, h = sim.ground(x, z), k = (j * N + i) * 4;
      const raw = worldRaw?.colorAt?.(x, z), c = raw ? (Math.max(...raw) <= 1 ? raw.map(q => q * 255) : raw) : h < 0 ? [40 + h * 2, 110 + h * 3, 170 + h * 2] : h < 2 ? [200, 190, 140] : [70 + h * 2.2, 130 + h * 1.2, 60 + h * 1.5];
      img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
    }
    bx.putImageData(img, 0, 0);
    const fog = document.createElement('canvas'); fog.width = fog.height = sim.fogN; const fx = fog.getContext('2d'), fimg = fx.createImageData(sim.fogN, sim.fogN); let fogT = 0;
    return (c, w, h, t) => {
      if (!G) return;
      c.imageSmoothingEnabled = true; c.drawImage(base, 0, 0, w, h);
      if (!view.reveal && t - fogT > .5) { fogT = t; const T = sim.teams[G.team]; for (let i = 0; i < T.seen.length; i++) fimg.data[i * 4 + 3] = T.vis[i] ? 0 : T.seen[i] ? 110 : 230; fx.putImageData(fimg, 0, 0); }
      if (!view.reveal) c.drawImage(fog, 0, 0, w, h);
      const sx = w / sim.w.size, sz = h / sim.w.size;
      for (const n of sim.w.nodes || []) { c.fillStyle = '#9fe8ff88'; c.fillRect((n.x - sim.w.x0) * sx - 1, (n.z - sim.w.z0) * sz - 1, 2, 2); }
      for (const e of sim.list) {
        if (!e.alive) continue; const v = view.vis(e); if (!v) continue;
        const x = (e.x - sim.w.x0) * sx, y = (e.z - sim.w.z0) * sz, r = e.def.kind === 'building' ? Math.max(2, e.def.size * sx * .9) : e.def.commander ? 3.5 : 2;
        c.fillStyle = v === 1 ? '#ffffffaa' : view.selected.has(e.id) ? '#ffffff' : e.off && e.team === G.team ? '#8791a0' : paint.bright(e.team);
        if (e.def.kind === 'building') c.fillRect(x - r / 2, y - r / 2, r, r); else { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
      }
      // reach of the selection and of a building that is being placed: weapons, radar, sonar, shields. One colour each; the circles of a group melt into one area
      { const kinds = new Map(), put = (d, x, z, mul) => { for (const [R, col, n, dash] of view.reach(d, mul)) if (n !== 'minimum') { const k = n === 'steady range' ? 'range' : n; let q = kinds.get(k); if (!q) kinds.set(k, q = {col: col.slice(0, 7), dash, l: []}); q.l.push([(x - sim.w.x0) * sx, (z - sim.w.z0) * sz, R * sx]); } }; let n = 0;
        for (const id of view.selected) { const e = view.now(sim.get(id)); if (!e?.alive || e.built < 1 || !view.vis(e) || ++n > 60) continue; put(e.def, e.x, e.z, e.def.weapons.length ? sim.rangeMul(e, e.def.weapons[0]) : 1); }
        const p = input.place; if (p?.def && Number.isFinite(p.x)) put(p.def, p.x, p.z, 1);
        for (const q of kinds.values()) { c.beginPath(); for (const [x, y, r] of q.l) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } c.fillStyle = q.col + '1c'; c.fill(); if (q.l.length <= 8) { c.strokeStyle = '#000000b0'; c.lineWidth = Math.max(1, w / 220) * 3; c.stroke(); } c.strokeStyle = q.col + (q.l.length > 8 ? '55' : 'e0'); c.lineWidth = Math.max(1, w / 220) * (q.l.length > 8 ? .8 : 1.2); c.setLineDash((q.dash || []).map(v => v * .5)); c.stroke(); c.setLineDash([]); } }
      view.sats.mini(c, x => (x - sim.w.x0) * sx, z => (z - sim.w.z0) * sz, sx, Math.max(1, w / 220), view.selected);
      // upgrades: a double chevron in a dark ring, drawn over everything else
      for (const e of sim.list) if (e.alive && e.upgrade && view.vis(e) === 2) { const x = (e.x - sim.w.x0) * sx, y = (e.z - sim.w.z0) * sz, k = 5 + .8 * Math.sin(t * 5); c.fillStyle = '#1a1028e6'; c.beginPath(); c.arc(x, y, k + 2, 0, 7); c.fill(); c.strokeStyle = paint.bright(e.team); c.lineWidth = 1; c.stroke(); view.chevrons(x, y, k * .55, '#ffe28a', 1.6, c); }
      for (const p of view.pings) { const k = (view.time - p.t) / 1.2 % 1; if (view.time - p.t > 3.6) continue; c.globalAlpha = 1 - k; c.strokeStyle = '#ff5050'; c.lineWidth = 1.5; c.beginPath(); c.arc((p.x - sim.w.x0) * sx, (p.z - sim.w.z0) * sz, 2 + k * 7, 0, 7); c.stroke(); c.globalAlpha = 1; }
      for (const q of sim.strikes) if (view.showStrike(q)) { c.strokeStyle = '#ff7a60'; c.lineWidth = 1; c.beginPath(); c.arc((q.x - sim.w.x0) * sx, (q.z - sim.w.z0) * sz, q.aoe * sx, 0, 7); c.stroke(); }
      // where the selection goes: orders of units, waypoints of factories, and a ring where an order was just given
      { const X = x => (x - sim.w.x0) * sx, Z = z => (z - sim.w.z0) * sz, col = {fight: '#ff9d5c', attack: '#ff6a5a', ground: '#ff6a5a', build: '#ffd95a'}, ends = new Map(), u = Math.max(1, w / 220); let n = 0; c.lineWidth = u;
        for (const id of view.selected) {
          const e = view.now(sim.get(id)); if (!e || e.team !== G.team || n > 60) continue; const f = e.def.factory && e.rally && !e.rally.pts, l = f ? [...(e.rally.via || []), {x: e.rally.x, z: e.rally.z}] : e.orders.filter(o => o.type !== 'patrol' && !o.exit).slice(0, 12); if (!l.length) continue; n++;
          let x = X(e.x), y = Z(e.z); for (const o of l) { const q = o.x != null ? o : sim.get(o.target); if (!q || (q.team !== undefined && !view.vis(q))) break; const p = X(q.x), r = Z(q.z), k = f ? '#ffd24a' : col[o.type] || '#7dff8a'; c.strokeStyle = k; c.globalAlpha = f ? .95 : .55; c.beginPath(); c.moveTo(x, y); c.lineTo(p, r); c.stroke(); x = p; y = r; ends.set(`${p / 4 | 0},${r / 4 | 0}`, [p, r, k, f]); }
        }
        c.globalAlpha = 1; for (const [x, y, k, f] of ends.values()) { c.fillStyle = k; c.strokeStyle = '#0b0f15'; c.beginPath(); if (f) { c.moveTo(x, y); c.lineTo(x, y - 9 * u); c.lineTo(x + 6 * u, y - 6.5 * u); c.lineTo(x, y - 4 * u); c.stroke(); c.fill(); } c.beginPath(); c.arc(x, y, 2 * u, 0, 7); c.stroke(); c.fill(); }
        for (const q of G.flashes) { c.globalAlpha = 1 - q.t / .6; c.strokeStyle = q.c; c.lineWidth = 1.5 * u; c.beginPath(); c.arc(X(q.x), Z(q.z), (3 + q.t * 14) * u, 0, 7); c.stroke(); } c.globalAlpha = 1; }
      // patrol routes of the selection
      for (const {pts, loop} of input.routes()) { c.strokeStyle = '#78e1ff'; c.lineWidth = 1.5; c.beginPath(); pts.forEach((p, k) => c[k ? 'lineTo' : 'moveTo']((p.x - sim.w.x0) * sx, (p.z - sim.w.z0) * sz)); if (loop) c.closePath(); c.stroke(); c.fillStyle = '#78e1ff'; for (const p of pts) c.fillRect((p.x - sim.w.x0) * sx - 1.5, (p.z - sim.w.z0) * sz - 1.5, 3, 3); }
      // camera view outline: an even rectangle around what the screen shows; it only turns when the player turns the camera
      const cm = view.camera, o = new THREE.Vector3().setFromMatrixPosition(cm.matrixWorld), /* not .position: a shake moves that first, and the frame jumped to half its width */ yw = input.cam.yaw, R = [Math.cos(yw), -Math.sin(yw)], F = [-Math.sin(yw), -Math.cos(yw)], far = input.cam.dist * 1.6 + 60;
      const hit = (a, b) => { const v = new THREE.Vector3(a, b, .5).unproject(cm).sub(o), h = Math.hypot(v.x, v.z) || 1, k = v.y < 0 ? -o.y / v.y : 1e9; const m = Math.min(k, (far + o.y) / h); return [o.x + v.x * m - input.cam.x, o.z + v.z * m - input.cam.z]; };
      const along = (p, d) => p[0] * d[0] + p[1] * d[1], hw = Math.abs(along(hit(1, 0), R) - along(hit(-1, 0), R)) / 2, f1 = Math.min(far, along(hit(0, 1), F)), f0 = along(hit(0, -1), F);
      c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); [[-hw, f1], [hw, f1], [hw, f0], [-hw, f0]].forEach(([r, f], i) => { const x = (input.cam.x + R[0] * r + F[0] * f - sim.w.x0) * sx, y = (input.cam.z + R[1] * r + F[1] * f - sim.w.z0) * sz; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.fillStyle = 'rgba(255,255,255,.09)'; c.fill(); c.stroke();
    };
  }

  // ---------- per-frame ----------
  function stepSim(n) {
    for (let i = 0; i < n && (!G.sim.over || G.sim.free); i++) { if (!G.sleep) for (const a of G.ais) a.update(STEP); G.sim.step(STEP); }
  }
  function frame(dt, t) {
    if (!G) { renderer.setClearColor(0x0a0f15); renderer.clear(); return; } if (!G.input) return;
    if (G.cover) { dt = 0; if (document.hidden) G.shown(); }
    const {sim, view, input, wl} = G;
    view.rate = G.paused ? 0 : G.speed;
    if (G.net) { const v = G.speed; G.net.step(); if (G.speed !== v) markSpeed(); } else if (!G.paused && !G.cover) {
      G.acc += dt * G.speed; let n = 0; const t0 = performance.now(); // a slow computer gets a slower game, not a frozen picture
      const room = Math.max(12, 30 - (G.drawMs || 0)); while (G.acc >= STEP && n < 12 && (!n || performance.now() - t0 < room)) { stepSim(1); G.acc -= STEP; n++; } // steps may take what the picture leaves of about 33 ms
      if (G.acc >= STEP) G.acc = STEP * .999; // what was not done is dropped: the clock goes slower for a moment
    }
    const drawAt = performance.now(); G.audio?.update(dt, {x: input.cam.x, z: input.cam.z, dist: input.cam.dist, yaw: input.cam.yaw, speed: G.speed, paused: G.paused}); if (G.spdSnd) { G.spdSnd = false; G.audio?.ui('speed'); } // after update(): its pitch follows the speed
    let ev = sim.events; sim.events = []; if (G.net) ev = ev.filter(q => q.k !== 'over'); view.events(ev, false); if (G.audio) for (const q of ev) G.audio.event(q);
    input.update(dt);
    // day / night lighting on the map's sun
    const sun = wl.render.sun, hemi = wl.render.hemi; if (sun) sun.intensity = G.sunI; if (hemi) hemi.intensity = G.hemiI;
    wl.render.update?.(dt, t, new THREE.Vector3(input.cam.x, 0, input.cam.z)); (wl.render.raw || wl.render).setDay?.(sim.env.sunElev, sim.env.sunAz); // one smooth curve for sun, moon, sky, water: daylight() in map_shaders.js
    view.focus = new THREE.Vector3(input.cam.x, 0, input.cam.z); view.fxRange = Math.max(350, input.cam.dist * 2.2);
    view.frame(dt, Math.min(1, G.acc / STEP)); input.hint.update(); // after the poses of this picture: cursor and highlight say what a click on it hits
    // effects run on game time, so shells land when the damage happens at every speed
    if (G.fx) { const total = G.paused ? 0 : dt * G.speed; if (G.fx.advance) G.fx.advance(total); else G.fx.update(total); }
    snd.setEar?.(view.focus.clone().setY(input.cam.dist * .4), new THREE.Vector3(Math.cos(input.cam.yaw), 0, -Math.sin(input.cam.yaw)));
    // ground flashes for orders
    const strikeW = input.mode === 'launch' ? selection().map(e => sim.strikeWeapon(e)).find(Boolean) : null, gp = strikeW ? input.pick(input.mouse.x, input.mouse.y) : null;
    const scanW = input.mode === 'scan' ? selection().find(e => e.def.scan)?.def.scan : null, sp = scanW ? input.pick(input.mouse.x, input.mouse.y) : null;
    const supE = input.mode === 'super' ? selection().find(e => e.def.super && e.team === G.team) : null, up = supE ? input.pick(input.mouse.x, input.mouse.y) : null;
    view.drawOverlay({sup: supE && {e: supE, at: up}, scan: sp ? {x: sp.x, z: sp.z, r: scanW.radius} : null, box: input.box, mode: input.mode, place: input.place, nodes: input.spots(), wall: input.wall, hint: input.hint, strike: gp ? {x: gp.x, z: gp.z, aoe: strikeW.aoe, why: input.strikeWhy(gp.x, gp.z)} : null, cursorText: input.place ? input.placeText() ?? (input.place.ok ? (input.place.yieldF != null && getDef(input.place.id, sim.teams[G.team].faction)?.extractor ? `Yield ${Math.round(input.place.yieldF * 100)}%` : gridText(input.place)) : input.place.reason) : '', mx: input.mouse.x * ov.width / Math.max(1, ov.clientWidth), my: input.mouse.y * ov.height / Math.max(1, ov.clientHeight)});
    drawFlashes(dt); G.net?.names(ov.getContext('2d'), camera);
    const off = G.fx?.shakeOffset?.(); if (off) camera.position.add(off);
    thinShadow(camera); renderer.render(scene, camera); if (off) camera.position.sub(off); if (G.cover && !--G.cover) G.shown();
    G.drawMs = (G.drawMs || 0) * .9 + (performance.now() - drawAt) * .1;
    if ((G.hudT -= dt) <= 0) { G.hudT = .25; updateHUD(); const h = `${fmtT(sim.t)}<i>|</i>${sim.teams[G.team].units}<span>/${sim.unitCap} units</span>${G.auto ? '<i>|</i><span>autoplay</span>' : ''}`; if (tag.innerHTML !== h && tag.dataset.h !== h) { tag.dataset.h = h; tag.innerHTML = h; } }
    if ((G.sideT = (G.sideT || 0) - dt) <= 0) { G.sideT = .5; sidePanel(); G.net?.slow(); if (!G.net && !G.over && !G.free && !G.auto && !sim.teams[G.team].alive) { if (!sim.teams.some(t => t.alive && t.side === sim.teams[G.team].side)) gameOver(sim.teams.find(t => t.alive)?.i ?? -1); else if (!G.fell) { G.fell = true; hud.message('Your commander is lost. Your friends fight on', 'bad'); } } /* the others may still fight each other */ if (!G.net && !G.over && !G.free && sim.t > G.saveAt) { G.saveAt = sim.t + 300; saveMatch(`Automatic save, ${G.wl.meta?.name || cfg.map}`, true); } }
    strikeAlerts();
    if ((G.warmT -= dt) <= 0) { G.warmT = .8; while (G.warm.length) { const [id, f] = G.warm.shift(); if (!G.bank.protos.has(id + '|' + f)) { G.bank.proto(id, f); break; } if (f === G.sim.teams[G.team].faction && !G.bank.proto(id, f).flat) { G.view.blds.warm(id, f); break; } } }
    ease(dt);
    G.frames++; G.fpsT += dt; if (G.fpsT > 1) { G.fps = G.frames / G.fpsT; G.frames = 0; G.fpsT = 0; }
  }
  const MODE_TIP = {super: 'Super attack: left-click the target, the commander walks into range and fires once · right-click cancels', scan: 'Aim the satellite: left-click the place to look at, also on the minimap · right-click cancels', ground: 'Attack a place: left-click it, or drag a line to spread the fire · Stop (X) ends it · right-click cancels', place: 'Left-click to build · drag for a row · Shift places more · R rotates · right-click or Esc cancels', block: 'Click for one · hold for a growing block · drag to fill an area · Shift places more · right-click a planned one to remove it · Esc cancels', wall: 'Drag to place a line of walls · right-click or Esc cancels', move: 'Move: left-click a point · right-click cancels', attack: 'Attack: left-click an enemy or the ground · right-click cancels', patrol: 'Patrol: every click adds a point, the units start at once · pull a point to move it · right-click or Enter: done', guard: 'Guard: left-click a friendly unit · right-click cancels', assist: 'Assist: left-click a builder, factory or building site · right-click cancels', reclaim: 'Reclaim: left-click trees, wrecks or own buildings · right-click cancels', repair: 'Repair: left-click a friendly unit or building · right-click cancels', launch: 'Launch: left-click the target · right-click cancels', land: 'Land: left-click a place, a repair pad or a carrier · right-click cancels'};
  function sidePanel() {
    // the side bar starts right below whatever the current style has in that corner
    { const s = root.dataset.hud, q = {classic: '.d-top', modern: '.d-tr'}[s], d = q && hudRoot.querySelector(q); if (!q) { if (G.sideY) { G.sideY = 0; side.style.top = ''; } } else if (d) { const y = Math.round(d.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 12); if (y > 0 && y !== G.sideY) { G.sideY = y; side.style.top = y + 'px'; } } }
    const {sim, input} = G, n = input.idleBuilders().length; idleB.hidden = !n || G.auto; { const t = `${n} idle builder${n > 1 ? 's' : ''} (${GLOBAL.idle[1]})`; if (idleB.title !== t) { idleB.title = t; idleB.setAttribute('aria-label', t); idleB.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14.4 4.2 12 6.6 9.9 6.1 9.4 4l2.4-2.4a4 4 0 0 0-5.2 5L1.4 11.800a1.900 1.900 0 0 0 2.800 2.800l5.200-5.200a4 4 0 0 0 5-5.200z" fill="currentColor"/></svg>${n}`; } } updateHints();
    // dim the map's own markers where a node or vent is taken
    const raw = G.wl.render.raw; if (!raw?.setNodeUsed) return; const B = sim.list.filter(e => e.alive && (e.def.placement === 'node' || e.def.placement === 'vent') && sim.knows(G.team, e)), on = p => B.some(e => Math.abs(e.x - p.x) < 5 && Math.abs(e.z - p.z) < 5), used = G.used ||= new Map();
    sim.w.nodes.forEach((p, i) => { const u = on(p); if (used.get('n' + i) !== u) { used.set('n' + i, u); raw.setNodeUsed(i, u); } }); (sim.w.vents || []).forEach((p, i) => { const u = on(p); if (used.get('v' + i) !== u) { used.set('v' + i, u); raw.setVentUsed?.(i, u); } });
  }
  // mode tip and countdown banners for strategic missiles, driven by game time
  function strikeAlerts() {
    const {sim, hud, input} = G, L = G.alerts ||= new Map(), m = input.place ? (input.place.def?.wall ? 'wall' : input.blocky(input.place.def) ? 'block' : 'place') : input.mode || ''; tip.hidden = !m; if (tip.dataset.m !== m) { tip.dataset.m = m; tip.textContent = MODE_TIP[m] || ''; }
    // missiles in the top bar: every strike that is under way, or else our own missile in production
    if (hud.setStrikes && (sim.strikes.length || G.strkOn || sim.t - (G.strkT ?? -9) > .5)) { G.strkT = sim.t; const silos = []; for (const e of sim.list) if (e.alive && e.team === G.team && e.def.silo && e.built >= 1) { const w = sim.strikeWeapon(e); if (w) silos.push({id: e.id, f: sim.teams[e.team].faction, doom: !!w.doomsday, ready: e.ammo >= 1, off: !!e.noStock, build: e.ammo >= 1 ? 1 : Math.max(0, Math.min(1, e.ammoP || 0))}); } silos.sort((a, b) => b.ready - a.ready || b.build - a.build);
      hud.setStrikes({t: sim.t, silos, strikes: sim.strikes.map(q => ({id: q.id, doom: !!q.doom, own: sim.ally(q.team, G.team), f: sim.teams[q.team].faction, who: sim.side(q.team), t0: q.t0, lift: q.lift, hit: q.hit, ints: q.ints?.length || 0}))}); if (sim.strikes.length) G.strkOn = performance.now(); else if (G.strkOn && performance.now() - G.strkOn > 3000) G.strkOn = 0; }
  }
  function drawFlashes(dt) {
    const c = ov.getContext('2d'), v = new THREE.Vector3();
    G.flashes = G.flashes.filter(f => (f.t += dt) < .6);
    for (const f of G.flashes) { v.set(f.x, Math.max(0, G.sim.ground(f.x, f.z)), f.z).project(camera); const x = (v.x * .5 + .5) * ov.width, y = (-v.y * .5 + .5) * ov.height; c.strokeStyle = f.c; c.lineWidth = 2; c.globalAlpha = 1 - f.t / .6; c.beginPath(); c.ellipse(x, y, 6 + f.t * 30, (6 + f.t * 30) * .5, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
  }

  const api = {
    start: o => start(o), stop: () => stop(), stopQuiet: () => stop(true), config: () => ({...cfg}), maps: () => MAPLIST.map(m => m.id), styles: () => STYLES.map(s => s.id),
    sim: () => G?.sim, view: () => G?.view, input: () => G?.input,
    setStyle: id => { cfg.hud = id; saveCfg(); if (!G) renderSetup(); }, // chosen on the page "Interface styles"
    hudStyle: id => { if (G && G.hud.setStyle) { G.hud.setStyle(id); cfg.hud = id; root.dataset.hud = id; updateHUD(true); } },
    debug: () => G ? {...G.sim.stats(), fps: +G.fps.toFixed(1), speed: G.speed, protos: G.bank.protos.size, fallbackModels: [...G.bank.protos.values()].filter(p => p.src === 'fallback').map(p => p.key), fx: G.fx?.stats?.(), map: G.wl.meta?.id, economy: ecoReady() ? 'economy.js' : 'fallback'} : {running: false},
    lobby: () => LB, net: () => G?.net, save: saveMatch, load: id => loadMatch(id), saves: () => store.list(),
    fast: n => { if (!G || G.net) return null; const steps = Math.round(n / STEP); stepSim(steps); const ev = G.sim.events; G.sim.events = []; G.view.events(ev, true); updateHUD(true); return api.debug(); },
    camera: (x, z, dist) => { if (G) { if (x != null) G.input.jump(x, z); if (dist) G.input.cam.dist = dist; } },
    focusFight: () => { if (!G) return; const s = G.sim; const shooters = s.list.filter(e => e.alive && e.def.kind === 'unit' && e.wt?.some(Boolean)); const e = shooters[0] || s.list.find(x => x.alive && x.team === 1) || s.list[0]; if (e) { G.input.jump(e.x, e.z); G.input.cam.dist = 200; } return e?.type; },
    select: ids => G?.input.setSelection(ids), pause: v => setPause(v)
  };
  return {
    api,
    show() { shown = true; inMenu(); pixels(); if (G) { G.input.active = true; full(true); } else if (!demo) { paint.match(['a', 'v']); renderSetup(); } },
    hide() { shown = false; inMenu(); pixels(); if (G) { G.input.active = false; if (demo) stop(true); else if (!G.net) setPause(true); } full(false); },
    resize(w, h) {
      W = w; H = h; camera.aspect = w / h; camera.updateProjectionMatrix();
      const d = Math.min(2, devicePixelRatio || 1); ov.width = Math.round(w * d); ov.height = Math.round(h * d);
    },
    frame
  };
}
