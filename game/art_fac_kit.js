// Shared frame of all factories (ART, round 5). The bay table in factory_bays.js decides what must stay free; everything here is built around it.
import {Kit, G, sub, mir, bx, plan, ring, turn, tubeY, tubeX, bar, rod, slab, prism, side, cham, HP, TAU} from './art_kit.js';
import {BAYS} from './factory_bays.js';
export const FOOT = [16, 24, 32, 40];
// fn(k, c, g): c = {F footprint, W door width, H clear height, S side strip, X its middle, B back line, R rear strip, Zr its middle, t tier, y floor}
export function yard(f, id, fn) {
  const b = BAYS[id], t = +id.slice(-1), F = FOOT[t - 1], [W, H] = b.door, h2 = F / 2, y = b.floor, g = G(), k = new Kit(g, f), u = g.userData;
  const c = {F, W, H, S: (F - W) / 2, X: (W + F) / 4, B: b.back, R: h2 + b.back, Zr: (b.back - h2) / 2, t, y, h2, anim: []};
  fn(k, c, g); k.end();
  const wg = c.doorW || W; if (c.ramp) { // front ramp: folds down for a unit that leaves
    const r = c.ramp, door = sub(g, f, 0, y - .1, h2 - r, q => { q.d(bx(wg - .3, .24, r, .06), 0, 0, r / 2); for (let i = 0; i < 3; i++) q.me(bx(wg - .8, .1, .16, .02), 0, .15, r * (.22 + i * .25)); q[f === 'a' ? 'hz' : 'l'](bx(wg - .4, .3, .24, .04), 0, .01, r - .08); });
    u.openDoors = o => { door.rotation.x = -(1 - o) * 1.42 + o * Math.asin(Math.min(1, (y - .2) / r)); }; u.openDoors(0);
  } else if (c.boom) { // floating boom across the dock mouth: sinks for a boat that leaves
    const n = Math.max(3, Math.round(wg / 3)), boom = sub(g, f, 0, 0, h2 - .5, q => { q.d(tubeX(.13, wg - .4, 8), 0, .25); for (let i = 0; i < n; i++) q[i % 2 ? 'l' : f === 'a' ? 'hz' : 'm'](tubeX(.42, wg / n * .72, 10), (i - (n - 1) / 2) * wg / n, .25); });
    u.openDoors = o => { boom.position.y = -o * (3.2 + t); }; u.openDoors(0);
  }
  u.footprint = [F, F]; u.exit = {x: 0, y, z: h2 - 2}; u.bay = {x: 0, y, z: Math.max(0, b.back + 2)};
  u.nanos = [-1, 1].flatMap(s => [-1, 1].map(q => ({x: s * W * .36, y: y < -2 ? -.9 : H + y + .5, z: q * F * .16})));
  const L = c.anim; u.anim = s => { for (const a of L) a(s); }; return g;
}
// floor plate with a notch for the ramp
export const deck = (c, inset = 0, r = c.ramp || 0) => { const a = c.h2 - inset, w = (c.doorW || c.W) / 2, q = c.F * .06; return r ? [[-a + q, -a], [a - q, -a], [a, -a + q], [a, a], [w, a], [w, a - r + inset], [-w, a - r + inset], [-w, a], [-a, a], [-a, -a + q]] : cham(a * 2, a * 2, q); };
// glowing frame and lane marks on the bay floor (thin, below the units' feet)
export function lane(k, c, y = c.y + .02) { const w = c.W * .84, z0 = c.B + .4, z1 = c.h2 - (c.ramp || 1) - .4, m = (z0 + z1) / 2, l = z1 - z0; mir(s => k.g(bx(.16, .04, l, .005), s * w / 2, y, m)); k.g(bx(w, .04, .16, .005), 0, y, z0); const n = Math.round(l / 3); for (let i = 0; i < n; i++) k.c2(bx(c.W * .1, .03, l / n * .5, .005), 0, y, z0 + (i + .5) * l / n); }
// travelling crane: a bridge above the clear height that rolls along z on side rails, with an emitter under it
export function bridge(g, f, c, z0, z1, o = {}) {
  const y = c.H + c.y + .1 + (o.up ?? .35), hw = c.W / 2 + (o.over ?? .5), th = o.th ?? .35 + c.t * .16, b = sub(g, f, 0, y, z0, k => { mir(s => k.m(bx(hw * 2, th, th * .7, .06), 0, th / 2, s * th * 1.1)); mir(s => { k.d(bx(th, th * 1.3, th * 3.6, .06), s * hw, th * .55, 0); if (o.foot) k.d(bx(th * .6, o.foot + .1, th * 2.4, .03), s * hw, -th * .1 - o.foot / 2 + .05, 0); }); k.l(bx(th * 2.6, th * 1.2, th * 2.6, .1), hw * .25, th * 1.2, 0); k.d(tubeY(th * .3, th * .64, 10), hw * .25, th * .36, 0); k.g(turn([[0, 0], [th * .55, .05], [th * .55, .12], [0, .12]], 12), hw * .25, -.02, 0); k[f === 'a' ? 'hz' : 'l'](bx(th * 1.1, th * .35, .08, .01), -hw * .4, th * .5, th * 1.48); });
  c.anim.push(t => { b.position.z = z0 + (z1 - z0) * (.5 + .5 * Math.sin(t * .45 / Math.sqrt(c.t))); }); return b;
}
export const rails = (k, c, z0, z1, x = c.W / 2 + .5, mat = 'd') => mir(s => k[mat](bx(.34, .34, z1 - z0, .05), s * x, c.H + c.y + .25, (z0 + z1) / 2));
export const posts = (k, x, zs, y0, y1, w, mat) => mir(s => zs.forEach(z => k[mat](bx(w, y1 - y0, w, w * .16), s * x, (y0 + y1) / 2, z)));
// row of n flush panels on a wall that faces -z (rear) or, with dir, any other way
export const panels = (k, m, x, y, z, w, h, n, fill = .7, dir = [0, 0, -1]) => { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * w / n; k.on(m, [x + Math.abs(dir[2]) * o + dir[0] * .7, y, z + Math.abs(dir[0]) * o + dir[2] * .7], dir.map(v => -v), w / n * fill, h, {t: .06}); } };
// lattice mast
export function mast(k, x, z, y0, h, w, mat = 'm') { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], n = Math.max(2, Math.round(h / w / 1.4)), o = w / 2, t = w * .13; for (const [a, b] of c) k[mat](bx(t, h, t, t * .1), x + a * o, y0 + h / 2, z + b * o); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const p = c[j], q = c[(j + 1) % 4], u = i % 2; k[mat](bar([x + (u ? p : q)[0] * o, y0 + h * i / n, z + (u ? p : q)[1] * o], [x + (u ? q : p)[0] * o, y0 + h * (i + 1) / n, z + (u ? q : p)[1] * o], t * .6)); } }
