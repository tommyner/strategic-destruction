// Sound engine: playback, 3D placement, voice limiting, ducking and volume groups. Owned by the sound designer.
// Samples are synthesized by snd_dsp.js (in snd_worker.js when workers are available); snd_game.js adds the match layer
// (acknowledgements, alerts, engines, ambience). No sound files anywhere.
//
// Every weapon method takes an optional last argument `o`: {p: Vector3 (world position, uses setEar), d: distance, v: volume,
// delay: seconds}. All delays and durations are in GAME seconds: they follow setRate(gameSpeed), so sounds stay on the picture
// at 2x/4x. source({f, id, type, dmg}) before a shot picks the faction voice and the calibre; source(null) after it.
//
//   setVolume(v)              master 0..1        setVolume(group, v)   group = 'effects' | 'units' (engines, answers) | 'interface' | 'ambience' | 'master'
//   setRate(speed)            0 when paused      setEar(p, right)      p.y rises with camera height (falloff widens with it)
//   ui(name)                  interface sound    ack(f, cls, kind)     unit answer
//   loop(id, key, gain, pan, rate)  keep a loop running (gain 0 lets it go); duck(depth, hold, release)
import {BANK, TAU, bakeSamples, rng} from './snd_dsp.js';
export {BANK, bakeSamples, rng};
const ex = (t, tau) => Math.exp(-t / tau), at = (t, a) => (t < a ? t / a : 1), lpv = sr => { let y = 0; return (x, fc) => { const w = TAU * fc / sr; return (y += w / (1 + w) * (x - y)); }; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

function impulse(c, dur = 2.6) { // outdoor reverb: sparse early reflections then a darkening diffuse tail
  const sr = c.sampleRate, n = Math.ceil(sr * dur), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch), R = rng(11 + ch * 31), l = lpv(sr);
    for (let i = 0; i < n; i++) { const t = i / sr, fc = 6000 * ex(t, .5) + 300; d[i] = l(R() * 2 - 1, fc) * at(t, .02) * ex(t, .62) * 1.6; }
    for (const [tt, g] of [[.017, .22], [.031, .18], [.052, .14], [.083, .1], [.12, .08], [.19, .05], [.27, .04]]) { const i = Math.round((tt + (R() - .5) * .006) * sr); d[i] += g * (R() < .5 ? -1 : 1); }
  }
  return b;
}

// voice classes: [max sounding at once, weight when the mixer must choose]
const CLASS = {small: [7, .7], gun: [9, 1.2], big: [7, 3], boom: [9, 1.8], fly: [7, .9], hit: [6, .7], roll: [3, .8], air: [3, .8], long: [5, 2]};
const CLS = {mini: 'small', mg: 'small', hmg: 'small', rico: 'hit', clang: 'hit', zap: 'hit', plasmahit: 'hit', splash: 'hit', flak: 'hit', ex0: 'boom', ex1: 'boom', ex2: 'boom', ex3: 'big', nuke: 'long', uw: 'boom', cannonL: 'big', artyL: 'big', arty: 'gun', railL: 'big',
  launch: 'fly', rocket: 'fly', torp: 'fly', roll: 'roll', silo: 'long', collapse: 'long'};
const ACK4 = new Set(['sel', 'move', 'atk', 'build']);
const MAXV = 40, LOOPS = 10;
// what to play while a sample is still being rendered
const STAND = {cannonS: 'mg', cannon: 'ex0', cannonL: 'ex1', arty: 'ex1', artyL: 'ex2', hmg: 'mg', mini: 'mg', flakgun: 'mg', ex1: 'ex0', ex2: 'ex1', ex3: 'ex2', nuke: 'ex3', plasmaL: 'plasma', railL: 'rail'};

export class Snd {
  constructor() {
    this.on = true; this.ctx = null; this.vol = .55; this.vols = {effects: .9, units: .55, interface: .9, ambience: .8}; this.hab = {}; this.V = []; this.banks = {}; this.ear = null; this.earR = null; this.rate = 1;
    this.sos = false; this.last = {}; this.where = {}; this.src = null; this.loops = new Map(); this.pend = new Set(); this.queue = []; this.stats = {played: 0, dropped: 0, stolen: 0, peak: 0};
    // start rendering while the player is still in the menus (needs no audio permission); init() then only wraps the results
    this.raw = []; if (typeof window !== 'undefined' && typeof Worker !== 'undefined') setTimeout(() => { if (!this.sync && !this.ctx) this._warm(); }, 1200);
  }
  get voices() { this._sweep(); return this.V.length; }
  init(ctx) {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume?.(); return; }
    const C = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!ctx && !C) return;
    try {
      const c = this.ctx = ctx || new C(), G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
      // sources -> [small sounds, ducked] / [big sounds] / loops / reverb -> effects; interface; ambience -> master -> glue -> clipper
      this.clip = c.createWaveShaper(); { const n = 4097, k = new Float32Array(n), T = .7; for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 4, a = Math.abs(x); k[i] = Math.sign(x) * (a <= T ? a : T + (.97 - T) * Math.tanh((a - T) / (.97 - T))); } this.clip.curve = k; }
      const pre = G(.25); pre.connect(this.clip); this.clip.connect(c.destination); // the curve covers -4..4
      const post = G(1.05, pre), comp = this.comp = c.createDynamicsCompressor(); comp.threshold.value = -15; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .22; comp.connect(post);
      this.master = G(this.vol, comp);
      const g = this.g = {effects: G(this.vols.effects, this.master), interface: G(this.vols.interface, G(1.75, this.master)), ambience: G(this.vols.ambience, G(1.6, this.master))};
      this.duckG = G(1, g.effects); this.dry = this.duckG; this.big = G(1, g.effects); this.ambDuck = G(1, g.ambience); g.units = G(this.vols.units, this.master); // engines and unit answers: their own slider, treble taken off, so they lie under the battle
      const soft = c.createBiquadFilter(); soft.type = 'highshelf'; soft.frequency.value = 1500; soft.gain.value = -7; this.loopG = G(1.6, soft); this.loopD = G(1, g.units); soft.connect(this.loopD); this.voxG = G(1.6, g.units);
      this.verb = c.createConvolver(); this.verb.buffer = impulse(c); this.verb.connect(G(.3, g.effects));
      const n = c.sampleRate * 2; this.noise = c.createBuffer(1, n, c.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      if (!ctx && typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (this.ctx) document.hidden ? this.ctx.suspend?.() : this.ctx.resume?.(); });
      for (const [k, q] of this.raw) this._put(k, q); this.raw = []; this._warm();
    } catch (e) { console.warn('sound off:', e); this.ctx = null; }
  }
  // ---------- mixer ----------
  setVolume(a, v) {
    if (v === undefined) { v = a; a = 'master'; } v = clamp(+v || 0); const t = this.ctx?.currentTime;
    if (a === 'master') this.vol = v; else if (a in this.vols) this.vols[a] = v; else return;
    const n = a === 'master' ? this.master : this.g?.[a]; if (n) n.gain.setTargetAtTime(v, t, .02);
  }
  getVolume(a = 'master') { return a === 'master' ? this.vol : this.vols[a]; }
  setRate(r) { this.rate = r > 0 ? r : 0; } // game speed; keeps timed sounds on the picture
  setEar(p, right) {
    if (p) { const e = this.ear || (this.ear = {x: 0, y: 0, z: 0}); e.x = p.x; e.y = p.y; e.z = p.z; } else this.ear = null;
    if (right) { const e = this.earR || (this.earR = {x: 1, y: 0, z: 0}); e.x = right.x; e.y = right.y; e.z = right.z; } else this.earR = null;
  }
  source(s) { this.src = s || null; }
  // loudness (0..1) of something at distance d. The full-volume radius grows with camera height; zooming out softens the lot.
  fall(d) { const h = this.ear ? clamp(this.ear.y, 14, 420) : 45, ref = Math.max(30, h * 1.15); return Math.pow(1 + Math.max(0, d - ref) / (90 + ref * .9), -1.35) * Math.min(1, Math.pow(60 / h, .3)); }
  duck(depth, hold = .15, rel = .6) { // depth: what is left of everything else, 0..1
    if (!this.live()) return; const c = this.ctx, t = c.currentTime; if (this.dk && t < this.dk.until && this.dk.depth <= depth) return; this.dk = {depth, until: t + hold + rel};
    for (const [n, k] of [[this.duckG, depth], [this.ambDuck, Math.min(1, depth * .8)], [this.loopD, depth]]) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(k, t, .018); n.gain.setTargetAtTime(1, t + hold, rel); }
  }
  live() { return this.on && this.ctx && this.ctx.state !== 'closed'; }
  _sweep() { const t = this.ctx ? this.ctx.currentTime : 0, V = this.V; let w = 0; for (let i = 0; i < V.length; i++) if (V[i].t1 > t) V[w++] = V[i]; V.length = w; }
  // may a voice of this class and loudness start at time t? Quieter or older ones make room, never louder ones.
  _room(cls, w, t, dur) {
    const V = this.V, C = CLASS[cls] || CLASS.gun; w *= C[1]; let n = 0, all = 0, wc = null, wa = null, j = 0; const now = this.ctx.currentTime;
    for (let i = 0; i < V.length; i++) if (V[i].t1 > now) V[j++] = V[i]; V.length = j; if (j > 400) return null; // finished voices leave; a guard for absurd bursts
    for (const v of V) { if (v.t0 > t + .03 || v.t1 < t) continue; const k = v.w * (1 - .75 * clamp((t - v.t0) / v.dur)); v.k = k; all++; if (!wa || k < wa.k) wa = v; if (v.cls === cls) { n++; if (!wc || k < wc.k) wc = v; } }
    const vic = n >= C[0] ? wc : all >= MAXV ? wa : null;
    if (vic) { if (vic.k >= w) { this.stats.dropped++; return null; } this._cut(vic, t); this.stats.stolen++; }
    if (all + 1 > this.stats.peak) this.stats.peak = Math.min(MAXV, all + 1);
    const v = {cls, w, t0: t, t1: t + dur, dur, head: null, srcs: []}; V.push(v); return v;
  }
  _cut(v, t) { const t0 = Math.max(this.ctx.currentTime, t); v.t1 = t0; if (v.head) v.head.gain.setTargetAtTime(0, t0, .012); for (const s of v.srcs) try { s.stop(t0 + .08); } catch (e) { /* already over */ } }
  // where and how loud: {g, d, pan, t}
  _place(o) {
    let g = o.v ?? 1, d = o.d ?? null, pan = 0;
    if (o.p && this.ear) {
      const e = this.ear, dx = o.p.x - e.x, dy = o.p.y - e.y, dz = o.p.z - e.z; if (d == null) d = Math.hypot(dx, dy, dz);
      if (this.earR) pan = clamp((dx * this.earR.x + dy * this.earR.y + dz * this.earR.z) / Math.max(1, d, 60) * .85, -1, 1);
    }
    if (d != null) g *= this.fall(d);
    return {g, d, pan, t: this.ctx.currentTime + (o.delay || 0) / Math.max(.25, this.rate || 1) + (this.sos && d ? d / 343 : 0)};
  }
  // output chain for one voice: gain -> (air absorption) -> (pan) -> dry + reverb send
  _chain(q, send, big) {
    const c = this.ctx, head = c.createGain(), d = q.d; let node = head, wet = send; head.gain.value = q.g;
    if (d != null) { const e = Math.max(0, d - (this.ear ? this.ear.y * .8 : 0)), lp = 22000 / (1 + e / 120); wet += e / 620; if (lp < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = .5; node.connect(f); node = f; } }
    if (Math.abs(q.pan) > .03 && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = q.pan; node.connect(p); node = p; }
    node.connect(big ? this.big : this.duckG); if (wet > .02) { const s = c.createGain(); s.gain.value = Math.min(.85, wet); node.connect(s); s.connect(this.verb); }
    return head;
  }
  // voice for the live (non-sample) sounds; null when the mixer has no room
  bus(o = {}, send = .25, dur = 1, cls = 'air') { const q = this._place(o); if (q.g < .015) return null; const v = this._room(cls, q.g, q.t, dur); if (!v) return null; v.head = this._chain(q, send, false); return {head: v.head, t: q.t, v}; }
  // ---------- samples ----------
  _put(key, r) { if (!this.ctx) { this.raw.push([key, r]); return null; } const b = this.ctx.createBuffer(1, r.data.length, r.sr); b.copyToChannel(r.data, 0); b.g = r.g; (this.banks[key] ||= []).push(b); return b; }
  _worker() {
    if (this.wk !== undefined) return this.wk; this.wk = null;
    try {
      const w = new Worker(new URL('./snd_worker.js', import.meta.url), {type: 'module'});
      w.onmessage = e => { const m = e.data; this.pend.delete(m.key + m.variant); if (m.data) this._put(m.key, m); this._pump(); };
      w.onerror = () => { this.wk = null; this.pend.clear(); this.queue = []; this.rest = []; this.asked = new Set(); setTimeout(() => this._warm(), 60); }; this.wk = w;
    } catch (e) { this.wk = null; }
    return this.wk;
  }
  want(key, front = false) { // ask for all variants of a sample
    if (!BANK[key] || (this.asked ||= new Set()).has(key)) return; this.asked.add(key); const L = []; for (let i = 0; i < BANK[key][1]; i++) L.push([key, i]);
    // the first variant of everything comes before the second of anything
    if (front) this.queue.unshift(...L); else { this.queue.push(L[0]); (this.rest ||= []).push(...L.slice(1)); } this._pump();
  }
  _pump() {
    if (this.sync) return; const w = this._worker(), sr = this.ctx?.sampleRate || 48000;
    if (w) { while (this.pend.size < 2) { const n = this.queue.shift() || this.rest?.shift(); if (!n) return; if (this.pend.has(n[0] + n[1])) continue; this.pend.add(n[0] + n[1]); w.postMessage({key: n[0], variant: n[1], sr}); } }
    else if (!this.tick && this.ctx) { const n = this.queue.shift() || this.rest?.shift(); if (!n) return; this.tick = setTimeout(() => { this.tick = 0; if (this.ctx) this._put(n[0], bakeSamples(n[0], this.ctx.sampleRate, n[1])); this._pump(); }, 60); } // no worker: one at a time in quiet moments
  }
  _warm() {
    const B = 'mg cannonS ex0 ex1 cannon rocket launch rico clang flak mini hmg arty ex2 splash plasma plasmahit zap flakgun sniper rail beam mortar cannonL roll torp uw ex3 collapse artyL plasmaL railL railup silo nuke'.split(' ');
    for (const k of ['ui_select', 'ui_order', 'ui_click', 'ui_place', 'ui_tab', 'ui_error', 'ui_speed', 'ui_start', 'ui_done', ...['a', 'v'].flatMap(f => ['sel', 'move', 'build', 'atk'].map(q => `vox_${f}_commander_t1_${q}`))]) this.want(k); for (const k of B) if (BANK[k]) this.want(k); else { this.want(k + '_a'); this.want(k + '_v'); }
  }
  bank(key, all = false) { // sample list for a key, rendering it on the spot (tools and offline rendering)
    const out = this.banks[key] ||= [], nv = BANK[key][1]; while (out.length < nv) { this._put(key, bakeSamples(key, this.ctx.sampleRate, out.length)); if (!all) break; } return out;
  }
  _buf(key) {
    let b = this.banks[key]; if (b?.length) return b[Math.floor(Math.random() * b.length)]; if (this.sync) return this.bank(key, true)[0];
    if (BANK[key] && !this.asked?.has(key)) this.want(key, true); const i = key.lastIndexOf('_'), base = i > 0 ? key.slice(0, i) : key, f = i > 0 ? key.slice(i) : '';
    for (const k of [base + (f === '_v' ? '_a' : '_v'), STAND[base] + f, STAND[base], STAND[base] + '_a', 'ex0']) { b = this.banks[k]; if (b?.length) return b[0]; } return null;
  }
  // key may be a family name ('cannon'); the faction voice comes from o.f or source()
  play(key, o = {}) {
    if (!this.live()) return false; const base = key; if (!BANK[key]) { key += (o.f ?? this.src?.f) === 'v' ? '_v' : '_a'; if (!BANK[key]) return false; }
    const q = this._place(o); if (q.g < .015) return false;
    // the same sound twice within a few milliseconds and metres is one event told twice, not two events
    const gap = o.gap ?? .012, lt = this.last[base]; if (gap && lt !== undefined && Math.abs(q.t - lt) < gap) { const w = this.where[base]; if (!o.p || !w || (o.p.x - w.x) ** 2 + (o.p.z - w.z) ** 2 < 900 || Math.abs(q.t - lt) < .004) return false; }
    const b = this._buf(key); if (!b) return false;
    const rt = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * (o.jit ?? .05)), lv = b.g * (o.gain ?? 1), cls = o.cls || CLS[base] || 'gun', v = this._room(cls, q.g * lv * 4, q.t, b.duration / rt); if (!v) return false;
    this.last[base] = q.t; if (o.p) { const w = this.where[base] ||= {x: 0, z: 0}; w.x = o.p.x; w.z = o.p.z; }
    // the ear gets used to a sound that keeps repeating: the same gun over and over sinks into the background, a new one stands out
    if (cls !== 'big' && cls !== 'long') { const h = this.hab[key] || (this.hab[key] = {n: 0, t: q.t}); h.n = h.n * Math.exp(-Math.max(0, q.t - h.t) / 1.6); h.t = q.t; q.g *= Math.max(.38, 1 / (1 + .13 * h.n)); h.n++; }
    q.g *= lv * (1 + (Math.random() * 2 - 1) * (o.vj ?? .1)); const c = this.ctx, s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rt;
    v.head = this._chain(q, o.send ?? .25, cls === 'big' || cls === 'long'); v.srcs.push(s); s.connect(v.head); s.start(q.t); this.stats.played++; return true;
  }
  // rolling echo of a big gun or blast: hardly there up close, dominant far away
  roll(k, o = {}) { if (!this.live()) return; const q = this._place(o), far = q.d == null ? .2 : clamp((q.d - 60) / 450); this.play('roll', {send: .5, jit: .12, ...o, rate: 1.15 - .2 * k, v: (o.v ?? 1) * k * (.35 + 1.4 * far), delay: (o.delay || 0) + .1, gap: .4}); }
  // continuous sound, called every frame or so; the loop fades in, follows gain/pan/rate and is released at gain 0
  loop(id, key, gain, pan = 0, rate = 1, group = 'effects') {
    if (!this.live()) return; const c = this.ctx, t = c.currentTime; let L = this.loops.get(id);
    if (!L) {
      if (gain < .02) return; if (group === 'effects') { let n = 0; for (const x of this.loops.values()) if (x.group === 'effects') n++; if (n >= LOOPS) return; }
      const b = this.banks[key]?.[0] || (this.sync ? this._buf(key) : null); if (!b) { this.want(key, true); return; }
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); const p = c.createStereoPanner ? c.createStereoPanner() : null; (p ? g.connect(p) : g).connect(group === 'ambience' ? this.ambDuck : this.loopG); s.start(t, Math.random() * b.duration); L = {s, g, p, lv: b.g, group, off: 0}; this.loops.set(id, L);
    }
    const tc = group === 'ambience' ? .8 : .35; L.g.gain.setTargetAtTime(gain * L.lv, t, tc); L.p?.pan.setTargetAtTime(clamp(pan, -1, 1), t, .1); L.s.playbackRate.setTargetAtTime(rate, t, .15);
    if (gain >= .02) L.off = 0; else if (!L.off) L.off = t; else if (t - L.off > tc * 5) { L.s.stop(); this.loops.delete(id); }
  }
  stopLoops() { if (!this.ctx) return; const t = this.ctx.currentTime; for (const L of this.loops.values()) { L.g.gain.setTargetAtTime(0, t, .08); try { L.s.stop(t + .5); } catch (e) { /* over */ } } this.loops.clear(); }
  // ---------- interface ----------
  flat(key, o = {}) { // centred, never ducked, never dropped by the battle; at most 5 at once
    if (!this.live()) return false; const c = this.ctx, t = c.currentTime + (o.delay || 0), gap = o.gap ?? .05; if (this.last[key] !== undefined && t - this.last[key] < gap) return false;
    this.uiEnd = (this.uiEnd || []).filter(x => x > t); if (this.uiEnd.length >= 5) return false; const b = this.banks[key]?.length ? this._bufOwn(key) : this.sync ? this._buf(key) : null; if (!b) { this.want(key, true); return false; }
    this.last[key] = t; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = o.rate ?? 1; g.gain.value = b.g * (o.v ?? 1); s.connect(g).connect(o.units ? this.voxG : this.g.interface); s.start(t); this.uiEnd.push(t + b.duration); return true;
  }
  _bufOwn(k) { const b = this.banks[k]; return b[Math.floor(Math.random() * b.length)]; }
  ui(name, o) { return this.flat('ui_' + name, o); }
  ack(f, cls, kind = 'sel', o) { return this.flat(`ack_${f === 'v' ? 'v' : 'a'}_${cls}_${kind}`, {units: 1, gap: .12, rate: 1 + (Math.random() - .5) * .05, ...o}); }
  // unit answer by type ('light_tank', 'commander_t2'); until that sample is rendered the class answer stands in
  voice(f, id, cls, kind = 'sel', o) { const F = f === 'v' ? 'v' : 'a', k = `vox_${F}_${id}_${kind}`; if (!BANK[k]) return this.ack(F, cls, kind, o); if (!this.banks[k]?.length && !this.sync) { this.want(k, true); return this.ack(F, cls, ACK4.has(kind) ? kind : 'sel', o); } return this.flat(k, {units: 1, gap: .12, rate: 1 + (Math.random() - .5) * .06, ...o}); }
  // live noise / tone helpers (o routes them through bus())
  nz(dur, f0, f1, q, vol, type = 'lowpass', delay = 0, o) {
    if (!this.live()) return; const B = this.bus({...o, delay: (o?.delay || 0) + delay}, o?.send ?? .2, dur); if (!B) return; const c = this.ctx, {head, t} = B;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(.0005, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, dur * .1)); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    s.connect(f).connect(g).connect(head); s.start(t, Math.random()); s.stop(t + dur + .05); B.v.srcs.push(s);
  }
  tone(dur, f0, f1, vol, type = 'sine', delay = 0, o) {
    if (!this.live()) return; const B = this.bus({...o, delay: (o?.delay || 0) + delay}, o?.send ?? .2, dur); if (!B) return; const c = this.ctx, {head, t} = B;
    const s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(.0005, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.008, dur * .1)); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    s.connect(g).connect(head); s.start(t); s.stop(t + dur + .05); B.v.srcs.push(s);
  }
  // game seconds -> real seconds, never shorter than min
  _d(sec, min = .12) { return Math.max(min, sec / Math.max(.25, this.rate || 1)); }

  // ---------- explosions ----------
  boom(sc = 1, o = {}) {
    if (sc < .2) return; // the tiny marker burst of a homing hit; its real blast follows in the same frame
    const k = sc < .8 ? 0 : sc < 1.6 ? 1 : sc < 2.7 ? 2 : 3, b = [.45, 1.2, 2.1, 3.5][k], hit = this.play('ex' + k, {send: .28, rate: clamp(1.02 - (sc - b) * (k === 3 ? .05 : .14), .78, 1.2), gap: .035, ...o, v: (o.v ?? 1) * clamp(.75 + .35 * sc / b, .7, 1.3)});
    if (hit && k >= 2) { this.roll(k === 3 ? 1 : .6, o); if (k === 3) { const g = this._place(o).g; if (g > .3) this.duck(1 - .5 * Math.min(1, g), .12, .35); } }
  }
  explosion(size = 1, o) { this.boom(size, o); }
  uwBoom(sc = 1, o) { this.play('uw', {send: .25, v: Math.min(1.4, .7 + sc * .2), rate: 1.12 - Math.min(.3, sc * .07), gap: .04, ...o}); }
  splash(sc = 1, o) { this.play('splash', {send: .22, v: Math.min(1.5, .5 + sc * .3), rate: 1.18 - Math.min(.35, sc * .08), gap: .05, ...o}); }
  collapse(o) { this.play('collapse', {send: .4, ...o}); }
  nuke(o) { if (this.play('nuke', {send: .6, jit: 0, vj: 0, ...o})) this.duck(.22, 1.2, 1.2); }
  mine(o = {}) { if (o.water) this.uwBoom(1.8, {rate: 1.15, ...o}); else this.play('ex1', {send: .3, rate: 1.12, ...o}); this.play('clang', {send: .3, rate: .7, v: .6, ...o}); }
  thunder(o = {}) { this.play('roll', {send: .6, cls: 'long', rate: 1.25, gain: 1.8, gap: .5, ...o}); }
  // ---------- guns. With source() the calibre follows the weapon's damage ----------
  shot(o = {}) { const s = this.src, d = s?.dmg ?? 12, k = s?.id === 'gatling_tower' || s?.id === 'light_gunship' || s?.id === 'heavy_gunship' || d < 8 ? 'mini' : d > 13 ? 'hmg' : 'mg'; this.play(k, {send: .22, gap: .03, ...o}); }
  mg(o) { this.play('mg', {send: .22, gap: .03, ...o}); }
  hmg(o) { this.play('hmg', {send: .25, ...o}); }
  cannon(o = {}) { const d = this.src?.dmg ?? 200, k = d < 150 ? 'cannonS' : d < 450 ? 'cannon' : 'cannonL'; if (this.play(k, {send: .3, gap: .03, rate: k === 'cannonS' ? 1.1 - d / 1000 : 1, ...o}) && k === 'cannonL') this.roll(.6, o); }
  arty(o = {}) {
    const s = this.src, d = s?.dmg ?? 900; if (s?.id === 'mortar_battery') return this.mortar(o);
    const L = d >= 1000; if (this.play(L ? 'artyL' : 'arty', {send: .4, jit: .03, gap: .03, rate: L ? 1.08 - Math.min(.2, d / 25000) : 1.12 - Math.min(.16, d / 6000), v: L ? 1 : clamp(.7 + d / 2000, .7, 1.1), ...o})) this.roll(L ? 1 : .55, o);
  }
  sniper(o) { this.play('sniper', {send: .45, ...o}); }
  flakGun(o) { this.play('flakgun', {send: .3, gap: .03, ...o}); }
  flak(o) { this.play('flak', {send: .4, gap: .03, ...o}); }
  mortar(o) { this.play('mortar', {send: .35, ...o}); }
  depthCharge(o) { this.play('mortar', {send: .3, rate: .8, ...o}); }
  // o.charge: game seconds of charge-up before the crack (0 = the slug leaves now)
  rail(o = {}) { const big = (this.src?.dmg ?? 0) >= 2000, c = o.charge || 0; if (c > 0) this.play('railup', {send: .2, ...o, rate: .36 / this._d(c, .06), jit: 0}); this.play(big ? 'railL' : 'rail', {send: .4, ...o, delay: (o.delay || 0) + c}); }
  railArty(o) { if (this.play('railL', {send: .45, jit: .03, ...o})) this.roll(.9, o); }
  continental(o) { if (this.play('artyL', {send: .55, rate: .72, jit: 0, v: 1.7, cls: 'long', ...o})) { this.play('ex3', {send: .5, rate: .72, v: .8, ...o}); this.roll(1.6, o); if (this._place(o || {}).g > .2) this.duck(.4, .35, .8); } }
  plasma(o = {}) { const d = this.src?.dmg ?? 500, L = d >= 1400; this.play(L ? 'plasmaL' : 'plasma', {send: .3, jit: .06, gap: .03, ...o, rate: (o.rate ?? 1) * (L ? 1.05 - Math.min(.2, d / 20000) : 1.1 - d / 7000)}); }
  plasmaHit(o) { this.play('plasmahit', {send: .35, gap: .03, ...o}); }
  // a machine-gun burst scheduled at audio precision: n rounds at `rate` per second
  mgBurst(n = 12, rate = 11, o = {}) { let t = o.delay || 0; for (let i = 0; i < n; i++) { this.play(o.cal || 'mg', {send: .22, ...o, rate: 1, delay: t, gap: 0, jit: .045}); t += 1 / rate * (1 + (Math.random() - .5) * .1); } }
  motor(dur = 1.5, o) { // rotary barrel spin-up, run, spin-down
    if (!this.live()) return; dur = this._d(dur, .2); const B = this.bus(o, .15, dur + .7); if (!B) return; const c = this.ctx, {head, t} = B, osc = c.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(30, t); osc.frequency.exponentialRampToValueAtTime(170, t + Math.min(.3, dur * .5)); osc.frequency.setValueAtTime(170, t + dur); osc.frequency.exponentialRampToValueAtTime(35, t + dur + .6);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.05, t + Math.min(.25, dur * .5)); g.gain.setValueAtTime(.05, t + dur); g.gain.exponentialRampToValueAtTime(.001, t + dur + .6);
    osc.connect(f).connect(g).connect(head); osc.start(t); osc.stop(t + dur + .7); B.v.srcs.push(osc);
  }
  chaingun(dur = 1.5, o = {}) { this.motor(dur, o); const rate = o.rate || 26, n = Math.floor(dur * rate); for (let i = 0; i < n; i++) this.play(o.cal || 'mini', {send: .22, ...o, rate: 1, delay: (o.delay || 0) + .22 + i / rate, gap: 0, jit: .035, vj: .08}); }
  minigun(dur, o) { this.chaingun(dur, o); }
  gatling(dur = 1.4, o = {}) { this.motor(dur + .25, o); const rate = 24, n = Math.floor(dur * rate); for (let i = 0; i < n; i++) this.play('mini', {send: .25, v: 1.2, ...o, rate: .86, delay: (o.delay || 0) + .28 + i / rate, gap: 0, jit: .03, vj: .08}); }
  // ---------- rockets, missiles, torpedoes ----------
  missile(o = {}) { const d = this.src?.dmg ?? 200, S = d < 150; this.play(S ? 'rocket' : 'launch', {send: .3, gap: .03, jit: .08, rate: S ? .92 : 1.08 - Math.min(.35, d / 3000), ...o}); }
  missileLaunch(o) { this.missile(o); }
  rocket(o) { this.play('rocket', {send: .28, gap: .02, jit: .1, ...o}); }
  torpedoLaunch(o) { this.play('torp', {send: .2, gap: .04, rate: 1.1 - Math.min(.3, (this.src?.dmg ?? 300) / 8000), ...o}); }
  interceptor(o) { this.play('launch', {send: .4, rate: 1.45, gap: .04, v: 1.3, ...o}); this.tone(.35, 700, 2600, .05, 'sine', 0, o); }
  interceptHit(o = {}) { this.play('flak', {send: .5, rate: .7, v: 1.8, gap: .3, ...o}); } // fx.explode adds the blast
  siloLaunch(o) { this.play('silo', {send: .45, jit: 0, ...o}); }
  doomsdayLaunch(o) { if (this.play('silo', {send: .55, jit: 0, rate: .74, v: 1.5, ...o})) this.duck(.45, 1.5, 1.5); this.rumble(8, .4, o); }
  doomsdayImpact(o = {}) { this.play('nuke', {send: .7, jit: 0, vj: 0, rate: .72, v: 1.6, ...o}); this.play('nuke', {send: .7, jit: 0, rate: .52, v: 1, gap: 0, ...o, delay: 1.6 * (this.rate || 1)}); this.rumble(18, .5, o); this.duck(.1, 3.5, 2.5); }
  // ---------- impacts ----------
  zap(o) { this.play('zap', {send: .35, gap: .03, ...o}); }
  shieldHit(o) { this.zap(o); }
  ricochet(o) { this.play('rico', {send: .25, jit: .12, gap: .06, ...o}); }
  clang(o) { this.play('clang', {send: .28, gap: .05, ...o}); }
  armorHit(o) { this.clang(o); }
  shieldUp(o) { this.tone(.9, 90, 420, .14, 'sine', 0, o); this.tone(.9, 180, 850, .05, 'triangle', 0, o); }
  shieldDown(o) { this.play('zap', {send: .5, rate: .55, v: 1.6, gap: .1, ...o}); this.tone(.8, 420, 60, .14, 'sawtooth', 0, o); }
  // ---------- long live sounds ----------
  laser(dur = 1.5, o) { // sustained beam: faction loop with an ignition snap, exactly as long as the beam is drawn
    if (!this.live()) return; const s = this.src, d = s?.dmg ?? 200; dur = this._d(dur, .09); const B = this.bus(o, .22, dur + .08, 'gun'); if (!B) return; const c = this.ctx, {head, t, v} = B, b = this._buf('beam_' + (s?.f === 'v' ? 'v' : 'a')); if (!b) return;
    const n = c.createBufferSource(), g = c.createGain(), k = b.g * (.8 + Math.min(1.8, d / 1500)); n.buffer = b; n.loop = true; n.playbackRate.value = 1.12 - Math.min(.5, d / 9000) + (Math.random() - .5) * .04; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k * 1.8, t + .006); g.gain.exponentialRampToValueAtTime(k, t + .06); g.gain.setValueAtTime(k, t + Math.max(.07, dur)); g.gain.linearRampToValueAtTime(0, t + dur + .07);
    n.connect(g).connect(head); n.start(t, Math.random() * .5); n.stop(t + dur + .1); v.srcs.push(n);
  }
  whoosh(d = 1, o) {
    if (!this.live()) return; d = this._d(d); const B = this.bus(o, .25, d); if (!B) return; const c = this.ctx, {head, t} = B, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.3; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + d * .55); f.frequency.exponentialRampToValueAtTime(700, t + d);
    const g = c.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.2, t + d * .4); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(head); s.start(t, Math.random()); s.stop(t + d + .05); B.v.srcs.push(s);
  }
  whistle(d = 1, o) { // falling shell or bomb: descending tone with wobble and wind, louder until the moment of impact, then cut
    if (!this.live()) return; d = this._d(d, .05); if (d < .16) return; const B = this.bus(o, .15, d); if (!B) return; const c = this.ctx, {head, t} = B, f0 = (o?.f ?? 1700) * (1 + (Math.random() - .5) * .1);
    const osc = c.createOscillator(); osc.frequency.setValueAtTime(f0, t); osc.frequency.exponentialRampToValueAtTime(f0 * .28, t + d);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 6.5; lg.gain.value = f0 * .012; lfo.connect(lg).connect(osc.frequency);
    const g = c.createGain(); g.gain.setValueAtTime(.004, t); g.gain.exponentialRampToValueAtTime(.05, t + d * .92); g.gain.linearRampToValueAtTime(0, t + d); osc.connect(g).connect(head);
    const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); n.buffer = this.noise; n.loop = true; nf.type = 'bandpass'; nf.Q.value = 1.5; nf.frequency.setValueAtTime(3000, t); nf.frequency.exponentialRampToValueAtTime(1100, t + d); ng.gain.setValueAtTime(.002, t); ng.gain.exponentialRampToValueAtTime(.05, t + d * .92); ng.gain.linearRampToValueAtTime(0, t + d); n.connect(nf).connect(ng).connect(head);
    for (const s of [osc, lfo, n]) { s.start(t); s.stop(t + d + .05); B.v.srcs.push(s); }
  }
  rumble(dur = 8, vol = .5, o) { // very low rolling thunder that swells and dies away
    if (!this.live()) return; const B = this.bus(o, .3, dur, 'long'); if (!B) return; const c = this.ctx, {head, t} = B, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = .45;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(240, t); f.frequency.exponentialRampToValueAtTime(80, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(1.2, dur * .15)); g.gain.exponentialRampToValueAtTime(vol * .45, t + dur * .5); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(head); s.start(t, Math.random()); s.stop(t + dur + .05); B.v.srcs.push(s);
  }
  alarm(dur = 4, o) { // two-tone warning horn for `dur` game seconds. Returns {stop()}: call it when the missile is shot down
    const no = {stop() {}}; if (!this.live()) return no; dur = this._d(dur, .5); const B = this.bus(o, .4, dur, 'long'); if (!B) return no; const c = this.ctx, {head, t} = B, a = c.createOscillator(), b = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.frequency.value = 1500;
    for (let k = 0; k < dur; k += .9) for (const [d, fr] of [[0, 392], [.45, 311]]) { a.frequency.setValueAtTime(fr, t + k + d); b.frequency.setValueAtTime(fr * .5, t + k + d); }
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.07, t + .1); g.gain.setValueAtTime(.07, t + dur - .2); g.gain.exponentialRampToValueAtTime(.001, t + dur); a.connect(f); b.connect(f); f.connect(g).connect(head); for (const s of [a, b]) { s.start(t); s.stop(t + dur + .05); B.v.srcs.push(s); }
    return {stop: () => { if (B.v.t1 > c.currentTime) this._cut(B.v, c.currentTime); }};
  }
  nano(dur = .6, o) { // soft construction shimmer for a single spray (the match uses the 'nano' loops instead)
    if (!this.live()) return; const now = this.ctx.currentTime; if (now - (this.last.nano || -9) < .22) return; this.last.nano = now; dur = this._d(dur, .2); this.nz(dur, 2600, 4200, 5, .035, 'bandpass', 0, o); this.tone(dur, 620 + Math.random() * 160, 900, .012, 'triangle', 0, o);
  }
  jet(d = 3, o) { // fly-by with doppler: rising then falling roar plus a turbine whine
    if (!this.live()) return; d = this._d(d, .4); const B = this.bus(o, .25, d, 'long'); if (!B) return; const c = this.ctx, {head, t} = B;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .9;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1600, t + d * .45); f.frequency.exponentialRampToValueAtTime(380, t + d);
    const g = c.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.32, t + d * .45); g.gain.exponentialRampToValueAtTime(.001, t + d);
    s.connect(f).connect(g).connect(head); s.start(t, Math.random()); s.stop(t + d + .05);
    const osc = c.createOscillator(); osc.type = 'sawtooth'; osc.frequency.setValueAtTime(2300, t); osc.frequency.setValueAtTime(2300, t + d * .4); osc.frequency.exponentialRampToValueAtTime(1250, t + d * .6);
    const lf = c.createBiquadFilter(); lf.type = 'lowpass'; lf.frequency.value = 2600;
    const g2 = c.createGain(); g2.gain.setValueAtTime(.001, t); g2.gain.exponentialRampToValueAtTime(.025, t + d * .45); g2.gain.exponentialRampToValueAtTime(.001, t + d);
    osc.connect(lf).connect(g2).connect(head); osc.start(t); osc.stop(t + d + .05);
  }
}
