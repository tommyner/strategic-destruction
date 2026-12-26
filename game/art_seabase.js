// Seaplane bases (three tiers, open water) and the seaplane fighter, both factions. Metres, water line at y = 0, front +z.
// A flat deck on floats with a slipway into the water: everything tall stands behind the bay (factory_bays.js), so wide wings stay free.
// a: white lighthouse and vaulted boat sheds. v: a breaking wave of blades with a glowing lamp.
import {Kit, sub, mir, spin, mzl, G, sph, loft, prism, side, plan, cham, bx, slab, turn, turnZ, tubeY, ring, ringZ, bar, rod, horn, HP} from './art_kit.js';
import {yard, FOOT} from './art_fac_kit.js';
import {DEFS} from './economy.js';
import {wrap} from './land5_tags.js';
const A = {}, V = {}, Y = (f, id, fn) => () => yard(f, id, fn);
const seat = (w, d, y, r = .12) => slab(w, d, y + 1.7, Math.min(w, d) * r, .16);
// slipway: a sloping ramp with rails and marks from the deck edge down under the water
function slip(k, c, z0, w, rail, mark) {
  const y = c.y, z1 = c.h2 - .3, y1 = -.7, at = u => [y + (y1 - y) * u + .05, z0 + (z1 - z0) * u], a = Math.atan2(y - y1, z1 - z0);
  k.co(side([[z0 - .4, y - .03], [z0, y - .03], [z1, y1], [z1, y1 - .9], [z0 - .4, y - 1.6]], w, .05));
  mir(s => { const [p, q] = at(0), [r, t] = at(1); k[rail](bar([s * w * .46, p + .1, q], [s * w * .46, r + .1, t], .22)); k.me(bar([s * w * .2, p, q], [s * w * .2, r, t], .14)); });
  for (let i = 0; i < 3; i++) { const [p, q] = at(.14 + i * .24); k.on(mark, [0, p + 3, q], [0, -1, 0], w * .16, .36); }
}
const buoys = (k, c, zs, m, top) => mir(s => zs.forEach(z => { k[m](turn([[0, -.5], [.5, -.4], [.62, 0], [.5, .35], [.16, .7], [.12, 1.1], [0, 1.1]], 12), s * (c.h2 - .7), .1, z); k[top](sph(.17, 8, 6), s * (c.h2 - .7), 1.3, z); }));

// ---------- Argan ----------
function baseA(k, c) {
  const z0 = c.F * .16, D = c.h2 + z0, zc = (z0 - c.h2) / 2, y = c.y, W = c.F * .74; k.m(seat(c.F - .1, D, y), 0, -1.75, zc); k.k(slab(c.F + .04, D + .1, .3, c.F * .06, .08), 0, -.08, zc); k.l(slab(c.F - .3, D - .2, .34, c.F * .06, .08), 0, y - .36, zc); k.d(slab(c.F - 1.1, D - .9, .06, c.F * .05, .02), 0, y - .05, zc);
  mir(s => { k.l(seat(c.F * .1, c.h2 - z0 + .6, y - .5, .3), s * c.F * .435, -1.75, (c.h2 + z0) / 2 - .4); k.m(bx(c.F * .06, .08, (c.h2 - z0) * .8, .02), s * c.F * .435, y - .5, (c.h2 + z0) / 2); k.wh(bx(.22, .03, D * .7, .005), s * c.F * .42, y + .01, zc + D * .1); }); slip(k, c, z0, W, 'l', 'hz');
  k.wh(ring(c.F * .2, .09, 40), 0, y, zc * .2 + .4); k.g(ring(c.F * .235, .06, 40), 0, y, zc * .2 + .4); k.wh(bx(.3, .03, c.F * .22, .005), 0, y + .01, zc * .2 + .4); buoys(k, c, [c.h2 - 1.1], 'red', 'g');
}
// a boat shed: a short barrel vault, open to the front, with a lit mouth
const shed = (k, x, y, z, r, d, m = 'm') => { const v = (r0, r1, l) => { const p = [], q = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; p.push([Math.cos(a) * r1, Math.sin(a) * r1 * 1.05]); q.push([Math.cos(a) * r0, Math.sin(a) * r0 * 1.05]); } return prism(p.concat(q.reverse()), l, .05); }; k[m](v(r * .88, r, d), x, y, z); k.l(v(r * .84, r * 1.06, d * .16), x, y, z + d * .46); k.d(v(0, r * .87, .2), x, y, z - d * .3); k.g(bx(r * 1.1, r * .1, .08, .01), x, y + r * .62, z - d * .3 + .16); };
// lighthouse: striped tower, gallery, glazed lamp room; the lamp turns
function light(k, c, g, x, z, r, h) {
  const y = c.y; k.co(turn([[0, 0], [r * 1.5, 0], [r * 1.4, h * .07], [0, h * .07]], 16), x, y - .05, z); k.l(turn([[0, 0], [r, 0], [r * .66, h * .74], [0, h * .74]], 18), x, y, z); for (const u of [.2, .48]) k.m(turn([[r * (1.02 - u * .34), 0], [r * (1.03 - u * .34 - .05), h * .12], [0, h * .12]], 18), x, y + h * u, z);
  k.m(turn([[0, 0], [r * .7, 0], [r * 1.12, h * .035], [r * 1.12, h * .055], [0, h * .055]], 18), x, y + h * .73, z); k.me(ring(r * 1.08, .05, 20), x, y + h * .84, z); spin(8, (a, s, q) => k.me(tubeY(.035, h * .055, 5), x + s * r * 1.08, y + h * .812, z + q * r * 1.08)); k.gs(turn([[0, 0], [r * .62, 0], [r * .62, h * .12], [0, h * .12]], 14), x, y + h * .785, z); k.m(turn([[0, 0], [r * .82, 0], [r * .3, h * .07], [0, h * .1]], 18), x, y + h * .9, z); k.rg(sph(r * .12, 8, 6), x, y + h + r * .1, z);
  const q = sub(g, 'a', x, y + h * .845, z, p => { mir(s => p.g(prism([[s * r * .2, -.05], [s * r * 1.5, -h * .02], [s * r * 1.5, h * .02], [s * r * .2, .05]], r * .1, .01))); p.g(sph(r * .3, 10, 8)); }); c.anim.push(t => { q.rotation.y = t * 1.1; });
}
A.seaplane_base_t1 = Y('a', 'seaplane_base_t1', (k, c, g) => { baseA(k, c); for (const x of [-5.6, -1.7]) shed(k, x, c.y, -6.2, 1.85, 3.0); light(k, c, g, 4.7, -6.2, 1.15, 10.4); k.br(bx(1.1, .8, .9, .1), 2.0, c.y + .4, -6.6); });
A.seaplane_base_t2 = Y('a', 'seaplane_base_t2', (k, c, g) => { baseA(k, c); for (const x of [-8.6, -3.2, 2.2]) shed(k, x, c.y, -9.7, 2.6, 4.2); k.l(slab(17.2, 1.2, 1.4, .3, .1), -3.2, c.y + 2.6, -11.1); light(k, c, g, 8.3, -9.6, 1.65, 17); mir(s => { for (const z of [-4.6, 1.6]) { k.me(tubeY(.1, 2.6, 8), s * 11.2, c.y + 1.3, z); k.g(sph(.24, 8, 6), s * 11.2, c.y + 2.7, z); } }); k.ol(bx(1.6, 1.0, 1.0, .1), 5.4, c.y + .5, -10.6); });
A.seaplane_base_t3 = Y('a', 'seaplane_base_t3', (k, c, g) => { baseA(k, c); shed(k, 0, c.y, -13.1, 6.0, 5.4); for (const s of [-1, 1]) shed(k, s * 9.0, c.y, -13.1, 3.1, 4.8); light(k, c, g, 13.6, -13.4, 2.1, 25); k.l(turn([[0, 0], [1.7, 0], [1.4, 9], [0, 9]], 14), -13.8, c.y, -13.4); k.gs(turn([[0, 0], [2.0, 0], [2.6, 1.7], [0, 1.7]], 14), -13.8, c.y + 9, -13.4); k.m(turn([[0, 0], [2.9, 0], [2.1, .8], [0, 1.1]], 14), -13.8, c.y + 10.7, -13.4);
  mir(s => { k.l(bx(1.1, 11.6, 1.6, .14), s * 15.2, c.y + 5.8, -3); k.hz(bx(1.16, .6, 1.66, .06), s * 15.2, c.y + 1.4, -3); k.m(bar([s * 15.2, c.y + 11.2, -3], [s * 8, c.y + 13.6, -3], 1.0, 1.3)); }); k.m(bx(16.6, 1.0, 1.3, .12), 0, c.y + 13.7, -3);
  const r = sub(g, 'a', 0, c.y + 12.9, -3, q => { q.d(bx(2.4, .8, 2.2, .1)); q.hz(bx(1.4, .3, 2.3, .03)); q.g(turn([[0, 0], [.5, .05], [.5, .14], [0, .14]], 12), 0, -.5); }); c.anim.push(t => { r.position.x = Math.sin(t * .32) * 6; }); });

// ---------- Cavex ----------
function baseV(k, c) {
  const z0 = c.F * .14, D = c.h2 + z0, zc = (z0 - c.h2) / 2, y = c.y, hex = (w, d) => { const a = w / 2, b = d / 2, q = w * .17; return [[-a, -b + q], [-a + q, -b], [a - q, -b], [a, -b + q], [a, b], [-a, b]]; };
  k.d(plan(hex(c.F, D), y + 1.6, .12), 0, -1.7, zc); k.l(plan(hex(c.F + .08, D + .08), .18, .04), 0, y * .42, zc); k.co(plan(hex(c.F - .6, D - .5), .1, .03), 0, y - .1, zc);
  mir(s => { const x = s * c.F * .435, l = c.h2 - z0; k.d(loft([{z: -l / 2 - .6, w: c.F * .1, h: y + 1.5, y: 0, n: 4}, {z: l * .2, w: c.F * .1, h: y + 1.3, y: 0, n: 4}, {z: l / 2, w: c.F * .02, h: .5, y: .3}], 12), x, -.35, z0 + l / 2); k.on('g', [x, y + 3, z0 + l * .4], [0, -1, 0], c.F * .02, l * .5); }); slip(k, c, z0, c.F * .72, 'm', 'g');
  const z = zc * .2 + .2; for (const q of [.15, .24]) k.g(ring(c.F * q, .08, 6), 0, y - .01, z); spin(6, (a, s, q) => k.l(bx(.26, .06, c.F * .06, .005), s * c.F * .195, y + .01, z + q * c.F * .195, 0, a)); buoys(k, c, [c.h2 - 1.0], 'm2', 'g');
}
// a breaking wave: swept blades that curl forward, rising toward one side
const wave = (k, xs, z, h, w, lean) => xs.forEach((x, i) => { const H = h(i), m = i % 2 ? 'm2' : 'm'; k[m](side([[z - 1.1 * w, 0], [z + 1.3 * w, 0], [z + .5 * w, H * .42], [z + lean * .4, H * .78], [z + lean, H * .97], [z + lean * .6, H], [z - .5 * w, H * .86], [z - 1.3 * w, H * .4]], w, w * .13), x); k.l(bar([x, H * .43, z + .5 * w], [x, H * .97, z + lean * .98], w * .34, .16)); k.slit(x, H * .24, z, w * .7, H * .2); });
// the same kit with its floor at height y0; slit = glowing window on the front of a blade
const lift = (k, y0) => { const q = {slit: (x, y, z, w, h) => k.on('g', [x, y + y0, z + 6], [0, 0, -1], w, h)}; for (const m of ['m', 'm2', 'l']) q[m] = (a, x = 0, y = 0, z = 0, ...r) => k[m](a, x, y + y0, z, ...r); return q; };
const lamp = (c, g, x, y, z, r) => { const q = sub(g, 'v', x, y, z, k => { k.g(turn([[0, -r * 1.3], [r * .8, -r * .3], [r * .8, r * .3], [0, r * 1.3]], 6)); }), o = sub(g, 'v', x, y, z, k => { k.l(ring(r * 1.5, r * .13, 6)); mir(s => k.d(bx(r * .3, r * .5, r * .3, .03), s * r * 1.5, 0, 0)); }); sub(g, 'v', x, y, z, k => mir(s => k.d(horn([[0, -r * 3.2, 0, r * .3], [s * r * 1.5, -r * 1.7, 0, r * .22], [s * r * 1.7, 0, 0, r * .12]], 6, 8)))); c.anim.push(t => { q.rotation.y = t; o.rotation.x = Math.sin(t * .8) * .2; }); };
V.seaplane_base_t1 = Y('v', 'seaplane_base_t1', (k, c, g) => { baseV(k, c); const q = lift(k, c.y); wave(q, [-5.4, -3.2, -1.0, 1.2], -6.5, i => 4.6 + i * 1.5, .95, 1.3); k.d(slab(4.4, 2.4, 2.4, .7, .12), 4.9, c.y, -6.4); k.m(turn([[0, 0], [1.9, 0], [1.2, 1.0], [0, 1.1]], 6), 4.9, c.y + 2.3, -6.4); k.d(tubeY(.24, 3, 6), 4.9, c.y + 4.4, -6.4); lamp(c, g, 4.9, c.y + 7.0, -6.4, .75); });
V.seaplane_base_t2 = Y('v', 'seaplane_base_t2', (k, c, g) => { baseV(k, c); const q = lift(k, c.y); wave(q, [-8.4, -5.5, -2.6, .3, 3.2], -10.0, i => 6.4 + i * 2.1, 1.3, 2.0); k.d(slab(5.2, 3.4, 3.6, 1, .16), 7.6, c.y, -9.8); k.gs(slab(4.2, 2.8, 1.1, .9, .1), 7.6, c.y + 3.6, -9.8); k.m(turn([[0, 0], [2.8, 0], [1.7, 1.3], [0, 1.4]], 6), 7.6, c.y + 4.6, -9.8); mir(s => k.l(horn([[7.6 + s * 1.5, c.y + 5, -9.8, .4], [7.6 + s * 2.3, c.y + 8, -9.8, .3], [7.6 + s * 1.5, c.y + 11, -9.6, .06]], 5, 8))); lamp(c, g, 7.6, c.y + 9.0, -9.8, 1.05); mir(s => { k.m(side([[-7, 0], [1, 0], [-2.4, 1.7], [-7.4, 3.6]], .5, .08), s * 11.2, c.y); k.g(bx(.1, .3, 4.6, .02), s * 10.9, c.y + .7, -3.6); }); });
V.seaplane_base_t3 = Y('v', 'seaplane_base_t3', (k, c, g) => { baseV(k, c); const q = lift(k, c.y); for (const s of [-1, 1]) wave(q, [2.4, 5.8, 9.2, 12.6].map(x => s * x), -13.6, i => 21 - i * 3.6, 1.7, 2.6); k.d(prism([[-13.4, 0], [13.4, 0], [11.4, 4.2], [-11.4, 4.2]], 3.7, .2), 0, c.y, -13.45); for (let i = 0; i < 8; i++) k.on('g', [(i - 3.5) * 2.7, c.y + 2.2, -9], [0, 0, -1], 1.5, .9); H(k, c); lamp(c, g, 0, c.y + 23.4, -12.2, 1.7);
  const h = sub(g, 'v', 0, c.y + 13.6, -2.5, o => { o.d(ring(5.4, .5, 6)); o.g(ring(5.4, .19, 6), 0, -.48); spin(6, (a, s, z) => o.l(bx(1.4, .8, .9, .1), s * 4.7, 0, z * 4.7, 0, a)); }); c.anim.push(t => { h.rotation.y = t * .3; }); });
function H(k, c) { mir(s => { k.m(horn([[s * 14.4, c.y, -3.5, 1.5], [s * 15.0, c.y + 6, -3.5, 1.25], [s * 13.6, c.y + 11.6, -3, .85], [s * 9.6, c.y + 14.6, -2.6, .4], [s * 5.4, c.y + 14.2, -2.5, .22]], 7, 12)); k.l(horn([[s * 15.4, c.y + 1, -3.4, .4], [s * 15.8, c.y + 6, -3.4, .4], [s * 14.4, c.y + 12, -2.9, .28], [s * 10, c.y + 15.2, -2.5, .06]], 5, 10)); }); }

// ---------- seaplane fighter, 12 m ----------
const float = (z0, z1, w, h, y) => loft([{z: z0, w: w * .3, h: h * .35, y: y + h * .25, tb: .5}, {z: z0 + (z1 - z0) * .3, w: w * .85, h: h * .85, y: y + h * .05, n: 3, tb: .5}, {z: z0 + (z1 - z0) * .6, w, h, y, n: 3, tb: .5}, {z: z1 - (z1 - z0) * .1, w: w * .6, h: h * .7, y: y + h * .14, tb: .6}, {z: z1, w: w * .1, h: h * .15, y: y + h * .34}], 14);
const drift = b => t => { b.position.y = Math.sin(t * 1.4) * .08; b.rotation.z = Math.sin(t) * .015; };
const missile = (k, x, y, z, m) => { k[m](turnZ([[0, 0], [.13, .05], [.13, 1.9], [0, 2.4]], 8), x, y, z); spin(4, a => k.d(bx(.03, .5, .3, .01), x, y, z + .2, 0, 0, a), .78); };
// Tern: slim racing plane on two floats, one propeller, missiles under the wing
A.float_fighter = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a');
  k.m(loft([{z: -5.7, w: .3, h: .5, y: 2.75}, {z: -2.6, w: .9, h: 1.1, y: 2.6, n: 3}, {z: .8, w: 1.3, h: 1.4, y: 2.5, n: 3}, {z: 3.6, w: 1.2, h: 1.25, y: 2.45, n: 3}, {z: 5.2, w: .95, h: .95, y: 2.4}], 18)); k.l(turnZ([[0, 0], [.5, 0], [.44, .3], [0, .34]], 16), 0, 2.4, 5.15); k.gs(loft([{z: -1.6, w: .6, h: .5, y: 3.15}, {z: .1, w: .85, h: .85, y: 3.2, n: 3}, {z: 1.6, w: .7, h: .4, y: 3.05}], 12)); mir(s => k.d(bx(.08, .16, 1.5, .02), s * .62, 2.55, 4.0));
  for (const s of [-1, 1]) { k.l(plan([[s * .5, 2.3], [s * 4.6, 1.3], [s * 5.2, .5], [s * 4.7, -.3], [s * .5, -.9]], .22, .07), 0, 2.2, 0, 0, 0, s * .05); k.m(plan([[s * 3.7, 1.56], [s * 4.65, 1.33], [s * 5.28, .5], [s * 4.75, -.35], [s * 3.7, -.48]], .27, .04), 0, 2.19, 0, 0, 0, s * .05); k.hz(bx(.34, .04, 2.1, .01), s * 3.0, 2.5, .55); k.l(float(-3.6, 4.8, .85, .8, .05), s * 1.7); k.m(bx(.5, .05, 2.6, .02), s * 1.7, .47, .5); for (const z of [-1.0, 2.0]) k.m2(side([[z - .4, .4], [z + .4, .4], [z + .25, 2.2], [z - .25, 2.2]], .14, .03), s * 1.5); missile(k, s * 2.9, 1.85, -.4, 'wh'); k.m2(bx(.1, .5, 1.0, .02), s * 2.9, 2.14, .6); }
  k.m(side([[-4.2, 2.8], [-5.2, 4.7], [-6.1, 4.7], [-5.9, 2.6]], .18, .04)); k.l(side([[-5.0, 4.3], [-5.24, 4.75], [-6.15, 4.75], [-6.1, 4.3]], .22, .02)); k.l(plan([[-2.0, -4.6], [2.0, -4.6], [1.8, -5.8], [-1.8, -5.8]], .15, .04), 0, 2.95); k.rg(sph(.1, 7, 5), -5.25, 2.5, .5); k.g(sph(.1, 7, 5), 5.25, 2.5, .5); k.end();
  const pr = sub(b, 'a', 0, 2.4, 5.5, k => { k.d(turnZ([[0, 0], [.28, 0], [.2, .36], [0, .56]], 10)); spin(3, a => k.d(bx(.22, 1.2, .06, .02), Math.sin(a) * .65, Math.cos(a) * .65, .1, 0, .35, -a)); });
  const M = [-1, 1].map(s => mzl(b, s * 2.9, 1.85, 2.1, 'missile')), d = drift(b); g.userData = {refLen: 12, muzzle: M[0], muzzles: M, anim: t => { d(t); pr.rotation.z = t * 26; }}; return g;
};
// Skua: dart on one long ski, wings swept forward, a glowing jet
V.float_fighter = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'v');
  k.m(loft([{z: -4.8, w: .9, h: .9, y: 2.3, n: 3}, {z: -1.4, w: 1.4, h: 1.2, y: 2.25, n: 3}, {z: 2.0, w: 1.15, h: 1.05, y: 2.15, n: 3}, {z: 4.6, w: .6, h: .6, y: 2.0}, {z: 7.0, w: .05, h: .05, y: 1.8}], 14)); k.gs(loft([{z: .4, w: .75, h: .6, y: 2.7}, {z: 2.2, w: .7, h: .6, y: 2.6}, {z: 3.8, w: .2, h: .15, y: 2.35}], 12)); k.d(float(-4.2, 5.8, .9, .9, .05)); k.g(bx(.1, .05, 5, .01), 0, .54, .4); for (const z of [-1.6, 2.0]) k.d(side([[z - .6, .4], [z + .5, .4], [z + .2, 1.9], [z - .7, 1.9]], .22, .04));
  for (const s of [-1, 1]) { k.d(plan([[s * .4, .4], [s * 2.6, 1.5], [s * 2.6, -.4], [s * .4, -2.8]], .22, .06), 0, 2.2); k.m(plan([[s * 2.4, 1.4], [s * 5.4, 3.4], [s * 5.6, 2.6], [s * 2.4, -.5]], .22, .06), 0, 2.2, 0, 0, 0, s * -.12); k.l(plan([[s * 2.4, 1.48], [s * 5.42, 3.46], [s * 5.44, 3.2], [s * 2.4, 1.1]], .26, .02), 0, 2.2, 0, 0, 0, s * -.12); k.m(side([[-3.0, 0], [-4.7, 1.9], [-5.6, 1.9], [-4.8, -.1]], .16, .04), s * .28, 2.4, 0, 0, 0, s * -.35); k.d(side([[-1.6, .1], [.4, .1], [1.0, 1.8], [-.2, 1.8]], .12, .03), s * 2.55, .4); missile(k, s * 1.9, 1.85, -1.2, 'l'); k.d(bx(.1, .4, 1.0, .02), s * 1.9, 2.02, -.2); }
  k.d(turnZ([[0, 0], [.5, 0], [.56, .4], [.5, 1.0], [0, 1.0]], 12), 0, 2.3, -5.5); k.g(turnZ([[0, 0], [.38, 0], [.32, .1], [0, .1]], 12), 0, 2.3, -5.57); k.end();
  const M = [-1, 1].map(s => mzl(b, s * 1.9, 1.85, 1.3, 'missile')); g.userData = {refLen: 12, muzzle: M[0], muzzles: M, anim: drift(b)}; return g;
};

const T = {a: [['Lighthouse Slip', 'Two boat sheds and a small lighthouse on a floating deck with a slipway.'], ['Lighthouse Harbor', 'Three boat sheds under a tall striped lighthouse.'], ['Lighthouse Terminal', 'A great vault for flying boats, a crane bridge and a lighthouse seen from afar.']],
  v: [['Breaker Slip', 'Four blades curl like a breaking wave over a dark deck.'], ['Breaker Quay', 'Five rising wave blades and a horned lamp house.'], ['Breaker Crest', 'Two waves of blades meet under a burning lamp, horns hold the build ring.']]};
const makes = t => { const n = (DEFS[`seaplane_base_t${t}`]?.produces || []).filter(i => t < 2 || !DEFS[`seaplane_base_t${t - 1}`].produces.includes(i)).map(i => DEFS[i].label.toLowerCase()); return ` ${t > 1 ? 'Adds' : 'Builds'}: ${n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0]}.`; };
export const BASES = [1, 2, 3].map(t => { const e = (f, M, i) => ({name: T[f][t - 1][0], role: T[f][t - 1][1] + makes(t), stats: [i, 0, 0, 0], size: `Footprint ${FOOT[t - 1]}×${FOOT[t - 1]} · open water`, build: M[`seaplane_base_t${t}`]}); return {id: `seaplane_base_t${t}`, cat: 'Seaplane bases', tier: t, label: 'Seaplane base', sc: [.4, .34, .3][t - 1], a: e('a', A, 4), v: e('v', V, 3)}; });
export const PLANES = [{id: 'float_fighter', cat: 'Aircraft', tier: 1, label: 'Seaplane fighter',
  a: wrap('float_fighter', {name: 'Tern float fighter', role: 'Slim racer on two floats: keeps the sky over the fleet clear and rests on the water.', stats: [1, 4, 2, 4], size: '12 m long', build: A.float_fighter}, 'a'), v: wrap('float_fighter', {name: 'Skua ski dart', role: 'Dart on one ski with wings swept forward: keeps the sky over the fleet clear and rests on the water.', stats: [1, 5, 2, 4], size: '12 m long', build: V.float_fighter}, 'v')}];
