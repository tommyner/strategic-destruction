// Vex Collective land factories (round 4). Every tier is its own building: see the comment above each one.
import * as THREE from 'three';
import {P, G, loft, cyl, sph} from './lib.js';
import {VC} from './models_v.js';
import {FOOT, plate, ext, band, exitAt, pulse, setPulse, phases, limb, nanoArm, cached, merge, box, beam, row, tor} from './factories_a.js';
import {glowLane, strip} from './factories_v.js';
import {M, GR, AU, D, ME, GL, PAD, PADL, VGL, PRIM, DR, INNER, BEAM, V3, mir, rise, side, plan, mx, facet, ringG, around, baseT1, baseT2, baseT3, baseT4, bay, backDoor, gateG, hexPad, talon, talonG, octa, tank, cabin, carcass} from './vx_kit.js';

const arms = (g, list, p) => list.map(([x, y, z, ry, s]) => nanoArm(g, x, y, z, ry, [GR(), AU()], p, s));
const swing = (a, t, k = 1.1) => a.forEach((o, i) => o.userData.swing(t * k + i * 1.3));
const done = (g, F, exit, anim) => { g.userData = {footprint: [F, F], exit, anim}; return g; };

// ================= TANK FACTORY: always a launch lane, low and wide =================
export function tankFactory(t) { return [tank1, tank2, tank3, tank4][t - 1](); }

// I: folding field frame. Three hinged ribs, scissor braces and a pleated canopy over an open lane.
function tank1() {
  const F = 16, g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 5); baseT1(g, F);
  const w = 9.4, zs = [-6.4, -2.7, 1], hs = [3.4, 4.3, 5.3];
  const rib = h => cached(`t1r${h}`, () => ext([[w / 2 + .5, 0], [w / 2 + .5, h * .55], [w / 2 - 1.1, h], [-w / 2 + 1.1, h], [-w / 2 - .5, h * .55], [-w / 2 - .5, 0], [-w / 2, 0], [-w / 2, h * .5], [-w / 2 + 1.3, h - .5], [w / 2 - 1.3, h - .5], [w / 2, h * .5], [w / 2, 0]], .45, .06));
  zs.forEach((z, i) => P(g, rib(hs[i]), i === 2 ? AU() : GR(), 0, .3, z));
  mir(s => {
    P(g, cached('t1x' + s, () => merge([0, 1].flatMap(i => [[beam([0, .5, zs[i]], [0, hs[i + 1] * .58, zs[i + 1]], .2)], [beam([0, hs[i] * .58, zs[i]], [0, .5, zs[i + 1]], .2)]]))), AU(), s * (w / 2 + .25), .3, 0);
    P(g, cached('t1j', () => merge(zs.map((z, i) => [cyl(.32, .32, .3, 8).rotateZ(Math.PI / 2), 0, hs[i] * .55, z]))), ME(), s * (w / 2 + .55), .3, 0);
  });
  // pleated canopy: zigzag strip that folds up like a fan
  const n = 6, top = []; for (let i = 0; i <= n * 2; i++) { const z = -7.2 + i * 9.4 / (n * 2); top.push([z, 3.42 + (z + 7.2) * .243 + (i % 2 ? .75 : 0)]); }
  P(g, cached('t1c', () => side(top.concat(top.map(([z, y]) => [z, y - .2]).reverse()), w - .6, .03)), M(), 0, .25, 0);
  P(g, cached('t1cr', () => merge(top.filter((_, i) => i % 2).map(([z, y]) => [box(w - .3, .12, .16), 0, y + .04, z]))), AU(), 0, .25, 0);
  mir(s => P(g, cached('t1f' + s, () => side([[0, 0], [2.3, .9], [2.0, 1.15], [0, .35]], 3.4, .05)), DR(), s * 2.4, 5.5, 1.1)); // raised visor flaps
  // power pack at the back, lane and tool arms
  P(g, cached('t1p', () => loft([{z: -1.1, w: 5.4, h: 1.6, y: 1, n: 4, tt: .2}, {z: -.6, w: 6.4, h: 2.3, y: 1.2, n: 4, tt: .2}, {z: .7, w: 6.4, h: 2.3, y: 1.2, n: 4, tt: .2}, {z: 1, w: 5.6, h: 1.7, y: 1, n: 4, tt: .2}], 16)), M(), 0, .4, -6.5);
  P(g, cached('t1pg', () => merge([-1, 0, 1].map(i => [box(1.2, .9, .12), i * 1.7, 1.3, 0]))), p, 0, .4, -7.62); P(g, cached('t1pi', () => merge([-1, 0, 1].map(i => [box(1.2, .7, .12), i * 1.7, 1.3, 0]))), p, 0, .4, -5.46);
  glowLane(g, 0, .44, 1.7, 6.6, 11.4, lane);
  const a = arms(g, [[-6.3, .3, 3.2, 1.9, .95], [6.3, .3, 3.2, -1.9, .95]], p);
  P(g, cyl(.07, .1, 3.4, 6), AU(), -6.6, 2, -4.6); P(g, sph(.2, 8, 6), GL(), -6.6, 3.8, -4.6); P(g, plate(1.6, 2.2, 1.1, 0, .3), GR(), 6.6, .3, -4.2); P(g, box(1.7, .16, 1.4), p, 6.6, .95, -4.2);
  return done(g, F, exitAt(g, 0, .6, 5), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.8)); lane.run(t, 5); swing(a, t); });
}

// II: blade-roofed foundry. Low hall under five swept roof blades, an open crucible at its side.
function tank2() {
  const F = 24, g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 5); baseT2(g, F, .06);
  const hx = 0, W = 13.6, H = 5.6, L = 13, zc = -4.8, zf = zc + L / 2, dw = 9, dh = 4.5;
  P(g, gateG('t2', [[W / 2, 0], [W / 2, 2.4], [W / 2 - 1.8, H], [-W / 2 + 1.8, H], [-W / 2, 2.4], [-W / 2, 0]], dw, dh, L), GR(), hx, .5, zc);
  bay(g, dw, dh, 7.5, hx, .5, zf, p); backDoor(g, dw, dh, hx, .5, zc - L / 2, p);
  // roof blades: each a trapezoid leaning back, taller toward the rear, a lit slot at each foot
  const hs = [2.4, 3.1, 3.9, 4.7, 5.5];
  hs.forEach((h, i) => { const z = zf - 1.3 - i * 2.28;
    P(g, cached('t2b' + i, () => ext([[W / 2 + .3, -1], [W / 2 - 1.4, h], [W / 2 - 4, h - .5], [-W / 2 + 4, h - .5], [-W / 2 + 1.4, h], [-W / 2 - .3, -1]], .42, .1)), i % 2 ? DR() : M(), hx, H + .3, z, -.62);
    P(g, cached('t2e' + i, () => merge([-1, 1].map(s => [beam([s * (W / 2 + .3), -.9, 0], [s * (W / 2 - 1.4), h + .04, 0], .3)]))), AU(), hx, H + .3, z, -.62);
    P(g, box(W - 6, .14, .34), p, hx, H + .56, z + .62); });
  // swept visor above the door
  P(g, cached('t2v', () => plan([[-6.6, 0], [6.6, 0], [5, 1.6], [0, 3.6], [-5, 1.6]], .4, .1)), M(), hx, 5.75, zf - .3, .12); P(g, cached('t2vg', () => merge([-1, 1].map(s => [beam([s * 5, 0, 1.6], [0, 0, 3.6], .26)]))), AU(), hx, 5.95, zf - .2, .12);
  // crucible tower: bowl on a tripod, feeding the hall through a gold runner
  const cx = 8.7, cz = 4.2;
  P(g, cached('t2f', () => facet([[0, 0], [2.6, 0], [2.6, .7], [1.5, 1.3], [1.4, 3], [2.9, 4.6], [3.05, 6.2], [2.6, 6.2], [2.3, 5.2], [0, 5.1]], 8)), GR(), cx, .5, cz); P(g, cached('t2fr', () => merge([[ringG(3.0, .16, 8), 0, 6.2, 0], [ringG(2.62, .14, 8), 0, .75, 0]])), AU(), cx, .5, cz);
  P(g, cyl(2.4, 2.4, .1, 8), p, cx, 6.1, cz); P(g, cached('t2ft', () => around(talonG(4.6, .7, -1.1, {back: 0}), 4, 2.9, 0, Math.PI / 4)), M(), cx, .5, cz);
  P(g, cached('t2r', () => beam([0, 0, 0], [-3.2, -1.5, -3], .6)), AU(), cx - 1.9, 6.3, cz - 1.7);
  P(g, cached('t2k', () => row(plate(3.4, 2.2, 1.5, 0, .3), 2, 1.2, 4.6)), GR(), 9.4, .5, -10.4); P(g, cached('t2kg', () => row(box(2.4, .1, .3), 2, 1.2, 4.6)), p, 9.4, 2.03, -10.4); tank(g, 9.4, .5, -2.6, 1.2, 4, p);
  glowLane(g, hx, .5, 7, 7.2, 9.4, lane);
  mir(s => P(g, cached('t2w', () => side([[0, 0], [7.2, 0], [5.6, .9], [0, 1.9]], .5, .08)), GR(), hx + s * 5.4, .5, 2)); mir(s => P(g, cached('t2ws', () => beam([0, 1.95, .1], [0, .95, 5.6], .24)), AU(), hx + s * 5.4, .5, 2));
  const a = arms(g, [[hx + 5.9, .5, 9.6, -2.0, 1.1], [hx - 6.3, .5, 8.6, 1.6, 1.15]], p);
  return done(g, F, exitAt(g, hx, .65, 7.5), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.6)); lane.run(t, 5); swing(a, t); });
}

// III: split tower. Two leaning slabs carry an assembly ring over an open lane.
function tank3() {
  const F = 32, g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 6); baseT3(g, F, p);
  const tz = -4.5;
  mir(s => {
    const o = G(); o.position.set(s * 9.6, .5, tz); g.add(o); // slabs lean toward each other
    const sl = G(); sl.rotation.z = s * .11; o.add(sl);
    P(sl, cached('t3s', () => rise([{h: -.3, w: 5, d: 14.5, n: 5}, {h: 4, w: 4.6, d: 13, n: 5}, {h: 13, w: 3.1, d: 8.6, z: -1, n: 5}, {h: 19, w: 1.8, d: 5, z: -2.4, n: 5}, {h: 21.5, w: .5, d: 1.4, z: -4, n: 4}], 16)), GR());
    P(sl, cached('t3a', () => side([[-6.2, 1.2], [5.6, 1.2], [3.6, 8], [1, 15.5], [-2.4, 19.4], [-4.6, 14], [-5.4, 7]], .6, .12)), M(), s * 2.72, 0, 0, 0, 0, s * .1);
    P(sl, cached('t3e', () => merge([[beam([0, .5, 6.95], [0, 13, 3.35], .5)], [beam([0, 13, 3.35], [0, 19.6, -.1], .42)]])), AU());
    P(sl, cached('t3g', () => merge([0, 1, 2, 3].map(i => [box(.14, .5, 7 - i * 1.4), 0, 3.2 + i * 3.1, -i * .5]))), p, -s * 2.72, 0, 0, 0, 0, -s * .1);
    // low parts gallery outside each slab
    P(g, cached('t3l', () => loft([{z: -8, w: 3.6, h: 3.4, y: 1.5, n: 5, tt: .35}, {z: 6, w: 3.6, h: 3.4, y: 1.5, n: 5, tt: .35}, {z: 9, w: 2.6, h: 1.4, y: .6, n: 5, tt: .35}], 16)), M(), s * 13.4, .5, 0); P(g, cached('t3lg', () => row(box(.12, .5, 1.5), 5, -6.4, 4.6)), p, s * 15.02, 1.9, 0);
  });
  // cross spars and the ring hanging from them
  P(g, cached('t3sp', () => merge([[plate(13.6, .9, .7, 0, .2), 0, 0, 1.4], [plate(14.4, .9, .7, 0, .2), 0, 3.4, -1.8]])), AU(), 0, 13, tz);
  const rg = G(); rg.position.set(0, 9.4, tz + 1.4); g.add(rg);
  P(rg, new THREE.TorusGeometry(5.6, .62, 6, 8).rotateX(Math.PI / 2), M()); P(rg, new THREE.TorusGeometry(4.86, .16, 5, 8).rotateX(Math.PI / 2), p);
  P(rg, cached('t3n', () => around(facet([[0, -1.9], [.16, -1.9], [.55, -.6], [.5, .5], [0, .7]], 6), 4, 5.6)), GR()); P(rg, cached('t3nt', () => around(sph(.24, 8, 6), 4, 5.6, -2)), GL());
  P(g, cached('t3c', () => merge([-1, 1].flatMap(s => [-1, 1].map(q => [beam([s * 4.1, 9.7, tz + 1.4 + q * 3.7], [s * 5.4, 13.3, tz + 1.4], .14)])))), D());
  // furnace wall closing the lane at the back
  P(g, cached('t3f', () => side([[-2.2, 0], [1.6, 0], [1.6, 3.4], [-.4, 6], [-2.2, 6]], 13.4, .12)), GR(), 0, .5, -11.8); P(g, box(9.6, 1.9, .16), p, 0, 2.4, -10.14); P(g, cached('t3fb', () => merge([-3, -1, 1, 3].map(x => [box(.36, 2.3, .3), x, 0, 0]))), D(), 0, 2.4, -10.08);
  P(g, cached('t3ch', () => merge([-1, 1].map(s => [rise([{h: 0, w: 1.9, d: 1.9}, {h: 4.6, w: 1.2, d: 1.2, z: -1}], 8), s * 4.4, 6, -.8]))), ME(), 0, .4, -12); P(g, cached('t3cg', () => merge([-1, 1].map(s => [cyl(.42, .42, .12, 8), s * 4.4, 10.66, -1.8]))), GL(), 0, .4, -12);
  glowLane(g, 0, .5, 2.6, 9.6, 25, lane); carcass(g, 0, .62, tz + 1.2, 6, 11, 2);
  const a = arms(g, [[-6.2, .5, 7.6, 1.9, 1.35], [6.2, .5, 7.6, -1.9, 1.35]], p);
  return done(g, F, exitAt(g, 0, .65, 11), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.4)); lane.run(t, 6); swing(a, t, .9); rg.rotation.y = t * .35; });
}

// IV: crown citadel. Terraced gatehouse with a furnace well and a floating crown of blades above it.
function tank4() {
  const F = 40, g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 6); baseT4(g, F, p);
  const zc = -6.7, L = 22, zf = zc + L / 2, dw = 21.6, dh = 8.6, H = 11;
  P(g, gateG('t4', [[17.6, 0], [16.8, 5], [14.2, H], [-14.2, H], [-16.8, 5], [-17.6, 0]], dw, dh, L, .16), GR(), 0, .5, zc);
  bay(g, dw, dh, 13, 0, .5, zf, p, {frame: .9}); backDoor(g, dw, dh, 0, .5, zc - L / 2, p);
  mir(s => { P(g, cached('t4sh', () => plan([[-3.4, -10.6], [3.2, -10.6], [3.2, 6], [.5, 10.4], [-3.4, 10.4]].map(([x, z]) => [x, z]), .5, .1)), M(), s * 10.8, H + .4, zc, 0, s > 0 ? 0 : 0, 0); });
  mir(s => { // sloped flank armour in three plates
    P(g, cached('t4p', () => merge([-1, 0, 1].map(i => [plate(6.2, 6.4, .5, 0, 1).clone().rotateZ(0), 0, 0, i * 7]))), M(), s * 16.0, 7.9, zc, 0, 0, -s * 1.17);
    // front bastions
    P(g, cached('t4b', () => rise([{h: 0, w: 5.4, d: 6.4, n: 5}, {h: 8, w: 4.4, d: 5, z: -.5, n: 5}, {h: 13.6, w: 2.2, d: 2.6, z: -1.4, n: 5}, {h: 15, w: .5, d: .5, z: -2, n: 4}], 12)), M(), s * 15, .5, 5.4);
    P(g, cached('t4bg', () => merge([0, 1, 2].map(i => [box(2.4 - i * .5, .35, .2), 0, 3 + i * 2.6, 3.03 - i * .34]))), p, s * 15, .5, 5.4); P(g, plate(6, 7, .6, 0, 1.2), AU(), s * 15, .5, 5.4);
  });
  // terrace, furnace well, buttress blades
  P(g, cached('t4t', () => facet([[0, 0], [13, 0], [12.6, 1.2], [10.2, 4.6], [8.6, 4.8], [7.6, 3.4], [0, 3.4]], 8)), GR(), 0, H + .4, zc); P(g, ringG(12.75, .3, 8), AU(), 0, H + 1.1, zc); P(g, ringG(8.6, .24, 8), AU(), 0, H + 5.2, zc);
  P(g, cached('t4w', () => cyl(7.6, 7.6, .16, 8).rotateY(Math.PI / 8)), p, 0, H + 3.9, zc); P(g, cached('t4win', () => around(box(5.4, .9, .24), 8, 10.9, 0, 0, Math.PI * 2, -.78)), p, 0, H + 3.1, zc);
  P(g, cyl(5, 6.6, 7, 8, 1), BEAM(), 0, H + 7.4, zc);
  const cr = G(); cr.position.set(0, H + 9.4, zc); g.add(cr);
  P(cr, new THREE.TorusGeometry(9.4, .75, 6, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), AU()); P(cr, new THREE.TorusGeometry(8.6, .2, 5, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), p);
  const bl = cached('t4bl', () => rise([{h: -2.6, w: .3, d: .3, z: .4}, {h: -.6, w: 2.2, d: .9, z: 0}, {h: 1.6, w: 3, d: 1, z: .4}, {h: 5.4, w: 1.8, d: .7, z: 1.9}, {h: 8, w: .2, d: .2, z: 3.7}], 10)), bs = cached('t4bs', () => rise([{h: -1.6, w: .2, d: .2, z: .2}, {h: 0, w: 1.7, d: .8}, {h: 3.6, w: .2, d: .2, z: 1.2}], 8));
  P(cr, cached('t4c1', () => around(bl, 4, 9.6)), M()); P(cr, cached('t4c2', () => around(cached('t4bl2', () => rise([{h: -2.2, w: .3, d: .3, z: .4}, {h: -.4, w: 1.9, d: .8, z: 0}, {h: 1.6, w: 2.5, d: .9, z: .5}, {h: 4.6, w: 1.5, d: .6, z: 1.9}, {h: 6.8, w: .2, d: .2, z: 3.3}], 10)), 4, 9.6, 0, Math.PI / 4)), DR()); P(cr, cached('t4c3', () => around(bs, 8, 9.5, 0, Math.PI / 8)), AU());
  const co = G(); co.position.set(0, H + 10, zc); g.add(co); P(co, octa(2.1, 8), GL());
  // gate brow and wide lane
  P(g, cached('t4br', () => plan([[-14.4, 0], [14.4, 0], [11, 2.6], [0, 5], [-11, 2.6]], .7, .14)), M(), 0, H - .3, zf - .4, .1); P(g, cached('t4bn', () => merge([-1, 1].map(s => [beam([s * 11, 0, 2.6], [0, 0, 5], .4)]))), AU(), 0, H + .1, zf - .3, .1);
  glowLane(g, 0, .5, zf + 7.8, 15, 14.8, lane); mir(s => { P(g, cached('t4k', () => side([[0, 0], [9.4, 0], [8, 1.4], [0, 2.6]], .9, .1)), GR(), s * 11.4, .5, 8.6); strip(g, 8.4, s * 11.4, 1.3, 13.2, 0, AU(), .3); });
  return done(g, F, exitAt(g, 0, .7, zf + 3), t => { setPulse(p, .6 + .4 * Math.sin(t * 2)); lane.run(t, 6); cr.rotation.y = t * .22; cr.position.y = H + 9.6 + Math.sin(t * .8) * .5; co.rotation.y = -t * .9; co.position.y = H + 10.2 + Math.sin(t * 1.1) * .4; });
}

// ================= ROBOT FACTORY: always upright, a hexagonal pad with something growing over it =================
export function botLab(t) { return [bot1, bot2, bot3, bot4][t - 1](); }

// I: talon cradle. Five bent talons hold a gold ring over the pad, a field generator behind.
function bot1() {
  const F = 16, g = G(), p = pulse(VC.glow); baseT1(g, F);
  const pz = 1.8; hexPad(g, 0, .42, pz, 4.3, p);
  [0, 1, 2, 3, 4].forEach(i => { const a = Math.PI + (i - 2) * .72, h = [7.2, 8.6, 9.8, 8.6, 7.2][i]; talon(g, Math.sin(a) * 4.9, .4, pz + Math.cos(a) * 4.9, h, 1.15, 3.6, a + Math.PI, i % 2 ? GR() : M(), {glow: p, back: .55}); });
  const ring = G(); ring.position.set(0, 8.2, pz); g.add(ring); P(ring, ringG(1.9, .2, 6), AU()); P(ring, ringG(1.5, .1, 6), p); P(ring, octa(.55, 2.2), GL(), 0, -.2);
  P(g, cached('b1c', () => facet([[0, -2.6], [1, -2.6], [1.55, -1.9], [1.55, 1.9], [1, 2.6], [0, 2.6]], 8).rotateZ(Math.PI / 2)), GR(), 0, 1.7, -6); P(g, cached('b1cr', () => merge([-1.3, 0, 1.3].map(x => [ringG(1.6, .13, 8).clone().rotateZ(Math.PI / 2), x, 0, 0]))), p, 0, 1.7, -6);
  mir(s => { tank(g, s * 5.6, .32, -3.2, .85, 3.4, p); P(g, plate(1.7, 1.7, .9, 0, .3), GR(), s * 6.6, .3, 1.6); P(g, cached('b1o', () => rise([{h: 0, w: .5, d: .5}, {h: 2.6, w: .3, d: .3}, {h: 3.2, w: .06, d: .06}], 8)), AU(), s * 6.6, 1.2, 1.6); });
  const a = arms(g, [[-5, .4, 6, 2.3, .85], [5, .4, 6, -2.3, .85]], p);
  return done(g, F, exitAt(g, 0, .85, pz + 1), t => { setPulse(p, .55 + .45 * Math.sin(t * 3.2)); swing(a, t, 1.3); ring.rotation.y = t * .9; ring.position.y = 8.2 + Math.sin(t * 1.6) * .18; });
}

// II: bloom tower. A closed six-sided bud, six petals opening around a burning core at the top.
function bot2() {
  const F = 24, g = G(), p = pulse(VC.glow); baseT2(g, F, .16);
  const z = -3.8, dw = 5.9, dh = 5.8;
  P(g, cached('b2b', () => facet([[0, 0], [7.4, 0], [7.4, .9], [6.2, 1.6], [6.9, 5.4], [5.6, 10], [3.5, 13], [4.1, 13.9], [3.4, 14.3], [0, 14]], 6)), GR(), 0, .5, z);
  P(g, cached('b2r', () => merge([[ringG(7.4, .2, 6), 0, .9, 0], [ringG(4.05, .2, 6), 0, 13.9, 0]])), AU(), 0, .5, z);
  const pt = cached('b2p', () => rise([{h: 0, w: 1.6, d: .5, z: 0}, {h: 3.6, w: 4.9, d: .8, z: .75}, {h: 8, w: 3.9, d: .8, z: -.7}, {h: 11.4, w: 2.4, d: .7, z: -2.6}, {h: 14, w: 2.7, d: .6, z: -2.2}, {h: 16.6, w: 1.7, d: .4, z: -.2}, {h: 18.4, w: .2, d: .2, z: 2}], 12));
  // five petals wrap the tower, the front one starts above the door
  P(g, cached('b2ps', () => merge([1, 3, 5].map(i => [pt, Math.sin(i * Math.PI / 3) * 6.05, 0, Math.cos(i * Math.PI / 3) * 6.05, 0, i * Math.PI / 3]))), M(), 0, 1.7, z); P(g, cached('b2pt', () => merge([2, 4].map(i => [pt, Math.sin(i * Math.PI / 3) * 6.05, 0, Math.cos(i * Math.PI / 3) * 6.05, 0, i * Math.PI / 3]))), DR(), 0, 1.7, z);
  P(g, cached('b2pf', () => rise([{h: 7.4, w: 3.2, d: .5, z: .2}, {h: 8.8, w: 3.6, d: .8, z: -.6}, {h: 11.4, w: 2.4, d: .7, z: -2.6}, {h: 14, w: 2.7, d: .6, z: -2.2}, {h: 16.6, w: 1.7, d: .4, z: -.2}, {h: 18.4, w: .2, d: .2, z: 2}], 12)), DR(), 0, 1.7, z + 6.05);
  P(g, cached('b2g', () => merge([0, 1, 2, 3, 4, 5].map(i => { const a = (i + .5) * Math.PI / 3, r = Math.cos(Math.PI / 6) ; return [beam([Math.sin(a) * 7.05, 5.4, Math.cos(a) * 7.05], [Math.sin(a) * 3.62, 13, Math.cos(a) * 3.62], .22)]; }))), p, 0, .5, z);
  const core = G(); core.position.set(0, 17.2, z); g.add(core); P(core, octa(1.7, 5), GL()); P(core, ringG(2.3, .12, 6), AU()); P(g, cached('b2w', () => cyl(3, 3, .1, 6)), p, 0, 14.75, z);
  // gate and pad
  const zf = 4.4; P(g, gateG('b2', [[4.6, 0], [4.6, 5], [3, 7.2], [-3, 7.2], [-4.6, 5], [-4.6, 0]], dw, dh, 5.4), GR(), 0, .5, zf - 2.7); bay(g, dw, dh, 5.2, 0, .5, zf, p); P(g, cached('b2br', () => side([[-3.8, 0], [1.3, 0], [2.2, .25], [-3.8, 1.5]], 6.6, .1)), M(), 0, 7.65, zf - .9);
  hexPad(g, 0, .5, 8, 3.7, p);
  mir(s => { tank(g, s * 9.2, .5, 3, 1.35, 5.4, p); tank(g, s * 9.2, .5, -1.2, 1.35, 6.6, p); P(g, cached('b2k' + s, () => beam([s * 9.2, 1.2, 0], [s * 5.4, 1.2, -3.4], .5)), ME(), 0, .5, 0); });
  const a = arms(g, [[-5.6, .5, 7.6, 1.5, 1.15], [5.6, .5, 7.6, -1.5, 1.15]], p);
  return done(g, F, exitAt(g, 0, .85, 8), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.6)); swing(a, t); core.rotation.y = t * .8; core.position.y = 17.2 + Math.sin(t * 1.4) * .3; });
}

// III: crescent loom. A half circle of tall slats, a yoke reaching over the pad with a titan frame hanging from it.
function bot3() {
  const F = 32, g = G(), p = pulse(VC.glow); baseT3(g, F, p);
  const pz = 3.2, cz = 1.5, R = 11.6; hexPad(g, 0, .5, pz, 7.4, p, 8);
  const N = 9, sl = h => cached('b3s' + h, () => rise([{h: 0, w: 3.2, d: 1.6, n: 5}, {h: h * .3, w: 2.9, d: 1.5, z: -.9, n: 5}, {h: h * .7, w: 2.2, d: 1.1, z: -.1, n: 5}, {h: h * .92, w: 1.5, d: .7, z: 1.7, n: 5}, {h, w: .3, d: .3, z: 3, n: 4}], 10));
  for (let i = 0; i < N; i++) { const a = Math.PI + (i - 4) * .4, h = [9, 12, 14.6, 16.4, 0, 16.4, 14.6, 12, 9][i], q = G(); if (!h) continue; q.position.set(Math.sin(a) * R, .5, cz + Math.cos(a) * R); q.rotation.y = a + Math.PI; g.add(q); P(q, sl(h), i % 2 ? M() : DR()); P(q, cached('b3g' + h, () => box(.3, h * .5, .16)), p, 0, h * .42, .42, -.03); P(q, plate(3.8, 2.4, .9, 0, .5), AU()); }
  P(g, cached('b3w', () => merge(Array.from({length: 8}, (_, i) => { const a = Math.PI + (i - 3.5) * .4; return [plate(4.2, 1.1, 4.4, 0, .2), Math.sin(a) * (R + .1), 0, Math.cos(a) * (R + .1), 0, a]; }))), GR(), 0, .5, cz);
  // yoke: spine at the back, jib over the pad, hanging titan
  const sz = cz - R - .5; P(g, cached('b3m', () => rise([{h: 0, w: 4.2, d: 4.6, n: 5}, {h: 10, w: 2.8, d: 3, n: 5}, {h: 19, w: 2.4, d: 2.6, z: .8, n: 5}, {h: 23, w: .6, d: .8, z: -.6, n: 4}], 12)), GR(), 0, .5, sz); P(g, cached('b3mp', () => rise([{h: 5, w: 2.2, d: .5, z: 0}, {h: 12, w: 2.9, d: .7, z: -.1}, {h: 24.4, w: .3, d: .3, z: -1.9}], 10)), M(), 0, .5, sz - 1.9);
  const jl = pz - sz; P(g, cached('b3j', () => loft([{z: -3.4, w: 2.2, h: 1.6, y: .4, n: 4}, {z: 0, w: 2.8, h: 2.2, n: 4}, {z: jl, w: 2, h: 1.4, y: .5, n: 4}, {z: jl + 3.4, w: .5, h: .5, y: .2, n: 4}], 14)), M(), 0, 18.6, sz); strip(g, jl, 0, 19.95, sz + jl * .52, 0, AU(), .3); P(g, cached('b3jg', () => merge([-1, 1].map(s => [box(.12, .3, jl * .7), s * 1.24, 0, jl * .5]))), p, 0, 18.9, sz);
  const tt = G(); tt.position.set(0, 18.2, pz); g.add(tt); // titan frame
  P(tt, cached('b3cb', () => merge([-1, 1].map(s => [beam([s * .5, .6, 0], [s * 2, -3.6, 0], .16)]))), D()); P(tt, cached('b3y', () => box(5.6, .4, .5)), AU(), 0, -3.62);
  P(tt, cached('b3t', () => loft([{z: -7.4, w: 1.5, h: 1.3, n: 3}, {z: -6.4, w: 2.4, h: 1.8, n: 3}, {z: -4.4, w: 4.6, h: 2.5, n: 3}, {z: -3.5, w: 3.4, h: 1.9, n: 3}], 14).rotateX(-Math.PI / 2)), PRIM()); P(tt, cached('b3h', () => plate(1.1, 1.2, .9, 0, .25)), PRIM(), 0, -3.6, .7); P(tt, box(.8, .2, .1), GL(), 0, -3.1, 1.32);
  P(tt, cached('b3l', () => merge([-1, 1].flatMap(s => [[sph(.95, 8, 6), s * 2.9, -4.5, 0], [beam([s * 2.9, -4.6, 0], [s * 3.4, -7.4, .4], .6)], [beam([s * 3.4, -7.4, .4], [s * 3.2, -9.6, 1.6], .5)], [beam([s * .9, -7.2, 0], [s * 1.5, -10, .9], .7)], [beam([s * 1.5, -10, .9], [s * 1.5, -13.2, -.5], .5)], [plate(1.2, 2.2, .4, 0, .3), s * 1.5, -13.6, .2]]))), ME()); P(tt, octa(.5, 1.4), GL(), 0, -5.2, 1.35);
  mir(s => { tank(g, s * 13, .5, 6.2, 1.2, 4.6, p); tank(g, s * 13, .5, 9.2, 1.2, 3.8, p); });
  const a = arms(g, [[-7.8, .5, -1.6, 1.0, 1.7], [7.8, .5, -1.6, -1.0, 1.7], [-8.4, .5, 8.8, 2.1, 1.4], [8.4, .5, 8.8, -2.1, 1.4]], p);
  return done(g, F, exitAt(g, 0, .9, 9), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.4)); swing(a, t, .9); tt.rotation.y = Math.sin(t * .4) * .12; });
}

// IV: monolith gate. Two giant bent horns part around a doorway and hold a prism between their tips.
function bot4() {
  const F = 40, g = G(), p = pulse(VC.glow); baseT4(g, F, p);
  const zc = -9, dw = 21.6, dh = 13.8, L = 16, zf = zc + L / 2, pz = 8.4;
  P(g, gateG('b4', [[14.6, 0], [14.6, 11], [9, 16.8], [-9, 16.8], [-14.6, 11], [-14.6, 0]], dw, dh, L, .14), GR(), 0, .5, zc); bay(g, dw, dh, 9, 0, .5, zf, p, {frame: .8}); backDoor(g, dw, dh, 0, .5, zc - L / 2, p);
  P(g, cached('b4r', () => side([[-9, 0], [8.8, 0], [10.4, .9], [-3, 3.4], [-9, 1.6]], 15.6, .14)), M(), 0, 17.2, zc); P(g, cached('b4rg', () => merge([-4.6, 0, 4.6].map(x => [box(.4, .16, 9)]))), p, 0, 19.42, zc + 3.7, .185);
  mir(s => {
    const o = G(); o.position.set(s * 15.4, .5, -3.4); o.rotation.y = -s * Math.PI / 2; g.add(o); // local +z points to the middle
    P(o, cached('b4h', () => rise([{h: 0, w: 13, d: 6.6, n: 5}, {h: 8, w: 11.6, d: 5.6, z: -.5, n: 5}, {h: 17, w: 9, d: 4.4, z: -.3, n: 5}, {h: 25, w: 5.8, d: 3, z: 2, n: 5}, {h: 31, w: 2.8, d: 1.6, z: 6, n: 5}, {h: 34, w: .4, d: .4, z: 9.2, n: 4}], 16)), GR());
    P(o, cached('b4p', () => merge([[rise([{h: 1.4, w: 8.6, d: .8, z: -3.5, n: 5}, {h: 8, w: 8.6, d: .9, z: -3.45, n: 5}, {h: 12.4, w: 6.8, d: .7, z: -3.1, n: 5}], 12)], [rise([{h: 13.4, w: 7.4, d: .8, z: -2.85, n: 5}, {h: 18, w: 6.8, d: .9, z: -2.35, n: 5}, {h: 23, w: 4.6, d: .7, z: -.6, n: 5}], 12)], [rise([{h: 24, w: 4.4, d: .8, z: 0, n: 5}, {h: 28, w: 3, d: .8, z: 2.3, n: 5}, {h: 33, w: .5, d: .4, z: 7.2, n: 5}], 12)]])), M());
    P(o, cached('b4e' + s, () => { const q = [[-s * 6.55, .6, 0], [-s * 5.85, 8, -.5], [-s * 4.55, 17, -.3], [-s * 2.95, 25, 2], [-s * 1.4, 31, 6]], it = []; for (let i = 0; i < 4; i++) it.push([beam(q[i], q[i + 1], .55)]); return merge(it); }), AU());
    P(o, cached('b4g', () => merge([[0, 17.6, 1.95, .1], [0, 21.5, 2.55, .35], [0, 25, 3.7, .5]].map(([x, y, z, r]) => [box(2.4, 2.4, .3), x, y, z, r]))), p);
    P(g, cached('b4sp', () => side([[0, 0], [9, 0], [7.4, 1.4], [0, 4.4]], 1.2, .12)), GR(), s * 14.6, .5, 3.6); strip(g, 7.4, s * 14.6, 1.2, 8.6, 0, AU(), .3); tank(g, s * 17, .5, 13, 1.5, 5, p);
  });
  P(g, cyl(1.2, 2.6, 10, 6, 1), BEAM(), 0, 22.6 - 1, -3.4); // tractor beam under the prism
  const pr = G(); pr.position.set(0, 26, -3.4 + 0); g.add(pr); P(pr, octa(2.7, 10), GL()); const r1 = G(), r2 = G(); pr.add(r1, r2); P(r1, new THREE.TorusGeometry(4.4, .32, 5, 6), AU()); P(r2, new THREE.TorusGeometry(3.6, .24, 5, 6), M());
  hexPad(g, 0, .5, pz, 11, p); const a = arms(g, [[-12.6, .5, 16.6, 2.2, 1.6], [12.6, .5, 16.6, -2.2, 1.6]], p);
  return done(g, F, exitAt(g, 0, .9, pz), t => { setPulse(p, .6 + .4 * Math.sin(t * 2)); swing(a, t, .8); pr.position.y = 26 + Math.sin(t * .9) * .5; r1.rotation.set(t * .5, t * .3, 0); r2.rotation.set(-t * .4, t * .7, .6); });
}

// ================= AIRFIELD: always open in the middle, the aircraft take shape above the centre pad =================
export function airfield(t) { return [air1, air2, air3, air4][t - 1](); }
// control mast: leaning blade with a glazed cab and a turning antenna bar; returns the bar
function mast(g, x, y, z, h, s, lean, ry = 0) {
  const o = G(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o);
  P(o, cached(`am${h},${s},${lean}`, () => rise([{h: 0, w: 2 * s, d: 3.4 * s, n: 4}, {h: h * .4, w: 1.2 * s, d: 2.2 * s, z: lean * .15, n: 4}, {h: h * .78, w: .95 * s, d: 1.7 * s, z: lean * .7, n: 4}, {h, w: .5 * s, d: .8 * s, z: lean, n: 4}], 12)), GR());
  P(o, cached(`amb${h},${s},${lean}`, () => rise([{h: h * .06, w: .5 * s, d: 1.3 * s, z: -1.9 * s, n: 4}, {h: h * .42, w: .4 * s, d: 1.5 * s, z: lean * .15 - 1.4 * s, n: 4}, {h: h * 1.12, w: .12, d: .3, z: lean * .7 - 1.5 * s, n: 4}], 8)), M());
  cabin(o, 0, h * .78, lean * .72 + .2 * s, 3 * s, 2 * s, 3.4 * s);
  const b = G(); b.position.set(0, h * .78 + 2.15 * s, lean * .72 + .2 * s); o.add(b); P(b, cyl(.1 * s, .16 * s, 1 * s, 6), ME(), 0, .3 * s); P(b, cached(`ama${s}`, () => loft([{z: -2.4 * s, w: .12, h: .5 * s, n: 4}, {z: 0, w: .3 * s, h: .7 * s, n: 4}, {z: 2.4 * s, w: .12, h: .5 * s, n: 4}], 8)), AU(), 0, .95 * s); P(b, box(.1, .16 * s, 3.6 * s), GL(), .16 * s, .95 * s, 0);
  return b;
}

// I: roll-out field. A hexagonal mat, three folding wind fins and a small sensor cart.
function air1() {
  const F = 16, g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 4); baseT1(g, F);
  hexPad(g, 0, .42, .6, 5.4, p);
  [-1, 0, 1].forEach(i => { const o = G(), a = Math.PI + i * .62; o.position.set(Math.sin(a) * 6.5, .4, .6 + Math.cos(a) * 6.9); o.rotation.y = a; g.add(o); // folding fins: hinge, blade, stay
    P(o, cached('a1f', () => ext([[-1.9, 0], [1.9, 0], [1.5, 2.6], [.5, 3.6], [-1.5, 2.9]], .3, .08)), i ? M() : DR(), 0, .35, 0, .28); P(o, cached('a1h', () => cyl(.24, .24, 4.2, 8).rotateZ(Math.PI / 2)), AU(), 0, .3); P(o, cached('a1s', () => merge([-1, 1].map(s => [beam([s * 1.1, 0, -1.35], [s * 1, 2.2, .55], .14)]))), ME()); P(o, box(2.2, .16, .1), p, 0, 1.6, .2, .28); });
  const c = G(); c.position.set(-5.9, .32, 4.4); g.add(c); P(c, cached('a1c', () => loft([{z: -1.3, w: 1.6, h: 1, y: .7, n: 4, tt: .3}, {z: .4, w: 2, h: 1.4, y: .85, n: 4, tt: .3}, {z: 1.4, w: 1.4, h: .7, y: .6, n: 4, tt: .3}], 12)), M()); P(c, plate(1.3, .9, .3, 0, .2), VGL(), 0, 1.4, .3); P(c, cyl(.1, .16, 2.4, 6), GR(), 0, 2.4, -.7);
  const b = G(); b.position.set(-5.9, 3.95, 3.7); g.add(b); P(b, cached('a1b', () => loft([{z: -1.5, w: .1, h: .6, n: 4}, {z: 0, w: .22, h: .8, n: 4}, {z: 1.5, w: .1, h: .6, n: 4}], 8)), AU(), 0, .2); P(b, box(.1, .14, 2.2), GL(), .14, .2);
  tank(g, 6.4, .32, -2.6, .8, 2.4, p); tank(g, 6.4, .32, -.6, .8, 2.4, p);
  mir(s => glowLane(g, s * 3.6, .43, 6.2, 1.1, 3, lane)); P(g, cached('a1l', () => merge([-1, 1].map(s => [cyl(.09, .12, 1.4, 6), s * 6.2, .7, 6.2]))), AU(), 0, .4); P(g, cached('a1lg', () => merge([-1, 1].map(s => [sph(.22, 8, 6), s * 6.2, 1.5, 6.2]))), p, 0, .4);
  return done(g, F, exitAt(g, 0, .85, .6), t => { setPulse(p, .55 + .45 * Math.sin(t * 3)); lane.run(t, 4); b.rotation.y = t * 2; });
}

// II: delta deck. A swept flight deck on splayed legs, hangar mouth underneath, one leaning control mast.
function air2() {
  const F = 24, g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 6); baseT2(g, F, .16);
  const dy = 3.6, half = [[0, 11.4], [2.4, 10.6], [5, 2.6], [11.3, -5.4], [11.3, -7.6], [6.4, -6.8], [4.6, -8.6], [0, -8.6]], out = mx(half);
  P(g, cached('a2d', () => plan(out, .8, .14)), GR(), 0, dy - .8); P(g, cached('a2t', () => plan(out.map(([x, z]) => [x * .93, z * .93 - .1]), .1, .02)), PAD(), 0, dy - .02, 0, 0, 0, 0, false);
  P(g, cached('a2e', () => { const it = []; for (const s of [-1, 1]) for (let i = 1; i < 5; i++) it.push([beam([s * half[i - 1][0], 0, half[i - 1][1]], [s * half[i][0], 0, half[i][1]], .42)]); return merge(it); }), AU(), 0, dy - .15);
  hexPad(g, 0, dy + .02, -.6, 4.7, p); glowLane(g, 0, dy + .03, 6.9, 2.6, 5.4, lane);
  mir(s => { // winglets, legs, glow edges
    P(g, cached('a2w', () => side([[-7.8, 0], [-3.6, 0], [-7.2, 4.6], [-8.8, 4.6]], .4, .1)), M(), s * 10.6, dy - .3, 0, 0, 0, -s * .16);
    for (const [x, z, X, Z] of [[8.6, -5.6, 10.2, -8], [3.6, 5.2, 5.6, 7.6]]) { P(g, cached(`a2l${s},${x}`, () => beam([s * X, .3, Z], [s * x, dy - .5, z], .8)), M()); P(g, plate(1.9, 1.9, .5, 0, .4), AU(), s * X, .5, Z); }
    tank(g, s * 9.4, .5, 1.6, 1.1, 2.2, p); });
  // hangar under the deck, opening to the front; a lift door behind
  P(g, cached('a2h', () => ext(band([[5.4, 0], [5.4, 2.9], [-5.4, 2.9], [-5.4, 0]], [[3.9, 0], [3.9, 1.7], [3.1, 2.4], [-3.1, 2.4], [-3.9, 1.7], [-3.9, 0]]), 9, .08)), DR(), 0, .5, -3.4); P(g, cached('a2hb', () => box(7.9, 2.5, .3)), INNER(), 0, 1.7, -5.4); P(g, box(6, .06, 6), p, 0, .57, -2.2); P(g, box(8, 2.5, .3), GR(), 0, 1.7, -7.7);
  const b = mast(g, -8.2, .5, -9.6, 13.4, 1.05, 2.2, .5);
  P(g, cached('a2bd', () => ext([[-3.4, 0], [3.4, 0], [2.6, 2.6], [-2.6, 2.6]], .35, .1)), M(), 2.6, dy, -7.6, -.5); P(g, cached('a2bg', () => row(box(.3, 1.7, .1), 4, -1.8, 1.8, 'x')), p, 2.6, dy + 1.15, -8.0, -.5);
  tank(g, 5.6, .5, -10.4, 1, 3, p); tank(g, 8.2, .5, -10.4, 1, 3, p);
  return done(g, F, exitAt(g, 0, dy + .4, -.6), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.6)); lane.run(t, 6); b.rotation.y = t * 1.7; });
}

// III: hive wall. A stepped honeycomb of hangar cells behind the pad, two launch ramps that climb at the sides.
function air3() {
  const F = 32, g = G(), p = pulse(VC.glow), lane = phases(VC.glow, 6); baseT3(g, F, p);
  const r = 3.15, dx = r * Math.sqrt(3), wz = -10.4, hex = q => Array.from({length: 6}, (_, i) => [Math.sin(i * Math.PI / 3 ) * q, Math.cos(i * Math.PI / 3) * q]);
  const cells = [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-1.5, 1], [-.5, 1], [.5, 1], [1.5, 1], [-1, 2], [0, 2], [1, 2]].map(([i, j]) => [i * dx, .5 + r + j * r * 1.5]);
  const cg = (k, a, b, d) => cached('a3' + k, () => ext(band(hex(a).concat([hex(a)[0]]), hex(b).concat([hex(b)[0]])), d, .08));
  P(g, cached('a3w', () => merge(cells.map(([x, y], i) => [cg('c', r, r * .8, 7), x, y, -(i > 8 ? .9 : 0)]))), GR(), 0, 0, wz);
  P(g, cached('a3f', () => merge(cells.map(([x, y], i) => [cg('f', r * .93, r * .8, .5), x, y, 3.55 - (i > 8 ? .9 : 0)]))), M(), 0, 0, wz);
  P(g, cached('a3b', () => merge(cells.map(([x, y]) => [ext(hex(r * .82), .3, 0), x, y, -1.4]))), INNER(), 0, 0, wz); P(g, cached('a3r', () => merge(cells.map(([x, y]) => [cg('r', r * .815, r * .75, .16), x, y, 2.9]))), p, 0, 0, wz); P(g, cached('a3bk', () => merge(cells.map(([x, y]) => [ext(hex(r * .82), .3, 0), x, y, -2.9]))), DR(), 0, 0, wz);
  const nose = cached('a3n', () => merge([[loft([{z: -2.4, w: 1.5, h: 1.1}, {z: 0, w: 1.3, h: 1}, {z: 1.8, w: .7, h: .6}, {z: 3, w: .08, h: .08}], 10)], [plan([[0, 1], [1.8, -1.6], [1.8, -2.3], [-1.8, -2.3], [-1.8, -1.6]], .16, .04), 0, -.15, 0]])); // parked jets
  P(g, cached('a3js', () => merge([1, 3, 6, 8, 10].map(i => [nose, cells[i][0], cells[i][1] - .5, i > 8 ? 0 : .8]))), PRIM(), 0, 0, wz);
  P(g, cached('a3cr', () => merge([-1, 1].map(s => [beam([s * 1.45 * dx, 1.95, 3.4], [0, 1.95, 3.4], .5)]))), AU(), 0, 14.4, wz - .9);
  const b = mast(g, 0, 15.4, wz - 1, 8.6, .8, 0);
  hexPad(g, 0, .5, 2.4, 8.2, p, 8);
  mir(s => { const x = s * 12.4; // launch ramps
    P(g, cached('a3rm', () => side([[-6, 0], [13.4, 0], [13.4, 5.2], [9, 3.2], [-6, .5]], 4.2, .1)), GR(), x, .5, 0); const o = G(); o.position.set(x, 2.5, 1.5); o.rotation.x = -.178; g.add(o); glowLane(o, 0, 0, 0, 2.8, 14.6, lane); mir(q => strip(o, 14.8, q * 1.95, .1, 0, 0, AU(), .26));
    P(g, cached('a3k', () => side([[8, .4], [13.9, .4], [15, 8.2], [12.8, 5.6]], .5, .1)), M(), x + s * 2.2, .5, 0); P(g, cached('a3rg', () => row(box(.12, .5, 1.3), 4, 2, 11.5)), p, x + s * 2.13, 1.5, 0); });
  return done(g, F, exitAt(g, 0, .95, 2.4), t => { setPulse(p, .55 + .45 * Math.sin(t * 2.4)); lane.run(t, 7); b.rotation.y = t * 1.4; });
}

// IV: halo field. A great raised disc held by four horns, broken halo arcs turning around it, a tall bridge blade at the back.
function air4() {
  const F = 40, g = G(), p = pulse(VC.glow); baseT4(g, F, p, false);
  P(g, cached('a4d', () => facet([[0, 0], [8, 0], [10.5, 1.6], [15.8, 2.6], [16.2, 3.3], [15.4, 3.8], [0, 3.8]], 12)), GR(), 0, .5, 1); P(g, ringG(16.1, .28, 12), AU(), 0, 3.8, 1); P(g, cached('a4u', () => around(box(5, .5, .2), 12, 12.6, 0, 0, Math.PI * 2, .2)), p, 0, 2.55, 1);
  hexPad(g, 0, 4.27, 1, 14.6, p, 12); P(g, cached('a4c', () => merge(Array.from({length: 6}, (_, i) => { const a = i * Math.PI / 3; return [ext([[0, .9], [1.1, -.5], [1.1, -1], [0, .4], [-1.1, -1], [-1.1, -.5]], .06, 0).rotateX(Math.PI / 2), Math.sin(a) * 4, 0, Math.cos(a) * 4, 0, a]; }))), p, 0, 4.65, 1, 0, 0, 0, false);
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([s, q]) => { talon(g, s * 15, .5, 1 + q * 14 - (q > 0 ? 1.6 : 0), q > 0 ? 13 : 18, 3.4, -2.2, Math.atan2(-s, -q), q > 0 ? M() : DR(), {glow: p, d: 1.1, back: 1.1, tip2: GL()}); });
  const h1 = G(); h1.position.set(0, 10, 1); g.add(h1); const arc = (r, t, l) => new THREE.TorusGeometry(r, t, 5, 9, l).rotateX(Math.PI / 2); // three floating halo arcs
  P(h1, cached('a4h', () => merge([0, 1, 2].map(i => [arc(15.4, .55, 1.5), 0, 0, 0, 0, i * Math.PI * 2 / 3]))), M()); P(h1, cached('a4hg', () => merge([0, 1, 2].map(i => [arc(14.75, .16, 1.5), 0, 0, 0, 0, i * Math.PI * 2 / 3]))), p);
  P(h1, cached('a4hn', () => merge([0, 1, 2].flatMap(i => [0, 1.5].map(e => { const a = e - i * Math.PI * 2 / 3; return [octa(1, 3.2), Math.cos(a) * 15.4, .3, Math.sin(a) * 15.4]; })))), AU());
  // bridge blade
  P(g, cached('a4m', () => rise([{h: 0, w: 8, d: 4.4, n: 5}, {h: 8, w: 5, d: 3.6, z: -.2, n: 5}, {h: 20, w: 3.4, d: 2.8, z: .6, n: 5}, {h: 27, w: 1, d: 1, z: 2, n: 4}], 14)), GR(), 0, .5, -16.9); mir(s => P(g, cached('a4mw' + s, () => ext([[s * .6, 8], [s * 7.6, 19], [s * 5.6, 19.2], [s * .6, 15]], .5, .1)), M(), 0, .5, -17)); P(g, cached('a4mf', () => rise([{h: 6, w: 1.2, d: .6}, {h: 20, w: 1.1, d: .6, z: .7}, {h: 31, w: .15, d: .15, z: 2.6}], 8)), AU(), 0, .5, -18.4);
  cabin(g, 0, 19.6, -15.6, 9, 3, 4.6); P(g, cached('a4ml', () => merge([0, 1, 2, 3].map(i => [box(2.4 - i * .3, .3, .2), 0, 6 + i * 2.6, 1.78 - i * .02]))), p, 0, .5, -16.9);
  const b = G(); b.position.set(0, 23, -15.6); g.add(b); P(b, cyl(.2, .3, 1.8, 6), ME(), 0, .5); P(b, cached('a4a', () => loft([{z: -4.4, w: .15, h: 1, n: 4}, {z: 0, w: .5, h: 1.4, n: 4}, {z: 4.4, w: .15, h: 1, n: 4}], 8)), AU(), 0, 1.9); P(b, box(.14, .24, 7), GL(), .28, 1.9);
  // ramp to the front
  P(g, cached('a4r', () => side([[14, 0], [18.6, 0], [18.6, .3], [15.4, 3.75], [14, 3.75]], 9, .1)), GR(), 0, .5, 0); mir(s => P(g, cached('a4rs', () => beam([0, 3.9, 15.6], [0, .5, 18.6], .34)), AU(), s * 4.4, .5, 0));
  return done(g, F, exitAt(g, 0, 4.7, 1), t => { setPulse(p, .6 + .4 * Math.sin(t * 2)); h1.rotation.y = t * .25; h1.position.y = 10 + Math.sin(t * .7) * .5; b.rotation.y = t * 1.2; });
}
