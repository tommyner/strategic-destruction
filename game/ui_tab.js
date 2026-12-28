// Page "Interface styles": a real match in the chosen interface, so that it always shows the game as it is. The match is a demo of play_tab.js:
// a finished base, a building commander and two small armies that keep fighting. The style picked here is the one the game uses.
import {STYLES, FACTIONS} from './hud.js'; import play from './play_tab.js';

export const kind = '3d';
const BASE = [['metal_storage', 0], ['energy_storage', 0], ['solar_tracker', 3], ['wind_turbine', 3], ['bot_lab_t1', 1], ['tank_factory_t2', 1], ['airfield_t1', 1], ['radar_tower', 1], ['mg_turret', 2], ['missile_turret', 1], ['fusion_reactor', 1], ['laser_turret', 1]];
const OWN = ['light_tank', 'main_tank', 'assault_bot', 'rocket_bot', 'main_tank', 'light_tank', 'assault_bot', 'artillery_vehicle'], FOE = ['light_tank', 'assault_bot', 'rocket_bot', 'main_tank', 'light_tank', 'assault_bot'];

export default async function create(ctx) {
  const T = await play({...ctx, panel: document.createElement('div'), demo: true}), A = T.api;
  const saved = () => { try { return JSON.parse(localStorage.getItem('sh-setup') || '{}'); } catch { return {}; } }, st = {style: STYLES.some(s => s.id === saved().hud) ? saved().hud : STYLES[0].id, faction: saved().faction === 'v' ? 'v' : 'a', sel: 'commander', busy: false, on: false, wave: 0, ids: {}};
  ctx.panel.innerHTML = `<h2>Interface style</h2><div class="acts">${STYLES.map(s => `<button class="act" data-s="${s.id}"><b>${s.name}</b><span>${s.blurb}</span></button>`).join('')}</div><p style="color:var(--dim);margin:8px 2px 0">The game uses the style you pick here.</p>
    <h2>Faction</h2><div class="cats">${Object.entries(FACTIONS).map(([k, f]) => `<button class="cat" data-f="${k}">${f.name}</button>`).join('')}</div>
    <h2>Show</h2><div class="cats"><button class="cat" data-k="commander">Commander</button><button class="cat" data-k="group">Group of units</button><button class="cat" data-k="factory">Factory</button><button class="cat" data-k="none">Nothing</button></div>
    <p style="color:var(--dim);margin:14px 2px 0">This is a real match. Select, build and give orders to try the interface.</p>`;
  const mark = () => { for (const [a, v] of [['s', st.style], ['f', st.faction], ['k', st.sel]]) for (const b of ctx.panel.querySelectorAll(`[data-${a}]`)) { const on = b.dataset[a] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
  ctx.panel.onclick = e => { const b = e.target.closest('button'); if (!b || st.busy) return; const {s, f, k} = b.dataset;
    if (s) { st.style = s; A.hudStyle(s); try { localStorage.setItem('sh-setup', JSON.stringify({...saved(), hud: s})); } catch { /* no storage */ } window.preview?.tab('play')?.api?.setStyle?.(s); }
    if (k) { st.sel = k; pick(); } if (f && f !== st.faction) { st.faction = f; run(); } mark(); };
  const pick = () => { const S = A.sim(); if (S) A.select((st.ids[st.sel] || []).filter(id => S.get(id))); };
  function army(S) { // both sides are filled up again when they get small
    const h = st.home, d = st.dir; [[0, OWN, 95], [1, FOE, 215]].forEach(([t, L, r]) => { const have = S.list.filter(e => e.alive && e.team === t && e.def.kind === 'unit' && !e.def.builder && !e.def.commander); if (have.length > 3) return;
      const ids = L.map((id, i) => { const k = (i - L.length / 2) * 13, x = h.x + d.x * r - d.z * k, z = h.z + d.z * r + d.x * k; return S.ground(x, z) > 0 ? S.spawn(t, id, x, z, 1)?.id : 0; }).filter(Boolean); if (t) S.order(ids, {type: 'fight', x: h.x + d.x * 120, z: h.z + d.z * 120}); else { st.ids.group = ids; if (st.sel === 'group') pick(); } });
  }
  async function run() {
    st.busy = true; try {
      await A.start({faction: st.faction, map: 'greenvale', mapSize: 'standard', hud: st.style, difficulty: 'normal', mode: 'commander', sandbox: true, autoplay: false, reveal: false, unitCap: 150, friendlyFire: false}); if (!st.on) { A.stopQuiet(); return; }
      const S = A.sim(), c = S.get(S.teams[0].commander), L = Math.hypot(c.x, c.z) || 1; S.checkWin = () => {}; S.sandbox = -1; st.home = {x: c.x, z: c.z}; st.dir = {x: -c.x / L, z: -c.z / L}; st.ids = {commander: [c.id], none: []};
      for (const [id, n] of BASE) for (let i = 0; i < (n || 1); i++) { const p = S.findSpot(0, id, c.x + st.dir.x * 30, c.z + st.dir.z * 30, 220); if (!p) continue; const e = S.spawn(0, id, p.x, p.z, 1); S.markBuilding?.(e, 1); if (id === 'tank_factory_t2') st.ids.factory = [e.id]; }
      S.teams[0].m = 900; S.teams[0].e = 5000; const b = S.findSpot(0, 'gatling_tower', c.x + st.dir.x * 45, c.z + st.dir.z * 45, 160); if (b) S.order([c.id], {type: 'build', id: 'gatling_tower', x: b.x, z: b.z, yaw: 0});
      S.visT = 0; army(S); A.camera(c.x + st.dir.x * 55, c.z + st.dir.z * 55, 210); pick();
    } catch (e) { console.error('demo match', e); } finally { st.busy = false; mark(); }
  }
  mark();
  return {api: {...A, state: st, run},
    show() { st.on = true; T.show(); if (!A.sim() && !st.busy) run(); }, hide() { st.on = false; T.hide(); }, resize: T.resize,
    frame(dt, t) { T.frame(dt, t); const S = A.sim(); if (S && !st.busy && S.t > st.wave + 6 || S && S.t < st.wave) { st.wave = S.t; army(S); const m = S.teams[0]; m.m = Math.max(m.m, 300); m.e = Math.max(m.e, 2000); } }
  };
}
