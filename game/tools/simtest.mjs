#!/usr/bin/env node
// Headless AI-vs-AI runner for the playtest rules (no browser). Copies the site to a temp dir so node treats it as ES modules.
// Usage: node tools/simtest.mjs [--maps greenvale,coral_atolls|all] [--min 20] [--seeds 1] [--diff normal] [--mode commander] [--v] [--script file.mjs]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {fileURLToPath, pathToFileURL} from 'node:url';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const src = process.env.SRC || path.dirname(path.dirname(fileURLToPath(import.meta.url))), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simtest-'));
for (const f of fs.readdirSync(src)) if (f.endsWith('.js')) fs.copyFileSync(path.join(src, f), path.join(tmp, f));
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}'); fs.symlinkSync('/tmp/pv/node_modules', path.join(tmp, 'node_modules'));
process.on('exit', () => fs.rmSync(tmp, {recursive: true, force: true}));
const imp = f => import(pathToFileURL(path.join(tmp, f)).href);
const [S, A, D, W, E, M] = await Promise.all(['play_sim.js', 'play_ai.js', 'play_data.js', 'play_world.js', 'economy.js', 'maps.js'].map(imp));
D.setEconomy(E); D.clearDefCache();
export function seedRandom(s) { let a = s >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const worlds = {};
export function world(id) { if (!worlds[id]) { const l = W.loadWorld(id, M, {}); worlds[id] = l.world; } return worlds[id]; }
export function make(map, seed = 1, o = {}) { seedRandom(seed); const w = world(map); return new S.Sim({...w, trees: (w.trees || []).map(t => ({...t}))}, [{faction: o.f0 || 'a', name: 'A'}, {faction: o.f1 || 'v', name: 'V'}], {mode: o.mode || 'commander', bonus: o.bonus, unitCap: o.unitCap, sandbox: o.sandbox}); }
export {S, A, D, W, E, M};
globalThis.T = {S, A, D, W, E, M, make, world, seedRandom, tmp};
if (arg('script')) { await import(pathToFileURL(path.resolve(arg('script'))).href); process.exit(process.exitCode || 0); }

const all = M.MAPS.map(m => m.id), maps = arg('maps', 'greenvale') === 'all' ? all : arg('maps', 'greenvale').split(','), mins = +arg('min', 20), seeds = +arg('seeds', 1), diff = arg('diff', 'normal'), verbose = !!arg('v', false);
let bad = 0;
for (const map of maps) for (let seed = 1; seed <= seeds; seed++) {
  const probs = new Map(), note = k => probs.set(k, (probs.get(k) || 0) + 1);
  const t0 = Date.now(); let sim, tiers = [[0], [0]], watch = new Map(), maxStep = 0, types = new Set();
  try {
    const B = A.DIFFICULTY[diff].bonus; sim = make(map, seed, {mode: arg('mode', 'commander'), bonus: [B, B], unitCap: +arg('cap') || undefined, f0: seed & 1 ? 'a' : 'v', f1: seed & 1 ? 'v' : 'a'});
    const ais = [new A.AI(sim, 0, diff), new A.AI(sim, 1, diff)];
    const N = Math.round(mins * 60 / S.STEP);
    for (let i = 0; i < N && !sim.over; i++) {
      for (const a of ais) a.update(S.STEP);
      const s0 = performance.now(); sim.step(S.STEP); maxStep = Math.max(maxStep, performance.now() - s0);
      for (const ev of sim.events) { if (ev.k === 'shot' && ![ev.from.x, ev.from.y, ev.from.z, ev.to.x, ev.to.y, ev.to.z, ev.T].every(Number.isFinite)) note('NaN shot ' + ev.type); if (ev.k === 'msg' && verbose && ev.kind !== 'info') console.log((sim.t / 60).toFixed(1), ev.team, ev.text); }
      sim.events = [];
      if (i % 100 === 0) {
        for (const t of sim.teams) { if (![t.m, t.e, t.mIn, t.eIn].every(Number.isFinite)) note('NaN resources'); if (tiers[t.i].length <= t.tech) tiers[t.i][t.tech] ??= +(sim.t / 60).toFixed(1); }
        for (const e of sim.list) {
          types.add(e.type);
          if (![e.x, e.y, e.z, e.yaw, e.hp].every(Number.isFinite)) note('NaN entity ' + e.type);
          if (e.def.kind === 'building' && e.def.factory && e.built >= 1 && e.queue.length && !e.prod && !e.upgrade && !e.capped) { const w = watch.get('q' + e.id) || 0; watch.set('q' + e.id, w + 1); if (w === 12) note('factory queue stuck ' + e.type); } else watch.delete('q' + e.id);
          if (e.def.kind !== 'unit' || e.built < 1 || e.def.domain === 'air') continue;
          const moving = e.goal && !e.work; const w = watch.get(e.id);
          if (moving) { if (!w || Math.hypot(e.x - w.x, e.z - w.z) > 6) watch.set(e.id, {x: e.x, z: e.z, n: 0}); else if (++w.n === 8) { if (globalThis.process.env.WHERE) console.log('  @', map, (sim.t / 60).toFixed(1), e.type, 'T' + e.team, e.x | 0, e.z | 0, JSON.stringify(e.orders[0]), 'goal', e.goal?.map(Math.round), 'path', e.path?.length, 'ok', sim.nav.okAt(sim.navLayer(e.def), e.x, e.z), 'stall', e.stallT.toFixed(1), e.stallN, 'spd', e.speedNow.toFixed(1), 'near', sim.list.filter(o => o !== e && Math.hypot(o.x - e.x, o.z - e.z) < o.def.size * .5 + e.def.size * .5 + 3).map(o => o.type).join()); note(`stuck ${e.def.builder ? 'BUILDER' : 'unit'} ${e.type} (${e.orders[0]?.type})`); if (verbose) console.log('stuck', (sim.t / 60).toFixed(1), e.type, e.x | 0, e.z | 0, JSON.stringify(e.orders[0]), e.goal, e.path?.length, sim.nav.okAt(sim.navLayer(e.def), e.x, e.z)); } } else watch.delete(e.id);
          if (sim.insideBuilding?.(e)) note('unit inside building ' + e.type);
        }
      }
      if (verbose && i % 2400 === 0) console.log((sim.t / 60).toFixed(0) + 'm', JSON.stringify(sim.stats().teams.map(t => [t.faction, 'T' + t.tech, 'm', t.m, '+' + t.mIn, '-' + t.mOut, 'e', t.e, '+' + t.eIn, '-' + t.eOut, 'u', t.units, 'b', t.buildings, 'k', t.kills])), ais.map(a => a.waves + '/' + a.wave).join(' '));
    }
  } catch (e) { note('EXCEPTION ' + e.stack.split('\n').slice(0, 4).join(' | ')); }
  const st = sim?.stats(); if ([...probs.keys()].some(k => /EXC|NaN|BUILDER|queue/.test(k))) bad++;
  console.log(`${map} s${seed}: ${(sim.t / 60).toFixed(1)}min ${sim.over ? 'winner ' + sim.over.winner + '(' + sim.teams[sim.over.winner]?.faction + ')' : 'no winner'} tiers ${JSON.stringify(tiers.map(t => t.slice(1)))} units ${st.teams.map(t => t.units)} blds ${st.teams.map(t => t.buildings)} kills ${st.teams.map(t => t.kills)} mIn ${st.teams.map(t => t.mIn)} types ${types.size} max ${maxStep.toFixed(0)}ms cpu ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (verbose) console.log([...types].join(' '));
  for (const [k, v] of probs) console.log('   !', k, '×' + v);
}
process.exitCode = bad ? 1 : 0;
