// One room: the lobby, then the match. The server never runs the simulation. It puts the commands in order, hands them out as numbered turns
// (50 ms of match time each, 100 ms when a game in the room is too old for that), keeps all of them so that anybody can catch up, and compares the hashes that the computers report.
import {randomInt, randomBytes, createHash, timingSafeEqual} from 'node:crypto';
import {ACCESS, rude, mild, SAVE_CHUNK, MAX_SLOTS, Refusal, Bucket, int, text, defaults, emptySlot, defaultOptions, patchSettings, patchOptions, cleanMe, cleanSlot, cleanCommand} from './rules.mjs';
export const STEP_MS = 50;
const COUNT = 3, LOAD_LIMIT = 180e3, LOBBY_GRACE = 20e3, EMPTY_LOBBY = 30e3, EMPTY_MATCH = 1200e3, PIC_AFTER = 1200, PIC_WAIT = 30e3, PIC_MAX = 260, MAX_CLIENTS = 24, HIST_MAX = 128e6, CHUNK = 128e3, HIGH_WATER = 1e6, PER_TURN = 200, WINDOW = 6, QUEUE_MAX = 3000;
const need = (ok, code, msg) => { if (!ok) throw new Refusal(code, msg); };

export class Room {
  constructor(hub, id, host, name, saved = null) {
    this.hub = hub; this.id = id; this.name = name; this.version = host.version; this.host = host.id; this.clients = new Map(); this.banned = new Set(); this.settings = defaults(); this.options = defaultOptions();
    this.phase = 'lobby'; this.match = null; this.log = []; this.chatN = 0; this.emptyAt = 0; this.timer = null; this.counter = null; this.dirty = false; this.save = null; this.access = 'public'; this.lock = null; this.owner = '';
    if (saved) { // a room for a saved match: the places are its teams. A seat of a person waits for them (was: their name), the computer keeps its own and those of players who are already out
      const {save, settings} = saved; this.settings = settings; this.save = {info: save, parts: [], asked: 0, total: Math.ceil(save.size / SAVE_CHUNK), data: null, out: 0}; settings.save = save;
      settings.slots = save.teams.map((t, i) => { const ai = t.ai || !t.alive; return {kind: ai ? 'ai' : 'open', name: ai ? t.name || `Computer ${i + 1}` : '', faction: t.faction, side: t.side, color: t.color, start: t.start, was: t.name, ...(ai && {difficulty: t.ai || 'normal'})}; });
    }
  }
  // who gets in: public = everybody sees it and may come, locked = everybody sees it, a password opens it, hidden = only with an invite
  setAccess(a, pw) { need(ACCESS.includes(a), 'bad', 'That is not possible'); if (a === 'locked') { if (pw !== undefined || !this.lock) { const p = typeof pw === 'string' ? pw.trim() : ''; need(p.length >= 1 && p.length <= 60, 'bad', 'Choose a password for the game'); this.lock = createHash('sha256').update(this.id + p).digest(); } } else this.lock = null; this.access = a; }
  opens(pw) { return typeof pw === 'string' && pw.length <= 200 && !!this.lock && timingSafeEqual(createHash('sha256').update(this.id + pw.trim()).digest(), this.lock); }
  // ---------- talking ----------
  all(m) { const s = JSON.stringify(m); for (const c of this.clients.values()) c.raw(s); }
  say(line) { const m = {t: 'chat', n: ++this.chatN, at: Date.now(), ...line}; if (m.to !== 'side') { this.log.push(m); if (this.log.length > 50) this.log.shift(); } return m; }
  note(msg) { this.all(this.say({system: true, text: msg, to: 'all'})); }
  changed() { this.hub.listChanged(); if (this.dirty) return; this.dirty = true; setImmediate(() => { this.dirty = false; if (this.clients.size) this.all({t: 'room', room: this.view()}); }); }
  slotOf(id) { return this.settings.slots.findIndex(s => s.kind === 'human' && s.client === id); }
  view() {
    return {id: this.id, name: this.name, version: this.version, phase: this.phase, host: this.host, access: this.access, settings: this.settings, options: this.options,
      late: this.lateSeats(), clients: [...this.clients.values()].map(c => { const s = this.slotOf(c.id); return {id: c.id, name: c.name, online: !!c.ws, ready: c.ready, slot: s < 0 ? null : s, spectator: s < 0, loaded: c.loaded, progress: c.pct, ...(this.save && {saved: c.hasSave ? 100 : Math.floor(99 * c.saveAt / this.save.total)})}; }), ...(this.save && {save: this.save.data ? 100 : Math.floor(99 * this.save.parts.length / this.save.total)})};
  }
  brief() { const S = this.settings.slots, n = k => S.filter(s => s.kind === k).length; return {id: this.id, name: this.name, version: this.version, phase: this.phase, host: this.clients.get(this.host)?.name || '', map: this.settings.map, mapSize: this.settings.mapSize, mode: this.settings.mode, humans: n('human'), ai: n('ai'), open: n('open'), spectators: [...this.clients.keys()].filter(id => this.slotOf(id) < 0).length, watch: this.options.spectators, access: this.access, unitCap: this.settings.unitCap, sides: S.length === new Set(S.map(s => s.side)).size && S.length > 2 ? 'ffa' : [...S.reduce((m, s) => m.set(s.side, (m.get(s.side) || 0) + 1), new Map()).values()].join('v'), saved: !!this.save, late: this.lateSeats().filter(q => q.can === 'claim').length}; }
  // ---------- coming and going ----------
  join(c, watch) {
    need(!this.banned.has(c.key) && !(this.hub.cfg.open && this.banned.has(c.ip)), 'banned', 'The host removed you from this room'); need(c.version === this.version, 'version', `This room plays version ${this.version || '?'}, you have ${c.version || '?'}`); need(this.match?.ticks !== 1 || c.proto >= 4, 'version', 'Update the game to watch this match'); need(this.clients.size < MAX_CLIENTS, 'full', 'This room is full'); need(!this.match || this.match.full, 'history', 'This match is too long to join now');
    if (this.match && (c.proto || 1) >= 5 && this.joinLate(c, watch)) return;
    const open = this.phase === 'lobby' && !watch ? this.save ? this.oldSeat(c.wish) : this.settings.slots.findIndex(s => s.kind === 'open') : -1; need(open >= 0 || this.save || this.options.spectators || !this.clients.size, 'full', 'There is no free place in this room');
    const names = new Set([...this.clients.values()].map(q => q.name)), base = c.wish; c.name = base; for (let i = 2; names.has(c.name); i++) c.name = `${base} ${i}`;
    this.clients.set(c.id, c); c.room = this; c.enter(); c.hasSave = false; c.saveAt = 0; c.saveOn = false; if (open >= 0) this.seat(c, open);
    c.send({t: 'joined', room: this.view(), log: this.log}); this.note(`${c.name} joined`); if (this.match) this.sendMatch(c); else if (this.save && c.id === this.host) this.askSave(c); this.changed();
  }
  // ---------- into a running match: back to the own place (same name, and nobody is there now), in place of a computer player, or beside a player who agrees
  lateSeats() { const M = this.match; if (!M || this.phase !== 'playing') return []; return M.settings.slots.flatMap((s, i) => { const l = [...M.players.values()].filter(p => p.slot === i), q = M.seats.get(i); if (!q || M.fallen.has(q.team) || l.some(p => p.state === 'resigned' || p.state === 'out')) return []; const on = l.filter(p => this.clients.get(p.id)?.ws && p.state !== 'left'); return [{slot: i, can: on.length ? on.some(p => p.co) || on.every(p => p.state !== 'active') ? null : 'share' : l.length && this.options.onLeave !== 'ai' ? null : 'claim'}]; }); }
  joinLate(c, watch) {
    const M = this.match, mine = !watch && [...M.players.values()].find(p => p.name === c.wish && p.state !== 'resigned' && !this.clients.get(p.id)?.ws && !(p.state === 'left' && [...M.players.values()].some(q => q !== p && q.team === p.team && q.state !== 'left')));
    if (!mine) need(this.options.spectators, 'full', 'The host allows no spectators'); let host = false;
    if (mine) { const o = this.clients.get(mine.id); host = this.host === mine.id; if (o) { this.clients.delete(o.id); o.room = null; } M.players.delete(mine.id); }
    const names = new Set([...this.clients.values()].map(q => q.name)); c.name = c.wish; for (let i = 2; names.has(c.name); i++) c.name = `${c.wish} ${i}`;
    this.clients.set(c.id, c); c.room = this; c.enter(); c.hasSave = true; c.choose = !mine && !watch && (this.phase === 'playing' || this.phase === 'loading'); if (host) this.host = c.id;
    if (mine) { Object.assign(mine, {id: c.id, name: c.name, held: 0, queued: 0, ack: M.base}); if (mine.state === 'left') mine.state = 'away'; if (mine.state === 'active') this.replace(mine, 'away'); M.players.set(c.id, mine); this.sit(mine); }
    c.send({t: 'joined', room: this.view(), log: this.log}); this.note(mine ? `${c.name} is coming back` : `${c.name} joined`); if (!c.choose) this.bring(c); this.changed(); this.state(); return true;
  }
  sit(p) { if (p.co) return; const s = this.settings.slots[p.slot]; if (s) Object.assign(s, {kind: 'human', name: p.name, client: p.id}); }
  enterMatch(c, slot, co) { // the computer plays on (or the friend) until this one has caught up, see 'p' in matchAction
    const M = this.match, q = M.seats.get(slot); if (!co) for (const p of [...M.players.values()]) if (p.slot === slot) { const o = this.clients.get(p.id); M.players.delete(p.id); if (o && !o.ws) { this.clients.delete(o.id); o.room = null; } }
    const p = {id: c.id, name: c.name, slot, team: q.team, side: q.side, state: 'away', late: true, ack: M.base, held: 0, pauses: 0, queued: 0, ...(co && {co: true})}; M.players.set(c.id, p); this.sit(p); c.choose = false; c.asking = null; this.bring(c); this.changed(); this.state();
  }
  // A long match is not played again from its start: a player whose computer is up to date sends a picture of it, taken right now
  bring(c) {
    const M = this.match, p = M.players.get(c.id); if (p?.state === 'active' && this.phase === 'playing') this.replace(p, 'away'); // nobody waits while the map loads
    const g = (M.turn - M.base) * M.ticks > PIC_AFTER && this.phase === 'playing' ? [...this.clients.values()].filter(q => q !== c && q.ws && q.loaded && !q.fresh && !q.pic && (q.proto || 1) >= 5 && !M.desync.has(q.id) && (M.turn - q.ack) * M.ticks < 100).sort((a, b) => (a.rtt ?? 999) - (b.rtt ?? 999))[0] : null;
    c.stream = false; c.fresh = true; if (!g) { c.pic = null; this.sendMatch(c); return; }
    const id = this.addSave('', true); c.pic = {id, from: g.id, i: 0, till: performance.now() + PIC_WAIT}; g.credit += PIC_MAX * 90e3; g.send({t: 'givepic', id}); if (M.pause) this.turn();
  }
  relay(c, m) { // a part of such a picture, straight on to those who wait for it
    if (!int(m.n, 1, PIC_MAX) || !int(m.i, 0, m.n - 1) || typeof m.d !== 'string' || m.d.length > 82e3 || typeof m.id !== 'string') throw new Refusal('forged', 'Broken message');
    for (const q of [...this.clients.values()]) { const P = q.pic; if (!P || P.id !== m.id || P.from !== c.id || P.i !== m.i || !q.ws) continue; P.i++; P.till = performance.now() + PIC_WAIT; q.send({t: 'pic', id: m.id, i: m.i, n: m.n, d: m.d, ...(m.i === 0 && {info: m.info})}); if (P.i === m.n) { q.pic = null; this.sendMatch(q); } }
  }
  oldSeat(name) { const S = this.settings.slots, i = S.findIndex(s => s.kind === 'open' && s.was === name); return i >= 0 ? i : S.findIndex(s => s.kind === 'open' && s.was.startsWith(name + ' ') && /^\d+$/.test(s.was.slice(name.length + 1))); }
  // ---------- the bytes of a saved match: the host sends them once, in parts that this server asks for; whoever has no copy gets them from here. Only in memory
  askSave(c) { const V = this.save; if (!V || V.data || !c.ws) return; const to = Math.min(V.total, V.parts.length + WINDOW); if (V.asked < V.parts.length) V.asked = V.parts.length; if (to > V.asked) { c.credit += (to - V.asked) * 90e3; c.send({t: 'want', from: V.asked, to}); V.asked = to; } }
  takeSave(c, m) {
    const V = this.save; this.hostOnly(c); this.inLobby(); need(V && !V.data && m.i === V.parts.length && m.i < V.asked && typeof m.d === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(m.d), 'bad', 'That part of the save does not fit'); const b = Buffer.from(m.d, 'base64'); need(b.length === Math.min(SAVE_CHUNK, V.info.size - m.i * SAVE_CHUNK), 'bad', 'That part of the save does not fit'); V.parts.push(b);
    if (V.parts.length < V.total) { this.askSave(c); this.changed(); return; }
    if (createHash('sha256').update(Buffer.concat(V.parts)).digest('hex') !== V.info.sum) { this.note('The saved match arrived damaged'); this.hub.close(this); return; }
    V.data = V.parts; this.hub.log(`room ${this.id}: save of ${(V.info.size / 1e6).toFixed(1)} MB is here`); this.changed(); for (const q of this.clients.values()) this.pumpSave(q);
  }
  pumpSave(c) {
    const V = this.save; if (!V?.data || !c.saveOn || c.hasSave || !c.ws || c.room !== this || c.saveT) return;
    while (c.saveAt < V.total) { if (c.ws.bufferedAmount > HIGH_WATER / 2) { c.saveT = setTimeout(() => { c.saveT = null; this.pumpSave(c); }, 50); return; } const b = V.data[c.saveAt]; c.send({t: 'sd', id: V.info.id, i: c.saveAt++, n: V.total, d: b.toString('base64')}); V.out += b.length; if (c.saveAt % 8 === 0) this.changed(); } c.saveOn = false;
  }
  seat(c, i) { const old = this.slotOf(c.id), S = this.settings.slots; if (old >= 0) this.free(old); const s = S[i]; delete s.difficulty; Object.assign(s, {kind: 'human', name: c.name, client: c.id}); this.paint(i); }
  free(i, kind = 'open') { const s = this.settings.slots[i]; s.kind = kind; s.name = ''; delete s.client; delete s.difficulty; }
  paint(i) { const S = this.settings.slots, on = S.filter((s, k) => k !== i && (s.kind === 'human' || s.kind === 'ai')), s = S[i]; if (on.some(q => q.color === s.color)) for (let k = 0; k < MAX_SLOTS; k++) if (!on.some(q => q.color === k)) { s.color = k; break; } if (s.start !== null && on.some(q => q.start === s.start)) s.start = null; }
  leave(c, reason = 'left') {
    if (!this.clients.has(c.id)) return;
    this.clients.delete(c.id); c.room = null; const p = this.match?.players.get(c.id), i = this.slotOf(c.id);
    if (this.phase === 'playing' || this.phase === 'loading') { if (p && p.state !== 'resigned' && p.state !== 'out') this.replace(p, 'left'); if (this.phase === 'loading') this.barrier(); } else if (i >= 0) this.free(i);
    if (this.phase === 'countdown') this.cancel(`${c.name} left`);
    c.send({t: 'left', reason}); c.enter(); if (!this.clients.size) { this.hub.close(this); return; }
    this.note(reason === 'kicked' ? `${c.name} was removed by the host` : reason === 'lost' ? `${c.name} lost the connection` : `${c.name} left`); if (this.host === c.id) this.newHost(); this.changed(); if (this.match) this.state();
  }
  newHost() { if (this.save && !this.save.data && !this.clients.has(this.host)) { this.hub.close(this); return; } const l = [...this.clients.values()], n = l.find(c => c.ws && this.slotOf(c.id) >= 0) || l.find(c => c.ws); if (!n || n.id === this.host) return; this.host = n.id; this.note(`${n.name} is the host now`); this.changed(); }
  dropped(c) { c.saveOn = false; c.credit = 0; if (this.phase === 'countdown') this.cancel(`${c.name} lost the connection`); c.ready = false; this.changed(); if (this.match) this.state(); }
  resumed(c) { c.send({t: 'joined', room: this.view(), log: this.log, resumed: true}); this.changed(); if (!this.match) { if (this.save && c.id === this.host) { this.save.asked = this.save.parts.length; this.askSave(c); } return; } if (c.choose) return; if ((c.fresh || c.pic) && (c.proto || 1) >= 5) { this.bring(c); this.state(); if (this.match.result) c.send(this.match.result); return; } if (c.fresh) this.sendMatch(c); c.stream = true; this.state(); this.pump(c); if (this.match.result) c.send(this.match.result); }
  // ---------- lobby ----------
  hostOnly(c) { need(c.id === this.host, 'host', 'Only the host can do that'); }
  inLobby() { need(this.phase === 'lobby', 'phase', this.phase === 'countdown' ? 'The match is about to start' : 'The match is running'); }
  unready() { for (const c of this.clients.values()) c.ready = false; }
  action(c, m) {
    const S = this.settings.slots;
    switch (m.t) {
      case 'chat': { let s = text(m.text, 300); if (this.hub.cfg.open) s = mild(s); if (!s) return; need(c.chatB.take(), 'rate', 'Slow down a little'); const side = m.to === 'side' ? S[this.slotOf(c.id)]?.side : undefined, line = this.say({from: c.id, name: c.name, text: s, to: side === undefined ? 'all' : 'side'}); if (side === undefined) this.all(line); else for (const q of this.clients.values()) if (S[this.slotOf(q.id)]?.side === side) q.send(line); return; }
      case 'part': this.takeSave(c, m); return;
      case 'have': { // the save of this room is on this computer, or not: then it comes from here, from part `from` on
        const V = this.save; if (!V) return; if (m.ok === true) { c.hasSave = true; c.saveOn = false; this.changed(); return; } need(int(m.from, 0, V.total), 'bad', 'No such part'); need(V.out < V.info.size * MAX_CLIENTS * 2, 'rate', 'This save was sent too often'); c.hasSave = false; c.saveAt = m.from; c.saveOn = true; this.pumpSave(c); this.changed(); return;
      }
      case 'set': case 'layout': case 'slots': if (this.save) { this.hostOnly(c); need(false, 'fixed', 'Map, rules and teams belong to the saved match'); }
    }
    switch (m.t) {
      case 'set': this.hostOnly(c); this.inLobby(); patchSettings(this.settings, m.set); this.unready(); break;
      case 'options': this.hostOnly(c); this.inLobby(); patchOptions(this.options, m.set); break;
      case 'access': this.hostOnly(c); need(c.accB?.take() ?? true, 'rate', 'One moment'); this.setAccess(m.access, m.pw); break;
      case 'layout': { // sides: how many players each side has, [1, 3] = 1v3. Players keep their order, whoever finds no place watches
        this.hostOnly(c); this.inLobby(); const L = m.sides; need(Array.isArray(L) && L.length >= 2 && L.length <= MAX_SLOTS && L.every(n => int(n, 1, MAX_SLOTS - 1)) && L.reduce((a, b) => a + b, 0) <= MAX_SLOTS, 'bad', 'Between 2 and 12 players on at least two sides');
        const old = S.filter(s => s.kind === 'human').concat(S.filter(s => s.kind === 'ai')), N = L.reduce((a, b) => a + b, 0), out = []; L.forEach((n, side) => { for (let k = 0; k < n; k++) { const q = old.shift(), e = {...emptySlot(side), color: out.length}; out.push(q ? {...q, side, start: null} : e); } });
        this.settings.slots = out.slice(0, N); out.forEach((s, i) => { if (s.kind !== 'open') this.paint(i); }); this.unready(); break;
      }
      case 'slots': { this.hostOnly(c); this.inLobby(); need(int(m.n, 2, MAX_SLOTS), 'bad', 'Between 2 and 12 places'); while (S.length > m.n) S.pop(); while (S.length < m.n) S.push(emptySlot(S.length)); this.unready(); break; }
      case 'slot': {
        this.hostOnly(c); this.inLobby(); need(int(m.i, 0, S.length - 1), 'bad', 'No such place'); const q = cleanSlot(m.set), s = S[m.i], was = s.kind; need(!this.save || (q.kind !== 'closed' && Object.keys(q).every(k => k === 'kind' || k === 'difficulty')), 'fixed', 'Map, rules and teams belong to the saved match');
        if (q.kind && q.kind !== was) { this.free(m.i, q.kind); if (q.kind === 'ai') { s.difficulty = 'normal'; s.name = this.save?.info.teams[m.i].ai && s.was || `Computer ${m.i + 1}`; this.paint(m.i); } }
        if (s.kind !== 'ai') { delete q.difficulty; delete q.name; } if (q.name === '') delete q.name; delete q.kind;
        for (const k of ['color', 'start']) if (k in q && q[k] !== null) { const o = S.find(o => o !== s && (o.kind === 'human' || o.kind === 'ai') && o[k] === q[k]); if (o) o[k] = s[k]; } // the host may take it: the two swap
        Object.assign(s, q); this.unready(); break;
      }
      case 'move': { // host: a player to another place (two players swap), or slot null = among the spectators
        this.hostOnly(c); this.inLobby(); const p = this.clients.get(m.id); need(p, 'bad', 'That player is not here'); const from = this.slotOf(p.id);
        if (m.slot === null) { if (from >= 0) this.free(from); } else { need(int(m.slot, 0, S.length - 1), 'bad', 'No such place'); if (m.slot === from) return; const o = S[m.slot].kind === 'human' ? this.clients.get(S[m.slot].client) : null; if (from >= 0) this.free(from); if (o) this.free(m.slot); this.seat(p, m.slot); if (o && from >= 0) this.seat(o, from); }
        this.unready(); break;
      }
      case 'kick': { this.hostOnly(c); const p = this.clients.get(m.id); need(p && p !== c, 'bad', 'That player is not here'); this.banned.add(p.key); if (p.ip !== c.ip) this.banned.add(p.ip); this.leave(p, 'kicked'); return; }
      case 'host': { this.hostOnly(c); const p = this.clients.get(m.id); need(p, 'bad', 'That player is not here'); this.host = p.id; this.note(`${p.name} is the host now`); break; }
      case 'take': this.inLobby(); need(int(m.i, 0, S.length - 1) && S[m.i].kind === 'open', 'taken', 'That place is not free'); this.seat(c, m.i); c.ready = false; break;
      case 'watch': { this.inLobby(); need(this.options.spectators, 'full', 'The host allows no spectators'); const i = this.slotOf(c.id); if (i >= 0) this.free(i); c.ready = false; break; }
      case 'me': {
        this.inLobby(); const {name, ...rest} = m.set && typeof m.set === 'object' ? m.set : {}, i = this.slotOf(c.id), s = S[i]; if (name !== undefined) { const n = text(name, 24); need(n && !(this.hub.cfg.open && rude(n)), 'bad', 'That name does not work'); need(![...this.clients.values()].some(q => q !== c && q.name === n), 'taken', 'Someone else has that name'); c.name = c.wish = n; if (s) s.name = n; }
        if (!Object.keys(rest).length) break; need(!this.save, 'fixed', 'Map, rules and teams belong to the saved match'); need(s, 'bad', 'You are watching, take a place first'); const q = cleanMe(rest), others = S.filter(o => o !== s && (o.kind === 'human' || o.kind === 'ai')); need(!('color' in q) || !others.some(o => o.color === q.color), 'taken', 'That colour is taken'); need(q.start == null || !others.some(o => o.start === q.start), 'taken', 'That start place is taken'); Object.assign(s, q); break;
      }
      case 'ready': this.inLobby(); need(this.slotOf(c.id) >= 0, 'bad', 'You are watching'); c.ready = m.on === true; break;
      case 'start': this.hostOnly(c); this.inLobby(); this.countdown(); return;
      case 'cancel': this.hostOnly(c); if (this.phase === 'countdown') this.cancel('The host stopped the countdown'); return;
      case 'end': this.hostOnly(c); need(this.phase === 'playing' || this.phase === 'loading', 'phase', 'No match is running'); this.finish(null, 'host'); return;
      case 'lobby': this.hostOnly(c); need(this.phase === 'ended', 'phase', 'The match is not over'); this.toLobby(); return;
      default: this.matchAction(c, m); return;
    }
    this.changed();
  }
  countdown() {
    const S = this.settings.slots.filter(s => s.kind === 'human' || s.kind === 'ai'); need(S.length >= 2 && new Set(S.map(s => s.side)).size >= 2, 'sides', 'At least two sides need a player');
    if (this.save) { need(!this.settings.slots.some(s => s.kind === 'open'), 'open', 'Give the free places to the computer first'); need(this.save.data, 'save', 'The saved match is still on its way to the server'); const l = [...this.clients.values()].filter(c => c.ws && !c.hasSave).map(c => c.name); need(!l.length, 'save', `Still getting the saved match: ${l.join(', ')}`); }
    const late = S.filter(s => s.kind === 'human' && s.client !== this.host && !(this.clients.get(s.client)?.ready)).map(s => s.name), off = S.filter(s => s.kind === 'human' && !this.clients.get(s.client)?.ws).map(s => s.name); need(!off.length, 'ready', `No connection to ${off.join(', ')}`); need(!late.length, 'ready', `Not ready: ${late.join(', ')}`);
    this.phase = 'countdown'; let n = this.hub.cfg.countdown ?? COUNT; const go = () => { this.all({t: 'count', s: n}); if (n-- > 0) this.counter = setTimeout(go, 1000); else this.load(); }; go(); this.changed();
  }
  cancel(why) { clearTimeout(this.counter); this.phase = 'lobby'; this.all({t: 'count', s: null}); this.note(why); this.changed(); }
  toLobby() { this.stop(); this.match = null; this.phase = 'lobby'; this.settings.slots.forEach((s, i) => { if (s.kind === 'human' && !this.clients.has(s.client)) this.free(i); }); for (const c of this.clients.values()) { c.enter(); if (!c.ws) this.leave(c, 'lost'); } this.changed(); }
  // ---------- match ----------
  load() {
    this.phase = 'loading'; this.settings.seed = randomInt(0, 2 ** 32); const settings = structuredClone(this.settings), players = new Map(), seats = new Map(), ticks = [...this.clients.values()].every(c => c.proto >= 4) ? 1 : 2, base = this.save ? this.save.info.tick / ticks : 0; let team = 0; // base: the turn at which a saved match goes on
    for (const [slot, s] of settings.slots.entries()) if (s.kind === 'human' || s.kind === 'ai') { if (s.kind === 'human') players.set(s.client, {id: s.client, name: s.name, slot, team, side: s.side, state: 'active', ack: base, held: 0, pauses: 0, queued: 0}); seats.set(slot, {team, side: s.side}); team++; }
    this.match = {ticks, settings, players, seats, fallen: new Set(), teams: team, base, turn: base, saves: [], savedAt: 0, hist: new Map(), bytes: 0, full: true, keep: 12000 / ticks, queue: [], sys: [], speed: 1, pause: null, refs: new Map(), votes: new Map(), desync: new Set(), over: new Map(), overAt: 0, began: performance.now(), t0: 0, next: 0, last: 0, waiting: [], lastTurnAt: 0, sig: ''};
    for (const c of this.clients.values()) { c.enter(); this.sendMatch(c); } this.hub.log(`room ${this.id}: match with ${players.size} players, ${team - players.size} AI, ${settings.map}`); this.changed(); this.state();
  }
  sendMatch(c) { const M = this.match, p = M.players.get(c.id); c.sent = M.base; c.ack = M.base; c.loaded = false; c.pct = 0; c.stream = true; if (p) p.ack = M.base; if (!M.full) throw new Refusal('history', 'This match is too long to join again'); c.send({t: 'match', settings: M.settings, team: p && p.state !== 'resigned' ? p.team : null, slot: p ? p.slot : null, side: p ? p.side : null, turn: M.turn, ticks: M.ticks, running: this.phase !== 'loading'}); this.pump(c); }
  barrier() { // everybody has loaded the map: go. Someone without a connection, or with a very slow computer, is not waited for forever
    if (this.phase !== 'loading') return; const M = this.match, wait = performance.now() - M.began, late = [...M.players.values()].filter(p => { const c = this.clients.get(p.id); return p.state === 'active' && c && !c.loaded && (c.ws || wait < this.options.waitLimit * 1000); });
    const seen = [...this.clients.values()].some(c => c.ws && c.loaded); if ((late.length && wait < LOAD_LIMIT) || !seen) return; this.phase = 'playing'; M.t0 = M.last = M.next = M.lastTurnAt = performance.now(); this.changed(); this.state(); this.beat();
  }
  stop() { clearTimeout(this.timer); clearImmediate(this.now); clearTimeout(this.counter); }
  soft() { return 40 / this.match.ticks * Math.max(1, this.match.speed); } // two seconds
  // A computer that is too slow for this match: everybody then plays at the speed that it can manage, so that it is half a second behind and not two or more (its orders would come that late).
  // Once a second: whoever was behind for the last two seconds without a break sets the speed, from the turns that it has really made; after that it goes up again, little by little. A short hiccup does not count
  drag(P, now) {
    const M = this.match; if (now < (M.dragAt || 0)) return; M.dragAt = now + 500; let want = 0; M.pull ??= 1;
    for (const p of P) {
      const L = p.track ??= []; if (L.length && now - L.at(-1)[0] > 2000) L.length = 0; L.push([now, p.ack, M.turn - p.ack - (this.clients.get(p.id)?.rtt || 0) * M.speed / STEP_MS / M.ticks]); if (L.length > 9) L.shift(); if (L.length < 5) continue;
      if (Math.min(...L.slice(-5).map(q => q[2])) > 10 / M.ticks * Math.max(1, M.speed)) want = Math.max(want, (now - L[0][0]) * M.speed / STEP_MS / M.ticks / Math.max(1, p.ack - L[0][1]) * 1.07);
    }
    M.pull = want > 1.09 ? Math.min(4, want) : Math.max(1, M.pull * .99);
  }
  // The clock. A computer that falls behind first makes the turns come slower, down to a quarter, then holds them. Held for longer than the wait limit, the match goes on without it.
  beat() { clearTimeout(this.timer); clearImmediate(this.now); this.now = setImmediate(() => this.run()); } // after the messages that are waiting now: an order that has just come goes into this turn
  run() { try { this.tick(); } catch (e) { this.hub.log(`error in room ${this.id}: ${e.stack}`); this.hub.close(this); } }
  tick() {
    clearTimeout(this.timer); const M = this.match; if (!M || this.phase !== 'playing' || M.pause) return;
    const now = performance.now(), dt = Math.min(1000, now - M.last), base = STEP_MS * M.ticks / M.speed, soft = this.soft(), hard = soft * 2.5, P = [...M.players.values()].filter(p => p.state === 'active'), on = [...this.clients.values()].some(c => c.ws); M.last = now;
    if (!on) { M.next = now; this.timer = setTimeout(() => this.beat(), 250); return; }
    let worst = 0; for (const p of P) worst = Math.max(worst, M.turn - p.ack); this.drag(P, now);
    if (worst >= hard) {
      for (const p of P) if (M.turn - p.ack >= hard && (p.held += dt) > this.options.waitLimit * 1000) this.replace(p, 'away');
      M.next = now; if (now - M.lastTurnAt > 700) this.waitFor(P.filter(p => M.turn - p.ack >= hard && p.state === 'active')); this.timer = setTimeout(() => this.beat(), Math.min(50, base * 2)); return;
    }
    for (const p of P) p.held = Math.max(0, p.held - dt / 4); if (M.waiting.length) this.waitFor([]);
    const gap = base * Math.min(4, Math.max(1 + 3 * Math.max(0, (worst - soft) / (hard - soft)), M.pull)); let n = 0; while (now >= M.next && n < 25 && worst + n <= hard) { this.turn(); M.next += gap; n++; } if (now - M.next > Math.max(500, gap * 5) || n === 25) M.next = now; M.lastTurnAt = n ? now : M.lastTurnAt;
    this.timer = setTimeout(() => this.beat(), Math.max(1, M.next - performance.now()));
  }
  turn() {
    const M = this.match, out = M.sys.splice(0), left = [], used = new Map(); let size = 0;
    for (const q of M.queue) { const n = used.get(q.p) || 0; if (n >= PER_TURN || size > 256e3) { used.set(q.p, PER_TURN); left.push(q); continue; } used.set(q.p, n + 1); q.p.queued--; size += q.s.length; out.push(`[${q.p.team},${q.s}]`); }
    M.queue = left; const every = Math.round(this.hub.cfg.autoSave * 1000 / STEP_MS / M.ticks); if (every && M.turn > M.base && M.turn % every === 0) this.addSave('', true); if (M.turn * M.ticks % 2 === 0) out.push(...M.saves.splice(0)); // a save has an even tick; last in its turn: the picture is taken after all orders of the turn, at the same tick on every computer
    if (out.length) { const s = `[${out.join()}]`; M.hist.set(M.turn, s); M.bytes += s.length; if (M.bytes > (this.hub.cfg.histMax || HIST_MAX) && M.full) { M.full = false; this.note('This match is very long: a player who loses the connection for long cannot come back any more'); } if (!M.full) M.hist.delete(M.turn - M.keep); }
    M.turn++; for (const c of this.clients.values()) this.pump(c);
  }
  addSave(name, auto) { const id = 'n' + randomBytes(9).toString('hex'); this.match.saves.push(`[-1,${JSON.stringify({k: 'save', id, name, auto})}]`); return id; }
  // brings one client up to the newest turn: usually one small message, after a break as many large ones as it takes
  pump(c) {
    const M = this.match; if (!M || !c.stream || !c.ws) return;
    while (c.sent < M.turn) {
      if (c.ws.bufferedAmount > HIGH_WATER) { c.pumpT ??= setTimeout(() => { c.pumpT = null; if (c.room === this) this.pump(c); }, 50); return; }
      if (M.turn - c.sent === 1) { const s = M.hist.get(c.sent); c.raw(s ? `[${c.sent},${s}]` : String(c.sent)); c.sent++; return; }
      const from = c.sent, l = []; let size = 0; while (c.sent < M.turn && size < CHUNK) { const s = M.hist.get(c.sent); if (s) { l.push(`[${c.sent},${s}]`); size += s.length + 10; } c.sent++; } c.raw(`{"t":"hist","from":${from},"to":${c.sent},"c":[${l.join()}]}`);
    }
  }
  replace(p, why) { // the AI takes over (for a while or for good), or the team gives up
    const M = this.match; M.queue = M.queue.filter(q => q.p !== p); p.queued = 0; p.held = 0; const ai = this.options.onLeave === 'ai', two = [...M.players.values()].some(q => q !== p && q.team === p.team && q.state === 'active'); if (two) { if (p.state === 'active') this.note(`${p.name} is away`); p.state = why === 'left' ? 'left' : 'away'; if (p.state === 'left' && p.co) M.players.delete(p.id); this.state(); return; } if (p.state !== 'away') { M.sys.push(`[${p.team},${JSON.stringify(ai ? {k: 'ai', difficulty: this.options.leaveLevel} : {k: 'resign'})}]`); this.note(ai ? `The computer plays for ${p.name}` : `${p.name} gave up`); }
    p.state = why === 'left' ? 'left' : ai ? 'away' : 'resigned'; this.state();
  }
  waitFor(l) { const M = this.match, now = performance.now(); M.waiting = l.map(p => { const c = this.clients.get(p.id); return {id: p.id, name: p.name, reason: !c?.ws ? 'gone' : c.fresh ? 'catchup' : 'slow', behind: +((M.turn - p.ack) * M.ticks * STEP_MS / 1000).toFixed(1), left: Math.max(0, Math.ceil(this.options.waitLimit - p.held / 1000))}; }); if (!l.length || now - (M.told || 0) > 1000) { M.told = l.length ? now : 0; this.state(); } }
  state() {
    const M = this.match; if (!M) return; const now = performance.now();
    this.all({t: 'state', phase: this.phase, turn: M.turn, speed: M.speed, paused: M.pause ? {by: M.pause.id, name: M.pause.name, left: Math.max(0, Math.ceil((M.pause.until - now) / 1000))} : null, waiting: M.waiting, desync: [...M.desync],
      players: [...M.players.values()].map(p => ({id: p.id, name: p.name, team: p.team, slot: p.slot, side: p.side, state: p.state, online: !!this.clients.get(p.id)?.ws, pauses: Math.max(0, this.options.pauses - p.pauses)}))});
  }
  unpause() { const M = this.match; if (!M?.pause) return; M.pause = null; M.last = M.next = M.lastTurnAt = performance.now(); this.state(); this.beat(); }
  matchAction(c, m) {
    const M = this.match, p = M?.players.get(c.id); if (!M) return;
    switch (m.t) {
      case 'claim': { need(this.phase === 'playing' && c.choose, 'phase', 'That is not possible now'); need(this.lateSeats().some(q => q.slot === m.i && q.can === 'claim'), 'taken', 'That place is not free'); const s = this.settings.slots[m.i]; this.note(`${c.name} takes over from ${s.name || 'the computer'}`); this.enterMatch(c, m.i, false); return; }
      case 'share': { need(this.phase === 'playing' && c.choose, 'phase', 'That is not possible now'); need(this.lateSeats().some(q => q.slot === m.i && q.can === 'share'), 'taken', 'That place is not free'); need(!c.askAt || performance.now() - c.askAt > 5e3, 'rate', 'One moment'); c.askAt = performance.now(); c.asking = m.i; const o = [...M.players.values()].find(q => q.slot === m.i && q.state === 'active'); this.clients.get(o.id).send({t: 'ask', id: c.id, name: c.name}); return; }
      case 'answer': { const q = this.clients.get(m.id); need(p && q && q.choose && q.asking === p.slot && !p.co, 'gone', 'That player is not waiting any more'); q.asking = null; if (m.ok !== true) { q.send({t: 'error', code: 'no', text: `${c.name} said no`}); return; } need(this.lateSeats().some(s => s.slot === p.slot && s.can === 'share'), 'taken', 'That place is not free'); this.note(`${q.name} plays together with ${c.name}`); this.enterMatch(q, p.slot, true); return; }
      case 'look': need(c.choose, 'phase', 'That is not possible now'); c.choose = false; c.asking = null; this.bring(c); this.changed(); return;
      case 'pic': this.relay(c, m); return;
      case 'nopic': for (const q of this.clients.values()) if (q.pic?.from === c.id && q.pic.id === m.id) { q.pic = null; this.sendMatch(q); } return;
      case 'fallen': if (c.id === this.host && Array.isArray(m.l) && m.l.length <= MAX_SLOTS && m.l.every(t => int(t, 0, M.teams - 1))) { M.fallen = new Set(m.l); this.changed(); } return;
      case 'c': { // commands. s: running number of the parcel, so that one sent twice around a lost connection counts once
        if (!int(m.s, 1, 2 ** 40) || !Array.isArray(m.c) || m.c.length > 400) throw new Refusal('forged', 'Broken message'); if (m.s <= c.seq) return; c.seq = m.s;
        if (!p || p.state !== 'active' || this.phase !== 'playing') return; let bad = 0; for (const q of m.c) { const s = cleanCommand(q); if (!s) { bad++; continue; } if (p.queued >= QUEUE_MAX) throw new Refusal('rate', 'Too many orders at once'); p.queued++; M.queue.push({p, s}); } if (bad) throw new Refusal('forged', 'An order was not valid'); return;
      }
      case 'p': { // progress: n turns done, h: [[tick, hash], ...]
        if (!int(m.n, 0, M.turn)) throw new Refusal('forged', 'Broken message'); if (m.n > c.ack) { c.ack = m.n; if (p) p.ack = m.n; } if (c.fresh && M.turn - c.ack < this.soft()) c.fresh = false;
        if (p?.state === 'away' && this.phase === 'playing' && M.turn - p.ack < this.soft() / 2) { p.state = 'active'; p.held = 0; if (![...M.players.values()].some(q => q !== p && q.team === p.team && q.state === 'active')) M.sys.push(`[${p.team},{"k":"human"}]`); this.note(`${p.name} is ${p.been || !p.co && !p.late ? 'back' : 'in the match'}`); p.been = true; this.state(); }
        if (Array.isArray(m.h)) for (const q of m.h.slice(0, 2000)) if (Array.isArray(q) && int(q[0], 20, M.turn * M.ticks) && q[0] % 20 === 0 && int(q[1], 0, 2 ** 32 - 1)) this.vote(c, q[0], q[1]); return;
      }
      case 'loading': if (int(m.pct, 0, 100)) { c.pct = m.pct; this.changed(); } return;
      case 'loaded': c.loaded = true; c.pct = 100; this.changed(); this.barrier(); return;
      case 'pause': {
        need(this.phase === 'playing' && p, 'phase', 'You cannot pause now'); if (!!M.pause === (m.on === true)) return; if (M.pause) { this.note(`${c.name} continued the match`); this.unpause(); return; }
        need(p.pauses < this.options.pauses, 'pauses', 'You have no pauses left'); p.pauses++; clearTimeout(this.timer); clearImmediate(this.now); M.pause = {id: c.id, name: c.name, until: performance.now() + this.options.pauseLimit * 1000}; this.note(`${c.name} paused the match`); this.state(); return;
      }
      case 'save': this.hostOnly(c); need(this.phase === 'playing', 'phase', 'There is nothing to save now'); need(!M.savedAt || performance.now() - M.savedAt > 5e3, 'rate', 'One moment'); M.savedAt = performance.now(); this.addSave(text(m.name, 60), false); while (M.pause && M.saves.length) this.turn(); return;
      case 'speed': this.hostOnly(c); need(this.phase === 'playing' && typeof m.x === 'number' && m.x >= .25 && m.x <= this.hub.cfg.maxSpeed, 'bad', `Speed goes from 0.25 to ${this.hub.cfg.maxSpeed}`); M.speed = m.x; M.next = performance.now(); this.state(); this.beat(); return;
      case 'resign': need(!p?.co, 'phase', 'Only the owner of this army can give up'); need(p && p.state === 'active' && this.phase === 'playing', 'phase', 'You cannot give up now'); M.queue = M.queue.filter(q => q.p !== p); p.queued = 0; M.sys.push(`[${p.team},{"k":"resign"}]`); p.state = 'resigned'; this.note(`${c.name} gave up`); this.state(); return;
      case 'out': if (p?.state === 'active' && this.phase === 'playing') { p.state = 'out'; this.state(); } return; // defeated: watches, is not waited for
      case 'over': if (this.phase === 'playing' && int(m.winner, -1, MAX_SLOTS - 1)) { M.over.set(c.id, m.winner); M.overAt ||= performance.now(); this.checkOver(); } return;
      case 'resync': need(!c.resyncAt || performance.now() - c.resyncAt > 20e3, 'rate', 'One moment'); if (c.pic) return; c.resyncAt = performance.now(); M.desync.delete(c.id); this.bring(c); this.state(); return; // a picture from a computer that is in step, or the whole match again when there is none
      default: throw new Refusal('forged', 'Unknown message');
    }
  }
  // ---------- hashes ----------
  voters() { const on = [...this.clients.values()].filter(c => c.ws), M = this.match, a = on.filter(c => { const s = M.players.get(c.id)?.state; return s === 'active' || s === 'out' || s === 'resigned'; }); return a.length ? a : on; }
  vote(c, tick, h) {
    const M = this.match, ref = M.refs.get(tick); if (M.desync.has(c.id)) return; if (ref !== undefined) { if (ref !== h) this.differs(tick, [c.id], true); return; }
    let v = M.votes.get(tick); if (!v) M.votes.set(tick, v = new Map()); v.set(c.id, h);
    const W = this.voters(); for (const [t, q] of M.votes) if (W.every(w => q.has(w.id) || M.desync.has(w.id)) || t < (M.turn - 10 * this.soft()) * M.ticks) this.settle(t, q);
  }
  settle(tick, v) { // the majority is right. One against one nobody can tell: then the host's state counts
    const M = this.match, n = new Map(); M.votes.delete(tick); for (const h of v.values()) n.set(h, (n.get(h) || 0) + 1); const top = Math.max(...n.values()), best = [...n].filter(q => q[1] === top).map(q => q[0]), ref = best.length > 1 && best.includes(v.get(this.host)) ? v.get(this.host) : best[0];
    M.refs.set(tick, ref); const bad = [...v].filter(q => q[1] !== ref).map(q => q[0]); if (bad.length) this.differs(tick, bad, best.length === 1);
  }
  differs(tick, ids, sure) { for (const id of ids) this.match.desync.add(id); this.hub.log(`room ${this.id}: out of step at tick ${tick}: ${ids.length} of ${this.clients.size}`); this.all({t: 'desync', tick, ids, sure}); this.state(); }
  checkOver() {
    const M = this.match; if (this.phase !== 'playing' || !M.over.size) return; const W = this.voters().filter(c => !M.desync.has(c.id)), n = new Map(); let all = W.length > 0; for (const c of W) { const w = M.over.get(c.id); if (w === undefined) all = false; else n.set(w, (n.get(w) || 0) + 1); } if (!n.size) return;
    const [w, k] = [...n].sort((a, b) => b[1] - a[1])[0]; if ((all && n.size === 1) || (performance.now() - M.overAt > 10e3 && k * 2 > W.length)) this.finish(w, 'won');
  }
  finish(winner, reason) { this.stop(); const M = this.match; M.pause = null; M.waiting = []; this.phase = 'ended'; this.all(M.result = {t: 'over', winner, reason, turns: M.turn, seconds: M.turn * M.ticks * STEP_MS / 1000}); this.hub.log(`room ${this.id}: over after ${(M.turn * M.ticks / 1200).toFixed(1)} min (${reason})`); this.unready(); this.state(); this.changed(); }
  // ---------- once a second ----------
  second(now) {
    const on = [...this.clients.values()].filter(c => c.ws); if (on.length) this.emptyAt = 0; else { this.emptyAt ||= now; if (now - this.emptyAt > (this.match ? EMPTY_MATCH : EMPTY_LOBBY)) { this.hub.close(this); return; } }
    if (this.phase === 'lobby') for (const c of [...this.clients.values()]) if (!c.ws && now - c.offAt > LOBBY_GRACE) this.leave(c, 'lost');
    if (on.length && !this.clients.get(this.host)?.ws && now - (this.clients.get(this.host)?.offAt || 0) > LOBBY_GRACE) this.newHost();
    if (this.phase === 'loading') this.barrier(); const M = this.match; if (!M) return; for (const c of this.clients.values()) if (c.pic && (now > c.pic.till || !this.clients.get(c.pic.from)?.ws) && c.ws) { c.pic = null; this.sendMatch(c); } if (M.pause) { if (now > M.pause.until) { this.note('The pause is over'); this.unpause(); } else this.state(); } this.checkOver();
  }
  latency() { if (this.clients.size > 1 || this.match) this.all({t: 'lat', l: [...this.clients.values()].map(c => [c.id, c.ws ? c.rtt : null, this.phase === 'playing' ? this.match.turn - c.ack : 0])}); }
}
export {Bucket};
