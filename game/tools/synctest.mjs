// Lockstep test: the same seed and the same commands give the same match, at any frame rate and speed, with the AI inside.
// Run: node tools/simtest.mjs --script tools/synctest.mjs --maps greenvale,mirror_lake --min 20 [--seed 5] [--diff hard] [--ai 1|2] [--mode annihilation]
// Sim A plays with a random "player" on both sides (all kinds of commands, also nonsense). Its command log goes through JSON into sim B, which has its own
// world, another frame rate and speed, and an interface that keeps asking questions (placement, plans, sight). stateHash() must agree every second.
const {S, A, W, M} = T, STEP = S.STEP, arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const maps = arg('maps', 'greenvale').split(','), mins = +arg('min', 5), seed = +arg('seed', 5), diff = arg('diff', 'hard'), nAI = +arg('ai', 2), mode = arg('mode', 'annihilation'); let bad = 0;
const prng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const setup = map => { const w = W.loadWorld(map, M, {}).world, s = new S.Sim(w, [{faction: 'a'}, {faction: 'v'}], {mode, seed, bonus: [1.2, 1.2], unitCap: +arg('cap', 0) || undefined}); if (!process.argv.includes('--win')) s.checkWin = () => {}; return {s, ais: [1, 0].slice(0, nAI).map(t => new A.AI(s, t, diff))}; };
// inside the match nobody may ask the clock or Math.random
const R0 = Math.random, P0 = performance.now, D0 = Date.now, trap = n => () => { throw new Error(n + ' used inside the simulation'); };
const tick = g => { Math.random = trap('Math.random'); performance.now = trap('performance.now'); Date.now = trap('Date.now'); try { for (const a of g.ais) a.update(STEP); g.s.step(STEP); } finally { Math.random = R0; performance.now = P0; Date.now = D0; } g.s.events = []; };
const KINDS = ['group', 'group', 'group', 'order', 'order', 'order', 'ground', 'patrol', 'make', 'make', 'unmake', 'upgrade', 'power', 'stay', 'destroy', 'dismantle', 'unplan', 'launch', 'junk'];
const JUNK = [NaN, Infinity, -1, 1e9, null, undefined, 'x', {}, [], 0, true];
function randomCmd(s, r) {
  const team = r() < .5 ? 0 : 1, any = l => l[Math.floor(r() * l.length)], own = s.list.filter(e => e.team === team), all = s.list, w = s.w, x = w.x0 + r() * w.size, z = w.z0 + r() * w.size, k = any(KINDS), e = any(own); if (!e || ((k === 'destroy' || k === 'dismantle') && r() < .93)) return null; // the armies have to live long enough to fight
  const part = r() < .1 ? .5 : .06, ids = own.filter(q => q.def.kind === 'unit' && r() < (q.def.builder ? .02 : part)).map(q => q.id), queue = r() < .3, tgt = r() < .1 ? any(JUNK) : any(all).id, base = {k, ids, x, z, queue}; if (r() < .1) ids.push(any(all).id, any(JUNK));
  if (k === 'junk') return [any([team, team, any(JUNK)]), {k: any(KINDS.concat(JUNK)), ids: any([ids, JUNK, any(JUNK)]), id: any([e.id, any(JUNK)]), o: any([{type: any(['build', 'attack', 'guard', 'reclaim', 'land', 'x']), id: any(JUNK), x: any(JUNK), z: any(JUNK), target: any(JUNK), fid: any(JUNK)}, any(JUNK)]), pts: any([[{x, z: any(JUNK)}], JUNK, any(JUNK)]), x: any([x, any(JUNK)]), z: any(JUNK), unit: any(JUNK), n: any(JUNK), only: any(JUNK), type: any(JUNK)}];
  if (k === 'group') base.type = r() < .5 ? 'move' : 'fight'; if (k === 'ground') base.pts = [{x, z}, {x: x + 90, z: z - 40}]; if (k === 'patrol') base.first = r() < .5; if (k === 'power' || k === 'stay') base.on = r() < .75; if (k === 'destroy') { base.on = r() < .5; base.ids = [e.id]; } if (k === 'power') base.ids = own.filter(q => r() < .05 && s.canSwitch(q)).map(q => q.id); if (k === 'dismantle') base.ids = [e.id];
  if (['make', 'unmake', 'upgrade', 'launch'].includes(k)) { const f = any(own.filter(q => k === 'upgrade' ? q.def.upgradeTo : k === 'launch' ? q.def.silo : q.def.factory)); if (!f) return null; base.id = f.id; base.unit = any(f.def.produces || ['x']); base.n = 1 + Math.floor(r() * 3); }
  if (k === 'order') { const type = any(['attack', 'guard', 'assist', 'repair', 'reclaim', 'dock', 'land', 'build', 'build', 'build', 'stop']); base.o = {type, target: tgt, x, z}; if (type === 'reclaim' && r() < .6) { base.o.target = 0; base.o.fid = any([...s.features.keys()]); } if (type === 'attack' && r() < .1) base.o.force = true;
    if (type === 'build') { const b = any(own.filter(q => q.def.builder)); if (!b) return null; base.ids = [b.id]; const id = any(s.legalBuilds(b)), p = s.snapSpot(team, id, b.x + (r() - .5) * 200, b.z + (r() - .5) * 200, Math.floor(r() * 4) * Math.PI / 2); base.o = {type, id, x: p.x, z: p.z, yaw: p.yaw, py: r() < .2 ? p.y : undefined}; } }
  return [team, base];
}
// what an interface asks all the time; none of it may change the match
function look(s, r) {
  const e = s.list[Math.floor(r() * s.list.length)], w = s.w, x = w.x0 + r() * w.size, z = w.z0 + r() * w.size; if (!e) return; const ids = ['tank_factory_t1', 'metal_extractor', 'solar_tracker', 'naval_platform_t1', 'gatling_tower'], id = ids[Math.floor(r() * 5)], q = s.snapSpot(0, id, x, z, 0); s.doorYaw(0, id, q, 0);
  s.canPlace(0, id, e.x, e.z, 0); s.plans(0); s.stats(); s.legalBuilds(e); s.scrapValue(e); s.canSwitch(e); for (const o of s.list) s.detect(0, o); if (e.def.kind === 'building') s.wreckers(e); if (e.def.weapons.length) s.aimState(e, s.spotAt(x, z)); s.near(x, z, 60, () => {});
}
const frac = v => JSON.stringify(v, (k, q) => k === 'def' || k === 'w' ? undefined : q instanceof Map || q instanceof Set ? [...q] : q);
for (const map of maps) {
  const t0 = P0.call(performance), a = setup(map), r = prng(seed * 77 + 1), N = Math.round(mins * 1200); let note = '', nc = 0;
  try {
    for (let i = 0; i < N && !a.s.over; i++) { if (r() < .025) { const c = randomCmd(a.s, r); if (c) { a.s.cmd(c[0], c[1]); nc++; } } tick(a); }
    const b = setup(map), log = JSON.parse(JSON.stringify(a.s.cmds)), v = prng(99); let k = 0, acc = 0, last = 0;
    out: while (b.s.tick < a.s.tick) { // frames of 4 to 90 ms, speeds from half to 8 times
      const dt = .004 + v() * .086, sp = [.5, 1, 2, 4, 8][Math.floor(b.s.tick / 700) % 5]; acc += dt * sp; let n = 0;
      while (acc >= STEP && n++ < 12 && b.s.tick < a.s.tick) { while (k < log.length && log[k].t === b.s.tick) { const c = log[k++]; b.s.cmd(c.team, c.c); } tick(b); acc -= STEP; } if (n >= 12) acc = 0; if (v() < .1) look(b.s, v);
      for (; last < b.s.sums.length; last++) { const x = b.s.sums[last], y = a.s.sums.find(q => q[0] === x[0]); if (y && y[1] !== x[1]) { note = `DIFFERENT at ${(x[0] / 20).toFixed(0)} s`; break out; } }
    }
    if (!note && (a.s.stateHash() !== b.s.stateHash() || b.s.cmds.length !== a.s.cmds.length)) note = 'DIFFERENT at the end';
    if (note && process.env.FIND) { // replay both in step and name the first field that differs
      const p = setup(map), q = setup(map); let i = 0, j = 0; const vv = prng(99);
      for (let n = 0; n < N; n++) { while (a.s.cmds[i]?.t === n) { const c = a.s.cmds[i++]; p.s.cmd(c.team, c.c); } while (log[j]?.t === n) { const c = log[j++]; q.s.cmd(c.team, c.c); } if (vv() < .1) look(q.s, vv); tick(p); tick(q);
        if (p.s.stateHash() !== q.s.stateHash()) { console.log('  first at tick', n, 'rs', p.s.rs, q.s.rs); let c = 0; for (const e of p.s.list) { const o = q.s.get(e.id); if (!o) { console.log('  missing', e.id, e.type); continue; } for (const f in e) if (f !== 'def' && frac(e[f]) !== frac(o[f]) && c++ < 12) console.log('  ', e.id, e.type, f, frac(e[f])?.slice(0, 120), '|', frac(o[f])?.slice(0, 120)); } break; } }
    }
  } catch (e) { note = 'EXCEPTION ' + e.stack.split('\n').slice(0, 5).join(' | '); }
  if (note) bad++; const st = a.s.stats();
  console.log(`${note ? 'FAIL' : 'ok  '} ${map} ${(a.s.t / 60).toFixed(1)} min, ${a.s.cmds.length} of ${nc} commands taken, ${st.teams.map(t => 'T' + t.tech + ' ' + t.units + 'u ' + t.buildings + 'b k' + t.kills).join(' / ')}${a.s.over ? ', over' : ''}, hash ${a.s.stateHash().toString(16)}, ${((P0.call(performance) - t0) / 1000).toFixed(0)} s ${note}`);
}
process.exitCode = bad ? 1 : 0;
