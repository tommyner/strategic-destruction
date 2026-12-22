// Vex Collective: sleek, swept, fast. Crimson, graphite and gold, orange glow.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {vloft, spinBlade} from './models_a.js';

export const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
const GL = () => glow(VC.glow);
const muzzle = (par, z, y = 0, x = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); par.add(o); return o; };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);
function limb(par, a, b, r, mat) {
  const d = b.clone().sub(a), m = P(par, cap(r, d.length()), mat);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}
// reverse-knee (bird-like) leg from hip; returns group so it can swing
function birdLeg(par, x, hipY, s = 1) {
  const leg = G(); leg.position.set(x, hipY, 0); par.add(leg);
  const k = V3(0, -1.6 * s, 1.0 * s), an = V3(0, -3.3 * s, -.5 * s), toe = V3(0, -3.75 * s, .9 * s);
  P(leg, sph(.5 * s), ME());
  limb(leg, V3(0, 0, 0), k, .42 * s, M()); P(leg, sph(.45 * s), GR(), k.x, k.y, k.z);
  limb(leg, k, an, .32 * s, GR()); P(leg, sph(.34 * s), ME(), an.x, an.y, an.z);
  for (const a of [-.45, 0, .45]) limb(leg, an, toe.clone().add(V3(Math.sin(a) * .7 * s, 0, 0)), .16 * s, D());
  limb(leg, an, V3(0, -3.75 * s, -1.0 * s), .14 * s, D());
  return leg;
}

export function commander() {
  const g = G(), body = G(); g.add(body);
  const legs = [birdLeg(body, -1.0, 4.4), birdLeg(body, 1.0, 4.4)];
  const torso = G(); body.add(torso);
  P(torso, vloft([{z: 4.2, w: 1.3, h: 1.1}, {z: 5.0, w: 2.1, h: 1.4}, {z: 6.2, w: 3.1, h: 1.7, n: 2.2}, {z: 6.9, w: 2.5, h: 1.4}, {z: 7.2, w: 1.2, h: .9}]), M());
  P(torso, vloft([{z: 5.4, w: 1.2, h: .3, y: -.75}, {z: 6.6, w: 1.9, h: .3, y: -.8}, {z: 7, w: 1, h: .2, y: -.7}]), AU());
  P(torso, loft([{z: -.7, w: .8, h: .6, tt: .3}, {z: 0, w: 1.0, h: .75, tt: .3}, {z: .9, w: .4, h: .3, tt: .3}, {z: 1.1, w: .1, h: .1}]), GR(), 0, 7.55);
  P(torso, cap(.07, .55), GL(), 0, 7.62, .55, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) {
    P(torso, fin([[0, .4], [2.4, -1.4], [2.4, -1.9], [0, -.9]], .16), GR(), sx * 1.4, 6.7, 0, 0, 0, sx * -.55);
    P(torso, sph(.5), ME(), sx * 1.7, 6.4, 0);
    limb(torso, V3(sx * 1.8, 6.3, 0), V3(sx * 2.0, 5.2, .5), .32, GR());
  }
  const rg = G(); rg.position.set(2.05, 5.0, .4); torso.add(rg);
  for (const sx of [-1, 1]) P(rg, loft([{z: -1, w: .22, h: .4, n: 4}, {z: 4, w: .22, h: .4, n: 4}, {z: 4.4, w: .1, h: .2, n: 4}]), D(), sx * .22);
  for (let i = 0; i < 4; i++) P(rg, tor(.42, .09, 16), GL(), 0, 0, .3 + i * .95);
  P(rg, cyl(.4, .4, 1.6), GR(), 0, 0, -.6, Math.PI / 2);
  P(torso, fin([[0, .6], [1.6, -.4], [1.6, -.9], [0, -.6]], .16), AU(), -2.0, 4.9, .5, 0, 0, Math.PI);
  g.userData = {muzzle: muzzle(rg, 4.6), anim: (t, walk = 1) => {
    const w = Math.sin(t * 3.6) * .3 * walk;
    legs[0].rotation.x = w; legs[1].rotation.x = -w; body.position.y = Math.abs(Math.cos(t * 3.6)) * .15 * walk;
    torso.rotation.y = Math.sin(t * 1.7) * .08;
  }};
  return g;
}

export function robot() {
  const g = G(), body = G(); g.add(body);
  const legs = [birdLeg(body, -.9, 3.8, .85), birdLeg(body, .9, 3.8, .85)];
  const pod = G(); pod.position.y = 4.1; body.add(pod);
  P(pod, loft([{z: -1.6, w: 1.1, h: .9, tt: .2}, {z: -1.0, w: 2.1, h: 1.5, tt: .25}, {z: .9, w: 1.9, h: 1.3, tt: .3}, {z: 1.7, w: .9, h: .5, tt: .3}, {z: 1.9, w: .1, h: .1}]), M());
  P(pod, loft([{z: .7, w: 1.5, h: .25, y: .25, n: 3}, {z: 1.6, w: .7, h: .15, y: .1, n: 3}]), GL());
  P(pod, fin([[0, -.4], [1.2, -1.4], [1.2, -1.8], [0, -1.4]], .14), AU(), 0, .6);
  for (const sx of [-1, 1]) {
    P(pod, loft([{z: -.6, w: .5, h: .5, n: 3}, {z: .8, w: .5, h: .5, n: 3}]), GR(), sx * 1.25);
    P(pod, barrel(.1, 1.5), ME(), sx * 1.25, .08, .7);
  }
  g.scale.setScalar(.8);
  g.userData = {muzzle: muzzle(pod, 2.4, .08, 1.25), anim: (t, walk = 1) => {
    const w = Math.sin(t * 4.5) * .35 * walk;
    legs[0].rotation.x = w; legs[1].rotation.x = -w; pod.position.y = 4.1 + Math.abs(Math.cos(t * 4.5)) * .15 * walk;
  }};
  return g;
}

export function tank() {
  const g = G(), b = G(); g.add(b);
  P(b, loft([{z: -4.2, w: 3.6, h: .8, y: 1.8, n: 3, tt: .3}, {z: -3.8, w: 4.4, h: 1.2, y: 1.8, n: 3, tt: .3}, {z: 1, w: 4.6, h: 1.1, y: 1.8, n: 3, tt: .3}, {z: 3.6, w: 3.4, h: .7, y: 1.75, n: 3, tt: .3}, {z: 4.9, w: 1.3, h: .25, y: 1.7, n: 3}]), M());
  P(b, loft([{z: -3.2, w: 3, h: .25, y: 2.3, n: 4}, {z: 2.4, w: 3.4, h: .25, y: 2.3, n: 4}, {z: 3.4, w: 2, h: .2, y: 2.25, n: 4}]), GR());
  for (const sx of [-1, 1]) {
    P(b, loft([{z: -3.9, w: .6, h: .4}, {z: -3.3, w: 1.4, h: .9}, {z: 2.7, w: 1.4, h: .9}, {z: 3.7, w: .5, h: .4}]), GR(), sx * 2.45, 1.05);
    P(b, cap(.09, 5.6), GL(), sx * 2.45, .58, -.3, Math.PI / 2);
    P(b, fin([[0, -3.4], [1.1, -4.2], [1.1, -4.6], [0, -4.3]], .14), AU(), sx * 1.5, 2.1, 0, 0, 0, sx * -.4);
  }
  const tur = G(); tur.position.set(0, 2.4, -.8); b.add(tur);
  P(tur, loft([{z: -1.8, w: 2.1, h: .5, y: .25, tt: .35, n: 3}, {z: -1.4, w: 2.8, h: .8, y: .3, tt: .35, n: 3}, {z: 1.2, w: 2.4, h: .7, y: .3, tt: .35, n: 3}, {z: 2, w: 1.1, h: .35, y: .25, n: 3}]), GR());
  for (const sx of [-1, 1]) {
    P(tur, barrel(.13, 5), ME(), sx * .35, .3, 1.6);
    P(tur, tor(.2, .06, 12), GL(), sx * .35, .3, 3.4);
  }
  g.userData = {muzzle: muzzle(tur, 6.8, .3, .35), turret: tur, anim: t => {
    b.position.y = Math.sin(t * 2) * .18 + .15; b.rotation.z = Math.sin(t * 1.3) * .03; tur.rotation.y = Math.sin(t * .7) * .4;
  }};
  return g;
}

export function fighter() {
  const g = G(), b = G(); g.add(b);
  P(b, loft([{z: -6.5, w: 1.4, h: .95}, {z: -5.5, w: 1.9, h: 1.2}, {z: 1, w: 1.9, h: 1.2}, {z: 4, w: 1.1, h: .9, y: .05}, {z: 6.4, w: .5, h: .4, y: .05}, {z: 7.7, w: .04, h: .04, y: .03}]), GR());
  P(b, sph(1), glass(0xffc27a), 0, .65, 3.1).scale.set(.45, .38, 1.3);
  P(b, wing([[.8, 1.8], [5.8, -4.6], [5.8, -5.5], [.8, -5.7], [-.8, -5.7], [-5.8, -5.5], [-5.8, -4.6], [-.8, 1.8]], .24), M());
  P(b, wing([[.8, 3.7], [2.3, 2.8], [2.3, 2.4], [.8, 2.6], [-.8, 2.6], [-2.3, 2.4], [-2.3, 2.8], [-.8, 3.7]], .14), AU());
  P(b, fin([[0, -2.6], [2.9, -5.4], [2.9, -6.3], [0, -6.4]], .18), M(), 0, .45);
  P(b, cyl(.62, .55, .6), D(), 0, 0, -6.7, Math.PI / 2);
  P(b, cyl(.45, .45, .08), GL(), 0, 0, -7.02, Math.PI / 2);
  for (const sx of [-1, 1]) P(b, cap(.05, 2.4), GL(), sx * 5.8, .05, -5.05, Math.PI / 2);
  g.userData = {anim: t => { b.rotation.z = Math.sin(t * 1.1) * .3; b.position.y = Math.sin(t * 1.5) * .25; }};
  return g;
}

export function gunship() {
  const g = G();
  P(g, loft([{z: -4, w: 1.2, h: .8, y: 2, tt: .3}, {z: -3, w: 2, h: 1.4, y: 2, tt: .3}, {z: 1.5, w: 2.2, h: 1.6, y: 1.9, tt: .3}, {z: 3.5, w: 1.2, h: 1, y: 1.7, tt: .3}, {z: 4.4, w: .2, h: .2, y: 1.6}]), M());
  P(g, sph(1), glass(0xffc27a), 0, 2.45, 2.2).scale.set(.6, .42, 1.2);
  for (const sx of [-1, 1]) P(g, fin([[0, -2.8], [1.6, -4.2], [1.6, -4.6], [0, -4.1]], .14), AU(), sx * .5, 2.4, 0, 0, 0, sx * -.6);
  P(g, wing([[.8, .7], [3.2, .4], [3.2, -.6], [.8, -.9], [-.8, -.9], [-3.2, -.6], [-3.2, .4], [-.8, .7]], .2), GR(), 0, 2.1);
  const fans = [];
  for (const sx of [-1, 1]) {
    const d = G(); d.position.set(sx * 3.7, 2.1, 0); d.rotation.x = .2; g.add(d);
    P(d, tor(1.4, .3, 32), GR(), 0, 0, 0, Math.PI / 2);
    P(d, cyl(.25, .25, .5), ME());
    const f = G(); d.add(f); fans.push(f);
    for (let i = 0; i < 5; i++) P(f, wing([[0, -.16], [1.25, -.1], [1.25, .14], [0, .2]], .06), D(), 0, 0, 0, 0, i * Math.PI * 2 / 5);
    P(d, cyl(1.12, 1.12, .04, 24), glow(0xff9a4a)).position.y = -.2;
  }
  for (const sx of [-1, 1]) P(g, barrel(.09, 1.6), ME(), sx * .25, 1.15, 3);
  P(g, sph(.4), D(), 0, 1.2, 2.9);
  g.userData = {muzzle: muzzle(g, 4.6, 1.15, .25), anim: t => { for (const f of fans) f.rotation.y = t * 20; g.position.y = Math.sin(t * 1.6) * .3; }};
  return g;
}

export function warship() {
  const g = G();
  P(g, loft([{z: -12, w: 3, h: 2.6, y: .6, n: 3, tt: .35, tb: .4}, {z: 6, w: 3.6, h: 2.8, y: .6, n: 3, tt: .35, tb: .5}, {z: 11, w: 2, h: 2.8, y: .7, n: 3, tt: .4, tb: .8}, {z: 14, w: .1, h: 2.6, y: .9, n: 3, tb: .9}]), GR());
  P(g, loft([{z: -11.9, w: 3.05, h: .3, y: .2, n: 3}, {z: 6, w: 3.65, h: .3, y: .2, n: 3}, {z: 11, w: 2.1, h: .3, y: .25, n: 3}]), M());
  for (const sx of [-1, 1]) {
    P(g, loft([{z: -10, w: .2, h: .3}, {z: -9, w: .9, h: 1.2, tb: .5}, {z: 2, w: .9, h: 1.2, tb: .5}, {z: 4, w: .1, h: .5}]), GR(), sx * 4.3, .3);
    P(g, wing([[0, -6], [4.2, -7], [4.2, -3], [0, -1]].map(([x, z]) => [x * sx, z]), .2), GR(), 0, 1.0);
  }
  P(g, loft([{z: -5, w: 3, h: 2.6, y: 3, n: 3, tt: .45}, {z: 2, w: 3.2, h: 3, y: 3.2, n: 3, tt: .45}, {z: 3.5, w: 2, h: 2, y: 3.1, n: 3, tt: .5}, {z: 3.9, w: .3, h: .5, y: 3}]), M());
  P(g, loft([{z: -2.4, w: 2, h: 2.2, y: 5.4, n: 3, tt: .6}, {z: 1, w: 2.1, h: 2.4, y: 5.4, n: 3, tt: .6}, {z: 1.6, w: .6, h: .8, y: 5.3, n: 3}]), GR());
  for (const sx of [-1, 1]) P(g, loft([{z: 0, w: .06, h: .8, y: 5.5, n: 6}, {z: .9, w: .06, h: .7, y: 5.4, n: 6}]), GL(), sx * .62, 0, 0, 0, 0, sx * .35);
  const t = G(); t.position.set(0, 2.1, 7.4); g.add(t);
  P(t, loft([{z: -1.3, w: 1.6, h: .7, y: .35, n: 3, tt: .4}, {z: -.9, w: 2.2, h: 1, y: .45, n: 3, tt: .4}, {z: .9, w: 1.6, h: .8, y: .4, n: 3, tt: .4}, {z: 1.3, w: .5, h: .4, y: .35, n: 3}]), GR());
  P(t, barrel(.15, 4.2), ME(), 0, .45, .9);
  for (let i = 0; i < 4; i++) for (const sx of [-.45, .45]) P(g, loft([{z: 0, w: .7, h: .12, n: 6}, {z: .7, w: .7, h: .12, n: 6}]), D(), sx, 2.08, -9.6 + i * .9);
  g.userData = {muzzle: muzzle(t, 5.3, .45), anim: tt => { g.rotation.z = Math.sin(tt * 1.1) * .025; }};
  return g;
}

export function sub() {
  const g = G();
  P(g, loft([{z: -8, w: 1, h: .4}, {z: -6, w: 5, h: 1.2}, {z: 2, w: 7, h: 1.6}, {z: 6, w: 4, h: 1.3}, {z: 8.5, w: .6, h: .4}]), GR());
  P(g, wing([[3.3, 2], [7.4, -3.2], [7.4, -4], [3.2, -3.4], [-3.2, -3.4], [-7.4, -4], [-7.4, -3.2], [-3.3, 2]], .3), GR());
  P(g, fin([[0, -.5], [1.6, -2.4], [1.6, -3], [0, -2.6]], .16), M(), 0, .6);
  P(g, loft([{z: 2, w: 2.6, h: .2, y: .7, n: 3}, {z: 6, w: 1.4, h: .15, y: .55, n: 3}]), M());
  P(g, tor(.7, .16, 20), GL(), 0, 0, -8.1);
  for (const sx of [-1, 1]) P(g, cap(.1, .4), GL(), sx * .9, .25, 7.4, 0, 0, Math.PI / 2);
  g.userData = {muzzle: muzzle(g, 8.8), anim: t => { g.position.y = Math.sin(t * .8) * .2; g.rotation.z = Math.sin(t * .6) * .04; }};
  return g;
}

export function artillery() {
  const g = G();
  P(g, lathe([[0, 0], [5, 0], [5, .7], [4.2, 1.1], [3.8, 1.5], [0, 1.5]], 6), GR());
  P(g, lathe([[5.05, .45], [5.05, .62], [4.2, .62], [4.2, .45]], 6), GL());
  const tur = G(); tur.position.y = 1.5; g.add(tur);
  P(tur, loft([{z: -3, w: 2.6, h: 1.4, y: 1.1, n: 3, tt: .45}, {z: -2.4, w: 3.8, h: 2.2, y: 1.2, n: 3, tt: .45}, {z: 1.4, w: 3.4, h: 2, y: 1.2, n: 3, tt: .45}, {z: 2.2, w: 1.6, h: 1, y: 1.1, n: 3}]), M());
  for (const sx of [-1, 1]) P(tur, cyl(.5, .5, 2.6), GR(), sx * 2.3, 1.2, -1.2, Math.PI / 2);
  const bar = G(); bar.position.set(0, 1.9, 1.4); bar.rotation.x = -.42; tur.add(bar);
  P(bar, sph(.9), ME());
  for (const sx of [-1, 1]) P(bar, loft([{z: 0, w: .3, h: .7, n: 4}, {z: 13, w: .3, h: .7, n: 4}, {z: 13.6, w: .14, h: .35, n: 4}]), D(), sx * .42);
  for (let i = 0; i < 6; i++) P(bar, tor(.85, .12, 18), GL(), 0, 0, 1.5 + i * 1.9);
  g.userData = {muzzle: muzzle(bar, 13.8), turret: tur, barrel: bar, anim: t => { tur.rotation.y = Math.sin(t * .4 + 1) * .5; }};
  return g;
}
