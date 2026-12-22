// Aegis Union land units, round 3: engineers, hover and amphibious armour, radar/jammer and the Apex (T4) giants.
// Owned by the land-units agent. All designs are original to Steel Horizon.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {vloft, V3, muzzle, gc, at, merged, rod, hazard, limb, plate, halfDome, arcBand, wheelGeo, hubGeo, trackGeo, walkLegs,
  aLeg, aTracks, aHull, aTurret, aWheels, M, L, D, ME, TR, M2, GL, HL, TL, AMB} from './land_a.js';

const GLS = () => glass(0x9fd8ff);
const both = f => [-1, 1].flatMap(f);

// ---------- building blocks ----------
// Gun house with n barrels side by side (few parts, lots of merged detail). Returns {tur, bar, mzs}; muzzles leave each bore.
export function gunHouse(par, o) {
  const {w, l, h, x = 0, y = 0, z = 0, ry = 0, n = 2, gap = .5, cal = .2, blen = 5, pitch = 0, mat = M(), roof = L(), ears = true, glowRing = false} = o;
  const k = [w, l, h, n, gap, cal, blen, glowRing].join();
  const tur = G(); tur.position.set(x, y, z); tur.rotation.y = ry; par.add(tur);
  const bx = [...Array(n)].map((_, i) => (i - (n - 1) / 2) * gap), mw = gap * (n - 1) + cal * 5;
  P(tur, gc('ghr' + k, () => cyl(w * .43, w * .47, h * .24, 28)), D(), 0, h * .02);
  P(tur, gc('ghs' + k, () => loft([
    {z: -l * .56, w: w * .62, h: h * .55, y: h * .56, n: 3.2}, {z: -l * .48, w: w * .94, h: h * .88, y: h * .54, n: 3.4, tt: .1},
    {z: l * .1, w, h, y: h * .52, n: 3.4, tt: .16}, {z: l * .36, w: w * .9, h: h * .86, y: h * .48, n: 3.2, tt: .26}, {z: l * .48, w: Math.max(w * .62, mw * .9), h: h * .56, y: h * .44, n: 3}])), mat);
  P(tur, gc('ghf' + k, () => loft([{z: -l * .4, w: w * .62, h: h * .1, y: h * 1.02, n: 6}, {z: l * .1, w: w * .68, h: h * .1, y: h * 1.02, n: 6}, {z: l * .2, w: w * .6, h: h * .06, y: h * .98, n: 6}])), roof);
  P(tur, merged('ghd' + k, () => [
    at(loft([{z: -l * .72, w: w * .6, h: h * .44, y: h * .55, n: 5}, {z: -l * .5, w: w * .68, h: h * .52, y: h * .55, n: 5}])),
    at(lathe([[0, 0], [w * .1, 0], [w * .09, h * .1], [0, h * .13]], 14), -w * .18, h * 1.05, -l * .22), at(lathe([[0, 0], [w * .1, 0], [w * .09, h * .1], [0, h * .13]], 14), w * .18, h * 1.05, -l * .22),
    at(loft([{z: l * .4, w: mw, h: h * .6, y: h * .46, n: 3}, {z: l * .54, w: mw * .96, h: h * .52, y: h * .46, n: 3}, {z: l * .58, w: mw * .8, h: h * .36, y: h * .46, n: 3}]))]), D());
  if (ears) P(tur, merged('ghe' + k, () => both(s => [at(loft([{z: -h * .24, w: w * .13, h: h * .22, n: 4}, {z: h * .24, w: w * .13, h: h * .22, n: 4}]), s * w * .5, h * .72, -l * .04)])), roof);
  const bar = G(); bar.position.set(0, h * .46, l * .5); bar.rotation.x = -pitch; tur.add(bar);
  P(bar, merged('ghb' + k, () => bx.flatMap(q => [at(barrel(cal, blen), q), at(barrel(cal * 1.3, blen * .3), q)])), ME());
  P(bar, merged('ghm' + k, () => bx.flatMap(q => [at(barrel(cal * 1.55, blen * .1), q, 0, blen * .3), at(barrel(cal * 1.5, blen * .09), q, 0, blen * .92)])), D());
  if (glowRing) P(bar, merged('ghg' + k, () => bx.flatMap(q => [.5, .62, .74].map(f => at(tor(cal * 1.35, cal * .26, 16), q, 0, blen * f)))), GL());
  return {tur, bar, mzs: bx.map(q => muzzle(bar, q, 0, blen * 1.02))};
}
// Missile cell block: box with visible round heads on its +z face
export function cellBox(par, cx, cy, s, x, y, z, rx = 0, ry = 0, mat = M(), depth = 2) {
  const b = G(); b.position.set(x, y, z); b.rotation.order = 'YXZ'; b.rotation.set(rx, ry, 0); par.add(b);
  const W = cx * s + s * .5, H = cy * s + s * .5, k = [cx, cy, s, depth].join(), pos = f => { const r = []; for (let i = 0; i < cx; i++) for (let j = 0; j < cy; j++) r.push(f((i - (cx - 1) / 2) * s, (j - (cy - 1) / 2) * s)); return r; };
  P(b, gc('cb' + k, () => loft([{z: -depth, w: W * .84, h: H * .84, n: 5}, {z: -depth * .85, w: W, h: H, n: 5}, {z: -.06, w: W, h: H, n: 5}, {z: 0, w: W * .95, h: H * .95, n: 5}])), mat);
  P(b, merged('cc' + k, () => pos((u, v) => at(cyl(s * .42, s * .42, .08, 14), u, v, .02, Math.PI / 2))), D());
  P(b, merged('ct' + k, () => pos((u, v) => at(cyl(.001, s * .27, s * .5, 10), u, v, s * .2, Math.PI / 2))), L());
  return muzzle(b, 0, 0, s * .7);
}
// Twin light AA mount
export function aaMount(par, s, x, y, z, ry = 0) {
  const t = G(); t.position.set(x, y, z); t.rotation.y = ry; t.scale.setScalar(s); par.add(t);
  P(t, merged('aab', () => [at(cyl(.62, .72, .3, 18), 0, .1), at(loft([{z: -.55, w: .7, h: .5, n: 3.4}, {z: .4, w: .7, h: .56, n: 3.4}]), 0, .52)]), D());
  P(t, merged('aas', () => both(q => [at(loft([{z: -.45, w: .2, h: .8, n: 4}, {z: .5, w: .2, h: .6, n: 4}]), q * .52, .55)])), L());
  P(t, merged('aag', () => both(q => [at(barrel(.075, 2, 10), q * .2, .6, .2, -.45), at(barrel(.12, .3, 10), q * .2, .6 + 1.68 * Math.sin(.45), .2 + 1.68 * Math.cos(.45), -.45)])), ME());
  return {t, mz: muzzle(t, 0, .6 + 2.05 * Math.sin(.45), .2 + 2.05 * Math.cos(.45))};
}
// Rear ducted propeller: ring on a pylon, spinning blades. Returns the rotor
function ductFan(par, r, x, y, z) {
  const f = G(); f.position.set(x, y, z); par.add(f);
  P(f, gc('dfr' + r, () => lathe([[r * .94, -r * .3], [r * 1.12, -r * .32], [r * 1.2, 0], [r * 1.1, r * .34], [r * .96, r * .36], [r * .94, -r * .3]], 30).rotateX(Math.PI / 2)), M());
  P(f, merged('dfs' + r, () => [at(cyl(r * .07, r * .07, r * 2, 8), 0, 0, r * .2), at(cyl(r * .07, r * .07, r * 2, 8), 0, 0, r * .2, 0, 0, Math.PI / 2), at(sph(r * .22, 14, 10), 0, 0, r * .12, 0, 0, 0, 1, 1, 1.5)]), D());
  const rot = G(); rot.position.z = -r * .08; f.add(rot);
  P(rot, merged('dfb' + r, () => [0, 1, 2, 3].map(i => at(at(wing([[-r * .1, r * .1], [r * .1, r * .1], [r * .17, r * .88], [-r * .1, r * .88]], r * .06), 0, 0, 0, Math.PI / 2), 0, 0, 0, 0, 0, i * Math.PI / 2))), L());
  return rot;
}
// n points spaced evenly along a rounded-rectangle rim (superellipse, exponent 4)
function rim(a, b, n) {
  const pts = [], d = [0], out = [], S = 720;
  for (let i = 0; i <= S; i++) { const t = i / S * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); pts.push([Math.sign(c) * Math.abs(c) ** .5 * a, Math.sign(s) * Math.abs(s) ** .5 * b]); if (i) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
  for (let i = 0, j = 0; i < n; i++) { while (d[j] < (i + .5) / n * d[S]) j++; out.push(pts[j]); }
  return out;
}
// Air-cushion skirt + deck standing on the ground. W/len: deck size. Returns deck height
function cushion(par, W, len, h, mat = M()) {
  const k = [W, len, h].join(), a = W / 2 + h * .26, b = len / 2 + h * .26, N = 34;
  P(par, gc('cs' + k, () => vloft([{z: .02, w: W * .97, h: len * .97, n: 4}, {z: h * .3, w: W + h * .5, h: len + h * .5, n: 4}, {z: h * .72, w: W + h * .42, h: len + h * .42, n: 4}, {z: h, w: W * .98, h: len * .98, n: 4}])), TR());
  P(par, merged('cr' + k, () => rim(a, b, N).map(([x, z]) => at(cap(h * .07, h * .5, 8), x, h * .48, z))), D());
  P(par, gc('cd' + k, () => vloft([{z: h * .9, w: W * 1.02, h: len * 1.02, n: 4}, {z: h * 1.05, w: W * 1.07, h: len * 1.05, n: 4}, {z: h * 1.3, w: W * 1.05, h: len * 1.04, n: 4}, {z: h * 1.45, w: W * .96, h: len * .97, n: 4}])), mat);
  return h * 1.45;
}
export const headlights = (par, W, y, z) => { P(par, merged(`hl${W},${y},${z}`, () => both(s => [at(cyl(.2, .2, .18, 14), s * W, y, z, Math.PI / 2)])), D()); P(par, merged(`hm${W},${y},${z}`, () => both(s => [at(sph(.15, 12, 8), s * W, y, z + .08)])), HL()); };
// Articulated nano arm: turntable, boom, forearm, emitter. Returns groups and the glowing tip
export function nanoArm(par, s, x, y, z, up, bend, l1 = 2.4, l2 = 1.6, mat = M()) {
  const arm = G(); arm.position.set(x, y, z); arm.scale.setScalar(s); par.add(arm);
  P(arm, gc('nab', () => lathe([[0, 0], [.52, 0], [.52, .18], [.4, .34], [0, .36]], 20)), D());
  P(arm, merged('nay', () => both(q => [at(loft([{z: -.25, w: .12, h: .6, n: 4}, {z: .25, w: .12, h: .6, n: 4}]), q * .3, .55)])), L());
  const b1 = G(); b1.position.y = .62; b1.rotation.x = up; arm.add(b1);
  P(b1, merged('na1' + l1, () => [at(loft([{z: -.3, w: .4, h: .44, n: 4}, {z: l1 * .3, w: .42, h: .56, n: 4}, {z: l1, w: .3, h: .34, n: 4}]))]), mat);
  P(b1, merged('nah' + l1, () => [at(barrel(.09, l1 * .45, 10), 0, -.34, 0), at(barrel(.055, l1 * .8, 8), 0, -.34, 0), at(sph(.28, 14, 10), 0, 0, l1)]), ME());
  const b2 = G(); b2.position.z = l1; b2.rotation.x = bend; b1.add(b2);
  P(b2, gc('na2' + l2, () => loft([{z: 0, w: .28, h: .34, n: 4}, {z: l2, w: .22, h: .26, n: 4}])), L());
  P(b2, merged('nae' + l2, () => [at(cyl(.32, .13, .5, 16), 0, 0, l2 + .15, Math.PI / 2), ...[0, 1, 2].map(i => at(rod(V3(0, .3, .3), V3(0, .16, .85), .05, 8), 0, 0, l2, 0, 0, i * 2.094))]), D());
  const tip = P(b2, gc('nat', () => sph(.2, 14, 10)), GL(), 0, 0, l2 + .5);
  return {arm, b1, b2, tip, mz: muzzle(b2, 0, 0, l2 + .8)};
}
// rack of tools (cutter disc, drill, wrench) hanging on a rail along z
function toolRack(par, x, y, z, side) {
  const r = G(); r.position.set(x, y, z); r.rotation.y = side > 0 ? 0 : Math.PI; par.add(r);
  P(r, merged('trk', () => [at(loft([{z: -.9, w: .1, h: .14, n: 5}, {z: .9, w: .1, h: .14, n: 5}])), at(cyl(.04, .1, .6, 10), .1, -.38, 0), at(cyl(.07, .07, .3, 8), .1, -.15, .55), at(cyl(.05, .05, .5, 8), .1, -.3, -.55)]), D());
  P(r, merged('trl', () => [at(cyl(.3, .3, .07, 18), .12, -.45, .55, 0, 0, Math.PI / 2), at(tor(.14, .05, 14), .12, -.68, -.55, 0, Math.PI / 2), at(cyl(.001, .1, .34, 10), .1, -.84, 0, Math.PI)]), ME());
}

// =================== ENGINEERS ===================
export function adv_builder_bot() {
  const g = G(), body = G(); g.add(body);
  const legs = [-1, 1].map(sx => aLeg(body, sx * 1.05, 2.7, 1.05, {thigh: L(), shin: M(), pad: toon(0xf2b632), toe: L()}));
  P(body, vloft([{z: 2.35, w: 1.7, h: 1.2, n: 3}, {z: 2.8, w: 2.3, h: 1.45, n: 3}, {z: 3.1, w: 1.8, h: 1.2, n: 3}]), D());
  const T = G(); body.add(T);
  P(T, vloft([{z: 3.0, w: 1.8, h: 1.4, n: 3}, {z: 3.4, w: 2.7, h: 1.95, n: 3.4}, {z: 4.9, w: 2.9, h: 2.0, n: 3.4}, {z: 5.35, w: 2.1, h: 1.4, n: 3.2}]), L());
  hazard(T, 1.9, .42, 0, 3.72, 1.0);
  P(T, vloft([{z: 4.15, w: 1.5, h: .5, y: -.78, n: 3.4}, {z: 5.0, w: 1.4, h: .5, y: -.72, n: 3.4}]), D());
  P(T, vloft([{z: 4.27, w: 1.24, h: .5, y: -.84, n: 3.4}, {z: 4.88, w: 1.16, h: .5, y: -.79, n: 3.4}]), GLS());
  P(T, merged('abhl', () => both(s => [at(cyl(.17, .2, .22, 14), s * 1.02, 4.75, .98, Math.PI / 2)])), D());
  P(T, merged('abhm', () => both(s => [at(sph(.14, 12, 8), s * 1.02, 4.75, 1.08)])), HL());
  // back: twin nano tanks between yokes, exhaust and beacon
  P(T, vloft([{z: 3.3, w: 2.0, h: .8, y: 1.15, n: 4}, {z: 5.0, w: 2.0, h: .8, y: 1.15, n: 4}]), D());
  P(T, merged('abtk', () => both(s => [at(cap(.38, 1.2, 16), s * .58, 4.15, -1.62)])), M());
  P(T, merged('abtr', () => both(s => [at(tor(.4, .05, 18), s * .58, 3.8, -1.62, Math.PI / 2), at(tor(.4, .05, 18), s * .58, 4.5, -1.62, Math.PI / 2)])), GL());
  P(T, cyl(.16, .16, .22, 12), AMB(), 0, 5.5, -.35);
  toolRack(T, 1.5, 4.0, -.1, 1);
  // big nano arm on its right shoulder, lighter crane hook on its left
  const N = nanoArm(T, 1, -1.05, 5.15, -.1, -.95, 1.75);
  const c = G(); c.position.set(1.05, 5.15, -.2); c.rotation.y = -.12; T.add(c);
  P(c, gc('nab', () => lathe([[0, 0], [.52, 0], [.52, .18], [.4, .34], [0, .36]], 20)), D());
  P(c, merged('abcr', () => [rod(V3(-.2, .3, 0), V3(-.12, 2.0, 1.7), .1), rod(V3(.2, .3, 0), V3(.12, 2.0, 1.7), .1), rod(V3(-.17, .75, .45), V3(.17, .75, .45), .05), rod(V3(-.15, 1.2, .9), V3(.15, 1.2, .9), .05), rod(V3(-.13, 1.65, 1.35), V3(.13, 1.65, 1.35), .05)]), toon(0xf2b632));
  P(c, merged('abck', () => [at(cyl(.2, .2, .34, 14), 0, 2.02, 1.72, 0, 0, Math.PI / 2), at(cyl(.025, .025, 1.1, 6), 0, 1.45, 1.9), at(tor(.14, .045, 14), 0, .8, 1.9)]), D());
  // left hand: gripper
  const h = G(); h.position.set(1.55, 4.3, .3); T.add(h);
  P(T, merged('absh', () => both(s => [at(sph(.42, 16, 12), s * 1.5, 4.55, .1)])), ME());
  P(h, merged('abgr', () => [rod(V3(0, .1, -.1), V3(.15, -.75, .35), .2), rod(V3(.15, -.75, .35), V3(.1, -.95, 1.2), .17)]), M());
  P(h, merged('abgf', () => both(s => [rod(V3(.1, -.95, 1.3), V3(.1 + s * .24, -.9, 1.6), .075, 8), rod(V3(.1 + s * .24, -.9, 1.6), V3(.1 + s * .1, -.95, 1.95), .065, 8)])), D());
  // right hand: welding torch
  const w = G(); w.position.set(-1.55, 4.3, .3); T.add(w);
  P(w, merged('abwl', () => [rod(V3(0, .1, -.1), V3(-.12, -.75, .3), .2), rod(V3(-.12, -.75, .3), V3(-.08, -.95, 1.0), .18)]), M());
  P(w, at(barrel(.09, .8, 10), -.08, -.95, 1.1), D()); P(w, sph(.09, 10, 8), GL(), -.08, -.95, 1.95);
  g.userData = {muzzle: N.mz, turret: T, barrel: N.b1, nano: N.tip, anim: (t, wk = 1) => {
    body.position.y = walkLegs(legs, t, 2.8, .3, wk);
    N.arm.rotation.y = Math.sin(t * .8) * .4; N.b1.rotation.x = -.95 + Math.sin(t * 1.3) * .12; N.b2.rotation.x = 1.75 + Math.sin(t * 1.7) * .15; N.tip.scale.setScalar(1 + Math.sin(t * 9) * .2);
    c.rotation.y = -.12 + Math.sin(t * .5) * .15; h.rotation.x = Math.sin(t * 2.8) * .12 * wk; w.rotation.x = -h.rotation.x;
  }};
  return g;
}

export function adv_builder_vehicle() {
  const g = G(), h = aHull(g, {len: 9, W: 4.6, H: 1.1, rad: .62, n: 6, tw: 1.1, mat: L()});
  // dozer blade on push arms
  P(g, merged('avb', () => both(s => [rod(V3(s * 1.7, .95, 3.4), V3(s * 1.7, .75, 5.2), .14)])), ME());
  P(g, gc('avbl', () => loft([{z: -2.5, w: .2, h: 1.15, n: 4}, {z: 2.5, w: .2, h: 1.15, n: 4}]).rotateY(Math.PI / 2)), D(), 0, .74, 5.32, -.12);
  hazard(g, 4.6, .5, 0, .95, 5.42, 0, -.12);
  // cab, offset to the left front
  P(g, loft([{z: 1.5, w: 1.9, h: 1.5, y: h.top + .7, n: 3.6}, {z: 2.9, w: 1.9, h: 1.5, y: h.top + .7, n: 3.6, tt: .1}, {z: 3.4, w: 1.8, h: .7, y: h.top + .32, n: 3.6}]), M(), 1.1);
  P(g, loft([{z: 2.2, w: 1.94, h: .62, y: h.top + 1.0, n: 4}, {z: 2.96, w: 1.94, h: .62, y: h.top + 1.0, n: 4, tt: .1}, {z: 3.2, w: 1.84, h: .4, y: h.top + .84, n: 4}]), GLS(), 1.1);
  P(g, cyl(.14, .14, .2, 12), AMB(), 1.1, h.top + 1.52, 1.9);
  // main crane: turntable, counterweight, boom
  const T = G(); T.position.set(0, h.top, -1.5); g.add(T);
  P(T, cyl(1.35, 1.5, .4, 26), D(), 0, .18);
  P(T, loft([{z: -1.9, w: 1.9, h: 1.1, y: 1.0, n: 4}, {z: -1.6, w: 2.2, h: 1.4, y: 1.05, n: 4}, {z: .7, w: 2.1, h: 1.3, y: 1.0, n: 4}, {z: 1.0, w: 1.8, h: .9, y: .9, n: 4}]), M());
  hazard(T, 1.7, .5, 0, 1.0, -1.95, Math.PI);
  const N = nanoArm(T, 1.45, 0, 1.55, .1, -.82, 1.5, 2.9, 1.8, toon(0xf2b632));
  // second, smaller nano arm on the right front deck
  const S = nanoArm(g, .85, -1.25, h.top, 2.3, -1.0, 1.7, 1.9, 1.3);
  // material drums, tool racks, stowage, jib struts
  P(g, merged('avd', () => both(s => [0, 1].map(i => at(cap(.36, .8, 16), s * 1.75, h.top + .42, -3.4 + i * .05 + i * 1.4, Math.PI / 2)))), M());
  P(g, merged('avdr', () => both(s => [0, 1].flatMap(i => [-.3, .3].map(q => at(tor(.38, .045, 16), s * 1.75, h.top + .42, -3.4 + i * 1.45 + q))))), GL());
  for (const s of [-1, 1]) toolRack(g, s * 2.42, h.top - .12, .6, s);
  const wob = [N, S];
  g.userData = {muzzle: N.mz, muzzles: [N.mz, S.mz], turret: T, barrel: N.b1, nano: N.tip, anim: t => {
    T.rotation.y = Math.sin(t * .5) * .5; N.b1.rotation.x = -.82 + Math.sin(t * .9) * .12; S.arm.rotation.y = Math.sin(t * .8 + 1) * .6; S.b1.rotation.x = -1 + Math.sin(t * 1.4) * .15;
    for (const n of wob) n.tip.scale.setScalar(1 + Math.sin(t * 9) * .2);
  }};
  return g;
}

// =================== HOVER ARMOUR (air cushion) ===================
export function hover_tank() {
  const g = G(), b = G(); g.add(b);
  const top = cushion(b, 4.2, 8.0, .9);
  P(b, loft([{z: -3.6, w: 2.8, h: .9, y: top + .2, n: 3.4}, {z: -1.0, w: 3.2, h: 1.0, y: top + .22, n: 3.4}, {z: 2.0, w: 3.1, h: .9, y: top + .12, n: 3.4}, {z: 3.7, w: 2.4, h: .3, y: top - .06, n: 3.4}]), M());
  P(b, merged('htp', () => both(s => [at(loft([{z: -3.0, w: .5, h: .3, n: 4}, {z: 2.4, w: .5, h: .3, n: 4}, {z: 3.0, w: .3, h: .12, n: 4}]), s * 1.86, top + .02)])), L());
  P(b, merged('htv', () => both(s => [0, 1, 2].map(i => at(loft([{z: -.16, w: .8, h: .1, n: 5}, {z: .16, w: .8, h: .1, n: 5}]), s * .8, top + .7, -2.2 - i * .42)))), D());
  headlights(b, 1.15, top + .22, 3.25);
  const F = both(s => [ductFan(b, .82, s * 1.0, top + 1.25, -3.75)]);
  P(b, merged('htr', () => both(s => [at(fin([[-.6, 0], [.6, 0], [.6, -.45], [-.6, -.45]], .1), s * 1.0, top + 1.25, -4.12)])), D());
  P(b, merged('htg', () => both(s => [at(cap(.06, 1.2), s * 2.3, 1.05, 0, Math.PI / 2)])), GL());
  const T = aTurret(b, {w: 2.5, l: 2.9, h: .95, y: top + .66, z: .1, cal: .17, blen: 4.3, bustle: false});
  g.userData = {muzzle: T.mzs[0], turret: T.tur, barrel: T.bar, anim: t => {
    b.position.y = .05 + Math.sin(t * 2.2) * .04; b.rotation.z = Math.sin(t * 1.4) * .012; b.rotation.x = Math.sin(t * 1.8) * .008;
    for (const f of F) f.rotation.z = t * 16; T.tur.rotation.y = Math.sin(t * .7) * .4;
  }};
  return g;
}

export function heavy_hover_tank() {
  const g = G(), b = G(); g.add(b);
  const top = cushion(b, 7.6, 13, 1.35);
  P(b, loft([{z: -5.6, w: 4.6, h: 1.4, y: top + .35, n: 3.4}, {z: -2, w: 5.0, h: 1.6, y: top + .4, n: 3.4}, {z: 3.0, w: 4.8, h: 1.4, y: top + .25, n: 3.4}, {z: 5.8, w: 3.6, h: .5, y: top, n: 3.4}]), M());
  // four lift-fan wells in the corners
  const wells = [[-2.95, 3.9], [2.95, 3.9], [-2.95, -3.2], [2.95, -3.2]], rot = [];
  P(b, merged('hhw', () => wells.map(([x, z]) => at(lathe([[.86, 0], [1.12, 0], [1.12, .3], [1.0, .42], [.86, .36], [.86, 0]], 26), x, top - .08, z))), L());
  P(b, merged('hhb', () => wells.map(([x, z]) => at(cyl(.9, .9, .06, 24), x, top + .03, z))), D());
  for (const [x, z] of wells) { const r = G(); r.position.set(x, top + .16, z); b.add(r); rot.push(r); P(r, merged('hhf', () => [at(sph(.2, 12, 8)), ...[0, 1, 2, 3, 4].map(i => at(wing([[-.1, .1], [.1, .1], [.17, .8], [-.05, .8]], .05), 0, 0, 0, 0, i * 1.2566, 0))]), ME()); }
  P(b, merged('hhs', () => both(s => [at(loft([{z: -1.7, w: .5, h: .7, n: 4}, {z: 2.4, w: .5, h: .7, n: 4}]), s * 3.45, top + .1, 0)])), L());
  P(b, merged('hhg', () => both(s => [-.8, .8].map(z => at(cap(.09, 1.0), s * 3.72, top + .12, z + .35, Math.PI / 2)))), GL());
  headlights(b, 1.5, top + .35, 5.35);
  const F = [-1.55, 1.55].map(x => ductFan(b, 1.25, x, top + 1.75, -5.7));
  P(b, merged('hhr', () => both(s => [at(fin([[-.95, 0], [.95, 0], [.95, -.6], [-.95, -.6]], .14), s * 1.55, top + 1.75, -6.3)])), D());
  P(b, cyl(.05, .07, 3.2, 8), D(), 0, top + 2.5, -4.4);
  const T = gunHouse(b, {w: 4.0, l: 4.6, h: 1.55, y: top + 1.12, z: -.6, n: 2, gap: .95, cal: .27, blen: 6.6, glowRing: true});
  const m1 = cellBox(T.tur, 2, 2, .42, 2.35, 1.0, .6, -.12, 0, L(), 1.8), m2 = cellBox(T.tur, 2, 2, .42, -2.35, 1.0, .6, -.12, 0, L(), 1.8);
  const A = aaMount(T.tur, .8, -.95, 1.62, -1.0);
  g.userData = {muzzle: T.mzs[0], muzzles: [...T.mzs, m1, m2, A.mz], turret: T.tur, turrets: [A.t], barrel: T.bar, anim: t => {
    b.position.y = .06 + Math.sin(t * 1.6) * .05; b.rotation.z = Math.sin(t * 1.1) * .01;
    for (const r of rot) r.rotation.y = t * 14; for (const f of F) f.rotation.z = t * 13; T.tur.rotation.y = Math.sin(t * .45) * .35; A.t.rotation.y = Math.sin(t * .9) * 1.2;
  }};
  return g;
}

// =================== AMPHIBIOUS ARMOUR (sealed, drives on the sea floor) ===================
// Torpedo tube bank: n tubes in a column pointing +z. Returns muzzle
export function tubes(par, n, r, len, x, y, z, vert = true) {
  const b = G(); b.position.set(x, y, z); par.add(b); const k = [n, r, len, vert].join(), q = f => [...Array(n)].map((_, i) => { const u = (i - (n - 1) / 2) * r * 2.5; return vert ? f(0, u) : f(u, 0); });
  P(b, merged('tb' + k, () => q((u, v) => at(lathe([[r * .82, 0], [r * 1.12, 0], [r * 1.12, len * .86], [r * 1.22, len * .88], [r * 1.22, len], [r * .82, len], [r * .82, 0]], 18), u, v, 0, Math.PI / 2))), D());
  P(b, merged('tt' + k, () => q((u, v) => at(cap(r * .7, len * .7, 12), u, v, len * .5, Math.PI / 2))), L());
  return muzzle(b, 0, 0, len + .3);
}
export function snorkel(par, h, r, x, y, z) {
  P(par, merged(`sn${h},${r}`, () => [at(cyl(r, r * 1.15, h, 14), 0, h / 2), at(tor(r * 1.2, r * .3, 16), 0, h * .35, 0, Math.PI / 2), at(tor(r * 1.2, r * .3, 16), 0, h * .7, 0, Math.PI / 2)]), ME(), x, y, z);
  P(par, gc(`sh${r}`, () => loft([{z: -r * 1.6, w: r * 2.4, h: r * 2, n: 3}, {z: r * 1.2, w: r * 3, h: r * 2.4, n: 3}, {z: r * 2.6, w: r * 2.8, h: r * 1.6, y: -r * .4, n: 3}])), L(), x, y + h, z);
}
export function amphibious_tank() {
  const g = G();
  aTracks(g, 8.4, .66, 1.85, 1.1, 6);
  // one smooth pressure hull, sealed all round
  P(g, loft([{z: -4.4, w: 1.8, h: .9, y: 1.65}, {z: -3.9, w: 3.4, h: 1.5, y: 1.65, n: 2.8}, {z: -1.5, w: 4.0, h: 1.8, y: 1.7, n: 2.8}, {z: 1.8, w: 4.0, h: 1.75, y: 1.7, n: 2.8}, {z: 3.7, w: 3.2, h: 1.3, y: 1.55, n: 2.6}, {z: 4.7, w: 1.7, h: .6, y: 1.35}]), M());
  P(g, merged('amr', () => [-2.6, -.4, 1.9].map(z => at(gc('amrr', () => loft([{z: -.09, w: 4.12, h: 1.9, n: 2.8}, {z: .09, w: 4.12, h: 1.9, n: 2.8}])), 0, 1.7, z))), D());
  // ballast tanks and grab rails
  P(g, merged('amb', () => both(s => [at(cap(.42, 4.2, 18), s * 2.12, 2.1, -.5, Math.PI / 2)])), L());
  P(g, merged('ambs', () => both(s => [-2.0, -.5, 1.0].map(z => at(tor(.44, .05, 18), s * 2.12, 2.1, z)))), D());
  P(g, merged('ampo', () => both(s => [0, 1, 2].map(i => at(sph(.13, 12, 8), s * (1.62 - i * .1), 2.16 - i * .06, 2.45 + i * .42)))), GL());
  const t1 = tubes(g, 1, .26, 2.6, -1.62, 1.28, 2.6), t2 = tubes(g, 1, .26, 2.6, 1.62, 1.28, 2.6);
  headlights(g, .6, 1.72, 4.42);
  // rear screws in shrouds
  P(g, merged('ams', () => both(s => [at(lathe([[.5, -.2], [.6, -.22], [.64, 0], [.58, .24], [.5, .26], [.5, -.2]], 22), s * .95, 1.6, -4.55, Math.PI / 2)])), L());
  const rot = [-1, 1].map(s => { const r = G(); r.position.set(s * .95, 1.6, -4.55); g.add(r); P(r, merged('amsc', () => [at(sph(.14, 10, 8)), at(barrel(.07, 1.0, 8)), ...[0, 1, 2].map(i => at(at(wing([[-.1, .06], [.08, .06], [.18, .46], [-.12, .46]], .05), 0, 0, 0, Math.PI / 2 + .4), 0, 0, 0, 0, 0, i * 2.094))]), ME()); return r; });
  snorkel(g, 2.7, .17, -.95, 2.4, -2.7);
  P(g, merged('ampr', () => [at(cyl(.06, .08, 1.9, 10), 0, .95), at(loft([{z: -.16, w: .24, h: .24, n: 4}, {z: .2, w: .24, h: .24, n: 4}]), 0, 1.95)]), D(), .95, 2.4, -2.7);
  P(g, sph(.09, 10, 8), GL(), .95, 4.35, -2.48);
  // dome turret on a rubber seal
  const T = G(); T.position.set(0, 2.5, -.2); g.add(T);
  P(T, tor(1.1, .16, 30), TR(), 0, .1, 0, Math.PI / 2);
  P(T, gc('amd', () => lathe([[0, 0], [1.22, 0], [1.28, .3], [1.1, .72], [.7, 1.0], [0, 1.1]], 28)), M());
  P(T, gc('amdh', () => lathe([[0, 0], [.38, 0], [.36, .16], [0, .22]], 18)), L(), 0, 1.02, -.25);
  P(T, gc('amm', () => loft([{z: .7, w: 1.0, h: .74, n: 2.8}, {z: 1.4, w: .84, h: .62, n: 2.8}, {z: 1.55, w: .6, h: .44}])), D(), 0, .5);
  const bar = G(); bar.position.set(0, .5, 1.3); T.add(bar);
  P(bar, merged('ambl', () => [at(barrel(.19, 3.3)), at(barrel(.25, 1.1))]), ME());
  P(bar, merged('ambm', () => [at(barrel(.29, .55), 0, 0, 2.9), at(barrel(.27, .25), 0, 0, 1.1)]), D());
  const m = muzzle(bar, 0, 0, 3.6);
  g.userData = {muzzle: m, muzzles: [m, t1, t2], turret: T, barrel: bar, anim: t => { T.rotation.y = Math.sin(t * .6) * .45; for (const r of rot) r.rotation.z = t * 7; }};
  return g;
}

export function heavy_amphibious_tank() {
  const g = G();
  aTracks(g, 13.4, 1.0, 3.15, 1.8, 7);
  P(g, loft([{z: -7.0, w: 3, h: 1.4, y: 2.7}, {z: -6.2, w: 5.8, h: 2.4, y: 2.65, n: 2.8}, {z: -2.5, w: 6.8, h: 2.9, y: 2.7, n: 2.8}, {z: 3.0, w: 6.7, h: 2.8, y: 2.7, n: 2.8}, {z: 5.8, w: 5.2, h: 2.0, y: 2.45, n: 2.6}, {z: 7.3, w: 2.6, h: .9, y: 2.1}]), M());
  P(g, merged('har', () => [-4.6, -1.9, .8, 3.4].map(z => at(gc('harr', () => loft([{z: -.12, w: 6.95, h: 3.02, n: 2.8}, {z: .12, w: 6.95, h: 3.02, n: 2.8}])), 0, 2.7, z, 0, 0, 0, z > 3 || z < -4 ? .985 : 1))), D());
  P(g, merged('hab', () => both(s => [at(cap(.62, 7.2, 20), s * 3.5, 3.3, -.8, Math.PI / 2), at(cap(.34, 6.4, 16), s * 3.72, 2.2, -.8, Math.PI / 2)])), L());
  P(g, merged('habs', () => both(s => [-4.0, -1.9, .3, 2.4].map(z => at(tor(.65, .07, 20), s * 3.5, 3.3, z)))), D());
  P(g, merged('hapo', () => both(s => [0, 1, 2, 3].map(i => at(sph(.17, 12, 8), s * (2.75 - i * .2), 3.25 - i * .1, 4.0 + i * .5)))), GL());
  P(g, merged('haf2', () => both(s => [at(loft([{z: 2.6, w: .8, h: 1.0, n: 3}, {z: 4.2, w: 1.3, h: 2.1, n: 3}, {z: 6.2, w: 1.2, h: 2.0, n: 3}, {z: 6.6, w: .95, h: 1.7, n: 3}]), s * 2.5, 2.1)])), M());
  const t1 = tubes(g, 2, .36, 3.6, -2.5, 2.1, 4.2), t2 = tubes(g, 2, .36, 3.6, 2.5, 2.1, 4.2);
  headlights(g, .95, 2.75, 6.85);
  P(g, merged('has', () => both(s => [at(lathe([[.8, -.3], [.95, -.34], [1.0, 0], [.92, .36], [.8, .38], [.8, -.3]], 24), s * 1.5, 2.6, -7.1, Math.PI / 2)])), L());
  const rot = [-1, 1].map(s => { const r = G(); r.position.set(s * 1.5, 2.6, -7.1); g.add(r); P(r, merged('hasc', () => [at(sph(.22, 10, 8)), at(barrel(.11, 1.6, 8)), ...[0, 1, 2, 3].map(i => at(at(wing([[-.16, .1], [.12, .1], [.28, .74], [-.18, .74]], .08), 0, 0, 0, Math.PI / 2 + .4), 0, 0, 0, 0, 0, i * 1.571))]), ME()); return r; });
  // conning fin with two snorkels and a sensor head
  P(g, gc('haf', () => vloft([{z: 3.6, w: 1.7, h: 3.0, n: 2.4}, {z: 5.2, w: 1.4, h: 2.5, n: 2.4}, {z: 5.7, w: .9, h: 1.7, n: 2.4}])), M(), 0, 0, -4.9);
  P(g, gc('hafw', () => vloft([{z: 4.75, w: 1.56, h: 2.7, n: 2.4}, {z: 5.0, w: 1.5, h: 2.62, n: 2.4}])), GL(), 0, 0, -4.9);
  snorkel(g, 2.3, .22, -.0, 5.5, -5.5);
  P(g, merged('hapr', () => [at(cyl(.07, .1, 1.8, 10), 0, .9), at(sph(.26, 14, 10), 0, 1.9)]), D(), 0, 5.6, -4.4);
  const T = gunHouse(g, {w: 3.9, l: 4.4, h: 1.5, y: 4.02, z: .2, n: 2, gap: .9, cal: .26, blen: 5.2});
  P(g, tor(1.85, .24, 32), TR(), 0, 4.08, .2, Math.PI / 2);
  P(T.bar, merged('hamc', () => both(s => [at(barrel(.42, .8), s * .45, 0, 4.5)])), D());
  const A = aaMount(T.tur, .75, 0, 1.58, -.9);
  g.userData = {muzzle: T.mzs[0], muzzles: [...T.mzs, t1, t2, A.mz], turret: T.tur, turrets: [A.t], barrel: T.bar, anim: t => { T.tur.rotation.y = Math.sin(t * .45) * .35; A.t.rotation.y = Math.sin(t) * 1.1; for (const r of rot) r.rotation.z = t * 6; }};
  return g;
}

// =================== ELECTRONIC WARFARE ===================
export function radar_vehicle() {
  const g = G();
  aWheels(g, [-2.6, -1.1, 2.4], 1.5, .66, .6);
  P(g, loft([{z: -3.7, w: 2.3, h: .55, y: 1.12, n: 4}, {z: 3.6, w: 2.3, h: .55, y: 1.12, n: 4}]), D());
  P(g, merged('rvf', () => both(s => [at(loft([{z: -3.6, w: .75, h: .2, n: 4}, {z: .2, w: .75, h: .2, n: 4}]), s * 1.48, 1.6), at(loft([{z: 1.5, w: .75, h: .2, y: -.2, n: 4}, {z: 1.8, w: .78, h: .22, n: 4}, {z: 3.0, w: .78, h: .22, n: 4}, {z: 3.35, w: .75, h: .2, y: -.25, n: 4}]), s * 1.48, 1.55)])), L());
  P(g, loft([{z: 1.5, w: 2.6, h: 1.6, y: 2.1, n: 3.8}, {z: 3.0, w: 2.6, h: 1.6, y: 2.1, n: 3.8, tt: .08}, {z: 3.6, w: 2.5, h: 1.0, y: 1.8, n: 3.8}, {z: 3.95, w: 2.2, h: .6, y: 1.6, n: 3.4}]), M());
  P(g, loft([{z: 2.3, w: 2.64, h: .55, y: 2.46, n: 4}, {z: 3.05, w: 2.64, h: .55, y: 2.46, n: 4, tt: .08}, {z: 3.42, w: 2.52, h: .42, y: 2.24, n: 4}]), GLS());
  plate(g, [[-1.02, .3], [1.02, .3], [1.1, -.3], [-1.1, -.3]], .1, GLS(), 0, 2.62, 3.34, -.8);
  headlights(g, .85, 1.6, 3.82);
  // electronics cabin
  P(g, loft([{z: -3.7, w: 2.5, h: 1.5, y: 2.25, n: 4.5}, {z: -3.5, w: 2.7, h: 1.7, y: 2.25, n: 4.5}, {z: .9, w: 2.7, h: 1.7, y: 2.25, n: 4.5}, {z: 1.1, w: 2.5, h: 1.5, y: 2.25, n: 4.5}]), L());
  P(g, merged('rvv', () => both(s => [0, 1, 2].map(i => at(loft([{z: -.5, w: .06, h: .1, n: 4}, {z: .5, w: .06, h: .1, n: 4}]), s * 1.37, 2.5 - i * .22, -2.6)))), D());
  P(g, merged('rvl', () => both(s => [at(cap(.05, 1.6), s * 1.37, 2.3, -.4, Math.PI / 2)])), GL());
  // mast and turning reflector
  P(g, merged('rvm', () => [at(cyl(.62, .75, .35, 22), 0, 3.2, -1.3), at(cyl(.24, .3, 1.3, 16), 0, 3.95, -1.3)]), D());
  const S = G(); S.position.set(0, 4.5, -1.3); g.add(S);
  P(S, merged('rvr', () => [at(cyl(.42, .42, .4, 18), 0, .05), at(loft([{z: -.9, w: .3, h: .3, n: 4}, {z: 1.5, w: .2, h: .2, n: 4}]), 0, .25), rod(V3(0, .3, 1.4), V3(0, 1.2, 1.6), .07)]), ME());
  P(S, gc('rvd', () => new THREE.LatheGeometry([[2.9, -.85], [2.82, -.6], [2.8, .6], [2.9, .85], [3.02, .87], [2.94, .6], [2.95, -.6], [3.02, -.87], [2.9, -.85]].reverse().map(p => new THREE.Vector2(...p)), 26, Math.PI - .78, 1.56)), L(), 0, 1.2, 2.25);
  P(S, merged('rvb', () => { const o = []; for (const u of [-.78, -.39, 0, .39, .78]) o.push(at(cap(.07, 1.55, 8), Math.sin(u) * 3.0, 1.2, 2.25 - Math.cos(u) * 3.0)); for (const y of [.7, 1.7]) o.push(at(new THREE.TorusGeometry(3.02, .06, 8, 22, 1.56), 0, y, 2.25, Math.PI / 2, 0, -Math.PI / 2 - .78)); return o; }), M());
  P(S, sph(.18, 12, 8), GL(), 0, 1.22, 1.62);
  P(g, merged('rva', () => both(s => [at(cyl(.025, .04, 2.0, 6), s * 1.1, 4.0, .7)])), D());
  g.userData = {turret: S, spin: 1.3, muzzle: muzzle(S, 0, 1.2, 1.7), anim: t => { S.rotation.y = t * 1.3; }};
  return g;
}

export function jammer_vehicle() {
  const g = G(), h = aHull(g, {len: 7.4, W: 3.9, H: 1.0, rad: .56, n: 6, tw: .95});
  P(g, loft([{z: 1.0, w: 2.6, h: 1.0, y: h.top + .4, n: 3.6}, {z: 2.0, w: 2.5, h: .95, y: h.top + .38, n: 3.6}, {z: 2.6, w: 2.2, h: .4, y: h.top + .12, n: 3.6}]), L());
  P(g, loft([{z: 1.3, w: 2.64, h: .34, y: h.top + .55, n: 4}, {z: 2.05, w: 2.54, h: .34, y: h.top + .54, n: 4}, {z: 2.3, w: 2.3, h: .24, y: h.top + .4, n: 4}]), GLS());
  plate(g, [[-.92, .26], [.92, .26], [.98, -.26], [-.98, -.26]], .1, GLS(), 0, h.top + .66, 2.33, -.85);
  const z0 = -1.2, y0 = h.top;
  P(g, gc('jvb', () => lathe([[0, 0], [1.6, 0], [1.6, .25], [1.25, .5], [.7, .6], [0, .6]], 28)), D(), 0, y0, z0);
  // field coil: stacked discs with glowing gaps
  P(g, gc('jvg', () => cyl(.5, .62, 1.9, 22)), GL(), 0, y0 + 1.45, z0);
  P(g, merged('jvd', () => [0, 1, 2, 3].map(i => at(lathe([[0, -.12], [.95 - i * .1, -.12], [1.02 - i * .1, 0], [.95 - i * .1, .12], [0, .12]], 28), 0, .8 + i * .46, 0))), M(), 0, y0, z0);
  P(g, gc('jvt', () => lathe([[0, 0], [.72, 0], [.78, .2], [.6, .55], [.25, .72], [0, .75]], 26)), L(), 0, y0 + 2.4, z0);
  // four outward emitter panels on struts, turning slowly
  const S = G(); S.position.set(0, y0 + .75, z0); g.add(S);
  for (let i = 0; i < 4; i++) {
    const p = G(); p.rotation.y = i * Math.PI / 2 + Math.PI / 4; S.add(p);
    P(p, merged('jvs', () => [rod(V3(0, .1, .9), V3(0, .5, 1.55), .07, 8), rod(V3(0, 1.1, .7), V3(0, 1.2, 1.5), .06, 8)]), ME());
    P(p, gc('jvp', () => loft([{z: -.07, w: .95, h: 1.5, n: 5}, {z: .07, w: .95, h: 1.5, n: 5}])), L(), 0, .85, 1.62, -.16);
    P(p, merged('jvl', () => [-.45, 0, .45].map(y => at(cap(.045, .5, 8), 0, y, 0, 0, 0, Math.PI / 2))), GL(), 0, .86, 1.7, -.16);
  }
  const ring = P(g, tor(1.15, .07, 36), GL(), 0, y0 + 3.4, z0, Math.PI / 2);
  P(g, merged('jva', () => both(s => [at(cyl(.025, .045, 3.0, 6), s * 1.4, 1.5, 0, 0, 0, s * -.12), at(sph(.09, 8, 6), s * 1.58, 3.0, 0)])), D(), 0, y0, 1.05);
  g.userData = {turret: S, spin: .7, muzzle: muzzle(S, 0, 1.6, 0), anim: t => { S.rotation.y = t * .7; const k = (t * .5) % 1; ring.scale.setScalar(.45 + k * .9); ring.position.y = y0 + 3.25 + k * .5; }};
  return g;
}

// =================== APEX (T4) ===================
// Commander Mk IV: towering command walker. Same family as Mk I-III (lance arm, tower shield, round core) with a new body.
export function commander_t4() {
  const g = G(), body = G(); g.add(body);
  // four legs under a long armoured saddle: the only commander that does not stand on two feet
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => { const l = aLeg(body, sx * 3.5, 8.6, 2.2, {pad: L(), toe: L()}); l.hip.position.z = sz * 3.5 - 1.2; return l; });
  P(body, loft([{z: -7.2, w: 3.2, h: 1.8, y: 9.0, n: 3}, {z: -6.4, w: 5.0, h: 3.0, y: 9.1, n: 3.2}, {z: 1.8, w: 5.6, h: 3.2, y: 9.0, n: 3.2}, {z: 3.6, w: 4.4, h: 2.4, y: 8.9, n: 3}, {z: 4.2, w: 2.8, h: 1.4, y: 8.8, n: 3}]), M());
  P(body, loft([{z: -6.2, w: 3.4, h: .5, y: 10.6, n: 5}, {z: -2.2, w: 3.8, h: .5, y: 10.6, n: 5}]), L());
  P(body, merged('c4q', () => [...both(s => [at(cyl(.5, .62, 2.0, 16), s * 1.2, 11.4, -5.6), at(sph(1.35, 18, 12), s * 2.9, 9.0, 2.3), at(sph(1.35, 18, 12), s * 2.9, 9.0, -4.7)]), at(loft([{z: -.12, w: 3.0, h: 1.4, n: 5}, {z: .12, w: 3.0, h: 1.4, n: 5}]), 0, 9.1, -7.1)]), D());
  P(body, merged('c4qg', () => both(s => [at(cyl(.4, .4, .08, 14), s * 1.2, 12.42, -5.6), ...[0, 1, 2].map(i => at(cap(.12, 1.2, 8), s * 2.62, 9.5, -3 + i * 1.7, Math.PI / 2))])), GL());
  for (const l of legs) { // layered greaves, knee cops and thigh guards
    P(l.knee, merged('c4g', () => [at(wing([[-1.0, 1.0], [1.0, 1.0], [1.15, -.6], [0, -2.0], [-1.15, -.6]], .4), 0, -1.6, 1.42, -Math.PI / 2 + .06)]), L());
    P(l.knee, merged('c4gl', () => [at(cap(.09, 1.3), 0, -1.55, 1.72, .06)]), GL());
    P(l.knee, merged('c4k', () => both(s => [at(cyl(.62, .62, .5, 18), s * 1.05, .1, 0, 0, 0, Math.PI / 2)])), D());
    P(l.hip, merged('c4t', () => [at(wing([[-1.35, .5], [1.35, .5], [1.2, -1.9], [0, -2.5], [-1.2, -1.9]], .4), 0, -.6, 1.5, -Math.PI / 2 - .1)]), L());
    P(l.hip, merged('c4t2', () => [at(wing([[-.85, .3], [.85, .3], [.75, -1.4], [0, -1.8], [-.75, -1.4]], .3), 0, -.65, 1.74, -Math.PI / 2 - .1)]), M());
  }
  P(body, vloft([{z: 7.7, w: 4.4, h: 3.0, n: 3}, {z: 8.8, w: 6.0, h: 3.6, n: 3}, {z: 10, w: 4.4, h: 3.0, n: 3}]), D());
  P(body, merged('c4s', () => [at(wing([[-1.0, .8], [1.0, .8], [.7, -1.7], [0, -2.1], [-.7, -1.7]], .4), 0, 8.6, 2.0, -Math.PI / 2 - .1), at(wing([[-1.5, .8], [1.5, .8], [1.2, -2.4], [-1.2, -2.4]], .4), 0, 8.7, -1.95, -Math.PI / 2 + .12)]), L());
  const T = G(); body.add(T);
  P(T, merged('c4w', () => [0, 1, 2].map(i => at(cyl(2.0 - i * .08, 2.1 - i * .08, .5, 26), 0, 9.8 + i * .5, 0))), ME());
  P(T, vloft([{z: 10.6, w: 4.6, h: 3.2, n: 3}, {z: 11.6, w: 6.8, h: 4.4, n: 3}, {z: 13.6, w: 8.2, h: 5.0, n: 3}, {z: 15.2, w: 7.4, h: 4.6, n: 3}, {z: 16.1, w: 4.6, h: 3.2, n: 3}]), M());
  P(T, vloft([{z: 11.5, w: 4.0, h: 1.2, y: -1.95, n: 3}, {z: 13.2, w: 6.0, h: 1.5, y: -2.25, n: 3}, {z: 14.8, w: 5.6, h: 1.2, y: -2.1, n: 3}, {z: 15.5, w: 3.8, h: .9, y: -1.7, n: 3}]), L());
  P(T, merged('c4ab', () => [0, 1].map(i => at(loft([{z: -.25, w: 3.2 - i * .5, h: .62, n: 4}, {z: .25, w: 3.0 - i * .5, h: .54, n: 4}]), 0, 11.5 - i * .72, 2.35 - i * .4, .3))), D());
  // reactor core: ring, lens, four radiating light bars
  P(T, merged('c4cr', () => [at(tor(1.25, .26, 34), 0, 13.6, 3.05), at(tor(.72, .1, 28), 0, 13.6, 3.2)]), D());
  P(T, sph(1.05, 24, 14), GL(), 0, 13.6, 2.8).scale.set(1, 1, .5);
  P(T, merged('c4cb', () => both(s => [0, 1].map(i => at(cap(.09, 1.1), s * 2.1, 13.95 - i * .7, 2.98, 0, s * .22, Math.PI / 2)))), GL());
  // collar guard and helmet with triple crest
  P(T, merged('c4co', () => [at(new THREE.LatheGeometry([[1.75, -.3], [2.05, -.3], [2.25, 1.0], [2.05, 1.05], [1.75, -.3]].map(p => new THREE.Vector2(...p)), 30, Math.PI * .62, Math.PI * .76), 0, 16.2, -.1), at(tor(1.7, .28, 28), 0, 16.05, 0, Math.PI / 2)]), D());
  const head = G(); head.position.set(0, 16.75, .45); head.scale.setScalar(1.2); T.add(head);
  P(head, loft([{z: -1.3, w: 1.5, h: 1.4, y: .95}, {z: -.8, w: 2.1, h: 2.0, y: .95, n: 2.7}, {z: .6, w: 2.1, h: 1.9, y: .9, n: 2.7}, {z: 1.2, w: 1.6, h: 1.35, y: .75, n: 2.7}, {z: 1.42, w: .95, h: .8, y: .62}]), L());
  P(head, merged('c4v', () => [at(cap(.16, 1.15), 0, 1.0, 1.3, 0, 0, Math.PI / 2), at(cap(.07, .5), 0, .5, 1.4)]), GL());
  P(head, merged('c4cre', () => [at(fin([[0, 1.0], [1.3, .1], [1.35, -1.2], [0, -1.35]], .26), 0, 1.7, 0), at(fin([[0, .5], [.9, -.2], [.9, -1.1], [0, -1.1]], .2), -.62, 1.62, 0, 0, 0, .28), at(fin([[0, .5], [.9, -.2], [.9, -1.1], [0, -1.1]], .2), .62, 1.62, 0, 0, 0, -.28)]), M());
  P(head, merged('c4j', () => both(s => [at(cyl(.36, .36, .3, 18), s * 1.05, .85, -.1, 0, 0, Math.PI / 2)])), D());
  P(T, cyl(.75, .95, 1.6, 20), D(), 0, 16.6, .3);
  const mzs = [], turrets = [];
  // three-layer pauldrons, each carrying a twin gun house
  for (const s of [-1, 1]) {
    const p = G(); p.position.set(s * 4.9, 14.7, 0); p.rotation.z = s * -.2; T.add(p);
    P(p, halfDome(2.1), M(), 0, .1, 0).scale.set(1.1, .8, 1.3);
    P(p, tor(2.1, .24, 34), L(), 0, .1, 0, Math.PI / 2).scale.set(1.1, 1.3, 1);
    P(p, gc('c4p', () => tor(1.9, .2, 32)), L(), s * .25, -.55, 0, Math.PI / 2).scale.set(1.1, 1.3, 1);
    P(p, gc('c4p2', () => cyl(2.05, 1.8, .9, 30)), M(), s * .12, -.35, 0).scale.set(1.08, 1, 1.28);
    P(p, merged('c4pg', () => both(q => [at(cap(.1, 1.2), 0, .55, q * 2.52, 0, 0, Math.PI / 2)])), GL());
    const q = gunHouse(p, {w: 2.0, l: 2.3, h: .85, y: 1.68, z: -.1, n: 2, gap: .56, cal: .15, blen: 2.9, roof: L()}); q.tur.rotation.z = s * .2; q.tur.rotation.order = 'ZYX';
    turrets.push(q.tur); mzs.push(...q.mzs);
    P(T, merged('c4ar' + s, () => [at(sph(1.15, 20, 14), s * 4.75, 13.6, 0), rod(V3(s * 4.85, 13.4, 0), V3(s * 5.25, 11.0, .1), .8, 16), at(sph(.95, 18, 12), s * 5.25, 10.8, .1)]), ME());
    P(T, merged('c4ap' + s, () => [at(vloft([{z: -1.0, w: 1.9, h: 2.1, n: 3}, {z: .7, w: 2.1, h: 2.4, n: 3}]), s * 5.1, 12.3, .05, 0, 0, s * .16)]), M2());
  }
  // right arm: triple Lance
  const lance = G(); lance.position.set(-5.3, 10.7, 0); T.add(lance);
  P(lance, loft([{z: -2.2, w: 1.6, h: 1.8, n: 3}, {z: -1.6, w: 2.5, h: 2.7, n: 3.2}, {z: 2.4, w: 2.4, h: 2.6, n: 3.2}, {z: 3.3, w: 1.8, h: 1.9, n: 3}]), M());
  P(lance, merged('c4la', () => [at(loft([{z: -1.3, w: 1.3, h: .2, n: 5}, {z: 2.2, w: 1.1, h: .2, n: 5}]), 0, 1.36), ...both(s => [at(loft([{z: -1.2, w: .2, h: 1.3, n: 5}, {z: 1.9, w: .2, h: 1.1, n: 5}]), s * 1.25, 0)])]), L());
  const tri = [0, 1, 2].map(i => [Math.sin(i * 2.094) * .52, Math.cos(i * 2.094) * .52]);
  P(lance, merged('c4lb', () => tri.map(([x, y]) => at(barrel(.3, 7.0), x, y, 2.8))), ME());
  P(lance, merged('c4lm', () => [...tri.map(([x, y]) => at(barrel(.43, 1.0), x, y, 8.9)), at(barrel(1.12, .5, 26), 0, 0, 3.2), at(barrel(1.05, .35, 26), 0, 0, 7.6), at(barrel(.2, 6), 0, 0, 3)]), D());
  P(lance, merged('c4lg', () => [0, 1, 2, 3].map(i => at(tor(1.02, .13, 28), 0, 0, 4.4 + i * .8))), GL());
  const lm = tri.map(([x, y]) => muzzle(lance, x, y, 10.1)); mzs.unshift(...lm);
  // left arm: gatling forearm behind the great tower shield
  P(T, loft([{z: -1.4, w: 1.6, h: 1.7, n: 3}, {z: -.9, w: 2.1, h: 2.2, n: 3.2}, {z: 2.0, w: 1.9, h: 2.0, n: 3.2}, {z: 2.5, w: 1.3, h: 1.4, n: 3}]), M(), 5.3, 10.7, 0);
  const gat = G(); gat.position.set(5.0, 10.7, 2.3); T.add(gat);
  P(gat, merged('c4gb', () => [...Array(6)].map((_, i) => at(barrel(.14, 3.6, 10), Math.cos(i * 1.047) * .44, Math.sin(i * 1.047) * .44))), ME());
  P(gat, merged('c4gd', () => [at(barrel(.72, .3, 22), 0, 0, .7), at(barrel(.68, .3, 22), 0, 0, 3.0), at(barrel(.16, 3.2))]), D());
  mzs.push(muzzle(gat, 0, 0, 3.8));
  const sh = G(); sh.position.set(6.9, 10.7, 2.0); sh.rotation.y = .75; T.add(sh);
  const sp = [[-2.1, 3.6], [0, 4.2], [2.1, 3.6], [2.3, -.4], [1.5, -3.2], [0, -4.4], [-1.5, -3.2], [-2.3, -.4]], sc = (k, d) => sp.map(([a, b]) => [a * k, b * k + d]);
  plate(sh, sp, .7, L(), 0, 0, 0); plate(sh, sc(.8, 0), .4, M(), 0, 0, .34); plate(sh, sc(.5, .1), .3, L(), 0, 0, .56);
  P(sh, merged('c4sg', () => [at(tor(.72, .16, 28), 0, .6, .78), at(cap(.09, 1.7), 0, -1.6, .72)]), GL()); P(sh, sph(.46, 16, 12), L(), 0, .6, .7);
  P(sh, merged('c4sb', () => [at(cyl(.5, .5, 1.4, 16), 0, 0, -.8, Math.PI / 2), at(cyl(.8, .8, .3, 20), 0, 0, -.35, Math.PI / 2)]), D());
  // back: reactor tower, twin siege guns over the shoulders, missile banks, twin counter-turning halos
  P(T, vloft([{z: 11.0, w: 4.6, h: 2.2, y: 3.0, n: 4}, {z: 11.5, w: 5.4, h: 2.8, y: 3.1, n: 4}, {z: 15.6, w: 5.6, h: 2.8, y: 3.1, n: 4}, {z: 16.4, w: 4.6, h: 2.2, y: 3.0, n: 4}]), D());
  P(T, merged('c4bg', () => both(s => [0, 1].map(i => at(cap(.13, 2.6), s * (.7 + i * 1.1), 13.5, -4.52)))), GL());
  P(T, merged('c4st', () => both(s => [at(cyl(.46, .56, 2.2, 18), s * 2.0, 17.2, -3.6)])), ME());
  P(T, merged('c4sf', () => both(s => [at(cyl(.36, .36, .08, 16), s * 2.0, 18.32, -3.6)])), GL());
  P(T, merged('c4an', () => [at(cyl(.05, .09, 3.6, 8), 0, 18.0, -3.9), at(sph(.14, 10, 8), 0, 19.85, -3.9)]), D());
  for (const s of [-1, 1]) {
    const c = G(); c.position.set(s * 2.55, 17.35, -1.6); T.add(c);
    P(c, merged('c4c', () => [at(loft([{z: -2.4, w: 1.1, h: 1.1, n: 3}, {z: -2.0, w: 1.5, h: 1.5, n: 3.2}, {z: 1.2, w: 1.5, h: 1.45, n: 3.2}, {z: 1.8, w: 1.0, h: 1.0, n: 3}]))]), M());
    P(c, merged('c4cs', () => [at(loft([{z: -1.7, w: .8, h: .14, n: 5}, {z: 1.0, w: .8, h: .14, n: 5}]), 0, .74)]), L());
    P(c, merged('c4cc', () => [at(barrel(.34, 6.6), 0, 0, 1.4), at(barrel(.46, 1.8), 0, 0, 1.4)]), ME());
    P(c, merged('c4cd', () => [at(barrel(.52, .9), 0, 0, 7.2), at(barrel(.5, .4), 0, 0, 3.4), at(cyl(.4, .55, 1.4, 14), 0, -1.0, -.4)]), D());
    P(c, merged('c4cg', () => [0, 1].map(i => at(tor(.48, .1, 20), 0, 0, 4.6 + i * .7))), GL());
    mzs.push(muzzle(c, 0, 0, 8.2)); mzs.push(cellBox(T, 2, 3, .62, s * 4.35, 16.5, -2.9, -.45, s * .12, M(), 2.2));
  }
  const halos = [2.7, 2.2].map((r, i) => P(T, tor(r, .13 - i * .02, 48), GL(), 0, 17.4, -2.5 - i * .25));
  g.userData = {muzzle: lm[0], muzzles: mzs, turret: T, turrets, barrel: lance, anim: (t, w = 1) => {
    body.position.y = walkLegs(legs, t, 1.7, .26, w);
    T.rotation.y = Math.sin(t * .6) * .1; head.rotation.y = Math.sin(t * .8) * .22; lance.rotation.x = Math.sin(t * .5) * .05; gat.rotation.z = t * 6;
    turrets.forEach((q, i) => { q.rotation.y = Math.sin(t * .7 + i * 2) * .5; }); halos.forEach((h, i) => { h.scale.setScalar(1 + Math.sin(t * 2 + i * 2) * .04); });
  }};
  return g;
}

// Colossal two-legged gun platform, ~28 m
export function apex_walker() {
  const g = G(), body = G(); g.add(body);
  const legs = [-1, 1].map(sx => aLeg(body, sx * 4.4, 13.2, 3.9, {pad: L(), toe: L()}));
  for (const l of legs) {
    P(l.knee, merged('awg', () => [at(wing([[-1.5, 1.4], [1.5, 1.4], [1.8, -1.2], [1.1, -3.4], [-1.1, -3.4], [-1.8, -1.2]], .55), 0, -2.0, 2.35, -Math.PI / 2 + .04), ...both(s => [at(wing([[-1.4, 1.2], [1.4, 1.2], [1.3, -3.0], [-1.3, -3.0]], .5), s * 1.75, -2.0, .2, -Math.PI / 2, 0, -s * Math.PI / 2)])]), L());
    P(l.knee, merged('awgl', () => both(s => [at(cap(.13, 1.9), s * .7, -2.2, 2.75, .04)])), GL());
    P(l.knee, merged('awk', () => both(s => [at(cyl(1.1, 1.1, .7, 22), s * 1.65, .1, 0, 0, 0, Math.PI / 2), at(cyl(.5, .5, .9, 16), s * 1.7, .1, 0, 0, 0, Math.PI / 2)])), D());
    P(l.hip, merged('awt', () => [at(wing([[-1.9, .6], [1.9, .6], [1.7, -3.0], [0, -3.8], [-1.7, -3.0]], .55), 0, -.9, 2.3, -Math.PI / 2 - .08)]), L());
    P(l.hip, merged('awh', () => both(s => [rod(V3(s * 1.5, -.8, -1.3), V3(s * 1.4, -4.9, -1.5), .3, 12)])), ME());
    P(l.foot, merged('awf', () => both(s => [at(loft([{z: -2.4, w: .7, h: 1.0, n: 3}, {z: 3.2, w: .7, h: .9, n: 3}, {z: 4.2, w: .5, h: .5, y: -.2, n: 3}]), s * 2.1, -.88)])), M());
  }
  P(body, vloft([{z: 12.2, w: 5.6, h: 4.6, n: 3}, {z: 13.4, w: 7.6, h: 6.0, n: 3}, {z: 14.6, w: 6.0, h: 5.0, n: 3}]), D());
  const T = G(); body.add(T);
  P(T, cyl(3.0, 3.2, 1.0, 32), ME(), 0, 14.8, 0);
  // hull
  P(T, loft([{z: -8.6, w: 6, h: 3.4, y: 17.6, n: 3.2}, {z: -7.6, w: 9.4, h: 5.0, y: 17.7, n: 3.4}, {z: 3.6, w: 10, h: 5.4, y: 17.8, n: 3.4}, {z: 7.0, w: 8.4, h: 4.2, y: 17.5, n: 3.2}, {z: 8.6, w: 5.4, h: 2.4, y: 17.1, n: 3}]), M());
  P(T, loft([{z: -7.2, w: 10.4, h: 1.2, y: 16.6, n: 5}, {z: 5.0, w: 10.4, h: 1.2, y: 16.6, n: 5}, {z: 7.6, w: 8.0, h: 1.0, y: 16.5, n: 4}]), L());
  P(T, merged('awd', () => [at(loft([{z: -7.0, w: 8.0, h: .3, y: 20.4, n: 5}, {z: 3.4, w: 8.4, h: .3, y: 20.5, n: 5}, {z: 6.0, w: 7.0, h: .3, y: 19.75, n: 5}]))]), L());
  P(T, merged('awhg', () => both(s => [-5.6, -3.8].map(z => at(cap(.16, 1.2), s * 5.02, 18.2, z, Math.PI / 2)))), GL());
  P(T, merged('awpl', () => both(s => [at(loft([{z: -7.0, w: .4, h: 2.6, n: 4}, {z: -2.7, w: .4, h: 2.8, n: 4}]), s * 5.0, 18.6)])), M2());
  // command bridge and masts
  P(T, vloft([{z: 20.2, w: 5.4, h: 4.6, y: 3.2, n: 3.6}, {z: 22.4, w: 4.6, h: 3.8, y: 3.2, n: 3.6}, {z: 23.2, w: 3.4, h: 2.8, y: 3.2, n: 3.4}]), M());
  P(T, vloft([{z: 21.6, w: 5.0, h: 4.2, y: 3.2, n: 3.6}, {z: 22.15, w: 4.86, h: 4.05, y: 3.2, n: 3.6}]), GL());
  P(T, vloft([{z: 22.2, w: 5.3, h: 4.5, y: 3.2, n: 3.6}, {z: 22.5, w: 5.1, h: 4.3, y: 3.2, n: 3.6}]), L());
  P(T, merged('awm', () => [at(cyl(.2, .32, 3.4, 12), 0, 24.6, -3.2), at(cyl(.06, .1, 3.2, 8), 1.5, 24.4, -3.8), at(cyl(.06, .1, 2.6, 8), -1.5, 24.1, -3.8), at(cap(.1, 2.4), 0, 25.0, -3.2, 0, 0, Math.PI / 2)]), D());
  const rad = G(); rad.position.set(0, 26.4, -3.2); T.add(rad);
  P(rad, merged('awr', () => [at(loft([{z: -.12, w: 3.6, h: .95, n: 4}, {z: .12, w: 3.6, h: .95, n: 4}]), 0, .3, .1), at(cyl(.24, .24, .4, 12), 0, -.1, 0)]), L());
  P(rad, merged('awrg', () => [-.2, .2].map(y => at(cap(.05, 2.8), 0, .3 + y, .26, 0, 0, Math.PI / 2))), GL());
  P(T, merged('aws', () => both(s => [0, 1].map(i => at(cyl(.62, .78, 3.0, 20), s * 3.4, 21.3, -5.0 - i * 1.7)))), ME());
  P(T, merged('awsg', () => both(s => [0, 1].map(i => at(cyl(.5, .5, .1, 18), s * 3.4, 22.85, -5.0 - i * 1.7)))), GL());
  const mzs = [], turrets = [];
  // shoulder sponsons with heavy triple guns: the main battery
  for (const s of [-1, 1]) {
    P(T, merged('awsp' + s, () => [at(cyl(2.0, 2.3, 3.4, 28), s * 5.6, 18.0, .6, 0, 0, Math.PI / 2), at(vloft([{z: -1.9, w: 4.6, h: 5.4, n: 3}, {z: 1.0, w: 5.4, h: 6.4, n: 3}, {z: 1.5, w: 5.0, h: 6.0, n: 3}]), s * 8.2, 17.4, .6)]), M());
    P(T, merged('awsq' + s, () => [at(vloft([{z: -.35, w: 5.7, h: 6.7, n: 3.2}, {z: .35, w: 5.7, h: 6.7, n: 3.2}]), s * 8.2, 17.2, .6)]), L());
    const q = gunHouse(T, {w: 5.0, l: 5.6, h: 2.2, x: s * 8.2, y: 18.95, z: .5, n: 3, gap: 1.15, cal: .36, blen: 8.4, glowRing: true});
    turrets.push(q.tur); mzs.push(...q.mzs);
    // under-slung rotary arms
    P(T, merged('awu' + s, () => [rod(V3(s * 8.2, 15.4, .4), V3(s * 8.2, 13.6, .8), .75, 16), at(sph(1.0, 18, 12), s * 8.2, 13.4, .8)]), ME());
    P(T, merged('awuh', () => [at(loft([{z: -2.2, w: 1.6, h: 1.8, n: 3}, {z: -1.6, w: 2.3, h: 2.5, n: 3.2}, {z: 1.6, w: 2.2, h: 2.4, n: 3.2}, {z: 2.2, w: 1.6, h: 1.8, n: 3}]))]), M2(), s * 8.2, 12.8, .8);
    const r = G(); r.position.set(s * 8.2, 12.8, 2.8); T.add(r); r.userData.gat = 1; turrets.push(r);
    P(r, merged('awub', () => [...Array(6)].map((_, i) => at(barrel(.19, 4.2, 10), Math.cos(i * 1.047) * .58, Math.sin(i * 1.047) * .58))), ME());
    P(r, merged('awud', () => [at(barrel(.92, .4, 24), 0, 0, .8), at(barrel(.86, .4, 24), 0, 0, 3.5), at(barrel(.2, 3.8))]), D());
    mzs.push(muzzle(r, 0, 0, 4.4));
    mzs.push(cellBox(T, 3, 3, .8, s * 2.6, 21.6, 1.0, -.55, 0, D(), 2.6));
    const A = aaMount(T, 1.25, s * 3.3, 20.6, -2.2); turrets.push(A.t); mzs.push(A.mz);
  }
  // chin beam emitter
  const chin = G(); chin.position.set(0, 16.2, 8.3); T.add(chin);
  P(chin, merged('awc', () => [at(sph(1.35, 24, 16)), at(barrel(.95, 2.2, 24), 0, 0, .4), at(tor(1.02, .22, 26), 0, 0, 2.5)]), D());
  P(chin, merged('awcg', () => [at(cyl(.8, .8, .2, 24), 0, 0, 2.55, Math.PI / 2), at(tor(1.0, .12, 26), 0, 0, 1.3), at(tor(1.0, .12, 26), 0, 0, 1.8)]), GL());
  mzs.push(muzzle(chin, 0, 0, 2.9));
  headlights(T, 2.0, 17.6, 8.35);
  P(T, merged('awbr', () => both(s => [at(loft([{z: -.25, w: 2.2, h: .5, n: 4}, {z: .25, w: 2.0, h: .4, n: 4}]), s * 2.3, 18.55, 7.0, -.5)])), GLS());
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T, turrets, barrel: chin, anim: (t, w = 1) => {
    body.position.y = walkLegs(legs, t, 1.15, .22, w); body.rotation.z = Math.sin(t * 1.15) * .015 * w;
    T.rotation.y = Math.sin(t * .4) * .07; rad.rotation.y = t * 1.2; chin.rotation.y = Math.sin(t * .6) * .25;
    turrets.forEach((q, i) => { if (q.userData.gat) q.rotation.z = t * 6; else q.rotation.y = Math.sin(t * .5 + i * 1.7) * .22; });
  }};
  return g;
}

// Rolling fortress on eight track units, 36 m
export function land_dreadnought() {
  const g = G();
  for (const z of [-8.9, 8.9]) { const b = G(); b.position.z = z; g.add(b); aTracks(b, 16, 2.0, 6.0, 1.9, 5); aTracks(b, 15.4, 1.9, 3.7, 1.7, 5); }
  // lower hull, armoured hull and stepped decks
  P(g, loft([{z: -17, w: 9, h: 2.4, y: 3.7, n: 4}, {z: 16, w: 9, h: 2.4, y: 3.7, n: 4}, {z: 17.4, w: 7, h: 1.2, y: 4.0, n: 4}]), D());
  P(g, loft([{z: -18.2, w: 12.4, h: 2.2, y: 5.8, n: 3.6}, {z: -17.4, w: 14.8, h: 3.4, y: 5.7, n: 4}, {z: 11.5, w: 15, h: 3.4, y: 5.7, n: 4}, {z: 15.8, w: 13.2, h: 2.2, y: 5.2, n: 4}, {z: 18.4, w: 10, h: .9, y: 4.6, n: 3.6}]), M());
  P(g, loft([{z: -16.4, w: 11.6, h: .5, y: 7.45, n: 5}, {z: 11.0, w: 11.8, h: .5, y: 7.45, n: 5}, {z: 13.6, w: 10.6, h: .4, y: 6.7, n: 5}]), L());
  P(g, loft([{z: -9.6, w: 7.4, h: 2.0, y: 8.4, n: 4}, {z: 3.2, w: 7.8, h: 2.0, y: 8.4, n: 4}, {z: 4.6, w: 6.4, h: 1.2, y: 8.1, n: 4}]), M());
  // side armour panels over the tracks, light bars, plough teeth
  P(g, merged('ldp', () => both(s => [-14.6, -10.9, -7.2, -3.5, .2, 3.9, 7.6, 11.3].map(z => at(loft([{z: -1.7, w: .42, h: 2.3, n: 5}, {z: 1.7, w: .42, h: 2.3, n: 5}]), s * 7.55, 4.25, z, 0, 0, s * .06)))), L());
  P(g, merged('ldpg', () => both(s => [-10.9, -3.5, 3.9, 11.3].map(z => at(cap(.11, 1.7), s * 7.84, 4.6, z, Math.PI / 2)))), GL());
  P(g, gc('ldw', () => loft([{z: -6.2, w: .5, h: 2.6, n: 4}, {z: 6.2, w: .5, h: 2.6, n: 4}]).rotateY(Math.PI / 2)), D(), 0, 2.9, 18.2, -.3);
  P(g, merged('ldwt', () => [...Array(9)].map((_, i) => at(cyl(.06, .42, 1.5, 12), -5.2 + i * 1.3, 1.9, 18.65, Math.PI / 2 + .35))), ME());
  P(g, merged('ldwa', () => both(s => [rod(V3(s * 3, 4, 16.4), V3(s * 3, 3.2, 18.0), .4, 14)])), ME());
  headlights(g, 3.5, 5.55, 17.35); headlights(g, 4.6, 5.75, 16.85);
  plate(g, [[-4.6, .85], [4.6, .85], [4.2, -.85], [-4.2, -.85]], .3, L(), 0, 5.78, 16.95, -1.12);
  P(g, merged('ldch', () => [-3.1, 3.1].flatMap(x => [0, 1, 2, 3].map(i => at(cap(.09, 1.5, 8), x, 6.2 - i * .19, 16.55 + i * .39, 0, 0, Math.PI / 2)))), D());
  P(g, merged('ldcg', () => both(s => [at(cap(.12, 1.7), s * .95, 5.98, 17.0, 0, s * .5, Math.PI / 2)])), GL());
  const mzs = [], turrets = [], sway = [];
  const add = (o, k = 1) => { const q = gunHouse(g, o); turrets.push(q.tur); mzs.push(...q.mzs); sway.push([q.tur, o.ry || 0, k]); return q; };
  const barb = (y, z, r, h) => P(g, gc(`bb${r},${h}`, () => lathe([[0, 0], [r * 1.12, 0], [r * 1.12, h * .3], [r, h * .5], [r, h], [0, h]], 32)), D(), 0, y, z);
  // main battery: superfiring turret, bow turret, stern turret
  barb(9.2, -.2, 3.0, 1.5); barb(7.4, 9.0, 3.0, .6); barb(7.4, -13.4, 3.0, .6);
  const big = {w: 7.0, l: 7.8, h: 2.6, n: 3, gap: 1.55, cal: .46, blen: 9.6, glowRing: true};
  const main = add({...big, y: 10.5, z: -.2}, .25); add({...big, y: 7.8, z: 9.0}, .25); add({...big, y: 7.8, z: -13.4, ry: Math.PI}, .25);
  // side batteries
  for (const s of [-1, 1]) for (const z of [-7.6, 4.6]) { P(g, gc('ldsb', () => cyl(1.35, 1.5, .6, 24)), D(), s * 5.6, 7.7, z); add({w: 2.6, l: 3.0, h: 1.15, x: s * 5.6, y: 7.95, z, ry: s * .5, n: 2, gap: .62, cal: .17, blen: 3.4, roof: L()}, .5); }
  // command tower
  P(g, vloft([{z: 9.2, w: 6.2, h: 5.4, y: 6.6, n: 3.6}, {z: 12.6, w: 5.2, h: 4.6, y: 6.6, n: 3.6}, {z: 13.2, w: 4.4, h: 3.8, y: 6.6, n: 3.6}]), M());
  P(g, vloft([{z: 13.0, w: 5.9, h: 4.6, y: 6.5, n: 3.6}, {z: 13.4, w: 6.3, h: 5.0, y: 6.4, n: 3.6}, {z: 15.2, w: 5.8, h: 4.6, y: 6.5, n: 3.6}, {z: 15.8, w: 4.6, h: 3.6, y: 6.6, n: 3.4}]), L());
  P(g, vloft([{z: 14.0, w: 6.3, h: 5.02, y: 6.42, n: 3.6}, {z: 14.75, w: 6.08, h: 4.84, y: 6.46, n: 3.6}]), GL());
  P(g, merged('ldtw', () => both(s => [at(vloft([{z: 13.9, w: .16, h: .3, n: 4}, {z: 14.85, w: .16, h: .3, n: 4}]), s * 1.0, 0, -3.96), at(vloft([{z: 13.9, w: .16, h: .3, n: 4}, {z: 14.85, w: .16, h: .3, n: 4}]), s * 2.3, 0, -4.1)])), M());
  P(g, merged('ldm', () => [at(cyl(.24, .4, 4.2, 12), 0, 17.8, -7.2), at(cap(.12, 3.0), 0, 18.4, -7.2, 0, 0, Math.PI / 2), at(cyl(.06, .1, 3.2, 8), 1.7, 17.2, -7.6), at(cyl(.06, .1, 2.6, 8), -1.7, 16.9, -7.6)]), D());
  const rad = G(); rad.position.set(0, 20.0, -7.2); g.add(rad);
  P(rad, merged('awr', () => [at(loft([{z: -.12, w: 3.6, h: .95, n: 4}, {z: .12, w: 3.6, h: .95, n: 4}]), 0, .3, .1), at(cyl(.24, .24, .4, 12), 0, -.1, 0)]), L());
  P(rad, merged('awrg', () => [-.2, .2].map(y => at(cap(.05, 2.8), 0, .3 + y, .26, 0, 0, Math.PI / 2))), GL());
  // reactor stacks beside the tower, missile cells and AA
  P(g, merged('lds', () => both(s => [0, 1].map(i => at(cyl(.62, .82, 3.4, 20), s * 3.9, 9.3, -9.6 + i * 1.8, -.12)))), ME());
  P(g, merged('ldsg', () => both(s => [0, 1].map(i => at(cyl(.5, .5, .12, 18), s * 3.9, 10.98, -9.8 + i * 1.8, -.12)))), GL());
  for (const s of [-1, 1]) { mzs.push(cellBox(g, 2, 3, .8, s * 5.7, 8.7, -1.0, -.5, s * .1, D(), 2.6)); const A = aaMount(g, 1.3, s * 4.6, 7.7, 1.9 + 9.4); turrets.push(A.t); mzs.push(A.mz); sway.push([A.t, 0, 1.1]); }
  const A = aaMount(main.tur, 1.2, 0, 2.72, -1.6); turrets.push(A.t); mzs.push(A.mz); sway.push([A.t, 0, 1.2]);
  P(g, merged('ldv', () => both(s => [0, 1, 2, 3].map(i => at(loft([{z: -.3, w: 2.2, h: .2, n: 5}, {z: .3, w: 2.2, h: .2, n: 5}]), s * 4.2, 7.72, -16.0 + i * .0 + (i - 0) * .75 - 0)))), D());
  g.userData = {muzzle: main.mzs[0], muzzles: mzs, turret: main.tur, turrets, barrel: main.bar, anim: t => {
    sway.forEach(([q, r, k], i) => { q.rotation.y = r + Math.sin(t * (.25 + k * .3) + i * 1.9) * k; }); rad.rotation.y = t;
  }};
  return g;
}
