// Aegis Union: heavy, rounded, armoured. Steel blue and white.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';

export const AC = {main: 0x4f7fc4, light: 0xd8dee6, dark: 0x2c3340, metal: 0x8d96a3, navy: 0x8996a6, glow: 0x7fe6ff};
const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal);
export const vloft = st => loft(st).rotateX(-Math.PI / 2);
const muzzle = (par, z, y = 0, x = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); par.add(o); return o; };
// blade pointing outward from a hub that spins around z
export function spinBlade(par, pts, mat, a, th = .08) { const m = P(par, wing(pts, th), mat); m.rotation.order = 'ZYX'; m.rotation.set(Math.PI / 2, 0, a); return m; }
const halfDome = r => new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);

// Humanoid walker (commander and assault robot)
function humanoid(s, commander) {
  const g = G(), body = G(); g.add(body);
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = G(); leg.position.set(sx * 1.1, 4.0, 0); body.add(leg);
    P(leg, sph(.6), ME()); P(leg, cap(.5, 1.4), M(), 0, -.9, 0);
    P(leg, sph(.55), ME(), 0, -1.8, 0); P(leg, sph(.42), L(), 0, -1.75, .35);
    P(leg, vloft([{z: 0, w: 1, h: 1}, {z: .9, w: 1.3, h: 1.3}, {z: 1.6, w: 1.1, h: 1.1}]), M(), 0, -3.7, 0);
    P(leg, loft([{z: -.7, w: .8, h: .4, n: 3}, {z: -.5, w: 1.2, h: .6, n: 3}, {z: 1.1, w: 1.2, h: .5, n: 3}, {z: 1.5, w: .8, h: .3, n: 3}]), D(), 0, -3.75, .1);
    legs.push(leg);
  }
  const torso = G(); body.add(torso);
  P(torso, vloft([{z: 3.9, w: 1.8, h: 1.3}, {z: 4.5, w: 2.4, h: 1.7}, {z: 5.6, w: 3.3, h: 2.3, n: 2.8}, {z: 6.5, w: 3.1, h: 2.2, n: 2.8}, {z: 7, w: 1.9, h: 1.4}]), M());
  P(torso, vloft([{z: 4.8, w: 1.6, h: .4, y: -1}, {z: 5.6, w: 2.2, h: .5, y: -1.1}, {z: 6.4, w: 1.8, h: .4, y: -1}]), L());
  P(torso, sph(.28), glow(AC.glow), 0, 5.7, 1.3);
  P(torso, lathe([[0, 0], [.8, 0], [.9, .35], [.75, .8], [.4, 1.05], [0, 1.1]]), L(), 0, 6.9, 0);
  P(torso, cap(.12, .7), glow(AC.glow), 0, 7.35, .72, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) {
    P(torso, halfDome(1.05), M(), sx * 2.0, 6.5, 0, 0, 0, sx * -.25);
    P(torso, cap(.42, 1.0), ME(), sx * 2.1, 5.7, 0);
    P(torso, cap(.5, 1.0), M(), sx * 2.2, 4.6, .35, .3);
  }
  let mz;
  if (commander) {
    P(torso, barrel(.36, 2.8), ME(), 2.25, 4.3, .6);
    P(torso, cyl(.5, .5, .7), D(), 2.25, 4.3, 3.2, Math.PI / 2);
    mz = muzzle(torso, 3.7, 4.3, 2.25);
    P(torso, vloft([{z: 4.6, w: 2, h: 1.1, y: 1.4}, {z: 6.4, w: 2.2, h: 1.2, y: 1.5}, {z: 6.8, w: 1.4, h: .8, y: 1.4}]), D());
    P(torso, tor(.55, .14), glow(AC.glow), 0, 5.6, -2.1);
    P(torso, cyl(.12, .12, 2.6, 8), ME(), .9, 7.6, -1.6);
  } else {
    const r = G(); r.position.set(.9, 4.4, 1.1); torso.add(r);
    P(r, loft([{z: -1, w: .5, h: .7, n: 3}, {z: 1.2, w: .6, h: .8, n: 3}, {z: 1.6, w: .4, h: .5, n: 3}]), D());
    P(r, barrel(.13, 1.8), ME(), 0, .1, 1.5);
    mz = muzzle(r, 3.4, .1);
  }
  g.scale.setScalar(s);
  g.userData = {muzzle: mz, anim: (t, walk = 1) => {
    const w = Math.sin(t * 3) * .35 * walk;
    legs[0].rotation.x = w; legs[1].rotation.x = -w; body.position.y = Math.abs(Math.cos(t * 3)) * .12 * walk;
    torso.rotation.y = Math.sin(t * 1.5) * .06;
  }};
  return g;
}
export const commander = () => humanoid(1.05, true);
export const robot = () => humanoid(.72, false);

export function tank() {
  const g = G();
  P(g, loft([{z: -4.4, w: 4, h: 1.1, y: 1.4, n: 4}, {z: -4.15, w: 4.4, h: 1.5, y: 1.45, n: 4}, {z: 2.6, w: 4.4, h: 1.5, y: 1.45, n: 4}, {z: 4, w: 4, h: .9, y: 1.65, n: 4}, {z: 4.5, w: 3.2, h: .35, y: 1.75, n: 4}]), M());
  for (const sx of [-1, 1]) {
    P(g, loft([{z: -4.7, w: 1.1, h: .3, y: .95, n: 3}, {z: -4.35, w: 1.1, h: 1.35, y: .85, n: 3}, {z: 4.1, w: 1.1, h: 1.35, y: .85, n: 3}, {z: 4.6, w: 1.1, h: .4, y: .95, n: 3}]), D(), sx * 2.55);
    for (let i = 0; i < 6; i++) P(g, cyl(.5, .5, .25, 18), ME(), sx * 3.15, .72, -3.3 + i * 1.3, 0, 0, Math.PI / 2);
    P(g, loft([{z: -4.5, w: 1.4, h: .25, y: 1.6, n: 4}, {z: 4.2, w: 1.4, h: .25, y: 1.6, n: 4}]), L(), sx * 2.6);
  }
  const tur = G(); tur.position.set(0, 2.2, -.4); g.add(tur);
  P(tur, loft([{z: -2.3, w: 2.2, h: .8, y: .6, n: 3}, {z: -1.9, w: 3.2, h: 1.25, y: .6, n: 3}, {z: 1.2, w: 3.4, h: 1.25, y: .6, n: 3}, {z: 2.2, w: 2.4, h: .9, y: .55, n: 3}, {z: 2.5, w: 1.5, h: .55, y: .55, n: 3}]), M());
  P(tur, barrel(.2, 6.2), ME(), 0, .55, 2.3);
  P(tur, barrel(.32, .9), D(), 0, .55, 4.4);
  P(tur, barrel(.3, .55), D(), 0, .55, 8.1);
  P(tur, lathe([[0, 0], [.5, 0], [.5, .3], [.3, .5], [0, .5]]), L(), .8, 1.2, -.6);
  P(tur, cyl(.03, .03, 2.6, 6), D(), -1, 2.3, -1.6);
  g.userData = {muzzle: muzzle(tur, 8.7, .55), turret: tur, anim: t => { tur.rotation.y = Math.sin(t * .6) * .4; }};
  return g;
}

export function fighter() {
  const g = G(), b = G(); g.add(b);
  P(b, loft([{z: -6, w: 2.5, h: 1.15, n: 2.6}, {z: -5.2, w: 2.9, h: 1.4, n: 2.6}, {z: 0, w: 2.6, h: 1.5}, {z: 3, w: 1.6, h: 1.2, y: .1}, {z: 5.2, w: .8, h: .7, y: .1}, {z: 6.6, w: .05, h: .05, y: .05}]), L());
  P(b, sph(1), glass(), 0, .82, 2.6).scale.set(.55, .45, 1.4);
  for (const sx of [-1, 1]) {
    P(b, loft([{z: -1, w: .9, h: .9, n: 3}, {z: 1.4, w: .9, h: .9, n: 3}, {z: 1.6, w: .8, h: .8, n: 3}]), M(), sx * 1.15, -.15);
    P(b, cyl(.55, .5, .5), D(), sx * .65, 0, -6.15, Math.PI / 2);
    P(b, cyl(.4, .4, .08), glow(0xffb347), sx * .65, 0, -6.42, Math.PI / 2);
    P(b, wing(sx > 0 ? [[1.2, 1.4], [6.2, -2.3], [6.2, -3.6], [1.2, -3.3]] : [[-1.2, 1.4], [-1.2, -3.3], [-6.2, -3.6], [-6.2, -2.3]], .26), M());
    P(b, wing(sx > 0 ? [[.9, -4.4], [3.6, -5.8], [3.6, -6.6], [.9, -6.4]] : [[-.9, -4.4], [-.9, -6.4], [-3.6, -6.6], [-3.6, -5.8]], .2), M());
    P(b, fin([[0, -3.8], [2.6, -5.5], [2.6, -6.3], [0, -6.5]], .2), M(), sx * 1.0, .5, 0, 0, 0, sx * -.25);
    P(b, loft([{z: -1.2, w: .25, h: .25}, {z: -.8, w: .32, h: .32}, {z: 1.4, w: .32, h: .32}, {z: 2, w: .02, h: .02}]), L(), sx * 3.8, -.4, -1);
  }
  g.userData = {anim: t => { b.rotation.z = Math.sin(t * .8) * .18; b.position.y = Math.sin(t * 1.2) * .2; }};
  return g;
}

export function gunship() {
  const g = G();
  P(g, loft([{z: -1.8, w: 1.5, h: 1.7, y: 1.6}, {z: 0, w: 1.9, h: 2.2, y: 1.6}, {z: 2.4, w: 1.4, h: 1.8, y: 1.4}, {z: 3.6, w: .7, h: 1, y: 1.2}, {z: 4, w: .1, h: .1, y: 1.15}]), M());
  P(g, loft([{z: -1.6, w: 1, h: 1, y: 2}, {z: -6.5, w: .4, h: .5, y: 2.3}, {z: -7.1, w: .15, h: .25, y: 2.4}]), M());
  P(g, sph(1), glass(), 0, 2.55, 1.5).scale.set(.62, .5, 1.6);
  P(g, fin([[0, -6], [1.7, -6.9], [1.7, -7.4], [0, -7.3]], .18), L(), 0, 2.3);
  P(g, wing([[-1.8, -6.6], [1.8, -6.6], [1.8, -7.2], [-1.8, -7.2]], .14), L(), 0, 2.4);
  for (const sx of [-1, 1]) {
    P(g, loft([{z: -1.4, w: .6, h: .6}, {z: -1, w: .9, h: .9}, {z: 1, w: .9, h: .9}, {z: 1.3, w: .7, h: .7}]), L(), sx * .95, 2.9);
    P(g, wing(sx > 0 ? [[.8, .4], [2.7, .2], [2.7, -.6], [.8, -.7]] : [[-.8, .4], [-.8, -.7], [-2.7, -.6], [-2.7, .2]], .16), M(), 0, 1.4);
    P(g, loft([{z: -1, w: .55, h: .55}, {z: 1, w: .55, h: .55}, {z: 1.15, w: .4, h: .4}]), D(), sx * 2.35, 1.1);
  }
  P(g, sph(.35), D(), 0, .65, 3); P(g, barrel(.08, 1.2), ME(), 0, .6, 3.1);
  const rot = G(); rot.position.set(0, 3.55, 0); g.add(rot);
  P(rot, cyl(.35, .35, .45), ME());
  for (let i = 0; i < 4; i++) P(rot, wing([[0, -.28], [6.2, -.2], [6.2, .2], [0, .3]], .1), D(), 0, .1, 0, 0, i * Math.PI / 2);
  const tr = G(); tr.position.set(.32, 3.1, -7); g.add(tr);
  for (let i = 0; i < 2; i++) P(tr, wing([[-.1, 0], [.1, 0], [.1, 1.1], [-.1, 1.1]], .06), D(), 0, 0, 0, i * Math.PI);
  g.userData = {muzzle: muzzle(g, 4.4, .6), anim: t => { rot.rotation.y = t * 18; tr.rotation.x = t * 25; g.children[0].parent.position.y = Math.sin(t * 1.4) * .25; }};
  return g;
}

export function warship() {
  const g = G(), hull = toon(AC.navy);
  P(g, loft([{z: -12, w: 4.6, h: 2.6, y: .6, n: 3, tb: .3}, {z: -8, w: 5.4, h: 3, y: .5, n: 3, tb: .4}, {z: 4, w: 5.4, h: 3, y: .5, n: 3, tb: .5}, {z: 9, w: 4, h: 3.1, y: .7, n: 3, tb: .7}, {z: 12, w: 1.4, h: 3.3, y: .9, n: 3, tb: .9}, {z: 13.2, w: .1, h: 3.2, y: 1.1, n: 3, tb: .9}]), hull);
  P(g, wing([[-2.55, -11.8], [2.55, -11.8], [2.6, 4], [1.9, 9], [.5, 12.4], [-.5, 12.4], [-1.9, 9], [-2.6, 4]], .14), D(), 0, 2.02);
  P(g, loft([{z: -4.2, w: 3.3, h: 2.2, y: 3.1, n: 4}, {z: 2.6, w: 3.6, h: 2.5, y: 3.2, n: 4}, {z: 3.4, w: 3, h: 2.1, y: 3.2, n: 4}]), L());
  P(g, loft([{z: -.2, w: 3, h: 1.3, y: 4.9, n: 4}, {z: 2.4, w: 3.2, h: 1.4, y: 4.9, n: 4}, {z: 2.8, w: 2.6, h: 1.1, y: 4.9, n: 4}]), L());
  P(g, loft([{z: 2.2, w: 3.3, h: .32, y: 5.1, n: 6}, {z: 2.75, w: 2.7, h: .32, y: 5.1, n: 6}]), D());
  P(g, vloft([{z: 4.2, w: 1.5, h: 2.1}, {z: 6.3, w: 1.2, h: 1.7}, {z: 6.5, w: 1.1, h: 1.6}]), M(), 0, 0, -2.6);
  P(g, cyl(.16, .2, 4.2, 8), ME(), 0, 7.6, .8);
  P(g, cyl(.08, .08, 3, 6), ME(), 0, 8.6, .8, 0, 0, Math.PI / 2);
  const radar = G(); radar.position.set(0, 9.8, .8); g.add(radar);
  P(radar, lathe([[0, 0], [1.1, .25], [1.2, .45], [0, .15]]), L(), 0, 0, 0, Math.PI / 2.4);
  const tur = [];
  for (const [z, ry] of [[7, 0], [-9, Math.PI]]) {
    const t = G(); t.position.set(0, 2.1, z); t.rotation.y = ry; g.add(t); tur.push(t);
    P(t, lathe([[0, 0], [1.3, 0], [1.3, .5], [1, 1], [0, 1.05]]), L());
    P(t, barrel(.16, 3.2), ME(), 0, .55, .8);
  }
  for (const sx of [-1, 1]) P(g, cyl(.3, .35, .6), ME(), sx * 1.8, 4.6, -3.6);
  g.userData = {muzzle: muzzle(tur[0], 4.1, .55), anim: t => { g.rotation.z = Math.sin(t * .9) * .03; radar.rotation.y = t * 1.5; }};
  return g;
}

export function sub() {
  const g = G(), hull = toon(0x34435a);
  P(g, loft([{z: -11, w: .3, h: .3, n: 2}, {z: -9, w: 1.8, h: 1.8, n: 2}, {z: -4, w: 3, h: 3, n: 2}, {z: 6, w: 3, h: 3, n: 2}, {z: 9, w: 2.4, h: 2.4, n: 2}, {z: 10.4, w: .6, h: .6, n: 2}]), hull);
  P(g, vloft([{z: 1.2, w: .9, h: 3.2}, {z: 2.9, w: .8, h: 2.8}, {z: 3.15, w: .5, h: 2.2}]), hull, 0, 0, 3);
  P(g, wing([[-2, 3.4], [2, 3.4], [2, 2.6], [-2, 2.6]], .14), M(), 0, 2.4);
  P(g, wing([[-2.4, -8.4], [2.4, -8.4], [2.4, -9.3], [-2.4, -9.3]], .16), M());
  P(g, fin([[-2.2, -8.4], [2.2, -8.4], [2.2, -9.3], [-2.2, -9.3]], .16), M());
  P(g, loft([{z: -2, w: 3.05, h: .25, y: .6, n: 2}, {z: 6, w: 3.05, h: .25, y: .6, n: 2}]), L());
  const prop = G(); prop.position.z = -11.2; g.add(prop);
  for (let i = 0; i < 5; i++) spinBlade(prop, [[-.12, 0], [.12, 0], [.2, 1.3], [-.2, 1.3]], ME(), i * Math.PI * 2 / 5);
  g.userData = {muzzle: muzzle(g, 10.6), anim: t => { prop.rotation.z = t * 6; g.position.y = Math.sin(t * .7) * .2; }};
  return g;
}

export function artillery() {
  const g = G();
  P(g, lathe([[0, 0], [5.2, 0], [5.2, .6], [4.6, .9], [4.4, 1.4], [0, 1.4]], 32), toon(0x9b9a92));
  const tur = G(); tur.position.y = 1.4; g.add(tur);
  P(tur, loft([{z: -3.4, w: 3.6, h: 2, y: 1.4, n: 3}, {z: -2.8, w: 4.4, h: 2.6, y: 1.5, n: 3}, {z: 1.6, w: 4.4, h: 2.6, y: 1.5, n: 3}, {z: 2.6, w: 3.4, h: 2, y: 1.4, n: 3}]), M());
  P(tur, loft([{z: -2.6, w: 4.5, h: .35, y: 2.2, n: 5}, {z: 1.5, w: 4.5, h: .35, y: 2.2, n: 5}]), L());
  const bar = G(); bar.position.set(0, 1.9, 2.2); bar.rotation.x = -.42; tur.add(bar);
  P(bar, sph(1.1), ME());
  P(bar, barrel(.55, 12.5, 20), ME());
  for (const sx of [-1, 1]) P(bar, barrel(.22, 4), D(), sx * .7, .45, .4);
  P(bar, barrel(.72, 1), D(), 0, 0, 5); P(bar, barrel(.75, 1.1), D(), 0, 0, 12);
  g.userData = {muzzle: muzzle(bar, 13.4), turret: tur, barrel: bar, anim: t => { tur.rotation.y = Math.sin(t * .4) * .5; }};
  return g;
}
