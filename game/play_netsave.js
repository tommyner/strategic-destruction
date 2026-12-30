// Saved network matches. Every computer takes the picture at the same tick (server entry 'save'), so everybody owns the save. A room opened from one:
// the host's copy goes to the server in parts, and whoever has no copy of their own (same id, tick and state) gets it from there. No drawing in here; runs in Node too.
import {squeeze} from './play_save.js';
import {OLD_SERVER} from './play_net.js';
export const SAVE_MAX = 12e6, PART = 60000; const RAW_MAX = 150e6;
const toB64 = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); }, fromB64 = s => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < b.length; i++) b[i] = t.charCodeAt(i); return b; };
const sha = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(v => v.toString(16).padStart(2, '0')).join('');
// unpacks at most RAW_MAX bytes: a small file could be made that unpacks to an endless one
export async function open(bytes) {
  const r = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), l = []; let n = 0; for (;;) { const {done, value} = await r.read(); if (done) break; n += value.length; if (n > RAW_MAX) { r.cancel(); throw new Error('This save is damaged'); } l.push(value); }
  const out = new Uint8Array(n); n = 0; for (const v of l) { out.set(v, n); n += v.length; } return out;
}
const RULES = ['map', 'mapSize', 'mode', 'friendlyFire', 'unitCap', 'reveal'];
// what the list of saves shows and a room needs. more: {name, auto, id, mapName, version, view}
export function describe(m, sim, ais, more) {
  const s = m.settings, me = m.team; return {...more, kind: 'net', when: Date.now(), map: s.map, t: sim.t, tick: sim.tick, hash: sim.stateHash(), faction: m.teams[me ?? 0].faction, units: sim.teams[me ?? 0].units, me, seed: s.seed, cfg: {faction: m.teams[me ?? 0].faction, map: s.map, mapSize: s.mapSize, mode: s.mode, friendlyFire: s.friendlyFire, unitCap: s.unitCap},
    net: {settings: Object.fromEntries(RULES.map(k => [k, s[k]])), teams: m.teams.map(t => ({name: t.name || '', faction: t.faction, side: t.side, color: t.color, start: t.start ?? null, ai: t.kind === 'ai' ? t.difficulty : null, alive: sim.teams[t.team].alive})), ais: ais.map(a => [a.team, a.level])}};
}

// store: like the one of play_save.js. info: more fields for a save that came over the network: (room) => ({mapName, version})
export class SaveShare {
  constructor(net, store, more = () => ({})) {
    this.net = net; this.store = store; this.more = more; this.cur = null; this.on = null; this.sum = '';
    net.on('joined', r => this.#look(r.settings.save, r)); net.on('left', () => { this.cur = null; }); net.on('want', q => this.#send(q)); net.on('savedata', q => this.#part(q).catch(e => this.#bad(e)));
    this.kept = new Map(); this.asked = null; this.pic = null; net.on('givepic', q => { this.asked = q.id; if (this.kept.has(q.id)) this.#give(q.id); setTimeout(() => { if (this.asked === q.id) { this.asked = null; net.noPic(q.id); } }, 15e3); }); net.on('pic', q => this.#take(q));
  }
  // ---------- during a match: keep the picture. Packing goes on beside the match. Two automatic ones are kept
  async keep(info, raw) {
    const bytes = await squeeze(raw); info.bytes = bytes.length; if (info.auto) { this.kept.clear(); this.kept.set(info.id, {info, bytes}); if (this.asked === info.id) this.#give(info.id); } await this.store.put(info, bytes); if (info.auto) for (const q of (await this.store.list()).filter(q => q.auto && q.kind === 'net').slice(2)) await this.store.remove(q.id); return info;
  }
  // ---------- somebody comes into the running match: this computer sends the picture it has just taken, slowly enough not to delay the orders
  async #give(id) {
    const k = this.kept.get(id); this.asked = null; if (!k || k.bytes.length > SAVE_MAX) { this.net.noPic(id); return; } const n = Math.ceil(k.bytes.length / PART), {view, ...info} = k.info;
    for (let i = 0; i < n; i++) { while (this.net.backlog > 150e3) await new Promise(r => setTimeout(r, 40)); if (!this.net.sendPic({id, i, n, d: toB64(k.bytes.subarray(i * PART, (i + 1) * PART)), ...(!i && {info})})) return; await new Promise(r => setTimeout(r, 50)); }
  }
  #take(q) {
    if (q.i === 0) this.pic = {id: q.id, info: q.info, n: q.n, parts: []}; const P = this.pic; if (!P || P.id !== q.id || q.i !== P.parts.length || typeof q.d !== 'string') return; P.parts.push(fromB64(q.d)); if (P.parts.length < P.n) return; const i = P.info || {};
    P.done = new Blob(P.parts).arrayBuffer().then(b => { P.bytes = new Uint8Array(b); P.info = {...i, id: P.id, kind: 'net', auto: true, me: null, view: null, when: Date.now(), bytes: P.bytes.length}; return this.store.put(P.info, P.bytes).catch(() => { /* stays in memory */ }); });
  }
  // the newest picture of this very match, to come back without playing everything again. A computer that was out of step does not trust its own
  async latest(m) {
    const P = this.pic; if (P?.done) { await P.done; this.pic = null; if (P.info.seed === m.settings.seed && P.info.tick / 2 <= m.turn && Array.isArray(P.info.net?.ais)) try { return {save: {tick: P.info.tick, hash: P.info.hash, ais: P.info.net.ais}, info: P.info, raw: await open(P.bytes), skip: true}; } catch { /* then the long way */ } } if (this.net.drift) return null; // the own ones may be from after the mistake; the one of another computer is good
    const l = (await this.store.list().catch(() => [])).filter(q => q.kind === 'net' && q.seed === m.settings.seed && q.tick / 2 <= m.turn).sort((a, b) => b.tick - a.tick); if (!l.length || (m.settings.save && l[0].tick <= m.settings.save.tick)) return null;
    try { return {save: {tick: l[0].tick, hash: l[0].hash, ais: l[0].net.ais}, info: l[0], raw: await open(await this.store.get(l[0].id)), skip: true}; } catch { return null; }
  }
  // ---------- a room from a save ----------
  async openRoom(id, name) {
    if (!this.net.canSave) throw new Error(OLD_SERVER); const info = await this.store.info(id), bytes = await this.store.get(id); if (!info?.net || !bytes) throw new Error('This save is gone'); if (bytes.length > SAVE_MAX) throw new Error('This save is too large to send');
    if (!this.net.createRoom({name, save: {id: info.id, name: info.name, tick: info.tick, hash: info.hash, size: bytes.length, sum: await sha(bytes), ...info.net}})) throw new Error('No connection to the server');
  }
  #look(save, room) {
    if (!save) { this.cur = null; return; } let c = this.cur; if (!c || c.save.id !== save.id || c.save.sum !== save.sum) { c = this.cur = {save, room, bytes: null, parts: [], info: null, wait: []}; }
    if (c.bytes) { this.net.haveSave(true); return; } (async () => { const i = await this.store.info(save.id).catch(() => null), b = i && i.tick === save.tick && i.hash === save.hash ? await this.store.get(save.id).catch(() => null) : null; if (this.cur !== c) return; if (b && !c.bytes) this.#got(c, b, i); if (c.bytes) this.net.haveSave(true); else this.net.haveSave(false, c.parts.length); })();
  }
  #got(c, bytes, info) { c.bytes = bytes; c.info = info; for (const w of c.wait.splice(0)) w.ok(); }
  #bad(e) { const c = this.cur; if (!c) return; console.warn('save from the server', e); c.parts = []; c.failed = true; for (const w of c.wait.splice(0)) w.no(e); }
  async #send({from, to}) { // the host's parts. The copy is there: the room was made from it
    const c = this.cur, b = c && (c.bytes || await this.store.get(c.save.id)); if (!b || !Number.isInteger(from) || !Number.isInteger(to)) return; for (let i = from; i < to && i * PART < b.length; i++) this.net.sendPart(i, toB64(b.subarray(i * PART, (i + 1) * PART)));
  }
  async #part({id, i, n, d}) {
    const c = this.cur; if (!c || c.bytes || id !== c.save.id || i !== c.parts.length || n !== Math.ceil(c.save.size / PART) || typeof d !== 'string' || d.length > PART * 1.4) return; c.parts.push(fromB64(d)); if (c.parts.length < n) return;
    const bytes = new Uint8Array(await new Blob(c.parts).arrayBuffer()); if (bytes.length !== c.save.size || await sha(bytes) !== c.save.sum) throw new Error('The saved match arrived damaged');
    const s = c.save, S = c.room.settings, me = S.slots.findIndex(q => q.kind === 'human' && q.client === this.net.id), t = s.teams[Math.max(0, me)], rules = Object.fromEntries(RULES.map(k => [k, S[k]]));
    const info = {id: s.id, name: s.name, auto: false, kind: 'net', when: Date.now(), map: S.map, mapName: S.map, t: s.tick / 20, tick: s.tick, hash: s.hash, faction: t.faction, units: 0, me: me < 0 ? null : me, cfg: {...rules, faction: t.faction}, bytes: bytes.length, net: {settings: rules, teams: s.teams, ais: s.ais}, ...this.more(c.room)};
    this.#got(c, bytes, info); this.net.haveSave(true); this.store.put(info, bytes).catch(() => { /* no room on this computer: it stays in memory */ });
  }
  // the state for the match that begins. After a desync it comes from the server again, whatever this computer has
  async forMatch(m) {
    const near = await this.latest(m); if (near || !m.settings.save) return near; const s = m.settings.save; let c = this.cur; if (!c || c.save.id !== s.id) throw new Error('This save is gone'); if (this.net.drift) { c.bytes = null; c.parts = []; this.net.haveSave(false, 0); }
    if (!c.bytes) { if (c.failed) { c.failed = false; this.net.haveSave(false, 0); } await new Promise((ok, no) => { const T = setTimeout(() => no(new Error('The saved match did not arrive')), 120e3); c.wait.push({ok: () => { clearTimeout(T); ok(); }, no: e => { clearTimeout(T); no(e); }}); }); }
    return {save: s, info: c.info, raw: await open(c.bytes), skip: false};
  }
}
