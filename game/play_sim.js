// Playtest game rules: plain-data simulation (no three.js). Units, buildings, economy, orders, combat, vision.
// The renderer reads sim.ents / sim.features and drains sim.events each frame. Port target: Godot.
import {getDef, metalYield, solarOutput, windOutput, sunAt, windAt, trackSun, trackWind, tidalOutput, baseStorage, startRes} from './play_data.js';
import {NavGrid} from './play_path.js';

const TAU = Math.PI * 2;
const wrapA = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const turnTo = (a, b, max) => { const d = wrapA(b - a); return Math.abs(d) <= max ? b : a + Math.sign(d) * max; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const UNIT_CAP = 150; // per team (≈300 total)
export const STEP = 1 / 20;

export class Sim {
  // world: {size, x0, z0, height(x,z) water at 0, metalAt(x,z), metalKind, nodes, vents, starts, wind:{dir,strength}, trees:[{x,z,r?}]}
  // teams: [{faction:'a'|'v', name, color}], opts: {mode:'commander'|'annihilation', bonus:[1,1]}
  constructor(world, teams, opts = {}) {
    this.w = world; this.mode = opts.mode || 'commander'; this.t = 0; this.nextId = 1; this.over = null;
    this.ents = new Map(); this.list = []; this.features = new Map(); this.events = []; this.pending = []; this.pathQ = [];
    this.nav = new NavGrid({height: world.height, x0: world.x0, z0: world.z0, size: world.size}, Math.max(6, world.size / 170));
    this.fogN = 128; this.fogCell = world.size / this.fogN;
    const sr = startRes(); this.teams = teams.map((t, i) => ({i, faction: t.faction, name: t.name || ('Team ' + (i + 1)), m: sr.m, e: sr.e, mMax: 1000, eMax: 1000, mIn: 0, eIn: 0, mOut: 0, eOut: 0,
      eSat: 1, scale: 1, bonus: opts.bonus?.[i] ?? 1, tech: 1, units: 0, alive: true, commander: null, kills: 0, losses: 0,
      vis: new Uint8Array(this.fogN * this.fogN), seen: new Uint8Array(this.fogN * this.fogN), radar: new Uint8Array(this.fogN * this.fogN), sonar: new Uint8Array(this.fogN * this.fogN), fullRadar: false}));
    this.env = {day: 0.28, dayLen: opts.dayLen || 360, sunAz: 0, sunElev: .5, windDir: world.wind?.dir ?? .6, windStrength: world.wind?.strength ?? .6, windBase: world.wind?.strength ?? .6};
    this.visT = 0; this.hashT = 0; this.hash = new Map(); this.HC = 64;
    (world.trees || []).forEach((tr, i) => this.addFeature({kind: 'tree', ti: i, x: tr.x, z: tr.z, e: tr.e ?? 30, m: 0, r: tr.r ?? 3, s: tr.s ?? 1, v: tr.v ?? 0}));
    world.starts.slice(0, teams.length).forEach((s, i) => {
      const c = this.spawn(i, 'commander_t1', s.x, s.z);
      c.yaw = Math.atan2((world.x0 + world.size / 2) - s.x, (world.z0 + world.size / 2) - s.z);
      this.teams[i].commander = c.id;
    });
    this.updateVision();
  }
  // ---------- helpers ----------
  def(e) { return e.def; }
  get(id) { const e = this.ents.get(id); return e && e.alive ? e : null; }
  ground(x, z) { return this.w.height(x, z); }
  surf(x, z) { return Math.max(0, this.w.height(x, z)); }
  inBounds(x, z, pad = 0) { const w = this.w; return x > w.x0 + pad && z > w.z0 + pad && x < w.x0 + w.size - pad && z < w.z0 + w.size - pad; }
  layerOf(e) {
    const d = e.def.domain;
    if (d === 'air') return 'air'; if (d === 'sub') return 'sub'; if (d === 'sea' || d === 'water_building') return 'sea';
    if (d === 'hover') return this.ground(e.x, e.z) < 0 ? 'sea' : 'ground';
    return 'ground';
  }
  navLayer(d) { return d.domain === 'air' ? 'air' : d.domain === 'sea' ? 'sea' : d.domain === 'sub' ? 'sub' : d.domain === 'hover' ? 'hover' : 'land'; }
  canHit(w, layer) { return layer === 'air' ? w.air : layer === 'sub' ? w.sub : layer === 'sea' ? (w.sea || w.ground) : w.ground; }
  emit(ev) { if (this.events.length < 4000) this.events.push(ev); }
  msg(team, text, kind = 'info') { this.emit({k: 'msg', team, text, kind}); }
  addFeature(f) { f.id = this.nextId++; f.y = this.surf(f.x, f.z); this.features.set(f.id, f); return f; }

  spawn(team, id, x, z, built = 1) {
    const f = this.teams[team].faction, def = getDef(id, f); if (!def) return null;
    const e = {id: this.nextId++, team, f, type: id, def, x, z, px: x, pz: z, y: 0, yaw: 0, vx: 0, vz: 0, hp: built >= 1 ? def.hp : Math.max(1, def.hp * .02),
      built, alive: true, orders: [], path: null, pathFor: null, wcd: def.weapons.map(() => Math.random() * .5), wt: def.weapons.map(() => 0), tgtT: Math.random() * .4, aim: 0, aimP: 0,
      layer: 'ground', speedNow: 0, work: null, workT: 0, upgrade: null, queue: [], rally: null, prod: null, panel: 0, turbine: 0, nano: null, lastHit: 0, born: this.t, bank: 0, holdT: 0, orbit: Math.random() * TAU};
    e.layer = this.layerOf(e);
    if (def.kind === 'building') { this.markBuilding(e, 1); e.y = def.placement === 'water' ? 0 : this.surf(x, z); }
    else if (def.domain === 'air') e.y = this.surf(x, z) + (built >= 1 ? def.alt : 2);
    else e.y = def.domain === 'sub' ? -3 : def.domain === 'sea' ? 0 : this.surf(x, z);
    this.ents.set(e.id, e); this.list.push(e);
    return e;
  }
  markBuilding(e, delta) {
    const d = e.def, [w, dd] = this.fp(e); const water = d.placement === 'water';
    const layers = water ? ['sea', 'hover'] : d.placement === 'shore' ? ['land', 'hover', 'sea'] : ['land', 'hover'];
    this.nav.mark(e.x, e.z, w, dd, layers, delta);
  }
  fp(e, def = e.def) { const [w, d] = def.footprint || [8, 8]; const r = Math.round((e.yaw || 0) / (Math.PI / 2)) & 1; return r ? [d, w] : [w, d]; }

  // ---------- placement ----------
  canPlace(team, id, x, z, yaw = 0, ignore = null) {
    const def = getDef(id, this.teams[team].faction); if (!def) return {ok: false, reason: 'Unknown'};
    let [w, d] = def.footprint; if (Math.round(yaw / (Math.PI / 2)) & 1) [w, d] = [d, w];
    const W = this.w;
    if (def.placement === 'node' && W.metalKind !== 'everywhere' && W.nodes?.length) {
      let best = null, bd = 18 * 18; for (const n of W.nodes) { const q = (n.x - x) ** 2 + (n.z - z) ** 2; if (q < bd) { bd = q; best = n; } }
      if (best) { x = best.x; z = best.z; }
    }
    if (def.placement === 'vent') {
      let best = null, bd = 24 * 24; for (const n of W.vents || []) { const q = (n.x - x) ** 2 + (n.z - z) ** 2; if (q < bd) { bd = q; best = n; } }
      if (!best) return {ok: false, x, z, reason: 'Needs a geothermal vent'}; x = best.x; z = best.z;
    }
    if (!this.inBounds(x, z, Math.max(w, d) / 2 + 4)) return {ok: false, x, z, reason: 'Out of bounds'};
    let water = 0, land = 0, hmin = 1e9, hmax = -1e9, deep = 0;
    for (let a = -1; a <= 1; a += .5) for (let b = -1; b <= 1; b += .5) {
      const h = this.ground(x + a * w / 2, z + b * d / 2); if (h < -.3) water++; else land++; if (h < -3) deep++;
      hmin = Math.min(hmin, h); hmax = Math.max(hmax, h);
    }
    const pl = def.placement;
    if (pl === 'water') { if (land > 0) return {ok: false, x, z, reason: 'Must be built on water'}; if ((id.includes('sub_yard') || id.includes('naval')) && deep < 20) return {ok: false, x, z, reason: 'Needs deeper water'}; }
    else if (pl === 'shore') { if (water < 4 || land < 4) return {ok: false, x, z, reason: 'Must be built on the shoreline'}; }
    else if (pl === 'node') { if (hmax - hmin > Math.max(w, d) * .8 && land) return {ok: false, x, z, reason: 'Too steep'}; }
    else { if (water > 0) return {ok: false, x, z, reason: 'Must be built on land'}; if (hmax - hmin > Math.max(w, d) * .55 + 1) return {ok: false, x, z, reason: 'Ground too steep'}; }
    // factories claim the pad of their final tier so they can always upgrade in place
    const pw = def.factory ? this.padOf(def, team)[0] : w, pd = def.factory ? this.padOf(def, team)[1] : d;
    for (const o of this.list) {
      if (!o.alive || o.def.kind !== 'building' || o === ignore) continue;
      let [ow, od] = this.fp(o); if (o.def.factory && !(ignore && ignore.def.factory)) [ow, od] = this.padOf(o.def, o.team);
      const sw = o.def.factory || def.factory ? Math.max(pw, w) : w, sd = o.def.factory || def.factory ? Math.max(pd, d) : d;
      if (Math.abs(o.x - x) * 2 < ow + sw + 1 && Math.abs(o.z - z) * 2 < od + sd + 1) return {ok: false, x, z, reason: 'Blocked by a building'};
    }
    let yieldF = 1;
    if (def.extractor) {
      yieldF = metalYield(W.metalKind, W.metalAt(x, z));
      if (yieldF < .05) return {ok: false, x, z, reason: 'No metal here', yieldF};
    }
    return {ok: true, x, z, yaw, yieldF};
  }
  padOf(def, team) {
    let d = def; for (let k = 0; k < 4 && d.upgradeTo; k++) { const n = getDef(d.upgradeTo, this.teams[team].faction); if (!n) break; d = n; }
    return d.footprint || def.footprint;
  }
  findSpot(team, id, cx, cz, maxR = 300, yaw = 0, step = 10) {
    const def = getDef(id, this.teams[team].faction); if (!def) return null;
    if (def.placement === 'node' && this.w.metalKind !== 'everywhere' && this.w.nodes?.length) {
      const ns = this.w.nodes.map(n => ({n, d: (n.x - cx) ** 2 + (n.z - cz) ** 2})).filter(o => o.d < maxR * maxR).sort((a, b) => a.d - b.d);
      for (const {n} of ns) { if (this.reserved(team, n.x, n.z, 6)) continue; const r = this.canPlace(team, id, n.x, n.z, yaw); if (r.ok) return r; }
      return null;
    }
    if (def.placement === 'vent') {
      for (const v of (this.w.vents || []).slice().sort((a, b) => ((a.x - cx) ** 2 + (a.z - cz) ** 2) - ((b.x - cx) ** 2 + (b.z - cz) ** 2))) {
        if (this.reserved(team, v.x, v.z, 6)) continue; const r = this.canPlace(team, id, v.x, v.z, yaw); if (r.ok) return r;
      }
      return null;
    }
    const s = Math.max(step, def.footprint[0] * .7);
    for (let r = 0; r <= maxR; r += s) {
      const n = Math.max(1, Math.round(r * TAU / s)), off = Math.random() * TAU;
      for (let k = 0; k < n; k++) {
        const a = off + k / n * TAU, x = Math.round((cx + Math.cos(a) * r) / 2) * 2, z = Math.round((cz + Math.sin(a) * r) / 2) * 2;
        if (this.reserved(team, x, z, def.footprint[0])) continue;
        const res = this.canPlace(team, id, x, z, yaw); if (res.ok) return res;
      }
    }
    return null;
  }
  // a build order of this team already targets this spot
  reserved(team, x, z, r) {
    for (const e of this.list) if (e.alive && e.team === team) for (const o of e.orders) if (o.type === 'build' && !o.eid && Math.abs(o.x - x) < r + 8 && Math.abs(o.z - z) < r + 8) return true;
    return false;
  }
  techOf(team) { return this.teams[team].tech; }
  canBuildType(team, id) { const d = getDef(id, this.teams[team].faction); return !!d && d.tier <= this.teams[team].tech; }

  // ---------- commands (used by input and AI) ----------
  order(ids, o, queue = false) {
    for (const id of ids) {
      const e = this.get(id); if (!e || e.built < 1) continue; const d = e.def;
      if (d.kind === 'building') {
        if (d.factory && (o.type === 'move' || o.type === 'fight' || o.type === 'patrol')) { e.rally = {x: o.x, z: o.z}; }
        else if (o.type === 'stop') { e.queue.length = 0; }
        continue;
      }
      if (o.type === 'stop') { e.orders.length = 0; e.path = null; e.forceTarget = 0; continue; }
      if ((o.type === 'build' || o.type === 'reclaim' || o.type === 'repair') && !d.builder) { if (o.type !== 'repair') continue; }
      if (o.type === 'attack') { const t = this.get(o.target); if (!t || !d.weapons.length) continue; }
      const c = {...o}; if (c.type === 'patrol') c.a = {x: e.x, z: e.z};
      if (!queue) { e.orders.length = 0; e.path = null; e.forceTarget = 0; }
      e.orders.push(c);
    }
  }
  // spread a group move/fight around a point (formation-ish)
  orderGroup(ids, type, x, z, queue = false) {
    const es = ids.map(i => this.get(i)).filter(e => e && e.def.kind === 'unit');
    const blds = ids.filter(i => this.get(i)?.def.kind === 'building');
    if (blds.length) this.order(blds, {type, x, z}, queue);
    if (!es.length) return;
    const n = es.length, cols = Math.ceil(Math.sqrt(n)), gap = Math.max(...es.map(e => e.def.size)) * 1.5 + 2;
    let cx = 0, cz = 0; es.forEach(e => { cx += e.x; cz += e.z; }); cx /= n; cz /= n;
    const a = Math.atan2(x - cx, z - cz), ca = Math.cos(a), sa = Math.sin(a);
    const slots = [];
    for (let k = 0; k < n; k++) { const r = Math.floor(k / cols), c = k % cols, lx = (c - (cols - 1) / 2) * gap, lz = -(r - (Math.ceil(n / cols) - 1) / 2) * gap; slots.push([x + lx * ca + lz * sa, z - lx * sa + lz * ca]); }
    // greedy nearest assignment
    const used = new Set();
    es.sort((p, q) => ((q.x - x) ** 2 + (q.z - z) ** 2) - ((p.x - x) ** 2 + (p.z - z) ** 2));
    for (const e of es) {
      let bi = 0, bd = 1e18; slots.forEach((s, i) => { if (used.has(i)) return; const dd = (s[0] - e.x) ** 2 + (s[1] - e.z) ** 2; if (dd < bd) { bd = dd; bi = i; } });
      used.add(bi); const [sx, sz] = slots[bi];
      this.order([e.id], {type, x: clamp(sx, this.w.x0 + 10, this.w.x0 + this.w.size - 10), z: clamp(sz, this.w.z0 + 10, this.w.z0 + this.w.size - 10)}, queue);
    }
  }
  queueUnit(fid, id, n = 1) {
    const f = this.get(fid); if (!f || !f.def.factory || !f.def.produces.includes(id)) return false;
    for (let i = 0; i < n; i++) if (f.queue.length < 60) f.queue.push(id);
    return true;
  }
  dequeueUnit(fid, id, n = 1) {
    const f = this.get(fid); if (!f) return;
    for (let i = 0; i < n; i++) { const k = f.queue.lastIndexOf(id); if (k >= 0) f.queue.splice(k, 1); else if (f.prod && this.get(f.prod)?.type === id) { this.kill(this.get(f.prod), true); f.prod = null; } }
  }
  startUpgrade(id) {
    const e = this.get(id); if (!e || !e.def.upgradeTo || e.upgrade || e.built < 1) return false;
    const to = getDef(e.def.upgradeTo, e.f); if (!to) return false;
    if (to.tier > this.teams[e.team].tech + 1) return false;
    if (e.def.kind === 'building') {
      const r = this.canPlace(e.team, e.def.upgradeTo, e.x, e.z, e.yaw, e); if (!r.ok) { if (e.team === 0) this.msg(0, 'Not enough room to upgrade: ' + r.reason, 'warn'); return false; }
      if (e.prod) { this.kill(this.get(e.prod), true); e.prod = null; }
    } else { e.orders.length = 0; e.path = null; }
    e.upgrade = {to: e.def.upgradeTo, p: 0}; return true;
  }

  // ---------- main step ----------
  step(dt = STEP) {
    if (this.over) return;
    this.t += dt;
    this.updateEnv(dt);
    this.rebuildHash();
    this.economy(dt);
    for (const e of this.list) if (e.alive && e.built >= 1) this.think(e, dt);
    this.paths();
    for (const e of this.list) if (e.alive && e.built >= 1 && e.def.kind === 'unit') this.move(e, dt);
    this.separate(dt);
    for (const e of this.list) if (e.alive && e.built >= 1 && e.def.weapons.length && !e.upgrade) this.weapons(e, dt);
    this.impacts();
    if ((this.visT -= dt) <= 0) { this.visT = .25; this.updateVision(); }
    if (this.list.some(e => !e.alive)) this.list = this.list.filter(e => e.alive);
    this.checkWin();
  }
  updateEnv(dt) {
    const v = this.env; v.day = (v.day + dt / v.dayLen) % 1;
    const sun = sunAt(v.day); v.sunAz = sun.az; v.sunElev = sun.elev;
    const w = windAt(this.t, {dir: this.w.wind?.dir ?? .6, strength: v.windBase}); v.windDir = w.dir; v.windStrength = w.strength;
  }
  rebuildHash() {
    this.hash.clear(); const H = this.HC;
    for (const e of this.list) {
      if (!e.alive) continue; const k = Math.floor(e.x / H) * 4096 + Math.floor(e.z / H);
      let a = this.hash.get(k); if (!a) this.hash.set(k, a = []); a.push(e);
    }
  }
  near(x, z, r, fn) {
    const H = this.HC, i0 = Math.floor((x - r) / H), i1 = Math.floor((x + r) / H), j0 = Math.floor((z - r) / H), j1 = Math.floor((z + r) / H);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = this.hash.get(i * 4096 + j); if (a) for (const e of a) if (e.alive) fn(e); }
  }

  // ---------- economy ----------
  economy(dt) {
    const v = this.env, T = this.teams;
    const bs = baseStorage();
    for (const t of T) { t.mIn = 0; t.eIn = 0; t.mMax = bs.m; t.eMax = bs.e; t.up = 0; t.dm = 0; t.de = 0; t.units = 0; t.tech = 1; }
    for (const e of this.list) {
      if (!e.alive) continue; const t = T[e.team], d = e.def;
      if (d.kind === 'unit' && e.built >= 1 || d.kind === 'unit' && e.built < 1) t.units++;
      if (e.built < 1) continue;
      if (d.commander || d.factory) t.tech = Math.max(t.tech, d.tier);
      t.mMax += d.storage.m; t.eMax += d.storage.e;
      let m = d.income.m, en = d.income.e;
      if (d.extractor) { if (e.yieldF === undefined) e.yieldF = metalYield(this.w.metalKind, this.w.metalAt(e.x, e.z)); m *= e.yieldF * t.eSat; }
      if (d.solar) {
        const r = trackSun(e.sun || {az: v.sunAz, elev: Math.PI / 2}, {az: v.sunAz, elev: v.sunElev}, dt, d.trackSpeed || .1); e.sun = r.st; e.align = r.align;
        en *= solarOutput(v.sunElev, r.align);
      }
      if (d.wind) {
        const r = trackWind(e.turbine, v.windDir, dt, d.yawSpeed || .25); e.turbine = r.yaw; e.align = r.align;
        en *= windOutput(v.windStrength, r.align, this.ground(e.x, e.z));
      }
      if (d.tidal) en *= tidalOutput(this.t);
      if (d.converter) { e.on = e.on ?? true; if (t.e < t.eMax * .08) e.on = false; else if (t.e > t.eMax * .25) e.on = true; if (!e.on) { m = 0; e.idle = true; } else { m *= t.eSat; t.up += d.upkeep.e; } }
      else t.up += d.upkeep.e;
      if (e.upgrade) { m *= .5; en *= .5; }
      t.mIn += m * t.bonus; t.eIn += en * t.bonus;
    }
    // demand from build work
    const jobs = [];
    for (const e of this.list) {
      if (!e.alive || e.built < 1) continue; const d = e.def;
      if (d.factory && !e.upgrade && e.prod) { const p = this.get(e.prod); if (p && p.built < 1) jobs.push({who: e, tgt: p, bp: d.buildPower}); }
      if (e.upgrade && d.buildPower) jobs.push({who: e, tgt: e, bp: d.buildPower, up: true});
      if (e.work) {
        const tg = this.get(e.work);
        if (tg) { if (tg.upgrade) jobs.push({who: e, tgt: tg, bp: d.buildPower, up: true}); else if (tg.built < 1) jobs.push({who: e, tgt: tg, bp: d.buildPower}); else if (tg.def.factory && tg.prod) { const p = this.get(tg.prod); if (p) jobs.push({who: e, tgt: p, bp: d.buildPower}); } }
      }
    }
    for (const j of jobs) {
      const td = j.up ? getDef(j.tgt.upgrade.to, j.tgt.f) : j.tgt.def; j.td = td; j.k = j.bp * dt / td.buildTime;
      const t = T[j.who.team]; t.dm += td.cost.m * j.k; t.de += td.cost.e * j.k;
    }
    for (const t of T) {
      const am = t.m + t.mIn * dt, ae = t.e + t.eIn * dt, up = t.up * dt;
      // upkeep and build work share the energy that is there (nothing gets priority, so no dead-lock at zero)
      const re = (up + t.de) > 0 ? clamp(ae / (up + t.de), 0, 1) : 1, rm = t.dm > 0 ? clamp(am / t.dm, 0, 1) : 1;
      t.eSat = up > 0 ? re : 1;
      t.scale = Math.min(rm, re);
      const upPaid = up * re;
      t.mOut = t.dm * t.scale / dt; t.eOut = (t.de * t.scale + upPaid) / dt;
      t.m = clamp(am - t.dm * t.scale, 0, t.mMax); t.e = clamp(ae - upPaid - t.de * t.scale, 0, t.eMax);
      t.stall = t.scale < .99 && (t.dm > 0 || t.de > 0);
    }
    for (const j of jobs) {
      const s = T[j.who.team].scale, k = j.k * s; j.who.nanoOn = s > 0.01; j.who.nanoT = j.tgt.id;
      if (j.up) { j.tgt.upgrade.p += k; if (j.tgt.upgrade.p >= 1) this.finishUpgrade(j.tgt); }
      else {
        const was = j.tgt.built; j.tgt.built = Math.min(1, j.tgt.built + k); j.tgt.hp = Math.min(j.td.hp, j.tgt.hp + j.td.hp * k);
        if (was < 1 && j.tgt.built >= 1) this.finishBuild(j.tgt);
      }
    }
  }
  finishBuild(e) {
    e.built = 1; const d = e.def;
    if (d.domain === 'air') e.y = this.surf(e.x, e.z) + d.alt * .3;
    if (d.kind === 'unit') {
      const fac = this.get(e.from);
      if (fac) { if (fac.prod === e.id) fac.prod = null; const r = fac.rally; if (r) this.order([e.id], {type: 'fight', x: r.x + (Math.random() - .5) * 30, z: r.z + (Math.random() - .5) * 30}); }
      this.emit({k: 'done', id: e.id, team: e.team, type: e.type});
    } else {
      this.emit({k: 'built', id: e.id, team: e.team, type: e.type});
      if (d.factory && !e.rally) { const fw = this.fwd(e); e.rally = {x: e.x + fw[0] * (d.footprint[1] + 30), z: e.z + fw[1] * (d.footprint[1] + 30)}; }
    }
  }
  finishUpgrade(e) {
    const to = getDef(e.upgrade.to, e.f), frac = e.hp / e.def.hp;
    if (e.def.kind === 'building') this.markBuilding(e, -1);
    e.type = e.upgrade.to; e.def = to; e.hp = Math.max(1, frac) * to.hp; e.upgrade = null;
    e.wcd = to.weapons.map(() => 0); e.wt = to.weapons.map(() => 0);
    if (to.kind === 'building') this.markBuilding(e, 1);
    this.emit({k: 'upgraded', id: e.id, team: e.team, type: e.type});
    if (e.team === 0) this.msg(0, `${to.label} upgrade complete`, 'good');
  }
  fwd(e) { return [Math.sin(e.yaw), Math.cos(e.yaw)]; }

  // ---------- behaviour ----------
  think(e, dt) {
    const d = e.def;
    if (d.kind === 'building') { if (d.factory && !e.upgrade) this.factory(e); return; }
    e.work = null; e.nanoOn = false;
    if (e.upgrade) { e.goal = null; return; }
    const o = e.orders[0];
    e.goal = null; e.engage = false; e.forceTarget = 0;
    if (!o) { this.idle(e); return; }
    const done = () => { e.orders.shift(); e.path = null; if (o.type === 'patrol' || (o.type === 'fight' && o.loop)) {} };
    switch (o.type) {
      case 'move': if (this.arrived(e, o.x, o.z)) done(); else e.goal = [o.x, o.z]; break;
      case 'fight': {
        e.engage = true;
        const t = this.get(e.wt[0]);
        if (t && t.team !== e.team && this.dist(e, t) > d.maxRange * .85 && d.domain !== 'air') e.goal = [t.x, t.z];
        else if (t && d.maxRange && this.dist(e, t) <= d.maxRange * .85 && d.domain !== 'air') e.goal = null;
        else if (this.arrived(e, o.x, o.z)) done(); else e.goal = [o.x, o.z];
        if (d.domain === 'air' && t) e.goal = [t.x, t.z];
        break; }
      case 'patrol': {
        e.engage = true; const tgt = o.leg ? o.a : o;
        const t = this.get(e.wt[0]);
        if (t && d.maxRange && this.dist(e, t) > d.maxRange * .85) e.goal = [t.x, t.z];
        else if (t && d.maxRange) e.goal = null;
        else if (this.arrived(e, tgt.x, tgt.z)) { o.leg = !o.leg; e.path = null; } else e.goal = [tgt.x, tgt.z];
        if (d.builder && !t) this.autoHelp(e, 250);
        break; }
      case 'attack': {
        const t = this.get(o.target); if (!t) { done(); break; }
        e.forceTarget = t.id; const r = d.maxRange * .85;
        if (d.domain === 'air' || this.dist(e, t) > r) e.goal = [t.x, t.z];
        break; }
      case 'guard': {
        const t = this.get(o.target); if (!t || t.team !== e.team) { done(); break; }
        e.engage = true;
        if (d.builder && (t.built < 1 || t.upgrade || t.prod || t.hp < t.def.hp)) { this.workOn(e, t); break; }
        const en = this.get(e.wt[0]);
        if (en && this.dist(en, t) < 300) { if (this.dist(e, en) > d.maxRange * .85) e.goal = [en.x, en.z]; }
        else if (this.dist(e, t) > 40 + t.def.size) e.goal = [t.x + Math.sin(e.id) * 20, t.z + Math.cos(e.id) * 20];
        break; }
      case 'build': this.doBuild(e, o, done); break;
      case 'repair': { const t = this.get(o.target); if (!t || !(t.built < 1 || t.upgrade || t.hp < t.def.hp) || !d.builder) { done(); break; } this.workOn(e, t); break; }
      case 'reclaim': {
        const f = this.features.get(o.fid); if (!f) { done(); break; }
        const r = d.buildRange + (f.r || 4);
        if (Math.hypot(f.x - e.x, f.z - e.z) > r) { e.goal = [f.x, f.z]; break; }
        e.nanoOn = true; e.nanoF = f.id; e.nanoT = null;
        const rate = d.buildPower * .05 * dt, t = this.teams[e.team];
        if (f.m > 0) { const take = Math.min(f.m, rate); f.m -= take; t.m = Math.min(t.mMax, t.m + take); }
        if (f.e > 0) { const take = Math.min(f.e, rate * 4); f.e -= take; t.e = Math.min(t.eMax, t.e + take); }
        if (f.m <= .01 && f.e <= .01) { this.features.delete(f.id); this.emit({k: 'unfeature', id: f.id}); done(); }
        break; }
      default: done();
    }
  }
  idle(e) {
    const d = e.def;
    if (d.domain === 'air' && !d.hover) { e.goal = null; }
    // idle units chase a bit when shot at from out of range
    if (e.retal && this.t - e.lastHit < 3 && d.maxRange) { const a = this.get(e.retal); if (a && this.dist(e, a) < d.maxRange + 120 && a.def.domain !== 'air') e.goal = [a.x, a.z]; }
  }
  autoHelp(e, r) {
    let best = null, bd = r * r;
    this.near(e.x, e.z, r, o => { if (o.team === e.team && (o.built < 1 || o.hp < o.def.hp * .95) && o !== e) { const q = (o.x - e.x) ** 2 + (o.z - e.z) ** 2; if (q < bd) { bd = q; best = o; } } });
    if (best) this.workOn(e, best);
  }
  workOn(e, t) {
    const r = e.def.buildRange + t.def.size * .6;
    if (this.dist(e, t) > r) { e.goal = [t.x, t.z]; return; }
    e.work = t.id; e.nanoT = t.id; e.nanoF = null;
    if (t.built >= 1 && !t.upgrade && !t.prod && t.hp < t.def.hp) { t.hp = Math.min(t.def.hp, t.hp + t.def.hp * e.def.buildPower * STEP / t.def.buildTime * 1.5); e.nanoOn = true; }
  }
  doBuild(e, o, done) {
    const d = e.def, bd = getDef(o.id, e.f);
    if (!bd) { done(); return; }
    if (o.eid) {
      const t = this.get(o.eid); if (!t || t.built >= 1) { done(); return; }
      this.workOn(e, t); return;
    }
    const r = d.buildRange + bd.size * .5;
    if (Math.hypot(o.x - e.x, o.z - e.z) > r) { e.goal = [o.x, o.z]; return; }
    if (!this.canBuildType(e.team, o.id)) { if (e.team === 0) this.msg(0, `${bd.label} needs tech level ${bd.tier}`, 'warn'); done(); return; }
    // an unfinished frame of the same type right here? help it
    for (const b of this.list) if (b.alive && b.team === e.team && b.type === o.id && b.built < 1 && Math.abs(b.x - o.x) < 2 && Math.abs(b.z - o.z) < 2) { o.eid = b.id; return; }
    const res = this.canPlace(e.team, o.id, o.x, o.z, o.yaw || 0);
    if (!res.ok) { if (e.team === 0) this.msg(0, `Can't build ${bd.label}: ${res.reason}`, 'warn'); done(); return; }
    const b = this.spawn(e.team, o.id, res.x, res.z, 0); b.yaw = o.yaw || 0; b.yieldF = res.yieldF;
    this.markBuilding(b, -1); this.markBuilding(b, 1); b.y = bd.placement === 'water' ? 0 : this.surf(b.x, b.z);
    o.eid = b.id; this.emit({k: 'start', id: b.id});
    // push own units out of the footprint
    const [w, dd] = this.fp(b);
    this.near(b.x, b.z, Math.max(w, dd), u => {
      if (u.def.kind !== 'unit' || u.def.domain === 'air' || u === e) return;
      if (Math.abs(u.x - b.x) * 2 < w + u.def.size && Math.abs(u.z - b.z) * 2 < dd + u.def.size && !u.orders.length) {
        const a = Math.atan2(u.x - b.x, u.z - b.z); this.order([u.id], {type: 'move', x: b.x + Math.sin(a) * (w + 10), z: b.z + Math.cos(a) * (dd + 10)});
      }
    });
    this.workOn(e, b);
  }
  factory(f) {
    if (f.prod) { const p = this.get(f.prod); if (!p) f.prod = null; else return; }
    if (!f.queue.length) return;
    const t = this.teams[f.team], id = f.queue[0], d = getDef(id, f.f);
    if (!d) { f.queue.shift(); return; }
    if (t.units >= UNIT_CAP) { f.capped = true; return; }
    f.capped = false; f.queue.shift();
    const fw = this.fwd(f), off = f.def.footprint[1] / 2 + d.size * .6 + 2;
    let x = f.x + fw[0] * off, z = f.z + fw[1] * off;
    if (d.domain === 'air') { x = f.x; z = f.z; }
    const u = this.spawn(f.team, id, x, z, 0); u.yaw = f.yaw; u.from = f.id; f.prod = u.id;
    if (d.domain === 'air') u.y = this.surf(x, z) + 6;
  }
  arrived(e, x, z) { return (e.x - x) ** 2 + (e.z - z) ** 2 < (e.def.size * .6 + 3) ** 2 * (e.def.domain === 'air' ? 4 : 1); }
  dist(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

  // ---------- movement ----------
  paths() {
    let budget = 8;
    while (this.pathQ.length && budget-- > 0) {
      const e = this.pathQ.shift(); if (!e.alive || !e.goal) { e.pathPending = false; continue; }
      e.path = this.nav.path(this.navLayer(e.def), e.x, e.z, e.goal[0], e.goal[1]); e.pathFor = e.goal.slice(); e.pathPending = false;
      if (!e.path) { e.path = []; e.stuckGoal = (e.stuckGoal || 0) + 1; if (e.stuckGoal > 2 && e.orders[0] && ['move', 'fight'].includes(e.orders[0].type)) { e.orders.shift(); e.stuckGoal = 0; } }
    }
  }
  move(e, dt) {
    const d = e.def; e.px = e.x; e.pz = e.z;
    if (d.domain === 'air') return this.fly(e, dt);
    let tx, tz;
    if (e.goal) {
      const g = e.goal;
      if (!e.pathFor || Math.abs(e.pathFor[0] - g[0]) + Math.abs(e.pathFor[1] - g[1]) > 12 || !e.path) {
        if (!e.pathPending) { e.pathPending = true; this.pathQ.push(e); }
        if (!e.path) { e.speedNow *= .8; return this.applyMove(e, dt, null); }
      }
      while (e.path.length && (e.path[0][0] - e.x) ** 2 + (e.path[0][1] - e.z) ** 2 < (d.size * .5 + 4) ** 2 && e.path.length > 1) e.path.shift();
      if (e.path.length) [tx, tz] = e.path[0];
    }
    if (tx === undefined) { e.speedNow = Math.max(0, e.speedNow - d.speed * 2 * dt); return this.applyMove(e, dt, null); }
    const want = Math.atan2(tx - e.x, tz - e.z), diff = Math.abs(wrapA(want - e.yaw));
    e.yaw = turnTo(e.yaw, want, d.turn * dt);
    const remain = Math.hypot(tx - e.x, tz - e.z);
    const slow = e.path.length === 1 ? clamp(remain / (d.size + 6), .25, 1) : 1;
    const target = d.speed * slow * (diff > 1.2 ? 0 : Math.cos(diff * .9)) * (e.upgrade ? 0 : 1);
    e.speedNow += clamp(target - e.speedNow, -d.speed * 3 * dt, d.speed * 1.5 * dt);
    this.applyMove(e, dt, true);
  }
  applyMove(e, dt, moving) {
    const L = this.navLayer(e.def), s = e.speedNow;
    if (s > 0.01) {
      const nx = e.x + Math.sin(e.yaw) * s * dt, nz = e.z + Math.cos(e.yaw) * s * dt;
      if (this.nav.okAt(L, nx, nz)) { e.x = nx; e.z = nz; e.stuck = 0; }
      else if (this.nav.okAt(L, nx, e.z)) e.x = nx; else if (this.nav.okAt(L, e.x, nz)) e.z = nz;
      else { e.speedNow = 0; if ((e.stuck = (e.stuck || 0) + dt) > 1) { e.path = null; e.pathFor = null; e.stuck = 0; } }
    }
    if (!this.nav.okAt(L, e.x, e.z)) { // pushed into a wall: nudge to nearest open cell
      const c = this.nav.nearestOk(L, this.nav.ci(e.x), this.nav.cj(e.z), 4);
      if (c) { const [cx, cz] = this.nav.center(c[0], c[1]); e.x += (cx - e.x) * .2; e.z += (cz - e.z) * .2; }
    }
    const d = e.def;
    e.y = d.domain === 'sub' ? -3.5 : d.domain === 'sea' ? 0 : d.domain === 'hover' ? this.surf(e.x, e.z) + .6 : this.ground(e.x, e.z);
    e.layer = this.layerOf(e); e.vx = (e.x - e.px) / dt; e.vz = (e.z - e.pz) / dt;
  }
  fly(e, dt) {
    const d = e.def, hover = d.hover || d.builder;
    let g = e.goal;
    if (!g) {
      if (hover) { e.speedNow = Math.max(0, e.speedNow - d.speed * dt); }
      else { // circle around hold point
        if (!e.hold) e.hold = [e.x, e.z];
        e.orbit += dt * d.speed / 60; g = [e.hold[0] + Math.cos(e.orbit) * 60, e.hold[1] + Math.sin(e.orbit) * 60];
      }
    } else e.hold = [g[0], g[1]];
    if (g) {
      const want = Math.atan2(g[0] - e.x, g[1] - e.z), dist = Math.hypot(g[0] - e.x, g[1] - e.z);
      const dy = wrapA(want - e.yaw); e.bank = clamp(dy * 1.4, -1, 1);
      e.yaw = turnTo(e.yaw, want, d.turn * dt * (hover ? 1.5 : 1));
      let sp = d.speed;
      if (hover) sp = d.speed * clamp(dist / 40, 0, 1) * (Math.abs(dy) > 1 ? .3 : 1);
      if (e.def.weapons.some(w => w.type === 'bomb') && dist < 30) { e.bombPass = 1.5; }
      e.speedNow += clamp(sp - e.speedNow, -d.speed * dt * 1.5, d.speed * dt);
    } else e.bank *= .9;
    if (!hover) e.speedNow = Math.max(e.speedNow, d.speed * .55);
    if (e.bombPass > 0) { e.bombPass -= dt; }
    e.x = clamp(e.x + Math.sin(e.yaw) * e.speedNow * dt, this.w.x0 + 5, this.w.x0 + this.w.size - 5);
    e.z = clamp(e.z + Math.cos(e.yaw) * e.speedNow * dt, this.w.z0 + 5, this.w.z0 + this.w.size - 5);
    const want = this.surf(e.x, e.z) + d.alt; e.y += (want - e.y) * Math.min(1, dt * 1.5);
    e.layer = 'air'; e.vx = (e.x - e.px) / dt; e.vz = (e.z - e.pz) / dt;
  }
  separate(dt) {
    for (const e of this.list) {
      if (!e.alive || e.def.kind !== 'unit' || e.built < 1 || e.def.domain === 'air') continue;
      const r = e.def.size * .45, L = this.navLayer(e.def);
      this.near(e.x, e.z, r + 12, o => {
        if (o === e || o.def.kind !== 'unit' || o.def.domain === 'air' || (o.def.domain === 'sub') !== (e.def.domain === 'sub')) return;
        const dx = e.x - o.x, dz = e.z - o.z, dd = dx * dx + dz * dz, rr = r + o.def.size * .45;
        if (dd < rr * rr && dd > 1e-4) {
          const k = (rr - Math.sqrt(dd)) / Math.sqrt(dd) * .5 * Math.min(1, dt * 8) * (o.built < 1 ? 2 : 1);
          const nx = e.x + dx * k, nz = e.z + dz * k; if (this.nav.okAt(L, nx, nz)) { e.x = nx; e.z = nz; }
        }
      });
      // stay out of building footprints (except the one being built for it)
    }
  }

  // ---------- vision ----------
  updateVision() {
    const N = this.fogN, C = this.fogCell, x0 = this.w.x0, z0 = this.w.z0;
    for (const t of this.teams) { t.vis.fill(0); t.radar.fill(0); t.sonar.fill(0); t.fullRadar = false; t.fullSonar = false; }
    const stamp = (arr, x, z, r) => {
      const ci = Math.floor((x - x0) / C), cj = Math.floor((z - z0) / C), R = Math.ceil(r / C), R2 = (r / C) ** 2;
      for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) {
        const dj = j - cj, w = Math.floor(Math.sqrt(Math.max(0, R2 - dj * dj)));
        const a = Math.max(0, ci - w), b = Math.min(N - 1, ci + w); if (a <= b) arr.fill(1, j * N + a, j * N + b + 1);
      }
    };
    for (const e of this.list) {
      if (!e.alive || e.built < 1) continue; const t = this.teams[e.team], d = e.def;
      stamp(t.vis, e.x, e.z, d.sight);
      if (d.radar) { if (d.radar > this.w.size * 1.5) t.fullRadar = true; else stamp(t.radar, e.x, e.z, d.radar); }
      if (d.sonar) { if (d.sonar > this.w.size * 1.5) t.fullSonar = true; else stamp(t.sonar, e.x, e.z, d.sonar); }
    }
    for (const t of this.teams) { const s = t.seen, v = t.vis; for (let i = 0; i < s.length; i++) if (v[i]) s[i] = 1; }
  }
  cell(x, z) { const N = this.fogN; const i = clamp(Math.floor((x - this.w.x0) / this.fogCell), 0, N - 1), j = clamp(Math.floor((z - this.w.z0) / this.fogCell), 0, N - 1); return j * N + i; }
  // 2 = seen, 1 = radar blip, 0 = hidden
  detect(team, e) {
    if (e.team === team) return 2; const t = this.teams[team], c = this.cell(e.x, e.z);
    if (e.layer === 'sub') { const k = 1 - (e.def.stealth || 0); if (t.sonar[c] || t.fullSonar) return t.vis[c] && this.nearOwn(team, e, 80 * k) ? 2 : 1; return t.vis[c] && this.nearOwn(team, e, 60 * k) ? 2 : 0; }
    if (t.vis[c]) return 2;
    if (t.radar[c] || t.fullRadar || (e.layer === 'sea' && t.sonar[c])) return e.def.kind === 'building' && e.def.radar === 0 && false ? 0 : 1;
    return 0;
  }
  nearOwn(team, e, r) { let f = false; this.near(e.x, e.z, r, o => { if (o.team === team) f = true; }); return f; }

  // ---------- combat ----------
  weapons(e, dt) {
    const d = e.def;
    e.tgtT -= dt;
    const retarget = e.tgtT <= 0; if (retarget) e.tgtT = .35 + Math.random() * .15;
    for (let i = 0; i < d.weapons.length; i++) {
      const w = d.weapons[i]; e.wcd[i] -= dt;
      let t = null;
      if (e.forceTarget) { const f = this.get(e.forceTarget); if (f && this.canHit(w, f.layer)) t = f; }
      if (!t) {
        t = this.get(e.wt[i]);
        if (t && (!this.canHit(w, t.layer) || !this.inRange(e, t, w, 1.25) || !this.detect(e.team, t))) t = null;
        if (!t && retarget) t = this.acquire(e, w);
        e.wt[i] = t ? t.id : 0;
      }
      if (i === 0 && t) { e.aim = Math.atan2(t.x - e.x, t.z - e.z); e.aimP = Math.atan2((t.y - e.y), this.dist(e, t)); }
      if (!t || e.wcd[i] > 0 || !this.inRange(e, t, w, 1)) continue;
      if (w.type === 'bomb') { if (Math.hypot(t.x - e.x, t.z - e.z) > 30) continue; }
      const tm = this.teams[e.team];
      if (w.energyPerShot || w.metalPerShot) { if (tm.e < (w.energyPerShot || 0) * 1.2 || tm.m < (w.metalPerShot || 0)) { e.wcd[i] = .5; continue; } tm.e -= w.energyPerShot || 0; tm.m -= w.metalPerShot || 0; }
      e.wcd[i] = w.reload * (0.92 + Math.random() * .16);
      this.fire(e, i, w, t);
    }
    if (!d.weapons.length) return;
  }
  inRange(e, t, w, slack) {
    const dd = this.dist(e, t), r = w.range * slack + t.def.size * .4;
    return dd <= r && dd >= (w.minRange || 0);
  }
  acquire(e, w) {
    const d = e.def; let best = null, bs = 1e18;
    const R = w.range + 40, consider = o => {
      if (o.team === e.team || !o.alive || o.built < .02) return;
      if (w.buildingsOnly && o.def.kind !== 'building') return;
      if (!this.canHit(w, o.layer)) return;
      const dd = this.dist(e, o); if (dd > R * (e.engage ? 1 : 1) || dd < (w.minRange || 0)) return;
      if (!this.detect(e.team, o)) return;
      let s = dd; if (o.def.weapons.length) s *= .6; if (o.def.commander) s *= .8; if (w.buildingsOnly) s = -o.def.cost.m;
      if (s < bs) { bs = s; best = o; }
    };
    if (R > 600) { for (const o of this.list) consider(o); } else this.near(e.x, e.z, R, consider);
    return best;
  }
  fire(e, wi, w, t) {
    const ty = w.type, from = {x: e.x, y: e.y + (e.def.domain === 'air' ? -1 : e.def.size * .45), z: e.z};
    let tx = t.x, tz = t.z, ty2 = t.y + (t.def.domain === 'air' ? 0 : Math.min(3, t.def.size * .3));
    const dd = Math.hypot(tx - from.x, tz - from.z);
    let T = dd / 170, guided = true;
    if (/laser|beam/.test(ty)) T = dd / 500;
    else if (/rail|sniper/.test(ty)) T = dd / 400;
    else if (/cannon|shell|gun(?!ship)/.test(ty)) { T = dd / 120; guided = false; }
    else if (/flak/.test(ty)) T = dd / 260;
    else if (/missile|rocket/.test(ty)) { T = clamp(dd / 110, .6, 3.5); guided = !/rocket/.test(ty) || t.layer === 'air'; }
    else if (/nuke/.test(ty)) { T = clamp(dd / 150, 6, 22); guided = false; }
    else if (/arty|artillery|plasma|mortar|howitzer/.test(ty)) { T = clamp(1.2 + dd / 260, 1.5, 6); guided = false; }
    else if (/torp/.test(ty)) { T = Math.max(.5, dd / 70); ty2 = t.layer === 'sub' ? -3 : -.5; }
    else if (/depth/.test(ty)) { T = 1.4; guided = true; }
    else if (/bomb/.test(ty)) { T = Math.sqrt(2 * Math.max(4, e.y - this.surf(t.x, t.z)) / 30); guided = false; }
    if (!guided && t.def.kind === 'unit') { tx += t.vx * T * .8; tz += t.vz * T * .8; }
    const spread = guided ? 0 : (/arty|artillery|plasma|mortar|nuke/.test(ty) ? dd * .035 : /bomb/.test(ty) ? 4 : dd * .01);
    const n = w.salvo || 1;
    for (let k = 0; k < n; k++) {
      let ix = tx + (Math.random() - .5) * 2 * spread, iz = tz + (Math.random() - .5) * 2 * spread;
      if (/bomb/.test(ty)) { const fw = this.fwd(e); ix = e.x + fw[0] * (e.speedNow * T * .85 + (k - (n - 1) / 2) * 9); iz = e.z + fw[1] * (e.speedNow * T * .85 + (k - (n - 1) / 2) * 9); }
      const iy = /torp/.test(ty) ? ty2 : guided ? ty2 : Math.max(this.surf(ix, iz), t.def.domain === 'air' ? ty2 : 0);
      const delay = k * (/rocket|missile/.test(ty) ? .12 : /bomb/.test(ty) ? .18 : .08);
      this.pending.push({t: this.t + T + delay, x: ix, y: iy, z: iz, dmg: w.dmg, aoe: w.aoe || 0, team: e.team, tgt: guided ? t.id : 0, w, src: e.id});
      this.emit({k: 'shot', src: e.id, wi, type: ty, from, to: {x: ix, y: iy, z: iz}, T, delay, tgt: t.id, aoe: w.aoe || 0, dmg: w.dmg, air: t.layer === 'air', vel: {x: Math.sin(e.yaw) * e.speedNow, z: Math.cos(e.yaw) * e.speedNow}});
    }
  }
  impacts() {
    if (!this.pending.length) return;
    const keep = [];
    for (const p of this.pending) {
      if (p.t > this.t) { keep.push(p); continue; }
      if (p.tgt) { const t = this.get(p.tgt); if (t) { p.x = t.x; p.z = t.z; p.y = t.y; this.damage(t, p.dmg, p.team, p.src); } }
      if (p.aoe > 0 || !p.tgt) this.splash(p);
      if (p.w?.type === 'nuke') this.emit({k: 'nuke', x: p.x, y: p.y, z: p.z, aoe: p.aoe});
    }
    this.pending = keep;
  }
  splash(p) {
    const r = Math.max(p.aoe, 3);
    this.near(p.x, p.z, r + 20, o => {
      if (o.id === p.tgt || o.team === p.team) return;
      if (!this.canHit(p.w || {ground: true, sea: true}, o.layer)) return;
      const dd = Math.hypot(o.x - p.x, o.z - p.z) - o.def.size * .4;
      if (dd > r) return;
      const k = p.aoe > 0 ? 1 - Math.max(0, dd) / r * .7 : 1;
      this.damage(o, p.dmg * k, p.team, p.src);
    });
    if (p.aoe > 6) for (const f of this.features.values()) if (f.kind === 'tree' && (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < p.aoe * p.aoe * .3 && !f.burnt) { f.burnt = true; f.e *= .3; this.emit({k: 'treeburn', id: f.id}); }
  }
  damage(e, dmg, team, src) {
    if (!e.alive) return; e.hp -= dmg; e.lastHit = this.t; if (src) e.retal = src;
    if (e.hp <= 0) { const s = this.get(src); if (s) this.teams[s.team].kills++; this.kill(e); }
  }
  kill(e, silent = false) {
    if (!e || !e.alive) return; e.alive = false; this.ents.delete(e.id);
    const d = e.def, t = this.teams[e.team]; t.losses++;
    if (d.kind === 'building') this.markBuilding(e, -1);
    if (e.prod) { const p = this.get(e.prod); if (p) this.kill(p, true); }
    this.emit({k: 'die', id: e.id, team: e.team, type: e.type, x: e.x, y: e.y, z: e.z, size: d.size, domain: d.domain, silent, built: e.built});
    if (silent) return;
    if (e.built > .3) {
      const wm = d.cost.m * (d.kind === 'building' ? .4 : .5) * e.built;
      if (wm > 4 && d.domain !== 'sub') this.addFeature({kind: 'wreck', x: e.x, z: e.z, m: wm, e: 0, r: d.size * .5, src: e.type, f: e.f, yaw: e.yaw, size: d.size});
    }
    const boom = d.deathAoe ? {aoe: d.deathAoe, dmg: d.deathAoe * 18} : d.commander ? {aoe: 110, dmg: 2600} : d.deathBoom ? {aoe: d.size * d.deathBoom, dmg: 1500 * d.deathBoom} : null;
    if (boom) { this.pending.push({t: this.t + .05, x: e.x, y: e.y, z: e.z, dmg: boom.dmg, aoe: boom.aoe, team: -1, tgt: 0, w: {ground: true, sea: true, sub: true}, src: 0}); this.emit({k: 'bigboom', x: e.x, y: e.y, z: e.z, aoe: boom.aoe}); }
    if (d.commander && this.teams[e.team].commander === e.id) this.teams[e.team].commander = null;
  }
  checkWin() {
    if (this.t < 2) return;
    for (const t of this.teams) {
      if (!t.alive) continue;
      let lost;
      if (this.mode === 'commander') lost = !t.commander || !this.get(t.commander);
      else lost = !this.list.some(e => e.alive && e.team === t.i && e.built >= 1);
      if (lost) { t.alive = false; this.msg(t.i, `${t.name} has been defeated`, 'bad'); }
    }
    const alive = this.teams.filter(t => t.alive);
    if (alive.length <= 1) { this.over = {winner: alive[0]?.i ?? -1, t: this.t}; this.emit({k: 'over', winner: this.over.winner}); }
  }
  stats() {
    const per = this.teams.map(t => ({faction: t.faction, m: Math.round(t.m), e: Math.round(t.e), mIn: +t.mIn.toFixed(1), eIn: +t.eIn.toFixed(1), mOut: +t.mOut.toFixed(1), eOut: +t.eOut.toFixed(1), tech: t.tech, units: 0, buildings: 0, building: 0, kills: t.kills, losses: t.losses, alive: t.alive, commander: !!t.commander}));
    for (const e of this.list) if (e.alive) { const p = per[e.team]; if (e.built < 1) p.building++; else if (e.def.kind === 'unit') p.units++; else p.buildings++; }
    return {t: +this.t.toFixed(1), ents: this.list.length, features: this.features.size, pending: this.pending.length, over: this.over, day: +this.env.day.toFixed(2), sunElev: +this.env.sunElev.toFixed(2), wind: +this.env.windStrength.toFixed(2), teams: per};
  }
}
