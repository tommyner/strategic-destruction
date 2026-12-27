// Landing, parking and take-off of every aircraft (called by fly() of the sim), repair pads and carrier decks.
// e.down: 0 flies, 1 stands on the ground, a pad, a deck or the water, 2 climbs away.   e.dock: where it lands or stands: {k: 'land'|'sea'|'host', x, y, z, yaw, host, slot}
// e.stay: the player wants it to keep circling.   order 'land' {x, z}: land there.   order 'dock' {target, auto}: land on that pad or carrier and get repaired.
import {DMath as Math} from './dmath.js'; // same bits in every browser
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const DEEP = -2.5, REACH = 230, IDLE = 6, LOW = .35;
// deck height and parking places in metres, in the host's own directions (x, z): small ones first, then the places large aircraft use
export const DECK = {
  air_pad: {a: {y: 1.25, slots: [[-6, 7.2], [6.2, -6.2], [6, 7.2], [-6.2, -6.2], [0, -3]]}, v: {y: 1.15, slots: [[-6.2, 6.2], [6.2, -6.2], [6.2, 6.2], [-6.2, -6.2], [0, -3]]}, n: 4},
  carrier: {a: {y: 5.7, slots: [[-1.9, -20], [3.6, -14], [5.4, -4.8], [4.4, 3.8], [-1.6, 10.8], [1, 19.6], [0, -16], [-.5, 17], [5.6, -2]]}, v: {y: 3.5, slots: [[-4.8, -19.5], [4.8, -16.8], [-4.8, 2.2], [4.8, 3.2], [-4, 11.5], [3.8, 12.4], [0, 4.4], [0, 18.9], [0, -20.5]]}, n: 6}
};
export const deckOf = e => DECK[e.type]?.[e.f] || null;
export const fits = (e, h) => e.def.size <= (h.type === 'air_pad' ? 30 : 34); // the giants are too large for any deck
export const aboard = (s, h) => s.list.filter(o => o.alive && o.down === 1 && o.dock?.host === h.id);
const at = (h, x, z) => { const a = Math.sin(h.yaw), c = Math.cos(h.yaw); return [h.x + a * z + c * x, h.z + c * z - a * x]; };
const water = (s, x, z, r) => { if (!s.inBounds(x, z, r + 12) || s.ground(x, z) > DEEP) return false; for (let i = 0; i < 8; i++) { const a = i * .785, c = Math.cos(a) * r, n = Math.sin(a) * r; if (s.ground(x + c, z + n) > DEEP || s.ground(x + c * .5, z + n * .5) > DEEP) return false; } return true; };

// may this factory build seaplanes: it floats itself, or open water is close by
export function seaNear(s, f) {
  if (f.wet) return true; if (f.seaNear !== undefined) return f.seaNear; let ok = false;
  for (let r = 40; r <= 260 && !ok; r += 28) for (let i = 0; i < 16 && !ok; i++) ok = water(s, f.x + Math.cos(i * .393) * r, f.z + Math.sin(i * .393) * r, 24);
  return f.seaNear = ok;
}
const docks = (s, e) => { if (s.dockT !== s.t) { s.dockT = s.t; s.dockL = s.list.filter(o => o.alive && o.dock); } return s.dockL.filter(o => o !== e && o.alive && o.dock); };
// a free place on this pad or carrier, or null. spare: leave that many places for damaged ones
function slotOn(s, e, h, spare = 0) {
  const D = deckOf(h); if (!D || !h.alive || h.built < 1 || h.upgrade || !s.ally(h.team, e.team)) return null; const sz = e.def.size, n = DECK[h.type].n, on = docks(s, e).filter(o => o.dock.host === h.id), big = sz > 15.5;
  if (on.length + spare >= n || !fits(e, h)) return null; const cap = q => Math.min(22, q), take = i => on.every(o => { const j = o.dock.slot; if (i === j) return false; if (i < n && j < n && sz < 13.6 && o.def.size < 13.6) return true; const [a, b] = D.slots[j], [c, d] = D.slots[i]; return Math.hypot(a - c, b - d) >= (cap(sz) + cap(o.def.size)) * .425; });
  for (let i = big ? n : 0; i < (big ? D.slots.length : n); i++) if (take(i)) return i; if (big && sz < 17) for (let i = 0; i < n; i++) if (take(i)) return i; return null;
}
const hostDock = (h, i) => ({k: 'host', host: h.id, slot: i, x: h.x, y: h.y, z: h.z, yaw: h.yaw});
export function nearestHost(s, e, x, z, R, spare = 0) {
  let best = null, bd = R; for (const h of s.list) { if (!DECK[h.type] || !h.alive || !s.ally(h.team, e.team)) continue; const q = Math.hypot(h.x - x, h.z - z); if (q >= bd) continue; const i = slotOn(s, e, h, spare); if (i !== null) { best = [h, i]; bd = q; } } return best;
}
// open flat ground near (x, z): places lie on a grid, so parked aircraft form rows with gaps between them
function field(s, e, x, z, R) {
  const d = e.def, sz = d.size, g = [13, 19, 27, 34, 48].find(q => q >= sz * 1.15) || 52, r = sz * .5, W = s.w, D = docks(s, e), L = [], ci = Math.round(x / g), cj = Math.round(z / g), n = Math.ceil(R / g);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const px = (ci + i) * g, pz = (cj + j) * g, q = Math.hypot(px - x, pz - z); if (q <= R) L.push([q, px, pz]); } L.sort((a, b) => a[0] - b[0]);
  for (const F of [.05, .13]) for (const [, px, pz] of L) { // level ground first, gentle slopes only when there is none
    if (!s.inBounds(px, pz, sz + 14)) continue; let lo = s.ground(px, pz), hi = lo; if (lo < .6) continue;
    for (let a = 0; a < 8 && hi - lo < sz * F; a++) for (const k of [.5, 1]) { const h = s.ground(px + Math.cos(a * .785) * r * k, pz + Math.sin(a * .785) * r * k); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi - lo >= sz * F || lo < .6) continue;
    if (D.some(o => o.dock.k === 'land' && Math.hypot(o.dock.x - px, o.dock.z - pz) < (sz + o.def.size) * .52 + 1)) continue;
    if (W.metalKind !== 'everywhere' && [W.nodes, W.vents].some(l => l?.some(q => Math.hypot(q.x - px, q.z - pz) < r + 7))) continue;
    if (!clear(s, e, px, pz, 8)) continue; let bad = false; for (const f of s.features.values()) if (Math.hypot(f.x - px, f.z - pz) < r + (f.r || 2) + 1) { bad = true; break; } if (bad) continue;
    return {k: 'land', x: px, z: pz, y: s.surf(px, pz), yaw: Math.round((s.w.size ? 0 : e.yaw) / 1.571) * 1.571};
  }
  return null;
}
// no building within `gap`, no factory drive, no resting vehicle on this place
function clear(s, e, x, z, gap) {
  const r = e.def.size * .5; let ok = true; s.near(x, z, r + 75, o => {
    if (!ok || o === e || !o.alive) return; const dx = o.x - x, dz = o.z - z;
    if (o.def.kind !== 'building') { if (!o.def.air && o.layer !== 'sub' && !o.goal && Math.hypot(dx, dz) < r + o.def.size * .5 + 2) ok = false; return; }
    const [w, d] = s.fp(o); if (Math.abs(dx) < w / 2 + r + gap && Math.abs(dz) < d / 2 + r + gap) { ok = false; return; }
    if (o.def.factory) { const a = Math.sin(o.yaw), c = Math.cos(o.yaw), f = -(dx * a + dz * c), l = Math.abs(dz * a - dx * c); if (f > 0 && f < s.depth(o) / 2 + 55 && l < Math.max(w, d) * .5 + r) ok = false; }
  }); return ok;
}
function lagoon(s, e, x, z, R) { // open water, places at the distance of a wing from each other
  const sz = e.def.size, D = docks(s, e); for (let r = 0; r <= R; r += r ? 24 : 14) for (let i = 0, n = r ? Math.min(20, 6 + r / 14 | 0) : 1; i < n; i++) {
    const a = e.id * 1.7 + i / n * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!water(s, px, pz, sz + 14) || D.some(o => o.dock.k === 'sea' && Math.hypot(o.dock.x - px, o.dock.z - pz) < (sz + o.def.size) * .6 + 4)) continue;
    let ok = true; s.near(px, pz, sz + 60, o => { if (o === e || o.def.air || o.layer !== 'sea') return; const h = o.def.kind === 'building' ? Math.hypot(...s.fp(o)) * .5 : o.def.size * .5; if (Math.hypot(o.x - px, o.z - pz) < h + sz * .6 + 6) ok = false; }); if (ok) return {k: 'sea', x: px, z: pz, y: 0, yaw: null};
  } return null;
}
function choose(s, e, o) {
  const d = e.def, x = o?.x ?? e.hold?.[0] ?? e.x, z = o?.z ?? e.hold?.[1] ?? e.z;
  if (o?.type === 'dock') { const h = s.get(o.target), i = h && slotOn(s, e, h); return i === null || !h ? null : hostDock(h, i); }
  if (d.size > 34) return field(s, e, x, z, o ? 160 : REACH); // the giants find room on open ground only
  const h = nearestHost(s, e, x, z, o ? 30 : 130, o ? 0 : 2); if (h) return hostDock(...h);
  if (d.seaplane) return lagoon(s, e, x, z, o ? 200 : REACH + 40); return field(s, e, x, z, o ? 160 : REACH);
}
// an armed enemy this side knows of, close enough to matter
function threat(s, e) { if (s.t < (e.thT || 0)) return e.thr; e.thT = s.t + .8 + (e.id % 5) * .08; let f = false; const R = e.down === 1 ? Math.max(110, e.def.maxRange || 0) : Math.max(170, (e.def.maxRange || 0) + 60); s.near(e.x, e.z, R, o => { if (!f && !s.ally(o.team, e.team) && o.def.armed && o.built >= 1 && s.detect(e.team, o)) f = true; }); return e.thr = f; }

function steer(s, e, x, z, sp, acc, rate, dt) {
  const d = e.def, W = s.w, dy = wrap(Math.atan2(x - e.x, z - e.z) - e.yaw), wy = clamp(dy * 3, -rate, rate); e.w = (e.w || 0) + clamp(wy - (e.w || 0), -rate * 4 * dt, rate * 4 * dt); e.yaw = wrap(e.yaw + e.w * dt);
  e.speedNow = Math.max(0, e.speedNow + clamp(sp - e.speedNow, -acc * dt, acc * dt)); e.x = clamp(e.x + Math.sin(e.yaw) * e.speedNow * dt, W.x0 + 5, W.x0 + W.size - 5); e.z = clamp(e.z + Math.cos(e.yaw) * e.speedNow * dt, W.z0 + 5, W.z0 + W.size - 5);
  e.bank = e.down === 1 ? 0 : clamp(e.w / d.turn * .9, -1, 1); return Math.abs(dy);
}
const done = (s, e, dt) => { e.vx = (e.x - e.px) / dt; e.vz = (e.z - e.pz) / dt; e.layer = s.layerOf(e); return true; };
const level = (e, dt) => { if (e.pitch === undefined) return; e.ppitch = e.pitch; e.proll = e.roll; const k = 1 - Math.min(1, dt * 3); e.pitch *= k; e.roll *= k; };
const place = (s, D) => { const h = D.host && s.get(D.host), q = h && deckOf(h); if (!q) return !D.host; [D.x, D.z] = at(h, ...q.slots[D.slot]); D.y = h.y + q.y; D.yaw = h.yaw; return true; };
export const layer = (s, e) => e.down !== 1 || !e.dock ? 'air' : e.dock.k === 'land' ? 'ground' : e.dock.k === 'sea' ? 'sea' : (h => !h || (h.def.kind === 'building' && !h.wet) ? 'ground' : 'sea')(s.get(e.dock.host));
function lift(s, e) { const h = e.dock?.host && s.get(e.dock.host); if (h?.def.kind === 'unit') e.speedNow = Math.max(e.speedNow, h.speedNow || 0); e.down = 2; e.dock = null; e.slideO = null; e.vy = 1; e.airT = s.t; e.landT = s.t + (s.t - (e.lastHit ?? -99) < 5 ? 15 : 5); e.wakeT = 0; s.emit({k: 'land', id: e.id, x: e.x, y: e.y, z: e.z, up: true}); }

// damaged aircraft look for a pad by themselves unless the player sent them somewhere; afterwards they go on with what they did
function selfCare(s, e, o) {
  if (e.hp >= e.def.hp * LOW || (e.down === 1 && e.dock?.host) || (o && !/^(fight|patrol|guard)$/.test(o.type)) || s.t < (e.careT || 0)) return; e.careT = s.t + 2;
  const h = nearestHost(s, e, e.x, e.z, 1600); if (!h) return; e.saved = e.orders.slice(); e.orders.length = 0; e.orders.push({type: 'dock', target: h[0].id, auto: true}); e.dock = hostDock(...h); if (e.down === 1) lift(s, e);
}
// think() of the sim for the orders 'land' and 'dock'
export function thinkLand(s, e, o, done) {
  e.goal = null; const D = e.dock; if (o.type === 'dock') {
    const h = s.get(o.target), end = () => { done(); if (o.auto && e.saved) { e.orders.push(...e.saved); } e.saved = null; };
    if (!h || !deckOf(h) || !s.ally(h.team, e.team)) { end(); return; } if (e.down === 1 && D?.host === h.id) { if (e.hp >= e.def.hp * .995) end(); return; }
    if (!D && s.t > (e.fullT || 0) && e.down !== 1) { e.fullT = s.t + 1.5; const i = slotOn(s, e, h); if (i === null) { const q = nearestHost(s, e, e.x, e.z, 1200); if (q) o.target = q[0].id; else if (s.t > (o.t0 ||= s.t + 20)) { if (!o.auto && s.human(e.team)) s.msg(e.team, `${e.def.label}: no free place for it on the ${h.def.label.toLowerCase()}`, 'warn'); end(); } } }
    if (!e.dock && Math.hypot(h.x - e.x, h.z - e.z) > 120) e.goal = [h.x, h.z]; return; // wait close by until a place is free
  }
  if (e.down === 1 && e.landed === o) { done(); return; } if (e.down !== 1 && !D && Math.hypot(o.x - e.x, o.z - e.z) > Math.max(REACH, e.def.speed * 5)) e.goal = [o.x, o.z];
  if (e.down === 1 && Math.hypot(o.x - e.x, o.z - e.z) < e.def.size) done();
}
// true: this step is done; false: ordinary flight
export function lander(s, e, dt) {
  const d = e.def, g = e.goal, o = e.orders[0], hov = d.hover || d.builder, ask = o?.type === 'land' || o?.type === 'dock' ? o : null; selfCare(s, e, o);
  if (e.nanoOn || e.work || (!e.down && !ask && e.wt.some(i => i && s.get(i)))) e.idleT = 0; const hit = s.t - (e.lastHit ?? -99) < 1.5;
  if (e.down === 1) {
    const D = e.dock, h = D.host && s.get(D.host), sick = o?.type === 'dock';
    if (D.host && !h) { if (D.sea && s.rnd() < .4) { s.kill(e); return true; } lift(s, e); return done(s, e, dt); } // the carrier goes down: some get away
    let wake = (o && !(ask && (o.type === 'dock' ? D.host === o.target : Math.hypot(D.x - o.x, D.z - o.z) < d.size))) || g || e.work || (e.nanoOn && d.builder) || (hit && !sick) || (!o && e.stay) || (!sick && !(e.landed && s.t < e.landedT + 4) && threat(s, e));
    if (wake) e.wakeT = s.t + 8; else if (s.t < (e.wakeT || 0)) wake = true; // once woken it goes through with the take-off
    if (!wake && D.k === 'land' && (Math.round(s.t / dt) + e.id) % 20 === 0) { s.near(e.x, e.z, d.size + 40, q => { if (q.def.kind !== 'building' || q.def.mine) return; const [w, l] = s.fp(q); if (Math.abs(q.x - e.x) < w / 2 + d.size * .3 && Math.abs(q.z - e.z) < l / 2 + d.size * .3) wake = true; }); }
    if (wake && D.k === 'sea' && !hov) { // the run along the water
      const x = g ? g[0] : e.x + Math.sin(e.yaw) * 90, z = g ? g[1] : e.z + Math.cos(e.yaw) * 90; e.slideO = null; steer(s, e, x, z, d.speed * .75, d.speed * .28, d.turn * .55, dt); D.x = e.x; D.z = e.z; e.y += (0 - e.y) * Math.min(1, dt * 6);
      const k = e.speedNow / d.speed, q = d.size * .6 + e.speedNow * 1.2; if (k > .56 || (k > .2 && s.ground(e.x + Math.sin(e.yaw) * q, e.z + Math.cos(e.yaw) * q) > DEEP) || s.ground(e.x, e.z) > -1) lift(s, e); return done(s, e, dt);
    }
    if (wake) { lift(s, e); return done(s, e, dt); }
    stand(s, e, dt); return done(s, e, dt);
  }
  level(e, dt);
  if (e.down === 2) { // climb out gently; with high ground ahead ordinary flight takes over and climbs hard
    const sn = Math.sin(e.yaw), cs = Math.cos(e.yaw), base = s.surf(e.x, e.z), v = Math.max(d.speed * .5, e.speedNow); let top = base; for (const k of [.5, 1, 1.6]) top = Math.max(top, s.surf(e.x + sn * v * k, e.z + cs * v * k)); const tight = Math.max(top, s.roofAhead(e)) > e.y - d.size * .2 - 2;
    if (e.y - base > d.alt * .6 || (tight && e.y - base > 6 && e.speedNow > d.speed * .5)) { e.down = 0; return false; }
    const x = g ? g[0] : e.x + sn * 90, z = g ? g[1] : e.z + cs * 90, near = g && hov && Math.hypot(x - e.x, z - e.z) < 12; steer(s, e, x, z, near || (hov && !g) ? 0 : tight && e.y - base < 12 ? d.speed * .25 : d.speed * (hov ? .6 : 1), d.speed * .45, d.turn * .8, dt);
    e.vy = Math.min(tight ? 20 : 12, (e.vy || 0) + (tight ? 16 : 8) * dt); e.y = Math.max(base, e.y + e.vy * dt); return done(s, e, dt);
  }
  const wish = !e.bomb && !(e.runOut > 0 && !ask) && s.t > (e.landT || 0) && (ask ? !g : !o && !g && !e.stay && !e.work && e.idleT > IDLE && !hit && !threat(s, e));
  if (!wish) { if (e.dock) e.dock = null; return false; } if (ask) e.runOut = 0;
  if (!e.dock) { if (s.t < (e.dockQ || 0) || s.searchT === s.t) return false; s.searchT = s.t; e.dock = choose(s, e, ask); e.apT = e.apN = 0; if (!e.dock) { e.dockQ = s.t + 3 + s.rnd(); if (o?.type === 'land') { e.orders.shift(); if (s.human(e.team)) s.msg(e.team, `${d.label}: no room to land there`, 'warn'); } return false; } }
  if (!place(s, e.dock)) { e.dock = null; return false; }
  // the approach: height follows the distance; hovering ones settle straight down
  const D = e.dock, H = Math.hypot(D.x - e.x, D.z - e.z), cap = hov ? 2.5 : Math.max(8, d.size * .5), host = D.host && s.get(D.host), v0 = host?.speedNow || 0; e.apT = (e.apT || 0) + dt; e.apN = H < d.size + 30 || e.apN > 5 ? (e.apN || 0) + dt : 0; const still = hov || e.apN > 5 || e.apT > 30 + Math.max(0, H - 150) / d.speed; // never circles low round a place that it cannot turn in to
  const u = still ? clamp((H - 3) / (d.size + 14), 0, 1) : clamp((H - cap) / (d.alt * 2.4 + d.size), 0, 1), sp = still ? Math.min(d.speed, v0 + H * .9) * (Math.abs(wrap(Math.atan2(D.x - e.x, D.z - e.z) - e.yaw)) > .5 && H > 3 ? .12 : 1) : Math.max(v0 + 5, d.speed * (.32 + .68 * u)); steer(s, e, D.x, D.z, sp, d.speed * (hov ? .8 : .45), d.turn * (hov ? 1.5 : 1.8 - .8 * u), dt);
  const sn = Math.sin(e.yaw), cs = Math.cos(e.yaw), on = s.surf(e.x, e.z), far = clamp((H - cap) / 30, 0, 1); let top = on; for (const k of [.4, .8, 1.3]) { const q = Math.min(H, d.speed * k); top = Math.max(top, s.surf(e.x + sn * q, e.z + cs * q)); } const roof = H > cap + 22 ? s.roofAhead(e) : -1e9;
  const want = Math.max(D.y + u * d.alt, top + (d.size * .15 + 5) * far, roof + d.size * .2 + 4); e.vy = clamp((e.vy || 0) + ((want - e.y) * 2.4 - (e.vy || 0) * 2.7) * dt, H < cap ? -6 : -14, 24); e.y = Math.max(e.y + e.vy * dt, Math.min(e.y + 60 * dt, on + far * (d.size * .15 + 1)), D.k === 'host' && H < 25 ? D.y : -1);
  if (H < cap && e.y - D.y < 1.2) { e.down = 1; e.vy = 0; e.slideO = [e.x - D.x, e.y - D.y, e.z - D.z]; D.sea = host?.def.kind === 'unit'; e.landed = o || true; e.landedT = s.t; s.emit({k: 'land', id: e.id, x: e.x, y: D.y, z: e.z}); e.hold = [D.x, D.z]; }
  return done(s, e, dt);
}
// standing: roll out to the place, turn into the row, tilt with the ground, or lie on the water
function stand(s, e, dt) {
  e.bank = 0; const D = e.dock, d = e.def; if (D.host) return; const q = e.slideO, k = Math.exp(-dt * 1.3);
  if (D.k === 'sea') { const y = Math.sin(s.t * 1.25 + e.id * 1.9) * .14; if (q) { q[0] *= k; q[1] *= k; q[2] *= k; if (Math.hypot(q[0], q[2]) < .05) e.slideO = null; } e.speedNow *= k; e.x = D.x + (e.slideO?.[0] || 0); e.z = D.z + (e.slideO?.[2] || 0); e.y += (y - e.y) * Math.min(1, dt * 5); e.w = 0; return; }
  if (!q && e.set) return; e.speedNow *= k; if (q) { q[0] *= k; q[2] *= k; if (Math.hypot(q[0], q[2]) < .05) { e.slideO = null; e.speedNow = 0; } e.set = false; } e.x = D.x + (e.slideO?.[0] || 0); e.z = D.z + (e.slideO?.[2] || 0);
  const w = wrap(D.yaw - e.yaw), turn = s.t > e.landedT + 1.2; if (turn) e.yaw = wrap(e.yaw + clamp(w * 2, -.9, .9) * dt);
  if (e.pitch === undefined) e.pitch = e.roll = 0; e.ppitch = e.pitch; e.proll = e.roll; const y = s.rest(e.x, e.z, e.yaw, s.hullOf(e.type, e.f, d.size), e, Math.min(1, dt * 5)); e.y += (y - e.y) * Math.min(1, dt * 8); if (!e.slideO && Math.abs(w) < .02 && s.t > e.landedT + 3) e.set = true;
}
// after all units have moved: aircraft on a deck ride along, and those on a pad or deck are mended
export function hosts(s, dt) {
  let any = null; for (const e of s.list) if (e.alive && e.down === 1 && e.dock?.host) (any ||= []).push(e); if (!any) return;
  for (const e of any) {
    const h = s.get(e.dock.host); if (!h || !place(s, e.dock)) continue; const D = e.dock, q = e.slideO, k = Math.exp(-dt * 1.6); if (q) { q[0] *= k; q[1] *= k; q[2] *= k; if (Math.hypot(...q) < .03) e.slideO = null; }
    e.x = D.x + (e.slideO?.[0] || 0); e.z = D.z + (e.slideO?.[2] || 0); e.y = D.y + (e.slideO?.[1] || 0); e.yaw = wrap(e.yaw + clamp(wrap(D.yaw - e.yaw) * 2.5, -1.2, 1.2) * dt); e.speedNow = 0; e.w = 0; e.bank = 0; e.hold = [e.x, e.z]; done(s, e, dt);
    e.wcd?.fill(0); if (e.hp >= e.def.hp || e.slideO || s.t - (h.lastHit ?? -9) < .5) continue;
    const T = s.teams[e.team], f = Math.max(.02, (h.def.repairPower || 200) / e.def.buildTime) * dt, en = e.def.cost.e * f * .1, ok = T.e > en; if (ok) T.e -= en; e.hp = Math.min(e.def.hp, e.hp + e.def.hp * f * (ok ? 1 : .25)); /* without energy it goes on slowly */ h.nanoOn = true; h.nanoAt = s.t; if (!h.beamT || s.t > h.beamT || h.nanoT === e.id) { h.nanoT = e.id; h.nanoF = null; h.beamT = s.t + .3; }
  }
}
