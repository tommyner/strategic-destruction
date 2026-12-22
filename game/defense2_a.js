// Aegis Union ROUND 3 defences and sensors (gatling tower ... apex turret). Shared helpers are reused by defense2_v.js.
// Conventions: faces +z, y up, ground (or waterline) at y = 0. Negative barrel.rotation.x raises the gun.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel, outlineGeo, outlineMat} from './lib.js';
import {C, V3, vloft, mz, halfDome, clamp01, ease, rbox, footing, octPad, rod, dish, curvedBar, noseGeo, pingRing} from './defense_a.js';

const M = () => toon(C.main), L = () => toon(C.light), D = () => toon(C.dark), ME = () => toon(C.metal), W = () => toon(C.white);
const CO = () => toon(C.con), CO2 = () => toon(C.con2), NV = () => toon(C.navy), HZ = () => toon(C.haz), GL = () => glow(C.glow), RED = () => glow(0xff4a3a);
const PI = Math.PI, H = PI / 2, OCT = PI / 8;

// ---------- shared helpers ----------
export const blink = (m, t, rate = 2, ph = 0) => m.scale.setScalar(Math.sin(t * rate + ph) > 0 ? 1 : .35);
// prism: outline of [z, y] points extruded along x (crisp edges, flat ends: tiles without a seam)
export function xprism(pts, len) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
  return new THREE.ExtrudeGeometry(s, {depth: len, bevelEnabled: false}).translate(0, 0, -len / 2).rotateY(H);
}
// wall course: a prism whose outline shell is open at both ends, so neighbouring tiles show no black joint
export function course(par, pts, len, mat) {
  const geo = xprism(pts, len), p = geo.getAttribute('position'), keep = [];
  for (let i = 0; i < p.count; i += 3) if (Math.abs(p.getX(i) - p.getX(i + 1)) + Math.abs(p.getX(i) - p.getX(i + 2)) > 1e-4) for (let j = i; j < i + 3; j++) keep.push(p.getX(j), p.getY(j), p.getZ(j));
  const open = new THREE.BufferGeometry(); open.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  const m = P(par, geo, mat, 0, 0, 0, 0, 0, 0, false); if (!mat.isMeshBasicMaterial) m.add(new THREE.Mesh(outlineGeo(open), outlineMat)); return m;
}
// hollow collar with a rectangular section
export const collar = (ri, ro, h, seg = 32) => lathe([[ri, 0], [ro, 0], [ro, h], [ri, h], [ri, 0]], seg);
// square lattice mast between y0 and y1
export function lattice(par, x, z, w0, w1, y0, y1, lv, mat, mat2, r = .14) {
  const at = (i, k) => { const w = (w0 + (w1 - w0) * k) / 2, s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; return V3(x + s[0] * w, y0 + (y1 - y0) * k, z + s[1] * w); };
  for (let i = 0; i < 4; i++) rod(par, at(i, 0), at(i, 1), r, mat);
  for (let l = 1; l <= lv; l++) for (let i = 0; i < 4; i++) {
    rod(par, at(i, l / lv), at((i + 1) % 4, l / lv), r * .55, mat2, 6);
    rod(par, at((i + l) % 2 ? i : (i + 1) % 4, (l - 1) / lv), at((i + l) % 2 ? (i + 1) % 4 : i, l / lv), r * .5, mat2, 6);
  }
}
// idle sweep used by every gun
export const idle = (tur, bar, sp, amp, el, ea, extra) => t => { tur.rotation.y = Math.sin(t * sp) * amp; bar.rotation.x = el + Math.sin(t * sp * 1.7) * ea; extra?.(t); };
const lamp = (par, x, y, z, h = .7) => { P(par, cyl(.09, .13, h, 8), ME(), x, y + h / 2, z); return P(par, sph(.19, 10, 8), RED(), x, y + h + .08, z); };
const hatch = (par, x, y, z, s = 1) => P(par, lathe([[0, 0], [.5, 0], [.52, .25], [.36, .45], [0, .48]], 16), L(), x, y, z).scale.setScalar(s);

// ---------- SHORT RANGE ----------
export function gatling_tower() {
  const g = G();
  P(g, footing(4, 4, .8, .3), CO()); P(g, footing(4.08, 4.08, .25, 0), CO2());
  P(g, vloft([{z: 0, w: 2.7, h: 2.7, n: 4}, {z: 3.6, w: 2.1, h: 2.1, n: 4}]), CO(), 0, .75);
  P(g, vloft([{z: 0, w: 2.5, h: 2.5, n: 4}, {z: .4, w: 2.44, h: 2.44, n: 4}]), M(), 0, 2.9);
  for (const s of [-1, 1]) { P(g, rbox(.5, .16, .1, 4, .03), GL(), 0, 2.2, s * 1.2); P(g, vloft([{z: 0, w: .45, h: .5, n: 4}, {z: 2.6, w: .3, h: .2, n: 4}]), CO2(), s * 1.3, .75, 0); }
  P(g, lathe([[0, 0], [1.05, 0], [1.6, .35], [1.6, .6], [0, .6]], 24), L(), 0, 4.2);
  const tur = G(); tur.position.y = 4.8; g.add(tur);
  P(tur, cyl(1.2, 1.3, .25, 24), ME(), 0, .12);
  P(tur, loft([{z: -1.5, w: 1.4, h: .8, y: .8, n: 3}, {z: -1.2, w: 2.0, h: 1.15, y: .85, n: 3}, {z: .5, w: 2.0, h: 1.15, y: .85, n: 3}, {z: 1.0, w: 1.5, h: .8, y: .8, n: 3}]), M());
  P(tur, loft([{z: -1.2, w: 1.7, h: .16, y: 1.42, n: 5}, {z: .4, w: 1.7, h: .16, y: 1.42, n: 5}]), L());
  for (const s of [-1, 1]) { P(tur, cyl(.52, .52, .42, 20), L(), s * 1.15, .8, -.35, 0, 0, H); P(tur, cyl(.2, .2, .46, 12), D(), s * 1.15, .8, -.35, 0, 0, H); }
  P(tur, rbox(.5, .32, .4, 4, .06), D(), -.5, 1.62, .1); P(tur, sph(.1, 10, 8), GL(), -.5, 1.62, .32);
  P(tur, cyl(.03, .03, 1.2, 6), D(), .6, 2.0, -.9);
  const bar = G(); bar.position.set(0, .82, .75); tur.add(bar);
  P(bar, cyl(.46, .46, .8, 20), ME(), 0, 0, .3, H);
  const spin = G(); spin.position.z = .65; bar.add(spin);
  const bg = barrel(.085, 2.0, 8);
  for (let i = 0; i < 6; i++) { const a = i * PI / 3; P(spin, bg, D(), Math.cos(a) * .27, Math.sin(a) * .27, 0); }
  for (const z of [.7, 1.75]) P(spin, cyl(.4, .4, .14, 20), L(), 0, 0, z, H);
  g.userData = {muzzle: mz(bar, 0, 0, 2.75), turret: tur, barrel: bar, footprint: [4, 4],
    anim: idle(tur, bar, .9, 1, -.04, .1, t => { spin.rotation.z = t * 11; })};
  return g;
}

// Tiles every 4 units along x. The cross buttress reaches z = +-2, so a segment turned by 90 degrees closes corners too.
export function wall_segment() {
  const g = G();
  course(g, [[-1.15, 0], [1.15, 0], [1.15, .8], [.7, 1.25], [.62, 2.95], [-.62, 2.95], [-.7, 1.25], [-1.15, .8]], 4, CO());
  course(g, [[-.8, 2.8], [.8, 2.8], [.8, 3.1], [.6, 3.3], [-.6, 3.3], [-.8, 3.1]], 3.99, M());
  course(g, [[-.74, 1.75], [.74, 1.75], [.72, 2.3], [-.72, 2.3]], 3.98, L());
  P(g, xprism([[-2, 0], [2, 0], [2, 1.5], [1.75, 1.85], [.95, 2.7], [.95, 3.42], [-.95, 3.42], [-.95, 2.7], [-1.75, 1.85], [-2, 1.5]], 1.2), CO2());
  P(g, xprism([[-1.0, 3.3], [1.0, 3.3], [1.0, 3.5], [.8, 3.66], [-.8, 3.66], [-1.0, 3.5]], 1.36), M());
  for (const s of [-1, 1]) P(g, rbox(.6, .16, .1, 4, .03), GL(), 0, 3.08, s * .97);
  P(g, cyl(.24, .28, .16, 12), D(), 0, 3.7);
  g.userData = {footprint: [4, 4], tile: 4};
  return g;
}

// ---------- ULTIMATE WEAPON ----------
export function doomsday_silo() {
  const g = G();
  P(g, footing(24, 24, 1.2, .5, 7), CO2()); P(g, footing(24.12, 24.12, .4, 0, 7), D());
  P(g, footing(17, 17, 1.3, .7, 8), CO(), 0, 1.15);
  // shaft: dark mouth, ring lights, armoured collar
  P(g, cyl(5.2, 5.2, .06, 40), D(), 0, 2.48);
  P(g, collar(5.2, 6.1, .5, 40), M(), 0, 2.4); P(g, collar(5.0, 5.2, .2, 40), GL(), 0, 2.46);
  // door rails across the whole base
  for (const s of [-1, 1]) {
    P(g, rbox(23.4, .5, .7, 5, .08), ME(), 0, 2.75, s * 6.9);
    for (const x of [-1, 1]) { P(g, rbox(3.2, 1.4, 1.5, 4, .12), CO2(), x * 9.9, 1.85, s * 6.9); P(g, rbox(.6, 1.2, 1.4, 4, .1), HZ(), x * 11.6, 3.0, s * 6.9); }
  }
  // two sliding blast doors
  const doors = [];
  for (const s of [-1, 1]) {
    const d = G(); d.position.y = 3.0; g.add(d);
    P(d, rbox(6.0, 1.3, 14.6, 7, .14), L(), s * 3.0, .7, 0);
    P(d, rbox(3.5, .4, 11.6, 6, .1), M(), s * 3.6, 1.45, 0);
    P(d, rbox(.9, 1.34, 14.2, 7, .08), HZ(), s * .5, .71, 0);
    for (let j = -4; j <= 4; j++) P(d, rbox(.3, 1.38, .8, 6, .04), D(), s * .5, .71, j * 1.55, 0, s * .6);
    for (const z of [-4.2, 0, 4.2]) { P(d, cyl(.75, .85, .35, 20), ME(), s * 3.6, 1.78, z); P(d, cyl(.3, .3, .2, 12), D(), s * 3.6, 2.0, z); }
    for (const z of [-6.9, 6.9]) for (const x of [1.2, 4.8]) P(d, cyl(.3, .3, .5, 12), D(), s * x, 0, z, H);
    doors.push([d, s]);
  }
  // gantry towers with swing-in service arms
  const arms = [];
  for (const s of [-1, 1]) {
    lattice(g, 0, s * 10.1, 2.6, 2.0, 1.1, 21, 5, M(), L(), .17);
    P(g, rbox(3.6, .5, 3.0, 5, .1), CO2(), 0, 1.35, s * 10.1);
    P(g, rbox(2.6, 1.4, 2.4, 4, .15), L(), 0, 21.5, s * 10.1); P(g, rbox(2.64, .3, 2.44, 5, .05), M(), 0, 21.9, s * 10.1);
    P(g, cyl(.05, .08, 3, 6), D(), 0, 23.6, s * 10.1);
    for (const y of [8.6, 16.4]) {
      const a = G(); a.position.set(s * .9, y, s * 9.0); g.add(a);
      P(a, cyl(.34, .34, 1.1, 12), ME());
      P(a, rbox(.8, .55, 5.4, 4, .1), HZ(), 0, 0, -s * 2.7); P(a, rbox(1.7, .7, .6, 4, .1), D(), 0, 0, -s * 5.5);
      arms.push([a, s]);
    }
  }
  // corner services: fuel spheres, control bunker, vents, warning masts
  for (const x of [-1, 1]) { P(g, cyl(1.25, 1.4, .8, 20), CO2(), x * 8.9, 1.5, -10); P(g, sph(1.45, 22, 16), W(), x * 8.9, 2.9, -10); P(g, tor(1.46, .1, 28), M(), x * 8.9, 2.9, -10, H); rod(g, V3(x * 7.7, 2.2, -10), V3(x * 1.6, 1.7, -10), .16, ME()); }
  P(g, rbox(4.2, 2.0, 2.6, 4, .2), L(), -8.8, 2.1, 10); P(g, rbox(4.3, .4, 2.7, 5, .08), M(), -8.8, 3.1, 10); P(g, rbox(2.8, .4, .1, 4, .04), GL(), -8.8, 2.4, 11.3);
  P(g, rbox(3.6, 1.4, 2.4, 4, .15), CO2(), 8.8, 1.8, 10); for (let i = 0; i < 3; i++) P(g, cyl(.42, .42, .4, 16), D(), 7.7 + i * 1.1, 2.6, 10);
  const lamps = []; for (const [x, z] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) { P(g, cyl(.14, .22, 3.2, 8), ME(), x * .98, 2.7, z * .98); lamps.push(P(g, sph(.36, 12, 8), RED(), x * .98, 4.5, z * .98)); }
  for (const s of [-1, 1]) lamps.push(P(g, sph(.3, 12, 8), RED(), 0, 25.2, s * 10.1));
  // the missile: three stages, four boosters
  const mis = G(); g.add(mis);
  P(mis, lathe([[0, 0], [2.3, 0], [2.3, 9.6], [2.0, 10.2], [2.0, 14.4], [1.75, 15.2], [1.75, 16.4], [1.5, 18.2], [.95, 19.8], [.35, 20.8], [0, 21]], 32), W());
  for (const [y, r, h] of [[8.6, 2.33, .7], [2.0, 2.33, .5]]) P(mis, cyl(r, r, h, 32), M(), 0, y);
  P(mis, cyl(2.03, 2.03, .5, 32), HZ(), 0, 13.7); P(mis, cyl(1.79, 1.79, .5, 32), D(), 0, 15.9);
  P(mis, lathe([[1.53, 18.0], [.98, 19.8], [.38, 20.84], [0, 21.06]], 32), toon(C.red));
  P(mis, cyl(1.5, 2.0, .8, 24), D(), 0, -.35);
  const bg = lathe([[0, 0], [.85, 0], [.85, 6.6], [.55, 7.8], [0, 8.4]], 20), fg = wing([[.6, 0], [2.0, -.3], [2.0, -1.6], [.6, -3.0]], .2).rotateX(H);
  for (let i = 0; i < 4; i++) { const b = G(); b.rotation.y = i * H + PI / 4; b.position.y = .2; mis.add(b); P(b, bg, L(), 2.7); P(b, cyl(.88, .88, .5, 20), M(), 2.7, 5.6); P(b, cyl(.5, .8, .5, 16), D(), 2.7, -.2); P(b, fg, M(), 2.6, 3.0); }
  const top = 3.2, rest = top - 22;
  const openDoors = k => {
    const kd = ease(k / .4), km = ease((k - .35) / .5), ka = ease((k - .85) / .15);
    for (const [d, s] of doors) d.position.x = s * 5.75 * kd;
    for (const [a, s] of arms) a.rotation.y = s * H * .95 * (1 - ka);
    mis.visible = km > .001; mis.position.y = mis.visible ? rest + (top - rest) * km : top; // hidden missile parks inside the bounds
  };
  openDoors(0);
  const u = g.userData = {muzzle: mz(g, 0, 24, 0), missile: mis, openDoors, footprint: [24, 24], demo: false,
    anim: t => { if (u.demo) openDoors(clamp01((.5 - .5 * Math.cos(t * .4)) * 1.6 - .3)); lamps.forEach((b, i) => blink(b, t, 5, i * 1.5)); }};
  return g;
}

// ---------- LONG GUNS ----------
export function rail_artillery() {
  const g = G();
  P(g, octPad(6, .6), CO2(), 0, 0, 0, 0, OCT);
  P(g, lathe([[0, 0], [5, 0], [5, .7], [4.4, 1.3], [0, 1.3]], 8), CO(), 0, .5, 0, 0, OCT);
  P(g, collar(4.7, 5.05, .3, 8), M(), 0, .75, 0, 0, OCT);
  const tur = G(); tur.position.y = 1.8; g.add(tur);
  P(tur, cyl(3.2, 3.4, .4, 36), ME(), 0, .2);
  P(tur, loft([{z: -4.2, w: 3.6, h: .9, y: .85, n: 4}, {z: -3.8, w: 4.6, h: 1.1, y: .9, n: 4}, {z: 2.2, w: 4.6, h: 1.1, y: .9, n: 4}, {z: 3.0, w: 3.4, h: .8, y: .8, n: 4}]), M());
  // side cheeks carry the trunnion
  for (const s of [-1, 1]) {
    P(tur, loft([{z: -2.4, w: .8, h: 2.0, y: 2.2, n: 4}, {z: -1.9, w: 1, h: 3.0, y: 2.6, n: 4}, {z: .9, w: 1, h: 3.0, y: 2.6, n: 4}, {z: 1.9, w: .8, h: 1.8, y: 2.1, n: 4}]), M(), s * 1.9);
    P(tur, cyl(.7, .7, .3, 20), L(), s * 2.5, 3.3, -.4, 0, 0, H); P(tur, cyl(.3, .3, .4, 12), D(), s * 2.5, 3.3, -.4, 0, 0, H);
    for (let i = 0; i < 3; i++) { P(tur, cyl(.42, .42, 1.6, 16), L(), s * 2.6, 1.7, -3.2 + i * 1.0); P(tur, cyl(.45, .45, .16, 16), GL(), s * 2.6, 2.0, -3.2 + i * 1.0); }
  }
  hatch(tur, 1.9, 4.05, -1.2, .9);
  const bar = G(); bar.position.set(0, 3.3, -.4); tur.add(bar);
  P(bar, cyl(.5, .5, 3.4, 16), ME(), 0, 0, 0, 0, 0, H);
  P(bar, rbox(2.3, 2.2, 4.6, 4, .2), L(), 0, 0, -.6); P(bar, rbox(1.5, 1.5, .5, 4, .1), D(), 0, 0, -3.0);
  for (const s of [-1, 1]) P(bar, loft([{z: 1.4, w: 1.1, h: .62, n: 4}, {z: 15.6, w: .9, h: .5, n: 4}, {z: 16.4, w: .6, h: .3, n: 4}]), D(), 0, s * .5);
  P(bar, barrel(.16, 14.6, 10), GL(), 0, 0, 1.4);
  for (let i = 0; i < 6; i++) P(bar, rbox(1.5, 1.85 - i * .05, .7, 4, .1), i % 2 ? L() : M(), 0, 0, 3.0 + i * 2.35);
  P(bar, loft([{z: 1.6, w: .5, h: .5, y: 1.05, n: 3}, {z: 9.6, w: .3, h: .3, y: 1.05, n: 3}]), ME());
  bar.rotation.x = -.14;
  g.userData = {muzzle: mz(bar, 0, 0, 16.6), turret: tur, barrel: bar, footprint: [12, 12], anim: idle(tur, bar, .35, .5, -.14, .05)};
  return g;
}

export function rapid_howitzer() {
  const g = G();
  P(g, octPad(6, .8), CO2(), 0, 0, 0, 0, OCT);
  P(g, lathe([[0, 0], [5.1, 0], [5.1, .7], [4.7, 1.2], [0, 1.2]], 36), CO(), 0, .7); P(g, collar(4.8, 5.15, .3, 36), M(), 0, .95);
  for (let i = 0; i < 4; i++) { const a = i * H + PI / 4; P(g, rbox(1.4, .8, 1.0, 4, .1), CO2(), Math.sin(a) * 5.0, 1.1, Math.cos(a) * 5.0, 0, a); }
  const tur = G(); tur.position.y = 1.9; g.add(tur);
  P(tur, cyl(3.7, 3.9, .4, 36), ME(), 0, .2);
  P(tur, rbox(5.6, .9, 7.0, 4, .15), M(), 0, .8, -.4);
  for (const s of [-1, 1]) {
    P(tur, vloft([{z: 0, w: .9, h: 4.4, n: 4}, {z: 2.6, w: .85, h: 2.8, n: 4}, {z: 3.9, w: .7, h: 1.6, n: 4}]), M(), s * 2.3, 1.0, 0);
    P(tur, cyl(.8, .8, .3, 20), L(), s * 2.82, 4.1, 0, 0, 0, H); P(tur, cyl(.34, .34, .4, 12), D(), s * 2.82, 4.1, 0, 0, 0, H);
  }
  // rear magazine with feed drum
  P(tur, rbox(4.4, 2.2, 1.6, 4, .2), L(), 0, 2.2, -3.4); P(tur, rbox(4.46, .4, 1.66, 5, .06), M(), 0, 3.0, -3.4);
  for (let i = -1; i <= 1; i++) P(tur, rbox(.9, .5, .1, 4, .04), D(), i * 1.3, 2.0, -4.22);
  hatch(tur, -1.2, 3.25, -3.4); P(tur, cyl(.04, .04, 2.2, 6), D(), 1.6, 4.3, -3.6);
  const bar = G(); bar.position.set(0, 4.1, 0); tur.add(bar);
  P(bar, cyl(.55, .55, 4.0, 16), ME(), 0, 0, 0, 0, 0, H);
  P(bar, cyl(1.72, 1.72, 2.6, 32), L(), 0, 0, .2, H); P(bar, cyl(1.78, 1.78, .4, 32), M(), 0, 0, 1.1, H); P(bar, lathe([[0, 0], [1.6, 0], [1.2, .5], [0, .6]], 28), D(), 0, 0, -1.1, -H);
  const spin = G(); spin.position.z = 1.4; bar.add(spin);
  const bg = barrel(.36, 7.0, 14), mg = barrel(.46, .7, 14), ug = cyl(.27, .27, .04, 12).rotateX(H), muzzles = [];
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3, x = Math.cos(a) * 1.08, y = Math.sin(a) * 1.08;
    P(spin, bg, ME(), x, y, 0); P(spin, mg, D(), x, y, 6.6); P(spin, ug, D(), x, y, 7.32); muzzles.push(mz(bar, x, y, 8.8));
  }
  P(spin, barrel(.4, 5.9, 12), D()); for (const z of [2.2, 5.0]) P(spin, cyl(1.6, 1.6, .3, 32), M(), 0, 0, z, H);
  bar.rotation.x = -.62;
  g.userData = {muzzle: muzzles[1], muzzles, turret: tur, barrel: bar, spin, footprint: [12, 12], anim: idle(tur, bar, .4, .5, -.62, .06, t => { spin.rotation.z = Math.floor(t * 1.5) * PI / 3 + ease(((t * 1.5) % 1) * 2) * PI / 3; })};
  return g;
}

export function continental_cannon() {
  const g = G();
  P(g, octPad(11, .9), CO2(), 0, 0, 0, 0, OCT);
  P(g, lathe([[0, 0], [10, 0], [10, 1.0], [9.4, 1.6], [0, 1.6]], 40), CO(), 0, .7); P(g, collar(9.7, 10.06, .35, 40), M(), 0, 1.0);
  P(g, collar(7.9, 8.5, .3, 48), ME(), 0, 2.25); P(g, collar(5.0, 5.2, .1, 40), GL(), 0, 2.28);
  const wl = []; for (let i = 0; i < 4; i++) { const a = i * H + PI / 4; wl.push(lamp(g, Math.sin(a) * 9.0, 2.2, Math.cos(a) * 9.0, 1)); }
  const tur = G(); tur.position.y = 2.5; g.add(tur);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + OCT, x = Math.sin(a) * 8.2, z = Math.cos(a) * 8.2; P(tur, rbox(1.9, .9, 1.2, 4, .1), D(), x, .62, z, 0, a); for (const s of [-.5, .5]) P(tur, cyl(.4, .4, .5, 14), ME(), x + Math.cos(a) * s, .42, z - Math.sin(a) * s, 0, a, H); }
  P(tur, lathe([[0, 0], [8.6, 0], [8.6, .7], [8.2, 1.0], [0, 1.0]], 40), M(), 0, .9); P(tur, collar(8.3, 8.68, .25, 40), L(), 0, 1.1);
  // trunnion towers
  for (const s of [-1, 1]) {
    P(tur, vloft([{z: 0, w: 2.0, h: 9.0, n: 4}, {z: 3.4, w: 1.9, h: 6.4, n: 4}, {z: 7.0, w: 1.7, h: 3.6, n: 4}, {z: 8.2, w: 1.3, h: 2.4, n: 4}]), M(), s * 3.9, 1.8, 0);
    P(tur, vloft([{z: 0, w: .4, h: 5.6, n: 4}, {z: 4.6, w: .4, h: 3.4, n: 4}]), L(), s * 4.95, 2.4, 0);
    P(tur, cyl(1.5, 1.5, .5, 28), L(), s * 4.85, 8.2, 0, 0, 0, H); P(tur, cyl(.7, .7, .7, 18), D(), s * 4.9, 8.2, 0, 0, 0, H);
    // powder houses and engine decks beside the breech pit
    P(tur, rbox(2.6, 2.4, 3.2, 4, .2), L(), s * 5.0, 3.0, -5.6 + .4); P(tur, rbox(2.66, .4, 3.26, 5, .06), M(), s * 5.0, 4.0, -5.2); P(tur, rbox(.1, .4, 2.0, 4, .03), GL(), s * 6.32, 3.1, -5.2);
  }
  P(tur, rbox(4.4, 1.8, 2.6, 4, .2), L(), 0, 2.6, 5.8); P(tur, rbox(3.0, .5, .12, 4, .04), GL(), 0, 2.9, 7.12);
  // loading crane on the right rear
  const crane = G(); crane.position.set(5.0, 4.2, -5.2); tur.add(crane);
  P(crane, cyl(.6, .75, .6, 16), ME(), 0, .2); P(crane, vloft([{z: 0, w: .9, h: .9, n: 4}, {z: 7.6, w: .6, h: .6, n: 4}]), HZ(), 0, .4); P(crane, rbox(1.2, 1.2, 1.4, 4, .12), D(), 0, 1.6, .7);
  P(crane, rbox(.55, .6, 6.6, 4, .08), HZ(), 0, 8.0, -1.7); P(crane, rbox(1.0, .9, 1.0, 4, .1), D(), 0, 8.0, 1.5); rod(crane, V3(0, 9.6, 0), V3(0, 8.2, -4.6), .06, D(), 6); P(crane, vloft([{z: 0, w: .5, h: .5, n: 4}, {z: 1.7, w: .2, h: .2, n: 4}]), HZ(), 0, 7.95);
  P(crane, cyl(.05, .05, 2.4, 6), D(), 0, 6.6, -4.6); const shell = P(crane, lathe([[0, 0], [.55, 0], [.55, 1.5], [.3, 2.3], [0, 2.6]], 16), toon(0xc9a24a), 0, 2.9, -4.6);
  // gun: breech, recoil cradle and a 45-unit built-up barrel (z -8 .. 37)
  const bar = G(); bar.position.set(0, 8.2, 0); tur.add(bar);
  P(bar, cyl(1.1, 1.1, 5.8, 20), ME(), 0, 0, 0, 0, 0, H);
  P(bar, loft([{z: -4.2, w: 3.6, h: 3.4, n: 4}, {z: -3.6, w: 4.0, h: 3.8, n: 4}, {z: 5.2, w: 4.0, h: 3.8, n: 4}, {z: 7.0, w: 3.2, h: 3.0, n: 4}]), M());
  P(bar, loft([{z: -3.0, w: 3.0, h: .4, y: 1.95, n: 5}, {z: 4.8, w: 3.0, h: .4, y: 1.95, n: 5}]), L());
  const gun = G(); bar.add(gun);
  P(gun, lathe([[0, -8], [1.1, -8], [1.5, -7.5], [1.5, -4], [1.35, -4], [1.35, 13], [1.12, 14], [1.12, 24], [.92, 25], [.92, 35.6], [0, 35.6]], 28).rotateX(H), ME());
  P(gun, rbox(2.2, 2.2, 1.4, 4, .2), D(), 0, 0, -7.6); P(gun, cyl(.55, .55, .5, 16), HZ(), 0, 0, -8.4, H);
  for (const [z, r] of [[9, 1.6], [13.4, 1.55], [18.6, 1.36], [24.4, 1.3], [30, 1.12]]) P(gun, cyl(r, r, .8, 28), z === 18.6 ? L() : D(), 0, 0, z, H);
  P(gun, lathe([[.6, 0], [1.25, 0], [1.4, .5], [1.4, 2.2], [1.15, 2.6], [.6, 2.6], [.6, 0]], 24).rotateX(H), M(), 0, 0, 34.4); for (const z of [35.2, 36.1]) P(gun, cyl(1.43, 1.43, .3, 24), D(), 0, 0, z, H);
  // stiffening truss over the barrel, recoil cylinders below and beside
  P(gun, barrel(.16, 22.2, 8), M(), 0, 3.2, 8.4); for (let i = 0; i < 6; i++) { const z = 8.6 + i * 4.36; rod(gun, V3(0, 1.0, z), V3(0, 3.2, z), .13, M()); if (i < 5) rod(gun, V3(0, 3.2, z), V3(0, 1.0, z + 4.36), .09, L(), 6); }
  rod(gun, V3(0, 3.2, 30.4), V3(0, .8, 33.6), .13, M());
  for (const s of [-1, 1]) { P(bar, barrel(.42, 8.4, 14), L(), s * 1.5, -1.5, 3.4); P(bar, barrel(.24, 3.0, 10), D(), s * 1.5, -1.5, 11.4); P(gun, rbox(1.0, 2.2, .5, 4, .08), D(), s * 1.35, -1.1, 14.2); }
  bar.rotation.x = -.42;
  g.userData = {muzzle: mz(bar, 0, 0, 37.2), turret: tur, barrel: bar, gun, footprint: [20, 20],
    anim: idle(tur, bar, .22, .4, -.42, .03, t => {
      const k = (t * .16) % 1; gun.position.z = k < .02 ? -2.6 * (k / .02) : -2.6 * (1 - ease((k - .02) / .25)); // recoil and slow run-out
      crane.rotation.y = -.5 + .55 * Math.sin(t * .5); shell.position.y = 2.9 + .5 * Math.sin(t * .7); wl.forEach((b, i) => blink(b, t, 4, i));
    })};
  crane.rotation.y = -.5;
  return g;
}

// ---------- MID RANGE / AREA ----------
export function laser_turret() {
  const g = G();
  P(g, octPad(3, 1.0), CO(), 0, 0, 0, 0, OCT); P(g, collar(2.75, 3.04, .28, 8), M(), 0, .14, 0, 0, OCT);
  for (const s of [-1, 1]) P(g, rbox(.7, .7, 1.4, 4, .08), CO2(), s * 2.3, 1.0, 0);
  P(g, lathe([[0, 0], [1.8, 0], [1.4, 1.2], [1.4, 1.5], [0, 1.5]], 28), L(), 0, .95);
  const tur = G(); tur.position.y = 2.45; g.add(tur);
  P(tur, cyl(1.5, 1.6, .3, 28), ME(), 0, .15);
  P(tur, loft([{z: -2.3, w: 1.8, h: 1.2, y: 1.1, n: 2.6}, {z: -1.7, w: 2.7, h: 1.8, y: 1.15, n: 2.6}, {z: .6, w: 2.8, h: 1.8, y: 1.15, n: 2.6}, {z: 1.4, w: 2.0, h: 1.3, y: 1.1, n: 2.6}]), M());
  P(tur, loft([{z: -1.7, w: 1.6, h: .24, y: 2.02, n: 5}, {z: .5, w: 1.6, h: .24, y: 2.02, n: 5}]), L());
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P(tur, rbox(.5, 1.0, .12, 4, .03), D(), s * 1.45, 1.15, -1.5 + i * .4);
  P(tur, cyl(.45, .45, .5, 18), D(), 0, 1.1, -2.4, H); P(tur, cyl(.3, .3, .1, 14), GL(), 0, 1.1, -2.68, H);
  P(tur, rbox(.5, .4, .5, 4, .06), D(), .7, 2.3, -.4); P(tur, sph(.11, 10, 8), RED(), .7, 2.3, -.1);
  const bar = G(); bar.position.set(0, 1.15, .9); tur.add(bar);
  P(bar, sph(.75, 20, 14), L()); P(bar, cyl(.5, .62, 2.6, 20), ME(), 0, 0, 1.5, H);
  const coils = []; for (let i = 0; i < 3; i++) coils.push(P(bar, tor(.66, .1, 24), GL(), 0, 0, .95 + i * .6));
  P(bar, lathe([[.5, 0], [.62, .1], [.78, .8], [.72, .95], [.55, .7], [0, .6]], 24), M(), 0, 0, 2.5, H);
  const lens = P(bar, sph(.5, 18, 12), GL(), 0, 0, 3.12); lens.scale.set(1, 1, .45);
  g.userData = {muzzle: mz(bar, 0, 0, 3.45), turret: tur, barrel: bar, footprint: [6, 6], anim: idle(tur, bar, .7, .9, -.06, .09, t => coils.forEach((c, i) => c.scale.setScalar(1 + .1 * Math.max(0, Math.sin(t * 6 - i)))))};
  return g;
}

export function shield_generator() {
  const g = G();
  P(g, octPad(4, .7), CO2(), 0, 0, 0, 0, OCT); P(g, lathe([[0, 0], [3.2, 0], [3.2, .6], [2.8, 1.0], [0, 1.0]], 36), CO(), 0, .6); P(g, collar(2.95, 3.24, .28, 36), M(), 0, .72);
  P(g, lathe([[0, 0], [1.7, 0], [1.2, .8], [1.0, 2.0], [1.3, 2.5], [0, 2.5]], 28), L(), 0, 1.6);
  for (const y of [2.6, 3.2]) P(g, tor(1.12, .1, 28), GL(), 0, y, 0, H);
  const horn = vloft([{z: 0, w: .9, h: 1.0, y: 0, n: 3}, {z: 1.6, w: .75, h: .85, y: -.35, n: 3}, {z: 3.2, w: .6, h: .7, y: -.3, n: 3}, {z: 4.6, w: .45, h: .5, y: .25, n: 3}, {z: 5.4, w: .3, h: .3, y: .85, n: 3}]);
  for (let i = 0; i < 4; i++) { const h = G(); h.rotation.y = i * H + PI / 4; g.add(h); P(h, horn, M(), 0, 1.4, 2.5); P(h, rbox(1.3, .7, 1.4, 4, .1), CO2(), 0, 1.5, 2.6); P(h, sph(.2, 12, 8), GL(), 0, 6.95, 1.62); P(h, rbox(.12, 1.6, .1, 4, .03), GL(), 0, 3.9, 3.23); }
  const orb = P(g, sph(1.25, 28, 18), GL(), 0, 5.3); P(g, lathe([[0, 0], [.95, 0], [1.0, .3], [.6, .5], [0, .5]], 24), D(), 0, 3.95);
  const shell = P(g, sph(1.75, 28, 18), toon(C.glow, {transparent: true, opacity: .28, depthWrite: false}), 0, 5.3);
  P(g, rbox(1.4, 1.3, .3, 4, .06), D(), 0, 1.2, 3.1); P(g, rbox(.8, .2, .1, 4, .03), GL(), 0, 1.5, 3.28);
  const ring = G(); ring.position.y = 5.3; g.add(ring); P(ring, tor(2.0, .09, 40), L(), 0, 0, 0, H);
  g.userData = {footprint: [8, 8], shieldRadius: 180, emitter: orb, anim: t => { orb.scale.setScalar(1 + .06 * Math.sin(t * 3)); shell.scale.setScalar(1 + .08 * Math.sin(t * 2.1)); ring.rotation.set(Math.sin(t * .8) * .25, 0, Math.cos(t * .8) * .25); }};
  return g;
}

export function anti_missile() {
  const g = G();
  P(g, footing(10, 10, 1.0, .4, 9), CO()); P(g, footing(10.1, 10.1, .3, 0, 9), CO2());
  // fixed tracking radar on the rear corners, power house at the front
  for (const s of [-1, 1]) { P(g, rbox(1.6, 1.3, 1.6, 4, .12), L(), s * 3.8, 1.55, -3.8); P(g, rbox(1.64, .3, 1.64, 5, .05), M(), s * 3.8, 2.1, -3.8); }
  P(g, cyl(.1, .12, 2.2, 8), ME(), 3.8, 3.2, -3.8); const lt = P(g, sph(.2, 10, 8), RED(), 3.8, 4.4, -3.8);
  const rd = G(); rd.position.set(-3.8, 2.25, -3.8); g.add(rd); P(rd, cyl(.2, .28, .9, 12), ME(), 0, .4); P(rd, dish(1.1, .35, .12, 24), L(), 0, 1.1, -.1, H - .35); P(rd, cyl(.04, .04, .8, 6), D(), 0, 1.3, .4, H - .35);
  P(g, cyl(2.9, 3.1, .5, 32), CO2(), 0, 1.2);
  const tur = G(); tur.position.y = 1.4; g.add(tur);
  P(tur, cyl(2.4, 2.6, .4, 32), ME(), 0, .2); P(tur, rbox(3.4, .8, 3.8, 4, .15), M(), 0, .75, -.1);
  for (const s of [-1, 1]) P(tur, vloft([{z: 0, w: .55, h: 2.4, n: 4}, {z: 3.4, w: .5, h: 1.1, n: 4}]), M(), s * 1.95, .7, -.4);
  // flat phased-array face on the turret front
  P(tur, rbox(2.6, 1.3, .3, 5, .06), L(), 0, 1.4, 2.0, -.4); P(tur, rbox(2.2, .95, .1, 5, .03), D(), 0, 1.45, 2.17, -.4);
  const bar = G(); bar.position.set(0, 3.7, -.4); tur.add(bar);
  P(bar, cyl(.35, .35, 4.7, 14), ME(), 0, 0, 0, 0, 0, H);
  P(bar, rbox(3.1, 2.2, 4.8, 5, .18), L(), 0, .4, .5); P(bar, rbox(3.16, .5, 3.6, 6, .06), M(), 0, .4, .3);
  P(bar, rbox(2.9, 2.0, .3, 5, .08), D(), 0, .4, -2.0);
  const muzzles = [], rim = tor(.4, .07, 20);
  for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * .95, y = .4 + (i < 3 ? .5 : -.5); P(bar, cyl(.38, .38, .08, 18), D(), x, y, 2.9, H); P(bar, rim, ME(), x, y, 2.94); P(bar, noseGeo, W(), x, y, 2.75).scale.setScalar(1.25); P(bar, sph(.1, 8, 6), GL(), x, y, 3.44); muzzles.push(mz(bar, x, y, 3.8)); }
  bar.rotation.x = -.95;
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [10, 10], anim: idle(tur, bar, .5, .7, -.95, .08, t => { rd.rotation.y = t * 1.6; blink(lt, t, 4); })};
  return g;
}

export function coastal_gun() {
  const g = G();
  P(g, lathe([[0, 0], [4, 0], [4, 1.0], [3.7, 1.8], [3.2, 2.0], [0, 2.0]], 40), CO()); P(g, collar(3.7, 4.05, .4, 40), CO2(), 0, 0); P(g, collar(3.7, 4.04, .28, 40), M(), 0, .75);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + OCT; P(g, rbox(.9, .34, .2, 4, .04), D(), Math.sin(a) * 3.82, 1.42, Math.cos(a) * 3.82, -.35, a); }
  const tur = G(); tur.position.y = 2.0; g.add(tur);
  P(tur, cyl(2.7, 2.85, .35, 36), ME(), 0, .17);
  P(tur, loft([{z: -2.7, w: 3.0, h: 1.6, y: 1.15, n: 3}, {z: -2.2, w: 4.4, h: 2.0, y: 1.3, n: 3}, {z: .4, w: 4.6, h: 2.0, y: 1.3, n: 3}, {z: 1.7, w: 4.0, h: 1.5, y: 1.05, n: 3}, {z: 2.4, w: 3.0, h: .9, y: .8, n: 3}]), NV());
  P(tur, loft([{z: -2.2, w: 3.4, h: .24, y: 2.28, n: 5}, {z: .3, w: 3.4, h: .24, y: 2.28, n: 5}]), M());
  P(tur, cyl(.28, .28, 5.6, 14), L(), 0, 2.0, -1.4, 0, 0, H); for (const s of [-1, 1]) { P(tur, cyl(.4, .4, .5, 16), D(), s * 2.7, 2.0, -1.4, 0, 0, H); P(tur, cyl(.2, .2, .06, 12), GL(), s * 2.7, 2.0, -.98, H); }
  hatch(tur, 1.0, 2.38, -.6, .9); P(tur, cyl(.03, .03, 1.8, 6), D(), -1.2, 3.2, -1.8);
  const bar = G(); bar.position.set(0, 1.25, 1.5); tur.add(bar);
  P(bar, rbox(2.6, 1.0, 1.2, 3, .14), L(), 0, 0, .1); const muzzles = [], bg = lathe([[0, 0], [.34, 0], [.34, 2.4], [.26, 2.8], [.2, 7.0], [.28, 7.2], [.28, 7.7], [0, 7.7]], 18).rotateX(H);
  for (const s of [-1, 1]) { P(bar, bg, ME(), s * .62, 0, .3); P(bar, barrel(.37, .5, 18), D(), s * .62, 0, 1.6); P(bar, cyl(.16, .16, .05, 12), D(), s * .62, 0, 8.0, H); muzzles.push(mz(bar, s * .62, 0, 8.15)); }
  bar.rotation.x = -.16;
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [8, 8], anim: idle(tur, bar, .4, .7, -.16, .07)};
  return g;
}

// ---------- NAVAL ----------
export function naval_mine_field() {
  const g = G(), ms = [], ball = sph(.78, 20, 14), horn = cyl(.06, .1, .34, 8), tip = sph(.09, 8, 6), band = tor(.79, .07, 24), chain = cyl(.05, .05, 2.2, 6), wt = lathe([[0, 0], [.5, 0], [.5, .3], [.25, .45], [0, .45]], 12);
  const pos = [[-3.6, 2.6], [0, 3.9], [3.7, 2.2], [3.3, -2.8], [-.2, -3.9], [-3.8, -2.2]], dirs = [[0, 1, 0]];
  for (let i = 0; i < 5; i++) dirs.push([Math.cos(i * PI * .4), .45, Math.sin(i * PI * .4)]);
  pos.forEach(([x, z], k) => {
    const m = G(); m.position.set(x, 0, z); m.rotation.y = k; g.add(m); ms.push(m);
    P(m, ball, D()); P(m, band, M(), 0, 0, 0, H);
    for (const d of dirs) { const v = V3(...d).normalize(), h = P(m, horn, ME(), v.x * .9, v.y * .9, v.z * .9); h.quaternion.setFromUnitVectors(V3(0, 1, 0), v); P(m, tip, RED(), v.x * 1.1, v.y * 1.1, v.z * 1.1); }
    P(m, chain, ME(), 0, -1.8); P(m, wt, CO2(), 0, -3.3);
  });
  // control buoy in the middle
  const b = G(); g.add(b); P(b, lathe([[0, -.7], [.7, -.7], [1.1, -.1], [1.1, .3], [.6, .6], [0, .6]], 24), HZ()); P(b, cyl(1.12, 1.12, .2, 24), D(), 0, .05); P(b, cyl(.12, .2, 1.6, 10), L(), 0, 1.3); const lt = P(b, sph(.2, 12, 8), GL(), 0, 2.25);
  g.userData = {footprint: [10, 10], mines: ms, anim: t => { ms.forEach((m, i) => { m.position.y = Math.sin(t * .9 + i * 1.7) * .1; m.rotation.z = Math.sin(t * .7 + i) * .06; }); b.position.y = Math.sin(t) * .08; blink(lt, t, 3); }};
  return g;
}

export function sonar_buoy() {
  const g = G(), b = G(); g.add(b);
  P(b, lathe([[0, -.7], [1.2, -.7], [1.75, -.2], [1.75, .25], [1.4, .55], [0, .55]], 32), NV()); P(b, collar(1.5, 1.79, .24, 32), M(), 0, -.08);
  P(b, lathe([[0, 0], [.9, 0], [.75, 1.3], [.5, 1.6], [0, 1.65]], 24), L(), 0, .5); P(b, cyl(.87, .89, .2, 24), GL(), 0, .95);
  for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; rod(b, V3(Math.sin(a) * 1.3, .5, Math.cos(a) * 1.3), V3(0, 3.3, 0), .06, ME(), 6); }
  P(b, cyl(.24, .24, .16, 12), D(), 0, 3.3); const lt = P(b, sph(.18, 12, 8), RED(), 0, 3.52);
  P(b, cyl(.12, .12, 1.8, 10), ME(), 0, -1.4); P(b, lathe([[0, -.55], [.4, -.35], [.45, 0], [.4, .35], [0, .55]], 16), D(), 0, -2.4); P(b, tor(.46, .07, 20), GL(), 0, -2.4, 0, H);
  const ping = pingRing(b, C.glow, 1.95);
  g.userData = {footprint: [4, 4], anim: t => { b.position.y = Math.sin(t * 1.1) * .1; b.rotation.z = Math.sin(t * .8) * .05; blink(lt, t, 4); ping(t); }};
  return g;
}

export function advanced_sonar() {
  const g = G(), b = G(); g.add(b);
  const pg = loft([{z: -4, w: 1.0, h: .9, y: .1, n: 2.6}, {z: -3.2, w: 1.7, h: 1.5, n: 2.6}, {z: 3.0, w: 1.7, h: 1.5, n: 2.6}, {z: 4, w: .7, h: .7, y: .2, n: 2.6}]);
  for (const s of [-1, 1]) { P(b, pg, NV(), s * 2.9); P(b, loft([{z: -3.2, w: 1.78, h: .24, n: 3}, {z: 3.0, w: 1.78, h: .24, n: 3}]), M(), s * 2.9, .12); for (const z of [-2.4, 2.4]) P(b, cyl(.22, .26, 1.0, 10), ME(), s * 2.9, 1.0, z); }
  P(b, rbox(7.4, .4, 6.0, 5, .1), CO(), 0, 1.5);
  // cabin, radome and mast at the back; winch frame with the dipping array over the centre well
  P(b, rbox(3.4, 1.5, 1.7, 4, .15), L(), 0, 2.4, -1.9); P(b, rbox(3.46, .3, 1.76, 5, .05), M(), 0, 3.1, -1.9); P(b, rbox(2.4, .36, .1, 4, .03), GL(), 0, 2.6, -1.03);
  P(b, sph(.75, 20, 14), W(), -1.0, 3.7, -1.9); P(b, cyl(.07, .1, 2.4, 8), ME(), 1.1, 4.4, -1.9); const lt = P(b, sph(.17, 10, 8), RED(), 1.1, 5.7, -1.9);
  for (const s of [-1, 1]) rod(b, V3(s * 1.7, 1.6, 1.2), V3(0, 5.0, 1.2), .16, HZ()); P(b, cyl(.4, .4, .5, 18), D(), 0, 4.9, 1.2, 0, 0, H);
  P(b, cyl(.62, .62, .1, 24), D(), 0, 1.72, 1.2); P(b, cyl(.6, .6, 1.3, 18), ME(), 2.6, 2.3, 1.2, 0, 0, H); for (const s of [-1, 1]) P(b, cyl(.8, .8, .14, 20), M(), 2.6 + s * .7, 2.3, 1.2, 0, 0, H);
  const dip = G(); dip.position.set(0, 0, 1.2); b.add(dip); P(dip, cyl(.07, .07, 7.2, 6), D(), 0, 1.3); P(dip, cyl(.75, .75, 1.5, 20), L(), 0, -3.0); for (const y of [-3.5, -3.0, -2.5]) P(dip, tor(.77, .09, 24), GL(), 0, y, 0, H); P(dip, halfDome(.75), M(), 0, -3.75, 0, PI);
  const ping = pingRing(b, C.glow, 4.2);
  g.userData = {footprint: [8, 8], anim: t => { b.position.y = Math.sin(t * .8) * .08; b.rotation.x = Math.sin(t * .6) * .012; dip.position.y = Math.sin(t * .5) * .35; blink(lt, t, 4); ping(t); }};
  return g;
}

export function deep_sonar_array() {
  const g = G();
  // four-legged sea platform; legs run down to pontoons below the surface
  for (const s of [-1, 1]) { P(g, loft([{z: -5.8, w: 1.2, h: 1.0, n: 3}, {z: -5, w: 2.0, h: 1.5, n: 3}, {z: 5, w: 2.0, h: 1.5, n: 3}, {z: 5.8, w: 1.2, h: 1.0, n: 3}]), NV(), s * 4.4, -2.6);
    for (const z of [-3.6, 3.6]) { P(g, cyl(.75, .85, 5.6, 20), HZ(), s * 4.4, .3, z); P(g, cyl(.8, .8, .5, 20), D(), s * 4.4, .1, z); }
    rod(g, V3(s * 4.4, -1.6, -3.4), V3(s * 4.4, 2.6, 3.4), .16, ME()); rod(g, V3(s * 4.4, 2.6, -3.4), V3(s * 4.4, -1.6, 3.4), .16, ME()); }
  P(g, rbox(11.6, .9, 10.6, 5, .15), CO(), 0, 3.4); P(g, rbox(11.7, .3, 10.7, 5, .06), M(), 0, 3.3);
  // central transducer column hanging into the deep
  P(g, cyl(1.5, 1.5, 6.0, 28), L(), 0, 1.2); const rings = []; for (let i = 0; i < 4; i++) rings.push(P(g, tor(1.62, .16, 32), GL(), 0, -.9 - i * .75, 0, H)); P(g, cyl(1.65, 1.65, 3.2, 28), D(), 0, -2.0); P(g, sph(1.65, 26, 16), M(), 0, -3.6).scale.set(1, .8, 1);
  // topside: domed array head, control block, cable reels, crane
  P(g, lathe([[0, 0], [2.4, 0], [2.4, .8], [2.0, 1.1], [0, 1.1]], 32), L(), 0, 3.8); P(g, halfDome(1.9), W(), 0, 4.9); P(g, tor(2.15, .1, 32), GL(), 0, 4.95, 0, H);
  P(g, rbox(3.0, 2.2, 3.4, 4, .18), L(), -3.9, 4.9, -2.8); P(g, rbox(3.06, .36, 3.46, 5, .06), M(), -3.9, 5.9, -2.8); P(g, rbox(2.0, .4, .1, 4, .03), GL(), -3.9, 5.2, -1.08);
  for (const z of [1.2, 3.6]) { P(g, cyl(.75, .75, 1.5, 20), ME(), 4.0, 4.7, z, 0, 0, H); for (const s of [-1, 1]) P(g, cyl(1.05, 1.05, .16, 22), M(), 4.0 + s * .8, 4.9, z, 0, 0, H); }
  lattice(g, 3.9, -3.2, 1.3, .7, 3.8, 9.4, 3, M(), L(), .1); const lt = P(g, sph(.22, 12, 8), RED(), 3.9, 10.2, -3.2); P(g, cyl(.05, .05, .7, 6), D(), 3.9, 9.8, -3.2); P(g, rbox(.9, .2, .9, 4, .04), L(), 3.9, 9.45, -3.2);
  const crane = G(); crane.position.set(-3.8, 3.8, 3.4); g.add(crane); P(crane, cyl(.45, .55, 1.8, 16), HZ(), 0, .9); P(crane, rbox(.9, .8, 1.0, 4, .1), D(), 0, 1.9); rod(crane, V3(0, 2.0, 0), V3(0, 4.0, 4.0), .18, HZ()); P(crane, cyl(.04, .04, 2.2, 6), D(), 0, 2.9, 4.0); P(crane, sph(.26, 12, 8), D(), 0, 1.75, 4.0);
  const ping = pingRing(g, C.glow, 6.6);
  g.userData = {footprint: [12, 12], anim: t => { rings.forEach((r, i) => r.scale.setScalar(1 + .12 * Math.max(0, Math.sin(t * 4 - i * 1.1)))); crane.rotation.y = -.8 + Math.sin(t * .3) * .5; blink(lt, t, 3); ping(t); }};
  crane.rotation.y = -.8;
  return g;
}

// ---------- SENSORS ----------
export function radar_jammer() {
  const g = G();
  P(g, footing(6, 6, .9, .35), CO()); P(g, footing(6.08, 6.08, .28, 0), CO2());
  P(g, rbox(3.8, 1.8, 3.4, 4, .2), L(), 0, 1.75); P(g, rbox(3.86, .4, 3.46, 5, .06), M(), 0, 2.45);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P(g, rbox(.1, .9, .3, 4, .03), D(), s * 1.92, 1.6, -1.05 + i * .7);
  P(g, rbox(1.8, .3, .1, 4, .03), GL(), 0, 1.7, 1.73);
  const lts = []; for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]]) { P(g, cyl(.05, .09, 3.6, 8), ME(), x, 2.6, z); for (const y of [3.0, 3.5, 4.0]) P(g, cyl(.26, .26, .08, 12), M(), x, y, z); lts.push(P(g, sph(.13, 10, 8), GL(), x, 4.5, z)); }
  const tur = G(); tur.position.y = 2.65; g.add(tur);
  P(tur, cyl(1.0, 1.15, .4, 24), ME(), 0, .2); P(tur, cyl(.5, .7, 1.4, 20), D(), 0, 1.0);
  P(tur, cyl(.95, .95, 1.3, 24), M(), 0, 2.1); P(tur, lathe([[0, 0], [.95, 0], [.7, .4], [0, .5]], 24), L(), 0, 2.75);
  // three flared emitter horns
  const horn = lathe([[0, 0], [.35, 0], [.4, .6], [.85, 1.4], [.92, 1.4], [.92, 1.5], [.75, 1.45], [.25, .7], [0, .7]], 4).rotateY(PI / 4).rotateX(H);
  const waves = []; for (let i = 0; i < 3; i++) { const h = G(); h.rotation.y = i * PI * 2 / 3; h.position.y = 2.1; tur.add(h); P(h, horn, L(), 0, 0, .75); P(h, sph(.24, 12, 8), GL(), 0, 0, 1.62);
    const wm = new THREE.MeshBasicMaterial({color: C.glow, transparent: true, opacity: .5, depthWrite: false, toneMapped: false}), w = new THREE.Mesh(new THREE.TorusGeometry(.7, .05, 6, 28), wm); w.position.z = 2.3; h.add(w); waves.push([w, wm]); }
  P(tur, cyl(.04, .06, 1.8, 6), D(), 0, 4.0); P(tur, sph(.14, 10, 8), RED(), 0, 4.95);
  g.userData = {footprint: [6, 6], turret: tur, anim: t => { tur.rotation.y = t * .9; waves.forEach(([w, m], i) => { const k = (t * .8 + i / 3) % 1; w.position.z = 2.2 + k * 1.2; w.scale.setScalar(1 + k * .8); m.opacity = .6 * (1 - k); }); lts.forEach((l, i) => blink(l, t, 6, i * 1.6)); }};
  return g;
}

export function long_range_radar() {
  const g = G();
  P(g, footing(12, 12, 1.0, .4, 9), CO()); P(g, footing(12.1, 12.1, .3, 0, 9), CO2());
  P(g, lathe([[0, 0], [3.8, 0], [3.4, 2.0], [3.4, 2.4], [0, 2.4]], 36), CO2(), 0, .9); P(g, collar(3.3, 3.62, .35, 36), M(), 0, 2.2);
  for (const s of [-1, 1]) { P(g, rbox(2.4, 1.5, 2.4, 4, .15), L(), s * 4.4, 1.65, -4.2); P(g, rbox(2.46, .32, 2.46, 5, .05), M(), s * 4.4, 2.3, -4.2); }
  P(g, rbox(1.6, .3, .1, 4, .03), GL(), -4.4, 1.7, -2.97); for (const s of [-1, 1]) P(g, cyl(.5, .5, .3, 18), D(), 4.4 + s * .55, 2.5, -4.2);
  const tur = G(); tur.position.y = 3.3; g.add(tur);
  P(tur, cyl(3.0, 3.1, .5, 36), ME(), 0, .25); P(tur, rbox(4.0, 1.4, 2.8, 4, .2), M(), 0, 1.15, -.4); P(tur, rbox(1.8, .3, .1, 4, .03), GL(), 0, 1.2, -1.83);
  for (const s of [-1, 1]) { P(tur, vloft([{z: 0, w: .7, h: 2.6, n: 4}, {z: 3.4, w: .6, h: 1.0, n: 4}]), M(), s * 2.2, .5, -.4); rod(tur, V3(s * 2.2, 1.0, -2.6), V3(s * 2.2, 6.9, -.85), .16, ME()); P(tur, rbox(.8, .8, 1.6, 4, .1), D(), s * 2.2, .85, -2.1); }
  // the big tilted array
  const face = G(); face.position.set(0, 5.2, .2); face.rotation.x = -.26; tur.add(face);
  P(face, rbox(11.0, 6.8, .7, 8, .12), L()); P(face, rbox(10.2, 6.0, .16, 8, .04), D(), 0, 0, .36);
  P(face, rbox(11.1, .4, .8, 6, .06), M(), 0, 3.3); P(face, rbox(11.1, .4, .8, 6, .06), M(), 0, -3.3);
  const cell = rbox(1.1, .95, .12, 6, .03), lit = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { const hot = (i * 3 + j * 5) % 7 === 0, c = P(face, cell, hot ? GL() : toon(C.panel), (i - 3.5) * 1.24, (j - 2) * 1.12, .47); if (hot) lit.push(c); }
  for (const x of [-3.4, 0, 3.4]) P(face, rbox(.4, 6.2, .5, 4, .08), ME(), x, 0, -.5); for (const y of [-1.8, 1.8]) P(face, rbox(9.6, .4, .4, 4, .08), ME(), 0, y, -.5); P(face, cyl(.35, .35, 5.2, 14), D(), 0, -1.6, -.75, 0, 0, H);
  P(face, cyl(.05, .05, 1.6, 6), D(), 4.6, 4.2, 0); const lt = P(face, sph(.18, 10, 8), RED(), 4.6, 5.1, 0); P(face, rbox(3.0, .5, .5, 4, .08), W(), 0, 3.75, .1);
  g.userData = {footprint: [12, 12], turret: tur, anim: t => { tur.rotation.y = t * .5; lit.forEach((c, i) => c.scale.setScalar(.8 + .25 * Math.sin(t * 3 + i * 1.3))); blink(lt, t, 3); }};
  return g;
}

// small satellite, shared by the network's orbits
function miniSat(par) {
  P(par, rbox(.8, .8, 1.2, 4, .1), toon(C.foil)); P(par, rbox(.86, .2, 1.26, 5, .04), L(), 0, .3);
  for (const s of [-1, 1]) { P(par, rbox(.6, .08, .12, 4, .02), ME(), s * .6); P(par, rbox(1.9, .08, .95, 6, .02), toon(C.panel), s * 1.8); P(par, rbox(.08, .12, .99, 6, .02), L(), s * 1.8); }
  P(par, dish(.4, .14, .05, 16), L(), 0, -.45, 0, PI); P(par, sph(.09, 8, 6), GL(), 0, .5, .3);
}
export function orbital_network() {
  const g = G();
  P(g, octPad(10.6, .9), CO2(), 0, 0, 0, 0, OCT); P(g, lathe([[0, 0], [8.4, 0], [8.4, .8], [7.9, 1.2], [0, 1.2]], 8), CO(), 0, .8, 0, 0, OCT); P(g, collar(8.0, 8.46, .35, 8), M(), 0, 1.0, 0, 0, OCT);
  // command drum and tall core tower
  P(g, lathe([[0, 0], [3.6, 0], [3.6, 2.2], [3.1, 2.8], [0, 2.8]], 36), L(), 0, 1.9); P(g, collar(3.3, 3.66, .4, 36), M(), 0, 3.6); P(g, collar(3.3, 3.65, .3, 36), GL(), 0, 2.9);
  P(g, vloft([{z: 0, w: 3.6, h: 3.6, n: 3}, {z: 6, w: 2.2, h: 2.2, n: 3}, {z: 9.6, w: 1.7, h: 1.7, n: 3}]), M(), 0, 4.5); for (const y of [7.4, 9.6]) P(g, cyl(1.62 - (y - 7.4) * .1, 1.68 - (y - 7.4) * .1, .3, 28), L(), 0, y);
  P(g, lathe([[0, 0], [1.0, 0], [2.6, .8], [2.6, 1.2], [0, 1.4]], 32), L(), 0, 13.9); P(g, collar(2.4, 2.66, .2, 32), GL(), 0, 14.85);
  P(g, cyl(.12, .22, 4, 10), ME(), 0, 17.2); const core = P(g, sph(.55, 18, 12), GL(), 0, 19.4);
  // three tracking dishes
  const dishes = [];
  for (let i = 0; i < 3; i++) {
    const a = i * PI * 2 / 3, q = G(); q.position.set(Math.sin(a) * 6.3, 2.0, Math.cos(a) * 6.3); g.add(q);
    P(q, lathe([[0, 0], [1.2, 0], [.9, 1.0], [.9, 1.2], [0, 1.2]], 24), CO2()); const y = G(); y.position.y = 1.2; y.rotation.y = a; q.add(y);
    P(y, cyl(.8, .85, .3, 20), ME(), 0, .15); for (const s of [-1, 1]) P(y, vloft([{z: 0, w: .3, h: 1.1, n: 4}, {z: 1.7, w: .28, h: .6, n: 4}]), M(), s * .62, .25);
    const p = G(); p.position.y = 1.7; p.rotation.x = -.85; y.add(p); P(p, cyl(.2, .2, 1.4, 12), ME(), 0, 0, 0, 0, 0, H); P(p, cyl(.5, .3, .6, 16), D(), 0, 0, .1, H); P(p, dish(2.3, .7, .16, 28), L(), 0, 0, .4, H); P(p, tor(2.32, .09, 36), M(), 0, 0, 1.14);
    for (let j = 0; j < 3; j++) { const b = j * PI * 2 / 3; rod(p, V3(Math.cos(b) * 2.1, Math.sin(b) * 2.1, 1.05), V3(0, 0, 2.5), .04, ME(), 6); } P(p, sph(.2, 10, 8), GL(), 0, 0, 2.55);
    dishes.push([y, p, a]);
  }
  for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + PI / 3; const x = Math.sin(a) * 6.4, z = Math.cos(a) * 6.4; P(g, rbox(2.6, 1.6, 1.9, 4, .15), L(), x, 2.7, z, 0, a); P(g, rbox(2.66, .3, 1.96, 5, .05), M(), x, 3.4, z, 0, a); P(g, rbox(1.6, .3, 2.0, 4, .03), GL(), x, 2.8, z, 0, a); }
  // satellites on tilted orbits around the mast
  const orbs = []; for (let i = 0; i < 3; i++) { const o = G(); o.position.y = 19.4; o.rotation.set(.35 * Math.cos(i * 2.1), 0, .35 * Math.sin(i * 2.1)); g.add(o); const r = G(); r.rotation.y = i * 2.1; o.add(r);
    const tr = new THREE.Mesh(new THREE.TorusGeometry(5.2 + i * 1.3, .045, 6, 64), new THREE.MeshBasicMaterial({color: C.glow, transparent: true, opacity: .45, depthWrite: false})); tr.rotation.x = H; o.add(tr);
    const s = G(); s.position.x = 5.2 + i * 1.3; r.add(s); miniSat(s); orbs.push(r); }
  g.userData = {footprint: [20, 20], anim: t => { core.scale.setScalar(1 + .15 * Math.sin(t * 4)); orbs.forEach((o, i) => { o.rotation.y = i * 2.1 + t * (.5 - i * .1); }); dishes.forEach(([y, p, a], i) => { y.rotation.y = a + Math.sin(t * .4 + i) * .6; p.rotation.x = -.85 + Math.sin(t * .3 + i * 2) * .2; }); }};
  return g;
}

// ---------- APEX ----------
export function apex_turret() {
  const g = G();
  P(g, footing(16, 16, 1.2, .5, 9), CO2()); P(g, footing(16.1, 16.1, .4, 0, 9), D());
  P(g, octPad(7.4, 2.0), CO(), 0, 1.1, 0, 0, OCT); P(g, collar(7.0, 7.44, .5, 8), M(), 0, 1.5, 0, 0, OCT);
  // corner bastions with small twin guns
  const minis = [];
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    P(g, vloft([{z: 0, w: 2.6, h: 2.6, n: 4}, {z: .9, w: 2.3, h: 2.3, n: 4}]), CO(), x * 6.4, 1.1, z * 6.4); const m = G(); m.position.set(x * 6.4, 2.0, z * 6.4); g.add(m);
    P(m, cyl(.8, .9, .2, 20), ME(), 0, .1); P(m, halfDome(.8), M(), 0, .2); for (const s of [-1, 1]) P(m, barrel(.09, 1.5, 8), D(), s * .24, .5, .55); m.rotation.y = Math.atan2(x, z); minis.push([m, Math.atan2(x, z)]);
  }
  // raised keep with buttresses and gun slits
  P(g, lathe([[0, 0], [6.1, 0], [5.6, 3.2], [5.9, 3.5], [5.9, 4], [0, 4]], 8), CO(), 0, 3, 0, 0, OCT); P(g, collar(5.7, 6.0, .4, 8), M(), 0, 6.5, 0, 0, OCT);
  for (let i = 0; i < 4; i++) { const b = G(); b.rotation.y = i * H; g.add(b); P(b, vloft([{z: 0, w: 1.6, h: 2.2, y: -6.3, n: 4}, {z: 5.2, w: 1.3, h: 1.0, y: -5.4, n: 4}]), M(), 0, 1.2, 0); P(b, rbox(.8, .24, .12, 4, .03), GL(), 0, 5.6, 5.95); const c = G(); c.rotation.y = PI / 4; b.add(c); P(c, rbox(2.4, .5, .3, 4, .05), D(), 0, 5.2, 5.28); }
  const tur = G(); tur.position.y = 7; g.add(tur);
  P(tur, cyl(4.9, 5.2, .6, 40), ME(), 0, .3); P(tur, collar(4.6, 4.95, .12, 40), GL(), 0, .58);
  P(tur, loft([{z: -5.4, w: 6.0, h: 2.4, y: 2.2, n: 3.4}, {z: -4.8, w: 8.0, h: 3.4, y: 2.4, n: 3.4}, {z: 2.2, w: 8.4, h: 3.4, y: 2.4, n: 3.4}, {z: 4.2, w: 7.0, h: 2.6, y: 2.2, n: 3.4}, {z: 4.8, w: 5.4, h: 1.7, y: 2.0, n: 3.4}]), M());
  P(tur, loft([{z: -4.7, w: 7.6, h: .4, y: 3.95, n: 6}, {z: 2.0, w: 7.8, h: .4, y: 3.95, n: 6}]), L());
  for (const s of [-1, 1]) { P(tur, loft([{z: -4.2, w: .5, h: 2.2, n: 4}, {z: 2.0, w: .5, h: 2.2, n: 4}, {z: 3.2, w: .3, h: 1.2, n: 4}]), L(), s * 4.25, 2.4); for (let i = 0; i < 4; i++) P(tur, rbox(.2, 1.3, .7, 4, .05), D(), s * 4.5, 2.4, -3.4 + i * 1.5);
    P(tur, rbox(1.8, 1.5, 2.8, 4, .15), L(), s * 2.7, 4.9, -2.6); P(tur, rbox(1.86, .3, 2.4, 5, .05), M(), s * 2.7, 4.95, -2.7); for (let i = 0; i < 4; i++) P(tur, noseGeo, toon(C.red), s * 2.7 + (i % 2 - .5) * .8, 4.9 + (i > 1 ? .35 : -.35), -1.25).scale.setScalar(1.2); }
  P(tur, rbox(4.6, 1.8, .8, 4, .15), D(), 0, 2.3, -5.5); for (const x of [-1.4, 0, 1.4]) P(tur, cyl(.5, .5, .2, 18), GL(), x, 2.3, -5.92, H);
  // command cupola and radar
  P(tur, lathe([[0, 0], [1.4, 0], [1.4, .8], [1.0, 1.3], [0, 1.4]], 24), L(), 0, 4.1, -.8); P(tur, rbox(1.7, .26, .2, 4, .04), GL(), 0, 4.6, .55); P(tur, cyl(.14, .2, 1.2, 10), ME(), 0, 5.9, -.8);
  const rad = G(); rad.position.set(0, 6.5, -.8); tur.add(rad); P(rad, curvedBar(3.2, .8, .16, .35), L(), 0, .3, 0, -.15); P(rad, cyl(.16, .16, .4, 10), D(), 0, .1);
  const bar = G(); bar.position.set(0, 2.3, 4.0); tur.add(bar);
  P(bar, rbox(6.0, 2.2, 1.8, 3.4, .2), L(), 0, 0, .3); const muzzles = [], bg = lathe([[0, 0], [.62, 0], [.62, 3.4], [.46, 4.0], [.4, 10.6], [0, 10.6]], 20).rotateX(H);
  for (const x of [-1.9, 0, 1.9]) { P(bar, bg, ME(), x, 0, .8); P(bar, barrel(.68, .7, 20), M(), x, 0, 3.0); P(bar, barrel(.58, .5, 20), GL(), x, 0, 7.2); P(bar, barrel(.62, 1.5, 20), D(), x, 0, 10.6); P(bar, cyl(.36, .36, .06, 16), GL(), x, 0, 12.12, H); muzzles.push(mz(bar, x, 0, 12.3)); }
  bar.rotation.x = -.1;
  g.userData = {muzzle: muzzles[1], muzzles, turret: tur, barrel: bar, footprint: [16, 16], anim: idle(tur, bar, .35, .6, -.1, .06, t => { rad.rotation.y = t * 2; minis.forEach(([m, a], i) => { m.rotation.y = a + Math.sin(t * .9 + i * 2) * .7; }); })};
  return g;
}
