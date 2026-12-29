// Land units of both factions, second generation (ART, round 5): plated robots with readable jobs, open Vex skimmers.
// refLen = the unit's size in economy.js, so these are drawn at the size they are modelled in.
import {Kit, sub, mir, spin, sym, mzl, G, sph, loft, prism, side, plan, cham, bx, slab, turn, turnZ, tubeX, tubeY, tubeZ, ring, ringZ, bar, rod, hose, horn, gun, rocket, dome, bolts, TAU, HP} from './art_kit.js';
import {gait, aWheels} from './land_a.js';
import {wLeg, vHelm} from './land_v.js';
import {P, toon} from './lib.js';
import * as THREE from 'three';
const A = {}, V = {};

// ---------- Aegis robots ----------
// plated leg: thigh block, wedge knee guard, flared shin, two-toed foot. Works with gait() from land_a.js
function legA(par, x, hipY, s, o = {}) {
  const u = hipY * .46, lo = hipY * .4, fh = hipY - u - lo, m = o.m || 'm', sd = Math.sign(x);
  const hip = sub(par, 'a', x, hipY, 0, k => { k.d(tubeX(.42 * s, .7 * s, 12)); k[m](side([[-.42 * s, .15 * s], [.42 * s, .15 * s], [.5 * s, -u * .45], [.3 * s, -u * .86], [-.3 * s, -u * .86], [-.46 * s, -u * .4]], .78 * s, .1 * s)); k.l(bx(.1 * s, u * .5, .5 * s, .03 * s), sd * .42 * s, -u * .35); });
  const knee = sub(hip, 'a', 0, -u, 0, k => { k.d(tubeX(.32 * s, .66 * s, 12)); k.l(side([[.12 * s, .42 * s], [.44 * s, .34 * s], [.58 * s, 0], [.4 * s, -.42 * s], [.1 * s, -.2 * s]], .74 * s, .07 * s)); k[m](side([[-.4 * s, -.15 * s], [.34 * s, -.15 * s], [.46 * s, -lo * .5], [.36 * s, -lo * .98], [-.36 * s, -lo * .98], [-.6 * s, -lo * .45]], .82 * s, .1 * s)); k.d(bx(.5 * s, lo * .4, .1 * s, .03 * s), 0, -lo * .5, -.52 * s, .1); });
  const foot = sub(knee, 'a', 0, -lo, 0, k => { k.d(side([[-.72 * s, -fh], [1.12 * s, -fh], [1.12 * s, -fh * .62], [.45 * s, 0], [-.4 * s, 0], [-.72 * s, -fh * .5]], .95 * s, .06 * s)); mir(q => k.l(side([[.3 * s, -fh * .5], [1.16 * s, -fh * .72], [1.16 * s, -fh * .4], [.42 * s, fh * .08]], .36 * s, .04 * s), q * .27 * s)); });
  return {hip, knee, foot};
}
const pelvis = (body, y, w, s) => sub(body, 'a', 0, y, 0, k => { k.d(bx(w, .5 * s, .8 * s, .1 * s)); k.me(tubeY(.36 * s, .5 * s, 12), 0, .35 * s); k.l(side([[.3 * s, .22 * s], [.52 * s, .1 * s], [.42 * s, -.62 * s], [.26 * s, -.62 * s]], .5 * s, .05 * s)); });

// Mason: stooped loader with a big cab window, one folding nozzle arm over the shoulder, a grab on the other side
A.builder_bot = () => {
  const g = G(), body = G(); g.add(body); const legs = [-1, 1].map(s => legA(body, s * .74, 1.95, .8, {m: 'l'})); pelvis(body, 1.95, 1.3, .8);
  const tor = sub(body, 'a', 0, 2.35, 0, k => { k.l(side([[-.95, 0], [.75, 0], [1.05, .55], [.85, 1.55], [.35, 1.95], [-.85, 1.95], [-1.1, 1.2]], 2.0, .16)); k.gs(side([[.95, .68], [1.1, .62], [.92, 1.5], [.78, 1.5]], 1.5, .03)); k.d(bx(.08, .95, .1, .02), 0, 1.08, 1.02, -.18); k.hz(bx(1.9, .3, .16, .05), 0, .38, .98, .3); mir(s => { k.d(bx(.26, .3, .06, .01), s * .5, .38, 1.07, .3); k.m(turn([[0, 0], [.36, 0], [.36, 1.1], [.22, 1.35], [0, 1.35]], 12), s * .48, .45, -1.3); k.g(ring(.37, .05, 12), s * .48, 1.15, -1.3); k.wh(turnZ([[0, 0], [.14, 0], [.12, .1], [0, .1]], 10), s * .82, 1.75, .55); }); k.m(bx(1.6, .16, 1.1, .05), 0, 2.0, -.3); });
  const arm = sub(tor, 'a', -.72, 2.05, -.25, k => { k.d(turn([[0, 0], [.42, 0], [.36, .28], [0, .28]], 14)); mir(s => k.m(side([[-.3, .1], [.3, .1], [.18, .62], [-.18, .62]], .14, .03), s * .26)); });
  const b1 = sub(arm, 'a', 0, .45, 0, k => { k.m(side([[-.25, -.2], [2.2, -.15], [2.2, .15], [.2, .32], [-.25, .2]], .34, .06)); k.me(rod([0, .3, .2], [0, .32, 1.7], .07)); k.d(tubeX(.26, .5, 12), 0, 0, 2.2); }, -.85);
  const b2 = sub(b1, 'a', 0, 0, 2.2, k => { k.l(side([[-.1, -.17], [1.5, -.1], [1.5, .1], [-.1, .2]], .28, .05)); k.d(turnZ([[0, 0], [.17, 0], [.3, .35], [.24, .5], [0, .5]], 10), 0, 0, 1.4); k.g(turnZ([[0, 0], [.2, 0], [0, .28]], 10), 0, 0, 1.86); }, 1.6);
  sub(tor, 'a', 1.18, 1.35, .05, k => { k.d(sph(.32, 10, 8)); k.m(bar([.05, 0, 0], [.18, -.85, .4], .3)); k.d(sph(.2, 8, 6), .18, -.85, .4); k.me(bar([.18, -.85, .4], [.12, -1.05, 1.1], .2)); mir(s => k.me(bar([.12 + s * .16, -1.05, 1.05], [.12 + s * .08, -1.15, 1.6], .09))); });
  const nano = mzl(b2, 0, 0, 2.15);
  g.userData = {refLen: 4.5, muzzle: nano, turret: tor, barrel: b1, nano, anim: (t, w = 1) => { tor.rotation.y = 0; gait(body, legs, t, 3, .32, w, false, tor); arm.rotation.y = Math.sin(t * .8) * .5; b1.rotation.x = -.85 + Math.sin(t * 1.3) * .12; }}; return g;
};

// Bulldog: wedge chest and slit visor, belt-fed twin gun on the right arm, riot shield on the left
A.assault_bot = () => {
  const g = G(), body = G(); g.add(body); const legs = [-1, 1].map(s => legA(body, s * .78, 2.05, .85)); pelvis(body, 2.05, 1.3, .85);
  const M = [], tor = sub(body, 'a', 0, 2.5, 0, k => { k.m(prism(sym([[.6, 0], [1.15, .75], [1.2, 1.35], [.75, 1.75], [0, 1.75]]), 1.5, .16)); k.l(side([[.55, .1], [.85, .35], [1.0, 1.0], [.72, 1.5], [.55, 1.5]], 1.25, .08)); k.g(bx(.42, .1, .06, .02), 0, .78, .99); k.d(side([[-.5, 1.6], [.45, 1.6], [.62, 1.85], [.4, 2.25], [-.35, 2.3]], .82, .1), 0, .02, .1); k.g(bx(.62, .13, .08, .02), 0, 2.02, .7); k.d(bx(1.5, 1.2, .55, .1), 0, .95, -.95); k.ol(tubeX(.4, 1.2, 14), 0, 1.0, -1.35); mir(s => { k.l(side([[-.55, 0], [.55, 0], [.42, .5], [-.42, .5]], .7, .1), s * 1.38, 1.3); k.d(sph(.3, 10, 8), s * 1.3, 1.15); }); k.d(rod([-.55, 1.45, -.9], [-.55, 3.2, -1.05], .03, 6)); });
  sub(tor, 'a', 1.42, .95, .1, k => { k.d(bar([0, .1, 0], [.05, -.35, .55], .26)); k.m(bx(.34, .34, .7, .06), .05, -.35, .75); k.l(plan([[-.5, .12], [-.38, .3], [.38, .3], [.5, .12], [.5, 0], [-.5, 0]], 1.9, .05), .1, -1.15, 1.08); k.m(plan([[-.4, .26], [-.3, .38], [.3, .38], [.4, .26]], 1.3, .03), .1, -.85, 1.08); k.hz(bx(.75, .12, .05, .01), .1, .55, 1.4); });
  const arm = sub(tor, 'a', -1.42, .75, .1, k => { k.d(bar([0, .3, 0], [0, 0, .2], .3)); k.m(bx(.62, .62, 1.3, .1), 0, -.05, .45); k.l(bx(.66, .12, 1.0, .03), 0, .3, .4); mir(s => k.me(gun(1.7, .085, {seg: 10}), s * .16, -.05, 1.05)); k.ol(hose([[.2, -.2, .2], [.5, -.6, -.1], [.75, -.1, -.9], [.9, .2, -1.3]], .09)); });
  mir(s => M.push(mzl(arm, s * .16, -.05, 2.85)));
  g.userData = {muzzle: M[0], muzzles: M, turret: tor, anim: (t, w = 1) => { tor.rotation.y = Math.sin(t * 1.1) * .15; gait(body, legs, t, 3.4, .36, w, false, tor, 1.2); }}; return g;
};

// Sparrowhawk: carries one wide ten-cell launch rack across its shoulders, tipped to the sky, search bar on top
A.rocket_bot = () => {
  const g = G(), body = G(); g.add(body); const legs = [-1, 1].map(s => legA(body, s * .74, 2.2, .82, {m: 'l'})); pelvis(body, 2.2, 1.2, .82);
  const tor = sub(body, 'a', 0, 2.6, 0, k => { k.l(prism(sym([[.55, 0], [.85, .5], [.8, 1.25], [0, 1.25]]), 1.3, .14)); k.m(side([[.5, .1], [.8, .35], [.75, .9], [.5, 1.1]], 1.0, .06)); k.g(bx(.6, .1, .06, .01), 0, .62, .82); mir(s => { k.d(sph(.27, 10, 8), s * .95, .95); k.m(bar([s * .98, .9, 0], [s * 1.15, .2, .45], .28)); k.d(bar([s * 1.15, .2, .45], [s * .98, 1.0, 1.0], .2)); }); k.d(bx(.9, .7, .5, .08), 0, .6, -.8); k.d(turn([[0, 0], [.4, 0], [.3, .35], [0, .35]], 12), 0, 1.2); });
  const M = [], bG = sub(tor, 'a', 0, 1.7, 0, k => { k.m(bx(3.3, .95, 1.8, .14)); k.l(bx(3.36, .22, 1.3, .05), 0, .28, -.05); k.d(bx(3.1, .8, .1, .02), 0, 0, .9); k.d(bx(2.8, .7, .24, .05), 0, 0, -.95); for (let i = 0; i < 10; i++) { const x = (i % 5 - 2) * .6, y = i < 5 ? .19 : -.19; k.me(ringZ(.17, .03, 10), x, y, .96); k.red(turnZ([[0, 0], [.12, 0], [0, .3]], 8), x, y, .92); } mir(s => k.me(tubeX(.2, .2, 10), s * 1.72)); }, -.5);
  mir(s => M.push(mzl(bG, s * .9, 0, 1.35))); const rad = sub(tor, 'a', 0, 2.55, -.75, k => { k.d(rod([0, -1.2, .1], [0, 0, 0], .07, 6)); k.l(bx(1.3, .3, .12, .04), 0, .1); k.rg(sph(.07, 6, 5), 0, .32); });
  g.userData = {refLen: 4.5, muzzle: M[0], muzzles: M, turret: tor, barrel: bG, anim: (t, w = 1) => { rad.rotation.y = t * 2; tor.rotation.y = Math.sin(t * .8) * .2; gait(body, legs, t, 3.2, .32, w, false, tor); bG.rotation.x = -.5 + Math.sin(t * .9) * .12; }}; return g;
};

// Warden: broad slab-shouldered brute, cannon drum on each arm, two rocket mortars on the back
A.heavy_bot = () => {
  const g = G(), body = G(); g.add(body); const legs = [-1, 1].map(s => legA(body, s * 1.3, 2.75, 1.25)); pelvis(body, 2.75, 2.2, 1.2);
  const M = [], rot = [], tor = sub(body, 'a', 0, 3.3, 0, k => {
    k.m(prism(sym([[1.0, 0], [1.75, .9], [2.0, 2.0], [1.4, 2.75], [0, 2.75]]), 2.5, .26)); k.l(side([[1.0, .2], [1.45, .7], [1.55, 1.6], [1.1, 2.4], [.9, 2.4]], 2.2, .12)); for (let i = 0; i < 3; i++) k.d(bx(1.2 - i * .16, .1, .08, .02), 0, 1.35 - i * .24, 1.5 - i * .02); k.d(side([[-.5, 2.5], [1.1, 2.5], [1.3, 2.85], [.9, 3.25], [-.4, 3.25]], 1.1, .12)); k.g(bx(.8, .14, .1, .02), 0, 2.92, 1.22);
    mir(s => { k.l(prism([[s * 1.6, 1.4], [s * 2.8, 1.2], [s * 3.1, 1.9], [s * 2.6, 2.8], [s * 1.7, 2.95]], 2.1, .2)); k.m(prism([[s * 2.72, 1.28], [s * 3.22, 1.9], [s * 2.74, 2.76], [s * 2.6, 2.6], [s * 2.9, 1.9], [s * 2.55, 1.4]], 1.5, .06)); k.d(tubeX(.55, .7, 14), s * 2.2, 1.35); k.d(turn([[0, 0], [.42, 0], [.46, .3], [.4, 1.7], [.48, 1.75], [.48, 2.0], [.3, 2.0], [.3, 1.7], [0, 1.7]], 12), s * .72, 2.2, -1.25, -.4); k.m(turn([[.42, 0], [.5, .04], [.5, .3], [.42, .34]], 12), s * .72, 2.2 + 1.0 * Math.cos(.4), -1.25 - 1.0 * Math.sin(.4), -.4); k.wh(turnZ([[0, 0], [.16, 0], [.14, .08], [0, .08]], 10), s * 1.05, 2.25, 1.26); });
    k.d(bx(2.2, 1.6, .7, .14), 0, 1.3, -1.45); mir(s => k.g(bx(.5, .1, .06, .01), s * .5, 1.5, -1.82)); k.d(rod([1.2, 2.7, -.9], [1.2, 4.9, -1.2], .04, 6)); });
  mir(s => { const arm = sub(tor, 'a', s * 2.45, 1.1, .1, k => { k.d(bar([0, .2, 0], [s * .05, -.8, .1], .6)); k.m(bx(1.05, 1.05, 1.9, .16), s * .05, -1.0, .4); k.l(bx(.14, .75, 1.3, .04), s * .62, -1.0, .35); k.ol(tubeX(.5, .5, 14), s * -.55, -1.15, -.1); }), r = sub(arm, 'a', s * .05, -1.0, 1.35, k => { spin(6, (a, x, y) => k.me(tubeZ(.1, 2.0, 8), x * .28, y * .28)); for (const z of [0, .7, 1.75]) k.d(turnZ([[0, 0], [.45, 0], [.45, .18], [0, .18]], 12), 0, 0, z); }); rot.push(r); M.push(mzl(r, 0, 0, 2.15)); });
  mir(s => M.push(mzl(tor, s * .72, 2.2 + 2.1 * Math.cos(.4), -1.25 - 2.1 * Math.sin(.4))));
  g.userData = {muzzle: M[0], muzzles: M, turret: tor, anim: (t, w = 1) => { tor.rotation.y = Math.sin(t * .8) * .12; gait(body, legs, t, 2.4, .28, w, false, tor); rot.forEach((r, i) => { r.rotation.z = t * (i ? 7 : -7); }); }}; return g;
};

// Longwatch: lean marksman under a hooded sensor head, braced two-handed on a rifle longer than itself
A.sniper_bot = () => {
  const g = G(), body = G(); g.add(body); const legs = [-1, 1].map(s => legA(body, s * .55, 3.1, .72, {m: 'd'})); pelvis(body, 3.1, .95, .7);
  const tor = sub(body, 'a', 0, 3.45, 0, k => { k.m(prism(sym([[.4, 0], [.72, .7], [.78, 1.3], [.45, 1.6], [0, 1.6]]), .95, .12)); k.l(side([[.4, .2], [.62, .6], [.55, 1.3], [.4, 1.4]], .8, .06)); k.m2(side([[-.45, 1.75], [-.75, 1.3], [-1.05, -.6], [-.85, -.7], [-.4, .2]], 1.25, .1)); k.d(side([[-.35, 1.55], [.3, 1.55], [.42, 1.8], [.3, 2.2], [-.4, 2.25]], .56, .08)); k.m(side([[-.6, 1.7], [-.5, 2.35], [.2, 2.5], [.5, 2.3], [-.3, 2.2]], .78, .05)); k.g(turnZ([[0, 0], [.15, 0], [.12, .12], [0, .14]], 12), 0, 1.98, .38); mir(s => k.l(side([[-.4, 1.1], [.4, 1.1], [.25, 1.6], [-.3, 1.65]], .42, .07), s * .95)); k.d(rod([.4, 1.6, -.5], [.4, 3.1, -.7], .025, 6)); });
  const rif = sub(tor, 'a', -.42, 1.12, .55, k => { k.d(side([[-1.5, -.42], [-1.0, -.3], [-.7, -.16], [1.3, -.16], [1.3, .16], [-.9, .2], [-1.5, .12]], .24, .04)); k.m(bx(.34, .3, 1.2, .05), 0, .04, .7); k.me(gun(5.2, .085, {seg: 10}), 0, .04, 1.2); k.l(turnZ([[0, 0], [.17, 0], [.17, 1.2], [0, 1.2]], 8), 0, .04, 1.4); for (let i = 0; i < 3; i++) k.g(ringZ(.18, .035, 10), 0, .04, 1.7 + i * .3); k.d(tubeZ(.11, .8, 10), 0, .34, .1); k.g(turnZ([[0, 0], [.1, 0], [0, .05]], 10), 0, .34, .9); mir(s => k.d(rod([0, -.05, 3.1], [s * .3, -.65, 3.0], .04, 6))); });
  sub(tor, 'a', 0, 0, 0, k => { k.d(bar([-1.0, 1.15, .1], [-1.0, .65, .75], .22)); k.d(bar([-1.0, .65, .75], [-.55, .98, 1.1], .18)); k.d(bar([1.0, 1.15, .1], [.85, .6, 1.1], .22)); k.d(bar([.85, .6, 1.1], [-.3, .98, 2.0], .18)); });
  g.userData = {muzzle: mzl(rif, 0, .04, 6.5), turret: tor, barrel: rif, anim: (t, w = 1) => { tor.rotation.y = Math.sin(t * .5) * .1; gait(body, legs, t, 2.6, .3, w, false, tor, .6); }}; return g;
};

// Terrier: open scout buggy, roll cage, four big wheels, twin gun on the roof ring
A.scout_car = () => {
  const g = G(); aWheels(g, [-1.55, 1.6], 1.22, .62, .55); const k = new Kit(g, 'a');
  k.m(side([[-2.5, .7], [2.6, .7], [2.8, 1.0], [2.5, 1.28], [1.1, 1.5], [.75, 1.45], [-1.2, 1.35], [-2.5, 1.5], [-2.65, 1.1]], 1.55, .12)); k.d(bx(1.1, .28, 1.5, .08), 0, 1.42, -.2); mir(s => { for (const z of [-1.55, 1.6]) { k.l(side([[-.92, 1.12], [-.62, 1.56], [-.4, 1.66], [.4, 1.66], [.62, 1.56], [.92, 1.12], [.78, 1.1], [.48, 1.48], [-.48, 1.48], [-.78, 1.1]], .6, .04), s * 1.2, 0, z); k.d(bx(.6, .16, .5, .04), s * .85, 1.42, z); } k.d(side([[-.5, .72], [.55, .72], [.55, 1.1], [-.5, 1.1]], .3, .05), s * .9); k.k(bar([s * .7, 1.35, .95], [s * .6, 2.5, .25], .1)); k.k(bar([s * .6, 2.5, .25], [s * .6, 2.5, -1.0], .1)); k.k(bar([s * .6, 2.5, -1.0], [s * .72, 1.4, -1.8], .1)); k.wh(turnZ([[0, 0], [.17, 0], [.14, .1], [0, .1]], 10), s * .5, 1.05, 2.72); k.rg(bx(.2, .1, .05, .01), s * .55, 1.3, -2.6); k.me(bx(.42, .42, .16, .05), s * .32, 1.75, -.35, -.15); });
  k.gs(bx(1.2, .72, .05, .01), 0, 1.8, .69, -.54); k.k(bx(1.34, .1, .1, .02), 0, 1.47, .9); mir(s => k.k(bar([s * .4, 2.5, .25], [s * .4, 2.5, -1.0], .09))); k.k(bx(1.3, .1, .1, .02), 0, 2.5, .25); k.k(bx(1.3, .1, .1, .02), 0, 2.5, -1.0); k.d(bx(1.5, .22, .22, .05), 0, .82, 2.8); k.ol(bx(1.0, .5, .7, .1), 0, 1.65, -2.0); k.k(tubeZ(.42, .3, 14), 0, 1.35, -2.85); k.d(rod([-.6, 1.5, -2.3], [-.6, 3.9, -2.7], .025, 6)); k.end();
  const tur = sub(g, 'a', 0, 2.55, -.4, k => { k.d(tubeY(.48, .12, 16), 0, 0); k.d(tubeY(.13, .45, 8), 0, .18); k.l(prism([[-.55, 0], [.55, 0], [.42, .62], [-.42, .62]], .1, .03), 0, .12, .32, -.12); });
  const bG = sub(tur, 'a', 0, .42, .1, k => { k.d(bx(.4, .26, .7, .05)); mir(s => k.me(gun(1.5, .055, {seg: 8}), s * .12, 0, .3)); k.ol(bx(.3, .32, .3, .04), .33, -.02, -.1); });
  const M = [-1, 1].map(s => mzl(bG, s * .12, 0, 1.9)); g.userData = {refLen: 5.9, muzzle: M[1], muzzles: M, turret: tur, barrel: bG, anim: t => { tur.rotation.y = Math.sin(t * 1.2) * .8; }}; return g;
};

// ---------- Vex ----------
const washM = () => toon(0xffa64d, {transparent: true, opacity: .28, depthWrite: false});
function hover(g, w, l) { const m = P(g, new THREE.CylinderGeometry(1, 1, .04, 28), washM(), 0, .03, 0); m.scale.set(w, 1, l); m.castShadow = false; const b = G(); g.add(b); return b; }
const bob = (b, f = 2, r = .03) => t => { b.position.y = Math.sin(t * f) * .13 + .1; b.rotation.z = Math.sin(t * 1.3) * r; b.rotation.x = Math.sin(t * 1.7) * .015; };
const liftPod = (k, x, y, z, r, h = .4) => { k.d(turn([[r * .7, -h], [r, -h * .7], [r * 1.05, h * .5], [r * .85, h], [r * .7, h * .6], [r * .7, -h]], 12), x, y, z); k.g(turn([[0, 0], [r * .7, 0], [0, .06]], 12), x, y - h * .5, z); k.l(ring(r * .93, .05, 12), x, y + h * .9, z); };

// Hornet: a needle fuselage with one open lift ring behind the pilot and two gun outriggers ahead
V.scout_car = () => {
  const g = G(), b = hover(g, 1.5, 2.6), k = new Kit(b, 'v'); k.m(loft([{z: -2.6, w: .3, h: .3, y: 1.35, n: 3}, {z: -1.4, w: .75, h: .6, y: 1.3, n: 3}, {z: .8, w: .95, h: .75, y: 1.15, n: 3, tt: .3}, {z: 2.2, w: .6, h: .42, y: 1.0, n: 3}, {z: 3.1, w: .08, h: .1, y: .95}], 14)); k.gs(sph(.42, 14, 10).scale(.85, .7, 1.8), 0, 1.5, .55);
  mir(s => { k.d(horn([[s * .3, 1.2, -1.0, .22], [s * 1.05, 1.15, -.6, .2], [s * 1.35, .9, .6, .16], [s * 1.0, .8, 1.9, .06]], 6)); k.l(side([[-1.8, 1.4], [-.8, 1.4], [-1.9, 2.5], [-2.4, 2.6]], .1, .03), s * .32, 0, 0, 0, 0, s * -.35); liftPod(k, s * 1.32, .95, -1.0, .52, .3); k.me(tubeZ(.05, 1.3, 7), s * .52, .95, 1.4); k.d(turnZ([[0, 0], [.1, 0], [.1, .5], [0, .5]], 7), s * .52, .95, 1.2); k.g(bx(.05, .06, .9, .01), s * .46, 1.3, -.1); }); k.d(turnZ([[0, 0], [.22, 0], [.3, .3], [.3, .7], [0, .7]], 8), 0, 1.35, -2.95); k.g(turnZ([[0, 0], [.17, 0], [.17, .04], [0, .04]], 8), 0, 1.35, -2.97); k.end();
  const M = [1, -1].map(s => mzl(b, s * .52, .95, 2.75)), h = bob(b, 3, .07); g.userData = {refLen: 5.6, muzzle: M[0], muzzles: M, anim: h}; return g;
};

// Scythe: open crescent hull, the flak pair stands in the gap on a tall yoke with a scanning blade behind it
V.aa_vehicle = () => {
  const g = G(), b = hover(g, 2.7, 3.1), k = new Kit(b, 'v'); mir(s => { k.m(plan([[s * .35, -1.7], [s * 1.9, -2.7], [s * 2.55, -1.5], [s * 2.3, .6], [s * 1.35, 3.5], [s * 1.05, 3.4], [s * 1.25, .8], [s * .9, -.1], [s * .35, -.4]], .62, .14), 0, .85); k.l(plan([[s * 1.9, -2.76], [s * 2.62, -1.5], [s * 2.37, .62], [s * 1.37, 3.6], [s * 1.24, 3.3], [s * 2.1, .5], [s * 2.35, -1.4], [s * 1.8, -2.4]], .16, .04), 0, 1.06); liftPod(k, s * 1.75, 1.0, -1.2, .75, .36); k.g(bx(.1, .06, 1.3, .01), s * 1.72, 1.49, .8, 0, s * -.3); k.d(horn([[s * .8, 1.2, -1.5, .3], [s * 1.0, 1.7, -2.3, .22], [s * .7, 2.6, -2.9, .05]], 6)); });
  k.d(plan(cham(2.0, 2.6, .6), .5, .1), 0, .95, -1.0); k.gs(sph(.4, 12, 8).scale(1, .65, 1.5), 0, 1.45, .1); k.d(turnZ([[0, 0], [.4, 0], [.5, .4], [0, .4]], 8), 0, 1.2, -2.6); k.g(turnZ([[0, 0], [.33, 0], [.33, .04], [0, .04]], 8), 0, 1.2, -2.64); k.end();
  const tur = sub(b, 'v', 0, 1.45, -1.1, k => { k.d(turn([[0, 0], [.75, 0], [.55, .35], [0, .35]], 12)); mir(s => k.m(horn([[s * .35, .2, 0, .24], [s * .75, .8, -.05, .22], [s * .72, 1.5, 0, .18]], 6))); k.l(side([[-1.0, .3], [-.5, .3], [-.8, 2.6], [-1.1, 2.7]], .12, .03)); });
  const M = [], bG = sub(tur, 'v', 0, 1.35, 0, k => { k.me(tubeX(.16, 2.2)); mir(s => { k.d(bx(.55, .6, 1.3, .1), s * 1.05); k.m(side([[-.75, .28], [.6, .28], [.3, .5], [-.6, .55]], .5, .05), s * 1.05); for (const q of [-.13, .13]) k.me(gun(2.2, .075, {seg: 8}), s * 1.05 + q, 0, .6); k.l(ringZ(.27, .05, 6), s * 1.05, 0, 1.6); k.g(ringZ(.25, .04, 6), s * 1.05, 0, .9); }); }, -.7);
  mir(s => M.push(mzl(bG, s * 1.05, 0, 3.0))); const sc = sub(tur, 'v', 0, 2.75, -1.0, k => { k.g(ring(.42, .05, 6)); k.m(bx(1.9, .1, .22, .03)); k.d(tubeY(.1, .4, 8), 0, -.1); });
  g.userData = {refLen: 7, muzzle: M[0], muzzles: M, turret: tur, barrel: bG, anim: t => { bob(b)(t); tur.rotation.y = Math.sin(t * .9) * .7; sc.rotation.y = t * 3; bG.rotation.x = -.7 + Math.sin(t * 1.2) * .15; }}; return g;
};

// Quillback: two blade runners joined by arched ribs; a fan of nine rockets rises between them like raised quills
V.rocket_artillery = () => {
  const g = G(), b = hover(g, 2.9, 4.2), k = new Kit(b, 'v'); mir(s => { k.d(loft([{z: -4.0, w: .4, h: .4, y: 1.1, n: 3}, {z: -2.6, w: 1.0, h: .85, y: 1.0, n: 3}, {z: 1.8, w: 1.0, h: .85, y: 1.0, n: 3}, {z: 4.6, w: .12, h: .2, y: .9, n: 3}], 12), s * 2.1); k.m(side([[-3.4, 1.35], [2.2, 1.35], [3.6, 1.0], [1.4, 1.7], [-2.6, 1.85]], .6, .1), s * 2.1); k.g(bx(.7, .06, 3.8, .02), s * 2.1, .56, -.5); k.l(side([[-3.9, 1.2], [-2.7, 1.5], [-3.7, 2.8], [-4.2, 2.8]], .13, .04), s * 2.15); for (const z of [-2.2, .9]) k.d(horn([[s * 2.0, 1.4, z, .26], [s * 1.2, 1.95, z, .22], [0, 2.1, z, .2]], 6)); });
  k.m(loft([{z: .6, w: .9, h: .5, y: 1.75, n: 3}, {z: 1.6, w: 1.4, h: .9, y: 1.7, n: 3, tt: .3}, {z: 2.8, w: 1.1, h: .7, y: 1.5, n: 3, tt: .3}, {z: 3.8, w: .2, h: .2, y: 1.3}], 14)); k.gs(sph(.45, 12, 8).scale(1, .6, 1.5), 0, 2.0, 2.2); k.d(plan(cham(1.6, 3.4, .5), .35, .08), 0, 1.6, -1.0); k.end();
  const tur = sub(b, 'v', 0, 2.05, -1.2, k => { k.d(turn([[0, 0], [.85, 0], [.7, .3], [0, .3]], 12)); mir(s => k.m(side([[-.6, .1], [.5, .1], [.1, .8], [-.4, .85]], .2, .05), s * .6)); });
  const bG = sub(tur, 'v', 0, .6, -.2, k => { k.me(tubeX(.15, 1.6)); for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { const a = (i - 1) * .1, x = (i - 1) * .78, y = .15 + r * .5; k.d(bx(.1, .12, 2.8, .02), x, y - .21, .9, 0, a); k.l(rocket(.18, 3.4, 8), x - Math.sin(a) * 1.0, y, -.8, 0, a); k.red(turnZ([[0, 0], [.11, 0], [0, .45]], 7), x + Math.sin(a) * 2.0, y, 2.2, 0, a); k.g(turnZ([[0, 0], [.13, 0], [.13, .05], [0, .05]], 7), x - Math.sin(a) * 1.0, y, -.84, 0, a); } for (const z of [-.2, 1.4]) { k.m(bx(2.2, .14, .3, .04), 0, -.12, z); mir(s => k.m(bx(.14, 1.5, .3, .04), s * 1.12, .55, z)); } }, -.6);
  const M = [-1, 1].map(s => mzl(bG, s * .85, .65, 2.8)); g.userData = {refLen: 9, muzzle: M[0], muzzles: M, turret: tur, barrel: bG, anim: t => { bob(b, 1.7)(t); tur.rotation.y = Math.sin(t * .4) * .3; bG.rotation.x = -.6 + Math.sin(t * .7) * .08; }}; return g;
};

// Weaver skiff: three-pointed hull, folding gold arm with a claw nozzle, printed parts held in the stern cradle
V.builder_vehicle = () => {
  const g = G(), b = hover(g, 2.6, 3), k = new Kit(b, 'v'); k.m(plan(sym([[0, 3.4], [.75, 2.4], [1.15, .4], [2.6, -1.6], [2.5, -2.6], [1.0, -2.2], [0, -2.4]]), .7, .16), 0, .8); k.l(plan(sym([[0, 3.5], [.8, 2.42], [1.2, .42], [2.68, -1.6], [2.58, -2.7], [1.0, -2.3], [0, -2.5]]), .14, .04), 0, 1.0); k.d(plan(sym([[0, 1.0], [.8, .3], [1.3, -1.2], [.9, -2.0], [0, -2.0]]), .3, .08), 0, 1.42); k.gs(sph(.5, 14, 8).scale(1, .6, 1.6), 0, 1.5, 1.6); mir(s => { liftPod(k, s * 2.1, .95, -1.75, .68, .36); k.g(bx(.08, .06, 1.6, .01), s * 1.05, 1.52, .6, 0, s * -.25); k.d(horn([[s * .55, 1.5, -1.9, .18], [s * .75, 2.1, -2.3, .15], [s * .45, 2.7, -2.4, .05]], 6)); }); k.d(turn([[0, 0], [.36, 0], [.36, .1], [.2, .16], [.2, .62], [0, .62]], 6), 0, 1.7, -1.95); for (let i = 0; i < 3; i++) k.g(turn([[0, 0], [.3, 0], [.3, .1], [0, .1]], 6), 0, 1.86 + i * .17, -1.95); k.end();
  const arm = sub(b, 'v', 0, 1.7, -.55, k => { k.d(turn([[0, 0], [.62, 0], [.48, .35], [0, .35]], 8)); k.g(ring(.55, .04, 8), 0, .16); mir(s => k.m(side([[-.35, .2], [.35, .2], [.15, .8], [-.2, .8]], .14, .03), s * .3)); });
  const b1 = sub(arm, 'v', 0, .6, 0, k => { k.l(side([[-.4, -.16], [2.5, -.12], [2.5, .12], [1.0, .36], [-.4, .2]], .32, .06)); k.d(bx(.4, .36, .5, .08), 0, 0, -.5); k.d(tubeX(.24, .46, 10), 0, 0, 2.5); }, -.85), b2 = sub(b1, 'v', 0, 0, 2.5, k => { k.m(side([[-.1, -.16], [1.4, -.08], [1.4, .08], [.3, .24], [-.1, .18]], .24, .04)); spin(3, (a, x, y) => k.d(horn([[x * .1, y * .1, 1.3, .1], [x * .34, y * .34, 1.6, .08], [x * .16, y * .16, 2.1, .02]], 5))); k.d(tubeZ(.07, .5, 6), 0, 0, 1.25); k.g(sph(.17, 8, 6), 0, 0, 1.75); }, 1.5);
  const nano = mzl(b2, 0, 0, 2.05); g.userData = {refLen: 7, muzzle: nano, turret: arm, barrel: b1, nano, anim: t => { bob(b)(t); arm.rotation.y = Math.sin(t * .7) * .7; b1.rotation.x = -.85 + Math.sin(t * 1.2) * .15; }}; return g;
};

// Farsense: a long skimmer that carries an upright open horn antenna between two swept posts
V.radar_vehicle = () => {
  const g = G(), b = hover(g, 2.3, 3.8), k = new Kit(b, 'v'); k.m(loft([{z: -3.6, w: 1.2, h: .5, y: 1.15, n: 3}, {z: -2.4, w: 2.3, h: .9, y: 1.1, n: 3, tt: .3}, {z: .8, w: 2.2, h: .9, y: 1.1, n: 3, tt: .3}, {z: 2.8, w: 1.2, h: .6, y: 1.0, n: 3, tt: .3}, {z: 4.2, w: .1, h: .15, y: .9}], 14)); k.gs(sph(.46, 12, 8).scale(1, .6, 1.7), 0, 1.42, 1.9); k.d(plan(cham(1.6, 2.8, .5), .28, .07), 0, 1.45, -1.1);
  mir(s => { liftPod(k, s * 1.75, 1.0, -1.9, .62, .34); liftPod(k, s * 1.6, .95, 1.0, .48, .3); k.l(bar([s * .7, 1.3, -1.9], [s * 1.35, 1.12, -1.9], .5, .2)); k.l(bar([s * .6, 1.25, 1.0], [s * 1.3, 1.08, 1.0], .4, .18)); k.g(bx(.07, .06, 2.0, .01), s * .72, 1.52, .5); for (let i = 0; i < 3; i++) k.g(bx(.06, .24, .1, .01), s * .82, 1.62, -2.0 + i * .5); }); k.end();
  const S = sub(b, 'v', 0, 1.72, -1.1, k => { k.d(turn([[0, 0], [.7, 0], [.5, .4], [0, .4]], 10)); mir(s => { k.m(horn([[s * .3, .2, -.1, .22], [s * 1.35, .9, -.3, .2], [s * 1.75, 2.3, -.1, .16], [s * 1.2, 3.8, .35, .05]], 6)); k.d(bar([s * .9, 1.3, -.28], [s * 1.5, 1.35, -.24], .16)); k.d(bar([s * 1.0, 2.75, -.25], [s * 1.68, 2.75, -.0], .16)); });
    k.d(prism(sym([[.45, .7], [1.05, 1.15], [1.34, 2.1], [1.16, 3.0], [.62, 3.55], [0, 3.62]]), .14, .04), 0, 0, -.25); [[1.2, .95], [1.75, 1.14], [2.3, 1.2], [2.85, 1.1], [3.35, .74]].forEach(([y, w]) => k.l(bx(w * 2, .11, .12, .03), 0, y, -.16)); k.d(side([[-.55, .3], [-.05, .3], [-.18, 1.1], [-.32, 1.1]], .5, .05)); k.me(rod([0, .5, -.38], [0, 3.4, -.36], .09)); k.me(rod([0, 2.1, -.3], [0, 2.1, 1.3], .06, 6)); k.g(turnZ([[0, -.3], [.22, 0], [0, .35]], 6), 0, 2.1, 1.35); });
  g.userData = {refLen: 8, turret: S, spin: 1.6, muzzle: mzl(S, 0, 2.1, 1.7), anim: t => { bob(b)(t); S.rotation.y = t * 1.6; }}; return g;
};

// ---------- Cavexlion walkers: the warlord's armour school. Straight armoured legs in wedge boots (wLeg), a chest that widens to the shoulders, horned helmets ----------
// chest standing on y = 0, w wide at the shoulders, h tall, t deep: waist, breastplate with a gold V over a burning core, engine on the back
function chestV(k, w, h, t) {
  const f = t / 2, y = h * .62; k.d(turn([[0, -h * .3], [w * .3, -h * .3], [w * .3, h * .12], [0, h * .12]], 10)); k.l(turn([[0, 0], [w * .34, 0], [w * .34, h * .1], [0, h * .1]], 10), 0, -h * .2, 0);
  k.m(prism(sym([[w * .24, 0], [w * .43, h * .42], [w * .5, h * .72], [w * .42, h * .92], [w * .26, h], [0, h]]), t, Math.min(w, t) * .08));
  k.d(prism(sym([[0, h * .2], [w * .3, h * .56], [w * .33, h * .82], [w * .14, h * .9], [0, h * .84]]), .16, .04), 0, 0, f); mir(s => k.l(bar([s * w * .02, h * .12, f + .02], [s * w * .37, h * .55, f + .02], w * .045, .12))); k.g(turnZ([[0, 0], [w * .09, 0], [w * .07, .06], [0, .06]], 6), 0, y, f + .07);
  k.d(prism(sym([[w * .26, h * .12], [w * .32, h * .5], [w * .26, h * .9], [0, h * .9]]), t * .4, .07), 0, 0, -f - t * .1); for (let i = 0; i < 3; i++) k.g(bx(w * (.34 - i * .06), h * .06, .06, .01), 0, h * (.72 - i * .17), -f - t * .3 - .01);
}
// girdle over the hip joints, with a gold-edged front plate
const girdleV = (body, y, w, t) => sub(body, 'v', 0, y, 0, k => { k.d(bx(w, .5 * t, .95 * t, .12 * t)); k.m(prism(sym([[.34 * t, .3 * t], [.36 * t, -.2 * t], [0, -.72 * t]]), .16, .04), 0, 0, .52 * t); k.l(bx(.74 * t, .12 * t, .2, .03), 0, .26 * t, .52 * t); });
// shoulder: dark ball, red hood with a gold rim and a spike
const hoodV = (k, s, x, y, r, spike = 1) => { k.d(sph(r * .62, 12, 9), s * x, y - r * .1); k.m(prism([[s * (x - r * .55), y + r * .1], [s * (x + r * .75), y - r * .5], [s * (x + r * 1.0), y - r * .1], [s * (x + r * .55), y + r * .75], [s * (x - r * .35), y + r * .85]], r * 1.7, r * .1)); k.l(prism([[s * (x + r * .5), y - r * .54], [s * (x + r * .82), y - r * .68], [s * (x + r * 1.1), y - r * .14], [s * (x + r * .92), y + r * .06]], r * 1.8, r * .05)); if (spike) k.l(turn([[0, 0], [r * .24, 0], [0, r * 1.0]], 7), s * (x + r * .45), y + r * .68, 0, 0, 0, s * -.5); };

// Reaver: light raider. A slim rail gun on each forearm and a horned helmet between the shoulders
V.assault_bot = () => {
  const g = G(), body = G(); g.add(body); const legs = [-1, 1].map(s => wLeg(body, s * .62, 2.15, .58)); girdleV(body, 2.2, 1.25, .8);
  const tor = sub(body, 'v', 0, 2.62, 0, k => { chestV(k, 1.85, 1.35, 1.1); mir(s => { hoodV(k, s, 1.08, 1.05, .46); k.d(bar([s * 1.2, .95, 0], [s * 1.3, .2, .1], .32)); k.d(sph(.24, 10, 8), s * 1.3, .2, .1); }); });
  vHelm(tor, 1.3, .08, .56); const M = [], arms = [-1, 1].map(s => { const a = sub(tor, 'v', s * 1.3, .12, .15, k => { k.m(side([[-.55, -.2], [-.35, -.3], [.8, -.26], [1.0, -.1], [.95, .2], [.2, .3], [-.5, .24]], .5, .07)); k.l(bx(.54, .1, .5, .02), 0, .02, .55); k.d(bx(.3, .3, .5, .05), 0, -.02, 1.1); k.me(gun(1.25, .085, {seg: 10}), 0, -.02, 1.2); k.l(side([[-.7, .1], [-.3, .28], [.35, .3], [-.9, .62]], .1, .03), s * .12); }); M.push(mzl(a, 0, -.02, 2.5)); return a; });
  g.userData = {muzzle: M[0], muzzles: M, turret: tor, anim: (t, w = 1) => { tor.rotation.y = Math.sin(t * 1.3) * .16; gait(body, legs, t, 4.0, .36, w, false, tor); arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 1.1 + i) * .05; }); }}; return g;
};

// Quill: carries two four-cell anti-air racks where others wear shoulder plates
V.rocket_bot = () => {
  const g = G(), body = G(); g.add(body); const legs = [-1, 1].map(s => wLeg(body, s * .62, 2.15, .6)); girdleV(body, 2.2, 1.25, .8);
  const tor = sub(body, 'v', 0, 2.62, 0, k => { chestV(k, 1.7, 1.25, 1.1); mir(s => { k.d(sph(.3, 10, 8), s * .98, .95); k.d(bar([s * .8, .95, -.05], [s * 1.3, 1.32, -.05], .34)); k.d(bar([s * 1.0, .85, 0], [s * 1.12, .2, .35], .26)); k.m(bx(.4, .42, .8, .07), s * 1.12, .12, .62); k.d(bx(.28, .28, .3, .05), s * 1.12, .12, 1.1); }); });
  vHelm(tor, 1.22, .1, .52); const M = [], racks = [-1, 1].map(s => { const r = sub(tor, 'v', s * 1.42, 1.55, -.05, k => { k.m(prism([[-.4, -.42], [.4, -.42], [.46, .1], [.3, .5], [-.3, .5], [-.46, .1]], 1.8, .07)); k.l(prism([[-.44, -.46], [.44, -.46], [.5, .1], [.33, .54], [-.33, .54], [-.5, .1]], .16, .04), 0, 0, -.35); k.d(prism([[-.33, -.35], [.33, -.35], [.38, .1], [.24, .42], [-.24, .42], [-.38, .1]], .12, .03), 0, 0, .9); mir(q => { for (const y of [-.17, .2]) k.g(turnZ([[0, 0], [.13, 0], [.1, .16], [0, .36]], 8), q * .17, y, .94); }); k.d(bx(.5, .5, .12, .03), 0, 0, -.93); }, -.7); M.push(mzl(r, 0, 0, 1.35)); return r; });
  g.userData = {muzzle: M[0], muzzles: M, turret: tor, barrel: racks[0], anim: (t, w = 1) => { tor.rotation.y = Math.sin(t * .9) * .25; gait(body, legs, t, 3.7, .34, w, false, tor); racks.forEach(r => { r.rotation.x = -.7 + Math.sin(t * 1.1) * .15; }); }}; return g;
};

// Bristle: no head. Four needle guns fan out of a yoke on the shoulders like raised spines
V.flak_bot = () => {
  const g = G(), body = G(); g.add(body); const legs = [-1, 1].map(s => wLeg(body, s * .62, 2.1, .6)); girdleV(body, 2.15, 1.25, .8);
  const tor = sub(body, 'v', 0, 2.55, 0, k => { chestV(k, 1.8, 1.05, 1.15); k.d(turn([[0, 0], [.62, 0], [.5, .3], [0, .3]], 10), 0, 1.0, -.05); mir(s => { hoodV(k, s, 1.02, .8, .42, 0); k.m(side([[-.4, .9], [.4, .9], [.24, 1.72], [-.24, 1.72]], .16, .04), s * .74, 0, -.05); k.l(horn([[s * .8, 1.45, -.1, .13], [s * 1.2, 1.7, -.2, .1], [s * 1.36, 2.15, -.2, .02]], 7)); }); k.g(bx(.62, .1, .1, .02), 0, 1.02, .56); });
  const M = [], bG = sub(tor, 'v', 0, 1.55, -.05, k => { k.d(tubeX(.17, 1.4, 10)); k.d(plan([[-.62, -.45], [.62, -.45], [.74, .45], [.5, .7], [-.5, .7], [-.74, .45]], .44, .08), 0, -.22); k.m(plan([[-.4, -.4], [.4, -.4], [.5, .42], [-.5, .42]], .12, .04), 0, .18);
    for (const [x, a] of [[-.48, -.36], [-.17, -.12], [.17, .12], [.48, .36]]) { const S = Math.sin(a), C = Math.cos(a), q = (geo, c, d) => k[c](geo, x + S * d, 0, .1 + C * d, 0, a); q(tubeZ(.14, .95, 9), 'd', 0); q(tubeZ(.08, 2.5, 8), 'd', .3); q(turnZ([[0, 0], [.1, 0], [.16, .14], [.12, .52], [0, .52]], 9), 'l', 2.55); q(ringZ(.13, .045, 10), 'g', 1.25); q(ringZ(.13, .045, 10), 'g', 1.7); } }, -1.3);
  for (const [x, a] of [[-.48, -.36], [-.17, -.12], [.17, .12], [.48, .36]]) { const m = mzl(bG, x + Math.sin(a) * 3.1, 0, .1 + Math.cos(a) * 3.1); m.rotation.y = a; M.push(m); }
  g.userData = {muzzle: M[0], muzzles: M, turret: tor, barrel: bG, anim: (t, w = 1) => { tor.rotation.y = Math.sin(t * .9) * .25; gait(body, legs, t, 3.7, .34, w, false, tor); bG.rotation.x = -1.3 + Math.sin(t * 1.3) * .1; }}; return g;
};

// Mauler: a wall of armour. Plasma cannon on each shoulder, twin rocket fists below
V.heavy_bot = () => {
  const g = G(), body = G(); g.add(body); const legs = [-1, 1].map(s => wLeg(body, s * 1.08, 2.7, .98)); girdleV(body, 2.75, 2.1, 1.3);
  const M = [], tor = sub(body, 'v', 0, 3.3, 0, k => { chestV(k, 3.1, 1.95, 1.9); mir(s => { k.d(sph(.5, 12, 9), s * 1.7, 1.35); k.d(tubeY(.34, .7, 12), s * 1.45, 1.95, -.2); k.d(bar([s * 1.8, 1.3, 0], [s * 2.0, .45, .2], .55)); k.m(prism([[s * 1.45, 1.35], [s * 2.25, .75], [s * 2.5, 1.1], [s * 2.15, 1.75], [s * 1.5, 1.85]], 1.5, .1)); k.l(prism([[s * 2.0, .72], [s * 2.3, .56], [s * 2.6, 1.06], [s * 2.46, 1.24]], 1.6, .05)); }); });
  vHelm(tor, 1.78, .5, .8);
  const cans = [-1, 1].map(s => { const c = sub(tor, 'v', s * 1.5, 2.55, -.2, k => { k.m(prism([[-.42, -.42], [.42, -.42], [.5, .05], [.3, .46], [-.3, .46], [-.5, .05]], 2.1, .1), 0, 0, -.1); k.d(prism([[-.46, -.46], [.46, -.46], [.55, .05], [.33, .51], [-.33, .51], [-.55, .05]], .3, .05), 0, 0, -.6); k.me(tubeZ(.21, 2.3, 14), 0, 0, .9); k.d(turnZ([[0, 0], [.34, 0], [.34, .3], [.24, .36], [0, .36]], 12), 0, 0, .92); for (let i = 0; i < 3; i++) k.g(ringZ(.3, .075, 14), 0, 0, 1.55 + i * .42); k.d(turnZ([[0, 0], [.27, 0], [.38, .2], [.32, .56], [.2, .56], [.2, .3], [0, .3]], 12), 0, 0, 2.95); k.g(turnZ([[0, 0], [.19, 0], [0, .03]], 12), 0, 0, 3.27); }); M.push(mzl(c, 0, 0, 3.6)); return c; });
  mir(s => { const a = sub(tor, 'v', s * 2.05, .3, .3, k => { k.m(prism([[-.42, -.5], [.42, -.5], [.52, 0], [.36, .5], [-.36, .5], [-.52, 0]], 1.5, .1), 0, 0, .15); k.l(bx(1.08, .16, .3, .04), 0, 0, .55); k.d(bx(.74, .86, .3, .08), 0, 0, .95); mir(q => k.g(turnZ([[0, 0], [.15, 0], [.12, .16], [0, .34]], 8), 0, q * .21, 1.08)); }); M.push(mzl(a, 0, 0, 1.5)); });
  g.userData = {muzzle: M[0], muzzles: M, turret: tor, anim: (t, w = 1) => { tor.rotation.y = Math.sin(t * .8) * .14; gait(body, legs, t, 2.7, .3, w, false, tor); cans.forEach((c, i) => { c.rotation.x = Math.sin(t * 1.2 + i) * .08; }); }}; return g;
};

// Heron: tall marksman. The open rail lies over a one-eyed turret chest, braced by both arms
V.sniper_bot = () => {
  const g = G(), body = G(); g.add(body); const legs = [-1, 1].map(s => wLeg(body, s * .66, 3.2, .74)); girdleV(body, 3.25, 1.3, .9);
  const tor = sub(body, 'v', 0, 3.75, 0, k => { k.d(turn([[0, -.4], [.46, -.4], [.46, .25], [0, .25]], 10)); k.l(turn([[0, 0], [.52, 0], [.52, .12], [0, .12]], 10), 0, -.22); k.m(side([[-.7, .05], [.5, 0], [.92, .72], [.66, 1.32], [-.7, 1.4]], 1.55, .14)); k.d(side([[.35, .2], [.66, .16], [1.04, .72], [.76, 1.24], [.35, 1.24]], .96, .07)); k.g(turnZ([[0, 0], [.2, 0], [.16, .08], [0, .1]], 10), 0, .74, .98); k.d(bx(.9, 1.0, 1.1, .1), 0, .72, -.98);
    mir(s => { hoodV(k, s, 1.0, 1.05, .46, 0); k.l(side([[-.5, 1.3], [-1.9, 2.35], [-2.3, 2.35], [-1.4, 1.1], [-.9, .95]], .13, .04), s * .47, 0, 0, 0, 0, s * -.12); k.d(bar([s * 1.12, .9, .05], [s * 1.06, .55, .8], .28)); k.d(sph(.19, 8, 6), s * 1.06, .55, .8); k.d(bar([s * 1.06, .55, .8], [s * .22, 1.5, 1.6], .22)); }); });
  const rif = sub(tor, 'v', 0, 1.75, -.3, k => { k.d(bx(.5, .5, 1.9, .1), 0, 0, -.2); k.m(side([[-1.75, -.22], [-1.0, -.32], [-.4, -.32], [-.4, .32], [-1.6, .3]], .58, .06)); mir(s => k.d(side([[.6, -.2], [6.2, -.13], [6.6, 0], [6.2, .13], [.6, .2]], .11, .02), s * .18)); k.g(tubeZ(.06, 5.4, 6), 0, 0, .7); for (let i = 0; i < 4; i++) k.l(ringZ(.26, .06, 6), 0, 0, 1.5 + i * 1.25); k.d(tubeZ(.11, .9, 8), 0, .34, -.1); k.g(turnZ([[0, 0], [.09, 0], [0, .05]], 8), 0, .34, .8); });
  g.userData = {muzzle: mzl(rif, 0, 0, 6.8), turret: tor, barrel: rif, anim: (t, w = 1) => { tor.rotation.y = Math.sin(t * .5) * .12; gait(body, legs, t, 2.5, .3, w, false, tor, .6); }}; return g;
};
export {A, V, legA, pelvis, girdleV, chestV, hoodV};
