// Fallback props for the weapons tab (used only when the catalogs have no model for an id). Owned by the combat agent.
import * as THREE from 'three';
import {P, G, toon, glow, loft, lathe, cyl, sph, cap, tor, barrel} from './lib.js';

const PAL = {a: {main: 0x4f7fc4, light: 0xd8dee6, dark: 0x2c3340, metal: 0x8d96a3, glow: 0x7fe6ff},
  v: {main: 0xc63c3c, light: 0x34343c, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e}};
const mz = (par, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); par.add(o); return o; };
const box = (w, h, d, n = 4) => loft([{z: -d / 2, w: w * .94, h: h * .94, n}, {z: -d / 2 + .15, w, h, n}, {z: d / 2 - .15, w, h, n}, {z: d / 2, w: w * .94, h: h * .94, n}], 24);

export function rocketTruck(s = 'a') {
  const c = PAL[s], g = G(), M = toon(c.main), D = toon(c.dark), ME = toon(c.metal), L = toon(c.light);
  P(g, box(3.2, 1, 8.4), D, 0, 1.3, 0);
  for (const z of [-2.8, -.8, 2.6]) for (const x of [-1.6, 1.6]) P(g, cyl(.75, .75, .6, 16), toon(0x24272e), x, .75, z, 0, 0, Math.PI / 2);
  P(g, box(3, 2, 2.2), M, 0, 2.6, 3); P(g, box(2.6, .7, .2, 3), toon(0x9fd8ff), 0, 3, 4.12);
  const tur = G(); tur.position.set(0, 2.1, -1.5); g.add(tur); P(tur, cyl(1.1, 1.3, .5, 16), ME);
  const bar = G(); bar.position.y = .6; bar.rotation.x = -.6; tur.add(bar);
  P(bar, box(3, 1.9, 4.6), M, 0, .9, .6); P(bar, box(3.1, .3, 4.7), L, 0, 1.9, .6);
  const muzzles = [], tube = cyl(.22, .22, .3, 10).rotateX(Math.PI / 2);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { P(bar, tube, D, -1.05 + k * .7, .3 + r * .6, 2.85, 0, 0, 0, false); muzzles.push(mz(bar, -1.05 + k * .7, .3 + r * .6, 3.2)); }
  g.userData = {muzzle: muzzles[5], muzzles, turret: tur, barrel: bar, anim() {}};
  return g;
}
export function mortarPit(s = 'a') {
  const c = PAL[s], g = G(), D = toon(c.dark), ME = toon(c.metal), sand = toon(0xb9a27a);
  P(g, lathe([[0, 0], [4, 0], [4.2, .5], [3.6, 1.1], [3, .3], [0, .3]], 20), sand);
  P(g, tor(3.5, .55, 20).rotateX(Math.PI / 2), toon(0xa48d66), 0, .8, 0);
  const muzzles = [];
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + .5, t = G(); t.position.set(Math.cos(a) * 1.6, .4, Math.sin(a) * 1.6); t.rotation.set(-1.05, 0, 0); g.add(t);
    P(t, cyl(.5, .6, .4, 12), ME); P(t, barrel(.28, 2.6, 12), D, 0, .2, 0); P(t, tor(.32, .08, 14), toon(c.main), 0, .2, 2.5);
    muzzles.push(mz(t, 0, .2, 2.8));
  }
  P(g, box(1.4, 1, 1.4), toon(c.main), -2, .8, -1.5);
  g.userData = {muzzle: muzzles[0], muzzles, anim() {}};
  return g;
}
export function plasmaGun(s = 'a') {
  const c = PAL[s], g = G(), M = toon(c.main), D = toon(c.dark), ME = toon(c.metal), GL = glow(c.glow);
  P(g, lathe([[0, 0], [4.4, 0], [4.4, .7], [3.6, 1.3], [0, 1.4]], 8), D);
  const tur = G(); tur.position.y = 1.4; g.add(tur);
  P(tur, loft([{z: -2.6, w: 2.6, h: 1.6, y: 1, n: 3}, {z: -2, w: 3.6, h: 2.4, y: 1.2, n: 3}, {z: 1.6, w: 3.2, h: 2.2, y: 1.2, n: 3}, {z: 2.2, w: 1.6, h: 1.2, y: 1.1, n: 3}]), M);
  const bar = G(); bar.position.set(0, 1.6, 1.2); bar.rotation.x = -.5; tur.add(bar);
  P(bar, sph(1), ME); P(bar, barrel(.55, 7.5, 18), D);
  for (let i = 0; i < 5; i++) P(bar, tor(.7, .14, 18), GL, 0, 0, 1.6 + i * 1.3);
  P(bar, sph(.5, 14, 10), GL, 0, 0, 7.6);
  g.userData = {muzzle: mz(bar, 0, 0, 8), turret: tur, barrel: bar, anim(t) { bar.children.forEach((m, i) => { if (i > 1 && m.isMesh) m.scale.setScalar(1 + .08 * Math.sin(t * 6 + i)); }); }};
  return g;
}
export function silo(s = 'a') {
  const c = PAL[s], g = G(), M = toon(c.main), D = toon(c.dark), L = toon(c.light), con = toon(0xa9a9a2), GL = glow(c.glow);
  P(g, lathe([[0, 0], [6.5, 0], [6.5, .8], [5.2, 1.5], [3.2, 1.6], [3.2, 1.2], [0, 1.2]], 32), con);
  P(g, tor(3.3, .18, 32).rotateX(Math.PI / 2), GL, 0, 1.6, 0);
  for (const sx of [-1, 1]) { const d = P(g, cyl(3, 3, .35, 32, 1, false), M, sx * 5.4, 1.75, 0); d.scale.set(.55, 1, 1); }
  P(g, cyl(2.9, 2.9, .2, 28), toon(0x141518), 0, 1.25, 0);
  P(g, box(3, 2.2, 3), L, 0, 1.1, -7.5); P(g, cyl(.12, .12, 3, 8), D, .8, 3.5, -7.5); P(g, sph(.25, 10, 8), GL, .8, 5.1, -7.5);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; P(g, cyl(.35, .45, 2.4, 10), M, Math.cos(a) * 5.6, 1.2, Math.sin(a) * 5.6); P(g, sph(.2, 8, 6), glow(0xff4a4a), Math.cos(a) * 5.6, 2.5, Math.sin(a) * 5.6); }
  g.userData = {muzzle: mz(g, 0, 1.4, 0), footprint: [13, 13], anim() {}};
  return g;
}
export function factory(s = 'v') {
  const c = PAL[s], g = G(), M = toon(c.main), D = toon(c.dark), L = toon(c.light), ME = toon(c.metal), GL = glow(c.glow);
  P(g, box(16, .6, 16, 6), toon(0x55585e), 0, .3, 0);
  P(g, box(12, 6, 12, 5), L, 0, 3.6, -.5);
  P(g, loft([{z: -6.4, w: 12.6, h: 1.2, n: 3}, {z: 5.9, w: 12.6, h: 1.2, n: 3}]), M, 0, 7, -.5);
  P(g, box(7, 4.4, .6, 3), D, 0, 2.8, 5.6); P(g, box(7.4, .3, .7, 3), GL, 0, 5.1, 5.7);
  for (const x of [-3.5, 0, 3.5]) P(g, cyl(.9, 1.1, 1.4, 12), ME, x, 8.2, -3);
  P(g, cyl(.8, .9, 6, 12), D, 5, 8.5, 3.5); P(g, tor(.85, .12, 14).rotateX(Math.PI / 2), GL, 5, 10, 3.5);
  for (const x of [-7, 7]) P(g, box(1.5, 4.5, 10, 3), M, x, 2.6, -.5);
  g.userData = {muzzle: mz(g, 5, 11.5, 3.5), footprint: [16, 16], anim() {}};
  return g;
}
