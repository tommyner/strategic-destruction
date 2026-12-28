// Aegis Union ships and submarines: classic grey warships with big turrets, round-hulled subs.
// Owned by the air-and-naval agent. Waterline at y = 0 (ships), centre at y = 0 (subs). Faces +z.
import * as THREE from 'three';
import {P, G, toon, glow, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {fanGeo, mg, cg, mz, V3, limb, stAt, xAt, belt, missile, NL, vloft} from './air_a.js';

const AC = {main: 0x4f7fc4, light: 0xd8dee6, dark: 0x2c3340, metal: 0x8d96a3, glow: 0x7fe6ff};
const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal);
const HULL = () => toon(0x8996a6), DECK = () => toon(0x4a5363), BOOT = () => toon(0x8a3a35), WIN = () => toon(0x1d3550);
const GLA = () => glow(AC.glow), SUB = () => toon(0x34435a), ORG = () => toon(0xf08a3c);
export const box = (w, h, d) => cg(`bx${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));

// hull scaled from the original destroyer lines; returns stations and deck height
export function hull(par, Lg, B, H) {
  const sz = Lg / 25.2, sw = B / 5.4, sh = H / 3;
  const st = [{z: -12, w: 4.6, h: 2.6, y: .6, n: 3, tb: .3}, {z: -8, w: 5.4, h: 3, y: .5, n: 3, tb: .4}, {z: 4, w: 5.4, h: 3, y: .5, n: 3, tb: .5}, {z: 9, w: 4, h: 3.1, y: .7, n: 3, tb: .7}, {z: 12, w: 1.4, h: 3.3, y: .9, n: 3, tb: .9}, {z: 13.2, w: .1, h: 3.2, y: 1.1, n: 3, tb: .9}]
    .map(s => ({...s, z: s.z * sz, w: s.w * sw, h: s.h * sh, y: s.y * sh}));
  P(par, loft(st, 32), HULL());
  const dy = 2.02 * sh;
  deck(par, st, dy - .1, DECK(), -11.92 * sz, 12.7 * sz, .34);
  belt(par, st, 0, .34 * sh, BOOT(), .06);
  belt(par, st, dy - .3 * sh, .12, D(), .095, -11.5 * sz, 12.6 * sz);
  for (const sx of [-1, 1]) P(par, cg('hawse', () => cyl(.18, .18, .1, 12)), D(), sx * xAtBow(st, 11 * sz, dy - .5), dy - .5, 11 * sz, 0, 0, Math.PI / 2);
  // running gear: twin shafts with screws, twin rudders
  P(par, mg(`gear${Lg}_${B}_${H}`, () => [-1, 1].flatMap(s => [[fanGeo(5, .1, .55, .34, .5), s * 1.25 * sw, -1.05 * sh, -11.1 * sz], [cyl(.12, .1, .5, 10), s * 1.25 * sw, -1.05 * sh, -11.0 * sz, Math.PI / 2], [cyl(.06, .06, 2.4 * sz, 8), s * 1.25 * sw, -.93 * sh, -9.9 * sz, Math.PI / 2 - .1]])), toon(0xb08a4a));
  P(par, mg(`rud${Lg}_${B}_${H}`, () => [-1, 1].map(s => [fin([[0, .4], [-.95 * sh, .25], [-.95 * sh, -.5], [0, -.6]], .16), s * 1.25 * sw, -.6 * sh, -11.8 * sz])), D());
  return {st, dy, sz, sw, sh};
}
export const xAtBow = (st, z, y) => { const s = stAt(st, z), hh = s.h / 2, yy = Math.abs(y - s.y) / hh; return s.w / 2 * (1 - (s.tb || 0) * Math.max(0, -(y - s.y) / hh)) * Math.sqrt(Math.max(0, 1 - yy ** 3)); };

// flat deck plate following a hull loft at height y
export function deck(par, st, y, mat, z0 = -1e9, z1 = 1e9, th = .14) {
  const a = Math.max(z0, st[0].z), b = Math.min(z1, st[st.length - 1].z), R = [];
  for (let i = 0; i <= 18; i++) { const z = a + (b - a) * i / 18; R.push([Math.max(.05, xAt(stAt(st, z), y - .16) - .04), z]); }
  return P(par, wing([...R, ...R.slice().reverse().map(([x, z]) => [-x, z])], th), mat, 0, y);
}

// gun turret: barbette, sloped gun house, barrels with blast bags + muzzle brakes, rangefinder ears
export function turret(par, x, y, z, ry, s, nb, blen) {
  const t = G(); t.position.set(x, y, z); t.rotation.order = 'YXZ'; t.rotation.y = ry; // 'YXZ': a rear turret keeps its turn after baking
  par.add(t);
  P(t, cyl(1.3 * s, 1.35 * s, .3 * s, 24), D(), 0, .15 * s);
  P(t, loft([{z: -1.5 * s, w: 2.0 * s, h: 1.0 * s, y: .65 * s, n: 3.5}, {z: -1.2 * s, w: 2.6 * s, h: 1.27 * s, y: .715 * s, n: 3.5}, {z: .8 * s, w: 2.6 * s, h: 1.27 * s, y: .715 * s, n: 3.5}, {z: 1.55 * s, w: 2.1 * s, h: .8 * s, y: .52 * s, n: 3.5}]), L());
  P(t, loft([{z: -1.3 * s, w: 2.2 * s, h: .12 * s, y: 1.37 * s, n: 6}, {z: .7 * s, w: 2.3 * s, h: .12 * s, y: 1.37 * s, n: 6}]), M());
  for (const sx of [-1, 1]) P(t, cap(.14 * s, .5 * s, 8), D(), sx * 1.35 * s, 1.0 * s, -.5 * s, 0, 0, Math.PI / 2);
  P(t, cyl(.18 * s, .2 * s, .3 * s, 10), D(), .5 * s, 1.45 * s, -.6 * s);
  const bg = G(); bg.position.set(0, .78 * s, 1.35 * s); t.add(bg);
  const ms = [], X = Array.from({length: nb}, (_, i) => (i - (nb - 1) / 2) * .62 * s), k = `${s}_${nb}_${blen}`;
  P(bg, mg('atb' + k, () => X.map(x => [barrel(.13 * s, blen, 14), x, 0, .3 * s])), ME());
  P(bg, mg('atd' + k, () => X.flatMap(x => [[barrel(.24 * s, .55 * s, 14), x], [barrel(.17 * s, .42 * s, 14), x, 0, blen - .05 * s]])), D());   // blast bags + muzzle brakes
  for (const xo of X) {
    ms.push(mz(bg, xo, 0, blen + .42 * s));
  }
  return {t, bg, ms};
}
export function ciws(par, x, y, z) {
  const c = G(); c.position.set(x, y, z); par.add(c);
  // two meshes only: small loose parts would be left out on a big ship
  P(c, mg('cwA', () => [[cyl(.45, .52, .65, 16), 0, .325], [cap(.38, .45, 12), 0, 1.0]]), L());
  P(c, mg('cwB', () => [[cyl(.56, .62, .2, 16), 0, .1], [cyl(.24, .24, .55, 12), 0, .7, .32, Math.PI / 2], [barrel(.1, 1.15, 8), 0, .7, .5]]), D());
  mz(c, 0, .7, 1.75).userData.wt = ['flak', 'mg'];
  return c;
}
export function radarBar(par, x, y, z, w) {
  const r = G(); r.position.set(x, y, z); par.add(r);
  P(r, mg('rbr' + w, () => [[cyl(.12, .16, .7, 10), 0, .05], [loft([{z: -.08, w, h: .45, y: .55, n: 6}, {z: .08, w, h: .45, y: .55, n: 6}])]]), L());
  P(r, loft([{z: -.12, w: w * .9, h: .12, y: .55, n: 6}, {z: -.06, w: w * .9, h: .12, y: .55, n: 6}]), D());
  return r;
}
export function mast(par, x, y, z, h, yard) {
  const bw = yard * .45 - .25, bh = h * .45; // post, yard and its two braces in one mesh
  P(par, mg(`mst${h}_${yard}`, () => [[vloft([{z: 0, w: .7, h: .7}, {z: h, w: .25, h: .25}])], [cyl(.05, .05, yard, 6), 0, h * .7, 0, 0, 0, Math.PI / 2], ...[-1, 1].map(s => [cyl(.04, .04, Math.hypot(bw, bh), 6), s * (bw / 2 + .25), h * .475, 0, 0, 0, -s * Math.atan2(bw, bh)])]), D(), x, y, z);
  P(par, NL(), glow(0xffffff), x, y + h + .1, z);
}
export const lifeboat = (par, x, y, z) => { P(par, cap(.35, 1.6, 10), ORG(), x, y, z, Math.PI / 2); P(par, box(.5, .15, 1.8), L(), x, y + .32, z); };
export function vls(par, x, y, z, nx, nz, cell = .55) {
  P(par, box(nx * cell + .2, .2, nz * cell + .2), D(), x, y + .1, z);
  P(par, mg(`vls${nx}_${nz}_${cell}`, () => { const q = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) q.push([box(cell * .8, .06, cell * .8), (i - (nx - 1) / 2) * cell, 0, (j - (nz - 1) / 2) * cell]); return q; }), ME(), x, y + .22, z);
  mz(par, x, y + .5, z).userData.wt = ['missile'];
}
// depth-charge rack over the stern: two rails with four drums and a launch marker
export function dcRack(par, x, y, z, drum, trim, s = 1) {
  const r = G(); r.position.set(x, y, z); r.scale.setScalar(s); r.rotation.x = -.1; par.add(r);
  P(r, mg('dcR', () => [-1, 1].flatMap(q => [[box(.1, .1, 2.6), q * .42, .22, 0], [box(.1, .9, .1), q * .42, .1, 1.1], [box(.1, .7, .1), q * .42, 0, -.9]])), D());
  P(r, mg('dcD', () => [0, 1, 2, 3].map(i => [cyl(.3, .3, .74, 14), 0, .58, .9 - i * .64, 0, 0, Math.PI / 2])), drum);
  P(r, mg('dcB', () => [0, 1, 2, 3].flatMap(i => [-1, 1].map(q => [cyl(.32, .32, .08, 14), q * .22, .58, .9 - i * .64, 0, 0, Math.PI / 2]))), trim);
  mz(r, 0, .6, -1.5).userData.wt = ['depth_charge']; return r;
}
export const roll = (b, t, k = 1) => { b.rotation.z = Math.sin(t * .9) * .025 * k; b.rotation.x = Math.sin(t * .6) * .008 * k; };

// ---------------- ships ----------------
// tug-style construction tender with a nano-lathe crane
export function builder_boat() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 18, 6.4, 2.8);
  P(b, loft([{z: 1, w: 4.2, h: 1.6, y: dy + .8, n: 5}, {z: 5, w: 4.0, h: 1.6, y: dy + .8, n: 5}, {z: 5.6, w: 3.2, h: 1.4, y: dy + .7, n: 5}]), L());
  const wh = [{z: 2, w: 3.6, h: 1.4, y: dy + 2.3, n: 5}, {z: 4.4, w: 3.6, h: 1.4, y: dy + 2.3, n: 5}, {z: 4.9, w: 3.0, h: .9, y: dy + 2.05, n: 5}];
  P(b, loft(wh), L()); belt(b, wh, dy + 2.45, .45, WIN(), .05);
  P(b, box(4.2, .14, 3.2), M(), 0, dy + 3.05, 3.3);
  mast(b, 0, dy + 3.1, 3.0, 2.2, 1.8);
  const rad = radarBar(b, 0, dy + 4.4, 3.0, 1.4);
  for (const sx of [-1, 1]) {
    P(b, vloft([{z: 0, w: .7, h: .7}, {z: 1.8, w: .55, h: .55}]), M(), sx * 1.2, dy + 1.6, .5);
    P(b, cyl(.3, .3, .2, 12), D(), sx * 1.2, dy + 3.45, .5);
    for (let i = 0; i < 5; i++) { const z = -6 + i * 2.6; P(b, cg('fend', () => tor(.32, .14, 14)), D(), sx * (xAtBow(st, z, dy - .5) + .05), dy - .55, z, 0, Math.PI / 2); }
  }
  P(b, tor(.7, .3, 16), D(), 0, dy - .3, 9.2, Math.PI / 2 - .3);
  for (const [x, z, c] of [[-1.3, -6, M], [1.2, -6.4, L], [-1.2, -4.2, L]]) { P(b, box(1.6, 1.1, 1.6), c(), x, dy + .6, z); P(b, box(1.66, .12, 1.66), D(), x, dy + .9, z); }
  const crane = G(); crane.position.set(0, dy, -2.2); b.add(crane);
  P(crane, cyl(.9, 1.1, .7, 18), M(), 0, .35);
  P(crane, cyl(.6, .6, .8, 14), L(), 0, 1.1);
  const arm = G(); arm.position.set(0, 1.4, 0); crane.add(arm);
  limb(arm, V3(0, 0, 0), V3(0, 3.0, -3.3), .26, toon(0xf2c14e));
  limb(arm, V3(0, 3.0, -3.3), V3(0, 2.0, -5.0), .2, ME());
  P(arm, sph(.32, 12, 8), D(), 0, 3.0, -3.3);
  P(arm, cyl(.26, .14, .5, 12), D(), 0, 1.85, -5.2, -2.4);
  P(arm, sph(.18, 10, 8), GLA(), 0, 1.65, -5.4);
  P(arm, tor(.3, .05, 16), GLA(), 0, 1.72, -5.35, -2.4);
  const tip = mz(arm, 0, 1.6, -5.5);
  g.userData = {muzzle: tip, nano: tip, turret: crane, anim: t => { roll(b, t, 1.3); rad.rotation.y = t * 2; crane.rotation.y = Math.sin(t * .5) * .6; }};
  return g;
}

// fast patrol boat: deck gun, wheelhouse, twin MGs, launch at the stern
export function patrol_boat() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 20, 4.2, 2.2);
  const wh = [{z: -3, w: 3.0, h: 1.8, y: dy + .9, n: 4}, {z: 1.0, w: 3.0, h: 1.8, y: dy + .9, n: 4}, {z: 2.4, w: 2.6, h: .9, y: dy + .45, n: 4}];
  P(b, loft(wh), L()); belt(b, wh, dy + 1.3, .4, WIN(), .05, -2.8);
  P(b, box(3.2, .12, 4.0), M(), 0, dy + 1.85, -1.0);
  mast(b, 0, dy + 1.9, -1.0, 2.4, 2.0);
  const rad = radarBar(b, 0, dy + 3.6, -1.0, 1.5);
  P(b, sph(.3, 12, 8), L(), .8, dy + 2.2, -2.4);
  const gun = turret(b, 0, dy, 5.2, 0, .5, 1, 2.4);
  const mgs = [];
  for (const sx of [-1, 1]) {
    const m = G(); m.position.set(sx * 1.1, dy, -4.6); b.add(m); mgs.push(m);
    P(m, cyl(.08, .1, .9, 8), D(), 0, .45);
    P(m, box(.3, .3, .8), D(), 0, .95, .1);
    P(m, barrel(.05, 1.1), ME(), 0, .95, .4);
    P(m, box(.6, .5, .06), ME(), 0, 1.0, .25);
  }
  P(b, loft([{z: -9.2, w: 1.2, h: .5, y: dy + .35}, {z: -8.6, w: 1.5, h: .6, y: dy + .4}, {z: -6.8, w: 1.5, h: .6, y: dy + .4}, {z: -6.2, w: .8, h: .4, y: dy + .4}]), ORG());
  P(b, box(.8, .2, 1.2), D(), 0, dy + .75, -7.9);
  for (const sx of [-1, 1]) P(b, cyl(.2, .2, .1, 10), D(), sx * .7, .7, -9.4, Math.PI / 2);
  for (const sx of [-1, 1]) dcRack(b, sx * 1.35, dy, -8.0, toon(0x59626f), toon(0xf2c14e), .62);
  g.userData = {muzzle: gun.ms[0], muzzles: [gun.ms[0], ...mgs.map(m => mz(m, 0, .95, 1.5))], turret: gun.t, barrel: gun.bg, turrets: [gun.t], anim: t => {
    roll(b, t, 1.6); b.rotation.x = -.02 + Math.sin(t * 1.3) * .012; rad.rotation.y = t * 2.5; gun.t.rotation.y = Math.sin(t * .6) * .5;
  }};
  return g;
}

// destroyer: bow gun, VLS, radar mast, funnel, aft gun, CIWS, torpedo tubes
export function destroyer() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 28, 5.8, 3.2);
  const s1 = [{z: -4.5, w: 3.6, h: 2.4, y: dy + 1.2, n: 4}, {z: 3.0, w: 3.8, h: 2.6, y: dy + 1.3, n: 4}, {z: 3.8, w: 3.2, h: 2.2, y: dy + 1.1, n: 4}];
  P(b, loft(s1), L()); belt(b, s1, dy + .7, .1, D(), .05);
  const s2 = [{z: -.4, w: 3.2, h: 1.4, y: dy + 3.2, n: 4}, {z: 2.6, w: 3.4, h: 1.5, y: dy + 3.2, n: 4}, {z: 3.1, w: 2.8, h: 1.1, y: dy + 3.1, n: 4}];
  P(b, loft(s2), L()); belt(b, s2, dy + 3.45, .4, WIN(), .05, .4);
  P(b, box(4.6, .14, 1.0), M(), 0, dy + 3.95, 2.3);
  P(b, vloft([{z: 0, w: 1.4, h: 1.4}, {z: 2.6, w: .6, h: .6}]), D(), 0, dy + 3.9, .6);
  mast(b, 0, dy + 6.4, .6, 1.8, 2.4);
  const rad = radarBar(b, 0, dy + 7.0, .6, 2.2);
  for (const sx of [-1, 1]) P(b, sph(.35, 12, 8), L(), sx * .85, dy + 6.0, .6);
  P(b, vloft([{z: 2.4, w: 1.6, h: 2.2}, {z: 4.4, w: 1.3, h: 1.9}, {z: 4.6, w: 1.2, h: 1.8}]), M(), 0, 0, -2.8);
  P(b, vloft([{z: 4.45, w: 1.32, h: 1.92}, {z: 4.65, w: 1.22, h: 1.82}]), D(), 0, 0, -2.8);
  const fwd = turret(b, 0, dy, 8.6, 0, .85, 1, 3.6), aft = turret(b, 0, dy, -9.8, Math.PI, .85, 1, 3.6);
  vls(b, 0, dy, 5.6, 3, 4);
  const c1 = ciws(b, 0, dy + 2.6, -3.8), c2 = ciws(b, 0, dy + 2.6, 3.1);
  c2.scale.setScalar(.75); c2.position.y = dy + 4.0; c2.position.z = 2.25;
  for (const sx of [-1, 1]) {
    lifeboat(b, sx * 2.1, dy + 1.8, -1.6);
    const tt = G(); tt.position.set(sx * 2.0, dy, -6.2); tt.rotation.y = sx * 1.2; b.add(tt);
    P(tt, cyl(.3, .35, .3, 12), D(), 0, .15);
    for (let i = 0; i < 3; i++) P(tt, barrel(.13, 2.0), ME(), (i - 1) * .3, .45, -.8);
  }
  for (const sx of [-1, 1]) dcRack(b, sx * 1.1, dy, -12.1, toon(0x59626f), toon(0xf2c14e), .9);
  g.userData = {muzzle: fwd.ms[0], muzzles: [fwd.ms[0], aft.ms[0]], turret: fwd.t, barrel: fwd.bg, turrets: [fwd.t, aft.t], anim: t => {
    roll(b, t); rad.rotation.y = t * 1.6; fwd.t.rotation.y = Math.sin(t * .5) * .5; aft.t.rotation.y = Math.PI + Math.sin(t * .4) * .4;
  }};
  return g;
}

// cruiser: superfiring twin turrets, phased-array block, tall mast, twin funnels
export function cruiser() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 36, 7.2, 3.6);
  const s1 = [{z: -3.5, w: 5.0, h: 3.0, y: dy + 1.5, n: 4}, {z: 5.0, w: 5.2, h: 3.0, y: dy + 1.5, n: 4}, {z: 5.8, w: 4.4, h: 2.6, y: dy + 1.3, n: 4}];
  // midship wings: overhanging sponson decks that carry the close-in guns
  P(b, wing([[-3.2, 6.2], [3.2, 6.2], [5.6, 2.6], [5.6, -3.6], [3.2, -6.6], [-3.2, -6.6], [-5.6, -3.6], [-5.6, 2.6]], .6), HULL(), 0, dy + .1);
  P(b, wing([[-3.0, 5.9], [3.0, 5.9], [5.2, 2.5], [5.2, -3.5], [3.0, -6.3], [-3.0, -6.3], [-5.2, -3.5], [-5.2, 2.5]], .1), DECK(), 0, dy + .4);
  P(b, mg('cruS', () => [-1, 1].flatMap(s => [-2.4, .8].map(z => [fin([[0, -.8], [0, .8], [-1.5, .3], [-1.5, -.3]], .3), s * 4.1, dy, z, 0, 0, s * -.75]))), D());
  P(b, loft(s1), L()); belt(b, s1, dy + 1.0, .12, D(), .05);
  const s2 = [{z: -1.2, w: 4.0, h: 2.6, y: dy + 4.3, n: 4}, {z: 4.4, w: 4.2, h: 2.6, y: dy + 4.3, n: 4}, {z: 5.0, w: 3.4, h: 2.0, y: dy + 4.1, n: 4}];
  P(b, loft(s2), L()); belt(b, s2, dy + 4.9, .45, WIN(), .05, 3);
  P(b, box(5.8, .14, 1.2), M(), 0, dy + 5.65, 3.9);
  for (const [x, z, ry] of [1, -1].flatMap(s => [[s * 2.06, .1, s * Math.PI / 2], [s * 2.08, 2.2, s * Math.PI / 2]])) {
    const p = G(); p.position.set(x, dy + 4.2, z); p.rotation.y = ry; b.add(p);
    P(p, cg('arr', () => cyl(.95, .95, .14, 8)), M(), 0, 0, 0, Math.PI / 2, 0, Math.PI / 8);
    P(p, cg('arr2', () => cyl(.7, .7, .16, 8)), D(), 0, 0, .02, Math.PI / 2, 0, Math.PI / 8);
  }
  P(b, vloft([{z: 0, w: 1.8, h: 1.8}, {z: 3.4, w: .7, h: .7}]), D(), 0, dy + 5.6, 1.6);
  mast(b, 0, dy + 9.0, 1.6, 2.2, 3.2);
  const rad = radarBar(b, 0, dy + 9.6, 1.6, 2.8);
  const dish = G(); dish.position.set(0, dy + 7.4, -.75); b.add(dish); P(b, cyl(.12, .22, 2.0, 10), D(), 0, dy + 6.5, -.75);
  P(dish, lathe([[0, 0], [.9, .2], [1.0, .38], [0, .12]], 20), L(), 0, 0, 0, Math.PI / 2.3);
  const s3 = [{z: -9, w: 4.0, h: 2.2, y: dy + 1.1, n: 4}, {z: -3.4, w: 4.2, h: 2.2, y: dy + 1.1, n: 4}];
  P(b, loft(s3), L());
  for (const z of [-4.6, -7.2]) { P(b, vloft([{z: 2.2, w: 1.5, h: 2.0}, {z: 4.6, w: 1.25, h: 1.7}]), M(), 0, 0, z); P(b, vloft([{z: 4.5, w: 1.28, h: 1.73}, {z: 4.75, w: 1.2, h: 1.62}]), D(), 0, 0, z); }
  const A = turret(b, 0, dy, 12.2, 0, 1.0, 2, 4.4);
  P(b, cyl(1.5, 1.6, 1.1, 24), HULL(), 0, dy + .55, 7.8);
  const B = turret(b, 0, dy + 1.1, 7.8, 0, 1.0, 2, 4.4);
  const X = turret(b, 0, dy, -12.6, Math.PI, 1.0, 2, 4.4);
  vls(b, 0, dy, 10.0 - 0.4, 4, 2); vls(b, 0, dy, -10.0, 4, 2);
  ciws(b, 4.4, dy + .4, 1.4); ciws(b, -4.4, dy + .4, 1.4); ciws(b, 0, dy + 2.2, -9.4).scale.setScalar(.85);
  for (const sx of [-1, 1]) {
    lifeboat(b, sx * 2.8, dy + 2.2, 0); lifeboat(b, sx * 2.35, dy + 1.9, -6.0);
    const ml = G(); ml.position.set(sx * 2.4, dy, -14.3); ml.rotation.y = sx * .5; b.add(ml);
    P(ml, box(1.6, .9, 1.9), ME(), 0, .4, 0);
    for (let i = 0; i < 2; i++) P(ml, cyl(.3, .3, 2.4, 12), D(), (i - .5) * .7, .9, 0, Math.PI / 2 - .3);
  }
  g.userData = {muzzle: A.ms[0], muzzles: [...A.ms, ...B.ms, ...X.ms], turret: A.t, barrel: A.bg, turrets: [A.t, B.t, X.t], anim: t => {
    roll(b, t, .8); rad.rotation.y = t * 1.4; dish.rotation.y = -t * .9;
    const a = Math.sin(t * .45) * .5; A.t.rotation.y = a; B.t.rotation.y = a; X.t.rotation.y = Math.PI - a * .8;
  }};
  return g;
}

// battleship: three triple turrets, tower bridge, big funnel, secondary turrets
export function battleship() {
  const g = G(), b = G(); g.add(b);
  const {st, dy} = hull(b, 46, 9.5, 4.4);
  belt(b, st, dy - 1.5, .9, toon(0x76828f), .1, -16, 17);
  // anti-torpedo bulges: the beam swells amidships
  { const bu = [{z: -14.5, w: .5, h: 1.0, y: .5}, {z: -11, w: 2.6, h: 2.6, y: .4, n: 3}, {z: 7.5, w: 2.6, h: 2.6, y: .4, n: 3}, {z: 13, w: .4, h: 1.0, y: .6}]; for (const sx of [-1, 1]) { P(b, loft(bu), HULL(), sx * 4.9); belt(b, bu, 1.35, .14, M(), .06, -11.5, 8.5).position.x = sx * 4.9; } }
  const l1 = [{z: -7, w: 6.6, h: 2.6, y: dy + 1.3, n: 4}, {z: 5.5, w: 6.8, h: 2.6, y: dy + 1.3, n: 4}, {z: 6.4, w: 5.8, h: 2.2, y: dy + 1.1, n: 4}];
  P(b, loft(l1), L()); belt(b, l1, dy + 1.1, .14, D(), .05);
  const l2 = [{z: -2.5, w: 5.0, h: 2.2, y: dy + 3.7, n: 4}, {z: 4.2, w: 5.2, h: 2.2, y: dy + 3.7, n: 4}, {z: 4.9, w: 4.4, h: 1.8, y: dy + 3.5, n: 4}];
  P(b, loft(l2), L()); belt(b, l2, dy + 4.1, .3, WIN(), .05, 1.5);
  const l3 = [{z: -.8, w: 3.8, h: 2.0, y: dy + 5.8, n: 4}, {z: 3.6, w: 4.0, h: 2.0, y: dy + 5.8, n: 4}, {z: 4.1, w: 3.2, h: 1.6, y: dy + 5.6, n: 4}];
  P(b, loft(l3), L());
  const l4 = [{z: .4, w: 3.0, h: 1.4, y: dy + 7.5, n: 4}, {z: 3.2, w: 3.2, h: 1.4, y: dy + 7.5, n: 4}, {z: 3.7, w: 2.6, h: 1.0, y: dy + 7.4, n: 4}];
  P(b, loft(l4), L()); belt(b, l4, dy + 7.7, .4, WIN(), .05);
  P(b, box(5.6, .16, 1.4), M(), 0, dy + 6.85, 3.0);
  const rf = G(); rf.position.set(0, dy + 8.6, 1.6); b.add(rf);
  P(rf, mg('bbRange', () => [[cyl(.75, .9, .9, 16), 0, 0], [cap(.24, 4.0, 10), 0, .3, 0, 0, 0, Math.PI / 2]]), L());
  for (const sx of [-1, 1]) P(rf, cyl(.3, .3, .2, 12), D(), sx * 2.2, .3, 0, 0, 0, Math.PI / 2);
  P(b, vloft([{z: 0, w: 1.3, h: 1.3}, {z: 4.2, w: .45, h: .45}]), D(), 0, dy + 8.1, 1.6);
  mast(b, 0, dy + 12.2, 1.6, 1.6, 3.6);
  const rad = radarBar(b, 0, dy + 12.8, 1.6, 3.2);
  const fun = G(); fun.position.set(0, dy + 2.6, -3.6); fun.rotation.x = -.12; b.add(fun);
  P(fun, vloft([{z: 0, w: 2.6, h: 3.4}, {z: 4.2, w: 2.2, h: 3.0}, {z: 4.6, w: 2.1, h: 2.9}]), M());
  P(fun, vloft([{z: 4.5, w: 2.15, h: 2.95}, {z: 4.9, w: 2.0, h: 2.8}]), D());
  for (const sx of [-1, 1]) P(fun, cyl(.06, .06, 4.6, 6), D(), sx * 1.15, 2.3, -1.3);
  P(b, cyl(2.1, 2.2, .5, 28), HULL(), 0, dy + .16, 15.6); P(b, cyl(2.1, 2.2, .5, 28), HULL(), 0, dy + .16, -14.8);
  const A = turret(b, 0, dy + .45, 15.6, 0, 1.45, 3, 7.2);
  P(b, cyl(2.1, 2.2, 1.9, 28), HULL(), 0, dy + .92, 9.8);
  const B2 = turret(b, 0, dy + 1.9, 9.8, 0, 1.45, 3, 7.2);
  const X = turret(b, 0, dy + .45, -14.8, Math.PI, 1.45, 3, 7.2);
  const sec = [];
  for (const sx of [-1, 1]) for (const z of [7.4, -8.6]) { P(b, cyl(1.1, 1.2, .4, 20), HULL(), sx * 3.75, dy + .1, z > 0 ? 8.0 : z); const q = turret(b, sx * 3.75, dy + .28, z > 0 ? 8.0 : z, sx * Math.PI / 2, .8, 2, 2.6); q.t.userData.arc = z > 0 ? [sx * 1.33, 1.5] : [sx * 1.85, 1.6]; sec.push(q); }
  const aa = ciws(B2.t, 0, 2.05, -.5); aa.scale.setScalar(1.4); // on the roof of the raised turret: free all round
  for (const sx of [-1, 1]) { lifeboat(b, sx * 2.7, dy + 2.6, -4.3); P(b, cyl(.3, .3, .5, 12), glow(0xfff4c0), sx * 2.7, dy + 7.0, 4.2, Math.PI / 2); }
  const crane = G(); crane.position.set(0, dy, -10.8); b.add(crane);
  P(crane, mg('bbCrane', () => [[cyl(.4, .5, 2.2, 12), 0, 1.1], [cyl(.12, .2, 3.76, 8), 0, 2.8, -1.7, -1.13]]), D());
  g.userData = {muzzle: A.ms[1], muzzles: [...A.ms, ...B2.ms, ...X.ms, ...sec.flatMap(s => s.ms)], turret: A.t, barrel: A.bg, turrets: [A.t, B2.t, X.t, ...sec.map(s => s.t), aa], anim: t => {
    roll(b, t, .6); rad.rotation.y = t * 1.2;
    const a = Math.sin(t * .4) * .45; A.t.rotation.y = a; B2.t.rotation.y = a; X.t.rotation.y = Math.PI - a;
    const e = Math.max(0, Math.sin(t * .7)) * .2; A.bg.rotation.x = -e; B2.bg.rotation.x = -e; X.bg.rotation.x = -e;
  }};
  return g;
}

// ---------------- submarines ----------------

// T1 anti-air launch: short tubby hull, cabin aft, a raised gun tub with four sky-pointing barrels on the foredeck
export function aa_boat() {
  const g = G(), b = G(); g.add(b);
  const {dy} = hull(b, 13.5, 4.4, 2.2), AM = () => glow(0xffb43a);
  const wh = [{z: -4.4, w: 2.5, h: 1.5, y: dy + .7, n: 4}, {z: -2.0, w: 2.6, h: 1.7, y: dy + .8, n: 4}, {z: -1.4, w: 2.2, h: 1.1, y: dy + .5, n: 4}];
  P(b, loft(wh), L()); belt(b, wh, dy + 1.15, .4, WIN(), .05, -3.8); P(b, box(2.7, .14, 2.5), M(), 0, dy + 1.68, -3.1);
  mast(b, 0, dy + 1.7, -3.9, 1.7, 1.5); const rad = radarBar(b, 0, dy + 3.0, -3.9, 1.3);
  P(b, mg('aabT', () => [[lathe([[0, 0], [1.45, 0], [1.2, .5], [1.55, 1.0], [1.55, 1.35], [1.4, 1.35], [1.3, .95], [0, .9]], 26)]]), HULL(), 0, dy, 1.4);
  P(b, mg('aabR', () => [[tor(1.52, .09, 30), 0, 0, 0, Math.PI / 2]]), M(), 0, dy + 1.32, 1.4);
  const T = G(); T.position.set(0, dy + .95, 1.4); b.add(T);
  P(T, mg('aabP', () => [[cyl(.85, .95, .25, 22), 0, .1, 0], ...[-1, 1].map(s => [box(.18, 1.2, .8), s * .66, .75, 0])]), D());
  const bar = G(); bar.position.set(0, 1.15, 0); bar.rotation.x = -1.3; T.add(bar); const q = [-1, 1].flatMap(s => [-.2, .2].map(y => [s * .33, y]));
  P(bar, mg('aabK', () => [[box(1.05, .8, 1.1), 0, 0, -.1], [cyl(.15, .15, 1.5, 10), 0, 0, 0, 0, 0, Math.PI / 2]]), M());
  P(bar, mg('aabG', () => q.flatMap(([x, y]) => [[barrel(.085, 2.7, 10), x, y, .4], [barrel(.13, .6, 10), x, y, .4]])), L()); P(bar, mg('aabA', () => q.map(([x, y]) => [barrel(.145, .4, 12), x, y, 2.75])), AM());
  P(bar, box(1.0, .7, .12), D(), 0, 0, 1.5);
  const ms = q.map(([x, y]) => mz(bar, x, y, 3.25));
  for (const s of [-1, 1]) P(b, cap(.3, .8, 10), ORG(), s * 1.5, dy + .35, -1.2, Math.PI / 2);
  g.userData = {muzzle: ms[0], muzzles: ms, turret: T, barrel: bar, anim: t => { roll(b, t, 1.7); rad.rotation.y = t * 2.6; T.rotation.y = Math.sin(t * .8) * .7; bar.rotation.x = -1.3 + Math.sin(t * 1.1) * .12; }};
  return g;
}
