// Network client for multiplayer matches: no drawing, no game rules. Runs in the browser and in Node (tests).
// How it works together with the simulation: see MULTIPLAYER.md and server/README.md. All names and chat lines come from other people: show them with textContent, never as HTML.
// WIRE is said in the greeting and stays 1, so that old servers let us in. PROTOCOL: what both sides can do (net.proto: what the server can); 2 = saved matches, 3 = invite links, 4 = turns of one step (50 ms) instead of TURN_TICKS
export const WIRE = 1, PROTOCOL = 6, OLD_SERVER = 'The server needs an update to save and resume matches', PORT = 27500, TURN_TICKS = 2, HASH_TICKS = 20;
export class NetError extends Error { constructor(code, text, more) { super(text); this.name = 'NetError'; this.code = code; Object.assign(this, more); } }

// 'myserver' · '100.64.1.2' · 'myserver.tail1234.ts.net:27500' · '[fd7a::1]:27500' · 'ws://…' · 'wss://…' -> a WebSocket address
export function parseAddress(s) {
  const bad = () => { throw new NetError('address', 'That is not a server address. Examples: myserver, 100.64.1.2, myserver.tail1234.ts.net:27500'); };
  s = String(s ?? '').trim(); if (!s || s.length > 300 || /\s/.test(s)) bad(); const full = /^(wss?|https?):\/\//i.exec(s); if (!full && s.includes('://')) bad();
  if (!full && /^[0-9a-f:]+$/i.test(s) && s.split(':').length > 2) s = `[${s}]`; let u; try { u = new URL(full ? s.replace(/^http/i, 'ws') : 'ws://' + s); } catch { bad(); }
  if (!u.hostname || u.username || u.password || (!full && (u.pathname !== '/' || u.search))) bad(); u.hash = '';
  if (!full && !/:\d+$/.test(s)) u.port = PORT; return u.href;
}
// the link that the host copies: 'https://name:10000/j/CODE' -> {address, code}, or null
// from the browser it comes as 'strategicdestruction://j/name:10000/CODE' (jh: a server without https)
export function parseInvite(s) { s = String(s ?? '').trim().replace(/^strategicdestruction:\/\/(jh?)\/([^\/]+)\/([\w-]+)\/?$/i, (_, k, h, c) => `${k.toLowerCase() === 'jh' ? 'http' : 'https'}://${h}/j/${c}`); const m = /^(https?):\/\/([^\/\s?#@]{1,200})\/j\/([\w-]{10,60})\/?$/i.exec(s); return m && {address: `${m[1].toLowerCase() === 'https' ? 'wss' : 'ws'}://${m[2]}/`, code: m[3]}; }
// '3v3', '1v3', '2v2v2', 'ffa 5' -> how many players each side has
export function parseLayout(s) { const f = /^\s*ffa\s*(\d+)\s*$/i.exec(s), l = f ? Array(Math.min(12, +f[1])).fill(1) : String(s).split(/v/i).map(Number); return l.length >= 2 && l.every(n => Number.isInteger(n) && n > 0) && l.reduce((a, b) => a + b, 0) <= 12 ? l : null; }
// the teams of the simulation, in order: the places that a human or an AI has
export const matchTeams = settings => settings.slots.map((s, slot) => ({...s, slot})).filter(s => s.kind === 'human' || s.kind === 'ai').map((s, team) => ({...s, team}));

// the simulation of a network match, built the same way on every computer. k: {Sim, DIFFICULTY, startPlaces}. The world must be loaded with {teams: match.teams.length}
export function matchSim(k, world, {settings: s, teams}) {
  const at = k.startPlaces(world, teams); return new k.Sim(world, teams.map((t, i) => ({faction: t.faction, name: t.name || `Computer ${i + 1}`, side: t.side, start: at[i], bonus: t.kind === 'ai' ? k.DIFFICULTY[t.difficulty]?.bonus ?? 1 : 1})), {mode: s.mode, seed: s.seed, unitCap: s.unitCap, friendlyFire: s.friendlyFire});
}

export class Net {
  #on = new Map(); #ws = null; #WS = null; #url = ''; #opts = {}; #gen = 0; #tries = 0; #retryT = null; #tick = null; #quiet = 0; #out = []; #flushing = false; #sent = []; #seq = 0; #turns = new Map(); #recv = 0; #done = 0; #told = 0; #toldAt = 0; #hashes = []; #loaded = false; #isOut = false; #won; #first = null; #chatN = 0; #downAt = 0;
  constructor() { this.#reset(); }
  #reset() { this.state = 'closed'; this.id = null; this.token = null; this.server = ''; this.rooms = []; this.room = null; this.match = null; this.play = null; this.rtt = null; this.players = []; this.name = ''; this.proto = 1; this.drift = false; }
  // ---------- events ----------
  on(ev, fn) { let l = this.#on.get(ev); if (!l) this.#on.set(ev, l = new Set()); l.add(fn); return () => l.delete(fn); }
  off(ev, fn) { this.#on.get(ev)?.delete(fn); }
  #emit(ev, data) { for (const fn of [...(this.#on.get(ev) || [])]) try { fn(data); } catch (e) { console.error(e); } }
  // ---------- connection ----------
  // opts: {name, password, version (of the game), session (net.session of an earlier run, to come back into a match), WebSocket}. Resolves when the server has let us in, rejects with a NetError {code, message}.
  connect(url, opts = {}) {
    this.close(); this.#opts = {...opts}; this.#tries = 0; this.token = opts.session?.token || null; this.name = opts.name || '';
    return new Promise((ok, no) => { try { this.#url = parseAddress(url); this.#WS = opts.WebSocket || globalThis.WebSocket; if (!this.#WS) throw new NetError('websocket', 'This program has no WebSocket'); } catch (e) { no(e); return; } this.#first = {ok, no}; this.#open(); });
  }
  get session() { return this.token ? {url: this.#url, token: this.token, id: this.id} : null; } // keep it (it lets anyone take your place) to come back after a restart of the game
  get online() { return this.state === 'online'; }
  get isHost() { return !!this.room && this.room.host === this.id; }
  get slot() { return this.room?.clients.find(c => c.id === this.id)?.slot ?? null; }
  get speedNow() { return this.play?.speed ?? 1; }
  get canSave() { return this.proto >= 2; }
  get canInvite() { return this.proto >= 3; }
  askInvite() { return this.#raw({t: 'invite'}); } // the answer is an 'invite' event with the link
  get paused() { return !!this.play?.paused; }
  #set(state, more = {}) { this.state = state; if (state !== 'online') this.#anew(); this.#emit('connection', {state, ...more}); }
  #open() {
    const gen = ++this.#gen; let ws; this.#set(this.#first ? 'connecting' : 'reconnecting', {attempt: this.#tries}); if (gen !== this.#gen) return;
    try { ws = new this.#WS(this.#url); } catch { this.#fail(new NetError('address', 'This address cannot be opened from here')); return; }
    this.#ws = ws; this.#quiet = 0; this.#pings = []; const mine = () => gen === this.#gen;
    ws.onopen = () => { if (mine()) ws.send(JSON.stringify({t: 'hello', v: WIRE, p: PROTOCOL, version: this.#opts.version, name: this.#opts.name, password: this.#opts.password, invite: this.#opts.invite, resume: this.token || undefined, seed: this.match?.settings.seed, have: this.#recv})); };
    ws.onmessage = e => { if (mine()) { this.#quiet = 0; let m; try { m = JSON.parse(e.data); } catch { return; } this.#take(m); } };
    ws.onclose = () => { if (mine()) this.#lost(); }; ws.onerror = () => {};
    clearInterval(this.#tick); this.#tick = setInterval(() => this.#beat(), 1000); this.#tick.unref?.();
  }
  // Counts seconds in which nothing came. It counts its own calls and not the clock, so a long block of the program (loading a map) is not taken for a lost connection.
  #n = 0; #from = 0; coming = 0; // coming 1..100: the running match is on its way to us
  #beat() {
    if (++this.#quiet > (this.state === 'online' ? 14 : 9)) { this.#drop(); this.#lost(); return; } if (this.state !== 'online') return;
    if (++this.#n % 2 === 0) this.#raw({t: 'ping', c: performance.now(), rtt: this.rtt ?? undefined}); this.#progress(true);
  }
  #drop() { this.#gen++; const ws = this.#ws; this.#ws = null; clearInterval(this.#tick); clearTimeout(this.#retryT); if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; ws.onerror = () => {}; try { ws.close(); } catch { /* was never open */ } } }
  #lost() {
    this.#drop(); if (this.#first) { this.#fail(new NetError('unreachable', 'No answer from the server. Is the address right, is the server running, and is Tailscale on?')); return; }
    this.#downAt ||= performance.now(); if (performance.now() - this.#downAt > 10 * 60e3) { this.#fail(new NetError('unreachable', 'The connection is lost')); return; }
    const wait = Math.min(5000, 300 * 2 ** this.#tries) * (.75 + Math.random() / 2); this.#tries++; this.#set('reconnecting', {attempt: this.#tries, wait}); this.#retryT = setTimeout(() => this.#open(), wait);
  }
  #fail(e) { this.#drop(); const f = this.#first; this.#first = null; this.#set('closed', {code: e.code, text: e.message}); if (f) f.no(e); else this.#emit('error', {code: e.code, text: e.message, fatal: true}); }
  close() { this.#drop(); const was = this.state !== 'closed', f = this.#first; this.#first = null; this.#endMatch(); this.#sent = []; this.#seq = 0; this.#chatN = 0; this.#downAt = 0; this.#reset(); f?.no(new NetError('closed', 'Closed')); if (was) this.#emit('connection', {state: 'closed', code: 'closed'}); }
  #raw(m) { if (this.state !== 'online' || this.#ws?.readyState !== 1) return false; this.#ws.send(JSON.stringify(m)); return true; }
  #endMatch() { this.match = null; this.#per = TURN_TICKS; this.#key = ''; this.#keep = 30; this.#anew(); this.cushion = 0; this.play = null; this.#turns.clear(); this.#recv = this.#done = this.#told = 0; this.#hashes = []; this.#from = 0; this.drift = false; this.#out = []; this.#loaded = this.#isOut = false; this.#won = undefined; }
  // ---------- messages from the server ----------
  #take(m) {
    if (typeof m === 'number') { this.#turn(m, null); return; } if (Array.isArray(m)) { this.#turn(m[0], m[1]); return; }
    switch (m.t) {
      case 'welcome': {
        this.id = m.id; this.token = m.token; this.name = m.name; this.server = m.server; this.proto = m.v || 1; this.invited = m.invited ?? null; this.rooms = m.rooms; this.#tries = 0; this.#downAt = 0; const lost = !m.resumed && this.room; if (!m.resumed) { this.#seq = 0; this.#sent = []; } else { if (m.seq > this.#seq) this.#seq = m.seq; this.#ack(m.seq); } this.#set('online', {id: m.id, server: m.server, resumed: m.resumed}); const f = this.#first; this.#first = null;
        for (const p of this.#sent) this.#ws?.send(p.s); if (lost) { this.room = null; this.#endMatch(); this.#emit('left', {reason: 'gone'}); } this.#emit('rooms', this.rooms); f?.ok(this); if (this.match) { if (this.#loaded) this.#raw({t: 'loaded'}); if (this.#isOut) this.#raw({t: 'out'}); if (this.#won !== undefined) this.#raw({t: 'over', winner: this.#won}); } this.#told = 0; break;
      }
      case 'rooms': this.rooms = m.rooms; this.#emit('rooms', m.rooms); break;
      case 'joined': this.coming = 0; this.room = m.room; if (this.match && (m.room.phase === 'lobby' || m.room.phase === 'countdown')) this.#endMatch(); this.#emit('joined', m.room); this.#emit('room', m.room); for (const l of m.log) this.#chat(l); break;
      case 'room': { const was = this.room?.phase; this.room = m.room; if (m.room.phase === 'lobby' && was === 'ended') this.#endMatch(); this.#emit('room', m.room); break; }
      case 'left': this.coming = 0; this.room = null; this.#chatN = 0; this.#endMatch(); this.#emit('left', {reason: m.reason}); break;
      case 'chat': this.#chat(m); break;
      case 'invite': { const u = new URL(this.#url); this.#emit('invite', {url: `${m.base || `${u.protocol === 'wss:' ? 'https' : 'http'}://${u.host}`}/j/${m.code}`, open: !!m.base || u.protocol === 'wss:'}); break; }
      case 'count': this.#emit('countdown', {seconds: m.s}); break;
      case 'match': { const drift = this.drift && this.match?.settings.seed === m.settings.seed; this.#endMatch(); this.coming = 0; this.drift = drift; this.#per = m.ticks === 1 ? 1 : TURN_TICKS; this.#recv = this.#done = this.#told = m.settings.save ? m.settings.save.tick / this.#per : 0; this.match = {settings: m.settings, team: m.team, slot: m.slot, side: m.side, spectator: m.team === null, turn: Math.floor(m.turn * this.#per / TURN_TICKS), running: m.running, teams: matchTeams(m.settings)}; this.#emit('match', this.match); break; }
      case 'ask': this.#emit('ask', {id: m.id, name: m.name}); break; case 'givepic': this.#emit('givepic', m); break; case 'pic': this.coming = Math.max(1, Math.round((m.i + 1) / m.n * 100)); this.#emit('pic', m); this.#emit('room', this.room); break;
      case 'want': this.#emit('want', {from: m.from, to: m.to}); break; // the server asks the host for parts of a save
      case 'sd': this.#emit('savedata', m); break;
      case 'state': { const {t, ...s} = m, key = [s.speed, !!s.paused, !!s.waiting?.length, s.phase].join(); this.play = s; if (key !== this.#key) { this.#key = key; this.#anew(); } this.#emit('state', s); break; }
      case 'hist': { if (m.from > this.#recv) { this.#drop(); this.#lost(); break; } for (const [n, c] of m.c) if (n >= this.#recv && n >= this.#from) this.#turns.set(n, c); this.#recv = Math.max(this.#recv, m.to); this.#anew(); this.#emit('turns', this.#recv); break; }
      case 'lat': this.players = m.l.map(([id, rtt, behind]) => ({id, rtt, behind})); this.#emit('latency', {rtt: this.rtt, players: this.players}); break;
      case 'pong': { const r = performance.now() - m.c; const P = this.#pings; P.push(r); if (P.length > 5) P.shift(); this.rtt = Math.round([...P].sort((a, b) => a - b)[P.length - 1 >> 1]); this.#ack(m.s); break; }
      case 'desync': if (m.ids.includes(this.id)) this.drift = true; this.#emit('desync', {tick: m.tick, ids: m.ids, sure: m.sure, me: m.ids.includes(this.id)}); break;
      case 'over': this.#emit('over', {winner: m.winner, reason: m.reason, turns: m.turns, seconds: m.seconds}); break;
      case 'bye': break; // the server stops or restarts: we try to come back
      case 'error': if (m.fatal) this.#fail(new NetError(m.code, m.text, {need: m.need})); else this.#emit('error', {code: m.code, text: m.text, action: m.re, fatal: false}); break;
    }
  }
  #chat(l) { if (l.n <= this.#chatN) return; this.#chatN = l.n; this.#emit('chat', {from: l.from || null, name: l.name || '', text: l.text, to: l.to, system: !!l.system, at: l.at, me: l.from === this.id}); }
  #turn(n, c) { if (n < this.#recv) return; if (n > this.#recv) { this.#drop(); this.#lost(); return; } if (c && n >= this.#from) this.#turns.set(n, c); this.#recv++; this.#arrived(n, performance.now()); this.#emit('turns', this.#recv); }
  // ---------- how much to keep in hand ----------
  // Every turn has an ideal time, one turn length after the one before. #late: how far behind that the turns of the last 20 seconds came (a bunch after a pause of the radio counts once).
  // The match plays so far behind the ideal times that ordinary unevenness is covered, and all but the worst pause in 20 seconds nearly so: one rare hiccup is one short hold, not lasting delay.
  cushion = 0; #per = TURN_TICKS; #key = ''; #late = []; #t0 = 0; #n0 = -1; #cameAt = 0; #aim = 0; #aimAt = 0; #keep = 30; #at = null; #ranAt = 0; #frame = 16; #pings = []; #rate = 1; #marks = [];
  #anew() { if (this.#late.length) this.#keep = this.cushion; this.#late = []; this.#n0 = -1; this.#at = null; this.#aimAt = 0; this.#rate = 1; this.#marks = []; } // the clock of the match has moved (pause, speed, break): the ideal times start again
  #ideal(n) { return this.#t0 + (n - this.#n0) * this.#per * 50 / Math.max(.05, this.speedNow * this.#rate); }
  // The server makes the turns come slower while a computer in the match cannot keep up. Then everybody plays evenly at that speed and does not run and stand still in turns
  #measure(n, now) {
    const M = this.#marks; if (M.length && now - M.at(-1)[1] < 500) return; M.push([n, now]); if (M.length > 9) M.shift(); if (M.length < 5) return;
    const turn = this.#per * 50 / Math.max(.05, this.speedNow), of = (a, b) => (b[0] - a[0]) * turn / (b[1] - a[1]), h = M.length >> 1, a = of(M[0], M[h]), b = of(M[h], M.at(-1)), all = of(M[0], M.at(-1)); let r = this.#rate;
    if (Math.max(a, b) < .95) { if (Math.abs(a - b) < .12) r = Math.max(.2, all); } else if (b > .96 && (a > .96 || b > r + .05)) r = 1; if (r === 1 ? this.#rate === 1 : Math.abs(r - this.#rate) < .02) return;
    this.#keep = this.cushion; this.#late = []; this.#at = null; this.#aimAt = 0; this.#n0 = n; this.#t0 = now; this.#rate = r;
  }
  #arrived(n, now) {
    const gap = now - this.#cameAt, L = this.#late, turn = this.#per * 50 / Math.max(.05, this.speedNow); this.#cameAt = now; if (this.#ranAt && now - this.#ranAt > 250) return; // this program was busy (loading a map) or hidden: that says nothing about the connection
    if (this.#n0 < 0) { this.#n0 = n; this.#t0 = now; } else this.#measure(n, now); const late = now - this.#ideal(n), l = L.at(-1); if (l && now - l[0] < Math.min(25, turn / 2)) { l[1] = Math.max(l[1], late); return; } if (l && gap < turn / 2 && late < l[1]) return; L.push([now, late]);
    if (now < this.#aimAt) return; this.#aimAt = now + (L.length < 40 ? 0 : 400); let k = 0; while (L[k][0] < now - 20e3) k++; if (k) L.splice(0, k); this.#better(now);
    const s = L.map(q => q[1]).sort((a, b) => b - a), mid = s[s.length >> 1], want = Math.max(s[Math.floor(s.length * .03)], s.length > 1 ? s[1] - 25 : 0) - mid;
    this.cushion = Math.min(400, L[0][0] > now - 3e3 && L.length < 60 ? Math.max(want, this.#keep) : want) + 4; this.#aim = mid + this.cushion;
  }
  // The line has become shorter (another access point, a download has ended): when every turn of the last 2.5 seconds came earlier than the usual one before, the old times say nothing any more
  #better(now) { const L = this.#late; let i = L.length, top = -1 / 0; while (i > 0 && L[i - 1][0] > now - 2500) top = Math.max(top, L[--i][1]); if (i < 20 || L.length - i < 20) return; const old = L.slice(0, i).map(q => q[1]).sort((a, b) => a - b); if (top < old[i >> 1] - 10 && top < old[Math.floor(i * .2)]) { L.splice(0, i); this.#keep = 0; } }
  #played(n, now) { if (this.#n0 < 0) return; const x = now - this.#ideal(n); this.#at = this.#at === null || Math.abs(x - this.#at) > 45 ? x : this.#at + (x - this.#at) * .2; }
  #ack(s) { while (this.#sent.length && this.#sent[0].n <= s) this.#sent.shift(); }
  // ---------- lobby. What is not allowed comes back as an 'error' event {code, text, action} ----------
  listRooms() { return this.#raw({t: 'rooms'}); }
  createRoom({name, settings, options, save, access, pw} = {}) { return this.#raw({t: 'create', name, settings, options, save, ...(this.proto >= 6 && {access: access || 'hidden', pw})}); } // access: 'public' everybody finds it, 'locked' with a password, 'hidden' only with an invite
  setAccess(access, pw) { return this.proto >= 6 && this.#raw({t: 'access', access, pw}); } // host
  sendPart(i, d) { return this.#raw({t: 'part', i, d}); }
  haveSave(ok, from = 0) { return this.#raw({t: 'have', ok, from}); }
  joinRoom(id, {watch = false, pw} = {}) { return this.#raw({t: 'join', id, watch, pw}); }
  leaveRoom() { return this.#raw({t: 'leave'}); }
  chat(text, to = 'all') { return this.#raw({t: 'chat', text, to}); }
  setMe(set) { return this.#raw({t: 'me', set}); } // {name, faction, side, color, start}
  takeSlot(i) { return this.#raw({t: 'take', i}); }
  watch() { return this.#raw({t: 'watch'}); }
  setReady(on = true) { return this.#raw({t: 'ready', on}); }
  setSettings(set) { return this.#raw({t: 'set', set}); } // host: {map, mapSize, mode, friendlyFire, unitCap, reveal}
  setOptions(set) { return this.#raw({t: 'options', set}); } // host: {onLeave: 'ai' | 'resign', leaveLevel, waitLimit, spectators, pauses, pauseLimit}
  setLayout(l) { const sides = typeof l === 'string' ? parseLayout(l) : l; return !!sides && this.#raw({t: 'layout', sides}); } // host: '2v2', '1v3', 'ffa 4', [2, 2]
  setSlotCount(n) { return this.#raw({t: 'slots', n}); }
  setSlot(i, set) { return this.#raw({t: 'slot', i, set}); } // host: {kind: 'ai' | 'open' | 'closed', difficulty, name, faction, side, color, start}
  movePlayer(id, slot) { return this.#raw({t: 'move', id, slot}); }
  kick(id) { return this.#raw({t: 'kick', id}); }
  giveHost(id) { return this.#raw({t: 'host', id}); }
  // ---------- into a running match ----------
  get choosing() { return !!this.room && (this.room.phase === 'playing' || this.room.phase === 'loading') && !this.match && !this.coming; } // in the room of a running match, no place chosen yet
  claim(i) { return this.#go('claim', i); } // take over from a computer player
  share(i) { return this.#raw({t: 'share', i}); } // ask a player to command together: they get an 'ask' event and call answer()
  look() { return this.#go('look'); }
  #go(t, i) { this.coming = 1; return this.#raw({t, i}); }
  answer(id, ok) { return this.#raw({t: 'answer', id, ok}); }
  sendPic(m) { return this.#raw({t: 'pic', ...m}); } noPic(id) { return this.#raw({t: 'nopic', id}); } get backlog() { return this.#ws?.bufferedAmount || 0; }
  fallen(l) { return this.proto >= 5 && this.#raw({t: 'fallen', l}); } // host: teams that are out, nobody can take them over
  start() { return this.#raw({t: 'start'}); }
  cancelStart() { return this.#raw({t: 'cancel'}); }
  endMatch() { return this.#raw({t: 'end'}); }
  backToLobby() { return this.#raw({t: 'lobby'}); }
  // ---------- match ----------
  loading(pct) { return this.#raw({t: 'loading', pct: Math.max(0, Math.min(100, Math.round(pct)))}); }
  loaded() { this.#loaded = true; return this.#raw({t: 'loaded'}); }
  // a command for the own team. It comes back through take() on every computer at the same tick, so do not run it here
  send(c) { if (!this.match || this.match.spectator || this.#out.length + this.#sent.length > 5000) return false; this.#out.push(c); if (!this.#flushing) { this.#flushing = true; queueMicrotask(() => { this.#flushing = false; this.#flush(); }); } return true; }
  #flush() { while (this.#out.length) { const l = []; let size = 0; while (this.#out.length && l.length < 200) { const s = JSON.stringify(this.#out[0]); if (s === undefined || s.length > 88e3) { this.#out.shift(); continue; } if (l.length && size + s.length > 48e3) break; size += s.length; l.push(s); this.#out.shift(); } if (!l.length) return; const n = ++this.#seq, s = `{"t":"c","s":${n},"c":[${l.join()}]}`; this.#sent.push({n, s}); if (this.state === 'online' && this.#ws?.readyState === 1) this.#ws.send(s); } }
  ready(tick) { return Math.floor(tick / this.#per) < this.#recv; } // may the step from `tick` to tick + 1 be made?
  behind(tick) { return Math.max(0, this.#recv * this.#per - tick); } // steps that are waiting to be made
  // the commands to run before the step from `tick`: [[team, c], ...]
  take(tick) { if (tick % this.#per) return []; const n = tick / this.#per, c = this.#turns.get(n); if (n >= this.#recv) return []; this.#played(n, performance.now()); if (c) this.#turns.delete(n); this.#done = Math.max(this.#done, n + 1); this.#progress(); return c || []; }
  hash(tick, h) { this.#hashes.push([tick, h >>> 0]); if (this.#hashes.length > 1900) this.#progress(true); }
  #progress(force = false) { if (!this.match || (this.#done === this.#told && !this.#hashes.length)) return; const now = performance.now(); if (!force && now - this.#toldAt < 400) return; if (this.#raw({t: 'p', n: this.#done, h: this.#hashes.length ? this.#hashes : undefined})) { this.#told = this.#done; this.#toldAt = now; this.#hashes = []; } }
  // this computer starts from a picture of the match taken at tick n * TURN_TICKS, after the orders of that turn: everything up to and with them is already in it
  skip(n) { n *= TURN_TICKS / this.#per; this.#from = n + 1; for (const k of [...this.#turns.keys()]) if (k <= n) this.#turns.delete(k); this.#done = Math.max(this.#done, n); }
  saveMatch(name) { return this.canSave && this.#raw({t: 'save', name}); } // host: everybody takes the picture at the same tick and gets a 'save' event
  snap(c, sim, ais) { this.#emit('save', {id: c.id, name: c.name, auto: !!c.auto, sim, ais}); }
  // how fast to run: 1 = normal match speed, a few percent more or less to keep the reserve right, far more after a break. Multiply it with speedNow
  pace(tick) { const p = this.#pace(tick); return p > 1.2 || p === 1 && this.#at === null ? p : p * this.#rate; }
  #pace(tick) {
    const now = performance.now(), b = this.behind(tick) / Math.max(1, this.speedNow); this.#frame += (Math.min(60, now - this.#ranAt) - this.#frame) * .05; this.#ranAt = now; if (b > 60) return 50; if (this.#at === null || !this.#aimAt) return b > 6 ? 1 + (b - 5) * .06 : 1;
    const e = this.#at - this.#aim - this.#frame / 2; return e > 60 ? Math.min(1.2, 1.07 + (e - 60) * .001) + Math.max(0, e - 250) * .0012 : Math.max(e < -120 ? .85 : .93, 1 + e / 900); // e: ms too far behind; steps are made at the next picture, half a picture late on average
  }
  pause(on = !this.paused) { return this.#raw({t: 'pause', on}); }
  speed(x) { return this.#raw({t: 'speed', x}); }
  resign() { return this.#raw({t: 'resign'}); }
  out() { if (this.#isOut) return; this.#isOut = true; this.#raw({t: 'out'}); } // the own team is defeated: nobody waits for us any more
  over(winner) { if (this.#won !== undefined) return; this.#progress(true); this.#won = winner; this.#raw({t: 'over', winner}); } // winner: side, or -1
  resync() { return this.#raw({t: 'resync'}); } // after a 'desync' for us: the server sends 'match' and the whole match again
}

// One step of a network match, the same on every computer: orders, computer players, simulation, hash. Returns false when the next turn has not come yet.
// ais: array of AI players, sorted by team (it is changed here when a computer player takes over). k: {AI, STEP} from play_ai.js and play_sim.js
export function stepNet(net, sim, ais, k) {
  const t = sim.tick; if (sim.over || !net.ready(t)) return false;
  for (const [team, c] of net.take(t)) {
    if (c.k === 'save') { if (team === -1) net.snap(c, sim, ais); continue; }
    control(sim, ais, k, team, c);
  }
  for (const a of ais) a.update(k.STEP); sim.step(k.STEP);
  if (sim.tick % HASH_TICKS === 0) { const l = sim.sums?.at(-1); net.hash(sim.tick, l && l[0] === sim.tick ? l[1] : sim.stateHash()); }
  const me = net.match?.team; if (me != null && sim.teams[me] && !sim.teams[me].alive) net.out();
  if (sim.over) { const w = sim.over.winner; net.over(sim.over.side ?? (w < 0 ? -1 : sim.teams[w]?.side ?? net.match?.teams[w]?.side ?? -1)); } return true;
}
function control(sim, ais, k, team, c) { // who plays a team, or an order for it
  const i = ais.findIndex(a => a.team === team);
  if (c.k === 'ai') { if (i < 0) { ais.push(makeAI(k, sim, team, c.difficulty)); ais.sort((a, b) => a.team - b.team); } }
  else if (c.k === 'human') { if (i >= 0) ais.splice(i, 1); sim.careful?.delete(team); if (sim.teams[team]) sim.teams[team].cpu = false; }
  else if (c.k === 'resign') resignTeam(sim, team); else sim.cmd(team, c);
}
// level stays with the computer player: a saved match needs it to make the same one again
export function makeAI(k, sim, team, level) { const a = new k.AI(sim, team, level); a.level = level; return a; }
export const matchAIs = (k, sim, teams) => teams.filter(t => t.kind === 'ai').map(t => makeAI(k, sim, t.team, t.difficulty));
// A saved state into a freshly made simulation. k: {AI, thaw, kit}, save: {tick, hash, ais}. seats: the teams of a match that goes on from a save, where other people or computers may sit now. Returns the computer players
export function resumeSim(k, sim, raw, save, teams, seats) {
  const ais = save.ais.map(([team, level]) => makeAI(k, sim, team, level)); k.thaw(raw, sim, ais, k.kit); if (sim.tick !== save.tick || sim.stateHash() !== save.hash) throw new Error('This save is damaged or comes from another version of the game');
  teams.forEach(t => { sim.teams[t.team].name = t.name || `Computer ${t.team + 1}`; }); if (!seats) return ais;
  for (const t of teams) { const a = ais.find(q => q.team === t.team); if (t.kind === 'human' || (a && a.level !== t.difficulty)) control(sim, ais, k, t.team, {k: 'human'}); if (t.kind === 'ai') control(sim, ais, k, t.team, {k: 'ai', difficulty: t.difficulty}); } return ais;
}
function resignTeam(sim, team) { if (typeof sim.resign === 'function') { sim.resign(team); return; } if (!sim.teams[team]?.alive) return; for (const e of [...sim.list]) if (e.alive && e.team === team && (sim.mode !== 'commander' || e.def.commander)) sim.kill(e, false, true); }
