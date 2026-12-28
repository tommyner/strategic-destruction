// Everything a client sends goes through these checks. They return a clean copy or null / throw a Refusal with a text for the player.
import os from 'node:os';
// WIRE: the greeting, the same since the first release, so old and new games get in. PROTOCOL: what this server can do; 2 = saved matches, 3 = invite links, 4 = turns of one step
// 6 = open server: everybody with the game gets in without a password; public, locked and hidden games
export const WIRE = 1, PROTOCOL = 6, ACCESS = ['public', 'locked', 'hidden'], SAVE_MAX = 12e6, SAVE_CHUNK = 60000, MAX_SLOTS = 12, LEVELS = ['beginner', 'easy', 'normal', 'hard', 'expert', 'brutal'], SIZES = ['standard', 'large', 'huge'], MODES = ['commander', 'annihilation'];
export class Refusal extends Error { constructor(code, text, more) { super(text); this.code = code; this.more = more; } }
export const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
export const isObj = obj;
// one line of plain text: no control characters, no invisible or direction-changing ones
export const text = (v, max) => typeof v !== 'string' ? '' : [...v.slice(0, max * 4).normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
// words that nobody should have to read in a public list. Looks through 1 for i, 3 for e and so on. More of them: BAD_WORDS in .env
const LEET = {0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i'}, STEMS = ['nigg', 'faggot', 'kike', 'tranny', 'hitler', 'siegheil', 'whitepower', 'rapist', 'childporn', 'jævlaneger', 'heilh'], WORDS = ['fag', 'nazi', 'cunt', 'rape', 'spic', 'chink', 'neger', 'hore', 'fitte', 'coon', 'paki']; let extra = [];
export const setWords = l => { extra = l.map(w => w.trim().toLowerCase()).filter(w => w.length > 2); };
export const rude = s => { const q = [...String(s).toLowerCase()].map(c => LEET[c] || c).join(''), flat = q.replace(/[^\p{L}]/gu, '').replace(/(.)\1{2,}/gu, '$1$1'), l = q.split(/[^\p{L}]+/u); return [...STEMS, ...extra].some(w => flat.includes(w)) || WORDS.some(w => l.includes(w)); };
export const mild = s => s.split(' ').map(w => rude(w) ? '*'.repeat([...w].length) : w).join(' ');
export const cleanVersion = v => typeof v === 'string' && /^[\w.+-]{1,40}$/.test(v) ? v : '';

export const defaults = () => ({v: 1, map: 'greenvale', mapSize: 'standard', seed: 0, mode: 'commander', friendlyFire: true, unitCap: 150, reveal: false, slots: [0, 1].map(emptySlot)});
export const emptySlot = side => ({kind: 'open', name: '', faction: side % 2 ? 'v' : 'a', side, color: side, start: null});
export const defaultOptions = () => ({onLeave: 'ai', leaveLevel: 'normal', waitLimit: 60, spectators: true, pauses: 3, pauseLimit: 120});

function patch(target, p, checks) {
  if (!obj(p)) throw new Refusal('bad', 'That is not a valid setting');
  const out = {}; for (const k of Object.keys(p)) { if (!Object.hasOwn(checks, k)) throw new Refusal('bad', 'Unknown setting'); if (!checks[k](p[k])) throw new Refusal('bad', `Not a valid value for ${k}`); out[k] = p[k]; }
  return Object.assign(target, out);
}
const bool = v => typeof v === 'boolean', one = l => v => l.includes(v);
export const patchSettings = (s, p) => patch(s, p, {map: v => typeof v === 'string' && /^[a-z0-9_]{1,40}$/.test(v), mapSize: one(SIZES), mode: one(MODES), friendlyFire: bool, unitCap: v => int(v, 50, 2000), reveal: bool});
export const patchOptions = (s, p) => patch(s, p, {onLeave: one(['ai', 'resign']), leaveLevel: one(LEVELS), waitLimit: v => int(v, 5, 600), spectators: bool, pauses: v => int(v, 0, 20), pauseLimit: v => int(v, 5, 900)});
const LOOK = {faction: one(['a', 'v']), side: v => int(v, 0, MAX_SLOTS - 1), color: v => int(v, 0, MAX_SLOTS - 1), start: v => v === null || int(v, 0, MAX_SLOTS - 1)};
export const cleanMe = p => patch({}, p, LOOK);
export const cleanSlot = p => { const q = patch({}, p, {...LOOK, kind: one(['ai', 'open', 'closed']), difficulty: one(LEVELS), name: v => typeof v === 'string'}); if ('name' in q) q.name = text(q.name, 24); return q; };

// What a host says about a saved match. The bytes of it come later, in parts; the server only checks their size and SHA-256
export function cleanSave(q) {
  const bad = (ok, what) => { if (!ok) throw new Refusal('bad', `This save cannot be used (${what})`); }; bad(obj(q), 'form'); bad(typeof q.id === 'string' && /^[a-z0-9]{4,40}$/i.test(q.id), 'id'); bad(int(q.tick, 2, 2 ** 31) && q.tick % 2 === 0, 'time'); bad(int(q.hash, 0, 2 ** 32 - 1), 'state');
  bad(int(q.size, 1, SAVE_MAX), 'size'); bad(typeof q.sum === 'string' && /^[0-9a-f]{64}$/.test(q.sum), 'sum'); bad(Array.isArray(q.teams) && q.teams.length >= 2 && q.teams.length <= MAX_SLOTS, 'teams');
  const teams = q.teams.map(t => { bad(obj(t) && LOOK.faction(t.faction) && LOOK.side(t.side) && LOOK.color(t.color) && LOOK.start(t.start) && (t.ai === null || LEVELS.includes(t.ai)) && bool(t.alive), 'team'); return {name: text(t.name, 24), faction: t.faction, side: t.side, color: t.color, start: t.start, ai: t.ai, alive: t.alive}; }); bad(new Set(teams.map(t => t.side)).size >= 2, 'sides');
  bad(Array.isArray(q.ais) && q.ais.length <= teams.length && q.ais.every(a => Array.isArray(a) && int(a[0], 0, teams.length - 1) && LEVELS.includes(a[1])) && new Set(q.ais.map(a => a[0])).size === q.ais.length, 'computer players'); const settings = patchSettings(defaults(), q.settings);
  return {settings, save: {id: q.id, name: text(q.name, 60) || 'Saved match', tick: q.tick, hash: q.hash, size: q.size, sum: q.sum, teams, ais: q.ais.map(a => [a[0], a[1]])}};
}

// A match command as the simulation gets it: small, flat, plain data. What it means is checked by Sim.checkCmd on every computer in the same way.
const RESERVED = new Set(['ai', 'human', 'resign', 'save']), BADKEY = new Set(['__proto__', 'constructor', 'prototype']);
export function cleanCommand(c) {
  if (!obj(c) || typeof c.k !== 'string' || !/^[a-z][A-Za-z0-9_]{0,23}$/.test(c.k) || RESERVED.has(c.k)) return null;
  let left = 14000;
  const ok = (v, d) => {
    if (--left < 0 || d > 5) return false;
    if (v === null || typeof v === 'boolean') return true; if (typeof v === 'number') return Number.isFinite(v); if (typeof v === 'string') return v.length <= 64;
    if (Array.isArray(v)) return v.every(q => ok(q, d + 1));
    const K = Object.keys(v); return K.length <= 24 && K.every(k => k.length <= 24 && !BADKEY.has(k) && ok(v[k], d + 1));
  };
  return ok(c, 0) ? JSON.stringify(c) : null;
}
// so and so many a second, with room for a burst
export class Bucket {
  constructor(rate, burst) { this.rate = rate; this.burst = this.n = burst; this.t = performance.now(); }
  take(k = 1) { const now = performance.now(); this.n = Math.min(this.burst, this.n + (now - this.t) / 1000 * this.rate); this.t = now; if (this.n < k) return false; this.n -= k; return true; }
}
export function tailscaleAddresses(I = os.networkInterfaces()) { // 100.64.0.0/10 is also used by some internet providers, so the interface has to be Tailscale's: by its name, or by the IPv6 range that only Tailscale uses
  const ts4 = a => { const [x, y] = a.split('.').map(Number); return x === 100 && y >= 64 && y < 128; }, ts6 = a => a.toLowerCase().startsWith('fd7a:115c:a1e0:'), out = [];
  for (const [n, l] of Object.entries(I)) if (/^tailscale/i.test(n) || l.some(q => ts6(q.address))) for (const q of l) if (ts4(q.address) || ts6(q.address)) out.push(q.address); return out.sort((a, b) => a.includes(':') - b.includes(':'));
}
