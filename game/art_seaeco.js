// Extractors for the sea floor (three tiers, both factions). Metres, y = 0 is the sea floor, everything stays under about 6 / 8 / 11 m. All tiers stand on the same 8 x 8 plot. Same yield as on land, other shapes:
// a: white pressure spheres on anchored legs, a screw below, a lit riser hose held up by floats. v: ribbed shells that claw into the ground round a glowing drill.
import * as THREE from 'three';
import {Kit, sub, mir, spin, G, sph, bx, turn, turnZ, tubeY, ring, ringZ, bar, rod, hose, horn, dome, TAU, HP} from './art_kit.js';
import {stat} from './economy.js';
const A = {}, V = {};
const silt = (k, r, n = 9) => { k.rock(turn([[0, 0], [r, 0], [r * .8, .16], [r * .5, .24], [0, .26]], 14), 0, -.05); spin(n, (a, s, c, i) => k.rock(sph(.2 + (i * 7 % 5) * .06, 6, 4), s * r * .93, .04, c * r * .93)); };
// screw: a cone with a winding flight, point down at y = 0
const screw = (k, r, h, turns, m, edge) => { k[m](turn([[0, 0], [r * .5, h * .3], [r * .62, h], [0, h]], 12)); const n = turns * 7; for (let i = 0; i < n; i++) { const a = i / 7 * TAU, u = (i + .5) / n, R = r * (.35 + .65 * Math.min(1, u * 1.5)); k[edge](new THREE.BoxGeometry(R, .1, R * 1.05), Math.sin(a) * R * .5, .12 + u * (h - .3), Math.cos(a) * R * .5, 0, a + HP, .16); } };
// anchored leg: knee strut, wide foot, a spike through it
const leg = (k, s, c, r0, y0, r1, w, m, foot) => { const q = (r0 + r1) * .56; k[m](bar([s * r0, y0, c * r0], [s * q, y0 * .92, c * q], w * 1.15)); k[m](bar([s * q, y0 * .92, c * q], [s * r1, .3, c * r1], w)); k.d(sph(w * .75, 8, 6), s * q, y0 * .92, c * q); k[foot](turn([[0, 0], [w * 2.0, 0], [w * 1.7, .22], [w * .8, .4], [0, .4]], 10), s * r1, 0, c * r1); k.me(tubeY(w * .3, .7, 6), s * r1, .35, c * r1); };
// riser: a hose with light collars, and beads of light that climb it
function riser(g, k, f, L, pts, r, n, beads = 3) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); k.d(hose(pts, r, 14)); for (let i = 1; i < n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), q = new THREE.TorusGeometry(r * 1.15, r * .34, 4, 9); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), t)); k.g(q, p.x, p.y, p.z); }
  const b = Array.from({length: beads}, () => sub(g, f, ...pts[0], q => q.g(sph(r * 1.5, 8, 6)))); L.push(t => b.forEach((o, i) => { c.getPointAt(1 - (t * .22 + i / beads) % 1, o.position); }));
}
const porthole = (k, x, y, z, a, r) => { const s = Math.sin(a), c = Math.cos(a); k.d(new THREE.TorusGeometry(r, r * .28, 4, 12), x + s * .02, y, z + c * .02, 0, a); k.g(turnZ([[0, 0], [r * .9, 0], [r * .7, r * .3], [0, r * .4]], 12), x - s * .03, y, z - c * .03, 0, a); };
const flood = (k, x, y, z, a, r = .22, h = .7) => { k.me(rod([x, y - h, z], [x, y, z], .05, 6)); k.d(turnZ([[0, -r], [r * .8, -r * .8], [r * 1.2, r * .6], [0, r * .6]], 12), x, y, z, 0, a); k.g(turnZ([[0, 0], [r, 0], [0, r * .4]], 10), x + Math.sin(a) * r * .5, y, z + Math.cos(a) * r * .5, 0, a); };
// a finished model brought to another plot: sx sideways, sy in height
export const fit = (g, n, sx, sy = sx) => { const o = G(), u = g.userData; g.scale.set(sx, sy, sx); o.add(g); o.userData = {...u, footprint: [n, n]}; return o; };
const done = (g, n, L) => { g.userData = {footprint: [n, n], anim: t => { for (const a of L) a(t); }}; return g; };
const ball = r => sph(r, r > .8 ? 18 : 10, r > .8 ? 12 : 7);

// ---------- Argan ----------
// Bell pump: one pressure sphere on four legs, the screw in its belly, a riser hose held by a yellow float
A.sea_extractor = () => {
  const g = G(), k = new Kit(g, 'a'), L = []; silt(k, 3.5); k.co(ring(1.25, .22, 24), 0, .2); spin(4, (a, s, c) => leg(k, s, c, 1.1, 2.5, 3.1, .32, 'm', 'l'), Math.PI / 4);
  k.l(ball(1.42), 0, 2.75); k.m(turn([[1.0, -.3], [1.52, -.26], [1.52, .26], [1.0, .3]], 24), 0, 2.75); k.d(turn([[0, 0], [.95, 0], [1.12, .5], [0, .5]], 16), 0, 1.25); for (const a of [0, 1.25, -1.25, Math.PI]) porthole(k, Math.sin(a) * 1.28, 3.35, Math.cos(a) * 1.28, a, .27); k.hz(tubeY(.42, .3, 14), 0, 4.2); k.d(tubeY(.3, .3, 12), 0, 4.4);
  riser(g, k, 'a', L, [[0, 4.3, 0], [.1, 5.0, -.2], [1.0, 5.1, -1.0], [2.1, 3.8, -1.9], [2.5, 1.6, -2.3], [2.7, .3, -2.4]], .17, 8); k.hz(ball(.42), .75, 5.25, -.75); for (const s of [-1, 1]) { flood(k, s * 1.75, 3.6, 1.2, s * .5); k.me(rod([s * 1.0, 2.9, .6], [s * 1.75, 2.95, 1.2], .06)); } k.rg(sph(.12, 8, 6), -.2, 4.62, .1); k.end();
  const d = sub(g, 'a', 0, 0, 0, q => screw(q, .78, 1.6, 2, 'me', 'hz')); L.push(t => { d.rotation.y = -t * 2.6; d.position.y = -Math.max(0, Math.sin(t * 1.1)) * .3; });
  const p = [-1, 1].map(s => sub(g, 'a', s * 1.62, 1.6, -.5, q => { q.d(tubeY(.2, 1.4, 10)); q.wh(tubeY(.13, 1.9, 10), 0, .5); q.hz(tubeY(.26, .2, 10), 0, 1.4); })); L.push(t => p.forEach((o, i) => { o.position.y = 1.6 + Math.sin(t * 1.7 + i * Math.PI) * .35; })); return done(g, 7.4, L);
};
// Ring station: a round habitat ring on six legs with a drill bell that dives in and out of its middle
A.adv_sea_extractor = () => {
  const g = G(), k = new Kit(g, 'a'), L = [], R = 2.65, Y = 2.7; silt(k, 3.7, 12); k.co(ring(1.6, .28, 24), 0, .25); spin(6, (a, s, c) => leg(k, s, c, R, Y, 3.5, .32, 'm', 'l'));
  k.l(new THREE.TorusGeometry(R, .72, 14, 36).rotateX(HP), 0, Y); spin(6, (a, s, c) => k.m(turnZ([[0, -.35], [.84, -.35], [.84, .35], [0, .35]], 16), s * R, Y, c * R, 0, a + HP)); spin(12, (a, s, c, i) => { if (i % 2) porthole(k, s * (R + .62), Y + .22, c * (R + .62), a, .22); });
  spin(3, (a, s, c) => { k.me(bar([s * R, Y + .6, c * R], [s * .95, 5.2, c * .95], .24)); k.wh(turn([[0, 0], [.5, .1], [.62, .5], [.62, 1.2], [.5, 1.6], [0, 1.7]], 14), s * R, Y + .5, c * R); k.red(ring(.63, .06, 14), s * R, Y + 1.4, c * R); }, Math.PI / 6); k.m(ring(1.0, .2, 20), 0, 5.2); k.g(ring(1.0, .07, 20), 0, 5.42);
  for (const a of [.52, 2.62, -1.57]) { const s = Math.sin(a), c = Math.cos(a); riser(g, k, 'a', L, [[s * .8, 5.3, c * .8], [s * 1.5, 6.6, c * 1.5], [s * 2.7, 6.1, c * 2.7], [s * 3.5, 3.6, c * 3.5], [s * 3.5, .3, c * 3.5]], .18, 8, 2); k.hz(ball(.42), s * 2.05, 6.85, c * 2.05); } for (const s of [-1, 1]) flood(k, s * 1.3, 4.3, 2.35, s * .4, .28, 1.2); k.end();
  const b = sub(g, 'a', 0, 0, 0, q => { q.l(ball(1.15), 0, 3.6); q.m(turn([[.8, -.2], [1.22, -.18], [1.22, .18], [.8, .2]], 20), 0, 3.6); q.d(tubeY(.34, 2.5, 12), 0, 5.35); q.hz(tubeY(.44, .4, 12), 0, 6.5); q.rg(sph(.17, 8, 6), 0, 6.85); for (const a of [0, 2.1, -2.1]) porthole(q, Math.sin(a) * 1.0, 4.05, Math.cos(a) * 1.0, a, .24); q.d(turn([[0, 0], [.8, 0], [.95, .5], [0, .5]], 16), 0, 2.2); });
  const d = sub(b, 'a', 0, .2, 0, q => screw(q, 1.15, 2.2, 2.5, 'me', 'hz')); L.push(t => { b.position.y = Math.sin(t * .8) * .35 + .3; d.rotation.y = -t * 2.4; }); return done(g, 8, L);
};
// Abyss works: a great pressure dome with a tower, ballast spheres round it, three big screws under the skirt
A.apex_sea_extractor = () => {
  const g = G(), k = new Kit(g, 'a'), L = [], R = 4.75; silt(k, 5.7, 16); k.co(turn([[0, 0], [4.0, 0], [3.7, .7], [0, .7]], 24));
  k.d(turn([[0, 0], [3.1, 0], [3.3, 1.3], [0, 1.3]], 24), 0, .6); k.g(ring(3.24, .1, 32), 0, 1.35); k.l(dome(3.25, 3.4, 28), 0, 2.2); k.m(turn([[2.6, 0], [3.45, 0], [3.45, .7], [2.6, .7]], 28), 0, 1.75); spin(8, (a, s, c) => k.m(hose([[s * 3.3, 2.5, c * 3.3], [s * 2.95, 4.0, c * 2.95], [s * 1.5, 5.45, c * 1.5]], .16, 6)), Math.PI / 8); spin(8, (a, s, c) => porthole(k, s * 3.02, 3.55, c * 3.02, a, .36));
  spin(6, (a, s, c, i) => { if (i % 2) leg(k, s, c, 3.2, 2.6, 5.2, .5, 'm', 'l'); }); spin(3, (a, s, c) => { k.l(ball(.95), s * R, 1.6, c * R); k.m(ring(.97, .13, 20), s * R, 1.6, c * R); k.d(tubeY(.5, .8, 12), s * R, .5, c * R); k.hz(tubeY(.3, .3, 10), s * R, 2.65, c * R); k.me(rod([s * 3.0, 2.0, c * 3.0], [s * 4.0, 1.8, c * 4.0], .3, 10)); }, TAU / 4);
  k.d(tubeY(1.15, .7, 18), 0, 5.8); k.l(turn([[0, 0], [1.0, 0], [.8, 2.2], [0, 2.2]], 18), 0, 6.1); k.gs(turn([[0, 0], [.95, 0], [1.05, .8], [0, .8]], 16), 0, 8.2); k.m(turn([[0, 0], [1.25, 0], [1.0, .4], [0, .6]], 18), 0, 9.0); k.me(tubeY(.07, .9, 6), 0, 9.9); k.rg(sph(.18, 8, 6), 0, 10.4);
  for (const a of [Math.PI / 6, Math.PI * 5 / 6, Math.PI * 1.5]) { const s = Math.sin(a), c = Math.cos(a); riser(g, k, 'a', L, [[s * .8, 7.4, c * .8], [s * 2.4, 8.6, c * 2.4], [s * 4.1, 7.6, c * 4.1], [s * 5.2, 4.4, c * 5.2], [s * 5.5, .3, c * 5.5]], .26, 10, 2); k.hz(ball(.6), s * 3.2, 8.75, c * 3.2); } for (const s of [-1, 1]) flood(k, s * 2.2, 5.3, 2.3, s * .5, .36, 1.6); k.end();
  const D = [0, 1, 2].map(i => { const a = i * TAU / 3, s = Math.sin(a), c = Math.cos(a); return sub(g, 'a', s * 4.5, 0, c * 4.5, q => { screw(q, .85, 1.9, 2, 'me', 'hz'); q.d(tubeY(.42, 2.2, 12), 0, 2.9); q.wh(tubeY(.3, 1.4, 12), 0, 4.4); q.hz(tubeY(.5, .3, 12), 0, 4.0); }); }); spin(3, (a, s, c) => { const h = sub(g, 'a', 0, 0, 0, q => { q.m(bar([s * 3.0, 2.9, c * 3.0], [s * 4.0, 2.9, c * 4.0], .7)); q.m(turn([[.5, 0], [.75, 0], [.75, .8], [.5, .8]], 14), s * 4.5, 2.5, c * 4.5); }); return h; });
  L.push(t => D.forEach((o, i) => { o.rotation.y = -t * 2.2; o.position.y = .45 - Math.max(0, Math.sin(t * .9 + i * 2.1)) * 1.1; })); return done(g, 12, L);
};

// ---------- Cavex ----------
const shell = (k, r, h, y, n) => { k.d(turn([[0, 0], [r * .96, 0], [r * .9, h * .4], [r * .62, h * .76], [r * .25, h * .97], [0, h]], n * 2), 0, y); spin(n, (a, s, c) => k.m(horn([[s * r, y, c * r, r * .15], [s * r * .94, y + h * .42, c * r * .94, r * .14], [s * r * .66, y + h * .8, c * r * .66, r * .11], [s * r * .2, y + h * 1.06, c * r * .2, r * .05]], 5, 9))); };
const talon = (k, s, c, r0, y0, r1, w) => { const q = r0 * .45 + r1 * .55; k.m(horn([[s * r0, y0, c * r0, w], [s * q, y0 * 1.35, c * q, w * .95], [s * r1, y0 * .72, c * r1, w * .7], [s * r1 * .99, -.1, c * r1 * .99, w * .1]], 6, 12)); k.l(horn([[s * q, y0 * 1.35 + w * .8, c * q, w * .2], [s * (r1 + w * .7), y0 * .74, c * (r1 + w * .7), w * .28], [s * r1 * 1.02, .2, c * r1 * 1.02, .04]], 5, 8)); };
const fang = (q, r, h, n = 6) => { q.d(turn([[0, 0], [r * .55, h * .35], [r, h * .8], [r, h], [0, h]], n)); spin(n, (a, s, c) => q.l(horn([[s * r * .98, h * .95, c * r * .98, r * .13], [s * r * .8, h * .55, c * r * .8, r * .12], [s * r * .1, .03, c * r * .1, .03]], 4, 7)), Math.PI / n); q.g(ring(r * .98, r * .09, n * 2), 0, h * .86); };
// Limpet: a ribbed shell that holds the ground with five talons
V.sea_extractor = () => {
  const g = G(), k = new Kit(g, 'v'), L = []; silt(k, 3.4); k.lava(turn([[0, 0], [1.1, 0], [.9, .12], [0, .14]], 10), 0, .16); spin(5, (a, s, c) => talon(k, s, c, 1.2, 1.7, 3.2, .34)); shell(k, 1.75, 2.1, 1.45, 5); k.g(ring(1.62, .1, 10), 0, 1.5); spin(5, (a, s, c) => k.g(sph(.2, 8, 6), s * 1.5, 2.45, c * 1.5), Math.PI / 5);
  k.l(turn([[0, 0], [.5, 0], [.36, .5], [0, .5]], 6), 0, 3.5); riser(g, k, 'v', L, [[0, 3.9, 0], [0, 4.9, -.1], [-.9, 5.2, -.9], [-2.1, 3.9, -1.9], [-2.5, 1.8, -2.4], [-2.6, .2, -2.5]], .16, 8); flood(k, 1.12, 3.9, .86, .5, .22, 1.7); k.end();
  const d = sub(g, 'v', 0, 0, 0, q => fang(q, .85, 1.6)), h = [0, 1, 2].map(i => sub(g, 'v', 0, 3.5, 0, q => q.m2(horn([[.45, .1, 0, .16], [.95, .7, 0, .13], [.5, 1.5, 0, .02]], 5, 8)), 0, i * TAU / 3, 0)); L.push(t => { d.rotation.y = t * 2.8; d.position.y = -Math.max(0, Math.sin(t * 1.3)) * .35; h.forEach(o => { o.position.y = 3.45 + Math.sin(t * 1.3) * .22; }); }); return done(g, 7.4, L);
};
// Sea urchin: a wide low shell with an open glowing throat, spines that rise and sink, the drill hangs in the middle
V.adv_sea_extractor = () => {
  const g = G(), k = new Kit(g, 'v'), L = []; silt(k, 3.7, 12); k.lava(turn([[0, 0], [1.5, 0], [1.2, .14], [0, .16]], 12), 0, .16); spin(7, (a, s, c) => talon(k, s, c, 2.2, 1.7, 3.5, .34));
  k.d(turn([[1.25, .8], [1.5, 0], [2.7, 0], [2.95, .7], [2.6, 1.6], [1.7, 2.3], [1.35, 2.2], [1.25, .8]], 14), 0, 1.4); spin(7, (a, s, c) => k.m(horn([[s * 2.9, 1.5, c * 2.9, .34], [s * 2.95, 2.6, c * 2.95, .34], [s * 2.0, 3.8, c * 2.0, .28], [s * 1.35, 4.9, c * 1.35, .06]], 6, 10))); k.g(ring(1.5, .12, 14), 0, 3.72);
  for (const a of [2.6, -2.6]) { const s = Math.sin(a), c = Math.cos(a); riser(g, k, 'v', L, [[0, 5.6, 0], [s * .9, 6.9, c * .9], [s * 2.4, 6.4, c * 2.4], [s * 3.5, 3.8, c * 3.5], [s * 3.6, .2, c * 3.6]], .19, 9, 2); } flood(k, 0, 4.4, 2.4, 0, .3, 1.2); k.end();
  const b = sub(g, 'v', 0, 0, 0, q => { q.m2(turn([[0, 0], [1.0, .3], [1.1, 1.0], [.7, 1.8], [.3, 2.4], [0, 2.5]], 7), 0, 3.3); q.l(ring(1.06, .1, 14), 0, 4.25); q.g(ring(.78, .08, 14), 0, 5.0); q.g(sph(.26, 8, 6), 0, 5.8); }), d = sub(b, 'v', 0, 0, 0, q => { fang(q, 1.15, 2.6, 7); q.d(tubeY(.5, 1.0, 7), 0, 3.0); }); L.push(t => { b.position.y = Math.sin(t * .9) * .4 + .4; d.rotation.y = t * 2.5; });
  const S = [0, 1, 2, 3, 4, 5, 6].map(i => { const a = (i + .5) * TAU / 7; return sub(g, 'v', Math.sin(a) * 2.3, 3.0, Math.cos(a) * 2.3, q => q.l(horn([[0, -.6, 0, .16], [0, .6, .2, .13], [0, 1.9, .7, .02]], 5, 6)), 0, a, 0); }); L.push(t => S.forEach((o, i) => { o.position.y = 3.0 + Math.sin(t * 1.6 + i * .9) * .35; })); return done(g, 8, L);
};
// Deep maw: a tall bell on eight long arms, a huge fluted drill in a molten pit under it, a crown of spines on top
V.apex_sea_extractor = () => {
  const g = G(), k = new Kit(g, 'v'), L = []; silt(k, 5.7, 16); k.co(turn([[2.3, 0], [3.6, 0], [3.2, .8], [2.5, .8], [2.3, 0]], 16)); k.lava(turn([[0, 0], [2.4, 0], [2.2, .2], [0, .22]], 16), 0, .18); spin(8, (a, s, c) => talon(k, s, c, 2.9, 3.1, 5.3, .52));
  k.d(turn([[1.5, 0], [3.4, 0], [3.55, .7], [3.1, 2.2], [2.2, 3.7], [1.2, 4.5], [0, 4.7]], 16), 0, 3.0); spin(8, (a, s, c) => { k.m(horn([[s * 3.5, 2.9, c * 3.5, .42], [s * 3.45, 4.4, c * 3.45, .42], [s * 2.5, 6.4, c * 2.5, .34], [s * 1.5, 7.9, c * 1.5, .24], [s * 1.9, 9.6, c * 1.9, .04]], 6, 14)); k.l(horn([[s * 3.95, 3.2, c * 3.95, .1], [s * 3.85, 4.6, c * 3.85, .13], [s * 2.85, 6.6, c * 2.85, .04]], 4, 8)); }); spin(8, (a, s, c) => { k.g(sph(.34, 10, 7), s * 3.2, 4.4, c * 3.2); k.g(sph(.24, 8, 6), s * 2.65, 5.6, c * 2.65); }, Math.PI / 8); k.g(ring(3.5, .13, 16), 0, 3.25);
  for (const a of [TAU / 16 * 5, TAU / 16 * 11]) { const s = Math.sin(a), c = Math.cos(a); riser(g, k, 'v', L, [[s * .4, 7.6, c * .4], [s * 2.0, 9.4, c * 2.0], [s * 4.2, 8.4, c * 4.2], [s * 5.3, 4.6, c * 5.3], [s * 5.4, .2, c * 5.4]], .28, 10, 2); } for (const s of [-1, 1]) flood(k, s * 1.6, 7.0, 2.3, s * .4, .36, 1.4); k.end();
  const d = sub(g, 'v', 0, 0, 0, q => { fang(q, 2.0, 3.4, 8); q.m2(turn([[0, 0], [1.4, 0], [1.2, .8], [0, .8]], 8), 0, 3.3); }), h = sub(g, 'v', 0, 7.6, 0, q => { q.m2(turn([[0, 0], [.9, 0], [1.0, .5], [.5, 1.6], [0, 2.0]], 8)); q.g(ring(.86, .1, 8), 0, .8); q.g(sph(.3, 10, 8), 0, 2.1); }); L.push(t => { d.rotation.y = t * 1.9; d.position.y = -Math.max(0, Math.sin(t * .8)) * .6; h.position.y = 7.6 + Math.sin(t * .8) * .45; }); return done(g, 12, L);
};

const fmt = n => n >= 10000 ? (n / 1000).toFixed(0) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n);
export const entry = (id, label, an, ar, vn, vr, M) => { const e = (f, name, role) => { const d = stat(id, f); return {name, role, stats: [Math.max(1, Math.min(5, Math.round(Math.log10(d.hp) * 2.2 - 4.6))), 0, 0, 0], size: `${d.footprint.join('×')} m${d.under ? ' · sea floor' : ''} · ${fmt(d.cost.m)} metal, ${fmt(d.cost.e)} energy · ${fmt(d.hp)} hp`, build: M[f][id]}; }; return {id, cat: stat(id, 'a').storage ? 'Storage' : stat(id, 'a').income.m ? 'Metal' : 'Energy', tier: stat(id, 'a').tier, label, a: e('a', an, ar), v: e('v', vn, vr)}; };
for (const X of [A, V]) { const s = X.sea_extractor, b = X.apex_sea_extractor; X.sea_extractor = () => fit(s(), 8, 1.08); X.apex_sea_extractor = () => fit(b(), 8, .68, .98); }
const M = {a: A, v: V}, inc = id => `${stat(id, 'a').income.m} metal/s.`;
export const SEAECO = [
  entry('sea_extractor', 'Underwater extractor', 'Bell Pump', `Works a deposit on the sea floor: ${inc('sea_extractor')} A pressure sphere on four anchored legs with a screw in its belly.`, 'Limpet Borer', `Works a deposit on the sea floor: ${inc('sea_extractor')} A ribbed shell that clings to the ground with five talons.`, M),
  entry('adv_sea_extractor', 'Advanced underwater extractor', 'Ring Station', `Upgrade in place: ${inc('adv_sea_extractor')} A drill bell dives through the middle of a round habitat ring.`, 'Urchin Borer', `Upgrade in place: ${inc('adv_sea_extractor')} Spines rise and sink round an open glowing throat.`, M),
  entry('apex_sea_extractor', 'Apex underwater extractor', 'Abyss Works', `Upgrade in place: ${inc('apex_sea_extractor')} A great pressure dome with a tower and three heavy screws.`, 'Deep Maw', `Upgrade in place: ${inc('apex_sea_extractor')} A tall bell on eight arms over a molten pit with one huge drill.`, M)
];
