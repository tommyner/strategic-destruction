// Vex Collective land units: sleek, swept, hovering tanks and reverse-knee walkers. Crimson, graphite, gold, orange glow.
// Owned by the land-units agent.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {vloft, V3, muzzle, gc, limb, plate, halfDome, arcBand, walkLegs} from './land_a.js';

export const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e, deep: 0x9e2c30};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal), M2 = () => toon(VC.deep);
const GL = () => glow(VC.glow), GLY = () => glow(0xffc06a), CAN = () => glass(0xffc27a);
let _wash = null;
const washMat = () => _wash || (_wash = new THREE.MeshBasicMaterial({color: VC.glow, transparent: true, opacity: .26, depthWrite: false}));
const Z = V3(0, 0, 1);

// sleek tapered limb/blade from a to b (loft along the segment)
function seg(par, a, b, w, h, mat, taper = .62) {
  const d = b.clone().sub(a), len = d.length();
  const geo = gc(`seg${len.toFixed(2)},${w.toFixed(2)},${h.toFixed(2)},${taper}`, () => loft([{z: 0, w: w * .72, h: h * .72}, {z: len * .18, w, h, n: 2.5}, {z: len * .78, w: w * taper * 1.08, h: h * taper * 1.08, n: 2.5}, {z: len, w: w * taper * .7, h: h * taper * .7}], 18));
  const m = P(par, geo, mat); m.position.copy(a); m.quaternion.setFromUnitVectors(Z, d.normalize()); return m;
}

// reverse-knee leg: hip -> knee (forward) -> ankle (back) -> toes
function vLeg(par, x, hipY, s, o = {}) {
  const hip = G(); hip.position.set(x, hipY, 0); par.add(hip);
  const a = hipY * .38, c = hipY * .38, fh = hipY - a - c;
  const K = V3(0, -a, hipY * .3), A = V3(0, -c, -hipY * .3), F = V3(0, -fh * .82, hipY * .1);
  P(hip, sph(.45 * s), ME());
  seg(hip, V3(0, 0, 0), K, .72 * s, .9 * s, o.thigh || M());
  if (o.blade !== false) P(hip, fin([[0, .2], [.9 * s, -.5 * s], [.9 * s, -.8 * s], [0, -.4]], .12 * s), AU(), x > 0 ? .3 * s : -.3 * s, -a * .3, K.z * .3, 0, 0, x > 0 ? -.25 : .25);
  const knee = G(); knee.position.copy(K); hip.add(knee);
  P(knee, sph(.4 * s), GR());
  P(knee, sph(.2 * s, 10, 8), GL(), 0, 0, .3 * s);
  seg(knee, V3(0, 0, 0), A, .5 * s, .62 * s, o.shin || GR());
  const foot = G(); foot.position.copy(A); knee.add(foot);
  P(foot, sph(.32 * s), ME());
  seg(foot, V3(0, 0, 0), F, .4 * s, .46 * s, o.shin || M(), .6);
  P(foot, sph(.26 * s), ME(), F.x, F.y, F.z);
  for (const t of [-.42, 0, .42]) seg(foot, F, V3(Math.sin(t) * .7 * s, -fh, F.z + .8 * s), .24 * s, .2 * s, D(), .5);
  seg(foot, F, V3(0, -fh, F.z - .6 * s), .2 * s, .18 * s, D(), .5);
  return {hip, knee, foot};
}

// spider leg (yawed outward), hip at body height hb; returns {hip, knee, ang}
function spiderLeg(par, ang, r0, hb, up, out, s, mat = M(), reach = .7) {
  const hip = G(); hip.position.set(Math.sin(ang) * r0, hb, Math.cos(ang) * r0); hip.rotation.y = ang; par.add(hip);
  P(hip, sph(.4 * s), ME());
  const K = V3(0, up, out);
  seg(hip, V3(0, 0, 0), K, .6 * s, .7 * s, mat, .7);
  const knee = G(); knee.position.copy(K); hip.add(knee);
  P(knee, sph(.36 * s), GR()); P(knee, sph(.16 * s, 10, 8), GL(), 0, .3 * s, 0);
  seg(knee, V3(0, 0, 0), V3(0, -(hb + up), out * reach), .5 * s, .56 * s, GR(), .42);
  return {hip, knee, ang};
}
function spiderWalk(legs, t, f, walk) {
  legs.forEach((l, i) => {
    const ph = t * f + (i % 2) * Math.PI + (i >> 1) * 1.1;
    l.hip.rotation.y = l.ang + Math.sin(ph) * .22 * walk;
    l.knee.rotation.x = -Math.max(0, Math.cos(ph)) * .25 * walk;
  });
}

// hover chassis: returns {b (bobbing group), top, y, H}
function vHover(g, o) {
  const {len, W, H, y = 1.0, mat = M(), pw = .9, ph = .7, podX = W / 2 + .15, pods = [[0, 1]], wash = 1} = o;
  const w = P(g, cyl(1, 1, .04, 32), washMat(), 0, .03, 0); w.scale.set(W * .62 * wash, 1, len * .52 * wash); w.castShadow = false;
  const b = G(); g.add(b);
  P(b, loft([
    {z: -len / 2, w: W * .72, h: H * .55, y: y + H * .55, tt: .3, n: 2.6},
    {z: -len / 2 + .5, w: W * .96, h: H, y: y + H * .5, tt: .38, n: 2.6},
    {z: len * .1, w: W, h: H * .95, y: y + H * .48, tt: .42, n: 2.6},
    {z: len * .36, w: W * .7, h: H * .6, y: y + H * .36, tt: .42, n: 2.6},
    {z: len / 2, w: W * .18, h: H * .16, y: y + H * .22, n: 2.6}]), mat);
  P(b, loft([{z: -len / 2 + .6, w: W * .58, h: .12, y: y + H * .97, n: 4}, {z: len * .18, w: W * .62, h: .12, y: y + H * .93, n: 4}, {z: len * .36, w: W * .28, h: .1, y: y + H * .7, n: 4}]), GR());
  P(b, loft([{z: -len * .38, w: W * .6, h: .08, y: y + .02, n: 4}, {z: len * .3, w: W * .5, h: .08, y: y + .06, n: 4}]), GL());
  for (const sx of [-1, 1]) {
    for (const [pz, pl] of pods) {
      const L = len * pl, z0 = pz;
      P(b, loft([{z: z0 - L * .46, w: pw * .5, h: ph * .5}, {z: z0 - L * .38, w: pw, h: ph, n: 2.6, tt: .25}, {z: z0 + L * .28, w: pw, h: ph, n: 2.6, tt: .25}, {z: z0 + L * .44, w: pw * .4, h: ph * .4}]), GR(), sx * podX, y + ph * .3);
      P(b, loft([{z: z0 - L * .36, w: pw * .7, h: .06, n: 4}, {z: z0 + L * .26, w: pw * .7, h: .06, n: 4}]), GL(), sx * podX, y + ph * .3 - ph * .5);
      P(b, loft([{z: z0 - L * .3, w: pw * 1.02, h: .08, n: 4}, {z: z0 + L * .2, w: pw * 1.02, h: .08, n: 4}]), AU(), sx * podX, y + ph * .45);
    }
    P(b, fin([[0, -len * .3], [H * .9, -len * .44], [H * .9, -len * .5], [0, -len * .46]], .14), AU(), sx * W * .3, y + H * .85, 0, 0, 0, sx * -.45);
    P(b, cyl(.28, .22, .5, 14), D(), sx * W * .22, y + H * .5, -len / 2 + .05, Math.PI / 2);
    P(b, cyl(.2, .2, .04, 12), GL(), sx * W * .22, y + H * .5, -len / 2 - .22, Math.PI / 2);
    P(b, cap(.05, .5), GLY(), sx * W * .2, y + H * .3, len * .42, Math.PI / 2, 0, sx * .3);
  }
  return {b, top: y + H * .95, y, H};
}
const hoverAnim = (b, f = 2) => t => { b.position.y = Math.sin(t * f) * .14 + .1; b.rotation.z = Math.sin(t * 1.3) * .03; b.rotation.x = Math.sin(t * 1.7) * .015; };

// sleek turret; kind: 'rail' (paired flat rails with glow core), 'plasma' (ringed barrel), 'gun'
function vTurret(par, o) {
  const {w, l, h, y = 0, z = 0, kind = 'rail', blen = 4.5, cal = .14, twin = 0, pitch = 0, mat = GR(), rings = 3} = o;
  const tur = G(); tur.position.set(0, y, z); par.add(tur);
  P(tur, cyl(w * .36, w * .42, .25, 20), D(), 0, .05);
  P(tur, loft([{z: -l * .5, w: w * .55, h: h * .55, y: h * .5, tt: .35, n: 2.6}, {z: -l * .36, w, h, y: h * .5, tt: .45, n: 2.6}, {z: l * .2, w: w * .86, h: h * .86, y: h * .46, tt: .5, n: 2.6}, {z: l * .5, w: w * .3, h: h * .32, y: h * .36, n: 2.6}]), mat);
  P(tur, loft([{z: -l * .34, w: w * 1.01, h: .1, y: h * .38, n: 4}, {z: l * .18, w: w * .88, h: .1, y: h * .38, n: 4}, {z: l * .42, w: w * .42, h: .08, y: h * .34, n: 4}]), AU());
  P(tur, sph(.13, 10, 8), GL(), w * .24, h * .82, l * .22);
  P(tur, fin([[0, -l * .2], [h * .8, -l * .45], [h * .8, -l * .55], [0, -l * .5]], .1), M(), 0, h * .9);
  const bar = G(); bar.position.set(0, h * .45, l * .42); bar.rotation.x = pitch; tur.add(bar);
  const mzs = [];
  for (const bx of twin ? [-twin, twin] : [0]) {
    if (kind === 'rail') {
      for (const s of [-1, 1]) P(bar, loft([{z: -.3, w: cal * 1.1, h: cal * 3.2, n: 4}, {z: blen, w: cal * 1.1, h: cal * 3, n: 4}, {z: blen + .25, w: cal * .7, h: cal * 1.6, n: 4}]), D(), bx + s * cal * 1.1, 0, 0);
      P(bar, cap(cal * .38, blen * .85), GL(), bx, 0, blen * .5, Math.PI / 2);
      P(bar, loft([{z: -.4, w: cal * 4, h: cal * 4.2, n: 3}, {z: .5, w: cal * 3.6, h: cal * 3.8, n: 3}]), ME(), bx, 0, 0);
    } else if (kind === 'plasma') {
      P(bar, barrel(cal, blen), ME(), bx, 0, 0);
      for (let i = 0; i < rings; i++) P(bar, tor(cal * 1.7, cal * .35, 16), GL(), bx, 0, blen * (.3 + .55 * i / Math.max(rings - 1, 1)));
      P(bar, sph(cal * 1.6, 14, 10), M(), bx, 0, blen).scale.set(1, 1, 1.4);
    } else {
      P(bar, barrel(cal, blen), ME(), bx, 0, 0);
      P(bar, barrel(cal * 1.5, blen * .1), D(), bx, 0, blen * .92);
    }
    mzs.push(muzzle(bar, bx, 0, blen + .3));
  }
  return {tur, bar, mzs};
}

// =================== COMMANDER ===================
function commander(tier) {
  const g = G(), root = G(); g.add(root); root.scale.setScalar([1, 1.26, 1.58][tier - 1]);
  const body = G(); root.add(body);
  const legs = [-1, 1].map(sx => vLeg(body, sx * 1.15, 4.6, 1.2));
  P(body, vloft([{z: 4.2, w: 1.6, h: 1.1}, {z: 4.7, w: 2.5, h: 1.35, n: 2.6}, {z: 5.15, w: 1.6, h: 1.0}]), GR());
  const torso = G(); body.add(torso);
  P(torso, cyl(.6, .72, .8, 16), ME(), 0, 5.2, 0);
  P(torso, vloft([{z: 5.2, w: 1.4, h: 1.1}, {z: 5.8, w: 2.2, h: 1.45, n: 2.4}, {z: 6.9, w: 3.6, h: 1.9, n: 2.4}, {z: 7.5, w: 3.4, h: 1.6, n: 2.4}, {z: 7.85, w: 1.8, h: 1.0}]), M());
  for (const sx of [-1, 1]) P(torso, cap(.08, 1.4), AU(), sx * .5, 6.45, .82, -.25, 0, sx * .75);
  P(torso, sph(.32, 14, 10), GL(), 0, 6.95, .9).scale.set(1, 1, .5);
  P(torso, cap(.05, .9), GL(), 0, 6.1, .66, 0, 0, Math.PI / 2);
  // pointed helmet with V visor and swept crest
  const head = G(); head.position.set(0, 8.05, .12); head.scale.setScalar(1.15); torso.add(head);
  P(head, sph(.3), ME());
  P(head, loft([{z: -.6, w: .6, h: .55, y: .32, tt: .3}, {z: -.2, w: .86, h: .8, y: .34, tt: .35, n: 2.4}, {z: .4, w: .72, h: .6, y: .3, tt: .4}, {z: .9, w: .14, h: .14, y: .16}]), GR());
  for (const sx of [-1, 1]) {
    P(head, cap(.05, .4), GL(), sx * .17, .4, .52, -.3, 0, sx * 1.0);
    P(head, fin([[0, 0], [.7, -.7], [.7, -.95], [0, -.5]], .1), AU(), sx * .25, .62, -.1, 0, 0, sx * -.5);
  }
  // shoulders: swept blades
  for (const sx of [-1, 1]) {
    P(torso, sph(.5), ME(), sx * 1.85, 7.15, 0);
    seg(torso, V3(sx * 1.3, 7.75, .1), V3(sx * 2.7, 7.25, -.5), 1.1, .9, M(), .5);
    P(torso, fin([[0, .4], [2.4, -1.4], [2.4, -1.9], [0, -.9]], .16), AU(), sx * 1.2, 7.1, -.7, 0, 0, sx * -.5);
    if (tier >= 2) P(torso, fin([[0, .2], [1.8, -1.6], [1.8, -2.0], [0, -.8]], .14), GR(), sx * 1.0, 6.4, -.8, 0, 0, sx * -.9);
    limb(torso, V3(sx * 1.95, 7.0, 0), V3(sx * 2.1, 5.75, .3), .3, GR());
    P(torso, sph(.36), ME(), sx * 2.1, 5.65, .3);
  }
  // signature weapon: rail lance (its right arm, -x)
  const lance = G(); lance.position.set(-2.15, 5.55, .35); torso.add(lance);
  const bl = [4.2, 4.8, 5.4][tier - 1];
  P(lance, loft([{z: -1.2, w: .5, h: .6, n: 2.6}, {z: -.8, w: .8, h: .95, n: 2.6, tt: .3}, {z: .9, w: .72, h: .85, n: 2.6, tt: .3}, {z: 1.2, w: .45, h: .5}]), M());
  for (const s of [-1, 1]) P(lance, loft([{z: .6, w: .16, h: .5, n: 4}, {z: bl, w: .16, h: .46, n: 4}, {z: bl + .4, w: .08, h: .2, n: 4}]), D(), s * .24, 0, 0);
  for (let i = 0; i < 4 + tier; i++) P(lance, tor(.36, .07, 14), GL(), 0, 0, 1.3 + i * (bl - 1.4) / (3 + tier));
  P(lance, cap(.06, bl - 1.2), GLY(), 0, 0, (bl + .8) / 2, Math.PI / 2);
  P(lance, fin([[0, .5], [-.8, -.4], [-.8, -1.1], [0, -.9]], .12), AU(), 0, -.4, .2);
  const mzs = [muzzle(lance, 0, 0, bl + .5)];
  // energy claw (its left arm, +x)
  const claw = G(); claw.position.set(2.15, 5.55, .35); torso.add(claw);
  P(claw, loft([{z: -.6, w: .6, h: .7, n: 2.6}, {z: 1.0, w: .7, h: .75, n: 2.6, tt: .3}, {z: 1.3, w: .45, h: .5}]), M());
  for (const a of [-.5, 0, .5]) {
    const c = G(); c.position.set(0, 0, 1.2); c.rotation.set(0, a * .6, a); claw.add(c);
    P(c, cap(.07, 1.0), GL(), 0, .25, .45, Math.PI / 2 - .4);
  }
  // T2: shoulder plasma pod, T3: drone halo + twin back beam cannons
  if (tier >= 2) {
    const pod = G(); pod.position.set(-1.9, 8.25, -.1); torso.add(pod);
    P(pod, loft([{z: -.9, w: .6, h: .6, tt: .3}, {z: -.5, w: .9, h: .85, tt: .35, n: 2.6}, {z: .9, w: .8, h: .75, tt: .35, n: 2.6}, {z: 1.2, w: .4, h: .4}]), GR());
    P(pod, barrel(.14, 1.8), ME(), 0, 0, 1.0);
    for (let i = 0; i < 2; i++) P(pod, tor(.24, .06, 14), GL(), 0, 0, 1.5 + i * .6);
    mzs.push(muzzle(pod, 0, 0, 3.0));
  }
  let ring = null;
  if (tier === 3) {
    for (const sx of [-1, 1]) {
      const c = G(); c.position.set(sx * 1.0, 8.4, -1.0); torso.add(c);
      P(c, loft([{z: -1.2, w: .7, h: .6, tt: .3}, {z: .6, w: .75, h: .65, tt: .3, n: 2.6}, {z: .9, w: .4, h: .4}]), M());
      P(c, barrel(.16, 3.4), ME(), 0, 0, .7); P(c, tor(.28, .07, 14), GL(), 0, 0, 2.6); P(c, tor(.28, .07, 14), GL(), 0, 0, 3.4);
      mzs.push(muzzle(c, 0, 0, 4.3));
    }
    ring = G(); ring.position.set(0, 8.9, -.2); torso.add(ring);
    for (let i = 0; i < 3; i++) {
      const d = G(), a = i / 3 * Math.PI * 2; d.position.set(Math.cos(a) * 2.9, Math.sin(a * 2) * .2, Math.sin(a) * 2.9); d.rotation.y = -a; d.scale.setScalar(1.7); ring.add(d);
      P(d, loft([{z: -.5, w: .1, h: .1}, {z: 0, w: .55, h: .3, n: 2}, {z: .5, w: .1, h: .1}]), GR());
      P(d, sph(.12, 10, 8), GL(), 0, -.1, 0);
      P(d, fin([[0, .2], [.4, -.2], [.4, -.4], [0, -.2]], .06), AU(), 0, .1, 0);
    }
  }
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: torso, barrel: lance, anim: (t, w = 1) => {
    walkLegs(legs, t, 2.8, .3, w, true); body.position.y = Math.abs(Math.cos(t * 2.8)) * .12 * w;
    torso.rotation.y = Math.sin(t * 1.0) * .14; lance.rotation.x = Math.sin(t * .8) * .05; claw.rotation.x = Math.sin(t * 1.4) * .1;
    if (ring) ring.rotation.y = t * 1.2;
  }};
  return g;
}
export const commander_t1 = () => commander(1);
export const commander_t2 = () => commander(2);
export const commander_t3 = () => commander(3);

// =================== ROBOTS ===================
// four-legged spider builder with a nano arm
export function builder_bot() {
  const g = G(), body = G(); g.add(body);
  const hb = 1.5;
  const legs = [.75, 2.35, -.75, -2.35].map(a => spiderLeg(body, a, .8, hb, .7, 1.0, .75));
  P(body, loft([{z: -1.0, w: 1.0, h: .7, y: hb, tt: .3}, {z: -.6, w: 1.9, h: 1.1, y: hb, tt: .35, n: 2.6}, {z: .8, w: 1.8, h: 1.0, y: hb, tt: .4, n: 2.6}, {z: 1.4, w: .8, h: .5, y: hb - .05}]), M());
  P(body, sph(1.0, 18, 12), GR(), 0, hb + .25, -1.5).scale.set(1, .8, 1.15);
  for (const z of [-1.9, -1.5, -1.1]) P(body, tor(.62, .05, 18), GL(), 0, hb + .75, z, Math.PI / 2).scale.set(1, 1, 1);
  P(body, sph(.5, 14, 10), CAN(), 0, hb + .4, .7).scale.set(1, .7, 1.1);
  const arm = G(); arm.position.set(0, hb + .55, -.2); body.add(arm);
  P(arm, cyl(.35, .4, .25, 14), D());
  const b1 = G(); b1.rotation.x = -1.0; arm.add(b1);
  seg(b1, V3(0, 0, 0), V3(0, 0, 1.9), .32, .36, AU());
  const b2 = G(); b2.position.set(0, 0, 1.9); b2.rotation.x = 1.7; b1.add(b2);
  P(b2, sph(.22), ME()); seg(b2, V3(0, 0, 0), V3(0, 0, 1.3), .26, .28, M());
  P(b2, cyl(.1, .26, .45, 12), D(), 0, 0, 1.45, Math.PI / 2);
  const tip = P(b2, sph(.18, 12, 8), GL(), 0, 0, 1.75);
  g.userData = {muzzle: muzzle(b2, 0, 0, 1.8), turret: arm, barrel: b1, nano: tip, anim: (t, w = 1) => {
    spiderWalk(legs, t, 4, w); body.position.y = Math.sin(t * 8) * .04 * w;
    arm.rotation.y = Math.sin(t * .9) * .6; tip.scale.setScalar(1 + Math.sin(t * 9) * .2);
  }};
  return g;
}

export function assault_bot() {
  const g = G(), body = G(); g.add(body);
  const legs = [-1, 1].map(sx => vLeg(body, sx * .85, 3.2, .8));
  const pod = G(); pod.position.y = 3.45; body.add(pod);
  P(pod, loft([{z: -1.7, w: .9, h: .7, tt: .2}, {z: -1.1, w: 1.9, h: 1.35, tt: .28, n: 2.5}, {z: .8, w: 1.8, h: 1.2, tt: .34, n: 2.5}, {z: 1.6, w: .85, h: .5, tt: .3}, {z: 1.95, w: .1, h: .1}]), M());
  P(pod, loft([{z: .5, w: 1.4, h: .22, y: .3, n: 3}, {z: 1.5, w: .6, h: .14, y: .12, n: 3}]), GL());
  P(pod, fin([[0, -.4], [1.1, -1.4], [1.1, -1.8], [0, -1.4]], .14), AU(), 0, .55);
  seg(pod, V3(0, .2, -1.6), V3(0, .5, -3.0), .4, .3, GR(), .4);
  const mzs = [];
  for (const sx of [-1, 1]) {
    P(pod, loft([{z: -.6, w: .45, h: .5, n: 2.6}, {z: .8, w: .45, h: .5, n: 2.6}, {z: 1.0, w: .3, h: .3}]), GR(), sx * 1.15, -.15);
    P(pod, barrel(.08, 1.5, 10), ME(), sx * 1.15, -.1, .8); P(pod, barrel(.12, .22, 10), D(), sx * 1.15, -.1, 2.1);
    P(pod, loft([{z: -.4, w: .46, h: .06, y: .12, n: 4}, {z: .6, w: .46, h: .06, y: .12, n: 4}]), AU(), sx * 1.15, -.1);
    mzs.push(muzzle(pod, sx * 1.15, -.1, 2.4));
  }
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: pod, anim: (t, w = 1) => {
    walkLegs(legs, t, 4.2, .34, w, true); pod.position.y = 3.45 + Math.abs(Math.cos(t * 4.2)) * .12 * w;
    pod.rotation.y = Math.sin(t * 1.3) * .18; pod.rotation.x = Math.sin(t * 8.4) * .02 * w;
  }};
  return g;
}

export function rocket_bot() {
  const g = G(), body = G(); g.add(body);
  const legs = [-1, 1].map(sx => vLeg(body, sx * .8, 3.0, .75));
  const pod = G(); pod.position.y = 3.3; body.add(pod);
  P(pod, loft([{z: -1.3, w: .8, h: .7, tt: .25}, {z: -.8, w: 1.5, h: 1.3, tt: .3, n: 2.5}, {z: .7, w: 1.4, h: 1.2, tt: .35, n: 2.5}, {z: 1.3, w: .5, h: .4}]), GR());
  P(pod, sph(.2, 10, 8), GL(), 0, .3, 1.05);
  P(pod, fin([[0, 0], [1.6, -.6], [1.6, -.9], [0, -.7]], .12), AU(), 0, .6, -.2);
  const mzs = [], racks = [];
  for (const sx of [-1, 1]) {
    const r = G(); r.position.set(sx * 1.25, .3, 0); r.rotation.x = -.7; pod.add(r); racks.push(r);
    P(r, loft([{z: -1.1, w: .7, h: .9, tt: .2, n: 3}, {z: .9, w: .75, h: .95, tt: .2, n: 3}, {z: 1.1, w: .6, h: .75, n: 3}]), M());
    P(r, loft([{z: -1.0, w: .78, h: .08, y: -.3, n: 4}, {z: .9, w: .78, h: .08, y: -.3, n: 4}]), AU());
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) P(r, cyl(.001, .13, .4, 10), GL(), -.17 + i * .34, -.2 + j * .38, 1.25, Math.PI / 2);
    mzs.push(muzzle(r, 0, 0, 1.5));
  }
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: pod, barrel: racks[0], anim: (t, w = 1) => {
    walkLegs(legs, t, 3.8, .32, w, true); pod.position.y = 3.3 + Math.abs(Math.cos(t * 3.8)) * .1 * w;
    pod.rotation.y = Math.sin(t * .9) * .25; racks.forEach(r => { r.rotation.x = -.7 + Math.sin(t * 1.1) * .15; });
  }};
  return g;
}

export function heavy_bot() {
  const g = G(), body = G(); g.add(body);
  const legs = [-1, 1].map(sx => vLeg(body, sx * 1.45, 3.4, 1.3));
  const pod = G(); pod.position.y = 3.9; body.add(pod);
  P(pod, loft([{z: -2.2, w: 1.6, h: 1.1, tt: .25}, {z: -1.5, w: 3.4, h: 2.0, tt: .3, n: 2.5}, {z: 1.0, w: 3.2, h: 1.9, tt: .35, n: 2.5}, {z: 2.0, w: 1.8, h: 1.0, tt: .35}, {z: 2.4, w: .4, h: .3}]), M());
  P(pod, loft([{z: -1.4, w: 2.2, h: .2, y: .92, n: 4}, {z: 1.0, w: 2.0, h: .2, y: .86, n: 4}]), GR());
  P(pod, loft([{z: 1.2, w: 1.8, h: .2, y: .2, n: 3}, {z: 2.1, w: .8, h: .12, y: .05, n: 3}]), GL());
  for (let i = 0; i < 3; i++) P(pod, fin([[0, .3], [.9 - i * .15, -.3], [.9 - i * .15, -.6], [0, -.4]], .12), AU(), 0, .95, -.3 - i * .7);
  for (const sx of [-1, 1]) {
    seg(pod, V3(sx * .6, -.5, 1.9), V3(sx * .25, -.9, 3.0), .3, .3, AU(), .3);
    for (let i = 0; i < 3; i++) P(pod, cap(.06, .5), GL(), sx * 1.62, .1, -.9 + i * .5, Math.PI / 2);
  }
  const mzs = [], cans = [];
  for (const sx of [-1, 1]) {
    const c = G(); c.position.set(sx * 1.3, 1.15, -.2); pod.add(c); cans.push(c);
    P(c, sph(.5), ME());
    P(c, loft([{z: -1.2, w: .8, h: .7, tt: .3}, {z: -.8, w: 1.0, h: .9, tt: .35, n: 2.6}, {z: 1.0, w: .9, h: .8, tt: .35, n: 2.6}, {z: 1.3, w: .5, h: .5}]), GR(), 0, .2);
    P(c, barrel(.2, 2.6), ME(), 0, .2, 1.0);
    for (let i = 0; i < 3; i++) P(c, tor(.34, .08, 16), GL(), 0, .2, 1.6 + i * .6);
    P(c, sph(.3, 12, 8), M(), 0, .2, 3.6).scale.set(1, 1, 1.3);
    mzs.push(muzzle(c, 0, .2, 4.0));
  }
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: pod, anim: (t, w = 1) => {
    walkLegs(legs, t, 2.8, .28, w, true); pod.position.y = 3.9 + Math.abs(Math.cos(t * 2.8)) * .14 * w;
    pod.rotation.y = Math.sin(t * .8) * .14; cans.forEach((c, i) => { c.rotation.x = Math.sin(t * 1.2 + i) * .08; });
  }};
  return g;
}

export function sniper_bot() {
  const g = G(), body = G(); g.add(body);
  const legs = [-1, 1].map(sx => vLeg(body, sx * .65, 5.0, .62, {shin: D()}));
  const pod = G(); pod.position.y = 5.15; body.add(pod);
  P(pod, loft([{z: -1.2, w: .6, h: .5, tt: .25}, {z: -.7, w: 1.1, h: .9, tt: .3, n: 2.5}, {z: .6, w: 1.0, h: .8, tt: .35, n: 2.5}, {z: 1.1, w: .4, h: .3}]), M());
  const head = G(); head.position.set(0, .45, .7); pod.add(head);
  seg(head, V3(0, 0, -.2), V3(0, -.05, 1.3), .4, .32, GR(), .3);
  P(head, sph(.13, 10, 8), GL(), .16, .08, .5); P(head, sph(.13, 10, 8), GL(), -.16, .08, .5);
  // long rail rifle on top
  const rif = G(); rif.position.set(0, .7, -.4); pod.add(rif);
  P(rif, loft([{z: -1.4, w: .3, h: .45, n: 2.6}, {z: -1.0, w: .45, h: .55, n: 2.6, tt: .3}, {z: 1.0, w: .42, h: .5, n: 2.6, tt: .3}, {z: 1.3, w: .3, h: .3}]), GR());
  for (const s of [-1, 1]) P(rif, loft([{z: .8, w: .08, h: .26, n: 4}, {z: 7.0, w: .08, h: .24, n: 4}, {z: 7.3, w: .04, h: .1, n: 4}]), D(), s * .12, 0, 0);
  P(rif, cap(.04, 5.8), GL(), 0, 0, 3.9, Math.PI / 2);
  for (let i = 0; i < 3; i++) P(rif, tor(.2, .04, 12), AU(), 0, 0, 2.0 + i * 1.8);
  P(rif, barrel(.1, 1.2, 12), M(), 0, .38, -.3); P(rif, cyl(.08, .08, .04, 12), CAN(), 0, .38, .92, Math.PI / 2);
  P(pod, fin([[0, .3], [1.3, -.8], [1.3, -1.1], [0, -.7]], .1), AU(), 0, .5, -.5);
  g.userData = {muzzle: muzzle(rif, 0, 0, 7.4), turret: pod, barrel: rif, anim: (t, w = 1) => {
    walkLegs(legs, t, 2.4, .3, w, true); pod.position.y = 5.15 + Math.abs(Math.cos(t * 2.4)) * .12 * w;
    pod.rotation.y = Math.sin(t * .5) * .12; head.rotation.y = Math.sin(t * 1.4) * .2;
  }};
  return g;
}

// six-legged siege walker with a dorsal beam cannon
export function titan() {
  const g = G(), body = G(); g.add(body);
  const hb = 7.5;
  const legs = [.6, 1.57, 2.5, -.6, -1.57, -2.5].map(a => spiderLeg(body, a, 3.2, hb, 3.6, 3.4, 3.2, M(), .3));
  P(body, loft([{z: -5.5, w: 4, h: 3, y: hb, tt: .3}, {z: -4.2, w: 7.2, h: 4.4, y: hb + .2, tt: .35, n: 2.5}, {z: 2.8, w: 7.0, h: 4.2, y: hb + .2, tt: .4, n: 2.5}, {z: 5.2, w: 4.6, h: 2.6, y: hb, tt: .4}, {z: 6.4, w: 1.4, h: .8, y: hb - .3}]), M());
  P(body, sph(3.6, 24, 16), GR(), 0, hb + 1.0, -7.2).scale.set(1, .8, 1.15);
  for (const z of [-8.6, -7.4, -6.2]) P(body, tor(2.7, .12, 30), GL(), 0, hb + 1.7, z, Math.PI / 2 - .25);
  P(body, loft([{z: 3.4, w: 3.6, h: .7, y: hb + .9, n: 3}, {z: 5.4, w: 2.6, h: .5, y: hb + .4, n: 3}]), CAN());
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) P(body, cap(.1, 1.4), GL(), sx * 3.55, hb + .4, -2.5 + i * 1.3, Math.PI / 2);
    seg(body, V3(sx * 1.5, hb - .6, 5.6), V3(sx * .6, hb - 1.8, 7.6), .7, .6, AU(), .3);
  }
  for (let i = 0; i < 4; i++) P(body, fin([[0, .8], [2.0 - i * .3, -.4], [2.0 - i * .3, -1.0], [0, -.8]], .22), AU(), 0, hb + 2.2, -1.5 - i * 1.5);
  const T = vTurret(body, {w: 4.4, l: 5.6, h: 1.9, y: hb + 2.2, z: 1.8, kind: 'plasma', blen: 7.5, cal: .48, rings: 4, mat: GR()});
  const mzs = [...T.mzs], sec = [];
  for (const sx of [-1, 1]) {
    const s = vTurret(body, {w: 1.6, l: 2.0, h: .8, y: hb + 1.6, z: -3.0, kind: 'rail', blen: 2.6, cal: .1, mat: M()});
    s.tur.position.x = sx * 2.4; sec.push(s.tur); mzs.push(...s.mzs);
  }
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T.tur, barrel: T.bar, anim: (t, w = 1) => {
    spiderWalk(legs, t, 1.6, w); body.position.y = Math.sin(t * 3.2) * .12 * w;
    T.tur.rotation.y = Math.sin(t * .35) * .4; sec.forEach((s, i) => { s.rotation.y = Math.sin(t * .9 + i * 2) * .7; });
  }};
  return g;
}

// =================== VEHICLES (hover) ===================
export function builder_vehicle() {
  const g = G();
  const h = vHover(g, {len: 6.4, W: 3.0, H: .95, y: .9, pw: .8, ph: .6});
  P(h.b, sph(.55, 16, 12), CAN(), 0, h.top - .12, 1.3).scale.set(1, .5, 1.5);
  const arm = G(); arm.position.set(0, h.top, -1.2); h.b.add(arm);
  P(arm, cyl(.6, .7, .35, 18), GR(), 0, .15);
  const b1 = G(); b1.position.y = .35; b1.rotation.x = -.8; arm.add(b1);
  seg(b1, V3(0, 0, 0), V3(0, 0, 2.6), .42, .48, AU());
  P(b1, sph(.3), ME(), 0, 0, 2.6);
  const b2 = G(); b2.position.set(0, 0, 2.6); b2.rotation.x = 1.45; b1.add(b2);
  seg(b2, V3(0, 0, 0), V3(0, 0, 1.5), .32, .34, M());
  P(b2, cyl(.12, .3, .5, 12), D(), 0, 0, 1.7, Math.PI / 2);
  const tip = P(b2, sph(.2, 12, 8), GL(), 0, 0, 2.05);
  for (const sx of [-1, 1]) P(h.b, loft([{z: -2.6, w: .5, h: .4, n: 3}, {z: -.6, w: .5, h: .4, n: 3}]), D(), sx * .9, h.top - .05, 0);
  g.userData = {muzzle: muzzle(b2, 0, 0, 2.1), turret: arm, barrel: b1, nano: tip, anim: t => {
    hoverAnim(h.b)(t); arm.rotation.y = Math.sin(t * .7) * .7; b1.rotation.x = -.8 + Math.sin(t * 1.2) * .15; tip.scale.setScalar(1 + Math.sin(t * 9) * .2);
  }};
  return g;
}

export function scout_car() {
  const g = G();
  const h = vHover(g, {len: 5.2, W: 1.6, H: .75, y: .7, pw: .7, ph: .5, podX: 1.25, wash: 1.3});
  P(h.b, sph(.55, 16, 12), CAN(), 0, h.top - .05, .2).scale.set(.8, .55, 1.6);
  for (const sx of [-1, 1]) {
    seg(h.b, V3(sx * .5, h.y + .4, -.6), V3(sx * 1.2, h.y + .35, .1), .25, .14, GR(), .8);
    P(h.b, barrel(.05, 1.2, 8), ME(), sx * .45, h.y + .25, 2.2);
  }
  P(h.b, fin([[0, -1.6], [1.0, -2.4], [1.0, -2.7], [0, -2.5]], .1), M(), 0, h.top - .1);
  g.userData = {muzzle: muzzle(h.b, .45, h.y + .25, 3.5), muzzles: [muzzle(h.b, -.45, h.y + .25, 3.5)], anim: t => { hoverAnim(h.b, 3)(t); h.b.rotation.z = Math.sin(t * 1.6) * .07; }};
  return g;
}

export function light_tank() {
  const g = G();
  const h = vHover(g, {len: 6.0, W: 2.8, H: .85, y: .85, pw: .75, ph: .6});
  const T = vTurret(h.b, {w: 1.8, l: 2.2, h: .7, y: h.top - .05, z: -.4, kind: 'rail', blen: 3.2, cal: .1, mat: M()});
  g.userData = {muzzle: T.mzs[0], turret: T.tur, barrel: T.bar, anim: t => { hoverAnim(h.b, 2.4)(t); T.tur.rotation.y = Math.sin(t * .8) * .5; }};
  return g;
}

export function aa_vehicle() {
  const g = G();
  const h = vHover(g, {len: 6.6, W: 3.0, H: .9, y: .9, pw: .8, ph: .62});
  const tur = G(); tur.position.set(0, h.top - .05, -.6); h.b.add(tur);
  P(tur, cyl(.8, .9, .3, 20), D(), 0, .1);
  P(tur, loft([{z: -1.2, w: 1.0, h: .8, y: .6, tt: .35}, {z: -.7, w: 1.6, h: 1.1, y: .65, tt: .4, n: 2.6}, {z: .8, w: 1.3, h: .9, y: .6, tt: .45, n: 2.6}, {z: 1.2, w: .4, h: .3, y: .5}]), GR());
  const bar = G(); bar.position.set(0, .75, 0); bar.rotation.x = -.75; tur.add(bar);
  const mzs = [];
  for (const sx of [-1, 1]) {
    P(bar, loft([{z: -1.0, w: .7, h: .9, tt: .2, n: 3}, {z: 1.0, w: .7, h: .9, tt: .2, n: 3}, {z: 1.15, w: .55, h: .7, n: 3}]), M(), sx * 1.05);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) P(bar, cyl(.001, .12, .4, 10), GL(), sx * 1.05 - .16 + i * .32, -.2 + j * .4, 1.3, Math.PI / 2);
    P(bar, loft([{z: -.9, w: .74, h: .06, y: .3, n: 4}, {z: .9, w: .74, h: .06, y: .3, n: 4}]), AU(), sx * 1.05);
    mzs.push(muzzle(bar, sx * 1.05, 0, 1.6));
  }
  P(bar, cyl(.12, .12, 1.6, 10), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  const ring = G(); ring.position.set(0, 1.55, -.4); tur.add(ring);
  P(ring, cyl(.06, .06, .5, 8), ME(), 0, -.25);
  P(ring, tor(.6, .07, 24), GL(), 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) P(ring, fin([[0, 0], [.5, -.2], [.5, -.4], [0, -.3]], .06), AU(), Math.cos(i * 2.1) * .6, 0, Math.sin(i * 2.1) * .6, 0, -i * 2.1);
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: tur, barrel: bar, anim: t => {
    hoverAnim(h.b)(t); tur.rotation.y = Math.sin(t * .9) * .7; ring.rotation.y = t * 3; bar.rotation.x = -.75 + Math.sin(t * 1.2) * .15;
  }};
  return g;
}

export function main_tank() {
  const g = G();
  const h = vHover(g, {len: 8.4, W: 3.6, H: 1.0, y: 1.0, pw: 1.0, ph: .8});
  const T = vTurret(h.b, {w: 2.6, l: 3.2, h: .9, y: h.top - .05, z: -.7, kind: 'rail', blen: 5.0, cal: .12, twin: .42});
  g.userData = {muzzle: T.mzs[0], muzzles: T.mzs, turret: T.tur, barrel: T.bar, anim: t => { hoverAnim(h.b)(t); T.tur.rotation.y = Math.sin(t * .7) * .4; }};
  return g;
}

export function heavy_tank() {
  const g = G();
  const h = vHover(g, {len: 9.6, W: 4.2, H: 1.25, y: 1.0, pw: 1.1, ph: .9, podX: 2.45, pods: [[-2.3, .45], [2.3, .45]]});
  const T = vTurret(h.b, {w: 3.2, l: 4.0, h: 1.2, y: h.top - .05, z: -.9, kind: 'plasma', blen: 5.6, cal: .26, rings: 4, mat: M2()});
  for (const sx of [-1, 1]) P(T.tur, loft([{z: -1.6, w: .5, h: .7, tt: .3, n: 2.6}, {z: .8, w: .5, h: .7, tt: .3, n: 2.6}, {z: 1.1, w: .3, h: .4}]), GR(), sx * 1.75, .5, 0);
  const mzs = [...T.mzs];
  for (const sx of [-1, 1]) { P(T.tur, barrel(.06, 1.2, 8), ME(), sx * 1.75, .5, 1.0); mzs.push(muzzle(T.tur, sx * 1.75, .5, 2.3)); }
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T.tur, barrel: T.bar, anim: t => { hoverAnim(h.b, 1.6)(t); T.tur.rotation.y = Math.sin(t * .5) * .35; }};
  return g;
}

export function artillery_vehicle() {
  const g = G();
  const h = vHover(g, {len: 8.8, W: 3.6, H: 1.0, y: 1.0, pw: 1.0, ph: .8});
  const T = vTurret(h.b, {w: 3.0, l: 3.8, h: 1.4, y: h.top - .05, z: -1.6, kind: 'plasma', blen: 7.6, cal: .2, rings: 5, pitch: -.42, mat: M()});
  for (const sx of [-1, 1]) P(T.tur, cyl(.35, .35, 2.4, 14), GR(), sx * 1.55, .7, -.6, Math.PI / 2);
  P(T.tur, fin([[0, .6], [1.4, -.6], [1.4, -1.0], [0, -.8]], .12), AU(), 0, 1.4, -1.0);
  g.userData = {muzzle: T.mzs[0], turret: T.tur, barrel: T.bar, anim: t => { hoverAnim(h.b, 1.8)(t); T.tur.rotation.y = Math.sin(t * .35) * .3; T.bar.rotation.x = -.42 + Math.sin(t * .6) * .07; }};
  return g;
}

export function rocket_artillery() {
  const g = G();
  const h = vHover(g, {len: 9.0, W: 3.2, H: .95, y: 1.0, pw: .9, ph: .7, pods: [[-2.2, .5], [2.2, .5]]});
  // cockpit forward
  P(h.b, sph(.5, 16, 12), CAN(), 0, h.top - .18, 2.6).scale.set(1, .5, 1.6);
  // tilting launch rack with exposed missiles
  const tur = G(); tur.position.set(0, h.top - .1, -1.4); h.b.add(tur);
  P(tur, cyl(.8, .9, .3, 18), D(), 0, .1);
  const bar = G(); bar.position.set(0, .5, -1.2); bar.rotation.x = -.55; tur.add(bar);
  P(bar, loft([{z: -.3, w: 2.6, h: .35, n: 4, tt: .2}, {z: 3.4, w: 2.6, h: .35, n: 4, tt: .2}, {z: 3.6, w: 2.2, h: .2, n: 4}]), GR());
  for (const sx of [-1, 1]) P(bar, loft([{z: -.3, w: .16, h: .5, y: .3, n: 4}, {z: 3.3, w: .16, h: .5, y: .3, n: 4}]), M(), sx * 1.35);
  const mis = gc('vmis', () => cap(.13, 2.4, 10).rotateX(Math.PI / 2)), tip = gc('vtip', () => cyl(.001, .13, .35, 10).rotateX(Math.PI / 2));
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    const x = -1.0 + i * .4, y = .35 + j * .36;
    P(bar, mis, toon(0xe8e4dc), x, y, 1.6); P(bar, tip, GL(), x, y, 3.0);
  }
  for (const sx of [-1, 1]) P(bar, cyl(.1, .1, 1.4, 8), ME(), sx * .8, -.4, .4, Math.PI / 2 - .55);
  g.userData = {muzzle: muzzle(bar, 0, .5, 3.4), turret: tur, barrel: bar, anim: t => { hoverAnim(h.b, 1.7)(t); tur.rotation.y = Math.sin(t * .4) * .3; bar.rotation.x = -.55 + Math.sin(t * .7) * .08; }};
  return g;
}

export function super_tank() {
  const g = G();
  const h = vHover(g, {len: 16, W: 7.4, H: 2.0, y: 1.4, pw: 1.8, ph: 1.4, podX: 4.2, pods: [[-4.2, .4], [4.0, .4]]});
  const T = vTurret(h.b, {w: 4.8, l: 6.0, h: 1.8, y: h.top - .1, z: -1.8, kind: 'rail', blen: 8.0, cal: .2, twin: .75, mat: M2()});
  // third rail in the middle
  for (const s of [-1, 1]) P(T.bar, loft([{z: -.3, w: .18, h: .5, n: 4}, {z: 6.5, w: .18, h: .5, n: 4}]), D(), s * .2, .45, 0);
  P(T.bar, cap(.07, 5.6), GL(), 0, .45, 3.3, Math.PI / 2);
  const mzs = [...T.mzs, muzzle(T.bar, 0, .45, 6.8)], sec = [];
  for (const sx of [-1, 1]) {
    const s = vTurret(h.b, {w: 1.7, l: 2.2, h: .8, y: h.top - .4, z: 4.0, kind: 'plasma', blen: 2.6, cal: .14, rings: 2});
    s.tur.position.x = sx * 2.4; sec.push(s.tur); mzs.push(...s.mzs);
  }
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) P(h.b, fin([[0, .4], [1.4, -.4], [1.4, -.8], [0, -.6]], .14), AU(), sx * 2.4, h.top - .2, -6.2 + i * 1.0, 0, 0, sx * -.3);
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T.tur, barrel: T.bar, anim: t => {
    hoverAnim(h.b, 1.2)(t); T.tur.rotation.y = Math.sin(t * .3) * .3; sec.forEach((s, i) => { s.rotation.y = Math.sin(t * .8 + i * 2.4) * .7; });
  }};
  return g;
}

export function siege_artillery() {
  const g = G();
  const h = vHover(g, {len: 15, W: 6.0, H: 1.6, y: 1.3, pw: 1.6, ph: 1.2, podX: 3.6, pods: [[-4.0, .4], [3.6, .4]]});
  const tur = G(); tur.position.set(0, h.top - .1, -2.2); h.b.add(tur);
  P(tur, cyl(2.0, 2.3, .4, 26), D(), 0, .2);
  for (const sx of [-1, 1]) {
    P(tur, loft([{z: -3.0, w: .8, h: 2.0, y: 1.5, tt: .3, n: 3}, {z: 1.8, w: .8, h: 2.8, y: 1.9, tt: .35, n: 3}, {z: 2.6, w: .5, h: 1.4, y: 1.8, n: 3}]), M(), sx * 1.6);
    for (let i = 0; i < 3; i++) P(tur, cyl(.3, .3, 1.2, 14), GR(), sx * 2.4, .9, -2.2 + i * .9, 0, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) P(tur, cyl(.18, .18, 1.25, 10), GL(), sx * 2.4, .9, -2.2 + i * .9, 0, 0, Math.PI / 2);
  }
  const bar = G(); bar.position.set(0, 2.4, 1.0); bar.rotation.x = -.3; tur.add(bar);
  P(bar, loft([{z: -3.4, w: 1.6, h: 1.4, tt: .3, n: 2.6}, {z: 1.6, w: 1.7, h: 1.5, tt: .3, n: 2.6}, {z: 2.2, w: 1.2, h: 1.0}]), GR());
  for (const s of [-1, 1]) P(bar, loft([{z: 1.0, w: .26, h: 1.0, n: 4}, {z: 16, w: .26, h: .9, n: 4}, {z: 16.8, w: .12, h: .4, n: 4}]), D(), s * .36, 0, 0);
  P(bar, cap(.12, 14.4), GL(), 0, 0, 8.6, Math.PI / 2);
  for (let i = 0; i < 7; i++) P(bar, tor(.62, .1, 18), i % 2 ? AU() : GL(), 0, 0, 2.6 + i * 2.0).scale.set(1, 1.15, 1);
  for (const sx of [-1, 1]) P(bar, fin([[0, .4], [1.2, -.6], [1.2, -1.0], [0, -.8]], .12), AU(), sx * .4, .6, 15.4, 0, 0, sx * -.6);
  g.userData = {muzzle: muzzle(bar, 0, 0, 17.2), turret: tur, barrel: bar, anim: t => { hoverAnim(h.b, 1.1)(t); tur.rotation.y = Math.sin(t * .25) * .2; bar.rotation.x = -.3 + Math.sin(t * .45) * .05; }};
  return g;
}
