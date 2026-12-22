// Playtest AI: plays one team through the same command API as the player (sim.order, queueUnit, startUpgrade...).
// Rule-based: expand metal, keep energy ahead, add factories and defences, upgrade tiers, send growing attack waves.
import {getDef} from './play_data.js';

export const DIFFICULTY = {
  easy: {label: 'Easy', think: 2.6, bonus: .75, wave0: 5, waveGrow: 2, maxFac: 2},
  normal: {label: 'Normal', think: 1.5, bonus: 1, wave0: 7, waveGrow: 3, maxFac: 3},
  hard: {label: 'Hard', think: 1.0, bonus: 1.3, wave0: 8, waveGrow: 4, maxFac: 4},
  brutal: {label: 'Brutal', think: .7, bonus: 1.75, wave0: 10, waveGrow: 5, maxFac: 5}
};
const pick = a => a[Math.floor(Math.random() * a.length)];

export class AI {
  constructor(sim, team, diff = 'normal') {
    this.sim = sim; this.team = team; this.D = DIFFICULTY[diff] || DIFFICULTY.normal; this.t = Math.random(); this.wave = this.D.wave0; this.waves = 0;
    const s = sim.w.starts[team]; this.home = {x: s.x, z: s.z};
    const e = sim.w.starts.find((_, i) => i !== team) || {x: -s.x, z: -s.z}; this.enemyHome = {x: e.x, z: e.z};
    const dx = this.enemyHome.x - s.x, dz = this.enemyHome.z - s.z, L = Math.hypot(dx, dz) || 1; this.fwd = [dx / L, dz / L];
    this.lastAttack = -999; this.sawAir = false; this.hasWater = this.waterNear();
  }
  get f() { return this.sim.teams[this.team].faction; }
  waterNear() { const s = this.sim, h = this.home; for (let r = 60; r < 420; r += 30) for (let a = 0; a < 6.28; a += .4) if (s.ground(h.x + Math.cos(a) * r, h.z + Math.sin(a) * r) < -4) return true; return false; }
  mine() { return this.sim.list.filter(e => e.alive && e.team === this.team); }
  update(dt) {
    if (this.sim.over) return;
    this.t -= dt; if (this.t > 0) return; this.t = this.D.think * (.8 + Math.random() * .4);
    const s = this.sim, T = s.teams[this.team], all = this.mine();
    const units = all.filter(e => e.def.kind === 'unit' && e.built >= 1), blds = all.filter(e => e.def.kind === 'building');
    const done = blds.filter(b => b.built >= 1), facs = done.filter(b => b.def.factory);
    const count = id => all.filter(e => e.type === id || e.type.startsWith(id)).length + this.pendingOf(all, id);
    const ctx = {s, T, all, units, blds, facs, count, cmd: units.find(u => u.def.commander)};
    if (s.list.some(e => e.team !== this.team && e.alive && e.def.domain === 'air' && s.detect(this.team, e))) this.sawAir = true;
    // ---- builders ----
    const builders = units.filter(u => u.def.builder);
    for (const b of builders) {
      if (b.upgrade) continue;
      if (b.orders.length && !(b.orders[0].type === 'guard' && Math.random() < .35)) continue;
      if (b.def.commander && b.hp < b.def.hp * .35) { s.order([b.id], {type: 'move', x: this.home.x - this.fwd[0] * 40, z: this.home.z - this.fwd[1] * 40}); continue; }
      this.builderTask(b, ctx);
    }
    // ---- upgrades ----
    const mIn = T.mIn;
    f_loop: for (const f of facs) if (f.def.upgradeTo && !f.upgrade) {
      const to = getDef(f.def.upgradeTo, f.f); if (!to) continue;
      const want = to.tier === 2 ? (mIn > 9 && s.t > 240) : (mIn > 28 && s.t > 720);
      if (!want || facs.some(o => o.upgrade || (o.wantUp && o !== f))) continue f_loop;
      f.wantUp = true; f.queue.length = 0;
      if (!f.prod && T.m > to.cost.m * .2 && s.startUpgrade(f.id)) f.wantUp = false;
    }
    if (ctx.cmd && ctx.cmd.def.upgradeTo && !ctx.cmd.upgrade && !ctx.cmd.orders.length && !facs.some(o => o.upgrade)) {
      const to = getDef(ctx.cmd.def.upgradeTo, ctx.cmd.f);
      if (to && to.tier <= T.tech + 1 && mIn > (to.tier === 2 ? 14 : 40) && T.m > to.cost.m * .3) s.startUpgrade(ctx.cmd.id);
    }
    // ---- factory queues ----
    const nb = builders.filter(b => !b.def.commander).length, wantB = Math.min(this.D.maxFac + 3, 2 + Math.floor(s.t / 150));
    for (const f of facs) {
      if (f.upgrade || f.wantUp || f.queue.length >= 2) continue;
      const list = f.def.produces.filter(id => s.canBuildType(this.team, id));
      const bl = list.filter(id => getDef(id, this.f)?.builder), army = list.filter(id => !getDef(id, this.f)?.builder);
      if (bl.length && nb + this.queued(facs, bl) < wantB && Math.random() < .6) { s.queueUnit(f.id, pick(bl)); continue; }
      if (!army.length) continue;
      const top = Math.max(...army.map(id => getDef(id, this.f).tier));
      let pool = army.filter(id => getDef(id, this.f).tier >= top - (Math.random() < .35 ? 1 : 0));
      const aa = army.filter(id => getDef(id, this.f).weapons.some(w => w.air));
      if (this.sawAir && aa.length && Math.random() < .3) pool = aa;
      // avoid pure scouts / pure AA unless needed
      const good = pool.filter(id => { const d = getDef(id, this.f); return d.weapons.some(w => w.ground || w.sea || w.sub) || this.sawAir; });
      s.queueUnit(f.id, pick(good.length ? good : pool), 2);
    }
    // ---- army ----
    this.army(ctx);
  }
  pendingOf(all, id) { let n = 0; for (const e of all) for (const o of e.orders) if (o.type === 'build' && !o.eid && o.id.startsWith(id)) n++; return n; }
  queued(facs, ids) { let n = 0; for (const f of facs) { n += f.queue.filter(q => ids.includes(q)).length; if (f.prod && ids.includes(this.sim.get(f.prod)?.type)) n++; } return n; }
  tryBuild(b, id, near, r = 260) {
    const s = this.sim; if (!b.def.builds.includes(id) || !s.canBuildType(this.team, id)) return false;
    const d = getDef(id, this.f); if (!d) return false;
    const yaw = Math.round(Math.atan2(this.fwd[0], this.fwd[1]) / (Math.PI / 2)) * Math.PI / 2;
    const spot = s.findSpot(this.team, id, near.x, near.z, r, d.factory ? yaw : 0, d.factory ? 24 : 10);
    if (!spot) return false;
    s.order([b.id], {type: 'build', id, x: spot.x, z: spot.z, yaw: d.factory ? yaw : 0});
    return true;
  }
  builderTask(b, c) {
    const {s, T, count, facs} = c, h = this.home, t = s.t;
    const ePerM = T.mIn > 0 ? T.eIn / T.mIn : 99;
    const near = b.def.commander ? h : {x: b.x, z: b.z};
    const eco = () => {
      const tier = T.tech;
      if (tier >= 2 && T.mIn > 12 && Math.random() < .4 && this.tryBuild(b, 'fusion_reactor', this.back(70), 300)) return true;
      if (tier >= 2 && Math.random() < .5 && this.tryBuild(b, 'geothermal_plant', h, 600)) return true;
      if (b.def.domain === 'sea' && this.tryBuild(b, 'tidal_generator', near, 200)) return true;
      const wind = s.env.sunElev < .12 ? s.env.windStrength > .2 : s.env.windStrength > .5 && Math.random() < .55;
      return this.tryBuild(b, wind ? 'wind_turbine' : 'solar_tracker', this.back(40), 240) || this.tryBuild(b, wind ? 'solar_tracker' : 'wind_turbine', this.back(40), 300);
    };
    // 1. energy first if starving
    if ((T.e < T.eMax * .12 && T.eIn < T.eOut + 5) || ePerM < 9) { if (eco()) return; }
    // 2. metal expansion
    const mexCount = count('metal_extractor') + count('adv_metal_extractor');
    if ((mexCount < 4 + t / 70 || T.m < T.mMax * .15) && Math.random() < .85) {
      const r = b.def.commander ? 200 + Math.min(200, t) : 350 + t;
      if (this.tryBuild(b, 'metal_extractor', near, r)) return;
      if (T.tech >= 2 && Math.random() < .3) { const old = s.list.find(e => e.alive && e.team === this.team && e.type === 'metal_extractor' && e.built >= 1 && !e.upgrade); if (old && old.def.upgradeTo) { s.startUpgrade(old.id); } }
    }
    // 3. factories
    const nf = facs.length + count('bot_lab') - facs.filter(f => f.type.startsWith('bot_lab')).length + this.pendingOf(c.all, 'tank_factory') + this.pendingOf(c.all, 'airfield') + this.pendingOf(c.all, 'harbor');
    const totalF = c.blds.filter(x => x.def.factory).length + ['bot_lab', 'tank_factory', 'airfield', 'harbor', 'sub_yard', 'naval_platform'].reduce((a, k) => a + this.pendingOf(c.all, k), 0);
    const maxF = Math.min(this.D.maxFac, 1 + Math.floor(T.mIn / 6));
    if (totalF < maxF && (totalF === 0 || T.m > 300)) {
      const order = ['bot_lab_t1', 'tank_factory_t1', this.hasWater ? 'harbor_t1' : 'airfield_t1', 'airfield_t1', 'tank_factory_t1'];
      for (const id of order) {
        const base = id.replace('_t1', ''); if (c.count(base) > (id === 'tank_factory_t1' && totalF >= 3 ? 1 : 0)) continue;
        const where = id.startsWith('harbor') ? this.shoreNear() : this.front(70);
        if (where && this.tryBuild(b, id, where, id.startsWith('harbor') ? 160 : 220)) return;
      }
    }
    void nf;
    // 4. defences and sensors
    if (t > 150 && count('radar_tower') < 1 && this.tryBuild(b, 'radar_tower', this.front(90), 200)) return;
    if (t > 200 && Math.random() < .3) {
      const lvl = T.tech;
      const opts = lvl >= 2 ? ['heavy_cannon_turret', 'mortar_battery', 'cannon_turret', this.sawAir ? 'flak_battery' : 'missile_turret'] : ['mg_turret', 'cannon_turret', this.sawAir ? 'missile_turret' : 'mg_turret'];
      if (count('mg_turret') + count('cannon_turret') + count('heavy_cannon_turret') < 3 + t / 200 && this.tryBuild(b, pick(opts), this.front(120 + Math.random() * 60), 120)) return;
      if (lvl >= 2 && t > 700 && count('long_cannon') < 1 && T.mIn > 25 && this.tryBuild(b, 'long_cannon', this.front(60), 200)) return;
      if (lvl >= 3 && count('plasma_artillery') < 1 && T.mIn > 50 && this.tryBuild(b, 'plasma_artillery', this.front(40), 200)) return;
      if (lvl >= 2 && count('advanced_radar') < 1 && this.tryBuild(b, 'advanced_radar', h, 200)) return;
    }
    // 5. storage / converters when overflowing
    if (T.e > T.eMax * .9 && T.eIn > T.eOut * 1.6 && Math.random() < .4 && this.tryBuild(b, 'metal_maker', this.back(60), 240)) return;
    if (T.m > T.mMax * .9 && Math.random() < .2 && count('metal_storage') < 2 && this.tryBuild(b, 'metal_storage', this.back(50), 240)) return;
    if (ePerM < 14 && eco()) return;
    // 6. help a factory
    const f = facs.filter(x => x.prod || x.upgrade).sort((a, z) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(z.x - b.x, z.z - b.z))[0];
    if (f) { s.order([b.id], {type: 'guard', target: f.id}); return; }
    eco();
  }
  front(d) { return {x: this.home.x + this.fwd[0] * d, z: this.home.z + this.fwd[1] * d}; }
  back(d) { return {x: this.home.x - this.fwd[0] * d + (Math.random() - .5) * 60, z: this.home.z - this.fwd[1] * d + (Math.random() - .5) * 60}; }
  shoreNear() {
    const s = this.sim, h = this.home; let best = null, bd = 1e9;
    for (let r = 40; r < 420; r += 20) for (let a = 0; a < 6.28; a += .25) {
      const x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r, g = s.ground(x, z);
      if (g > -1 && g < .5 && r < bd) { bd = r; best = {x, z}; }
    }
    return best;
  }
  army(c) {
    const s = this.sim, army = c.units.filter(u => !u.def.builder && !u.def.commander && u.def.weapons.length);
    // defend the base
    let threat = null;
    for (const e of s.list) if (e.alive && e.team !== this.team && e.built >= 1 && Math.hypot(e.x - this.home.x, e.z - this.home.z) < 380 && s.detect(this.team, e)) { threat = e; break; }
    const idle = army.filter(u => !u.orders.length);
    if (threat) { const ids = idle.concat(army.filter(u => u.home)).map(u => u.id); if (ids.length) s.orderGroup(ids, 'fight', threat.x, threat.z); }
    const rally = this.front(110);
    for (const u of idle) if (!threat && Math.hypot(u.x - rally.x, u.z - rally.z) > 80 && !u.attacking) s.order([u.id], {type: 'fight', x: rally.x + (Math.random() - .5) * 70, z: rally.z + (Math.random() - .5) * 70});
    for (const f of c.facs) if (!f.rally || f.aiRally !== 1) { f.rally = {x: rally.x, z: rally.z}; f.aiRally = 1; }
    const ready = army.filter(u => !u.attacking && Math.hypot(u.x - rally.x, u.z - rally.z) < 160);
    if (ready.length >= this.wave && s.t - this.lastAttack > 30) {
      const tgt = this.target();
      const land = ready.filter(u => u.def.domain !== 'air'), air = ready.filter(u => u.def.domain === 'air');
      if (land.length) s.orderGroup(land.map(u => u.id), 'fight', tgt.x, tgt.z);
      for (const a of air) s.order([a.id], {type: 'fight', x: tgt.x + (Math.random() - .5) * 60, z: tgt.z + (Math.random() - .5) * 60});
      for (const u of ready) u.attacking = true;
      this.lastAttack = s.t; this.waves++; this.wave = this.D.wave0 + this.waves * this.D.waveGrow;
    }
    // attackers that reached the target area: push to next target
    for (const u of army) if (u.attacking && !u.orders.length) { const tg = this.target(u); s.order([u.id], {type: 'fight', x: tg.x, z: tg.z}); }
  }
  target(from) {
    const s = this.sim; let best = null, bd = 1e18; const o = from || this.home;
    for (const e of s.list) if (e.alive && e.team !== this.team && e.def.kind === 'building') { const d = (e.x - o.x) ** 2 + (e.z - o.z) ** 2; if (d < bd) { bd = d; best = e; } }
    if (best) return {x: best.x, z: best.z};
    for (const e of s.list) if (e.alive && e.team !== this.team) return {x: e.x, z: e.z};
    return this.enemyHome;
  }
}
