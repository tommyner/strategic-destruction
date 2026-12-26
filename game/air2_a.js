// Aegis Union, round 3 aircraft: heavy lifter builder, stealth bomber, sky fortress.
// Owned by the air-and-naval agent. Centre at the origin, faces +z (starboard is -x).
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {AC, mg, fanGeo, cg, mz, V3, limb, stAt, band, belt, wings2, fins2, pylon, bomb, missile, nozzle, canopy, flyBob, pulse, bay, NL, navLights, vloft} from './air_a.js';
import {turret, ciws, radarBar, vls, box} from './sea_a.js';

const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal), YE = () => toon(AC.band);
const GLA = () => glow(AC.glow), GS = () => glass(0x9fd8ff), WIN = () => toon(0x1d3550), STL = () => toon(0x3c4a60), ARM = () => toon(0x8996a6);
const seq = n => Array.from({length: n}, (_, i) => i);

// horizontal ducted lift fan (thrust down): shroud, guide vanes, glowing floor ring; returns the spinning rotor group
function liftFan(par, x, y, z, R, H, shroud = L(), lip = M()) {
  const d = G(); d.position.set(x, y, z); par.add(d); const k = `${R}_${H}`;
  P(d, cg('lfS' + k, () => lathe([[R, -H / 2], [R * 1.16, -H * .42], [R * 1.24, 0], [R * 1.18, H * .4], [R * 1.05, H / 2], [R, H * .3], [R, -H / 2]], 36)), shroud);
  P(d, cg('lfL' + k, () => tor(R * 1.09, R * .075, 36).rotateX(Math.PI / 2)), lip, 0, H * .5, 0);
  P(d, cg('lfG' + k, () => tor(R * 1.05, R * .05, 36).rotateX(Math.PI / 2)), GLA(), 0, -H * .5, 0);
  P(d, mg('lfV' + k, () => [...seq(3).map(i => [box(R * 2.02, H * .16, R * .07), 0, -H * .22, 0, 0, i * Math.PI / 3, 0]), [cyl(R * .24, R * .16, H * .7, 16), 0, -H * .05, 0]]), D());
  const f = G(); f.position.y = H * .16; d.add(f);
  P(f, cg(`lfB${R}`, () => fanGeo(9, R * .18, R * .97, R * .26, .42).clone().rotateX(-Math.PI / 2)), ME()); P(f, cg(`lfH${R}`, () => lathe([[0, -R * .08], [R * .24, -R * .08], [R * .2, R * .12], [0, R * .24]], 16)), lip);
  return {d, f};
}

// ---------------- T2 construction aircraft: twin-boom quad-fan lifter with two nano arms ----------------
export function adv_builder_plane() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -6.4, w: 1.4, h: 1.2, y: .6, n: 3}, {z: -4.6, w: 3.2, h: 2.6, y: .2, n: 3.4}, {z: 3.4, w: 3.4, h: 2.9, n: 3.4}, {z: 5.6, w: 2.8, h: 2.3, y: -.1, n: 3}, {z: 7.2, w: 1.2, h: 1.0, y: -.35}];
  P(b, loft(st, 32), M()); for (const z of [4.0, .8, -3]) band(b, st, z, D()); belt(b, st, -.35, .22, L(), .06, -5.8, 6.8);
  canopy(b, 0, .35, 5.2, 1.18, .95, 1.75, GS(), D(), [-.3, .25]);
  // cross wings to four lift fans
  const fans = [];
  for (const [z, y] of [[3.0, .75], [-3.6, .95]]) {
    P(b, wing([[-4.6, -.7], [-4.6, .6], [-1, 1.0], [1, 1.0], [4.6, .6], [4.6, -.7], [1, -1.0], [-1, -1.0]], .5), L(), 0, y, z);
    for (const sx of [-1, 1]) fans.push(liftFan(b, sx * 6.2, y, z, 1.75, 1.25));
  }
  for (const sx of [-1, 1]) {   // nacelle beams joining front and rear fans
    P(b, loft([{z: -3.1, w: .5, h: .5}, {z: -1.4, w: .9, h: .8}, {z: .8, w: .9, h: .8}, {z: 1.2, w: .5, h: .5}]), YE(), sx * 6.2, .85, 0);
    P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * 8.4, .95, 3.0);
    P(b, fin([[0, .8], [2.4, -.8], [2.4, -1.8], [0, -1.5]], .2), M(), sx * 1.15, 1.0, -4.8, 0, 0, -sx * .3); P(b, fin([[1.95, -.5], [2.42, -.82], [2.42, -1.8], [1.95, -1.72]], .24), YE(), sx * 1.15, 1.0, -4.8, 0, 0, -sx * .3);
  }
  // cargo spine: material drums under a frame, and the fabricator core
  P(b, mg('abDr', () => [-.62, .62].flatMap(x => [-3.0, -1.35].map(z => [cyl(.52, .52, 1.45, 16), x, 1.75, z, Math.PI / 2]))), ME()); P(b, mg('abDs', () => [-.62, .62].flatMap(x => [-3.0, -1.35].map(z => [cyl(.55, .55, .2, 16), x, 1.75, z, Math.PI / 2]))), YE());
  P(b, cyl(.75, .95, .5, 20), D(), 0, 1.55, .9); P(b, sph(.55, 18, 12), GLA(), 0, 1.85, .9); P(b, tor(.72, .1, 24), L(), 0, 1.85, .9, Math.PI / 2);
  // skids
  for (const sx of [-1, 1]) { limb(b, V3(sx * 1.35, -2.35, -2.6), V3(sx * 1.35, -2.35, 1.6), .13, D()); for (const z of [-1.9, .9]) limb(b, V3(sx * 1.0, -1.1, z), V3(sx * 1.35, -2.35, z), .1, ME()); }
  // two nano arms under the chin
  const arms = [-1, 1].map(sx => {
    const a = G(); a.position.set(sx * 1.0, -1.15, 3.4); b.add(a); P(a, sph(.38, 14, 10), D()); const e = V3(sx * .75, -1.0, 1.7), w = V3(sx * .25, -1.7, 3.6);
    limb(a, V3(0, 0, 0), e, .2, YE()); P(a, sph(.28, 14, 10), D(), e.x, e.y, e.z); limb(a, e, w, .15, L());
    const h = G(); h.position.copy(w); h.rotation.x = .55; h.scale.setScalar(1.35); a.add(h); P(h, cg('abE', () => lathe([[0, 0], [.24, 0], [.28, .22], [.15, .65], [0, .66]], 14).rotateX(Math.PI / 2)), ME()); P(h, tor(.32, .055, 18), GLA(), 0, 0, .38); P(h, sph(.14, 10, 8), GLA(), 0, 0, .7);
    return {a, tip: mz(h, 0, 0, .9)};
  });
  P(b, mg('abLm', () => [-.7, .7].map(x => [cyl(.2, .2, .1, 12), x, -.95, 6.05, Math.PI / 2])), glow(0xfff4c0));
  g.userData = {muzzle: arms[0].tip, muzzles: arms.map(a => a.tip), nano: arms[0].tip, nanos: arms.map(a => a.tip), anim: t => {
    flyBob(b, t, .4); fans.forEach((f, i) => { f.f.rotation.y = (i % 2 ? -1 : 1) * t * 16; }); arms.forEach((a, i) => { a.a.rotation.x = Math.sin(t * 1.3 + i * 1.7) * .13; a.a.rotation.y = Math.sin(t * .9 + i) * .14; });
  }};
  return g;
}

// ---------------- T3 stealth bomber: smooth kite wing, buried engines, canted tails, open bay ----------------
export function stealth_bomber() {
  const g = G(), b = G(); g.add(b);
  const R = [[0, 10.4], [2.0, 7.4], [12.6, -4.8], [12.6, -6.2], [8.0, -5.0], [4.6, -7.6], [1.6, -6.0], [0, -7.2]], full = [...R, ...R.slice(1, -1).reverse().map(([x, z]) => [-x, z])];
  P(b, wing(full, .62), STL());
  wings2(b, [[2.1, 6.95], [12.4, -4.95], [12.4, -5.4], [2.1, 6.2]], .12, M(), 0, .3); wings2(b, [[4.9, -7.2], [8.0, -4.72], [12.2, -5.85], [12.2, -5.55], [8.0, -4.3], [4.7, -6.8]], .1, D(), 0, .3);
  wings2(b, [[4.6, 2.2], [9.6, -3.6], [8.2, -3.9], [4.6, -5.6]], .08, toon(0x465670), 0, .32);
  const st = [{z: -6.4, w: 1.6, h: .5, y: .2}, {z: -3.5, w: 4.2, h: 1.7, y: .3, n: 2.6}, {z: 2.5, w: 4.0, h: 2.2, y: .3, n: 2.5}, {z: 6.2, w: 2.6, h: 1.6, y: .2}, {z: 9.0, w: 1.2, h: .75, y: .06}, {z: 10.7, w: .12, h: .12}];
  P(b, loft(st, 32), STL()); for (const z of [7.6, 3.4, -1.6]) band(b, st, z, D());
  canopy(b, 0, .95, 5.4, .82, .52, 1.6, GS(), D(), [-.25, .3]);
  const noz = [];
  for (const sx of [-1, 1]) {
    const en = [{z: -7.2, w: 1.6, h: .5, y: .38, n: 4}, {z: -4.2, w: 2.0, h: 1.2, y: .45, n: 3.4}, {z: .8, w: 1.9, h: 1.25, y: .45, n: 3.4}, {z: 2.4, w: 1.6, h: 1.0, y: .42, n: 4}];
    P(b, loft(en), STL(), sx * 3.0); band(b, en, 2.2, M(), sx * 3.0, .14, .05); band(b, en, -2.8, D(), sx * 3.0);
    P(b, loft([{z: 2.3, w: 1.3, h: .7, y: .48, n: 4}, {z: 2.48, w: 1.3, h: .7, y: .48, n: 4}]), D(), sx * 3.0);
    const gl = P(b, loft([{z: -7.34, w: 1.3, h: .26, y: .4, n: 6}, {z: -7.1, w: 1.3, h: .26, y: .4, n: 6}]), glow(AC.hot), sx * 3.0); noz.push({id: sx, userData: {glow: gl}});
    P(b, fin([[0, -3.0], [2.6, -5.8], [2.6, -7.0], [0, -6.4]], .22), STL(), sx * 4.5, .2, 0, 0, 0, -sx * .55); P(b, fin([[2.15, -5.3], [2.62, -5.82], [2.62, -7.0], [2.15, -6.9]], .26), M(), sx * 4.5, .2, 0, 0, 0, -sx * .55);
    P(b, cap(.05, 1.6, 6), GLA(), sx * 1.3, 1.02, -1.0, Math.PI / 2);
  }
  navLights(b, 12.6, .1, -5.2);
  // belly fairing + bay with two heavy and four medium bombs
  const bombBay = bay(b, -.86, -4.4, 4.2, 1.15, .85, D(), STL(), M());
  P(b, loft([{z: -5.6, w: 1.4, h: .5, y: -.3, n: 4}, {z: -4.5, w: 2.7, h: 1.05, y: -.32, n: 5}, {z: 4.3, w: 2.7, h: 1.05, y: -.32, n: 5}, {z: 6.2, w: 1.2, h: .4, y: -.2, n: 4}]), STL());
  const BB = toon(AC.bomb), BY = YE();
  for (const sx of [-1, 1]) { bomb(b, sx * .52, -1.36, 2.1, 1.1, BB, BY); bomb(b, sx * .52, -1.3, -1.0, .8, BB, BY); bomb(b, sx * .52, -1.3, -3.25, .72, BB, BY); }
  g.userData = {muzzle: bombBay, muzzles: [mz(b, -.52, -1.9, 1), mz(b, .52, -1.9, 1)], bombBay, anim: t => { flyBob(b, t, .45); pulse(noz, t); }};
  return g;
}

// ---------------- T4 sky fortress: armoured flying battleship on six lift fans ----------------
export function sky_fortress() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -19, w: 3.6, h: 2.6, y: .4, n: 3}, {z: -15.5, w: 7.4, h: 5.0, y: .2, n: 3.4}, {z: 9, w: 8.4, h: 5.8, n: 3.6}, {z: 15, w: 6.4, h: 4.6, y: -.1, n: 3.2}, {z: 19, w: 3.0, h: 2.4, y: -.4, n: 2.8}, {z: 20.6, w: .8, h: .8, y: -.6}];
  P(b, loft(st, 38), L()); for (const z of [15.6, 10.4, 2.6, -5.4, -12.6]) band(b, st, z, D(), 0, .16, .08);
  belt(b, st, -.1, 1.2, M(), .18, -16, 16.5); belt(b, st, -.1, .16, GLA(), .3, -15, 15.5); belt(b, st, 1.6, .14, D(), .07, -16, 15);
  // nose: armoured glass bridge below, twin sensor eyes
  canopy(b, 0, .3, 17.4, 1.55, 1.25, 2.5, GS(), D(), [-.15, .2, .55]);
  // three crossbeams carrying six lift fans
  const fans = [];
  for (const [z, sw] of [[10.6, 9.0], [-1.6, 9.9], [-13.2, 9.0]]) {
    P(b, loft([{z: -1.5, w: sw * 2 - 4.6, h: 1.0, n: 6}, {z: -.6, w: sw * 2 - 4.2, h: 1.7, n: 6}, {z: .8, w: sw * 2 - 4.2, h: 1.7, n: 6}, {z: 1.6, w: sw * 2 - 4.6, h: 1.0, n: 6}]), ARM(), 0, .3, z);
    for (const sx of [-1, 1]) { fans.push(liftFan(b, sx * sw, .3, z, 2.9, 2.2)); P(b, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * (sw + 3.62), .3, z); }
  }
  // side galleries: gun balconies between the fans
  const cw = [], sidez = [4.6, -7.4];
  for (const sx of [-1, 1]) {
    for (const z of sidez) { P(b, loft([{z: -1.7, w: 1.6, h: .9, n: 4}, {z: -1.1, w: 2.8, h: 1.5, n: 4}, {z: 1.1, w: 2.8, h: 1.5, n: 4}, {z: 1.7, w: 1.6, h: .9, n: 4}]), M(), sx * 4.9, .1, z); const q = turret(b, sx * 5.2, .8, z, sx * 1.35, .72, 2, 2.6); q.ry = sx * 1.35; cw.push(q); }
  }
  // weapons deck
  P(b, loft([{z: -15.5, w: 4.4, h: 1.0, y: 2.7, n: 5}, {z: -13.8, w: 5.8, h: 1.3, y: 2.85, n: 5}, {z: 11.8, w: 5.8, h: 1.3, y: 2.95, n: 5}, {z: 13.6, w: 4.2, h: .9, y: 2.6, n: 5}]), toon(0x4a5363));
  const dy = 3.55, S = 1.35;
  const A = turret(b, 0, dy, 9.4, 0, S, 3, 6.4); P(b, cyl(2.0, 2.15, 1.6, 28), ARM(), 0, dy + .75, 3.9); const B = turret(b, 0, dy + 1.55, 3.9, 0, S, 3, 6.4), X = turret(b, 0, dy, -11.6, Math.PI, S, 3, 5.8);
  // command tower
  const T = (z0, z1, w, h, y, mat = L()) => { const s = [{z: z0, w: w * .9, h: h + .5, y: y + h / 2 - .3, n: 6}, {z: z0 + .5, w, h: h + .6, y: y + h / 2 - .3, n: 6}, {z: z1 - 1.1, w, h: h + .6, y: y + h / 2 - .3, n: 6}, {z: z1, w: w * .68, h: h * .8 + .5, y: y + h * .4 - .3, n: 5}]; P(b, loft(s), mat); return s; };
  const t1 = T(-7.6, 1.2, 4.6, 2.2, dy); belt(b, t1, dy + 1.1, .14, GLA(), .06);
  const t2 = T(-5.6, -.2, 3.6, 2.0, dy + 2.2); belt(b, t2, dy + 3.45, .42, GLA(), .06, -3.2); P(b, loft([{z: -4.2, w: 6.0, h: .2, y: dy + 4.3, n: 6}, {z: -.8, w: 6.0, h: .2, y: dy + 4.3, n: 6}]), M());
  T(-4.8, -1.2, 2.4, 1.4, dy + 4.3); P(b, vloft([{z: 0, w: 1.1, h: 1.1}, {z: 2.6, w: .4, h: .4}]), D(), 0, dy + 5.6, -3.0); const rad = radarBar(b, 0, dy + 8.1, -3.0, 3.2); P(b, NL(), glow(0xffffff), 0, dy + 9.1, -3.0);
  for (const sx of [-1, 1]) { ciws(b, sx * 2.3, dy + 4.35, -3.0).scale.setScalar(1.2); vls(b, sx * 1.55, dy + 2.18, -6.5, 2, 3, .5); }
  // tail: twin fins, four main engines
  const noz = [];
  for (const sx of [-1, 1]) {
    P(b, fin([[0, 2.4], [5.2, -2.6], [5.2, -5.0], [0, -4.0]], .36), M(), sx * 2.5, 1.9, -14.6, 0, 0, -sx * .24); P(b, fin([[4.4, -1.85], [5.22, -2.62], [5.22, -5.0], [4.4, -4.86]], .4), L(), sx * 2.5, 1.9, -14.6, 0, 0, -sx * .24);
    for (const y of [1.2, -.7]) { P(b, loft([{z: -19.6, w: 1.5, h: 1.5}, {z: -17.8, w: 1.9, h: 1.8}, {z: -14, w: 1.5, h: 1.3}]), ARM(), sx * 1.5, y); noz.push(nozzle(b, sx * 1.5, y, -19.5, .72, 1.1, ME(), AC.hot, D())); }
  }
  // belly: bay of bombs, ventral turret, landing lights
  P(b, loft([{z: -10.4, w: 1.6, h: .5, y: -2.4, n: 4}, {z: -8.9, w: 3.3, h: .9, y: -2.5, n: 5}, {z: 1.7, w: 3.3, h: .9, y: -2.5, n: 5}, {z: 3.2, w: 1.6, h: .5, y: -2.6, n: 4}]), ARM()); // belly fairing round the bay
  const bombBay = bay(b, -2.98, -8.6, 1.4, 1.5, 1.1, D(), L(), M()), BB = toon(AC.bomb), BY = YE();
  for (const z of [-6.8, -3.6, -.4]) for (const sx of [-1, 1]) bomb(b, sx * .72, -3.42, z, 1.0, BB, BY);
  const vt = G(); vt.position.set(0, -2.75, 8.2); vt.rotation.z = Math.PI; b.add(vt); const V = turret(vt, 0, 0, 0, 0, 1.05, 2, 4.4);
  P(b, mg('sfLi', () => seq(4).flatMap(i => [-1, 1].map(s => [sph(.16, 8, 6), s * 2.2, 0, -14 + i * 1.3]))), GLA(), 0, -2.35, 0);
  const all = [A, B, X, V];
  g.userData = {muzzle: A.ms[1], muzzles: [...A.ms, ...B.ms, ...X.ms, ...cw.flatMap(q => q.ms), ...V.ms, mz(b, 1.55, dy + 3, -6.5), mz(b, -1.55, dy + 3, -6.5)], turret: A.t, barrel: A.bg, turrets: [...all, ...cw].map(q => q.t), bombBay, anim: t => {
    b.position.y = Math.sin(t * .7) * .25; b.rotation.z = Math.sin(t * .45) * .015; rad.rotation.y = t * 1.2; fans.forEach((f, i) => { f.f.rotation.y = (i % 2 ? -1 : 1) * t * 11; }); pulse(noz, t, 12);
    const a = Math.sin(t * .4) * .45; A.t.rotation.y = a; B.t.rotation.y = a; X.t.rotation.y = Math.PI - a; V.t.rotation.y = -a; cw.forEach((q, i) => { q.t.rotation.y = q.ry + Math.sin(t * .6 + i) * .35; });
  }};
  return g;
}
