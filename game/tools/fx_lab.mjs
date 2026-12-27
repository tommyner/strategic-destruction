#!/usr/bin/env node
// FX: every weapon of both factions fires at a target in a real match (sim + renderer + effects, no browser), frame by frame.
// Checks: shot starts at the drawn muzzle, leaves along the barrel, flies smoothly, ends where and when the damage happens, stays above ground / under water, leaves nothing behind.
// node tools/fx_lab.mjs [--speed 1,8] [--fps 60] [--f a,v] [--ids main_tank,cruiser] [--all] (print every weapon, not only the bad ones) [--dev dir with newer files]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {fileURLToPath, pathToFileURL} from 'node:url';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const src = process.env.SRC || path.dirname(path.dirname(fileURLToPath(import.meta.url))), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fxlab-'));
for (const d of [src, arg('dev', '')]) if (d) for (const f of fs.readdirSync(d)) if (f.endsWith('.js')) fs.copyFileSync(path.join(d, f), path.join(tmp, f));
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}'); fs.symlinkSync('/tmp/pv/node_modules', path.join(tmp, 'node_modules')); process.on('exit', () => fs.rmSync(tmp, {recursive: true, force: true}));
const ctx2d = () => new Proxy({}, {get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({width: 10}) : /Gradient/.test(String(k)) ? () => ({addColorStop() {}}) : /ImageData/.test(String(k)) ? (w, h) => ({data: new Uint8ClampedArray(4 * (w | 0 || 1) * (h | 0 || 1))}) : () => {}, set: (t, k, v) => { t[k] = v; return true; }});
const canvas = () => ({width: 1280, height: 720, clientWidth: 1280, style: {}, getContext: ctx2d, addEventListener() {}});
globalThis.document = {createElement: canvas, createElementNS: canvas, addEventListener() {}, body: {classList: {add() {}, remove() {}}}};
const imp = f => import(pathToFileURL(path.join(tmp, f)).href), THREE = await import(pathToFileURL(path.join(tmp, 'node_modules/three/build/three.module.js')).href);
const [SI, D, W, E, M, RE, MO, FXM, UC, SC] = await Promise.all(['play_sim.js', 'play_data.js', 'play_world.js', 'economy.js', 'maps.js', 'play_render.js', 'play_models.js', 'fx.js', 'units_catalog.js', 'structures_catalog.js'].map(imp));
D.setEconomy(E); D.clearDefCache(); const V3 = THREE.Vector3, STEP = SI.STEP, quiet = new Proxy({}, {get: () => () => {}});
let seed = 5; Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function match(map, f0) {
  const wl = W.loadWorld(map, M, {}), scene = new THREE.Scene(); scene.add(wl.render.group); wl.render.apply?.(scene); const camera = new THREE.PerspectiveCamera(42, 16 / 9, 1, 4000);
  const sim = new SI.Sim(wl.world, [{faction: f0, name: 'A'}, {faction: f0 === 'a' ? 'v' : 'a', name: 'B'}], {mode: 'annihilation'}); { const ec = sim.economy.bind(sim); sim.economy = dt => { ec(dt); for (const t of sim.teams) { t.m = 1e6; t.e = 1e7; t.eSat = 1; } }; } sim.checkWin = () => {}; for (const t of sim.teams) { t.m = t.e = 1e9; }
  const bank = new MO.ModelBank(scene, [UC.CATALOG, SC.CATALOG], D.getDef), fx = new FXM.FX(scene, (x, z) => sim.ground(x, z), quiet, {waterLevel: 0, isWater: (x, z) => wl.world.hasWater !== false && sim.ground(x, z) < 0, quality: .7});
  const renderer = {shadowMap: {render() {}}, getDrawingBufferSize: v => v.set(1280, 720)}, view = new RE.View({renderer, scene, camera, sim, bank, fx, team: 0, overlay: canvas(), worldLoad: wl}); view.setReveal(true);
  const m = {sim, view, fx, bank, camera, scene, acc: 0, clock: 0, look(x, z, d = 150) { camera.position.set(x, d * .8, z + d * .6); camera.lookAt(x, 0, z); camera.updateMatrixWorld(); view.focus = new V3(x, 0, z); view.fxRange = 900; },
    frame(dt, speed = 1) { view.rate = speed; m.acc += dt * speed; while (m.acc >= STEP - 1e-9) { sim.step(STEP); m.acc -= STEP; } const ev = sim.events; sim.events = []; m.ev?.(ev); view.events(ev, false); view.frame(dt, Math.min(1, m.acc / STEP));
      for (const l of fx.layers) l.mesh.onBeforeRender(renderer, scene, camera); const total = dt * speed, n = Math.min(8, Math.max(1, Math.ceil(total / .06))); for (let i = 0; i < n; i++) { m.sub = [i + 1, n]; fx.update(total / n); m.after?.(total / n, n); } m.clock = sim.t + m.acc; }};
  return m;
}
globalThis.L = {match, D, E, THREE, V3, STEP, arg, SI};
if (arg('script')) { await import(pathToFileURL(path.resolve(arg('script'))).href); process.exit(0); }

const spots = {}; // open land and open sea on the test map
const MAP = arg('map', 'mirror_lake'), speeds = String(arg('speed', '1,8')).split(',').map(Number), fps = +arg('fps', 60), all = arg('all', false), only = arg('ids') ? arg('ids').split(',') : null; let nbad = 0, ntot = 0; const never = [];
for (const f of arg('f', 'a,v').split(',')) for (const sp of speeds) {
  const m = match(MAP, f), {sim: S, view: V, fx} = m, dt = 1 / fps, rows = new Map(); let cur = null, trk = new Map();
  if (!spots.land) { const flat = (x, z, r, lo, hi) => { for (let i = -r; i <= r; i += 9) for (let j = -r; j <= r; j += 9) { const h = S.ground(x + i, z + j); if (h < lo || h > hi) return false; } return true; }, h = S.w.size / 2 - 90, best = (lo, hi) => { for (const r of [75, 60, 45]) for (let x = -h; x < h; x += 15) for (let z = -h; z < h; z += 15) { const g = S.ground(x, z); if (flat(x, z, r, Math.max(lo, g - r * .12), Math.min(hi, g + r * .12)) && !S.w.starts.some(s => Math.hypot(s.x - x, s.z - z) < 110)) return [x, z]; } return null; }; spots.land = best(1, 99); spots.sea = best(-99, -3.2); console.log('land', spots.land, 'sea', spots.sea); }
  const emit = S.emit.bind(S); S.emit = ev => { ev.at ??= S.t; ev._at = S.t; emit(ev); };
  const shot = V.shot.bind(V); V.shot = (ev, ...a) => { cur = ev; try { shot(ev, ...a); } finally { cur = null; } };
  const after = fx.after.bind(fx); fx.after = (t, g) => { const c = cur; after(t, () => { const o = cur; cur = c; try { g(); } finally { cur = o; } }); };
  const muzzle = V.muzzle.bind(V); V.muzzle = (e, wi, to, hold, out) => { const p = muzzle(e, wi, to, hold, out); if (cur && !hold && cur.src === e.id) cur._m = {id: e.id, wi, n: V.rs.get(e.id)?.cnt[wi]}; return p; };
  const proj = fx._proj.bind(fx); fx._proj = (...a) => { const pr = proj(...a); if (cur) trk.set(pr, {ev: cur, pts: [], m: cur._m}); return pr; };
  const row = ev => { const e = S.get(ev.src) || {type: '?'}, k = `${e.type}#${ev.wi} ${ev.type}`; let r = rows.get(k); if (!r) rows.set(k, r = {n: 0, gap: [], ang: [], late: [], miss: [], jerk: [], under: 0, over: 0, bad: 0}); return r; };
  let zero = 0;
  m.after = sdt => { const C = S.t + m.acc - (m.sub[1] - m.sub[0]) * sdt;
    for (const [pr, q] of trk) { const ev = q.ev;
      if (!q.pts.length && !q.first) { q.first = 1; const r = row(ev); r.n++; const e = S.get(ev.src); if (![pr.p.x, pr.p.y, pr.p.z].every(Number.isFinite)) r.bad++; if (Math.hypot(pr.p.x, pr.p.z) < 1 && Math.hypot(ev.from.x, ev.from.z) > 20) zero++;
        if (e && q.m) { const rr = V.rs.get(e.id), keep = rr.cnt[ev.wi]; rr.cnt[ev.wi] = q.m.n; const to = new V3(ev.to.x, ev.to.y, ev.to.z), mz = V.muzzle(e, ev.wi, to, true), md = V.muzzleDir?.(e, ev.wi, to); rr.cnt[ev.wi] = keep; const vd = pr.v.clone().normalize(), d = pr.p.clone().sub(mz), along = d.dot(vd); r.gap.push(d.addScaledVector(vd, -Math.max(0, along)).length()); if (md && V.lastM?.tur && !S.get(ev.src).def.air) r.ang.push(vd.angleTo(md) * 57.3); else if (md) r.fix = 1; r.mz = mz.y; } }
      q.pts.push([pr.p.x, pr.p.y, pr.p.z, sdt]); const g = S.ground(pr.p.x, pr.p.z); if (pr.p.y < Math.min(g, 1e9) - .8 && !(ev.type === 'torpedo')) row(ev).under = Math.max(row(ev).under, g - pr.p.y); if (ev.type === 'torpedo' && q.pts.length * sdt > .8 && pr.p.y > .3 && !pr.dead) row(ev).over = Math.max(row(ev).over, pr.p.y);
      if (pr.dead && ev.arc !== undefined) { trk.delete(pr); const r = row(ev), t = ev.tgt ? S.get(ev.tgt) : null, end = q.pts.at(-1); if (ev.type === 'depth_charge') continue; r.late.push(C - (ev._at + ev.delay + ev.T)); // end time against damage time (the last frame may overshoot by one sub step)
        const T = t ? new V3(t.x, S.aimY(t), t.z) : new V3(ev.to.x, ev.to.y, ev.to.z); r.miss.push(Math.hypot(end[0] - T.x, end[2] - T.z)); const P = q.pts; let j = 0; if (ev.home) P.splice(0, 4); if (P.length > 5) { const L = []; for (let i = 1; i < P.length - 1; i++) L.push(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]) / P[i][3]); for (let i = 1; i < L.length; i++) j = Math.max(j, Math.abs(L[i] - L[i - 1]) / (Math.max(L[i], L[i - 1]) + 8)); } r.jerk.push(j); } } };
  const ids = Object.keys(E.DEFS).filter(i => { const d = D.getDef(i, f); return d && d.armed && !d.mine && !d.silo && !d.antiMissile && (!only || only.includes(i)); });
  const g0 = [...ids], still = o => { o.def = {...o.def, weapons: [], armed: false, speed: 0, radar: 0}; o.hp = o.maxHp = 1e9; return o; };
  while (g0.length) { const grp = g0.splice(0, 1), id = grp[0], d = D.getDef(id, f), sea = d.sea || d.placement === 'water' || d.placement === 'shore' || d.domain === 'sub', [x, z] = sea ? spots.sea : spots.land;
    for (const t of S.teams) t.m = t.e = 1e9; for (const e of [...S.list]) { e.alive && S.kill(e, true); } S.features.clear?.(); m.look(x, z); const e = S.spawn(0, id, x, z, 1); if (e.def.kind === 'building') S.level?.(e); e.hp = e.maxHp = 1e9; const fired = new Set();
    for (let wi = 0; wi < d.weapons.length; wi++) { const w = d.weapons[wi]; if (w.stock || w.strategic) continue; const kinds = [w.sub && sea && !(w.ground || w.sea && /torp/.test(w.type)) ? 'sub' : null, w.air && !w.ground ? 'air' : null, sea ? 'sea' : 'land'].filter(Boolean), kind = kinds[0];
      const tid = {air: 'heavy_bomber', land: 'land_dreadnought', sea: 'battleship', sub: 'heavy_sub'}[kind === 'land' && w.sub && !w.ground ? 'sea' : kind], q = Math.max((w.minRange || 0) + 20, Math.min(sea ? 90 : 110, w.range * .6)), a = 2.2 + wi, B = kind === 'land' && w.sub && !w.ground ? null : [x + Math.sin(a) * q, z + Math.cos(a) * q]; if (!B) continue;
      for (const o of S.list) if (o.team === 1) S.kill(o, true); const t = still(S.spawn(1, tid, B[0], B[1], 1)); if (kind === 'air' || d.air) { t.def.speed = kind === 'air' ? 30 : 0; } for (let i = 0; i < d.weapons.length; i++) e.wcd[i] = i === wi ? Math.min(e.wcd[i] || 0, .3) : 99; S.order([e.id], {type: 'attack', target: t.id});
      const before = rows.get(`${id}#${wi} ${w.type}`)?.n || 0, lim = Math.min(26, w.reload * 1.3 + (d.air ? 16 : 7)); for (let k = 0; k < lim * fps / sp; k++) { for (let i = 0; i < d.weapons.length; i++) if (i !== wi) e.wcd[i] = 99; m.frame(dt, sp); if (k * dt * sp > 6 && (rows.get(`${id}#${wi} ${w.type}`)?.n || 0) - before > 14) break; }
      let shots = (rows.get(`${id}#${wi} ${w.type}`)?.n || 0) - before; if (!shots && !/laser|beam|rail/.test(w.type)) never.push(`${f} ${id}#${wi} ${w.type}`); for (let k = 0; k < 3 * fps / sp; k++) m.frame(dt, sp); }
  }
  for (const e of [...S.list]) S.kill(e, true); for (let k = 0; k < 45 * fps / 4; k++) m.frame(dt, 4); const st = fx.stats();
  const med = a => a.length ? [...a].sort((p, q) => p - q)[a.length >> 1] : 0, mx = a => a.length ? Math.max(...a.map(Math.abs)) : 0, F = n => n.toFixed(1);
  console.log(`== ${f} x${sp} ${fps} fps: ${rows.size} weapons, at map centre ${zero}, left over ${JSON.stringify(st)}`);
  for (const [k, r] of [...rows].sort()) { const w = []; ntot++; if (mx(r.gap) > .9) w.push('START'); if (med(r.ang) > (/flak/.test(k) ? 32 : 14)) w.push('ANGLE'); if (mx(r.late) > .08 * Math.max(1, sp * .5)) w.push('TIME'); if (med(r.miss) > 5) w.push('PLACE'); if (mx(r.jerk) > (sp > 1 ? .7 : .45)) w.push('JERK'); if (r.under > 1) w.push('GROUND'); if (r.over) w.push('ABOVE'); if (r.bad) w.push('NAN'); if (w.length) nbad++; if (w.length || all) console.log(`${k.padEnd(38)} n${String(r.n).padStart(3)} start ${F(mx(r.gap))} angle ${F(med(r.ang))} late ${mx(r.late).toFixed(2)} miss ${F(med(r.miss))} jerk ${mx(r.jerk).toFixed(2)} ground ${F(r.under)} ${w.join(' ')}`); }
}
console.log(`${ntot} rows, ${nbad} with a remark; never fired: ${never.join(', ') || 'none'}`);
