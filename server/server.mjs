#!/usr/bin/env node
// Strategic Destruction multiplayer server. Start: node server.mjs   Settings: see README.md
import http from 'node:http'; import {randomBytes, createHash, timingSafeEqual} from 'node:crypto'; import {WebSocketServer} from 'ws';
import {WIRE, PROTOCOL, cleanSave, Refusal, Bucket, int, isObj, text, cleanVersion, patchSettings, patchOptions, tailscaleAddresses} from './rules.mjs'; import {Room} from './room.mjs';
const E = process.env, num = (v, d, a, b) => { const n = v === undefined || v === '' ? d : +v; if (!Number.isFinite(n) || n < a || n > b) { console.error(`A setting has a wrong value: expected a number from ${a} to ${b}`); process.exit(2); } return n; };
const cfg = {port: num(E.PORT, 27500, 0, 65535), host: E.HOST || '', name: text(E.SERVER_NAME || 'Strategic Destruction server', 40), password: E.SERVER_PASSWORD || '', game: cleanVersion(E.GAME_VERSION || ''), maxRooms: num(E.MAX_ROOMS, 30, 1, 1000), maxClients: num(E.MAX_CLIENTS, 200, 1, 5000), perAddress: num(E.MAX_PER_ADDRESS, 40, 1, 5000), maxSpeed: num(E.MAX_SPEED, 4, 1, 256), countdown: num(E.COUNTDOWN, 3, 0, 30), autoSave: num(E.AUTOSAVE, 300, 0, 36000), saveMemory: num(E.SAVE_MEMORY_MB, 96, 0, 4096) * 1e6};
const MAX_MESSAGE = 96 * 1024, HELLO_MS = 10e3, SILENT_MS = 40e3, KEEP_MS = 60e3, started = Date.now(), log = s => console.log(`${new Date().toISOString().slice(0, 19)} ${s}`), sha = s => createHash('sha256').update(s).digest(), secret = cfg.password && sha(cfg.password), same = pw => !secret || (typeof pw === 'string' && timingSafeEqual(sha(pw), secret));
const sessions = new Map(), rooms = new Map(), sockets = new Set(), perIp = new Map(), wrong = new Map(); let listT = null;

const hub = {cfg, log, close(r) { r.stop(); rooms.delete(r.id); for (const c of [...r.clients.values()]) { c.room = null; c.send({t: 'left', reason: 'closed'}); c.enter(); } r.clients.clear(); log(`room ${r.id}: closed`); hub.listChanged(); }, listChanged() { listT ??= setTimeout(() => { listT = null; const s = JSON.stringify({t: 'rooms', rooms: list()}); for (const c of sessions.values()) if (!c.room) c.raw(s); }, 300); }};
const list = () => [...rooms.values()].map(r => r.brief());

// One player, for as long as the server remembers them. The connection (ws) may change underneath.
class Client {
  constructor(name, version) { this.id = 'p' + randomBytes(5).toString('hex'); this.token = randomBytes(24).toString('base64url'); this.key = this.id; this.name = this.wish = name; this.version = version; this.ws = null; this.room = null; this.offAt = 0; this.rtt = null; this.seq = 0; this.msgB = new Bucket(60, 600); this.byteB = new Bucket(48e3, 2e6); this.credit = 0; /* bytes of a save that the server has asked for: they do not count as too much */ this.chatB = new Bucket(1, 6); this.roomB = new Bucket(.2, 5); this.enter(); }
  enter() { this.ready = false; this.loaded = false; this.pct = 0; this.sent = 0; this.ack = 0; this.stream = false; this.fresh = false; }
  raw(s) { if (this.ws?.readyState === 1) this.ws.send(s); }
  send(m) { this.raw(JSON.stringify(m)); }
}
const refuse = (ws, code, msg, more) => { if (ws.readyState === 1) { ws.send(JSON.stringify({t: 'error', code, text: msg, fatal: true, ...more})); ws.close(4000, code); } setTimeout(() => ws.terminate(), 2000).unref(); };

function hello(ws, m, ip) {
  const w = wrong.get(ip); if (w && w.n >= 6 && Date.now() < w.until) return refuse(ws, 'blocked', 'Too many wrong passwords. Try again in a minute');
  if (m.v !== WIRE) return refuse(ws, 'protocol', 'The game and the server do not fit together. Update both', {need: WIRE});
  const old = typeof m.resume === 'string' ? sessions.get(m.resume) : null;
  if (!old && !same(m.password)) { const q = wrong.get(ip); wrong.set(ip, {n: (q && Date.now() < q.until ? q.n : 0) + 1, until: Date.now() + 60e3}); return refuse(ws, 'password', m.password ? 'The password is wrong' : 'This server needs a password'); }
  const version = cleanVersion(m.version); if (cfg.game && version !== cfg.game) return refuse(ws, 'version', `This server plays version ${cfg.game}, you have ${version || '?'}`, {need: cfg.game});
  let c = old; if (old) { if (old.version !== version) return refuse(ws, 'version', 'The game was updated since. Join again', {need: old.version}); if (old.ws) { const o = old.ws; old.ws = null; o.client = null; refuse(o, 'replaced', 'You connected from somewhere else'); } }
  else { if (sessions.size >= cfg.maxClients) return refuse(ws, 'full', 'The server is full'); c = new Client(text(m.name, 24) || 'Player', version); sessions.set(c.token, c); }
  c.ws = ws; ws.client = c; c.offAt = 0; c.send({t: 'welcome', v: PROTOCOL, id: c.id, token: c.token, name: c.name, server: cfg.name, resumed: !!old, seq: c.seq, rooms: list()});
  const M = c.room?.match; if (M) { if (m.seed === M.settings.seed && int(m.have, M.base, M.turn) && (M.full || m.have > M.turn - 6000)) c.sent = m.have; else { c.sent = M.base; c.fresh = true; } } if (c.room) c.room.resumed(c); log(`${c.id} ${old ? 'came back' : 'connected'} (${sockets.size} connections)`);
}
function message(c, m) {
  if (m.t === 'ping') { if (typeof m.rtt === 'number' && m.rtt >= 0 && m.rtt < 60e3) c.rtt = Math.round(m.rtt); c.send({t: 'pong', c: typeof m.c === 'number' ? m.c : 0, s: c.seq}); return; }
  if (m.t === 'rooms') { c.send({t: 'rooms', rooms: list()}); return; }
  if (m.t === 'create' || m.t === 'join') {
    if (c.room) throw new Refusal('phase', 'Leave the room first'); if (!c.roomB.take()) throw new Refusal('rate', 'One moment');
    if (m.t === 'join') { const r = typeof m.id === 'string' ? rooms.get(m.id) : null; if (!r) throw new Refusal('gone', 'That room is gone'); r.join(c, m.watch === true); return; }
    if (rooms.size >= cfg.maxRooms) throw new Refusal('full', 'There are too many rooms on this server'); let id; do id = randomBytes(3).toString('hex'); while (rooms.has(id));
    const S = m.save === undefined ? null : cleanSave(m.save); if (S && [...rooms.values()].reduce((a, r) => a + (r.save?.info.size || 0), S.save.size) > cfg.saveMemory) throw new Refusal('full', 'The server has no room for another saved match right now');
    const r = new Room(hub, id, c, text(m.name, 40) || `${c.name}'s match`, S); if (S) { /* map, rules and teams come from the save */ } else if (m.settings !== undefined) patchSettings(r.settings, m.settings); if (m.options !== undefined) patchOptions(r.options, m.options); rooms.set(id, r); log(`room ${id}: opened`); r.join(c, false); return;
  }
  if (!c.room) { if (m.t === 'leave' || m.t === 'p' || m.t === 'c') return; throw new Refusal('phase', 'You are not in a room'); }
  if (m.t === 'leave') { c.room.leave(c); return; } c.room.action(c, m);
}
function connection(ws, req) {
  const peer = req.socket.remoteAddress || '', fwd = /^(::1|(::ffff:)?127\.)/.test(peer) && req.headers['x-forwarded-for'], ip = (typeof fwd === 'string' ? fwd.split(',').pop().trim().slice(0, 45) : '') || peer; // "tailscale serve" on this machine tells who is calling
  if (sockets.size >= cfg.maxClients + 20 || (perIp.get(ip) || 0) >= cfg.perAddress) { refuse(ws, 'full', 'Too many connections'); return; }
  sockets.add(ws); perIp.set(ip, (perIp.get(ip) || 0) + 1); ws.seen = Date.now(); const T = setTimeout(() => { if (!ws.client) refuse(ws, 'hello', 'No greeting'); }, HELLO_MS);
  ws.on('pong', () => { ws.seen = Date.now(); }); ws.on('error', () => {});
  ws.on('message', (data, binary) => {
    ws.seen = Date.now(); if (ws.readyState !== 1) return; const c = ws.client; let m = null;
    if (c && !(c.msgB.take() && (data.length > 1000 && c.credit >= data.length ? (c.credit -= data.length, true) : c.byteB.take(data.length)))) { log(`${c.id} sent too much, disconnected`); ws.terminate(); return; }
    try { if (!binary) m = JSON.parse(data.toString()); } catch { /* not JSON */ }
    if (!isObj(m) || typeof m.t !== 'string') { refuse(ws, 'forged', 'Broken message'); return; }
    if (!c) { if (ws.greeted) return; ws.greeted = true; if (m.t === 'hello') hello(ws, m, ip); else refuse(ws, 'hello', 'No greeting'); return; }
    try { message(c, m); } catch (e) { if (e instanceof Refusal) c.send({t: 'error', code: e.code, text: e.message, re: m.t.slice(0, 16)}); else { log(`error in "${m.t.slice(0, 16)}": ${e.stack}`); c.send({t: 'error', code: 'server', text: 'Something went wrong on the server', re: m.t.slice(0, 16)}); } }
  });
  ws.on('close', () => { clearTimeout(T); sockets.delete(ws); const n = perIp.get(ip) - 1; if (n > 0) perIp.set(ip, n); else perIp.delete(ip); const c = ws.client; if (!c || c.ws !== ws) return; c.ws = null; c.offAt = performance.now(); c.rtt = null; c.room?.dropped(c); });
}

function web(req, res) {
  const head = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-type': 'application/json; charset=utf-8'}, end = (n, o) => { res.writeHead(n, head); res.end(req.method === 'HEAD' ? undefined : JSON.stringify(o)); }, path = (req.url || '').split('?')[0]; // nothing from the address goes into the log
  if (req.method === 'OPTIONS') { res.writeHead(204, head); res.end(); return; } if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, {error: 'GET only'});
  if (path === '/health') return end(200, {ok: true, game: 'strategic-destruction', name: cfg.name, protocol: PROTOCOL, version: cfg.game || null, password: !!secret, rooms: rooms.size, players: [...sessions.values()].filter(c => c.ws).length, uptime: Math.round((Date.now() - started) / 1000), memory: Math.round(process.memoryUsage().rss / 1e6)});
  if (path === '/rooms') { const a = req.headers.authorization || ''; return same(a.replace(/^Bearer /, '')) ? end(200, {rooms: list()}) : end(401, {error: 'password needed'}); }
  end(404, {error: 'not found'});
}
// ---------- where to listen: this machine and its Tailscale address, never the open internet unless HOST says so ----------
const wss = new WebSocketServer({noServer: true, maxPayload: MAX_MESSAGE, perMessageDeflate: false, clientTracking: false}), servers = new Map();
const show = h => h.includes(':') ? `[${h}]` : h;
let port = cfg.port;
function listen(h, must) {
  if (servers.has(h)) return Promise.resolve(); const s = http.createServer({maxHeaderSize: 8192, requestTimeout: 10e3, headersTimeout: 10e3}, web); servers.set(h, s); s.maxConnections = cfg.maxClients * 2 + 50;
  s.on('upgrade', (req, sock, head) => { sock.on('error', () => {}); wss.handleUpgrade(req, sock, head, ws => connection(ws, req)); }); s.on('clientError', (e, sock) => sock.destroy());
  return new Promise(ok => { s.on('error', e => { servers.delete(h); log(`cannot listen on ${show(h)}:${port}: ${e.code}`); if (must) process.exit(1); ok(); }); s.listen(port, h, () => { port = s.address().port; log(`listening on ws://${show(h)}:${port}`); ok(); }); });
}
let warned = false;
async function addresses() { const l = tailscaleAddresses(); for (const a of l) await listen(a, false); if (!l.length && !warned) { warned = true; log('No Tailscale address found on this machine. Only programs on this machine itself can connect for now.'); log('Start Tailscale (sudo tailscale up) and the server will notice, or set HOST to the address to use.'); } }

setInterval(() => {
  const now = Date.now(), mono = performance.now(); for (const ws of sockets) { if (now - ws.seen > SILENT_MS) ws.terminate(); else if (now - (ws.asked || 0) > 10e3) { ws.asked = now; try { ws.ping(); } catch { /* closing */ } } }
  for (const c of sessions.values()) if (!c.ws && !c.room && mono - c.offAt > KEEP_MS) sessions.delete(c.token);
  for (const r of [...rooms.values()]) try { r.second(mono); } catch (e) { log(`error in room ${r.id}: ${e.stack}`); hub.close(r); }
  for (const [ip, w] of wrong) if (now > w.until) wrong.delete(ip);
}, 1000);
setInterval(() => { for (const r of rooms.values()) r.latency(); }, 3000);
const bye = () => { log('stopping'); for (const c of sessions.values()) c.send({t: 'bye'}); for (const ws of sockets) ws.close(1012, 'restart'); for (const s of servers.values()) s.close(); setTimeout(() => process.exit(0), 400); };
process.on('SIGTERM', bye); process.on('SIGINT', bye);
if (cfg.host) await Promise.all(cfg.host.split(',').map(h => listen(h.trim(), true))); else { await listen('127.0.0.1', true); await addresses(); setInterval(addresses, 10e3); }
log(`"${cfg.name}" is ready${secret ? ', password needed' : ''}`);
