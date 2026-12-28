// Seaplane bases (three tiers, open water) and the seaplane fighter, both factions. Metres, water line at y = 0, front +z.
// One harbour that grows: a hall open to the front with the bay in it (factory_bays.js), a slipway from the hall floor down into the water, two piers beside
// it with fuel tanks and a crane, and a control tower behind. T1 one hall, T2 two hall roofs side by side, T3 one great hall with a gantry over the slipway.
// a: white halls with blue barrel roofs and a round glazed tower. v: ribbed blade roofs, claw cranes and a horned lamp tower.
import {Kit, sub, mir, spin, mzl, G, sph, loft, prism, side, plan, cham, bx, slab, turn, turnZ, tubeY, ring, ringZ, bar, rod, horn, dome, HP} from './art_kit.js';
import {yard, FOOT} from './art_fac_kit.js';
import {facet} from './art_rework.js';
import {DEFS} from './economy.js';
import {wrap} from './land5_tags.js';
const A = {}, V = {}, Y = (f, id, fn) => () => yard(f, id, fn);
const seat = (w, d, y, r = .12) => slab(w, d, y + 1.7, Math.min(w, d) * r, .16);
// slipway: a sloping ramp with rails and marks from the deck edge down under the water
function slip(k, c, z0, w, rail, mark) {
  const y = c.y, z1 = c.h2 - .3, y1 = -.7, at = u => [y + (y1 - y) * u + .05, z0 + (z1 - z0) * u], a = Math.atan2(y - y1, z1 - z0);
  k.co(side([[z0 - .4, y - .07], [z0, y - .07], [z1, y1], [z1, y1 - .9], [z0 - .4, y - 1.6]], w, .05));
  mir(s => { const [p, q] = at(0), [r, t] = at(1); k[rail](bar([s * w * .46, p + .1, q], [s * w * .46, r + .1, t], .22)); k.me(bar([s * w * .2, p, q], [s * w * .2, r, t], .14)); });
  for (let i = 0; i < 3; i++) { const [p, q] = at(.14 + i * .24); k.on(mark, [0, p + 3, q], [0, -1, 0], w * .16, .36); }
}
const buoys = (k, c, zs, m, top) => mir(s => zs.forEach(z => { k[m](turn([[0, -.5], [.5, -.4], [.62, 0], [.5, .35], [.16, .7], [.12, 1.1], [0, 1.1]], 12), s * (c.h2 - .7), .1, z); k[top](sph(.17, 8, 6), s * (c.h2 - .7), 1.3, z); }));

// front of the hall, start of the slipway, middle and width of a pier
const lay = c => { c.zH = [1.0, 1.4, 2.4][c.t - 1]; c.z0 = c.zH + .5; c.pw = c.h2 - c.W / 2 - .1; c.px = c.h2 - c.pw / 2 - .05; c.lp = c.h2 - c.z0; };

// ---------- Argan ----------
const arch = (r, h, l, n = 14) => prism(Array.from({length: n + 1}, (_, i) => [Math.cos(Math.PI * i / n) * r, Math.sin(Math.PI * i / n) * h]), l, .06);
function baseA(k, c, g) {
  lay(c); const {F, W, H, h2, B, z0, zH, pw, px, lp, y, t} = c, D = h2 + z0, zc = (z0 - h2) / 2;
  k.m(seat(F - .1, D - .1, y), 0, -1.75, zc); k.l(slab(F, D, .3, F * .06, .08), 0, y - .32, zc); k.co(slab(F - .5, D - .4, .05, F * .055, .02), 0, y - .04, zc); slip(k, c, z0, W - .1, 'l', 'hz');
  // piers with a round head, fenders and lamps
  mir(s => { k.co(bx(pw, y + 1.2, lp, .1), s * px, (y - 1.5) / 2, z0 + lp / 2 - pw * .3); k.co(turn([[0, 0], [pw / 2, 0], [pw / 2, y + 1.2], [0, y + 1.2]], 18), s * px, -1.35, h2 - pw * .55); k.m(bx(.3, .3, lp - pw * .4, .04), s * (W / 2 + .16), y - .12, z0 + lp / 2 - pw * .25); k.wh(bx(.14, .04, lp * .8, .005), s * (px + pw * .32), y - .14, z0 + lp * .42);
    k.me(tubeY(.09, 1.5, 8), s * px, y + .5, h2 - pw * .55); k.g(sph(.24, 10, 8), s * px, y + 1.4, h2 - pw * .55); for (let i = 0; i < t + 1; i++) k.d(tubeY(.2, 1.0, 10), s * (h2 - .04), .1, z0 + lp * (.12 + i * .6 / t)); });
  // hall: walls with ribs, back wall, lintel with lamps
  const zm = (zH + B) / 2 - .1, L = zH - B + .7; mir(s => { k.l(bx(.45, H + .2, L, .06), s * (W / 2 + .3), y + H / 2, zm); const n = 2 + t; for (let i = 0; i < n; i++) k.m(bx(.3, H + .3, .5, .04), s * (W / 2 + .62), y + H / 2, B + .1 + i * (L - .9) / (n - 1)); k.gs(bx(.06, H * .26, L * .74, .02), s * (W / 2 + .54), y + H * .62, zm); });
  k.l(bx(W + 1, H + .2, .35, .05), 0, y + H / 2, B - .35); k.g(bx(W * .8, .22, .05, .01), 0, y + H * .82, B - .16); for (let i = 0; i < t + 1; i++) k.m(bx(W / (t + 1) * .7, H * .5, .05, .01), W * ((i + .5) / (t + 1) - .5), y + H * .36, B - .16);
  k.hz(bx(W + 1.3, .3, .3, .04), 0, y + H + .3, zH + .4); for (let i = 0; i < 2 + t * 2; i++) k.g(bx(.5, .16, .12, .02), W * ((i + .5) / (2 + t * 2) - .5), y + H + .3, zH + .58);
  // roof: barrel vaults with white ribs, a skylight on the ridge and a glazed front
  const N = t === 2 ? 2 : 1, r = (W / 2 + .8) / N, h = [2.1, 2.3, 4.6][t - 1], y1 = y + H + .15; c.top = y1 + h;
  for (let v = 0; v < N; v++) { const x = (v * 2 + 1 - N) * r; k.m(arch(r, h, L + .3, 16), x, y1, zm); for (let i = 0; i < 2 + t; i++) k.l(arch(r + .06, h + .14, .36, 16), x, y1, B - .3 + i * (L - .1) / (1 + t)); k.gs(arch(r * .72, h * .74, .12), x, y1 + .08, zH + .43); for (const u of [-.42, 0, .42]) k.l(bx(.14, h * (u ? .68 : .8), .1, .01), x + u * r, y1 + h * (u ? .34 : .4), zH + .5);
    for (const u of t === 3 ? [-.44, 0, .44] : [0]) { const X = x + u * r, Y = y1 + h * Math.sqrt(1 - u * u), a = -u * 1.15 * h / r, w = t === 3 ? .24 : .5; k.l(bx(r * w, .5, L * .74, .08), X, Y - .02, zm, 0, 0, a); k.g(bx(r * w * .7, .1, L * .66, .02), X - Math.sin(a) * .25, Y - .02 + Math.cos(a) * .27, zm, 0, 0, a); } }
  mir(s => k.red(turn([[0, -.5], [.5, -.4], [.62, 0], [.5, .35], [.16, .7], [.12, 1.1], [0, 1.1]], 12), s * (W / 2 - .7), -.3, h2 - .75)); mir(s => k.g(sph(.17, 8, 6), s * (W / 2 - .7), .9, h2 - .75));
}
// control tower: striped shaft, glazed cab that leans out, a turning lamp and a radar bar
function light(k, c, g, x, z, r, h) {
  const y = c.y; k.co(turn([[0, 0], [r * 1.45, 0], [r * 1.35, h * .07], [0, h * .07]], 16), x, y - .05, z); k.l(turn([[0, 0], [r, 0], [r * .74, h * .74], [0, h * .74]], 18), x, y, z); for (const u of [.3, .54]) k.m(turn([[r * (1.02 - u * .32), 0], [r * (1.03 - u * .32 - .04), h * .1], [0, h * .1]], 18), x, y + h * u, z);
  const f = y + h * .72; k.m(turn([[0, 0], [r * .8, 0], [r * 1.5, h * .05], [r * 1.5, h * .075], [0, h * .075]], 18), x, f, z); k.gs(turn([[0, 0], [r * 1.25, 0], [r * 1.55, h * .11], [0, h * .11]], 14), x, f + h * .075, z); spin(7, (a, s, q) => k.l(rod([x + s * r * 1.27, f + h * .075, z + q * r * 1.27], [x + s * r * 1.57, f + h * .185, z + q * r * 1.57], .07, 5)));
  k.m(turn([[0, 0], [r * 1.75, 0], [r * 1.6, h * .025], [r * .5, h * .06], [0, h * .06]], 18), x, f + h * .185, z); k.me(tubeY(.06, h * .1, 6), x, f + h * .3, z); k.rg(sph(r * .16, 8, 6), x, f + h * .36, z);
  const q = sub(g, 'a', x, f + h * .27, z, p => { p.d(tubeY(r * .4, r * .4, 12)); mir(s => p.g(prism([[s * r * .3, -.08], [s * r * 1.5, -r * .28], [s * r * 1.5, r * .28], [s * r * .3, .08]], r * .16, .01))); }); c.anim.push(t => { q.rotation.y = t * 1.1; });
}
const tank = (k, x, y, z, r, l) => { k.wh(turnZ([[0, 0], [r * .5, .04], [r * .87, r * .3], [r, r * .7], [r, l - r * .7], [r * .87, l - r * .3], [r * .5, l - .04], [0, l]], 16), x, y + r + .15, z - l / 2); k.red(turnZ([[0, 0], [r * 1.03, 0], [r * 1.03, l * .12], [0, l * .12]], 16), x, y + r + .15, z - l * .06); for (const q of [-.3, .3]) k.d(bx(r * 1.5, r, .2, .03), x, y + r * .45, z + q * l); k.me(tubeY(r * .2, .3, 8), x, y + r * 2.2, z - l * .25); };
// jib crane on the right pier: the arm reaches over the middle of the slipway, above the clear height
function jib(k, c, g) {
  const {px: x, y, H, t} = c, z = c.z0 + c.lp * .36, yt = y + H + 1.1, r = .3 + t * .1; k.d(turn([[0, 0], [r * 2.2, 0], [r * 1.9, .5], [0, .5]], 12), x, y - .15, z); k.hz(bx(r * 1.7, yt - y - .2, r * 1.7, .06), x, (yt + y) / 2, z); for (const u of [.3, .7]) k.d(bx(r * 1.76, .4, r * 1.76, .04), x, y + (yt - y) * u, z);
  const a = sub(g, 'a', x, yt, z, q => { q.d(turn([[0, -.2], [r * 1.5, -.2], [r * 1.5, .25], [0, .25]], 14)); mir(s => q.hz(bar([r * 4, .6, s * r * .7], [-x, .6, s * r * .3], .22))); for (let i = 0; i < 5; i++) q.hz(bx(.14, .14, r * 1.2, .01), r * 2 - (x + r * 2) * i / 5, .6, 0); q.l(bx(r * 3.2, r * 3, r * 3, .1), r * 3.6, .7, 0); q.gs(bx(r * 2.2, r * 2, r * 2.4, .1), -r * .4, 1.1, 0); q.me(rod([0, 2.3, 0], [-x * .85, .7, 0], .05, 6)); q.me(rod([0, 2.3, 0], [r * 4, .8, 0], .05, 6)); q.hz(tubeY(.12, 1.8, 6), 0, 1.5); q.d(bx(.7, .62, .7, .06), -x + .3, .45, 0); q.g(turn([[0, 0], [.3, .05], [.3, .16], [0, .16]], 12), -x + .3, .06, 0); });
  c.anim.push(s => { a.rotation.y = .13 + Math.sin(s * .4) * .35; });
}
A.seaplane_base_t1 = Y('a', 'seaplane_base_t1', (k, c, g) => { baseA(k, c, g); light(k, c, g, 5.4, -6.0, .95, 12.6); jib(k, c, g); tank(k, -c.px, c.y - .15, c.z0 + 2.2, .72, 3.0); k.br(bx(.9, .7, .9, .08), -c.px, c.y + .2, c.z0 + 4.7); tank(k, -4, c.y, -6.6, .8, 2.4); });
A.seaplane_base_t2 = Y('a', 'seaplane_base_t2', (k, c, g) => { baseA(k, c, g); light(k, c, g, 9.4, -9.4, 1.35, 18.5); jib(k, c, g); for (const z of [2.6, 6.8]) tank(k, -c.px - .5, c.y - .15, c.z0 + z - .3, .95, 3.7); k.ol(bx(1.0, .8, 1.0, .08), -c.px + 1.1, c.y + .25, c.z0 + 2); k.br(bx(1.0, .8, 1.0, .08), -c.px + 1.1, c.y + .25, c.z0 + 3.4); for (const x of [-7, -3.6]) { k.wh(turn([[0, 0], [1.4, 0], [1.4, 3.0], [1.0, 3.6], [0, 3.8]], 16), x, c.y, -10.0); k.red(turn([[0, 0], [1.44, 0], [1.44, .4], [0, .4]], 16), x, c.y + 2.0, -10.0); } });
A.seaplane_base_t3 = Y('a', 'seaplane_base_t3', (k, c, g) => { baseA(k, c, g); light(k, c, g, 12.4, -13.4, 1.8, 24.5); for (const s of [-1, 1]) for (const z of [2.4, 6.6]) tank(k, s * (c.h2 - .82), c.y - .15, c.z0 + z, .7, 3.9); for (const x of [-12, -7.4, -2.8]) { k.wh(turn([[0, 0], [1.8, 0], [1.8, 5.0], [1.3, 5.8], [0, 6.1]], 18), x, c.y, -13.6); k.red(turn([[0, 0], [1.84, 0], [1.84, .5], [0, .5]], 18), x, c.y + 3.4, -13.6); }
  mir(s => { k.me(bx(.34, .12, c.lp - 1.6, .02), s * (c.W / 2 + .52), c.y - .06, c.z0 + c.lp / 2 - .4); k.l(bx(1.3, 1.6, 1.5, .1), s * (c.h2 - .8), c.y + .6, c.h2 - 4.4); k.gs(bx(1.36, .5, 1.0, .03), s * (c.h2 - .8), c.y + .95, c.h2 - 4.4); });
  const yt = c.y + c.H + .7, z1 = c.z0 + 2.4, z2 = c.h2 - 3, x = c.W / 2 + .52, b = sub(g, 'a', 0, 0, z1, q => { mir(s => { for (const e of [-1, 1]) q.hz(bar([s * x, c.y + .1, e * 1.5], [s * x, yt, e * .7], .34)); q.d(bx(.44, .5, 4.0, .06), s * x, c.y + .3, 0); q.hz(bx(.3, .3, 2.2, .03), s * x, c.y + c.H * .5, 0); }); for (const e of [-1, 1]) q.hz(bx(x * 2 + 1.2, .9, .4, .05), 0, yt + .3, e * .75); for (let i = 0; i < 9; i++) q.d(bx(.4, .92, 1.2, .02), (i - 4) * x / 4.4, yt + .3, 0); }), r = sub(b, 'a', 0, yt + .75, 0, q => { q.l(bx(2.2, 1.0, 2.6, .1), 0, .5); q.d(bx(1.2, .8, .9, .05), 0, -.35); q.g(turn([[0, 0], [.5, .05], [.5, .2], [0, .2]], 12), 0, -.85); }); c.anim.push(t => { b.position.z = z1 + (z2 - z1) * (.5 + .5 * Math.sin(t * .2)); r.position.x = Math.sin(t * .37) * x * .7; }); });

// ---------- Cavex ----------
const lamp = (c, g, x, y, z, r) => { const q = sub(g, 'v', x, y, z, k => { k.g(turn([[0, -r * 1.3], [r * .8, -r * .3], [r * .8, r * .3], [0, r * 1.3]], 6)); }), o = sub(g, 'v', x, y, z, k => { k.l(ring(r * 1.5, r * .13, 6)); mir(s => k.d(bx(r * .3, r * .5, r * .3, .03), s * r * 1.5, 0, 0)); }); sub(g, 'v', x, y, z, k => mir(s => k.d(horn([[0, -r * 3.2, 0, r * .3], [s * r * 1.5, -r * 1.7, 0, r * .22], [s * r * 1.7, 0, 0, r * .12]], 6, 8)))); c.anim.push(t => { q.rotation.y = t; o.rotation.x = Math.sin(t * .8) * .2; }); };
const ridge = (r, h) => [[-r, 0], [-r * 1.02, h * .3], [-r * .6, h * .74], [-r * .12, h], [r * .12, h], [r * .6, h * .74], [r * 1.02, h * .3], [r, 0]];
function baseV(k, c, g) {
  lay(c); const {F, W, H, h2, B, z0, zH, pw, px, lp, y, t} = c, D = h2 + z0, zc = (z0 - h2) / 2, hex = (w, d) => { const a = w / 2, b = d / 2, q = w * .14; return [[-a, -b + q], [-a + q, -b], [a - q, -b], [a, -b + q], [a, b], [-a, b]]; };
  k.d(plan(hex(F, D), y + 1.6, .12), 0, -1.7, zc); k.l(plan(hex(F + .06, D + .06), .18, .04), 0, y * .42, zc); k.co(plan(hex(F - .5, D - .4), .08, .03), 0, y - .08, zc); slip(k, c, z0, W - .1, 'm', 'g');
  // piers: long blades that run out to a point
  mir(s => { const o = [[s * (W / 2 + .05), z0 - .3], [s * h2, z0 - .3], [s * h2, h2 - pw * 1.2], [s * (W / 2 + .05), h2 - .05]]; k.d(plan(o, y + 1.2, .1), 0, -1.35); k.l(plan([o[2], o[3], [o[3][0], o[3][1] - .5], [o[2][0], o[2][1] - .5]], .1, .02), 0, y - .16); k.g(bx(.12, .08, lp * .74, .01), s * (W / 2 + .3), y - .12, z0 + lp * .42);
    k.m(horn([[s * (W / 2 + .7), y - .2, h2 - pw * .8, .3], [s * (W / 2 + .75), y + 1.2, h2 - pw * .7, .22], [s * (W / 2 + .5), y + 2.0, h2 - pw * .4, .05]], 6, 8)); k.g(sph(.22, 8, 6), s * (W / 2 + .5), y + 2.0, h2 - pw * .4); });
  // hall: dark walls, red ribs that bend over the roof and end in a spur
  const zm = (zH + B) / 2 - .1, L = zH - B + .7; mir(s => k.d(bx(.45, H + .2, L, .06), s * (W / 2 + .3), y + H / 2, zm)); k.d(bx(W + 1, H + .2, .35, .05), 0, y + H / 2, B - .35); for (let i = 0; i < 2 + t; i++) k.g(prism([[-.34, 0], [.34, 0], [.2, H * .5], [-.2, H * .5]], .05, .01), W * ((i + .5) / (2 + t) - .5), y + H * .2, B - .16);
  const N = t === 2 ? 2 : 1, r = (W / 2 + .8) / N, h = [2.4, 2.8, 5.2][t - 1], y1 = y + H + .15, n = 2 + t; c.top = y1 + h;
  for (let i = 0; i < n; i++) { const z = B - .2 + i * (L - .2) / (n - 1); mir(s => k.m(side([[z - .45, -.2], [z + .45, -.2], [z + .3, H + .4], [z - .3, H + .4]], .36, .06), s * (W / 2 + .66), y)); }
  for (let v = 0; v < N; v++) { const x = (v * 2 + 1 - N) * r; k.d(prism(ridge(r, h), L + .3, .08), x, y1, zm); for (let i = 0; i < n; i++) { const z = B - .2 + i * (L - .2) / (n - 1), e = i === n - 1; k[e ? 'l' : 'm'](prism(ridge(r + .12, h + .22), e ? .3 : .55, .06), x, y1, z); k.m(side([[z - .5, 0], [z + .5, 0], [z + .9 + t * .2, .7 + t * .35], [z - .1, .5 + t * .2]], .3 + t * .08, .06), x, y1 + h); if (i < n - 1) mir(s => { const w = (L - .2) / (n - 1); k.g(prism([[-r * .22, -.07], [r * .22, -.07], [r * .22, .07], [-r * .22, .07]], w * .3, .02), x + s * r * .8, y1 + h * .54 + .06, z + w / 2, 0, 0, s * -Math.atan2(h * .44, r * .42)); }); }
    k.g(prism([[-r * .6, h * .16], [0, h * .62], [r * .6, h * .16], [r * .6, h * .34], [0, h * .82], [-r * .6, h * .34]], .1, .02), x, y1, zH + .52); }
  k.l(bx(W + 1.3, .3, .3, .04), 0, y + H + .28, zH + .42); mir(s => { k.m2(turn([[0, -.6], [.55, 0], [.3, .8], [0, 1.2]], 6), s * (W / 2 - .7), -.35, h2 - .8); k.g(sph(.17, 8, 6), s * (W / 2 - .7), .9, h2 - .8); });
}
// tower: a leaning blade with a glowing cabin between two horns
function mast(k, c, g, x, z, r, h) {
  const y = c.y; k.d(turn([[0, 0], [r * 1.6, 0], [r * 1.2, h * .1], [0, h * .1]], 6), x, y - .05, z); k.m(turn([[0, 0], [r, 0], [r * .62, h * .6], [0, h * .6]], 6), x, y, z); for (const u of [.2, .4]) k.l(turn([[0, 0], [r * (1.06 - u * .62), 0], [r * (1.0 - u * .62), h * .03], [0, h * .03]], 6), x, y + h * u, z);
  k.d(turn([[0, 0], [r * .7, 0], [r * 1.7, h * .07], [r * 1.7, h * .09], [0, h * .09]], 6), x, y + h * .56, z); k.gs(turn([[0, 0], [r * 1.4, 0], [r * 1.6, h * .1], [0, h * .1]], 6), x, y + h * .65, z); k.m(turn([[0, 0], [r * 1.9, 0], [r * 1.0, h * .06], [0, h * .07]], 6), x, y + h * .75, z); lamp(c, g, x, y + h * .75 + r * 2.6, z, r * .8);
}
const vat = (k, x, y, z, r, h) => { k.d(turn([[0, 0], [r, 0], [r, h], [r * .7, h * 1.15], [0, h * 1.15]], 6), x, y, z); k.g(ring(r * .98, r * .07, 6), x, y + h * .5, z); k.l(turn([[0, 0], [r * 1.08, 0], [r * 1.08, h * .12], [0, h * .12]], 6), x, y + h * .84, z); k.m(tubeY(r * .22, h * .3, 6), x, y + h * 1.2, z); };
// claw crane: a thorn on the pier that turns, its two fingers hang over the slipway above the clear height
function claw(k, c, g, s, z, ph) {
  const {px: x, y, H, t} = c, q = .32 + t * .11, yt = y + H + .7; k.d(turn([[0, 0], [Math.min(q * 2.4, c.pw * .43), 0], [q * 1.7, .8], [0, .8]], 6), s * x, y - .2, z); k.l(ring(q * 1.9, .1, 6), s * x, y + .3, z);
  const X = Math.min(x, 9 + t), a = sub(g, 'v', s * x, y + .5, z, p => { const u = yt - y; p.m(horn([[0, 0, 0, q * 1.4], [s * .5, u * .55, 0, q * 1.2], [0, u + .4, 0, q], [-s * X * .45, u + 1.4, 0, q * .75], [-s * X * .85, u + .9, 0, q * .4]], 7, 14)); p.l(horn([[s * q * 1.2, .6, 0, q * .3], [s * (q * 1.2 + .5), u * .55, 0, q * .4], [s * q * .8, u + .9, 0, q * .35], [-s * X * .4, u + 1.4 + q * .7, 0, q * .1]], 5, 12)); for (const e of [-1, 1]) p.d(horn([[-s * X * .82, u + .9, 0, q * .36], [-s * X * .95, u + .8, e * .8, q * .28], [-s * X, u + .25, e * .5, .05]], 5, 7)); p.g(sph(q * .42, 10, 8), -s * X * .92, u + .5, 0); });
  c.anim.push(t => { a.rotation.y = s * .15 + Math.sin(t * .4 + ph) * .33; });
}
V.seaplane_base_t1 = Y('v', 'seaplane_base_t1', (k, c, g) => { baseV(k, c, g); mast(k, c, g, 5.0, -6.1, .95, 12.2); claw(k, c, g, 1, c.z0 + 2.4, 0); for (const z of [1.2, 2.9]) vat(k, -c.px, c.y - .15, c.z0 + z, .8, 1.7); vat(k, -4.4, c.y, -6.4, 1.0, 2.4); });
V.seaplane_base_t2 = Y('v', 'seaplane_base_t2', (k, c, g) => { baseV(k, c, g); mast(k, c, g, 8.6, -9.5, 1.35, 18); claw(k, c, g, 1, c.z0 + 3.8, 0); for (const [x, z] of [[-.7, 1.4], [.8, 2.9], [-.7, 4.4]]) vat(k, -c.px + x, c.y - .15, c.z0 + z, 1.0, 2.3); for (const x of [-7.4, -4.4]) vat(k, x, c.y, -9.9, 1.4, 3.4); });
V.seaplane_base_t3 = Y('v', 'seaplane_base_t3', (k, c, g) => { baseV(k, c, g); mast(k, c, g, 11.6, -13.3, 1.8, 25); claw(k, c, g, 1, c.z0 + 7.4, 0); claw(k, c, g, -1, c.z0 + 7.4, 2.2); for (const s of [-1, 1]) for (const z of [1.5, 4.0]) vat(k, s * c.px, c.y - .15, c.z0 + z, 1.1, 2.8); for (const x of [-11, -7, -3]) vat(k, x, c.y, -13.5, 1.8, 4.8); });

// ---------- seaplane fighter, 12 m ----------
const float = (z0, z1, w, h, y) => loft([{z: z0, w: w * .3, h: h * .35, y: y + h * .25, tb: .5}, {z: z0 + (z1 - z0) * .3, w: w * .85, h: h * .85, y: y + h * .05, n: 3, tb: .5}, {z: z0 + (z1 - z0) * .6, w, h, y, n: 3, tb: .5}, {z: z1 - (z1 - z0) * .1, w: w * .6, h: h * .7, y: y + h * .14, tb: .6}, {z: z1, w: w * .1, h: h * .15, y: y + h * .34}], 14);
const drift = b => t => { b.position.y = Math.sin(t * 1.4) * .08; b.rotation.z = Math.sin(t) * .015; };
const missile = (k, x, y, z, m) => { k[m](turnZ([[0, 0], [.13, .05], [.13, 1.9], [0, 2.4]], 8), x, y, z); spin(4, a => k.d(bx(.03, .5, .3, .01), x, y, z + .2, 0, 0, a), .78); };
// Tern: slim racing plane on two floats, one propeller, missiles under the wing
A.float_fighter = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a');
  const F = (z, w, t, c, m) => ({z, p: [[0, t], [w * .45, t], [w, c], [w * .72, m], [0, m]]}); // jet on two floats: chined nose, side intakes, canted fins
  k.l(facet([F(-5.6, .5, 2.85, 2.55, 2.25), F(-2.8, .8, 3.1, 2.5, 2.0), F(.4, .85, 3.1, 2.45, 1.95), F(3.2, .6, 2.85, 2.4, 2.0), F(6.2, .06, 2.4, 2.35, 2.28)])); k.gs(facet([{z: .2, p: [[0, 3.6], [.26, 3.55], [.5, 3.0], [0, 2.9]]}, {z: 1.8, p: [[0, 3.5], [.25, 3.45], [.5, 2.9], [0, 2.8]]}, {z: 3.6, p: [[0, 2.82], [.12, 2.8], [.3, 2.6], [0, 2.55]]}])); k.m(facet([{z: -4.2, p: [[0, 3.02], [.18, 3.02], [.3, 2.9], [0, 2.9]]}, {z: .25, p: [[0, 3.62], [.24, 3.57], [.46, 3.0], [0, 2.95]]}])); k.d(bx(1.3, .75, .4, .1), 0, 2.52, -5.55); mir(s => { k.g(turnZ([[0, 0], [.25, 0], [.2, .1], [0, .1]], 12), s * .34, 2.52, -5.84);
    k.m(side([[1.9, 2.05], [2.6, 2.75], [2.2, 2.95], [-3.2, 2.95], [-3.6, 2.3], [-1.0, 2.0]], .62, .07), s * 1.0); k.d(side([[2.0, 2.15], [2.5, 2.7], [2.2, 2.85], [1.7, 2.85], [1.7, 2.15]], .44, .02), s * 1.02, 0, .1); k.m(side([[-3.5, 0], [-5.2, 1.9], [-6.1, 1.9], [-5.6, 0]], .16, .04), s * .95, 2.8, 0, 0, 0, -s * .36); k.l(side([[-4.75, 1.4], [-5.25, 1.97], [-6.15, 1.97], [-5.95, 1.4]], .2, .02), s * .95, 2.8, 0, 0, 0, -s * .36); });
  for (const s of [-1, 1]) { k.m(plan([[s * .8, 2.2], [s * 5.1, -.7], [s * 5.3, -1.9], [s * .8, -2.4]], .22, .07), 0, 2.2, 0, 0, 0, s * .05); k.l(plan([[s * .9, 2.15], [s * 5.12, -.68], [s * 5.16, -1.0], [s * .9, 1.6]], .28, .02), 0, 2.18, 0, 0, 0, s * .05); k.d(plan([[s * 1.4, -1.8], [s * 4.8, -1.45], [s * 4.8, -1.8], [s * 1.4, -2.2]], .28, .02), 0, 2.18, 0, 0, 0, s * .05); k.l(float(-3.6, 4.8, .85, .8, .05), s * 1.7); k.m(bx(.5, .05, 2.6, .02), s * 1.7, .47, .5); for (const z of [-1.0, 2.0]) k.m2(side([[z - .4, .4], [z + .4, .4], [z + .25, 2.2], [z - .25, 2.2]], .14, .03), s * 1.5); missile(k, s * 2.9, 1.85, -.4, 'wh'); k.m2(bx(.1, .5, 1.0, .02), s * 2.9, 2.14, .6); }
  k.m(plan([[-2.6, -4.5], [-1, -3.6], [1, -3.6], [2.6, -4.5], [2.6, -5.5], [-2.6, -5.5]], .14, .04), 0, 2.45); k.rg(sph(.1, 7, 5), -5.3, 2.6, -1.2); k.g(sph(.1, 7, 5), 5.3, 2.6, -1.2); k.end();
  const M = [-1, 1].map(s => mzl(b, s * 2.9, 1.85, 2.1, 'missile')), d = drift(b); g.userData = {refLen: 12, muzzle: M[0], muzzles: M, anim: t => { d(t); }}; return g;
};
// Skua: dart on one long ski, wings swept forward, a glowing jet
V.float_fighter = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'v');
  k.m(loft([{z: -4.8, w: .9, h: .9, y: 2.3, n: 3}, {z: -1.4, w: 1.4, h: 1.2, y: 2.25, n: 3}, {z: 2.0, w: 1.15, h: 1.05, y: 2.15, n: 3}, {z: 4.6, w: .6, h: .6, y: 2.0}, {z: 7.0, w: .05, h: .05, y: 1.8}], 14)); k.gs(loft([{z: .4, w: .75, h: .6, y: 2.7}, {z: 2.2, w: .7, h: .6, y: 2.6}, {z: 3.8, w: .2, h: .15, y: 2.35}], 12)); k.d(float(-4.2, 5.8, .9, .9, .05)); k.g(bx(.1, .05, 5, .01), 0, .54, .4); for (const z of [-1.6, 2.0]) k.d(side([[z - .6, .4], [z + .5, .4], [z + .2, 1.9], [z - .7, 1.9]], .22, .04));
  for (const s of [-1, 1]) { k.d(plan([[s * .4, .4], [s * 2.6, 1.5], [s * 2.6, -.4], [s * .4, -2.8]], .22, .06), 0, 2.2); k.m(plan([[s * 2.4, 1.4], [s * 5.4, 3.4], [s * 5.6, 2.6], [s * 2.4, -.5]], .22, .06), 0, 2.2, 0, 0, 0, s * -.12); k.l(plan([[s * 2.4, 1.48], [s * 5.42, 3.46], [s * 5.44, 3.2], [s * 2.4, 1.1]], .26, .02), 0, 2.2, 0, 0, 0, s * -.12); k.m(side([[-3.0, 0], [-4.7, 1.9], [-5.6, 1.9], [-4.8, -.1]], .16, .04), s * .28, 2.4, 0, 0, 0, s * -.35); k.d(side([[-1.6, .1], [.4, .1], [1.0, 1.8], [-.2, 1.8]], .12, .03), s * 2.55, .4); missile(k, s * 1.9, 1.85, -1.2, 'l'); k.d(bx(.1, .4, 1.0, .02), s * 1.9, 2.02, -.2); }
  k.d(turnZ([[0, 0], [.5, 0], [.56, .4], [.5, 1.0], [0, 1.0]], 12), 0, 2.3, -5.5); k.g(turnZ([[0, 0], [.38, 0], [.32, .1], [0, .1]], 12), 0, 2.3, -5.57); k.end();
  const M = [-1, 1].map(s => mzl(b, s * 1.9, 1.85, 1.3, 'missile')); g.userData = {refLen: 12, muzzle: M[0], muzzles: M, anim: drift(b)}; return g;
};

const T = {a: [['Lighthouse Slip', 'A boat hall with a wide open door: finished planes roll down the slipway into the water.'], ['Lighthouse Harbor', 'Two halls side by side over a wider slipway, with a bigger crane and a taller tower.'], ['Lighthouse Terminal', 'One great hall for the largest seaplanes, a gantry over the slipway and fuel piers on both sides.']],
  v: [['Breaker Slip', 'A ribbed hall with a wide open mouth: finished planes slide down the slipway into the water.'], ['Breaker Quay', 'Two ribbed halls side by side over a wider slipway, with a claw crane and a horned tower.'], ['Breaker Crest', 'One great ribbed hall for the largest seaplanes, with two claw cranes over the slipway.']]};
const makes = t => { const n = (DEFS[`seaplane_base_t${t}`]?.produces || []).filter(i => t < 2 || !DEFS[`seaplane_base_t${t - 1}`].produces.includes(i)).map(i => DEFS[i].label.toLowerCase()); return ` ${t > 1 ? 'Adds' : 'Builds'}: ${n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0]}.`; };
export const BASES = [1, 2, 3].map(t => { const e = (f, M, i) => ({name: T[f][t - 1][0], role: T[f][t - 1][1] + makes(t), stats: [i, 0, 0, 0], size: `Footprint ${FOOT[t - 1]}×${FOOT[t - 1]} · open water`, build: M[`seaplane_base_t${t}`]}); return {id: `seaplane_base_t${t}`, cat: 'Seaplane bases', tier: t, label: 'Seaplane base', sc: [.4, .34, .3][t - 1], a: e('a', A, 4), v: e('v', V, 3)}; });
export const PLANES = [{id: 'float_fighter', cat: 'Aircraft', tier: 1, label: 'Seaplane fighter',
  a: wrap('float_fighter', {name: 'Tern float fighter', role: 'Slim jet on two floats: keeps the sky over the fleet clear and rests on the water.', stats: [1, 4, 2, 4], size: '12 m long', build: A.float_fighter}, 'a'), v: wrap('float_fighter', {name: 'Skua ski dart', role: 'Dart on one ski with wings swept forward: keeps the sky over the fleet clear and rests on the water.', stats: [1, 5, 2, 4], size: '12 m long', build: V.float_fighter}, 'v')}];
