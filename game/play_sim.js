// Playtest game rules: plain-data simulation (no three.js). Units, buildings, economy, orders, combat, vision.
// The renderer reads sim.ents / sim.features and drains sim.events each frame. Port target: Godot.
import {DMath as Math, sq} from './dmath.js'; // same bits in every browser
import {getDef, getPerk, metalYield, solarOutput, windOutput, sunAt, windAt, trackSun, trackWind, tidalOutput, GRID, isPlant, baseStorage, startRes} from './play_data.js';
import {NavGrid, navCell} from './play_path.js';
import {ROOF} from './play_roof.js';
import {HULL, BODY} from './play_hull.js';
import {baySpot} from './factory_bays.js';
import {satAt, satCount, satLink, satPick} from './play_orbit.js';
import {lander, thinkLand, hosts, layer as airLayer, seaNear, deckOf, fits} from './play_land.js';
import {cleanForm, frame, placeAt} from './play_form.js';

const TAU = Math.PI * 2;
const wrapA = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const turnTo = (a, b, max) => { const d = wrapA(b - a); return Math.abs(d) <= max ? b : a + Math.sign(d) * max; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const UNIT_CAP = 150, CAP_MIN = 50, CAP_MAX = 2000; // units per side: the default and the limits of the match option unitCap
export const cleanCap = v => { v = Math.round(typeof v === 'number' || typeof v === 'string' && v.trim() ? +v : NaN); return Number.isFinite(v) ? Math.max(CAP_MIN, Math.min(CAP_MAX, v)) : UNIT_CAP; };
export const STEP = 1 / 20;

// points of a ship's hull that must stay clear of the ground: h half length, w half width, every 9 m or closer
const keelPts = (h, w) => { const K = Math.round(h * 2) * 1000 + Math.round(w * 4); let p = KEELS.get(K); if (!p) { p = [[h, 0], [-h, 0]]; const n = Math.max(1, Math.ceil(h * .75 / 9)); for (let i = -n; i <= n; i++) p.push([h * .75 * i / n, w], [h * .75 * i / n, -w]); KEELS.set(K, p); } return p; }, KEELS = new Map();
const HF = new Float64Array(1), HI = new Uint32Array(HF.buffer); // the bits of a number, for stateHash()
// do three circles {x, z, r} have ground in common?
function shared(...C) {
  const inAll = (x, z) => C.every(c => sq(c.x - x) + sq(c.z - z) <= c.r * c.r + 1e-6); if (C.some(c => inAll(c.x, c.z))) return true;
  for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) { const a = C[i], b = C[j], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz; if (d2 < 1e-6) continue; const k = (a.r * a.r - b.r * b.r + d2) / (2 * d2), h2 = a.r * a.r / d2 - k * k; if (h2 < 0) { if (inAll(a.x + dx * k, a.z + dz * k)) return true; continue; } const h = Math.sqrt(h2); if (inAll(a.x + dx * k - dz * h, a.z + dz * k + dx * h) || inAll(a.x + dx * k + dz * h, a.z + dz * k - dx * h)) return true; }
  return false;
}
const U = undefined;
export class Sim {
  // world: {size, x0, z0, height(x,z) water at 0, metalAt(x,z), metalKind, nodes, vents, starts, wind:{dir,strength}, trees:[{x,z,r?}]}
  // teams: [{faction:'a'|'v', name, side: alliance (own one when left out), start: index in world.starts, bonus}], opts: {mode:'commander'|'annihilation', bonus:[1,1], unitCap: most units per team, sandbox: team that never runs out of anything, knows every tier and builds teams[i].rush times as fast; such a match has no end}
  constructor(world, teams, opts = {}) {
    this.w = world; this.unitCap = cleanCap(opts.unitCap); this.mode = opts.mode || 'commander'; this.sandbox = opts.sandbox ?? -1; this.ff = opts.friendlyFire !== false; this.careful = new Set(); // ff: own splash and stray shots hurt own things; careful: teams (AI) that hold fire when a blast would hurt mostly their own
    this.t = 0; this.nextId = 1; this.over = null;
    this.seed = (opts.seed ?? Math.random() * 4294967296) >>> 0; this.rs = this.seed; this.tick = 0; this.cmds = []; this.sums = []; // the only Math.random of the match: a seed when none is given. cmds: every player command with its tick, sums: [tick, stateHash()] of every second
    this.rnd = () => { const a = this.rs = (this.rs + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.ents = new Map(); this.list = []; this.features = new Map(); this.events = []; this.charging = []; this.pending = []; this.pathQ = [];
    this.nav = new NavGrid({height: world.height, x0: world.x0, z0: world.z0, size: world.size, starts: world.starts}, navCell(world.size));
    this.fogN = Math.max(128, Math.min(256, Math.round(world.size / 8))); this.fogCell = world.size / this.fogN;
    const sr = startRes(); this.teams = teams.map((t, i) => ({i, faction: t.faction, name: t.name || ('Team ' + (i + 1)), m: sr.m, e: sr.e, mMax: 1000, eMax: 1000, mIn: 0, eIn: 0, mOut: 0, eOut: 0,
      eSat: 1, scale: 1, side: t.side ?? i, start: t.start ?? i, bonus: t.bonus ?? opts.bonus?.[i] ?? 1, tech: 1, units: 0, alive: true, commander: null, kills: 0, losses: 0,
      vis: new Uint8Array(this.fogN * this.fogN), seen: new Uint8Array(this.fogN * this.fogN), radar: new Uint8Array(this.fogN * this.fogN), sonar: new Uint8Array(this.fogN * this.fogN), radarLo: new Uint8Array(this.fogN * this.fogN), sonarLo: new Uint8Array(this.fogN * this.fogN), radarNear: new Uint8Array(this.fogN * this.fogN), sonarNear: new Uint8Array(this.fogN * this.fogN), fullRadar: false, jam: new Uint8Array(this.fogN * this.fogN), ping: new Uint8Array(this.fogN * this.fogN), alertT: -99}));
    // alliances: friends share one picture of the map (the same arrays), so what one of them sees or detects all of them do. sides: [{side, t: [teams], mask: their bits in e.known}]
    this.sideOf = this.teams.map(t => t.side); this.sides = []; for (const t of this.teams) { const S = this.sides.find(q => q.side === t.side); if (!S) { this.sides.push({side: t.side, t: [t], mask: 1 << t.i}); continue; } for (const k of ['vis', 'seen', 'radar', 'sonar', 'radarLo', 'sonarLo', 'radarNear', 'sonarNear', 'jam', 'ping']) t[k] = S.t[0][k]; S.t.push(t); S.mask |= 1 << t.i; }
    this.env = {day: 0.28, dayLen: opts.dayLen || 360, sunAz: 0, sunElev: .5, windDir: world.wind?.dir ?? .6, windStrength: world.wind?.strength ?? .6, windBase: world.wind?.strength ?? .6};
    this.strikes = []; this.shields = []; this.shotId = 0; this.hasVents = !!world.vents?.length; this.hasWater = world.hasWater !== false && this.scanWater();
    this.visT = 0; this.hashT = 0; this.perks = this.teams.map(t => { const o = {}; for (const id of ['dug_in', 'steady_aim', 'deep_veins', 'masonry', 'slipstream', 'first_blood', 'scavengers', 'quick_rise', 'work_signature', 'skimmers']) o[id] = getPerk(t.faction, id); return o; }); this.hash = new Map(); this.HC = 64;
    (world.trees || []).forEach((tr, i) => this.addFeature({kind: 'tree', ti: i, x: tr.x, z: tr.z, e: tr.e ?? 30, m: tr.m || 0, r: Math.min(5, tr.r ?? 3), s: tr.s ?? 1, v: tr.v ?? 0}));
    this.teams.forEach((t, i) => {
      const s = world.starts[t.start] || world.starts[i % world.starts.length]; t.home = {x: s.x, z: s.z};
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
    if (e.def.under) return e.def.extractor && this.ground(e.x, e.z) > -4 ? 'sea' : 'sub'; // submarine yards and extractors stand on the sea floor; in the shallows guns reach them too
    if (e.def.kind === 'building' && e.wet) return 'sea';
    if (d === 'air') return airLayer(this, e); if (d === 'sub') return 'sub'; if (d === 'sea' || d === 'water_building') return 'sea';
    if (d === 'hover') return this.ground(e.x, e.z) < 0 ? 'sea' : 'ground';
    return 'ground';
  }
  navLayer(d) { return d.domain === 'air' ? 'air' : d.domain === 'sea' ? 'sea' : d.domain === 'sub' ? 'sub' : d.domain === 'hover' ? 'hover' : d.domain === 'amphib' ? 'amphib' : 'land'; }
  canHit(w, layer) { return layer === 'air' ? w.air : layer === 'sub' ? w.sub : layer === 'sea' ? (w.sea || w.ground) : w.ground; }
  emit(ev) { if (this.events.length < 4000) this.events.push(ev); }
  // friends: the same team or the same alliance. team -1 (nobody) is friend to no one. Orders are only for a team's own things
  ally(a, b) { return a === b || (a >= 0 && b >= 0 && this.sideOf[a] === this.sideOf[b]); }
  allies(team) { return this.teams.filter(t => t.i !== team && t.side === this.sideOf[team]); }
  foes(team) { return this.teams.filter(t => t.side !== this.sideOf[team]); }
  human(team) { return !this.teams[team].cpu; } // hints and refusals are for players, whichever side they are on
  msg(team, text, kind = 'info') { this.emit({k: 'msg', team, text, kind}); }
  addFeature(f) { f.id = this.nextId++; f.y = this.surf(f.x, f.z); this.features.set(f.id, f); return f; }

  spawn(team, id, x, z, built = 1) {
    const f = this.teams[team].faction, def = getDef(id, f); if (!def) return null;
    const e = {id: this.nextId++, team, f, type: id, def, x, z, px: x, pz: z, y: 0, yaw: 0, vx: 0, vz: 0, hp: built >= 1 ? def.hp : Math.max(1, def.hp * .02),
      built, alive: true, orders: [], path: null, pathFor: null, wcd: def.weapons.map(() => this.rnd() * .5), wt: def.weapons.map(() => 0), tgtT: this.rnd() * .4, aim: 0, aimP: 0,
      layer: 'ground', speedNow: 0, work: null, workT: 0, upgrade: null, queue: [], rally: null, prod: null, panel: 0, turbine: 0, nano: null, lastHit: -99, kills: 0, tr: 0, tp: 0, ammo: 0, ammoP: 0, idleT: 0, stallT: 0, born: this.t, bank: 0, holdT: 0, orbit: this.rnd() * TAU,
      // everything that comes later in a life, named from the start: all units and buildings have one and the same layout, which makes every step a good deal faster (absent and undefined are the same to the rules and to saves)
      fm: U, fe: U, fu: U, nanoOn: U, goal: U, engage: U, forceTarget: U, spot: U, sup: U, blocked: U, still: U, py: U, pyaw: U, crowd: U, w: U, roll: U, pitch: U, ppitch: U, proll: U, legs: U, restK: U, hx: U,
      hz: U, restD: U, front: U, avo: U, sx: U, sz: U, wx: U, wz: U, aiW: U, help: U, nanoT: U, nanoF: U, face: U, wkT: U, wk: U, aimed: U, driveT: U, aimW: U, nanoAt: U, pathPending: U, pathTry: U, pathVer: U,
      pathEnd: U, best: U, stuckGoal: U, tail: U, gain: U, stuck: U, wallT: U, frN: U, wet: U, yieldF: U, padK: U, padY: U, known: U, doneT: U, age: U, fit: U, chg: U, lane: U, sun: U, align: U, gridN: U, aiR: U,
      capped: U, outN: U, out: U, laneYaw: U, from: U, leave: U, airT: U, hold: U, armyG: U, asT: U, boostT: U, stallN: U, noChase: U, on: U, idle: U, off: U, bootT: U, nearT: U, beatT: U, foeT: U, lastFire: U, retal: U,
      mend: U, helpT: U, helpAt: U, hang: U, vy: U, tx: U, tz: U, roof: U, thT: U, thr: U, dock: U, apN: U, apT: U, down: U, slideO: U, landed: U, landedT: U, sh: U, shDown: U, charges: U, doom: U, tear: U,
      tearT: U, scrap: U, scrapT: U, scrapNew: U, surfT: U, esc: U, unf: U, sb: U, sq: U, sqT: U, offT: U, held: U, shx: U, shz: U, shk: U, launching: U, noStock: U, stay: U, careful: U, pp: U, bomb: U, careT: U,
      clr: U, dockQ: U, focId: U, focL: U, focT: U, fullT: U, holdFT: U, holdId: U, landT: U, lowT: U, noLos: U, post: U, readyT: U, runOut: U, saved: U, scanA: U, scanT: U, set: U, wakeT: U};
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
  buildingY(e) { return e.padY != null ? e.padY : e.def.wall && !e.wet ? this.wallY(e.x, e.z) : e.def.placement === 'water' ? 0 : e.def.extractor ? this.ground(e.x, e.z) : e.wet && !e.def.wall ? 1.1 : this.surf(e.x, e.z); }
  markBuilding(e, delta) {
    const d = e.def, [w, dd] = this.fp(e); const water = e.wet; if (d.mine || d.under) return; // ships pass over what lies on the sea floor
    const layers = water ? (d.placement === 'water' ? ['sea', 'hover'] : ['sea', 'hover', 'amphib', 'land']) : d.placement === 'shore' ? ['land', 'hover', 'sea', 'amphib'] : ['land', 'hover', 'amphib'];
    this.nav.mark(e.x, e.z, w, dd, layers, delta);
  }
  // footprint in world directions, as large as the building really stands (e.fit: scale of a building with little room)
  fp(e, def = null) { const u = !def && e.upgrade && e.def.kind === 'building' ? e.upgrade : null, q = def || (u && getDef(u.to, e.f)) || e.def, k = def ? 1 : u ? u.fit || 1 : e.fit || 1, [w, d] = q.footprint || [8, 8], r = Math.round((e.yaw || 0) / (Math.PI / 2)) & 1; return r ? [d * k, w * k] : [w * k, d * k]; }
  wallY(x, z) { let y = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) y = Math.max(y, this.ground(x + a, z + b)); return y; } // walls stand on the highest ground they cover
  // how far the ground lies below the floor of a building, at the deepest point of its edge (its foundation reaches down to there)
  groundDrop(e) { if (e.padK === 'cut' && e.def.factory) return 0; const [w, d] = this.fp(e), n = Math.max(10, Math.ceil(Math.max(w, d) / 2)); let lo = 1e9; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) if (!i || !j || i === n || j === n) lo = Math.min(lo, this.ground(e.x + (i / n - .5) * w, e.z + (j / n - .5) * d)); return Math.max(0, Math.min(40, e.y - lo)); }
  depth(e) { const q = this.fp(e); return Math.round((e.yaw || 0) / (Math.PI / 2)) & 1 ? q[0] : q[1]; }

  // ---------- placement ----------
  // What the ground does to a building of this size here: {y, wet, mode, reason}. y = height it will stand on.
  // mode: 'land' | 'seabed' = level a pad, 'cut' = quay (only take away what is higher), 'none' = leave the ground alone.
  // Buildings that share ground share a height, so a base grows in terraces instead of digging into its neighbours.
  padAt(def, x, z, w, d, self = null) {
    const W = this.w, pl = def.placement, c = this.ground(x, z), hs = []; let water = 0, deep = 0;
    for (let a = -1; a <= 1; a += .5) for (let b = -1; b <= 1; b += .5) { const h = this.ground(x + a * w / 2, z + b * d / 2); hs.push(h); if (h < -.3) water++; if (h < -3) deep++; }
    hs.sort((p, q) => p - q); const lo = hs[0], hi = hs[24], wet = pl === 'water' || (pl !== 'land' && pl !== 'shore' && c < -.3), r = {y: 0, wet, mode: 'none', lo, hi, water, land: 25 - water, deep};
    if (pl === 'water') return r; if (wet && !def.extractor) { r.y = 1.1; return r; } // on a pontoon, its deck just above the waves
    if (def.wall || def.mine || !W.flatten) { r.y = def.extractor ? c : def.wall ? this.wallY(x, z) : Math.max(0, c); return r; }
    if (pl === 'shore') { r.y = clamp(c, .5, 1.6); r.mode = 'cut'; }
    else if (wet) { r.y = Math.min(-.4, hs[12]); r.mode = 'seabed'; }
    else { r.y = Math.max(.6, this.wantY ?? hs[16]); r.mode = 'land'; } // lean to the higher side: rather a terrace than a hole
    // Small bumps (and nearly all metal plates, also at the brink of a deck) stay as they are: the building stands on its highest point, a foundation hides the rest.
    const metal = W.metalKind === 'everywhere', mm = Math.max(w, d), brink = metal && hi - hs[8] < .6 ? 14 : 0, calm = Math.max(brink, def.factory ? 1.5 : (metal ? 3 : 2.5) + mm * .05), top = r.mode === 'land' && hi - lo <= calm + mm * .05 ? this.footTop(x, z, w, d, hi) : 1e9, free = Math.max(.6, top);
    const flat = () => { r.mode = 'flat'; r.reason = undefined; r.y = this.wantY != null && this.wantY >= free && this.wantY < free + 1.2 ? this.wantY : free; if (this.wantY == null) for (const o of this.scan ? this.scan.all.get(this.scanKey(x, z)) || [] : this.list) if (o.alive && o !== self && o.def.kind === 'building' && !o.wet && o.padY != null && o.padY > r.y && o.padY < free + .8 && Math.abs(o.x - x) < 40 && Math.abs(o.z - z) < 40) r.y = o.padY; return r; };
    if (top - lo <= (metal ? calm : .35)) return flat();
    const st = W.step || 4, m = Math.max(w, d), cut = 2 + m * .25, fill = 4 + m * .45, own = r.y; let a = 1e9, b = -1e9, soft = null, sd = 1.2;
    const see = (ox, oz, ow, od, y) => {
      const gx = Math.abs(ox - x) - (ow + w) / 2, gz = Math.abs(oz - z) - (od + d) / 2; if (gx >= 14 || gz >= 14) return;
      if (this.sharesGround(x, w, ox, ow, W.x0, st) && this.sharesGround(z, d, oz, od, W.z0, st)) { a = Math.min(a, y); b = Math.max(b, y); } else if (Math.abs(y - own) < sd) { sd = Math.abs(y - own); soft = y; }
    };
    for (const o of this.scan ? this.scan.all.get(this.scanKey(x, z)) || [] : this.list) if (o.alive && o !== self && o.def.kind === 'building' && !o.def.wall && !o.def.mine && Math.abs(o.x - x) < 70 && Math.abs(o.z - z) < 70) {
      const [ow, od] = this.fp(o); if (o.wet && !o.def.extractor) { if (r.mode === 'land' && this.sharesGround(x, w, o.x, ow, W.x0, st, .5) && this.sharesGround(z, d, o.z, od, W.z0, st, .5)) r.reason = 'Too close to a building on the water'; continue; }
      if (o.padK === 'flat' && r.mode === 'land') { if (Math.abs(o.padY - own) < sd && Math.abs(o.x - x) < 40 && Math.abs(o.z - z) < 40) { sd = Math.abs(o.padY - own); soft = o.padY; } } else if (o.wet === (r.mode === 'seabed')) see(o.x, o.z, ow, od, o.padY ?? o.y); else if (this.sharesGround(x, w, o.x, ow, W.x0, st) && this.sharesGround(z, d, o.z, od, W.z0, st)) r.reason = 'The ground next door is at another height'; }
    for (const L of [W.metalKind === 'everywhere' ? null : W.nodes, W.vents]) if (L) for (const n of L) if (Math.abs(n.x - x) < 40 && Math.abs(n.z - z) < 40) { const h = this.ground(n.x, n.z); if (r.mode === 'cut' ? h > r.y && h < 2.4 : h < -.3 === (r.mode === 'seabed')) see(n.x, n.z, 2, 2, h); else if (r.mode === 'cut' && h < r.y) continue; else if (this.sharesGround(x, w, n.x, 2, W.x0, st) && this.sharesGround(z, d, n.z, 2, W.z0, st)) r.reason = 'Keep the deposit free'; }
    if (b > -1e9) { r.tied = true; r.y = r.mode === 'seabed' ? (a + b) / 2 : Math.max(.5, (a + b) / 2); if (b - a > .6 || (r.mode === 'cut' && b > 2.4)) r.reason = 'The ground next door is at another height'; } else if (soft != null && this.wantY == null) r.y = soft;
    if (!r.reason && r.mode !== 'cut' && (hi - r.y > cut || r.y - lo > fill)) r.reason = 'The ground is too steep';
    if (r.reason && top - lo <= calm + mm * .05) return flat(); // the neighbours forbid levelling here: stand on the ground as it is
    return r;
  }
  // highest ground under a footprint: every ground point inside and the lines between them along the edge
  footTop(x, z, w, d, y = -1e9) {
    const W = this.w, st = W.step || 4, x1 = x + w / 2, z1 = z + d / 2; for (let j = Math.ceil((z - d / 2 - W.z0) / st); W.z0 + j * st <= z1; j++) for (let i = Math.ceil((x - w / 2 - W.x0) / st); W.x0 + i * st <= x1; i++) y = Math.max(y, this.ground(W.x0 + i * st, W.z0 + j * st));
    const edge = (a0, a1, o, c, co, at) => { const f = (c - co) / st, b = f - Math.floor(f), top = a => { if (a >= a0 && a <= a1) y = Math.max(y, at(a)); }; top(a0); top(a1); for (let i = Math.floor((a0 - o) / st); o + i * st <= a1; i++) { top(o + i * st); top(o + (i + 1 - b) * st); } }; // the ground bends at the lines of its grid and on the diagonals
    for (const c of [z - d / 2, z1]) edge(x - w / 2, x1, W.x0, c, W.z0, a => this.ground(a, c)); for (const c of [x - w / 2, x1]) edge(z - d / 2, z1, W.z0, c, W.x0, a => this.ground(c, a)); return y;
  }
  // do two footprints use a common line of ground points (along one axis)
  sharesGround(x, w, ox, ow, x0, st, m = 1) { const q = st * .999, a = Math.max(x - w / 2 - q, ox - ow / 2 - q * m), b = Math.min(x + w / 2 + q, ox + ow / 2 + q * m); return Math.floor((b - x0) / st) >= Math.ceil((a - x0) / st); }
  // strict: roomy spacing with free lanes and pads for the final tier (AI). Players may pack buildings edge to edge.
  canPlace(team, id, x, z, yaw = 0, ignore = null, strict = false) {
    const def = getDef(id, this.teams[team].faction); if (!def) return {ok: false, reason: 'Unknown'};
    const W = this.w, pl = def.placement, plate = W.metalKind === 'everywhere', scan = this.scan?.team === team;
    if (pl === 'node' && !plate && W.nodes?.length) {
      let best = null, bd = 18 * 18; for (const n of W.nodes) { const q = sq(n.x - x) + sq(n.z - z); if (q < bd) { bd = q; best = n; } }
      if (best) { x = best.x; z = best.z; }
    }
    if (pl === 'vent') {
      let best = null, bd = 24 * 24; for (const n of W.vents || []) { const q = sq(n.x - x) + sq(n.z - z); if (q < bd) { bd = q; best = n; } }
      if (!best) return {ok: false, x, z, reason: 'Needs a steam vent (orange ring)'}; x = best.x; z = best.z;
    }
    // shipyards turn themselves so that the slipway points at open water
    const ships = def.factory && def.produces.some(p => getDef(p, def.f)?.sea);
    if (ships && !ignore) {
      const dd = Math.max(...def.footprint) / 2; let best = -1, by = yaw;
      for (let k = 0; k < 4; k++) { const y = yaw + k * Math.PI / 2; let s = 0; for (const q of [6, 14, 24, 38, 60, 85]) if (this.ground(x + Math.sin(y) * (dd + q), z + Math.cos(y) * (dd + q)) < -2.4 && this.inBounds(x + Math.sin(y) * (dd + q), z + Math.cos(y) * (dd + q), 8)) s += q > 50 ? .6 : q > 20 ? 1 : 2; if (s > best) { best = s; by = y; } }
      yaw = by; if (best < (strict ? 4 : 3)) return {ok: false, x, z, yaw, reason: 'No open water in front of the slipway'};
    }
    let [w, d] = def.footprint; if (Math.round(yaw / (Math.PI / 2)) & 1) [w, d] = [d, w];
    const no = (reason, o = {}) => ({ok: false, x, z, yaw, reason, ...o});
    if (!this.inBounds(x, z, Math.max(w, d) / 2 + 4)) return no('Too close to the edge of the map');
    const blds = scan ? this.scan.seen.get(this.scanKey(x, z)) || [] : this.list;
    // upgrading an own extractor or steam generator by building the better one on top of it
    if (def.extractor || pl === 'vent') for (const o of blds) if (o.alive && o !== ignore && (def.extractor ? o.def.extractor : o.def.placement === 'vent') && Math.abs(o.x - x) < 5 && Math.abs(o.z - z) < 5 && (scan || (this.knows(team, o) && !this.goingAway(o, team)))) {
      if (o.team === team && o.built >= 1 && !o.upgrade && o.def.upgradeTo === id) return {ok: true, x: o.x, z: o.z, yaw: 0, yieldF: o.yieldF, over: o.id, y: o.y};
      return no(o.team === team ? (o.upgrade ? 'Already upgrading' : def.extractor ? 'Already has an extractor' : 'This steam vent is already in use') : this.ally(o.team, team) ? 'An ally is already here' : 'The enemy is already here');
    }
    // no spot may lie under more than two domes of one side: three circles share a spot when a middle or a crossing point of two lies in all three
    if (def.shield && (!ignore || ignore.def?.shield === undefined)) {
      const R = def.shield.radius, L = this.list.filter(o => o.alive && o !== ignore && o.def.shield && this.ally(o.team, team) && sq(o.x - x) + sq(o.z - z) < sq(o.def.shield.radius + R)).map(o => ({x: o.x, z: o.z, r: o.def.shield.radius})), me = {x, z, r: R};
      for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) if (shared(me, L[i], L[j])) return no('At most two shields may cover the same ground');
    }
    // nothing but its own kind of building may cover a metal deposit or a vent
    if (!ignore && !def.wall && !def.mine) {
      const q = strict ? 5 : 3.5;
      if (!def.extractor && !plate) for (const n of W.nodes || []) if (Math.abs(n.x - x) < w / 2 + q && Math.abs(n.z - z) < d / 2 + q) return no('Keep the metal deposit free');
      if (pl !== 'vent') for (const n of W.vents || []) if (Math.abs(n.x - x) < w / 2 + q && Math.abs(n.z - z) < d / 2 + q) return no('Keep the vent free');
    }
    const grows = q => q.factory || (q.extractor && !!q.upgradeTo), pad = strict && !ignore && grows(def) ? this.padOf(def, team) : [w, d], lane = strict && def.factory && !def.produces.every(p => getDef(p, def.f)?.air) ? this.laneOf(x, z, yaw, pad, ships) : null, exits = [];
    for (const o of blds) {
      if (!o.alive || o.def.kind !== 'building' || o === ignore || (!scan && (!this.knows(team, o) || this.goingAway(o, team)))) continue;
      const ax = Math.abs(o.x - x) * 2, az = Math.abs(o.z - z) * 2; if (ax > 200 || az > 200) continue;
      let [ow, od] = this.fp(o); const of = o.def.factory, wall = o.def.wall || def.wall;
      if (ax < ow + w + (wall ? -.2 : 1.9) && az < od + d + (wall ? -.2 : 1.9)) return no('Another building stands here');
      if (o.def.mine || def.mine || (def.extractor && (!plate || o.def.extractor))) continue; // deposits lie where they lie: an extractor only needs its own ground
      if (!strict && !ignore && o.team === team && of && def.factory) { // by hand too: two factories keep the ground of their last tiers, so rows stay even
        const a = Math.max(this.grownW(o.def, team), ow), b = Math.max(this.grownW(def, team), w); if (ax < a + b - .6 && az < a + b - .6) return no('Too close: that factory needs the room for its upgrades'); }
      if (!strict) { if (of && this.ally(o.team, team) && !wall && ax < ow + w + this.nav.cell * 5 && az < od + d + this.nav.cell * 5) exits.push(o); continue; }
      const og = !ignore && grows(o.def); if (og) [ow, od] = this.padOf(o.def, o.team);
      const sw = Math.max(pad[0], w), sd = Math.max(pad[1], d), gap = wall ? -.2 : ignore ? 0 : def.size > 12 || o.def.size > 12 ? 4 : 1;
      if (ax < ow + sw + gap && az < od + sd + gap) return no('Too close: leaves no room for a later upgrade');
      if (lane && Math.abs(o.x - lane.x) * 2 < ow + lane.w && Math.abs(o.z - lane.z) * 2 < od + lane.d) return no('A building blocks the factory exit');
      if (of && this.ally(o.team, team) && !ignore) { if (o.lane === undefined || o.laneYaw !== o.yaw) { o.laneYaw = o.yaw; o.lane = o.def.produces.every(p => getDef(p, o.f)?.air) ? null : this.laneOf(o.x, o.z, o.yaw, this.padOf(o.def, o.team), o.def.produces.some(p => getDef(p, o.f)?.sea)); } const l = o.lane; if (l && Math.abs(l.x - x) * 2 < l.w + w && Math.abs(l.z - z) * 2 < l.d + d) return no('Blocks a factory exit'); }
    }
    if (!strict && !ignore && !def.wall && !def.mine && !(def.extractor && !plate)) { const q = this.keepsRoom(team, def, x, z, yaw, blds, scan); if (q) return no(q); }
    let y = 0;
    if (!ignore) {
      const p = this.padAt(def, x, z, w, d); y = p.y;
      if (p.wet && this.dryOnly && !/^naval_platform/.test(id)) return no('Only ships, submarines and the commander build in the water');
      if (def.extractor && p.wet !== !!def.under) return no(def.under ? 'Needs a deposit under water' : p.wet && 'Under water: needs the underwater extractor');
      if (pl === 'water') { if (p.land > 0) return no('Must be built on water'); if (/sub_yard|naval/.test(id) && !def.mine && p.deep < 18 || def.under && p.lo > -4.5) return no('Needs deeper water'); }
      else if (pl === 'shore') { if (p.water < 3 || p.land < 3) return no('Must be built on the shoreline'); }
      else if (p.wet && !def.extractor) { if (p.land > 0) return no('Half on land, half in the water'); if (strict && def.floats && !this.wantWet) return no('On land only'); }
      else if (!p.wet && pl !== 'node' && p.water > (strict ? 0 : 14)) return no('Needs dry land');
      if (p.reason) return no(p.reason); if (strict && !p.wet && pl !== 'shore' && p.hi - p.lo > Math.max(w, d) * .3 + 2.2) return no('The ground is too steep');
    }
    if (lane && !ignore && !ships) { let bad = 0; for (const q of [4, 12, 20]) if (!this.nav.okAt('land', x + Math.sin(yaw) * (pad[1] / 2 + q), z + Math.cos(yaw) * (pad[1] / 2 + q))) bad++; if (bad > 1) return no('No room for units to leave the factory'); }
    // units leave through any open ground at the edge: only a complete wall around a factory is refused
    if (!ignore && !def.wall && (!strict || ships)) {
      const me = {x, z, w, d}; if (def.factory && !this.hasExit(def, me, [me])) return no('Units could not get out of this factory');
      for (const o of exits) { const [ow, od] = this.fp(o), q = {x: o.x, z: o.z, w: ow, d: od}; if (!this.hasExit(o.def, q, [q, me]) && this.hasExit(o.def, q, [q])) return no(`This would wall in the ${o.def.label}`); }
    }
    let yieldF = 1;
    if (def.extractor) {
      yieldF = metalYield(W.metalKind, W.metalAt(x, z));
      if (yieldF < .05) return no('No metal here', {yieldF});
    }
    return {ok: true, x, z, yaw, yieldF, y};
  }
  // A factory grows towards its free side, so a building may stand right beside it as long as every own factory around still finds the
  // ground for its last tier. Returns the reason if one of them would not, or ''.
  keepsRoom(team, def, x, z, yaw, blds, scan) {
    const P = this.roomP?.team === team ? this.roomP : this.roomPlan(team, x, z, 100, scan ? blds : null), grows = !!def.factory && !!def.upgradeTo; if (!grows && !P.F.length) return '';
    const g = this.ground(x, z), me = {alive: true, team, def, f: this.teams[team].faction, x, z, yaw, y: Math.max(.6, g), wet: g < -.3}, [w, d] = this.fp(me), hit = P.F.filter(o => { const q = P.S.get(o); return q && Math.abs(q.x - x) * 2 < q.w * .99 + w - .8 && Math.abs(q.z - z) * 2 < q.d * .99 + d - .8; });
    if (!hit.length && !grows) return '';
    // even with all others as small as now: is there any room left? (quick, settles nearly every refusal)
    const m = {x, z, w, d, y: me.y, wet: me.wet}; for (const o of hit) if (!this.freeBox(P.big.get(o), P.box.get(o), [...P.nb.get(o).map(q => P.box.get(q)), m])) return 'Too close: that factory needs the room for its upgrades';
    const near = P.F.filter(o => hit.includes(o) || Math.abs(o.x - x) < 45 && Math.abs(o.z - z) < 45), S = this.sites(P, grows ? [me, ...near] : near, me);
    if (grows && !S.get(me)) return 'Too close: no room for the upgrades of this factory'; return near.some(o => P.S.get(o) && !S.get(o)) ? 'Too close: that factory needs the room for its upgrades' : ''; // one that had no room before forbids nothing
  }
  // the own factories around a place and where each will stand in its last tier
  roomPlan(team, x, z, R, blds = null, plans = false, skip = null) { // plans: what is ordered but not begun counts as well (for a ghost, except the order skip)
    const all = (blds || this.list).filter(o => o.alive && o.def.kind === 'building' && !o.def.mine && Math.abs(o.x - x) < R && Math.abs(o.z - z) < R && (blds || (this.knows(team, o) && !this.goingAway(o, team)))), P = {team, all, F: null, nb: new Map(), S: new Map()};
    if (plans) for (const e of this.list) if (e.alive && e.team === team) for (const o of e.orders) if (o.type === 'build' && !o.eid && o !== skip && Math.abs(o.x - x) < R && Math.abs(o.z - z) < R && !all.some(q => q.x === o.x && q.z === o.z)) { const def = getDef(o.id, e.f), g = this.ground(o.x, o.z); if (def && !def.mine) all.push({alive: true, team, def, f: e.f, x: o.x, z: o.z, yaw: o.yaw || 0, y: Math.max(.6, g), wet: g < -.3}); }
    P.F = all.filter(o => o.team === team && o.def.factory);
    if (P.F.length) P.S = this.sites(P, P.F); return P;
  }
  // the last tier of a factory as a box around its place now
  lastBox(o) { let q = o.upgrade ? getDef(o.upgrade.to, o.f) : o.def; for (let k = 0; k < 5 && q.upgradeTo; k++) { const n = getDef(q.upgradeTo, o.f); if (!n) break; q = n; } const [w, d] = this.fp({yaw: o.yaw}, q), t = this.tierFit(q); return {x: o.x, z: o.z, w: w * t, d: d * t, y: o.padY ?? o.y, wet: o.wet}; }
  // Where these factories stand in their last tier, all together: Map factory -> box, or null for one without room. The other factories keep the place in P.S. me: a building that is only planned
  sites(P, F, me = null) {
    const now = o => { const [w, d] = this.fp(o); return {x: o.x, z: o.z, w, d, y: o.padY ?? o.y, wet: o.wet, wall: o.def.wall}; }, boxes = P.box ||= new Map(P.all.map(o => [o, now(o)])), mb = me && now(me), box = o => o === me ? mb : boxes.get(o), big = P.big ||= new Map(), has = new Set(F); let out, top = null, left = 1e9;
    for (const o of F) if (o === me || !big.has(o)) { big.set(o, this.lastBox(o)); if (o !== me) P.nb.set(o, P.all.filter(q => q !== o && Math.abs(q.x - o.x) < 70 && Math.abs(q.z - o.z) < 70)); }
    const beside = o => o === me ? P.all.filter(q => Math.abs(q.x - me.x) < 70 && Math.abs(q.z - me.z) < 70) : me ? [...P.nb.get(o), me] : P.nb.get(o), L = new Map(F.map(o => [o, beside(o)]));
    for (let k = me ? 1 : 0; k < 3; k++) { out = new Map(); for (const o of F) { const l = v => L.get(o).map(q => out.get(q) || (has.has(q) ? v && !out.has(q) && big.get(q) : P.S.get(q)) || box(q)); out.set(o, this.freeBox(big.get(o), box(o), l(true)) || this.freeBox(big.get(o), box(o), l(false))); }
      const bad = F.filter(o => !out.get(o)); if (bad.length < left) { left = bad.length; top = out; } if (!bad.length || bad.every(o => P.S.has(o) && !P.S.get(o))) break; F = [...bad, ...F.filter(o => out.get(o))]; } // whoever found no room chooses first in the next round
    if (me) big.delete(me); return top;
  }
  // the place nearest to its middle where box b is free of the boxes in l (whole metres, never leaving the ground it covers now); null: none
  freeBox(b, now, l) {
    const W = this.w, rx = Math.max(0, Math.ceil((b.w - now.w) / 2)), rz = Math.max(0, Math.ceil((b.d - now.d) / 2)), B = [], X = [0], Z = [0], lim = Math.max(b.w, b.d) / 2 + 3, bw = b.w * .99, bd = b.d * .99; let best = null, bs = 1e9;
    const add = (x, z, w, d) => { x -= b.x; z -= b.z; if (Math.abs(x) >= w + rx || Math.abs(z) >= d + rz) return; B.push(x, z, w, d); for (const v of [Math.ceil(x + w), Math.floor(x - w)]) if (v >= -rx && v <= rx && !X.includes(v)) X.push(v); for (const v of [Math.ceil(z + d), Math.floor(z - d)]) if (v >= -rz && v <= rz && !Z.includes(v)) Z.push(v); };
    for (const o of l) { const ap = !o.wet && !b.wet && Math.abs(o.y - b.y) > 6 && !o.wall ? -2 * (W.step || 4) : .8, w = (o.w + bw - ap) / 2, d = (o.d + bd - ap) / 2; if (Math.abs(o.x - b.x) < w + rx && Math.abs(o.z - b.z) < d + rz) add(o.x, o.z, w, d); }
    if (!b.dep) { b.dep = []; for (const L of [W.metalKind === 'everywhere' ? null : W.nodes, W.vents]) if (L) for (const n of L) { const x = Math.abs(n.x - b.x), z = Math.abs(n.z - b.z); if (x < 60 && z < 60 && (x > 5 || z > 5)) b.dep.push(n); } }
    for (const n of b.dep) add(n.x, n.z, (bw + 5) / 2, (bd + 5) / 2);
    for (const i of X) if (i * i < bs) next: for (const j of Z) { const q = i * i + j * j; if (q >= bs) continue; for (let k = 0; k < B.length; k += 4) if (Math.abs(B[k] - i) < B[k + 2] && Math.abs(B[k + 1] - j) < B[k + 3]) continue next; const x = b.x + i, z = b.z + j; if (Math.min(x - W.x0, W.x0 + W.size - x, z - W.z0, W.z0 + W.size - z) < lim) continue;
      if (q) { let ok = true; for (const a of [-.5, .5]) for (const c of [-.5, .5]) { const h = this.ground(x + a * b.w, z + c * b.d); if (b.wet ? h > -1 : h < -.3 || Math.abs(h - b.y) > 12) ok = false; } if (!ok) continue; } bs = q; best = {...b, x, z}; }
    return best;
  }
  // is there open ground next to a factory (f: its rectangle) that leads somewhere? rects: buildings to imagine as standing
  hasExit(def, f, rects) {
    const u = def.produces.map(p => getDef(p, def.f)).find(p => p && !p.air); if (!u) return true;
    const n = this.nav, L = this.navLayer(u), box = (r, g) => [n.ci(r.x - r.w / 2 + .1) - g, n.ci(r.x + r.w / 2 - .1) + g, n.cj(r.z - r.d / 2 + .1) - g, n.cj(r.z + r.d / 2 - .1) + g], B = rects.map(r => box(r, 0)), F = box(f, 0), G = box(f, 2), seen = new Set(), q = [];
    const add = (i, j) => { const k = j * n.n + i; if (seen.has(k) || !n.ok(L, i, j) || B.some(b => i >= b[0] && i <= b[1] && j >= b[2] && j <= b[3])) return; seen.add(k); q.push([i, j]); };
    for (let j = G[2]; j <= G[3]; j++) for (let i = G[0]; i <= G[1]; i++) if (i < F[0] || i > F[1] || j < F[2] || j > F[3]) add(i, j);
    // a pocket is no way out: some open cell has to connect to a larger area
    const start = q.slice(); for (const s of start) { seen.clear(); q.length = 0; add(s[0], s[1]); for (let h = 0; h < q.length; h++) { if (q.length > 45) return true; const [i, j] = q[h]; add(i + 1, j); add(i - 1, j); add(i, j + 1); add(i, j - 1); } }
    return false;
  }
  // The legal spot nearest to a point, for players: {ok, x, z, yaw, y, far} or {ok: false, reason}. prev: last answer (keeps the ghost calm).
  snapSpot(...a) { const old = this.roomP; this.roomP = old || this.roomPlan(a[0], a[2], a[3], 270, null, true, a[7]); try { return this.snapSpot0(...a); } finally { this.roomP = old; } }
  snapSpot0(team, id, cx, cz, yaw = 0, prev = null, R = 40, skip = null, plain = false) {
    const def = getDef(id, this.teams[team].faction); if (!def) return {ok: false, x: cx, z: cz, reason: 'Unknown'};
    const W = this.w, plate = W.metalKind === 'everywhere', D = (p, q = 0) => Math.hypot(p.x - cx, p.z - cz) - q, at = (x, z) => this.canPlace(team, id, x, z, yaw), done = r => ({...r, far: D(r)});
    // sites that are ordered but not started yet count as taken
    const plan = []; for (const e of this.list) if (e.alive && e.team === team) for (const o of e.orders) if (o.type === 'build' && !o.eid && o !== skip) { const q = getDef(o.id, e.f); if (q && !plan.some(p => p.x === o.x && p.z === o.z)) { const [w, d] = this.fp({yaw: o.yaw || 0}, q); plan.push({x: o.x, z: o.z, w, d, ex: q.extractor, wall: q.wall, id: o.id, def: q, yaw: o.yaw || 0, own: true}); } }
    const spots = def.placement === 'node' && !plate ? W.nodes : def.placement === 'vent' ? W.vents : null;
    if (spots) {
      const rr = Math.max(R, 70), l = (spots || []).filter(n => D(n) < rr && !plan.some(p => Math.abs(p.x - n.x) < 5 && Math.abs(p.z - n.z) < 5)).sort((a, b) => D(a, prev?.x === a.x && prev?.z === a.z ? 6 : 0) - D(b, prev?.x === b.x && prev?.z === b.z ? 6 : 0));
      let why = null; for (const n of l) { const r = at(n.x, n.z); if (r.ok) return done(r); why ||= r; }
      return {ok: false, x: cx, z: cz, yaw, reason: why ? why.reason : def.placement === 'vent' ? 'No free steam vent near here' : 'No free metal deposit near here'};
    }
    let [w, d] = this.fp({yaw}, def); const near = plan.map(p => ({...p}));
    for (const o of this.list) if (o.alive && o.def.kind === 'building' && !o.def.mine && Math.abs(o.x - cx) < 90 && Math.abs(o.z - cz) < 90 && this.knows(team, o) && !this.goingAway(o, team)) { const [ow, od] = this.fp(o); near.push({x: o.x, z: o.z, w: ow, d: od, ex: o.def.extractor, wall: o.def.wall, own: o.team === team, up: o.def.extractor && o.def.upgradeTo === id, def: o.def, yaw: o.yaw || 0}); }
    const taken = (x, z) => near.some(o => !o.up && (Math.abs(o.x - x) * 2 < o.w + w + (o.wall ? -.2 : 1.9) && Math.abs(o.z - z) * 2 < o.d + d + (o.wall ? -.2 : 1.9)));
    const pick = (l, max) => { l.sort((a, b) => a.c - b.c); let n = 0; for (const p of l) { if (taken(p.x, p.z)) continue; const r = at(p.x, p.z); if (r.ok) return done(r); if (++n > max) break; } return null; };
    const calm = r => { if (prev && r && D(prev) <= r.far + 2.5 && !taken(prev.x, prev.z)) { const q = at(prev.x, prev.z); if (q.ok) return done(q); } return r; };
    if (def.extractor && plate) { // tidy rows: edge to edge, in line with the extractors that are already there
      for (const o of near) if (o.own && o.up && D(o) < 9) { const r = at(o.x, o.z); if (r.ok) return done(r); }
      const o = near.filter(q => q.ex).sort((a, b) => D(a) - D(b))[0], q = w + 1, gx = o ? o.x + (o.w - w) / 2 : 0, gz = o ? o.z + (o.d - w) / 2 : 0, l = [];
      const i0 = Math.round((cx - gx) / q), j0 = Math.round((cz - gz) / q), m = Math.ceil(20 / q); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const p = {x: gx + (i0 + i) * q, z: gz + (j0 + j) * q}; p.c = D(p); if (p.c < R + 4) l.push(p); }
      const r = calm(pick(l, 60)); if (r) return r;
    }
    // A factory takes a place where its last tier fits as well, beside its neighbours at even gaps. Only if there is none close by it squeezes in.
    if (def.factory && def.upgradeTo && !plain) {
      const g = this.snapSpot(team, id, cx, cz, yaw, prev, R, skip, true); // the nearest legal place: the roomy one must not lie much further from the cursor
      const side = (q, yaw, air) => { const p = this.padOf(q, team), k = Math.round(yaw / (Math.PI / 2)) & 1; return {w: k ? p[1] : p[0], d: k ? p[0] : p[1], lx: !air && k ? 13 : 0, lz: !air && !k ? 13 : 0}; }, air = q => q.produces.every(p => getDef(p, q.f)?.air), A = side(def, yaw, air(def)), l = [], F = [];
      for (const o of near) { const q = o.def?.factory && o.own && side(o.def, o.yaw, air(o.def)); F.push(q ? {x: o.x, z: o.z, w: (q.w + A.w) / 2 + 1, d: (q.d + A.d) / 2 + 1, lx: Math.max(q.lx, A.lx), lz: Math.max(q.lz, A.lz), f: true} : {x: o.x, z: o.z, w: (o.w + A.w) / 2 + 1, d: (o.d + A.d) / 2 + 1, lx: 0, lz: 0}); }
      const dep = [plate ? null : W.nodes, W.vents].flatMap(q => q || []).filter(n => Math.abs(n.x - cx) < 80 && Math.abs(n.z - cz) < 80), roomy = p => !F.some(o => { const ax = Math.abs(o.x - p.x), az = Math.abs(o.z - p.z); return ax < o.w + (az < 4 ? o.lx : 0) && az < o.d + (ax < 4 ? o.lz : 0); }) && !dep.some(n => Math.abs(n.x - p.x) < A.w / 2 + 2.5 && Math.abs(n.z - p.z) < A.d / 2 + 2.5);
      const put = (x, z, b, lim) => { const p = {x, z}; p.c = D(p); if (p.c > lim) return; p.c -= b; if (roomy(p)) l.push(p); }, X = Math.round(cx), Z = Math.round(cz);
      for (const o of F) if (o.f) { for (const s of [-1, 1]) { put(o.x + s * (o.w + o.lx), o.z, 9, 30); put(o.x, o.z + s * (o.d + o.lz), 9, 30); } if (Math.abs(o.x - cx) < 7) put(o.x, Z, 7, 30); if (Math.abs(o.z - cz) < 7) put(X, o.z, 7, 30); }
      for (let j = -26; j <= 26; j += 2) for (let i = -26; i <= 26; i += 2) put(X + i, Z + j, 0, 26);
      const r = pick(l, 200); if (r && (!g.ok || r.far < g.far + 5)) { if (prev && D(prev) <= r.far + 2.5 && roomy(prev) && !taken(prev.x, prev.z) && !l.some(p => p.x === r.x && p.z === r.z && p.c < r.far - 1)) { const q = at(prev.x, prev.z); if (q.ok) return done(q); } return r; }
      return g;
    }
    const x0 = Math.round(cx), z0 = Math.round(cz), edge = [], r0 = taken(x0, z0) ? null : at(x0, z0), lim = r0?.ok ? 3.5 : R;
    // places right beside other buildings, edge to edge or centred on them
    if (!def.mine) for (const o of near) {
      const g = o.wall || def.wall ? 0 : 1, tx = (o.w + w) / 2 + g, tz = (o.d + d) / 2 + g; if (Math.abs(o.x - cx) > tx + lim || Math.abs(o.z - cz) > tz + lim) continue;
      const add = (x, z, b) => { const p = {x, z}; p.c = D(p); if (p.c <= lim) { p.c -= b; edge.push(p); } };
      for (const s of [-1, 1]) { const ez = (o.d - d) / 2, ex = (o.w - w) / 2; add(o.x + s * tx, z0, 0); add(x0, o.z + s * tz, 0); for (const q of [0, ez, -ez]) add(o.x + s * tx, o.z + q, 1.2); for (const q of [0, ex, -ex]) add(o.x + q, o.z + s * tz, 1.2); }
    }
    if (r0?.ok && !def.mine && !def.wall) { // not touching anything: still in line with buildings of the same size close by
      const l = near.filter(o => !o.wall && o.w === w && o.d === d && Math.abs(o.x - cx) < 60 && Math.abs(o.z - cz) < 60), by = (k, c) => l.filter(o => Math.abs(o[k] - c) < 3).sort((a, b) => Math.abs(a[k] - c) - Math.abs(b[k] - c))[0]?.[k], ax = by('x', cx), az = by('z', cz);
      for (const [x, z, b] of [[ax, az, 1], [ax, z0, .6], [x0, az, .6]]) if (x != null && z != null) { const p = {x, z}; p.c = D(p); if (p.c <= 4.3) { p.c -= b + 2; edge.push(p); } }
    }
    if (r0?.ok) return pick(edge, 12) || done(r0);
    for (let j = -R; j <= R; j += 2) for (let i = -R; i <= R; i += 2) { const q = Math.hypot(i, j); if (q > R || (q > 16 && ((i | j) & 3))) continue; const p = {x: x0 + i, z: z0 + j}; p.c = D(p); edge.push(p); }
    const r1 = calm(pick(edge, 420)); if (r1) return r1;
    // nothing close by: look further out before giving up
    if (R >= 40) { const l = []; for (let j = -120; j <= 120; j += 8) for (let i = -120; i <= 120; i += 8) { const p = {x: x0 + i, z: z0 + j}; p.c = D(p); if (p.c > R && p.c <= 120) l.push(p); } for (const o of this.list) if (o.alive && o.def.kind === 'building' && !o.def.mine && Math.max(Math.abs(o.x - cx), Math.abs(o.z - cz)) >= 90 && Math.abs(o.x - cx) < 150 && Math.abs(o.z - cz) < 150 && this.knows(team, o)) { const [ow, od] = this.fp(o); near.push({x: o.x, z: o.z, w: ow, d: od, wall: o.def.wall}); } const r = pick(l, 420); if (r) return r; }
    return {ok: false, x: cx, z: cz, yaw, reason: (r0 || at(x0, z0)).reason};
  }
  // is the ground before the door open, and which way should a door face here: the wanted way if that side is free, else the first free side
  doorFree(def, x, z, yaw) {
    const u = def.produces.map(p => getDef(p, def.f)).find(p => p && !p.air); if (!u) return true; const L = this.navLayer(u), sx = Math.sin(yaw), sz = Math.cos(yaw), f = def.footprint[1] / 2, w = def.footprint[0] * .25;
    for (const q of [4, 11, 18]) for (const a of [-w, 0, w]) if (!this.nav.okAt(L, x + sx * (f + q) + sz * a, z + sz * (f + q) - sx * a)) return false; return true;
  }
  doorYaw(team, id, r, yaw) {
    const def = getDef(id, this.teams[team].faction); if (!r.ok || !def.factory || def.produces.some(p => getDef(p, def.f)?.sea) || this.doorFree(def, r.x, r.z, r.yaw)) return r;
    for (const k of [1, 3, 2]) { const y = yaw + k * Math.PI / 2; if (!this.doorFree(def, r.x, r.z, y)) continue; const q = this.canPlace(team, id, r.x, r.z, y); if (q.ok) return {...q, far: r.far}; } return r;
  }
  // free strip in front of a factory where finished units drive out
  laneOf(x, z, yaw, pad, ships = false) { const L = ships ? 60 : 18, k = Math.round(yaw / (Math.PI / 2)) & 1, q = pad[1] / 2 + L / 2, sx = Math.sin(yaw), sz = Math.cos(yaw); return {x: x + sx * q, z: z + sz * q, w: k ? L : pad[0] * .6, d: k ? pad[0] * .6 : L}; }
  // room a factory keeps free around itself: the size of its final tier, so every upgrade fits
  // the scale of a factory tier is one fixed number, so all factories of a tier look alike; T3 and T4 stand a little smaller than drawn, which leaves room for rows
  tierFit(def) { return def.factory ? def.tier >= 4 ? .85 : def.tier === 3 ? .9 : 1 : 1; }
  grownW(def, team) { let d = def; for (let k = 0; k < 5 && d.upgradeTo; k++) { const n = getDef(d.upgradeTo, this.teams[team].faction); if (!n) break; d = n; } return Math.max(...(d.footprint || [8, 8])) * this.tierFit(d); }
  padOf(def, team) {
    let d = def; for (let k = 0; k < 5 && d.upgradeTo; k++) { const n = getDef(d.upgradeTo, this.teams[team].faction); if (!n) break; d = n; }
    return d.footprint || def.footprint;
  }
  // hundreds of places are tested in one go: collect the buildings and the planned sites once, not for every place. fn must not give orders
  scanned(team, fn) {
    if (this.scan) return fn();
    const all = this.list.filter(o => o.alive && o.def.kind === 'building'), plans = []; for (const e of this.list) if (e.alive && e.team === team) for (const o of e.orders) if (o.type === 'build' && !o.eid) plans.push(o);
    const near = l => { const m = new Map(); for (const o of l) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = this.scanKey(o.x + a * 104, o.z + b * 104), q = m.get(k); q ? q.push(o) : m.set(k, [o]); } return m; }; // squares of 104: a place only looks at what can reach it
    this.scan = {team, all: near(all), seen: near(all.filter(o => this.knows(team, o) && !this.goingAway(o, team))), plans}; try { return fn(); } finally { this.scan = null; }
  }
  findSpot(team, id, cx, cz, maxR = 300, yaw = 0, step = 10, good = null, zone = null) { // zone(x, z): cheap test before the placement rules
    if (!this.scan) return this.scanned(team, () => this.findSpot(team, id, cx, cz, maxR, yaw, step, good, zone));
    const def = getDef(id, this.teams[team].faction), strict = this.teams[team].strict !== false; if (!def) return null;
    if (def.placement === 'node' && this.w.metalKind !== 'everywhere' && this.w.nodes?.length) {
      const ns = this.w.nodes.map(n => ({n, d: sq(n.x - cx) + sq(n.z - cz)})).filter(o => o.d < maxR * maxR).sort((a, b) => a.d - b.d);
      const off = this.teams[team].leaveTo; for (const {n} of ns) { if (this.reserved(team, n.x, n.z, -3) || off?.(n)) continue; const r = this.canPlace(team, id, n.x, n.z, yaw, null, strict); if (r.ok) return r; }
      return null;
    }
    if (def.placement === 'vent') {
      for (const v of (this.w.vents || []).slice().sort((a, b) => (sq(a.x - cx) + sq(a.z - cz)) - (sq(b.x - cx) + sq(b.z - cz)))) {
        if (this.reserved(team, v.x, v.z, 6)) continue; const r = this.canPlace(team, id, v.x, v.z, yaw, null, strict); if (r.ok) return r;
      }
      return null;
    }
    const s = Math.max(step, def.footprint[0] * .7), never = this.hopeless(def, yaw, strict);
    for (let r = 0; r <= maxR; r += s) {
      const n = Math.max(1, Math.round(r * TAU / s)), off = this.rnd() * TAU;
      for (let k = 0; k < n; k++) {
        const a = off + k / n * TAU, x = Math.round((cx + Math.cos(a) * r) / 2) * 2, z = Math.round((cz + Math.sin(a) * r) / 2) * 2;
        if (never(x, z) || this.reserved(team, x, z, def.footprint[0])) continue;
        if (zone && !zone(x, z)) continue; const res = this.canPlace(team, id, x, z, yaw, null, strict); if (res.ok && (!good || good(res))) return res;
      }
    }
    return null;
  }
  // a quick look at the middle and the corners: true where canPlace must refuse anyway (water, dry land, slope). Saves nearly all of a long search; never refuses more than canPlace does
  hopeless(def, yaw, strict) {
    const pl = def.placement, W = this.w, turn = Math.round(yaw / (Math.PI / 2)) & 1, a = def.footprint[turn ? 1 : 0] / 2, b = def.footprint[turn ? 0 : 1] / 2, edge = Math.max(a, b) + 4, plate = !!def.extractor && pl === 'node' && W.metalKind === 'everywhere', plain = !def.extractor && pl !== 'vent' && pl !== 'node' && pl !== 'shore' && (!def.factory || a === b), dry = this.dryOnly && !/^naval_platform/.test(def.id) || strict && def.floats && !this.wantWet;
    return (x, z) => {
      if (!this.inBounds(x, z, edge)) return true; if (plate) return this.ground(x, z) < -.3 !== !!def.under; if (!plain) return false; const c = this.ground(x, z), wet = pl === 'water' || (pl !== 'land' && c < -.3); if (pl === 'water' ? c >= -.3 : wet && dry) return true; let lo = c, hi = c;
      for (let k = 0; k < 4; k++) { const h = this.ground(x + (k & 1 ? a : -a), z + (k & 2 ? b : -b)); if (wet ? h >= -.3 : strict && h < -.3) return true; if (h < lo) lo = h; if (h > hi) hi = h; }
      return strict && !wet && hi - lo > Math.max(a, b) * .6 + 2.2;
    };
  }
  // a build order of this team already targets this spot
  scanKey(x, z) { return Math.floor(x / 104) * 4096 + Math.floor(z / 104); }
  reserved(team, x, z, r) {
    if (this.scan?.team === team) { for (const o of this.scan.plans) if (Math.abs(o.x - x) < r + 8 && Math.abs(o.z - z) < r + 8) return true; return false; }
    for (const e of this.list) if (e.alive && e.team === team) for (const o of e.orders) if (o.type === 'build' && !o.eid && Math.abs(o.x - x) < r + 8 && Math.abs(o.z - z) < r + 8) return true;
    return false;
  }
  techOf(team) { return this.teams[team].tech; }
  // who may build in the water: ships, submarines and the commander (in a sandbox everybody)
  wetOk(e) { return e.def.wetBuilder || this.sandbox === e.team; }
  // ids this builder may start right now on this map (the build menu and the AI both use it)
  legalBuilds(e) {
    const T = this.teams[e.team], wet = this.hasWater;
    const L = this.sandbox === e.team ? [...new Set([...(e.def.builds || []), ...['commander_t4', 'builder_boat', 'adv_builder_boat'].flatMap(q => getDef(q, e.f)?.builds || [])])] : e.def.builds || []; // sandbox: any builder can build everything
    return L.filter(id => { const d = getDef(id, e.f); if (!d || /_t[234]$/.test(id) || d.tier > T.tech) return false; if (d.placement === 'vent') return this.hasVents; return wet || !(d.placement === 'water' || d.placement === 'shore' || d.under || this.seaOnly(d)); });
  }
  // does this side know about that building (own, in sight now, or seen before)
  knows(team, o) { return this.ally(o.team, team) || this.teams[team].vis[this.cell(o.x, o.z)] === 1 || !!(o.known & (1 << team)); }
  canBuildType(team, id) { const d = getDef(id, this.teams[team].faction); return !!d && d.tier <= this.teams[team].tech; }

  // ---------- player commands ----------
  // The one door for everything a player does: c = {k: kind, ...plain data}, survives JSON. Whatever is not his, not there or not a number is dropped,
  // so a wrong, late or forged command can neither throw nor cheat. The same commands on the same ticks give the same match (tools/synctest.mjs).
  //   order {ids, o, queue} · group {ids, type, x, z, queue} · ground {ids, pts, queue} · patrol {ids, x, z, first, queue} · launch / scan {id, x, z}
  //   make / unmake {id, unit, n} · upgrade {id} · power / stay / destroy {ids, on} · dismantle {ids, only} · unplan {x, z}
  cmd(team, c) {
    const q = this.checkCmd(team, c); if (!q) return false; this.cmds.push({t: this.tick, team, c: q});
    switch (q.k) {
      case 'order': this.order(q.ids, q.o, q.queue); if (q.form) this.formAttack(q.ids, q.o.target, q.form); return true;
      case 'group': this.orderGroup(q.ids, q.type, q.x, q.z, q.queue, q.form); return true;
      case 'ground': this.orderGround(q.ids, q.pts, q.queue); return true;
      case 'patrol': this.addPatrol(q.ids, q.x, q.z, q.first, q.queue); return true;
      case 'launch': return this.launch(q.id, q.x, q.z);
      case 'scan': return this.satScan(q.id, q.x, q.z);
      case 'make': return this.queueUnit(q.id, q.unit, q.n);
      case 'unmake': this.dequeueUnit(q.id, q.unit, q.n); return true;
      case 'upgrade': return this.startUpgrade(q.id);
      case 'power': return this.setPower(q.ids, q.on);
      case 'stay': this.setStay(q.ids, q.on); return true;
      case 'destroy': return this.destroy(q.ids, q.on, team);
      case 'dismantle': return this.dismantle(q.ids, q.only);
      case 'unplan': return this.unplan(team, q.x, q.z);
    }
  }
  // a clean copy of a command, or null
  checkCmd(team, c) {
    const T = Number.isInteger(team) ? this.teams[team] : null, W = this.w, num = v => typeof v === 'number' && Number.isFinite(v); if (!T || !T.alive || !c || typeof c !== 'object' || (this.over && !this.free)) return null;
    const mine = id => { const e = typeof id === 'number' ? this.get(id) : null; return e && e.team === team ? e : null; }, own = l => Array.isArray(l) ? [...new Set(l.slice(0, 6000))].filter(mine) : [];
    const px = v => clamp(v, W.x0, W.x0 + W.size) + 0, pz = v => clamp(v, W.z0, W.z0 + W.size) + 0, at = q => q && num(q.x) && num(q.z) ? {x: px(q.x), z: pz(q.z)} : null, k = c.k, queue = !!c.queue;
    if (k === 'scan') { const e = mine(c.id), p = at(c); return e?.def.scan && p ? {k, id: c.id, ...p} : null; }
    if (k === 'unplan') { const p = at(c); return p && {k, ...p}; }
    if (k === 'launch' || k === 'make' || k === 'unmake' || k === 'upgrade') {
      const e = mine(c.id), p = k === 'launch' ? at(c) : null; if (!e || (k === 'launch' && !p)) return null; if (k === 'launch') return {k, id: c.id, ...p}; if (k === 'upgrade') return {k, id: c.id};
      return typeof c.unit === 'string' && e.def.factory && e.def.produces.includes(c.unit) ? {k, id: c.id, unit: c.unit, n: num(c.n) ? clamp(Math.floor(c.n), 1, 60) : 1} : null;
    }
    const ids = own(c.ids), form = cleanForm(c.form); if (!ids.length) return null;
    if (k === 'power' || k === 'stay' || k === 'destroy') return {k, ids, on: !!c.on};
    if (k === 'dismantle') { const only = Array.isArray(c.only) ? own(c.only) : null; return {k, ids, only: only?.length ? only : null}; }
    if (k === 'group') { const p = at(c); return p && (c.type === 'move' || c.type === 'fight') ? {k, ids, type: c.type, ...p, queue, ...(form && {form})} : null; }
    if (k === 'patrol') { const p = at(c); return p && {k, ids, ...p, first: c.first !== false, queue}; }
    if (k === 'ground') { const l = Array.isArray(c.pts) ? c.pts : [], a = at(l[0]), b = l.length > 1 ? at(l[l.length - 1]) : null; return a && {k, ids, pts: b ? [a, b] : [a], queue}; }
    if (k !== 'order' || !c.o || typeof c.o !== 'object') return null;
    const o = c.o, type = o.type, t = typeof o.target === 'number' ? this.get(o.target) : null, r = q => ({k, ids, o: {type, ...q}, queue});
    if (type === 'super') { const p = at(o), l = ids.filter(i => this.get(i).def.super); return p && l.length ? {k, ids: l, o: {type, ...p}, queue} : null; }
    if (type === 'stop') return r({}); if (type === 'land') { const p = at(o); return p && r(p); }
    if (type === 'attack') { if (!t) return null; if (this.ally(t.team, team)) return o.force === true && this.ff ? r({target: t.id, force: true}) : null; return this.detect(team, t) || (t.def.kind === 'building' && this.knows(team, t)) ? {...r({target: t.id}), ...(form && {form})} : null; } // only what this side can see or has seen
    if (type === 'dock' || type === 'guard' || type === 'assist' || type === 'repair') return t && this.ally(t.team, team) ? r({target: t.id}) : null;
    if (type === 'reclaim') return t ? t.team === team ? r({target: t.id}) : null : typeof o.fid === 'number' && this.features.has(o.fid) ? r({fid: o.fid}) : null;
    if (type === 'build') {
      const p = at(o), can = ids.filter(i => this.get(i).def.builds?.includes(o.id) || this.sandbox === team && this.get(i).def.builder); if (!p || !can.length || typeof o.id !== 'string' || /_t[234]$/.test(o.id) || !getDef(o.id, T.faction)) return null;
      const b = {type, id: o.id, ...p, yaw: num(o.yaw) ? Math.round(o.yaw / (Math.PI / 2)) % 4 * (Math.PI / 2) + 0 : 0}; if (o.grid === true) b.grid = true; if (num(o.py)) b.py = o.py; return {k, ids: can, o: b, queue};
    }
    return null;
  }
  // a number for the whole state of the match: two sims that agree on it are in step
  stateHash() {
    let h = 0x811c9dc5 | 0; const F = HF, I = HI, n = v => { F[0] = v || 0; h = Math.imul(h ^ I[0], 0x01000193); h = Math.imul(h ^ (h >>> 13) ^ I[1], 0x5bd1e995); h ^= h >>> 15; }, s = v => { for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 0x01000193); };
    n(this.unitCap); n(this.tick); n(this.rs); n(this.nextId); n(this.pending.length); n(this.pathQ.length); n(this.nav.ver); n(this.over ? this.over.winner + 2 : 0);
    for (const t of this.teams) { n(t.m); n(t.e); n(t.tech); n(t.kills); n(t.losses); n(t.alive ? 1 : 0); }
    for (const e of this.list) {
      if (!e.alive) continue; n(e.id); n(e.team); s(e.type); n(e.x); n(e.y); n(e.z); n(e.yaw); n(e.vx); n(e.vz); n(e.hp); n(e.built); n(e.ammo); n(e.ammoP); n(e.tr); n(e.tp); n(e.sh); n(e.tgtT); n(e.off ? 1 : 0); n(e.upgrade ? e.upgrade.p + 1 : 0); n(e.path ? e.path.length + 1 : 0);
      for (const v of e.wt) n(v); for (const v of e.wcd) n(v); n(e.orders.length); const o = e.orders[0]; if (o) { s(o.type); n(o.x); n(o.z); n(o.target); } n(e.queue.length); for (const q of e.queue) s(q);
    }
    for (const q of this.waves || []) { n(q.id); n(q.d); n(q.hit.length); }
    for (const q of this.strikes) { n(q.id); n(q.x); n(q.z); n(q.hit); n(q.need); } for (const f of this.features.values()) { n(f.id); n(f.m); n(f.e); } return h >>> 0;
  }

  // ---------- orders (what commands and the AI come down to) ----------
  order(ids, o, queue = false) {
    let helpers = null; const spot = o.type === 'ground' ? this.spotAt(o.x, o.z) : null, say = {};
    for (const id of ids) {
      const e = this.get(id); if (!e || e.built < 1) continue; const d = e.def; if (o.type === 'stop' && e.doom) { this.destroy([id], false); continue; }
      if (o.type === 'launch' && d.silo) { this.launch(e.id, o.x, o.z); continue; } // silos and missile submarines alike
      if (d.kind === 'building') {
        if (d.factory && (o.type === 'move' || o.type === 'fight' || o.type === 'patrol')) { const r = e.rally, via = queue && r && !r.pts && !r.auto ? [...(r.via || []), {x: r.x, z: r.z}].slice(-12) : null; e.rally = {x: o.x, z: o.z, ...(via && {via})}; } // queued: one more waypoint
        else if (o.type === 'stop') { e.queue.length = 0; e.forceTarget = 0; e.spot = null; if (e.upgrade) this.cancelUpgrade(e.id); }
        else if (o.type === 'launch' || (spot && d.silo && !d.armed)) this.launch(e.id, o.x, o.z);
        else if (spot) { if (!d.armed) continue; const q = this.aimState(e, spot); (say[q] ||= []).push(e); if (q === 'in') { e.spot = spot; e.forceTarget = 0; } }
        else if (o.type === 'attack') { const t = this.get(o.target); if (t && d.silo && !d.armed) this.launch(e.id, t.x, t.z); else if (t && t !== e && d.armed && (!this.ally(t.team, e.team) || (o.force && this.ff))) { e.forceTarget = t.id; e.spot = null; (say[this.aimState(e, t)] ||= []).push(e); } }
        continue;
      }
      if (e.upgrade) { if (o.type === 'stop') this.cancelUpgrade(e.id); continue; }
      if (o.type === 'super' && (!d.super || !this.superReady(e, true))) continue;
      if ((o.type === 'land' || o.type === 'dock') && (!d.air || (o.type === 'dock' && !deckOf(this.get(o.target) || {})))) continue;
      if (o.type === 'dock' && !fits(e, this.get(o.target))) { const h = this.get(o.target); if (this.human(e.team)) this.msg(e.team, `${d.label} is too large for the ${h.def.label.toLowerCase()} and stays near it`, 'warn'); this.order([id], {type: 'guard', target: h.id}, queue); continue; }
      if (e.orders[0]?.auto && this.teams[e.team].cpu && o.type !== 'patrol') { e.saved = [{...o}]; continue; } // a computer player's order waits until the aircraft is mended
      if (o.type === 'stop') { e.orders.length = 0; e.path = null; e.face = null; e.forceTarget = 0; continue; }
      if ((o.type === 'build' || o.type === 'reclaim' || o.type === 'repair') && !d.builder || (o.type === 'guard' || o.type === 'repair') && o.target === e.id) continue; // the others go on with what they do; nobody guards or mends himself
      if (o.type === 'attack') { const t = this.get(o.target); if (!t || !d.armed || t === e || (this.ally(t.team, e.team) && !(o.force && this.ff))) continue; }
      if (spot && (!d.armed || this.aimState(e, spot) === 'no')) { if (d.armed) (say.no ||= []).push(e); continue; }
      if (o.type === 'assist') { const t = this.get(o.target); if (!d.builder || !t || t === e || !this.ally(t.team, e.team)) continue; (helpers ||= []).push(e.id); }
      if (o.type === 'reclaim' && o.target) { const t = this.get(o.target); if (t && t.team === e.team && t.def.kind === 'building') { t.tear = true; t.tearT = this.t; } }
      const c = {...o}; if (c.type === 'patrol') { const {x, z, gx, gz, R, sd, grp} = c, b = queue && e.orders.length ? e.orders[e.orders.length - 1] : e; c.pts = o.pts?.length ? o.pts.map(p => ({x: p.x, z: p.z, mx: p.mx ?? p.x, mz: p.mz ?? p.z})) : [{x, z, gx, gz, R, sd, grp, mx: gx ?? x, mz: gz ?? z}]; c.a = {x: b.x ?? e.x, z: b.z ?? e.z}; c.leg = 0; } if (c.type === 'attack') { const t = this.get(o.target); c.lx = t.x; c.lz = t.z; }
      if (e.orders[0]?.auto && this.teams[e.team].cpu) { e.saved = [c]; continue; }
      if (!queue) { e.orders.length = 0; e.path = null; e.forceTarget = 0; }
      e.stallT = 0; e.help = 0; if (e.orders.length < 300) e.orders.push(c);
    }
    if (helpers) this.emit({k: 'assist', ids: helpers, team: this.get(helpers[0]).team});
    // buildings cannot drive closer: say why they stay silent
    for (const k of ['far', 'near', 'no']) if (say[k]?.length && !say.in && this.human(say[k][0].team)) { const e = say[k][0], n = say[k].length, who = n > 1 ? `${n} guns` : e.def.label, q = spot || this.get(o.target) || e; this.msg(say[k][0].team, k === 'no' ? `${who} cannot hit that` : `${who}: ${k === 'far' ? `out of range, ${Math.round(this.dist(e, q))} m away and reaches ${Math.round(e.def.maxRange * this.rangeMul(e, e.def.weapons[e.def.mainW]))} m` : 'too close to fire at'}`, 'warn'); }
  }
  // ---------- patrol: a route of one point (there and back to where the unit stood) or more (round and round) ----------
  // add a point to the patrol these units got last; first: start a new route
  addPatrol(ids, x, z, first = true, queue = false) {
    for (const i of ids) { const f = this.get(i); if (!f?.def.factory || f.built < 1) continue; const p = f.rally?.pts; if (first || !p) f.rally = {x, z, pts: [{x, z}]}; else if (p.length < 24) p.push({x, z}); } // a factory hands the route to every new unit
    const us = ids.map(i => this.get(i)).filter(e => e && e.built >= 1 && !e.upgrade && e.def.kind === 'unit'), had = new Map(); if (!first) for (const e of us) { const o = e.orders[e.orders.length - 1]; if (o?.type === 'patrol') had.set(e, o); }
    this.orderGroup(us.filter(e => !had.has(e)).map(e => e.id), 'patrol', x, z, queue); if (!had.size) return;
    this.orderGroup([...had.keys()].map(e => e.id), 'patrol', x, z, true);
    for (const [e, o] of had) { const n = e.orders[e.orders.length - 1]; if (n === o || n?.type !== 'patrol') continue; e.orders.pop(); if (o.pts.length >= 24) continue; o.pts.push(n.pts[0]); if (o.back) { o.back = false; o.leg = 0; this.toLeg(e, o); } }
  }
  toLeg(e, o) { const q = o.back ? o.a : o.pts[o.leg]; o.x = q.x; o.z = q.z; for (const k of ['gx', 'gz', 'R', 'sd', 'grp']) o[k] = q[k]; o.nd = 1e9; e.path = null; }
  nextLeg(e, o) { if (o.pts.length < 2) o.back = !o.back; else o.leg = (o.leg + 1) % o.pts.length; this.toLeg(e, o); }
  // planes that turn wide would circle a point for ever: passing it closely counts
  flownBy(e, o) { if (e.def.hover) return false; const q = Math.hypot(e.x - o.x, e.z - o.z), was = o.nd ?? 1e9; o.nd = Math.min(was, q); return q < 110 && q > o.nd + 6; }
  // is the target so far from the leg being walked that a chase would leave the route?
  strayed(e, o, t) {
    const n = o.pts.length, a = n < 2 ? o.a : o.pts[(o.leg + n - 1) % n], b = n < 2 ? o.pts[0] : o.pts[o.leg], dx = b.x - a.x, dz = b.z - a.z, off = q => { const u = clamp(((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(q.x - a.x - dx * u, q.z - a.z - dz * u); }, L = e.def.air ? 320 : 170;
    return off(e) > L && off(t) > off(e) - 10;
  }
  // a place on the map as a target for guns: looks like an entity to the weapon code
  spotAt(x, z) { const w = this.w; x = clamp(x, w.x0 + 4, w.x0 + w.size - 4); z = clamp(z, w.z0 + 4, w.z0 + w.size - 4); const wet = w.hasWater !== false && this.ground(x, z) < 0; return {id: 0, spot: true, type: 'spot', team: -1, x, z, y: this.surf(x, z), vx: 0, vz: 0, yaw: 0, speedNow: 0, alive: true, built: 1, hp: 1, layer: wet ? 'sea' : 'ground', def: {kind: 'spot', size: 2, air: false, domain: wet ? 'sea' : 'land', hp: 1e9}}; }
  // can e shoot at t (entity or spot) from where it stands: 'in' range, too 'far', too 'near', or 'no' weapon for it
  aimState(e, t) {
    const L = e.def.weapons.filter(w => !w.stock && this.usable(e, w) && this.canHit(w, t.layer)); if (!L.length) return 'no';
    if (L.some(w => this.inRange(e, t, w, 1))) return 'in'; return this.dist(e, t) < Math.min(...L.map(w => w.minRange || 0)) ? 'near' : 'far';
  }
  // fire at a place until told otherwise. pts: one place, or several (a line drawn by the player) that are shared out from side to side
  orderGround(ids, pts, queue = false) {
    if (pts.length < 2) { if (pts[0]) this.order(ids, {type: 'ground', x: pts[0].x, z: pts[0].z}, queue); return; }
    const es = ids.map(i => this.get(i)).filter(e => e?.def.armed), a = pts[0], b = pts[pts.length - 1], dx = b.x - a.x, dz = b.z - a.z, n = es.length; es.sort((p, q) => (p.x - q.x) * dx + (p.z - q.z) * dz);
    es.forEach((e, i) => { const u = n > 1 ? i / (n - 1) : .5; this.order([e.id], {type: 'ground', x: a.x + dx * u, z: a.z + dz * u}, queue); });
  }
  // Send a group to a point. Everybody gets an own place around it that can really be reached (large hulls in the middle, long range and
  // builders to the rear), the same way there, and a lane beside the others. Order extras: gx / gz middle of the group, R its radius, sd lane, grp shared pace.
  orderGroup(ids, type, x, z, queue = false, form = null) {
    if (form && (form = cleanForm(form)) && type !== 'patrol') { this.orderForm(ids, type, x, z, queue, form); return; }
    const es = ids.map(i => this.get(i)).filter(e => e && e.def.kind === 'unit'), blds = ids.filter(i => this.get(i)?.def.kind === 'building'), W = this.w, nav = this.nav;
    if (blds.length) this.order(blds, {type, x, z}, queue); if (!es.length) return;
    x = clamp(x, W.x0 + 10, W.x0 + W.size - 10); z = clamp(z, W.z0 + 10, W.z0 + W.size - 10);
    const sets = new Map(), mine = new Set(es);
    for (const e of es) { // units that share ground and can reach each other travel together
      const L = this.navLayer(e.def); let k = L, q = null; if (L !== 'air') { q = nav.ends(L, e.x, e.z, x, z); k = q ? L + nav.area(L).id[q.T] : 'none'; }
      let S = sets.get(k); if (!S) sets.set(k, S = {L, q, us: []}); S.us.push(e);
    }
    for (const [k, {L, q, us}] of sets) {
      if (k === 'none') { this.order(us.map(e => e.id), {type, x, z}, queue); continue; }
      let cx = 0, cz = 0, sum = 0, tx = x, tz = z; for (const e of us) { cx += e.x; cz += e.z; sum += sq(this.bodyOf(e).r * 2 + .4); } cx /= us.length; cz /= us.length;
      if (q && !q.exact) [tx, tz] = nav.center(q.T % nav.n, (q.T / nav.n) | 0);
      const dir = Math.atan2(tx - cx, tz - cz), R = Math.sqrt(sum) * .62 + 4; us.sort((a, b) => b.def.size - a.def.size || a.id - b.id); let slots;
      if (L === 'air') { const gap = Math.max(...us.map(e => e.def.size)) * .62 + 2; slots = us.map((e, i) => { const r = gap * Math.sqrt(i) * 1.15, a = i * 2.39996; return [tx + Math.cos(a) * r, tz + Math.sin(a) * r]; }); }
      else {
        const taken = [], wet = us[0].layer; this.near(tx, tz, R + 30, o => { if (!mine.has(o) && o.def.kind === 'unit' && !o.def.air && o.built >= 1 && !o.orders.length && !o.goal && o.layer === wet && Math.hypot(o.x - tx, o.z - tz) < R + 30) taken.push({x: o.x, z: o.z, r: this.bodyOf(o).r - .8}); });
        slots = nav.slots(L, tx, tz, us.map(e => e.def.size), taken, dir, us.map(e => us.length < 4 ? 0 : e.def.builder ? .8 : e.def.maxRange > 260 ? .55 : e.def.maxRange > 160 ? .25 : 0), s => this.margin({size: s, domain: us[0].def.domain}), us.map(e => this.bodyOf(e).r)) || us.map(() => [tx, tz]);
      }
      const grp = us.length > 1 ? {v: Math.min(...us.map(e => e.def.speed)), t: -1, s: 0, c: 0, avg: 0} : null, sn = Math.sin(dir), cs = Math.cos(dir);
      // equal sizes swap places so that everyone keeps its position in the group and paths do not cross
      for (let a = 0; a < us.length;) {
        let b = a + 1; while (b < us.length && us[a].def.size - us[b].def.size < 1.5) b++; const free = slots.slice(a, b), l = us.slice(a, b).sort((p, r) => sq(r.x - cx) + sq(r.z - cz) - sq(p.x - cx) - sq(p.z - cz));
        for (const e of l) {
          const rx = tx + (e.x - cx) * .8, rz = tz + (e.z - cz) * .8; let bi = 0, bd = 1e18; for (let i = 0; i < free.length; i++) { const w = sq(free[i][0] - rx) + sq(free[i][1] - rz); if (w < bd) { bd = w; bi = i; } }
          const [sx, sz] = free.splice(bi, 1)[0], o = {type, x: clamp(sx, W.x0 + 8, W.x0 + W.size - 8), z: clamp(sz, W.z0 + 8, W.z0 + W.size - 8)};
          if (us.length > 1) Object.assign(o, {gx: tx, gz: tz, R, sd: clamp((sx - tx) * cs - (sz - tz) * sn, -26, 26), grp}); this.order([e.id], o, queue);
        }
        a = b;
      }
    }
  }
  // seaplanes only where there is water to land on
  // ---------- formations: a body with a middle and a facing marches along the way, everybody holds an own place in it (play_form.js) ----------
  // form: {k: 'line' | 'column' | 'wedge' | 'box', dir: facing at the goal or null, w: width of the front or 0}
  orderForm(ids, type, x, z, queue, form) {
    const W = this.w, nav = this.nav, air = [], land = [], rest = []; x = clamp(x, W.x0 + 10, W.x0 + W.size - 10); z = clamp(z, W.z0 + 10, W.z0 + W.size - 10); const goal = new Map();
    for (const id of ids) {
      const e = this.get(id); if (!e) continue; if (e.def.kind !== 'unit' || e.built < 1 || e.upgrade) { rest.push(id); continue; } if (e.def.air) { air.push(e); continue; }
      const L = this.navLayer(e.def), q = nav.ends(L, e.x, e.z, x, z), c = q && nav.center(q.T % nav.n, (q.T / nav.n) | 0); if (!c || (!q.exact && Math.hypot(c[0] - x, c[1] - z) > 80)) { rest.push(id); continue; } goal.set(e.id, q.T); land.push(e);
    }
    if (rest.length) this.orderGroup(rest, type, x, z, queue);
    for (const us of [land, air]) {
      if (us.length < 2) { if (us.length) this.orderGroup([us[0].id], type, x, z, queue); continue; }
      const last = queue && us[0].orders.length ? us[0].orders[us[0].orders.length - 1] : null, from = last && last.x != null ? {x: last.gx ?? last.x, z: last.gz ?? last.z} : null, A = us === air, fr = frame(us, form, x, z, from), {L, dir} = fr, R = Math.max(L.w, L.d) / 2 + 4, mine = new Set(us), taken = [], hoods = new Map(); // hoods: ground close to the goal by road, so nobody gets a place across a river or on top of a cliff
      if (!A) this.near(fr.x, fr.z, R + 40, o => { if (!mine.has(o) && o.def.kind === 'unit' && !o.def.air && o.built >= 1 && !o.orders.length && !o.goal) taken.push([o.x, o.z, this.bodyOf(o).r - .8]); });
      const F = Math.hypot(fr.x - fr.cx, fr.z - fr.cz) > R * 1.2 + 50 ? this.body(us, L, fr, A) : null, grp = {v: Math.min(...us.map(e => e.def.speed)), t: -1, s: 0, c: 0, avg: 0};
      for (const {e, u, f} of L.l) {
        let [px, pz] = placeAt(fr.x, fr.z, dir, u, f); px = clamp(px, W.x0 + 8, W.x0 + W.size - 8); pz = clamp(pz, W.z0 + 8, W.z0 + W.size - 8);
        if (!A) { // the closest open place to the wished one that can be reached and is not taken
          const l = this.navLayer(e.def), id = nav.area(l).id, T = id[goal.get(e.id)], big = this.margin(e.def), wide = big ? nav.room(l) : null, r = e.def.size * .45, hk = l + goal.get(e.id), hood = hoods.get(hk) || hoods.set(hk, this.hood(l, goal.get(e.id), R * 1.7 + 50)).get(hk), free = (a, b, k) => id[k] === T && hood[k] === 1 && (!wide || wide[k] > big) && !taken.some(q => sq(q[0] - a) + sq(q[1] - b) < sq((q[2] + r) * .95)), i = nav.ci(px), j = nav.cj(pz);
          if (!free(px, pz, j * nav.n + i)) { const c = nav.search(i, j, 24, k => { const p = nav.center(k % nav.n, (k / nav.n) | 0); return free(p[0], p[1], k); }); [px, pz] = c ? nav.center(c[0], c[1]) : nav.center(goal.get(e.id) % nav.n, (goal.get(e.id) / nav.n) | 0); }
          taken.push([px, pz, r]);
        }
        const o = {type, x: px, z: pz, gx: fr.x, gz: fr.z, R, sd: F && e.id === F.lead ? 0 : clamp(u, -26, 26), grp, face: dir}; if (F) Object.assign(o, {F, fu: u / L.k, ff: f}); if (!queue) e.sq = 1; this.order([e.id], o, queue);
      }
    }
  }
  // cells within so many metres by road of a cell
  hood(L, k0, far) {
    const nav = this.nav, n = nav.n, o = nav.open[L], seen = new Uint8Array(n * n), max = Math.ceil(far / nav.cell * 1.3); let q = [k0]; seen[k0] = 1;
    for (let d = 0; d < max && q.length; d++) { const m = []; for (const k of q) for (const a of nav.D) { const j = k + a; if (o[j] && !seen[j] && Math.abs(j % n - k % n) < 2) { seen[j] = 1; m.push(j); } } q = m; } return seen;
  }
  body(us, L, fr, air) { let lead = null, bd = 1e18; for (const e of us) { const q = sq(e.x - fr.cx) + sq(e.z - fr.cz) - sq(e.def.size) * 4; if (q < bd) { bd = q; lead = e.id; } } return {air, x: fr.cx, z: fr.cz, yaw: fr.go, dir: fr.dir, sp: 0, v: Math.min(...us.map(e => e.def.speed)) * .9, hw: L.w / L.k / 2, lead, t0: this.t, path: air ? [[fr.x, fr.z]] : null, turn: null, age: 0, rem: 1e9, t: -1, n: 0, lag: 0, eng: 0, sx: 0, sz: 0, wait: 0, done: false}; }
  // an attack order keeps the formation until the target is close
  formAttack(ids, target, form) {
    const t = this.get(target); if (!t) return; const all = ids.map(i => this.get(i)).filter(e => e && e.def.kind === 'unit' && e.built >= 1 && e.orders.length && e.orders[e.orders.length - 1].type === 'attack' && e.orders[e.orders.length - 1].target === target);
    for (const A of [false, true]) {
      const us = all.filter(e => !!e.def.air === A); if (us.length < 2) continue; const fr = frame(us, {...form, dir: null, w: 0}, t.x, t.z), F = this.body(us, fr.L, fr, A); F.tgt = target; F.brk = A ? Math.max(200, ...us.map(e => e.def.hover ? e.def.maxRange + 40 : 2.4 * e.def.speed / e.def.turn + 110)) : 40;
      for (const {e, u, f} of fr.L.l) Object.assign(e.orders[e.orders.length - 1], {F, fu: u, ff: f, R: fr.L.w / 2});
    }
  }
  // is this unit marching in its body now (and not fighting, landing or fleeing)?
  inBody(e, o) { const F = o?.F, g = e.goal; if (!F || F.done || !g || e.esc) return false; if (o.type !== 'attack') return g[0] === o.x && g[1] === o.z; const t = this.get(o.target); return !!t && (F.air || this.dist(e, t) > e.def.maxRange + 45); }
  // Once per step for every member; the first one moves the body on with what the last step counted
  march(e, o, dt) {
    const F = o.F; if (F.done) return false;
    if (F.t !== this.t) {
      const n = F.n; if (n && F.path) {
        const P = F.path, t = F.tgt ? this.get(F.tgt) : null; if (F.air && t) { P[0][0] = t.x; P[0][1] = t.z; }
        let h = Math.hypot(P[0][0] - F.x, P[0][1] - F.z), rem = h; for (let i = 1; i < P.length; i++) rem += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); F.rem = rem;
        let want = h > .5 ? Math.atan2(P[0][0] - F.x, P[0][1] - F.z) : F.yaw; const la = Math.min(60, 12 + F.hw * .7); if (P.length > 1 && h < la) { const k = 1 - h / la; want = Math.atan2(P[0][0] + (P[1][0] - P[0][0]) * k - F.x, P[0][1] + (P[1][1] - P[0][1]) * k - F.z); }
        if (!F.tgt && rem < F.hw + 30) { if (F.turn ??= Math.abs(wrapA(F.dir - F.yaw)) > 1.2) F.done = true; else want = F.dir; } // wheel into the final facing on the last stretch; a sharp turn is quicker when everybody goes to the own place
        const off = Math.abs(wrapA(want - F.yaw)); F.yaw = turnTo(F.yaw, want, Math.min(.8, F.v * .6 / (F.hw + 8)) * dt); F.yaw = wrapA(F.yaw);
        F.age += dt; const v = F.v * (F.air ? clamp(1.25 - F.lag / n / 70, .6, 1) : F.lag <= n * .2 ? F.lag ? .85 : 1 : F.age < 8 ? .3 : .55) * clamp(1.2 - 1.6 * F.eng / n, .2, 1) * (off > .5 ? .55 : 1); F.sp += clamp(v - F.sp, -F.v * dt, F.v * .7 * dt); // creeps until four out of five are close or 8 s have passed, stays below the pace of those behind so that they catch up, slows while others fight
        let s = F.sp * dt; while (s > 0) { h = Math.hypot(P[0][0] - F.x, P[0][1] - F.z); if (h > s) { F.x += (P[0][0] - F.x) / h * s; F.z += (P[0][1] - F.z) / h * s; break; } F.x = P[0][0]; F.z = P[0][1]; s -= h; if (P.length < 2) break; P.shift(); }
        if (F.tgt && (!t || rem < F.brk)) F.done = true; else if (rem < (F.air ? F.v * .6 : 2) && ((F.wait += dt) > 5 || off < .12 || F.air)) F.done = true;
      }
      F.mx = n ? F.sx / n : F.x; F.mz = n ? F.sz / n : F.z; F.t = this.t; F.n = F.lag = F.eng = F.sx = F.sz = 0; if (F.done) { e.path = null; return false; }
    }
    const own = this.inBody(e, o), [x, z] = this.squeezed(F, o, F.air ? 1 : e.sq ?? 1), q = Math.hypot(x - e.x, z - e.z), along = (x - e.x) * Math.sin(F.yaw) + (z - e.z) * Math.cos(F.yaw); F.n++; F.sx += e.x; F.sz += e.z;
    if (!own) F.eng++; else if (F.air) F.lag += Math.min(60, q); else if (q > 12 && along > -6 && !o.fin) F.lag++; // on the ground: how many are behind
    if (own && !F.air && !F.tgt && along < 0 && F.path && (o.fin ||= Math.hypot(o.x - e.x, o.z - e.z) < 15 - along)) return false; // far ahead and close to its goal: straight there
    if (!F.path && own && e.path?.length && e.pathFor && (e.id === F.lead || this.t - F.t0 > 2)) { const P = e.path.map(p => [p[0], p[1]]), g = F.tgt ? this.get(F.tgt) : null; P[P.length - 1] = g ? [g.x, g.z] : [o.gx, o.gz]; F.path = P; if (F.mx != null) { F.x = F.mx; F.z = F.mz; } } // the leader's way is the way of the body
    return own && !!F.path ? [x, z, q] : false;
  }
  // Attack runs one after another: winged aircraft of a formation with the same target take turns; whoever is too close behind swings out and comes in later
  attackRuns() {
    const m = new Map(); for (const e of this.list) { if (!e.alive || !e.def.air) continue; e.hang = 0; if (e.def.hover || e.def.builder || !e.goal || e.bomb || e.runOut > 0) continue; const o = e.orders[0]; if (!o?.F || (o.type === 'attack' && !o.F.done)) continue; const t = o.type === 'attack' ? this.get(o.target) : e.engage ? this.get(e.wt[e.def.mainW]) : null; if (!t || t.layer === 'air') continue; const k = t.id * 64 + e.team; let l = m.get(k); if (!l) m.set(k, l = []); l.push([this.dist(e, t), e]); }
    for (const l of m.values()) { l.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id); let at = -1e9; for (const [q, e] of l) { at = Math.max(q, at + e.def.size * 1.1 + e.def.speed * .55); e.hang = at - q; } }
  }
  isDeck(e) { return !!deckOf(e); }
  setStay(ids, on) { for (const id of ids) { const e = this.get(id); if (e?.def.air) { e.stay = on; e.idleT = on ? 0 : 9; } } } // on: keeps circling when idle
  // sonar and submarine hunters are of no use on a map without water
  seaOnly(d) { return d.sonar > 0 && !d.radar && d.sonar < 5000 && ['coastal_sonar', 'sonar_vehicle', 'depth_cannon', 'heavy_depth_cannon', 'torpedo_plane'].includes(d.id); }
  offers(f, id) { if (!this.hasWater && this.seaOnly(getDef(id, f.f) || {})) return false; return !getDef(id, f.f)?.seaplane || seaNear(this, f); }
  queueUnit(fid, id, n = 1) {
    const f = this.get(fid); if (!f || !f.def.factory || !f.def.produces.includes(id) || !this.offers(f, id)) return false;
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
    if (b) { this.markBuilding(e, -1); e.x -= e.upgrade.ox || 0; e.z -= e.upgrade.oz || 0; e.px = e.x; e.pz = e.z; } e.upgrade = null; if (b) this.markBuilding(e, 1); if (this.human(e.team)) this.msg(e.team, `${e.def.label}: upgrade cancelled, resources returned`, 'info'); return true;
  }
  // largest scale (up to 1) at which `def` fits at x, z beside its neighbours; aprons may overlap a little
  roomFor(e, def, x = e.x, z = e.z, skip = null) {
    const [w, d] = this.fp({yaw: e.yaw}, def), W = this.w, y = e.padY ?? e.y; let k = Math.min(1, (2 * Math.min(x - W.x0, W.x0 + W.size - x, z - W.z0, W.z0 + W.size - z) - 6) / Math.max(w, d));
    for (const o of this.list) if (o.alive && o !== e && o.def.kind === 'building' && !o.def.mine && Math.abs(o.x - x) < 60 && Math.abs(o.z - z) < 60 && !skip?.includes(o)) { const [ow, od] = this.fp(o), ap = !o.wet && !e.wet && Math.abs((o.padY ?? o.y) - y) > 6 && !o.def.wall ? -2 * (W.step || 4) : .8; k = Math.min(k, Math.max((Math.abs(o.x - x) * 2 - ow + ap) / w, (Math.abs(o.z - z) * 2 - od + ap) / d)); }
    for (const L of [W.metalKind === 'everywhere' ? null : W.nodes, W.vents]) if (L) for (const n of L) { const ax = Math.abs(n.x - x) * 2, az = Math.abs(n.z - z) * 2; if (ax < 80 && az < 80 && (ax > 10 || az > 10)) k = Math.min(k, Math.max((ax - 5) / w, (az - 5) / d)); }
    return k;
  }
  // Where the next tier can stand. Every building of a kind has one size, always: economy keeps its ground in all tiers, a factory grows towards its free side.
  // null: a factory without the room it needs (this.inWay = what stands there)
  upgradeSite(e, to) {
    if (to.factory) { // towards the ground of the last tier, so that no step on the way there closes the next one
      const F = this.roomPlan(e.team, e.x, e.z, 100, this.list).S.get(e);
      if (F) { const t = this.tierFit(to), [w, d] = this.fp({yaw: e.yaw}, to), go = (v, r) => { const m = Math.abs(v) - Math.max(0, r); return m > .01 ? Math.sign(v) * Math.ceil(m - .01) : 0; }; return {fit: t, ox: go(F.x - e.x, (F.w - w * t) / 2), oz: go(F.z - e.z, (F.d - d * t) / 2)}; }
    }
    const top = this.tierFit(to), k0 = this.roomFor(e, to), full = {fit: top, ox: 0, oz: 0}; if (!to.factory || k0 >= top * .985) return full;
    const [ow, od] = this.fp(e, e.def).map(v => v * (e.fit || 1)), [w, d] = this.fp({yaw: e.yaw}, to), lx = Math.ceil((w * top - ow) / 2), lz = Math.ceil((d * top - od) / 2), y = e.padY ?? e.y; let best = null, bs = 1e9;
    for (let j = -lz; j <= lz; j++) for (let i = -lx; i <= lx; i++) {
      const s = i * i + j * j; if (!s || s >= bs || this.roomFor(e, to, e.x + i, e.z + j) < top * .985) continue;
      let ok = true; for (const a of [-.5, .5]) for (const b of [-.5, .5]) { const h = this.ground(e.x + i + a * w * top, e.z + j + b * d * top); if (e.wet ? h > -1 : h < -.3 || Math.abs(h - y) > 12) ok = false; }
      if (ok) { bs = s; best = {fit: top, ox: i, oz: j}; }
    }
    if (!best) { this.inWay = null; let bd = 1e9; for (const o of this.list) if (o.alive && o !== e && o.def.kind === 'building' && !o.def.mine) { const [a, b] = this.fp(o), g = Math.max(Math.abs(o.x - e.x) - (a + w) / 2, Math.abs(o.z - e.z) - (b + d) / 2); if (g < bd) { bd = g; this.inWay = o; } } if (bd > .5) this.inWay = null; }
    return best;
  }
  startUpgrade(id) {
    const e = this.get(id); if (!e || !e.def.upgradeTo || e.upgrade || e.built < 1) return false;
    const to = getDef(e.def.upgradeTo, e.f); if (!to) return false;
    const tech = this.teams[e.team].tech; if (to.tier > (e.def.factory || e.def.commander ? tech + 1 : tech)) { if (this.human(e.team)) this.msg(e.team, `${to.label} needs tech tier ${e.def.factory || e.def.commander ? to.tier - 1 : to.tier}`, 'warn'); return false; }
    const site = e.def.kind === 'building' ? this.upgradeSite(e, to) : null;
    if (e.def.kind === 'building' && !site) { if (this.human(e.team)) this.msg(e.team, `No room for ${to.label}: ${this.inWay ? this.inWay.def.label + ' stands in the way' : 'it needs more level ground'}`, 'warn'); return false; }
    if (e.def.kind === 'building') {
      if (e.prod) { const p = this.get(e.prod); if (p) e.queue.unshift(p.type); this.scrapProd(e); } // built again once the upgrade is done
    } else { e.orders.length = 0; e.path = null; }
    // a building takes the ground of its next tier right away, so nobody parks where it is about to grow
    const b = e.def.kind === 'building'; e.upgrade = null; const q = site; if (b) { this.markBuilding(e, -1); if (e.padY == null) this.level(e); e.x += q.ox; e.z += q.oz; e.px = e.x; e.pz = e.z; }
    e.upgrade = {to: e.def.upgradeTo, p: 0, ...q}; if (b) { this.markBuilding(e, 1); this.level(e); }
    this.emit({k: 'upgrade', id: e.id, team: e.team}); return true;
  }

  // ---------- faction perks (numbers live in economy.js, FACTION[f].perks) ----------
  perk(e, id) { return this.perks[e.team][id]; }
  braced(e) { const p = this.perks[e.team].dug_in || this.perks[e.team].steady_aim; return !!p && e.def.kind === 'unit' && e.built >= 1 && (e.still || 0) >= p.holdTime; }
  rangeMul(e, w) { const p = this.perks[e.team].steady_aim; return p && w.range < 99999 && e.def.kind === 'unit' && (e.still || 0) >= p.holdTime ? p.rangeMult : 1; }
  ambushReady(e) { const p = this.perks[e.team].first_blood; return !!p && e.def.kind === 'unit' && e.def.armed && e.built >= 1 && this.t - Math.max(e.lastFire ?? e.born, e.lastHit, e.born) >= p.quietTime; }
  slipping(e) { const p = this.perks[e.team].slipstream; return !!p && e.def.kind === 'unit' && e.speedNow >= p.minSpeedFrac * e.def.speed && e.speedNow > .5; }
  boosted(e) { return e.boostT > this.t ? this.perks[e.team].skimmers?.boostMult || 1 : 1; }
  // energy producers side by side with a place (or building e): 0 .. GRID.max. all: also those still being built, for the preview while placing
  plants(team, x, z, [w, dd], e = null, all = false) {
    let n = 0; this.near(x, z, Math.max(w, dd) / 2 + 24, o => {
      if (o === e || o.team !== team || !isPlant(o.def) || (!all && (o.built < 1 || !this.powered(o)))) return; const [ow, od] = this.fp(o), dx = Math.abs(o.x - x), dz = Math.abs(o.z - z), gx = dx - (w + ow) / 2, gz = dz - (dd + od) / 2;
      if ((gx <= GRID.gap && dz < (dd + od) * .3) || (gz <= GRID.gap && dx < (w + ow) * .3)) n++; // wall to wall, not only corner to corner
    }); return Math.min(GRID.max, n);
  }
  veins(e) { const p = this.perks[e.team].deep_veins; return p && e.def.extractor ? 1 + p.maxBonus * Math.min(1, (e.age || 0) / p.rampTime) : 1; }
  perkStep(e, dt) {
    if (e.def.kind === 'unit') { e.still = e.speedNow < .4 && !e.upgrade ? (e.still || 0) + dt : 0; return; }
    if (e.def.extractor && !e.off) e.age = (e.age || 0) + dt;
    const p = this.perks[e.team].masonry; if (p && e.hp < e.def.hp && this.t - e.lastHit > p.quietTime) { e.hp = Math.min(e.def.hp, e.hp + e.def.hp * p.regenFrac * dt); e.mend = this.t; }
  }
  recycleFrac(team) { return this.perks[team].quick_rise?.recycleFrac || .3; } // everyone may dismantle, one side gets far more back

  // ---------- main step ----------
  step(dt = STEP) {
    if (this.over && !this.free) return; // free: the match is decided, the world just runs on
    this.tick++; this.t += dt;
    this.updateEnv(dt); if (this.t - (this.shipT || -9) > .5) { this.shipT = this.t; this.shields = this.list.filter(e => e.alive && e.def.shield && e.built >= 1 && !e.off); this.walls = this.list.filter(e => e.alive && e.def.wall && e.built > .3); this.amiss = this.list.filter(e => e.alive && e.def.antiMissile && e.built >= 1); }
    this.rebuildHash();
    this.economy(dt);
    for (const e of this.list) if (e.alive && e.built >= 1) { this.think(e, dt); this.perkStep(e, dt); if (e.def.commander && e.hp < e.def.hp && this.t - e.lastHit > 6) e.hp = Math.min(e.def.hp, e.hp + e.def.hp * .003 * dt); if (e.surfT > 0) e.surfT -= dt; }
    this.paths(); if (this.tick % 4 === 0) this.attackRuns();
    for (const e of this.listU) if (e.alive && e.built >= 1) this.move(e, dt);
    hosts(this, dt);
    this.separate(dt);
    for (const e of this.listW) if (e.alive && e.built >= 1 && e.def.weapons.length && !(e.upgrade && e.def.kind === 'building')) this.weapons(e, dt);
    this.impacts(); this.superStep(dt); this.strikeStep(dt); if (this.tick % 20 === 0) for (const t of this.teams) if (t.cpu && t.commander) { const e = this.get(t.commander); if (e && !e.upgrade) this.superThink(e); }
    this.clearing();
    if ((this.visT -= dt) <= 0) { this.visT = .25; this.updateVision(); }
    if (this.list.some(e => !e.alive)) this.list = this.list.filter(e => e.alive);
    this.checkWin();
    if (this.tick % 20 === 0) { if (this.sums.length > 1200) this.sums.splice(0, 600); this.sums.push([this.tick, this.stateHash()]); }
  }
  updateEnv(dt) {
    const v = this.env; v.day = (v.day + dt / v.dayLen) % 1;
    const sun = sunAt(v.day); v.sunAz = sun.az; v.sunElev = sun.elev;
    const w = windAt(this.t, {dir: this.w.wind?.dir ?? .6, strength: v.windBase}); v.windDir = w.dir; v.windStrength = w.strength;
  }
  rebuildHash() {
    if (!this.hashU) for (const [k, v] of [['hashU', new Map()], ['hashB', new Map()], ['listU', []], ['listW', []]]) Object.defineProperty(this, k, {value: v}); // units alone and buildings alone, for the questions about one kind. Not listed, so a save does not carry them
    for (const h of [this.hash, this.hashU, this.hashB]) for (const a of h.values()) a.length = 0; const H = this.HC, LU = this.listU, LW = this.listW; LU.length = LW.length = 0; // LU: units, LW: what has weapons or may get them in this step // the lists are used again, so a step leaves less to clear away
    for (const e of this.list) {
      if (!e.alive) continue; const k = Math.floor(e.x / H) * 4096 + Math.floor(e.z / H);
      let a = this.hash.get(k); if (!a) this.hash.set(k, a = []); a.push(e);
      const unit = e.def.kind === 'unit', h = unit ? this.hashU : this.hashB; if (unit) LU.push(e); if (e.def.weapons.length || e.upgrade) LW.push(e); a = h.get(k); if (!a) h.set(k, a = []); a.push(e);
    }
  }
  near(x, z, r, fn, hash = this.hash) {
    const H = this.HC, i0 = Math.floor((x - r) / H), i1 = Math.floor((x + r) / H), j0 = Math.floor((z - r) / H), j1 = Math.floor((z + r) / H);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = hash.get(i * 4096 + j); if (a) for (let q = 0, n = a.length; q < n; q++) { const e = a[q]; if (e.alive) fn(e); } }
  }

  // ---------- economy ----------
  economy(dt) {
    const v = this.env, T = this.teams;
    const bs = baseStorage();
    for (const t of T) { t.mIn = 0; t.eIn = 0; t.mMax = bs.m; t.eMax = bs.e; t.up = 0; t.dm = 0; t.de = 0; t.dg = 0; t.am = 0; t.ae = 0; t.units = 0; t.tech = 1; }
    for (const e of this.list) {
      if (!e.alive) continue; const t = T[e.team], d = e.def;
      if (d.kind === 'unit' && e.built >= 1 || d.kind === 'unit' && e.built < 1) t.units++;
      if (e.built < 1) continue;
      if (d.commander || d.factory) t.tech = Math.max(t.tech, d.tier);
      t.mMax += d.storage.m; t.eMax += d.storage.e;
      if (!this.powered(e)) { e.fm = e.fe = e.fu = 0; e.idle = false; continue; } // switched off (or still starting): no income, no upkeep, no function
      let m = d.income.m, en = d.income.e, use = 0;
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
      if (en > 0 && d.kind === 'building') { if (e.gridN === undefined || (this.tick + e.id) % 20 === 0) e.gridN = this.plants(e.team, e.x, e.z, this.fp(e), e); en *= 1 + GRID.per * e.gridN; }
      if (e.sh !== undefined) { if (e.shDown > 0) { e.shDown -= dt; if (e.shDown <= 0) { e.sh = d.shield.hp * .35; this.emit({k: 'shieldup', id: e.id}); } } else if (t.eSat > .4) e.sh = Math.min(d.shield.hp, e.sh + d.shield.regen * t.eSat * dt); }
      if (d.converter) { e.on = e.on ?? true; if (t.e < t.eMax * .08) e.on = false; else if (t.e > t.eMax * .25) e.on = true; if (!e.on) { m = 0; e.idle = true; } else { m *= t.eSat; e.idle = false; use = d.upkeep.e; } }
      else use = d.upkeep.e;
      t.up += use;
      if (e.upgrade) { m *= .5; en *= .5; }
      t.mIn += m * t.bonus; t.eIn += en * t.bonus; e.fm = m * t.bonus; e.fe = en * t.bonus; e.fu = use; // what the panel shows
    }
    { const t = T[this.sandbox]; if (t) { t.mMax = t.eMax = 1e7; t.m = t.e = 1e7; t.tech = 4; } }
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
      const t = T[j.who.team]; if (t.rush && t.i === this.sandbox) j.k *= t.rush; j.army = !!t.armyShare && !j.stock && (td.kind === 'unit' ? !j.up && (td.armed || (td.builder && t.wantBuilders)) : td.extractor); t.dm += td.cost.m * j.k; t.de += td.cost.e * j.k; if (j.army) { t.am += td.cost.m * j.k; t.ae += td.cost.e * j.k; }
    }
    for (const c of this.charging) T[c.e.team].dg += c.q;
    for (const t of T) {
      const am = t.m + t.mIn * dt, ae = t.e + t.eIn * dt, up = t.up * dt;
      // upkeep and build work share the energy that is there (nothing gets priority, so no dead-lock at zero)
      const re = (up + t.de + t.dg) > 0 ? clamp(ae / (up + t.de + t.dg), 0, 1) : 1, rm = t.dm > 0 ? clamp(am / t.dm, 0, 1) : 1;
      t.eSat = up > 0 ? re : 1;
      t.scale = Math.min(rm, re);
      const upPaid = up * re;
      t.mOut = t.dm * t.scale / dt; t.eOut = (t.de * t.scale + upPaid + t.dg * re) / dt; t.gSat = re;
      t.m = clamp(am - t.dm * t.scale, 0, t.mMax); t.e = clamp(ae - upPaid - t.de * t.scale - t.dg * re, 0, t.eMax);
      // budget split (used by the AI): army production gets a fixed share of the flow, the rest goes to building and tech
      t.sA = t.sB = t.scale;
      if (t.armyShare && t.scale < .99 && t.am > 0 && t.dm > t.am) {
        const M = t.dm * t.scale, En = t.de * t.scale, sA = Math.min(1, Math.max(t.scale, Math.min(M * t.armyShare / Math.max(1e-9, t.am), En * t.armyShare / Math.max(1e-9, t.ae))));
        t.sA = sA; t.sB = clamp(Math.min((M - t.am * sA) / Math.max(1e-9, t.dm - t.am), (En - t.ae * sA) / Math.max(1e-9, t.de - t.ae)), 0, 1);
      }
      t.short = t.scale < .97 ? (rm <= re ? 'metal' : 'energy') : t.eSat < .97 ? 'energy' : '';
      t.stall = t.scale < .99 && (t.dm > 0 || t.de > 0);
    }
    for (const c of this.charging) { const g = c.e.chg ||= []; g[c.i] = Math.min(c.eps, (g[c.i] || 0) + c.q * T[c.e.team].gSat); } this.charging = [];
    for (const j of jobs) {
      const tq = T[j.who.team], s = j.army ? tq.sA : tq.sB, k = j.k * s;
      if (j.stock) { j.who.ammoP += k; if (j.who.ammoP >= 1) { j.who.ammoP = 0; j.who.ammo++; this.emit({k: 'ammo', id: j.who.id, team: j.who.team}); if (this.human(j.who.team) && j.who.def.silo) this.msg(j.who.team, `${j.who.def.label}: missile ready. Select it, press L and click a target`, 'alert'); } continue; }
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
    e.built = 1; e.doneT = this.t; const d = e.def;
    if (d.kind === 'unit') {
      const fac = this.get(e.from);
      if (fac) {
        if (fac.prod === e.id) fac.prod = null; const r = fac.rally, fw = this.fwd(fac), n = (fac.outN = (fac.outN || 0) + 1);
        this.depart(fac, e); const lq = e.leave.q || {x: fac.x, z: fac.z, sx: fw[0], sz: fw[1]}; if (!d.air) this.order([e.id], {type: 'move', x: lq.x + lq.sx * (d.size * .5 + 6), z: lq.z + lq.sz * (d.size * .5 + 6), exit: true}); // clear the exit first
        // park in widening rings around the rally point so finished units never pile up on one spot
        if (r) { const a = n * 2.4, q = (4 + Math.sqrt(n % 30) * 7) * Math.max(1, d.size / 9), at = p => ({x: clamp(p.x + Math.cos(a) * q, this.w.x0 + 12, this.w.x0 + this.w.size - 12), z: clamp(p.z + Math.sin(a) * q, this.w.z0 + 12, this.w.z0 + this.w.size - 12)});
          if (r.pts && d.armed) this.order([e.id], {type: 'patrol', ...at(r.pts[0]), pts: r.pts.map(p => ({...at(p), mx: p.x, mz: p.z}))}, !d.air); else [...(r.via || []), r].forEach((p, k) => this.order([e.id], {type: d.armed ? 'fight' : 'move', ...at(p)}, k > 0 || !d.air)); }
      }
      if (fac && this.perks[e.team].skimmers) e.boostT = this.t + this.perks[e.team].skimmers.boostTime;
      this.emit({k: 'done', id: e.id, team: e.team, type: e.type});
    } else {
      this.emit({k: 'built', id: e.id, team: e.team, type: e.type});
      if (d.factory && !e.rally) { const fw = this.fwd(e); const q = this.padOf(d, e.team)[1] / 2 + 34; e.rally = {x: e.x + fw[0] * q, z: e.z + fw[1] * q, auto: true}; }
      if (d.doomsday) this.msg(null, `Doomsday silo of ${this.side(e.team)} is ready and arming its missile`, 'alert');
    }
  }
  finishUpgrade(e) {
    const to = getDef(e.upgrade.to, e.f), frac = e.hp / e.def.hp;
    if (e.def.kind === 'building') this.markBuilding(e, -1);
    e.type = e.upgrade.to; e.def = to; e.hp = Math.min(1, frac) * to.hp; if (to.kind === 'building') e.fit = e.upgrade.fit || 1; e.upgrade = null;
    e.wcd = to.weapons.map(() => 0); e.wt = to.weapons.map(() => 0); e.chg = null;
    if (to.kind === 'building') { this.markBuilding(e, 1); this.level(e); if (to.shield) e.sh = to.shield.hp; }
    e.lane = undefined;
    this.emit({k: 'upgraded', id: e.id, team: e.team, type: e.type});
    if (this.human(e.team)) this.msg(e.team, `${to.label} upgrade complete`, 'good');
  }
  // height a building of this kind will stand on here once its ground is levelled (the placement ghost uses it too)
  padHeight(def, x, z, yaw = 0) { const [w, d] = this.fp({yaw}, def); return this.padAt(def, x, z, w, d).y; }
  // Level the ground under a building and remove the trees standing there. The height is chosen once and kept for good;
  // when the building grows later, the new ground joins at that same height. Ground of other buildings is never touched.
  level(e) {
    const d = e.def, [w, dd] = this.fp(e), W = this.w;
    if (e.padY == null) { const p = this.padAt(d, e.x, e.z, w, dd, e); e.padK = p.mode; if (p.mode !== 'none') e.padY = p.y; }
    if (e.padY != null && W.flatten && !(e.padK === 'flat' && this.footTop(e.x, e.z, w, dd) <= e.padY + .05)) {
      const keep = []; for (const o of this.list) if (o.alive && o !== e && o.def.kind === 'building' && !o.def.wall && !o.def.mine && Math.abs(o.x - e.x) < 90 && Math.abs(o.z - e.z) < 90) { const [ow, od] = this.fp(o); keep.push({x: o.x, z: o.z, w: ow, d: od, m: o.wet && !o.def.extractor ? .5 : 1, y: o.padY ?? (e.padK === 'cut' ? 1e9 : undefined)}); } // a quay may take away the bank beside a building on the water
      for (const L of [W.metalKind === 'everywhere' ? null : W.nodes, W.vents]) if (L) for (const n of L) if ((Math.abs(n.x - e.x) > w / 2 || Math.abs(n.z - e.z) > dd / 2) && !keep.some(b => b.y != null && Math.abs(b.x - n.x) < 5 && Math.abs(b.z - n.z) < 5)) keep.push({x: n.x, z: n.z, w: 2, d: 2, m: e.upgrade || e.def.upgradeFrom ? .45 : 1});
      let r = W.flatten(e.x, e.z, w, dd, e.padY, keep, {cut: e.padK === 'cut'});
      if (d.factory && e.padK === 'land') { // the drive in front of the door is level too
        const [sx, sz] = this.fwd(e), k = Math.abs(sx) > .5, L = 9, q = this.depth(e) / 2 + L / 2, r2 = W.flatten(e.x + sx * q, e.z + sz * q, k ? L : w * .6, k ? dd * .6 : L, e.padY, [...keep, {x: e.x, z: e.z, w, d: dd}], {soft: true});
        if (r2) r = r ? [Math.min(r[0], r2[0]), Math.min(r[1], r2[1]), Math.max(r[2], r2[2]), Math.max(r[3], r2[3])] : r2;
      }
      if (r) { this.groundVer = (this.groundVer || 0) + 1; this.nav.refresh?.(...r); for (const o of this.list) if (o.alive && o.def.kind === 'building' && o.padY == null && !o.wet && o.x > r[0] - 8 && o.x < r[2] + 8 && o.z > r[1] - 8 && o.z < r[3] + 8) o.y = this.buildingY(o); }
    }
    e.y = this.buildingY(e); this.emit({k: 'clear', x: e.x, z: e.z, w: w + 3, d: dd + 3});
    for (const f of this.features.values()) {
      const gx = Math.abs(f.x - e.x) - w / 2, gz = Math.abs(f.z - e.z) - dd / 2; if (gx > 26 || gz > 26) continue;
      if (gx < 2 && gz < 2) { this.features.delete(f.id); this.emit({k: 'unfeature', id: f.id}); } else f.y = this.surf(f.x, f.z);
    }
  }
  fwd(e) { return [Math.sin(e.yaw), Math.cos(e.yaw)]; }

  // ---------- behaviour ----------
  think(e, dt) {
    const d = e.def;
    const working = this.t - (e.nanoAt ?? -9) < STEP * 1.5; // set by economy() earlier in this step; the beams stop as soon as the work does
    if (e.upgrade) { const u = e.upgrade, v = (u.p - (u.pp ?? u.p)) / dt; u.pp = u.p; u.rate = !u.rate ? v : u.rate + (v - u.rate) * Math.min(1, dt * 1.5); }
    if (d.kind === 'building') { if (!working) e.nanoOn = false; if (d.factory && !e.upgrade) this.factory(e); return; }
    e.work = null; e.nanoOn = working;
    if (e.upgrade) { e.goal = null; return; }
    const o = e.orders[0];
    e.goal = null; e.engage = false; e.forceTarget = 0; e.spot = null; e.sup = null;
    if (!o) { this.idle(e); return; }
    e.idleT = 0; const done = () => { e.orders.shift(); e.path = null; e.stallT = 0; e.blocked = false; };
    // no progress for a while: first try a new route, then accept 'close enough' or give up instead of pushing forever
    if (e.stallT > 5 && this.stalled(e, o, done)) return;
    switch (o.type) {
      case 'land': case 'dock': thinkLand(this, e, o, done); break;
      case 'super': { // the commander's super attack: walk up, aim, fire once
        const w = d.super, far = Math.hypot(o.x - e.x, o.z - e.z); if (!w) { done(); break; } if (far > w.range * .96) { e.goal = [o.x, o.z]; break; }
        e.sup = o; if (o.ok && (e.wcd[d.superI] || 0) <= 0) { if (this.superReady(e, true)) this.superFire(e, o); done(); e.sup = null; } break; }
      case 'move': if (this.arrived(e, o.x, o.z)) done(); else e.goal = [o.x, o.z]; break;
      case 'fight': case 'patrol': {
        e.engage = true; const pat = o.type === 'patrol', tgt = o, w0 = d.weapons[d.mainW]; let t = this.t < (e.noChase || 0) ? null : d.air ? this.get(e.wt[d.mainW]) : this.foe(e);
        if (t && pat && this.strayed(e, o, t)) t = null; // too far from the route: let it go and return
        const R = (t ? this.reach(e, t) : d.fightRange) * .85;
        if (d.air) {
          if (t && w0 && this.canHit(w0, t.layer)) e.goal = d.hover && this.dist(e, t) < R ? null : this.bombLead(e, t);
          else if (this.arrived(e, tgt.x, tgt.z) || (pat && this.flownBy(e, o))) { if (pat) { this.nextLeg(e, o); e.goal = [o.x, o.z]; } else done(); } else e.goal = [tgt.x, tgt.z];
        } else if (t && R && !t.def.air) { if (this.dist(e, t) - t.def.size * .4 > R * (e.nearT ? 1.12 : 1)) { e.nearT = 0; e.goal = [t.x, t.z]; } else e.nearT = t.id; e.foeT = this.t; } // once in place it stays until the target is clearly out of reach: no stop and go
        else if (!t && e.nearT && this.t >= (e.noChase || 0) && this.t - e.foeT < .7) ; // its target has just fallen: stand until the gun has looked for the next one
        else if (this.arrived(e, tgt.x, tgt.z)) { if (pat) { this.nextLeg(e, o); e.goal = [o.x, o.z]; } else done(); }
        else { e.nearT = 0; e.goal = [tgt.x, tgt.z]; }
        if (d.builder) { this.autoHelp(e, pat ? 90 : 180); if (e.work) e.goal = null; } // stands still while it works
        break; }
      case 'attack': {
        const t = this.get(o.target); if (!t) { done(); break; }
        if (t.layer !== 'air' && !d.weapons.some(w => this.usable(e, w) && this.canHit(w, t.layer)) && !d.weapons.some(w => this.canHit(w, t.layer))) { if (this.human(e.team)) this.msg(e.team, `${d.label} cannot hit that target`, 'warn'); done(); break; }
        // a target that slipped out of sight is followed to where it was last seen, not further
        if (this.detect(e.team, t) || o.lx === undefined || t.def.kind === 'building') { o.lx = t.x; o.lz = t.z; } else { if (this.arrived(e, o.lx, o.lz) || Math.hypot(e.x - o.lx, e.z - o.lz) < d.sight * .4) done(); else e.goal = [o.lx, o.lz]; break; }
        e.forceTarget = t.id; const hit = d.weapons.filter(w => this.canHit(w, t.layer) && this.usable(e, w)), r = Math.max(0, ...hit.map(w => w.range)) * .88, far = (this.dist(e, t) - t.def.size * .35) / (e.nearT && !d.air ? 1.1 : 1); e.nearT = far > r ? 0 : t.id;
        if (hit.length || far > d.fightRange) o.nw = 0; else if ((o.nw = (o.nw || 0) + dt) > 25) { if (this.human(e.team)) this.msg(e.team, `${d.label} cannot hit that target`, 'warn'); done(); e.goal = null; break; } // an aircraft that stays up (or a submarine that dives): do not wait below it for ever
        if (d.air ? !(d.hover && far < r) : far > r || this.t - (e.noLos ?? -9) < .6) e.goal = d.air ? this.bombLead(e, t) : [t.x, t.z]; // also when a hill or a big building is in the way
        else if (!d.air && hit.length) { // too close for every gun that could do it: back off first
          const mn = Math.min(...hit.map(w => w.minRange || 0)), q = this.dist(e, t) || 1; if (q < mn + 2) { const k = (mn + 14) / q, W = this.w; e.goal = [clamp(t.x + (e.x - t.x) * k, W.x0 + 12, W.x0 + W.size - 12), clamp(t.z + (e.z - t.z) * k, W.z0 + 12, W.z0 + W.size - 12)]; }
        }
        break; }
      case 'ground': { // keep firing at a place
        const t = o.spot ||= this.spotAt(o.x, o.z), L = d.weapons.filter(w => !w.stock && this.usable(e, w) && this.canHit(w, t.layer)); if (!L.length) { done(); break; }
        const m = d.weapons[d.mainW], g = L.includes(m) ? m : L.reduce((a, b) => b.range > a.range ? b : a), far = this.dist(e, t), mn = g.minRange || 0; e.spot = t;
        if (e.orders.length > 1 && far < g.range) { o.f = (o.f || 0) + dt; if (o.f > 12) { done(); e.spot = null; break; } } // something is queued behind it
        if (d.air ? !(d.hover && far < g.range * .85) : far > g.range * (o.near ? .98 : .9) || this.t - (e.noLos ?? -9) < .6) { o.near = false; e.goal = [t.x, t.z]; }
        else { o.near = true; if (!d.air && mn && far < mn + 2) { const q = far || 1, k = (mn + 14) / q, W = this.w; e.goal = [clamp(t.x + (e.x - t.x) * k, W.x0 + 12, W.x0 + W.size - 12), clamp(t.z + (e.z - t.z) * k, W.z0 + 12, W.z0 + W.size - 12)]; } }
        break; }
      case 'guard': {
        const t = this.get(o.target); if (!t || !this.ally(t.team, e.team)) { done(); break; }
        e.engage = true;
        if (d.builder && (t.built < 1 || t.upgrade || t.prod || t.hp < t.def.hp)) { this.workOn(e, t); break; }
        const en = d.air ? this.get(e.wt[d.mainW]) : this.foe(e);
        if (en && this.dist(en, t) < 300) { if ((d.air && !d.hover) || this.dist(e, en) - en.def.size * .4 > this.reach(e, en) * (e.nearT ? .95 : .85)) { e.nearT = 0; e.goal = [en.x, en.z]; } else e.nearT = en.id; }
        else if (this.dist(e, t) > 40 + t.def.size) e.goal = [t.x + Math.sin(e.id) * 20, t.z + Math.cos(e.id) * 20];
        break; }
      case 'build': this.doBuild(e, o, done); break;
      case 'assist': this.assist(e, o, dt, done); break;
      case 'repair': { const t = this.get(o.target); if (!t || !(t.built < 1 || t.upgrade || t.hp < t.def.hp) || !d.builder) { done(); break; } this.workOn(e, t); break; }
      case 'reclaim': {
        if (o.target) { this.recycle(e, o, dt, done); break; }
        if (this.salvage(e, this.features.get(o.fid), dt)) done();
        break; }
      default: done();
    }
  }
  // take a tree or wreck apart; true when nothing is left of it
  salvage(e, f, dt) {
        if (!f) return true; const d = e.def, r = d.buildRange + (f.r || 4);
        if (Math.hypot(f.x - e.x, f.z - e.z) > r) { e.goal = [f.x, f.z]; return false; }
        e.nanoOn = true; e.nanoF = f.id; e.nanoT = null; e.stallT = 0;
        const rate = d.buildPower * .05 * dt, t = this.teams[e.team];
        if (f.m > 0) { const take = Math.min(f.m, rate); f.m -= take; t.m = Math.min(t.mMax, t.m + take * (f.kind === 'wreck' ? this.perks[e.team].scavengers?.reclaimMult || 1 : 1)); }
        if (f.e > 0) { const take = Math.min(f.e, rate * 4); f.e -= take; t.e = Math.min(t.eMax, t.e + take); }
        if (f.m <= .01 && f.e <= .01) { this.features.delete(f.id); this.emit({k: 'unfeature', id: f.id}); return true; }
        return false;
  }
  // ---------- assist ----------
  // what a builder is busy with right now: {t: entity to work on} | {f: feature to reclaim} | {rec: building to recycle} | {go: {x, z}} | null.
  // Follows a chain of helpers to the one who leads it.
  jobOf(b, seen = new Set()) {
    if (!b || seen.has(b.id)) return null; seen.add(b.id);
    if (b.built < 1 || b.upgrade) return {t: b};
    if (b.def.factory) return b.prod ? {t: b} : null;
    const o = b.orders[0], live = q => q && (q.built < 1 || q.upgrade || q.prod || q.hp < q.def.hp);
    if (o) {
      if (o.type === 'assist') return this.jobOf(this.get(o.target), seen) || null;
      if (o.type === 'build') { const q = this.get(o.eid); return q ? (q.built < 1 ? {t: q} : null) : {go: {x: o.x, z: o.z}}; }
      if (o.type === 'repair' || o.type === 'guard') { const q = this.get(o.target); if (live(q)) return {t: q}; }
      if (o.type === 'reclaim') { const q = o.target ? this.get(o.target) : null, f = this.features.get(o.fid); return q ? {rec: q} : f ? {f} : null; }
    }
    const w = this.get(b.work) || (!o || /fight|patrol/.test(o.type) ? this.get(b.help) : null); return live(w) ? {t: w} : null;
  }
  // the builder this helper chain ends at leads back to e: nobody would be leading
  assistLoop(e, t) { const seen = new Set([e.id]); while (t) { if (seen.has(t.id)) return true; seen.add(t.id); const o = t.orders[0]; t = o?.type === 'assist' ? this.get(o.target) : null; } return false; }
  // stay with another builder, factory or site and always join what it is doing
  assist(e, o, dt, done) {
    const t = this.get(o.target); if (!t || !this.ally(t.team, e.team) || !e.def.builder || (t.def.builder && this.assistLoop(e, t))) { done(); return; }
    const j = this.jobOf(t), lead = t.def.builder || t.def.factory; o.job = 0;
    if (j?.t && j.t !== e) { o.job = j.t.id; this.workOn(e, j.t); return; }
    if (j?.f) { if (!this.salvage(e, j.f, dt)) return; }
    else if (j?.rec) { o.job = j.rec.id; this.recycle(e, {target: j.rec.id}, dt, () => {}); return; }
    if (t.hp < t.def.hp && t.built >= 1) { o.job = t.id; this.workOn(e, t); return; }
    if (!lead) { done(); return; } // a finished site or upgrade needs no more help
    // nothing to do yet: keep close to the one being helped, or go ahead to the next site
    const p = j?.go || t, near = j?.go ? e.def.buildRange * .8 : t.def.size * .6 + e.def.size + 14; e.stallT = this.dist(e, p) <= near ? 0 : e.stallT;
    if (this.dist(e, p) > near + (o.rest ? 12 : 0)) { o.rest = false; e.goal = [p.x, p.z]; } else o.rest = true;
  }
  // take an own building apart: the metal comes back when the work is finished
  // ---------- the owner removes his own things ----------
  // Blow up after 3 s, or take it back with on = false. Never the commander. Returns how many were taken. An unfinished building goes at once and is refunded.
  destroy(ids, on = true, team = null) {
    const hit = []; for (const id of ids) {
      const e = this.get(id); if (!e || e.def.commander || (team != null && e.team !== team)) continue;
      if (!on) { if (e.doom) { e.doom = 0; hit.push(id); } continue; } if (e.doom) continue; hit.push(id);
      if (e.built < 1) { if (e.def.kind === 'unit') { const f = this.list.find(q => q.alive && q.prod === id); if (f) this.scrapProd(f); else hit.pop(); } else { const m = e.def.cost.m * e.built; this.refund(e.team, e.def, e.built); if (m >= 1) this.emit({k: 'gain', x: e.x, y: e.y + 4, z: e.z, m, team: e.team}); this.kill(e, true); } }
      else e.doom = this.t + 3;
    }
    if (hit.length) this.emit({k: 'destroy', ids: hit, team: this.get(hit[0])?.team ?? team ?? 0, on}); return hit.length;
  }
  // every step: carry out what is due, and forget a dismantling nobody has orders for any more
  clearing() {
    let tear = null; for (const e of this.list) {
      if (e.doom && e.alive && this.t >= e.doom) { if (e.upgrade) this.cancelUpgrade(e.id); if (e.prod) this.scrapProd(e); this.kill(e, false, true); continue; }
      if (e.tear && e.alive && this.t - e.tearT > 1) (tear ||= []).push(e);
    }
    if (tear) for (const e of tear) { e.tearT = this.t; e.tear = this.list.some(b => b.alive && b.team === e.team && b.orders.some(o => o.type === 'reclaim' ? o.target === e.id : o.type === 'build' && !o.eid && this.covers(e, o.x, o.z, getDef(o.id, b.f), o.yaw))); }
  }
  goingAway(e, team = e.team) { return e.team === team && !!(e.doom || e.tear); } // its ground may be planned on again
  covers(e, x, z, def, yaw = 0) { if (!def) return false; const [w, d] = this.fp({yaw}, def), [ow, od] = this.fp(e), g = e.def.wall || def.wall ? -.2 : 1.9; return Math.abs(e.x - x) * 2 < ow + w + g && Math.abs(e.z - z) * 2 < od + d + g; }
  // metal the owner gets back: all of it for an unfinished building and within a minute of completion (a mistake costs nothing), a part of it later
  scrapValue(e) { const c = e.def.cost.m; return e.built < 1 ? c * e.built : e.scrapNew || this.t - (e.doneT ?? -99) < 60 ? c : c * this.recycleFrac(e.team) * Math.max(.1, e.hp / e.def.hp); }
  // builders that can get to a building to take it apart, the best first
  wreckers(e, only = null) {
    const free = b => !b.orders.length || b.orders[0].type === 'assist'; return this.list.filter(b => b.alive && b.team === e.team && b.def.builder && b.def.kind === 'unit' && b.built >= 1 && !b.upgrade && !b.doom && (!only || only.includes(b.id)) && this.canGetTo(b, e)).sort((a, b) => (free(b) - free(a)) * 1000 + this.dist(a, e) - this.dist(b, e));
  }
  canGetTo(b, e) { const r = b.def.buildRange + e.def.size * .6; if (b.def.air || this.dist(b, e) <= r) return true; const n = this.nav, L = this.navLayer(b.def), q = n.ends(L, b.x, b.z, e.x, e.z); if (!q) return false; const [x, z] = n.center(q.T % n.n, (q.T / n.n) | 0); return Math.hypot(x - e.x, z - e.z) <= r + 6; }
  // builders take these buildings apart (up to four share the work) and then go on with what they were doing. Returns how many buildings.
  dismantle(ids, only = null) {
    const L = ids.map(i => this.get(i)).filter(e => e && e.def.kind === 'building'), by = new Map(); let n = 0; if (!L.length) return 0;
    if (L.every(e => e.tear)) { for (const e of L) e.tear = false; for (const b of this.list) if (b.alive && b.team === L[0].team && b.orders.length) { const f = b.orders[0]; b.orders = b.orders.filter(o => o.type !== 'reclaim' || !L.some(e => e.id === o.target)); if (b.orders[0] !== f) { b.path = null; b.work = null; } } return -L.length; } // ordered again: they stay
    const crew = this.wreckers(L[0], only).slice(0, Math.min(4, Math.ceil(L.length / 2)));
    for (const e of L) { let b = null, bd = 1e9; for (const c of crew) { const l = by.get(c) || [], q = l[l.length - 1] || c, v = this.dist(q, e) + l.length * 25; if (v < bd && this.canGetTo(c, e)) { bd = v; b = c; } } b ||= this.wreckers(e, only)[0]; if (!b) continue; if (e.upgrade) this.cancelUpgrade(e.id); e.doom = 0; by.set(b, [...(by.get(b) || []), e]); n++; }
    for (const [b, l] of by) { b.orders = b.orders.filter(o => o.type !== 'reclaim' || !l.some(e => e.id === o.target)); b.orders.unshift(...l.map(e => ({type: 'reclaim', target: e.id}))); b.path = null; b.stallT = 0; for (const e of l) { e.tear = true; e.tearT = this.t; } }
    return n;
  }
  // planned buildings (ordered, not begun): list, and take back the one at a place
  plans(team) { const m = new Map(); for (const e of this.list) if (e.alive && e.team === team && e.def.builder) for (const o of e.orders) if (o.type === 'build' && !o.eid) { const k = o.id + o.x + ',' + o.z, d = getDef(o.id, e.f); if (!m.has(k) && d) { const [w, dd] = this.fp({yaw: o.yaw || 0}, d); m.set(k, {id: o.id, def: d, x: o.x, z: o.z, w, d: dd}); } } return [...m.values()]; }
  unplan(team, x, z) {
    const p = this.plans(team).find(q => Math.abs(q.x - x) * 2 <= q.w + 1 && Math.abs(q.z - z) * 2 <= q.d + 1); if (!p) return null;
    for (const e of this.list) if (e.alive && e.team === team && e.def.builder) { const n = e.orders.length, f = e.orders[0]; e.orders = e.orders.filter(o => !(o.type === 'build' && !o.eid && o.id === p.id && o.x === p.x && o.z === p.z)); if (e.orders.length < n && e.orders[0] !== f) e.path = null; } return p;
  }
  recycle(e, o, dt, done) {
    const t = this.get(o.target); if (!t || t.team !== e.team || t.def.kind !== 'building' || t.upgrade) { done(); return; }
    const r = e.def.buildRange + t.def.size * .6; if (this.dist(e, t) > r) { e.goal = [t.x, t.z]; return; }
    e.nanoOn = true; e.nanoT = t.id; e.nanoF = null; e.stallT = 0; if (this.t - (t.scrapT ?? -99) > 6) { t.scrap = 0; t.scrapNew = this.t - (t.doneT ?? -99) < 60; } t.scrapT = this.t; t.tear = true; t.tearT = this.t;
    t.scrap = (t.scrap || 0) + e.def.buildPower * dt / Math.max(300, t.def.buildTime * .35 * t.built);
    if (t.scrap < 1) return;
    const T = this.teams[e.team], m = this.scrapValue(t); if (t.prod) this.scrapProd(t); // the unit on the line is paid back in full
    T.m = Math.min(T.mMax, T.m + m); if (t.built < 1 || t.scrapNew) T.e = Math.min(T.eMax, T.e + t.def.cost.e * t.built); // a mistake costs nothing, energy included
    this.emit({k: 'gain', x: t.x, y: t.y + 4, z: t.z, m, team: e.team}); if (this.human(e.team)) this.msg(e.team, `${t.def.label} recycled: +${Math.round(m)} metal`, 'good'); this.kill(t, true); done();
  }
  // ---------- power switch ----------
  canSwitch(e) { const d = e?.def; return !!d && d.kind === 'building' && (d.solar || d.wind || d.tidal || d.extractor || d.converter || d.shield || d.income.e > 0 || ((d.radar || d.sonar || d.jam || d.sweep || d.armed) && d.upkeep.e > 0) || d.armed && d.weapons.some(w => w.energyPerShot > 0)) ? true : false; } // guns that take energy for a shot have a switch too
  powered(e) { return !e.off && !(e.bootT > this.t); }
  // switch buildings off or on; whatever has no switch is skipped. Returns how many changed.
  setPower(ids, on) {
    let n = 0;
    for (const id of ids) {
      const e = this.get(id); if (!e || e.built < 1 || !this.canSwitch(e) || !e.off === !!on) continue; n++;
      e.off = !on; e.bootT = on ? this.t + 1.5 : 0; e.fm = e.fe = e.fu = 0; if (on) e.on = true; this.emit({k: 'power', id: e.id, team: e.team, on: !!on});
    }
    if (n) { this.shipT = -9; this.visT = 0; } return n;
  }
  // for computer players: metal makers go off while energy is short and come back one after the other
  autoPower(team) {
    const T = this.teams[team]; if (this.t < (T.powT || 0)) return; T.powT = this.t + 2;
    const L = this.list.filter(e => e.alive && e.team === team && e.def.converter && e.built >= 1); if (!L.length) return;
    if (T.e < T.eMax * .15 || T.eSat < .9) this.setPower(L.filter(e => !e.off).map(e => e.id), false);
    else if (T.e > T.eMax * .45) { const q = L.find(e => e.off); if (q && (T.e > T.eMax * .8 || T.eIn - T.eOut > q.def.upkeep.e * .6)) this.setPower([q.id], true); }
  }
  idle(e) {
    const d = e.def; e.idleT += STEP; e.blocked = false;
    // idle builders repair and finish things close to them
    // (once it helps it goes on without a pause: play_land.js sets the idle time of a working aircraft back to 0)
    if (d.builder && (e.idleT > 1.5 || this.t - (e.helpAt ?? -9) < .5)) this.autoHelp(e, d.air ? 190 : 130);
    // idle fighting units chase a bit when shot at from out of range, then return
    else if (e.retal && !d.commander && this.t - e.lastHit < 3 && d.maxRange) { const a = this.get(e.retal); if (a && this.dist(e, a) < d.maxRange + 120 && a.def.domain !== 'air' && d.weapons.some(w => this.canHit(w, a.layer))) { if (!e.post) e.post = [e.x, e.z]; e.goal = this.dist(e, a) > d.fightRange * .85 ? [a.x, a.z] : null; } }
    else if (e.post && !d.air) { const p = e.post; e.post = null; if (Math.hypot(p[0] - e.x, p[1] - e.z) > 25) this.order([e.id], {type: 'fight', x: p[0], z: p[1]}); }
  }
  autoHelp(e, r) {
    let b = this.get(e.help); const reach = o => e.def.air ? r : e.def.buildRange + o.def.size * .6, need = o => o.built < 1 || o.upgrade || o.hp < o.def.hp * .97 || (o.def.factory && o.prod && this.dist(e, o) <= reach(o)); // aircraft fly over to a factory, they block no exit
    if (b && (!need(b) || this.dist(e, b) > r * 1.6)) b = null;
    if ((!b || (b.built >= 1 && !b.upgrade && b.prod)) && this.t > (e.helpT || 0)) { // helping a factory only lasts until something better turns up
      e.helpT = this.t + .8 + this.rnd() * .4; let bd = r * r;
      // a factory at work within reach gets help too, but nobody walks over and blocks its exit
      this.near(e.x, e.z, e.def.air ? r : e.def.buildRange + 30, o => { if (!b && o.team === e.team && o.def.factory && o.prod && o.built >= 1 && !e.orders.length && this.dist(e, o) <= reach(o)) b = o; });
      this.near(e.x, e.z, r, o => { const own = o.team === e.team; if ((own || this.ally(o.team, e.team) && (o.built >= 1 && !o.upgrade ? o.hp < o.def.hp * .97 : o.def.kind === 'building' && !this.teams[e.team].short)) && need(o) && o !== e && !(o.prod && !o.upgrade && o.hp >= o.def.hp * .97) && !(o.def.air && o.built >= 1 && o.down !== 1) && !(o.built < 1 && o.def.kind === 'unit')) { const q = (sq(o.x - e.x) + sq(o.z - e.z)) * (own ? 1 : 3); if (q < bd) { bd = q; b = o; } } }); // friends' damaged things, building sites and upgrades get a hand too, own work comes first
      e.help = b ? b.id : 0;
    }
    if (b) { if (e.stallT > 5) { e.help = 0; e.stallT = 0; e.helpT = this.t + 30; e.goal = null; return; } e.helpAt = this.t; this.workOn(e, b); }
  }
  // returns true when the current order was ended
  stalled(e, o, done) {
    const d = e.def; e.stallN = (e.stallN || 0) + 1; e.stallT = 2; e.path = null; e.pathFor = null;
    const near = o.x != null && Math.hypot(o.x - e.x, o.z - e.z) < (o.face != null && e.stallN < 4 ? 4 + d.size * .5 : 40 + d.size * 2); // in a formation everybody wants its own place
    if (o.exit || (near && /move|fight/.test(o.type))) { done(); e.stallN = 0; return true; }
    if (e.goal || true) { e.noChase = this.t + 6; }
    if (e.stallN > 3) {
      e.stallN = 0;
      if (o.type === 'patrol') { this.nextLeg(e, o); return false; }
      if (this.human(e.team) && /build|repair|reclaim/.test(o.type)) this.msg(e.team, `${d.label} cannot reach the ${o.type === 'build' ? 'building site' : 'target'}`, 'warn');
      done(); return true;
    }
    return false;
  }
  // does the hull stand on this ground (middle x, z, size w by d)?
  onSite(e, x, z, w, d, turn = false) { const B = this.bodyOf(e), s = Math.sin(e.yaw), c = Math.cos(e.yaw); if (turn) return Math.abs(e.x - x) < w / 2 + B.R + .4 && Math.abs(e.z - z) < d / 2 + B.R + .4; return Math.abs(e.x + s * B.m - x) < w / 2 + Math.abs(s) * B.l + Math.abs(c) * B.w + .4 && Math.abs(e.z + c * B.m - z) < d / 2 + Math.abs(c) * B.l + Math.abs(s) * B.w + .4; }
  // the closest open place beside such a site, or null
  outOf(e, x, z, w, d) {
    const L = this.navLayer(e.def), nav = this.nav, id = nav.area(L).id, at = (a, b) => id[nav.cj(b) * nav.n + nav.ci(a)], own = at(e.x, e.z), R = this.bodyOf(e).R + 2; let best = null, bs = 1e9;
    for (const s of [-1, 1]) for (const ax of [0, 1]) for (const k of [0, -.35, .35, -.7, .7]) {
      const h = (ax ? d : w) / 2 + R, c = clamp((ax ? e.x - x : e.z - z) + k * ((ax ? w : d) + R), -(ax ? w : d) / 2 - R, (ax ? w : d) / 2 + R), px = x + (ax ? c : s * h), pz = z + (ax ? s * h : c); if (!this.inBounds(px, pz, 8) || !at(px, pz) || own > 0 && at(px, pz) !== own) continue;
      let q = Math.hypot(px - e.x, pz - e.z); this.near(px, pz, R + 12, o => { if (o !== e && o.def.kind === 'unit' && !o.def.air && !o.goal && Math.hypot(o.x - px, o.z - pz) < R + this.bodyOf(o).R) q += 25; }); if (q < bs) { bs = q; best = [px, pz]; }
    }
    return best;
  }
  // what a builder has its tool on now: an entity, a wreck or a tree, or null
  workAt(e) { if (!e.def.builder) return null; const o = e.nanoOn ? e.nanoF ? this.features.get(e.nanoF) : this.get(e.nanoT) : e.work ? this.get(e.work) : null; return o && o !== e ? o : null; }
  workOn(e, t) {
    const r = e.def.buildRange + t.def.size * .6; if (this.dist(e, t) <= r) e.stallT = 0;
    if (this.dist(e, t) > r) { e.goal = [t.x, t.z]; return; }
    // a builder aircraft starts at once but flies in close while it works, so that its spray is short and steady
    // beside the job, low down; for something on a factory's line: beside the factory
    if (e.def.air) { e.lowT = this.t; const h = t.built < 1 && t.def.kind === 'unit' ? this.list.find(f => f.alive && f.prod === t.id) : null, R = (h || t).def.size * .55 + e.def.size * .5 + 6, q = this.dist(e, t); if (q > R + 4) e.goal = [t.x + (e.x - t.x) * R / q, t.z + (e.z - t.z) * R / q]; }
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
    // the same order given to several builders, or queued twice: it stands already
    { let f = false; this.near(o.x, o.z, 2, b => { if (!f && Math.abs(b.x - o.x) < 2 && Math.abs(b.z - o.z) < 2 && b.team === e.team && b.type === o.id && b.built >= 1 && !this.goingAway(b)) f = true; }); if (f) { done(); return; } }
    const r = d.buildRange + bd.size * .5;
    if (Math.hypot(o.x - e.x, o.z - e.z) > r) { e.goal = [o.x, o.z]; return; }
    e.stallT = 0;
    if (!this.canBuildType(e.team, o.id)) { if (this.human(e.team)) this.msg(e.team, `${bd.label} needs tech level ${bd.tier}`, 'warn'); done(); return; }
    // an unfinished frame of the same type right here? help it
    for (const b of this.list) if (b.alive && b.team === e.team && b.type === o.id && b.built < 1 && Math.abs(b.x - o.x) < 2 && Math.abs(b.z - o.z) < 2) { o.eid = b.id; return; }
    // something of ours is on its way out here: wait for it, or take it apart
    const old0 = this.list.find(b => b.alive && b.def.kind === 'building' && this.goingAway(b, e.team) && this.covers(b, o.x, o.z, bd, o.yaw || 0)); if (old0) { o.waited = true; if (old0.tear && !old0.doom) this.recycle(e, {target: old0.id}, STEP, () => {}); return; }
    this.wantY = o.py; this.dryOnly = !this.wetOk(e); const res = this.canPlace(e.team, o.id, o.x, o.z, o.yaw || 0); this.wantY = null; this.dryOnly = false; // py: the blocks of a planned group stand level
    // the site was taken in the meantime: use the nearest free one
    if (!res.ok && !bd.wall && !o.grid && !o.waited && (o.moved = (o.moved || 0) + 1) < 4) { const q = this.snapSpot(e.team, o.id, o.x, o.z, o.yaw || 0, null, 30, o); if (q.ok) { o.x = q.x; o.z = q.z; o.yaw = q.yaw ?? o.yaw; return; } }
    if (!res.ok) { if (this.human(e.team)) this.msg(e.team, `Can't build ${bd.label}: ${res.reason}`, 'warn'); done(); return; }
    // a site the other side began this very moment, before anyone could see it: only one of the two is built
    if (this.list.some(b => b.alive && b.def.kind === 'building' && b.team !== e.team && !b.def.mine && this.covers(b, res.x, res.z, bd, res.yaw ?? o.yaw ?? 0))) { if (this.human(e.team)) this.msg(e.team, `Can't build ${bd.label}: Another building stands here`, 'warn'); done(); return; }
    // nobody gets walled in or covered: the builder steps off its site first, then idle friends on it are asked to leave
    if (!bd.mine && !bd.under && !res.over && (o.out || 0) < 10) {
      const [w, dd] = this.fp({yaw: res.yaw ?? o.yaw ?? 0}, bd); let wait = false; if (!d.air && this.onSite(e, res.x, res.z, w, dd, true)) { if (!o.op || this.t > o.opT) { o.op = this.outOf(e, res.x, res.z, w, dd); o.opT = this.t + 2.5; } if (o.op) { e.goal = o.op; wait = true; } }
      this.near(res.x, res.z, Math.max(w, dd) * .75 + 20, u => { if (u === e || u.team !== e.team || u.def.kind !== 'unit' || u.def.air || u.built < 1 || u.leave || !this.onSite(u, res.x, res.z, w, dd)) return; if (!u.orders.length || u.work && u.orders[0].type !== 'build') { const p = this.outOf(u, res.x, res.z, w, dd); if (p) { u.orders.unshift({type: 'move', x: p[0], z: p[1], exit: true}); u.path = null; } } if ((o.out || 0) < 4) wait = true; });
      if (wait) { o.out = (o.out || 0) + STEP; return; }
    }
    if (res.over) { const old = this.get(res.over); if (!this.startUpgrade(res.over)) { done(); return; } o.type = 'repair'; o.target = old.id; return; }
    const b = this.spawn(e.team, o.id, res.x, res.z, 0); this.markBuilding(b, -1); b.yaw = res.yaw ?? o.yaw ?? 0; b.yieldF = res.yieldF;
    this.markBuilding(b, 1); this.wantY = o.py; this.level(b); this.wantY = null;
    o.eid = b.id; this.emit({k: 'start', id: b.id});
    if (bd.doomsday) this.msg(null, `Doomsday silo under construction by ${this.side(e.team)}`, 'alert');
    this.workOn(e, b);
  }
  // where a new unit of this kind leaves the factory: the gate, else the first open side, else the nearest open ground outside. null = walled in
  exitOf(f, d) {
    const L = this.navLayer(d), nav = this.nav, A = nav.area(L), [w, dd] = this.fp(f), at = (x, z) => A.id[nav.cj(z) * nav.n + nav.ci(x)], out = c => c > 0 && (A.size[c] >= 60 || (f.rally && at(f.rally.x, f.rally.z) === c)); let first = null;
    for (const k of [0, 1, 3, 2]) {
      const a = f.yaw + k * Math.PI / 2, sx = Math.sin(a), sz = Math.cos(a), half = (Math.abs(sx) > .7 ? w : dd) / 2;
      for (const q of d.sea ? [d.size * .55 + 2, d.size * .35 + 2, 5] : [d.size * .55 + 2]) {
        const x = f.x + sx * (half + q), z = f.z + sz * (half + q), c = at(x, z); first ||= {x, z}; if (!out(c)) continue; const b = d.size * .3; // room for the hull, and a way on from there
        if (at(x + sx * 7, z + sz * 7) !== c || (d.size > 6 && (at(x + sz * b, z - sx * b) !== c || at(x - sz * b, z + sx * b) !== c))) { if (!d.sea || k) continue; }
        return {x, z, yaw: a, sx, sz};
      }
    }
    const c = nav.search(nav.ci(first.x), nav.cj(first.z), 22, k => out(A.id[k])); if (!c) return null; const [x, z] = nav.center(c[0], c[1]), a = Math.atan2(x - f.x, z - f.z); return {x, z, yaw: a, sx: Math.sin(a), sz: Math.cos(a)};
  }
  factory(f) {
    if (f.prod) { const p = this.get(f.prod); if (!p) f.prod = null; else return; }
    if (!f.queue.length) return;
    const t = this.teams[f.team], id = f.queue[0], d = getDef(id, f.f);
    if (!d) { f.queue.shift(); return; }
    if (t.units >= this.unitCap) { f.capped = true; if (this.human(f.team) && this.t - (t.capT ?? -99) > 60) { t.capT = this.t; this.msg(f.team, `Unit limit reached (${t.units}/${this.unitCap}): factories wait until there is room`, 'warn'); } return; }
    f.capped = false;
    if (f.out) { const o = this.get(f.out); if (o?.leave && o.leave.f === f.id) return; f.out = 0; } // the assembly bay is still in use
    if (!d.air) {
      if (this.t < (f.exitT || 0)) return;
      if (!this.exitOf(f, d)) { f.exitT = this.t + 1; this.noExit(f); return; }
    }
    // units are assembled inside: they appear on the bay floor and only leave when they are finished
    f.queue.shift(); const p = this.bayOf(f, d), u = this.spawn(f.team, id, p.x, p.z, 0); t.units++; u.yaw = u.pyaw = f.yaw; u.y = u.py = d.sea ? (d.domain === 'sub' ? this.penY(f, u, p) : 0) : p.y; u.from = f.id; f.prod = u.id;
  }
  // a submarine is built on the floor of its yard, or on the ground where the sea is less deep
  penY(f, u, p) { return Math.min(-.6, Math.max(p.y, this.ground(p.x, p.z) + .2) - this.hullOf(u.type, u.f, u.def.size)[4]); }
  noExit(f) { if (this.human(f.team) && this.t - (f.blockMsg ?? -99) > 25) { f.blockMsg = this.t; this.msg(f.team, `${f.def.label}: no way out for new units`, 'warn'); } }
  // where a unit of this kind is assembled inside a factory: on the bay floor, clear of the rear wall (factory_bays.js)
  bayOf(f, d) { const b = baySpot(f.type, d?.size || 0), k = f.fit || 1, s = Math.sin(f.yaw), c = Math.cos(f.yaw); return {x: f.x + (b[0] * c + b[2] * s) * k, y: f.y + b[1] * k, z: f.z + (b[2] * c - b[0] * s) * k}; }
  // a finished unit starts to leave its factory. e.leave: {f: factory, q: point outside the door}; f.out = this unit until the bay is empty (doors open)
  depart(f, e) { const d = e.def, w = this.depth(f) / 2 + d.size * .55; e.leave = {f: f.id, x: e.x, z: e.z, y: e.y, h: e.y - f.y, q: d.air ? {x: f.x + Math.sin(f.yaw) * w, z: f.z + Math.cos(f.yaw) * w, sx: Math.sin(f.yaw), sz: Math.cos(f.yaw), yaw: f.yaw} : this.exitOf(f, d), t: this.t}; f.out = e.id; }
  // drive, walk, sail or roll out through the door. Nothing can hold a leaving unit up: it may cross its own factory and pushes parked friends aside
  leaving(e, dt) {
    const d = e.def, l = e.leave, f = this.get(l.f), L = this.navLayer(d), nav = this.nav, end = () => { if (f && f.out === e.id) f.out = 0; e.leave = null; e.airT = this.t; e.path = null; e.pathFor = null; e.hold = null; e.stallT = 0; };
    e.stallT = 0; e.goal = null; if (!f && (d.air || nav.okAt(L, e.x, e.z))) { end(); return false; } // the factory is gone
    if (!d.air && f && (!l.q || !nav.okAt(L, l.q.x, l.q.z)) && this.t > (l.again || 0)) { l.again = this.t + .5; l.q = this.exitOf(f, d); if (!l.q) this.noExit(f); }
    const q = l.q; let v = 0, wy = 0;
    if (q) {
      const dx = q.x - e.x, dz = q.z - e.z, h = Math.hypot(dx, dz), side = wrapA(Math.atan2(dx, dz) - e.yaw), out = Math.hypot(e.x - l.x, e.z - l.z);
      if (h < 1.5 || (h < 6 && Math.abs(side) > 1.4)) { end(); return false; }
      wy = clamp(side * 5, -d.turn, d.turn); v = Math.abs(side) > .5 ? 0 : d.air ? d.speed * .7 : d.speed * this.boosted(e); l.out = f ? out > this.depth(f) * .3 : true;
      if (!d.air && f && this.t > (l.ask || 0)) { l.ask = this.t + .7; // friends parked in front of the door make room
        this.near(q.x, q.z, d.size + 34, o => { if (o === e || o.def.kind !== 'unit' || o.def.air || o.built < 1 || o.leave || !this.ally(o.team, e.team) || o.orders.length || o.work || o.upgrade || Math.hypot(o.x - q.x, o.z - q.z) > (d.size + o.def.size) * .5 + 7) return; const k = (o.x - q.x) * q.sz - (o.z - q.z) * q.sx >= 0 ? 1 : -1, w = d.size * .5 + o.def.size + 14; this.order([o.id], {type: 'move', x: o.x + q.sx * 12 + q.sz * k * w, z: o.z + q.sz * 12 - q.sx * k * w, exit: true}); });
      }
    }
    e.w = (e.w || 0) + clamp(wy - (e.w || 0), -d.turn * 7 * dt, d.turn * 7 * dt); e.yaw = wrapA(e.yaw + e.w * dt); e.speedNow = Math.max(0, e.speedNow + clamp(v - e.speedNow, -d.speed * 2 * dt, d.speed * (d.air ? .6 : 1) * dt));
    e.x += Math.sin(e.yaw) * e.speedNow * dt; e.z += Math.cos(e.yaw) * e.speedNow * dt;
    const k = q ? clamp(Math.hypot(e.x - l.x, e.z - l.z) / (Math.hypot(q.x - l.x, q.z - l.z) || 1), 0, 1) : 0; // from the bay floor down to the ground or water outside
    if (d.air) { e.y = Math.max(l.y, this.surf(e.x, e.z) + 2 + d.size * .12 * k); e.vy = 0; e.layer = 'air'; }
    else { this.settleOn(e, dt); if (d.sea) e.y = l.y + ((d.domain === 'sub' ? this.diveY(e) : 0) - l.y) * k; else e.y = Math.max(e.y, e.y + l.h * (1 - k)); e.layer = this.layerOf(e); e.restK = null; }
    e.vx = (e.x - e.px) / dt; e.vz = (e.z - e.pz) / dt; return true;
  }
  // close enough to the place it was sent to? In a crowd the circle grows while the unit cannot get any closer
  arrived(e, x, z) {
    const d = e.def; if (d.air) return sq(e.x - x) + sq(e.z - z) < sq(Math.max(d.hover || d.builder ? d.size * .5 + 3 : d.size * 1.2 + 6, d.hover || d.builder ? 0 : d.speed * .75));
    const r = d.size * .35 + 2.5 + (e.crowd || 0), f = e.pathFor, p = e.pathEnd; if (sq(e.x - x) + sq(e.z - z) < r * r) return true;
    return !!(p && f && e.path && Math.abs(f[0] - x) + Math.abs(f[1] - z) < 1 && sq(e.x - p[0]) + sq(e.z - p[1]) < r * r); // the point itself cannot be reached: the end of the way counts
  }
  dist(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

  // ---------- movement ----------
  // Work off waiting route requests. The budget counts visited cells, not requests, so one step never gets long.
  paths() {
    const nav = this.nav, w0 = nav.work; let n = 0;
    while (this.pathQ.length && n++ < 60 && nav.work - w0 < 6000) {
      const e = this.pathQ.shift(); e.pathPending = false; if (!e.alive || !e.goal || e.def.air) continue;
      const d = e.def, L = this.navLayer(d), g = e.goal, o = e.orders[0], own = !!o && o.x === g[0] && o.z === g[1]; nav.limit = (e.pathTry || 0) < 20 ? 8000 : 1e9; // a shared way across a large map is spread over several steps
      const p = nav.path(L, e.x, e.z, g[0], g[1], this.margin(d), own && o.grp ? [o.gx, o.gz] : null); nav.limit = 1e9;
      if (nav.later) { e.pathTry = (e.pathTry || 0) + 1; e.pathPending = true; this.pathQ.unshift(e); break; } e.pathTry = 0;
      e.blocked = nav.partial; e.pathVer = nav.ver; e.pathFor = g.slice(); e.pathEnd = nav.end; e.best = 1e9;
      if ((!p || (nav.partial && nav.home < 40)) && !e.esc) this.escape(e, L);
      if (!p) { e.path = []; e.tail = 0; e.stuckGoal = (e.stuckGoal || 0) + 1; if (e.stuckGoal > 2 && !e.esc) { e.stuckGoal = 0; e.stallT = 9; e.stallN = 9; } continue; }
      e.stuckGoal = 0;
      if (!nav.clear(L, e.x, e.z, p[0][0], p[0][1])) { const c = nav.nearestOk(L, nav.ci(e.x), nav.cj(e.z), 4); if (c) p.unshift(nav.center(c[0], c[1])); } // a corner is in the way: start from the cell centre
      if (own && o.sd && p.length > 1) for (let i = 0, a = [e.x, e.z]; i < p.length - 1; a = p[i++]) { // side by side instead of single file through the same corner point
        const b = p[i], c = p[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l;
        for (const k of [1, .55, .25]) { const q = [b[0] + nx * o.sd * k, b[1] + nz * o.sd * k]; if (nav.clear(L, a[0], a[1], q[0], q[1], this.margin(d)) && nav.clear(L, q[0], q[1], c[0], c[1], this.margin(d))) { p[i] = q; break; } }
      }
      let t = 0; for (let i = 1; i < p.length; i++) t += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); e.path = p; e.tail = t;
    }
  }
  // built in on all sides by own buildings: squeeze out between them to the closest open ground
  escape(e, L) {
    const nav = this.nav, A = nav.area(L), own = A.id[nav.cj(e.z) * nav.n + nav.ci(e.x)], c = nav.search(nav.ci(e.x), nav.cj(e.z), 12, k => A.id[k] > 0 && A.id[k] !== own && A.size[A.id[k]] >= 60); if (!c) return;
    const [x, z] = nav.center(c[0], c[1]); let ok = true; this.near((x + e.x) / 2, (z + e.z) / 2, 60, o => { if (o.def.kind === 'building' && !this.ally(o.team, e.team) && Math.hypot(o.x - (x + e.x) / 2, o.z - (z + e.z) / 2) < 50) ok = false; });
    for (let i = 1; i < 12 && ok; i++) if (!nav.base[L][nav.cj(e.z + (z - e.z) * i / 12) * nav.n + nav.ci(e.x + (x - e.x) * i / 12)]) ok = false; // cliffs and water stay closed
    if (ok) e.esc = [x, z, this.t + 40];
  }
  // cells a hull keeps away from walls and shores where there is room: long ships need water to turn in
  margin(d) { return d.domain === 'sea' || d.domain === 'sub' ? Math.round(d.size * .35 / this.nav.cell) : d.size > 26 ? 2 : d.size > 11 ? 1 : 0; }
  // How a hull lies on the ground: height and tilt from points under all of it. box: [rear, front, left, right] of what touches the ground, lean: share
  // of the slope it follows, p: {pitch, roll} eased towards the ground by f. The tilt may lag a little, the height never does: the highest contact point carries.
  rest(x, z, yaw, box, p, f = 1, lean = 1, wet = false) {
    const W = this.w, low = wet ? 0 : -1e9, sn = Math.sin(yaw), cs = Math.cos(yaw), l = (box[1] - box[0]) / 2, w = (box[3] - box[2]) / 2, vc = box[0] + l, uc = box[2] + w, nv = Math.max(2, Math.ceil(l / 1.4)), nu = Math.max(1, Math.ceil(w / 1.4)); let sv = 0, su = 0, vv = 0, uu = 0, sh = 0;
    for (let i = -nv; i <= nv; i++) for (let j = -nu; j <= nu; j++) { const v = i / nv * l, u = j / nu * w, h = Math.max(low, W.height(x + sn * (v + vc) + cs * (u + uc), z + cs * (v + vc) - sn * (u + uc))); sh += h; sv += h * v; vv += v * v; su += h * u; uu += u * u; }
    p.pitch += (clamp(-Math.atan(sv / vv) * lean, -.8, .8) - p.pitch) * f; p.roll += (clamp(Math.atan(su / uu) * lean, -.7, .7) - p.roll) * f;
    const sp = Math.sin(p.pitch), cp = Math.cos(p.pitch), sr = Math.sin(p.roll), cr = Math.cos(p.roll), top = sh / ((2 * nv + 1) * (2 * nu + 1)) + vc * sp + 1 + l * .14 + (1 - lean) * (l * Math.abs(sv / vv) + w * Math.abs(su / uu)); let y = -1e9, wx = 0, wz = 0; // top: more than a step is a cliff wall, that does not lift the hull but pushes it back (p.hx, p.hz)
    for (let i = -nv; i <= nv; i++) for (let j = -nu; j <= nu; j++) { const e = (i === nv || i === -nv) && (j === nu || j === -nu) ? .9 : 1, v = vc + i / nv * l * e, u = uc + j / nu * w * e, a = u * cr, b = v * cp + u * sr * sp, h = Math.max(low, W.height(x + sn * b + cs * a, z + cs * b - sn * a)) - (u * sr * cp - v * sp); if (h > top) { const o = sn * b + cs * a, q = cs * b - sn * a, d = Math.hypot(o, q) || 1; wx -= o / d; wz -= q / d; y = Math.max(y, top); } else if (h > y) y = h; }
    { const d = Math.hypot(wx, wz) || 1; p.hx = wx / d * 3; p.hz = wz / d * 3; }
    return y - .1 - Math.min(0, box[4] || 0); // tracks and feet press into the soil a little
  }
  hullOf(type, f, size) { return HULL[f]?.[type] || [-size * .45, size * .45, -size * .28, size * .28, 0]; }
  // height and tilt of a unit where it stands now (units on the ground, hovering, afloat and diving)
  settleOn(e, dt) {
    const d = e.def, s = d.size; if (e.pitch === undefined) e.pitch = e.roll = 0; e.ppitch = e.pitch; e.proll = e.roll; const f = Math.min(1, dt * 9);
    if (d.domain === 'sea' || d.domain === 'sub') { // subs rise over shallow ground instead of ploughing through it
      e.pitch = e.roll = 0; if (d.domain === 'sea') { e.y = 0; return; } let top = -99; const sn = Math.sin(e.yaw), cs = Math.cos(e.yaw); const wd = this.hullOf(e.type, e.f, s)[3] * .7, ah = e.speedNow * .6; for (let i = -3; i <= 4; i++) for (const u of [-wd, 0, wd]) { const v = i < 4 ? i / 6 * s : s * .5 + ah; top = Math.max(top, this.ground(e.x + sn * v + cs * u, e.z + cs * v - sn * u)); }
      const want = e.surfT > 0 ? -.6 : Math.min(-.6, Math.max(this.diveY(e), top + .3 - this.hullOf(e.type, e.f, s)[4])); e.y += (want - e.y) * Math.min(1, dt * 2); return;
    }
    if (e.legs === undefined) e.legs = /bot|commander|titan|walker/.test(e.type); const key = e.x * 7919 + e.z * 104729 + e.yaw * 31; if (e.restK === key && Math.abs(e.restD || 0) < .002 && (Math.round(this.t / STEP) + e.id) % 10) return; e.restK = key; const p0 = e.pitch, r0 = e.roll;
    e.y = this.rest(e.x, e.z, e.yaw, this.hullOf(e.type, e.f, s), e, f, e.legs ? .55 : 1, d.domain === 'hover') + (d.domain === 'hover' ? .5 : 0); e.restD = Math.abs(e.pitch - p0) + Math.abs(e.roll - r0);
  }
  askPath(e) { if (!e.pathPending) { e.pathPending = true; this.pathQ.push(e); } }
  move(e, dt) {
    const d = e.def, way = Math.hypot(e.x - e.px, e.z - e.pz) / dt; e.px = e.x; e.pz = e.z; e.py = e.y; e.pyaw = e.yaw; // way: real speed of the last step, pushes included
    if (e.leave && this.leaving(e, dt)) return;
    const o0 = e.orders[0], slot = o0?.F ? this.march(e, o0, dt) : false; if (o0) e.face = o0.face;
    if (d.air) return this.fly(e, dt, slot);
    const nav = this.nav, L = this.navLayer(d), g = e.upgrade || e.launching || d.unfold && e.goal && (e.unf = Math.max(0, (e.unf || 0) - dt / d.unfold * 2)) > 0 ? null : e.goal, big = this.margin(d), sea = d.domain === 'sea' || d.domain === 'sub', acc = d.speed * (sea ? .5 : d.domain === 'hover' ? .8 : 1.2), dec = d.speed * (sea ? .8 : 1.6), top = d.speed * this.boosted(e) * (e.slow || 1); let ax, az, v = 0;
    if (e.esc) { if (this.t > e.esc[2] || Math.hypot(e.esc[0] - e.x, e.esc[1] - e.z) < 3) { e.esc = null; e.path = null; } else { ax = e.esc[0]; az = e.esc[1]; v = top * .6; e.stallT = 0; } }
    else if (g && slot && this.inPlace(e, slot, L, big)) { // its place in the formation is open: hold it
      const F = o0.F, sn = Math.sin(F.yaw), cs = Math.cos(F.yaw), dx = slot[0] - e.x, dz = slot[1] - e.z, along = dx * sn + dz * cs, lat = Math.abs(dx * cs - dz * sn), a = Math.max(0, -along) + 7 + d.size * .3 + e.speedNow * .6; e.path = null; e.pathFor = null; e.best = 1e9; e.crowd = 0;
      if (slot[2] > 30 && along > 0) { ax = slot[0] + sn * 5; az = slot[1] + cs * 5; v = top; } else { ax = slot[0] + sn * a; az = slot[1] + cs * a; v = clamp(F.sp + along * .7, Math.max(lat > 3 ? top * .35 : 0, along > -4 ? 0 : Math.max(F.sp * .5, F.v * .25)), top); } // whoever is ahead rolls on slowly until the body has come up
      if (slot[2] < 7 || (along < 0 && lat < 5) || !(slot[2] > (e.sb ?? 1e9) - .4)) { e.sb = slot[2] < 7 ? 1e9 : slot[2]; e.stallT = 0; } else { e.sb = Math.min(e.sb ?? 1e9, slot[2]); e.stallT += dt * .5; if (e.stallT > 4) { e.offT = this.t + 5; e.sb = 1e9; e.stallT = 0; } } v = Math.min(v, e.stallT > 1.5 ? 1e9 : e.front ?? 1e9);
    } else if (g) {
      const f = e.pathFor, tick = Math.round(this.t / STEP) + e.id;
      if (!e.path || !f || Math.abs(f[0] - g[0]) + Math.abs(f[1] - g[1]) > (e.orders[0]?.type === 'move' ? 1 : 6 + .12 * Math.hypot(g[0] - e.x, g[1] - e.z))) { if (f && Math.abs(f[0] - g[0]) + Math.abs(f[1] - g[1]) > 12) e.crowd = 0; this.askPath(e); }
      else if (e.pathVer !== nav.ver && tick % 6 === 0) { // something was built or fell: is the way still open?
        e.pathVer = nav.ver; let x = e.x, z = e.z, ok = !e.blocked; for (const p of e.path) { if (!ok) break; ok = nav.clear(L, x, z, p[0], p[1]); [x, z] = p; } if (!ok) this.askPath(e);
      }
      const P = e.path;
      if (P && P.length) {
        let q = P[0], h = Math.hypot(q[0] - e.x, q[1] - e.z); const la = d.size * .4 + 3 + e.speedNow * .55;
        while (P.length > 1) { // next corner as soon as it is in view; the turn starts early, so hulls drive a curve
          const n = P[1], past = (q[0] - e.x) * (n[0] - q[0]) + (q[1] - e.z) * (n[1] - q[1]) < 0; if (!(h < 1.5 || ((h < la || past || (h < 45 && tick % 4 === 0)) && nav.clear(L, e.x, e.z, n[0], n[1], h > la ? big : 0)))) break;
          e.tail -= Math.hypot(n[0] - q[0], n[1] - q[1]); P.shift(); q = P[0]; h = Math.hypot(q[0] - e.x, q[1] - e.z);
        }
        const rem = h + Math.max(0, P.length > 1 ? e.tail : 0), o = e.orders[0], own = o && o.x === g[0] && o.z === g[1]; [ax, az] = q;
        if (P.length > 1 && h < la) { const n = P[1], l = Math.hypot(n[0] - q[0], n[1] - q[1]) || 1, k = Math.min(1, (la - h) / l), x = q[0] + (n[0] - q[0]) * k, z = q[1] + (n[1] - q[1]) * k; if (nav.clear(L, e.x, e.z, x, z)) { ax = x; az = z; } }
        // progress watch: the way that is left must get shorter. Waiting in a queue counts less
        if (rem < e.best - 2.5) { if (e.stallN && e.best - rem > 1e6) e.best = rem; else { e.best = rem; e.stallT = 0; if ((e.gain = (e.gain || 0) + 1) > 6) { e.gain = 0; if (e.stallN) e.stallN--; } } } else e.stallT += e.front < 1e8 ? dt * .4 : dt;
        const cr = own && o.R ? o.face != null ? .01 : o.R : 0; if (rem < cr + d.size * 2 + 24) e.crowd = way < d.speed * .3 ? Math.min(cr ? cr === .01 ? 4 : cr + 14 : 22, (e.crowd || 0) + dt * (3 + d.size * .2)) : Math.max(0, (e.crowd || 0) - dt * 2);
        v = top;
        if (own && o.F && !o.F.done && o.F.path && !o.fin) { const ahead = o.F.rem - rem - 8; if (ahead > 0) v = Math.max(d.speed * .3, v + (o.F.sp - v) * Math.min(1, ahead / 25)); } // a detour around something: not faster than the body
        else if (own && o.grp && rem > o.R + 40) { // keep together: whoever is ahead of the middle of the group slows down to the pace of the slowest
          const G = o.grp; if (G.t !== this.t) { G.avg = G.c ? G.s / G.c : 0; G.s = G.c = 0; G.t = this.t; } G.s += rem; G.c++; const ahead = G.avg - rem - o.R * .5; if (G.avg && ahead > 0) v = Math.max(d.speed * .45, v + (G.v * .95 - v) * Math.min(1, ahead / 35));
        }
        v = Math.min(v, Math.sqrt(1.7 * dec * Math.max(.2, rem)), e.stallT > 2 ? 1e9 : e.front ?? 1e9);
      } else if (!P && e.speedNow > .5) { const h = Math.hypot(g[0] - e.x, g[1] - e.z) || 1, k = Math.min(1, 14 / h); if (nav.clear(L, e.x, e.z, e.x + (g[0] - e.x) * k, e.z + (g[1] - e.z) * k)) { ax = g[0]; az = g[1]; v = e.speedNow; } } // the route comes in a moment: roll on
    } else { e.crowd = 0; }
    let wy = 0;
    if (ax !== undefined) {
      let want = Math.atan2(ax - e.x, az - e.z); const h = Math.hypot(ax - e.x, az - e.z);
      if (e.avo) { const a = want + e.avo, l = d.size * .5 + 5; if (nav.okAt(L, e.x + Math.sin(a) * l, e.z + Math.cos(a) * l)) want = a; }
      const diff = wrapA(want - e.yaw), s = Math.abs(diff); wy = clamp(diff * 5, -d.turn, d.turn);
      // never faster than the hull can follow the curve; slow turn on the spot only when the point lies behind or a wall is in front
      if (s > .06) v = Math.min(v, Math.max(top * (s > 2 ? .12 : s > 1.2 ? .22 : .4), d.turn * Math.max(h, d.size * .5) / (2 * Math.sin(Math.min(s, 1.5708)))));
      if (s > .6 && e.wallT > this.t) v = 0;
    } else if (!g && (!d.turreted || e.face != null)) { const t = d.turreted ? null : e.spot || this.get(e.wt[d.mainW]), a = t ? Math.atan2(t.x - e.x, t.z - e.z) : e.face; if (a != null) { wy = clamp(wrapA(a - e.yaw) * 5, -d.turn, d.turn); if (!t && Math.abs(wrapA(a - e.yaw)) < .03) e.face = null; } } // a formation faces one way; hulls without a turret turn to face their target
    if (ax === undefined && !g && d.builder) { // at work the hull faces the job; robots only turn their legs when the upper body alone would have to twist far
      const o = this.workAt(e); if (o) { const a = wrapA(Math.atan2(o.x - e.x, o.z - e.z) - e.yaw), s = Math.abs(a), legs = e.legs && (d.armed || d.commander); if (s > (legs ? e.wkT ? .35 : .9 : e.wkT ? .03 : .15)) { e.wkT = true; wy = clamp(a * 5, -d.turn, d.turn); } else { e.wkT = false; wy = 0; } }
    }
    e.w = (e.w || 0) + clamp(wy - (e.w || 0), -d.turn * 7 * dt, d.turn * 7 * dt); if (Math.abs(e.w) > 1e-4) {
      const y0 = e.yaw; let w = e.w; if (sea && e.shk > -.4) { const k0 = this.aground(e, e.x, e.z); e.yaw = y0 + w * dt; const k = this.aground(e, e.x, e.z); if (k > (e.stallT > 2 ? 1.5 : .3) && k > k0 + .0005) w *= .1; } // bow or stern would swing onto the ground: wait until the shore has pushed the hull clear
      e.yaw = wrapA(y0 + w * dt);
    } else e.w = 0;
    e.speedNow = Math.max(0, e.speedNow + clamp(v - e.speedNow, -dec * dt, acc * dt * (e.boostT > this.t ? 1.5 : 1)));
    this.applyMove(e, dt);
  }
  // Can it drive straight to its place in the formation (looked up every third step)? In a narrow pass the places move towards the middle and
  // the outer ones fall in behind (e.sq 1 open .. 0 single file), afterwards they open again. If nothing helps it takes the common way for a moment.
  // Whoever only rolls against a wall takes the common way too.
  inPlace(e, s, L, big) {
    if (this.t < (e.offT || 0)) return false; if (this.t < (e.wallT || 0) && s[2] > 4) { e.held = false; e.offT = this.t + 3; return false; } if ((this.tick + e.id) % 3 && e.path == null && e.held) return true; const o = e.orders[0], F = o.F, q0 = e.sq ?? 1; e.held = false;
    for (const k of [1, .7, .4, .15]) { if (k > q0 && this.t < (e.sqT || 0)) continue; const p = this.squeezed(F, o, k); if (!this.nav.clear(L, e.x, e.z, p[0], p[1], big)) continue; if (k < q0) e.sqT = this.t + 2; else if (k > q0) e.sqT = this.t + .5; e.sq = k; e.held = true; s[0] = p[0]; s[1] = p[1]; s[2] = Math.hypot(p[0] - e.x, p[1] - e.z); break; }
    if (!e.held) e.offT = this.t + 2.5; return e.held;
  }
  squeezed(F, o, k) { return placeAt(F.x, F.z, F.yaw, o.fu * k, o.ff - Math.abs(o.fu) * (1 - k)); }
  applyMove(e, dt) {
    const d = e.def, L = this.navLayer(d), s = e.speedNow, nav = this.nav, can = e.esc ? (x, z) => nav.base[L][nav.cj(z) * nav.n + nav.ci(x)] === 1 : (x, z) => nav.okAt(L, x, z);
    if (!can(e.x, e.z)) { // a building went up here: drive to the nearest open ground, at walking pace
      const A = nav.area(L), i = nav.ci(e.x), j = nav.cj(e.z), c = nav.search(i, j, 7, k => A.id[k] > 0 && A.size[A.id[k]] >= 40) || nav.nearestOk(L, i, j, 12); e.path = null;
      if (c) { const [x, z] = nav.center(c[0], c[1]), h = Math.hypot(x - e.x, z - e.z) || 1, k = Math.min(h, Math.max(7, d.speed) * dt); e.x += (x - e.x) / h * k; e.z += (z - e.z) / h * k; }
    } else if (s > .01) {
      let nx = e.x + Math.sin(e.yaw) * s * dt, nz = e.z + Math.cos(e.yaw) * s * dt;
      if (d.sea && e.shk > -.4 && !e.esc) { const k = this.aground(e, nx, nz); if (k > (e.stallT > 2 ? 1.5 : .3) && k > this.aground(e, e.x, e.z) + .001) { e.speedNow = Math.max(d.speed * .12, s - d.speed * 1.6 * dt); nx = e.x + (nx - e.x) * .25; nz = e.z + (nz - e.z) * .25; } } // the bow is about to touch the ground: slow, while the hull turns away
      if (can(nx, nz)) { e.x = nx; e.z = nz; e.stuck = 0; }
      else { e.wallT = this.t + .3; if (can(nx, e.z) && Math.abs(nx - e.x) > .002) e.x = nx; else if (can(e.x, nz) && Math.abs(nz - e.z) > .002) e.z = nz; else e.speedNow *= .7; if ((e.stuck = (e.stuck || 0) + dt) > .8) { e.pathFor = null; e.stuck = 0; } }
    }
    this.settleOn(e, dt);
    e.layer = this.layerOf(e); e.vx = (e.x - e.px) / dt; e.vz = (e.z - e.pz) / dt;
  }
  // aircraft climb over tall buildings: the highest roof under the way ahead (looked up every fourth step)
  roofAhead(e) {
    const d = e.def, sn = Math.sin(e.yaw), cs = Math.cos(e.yaw), L = Math.max(d.speed * 1.5, d.size); let top = -1e9;
    this.near(e.x + sn * L / 2, e.z + cs * L / 2, L / 2 + d.size / 2 + 45, o => {
      const h = o.def.kind === 'building' && o.built > .1 && ROOF[o.f]?.[o.type]; if (!h || o.y + h * (o.fit || 1) <= top) return;
      const [w, dd] = this.fp(o), dx = o.x - e.x, dz = o.z - e.z, a = clamp(dx * sn + dz * cs, -d.size / 2, L), qx = Math.abs(dx - sn * a) - w / 2, qz = Math.abs(dz - cs * a) - dd / 2;
      if (Math.max(qx, qz) < d.size * .5 + 1) top = o.y + h * (o.fit || 1);
    }); return top;
  }
  // bombers fly to where a moving target will be when the bombs land, not to where it is now
  bombLead(e, t) { const w = e.def.weapons[e.def.mainW]; if (w?.type !== 'bomb' || !(t.vx || t.vz)) return [t.x, t.z]; const T = Math.min(5, this.dist(e, t) / Math.max(10, e.speedNow)), W = this.w; return [clamp(t.x + t.vx * T, W.x0 + 5, W.x0 + W.size - 5), clamp(t.z + t.vz * T, W.z0 + 5, W.z0 + W.size - 5)]; }
  fly(e, dt, slot = false) {
    const d = e.def, hover = d.hover || d.builder;
    if (lander(this, e, dt)) return; let g = e.goal; if (slot && !e.orders[0]?.F) slot = false; // lander() may have put a repair stop first
    if (e.runOut > 0) { // after an attack pass: fly straight on, then come round again
      e.runOut -= dt; g = [e.x + Math.sin(e.yaw) * 200, e.z + Math.cos(e.yaw) * 200];
      const W = this.w, m = 40; if (g[0] < W.x0 + m || g[0] > W.x0 + W.size - m || g[1] < W.z0 + m || g[1] > W.z0 + W.size - m) if (e.x < W.x0 + m || e.x > W.x0 + W.size - m || e.z < W.z0 + m || e.z > W.z0 + W.size - m) { e.runOut = 0; g = [W.x0 + W.size / 2, W.z0 + W.size / 2]; }
    } else if (slot) { // its place in the flight, aimed at some way ahead so that all fly the same line
      const F = e.orders[0].F, a = hover ? 6 + d.speed * .5 : 30 + d.speed * 1.1, sn = Math.sin(F.yaw), cs = Math.cos(F.yaw); g = [slot[0] + sn * a, slot[1] + cs * a]; e.hold = null;
    } else if (!g) {
      if (!hover) { // circle around the hold point, always the same way round, on a circle the aircraft can really fly
        if (!e.hold) e.hold = [e.x, e.z]; const R = Math.max(45, d.speed / d.turn * 1.4), W = this.w, m = Math.min(R + d.size + 8, W.size * .4); e.hold[0] = clamp(e.hold[0], W.x0 + m, W.x0 + W.size - m); e.hold[1] = clamp(e.hold[1], W.z0 + m, W.z0 + W.size - m); // the whole circle stays on the map
       
        e.orbit = Math.atan2(e.x - e.hold[0], e.z - e.hold[1]) + .7; g = [e.hold[0] + Math.sin(e.orbit) * R, e.hold[1] + Math.cos(e.orbit) * R];
      }
    } else {
      e.hold = [g[0], g[1]];
      if (!hover && d.armed && Math.hypot(g[0] - e.x, g[1] - e.z) < 30 && e.orders[0]?.type !== 'move') e.runOut = d.weapons[d.mainW].type === 'bomb' ? (e.bomb ? 0 : 1.3 + 2 / d.turn) : 1.6;
      else if (!hover && d.armed && !e.bomb && e.engage) { // a target inside the turning circle can never be lined up: gain distance first
        const R = d.speed / d.turn, dx = g[0] - e.x, dz = g[1] - e.z, h = Math.hypot(dx, dz), off = Math.abs(wrapA(Math.atan2(dx, dz) - e.yaw)); if (off > .6 && h < 2 * R * Math.sin(Math.min(off, 1.57)) + 6) e.runOut = clamp((2.4 * R - h) / d.speed, .4, 2.6); }
      if (e.hang > 8 && !e.bomb) { const dx = g[0] - e.x, dz = g[1] - e.z, a = Math.atan2(dx, dz) + (e.id % 2 ? 1 : -1) * Math.min(1.4, e.hang / 70), h = Math.max(120, Math.hypot(dx, dz)), W = this.w; g = [clamp(e.x + Math.sin(a) * h, W.x0 + 30, W.x0 + W.size - 30), clamp(e.z + Math.cos(a) * h, W.z0 + 30, W.z0 + W.size - 30)]; } // not its turn yet
    }
    let wy = 0, sp = 0; const rate = d.turn * (hover ? 1.5 : 1);
    if (g) {
      const h = Math.hypot(g[0] - e.x, g[1] - e.z), dy = wrapA(Math.atan2(g[0] - e.x, g[1] - e.z) - e.yaw); wy = hover && h < 2 ? 0 : clamp(dy * 4, -rate, rate); sp = d.speed * this.boosted(e);
      if (hover) sp = Math.min(sp, Math.sqrt(1.5 * d.speed * h)) * (Math.abs(dy) > 1 ? .3 : 1); else if (Math.abs(dy) > 1.2 && !(e.runOut > 0)) sp *= .75; // tighter turns
      if (slot) { const F = e.orders[0].F, along = (slot[0] - e.x) * Math.sin(F.yaw) + (slot[1] - e.z) * Math.cos(F.yaw); sp = Math.min(sp, Math.max(hover ? d.speed * .15 : d.speed * .55, F.sp + along * .6)); } else if (e.hang > 8) sp *= .7;
    } else { const t = e.spot || this.get(e.wt[d.mainW]) || this.workAt(e); if (t && (!d.turreted || d.builder)) wy = clamp(wrapA(Math.atan2(t.x - e.x, t.z - e.z) - e.yaw) * 4, -rate, rate); }
    if (e.bomb) wy = 0; e.w = (e.w || 0) + clamp(wy - (e.w || 0), -rate * 5 * dt, rate * 5 * dt); e.yaw = wrapA(e.yaw + e.w * dt); e.bank = clamp(e.w / d.turn * .9, -1, 1); // the bank follows the real turn
    e.speedNow = Math.max(0, e.speedNow + clamp(sp - e.speedNow, -d.speed * dt * (hover ? 1 : 1.5), d.speed * dt)); if (!hover) e.speedNow = Math.max(e.speedNow, d.speed * .55);
    // aircraft keep their distance: hovering ones drift apart, winged ones only shift a little
    if ((Math.round(this.t / STEP) + e.id) % 4 === 0) { let px = 0, pz = 0; this.near(e.x, e.z, d.size + 20, o => { if (o === e || !o.def.air || o.built < 1 || o.leave) return; let dx = e.x - o.x, dz = e.z - o.z, q = Math.hypot(dx, dz); const r = (d.size + o.def.size) * .5; if (q >= r) return; if (q < .05) { dx = Math.sin(e.id); dz = Math.cos(e.id); q = 1; } const k = Math.min(1, (r - q) / r * 2) * (hover ? 7 : 5) / q; px += dx * k; pz += dz * k; }); const l = Math.hypot(px, pz), c = l > 8 ? 8 / l : 1; e.tx = px * c; e.tz = pz * c; }
    const k = Math.min(1, dt * 4); e.sx = (e.sx || 0) + ((e.tx || 0) - (e.sx || 0)) * k; e.sz = (e.sz || 0) + ((e.tz || 0) - (e.sz || 0)) * k;
    const W = this.w; e.x = clamp(e.x + (Math.sin(e.yaw) * e.speedNow + e.sx) * dt, W.x0 + 5, W.x0 + W.size - 5); e.z = clamp(e.z + (Math.cos(e.yaw) * e.speedNow + e.sz) * dt, W.z0 + 5, W.z0 + W.size - 5);
    // look ahead so aircraft climb before a ridge instead of clipping it; the climb rate itself eases
    { const sn = Math.sin(e.yaw), cs = Math.cos(e.yaw), r = d.size * .5, q = Math.max(d.speed * .9, r); let now = this.surf(e.x, e.z), top; for (const [v, u] of [[r, 0], [-r, 0], [0, r], [0, -r], [r * .5, r * .5], [r * .5, -r * .5]]) now = Math.max(now, this.surf(e.x + sn * v + cs * u, e.z + cs * v - sn * u));
      top = now; for (const k of [.5, 1, 1.5]) for (const u of [0, r * .6, -r * .6]) top = Math.max(top, this.surf(e.x + sn * q * k + cs * u, e.z + cs * q * k - sn * u));
      if ((Math.round(this.t / STEP) + e.id) % 4 === 0) e.roof = this.roofAhead(e);
      const work_ = d.builder && this.t - (e.lowT ?? -9) < 4 && e.speedNow < d.speed * .6, cruise = Math.max(top + (work_ ? Math.min(d.alt, 9 + d.size * .25) : d.alt) + (hover || slot ? 0 : (e.id * 3 % 5 - 2) * d.size * .25), (e.roof ?? -1e9) + d.size * .2 + 4); // winged aircraft spread over five heights
      e.vy = clamp((e.vy || 0) + ((cruise - e.y) * 5 - (e.vy || 0) * 4.2) * dt, -26, 45); const low = now + d.size * .15 + 2; e.y += e.vy * dt; if (e.y < low && !(this.t - (e.airT ?? -9) < 3)) e.y += Math.min(low - e.y, 40 * dt); }
    e.layer = 'air'; e.vx = (e.x - e.px) / dt; e.vz = (e.z - e.pz) / dt;
  }
  // Traffic: look ahead (e.avo steers around others, e.front follows the one in front) and ease overlapping hulls apart with a limited speed.
  separate(dt) {
    const nav = this.nav, tick = Math.round(this.t / STEP);
    for (const e of this.listU) {
      if (!e.alive || e.built < 1 || e.def.air || e.leave) continue;
      const d = e.def, r = d.size * .45, L = this.navLayer(d), going = !!e.goal && !e.upgrade, eSub = e.layer === 'sub', sn = Math.sin(e.yaw), cs = Math.cos(e.yaw), look = r + 5 + e.speedNow * .9, jam = going && e.stallT > 1.5, B = this.bodyOf(e), far = B.R * B.z; let px = 0, pz = 0, avo = 0, front = 1e9;
      this.near(e.x, e.z, Math.max(look, far) + (d.sea ? 34 : 24), o => {
        if (o === e || o.def.kind !== 'unit' || (o.def.air && (o.down !== 1 || o.dock?.host || o.layer !== e.layer)) || (o.layer === 'sub') !== eSub || o.built < 1 || (o.leave && !o.leave.out)) return; // units in a factory bay do not count
        let dx = e.x - o.x, dz = e.z - o.z; const ro = o.def.size * .45, rr = r + ro, C = this.bodyOf(o), R = Math.max(rr, look + ro, far + C.R * C.z + .5), dd = dx * dx + dz * dz; if (dd > R * R) return;
        let q = Math.sqrt(dd); if (q < .05) { dx = Math.sin(e.id * 2.4); dz = Math.cos(e.id * 2.4); q = 1; } const og = !!o.goal && !o.upgrade, mate = o.team === e.team || this.ally(o.team, e.team), os = o.def.size;
        // whole hulls keep clear of each other, not circles, so long ones may lie side by side. At rest there is room for the larger picture seen from high up; on the move they pass closer
        const rest = !going && !og, hard = rest && e.engage ? this.cross(e, 1.1, o, 1.1) : 9, pen = this.cross(e, rest ? B.z : jam ? 1 : 1.1, o, rest ? C.z : jam ? 1 : 1.1);
        if (pen > .12) { // small ones give way to large ones, parked ones to those that drive; in a jam friends squeeze past each other
          const k = os / (os + d.size) * 2 * (going && !og && mate ? .35 : !going && og && mate ? 1.4 : 1) * (jam && mate ? .3 : 1) * (e.nanoOn && mate ? .6 : 1), sp = Math.min(9, pen * 3.2, hard * 3.2 + .4) * k; /* a firing line opens up slowly */ let nx = this.pn[0], nz = this.pn[1]; if (Math.abs(nx * dx + nz * dz) < .05 * q) { const g = e.id > o.id ? .5 : -.5; nx += nz * g; nz -= nx * g; } px += nx * sp; pz += nz * sp;
        }
        if (!going || jam) return; const fx = -(dx * sn + dz * cs), lat = dz * sn - dx * cs, w = rr * .95 + .4; if (fx <= 0) return;
        if (og && mate && d.size >= 16 && os >= 16 && Math.cos(o.yaw - e.yaw) > -.6 && this.cross(e, 1.2, o, 1.2) > .3) { const of = dx * Math.sin(o.yaw) + dz * Math.cos(o.yaw); if (of <= 0 || fx > of + .5 || (fx > of - .5 && e.id > o.id)) front = Math.min(front, d.speed * (pen > 1 ? .04 : .35)); } // giants cross one after the other instead of through each other
        if (Math.abs(lat) >= w) return; // not in front
        const on = o.speedNow * Math.cos(o.yaw - e.yaw), k = (1 - Math.abs(lat) / w * .6) * Math.max(0, 1 - Math.max(0, fx - rr) / (look - r));
        if (!og && o.speedNow < .5) avo += (lat > 0 ? -1 : 1) * k; else if (on < -.15 * o.def.speed) avo += k; // parked: the shorter side; oncoming: everybody keeps to the same side
        else { if (on < e.speedNow + .5 && (e.id > o.id || dx * Math.sin(o.yaw) + dz * Math.cos(o.yaw) < Math.abs(dz * Math.sin(o.yaw) - dx * Math.cos(o.yaw)))) front = Math.min(front, Math.max(on, 0) + Math.max(0, fx - rr) * 1.1 + d.speed * .12); if (on < d.speed * .6) avo += (lat > 0 ? -.5 : .5) * k; }
      }, this.hashU);
      e.front = front > 1e8 ? e.front < 1e8 && (e.frN = (e.frN || 0) + 1) < 8 ? Math.min(d.speed * 1.2, e.front + d.speed * .06) : 1e9 : (e.frN = 0, e.front < 1e8 ? e.front + (front - e.front) * (front < e.front ? .5 : .15) : front); avo = clamp(avo, -1, 1) * (nav.tight[L][nav.cj(e.z) * nav.n + nav.ci(e.x)] === 2 ? .4 : .95); e.avo = (e.avo || 0) + (avo - (e.avo || 0)) * Math.min(1, dt * 3); if (Math.abs(e.avo) < .01) e.avo = 0;
      // stay out of building walls (hull radius, not just the centre)
      const cell = nav.cj(e.z) * nav.n + nav.ci(e.x); if (!eSub && !e.esc && (!going || nav.tight[L][cell] || d.size > 16)) { if ((tick + e.id) % 2 === 0) { let wx = 0, wz = 0; const ex = going ? d.size * .3 : Math.max(d.size * .3, Math.abs(sn) * B.l + Math.abs(cs) * B.w + .5), ez = going ? ex : Math.max(d.size * .3, Math.abs(cs) * B.l + Math.abs(sn) * B.w + .5), cx = going ? 0 : sn * B.m, cz = going ? 0 : cs * B.m; this.near(e.x, e.z, r + 26, o => { // standing: the whole hull stays out
        if (o.def.kind !== 'building' || o.def.mine || o.def.under || o.wet !== (e.layer === 'sea') && o.def.placement !== 'shore') return;
        const [w, dd] = this.fp(o), bx = e.x + cx - o.x, bz = e.z + cz - o.z, ox = w / 2 + ex - Math.abs(bx), oz = dd / 2 + ez - Math.abs(bz); if (ox <= 0 || oz <= 0) return;
        const st = Math.min(6, Math.min(ox, oz) * 3), wp = going && e.path?.[0], al = Math.min(2, d.speed * .25), along = (c, half, to) => !wp ? 0 : (Math.abs(to) > half + d.size * .5 ? Math.sign(to) : Math.sign(c || 1)) * al; // out, and along the wall towards the next waypoint
        if (ox < oz) { wx += Math.sign(bx || 1) * st; wz += along(bz, dd / 2, wp ? wp[1] - o.z : 0); } else { wz += Math.sign(bz || 1) * st; wx += along(bx, w / 2, wp ? wp[0] - o.x : 0); }
      }, this.hashB); e.wx = wx; e.wz = wz; } px += e.wx || 0; pz += e.wz || 0; } else e.wx = e.wz = 0;
      if (e.hx && !d.sea) { let hx = e.hx, hz = e.hz; if (going) { const m = Math.min(1, d.speed * (jam ? .2 : .9) / 3), b = Math.min(0, hx * sn + hz * cs) * .6; hx = (hx - sn * b) * m; hz = (hz - cs * b) * m; } px += hx; pz += hz; } // never stronger than the drive, or slow giants stand still in front of a cliff
      if (d.sea) { // bow, stern and sides keep to water deep enough for the keel
        if ((tick + e.id) % 3 === 0) { const need = this.hullOf(e.type, e.f, d.size)[4] - (d.domain === 'sub' ? 1.6 : .5), h = d.size * .5, w = Math.max(d.size * .16, this.hullOf(e.type, e.f, d.size)[3] * .8); let wx = 0, wz = 0, deep = -9; for (const [v, u] of keelPts(h, w)) { const ox = sn * v + cs * u, oz = cs * v - sn * u, k = Math.min(1, (this.ground(e.x + ox, e.z + oz) - need) * .4); deep = Math.max(deep, k); if (k > 0) { const q = Math.hypot(ox, oz); wx -= ox / q * k * 5; wz -= oz / q * k * 5; } } e.shx = wx; e.shz = wz; e.shk = deep; } px += e.shx || 0; pz += e.shz || 0; }
      const cap = Math.max(2.5, Math.min(7, d.speed * .7)), l = Math.hypot(px, pz), c = l > cap ? cap / l : 1, k = Math.min(1, dt * 8); e.sx = (e.sx || 0) + (px * c - (e.sx || 0)) * k; e.sz = (e.sz || 0) + (pz * c - (e.sz || 0)) * k;
      if (Math.abs(e.sx) + Math.abs(e.sz) < .06) { e.sx = e.sz = 0; continue; } const nx = e.x + e.sx * dt, nz = e.z + e.sz * dt;
      if (d.sea && e.shk > -.4) { // a crowd never shoves a ship up the beach
        const k0 = this.aground(e, e.x, e.z); if (this.aground(e, nx, nz) > Math.max(.1, k0 + .002)) { const l2 = Math.hypot(e.shx, e.shz), dot = l2 ? (e.sx * e.shx + e.sz * e.shz) / l2 : 0; if (l2 && dot < 0) { e.sx -= e.shx / l2 * dot; e.sz -= e.shz / l2 * dot; } if (this.aground(e, e.x + e.sx * dt, e.z + e.sz * dt) > Math.max(.1, k0 + .002)) { e.sx = e.shx * .4; e.sz = e.shz * .4; } if (nav.okAt(L, e.x + e.sx * dt, e.z + e.sz * dt)) { e.x += e.sx * dt; e.z += e.sz * dt; } continue; }
      }
      if (nav.okAt(L, nx, nz)) { e.x = nx; e.z = nz; } else if (nav.okAt(L, nx, e.z)) { e.x = nx; e.sz = 0; } else if (nav.okAt(L, e.x, nz)) { e.z = nz; e.sx = 0; } else e.sx = e.sz = 0;
    }
  }
  // cruising depth of a submarine: tower and guns just below the surface
  diveY(e) { return -Math.max(3.5, (this.hullOf(e.type, e.f, e.def.size)[5] || 0) + .4); }
  // The room a unit takes: {m: middle of the hull before its centre, l, w: half length and width, z: how much larger it is drawn from high up (zw in play_render.js), r: radius of its place in a group}
  bodyOf(e) { return this.bodyD(e.def, e.type, e.f); }
  bodyD(d, type, f) {
    if (d.bd) return d.bd; const s = d.size, b = BODY[f]?.[type] || [-s * .5, s * .5, s * .28], l = (b[1] - b[0]) / 2, w = b[2], z = 1 + (.048 * ((d.tier || 1) - 1) + .32) * (d.air || d.sea ? 1 : clamp((26 - s) / 14, 0, 1));
    return d.bd = {m: (b[0] + b[1]) / 2, l, w, z, r: d.air ? s * .5 + .8 : Math.max(s * .5 + .8, Math.hypot(l, w * .6) * z + .4), R: Math.hypot(l, w) + Math.abs(b[0] + b[1]) / 2};
  }
  // How deep two hulls, drawn ka and kb times as large, cut into each other: this.pn = the direction in which a leaves by the shortest way. 0: they are clear
  cross(a, ka, b, kb) {
    const A = this.bodyOf(a), B = this.bodyOf(b), sa = Math.sin(a.yaw), ca = Math.cos(a.yaw), sb = Math.sin(b.yaw), cb = Math.cos(b.yaw), dx = a.x + sa * A.m * ka - b.x - sb * B.m * kb, dz = a.z + ca * A.m * ka - b.z - cb * B.m * kb, al = A.l * ka, aw = A.w * ka, bl = B.l * kb, bw = B.w * kb, c = Math.abs(ca * cb + sa * sb), s = Math.abs(sa * cb - ca * sb), N = this.pn ||= [0, 0]; let best = 1e9;
    for (let i = 0; i < 4; i++) { const ux = i === 0 ? sa : i === 1 ? ca : i === 2 ? sb : cb, uz = i === 0 ? ca : i === 1 ? -sa : i === 2 ? cb : -sb, q = dx * ux + dz * uz, p = (i === 0 ? al + bl * c + bw * s : i === 1 ? aw + bl * s + bw * c : i === 2 ? bl + al * c + aw * s : bw + al * s + aw * c) - Math.abs(q); if (p <= 0) return 0; if (p < best) { best = p; const g = q < 0 ? -1 : 1; N[0] = ux * g; N[1] = uz * g; } }
    return best;
  }
  // half the length of a ship's hull seen along the direction (x, z)
  shipR(e, x, z) { const s = Math.sin(e.yaw), c = Math.cos(e.yaw), h = this.hullOf(e.type, e.f, e.def.size), a = Math.abs(x * s + z * c), b = Math.abs(x * c - z * s); return a * e.def.size * .5 + b * Math.max(e.def.size * .12, h[3]); }
  // how far the keel would be in the sea floor at (x, z), in metres (0.5 m of water under the keel are kept)
  aground(e, x, z) { const d = e.def, need = this.hullOf(e.type, e.f, d.size)[4] - (d.domain === 'sub' ? 1.6 : .5), sn = Math.sin(e.yaw), cs = Math.cos(e.yaw), h = d.size * .5, w = Math.max(d.size * .16, this.hullOf(e.type, e.f, d.size)[3] * .8); let m = -99; for (const [v, u] of keelPts(h, w)) m = Math.max(m, this.ground(x + sn * v + cs * u, z + cs * v - sn * u) - need); return m; }
  insideBuilding(e) { if (e.leave || e.def.air || e.layer === 'sub') return false; let f = false; this.near(e.x, e.z, 24, o => { if (o.def.kind !== 'building' || o.def.mine || o.def.under || o.wet !== (e.layer === 'sea')) return; const [w, d] = this.fp(o); if (Math.abs(e.x - o.x) < w / 2 - .5 && Math.abs(e.z - o.z) < d / 2 - .5) f = true; }); return f; }

  // ---------- vision ----------
  updateVision() {
    const N = this.fogN, C = this.fogCell, x0 = this.w.x0, z0 = this.w.z0;
    for (const {t: [t]} of this.sides) for (const k of ['vis', 'radar', 'sonar', 'jam', 'ping', 'radarLo', 'sonarLo', 'radarNear', 'sonarNear']) t[k].fill(0); for (const t of this.teams) t.fullRadar = t.fullSonar = false;
    const stamp = (arr, x, z, r) => {
      const ci = Math.floor((x - x0) / C), cj = Math.floor((z - z0) / C), R = Math.ceil(r / C), R2 = sq(r / C);
      for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) {
        const dj = j - cj, w = Math.floor(Math.sqrt(Math.max(0, R2 - dj * dj)));
        const a = Math.max(0, ci - w), b = Math.min(N - 1, ci + w); if (a <= b) arr.fill(1, j * N + a, j * N + b + 1);
      }
    };
    const lows = this.teams.map(t => { let k = 0; for (const o of this.teams) if (o.side !== t.side) k = Math.max(k, this.perks[o.i].work_signature?.detectMult || 0); return k; }); // reach against units with a low signature
    for (const e of this.list) {
      if (!e.alive || e.built < 1) continue; const t = this.teams[e.team], d = e.def, low = lows[e.team];
      stamp(t.vis, e.x, e.z, d.sight);
      if (!this.powered(e)) continue; // switched off
      if (t.eSat < .05 && d.upkeep.e && (d.radar || d.sonar || d.jam)) continue; // sensors go dark in a blackout
      if (d.jam) { let k = 1; for (const o of this.list) if (o.alive && o.def.counterJam && !this.ally(o.team, e.team) && o.built >= 1 && this.powered(o) && this.dist(e, o) < o.def.radar) k = 1 - o.def.counterJam; stamp(t.jam, e.x, e.z, d.jam * k); }
      if (d.sweep && satLink(this, e)) for (let k = 0; k < satCount(e); k++) { const a = satAt(this, e, k); if (a.mode === 'stare') { stamp(t.vis, a.tx, a.tz, a.r); stamp(t.ping, a.tx, a.tz, a.r); } else if (a.over) this.stampStrip(t.vis, a.x, a.z, a.line, d.sweep); }
      if (d.radar) { if (d.radar > this.w.size * 1.5) t.fullRadar = true; else { stamp(t.radar, e.x, e.z, d.radar); stamp(t.radarNear, e.x, e.z, d.radar * .5); if (low) stamp(t.radarLo, e.x, e.z, d.radar * low); } }
      if (d.reveal) stamp(t.ping, e.x, e.z, d.reveal);
      if (d.sonar) { if (d.sonar > this.w.size * 1.5) t.fullSonar = true; else { stamp(t.sonar, e.x, e.z, d.sonar); stamp(t.sonarNear, e.x, e.z, d.sonar * .5); if (low) stamp(t.sonarLo, e.x, e.z, d.sonar * low); } }
    }
    for (const e of this.list) if (e.def.kind === 'building') { const c = this.cell(e.x, e.z); for (const S of this.sides) if (S.t[0].vis[c]) e.known |= S.mask; }
    for (const S of this.sides) if (S.t.length > 1) { const R = S.t.some(t => t.fullRadar), Q = S.t.some(t => t.fullSonar); for (const t of S.t) { t.fullRadar = R; t.fullSonar = Q; } }
    for (const {t: [t]} of this.sides) { const s = t.seen, v = t.vis; for (let i = 0; i < s.length; i++) if (v[i]) s[i] = 1; }
  }
  // satellites: orbits in play_orbit.js. An order calls one of them in over a chosen place (it arrives after scan.lead s) and keeps its camera there while it
  // flies past: full sight, also under water and behind jammers. Its normal passes rest until then.
  canScan(e) { return !!e?.alive && e.built >= 1 && !!e.def.scan && this.powered(e) && this.t >= (e.scanT || 0) && this.teams[e.team].e >= e.def.scan.e; }
  satScan(id, x, z) {
    const e = this.get(id); if (!this.canScan(e)) return false; const q = e.def.scan; this.teams[e.team].e -= q.e; const arr = this.t + (q.lead || 5); e.scanA = {x, z, k: satPick(this, e), t0: this.t, arr, end: arr + q.time}; e.scanT = arr + q.time + q.cool;
    this.emit({k: 'scan', id: e.id, team: e.team, x, z, r: q.radius}); return true;
  }
  // the strip of ground under a satellite: q.width across its track, q.depth along it
  stampStrip(arr, x, z, l, q) {
    const N = this.fogN, C = this.fogCell, hw = q.width / 2, hd = q.depth / 2, rx = Math.abs(l.dx) * hd + Math.abs(l.ax) * hw, rz = Math.abs(l.dz) * hd + Math.abs(l.az) * hw, X = v => clamp(Math.floor((v - this.w.x0) / C), 0, N - 1), Z = v => clamp(Math.floor((v - this.w.z0) / C), 0, N - 1);
    for (let j = Z(z - rz), J = Z(z + rz); j <= J; j++) for (let i = X(x - rx), I = X(x + rx); i <= I; i++) { const u = this.w.x0 + (i + .5) * C - x, v = this.w.z0 + (j + .5) * C - z; if (Math.abs(u * l.dx + v * l.dz) <= hd && Math.abs(u * l.ax + v * l.az) <= hw) arr[j * N + i] = 1; }
  }
  cell(x, z) { const N = this.fogN; const i = clamp(Math.floor((x - this.w.x0) / this.fogCell), 0, N - 1), j = clamp(Math.floor((z - this.w.z0) / this.fogCell), 0, N - 1); return j * N + i; }
  // 2 = seen, 1 = radar blip, 0 = hidden
  detect(team, e) {
    if (this.ally(e.team, team) || e.launching && e.def.kind === 'unit') return 2; const t = this.teams[team], c = this.cell(e.x, e.z), quiet = e.def.kind === 'unit' && this.perks[e.team].work_signature, SO = quiet ? t.sonarLo : t.sonar, RA = quiet ? t.radarLo : t.radar;
    if (e.def.mine) return t.sonar[c] || t.fullSonar || this.nearOwn(team, e, 14) ? 2 : 0;
    if (e.layer === 'sub' && t.ping?.[c]) return 2; // strong sonar close by: seen in full, also when it lies still
    if (e.layer === 'sub') { const k = 1 - (e.def.stealth || 0); if ((e.def.lieStill && e.speedNow < .3 ? t.sonarNear : SO)[c] || t.fullSonar) /* one that lies still is found at half the reach */ return t.vis[c] && this.nearOwn(team, e, 80 * k) ? 2 : 1; return t.vis[c] && this.nearOwn(team, e, 60 * k) ? 2 : 0; }
    if (e.layer === 'sea' && e.def.air && t.vis[c] && !this.nearOwn(team, e, 130)) return 1; // a seaplane lying low on the water: only a mark until something comes close
    if (t.vis[c]) return 2;
    if (e.layer === 'sea' && (SO[c] || t.fullSonar)) return 1;
    if (e.def.jam > 0 && (RA[c] || t.fullRadar)) return 1; // a jammer hides others, but its own noise gives it away
    if (((e.def.radarStealth || e.def.air && e.def.stealth > .5 ? t.radarNear : RA)[c] || t.fullRadar) && !this.teams[e.team].jam[c]) return 1; // stealth aircraft show up at half the reach
    return 0;
  }
  nearOwn(team, e, r) { let f = false; this.near(e.x, e.z, r, o => { if (this.ally(o.team, team)) f = true; }); return f; }

  // ---------- combat ----------
  // can this weapon work where the shooter is right now (guns only above water, torpedoes only in it)
  usable(e, w) {
    if (w.manual) return false; // only on an order
    const under = e.layer === 'sub', amph = e.def.domain === 'amphib';
    if (amph) return under ? !!(w.submergedOnly || w.torp) : !(w.submergedOnly || w.torp);
    return true;
  }
  // what a ground or sea unit stops for: the target of its main gun, else what a side weapon has found (aircraft are shot at in passing)
  foe(e) { const m = this.get(e.wt[e.def.mainW]); if (m) return m; for (const id of e.wt) { const t = this.get(id); if (t && t.layer !== 'air') return t; } return null; }
  // how close it has to be to t: the main gun decides when it can hit, otherwise the longest weapon that can
  reach(e, t) { const L = e.def.weapons, m = L[e.def.mainW], can = w => w && !w.stock && this.canHit(w, t.layer) && this.usable(e, w); if (can(m) && m.type !== 'bomb') return m.range; let r = 0; for (const w of L) if (can(w)) r = Math.max(r, w.range); return r || e.def.fightRange; }
  // direct fire needs a free line: hills stop it, for vehicles large buildings too (turrets may shoot over their own base)
  clearShot(e, w, t) {
    if (w.torp) { // torpedoes need water all the way: islands and sand bars stop them
      const D = this.dist(e, t), dx = (t.x - e.x) / D, dz = (t.z - e.z) / D; for (let q = e.def.air ? D * .4 : e.def.size * .5 + 3, r1 = D - t.def.size * .5 - 3; q < r1; q += 5) if (this.ground(e.x + dx * q, e.z + dz * q) > -1.2) return false;
      return true;
    }
    if (e.def.air || t.layer === 'air' || t.layer === 'sub' || e.layer === 'sub' || w.range > 400) return true;
    const b = this.ball(e, w, t); if (b.arc !== 'flat' && b.arc !== 'beam') return true;
    const y0 = e.y + e.def.size * .4, y1 = this.aimY(t), D = this.dist(e, t), dx = t.x - e.x, dz = t.z - e.z, r0 = e.def.size * .5 + 2, r1 = D - t.def.size * .5 - 3, H = b.arc === 'flat' ? b.g * b.T * b.T * .5 : 0;
    for (let q = r0; q < r1; q += 5) { const u = q / D; if (this.surf(e.x + dx * u, e.z + dz * u) > y0 + (y1 - y0) * u + H * u * (1 - u) + 1) return false; }
    if (e.def.kind === 'building' || e.def.size >= 18) return true;
    if (this.t - (this.bigT ?? -9) > .5) { this.bigT = this.t; this.bigs = this.list.filter(o => o.alive && o.def.kind === 'building' && o.built > .5 && Math.min(...this.fp(o)) >= 15 && !/airfield|seaplane_base/.test(o.type)); }
    for (const o of this.bigs) {
      if (o === t || !o.alive) continue; const [w2, d2] = this.fp(o), a = w2 / 2 - 1.5, c = d2 / 2 - 1.5; if (Math.abs(e.x - o.x) < a && Math.abs(e.z - o.z) < c) continue;
      let lo = 0, hi = 1; for (const [p, v, h] of [[e.x - o.x, dx, a], [e.z - o.z, dz, c]]) { if (Math.abs(v) < 1e-6) { if (Math.abs(p) > h) hi = -1; continue; } const m = (-h - p) / v, n = (h - p) / v; lo = Math.max(lo, Math.min(m, n)); hi = Math.min(hi, Math.max(m, n)); }
      if (lo < hi && lo * D < r1) return false;
    }
    return true;
  }
  // a gun that has to stand still and unfold (def.unfold seconds, half of that to fold up): e.unf 0 marching .. 1 ready. True while it cannot aim
  folded(e, dt) {
    const d = e.def; if (e.speedNow < .15 && !e.goal) e.unf = Math.min(1, (e.unf || 0) + dt / d.unfold); if ((e.unf || 0) >= 1) return false;
    const v = d.turretSpeed * dt; e.aimed = true; e.tgtT -= dt; if (e.tgtT <= 0) { e.tgtT = .5; const w = d.weapons[d.mainW], t = this.acquire(e, w); e.wt[d.mainW] = t ? t.id : 0; } /* it looks out while folded, or an attack-move would never stop to unfold */ e.tr = Math.abs(e.tr) <= v ? 0 : e.tr - Math.sign(e.tr) * v; e.tp += clamp(-e.tp, -.6 * dt, .6 * dt); e.aimW = e.yaw + e.tr; e.aimP = e.tp; for (let i = 0; i < d.weapons.length; i++) e.wcd[i] -= dt; return true;
  }
  weapons(e, dt) {
    const d = e.def;
    if (d.mine) return this.mine(e, dt);
    if (e.bomb) this.bombStep(e, dt);
    if (d.unfold && this.folded(e, dt)) return;
    if (d.kind === 'building' && !d.shield && (e.off || e.bootT > this.t || d.upkeep.e && this.teams[e.team].eSat < .05)) return; // a gun that hangs on the grid
    if (e.down === 1 && (e.layer !== 'sea' || e.dock?.host)) return; // parked: engines and guns are off, only a seaplane lying on the water still fires
    if (e.sup) { // the gun arm turns to the place of the super attack, the other guns wait
      const v = d.turretSpeed * 1.6 * dt, q = wrapA(Math.atan2(e.sup.x - e.x, e.sup.z - e.z) - e.yaw), df = wrapA(q - e.tr); e.tr = wrapA(e.tr + clamp(df, -v, v)); e.tp += clamp(-e.tp, -1.4 * dt, 1.4 * dt); e.aimed = true; e.aimW = e.yaw + e.tr; e.aimP = 0; e.sup.ok = Math.abs(df) <= v + .02; for (let i = 0; i < d.weapons.length; i++) e.wcd[i] -= dt; return;
    }
    e.tgtT -= dt;
    const retarget = e.tgtT <= 0; if (retarget) e.tgtT = .35 + this.rnd() * .15;
    let aimed = false, led = false;
    for (let n = 0; n < d.weapons.length; n++) {
      const i = n === 0 ? d.mainW : n <= d.mainW ? n - 1 : n, w = d.weapons[i], main = i === d.mainW; e.wcd[i] -= dt; // main gun first
      if (w.stock) continue;
      if (!this.usable(e, w)) { e.wt[i] = 0; continue; }
      let t = null;
      if (e.spot && (main || !/mg|flak/.test(w.type)) && this.canHit(w, e.spot.layer) && this.inRange(e, e.spot, w, w.type === 'bomb' ? 99 : 1)) t = e.spot; // small side guns go on defending
      else if (e.forceTarget) { const f = this.get(e.forceTarget); if (f && this.canHit(w, f.layer)) t = f; }
      if (t && d.kind === 'building' && !this.inRange(e, t, w, 1)) t = null;
      if (!t) {
        t = this.get(e.wt[i]);
        if (t && (this.ally(t.team, e.team) || !this.canHit(w, t.layer) || !this.inRange(e, t, w, w.type === 'bomb' ? 99 : 1.25) || !this.detect(e.team, t))) t = null;
        // side guns help the main gun when they can reach its target
        if (!main && retarget) { const m = this.get(e.wt[d.mainW]); if (m && m !== t && this.canHit(w, m.layer) && this.inRange(e, m, w, 1)) t = m; }
        if (t && retarget && !this.clearShot(e, w, t)) t = null;
        if (!t && retarget) t = this.acquire(e, w);
        // a wall, or something that has drifted out of reach, is dropped as soon as there is a better target
        else if (t && retarget && (t.def.wall || (w.type !== 'bomb' && !this.inRange(e, t, w, 1.02)))) t = this.acquire(e, w) || t;
        if (t && !main && t.id !== e.wt[i]) e.wcd[i] = Math.max(e.wcd[i], .3); /* the small mount turns first, then it fires */ e.wt[i] = t ? t.id : 0;
      } else { if (!main && t.id !== e.wt[i]) e.wcd[i] = Math.max(e.wcd[i], .3); e.wt[i] = t.id; if (retarget) { const c = this.clearShot(e, w, t); (e.clr ||= [])[i] = c; if (!c && main) e.noLos = this.t; } if (e.clr?.[i] === false) { if (main) e.aim = Math.atan2(t.x - e.x, t.z - e.z); continue; } }
      if (w.type === 'bomb') { if (t && !e.bomb && e.wcd[i] <= 0) this.bombRun(e, i, w, t); continue; }
      let ok = true;
      if (t) {
        const brg = Math.atan2(t.x - e.x, t.z - e.z);
        if (main) { e.aim = brg; aimed = true; e.driveT = 0; }
        if (!d.turreted && d.kind === 'unit' && !d.air && d.domain !== 'sub') ok = Math.abs(wrapA(brg - e.yaw)) < .35; // guns fixed in the hull fire where the hull points
        if (d.turreted) {
          // the turret follows the main gun; when only another weapon has a target (missiles against aircraft), it turns to that one
          const lead = main || (!aimed && !led && !e.wt[d.mainW] && (d.kind === 'building' || !/mg|flak/.test(w.type))); if (lead && !main) led = true;
          if (lead) { const sol = this.solve(e, w, t), want = wrapA(sol.yaw - e.yaw); e.aimed = true; e.aimW = sol.yaw; e.aimP = sol.pitch; const diff = wrapA(want - e.tr); e.tr = wrapA(e.tr + clamp(diff, -d.turretSpeed * dt, d.turretSpeed * dt)); e.tp += clamp(sol.pitch - e.tp, -1.4 * dt, 1.4 * dt); ok = Math.abs(wrapA(want - e.tr)) < (w.type === 'mg' ? .16 : .07) && Math.abs(sol.pitch - e.tp) < .12; }
        } else if (d.air || w.torp) ok = Math.abs(wrapA(brg - e.yaw)) < (w.type === 'mg' && !main ? 9 : d.hover ? .5 : w.torp ? 1.1 : .7);
      }
      // energy per shot: from the store when it holds enough, else the gun gathers it out of the running income (paid in economy), so it fires late instead of never
      const eps = w.energyPerShot || 0, rest = eps && Math.max(0, eps - (e.chg?.[i] || 0)), dry = rest > .01 && this.teams[e.team].e < rest * 1.1;
      if (t && dry) this.charging.push({e, i, eps, q: Math.min(rest, eps / w.reload * dt)});
      if (!t || e.wcd[i] > 0 || !ok || !this.inRange(e, t, w, 1)) continue;
      if (w.aoe > 3 && t !== e.spot && t.id !== e.forceTarget && this.ownBlast(e, w, t)) { e.wcd[i] = .4; e.wt[i] = 0; e.holdId = t.id; e.holdFT = this.t + 3; continue; }
      const tm = this.teams[e.team];
      if (dry) { if (this.human(e.team) && eps >= 300 && this.t > (tm.dryT || 0)) { tm.dryT = this.t + 25; this.msg(e.team, `${d.label} is short of energy: it gathers ${Math.round(eps)} for each shot, so it fires late`, 'warn'); } continue; }
      if (eps) { tm.e -= rest; if (e.chg) e.chg[i] = 0; if (eps >= 1000) this.emit({k: 'spent', team: e.team, x: e.x, z: e.z, e: eps}); }
      if (d.domain === 'sub' && w.surfaceOnly) e.surfT = 5;
      e.wcd[i] = w.reload * (0.94 + this.rnd() * .12);
      if (w.focus) { // a focused beam starts at half strength on a new target and burns up to 1.5 times as strong after `focus` seconds on it
        if (e.focId !== t.id || this.t - (e.focL ?? -9) > w.reload * 2.5) { e.focId = t.id; e.focT = this.t; } e.focL = this.t; this.fire(e, i, {...w, dmg: w.dmg * (t.id ? .5 + Math.min(1, (this.t - e.focT) / w.focus) : 1)}, t); continue;
      }
      this.fire(e, i, w, t);
    }
    // hulls without a turret turn towards wt[mainW] (move, fly): let a side weapon point them when the main gun has no target
    if (!d.turreted && !e.wt[d.mainW]) e.wt[d.mainW] = e.wt.find(id => id) || 0;
    // without a target the gun stays on the last one (a direction in the world, so a turning hull does not carry it away); only a vehicle that has driven for 20 s brings it to the front
    if (!aimed && !led && d.builder && d.turreted) { // a commander without an enemy points its gun arm and upper body at the work
      const o = this.workAt(e); if (o) { const v = d.turretSpeed * dt, a = clamp(wrapA(Math.atan2(o.x - e.x, o.z - e.z) - e.yaw), -1.75, 1.75); e.wk = true; e.aimed = true; e.driveT = 0; e.tr = wrapA(e.tr + clamp(wrapA(a - e.tr), -v, v)); e.tp += clamp(-e.tp, -1.4 * dt, 1.4 * dt); e.aimW = e.yaw + e.tr; e.aimP = 0; return; }
      if (e.wk && e.speedNow > .5) e.wk = e.aimed = false; // done and on its way: look ahead again
    }
    if (!aimed && d.turreted) {
      if (e.aimed && d.kind === 'unit' && e.speedNow > .5 && (e.driveT = (e.driveT || 0) + dt) > 20) e.aimed = false;
      if (e.aimed) { const v = d.turretSpeed * dt; e.tr = wrapA(e.tr + clamp(wrapA(e.aimW - e.yaw - e.tr), -v, v)); e.tp += clamp(e.aimP - e.tp, -1.4 * dt, 1.4 * dt); }
      else if (e.tr && d.kind === 'unit') { const v = d.turretSpeed * .35 * dt; e.tr = Math.abs(e.tr) <= v ? 0 : e.tr - Math.sign(e.tr) * v; }
    }
  }
  // would this blast hurt more of its own than of the enemy? Only teams in `careful` ask (the AI); a player's guns can do harm by mistake
  ownBlast(e, w, t) {
    if (!this.ff || !this.careful.has(e.team)) return false; let own = 0, foe = 0; const r = w.aoe;
    this.near(t.x, t.z, r + 24, o => { if (o === e || !this.canHit(w, o.layer)) return; const dd = Math.max(0, Math.hypot(o.x - t.x, o.z - t.z) - o.def.size * .4); if (dd > r) return; const v = (o.def.commander ? 3000 : o.def.cost.m) * (1 - dd / r * .75); if (this.ally(o.team, e.team)) own += v; else foe += v; });
    return own > foe * .4;
  }
  // mines: each charge goes off once when an enemy hull passes over it
  mine(e, dt) {
    const w = e.def.weapons[0]; e.wcd[0] -= dt; if (e.wcd[0] > 0 || !w) return; let hit = null;
    this.near(e.x, e.z, w.range + 34, o => { if (!this.ally(o.team, e.team) && o.def.kind === 'unit' && o.built >= 1 && (o.layer === 'sea' || o.layer === 'sub') && this.dist(e, o) < w.range + o.def.size * .35) hit = o; });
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
    if (/missile/.test(ty) || (/rocket/.test(ty) && t.layer === 'air')) return {T: w.swift ? clamp(.5 + dd / 190, .7, 4) : clamp(dd / 110, .6, 5), g: 0, arc: 'home'};
    if (/torp/.test(ty)) return {T: Math.max(.6, dd / 60), g: 0, arc: 'home'};
    if (w.thrown) { const H = clamp(dd * .24, 14, 130), T = 2.3 + dd / 130; return {T, g: 8 * H / (T * T), arc: 'lob'}; } // depth charges from the shore: a high throw, then 1.3 s of sinking
    if (/depth/.test(ty)) return {T: 2.2 + dd / 60, g: 25, arc: 'lob'};
    if (/rocket/.test(ty)) { const T = clamp(1 + dd / 130, 1.2, 4), H = dd * (w.low ? .055 : .22); return {T, g: 8 * H / (T * T), arc: 'lob'}; }
    if (w.far) { const H = clamp(dd * .2, 10, 300), T = 1.1 + dd / 250; return {T, g: 8 * H / (T * T), arc: 'lob'}; } // guns that shoot across the map: heavy shells in a high arc
    if (/artillery|howitzer|mortar/.test(ty) || ((/shell|plasma/.test(ty)) && dd > 260)) { const H = clamp(dd * (/shell|plasma/.test(ty) ? .2 : .3), 10, 210), T = clamp(.9 + dd / 260, 1.1, 5); return {T, g: 8 * H / (T * T), arc: 'lob'}; }
    if (/plasma/.test(ty)) return {T: dd / 140, g: 0, arc: 'flat'};
    return {T: dd / 185, g: 9, arc: 'flat'};
  }
  aimY(t) { return t.def.under ? Math.max(-3, this.ground(t.x, t.z) + 1) : t.y + (t.def.air && t.down !== 1 ? 0 : t.layer === 'sub' && t.def.domain === 'sub' ? 0 : t.def.kind === 'building' ? Math.min(4, t.def.size * .25) : Math.min(4, t.def.size * .3)); }
  solve(e, w, t) {
    const b = this.ball(e, w, t), lead = b.arc === 'beam' || b.arc === 'home' ? 0 : w.far ? Math.min(6, b.T) : b.T, x = t.x + (t.vx || 0) * lead, z = t.z + (t.vz || 0) * lead, dh = Math.max(1, Math.hypot(x - e.x, z - e.z));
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
    const lim = R > 600 ? 1e18 : R, consider = o => {
      { const x = o.x - e.x, z = o.z - e.z, far = lim + o.def.size * .4 + 1; if (x * x + z * z > far * far) return; }
      if (!o.alive || o.built < .02 || this.ally(o.team, e.team)) return;
      if (!this.canHit(w, o.layer) || w.structures && o.def.kind !== 'building') return;
      const dc = this.dist(e, o), dd = dc - o.def.size * .4; if (dd > R || dc < (w.minRange || 0)) return;
      if (!this.detect(e.team, o) || w.far && o.def.commander) return; // only on an order
      let s = dd + 20; if (o.def.armed) s *= .55; if (o.def.commander) s *= .8; if (o.def.wall) s *= e.blocked ? .25 : 8; if (o.def.mine) s *= 3;
      if (big && o.def.hp < w.dmg * .3 && o.def.kind === 'unit') s *= 2.5; // do not waste a siege round on a scout
      if (bomb) s *= o.def.kind === 'building' ? .6 : o.speedNow > 4 ? 2 : 1;
      if (o.retal === e.id || e.retal === o.id) s *= .8; if (o.id === e.holdId && this.t < e.holdFT) s *= 6;
      if (s < bs && this.clearShot(e, w, o)) { bs = s; best = o; }
    };
    if (R > 600) { for (const o of this.list) consider(o); } else this.near(e.x, e.z, R + 20, consider);
    return best;
  }
  // bombers: start the stick when the falling bombs will straddle the target
  bombRun(e, i, w, t) {
    if (t !== e.spot && t.id !== e.forceTarget && this.ownBlast(e, w, t)) return;
    const n = w.salvo || 1, iv = .15, h = Math.max(4, e.y - 1 - this.surf(t.x, t.z)), T = Math.sqrt(2 * h / 30), sn = Math.sin(e.yaw), cs = Math.cos(e.yaw);
    const rx = t.x + (t.vx || 0) * T - e.x, rz = t.z + (t.vz || 0) * T - e.z, ahead = rx * sn + rz * cs, lat = Math.abs(rx * cs - rz * sn), sp = e.speedNow, lead = sp * T + (n - 1) / 2 * iv * sp;
    if (lat > Math.max(6, (w.aoe || 0) * .55 + t.def.size * .35)) return;
    if (ahead <= lead + 1 && ahead > lead - Math.max(12, t.def.size * .6)) { e.bomb = {n, t: 0, iv, w: this.opening(e, w), wi: i, tgt: t.id}; e.wcd[i] = w.reload; }
  }
  // first volley after a quiet time hits harder (faction perk); any shot ends the quiet time
  opening(e, w) { const up = !w.far && this.ambushReady(e), p = this.perks[e.team].first_blood; e.lastFire = this.t; if (!up) return w; this.emit({k: 'ambush', id: e.id, team: e.team}); return {...w, dmg: w.dmg * p.dmgMult}; }
  bombStep(e, dt) {
    const b = e.bomb; b.t -= dt; if (b.t > 0) return; b.t += b.iv; b.n--;
    const y0 = e.y - 1.5, vx = Math.sin(e.yaw) * e.speedNow, vz = Math.cos(e.yaw) * e.speedNow; let T = Math.sqrt(2 * Math.max(3, y0 - this.surf(e.x, e.z)) / 30);
    for (let k = 0; k < 3; k++) T = Math.sqrt(2 * Math.max(2, y0 - this.surf(e.x + vx * T, e.z + vz * T)) / 30);
    const ix = e.x + vx * T, iz = e.z + vz * T, from = {x: e.x, y: y0, z: e.z}, to = {x: ix, y: this.surf(ix, iz), z: iz};
    this.launchShot(e, b.wi, b.w, null, from, to, T, 0, {T, g: 30, arc: 'bomb'}, {x: vx, z: vz});
    if (b.n <= 0) { e.bomb = null; e.runOut = 1.6 + 2 / e.def.turn; } // far enough to line up again, bombs are let go long before the target
  }
  fire(e, wi, w, t) {
    w = this.opening(e, w);
    const from = {x: e.x, y: e.y + (e.def.air ? -1 : e.layer === 'sub' ? 0 : e.def.size * .4), z: e.z}, b = this.ball(e, w, t), T = b.T, homing = b.arc === 'home', guided = homing || b.arc === 'beam' || /flak|mg/.test(w.type), lead = homing || b.arc === 'beam' ? 0 : w.far ? Math.min(6, T) : T;
    let tx = t.x + (t.vx || 0) * lead, tz = t.z + (t.vz || 0) * lead; const ty = this.aimY(t), dd = Math.hypot(tx - from.x, tz - from.z);
    const spread = guided ? 0 : b.arc === 'lob' ? Math.min(w.far ? 60 : 14, 1.5 + dd * .018) : Math.min(5, dd * .008), n = w.salvo || 1, gap = /rocket|missile/.test(w.type) ? .13 : .1;
    for (let k = 0; k < n; k++) {
      let ix = tx, iz = tz, iy = ty;
      if (spread) { const a = this.rnd() * TAU, q = Math.sqrt(this.rnd()) * spread * (n > 1 ? 1.5 : 1); ix += Math.cos(a) * q; iz += Math.sin(a) * q; const g = this.surf(ix, iz); if (b.arc === 'lob') iy = Math.max(g, t.layer === 'air' ? ty : g + (q < t.def.size * .4 ? Math.min(2, t.def.size * .2) : 0)); else iy = Math.max(g, ty); }
      this.launchShot(e, wi, w, guided ? t : null, from, {x: ix, y: iy, z: iz}, T, k * gap, b, {x: e.vx, z: e.vz}, k, t);
      if (T > 4 && !guided && (w.far || w.dmg >= 3000)) this.warnOf(e, w, ix, iz, T + k * gap);
    }
  }
  // a big shell is on its way to something of another side: landing mark for its owner, now and then a message
  warnOf(e, w, x, z, T) {
    const hit = new Set(), r = (w.aoe || 0) + 50; this.near(x, z, r + 24, o => { if (o.alive && !this.ally(o.team, e.team) && Math.hypot(o.x - x, o.z - z) < r + o.def.size * .4) hit.add(o.team); });
    for (const t of hit) { this.emit({k: 'incoming', team: t, x, z, r: w.aoe || 10, T, shot: this.shotId}); const M = this.teams[t]; if (this.t - (M.shellT ?? -99) > 30) { M.shellT = this.t; this.msg(t, `Long-range shells incoming: impact in ${Math.round(T)} s`, 'warn'); this.emit({k: 'alert', team: t, x, z}); } }
  }
  // anti-missile batteries shoot down the shells of the largest guns too; the last interceptor is kept for a strategic missile
  cutShell(p) {
    // tried again until it is too late. The last missile is only kept back while a strategic missile of the enemy is under way
    const left = p.t - this.t; if (left < .9) return; const T = Math.min(1.2, left - .1); for (const a of this.amiss || []) {
      if (!a.alive || this.ally(a.team, p.team) || a.ammo < (this.strikes.some(s => !this.ally(s.team, a.team)) ? 2 : 1) || this.t < (a.icd || 0)) continue; const w = a.def.weapons.find(w => w.interceptor); if (!w || Math.hypot(a.x - p.x, a.z - p.z) > w.range) continue;
      a.ammo--; a.icd = this.t + .5; p.cutQ = 1; p.cutT = this.t + T; this.emit({k: 'shellcut', shot: p.shot, src: a.id, T}); return;
    }
  }
  // queue the damage of one projectile and tell the renderer. Enemy walls and shield domes on the way stop it.
  launchShot(e, wi, w, tgt, from, to, T, delay, b, vel, k = 0, aimed = tgt) {
    const p = {t: this.t + T + delay, x: to.x, y: to.y, z: to.z, dmg: w.dmg, aoe: w.aoe || 0, team: e.team, tgt: tgt ? tgt.id : 0, w, src: e.id, shot: ++this.shotId};
    let cut = false;
    if ((b.arc === 'flat' || b.arc === 'beam') && !e.def.air && e.def.size < 12 && this.walls?.length && aimed && !aimed.def.air && !aimed.def.wall) {
      const dx = to.x - from.x, dz = to.z - from.z, L2 = dx * dx + dz * dz || 1;
      for (const q of this.walls) { if (!q.alive || this.ally(q.team, e.team)) continue; const u = ((q.x - from.x) * dx + (q.z - from.z) * dz) / L2; if (u < .1 || u > .96) continue; if (Math.hypot(from.x + dx * u - q.x, from.z + dz * u - q.z) < 2.6 && from.y + (to.y - from.y) * u < q.y + 5) { cut = true; p.tgt = q.id; p.x = q.x; p.y = q.y + 2; p.z = q.z; p.t = this.t + delay + T * u; T *= u; to = {x: p.x, y: p.y, z: p.z}; tgt = q; break; } }
    }
    if (!w.torp && !/depth/.test(w.type)) for (const s of this.shields) {
      if (!s.alive || this.ally(s.team, e.team) || s.shDown > 0 || !this.powered(s)) continue; const R = s.def.shield.radius;
      if (sq(from.x - s.x) + sq(from.z - s.z) + sq(from.y - s.y) < R * R) continue; // fired from inside
      const H = b.g * T * T / 8, N = clamp(Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 12), 40, 260); let u = -1;
      if (b.arc === 'beam') { for (let i = 1; i <= N; i++) { const q = i / N; if (sq(from.x + (to.x - from.x) * q - s.x) + sq(from.z + (to.z - from.z) * q - s.z) + sq(from.y + (to.y - from.y) * q - s.y) < R * R) { u = q; break; } } }
      else for (let i = 1; i <= N; i++) { const q = i / N, y = b.arc === 'bomb' ? from.y + (to.y - from.y) * q * q : from.y + (to.y - from.y) * q + H * 4 * q * (1 - q); if (sq(from.x + (to.x - from.x) * q - s.x) + sq(from.z + (to.z - from.z) * q - s.z) + sq(y - s.y) < R * R) { u = q; p.shY = y; break; } }
      if (u < 0) continue;
      p.sh = s.id; p.shT = this.t + delay + T * u; p.shP = {x: from.x + (to.x - from.x) * u, y: p.shY ?? from.y + (to.y - from.y) * u, z: from.z + (to.z - from.z) * u};
      if (b.arc === 'beam') { to = p.shP; } // the beam visibly ends on the dome
      break;
    }
    this.pending.push(p);
    this.emit({k: 'shot', at: this.t, shot: p.shot, src: e.id, wi, n: k, type: w.type, from, to, T, delay, tgt: tgt ? tgt.id : 0, home: b.arc === 'home', arc: b.arc, g: b.g, cut: b.arc === 'beam' && !!(p.sh || cut), aoe: w.aoe || 0, dmg: w.dmg, air: aimed?.layer === 'air', vel});
  }
  // ---------- the commander's super attack ----------
  superReady(e, say = false) {
    const w = e.def.super, T = this.teams[e.team]; if (!w || e.built < 1 || e.upgrade) return false;
    if (T.e < w.energyPerShot) { if (say && this.human(e.team)) this.msg(e.team, `The super attack needs ${w.energyPerShot.toLocaleString('en-US')} energy`, 'warn'); return false; } return true;
  }
  superFire(e, o) {
    const w = e.def.super, T = this.teams[e.team], dx = o.x - e.x, dz = o.z - e.z, L = Math.hypot(dx, dz) || 1, q = {id: ++this.shotId, team: e.team, src: e.id, x: e.x, z: e.z, dx: dx / L, dz: dz / L, d: 0, R: w.range * 1.08, v: 110, w: w.width || 6, dmg: w.dmg, hit: []};
    T.e -= w.energyPerShot; e.wcd[e.def.superI] = w.reload; e.lastFire = this.t; (this.waves ||= []).push(q);
    this.emit({k: 'spent', team: e.team, x: e.x, z: e.z, e: w.energyPerShot}); this.emit({k: 'super', at: this.t, id: e.id, team: e.team, tier: e.def.tier, x: e.x, y: e.y, z: e.z, dx: q.dx, dz: q.dz, R: q.R, v: q.v, w: q.w});
  }
  // the bolt runs over the ground, or along the sea floor, and burns every enemy it passes once. Commanders take a third
  superStep(dt) {
    if (!this.waves?.length) return;
    for (const q of this.waves) {
      const a = q.d; q.d = Math.min(q.R, q.d + q.v * dt); const m = (a + q.d) / 2, h = (q.d - a) / 2; this.near(q.x + q.dx * m, q.z + q.dz * m, h + q.w + 30, o => {
        if (!o.alive || this.ally(o.team, q.team) || q.hit.includes(o.id) || (o.layer === 'air' && o.def.alt > 0 && o.down !== 1 && o.y - this.surf(o.x, o.z) > 14)) return;
        const rx = o.x - q.x, rz = o.z - q.z, al = rx * q.dx + rz * q.dz, s = Math.max(0, Math.abs(rx * q.dz - rz * q.dx)), r = o.def.size * .42; if (al < a - r || al > q.d + r || s > q.w + r) return;
        q.hit.push(o.id); this.damage(o, q.dmg * (o.def.commander ? 1 / 3 : 1), q.team, q.src, 'beam');
      });
    }
    this.waves = this.waves.filter(q => q.d < q.R);
  }
  // computer players use it when the target is worth it
  superThink(e) {
    const w = e.def.super; if (!w || !this.teams[e.team].cpu || e.orders[0]?.type === 'super' || (e.wcd[e.def.superI] || 0) > 0 || !this.superReady(e)) return;
    let best = null, bv = 0; this.near(e.x, e.z, w.range, o => { if (!o.alive || this.ally(o.team, e.team) || o.def.air || o.def.wall || !this.detect(e.team, o) || this.dist(e, o) > w.range * .95) return; let v = 0; const L = this.dist(e, o) || 1, dx = (o.x - e.x) / L, dz = (o.z - e.z) / L; this.near((e.x + o.x) / 2, (e.z + o.z) / 2, w.range / 2 + 20, p => { if (!p.alive || p.def.wall || p.def.air || this.ally(p.team, e.team)) return; const al = (p.x - e.x) * dx + (p.z - e.z) * dz; if (al > 0 && al < w.range && Math.abs((p.x - e.x) * dz - (p.z - e.z) * dx) < w.width + p.def.size * .4) v += p.def.commander ? 4000 : Math.min(p.hp, w.dmg) / Math.max(1, p.def.hp) * p.def.cost.m; }); if (v > bv) { bv = v; best = o; } });
    if (best && bv > w.energyPerShot * .12) { const keep = e.orders.slice(); e.orders.length = 0; e.orders.push({type: 'super', x: best.x, z: best.z}, ...keep); e.path = null; }
  }
  impacts() {
    if (!this.pending.length) return;
    const keep = [], now = this.t, list = this.pending; this.pending = []; // explosions queued by kills land in the fresh list
    for (const p of list) {
      if (p.w?.cuttable && !p.cutQ && p.t - now < 2.6) this.cutShell(p); if (p.cutT && p.cutT <= now) continue;
      if (p.sh && p.shT <= now) {
        const s = this.get(p.sh); p.sh = 0;
        if (s && s.sh > 0 && !(s.shDown > 0) && this.powered(s)) {
          this.emit({k: 'absorb', at: now, shot: p.shot, id: s.id, ...p.shP}); s.shHit = now; s.sh -= p.dmg * (p.aoe > 0 ? 1.15 : 1);
          if (s.sh <= 0) { s.sh = 0; s.shDown = s.def.shield.down; this.emit({k: 'shielddown', id: s.id}); if (this.human(s.team)) this.msg(s.team, 'Shield down! It restarts in ' + Math.round(s.shDown) + ' s', 'warn'); }
          continue;
        }
      }
      if (p.t > now) { if (p.tgt) { const q = this.get(p.tgt); if (q) { p.x = q.x; p.y = q.y; p.z = q.z; } } keep.push(p); continue; } // should the target die, it bursts where that was last
      let hit = null;
      if (p.tgt) { hit = this.get(p.tgt); if (hit) { p.x = hit.x; p.z = hit.z; p.y = hit.y; this.damage(hit, p.dmg, p.team, p.src, p.w?.type); } }
      if (p.aoe > 0 || !p.tgt) this.splash(p);
    }
    this.pending = keep.concat(this.pending);
  }
  // ---------- strategic missiles ----------
  side(team) { return this.teams.length > 2 ? this.teams[team].name : {a: 'Argan', v: 'Cavex'}[this.teams[team].faction] || this.teams[team].name; }
  strikeWeapon(e) { return e?.def.weapons.find(w => w.strategic); }
  canLaunch(id) { const e = this.get(id); return !!(e && e.built >= 1 && e.def.silo && e.ammo >= 1 && !e.launching); }
  launch(id, x, z) {
    const e = this.get(id), w = this.strikeWeapon(e); if (!w || e.built < 1) return false;
    if (e.ammo < 1 || e.launching) { if (this.human(e.team)) this.msg(e.team, e.launching ? 'Launch already in progress' : `Missile not ready (${Math.round(e.ammoP * 100)}%)`, 'warn'); return false; }
    if (Math.hypot(x - e.x, z - e.z) < Math.max((w.minRange || 0) * .5, (w.aoe || 80) + 5)) { if (this.human(e.team)) this.msg(e.team, `Target is too close to the ${e.def.kind === 'unit' ? 'submarine' : 'silo'}`, 'warn'); return false; }
    if (Math.hypot(x - e.x, z - e.z) > w.range) { if (this.human(e.team)) this.msg(e.team, `Out of range: the missile flies ${Math.round(w.range)} m`, 'warn'); return false; } if (e.leave) return false;
    { const c = this.get(this.teams[e.team].commander); if (this.human(e.team) && c && Math.hypot(c.x - x, c.z - z) < (w.aoe || 80) + 5) { this.msg(e.team, 'Your commander is inside the blast area. Move it first or pick another target', 'warn'); return false; } }
    e.ammo--; const wait = w.doomsday ? Math.max(10, w.warning ?? 45) : w.surface || 4, T = w.doomsday ? 14 : clamp(6 + Math.hypot(x - e.x, z - e.z) / 90, 8, 14);
    const s = {id: this.nextId++, src: e.id, team: e.team, doom: w.doomsday, x, z, fx: e.x, fy: e.y, fz: e.z, t0: this.t, lift: this.t + wait, hit: this.t + wait + T, T, dmg: w.dmg, aoe: w.aoe || 80, need: w.interceptsNeeded || (w.doomsday ? 3 : 1), w, up: false};
    e.launching = s.id; this.strikes.push(s); if (w.surface) e.surfT = wait + 2;
    if (w.doomsday) this.msg(null, `WARNING: Doomsday launch started by ${this.side(e.team)}. Impact in ${Math.round(wait + T)} seconds`, 'alert');
    if (w.doomsday) for (let i = 0; i < this.teams.length; i++) if (this.human(i) && !this.ally(i, e.team)) { let hit = false, n = 0; for (const o of this.list) if (o.alive && this.ally(o.team, i)) { const d = Math.hypot(o.x - x, o.z - z); if (o.team === i && d < s.aoe + 20) hit = true; const q = o.def.antiMissile && o.built >= 1 && o.ammo >= 1 && o.def.weapons.find(w => w.interceptor); if (q && d <= q.range + s.aoe * .5) n++; } if (hit) this.msg(i, n >= s.need ? `${n} anti-missiles cover the target: enough to shoot it down` : `Only ${n} of the ${s.need} anti-missiles needed cover the target`, n >= s.need ? 'good' : 'warn'); }
    if (!w.doomsday) this.msg(null, `Strategic missile launched by ${this.side(e.team)}`, 'alert');
    this.emit({k: 'armed', strike: s.id, src: e.id, doom: s.doom}); return true;
  }
  strikeStep(dt) {
    if (!this.strikes.length) return;
    for (const s of this.strikes) {
      const src = this.get(s.src);
      if (!s.up && !src) { s.dead = true; this.msg(null, s.doom ? 'The Doomsday silo was destroyed. Launch aborted' : s.w.surface ? 'Submarine sunk before launch' : 'Missile silo destroyed before launch', 'good'); continue; }
      if (!s.up && this.t >= s.lift) { s.up = true; src.launching = 0; s.fx = src.x; s.fy = src.y; s.fz = src.z; this.emit({k: 'liftoff', strike: s.id, src: s.src, doom: s.doom, from: {x: s.fx, y: s.fy, z: s.fz}, to: {x: s.x, y: this.surf(s.x, s.z), z: s.z}, T: s.hit - s.lift, team: s.team}); }
      if (s.up && this.t > s.hit - 5.5 && this.t < s.hit - 1.5) for (const a of this.amiss || []) { // interceptors
        if (!a.alive || this.ally(a.team, s.team) || a.ammo < 1 || (s.sent || 0) >= s.need || this.t < (a.icd || 0) || s.doom && s.by?.includes(a.id)) continue; /* a Doomsday missile takes three batteries: each one gets only one shot at it */ const w = a.def.weapons.find(w => w.interceptor);
        if (Math.hypot(a.x - s.x, a.z - s.z) > w.range + s.aoe * .5) continue;
        a.ammo--; a.icd = this.t + .5; (s.by ||= []).push(a.id); s.sent = (s.sent || 0) + 1; (s.ints ||= []).push(this.t + 1.4); this.emit({k: 'intercept', strike: s.id, src: a.id, T: 1.4});
      }
      if (s.ints) { const n = s.ints.length; s.ints = s.ints.filter(t => t > this.t); s.need -= n - s.ints.length; s.sent -= n - s.ints.length; if (s.need <= 0) { s.dead = true; this.emit({k: 'shotdown', strike: s.id}); this.msg(null, s.doom ? 'The Doomsday missile was shot down!' : 'Strategic missile intercepted', 'good'); continue; } }
      if (s.up && this.t >= s.hit) { s.dead = true; this.emit({k: 'nukehit', strike: s.id, doom: s.doom, x: s.x, y: this.surf(s.x, s.z), z: s.z, aoe: s.aoe}); this.splash({x: s.x, y: this.surf(s.x, s.z), z: s.z, dmg: s.dmg, aoe: s.aoe, team: s.team, src: s.src, all: true, w: {ground: true, sea: true, air: true, sub: true}}); }
    }
    this.strikes = this.strikes.filter(s => !s.dead);
  }
  splash(p) {
    const r = Math.max(p.aoe, 3), solid = !(p.aoe > 0), up = p.aoe >= 20 && p.y !== undefined && !(p.w?.air) && p.y <= this.surf(p.x, p.z) + 12 ? p.aoe * 1.3 : 0; let one = null, od = 1e9; // up: how far the blast of a big ground explosion reaches into the air // a solid shot hurts only the one it strikes
    this.near(p.x, p.z, Math.max(r, up) + 24, o => {
      if (o.id === p.tgt || o.team === p.spare || (!p.all && this.ally(o.team, p.team) && (!this.ff || o.id === p.src))) return; // strategic warheads hurt everyone, other blasts everyone but the shooter unless friendly fire is off
      if (up && o.layer === 'air') { const h = Math.hypot(Math.max(0, Math.hypot(o.x - p.x, o.z - p.z) - o.def.size * .4), Math.max(0, o.y - p.y)); if (h < up) this.damage(o, p.dmg * .45 * (1 - h / up * .8), p.team, p.src, p.w?.type); return; }
      if (!this.canHit(p.w || {ground: true, sea: true}, o.layer)) return;
      const dd = Math.hypot(o.x - p.x, o.z - p.z) - o.def.size * .4;
      if (dd > r) return;
      if (p.y !== undefined && !p.all && (o.layer === 'air') !== (p.y > this.surf(p.x, p.z) + 12) && (o.layer === 'air' || p.y > this.surf(p.x, p.z) + 12)) return; // ground bursts do not reach aircraft
      if (solid) { if (dd < od) { od = dd; one = o; } return; }
      const k = p.aoe > 0 ? 1 - Math.max(0, dd) / r * .75 : 1;
      this.damage(o, p.dmg * k * (p.w?.far && o.def.commander ? .25 : 1), p.team, p.src, p.w?.type); // a commander takes a quarter from guns that shoot across the map: they must not end a match alone
    });
    if (one) this.damage(one, p.dmg, p.team, p.src, p.w?.type);
    if (p.aoe > 6) for (const f of this.features.values()) if (f.kind === 'tree' && sq(f.x - p.x) + sq(f.z - p.z) < p.aoe * p.aoe * .3 && !f.burnt) { f.burnt = true; f.e *= .3; this.emit({k: 'treeburn', id: f.id}); }
  }
  damage(e, dmg, team, src, type = '') {
    if (!e.alive) return;
    { const P = this.perks[e.team]; if (P.dug_in && this.braced(e)) dmg *= 1 - P.dug_in.reduction; if (P.slipstream && P.slipstream.types.includes(type) && this.slipping(e)) dmg *= 1 - P.slipstream.reduction; }
    e.hp -= dmg; e.lastHit = this.t; if (src && !this.ally(team, e.team)) e.retal = src;
    if ((e.def.kind === 'building' || e.def.commander) && !this.ally(team, e.team)) { const T = this.teams[e.team]; T.hitT = this.t; T.hitX = e.x; T.hitZ = e.z; } // computer friends come to help there
    if (this.human(e.team) || e.team === 1) { const T = this.teams[e.team]; if ((e.def.kind === 'building' && !e.def.wall || e.def.commander) && team !== e.team && this.t - T.alertT > (e.def.commander ? 12 : 25)) { T.alertT = this.t; this.msg(e.team, e.def.commander ? 'Your commander is under attack!' : `${e.def.label} is under attack`, 'warn'); this.emit({k: 'alert', team: e.team, x: e.x, z: e.z}); } }
    if (e.hp <= 0) { const s = this.get(src); if (team >= 0 && !this.ally(team, e.team)) this.teams[team].kills++; if (s) s.kills = (s.kills || 0) + 1;
      const P = team >= 0 && !this.ally(team, e.team) && this.perks[team]?.scavengers; if (P && e.built >= 1) { const T = this.teams[team], m = e.def.cost.m * P.killShare; T.m = Math.min(T.mMax, T.m + m); if (m >= 1) this.emit({k: 'gain', x: e.x, y: e.y + 3, z: e.z, m, team}); }
      this.kill(e); }
  }
  // where and when a shot-down aircraft hits the ground
  fallOf(e) {
    const W = this.w, G = 18; let T = Math.sqrt(2 * Math.max(.5, e.y - this.surf(e.x, e.z)) / G), x = e.x, z = e.z;
    for (let k = 0; k < 4; k++) { x = clamp(e.x + (e.vx || 0) * .7 * T, W.x0 + 6, W.x0 + W.size - 6); z = clamp(e.z + (e.vz || 0) * .7 * T, W.z0 + 6, W.z0 + W.size - 6); T = Math.sqrt(2 * Math.max(.5, e.y - this.surf(x, z)) / G); }
    return {x, z, y: this.surf(x, z), T};
  }
  kill(e, silent = false, own = false) { // own: removed by its owner, leaves clear ground
    if (!e || !e.alive) return; e.alive = false; this.ents.delete(e.id);
    const d = e.def, t = this.teams[e.team]; if (!silent && !own) t.losses++;
    if (d.kind === 'building') this.markBuilding(e, -1);
    if (e.bomb) e.bomb = null;
    if (e.prod) { const p = this.get(e.prod); if (p) this.kill(p, true); }
    const fall = !silent && d.air && e.down !== 1 && e.built > .3 ? this.fallOf(e) : null, wx = fall ? fall.x : e.x, wz = fall ? fall.z : e.z; // a shot-down aircraft lies where it comes down
    this.emit({k: 'die', at: this.t, id: e.id, team: e.team, type: e.type, x: e.x, y: e.y, z: e.z, size: d.size, domain: d.domain, silent, built: e.built, fall, yaw: e.yaw, f: e.f});
    if (silent) return;
    if (e.built > .3 && !own) {
      const wm = d.cost.m * (d.kind === 'building' ? .4 : .5) * e.built;
      if (wm > 4 && !d.sea && !d.wall && e.layer !== 'sub' && !e.wet && this.ground(wx, wz) > -3) { const old = []; for (const f of this.features.values()) if (f.kind === 'wreck') old.push(f); if (old.length > 60) { this.features.delete(old[0].id); this.emit({k: 'unfeature', id: old[0].id}); } this.addFeature({kind: 'wreck', from: this.t + (fall ? fall.T : 0), x: wx, z: wz, m: wm, e: 0, r: d.size * .5, src: e.type, f: e.f, team: e.team, yaw: e.yaw, size: d.size}); }
    }
    const boom = d.deathAoe ? {aoe: d.deathAoe, dmg: d.deathAoe * (d.commander ? 16 : 14)} : d.commander ? {aoe: 110, dmg: 2600} : d.deathBoom ? {aoe: d.size * d.deathBoom, dmg: 1500 * d.deathBoom} : null;
    if (boom && this.teams[e.team].out) this.emit({k: 'bigboom', at: this.t, x: e.x, y: e.y, z: e.z, aoe: boom.aoe}); // what a beaten team leaves behind hurts nobody
    else if (boom) { this.pending.push({t: this.t + .05, x: e.x, y: e.y, z: e.z, dmg: boom.dmg, aoe: boom.aoe, team: -1, tgt: 0, all: true, spare: own && !this.ff ? e.team : -1, w: {ground: true, sea: true, sub: true}, src: 0}); this.emit({k: 'bigboom', at: this.t, x: e.x, y: e.y, z: e.z, aoe: boom.aoe}); }
    if (d.commander && this.teams[e.team].commander === e.id) this.teams[e.team].commander = null;
  }
  checkWin() {
    if (this.t < 2 || this.over || this.sandbox >= 0) return;
    for (const t of this.teams) {
      if (!t.alive) continue;
      let lost;
      if (this.mode === 'commander') lost = !t.commander || !this.get(t.commander);
      else lost = !this.list.some(e => e.alive && e.team === t.i && e.built >= 1);
      if (lost) { t.alive = false; t.outT = this.t; this.msg(t.i, `${t.name} has been defeated`, 'bad'); this.emit({k: 'defeat', team: t.i, side: t.side}); }
    }
    // the last side wins; a beaten team waits for its friends. winner: its first living team, side: the alliance, both -1 when nobody is left
    const L = this.sides.filter(S => S.t.some(t => t.alive)); if (L.length < Math.min(2, this.sides.length)) { const S = L[0]; this.over = {winner: S?.t.find(t => t.alive).i ?? -1, side: S?.side ?? -1, t: this.t}; this.emit({k: 'over', winner: this.over.winner, side: this.over.side}); return; }
    // the match goes on without the beaten team: all it had blows up within some seconds, one after the other
    for (const t of this.teams) if (!t.alive && (!t.out || this.tick % 20 === 0)) { t.out = true; let n = 0; for (const e of this.list) if (e.alive && e.team === t.i && !e.doom) e.doom = this.t + 1 + (n++ % 40) * .15; }
  }
  stats() {
    const per = this.teams.map(t => ({faction: t.faction, m: Math.round(t.m), e: Math.round(t.e), mIn: +t.mIn.toFixed(1), eIn: +t.eIn.toFixed(1), mOut: +t.mOut.toFixed(1), eOut: +t.eOut.toFixed(1), tech: t.tech, name: t.name, side: t.side, units: 0, buildings: 0, building: 0, kills: t.kills, losses: t.losses, alive: t.alive, commander: !!t.commander}));
    for (const e of this.list) if (e.alive) { const p = per[e.team]; if (e.built < 1) p.building++; else if (e.def.kind === 'unit') p.units++; else p.buildings++; }
    return {t: +this.t.toFixed(1), ents: this.list.length, features: this.features.size, pending: this.pending.length, over: this.over, day: +this.env.day.toFixed(2), sunElev: +this.env.sunElev.toFixed(2), wind: +this.env.windStrength.toFixed(2), teams: per};
  }
}
