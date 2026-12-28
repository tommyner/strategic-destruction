// Aegis Union land units, round 4: vehicles redesigned so that every tier has its own silhouette from the game camera.
// Owned by the units agent. All designs are original to Strategic Destruction.
import * as THREE from 'three';
import {P, G, glass, loft, wing, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {V3, muzzle, gc, at, merged, rod, hazard, vloft, aTracks, aWheels, aHull, aLeg, gait, M, L, D, ME, TR, M2, GL, HL, TL, AMB, dishOn, glaze} from './land_a.js';
import {gunHouse, aaMount, headlights, nanoArm, tubes, snorkel} from './land2_a.js';

const both = f => [-1, 1].flatMap(f);
const sway = (tur, f, a) => t => { tur.rotation.y = Math.sin(t * f) * a; };
const bx = (w, h, l, n = 5) => gc(`bx${w},${h},${l},${n}`, () => loft([{z: -l / 2, w: w * .94, h: h * .92, n}, {z: -l / 2 + Math.min(.12, l * .2), w, h, n}, {z: l / 2 - Math.min(.12, l * .2), w, h, n}, {z: l / 2, w: w * .94, h: h * .92, n}], 20));

// T1 light tank: slim tub slung between two big exposed tracks, little dome turret, stub gun, fuel drums on the tail
export function light_tank() {
  const g = G();
  aTracks(g, 6.2, .72, 1.42, .82, 4);
  P(g, loft([{z: -2.7, w: 1.5, h: .9, y: 1.1, n: 3.4}, {z: -2.3, w: 1.95, h: 1.15, y: 1.15, n: 3.4}, {z: .9, w: 1.95, h: 1.15, y: 1.15, n: 3.4}, {z: 2.5, w: 1.6, h: .62, y: .95, n: 3.2}, {z: 3.15, w: 1.05, h: .3, y: .85, n: 3}]), M());
  P(g, merged('A5l5f', () => both(s => [at(bx(.86, .12, 1.9), s * 1.42, 1.53, 1.5, .1), at(bx(.86, .12, 1.7), s * 1.42, 1.53, -1.7, -.08)])), L()); // short mudguards, middle left open
  P(g, merged('A5l5d', () => [...both(s => [at(cyl(.34, .34, 1.0, 18), s * .52, 1.72, -2.45, 0, 0, Math.PI / 2)]), at(bx(1.2, .1, 1.0), 0, 1.75, -1.5)]), D());
  P(g, merged('A5l5e', () => both(s => [at(tor(.35, .05, 18), s * .3, 1.72, -2.45, 0, Math.PI / 2), at(tor(.35, .05, 18), s * .78, 1.72, -2.45, 0, Math.PI / 2), at(cyl(.11, .13, .5, 12), s * .75, 1.2, -2.75, Math.PI / 2)])), ME());
  headlights(g, .55, 1.32, 2.42); P(g, merged('A5l5t', () => both(s => [at(sph(.08, 8, 6), s * .85, 1.35, -2.66)])), TL());
  const T = G(); T.position.set(0, 1.72, .1); g.add(T);
  P(T, cyl(.82, .9, .22, 22), D(), 0, .06);
  P(T, lathe([[0, 0], [.98, 0], [1.02, .28], [.84, .62], [.5, .82], [0, .86]], 24), M(), 0, .08);
  P(T, loft([{z: .4, w: .85, h: .6, n: 2.8}, {z: 1.05, w: .66, h: .48, n: 2.8}, {z: 1.2, w: .46, h: .34}]), D(), 0, .46);
  P(T, lathe([[0, 0], [.34, 0], [.32, .14], [0, .19]], 16), L(), -.2, .88, -.25);
  P(T, merged('A5l5a', () => [at(cyl(.022, .035, 1.9, 6), .62, 1.4, -.45), at(sph(.05, 8, 6), .62, 2.36, -.45)]), D());
  const bar = G(); bar.position.set(0, .46, .95); T.add(bar);
  P(bar, merged('A5l5b', () => [at(barrel(.13, 2.35)), at(barrel(.18, .7))]), ME()); P(bar, barrel(.2, .36), D(), 0, 0, 2.05);
  g.userData = {muzzle: muzzle(bar, 0, 0, 2.5), turret: T, barrel: bar, anim: sway(T, .7, .5)};
  return g;
}

// T2 battle tank: long, low, skirted wedge with an arrowhead turret and one long gun
export function main_tank() {
  const g = G(), h = aHull(g, {len: 9.4, W: 4.3, H: .95, rad: .6, n: 7, tw: 1.05});
  const T = G(); T.position.set(0, h.top, -1.35); g.add(T);
  P(T, cyl(1.25, 1.35, .24, 26), D(), 0, .06);
  // faceted arrowhead: narrow at the gun, widest behind the ring, square bustle
  P(T, loft([{z: -2.5, w: 2.5, h: .7, y: .6, n: 4.5}, {z: -2.2, w: 2.9, h: .92, y: .58, n: 4.5, tt: .08}, {z: -.4, w: 3.35, h: 1.0, y: .56, n: 4.5, tt: .2}, {z: 1.5, w: 1.7, h: .8, y: .52, n: 4, tt: .25}, {z: 2.35, w: .8, h: .46, y: .48, n: 3.4}]), M());
  P(T, loft([{z: -2.0, w: 2.0, h: .08, y: 1.08, n: 6}, {z: -.4, w: 2.2, h: .08, y: 1.08, n: 6}, {z: 1.1, w: .9, h: .08, y: .95, n: 5}]), L());
  P(T, merged('A5m5r', () => [at(bx(2.5, .5, .7), 0, .6, -2.75), ...both(s => [0, 1, 2].map(i => at(barrel(.075, .38, 8), s * (1.3 - i * .06), .82, .15 + i * .24, -.5, s * .8, 0, 1, 1, 1, 'YXZ'))), at(cyl(.3, .3, .1, 18), -.55, 1.14, -1.1)]), D());
  P(T, lathe([[0, 0], [.4, 0], [.42, .2], [.34, .34], [0, .38]], 18), L(), .6, 1.08, -1.0);
  P(T, bx(.4, .34, .6), D(), -.6, 1.25, .1); P(T, sph(.13, 10, 8), glass(0x7fe6ff), -.6, 1.25, .42);
  P(T, merged('A5m5a', () => both(s => [at(cyl(.022, .035, 2.4, 6), s * 1.0, 1.95, -2.3)])), D());
  const bar = G(); bar.position.set(0, .5, 2.0); T.add(bar);
  P(bar, merged('A5m5b', () => [at(barrel(.18, 5.2)), at(barrel(.25, 1.3))]), ME()); P(bar, merged('A5m5c', () => [at(barrel(.29, .7), 0, 0, 2.2), at(barrel(.26, .5), 0, 0, 4.75)]), D());
  g.userData = {muzzle: muzzle(bar, 0, 0, 5.35), turret: T, barrel: bar, anim: sway(T, .5, .45)};
  return g;
}

// T2 heavy tank: tall slab hull on four separate track units, drum turret, twin short heavy guns
export function heavy_tank() {
  const g = G();
  for (const z of [-3.0, 3.0]) { const q = G(); q.position.z = z; g.add(q); aTracks(q, 4.7, .98, 2.55, 1.45, 3); }
  P(g, merged('A5h5g', () => both(s => [-3, 3].map(z => at(loft([{z: -2.1, w: 1.66, h: .3, y: 0, n: 5}, {z: -1.5, w: 1.72, h: .62, y: .2, n: 5}, {z: 1.5, w: 1.72, h: .62, y: .2, n: 5}, {z: 2.1, w: 1.66, h: .3, y: 0, n: 5}], 20), s * 2.55, 2.12, z)))), L());
  P(g, merged('A5h5l', () => both(s => [-3, 3].map(z => at(cap(.07, 1.5, 8), s * 3.4, 2.36, z, Math.PI / 2)))), GL());
  P(g, loft([{z: -4.9, w: 2.9, h: 1.5, y: 1.95, n: 4}, {z: -4.4, w: 3.5, h: 2.1, y: 2.0, n: 4}, {z: 3.5, w: 3.5, h: 2.1, y: 2.0, n: 4}, {z: 4.7, w: 3.2, h: 1.3, y: 1.7, n: 4}, {z: 5.1, w: 2.8, h: .6, y: 1.5, n: 4}]), M());
  P(g, merged('A5h5x', () => [at(cyl(.5, .5, 5.0, 18), 0, 1.15, -3, 0, 0, Math.PI / 2), at(cyl(.5, .5, 5.0, 18), 0, 1.15, 3, 0, 0, Math.PI / 2), at(bx(2.6, .7, 6.8), 0, .95, 0), ...both(s => [at(bx(.8, .1, 1.9), s * .85, 3.04, -3.5)])]), D());
  P(g, merged('A5h5e', () => both(s => [at(cyl(.24, .28, 1.3, 14), s * 1.35, 3.3, -4.35), at(cyl(.2, .2, .2, 14), s * 1.1, 2.35, 4.45, Math.PI / 2)])), ME());
  P(g, merged('A5h5h', () => both(s => [at(sph(.16, 12, 8), s * 1.1, 2.35, 4.54)])), HL());
  const T = G(); T.position.set(0, 3.0, -.1); g.add(T);
  P(T, cyl(1.7, 1.8, .3, 28), D(), 0, .08);
  P(T, lathe([[0, 0], [2.05, 0], [2.12, .3], [2.05, 1.2], [1.75, 1.55], [0, 1.65]], 30), M(), 0, .12);
  P(T, lathe([[2.08, .5], [2.2, .55], [2.2, .85], [2.08, .9], [2.0, .7], [2.08, .5]], 30), L(), 0, .12);
  P(T, bx(2.6, .95, 1.5), D(), 0, .85, -2.2); P(T, bx(2.0, .95, .9), D(), 0, .85, 1.95);
  P(T, lathe([[0, 0], [.55, 0], [.56, .24], [.42, .42], [0, .46]], 18), L(), -.75, 1.68, -.5);
  const bar = G(); bar.position.set(0, .85, 2.2); T.add(bar);
  P(bar, merged('A5h5b', () => both(s => [at(barrel(.29, 3.9), s * .5), at(barrel(.38, 1.2), s * .5)])), ME()); P(bar, merged('A5h5m', () => both(s => [at(barrel(.42, .75), s * .5, 0, 3.3)])), D());
  const mzs = both(s => [muzzle(bar, s * .5, 0, 4.15)]);
  const R = G(); R.position.set(.85, 1.72, -.3); T.add(R);
  P(R, merged('A5h5r', () => [at(cyl(.32, .36, .24, 14), 0, .08), at(bx(.5, .42, .7), 0, .4)]), D()); P(R, barrel(.06, 1.1, 8), ME(), 0, .42, .3);
  g.userData = {muzzle: mzs[0], muzzles: [...mzs, muzzle(R, 0, .42, 1.5)], turret: T, turrets: [R], barrel: bar, anim: t => { T.rotation.y = Math.sin(t * .45) * .4; R.rotation.y = Math.sin(t * 1.1) * .8; }};
  return g;
}

// T3 super tank: ram prow, side sponsons and a stepped citadel with three turrets in line
export function super_tank() {
  const g = G(), top = 3.5;
  aTracks(g, 14.6, 1.15, 3.35, 1.9, 8);
  P(g, loft([{z: -7.6, w: 7.2, h: 1.4, y: 2.75, n: 4}, {z: -7.0, w: 8.3, h: 2.0, y: 2.55, n: 4}, {z: 3.6, w: 8.3, h: 2.0, y: 2.55, n: 4}, {z: 6.6, w: 5.0, h: 1.6, y: 2.3, n: 3.4}, {z: 8.6, w: 1.4, h: 1.0, y: 1.9, n: 3}]), M());
  P(g, merged('A5s5p', () => both(s => [at(wing([[0, 1.0], [0, 0], [-4.6, -2.6], [-5.0, -1.9]].map(([a, b]) => [a, b]).reverse(), 1.5), 0, 1.55, 8.1, 0, 0, 0, -s, 1, 1)])), L()); // plough blades
  P(g, loft([{z: -6.8, w: 4.6, h: 1.0, y: 1.3, n: 4}, {z: 6.4, w: 4.2, h: 1.0, y: 1.3, n: 4}]), D());
  // sponsons: round barbettes bulging out of the flanks
  P(g, merged('A5s5s', () => both(s => [at(lathe([[0, -1.1], [1.15, -1.0], [1.4, -.4], [1.4, .55], [1.1, .85], [0, .9]], 24), s * 4.35, 2.75, 1.2)])), M2());
  P(g, merged('A5s5b', () => both(s => [at(tor(1.42, .12, 28), s * 4.35, 2.95, 1.2, Math.PI / 2), at(bx(.24, .9, 6.2), s * 4.25, 2.5, -4.0)])), L());
  P(g, merged('A5s5l', () => both(s => [-6, -4, -2].map(z => at(cap(.08, 1.0, 8), s * 4.4, 2.7, z, Math.PI / 2)))), GL());
  const sec = [], sm = [];
  for (const s of [-1, 1]) {
    const q = G(); q.position.set(s * 4.35, 3.62, 1.2); g.add(q); sec.push(q);
    P(q, merged('A5s5q', () => [at(lathe([[0, 0], [.95, 0], [.98, .35], [.72, .75], [0, .82]], 20))]), M()); P(q, merged('A5s5qb', () => [at(barrel(.13, 2.3, 12), -.2, .42, .5), at(barrel(.13, 2.3, 12), .2, .42, .5)]), ME());
    sm.push(muzzle(q, 0, .42, 2.9));
  }
  // citadel steps
  P(g, loft([{z: -7.0, w: 4.8, h: .9, y: top + .2, n: 4}, {z: -6.6, w: 5.4, h: 1.1, y: top + .25, n: 4}, {z: -2.8, w: 5.4, h: 1.1, y: top + .25, n: 4}, {z: -1.9, w: 4.6, h: .6, y: top + .1, n: 4}]), L());
  P(g, merged('A5s5t', () => [at(vloft([{z: 0, w: 3.0, h: 2.6, n: 3.6}, {z: .75, w: 2.5, h: 2.1, n: 3.6}]), 0, 4.2, -5.4), ...both(s => [at(cyl(.38, .46, 1.3, 16), s * 2.1, 4.5, -6.2)])]), D());
  P(g, merged('A5s5v', () => [at(bx(2.3, .24, .2), 0, 4.6, -4.2), ...both(s => [at(cyl(.3, .3, .08, 14), s * 2.1, 5.17, -6.2)])]), GL());
  headlights(g, 1.6, 2.7, 7.0);
  const T = gunHouse(g, {w: 5.0, l: 5.2, h: 1.9, y: top + .1, z: 1.4, n: 2, gap: 1.35, cal: .4, blen: 5.6});
  P(g, cyl(2.2, 2.5, .5, 30), D(), 0, top, 1.4);
  const A = aaMount(g, 1.35, 0, 4.92, -5.5); P(T.tur, merged('A5s5a', () => both(s => [at(cyl(.03, .05, 2.6, 6), s * 1.9, 3.0, -2.2)])), D());
  g.userData = {muzzle: T.mzs[0], muzzles: [...T.mzs, ...sm, A.mz], turret: T.tur, turrets: [...sec, A.t], barrel: T.bar, anim: t => {
    T.tur.rotation.y = Math.sin(t * .3) * .3; sec.forEach((s, i) => { s.rotation.y = Math.sin(t * .7 + i * 2.5) * .6; }); A.t.rotation.y = t * .7;
  }};
  return g;
}

// T3 submarine tank: two torpedo-shaped pressure hulls on tracks, joined by a gun deck, tall conning fin aft
export function heavy_amphibious_tank() {
  const g = G(), X = 2.75;
  aTracks(g, 12.4, .95, X, 1.7, 7);
  const hull = gc('A5ha5h', () => loft([{z: -7.4, w: .9, h: .9}, {z: -6.4, w: 2.3, h: 2.2, n: 2.2}, {z: -3, w: 2.9, h: 2.7, n: 2.2}, {z: 4.2, w: 2.9, h: 2.7, n: 2.2}, {z: 6.6, w: 2.5, h: 2.3, n: 2.2}, {z: 7.4, w: 1.9, h: 1.8, n: 2.2}]));
  P(g, merged('A5ha5', () => both(s => [at(hull, s * X, 2.85, 0)])), M());
  P(g, merged('A5ha5r', () => both(s => [-4.8, -1.6, 1.6, 4.8].map(z => at(tor(1.42, .1, 30), s * X, 2.85, z, 0, 0, 0, 1.03, .97, 1)))), D());
  P(g, loft([{z: -5.4, w: 3.2, h: .8, y: 3.0, n: 4}, {z: -4.8, w: 4.0, h: 1.3, y: 3.1, n: 4}, {z: 1.6, w: 4.0, h: 1.3, y: 3.1, n: 4}, {z: 2.6, w: 3.2, h: .6, y: 3.0, n: 4}]), L());
  const t = [-1, 1].map(s => tubes(g, 2, .36, 1.6, s * X, 2.85, 6.4, false));
  P(g, merged('A5ha5p', () => both(s => [0, 1, 2, 3].map(i => at(sph(.16, 12, 8), s * (X + 1.32), 3.2, 1 + i * 1.0)))), GL());
  P(g, merged('A5ha5s', () => both(s => [at(lathe([[.8, -.3], [.95, -.34], [1.0, 0], [.92, .36], [.8, .38], [.8, -.3]], 24), s * X, 2.85, -7.5, Math.PI / 2), ...[0, 1].map(i => at(bx(.12, 1.9, .5), s * X, 2.85, -7.4, 0, 0, i * Math.PI / 2))])), L());
  const rot = [-1, 1].map(s => { const r = G(); r.position.set(s * X, 2.85, -7.75); g.add(r); P(r, merged('A5ha5sc', () => [at(sph(.22, 10, 8)), at(barrel(.11, .8, 8)), ...[0, 1, 2, 3].map(i => at(at(wing([[-.16, .1], [.12, .1], [.28, .74], [-.18, .74]], .08), 0, 0, 0, Math.PI / 2 + .4), 0, 0, 0, 0, 0, i * 1.571))]), ME()); return r; });
  P(g, gc('A5ha5f', () => vloft([{z: 3.4, w: 1.7, h: 3.0, n: 2.3}, {z: 4.95, w: 1.4, h: 2.5, n: 2.3}, {z: 5.35, w: .9, h: 1.7, n: 2.3}])), M(), 0, 0, -4.6);
  P(g, merged('A5ha5w', () => [at(bx(4.6, .2, .9), 0, 4.4, -4.7)]), M2()); // fin planes
  P(g, gc('A5ha5g', () => vloft([{z: 4.65, w: 1.56, h: 2.7, n: 2.3}, {z: 4.88, w: 1.5, h: 2.6, n: 2.3}])), GL(), 0, 0, -4.6);
  snorkel(g, 1.9, .2, X, 3.7, -6.4);
  const T = gunHouse(g, {w: 3.5, l: 3.6, h: 1.3, y: 4.75, z: .4, n: 2, gap: .85, cal: .25, blen: 4.6});
  P(g, gc('A5ha5b', () => lathe([[0, 0], [1.9, 0], [1.65, .4], [1.5, 1.1], [0, 1.1]], 30)), D(), 0, 3.7, .4); // gun ring above the pressure hulls and the fin
  const A = aaMount(T.tur, .62, 0, 1.36, -.7);
  g.userData = {muzzle: T.mzs[0], muzzles: [...T.mzs, ...t, A.mz], turret: T.tur, turrets: [A.t], barrel: T.bar, anim: k => { T.tur.rotation.y = Math.sin(k * .45) * .35; A.t.rotation.y = Math.sin(k) * 1.1; for (const r of rot) r.rotation.z = k * 6; }};
  return g;
}

// T2 howitzer: open gun on a slim carrier. Cab in front, gun shield, wide recoil spades on the ground behind
export function artillery_vehicle() {
  const g = G();
  aTracks(g, 8.0, .62, 1.4, .95, 6);
  P(g, loft([{z: -4.0, w: 2.0, h: .7, y: 1.3, n: 4}, {z: -3.7, w: 2.3, h: .9, y: 1.3, n: 4}, {z: 3.6, w: 2.3, h: .9, y: 1.3, n: 4}, {z: 4.1, w: 2.0, h: .5, y: 1.15, n: 4}]), M());
  P(g, merged('A5ar5m', () => both(s => [at(bx(1.0, .12, 7.4), s * 1.42, 1.42, 0)])), L());
  const cab = P(g, loft([{z: 1.9, w: 2.4, h: 1.1, y: 2.1, n: 3.6}, {z: 3.2, w: 2.4, h: 1.1, y: 2.1, n: 3.6}, {z: 3.95, w: 2.1, h: .55, y: 1.85, n: 3.4}]), L());
  glaze(g, cab, [2.39, 3.57, .82, .57, 1.7, .5], [2.26, 2.65, .85, .42]); headlights(g, .8, 1.55, 3.9);
  // spades: two braced arms spread behind the hull
  P(g, merged('A5ar5s', () => both(s => [rod(V3(s * .8, 1.3, -3.6), V3(s * 2.5, .5, -5.0), .2), rod(V3(s * .8, 1.0, -3.7), V3(s * 2.3, .4, -4.9), .11)])), ME());
  P(g, merged('A5ar5p', () => both(s => [at(bx(1.5, 1.0, .2), s * 2.6, .52, -5.1, .2, s * -.35)])), D());
  const T = G(); T.position.set(0, 1.78, -1.7); g.add(T);
  P(T, merged('A5ar5t', () => [at(cyl(1.15, 1.25, .3, 26), 0, .1), ...both(s => [at(loft([{z: -.7, w: .22, h: 1.1, y: .7, n: 4}, {z: .6, w: .22, h: 1.7, y: 1.0, n: 4}]), s * .62, 0, 0)])]), D());
  P(T, merged('A5ar5c', () => both(s => [at(wing([[.42, -.9], [1.75, -.75], [1.75, .35], [1.2, .95], [.42, .95]].map(([a, b]) => [a, b]), .16), 0, 1.35, .95, -Math.PI / 2 - .22, 0, 0, s, 1, 1)])), M()); // split gun shield
  const bar = G(); bar.position.set(0, 1.35, 0); bar.rotation.x = -.5; T.add(bar);
  P(bar, merged('A5ar5b', () => [at(barrel(.23, 7.2, 18), 0, 0, -.6), at(barrel(.32, 2.4, 18), 0, 0, -.4)]), ME());
  P(bar, merged('A5ar5d', () => [at(bx(.72, .72, 1.5), 0, 0, -1.2), at(barrel(.4, .7, 18), 0, 0, 5.9), ...both(s => [at(barrel(.12, 2.6, 10), s * .3, .3, -.5)])]), D());
  P(bar, merged('A5ar5r', () => [at(tor(.36, .08, 20), 0, 0, 5.4), at(tor(.36, .08, 20), 0, 0, 2.2)]), L());
  g.userData = {muzzle: muzzle(bar, 0, 0, 6.75), turret: T, barrel: bar, anim: t => { T.rotation.y = Math.sin(t * .35) * .3; bar.rotation.x = -.5 + Math.sin(t * .6) * .08; }};
  return g;
}

// T1 construction vehicle: six-wheeled crane truck, tall boom
export function builder_vehicle() {
  const g = G();
  aWheels(g, [-2.35, -.75, 2.2], 1.4, .62, .6);
  P(g, loft([{z: -3.3, w: 1.9, h: .8, y: 1.05, n: 4}, {z: 3.2, w: 1.9, h: .8, y: 1.05, n: 4}]), D());
  P(g, loft([{z: -3.4, w: 2.3, h: .36, y: 1.6, n: 4}, {z: .7, w: 2.3, h: .36, y: 1.6, n: 4}]), L());
  const cab = P(g, loft([{z: .9, w: 2.5, h: 1.5, y: 2.05, n: 3.4}, {z: 2.3, w: 2.5, h: 1.5, y: 2.05, n: 3.4, tt: .1}, {z: 3.1, w: 2.35, h: .9, y: 1.75, n: 3.4}, {z: 3.35, w: 2.1, h: .5, y: 1.55, n: 3.4}]), M());
  glaze(g, cab, [2.5, 2.7, .6, .8, 1.8, .6], [2.32, 1.65, .85, .5]);
  hazard(g, 1.9, .28, 0, 1.18, 3.3); hazard(g, 2.0, .28, 0, 1.6, -3.42, Math.PI);
  P(g, cyl(.13, .13, .22, 10), AMB(), .7, 2.9, 1.5);
  P(g, merged('A5bv5c', () => both(s => [at(cap(.27, .9, 14), s * .78, 2.02, -.1, Math.PI / 2)])), GL());
  P(g, merged('A5bv5d', () => both(s => [-.3, .3].map(z => at(tor(.28, .05, 16), s * .78, 2.02, -.1 + z)))), D());
  const N = nanoArm(g, 1.15, 0, 1.75, -1.9, -1.0, 1.75, 2.9, 1.7);
  g.userData = {muzzle: N.mz, turret: N.arm, barrel: N.b1, nano: N.tip, anim: t => { N.arm.rotation.y = Math.sin(t * .6) * .7; N.b1.rotation.x = -1.0 + Math.sin(t * 1.1) * .1; N.tip.scale.setScalar(1 + Math.sin(t * 9) * .2); }};
  return g;
}

// T1 anti-air half-track: narrow bonnet and wheels in front, tracks behind, wide twin gun mount with a radar dish
export function aa_vehicle() {
  const g = G(), q = G(); q.position.z = -1.35; g.add(q);
  aTracks(q, 4.2, .62, 1.4, .85, 3); aWheels(g, [2.5], 1.25, .62, .5);
  P(g, loft([{z: -3.6, w: 2.0, h: .8, y: 1.35, n: 4}, {z: -3.3, w: 2.5, h: 1.05, y: 1.4, n: 4}, {z: .6, w: 2.5, h: 1.05, y: 1.4, n: 4}, {z: 1.4, w: 1.7, h: .9, y: 1.35, n: 3.4}, {z: 3.1, w: 1.45, h: .75, y: 1.25, n: 3.2}, {z: 3.5, w: 1.1, h: .45, y: 1.2, n: 3}]), M());
  const cab = P(g, loft([{z: .1, w: 2.1, h: .5, y: 2.0, n: 3.6}, {z: .9, w: 2.1, h: .62, y: 2.0, n: 3.6}, {z: 1.5, w: 1.7, h: .3, y: 1.85, n: 3.6}]), L()); glaze(g, cab, [2.155, 1.2, .89, .46, 1.4, .4], [2.04, .6, .5, .26]);
  P(g, merged('A5aa5f', () => [...both(s => [at(loft([{z: -.85, w: .56, h: .14, y: 1.15, n: 4}, {z: -.4, w: .6, h: .18, y: 1.4, n: 4}, {z: .4, w: .6, h: .18, y: 1.4, n: 4}, {z: .85, w: .56, h: .14, y: 1.15, n: 4}], 14), s * 1.25, 0, 2.5), at(bx(.9, .12, 3.9), s * 1.42, 1.38, -1.45)])]), L());
  P(g, merged('A5aa5b2', () => both(s => [at(bx(.5, .14, .5), s * .86, 1.36, 2.5)])), D()); // fender brackets
  P(g, merged('A5aa5g', () => [0, 1, 2].map(i => at(cap(.045, .6, 8), 0, 1.12 + i * .13, 3.5 - i * .03, 0, 0, Math.PI / 2))), D()); headlights(g, .62, 1.5, 3.12);
  const T = G(); T.position.set(0, 1.9, -1.7); g.add(T);
  P(T, merged('A5aa5r', () => [at(cyl(1.0, 1.08, .3, 24), 0, .1), at(bx(.8, .5, 1.6), 0, .5, 0)]), D());
  P(T, loft([{z: -1.0, w: 1.0, h: .9, y: .85, n: 3.2}, {z: .6, w: 1.1, h: 1.0, y: .85, n: 3.2, tt: .2}, {z: .95, w: .7, h: .6, y: .8, n: 3}]), M());
  const bar = G(); bar.position.set(0, .95, .1); bar.rotation.x = -.6; T.add(bar); const mzs = [];
  P(bar, cyl(.16, .16, 2.4, 12), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  P(bar, merged('A5aa5b', () => both(s => [at(bx(.55, .8, 1.7), s * 1.3, 0, 0)])), L());
  P(bar, merged('A5aa5m', () => both(s => [-.17, .17].map(y => at(barrel(.07, 2.6, 8), s * 1.3, y, .7)))), ME());
  P(bar, merged('A5aa5n', () => both(s => [-.17, .17].map(y => at(barrel(.11, .35, 10), s * 1.3, y, 3.0)))), D());
  for (const s of [-1, 1]) mzs.push(muzzle(bar, s * 1.3, .17, 3.45), muzzle(bar, s * 1.3, -.17, 3.45));
  const dish = G(); dish.position.set(0, 1.35, -.8); T.add(dish); P(dish, cyl(.08, .1, .7, 8), ME(), 0, .2);
  { const k = G(); k.position.y = .85; k.rotation.x = -.3; dish.add(k); dishOn(k, .8); }
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T, barrel: bar, anim: t => { T.rotation.y = Math.sin(t * .8) * .6; dish.rotation.y = t * 2.4; bar.rotation.x = -.6 + Math.sin(t * 1.1) * .15; }};
  return g;
}

// ---- tier 1 anti-air (all four share one sign: bare light barrels with amber tips, pointing at the sky) ----
// T1 flak robot: no head, no arms. A drum-fed four-barrel flak cluster stands where the torso should be
export function flak_bot() {
  const g = G(), body = G(); g.add(body);
  const legs = both(s => [aLeg(body, s * .78, 1.95, .82, {pad: L()})]);
  P(body, loft([{z: -.85, w: 1.5, h: .7, y: 2.1, n: 3.2}, {z: .8, w: 1.6, h: .75, y: 2.1, n: 3.2}, {z: 1.05, w: 1.1, h: .45, y: 2.1, n: 3}]), D());
  const T = G(); T.position.y = 2.42; body.add(T);
  P(T, lathe([[0, 0], [1.0, 0], [1.18, .22], [1.18, .5], [.9, .78], [0, .82]], 26), M());
  P(T, merged('A5fbb', () => both(s => [at(bx(.3, 1.35, 1.15), s * .92, .98, -.05)])), L()); // cradle cheeks
  P(T, merged('A5fbd', () => both(s => [at(cyl(.52, .52, .5, 20), s * 1.32, .95, -.15, 0, 0, Math.PI / 2)])), D()); // ammo drums
  P(T, merged('A5fbe', () => both(s => [at(cyl(.34, .34, .54, 16), s * 1.32, .95, -.15, 0, 0, Math.PI / 2)])), ME());
  P(T, merged('A5fbv', () => [at(cap(.07, .8, 8), 0, .42, 1.12, 0, 0, Math.PI / 2)]), GL());
  const bar = G(); bar.position.set(0, 1.2, 0); bar.rotation.x = -1.3; T.add(bar);
  P(bar, merged('A5fbk', () => [at(bx(1.2, 1.0, 1.2), 0, 0, -.05), at(cyl(.2, .2, 1.9, 12), 0, 0, 0, 0, 0, Math.PI / 2)]), D());
  const q = both(s => [-.24, .24].map(y => [s * .34, y]));
  P(bar, merged('A5fbg', () => q.flatMap(([x, y]) => [at(barrel(.1, 2.5, 10), x, y, .45), at(barrel(.15, .5, 10), x, y, .45)])), L());
  P(bar, merged('A5fbt', () => q.map(([x, y]) => at(barrel(.17, .42, 12), x, y, 2.6))), AMB());
  P(bar, bx(1.05, .8, .16), M(), 0, 0, 1.55);
  const mzs = q.map(([x, y]) => muzzle(bar, x, y, 3.1));
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T, barrel: bar, anim: (t, w = 1) => { T.rotation.y = Math.sin(t * .9) * .3; gait(body, legs, t, 3.4, .34, w); bar.rotation.x = -1.3 + Math.sin(t * 1.2) * .1; }};
  return g;
}
// T1 anti-air buggy: open tube frame on four big wheels, long twin guns on a post over the rear axle
export function aa_buggy() {
  const g = G();
  aWheels(g, [-1.75, 1.75], 1.35, .68, .62);
  P(g, loft([{z: -2.5, w: 1.0, h: .5, y: 1.05, n: 3.4}, {z: -2.0, w: 1.5, h: .62, y: 1.05, n: 3.4}, {z: .9, w: 1.5, h: .62, y: 1.05, n: 3.4}, {z: 2.4, w: .95, h: .5, y: 1.0, n: 3.2}, {z: 2.95, w: .7, h: .25, y: .95, n: 3}]), M());
  P(g, merged('A5bgr', () => [...both(s => [rod(V3(s * .72, 1.3, 1.2), V3(s * .6, 2.25, .45), .075, 8), rod(V3(s * .6, 2.25, .45), V3(s * .6, 2.25, -.5), .075, 8), rod(V3(s * .6, 2.25, -.5), V3(s * .75, 1.3, -.95), .075, 8), rod(V3(s * .7, 1.1, 1.75), V3(s * 1.2, .72, 1.75), .1, 8), rod(V3(s * .7, 1.1, -1.75), V3(s * 1.2, .72, -1.75), .1, 8)]), rod(V3(-.6, 2.25, .45), V3(.6, 2.25, .45), .075, 8), rod(V3(-.6, 2.25, -.5), V3(.6, 2.25, -.5), .075, 8)]), ME());
  P(g, merged('A5bgs', () => both(s => [at(bx(.5, .8, .2), s * .34, 1.7, -.35, -.15), at(bx(.5, .16, .55), s * .34, 1.42, 0)])), D()); // seats
  P(g, merged('A5bgf', () => both(s => [1.75, -1.75].map(z => at(loft([{z: -.75, w: .6, h: .1, y: 1.3, n: 4}, {z: -.3, w: .64, h: .12, y: 1.52, n: 4}, {z: .3, w: .64, h: .12, y: 1.52, n: 4}, {z: .75, w: .6, h: .1, y: 1.3, n: 4}], 14), s * 1.32, 0, z)))), L());
  P(g, merged('A5bgfs', () => both(s => [1.75, -1.75].map(z => at(bx(.75, .1, .3), s * .95, 1.42, z)))), D());
  headlights(g, .5, 1.42, 2.1); P(g, merged('A5bgl', () => both(s => [at(sph(.08, 8, 6), s * .55, 1.1, -2.42)])), TL());
  const T = G(); T.position.set(0, 1.35, -1.55); g.add(T);
  P(T, merged('A5bgp', () => [at(cyl(.5, .6, .25, 20), 0, .08), at(cyl(.2, .28, 1.2, 14), 0, .7)]), D());
  P(T, merged('A5bgy', () => both(s => [at(bx(.14, .7, .7), s * .34, 1.45, 0)])), M());
  const bar = G(); bar.position.set(0, 1.6, 0); bar.rotation.x = -1.3; T.add(bar);
  P(bar, merged('A5bgk', () => [at(bx(.46, .55, 1.5), 0, 0, -.2), at(cyl(.13, .13, .95, 10), 0, 0, 0, 0, 0, Math.PI / 2), ...both(s => [at(cyl(.3, .3, .34, 16), s * .62, 0, -.35, 0, 0, Math.PI / 2), at(cyl(.1, .1, .6, 8), s * .4, 0, -.35, 0, 0, Math.PI / 2)])]), D());
  P(bar, merged('A5bgg', () => both(s => [at(barrel(.085, 3.1, 10), s * .15, .02, .4), at(barrel(.13, .7, 10), s * .15, .02, .4)])), L()); P(bar, merged('A5bgt', () => both(s => [at(barrel(.14, .4, 12), s * .15, .02, 3.2)])), AMB());
  P(bar, merged('A5bgi', () => [at(tor(.34, .05, 22), 0, .62, .35), at(cyl(.035, .035, .5, 6), 0, .36, .35)]), GL()); // ring sight
  const mzs = both(s => [muzzle(bar, s * .15, .02, 3.7)]);
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T, barrel: bar, anim: t => { T.rotation.y = Math.sin(t * 1.0) * .7; bar.rotation.x = -1.3 + Math.sin(t * 1.3) * .14; }};
  return g;
}
