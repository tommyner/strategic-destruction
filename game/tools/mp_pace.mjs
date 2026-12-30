// The reserve of play_net.js on a made-up clock: an hour of match in a second. node tools/mp_pace.mjs [play_net.js] [minutes]
// For each connection: order to step (middle, slowest 5 %), holds a minute by length, how uneven the speed is. Then what happens after a pause, a break, a long block of the program and a change of speed.
import path from 'node:path'; import {pathToFileURL} from 'node:url';
const N = await import(pathToFileURL(path.resolve(process.argv[2] || new URL('../play_net.js', import.meta.url).pathname)).href), MIN = +(process.argv[3] || 30); let T = 0, seed = 1; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
Object.defineProperty(globalThis, 'performance', {value: {now: () => T}, configurable: true});
const NETS = {'rtt 20': [10, 4, 0, 0], 'rtt 50': [25, 8, 0, 0], 'rtt 80': [40, 12, 0, 0], 'rtt 150': [75, 20, 0, 0], 'rtt 50 + stalls': [25, 15, 150, .1], 'rtt 150 + stalls': [75, 25, 150, .1], cable: [3, 1, 0, 0], wifi: [8, 12, 60, .2], 'poor wifi': [15, 30, 180, .15], 'internet relay': [35, 10, 0, 0], 'relay + wifi': [40, 25, 120, .15], 'one hiccup / min': [8, 6, 900, 1 / 60], 'bunches of 200': [8, 5, 0, 0, 200]}; // base, spread, length and number a second of the pauses of the radio, sends only every so many ms
function run(q, {ticks = 1, ms = MIN * 60e3, frame = 16.7, events = [], trace} = {}) {
  T = 1000; seed = 7; const old = N.PROTOCOL < 4; if (old) ticks = 2; let ws; class WS { constructor() { ws = this; this.readyState = 1; } send(s) { const m = JSON.parse(s); if (m.t === 'c') up(m.c); } close() {} }
  const net = new N.Net(), line = () => { let until = 0, last = 0, next = T; return () => { while (q[3] && next < T) { if (next > T - 5000) until = Math.max(until, next + q[2] * (.5 + rnd())); next += -Math.log(1 - rnd()) / q[3] * 1000; } let t = T + q[0] + rnd() ** 2 * q[1]; if (q[4]) t = Math.ceil(t / q[4]) * q[4]; return last = Math.max(last, until, t); }; }, down = line(), upl = line(), D = [], U = [];
  const up = c => U.push([upl(), c]); net.connect('x', {WebSocket: WS}).catch(() => {}); ws.onopen(); const say = m => ws.onmessage({data: JSON.stringify(m)}); let speed = 1, state = {t: 'state', phase: 'playing', speed: 1, paused: null, waiting: [], players: []};
  say({t: 'welcome', v: ticks === 1 ? 4 : 3, id: 'a', token: 'x', name: 'a', server: '', rooms: [], seq: 0}); say({t: 'match', settings: {seed: 1, slots: [{kind: 'human'}, {kind: 'human'}]}, team: 0, slot: 0, side: 0, turn: 0, running: false, ticks}); say(state);
  let drag = 1, uneven = [], held = 0, turn = 0, nextTurn = T, queue = [], tick = 0, acc = 0, last = T, nextFrame = T + 3, k = 0, nextOrder = T + 5000, sentAt = new Map(), res = [], holds = [], stepAt = T, paused = false, blocked = 0; const t0 = T, ev = [...events], pace = [], slow = [];
  while (T < t0 + ms) {
    T = Math.max(T, Math.min(nextFrame, paused ? 1 / 0 : nextTurn, D[0]?.[0] > T || !blocked ? D[0]?.[0] ?? 1 / 0 : 1 / 0, U[0]?.[0] ?? 1 / 0));
    while (ev[0] && T - t0 >= ev[0][0]) { const [, w, v] = ev.shift(); if (w === 'block') { blocked = T + v; nextFrame = Math.max(nextFrame, blocked); } else if (w === 'net') q = v; else if (w === 'stall') nextTurn = T + v; else if (w === 'drag') drag = v; else { if (w === 'speed') speed = v; if (w === 'pause') { paused = v; if (!v) nextTurn = T; } state = {...state, speed, paused: paused ? {id: 'b'} : null}; D.push([down(), JSON.stringify(state)]); } }
    while (U[0] && U[0][0] <= T) queue.push(...U.shift()[1]);
    while (!paused && nextTurn <= T) { D.push([down(), queue.length ? JSON.stringify([turn, queue.map(c => [0, c])]) : String(turn)]); queue = []; turn++; nextTurn += 50 * ticks / speed * drag; }
    if (blocked && T >= blocked) blocked = 0; if (!blocked) while (D[0] && D[0][0] <= T) ws.onmessage({data: D.shift()[1]});
    if (T >= nextFrame && !blocked) {
      acc += Math.min(1200, T - last) / 1000 * net.speedNow * net.pace(tick); last = T; nextFrame = T + frame * (.9 + .2 * rnd());
      while (acc >= .05) { if (!net.ready(tick)) { if (T - t0 > 24e3 && T - t0 < 40e3) held++; acc = .0499; break; } for (const [, c] of net.take(tick)) if (sentAt.has(c.n)) { res.push(T - sentAt.get(c.n)); if (trace) slow.push([Math.round((T - t0) / 1000), Math.round(res.at(-1))]); sentAt.delete(c.n); } tick++; acc -= .05; const h = T - stepAt - 50 / speed; if (T - t0 > 24e3 && T - t0 < 40e3) uneven.push(T - stepAt); if (h > frame * 1.25 && T - t0 > 5000) holds.push(h); stepAt = T; } acc = Math.min(acc, .3);
      if (T >= nextOrder && !paused) { nextOrder = T + (trace ? 100 : 180 + rnd() * 250); sentAt.set(++k, T); net.send({k: 'mark', n: k}); net.flushNow?.(); }
    }
    flush();
  }
  net.close(); res.sort((a, b) => a - b); const p = f => Math.round(res[Math.floor(res.length * f)]), n = (a, b) => (holds.filter(h => h > a && h <= b).length / ms * 60e3).toFixed(1); run.held = held * frame / 160; run.uneven = uneven.sort((a, b) => a - b); return trace ? slow : `middle ${String(p(.5)).padStart(4)} ms, slow ones ${String(p(.95)).padStart(4)} ms · holds a minute: 20-60 ms ${n(20, 60).padStart(5)}, 60-150 ms ${n(60, 150).padStart(5)}, longer ${n(150, 1e9).padStart(4)}`;
}
// Net sends orders in a microtask: here they have to go at once
let jobs = []; globalThis.queueMicrotask = f => jobs.push(f); const flush = () => { for (const f of jobs.splice(0)) f(); };
for (const [name, q] of Object.entries(NETS).filter(q => !process.env.ONLY || q[0].includes(process.env.ONLY))) for (const ticks of N.PROTOCOL < 4 ? [2] : [1, 2]) console.log(`${name.padEnd(17)}${ticks === 1 ? ' 50' : '100'} ms turns  ${run(q, {ticks})}`);
for (const f of [33, 60]) console.log(`wifi, ${Math.round(1000 / f)} pictures a second  ${run(NETS.wifi, {frame: f})}`);
for (const s of [.5, 2, 4]) console.log(`wifi, speed ${s}  ${run(NETS.wifi, {events: [[10, 'speed', s]]})}`);
const W = NETS.wifi, C = [8, 4, 0, 0], cases = {'pause of 20 s at 20': [C, [[20e3, 'pause', true], [40e3, 'pause', false]]], 'program busy for 2 s at 20': [C, [[20e3, 'block', 2000]]], 'server late by 0.4 s at 20': [C, [[20e3, 'stall', 400]]], 'speed 2 at 20, 1 at 30': [C, [[20e3, 'speed', 2], [30e3, 'speed', 1]]], 'line 8 -> 80 ms at 20, back at 40': [C, [[20e3, 'net', [80, 4, 0, 0]], [40e3, 'net', C]]]};
for (const [name, [q, events]] of Object.entries(cases)) { const l = run(q, {ms: 70e3, events, trace: true}), at = new Map(); for (const [s, d] of l) at.set(s, Math.max(at.get(s) || 0, d)); console.log(`${name}: slowest order in each second  ${[...at].filter(q => q[0] >= 17).map(q => q[0] + ':' + q[1]).join(' ')}`); }
// a slow computer in the match makes the turns of everybody come slower: does the picture stay smooth then?
for (const [name, q] of [['cable', NETS.cable], ['wifi', NETS.wifi]]) for (const d of [1, 1.15, 1.3, 2]) { run(q, {ms: 45e3, frame: 8, events: [[20e3, 'drag', d], [40e3, 'drag', 1]], trace: true}); const u = run.uneven, m = u.reduce((a, b) => a + b, 0) / u.length; console.log(`${name}, turns ${d} times as long: a step every ${m.toFixed(0)} ms, spread ${Math.sqrt(u.reduce((a, b) => a + (b - m) ** 2, 0) / u.length).toFixed(1)} ms, longest ${u.at(-1).toFixed(0)}, picture stands still ${run.held.toFixed(1)} % of the time`); }
process.exit(0);
