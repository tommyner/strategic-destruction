// Match audio: turns the state and events of a running match into interface sounds, unit answers, engine loops and ambience.
// Owned by the sound designer. Weapons and explosions are triggered by fx.js. Reads the sim, never changes game rules.
//   const audio = createGameAudio({snd, sim, view, team, meta, autoplay});   // meta = the MAPS entry
//   audio.event(ev)            every sim event, once, also in fast-forward
//   audio.update(dt, {x, z, dist, yaw, speed, paused})   every frame, before view.events()
//   audio.ui('click' | 'tab' | 'error' | 'speed' | ...)   audio.over(won)   audio.dispose()
// Orders and upgrades are heard by listening on sim.order / sim.startUpgrade of this match (undone in dispose()).
const CLS = d => d.commander ? 'commander' : d.kind === 'building' ? 'building' : d.builder ? 'builder' : d.air || d.domain === 'air' ? 'air' : d.domain === 'sea' ? 'sea' : d.domain === 'sub' ? 'sub' : d.domain === 'hover' ? 'hover'
  : d.tier >= 3 ? 'heavy' : d.legs || /bot|titan|walker/.test(d.id || '') ? 'bot' : 'vehicle';
const ENG = (d, id, e) => d.domain === 'air' || d.air ? (/gunship|fortress|builder/.test(id) ? 'rotor' : /bomber|radar|torpedo|seaplane|flying_boat/.test(id) ? 'bomber' : 'jet') : d.domain === 'sea' ? (d.tier >= 2 ? 'ship' : 'boat') : d.domain === 'sub' || e.layer === 'sub' ? 'sub' : d.domain === 'hover' ? 'hover'
  : /bot|titan|walker|commander/.test(id) ? (d.tier >= 3 ? 'giant' : 'walk') : /scout|radar|jammer|builder|aa_|rocket/.test(id) ? 'wheel' : d.tier >= 3 || /heavy|siege/.test(id) ? 'heavy' : 'track';
const KIND = {move: 'move', patrol: 'move', guard: 'move', stop: 'move', attack: 'atk', fight: 'atk', launch: 'atk', build: 'build', assist: 'build', repair: 'build', reclaim: 'build'};
// biome text -> ambience layers {layer: strength}; water adds waves near the shore
export function ambienceOf(meta = {}) {
  const b = (meta.biome || '').toLowerCase(), w = (meta.weather || '').toLowerCase(), A = {}; let sea = 1;
  if (/moon/.test(b) || /none|vacuum/.test(w)) return {A: {void: 1}, sea: 0};
  if (/metal/.test(b)) { A.hum = 1; A.wind = .35; sea = .5; } else if (/volcan/.test(b)) { A.lava = 1; A.wind = .5; sea = 0; } else if (/crystal|alien/.test(b)) { A.crystal = 1; A.wind = .4; }
  else if (/jungle/.test(b)) A.jungle = 1; else if (/swamp/.test(b)) { A.marsh = 1; A.wind = .3; } else if (/savanna/.test(b)) { A.dry = 1; A.wind = .3; } else if (/steppe|desert|badland/.test(b)) { A.wind = .9; A.dry = .35; }
  else if (/arctic|alpine/.test(b)) A.gale = .7; else if (/highland/.test(b)) { A.gale = .5; A.birds = .4; } else if (/storm/.test(b)) A.gale = .8; else { A.birds = .9; A.wind = .5; }
  if (/arch|island|coast|ocean|continent|atoll/.test(b)) sea = 1.3; if (/rain/.test(w)) A.rain = .8; if (/storm|lightning/.test(w) && !/sand/.test(w)) { A.rain = 1; A.gale = Math.max(A.gale || 0, .8); delete A.birds; } if (/sand/.test(w)) { A.gale = 1; delete A.wind; }
  return {A, sea};
}

export function createGameAudio({snd, sim, view, team = 0, meta = {}, autoplay = false}) {
  const fac = sim.teams[team].faction === 'v' ? 'v' : 'a', cool = {}, {A, sea} = ambienceOf(meta); let time = 0, selSig = '', scanT = 0, ambT = 0, shortT = 0, nag = 45, over = false, cam = {x: 0, z: 0, dist: 150, yaw: 0}, wet = 0, ackT = -9, dead = false;
  const once = (k, gap) => { if (time - (cool[k] ?? -1e9) < gap) return false; cool[k] = time; return true; };
  const ui = (n, gap = .1, o) => !dead && once(n, gap) && snd.ui(n, n === 'speed' ? {rate: Math.pow(2, Math.log2(cam.speed || 1) * .17), ...o} : o);
  const lead = ids => { let best = null, s = -1; for (const id of ids) { const e = sim.get(id); if (!e || !e.alive || e.team !== team) continue; const q = (e.def.commander ? 1e3 : 0) + (e.def.kind === 'unit' ? 100 : 0) + (e.def.size || 0); if (q > s) { s = q; best = e; } } return best; };
  // a busy commander hears each further answer more softly, and after a flurry only the order tick
  let busy = 0, busyT = 0, lastAck = ''; const calm = () => { busy = Math.max(0, busy - (time - busyT) * .55); busyT = time; return busy; };
  const answer = (ids, kind) => { if (dead || time - ackT < .3) return; const e = lead(ids); if (!e) return; const n = calm(); if (n > 4 && !e.def.commander) return; ackT = time; busy = n + 1; const v = (e.type === lastAck && n > .5 ? .65 : 1) / (1 + .3 * n); lastAck = e.type;
    if (e.def.kind === 'building') { if (kind === 'sel') snd.flat(`bsel_${fac}_${e.type}`, {gap: .12, v, rate: 1 + (Math.random() - .5) * .04}); return; }
    snd.voice(fac, e.type, CLS({...e.def, id: e.type}), kind === 'atk' && !e.def.armed ? 'move' : kind, {v}) || kind === 'sel' && ui('select', .1); };
  // sound of something the player owns at a place: softer when it is far from the view, never silent
  const near = e => .35 + .65 * snd.fall(Math.hypot(e.x - cam.x, cam.dist * .4, e.z - cam.z)), startup = e => { const t = e.def.tier || 1; if (time - (cool['b' + e.type] ?? -99) < 6) return ui('done', 1.5, {v: .4}); if (!once('bld', t > 2 ? 0 : .35)) return; cool['b' + e.type] = time; return snd.flat(`bld_${fac}_${e.type}`, {gap: .3, v: near(e), rate: 1 + (Math.random() - .5) * .03}) || ui('done', 1.2, {v: .6}); };
  // the player's own orders (the AI steers other units, or this side in autoplay)
  const order0 = sim.order, up0 = sim.startUpgrade, own = {order: Object.hasOwn(sim, 'order'), up: Object.hasOwn(sim, 'startUpgrade')};
  if (!autoplay) {
    sim.order = function (ids, o, ...r) { const L = Array.isArray(ids) ? ids : [ids], mine = o && !o.exit && sim.get(L[0])?.team === team && (!view?.selected || view.selected.has(L[0])); if (mine) /* the sim sends new units off by itself: no answer */ { if (o.type === 'build') ui('place', .08); else if (o.type !== 'assist') ui('order', .08); answer(L, KIND[o.type] || 'move'); } return order0.call(this, ids, o, ...r); };
    sim.startUpgrade = function (id, ...r) { const ok = up0.call(this, id, ...r); if (ok && sim.get(id)?.team === team) { ui('upstart', .4); const to = sim.get(id).def.upgradeTo; if (to) want(to); } return ok; };
  }
  // ---------- engines: one loop per class and faction stands for all such units near the camera ----------
  const mix = new Map(), KEYS = ['track', 'walk', 'hover', 'rotor', 'jet', 'ship', 'sub', 'nano', 'wheel', 'heavy', 'giant', 'bomber', 'boat'].flatMap(c => ['a', 'v'].map(f => `eng_${c}_${f}`)), TOP = 4;
  function engines(paused) {
    for (const m of mix.values()) { m.p = 0; m.x = 0; m.s = 0; m.n = 0; }
    if (!paused) {
      const ey = cam.dist * .4, R = 260 + cam.dist * .8, rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
      const put = (key, g, side, size) => { let m = mix.get(key); if (!m) mix.set(key, m = {p: 0, x: 0, s: 0, n: 0}); m.p += g * g; m.x += g * g * side; m.s += g * g * size; m.n++; };
      for (const e of sim.list) {
        if (!e.alive || e.built < 1) continue; const dx = e.x - cam.x, dz = e.z - cam.z; if (Math.abs(dx) > R || Math.abs(dz) > R) continue; const d = e.def, unit = d.kind === 'unit', nano = e.nanoOn; if (!unit && !nano || view?.vis && view.vis(e) !== 2) continue;
        const D = Math.hypot(dx, ey - (e.y || 0), dz), side = (dx * rx + dz * rz) / Math.max(60, D), k = snd.fall(D) ** 1.3, z = d.size || 6;
        if (unit) { const air = d.domain === 'air' || d.air, mv = air ? (e.down === 1 ? (e.speedNow > 4 ? .5 : 0) : 1) : e.speedNow > .5 ? .55 + .45 * Math.min(1, e.speedNow / (d.speed || 10)) : d.domain === 'hover' ? .3 : 0; if (mv) put(`eng_${ENG(d, e.type, e)}_${e.f}`, k * mv * Math.min(1.5, .35 + z / 22), side, z); }
        if (nano) put(`eng_nano_${e.f}`, k * .7, side, 9);
      }
    }
    const L = [...mix].filter(m => m[1].p > .0009).sort((a, b) => b[1].p - a[1].p).slice(0, TOP).map(m => m[0]);
    // all engines together never get louder than about one near vehicle, however large the army is
    const lvl = m => Math.min(.8, m.p ** .36 * .7), sum = Math.sqrt(L.reduce((a, k) => a + lvl(mix.get(k)) ** 2, 0)), cap = sum > .75 ? .75 / sum : 1;
    for (const [key, m] of mix) { const on = L.includes(key), g = on ? lvl(m) * cap * (key.startsWith('eng_nano') ? .8 : 1) : 0; snd.loop(key, key, g, on ? m.x / m.p * .85 : 0, on ? Math.max(.72, Math.min(1.25, 1.22 - m.s / m.p / 60)) : 1); }
  }
  function ambient() {
    const z = Math.min(1, cam.dist / 420), r = 25 + cam.dist * .45; let n = 0; if (sea) for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * Math.sqrt(i / 8); if (sim.ground(cam.x + Math.cos(a) * q, cam.z + Math.sin(a) * q) < -.2) n++; }
    const has = sim.w?.hasWater !== false && meta.id !== 'cinder_throne'; wet += ((has ? n / 9 : 0) - wet) * .4;
    for (const k in A) { const far = k === 'wind' || k === 'gale' ? .75 + .5 * z : k === 'rain' || k === 'void' || k === 'hum' ? 1 - .2 * z : 1 - .55 * z; snd.loop('amb_' + k, 'amb_' + k, over ? A[k] * .5 : A[k] * far, 0, 1, 'ambience'); }
    if (sea && has) snd.loop('amb_waves', 'amb_waves', Math.min(1, wet * 1.6) * sea * (1 - .45 * z), 0, 1, 'ambience');
  }
  // the commander calls out when it takes real damage; samples of every type this side owns or is building are prepared in time
  let chp = null; const hurt = () => { const c = cmd(); if (c && !autoplay && once('hurt', 5)) snd.voice(fac, c.type, 'commander', 'hurt'); }, cmd = () => sim.list.find(e => e.alive && e.team === team && e.def.commander), wanted = new Set();
  function want(id, first = false) {
    if (wanted.has(id)) return; wanted.add(id); if (!/_t\d$/.test(id) || !/^commander/.test(id)) for (const k of ['bld', 'bsel']) snd.want(`${k}_${fac}_${id}`, first);
    for (const k of ['sel', 'move', 'atk', 'build', 'hurt', 'upg']) if (k !== 'build' || /builder|commander/.test(id)) snd.want(`vox_${fac}_${id}_${k}`, first);
  }
  function watch() { for (const e of sim.list) if (e.team === team) { want(e.type); if (e.queue) for (const q of e.queue) want(q.id || q.type || q); } const c = cmd(); if (c) { if (chp && chp[0] === c.type && c.hp < chp[1] - c.def.hp * .025) hurt(); chp = [c.type, c.hp]; } }
  // when the frames stop coming (another tab of the page, a lost view) the loops must not drone on; the next update starts them again
  let beat = performance.now(); const guard = setInterval(() => { if (snd.loops?.size && performance.now() - beat > 1500) snd.stopLoops(); }, 500); guard.unref?.();
  const audio = {
    ui,
    event(ev) {
      if (dead || over && ev.k !== 'over') return; const mine = ev.team === team;
      switch (ev.k) {
        case 'over': if (!over) { over = true; if (!autoplay) audio.over(ev.winner === team); } break;
        case 'start': { const e = sim.get(ev.id); if (e && e.team === team && !e.def.wall) ui('start', .5); break; }
        case 'built': if (mine) { const e = sim.get(ev.id), d = e?.def; if (!d || d.wall && !once('wall', 1.5)) break; startup(e); if ((d.tier >= 3 || d.factory) && !autoplay) ui('done', 1, {v: .55, rate: d.tier >= 3 ? .84 : 1}); } break;
        case 'done': if (mine) { const e = sim.get(ev.id), d = e?.def; if (!d) break; if (d.tier >= 3 && once('v' + ev.type, 8)) snd.voice(fac, ev.type, CLS({...d, id: ev.type}), 'sel', {v: 1.1, delay: .35}); ui('unit', 1.2, {v: d.tier >= 3 ? 1.1 : .55, rate: d.tier >= 3 ? .84 : 1}); } break;
        case 'upgraded': if (mine) { const e = sim.get(ev.id), d = e?.def; if (!d) break; if (d.commander) { snd.voice(fac, ev.type, 'commander', 'upg', {v: 1.1}); ui('upbig', .5, {v: .5}); } else { ui(d.tier >= 3 || d.factory ? 'upbig' : 'up', .3, {rate: 1.12 - .06 * d.tier}); snd.flat(`bld_${fac}_${ev.type}`, {delay: d.tier >= 3 || d.factory ? .9 : .5, v: near(e) * .8, gap: .3}); } } break;
        case 'power': if (mine) { const e = sim.get(ev.id); ui(ev.on ? 'pwron' : 'pwroff', .15, {rate: e ? 1.15 - .06 * (e.def.tier || 1) : 1}); } break;
        case 'destroy': if (ev.team === team && !autoplay) ui(ev.on ? 'alert' : 'pwron', .3); break;
        case 'assist': if (mine && !autoplay) { ui('assist', .25); answer(ev.ids || [], 'build'); } break;
        case 'ammo': if (mine && sim.get(ev.id)?.def.silo) ui('ready', 1); break;
        case 'armed': ui('launch', 2); break; // both sides are told about launches in text
        case 'msg': if (ev.team === team) { if (/commander is under attack/i.test(ev.text)) { ui('cmdr', 8); hurt(); } else if (/under attack/i.test(ev.text)) ui('alert', 12); } break;
      }
    },
    over(won) { over = true; snd.ui(won ? 'victory' : 'defeat'); },
    update(dt, c = {}) {
      if (dead) return; beat = performance.now(); time += dt; Object.assign(cam, c); snd.setRate(cam.paused ? 0 : cam.speed || 1); if (!snd.live()) return;
      if (!autoplay && view?.selected) { const S = view.selected, sig = S.size + ':' + (S.values().next().value ?? ''); if (sig !== selSig) { selSig = sig; if (S.size) { if (lead(S)) answer(S, 'sel'); else ui('select', .1); } } }
      if ((scanT -= dt) <= 0) { scanT = .15; engines(cam.paused || over); }
      if ((ambT -= dt) <= 0) { ambT = .4; ambient(); watch(); const s = over || cam.paused ? '' : sim.teams[team].short; shortT = s ? shortT + .4 : 0; if (shortT > 2.5 && !autoplay) { if (time - (cool.low ?? -1e9) > nag && ui(s === 'metal' ? 'lowm' : 'lowe', 1)) { cool.low = time; shortT = 0; nag = Math.min(300, nag * 1.7); } } }
    },
    dispose() { if (dead) return; dead = true; clearInterval(guard); if (!autoplay) { if (own.order) sim.order = order0; else delete sim.order; if (own.up) sim.startUpgrade = up0; else delete sim.startUpgrade; } snd.source?.(null); snd.setRate(1); snd.stopLoops(); }
  };
  // render this side's sounds first, so the first click already answers
  for (const k of ['alert', 'cmdr', 'start', 'done', 'unit', 'up', 'upstart', 'lowm', 'lowe', 'error', 'launch', 'ready', 'victory', 'defeat', 'tab', 'speed', 'pwron', 'pwroff', 'assist', 'upbig']) snd.want('ui_' + k, k !== 'victory' && k !== 'defeat'); for (const k in A) snd.want('amb_' + k); if (sea) snd.want('amb_waves'); for (const k of KEYS) snd.want(k);
  for (const id of ['commander_t1', 'metal_extractor', 'solar_tracker', 'wind_turbine', 'bot_lab_t1', 'tank_factory_t1', 'builder_bot', 'builder_vehicle'].reverse()) want(id, true); // front of the queue, commander first
  if (!autoplay) for (const c of ['commander', 'builder', 'building', 'bot', 'vehicle', 'air', 'hover', 'sea', 'heavy', 'sub']) for (const k of ['sel', 'move']) snd.want(`ack_${fac}_${c}_${k}`);
  return audio;
}
