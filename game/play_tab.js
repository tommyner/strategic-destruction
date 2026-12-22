// Playtest tab: setup screen -> a full skirmish vs the AI (or AI vs AI with autoplay).
// Modules: play_sim (rules), play_ai, play_input, play_render, play_models, play_world, play_data. Other agents' modules
// (economy.js, maps.js, hud.js, fx.js, catalogs) are loaded dynamically, with small fallbacks if one is missing.
import * as THREE from 'three';
import {Sim, STEP} from './play_sim.js';
import {AI, DIFFICULTY} from './play_ai.js';
import {Input} from './play_input.js';
import {View} from './play_render.js';
import {ModelBank} from './play_models.js';
import {loadWorld, FALLBACK_MAPS} from './play_world.js';
import {getDef, setEconomy, clearDefCache, ecoReady} from './play_data.js';

const tryImport = async p => { try { return await import(p); } catch (e) { console.warn('playtest: could not load', p, e); return null; } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const FACTIONS = {a: {name: 'Aegis Union', col: '#4f7fc4', tag: 'Tough, long range, slower'}, v: {name: 'Vex Collective', col: '#c63c3c', tag: 'Fast, agile, cheaper'}};
const MODES = {commander: 'Commander kill — lose your commander, lose the game', annihilation: 'Last base standing — destroy everything'};

const CSS = `
body.play-full #panel{display:none}body.play-full #view,body.play-full #overlays,body.play-full #pages,body.play-full #load{left:0!important}
.pl-root{position:absolute;inset:0;pointer-events:none!important;font:14px/1.4 "Segoe UI",system-ui,sans-serif;color:#e2eaf2}
.pl-root canvas.pl-ov{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.pl-hud{position:absolute;inset:0;pointer-events:none}
.pl-setup{position:absolute;inset:0;pointer-events:auto;overflow:auto;background:radial-gradient(ellipse at 30% 20%,#1d2b3a,#0a0f15 70%);display:grid;place-items:center;padding:20px}
.pl-card{width:min(980px,100%);background:#101820ee;border:1px solid #2a3a4b;border-radius:12px;padding:22px 24px;box-shadow:0 20px 60px #0008}
.pl-card h2{margin:0 0 4px;font-size:22px}.pl-card>p{margin:0 0 16px;color:#8ea0b2}
.pl-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}@media(max-width:760px){.pl-grid{grid-template-columns:1fr}}
.pl-card h3{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8ea0b2;margin:0 0 8px}
.pl-fac{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pl-opt{font:inherit;color:inherit;text-align:left;background:#0b1118;border:1px solid #2a3a4b;border-radius:8px;padding:10px 12px;cursor:pointer;min-height:44px}
.pl-opt b{display:block}.pl-opt span{display:block;font-size:12px;color:#8ea0b2}.pl-opt.on{border-color:#ffcf5a;background:#221f12}
.pl-opt:focus-visible,.pl-start:focus-visible,.pl-btn:focus-visible{outline:2px solid #5fb0ff}
.pl-maps{display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:262px;overflow:auto;padding-right:4px}
.pl-row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.pl-row .pl-opt{flex:1 1 120px}
.pl-check{display:flex;gap:8px;align-items:center;margin:6px 0;color:#c9d6e2}.pl-check input{width:18px;height:18px}
.pl-start{font:inherit;font-weight:700;font-size:16px;color:#14161b;background:#ffcf5a;border:0;border-radius:8px;padding:12px 28px;cursor:pointer;margin-top:10px;min-height:44px}
.pl-start:disabled{opacity:.5;cursor:wait}
.pl-blurb{font-size:12px;color:#8ea0b2;min-height:34px;margin-top:6px}
.pl-modal{position:absolute;inset:0;display:grid;place-items:center;background:#000a;pointer-events:auto;z-index:20}
.pl-modal .pl-card{width:min(460px,92%);text-align:center}
.pl-btn{font:inherit;color:#e2eaf2;background:#17212c;border:1px solid #2a3a4b;border-radius:8px;padding:10px 16px;cursor:pointer;margin:4px;min-height:44px}
.pl-btn.pri{background:#ffcf5a;color:#14161b;border-color:#ffcf5a;font-weight:700}
.pl-stats{display:grid;grid-template-columns:auto 1fr 1fr;gap:4px 14px;text-align:left;margin:12px 0;font-size:13px}
.pl-tag{position:absolute;right:10px;bottom:10px;background:#0c1117cc;border:1px solid #2a3a4b;border-radius:6px;padding:4px 10px;font-size:12px;pointer-events:none;z-index:6;white-space:nowrap}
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
  const {renderer, panel, overlay, snd} = ctx;
  if (!document.getElementById('pl-css')) { const st = document.createElement('style'); st.id = 'pl-css'; st.textContent = CSS; document.head.appendChild(st); }
  const [eco, maps, hudM, fxM, uc, sc] = await Promise.all(['./economy.js', './maps.js', './hud.js', './fx.js', './units_catalog.js', './structures_catalog.js'].map(tryImport));
  setEconomy(eco); clearDefCache();
  const MAPLIST = [...(maps?.MAPS || []), ...FALLBACK_MAPS];
  const STYLES = hudM?.STYLES?.length ? hudM.STYLES : [{id: 'basic', name: 'Basic', blurb: 'Fallback HUD'}];
  const cfg = {faction: 'a', map: MAPLIST[0]?.id, hud: STYLES[0].id, difficulty: 'normal', mode: 'commander', autoplay: false, reveal: false};

  panel.innerHTML = `<h2>Playtest</h2><p style="color:#8ea0b2;margin:0 2px 10px">A small skirmish against the AI to try the economy, building and combat rules.</p>
    <h3>Camera</h3><ul style="margin:0 0 8px;padding-left:18px;font-size:13px">
    <li>Arrows / W D (and A S with nothing selected), screen edges: pan</li><li>Mouse wheel: zoom · Q / E: rotate · middle-drag: tilt and turn</li><li>Click the minimap to jump · H: find commander</li></ul>
    <h3>Units</h3><ul style="margin:0 0 8px;padding-left:18px;font-size:13px">
    <li>Click, drag a box, Shift adds, double-click selects that type</li><li>Ctrl+1–9 sets a group, 1–9 recalls (twice to jump)</li>
    <li>Right-click: move / attack / repair / reclaim (Shift queues)</li><li>A attack-move · S stop · P patrol · G guard · R reclaim · M move · U upgrade</li></ul>
    <h3>Building</h3><ul style="margin:0 0 8px;padding-left:18px;font-size:13px">
    <li>Select a builder, pick from the build menu, left-click to place (Shift for more, [ ] rotate)</li>
    <li>Factory selected: left-click a unit to queue, right-click to remove, right-click the map for a rally point</li></ul>
    <h3>Game</h3><ul style="margin:0;padding-left:18px;font-size:13px"><li>Esc: pause menu · + / −: game speed</li></ul>
    <p style="color:#8ea0b2;font-size:12px;margin-top:12px">Modules: economy ${ecoReady() ? 'loaded' : 'fallback'}, maps ${maps?.MAPS?.length ? maps.MAPS.length + ' loaded' : 'fallback'}, HUD ${hudM ? 'loaded' : 'fallback'}, effects ${fxM ? 'loaded' : 'missing'}.</p>`;

  const root = document.createElement('div'); root.className = 'pl-root'; overlay.appendChild(root);
  const ov = document.createElement('canvas'); ov.className = 'pl-ov'; root.appendChild(ov);
  const hudRoot = document.createElement('div'); hudRoot.className = 'pl-hud'; root.appendChild(hudRoot);
  const tag = document.createElement('div'); tag.className = 'pl-tag'; tag.hidden = true; root.appendChild(tag);
  const setupEl = document.createElement('div'); setupEl.className = 'pl-setup'; root.appendChild(setupEl);
  let modal = null;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 1, 4000);
  let G = null, shown = false, W = 1, H = 1;

  // ---------- setup screen ----------
  function renderSetup() {
    const m = MAPLIST.find(x => x.id === cfg.map) || MAPLIST[0], st = STYLES.find(s => s.id === cfg.hud) || STYLES[0];
    setupEl.innerHTML = `<div class="pl-card" role="dialog" aria-label="Skirmish setup"><h2>Skirmish setup</h2><p>Pick a side, a map and an interface style, then start. One AI opponent.</p>
      <div class="pl-grid"><div>
        <h3>Your faction</h3><div class="pl-fac">${Object.entries(FACTIONS).map(([k, f]) => `<button class="pl-opt ${cfg.faction === k ? 'on' : ''}" data-k="faction" data-v="${k}" style="border-left:4px solid ${f.col}"><b>${f.name}</b><span>${f.tag}</span></button>`).join('')}</div>
        <h3 style="margin-top:14px">AI difficulty</h3><div class="pl-row">${Object.entries(DIFFICULTY).map(([k, d]) => `<button class="pl-opt ${cfg.difficulty === k ? 'on' : ''}" data-k="difficulty" data-v="${k}"><b>${d.label}</b><span>${Math.round(d.bonus * 100)}% income</span></button>`).join('')}</div>
        <h3>Game mode</h3><div class="pl-row">${Object.entries(MODES).map(([k, d]) => `<button class="pl-opt ${cfg.mode === k ? 'on' : ''}" data-k="mode" data-v="${k}"><b>${k === 'commander' ? 'Commander kill' : 'Last base standing'}</b><span>${esc(d.split('— ')[1])}</span></button>`).join('')}</div>
        <h3>Interface style</h3><div class="pl-row">${STYLES.map(s => `<button class="pl-opt ${cfg.hud === s.id ? 'on' : ''}" data-k="hud" data-v="${esc(s.id)}"><b>${esc(s.name)}</b></button>`).join('')}</div>
        <div class="pl-blurb">${esc(st.blurb || '')}</div>
      </div><div>
        <h3>Map</h3><div class="pl-maps">${MAPLIST.map(x => `<button class="pl-opt ${cfg.map === x.id ? 'on' : ''}" data-k="map" data-v="${esc(x.id)}"><b>${esc(x.name)}</b><span>${esc(x.biome || '')} · ${x.size}m · metal: ${esc(x.metal)}</span></button>`).join('')}</div>
        <div class="pl-blurb">${esc(m?.blurb || '')}</div>
        <label class="pl-check"><input type="checkbox" data-c="autoplay" ${cfg.autoplay ? 'checked' : ''}> Autoplay: an AI plays your side too (watch AI vs AI)</label>
        <label class="pl-check"><input type="checkbox" data-c="reveal" ${cfg.reveal ? 'checked' : ''}> Reveal the map (no fog of war)</label>
        <button class="pl-start">Start game</button>
      </div></div></div>`;
  }
  setupEl.addEventListener('click', e => {
    const b = e.target.closest('.pl-opt'); if (b) { cfg[b.dataset.k] = b.dataset.v; renderSetup(); return; }
    if (e.target.closest('.pl-start')) { snd.init?.(); start({...cfg}); }
  });
  setupEl.addEventListener('change', e => { const c = e.target.dataset.c; if (c) cfg[c] = e.target.checked; });
  renderSetup();

  // ---------- game ----------
  async function start(o = {}) {
    Object.assign(cfg, o); stop(true);
    const btn = setupEl.querySelector('.pl-start'); if (btn) { btn.disabled = true; btn.textContent = 'Loading map…'; }
    await new Promise(r => setTimeout(r, 30));
    const wl = loadWorld(cfg.map, maps, {snd});
    scene.add(wl.render.group); wl.render.apply?.(scene);
    if (!scene.background) scene.background = new THREE.Color(0x9fd6ff);
    const enemy = cfg.faction === 'a' ? 'v' : 'a', team = 0;
    const D = DIFFICULTY[cfg.difficulty] || DIFFICULTY.normal;
    const sim = new Sim(wl.world, [{faction: cfg.faction, name: 'You'}, {faction: enemy, name: 'AI'}], {mode: cfg.mode, bonus: [cfg.autoplay ? D.bonus : 1, D.bonus]});
    const bank = new ModelBank(scene, [uc?.CATALOG, sc?.CATALOG], getDef);
    const fx = fxM?.FX ? new fxM.FX(scene, (x, z) => sim.ground(x, z), snd, {waterLevel: 0, isWater: (x, z) => wl.world.hasWater !== false && sim.ground(x, z) < 0, quality: .7}) : null;
    const fxSafe = fx || new Proxy({}, {get: (t, k) => k === 'snd' ? snd : k === 'after' ? (d, f) => setTimeout(f, d * 1000) : () => {}});
    const view = new View({renderer, scene, camera, sim, bank, fx: fxSafe, team, overlay: ov, worldLoad: wl});
    view.featureIdx = new Map([...sim.features.values()].filter(f => f.kind === 'tree').map(f => [f.id, f.ti]));
    view.setReveal(!!cfg.reveal || !!cfg.autoplay);
    // pre-bake commanders so the first frames do not hitch
    for (const t of sim.teams) bank.proto('commander_t1', t.faction);
    const hud = hudM ? hudM.createHUD(hudRoot, cfg.hud, {faction: cfg.faction, onMenu: a => { if (a === 'quit') stop(); else if (a === 'resume') setPause(false); else setPause(true); }}) : fallbackHUD(hudRoot);
    const ais = [new AI(sim, 1, cfg.difficulty)]; if (cfg.autoplay) ais.push(new AI(sim, 0, cfg.difficulty));
    G = {sim, wl, bank, fx, view, hud, ais, team, acc: 0, speed: 1, paused: false, hudT: 0, selSig: '', mm: null, flashes: [], fps: 0, frames: 0, fpsT: 0, sunI: wl.render.sun?.intensity ?? 2.4, hemiI: wl.render.hemi?.intensity ?? 1.2, over: false};
    const input = new Input({dom: renderer.domElement, overlay: ov, camera, view, sim, team, bank, scene, paused: () => G?.paused || G?.over,
      cb: {onPause: () => setPause(!G.paused), onSelect: () => { G.selSig = ''; updateHUD(true); }, onMode: m => { G.mode = m; }, onMsg: (t, k) => hud.message(t, k),
        onUpgrade: () => upgradeSel(), onSpeed: d => setSpeed(d), onFlash: (x, z, c) => G.flashes.push({x, z, c, t: 0})}});
    G.input = input; input.active = shown;
    view.onMsg = (t, k) => hud.message(t, k === 'warn' ? 'warn' : k);
    view.onOver = w => gameOver(w);
    hud.onMinimap?.((x, y) => input.jump(sim.w.x0 + x * sim.w.size, sim.w.z0 + y * sim.w.size));
    G.mm = minimap(sim, view, input); hud.setMinimap(G.mm);
    hud.message(`${FACTIONS[cfg.faction].name} vs ${FACTIONS[enemy].name} AI (${D.label}) on ${wl.meta?.name || cfg.map}`, 'info');
    hud.message('Select your commander (H) and build metal extractors and power first', 'info');
    setupEl.hidden = true; document.body.classList.add('play-full'); tag.hidden = false;
    if (btn) { btn.disabled = false; btn.textContent = 'Start game'; }
    updateHUD(true);
    return api.debug();
  }
  function stop(silent) {
    if (!G) { if (!silent) { setupEl.hidden = false; renderSetup(); } return; }
    G.input.dispose(); G.view.dispose(); G.hud.destroy(); G.fx?.clear?.();
    for (const p of G.bank.protos.values()) for (const m of p.meshes) { scene.remove(m); m.dispose(); }
    G.wl.render.dispose?.(); scene.clear(); scene.fog = null; scene.background = null;
    modal?.remove(); modal = null; G = null; document.body.classList.remove('play-full'); tag.hidden = true;
    const c = ov.getContext('2d'); c.clearRect(0, 0, ov.width, ov.height);
    if (!silent) { setupEl.hidden = false; renderSetup(); }
  }
  function setSpeed(d) { if (!G) return; const L = [.5, 1, 2, 4, 8]; let i = L.indexOf(G.speed); i = Math.max(0, Math.min(L.length - 1, i + d)); G.speed = L[i]; G.hud.message(`Game speed ×${G.speed}`, 'info'); }
  function setPause(v) {
    if (!G || G.over) return; G.paused = v; modal?.remove(); modal = null; if (!v) return;
    modal = document.createElement('div'); modal.className = 'pl-modal';
    modal.innerHTML = `<div class="pl-card" role="dialog" aria-label="Paused"><h2>Paused</h2><p style="color:#8ea0b2">Game time ${fmtT(G.sim.t)} · speed ×${G.speed}</p>
      <button class="pl-btn pri" data-a="resume">Resume</button><button class="pl-btn" data-a="speed">Speed ×${G.speed === 1 ? 2 : G.speed === 2 ? 4 : 1}</button>
      <button class="pl-btn" data-a="reveal">${G.view.reveal ? 'Hide' : 'Reveal'} map</button><button class="pl-btn" data-a="quit">Exit to setup</button></div>`;
    modal.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (!a) return;
      if (a === 'resume') setPause(false); else if (a === 'quit') stop(); else if (a === 'reveal') { G.view.setReveal(!G.view.reveal); setPause(true); } else if (a === 'speed') { G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 4 : 1; setPause(true); } };
    root.appendChild(modal); modal.querySelector('button').focus();
  }
  const fmtT = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  function gameOver(w) {
    if (!G || G.over) return; G.over = true; G.speed = 1; modal?.remove();
    const win = w === G.team, st = G.sim.stats();
    modal = document.createElement('div'); modal.className = 'pl-modal';
    modal.innerHTML = `<div class="pl-card" role="dialog" aria-label="Game over"><h2>${G.ais.length > 1 ? (w === 0 ? 'Blue side wins' : 'Red side wins') : win ? 'Victory' : 'Defeat'}</h2><p style="color:#8ea0b2">${win ? 'The enemy has been destroyed.' : w === -1 ? 'Everyone is gone.' : 'Your forces have been destroyed.'} Game time ${fmtT(st.t)}.</p>
      <div class="pl-stats"><b></b><b>You</b><b>AI</b>${[['Kills', 'kills'], ['Losses', 'losses'], ['Units left', 'units'], ['Buildings left', 'buildings'], ['Tech tier', 'tech']].map(([n, k]) => `<span>${n}</span><span>${st.teams[0][k]}</span><span>${st.teams[1][k]}</span>`).join('')}</div>
      <button class="pl-btn pri" data-a="again">Play again</button><button class="pl-btn" data-a="watch">Keep watching</button><button class="pl-btn" data-a="quit">Exit to setup</button></div>`;
    modal.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a === 'again') start(); else if (a === 'quit') stop(); else if (a === 'watch') { modal.remove(); modal = null; } };
    root.appendChild(modal);
  }
  function upgradeSel() {
    if (!G) return; let n = 0;
    for (const id of G.view.selected) { const e = G.sim.get(id); if (e && e.team === G.team && e.def.upgradeTo && G.sim.startUpgrade(id)) n++; }
    if (n) G.hud.message(`Upgrade started (${n})`, 'info'); else G.hud.message('Nothing selected can upgrade right now', 'warn');
  }

  // ---------- HUD sync ----------
  function selection() { return G ? [...G.view.selected].map(id => G.sim.get(id)).filter(Boolean) : []; }
  function updateHUD(force) {
    if (!G) return; const {sim, hud, team} = G, T = sim.teams[team], env = sim.env;
    hud.setResources({m: T.m, e: T.e, mMax: T.mMax, eMax: T.eMax, mIn: T.mIn, mOut: T.mOut, eIn: T.eIn, eOut: T.eOut});
    hud.setTime({dayFrac: env.day, sunElev: env.sunElev, windDir: Math.PI - env.windDir, windStrength: Math.min(1, env.windStrength)});
    const sel = selection(); G.view.selected = new Set(sel.map(e => e.id));
    hud.setSelection(sel.slice(0, 60).map(e => ({id: e.type, label: e.def.label, sub: (e.team === team ? '' : 'Enemy · ') + FACTIONS[e.f].name, tier: e.def.tier, vet: Math.min(3, Math.floor((e.kills || 0) / 3)), hp: e.hp, maxHp: e.def.hp,
      info: info(e), progress: e.built < 1 ? e.built : e.upgrade ? e.upgrade.p : e.def.factory && e.prod ? sim.get(e.prod)?.built : undefined})),
      id => { G.input.setSelection(selection().filter(e => e.type === id).map(e => e.id)); });
    const own = sel.filter(e => e.team === team && e.built >= 1);
    const sig = own.map(e => e.type + (e.def.factory ? e.queue.join() + (e.prod || '') : '')).join('|') + '|' + T.tech + '|' + Math.floor(T.m / 50) + Math.floor(T.e / 500);
    if (sig !== G.selSig || force) {
      G.selSig = sig;
      const b = own.find(e => e.def.builder), facs = own.filter(e => e.def.factory);
      if (b) {
        const ids = b.def.builds.filter(id => !/_t[23]$/.test(id) && getDef(id, b.f));
        hud.setBuildMenu(ids.map(id => { const d = getDef(id, b.f); return {id, label: d.label, tier: d.tier, cost: d.cost, time: Math.round(d.buildTime / b.def.buildPower), locked: d.tier > T.tech, lockedReason: `Needs tech tier ${d.tier}: upgrade your commander or a factory`, desc: desc(d)}; }), (id, it, o) => { if (!o?.remove) G.input.startPlace(id); });
      } else if (facs.length) {
        const f = facs[0], ids = f.def.produces.filter(id => getDef(id, f.f));
        hud.setBuildMenu(ids.map(id => { const d = getDef(id, f.f); const q = facs.reduce((a, x) => a + x.queue.filter(z => z === id).length + (sim.get(x.prod)?.type === id ? 1 : 0), 0);
          return {id, label: d.label, tier: d.tier, cost: d.cost, cat: 'fac', queued: q, time: Math.round(d.buildTime / f.def.buildPower), desc: desc(d)}; }),
          (id, it, o) => { for (const x of facs) o?.remove ? sim.dequeueUnit(x.id, id, o.shift ? 5 : 1) : sim.queueUnit(x.id, id, o?.shift ? 5 : 1); G.selSig = ''; updateHUD(); });
      } else hud.setBuildMenu([], () => {});
      const up = own.find(e => e.def.upgradeTo), upD = up && getDef(up.def.upgradeTo, up.f);
      const orders = own.some(e => e.def.kind === 'unit') ? ['move', 'attack', 'patrol', 'guard', 'stop', ...(own.some(e => e.def.builder) ? ['reclaim', 'repair'] : [])] : own.some(e => e.def.factory) ? ['stop'] : [];
      const L = {move: ['Move', 'M'], attack: ['Attack-move', 'A'], patrol: ['Patrol', 'P'], guard: ['Guard', 'G'], stop: ['Stop', 'S'], reclaim: ['Reclaim', 'R'], repair: ['Repair', '']};
      const btns = orders.map(id => ({id, label: L[id][0], key: L[id][1]}));
      if (upD) btns.push({id: 'upgrade', label: `Upgrade to T${upD.tier} (${upD.cost.m} m)`, key: 'U', icon: 'up', disabled: !!up.upgrade});
      hud.setOrders(btns, id => { if (id === 'stop') { sim.order([...G.view.selected], {type: 'stop'}); } else if (id === 'upgrade') upgradeSel(); else G.input.setMode(id); });
    }
  }
  function desc(d) { const w = d.weapons; return [d.kind === 'unit' ? `${d.domain}, speed ${d.speed}` : `footprint ${d.footprint?.join('×')}`, `${Math.round(d.hp)} hp`, w.length ? `range ${Math.round(d.maxRange)}` : '', d.income?.m ? `+${d.income.m} metal/s` : '', d.income?.e ? `+${d.income.e} energy/s` : '', d.radar ? `radar ${d.radar >= 50000 ? 'map-wide' : d.radar}` : '', d.buildPower ? `build power ${d.buildPower}` : ''].filter(Boolean).join(' · '); }
  function info(e) {
    const s = G.sim, d = e.def;
    if (e.built < 1) return `Under construction ${Math.round(e.built * 100)}%`;
    if (e.upgrade) return `Upgrading ${Math.round(e.upgrade.p * 100)}%`;
    if (d.factory) return e.capped ? 'Unit cap reached' : e.prod ? `Building ${s.get(e.prod)?.def.label || ''} (${e.queue.length} queued)` : e.queue.length ? `${e.queue.length} queued` : 'Idle';
    if (d.extractor) return `Yield ${Math.round((e.yieldF ?? 0) * 100)}% · +${(d.income.m * (e.yieldF ?? 0)).toFixed(1)} metal/s`;
    if (d.solar || d.wind) return `Aligned ${Math.round((e.align ?? 0) * 100)}%`;
    if (d.converter) return e.on === false ? 'Off (low energy)' : 'Converting';
    const o = e.orders[0]; if (o) return {build: `Building ${getDef(o.id, e.f)?.label || ''}`, move: 'Moving', fight: 'Attack-moving', attack: 'Attacking', patrol: 'Patrolling', guard: 'Guarding', reclaim: 'Reclaiming', repair: 'Repairing'}[o.type] || o.type;
    return d.kind === 'unit' ? 'Idle' : '';
  }
  // ---------- minimap ----------
  function minimap(sim, view, input) {
    const N = 128, base = document.createElement('canvas'); base.width = base.height = N; const bx = base.getContext('2d'), img = bx.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = sim.w.x0 + (i + .5) / N * sim.w.size, z = sim.w.z0 + (j + .5) / N * sim.w.size, h = sim.ground(x, z), k = (j * N + i) * 4;
      const c = h < 0 ? [40 + h * 2, 110 + h * 3, 170 + h * 2] : h < 2 ? [200, 190, 140] : [70 + h * 2.2, 130 + h * 1.2, 60 + h * 1.5];
      img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
    }
    bx.putImageData(img, 0, 0);
    const fog = document.createElement('canvas'); fog.width = fog.height = sim.fogN; const fx = fog.getContext('2d'), fimg = fx.createImageData(sim.fogN, sim.fogN); let fogT = 0;
    const TC = ['#56dcff', '#ff4d4d'];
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
        c.fillStyle = v === 1 ? '#ffffffaa' : view.selected.has(e.id) ? '#ffffff' : TC[e.team] || '#fff';
        if (e.def.kind === 'building') c.fillRect(x - r / 2, y - r / 2, r, r); else { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
      }
      // camera view outline
      const pts = [[0, 0], [W, 0], [W, H], [0, H]].map(([px, py]) => input.pick(px, py) || null);
      if (pts.every(Boolean)) { c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); pts.forEach((p, i) => { const x = (p.x - sim.w.x0) * sx, y = (p.z - sim.w.z0) * sz; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.stroke(); }
      else { c.strokeStyle = '#fff'; c.strokeRect((input.cam.x - sim.w.x0) * sx - 8, (input.cam.z - sim.w.z0) * sz - 6, 16, 12); }
    };
  }

  // ---------- per-frame ----------
  function stepSim(n) {
    for (let i = 0; i < n && !G.sim.over; i++) { for (const a of G.ais) a.update(STEP); G.sim.step(STEP); }
  }
  function frame(dt, t) {
    if (!G) { renderer.setClearColor(0x0a0f15); renderer.clear(); return; }
    const {sim, view, input, wl} = G;
    if (!G.paused) {
      G.acc += dt * G.speed; let n = 0;
      while (G.acc >= STEP && n < 12) { stepSim(1); G.acc -= STEP; n++; }
      if (n >= 12) G.acc = 0;
    }
    const ev = sim.events; sim.events = []; view.events(ev, false);
    input.update(dt);
    // day / night lighting on the map's sun
    const sun = wl.render.sun, hemi = wl.render.hemi, el = sim.env.sunElev, dayK = Math.max(0, Math.min(1, Math.sin(el) * 2.2 + .15));
    if (sun) { sun.intensity = G.sunI; }
    if (hemi) hemi.intensity = G.hemiI;
    wl.render.update?.(dt, t, new THREE.Vector3(input.cam.x, 0, input.cam.z));
    if (sun) {
      sun.intensity *= .12 + .88 * dayK; const az = sim.env.sunAz, e = Math.max(.12, el);
      sun.position.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).multiplyScalar(sim.w.size * .9); sun.target.position.set(0, 0, 0);
      sun.color.setHSL(.09 + .04 * dayK, .5 - .3 * dayK, .75 + .2 * dayK);
    }
    if (hemi) hemi.intensity *= .45 + .55 * dayK;
    view.focus = new THREE.Vector3(input.cam.x, 0, input.cam.z); view.fxRange = Math.max(350, input.cam.dist * 2.2);
    view.frame(dt, G.paused ? 1 : Math.min(1, G.acc / STEP));
    G.fx?.update(G.paused ? 0 : dt * Math.min(G.speed, 2));
    snd.setEar?.(view.focus.clone().setY(input.cam.dist * .4), new THREE.Vector3(Math.cos(input.cam.yaw), 0, -Math.sin(input.cam.yaw)));
    // ground flashes for orders
    view.drawOverlay({box: input.box, cursorText: input.place ? (input.place.ok ? (input.place.yieldF != null && getDef(input.place.id, sim.teams[G.team].faction)?.extractor ? `Yield ${Math.round(input.place.yieldF * 100)}%` : '') : input.place.reason) : input.mode ? input.mode : '', mx: input.mouse.x * ov.width / Math.max(1, ov.clientWidth), my: input.mouse.y * ov.height / Math.max(1, ov.clientHeight)});
    drawFlashes(dt);
    const off = G.fx?.shakeOffset?.(); if (off) camera.position.add(off);
    renderer.render(scene, camera); if (off) camera.position.sub(off);
    if ((G.hudT -= dt) <= 0) { G.hudT = .25; updateHUD(); tag.textContent = `${fmtT(sim.t)}${G.speed !== 1 ? ' · ×' + G.speed : ''}${G.ais.length > 1 ? ' · autoplay' : ''}${G.mode ? ' · ' + G.mode + ' (right-click cancels)' : ''}${sim.teams[G.team].stall ? ' · STALLING' : ''}`; }
    G.frames++; G.fpsT += dt; if (G.fpsT > 1) { G.fps = G.frames / G.fpsT; G.frames = 0; G.fpsT = 0; }
  }
  function drawFlashes(dt) {
    const c = ov.getContext('2d'), v = new THREE.Vector3();
    G.flashes = G.flashes.filter(f => (f.t += dt) < .6);
    for (const f of G.flashes) { v.set(f.x, Math.max(0, G.sim.ground(f.x, f.z)), f.z).project(camera); const x = (v.x * .5 + .5) * ov.width, y = (-v.y * .5 + .5) * ov.height; c.strokeStyle = f.c; c.lineWidth = 2; c.globalAlpha = 1 - f.t / .6; c.beginPath(); c.ellipse(x, y, 6 + f.t * 30, (6 + f.t * 30) * .5, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
  }

  const api = {
    start: o => start(o), stop: () => stop(), config: () => ({...cfg}), maps: () => MAPLIST.map(m => m.id), styles: () => STYLES.map(s => s.id),
    sim: () => G?.sim, view: () => G?.view,
    debug: () => G ? {...G.sim.stats(), fps: +G.fps.toFixed(1), speed: G.speed, protos: G.bank.protos.size, fallbackModels: [...G.bank.protos.values()].filter(p => p.src === 'fallback').map(p => p.key), fx: G.fx?.stats?.(), map: G.wl.meta?.id, economy: ecoReady() ? 'economy.js' : 'fallback'} : {running: false},
    fast: n => { if (!G) return null; const steps = Math.round(n / STEP); stepSim(steps); const ev = G.sim.events; G.sim.events = []; G.view.events(ev, true); updateHUD(true); return api.debug(); },
    camera: (x, z, dist) => { if (G) { if (x != null) G.input.jump(x, z); if (dist) G.input.cam.dist = dist; } },
    focusFight: () => { if (!G) return; const s = G.sim; const shooters = s.list.filter(e => e.alive && e.def.kind === 'unit' && e.wt?.some(Boolean)); const e = shooters[0] || s.list.find(x => x.alive && x.team === 1) || s.list[0]; if (e) { G.input.jump(e.x, e.z); G.input.cam.dist = 200; } return e?.type; },
    select: ids => G?.input.setSelection(ids), pause: v => setPause(v)
  };
  return {
    api,
    show() { shown = true; if (G) { G.input.active = true; document.body.classList.add('play-full'); } },
    hide() { shown = false; if (G) { G.input.active = false; setPause(true); } document.body.classList.remove('play-full'); },
    resize(w, h) {
      W = w; H = h; camera.aspect = w / h; camera.updateProjectionMatrix();
      const d = Math.min(2, devicePixelRatio || 1); ov.width = Math.round(w * d); ov.height = Math.round(h * d);
    },
    frame
  };
}
