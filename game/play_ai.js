// Playtest AI: plays one team through the same command API as the player (sim.order, queueUnit, startUpgrade...).
// Economy first, then tech, always with a home guard; attacks in squads that gather, travel together and fall back when beaten.
// The commander stays near home, builds, and retreats to be repaired when hurt.
import {getDef} from './play_data.js';

// bonus: income multiplier. first: earliest attack (s). wave0/grow: squad strength (metal value). maxFac: factories. tech: how eager to climb tiers.
// maxTier: highest tier it climbs to. army: most fighting units. flanks: attacks from several sides. retreat: hit-point share at which a unit pulls out (0 = never).
// hunt: second from which strong squads go for the commander. waveMax: strongest single attack (metal value).
// scout: seconds between scouting trips (0 = never). fronts: squads that attack at the same time from different sides. raid: small squads hunt extractors.
// pace: how briskly the economy grows (engineers, energy, reach for deposits).
// expand: second from which it founds further bases. info: what differs, in plain words (shown in the match setup).
export const DIFFICULTY = {
  beginner: {label: 'Beginner', info: 'Half income, slow to decide, first small attack after 13 min, basic units only', think: 5.5, bonus: .5, wave0: 200, grow: 1.1, first: 780, gap: 240, maxFac: 1, build: 2, pace: 0.45, tech: 2.2, strikes: 1e9, maxTier: 1, army: 14, flanks: false, retreat: 0, hunt: 2400, waveMax: 700, scout: 0, fronts: 1, raid: false, expand: 1e9},
  easy: {label: 'Easy', info: '70% income, small attacks after 9 min, up to tier 2', think: 3.2, bonus: .7, wave0: 300, grow: 1.2, first: 540, gap: 160, maxFac: 2, build: 4, pace: 0.7, tech: 1.6, strikes: 1e9, maxTier: 2, army: 30, flanks: false, retreat: 0, hunt: 1800, waveMax: 2200, scout: 0, fronts: 1, raid: false, expand: 720},
  normal: {label: 'Normal', info: 'Same income as you, attacks after 6 min, all tiers', think: 1.4, bonus: 1, wave0: 750, grow: 1.45, first: 360, gap: 75, maxFac: 4, build: 8, pace: 1, tech: 1, strikes: 120, maxTier: 4, army: 120, flanks: true, retreat: .25, hunt: 1140, waveMax: 18000, scout: 120, fronts: 1, raid: false, expand: 300},
  hard: {label: 'Hard', info: '+20% income, quick, scouts often, attacks from two sides, raids extractors', think: .9, bonus: 1.2, wave0: 850, grow: 1.5, first: 270, gap: 60, maxFac: 5, build: 10, pace: 1.1, tech: .88, strikes: 60, maxTier: 4, army: 120, flanks: true, retreat: .32, hunt: 1000, waveMax: 22000, scout: 75, fronts: 2, raid: true, expand: 240},
  expert: {label: 'Expert', info: '+50% income, very quick, attacks on three fronts, early second base', think: .65, bonus: 1.5, wave0: 900, grow: 1.55, first: 230, gap: 48, maxFac: 6, build: 12, pace: 1.2, tech: .78, strikes: 35, maxTier: 4, army: 130, flanks: true, retreat: .35, hunt: 900, waveMax: 26000, scout: 50, fronts: 3, raid: true, expand: 200},
  brutal: {label: 'Brutal', info: 'Double income, reacts at once, attacks on three fronts without a break', think: .45, bonus: 2, wave0: 1000, grow: 1.6, first: 200, gap: 36, maxFac: 7, build: 14, pace: 1.3, tech: .68, strikes: 20, maxTier: 4, army: 140, flanks: true, retreat: .35, hunt: 800, waveMax: 30000, scout: 35, fronts: 3, raid: true, expand: 170}
};
const pick = a => a[Math.floor(Math.random() * a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ring = (h, r) => { const a = Math.random() * 6.28; return {x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r}; };
const FAMS = ['bot_lab', 'tank_factory', 'airfield', 'harbor', 'sub_yard', 'naval_platform'];
const windySmall = s => (s.w.wind?.strength ?? .6) > .28;
const famOf = id => FAMS.find(f => id.startsWith(f));

export class AI {
  constructor(sim, team, diff = 'normal') {
    this.sim = sim; sim.careful?.add(team); sim.teams[team].cpu = true; this.team = team; this.D = DIFFICULTY[diff] || DIFFICULTY.normal; this.t = Math.random(); this.waves = 0; this.squads = []; this.noSpot = new Map();
    const s = sim.w.starts[team]; this.home = {x: s.x, z: s.z}; this.sites = [this.home];
    const e = sim.w.starts.find((_, i) => i !== team && i < sim.teams.length) || {x: -s.x, z: -s.z}; this.enemyHome = {x: e.x, z: e.z};
    const dx = this.enemyHome.x - s.x, dz = this.enemyHome.z - s.z, L = Math.hypot(dx, dz) || 1; this.fwd = [dx / L, dz / L]; this.far = L;
    this.lastAttack = -999; this.airSeen = 0; this.navalSeen = 0; this.siloSeen = false;
    // which kinds of units can reach the enemy base at all
    const reach = lay => { const p = sim.nav.path(lay, s.x, s.z, e.x, e.z); if (!p) return false; const q = p[p.length - 1]; return Math.hypot(q[0] - e.x, q[1] - e.z) < (sim.nav.partial ? 110 : 130); };
    this.reach = {land: reach('land'), hover: reach('hover'), amphib: reach('amphib'), air: true};
    // ships: a stretch of water that lies within gun range of the enemy base and can be reached from a harbour site this side can walk to
    const W = this.waterWay('sea'), U = this.waterWay('sub'); this.reach.sea = !!W; this.reach.sub = !!U && !!W;
    this.water = W?.a || this.waterSpot(this.home, 330); this.enemyWater = W?.b || this.waterSpot(this.enemyHome, 260);
    this.navalMap = this.reach.sea; this.landMap = this.reach.land; this.cut = !this.landMap && !this.navalMap; // cut: only hover and amphibious units (tier 2) get across
    this.shore = W ? dist(W.b, this.enemyHome) : 0;
  }
  get f() { return this.sim.teams[this.team].faction; }
  waterWay(L) {
    const n = this.sim.nav, A = n.area(L).id, h = n.h, near = new Map(), scan = (c, R, f) => { const k = Math.ceil(R / n.cell), i0 = n.ci(c.x), j0 = n.cj(c.z); for (let j = Math.max(4, j0 - k); j <= Math.min(n.n - 5, j0 + k); j += 2) for (let i = Math.max(4, i0 - k); i <= Math.min(n.n - 5, i0 + k); i += 2) { const q = j * n.n + i, id = A[q]; if (!id || h[q] > -5) continue; const w = Math.ceil(16 / n.cell); if (h[q + w] > -4 || h[q - w] > -4 || h[q + w * n.n] > -4 || h[q - w * n.n] > -4) continue; const [x, z] = n.center(i, j), d = Math.hypot(x - c.x, z - c.z); if (d < R) f(id, d, x, z); } };
    scan(this.enemyHome, 340, (id, d, x, z) => { const o = near.get(id); if (!o || d < o.d) near.set(id, {d, x, z}); }); if (!near.size) return null;
    let best = null, bs = 1e9; scan(this.home, Math.min(700, this.far * .5), (id, d, x, z) => { const o = near.get(id); if (o && d + o.d * .5 < bs) { bs = d + o.d * .5; best = {a: {x, z}, b: {x: o.x, z: o.z}}; } }); return best;
  }
  waterSpot(c, R) { const s = this.sim; for (let r = 40; r < R; r += 20) for (let a = 0; a < 6.28; a += .35) { const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (s.inBounds(x, z, 40) && s.ground(x, z) < -5 && s.ground(x + 18, z) < -4 && s.ground(x - 18, z) < -4 && s.ground(x, z + 18) < -4 && s.ground(x, z - 18) < -4) return {x, z}; } return null; }
  front(d) { return {x: this.home.x + this.fwd[0] * d, z: this.home.z + this.fwd[1] * d}; }
  back(d) { return {x: this.home.x - this.fwd[0] * d + (Math.random() - .5) * 70, z: this.home.z - this.fwd[1] * d + (Math.random() - .5) * 70}; }

  update(dt) {
    if (this.sim.over) return;
    this.t -= dt; if (this.t > 0) return; this.t = this.D.think * (.8 + Math.random() * .4);
    const s = this.sim, T = s.teams[this.team], all = s.list.filter(e => e.alive && e.team === this.team);
    if (!T.alive) return;
    const units = all.filter(e => e.def.kind === 'unit' && e.built >= 1), blds = all.filter(e => e.def.kind === 'building'), done = blds.filter(b => b.built >= 1), facs = done.filter(b => b.def.factory);
    // counts include unfinished buildings and queued build orders
    const n = new Map(), add = k => n.set(k, (n.get(k) || 0) + 1);
    for (const e of all) { add(e.type); for (const o of e.orders) if (o.type === 'build' && !o.eid) add(o.id); }
    const count = (...ids) => ids.reduce((a, k) => a + (n.get(k) || 0), 0);
    const fam = k => { let c = 0; for (const [id, v] of n) if (id.startsWith(k)) c += v; return c; };
    const c = this.c = {s, T, all, units, blds, done, facs, count, fam, cmd: units.find(u => u.def.commander), enemies: s.list.filter(e => e.alive && e.team !== this.team && s.detect(this.team, e))};
    let air = 0, nav = 0; for (const e of c.enemies) { if (e.def.air && e.def.armed) air++; if (e.def.sea && e.def.armed) nav++; if (e.def.silo) this.siloSeen = true; }
    this.airSeen = Math.max(this.airSeen * .985, air); this.navalSeen = Math.max(this.navalSeen * .985, nav);
    c.threat = this.threat(c);
    // attacks that no longer achieve anything (fleet cannot reach inland, walls of guns...): switch to air power
    { const n = this.known().filter(e => e.def.kind === 'building').length; if (n !== this.lastN) { if (n < (this.lastN ?? 0)) this.progT = s.t; this.lastN = n; } this.stale = s.t > 1000 && s.t - Math.max(700, this.progT || 0) > 240; }
    c.armyV = units.reduce((a, u) => a + (u.def.armed && !u.def.commander && this.reach[u.def.domain] ? u.def.cost.m : 0), 0); c.armyWant = (300 + T.mIn * Math.min(120, 20 + s.t * .08)) * (this.squads.length ? 1.6 : 1.15);
    T.armyShare = s.t < 170 ? .25 : c.threat ? .78 : s.t > 1080 ? .7 : c.armyV < c.armyWant * .3 ? .6 : c.armyV < c.armyWant ? .5 : .3;
    this.yards = blds.filter(b => /harbor|sub_yard|naval/.test(b.type));
    this.power2(c); this.commander(c);
    // engineers under fire run home instead of building on
    if (this.D.pace > .5) for (const b of units) if (b.def.builder && !b.def.commander && !b.upgrade) { if (b.fleeing) { if (s.t - b.fleeing > 9 || dist(b, this.home) < 60) b.fleeing = 0; } else if (s.t - b.lastHit < 3 && dist(b, this.home) > 90 && b.def.domain !== 'sea') { b.fleeing = s.t; s.order([b.id], {type: 'move', x: this.home.x - this.fwd[0] * 25, z: this.home.z - this.fwd[1] * 25}); } }
    // new jobs only for builders without one; guards are re-checked now and then
    for (const b of units) if (b.def.builder && !b.upgrade && !b.fleeing) { if (b.orders.length && !(b.orders[0].type === 'guard' && Math.random() < .3)) continue; if (b.def.commander && c.threat && dist(b, c.threat) < 150) continue; this.job(b, c); }
    this.upgrades(c); this.production(c); this.army(c); this.scout(c); this.strategic(c);
  }
  // energy crisis: sensors and jammers off first, then shields while nobody attacks; back on when the store has recovered
  power2(c) {
    const {s, T} = c; s.autoPower?.(this.team); if (!s.setPower) return; const low = T.e < T.eMax * .04 && T.eIn < T.eOut + 5, ok = T.e > T.eMax * .35; if (!low && !ok) return; if (s.t - (this.powT || -99) < 6) return;
    const use = c.done.filter(e => e.def.upkeep.e > 0 && !e.def.extractor && !e.def.converter && (e.off ? 1 : 0) === (ok ? 1 : 0) && (!low || !(e.def.shield && c.threat))).sort((a, b) => (a.def.shield ? 1 : 0) - (b.def.shield ? 1 : 0) || b.def.upkeep.e - a.def.upkeep.e)[0];
    if (use) { this.powT = s.t; s.setPower([use.id], ok); }
  }
  threat(c) { let best = null, bd = 230; for (const e of c.enemies) { if (!e.def.armed || e.built < 1 || e.def.kind !== 'unit') continue; const d = dist(e, this.home); if (d < bd) { bd = d; best = e; } } return best; }

  // ---------- commander: useful, but never far from home, and never fights hurt ----------
  commander(c) {
    const s = c.s, u = c.cmd; if (!u || u.upgrade) return; const hp = u.hp / u.def.hp;
    let danger = 0, near = null; for (const e of c.enemies) if (e.def.armed && e.built >= 1 && dist(e, u) < Math.min(320, e.def.maxRange + 60) && e.def.weapons.some(w => w.ground)) { danger += e.def.cost.m * (e.hp / e.def.hp); if (!near || dist(e, u) < dist(near, u)) near = e; }
    let guard = 0; for (const e of c.all) if (e.def.armed && !e.def.commander && e.built >= 1 && dist(e, u) < 140) guard += e.def.cost.m * (e.def.kind === 'building' ? 2 : 1);
    const mine = guard + 700 * u.def.tier * hp, flee = (hp < .5 && s.t - u.lastHit < 12) || danger > mine;
    if (flee) {
      // away from the attacker, but inside the base: behind the home point
      const cover = near?.def.air ? c.done.filter(b => b.def.weapons.some(w => w.air) && dist(b, this.home) < 170).sort((a, b) => dist(a, u) - dist(b, u))[0] : null; // run to anti-air cover from aircraft
      const p = cover ? {x: cover.x + 9, z: cover.z + 9} : near ? {x: this.home.x + (this.home.x - near.x) * .35, z: this.home.z + (this.home.z - near.z) * .35} : this.back(55);
      if (!u.fleeing || !u.orders.length) { u.fleeing = s.t; s.order([u.id], {type: 'move', x: Math.max(s.w.x0 + 25, Math.min(s.w.x0 + s.w.size - 25, p.x)), z: Math.max(s.w.z0 + 25, Math.min(s.w.z0 + s.w.size - 25, p.z))}); }
    } else if (u.fleeing && (s.t - u.lastHit > 8 || hp > .7)) { u.fleeing = 0; u.orders.length = 0; }
    else if (!u.fleeing && dist(u, this.home) > (u.orders[0]?.type === 'build' && !c.threat ? 350 : 240) && u.orders[0]?.type !== 'move') s.order([u.id], {type: 'move', x: this.home.x, z: this.home.z});
    if (hp < .75) { const helper = c.units.filter(b => b.def.builder && b !== u && !b.def.sea && dist(b, u) < 260 && b.orders[0]?.target !== u.id).sort((a, b) => dist(a, u) - dist(b, u))[0]; const n = c.units.filter(b => b.def.builder && b.orders[0]?.target === u.id).length; if (helper && n < 2) s.order([helper.id], {type: 'repair', target: u.id}); }
  }

  // ---------- building ----------
  tryBuild(b, id, near, r = 170, step) {
    if (!near) return false;
    const s = this.sim, key = id + '|' + (b.def.sea ? 's' : 'l'); if ((this.noSpot.get(key) || 0) > s.t || !this.legal.has(id)) return false;
    const d = getDef(id, this.f); if (!d) return false;
    const yaw = Math.round(Math.atan2(this.fwd[0], this.fwd[1]) / (Math.PI / 2)) * Math.PI / 2;
    const wet = d.floats && this.water && near === this.water, far = d.placement === 'water' || d.placement === 'shore' || wet;
    let turn = 0; const land = d.factory && !far && !d.produces.every(q => getDef(q, this.f)?.air), yard = p => { let n = 0; for (const f of [10, 26, 42]) for (const q of [-12, 0, 12]) { const S = Math.sin(p.yaw || 0), C = Math.cos(p.yaw || 0), D = this.size(d)[0] / 2 + f; if (s.nav.okAt('land', p.x + S * D + C * q, p.z + C * D - S * q)) n++; } return n > 7; };
    const good = p => (!b.def.commander || dist(p, this.home) < (far && d.factory ? 330 : 210)) && (!land || yard(p)) && (!far || this.canReach(b, p, d)) && (d.factory || s.ground(p.x, p.z) > -1 || !this.yards?.some(y => dist(y, p) < 62)) && this.tidy(p, d), at = (n, R, z) => s.findSpot(this.team, id, n.x, n.z, R, d.factory ? yaw + turn : 0, step ?? (d.factory ? 22 : 9), good, z); // keep the water in front of shipyards free
    // in its own zone first, then in a further base, then anywhere tidy
    const Z = wet ? null : this.zone(d); s.wantWet = wet; let spot = !far && !d.factory && !d.armed && (d.group === 'eco' || d.converter) && (!d.extractor || (s.w.metalKind === 'everywhere' && /^metal_ex/.test(id))) && d.placement !== 'vent' && d.footprint[0] <= 14 ? this.block(b, id, d, near, r) : null; spot ||= at(near, r, Z);
    if (!spot && d.factory && !far) for (const k of [1, -1, 2]) { turn = k * Math.PI / 2; if ((spot = at(near, r, null))) break; } s.wantWet = false; // little room: let the door face another way
    if (!spot && Z && dist(near, this.home) < 220) { for (let i = this.sites.length - 1; i > 0 && !spot; i--) if (dist(b, this.sites[i]) < 500) spot = at(this.sites[i], 130, Z); if (!spot) { (this.full ??= {})[d.factory ? 'f' : 'e'] = s.t; spot = at(near, r, null); } }
    if (!spot || !this.canReach(b, spot, d)) { if (!wet && !d.extractor) this.tightT = s.t + 60; this.noSpot.set(key, s.t + 25); return false; } // no site now: look again later instead of scanning every turn
    s.order([b.id], {type: 'build', id, x: spot.x, z: spot.z, yaw: spot.yaw ?? 0}); return true;
  }
  // small power plants, converters and stores stand in tidy blocks of nine (big ones: four), with a street all round the block
  block(b, id, d, near, R) {
    const s = this.sim, L = this.blocks ??= [], [w] = d.footprint, n = w > 10 ? 2 : 3, p = d.extractor ? 13 : w + 2, half = (n * p) / 2, own = (x, z) => this.c.blds.some(o => Math.abs(o.x - x) < 3 && Math.abs(o.z - z) < 3);
    for (let i = L.length - 1; i >= 0; i--) if (s.t - L[i].t > 120 && !this.c.blds.some(o => Math.abs(o.x - L[i].x) < L[i].h && Math.abs(o.z - L[i].z) < L[i].h) && !this.c.units.some(u => u.orders[0]?.type === 'build' && Math.abs(u.orders[0].x - L[i].x) < L[i].h && Math.abs(u.orders[0].z - L[i].z) < L[i].h)) L.splice(i, 1);
    const cell = (q, k) => ({x: q.x + (k % n - (n - 1) / 2) * p, z: q.z + ((k / n | 0) - (n - 1) / 2) * p}), next = q => { for (let k = 0; k < n * n; k++) { const c = cell(q, k); if (own(c.x, c.z) || s.reserved(this.team, c.x, c.z, -4)) continue; const o = s.canPlace(this.team, id, c.x, c.z, 0, null, true); if (o.ok) return o; } return null; };
    for (const q of L) if (q.w === w && q.wet === !!b.def.sea && dist(q, near) < R + 60) { const o = next(q); if (o && (!b.def.commander || dist(o, this.home) < 210) && this.canReach(b, o, d)) return o; }
    const Z = this.zone(d); for (let r = 0; r <= R; r += 16) { const m = Math.max(1, Math.round(r * 6.28 / 22)), off = Math.random() * 6.28; for (let k = 0; k < m; k++) {
      const a = off + k / m * 6.28, q = {x: Math.round((near.x + Math.cos(a) * r) / 4) * 4, z: Math.round((near.z + Math.sin(a) * r) / 4) * 4, h: half, w, t: s.t, wet: !!b.def.sea}; if ((Z && !Z(q.x, q.z)) || !this.tidy(q, d, n * p - 2)) continue;
      let ok = 0; for (let k = 0; k < n * n; k++) { const c = cell(q, k); if (s.canPlace(this.team, id, c.x, c.z, 0, null, true).ok) ok++; else if (k - ok > n) break; } if (ok < n * n - n + 1) continue; const o = next(q); if (o && (!b.def.commander || dist(o, this.home) < 210) && this.canReach(b, o, d)) { L.push(q); return o; } } }
    return null;
  }
  // zones of a base, seen from its centre toward the enemy: economy behind, factories with their lanes in front, guns in a ring outside. null = goes anywhere
  zone(d) {
    const plate = this.sim.w.metalKind === 'everywhere' && d.extractor; if (d.wall || (/node|vent|water|shore/.test(d.placement) && !plate)) return null;
    const eco = d.group === 'eco' || d.solar || d.wind || d.converter || plate, gun = d.armed && d.size < 14 && !d.silo && d.weapons.some(w => w.ground), aa = d.armed && !gun; if (!d.factory && !eco && !gun && !aa) return null;
    return (x, z) => {
      let h = this.home, bd = 1e9; for (const q of this.sites) { const v = Math.hypot(q.x - x, q.z - z); if (v < bd) { bd = v; h = q; } }
      const f = (x - h.x) * this.fwd[0] + (z - h.z) * this.fwd[1], q = Math.abs((x - h.x) * this.fwd[1] - (z - h.z) * this.fwd[0]);
      if (d.factory) return f > -10; if (eco) return f < -14 || q > 170; const yard = f > -12 && f < 100 && q < 125; return gun ? !yard && bd > 78 : !yard || q > 100;
    };
  }
  // its own town plan, stricter than the placement rules: streets between buildings, room for the biggest tier of a factory and a free yard before its door
  size(def) { let d = def; while (def.factory && d.upgradeTo) { const n = getDef(d.upgradeTo, this.f); if (!n) break; d = n; } return d.footprint || [8, 8]; }
  tidy(p, d, full = 0) {
    if (d.wall || d.placement === 'vent' || (d.placement === 'node' && this.sim.w.metalKind !== 'everywhere')) return true; const [w, h] = full ? [full, full] : this.size(d), tight = this.sim.t < (this.tightT || 0);
    if (!d.extractor || full) for (const q of this.blocks || []) { const g = d.factory ? 24 : tight ? 8 : 14; if (Math.abs(q.x - p.x) < q.h + w / 2 + g && Math.abs(q.z - p.z) < q.h + h / 2 + g) return false; }
    for (const o of this.c.blds) {
      if (o.def.wall || o.def.mine) continue; const [ow, oh] = this.size(o.def), dx = Math.abs(o.x - p.x) - (w + ow) / 2, dz = Math.abs(o.z - p.z) - (h + oh) / 2, gap = d.extractor && o.def.extractor ? 0 : d.factory && o.def.factory ? 32 : d.factory || o.def.factory ? 22 : tight ? 7 : Math.max(w, ow) > 12 ? 16 : 11;
      if (dx < gap && dz < gap) return false;
      for (const [f, q, qw] of [[o, p, w], [{def: d, x: p.x, z: p.z, yaw: p.yaw ?? 0}, o, ow]]) if (f.def.factory && !/airfield/.test(f.def.id)) { const fx = Math.sin(f.yaw || 0), fz = Math.cos(f.yaw || 0), rx = q.x - f.x, rz = q.z - f.z, along = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx), R = this.size(f.def)[0] / 2; if (along > 0 && along < R + 46 + qw / 2 && side < R * .7 + qw / 2) return false; }
    }
    return true;
  }
  canReach(b, p, d) {
    if (b.def.air) return true; const n = this.sim.nav, L = this.sim.navLayer(b.def), e = n.ends(L, b.x, b.z, b.x, b.z); if (!e) return false;
    const id = n.area(L).id, me = id[e.S], r = (b.def.buildRange + d.size * .5 - 3) / n.cell; return !!n.search(n.ci(p.x), n.cj(p.z), Math.floor(r), k => id[k] === me); // some ground it can walk to lies within its reach
  }
  // energy the economy should have for its metal income
  energy(b, c) {
    if (c.T.e > c.T.eMax * .55 && this.nightProof(c) > c.T.eOut * 1.2 && c.s.t > 300) return false; // plenty already
    const {T, s} = c, tier = T.tech, site = b.def.sea ? {x: b.x, z: b.z} : this.back(35 + Math.random() * 40), R = 190;
    // one big plant at a time: everybody helps with it
    { const w = c.blds.find(x => x.built < 1 && x.def.income?.e >= 900 && dist(x, b) < 420 && this.canReach(b, x, x.def)); if (w) { s.order([b.id], {type: 'repair', target: w.id}); return true; } if (c.count('apex_reactor', 'adv_fusion', 'fusion_reactor') > c.blds.filter(x => x.built >= 1 && x.def.income?.e >= 900).length) return this.tryBuild(b, windySmall(s) ? 'wind_turbine' : 'solar_tracker', site, R); }
    if (tier >= 4 && T.mIn > 90 && this.tryBuild(b, 'apex_reactor', site, R)) return true;
    if (tier >= 3 && T.mIn > 45 && this.tryBuild(b, 'adv_fusion', site, R)) return true;
    if (tier >= 2 && Math.random() < .6 && this.tryBuild(b, 'geothermal_plant', this.home, 260)) return true;
    if (tier >= 2 && T.mIn > 28 && this.tryBuild(b, 'fusion_reactor', site, R)) return true;
    // small generators stop making sense once engineers build reactors: spend the time elsewhere
    const small = c.count('solar_tracker', 'wind_turbine', 'tidal_generator'); if (tier >= 2 && small >= 26 && T.eIn > T.eOut * .8) return false; if (small >= 40) return false;
    // half of every day is night: wind turns through it, the sun needs a store that carries the base to the morning
    const windy = s.w.wind?.strength ?? .6, wind = windy > .28 && Math.random() < .92; let sun = 0, store = 0; for (const e of c.blds) { if (e.def.solar) sun += e.def.income.e; if (/energy_storage/.test(e.type)) store += e.def.storage?.e || 0; }
    if (sun > 200 && store < Math.min(60000, sun * 22 - 2500) && T.eIn > T.eOut && T.m > 60 && (tier >= 2 && sun > 1500 && this.tryBuild(b, 'adv_energy_storage', site, R) || this.tryBuild(b, 'energy_storage', site, R))) return true;
    if (tier >= 2 && T.mIn > 9 && this.tryBuild(b, wind ? 'adv_wind_turbine' : 'adv_solar', site, R)) return true;
    if (this.tryBuild(b, wind ? 'wind_turbine' : 'solar_tracker', site, R)) return true;
    return this.tryBuild(b, 'solar_tracker', site, R) || this.tryBuild(b, 'wind_turbine', site, R) || this.tryBuild(b, 'tidal_generator', this.water, 140);
  }
  // average energy over a day: solar gives nothing at night, so the present income alone is misleading
  nightProof(c) { const T = c.T, el = c.s.env.sunElev; let sun = 0; for (const e of c.done) if (e.def.solar) sun += e.def.income.e; const now = sun * Math.max(0, Math.sin(el)) * .95; return Math.max(0, T.eIn - now) + sun * (T.eMax > sun * 18 ? .38 : .25); }
  job(b, c) {
    const {s, T, count, fam, facs, blds} = c, t = s.t, h = this.home, tier = T.tech, cmd = b.def.commander; this.legal = new Set(s.legalBuilds(b));
    const here = {x: b.x, z: b.z}, mex = count('metal_extractor', 'adv_metal_extractor', 'apex_extractor'), solar = count('solar_tracker', 'wind_turbine', 'tidal_generator');
    // finish abandoned frames first
    const frame = blds.find(x => x.built < 1 && dist(x, b) < (cmd ? 150 : 260) && !c.units.some(u => u !== b && u.def.builder && u.orders[0]?.eid === x.id) && this.canReach(b, x, x.def));
    if (frame) { s.order([b.id], {type: 'repair', target: frame.id}); return; }
    // units that came home damaged and buildings under repair
    if (!cmd && t > 240 && !(b.def.sea && this.landMap)) { const hurt = c.all.find(x => x !== b && x.built >= 1 && !x.upgrade && x.hp < x.def.hp * (x.def.kind === 'unit' ? .8 : .6) && x.def.cost.m >= 100 && s.t - x.lastHit > 5 && dist(x, this.home) < 190 && !(x.def.kind === 'unit' && x.orders.length && !x.healing) && c.units.filter(u => u.def.builder && u.orders[0]?.target === x.id).length < (x.def.cost.m > 1500 ? 3 : 1) && this.canReach(b, x, {size: x.def.size})); if (hurt) { s.order([b.id], {type: 'repair', target: hurt.id}); return; } }
    // opening: 2 extractors, 2 power, factory, more extractors
    const totalF = FAMS.reduce((a, k) => a + fam(k), 0), nodesNear = cmd ? 150 : (230 + t * .9) * Math.min(1, this.D.pace + .1), frontier = {x: (cmd ? h.x : (here.x + h.x) / 2), z: (cmd ? h.z : (here.z + h.z) / 2)};
    if (mex < 2 && this.tryBuild(b, 'metal_extractor', h, 200)) return;
    if (solar < 2 && T.eIn < 200 && this.energy(b, c)) return;
    const pace = this.D.pace, eAvg = this.nightProof(c); const want = Math.max(70, (60 + Math.min(t, 300) * .6) * pace, Math.min(T.mIn * 13 + (T.up || 0), Math.max(T.eOut * 1.35, T.mIn * 7 + 70))); // energy target
    if ((T.e < T.eMax * .15 && T.eIn < T.eOut + 10) || eAvg < want * .7) if (this.energy(b, c)) return;
    if (totalF === 0 && this.factory(b, c)) return;
    // too many projects at once starve each other: join a running one instead of opening the next
    c.starved = T.stall && T.scale < .55 && mex >= 4;
    const help = p => { const f = facs.filter(x => (x.upgrade || (x.prod && s.get(x.prod)?.def[p])) && dist(x, b) < 420).sort((x, y) => (y.upgrade ? 1 : 0) - (x.upgrade ? 1 : 0) || dist(x, b) - dist(y, b)).find(x => this.canReach(b, x, x.def)); if (f) s.order([b.id], {type: 'guard', target: f.id}); return !!f; };
    if (c.starved && t > 180 && Math.random() < (c.threat ? .9 : c.armyV < c.armyWant * .5 ? .6 : .3)) {
      const energyShort = T.e < T.eMax * .12 && T.eIn < want; if (energyShort && this.energy(b, c)) return;
      if (help('armed')) return; const w = blds.filter(x => x.built < 1 && dist(x, b) < 300).sort((x, y) => y.built - x.built).find(x => this.canReach(b, x, x.def)); if (w) { s.order([b.id], {type: 'repair', target: w.id}); return; }
    }
    if (!cmd && b.def.tier >= 2 && this.special(b, c)) return;
    const mexGoal = s.w.metalKind === 'everywhere' ? 6 + t / 45 : 99;
    if (mex < mexGoal && Math.random() < .9 && this.tryBuild(b, 'metal_extractor', frontier, nodesNear)) return;
    // better extractors on the same nodes
    if (tier >= 2 && T.mIn > 8 && Math.random() < .75) {
      for (const id of ['apex_extractor', 'adv_metal_extractor']) {
        if (!this.legal.has(id) || (id === 'apex_extractor' && T.mIn < 40)) continue; const busy = blds.filter(x => x.def.extractor && x.upgrade).length; if (busy >= 2 + T.mIn / 30) break;
        const old = blds.filter(x => x.def.extractor && x.def.upgradeTo === id && x.built >= 1 && !x.upgrade && dist(x, b) < 330 && this.canReach(b, x, x.def)).sort((x, y) => dist(x, b) - dist(y, b))[0];
        if (old) { s.order([b.id], {type: 'build', id, x: old.x, z: old.z, yaw: 0}); return; }
      }
    }
    // full energy and an empty metal store: converters come before more generators
    if (T.e > T.eMax * .85 && T.m < T.mMax * .1 && T.eIn > T.eOut + 60) { if (tier >= 2 && T.eIn - T.eOut > 300 && this.tryBuild(b, 'adv_metal_maker', this.back(55), 190)) return; if (t > 360 && count('metal_maker') < Math.min(12, t / 90) && this.tryBuild(b, 'metal_maker', this.back(55), 190)) return; }
    if (eAvg < want && this.energy(b, c)) return;
    // several builders on one big site finish it sooner than several half-built sites
    { const w = blds.filter(x => x.built < 1 && x.def.buildTime > 5000 && dist(x, b) < 200 && c.units.filter(u => u.def.builder && (u.orders[0]?.target === x.id || u.orders[0]?.eid === x.id)).length < 2 + tier).sort((x, y) => dist(x, b) - dist(y, b)).find(x => this.canReach(b, x, x.def)); if (w && Math.random() < .6) { s.order([b.id], {type: 'repair', target: w.id}); return; } }
    // tier 3 and 4 upgrades are huge: up to four builders help the leading factory
    { const big = facs.find(x => x.upgrade && x.def.tier >= 2); if (big && c.units.filter(u => u.def.builder && u.orders[0]?.target === big.id).length < 4 && this.canReach(b, big, big.def)) { s.order([b.id], {type: 'guard', target: big.id}); return; } }
    // the army comes before luxury: lend build power to a producing factory
    if (t > 200 && c.armyV < c.armyWant && (c.threat || Math.random() < .6)) { const f = facs.filter(x => x.prod && !x.upgrade && dist(x, b) < 300 && s.get(x.prod)?.def.armed).sort((x, y) => dist(x, b) - dist(y, b)).find(x => this.canReach(b, x, x.def)); if (f) { s.order([b.id], {type: 'guard', target: f.id}); return; } }
    if (this.found(b, c)) return; for (let i = 1; i < this.sites.length; i++) if (!cmd && !b.def.sea && !c.starved && dist(b, this.sites[i]) < 520 && Math.random() < .4 && this.outpost(b, c, i)) return;
    if (this.renew(b, c)) return;
    if (this.defence(b, c)) return;
    if (this.factory(b, c)) return;
    // energy to spare: turn it into metal; metal to spare: store it
    if (T.e > T.eMax * .8 && T.eIn > T.eOut * 1.15 + 60) { if (tier >= 2 && T.eIn - T.eOut > 260 && this.tryBuild(b, 'adv_metal_maker', this.back(55), 190)) return; if (T.eIn - T.eOut > 90 && count('metal_maker') < 12 && this.tryBuild(b, 'metal_maker', this.back(55), 190)) return; }
    // wrecks near the base are free metal
    if (T.m < T.mMax * .6 && !b.def.commander && s.t - (this.wreckT || 0) > 8) { this.wreckT = s.t; let w = null, bd = 200; for (const f of s.features.values()) if (f.kind === 'wreck' && f.m > 40 && dist(f, h) < 300 && !c.units.some(u => u.orders[0]?.fid === f.id)) { const d = dist(f, b); if (d < bd) { bd = d; w = f; } } if (w && this.canReach(b, w, {size: 6})) { s.order([b.id], {type: 'reclaim', fid: w.id}); return; } }
    if (T.m > T.mMax * .85 && count('metal_storage') < 3 && Math.random() < .5 && this.tryBuild(b, 'metal_storage', this.back(50), 190)) return;
    if (tier >= 2 && T.mIn > 30 && count('adv_metal_storage') < 1 + (tier > 2 ? 1 : 0) && this.tryBuild(b, 'adv_metal_storage', this.back(60), 190)) return;
    if (tier >= 2 && T.mIn > 25 && count('energy_storage', 'adv_energy_storage') < tier && (this.tryBuild(b, 'adv_energy_storage', this.back(60), 190) || this.tryBuild(b, 'energy_storage', this.back(60), 190))) return;
    // help whatever is being built that matters most
    const jobs = c.done.filter(x => (x.upgrade || (x.def.factory && x.prod)) && dist(x, b) < 420).sort((x, y) => (y.upgrade ? 1 : 0) - (x.upgrade ? 1 : 0) || dist(x, b) - dist(y, b)), f = jobs.find(x => this.canReach(b, x, x.def));
    if (f) { s.order([b.id], {type: 'guard', target: f.id}); return; }
    if (T.eIn < want * 1.8 && !b.def.sea) this.energy(b, c);
  }
  factory(b, c) {
    const {T} = c, fam = k => k === 'harbor' ? c.fam('harbor') + c.fam('naval_platform') : c.fam(k), D = this.D, total = FAMS.reduce((a, k) => a + c.fam(k), 0), max = Math.min(D.maxFac + Math.floor(T.mIn / 55), 1 + Math.floor(T.mIn / 10) + (T.m > T.mMax * .8 ? 1 : 0));
    if ((total >= max && !(this.stale && fam('airfield') < 1)) || (total > 1 && T.mIn < 25 && c.facs.some(f => f.upgrade))) return false;
    const land = this.landMap, wet = this.navalMap && this.water, order = [];
    if (this.stale && fam('airfield') < 2) order.push('airfield');
    if (land) order.push(Math.random() < .5 ? 'bot_lab' : 'tank_factory', 'tank_factory', 'bot_lab', wet ? 'harbor' : 'airfield', 'airfield', wet ? 'sub_yard' : 'tank_factory');
    else if (wet) order.push('harbor', this.reach.hover ? 'tank_factory' : 'airfield', 'airfield', 'sub_yard', 'tank_factory', 'bot_lab', 'harbor');
    else order.push(this.reach.hover || this.reach.amphib ? 'tank_factory' : 'airfield', 'airfield', 'tank_factory', 'bot_lab');
    const first = order.filter(k => fam(k) < 1); order.splice(0, order.length, ...first, ...order.filter(k => fam(k) > 0)); // a family it does not have yet before a second one of the same
    for (const k of order) {
      if (fam(k) > 0 && !(k === 'airfield' && this.stale && fam(k) < 2) && !((k === 'tank_factory' || (!land && (k === 'airfield' || k === 'harbor'))) && total >= 3 && fam(k) < 1 + Math.floor(total / 3))) continue; const sea = /harbor|sub_yard|naval/.test(k);
      if (this.tryBuild(b, k + '_t1', sea ? this.water : this.factorySlot(c), sea ? 170 : 190)) return true;
      if (k === 'harbor' && this.tryBuild(b, 'naval_platform_t1', this.water, 170)) return true;
    }
    return false;
  }
  // factories spread out sideways in front of the base instead of piling up on one spot; a further base gets its own ones
  factorySlot(c) {
    const h = c.facs.length > 2 && this.sites.length > 1 ? this.sites[1 + c.facs.length % (this.sites.length - 1)] : this.home; let best = null, bs = -1e9;
    for (const q of [0, 85, -85, 165, -165]) for (const f of [38, 118]) { const p = {x: h.x + this.fwd[0] * f + this.fwd[1] * q, z: h.z + this.fwd[1] * f - this.fwd[0] * q}; if (!this.sim.inBounds(p.x, p.z, 40) || this.sim.ground(p.x, p.z) < .5) continue; let n = 200; for (const o of c.blds) if (o.def.factory) n = Math.min(n, dist(o, p)); const v = Math.min(n, 95) - Math.abs(q) * .25 - f * .2; if (v > bs) { bs = v; best = p; } }
    return best || this.front(25);
  }
  // a further base: where a group of deposits is already held (or simply free ground on all-metal maps), well away from the enemy
  found(b, c) {
    const s = this.sim, t = s.t; if (t < this.D.expand || this.sites.length >= 4 || b.def.commander || b.def.sea || c.threat || t - (this.foundT || 0) < 40) return false; this.foundT = t;
    const far = p => this.sites.every(q => dist(p, q) > 300) && dist(p, this.enemyHome) > this.far * .42, plate = s.w.metalKind === 'everywhere'; let best = null, bs = 0;
    const cand = plate ? [0, 1, 2, 3, 4, 5].map(k => { const a = Math.atan2(this.fwd[0], this.fwd[1]) + (k - 2.5) * .6; return {x: this.home.x + Math.sin(a) * 360, z: this.home.z + Math.cos(a) * 360}; }).filter(p => s.inBounds(p.x, p.z, 90)) : c.blds.filter(e => e.def.extractor && e.built >= 1);
    for (const p of cand) { if (!far(p) || s.ground(p.x, p.z) < .5) continue; const near = plate ? 2 + Math.random() : (s.w.nodes || []).filter(n => dist(n, p) < 130).length, v = near / (1 + dist(p, this.home) / 900); if (near >= 2 && v > bs && this.canReach(b, p, {size: 20})) { bs = v; best = p; } }
    if (!best) return false; this.sites.push({x: best.x, z: best.z}); return this.outpost(b, c, this.sites.length - 1);
  }
  // what a further base needs first: sight, guns, cover against aircraft; factories follow by factorySlot()
  outpost(b, c, i) {
    const p = this.sites[i], n = f => c.blds.filter(e => dist(e, p) < 150 && f(e.def)).length + c.units.reduce((a, u) => a + u.orders.filter(o => o.type === 'build' && !o.eid && dist(o, p) < 150 && f(getDef(o.id, this.f))).length, 0), gun = {x: p.x + this.fwd[0] * 70, z: p.z + this.fwd[1] * 70};
    if (n(d => d.radar > 0) < 1 && this.tryBuild(b, 'radar_tower', p, 110)) return true;
    if (n(d => d.armed && d.weapons.some(w => w.ground)) < 2 + c.T.tech && this.tryBuild(b, c.T.tech > 1 && this.legal.has('laser_turret') ? pick(['laser_turret', 'heavy_cannon_turret']) : pick(['cannon_turret', 'mg_turret']), gun, 120)) return true;
    return n(d => d.armed && d.weapons.some(w => w.air)) < 1 + (this.airSeen > .5 ? 1 : 0) && this.tryBuild(b, 'aa_turret', p, 110);
  }
  // old small power plants and converters make room once reactors carry the economy
  renew(b, c) {
    const {s, T} = c; if (T.tech < 2 || b.def.sea || s.t - (this.renewT || 0) < 12 || (T.stall && T.e < T.eMax * .3)) return false; const small = c.done.filter(e => /^(solar_tracker|wind_turbine|metal_maker)$/.test(e.type) && !c.units.some(u => u.orders[0]?.target === e.id)); if (small.length < 4) return false;
    const spare = this.nightProof(c) - T.eOut * 1.15; if (!(this.full?.e > s.t - 120) && T.eIn < 1500) return false;
    const o = small.filter(e => dist(e, b) < 260 && (e.def.converter || (e.def.income?.e || 0) * 2 < spare)).sort((x, y) => dist(x, this.home) - dist(y, this.home))[0]; if (!o || !this.canReach(b, o, o.def)) return false; this.renewT = s.t; s.order([b.id], {type: 'reclaim', target: o.id}); return true;
  }
  // one of each: sensors, jammers, shields, heavy guns, missiles, in the order of their price, as soon as the income carries them
  special(b, c) {
    const {s, T, count} = c, k = this.D.pace; if (T.tech < 2 || (T.stall && T.scale < .3) || s.t - (this.specT || 0) < 28 / k || (this.D.pace < .6)) return false;
    const L = this.specials ??= Object.entries({advanced_radar: 'h', gatling_tower: 'g', mortar_battery: 'g', flak_battery: 'h', heavy_cannon_turret: 'g', radar_jammer: 'h', laser_turret: 'g', lone_howitzer: 'f', long_cannon: 'f', shield_generator: 'h', long_range_radar: 'h', anti_missile: 'h', rapid_howitzer: 'f', farreach_cannon: 'f', rail_artillery: 'f', plasma_artillery: 'f', satellite_uplink: 'b', missile_silo: 'b', highspan_cannon: 'f', worldspan_cannon: 'f', apex_turret: 'f', orbital_network: 'b', continental_cannon: 'b', doomsday_silo: 'b'}).map(([id, at]) => ({id, at, d: getDef(id, this.f)})).filter(q => q.d).sort((p, q) => p.d.cost.m - q.d.cost.m);
    for (const {id, at, d} of L) { if (count(id) || !this.legal.has(id) || d.cost.m > T.mIn * 75 + T.m * .5 || (d.silo && this.D.tech > 1)) continue; if (d.upkeep.e && T.eIn < T.eOut + d.upkeep.e) continue;
      const p = at === 'h' ? this.home : at === 'b' ? this.back(60) : at === 'g' ? {x: this.front(118).x + this.fwd[1] * (Math.random() - .5) * 160, z: this.front(118).z - this.fwd[0] * (Math.random() - .5) * 160} : this.front(105); if (this.tryBuild(b, id, p, 170)) { this.specT = s.t; return true; } }
    this.specT = s.t - 18; return false;
  }
  defence(b, c) {
    const {s, T, count} = c, t = s.t, tier = T.tech, rich = T.mIn; if (t < 130 || (t < 330 && !c.threat && s.t - (T.alertT || -99) > 60 && c.blds.filter(e => e.def.extractor).length < 9 && s.w.metalKind !== 'everywhere')) return false; // deposits first
    if (c.facs.some(f => f.upgrade) && !c.threat && Math.random() < .7) return false;
    // guns that stand at home do not win: a cap on what goes into them, tighter as the match goes on
    if (!c.threat && t > 900 && c.blds.reduce((a, e) => a + (e.def.armed ? e.def.cost.m : 0), 0) > Math.max(2500, c.armyV * (t > 1500 ? .5 : .8))) return false;
    const base = this.sites.length > 1 && Math.random() < .4 ? pick(this.sites.slice(1)) : this.home, br = base === this.home ? 112 + Math.random() * 30 : 70, fr = {x: base.x + this.fwd[0] * br, z: base.z + this.fwd[1] * br}, q = (Math.random() - .5) * 200; fr.x -= this.fwd[1] * q; fr.z += this.fwd[0] * q;
    if (count('radar_tower', 'advanced_radar', 'long_range_radar') < 1 && this.tryBuild(b, 'radar_tower', this.front(45), 130)) return true;
    { const af = c.facs.filter(f => /^airfield/.test(f.type)), n = c.units.filter(u => u.def.air && u.def.armed).length; if (af.length && n >= 3 && count('air_pad') < Math.min(3, 1 + n / 14 | 0) && this.tryBuild(b, 'air_pad', pick(af), 120)) return true; } // damaged aircraft get mended there
    if (this.water && t > 260 && (this.navalSeen > .5 || t > 700) && count('sonar_station', 'advanced_sonar') < 1 && this.tryBuild(b, 'sonar_station', this.water, 120)) return true;
    const guns = count('mg_turret', 'gatling_tower', 'cannon_turret', 'laser_turret', 'heavy_cannon_turret', 'mortar_battery'), aa = count('missile_turret', 'aa_turret', 'flak_battery'), hurt = s.t - (T.alertT || -99) < 60;
    const want = Math.min(14, 1 + t / 170 + (hurt ? 2 : 0)), wantAA = (this.airSeen > .3 ? 2 + this.airSeen * .6 : 0) + (t > 210 ? 1 : 0) + (t > 480 ? 1 : 0) + tier - 1;
    if (aa < Math.min(9, wantAA) && Math.random() < .7) { const p = Math.random() < .5 ? ring(this.home, 45) : fr; if ((tier >= 2 && rich > 14 && this.tryBuild(b, 'flak_battery', p, 110)) || (Math.random() < .5 && this.tryBuild(b, 'aa_turret', p, 110)) || this.tryBuild(b, 'missile_turret', p, 110) || this.tryBuild(b, 'aa_turret', p, 110)) return true; }
    if (guns < want && Math.random() < .75) {
      const o = tier >= 2 && rich > 14 && this.legal.has('laser_turret') ? ['heavy_cannon_turret', 'laser_turret', 'mortar_battery'] : ['cannon_turret', 'mg_turret', rich > 9 ? 'gatling_tower' : 'mg_turret'];
      if (this.tryBuild(b, pick(o), fr, 110)) return true;
    }
    if (this.navalMap && !this.landMap && t > 300 && !c.starved && Math.random() < .5) { // guns on pontoons: the harbour first, later long barrels over the sea lanes
      const n = f => c.blds.filter(e => e.def.armed && e.def.weapons.some(w => w.ground) && this.sim.ground(e.x, e.z) < -1 && f(e.def)).length; if (n(() => true) < Math.min(6, 1 + t / 300) && this.tryBuild(b, tier > 1 && rich > 18 ? pick(['heavy_cannon_turret', 'laser_turret', 'mortar_battery']) : 'cannon_turret', this.water, 150)) return true;
      if (rich > 30 && tier > 1 && n(d => d.maxRange > 300) < (rich > 80 ? 2 : 1) && (this.tryBuild(b, pick(['farreach_cannon', 'highspan_cannon', 'lone_howitzer']), this.water, 170) || this.tryBuild(b, 'long_cannon', this.water, 170))) return true;
    }
    if (this.water && this.navalSeen > .5 && Math.random() < .6) { if (count('torpedo_launcher') < 4 && this.tryBuild(b, 'torpedo_launcher', this.water, 130)) return true; if (tier >= 2 && rich > 18 && count('coastal_gun') < 2 && this.tryBuild(b, 'coastal_gun', this.water, 170)) return true; if (count('naval_mine_field') < 4 && this.tryBuild(b, 'naval_mine_field', this.water, 150)) return true; }
    if (tier === 2 && rich > 40 && this.legal.has('shield_generator') && count('shield_generator') < 1 && this.tryBuild(b, 'shield_generator', this.front(20), 120)) return true;
    if (tier >= 2 && rich > 20) {
      if (count('advanced_radar', 'long_range_radar') < 1 && this.tryBuild(b, 'advanced_radar', this.home, 120)) return true;
      if (rich > 26 && count('radar_jammer') < 1 && this.tryBuild(b, 'radar_jammer', this.home, 110)) return true;
      if (rich > 32 && count('long_cannon') < 1 + (rich > 70 ? 1 : 0) && this.tryBuild(b, 'long_cannon', this.front(95), 130)) return true;
      if (rich > 45 && count('lone_howitzer') < 1 && this.tryBuild(b, 'lone_howitzer', this.front(80), 130)) return true;
    }
    if (tier >= 3 && rich > 45 && !c.facs.some(f => f.upgrade)) {
      if ((this.siloSeen || rich > 70) && count('anti_missile') < 1 && this.tryBuild(b, 'anti_missile', this.home, 120)) return true;
      if (this.legal.has('shield_generator') && count('shield_generator') < 1 && this.tryBuild(b, 'shield_generator', this.front(20), 120)) return true;
      const big = this.far > 750 ? ['rail_artillery', 'plasma_artillery', 'farreach_cannon'] : ['rapid_howitzer', 'rail_artillery', 'plasma_artillery']; if (big.reduce((a, k) => a + count(k), 0) < Math.min(2, rich / 90)) { const id = this.far * .9 < 520 && Math.random() < .5 ? 'rapid_howitzer' : pick(big); if (this.tryBuild(b, id, this.front(60), 150)) return true; }
      if (rich > 60 && count('missile_silo') < 1 && this.D.tech <= 1 && this.tryBuild(b, 'missile_silo', this.back(50), 160)) return true;
      if (count('satellite_uplink', 'orbital_network') < 1 && rich > 80 && this.tryBuild(b, 'satellite_uplink', this.back(40), 160)) return true;
    }
    if (tier >= 4 && rich > 120) {
      if (count('apex_turret') < 1 && this.tryBuild(b, 'apex_turret', this.front(70), 150)) return true;
      if (count('orbital_network') < 1 && this.tryBuild(b, 'orbital_network', this.back(50), 170)) return true;
      { const L = this.far > 1500 ? 'worldspan_cannon' : this.far > 850 ? 'highspan_cannon' : 'continental_cannon'; if (count('continental_cannon', 'highspan_cannon', 'worldspan_cannon') < 1 && rich > (L === 'worldspan_cannon' ? 330 : L === 'highspan_cannon' ? 230 : 180) && this.tryBuild(b, L, this.home, 190)) return true; } // the shortest gun that still reaches the enemy base
      if (count('doomsday_silo') < 1 && rich > 200 && this.tryBuild(b, 'doomsday_silo', this.back(60), 180)) return true;
    }
    return false;
  }

  // ---------- tech ----------
  upgrades(c) {
    const {s, T, facs} = c, k = this.D.tech, tier = T.tech, m = T.mIn; if (c.threat && dist(c.threat, this.home) < 120) return;
    if (c.all.filter(o => (o.def.factory || o.def.commander) && o.upgrade).length >= 1 + Math.min(3, Math.floor(m / 55))) return;
    const mexN = c.blds.filter(e => e.def.extractor).length, gate = {2: [(s.t > 520 * k || mexN > 13 ? 12 : 22) * k, 230 * k], 3: [34 * k, 560 * k], 4: [90 * k, 1080 * k]};
    // one factory climbs first; the others follow when the economy carries it
    const cand = facs.filter(f => f.def.upgradeTo && getDef(f.def.upgradeTo, f.f)).sort((a, b) => b.def.tier - a.def.tier || this.value(b.type) - this.value(a.type));
    if (cand.length > 2) { const l = cand.splice(1); l.sort((a, b) => a.def.tier - b.def.tier || this.value(b.type) - this.value(a.type)); cand.push(...l); } // after the leader the ones furthest behind, so that every family gets its better units
    for (const f of cand) {
      const to = getDef(f.def.upgradeTo, f.f), g = gate[to.tier], lead = to.tier > tier; if (!g || to.tier > this.D.maxTier || to.tier > tier + 1 || (f.upFail || 0) > s.t) continue;
      // no next tier before engineers exist and the metal income has been modernised
      if (lead && to.tier >= 3) { const eng = c.units.filter(b => b.def.builder && !b.def.commander && b.def.tier >= 2).length, mod = c.count('adv_metal_extractor', 'apex_extractor'); if ((eng < 1 || mod < Math.min(2, c.count('metal_extractor') + mod)) && s.t < g[1] * 1.7) continue; if (to.tier === 4 && (c.count('apex_extractor') < 2 || facs.filter(o => o.def.tier >= 3).length < Math.min(3, facs.length)) && s.t < g[1] * 1.9) continue; }
      if (m < g[0] * (lead ? 1 : 1.35) || s.t < g[1] * (this.cut && to.tier === 2 ? .8 : 1)) continue;
      // never put every factory out of work: followers wait until the army is healthy, the lead waits a while for it too
      const busy = facs.filter(o => o.upgrade).length, weak = c.armyV < c.armyWant * .35;
      const idle = !f.def.produces.some(id => { const d = getDef(id, f.f); return d?.armed && this.reach[d.domain] && d.tier <= tier; }) || (f.def.tier === 1 && m > 36); // its current units cannot reach the enemy: climb as soon as possible
      if (/harbor|naval/.test(f.type) && !this.landMap && s.t < 540 && c.units.filter(u => u.def.sea && u.def.armed).length < 4) continue; // some ships first
      const rush = this.cut && to.tier === 2 && famOf(f.type) === 'tank_factory' && tier < 2; if (rush && busy < 1) { f.queue.length = 0; if (s.startUpgrade(f.id)) { this.upT = s.t; return; } f.upFail = s.t + 60; continue; }
      if (busy && (weak || m < 60)) continue; if (weak && s.t < g[1] * 1.6) continue; if (!lead && c.armyV < c.armyWant * .5 && !idle) continue; if (facs.length - busy < 2 && (to.tier > 2 || s.t < 460)) continue; if (!lead && !idle && s.t - (this.upT || 0) < 70) continue; // a bigger factory also turns out units much faster
      if (f.prod && s.get(f.prod)?.built > .5) { f.queue.length = 0; return; }
      f.queue.length = 0; if (s.startUpgrade(f.id)) { this.upT = s.t; return; } f.upFail = s.t + 60;
    }
    // the commander stops at a tier an army can still bring down, so that matches end
    const u = c.cmd; if (u && u.def.tier < (this.D.tech < 1 ? 3 : 2) && u.def.upgradeTo && !u.fleeing && !c.threat && u.hp > u.def.hp * .6) { const to = getDef(u.def.upgradeTo, u.f); if (to && to.tier <= tier && m > to.cost.m / 170) s.startUpgrade(u.id); }
  }
  value(type) { const f = famOf(type); return f === 'airfield' ? (this.landMap ? 1 : 3) : f === 'tank_factory' ? (this.cut ? 5 : 3) : f === 'bot_lab' ? (this.landMap ? 2 : 0) : this.landMap ? 1 : 4; }

  // ---------- units ----------
  production(c) {
    const {s, T, facs, units} = c, f0 = this.f, D = this.D, builders = units.filter(b => b.def.builder && !b.def.commander), queued = facs.reduce((a, f) => a + (f.prod && s.get(f.prod)?.def.builder ? 1 : 0) + f.queue.filter(q => getDef(q, f0)?.builder).length, 0);
    // engineers unlock everything above tier 1: they get resources first while there are too few
    const wantB = Math.min(D.build + T.tech, 2 + Math.floor(s.t * D.pace / 50)), adv = builders.filter(b => b.def.tier >= 2).length + facs.filter(f => /^adv_/.test(s.get(f.prod)?.type || f.queue[0] || '')).length, enough = adv >= 2; T.wantBuilders = builders.length < Math.min(5, D.build) || (T.tech >= 2 && adv < 3); void enough; const own = k => units.filter(u => u.type === k).length + facs.reduce((a, f) => a + f.queue.filter(q => q === k).length + (f.prod && s.get(f.prod)?.type === k ? 1 : 0), 0);
    const aaOnly = units.filter(u => u.def.armed && !u.def.weapons.some(x => x.ground || x.sea || x.sub)).length;
    const climbing = facs.some(f => f.upgrade), aaDef = d => d?.armed && !d.weapons.some(x => x.ground || x.sea || x.sub); let queuedAA = facs.reduce((a, f) => a + f.queue.filter(q => aaDef(getDef(q, f0))).length + (f.prod && aaDef(s.get(f.prod)?.def) ? 1 : 0), 0);
    for (const f of facs) {
      if (f.upgrade || f.queue.length >= 2) continue;
      const list = f.def.produces.filter(id => s.canBuildType(this.team, id) && s.offers(f, id)).map(id => getDef(id, f0)).filter(Boolean), bl = list.filter(d => d.builder).sort((a, b) => b.tier - a.tier);
      // engineers are the only ones who build tier 2-4 structures: get them first
      const landers = this.cut && !f.def.produces.includes('fighter') ? units.filter(u => u.def.armed && !u.def.air && !u.def.commander && this.reach[u.def.domain]).length : 99; // cut off: the first landing group comes before more engineers
      if (bl.length && bl[0].tier >= 2 && adv < (landers < 6 ? 1 : Math.min(9, 2 + T.mIn / 30)) && !f.queue.some(q => q === bl[0].id)) { f.queue.unshift(bl[0].id); continue; }
      const seaFac = /harbor|sub_yard|naval/.test(f.type);
      if (landers < 6 && T.tech >= 2 && f.def.tier >= 2) { const l = list.filter(d => d.armed && this.reach[d.domain] && d.tier === 2); if (l.length) { const q = pick(l); (this.made ??= {})[q.id] = (this.made[q.id] || 0) + 1; s.queueUnit(f.id, q.id); continue; } }
      if (bl.length && builders.length + queued < wantB && (!seaFac || builders.filter(b => b.def.sea).length < 2) && Math.random() < .6) { s.queueUnit(f.id, bl[bl.length - 1].id); continue; }
      if (T.mIn > 24 && !c.threat && builders.length + queued < wantB + 4) { const q = bl.find(d => !this.made?.[d.id] && own(d.id) < 1); if (q && Math.random() < .3) { (this.made ??= {})[q.id] = 1; s.queueUnit(f.id, q.id); continue; } } // every kind of engineer has its uses: sites in the water, on islands, behind cliffs
      // while a factory is climbing a tier, the metal goes there unless the base is in danger
      if (climbing && !c.threat && Math.random() < (c.armyV > c.armyWant ? .7 : 0)) continue;
      if (T.stall && T.m < 60 && Math.random() < .4) continue;
      if (f.def.tier === 1 && T.mIn > 60 && !c.threat && f.def.upgradeTo && Math.random() < .8) continue; // a rich side no longer needs field-tier units
      // specialists: one or two are enough
      const made = this.made ??= {}, sp = pick(list.filter(d => !d.armed && !d.builder && own(d.id) < 1 && T.mIn > 18)); if (sp && Math.random() < .5) { s.queueUnit(f.id, sp.id); continue; }
      const useful = d => d.armed && (d.air || (d.sea ? this.reach[d.domain] : this.reach[d.domain]));
      let army = list.filter(useful); if (!army.length) { if (units.filter(u => u.def.armed && !u.def.commander && !this.reach[u.def.domain]).length >= 2) continue; army = list.filter(d => d.armed && own(d.id) < 1); if (!army.length) continue; } // a few guards that cannot leave the island are enough
      // on island maps the ships carry the war: only one landing group of light hover and amphibious units at a time
      if (!this.landMap && !seaFac && f.def.tier < 3 && !army.some(d => d.air) && units.filter(u => u.def.armed && !u.def.air && !u.def.sea && u.def.cost.m < 260).length >= 14 && !c.threat) continue;
      if (c.units.length - builders.length >= D.army) continue;
      // aircraft in sight: mobile anti-air first, one gun for every two planes
      if (this.airSeen > .3 && aaOnly + queuedAA < 1 + this.airSeen * .5) { const aa = army.filter(d => !d.weapons.some(x => x.ground || x.sea) && (!d.air || army.length === army.filter(q => q.air).length)); if (aa.length) { s.queueUnit(f.id, pick(aa).id); queuedAA++; continue; } }
      const top = Math.max(...army.map(d => d.tier)), w = army.map(d => {
        const gs = d.weapons.some(x => x.ground || x.sea), aa = d.weapons.some(x => x.air); let v = d.tier === top ? 3 : d.tier === top - 1 ? 1.4 : T.mIn > 60 ? .08 : .35;
        if (d.tier >= 3) v *= T.mIn > d.cost.m / 160 ? 1.6 : .05; // giants only when the income can feed them
        if (!gs && aaOnly > 2 + units.length * .15) v *= .03; // enough anti-air already
        if (!gs) v *= this.airSeen > .5 ? 1.2 : d.air ? .4 : .12; else if (aa && this.airSeen > 1) v *= 1.3;
        if (d.speed > 14 && !d.air) v *= s.t < 300 ? .6 : .1; // scouts only early
        if (d.weapons[0].minRange) v *= .6; if (d.sea && this.shore && gs && d.maxRange < this.shore - 70) v *= .4; // cannot shell the enemy base from the water
        if (d.domain === 'sub' && this.navalSeen < .3 && !d.weapons.some(x => x.ground)) v *= .5;
        if (this.stale && !this.landMap) v *= d.air && gs ? 5 : .5;
        // a mixed force: what this side has least of comes next, and every kind it can build gets its turn
        const have = own(d.id), m = made[d.id] || 0; v /= 1 + have * .5 + m * .12; if (!m && (d.tier < 3 || T.mIn > d.cost.m / 60)) v = Math.max(v * 2, 1.2);
        return v;
      });
      let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (r -= w[i]) > 0) i++;
      { const q = army[i], k = q.tier >= 2 || !made[q.id] ? 1 : 2; made[q.id] = (made[q.id] || 0) + k; s.queueUnit(f.id, q.id, k); }
    }
  }

  // one quick unit looks at places this side does not see: deposits, or the edge of the enemy base
  scout(c) {
    const s = this.sim, D = this.D.scout; if (!D || s.t < 90 || s.t - (this.scoutT || 0) < D || c.threat) return; const busy = new Set(this.squads.flatMap(q => q.ids));
    const u = c.units.filter(u => u.def.armed && !u.def.commander && !u.def.sea && u.def.cost.m < 260 && !busy.has(u.id) && this.reach[u.def.domain]).sort((a, b) => b.def.speed - a.def.speed)[0]; if (!u) return; this.scoutT = s.t;
    const l = (s.w.nodes || []).filter(n => !c.T.vis[s.cell(n.x, n.z)] && dist(n, this.home) > 200), p = l.length && Math.random() < .7 ? pick(l) : ring(this.enemyHome, 170); if (s.inBounds(p.x, p.z, 20)) s.order([u.id], {type: 'move', x: p.x, z: p.z});
  }
  // ---------- squads ----------
  power(l) { return l.reduce((a, u) => a + u.def.cost.m * (.35 + .65 * u.hp / u.def.hp), 0); }
  group(u) { return u.def.air ? 'air' : u.def.sea ? 'sea' : 'land'; }
  army(c) {
    const s = this.sim, army = c.units.filter(u => !u.def.builder && !u.def.commander && u.def.armed && !(u.orders[0]?.exit)), rally = this.front(70);
    for (const f of c.facs) if (f.aiR !== 1) { f.aiR = 1; const p = /harbor|sub_yard|naval/.test(f.type) ? this.seaRally(f) : rally; f.rally = {x: p.x, z: p.z}; }
    const inSquad = new Set(); for (const q of this.squads) for (const id of q.ids) inSquad.add(id);
    const free = army.filter(u => !inSquad.has(u.id));
    // unarmed specialists stay with the army at home
    for (const u of c.units) if (!u.def.armed && !u.def.builder && !u.orders.length && dist(u, this.home) > 120) { const p = this.front(30); s.order([u.id], {type: 'move', x: p.x, z: p.z}); }
    // home defence: everything that is not travelling answers a threat near the base
    const crowd = army.length > 60, strong = c.threat && this.power(free) > 2500 + c.threat.def.cost.m * 4;
    if (c.threat) {
      const th = c.threat, able = free.filter(u => u.def.weapons.some(w => s.canHit(w, th.layer)));
      const go = able.filter(u => dist(u, th) > u.def.fightRange * .8 && (!u.orders.length || /fight|patrol/.test(u.orders[0].type))); if (go.length) s.order(go.map(u => u.id), {type: 'fight', x: th.x, z: th.z});
      if (!strong) for (const q of this.squads) if (q.state === 'gather') q.dead = true;
    } else for (const u of free) if (!u.orders.length && !u.def.sea && dist(u, rally) > 95) s.order([u.id], {type: 'fight', x: rally.x + (Math.random() - .5) * 80, z: rally.z + (Math.random() - .5) * 80});
    // the home guard walks a round past the outer extractors and further bases instead of standing in the yard
    if (!c.threat && s.t > 200 && this.D.pace > .5) { const l = free.filter(u => !u.orders.length && !u.healing && this.group(u) === 'land' && u.def.weapons.some(w => w.ground || w.air)); if (l.length && s.t - (this.beatT || 0) > 12) { this.beatT = s.t; const g = l.slice(0, 4), pts = this.beat(g[0], c); if (pts.length > 1) for (const u of g) if (this.sim.navLayer(u.def) === this.sim.navLayer(g[0].def)) s.order([u.id], {type: 'patrol', x: pts[0].x, z: pts[0].z, pts: pts.map(p => ({...p}))}); } }
    // healed units are free again; the finishing mode sends everything when the enemy has almost no army left
    for (const u of army) if (u.healing && (u.hp > u.def.hp * .8 || s.t - u.healing > 90)) u.healing = 0;
    { const foe = s.list.reduce((a, e) => a + (e.alive && e.team !== this.team && e.def.armed && e.def.kind === 'unit' && !e.def.commander && s.detect(this.team, e) ? e.def.cost.m : 0), 0), guns = this.known().reduce((a, e) => a + (e.def.armed && e.def.kind === 'building' ? e.def.cost.m : 0), 0); this.finishing = this.D.flanks && s.t > 720 && c.armyV > 2500 && c.armyV > (foe + guns * .7) * 3; }
    // form squads per element (land / sea / air)
    if ((!c.threat || strong) && s.t > this.D.first && s.t - this.lastAttack > this.D.gap * (crowd ? .5 : 1)) {
      const need = Math.min(this.D.waveMax, 500 + c.T.mIn * (s.t > 1500 ? 32 : 60) * (crowd ? .6 : 1), this.D.wave0 * Math.pow(this.D.grow, this.waves));
      const foe = s.list.reduce((a, e) => a + (e.alive && e.team !== this.team && e.def.armed && e.def.kind === 'unit' && !e.def.commander ? e.def.cost.m : 0), 0), finish = s.t > 840 && c.armyV > 2000 && c.armyV > foe * 2.2 ? .5 : 1; // a weakened enemy gets no time to recover
      const over = s.t - Math.max(this.D.first, this.lastAttack + this.D.gap), patience = Math.max(.25, 1 - over / 140); // nobody waits for ever: what is there goes, and the next group follows
      const late = s.t > 1200 ? Math.max(2200, c.armyV * .45) : 1e9; // from minute 20 the pressure never stops
      for (const g of ['land', 'sea', 'air']) {
        let l = free.filter(u => this.group(u) === g && !u.healing && u.hp > u.def.hp * .5 && (g !== 'air' || u.def.weapons.some(w => w.ground)) && (g === 'air' || this.reach[u.def.domain]));
        const cap = c.T.units >= 120 || l.length >= this.D.army * .8; if (this.power(l) < Math.min(need, late) * finish * patience * (g === 'sea' ? .7 : 1) && !cap && !(g === 'land' && !this.landMap && l.length >= 10)) continue; // on island maps a landing group goes when it is complete
        if (l.length < (g === 'air' ? 5 : 2)) continue;
        // keep a small guard at home
        if (g === 'land' && l.length > 7) l = l.sort((a, b) => b.def.cost.m - a.def.cost.m).slice(0, Math.ceil(l.length * .85));
        // from the second attack on: single squads change sides, big ones split and close in from two directions
        const via = g === 'land' && this.D.flanks && this.waves > 0 ? this.flank(l[0]) : [null], F = this.D.fronts, parts = l.length >= 10 && F > 1 ? (l.length >= 18 && F > 2 ? [0, 1, 2] : [0, 1]).map((k, _, a) => l.filter((_, i) => i % a.length === k)) : l.length >= 10 && via.length > 1 ? [l.filter((_, i) => i % 5 < 3), l.filter((_, i) => i % 5 > 2)] : [l];
        parts.forEach((l, i) => {
          const q = {ids: l.map(u => u.id), g, state: 'gather', t: s.t, p0: this.power(l), via: via[(this.waves + i) % via.length], raid: this.D.raid && g === 'land' && i > 0 && i === parts.length - 1}, cx = l.reduce((a, u) => a + u.x, 0) / l.length, cz = l.reduce((a, u) => a + u.z, 0) / l.length;
          if (g !== 'air') s.orderGroup(q.ids, 'fight', cx, cz); this.squads.push(q);
        });
        this.lastAttack = s.t; this.waves++; if (g !== 'air') break;
      }
    }
    for (const q of this.squads) if (!q.dead) this.runSquad(q, c); this.squads = this.squads.filter(q => !q.dead);
  }
  // a round for the guard: the front yard, then the outermost places this side holds, in order around the base
  beat(u, c) {
    const s = this.sim, key = s.navLayer(u.def), A = s.nav.area(key).id, at = p => A[s.nav.cj(p.z) * s.nav.n + s.nav.ci(p.x)], me = at(u); if (!me) return [];
    const l = [...this.sites.slice(1), ...c.blds.filter(e => e.def.extractor && dist(e, this.home) > 110)].map(p => ({x: p.x + this.fwd[0] * 24, z: p.z + this.fwd[1] * 24})).concat([1, -1].map(k => ({x: this.home.x + this.fwd[0] * 90 + this.fwd[1] * 110 * k, z: this.home.z + this.fwd[1] * 90 - this.fwd[0] * 110 * k}))).filter(p => at(p) === me && dist(p, this.enemyHome) > this.far * .45), out = [];
    while (out.length < 4 && l.length) { const p = l.splice(Math.floor(Math.random() * l.length), 1)[0]; if (out.every(q => dist(p, q) > 70)) out.push(p); }
    const ang = p => Math.atan2(p.x - this.home.x, p.z - this.home.z); return out.sort((a, b) => ang(a) - ang(b));
  }
  // approach points beside the enemy base that this unit can drive to; null = the direct way
  flank(u) {
    const s = this.sim, key = s.navLayer(u.def); this.flanks ??= {}; if (this.flanks[key]) return this.flanks[key]; const out = [null], e = this.enemyHome, R = Math.min(260, this.far * .4);
    for (const k of [1, -1]) for (const q of [1, .7]) { const x = e.x - this.fwd[0] * R * .35 - this.fwd[1] * R * q * k, z = e.z - this.fwd[1] * R * .35 + this.fwd[0] * R * q * k; if (!s.inBounds(x, z, 30) || !s.nav.okAt(key, x, z)) continue; const p = s.nav.path(key, this.home.x, this.home.z, x, z), l = p?.[p.length - 1]; if (!l || s.nav.partial || Math.hypot(l[0] - x, l[1] - z) > 40) continue; out.push({x, z}); break; }
    return this.flanks[key] = out;
  }
  seaRally(f) { const s = this.sim, fw = s.fwd(f); let best = {x: f.x + fw[0] * 45, z: f.z + fw[1] * 45}; for (let r = 30; r < 90; r += 10) { const x = f.x + fw[0] * r, z = f.z + fw[1] * r; if (s.nav.okAt('sea', x, z) && s.ground(x, z) < -4) best = {x, z}; } return best; }
  runSquad(q, c) {
    const s = this.sim, l = q.ids.map(id => s.get(id)).filter(Boolean); q.ids = l.map(u => u.id); if (!l.length) { q.dead = true; return; }
    const cx = l.reduce((a, u) => a + u.x, 0) / l.length, cz = l.reduce((a, u) => a + u.z, 0) / l.length, me = {x: cx, z: cz}, p = this.power(l), age = s.t - q.t;
    const spread = l.filter(u => dist(u, me) < 55 + l.length * 4).length / l.length;
    if (q.g === 'air') { this.runAir(q, l, me, p); return; }
    // badly hurt units leave the fight and come home to be repaired, except when the enemy is about to fall
    if (this.D.retreat && q.state !== 'gather' && !this.finishing) for (const u of l) if (u.hp < u.def.hp * this.D.retreat && u.def.cost.m >= 100 && s.t - u.lastHit < 6) { const h = q.g === 'sea' && this.water ? this.water : this.front(30); s.order([u.id], {type: 'move', x: h.x + (Math.random() - .5) * 30, z: h.z + (Math.random() - .5) * 30}); u.healing = s.t; q.ids = q.ids.filter(i => i !== u.id); }
    // beaten: go home, repair, try again later with more
    if (q.state !== 'gather' && p < q.p0 * .3 && l.length < 12 && s.t < 1140) { const h = this.front(40); if (q.g === 'land') s.orderGroup(q.ids, 'move', h.x, h.z); else s.orderGroup(q.ids, 'move', this.water.x, this.water.z); q.dead = true; return; }
    let tgt = this.target(q, me, c); if (q.via && (q.state === 'gather' || dist(me, tgt || me) > 150)) { if (dist(me, q.via) < 70 || s.t - q.t > 240) q.via = null; else tgt = q.via; }
    if (!tgt) { q.dead = true; return; }
    if (q.state === 'gather') { if (spread > .75 || age > 25) { q.state = 'march'; q.t = s.t; q.leg = 0; } else return; }
    const D = dist(me, tgt), busy = l.some(u => u.wt.some(id => { const e = s.get(id); return e && !e.def.wall; }));
    if (q.state === 'march' && q.pos && dist(q.pos, me) < 25) { if (s.t - q.posT > 100 && !busy) { q.dead = true; return; } } else { q.pos = me; q.posT = s.t; } // going nowhere: free the units
    if (q.state === 'march') {
      // travel in legs so the fast units wait for the slow ones
      if (D < 190 && !q.via) { q.state = 'assault'; q.t = s.t; q.order = 0; }
      else if (!q.leg || (spread > .7 && l.filter(u => !u.orders.length).length > l.length * .5) || s.t - q.leg > 45) {
        if (busy && q.leg && s.t - q.leg < 90) return; q.leg = s.t; const path = s.nav.path(s.navLayer(l[0].def), cx, cz, tgt.x, tgt.z); let left = 130, x = cx, z = cz;
        for (const w of path || [[tgt.x, tgt.z]]) { const d = Math.hypot(w[0] - x, w[1] - z); if (d >= left) { x += (w[0] - x) * left / d; z += (w[1] - z) * left / d; left = 0; break; } left -= d; x = w[0]; z = w[1]; }
        s.orderGroup(q.ids, 'fight', x, z);
      }
      return;
    }
    // assault: push onto the target, then the next one
    if (!q.order || s.t - q.order > 25 || l.filter(u => !u.orders.length).length > l.length * .4) { q.order = s.t; s.orderGroup(q.ids, 'fight', tgt.x, tgt.z); }
    if (D > 320) { q.state = 'march'; q.leg = 0; }
  }
  runAir(q, l, me, p) {
    const s = this.sim; if (p < q.p0 * .35) { for (const u of l) s.order([u.id], {type: 'move', x: this.home.x, z: this.home.z}); q.dead = true; return; }
    if (s.get(q.target) && s.detect(this.team, s.get(q.target)) && l.some(u => u.orders.length)) return;
    // high-value target with little anti-air around it
    const cmd = ((s.t > this.D.hunt && p > 2200) || (this.finishing && p > 800)) && s.list.find(e => e.alive && e.team !== this.team && e.def.commander && e.layer !== 'sub');
    let best = cmd || null, bs = 0; if (!cmd) for (const e of this.known()) {
      if (e.def.air || e.def.wall || e.layer === 'sub') continue; let aa = 0; for (const o of this.c.enemies) if (o.built >= 1 && o.def.weapons.some(w => w.air && w.type !== 'mg') && dist(o, e) < 160) aa += o.def.cost.m;
      const v = (e.def.commander ? 2600 : e.def.extractor ? e.def.cost.m * 4 : e.def.cost.m) / (1 + aa / (p * .5 + 1)) / (1 + dist(e, me) / 500); if (v > bs) { bs = v; best = e; }
    }
    if (!best) { for (const u of l) if (!u.orders.length) s.order([u.id], {type: 'fight', x: this.enemyHome.x, z: this.enemyHome.z}); return; }
    q.target = best.id; for (const u of l) s.order([u.id], u.def.weapons.some(w => s.canHit(w, best.layer)) ? {type: 'attack', target: best.id} : {type: 'guard', target: l[0].id});
  }
  // enemy things this side has seen (buildings stay remembered once their ground was explored)
  known() { const s = this.sim, T = s.teams[this.team]; return s.list.filter(e => e.alive && e.team !== this.team && (e.def.kind === 'building' ? T.seen[s.cell(e.x, e.z)] : s.detect(this.team, e))); }
  target(q, me, c) {
    const s = this.sim, k = this.known().filter(e => !e.def.wall && !e.def.mine), small = q.p0 < 1600 || q.raid, sea = q.g === 'sea'; let best = null, bs = 1e18;
    if (q.tgt) { const o = s.get(q.tgt); if (o && s.t - q.tgtT < 40) return o; }
    // late in the match a strong force goes straight for the enemy commander
    if ((s.t > this.D.hunt && !sea && !q.raid && (q.p0 > 2200 || c.units.length > 55)) || (this.finishing && !sea)) { const e = s.list.find(e => e.alive && e.team !== this.team && e.def.commander); if (e) { q.tgt = e.id; q.tgtT = s.t; return e; } }
    const maxR = Math.max(...q.ids.map(id => s.get(id)?.def.fightRange || 0));
    for (const e of k) {
      if (e.def.air) continue; if (sea) { let near = false; for (let a = 0; a < 6.28 && !near; a += .785) for (const r of [0, maxR * .7]) if (s.nav.okAt('sea', e.x + Math.cos(a) * r, e.z + Math.sin(a) * r)) near = true; if (!near) continue; }
      let v = dist(e, me); if (e.def.kind === 'unit') v += e.def.commander ? (s.t < 840 ? 160 : -60) : 60; // no knock-out in the opening minutes
      if (small && e.def.extractor) v -= q.raid ? 400 : 90; if (small) { for (const o of c.enemies) if (o.def.kind === 'building' && o.def.armed && dist(o, e) < 110) v += 45; } if (e.def.factory || e.def.silo) v -= 40;
      if (v < bs) { bs = v; best = e; }
    }
    if (best) { q.tgt = best.id; q.tgtT = s.t; return best; }
    if (sea) return this.enemyWater; return dist(me, this.enemyHome) < 60 ? ring(this.enemyHome, 150) : this.enemyHome;
  }
  // ---------- strategic missiles ----------
  strategic(c) {
    const s = this.sim; for (const e of c.done) if (e.def.silo && s.canLaunch(e.id)) {
      e.readyT = e.readyT || s.t; if (s.t - e.readyT < this.D.strikes) continue; const aoe = s.strikeWeapon(e).aoe, k = this.known(); let best = null, bv = 0;
      for (const o of k) { if (dist(o, this.home) < aoe * 1.2 + 60) continue; let v = 0; for (const x of k) if (dist(x, o) < aoe * .8) v += x.def.cost.m + (x.def.commander ? 6000 : 0); if (v > bv) { bv = v; best = o; } }
      if (best && bv > 1500) { e.readyT = 0; s.order([e.id], {type: 'launch', x: best.x, z: best.z}); }
    }
  }
}
