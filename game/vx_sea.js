// Vex Collective naval factories (round 4). Every tier is its own building: see the comment above each one.
// The gallery water sits in the child group 'stand' (waterBlock); water surface at y = 0, ships leave toward +z.
import * as THREE from 'three';
import {P, G, loft, cyl, sph} from './lib.js';
import {VC} from './models_v.js';
import {FOOT, plate, ext, band, comb, exitAt, pulse, setPulse, waterBlock, waves, nanoArm, cached, merge, box, beam, row, tor} from './factories_a.js';
import {strip, vCrane, vHull, manta, hexBuoy, vPontoon, doorPts} from './factories_v.js';
import {M, GR, AU, D, ME, GL, PAD, PADL, VGL, PRIM, DR, INNER, BEAM, mir, rise, side, plan, mx, facet, ringG, around, bay, backDoor, gateG, hexPad, talon, talonG, octa, tank, cabin} from './vx_kit.js';

const arms = (g, list, p) => list.map(([x, y, z, ry, s]) => nanoArm(g, x, y, z, ry, [GR(), AU()], p, s));
const swing = (a, t, k = 1.1) => a.forEach((o, i) => o.userData.swing(t * k + i * 1.3));
const done = (g, F, exit, anim) => { g.userData = {footprint: [F, F], exit, anim}; return g; };
const water = (g, F, n, seed, clear, r = 1.4) => { const st = waterBlock(g, F, F, r); waves(st, F - 2, F - 2, n, seed, clear); };
const superstr = (g, y, z, s) => { P(g, plate(2.6 * s, 2.8 * s, 1 * s, 0, .4 * s), PRIM(), 0, y, z); P(g, plate(1.6 * s, 1.5 * s, .8 * s, 0, .3 * s), PRIM(), 0, y + .95 * s, z - .1 * s); };

// ================= HARBOR: a slip between quay and open water =================
export function harbor(t) { return [har1, har2, har3, har4][t - 1](); }

// I: shear-leg jetty. Two folding legs lean out over a pair of finger floats.
function har1() {
  const F = 16, g = G(), p = pulse(VC.glow), qz = -2.6;
  water(g, F, 11, 12, (x, z) => z > qz + 1 && Math.abs(Math.abs(x) - 4.4) > 1.4 && Math.abs(x) > 2);
  P(g, plate(F - .6, 5.2, .5, 0, 1.2), PAD(), 0, .5, qz - 2.6); P(g, plate(F - .3, 5.5, .22, 0, 1.3), AU(), 0, .6, qz - 2.6); P(g, plate(F - 2.6, 3.8, .05, 0, .8), PADL(), 0, 1, qz - 2.7, 0, 0, 0, false);
  P(g, cached('h1p', () => merge([-6.4, -2.2, 2.2, 6.4].flatMap(x => [-7, -3.6].map(z => [facet([[0, -2.3], [.55, -2.3], [.42, .6], [0, .6]], 6), x, 0, z])))), D());
  mir(s => { P(g, cached('h1f', () => loft([{z: -5, w: 1.3, h: 1.6, n: 4, tb: .3}, {z: 4, w: 1.3, h: 1.6, n: 4, tb: .3}, {z: 5.3, w: .4, h: 1, y: .2, n: 3}], 14)), GR(), s * 4.4, .1, 2.4); strip(g, 8.4, s * 4.4, .94, 2, 0, p, .2); P(g, cached('h1b', () => row(cyl(.16, .24, .5, 6), 3, -.6, 6)), AU(), s * 4.4 + s * .35, 1.05, 0); });
  // shear legs, hinges, back stay and winch
  const top = [0, 10.4, 3.4]; mir(s => { P(g, cached('h1l' + s, () => merge([[beam([s * 5.2, 1.1, -3.4], [s * 2.5, 6, .2], .6)], [beam([s * 2.5, 6, .2], top, .46)]])), M()); P(g, cached('h1h' + s, () => merge([[cyl(.5, .5, .8, 8).rotateZ(Math.PI / 2), s * 5.2, 1.3, -3.3], [cyl(.4, .4, .8, 8).rotateZ(Math.PI / 2), s * 2.5, 6, .2]])), AU()); });
  P(g, beam([-2.5, 6, .2], [2.5, 6, .2], .3), AU()); P(g, cached('h1s', () => merge([[beam(top, [0, 2.2, -6.8], .12)], [beam([.3, 6, .2], [.3, 2.2, -6.8], .1)]])), D()); P(g, sph(.5, 10, 8), AU(), ...top); P(g, sph(.22, 8, 6), GL(), 0, 11.05, 3.4);
  P(g, cached('h1w', () => cyl(.8, .8, 1.6, 10).rotateZ(Math.PI / 2)), ME(), 0, 2, -6.8); P(g, plate(2.8, 1.8, 1, 0, .3), GR(), 0, 1, -6.8);
  const hk = G(); hk.position.set(0, 10.2, 3.4); g.add(hk); P(hk, cached('h1c', () => merge([[beam([0, 0, 0], [0, -4.6, 0], .1)], [beam([0, -4.6, 0], [0, -7.3, -2.6], .09)], [beam([0, -4.6, 0], [0, -7.3, 2.2], .09)]])), D(), 0, 0, 0, 0, 0, 0, false); P(hk, octa(.4, 1), AU(), 0, -4.6); vHull(hk, 0, -7.2, 0, 8.6, 4.4, 1.2, .13); P(hk, plate(1.1, 1.3, .8, 0, .3), PRIM(), 0, -7.2, -2);
  // pleated store and tanks
  const tp = []; for (let i = 0; i <= 6; i++) tp.push([-1.9 + i * .63, 1.7 + i * .16 + (i % 2 ? .5 : 0)]); P(g, cached('h1t', () => side(tp.concat([[1.9, 0], [-1.9, 0]]), 3.4, .05)), M(), -5.5, 1, -5.4); P(g, box(2, .9, .1), p, -5.5, 1.75, -3.46);
  tank(g, 4.6, 1, -6.2, .8, 2.6, p); tank(g, 6.6, 1, -6.2, .8, 2.6, p);
  return done(g, F, exitAt(g, 0, 0, F / 2 - .8), t => { setPulse(p, .55 + .45 * Math.sin(t * 3)); hk.rotation.y = Math.sin(t * .6) * .1; hk.rotation.z = Math.sin(t * .9) * .025; });
}

// II: scale boathouse. Four overlapping crimson chevron shells roof the whole slip.
function har2() {
  const F = 24, g = G(), p = pulse(VC.glow), ld = 7.4, qz = -F / 2 + ld;
  water(g, F, 15, 13, (x, z) => z > qz + 1 && Math.abs(x) > 8 && !(x > 7.4 && x < 11.6));
  P(g, plate(F + .3, ld + .1, 2.9, 0, 1.6), PAD(), 0, -2.3, -F / 2 + ld / 2 - .05); P(g, plate(F + .5, ld + .3, .42, 0, 1.65), GR(), 0, .58, -F / 2 + ld / 2 - .1); P(g, plate(F - 1.8, ld - 1.8, .06, 0, 1), PADL(), 0, 1, -F / 2 + ld / 2 - .2, 0, 0, 0, false); P(g, plate(F + .55, .5, .3, 0, .2), AU(), 0, .78, qz - .25);
  const sh = (h, w, d) => { const o = mx([[0, h], [w * .27, h - .8], [w * .46, h * .52], [w / 2, -.6]]).slice(), out = [[w / 2, -.6], [w * .46, h * .52], [w * .27, h - .8], [0, h], [-w * .27, h - .8], [-w * .46, h * .52], [-w / 2, -.6]], k = .55, inn = [[w / 2 - k, -.6], [w * .46 - k, h * .5], [w * .27 - .35, h - .8 - k], [0, h - k], [-w * .27 + .35, h - .8 - k], [-w * .46 + k, h * .5], [-w / 2 + k, -.6]]; return cached(`h2s${h}`, () => ext(band(out, inn), d, .08)); };
  const S = [[7.4, 12.6, -3.6], [8.6, 13.4, -.6], [9.9, 14.2, 2.4], [11.3, 15, 5.4]];
  S.forEach(([h, w, z], i) => { P(g, sh(h, w, 3.7), i % 2 ? DR() : M(), 0, .6, z); const ln = cached('h2g' + i, () => { const q = [[w / 2 + .02, 0], [w * .46 + .02, h * .52], [w * .27, h - .76], [0, h + .06]], it = []; for (const s of [-1, 1]) for (let j = 0; j < 3; j++) it.push([beam([s * q[j][0], q[j][1], 0], [s * q[j + 1][0], q[j + 1][1], 0], .3)]); return merge(it); }); P(g, ln, AU(), 0, .6, z + 1.8);
    P(g, cached('h2l' + i, () => merge([-1, 1].map(s => [box(.12, 1.8, .2), s * (w * .47 - .62), h * .38, 0]))), p, 0, .6, z + .9); });
  P(g, cached('h2ri', () => side([[-5.6, 7.2], [7.2, 11.2], [8.6, 13.4], [3, 11.4], [-5.6, 8.6]], .4, .1)), AU(), 0, .6, 0); // ridge sail
  mir(s => { P(g, cached('h2w', () => loft([{z: 0, w: 1.4, h: 3.4, n: 5}, {z: 12, w: 1.4, h: 3.4, n: 5}, {z: 13.2, w: .5, h: 2.6, y: .3, n: 4}], 12)), GR(), s * 7, -.6, qz); strip(g, 12, s * 6.1, .75, qz + 6.2, 0, p, .2); });
  vHull(g, 0, 1.5, 2.8, 13.6, 7, 1.7, .15); superstr(g, 1.5, -.4, 1);
  // quay: workshop bay, beacon fin, tanks
  P(g, gateG('h2k', [[4, 0], [4, 2.6], [2.8, 4], [-2.8, 4], [-4, 2.6], [-4, 0]], 5, 2.8, 4.6), GR(), -7, 1, -9.2); bay(g, 5, 2.8, 3.4, -7, 1, -6.9, p, {frame: .4}); backDoor(g, 5, 2.8, -7, 1, -11.5, p); P(g, cached('h2kr', () => side([[-2.5, -.5], [2.6, -.5], [2.9, .3], [-2.5, 1]], 6.8, .08)), M(), -7, 4.95, -9.2);
  P(g, cached('h2b', () => rise([{h: 0, w: 2.2, d: 2.8, n: 4}, {h: 7, w: 1.3, d: 1.6, z: -.3, n: 4}, {h: 12.6, w: .3, d: .4, z: .8, n: 4}], 10)), M(), 9.2, 1, -9.4); const lt = G(); lt.position.set(9.2, 14.2, -8.6); g.add(lt); P(lt, octa(.55, 1.5), GL()); P(lt, ringG(1, .12, 6), AU());
  tank(g, 5.8, 1, -9.8, 1, 3.2, p); tank(g, 3.4, 1, -9.8, 1, 3.2, p);
  P(g, plate(2.6, 13.4, .36, 0, .6), GR(), 9.6, .7, qz + 6.8); P(g, cached('h2pl', () => row(facet([[0, -2.3], [.4, -2.3], [.3, .75], [0, .75]], 6), 4, 1.4, 12.4)), D(), 9.6, 0, qz); strip(g, 12, 8.4, 1.0, qz + 6.8, 0, AU(), .2); const a = arms(g, [[9.6, 1.05, 3, -1.57, 1.1]], p);
  return done(g, F, exitAt(g, 0, 0, F / 2 - .8), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.7)); swing(a, t); lt.rotation.y = t * 1.4; });
}

// III: rib cradle. Five pairs of tall ribs arch over a hull held clear of the water, a command slab at the back.
function har3() {
  const F = 32, g = G(), p = pulse(VC.glow), ld = 9.4, qz = -F / 2 + ld;
  water(g, F, 20, 14, (x, z) => z > qz + 1 && Math.abs(Math.abs(x) - 8) > 2.2 && Math.abs(x) > 4);
  P(g, cached('h3q', () => plan(mx([[0, qz], [9.8, qz], [15.9, qz - 3.6], [15.9, -13.6], [13.4, -15.9], [0, -15.9]]), 3.1, .14)), PAD(), 0, -2.3); P(g, cached('h3qt', () => plan(mx([[0, qz + .1], [9.9, qz + .1], [16.1, qz - 3.5], [16.1, -13.7], [13.5, -16.1], [0, -16.1]]), .42, .08)), GR(), 0, .6); P(g, cached('h3qi', () => plan(mx([[0, qz - 1], [9.4, qz - 1], [14.8, qz - 4.2], [14.8, -13.2], [12.9, -14.9], [0, -14.9]]), .06, 0)), PADL(), 0, 1.01, 0, 0, 0, 0, false);
  mir(s => { // side walls carrying the ribs
    P(g, cached('h3w', () => loft([{z: 0, w: 2.8, h: 5, n: 5, tt: .2}, {z: 20, w: 2.8, h: 5, n: 5, tt: .2}, {z: 22.2, w: 1, h: 3.6, y: .4, n: 4}], 14)), GR(), s * 8, .1, qz - .4); strip(g, 19.4, s * 9.0, 2.45, qz + 10, 0, AU(), .28); P(g, cached('h3wg', () => row(box(.14, .4, 2), 6, 2, 18)), p, s * 9.33, 1.2, qz);
    [17.5, 16.4, 15, 13.4, 11.6].forEach((h, i) => talon(g, s * 8, 2.4, qz + 2 + i * 3.9, h, 1.7, 5.2 - i * .35, -s * Math.PI / 2, i % 2 ? DR() : M(), {glow: p, back: .95, d: 1.1, tip2: GL()}));
    P(g, cached('h3cl' + s, () => merge([0, 1, 2].map(i => [beam([s * 7.4, 2.4, i * 3.6], [s * 2.6, 3.8, i * 3.6], .5)]))), AU(), 0, 0, qz + 4.4); });
  vHull(g, 0, 5.4, 4.2, 18.6, 9, 2.4, .18); superstr(g, 5.4, 0, 1.35);
  // command slab
  P(g, cached('h3s', () => rise([{h: 0, w: 11, d: 5, n: 5}, {h: 5, w: 9.4, d: 4.4, n: 5}, {h: 14, w: 6, d: 3, z: .8, n: 5}, {h: 20, w: 3.4, d: 1.8, z: 2.2, n: 5}, {h: 24, w: .6, d: .5, z: 3.6, n: 4}], 14)), GR(), 0, 1, -13); P(g, cached('h3sp', () => rise([{h: 3, w: 7, d: .7, z: -2.4, n: 5}, {h: 13, w: 4.6, d: .7, z: -1.0, n: 5}, {h: 23, w: 1, d: .5, z: 2.4, n: 4}], 12)), M(), 0, 1, -13);
  cabin(g, 0, 11.6, -11, 8.4, 2.8, 4); P(g, cached('h3sg', () => merge([0, 1, 2].map(i => [box(3.6 - i * .5, .4, .2), 0, 3 + i * 2.6, 2.3 - i * .17]))), p, 0, 1, -13); mir(s => { tank(g, s * 8.6, 1, -13.4, 1.3, 4.4, p); tank(g, s * 11.9, 1, -12.6, 1.3, 3.6, p); });
  const cr = vCrane(g, 12.6, 1, -8.6, 9, 7.5, 1.15);
  return done(g, F, exitAt(g, 0, 0, F / 2 - .8), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.3)); cr.rotation.y = .3 + Math.sin(t * .4) * .5; cr.userData.hook.position.y = 1.5 + Math.sin(t) * .4; });
}

// IV: ring slip. A travelling half ring straddles a 21-wide slip, a bridge hangs between two horn towers.
function har4() {
  const F = 40, g = G(), p = pulse(VC.glow), ld = 11, qz = -F / 2 + ld, wx = 12.3;
  water(g, F, 24, 15, (x, z) => z > qz + 1 && Math.abs(x) > 15 || z > 17);
  P(g, plate(F + .3, ld + .1, 2.9, 0, 2.4), PAD(), 0, -2.3, -F / 2 + ld / 2 - .05); P(g, plate(F + .5, ld + .3, .5, 0, 2.5), GR(), 0, .55, -F / 2 + ld / 2 - .1); P(g, plate(F - 2, 6.4, 1.6, 0, 1.6), GR(), 0, 1, -F / 2 + 4); P(g, plate(F - 1.8, .5, .3, 0, .1), AU(), 0, 2.36, -12.95); P(g, plate(F + .55, .6, .34, 0, .2), AU(), 0, .82, qz - .3);
  mir(s => { // slip walls with a rail each
    P(g, cached('h4w', () => loft([{z: 0, w: 3, h: 4.6, n: 6}, {z: 25.8, w: 3, h: 4.6, n: 6}, {z: 28.4, w: 1, h: 3.4, y: .4, n: 4}], 14)), GR(), s * wx, 0, qz - .2); strip(g, 25, s * wx, 2.36, qz + 13, 0, AU(), .4); P(g, cached('h4wg', () => row(box(.14, .5, 2.2), 7, 2, 24)), p, s * (wx + 1.53), 1.1, qz);
    // horn towers
    const o = G(); o.position.set(s * 14.6, 2.4, -15); o.rotation.y = s * Math.PI / 2; g.add(o); P(o, cached('h4h', () => rise([{h: 0, w: 5, d: 5.6, n: 5}, {h: 9, w: 3.8, d: 4.2, z: -1, n: 5}, {h: 18, w: 2.7, d: 2.9, z: -.6, n: 5}, {h: 25, w: 1.5, d: 1.5, z: 1.6, n: 5}, {h: 29, w: .25, d: .25, z: 4, n: 4}], 14)), M()); P(o, cached('h4hg', () => merge([0, 1, 2, 3].map(i => [box(1.8 - i * .2, .4, .2), 0, 4 + i * 3.4, 2.05 - i * .42]))), p); P(o, plate(6, 6.6, .7, 0, 1.2), AU()); });
  cabin(g, 0, 14.4, -15, 22.4, 4, 5); P(g, cached('h4br', () => side([[-2, 0], [2, 0], [.6, -2.2], [-.6, -2.2]], 25, .12)), GR(), 0, 14.5, -15); P(g, cached('h4bl', () => row(box(1.6, .24, .2), 8, -9, 9, 'x')), p, 0, 13.4, -13.5); P(g, cached('h4bm', () => rise([{h: 0, w: 1.4, d: 1.4}, {h: 6, w: .2, d: .2, z: -1}], 8)), AU(), 0, 18.4, -15);
  // ramp and hull
  P(g, plate(21, 27.6, .3, 0, .3), D(), 0, -.4, qz + 13.6, .05); P(g, cached('h4rl', () => row(box(18, .06, .24), 10, 2, 26)), p, 0, .62, qz, .05);
  P(g, cached('h4kb', () => row(plate(7, 1.2, 1.7, 0, .3), 5, 4, 17)), AU(), 0, -.55, qz + 1); vHull(g, 0, 3.4, 4.4, 23.4, 18.4, 2.8, .25); superstr(g, 3.4, -1.4, 1.9);
  // travelling half ring
  const rg = G(); rg.position.set(0, 3.6, 4); g.add(rg); const arc = (r, t, w) => new THREE.TorusGeometry(r, t, w, 13, Math.PI);
  P(rg, arc(wx, 1.05, 6), AU()); P(rg, cached('h4ri', () => { const q = []; for (let i = 0; i <= 13; i++) { const a = i / 13 * Math.PI; q.push([Math.cos(a) * 13.9, Math.sin(a) * 13.9]); } const r = []; for (let i = 0; i <= 13; i++) { const a = i / 13 * Math.PI; r.push([Math.cos(a) * 13, Math.sin(a) * 13]); } return ext(band(q, r), 2.6, .1); }), M()); P(rg, new THREE.TorusGeometry(11.35, .2, 5, 13, Math.PI), p);
  P(rg, cached('h4rn', () => merge([1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI; return [facet([[0, -2], [.2, -2], [.7, -.5], [.7, .6], [0, .6]], 6), Math.cos(a) * 11.1, Math.sin(a) * 11.1, 0, 0, 0, a - Math.PI / 2]; }))), GR()); P(rg, cached('h4rt', () => merge([1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI; return [sph(.34, 8, 6), Math.cos(a) * 9, Math.sin(a) * 9, 0]; }))), GL());
  mir(s => { P(rg, plate(3.6, 5.6, 1.7, 0, .7), GR(), s * wx, -1.3); P(rg, box(.16, .4, 3.6), p, s * (wx + 1.82), -.5); });
  mir(s => { for (let i = 0; i < 3; i++) tank(g, s * (4 + i * 2.8), 1.02, -11, 1.1, 3 + i * .6, p); });
  return done(g, F, exitAt(g, 0, 0, F / 2 - 1), t => { setPulse(p, .6 + .4 * Math.sin(t * 2)); rg.position.z = 4 + Math.sin(t * .35) * 8.5; });
}

// ================= SUBMARINE YARD: always a mouth at the waterline =================
export function subYard(t) { return [sub1, sub2, sub3, sub4][t - 1](); }
const pen = (g, w, h, d, x, zf, p, fr = .5) => bay(g, w, h, d, x, 0, zf, p, {floor: false, frame: fr});

// I: plated shell. Five overlapping armour bands around one pen.
function sub1() {
  const F = 16, g = G(), p = pulse(VC.glow), bl = [pulse(VC.glow), pulse(VC.glow)];
  water(g, F, 11, 18, (x, z) => z > 4 || Math.abs(x) > 7, 1.6);
  const pr = (w, h) => [[w / 2, -2.2], [w / 2, h * .3], [w * .37, h * .76], [w * .15, h], [-w * .15, h], [-w * .37, h * .76], [-w / 2, h * .3], [-w / 2, -2.2]], zf = 3;
  [[10.6, 5.6], [12.4, 6.9], [11.8, 6.5], [10, 5.3], [7.2, 3.6]].forEach(([w, h], i) => { const z = zf - 1.2 - i * 2.05;
    P(g, cached('s1' + i, () => i < 3 ? ext(band(pr(w, h), doorPts(5.8, 4)), 2.3, .12) : ext(pr(w, h), 2.3, .12)), i % 2 ? DR() : M(), 0, 0, z);
    P(g, cached('s1g' + i, () => { const q = pr(w + .1, h + .06), it = []; for (let j = 1; j < 6; j++) it.push([beam([...q[j], 0], [...q[j + 1], 0], .22)]); return merge(it); }), AU(), 0, 0, z + .95); });
  pen(g, 5.8, 4, 5.6, 0, zf + .08, p); manta(g, 0, zf + .2, .5);
  P(g, cached('s1f', () => side([[-3.4, 5.8], [2.2, 6.6], [-2.6, 9.6], [-4, 9.6]], .4, .1)), AU(), 0, 0, -1); P(g, sph(.24, 8, 6), GL(), 0, 9.7, -4.3);
  mir(s => { P(g, cached('s1o', () => loft([{z: -3.6, w: .5, h: .7}, {z: -2.6, w: 1.5, h: 1.5, n: 3}, {z: 2.6, w: 1.5, h: 1.5, n: 3}, {z: 3.8, w: .4, h: .5}], 12)), GR(), s * 7, .1, -1.4); P(g, cached('s1oa', () => row(box(1.6, .3, .5), 2, -1.4, 1.4)), AU(), s * 6.2, .45, -1.4); P(g, box(.5, .12, 3.6), p, s * 7, .86, -1.4); hexBuoy(g, s * 4.4, 6.6, bl[(s + 1) / 2]); });
  return done(g, F, exitAt(g, 0, -1, zf + 1.5), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.2)); bl.forEach((b, i) => setPulse(b, Math.sin(t * 3.5 + i * 2) > .4 ? 1 : .2)); });
}

// II: ray house. Two swept wings slope from a ridge down to the water over a pair of pens.
function sub2() {
  const F = 24, g = G(), p = pulse(VC.glow), bl = [pulse(VC.glow), pulse(VC.glow)];
  water(g, F, 15, 19, (x, z) => z > 5, 1.6); const zf = 1.6, L = 9.6, R = 9.4, k = .66, an = Math.atan(k);
  const out = [[10.4, -2.2], [10.4, R - .7 - 10.4 * k], [0, R - .7], [-10.4, R - .7 - 10.4 * k], [-10.4, -2.2]];
  P(g, cached('s2b', () => ext(comb(out, [-1, 1].map(s => ({x: s * 3.9, pts: doorPts(6, 4)})), -2.2), L, .1)), GR(), 0, 0, zf - L / 2); P(g, cached('s2bk', () => ext(out, .5, 0)), GR(), 0, 0, zf - L - .1);
  mir(s => { pen(g, 6, 4, 7, s * 3.9, zf, p, .45); manta(g, s * 3.9, zf - .2, .55);
    const w = G(); w.position.set(0, R, 0); w.rotation.z = -s * an; g.add(w); const q = [[0, 6.6], [4, 3.6], [9, .4], [14, -6.6], [14, -9.4], [6, -9.6], [0, -11]].map(([x, z]) => [s * x, z]);
    P(w, cached('s2w' + s, () => plan(q, .55, .12)), M(), 0, -.5); P(w, cached('s2e' + s, () => { const it = []; for (let i = 0; i < 4; i++) it.push([beam([q[i][0], 0, q[i][1]], [q[i + 1][0], 0, q[i + 1][1]], .4)]); return merge(it); }), AU(), 0, -.2); P(w, cached('s2g' + s, () => merge([3.2, 6.4, 9.6].map((x, i) => [box(.26, .1, 7 - i * .8), s * x, 0, -4 - i * .6, 0, -s * .12]))), p, 0, .08); P(w, cached('s2d' + s, () => plan([[1.4, -9.4], [5.4, -9], [5.2, -4], [2, -1.4]].map(([x, z]) => [s * x, z]), .24, .06)), DR(), 0, .02);
    P(g, cached('s2t', () => side([[-4, 0], [1.4, 0], [-3.4, 6.4], [-5.2, 6.4]], .4, .1)), DR(), s * 4.6, R - 4.6 * k - .5, -6, 0, 0, -s * .3); hexBuoy(g, s * 8, 9.4, bl[(s + 1) / 2]); });
  P(g, cached('s2r', () => side([[-11, 0], [6.4, 0], [8, -.7], [5, .7], [-11, 1]], .8, .1)), AU(), 0, R - .15, 0);
  cabin(g, 0, R + .7, -4, 2.8, 1.8, 3.4); hexBuoy(g, 0, 10.2, bl[0]);
  const sp = G(); sp.position.set(0, R + 2.5, -4.2); g.add(sp); P(sp, cached('s2m', () => rise([{h: 0, w: .6, d: .6}, {h: 4, w: .1, d: .1}], 6)), GR()); P(sp, ringG(1.2, .12, 6), AU(), 0, 1.6); P(sp, ringG(.8, .1, 6), p, 0, 2.6);
  return done(g, F, exitAt(g, 0, -1, zf + 1.5), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.2)); bl.forEach((b, i) => setPulse(b, Math.sin(t * 3.5 + i * 2) > .4 ? 1 : .2)); sp.rotation.y = t * 1.1; });
}

// III: lift frame. Two leaning towers hoist a finished boat out of an open basin, a low pen house behind.
function sub3() {
  const F = 32, g = G(), p = pulse(VC.glow), bl = [pulse(VC.glow), pulse(VC.glow)];
  water(g, F, 20, 20, (x, z) => z > -5 && Math.abs(Math.abs(x) - 9.6) > 3, 1.6); const zf = -7.2;
  P(g, cached('s3b', () => ext(comb([[14.6, -2.2], [14.6, 3], [11, 6.8], [-11, 6.8], [-14.6, 3], [-14.6, -2.2]], [{x: 0, pts: doorPts(10, 5.2)}, {x: -9.4, pts: doorPts(3.4, 2.8)}, {x: 9.4, pts: doorPts(3.4, 2.8)}], -2.2), 7.6, .12)), GR(), 0, 0, zf - 3.8);
  pen(g, 10, 5.2, 6, 0, zf, p, .6); mir(s => pen(g, 3.4, 2.8, 4, s * 9.4, zf, p, .35)); P(g, box(28.8, 8.6, .4), GR(), 0, 1.4, zf - 7.7).scale.set(.99, .8, 1);
  P(g, cached('s3r', () => side([[-4.2, 0], [3.4, 0], [5, .5], [-1.2, 2.2], [-4.2, 1.2]], 23, .12)), M(), 0, 6.8, zf - 3.8); P(g, cached('s3rl', () => row(box(.3, .14, 4.4), 7, -9.6, 9.6, 'x')), p, 0, 8.35, zf - 1.55, .27);
  mir(s => { // piers and towers
    P(g, cached('s3p', () => loft([{z: 0, w: 4.4, h: 4.8, n: 5, tt: .2}, {z: 20, w: 4.4, h: 4.8, n: 5, tt: .2}, {z: 22.6, w: 1.4, h: 3.4, y: .4, n: 4}], 14)), GR(), s * 9.8, 0, zf - .4); strip(g, 19, s * 11.2, 2.3, zf + 10, 0, AU(), .3); P(g, cached('s3pg', () => row(box(.14, .4, 2), 5, 3, 18)), p, s * 11.93, 1, zf);
    const o = G(); o.position.set(s * 9.8, 2.2, 2.4); o.rotation.y = -s * Math.PI / 2; g.add(o); P(o, cached('s3t', () => rise([{h: 0, w: 7, d: 3.4, n: 5}, {h: 8, w: 5, d: 2.4, z: .3, n: 5}, {h: 16, w: 3.6, d: 1.8, z: 2.2, n: 5}, {h: 19.6, w: 1.4, d: 1, z: 3.6, n: 5}], 14)), M()); P(o, cached('s3tg', () => merge([0, 1, 2].map(i => [box(2.6 - i * .5, .4, .2), 0, 3 + i * 3.6, 1.6 - i * .05 - (i === 1 ? .05 : 0)]))), p); P(o, plate(8, 4.4, .6, 0, 1), AU());
    tank(g, s * 9.8, 2.35, 11, 1.1, 2.8, p); });
  P(g, plate(14, 2.6, 1, 0, .5), AU(), 0, 19.4, 2.4); P(g, plate(4, 3.6, 1.9, 0, .8), GR(), 0, 19, 2.4); P(g, octa(.5, 1.5), GL(), 0, 21.6, 2.4);
  // the hoisted boat
  const b = G(); b.position.set(0, 9.6, 2.4); g.add(b); P(b, cached('s3s', () => loft([{z: -9, w: .4, h: .4}, {z: -7, w: 2, h: 1.8}, {z: -2, w: 3.6, h: 3}, {z: 4, w: 3.8, h: 3}, {z: 7.6, w: 2.4, h: 2}, {z: 9, w: .5, h: .5}], 16)), PRIM()); P(b, cached('s3sf', () => merge([[side([[-1, 0], [2.6, 0], [1.4, 1.9], [-.8, 1.9]], .8, .1), 0, 1.3, 0], [plan([[0, -5.6], [3.4, -8.2], [3.4, -9], [-3.4, -9], [-3.4, -8.2]], .24, .06)], [side([[-9.2, 0], [-6.2, 0], [-8.6, 2.6], [-9.4, 2.6]], .24, .06)]])), DR()); P(b, cached('s3sg', () => merge([-1, 1].map(s => [box(.14, .2, 6), s * 1.84, .3, 2]))), GL());
  const fr = cached('s3h', () => new THREE.TorusGeometry(2.7, .34, 5, 6).rotateZ(Math.PI / 6)); mir(s => { P(b, fr, AU(), 0, 0, s * 4 + .4); P(b, cached('s3c' + s, () => merge([-1, 1].map(q => [beam([q * 1.3, 1.9, s * 4 + .4], [q * 1.1, 9.9, s * .8], .16)]))), D()); });
  P(g, cyl(1, 3.4, 6.4, 6, 1), BEAM(), 0, 4, 2.4); mir(s => hexBuoy(g, s * 5, 14.4, bl[(s + 1) / 2])); const a = arms(g, [[-9.4, 2.4, 6.8, 1.57, 1.5], [9.4, 2.4, 6.8, -1.57, 1.5]], p);
  return done(g, F, exitAt(g, 0, -1, 12), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.2)); bl.forEach((k, i) => setPulse(k, Math.sin(t * 3.5 + i * 2) > .4 ? 1 : .2)); b.position.y = 9.6 + Math.sin(t * .6) * .35; swing(a, t, .9); });
}

// IV: leviathan crest. Rising arched plates over a 21-wide pen, a trident with a captive star on top.
function sub4() {
  const F = 40, g = G(), p = pulse(VC.glow), bl = [pulse(VC.glow), pulse(VC.glow)];
  water(g, F, 24, 21, (x, z) => z > 7 && Math.abs(x) > 5, 1.6); const zf = 4.6;
  const pr = (w, h) => [[w / 2, -2.2], [w / 2, h * .22], [w * .43, h * .56], [w * .29, h * .86], [w * .1, h], [-w * .1, h], [-w * .29, h * .86], [-w * .43, h * .56], [-w / 2, h * .22], [-w / 2, -2.2]];
  const PL = [[33, 12.4, 4.4], [36, 16, 4.2], [33, 19.4, 4], [27.5, 22, 3.8], [19, 17, 3.6]]; let z = zf;
  PL.forEach(([w, h, d], i) => { z -= d / 2; P(g, cached('s4' + i, () => ext(i < 3 ? band(pr(w, h), doorPts(21.4, 9.4)) : pr(w, h), d + .3, .2)), [GR(), M(), DR(), M(), GR()][i], 0, 0, z);
    if (i < 4) { const q = pr(w + .2, h + .1); P(g, cached('s4g' + i, () => { const it = []; for (let j = 1; j < 8; j++) it.push([beam([...q[j], 0], [...q[j + 1], 0], .42)]); return merge(it); }), AU(), 0, 0, z + d / 2 - .1); }
    if (i > 0 && i < 4) P(g, cached('s4l' + i, () => { const q = pr(w - 1.4, h - .9), it = []; for (let j = 1; j < 8; j++) it.push([beam([...q[j], 0], [...q[j + 1], 0], .26)]); return merge(it); }), p, 0, 0, z + d / 2 + .14);
    z -= d / 2; });
  pen(g, 21.4, 9.4, 11.6, 0, zf, p, .9); manta(g, 0, zf + 2, 1.5, -.1);
  mir(s => { // gill fins sweeping down into the water
    for (let i = 0; i < 3; i++) P(g, cached(`s4f${s}${i}`, () => ext([[s * 15.4, 10.6 - i * 1.4], [s * 17.6, 9.4 - i * 1.4], [s * 19.6, 3], [s * 19.7, -2], [s * 18.4, -2], [s * 17.6, 3], [s * 15.4, 6.4 - i * 1.4]], .9, .14)), i % 2 ? AU() : GR(), 0, 0, 3 - i * 3.6);
    P(g, cached('s4j', () => loft([{z: 0, w: 3, h: 4.4, n: 5, tt: .2}, {z: 9.4, w: 2.6, h: 4.2, n: 5, tt: .2}, {z: 12, w: .7, h: 3, y: .4, n: 4}], 12)), GR(), s * 13.4, 0, zf - .4); strip(g, 9, s * 13.4, 2.2, zf + 4.4, 0, AU(), .34); P(g, cached('s4jg', () => row(box(.14, .4, 1.8), 3, 2, 8)), p, s * 14.76, 1, zf); hexBuoy(g, s * 11.4, 18.4, bl[(s + 1) / 2]); });
  // trident
  const tz = -9.4, ty = 21.2; P(g, cached('s4t', () => merge([[rise([{h: -1, w: 4, d: 3}, {h: 2.4, w: 2, d: 1.6}, {h: 4, w: 5.4, d: 1.4, n: 5}, {h: 4.8, w: 4, d: 1, n: 5}], 10)], ...[-1, 1].map(s => [rise([{h: 0, w: 1.4, d: 1.2}, {h: 4, w: 1.2, d: 1, z: .9}, {h: 8.6, w: .2, d: .2, z: -.6}], 8), s * 2, 3.8, 0, 0, s * Math.PI / 2])])), AU(), 0, ty, tz); const st = G(); st.position.set(0, ty + 9.2, tz); g.add(st); P(st, octa(1.35, 5.4), GL()); P(st, new THREE.TorusGeometry(1.8, .16, 5, 6).rotateX(Math.PI / 2), M());
  return done(g, F, exitAt(g, 0, -1, zf + 2), t => { setPulse(p, .6 + .4 * Math.sin(t * 2)); bl.forEach((k, i) => setPulse(k, Math.sin(t * 3.5 + i * 2) > .4 ? 1 : .2)); st.rotation.y = t * .8; st.position.y = ty + 9.2 + Math.sin(t) * .3; });
}

// ================= NAVAL PLATFORM: a hovering yard for open water =================
export function navalPlatform(t) { return [nav1, nav2, nav3, nav4][t - 1](); }
const jets = (g, x, s, n, a, b, m) => { P(g, cached(`nj${n},${a},${s}`, () => row(facet([[.36, 0], [.72, 0], [.56, .5], [.36, .5]], 8, false).rotateZ(-s * Math.PI / 2), n, a, b)), ME(), x - s * .2, .8, 0); P(g, cached(`njg${n},${a}`, () => row(cyl(.46, .46, .1, 8).rotateZ(Math.PI / 2), n, a, b)), m, x + s * .12, .8, 0); };

// I: outrigger raft. Two slim floats, folding stabilisers and one long reaching boom.
function nav1() {
  const F = 16, g = G(), p = pulse(VC.glow), jet = pulse(VC.glow); const st = waterBlock(g, F + .3, F + .3, 2.6); waves(st, F, F, 12, 24, (x, z) => Math.abs(x) > 2.6 && Math.abs(Math.abs(x) - 4.8) > 1.4 && Math.max(Math.abs(x), Math.abs(z)) < 6.8);
  const fl = vPontoon(13.4, 1.7, 1.7); mir(s => { P(g, fl, GR(), s * 4.8, 0, 0); strip(g, 9.6, s * 4.8, 1.74, -.5, 0, AU(), .24); jets(g, s * 5.65, s, 3, -4, 3.4, jet);
    for (const q of [-1, 1]) { P(g, cached(`n1a${s}${q}`, () => beam([s * 5.2, 1.3, q * 3.2], [s * 6.9, .5, q * 5.6], .34)), ME()); P(g, cached('n1f', () => facet([[0, -.8], [.8, -.6], [.95, .1], [.7, .5], [0, .5]], 6)), M(), s * 6.9, 0, q * 5.6); P(g, sph(.18, 8, 6), GL(), s * 6.9, .62, q * 5.6); } });
  P(g, cached('n1t', () => merge([[beam([-4.8, 1.5, -5.4], [4.8, 1.5, -5.4], .5)], [beam([-4.8, 1.5, -3.2], [4.8, 1.5, -3.2], .5)], ...[-3.6, -1.2, 1.2, 3.6].map((x, i) => [beam([x - 1.2, 1.5, i % 2 ? -5.4 : -3.2], [x + 1.2, 1.5, i % 2 ? -3.2 : -5.4], .24)])])), AU()); P(g, plate(3.6, 3.4, .5, 0, .8), GR(), 0, 1.6, -4.3);
  P(g, cached('n1h', () => loft([{z: -1.4, w: 2, h: 1.2, y: .6, n: 4, tt: .3}, {z: .6, w: 2.4, h: 1.8, y: .9, n: 4, tt: .3}, {z: 1.3, w: 1.6, h: 1, y: .6, n: 4, tt: .3}], 12)), M(), 3.6, 1.6, -4.4); P(g, plate(1.4, .9, .3, 0, .2), VGL(), 3.6, 3.32, -4.1);
  const bm = G(); bm.position.set(0, 2.1, -4.3); g.add(bm); P(bm, cached('n1m', () => merge([[facet([[0, 0], [1.1, 0], [.8, .8], [0, .8]], 6)], [beam([0, .6, 0], [0, 5.8, -1.4], .7)]])), GR()); P(bm, sph(.55, 10, 8), AU(), 0, 5.8, -1.4); P(bm, cached('n1b', () => loft([{z: -2, w: 1, h: 1.2, n: 4}, {z: 0, w: .8, h: 1, n: 4}, {z: 8.6, w: .4, h: .5, n: 4}], 10)), M(), 0, 5.8, -1.4, -.16); P(bm, cached('n1c', () => merge([[beam([0, 7.0, 6.4], [0, 1.5, 6.4], .08)], [beam([0, 2, 6.4], [0, .2, 4.4], .08)], [beam([0, 2, 6.4], [0, .2, 8], .08)]])), D(), 0, 0, 0, 0, 0, 0, false); P(bm, octa(.34, .9), GL(), 0, 2, 6.4);
  vHull(g, 0, 1.5, 1.2, 9.4, 5.6, 1.5, .14); P(g, plate(1.5, 1.7, .9, 0, .3), PRIM(), 0, 1.5, -1);
  return done(g, F, exitAt(g, 0, 0, F / 2), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.6)); setPulse(jet, .7 + .3 * Math.sin(t * 6)); bm.rotation.y = Math.sin(t * .4) * .16; });
}

// II: open clam. Two ribbed fan shells stand open around the dock, a glowing pearl bridge at the hinge.
function nav2() {
  const F = 24, g = G(), p = pulse(VC.glow), jet = pulse(VC.glow); const st = waterBlock(g, F + .3, F + .3, 3.8); waves(st, F, F, 16, 25, (x, z) => z > 7 && Math.max(Math.abs(x), Math.abs(z)) < 10.4);
  const w = vPontoon(20.6, 2.4, 2.4), N = 7, R = 9.4;
  const pt = (i, r) => { const a = Math.PI * (.04 + .92 * i / N); return [Math.cos(a) * r, Math.sin(a) * r * .92]; }, fan = [[R * .5, 0]]; for (let i = 0; i < N; i++) { fan.push(pt(i, R)); fan.push(pt(i + .5, R * 1.07)); } fan.push(pt(N, R), [-R * .5, 0]);
  mir(s => { P(g, w, GR(), s * 6.4, 0, 0); jets(g, s * 7.6, s, 4, -7, 5.6, jet);
    const o = G(); o.position.set(s * 6.6, 2.1, -.6); o.rotation.z = -s * .42; g.add(o); P(o, cached('n2f', () => side(fan, .5, .12)), M()); P(o, cached('n2i', () => side(fan.map(([a, b]) => [a * .92, b * .92 + .1]), .16, .02)), DR(), -s * .3); P(o, cached('n2r', () => merge(Array.from({length: N + 1}, (_, i) => { const q = pt(i, R * .99); return [beam([0, .1, q[0] * .25], [0, q[1], q[0]], .3)]; }))), AU(), s * .3); P(o, cached('n2g', () => merge(Array.from({length: N}, (_, i) => { const a = pt(i + .5, R * .4), b = pt(i + .5, R * .82); return [beam([0, a[1], a[0]], [0, b[1], b[0]], .2)]; }))), p, -s * .42); P(o, cached('n2h', () => cyl(.55, .55, 12, 8).rotateX(Math.PI / 2)), GR()); });
  P(g, cached('n2s', () => facet([[0, -1.3], [7.4, -1.3], [7.8, 1.6], [6.8, 2.8], [0, 2.8]], 8)), GR(), 0, 0, -8.6).scale.set(1, 1, .4); P(g, ringG(7.5, .24, 8), AU(), 0, 2.2, -8.6).scale.set(1, 1, .4);
  P(g, cached('n2c', () => around(talonG(4.6, .9, 1.5, {back: .8}), 5, 2.5)), M(), 0, 2.7, -8.6); const pl = G(); pl.position.set(0, 5.4, -8.6); g.add(pl); P(pl, sph(1.6, 14, 10), GL()); P(pl, ringG(2.05, .14, 6), AU());
  vHull(g, 0, 1.6, 1.6, 15.4, 8.2, 2, .17); superstr(g, 1.6, -2, 1.2); const a = arms(g, [[-6.4, 2.45, 7.6, 2.2, 1.1], [6.4, 2.45, 7.6, -2.2, 1.1]], p);
  return done(g, F, exitAt(g, 0, 0, F / 2), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.4)); setPulse(jet, .7 + .3 * Math.sin(t * 6)); swing(a, t); pl.position.y = 5.4 + Math.sin(t * 1.3) * .2; pl.rotation.y = t; });
}

// III: high deck. A ring deck on four tall legs, ships are built on the water underneath its opening.
function nav3() {
  const F = 32, g = G(), p = pulse(VC.glow), jet = pulse(VC.glow), dy = 10.4; const st = waterBlock(g, F + .3, F + .3, 5); waves(st, F, F, 22, 26, (x, z) => Math.abs(x) > 6 && Math.max(Math.abs(x), Math.abs(z)) < 14 && !(Math.abs(x) > 9.4 && Math.abs(z) > 8));
  const slit = (o, i) => o.concat(i.slice().reverse()), O = [[.01, -13.6], [9.4, -13.6], [13.8, -9.2], [13.8, 9.2], [9.4, 13.6], [-9.4, 13.6], [-13.8, 9.2], [-13.8, -9.2], [-9.4, -13.6], [-.01, -13.6]], I = [[.01, -8.6], [5, -8.6], [7.6, -6], [7.6, 6.4], [5, 9], [-5, 9], [-7.6, 6.4], [-7.6, -6], [-5, -8.6], [-.01, -8.6]];
  P(g, cached('n3d', () => plan(slit(O, I), 1.7, .16)), GR(), 0, dy - 1.7); P(g, cached('n3t', () => plan(slit(O.map(([x, z]) => [x * .95, z * .95]), I.map(([x, z]) => [x * 1.09, z * 1.08])), .1, .02)), PAD(), 0, dy - .02, 0, 0, 0, 0, false);
  const edge = (q, t, k) => cached(k, () => merge(q.slice(1).map((b, i) => [beam([q[i][0], 0, q[i][1]], [b[0], 0, b[1]], t)]))); P(g, edge(O, .5, 'n3e'), AU(), 0, dy - .2); P(g, edge(I, .24, 'n3i'), p, 0, dy - .1);
  for (const s of [-1, 1]) for (const q of [-1, 1]) { const x = s * 12, z = q * 11.6; // jack-up legs with floats and hover jets
    P(g, cached('n3l', () => facet([[0, -1], [1.35, -1], [1.35, 15.4], [.9, 17], [0, 17]], 6)), M(), x, 0, z); P(g, cached('n3f', () => facet([[0, -2.2], [2.6, -1.6], [3.1, -.4], [2.7, 1], [1.8, 1.7], [0, 1.7]], 8)), GR(), x, 0, z); P(g, cached('n3fr', () => merge([[ringG(3.1, .18, 8), 0, .1, 0], [ringG(1.42, .26, 6), 0, dy + 1.1, 0], [ringG(1.42, .26, 6), 0, dy - 2, 0]])), AU(), x, 0, z); P(g, cached('n3fg', () => around(box(.9, .3, .2), 8, 2.62, 0, Math.PI / 8)), jet, x, .95, z); P(g, cached('n3lg', () => around(box(.24, 4.6, .12), 6, 1.2, 0)), p, x, 5.4, z); P(g, sph(.3, 8, 6), GL(), x, 17.2, z); }
  P(g, cached('n3b', () => merge([-1, 1].flatMap(s => [[beam([s * 11.6, 2, -11.4], [s * 8, dy - 1.6, -11.4], .4)], [beam([s * 11.6, 2, 11.4], [s * 9.6, dy - 1.6, 11.4], .4)]]))), ME());
  // on deck: bridge, pad, cranes, stores
  P(g, cached('n3br', () => rise([{h: 0, w: 8.4, d: 3.6, n: 5}, {h: 3.8, w: 6.6, d: 3, z: .2, n: 5}], 12)), GR(), 0, dy, -11.2); cabin(g, 0, dy + 3.4, -10.6, 8, 2.4, 3.4); const dh = G(); dh.position.set(0, dy + 6, -10.6); g.add(dh); P(dh, cyl(.3, .5, 1.6, 8), ME(), 0, .4); P(dh, cached('n3dh', () => merge([[facet([[0, 0], [1.4, .3], [2.6, 1.1], [2.5, 1.25], [0, .5]], 10).rotateX(.9), 0, 1.2, 0]])), AU()); P(dh, cached('n3dr', () => beam([0, 1.4, 0], [0, 2.6, 1.6], .14)), D()); P(dh, sph(.24, 8, 6), GL(), 0, 2.7, 1.7);
  hexPad(g, -10.6, dy + .02, 3.4, 2.7, p); hexPad(g, 10.6, dy + .02, -3.4, 2.7, p); for (const [x, z] of [[10.6, 2], [10.6, 4.8], [-10.6, -3.4]]) tank(g, x, dy, z, 1.05, 2.8, p);
  const cr = [vCrane(g, 5.6, dy, 11.2, 7, 8.6, 1.2), vCrane(g, -10.6, dy, -6.6, 8, 9, 1.2)];
  P(g, cached('n3w', () => merge([[beam([-7.4, dy - .6, 1], [7.4, dy - .6, 1], .5)], [facet([[0, -2.4], [.24, -2.4], [.9, -.6], [.9, .3], [0, .3]], 6), 0, dy - .7, 1]])), AU()); P(g, sph(.34, 8, 6), GL(), 0, dy - 3.2, 1); P(g, cyl(.3, 2.2, 5, 6, 1), BEAM(), 0, 4.6, 1);
  vHull(g, 0, 1.9, .6, 21, 9.6, 2.4, .19); superstr(g, 1.9, -4.6, 1.4);
  return done(g, F, exitAt(g, 0, 0, F / 2), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.4)); setPulse(jet, .7 + .3 * Math.sin(t * 6)); dh.rotation.y = t * .7; cr.forEach((c, i) => { c.rotation.y = [-2.2, 1.0][i] + Math.sin(t * .4 + i * 2) * .5; c.userData.hook.position.y = 1.5 + Math.sin(t * .9 + i) * .4; }); });
}

// IV: horseshoe bastion. Towers climb around a 21-wide basin to a keep whose prow reaches out over the ship.
function nav4() {
  const F = 40, g = G(), p = pulse(VC.glow), jet = pulse(VC.glow); const st = waterBlock(g, F + .3, F + .3, 6); waves(st, F, F, 14, 31, (x, z) => z > 15.6 && z < 18.6 && Math.abs(x) < 12);
  const hs = (o, i, zb, zi, c) => [[i, 18.4], [i, zi + 4], [i - 4, zi], [-i + 4, zi], [-i, zi + 4], [-i, 18.4], [-o + 2, 18.4], [-o, 15.4], [-o, zb + c], [-o + c, zb], [o - c, zb], [o, zb + c], [o, 15.4], [o - 2, 18.4]];
  P(g, cached('n4b', () => plan(hs(18.8, 10.7, -19.2, -9.6, 8), 7.2, .3)), GR(), 0, -1.6); P(g, cached('n4t', () => plan(hs(18, 11.5, -18.4, -10.4, 7.6).map(([x, z]) => [x, Math.min(z, 17.4)]), .3, .1)), DR(), 0, 5.5);
  const O = hs(18.86, 10.7, -19.26, -9.6, 8); P(g, cached('n4e', () => { const it = []; for (let i = 0; i < 14; i++) { const a = O[i], b = O[(i + 1) % 14]; it.push([beam([a[0], 0, a[1]], [b[0], 0, b[1]], .4)]); } return merge(it); }), AU(), 0, 5.3); P(g, cached('n4s', () => { const it = []; for (const [i, j] of [[7, 8], [8, 9], [9, 10], [10, 11], [11, 12]]) { const a = O[i], b = O[j], m = u => [a[0] + (b[0] - a[0]) * u, 0, a[1] + (b[1] - a[1]) * u]; for (let k = 0; k < 4; k++) it.push([beam(m(.08 + k * .23), m(.22 + k * .23), .3)]); } return merge(it); }), p, 0, 3.2);
  mir(s => { jets(g, s * 18.85, s, 5, -9, 13, jet); // wall towers, each pair taller toward the keep
    [[14.8, 13.2, 7.5, 5], [14.8, 3.4, 12.5, 5.6], [14.4, -7, 18, 6.2]].forEach(([x, z, h, w], i) => { const o = G(); o.position.set(s * x, 5.6, z); o.rotation.y = s * Math.PI / 2; g.add(o); // swept wall blades, edge on to the basin
      P(o, cached('n4w' + i, () => rise([{h: 0, w: w * 1.25, d: w * .8, n: 5}, {h: h * .3, w: w * 1.05, d: w * .6, z: -.5, n: 5}, {h: h * .7, w: w * .75, d: w * .4, z: -.2, n: 5}, {h: h, w: w * .3, d: w * .2, z: 1.2, n: 4}, {h: h * 1.12, w: .2, d: .2, z: 2.2, n: 4}], 12)), i === 1 ? DR() : M()); P(o, cached('n4wg' + i, () => merge([.26, .44, .62].map((k, j) => [box(w * (.6 - j * .1), .4, .3), 0, h * k, -w * (.36 - j * .06) - .3 - (j ? .1 : 0)]))), p); P(o, cached('n4we' + i, () => rise([{h: 0, w: .5, d: w * .95, n: 4}, {h: h * .5, w: .45, d: w * .62, z: -.4, n: 4}, {h: h * .9, w: .3, d: w * .34, z: .75, n: 4}], 8)), AU(), 0, 0, .12); P(o, plate(w * 1.45, w, .6, 0, w * .2), GR()); }); });
  // keep with the prow
  const kz = -14; P(g, cached('n4k', () => rise([{h: 0, w: 14, d: 8.4, n: 5}, {h: 8, w: 10.4, d: 7, n: 5}, {h: 16, w: 7.6, d: 6, z: .6, n: 5}, {h: 22, w: 4.6, d: 4.4, z: -.4, n: 5}, {h: 29, w: .4, d: .4, z: -3, n: 4}], 16)), GR(), 0, 5.6, kz); P(g, cached('n4kf', () => rise([{h: 1, w: 7, d: .8, z: -4, n: 5}, {h: 14, w: 4.6, d: .8, z: -2.8, n: 5}, {h: 30, w: .3, d: .3, z: -4.4, n: 4}], 10)), M(), 0, 5.6, kz); cabin(g, 0, 22.6, kz + .6, 9.4, 3, 7);
  P(g, cached('n4p', () => loft([{z: -2, w: 6.4, h: 4.6, y: -.6, n: 5}, {z: 5, w: 5.4, h: 3.6, y: 0, n: 5}, {z: 16, w: 3.6, h: 2, y: .9, n: 5}, {z: 24, w: .6, h: .5, y: 1.8, n: 4}], 14)), M(), 0, 18, kz + 2); P(g, cached('n4pe', () => merge([-1, 1].map(s => [beam([s * 2.8, 0, 5], [s * 1.9, .9, 16], .36)]))), AU(), 0, 18, kz + 2); P(g, cached('n4ps', () => side([[2, 1.4], [15, 1.7], [4, 5.4], [1, 6.4]], .5, .1)), AU(), 0, 18, kz + 2);
  const tr = G(); tr.position.set(0, 16.4, 0); g.add(tr); P(tr, plate(3.4, 3, 1, 0, .6), GR(), 0, -.4); P(tr, cached('n4n', () => facet([[0, -2.8], [.3, -2.8], [1.2, -.8], [1.2, .2], [0, .2]], 6)), AU(), 0, -.4); P(tr, sph(.45, 8, 6), GL(), 0, -3.4); P(tr, cyl(.4, 3, 6.6, 6, 1), BEAM(), 0, -6.8);
  vHull(g, 0, 3, 4.4, 25, 18.6, 3.6, .26); superstr(g, 3, -2.2, 2);
  return done(g, F, exitAt(g, 0, 0, F / 2 - 1), t => { setPulse(p, .6 + .4 * Math.sin(t * 2)); setPulse(jet, .7 + .3 * Math.sin(t * 6)); tr.position.z = Math.sin(t * .4) * 4 - 1; });
}
