// Playtest AI: plays one team through the same command API as the player (sim.order, queueUnit, startUpgrade...).
// Economy first, then tech, always with a home guard; attacks in squads that gather, travel together and fall back when beaten.
// The commander stays near home, builds, and retreats to be repaired when hurt.
import {DMath as Math} from './dmath.js'; // same bits in every browser
import {getDef, windAt, windOutput} from './play_data.js';

let rnd = null; // the match's own seeded numbers: set from sim.rnd in the constructor and at every update, never Math.random

// bonus: income multiplier. first: earliest attack (s). wave0/grow: squad strength (metal value). maxFac: factories. tech: how eager to climb tiers.
// maxTier: highest tier it climbs to. army: most fighting units. flanks: attacks from several sides. retreat: hit-point share at which a unit pulls out (0 = never).
// hunt: second from which strong squads go for the commander. waveMax: strongest single attack (metal value).
// scout: seconds between scouting trips (0 = never). fronts: squads that attack at the same time from different sides. raid: small squads hunt extractors.
// pace: how briskly the economy grows (engineers, energy, reach for deposits).
// expand: second from which it founds further bases. info: what differs, in plain words (shown in the match setup).
export const DIFFICULTY = {
  beginner: {label: 'Beginner', info: 'Half income, slow to decide, first small attack after 13 min, basic units only', think: 5.5, bonus: .5, wave0: 200, grow: 1.1, first: 780, gap: 240, maxFac: 1, build: 2, pace: 0.45, tech: 2.2, strikes: 1e9, maxTier: 1, army: 14, flanks: false, retreat: 0, hunt: 2400, waveMax: 700, scout: 0, fronts: 1, raid: false, expand: 1e9},
  easy: {label: 'Easy', info: '70% income, small attacks after 9 min, up to tier 2', think: 3.2, bonus: .7, wave0: 300, grow: 1.2, first: 540, gap: 160, maxFac: 2, build: 4, pace: 0.7, tech: 1.6, strikes: 1e9, maxTier: 2, army: 30, flanks: false, retreat: 0, hunt: 1800, waveMax: 2200, scout: 0, fronts: 1, raid: false, expand: 720},
  normal: {label: 'Normal', info: 'Same income as you, attacks after 6 min, all tiers', think: 1.4, bonus: 1, wave0: 750, grow: 1.45, first: 360, gap: 75, maxFac: 4, build: 8, pace: 1, tech: 1, strikes: 120, maxTier: 4, army: 120, flanks: true, retreat: .25, hunt: 900, waveMax: 18000, scout: 120, fronts: 1, raid: false, expand: 300},
  hard: {label: 'Hard', info: '+15% income, quick, scouts often, attacks from two sides, raids extractors', think: .9, bonus: 1.15, wave0: 850, grow: 1.5, first: 270, gap: 60, maxFac: 5, build: 10, pace: 1.1, tech: .88, strikes: 60, maxTier: 4, army: 120, flanks: true, retreat: .32, hunt: 780, waveMax: 22000, scout: 75, fronts: 2, raid: true, expand: 240},
  expert: {label: 'Expert', info: '+35% income, very quick, attacks on three fronts, early second base', think: .65, bonus: 1.35, wave0: 900, grow: 1.55, first: 230, gap: 48, maxFac: 6, build: 12, pace: 1.2, tech: .78, strikes: 35, maxTier: 4, army: 130, flanks: true, retreat: .35, hunt: 690, waveMax: 26000, scout: 50, fronts: 3, raid: true, expand: 200},
  brutal: {label: 'Brutal', info: '+70% income, reacts at once, attacks on three fronts without a break', think: .45, bonus: 1.7, wave0: 1000, grow: 1.6, first: 200, gap: 36, maxFac: 7, build: 14, pace: 1.3, tech: .68, strikes: 20, maxTier: 4, army: 140, flanks: true, retreat: .35, hunt: 600, waveMax: 30000, scout: 35, fronts: 3, raid: true, expand: 170}
};
const pick = a => a[Math.floor(rnd() * a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ring = (h, r) => { const a = rnd() * 6.28; return {x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r}; };
const FAMS = ['bot_lab', 'tank_factory', 'airfield', 'naval_platform', 'seaplane_base', 'sub_yard'];
const SEA = {metal_extractor: 'sea_extractor', adv_metal_extractor: 'adv_sea_extractor', apex_extractor: 'apex_sea_extractor'}, DRY = Object.fromEntries(Object.entries(SEA).map(([a, b]) => [b, a])); // the same extractor for a deposit under water
const famOf = id => FAMS.find(f => id.startsWith(f));

// the player picks the unit limit (sim.unitCap): with a high one the full AIs keep growing, with a low one room stays for engineers. maxB: most engineers wanted
const scaled = (D, cap = 150) => cap >= 150 ? {...D, maxB: 1e9, army: D.flanks ? D.army + Math.floor((cap - 150) * .85) : D.army} : {...D, maxB: Math.max(5, Math.floor(cap * .2)), army: Math.min(D.army, Math.floor(cap * .75))};

const TESTS = 26, LATER = {later: true}; // places one step may test for new buildings

export class AI {
  constructor(sim, team, diff = 'normal') {
    rnd = sim.rnd;
    this.sim = sim; sim.careful?.add(team); sim.teams[team].cpu = true; this.team = team; this.D = scaled(DIFFICULTY[diff] || DIFFICULTY.normal, sim.unitCap); this.plate = sim.w.metalKind === 'everywhere'; if (this.plate) this.D = {...this.D, first: Math.round(this.D.first * .78), gap: Math.round(this.D.gap * .6), wave0: this.D.wave0 * .85}; /* metal under everybody's feet: whoever sits still falls behind */ this.t = rnd(); this.waves = 0; this.squads = []; this.noSpot = new Map();
    const s = sim.teams[team].home; this.home = {x: s.x, z: s.z}; this.sites = [this.home];
    this.lastAttack = -999; this.airSeen = 0; this.navalSeen = 0; this.siloSeen = false; this.sight();
    { let a = 0; for (let t = 0; t < 900; t += 30) a += windOutput(windAt(t, {dir: 0, strength: sim.w.wind?.strength ?? .6}).strength, 1, Math.max(0, sim.ground(s.x, s.z))); this.windMean = a / 30; } // what the wind gives on average: it comes and goes
  }
  get f() { return this.sim.teams[this.team].faction; }
  // the nearest enemy that still stands, and which kinds of units get there; asked again when that one has fallen
  sight() {
    const sim = this.sim, s = this.home;
    // the nearest one first; later the computer players go round, so that everybody in a big match gets visits, also whoever is nobody's nearest neighbour
    const L0 = sim.foes(this.team).filter(t => t.alive), turn = Math.max(0, Math.floor((sim.t - 420) / 480)), rate = t => Math.hypot(t.home.x - s.x, t.home.z - s.z) * (sim.t < 900 ? 1 : 1 + .8 * ((t.i + this.team + turn) % L0.length) / L0.length), foe = L0.reduce((a, t) => !a || rate(t) < rate(a) ? t : a, null), e = foe?.home || {x: -s.x, z: -s.z}; // the places the match gave the teams, not starts[team]: with 3 or more teams those differ
    this.enemyHome = {x: e.x, z: e.z};
    const dx = this.enemyHome.x - s.x, dz = this.enemyHome.z - s.z, L = Math.hypot(dx, dz) || 1; this.fwd ??= [dx / L, dz / L]; this.far = L; // the town keeps the front it was planned with
    // which kinds of units can reach the enemy base at all
    const reach = lay => { const p = sim.nav.path(lay, s.x, s.z, e.x, e.z); if (!p) return false; const q = p[p.length - 1]; return Math.hypot(q[0] - e.x, q[1] - e.z) < (sim.nav.partial ? 110 : 130); };
    this.reach = {land: reach('land'), hover: reach('hover'), amphib: reach('amphib'), air: true};
    // ships: a stretch of water that lies within gun range of the enemy base and can be reached from a shipyard site this side can walk to
    const W = this.waterWay('sea'), U = this.waterWay('sub'); this.reach.sea = !!W; this.reach.sub = !!U && !!W;
    this.water ||= W?.a || this.waterSpot(this.home, 330); this.enemyWater = W?.b || this.waterSpot(this.enemyHome, 260);
    this.navalMap = this.reach.sea; this.landMap = this.reach.land; this.cut = !this.landMap && !this.navalMap; // cut: only hover and amphibious units (tier 2) get across
    { let w = 0, d = 0; for (const n of sim.w.nodes || []) if (dist(n, this.home) < dist(n, this.enemyHome)) sim.ground(n.x, n.z) < -4.5 ? w++ : d++; this.wetN = this.water ? w : 0; this.wetShare = sim.w.metalKind === 'everywhere' ? (this.landMap || !this.water ? 0 : .4) : this.wetN / Math.max(1, w + d); this.boats = !this.water ? 0 : this.landMap ? (w > 1 ? 2 : 1) : Math.min(9, 4 + Math.ceil(w / 6)); } // boats: engineer ships that pay off here
    this.shore = W ? dist(W.b, this.enemyHome) : 0;
    this.foeT = foe ? foe.i : -1; this.sightT = sim.t;
  }
  waterWay(L) {
    const n = this.sim.nav, A = n.area(L).id, h = n.h, near = new Map(), scan = (c, R, f) => { const k = Math.ceil(R / n.cell), i0 = n.ci(c.x), j0 = n.cj(c.z); for (let j = Math.max(4, j0 - k); j <= Math.min(n.n - 5, j0 + k); j += 2) for (let i = Math.max(4, i0 - k); i <= Math.min(n.n - 5, i0 + k); i += 2) { const q = j * n.n + i, id = A[q]; if (!id || h[q] > -5) continue; const w = Math.ceil(16 / n.cell); if (h[q + w] > -4 || h[q - w] > -4 || h[q + w * n.n] > -4 || h[q - w * n.n] > -4) continue; const [x, z] = n.center(i, j), d = Math.hypot(x - c.x, z - c.z); if (d < R) f(id, d, x, z); } };
    scan(this.enemyHome, 340, (id, d, x, z) => { const o = near.get(id); if (!o || d < o.d) near.set(id, {d, x, z}); }); if (!near.size) return null;
    let best = null, bs = 1e9; scan(this.home, Math.min(700, this.far * .5), (id, d, x, z) => { const o = near.get(id); if (o && d + o.d * .5 < bs) { bs = d + o.d * .5; best = {a: {x, z}, b: {x: o.x, z: o.z}}; } }); return best;
  }
  waterSpot(c, R) { const s = this.sim; for (let r = 40; r < R; r += 20) for (let a = 0; a < 6.28; a += .35) { const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (s.inBounds(x, z, 40) && s.ground(x, z) < -5 && s.ground(x + 18, z) < -4 && s.ground(x - 18, z) < -4 && s.ground(x, z + 18) < -4 && s.ground(x, z - 18) < -4) return {x, z}; } return null; }
  front(d) { return {x: this.home.x + this.fwd[0] * d, z: this.home.z + this.fwd[1] * d}; }
  back(d) { return {x: this.home.x - this.fwd[0] * d + (rnd() - .5) * 70, z: this.home.z - this.fwd[1] * d + (rnd() - .5) * 70}; }

  // One turn of thinking is spread over the simulation steps until the next one: first the situation, then one builder, one factory or one group per step,
  // so that no single step of the match has to wait for the computer players. What is still to do is a plain list of names and numbers and goes into saves
  update(dt) {
    if (this.sim.over) return; rnd = this.sim.rnd; const s = this.sim; this.t -= dt;
    if (!this.todo?.length) {
      if (this.t > 0) return; this.t = this.D.think * (.8 + rnd() * .4) * (s.t < 420 ? .5 : 1); // the opening is played with quick hands
      if (!s.teams[this.team].alive) return; this.look(); return;
    }
    if (!s.teams[this.team].alive) { this.todo = []; return; }
    const c = this.c; if (!c.count) this.bind(c); // after loading a save
    let k = Math.max(1, Math.min(3, Math.ceil(this.todo.length * dt / Math.max(dt, this.t)))); this.tests = TESTS;
    for (const key of ['all', 'units', 'blds', 'done', 'facs', 'enemies', 'kn']) if (c[key].some(e => !e.alive)) c[key] = c[key].filter(e => e.alive); if (c.cmd && !c.cmd.alive) c.cmd = undefined; if (c.threat && !c.threat.alive) c.threat = null;
    while (k-- > 0 && this.todo.length) {
      const q = this.todo[0]; this.tests = Math.min(this.tests, TESTS); try { this.act(q, c); this.todo.shift(); if (q[0] === 'job' || this.tests < TESTS / 2) return; } catch (e) { if (e !== LATER) throw e; if ((q[2] = (q[2] || 0) + 1) > 40) this.todo.shift(); return; } // too many places tested for one step: the same item goes on in the next one
    }
  }
  act([k, id], c) {
    const s = this.sim;
    if (k === 'sight') { const old = this.foeT; this.sight(); if (this.foeT === old) return; this.gateT = this.chokeP = this.ral = this.seaPts = this.shoreLook = undefined; for (const q of this.squads) if (!s.teams[old]?.alive) { q.road = null; q.tgt = 0; q.place = null; } }
    else if (k === 'hands') { this.ledger(c); this.power2(c); this.commander(c); this.flight(c); }
    else if (k === 'line') this.lineCrew(c);
    else if (k === 'job') { const b = s.get(id); if (!b?.alive || b.upgrade || b.fleeing) return; this.jammed(b); if (b.orders.length && !(b.orders[0].type === 'guard' && s.t - (b.armyG ?? -99) > 40)) return; if (b.def.commander && c.threat && dist(b, c.threat) < 150) return; this.job(b, c); }
    else if (k === 'up') { this.upgrades(c); this.grow(c); }
    else if (k === 'prod') { const f = s.get(id); if (f?.alive && c.facs.includes(f)) this.production(c, [f]); }
    else if (k === 'army') this.army(c);
    else if (k === 'group') { const q = this.squads[id]; if (q && !q.dead) this.runSquad(q, c); }
    else if (k === 'after') { this.squads = this.squads.filter(q => !q.dead); this.bombard(c); }
    else if (k === 'scout') this.scout(c); else if (k === 'strat') this.strategic(c);
  }
  // counts include unfinished buildings and queued build orders
  bind(c) { const n = c.n; c.bump = k => { n.set(k, (n.get(k) || 0) + 1); if (DRY[k]) c.bump(DRY[k]); } /* wet extractors count as extractors */; c.count = (...ids) => ids.reduce((a, k) => a + (n.get(k) || 0), 0); c.fam = k => { let q = 0; for (const [id, v] of n) if (id.startsWith(k)) q += v; return q; }; }
  look() {
    const s = this.sim, T = s.teams[this.team], all = [], enemies = [], kn = []; for (const e of s.list) if (e.alive) { if (e.team === this.team) all.push(e); else if (!s.ally(e.team, this.team)) { const d = s.detect(this.team, e); if (d) enemies.push(e); if (e.def.kind === 'building' ? s.knows(this.team, e) : d) kn.push(e); } }
    const units = all.filter(e => e.def.kind === 'unit' && e.built >= 1), blds = all.filter(e => e.def.kind === 'building'), done = blds.filter(b => b.built >= 1), facs = done.filter(b => b.def.factory), plans = []; // plans: sites that are ordered but not started
    const c = this.c = {n: new Map(), plans, s, T, all, units, blds, done, facs, cmd: units.find(u => u.def.commander), enemies, kn}; this.bind(c); // bump: ordered in this very turn, several free builders must not all start the same thing
    for (const e of all) { c.bump(e.type); for (const o of e.orders) if (o.type === 'build' && !o.eid) { c.bump(o.id); plans.push({def: getDef(o.id, e.f), x: o.x, z: o.z, yaw: o.yaw || 0}); } }
    let air = 0, nav = 0; for (const e of c.enemies) { if (e.def.air && e.def.armed) air++; if (e.def.sea && e.def.armed) nav++; if (e.def.silo) this.siloSeen = true; if (e.def.doomsday) this.doomSeen = true; }
    this.airSeen = Math.max(this.airSeen * .985, air); this.navalSeen = Math.max(this.navalSeen * .985, nav);
    c.threat = this.threat(c);
    c.mCap = Math.min(T.mMax, Math.max(1000, T.mIn * 20)); // what counts as a full store: some seconds of income, however big the stores are
    // attacks that no longer achieve anything (fleet cannot reach inland, walls of guns...): switch to air power
    { const n = this.known().filter(e => e.def.kind === 'building').length; if (n !== this.lastN) { if (n < (this.lastN ?? 0)) this.progT = s.t; this.lastN = n; } this.stale = s.t > 1000 && s.t - Math.max(700, this.progT || 0) > 240; }
    c.armyV = units.reduce((a, u) => a + (u.def.armed && !u.def.commander && this.reach[u.def.domain] ? u.def.cost.m : 0), 0); c.armyWant = (300 + T.mIn * Math.min(120, 20 + s.t * .08)) * (this.squads.length ? 1.6 : 1.15);
    T.armyShare = s.t < 170 ? .25 : s.t < 270 && !c.threat && T.e < T.eMax * .1 && this.D.pace >= .9 ? .15 : c.threat ? .78 : s.t > 1080 ? .7 : c.armyV < c.armyWant * .4 ? (s.t > 840 ? .72 : .62) : c.armyV < c.armyWant ? .56 : s.t > 420 ? .42 : .3;
    // how much metal its factories can turn into units per second: a side that earns more needs more or bigger ones
    c.cap = facs.reduce((a, f) => a + (f.upgrade ? 0 : f.def.buildPower * .047), 0) + units.reduce((a, u) => a + (u.def.builder && u.orders[0]?.type === 'guard' && s.get(u.orders[0].target)?.prod ? u.def.buildPower * .047 : 0), 0); c.short = s.t > 240 && c.cap < T.mIn * (s.t > 420 ? .68 : .55);
    // power out: production slows down and no upgrade starts until new generators stand
    c.floor = this.D.pace >= .9 ? (Math.max(0, s.t - 170) * 4 + Math.max(0, Math.min(s.t, 1200) - 450) * 6) * this.D.pace : 0; c.bare = c.armyV < c.floor && s.t > 240; // an army every base must have at this time: below it nothing else comes first
    this.mTop = Math.max((this.mTop || 0) * .998, T.mIn); // the best income of the last minutes: power is planned for that, not for what a blackout leaves of it
    c.dark = s.t > 100 && !c.threat && T.e < T.eMax * .12 && this.nightProof(c) < this.wantE(c); if (c.dark && c.armyV > c.armyWant * .3) T.armyShare = Math.min(T.armyShare, .3);
    this.yards = blds.filter(b => /sub_yard|naval_platform/.test(b.type));
    this.todo = [['hands'], ['line']]; if (this.foeT >= 0 && !s.teams[this.foeT].alive && s.foes(this.team).some(t => t.alive) || s.t > 900 && s.t - this.sightT > 480 && s.foes(this.team).filter(t => t.alive).length > 1) this.todo.unshift(['sight']); // the enemy it went for has fallen: on to the next one
    // new jobs only for builders without one; guards are re-checked now and then
    for (const b of units) if (b.def.builder && !b.upgrade && !b.fleeing && (!b.orders.length || b.orders[0].type !== 'guard' || s.t - (b.armyG ?? -99) > 40 && rnd() < .3)) if (!b.orders.length || b.orders[0].type === 'guard' || /^(build|repair|reclaim)$/.test(b.orders[0].type)) this.todo.push(['job', b.id]);
    this.todo.push(['up']); for (const f of facs) if (!f.upgrade && f.queue.length < 4) this.todo.push(['prod', f.id]); this.todo.push(['army'], ['scout'], ['strat']);
  }
  flight(c) {
    const {s, units} = c;
    // engineers under fire run home instead of building on
    if (this.D.pace > .5) for (const b of units) if (b.def.builder && !b.def.commander && !b.upgrade) { if (b.fleeing) { if (s.t - b.fleeing > 9 || dist(b, this.home) < 60) b.fleeing = 0; } else if (s.t - b.lastHit < 3 && dist(b, this.home) > 90 && b.def.domain !== 'sea') { b.fleeing = s.t; s.order([b.id], {type: 'move', x: this.home.x - this.fwd[0] * 25, z: this.home.z - this.fwd[1] * 25}); } }
  }
  // engineers at the working factories: a hand there costs a third of a factory and does the same work. As many as the army's share of the income asks for,
  // and they stay for a while instead of running from job to job
  lineCrew(c) {
    const {s, T} = c, t = s.t; for (const b of c.units) if (b.armyG && t - b.armyG < 40) { const f = b.orders[0]?.type === 'guard' && s.get(b.orders[0].target); if (!f || !f.def.factory || f.upgrade) b.armyG = 0; }
    if (this.D.pace < .6 || t < 300 && !c.threat || c.dark || t - (this.lineT || 0) < 2.5 || c.cap > T.mIn * (T.armyShare || .5) * .95) return; this.lineT = t; if (c.armyV > c.armyWant && T.m < c.mCap * .6) return;
    const crew = c.units.filter(b => b.def.builder && !b.def.commander), on = crew.filter(b => b.orders[0]?.type === 'guard' && s.get(b.orders[0].target)?.prod).length; if (on >= crew.length * (c.threat || c.bare ? .6 : t > 540 && c.short ? .56 : .45) || crew.length < 5) return;
    const F = c.facs.filter(f => f.prod && !f.upgrade).sort((p, q) => q.def.tier - p.def.tier || p.id - q.id); let best = null, bd = 1e9, bf = null;
    for (const b of crew) { const o = b.orders[0]; if (b.upgrade || b.fleeing || b.armyG || o && (o.type === 'guard' || o.type === 'move' || o.type === 'build' && (o.eid && s.get(o.eid)?.built > .3 || /^(metal|sea)_extractor|income|fusion/.test(o.id)) || o.type === 'repair' && s.get(o.target)?.built < 1)) continue; for (const f of F) { const d = dist(b, f) - f.def.tier * 60 + (o ? 60 : 0); if (dist(b, f) < 420 && d < bd && this.canReach(b, f, f.def)) { bd = d; best = b; bf = f; } } }
    if (best) { best.armyG = t; s.order([best.id], {type: 'guard', target: bf.id}); c.cap += best.def.buildPower * .047; }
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
    else if (!u.fleeing && dist(u, this.home) > (!c.threat && (u.orders[0]?.type === 'build' || s.t < 600 && this.yards?.length && s.t - u.lastHit > 20) ? 350 : 240) && u.orders[0]?.type !== 'move') s.order([u.id], {type: 'move', x: this.home.x, z: this.home.z});
    if (hp < .75) { const helper = c.units.filter(b => b.def.builder && b !== u && !b.def.sea && dist(b, u) < 260 && b.orders[0]?.target !== u.id).sort((a, b) => dist(a, u) - dist(b, u))[0]; const n = c.units.filter(b => b.def.builder && b.orders[0]?.target === u.id).length; if (helper && n < 2) s.order([helper.id], {type: 'repair', target: u.id}); }
  }

  // ---------- building ----------
  // land engineers and builder planes work on dry land only, ships in the water, the commander on both sides of the shore
  tryBuild(b, id, near, r = 170, step) {
    const s = this.sim, boat = b.def.sea; if (!near) return false; if (SEA[id]) { if (boat) id = SEA[id]; else if (b.def.wetBuilder && this.water && this.site(b, SEA[id], near, r, step, true)) return true; }
    if (boat && s.ground(near.x, near.z) > -4) { near = this.water && dist(b, this.water) < 280 ? this.water : {x: b.x, z: b.z}; r = Math.max(r, 180); }
    return this.site(b, id, near, r, step);
  }
  site(b, id, near, r, step) {
    const s = this.sim, d = getDef(id, this.f); if (!d || !s.wetOk(b) && d.placement === 'water' && !/^naval_platform/.test(id)) return false;
    s.dryOnly = !b.def.sea && !(b.def.wetBuilder && (near === this.water || d.under)); try { return this.place(b, id, near, r, step); } finally { s.dryOnly = false; s.wantWet = false; }
  }
  place(b, id, near, r, step) {
    const s = this.sim, key = id + '|' + (b.def.sea ? 's' : 'l'); if ((this.noSpot.get(key) || 0) > s.t || !this.legal.has(id)) return false;
    const d = getDef(id, this.f); if (!d) return false;
    // a long search is cut into pieces: places looked at in an earlier step are passed over, and the job goes on in the next step when this one has done its share
    const pk = b.id + '|' + id, P = this.search ??= new Map(), S0 = P.get(pk), from = S0 && s.t - S0.t < 3 ? S0.n : 0; let pos = 0; this.probe = () => { if (pos++ < from) return false; if (this.tests-- <= 0) { P.set(pk, {n: pos - 1, t: s.t}); throw LATER; } return true; };
    const yaw = Math.round(Math.atan2(this.fwd[0], this.fwd[1]) / (Math.PI / 2)) * Math.PI / 2;
    const wet = b.def.sea || d.placement === 'any' && this.water && near === this.water, far = d.placement === 'water' || d.placement === 'shore' || wet;
    let turn = 0; const land = d.factory && !far && !d.produces.every(q => getDef(q, this.f)?.air), yard = p => { let n = 0; for (const f of [10, 26, 42]) for (const q of [-12, 0, 12]) { const S = Math.sin(p.yaw || 0), C = Math.cos(p.yaw || 0), D = this.size(d)[0] / 2 + f; if (s.nav.okAt('land', p.x + S * D + C * q, p.z + C * D - S * q)) n++; } return n > 7; };
    // free deposits before the door will carry extractors one day: the door looks elsewhere while there is a choice
    const node = p => { if (this.sim.t < (this.tightT || 0)) return true; const S = Math.sin(p.yaw || 0), C = Math.cos(p.yaw || 0), R = this.size(d)[0] / 2; for (const n of s.w.metalKind === 'everywhere' ? [] : s.w.nodes || []) { const x = n.x - p.x, z = n.z - p.z, f = x * S + z * C; if (f > 0 && f < R + 50 && Math.abs(x * C - z * S) < R * .7 + 6) return false; } return true; };
    const good = p => (!b.def.commander || dist(p, this.home) < (far && d.factory ? 330 : 210)) && (!land || (yard(p) && node(p))) && (!far || this.canReach(b, p, d)) && (d.factory || s.ground(p.x, p.z) > -1 || !this.yards?.some(y => dist(y, p) < 62)) && this.tidy(p, d), at = (n, R, z) => s.findSpot(this.team, id, n.x, n.z, R, d.factory ? yaw + turn : 0, step ?? (d.factory ? 22 : 9), good, (x, y) => (!z || z(x, y)) && this.probe()); // keep the water in front of shipyards free
    // in its own zone first, then in a further base, then anywhere tidy
    const Z = wet ? null : this.zone(d); s.wantWet = wet; let spot = s.scanned(this.team, () => { let spot = !far && !d.factory && !d.armed && (d.group === 'eco' || d.converter) && (!d.extractor || (s.w.metalKind === 'everywhere' && /^(metal|sea)_ex/.test(id))) && d.placement !== 'vent' && d.footprint[0] <= 14 ? s.scanned(this.team, () => this.block(b, id, d, near, r)) : null; spot ||= at(near, r, Z);
    if (!spot && d.factory && !far) for (const k of [1, -1, 2]) { turn = k * Math.PI / 2; if ((spot = at(near, r, null))) break; } s.wantWet = false; // little room: let the door face another way
    if (!spot && Z && dist(near, this.home) < 220) { for (let i = this.sites.length - 1; i > 0 && !spot; i--) if (dist(b, this.sites[i]) < 500) spot = at(this.sites[i], 130, Z); if (!spot) { (this.full ??= {})[d.factory ? 'f' : 'e'] = s.t; spot = at(near, r, null); } }
    return spot; });
    P.delete(pk); if (P.size > 30) for (const [k, o] of P) if (s.t - o.t > 5) P.delete(k);
    if (!spot || !this.canReach(b, spot, d)) { if (!wet && !d.extractor) this.tightT = s.t + 60; this.noSpot.set(key, s.t + (d.under ? 12 : 25)); return false; } // no site now: look again later instead of scanning every turn
    s.order([b.id], {type: 'build', id, x: spot.x, z: spot.z, yaw: spot.yaw ?? 0}); this.c.bump(id); this.c.plans.push({def: d, x: spot.x, z: spot.z, yaw: spot.yaw ?? 0}); return true;
  }
  // small power plants, converters and stores stand in tidy blocks of nine (big ones: four), with a street all round the block
  block(b, id, d, near, R) {
    const s = this.sim, L = this.blocks ??= [], [w] = d.footprint, n = w > 10 ? 2 : 3, p = d.extractor ? 13 : w + 2, half = (n * p) / 2, own = (x, z) => this.c.blds.some(o => Math.abs(o.x - x) < 3 && Math.abs(o.z - z) < 3);
    for (let i = L.length - 1; i >= 0; i--) if (s.t - L[i].t > 120 && !this.c.blds.some(o => Math.abs(o.x - L[i].x) < L[i].h && Math.abs(o.z - L[i].z) < L[i].h) && !this.c.units.some(u => u.orders[0]?.type === 'build' && Math.abs(u.orders[0].x - L[i].x) < L[i].h && Math.abs(u.orders[0].z - L[i].z) < L[i].h)) L.splice(i, 1);
    const cell = (q, k) => ({x: q.x + (k % n - (n - 1) / 2) * p, z: q.z + ((k / n | 0) - (n - 1) / 2) * p}), next = q => { for (let k = 0; k < n * n; k++) { const c = cell(q, k); if (own(c.x, c.z) || s.reserved(this.team, c.x, c.z, -4) || !this.probe()) continue; const o = s.canPlace(this.team, id, c.x, c.z, 0, null, true); if (o.ok) return o; } return null; };
    for (const q of [...L].sort((x, y) => dist(x, b) - dist(y, b) || x.x - y.x || x.z - y.z)) if (q.w === w && q.wet === !!b.def.sea && dist(q, near) < R + 60) { const o = next(q); if (o && (!b.def.commander || dist(o, this.home) < 210) && this.canReach(b, o, d)) return o; }
    const Z = b.def.sea ? null : this.zone(d); for (let r = 0; r <= R; r += 16) { const m = Math.max(1, Math.round(r * 6.28 / 22)), off = rnd() * 6.28; for (let k = 0; k < m; k++) {
      const a = off + k / m * 6.28, q = {x: Math.round((near.x + Math.cos(a) * r) / 4) * 4, z: Math.round((near.z + Math.sin(a) * r) / 4) * 4, h: half, w, t: s.t, wet: !!b.def.sea}; if ((Z && !Z(q.x, q.z)) || !this.probe() || !this.tidy(q, d, n * p - 2)) continue;
      this.tests -= 4; let ok = 0; for (let k = 0; k < n * n; k++) { const c = cell(q, k); if (s.canPlace(this.team, id, c.x, c.z, 0, null, true).ok) ok++; else if (k - ok > n) break; } if (ok < n * n - n + 1) continue; const o = next(q); if (o && (!b.def.commander || dist(o, this.home) < 210) && this.canReach(b, o, d)) { L.push(q); return o; } } }
    return null;
  }
  // zones of a base, seen from its centre toward the enemy: economy behind, factories with their lanes in front, guns in a ring outside. null = goes anywhere
  zone(d) {
    const plate = this.sim.w.metalKind === 'everywhere' && d.extractor; if (d.wall || (/node|vent|water|shore/.test(d.placement) && !plate)) return null;
    const eco = d.group === 'eco' || d.solar || d.wind || d.converter || plate, gun = d.armed && d.size < 14 && !d.silo && d.weapons.some(w => w.ground), aa = d.armed && !gun; if (d.shield || d.repairPower) return null; // sensors and other helpers stay out of the factory yard as well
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
    for (const o of [...this.c.blds, ...this.c.plans || []]) {
      if (!o.def || o.def.wall || o.def.mine) continue; const [ow, oh] = this.size(o.def), dx = Math.abs(o.x - p.x) - (w + ow) / 2, dz = Math.abs(o.z - p.z) - (h + oh) / 2, gap = d.extractor && o.def.extractor ? 0 : d.factory && o.def.factory ? 32 : d.factory || o.def.factory ? 22 : tight ? 7 : Math.max(w, ow) > 12 ? 16 : 11;
      if (dx < gap && dz < gap) return false;
      for (const [f, q, qw] of [[o, p, w], [{def: d, x: p.x, z: p.z, yaw: p.yaw ?? 0}, o, ow]]) if (f.def.factory && !/airfield|seaplane_base/.test(f.def.id)) { const fx = Math.sin(f.yaw || 0), fz = Math.cos(f.yaw || 0), rx = q.x - f.x, rz = q.z - f.z, along = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx), R = this.size(f.def)[0] / 2; if (along > 0 && along < R + 46 + qw / 2 && side < R * .7 + qw / 2) return false; }
    }
    return true;
  }
  // a builder that has not come closer to its site for a while gives it up, and nobody of its kind tries that place again for two minutes
  jammed(b) {
    const s = this.sim, o = b.orders[0], w = b.aiW; if (!o || !/^(build|repair|reclaim)$/.test(o.type) || b.work || b.def.air) { b.aiW = null; return; } if (!w || w.o !== o || Math.hypot(w.x - b.x, w.z - b.z) > 5) { b.aiW = {o, x: b.x, z: b.z, t: s.t}; return; } if (s.t - w.t < 14) return;
    const q = o.type === 'build' && !o.eid ? o : s.get(o.target || o.eid) || o; if (q.x !== undefined) (this.bad ??= []).push({x: q.x, z: q.z, L: s.navLayer(b.def), t: s.t}); this.bad = (this.bad || []).filter(k => s.t - k.t < 120); b.orders.length = 0; b.aiW = null;
  }
  canReach(b, p, d) {
    if (b.def.air) return true; if (this.bad?.length) { const L = this.sim.navLayer(b.def); if (this.bad.some(k => k.L === L && Math.abs(k.x - p.x) < 7 && Math.abs(k.z - p.z) < 7 && this.sim.t - k.t < 120)) return false; } const n = this.sim.nav, L = this.sim.navLayer(b.def), e = n.ends(L, b.x, b.z, b.x, b.z); if (!e) return false;
    const id = n.area(L).id, me = id[e.S], r = (b.def.buildRange + d.size * .5 - (b.def.sea ? 20 : 3)) / n.cell; /* a hull stops short of the last cell at a shore */ return !!n.search(n.ci(p.x), n.cj(p.z), Math.floor(r), k => id[k] === me); // some ground it can walk to lies within its reach
  }
  // energy the economy should have for its metal income
  energy(b, c, must = false) {
    if (!must && c.T.e > c.T.eMax * .55 && this.nightProof(c) > c.T.eOut * 1.2 && c.s.t > 45) return false; // plenty already
    const {T, s} = c, tier = T.tech, site = b.def.sea ? this.water && dist(b, this.water) < 280 ? this.water : {x: b.x, z: b.z} : b.def.commander || s.t < 240 ? this.back(38) : this.powerSite(), R = 190;
    const small = c.count('solar_tracker', 'wind_turbine', 'tidal_generator');
    // one big plant at a time: everybody helps with it
    { const w = c.blds.find(x => x.built < 1 && x.def.income?.e >= 900 && dist(x, b) < 420 && this.canReach(b, x, x.def)); if (w) { s.order([b.id], {type: 'repair', target: w.id}); return true; } if (c.count('apex_reactor', 'adv_fusion', 'fusion_reactor') > c.blds.filter(x => x.built >= 1 && x.def.income?.e >= 900).length) return this.tryBuild(b, this.windMean > .24 ? 'wind_turbine' : 'solar_tracker', site, R); }
    if (tier >= 4 && T.mIn > 260 && this.tryBuild(b, 'apex_reactor', site, R)) return true;
    if (tier >= 3 && T.mIn > 85 && this.tryBuild(b, 'adv_fusion', site, R)) return true;
    if (tier >= 2 && rnd() < .6 && this.tryBuild(b, 'geothermal_plant', this.home, 260)) return true;
    if (tier < 2 && s.t > 150) { // a plant on a vent gives three times a turbine, but the walk must be worth it: one engineer per free vent, never a crowd
      let v = null, bd = b.def.commander ? 60 : 160; for (const q of s.w.vents || []) { const d = dist(q, b); if (d < bd && dist(q, this.home) < (b.def.commander ? 150 : 420) && ![...c.blds, ...c.plans].some(e => dist(e, q) < 9)) { bd = d; v = q; } } if (v && this.tryBuild(b, 'steam_generator', v, 14)) return true; }
    if (tier >= 2 && T.mIn > (this.windMean > .5 ? 60 : 42) && !(c.dark && small < 58 && this.windMean > .25) && this.tryBuild(b, 'fusion_reactor', site, R)) return true;
    if (tier >= 3 && small < 60 && T.mIn > 45 && !b.def.sea && (this.windMean > .24 && this.tryBuild(b, 'giant_wind_turbine', site, R) || this.tryBuild(b, 'solar_tower', site, R))) return true;
    //  once engineers build reactors: spend the time elsewhere
    if (tier >= 2 && small < 60 && T.mIn > 9 && this.legal.has('adv_wind_turbine') && this.tryBuild(b, this.windMean > .24 ? 'adv_wind_turbine' : 'adv_solar', site, R)) return true; if (small >= 58) return false;
    if (s.t < 600 && (this.windMean < .6 || s.t < 95) && s.env.sunElev > .3 && this.D.pace >= .9 && (s.t < 95 || T.m > c.mCap * .4 && T.e < T.eMax * .7 && s.env.day % 1 < .5 && s.env.day % 1 > .2) && this.tryBuild(b, 'solar_tracker', site, R)) return true; // a match starts in the morning: panels cost little energy and give at once what the first factory needs
    // half of every day is night: wind turns through it, the sun needs a store that carries the base to the morning
    const windy = s.w.wind?.strength ?? .6, wind = this.windMean > .24 && rnd() < .92; let sun = 0, store = 0; for (const e of c.blds) { if (e.def.solar) sun += e.def.income.e; if (/energy_storage/.test(e.type)) store += e.def.storage?.e || 0; }
    if (sun > 200 && store < Math.min(60000, sun * 22 - 2500) && T.eIn > T.eOut && T.e > T.eMax * .5 && (s.t > 330 || this.windMean <= .24) && T.m > 60 && (tier >= 2 && sun > 1500 && this.tryBuild(b, 'adv_energy_storage', site, R) || this.tryBuild(b, 'energy_storage', site, R))) return true;
    if (tier >= 2 && T.mIn > 9 && this.tryBuild(b, wind ? 'adv_wind_turbine' : 'adv_solar', site, R)) return true;
    if (this.tryBuild(b, wind ? 'wind_turbine' : 'solar_tracker', site, R)) return true;
    return this.tryBuild(b, 'solar_tracker', site, R) || this.tryBuild(b, 'wind_turbine', site, R) || this.tryBuild(b, 'tidal_generator', b.def.sea ? site : this.water, 180);
  }
  // energy it should have for its metal income
  wantE(c) { return Math.max(70, (90 + Math.min(c.s.t, 420) * (this.D.pace >= .9 && c.T.m > c.mCap * .25 && !c.bare ? .8 : .5)) * this.D.pace, Math.max(c.T.mIn, (this.mTop || 0) * .9) * (c.s.t < 300 ? 14 : 12.5) * Math.min(1, this.D.pace + .1) * (c.T.m > c.mCap * .5 && c.T.e < c.T.eMax * .35 && this.D.pace >= .9 ? 1.5 : 1) + (c.T.up || 0) * 1.05); }
  // metal income a side of this level aims for at this time of the match
  goal() { const m = this.sim.t / 60, D = this.D; return (m < 10 ? 4 * m : 40 + (m - 10) * 9) * D.pace * D.bonus; }
  // average energy over a day: solar gives nothing at night, so the present income alone is misleading
  nightProof(c) { const T = c.T, el = c.s.env.sunElev; let sun = 0; for (const e of c.done) if (e.def.solar) sun += e.def.income.e; const now = sun * Math.max(0, Math.sin(el)) * .72; let air = 0, mean = 0; for (const e of c.done) if (e.def.wind) { air += e.fe || 0; mean += e.def.income.e * this.windMean * T.bonus; } return Math.max(0, T.eIn - now - air + mean * .85) + sun * (T.eMax > sun * 18 ? .38 : .25); }
  job(b, c) {
    const {s, T, count, fam, facs, blds} = c, t = s.t, h = this.home, tier = T.tech, cmd = b.def.commander; this.legal = new Set(s.legalBuilds(b));
    const here = {x: b.x, z: b.z}, mex = count('metal_extractor', 'adv_metal_extractor', 'apex_extractor'), solar = count('solar_tracker', 'wind_turbine', 'tidal_generator');
    // finish abandoned frames first
    const frame = blds.find(x => x.built < 1 && dist(x, b) < (cmd ? 150 : 260) && !c.units.some(u => u !== b && u.def.builder && u.orders[0]?.eid === x.id) && this.canReach(b, x, x.def));
    if (frame) { s.order([b.id], {type: 'repair', target: frame.id}); return; }
    // units that came home damaged and buildings under repair
    if (!cmd && t > 240 && !(b.def.sea && this.landMap)) { const hurt = c.all.find(x => x !== b && x.built >= 1 && !x.upgrade && x.hp < x.def.hp * (x.def.kind === 'unit' ? .8 : .6) && x.def.cost.m >= 100 && s.t - x.lastHit > 5 && dist(x, this.home) < 190 && !(x.def.kind === 'unit' && x.orders.length && !x.healing) && c.units.filter(u => u.def.builder && u.orders[0]?.target === x.id).length < (x.def.cost.m > 1500 ? 3 : 1) && this.canReach(b, x, {size: x.def.size})); if (hurt) { s.order([b.id], {type: 'repair', target: hurt.id}); return; } }
    // a hand for a friend near by, while there is metal to spare: building sites, upgrades and damage
    if (!cmd && t > 180 && !c.threat && !c.dark && T.m > c.mCap * .3 && t - (this.palT || 0) > 8) { this.palT = t; let best = null, bv = 0; for (const x of s.list) { if (!x.alive || x.team === this.team || !s.ally(x.team, this.team) || x.def.kind !== 'building' || x.def.cost.m < 80) continue; const d = dist(x, b); if (d > 340 && !(d < 1200 && T.m > c.mCap * .55 && x.def.cost.m >= 900 && (x.built < .5 || x.upgrade && x.upgrade.p < .5)) || !(x.built < 1 || x.upgrade || x.hp < x.def.hp * .75)) continue; const v = Math.sqrt(x.def.cost.m) / (60 + d); if (v > bv && c.units.filter(u => u.def.builder && u.orders[0]?.target === x.id).length < 2 && this.canReach(b, x, x.def)) { bv = v; best = x; } }
      if (best) { s.order([b.id], {type: 'repair', target: best.id}); return; } }
    // three early bombers can end a match: one missile turret at the core before the first ones can come, a second when aircraft were seen
    if (this.D.pace >= .9 && t > 255 && t < 700 && T.mIn > 15 && count('missile_turret', 'aa_turret', 'flak_battery') < (this.airSeen > .3 && t > 330 ? 2 : 1) && dist(b, h) < 300 && this.tryBuild(b, 'missile_turret', {x: h.x + this.fwd[0] * 25, z: h.z + this.fwd[1] * 25}, 70)) return;
    // opening: 2 extractors, 2 power, factory, more extractors
    const totalF = FAMS.reduce((a, k) => a + fam(k), 0), nodesNear = cmd ? 150 : (230 + t * .9) * Math.min(1, this.D.pace + .1), frontier = {x: (cmd ? h.x : (here.x + h.x) / 2), z: (cmd ? h.z : (here.z + h.z) / 2)};
    if (mex < 2 && this.tryBuild(b, 'metal_extractor', h, 200)) return;
    const flush = this.D.pace >= .9 && T.m > c.mCap * .7 && t > 100 && t < 900 && !c.threat && this.nightProof(c) < this.wantE(c) * 1.5; // metal lies idle: power is what is missing
    if (flush && T.e < T.eMax * .5 && c.units.filter(u => u !== b && u.def.builder && u.orders[0]?.type === 'build' && (getDef(u.orders[0].id, this.f)?.income?.e || 0) > 0).length < Math.ceil(c.units.filter(u => u.def.builder).length * .5) && this.energy(b, c, true)) return;
    if (this.mine(b, c)) return;
    if (solar < 2 && T.eIn < 200 && this.energy(b, c)) return;
    const pace = this.D.pace, eAvg = this.nightProof(c); const want = this.wantE(c); // energy target
    // opening book: power for one factory, the factory, then the commander stands at it until the first engineers are out; a second factory with all hands
    const going = c.units.filter(u => u.def.builder && /^(metal|sea)_extractor$/.test(u.orders[0]?.id) && !u.orders[0].eid).length, brisk = pace >= .9, crew = c.units.filter(u => u.def.builder && !u.def.commander).length, firstCrew = brisk ? 5 : 2;
    if (t < 420 && !c.threat && totalF < 2) {
      if (brisk && mex < 3 && this.tryBuild(b, 'metal_extractor', h, 120)) return;
      if (totalF === 0) { if (solar < 5 && this.energy(b, c)) return; if (this.factory(b, c)) return; }
      else if (cmd && brisk && T.m > 150 && t > 95 && eAvg < Math.min(650, 60 + t * 1.8) && (crew > 0 || T.e < T.eMax * .5) && this.energy(b, c, true)) return; // the commander puts up plant after plant: power is what every opening lacks
      else if (brisk && T.m > c.mCap * .6 && T.e > T.eMax * .4 && eAvg > 240 && crew > 2 && !blds.some(x => x.def.factory && x.built < 1) && this.factory(b, c)) return; // full stores: the second factory is late already
      else if (cmd && brisk && crew < 6 && !(crew > 1 && T.e < 600)) { const f = facs.find(x => x.built >= 1 && x.prod); if (f) { if (T.eIn < 170 && T.e < T.eMax * .3 && this.energy(b, c)) return; s.order([b.id], {type: 'guard', target: f.id}); return; } }
      else {
        // the start metal lies idle without power: panels and turbines before the second factory; meanwhile some engineers already walk to the outer deposits
        if (brisk && !cmd && crew > 2 && !(mex > 5 && T.m > c.mCap * .85) && going < Math.ceil(crew * .4) && this.tryBuild(b, 'metal_extractor', h, 380)) return;
        if (brisk && eAvg < (T.m > c.mCap * .3 ? 300 : 230) && !(cmd && crew > 2 && T.e > T.eMax * .75) && this.energy(b, c, true)) return;
        if (crew >= firstCrew - 2 && (brisk ? T.e > T.eMax * .6 || eAvg > 250 && T.e > T.eMax * .25 : eAvg > 100 && T.e > T.eMax * .45) && this.factory(b, c)) return;
      }
    }
    if (brisk && t < 480 && !c.threat && (!cmd || crew >= firstCrew) && (T.e > T.eMax * .2 || going < crew * .4) && (T.m < c.mCap * .7 || eAvg > want) && mex < 16 && this.tryBuild(b, 'metal_extractor', cmd ? h : t < 200 ? h : frontier, cmd ? 130 : Math.max(330, nodesNear))) return; // metal is what the opening lacks: every deposit in reach first
    // on the islands ships and the commander add yards and seaplane bases as the income grows
    if (b.def.wetBuilder && this.water && !this.landMap && brisk && t > 270 && !c.threat && T.mIn > 32 && totalF < Math.min(this.D.maxFac + 2, 1 + T.mIn / 32) && !facs.some(f => f.built < 1) && blds.filter(x => x.def.factory && x.built < 1).length < 1 && this.factory(b, c)) return;
    // a growing army all match: while there are fewer fighting units than the clock asks for, a third of the engineers stand at the factories
    if (brisk && !cmd && t > 200 && crew > 3) { const n = c.units.filter(u => u.def.armed && !u.def.commander).length, g = c.units.filter(u => u.def.builder && u.orders[0]?.type === 'guard' && s.get(u.orders[0].target)?.prod).length; if ((n < Math.min(this.D.army * .7, (t < 300 ? t / 18 : 16 + (t - 300) * .08) * pace) || c.armyV < c.armyWant) && c.cap < T.mIn * (T.armyShare || .5) * 1.05 && g < crew * (c.threat ? .6 : .45)) { const f = facs.filter(x => x.prod && !x.upgrade && dist(x, b) < 420 && s.get(x.prod)?.def.armed).sort((x, y) => y.def.tier - x.def.tier || dist(x, b) - dist(y, b) || x.id - y.id).find(x => this.canReach(b, x, x.def)); if (f) { s.order([b.id], {type: 'guard', target: f.id}); c.cap += b.def.buildPower * .047; return; } } }
    // the leading factory climbs with many hands: a tier is worth more than anything else that could be built meanwhile
    if (brisk && !c.dark && !c.threat) { const up = facs.find(x => x.upgrade && x.def.tier === tier), n = up && c.units.filter(u => u.def.builder && u.orders[0]?.target === up.id).length; if (up && n < Math.min(4 + tier, Math.ceil(crew * .6)) && dist(up, b) < 420 && this.canReach(b, up, up.def)) { s.order([b.id], {type: 'guard', target: up.id}); return; } }
    { const w = t < 600 && blds.find(x => x.built < 1 && x.def.factory && dist(x, b) < 260 && c.units.filter(u => u.def.builder && (u.orders[0]?.target === x.id || u.orders[0]?.eid === x.id)).length < 4 && this.canReach(b, x, x.def)); if (w) { s.order([b.id], {type: 'repair', target: w.id}); return; } } // a new factory gets all hands
    if ((T.e < T.eMax * .15 && T.eIn < T.eOut + 10) || eAvg < want * (c.dark ? 1 : t < 240 ? .85 : .7)) if (this.energy(b, c)) return;
    if (totalF === 0 && this.factory(b, c)) return;
    if (this.town(b, c, true)) return; // first eyes and ears, and what was destroyed
    // too many projects at once starve each other: join a running one instead of opening the next
    c.starved = T.stall && T.scale < .55 && mex >= 4;
    const help = p => { const f = facs.filter(x => (x.upgrade || (x.prod && s.get(x.prod)?.def[p])) && dist(x, b) < 420).sort((x, y) => (y.upgrade ? 1 : 0) - (x.upgrade ? 1 : 0) || dist(x, b) - dist(y, b)).find(x => this.canReach(b, x, x.def)); if (f) s.order([b.id], {type: 'guard', target: f.id}); return !!f; };
    if (c.starved && t > 180 && rnd() < (c.threat ? .9 : c.armyV < c.armyWant * .5 ? .6 : .3)) {
      const energyShort = T.e < T.eMax * .12 && T.eIn < want; if (energyShort && this.energy(b, c)) return;
      if (help('armed')) return; const w = blds.filter(x => x.built < 1 && dist(x, b) < 300).sort((x, y) => y.built - x.built).find(x => this.canReach(b, x, x.def)); if (w) { s.order([b.id], {type: 'repair', target: w.id}); return; }
    }
    // engineers at the factories: the cheapest way to turn income into an army while the factories are still small
    if (!cmd && !c.dark && t > 210 && c.armyV < c.armyWant && c.cap < T.mIn * (c.threat ? .75 : .5) && c.units.filter(u => u.def.builder && u.orders[0]?.type === 'guard').length < c.units.filter(u => u.def.builder).length * (c.threat ? .6 : .4)) { const f = facs.filter(x => x.prod && !x.upgrade && dist(x, b) < 420 && s.get(x.prod)?.def.armed).sort((x, y) => y.def.tier - x.def.tier || dist(x, b) - dist(y, b) || x.id - y.id).find(x => this.canReach(b, x, x.def)); if (f) { s.order([b.id], {type: 'guard', target: f.id}); c.cap += b.def.buildPower * .047; return; } }
    // plants that climb a tier in place: a pair of hands makes it quick
    if (tier >= 2 && !cmd && !c.threat && this.assistUp(b, c)) return;
    if (this.settle(b, c)) return;
    // better extractors on the same nodes
    if (tier >= 2 && T.mIn > 8 && !c.dark && rnd() < .85) {
      for (const id of ['apex_extractor', 'apex_sea_extractor', 'adv_metal_extractor', 'adv_sea_extractor']) {
        const top = /^apex/.test(id); if (!this.legal.has(id) || (top && T.mIn < 40)) continue; const busy = blds.filter(x => x.def.extractor && x.upgrade).length; if (busy >= (top ? 1 + T.mIn / 80 : 2 + T.mIn / 30)) break;
        const old = blds.filter(x => x.def.extractor && x.def.upgradeTo === id && x.built >= 1 && !x.upgrade && !c.plans.some(o => o.x === x.x && o.z === x.z) && dist(x, b) < 330 && this.canReach(b, x, x.def)).sort((x, y) => dist(x, b) - dist(y, b))[0];
        if (old) { c.plans.push({def: old.def, x: old.x, z: old.z, yaw: 0}); s.order([b.id], {type: 'build', id, x: old.x, z: old.z, yaw: 0}); return; }
      }
    }
    if (!cmd && b.def.tier >= 2 && T.mIn > 38 * pace && !(c.bare && rnd() < .8) && this.special(b, c)) return;
    if (!cmd && t < 900 && this.found(b, c)) return;
    const mexGoal = s.w.metalKind === 'everywhere' ? 6 + t / 20 * pace : 99; // all-metal ground: extractors grow with the clock all match
    if (mex < mexGoal && rnd() < .9 && this.tryBuild(b, 'metal_extractor', frontier, nodesNear)) return;
    // a store that holds a few seconds of income only spills it
    if (brisk && t > 480 && T.mIn > 40 && T.m > c.mCap * .8 && count('metal_storage', 'adv_metal_storage') < Math.min(5, 1 + T.mIn / 70) && !blds.some(x => x.built < 1 && x.def.storage?.m > 0) && this.tryBuild(b, 'metal_storage', this.back(50), 190)) return;
    if (this.town(b, c)) return; // the town plan: cover, outposts, walls, sensors
    // full energy and an empty metal store: converters come before more generators
    if (T.e > T.eMax * .75 && T.m < c.mCap * .25 && T.eIn > T.eOut + 60) { if (tier >= 2 && T.eIn - T.eOut > 300 && this.tryBuild(b, 'adv_metal_maker', this.back(55), 190)) return; if (t > 240 && eAvg > T.eOut * .9 && count('metal_maker') < Math.min(12, t / 60) && blds.filter(x => x.built < 1 && x.def.converter).length < 2 && this.tryBuild(b, 'metal_maker', this.back(55), 190)) return; }
    if (eAvg < want && this.energy(b, c)) return;
    // metal piles up: another factory, or more hands at the ones that work
    if (c.short && !cmd && (T.m > c.mCap * .5 || t > 420 && !c.dark && c.cap < T.mIn * .5 && T.mIn > 45 && blds.filter(x => x.built < 1 && x.def.factory).length < 1 + T.mIn / 200)) { if (this.factory(b, c)) return; if (rnd() < .7 && help('armed')) return; }
    // steady growth: once every deposit in reach is taken, energy is turned into metal, in step with the clock
    if (tier >= 2 && !c.threat && !(c.short && t > 600) && T.mIn < this.goal() && eAvg > T.eOut && T.e > T.eMax * .3 && c.armyV > c.armyWant * .3 && blds.filter(x => x.built < 1 && x.def.converter).length < 1 + T.mIn / 60 && this.tryBuild(b, 'adv_metal_maker', this.back(55), 190)) return;
    // several builders on one big site finish it sooner than several half-built sites
    { const w = blds.filter(x => x.built < 1 && x.def.buildTime > 5000 && dist(x, b) < 200 && c.units.filter(u => u.def.builder && (u.orders[0]?.target === x.id || u.orders[0]?.eid === x.id)).length < 2 + tier).sort((x, y) => dist(x, b) - dist(y, b)).find(x => this.canReach(b, x, x.def)); if (w && rnd() < .6) { s.order([b.id], {type: 'repair', target: w.id}); return; } }
    // tier 3 and 4 upgrades are huge: up to four builders help the leading factory
    { const big = facs.find(x => x.upgrade && x.def.tier >= 2); if (big && c.units.filter(u => u.def.builder && u.orders[0]?.target === big.id).length < 4 && this.canReach(b, big, big.def)) { s.order([b.id], {type: 'guard', target: big.id}); return; } }
    // the army comes before luxury: lend build power to a producing factory
    if (t > 200 && c.armyV < c.armyWant && (c.threat || rnd() < .6)) { const f = facs.filter(x => x.prod && !x.upgrade && dist(x, b) < 300 && s.get(x.prod)?.def.armed).sort((x, y) => dist(x, b) - dist(y, b)).find(x => this.canReach(b, x, x.def)); if (f) { s.order([b.id], {type: 'guard', target: f.id}); return; } }
    if (this.found(b, c)) return; for (let i = 1; i < this.sites.length; i++) if (!cmd && !b.def.sea && !c.starved && dist(b, this.sites[i]) < 520 && rnd() < .4 && this.outpost(b, c, i)) return;
    if (this.defence(b, c)) return;
    if (this.factory(b, c)) return;
    // energy to spare: turn it into metal; metal to spare: store it
    if (T.e > T.eMax * .8 && T.eIn > T.eOut * 1.15 + 60) { if (tier >= 2 && T.eIn - T.eOut > 260 && this.tryBuild(b, 'adv_metal_maker', this.back(55), 190)) return; if (T.eIn - T.eOut > 90 && count('metal_maker') < 12 && this.tryBuild(b, 'metal_maker', this.back(55), 190)) return; }
    // wrecks near the base are free metal
    if (T.m < c.mCap * .6 && !b.def.commander && s.t - (this.wreckT || 0) > 8) { this.wreckT = s.t; let w = null, bd = 200; for (const f of s.features.values()) if (f.kind === 'wreck' && f.m > 40 && dist(f, h) < 300 && !c.units.some(u => u.orders[0]?.fid === f.id)) { const d = dist(f, b); if (d < bd) { bd = d; w = f; } } if (w && this.canReach(b, w, {size: 6})) { s.order([b.id], {type: 'reclaim', fid: w.id}); return; } }
    if (T.m > T.mMax * .85 && count('metal_storage') < 3 && rnd() < .5 && this.tryBuild(b, 'metal_storage', this.back(50), 190)) return;
    if (tier >= 2 && T.mIn > 30 && count('adv_metal_storage') < 1 + (tier > 2 ? 1 : 0) && this.tryBuild(b, 'adv_metal_storage', this.back(60), 190)) return;
    if (tier >= 2 && T.mIn > 25 && count('energy_storage', 'adv_energy_storage') < tier && (this.tryBuild(b, 'adv_energy_storage', this.back(60), 190) || this.tryBuild(b, 'energy_storage', this.back(60), 190))) return;
    // help whatever is being built that matters most
    const jobs = c.done.filter(x => (x.upgrade || (x.def.factory && x.prod)) && dist(x, b) < 420).sort((x, y) => (y.upgrade ? 1 : 0) - (x.upgrade ? 1 : 0) || dist(x, b) - dist(y, b)), f = jobs.find(x => this.canReach(b, x, x.def));
    if (f) { s.order([b.id], {type: 'guard', target: f.id}); return; }
    if (T.eIn < want * 1.8 && !b.def.sea) this.energy(b, c);
  }
  factory(b, c) {
    const {T} = c, fam = k => c.fam(k), D = this.D, total = FAMS.reduce((a, k) => a + c.fam(k), 0), max = Math.min(D.maxFac + Math.floor(T.mIn / (c.short ? 30 : 55)), 1 + Math.floor(T.mIn / (c.s.t < 600 ? 15 : 12)) + (T.m > c.mCap * .8 ? 1 : 0));
    if ((total >= max && !(this.stale && fam('airfield') < 1)) || (total > 1 && T.mIn < 25 && c.facs.some(f => f.upgrade)) || (this.landMap && total > 1 && T.tech < 2 && D.maxTier > 1 && c.s.t < 480 * D.tech && !c.facs.some(f => f.upgrade) && !c.bare && T.m < c.mCap * .8)) return false; // the step to tier 2 comes before a third factory
    const land = this.landMap, wet = this.navalMap && this.water, order = [];
    if (this.stale && fam('airfield') < 2) order.push('airfield');
    if (land) order.push(rnd() < .5 ? 'bot_lab' : 'tank_factory', 'tank_factory', 'bot_lab', wet ? 'naval_platform' : 'airfield', 'airfield', wet ? 'sub_yard' : 'tank_factory', ...(wet ? ['seaplane_base'] : []));
    else if (wet) order.push(...(total === 0 && dist(this.home, this.water) > 170 ? ['tank_factory'] : []), 'naval_platform', this.reach.hover ? 'tank_factory' : 'airfield', 'airfield', 'sub_yard', 'seaplane_base', 'tank_factory', 'bot_lab', 'naval_platform');
    else order.push(this.reach.hover || this.reach.amphib ? 'tank_factory' : 'airfield', 'airfield', 'tank_factory', 'bot_lab');
    const first = order.filter(k => fam(k) < 1); order.splice(0, order.length, ...first, ...order.filter(k => fam(k) > 0)); // a family it does not have yet before a second one of the same
    for (const k of order) {
      if (!land && fam(k) > 0 && (k === 'bot_lab' || (k === 'tank_factory' && !this.reach.hover && !this.reach.amphib))) continue; // walkers that cannot leave the island: one factory is enough
      if (fam(k) > 0 && !(k === 'airfield' && this.stale && fam(k) < 2) && !((k === 'tank_factory' || (!land && (k === 'airfield' || k === 'naval_platform'))) && total >= 3 && fam(k) < 1 + Math.floor(total / 3)) && !(c.short && (T.m > c.mCap * .4 || T.mIn > 60) && fam(k) < 2 + T.mIn / 110)) continue; const sea = /sub_yard|naval|seaplane/.test(k);
      if (this.tryBuild(b, k + '_t1', sea ? this.water : this.factorySlot(c), sea ? 170 : c.s.t > 600 ? 270 : 190)) return true;
    }
    return false;
  }
  // factories spread out sideways in front of the base instead of piling up on one spot; a further base gets its own ones
  factorySlot(c) {
    const h = c.facs.length > 2 && this.sites.length > 1 ? this.sites[1 + c.facs.length % (this.sites.length - 1)] : this.home; let best = null, bs = -1e9;
    for (const q of [0, 85, -85, 165, -165]) for (const f of [38, 118]) { const p = {x: h.x + this.fwd[0] * f + this.fwd[1] * q, z: h.z + this.fwd[1] * f - this.fwd[0] * q}; if (!this.sim.inBounds(p.x, p.z, 40) || this.sim.ground(p.x, p.z) < .5) continue; let n = 200; for (const o of c.blds) if (o.def.factory) n = Math.min(n, dist(o, p)); const v = Math.min(n, 95) - Math.abs(q) * .25 - f * .2; if (v > bs) { bs = v; best = p; } }
    return best || this.front(25);
  }
  // all-metal maps: the ground and the sea floor belong to whoever takes them. Settlers leave the base for good and fill one claim after the other,
  // outwards from home, also while the base is under fire. A claim: six extractors, the power for them, sight and guns
  settle(b, c) {
    const s = this.sim, t = s.t, T = c.T, boat = !!b.def.sea, D = this.D; if (s.w.metalKind !== 'everywhere' || t < Math.min(480, Math.max(200, D.expand)) || b.def.commander || D.pace < .6) return false;
    const crew = c.units.filter(u => u.def.builder && !u.def.commander && !!u.def.sea === boat).sort((p, q) => p.id - q.id), i = crew.indexOf(b); if (crew.length < 2 || (boat ? i < 1 : i % 3 !== 1)) return false;
    const L = this.claims ??= [], S = this.settlers ??= new Map(), mine = q => c.blds.filter(e => e.def.extractor && dist(e, q) < 105).length + c.plans.filter(e => e.def?.extractor && dist(e, q) < 105).length, hot = q => this.known().some(e => e.def.armed && !e.def.air && dist(e, q) < 230);
    let q = L.find(o => o.n === S.get(b.id)); if (q && (q.full || mine(q) >= 6 || hot(q))) { if (!hot(q)) q.full = t; q = null; }
    for (const o of L) if (o.full && t - o.full > 200 && mine(o) < 5) o.full = 0; // lost ground is taken again
    if (!q) {
      const free = L.filter(o => !o.full && o.wet === boat && !hot(o) && [...S].filter(([k, n]) => n === o.n && k !== b.id && s.get(k)?.alive).length < 2 && this.canReach(b, o, {size: 8})).sort((x, y) => dist(x, b) - dist(y, b))[0]; q = free;
      if (!q && L.filter(o => !o.full).length < 10 && L.length < 60 && t - (this.claimT || 0) > 6) {
        this.claimT = t; let bv = 1e9, best = null; for (const a of [this.home, ...L]) for (let k = 0; k < 8; k++) { const R = a === this.home ? 340 : 290, w = k * Math.PI / 4 + (a.n || 0) * .3, p = {x: Math.round(a.x + Math.sin(w) * R), z: Math.round(a.z + Math.cos(w) * R)}, h = dist(p, this.home), g = s.ground(p.x, p.z);
          if (!s.inBounds(p.x, p.z, 80) || (boat ? g > -6 : g < .5) || h > dist(p, this.enemyHome) * .95 || L.some(o => dist(o, p) < 260) || hot(p)) continue; const v = h + dist(p, b) * .5 + (dist(p, this.enemyHome) < this.far * .5 ? 200 : 0); if (v < bv && this.canReach(b, p, {size: 8})) { bv = v; best = p; } }
        if (best) { q = {...best, n: (this.claimN = (this.claimN || 0) + 1), wet: boat, full: 0}; L.push(q); if (!boat && this.sites.length < 8 && dist(q, this.home) > 300) this.sites.push({x: q.x, z: q.z}); }
      }
      if (!q) { S.delete(b.id); return false; } S.set(b.id, q.n);
    }
    const n = mine(q), have = (f, R = 140) => c.blds.filter(e => dist(e, q) < R && f(e.def)).length + c.plans.filter(e => e.def && dist(e, q) < R && f(e.def)).length, gun = {x: q.x + this.fwd[0] * 60, z: q.z + this.fwd[1] * 60};
    this.noSpot.delete((boat ? 'sea_extractor|s' : 'metal_extractor|l')); // no room at home says nothing about this place
    if (T.eIn < T.eOut * 1.05 + 30 && T.e < T.eMax * .5 && have(d => d.income?.e > 0) < 6 && this.tryBuild(b, boat ? 'tidal_generator' : 'solar_tracker', q, 120)) return true;
    if (n >= 3 && t > 420 && (boat ? this.legal.has('torpedo_launcher') && have(d => d.armed) < 1 && this.tryBuild(b, 'torpedo_launcher', gun, 90) : this.outpost(b, c, q))) return true;
    if (this.tryBuild(b, 'metal_extractor', q, 95)) return true; q.full = t; S.delete(b.id); return false;
  }
  // maps with deposits: a share of the engineers does nothing but take them, nearest to home first, several in a row on one walk, and leaves a gun at far groups.
  // An extractor pays for itself in half a minute, so this goes on all match; lost ones are taken again once the place is quiet
  mine(b, c) {
    const s = this.sim, t = s.t, D = this.D, k = D.pace, N = s.w.nodes || []; if (k < .9 /* beginner and easy expand as before */ || s.w.metalKind === 'everywhere' || !N.length || b.def.commander || t < 60 || c.threat && t > 300 && dist(c.threat, this.home) < 160) return false;
    const T = c.T, crew = c.units.filter(u => u.def.builder && !u.def.commander), out = crew.filter(u => u !== b && u.orders.some(o => o.type === 'build' && !o.eid && /extractor/.test(o.id))).length;
    const thin = T.e < T.eMax * .35 && this.nightProof(c) < this.wantE(c) * .85; if (thin && out >= Math.max(1, Math.floor(crew.length * .2))) return false; // power first: metal without it builds nothing
    const L = this.openNodes(c); if (!L.length) return false; const most = Math.min(Math.ceil(L.length / 2), T.m > c.mCap * .9 && T.e < T.eMax * .5 && k >= .9 ? 2 : 99, k < .6 ? 1 : k < .9 ? (t < 600 ? 1 : 2) : Math.max(2, Math.ceil(crew.length * (t < 480 ? .38 : .28)))); if (out >= most) return false;
    const boat = !!b.def.sea, ok = n => (n.wet ? boat || b.def.air && s.wetOk(b) : !boat) && !n.taken && this.canReach(b, n, {size: 8}); const rate = n => dist(n, b) + n.d * .55 - (n.kin || 0) * 25; let at = null; const l = L.filter(n => !n.taken).sort((p, q) => rate(p) - rate(q) || p.i - q.i); for (let i = 0; i < l.length && i < 10; i++) if (ok(l[i])) { at = l[i]; break; } if (!at) return false;
    const id = this.legal.has(boat || at.wet ? 'sea_extractor' : 'metal_extractor') ? boat || at.wet ? 'sea_extractor' : 'metal_extractor' : null; if (!id) return false; const d = getDef(id, this.f); let n = 0, far = null; const hops = k < .6 ? 1 : k < .9 ? 2 : 3;
    while (at && n < hops) { at.taken = 1; s.wantWet = at.wet; const p = s.canPlace(this.team, id, at.x, at.z, 0, null, true); s.wantWet = false; if (p.ok) { s.order([b.id], {type: 'build', id, x: p.x, z: p.z, yaw: p.yaw ?? 0}, n > 0); this.c.bump(id); c.plans.push({def: d, x: p.x, z: p.z, yaw: 0}); n++; if (at.d > 230) far = at; } else (this.nodeBad ??= new Map()).set(at.i, t + 60);
      let bn = null, bd = 150; for (const q of L) if (!q.taken && q.wet === at.wet) { const v = dist(q, at); if (v < bd) { bd = v; bn = q; } } at = bn; }
    if (!n) return false;
    if (far && !boat && k >= .9 && t > 240 && T.mIn > 14 && !c.blds.some(e => e.def.armed && dist(e, far) < 100)) { const g = T.mIn > 45 && this.legal.has('gatling_tower') ? 'gatling_tower' : 'mg_turret', x = far.x + this.fwd[0] * 17, z = far.z + this.fwd[1] * 17, p = this.legal.has(g) ? s.canPlace(this.team, g, x, z, 0, null, true) : null; if (p?.ok) s.order([b.id], {type: 'build', id: g, x: p.x, z: p.z, yaw: p.yaw ?? 0}, true); }
    return true;
  }
  // deposits this side may take now: free as far as it knows, no guns or troops near, on its own side of the map first and beyond the middle when it is the stronger one
  openNodes(c) {
    const s = this.sim, t = s.t; if (this.nodeT === t && this.nodeL) return this.nodeL; this.nodeT = t; const kn = this.known().filter(e => e.def.extractor || e.def.armed && !e.def.air && e.built > .5), ex = [...c.blds, ...c.plans].filter(e => e.def.extractor), out = [], reach = (260 + t * 1.5) * Math.min(1, this.D.pace + .05), lim = c.edge > 1.3 && t > 600 ? .3 : .47; const N = s.w.nodes;
    for (let i = 0; i < N.length; i++) { const n = N[i], d = dist(n, this.home); if (d > reach) continue; const e = dist(n, this.enemyHome); if (d / (d + e) > 1 - lim || e < 330 && this.far > 700) continue; if (ex.some(q => Math.abs(q.x - n.x) < 6 && Math.abs(q.z - n.z) < 6)) continue; if ((this.nodeBad?.get(i) || 0) > t) continue;
      if (kn.some(q => q.def.extractor ? dist(q, n) < 6 : dist(q, n) < Math.min(260, q.def.maxRange + 30)) || (this.lostAt || []).some(q => t - q.t < 70 && dist(q, n) < 130) || s.list.some(q => q.alive && q.def.extractor && q.team !== this.team && s.ally(q.team, this.team) && dist(q, n) < 6)) continue;
      out.push({x: n.x, z: n.z, i, d, wet: s.ground(n.x, n.z) < -1, kin: 0}); }
    for (const a of out) for (const b of out) if (a !== b && dist(a, b) < 120) a.kin++; return this.nodeL = out;
  }
  // a further base: where a group of deposits is already held (or simply free ground on all-metal maps), well away from the enemy
  found(b, c) {
    const s = this.sim, t = s.t; if (t < this.D.expand || this.sites.length >= 4 || b.def.commander || b.def.sea || c.threat || t - (this.foundT || 0) < 40) return false; this.foundT = t;
    const far = p => this.sites.every(q => dist(p, q) > 300) && dist(p, this.enemyHome) > this.far * .42, plate = s.w.metalKind === 'everywhere'; let best = null, bs = 0;
    const cand = plate ? [0, 1, 2, 3, 4, 5].map(k => { const a = Math.atan2(this.fwd[0], this.fwd[1]) + (k - 2.5) * .6; return {x: this.home.x + Math.sin(a) * 360, z: this.home.z + Math.cos(a) * 360}; }).filter(p => s.inBounds(p.x, p.z, 90)) : c.blds.filter(e => e.def.extractor && e.built >= 1);
    for (const p of cand) { if (!far(p) || s.ground(p.x, p.z) < .5) continue; const near = plate ? 2 + rnd() : (s.w.nodes || []).filter(n => dist(n, p) < 130).length, v = near / (1 + dist(p, this.home) / 900); if (near >= 2 && v > bs && this.canReach(b, p, {size: 20})) { bs = v; best = p; } }
    if (!best) return false; this.sites.push({x: best.x, z: best.z}); return this.outpost(b, c, this.sites.length - 1);
  }
  // what a further base needs first: sight, guns, cover against aircraft; factories follow by factorySlot()
  outpost(b, c, i) {
    const p = typeof i === 'object' ? i : this.sites[i], n = f => c.blds.filter(e => dist(e, p) < 150 && f(e.def)).length + c.units.reduce((a, u) => a + u.orders.filter(o => o.type === 'build' && !o.eid && dist(o, p) < 150 && f(getDef(o.id, this.f))).length, 0), gun = {x: p.x + this.fwd[0] * 70, z: p.z + this.fwd[1] * 70};
    if (n(d => d.radar > 0) < 1 && this.tryBuild(b, 'radar_tower', p, 110)) return true;
    if (n(d => d.armed && d.weapons.some(w => w.ground)) < 2 + c.T.tech && this.tryBuild(b, c.T.tech > 1 && this.legal.has('laser_turret') ? pick(['laser_turret', 'heavy_cannon_turret']) : pick(['cannon_turret', 'mg_turret']), gun, 120)) return true;
    return n(d => d.armed && d.weapons.some(w => w.air)) < 1 + (this.airSeen > .5 ? 1 : 0) && this.tryBuild(b, 'aa_turret', p, 110);
  }
  // power plants, converters, extractors and stores climb in place, without an engineer: what pays back soonest goes first, as long as the
  // running ones do not take more than a share of the income. A plant gives half while it climbs, so in the dark only small ones start.
  grow(c) {
    const {s, T} = c, k = this.D.pace; if (T.tech < 2 || k < .9 /* the easy levels leave this to their engineers */ || s.t - (this.growT || 0) < 3 / k) return; this.growT = s.t;
    const run = c.done.filter(e => e.upgrade && !e.def.factory), draw = run.reduce((a, e) => { const d = getDef(e.upgrade.to, e.f); return a + d.cost.m * 100 / d.buildTime; }, 0), rich = T.m > c.mCap * .5;
    if (draw > T.mIn * (rich ? .8 : c.threat || c.bare ? .16 : T.mIn < 90 ? .45 : .34) || c.starved && !rich) return;
    const eAvg = this.nightProof(c), needE = eAvg < this.wantE(c) * 1.05 || T.e < T.eMax * .25 && T.eIn < T.eOut + 40, spare = T.eIn - T.eOut, wind = Math.max(.15, this.windMean), busy = {}; for (const e of run) busy[e.type] = (busy[e.type] || 0) + 1;
    const glut = c.short && s.t > 480 && T.m > c.mCap * .5; // more metal than its factories can use: no more of it for now
    let best = null, bv = 0; for (const e of c.done) {
      const d = e.def; if (e.upgrade || !d.upgradeTo || d.factory || (e.upFail || 0) > s.t || s.t - e.lastHit < 20) continue; const to = getDef(d.upgradeTo, e.f); if (!to || to.tier > Math.min(T.tech, this.D.maxTier)) continue; const n = busy[e.type] || 0, m = to.cost.m; let v = 0;
      if (d.extractor) { if (c.plans.some(o => o.x === e.x && o.z === e.z) || c.dark || glut || n > 1 + T.mIn / 40 || spare < (to.upkeep.e - d.upkeep.e) && T.e < T.eMax * .5) continue; v = (to.income.m - d.income.m) * (e.yieldF ?? 1) * T.bonus / m; }
      else if (d.converter) { if (needE || glut || n > 1 + T.mIn / 90 || spare < 150 || T.e < T.eMax * .6) continue; v = (to.income.m - d.income.m) / (m + 1000); }
      else if (d.income.e > 0) { const g = (to.income.e - d.income.e) * (d.wind ? wind : d.solar ? .42 : 1); if (!needE && !(rich && T.eIn < T.mIn * 22) || n > 1 + T.mIn / 90 || d.income.e * .5 > Math.max(60, spare) && T.e < T.eMax * .7 || m > T.mIn * 170) continue; v = g / 18 / m; }
      else if (to.storage.m > d.storage.m) { if (T.m < T.mMax * .85 || n) continue; v = .004; } else if (to.storage.e > d.storage.e) { if (T.e < T.eMax * .9 || n || T.mIn < 40) continue; v = .002; } else continue;
      v /= 1 + dist(e, this.home) / 1500; if (v > bv) { bv = v; best = e; }
    }
    if (best && !s.startUpgrade(best.id)) best.upFail = s.t + 60;
  }
  assistUp(b, c) {
    const {s} = c; if (s.t - (b.asT || 0) < 6) return false; b.asT = s.t; let best = null, bd = 300; for (const e of c.done) if (e.upgrade && !e.def.factory && !e.def.commander) { const d = dist(e, b); if (d < bd && !c.units.some(u => u !== b && u.def.builder && u.orders[0]?.target === e.id) && this.canReach(b, e, e.def)) { bd = d; best = e; } }
    if (!best) return false; s.order([b.id], {type: 'repair', target: best.id}); return true;
  }
  // one of each: sensors, jammers, shields, heavy guns, missiles, in the order of their price, as soon as the income carries them
  special(b, c) {
    const {s, T, count} = c, k = this.D.pace; if (T.tech < 2 || (T.stall && T.scale < .3) || s.t - (this.specT || 0) < 28 / k / Math.max(1, Math.min(4, T.mIn / 60)) || (this.D.pace < .6)) return false;
    const L = this.specials ??= Object.entries({advanced_radar: 'h', gatling_tower: 'g', mortar_battery: 'g', flak_battery: 'h', heavy_cannon_turret: 'g', radar_jammer: 'h', laser_turret: 'g', lone_howitzer: 'f', long_cannon: 'f', long_range_radar: 'h', anti_missile: 'h', rapid_howitzer: 'f', farreach_cannon: 'f', rail_artillery: 'f', plasma_artillery: 'f', missile_silo: 'b', highspan_cannon: 'f', worldspan_cannon: 'f', apex_turret: 'f', orbital_network: 'b', continental_cannon: 'b', doomsday_silo: 'b'}).map(([id, at]) => ({id, at, d: getDef(id, this.f)})).filter(q => q.d).sort((p, q) => p.d.cost.m - q.d.cost.m);
    if (c.blds.filter(e => e.built < 1 && e.def.cost.m > 1500 && !e.def.income?.e && !e.def.extractor && !e.def.factory).length > Math.min(3, T.mIn / 250)) return false; // finish the last big one first
    for (const {id, at, d} of L) { if (count(id) || !this.legal.has(id) || d.cost.m > T.mIn * 75 + T.m * .5 || (d.silo && this.D.tech > 1)) continue; if (d.upkeep.e && T.eIn < T.eOut + d.upkeep.e) continue;
      const p = at === 'h' ? this.home : at === 'b' ? this.back(60) : at === 'g' ? {x: this.front(118).x + this.fwd[1] * (rnd() - .5) * 160, z: this.front(118).z - this.fwd[0] * (rnd() - .5) * 160} : this.side(45, (this.longI = -(this.longI || 1)) * 140); if (this.tryBuild(b, id, p, 170)) { this.specT = s.t; return true; } }
    this.specT = s.t - 18; return false;
  }
  // ---------- the town plan (which kinds of buildings stand where; job() asks once per free builder) ----------
  side(f, q) { return {x: this.home.x + this.fwd[0] * f + this.fwd[1] * q, z: this.home.z + this.fwd[1] * f - this.fwd[0] * q}; }
  // where the enemy comes from: the ground way between the bases, as a point about d metres from home; the straight line where there is none
  gatePath() {
    const s = this.sim; if (this.gateT !== undefined && s.t - this.gateT < 240) return this.gateP; this.gateT = s.t; const L = this.landMap ? 'land' : this.reach.hover ? 'hover' : null; if (!L) return this.gateP = null;
    const p = s.nav.path(L, this.home.x, this.home.z, this.enemyHome.x, this.enemyHome.z), out = []; if (!p?.length) return this.gateP = null; let x = this.home.x, z = this.home.z;
    for (const w of p) { const d = Math.hypot(w[0] - x, w[1] - z), n = Math.max(1, Math.round(d / 10)); for (let k = 1; k <= n; k++) out.push({x: x + (w[0] - x) * k / n, z: z + (w[1] - z) * k / n}); x = w[0]; z = w[1]; if (out.length > 90) break; }
    return this.gateP = out;
  }
  approach(d) { const l = this.gatePath(), p = l?.find(q => dist(q, this.home) >= d); return p && dist(p, this.home) < d + 30 ? p : this.front(d); }
  // the narrowest place on that way in front of the base: {x, z, w: width, l: wall points}. A gap of 40 m stays open for its own army. null = open country
  choke() {
    const s = this.sim, n = s.nav, l = this.landMap && this.gatePath(); if (!l) return null; if (this.chokeP !== undefined) return this.chokeP; const O = n.base.land, free = (x, z) => s.inBounds(x, z, 12) && O[n.cj(z) * n.n + n.ci(x)] === 1; let best = null;
    for (let i = 3; i < l.length - 3; i++) {
      const p = l[i], d = dist(p, this.home); if (d < 125 || d > Math.min(330, this.far * .42)) continue; const ax = l[i + 3].x - l[i - 3].x, az = l[i + 3].z - l[i - 3].z, L = Math.hypot(ax, az); if (L < 20) continue; const nx = -az / L, nz = ax / L;
      const cast = k => { let r = 0; while (r < 80 && free(p.x + nx * k * (r + 3), p.z + nz * k * (r + 3))) r += 3; return r; }, a = cast(1), b = cast(-1), w = a + b; if (a >= 80 || b >= 80 || w < 52 || w > 120) continue;
      if (!best || w < best.w - 4) { const mid = (a - b) / 2; best = {x: p.x + nx * mid, z: p.z + nz * mid, w, nx, nz}; }
    }
    if (best) { const set = new Set(); best.l = []; for (let u = 20; u <= best.w / 2; u += 2) for (const k of [1, -1]) { const x = Math.round((best.x + best.nx * u * k) / 4) * 4, z = Math.round((best.z + best.nz * u * k) / 4) * 4, q = x + ',' + z; if (!set.has(q)) { set.add(q); best.l.push({x, z}); } } }
    return this.chokeP = best;
  }
  // a place for power plants away from the ones that stand already: one hit must not take all of them
  powerSite() {
    const s = this.sim, L = [this.side(-50, 0), this.side(-60, 100), this.side(-60, -100), this.side(-125, 40), this.side(-125, -55), ...this.sites.slice(1).map(p => ({x: p.x - this.fwd[0] * 45, z: p.z - this.fwd[1] * 45}))]; let best = null, bs = 1e9;
    L.forEach((p, i) => { if (!s.inBounds(p.x, p.z, 25) || s.ground(p.x, p.z) < .5) return; let v = i * 60; for (const e of this.c.blds) if (e.def.income?.e > 0 && Math.abs(e.x - p.x) < 60 && Math.abs(e.z - p.z) < 60) v += Math.min(1500, e.def.income.e); if (v < bs) { bs = v; best = p; } });
    return best ? {x: best.x + (rnd() - .5) * 30, z: best.z + (rnd() - .5) * 30} : this.back(35 + rnd() * 40);
  }
  // remember what the enemy destroyed (not what this side took down itself)
  ledger(c) {
    const s = this.sim, M = this.stood ??= new Map(), L = this.ruins ??= []; for (const [id, e] of M) if (!e.alive) { M.delete(id); if (!e.tear && !e.doom && s.t - e.lastHit < 12) { if (e.def.extractor) { (this.lostAt ??= []).push({x: e.x, z: e.z, t: s.t}); if (this.lostAt.length > 12) this.lostAt.shift(); } const key = `${Math.round(e.x / 12)},${Math.round(e.z / 12)}`, n = (this.fell ??= {})[key] = (this.fell[key] || 0) + 1; if (n < 3) L.push({id: e.type, x: e.x, z: e.z, yaw: e.yaw, t: s.t}); } }
    for (const e of c.done) if (!e.def.wall && !e.def.mine) M.set(e.id, e);
    if (L.length && s.t - L[0].t > 420) L.shift(); if (L.length > 40) L.splice(0, L.length - 40);
  }
  rebuild(b, c) {
    const {s, T} = c, L = this.ruins; if (!L?.length || s.t - (this.ruinT || 0) < 3) return false; this.ruinT = s.t; const poor = T.m < 40 && T.stall;
    const l = L.filter(r => s.t - r.t > 15 && dist(r, b) < 420).sort((p, q) => dist(p, b) - dist(q, b)).slice(0, 6);
    for (const r of l) {
      let id = famOf(r.id) ? r.id.replace(/_t\d$/, '_t1') : r.id; if (/extractor/.test(id) && (T.mIn < 25 || !this.legal.has(id))) id = DRY[r.id] ? 'sea_extractor' : 'metal_extractor'; const d = getDef(id, this.f), drop = () => L.splice(L.indexOf(r), 1); if (!d || c.blds.some(e => Math.abs(e.x - r.x) < 4 && Math.abs(e.z - r.z) < 4)) { drop(); continue; }
      if (!this.legal.has(id) || d.cost.m > T.mIn * 60 + T.m || (poor && !d.extractor && !d.income?.e) || (d.upkeep.e > 0 && T.eIn < T.eOut + d.upkeep.e)) continue; if (b.def.commander && dist(r, this.home) > 200) continue; if (/^(solar_tracker|wind_turbine|metal_maker)$/.test(id) && T.tech > 1 && T.eIn > 1500) { drop(); continue; }
      if (c.enemies.some(e => e.def.armed && !e.def.air && dist(e, r) < Math.min(260, e.def.maxRange + 40)) || s.reserved(this.team, r.x, r.z, -4)) continue; // not under their guns
      const wet = s.ground(r.x, r.z) < -1; if (wet && !s.wetOk(b) || !wet && b.def.sea) continue; s.wantWet = wet; const p = s.canPlace(this.team, id, r.x, r.z, r.yaw, null, true); s.wantWet = false; if (!p.ok) { if (s.t - r.t > 90) drop(); continue; } if (!this.canReach(b, p, d)) continue;
      drop(); s.order([b.id], {type: 'build', id, x: p.x, z: p.z, yaw: p.yaw ?? 0}); return true;
    }
    return false;
  }
  // eyes, ears and cover in the order a careful player adds them. [kind, how many, where, search radius, may cost: seconds of metal income]
  town(b, c, first = false) {
    const {s, T, count} = c, t = s.t, tier = T.tech, m = T.mIn, k = this.D.pace; if (first && this.rebuild(b, c)) return true; if (first && (t > 420 / k || count('radar_tower', 'advanced_radar', 'long_range_radar') > 0) && !(this.navalMap && count('sonar_station', 'advanced_sonar') < 1)) return false;
    if (t < 140 / k || c.threat || t - (this.townT || 0) < 9 / k || (T.stall && T.scale < .3 && t > 300)) return false; if (c.blds.filter(e => e.built < 1 && !e.def.factory && !e.def.extractor && !e.def.income?.e).length > 1 + m / 40) return false; this.townT = t;
    const W = this.water, sea = !!W && (this.navalMap || this.navalSeen > .5), af = c.done.filter(f => /^airfield/.test(f.type)), planes = c.units.filter(u => u.def.air && u.def.armed).length, B = this.sites.length, here = (p, r, f) => c.blds.some(e => dist(e, p) < r && f(e.def)), late = q => t > q / k;
    const add = (id, n, at, r = 120, sec = 14) => { if (n < 1 || !at || !this.legal.has(id) || count(id) >= n) return false; const d = getDef(id, this.f); if (!d || d.cost.m > m * sec + T.m * .5 || (d.upkeep.e && T.eIn < T.eOut + d.upkeep.e * 1.1 && T.e < T.eMax * .7)) return false; return this.tryBuild(b, id, at, r); };
    if (count('radar_tower', 'advanced_radar', 'long_range_radar') < 1 && add('radar_tower', 1, this.front(45), 130)) return true;
    if (sea && late(260) && count('sonar_station', 'advanced_sonar', 'deep_sonar_array') < 1 && add('sonar_station', 1, W, 130)) return true; if (first) return false;
    if (late(300) && add('aa_turret', 1, this.side(-20, 40), 110)) return true;
    // further bases and far deposits: a gun and a pair of eyes toward the enemy
    if (late(330) && !b.def.commander) { this.postI = (this.postI || 0) + 1; const far = c.done.filter(e => e.def.extractor && dist(e, this.home) > 190 && !here(e, 95, d => d.armed)); if (far.length && c.blds.filter(e => e.def.armed && dist(e, this.home) > 190).length < 3 + t / 200) { const e = far[this.postI % far.length], id = m > 30 && this.legal.has('gatling_tower') ? pick(['gatling_tower', 'cannon_turret']) : pick(['mg_turret', 'cannon_turret', 'missile_turret']); if (dist(e, b) < 420 && this.tryBuild(b, id, {x: e.x + this.fwd[0] * 16, z: e.z + this.fwd[1] * 16}, 45)) return true; } }
    if (late(360) && add('radar_tower', Math.min(B, 3), this.sites[B - 1], 110)) return true;
    if (af.length && planes >= 2 && add('air_pad', Math.min(4, 1 + planes / 10 | 0), af[(this.postI || 0) % af.length], 130)) return true;
    // walls: both sides of the pass before the base, else short screens in front of the outer guns
    if (late(420) && !b.def.air && !b.def.sea && !b.def.commander && this.landMap && m > 12 && this.walls(b, c)) return true;
    if (sea && late(380)) {
      const out = this.enemyWater ? {x: W.x + (this.enemyWater.x - W.x) * Math.min(.2, 110 / Math.max(1, dist(W, this.enemyWater))), z: W.z + (this.enemyWater.z - W.z) * Math.min(.2, 110 / Math.max(1, dist(W, this.enemyWater)))} : W;
      if (add('torpedo_launcher', Math.min(4, 1 + t / 600 + (this.navalSeen > 2 ? 1 : 0) | 0), W, 130)) return true; if (late(520) && add('sonar_buoy', 2, out, 90)) return true; if (late(620) && m > 18 && add('naval_mine_field', Math.min(5, t / 400 | 0), out, 110)) return true;
      { const q = this.foeMix?.sub > 60 ? 2 : 0; if (add('depth_cannon', Math.min(4, q + (t > 700 ? 1 : 0)), W, 190)) return true; if (tier > 1 && add('heavy_depth_cannon', q || (t > 1300 ? 1 : 0), W, 210, 30)) return true; }
      if (late(420) && add('coastal_sonar', 1, W, 130)) return true; if (tier > 1 && add('advanced_sonar', 1, W, 170, 20)) return true; if (tier > 1 && add('coastal_gun', t > 1200 ? 2 : 1, W, 200, 45)) return true; if (tier > 2 && add('deep_sonar_array', 1, W, 200, 30)) return true;
    }
    if (tier > 1) {
      if (add('advanced_radar', 1, this.side(20, -40), 130, 25)) return true; if (add('radar_jammer', Math.min(3, B), count('radar_jammer') ? this.sites[count('radar_jammer') % B] : this.side(-15, 25), 110, 22)) return true;
      if (this.dome(b, c)) return true;
    }
    if (tier > 2 && add('long_range_radar', 1, this.back(40), 150, 40)) return true;
    return false;
  }
  // shield domes: over what is worth most and not covered yet (core, factories, power, further bases, the guns in front). The rules allow two domes over
  // the same ground, so a place that a dome covers already counts for nothing, and a refused place is left alone for some minutes
  dome(b, c) {
    const {s, T, count} = c, id = 'shield_generator'; if (T.tech < 3 || !this.legal.has(id) || b.def.sea || s.t - (this.domeT || 0) < 20) return false; this.domeT = s.t; const d = getDef(id, this.f), n = count(id), R = d.shield.radius;
    if (n >= Math.min(6, (T.mIn > 40 ? 1 : 0) + Math.floor(T.mIn / 110)) || d.cost.m > T.mIn * 80 + T.m * .5 || T.eIn < T.eOut + d.upkeep.e * 1.1 && T.e < T.eMax * .7 || c.blds.some(e => e.def.shield && e.built < 1)) return false;
    const have = [...c.blds, ...c.plans].filter(e => e.def.shield), big = c.done.filter(e => !e.def.wall && !e.def.mine && !e.def.shield && e.def.cost.m >= 60), L = [this.home, ...this.sites.slice(1), ...c.facs, ...big.filter(e => e.def.income?.e >= 900 || e.def.armed && e.def.cost.m > 2500 || e.def.silo)], bad = this.domeBad ??= []; let best = null, bv = d.cost.m * .5;
    for (const p of L) { if (s.ground(p.x, p.z) < .5 || bad.some(q => dist(q, p) < 25 && s.t - q.t < 240) || have.filter(q => dist(q, p) < R * 1.2).length > 1) continue; let v = 0; for (const e of big) if (dist(e, p) < R * .8 && !have.some(q => dist(q, e) < R * .9)) v += e.def.cost.m * (e.def.factory || e.def.income?.e >= 900 ? 1.3 : 1); if (v > bv) { bv = v; best = p; } }
    if (!best) return false; const tight = this.tightT; if (this.tryBuild(b, id, best, 46, 8)) return true; this.tightT = tight; this.noSpot.delete(id + '|l'); bad.push({x: best.x, z: best.z, t: s.t}); if (bad.length > 12) bad.shift(); return false;
  }
  walls(b, c) {
    const s = this.sim; if (s.t - (this.wallT2 || 0) < 45) return false; this.wallT2 = s.t; const have = new Set(c.blds.filter(e => e.def.wall).map(e => e.x + ',' + e.z)); if (have.size > 70) return false; let l = null; const C = this.choke();
    if (C) { l = C.l; if (!c.blds.some(e => e.def.armed && !e.def.wall && dist(e, C) < 90)) { const g = this.legal.has('laser_turret') ? 'laser_turret' : 'cannon_turret'; if (this.tryBuild(b, g, {x: C.x - (C.x - this.home.x) / dist(C, this.home) * 30, z: C.z - (C.z - this.home.z) / dist(C, this.home) * 30}, 45)) return true; } }
    else { // five blocks across, 12 m before a gun that looks at the enemy
      const g = c.done.filter(e => e.def.armed && !e.def.wall && e.def.size < 12 && !e.wet && e.def.weapons.some(w => w.ground) && dist(e, this.enemyHome) < this.far - 90).sort((p, q) => dist(p, b) - dist(q, b)).find(e => !c.blds.some(o => o.def.wall && dist(o, e) < 26)); if (!g) return false;
      const e = this.enemyHome, L = dist(g, e), fx = (e.x - g.x) / L, fz = (e.z - g.z) / L, set = new Set(); l = []; for (let u = -8; u <= 8; u += 2) { const x = Math.round((g.x + fx * 12 - fz * u) / 4) * 4, z = Math.round((g.z + fz * 12 + fx * u) / 4) * 4, q = x + ',' + z; if (!set.has(q)) { set.add(q); l.push({x, z}); } }
    }
    const todo = l.filter(p => !have.has(p.x + ',' + p.z) && !s.reserved(this.team, p.x, p.z, -7) && s.canPlace(this.team, 'wall_segment', p.x, p.z, 0, null, true).ok && this.canReach(b, p, {size: 4})).sort((p, q) => dist(p, b) - dist(q, b)).slice(0, 14); if (!todo.length || !this.legal.has('wall_segment') || dist(todo[0], b) > 450) return false;
    todo.forEach((p, i) => s.order([b.id], {type: 'build', id: 'wall_segment', x: p.x, z: p.z, yaw: 0}, i > 0)); return true;
  }
  defence(b, c) {
    const {s, T, count} = c, t = s.t, tier = T.tech, rich = T.mIn; if (t < 130 || (t < 330 && !c.threat && s.t - (T.hitT ?? -99) > 60 && c.blds.filter(e => e.def.extractor).length < 9 && s.w.metalKind !== 'everywhere')) return false; // deposits first
    if (c.facs.some(f => f.upgrade) && !c.threat && rnd() < .7) return false;
    // guns that stand at home do not win: a cap on what goes into them, tighter as the match goes on
    if (!c.threat && t > 900 && c.blds.reduce((a, e) => a + (e.def.armed ? e.def.cost.m : 0), 0) > Math.max(2500, c.armyV * (t > 1500 ? .5 : .8))) return false;
    const base = this.sites.length > 1 && rnd() < .4 ? pick(this.sites.slice(1)) : this.home, br = base === this.home ? 112 + rnd() * 30 : 70, fr = {x: base.x + this.fwd[0] * br, z: base.z + this.fwd[1] * br}, q = (rnd() - .5) * 200; fr.x -= this.fwd[1] * q; fr.z += this.fwd[0] * q; if (base === this.home && rnd() < .5) { const a = this.approach(br); fr.x = a.x; fr.z = a.z; } // half of them on the way the enemy takes
    if (count('radar_tower', 'advanced_radar', 'long_range_radar') < 1 && this.tryBuild(b, 'radar_tower', this.front(45), 130)) return true;
    { const af = c.facs.filter(f => /^airfield/.test(f.type)), n = c.units.filter(u => u.def.air && u.def.armed).length; if (af.length && n >= 3 && count('air_pad') < Math.min(3, 1 + n / 14 | 0) && this.tryBuild(b, 'air_pad', pick(af), 120)) return true; } // damaged aircraft get mended there
    if (this.water && t > 260 && (this.navalSeen > .5 || t > 700) && count('sonar_station', 'advanced_sonar') < 1 && this.tryBuild(b, 'sonar_station', this.water, 120)) return true;
    const guns = count('mg_turret', 'gatling_tower', 'cannon_turret', 'laser_turret', 'heavy_cannon_turret', 'mortar_battery'), aa = count('missile_turret', 'aa_turret', 'flak_battery', 'long_aa'), hurt = s.t - (T.hitT ?? -99) < 60;
    const want = Math.min(14, 1 + t / 170 + (hurt ? 2 : 0)), wantAA = (this.airSeen > .3 ? 2 + this.airSeen * .6 : 0) + (t > 210 ? 1 : 0) + (t > 480 ? 1 : 0) + tier - 1;
    if (aa < Math.min(9, wantAA) && rnd() < .7) { const p = rnd() < .5 ? ring(this.home, 45) : fr; if ((tier >= 3 && rich > 40 && aa >= 2 && count('long_aa') < 2 && this.tryBuild(b, 'long_aa', this.home, 120)) || (tier >= 2 && rich > 14 && this.tryBuild(b, 'flak_battery', p, 110)) || (rnd() < .5 && this.tryBuild(b, 'aa_turret', p, 110)) || this.tryBuild(b, 'missile_turret', p, 110) || this.tryBuild(b, 'aa_turret', p, 110)) return true; }
    if (guns < want && rnd() < .75) {
      const o = tier >= 2 && rich > 14 && this.legal.has('laser_turret') ? ['heavy_cannon_turret', 'laser_turret', 'mortar_battery'] : ['cannon_turret', 'mg_turret', rich > 9 ? 'gatling_tower' : 'mg_turret'];
      if (this.tryBuild(b, pick(o), fr, 110)) return true;
    }
    if (this.navalMap && !this.landMap && t > 300 && !c.starved && rnd() < .5) { // guns on pontoons: the shipyard first, later long barrels over the sea lanes
      const n = f => c.blds.filter(e => e.def.armed && e.def.weapons.some(w => w.ground) && this.sim.ground(e.x, e.z) < -1 && f(e.def)).length; if (n(() => true) < Math.min(6, 1 + t / 300) && this.tryBuild(b, tier > 1 && rich > 18 ? pick(['heavy_cannon_turret', 'laser_turret', 'mortar_battery']) : 'cannon_turret', this.water, 150)) return true;
      if (rich > 30 && tier > 1 && n(d => d.maxRange > 300) < (rich > 80 ? 2 : 1) && (this.tryBuild(b, pick(['farreach_cannon', 'highspan_cannon', 'lone_howitzer']), this.water, 170) || this.tryBuild(b, 'long_cannon', this.water, 170))) return true;
    }
    if (this.water && this.navalSeen > .5 && rnd() < .6) { if (count('torpedo_launcher') < 4 && this.tryBuild(b, 'torpedo_launcher', this.water, 130)) return true; if (tier >= 2 && rich > 18 && count('coastal_gun') < 2 && this.tryBuild(b, 'coastal_gun', this.water, 170)) return true; if (count('naval_mine_field') < 4 && this.tryBuild(b, 'naval_mine_field', this.water, 150)) return true; }
    if (tier >= 2 && rich > 20) {
      if (count('advanced_radar', 'long_range_radar') < 1 && this.tryBuild(b, 'advanced_radar', this.home, 120)) return true;
      if (rich > 26 && count('radar_jammer') < 1 && this.tryBuild(b, 'radar_jammer', this.home, 110)) return true;
      if (rich > 32 && count('long_cannon') < 1 + (rich > 70 ? 1 : 0) && this.tryBuild(b, 'long_cannon', this.front(95), 130)) return true;
      if (rich > 45 && count('lone_howitzer') < 1 && this.tryBuild(b, 'lone_howitzer', this.front(80), 130)) return true;
    }
    if (tier >= 3 && rich > 45 && !c.facs.some(f => f.upgrade)) {
      if ((this.siloSeen || rich > 70) && count('anti_missile') < (this.doomSeen ? 3 : 1) && this.tryBuild(b, 'anti_missile', this.home, 120)) return true;
      if (this.dome(b, c)) return true;
      const big = this.far > 750 ? ['rail_artillery', 'plasma_artillery', 'farreach_cannon'] : ['rapid_howitzer', 'rail_artillery', 'plasma_artillery']; if (big.reduce((a, k) => a + count(k), 0) < Math.min(2, rich / 90)) { const id = this.far * .9 < 520 && rnd() < .5 ? 'rapid_howitzer' : pick(big); if (this.tryBuild(b, id, this.front(60), 150)) return true; }
      if (rich > 60 && count('missile_silo') < 1 && this.D.tech <= 1 && this.tryBuild(b, 'missile_silo', this.back(50), 160)) return true;
    }
    if (tier >= 4 && rich > 120) {
      if (count('apex_turret') < 1 && this.tryBuild(b, 'apex_turret', this.front(70), 150)) return true;
      if (count('orbital_network') < 1 && this.tryBuild(b, 'orbital_network', this.back(50), 170)) return true;
      if (rich > 500 && T.eIn > 5000 && count('cataclysm_cannon') < 1 && count('continental_cannon', 'highspan_cannon', 'worldspan_cannon') > 0 && this.tryBuild(b, 'cataclysm_cannon', this.home, 220)) return true;
      { const L = this.far > 1500 ? 'worldspan_cannon' : this.far > 850 ? 'highspan_cannon' : 'continental_cannon'; if (count('continental_cannon', 'highspan_cannon', 'worldspan_cannon', 'cataclysm_cannon') < 1 && rich > (L === 'worldspan_cannon' ? 330 : L === 'highspan_cannon' ? 230 : 180) && this.tryBuild(b, L, this.home, 190)) return true; } // the shortest gun that still reaches the enemy base
      if (count('doomsday_silo') < 1 && rich > 200 && this.tryBuild(b, 'doomsday_silo', this.back(60), 180)) return true;
    }
    return false;
  }

  // ---------- tech ----------
  upgrades(c) {
    const {s, T, facs} = c, k = this.D.tech, tier = T.tech, m = T.mIn; if (c.dark) return; if (c.threat && dist(c.threat, this.home) < 120) return;
    if (c.all.filter(o => (o.def.factory || o.def.commander) && o.upgrade).length >= 1 + Math.min(3, Math.floor(m / 55))) return;
    const mexN = c.blds.filter(e => e.def.extractor).length, gate = {2: [(s.t > 420 * k || mexN > 11 ? 11 : 16) * k, 215 * k], 3: [40 * k, 540 * k], 4: [105 * k, 960 * k]};
    // one factory climbs first; the others follow when the economy carries it
    const cand = facs.filter(f => f.def.upgradeTo && !((f.upFail || 0) > s.t) /* refused: no room for the full size, another one climbs */ && getDef(f.def.upgradeTo, f.f)).sort((a, b) => b.def.tier - a.def.tier || this.value(b.type) - this.value(a.type));
    if (cand.length > 2) { const l = cand.splice(1); l.sort((a, b) => a.def.tier - b.def.tier || this.value(b.type) - this.value(a.type)); cand.push(...l); } // after the leader the ones furthest behind, so that every family gets its better units
    // the step to tier 3 or 4 is near: the smaller factories wait, one big purchase after the other
    const next = cand[0] && getDef(cand[0].def.upgradeTo, cand[0].f), save = next && next.tier >= 3 && next.tier === tier + 1 && next.tier <= this.D.maxTier && m >= gate[next.tier][0] * .8 && s.t >= gate[next.tier][1] * .95 && s.t < gate[next.tier][1] * 2 && facs.length > 1 && facs.filter(o => o.def.tier >= next.tier - 1).length >= 2;
    for (const f of cand) {
      const to = getDef(f.def.upgradeTo, f.f), g = gate[to.tier], lead = to.tier > tier; if (!g || to.tier > this.D.maxTier || to.tier > tier + 1 || (f.upFail || 0) > s.t || (save && to.tier <= tier)) continue;
      // no next tier before engineers exist and the metal income has been modernised
      if (lead && to.tier >= 3) { const eng = c.units.filter(b => b.def.builder && !b.def.commander && b.def.tier >= 2).length, mod = c.count('adv_metal_extractor', 'apex_extractor'); if ((eng < 1 || (mod < 1 && s.w.metalKind !== 'everywhere')) && s.t < g[1] * 1.7) continue; if (to.tier === 4 && (c.count('apex_extractor') < 1 || facs.filter(o => o.def.tier >= 3).length < Math.min(2, facs.length)) && s.t < g[1] * 1.5) continue; }
      if (lead && to.tier >= 3 && facs.length > 1 && s.t < g[1] * 1.9 && !facs.some(o => o !== f && !o.upgrade && o.def.tier >= to.tier - 1)) continue; // a second factory of the present tier keeps the army coming meanwhile
      if (m < g[0] * (lead ? 1 : 1.35) || s.t < g[1] * (this.cut && to.tier === 2 ? .8 : 1)) continue;
      // never put every factory out of work: followers wait until the army is healthy, the lead waits a while for it too
      const busy = facs.filter(o => o.upgrade).length, rich = c.short && m > (to.tier > 3 ? 130 : to.tier > 2 ? 60 : 30) * k && (c.armyV > Math.min(9000, m * 18) || T.m > c.mCap * .6 && s.t > 420) && busy < Math.max(1, facs.length >> 1), weak = !rich && c.armyV < (lead && to.tier === 2 && k <= 1 ? 150 : Math.min(c.armyWant * (to.tier > 2 ? .5 : .35), 250 + s.t * (to.tier > 2 ? 4 : 1.6))); // rich: its factories cannot spend what it earns, so bigger ones come first
      const idle = !f.def.produces.some(id => { const d = getDef(id, f.f); return d?.armed && this.reach[d.domain] && d.tier <= tier; }) || (f.def.tier === 1 && m > 36); // its current units cannot reach the enemy: climb as soon as possible
      if (/naval/.test(f.type) && !this.landMap && s.t < 400 && c.units.filter(u => u.def.sea && u.def.armed).length < 4) continue; // some ships first
      if (!lead && !rich && c.bare && (!this.cut || c.armyV < c.floor * .6) || !lead && c.short && busy && T.m < c.mCap * .8 && !this.cut) continue;
      const rush = this.cut && to.tier === 2 && famOf(f.type) === 'tank_factory' && tier < 2; if (rush && busy < 1) { f.queue.length = 0; if (s.startUpgrade(f.id)) { this.upT = s.t; return; } f.upFail = s.t + 60; continue; }
      if (busy && (weak || (m < 60 && !rich))) continue; if ((weak || lead && to.tier === 3 && c.bare) && s.t < g[1] * (to.tier === 3 ? 2 : 1.6)) continue; if (!lead && !rich && c.armyV < c.armyWant * .5 && !idle) continue; if (!lead && k <= 1 && s.t < 660 && facs.length - busy < 3 && !this.cut) continue; if (facs.length - busy < 2 && (to.tier > 2 || !lead || s.t < 210 * k)) continue; if (!lead && !idle && s.t - (this.upT || 0) < (rich ? 25 : 70)) continue; // a bigger factory also turns out units much faster
      if (!lead && T.stall && T.e < T.eMax * .15) continue; // no second climb while the power is out
      if (f.prod && s.get(f.prod)?.built > .5) { f.queue.length = 0; return; }
      f.queue.length = 0; if (s.startUpgrade(f.id)) { this.upT = s.t; return; } f.upFail = s.t + 60;
    }
    // the commander stops at a tier an army can still bring down, so that matches end
    const u = c.cmd; if (u && c.armyV > Math.min(c.armyWant * .55, 8000) && u.def.tier < (this.D.tech < 1 ? 3 : 2) && u.def.upgradeTo && !u.fleeing && !c.threat && u.hp > u.def.hp * .6) { const to = getDef(u.def.upgradeTo, u.f); if (to && to.tier <= tier && m > to.cost.m / 40) s.startUpgrade(u.id); }
  }
  value(type) { const f = famOf(type); return f === 'airfield' ? (this.landMap ? (this.c?.T.tech > 2 && !this.c.facs.some(q => /^airfield/.test(q.type) && q.def.tier > 2) ? 4 : 1) : 3) : f === 'tank_factory' ? (this.cut ? 5 : 3) : f === 'bot_lab' ? (this.landMap ? 2 : 0) : f === 'seaplane_base' ? (this.landMap ? 0 : 2) : this.landMap ? 1 : 4; }

  // ---------- units ----------
  // what the enemy was seen to own, as shares of its known fighting value; fades slowly, so that one glimpse is remembered for a few minutes
  foeShare(c) {
    const I = this.foeMix ??= {guns: 0, sea: 0, sub: 0, air: 0, heavy: 0, all: 0, t: 0}, s = c.s, now = {guns: 0, sea: 0, sub: 0, air: 0, heavy: 0}; if (s.t - I.t < 5 && I.t) return I.share; I.t = s.t;
    for (const e of this.known()) { const d = e.def, m = d.cost.m; if (!d.armed || d.commander) continue; if (d.kind === 'building') now.guns += m; else if (d.air) now.air += m; else if (d.domain === 'sub') now.sub += m; else if (d.sea) now.sea += m; if (d.kind === 'unit' && d.tier >= 3) now.heavy += m; }
    for (const k in now) I[k] = Math.max(I[k] * .985, now[k]); const all = Math.max(1500, I.guns + I.sea + I.sub + I.air + c.enemies.reduce((a, e) => a + (e.def.armed && !e.def.air && !e.def.sea && e.def.kind === 'unit' ? e.def.cost.m : 0), 0)); return I.share = {guns: I.guns / all, sea: I.sea / all, sub: I.sub / all, air: I.air / all, heavy: Math.min(1, I.heavy / all)};
  }
  production(c, now = c.facs) {
    const {s, T, facs, units} = c, f0 = this.f, D = this.D, builders = units.filter(b => b.def.builder && !b.def.commander); let queued = facs.reduce((a, f) => a + (f.prod && s.get(f.prod)?.def.builder ? 1 : 0) + f.queue.filter(q => getDef(q, f0)?.builder).length, 0);
    // engineers unlock everything above tier 1: they get resources first while there are too few
    const wantB = Math.min(D.maxB, (D.pace >= .9 && T.m > c.mCap * .7 ? 3 : 0) + (D.pace >= .9 && c.short && T.mIn > 60 ? 4 + Math.min(8, Math.floor(T.mIn / 60)) : 0) + Math.min(D.build + T.tech * 3, D.pace >= .9 ? 5 + Math.floor(s.t * D.pace / 40) : 2 + Math.floor(s.t * D.pace / 50))), opening = D.pace >= .9 && s.t < 420 && !c.threat && builders.length + queued < 5, adv = builders.filter(b => b.def.tier >= 2).length + facs.filter(f => /^adv_/.test(s.get(f.prod)?.type || f.queue[0] || '')).length, enough = adv >= 2; T.wantBuilders = builders.length < Math.min(5, D.build) || (T.tech >= 2 && adv < 3); void enough; const own = k => units.filter(u => u.type === k).length + facs.reduce((a, f) => a + f.queue.filter(q => q === k).length + (f.prod && s.get(f.prod)?.type === k ? 1 : 0), 0);
    const aaOnly = units.filter(u => u.def.armed && !u.def.weapons.some(x => x.ground || x.sea || x.sub)).length;
    const climbing = facs.some(f => f.upgrade), aaDef = d => d?.armed && !d.weapons.some(x => x.ground || x.sea || x.sub); let queuedAA = facs.reduce((a, f) => a + f.queue.filter(q => aaDef(getDef(q, f0))).length + (f.prod && aaDef(s.get(f.prod)?.def) ? 1 : 0), 0);
    const wetFoe = this.water && this.known().some(e => e.layer === 'sub' && (e.def.commander || e.def.extractor)), I = this.foeShare(c), flush = D.pace >= .9 && T.m > c.mCap * .6 && T.mIn > 50 && c.cap < T.mIn; for (const f of now) { // flush: metal lies about, nothing may keep a factory waiting
      if (f.upgrade || f.queue.length >= (flush ? 4 : 2)) continue;
      // between islands the fleet carries the war: aircraft support it and do not eat its metal
      if (!this.landMap && this.navalMap && !this.stale && s.t > 480 && /airfield|seaplane/.test(f.type) && !(this.airSeen > 1)) { let sea = 0, air = 0; for (const u of units) if (u.def.armed) { if (u.def.sea) sea += u.def.cost.m; else if (u.def.air) air += u.def.cost.m; } if (air > 900 + sea * .4 && T.m < c.mCap * .8) continue; }
      const list = f.def.produces.filter(id => s.canBuildType(this.team, id) && s.offers(f, id)).map(id => getDef(id, f0)).filter(Boolean), bl = list.filter(d => d.builder).sort((a, b) => b.tier - a.tier);
      // engineers are the only ones who build tier 2-4 structures: get them first
      const landers = this.cut && !f.def.produces.includes('fighter') ? units.filter(u => u.def.armed && !u.def.air && !u.def.commander && this.reach[u.def.domain]).length : 99; // cut off: the first landing group comes before more engineers
      const seaFac = /sub_yard|naval/.test(f.type);
      if (this.plate && this.water && !this.landMap && D.pace >= .9) this.boats = Math.max(this.boats, Math.min(16, 3 + Math.floor(s.t * D.pace / 90))); // settlers for the open sea
      const boats = builders.filter(b => b.def.sea).length + facs.reduce((a, q) => a + (s.get(q.prod)?.def.builder && s.get(q.prod).def.sea ? 1 : 0) + q.queue.filter(k => { const d = getDef(k, f0); return d.builder && d.sea; }).length, 0);
      if (seaFac && boats >= (D.pace < .9 ? Math.min(D.pace < .6 ? 2 : 3, this.boats) : this.boats)) bl.length = 0; // no work for more engineer ships
      else if (seaFac && bl.length && boats < Math.min(this.boats, (this.landMap ? 1 : 2) + s.t * D.pace / 100) && !(c.threat && boats > 1)) { f.queue.unshift(bl[boats && bl[0].tier > 1 && adv < 2 ? 0 : bl.length - 1].id); continue; } // nobody else takes the deposits under water
      if (!seaFac && this.wetShare > .5 && builders.length - boats >= 3 + T.tech) bl.length = 0; // little to do on land
      const rush = c.short && (T.m > c.mCap * .4 || c.cap < T.mIn * .45 && !c.bare) && T.mIn > 70 && D.pace >= .9 && !seaFac; // unspent metal: strong engineers double what the factories turn out
      if (bl.length && bl[0].tier >= 2 && (adv < 1 || rush || builders.length + queued < wantB + 1) && adv < (rush ? Math.min(24, 3 + T.mIn / 16) : landers < 6 || c.bare ? 1 : Math.min(9, 2 + T.mIn / 30)) && !f.queue.some(q => q === bl[0].id)) { f.queue.unshift(bl[0].id); continue; }
      if (landers < 6 && T.tech >= 2 && f.def.tier >= 2) { const l = list.filter(d => d.armed && this.reach[d.domain] && d.tier === 2); if (l.length) { const q = pick(l); (this.made ??= {})[q.id] = (this.made[q.id] || 0) + 1; s.queueUnit(f.id, q.id); continue; } }
      if (bl.length && !(c.bare && builders.length + queued >= 5) && builders.length + queued < wantB && rnd() < (builders.length < (D.pace >= .9 && T.m > c.mCap * .6 && !c.threat ? 8 : 4) || c.armyV > Math.min(400, c.armyWant * .3) ? .6 : .2)) { s.queueUnit(f.id, bl[bl.length - 1].id); continue; }
      if (T.mIn > 24 && !c.threat && !c.bare && builders.length + queued < wantB + 2 && !T.stall) { const q = bl.find(d => !this.made?.[d.id] && own(d.id) < 1); if (q && rnd() < .3) { (this.made ??= {})[q.id] = 1; s.queueUnit(f.id, q.id); continue; } } // every kind of engineer has its uses: sites in the water, on islands, behind cliffs
      if (opening && bl.length && (!seaFac || !this.landMap)) { s.queueUnit(f.id, bl[bl.length - 1].id); queued++; continue; }
      // while a factory is climbing a tier, the metal goes there unless the base is in danger
      if (climbing && !flush && !c.threat && rnd() < (c.armyV > c.armyWant ? .7 : 0)) continue;
      if (c.dark && c.armyV > c.armyWant * .35 && rnd() < .8) continue;
      if (T.stall && T.m < 60 && rnd() < .4) continue; if (D.pace >= .9 && s.t < 270 && !c.threat && T.e < T.eMax * .05 && this.nightProof(c) < this.wantE(c) * .8) continue; // no power yet: plants first
      const full = units.length / Math.min(s.unitCap, D.army + 30); if (f.def.tier === 1 && T.mIn > 60 && !c.threat && f.def.upgradeTo && (T.m < c.mCap * .5 || full > .5) && rnd() < .8) continue; // a rich side no longer needs field-tier units
      // specialists: one or two are enough
      const made = this.made ??= {}, sp = pick(list.filter(d => !d.armed && !d.builder && own(d.id) < 1 && T.mIn > 18 && (d.id !== 'sonar_vehicle' || this.water && I.sub > .03))); if (sp && !c.bare && rnd() < .5) { s.queueUnit(f.id, sp.id); continue; }
      const few = {nuclear_sub: 1, artillery_ship: 2, march_artillery: 1, siege_artillery: 3, sonar_vehicle: 1, sonar_boat: I.sub > .08 ? 3 : 1}, useful = d => d.armed && !(few[d.id] && own(d.id) >= few[d.id]) && !(d.air && d.weapons[d.mainW ?? 0].torp && !this.reach.sea) && (d.air || (d.sea ? this.reach[d.domain] : this.reach[d.domain]));
      let army = list.filter(useful); if (!army.length) { if (units.filter(u => u.def.armed && !u.def.commander && !this.reach[u.def.domain]).length >= 2) continue; army = list.filter(d => d.armed && own(d.id) < 1); if (!army.length) continue; } // a few guards that cannot leave the island are enough
      // on island maps the ships carry the war: only one landing group of light hover and amphibious units at a time
      if (!this.landMap && !seaFac && f.def.tier < 3 && !army.some(d => d.air) && units.filter(u => u.def.armed && !u.def.air && !u.def.sea && u.def.cost.m < 260).length >= 14 && !c.threat) continue;
      if (c.units.length - builders.length + (s.unitCap < 150 ? facs.reduce((a, q) => a + q.queue.length + (q.prod ? 1 : 0), 0) - queued : 0) >= D.army) continue;
      // aircraft in sight: mobile anti-air first, one gun for every two planes
      if (this.airSeen > .3 && aaOnly + queuedAA < Math.max(1 + this.airSeen * .5, Math.min(12, (this.foeMix?.air || 0) / 420))) { const aa = army.filter(d => !d.weapons.some(x => x.ground || x.sea) && (!d.air || army.length === army.filter(q => q.air).length)); if (aa.length) { s.queueUnit(f.id, pick(aa).id); queuedAA++; continue; } }
      const top = Math.max(...army.map(d => d.tier)), w = army.map(d => {
        const gs = d.weapons.some(x => x.ground || x.sea) && !this.escort(d), aa = d.weapons.some(x => x.air); let v = d.tier === top ? 3 : d.tier === top - 1 ? 2.2 : T.mIn > 60 ? .08 : .35; if (full > .45 && T.mIn > 120 && top > 2 && d.tier < 3 && gs) v *= full > .7 ? .03 : .2; // places in the army are scarce now: heavy units take them
        if (d.tier >= 3) v *= T.mIn > d.cost.m / 40 ? full > .45 ? 1.6 : flush ? (d.speed < 5 && !d.air ? .5 : 1.3) : d.speed < 5 && !d.air ? .14 : .3 : .03; // giants only when the income can feed them, and as the hard core of a quicker army, not in its place
        if (!gs && aa && aaOnly > 2 + units.length * .15) v *= .03; // enough anti-air already
        if (!gs && !aa) v *= I.sub > .05 || wetFoe ? .8 : .06; /* only against what dives */ else if (!gs) v *= this.airSeen > .5 ? 1.2 : d.air ? .4 : .12; else if (aa && this.airSeen > 1) v *= 1.3;
        if (d.speed > 14 && !d.air) v *= s.t < 300 ? .6 : .1; // scouts only early
        if (d.weapons[0].minRange) v *= .6; if (d.sea && this.shore && gs && d.maxRange < this.shore - 70) v *= .4; // cannot shell the enemy base from the water
        if (d.domain === 'sub' && this.navalSeen < .3 && !d.weapons.some(x => x.ground)) v *= .5;
        if (this.stale && !this.landMap) v *= d.air && gs ? 5 : .5;
        // a mixed force: what this side has least of comes next, and every kind it can build gets its turn
        const have = own(d.id), m = made[d.id] || 0; v /= 1 + have * .5 + m * .12; if (!m && !(full > .45 && d.tier < top) && d.tier < 3) v = Math.max(v * 2, 1.2);
        // the answer to what was scouted: long guns and bombers against walls of turrets, submarines and torpedoes against ships, sonar hunters against submarines, heavy barrels against heavy tanks
        if (gs && (d.weapons[0].minRange || (d.air && d.weapons.some(x => x.aoe > 6)))) v *= 1 + I.guns * 2; if (d.weapons.some(x => x.sub || x.sea) && (I.sea > .1 || I.sub > .05)) v *= d.domain === 'sub' || /torpedo/.test(d.id) ? 1 + I.sea * 3 : d.weapons.some(x => x.sub) ? 1 + I.sub * 6 : 1; if (wetFoe && d.weapons.some(x => x.sub)) v *= 1.6; if (d.air && gs && !d.weapons.some(x => x.ground)) v *= I.sea > .1 ? 1.5 : .08; /* nothing afloat to hit */ if (gs && I.heavy > .3 && d.tier >= 2) v *= 1.3;
        return v;
      });
      let r = rnd() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (r -= w[i]) > 0) i++;
      { const q = army[i], k = flush && q.tier < 3 ? 3 : q.tier >= 2 || !made[q.id] ? 1 : 2; made[q.id] = (made[q.id] || 0) + k; s.queueUnit(f.id, q.id, k); }
    }
  }

  // ---------- what this side knows: buildings it has seen, units in sight, and where units were seen a short while ago ----------
  known() { return this.c.kn; }
  val(e) { return (e.def.commander ? 800 * e.def.tier : e.def.cost.m) * (.35 + .65 * e.hp / e.def.hp) * Math.min(1, e.built); }
  intel(c) {
    const s = this.sim, m = this.mem ??= new Map(); c.guns = []; c.aaGuns = [];
    for (const e of c.enemies) if (e.def.kind === 'unit' && e.def.armed && e.built >= 1) m.set(e.id, {x: e.x, z: e.z, t: s.t, v: this.val(e), R: e.def.fightRange, air: !!e.def.air, aa: e.def.weapons.some(w => w.air && w.type !== 'mg'), cmd: !!e.def.commander});
    let fell = 0; for (const [id, o] of m) if (!s.get(id) && c.T.vis[s.cell(o.x, o.z)] && !o.cmd) fell += o.v; for (const [id, o] of m) if (o.t < s.t && (s.t - o.t > (o.cmd ? 400 : 200) || !s.get(id) && c.T.vis[s.cell(o.x, o.z)] || s.t - o.t > 4 && c.T.vis[s.cell(o.x, o.z)])) m.delete(id); // looked again and it is gone
    for (const e of c.kn) if (e.def.kind === 'building' && e.def.armed && !e.def.mine && e.built > .6) { let g = 0, a = 0; for (const w of e.def.weapons) if (!w.strategic && !w.interceptor) { if (w.ground || w.sea) g = Math.max(g, w.range); if (w.air && w.type !== 'mg') a = Math.max(a, w.range); } if (g) c.guns.push({e, x: e.x, z: e.z, R: Math.min(g, 420), v: this.val(e) * 1.4}); if (a) c.aaGuns.push({x: e.x, z: e.z, R: a, v: this.val(e)}); }
    let v = 0; for (const o of m.values()) if (!o.cmd) v += o.v; this.foeV = Math.max(v, (this.foeV || 0) * Math.pow(.996, this.D.think) - fell); // what was seen lately; fades slowly, what fell before its eyes counts no more
    const e = this.enemyHome; if (c.T.vis[s.cell(e.x, e.z)]) this.eyesT = s.t; let gv = 0; for (const g of c.guns) gv += g.v; c.edge = c.armyV / (Math.max(this.foeV, c.armyV * Math.min(.5, (s.t - (this.eyesT ?? 0)) / 500)) + gv * .5 + 400); // how much stronger this side is, as far as it knows
  }
  // enemy strength that can be expected at a place
  danger(p, pad = 0) { let v = 0; for (const g of this.c.guns) if (dist(g, p) < g.R + pad) v += g.v; for (const o of this.mem.values()) if (!o.air && dist(o, p) < Math.max(150, o.R + pad)) v += o.v * (this.sim.t - o.t < 60 ? 1 : .5); return v; }
  flak(p, pad = 0) { let v = 0; for (const g of this.c.aaGuns) if (dist(g, p) < g.R + pad) v += g.v; for (const o of this.mem.values()) if (o.aa && dist(o, p) < 170) v += o.v * .7; return v; }

  // quick units look at places nobody has seen for the longest time: the enemy base first, then deposits, and come home again
  scout(c) {
    const s = this.sim, D = this.D.scout; if (!D || s.t < 75 || c.threat && dist(c.threat, this.home) < 150) return; const out = this.scouts = (this.scouts || []).filter(id => s.get(id)?.orders.length); if (out.length >= (D < 60 ? 2 : 1) || s.t - (this.scoutT || -999) < D) return;
    const busy = new Set(this.squads.flatMap(q => q.ids)), ok = u => (u.def.armed || u.def.air && !u.def.builder) && !u.def.commander && !u.def.sea && u.def.cost.m < 260 && !busy.has(u.id) && this.reach[u.def.domain] && u.hp > u.def.hp * .6 && !u.healing, rate = u => u.def.speed * (u.def.armed ? 1 : 1.5) / (60 + u.def.cost.m);
    const u = c.units.filter(ok).sort((a, b) => rate(b) - rate(a) || a.id - b.id)[0]; if (!u) return; this.scoutT = s.t; const L = this.looked ??= new Map(), R = Math.min(260, this.far * .3), e = this.enemyHome, L2 = [];
    for (let k = -1; k < 2; k++) L2.push({x: e.x - this.fwd[0] * R * (k ? .3 : 1) - this.fwd[1] * R * k, z: e.z - this.fwd[1] * R * (k ? .3 : 1) + this.fwd[0] * R * k, w: 1.6}); L2.push({x: e.x, z: e.z, w: c.T.seen[s.cell(e.x, e.z)] ? 1.2 : 4}); for (const n of s.w.nodes || []) if (dist(n, this.home) > 200) L2.push({x: n.x, z: n.z, w: 1});
    const age = p => (s.t + 200 - (L.get((p.x | 0) + ',' + (p.z | 0)) ?? -200)) * p.w / (1 + this.danger(p, 10) / 300); for (const p of L2) if (c.T.vis[s.cell(p.x, p.z)]) L.set((p.x | 0) + ',' + (p.z | 0), s.t);
    let at = u, n = 0; const lay = s.navLayer(u.def), pts = L2.filter(p => s.inBounds(p.x, p.z, 20) && (u.def.air || s.nav.areaAt(lay, p.x, p.z) === s.nav.areaAt(lay, u.x, u.z)));
    while (n < 3 && pts.length) { let b = 0, bv = -1; pts.forEach((p, i) => { const v = age(p) / (300 + dist(at, p)); if (v > bv) { bv = v; b = i; } }); const p = pts.splice(b, 1)[0]; s.order([u.id], {type: 'move', x: p.x, z: p.z}, n++ > 0); L.set((p.x | 0) + ',' + (p.z | 0), s.t); at = p; }
    if (n) { const h = this.front(60); s.order([u.id], {type: 'move', x: h.x, z: h.z}, true); out.push(u.id); }
  }

  // ---------- squads ----------
  power(l) { return l.reduce((a, u) => a + u.def.cost.m * (.35 + .65 * u.hp / u.def.hp), 0); }
  group(u) { return u.def.air ? 'air' : u.def.sea ? 'sea' : 'land'; }
  mid(l) { return {x: l.reduce((a, u) => a + u.x, 0) / l.length, z: l.reduce((a, u) => a + u.z, 0) / l.length}; }
  layOf(l) { const k = new Set(l.map(u => this.sim.navLayer(u.def))); return ['land', 'amphib', 'hover', 'sea', 'sub'].find(q => k.has(q)) || [...k][0]; } // the pickiest kind decides the road
  army(c) {
    const s = this.sim; this.intel(c); const scouts = new Set(this.scouts || []), army = c.units.filter(u => !u.def.builder && !u.def.commander && u.def.armed && !u.def.silo && !(u.orders[0]?.exit) && !scouts.has(u.id)), rally = this.gather(c), yard = this.front(70); // missile submarines hide and wait, see strategic()
    for (const f of c.facs) if (f.aiR !== 1) { f.aiR = 1; const p = /sub_yard|naval/.test(f.type) ? this.seaRally(f) : rally; f.rally = {x: p.x, z: p.z}; }
    const inSquad = new Set(); for (const q of this.squads) for (const id of q.ids) inSquad.add(id);
    const free = army.filter(u => !inSquad.has(u.id)), crowd = army.length > 60, strong = c.threat && this.power(free) > 2500 + this.val(c.threat) * 4;
    this.support(c); const calm = this.defend(c, free);
    if (c.threat && !calm && !strong) for (const q of this.squads) if (q.state === 'gather' || q.state === 'ready' || q.state === 'march' && q.g !== 'air' && dist(q.pos || this.home, this.home) < this.far * .4) q.dead = true; // the base needs everybody
    for (const u of free) if (!u.orders.length && u.def.sea && this.water && dist(u, this.water) > 420) s.order([u.id], {type: 'move', x: this.water.x + (rnd() - .5) * 60, z: this.water.z + (rnd() - .5) * 60});
    for (const u of free) if (!u.orders.length && !u.def.sea && !u.healing) { const r = u.def.air || !this.reach.land || s.navLayer(u.def) !== 'land' && !this.landMap ? yard : rally; if (dist(u, r) > (free.length > 25 ? 140 : 110)) s.order([u.id], {type: 'fight', x: r.x + (rnd() - .5) * 80, z: r.z + (rnd() - .5) * 80}); }
    // part of the home guard walks a round past the outer extractors and further bases, together; ships and aircraft keep a watch of their own
    if (!c.threat && s.t > 200 && this.D.pace > .5 && s.t - (this.beatT || 0) > 12) for (const g of ['land', 'sea', 'air']) { // a few light ones only, for a round or two: the others stand ready together instead of walking in circles
      if (s.t - (this.beats?.[g] ?? -99) < 45) continue; const all = free.filter(u => this.group(u) === g && !u.healing && (g !== 'air' || this.escort(u.def))), l = all.filter(u => !u.orders.length && u.def.weapons.some(w => w.ground || w.air || w.sub)).sort((a, b) => a.def.cost.m - b.def.cost.m || a.id - b.id); if (l.length < 2 || l.length < Math.min(3, all.length) || all.some(u => u.orders[0]?.type === 'patrol')) continue;
      const lay = s.navLayer(l[0].def), team = l.filter(u => s.navLayer(u.def) === lay).slice(0, Math.min(3, Math.max(2, Math.floor(all.length * .2)))), pts = g === 'land' ? this.beat(l[0], c) : g === 'air' ? [1, -1].map(k => ({x: this.home.x + this.fwd[0] * 130 + this.fwd[1] * 120 * k, z: this.home.z + this.fwd[1] * 130 - this.fwd[0] * 120 * k})) : this.seaBeat(l[0]); this.beatT = s.t; (this.beats ??= {})[g] = s.t;
      if (pts.length > 1) for (const u of team) u.beatT = s.t, s.order([u.id], {type: 'patrol', x: pts[0].x, z: pts[0].z, pts: pts.map(p => ({...p}))});
    }
    for (const u of free) if (u.orders[0]?.type === 'patrol' && s.t - (u.beatT ?? -999) > 110 && !u.wt.some(i => i)) u.orders.length = 0;
    // mended units are free again; the finishing mode sends everything when the enemy has almost no army left
    for (const u of army) if (u.healing && (u.hp > u.def.hp * .8 || s.t - u.healing > (u.hp > u.def.hp * .5 ? 90 : 200))) u.healing = 0;
    this.finishing = this.D.flanks && s.t > 480 && c.armyV > 1500 && c.edge > (this.finishing ? 1.25 : 2) && (s.t - (this.eyesT ?? -999) < 240 || c.kn.length > 5); if (!this.finishing && this.D.flanks && s.t > 720 && c.armyV > 8000 && c.edge > 3) this.finishing = true;
    if ((!c.threat || strong || calm) && s.t > this.D.first && s.t - this.lastAttack > (this.finishing ? Math.min(20, this.D.gap) : this.D.gap * (crowd || this.winning > s.t - 40 ? .5 : 1))) this.muster(c, free, crowd);
    this.join(); this.todo.splice(1, 0, ...this.squads.map((q, i) => ['group', i]), ['after']);
  }
  // where the army waits: in front of the base, and further along the way to the enemy while this side is the stronger one, so that new units do not trickle across the whole map
  gather(c) {
    const s = this.sim, h = this.front(70); if (this.ral && s.t - this.ralT < 12) return this.ral; this.ralT = s.t; let d = 70;
    if (this.ral && this.ralD > 100) { let v = 0; for (const o of this.mem.values()) if (!o.cmd && s.t - o.t < 15 && dist(o, h) < 330) v += o.v; if (v < c.armyV * .22 && this.danger(this.ral, 20) < c.armyV * .4 && s.t - this.ralC < 150) return this.ral; } // once it stands forward it stays there: raiders at home are for the guns and for whoever is near, see defend()
    else if (this.ral && s.t - (this.ralC ?? -999) < 70) return this.ral;
    if (this.landMap && this.D.flanks && !c.threat && s.t > 300 && c.armyV > 900 && c.edge > (this.ralD > 100 ? .7 : this.plate ? .85 : 1.05)) for (const k of c.edge > 1.6 || this.finishing ? [.5, .4, .3] : [.38, .28]) { const p = this.approach(this.far * k); if (s.nav.okAt('land', p.x, p.z) && this.danger(p, 40) < c.armyV * .15) { d = this.far * k; break; } }
    if (this.ral && (Math.abs(d - this.ralD) < 50 || d < this.ralD && c.edge > .6 && this.danger(this.ral, 20) < c.armyV * .3)) return this.ral; this.ralD = d; this.ralC = s.t; this.ral = d > 70 ? {...this.approach(d)} : h; for (const f of c.facs) if (!/sub_yard|naval|airfield|seaplane/.test(f.type)) f.rally = {x: this.ral.x, z: this.ral.z}; return this.ral;
  }
  // an attack is planned as one operation: land, sea and air groups that strike together, from several sides when strong enough
  muster(c, free, crowd) {
    { let v = 0; for (const o of this.mem.values()) if (!o.air && !o.cmd && this.sim.t - o.t < 20 && dist(o, this.home) < Math.min(620, this.far * .5)) v += o.v; if (this.D.retreat && v > 250 && v * 2 > this.power(free) && this.sim.t - this.lastAttack < this.D.gap + 80) return; } // an enemy column is on its way here: receive it first
    { let v = 0; for (const q of this.squads) if (!q.dead && q.g !== 'air' && /ready|march|wait|assault/.test(q.state)) v += q.pow || q.p0; const f = this.power(free.filter(u => !u.def.air && !u.healing && this.reach[u.def.domain])); if (this.D.think < 2 && !this.finishing && v > 1500 && f < v * .7 && this.sim.t - this.lastAttack < 240 && !(this.winning > this.sim.t - 40)) return; } // a second wave that is much weaker than the one on its way waits for more
    const s = this.sim, D = this.D, need0 = Math.min(D.waveMax, 500 + c.T.mIn * (s.t > 1500 ? 32 : 60) * (crowd ? .6 : 1), D.wave0 * Math.pow(D.grow, this.waves)), weak = s.t > 840 && c.armyV > 2000 && c.armyV > this.foeV * 2.2 && this.foeV > 0 ? .5 : 1; // a weakened enemy gets no time to recover
    const over = s.t - Math.max(D.first, this.lastAttack + D.gap), late = s.t > 1200 ? Math.max(2200, c.armyV * .45) : 1e9, patience = Math.max(over > 240 ? .4 : .65, 1 - over / 260), known = over > 300 || D.think > 2 ? 0 : (this.foeV * .9 + c.guns.reduce((a, g) => a + g.v, 0) * .5) * Math.max(.6, 1 - over / 600), need = this.finishing ? Math.max(c.armyV * (over > 150 ? .25 : over > 70 ? .4 : .55), Math.min(this.foeV * 1.2 + c.guns.reduce((a, g) => a + g.v, 0) * .4, D.waveMax) * Math.max(.4, 1 - over / 300)) : Math.max(D.think < 2 && c.armyV > 1500 ? c.armyV * (over > 150 ? .35 : .5) : 0, Math.min(need0, late) * weak * patience, Math.min(this.beaten || 0, c.armyV * .7) * patience, Math.min(known, D.waveMax)), el = {};
    for (const g of ['land', 'sea', 'air']) {
      let l = free.filter(u => this.group(u) === g && !u.healing && u.hp > u.def.hp * .6 && (g !== 'air' || !this.escort(u.def) && u.def.weapons.some(w => w.ground || w.sea)) && (g === 'air' || this.reach[u.def.domain]) && (g === 'land' && this.ralD > 100 && this.landMap ? dist(u, this.ral) < 190 : dist(u, this.home) < Math.max(330, this.far * .35)));
      if (l.length < (g === 'air' ? 5 : 3) && !(l.length && this.power(l) > 2500)) continue; if (g === 'land' && l.length > 7 && !this.finishing) l = l.sort((a, b) => b.def.cost.m - a.def.cost.m || a.id - b.id).slice(0, Math.ceil(l.length * .87)); // a small guard stays
      el[g] = l;
    }
    const P = Object.fromEntries(Object.entries(el).map(([g, l]) => [g, this.power(l)])), sum = Object.values(P).reduce((a, b) => a + b, 0), cap = (c.T.units >= s.unitCap * .8 || free.length >= D.army * .8) && sum > c.armyV * .25, go = cap || sum >= need * (el.land ? 1 : .7) || el.land && !this.landMap && el.land.length >= 10 && sum > need * .5 || el.sea && !this.landMap && s.t - (this.seaT ?? 0) > 170 && P.sea > Math.max(700, Math.min(9000, c.T.mIn * 14)); if (!sum || !go) return; if (el.sea) this.seaT = s.t; // the fleet sails every few minutes, it does not wait for an army that cannot come along
    if (D.think < 2 && c.armyV > 2500 && P.land && over < 240 && this.landMap) { let v = 0; for (const u of free) if (this.group(u) === 'land' && !u.healing && this.reach[u.def.domain]) v += this.power([u]); if (P.land < v * (over < 120 ? .7 : .5)) return; } // the blow falls with everything at once: late comers are waited for
    const op = {id: (this.opN = (this.opN || 0) + 1), t: s.t, go: 0, used: []}, main = P.land >= (P.sea || 0) ? 'land' : P.sea ? 'sea' : 'air';
    for (const g of ['land', 'sea', 'air']) {
      const l = el[g]; if (!l || g !== main && P[g] < need * .12) continue; const F = Math.max(D.fronts, D.flanks && this.waves > 0 ? 2 : 1), big = g !== 'air' && P[g] > Math.max(need * .9, this.foeV * 1.3) && (this.waves > 0 || D.think < .6 && this.foeV > 0), k = g === 'air' || !big ? 1 : l.length >= 24 && F > 2 ? 3 : l.length >= 14 && F > 1 ? 2 : 1; let parts = [l];
      if (k > 1) { const fast = l.slice().sort((a, b) => b.def.speed - a.def.speed || a.id - b.id), n = Math.floor(l.length * (k > 2 ? .2 : .3)); parts = k > 2 ? [fast.slice(n * 2), fast.slice(0, n), fast.slice(n, n * 2)] : [fast.slice(n), fast.slice(0, n)]; } // the quick ones go round the side, the heavy ones with artillery form the main body
      parts.forEach((l, i) => { const q = {ids: l.map(u => u.id), g, state: 'gather', t: s.t, p0: this.power(l), op, side: i, raid: D.raid && g === 'land' && i > 0 && i === parts.length - 1}, m = this.mid(l), h = this.ralD > 100 ? this.ral : this.front(95), key = this.layOf(l); if (g === 'land' && s.nav.areaAt(key, h.x, h.z) === s.nav.areaAt(key, l[0].x, l[0].z)) { q.at = {x: h.x + this.fwd[1] * 60 * i * (i > 1 ? -1 : 1), z: h.z - this.fwd[0] * 60 * i * (i > 1 ? -1 : 1)}; } else q.at = m; if (g !== 'air') s.orderGroup(q.ids, 'fight', q.at.x, q.at.z); else s.order(q.ids, {type: 'stop'}); /* they wait on the ground for the others */ this.squads.push(q); });
    }
    this.lastAttack = s.t; this.waves++; this.beaten = (this.beaten || 0) * .5;
  }
  escort(d) { if (!d.air || !d.armed) return false; const w = d.weapons[d.mainW ?? 0]; return w.air && !w.ground && !w.sea; } // fighters: made for the air, whatever light missile they carry besides
  // open ground for a unit at or near a place, on the same land mass as the unit; null = nothing there
  stand(u, p) {
    const s = this.sim, n = s.nav, L = s.navLayer(u.def); if (L === 'air') return p; const me = n.areaAt(L, u.x, u.z); for (const r of [0, 14, 30, 50]) for (let k = 0; k < (r ? 8 : 1); k++) { const x = p.x + Math.sin(k * .7854) * r, z = p.z + Math.cos(k * .7854) * r; if (s.inBounds(x, z, 14) && n.okAt(L, x, z) && (!me || n.areaAt(L, x, z) === me)) return {x, z}; } return null;
  }
  // groups of one kind that meet on the way go on as one
  join() {
    const s = this.sim; if (s.t - (this.joinT || 0) < 4) return; this.joinT = s.t; const L = this.squads.filter(q => !q.dead && !q.raid && q.g !== 'air' && /march|wait|assault/.test(q.state) && q.pos); L.sort((a, b) => (b.pow || 0) - (a.pow || 0) || a.op.id - b.op.id || a.side - b.side);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.dead || b.dead || a.g !== b.g || dist(a.pos, b.pos) > 90) continue; const la = this.layOf(a.ids.map(k => s.get(k)).filter(Boolean)), lb = this.layOf(b.ids.map(k => s.get(k)).filter(Boolean)); if (la !== lb) continue; a.ids.push(...b.ids); a.p0 += b.pow || 0; a.order = 0; a.leg = 0; b.dead = true; }
  }
  // radar and jammer vehicles travel some way behind the strongest groups and fall back with them, fighters and radar planes fly over them; without an attack they wait at home
  support(c) {
    const s = this.sim, L = this.squads.filter(q => !q.dead && q.g !== 'air' && !q.raid && /march|wait|assault/.test(q.state)).sort((a, b) => b.p0 - a.p0 || a.op.id - b.op.id || a.side - b.side).slice(0, 2), free = new Set(this.scouts || []), got = {};
    const G = L.map(q => { const l = q.ids.map(i => s.get(i)).filter(Boolean), land = l.filter(u => !u.def.sea); if (!l.length) return null; const m = this.mid(land.length ? land : l), t = q.place || this.enemyHome, D = dist(m, t) || 1; return {q, l, land: land.length > 0, m, dx: (t.x - m.x) / D, dz: (t.z - m.z) / D, lead: l.sort((a, b) => a.def.speed - b.def.speed || a.id - b.id)[0]}; }).filter(Boolean);
    for (const u of c.units) {
      const d = u.def, fly = this.escort(d); if (d.builder || d.commander || free.has(u.id) || d.armed && !fly) continue; const o = u.orders[0], n = got[u.type] = (got[u.type] || 0) + 1, fit = !u.healing && u.hp > d.hp * .5 && !(c.threat && fly);
      if (d.air) { const g = fit && n <= (fly ? 6 : 2) && G[0]; if (g) { if (o?.type !== 'guard' || o.target !== g.lead.id && (!s.get(o.target) || u.esc !== g.q.op.id)) { u.esc = g.q.op.id; s.order([u.id], {type: 'guard', target: g.lead.id}); } } else if (o?.type === 'guard' || !o && dist(u, this.home) > 130) { const p = this.front(30); s.order([u.id], {type: 'move', x: p.x + (rnd() - .5) * 40, z: p.z + (rnd() - .5) * 40}); } continue; }
      if (u.leave || o?.exit) continue; const g = fit && G.filter(g => g.land)[n - 1]; let p;
      if (g) { const back = (g.q.state === 'assault' || g.q.hot ? 85 : 50) + (s.t - u.lastHit < 6 ? 60 : 0), side = (d.jam ? 1 : -1) * 16; p = this.stand(u, {x: g.m.x - g.dx * back + g.dz * side, z: g.m.z - g.dz * back - g.dx * side}) || this.stand(u, g.m); }
      p ||= u.wait2 && dist(u.wait2, this.home) < 70 ? u.wait2 : u.wait2 = this.stand(u, this.side(24, (n & 1 ? 1 : -1) * (20 + n * 8))) || {x: u.x, z: u.z}; // back to its place in the yard
      if (dist(u, p) > (g ? 26 : 34) && (!o || o.type !== 'move' || Math.hypot(o.x - p.x, o.z - p.z) > 30) && s.t - (u.supT || -9) > 2.5) { u.supT = s.t; s.order([u.id], {type: 'move', x: p.x, z: p.z}); }
    }
  }
  // attackers near anything of ours, sorted into groups: each gets what is needed to beat it, no more. true = everything is covered
  defend(c, free) {
    const s = this.sim, own = c.blds.filter(b => !b.def.mine && !b.def.wall), foes = [], groups = []; for (const e of c.enemies) { if (!e.def.armed || e.built < 1 || e.def.kind !== 'unit') continue; const h = dist(e, this.home); if (h < 260 || own.some(b => Math.abs(b.x - e.x) < 130 && Math.abs(b.z - e.z) < 130 && dist(b, e) < 130)) foes.push([e, h]); }
    foes.sort((a, b) => a[1] - b[1] || a[0].id - b[0].id); for (const [e, h] of foes) { const g = groups.find(g => g.air === !!e.def.air && dist(g.e, e) < 140); if (g) { g.l.push(e); g.v += this.val(e); } else groups.push({e, h, air: !!e.def.air, l: [e], v: this.val(e)}); }
    const taken = new Set(); let calm = true; for (const g of groups) {
      const lone = g.l.length === 1 && g.v < 70, need = g.v * (lone ? 1.2 : 1.6) + 40, near = g.h < 260, max = lone ? 260 : near ? 1e9 : 620; let have = 0; const go = []; for (const b of own) if (b.def.armed && b.built >= 1 && dist(b, g.e) < b.def.maxRange) have += this.val(b) * (near ? .7 : 1);
      for (const u of free.filter(u => !taken.has(u.id) && !u.healing && dist(u, g.e) < max && u.def.weapons.some(w => s.usable(u, w) && s.canHit(w, g.e.layer))).sort((a, b) => dist(a, g.e) - dist(b, g.e) || a.id - b.id)) { if (have >= need && go.length) break; if (!u.def.air && !u.def.sea && !near && s.nav.areaAt(s.navLayer(u.def), u.x, u.z) !== s.nav.areaAt(s.navLayer(u.def), g.e.x, g.e.z)) continue; have += this.power([u]); go.push(u); }
      if (have < need) { if (near) calm = false; if (!near && have < need * .6) continue; } // a lost post is not worth losing the guard one by one
      for (const u of go) { taken.add(u.id); const o = u.orders[0]; if (dist(u, g.e) > u.def.fightRange * .8 && !(o?.def_ && Math.hypot(o.x - g.e.x, o.z - g.e.z) < 45)) s.order([u.id], {type: 'fight', x: g.e.x, z: g.e.z, def_: 1}); }
    }
    for (const u of free) if (u.orders[0]?.def_ && !taken.has(u.id)) u.orders.length = 0; // beaten or gone: no chase across the map
    return calm;
  }
  // a round for the guard: the front yard, then the outermost places this side holds, in order around the base
  beat(u, c) {
    const s = this.sim, key = s.navLayer(u.def), A = s.nav.area(key).id, at = p => A[s.nav.cj(p.z) * s.nav.n + s.nav.ci(p.x)], me = at(u); if (!me) return [];
    const l = [...this.sites.slice(1), ...c.blds.filter(e => e.def.extractor && dist(e, this.home) > 110)].map(p => ({x: p.x + this.fwd[0] * 24, z: p.z + this.fwd[1] * 24})).filter(p => at(p) === me && dist(p, this.enemyHome) > this.far * .45), out = [];
    while (out.length < 4 && l.length) { const p = l.splice(Math.floor(rnd() * l.length), 1)[0]; if (out.every(q => dist(p, q) > 70)) out.push(p); }
    const ang = p => Math.atan2(p.x - this.home.x, p.z - this.home.z); return out.sort((a, b) => ang(a) - ang(b));
  }
  // guard ships cruise in open water before the harbour instead of blocking its gate
  seaBeat(u) {
    const s = this.sim, L = s.navLayer(u.def); if (!this.enemyWater || !this.reach.sea) return []; const R = (this.seaPts ??= {})[L] ??= (() => { const p = s.nav.path(L, u.x, u.z, this.enemyWater.x, this.enemyWater.z), out = []; let x = u.x, z = u.z, k = 0; for (const w of p || []) { k += Math.hypot(w[0] - x, w[1] - z); x = w[0]; z = w[1]; if (k > 110 && k < this.far * .45 && out.every(q => Math.hypot(q.x - x, q.z - z) > 80)) out.push({x, z}); } return out.slice(0, 3); })();
    return R.length > 1 ? R : R.length ? [R[0], {x: R[0].x + 45, z: R[0].z + 20}].filter(p => s.nav.okAt(L, p.x, p.z)) : [];
  }
  seaRally(f) { const s = this.sim, fw = s.fwd(f); let best = {x: f.x + fw[0] * 45, z: f.z + fw[1] * 45}; for (let r = 30; r < 90; r += 10) { const x = f.x + fw[0] * r, z = f.z + fw[1] * r; if (s.nav.okAt('sea', x, z) && s.ground(x, z) < -4) best = {x, z}; } return best; }

  // the road to a place in legs of about 120 m; a gun ring on the way is passed at a distance when the detour is short
  route(key, a, b) {
    const s = this.sim, len = (l, o) => l.reduce((k, w) => { const d = Math.hypot(w[0] - o[0], w[1] - o[1]); o = w; return k + d; }, 0), leg = (p, q) => { const r = s.nav.path(key, p.x, p.z, q.x, q.z); return r?.length ? r : null; }; let r = leg(a, b); if (!r) return [{x: b.x, z: b.z}];
    const cut = l => { const out = []; let x = a.x, z = a.z, left = 120; for (const w of l) { let d = Math.hypot(w[0] - x, w[1] - z); while (d >= left) { x += (w[0] - x) * left / d; z += (w[1] - z) * left / d; d -= left; left = 120; out.push({x, z}); } left -= d; x = w[0]; z = w[1]; } const e = out[out.length - 1]; if (e && Math.hypot(e.x - x, e.z - z) < 50) out.pop(); out.push({x, z}); return out; };
    const hurt = l => { let v = 0; for (const g of this.c.guns) if (dist(g, b) > g.R + 30 && dist(g, a) > g.R && l.some((p, i) => { const q = i ? l[i - 1] : a; for (let k = 0; k < 1; k += .34) if (Math.hypot(p.x + (q.x - p.x) * k - g.x, p.z + (q.z - p.z) * k - g.z) < g.R + 10) return true; return false; })) v += g.v; return v; };
    let best = cut(r), bv = hurt(best); if (bv > 60) { const L0 = len(r, [a.x, a.z]), dx = b.x - a.x, dz = b.z - a.z, D = Math.hypot(dx, dz) || 1, g = this.c.guns.filter(g => dist(g, b) > g.R + 30 && best.some(p => dist(p, g) < g.R + 40)).sort((p, q) => dist(p, a) - dist(q, a) || p.e.id - q.e.id)[0];
      if (g) for (const k of [1, -1]) { const w = {x: g.x + dz / D * (g.R + 45) * k, z: g.z - dx / D * (g.R + 45) * k}; if (!s.inBounds(w.x, w.z, 20) || s.nav.areaAt(key, w.x, w.z) !== s.nav.areaAt(key, a.x, a.z)) continue; const p = leg(a, w), q = p && leg(w, b); if (!q || len(p, [a.x, a.z]) + len(q, [w.x, w.z]) > L0 * 1.4 + 60) continue; const l = cut([...p, ...q]), v = hurt(l); if (v < bv * .7) { best = l; bv = v; } } }
    return best;
  }
  // where a group forms up before it strikes: out of reach of the guns, on the side with the least in the way, each group on a side of its own
  stage(q, key, me, t, p) {
    const s = this.sim, id = s.nav.areaAt(key, me.x, me.z) || s.nav.area(key).id[s.nav.ends(key, me.x, me.z, t.x, t.z)?.T ?? 0], used = q.op.used, D0 = dist(me, t); let best = null, bs = 1e9; if (D0 < 230) return null;
    for (const R of [235, 320]) { for (let k = 0; k < 12; k++) { const a = k * .5236, x = t.x + Math.sin(a) * R, z = t.z + Math.cos(a) * R; if (!s.inBounds(x, z, 25) || s.nav.areaAt(key, x, z) !== id) continue; const at = {x, z}, g = this.danger(at, 5), way = (dist(me, at) + R) / D0; if (way > 1.9 || !this.D.flanks && way > 1.2) continue;
      let v = g * 2 / (p + 50) + way * .9; for (const f of [.7, .45]) v += this.danger({x: t.x + (x - t.x) * f, z: t.z + (z - t.z) * f}, 0) / (p + 50) * .8; for (const u of used) if (Math.abs(((a - u + 9.4248) % 6.2832) - 3.1416) < 1.1) v += 1.2; if (v < bs) { bs = v; best = {x, z, a}; } } if (best && bs < 1.6) break; }
    if (best) used.push(best.a); return best;
  }
  killT(p) { return this.sim.mode === 'commander' && (this.sim.t > this.D.hunt && p > Math.max(1500, this.D.think < 2 ? this.c.armyV * .2 : 0) || this.finishing); }
  // the commander in sight of a strong group: whoever can hit him goes for him, the others keep his guards busy
  strike(q, l, c) {
    const s = this.sim; if (q.g === 'air' || q.raid || s.t - (q.strT || 0) < 3 || !this.killT(q.pow)) return; q.strT = s.t; const me = this.mid(l), cmd = c.enemies.find(e => e.def.commander && dist(e, me) < 420); if (!cmd || (q.foe || 0) > (q.pow + (q.mates || 0)) * 3) return;
    if (q.tgt !== cmd.id) { q.tgt = cmd.id; q.tgtT = s.t; q.place = cmd; q.placeT = s.t; } if (q.state !== 'assault') { q.state = 'assault'; q.t = s.t; } q.siege = {off: true}; q.order = s.t; q.ordT = cmd.id;
    for (const u of l) if (u.def.weapons.some(w => s.canHit(w, cmd.layer) && s.usable(u, w)) && dist(u, cmd) < u.def.fightRange + 190 && !(u.orders[0]?.type === 'attack' && u.orders[0].target === cmd.id)) s.order([u.id], {type: 'attack', target: cmd.id}); else if (!u.orders.length) s.order([u.id], {type: 'fight', x: cmd.x, z: cmd.z});
  }
  // what is worth hitting: plants, extractors, factories, the commander when he stands open; weak spots before strong ones
  target(q, me, c) {
    const s = this.sim, sea = q.g === 'sea', p = q.pow || q.p0; if (q.tgt) { const o = s.get(q.tgt); if (o && s.t - q.tgtT < (q.state === 'assault' ? 40 : 150)) return o; } const l = q.ids.map(id => s.get(id)).filter(Boolean), maxR = Math.max(...l.map(u => u.def.fightRange)), key = this.layOf(l), id = s.nav.areaAt(key, l[0].x, l[0].z), cand = [], can = e => l.some(u => u.def.weapons.some(w => s.canHit(w, e.layer))); /* what lies under water needs torpedoes */ q.tgt = 0; const n = s.nav, R = Math.max(3, Math.floor(maxR * .75 / n.cell)), hits = e => !id || !!n.search(n.ci(e.x), n.cj(e.z), R, k => n.area(key).id[k] === id); // hits: some ground of ours within gun range of it
    const busy = new Set(this.squads.filter(o => o !== q && !o.dead && o.op === q.op && o.tgt).map(o => o.tgt)); let cmd = null; for (const e of c.enemies) if (e.def.commander) cmd = e;
    // the match is decided at the enemy commander: a strong group goes where he was seen last, or to the heart of his base, instead of picking at the edges
    if (!cmd && !q.raid && !sea && this.killT(p)) { const o = [...this.mem.values()].find(o => o.cmd), at = o && dist(o, me) > 60 ? o : this.enemyHome; if ((dist(at, me) > 90 || !c.T.vis[s.cell(at.x, at.z)]) && !(q.looked > s.t - 90) && this.danger(at, 0) < p * 2.2) return at; q.looked = s.t; }
    const bare = c.T.seen[s.cell(this.enemyHome.x, this.enemyHome.z)] && s.t > this.D.first + 240 && c.kn.filter(e => e.def.kind === 'building' && !e.def.wall && !e.def.mine).length < 3; // nothing is left but the commander
    if (cmd && !q.raid && (this.finishing || bare || s.t > this.D.hunt && p > 1500 || s.t > 600 && p > (this.danger(cmd, 0) + 900) * 2) && can(cmd) && hits(cmd)) cand.push([1e9, cmd]); // a commander this group cannot get at (far inland for ships) must not keep it from everything else
    else for (const e of c.kn) {
      if (e.def.wall || e.def.mine || e.def.air || e.def.kind === 'unit' && !e.def.commander && (q.state !== 'assault' || dist(e, me) > 260)) continue; if (e.def.commander && s.t < 840) continue; const d = e.def, w = d.commander ? 2500 : d.extractor ? (260 + d.cost.m * 1.5) * (this.finishing ? .3 : 1) : d.factory ? (300 + d.cost.m * .7) * (this.finishing ? 3 : 1) : d.silo ? 900 + d.cost.m : d.income.e > 0 ? 80 + d.cost.m * 1.1 : 40 + d.cost.m * .5, r = p / (this.danger(e, 10) + 1), f = r > 1.3 ? 1 : r * r / 1.69;
      cand.push([Math.sqrt(w) * f * (q.raid && d.extractor ? 2.5 : 1) * (busy.has(e.id) && !q.raid ? 1.4 : 1) / (1 + dist(e, me) / (q.state === 'assault' ? 160 : 700)), e]);
    }
    cand.sort((a, b) => b[0] - a[0] || a[1].id - b[1].id); let tries = 0;
    for (const [, e] of cand) { if (!can(e)) continue; if (++tries > (sea ? 40 : 14)) break; if (!hits(e)) continue; q.tgt = e.id; q.tgtT = s.t; return e; }
    if (sea) { // nothing known within reach of the guns: look along the enemy shore, the place nearest to the base that was not looked at for the longest time
      if (q.look && dist(me, q.look) > 50 && s.t - q.lookT < 90) return q.look; const e = this.enemyHome, L = this.shoreLook ??= new Map(), kk = key + id; if (!L.has(kk)) { const out = []; for (let i = 0; i < 12; i++) for (let R = 60; R <= 520; R += 20) { const x = e.x + Math.sin(i * .5236) * R, z = e.z + Math.cos(i * .5236) * R; if (s.inBounds(x, z, 25) && s.nav.areaAt(key, x, z) === id) { if (out.every(o => Math.hypot(o.x - x, o.z - z) > 60)) out.push({x, z, R, t: -1e4}); break; } } L.set(kk, out); }
      const l = L.get(kk), rate = o => (o.t < 0 ? 900 : s.t - o.t) - o.R - dist(o, me) * .3; let b = null; for (const o of l) if (dist(o, me) > 50 && (!b || rate(o) > rate(b))) b = o; if (!b) return this.enemyWater; b.t = q.lookT = s.t; return q.look = b; }
    if (!c.T.seen[s.cell(this.enemyHome.x, this.enemyHome.z)]) return this.enemyHome;
    const seen = [...this.mem.values()].filter(o => o.cmd)[0]; if (seen) return seen; if (q.look && dist(me, q.look) > 70 && s.t - q.lookT < 120) return q.look; // nothing known is left: search the places not seen yet
    const spots = (s.w.nodes || []).filter(o => !c.T.vis[s.cell(o.x, o.z)] && s.nav.areaAt(key, o.x, o.z) === id).sort((a, b) => (c.T.seen[s.cell(a.x, a.z)] ? 1 : 0) - (c.T.seen[s.cell(b.x, b.z)] ? 1 : 0) || dist(a, me) - dist(b, me)); q.lookT = s.t; return q.look = spots.length ? spots[Math.min(spots.length - 1, Math.floor(rnd() * 3))] : ring(this.enemyHome, 150);
  }
  goHome(q, l) { // a losing group breaks off as a whole and comes back mended and with more
    if (!q.side && q.g !== 'air') for (const o of this.squads) if (o !== q && o.op === q.op && !o.raid && /gather|ready|march|wait/.test(o.state)) { const m = o.ids.map(i => this.sim.get(i)).filter(Boolean); if (m.length && o.g !== 'air') { o.side = 9; this.goHome(o, m); } else o.dead = true; } // the plan is off for everybody
    const s = this.sim, h = q.g === 'sea' && this.water ? this.water : this.ralD > 100 && l.reduce((a, u) => a + u.hp / u.def.hp, 0) > l.length * .65 ? this.ral : this.front(35); if (q.g === 'air') for (const u of l) s.order([u.id], {type: 'move', x: this.home.x + (rnd() - .5) * 60, z: this.home.z + (rnd() - .5) * 60}); else s.orderGroup(q.ids, Math.min(...l.map(u => u.def.speed)) < 6 ? 'fight' : 'move', h.x, h.z); /* slow ones withdraw fighting */ q.state = 'home'; q.t = s.t; q.back = h; this.lastAttack = Math.max(this.lastAttack, s.t - this.D.gap * .5);
  }
  runSquad(q, c) {
    const s = this.sim; let l = q.ids.map(id => s.get(id)).filter(Boolean); q.ids = l.map(u => u.id); if (!l.length) { q.dead = true; return; }
    const me = this.mid(l), p = q.pow = this.power(l), age = s.t - q.t, cr = 55 + l.length * 4, spread = l.filter(u => dist(u, me) < cr).length / l.length;
    if (q.state === 'home') { if (dist(me, q.back) < 90 || age > 150) { for (const u of l) if (u.hp < u.def.hp * .7) u.healing = s.t; q.dead = true; } return; }
    if (q.g === 'air') { this.runAir(q, l, me, p, c); return; }
    // badly hurt units leave the fight and come home to be repaired, except when the enemy is about to fall
    if (this.D.retreat && q.state !== 'gather' && !this.finishing) for (const u of l) if (u.hp < u.def.hp * this.D.retreat && u.def.cost.m >= 100 && (q.hot ? u.def.speed > 6.5 && s.t - u.lastHit < 6 : s.t - u.lastHit > 5 && dist(u, this.home) > 200)) { const h = q.g === 'sea' && this.water ? this.water : this.front(30); s.order([u.id], {type: 'move', x: h.x + (rnd() - .5) * 30, z: h.z + (rnd() - .5) * 30}); u.healing = s.t; q.ids = q.ids.filter(i => i !== u.id); }
    if (q.ids.length < l.length) { l = l.filter(u => q.ids.includes(u.id)); if (!l.length) { q.dead = true; return; } }
    if (q.state === 'gather') {
      const slow = Math.min(...l.map(u => u.def.speed)), late = age > Math.min(110, 14 + Math.max(...l.map(u => dist(u, q.at))) / slow) + 6; if (!(spread > .8 && age > 3 && dist(me, q.at) < 80) && !late) return;
      if (late) { q.ids = l.filter(u => dist(u, me) < cr + 40).map(u => u.id); if (q.ids.length < Math.min(3, l.length)) { q.dead = true; return; } l = l.filter(u => q.ids.includes(u.id)); } q.p0 = q.pow = this.power(l); q.state = 'ready'; q.t = s.t; q.road = null; q.eta = dist(me, this.enemyHome) * 1.2 / Math.min(...l.map(u => u.def.speed)); q.op.at = Math.max(q.op.at || 0, s.t + q.eta); return; // who has not come by now joins the next attack
    }
    // the slowest group sets out first, so that ships, tanks and hovercraft arrive together
    if (q.state === 'ready') { if (s.t < q.op.at - q.eta - 4 && age < 150 || age < 50 && this.squads.some(o => !o.dead && o.op === q.op && o.g !== 'air' && o.state === 'gather')) return; q.state = 'march'; q.t = s.t; }
    // the balance of forces around the group: a losing fight is broken off, a won one is pressed
    let foe = 0, hot = false; for (const e of c.enemies) if (e.def.armed && e.built >= 1 && !e.def.air && e.def.kind === 'unit' && dist(e, me) < Math.max(210, e.def.fightRange + 40)) { foe += this.val(e); hot = true; } for (const g of c.guns) if (dist(g, me) < g.R + 40) { foe += g.v; if (dist(g, me) < g.R) hot = true; }
    let mates = 0; for (const u of c.units) if (u.def.armed && !u.def.air && !q.ids.includes(u.id) && dist(u, me) < 220) mates += this.val(u); const hit = l.some(u => s.t - u.lastHit < 3), k = this.D.retreat ? ((this.plate ? 1.45 : 1.22) + this.D.retreat * .4) * (Math.min(...l.map(u => u.def.speed)) < 6 ? 1.5 : 1) : 0; if (hot && hit && p + mates > foe * 1.6) this.winning = s.t;
    if (k && hit && !this.finishing && foe > (p + mates) * (q.tgt && s.get(q.tgt)?.def.commander && q.state === 'assault' ? 2.5 : k) && dist(me, this.home) > 240) { this.beaten = Math.max(this.beaten || 0, foe * 1.3); this.goHome(q, l); return; }
    q.foe = foe; q.hot = hot; q.mates = mates; this.strike(q, l, c);
    if (p < q.p0 * .3 && l.length < 12 && !this.finishing && foe > (p + mates) * .7) { this.goHome(q, l); return; }
    if (this.D.retreat && p < q.p0 * .45 && !hot && !this.finishing && q.g !== 'air' && dist(me, this.home) > 240 && (this.foeV > (p + mates) * 1.1 || c.guns.length > 3) && s.t - this.lastAttack > 20) { this.goHome(q, l); return; } // won, but at a price: the rest does not walk into the enemy base alone
    // a few plans per turn: roads cost time. A place without a known target is thought over every few seconds, so that it does not take the turn of the others
    const known = s.get(q.tgt); let stale = q.state === 'march' && !q.road || (known ? s.t - q.tgtT >= 40 : !q.place || q.tgt || s.t > q.placeT + (q.g === 'sea' ? 15 : 6)); const first = !known && !q.place; if (this.planT !== s.t) { this.planT = s.t; this.planN = 0; }
    if (stale && ++this.planN > (first || q.state === 'march' && !q.road ? 4 : 2)) { if (first || q.state === 'march' && !q.road) return; stale = false; }
    const tgt = stale ? this.target(q, me, c) : known || q.place; if (stale) { q.place = tgt; q.placeT = s.t; }
    const key = this.layOf(l), D = dist(me, tgt), busy = l.some(u => u.wt.some(id => { const e = s.get(id); return e && !e.def.wall; }));
    if (q.pos && dist(q.pos, me) < 25) { if (s.t - q.posT > (q.state === 'wait' ? 170 : 100) && !busy) { q.dead = true; return; } } else { q.pos = me; q.posT = s.t; } // going nowhere: free the units
    const lost = l.filter(u => dist(u, me) > 230 && u.wt.every(i => !i)); if (lost.length && lost.length < l.length * .3 && age > 30) { for (const u of lost) s.order([u.id], {type: 'move', x: this.front(60).x, z: this.front(60).z}); l = l.filter(u => !lost.includes(u)); q.ids = l.map(u => u.id); q.p0 = Math.max(1, q.p0 - this.power(lost)); }
    // a strong enemy column comes the other way while our own guns are still close: let it run into them, then strike back
    if (q.state === 'march' && k && !this.finishing && (q.g === 'land' || this.water) && s.t - (this.lured || -999) > 150 && !this.plate && dist(me, this.home) > 90 && dist(me, this.home) < Math.min(400, this.far * .36)) { let v = 0; for (const o of this.mem.values()) if (!o.air && !o.cmd && s.t - o.t < 5 && dist(o, me) < 380 && dist(o, this.home) < dist(me, this.home) + 370) v += o.v; if (v > p * .55) { const H = {land: this.front(75), sea: this.water}; this.lured = s.t; this.lastAttack = s.t - this.D.gap + 25; for (const o of this.squads) if (o.op === q.op && (o.g === q.g || /gather|ready/.test(o.state))) { if (o.g !== 'air') s.orderGroup(o.ids, 'move', H[o.g].x, H[o.g].z); o.dead = true; } return; } }
    if (q.state === 'march') {
      if (!q.road || q.roadT !== q.tgt && q.tgt) { const st = q.stop = this.stage(q, key, me, tgt, p); q.roadT = q.tgt; q.road = this.route(key, me, st || tgt); q.i = 0; q.leg = 0; q.last = st ? 'wait' : 'assault'; }
      const w = q.road[q.i]; if (D < 200 && !q.stop) { q.state = 'assault'; q.t = s.t; q.order = 0; return; }
      if (q.leg && !hot && (dist(me, w) < 58 || spread > .7 && l.filter(u => !u.orders.length).length > l.length * .5 || s.t - q.leg > 50)) { if (++q.i >= q.road.length) { q.state = q.last; q.t = s.t; q.order = 0; return; } q.leg = 0; }
      if (hot) this.focus(q, l, c); if (!q.leg || hot && l.filter(u => !u.orders.length).length > l.length * .4) { q.leg = s.t; s.orderGroup(q.ids, 'fight', q.road[q.i].x, q.road[q.i].z); } return;
    }
    // formed up out of reach: the groups of one operation strike together, the smaller one a little earlier to draw the defenders away
    if (q.state === 'wait') {
      const op = q.op, L = this.squads.filter(o => !o.dead && o.op === op && o.g !== 'air'); if (!op.go && (L.every(o => !/march|gather|ready/.test(o.state)) || age > 60 || hit && hot)) op.go = s.t;
      if (hot && hit) this.focus(q, l, c);
      // too weak alone for what stands there, and friends are on their way: they strike as one, never one after the other
      if (this.D.think < 2 && !hit && !q.raid && age < 100 && !(q.held > 150) && (p + mates) < this.danger(tgt, 0) * 1.6 && this.squads.some(o => o !== q && !o.dead && !o.raid && o.g === q.g && /ready|march/.test(o.state) && (o.pow || o.p0) > p * .4 && dist(o.pos || this.home, me) < this.far * .8)) { q.held = (q.held || 0) + this.D.think; op.go = 0; return; }
      if (op.go && !hit && k && !this.finishing) { const sum = L.reduce((a, o) => a + (o.pow || 0), 0); if (sum + mates < this.danger(tgt, 0) * .75) { if (q.again) { this.beaten = this.danger(tgt, 0); this.goHome(q, l); } else { q.again = 1; q.tgt = 0; q.road = null; q.state = 'march'; q.t = s.t; const n = {id: op.id, t: s.t, go: 0, used: []}; for (const o of L) o.op = n; for (const o of this.squads) if (o.op === op) o.op = n; } return; } } // seen from close by it is too strong: another target, or home for more
      if (op.go && (s.t - op.go > (L.length > 1 && !q.side ? 9 : 0) || hit)) { q.state = 'assault'; q.t = s.t; q.order = 0; } return;
    }
    // siege: guns that outrange the turrets take them apart first while the others stand guard outside
    if (!q.siege) { const A = l.filter(u => u.def.fightRange > 240 && u.def.weapons.some(w => w.ground)); q.siege = A.length > 1 && this.power(A) > p * .15 && this.danger(tgt, 40) * 4 > p ? {t: s.t, g: 0} : {off: true}; }
    if (!q.siege.off) { const A = l.filter(u => u.def.fightRange > 240), R = A.length ? Math.min(...A.map(u => u.def.fightRange)) : 0, g = c.guns.filter(g => g.R + 15 < R && dist(g, tgt) < g.R + 60 && dist(g, me) < R + 200).sort((a, b) => dist(a, me) - dist(b, me) || a.e.id - b.e.id)[0];
      if (!g || A.length < 2 || s.t - q.siege.t > 75 || foe > p * .8) { q.siege = {off: true}; q.order = 0; } else { if (q.siege.g !== g.e.id) { q.siege = {t: s.t, g: g.e.id}; const d = dist(g, me) || 1, k = (g.R + 40) / d, at = {x: g.x + (me.x - g.x) * k, z: g.z + (me.z - g.z) * k}, rest = l.filter(u => !A.includes(u)); if (rest.length) s.orderGroup(rest.map(u => u.id), 'fight', at.x, at.z); s.order(A.map(u => u.id), {type: 'ground', x: g.x, z: g.z}); } return; } }
    // assault: push onto the target, then the next one
    if (hot) this.focus(q, l, c); if (!q.order || q.ordT !== q.tgt || s.t - q.order > 25 || l.filter(u => !u.orders.length).length > l.length * .4) { q.order = s.t; q.ordT = q.tgt; s.orderGroup(l.filter(u => u.orders[0]?.type !== 'attack').map(u => u.id), 'fight', tgt.x, tgt.z); }
    if (D > 330) { q.state = 'march'; q.road = null; q.siege = null; q.op = {id: q.op.id, t: s.t, go: 1, used: []}; }
  }
  // finish what is already hurt: guns whose own target is still healthy join in on a badly damaged one within easy range, never more than it takes
  focus(q, l, c) {
    const s = this.sim; if (this.D.think > 2 || q.focT && s.t - q.focT < 1) return; q.focT = s.t; const me = this.mid(l), gun = u => u.def.weapons[u.def.mainW], near = (u, e, k) => { const w = gun(u), d = dist(u, e); return w && s.canHit(w, e.layer) && s.usable(u, w) && d - e.def.size * .4 < w.range * k && d > (w.minRange || 0); };
    for (const u of l) if (u.orders[0]?.foc) { const e = s.get(u.orders[0].target); if (!e || !near(u, e, 1)) u.orders.shift(); }
    const T = c.enemies.filter(e => e.built > .3 && !e.def.wall && !e.def.mine && !e.def.air && (e.def.armed || e.def.builder) && e.hp < e.def.hp * .5 && dist(e, me) < 420).sort((a, b) => a.hp / a.def.cost.m - b.hp / b.def.cost.m || a.id - b.id).slice(0, 8);
    for (const e of T) { let sum = 0; for (const u of l) if (u.wt[u.def.mainW] === e.id) sum += gun(u).dmg; for (const u of l) { if (sum > e.hp * 1.3) break; const o = u.orders[0]; if (!o || o.type !== 'fight' || u.wt[u.def.mainW] === e.id || !near(u, e, .8)) continue; const own = s.get(u.wt[u.def.mainW]); if (own && own.hp < own.def.hp * .6) continue; sum += gun(u).dmg; u.orders.unshift({type: 'attack', target: e.id, lx: e.x, lz: e.z, foc: 1}); } }
  }
  runAir(q, l, me, p, c) {
    const s = this.sim; if (p < q.p0 * (this.finishing ? .2 : .45)) { this.goHome(q, l); return; }
    // aircraft start when the ground attack begins, or alone when none is on its way
    if (q.state === 'gather') { const L = this.squads.filter(o => !o.dead && o.op === q.op && o.g !== 'air'); if (L.length && !L.some(o => o.state === 'assault') && s.t - q.t < 200) return; q.state = 'assault'; q.t = s.t; }
    if (s.get(q.target) && (s.get(q.target).def.kind === 'building' || s.detect(this.team, s.get(q.target))) && l.some(u => u.orders.length)) return;
    let best = null, bs = 0; const can = e => l.filter(u => u.def.weapons.some(w => s.canHit(w, e.layer))).length >= l.length * .5, hunt = s.t > this.D.hunt && p > 2200 || (this.finishing || c.T.seen[s.cell(this.enemyHome.x, this.enemyHome.z)] && s.t > this.D.first + 240 && c.kn.filter(e => e.def.kind === 'building' && !e.def.wall && !e.def.mine).length < 3) && p > 400; let ap = 0; for (const u of l) ap += this.power([u]);
    for (const e of c.kn) { const d = e.def; if (d.air || d.wall || d.mine || !can(e) || e.layer === 'sub' && !s.detect(this.team, e)) continue; const w = d.commander ? hunt ? 9000 : 1500 : d.extractor ? 200 + d.cost.m * 2.5 : d.income.e > 0 ? 100 + d.cost.m * 1.6 : d.factory ? d.cost.m * .8 : d.cost.m, v = Math.sqrt(w) / (1 + Math.pow(this.flak(e, 0) / (ap * .4 + 1), 1.3) * 2) / (1 + dist(e, me) / 700); if (v > bs) { bs = v; best = e; } }
    if (!best) { for (const u of l) if (!u.orders.length) s.order([u.id], {type: 'fight', x: this.enemyHome.x, z: this.enemyHome.z}); return; }
    // way in: round the anti-air guns if one side is clearly quieter
    let via = null; const D = dist(me, best); if (D > 420) { const nx = (best.z - me.z) / D, nz = -(best.x - me.x) / D, along = P => { let v = 0; for (const [a, b] of P) for (let k = .15; k < .95; k += .2) v += this.flak({x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k}); return v; }; let bv = along([[me, best]]); if (bv > 60) for (const k of [260, -260]) { const w = {x: me.x + (best.x - me.x) * .65 + nx * k, z: me.z + (best.z - me.z) * .65 + nz * k}; if (!s.inBounds(w.x, w.z, 15)) continue; const v = along([[me, w], [w, best]]) * .5; if (v < bv * .6) { bv = v; via = w; } } }
    q.target = best.id; for (const u of l) { const hit = u.def.weapons.some(w => s.canHit(w, best.layer)); if (via && hit) s.order([u.id], {type: 'move', x: via.x, z: via.z}); s.order([u.id], hit ? {type: 'attack', target: best.id} : {type: 'guard', target: l[0].id}, !!via && hit); }
  }
  // long guns of the base shell what is known to stand in their reach, also when nobody sees it right now
  bombard(c) {
    const s = this.sim; if (s.t - (this.bomT || 0) < 6) return; this.bomT = s.t; const low = c.T.e < c.T.eMax * .15; for (const b of c.done) { const d = b.def; if (!d.armed || d.silo || d.mine || d.maxRange < 330 || b.upgrade) continue; const w = d.weapons.filter(w => w.ground && !w.strategic).sort((a, b) => b.range - a.range)[0]; if (!w || w.range < 330) continue;
      const near = c.enemies.some(e => e.def.armed && !e.def.air && e.def.kind === 'unit' && dist(e, b) < Math.min(w.range, 400) && dist(e, b) > (w.minRange || 0)); if (near || low) { if (b.spot) s.order([b.id], {type: 'stop'}); continue; } const o = b.shell && s.get(b.shell); if (b.spot && o && s.t - b.shellT < 90) continue;
      let best = null, bv = 0; for (const e of c.kn) { if (e.def.kind !== 'building' || e.def.wall || e.def.mine) continue; const r = dist(e, b); if (r > w.range * .98 || r < (w.minRange || 0) + 8) continue; const v = (e.def.cost.m * (e.def.armed ? 1.3 : 1) + (e.def.extractor ? 250 : 0)) * (e.id === b.shell ? .6 : 1); if (v > bv) { bv = v; best = e; } }
      if (best) { b.shell = best.id; b.shellT = s.t; s.order([b.id], {type: 'ground', x: best.x, z: best.z}); } else if (b.spot) s.order([b.id], {type: 'stop'}); }
  }
  // ---------- strategic missiles ----------
  strategic(c) {
    const s = this.sim;
    // the satellite looks at the enemy base or at known enemy buildings: what it sees, the guns can hit
    for (const e of c.done) if (e.def.scan && c.T.e > Math.min(e.def.scan.e * 2, c.T.eMax * .8) && s.canScan(e)) { const l = this.known().filter(q => q.def.kind === 'building'), q = l.length && rnd() < .6 ? pick(l) : this.enemyHome; s.satScan(e.id, q.x, q.z); }
    for (const e of [...c.done, ...c.units]) if (e.def.silo && s.canLaunch(e.id)) {
      const boat = e.def.kind === 'unit', sw = s.strikeWeapon(e), reach = boat ? sw.range : 1e9; if (boat && e.orders.length && e.orders[0].type !== 'move') continue;
      e.readyT = e.readyT || s.t; if (s.t - e.readyT < this.D.strikes) continue; const aoe = sw.aoe, k = this.known(); let best = null, bv = 0;
      for (const o of k) { if (dist(o, this.home) < aoe * 1.2 + 60) continue; let v = 0; for (const x of k) if (dist(x, o) < aoe * .8) v += x.def.cost.m + (x.def.commander ? 6000 : 0); if (v > bv) { bv = v; best = o; } }
      if (best && bv > 1500) {
        if (dist(e, best) <= reach * .97) { e.readyT = 0; s.order([e.id], {type: 'launch', x: best.x, z: best.z}); }
        else if (!e.orders.length) for (let q = .1; q < 1; q += .05) { // too far away: sneak along the line to the first deep water in range
          const x = e.x + (best.x - e.x) * q, z = e.z + (best.z - e.z) * q; if (Math.hypot(best.x - x, best.z - z) > reach * .9 || !s.nav.okAt('sub', x, z) || s.nav.areaAt('sub', x, z) !== s.nav.areaAt('sub', e.x, e.z)) continue; s.order([e.id], {type: 'move', x, z}); break; }
      }
    }
  }
}
