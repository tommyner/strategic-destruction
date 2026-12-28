// one player of mp_late.sh. host: 2 against 2 with three computers; join: comes later, takes over from a computer player, crashes, comes back by name only; pal: comes later, commands together with the host, leaves again
import {createRequire} from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import {pathToFileURL} from 'node:url';
const {S, A, D, W, E, M, tmp} = T, imp = f => import(pathToFileURL(path.join(tmp, f)).href), N = await imp('play_net.js'), NS = await imp('play_netsave.js'), PS = await imp('play_save.js'), {startPlaces} = await imp('map_starts.js'), {Field} = await imp('play_path.js');
const WS = createRequire(process.env.WSDIR + '/')('ws'), who = process.env.WHO, OUT = process.env.OUT, log = s => console.log(who, s), sleep = ms => new Promise(r => setTimeout(r, ms)), wait = async (f, what, n = 120) => { for (let i = 0; i < n * 20; i++) { if (f()) return; await sleep(50); } throw new Error(`${who} waits for ${what}`); };
const kit = {ids: Object.keys(E.DEFS), getDef: D.getDef, classes: {Field}}, k = {AI: A.AI, STEP: S.STEP, thaw: PS.thaw, kit}, END = 9000; let bad = 0; const ok = (c, t) => { log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const memory = () => { const I = new Map(), B = new Map(); return {I, list: async () => [...I.values()].sort((a, b) => b.when - a.when), put: async (i, b) => { I.set(i.id, i); B.set(i.id, b); }, get: async id => B.get(id), info: async id => I.get(id), remove: async id => { I.delete(id); B.delete(id); }}; };
let net, share, store, desyncs = 0, sim, ais, sent = 0, m, lastWs; class Sock extends WS { constructor(u) { super(u); lastWs = this; } }
const connect = async () => { store = memory(); net = new N.Net(); share = new NS.SaveShare(net, store); net.on('desync', d => { desyncs++; log('DESYNC ' + JSON.stringify(d)); }); net.on('error', e => log('error ' + JSON.stringify(e))); net.on('ask', q => { log('asked by ' + q.name); net.answer(q.id, true); }); await net.connect(process.env.URL, {name: who, password: 'geheim', version: 'late', WebSocket: Sock}); };
async function begin() {
  const t0 = Date.now(); m = net.match; const s = m.settings, pic = await share.forMatch(m), w = W.loadWorld(s.map, M, {size: s.mapSize, teams: m.teams.length}).world; sim = N.matchSim({Sim: S.Sim, DIFFICULTY: A.DIFFICULTY, startPlaces}, w, m);
  if (pic) { ais = N.resumeSim(k, sim, pic.raw, pic.save, m.teams, !pic.skip); if (pic.skip) net.skip(sim.tick / 2); } else ais = N.matchAIs(k, sim, m.teams); const mine = sim;
  net.on('save', c => { if (c.sim !== mine || store.I.has(c.id)) return; const raw = PS.freeze(c.sim, c.ais, kit); share.keep(NS.describe(m, c.sim, c.ais, {id: c.id, name: 'auto', auto: c.auto, mapName: s.map}), raw); }); net.loaded(); log(`begins at tick ${sim.tick} of ${m.turn * 2 / (m.ticks === 1 ? 1 : 1)}, team ${m.team}, ${Date.now() - t0} ms`); return pic;
}
async function play(until) {
  while (!sim.over && !until()) { if (!N.stepNet(net, sim, ais, k)) { await sleep(3); continue; } sim.events = []; if (sim.tick % 40 === 0) { await sleep(0); if (net.isHost) net.fallen(sim.teams.filter(t => !t.alive).map(t => t.i)); }
    if (net.match?.team != null && sim.tick % 60 === (who === 'host' ? 3 : who === 'join' ? 23 : 43) && net.behind(sim.tick) < 40) { const c = sim.list.find(e => e.team === m.team && e.def.commander && e.alive), r = () => (Math.random() - .5) * 160; if (c) { sent++; net.send({k: 'group', ids: [c.id], type: 'move', x: c.x + r(), z: c.z + r()}); } } }
}
const mineNow = () => net.play?.players.find(p => p.id === net.id)?.state, sums = () => fs.writeFileSync(`${OUT}/${who}`, JSON.stringify([sim.tick, sim.stateHash()]));
if (who === 'host') {
  await connect(); net.createRoom({name: 'late', settings: {map: 'greenvale', mapSize: 'large', unitCap: 100, mode: 'annihilation'}}); await wait(() => net.room, 'room'); net.setLayout([2, 2]); await sleep(300); net.room.settings.slots.forEach((q, i) => { if (q.kind === 'open') net.setSlot(i, {kind: 'ai', difficulty: 'normal'}); }); await sleep(300); net.start(); await wait(() => net.match, 'match'); await begin(); await wait(() => net.play?.phase === 'playing', 'start');
  net.speed(8); await play(() => { if (sim.tick === 4000) net.speed(1); return sim.tick >= END; }); sums(); ok(sent > 10, `${sent} orders`);
} else {
  await wait(() => { try { return +fs.readFileSync(OUT + '/go', 'utf8') >= 1; } catch { return false; } }, 'the start', 200); await connect(); await wait(() => net.rooms[0]?.phase === 'playing', 'the running match'); if (who === 'pal') await sleep(9000);
  const t0 = Date.now(); net.joinRoom(net.rooms[0].id); await wait(() => net.room, 'room'); ok(net.choosing && !net.match, 'in the room, may choose: ' + JSON.stringify(net.room.late));
  if (who === 'join') net.claim(net.room.late.find(q => q.can === 'claim').slot); else net.share(net.room.late.find(q => q.can === 'share').slot);
  await wait(() => net.match, 'match'); const pic = await begin(); ok(!!pic, 'got a picture instead of the whole match'); await play(() => mineNow() === 'active'); ok(mineNow() === 'active', `in the match ${((Date.now() - t0) / 1000).toFixed(1)} s after the click`); const n0 = sent; await play(() => sent > n0 + 6); if (who === 'pal') ok(m.team === 0, 'same team as the host');
  if (who === 'join') { // crash: a new program that knows nothing but the name
    lastWs.terminate(); net.close(); await sleep(1500); await connect(); const t1 = Date.now(); net.joinRoom(net.rooms[0].id); await wait(() => net.match, 'my place'); ok(net.match.team === 1, 'the same place again, only by the name'); await begin(); await play(() => mineNow() === 'active'); ok(mineNow() === 'active', `back after ${((Date.now() - t1) / 1000).toFixed(1)} s`); net.speed(8); await play(() => sim.tick >= END); sums();
  } else { net.leaveRoom(); await sleep(500); }
}
ok(!desyncs, 'no desync'); net.close(); log(bad ? 'FAILED' : 'DONE'); process.exit(bad);
