// Interface styles tab. Owned by the UI agent.
// A fake battlefield (canvas-drawn terrain, units, tracers, shells) with the live HUD on top. Switch style and
// faction from the side panel; sample data ticks so every widget moves. api: setStyle(id), setFaction(f), select(kind), hud.
import {STYLES, createHUD, FACTIONS, DEFAULT_ORDERS} from './hud.js';

export const kind = 'html';

const BUILD_IDS = {
  eco: ['metal_extractor', 'metal_maker', 'solar_tracker', 'wind_turbine', 'tidal_generator', 'energy_storage', 'metal_storage', 'adv_metal_extractor', 'adv_metal_maker', 'adv_solar', 'adv_wind_turbine', 'geothermal_plant', 'fusion_reactor', 'adv_energy_storage', 'adv_metal_storage', 'apex_extractor', 'sea_extractor', 'adv_sea_extractor', 'apex_sea_extractor', 'solar_tower', 'giant_wind_turbine', 'grand_energy_storage', 'apex_energy_storage', 'adv_fusion', 'apex_reactor'],
  fac: ['bot_lab', 'tank_factory', 'airfield', 'sub_yard', 'naval_platform'].flatMap(f => [1, 2, 3, 4].map(t => `${f}_t${t}`)).concat(['seaplane_base_t1', 'seaplane_base_t2', 'seaplane_base_t3']).sort((a, b) => a.slice(-1) - b.slice(-1)),
  def: ['mg_turret', 'gatling_tower', 'cannon_turret', 'missile_turret', 'wall_segment', 'torpedo_launcher', 'depth_cannon', 'naval_mine_field', 'heavy_cannon_turret', 'laser_turret', 'mortar_battery', 'flak_battery', 'coastal_gun', 'heavy_depth_cannon', 'long_cannon', 'lone_howitzer', 'shield_generator', 'anti_missile', 'rail_artillery', 'rapid_howitzer', 'plasma_artillery', 'farreach_cannon', 'missile_silo', 'long_aa', 'apex_turret', 'continental_cannon', 'highspan_cannon', 'worldspan_cannon', 'cataclysm_cannon', 'doomsday_silo'],
  sen: ['air_pad', 'radar_tower', 'coastal_sonar', 'sonar_station', 'sonar_buoy', 'advanced_radar', 'advanced_sonar', 'radar_jammer', 'long_range_radar', 'deep_sonar_array', 'orbital_network']
};
// fallback numbers if economy.js is missing an id
const FALL = {T: {1: [80, 900, 20], 2: [600, 9000, 90], 3: [4000, 60000, 400], 4: [24000, 400000, 1500]}};
const nice = id => id.replace(/_t([1234])$/, ' T$1').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
const tierOf = id => /_t4$|apex_(turret|reactor)|continental|highspan|worldspan|cataclysm|doomsday|orbital/.test(id) ? 4 : /_t3$|long_aa|adv_fusion|plasma|missile_silo|satellite|apex_ext|shield|anti_missile|rail_art|rapid_how|farreach|march|deep_sonar|long_range/.test(id) ? 3 : /_t2$|adv_|geothermal|fusion|heavy_cannon|heavy_depth|mortar|flak|long_cannon|lone_how|advanced_|laser|coastal|jammer/.test(id) ? 2 : 1;

const NOTES = [
  ['Radar contact: aircraft approaching from the north-east', 'warn'], ['Metal extractor complete', 'good'], ['Commander under attack!', 'alert'],
  ['Wind is picking up — turbines at full output', 'info'], ['Enemy submarine detected by sonar', 'warn'], ['Tank factory: Main tank ready', 'good'],
  ['Solar output falling — sunset in 2 minutes', 'info'], ['Long-range shell incoming at grid D4', 'alert'], ['Allied gunships moving to rally point', 'info'],
  ['Unit lost: Scout car', 'alert'], ['Fusion reactor online', 'good'], ['Energy storage full — consider a metal maker', 'info']
];

export default async function create(ctx) {
  let DEFS = {};
  try { DEFS = (await import('./economy.js')).DEFS || {}; } catch (e) { /* economy not ready: use fallbacks */ }
  const css = document.createElement('style'); css.textContent = TAB_CSS; document.head.appendChild(css);

  // ---------- build items ----------
  const items = [], BP = DEFS.commander_t2?.buildPower || 0;
  for (const [cat, ids] of Object.entries(BUILD_IDS)) for (const id of ids) {
    const d = DEFS[id] || {}, t = d.tier || tierOf(id), f = FALL.T[t];
    const desc = d.note || (d.income && (d.income.m || d.income.e) ? `Produces ${[d.income.m ? `+${d.income.m} metal/s` : '', d.income.e ? `+${d.income.e} energy/s` : ''].filter(Boolean).join(' and ')}.` : '')
      || (d.radar ? `Radar range ${d.radar > 9999 ? 'map-wide' : d.radar + ' m'}.` : d.sonar ? `Sonar range ${d.sonar} m.` : '')
      || (d.weapons?.length ? `Range ${Math.max(...d.weapons.map(w => w.range || 0))} m.` : '') || (d.produces ? `Builds ${d.produces.length} unit types.` : '');
    items.push({id, cat, label: d.label ? (/_t[234]$/.test(id) && !/T[234]|Apex/.test(d.label) ? `${d.label} T${t}` : d.label) : nice(id), tier: t, cost: d.cost || {m: f[0], e: f[1]}, time: d.buildTime && BP ? Math.max(1, Math.round(d.buildTime / BP)) : f[2], desc,
      locked: t >= 4, lockedReason: 'Needs a Tier 4 engineer or commander', queued: 0});
  }
  const byId = Object.fromEntries(items.map(i => [i.id, i]));
  byId.solar_tracker.queued = 2; byId.wind_turbine.queued = 1; byId.mg_turret.queued = 3;

  // ---------- state ----------
  const st = {style: STYLES[0].id, faction: 'a', sel: 'commander', size: 'fill', stall: false, flood: false,
    m: 1240, e: 5200, mMax: 3000, eMax: 9000, day: .38, wind: .8, ws: .55, t: 0, cam: {x: 250, y: 280}, camT: {x: 250, y: 280}};
  let orders = DEFAULT_ORDERS.map(o => ({...o}));

  // ---------- page ----------
  ctx.page.classList.add('uit-page');
  ctx.page.innerHTML = '<div class="uit-wrap"><div class="uit-stage"><canvas class="uit-bg"></canvas></div></div>';
  const stage = ctx.page.querySelector('.uit-stage'), bg = stage.querySelector('canvas'), g = bg.getContext('2d');
  const W = buildWorld();

  // ---------- panel ----------
  ctx.panel.innerHTML = `<h2>Interface style</h2><div class="acts uit-styles">${STYLES.map(s => `<button class="act" data-s="${s.id}"><b>${s.name}</b><span>${s.blurb}</span></button>`).join('')}</div>
    <h2>Faction accent</h2><div class="cats uit-f">${Object.entries(FACTIONS).map(([k, f]) => `<button class="cat" data-f="${k}"><span class="uit-sw" style="background:${f.acc}"></span>${f.name}</button>`).join('')}</div>
    <h2>Selection</h2><div class="cats uit-sel"><button class="cat" data-k="commander">Commander</button><button class="cat" data-k="group">Group of 14</button><button class="cat" data-k="building">Building</button><button class="cat" data-k="none">Nothing</button></div>
    <h2>Try a situation</h2><div class="cats uit-sim"><button class="cat" data-x="stall">Energy stall</button><button class="cat" data-x="flood">Metal overflow</button><button class="cat" data-x="night">Skip to night</button><button class="cat" data-x="alerts">Alert burst</button><button class="cat" data-x="launch">Strategic launch</button><button class="cat" data-x="own">Own launch ready</button></div>
    <h2>Screen size</h2><div class="cats uit-size"><button class="cat" data-z="fill">Fill this area</button><button class="cat" data-z="1280x720">1280 × 720</button><button class="cat" data-z="1024x640">1024 × 640</button><button class="cat" data-z="1920x1080">1920 × 1080</button></div>
    <h3>How to test</h3><p class="uit-help">Hover a build button for its details; click queues it, right-click removes one. Click or drag on the minimap to move the camera. Keys: <b>B</b> then <b>Q W E R T…</b> builds, <b>Tab</b> switches build tab, <b>M A P G S E R F H</b> give orders, <b>F10</b> opens the menu. The whole HUD scales with the screen size.</p>`;
  const P = s => ctx.panel.querySelector(s);
  P('.uit-styles').onclick = e => { const b = e.target.closest('[data-s]'); if (b) api.setStyle(b.dataset.s); };
  P('.uit-f').onclick = e => { const b = e.target.closest('[data-f]'); if (b) api.setFaction(b.dataset.f); };
  P('.uit-sel').onclick = e => { const b = e.target.closest('[data-k]'); if (b) api.select(b.dataset.k); };
  P('.uit-size').onclick = e => { const b = e.target.closest('[data-z]'); if (b) setSize(b.dataset.z); };
  P('.uit-sim').onclick = e => {
    const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x;
    if (x === 'stall') { st.stall = !st.stall; if (st.stall) st.e = Math.min(st.e, 900); hud?.message(st.stall ? 'Energy demand exceeds supply — production slowed' : 'Energy demand back to normal', st.stall ? 'alert' : 'good'); }
    if (x === 'flood') { st.flood = !st.flood; if (st.flood) st.m = st.mMax * .97; }
    if (x === 'launch') hud?.alert('Strategic launch detected', 25, {sub: 'Doomsday missile inbound to grid D4', done: 'Impact'});
    if (x === 'own') hud?.alert('Doomsday silo armed', null, {kind: 'friendly', sub: 'Select the silo and pick a target', hold: 8});
    if (x === 'night') st.day = .86;
    if (x === 'alerts') NOTES.filter(n => n[1] !== 'good').slice(0, 4).forEach((n, i) => setTimeout(() => hud?.message(n[0], n[1]), i * 350));
    syncPanel();
  };
  function syncPanel() {
    ctx.panel.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('on', b.dataset.s === st.style));
    ctx.panel.querySelectorAll('[data-f]').forEach(b => b.classList.toggle('on', b.dataset.f === st.faction));
    ctx.panel.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === st.sel));
    ctx.panel.querySelectorAll('[data-z]').forEach(b => b.classList.toggle('on', b.dataset.z === st.size));
    P('[data-x=stall]').classList.toggle('on', st.stall); P('[data-x=flood]').classList.toggle('on', st.flood);
  }
  function setSize(z) {
    st.size = z; const [w, h] = z === 'fill' ? [0, 0] : z.split('x').map(Number);
    stage.style.width = w ? w + 'px' : ''; stage.style.height = h ? h + 'px' : ''; stage.classList.toggle('fixed', !!w);
    syncPanel(); resizeBg();
  }

  // ---------- HUD ----------
  let hud = null;
  function selection() {
    const fn = FACTIONS[st.faction].name;
    if (st.sel === 'commander') return [{id: 'commander_t2', label: 'Commander Mk II', sub: `${fn} · Commander`, tier: 2, vet: 1, hp: 6100 + Math.sin(st.t * .7) * 700, maxHp: 7800, info: 'Building: Fusion reactor', progress: (st.t * .035) % 1}];
    if (st.sel === 'building') return [{id: 'fusion_reactor', label: byId.fusion_reactor.label, sub: `${fn} · Energy`, tier: 2, vet: 0, hp: 4200, maxHp: 4200, info: '+1,000 energy/s · explodes when destroyed'}];
    if (st.sel === 'group') {
      const mk = (id, label, n, tier) => Array.from({length: n}, (_, i) => ({id, label, tier, hp: 300 + ((i * 97 + st.t * 30) % 500), maxHp: 800}));
      return [...mk('main_tank', 'Main tank', 4, 2), ...mk('light_tank', 'Light tank', 3, 1), ...mk('assault_bot', 'Assault bot', 4, 1), ...mk('rocket_bot', 'Rocket bot', 2, 1), ...mk('artillery_vehicle', 'Howitzer', 1, 2)];
    }
    return [];
  }
  function makeHUD() {
    hud?.destroy();
    hud = createHUD(stage, st.style, {faction: st.faction, hotkeys: true,
      onMenu: a => hud.message(`Menu: ${a === 'resume' ? 'resumed' : a === 'options' ? 'options would open here' : 'exit to menu would open here'}`, 'info'),
      onMinimap: (x, y) => { st.camT.x = x * W.N; st.camT.y = y * W.N; }});
    pushAll();
  }
  function pushAll() {
    hud.setBuildMenu(items, (id, it, o) => {
      if (o.remove) { if (it.queued) { it.queued--; hud.message(`${it.label} removed from queue`, 'info'); } }
      else { it.queued = (it.queued || 0) + 1; hud.message(`${it.label} queued (${it.queued})`, 'info'); }
      hud.setBuildMenu(items);
    });
    hud.setOrders(orders, (id, o) => { orders = orders.map(x => x.id === id ? {...x, active: o.active} : x.group && x.group === o.group ? {...x, active: false} : x);
      if (o.group === 'fire') hud.message(id === 'fire' ? 'Units will fire at will' : 'Units will hold fire', 'info'); });
    hud.setSelection(selection(), id => { hud.message(`Selected all ${id.replace(/_/g, ' ')}s`, 'info'); });
    hud.setMinimap(drawMini);
    tickData(0);
  }

  // ---------- sample data ----------
  let noteI = 0, noteT = 2, buildT = 0;
  function tickData(dt) {
    st.t += dt; st.day = (st.day + dt / 120) % 1;
    st.wind += Math.sin(st.t * .13) * dt * .25; st.ws = Math.max(.05, Math.min(1, .55 + .35 * Math.sin(st.t * .21) + .1 * Math.sin(st.t * 1.3)));
    const solar = Math.max(0, Math.sin((st.day - .25) * Math.PI * 2));
    const mIn = 38.5 + Math.sin(st.t * .5) * 3 + (st.flood ? 40 : 0), mOut = st.flood ? 6 : 36 + Math.sin(st.t * .3) * 9;
    const eIn = 420 + solar * 360 + st.ws * 300, eOut = st.stall ? 1650 : 880 + Math.sin(st.t * .25) * 260;
    st.m = Math.max(0, Math.min(st.mMax, st.m + (mIn - mOut) * dt * 3)); st.e = Math.max(0, Math.min(st.eMax, st.e + (eIn - eOut) * dt * (st.stall ? 3 : 1)));
    if (!hud) return;
    hud.setResources({m: st.m, e: st.e, mMax: st.mMax, eMax: st.eMax, mIn, mOut, eIn, eOut});
    hud.setTime({dayFrac: st.day, windDir: st.wind, windStrength: st.ws});
    if (st.sel !== 'none' && st.sel !== 'building') hud.setSelection(selection());
    noteT -= dt; if (noteT <= 0) { noteT = 4.5; const n = NOTES[noteI++ % NOTES.length]; hud.message(n[0], n[1]); }
    buildT += dt; if (buildT > 7) { buildT = 0; const it = items.find(i => i.queued); if (it) { it.queued--; hud.message(`${it.label} complete`, 'good'); hud.setBuildMenu(items); } }
  }

  // ---------- fake battlefield ----------
  function buildWorld() {
    const N = 512, H = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let h = fbm(x / 95, y / 95) * 1.05;
      const cy = 250 + 70 * Math.sin(x / 70) + (x - 256) * .25, d = Math.abs(y - cy); h -= .2 * Math.exp(-((d / 20) ** 2)); // river
      const ld = Math.hypot(x - 420, y - 380); h -= .28 * Math.exp(-((ld / 70) ** 2)); // lake
      H[y * N + x] = h;
    }
    const SH = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; SH[i] = .5 - ((H[i + (x < N - 1 ? 1 : 0)] - H[i - (x > 0 ? 1 : 0)]) + (H[i + (y < N - 1 ? N : 0)] - H[i - (y > 0 ? N : 0)])) * 26; }
    const M = N * 2, cv = document.createElement('canvas'); cv.width = cv.height = M; const c = cv.getContext('2d'), img = c.createImageData(M, M);
    const WL = .4, ramp = [[.30, [42, 96, 150]], [WL, [76, 150, 200]], [WL + .02, [232, 214, 156]], [.55, [122, 196, 86]], [.64, [96, 172, 70]], [.72, [82, 150, 66]], [.8, [150, 146, 132]], [9, [205, 200, 186]]];
    const bil = (A, x, y) => { const x0 = Math.min(N - 2, x | 0), y0 = Math.min(N - 2, y | 0), fx = x - x0, fy = y - y0, i = y0 * N + x0; return (A[i] * (1 - fx) + A[i + 1] * fx) * (1 - fy) + (A[i + N] * (1 - fx) + A[i + N + 1] * fx) * fy; };
    for (let py = 0; py < M; py++) for (let px = 0; px < M; px++) {
      const x = px / 2, y = py / 2, h = bil(H, x, y), sh = bil(SH, x, y);
      let col = ramp[0][1]; for (const [t, cc] of ramp) { col = cc; if (h < t) break; }
      let s = h < WL ? 1 : sh > .62 ? 1.12 : sh > .38 ? 1 : .8; // three cel bands
      if (h < WL) { const k = Math.min(1, (WL - h) * 6); col = col.map((v, j) => v * (1 - k * .35) + [30, 70, 120][j] * k * .35); if (WL - h < .012) s = 1.18; }
      img.data.set([col[0] * s, col[1] * s, col[2] * s, 255], (py * M + px) * 4);
    }
    c.putImageData(img, 0, 0);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const trees = [], nodes = [];
    for (let k = 0; k < 1400 && trees.length < 520; k++) { const x = rnd() * N, y = rnd() * N, h = H[(y | 0) * N + (x | 0)]; if (h > .57 && h < .78 && fbm(x / 40 + 9, y / 40) > .5) trees.push({x, y, r: 2 + rnd() * 1.6, k: rnd()}); }
    for (let k = 0; k < 200 && nodes.length < 18; k++) { const x = 30 + rnd() * (N - 60), y = 30 + rnd() * (N - 60), h = H[(y | 0) * N + (x | 0)]; if (h > .47 && h < .75) nodes.push({x, y}); }
    const base = (bx, by, team) => [[0, 0, 22, 18, 'fac'], [30, -6, 14, 14, 'fus'], [-26, 8, 10, 10, 'sol'], [-14, -24, 10, 10, 'sol'], [12, 26, 8, 8, 'tur'], [38, 20, 8, 8, 'tur'], [-30, -8, 6, 6, 'wind'], [20, -26, 6, 6, 'wind']].map(([x, y, w, h, k]) => ({x: bx + x, y: by + y, w, h, k, team}));
    const blds = [...base(150, 395, 0), ...base(380, 120, 1)];
    const units = [];
    for (let i = 0; i < 30; i++) { const team = i % 2, ty = ['tank', 'tank', 'bot', 'bot', 'arty'][i % 5]; const u = {team, ty, x: team ? 330 + rnd() * 60 : 170 + rnd() * 60, y: team ? 200 + rnd() * 60 : 320 + rnd() * 60, a: 0, ta: 0, cd: rnd() * 3, tx: 0, ty2: 0, sp: ty === 'bot' ? 9 : ty === 'arty' ? 5 : 7}; pickGoal(u, rnd); units.push(u); }
    const jets = [0, 1, 2].map(i => ({team: i % 2, ph: i * 2.1, r: 120 + i * 30}));
    return {N, H, cv, trees, nodes, blds, units, jets, rnd, shots: [], booms: [], shells: [], WL};
  }
  function pickGoal(u, rnd) { const fx = 265 + (u.team ? 30 : -30), fy = 262 + (u.team ? -25 : 25); u.tx = fx + (rnd() - .5) * 130; u.ty2 = fy + (rnd() - .5) * 110; }
  let vw = 1, vh = 1, scale = 4;
  function resizeBg() {
    const r = stage.getBoundingClientRect(), d = Math.min(1.5, devicePixelRatio || 1);
    vw = Math.max(1, r.width); vh = Math.max(1, r.height); bg.width = Math.round(vw * d); bg.height = Math.round(vh * d);
    g.setTransform(d, 0, 0, d, 0, 0); scale = Math.max(vw / 250, vh / 190);
  }
  const ro = new ResizeObserver(resizeBg); ro.observe(stage);
  const teamCol = t => t === 0 ? FACTIONS[st.faction].acc : FACTIONS[st.faction === 'a' ? 'v' : 'a'].acc;
  function simWorld(dt) {
    const {units, rnd} = W;
    st.cam.x += (st.camT.x - st.cam.x) * Math.min(1, dt * 3); st.cam.y += (st.camT.y - st.cam.y) * Math.min(1, dt * 3);
    for (const u of units) {
      const dx = u.tx - u.x, dy = u.ty2 - u.y, d = Math.hypot(dx, dy);
      if (d < 3) pickGoal(u, rnd); else { u.x += dx / d * u.sp * dt; u.y += dy / d * u.sp * dt; u.a = Math.atan2(dy, dx); }
      u.cd -= dt;
      if (u.cd <= 0) {
        let best = null, bd = u.ty === 'arty' ? 170 : 75;
        for (const v of units) if (v.team !== u.team) { const e = Math.hypot(v.x - u.x, v.y - u.y); if (e < bd) { bd = e; best = v; } }
        if (best) {
          u.ta = Math.atan2(best.y - u.y, best.x - u.x);
          if (u.ty === 'arty') { W.shells.push({x0: u.x, y0: u.y, x1: best.x + (rnd() - .5) * 10, y1: best.y + (rnd() - .5) * 10, t: 0, T: 2.2, team: u.team}); u.cd = 4 + rnd() * 2; }
          else { const n = u.ty === 'bot' ? 4 : 1; for (let k = 0; k < n; k++) W.shots.push({x0: u.x, y0: u.y, x1: best.x + (rnd() - .5) * 4, y1: best.y + (rnd() - .5) * 4, t: -k * .09, T: u.ty === 'bot' ? .25 : .35, big: u.ty === 'tank', team: u.team}); u.cd = u.ty === 'bot' ? 1.4 + rnd() : 2.2 + rnd() * 1.5; }
        } else u.cd = .5;
      }
    }
    for (const s of W.shots) { s.t += dt; if (s.t >= s.T && !s.done) { s.done = true; W.booms.push({x: s.x1, y: s.y1, t: 0, r: s.big ? 5 : 2.2}); } }
    for (const s of W.shells) { s.t += dt; if (s.t >= s.T && !s.done) { s.done = true; W.booms.push({x: s.x1, y: s.y1, t: 0, r: 11, big: true}); } }
    for (const b of W.booms) b.t += dt;
    W.shots = W.shots.filter(s => !s.done); W.shells = W.shells.filter(s => !s.done); W.booms = W.booms.filter(b => b.t < (b.big ? 1.6 : .6));
  }
  function drawWorld() {
    const s = scale, cx = Math.max(vw / s / 2, Math.min(W.N - vw / s / 2, st.cam.x)), cy = Math.max(vh / s / 2, Math.min(W.N - vh / s / 2, st.cam.y));
    st.view = {x0: cx - vw / s / 2, y0: cy - vh / s / 2, w: vw / s, h: vh / s};
    const X = x => (x - st.view.x0) * s, Y = y => (y - st.view.y0) * s, ink = '#15181d';
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; const R2 = W.cv.width / W.N; g.drawImage(W.cv, st.view.x0 * R2, st.view.y0 * R2, st.view.w * R2, st.view.h * R2, 0, 0, vw, vh);
    const night = Math.max(0, -Math.sin((st.day - .25) * Math.PI * 2));
    const inView = (x, y, m = 20) => x > st.view.x0 - m && x < st.view.x0 + st.view.w + m && y > st.view.y0 - m && y < st.view.y0 + st.view.h + m;
    g.lineWidth = 1.6; g.strokeStyle = ink;
    for (const n of W.nodes) if (inView(n.x, n.y)) { g.fillStyle = '#4d535c'; g.beginPath(); g.ellipse(X(n.x), Y(n.y), 3.4 * s, 2.6 * s, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#9fe9ff'; g.beginPath(); g.arc(X(n.x), Y(n.y), .9 * s, 0, 7); g.fill(); }
    for (const b of W.blds) if (inView(b.x, b.y, 40)) {
      const c = teamCol(b.team), x = X(b.x - b.w / 2), y = Y(b.y - b.h / 2), w = b.w * s, h = b.h * s;
      g.fillStyle = 'rgba(0,0,0,.25)'; rr(x + .25 * s * 3, y + s, w, h, s * 1.5); g.fill();
      g.fillStyle = b.k === 'sol' ? '#2b3a5c' : b.k === 'fus' ? '#d8dee6' : '#c6ccd4'; rr(x, y, w, h, s * 1.5); g.fill(); g.stroke();
      g.fillStyle = c;
      if (b.k === 'fac') { rr(x + w * .1, y + h * .12, w * .8, h * .3, s); g.fill(); g.stroke(); g.fillStyle = '#2c3340'; rr(x + w * .3, y + h * .6, w * .4, h * .4, s * .5); g.fill(); g.stroke(); }
      else if (b.k === 'fus') { g.beginPath(); g.arc(x + w / 2, y + h / 2, w * .3, 0, 7); g.fill(); g.stroke(); g.fillStyle = b.team ? '#ff7a2e' : '#7fe6ff'; g.beginPath(); g.arc(x + w / 2, y + h / 2, w * .13, 0, 7); g.fill(); }
      else if (b.k === 'sol') { g.strokeStyle = '#7d95c8'; g.lineWidth = 1; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + w * k / 4, y + 2); g.lineTo(x + w * k / 4, y + h - 2); g.stroke(); } g.strokeStyle = ink; g.lineWidth = 1.6; }
      else if (b.k === 'tur') { g.beginPath(); g.arc(x + w / 2, y + h / 2, w * .36, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + w / 2, y + h / 2); g.lineTo(x + w / 2 + Math.cos(st.t * .4 + b.x) * w * .8, y + h / 2 + Math.sin(st.t * .4 + b.x) * w * .8); g.lineWidth = s * .9; g.stroke(); g.lineWidth = 1.6; }
      else if (b.k === 'wind') { g.beginPath(); g.arc(x + w / 2, y + h / 2, w * .2, 0, 7); g.fill(); g.stroke(); for (let k = 0; k < 3; k++) { const a = st.t * 3 * st.ws + k * 2.094; g.beginPath(); g.moveTo(x + w / 2, y + h / 2); g.lineTo(x + w / 2 + Math.cos(a) * w * .9, y + h / 2 + Math.sin(a) * w * .9); g.stroke(); } }
    }
    // units
    for (const u of W.units) if (inView(u.x, u.y)) {
      const x = X(u.x), y = Y(u.y), c = teamCol(u.team);
      if (u.team === 0 && st.sel === 'group' && u.ty !== 'arty') { g.strokeStyle = '#6fdc7a'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y + s, 4.2 * s, 3 * s, 0, 0, 7); g.stroke(); g.strokeStyle = ink; g.lineWidth = 1.6; }
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + s, y + 1.4 * s, 2.8 * s, 2 * s, 0, 0, 7); g.fill();
      g.save(); g.translate(x, y); g.rotate(u.a); g.fillStyle = c;
      if (u.ty === 'bot') { g.fillStyle = '#2c3340'; g.fillRect(-1.2 * s, -1.8 * s, 1 * s, 1 * s); g.fillRect(-1.2 * s, .8 * s, 1 * s, 1 * s); g.fillStyle = c; g.beginPath(); g.arc(0, 0, 1.6 * s, 0, 7); g.fill(); g.stroke(); }
      else { rr(-2.6 * s, -1.7 * s, 5.2 * s, 3.4 * s, .8 * s); g.fill(); g.stroke(); g.fillStyle = '#2c3340'; g.fillRect(-2.6 * s, -1.9 * s, 5.2 * s, .6 * s); g.fillRect(-2.6 * s, 1.3 * s, 5.2 * s, .6 * s); }
      g.restore();
      if (u.ty !== 'bot') { g.save(); g.translate(x, y); g.rotate(u.ta || u.a); g.fillStyle = '#d8dee6'; g.beginPath(); g.arc(0, 0, 1.2 * s, 0, 7); g.fill(); g.stroke(); g.lineWidth = (u.ty === 'arty' ? .7 : .55) * s; g.beginPath(); g.moveTo(1 * s, 0); g.lineTo((u.ty === 'arty' ? 4.6 : 3.4) * s, 0); g.stroke(); g.restore(); g.lineWidth = 1.6; }
    }
    // commander (selected)
    { const x = X(205), y = Y(345); if (st.sel === 'commander') { g.strokeStyle = '#6fdc7a'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y + s, 6.5 * s, 4.6 * s, 0, 0, 7); g.stroke(); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x, y); g.lineTo(X(180), Y(372)); g.stroke(); g.setLineDash([]); }
      g.strokeStyle = ink; g.lineWidth = 1.8; g.fillStyle = teamCol(0); g.beginPath(); g.arc(x, y, 3 * s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#d8dee6'; g.beginPath(); g.arc(x, y - .4 * s, 1.5 * s, 0, 7); g.fill(); g.stroke(); g.lineWidth = 1.6;
      g.strokeStyle = 'rgba(127,230,255,.8)'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(x + 2 * s, y); g.lineTo(X(180), Y(372)); g.stroke(); g.setLineDash([]); g.strokeStyle = ink; }
    // trees on top of ground units for depth
    for (const t of W.trees) if (inView(t.x, t.y, 6)) { const x = X(t.x), y = Y(t.y); g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(x + .7 * s, y + .9 * s, t.r * s, 0, 7); g.fill(); g.fillStyle = t.k > .5 ? '#4f9e3b' : '#5fb446'; g.beginPath(); g.arc(x, y, t.r * s, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(x - t.r * .3 * s, y - t.r * .35 * s, t.r * .45 * s, 0, 7); g.fill(); }
    // shots, shells, booms
    for (const p of W.shots) { if (p.t < 0) continue; const k = p.t / p.T, x = p.x0 + (p.x1 - p.x0) * k, y = p.y0 + (p.y1 - p.y0) * k, k0 = Math.max(0, k - .25); g.strokeStyle = p.big ? '#ffe08a' : '#fff3b0'; g.lineWidth = p.big ? 2.4 : 1.4; g.beginPath(); g.moveTo(X(p.x0 + (p.x1 - p.x0) * k0), Y(p.y0 + (p.y1 - p.y0) * k0)); g.lineTo(X(x), Y(y)); g.stroke(); }
    for (const p of W.shells) { const k = p.t / p.T, x = p.x0 + (p.x1 - p.x0) * k, y = p.y0 + (p.y1 - p.y0) * k - Math.sin(k * Math.PI) * 40; g.strokeStyle = 'rgba(230,230,230,.5)'; g.lineWidth = 2; g.beginPath(); for (let j = 0; j <= 10; j++) { const kk = Math.max(0, k - .3) + (k - Math.max(0, k - .3)) * j / 10; const xx = p.x0 + (p.x1 - p.x0) * kk, yy = p.y0 + (p.y1 - p.y0) * kk - Math.sin(kk * Math.PI) * 40; j ? g.lineTo(X(xx), Y(yy)) : g.moveTo(X(xx), Y(yy)); } g.stroke(); g.fillStyle = '#ffcf5a'; g.strokeStyle = ink; g.lineWidth = 1.2; g.beginPath(); g.arc(X(x), Y(y), .9 * s, 0, 7); g.fill(); g.stroke(); }
    for (const b of W.booms) { const T = b.big ? 1.6 : .6, k = b.t / T, x = X(b.x), y = Y(b.y), r = b.r * s * (.4 + k);
      g.fillStyle = `rgba(90,90,90,${.45 * (1 - k)})`; g.beginPath(); g.arc(x, y - k * 6 * (b.big ? s : 1), r * 1.1, 0, 7); g.fill();
      if (k < .5) { g.fillStyle = `rgba(255,${180 - k * 200 | 0},60,${1 - k * 2})`; g.beginPath(); g.arc(x, y, r * .8, 0, 7); g.fill(); g.fillStyle = `rgba(255,250,210,${1 - k * 2})`; g.beginPath(); g.arc(x, y, r * .4, 0, 7); g.fill(); }
      if (b.big) { g.strokeStyle = `rgba(255,255,255,${.6 * (1 - k)})`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * 1.6, 0, 7); g.stroke(); } }
    // jets
    for (const j of W.jets) { const a = st.t * .35 + j.ph, x = X(260 + Math.cos(a) * j.r), y = Y(260 + Math.sin(a * 1.3) * j.r * .6), h = Math.atan2(Math.cos(a * 1.3) * 1.3 * .6, -Math.sin(a));
      g.save(); g.translate(x + 8 * s, y + 10 * s); g.rotate(h); g.fillStyle = 'rgba(0,0,0,.18)'; jet(s); g.fill(); g.restore();
      g.save(); g.translate(x, y); g.rotate(h); g.fillStyle = teamCol(j.team); g.strokeStyle = ink; g.lineWidth = 1.6; jet(s); g.fill(); g.stroke(); g.restore(); }
    // day/night tint + slight vignette
    if (night > 0) { g.fillStyle = `rgba(10,20,60,${night * .45})`; g.fillRect(0, 0, vw, vh); }
    const vg = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * .45, vw / 2, vh / 2, Math.max(vw, vh) * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = vg; g.fillRect(0, 0, vw, vh);
  }
  function jet(s) { g.beginPath(); g.moveTo(4 * s, 0); g.lineTo(-2.5 * s, -3.6 * s); g.lineTo(-1.5 * s, 0); g.lineTo(-2.5 * s, 3.6 * s); g.closePath(); }
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function drawMini(c, w, h, t) {
    c.imageSmoothingEnabled = true; c.drawImage(W.cv, 0, 0, w, h);
    const k = w / W.N;
    for (const n of W.nodes) { c.fillStyle = '#9fe9ff'; c.fillRect(n.x * k - 1, n.y * k - 1, 2, 2); }
    for (const b of W.blds) { c.fillStyle = teamCol(b.team); c.strokeStyle = '#000'; c.lineWidth = 1; c.fillRect(b.x * k - b.w * k / 2, b.y * k - b.h * k / 2, Math.max(2, b.w * k), Math.max(2, b.h * k)); }
    for (const u of W.units) { c.fillStyle = teamCol(u.team); c.beginPath(); c.arc(u.x * k, u.y * k, 1.8, 0, 7); c.fill(); }
    for (const b of W.booms) if (b.big) { c.strokeStyle = `rgba(255,190,80,${1 - b.t / 1.6})`; c.beginPath(); c.arc(b.x * k, b.y * k, 2 + b.t * 4, 0, 7); c.stroke(); }
    const ping = (t * .5) % 1; c.strokeStyle = `rgba(255,90,70,${1 - ping})`; c.lineWidth = 1.5; c.beginPath(); c.arc(330 * k, 150 * k, 3 + ping * 12, 0, 7); c.stroke();
    if (st.view) { c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.strokeRect(st.view.x0 * k, st.view.y0 * k, st.view.w * k, st.view.h * k); }
  }

  // ---------- loop ----------
  let raf = 0, last = performance.now(), visible = true, acc = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(.1, (now - last) / 1000); last = now; acc += dt;
    simWorld(dt); drawWorld();
    if (acc > .2) { tickData(acc); acc = 0; }
  }
  const api = {
    setStyle(id) { if (!STYLES.find(s => s.id === id)) return; st.style = id; hud ? hud.setStyle(id) : makeHUD(); if (hud) pushAll(); syncPanel(); },
    setFaction(f) { if (!FACTIONS[f]) return; st.faction = f; hud?.setFaction(f); hud?.setSelection(selection()); syncPanel(); },
    select(k) { st.sel = k; hud?.setSelection(selection()); syncPanel(); },
    setSize, get hud() { return hud; }
  };
  resizeBg(); makeHUD(); syncPanel(); raf = requestAnimationFrame(loop);
  return {
    api, frame() {}, resize() { resizeBg(); },
    show() { if (!visible) { visible = true; makeHUD(); last = performance.now(); raf = requestAnimationFrame(loop); } },
    hide() { visible = false; cancelAnimationFrame(raf); hud?.destroy(); hud = null; }
  };
}

// ---------- noise ----------
function hash(x, y) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y) { let s = 0, a = .5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f + i * 17.3, y * f); f *= 2; a *= .5; } return s; }

const TAB_CSS = `
.uit-page{background:#120c0a}
.uit-wrap{position:relative;width:100%;height:100%;min-height:100%;display:flex}
.uit-page{height:100%}
.uit-stage{position:relative;flex:1;min-height:100%;overflow:hidden;background:#1a2a1a}
.uit-stage.fixed{flex:none;min-height:0;box-shadow:0 0 0 1px #5e4635}
.uit-bg{position:absolute;inset:0;width:100%;height:100%;display:block}
.uit-sw{display:inline-block;width:.8em;height:.8em;border-radius:50%;margin-right:.5em;vertical-align:-1px;border:1px solid #0008}
.uit-help{font-size:12.5px;color:#e6d3c3;margin:4px 2px;line-height:1.5}
`;
