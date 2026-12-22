// Vex Collective aircraft: delta jets, forward-swept striker, flying wing, ducted-fan gunships.
// Owned by the air-and-naval agent. Uses the kit from air_a.js.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {mg, cg, mz, V3, limb, stAt, band, belt, wings2, fins2, pylon, bomb, missile, nozzle, canopy, flyBob, pulse, bay, NL, vloft} from './air_a.js';

export const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e, hot: 0xffa24a};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal);
const GL = () => glow(VC.glow), GS = () => glass(0xffc27a);
const vBomb = (par, x, y, z, s, glide = false) => bomb(par, x, y, z, s, GR(), AU(), D(), glide ? D() : null);
const vMis = (par, x, y, z, len, r) => missile(par, x, y, z, len, r, GR(), M(), AU());
const lights = (par, x, y, z) => { for (const sx of [-1, 1]) P(par, NL(), glow(sx > 0 ? 0x55ff77 : 0xff4a4a), sx * x, y, z); };
// glowing slit (vents, emitters)
const slit = (par, x, y, z, len, w = .08, ry = 0) => P(par, cap(w, len, 6), GL(), x, y, z, Math.PI / 2, ry, 0);

// cranked delta fighter with canards, single engine, wing bombs
export function fighter() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -6.4, w: 1.7, h: 1.1}, {z: -5.4, w: 2.4, h: 1.35}, {z: -1, w: 2.6, h: 1.4, tt: .2}, {z: 2.5, w: 1.9, h: 1.2, y: .05, tt: .25}, {z: 4.8, w: 1.15, h: .85, y: .05, tt: .25}, {z: 6.6, w: .45, h: .35, y: .03}, {z: 8.0, w: .04, h: .04}];
  P(b, loft(st), GR());
  const ns = stAt(st, 6.7); P(b, loft([{...ns, w: ns.w + .03, h: ns.h + .03}, {z: 8.04, w: .05, h: .05}]), M());
  for (const z of [5.2, 1.6, -2.2, -4.6]) band(b, st, z, D());
  wings2(b, [[0, 6.6], [.42, 4.2], [.75, 2.5], [.2, 2.2], [0, 3]], .12, M(), .32, .02);   // chines
  wings2(b, [[0, 2.4], [1.2, -.4], [5.4, -4.6], [5.4, -5.4], [0, -5.8]], .24, M(), .8);
  wings2(b, [[0, 2.15], [1.15, -.55], [5.35, -4.75], [5.35, -4.95], [1.0, -.9], [0, 1.7]], .09, AU(), .8, .11);
  wings2(b, [[.6, -5.2], [4.9, -5.0], [4.95, -5.35], [.6, -5.72]], .09, GR(), .8, .1);
  for (const sx of [-1, 1]) slit(b, sx * 6.22, 0, -5.0, .55, .05);
  wings2(b, [[0, 3.7], [1.5, 2.7], [1.5, 2.3], [0, 2.5]], .14, M(), .85, .18, 0, .1);
  wings2(b, [[1.25, 2.85], [1.5, 2.7], [1.5, 2.3], [1.25, 2.38]], .16, AU(), .85, .18, 0, .1);
  for (const sx of [-1, 1]) {
    const it = [{z: -1.5, w: .7, h: .7, y: -.35, n: 3}, {z: 1.6, w: .85, h: .85, y: -.35, n: 3}, {z: 1.9, w: .85, h: .85, y: -.33, n: 3}];
    P(b, loft(it), GR(), sx * .95); band(b, it, 1.82, AU(), sx * .95, .08, .04);
    P(b, loft([{z: 1.86, w: .66, h: .66, y: -.33, n: 3}, {z: 1.94, w: .66, h: .66, y: -.33, n: 3}]), D(), sx * .95);
    P(b, wing([[-.18, -1], [.18, -1], [.18, -2.8], [-.18, -2.8]], .05), D(), sx * .5, -.62);
  }
  P(b, fin([[0, -2.4], [3.0, -5.2], [3.0, -6.1], [0, -6.3]], .18), M(), 0, .5);
  P(b, fin([[2.55, -4.85], [3.0, -5.2], [3.0, -6.1], [2.55, -6.0]], .2), AU(), 0, .5);
  P(b, fin([[.3, -5.75], [2.5, -5.85], [2.5, -6.1], [.3, -6.3]], .2), GR(), 0, .5);
  fins2(b, [[0, -4], [-.8, -5], [-.8, -5.6], [0, -5.8]], .1, M(), .7, -.4, 0, -.4);
  P(b, loft([{z: -5, w: .3, h: .2, y: .55}, {z: -1, w: .7, h: .4, y: .6}, {z: 2, w: .6, h: .4, y: .58}, {z: 2.4, w: .3, h: .2, y: .55}]), GR());
  for (const sx of [-1, 1]) slit(b, sx * .24, .78, -1.8, .9, .04);
  const noz = [nozzle(b, 0, 0, -6.35, .72, 1.1, ME(), VC.hot, AU())];
  canopy(b, 0, .63, 3.3, .46, .4, 1.4, GS(), D(), [-.3, .35]);
  P(b, sph(.12, 10, 8), D(), 0, .42, 4.75); P(b, sph(.07, 8, 6), GL(), 0, .44, 4.85);
  const mzs = [];
  for (const sx of [-1, 1]) {
    pylon(b, sx * 2.6, -.1, -3.0, 1.6, .28, D()); vBomb(b, sx * 2.6, -.55, -3.0, .55, true);
    pylon(b, sx * 4.2, -.1, -4.1, 1.4, .26, D()); mzs.push(vMis(b, sx * 4.2, -.48, -4.1, 2.0, .1).userData.tip);
  }
  lights(b, 6.25, .1, -4.6);
  P(b, barrel(.045, .7), ME(), -.6, .2, 2.6); P(b, sph(.05, 8, 6), GL(), -.6, .2, 3.32);
  g.userData = {muzzle: mz(b, -.6, .2, 3.35), muzzles: mzs, anim: t => { flyBob(b, t, 1.3); pulse(noz, t); }};
  return g;
}

// forward-swept wing striker: diamond intakes, vectoring nozzles, bombs and missiles
export function strike_fighter() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -6.8, w: 1.9, h: .9, n: 3}, {z: -5.6, w: 3.0, h: 1.25, n: 3}, {z: -1, w: 3.0, h: 1.35, tt: .25}, {z: 2.8, w: 1.9, h: 1.2, y: .06, tt: .3}, {z: 5.2, w: 1.1, h: .85, y: .05, tt: .3}, {z: 7, w: .5, h: .4, y: .03}, {z: 8.4, w: .05, h: .05}];
  P(b, loft(st), GR());
  const ns = stAt(st, 7.1); P(b, loft([{...ns, w: ns.w + .03, h: ns.h + .03}, {z: 8.44, w: .06, h: .06}]), M());
  for (const z of [5.6, 2.0, -2.4, -5]) band(b, st, z, D());
  belt(b, st, .1, .12, M(), .05, -6.6, 7.6);
  wings2(b, [[0, -.6], [5.6, 1.4], [5.6, .4], [0, -3.6]], .26, M(), 1.3);
  wings2(b, [[0, -.75], [5.5, 1.3], [5.5, 1.1], [0, -1.1]], .1, AU(), 1.3, .12);
  wings2(b, [[.4, -3.2], [5.3, .55], [5.3, .85], [.4, -2.8]], .1, GR(), 1.3, .12);
  for (const sx of [-1, 1]) slit(b, sx * 6.95, 0, .9, .6, .05);
  wings2(b, [[0, 4.0], [2.0, 2.8], [2.0, 2.3], [0, 2.4]], .15, M(), 1.0, .15, 0, .06);
  wings2(b, [[1.7, 3.0], [2.0, 2.8], [2.0, 2.3], [1.7, 2.33]], .17, AU(), 1.0, .15, 0, .06);
  fins2(b, [[0, -3.2], [2.6, -5.4], [2.6, -6.3], [0, -6.5]], .18, M(), 1.1, .55, 0, .45);
  fins2(b, [[2.2, -5.1], [2.6, -5.4], [2.6, -6.3], [2.2, -6.2]], .2, AU(), 1.1, .55, 0, .45);
  wings2(b, [[0, -4.8], [2.4, -6.2], [2.4, -6.9], [0, -6.9]], .15, GR(), 1.4);
  const noz = [];
  for (const sx of [-1, 1]) {
    P(b, loft([{z: -7.4, w: .98, h: .5, n: 5}, {z: -6.4, w: 1.05, h: .75, n: 5}]), D(), sx * .75, -.05);
    const n = P(b, loft([{z: -7.48, w: .8, h: .3, n: 5}, {z: -7.2, w: .8, h: .3, n: 5}]), glow(VC.hot), sx * .75, -.05);
    noz.push({id: sx, userData: {glow: n}});
    const it = [{z: -1.2, w: .8, h: .9, y: -.15, n: 1.6}, {z: 2.5, w: 1.0, h: 1.1, y: -.12, n: 1.6}, {z: 2.8, w: 1.0, h: 1.1, y: -.1, n: 1.6}];
    P(b, loft(it), GR(), sx * 1.55); band(b, it, 2.72, AU(), sx * 1.55, .08, .04);
    P(b, loft([{z: 2.76, w: .78, h: .88, y: -.1, n: 1.6}, {z: 2.84, w: .78, h: .88, y: -.1, n: 1.6}]), D(), sx * 1.55);
  }
  canopy(b, 0, .72, 3.6, .48, .42, 1.6, GS(), D(), [-.35, .3]);
  P(b, loft([{z: -5, w: .4, h: .2, y: .65}, {z: -1, w: .9, h: .45, y: .7}, {z: 1.8, w: .7, h: .45, y: .7}, {z: 2.2, w: .3, h: .2, y: .66}]), GR());
  for (const sx of [-1, 1]) slit(b, sx * .3, .9, -1.5, 1.1, .04);
  const mzs = [];
  for (const sx of [-1, 1]) {
    pylon(b, sx * 3.0, -.12, -1.2, 1.6, .28, D()); vBomb(b, sx * 3.0, -.58, -1.2, .55, true);
    pylon(b, sx * 5.0, -.12, -.1, 1.4, .26, D()); mzs.push(vMis(b, sx * 5.0, -.5, -.1, 1.9, .1).userData.tip);
    vBomb(b, sx * .55, -.98, -1.5, .62);
  }
  P(b, loft([{z: -3.2, w: 1.6, h: .2, n: 4}, {z: .2, w: 1.6, h: .2, n: 4}]), D(), 0, -.68);
  lights(b, 6.9, .1, .3);
  P(b, barrel(.045, .7), ME(), .95, .45, 3); P(b, sph(.05, 8, 6), GL(), .95, .45, 3.72);
  g.userData = {muzzle: mz(b, .95, .45, 3.75), muzzles: mzs, anim: t => { flyBob(b, t, 1.2); pulse(noz, t); }};
  return g;
}

// swept-wing bomber with canards, underslung engines, open bay
export function bomber() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -10.5, w: 1.4, h: 1.0, y: .3}, {z: -9, w: 2.6, h: 1.6, y: .2}, {z: -2, w: 3.0, h: 1.9, tt: .25}, {z: 5, w: 2.4, h: 1.7, tt: .3}, {z: 8.5, w: 1.4, h: 1.2, y: -.05, tt: .3}, {z: 10.4, w: .6, h: .55, y: -.1}, {z: 11.6, w: .05, h: .05, y: -.15}];
  P(b, loft(st), GR());
  const ns = stAt(st, 10.2); P(b, loft([{...ns, w: ns.w + .03, h: ns.h + .03}, {z: 11.64, w: .06, h: .06, y: -.15}]), M());
  for (const z of [8.8, 5.5, 2, -5.5, -8.5]) band(b, st, z, D());
  belt(b, st, .15, .14, M(), .05, -10, 11);
  wings2(b, [[0, 1.5], [4.4, -3.4], [9.0, -1.0], [9.0, -2.4], [4.4, -6.6], [0, -5.5]], .32, M(), 1.2, -.1, 0, .05);
  wings2(b, [[0, 1.35], [4.4, -3.5], [8.9, -1.1], [8.9, -1.4], [4.4, -3.95], [0, .85]], .1, AU(), 1.2, .05, 0, .05);
  wings2(b, [[.5, -5.0], [4.4, -6.05], [8.4, -2.35], [8.4, -2.65], [4.4, -6.45], [.5, -5.4]], .1, GR(), 1.2, .05, 0, .05);
  for (const sx of [-1, 1]) slit(b, sx * 10.15, -.1 + 9 * Math.sin(.05), -1.7, .7, .06);
  wings2(b, [[0, 7.2], [2.2, 5.8], [2.2, 5.3], [0, 5.6]], .16, M(), 1.0, .2);
  wings2(b, [[1.85, 6.0], [2.2, 5.8], [2.2, 5.3], [1.85, 5.38]], .18, AU(), 1.0, .2);
  fins2(b, [[0, -5.5], [3.2, -8.2], [3.2, -9.4], [0, -9.6]], .22, M(), 1.0, .7, 0, .45);
  fins2(b, [[2.7, -7.8], [3.2, -8.2], [3.2, -9.4], [2.7, -9.3]], .24, AU(), 1.0, .7, 0, .45);
  const noz = [];
  for (const sx of [-1, 1]) {
    const nc = [{z: -9.4, w: 1.2, h: .9, y: -.95, n: 3.5}, {z: -7.5, w: 1.4, h: 1.1, y: -.95, n: 3.5}, {z: 1.5, w: 1.4, h: 1.1, y: -.95, n: 3.5}, {z: 2.6, w: 1.3, h: 1.0, y: -.95, n: 4}];
    P(b, loft(nc), GR(), sx * 1.9); band(b, nc, 2.5, AU(), sx * 1.9, .1, .04); band(b, nc, -4, D(), sx * 1.9);
    P(b, loft([{z: 2.55, w: 1.1, h: .8, y: -.95, n: 4}, {z: 2.65, w: 1.1, h: .8, y: -.95, n: 4}]), D(), sx * 1.9);
    noz.push(nozzle(b, sx * 1.9, -.95, -9.35, .5, .7, ME(), VC.hot, AU()));
    for (let i = 0; i < 3; i++) slit(b, sx * 1.9, -.38, -2 - i * 1.4, .5, .04);
    pylon(b, sx * 5.6, -.05, -4.9, 1.8, .4, D()); vBomb(b, sx * 5.6, -.66, -4.8, .62, true);
  }
  canopy(b, 0, .72, 7.8, .7, .45, 1.6, GS(), D(), [-.3, .3]);
  const bombBay = bay(b, -.9, -4.2, 3.2, .62, .6, D(), GR(), AU());
  for (const z of [-2.8, -.6, 1.6]) for (const sx of [-1, 1]) vBomb(b, sx * .32, -1.15, z, .62);
  P(b, lathe([[0, 0], [.25, 0], [.18, 1.2], [0, 1.7]], 12).rotateX(-Math.PI / 2), M(), 0, .35, -10.4);
  P(b, barrel(.05, .9), ME(), 0, .35, -10.6, 0, Math.PI);
  P(b, sph(.1, 8, 6), GL(), 0, .35, -12.1);
  lights(b, 10.2, .4, -1.1);
  g.userData = {muzzle: mz(b, 0, .35, -11.6), bombBay, anim: t => { flyBob(b, t, .8); pulse(noz, t); }};
  return g;
}

// stealth flying wing: sawtooth trailing edge, buried engines, twin bays
export function heavy_bomber() {
  const g = G(), b = G(); g.add(b);
  const right = [[0, 7.4], [15, -3.4], [15, -4.9], [11.2, -3.3], [8, -6.1], [4.6, -3.6], [2.2, -6.4], [0, -5.0]];
  const full = [...right, ...right.slice(1, -1).reverse().map(([x, z]) => [-x, z])];
  P(b, wing(full, .6), M());
  wings2(b, [[5, .9], [12.2, -2.2], [11.2, -3.3], [8, -5.4], [5, -2.9]], .12, toon(0xa53030), 0, .38);
  wings2(b, [[2.6, -5.6], [4.6, -3.25], [8, -5.75], [11.2, -2.95], [14.4, -4.45], [14.4, -4.7], [11.2, -3.25], [8, -6.05], [4.6, -3.55], [2.4, -6.25]], .1, GR(), 0, .33);
  const goldR = [[.1, 7.15], [14.8, -3.35], [14.8, -3.65], [.1, 6.75]];
  wings2(b, goldR, .12, AU(), 0, .33);
  for (const sx of [-1, 1]) slit(b, sx * 14.9, 0, -4.15, .9, .07);
  const st = [{z: -5.6, w: 3.0, h: .55, y: .1}, {z: -3, w: 6.0, h: 1.3, y: .25}, {z: 2, w: 5.0, h: 1.8, y: .3, tt: .2}, {z: 5, w: 2.6, h: 1.1, y: .2, tt: .25}, {z: 7.1, w: .4, h: .2, y: .05}];
  P(b, loft(st), GR());
  band(b, st, 3.6, D()); band(b, st, -1.5, D());
  for (const sx of [-1, 1]) P(b, cg('nshw', () => sph(1, 16, 10)), GS(), sx * .55, .95, 4.1).scale.set(.45, .2, .5);
  const noz = [];
  for (const sx of [-1, 1]) {
    const x = sx * 3.4, en = [{z: -4.6, w: 1.6, h: .4, y: .25, n: 3}, {z: -3, w: 2.2, h: .9, y: .3, n: 3, tt: .2}, {z: .8, w: 2.0, h: .9, y: .3, n: 3, tt: .2}, {z: 2.2, w: 1.6, h: .7, y: .28, n: 3}];
    P(b, loft(en), GR(), x); band(b, en, 2.0, AU(), x, .1, .04);
    P(b, loft([{z: 2.05, w: 1.3, h: .42, y: .42, n: 4}, {z: 2.25, w: 1.3, h: .42, y: .42, n: 4}]), D(), x);
    const n = P(b, loft([{z: -4.7, w: 1.4, h: .14, y: .16, n: 6}, {z: -4.5, w: 1.4, h: .14, y: .16, n: 6}]), glow(VC.hot), x);
    noz.push({id: sx * 3, userData: {glow: n}});
    for (let i = 0; i < 3; i++) slit(b, x + (i - 1) * .4, .72, -1.2, .7, .035);
  }
  const bays = [];
  for (const sx of [-1, 1]) {
    const o = G(); o.position.x = sx * 1.55; b.add(o);
    bays.push(bay(o, -.27, -4, 2.6, .78, .55, D(), GR(), AU()));
    vBomb(o, 0, -.66, -2.3, 1.0); vBomb(o, 0, -.66, .9, 1.0);
  }
  const aa = [-1, 1].map(sx => { const q = G(); q.position.set(sx * 1.2, 1.0, -1.4); b.add(q);
    P(q, sph(.42, 16, 10), D()); P(q, tor(.42, .06, 18), AU(), 0, .05, 0, Math.PI / 2); for (const d of [-.12, .12]) P(q, barrel(.05, 1.1), ME(), d, .16, .2, -.12); return q; });
  lights(b, 14.6, -.05, -3.6);
  g.userData = {muzzle: bays[0], muzzles: [...bays, ...aa.map(q => mz(q, 0, .32, 1.35))], turrets: aa, bombBay: mz(b, 0, -.9, -.7), anim: t => { flyBob(b, t, .4); pulse(noz, t); aa.forEach((q, i) => { q.rotation.y = Math.sin(t * .7 + i * 2) * 1.2; }); }};
  return g;
}

// sleek recon jet with a dorsal sensor blade and belly canoe
export function radar_plane() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -8.5, w: .5, h: .6, y: .6}, {z: -6.5, w: 1.6, h: 1.6, y: .4}, {z: -2, w: 2.3, h: 2.2, y: .1}, {z: 4, w: 2.3, h: 2.2}, {z: 7, w: 1.6, h: 1.5, y: -.1}, {z: 8.8, w: .6, h: .6, y: -.2}, {z: 9.8, w: .05, h: .05, y: -.25}];
  P(b, loft(st), GR());
  const ns = stAt(st, 8.7); P(b, loft([{...ns, w: ns.w + .03, h: ns.h + .03}, {z: 9.84, w: .06, h: .06, y: -.25}]), M());
  for (const z of [7.4, 2, -3.5]) band(b, st, z, D());
  belt(b, st, .2, .2, M(), .05, -7.6, 9.2);
  canopy(b, 0, .55, 7.3, .75, .45, 1.2, GS(), AU(), [-.25, .3]);
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) P(b, cg('vrw', () => sph(.13, 10, 8)), GS(), sx * 1.13, .4, 4.6 - i * 1.3).scale.set(.4, .9, 1.4);
  wings2(b, [[0, 3], [7.5, -1.8], [7.5, -2.8], [0, -1.6]], .28, M(), 1.0, -.6, 0, .07);
  wings2(b, [[0, 2.75], [7.4, -1.85], [7.4, -2.1], [0, 2.3]], .1, AU(), 1.0, -.47, 0, .07);
  fins2(b, [[0, -1.8], [1.5, -2.6], [1.5, -3.0], [0, -2.8]], .14, AU(), 8.45, -.6 + 7.5 * Math.sin(.07), 0, .35);
  const noz = [];
  for (const sx of [-1, 1]) {
    const nc = [{z: -6.2, w: .8, h: .8, y: .75}, {z: -5.6, w: 1.0, h: 1.0, y: .75}, {z: -3, w: 1.05, h: 1.05, y: .75}, {z: -2.5, w: .95, h: .95, y: .75}];
    P(b, loft(nc), GR(), sx * 1.85); band(b, nc, -2.6, AU(), sx * 1.85, .1, .04);
    P(b, cyl(.4, .4, .05, 16), D(), sx * 1.85, .75, -2.47, Math.PI / 2);
    P(b, wing([[0, -3.2], [.8, -3.6], [.8, -5.2], [0, -5.4]].map(([x, z]) => [x * sx, z]), .12), M(), sx * .9, .7);
    noz.push(nozzle(b, sx * 1.85, .75, -6.15, .36, .5, ME(), VC.hot, AU()));
  }
  P(b, fin([[0, -4.6], [3.4, -7.8], [3.4, -9.0], [0, -8.6]], .24), M(), 0, 1.0);
  wings2(b, [[0, -7.4], [3.0, -8.8], [3.0, -9.5], [0, -9.3]], .18, M(), 0, 4.35);
  P(b, wing([[-.3, -7.2], [.3, -7.2], [.3, -9.4], [-.3, -9.4]], .3), AU(), 0, 4.4);
  // dorsal sensor blade
  for (const z of [-2.6, 2.2]) P(b, fin([[0, .5], [1.1, .3], [1.1, -.5], [0, -.7]], .2), GR(), 0, 1.05, z);
  const bl = [{z: -4.4, w: .22, h: .3, y: 2.6, n: 3}, {z: -3.6, w: .42, h: 1.0, y: 2.6, n: 3}, {z: 3.6, w: .42, h: 1.0, y: 2.6, n: 3}, {z: 4.5, w: .22, h: .3, y: 2.6, n: 3}];
  P(b, loft(bl), M()); band(b, bl, 0, AU());
  for (const sx of [-1, 1]) P(b, cg('vrbs', () => new THREE.BoxGeometry(.03, .5, 6.4)), glow(0x7a2a10), sx * .21, 2.6, 0);
  const scan = [];
  for (const sx of [-1, 1]) scan.push(P(b, cg('vrsc', () => new THREE.BoxGeometry(.05, .56, .5)), GL(), sx * .22, 2.6, 0));
  const can = [{z: -2.5, w: .3, h: .2, y: -1.2}, {z: -1.5, w: .8, h: .5, y: -1.2}, {z: 3, w: .8, h: .5, y: -1.2}, {z: 4, w: .3, h: .2, y: -1.2}];
  P(b, loft(can), D()); slit(b, 0, -1.47, .7, 3.4, .05);
  lights(b, 8.5, -.05, -2.2);
  g.userData = {muzzle: mz(b, 0, -.2, 9.8), anim: t => {
    flyBob(b, t, .7); pulse(noz, t);
    for (const s of scan) s.position.z = Math.sin(t * 2.2) * 2.9;
  }};
  return g;
}

// manta lifting-body builder with lift fans and a nano emitter
export function builder_plane() {
  const g = G(), b = G(); g.add(b);
  const st = [{z: -4, w: 1.2, h: .6, y: .3}, {z: -2, w: 3.2, h: 1.3, y: .2, tt: .3}, {z: 2, w: 3.0, h: 1.5, y: .1, tt: .3}, {z: 4, w: 1.6, h: 1.0, tt: .3}, {z: 5.2, w: .3, h: .3}];
  P(b, loft(st), M()); band(b, st, 2.8, D()); band(b, st, -1, D());
  canopy(b, 0, .55, 3.0, .62, .45, 1.2, GS(), AU(), [-.3, .3]);
  wings2(b, [[0, 2.5], [4.5, -.5], [4.5, -2.5], [0, -3]], .42, GR(), 1.2);
  wings2(b, [[0, 2.3], [4.4, -.55], [4.4, -.8], [0, 1.95]], .12, AU(), 1.2, .17);
  const fans = [];
  for (const sx of [-1, 1]) {
    const x = sx * 3.8;
    const ring = P(b, cg('wfr', () => tor(1.25, .26, 32)), GR(), x, .32, -.5, Math.PI / 2); ring.scale.z = 1.5;
    P(b, mg('wfd', () => [[cyl(1.2, 1.2, .05, 28), 0, .26, 0], [cyl(1.15, 1.15, .06, 28), 0, -.24, 0]]), glow(0xff9a4a), x, 0, -.5); P(b, cg('wfl', () => tor(1.24, .1, 28).rotateX(Math.PI / 2)), AU(), x, -.2, -.5);
    const f = G(); f.position.set(x, .42, -.5); b.add(f); fans.push(f);
    P(f, cyl(.25, .25, .3, 14), ME());
    for (let i = 0; i < 7; i++) P(f, cg('wfb', () => wing([[0, -.14], [1.1, -.1], [1.1, .14], [0, .18]], .05)), D(), 0, 0, 0, .25, i * Math.PI * 2 / 7, 0).rotation.order = 'YXZ';
    P(b, fin([[0, -2.2], [1.4, -3.4], [1.4, -3.9], [0, -3.5]], .14), M(), sx * .9, .4, 0, 0, 0, -sx * .45);
  }
  const noz = [nozzle(b, 0, .25, -3.9, .42, .5, ME(), VC.hot, AU())];
  const arm = G(); arm.position.set(0, -.55, 2.2); b.add(arm);
  P(arm, sph(.3, 14, 10), ME());
  limb(arm, V3(0, 0, 0), V3(0, -.8, 1.4), .15, AU());
  limb(arm, V3(0, -.8, 1.4), V3(0, -1.2, 2.6), .12, GR());
  P(arm, sph(.19, 12, 8), D(), 0, -.8, 1.4);
  P(arm, cyl(.2, .1, .4, 12), D(), 0, -1.25, 2.7, 1.25);
  P(arm, sph(.14, 10, 8), GL(), 0, -1.33, 2.92);
  P(arm, tor(.24, .04, 16), GL(), 0, -1.3, 2.88, 1.25);
  lights(b, 5.6, 0, -1.8);
  const tip = mz(arm, 0, -1.35, 3.0);
  g.userData = {muzzle: tip, nano: tip, anim: t => { flyBob(b, t, .7); fans[0].rotation.y = t * 18; fans[1].rotation.y = -t * 18; arm.rotation.x = Math.sin(t * 1.4) * .15; pulse(noz, t); }};
  return g;
}

// ---------- ducted-fan gunships ----------
function duct(par, x, y, z, R, tilt = 0) {
  const d = G(); d.position.set(x, y, z); d.rotation.x = tilt; par.add(d);
  const ring = P(d, cg(`dr${R}`, () => tor(R * 1.1, R * .2, 32)), GR(), 0, 0, 0, Math.PI / 2); ring.scale.z = 1.6;
  P(d, cg(`drg${R}`, () => tor(R * 1.1, R * .06, 32)), AU(), 0, R * .3, 0, Math.PI / 2);
  P(d, cyl(R * .22, R * .18, R * .5, 14), ME());
  for (let i = 0; i < 3; i++) P(d, cg(`dst${R}`, () => cyl(R * .04, R * .04, R * 2, 6)), D(), 0, -R * .15, 0, 0, i * Math.PI / 3, Math.PI / 2);
  P(d, cyl(R * .95, R * .95, .04, 28), glow(0xff9a4a), 0, -R * .28, 0);
  const f = G(); f.position.y = R * .08; d.add(f);
  const bg = cg(`dfb${R}`, () => wing([[0, -R * .12], [R * .98, -R * .08], [R * .98, R * .12], [0, R * .16]], .05));
  for (let i = 0; i < 6; i++) P(f, bg, D(), 0, 0, 0, .22, i * Math.PI / 3, 0).rotation.order = 'YXZ';
  return {d, f};
}
function gunPod(par, x, y, z, len, r) {
  P(par, loft([{z: -len * .4, w: r * 1.4, h: r * 1.4}, {z: len * .2, w: r * 2, h: r * 2, tt: .3}, {z: len * .4, w: r * 1.2, h: r * 1.2}]), GR(), x, y, z);
  P(par, barrel(r * .3, len * .5), ME(), x, y, z + len * .3);
  P(par, tor(r * .45, r * .12, 12), GL(), x, y, z + len * .7);
  return mz(par, x, y, z + len * .82);
}

// single-seat fan-scout
export function light_gunship() {
  const g = G(), o = G(), b = G(); o.position.y = -2.2; g.add(o); o.add(b);
  const st = [{z: -2.6, w: .8, h: .7, y: 1.6}, {z: -1.4, w: 1.5, h: 1.3, y: 1.6, tt: .2}, {z: 1.2, w: 1.5, h: 1.4, y: 1.5, tt: .25}, {z: 2.6, w: .8, h: .8, y: 1.35}, {z: 3.3, w: .1, h: .1, y: 1.3}];
  P(b, loft(st), M()); band(b, st, -.3, D()); belt(b, st, 1.25, .12, GR(), .05, -2.4, 3);
  canopy(b, 0, 1.95, 1.2, .5, .42, 1.1, GS(), AU(), [.2]);
  fins2(b, [[0, -3.6], [1.3, -4.9], [1.3, -5.5], [0, -4.9]], .14, AU(), 1.95, 1.75, 0, .35);
  for (const sx of [-1, 1]) limb(b, V3(sx * .5, 1.7, -1.6), V3(sx * 1.75, 1.75, -2.9), .24, GR());
  wings2(b, [[0, .5], [1.7, -.5], [1.7, -1.1], [0, -.6]], .16, M(), .6, 1.4, .2, -.12);
  const dd = [duct(b, 0, 1.75, -4.0, 1.75, .08)];
  const mzs = [gunPod(b, -.5, .95, 1.0, 1.6, .2), gunPod(b, .5, .95, 1.0, 1.6, .2)];
  for (const sx of [-1, 1]) limb(b, V3(sx * .4, 1.0, -1), V3(sx * .8, .1, -1.2), .06, D()), limb(b, V3(sx * .4, 1.0, .1), V3(sx * .8, .1, 0), .06, D()), P(b, cyl(.07, .07, 1.6, 8), D(), sx * .8, .1, -.6, Math.PI / 2);
  for (const sx of [-1, 1]) { pylon(b, sx * 1.75, 1.2, -.6, 1.0, .3, D()); mzs.push(vMis(b, sx * 1.75, .78, -.5, 1.7, .15).userData.tip); }
  lights(b, 2.25, 1.2, -.6);
  g.userData = {muzzle: mzs[0], muzzles: mzs, anim: t => {
    dd[0].f.rotation.y = t * 22; for (const d of dd) d.d.rotation.x = .08 + Math.sin(t * .9) * .08;
    b.position.y = Math.sin(t * 1.8) * .25; b.rotation.z = Math.sin(t * 1.1) * .06;
  }};
  return g;
}

// twin tilt-fan gunship with rockets and a chin cannon
export function medium_gunship() {
  const g = G(), o = G(), b = G(); o.position.y = -2.2; g.add(o); o.add(b);
  const st = [{z: -4, w: 1.2, h: .8, y: 2, tt: .3}, {z: -3, w: 2, h: 1.4, y: 2, tt: .3}, {z: 1.5, w: 2.2, h: 1.6, y: 1.9, tt: .3}, {z: 3.5, w: 1.2, h: 1, y: 1.7, tt: .3}, {z: 4.4, w: .2, h: .2, y: 1.6}];
  P(b, loft(st), M());
  for (const z of [2.6, -.4, -2.6]) band(b, st, z, D());
  belt(b, st, 1.65, .12, GR(), .05, -3.8, 4.2);
  canopy(b, 0, 2.45, 2.2, .6, .42, 1.2, GS(), AU(), [-.3, .3]);
  fins2(b, [[0, -2.8], [1.6, -4.2], [1.6, -4.6], [0, -4.1]], .14, AU(), .5, 2.4, 0, .6);
  P(b, loft([{z: -2.6, w: .9, h: .5, y: 2.75}, {z: .4, w: 1.1, h: .6, y: 2.75}, {z: .9, w: .6, h: .3, y: 2.7}]), GR());
  for (const sx of [-1, 1]) slit(b, sx * .38, 3.0, -1.2, 1.1, .04);
  wings2(b, [[0, .7], [2.4, .4], [2.4, -.6], [0, -.9]], .2, GR(), .8, 2.1);
  const dd = [-1, 1].map(sx => duct(b, sx * 3.7, 2.1, 0, 1.3, .2));
  const mzs = [];
  for (const sx of [-1, 1]) {
    pylon(b, sx * 2.0, 1.95, 0, 1.0, .25, D());
    const pod = [{z: -.9, w: .45, h: .45, y: 1.45}, {z: -.6, w: .62, h: .62, y: 1.45}, {z: .9, w: .62, h: .62, y: 1.45, tt: .2}, {z: 1.0, w: .5, h: .5, y: 1.45}];
    P(b, loft(pod), GR(), sx * 2.0); band(b, pod, .7, AU(), sx * 2.0);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; P(b, cg('vrp', () => cyl(.07, .07, .05, 8)), GL(), sx * 2.0 + Math.cos(a) * .16, 1.45 + Math.sin(a) * .16, 1.02, Math.PI / 2); }
    mzs.push(mz(b, sx * 2.0, 1.45, 1.1));
    P(b, cyl(.06, .06, 2.4, 8), D(), sx * .75, .55, .2, Math.PI / 2);
    limb(b, V3(sx * .6, 1.3, -.6), V3(sx * .75, .55, -.8), .05, D()); limb(b, V3(sx * .6, 1.3, 1.0), V3(sx * .75, .55, 1.0), .05, D());
  }
  const chin = G(); chin.position.set(0, 1.15, 2.9); b.add(chin);
  P(chin, sph(.4, 14, 10), D());
  for (const sx of [-1, 1]) { P(chin, barrel(.07, 1.5), ME(), sx * .16, -.04, .2); P(chin, tor(.1, .03, 10), GL(), sx * .16, -.04, 1.55); }
  lights(b, 5.3, 2.1, 0);
  g.userData = {muzzle: mz(chin, .16, -.04, 1.75), muzzles: mzs, turret: chin, anim: t => {
    dd[0].f.rotation.y = t * 20; dd[1].f.rotation.y = -t * 20; for (const d of dd) d.d.rotation.x = .2 + Math.sin(t * .8) * .06;
    chin.rotation.y = Math.sin(t * 1.1) * .35; b.position.y = Math.sin(t * 1.6) * .28; b.rotation.z = Math.sin(t * .9) * .05;
  }};
  return g;
}

// heavy quad-fan gunship: dorsal twin-cannon turret, missile racks, chin gatling
export function heavy_gunship() {
  const g = G(), o = G(), b = G(); o.position.y = -2.2; g.add(o); o.add(b);
  const st = [{z: -6, w: 1.5, h: 1.2, y: 2.4}, {z: -4.5, w: 3.4, h: 2.4, y: 2.2, tt: .3}, {z: 3, w: 3.6, h: 2.6, y: 2.1, tt: .3}, {z: 5.5, w: 2.2, h: 1.8, y: 1.9, tt: .3}, {z: 6.8, w: .3, h: .3, y: 1.7}];
  P(b, loft(st), M());
  for (const z of [4.4, 1.2, -1.8, -4]) band(b, st, z, D());
  belt(b, st, 1.6, .16, GR(), .05, -5.8, 6.5); belt(b, st, 2.7, .1, AU(), .05, -4.6, 5.4);
  canopy(b, 0, 2.75, 4.5, .85, .5, 1.3, GS(), AU(), [-.3, .3]);
  P(b, loft([{z: -5.6, w: 1.0, h: .4, y: 1.15, n: 4}, {z: -4.4, w: 2.2, h: .6, y: .95, n: 4}, {z: 3.2, w: 2.4, h: .6, y: .85, n: 4}, {z: 4.7, w: 1.3, h: .4, y: 1.05, n: 4}]), GR());
  slit(b, 0, .58, -.4, 5.6, .07);
  fins2(b, [[0, -3.6], [2.0, -5.4], [2.0, -6.0], [0, -5.6]], .16, AU(), .9, 3.0, 0, .55);
  const dd = [];
  for (const sx of [-1, 1]) for (const [z, y] of [[3.2, 2.6], [-3.4, 2.9]]) {
    P(b, wing([[0, .6], [3.2, .45], [3.2, -.45], [0, -.6]].map(([x, zz]) => [x * sx, zz]), .3), GR(), sx * 1.5, y - .15, z);
    const d = duct(b, sx * 5.4, y, z, 1.6, .12); dd.push(d);
  }
  const mzs = [];
  for (const sx of [-1, 1]) {
    const rk = [{z: -1.6, w: .9, h: .8, y: 1.2, n: 4}, {z: 1.4, w: .9, h: .8, y: 1.2, n: 4}, {z: 1.8, w: .7, h: .6, y: 1.2, n: 4}];
    P(b, loft(rk), GR(), sx * 2.15); band(b, rk, 1.2, AU(), sx * 2.15);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { P(b, cg('vmt', () => cyl(.1, .1, .06, 10)), M(), sx * 2.15 + (i - 1) * .26, 1.08 + j * .26, 1.82, Math.PI / 2); mzs.push(mz(b, sx * 2.15 + (i - 1) * .26, 1.08 + j * .26, 1.9)); }
  }
  const tur = G(); tur.position.set(0, 3.4, -.6); b.add(tur);
  P(tur, loft([{z: -1.4, w: 1.4, h: .5, y: .25, tt: .4, n: 3}, {z: -.9, w: 1.9, h: .8, y: .35, tt: .4, n: 3}, {z: .9, w: 1.6, h: .7, y: .35, tt: .4, n: 3}, {z: 1.3, w: .6, h: .35, y: .3, n: 3}]), GR());
  for (const sx of [-1, 1]) { P(tur, barrel(.1, 2.6), ME(), sx * .3, .35, .8); for (let i = 0; i < 3; i++) P(tur, cg('vtr', () => tor(.15, .035, 10)), GL(), sx * .3, .35, 1.6 + i * .5); }
  const chin = G(); chin.position.set(0, 1.0, 5.3); b.add(chin);
  P(chin, sph(.42, 14, 10), D());
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; P(chin, barrel(.045, 1.5), ME(), Math.cos(a) * .1, Math.sin(a) * .1, .2); }
  P(chin, tor(.17, .04, 10), GL(), 0, 0, 1.6);
  lights(b, 7.2, 2.6, 3.2);
  g.userData = {muzzle: mz(tur, .3, .35, 3.4), muzzles: [mz(tur, -.3, .35, 3.4), mz(chin, 0, 0, 1.75), ...mzs], turret: tur, anim: t => {
    dd.forEach((d, i) => { d.f.rotation.y = (i % 2 ? -1 : 1) * t * 18; });
    tur.rotation.y = Math.sin(t * .6) * .6; chin.rotation.y = Math.sin(t * 1.1) * .3;
    b.position.y = Math.sin(t * 1.2) * .25; b.rotation.z = Math.sin(t * .7) * .04;
  }};
  return g;
}
