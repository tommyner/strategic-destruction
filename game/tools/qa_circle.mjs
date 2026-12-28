// Fighting units of the computer that move a lot and get nowhere, or stand about for long, without anything to shoot at. env: MAPS SEEDS MIN DF(=normal) OLD=path/play_ai.js SHOW=1
import fs from 'node:fs'; import path from 'node:path'; import {pathToFileURL} from 'node:url';
const {A, S, W: PW, M, tmp, seedRandom} = T, E = process.env, DT = S.STEP * 2, df = E.DF || 'normal'; let AI = A; if (E.OLD) { fs.copyFileSync(E.OLD, path.join(tmp, 'play_ai_old.js')); AI = await import(pathToFileURL(path.join(tmp, 'play_ai_old.js')).href); }
for (const map of (E.MAPS || 'greenvale').split(',')) for (const seed of (E.SEEDS || '1').split(',').map(Number)) {
  seedRandom(seed * 7919); const s = new S.Sim(PW.loadWorld(map, M, {}).world, ['a', 'v'].map(f => ({faction: f, name: f})), {mode: 'commander', seed: seed * 7919, bonus: [1, 1]}), ai = [0, 1].map(i => new AI.AI(s, i, df)), tr = new Map(), sum = {}; let all = 0, circ = 0, still = 0, act = 0, n = 0, away = 0;
  const why = {}, add = (k, n = 1) => why[k] = (why[k] || 0) + n; if (E.WHY) for (const a of ai) { const gh = a.goHome; a.goHome = function (q, l) { add('home:' + q.g + ':' + q.state); return gh.call(this, q, l); }; const ga = a.gather; let last = null; a.gather = function (c) { const r = ga.call(this, c); if (last !== null && Math.abs(last - this.ralD) > 40) add('rally:' + (this.ralD > last ? 'out' : 'back')); last = this.ralD; return r; };
    const rs = a.runSquad; a.runSquad = function (q, c) { const t0 = q.tgt, s0 = q.state, R = q.road, L = this.lured, i0 = q.stop; rs.call(this, q, c); if (q.g !== 'land') return; if (s0 === 'march' && R && q.road !== R && q.state === 'march') add('newroad' + (q.tgt !== t0 ? ':target' : '')); if (this.lured !== L) add('lured'); if (q.dead && s0 !== 'home') add('dead:' + s0); if (s0 !== q.state) add(s0 + '>' + q.state); }; }
  while (s.t < (E.MIN || 16) * 60 && !s.over) {
    for (const a of ai) a.update(DT); s.step(DT); s.events = []; if (++n % 10) continue;
    for (const e of s.list) if (e.alive && e.built >= 1 && e.def.kind === 'unit' && e.def.armed && !e.def.commander && !e.def.builder) {
      const a = ai[e.team], q = tr.get(e.id) || tr.set(e.id, {x: e.x, z: e.z, lx: e.x, lz: e.z, p: 0, t: s.t, b: 0}).get(e.id); q.p += Math.hypot(e.x - q.lx, e.z - q.lz); q.lx = e.x; q.lz = e.z; if (e.wt.some(i => i) || s.t - e.lastHit < 5) q.b++;
      if (s.t - q.t < 60) continue; const net = Math.hypot(e.x - q.x, e.z - q.z), sq = a.squads.find(o => o.ids.includes(e.id)), k = [e.def.air ? 'air' : e.def.sea ? 'sea' : 'land', sq ? sq.state : 'free', e.orders[0]?.type || 'none', e.healing ? 'heal' : ''].join(' '); all++; if (q.b > 6) act++;
      else if (q.p > 200 && net < q.p * .3) { circ++; const o = sum[k] ||= {n: 0, ex: ''}; o.n++; o.ex = `T${e.team} ${(s.t / 60).toFixed(1)}m ${e.type} way ${q.p | 0} net ${net | 0} home ${Math.hypot(e.x - a.home.x, e.z - a.home.z) | 0}/${a.far | 0}`; if (Math.hypot(e.x - a.home.x, e.z - a.home.z) > 200) away++; } else if (q.p < 40) { still++; }
      tr.set(e.id, {x: e.x, z: e.z, lx: e.x, lz: e.z, p: 0, t: s.t, b: 0});
    }
  }
  if (E.WHY) console.log('    why', JSON.stringify(why));
  console.log(`${map} s${seed} ${(s.t / 60).toFixed(1)}m ${s.over ? 'win ' + s.over.winner : 'open'}: unit-minutes ${all}, fighting ${(act / all * 100).toFixed(0)}%, circling ${(circ / all * 100).toFixed(1)}% (away from base ${(away / all * 100).toFixed(1)}%), standing ${(still / all * 100).toFixed(0)}%, waves ${ai.map(a => a.waves)}`);
  if (E.SHOW) for (const [k, v] of Object.entries(sum).sort((a, b) => b[1].n - a[1].n).slice(0, 9)) console.log('   ', String(v.n).padStart(4), k, '|', v.ex);
}
