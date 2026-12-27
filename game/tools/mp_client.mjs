// one player of a network match without a picture (see mp_e2e.sh and mp_ui.py). env: URL, WHO=host|guest, TICKS, DROP (tick at which the connection is cut), VERSION, SPEED, SUMS (file for the hashes)
import {createRequire} from 'node:module'; import path from 'node:path'; import {pathToFileURL} from 'node:url';
const {S, A, D, W, E, M, seedRandom, tmp} = T, N = await import(pathToFileURL(path.join(tmp, 'play_net.js')).href), who = process.env.WHO, WS = createRequire(process.env.WSDIR + '/')('ws'), TICKS = +process.env.TICKS, log = s => console.log(who, s), sleep = ms => new Promise(r => setTimeout(r, ms));
let lastWs; class Sock extends WS { constructor(u) { super(u); lastWs = this; } }
const net = new N.Net(); let bad = 0; net.on('desync', d => { bad++; log('DESYNC ' + JSON.stringify(d)); }); net.on('error', e => log('error ' + JSON.stringify(e))); let cuts = 0; net.on('connection', c => { if (c.state === 'reconnecting' && c.attempt === 1) cuts++; });
await net.connect(process.env.URL, {name: who, password: 'geheim', version: process.env.VERSION || 'test', WebSocket: Sock});
const wait = async (f, n = 100) => { for (let i = 0; i < n * 10; i++) { if (f()) return; await sleep(100); } throw new Error(who + ' waits for ' + f); };
if (who === 'host') {
  net.createRoom({name: 'test', settings: {map: 'greenvale', unitCap: 150}}); await wait(() => net.room); net.setLayout('2v2'); await wait(() => net.room.clients.length === 2); await sleep(300);
  const s = net.room.settings.slots; s.forEach((q, i) => { if (q.kind === 'open') net.setSlot(i, {kind: 'ai', difficulty: 'hard'}); }); await sleep(500); net.setReady(true); await wait(() => net.room.clients.every(c => c.ready || c.id === net.room.host)); net.speed(+process.env.SPEED || 4); net.start();
} else { await wait(() => net.rooms.length); net.joinRoom(net.rooms[0].id); await wait(() => net.room); await sleep(1500); net.setReady(true); }
await wait(() => net.match); const m = net.match, set = m.settings; log(`match: team ${m.team}, teams ${m.teams.map(t => t.kind + ':' + t.faction + ':side' + t.side).join(' ')}`);
const {startPlaces} = await import(pathToFileURL(path.join(tmp, 'map_starts.js')).href), w = W.loadWorld(set.map, M, {size: set.mapSize, teams: m.teams.length}).world, sim = N.matchSim({Sim: S.Sim, DIFFICULTY: A.DIFFICULTY, startPlaces}, w, m);
seedRandom(who === 'host' ? 1 : 999); // the two computers differ in everything that must not matter
const ais = m.teams.filter(t => t.kind === 'ai').map(t => new A.AI(sim, t.team, t.difficulty)); net.loaded(); await wait(() => net.play); net.speed(+process.env.SPEED || 4);
const me = m.team; let sent = 0, taken = 0; const t0 = Date.now();
while (sim.tick < TICKS && !sim.over && Date.now() - t0 < (+process.env.LIMIT || 200) * 1e3) {
  if (!N.stepNet(net, sim, ais, {AI: A.AI, STEP: S.STEP})) { await sleep(4); continue; } sim.events = []; if (sim.tick % 60 === 0) await sleep(0);
  if (sim.tick === +process.env.DROP) { log('cuts its connection at tick ' + sim.tick); lastWs.terminate(); }
  if (sim.tick % 40 === (who === 'host' ? 3 : 17)) { // orders of a player
    const c = sim.list.find(e => e.team === me && e.def.commander), L = sim.list.filter(e => e.team === me && e.def.kind === 'unit'); if (!c) continue; const r = () => (Math.random() - .5) * 160;
    const id = ['solar_panel', 'bot_lab_t1', 'metal_storage', 'cannon_turret'][sent % 4], p = sim.canPlace(me, id, c.x + r(), c.z + r(), 0); if (p.ok && sent % 3) net.send({k: 'order', ids: [c.id], o: {type: 'build', id, x: p.x, z: p.z, yaw: 0}, queue: true}); else net.send({k: 'order', ids: L.map(e => e.id), o: {type: 'move', x: c.x + r(), z: c.z + r()}}); sent++;
  }
}
if (process.env.SUMS) (await import('node:fs')).writeFileSync(process.env.SUMS, JSON.stringify(sim.sums)); await sleep(1500); log(`end: tick ${sim.tick}, ${sim.list.length} things, orders sent ${sent}, commands in the match ${sim.cmds?.length}, cuts ${cuts}, desyncs ${bad}, hash ${sim.stateHash().toString(16)}, ${((Date.now() - t0) / 1000).toFixed(0)} s`); net.close(); process.exit(bad || sim.tick < TICKS ? 1 : 0);
