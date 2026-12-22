// Vex Collective defences and sensors: hex bases, angular-smooth armour, gold trim, orange glow.
import * as THREE from 'three';
import {P, G, toon, glow, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {V3, vloft, mz, clamp01, ease, rbox, rod, dish, noseGeo, pingRing, uplinkRig} from './defense_a.js';

export const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e, panel: 0x3a1c24};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
const GL = () => glow(VC.glow), HEX = Math.PI / 6;
const mirror = (pts, sx) => sx > 0 ? pts : pts.map(([x, z]) => [-x, z]).reverse();
const blink = (m, t, rate = 2, ph = 0) => m.scale.setScalar(Math.sin(t * rate + ph) > 0 ? 1 : .35);

// chamfered hex plinth with gold trim band and a glowing seam on top
function hexPad(par, r, h, y = 0, mat = GR(), ry = HEX) {
  P(par, lathe([[0, 0], [r, 0], [r, h * .6], [r * .86, h], [0, h]], 6), mat, 0, y, 0, 0, ry);
  P(par, lathe([[r * 1.012, h * .16], [r * 1.012, h * .4], [r * .95, h * .4], [r * .95, h * .16]], 6), AU(), 0, y, 0, 0, ry);
  P(par, lathe([[r * .76, h - .03], [r * .81, h - .03], [r * .81, h + .04], [r * .76, h + .04]], 6), GL(), 0, y, 0, 0, ry);
}
// angular armoured pod (length along z) with tapered top
const pod = (len, w, h, y = 0) => loft([{z: -len / 2, w: w * .55, h: h * .6, y, tt: .35, n: 3}, {z: -len / 2 + len * .2, w, h, y, tt: .4, n: 3}, {z: len / 2 - len * .25, w: w * .92, h: h * .92, y, tt: .45, n: 3}, {z: len / 2, w: w * .45, h: h * .45, y, n: 3}]);
const spire = (r, h) => lathe([[0, 0], [r, 0], [r * .3, h * .9], [0, h]], 4);

// ---------- SHORT RANGE ----------
export function mg_turret() {
  const g = G();
  hexPad(g, 2.8, 1.1);
  P(g, lathe([[0, 0], [1.3, 0], [1.0, .7], [0, .7]], 6), D(), 0, 1.1, 0, 0, HEX);
  const tur = G(); tur.position.y = 1.8; g.add(tur);
  P(tur, loft([{z: -1.8, w: 1.2, h: .7, y: .5, tt: .35}, {z: -1.2, w: 2.3, h: 1.2, y: .55, tt: .35}, {z: .7, w: 2.1, h: 1.1, y: .55, tt: .4}, {z: 1.3, w: 1.2, h: .7, y: .5, tt: .4}, {z: 1.5, w: .5, h: .4, y: .5}]), M());
  P(tur, loft([{z: .4, w: 1.3, h: .18, y: .98, n: 3}, {z: 1.1, w: .7, h: .12, y: .82, n: 3}]), GL());
  P(tur, fin([[0, -.2], [1.0, -1.1], [1.0, -1.5], [0, -1.3]], .14), AU(), 0, 1.0);
  for (const sx of [-1, 1]) P(tur, loft([{z: -1.0, w: .35, h: .5, n: 3}, {z: .6, w: .4, h: .55, n: 3}, {z: .9, w: .2, h: .3, n: 3}]), GR(), sx * 1.2, .45);
  const bar = G(); bar.position.set(0, .45, 1.2); tur.add(bar);
  P(bar, cyl(.42, .42, .9, 6), GR(), 0, 0, .3, Math.PI / 2);
  const spin = G(); spin.position.z = .7; bar.add(spin);
  const bg = barrel(.07, 2.2, 8);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P(spin, bg, ME(), Math.cos(a) * .24, Math.sin(a) * .24, 0); }
  P(spin, cyl(.36, .36, .14, 6), AU(), 0, 0, 1.7, Math.PI / 2);
  P(spin, cyl(.33, .33, .14, 6), D(), 0, 0, 2.15, Math.PI / 2);
  g.userData = {muzzle: mz(bar, 0, 0, 3.0), turret: tur, barrel: bar, footprint: [5, 5],
    anim: t => { spin.rotation.z = t * 12; tur.rotation.y = Math.sin(t * 1.1) * 1.1; bar.rotation.x = -.06 + Math.sin(t * 1.7) * .08; }};
  return g;
}

export function cannon_turret() {
  const g = G();
  hexPad(g, 3.2, 1.2);
  const tur = G(); tur.position.y = 1.2; g.add(tur);
  P(tur, cyl(1.7, 1.9, .35, 6), D(), 0, .17, 0, 0, HEX);
  P(tur, loft([{z: -2.2, w: 1.8, h: .6, y: .8, tt: .4, n: 3}, {z: -1.6, w: 3.2, h: 1.1, y: .85, tt: .45, n: 3}, {z: 1.0, w: 2.9, h: 1.0, y: .85, tt: .45, n: 3}, {z: 2.0, w: 1.4, h: .5, y: .8, n: 3}]), M());
  P(tur, loft([{z: -1.6, w: 1.6, h: .2, y: 1.38, n: 3}, {z: .9, w: 1.2, h: .16, y: 1.34, n: 3}]), GR());
  for (const sx of [-1, 1]) {
    P(tur, fin([[0, -1.0], [1.0, -2.0], [1.0, -2.4], [0, -2.1]], .14), AU(), sx * 1.0, 1.15, 0, 0, 0, sx * -.5);
    P(tur, cap(.07, 1.0, 8), GL(), sx * 1.2, .7, -2.0, Math.PI / 2);
  }
  const bar = G(); bar.position.set(0, .9, 1.6); tur.add(bar);
  P(bar, rbox(1.0, .8, 1.2, 3, .1), GR());
  for (const sx of [-1, 1]) P(bar, loft([{z: 0, w: .22, h: .55, n: 4}, {z: 4.6, w: .22, h: .55, n: 4}, {z: 5.0, w: .1, h: .3, n: 4}]), D(), sx * .28);
  for (let i = 0; i < 3; i++) P(bar, tor(.5, .08, 6), GL(), 0, 0, 1.4 + i * 1.25);
  P(bar, barrel(.12, 4.4, 8), ME(), 0, 0, .4);
  g.userData = {muzzle: mz(bar, 0, 0, 5.2), turret: tur, barrel: bar, footprint: [6.5, 6.5],
    anim: t => { tur.rotation.y = Math.sin(t * .8) * .8; bar.rotation.x = -.05 + Math.sin(t * 1.2) * .06; }};
  return g;
}

export function missile_turret() {
  const g = G();
  hexPad(g, 2.9, 1.0);
  P(g, lathe([[0, 0], [1.0, 0], [.7, 1.6], [.85, 1.9], [0, 1.9]], 6), GR(), 0, 1.0, 0, 0, HEX);
  P(g, lathe([[.82, 1.0], [.86, 1.0], [.86, 1.15], [.82, 1.15]], 6), GL(), 0, 1.0, 0, 0, HEX);
  const tur = G(); tur.position.y = 2.9; g.add(tur);
  P(tur, lathe([[0, -.5], [.85, 0], [.65, .5], [0, .62]], 6), M(), 0, 0, 0, 0, HEX);
  P(tur, sph(.22, 12, 8), GL(), 0, .1, .7);
  P(tur, fin([[0, .1], [1.1, -.6], [1.1, -.9], [0, -.6]], .12), AU(), 0, .5);
  const bar = G(); bar.rotation.x = -.3; tur.add(bar);
  const muzzles = [];
  for (const sx of [-1, 1]) {
    const p = G(); p.position.set(sx * .7, 0, 0); p.rotation.z = sx * .22; bar.add(p);
    P(p, wing(mirror([[0, 1.0], [2.1, .5], [2.1, -1.1], [0, -1.4]], sx), .16), M());
    P(p, wing(mirror([[1.9, .45], [2.15, .45], [2.15, -1.05], [1.9, -1.05]], sx), .18), AU());
    for (let j = 0; j < 3; j++) {
      const x = sx * (.45 + j * .55);
      P(p, cap(.15, 1.5, 8), GR(), x, -.24, -.2, Math.PI / 2);
      P(p, noseGeo, AU(), x, -.24, .62).scale.setScalar(.75);
      P(p, cyl(.1, .1, .05, 8), GL(), x, -.24, -1.18, Math.PI / 2);
      muzzles.push(mz(p, x, -.24, 1.1));
    }
  }
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [5.5, 5.5],
    anim: t => { tur.rotation.y = Math.sin(t * .9) * 1.0; bar.rotation.x = -.3 + Math.sin(t * 1.3) * .1; }};
  return g;
}

// ---------- MID RANGE ----------
export function heavy_cannon_turret() {
  const g = G();
  hexPad(g, 4.6, .9);
  hexPad(g, 3.6, 1.2, .9);
  const tur = G(); tur.position.y = 2.1; g.add(tur);
  P(tur, cyl(2.4, 2.6, .4, 6), D(), 0, .2, 0, 0, HEX);
  P(tur, loft([{z: -3.0, w: 2.6, h: .9, y: 1.1, tt: .45, n: 3}, {z: -2.3, w: 4.6, h: 1.6, y: 1.15, tt: .45, n: 3}, {z: 1.4, w: 4.2, h: 1.5, y: 1.15, tt: .5, n: 3}, {z: 2.6, w: 2.2, h: .8, y: 1.05, n: 3}, {z: 2.9, w: 1, h: .3, y: 1}]), M());
  P(tur, loft([{z: -2.6, w: 1.4, h: .3, y: 1.95, n: 3}, {z: 1.2, w: 1.0, h: .25, y: 1.9, n: 3}, {z: 1.8, w: .4, h: .1, y: 1.8, n: 3}]), GR());
  P(tur, loft([{z: 1.2, w: 2.2, h: .18, y: 1.72, n: 3}, {z: 2.2, w: 1.0, h: .12, y: 1.4, n: 3}]), GL());
  for (const sx of [-1, 1]) {
    P(tur, fin([[0, -1.2], [1.5, -2.6], [1.5, -3.1], [0, -2.8]], .16), AU(), sx * 1.5, 1.6, 0, 0, 0, sx * -.55);
    P(tur, wing(mirror([[1.9, 1.2], [2.5, .4], [2.5, -2.0], [1.9, -2.4]], sx), .2), GR(), 0, .8);
    for (let i = 0; i < 3; i++) P(tur, cap(.07, .6, 6), GL(), sx * (.4 + i * .4), .9, -3.0, Math.PI / 2);
  }
  const bar = G(); bar.position.set(0, 1.15, 2.2); tur.add(bar);
  P(bar, rbox(2.6, 1.0, 1.4, 3, .12), GR());
  const muzzles = [];
  for (const bx of [-.75, .75]) {
    for (const sx of [-1, 1]) P(bar, loft([{z: 0, w: .2, h: .6, n: 4}, {z: 6.6, w: .2, h: .6, n: 4}, {z: 7.0, w: .1, h: .3, n: 4}]), D(), bx + sx * .25);
    P(bar, barrel(.11, 6.4, 8), ME(), bx, 0, .4);
    for (let i = 0; i < 4; i++) P(bar, tor(.48, .08, 6), GL(), bx, 0, 1.4 + i * 1.35);
    muzzles.push(mz(bar, bx, 0, 7.4));
  }
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [9.5, 9.5],
    anim: t => { tur.rotation.y = Math.sin(t * .6) * .7; bar.rotation.x = -.07 + Math.sin(t * 1.0) * .06; }};
  return g;
}

export function mortar_battery() {
  const g = G();
  hexPad(g, 4.8, .5);
  P(g, lathe([[3.6, .4], [4.4, .4], [4.4, 1.2], [4.0, 1.7], [3.7, 1.7], [3.6, 1.3], [3.6, .4]], 6), GR(), 0, 0, 0, 0, HEX);
  P(g, lathe([[3.9, 1.7], [4.05, 1.7], [4.05, 1.76], [3.9, 1.76]], 6), GL(), 0, 0, 0, 0, HEX);
  P(g, lathe([[4.43, .6], [4.43, .85], [4.2, .85], [4.2, .6]], 6), AU(), 0, 0, 0, 0, HEX);
  P(g, cyl(3.6, 3.6, .1, 6), D(), 0, .47, 0, 0, HEX);
  for (const a of [2.2, 3.1, 4.0]) {
    const x = Math.sin(a) * 2.7, z = Math.cos(a) * 2.7;
    P(g, pod(1.3, .8, .7, 0), M(), x, .85, z, 0, a + Math.PI / 2);
    P(g, cap(.05, .6, 6), GL(), x, 1.2, z, 0, 0, 0);
  }
  const tur = G(); tur.position.y = .5; g.add(tur);
  P(tur, cyl(1.9, 2.1, .4, 6), GR(), 0, .2, 0, 0, HEX);
  for (const sx of [-1, 1]) P(tur, fin([[0, 1.0], [2.0, .5], [2.0, -.5], [0, -1.0]], .3), M(), sx * 1.4, .4);
  const bar = G(); bar.position.set(0, 1.95, 0); bar.rotation.x = -1.1; tur.add(bar);
  P(bar, cyl(.22, .22, 3.0, 6), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  P(bar, rbox(2.1, 2.1, 1.0, 3, .12), GR(), 0, 0, -.5);
  const muzzles = [];
  for (const [x, y] of [[-.5, .5], [.5, .5], [-.5, -.5], [.5, -.5]]) {
    P(bar, barrel(.36, 3.0, 6), D(), x, y, -.8);
    P(bar, barrel(.43, .4, 6), AU(), x, y, .6);
    P(bar, tor(.36, .07, 6), GL(), x, y, 2.2);
    muzzles.push(mz(bar, x, y, 2.5));
  }
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [9.5, 9.5],
    anim: t => { tur.rotation.y = Math.sin(t * .5) * .6; bar.rotation.x = -1.1 + Math.sin(t * 1.1) * .08; }};
  return g;
}

export function flak_battery() {
  const g = G();
  hexPad(g, 3.8, 1.2);
  const tur = G(); tur.position.y = 1.2; g.add(tur);
  P(tur, cyl(2.0, 2.2, .4, 6), D(), 0, .2, 0, 0, HEX);
  P(tur, pod(3.6, 2.6, 1.3, 1.0), M());
  P(tur, cyl(.12, .2, .9, 6), GR(), 0, 1.9, -.6);
  P(tur, sph(.5, 16, 12), GL(), 0, 2.5, -.6);
  const ring = G(); ring.position.set(0, 2.5, -.6); tur.add(ring);
  P(ring, tor(.75, .09, 6), AU());
  for (const sx of [-1, 1]) P(tur, fin([[0, -.4], [1.1, -1.4], [1.1, -1.8], [0, -1.5]], .14), AU(), sx * .7, 1.5, 0, 0, 0, sx * -.6);
  const bar = G(); bar.position.set(0, 1.1, .8); bar.rotation.x = -.6; tur.add(bar);
  P(bar, rbox(1.4, 1.0, 1.2, 3, .1), GR());
  const spins = [], muzzles = [];
  for (const sx of [-1, 1]) {
    const pg = G(); pg.position.set(sx * 1.55, 0, 0); bar.add(pg);
    P(pg, cyl(.55, .55, 1.6, 6), M(), 0, 0, 0, Math.PI / 2);
    P(pg, cyl(.2, .2, 1.0, 6), GR(), -sx * .5, 0, 0, 0, 0, Math.PI / 2);
    const sp = G(); sp.position.z = .8; pg.add(sp); spins.push(sp);
    const bg = barrel(.08, 2.6, 8);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; P(sp, bg, ME(), Math.cos(a) * .27, Math.sin(a) * .27, 0); }
    P(sp, cyl(.4, .4, .14, 6), AU(), 0, 0, 2.2, Math.PI / 2);
    muzzles.push(mz(pg, 0, 0, 3.6));
  }
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [8, 8],
    anim: t => { spins.forEach((s, i) => s.rotation.z = t * (i ? -16 : 16)); ring.rotation.y = t * 2; ring.rotation.x = Math.PI / 2 + Math.sin(t) * .4;
      tur.rotation.y = Math.sin(t * 1.2) * 1.2; bar.rotation.x = -.6 + Math.sin(t * 1.5) * .1; }};
  return g;
}

// ---------- LONG RANGE ----------
// refined from the original preview rail battery (same silhouette and style)
export function long_cannon() {
  const g = G();
  P(g, lathe([[0, 0], [6.0, 0], [6.0, .3], [5.6, .45], [0, .45]], 6), D());
  P(g, lathe([[0, 0], [5, 0], [5, .7], [4.2, 1.1], [3.8, 1.5], [0, 1.5]], 6), GR());
  P(g, lathe([[5.05, .45], [5.05, .62], [4.2, .62], [4.2, .45]], 6), GL());
  P(g, lathe([[5.03, .12], [5.03, .3], [4.8, .3], [4.8, .12]], 6), AU());
  const tur = G(); tur.position.y = 1.5; g.add(tur);
  P(tur, cyl(2.8, 3.0, .3, 6), D(), 0, .15, 0, 0, HEX);
  P(tur, loft([{z: -3, w: 2.6, h: 1.4, y: 1.1, n: 3, tt: .45}, {z: -2.4, w: 3.8, h: 2.2, y: 1.2, n: 3, tt: .45}, {z: 1.4, w: 3.4, h: 2, y: 1.2, n: 3, tt: .45}, {z: 2.2, w: 1.6, h: 1, y: 1.1, n: 3}]), M());
  P(tur, loft([{z: -2.4, w: 1.4, h: .3, y: 2.25, n: 3}, {z: 1.2, w: 1.0, h: .25, y: 2.2, n: 3}]), GR());
  for (const sx of [-1, 1]) {
    P(tur, cyl(.5, .5, 2.6, 6), GR(), sx * 2.3, 1.2, -1.2, Math.PI / 2);
    P(tur, tor(.52, .06, 6), GL(), sx * 2.3, 1.2, -2.4);
    P(tur, fin([[0, -1.4], [1.4, -2.6], [1.4, -3.0], [0, -2.8]], .15), AU(), sx * .9, 2.2, 0, 0, 0, sx * -.5);
  }
  P(tur, pod(1.6, 2.0, 1.2, 0), GR(), 0, 1.1, -3.4);
  for (let i = 0; i < 3; i++) P(tur, cap(.06, .9, 6), GL(), -.6 + i * .6, 1.0, -4.2, 0, 0, Math.PI / 2);
  const bar = G(); bar.position.set(0, 1.9, 1.4); bar.rotation.x = -.42; tur.add(bar);
  P(bar, sph(.9), ME());
  for (const sx of [-1, 1]) P(bar, loft([{z: 0, w: .3, h: .7, n: 4}, {z: 13, w: .3, h: .7, n: 4}, {z: 13.6, w: .14, h: .35, n: 4}]), D(), sx * .42);
  for (let i = 0; i < 6; i++) P(bar, tor(.85, .12, 18), GL(), 0, 0, 1.5 + i * 1.9);
  P(bar, loft([{z: .5, w: .2, h: .2, y: .5}, {z: 12, w: .16, h: .16, y: .5}]), AU());
  g.userData = {muzzle: mz(bar, 0, 0, 13.8), turret: tur, barrel: bar, footprint: [12, 12],
    anim: t => { tur.rotation.y = Math.sin(t * .4 + 1) * .5; bar.rotation.x = -.42 + Math.sin(t * .6) * .05; }};
  return g;
}

export function plasma_artillery() {
  const g = G();
  hexPad(g, 7.6, .8);
  hexPad(g, 6.2, 1.5, .8);
  const tips = [];
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + Math.PI / 3, x = Math.sin(a) * 6.9, z = Math.cos(a) * 6.9;
    P(g, spire(.6, 3.4), AU(), x, .8, z, 0, a);
    tips.push(P(g, sph(.22, 10, 8), GL(), x, 4.3, z));
  }
  const tur = G(); tur.position.y = 2.3; g.add(tur);
  P(tur, cyl(3.4, 3.7, .5, 6), D(), 0, .25, 0, 0, HEX);
  P(tur, loft([{z: -4.6, w: 3.0, h: 1.6, y: 1.7, tt: .4, n: 3}, {z: -3.8, w: 5.4, h: 2.8, y: 1.9, tt: .45, n: 3}, {z: 1.6, w: 5.0, h: 2.6, y: 1.9, tt: .5, n: 3}, {z: 3.2, w: 3.0, h: 1.6, y: 1.8, n: 3}, {z: 3.7, w: 1.4, h: .6, y: 1.7}]), M());
  P(tur, loft([{z: -4.0, w: 2.0, h: .4, y: 3.3, n: 3}, {z: 1.4, w: 1.4, h: .3, y: 3.2, n: 3}, {z: 2.4, w: .5, h: .1, y: 3.0, n: 3}]), GR());
  for (const sx of [-1, 1]) {
    P(tur, fin([[0, -1.0], [2.4, -3.2], [2.4, -4.0], [0, -3.6]], .2), AU(), sx * 1.9, 2.9, 0, 0, 0, sx * -.6);
    P(tur, wing(mirror([[2.5, 1.4], [3.2, .4], [3.2, -3.4], [2.5, -4.0]], sx), .26), GR(), 0, 1.3);
    P(tur, cap(.09, 4.0, 6), GL(), sx * 2.85, 1.47, -1.3, Math.PI / 2);
  }
  const orb = P(tur, sph(1.0, 20, 14), GL(), 0, 3.9, -3.4);
  const cage = [];
  for (let i = 0; i < 2; i++) { const c = G(); c.position.set(0, 3.9, -3.4); tur.add(c); P(c, tor(1.35, .1, 6), AU(), 0, 0, 0, i ? Math.PI / 2 : 0); cage.push(c); }
  const bar = G(); bar.position.set(0, 2.0, 3.0); bar.rotation.x = -.3; tur.add(bar);
  P(bar, rbox(2.8, 2.0, 2.4, 3, .2), GR());
  for (const sx of [-1, 1]) {
    P(bar, loft([{z: 0, w: .6, h: 1.5, n: 3, tt: .2}, {z: 15.5, w: .5, h: 1.3, n: 3, tt: .2}, {z: 17.2, w: .3, h: .6, n: 3}]), GR(), sx * .85);
    P(bar, loft([{z: .5, w: .2, h: .14, n: 3}, {z: 15.5, w: .16, h: .12, n: 3}]), AU(), sx * .85, .74);
  }
  const core = P(bar, cap(.22, 15, 8), GL(), 0, 0, 8.8, Math.PI / 2);
  const rings = [];
  for (let i = 0; i < 5; i++) { const r = G(); r.position.z = 2.8 + i * 3.0; bar.add(r); P(r, tor(1.55, .16, 6), M()); rings.push(r); }
  g.userData = {muzzle: mz(bar, 0, 0, 17.8), turret: tur, barrel: bar, footprint: [15, 15],
    anim: t => {
      tur.rotation.y = Math.sin(t * .35) * .45; bar.rotation.x = -.3 + Math.sin(t * .5) * .04;
      rings.forEach((r, i) => { r.rotation.z = t * (i % 2 ? -1.2 : 1.2); r.scale.setScalar(1 + .12 * Math.max(0, Math.sin(t * 5 - i))); });
      cage[0].rotation.y = t * 1.5; cage[1].rotation.x = t * 1.1;
      orb.scale.setScalar(1 + .1 * Math.sin(t * 4)); core.scale.set(1 + .3 * Math.sin(t * 9), 1, 1 + .3 * Math.sin(t * 9));
      tips.forEach((m, i) => blink(m, t, 3, i * 2));
    }};
  return g;
}

export function missile_silo() {
  const g = G();
  hexPad(g, 7.6, .9, 0, GR(), 0);
  P(g, lathe([[0, 0], [5.4, 0], [5.4, 1.2], [4.9, 1.8], [0, 1.8]], 6), M(), 0, .9);
  P(g, lathe([[5.43, .3], [5.43, .55], [5.2, .55], [5.2, .3]], 6), AU(), 0, .9);
  P(g, cyl(4.4, 4.4, .06, 6), D(), 0, 2.73);
  const tips = [];
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3, x = Math.sin(a) * 6.6, z = Math.cos(a) * 6.6;
    P(g, spire(.55, 3.0), AU(), x, .9, z, 0, a);
    tips.push(P(g, sph(.2, 10, 8), GL(), x, 4.0, z));
  }
  // six iris petals, each hinged on an outer edge of the hex collar
  const Rp = 4.35, ap = Rp * Math.cos(Math.PI / 6), petals = [];
  const pg = wing([[-Rp / 2 * .96, 0], [Rp / 2 * .96, 0], [0, -ap * .97]], .3);
  const pg2 = wing([[-Rp / 4, -.4], [Rp / 4, -.4], [0, -ap * .62]], .1);
  for (let i = 0; i < 6; i++) {
    const o = G(); o.rotation.y = HEX + i * Math.PI / 3; o.position.y = 2.88; g.add(o);
    const h = G(); h.position.z = ap; o.add(h);
    P(h, pg, GR()); P(h, pg2, AU(), 0, .13, 0);
    P(h, cyl(.13, .13, Rp * .8, 6), ME(), 0, 0, .05, 0, 0, Math.PI / 2);
    petals.push(h);
  }
  const mis = G(); g.add(mis);
  P(mis, lathe([[0, 0], [1.0, 0], [1.0, 7.0], [.85, 8.2], [.5, 9.3], [.15, 9.95], [0, 10.05]], 24), GR());
  for (const y of [1.2, 6.4]) P(mis, cyl(1.02, 1.02, .4, 24), M(), 0, y);
  P(mis, cyl(1.03, 1.03, .14, 24), GL(), 0, 3.6);
  P(mis, sph(.22, 12, 8), GL(), 0, 9.95);
  P(mis, cyl(.7, .95, .5, 6), D(), 0, -.2);
  const fg = wing([[.95, 0], [2.1, .2], [2.1, -.5], [.95, -2.6]], .14).rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) P(mis, fg, AU(), 0, .3, 0, 0, i * Math.PI / 2 + Math.PI / 4);
  const top = 1.8, rest = top - 10.4;
  const openDoors = k => {
    const kd = ease(k / .55), km = ease((k - .45) / .55);
    for (const h of petals) h.rotation.x = 1.95 * kd;
    mis.visible = km > .001; mis.position.y = mis.visible ? rest + (top - rest) * km : top;
  };
  openDoors(0);
  const u = g.userData = {muzzle: mz(mis, 0, 10.2, 0), missile: mis, openDoors, footprint: [15, 15], demo: false,
    anim: t => { if (u.demo) openDoors(clamp01((.5 - .5 * Math.cos(t * .55)) * 1.5 - .25)); tips.forEach((m, i) => blink(m, t, 4, i * 2)); }};
  return g;
}

// ---------- NAVAL ----------
export function torpedo_launcher() {
  const g = G(), b = G(); g.add(b);
  P(b, lathe([[0, -.9], [2.6, -.9], [3.4, -.2], [3.4, .4], [3.0, .8], [0, .8]], 6), GR(), 0, 0, 0, 0, HEX);
  P(b, lathe([[3.42, -.05], [3.42, .2], [3.2, .2], [3.2, -.05]], 6), AU(), 0, 0, 0, 0, HEX);
  P(b, lathe([[0, .8], [2.7, .8], [2.45, 1.0], [0, 1.0]], 6), M(), 0, 0, 0, 0, HEX);
  P(b, tor(2.0, .12, 6), GL(), 0, -.95, 0, Math.PI / 2);
  const tur = G(); tur.position.y = 1.0; b.add(tur);
  P(tur, cyl(1.3, 1.45, .35, 6), D(), 0, .17, 0, 0, HEX);
  P(tur, pod(2.6, 2.2, .9, .75), GR());
  P(tur, loft([{z: .1, w: 1.0, h: .12, y: 1.18, n: 3}, {z: .9, w: .5, h: .1, y: 1.05, n: 3}]), GL());
  P(tur, spire(.3, 2.0), AU(), 0, 1.0, -.6);
  const tip = P(tur, sph(.13, 10, 8), GL(), 0, 3.1, -.6);
  const bar = G(); bar.position.set(0, .85, .4); bar.rotation.x = .08; tur.add(bar);
  const muzzles = [];
  for (const sx of [-1, 1]) {
    P(bar, barrel(.32, 3.4, 6), M(), sx * .45, 0, 0);
    P(bar, barrel(.38, .35, 6), AU(), sx * .45, 0, 1.2);
    P(bar, tor(.3, .06, 6), GL(), sx * .45, 0, 3.42);
    muzzles.push(mz(bar, sx * .45, 0, 3.7));
  }
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [7, 7],
    anim: t => { b.position.y = Math.sin(t * 1.0) * .08; b.rotation.x = Math.sin(t * .8) * .02; tur.rotation.y = Math.sin(t * .8) * .7; blink(tip, t, 3); }};
  return g;
}

// ---------- SENSORS ----------
export function radar_tower() {
  const g = G();
  hexPad(g, 2.6, .9);
  P(g, lathe([[0, 0], [1.5, 0], [1.25, 1.2], [.55, 9.5], [.45, 10.4], [0, 10.4]], 6), GR(), 0, .9, 0, 0, HEX);
  const rAt = y => 1.25 - (y - 1.2) * (.7 / 8.3);
  for (const y of [3.2, 6.2]) { const r = rAt(y); P(g, lathe([[r + .08, y], [r + .08, y + .28], [r - .1, y + .28], [r - .1, y]], 6), AU(), 0, .9, 0, 0, HEX); }
  { const r = rAt(8.4); P(g, lathe([[r + .03, 8.4], [r + .03, 8.55], [r - .1, 8.55], [r - .1, 8.4]], 6), GL(), 0, .9, 0, 0, HEX); }
  const vane = fin([[0, 1.0], [3.6, 1.0], [0, 2.9]], .18);
  for (let i = 0; i < 3; i++) P(g, vane, M(), 0, .9, 0, 0, i * Math.PI * 2 / 3);
  const head = G(); head.position.y = 11.3; g.add(head);
  P(head, lathe([[0, -.2], [.6, -.2], [.7, .2], [.4, .5], [0, .55]], 6), D(), 0, 0, 0, 0, HEX);
  for (const sx of [-1, 1]) P(head, wing(mirror([[.4, .5], [3.0, -.1], [3.3, -.6], [.4, -.4]], sx), .14), M(), 0, .2);
  P(head, fin([[0, .3], [1.4, -.3], [1.4, -.6], [0, -.5]], .12), AU(), 0, .4);
  P(head, sph(.22, 12, 8), GL(), 0, .25, .55);
  P(head, cyl(.03, .03, 1.2, 6), ME(), 0, 1.0, -.3);
  const beacon = P(head, sph(.12, 10, 8), GL(), 0, 1.65, -.3);
  g.userData = {footprint: [5, 5], turret: head, anim: t => { head.rotation.y = t * 2; blink(beacon, t, 3.5); }};
  return g;
}

export function sonar_station() {
  const g = G(), b = G(); g.add(b);
  P(b, lathe([[0, -.5], [2.4, -.5], [3.0, 0], [2.6, .5], [0, .5]], 6), GR(), 0, 0, 0, 0, HEX);
  P(b, lathe([[3.02, -.08], [3.02, .1], [2.8, .1], [2.8, -.08]], 6), AU(), 0, 0, 0, 0, HEX);
  P(b, lathe([[1.9, .5], [2.1, .5], [2.1, .56], [1.9, .56]], 6), GL(), 0, 0, 0, 0, HEX);
  P(b, lathe([[0, 0], [1.1, 0], [.8, .6], [0, .7]], 6), M(), 0, .5, 0, 0, HEX);
  P(b, lathe([[0, 0], [.55, 0], [.22, 3.2], [0, 3.4]], 6), GR(), 0, 1.1, 0, 0, HEX);
  P(b, lathe([[.5, .4], [.5, .6], [.4, .6], [.4, .4]], 6), AU(), 0, 1.1, 0, 0, HEX);
  const head = G(); head.position.y = 3.3; b.add(head);
  const v = fin([[0, .2], [1.0, .2], [0, 1.0]], .1);
  for (let i = 0; i < 3; i++) P(head, v, AU(), 0, -.2, 0, 0, i * Math.PI * 2 / 3);
  const orb = P(head, sph(.28, 12, 8), GL(), 0, .3, 0);
  P(b, lathe([[0, -3.2], [.12, -3.0], [.7, -.2], [.6, 0], [0, 0]], 6), M(), 0, -.4, 0, 0, HEX);
  for (const y of [-1.4, -2.4]) { const r = .12 + (y + 3.2 + .4) / 2.8 * .58 * .95; P(b, tor(r + .12, .07, 6), GL(), 0, y, 0, Math.PI / 2); }
  const ping = pingRing(b, VC.glow, 3.3);
  g.userData = {footprint: [6, 6], turret: head,
    anim: t => { b.position.y = Math.sin(t * .9) * .1; head.rotation.y = t * 1.6; orb.scale.setScalar(1 + .2 * Math.sin(t * 5)); ping(t); }};
  return g;
}

export function advanced_radar() {
  const g = G();
  hexPad(g, 5, 1.0);
  hexPad(g, 3.8, 1.4, 1.0);
  P(g, lathe([[0, 0], [1.4, 0], [1.0, 4.5], [.6, 5.4], [0, 5.6]], 6), GR(), 0, 2.4, 0, 0, HEX);
  for (const a of [0, 2.1, 4.2]) P(g, pod(1.8, .9, .7, 0), M(), Math.sin(a) * 3.9, 1.3, Math.cos(a) * 3.9, 0, a);
  const pan = G(); pan.position.y = 4.8; g.add(pan);
  const hexPanel = s => wing([[-1.1, -1.3], [1.1, -1.3], [1.35, 0], [1.1, 1.3], [-1.1, 1.3], [-1.35, 0]].map(([x, z]) => [x * s, z * s]), .2);
  const pf = hexPanel(1), pi = hexPanel(.72);
  for (let i = 0; i < 3; i++) {
    const p = G(); p.rotation.y = i * Math.PI * 2 / 3; pan.add(p);
    P(p, pf, M(), 0, 0, 1.45, Math.PI / 2 - .3);
    P(p, pi, GL(), 0, .03, 1.58, Math.PI / 2 - .3);
    P(p, rbox(.3, .3, 1.0, 4, .05), D(), 0, 0, .8);
  }
  const ring = G(); ring.position.y = 8.9; g.add(ring);
  const tilt = G(); tilt.rotation.z = .42; ring.add(tilt);
  P(tilt, tor(3.3, .24, 6), M(), 0, 0, 0, Math.PI / 2);
  P(tilt, tor(3.3, .09, 6), GL(), 0, .22, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P(tilt, sph(.3, 6, 4), AU(), Math.cos(a) * 3.3, 0, Math.sin(a) * 3.3); }
  P(g, cyl(.06, .06, 1.6, 6), ME(), 0, 8.6);
  const orb = P(g, sph(.45, 16, 12), GL(), 0, 9.0);
  g.userData = {footprint: [10, 10], turret: pan,
    anim: t => { pan.rotation.y = t * .8; ring.rotation.y = -t * .5; ring.position.y = 8.9 + Math.sin(t * 1.2) * .2; orb.scale.setScalar(1 + .15 * Math.sin(t * 3)); }};
  return g;
}

export function satellite_uplink() {
  const g = G();
  hexPad(g, 7, 1.0);
  hexPad(g, 5.4, 1.6, 1.0);
  for (const a of [Math.PI / 2, -Math.PI / 2]) P(g, pod(2.4, 1.1, 1.0, 0), M(), Math.sin(a) * 6.0, 1.4, Math.cos(a) * 6.0);
  const yaw = G(); yaw.position.y = 2.6; g.add(yaw);
  P(yaw, cyl(2.6, 2.9, .5, 6), D(), 0, .25, 0, 0, HEX);
  for (const sx of [-1, 1]) P(yaw, fin([[0, -1.1], [4.0, -.4], [4.0, .4], [0, 1.1]], .5), M(), sx * 2.2, .5);
  P(yaw, sph(.5, 14, 10), GL(), 0, .6, 0);
  const pit = G(); pit.position.y = 4.1; yaw.add(pit);
  P(pit, cyl(.4, .4, 4.6, 6), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  P(pit, pod(1.6, 2.0, 1.2, 0), GR(), 0, 0, -1.3);
  const dg = G(); dg.position.z = 1.2; pit.add(dg);
  P(dg, dish(4.9, 1.45, .26, 12), GR(), 0, 0, 0, Math.PI / 2);
  P(dg, tor(4.95, .17, 12), AU(), 0, 0, 1.53, 0, 0, Math.PI / 12);
  P(dg, cyl(1.1, .6, 1.0, 6), D(), 0, 0, -.35, Math.PI / 2);
  P(dg, cyl(.1, .26, 4.5, 6), AU(), 0, 0, 3.4, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 2; rod(dg, V3(Math.cos(a) * 1.6, Math.sin(a) * 1.6, .45), V3(0, 0, 4.4), .05, D(), 6); }
  P(dg, sph(.42, 14, 10), GL(), 0, 0, 5.8);
  P(dg, tor(.62, .08, 6), AU(), 0, 0, 5.8);
  const tip = mz(dg, 0, 0, 6.2);
  const orbit = G(); orbit.position.y = 18.5; g.add(orbit);
  const sat = G(); sat.position.x = -6.5; sat.scale.setScalar(1.4); orbit.add(sat);
  P(sat, lathe([[0, -1.2], [.55, -.45], [.55, .45], [0, 1.2]], 6), M(), 0, 0, 0, Math.PI / 2);
  P(sat, tor(.57, .08, 6), GL());
  for (const sx of [-1, 1]) {
    P(sat, wing(mirror([[.45, .35], [3.2, -.35], [3.4, -1.0], [.45, -.6]], sx), .07), toon(VC.panel));
    P(sat, wing(mirror([[3.15, -.3], [3.45, -.95], [3.6, -.9], [3.3, -.25]], sx), .08), AU());
  }
  P(sat, fin([[0, .2], [.7, -.3], [.7, -.5], [0, -.4]], .06), AU(), 0, .45);
  P(sat, sph(.12, 8, 6), GL(), 0, 0, 1.25);
  const rig = uplinkRig({g, orbit, sat, yaw, pit, tip, color: VC.glow, speed: .3});
  rig(0);
  g.userData = {footprint: [14, 14], turret: yaw, barrel: pit, muzzle: tip, satellite: sat, anim: t => rig(t)};
  return g;
}
