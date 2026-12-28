#!/usr/bin/env node
// Strategic Destruction multiplayer server. Start: node server.mjs   Settings: see README.md
import http from 'node:http'; import fs from 'node:fs'; import {randomBytes, createHash, createHmac, timingSafeEqual} from 'node:crypto'; import {WebSocketServer} from 'ws';
import {WIRE, PROTOCOL, ACCESS, rude, setWords, cleanSave, Refusal, Bucket, int, isObj, text, cleanVersion, patchSettings, patchOptions, tailscaleAddresses} from './rules.mjs'; import {Room} from './room.mjs';
const E = process.env, num = (v, d, a, b) => { const n = v === undefined || v === '' ? d : +v; if (!Number.isFinite(n) || n < a || n > b) { console.error(`A setting has a wrong value: expected a number from ${a} to ${b}`); process.exit(2); } return n; };
const cfg = {port: num(E.PORT, 27500, 0, 65535), host: E.HOST || '', name: text(E.SERVER_NAME || 'Strategic Destruction server', 40), password: E.SERVER_PASSWORD || '', game: cleanVersion(E.GAME_VERSION || ''), maxRooms: num(E.MAX_ROOMS, 30, 1, 1000), maxClients: num(E.MAX_CLIENTS, 200, 1, 5000), open: E.OPEN === '1', movedTo: /^wss:\/\/[\w.:-]+\/?$/.test(E.MOVED_TO || '') ? E.MOVED_TO : '', histMax: E.OPEN === '1' ? 24e6 : 128e6, roomsPer: num(E.ROOMS_PER_ADDRESS, E.OPEN === '1' ? 3 : 1000, 1, 1000), perAddress: num(E.MAX_PER_ADDRESS, E.OPEN === '1' ? 12 : 40, 1, 5000), maxSpeed: num(E.MAX_SPEED, 4, 1, 256), countdown: num(E.COUNTDOWN, 3, 0, 30), autoSave: num(E.AUTOSAVE, 300, 0, 36000), saveMemory: num(E.SAVE_MEMORY_MB, 96, 0, 4096) * 1e6, pub: /^https?:\/\/[\w.:[\]-]+$/.test(E.PUBLIC_URL || '') ? E.PUBLIC_URL : '', file: E.INSTALLER || new URL('./download/Strategic-Destruction-Setup.exe', import.meta.url).pathname};
const MAX_MESSAGE = 96 * 1024, HELLO_MS = 10e3, SILENT_MS = 40e3, KEEP_MS = 60e3, started = Date.now(), log = s => console.log(`${new Date().toISOString().slice(0, 19)} ${s}`), sha = s => createHash('sha256').update(s).digest(), secret = cfg.password && sha(cfg.password), banned = new Map((E.BANNED || '').split(',').map(s => s.trim()).filter(Boolean).map(ip => [ip, Infinity])), same = pw => !secret || (typeof pw === 'string' && timingSafeEqual(sha(pw), secret));
const sessions = new Map(), rooms = new Map(), sockets = new Set(), perIp = new Map(), wrong = new Map(); let listT = null; setWords((E.BAD_WORDS || '').split(','));
if (cfg.open && !cfg.password) { console.error('OPEN=1 needs a SERVER_PASSWORD too: it is the key of the owner'); process.exit(2); }
// a wrong password, of the server or of a game: six in a minute, then a pause
const tooMany = ip => { const w = wrong.get(ip); return !!w && w.n >= 6 && Date.now() < w.until; }, missed = ip => { const q = wrong.get(ip); wrong.set(ip, {n: (q && Date.now() < q.until ? q.n : 0) + 1, until: Date.now() + 60e3}); };

// ---------- invites: a link that lets somebody in without the password and leads to one room. The server keeps no list: the code says which room and until when, and a signature proves it ----------
const DAY = 864e5, inviteKey = createHash('sha256').update('invite ' + (cfg.password || randomBytes(32).toString('hex'))).digest(), sign = s => createHmac('sha256', inviteKey).update(s).digest('base64url').slice(0, 16);
const makeInvite = id => { const s = id + (Math.floor(Date.now() / DAY) + 7).toString(36); return s + sign(s); }; // good for a week, and only as long as the password stays the same
const readInvite = v => { const m = typeof v === 'string' && /^(([0-9a-f]{6})([0-9a-z]{3}))([\w-]{16})$/.exec(v); return m && timingSafeEqual(Buffer.from(m[4]), Buffer.from(sign(m[1]))) && parseInt(m[3], 36) >= Math.floor(Date.now() / DAY) ? m[2] : null; };

const hub = {cfg, log, close(r) { r.stop(); rooms.delete(r.id); for (const c of [...r.clients.values()]) { c.room = null; c.send({t: 'left', reason: 'closed'}); c.enter(); } r.clients.clear(); log(`room ${r.id}: closed`); hub.listChanged(); }, listChanged() { listT ??= setTimeout(() => { listT = null; const s = JSON.stringify({t: 'rooms', rooms: list()}), all = JSON.stringify({t: 'rooms', rooms: list({admin: true})}); for (const c of sessions.values()) if (!c.room) c.raw(c.admin ? all : s); }, 300); }};
const list = c => [...rooms.values()].filter(r => r.access !== 'hidden' || c?.admin || c && c.inv === r.id).map(r => r.brief()); // hidden games: only for the owner of the server and for whoever was invited

// One player, for as long as the server remembers them. The connection (ws) may change underneath.
class Client {
  constructor(name, version) { this.ip = ''; this.admin = false; this.inv = null; this.id = 'p' + randomBytes(5).toString('hex'); this.token = randomBytes(24).toString('base64url'); this.key = this.id; this.name = this.wish = name; this.version = version; this.ws = null; this.room = null; this.offAt = 0; this.rtt = null; this.proto = 1; this.seq = 0; this.msgB = new Bucket(60, 600); this.byteB = new Bucket(48e3, 2e6); this.credit = 0; /* bytes of a save that the server has asked for: they do not count as too much */ this.chatB = new Bucket(1, 6); this.roomB = new Bucket(.2, 5); this.enter(); }
  enter() { this.ready = false; this.loaded = false; this.pct = 0; this.sent = 0; this.ack = 0; this.stream = false; this.fresh = false; this.choose = false; this.pic = null; this.asking = null; }
  raw(s) { if (this.ws?.readyState === 1) this.ws.send(s); }
  send(m) { this.raw(JSON.stringify(m)); }
}
const refuse = (ws, code, msg, more) => { if (ws.readyState === 1) { ws.send(JSON.stringify({t: 'error', code, text: msg, fatal: true, ...more})); ws.close(4000, code); } setTimeout(() => ws.terminate(), 2000).unref(); };

function hello(ws, m, ip) {
  if (cfg.movedTo) return refuse(ws, 'moved', 'The server has a new address', {url: cfg.movedTo}); if (banned.has(ip) && Date.now() < banned.get(ip)) return refuse(ws, 'banned', 'You cannot use this server');
  if (tooMany(ip)) return refuse(ws, 'blocked', 'Too many wrong passwords. Try again in a minute');
  if (m.v !== WIRE) return refuse(ws, 'protocol', 'The game and the server do not fit together. Update both', {need: WIRE});
  const old = typeof m.resume === 'string' ? sessions.get(m.resume) : null;
  const guest = !old && m.invite !== undefined ? readInvite(m.invite) : null;
  const admin = !old && !!secret && typeof m.password === 'string' && same(m.password), walkIn = cfg.open && !m.password && m.invite === undefined; // an open server lets everybody in; its password makes you the owner
  if (!old && !guest && !admin && !walkIn && !(!secret && same(m.password))) { missed(ip); return m.invite !== undefined ? refuse(ws, 'invite', 'This invite does not work any more. Ask for a new link') : refuse(ws, 'password', m.password ? 'The password is wrong' : 'This server needs a password'); }
  const version = cleanVersion(m.version); if (cfg.game && version !== cfg.game) return refuse(ws, 'version', `This server plays version ${cfg.game}, you have ${version || '?'}`, {need: cfg.game});
  let c = old; if (old) { if (old.version !== version) return refuse(ws, 'version', 'The game was updated since. Join again', {need: old.version}); if (old.ws) { const o = old.ws; old.ws = null; o.client = null; refuse(o, 'replaced', 'You connected from somewhere else'); } }
  else { if (sessions.size >= cfg.maxClients) return refuse(ws, 'full', 'The server is full'); const nm = text(m.name, 24); c = new Client(nm && !(cfg.open && rude(nm)) ? nm : 'Player', version); c.admin = admin; sessions.set(c.token, c); }
  c.proto = int(m.p, 1, 1000) ? m.p : 1; if (c.room?.match?.ticks === 1 && c.proto < 4) return refuse(ws, 'version', 'Update the game to come back into this match');
  c.ws = ws; ws.client = c; c.offAt = 0; c.ip = ip; if (guest) c.inv = guest; c.send({t: 'welcome', v: PROTOCOL, id: c.id, token: c.token, name: c.name, server: cfg.name, resumed: !!old, seq: c.seq, rooms: list(c), open: cfg.open, ...(c.admin && cfg.open && {admin: true}), ...(guest && {invited: rooms.has(guest) ? guest : ''})});
  const M = c.room?.match; if (M) { if (m.seed === M.settings.seed && int(m.have, M.base, M.turn) && (M.full || m.have > M.turn - M.keep)) c.sent = m.have; else { c.sent = M.base; c.fresh = true; } } if (c.room) c.room.resumed(c); log(`${c.id} ${old ? 'came back' : 'connected'} (${sockets.size} connections)`);
}
function message(c, m) {
  if (m.t === 'ping') { if (typeof m.rtt === 'number' && m.rtt >= 0 && m.rtt < 60e3) c.rtt = Math.round(m.rtt); c.send({t: 'pong', c: typeof m.c === 'number' ? m.c : 0, s: c.seq}); return; }
  if (m.t === 'rooms') { c.send({t: 'rooms', rooms: list(c)}); return; }
  if (m.t === 'ban') { // the owner: out, and not back in for a week (until the server restarts; for good: BANNED in .env)
    if (!c.admin) throw new Refusal('host', 'Only the owner of the server can do that'); const p = [...sessions.values()].find(q => q.id === m.id); if (!p || p === c || p.ip === c.ip) throw new Refusal('bad', 'That player is not here'); banned.set(p.ip, Date.now() + 7 * DAY); log(`${p.id} "${p.name}" banned: ${p.ip}`);
    for (const q of [...sessions.values()]) if (q.ip === p.ip && !q.admin) { const w = q.ws; q.room?.leave(q, 'kicked'); q.ws = null; sessions.delete(q.token); if (w) { w.client = null; refuse(w, 'banned', 'You were banned from this server'); } } return; }
  if (m.t === 'create' || m.t === 'join') {
    if (c.room) throw new Refusal('phase', 'Leave the room first'); if (!c.roomB.take()) throw new Refusal('rate', 'One moment');
    if (m.t === 'join') { const r = typeof m.id === 'string' ? rooms.get(m.id) : null; if (!r || r.access === 'hidden' && !c.admin && c.inv !== r.id) throw new Refusal('gone', 'That room is gone');
      if (r.access === 'locked' && !c.admin && c.inv !== r.id) { if (tooMany(c.ip)) throw new Refusal('blocked', 'Too many wrong passwords. Try again in a minute'); if (!r.opens(m.pw)) { if (m.pw) missed(c.ip); throw new Refusal('locked', m.pw ? 'The password of this game is wrong' : 'This game needs a password', {id: r.id}); } }
      r.join(c, m.watch === true); return; }
    if (rooms.size >= cfg.maxRooms) throw new Refusal('full', 'There are too many rooms on this server'); if (!c.admin && [...rooms.values()].filter(r => r.owner === c.ip).length >= cfg.roomsPer) throw new Refusal('full', 'You already have several games open here'); let id; do id = randomBytes(3).toString('hex'); while (rooms.has(id));
    const S = m.save === undefined ? null : cleanSave(m.save); if (S && [...rooms.values()].reduce((a, r) => a + (r.save?.info.size || 0), S.save.size) > cfg.saveMemory) throw new Refusal('full', 'The server has no room for another saved match right now');
    const r = new Room(hub, id, c, (q => q && !(cfg.open && rude(q)) ? q : `${c.name}'s match`)(text(m.name, 40)), S); r.owner = c.ip; if (m.access !== undefined) r.setAccess(m.access, m.pw); if (S) { /* map, rules and teams come from the save */ } else if (m.settings !== undefined) patchSettings(r.settings, m.settings); if (m.options !== undefined) patchOptions(r.options, m.options); rooms.set(id, r); log(`room ${id}: opened`); r.join(c, false); return;
  }
  if (!c.room) { if (m.t === 'leave' || m.t === 'p' || m.t === 'c') return; throw new Refusal('phase', 'You are not in a room'); }
  if (m.t === 'leave') { c.room.leave(c); return; } if (m.t === 'invite') { c.send({t: 'invite', code: makeInvite(c.room.id), base: cfg.pub}); return; } c.room.action(c, m);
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
    try { message(c, m); } catch (e) { if (e instanceof Refusal) c.send({t: 'error', code: e.code, text: e.message, ...e.more, re: m.t.slice(0, 16)}); else { log(`error in "${m.t.slice(0, 16)}": ${e.stack}`); c.send({t: 'error', code: 'server', text: 'Something went wrong on the server', re: m.t.slice(0, 16)}); } }
  });
  ws.on('close', () => { clearTimeout(T); sockets.delete(ws); const n = perIp.get(ip) - 1; if (n > 0) perIp.set(ip, n); else perIp.delete(ip); const c = ws.client; if (!c || c.ws !== ws) return; c.ws = null; c.offAt = performance.now(); c.rtt = null; c.room?.dropped(c); });
}

// ---------- the page behind an invite link: get the game, then paste the same link into it ----------
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); let loads = 0;
const installer = () => { try { const s = fs.statSync(cfg.file); return s.isFile() ? s.size : 0; } catch { return 0; } };
function invitePage(res, code, room, head) {
  const size = installer(), r = rooms.get(room), nonce = randomBytes(12).toString('base64'), v = r && /^[\d.]+/.exec(r.brief().version || '')?.[0];
  const body = room === null ? '<h1>This invite does not work any more</h1><p>Ask your friend for a new link.</p>' : `<h1>${r ? `Join “${esc(r.brief().name)}”` : 'You are invited'}</h1>${r ? '' : '<p>That game is over by now, but you can still get the game and join the next one.</p>'}
<ol><li><b>Get the game</b>${size ? `<br><a class="b" href="/get/${code}">Download for Windows</a><small>${Math.round(size / 1e6)} MB${v ? ` · your friend plays version ${esc(v)}` : ''}. If Windows warns about an unknown publisher: More info, then Run anyway.</small>` : `<small>Ask your friend for the file Strategic-Destruction-Setup.exe${v ? `, version ${esc(v)}` : ''}.</small>`}</li>
<li><b>Join</b><br><a class="b" id="o">Open in the game</a><small>Start the game once after you install it, then this button works. Or copy the link and paste it in the game under Multiplayer:</small><input id="l" readonly aria-label="Invite link"><button id="c" class="b">Copy</button></li></ol>`;
  res.writeHead(room === null ? 404 : 200, {...head, 'content-type': 'text/html; charset=utf-8', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'`});
  res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Strategic Destruction</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 50% 0,#5a2c12,#140b07 60%);color:#f2e4d8;font:17px/1.5 system-ui,sans-serif}main{max-width:620px;margin:24px;padding:28px 34px;background:#1c1512;border:3px solid #6d6660;border-radius:6px;box-shadow:0 12px 50px #000}h1{margin:0 0 12px;font-size:28px;color:#ffb066;overflow-wrap:anywhere}li{margin:18px 0}small{display:block;color:#cdb8a8;margin-top:6px}.b{display:inline-block;margin:8px 0 0;padding:11px 22px;border:0;border-radius:4px;background:#d8752a;color:#1a0d05;font:700 17px system-ui;text-decoration:none;cursor:pointer}.b:hover{background:#ff9a4a}input{width:100%;box-sizing:border-box;margin-top:8px;padding:10px;background:#0f0906;color:#ffe;border:1px solid #6d5140;border-radius:4px;font:15px monospace}</style><main><div style="letter-spacing:3px;color:#c8a88e;font-weight:700">STRATEGIC DESTRUCTION</div>${body}</main><script nonce="${nonce}">const l=document.getElementById('l'),c=document.getElementById('c');if(l){l.value=location.href;document.getElementById('o').href='strategicdestruction://j'+(location.protocol==='https:'?'':'h')+'/'+location.host+'/'+location.pathname.split('/')[2];l.onfocus=()=>l.select();c.onclick=async()=>{try{await navigator.clipboard.writeText(l.value)}catch{l.select();document.execCommand('copy')}c.textContent='Copied'}}</script></html>`);
}
function sendInstaller(req, res, head, end) {
  const size = installer(); if (!size) return end(404, {error: 'The game file is not on this server'}); if (loads >= 8) { res.setHeader('retry-after', '60'); return end(503, {error: 'Too many downloads right now. Try again in a minute'}); }
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''), a = m ? +m[1] : 0, b = m && m[2] ? Math.min(+m[2], size - 1) : size - 1; if (a > b) { res.writeHead(416, {'content-range': `bytes */${size}`}); res.end(); return; }
  res.writeHead(m ? 206 : 200, {'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="Strategic-Destruction-Setup.exe"', 'accept-ranges': 'bytes', 'content-length': b - a + 1, ...(m && {'content-range': `bytes ${a}-${b}/${size}`})}); if (req.method === 'HEAD') { res.end(); return; }
  loads++; const f = fs.createReadStream(cfg.file, {start: a, end: b}); let open = true; const stop = () => { if (open) { open = false; loads--; f.destroy(); } }; res.setTimeout(60e3, () => res.destroy()); f.on('error', () => res.destroy()); res.on('close', stop); f.pipe(res);
}
function web(req, res) {
  const head = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-type': 'application/json; charset=utf-8'}, end = (n, o) => { res.writeHead(n, head); res.end(req.method === 'HEAD' ? undefined : JSON.stringify(o)); }, path = (req.url || '').split('?')[0]; // nothing from the address goes into the log
  if (req.method === 'OPTIONS') { res.writeHead(204, head); res.end(); return; } if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, {error: 'GET only'});
  if (path === '/health') return end(200, {ok: true, game: 'strategic-destruction', name: cfg.name, protocol: PROTOCOL, version: cfg.game || null, password: !!secret && !cfg.open, open: cfg.open, rooms: rooms.size, players: [...sessions.values()].filter(c => c.ws).length, uptime: Math.round((Date.now() - started) / 1000), memory: Math.round(process.memoryUsage().rss / 1e6)});
  if (path === '/rooms') { const a = req.headers.authorization || ''; return cfg.open || same(a.replace(/^Bearer /, '')) ? end(200, {rooms: list()}) : end(401, {error: 'password needed'}); }
  const q = /^\/(j|get)\/([\w-]{1,60})$/.exec(path); if (q) { const room = readInvite(q[2]); if (q[1] === 'j') return invitePage(res, q[2], room, head); if (room === null) return end(403, {error: 'This invite does not work any more'}); return sendInstaller(req, res, head, end); }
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
  for (const [ip, t] of banned) if (now > t) banned.delete(ip);
  for (const [ip, w] of wrong) if (now > w.until) wrong.delete(ip);
}, 1000);
setInterval(() => { for (const r of rooms.values()) r.latency(); }, 3000);
const bye = () => { log('stopping'); for (const c of sessions.values()) c.send({t: 'bye'}); for (const ws of sockets) ws.close(1012, 'restart'); for (const s of servers.values()) s.close(); setTimeout(() => process.exit(0), 400); };
process.on('SIGTERM', bye); process.on('SIGINT', bye);
if (cfg.host) await Promise.all(cfg.host.split(',').map(h => listen(h.trim(), true))); else { await listen('127.0.0.1', true); await addresses(); setInterval(addresses, 10e3); }
log(`"${cfg.name}" is ready${cfg.open ? ', open to everybody' : secret ? ', password needed' : ''}${cfg.pub ? `, invites lead to ${cfg.pub}` : ''}${installer() ? ', the game can be downloaded with an invite' : ''}`);
