// Firing range: every armed unit and building of both sides against every kind of target its weapons allow.
// Run: node tools/simtest.mjs --script tools/qa_combat.mjs    env: ONLY=id,id  V=1 (all lines)  PART=range|air|rules
const {S, D, E} = T, STEP = S.STEP, env = process.env, only = env.ONLY?.split(','), part = env.PART || 'range,air,rules';
let bad = 0, n = 0; const groups = new Map(), fail = (k, m) => { bad++; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }, ok = (c, m) => { n++; if (!c) fail('rule', m); else if (env.V) console.log('ok  ', m); };
export const mk = (height, o = {}) => {
  T.seedRandom(o.seed || 5); const size = o.size || 1600, s = new S.Sim({size, x0: -size / 2, z0: -size / 2, height, metalAt: () => 0, metalKind: 'nodes', nodes: [], vents: [], starts: [{x: -700, z: -700}, {x: 700, z: 700}], wind: {dir: 0, strength: .5}, trees: [], hasWater: true}, [{faction: o.f || 'a', name: 'A'}, {faction: o.g || 'v', name: 'B'}], {mode: 'annihilation'});
  for (const e of s.list) s.kill(e, true); s.list = []; s.events = []; s.checkWin = () => {}; if (o.see !== false) s.detect = () => 2;
  const ec = s.economy.bind(s); s.economy = dt => { for (const t of s.teams) { t.m = 1e6; t.e = 1e7; } ec(dt); for (const t of s.teams) { t.m = 1e6; t.e = 1e7; t.eSat = 1; } }; return s;
};
export const run = (s, sec, fn) => { for (let i = 0, k = Math.round(sec / STEP); i < k; i++) { s.step(STEP); fn?.(s); for (const ev of s.events) (s.log ||= []).push(ev); s.events = []; } };
const flat = () => 8, up = x => 60 + x * .2, down = x => 60 - x * .2, sea = () => -30, shore = b => x => x < b - 6 ? 5 : x > b + 6 ? -30 : 5 - (x - b + 6) / 12 * 35, coast = b => x => x < b - 6 ? -30 : x > b + 6 ? 5 : -30 + (x - b + 6) / 12 * 35;
const TG = {land: 'heavy_tank', hover: 'heavy_hover_tank', ship: 'destroyer', sub: 'attack_sub', air: 'medium_gunship', building: 'metal_storage'};
const lay = {land: 'ground', hover: 'ground', ship: 'sea', sub: 'sub', air: 'air', building: 'ground'};
const cache = new Map(), pool = (name, h, f, R) => { // one world per terrain, emptied between tests
  const size = R > 550 ? R * 2 + 700 : 1600, k = name + f + size; let s = cache.get(k); if (!s) { s = mk(h, {f, g: f === 'a' ? 'v' : 'a', size}); s.updateVision = () => {}; s._own = {move: s.move, fire: s.fire, damage: s.damage}; cache.set(k, s); }
  for (const e of [...s.list]) s.kill(e, true); s.list = []; s.features.clear(); s.pending = []; s.events = []; s.log = []; s.shields = []; s.walls = []; Object.assign(s, s._own); T.seedRandom(5); return s;
};
const inert = t => { t.def = {...t.def, weapons: [], armed: false}; t.hp = 1e9; t.def.hp = 1e9; };
if (part.includes('range')) for (const f of (env.F || 'av')) for (const id of Object.keys(E.DEFS)) {
  if (only && !only.includes(id)) continue; const d = D.getDef(id, f); if (!d?.armed || d.mine || (d.air && !d.hover)) continue;
  const wetS = d.sea || d.placement === 'water' || d.placement === 'shore';
  d.weapons.forEach((w, wi) => {
    if (w.stock || w.manual) return; const under = d.domain === 'amphib' && (w.submergedOnly || w.torp);
    for (const [k, tid] of Object.entries(TG)) for (const q of [.3, .65, .96]) for (const mv of [0, 1]) for (const slope of !wetS && !under && k !== 'ship' && k !== 'sub' ? ['flat', 'up', 'down'] : ['flat']) {
      if (slope !== 'flat' && (mv || q < .5)) continue; if (mv && k === 'building') continue;
      const wet = wetS || under, wt = k === 'ship' || k === 'sub', R = w.range, dist = Math.max(R * q, (w.minRange || 0) + 14, d.size * .6 + 9); if (dist > R) continue;
      const [nm, h, ox] = wet ? (wt || k === 'air' || k === 'hover' ? ['sea', sea, 0] : ['coast', coast(0), -dist * .55]) : wt ? ['shore', shore(0), -dist * .45] : slope === 'up' ? ['up', up, 0] : slope === 'down' ? ['down', down, 0] : ['flat', flat, 0];
      const s = pool(nm, h, f, R), me = s.spawn(0, id, ox, 0, 1), t = s.spawn(1, tid, ox + dist, 0, 1); inert(t); s.perks[1] = {}; s.perks[0] = {}; if (me.def.kind === 'building' && wet) me.wet = true;
      const L = k === 'hover' && wet ? 'sea' : lay[k]; t.layer = s.layerOf(t); me.layer = s.layerOf(me); if (!s.canHit(w, L)) { // must hold its fire
        me.def = {...d, weapons: d.weapons.map((x, i) => i === wi ? x : {...x, range: 0, air: false, ground: false, sea: false, sub: false})}; let sh = 0; const fr = s.fire.bind(s); s.fire = (...a) => { sh++; fr(...a); }; if (d.kind === 'unit') s.order([me.id], {type: 'attack', target: t.id}); run(s, 4); n++; if (sh) fail('fires at what it cannot hit', `${f} ${id} ${w.type}#${wi} at ${k}`); continue; }
      me.def = {...d, speed: d.air ? d.speed : 0, weapons: d.weapons.map((x, i) => i === wi ? x : {...x, range: 0, air: false, ground: false, sea: false, sub: false})}; me.yaw = -Math.PI / 2 - .4 + (d.kind === 'building' ? Math.PI / 2 : 0); me.x = me.px = ox;
      const v = mv ? Math.min(D.getDef(tid, 'v').speed, 14) : 0; let dir = 0; const t0 = s.t; const mo = s.move.bind(s); s.move = (e, dt) => { if (e !== t) return mo(e, dt); e.px = e.x; e.pz = e.z; dir += v / dist * dt; e.x = ox + Math.cos(dir) * dist; e.z = Math.sin(dir) * dist; e.vx = (e.x - e.px) / dt; e.vz = (e.z - e.pz) / dt; /* circles the shooter */ e.speedNow = v; e.layer = L; e.y = L === 'air' ? s.surf(e.x, e.z) + e.def.alt : L === 'sub' ? -3.5 : L === 'sea' ? 0 : s.surf(e.x, e.z); };
      let shots = 0, first = -1, dmg = 0, far = 0, near = 0; const fr = s.fire.bind(s), da = s.damage.bind(s); s.fire = (e, i, ww, tt) => { if (e === me && i === wi) { shots++; if (first < 0) first = s.t - t0; const dd = s.dist(e, tt) - tt.def.size * .4; if (dd > w.range + .5) far++; if (s.dist(e, tt) < (w.minRange || 0) - .5) near++; } fr(e, i, ww, tt); };
      s.damage = (e, x, team, src, ty) => { if (e === t && src === me.id) dmg += x; da(e, 0, team, src, ty); };
      const sec = 7 + w.reload * 4 + dist / 100; run(s, sec); const expect = (sec - 5 - 0) / w.reload, tag = `${f} ${id} ${w.type}#${wi} at ${k} ${Math.round(dist)}/${R}${mv ? ' moving' : ''}${slope !== 'flat' ? ' ' + slope + 'hill' : ''}`; n++;
      if (!shots) { fail('never fires', tag + ` layer me ${me.layer} t ${t.layer} yaw ${me.yaw.toFixed(2)} tp ${me.tp.toFixed(2)}`); continue; }
      fr; run(s, 8, () => { me.wcd[wi] = 9; }); const hit = dmg / (shots * w.dmg * (w.salvo || 1)), late = first - (d.unfold || 0); me.def = d;
      if (far) fail('fires beyond its range', tag); if (near) fail('fires inside minimum range', tag); if (shots < expect * .7 - 1) fail('fires too slowly', `${tag}: ${shots} shots, expected ${expect.toFixed(1)}`); if (late > 6) fail('slow to open fire', `${tag}: ${late.toFixed(1)} s`);
      const lim = mv && w.far && dist > 850 ? 0 : w.aoe > 6 ? .3 : k === 'building' || !mv ? .6 : .35; if (hit < lim) fail(mv ? 'misses a moving target' : 'misses a still target', `${tag}: ${(hit * 100).toFixed(0)}%`); if (hit > (w.focus ? 1.5 : 1.01)) fail('more damage than the data says', `${tag}: ${(hit * 100).toFixed(0)}%`);
      if (env.V) console.log(tag, 'shots', shots, 'first', first.toFixed(1), 'hit', (hit * 100).toFixed(0) + '%');
    }
  });
}
globalThis.Q = {mk, run, ok, fail, flat, sea, shore, coast, up, down, inert, D, E, S, STEP, only, env};
if (part.includes('air') || part.includes('rules')) { const fs = await import('node:fs'), p = await import('node:path'); const f = p.join(process.cwd(), 'tools/qa_combat2.mjs'); if (fs.existsSync(f)) await import(f); }
for (const [k, l] of groups) { console.log(`\n## ${k}: ${l.length}`); for (const x of l.slice(0, env.V ? 999 : +(env.MAX || 14))) console.log('  ' + x); }
console.log(`${n} checks, ${bad} failed`); process.exitCode = bad ? 1 : 0;
