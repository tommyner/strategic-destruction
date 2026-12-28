// Vex Collective upper-tier economy buildings (round 4): each has its own outline, unlike the tier below it.
import * as THREE from 'three';
import {P, G, toon, loft, cyl, sph} from './lib.js';
import {onto} from './art_kit.js';
import {plate, ext, cached, merge, box, beam, pulse, setPulse} from './factories_a.js';
import {tracker, shell, ingots} from './eco2_v.js';
import {M, GR, AU, ME, GL, PAD, DR, mir, rise, side, plan, facet, ringG, around, octa, talonG} from './vx_kit.js';

const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
const each = (n, off, f) => { for (let i = 0; i < n; i++) { const a = off + i / n * TAU; f(a, sin(a), cos(a), i); } };

// Worldpiercer: a three-legged derrick with a huge fluted cone drill hanging over a molten shaft. 12x12
export function apex_extractor() {
  const g = G(), hot = pulse(0xff7a2e);
  P(g, cached('xeb', () => facet([[0, 0], [6.1, 0], [6.1, .4], [5.5, .8], [3.4, .8], [2.7, .35], [0, .35]], 12)), GR()); P(g, cached('xer', () => merge([[ringG(5.8, .14, 12), 0, .62, 0], [ringG(3.4, .16, 12), 0, .82, 0]])), AU()); P(g, cached('xes', () => cyl(2.75, 2.75, .1, 12)), hot, 0, .42);
  const top = 12.2; each(3, Math.PI, (a, s, c, i) => { const o = G(); o.rotation.y = a; g.add(o);
    P(o, cached('xel', () => merge([[beam([0, .4, 5.0], [0, 7.4, 3.2], 1.05)], [beam([0, 7.4, 3.2], [0, top, .9], .9)]])), M()); P(o, cached('xelt', () => merge([[beam([0, 1.2, 5.42], [0, 7.5, 3.8], .34)], [beam([0, 7.5, 3.8], [0, 11.6, 1.75], .3)]])), AU()); P(o, plate(2.2, 2.2, 1, 0, .5), GR(), 0, .3, 4.9); P(o, cached('xelg', () => merge([0, 1, 2].map(k => [beam([0, 2 + k * 1.6, 5.42 - k * .41], [0, 2.9 + k * 1.6, 5.19 - k * .41], .3)]))), GL(), 0, .05, .06); });
  for (const [y, r] of [[4.4, 4.05], [7.4, 3.25]]) P(g, cached(`xet${y}`, () => { const q = [0, 1, 2].map(i => { const a = Math.PI + i * TAU / 3; return [sin(a) * r, y, cos(a) * r]; }); return merge(q.map((v, i) => [beam(v, q[(i + 1) % 3], .32)])); }), ME());
  P(g, cached('xem', () => facet([[0, 0], [1.7, 0], [2.1, .7], [2.1, 1.8], [1.1, 2.7], [0, 2.7]], 6)), GR(), 0, top - 1.4); P(g, ringG(2.12, .16, 6), AU(), 0, top - .2); P(g, cached('xen', () => rise([{h: 0, w: 1, d: 1}, {h: 2.6, w: .1, d: .1}], 8)), M(), 0, top + 1.2);
  const dr = G(); g.add(dr); P(dr, cached('xed', () => facet([[0, .9], [.35, 1.6], [2.2, 6.6], [2.5, 7.4], [1.9, 8.2], [.6, 8.4], [.6, top - 1], [0, top - 1]], 8)), ME());
  P(dr, cached('xef', () => { const it = []; for (let k = 0; k < 3; k++) { let p = null; for (let i = 0; i <= 14; i++) { const u = i / 14, a = k * TAU / 3 + u * 4.2, r = .3 + u * 2.05, q = [sin(a) * r, 1.5 + u * 5.4, cos(a) * r]; if (p) it.push([beam(p, q, .34)]); p = q; } } return merge(it); }), AU()); P(dr, ringG(2.5, .16, 8), hot, 0, 7.4);
  each(3, 0, (a, s, c, i) => { P(g, cached('xeh', () => facet([[0, 0], [1.1, 0], [1.3, .9], [1.0, 1.9], [0, 1.9]], 6)), DR(), s * 4.6, .7, c * 4.6); P(g, cyl(.75, .75, .1, 6), hot, s * 4.6, 2.62, c * 4.6); });
  g.userData = {footprint: [12, 12], anim: t => { dr.rotation.y = t * 2.6; dr.position.y = .15 * sin(t * 1.4); setPulse(hot, .75 + .25 * sin(t * 4)); }};
  return g;
}

// Sunblossom: a gimballed pair of slatted sails, wide as a glider, with a glowing receiver on the spine. 14x14
export function adv_solar() {
  const g = G(), hot = pulse(0xff7a2e), cell = toon(0x2a1626);
  P(g, plate(8.4, 11.4, .5, 0, 2.6), GR()); P(g, plate(8.6, 11.6, .22, 0, 2.7), AU(), 0, .08); P(g, plate(6.2, 9, .08, 0, 2), PAD(), 0, .48, 0, 0, 0, 0, false);
  P(g, cached('xsm', () => rise([{h: 0, w: 2.8, d: 3.6, n: 4}, {h: 1.6, w: 1.6, d: 2, n: 4}, {h: 4.6, w: 1, d: 1.2, n: 4}], 12)), M(), 0, .4); mir(s => { P(g, cached('xst' + s, () => beam([0, .5, s * 4.4], [0, 3.6, s * .5], .4)), AU()); P(g, cached('xsc', () => facet([[0, 0], [.9, 0], [.75, 1.2], [.52, 1.36], [0, 1.36]], 6)), DR(), s * 3, .5, 0); P(g, cyl(.45, .45, .1, 6), hot, s * 3, 1.88, 0); });
  const yaw = G(); yaw.position.y = 5; g.add(yaw); P(yaw, cached('xsy', () => facet([[0, -.2], [1.1, -.2], [1.1, .5], [.5, 1.1], [0, 1.1]], 8)), GR()); mir(s => P(yaw, cached('xsf', () => plate(.4, 1.1, 1.9, .1)), AU(), s * .75, .3, 0));
  const tilt = G(); tilt.position.y = 1.8; yaw.add(tilt); P(tilt, cached('xsp', () => cyl(.34, .34, 2.4, 8).rotateZ(Math.PI / 2)), ME());
  P(tilt, cached('xsb', () => loft([{z: -4.6, w: .3, h: .3}, {z: -2.4, w: 1.1, h: .7, n: 3}, {z: 2.6, w: 1.3, h: .8, n: 3}, {z: 5.2, w: .2, h: .2}], 12)), M(), 0, .2);
  mir(s => { // four slats a side, each shorter and further back: a swept sail
    [0, 1, 2, 3].forEach(i => { const z = 3.0 - i * 1.95, w = 5.9 - Math.abs(i - 1) * .75, b = i * .55; const q = [[.7, z + .85], [w, z + .5 - b], [w + .5, z - .35 - b], [w - .3, z - 1.0 - b], [.7, z - .85]].map(([x, y]) => [s * x, y]);
      P(tilt, cached(`xss${s}${i}`, () => plan(q, .2, .06)), i % 2 ? DR() : M(), 0, .3 + i * .0, 0, 0, 0, s * .1); const c = q.reduce((a, v) => [a[0] + v[0] / 5, a[1] + v[1] / 5], [0, 0]); P(tilt, cached(`xsd${s}${i}`, () => plan(q.map(([x, y]) => [c[0] + (x - c[0]) * .88, c[1] + (y - c[1]) * .76]), .06, 0)), cell, 0, .5, 0, 0, 0, s * .1, false); });
    P(tilt, cached('xse' + s, () => merge([[beam([s * .5, -.02, 2.2], [s * 5.4, .36, .9], .22)], [beam([s * .5, -.02, -2.2], [s * 5.0, .36, -3.4], .22)], [beam([0, .16, -2.8], [s * 4.3, .58, -4.3], .2)]])), AU()); });
  P(tilt, cached('xsr', () => merge([-1, 1].map(s => [beam([s * .3, .5, 2.4 * s], [0, 2.6, 0], .16)]))), AU()); P(tilt, sph(.55, 12, 8), hot, 0, 2.6, 0); P(tilt, ringG(.66, .11, 6), AU(), 0, 2.6, 0);
  const tr = tracker(yaw, tilt, .95); g.userData = {footprint: [14, 14], yaw, tilt, sunTrack: tr.sunTrack, anim: t => { tr.step(t); setPulse(hot, .7 + .3 * sin(t * 2.6)); }};
  return g;
}

// Singularity spire: an hourglass. A lower cone and a hanging upper cone, a star caught where the points meet. 20x20
export function adv_fusion() {
  const g = G(), hot = pulse(0xff7a2e), cy = 8.6;
  P(g, plate(18.6, 18.6, .6, 0, 5.4), GR()); P(g, plate(18.8, 18.8, .26, 0, 5.5), AU(), 0, .1); P(g, cached('xfa', () => around(box(2.6, .08, .5), 8, 7.7, .62, Math.PI / 8)), hot);
  P(g, cached('xfl', () => facet([[0, 0], [6.4, 0], [6.4, .7], [5.2, 1.6], [2.6, 4.2], [1.1, 6.6], [0, 6.6]], 8)), M(), 0, .5); P(g, cached('xfu', () => facet([[0, 0], [1.1, 0], [2.6, 2.4], [5.2, 5], [6.2, 6], [5.6, 7], [2.4, 7.6], [0, 7.8]], 8)), M(), 0, 10.1);
  P(g, cached('xfr', () => merge([[ringG(6.4, .2, 8), 0, 1.2, 0], [ringG(3.0, .18, 8), 0, 4.4, 0], [ringG(3.0, .18, 8), 0, 12.9, 0], [ringG(6.25, .22, 8), 0, 16.1, 0]])), AU()); for (let i = 0; i < 4; i++) { const s = sin(i * Math.PI / 2), c = cos(i * Math.PI / 2); P(g, onto(g, [s * 12, 3.5, c * 12], [-s, 0, -c], .6, 1.8), GL()); }
  each(4, Math.PI / 4, (a, s, c, i) => { const o = G(); o.rotation.y = a; g.add(o); // straight pylons carrying the upper cone
    P(o, cached('xfp', () => merge([[beam([0, .5, 8.4], [0, 10.4, 7.6], 1.1)], [beam([0, 10.4, 7.6], [0, 16.2, 5.6], .9)]])), i % 2 ? GR() : DR()); P(o, plate(2.4, 2.2, 1.2, 0, .5), GR(), 0, .5, 8.1); P(o, cached('xfpg', () => merge([0, 1, 2, 3].map(k => [box(.4, 1.2, .16), 0, 3 + k * 2, 8.78 - k * .16]))), hot); P(o, cached('xft', () => rise([{h: 0, w: 1, d: 1}, {h: 3.4, w: .1, d: .1, z: .8}], 8)), AU(), 0, 16.2, 5.7); });
  const star = P(g, sph(1.7, 18, 12), hot, 0, cy); P(g, sph(2.1, 10, 7), shell(0xffc79a), 0, cy);
  const r1 = G(), r2 = G(); r1.position.y = r2.position.y = cy; g.add(r1, r2); P(r1, ringG(5.2, .36, 8), AU()); P(r1, ringG(4.78, .12, 8), GL()); P(r1, cached('xfo', () => around(octa(.6, 1.8), 4, 5.2)), DR()); P(r2, new THREE.TorusGeometry(3.4, .2, 5, 8), GR());
  g.userData = {footprint: [20, 20], anim: t => { r1.rotation.y = t * .5; r1.position.y = cy + .25 * sin(t * .9); r2.rotation.set(t * .3, t * .9, 0); const k = .5 + .5 * sin(t * 2.2); star.scale.setScalar(.92 + .12 * k); setPulse(hot, .65 + .35 * k); }};
  return g;
}

// Captive sun: a colossal upright arch of three armoured arcs between two buttresses, a small star free in its eye, two flat orbit rings round it. 28x28
export function apex_reactor() {
  const g = G(), hot = pulse(0xff7a2e), cy = 13.8, R = 10.6, E = -.47; // E: height angle where the arch goes into its buttresses
  P(g, plate(26.6, 20, .7, 0, 6), GR()); P(g, plate(26.9, 20.3, .3, 0, 6.1), AU(), 0, .12); P(g, cached('xra', () => plan([[-10.6, -4.6], [-6, -7.6], [6, -7.6], [10.6, -4.6], [10.6, 4.6], [6, 7.6], [-6, 7.6], [-10.6, 4.6]], 1.5, .2)), M(), 0, .6); P(g, cached('xrb', () => plan([[-8.6, -3.4], [-5, -5.4], [5, -5.4], [8.6, -3.4], [8.6, 3.4], [5, 5.4], [-5, 5.4], [-8.6, 3.4]], 1.2, .2)), GR(), 0, 2); mir(s => P(g, cached('xrc', () => merge([-1, 0, 1].map(i => [box(2.4, .6, .2), i * 3.6, 0, 0]))), hot, 0, 1.4, s * 7.68));
  const arc = (r, t, a0, a1, d) => { const n = 8, o = [], i = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cos(a) * r, sin(a) * r]); i.push([cos(a) * (r - t), sin(a) * (r - t)]); } return ext(o.concat(i.reverse()), d, .16); }, W = (Math.PI - 2 * E) / 3, part = (r, t, d) => new THREE.TorusGeometry(r, t, d, 26, Math.PI - 2 * E).rotateZ(E);
  const rg = G(); rg.position.y = cy; g.add(rg);
  P(rg, cached('xrg', () => merge([0, 1, 2].map(k => [arc(R + 1, 2.2, E + k * W + .07, E + (k + 1) * W - .07, 3)]))), M()); P(rg, part(R - .2, .7, 6), GR()); P(rg, part(R - 1.3, .16, 5), hot);
  P(rg, cached('xrs', () => merge([1, 2].map(k => { const a = E + k * W; return [facet([[0, -2.0], [1, -.6], [1.3, .8], [.9, 1.6], [0, 2.6]], 6), cos(a) * (R + .4), sin(a) * (R + .4), 0, 0, 0, a - Math.PI / 2]; }))), AU());
  P(rg, cached('xrf', () => merge([1, -1].flatMap(q => [0, 1, 2].map(k => { const m = E + (k + .5) * W; return [arc(R + .5, .5, m - .34, m + .34, .3), 0, 0, q * 1.62]; })))), AU());
  mir(s => { // buttresses: the arch ends in a gold shoe on their inner side
    const o = G(); o.position.set(s * 9.6, .6, 0); g.add(o); P(o, cached('xrk' + s, () => ext([[s * 3.2, 0], [s * 3.2, 5], [s * 2.9, 10], [s * 1.6, 10.6], [-s * 1.9, 7.2], [-s * 3.2, 3.4], [-s * 3.2, 0]], 4.6, .2)), DR()); P(o, cached('xrkg' + s, () => merge([-1, 1].flatMap(q => [0, 1, 2].map(i => [box(1.6, .5, .2), s * (.9 + i * .3), 2.6 + i * 2.2, q * 2.34])))), hot);
    P(g, cached('xrh' + s, () => box(3.4, 1.7, 3.9)), AU(), s * cos(E) * (R - .15), cy + sin(E) * (R - .15), 0, 0, 0, s * (E - .02)); });
  const star = P(g, sph(3.5, 26, 18), hot, 0, cy); P(g, cached('xrn', () => facet([[0, 0], [3.4, 0], [2.6, 1.0], [1.5, 1.5], [0, 1.5]], 8)), GR(), 0, 3.1); P(g, cached('xrl', () => facet([[0, 0], [1.1, 0], [.7, .4], [0, .4]], 8)), hot, 0, 4.55);
  const r1 = G(), r2 = G(); r1.position.y = r2.position.y = cy; g.add(r1, r2); P(r1, new THREE.TorusGeometry(6.6, .32, 6, 36).rotateX(Math.PI / 2), AU()); P(r1, cached('xro', () => merge([0, 1, 2].map(i => [octa(.62, 1.8), sin(i * TAU / 3) * 6.6, 0, cos(i * TAU / 3) * 6.6]))), hot); P(r2, new THREE.TorusGeometry(5.0, .26, 6, 32).rotateX(Math.PI / 2), M());
  mir(s => { for (const q of [-1, 1]) { P(g, cached('xrv', () => facet([[0, 0], [1.3, 0], [1.05, 2.2], [.76, 2.4], [0, 2.4]], 6)), M(), s * 5.4, .6, q * 8.75); P(g, cyl(.7, .7, .1, 6), hot, s * 5.4, 3.02, q * 8.75); } });
  g.userData = {footprint: [28, 28], anim: t => { r1.rotation.set(.34 * sin(t * .5), t * .6, .34 * cos(t * .5)); r2.rotation.set(-.5 * sin(t * .7), -t * .9, -.5 * cos(t * .7)); const k = .5 + .5 * sin(t * 2); star.scale.setScalar(.94 + .1 * k); setPulse(hot, .65 + .35 * k); }};
  return g;
}

// Prism cage → prism choir: five framed energy columns of rising height in a shallow arc, charge runs from side to side. 12x12
export function adv_energy_storage() {
  const g = G(), ph = [0, 1, 2, 3, 4].map(() => pulse(0xff7a2e));
  P(g, cached('xcb', () => plan([[-5.9, -1.5], [-3.4, -5.2], [3.4, -5.2], [5.9, -1.5], [5.9, 3], [3.8, 5.2], [-3.8, 5.2], [-5.9, 3]], .55, .1)), GR()); P(g, cached('xct', () => plan([[-6, -1.5], [-3.5, -5.35], [3.5, -5.35], [6, -1.5], [6, 3.05], [3.85, 5.35], [-3.85, 5.35], [-6, 3.05]], .22, .05)), AU(), 0, .1);
  [4.6, 7, 9.2, 7, 4.6].forEach((h, i) => { const a = (i - 2) * .56, x = sin(a) * 4.7, z = 1.4 - cos(a) * 4.7, o = G(); o.position.set(x, .5, z); o.rotation.y = a * -.6; g.add(o);
    P(o, cached('xcf', () => facet([[0, 0], [1.35, 0], [1.35, .8], [1.05, 1.2], [0, 1.2]], 6)), GR()); P(o, cached('xcp' + h, () => facet([[0, 1], [.78, 1.1], [.78, h - .5], [0, h - .4]], 6)), ph[i]); P(o, cached('xcs' + h, () => merge([0, 1, 2].map(k => { const b = k * TAU / 3 + Math.PI; return [box(.34, h, .34), sin(b) * .98, h / 2 + .3, cos(b) * .98, 0, b]; }))), i % 2 ? DR() : M());
    P(o, cached('xcr' + h, () => merge([.35, .68].map(k => [ringG(1.12, .13, 6), 0, h * k + .4, 0]))), AU()); P(o, cached('xcc', () => facet([[0, 0], [1.2, 0], [1.35, .35], [1.0, .75], [0, .75]], 6)), GR(), 0, h, 0); P(o, cached('xcq', () => around(talonG(1.9, .5, .7, {back: .3}), 3, .8, .5, Math.PI / 3)), AU(), 0, h, 0); });
  P(g, cached('xcd', () => facet([[0, 0], [1.9, 0], [1.6, .8], [.9, 1.2], [0, 1.2]], 8)), GR(), 0, .5, 2.4); const o = G(); o.position.set(0, 3.4, 2.4); g.add(o); P(o, octa(.75, 2.6), GL()); P(o, ringG(1.35, .13, 6), AU()); P(o, cached('xco', () => merge([0, 1, 2].map(k => [box(2.6, .12, .12), 0, 0, 0, 0, k * Math.PI / 3]))), GR());
  P(g, cached('xck', () => merge([-1, 1].flatMap(s => [[beam([s * 1.5, .9, 2.2], [s * 3.8, .9, -.8], .34)]]))), ME());
  g.userData = {footprint: [12, 12], anim: t => { ph.forEach((m, i) => setPulse(m, .45 + .55 * Math.max(0, sin(t * 2.4 - i * .9)))); o.rotation.y = t; o.position.y = 3.4 + .2 * sin(t * 1.4); }};
  return g;
}

// Obsidian hoard → open rack: two crimson end walls, three shelves of ingots on show, a lifting carriage above. 12x12
export function adv_metal_storage() {
  const g = G(), hot = pulse(0xff7a2e);
  P(g, plate(11.6, 9.4, .5, 0, 1.8), GR()); P(g, plate(11.8, 9.6, .22, 0, 1.9), AU(), 0, .08);
  mir(s => { P(g, cached('xme' + s, () => side([[-4, 0], [4, 0], [3.4, 3.4], [1.5, 7.4], [-1.5, 7.4], [-3.4, 3.4]], 1, .16)), M(), s * 4.7, .5, 0); P(g, cached('xmt', () => merge([[beam([0, .4, 4.05], [0, 3.4, 3.5], .3)], [beam([0, 3.4, 3.5], [0, 7.4, 1.6], .3)], [beam([0, .4, -4.05], [0, 3.4, -3.5], .3)], [beam([0, 3.4, -3.5], [0, 7.4, -1.6], .3)]])), AU(), s * 4.95, .5, 0); P(g, cached('xmg' + s, () => merge([0, 1, 2].map(i => [box(.16, .3, 3.4 - i * .7), s * .55, 1.6 + i * 1.8, 0]))), hot, s * 4.7, .5, 0); });
  const bar = cached('xmb', () => loft([{z: -.62, w: .78, h: .5, n: 5, tt: .35}, {z: .62, w: .78, h: .5, n: 5, tt: .35}], 10));
  [[.5, 3.5, 3], [2.5, 2.9, 2], [4.5, 2.1, 2]].forEach(([y, d, r], i) => { P(g, cached('xmsh' + i, () => plate(8.8, d * 2, .3, 0, .1)), GR(), 0, y + .05, 0); P(g, cached('xmi' + i, () => { const it = [], nz = i ? 2 : 3; for (let l = 0; l < r; l++) for (let x = 0; x < 9 - l; x++) for (const z of nz === 3 ? [-2.4, 0, 2.4] : [-d + 1.0, d - 1.0]) it.push([bar, (x - (8 - l) / 2) * .92, .25 + l * .46, z]); return merge(it); }), AU(), 0, y + .33, 0); P(g, cached('xmh' + i, () => merge([-1, 1].map(s => [box(8, .14, .12), 0, .18, s * (d + .02)]))), hot, 0, y + .05, 0); });
  P(g, cached('xmr', () => merge([-1, 1].map(s => [plate(10.4, .5, .6, 0, .1), 0, 0, s * 1.3]))), DR(), 0, 7.7); const c = G(); c.position.y = 8.2; g.add(c); P(c, plate(2.2, 3.4, .9, 0, .5), GR()); P(c, plate(1.4, 1.4, .5, 0, .3), M(), 0, .85); P(c, sph(.2, 8, 6), GL(), 0, 1.45); P(c, cached('xmk', () => merge([[box(.14, 1.2, .14), 0, -.6, 0], [box(1.5, .2, .5), 0, -1.2, 0]])), ME());
  g.userData = {footprint: [12, 12], anim: t => { c.position.x = sin(t * .5) * 3; setPulse(hot, .6 + .4 * sin(t * 2.2)); }};
  return g;
}
