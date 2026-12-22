// Playtest game rules: plain-data simulation (no three.js). Units, buildings, economy, orders, combat, vision.
// The renderer reads sim.ents / sim.features and drains sim.events each frame. Port target: Godot.
import {getDef, getPerk, metalYield, solarOutput, windOutput, sunAt, windAt, trackSun, trackWind, tidalOutput, baseStorage, startRes} from './play_data.js';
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
      vis: new Uint8Array(this.fogN * this.fogN), seen: new Uint8Array(this.fogN * this.fogN), radar: new Uint8Array(this.fogN * this.fogN), sonar: new Uint8Array(this.fogN * this.fogN), radarLo: new Uint8Array(this.fogN * this.fogN), sonarLo: new Uint8Array(this.fogN * this.fogN), fullRadar: false, jam: new Uint8Array(this.fogN * this.fogN), alertT: -99}));
    this.env = {day: 0.28, dayLen: opts.dayLen || 360, sunAz: 0, sunElev: .5, windDir: world.wind?.dir ?? .6, windStrength: world.wind?.strength ?? .6, windBase: world.wind?.strength ?? .6};
    this.strikes = []; this.shields = []; this.shotId = 0; this.hasVents = !!world.vents?.length; this.hasWater = world.hasWater !== false && this.scanWater();
    this.visT = 0; this.hashT = 0; this.perks = this.teams.map(t => { const o = {}; for (const id of ['dug_in', 'steady_aim', 'deep_veins', 'masonry', 'slipstream', 'first_blood', 'scavengers', 'quick_rise', 'low_signature', 'skimmers']) o[id] = getPerk(t.faction, id); return o; }); this.hash = new Map(); this.HC = 64;
    (world.trees || []).forEach((tr, i) => this.addFeature({kind: 'tree', ti: i, x: tr.x, z: tr.z, e: tr.e ?? 30, m: tr.m || 0, r: Math.min(5, tr.r ?? 3), s: tr.s ?? 1, v: tr.v ?? 0}));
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
  scanWater() { const w = this.w; let n = 0; for (let j = 1; j < 40; j++) for (let i = 1; i < 40; i++) if (w.height(w.x0 + i / 40 * w.size, w.z0 + j / 40 * w.size) < -2.5) n++; return n > 12; }
  layerOf(e) {
    const d = e.def.domain;
    if (d === 'amphib') return this.ground(e.x, e.z) < -Math.max(2.5, e.def.size * .32) ? 'sub' : 'ground'; // submerged on the sea floor
    if (d === 'sub' && e.surfT > 0) return 'sea';
    if (e.def.kind === 'building' && e.wet) return 'sea';
    if (d === 'air') return 'air'; if (d === 'sub') return 'sub'; if (d === 'sea' || d === 'water_building') return 'sea';
    if (d === 'hover') return this.ground(e.x, e.z) < 0 ? 'sea' : 'ground';
    return 'ground';
  }
  navLayer(d) { return d.domain === 'air' ? 'air' : d.domain === 'sea' ? 'sea' : d.domain === 'sub' ? 'sub' : d.domain === 'hover' ? 'hover' : d.domain === 'amphib' ? 'amphib' : 'land'; }
  canHit(w, layer) { return layer === 'air' ? w.air : layer === 'sub' ? w.sub : layer === 'sea' ? (w.sea || w.ground) : w.ground; }
  emit(ev) { if (this.events.length < 4000) this.events.push(ev); }
  msg(team, text, kind = 'info') { this.emit({k: 'msg', team, text, kind}); }
  addFeature(f) { f.id = this.nextId++; f.y = this.surf(f.x, f.z); this.features.set(f.id, f); return f; }

  spawn(team, id, x, z, built = 1) {
    const f = this.teams[team].faction, def = getDef(id, f); if (!def) return null;
    const e = {id: this.nextId++, team, f, type: id, def, x, z, px: x, pz: z, y: 0, yaw: 0, vx: 0, vz: 0, hp: built >= 1 ? def.hp : Math.max(1, def.hp * .02),
      built, alive: true, orders: [], path: null, pathFor: null, wcd: def.weapons.map(() => Math.random() * .5), wt: def.weapons.map(() => 0), tgtT: Math.random() * .4, aim: 0, aimP: 0,
      layer: 'ground', speedNow: 0, work: null, workT: 0, upgrade: null, queue: [], rally: null, prod: null, panel: 0, turbine: 0, nano: null, lastHit: -99, kills: 0, tr: 0, tp: 0, ammo: 0, ammoP: 0, idleT: 0, stallT: 0, born: this.t, bank: 0, holdT: 0, orbit: Math.random() * TAU};
    if (def.shield) { e.sh = def.shield.hp; e.shDown = 0; }
    if (def.mine) e.charges = def.weapons.find(w => w.charges)?.charges || 6;
    if (def.kind === 'building') { e.wet = def.placement === 'water' || (def.placement !== 'land' && def.placement !== 'shore' && this.ground(x, z) < -.3); this.markBuilding(e, 1); e.y = this.buildingY(e); }
    e.layer = this.layerOf(e);
    if (def.kind === 'building') { /* placed above */ }
    else if (def.domain === 'air') e.y = this.surf(x, z) + (built >= 1 ? def.alt : 2);
    else e.y = def.domain === 'sub' ? -3 : def.domain === 'sea' ? 0 : this.surf(x, z);
    this.ents.set(e.id, e); this.list.push(e);
    return e;
  }
  buildingY(e) { return e.def.placement === 'water' ? 0 : e.def.extractor ? this.ground(e.x, e.z) : this.surf(e.x, e.z); }
  markBuilding(e, delta) {
    const d = e.def, [w, dd] = this.fp(e); const water = e.wet; if (d.mine) return;
    const layers = water ? (d.placement === 'water' ? ['sea', 'hover'] : ['sea', 'hover', 'amphib', 'land']) : d.placement === 'shore' ? ['land', 'hover', 'sea', 'amphib'] : ['land', 'hover', 'amphib'];
    this.nav.mark(e.x, e.z, w, dd, layers, delta);
  }
  fp(e, def = e.upgrade && e.def.kind === 'building' ? getDef(e.upgrade.to, e.f) || e.def : e.def) { const [w, d] = def.footprint || [8, 8]; const r = Math.round((e.yaw || 0) / (Math.PI / 2)) & 1; return r ? [d, w] : [w, d]; }

  // ---------- placement ----------
  canPlace(team, id, x, z, yaw = 0, ignore = null) {
    const def = getDef(id, this.teams[team].faction); if (!def) return {ok: false, reason: 'Unknown'};
    const W = this.w, pl = def.placement;
    if (pl === 'node' && W.metalKind !== 'everywhere' && W.nodes?.length) {
      let best = null, bd = 18 * 18; for (const n of W.nodes) { const q = (n.x - x) ** 2 + (n.z - z) ** 2; if (q < bd) { bd = q; best = n; } }
      if (best) { x = best.x; z = best.z; }
    }
    if (pl === 'vent') {
      let best = null, bd = 24 * 24; for (const n of W.vents || []) { const q = (n.x - x) ** 2 + (n.z - z) ** 2; if (q < bd) { bd = q; best = n; } }
      if (!best) return {ok: false, x, z, reason: 'Needs a geothermal vent'}; x = best.x; z = best.z;
    }
    // shipyards turn themselves so that the slipway points at open water
    const ships = def.factory && def.produces.some(p => getDef(p, def.f)?.sea);
    if (ships && !ignore) {
      const dd = Math.max(...def.footprint) / 2; let best = -1, by = yaw;
      for (let k = 0; k < 4; k++) { const y = yaw + k * Math.PI / 2; let s = 0; for (const q of [6, 14, 24, 38, 60, 85]) if (this.ground(x + Math.sin(y) * (dd + q), z + Math.cos(y) * (dd + q)) < -2.4 && this.inBounds(x + Math.sin(y) * (dd + q), z + Math.cos(y) * (dd + q), 8)) s += q > 50 ? .6 : q > 20 ? 1 : 2; if (s > best) { best = s; by = y; } }
      yaw = by; if (best < 4) return {ok: false, x, z, yaw, reason: 'No open water in front of the slipway'};
    }
    let [w, d] = def.footprint; if (Math.round(yaw / (Math.PI / 2)) & 1) [w, d] = [d, w];
    const no = (reason, o = {}) => ({ok: false, x, z, yaw, reason, ...o});
    if (!this.inBounds(x, z, Math.max(w, d) / 2 + 4)) return no('Out of bounds');
    if (!ignore) {
      let water = 0, land = 0, hmin = 1e9, hmax = -1e9, deep = 0;
      for (let a = -1; a <= 1; a += .5) for (let b = -1; b <= 1; b += .5) {
        const h = this.ground(x + a * w / 2, z + b * d / 2); if (h < -.3) water++; else land++; if (h < -3) deep++;
        hmin = Math.min(hmin, h); hmax = Math.max(hmax, h);
      }
      const steep = Math.max(w, d) * .3 + 2.2;
      if (pl === 'water') { if (land > 0) return no('Must be built on water'); if (/sub_yard|naval/.test(id) && !def.mine && deep < 20) return no('Needs deeper water'); }
      else if (pl === 'shore') { if (water < 4 || land < 4) return no('Must be built on the shoreline'); }
      else if (pl === 'node') { if (hmax - hmin > Math.max(w, d) * .8 && land) return no('Too steep'); }
      else if (pl === 'any') { if (water && land) return no('Must be fully on land or fully on water'); if (land && hmax - hmin > steep) return no('Ground too steep'); }
      else { if (water > 0) return no('Must be built on land'); if (hmax - hmin > steep) return no('Ground too steep'); }
    }
    // nothing but its own kind of building may cover a metal deposit or a vent
    if (!ignore && !def.wall && !def.mine) {
      if (!def.extractor && W.metalKind !== 'everywhere') for (const n of W.nodes || []) if (Math.abs(n.x - x) < w / 2 + 5 && Math.abs(n.z - z) < d / 2 + 5) return no('Keep the metal deposit free');
      if (pl !== 'vent') for (const n of W.vents || []) if (Math.abs(n.x - x) < w / 2 + 5 && Math.abs(n.z - z) < d / 2 + 5) return no('Keep the vent free');
    }
    // upgrading an own extractor by building the better one on top of it
    if (def.extractor) for (const o of this.list) if (o.alive && o !== ignore && o.def.extractor && Math.abs(o.x - x) < 5 && Math.abs(o.z - z) < 5 && this.knows(team, o)) {
      if (o.team === team && o.built >= 1 && !o.upgrade && o.def.upgradeTo === id) return {ok: true, x: o.x, z: o.z, yaw: 0, yieldF: o.yieldF, over: o.id};
      return no(o.team === team ? (o.upgrade ? 'Already upgrading' : 'Already has an extractor') : 'Enemy extractor here');
    }
    // whatever can be upgraded claims the pad of its final tier so the upgrade always fits; factories also keep
    // a free lane in front
    const grows = q => q.factory || !!q.upgradeTo, pad = !ignore && grows(def) ? this.padOf(def, team) : [w, d], lane = def.factory && !def.produces.every(p => getDef(p, def.f)?.air) ? this.laneOf(x, z, yaw, pad, ships) : null;
    for (const o of this.list) {
      if (!o.alive || o.def.kind !== 'building' || o === ignore || !this.knows(team, o)) continue;
      let [ow, od] = this.fp(o); const of = o.def.factory, og = !ignore && grows(o.def); if (og) [ow, od] = this.padOf(o.def, o.team);
      const sw = Math.max(pad[0], w), sd = Math.max(pad[1], d), gap = o.def.wall || def.wall ? -.2 : ignore ? 0 : def.size > 12 || o.def.size > 12 ? 4 : 1;
      if (Math.abs(o.x - x) * 2 < ow + sw + gap && Math.abs(o.z - z) * 2 < od + sd + gap) return no((og || pad[0] > w) && !(Math.abs(o.x - x) * 2 < this.fp(o)[0] + w + 1 && Math.abs(o.z - z) * 2 < this.fp(o)[1] + d + 1) ? of || def.factory ? 'Too close: factories need room to upgrade' : 'Too close: leaves no room for a later upgrade' : 'Blocked by a building');
      if (o.def.mine || def.mine) continue;
      if (lane && Math.abs(o.x - lane.x) * 2 < ow + lane.w && Math.abs(o.z - lane.z) * 2 < od + lane.d) return no('A building blocks the factory exit');
      if (of && o.team === team && !ignore) { if (o.lane === undefined || o.laneYaw !== o.yaw) { o.laneYaw = o.yaw; o.lane = o.def.produces.every(p => getDef(p, o.f)?.air) ? null : this.laneOf(o.x, o.z, o.yaw, this.padOf(o.def, o.team), o.def.produces.some(p => getDef(p, o.f)?.sea)); } const l = o.lane; if (l && Math.abs(l.x - x) * 2 < l.w + w && Math.abs(l.z - z) * 2 < l.d + d) return no('Blocks a factory exit'); }
    }
    if (lane && !ignore && !ships) { let bad = 0; for (const q of [4, 12, 20]) if (!this.nav.okAt('land', x + Math.sin(yaw) * (pad[1] / 2 + q), z + Math.cos(yaw) * (pad[1] / 2 + q))) bad++; if (bad > 1) return no('No room for units to leave the factory'); }
    let yieldF = 1;
    if (def.extractor) {
      yieldF = metalYield(W.metalKind, W.metalAt(x, z));
      if (yieldF < .05) return no('No metal here', {yieldF});
    }
    return {ok: true, x, z, yaw, yieldF};
  }
  // free strip in front of a factory where finished units drive out
  laneOf(x, z, yaw, pad, ships = false) { const L = ships ? 60 : 18, k = Math.round(yaw / (Math.PI / 2)) & 1, q = pad[1] / 2 + L / 2, sx = Math.sin(yaw), sz = Math.cos(yaw); return {x: x + sx * q, z: z + sz * q, w: k ? L : pad[0] * .6, d: k ? pad[0] * .6 : L}; }
  // room a factory keeps free around itself: the size of its final tier, so every upgrade fits
  padOf(def, team) {
    let d = def; for (let k = 0; k < 5 && d.upgradeTo; k++) { const n = getDef(d.upgradeTo, this.teams[team].faction); if (!n) break; d = n; }
    return d.footprint || def.footprint;
  }
  findSpot(team, id, cx, cz, maxR = 300, yaw = 0, step = 10, good = null) {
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
        const res = this.canPlace(team, id, x, z, yaw); if (res.ok && (!good || good(res))) return res;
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
  // ids this builder may start right now on this map (the build menu and the AI both use it)
  legalBuilds(e) {
    const T = this.teams[e.team], wet = this.hasWater;
    return (e.def.builds || []).filter(id => { const d = getDef(id, e.f); if (!d || /_t[234]$/.test(id) || d.tier > T.tech) return false; if (d.placement === 'vent') return this.hasVents; return wet || !(d.placement === 'water' || d.placement === 'shore'); });
  }
  // does this side know about that building (own, in sight now, or seen before)
  knows(team, o) { return o.team === team || this.teams[team].vis[this.cell(o.x, o.z)] === 1 || !!(o.known & (1 << team)); }
  canBuildType(team, id) { const d = getDef(id, this.teams[team].faction); return !!d && d.tier <= this.teams[team].tech; }

  // ---------- commands (used by input and AI) ----------
  order(ids, o, queue = false) {
    for (const id of ids) {
      const e = this.get(id); if (!e || e.built < 1) continue; const d = e.def;
      if (d.kind === 'building') {
        if (d.factory && (o.type === 'move' || o.type === 'fight' || o.type === 'patrol')) { e.rally = {x: o.x, z: o.z}; }
        else if (o.type === 'stop') { e.queue.length = 0; e.forceTarget = 0; if (e.upgrade) this.cancelUpgrade(e.id); }
        else if (o.type === 'launch') this.launch(e.id, o.x, o.z);
        else if (o.type === 'attack') { const t = this.get(o.target); if (t && d.silo) this.launch(e.id, t.x, t.z); else if (t && d.armed && t.team !== e.team) e.forceTarget = t.id; }
        continue;
      }
      if (e.upgrade) { if (o.type === 'stop') this.cancelUpgrade(e.id); continue; }
      if (o.type === 'stop') { e.orders.length = 0; e.path = null; e.forceTarget = 0; continue; }
      if ((o.type === 'build' || o.type === 'reclaim' || o.type === 'repair') && !d.builder) { if (o.type !== 'repair') continue; }
      if (o.type === 'attack') { const t = this.get(o.target); if (!t || !d.armed || t.team === e.team) continue; }
      const c = {...o}; if (c.type === 'patrol') c.a = {x: e.x, z: e.z};
      if (!queue) { e.orders.length = 0; e.path = null; e.forceTarget = 0; }
      e.stallT = 0; e.help = 0; if (e.orders.length < 200) e.orders.push(c);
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
    for (let i = 0; i < n; i++) { const k = f.queue.lastIndexOf(id); if (k >= 0) f.queue.splice(k, 1); else if (f.prod && this.get(f.prod)?.type === id) this.scrapProd(f); }
  }
  // take an unfinished unit off the line: what went into it comes back
  scrapProd(f) { const p = this.get(f.prod); f.prod = null; if (!p) return; this.refund(p.team, p.def, p.built); this.kill(p, true); }
  refund(team, d, k) { const t = this.teams[team]; t.m = Math.min(t.mMax, t.m + d.cost.m * k); t.e = Math.min(t.eMax, t.e + d.cost.e * k); }
  cancelUpgrade(id) {
    const e = this.get(id); if (!e?.upgrade) return false; const b = e.def.kind === 'building'; this.refund(e.team, getDef(e.upgrade.to, e.f), e.upgrade.p);
    if (b) this.markBuilding(e, -1); e.upgrade = null; if (b) this.markBuilding(e, 1); if (e.team === 0) this.msg(0, `${e.def.label}: upgrade cancelled, resources returned`, 'info'); return true;
  }
  startUpgrade(id) {
    const e = this.get(id); if (!e || !e.def.upgradeTo || e.upgrade || e.built < 1) return false;
    const to = getDef(e.def.upgradeTo, e.f); if (!to) return false;
    const tech = this.teams[e.team].tech; if (to.tier > (e.def.factory || e.def.commander ? tech + 1 : tech)) { if (e.team === 0) this.msg(0, `${to.label} needs tech tier ${e.def.factory || e.def.commander ? to.tier - 1 : to.tier}`, 'warn'); return false; }
    if (e.def.kind === 'building') {
      const r = this.canPlace(e.team, e.def.upgradeTo, e.x, e.z, e.yaw, e); if (!r.ok) { if (e.team === 0) this.msg(0, 'Not enough room to upgrade: ' + r.reason, 'warn'); return false; }
      if (e.prod) { const p = this.get(e.prod); if (p) e.queue.unshift(p.type); this.scrapProd(e); } // built again once the upgrade is done
    } else { e.orders.length = 0; e.path = null; }
    // a building takes the ground of its next tier right away, so nobody parks where it is about to grow
    const b = e.def.kind === 'building'; if (b) this.markBuilding(e, -1); e.upgrade = {to: e.def.upgradeTo, p: 0}; if (b) { this.markBuilding(e, 1); this.level(e); }
    this.emit({k: 'upgrade', id: e.id, team: e.team}); return true;
  }

  // ---------- faction perks (numbers live in economy.js, FACTION[f].perks) ----------
  perk(e, id) { return this.perks[e.team][id]; }
  braced(e) { const p = this.perks[e.team].dug_in || this.perks[e.team].steady_aim; return !!p && e.def.kind === 'unit' && e.built >= 1 && (e.still || 0) >= p.holdTime; }
  rangeMul(e, w) { const p = this.perks[e.team].steady_aim; return p && w.range < 99999 && e.def.kind === 'unit' && (e.still || 0) >= p.holdTime ? p.rangeMult : 1; }
  ambushReady(e) { const p = this.perks[e.team].first_blood; return !!p && e.def.kind === 'unit' && e.def.armed && e.built >= 1 && this.t - Math.max(e.lastFire ?? e.born, e.lastHit, e.born) >= p.quietTime; }
  slipping(e) { const p = this.perks[e.team].slipstream; return !!p && e.def.kind === 'unit' && e.speedNow >= p.minSpeedFrac * e.def.speed && e.speedNow > .5; }
  boosted(e) { return e.boostT > this.t ? this.perks[e.team].skimmers?.boostMult || 1 : 1; }
  veins(e) { const p = this.perks[e.team].deep_veins; return p && e.def.extractor ? 1 + p.maxBonus * Math.min(1, (e.age || 0) / p.rampTime) : 1; }
  perkStep(e, dt) {
    if (e.def.kind === 'unit') { e.still = e.speedNow < .4 && !e.upgrade ? (e.still || 0) + dt : 0; return; }
    if (e.def.extractor) e.age = (e.age || 0) + dt;
    const p = this.perks[e.team].masonry; if (p && e.hp < e.def.hp && this.t - e.lastHit > p.quietTime) { e.hp = Math.min(e.def.hp, e.hp + e.def.hp * p.regenFrac * dt); e.mend = this.t; }
  }
  recycleFrac(team) { return this.perks[team].quick_rise?.recycleFrac || .3; } // everyone may dismantle, one side gets far more back

  // ---------- main step ----------
  step(dt = STEP) {
    if (this.over && !this.free) return; // free: the match is decided, the world just runs on
    this.t += dt;
    this.updateEnv(dt); if (this.t - (this.shipT || -9) > .5) { this.shipT = this.t; this.shields = this.list.filter(e => e.alive && e.def.shield && e.built >= 1); this.walls = this.list.filter(e => e.alive && e.def.wall && e.built > .3); this.amiss = this.list.filter(e => e.alive && e.def.antiMissile && e.built >= 1); }
    this.rebuildHash();
    this.economy(dt);
    for (const e of this.list) if (e.alive && e.built >= 1) { this.think(e, dt); this.perkStep(e, dt); if (e.def.commander && e.hp < e.def.hp && this.t - e.lastHit > 6) e.hp = Math.min(e.def.hp, e.hp + e.def.hp * .003 * dt); if (e.surfT > 0) e.surfT -= dt; }
    this.paths();
    for (const e of this.list) if (e.alive && e.built >= 1 && e.def.kind === 'unit') this.move(e, dt);
    this.separate(dt);
    for (const e of this.list) if (e.alive && e.built >= 1 && e.def.weapons.length && !(e.upgrade && e.def.kind === 'building')) this.weapons(e, dt);
    this.impacts(); this.strikeStep(dt);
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
    for (const t of T) { t.mIn = 0; t.eIn = 0; t.mMax = bs.m; t.eMax = bs.e; t.up = 0; t.dm = 0; t.de = 0; t.am = 0; t.ae = 0; t.units = 0; t.tech = 1; }
    for (const e of this.list) {
      if (!e.alive) continue; const t = T[e.team], d = e.def;
      if (d.kind === 'unit' && e.built >= 1 || d.kind === 'unit' && e.built < 1) t.units++;
      if (e.built < 1) continue;
      if (d.commander || d.factory) t.tech = Math.max(t.tech, d.tier);
      t.mMax += d.storage.m; t.eMax += d.storage.e;
      let m = d.income.m, en = d.income.e;
      if (d.extractor) { if (e.yieldF === undefined) e.yieldF = metalYield(this.w.metalKind, this.w.metalAt(e.x, e.z)); m *= e.yieldF * t.eSat * this.veins(e); }
      if (d.solar) {
        const r = trackSun(e.sun || {az: v.sunAz, elev: Math.PI / 2}, {az: v.sunAz, elev: v.sunElev}, dt, d.trackSpeed || .1); e.sun = r.st; e.align = r.align;
        en *= solarOutput(v.sunElev, r.align);
      }
      if (d.wind) {
        const r = trackWind(e.turbine, v.windDir, dt, d.yawSpeed || .25); e.turbine = r.yaw; e.align = r.align;
        en *= windOutput(v.windStrength, r.align, this.ground(e.x, e.z));
      }
      if (d.tidal) en *= tidalOutput(this.t);
      if (e.sh !== undefined) { if (e.shDown > 0) { e.shDown -= dt; if (e.shDown <= 0) { e.sh = d.shield.hp * .35; this.emit({k: 'shieldup', id: e.id}); } } else if (t.eSat > .4) e.sh = Math.min(d.shield.hp, e.sh + d.shield.regen * t.eSat * dt); }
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
      if (e.upgrade) jobs.push({who: e, tgt: e, bp: d.buildPower || 100, up: true}); // buildings without build power still upgrade themselves slowly
      if ((d.silo || d.antiMissile) && !e.upgrade && !e.launching) { const w = d.weapons.find(w => w.stock); if (w && e.ammo < w.stock.max && !e.noStock) jobs.push({who: e, tgt: e, bp: 100, stock: w.stock}); }
      if (e.work) {
        const tg = this.get(e.work);
        if (tg) { if (tg.upgrade) jobs.push({who: e, tgt: tg, bp: d.buildPower, up: true}); else if (tg.built < 1) jobs.push({who: e, tgt: tg, bp: d.buildPower}); else if (tg.def.factory && tg.prod) { const p = this.get(tg.prod); if (p) jobs.push({who: e, tgt: p, bp: d.buildPower}); } }
      }
    }
    for (const j of jobs) {
      const td = j.stock ? {cost: j.stock, buildTime: j.stock.buildTime} : j.up ? getDef(j.tgt.upgrade.to, j.tgt.f) : j.tgt.def; j.td = td; j.k = j.bp * dt / td.buildTime;
      const t = T[j.who.team]; j.army = !!t.armyShare && !j.stock && (td.kind === 'unit' ? !j.up && (td.armed || (td.builder && t.wantBuilders)) : td.extractor); t.dm += td.cost.m * j.k; t.de += td.cost.e * j.k; if (j.army) { t.am += td.cost.m * j.k; t.ae += td.cost.e * j.k; }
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
      // budget split (used by the AI): army production gets a fixed share of the flow, the rest goes to building and tech
      t.sA = t.sB = t.scale;
      if (t.armyShare && t.scale < .99 && t.am > 0 && t.dm > t.am) {
        const M = t.dm * t.scale, En = t.de * t.scale, sA = Math.min(1, Math.max(t.scale, Math.min(M * t.armyShare / Math.max(1e-9, t.am), En * t.armyShare / Math.max(1e-9, t.ae))));
        t.sA = sA; t.sB = clamp(Math.min((M - t.am * sA) / Math.max(1e-9, t.dm - t.am), (En - t.ae * sA) / Math.max(1e-9, t.de - t.ae)), 0, 1);
      }
      t.short = t.scale < .97 ? (rm <= re ? 'metal' : 'energy') : t.eSat < .97 ? 'energy' : '';
      t.stall = t.scale < .99 && (t.dm > 0 || t.de > 0);
    }
    for (const j of jobs) {
      const tq = T[j.who.team], s = j.army ? tq.sA : tq.sB, k = j.k * s;
      if (j.stock) { j.who.ammoP += k; if (j.who.ammoP >= 1) { j.who.ammoP = 0; j.who.ammo++; this.emit({k: 'ammo', id: j.who.id, team: j.who.team}); if (j.who.team === 0 && j.who.def.silo) this.msg(0, `${j.who.def.label}: missile ready. Select it, press L and click a target`, 'alert'); } continue; }
      if (!j.tgt.alive || (j.up && !j.tgt.upgrade) || (!j.up && j.tgt.built >= 1)) continue; // another builder finished it this step
      j.who.nanoOn = s > 0.01; if (s > 0.01) j.who.nanoAt = this.t; j.who.nanoT = j.tgt.id; j.who.nanoF = null;
      if (j.up) { j.tgt.upgrade.p += k; if (j.tgt.upgrade.p >= 1) this.finishUpgrade(j.tgt); }
      else {
        const was = j.tgt.built; j.tgt.built = Math.min(1, j.tgt.built + k); j.tgt.hp = Math.min(j.td.hp, j.tgt.hp + j.td.hp * k);
        if (was < 1 && j.tgt.built >= 1) this.finishBuild(j.tgt);
      }
    }
  }
  finishBuild(e) {
    e.built = 1; const d = e.def;
    if (d.kind === 'unit') {
      const fac = this.get(e.from);
      if (fac) {
        if (fac.prod === e.id) fac.prod = null; const r = fac.rally, fw = this.fwd(fac), n = (fac.outN = (fac.outN || 0) + 1);
        if (!d.air) this.order([e.id], {type: 'move', x: e.x + fw[0] * (d.size + 12), z: e.z + fw[1] * (d.size + 12), exit: true}); // clear the exit first
        // park in widening rings around the rally point so finished units never pile up on one spot
        if (r) { const a = n * 2.4, q = (4 + Math.sqrt(n % 30) * 7) * Math.max(1, d.size / 9); this.order([e.id], {type: d.armed ? 'fight' : 'move', x: clamp(r.x + Math.cos(a) * q, this.w.x0 + 12, this.w.x0 + this.w.size - 12), z: clamp(r.z + Math.sin(a) * q, this.w.z0 + 12, this.w.z0 + this.w.size - 12)}, !d.air); }
      }
      if (fac && this.perks[e.team].skimmers) e.boostT = this.t + this.perks[e.team].skimmers.boostTime;
      this.emit({k: 'done', id: e.id, team: e.team, type: e.type});
    } else {
      this.emit({k: 'built', id: e.id, team: e.team, type: e.type});
      if (d.factory && !e.rally) { const fw = this.fwd(e); const q = this.padOf(d, e.team)[1] / 2 + 34; e.rally = {x: e.x + fw[0] * q, z: e.z + fw[1] * q}; }
      if (d.doomsday) this.msg(null, `Doomsday silo of ${this.side(e.team)} is ready and arming its missile`, 'alert');
    }
  }
  finishUpgrade(e) {
    const to = getDef(e.upgrade.to, e.f), frac = e.hp / e.def.hp;
    if (e.def.kind === 'building') this.markBuilding(e, -1);
    e.type = e.upgrade.to; e.def = to; e.hp = Math.min(1, frac) * to.hp; e.upgrade = null;
    e.wcd = to.weapons.map(() => 0); e.wt = to.weapons.map(() => 0);
    if (to.kind === 'building') { this.markBuilding(e, 1); this.level(e); if (to.shield) e.sh = to.shield.hp; }
    e.lane = undefined;
    this.emit({k: 'upgraded', id: e.id, team: e.team, type: e.type});
    if (e.team === 0) this.msg(0, `${to.label} upgrade complete`, 'good');
  }
  // height a building of this kind will stand on here once its ground is levelled (the placement ghost uses it too)
  padHeight(def, x, z, yaw = 0) {
    const wet = def.placement === 'water' || (def.placement !== 'land' && def.placement !== 'shore' && this.ground(x, z) < -.3); if (def.placement === 'water') return 0;
    if (wet) return def.extractor ? this.ground(x, z) : 0; if (def.placement === 'shore' || def.wall || !this.w.flatten) return this.surf(x, z);
    const [w, d] = this.fp({yaw}, def); let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += this.ground(x + a * w / 2.2, z + b * d / 2.2); return Math.max(.6, s / 9);
  }
  // level the ground under a new building and remove the trees standing there
  level(e) {
    const [w, d] = this.fp(e);
    if (this.w.flatten && !e.wet && e.def.placement !== 'shore' && !e.def.wall) { let s = 0, n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { s += this.ground(e.x + a * w / 2.2, e.z + b * d / 2.2); n++; } this.w.flatten(e.x, e.z, w, d, Math.max(.6, s / n)); }
    e.y = this.buildingY(e); this.emit({k: 'clear', x: e.x, z: e.z, w: w + 3, d: d + 3});
    for (const f of this.features.values()) if (Math.abs(f.x - e.x) < w / 2 + 2 && Math.abs(f.z - e.z) < d / 2 + 2) { this.features.delete(f.id); this.emit({k: 'unfeature', id: f.id}); }
  }
  fwd(e) { return [Math.sin(e.yaw), Math.cos(e.yaw)]; }

  // ---------- behaviour ----------
  think(e, dt) {
    const d = e.def;
    const working = this.t - (e.nanoAt ?? -9) < .25; // set by economy() earlier in this step
    if (d.kind === 'building') { if (!working) e.nanoOn = false; if (d.factory && !e.upgrade) this.factory(e); return; }
    e.work = null; e.nanoOn = working;
    if (e.upgrade) { e.goal = null; return; }
    const o = e.orders[0];
    e.goal = null; e.engage = false; e.forceTarget = 0;
    if (!o) { this.idle(e); return; }
    e.idleT = 0; const done = () => { e.orders.shift(); e.path = null; e.stallT = 0; e.blocked = false; };
    // no progress for a while: first try a new route, then accept 'close enough' or give up instead of pushing forever
    if (e.stallT > 5 && this.stalled(e, o, done)) return;
    switch (o.type) {
      case 'move': if (this.arrived(e, o.x, o.z)) done(); else e.goal = [o.x, o.z]; break;
      case 'fight': case 'patrol': {
        e.engage = true; const tgt = o.leg ? o.a : o, w0 = d.weapons[d.mainW], t = this.t < (e.noChase || 0) ? null : this.get(e.wt[d.mainW]);
        const R = d.fightRange * .85;
        if (d.air) {
          if (t && w0 && this.canHit(w0, t.layer)) e.goal = d.hover && this.dist(e, t) < R ? null : [t.x, t.z];
          else if (this.arrived(e, tgt.x, tgt.z)) { if (o.type === 'patrol') o.leg = !o.leg; else done(); } else e.goal = [tgt.x, tgt.z];
        } else if (t && R && !t.def.air) { if (this.dist(e, t) - t.def.size * .4 > R) e.goal = [t.x, t.z]; }
        else if (this.arrived(e, tgt.x, tgt.z)) { if (o.type === 'patrol') { o.leg = !o.leg; e.path = null; } else done(); }
        else e.goal = [tgt.x, tgt.z];
        if (d.builder) this.autoHelp(e, 180);
        break; }
      case 'attack': {
        const t = this.get(o.target); if (!t) { done(); break; }
        if (t.layer !== 'air' && !d.weapons.some(w => this.usable(e, w) && this.canHit(w, t.layer)) && !d.weapons.some(w => this.canHit(w, t.layer))) { if (e.team === 0) this.msg(0, `${d.label} cannot hit that target`, 'warn'); done(); break; }
        // a target that slipped out of sight is followed to where it was last seen, not further
        if (this.detect(e.team, t) || o.lx === undefined || t.def.kind === 'building') { o.lx = t.x; o.lz = t.z; } else { if (this.arrived(e, o.lx, o.lz) || Math.hypot(e.x - o.lx, e.z - o.lz) < d.sight * .4) done(); else e.goal = [o.lx, o.lz]; break; }
        e.forceTarget = t.id; const hit = d.weapons.filter(w => this.canHit(w, t.layer) && this.usable(e, w)), r = Math.max(0, ...hit.map(w => w.range)) * .88, far = this.dist(e, t) - t.def.size * .35;
        if (d.air ? !(d.hover && far < r) : far > r) e.goal = [t.x, t.z];
        break; }
      case 'guard': {
        const t = this.get(o.target); if (!t || t.team !== e.team) { done(); break; }
        e.engage = true;
        if (d.builder && (t.built < 1 || t.upgrade || t.prod || t.hp < t.def.hp)) { this.workOn(e, t); break; }
        const en = this.get(e.wt[0]);
        if (en && this.dist(en, t) < 300) { if (this.dist(e, en) > d.fightRange * .85) e.goal = [en.x, en.z]; }
        else if (this.dist(e, t) > 40 + t.def.size) e.goal = [t.x + Math.sin(e.id) * 20, t.z + Math.cos(e.id) * 20];
        break; }
      case 'build': this.doBuild(e, o, done); break;
      case 'repair': { const t = this.get(o.target); if (!t || !(t.built < 1 || t.upgrade || t.hp < t.def.hp) || !d.builder) { done(); break; } this.workOn(e, t); break; }
      case 'reclaim': {
        if (o.target) { this.recycle(e, o, dt, done); break; }
        const f = this.features.get(o.fid); if (!f) { done(); break; }
        const r = d.buildRange + (f.r || 4);
        if (Math.hypot(f.x - e.x, f.z - e.z) > r) { e.goal = [f.x, f.z]; break; }
        e.nanoOn = true; e.nanoF = f.id; e.nanoT = null; e.stallT = 0;
        const rate = d.buildPower * .05 * dt, t = this.teams[e.team];
        if (f.m > 0) { const take = Math.min(f.m, rate); f.m -= take; t.m = Math.min(t.mMax, t.m + take * (f.kind === 'wreck' ? this.perks[e.team].scavengers?.reclaimMult || 1 : 1)); }
        if (f.e > 0) { const take = Math.min(f.e, rate * 4); f.e -= take; t.e = Math.min(t.eMax, t.e + take); }
        if (f.m <= .01 && f.e <= .01) { this.features.delete(f.id); this.emit({k: 'unfeature', id: f.id}); done(); }
        break; }
      default: done();
    }
  }
  // take an own building apart: the metal comes back when the work is finished
  recycle(e, o, dt, done) {
    const t = this.get(o.target), k = this.recycleFrac(e.team); if (!t || !k || t.team !== e.team || t.def.kind !== 'building' || t.upgrade) { done(); return; }
    const r = e.def.buildRange + t.def.size * .6; if (this.dist(e, t) > r) { e.goal = [t.x, t.z]; return; }
    e.nanoOn = true; e.nanoT = t.id; e.nanoF = null; e.stallT = 0; if (this.t - (t.scrapT ?? -99) > 6) t.scrap = 0; t.scrapT = this.t;
    t.scrap = (t.scrap || 0) + e.def.buildPower * dt / Math.max(300, t.def.buildTime * .35 * t.built);
    if (t.scrap < 1) return;
    const T = this.teams[e.team], m = t.built < 1 ? t.def.cost.m * t.built : t.def.cost.m * k * Math.max(.1, t.hp / t.def.hp); // an unfinished frame gives everything back
     T.m = Math.min(T.mMax, T.m + m);
    this.emit({k: 'gain', x: t.x, y: t.y + 4, z: t.z, m, team: e.team}); if (e.team === 0) this.msg(0, `${t.def.label} recycled: +${Math.round(m)} metal`, 'good'); this.kill(t, true); done();
  }
  idle(e) {
    const d = e.def; e.idleT += STEP; e.blocked = false;
    // idle builders repair and finish things close to them
    if (d.builder && e.idleT > 1.5) this.autoHelp(e, 130);
    // idle fighting units chase a bit when shot at from out of range, then return
    else if (e.retal && !d.commander && this.t - e.lastHit < 3 && d.maxRange) { const a = this.get(e.retal); if (a && this.dist(e, a) < d.maxRange + 120 && a.def.domain !== 'air' && d.weapons.some(w => this.canHit(w, a.layer))) { if (!e.post) e.post = [e.x, e.z]; e.goal = this.dist(e, a) > d.fightRange * .85 ? [a.x, a.z] : null; } }
    else if (e.post && !d.air) { const p = e.post; e.post = null; if (Math.hypot(p[0] - e.x, p[1] - e.z) > 25) this.order([e.id], {type: 'fight', x: p[0], z: p[1]}); }
  }
  autoHelp(e, r) {
    let b = this.get(e.help); const need = o => o.built < 1 || o.upgrade || o.hp < o.def.hp * .97;
    if (b && (!need(b) || this.dist(e, b) > r * 1.6)) b = null;
    if (!b && this.t > (e.helpT || 0)) {
      e.helpT = this.t + .8 + Math.random() * .4; let bd = r * r;
      this.near(e.x, e.z, r, o => { if (o.team === e.team && need(o) && o !== e && !(o.def.air && o.built >= 1) && !(o.built < 1 && o.def.kind === 'unit')) { const q = (o.x - e.x) ** 2 + (o.z - e.z) ** 2; if (q < bd) { bd = q; b = o; } } });
      e.help = b ? b.id : 0;
    }
    if (b) { if (e.stallT > 5) { e.help = 0; e.stallT = 0; e.helpT = this.t + 30; e.goal = null; return; } this.workOn(e, b); }
  }
  // returns true when the current order was ended
  stalled(e, o, done) {
    const d = e.def; e.stallN = (e.stallN || 0) + 1; e.stallT = 2; e.path = null; e.pathFor = null;
    const near = o.x != null && Math.hypot(o.x - e.x, o.z - e.z) < 40 + d.size * 2;
    if (o.exit || (near && /move|fight/.test(o.type))) { done(); e.stallN = 0; return true; }
    if (e.goal || true) { e.noChase = this.t + 6; }
    if (e.stallN > 3) {
      e.stallN = 0;
      if (o.type === 'patrol') { o.leg = !o.leg; return false; }
      if (e.team === 0 && /build|repair|reclaim/.test(o.type)) this.msg(0, `${d.label} cannot reach the ${o.type === 'build' ? 'building site' : 'target'}`, 'warn');
      done(); return true;
    }
    return false;
  }
  workOn(e, t) {
    const r = e.def.buildRange + t.def.size * .6; if (this.dist(e, t) <= r) e.stallT = 0;
    if (this.dist(e, t) > r) { e.goal = [t.x, t.z]; return; }
    e.work = t.id; e.nanoT = t.id; e.nanoF = null;
    if (t.built >= 1 && !t.upgrade && !t.prod && t.hp < t.def.hp) { t.hp = Math.min(t.def.hp, t.hp + Math.min(t.def.hp * .04, t.def.hp * e.def.buildPower / t.def.buildTime * 1.5) * STEP); e.nanoOn = true; }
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
    e.stallT = 0;
    if (!this.canBuildType(e.team, o.id)) { if (e.team === 0) this.msg(0, `${bd.label} needs tech level ${bd.tier}`, 'warn'); done(); return; }
    // an unfinished frame of the same type right here? help it
    for (const b of this.list) if (b.alive && b.team === e.team && b.type === o.id && b.built < 1 && Math.abs(b.x - o.x) < 2 && Math.abs(b.z - o.z) < 2) { o.eid = b.id; return; }
    const res = this.canPlace(e.team, o.id, o.x, o.z, o.yaw || 0);
    if (!res.ok) { if (e.team === 0) this.msg(0, `Can't build ${bd.label}: ${res.reason}`, 'warn'); done(); return; }
    if (res.over) { const old = this.get(res.over); if (!this.startUpgrade(res.over)) { done(); return; } o.type = 'repair'; o.target = old.id; return; }
    const b = this.spawn(e.team, o.id, res.x, res.z, 0); this.markBuilding(b, -1); b.yaw = res.yaw ?? o.yaw ?? 0; b.yieldF = res.yieldF;
    this.markBuilding(b, 1); this.level(b);
    o.eid = b.id; this.emit({k: 'start', id: b.id});
    if (bd.doomsday) this.msg(null, `Doomsday silo under construction by ${this.side(e.team)}`, 'alert');
    // push own units out of the footprint
    const [w, dd] = this.fp(b);
    this.near(b.x, b.z, Math.max(w, dd), u => {
      if (u.def.kind !== 'unit' || u.def.domain === 'air' || u === e) return;
      if (Math.abs(u.x - b.x) * 2 < w + u.def.size && Math.abs(u.z - b.z) * 2 < dd + u.def.size && (!u.orders.length || u.work)) {
        const a = Math.atan2(u.x - b.x, u.z - b.z); { const q = {type: 'move', x: b.x + Math.sin(a) * (w * .7 + u.def.size + 6), z: b.z + Math.cos(a) * (dd * .7 + u.def.size + 6)}; u.orders.unshift(q); u.path = null; }
      }
    });
    this.workOn(e, b);
  }
  factory(f) {
    if (f.prod) { const p = this.get(f.prod); if (!p) f.prod = null; else return; }
    if (!f.queue.length) return;
    const t = this.teams[f.team], id = f.queue[0], d = getDef(id, f.f);
    if (!d) { f.queue.shift(); return; }
    if (t.units >= UNIT_CAP) { f.capped = true; if (f.team === 0 && this.t - (this.capT ?? -99) > 60) { this.capT = this.t; this.msg(0, `Unit limit reached (${UNIT_CAP}): factories wait until there is room`, 'warn'); } return; }
    f.capped = false;
    // wait until the last unit has left the exit before laying down the next one (10 s at most)
    if (!d.air) { const fw = this.fwd(f), q = f.def.footprint[1] / 2 + d.size * .55 + 2; let busy = false; this.near(f.x + fw[0] * q, f.z + fw[1] * q, d.size + 34, o => { if (o.from === f.id && o.built >= 1 && o.orders[0]?.exit && Math.hypot(o.x - f.x - fw[0] * q, o.z - f.z - fw[1] * q) < (d.size + o.def.size) * .5 + 1) busy = true; }); if (busy && (f.waitT = (f.waitT || 0) + STEP) < 10) return; f.waitT = 0; }
    f.queue.shift();
    const fw = this.fwd(f), off = f.def.footprint[1] / 2 + d.size * .55 + 2, L = this.navLayer(d);
    let x = f.x + fw[0] * off, z = f.z + fw[1] * off;
    if (d.air) { x = f.x; z = f.z; }
    else {
      // big ships need a long slipway: accept a shorter exit before searching around
      if (d.sea) for (let q = off; q > f.def.footprint[1] / 2 + 3 && !this.nav.okAt(L, x, z); q -= 4) { x = f.x + fw[0] * q; z = f.z + fw[1] * q; }
      if (!this.nav.okAt(L, x, z)) { const c = this.nav.nearestOk(L, this.nav.ci(x), this.nav.cj(z), 12); if (!c) { f.queue.unshift(id); f.blockedT = (f.blockedT || 0) + 1; if (f.team === 0 && f.blockedT % 400 === 1) this.msg(0, `${f.def.label}: the exit is blocked`, 'warn'); return; } [x, z] = this.nav.center(c[0], c[1]); }
      // parked units in the exit drive out of the way
      this.near(x, z, d.size + 16, o => { if (o.team === f.team && o.def.kind === 'unit' && !o.def.air && o.built >= 1 && !o.orders.length && Math.hypot(o.x - x, o.z - z) < (d.size + o.def.size) * .6 + 4) this.order([o.id], {type: 'move', x: o.x + fw[0] * 30 + fw[1] * (o.id % 2 ? 26 : -26), z: o.z + fw[1] * 30 + fw[0] * (o.id % 2 ? 26 : -26), exit: true}); });
    }
    f.blockedT = 0; const u = this.spawn(f.team, id, x, z, 0); u.yaw = f.yaw; u.from = f.id; f.prod = u.id;
    if (d.air) u.y = f.y + 4;
  }
  arrived(e, x, z) { return (e.x - x) ** 2 + (e.z - z) ** 2 < (e.def.air ? Math.max(e.def.size * 1.2 + 6, e.def.hover || e.def.builder ? 0 : e.def.speed * .75) : e.def.size * .6 + 3) ** 2; }
  dist(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

  // ---------- movement ----------
  paths() {
    let budget = 8;
    while (this.pathQ.length && budget-- > 0) {
      const e = this.pathQ.shift(); if (!e.alive || !e.goal) { e.pathPending = false; continue; }
      e.path = this.nav.path(this.navLayer(e.def), e.x, e.z, e.goal[0], e.goal[1], e.def.size > 11); e.blocked = this.nav.partial;
      // the route starts at the cell centre: go there first when a corner is in the way
      if (e.path?.length && !e.def.air) { const L = this.navLayer(e.def), p = e.path[0]; if (!this.nav.clear(L, e.x, e.z, p[0], p[1])) { const c = this.nav.nearestOk(L, this.nav.ci(e.x), this.nav.cj(e.z), 4); if (c) e.path.unshift(this.nav.center(c[0], c[1])); } } e.pathFor = e.goal.slice(); e.pathPending = false;
      if (!e.path) { e.path = []; e.stuckGoal = (e.stuckGoal || 0) + 1; if (e.stuckGoal > 2) { e.stuckGoal = 0; e.stallT = 9; e.stallN = 9; } } else e.stuckGoal = 0;
    }
  }
  move(e, dt) {
    const d = e.def; e.px = e.x; e.pz = e.z;
    if (d.air) return this.fly(e, dt);
    // progress watch: a unit that wants to go somewhere must gain ground
    if (e.goal && !e.work) { if (!e.mark || Math.hypot(e.x - e.mark[0], e.z - e.mark[1]) > 5) { e.mark = [e.x, e.z]; e.stallT = 0; if (e.stallN && Math.random() < .3) e.stallN--; } else e.stallT += dt; } else { e.mark = null; }
    let tx, tz;
    if (e.goal) {
      const g = e.goal;
      if (!e.pathFor || Math.abs(e.pathFor[0] - g[0]) + Math.abs(e.pathFor[1] - g[1]) > 12 || !e.path) {
        if (!e.pathPending) { e.pathPending = true; this.pathQ.push(e); }
        if (!e.path) { e.speedNow *= .8; return this.applyMove(e, dt, null); }
      }
      while (e.path.length && (e.path[0][0] - e.x) ** 2 + (e.path[0][1] - e.z) ** 2 < (d.size * .5 + 4) ** 2 && e.path.length > 1) { if ((e.path[0][0] - e.x) ** 2 + (e.path[0][1] - e.z) ** 2 > 2.5 && !this.nav.clear(this.navLayer(d), e.x, e.z, e.path[1][0], e.path[1][1])) break; e.path.shift(); }
      if (e.path.length) [tx, tz] = e.path[0];
    }
    if (tx === undefined) {
      // hulls without a turret turn to face their target
      if (!d.turreted && !e.goal) { const t = this.get(e.wt[d.mainW]); if (t) e.yaw = turnTo(e.yaw, Math.atan2(t.x - e.x, t.z - e.z), d.turn * dt); }
      e.speedNow = Math.max(0, e.speedNow - d.speed * 2 * dt); return this.applyMove(e, dt, null); }
    const want = Math.atan2(tx - e.x, tz - e.z), diff = Math.abs(wrapA(want - e.yaw));
    e.yaw = turnTo(e.yaw, want, d.turn * dt);
    const remain = Math.hypot(tx - e.x, tz - e.z);
    const slow = e.path.length === 1 ? clamp(remain / (d.size + 6), .25, 1) : 1;
    const bo = this.boosted(e), target = d.speed * bo * slow * (diff > 1.2 ? 0 : Math.cos(diff * .9)) * (e.upgrade ? 0 : 1) * (e.slow || 1);
    e.speedNow += clamp(target - e.speedNow, -d.speed * 3 * dt, d.speed * 1.5 * bo * dt);
    this.applyMove(e, dt, true);
  }
  applyMove(e, dt, moving) {
    const L = this.navLayer(e.def), s = e.speedNow;
    if (s > 0.01) {
      const nx = e.x + Math.sin(e.yaw) * s * dt, nz = e.z + Math.cos(e.yaw) * s * dt;
      if (this.nav.okAt(L, nx, nz)) { e.x = nx; e.z = nz; e.stuck = 0; }
      else if (this.nav.okAt(L, nx, e.z)) e.x = nx; else if (this.nav.okAt(L, e.x, nz)) e.z = nz;
      else { e.speedNow *= .5; if ((e.stuck = (e.stuck || 0) + dt) > .7) { e.path = null; e.pathFor = null; e.stuck = 0; } }
    }
    if (!this.nav.okAt(L, e.x, e.z)) { // pushed into a wall: nudge to nearest open cell
      const c = this.nav.nearestOk(L, this.nav.ci(e.x), this.nav.cj(e.z), 4);
      if (c) { const [cx, cz] = this.nav.center(c[0], c[1]); e.x += (cx - e.x) * .2; e.z += (cz - e.z) * .2; }
    }
    const d = e.def;
    e.y = d.domain === 'sub' ? e.y + ((e.surfT > 0 ? -.6 : -3.5) - e.y) * Math.min(1, dt * 2) : d.domain === 'sea' ? 0 : d.domain === 'hover' ? this.surf(e.x, e.z) + .6 : this.ground(e.x, e.z);
    e.layer = this.layerOf(e); e.vx = (e.x - e.px) / dt; e.vz = (e.z - e.pz) / dt;
  }
  fly(e, dt) {
    const d = e.def, hover = d.hover || d.builder;
    let g = e.goal;
    if (e.runOut > 0) { // after an attack pass: fly straight on, then come round again
      e.runOut -= dt; g = [e.x + Math.sin(e.yaw) * 200, e.z + Math.cos(e.yaw) * 200];
      const W = this.w, m = 40; if (g[0] < W.x0 + m || g[0] > W.x0 + W.size - m || g[1] < W.z0 + m || g[1] > W.z0 + W.size - m) if (e.x < W.x0 + m || e.x > W.x0 + W.size - m || e.z < W.z0 + m || e.z > W.z0 + W.size - m) { e.runOut = 0; g = [W.x0 + W.size / 2, W.z0 + W.size / 2]; }
    } else if (!g) {
      if (hover) { e.speedNow = Math.max(0, e.speedNow - d.speed * dt); const t = this.get(e.wt[d.mainW]); if (t && !d.turreted) e.yaw = turnTo(e.yaw, Math.atan2(t.x - e.x, t.z - e.z), d.turn * dt); }
      else { // circle around the hold point
        if (!e.hold) e.hold = [e.x, e.z]; const R = Math.max(45, d.speed / d.turn * 1.4);
        e.orbit = Math.atan2(e.x - e.hold[0], e.z - e.hold[1]) + .7; g = [e.hold[0] + Math.sin(e.orbit) * R, e.hold[1] + Math.cos(e.orbit) * R];
      }
    } else {
      e.hold = [g[0], g[1]];
      if (!hover && d.armed && Math.hypot(g[0] - e.x, g[1] - e.z) < 30 && e.orders[0]?.type !== 'move') e.runOut = d.weapons[d.mainW].type === 'bomb' ? (e.bomb ? 0 : 2.6) : 1.6;
    }
    if (g) {
      const want = Math.atan2(g[0] - e.x, g[1] - e.z), dist = Math.hypot(g[0] - e.x, g[1] - e.z);
      const dy = wrapA(want - e.yaw); e.bank = clamp(dy * 1.4, -1, 1);
      if (!e.bomb) e.yaw = turnTo(e.yaw, want, d.turn * dt * (hover ? 1.5 : 1));
      let sp = d.speed * this.boosted(e);
      if (hover) sp *= clamp(dist / 40, 0, 1) * (Math.abs(dy) > 1 ? .3 : 1);
      else if (Math.abs(dy) > 1.2 && !e.runOut) sp *= .75; // tighter turns
      e.speedNow += clamp(sp - e.speedNow, -d.speed * dt * 1.5, d.speed * dt);
    } else e.bank *= .9;
    if (!hover) e.speedNow = Math.max(e.speedNow, d.speed * .55);
    e.x = clamp(e.x + Math.sin(e.yaw) * e.speedNow * dt, this.w.x0 + 5, this.w.x0 + this.w.size - 5);
    e.z = clamp(e.z + Math.cos(e.yaw) * e.speedNow * dt, this.w.z0 + 5, this.w.z0 + this.w.size - 5);
    // look ahead so aircraft climb before a ridge instead of clipping it
    const q = d.speed * .8, want = Math.max(this.surf(e.x, e.z), this.surf(e.x + Math.sin(e.yaw) * q, e.z + Math.cos(e.yaw) * q)) + d.alt; e.y += (want - e.y) * Math.min(1, dt * 1.5);
    e.layer = 'air'; e.vx = (e.x - e.px) / dt; e.vz = (e.z - e.pz) / dt;
    // hovering craft keep their distance from each other
    if (hover && ((this.t * 20 | 0) + e.id) % 4 === 0) this.near(e.x, e.z, d.size + 20, o => { if (o === e || !o.def.air || o.built < 1) return; const dx = e.x - o.x, dz = e.z - o.z, dd = Math.hypot(dx, dz), rr = (d.size + o.def.size) * .5; if (dd < rr && dd > .01) { const k = (rr - dd) / dd * .12; e.x += dx * k; e.z += dz * k; } });
  }
  separate(dt) {
    const tick = Math.round(this.t * 20);
    for (const e of this.list) {
      if (!e.alive || e.def.kind !== 'unit' || e.built < 1 || e.def.air) continue;
      const d = e.def, r = d.size * .45, L = this.navLayer(d), moving = e.speedNow > .5, eSub = e.layer === 'sub';
      this.near(e.x, e.z, r + 14, o => {
        if (o === e || o.def.kind !== 'unit' || o.def.air || (o.layer === 'sub') !== eSub || (o.built < 1 && e.orders[0]?.exit)) return;
        const dx = e.x - o.x, dz = e.z - o.z, dd = dx * dx + dz * dz, rr = r + o.def.size * .45;
        if (dd < rr * rr && dd > 1e-4) {
          // small units give way to large ones; a parked friend is pushed aside by a moving one
          const q = Math.sqrt(dd), m = o.def.size / (o.def.size + d.size) * 2, k = (rr - q) / q * .5 * m * Math.min(1, dt * 8) * (o.built < 1 ? 2 : 1);
          let nx = e.x + dx * k, nz = e.z + dz * k;
          if (moving) { // slide around: head-on traffic keeps to one side, a parked neighbour is passed on the shorter side
            const sn = Math.sin(e.yaw), cs = Math.cos(e.yaw), side = o.speedNow > .5 ? 1 : (dx * cs - dz * sn) >= 0 ? 1 : -1, v = o.speedNow > .5 ? 1.5 : Math.min(5, d.speed * .7);
            if (dx * sn + dz * cs < 0) { nx += cs * side * v * dt; nz -= sn * side * v * dt; }
          }
          if (this.nav.okAt(L, nx, nz)) { e.x = nx; e.z = nz; }
        }
      });
      // stay out of building walls (hull radius, not just the centre)
      if ((tick + e.id) % 3 === 0 && !eSub) this.near(e.x, e.z, r + 22, o => {
        if (o.def.kind !== 'building' || o.def.mine || o.wet !== (e.layer === 'sea') && o.def.placement !== 'shore') return;
        const [w, dd] = this.fp(o), px = e.x - o.x, pz = e.z - o.z, ox = w / 2 + d.size * .3 - Math.abs(px), oz = dd / 2 + d.size * .3 - Math.abs(pz);
        if (ox <= 0 || oz <= 0) return; const st = Math.min(1.2, Math.min(ox, oz) * .5);
        // push out and, when driving, along the wall towards the next waypoint so nobody leans on a corner forever
        const wp = moving && e.path?.[0], along = (c, half, to) => { if (!wp) return 0; const dir = Math.abs(to) > half + d.size * .5 ? Math.sign(to) : Math.sign(c || 1); return dir * Math.min(.9, d.speed * .12); };
        const nx = ox < oz ? e.x + Math.sign(px || 1) * st : e.x + along(px, w / 2, wp ? wp[0] - o.x : 0), nz = ox < oz ? e.z + along(pz, dd / 2, wp ? wp[1] - o.z : 0) : e.z + Math.sign(pz || 1) * st;
        if (this.nav.okAt(L, nx, nz)) { e.x = nx; e.z = nz; }
      });
    }
  }
  insideBuilding(e) { if (e.def.air || e.layer === 'sub') return false; let f = false; this.near(e.x, e.z, 24, o => { if (o.def.kind !== 'building' || o.def.mine || o.wet !== (e.layer === 'sea')) return; const [w, d] = this.fp(o); if (Math.abs(e.x - o.x) < w / 2 - .5 && Math.abs(e.z - o.z) < d / 2 - .5) f = true; }); return f; }

  // ---------- vision ----------
  updateVision() {
    const N = this.fogN, C = this.fogCell, x0 = this.w.x0, z0 = this.w.z0;
    for (const t of this.teams) { t.vis.fill(0); t.radar.fill(0); t.sonar.fill(0); t.jam.fill(0); t.radarLo.fill(0); t.sonarLo.fill(0); t.fullRadar = false; t.fullSonar = false; }
    const stamp = (arr, x, z, r) => {
      const ci = Math.floor((x - x0) / C), cj = Math.floor((z - z0) / C), R = Math.ceil(r / C), R2 = (r / C) ** 2;
      for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) {
        const dj = j - cj, w = Math.floor(Math.sqrt(Math.max(0, R2 - dj * dj)));
        const a = Math.max(0, ci - w), b = Math.min(N - 1, ci + w); if (a <= b) arr.fill(1, j * N + a, j * N + b + 1);
      }
    };
    const lows = this.teams.map(t => { let k = 0; for (const o of this.teams) if (o !== t) k = Math.max(k, this.perks[o.i].low_signature?.detectMult || 0); return k; }); // reach against units with a low signature
    for (const e of this.list) {
      if (!e.alive || e.built < 1) continue; const t = this.teams[e.team], d = e.def, low = lows[e.team];
      stamp(t.vis, e.x, e.z, d.sight);
      if (t.eSat < .05 && d.upkeep.e && (d.radar || d.sonar || d.jam)) continue; // sensors go dark in a blackout
      if (d.jam) { let k = 1; for (const o of this.list) if (o.alive && o.team !== e.team && o.def.counterJam && o.built >= 1 && this.dist(e, o) < o.def.radar) k = 1 - o.def.counterJam; stamp(t.jam, e.x, e.z, d.jam * k); }
      if (d.sweep) { const p = this.sweepPos(e); stamp(t.vis, p.x, p.z, d.sweep.radius); }
      if (d.radar) { if (d.radar > this.w.size * 1.5) t.fullRadar = true; else { stamp(t.radar, e.x, e.z, d.radar); if (low) stamp(t.radarLo, e.x, e.z, d.radar * low); } }
      if (d.sonar) { if (d.sonar > this.w.size * 1.5) t.fullSonar = true; else { stamp(t.sonar, e.x, e.z, d.sonar); if (low) stamp(t.sonarLo, e.x, e.z, d.sonar * low); } }
    }
    for (const e of this.list) if (e.def.kind === 'building') { const c = this.cell(e.x, e.z); for (const t of this.teams) if (t.vis[c]) e.known |= 1 << t.i; }
    for (const t of this.teams) { const s = t.seen, v = t.vis; for (let i = 0; i < s.length; i++) if (v[i]) s[i] = 1; }
  }
  // satellite sight circle: runs along rows across the whole map once per period
  sweepPos(e) { const w = this.w, q = e.def.sweep, rows = Math.max(1, Math.round(w.size / (q.radius * 1.7))), u = ((this.t + e.id * 7) / q.period % 1) * rows, r = Math.floor(u), k = u - r; return {x: w.x0 + (r & 1 ? 1 - k : k) * w.size, z: w.z0 + (r + .5) / rows * w.size, r: q.radius}; }
  cell(x, z) { const N = this.fogN; const i = clamp(Math.floor((x - this.w.x0) / this.fogCell), 0, N - 1), j = clamp(Math.floor((z - this.w.z0) / this.fogCell), 0, N - 1); return j * N + i; }
  // 2 = seen, 1 = radar blip, 0 = hidden
  detect(team, e) {
    if (e.team === team) return 2; const t = this.teams[team], c = this.cell(e.x, e.z), quiet = e.def.kind === 'unit' && this.perks[e.team].low_signature, SO = quiet ? t.sonarLo : t.sonar, RA = quiet ? t.radarLo : t.radar;
    if (e.def.mine) return t.sonar[c] || t.fullSonar || this.nearOwn(team, e, 14) ? 2 : 0;
    if (e.layer === 'sub') { const k = 1 - (e.def.stealth || 0); if (SO[c] || t.fullSonar) return t.vis[c] && this.nearOwn(team, e, 80 * k) ? 2 : 1; return t.vis[c] && this.nearOwn(team, e, 60 * k) ? 2 : 0; }
    if (t.vis[c]) return 2;
    if (e.layer === 'sea' && (SO[c] || t.fullSonar)) return 1;
    if ((RA[c] || t.fullRadar) && !this.teams[e.team].jam[c] && !e.def.radarStealth && !(e.def.air && e.def.stealth > .5)) return 1;
    return 0;
  }
  nearOwn(team, e, r) { let f = false; this.near(e.x, e.z, r, o => { if (o.team === team) f = true; }); return f; }

  // ---------- combat ----------
  // can this weapon work where the shooter is right now (guns only above water, torpedoes only in it)
  usable(e, w) {
    const under = e.layer === 'sub', amph = e.def.domain === 'amphib';
    if (amph) return under ? !!(w.submergedOnly || w.torp) : !(w.submergedOnly || w.torp);
    return true;
  }
  weapons(e, dt) {
    const d = e.def;
    if (d.mine) return this.mine(e, dt);
    if (e.bomb) this.bombStep(e, dt);
    e.tgtT -= dt;
    const retarget = e.tgtT <= 0; if (retarget) e.tgtT = .35 + Math.random() * .15;
    let aimed = false;
    for (let n = 0; n < d.weapons.length; n++) {
      const i = n === 0 ? d.mainW : n <= d.mainW ? n - 1 : n, w = d.weapons[i], main = i === d.mainW; e.wcd[i] -= dt; // main gun first
      if (w.stock) continue;
      if (!this.usable(e, w)) { e.wt[i] = 0; continue; }
      let t = null;
      if (e.forceTarget) { const f = this.get(e.forceTarget); if (f && this.canHit(w, f.layer)) t = f; }
      if (t && d.kind === 'building' && !this.inRange(e, t, w, 1)) t = null;
      if (!t) {
        t = this.get(e.wt[i]);
        if (t && (t.team === e.team || !this.canHit(w, t.layer) || !this.inRange(e, t, w, w.type === 'bomb' ? 99 : 1.25) || !this.detect(e.team, t))) t = null;
        // side guns help the main gun when they can reach its target
        if (!main && retarget) { const m = this.get(e.wt[d.mainW]); if (m && m !== t && this.canHit(w, m.layer) && this.inRange(e, m, w, 1)) t = m; }
        if (!t && retarget) t = this.acquire(e, w);
        else if (t && retarget && t.def.wall) t = this.acquire(e, w) || t;
        e.wt[i] = t ? t.id : 0;
      } else e.wt[i] = t.id;
      if (w.type === 'bomb') { if (t && !e.bomb && e.wcd[i] <= 0) this.bombRun(e, i, w, t); continue; }
      let ok = true;
      if (t) {
        const brg = Math.atan2(t.x - e.x, t.z - e.z);
        if (main) { e.aim = brg; aimed = true; }
        if (d.turreted) {
          if (main) { const sol = this.solve(e, w, t), want = wrapA(sol.yaw - e.yaw), diff = wrapA(want - e.tr); e.tr = wrapA(e.tr + clamp(diff, -d.turretSpeed * dt, d.turretSpeed * dt)); e.tp += clamp(sol.pitch - e.tp, -1.4 * dt, 1.4 * dt); ok = Math.abs(wrapA(want - e.tr)) < (w.type === 'mg' ? .16 : .07) && Math.abs(sol.pitch - e.tp) < .12; }
        } else if (d.air || w.torp) ok = Math.abs(wrapA(brg - e.yaw)) < (w.type === 'mg' && !main ? 9 : d.hover ? .5 : w.torp ? 1.1 : .7);
      }
      if (!t || e.wcd[i] > 0 || !ok || !this.inRange(e, t, w, 1)) continue;
      const tm = this.teams[e.team];
      if (w.energyPerShot || w.metalPerShot) { if (tm.e < (w.energyPerShot || 0) * 1.1 || tm.m < (w.metalPerShot || 0)) { e.wcd[i] = .5; continue; } tm.e -= w.energyPerShot || 0; tm.m -= w.metalPerShot || 0; }
      if (d.domain === 'sub' && w.surfaceOnly) e.surfT = 5;
      e.wcd[i] = w.reload * (0.94 + Math.random() * .12);
      this.fire(e, i, w, t);
    }
    if (!aimed && d.turreted) { e.tr = wrapA(e.tr + clamp(wrapA((d.kind === 'building' ? e.tr + dt * .12 : 0) - e.tr), -d.turretSpeed * .5 * dt, d.turretSpeed * .5 * dt)); e.tp += clamp(0 - e.tp, -.5 * dt, .5 * dt); }
  }
  // mines: each charge goes off once when an enemy hull passes over it
  mine(e, dt) {
    const w = e.def.weapons[0]; e.wcd[0] -= dt; if (e.wcd[0] > 0 || !w) return; let hit = null;
    this.near(e.x, e.z, w.range + 34, o => { if (o.team !== e.team && o.def.kind === 'unit' && o.built >= 1 && (o.layer === 'sea' || o.layer === 'sub') && this.dist(e, o) < w.range + o.def.size * .35) hit = o; });
    if (!hit) return; e.wcd[0] = 1.2; e.charges--;
    this.emit({k: 'mine', x: hit.x, y: -1, z: hit.z, aoe: w.aoe, team: e.team}); this.damage(hit, w.dmg, e.team, e.id);
    if (e.charges <= 0) this.kill(e, true);
  }
  // flight time, arc height and launch angles of one shot. arc: 'flat' | 'lob' | 'home' | 'beam'
  ball(e, w, t) {
    const ty = w.type, dd = Math.max(1, this.dist(e, t));
    if (/laser|beam/.test(ty)) return {T: .1, g: 0, arc: 'beam'};
    if (/rail/.test(ty) && w.dmg >= 2000) return {T: Math.max(.08, dd / 900), g: 0, arc: 'flat'}; // rail artillery slug
    if (/rail|sniper/.test(ty)) return {T: .05, g: 0, arc: 'beam'};
    if (/flak/.test(ty)) return {T: dd / 260, g: 0, arc: 'flat'};
    if (ty === 'mg') return {T: dd / 170, g: 0, arc: 'flat'};
    if (/missile/.test(ty) || (/rocket/.test(ty) && t.layer === 'air')) return {T: clamp(dd / 110, .6, 5), g: 0, arc: 'home'};
    if (/torp/.test(ty)) return {T: Math.max(.6, dd / 60), g: 0, arc: 'home'};
    if (/depth/.test(ty)) return {T: 2.2 + dd / 60, g: 25, arc: 'lob'};
    if (/rocket/.test(ty)) { const T = clamp(1 + dd / 130, 1.2, 4), H = dd * .22; return {T, g: 8 * H / (T * T), arc: 'lob'}; }
    if (/artillery|howitzer|mortar/.test(ty) || ((/shell|plasma/.test(ty)) && dd > 260)) { const H = clamp(dd * (/shell|plasma/.test(ty) ? .2 : .3), 10, 210), T = clamp(1.3 + dd / 160, 1.6, 7.5); return {T, g: 8 * H / (T * T), arc: 'lob'}; }
    if (/plasma/.test(ty)) return {T: dd / 95, g: 0, arc: 'flat'};
    return {T: dd / 125, g: 9, arc: 'flat'};
  }
  aimY(t) { return t.y + (t.def.air ? 0 : t.layer === 'sub' && t.def.domain === 'sub' ? 0 : t.def.kind === 'building' ? Math.min(4, t.def.size * .25) : Math.min(4, t.def.size * .3)); }
  solve(e, w, t) {
    const b = this.ball(e, w, t), lead = b.arc === 'beam' || b.arc === 'home' ? 0 : b.T, x = t.x + (t.vx || 0) * lead, z = t.z + (t.vz || 0) * lead, dh = Math.max(1, Math.hypot(x - e.x, z - e.z));
    const dy = this.aimY(t) - (e.y + e.def.size * .4), pitch = b.arc === 'home' ? Math.atan2(dy, dh) + (w.torp ? 0 : .15) : b.arc === 'beam' ? Math.atan2(dy, dh) : Math.atan2(dy / b.T + .5 * b.g * b.T, dh / b.T);
    return {yaw: Math.atan2(x - e.x, z - e.z), pitch: clamp(pitch, -.3, 1.35)};
  }
  inRange(e, t, w, slack) {
    const dd = this.dist(e, t), r = w.range * this.rangeMul(e, w) * slack + t.def.size * .4;
    return dd <= r && dd >= (w.minRange || 0);
  }
  acquire(e, w) {
    const d = e.def; let best = null, bs = 1e18;
    const bomb = w.type === 'bomb', R = bomb ? (e.engage ? 260 : 170) : w.range * this.rangeMul(e, w) + (e.engage && d.kind === 'unit' && !d.commander ? 45 : 0), big = w.dmg >= 700;
    const consider = o => {
      if (o.team === e.team || !o.alive || o.built < .02) return;
      if (!this.canHit(w, o.layer)) return;
      const dd = this.dist(e, o) - o.def.size * .4; if (dd > R || dd < (w.minRange || 0)) return;
      if (!this.detect(e.team, o)) return;
      let s = dd + 20; if (o.def.armed) s *= .55; if (o.def.commander) s *= .8; if (o.def.wall) s *= e.blocked ? .25 : 8; if (o.def.mine) s *= 3;
      if (big && o.def.hp < w.dmg * .3 && o.def.kind === 'unit') s *= 2.5; // do not waste a siege round on a scout
      if (bomb) s *= o.def.kind === 'building' ? .6 : o.speedNow > 4 ? 2 : 1;
      if (o.retal === e.id || e.retal === o.id) s *= .8;
      if (s < bs) { bs = s; best = o; }
    };
    if (R > 600) { for (const o of this.list) consider(o); } else this.near(e.x, e.z, R + 20, consider);
    return best;
  }
  // bombers: start the stick when the falling bombs will straddle the target
  bombRun(e, i, w, t) {
    const n = w.salvo || 1, iv = .15, h = Math.max(4, e.y - 1 - this.surf(t.x, t.z)), T = Math.sqrt(2 * h / 30), sn = Math.sin(e.yaw), cs = Math.cos(e.yaw);
    const rx = t.x + (t.vx || 0) * T - e.x, rz = t.z + (t.vz || 0) * T - e.z, ahead = rx * sn + rz * cs, lat = Math.abs(rx * cs - rz * sn), sp = e.speedNow, lead = sp * T + (n - 1) / 2 * iv * sp;
    if (lat > Math.max(6, (w.aoe || 0) * .55 + t.def.size * .35)) return;
    if (ahead <= lead + 1 && ahead > lead - Math.max(12, t.def.size * .6)) { e.bomb = {n, t: 0, iv, w: this.opening(e, w), wi: i, tgt: t.id}; e.wcd[i] = w.reload; }
  }
  // first volley after a quiet time hits harder (Vex); any shot ends the quiet time
  opening(e, w) { const up = this.ambushReady(e), p = this.perks[e.team].first_blood; e.lastFire = this.t; if (!up) return w; this.emit({k: 'ambush', id: e.id, team: e.team}); return {...w, dmg: w.dmg * p.dmgMult}; }
  bombStep(e, dt) {
    const b = e.bomb; b.t -= dt; if (b.t > 0) return; b.t += b.iv; b.n--;
    const y0 = e.y - 1.5, vx = Math.sin(e.yaw) * e.speedNow, vz = Math.cos(e.yaw) * e.speedNow; let T = Math.sqrt(2 * Math.max(3, y0 - this.surf(e.x, e.z)) / 30);
    for (let k = 0; k < 3; k++) T = Math.sqrt(2 * Math.max(2, y0 - this.surf(e.x + vx * T, e.z + vz * T)) / 30);
    const ix = e.x + vx * T, iz = e.z + vz * T, from = {x: e.x, y: y0, z: e.z}, to = {x: ix, y: this.surf(ix, iz), z: iz};
    this.launchShot(e, b.wi, b.w, null, from, to, T, 0, {T, g: 30, arc: 'bomb'}, {x: vx, z: vz});
    if (b.n <= 0) { e.bomb = null; e.runOut = 2.4; }
  }
  fire(e, wi, w, t) {
    w = this.opening(e, w);
    const from = {x: e.x, y: e.y + (e.def.air ? -1 : e.layer === 'sub' ? 0 : e.def.size * .4), z: e.z}, b = this.ball(e, w, t), T = b.T, homing = b.arc === 'home', guided = homing || b.arc === 'beam' || /flak|mg/.test(w.type);
    let tx = t.x + (homing || b.arc === 'beam' ? 0 : (t.vx || 0) * T), tz = t.z + (homing || b.arc === 'beam' ? 0 : (t.vz || 0) * T); const ty = this.aimY(t), dd = Math.hypot(tx - from.x, tz - from.z);
    const spread = guided ? 0 : b.arc === 'lob' ? Math.min(14, 1.5 + dd * .018) : Math.min(5, dd * .008), n = w.salvo || 1, gap = /rocket|missile/.test(w.type) ? .13 : .1;
    for (let k = 0; k < n; k++) {
      let ix = tx, iz = tz, iy = ty;
      if (spread) { const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * spread * (n > 1 ? 1.5 : 1); ix += Math.cos(a) * q; iz += Math.sin(a) * q; const g = this.surf(ix, iz); if (b.arc === 'lob') iy = Math.max(g, t.def.air ? ty : g + (q < t.def.size * .4 ? Math.min(2, t.def.size * .2) : 0)); else iy = Math.max(g, ty); }
      this.launchShot(e, wi, w, guided ? t : null, from, {x: ix, y: iy, z: iz}, T, k * gap, b, {x: e.vx, z: e.vz}, k, t);
    }
  }
  // queue the damage of one projectile and tell the renderer. Enemy walls and shield domes on the way stop it.
  launchShot(e, wi, w, tgt, from, to, T, delay, b, vel, k = 0, aimed = tgt) {
    const p = {t: this.t + T + delay, x: to.x, y: to.y, z: to.z, dmg: w.dmg, aoe: w.aoe || 0, team: e.team, tgt: tgt ? tgt.id : 0, w, src: e.id, shot: ++this.shotId};
    let cut = false;
    if ((b.arc === 'flat' || b.arc === 'beam') && !e.def.air && e.def.size < 12 && this.walls?.length && aimed && !aimed.def.air && !aimed.def.wall) {
      const dx = to.x - from.x, dz = to.z - from.z, L2 = dx * dx + dz * dz || 1;
      for (const q of this.walls) { if (!q.alive || q.team === e.team) continue; const u = ((q.x - from.x) * dx + (q.z - from.z) * dz) / L2; if (u < .1 || u > .96) continue; if (Math.hypot(from.x + dx * u - q.x, from.z + dz * u - q.z) < 2.6 && from.y + (to.y - from.y) * u < q.y + 5) { cut = true; p.tgt = q.id; p.x = q.x; p.y = q.y + 2; p.z = q.z; p.t = this.t + delay + T * u; T *= u; to = {x: p.x, y: p.y, z: p.z}; tgt = q; break; } }
    }
    if (!w.torp && !/depth/.test(w.type)) for (const s of this.shields) {
      if (!s.alive || s.team === e.team || s.shDown > 0) continue; const R = s.def.shield.radius;
      if ((from.x - s.x) ** 2 + (from.z - s.z) ** 2 + (from.y - s.y) ** 2 < R * R) continue; // fired from inside
      const H = b.g * T * T / 8, N = 40; let u = -1;
      if (b.arc === 'beam') { for (let i = 1; i <= N; i++) { const q = i / N; if ((from.x + (to.x - from.x) * q - s.x) ** 2 + (from.z + (to.z - from.z) * q - s.z) ** 2 + (from.y + (to.y - from.y) * q - s.y) ** 2 < R * R) { u = q; break; } } }
      else for (let i = 1; i <= N; i++) { const q = i / N, y = b.arc === 'bomb' ? from.y + (to.y - from.y) * q * q : from.y + (to.y - from.y) * q + H * 4 * q * (1 - q); if ((from.x + (to.x - from.x) * q - s.x) ** 2 + (from.z + (to.z - from.z) * q - s.z) ** 2 + (y - s.y) ** 2 < R * R) { u = q; p.shY = y; break; } }
      if (u < 0) continue;
      p.sh = s.id; p.shT = this.t + delay + T * u; p.shP = {x: from.x + (to.x - from.x) * u, y: p.shY ?? from.y + (to.y - from.y) * u, z: from.z + (to.z - from.z) * u};
      if (b.arc === 'beam') { to = p.shP; } // the beam visibly ends on the dome
      break;
    }
    this.pending.push(p);
    this.emit({k: 'shot', shot: p.shot, src: e.id, wi, n: k, type: w.type, from, to, T, delay, tgt: tgt ? tgt.id : 0, home: b.arc === 'home', arc: b.arc, g: b.g, cut: b.arc === 'beam' && !!(p.sh || cut), aoe: w.aoe || 0, dmg: w.dmg, air: aimed?.layer === 'air', vel});
  }
  impacts() {
    if (!this.pending.length) return;
    const keep = [], now = this.t, list = this.pending; this.pending = []; // explosions queued by kills land in the fresh list
    for (const p of list) {
      if (p.sh && p.shT <= now) {
        const s = this.get(p.sh); p.sh = 0;
        if (s && s.sh > 0 && !(s.shDown > 0)) {
          this.emit({k: 'absorb', shot: p.shot, id: s.id, ...p.shP}); s.shHit = now; s.sh -= p.dmg * (p.aoe > 0 ? 1.15 : 1);
          if (s.sh <= 0) { s.sh = 0; s.shDown = s.def.shield.down; this.emit({k: 'shielddown', id: s.id}); if (s.team === 0) this.msg(0, 'Shield down! It restarts in ' + Math.round(s.shDown) + ' s', 'warn'); }
          continue;
        }
      }
      if (p.t > now) { keep.push(p); continue; }
      let hit = null;
      if (p.tgt) { hit = this.get(p.tgt); if (hit) { p.x = hit.x; p.z = hit.z; p.y = hit.y; this.damage(hit, p.dmg, p.team, p.src, p.w?.type); } }
      if (p.aoe > 0 || !p.tgt) this.splash(p);
    }
    this.pending = keep.concat(this.pending);
  }
  // ---------- strategic missiles ----------
  side(team) { return {a: 'the Aegis Union', v: 'the Vex Collective'}[this.teams[team].faction] || this.teams[team].name; }
  strikeWeapon(e) { return e?.def.weapons.find(w => w.strategic); }
  canLaunch(id) { const e = this.get(id); return !!(e && e.built >= 1 && e.def.silo && e.ammo >= 1 && !e.launching); }
  launch(id, x, z) {
    const e = this.get(id), w = this.strikeWeapon(e); if (!w || e.built < 1) return false;
    if (e.ammo < 1 || e.launching) { if (e.team === 0) this.msg(0, e.launching ? 'Launch already in progress' : `Missile not ready (${Math.round(e.ammoP * 100)}%)`, 'warn'); return false; }
    if (Math.hypot(x - e.x, z - e.z) < (w.minRange || 0) * .5) { if (e.team === 0) this.msg(0, 'Target is too close to the silo', 'warn'); return false; }
    { const c = this.get(this.teams[e.team].commander); if (e.team === 0 && c && Math.hypot(c.x - x, c.z - z) < (w.aoe || 80) + 5) { this.msg(0, 'Your commander is inside the blast area. Move it first or pick another target', 'warn'); return false; } }
    e.ammo--; const wait = w.doomsday ? Math.max(10, w.warning ?? 45) : 4, T = w.doomsday ? 14 : clamp(6 + Math.hypot(x - e.x, z - e.z) / 90, 8, 14);
    const s = {id: this.nextId++, src: e.id, team: e.team, doom: w.doomsday, x, z, fx: e.x, fy: e.y, fz: e.z, t0: this.t, lift: this.t + wait, hit: this.t + wait + T, T, dmg: w.dmg, aoe: w.aoe || 80, need: w.interceptsNeeded || (w.doomsday ? 3 : 1), w, up: false};
    e.launching = s.id; this.strikes.push(s);
    if (w.doomsday) this.msg(null, `WARNING: Doomsday launch started by ${this.side(e.team)}. Impact in ${Math.round(wait + T)} seconds`, 'alert');
    else this.msg(null, `Strategic missile launched by ${this.side(e.team)}`, 'alert');
    this.emit({k: 'armed', strike: s.id, src: e.id, doom: s.doom}); return true;
  }
  strikeStep(dt) {
    if (!this.strikes.length) return;
    for (const s of this.strikes) {
      const src = this.get(s.src);
      if (!s.up && !src) { s.dead = true; this.msg(null, s.doom ? 'The Doomsday silo was destroyed. Launch aborted' : 'Missile silo destroyed before launch', 'good'); continue; }
      if (!s.up && this.t >= s.lift) { s.up = true; src.launching = 0; this.emit({k: 'liftoff', strike: s.id, src: s.src, doom: s.doom, from: {x: s.fx, y: s.fy, z: s.fz}, to: {x: s.x, y: this.surf(s.x, s.z), z: s.z}, T: s.hit - s.lift, team: s.team}); }
      if (s.up && this.t > s.hit - 5.5 && this.t < s.hit - 1.5) for (const a of this.amiss || []) { // interceptors
        if (!a.alive || a.team === s.team || a.ammo < 1 || (s.sent || 0) >= s.need || this.t < (a.icd || 0)) continue; const w = a.def.weapons.find(w => w.interceptor);
        if (Math.hypot(a.x - s.x, a.z - s.z) > w.range + s.aoe * .5) continue;
        a.ammo--; a.icd = this.t + .5; s.sent = (s.sent || 0) + 1; (s.ints ||= []).push(this.t + 1.4); this.emit({k: 'intercept', strike: s.id, src: a.id, T: 1.4});
      }
      if (s.ints) { const n = s.ints.length; s.ints = s.ints.filter(t => t > this.t); s.need -= n - s.ints.length; s.sent -= n - s.ints.length; if (s.need <= 0) { s.dead = true; this.emit({k: 'shotdown', strike: s.id}); this.msg(null, s.doom ? 'The Doomsday missile was shot down!' : 'Strategic missile intercepted', 'good'); continue; } }
      if (s.up && this.t >= s.hit) { s.dead = true; this.emit({k: 'nukehit', strike: s.id, doom: s.doom, x: s.x, y: this.surf(s.x, s.z), z: s.z, aoe: s.aoe}); this.splash({x: s.x, y: this.surf(s.x, s.z), z: s.z, dmg: s.dmg, aoe: s.aoe, team: s.team, src: s.src, all: true, w: {ground: true, sea: true, air: true, sub: true}}); }
    }
    this.strikes = this.strikes.filter(s => !s.dead);
  }
  splash(p) {
    const r = Math.max(p.aoe, 3);
    this.near(p.x, p.z, r + 24, o => {
      if (o.id === p.tgt || (o.team === p.team && !p.all)) return; // strategic warheads hurt everyone
      if (!this.canHit(p.w || {ground: true, sea: true}, o.layer)) return;
      const dd = Math.hypot(o.x - p.x, o.z - p.z) - o.def.size * .4;
      if (dd > r) return;
      if (p.y !== undefined && !p.all && (o.layer === 'air') !== (p.y > this.surf(p.x, p.z) + 12) && (o.layer === 'air' || p.y > this.surf(p.x, p.z) + 12)) return; // ground bursts do not reach aircraft
      const k = p.aoe > 0 ? 1 - Math.max(0, dd) / r * .75 : 1;
      this.damage(o, p.dmg * k, p.team, p.src, p.w?.type);
    });
    if (p.aoe > 6) for (const f of this.features.values()) if (f.kind === 'tree' && (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < p.aoe * p.aoe * .3 && !f.burnt) { f.burnt = true; f.e *= .3; this.emit({k: 'treeburn', id: f.id}); }
  }
  damage(e, dmg, team, src, type = '') {
    if (!e.alive) return;
    { const P = this.perks[e.team]; if (P.dug_in && this.braced(e)) dmg *= 1 - P.dug_in.reduction; if (P.slipstream && P.slipstream.types.includes(type) && this.slipping(e)) dmg *= 1 - P.slipstream.reduction; }
    e.hp -= dmg; e.lastHit = this.t; if (src && team !== e.team) e.retal = src;
    if (e.team === 0 || e.team === 1) { const T = this.teams[e.team]; if ((e.def.kind === 'building' && !e.def.wall || e.def.commander) && team !== e.team && this.t - T.alertT > (e.def.commander ? 12 : 25)) { T.alertT = this.t; this.msg(e.team, e.def.commander ? 'Your commander is under attack!' : `${e.def.label} is under attack`, 'warn'); this.emit({k: 'alert', team: e.team, x: e.x, z: e.z}); } }
    if (e.hp <= 0) { const s = this.get(src); if (team >= 0 && team !== e.team) this.teams[team].kills++; if (s) s.kills = (s.kills || 0) + 1;
      const P = team >= 0 && team !== e.team && this.perks[team]?.scavengers; if (P && e.built >= 1) { const T = this.teams[team], m = e.def.cost.m * P.killShare; T.m = Math.min(T.mMax, T.m + m); if (m >= 1) this.emit({k: 'gain', x: e.x, y: e.y + 3, z: e.z, m, team}); }
      this.kill(e); }
  }
  kill(e, silent = false) {
    if (!e || !e.alive) return; e.alive = false; this.ents.delete(e.id);
    const d = e.def, t = this.teams[e.team]; if (!silent) t.losses++;
    if (d.kind === 'building') this.markBuilding(e, -1);
    if (e.bomb) e.bomb = null;
    if (e.prod) { const p = this.get(e.prod); if (p) this.kill(p, true); }
    this.emit({k: 'die', id: e.id, team: e.team, type: e.type, x: e.x, y: e.y, z: e.z, size: d.size, domain: d.domain, silent, built: e.built});
    if (silent) return;
    if (e.built > .3) {
      const wm = d.cost.m * (d.kind === 'building' ? .4 : .5) * e.built;
      if (wm > 4 && !d.sea && !d.wall && e.layer !== 'sub' && !e.wet && this.ground(e.x, e.z) > -3) { const old = []; for (const f of this.features.values()) if (f.kind === 'wreck') old.push(f); if (old.length > 60) { this.features.delete(old[0].id); this.emit({k: 'unfeature', id: old[0].id}); } this.addFeature({kind: 'wreck', x: e.x, z: e.z, m: wm, e: 0, r: d.size * .5, src: e.type, f: e.f, yaw: e.yaw, size: d.size}); }
    }
    const boom = d.deathAoe ? {aoe: d.deathAoe, dmg: d.deathAoe * (d.commander ? 16 : 14)} : d.commander ? {aoe: 110, dmg: 2600} : d.deathBoom ? {aoe: d.size * d.deathBoom, dmg: 1500 * d.deathBoom} : null;
    if (boom) { this.pending.push({t: this.t + .05, x: e.x, y: e.y, z: e.z, dmg: boom.dmg, aoe: boom.aoe, team: -1, tgt: 0, all: true, w: {ground: true, sea: true, sub: true}, src: 0}); this.emit({k: 'bigboom', x: e.x, y: e.y, z: e.z, aoe: boom.aoe}); }
    if (d.commander && this.teams[e.team].commander === e.id) this.teams[e.team].commander = null;
  }
  checkWin() {
    if (this.t < 2 || this.over) return;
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
