// Vex Collective land units: sleek, swept, hovering tanks and reverse-knee walkers. Crimson, graphite, gold, orange glow.
// Owned by the land-units agent.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {vloft, V3, muzzle, gc, limb, gait, at, merged, rod} from './land_a.js';

export const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e, deep: 0x9e2c30};
export const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal), M2 = () => toon(VC.deep);
export const GL = () => glow(VC.glow), GLY = () => glow(0xffc06a), CAN = () => glass(0xffc27a);
let _wash = null;
export const washMat = () => _wash || (_wash = new THREE.MeshBasicMaterial({color: VC.glow, transparent: true, opacity: .26, depthWrite: false}));
const Z = V3(0, 0, 1);

// sleek tapered limb/blade from a to b (loft along the segment)
export function seg(par, a, b, w, h, mat, taper = .62) {
  const d = b.clone().sub(a), len = d.length();
  const geo = gc(`seg${len.toFixed(2)},${w.toFixed(2)},${h.toFixed(2)},${taper}`, () => loft([{z: 0, w: w * .72, h: h * .72}, {z: len * .18, w, h, n: 2.5}, {z: len * .78, w: w * taper * 1.08, h: h * taper * 1.08, n: 2.5}, {z: len, w: w * taper * .7, h: h * taper * .7}], 18));
  const m = P(par, geo, mat); m.position.copy(a); m.quaternion.setFromUnitVectors(Z, d.normalize()); return m;
}

// four overlapping shell plates tapering to the tail (z 0 to -2.2 at scale 1); lay a glowing core inside
const abdomen = k => merged('abd' + k, () => [[0, 1.75, 1.3, 0], [-.52, 1.9, 1.42, .02], [-1.04, 1.7, 1.28, .05], [-1.54, 1.25, .95, .1]].map(([z, w, h, y]) =>
  at(loft([{z: -.42, w: w * .72, h: h * .72, y: 0, n: 2.4}, {z: -.3, w: w * .9, h: h * .9, y: 0, n: 2.4}, {z: .02, w, h, y: 0, n: 2.4}, {z: .1, w: w * .96, h: h * .96, y: 0, n: 2.4}]), 0, y * k, z * k, 0, 0, 0, k)));
// spider leg (yawed outward), hip at body height hb; returns {hip, knee, ang}
export function spiderLeg(par, ang, r0, hb, up, out, s, mat = M(), reach = .7) {
  const hip = G(); hip.position.set(Math.sin(ang) * r0, hb, Math.cos(ang) * r0); hip.rotation.order = 'YXZ'; hip.rotation.y = ang; par.add(hip);
  P(hip, sph(.48 * s), D());
  const K = V3(0, up, out), gy = -(hb + up), A = V3(0, gy + .42 * s, out * reach);
  seg(hip, V3(0, 0, 0), K, .74 * s, .9 * s, mat, .86);
  const knee = G(); knee.position.copy(K); hip.add(knee);
  // knee joint under a gold spike, armoured greave that widens downwards, flat wedge boot
  P(knee, gc('slk' + s, () => cyl(.42 * s, .42 * s, .8 * s, 14).rotateZ(Math.PI / 2)), GR());
  P(knee, gc('sls' + s, () => loft([{z: 0, w: .54 * s, h: .46 * s, n: 3}, {z: .3 * s, w: .4 * s, h: .32 * s, n: 3}, {z: .78 * s, w: .02 * s, h: .02 * s}], 12)), AU(), 0, .2 * s, .12 * s, -.75);
  seg(knee, V3(0, 0, 0), A, .5 * s, .6 * s, GR(), .9);
  seg(knee, A.clone().multiplyScalar(.26), A, .66 * s, .76 * s, mat, 1.12);
  P(knee, gc('slb' + s, () => loft([[-.7, .6, .26], [-.35, .98, .5], [.4, .98, .5], [1.0, .62, .2]].map(([z, w, h]) => ({z: z * s, w: w * s, h: h * s, y: h * s / 2, n: 4})), 20)), D(), 0, gy, A.z);
  return {hip, knee, ang};
}
export function spiderWalk(legs, t, f, walk) {
  legs.forEach((l, i) => {
    const ph = t * f + (i % 2) * Math.PI + (i >> 1) * 1.1;
    l.hip.rotation.y = l.ang + Math.sin(ph) * .22 * walk;
    l.knee.rotation.x = -Math.max(0, Math.cos(ph)) * .25 * walk;
  });
}

// hover chassis: returns {b (bobbing group), top, y, H}
export function vHover(g, o) {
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
    P(b, merged('hvn' + [len, W, H, y], () => [0, 1, 2].map(i => at(cap(.055, W * .16, 8), W * .15, y + H * 1.02, -len * .4 + i * .3, 0, 0, Math.PI / 2))), GL(), sx > 0 ? 0 : -W * .3, 0, 0);
    P(b, merged('hvs' + [len, W, H, y, sx], () => [0, 1, 2].map(i => at(loft([{z: -len * .035, w: .1, h: H * .3, n: 4}, {z: len * .035, w: .1, h: H * .3, n: 4}], 12), sx * W * .465, y + H * .5, -len * .27 + i * len * .1, 0, 0, sx * .3))), D());
    P(b, cap(.05, .5), GLY(), sx * W * .2, y + H * .3, len * .42, Math.PI / 2, 0, sx * .3);
  }
  return {b, top: y + H * .95, y, H};
}
export const hoverAnim = (b, f = 2) => t => { b.position.y = Math.sin(t * f) * .14 + .1; b.rotation.z = Math.sin(t * 1.3) * .03; b.rotation.x = Math.sin(t * 1.7) * .015; };

// sleek turret; kind: 'rail' (paired flat rails with glow core), 'plasma' (ringed barrel), 'gun'
export function vTurret(par, o) {
  const {w, l, h, y = 0, z = 0, kind = 'rail', blen = 4.5, cal = .14, twin = 0, pitch = 0, mat = GR(), rings = 3} = o;
  const tur = G(); tur.position.set(0, y, z); par.add(tur);
  P(tur, cyl(w * .36, w * .42, .25, 20), D(), 0, .05);
  P(tur, loft([{z: -l * .5, w: w * .55, h: h * .55, y: h * .5, tt: .35, n: 2.6}, {z: -l * .36, w, h, y: h * .5, tt: .45, n: 2.6}, {z: l * .2, w: w * .86, h: h * .86, y: h * .46, tt: .5, n: 2.6}, {z: l * .5, w: w * .3, h: h * .32, y: h * .36, n: 2.6}]), mat);
  P(tur, loft([{z: -l * .34, w: w * 1.01, h: .1, y: h * .38, n: 4}, {z: l * .18, w: w * .88, h: .1, y: h * .38, n: 4}, {z: l * .42, w: w * .42, h: .08, y: h * .34, n: 4}]), AU());
  P(tur, merged('vte' + [w, l, h], () => [-1, 1].map(s => at(cap(h * .055, l * .16, 8), s * w * .27, h * .72, l * .16, Math.PI / 2 + .3, 0, 0))), GL());
  P(tur, merged('vtp' + [w, l, h], () => [at(loft([{z: -l * .3, w: w * .46, h: h * .1, y: h * .95, n: 4}, {z: l * .04, w: w * .42, h: h * .1, y: h * .93, n: 4}])), at(lathe([[0, 0], [w * .12, 0], [w * .1, h * .12], [0, h * .16]], 14), 0, h * .96, -l * .1)]), mat === M() ? GR() : D());
  if (o.fin !== false) P(tur, merged('vtf' + [w, l, h], () => [-1, 1].map(s => at(fin([[0, -l * .2], [h * .75, -l * .46], [h * .75, -l * .56], [0, -l * .46]], h * .11), s * w * .2, h * .84, 0, 0, 0, s * -.35))), AU());
  const bar = G(); bar.position.set(0, h * .45, l * .42); bar.rotation.x = pitch; tur.add(bar);
  const mzs = [], bx = twin ? [-twin, twin] : [0], k = [kind, blen, cal, twin, rings].join();
  if (kind === 'rail') {
    P(bar, merged('vrb' + k, () => bx.flatMap(q => [-1, 1].map(s => at(loft([{z: -.3, w: cal * 1.05, h: cal * 3.2, n: 4}, {z: blen, w: cal * 1.05, h: cal * 3, n: 4}, {z: blen + .25, w: cal * .6, h: cal * 1.6, n: 4}], 16), q + s * cal * 1.2)))), D());
    P(bar, merged('vrg' + k, () => bx.map(q => at(loft([{z: 0, w: cal * 1.3, h: cal * 1.5, n: 3}, {z: blen - .1, w: cal * 1.3, h: cal * 1.3, n: 3}], 12), q))), GL());
    P(bar, merged('vrc' + k, () => bx.flatMap(q => [at(loft([{z: -.4, w: cal * 4, h: cal * 4.2, n: 3}, {z: .5, w: cal * 3.6, h: cal * 3.8, n: 3}], 18), q), ...[.38, .66, .9].map(f => at(loft([{z: 0, w: cal * 3.8, h: cal * 3.8, n: 4}, {z: cal * 1.1, w: cal * 3.8, h: cal * 3.8, n: 4}], 16), q, 0, blen * f))])), ME());
  } else if (kind === 'plasma') {
    P(bar, merged('vpb' + k, () => bx.flatMap(q => [at(barrel(cal, blen), q), at(barrel(cal * 1.6, blen * .16), q)])), ME());
    P(bar, merged('vpg' + k, () => bx.flatMap(q => [...Array(rings)].map((_, i) => at(tor(cal * 1.6, cal * .35, 18), q, 0, blen * (.28 + .5 * i / Math.max(rings - 1, 1)))))), GL());
    P(bar, merged('vpm' + k, () => bx.map(q => at(lathe([[cal * .62, 0], [cal * 1.35, 0], [cal * 1.8, cal * 1.3], [cal * 1.45, cal * 2.7], [cal * .8, cal * 2.9], [cal * .62, 0]], 20), q, 0, blen - cal * 2, Math.PI / 2))), D());
    P(bar, merged('vpc' + k, () => bx.map(q => at(cyl(cal * .8, cal * .8, .06, 16), q, 0, blen + cal * .55, Math.PI / 2))), GL());
  } else {
    P(bar, merged('vkb' + k, () => bx.map(q => at(barrel(cal, blen), q))), ME()); P(bar, merged('vkd' + k, () => bx.map(q => at(barrel(cal * 1.5, blen * .1), q, 0, blen * .92))), D());
  }
  for (const q of bx) mzs.push(muzzle(bar, q, 0, blen + .3));
  return {tur, bar, mzs};
}

// =================== COMMANDER ===================
// A warlord in heavy angular plate: wide shoulders, head low behind a raised collar, bull horns, straight armoured legs with bell greaves and wedge boots.
const mg = (key, list) => merged(key, () => list().map(q => at(q))); // parts of any kind in one mesh
const horn = (key, s, k = 1) => mg('hrn' + key + s, () => { // curved horn: out, forward and up, tapering to a point
  const p = [[0, 0, 0], [.42, .02, .1], [.78, .22, .3], [.98, .62, .46], [.98, 1.08, .42]].map(([x, y, z]) => V3(x * s * k, y * k, z * k)), r = [.2, .185, .15, .1, .012];
  return p.slice(1).flatMap((q, i) => { const d = q.clone().sub(p[i]), g = cyl(r[i + 1] * k, r[i] * k, d.length(), 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())); const c = p[i].clone().add(q).multiplyScalar(.5); g.translate(c.x, c.y, c.z); return i < 3 ? [g, at(sph(r[i + 1] * k, 10, 8), q.x, q.y, q.z)] : [g]; });
});
export function wLeg(par, x, hipY, s) {
  const sx = Math.sign(x), hip = G(); hip.position.set(x, hipY, 0); par.add(hip); const u = hipY * .45, lo = hipY * .41, fh = hipY - u - lo;
  P(hip, sph(.56 * s), D());
  P(hip, vloft([{z: -u + .05, w: .72 * s, h: .8 * s, n: 3}, {z: -u * .5, w: 1.0 * s, h: 1.12 * s, n: 3.4}, {z: -.1, w: .98 * s, h: 1.05 * s, n: 3.4}, {z: .25, w: .62 * s, h: .7 * s, n: 3}]), GR());
  P(hip, mg('wlt' + s + sx, () => [at(vloft([{z: -u * .92, w: .5 * s, h: .16 * s, n: 4}, {z: -u * .6, w: .92 * s, h: .3 * s, n: 4}, {z: 0, w: 1.02 * s, h: .34 * s, n: 4}, {z: .2 * s, w: .7 * s, h: .24 * s, n: 4}]), 0, 0, .5 * s, -.07)]), M());
  const knee = G(); knee.position.y = -u; hip.add(knee);
  P(knee, cyl(.4 * s, .4 * s, 1.0 * s, 16), D(), 0, 0, 0, 0, 0, Math.PI / 2);
  // knee guard: a pointed shield with a gold rim, seated on the greave
  P(knee, mg('wlk' + s, () => [at(vloft([{z: -.62 * s, w: .2 * s, h: .16 * s, n: 3}, {z: -.1 * s, w: .92 * s, h: .34 * s, n: 3.4}, {z: .34 * s, w: .8 * s, h: .3 * s, n: 3.4}, {z: .52 * s, w: .4 * s, h: .18 * s, n: 3}]), 0, .02 * s, .56 * s, -.06)]), AU());
  P(knee, mg('wlg' + s, () => [vloft([{z: -lo + .42 * s, w: 1.26 * s, h: 1.34 * s, n: 3.6}, {z: -lo * .68, w: 1.2 * s, h: 1.32 * s, n: 3.6}, {z: -lo * .3, w: 1.0 * s, h: 1.12 * s, n: 3.6}, {z: -.2 * s, w: .68 * s, h: .76 * s, n: 3.2}])]), M());
  P(knee, mg('wlr' + s, () => [vloft([{z: -lo + .36 * s, w: 1.3 * s, h: 1.38 * s, n: 3.6}, {z: -lo + .54 * s, w: 1.3 * s, h: 1.38 * s, n: 3.6}])]), GR());
  P(knee, mg('wlv' + s, () => [at(loft([{z: -.05 * s, w: .15 * s, h: lo * .26, n: 4}, {z: .05 * s, w: .15 * s, h: lo * .24, n: 4}], 12), 0, -lo * .52, .6 * s, -.12)]), GL());
  const foot = G(); foot.position.y = -lo; knee.add(foot); P(foot, cyl(.38 * s, .46 * s, .44 * s, 14), D(), 0, .1 * s); // ankle: the boot tilts under it
  P(foot, mg('wlb' + s, () => [loft([{z: -.92 * s, w: .84 * s, h: fh * .62, y: -fh * .67, n: 4}, {z: -.6 * s, w: 1.22 * s, h: fh * .98, y: -fh * .5, n: 4}, {z: .55 * s, w: 1.24 * s, h: fh * .98, y: -fh * .5, n: 4}, {z: 1.2 * s, w: 1.08 * s, h: fh * .62, y: -fh * .68, n: 4}, {z: 1.5 * s, w: .84 * s, h: fh * .36, y: -fh * .81, n: 4}])]), GR());
  P(foot, mg('wlc' + s, () => [loft([{z: .74 * s, w: 1.28 * s, h: fh * .5, y: -fh * .66, n: 4}, {z: 1.22 * s, w: 1.14 * s, h: fh * .54, y: -fh * .7, n: 4}, {z: 1.6 * s, w: .8 * s, h: fh * .34, y: -fh * .8, n: 4}])]), M());
  return {hip, knee, foot};
}
export function vHelm(par, y, z, k) {
  const head = G(); head.position.set(0, y, z); head.scale.setScalar(k); par.add(head);
  P(head, cyl(.36, .42, .5, 12), D());
  P(head, vloft([{z: .0, w: .66, h: .8, y: -.08, n: 3}, {z: .3, w: .94, h: 1.04, y: -.04, n: 3.4}, {z: .72, w: .98, h: 1.06, n: 3.2}, {z: 1.0, w: .74, h: .84, y: .04, n: 2.8}, {z: 1.1, w: .36, h: .44, y: .06}]), M());
  P(head, mg('whf', () => [at(vloft([{z: .02, w: .34, h: .16, n: 3}, {z: .28, w: .66, h: .2, n: 3.4}, {z: .66, w: .76, h: .2, n: 3.4}]), 0, 0, .47)]), D());
  P(head, mg('whe', () => [-1, 1].map(s => at(loft([{z: -.05, w: .3, h: .1, n: 4}, {z: .05, w: .28, h: .08, n: 4}], 10), s * .19, .56, .56, 0, 0, s * .32))), GL());
  P(head, mg('whb', () => [at(vloft([{z: .64, w: .92, h: .26, n: 4}, {z: .8, w: .86, h: .3, n: 4}]), 0, 0, .44), at(loft([{z: -.5, w: .12, h: .16, y: 1.04, n: 3}, {z: .1, w: .14, h: .2, y: 1.12, n: 3}, {z: .5, w: .12, h: .14, y: .9, n: 3}], 10))]), GR());
  for (const s of [-1, 1]) { P(head, sph(.21, 12, 9), D(), s * .47, .74, -.02); P(head, horn('', s, 1), AU(), s * .5, .74, -.02); }
  return head;
}
export function commander(tier) {
  const g = G(), root = G(); g.add(root); root.scale.setScalar([1, 1.26, 1.58, 2.15][tier - 1]);
  const body = G(), I = tier - 1; root.add(body);
  const legs = [-1, 1].map(sx => wLeg(body, sx * [1.12, 1.25, 1.35, 1.35][I], 4.3, [1.02, 1.14, 1.24, 1.26][I]));
  // hips: dark girdle, belt with a buckle, plates hanging in front and at the sides
  P(body, vloft([{z: 3.7, w: 1.5, h: 1.2, n: 3}, {z: 4.25, w: 2.7, h: 1.7, n: 3.4}, {z: 4.95, w: 2.5, h: 1.6, n: 3.4}]), GR());
  P(body, vloft([{z: 4.62, w: 2.86, h: 1.84, n: 3.6}, {z: 4.94, w: 2.8, h: 1.8, n: 3.6}]), AU());
  P(body, mg('wcf', () => [at(vloft([{z: -1.5, w: .22, h: .12, n: 3}, {z: -1.0, w: .74, h: .2, n: 4}, {z: 0, w: .92, h: .24, n: 4}]), 0, 4.72, .98, -.1)]), M());
  P(body, mg('wcg', () => [at(vloft([{z: -.62, w: .1, h: .1, n: 3}, {z: -.3, w: .26, h: .14, n: 3}, {z: .02, w: .1, h: .1, n: 3}]), 0, 4.62, 1.13, -.1)]), GL());
  P(body, mg('wcs', () => [-1, 1].map(s => at(vloft([{z: -1.25, w: .2, h: .9, n: 4}, {z: -.5, w: .26, h: 1.35, n: 4}, {z: .1, w: .24, h: 1.2, n: 4}]), s * 1.5, 4.72, 0, 0, 0, s * .3))), M());
  const torso = G(); body.add(torso);
  P(torso, vloft([{z: 4.85, w: 2.0, h: 1.4, n: 3}, {z: 5.6, w: 2.3, h: 1.6, n: 3}]), D());
  // cuirass: narrow waist, very wide chest; two dark breast plates with a V of light between them
  P(torso, vloft([{z: 5.25, w: 2.2, h: 1.6, n: 3.4}, {z: 5.9, w: 2.9, h: 2.0, n: 3.6}, {z: 7.0, w: 4.0, h: 2.45, n: 3.6}, {z: 7.55, w: 3.9, h: 2.2, n: 3.4}, {z: 7.95, w: 2.6, h: 1.5, n: 3}]), M());
  P(torso, mg('wcb', () => [-1, 1].map(s => at(fin([[-.62, -.12 * s], [.52, -.2 * s], [.5, -1.42 * s], [.1, -1.5 * s], [-.5, -.72 * s]].map(([a, b]) => [a, b]), .22), 0, 7.0, 1.2, 0, Math.PI / 2, 0))), GR());
  P(torso, mg('wcv', () => [-1, 1].map(s => at(cap(.075, 1.05, 8), s * .52, 6.42, 1.08, -.24, 0, -s * .62))), AU());
  P(torso, mg('wcd', () => [at(cyl(.36, .36, .16, 6), 0, 7.02, 1.28, Math.PI / 2)]), AU());
  P(torso, mg('wce', () => [at(cyl(.25, .25, .16, 6), 0, 7.02, 1.32, Math.PI / 2)]), GL());
  // raised collar round the neck, open in front
  P(torso, mg('wcc', () => [at(new THREE.CylinderGeometry(1.2, .98, .95, 9, 1, true, Math.PI * .32, Math.PI * 1.36), 0, 8.2, -.1), at(new THREE.CylinderGeometry(1.08, .88, .95, 9, 1, true, Math.PI * .32, Math.PI * 1.36).scale(-1, 1, 1), 0, 8.2, -.1)]), GR());
  P(torso, mg('wcr', () => [at(new THREE.TorusGeometry(1.15, .075, 8, 9, Math.PI * 1.36).rotateZ(-Math.PI * 1.18).rotateX(Math.PI / 2), 0, 8.68, -.1)]), AU());
  // head: closed helmet, dark face, one slanted slit of light per eye, horns at the temples
  const head = vHelm(torso, 8.12, .3, 1.22);
  // shoulders: two layers of heavy plate with a gold edge; more spikes with every mark
  for (const sx of [-1, 1]) {
    const pg = G(); pg.position.set(sx * [2.3, 2.38, 2.45, 2.5][I], 7.35, 0); pg.rotation.z = sx * -.3; pg.scale.setScalar([1, 1.1, 1.2, 1.25][I]); torso.add(pg);
    P(pg, mg('wpa', () => [vloft([{z: -.5, w: 1.62, h: 2.0, n: 4}, {z: .1, w: 1.6, h: 1.96, n: 4}, {z: .5, w: 1.2, h: 1.5, n: 3.6}, {z: .72, w: .6, h: .8, n: 3}])]), M());
    P(pg, mg('wpe', () => [vloft([{z: -.6, w: 1.7, h: 2.08, n: 4}, {z: -.42, w: 1.72, h: 2.1, n: 4}])]), AU());
    P(pg, mg('wpl', () => [vloft([{z: -1.0, w: 1.2, h: 1.5, n: 4}, {z: -.5, w: 1.46, h: 1.8, n: 4}])]), GR());
    P(pg, mg('wps' + tier + sx, () => (tier === 1 ? [0] : tier === 2 ? [-.42, .42] : tier === 4 ? [-.75, .75] : [-.6, 0, .6]).map((z, i) => at(cyl(.001, .2, z || tier === 1 ? .85 : 1.15, 8), sx * (tier === 4 ? .62 : .22), tier === 4 ? .78 : .92, z, 0, 0, sx * -.32))), AU());
    P(torso, sph(.56), D(), sx * 2.15, 6.85, 0);
    P(torso, mg('wau' + sx, () => [at(vloft([{z: -.75, w: .72, h: .8, n: 3}, {z: 0, w: .94, h: 1.0, n: 3.4}, {z: .6, w: .8, h: .86, n: 3}]), sx * 2.42, 6.1, .02)]), GR());
    P(torso, sph(.47), D(), sx * 2.5, 5.3, .1);
  }
  // signature weapon: rail lance (its right arm, -x). A closed housing, two rails with a burning core, square clamps
  const lance = G(); lance.position.set(-2.5, 5.25, .1); torso.add(lance); const bl = [3.5, 4.4, 5.0, 5.1][I];
  P(lance, loft([{z: -1.15, w: .72, h: .8, n: 3.6}, {z: -.8, w: 1.2, h: 1.3, n: 3.8}, {z: 1.0, w: 1.16, h: 1.24, n: 3.8}, {z: 1.4, w: .84, h: .92, n: 3.6}]), M());
  P(lance, mg('wlh', () => [loft([{z: -.5, w: 1.26, h: 1.36, n: 3.8}, {z: -.22, w: 1.27, h: 1.36, n: 3.8}]), loft([{z: .62, w: 1.24, h: 1.33, n: 3.8}, {z: .86, w: 1.22, h: 1.31, n: 3.8}])]), GR());
  P(lance, mg('wlx' + bl, () => [-1, 1].map(s => at(loft([{z: 1.1, w: .2, h: .62, n: 4.4}, {z: bl, w: .2, h: .56, n: 4.4}, {z: bl + .45, w: .1, h: .24, n: 4}]), s * .27))), GR());
  P(lance, mg('wly' + bl, () => [at(barrel(.15, bl - 1.0), 0, 0, 1.2)]), GL());
  P(lance, mg('wlz' + bl, () => [0, .36, .72].map(f => { const z = 1.55 + f * (bl - 1.5); return loft([{z, w: .92, h: .74, n: 5}, {z: z + .24, w: .92, h: .74, n: 5}]); })), D());
  P(lance, mg('wlq', () => [at(fin([[0, .7], [.55, -.3], [.55, -.95], [0, -.8]], .16), 0, .62, 0)]), AU());
  const mzs = [muzzle(lance, 0, 0, bl + .55)];
  // left arm (+x): a power gauntlet; the building nozzle sits between the knuckles
  const claw = G(); claw.position.set(2.5, 5.25, .1); torso.add(claw);
  P(claw, loft([{z: -1.0, w: .7, h: .78, n: 3.6}, {z: -.65, w: 1.14, h: 1.22, n: 3.8}, {z: .75, w: 1.22, h: 1.3, n: 3.8}, {z: .95, w: 1.0, h: 1.06, n: 3.6}]), M());
  P(claw, mg('wgr', () => [loft([{z: .5, w: 1.3, h: 1.38, n: 3.8}, {z: .72, w: 1.3, h: 1.38, n: 3.8}])]), AU());
  P(claw, mg('wgf', () => [loft([{z: .9, w: .84, h: .88, n: 4}, {z: 1.35, w: 1.04, h: 1.0, n: 4}, {z: 1.85, w: 1.0, h: .94, n: 4}, {z: 2.02, w: .78, h: .72, n: 4}]), at(loft([{z: 0, w: .3, h: .4, n: 4}, {z: .62, w: .28, h: .36, n: 4}], 14), -.6, -.1, 1.15, 0, .12, 0)]), GR());
  P(claw, mg('wgk', () => [-1, 0, 1].map(i => at(loft([{z: 0, w: .24, h: .3, n: 4}, {z: .16, w: .2, h: .24, n: 4}], 12), i * .3, .2, 1.98))), AU());
  P(claw, mg('wgn', () => [at(cyl(.17, .2, .16, 14), 0, -.16, 2.05, Math.PI / 2)]), GL()); muzzle(claw, 0, -.16, 2.2).userData.nano = true;
  // back: engine block with two slanted exhausts and light slats
  P(torso, vloft([{z: 5.5, w: 2.0, h: .9, y: 1.1, n: 4}, {z: 6.2, w: 2.7, h: 1.3, y: 1.3, n: 4}, {z: 7.6, w: 2.8, h: 1.3, y: 1.3, n: 4}, {z: 8.0, w: 2.0, h: .9, y: 1.2, n: 4}]), GR());
  P(torso, mg('wbs', () => [0, 1, 2].map(i => at(loft([{z: -.05, w: 1.2 - i * .2, h: .13, n: 4}, {z: .05, w: 1.2 - i * .2, h: .13, n: 4}], 10), 0, 7.3 - i * .4, -1.95))), GL());
  P(torso, mg('wbx', () => [-1, 1].map(s => at(cyl(.3, .34, 1.3, 12), s * .95, 8.3, -1.5, -.35, 0, s * -.12))), D());
  P(torso, mg('wby', () => [-1, 1].map(s => at(cyl(.2, .2, .1, 12), s * 1.03, 8.89, -1.72, -.35, 0, s * -.12))), GL());
  if (tier === 2 || tier === 3) { // plasma pod on the left shoulder block
    const pod = G(); pod.position.set(tier === 2 ? 1.75 : 0, tier === 2 ? 9.35 : 10.1, tier === 2 ? -1.35 : -2.1); pod.scale.setScalar(tier === 2 ? 1.25 : 1.05); torso.add(pod);
    P(pod, tier === 2 ? cyl(.26, .4, 1.1, 12) : mg('wpq', () => [rod(V3(0, -.2, 0), V3(0, -2.35, .75), .34, 12)]), D(), 0, tier === 2 ? -.75 : 0, 0);
    P(pod, loft([{z: -1.0, w: .8, h: .7, n: 3.6}, {z: -.6, w: 1.2, h: 1.0, n: 3.8}, {z: .9, w: 1.1, h: .92, n: 3.8}, {z: 1.25, w: .7, h: .6, n: 3.4}]), M());
    P(pod, mg('wpt', () => [loft([{z: .3, w: 1.24, h: 1.05, n: 3.8}, {z: .52, w: 1.22, h: 1.03, n: 3.8}])]), AU());
    P(pod, barrel(.2, 1.7), GR(), 0, 0, 1.0); P(pod, mg('wpm', () => [at(barrel(.3, .5), 0, 0, 2.35)]), D()); P(pod, mg('wpg', () => [at(cyl(.17, .17, .08, 12), 0, 0, 2.86, Math.PI / 2)]), GL());
    mzs.push(muzzle(pod, 0, 0, 2.95));
  }
  if (tier > 1) {
    P(body, mg('wck', () => [-1, 0, 1].map(i => at(vloft([{z: -2.0 + Math.abs(i) * .4, w: .5, h: .14, n: 4}, {z: -.6, w: .9, h: .2, n: 4}, {z: .1, w: .84, h: .2, n: 4}]), i * .92, 4.75, -1.0 + Math.abs(i) * .12, .22, i * -.3))), M2()); // plate skirt behind
  }
  if (tier === 3) for (const sx of [-1, 1]) { // twin beam cannons over the shoulders
    const c = G(); c.position.set(sx * 2.15, 9.5, -1.5); c.scale.setScalar(1.2); torso.add(c); P(c, cyl(.28, .42, 1.2, 12), D(), 0, -.8, 0);
    P(c, loft([{z: -1.4, w: .7, h: .7, n: 3.6}, {z: -1.0, w: 1.05, h: 1.0, n: 3.8}, {z: .8, w: 1.0, h: .95, n: 3.8}, {z: 1.15, w: .66, h: .62, n: 3.4}]), M());
    P(c, mg('wc3', () => [-1, 1].map(s => at(loft([{z: .9, w: .14, h: .42, n: 4.4}, {z: 4.0, w: .14, h: .36, n: 4.4}, {z: 4.3, w: .08, h: .16, n: 4}]), s * .2))), GR()); P(c, mg('wc4', () => [at(barrel(.11, 2.9), 0, 0, 1.0)]), GL()); P(c, mg('wc5', () => [1.5, 3.1].map(z => loft([{z, w: .66, h: .52, n: 5}, {z: z + .2, w: .66, h: .52, n: 5}]))), D());
    mzs.push(muzzle(c, 0, 0, 4.4));
  }
  g.userData = {parts: {torso, claw, head}, muzzle: mzs[0], muzzles: mzs, turret: torso, barrel: lance, anim: (t, w = 1) => {
    torso.rotation.y = Math.sin(t * .9) * .1; head.rotation.y = Math.sin(t * .7) * .12; gait(body, legs, t, 2.3, .3, w, false, torso); lance.rotation.x = Math.sin(t * .8) * .05; claw.rotation.x = Math.sin(t * 1.2) * .06;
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
  const legs = [.75, 2.35, -.75, -2.35].map(a => spiderLeg(body, a, .8, hb, .7, .85, .72, M(), .6));
  P(body, loft([{z: -1.0, w: 1.0, h: .7, y: hb, tt: .3}, {z: -.6, w: 1.9, h: 1.1, y: hb, tt: .35, n: 2.6}, {z: .8, w: 1.8, h: 1.0, y: hb, tt: .4, n: 2.6}, {z: 1.4, w: .8, h: .5, y: hb - .05}]), M());
  P(body, gc('vba', () => abdomen(1)), GR(), 0, hb + .2, -.75);
  P(body, gc('vbag', () => loft([{z: -1.95, w: .5, h: .4, y: .12}, {z: -1.4, w: 1.45, h: 1.1, y: .05}, {z: 0, w: 1.6, h: 1.15}])), GL(), 0, hb + .2, -.75);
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

// six-legged siege walker with a dorsal beam cannon
export function titan() {
  const g = G(), body = G(); g.add(body);
  const hb = 7.5;
  const legs = [.85, 1.57, 2.2, -.85, -1.57, -2.2].map((a, i) => { const l = spiderLeg(body, a, 3.2, hb, 2.3, 3.4, 2.8, M(), .24); l.hip.position.set(Math.sign(a) * 3.3, hb, [3.0, 0, -3.0][i % 3]); return l; }); // hips in two rows: the knees stay clear of the tail and below the gun
  P(body, loft([{z: -5.5, w: 4, h: 3, y: hb, tt: .3}, {z: -4.2, w: 7.2, h: 4.4, y: hb + .2, tt: .35, n: 2.5}, {z: 2.8, w: 7.0, h: 4.2, y: hb + .2, tt: .4, n: 2.5}, {z: 5.2, w: 4.6, h: 2.6, y: hb, tt: .4}, {z: 6.4, w: 1.4, h: .8, y: hb - .3}]), M());
  P(body, gc('vta', () => abdomen(3.5)), GR(), 0, hb + .1, -5.1).scale.x = .84;
  P(body, gc('vtag', () => loft([{z: -1.95, w: .5, h: .4, y: .12}, {z: -1.4, w: 1.45, h: 1.1, y: .05}, {z: 0, w: 1.6, h: 1.15}]).scale(2.94, 3.5, 3.5)), GL(), 0, hb + .1, -5.1);
  P(body, merged('vtsp', () => [0, 1, 2].map(i => at(fin([[0, .5], [1.3 - i * .25, -.5], [1.3 - i * .25, -1.0], [0, -.6]], .22), 0, hb + 2.65 - i * .3, -6.3 - i * 1.75))), AU());
  P(body, loft([{z: 3.4, w: 3.6, h: .7, y: hb + .9, n: 3}, {z: 5.4, w: 2.6, h: .5, y: hb + .4, n: 3}]), CAN());
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) P(body, cap(.1, 1.4), GL(), sx * 3.55, hb + .4, -2.5 + i * 1.3, Math.PI / 2);
    seg(body, V3(sx * 1.5, hb - .6, 5.6), V3(sx * .6, hb - 1.8, 7.6), .7, .6, AU(), .3);
  }
  P(body, gc('vtpd', () => lathe([[0, 0], [2.3, 0], [1.9, .9], [1.75, 2.0], [0, 2.0]], 26)), D(), 0, hb + 1.9, 1.2);
  const T = vTurret(body, {w: 4.4, l: 5.6, h: 1.9, y: hb + 3.8, z: 1.2, kind: 'plasma', blen: 7.5, cal: .48, rings: 3, mat: GR(), fin: false});
  const mzs = [...T.mzs], sec = [];
  for (const sx of [-1, 1]) {
    const s = vTurret(body, {w: 1.6, l: 2.0, h: .8, y: hb + 2.4, z: -2.8, kind: 'rail', blen: 2.0, cal: .1, mat: M(), fin: false});
    s.tur.position.x = sx * 2.1; P(body, cyl(.7, .9, .7, 16), D(), sx * 2.1, hb + 2.1, -2.8); sec.push(s.tur); mzs.push(...s.mzs);
  }
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T.tur, barrel: T.bar, anim: (t, w = 1) => {
    spiderWalk(legs, t, 1.6, w); body.position.y = Math.sin(t * 3.2) * .12 * w;
    T.tur.rotation.y = Math.sin(t * .35) * .4; sec.forEach((s, i) => { s.rotation.y = Math.sin(t * .9 + i * 2) * .7; });
  }};
  return g;
}

// =================== VEHICLES (hover) ===================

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
  P(bar, cyl(.55, .55, 3.6, 20), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  P(bar, loft([{z: -3.4, w: 1.6, h: 1.4, tt: .3, n: 2.6}, {z: 1.6, w: 1.7, h: 1.5, tt: .3, n: 2.6}, {z: 2.2, w: 1.2, h: 1.0}]), GR());
  for (const s of [-1, 1]) P(bar, loft([{z: 1.0, w: .26, h: 1.0, n: 4}, {z: 16, w: .26, h: .9, n: 4}, {z: 16.8, w: .12, h: .4, n: 4}]), D(), s * .36, 0, 0);
  P(bar, cap(.12, 14.4), GL(), 0, 0, 8.6, Math.PI / 2);
  for (let i = 0; i < 7; i++) P(bar, tor(.62, .1, 18), i % 2 ? AU() : GL(), 0, 0, 2.6 + i * 2.0).scale.set(1, 1.15, 1);
  for (const sx of [-1, 1]) P(bar, fin([[0, .4], [1.2, -.6], [1.2, -1.0], [0, -.8]], .12), AU(), sx * .4, .6, 15.4, 0, 0, sx * -.6);
  g.userData = {muzzle: muzzle(bar, 0, 0, 17.2), turret: tur, barrel: bar, anim: t => { hoverAnim(h.b, 1.1)(t); tur.rotation.y = Math.sin(t * .25) * .2; bar.rotation.x = -.3 + Math.sin(t * .45) * .05; }};
  return g;
}
