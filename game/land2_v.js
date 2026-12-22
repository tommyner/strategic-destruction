// Vex Collective land units, round 3: engineers, hover and sea-floor armour, radar/jammer and the Apex (T4) giants.
// Owned by the land-units agent. All designs are original to Steel Horizon.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {vloft, V3, muzzle, gc, at, merged, rod, hazard, limb, halfDome, walkLegs} from './land_a.js';
import {seg, vLeg, spiderLeg, spiderWalk, vHover, vTurret, hoverAnim, washMat, M, GR, AU, D, ME, M2, GL, GLY, CAN} from './land_v.js';

const both = f => [-1, 1].flatMap(f);
const quad = (f, n) => [...Array(n)].map((_, i) => f(i));

// ---------- building blocks ----------
// Swept gun house: kind 'rail' (paired rails, glowing core) or 'plasma' (ringed barrel). n barrels side by side.
export function vGun(par, o) {
  const {w, l, h, x = 0, y = 0, z = 0, ry = 0, n = 1, gap = .5, cal = .16, blen = 5, kind = 'rail', mat = GR(), trim = AU(), fins = true, pitch = 0} = o;
  const k = [w, l, h, n, gap, cal, blen, kind].join(), bx = quad(i => (i - (n - 1) / 2) * gap, n), mw = gap * (n - 1) + cal * 6;
  const tur = G(); tur.position.set(x, y, z); tur.rotation.y = ry; par.add(tur);
  P(tur, gc('vgr' + k, () => cyl(w * .38, w * .45, h * .24, 26)), D(), 0, h * .04);
  P(tur, gc('vgs' + k, () => loft([{z: -l * .54, w: w * .42, h: h * .4, y: h * .5, tt: .35, n: 2.6}, {z: -l * .4, w: w * .94, h: h * .94, y: h * .52, tt: .42, n: 2.7}, {z: l * .12, w, h, y: h * .5, tt: .46, n: 2.7}, {z: l * .36, w: Math.max(w * .66, mw), h: h * .66, y: h * .45, tt: .4, n: 2.7}, {z: l * .5, w: Math.max(w * .34, mw * .8), h: h * .4, y: h * .44, n: 2.7}])), mat);
  P(tur, gc('vgt' + k, () => loft([{z: -l * .4, w: w * .97, h: h * .1, y: h * .36, n: 4}, {z: l * .12, w: w * 1.03, h: h * .1, y: h * .36, n: 4}, {z: l * .36, w: Math.max(w * .7, mw * 1.04), h: h * .09, y: h * .36, n: 4}])), trim);
  if (fins) P(tur, merged('vgf' + k, () => both(s => [at(fin([[0, -l * .12], [h * .75, -l * .46], [h * .75, -l * .6], [0, -l * .42]], h * .12), s * w * .22, h * .82, 0, 0, 0, s * -.3)])), trim);
  P(tur, merged('vge' + k, () => both(s => [at(cap(h * .05, l * .2, 8), s * w * .3, h * .8, l * .1, Math.PI / 2 + .1, 0, 0)])), GL());
  const bar = G(); bar.position.set(0, h * .45, l * .44); bar.rotation.x = -pitch; tur.add(bar);
  if (kind === 'rail') {
    P(bar, merged('vgb' + k, () => bx.flatMap(q => both(s => [at(loft([{z: -.2, w: cal * 1.1, h: cal * 3.3, n: 4}, {z: blen * .94, w: cal * 1.1, h: cal * 3, n: 4}, {z: blen, w: cal * .7, h: cal * 1.6, n: 4}], 16), q + s * cal * 1.15)]))), D());
    P(bar, merged('vgg' + k, () => bx.map(q => at(cap(cal * .42, blen * .84, 8), q, 0, blen * .47, Math.PI / 2))), GL());
    P(bar, merged('vgc' + k, () => bx.flatMap(q => [at(loft([{z: -.25, w: cal * 4.2, h: cal * 4.4, n: 3}, {z: blen * .13, w: cal * 3.8, h: cal * 4, n: 3}], 16), q), ...[.42, .72].map(f => at(loft([{z: 0, w: cal * 3.7, h: cal * 3.9, n: 4}, {z: cal * .9, w: cal * 3.7, h: cal * 3.9, n: 4}], 16), q, 0, blen * f))])), ME());
  } else {
    P(bar, merged('vgb' + k, () => bx.flatMap(q => [at(barrel(cal, blen), q), at(barrel(cal * 1.7, blen * .2), q)])), ME());
    P(bar, merged('vgg' + k, () => bx.flatMap(q => [.32, .48, .64, .8].map(f => at(tor(cal * 1.6, cal * .34, 16), q, 0, blen * f)))), GL());
    P(bar, merged('vgc' + k, () => bx.map(q => at(lathe([[cal * .7, 0], [cal * 1.5, 0], [cal * 1.9, cal * 1.4], [cal * 1.5, cal * 2.8], [cal * .7, cal * 3], [cal * .7, 0]], 18), q, 0, blen * .92, Math.PI / 2))), D());
  }
  return {tur, bar, mzs: bx.map(q => muzzle(bar, q, 0, blen + cal * 2))};
}
// open missile quiver: exposed darts in rows, pointing +z
export function quiver(par, cx, cy, s, len, x, y, z, rx = 0, ry = 0) {
  const b = G(); b.position.set(x, y, z); b.rotation.order = 'YXZ'; b.rotation.set(rx, ry, 0); par.add(b);
  const k = [cx, cy, s, len].join(), W = cx * s + s * .4, H = cy * s + s * .4, pos = f => quad(i => f((i % cx - (cx - 1) / 2) * s, ((i / cx | 0) - (cy - 1) / 2) * s), cx * cy);
  P(b, gc('qv' + k, () => loft([{z: -len * .5, w: W * .5, h: H * .5, tt: .2}, {z: -len * .34, w: W, h: H, tt: .2, n: 3}, {z: len * .28, w: W * 1.04, h: H * 1.04, tt: .2, n: 3}, {z: len * .34, w: W * .9, h: H * .9, tt: .2, n: 3}])), M());
  P(b, gc('qt' + k, () => loft([{z: -len * .3, w: W * 1.08, h: s * .16, y: -H * .2, n: 4}, {z: len * .26, w: W * 1.12, h: s * .16, y: -H * .2, n: 4}])), AU());
  P(b, merged('qm' + k, () => pos((u, v) => at(cap(s * .27, len * .4, 10), u, v, len * .2, Math.PI / 2))), D());
  P(b, merged('qn' + k, () => pos((u, v) => at(cyl(.001, s * .27, s * .8, 10), u, v, len * .4 + s * .55, Math.PI / 2))), GL());
  return muzzle(b, 0, 0, len * .4 + s * 1.1);
}
// Sweeping nano arm: two gold/crimson blades and a glowing three-claw emitter
export function vNano(par, s, x, y, z, up, bend, l1 = 2.4, l2 = 1.7) {
  const arm = G(); arm.position.set(x, y, z); arm.scale.setScalar(s); par.add(arm);
  P(arm, gc('vnb', () => lathe([[0, 0], [.5, 0], [.44, .22], [.26, .34], [0, .36]], 20)), D());
  const b1 = G(); b1.position.y = .4; b1.rotation.x = up; arm.add(b1);
  seg(b1, V3(0, 0, 0), V3(0, 0, l1), .36, .52, AU(), .7);
  P(b1, merged('vnh' + l1, () => [at(sph(.3, 14, 10)), at(sph(.25, 14, 10), 0, 0, l1), at(barrel(.06, l1 * .7, 8), 0, -.3, .3)]), ME());
  const b2 = G(); b2.position.z = l1; b2.rotation.x = bend; b1.add(b2);
  seg(b2, V3(0, 0, 0), V3(0, 0, l2), .3, .4, M(), .6);
  P(b2, merged('vnc' + l2, () => quad(i => at(seg0(V3(0, .16, -.05), V3(0, .3, .45), V3(0, .08, .85)), 0, 0, l2, 0, 0, i * 2.094), 3)), D());
  const tip = P(b2, gc('vnt', () => sph(.19, 14, 10)), GL(), 0, 0, l2 + .35);
  return {arm, b1, b2, tip, mz: muzzle(b2, 0, 0, l2 + .8)};
}
const seg0 = (a, b, c) => { const g1 = rod(a, b, .06, 8), g2 = rod(b, c, .05, 8); return gc('sg0' + [a.x, a.y, a.z, b.y, b.z, c.y, c.z], () => { const m = merged('sg0m' + [a.y, a.z, b.y, b.z, c.y, c.z], () => [g1, g2]); return m; }); };
// rounded triangular track unit (ground at y = 0, axis along x)
function hullPath(c, r, P_) {
  const n = c.length, p = new P_();
  c.forEach((q, i) => {
    const a = c[(i + n - 1) % n], b = c[(i + 1) % n], a0 = Math.atan2(q[1] - a[1], q[0] - a[0]) - Math.PI / 2, a1 = Math.atan2(b[1] - q[1], b[0] - q[0]) - Math.PI / 2;
    if (!i) p.moveTo(q[0] + Math.cos(a0) * r, q[1] + Math.sin(a0) * r); else p.lineTo(q[0] + Math.cos(a0) * r, q[1] + Math.sin(a0) * r);
    p.absarc(q[0], q[1], r, a0, a1, false);
  }); p.closePath(); return p;
}
export function triTracks(par, s, wid, places) {
  const k = [s, wid, places.join()].join('|'), C = [[-1.0, .36], [1.0, .36], [.0, 1.55]].map(p => p.map(v => v * s)), r = .36 * s, ax = z => z;
  const all = f => places.flatMap(([x, z]) => f().map(g => at(g, x, 0, z)));
  P(par, merged('tta' + k, () => {
    const sh = hullPath(C, r, THREE.Shape), hs = [C, r - .13 * s]; const h = hullPath(hs[0], hs[1], THREE.Path); sh.holes.push(new THREE.Path(h.getPoints(10).reverse()));
    const g = new THREE.ExtrudeGeometry(sh, {depth: wid, bevelEnabled: true, bevelThickness: .04, bevelSize: .03, bevelSegments: 2, curveSegments: 10}); g.translate(0, .03, -wid / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals();
    return all(() => [g]);
  }), D());
  P(par, merged('ttc' + k, () => { // cleats
    const pts = hullPath(C, r + .03, THREE.Shape).getSpacedPoints(24), o = [], b = cyl(.055 * s, .055 * s, wid * .95, 5);
    for (const p of pts.slice(1)) if (p.y > .1 * s) o.push(at(b, 0, p.y + .03, p.x, 0, 0, Math.PI / 2));
    return all(() => o);
  }), GR(), 0, 0, 0, 0, 0, 0, false);
  P(par, merged('ttw' + k, () => all(() => [...C.map(([z, y], i) => at(cyl(r * .72, r * .72, wid * .9, 18), 0, y + .03, z, 0, 0, Math.PI / 2)), at(cyl(r * .5, r * .5, wid * .8, 14), 0, r * .86, 0, 0, 0, Math.PI / 2)])), ME());
  P(par, merged('tth' + k, () => all(() => [at(fin([[.5 * s, -.72 * s], [.5 * s, .72 * s], [1.42 * s, .1 * s], [1.42 * s, -.1 * s]], wid * .5), 0, 0, 0)])), M());
}

// =================== ENGINEERS ===================
// Six-legged engineer: raised fore-body with two tool arms and a tail-mounted nano emitter arching overhead
export function adv_builder_bot() {
  const g = G(), body = G(); g.add(body); const hb = 2.2;
  const legs = [.7, 1.57, 2.45, -.7, -1.57, -2.45].map(a => spiderLeg(body, a, 1.05, hb, .95, 1.25, .95));
  P(body, loft([{z: -1.6, w: 1.4, h: .9, y: hb, tt: .3}, {z: -1.0, w: 2.7, h: 1.5, y: hb + .05, tt: .35, n: 2.6}, {z: .9, w: 2.6, h: 1.45, y: hb + .08, tt: .38, n: 2.6}, {z: 1.6, w: 1.4, h: .9, y: hb + .1, tt: .3}]), M());
  P(body, loft([{z: -.9, w: 1.7, h: .14, y: hb + .78, n: 4}, {z: .8, w: 1.6, h: .14, y: hb + .78, n: 4}]), GR());
  hazard(body, 1.3, .3, 0, hb + .05, -1.68, Math.PI, .1);
  // glowing feedstock cells on the back
  P(body, merged('vbc', () => both(s => [at(cap(.34, .9, 14), s * .62, hb + .98, -.55, Math.PI / 2)])), GL());
  P(body, merged('vbr', () => both(s => [-.42, 0, .42].map(z => at(tor(.37, .07, 16), s * .62, hb + .98, -.55 + z)))), D());
  // fore-body and eyed head
  const F = G(); F.position.set(0, hb + .35, 1.15); body.add(F);
  P(F, vloft([{z: -.3, w: 1.1, h: .9}, {z: .4, w: 1.45, h: 1.1, n: 2.6}, {z: 1.2, w: 1.7, h: 1.05, n: 2.6}, {z: 1.6, w: .9, h: .7}]), M(), 0, 0, 0, .12);
  const head = G(); head.position.set(0, 1.85, .35); F.add(head);
  P(head, loft([{z: -.5, w: .55, h: .5, tt: .3}, {z: -.1, w: .95, h: .7, tt: .35, n: 2.5}, {z: .5, w: .7, h: .5, tt: .3}, {z: .85, w: .2, h: .18}]), GR());
  P(head, merged('vbe', () => both(s => [at(sph(.13, 10, 8), s * .27, .1, .5), at(sph(.08, 8, 6), s * .17, .22, .28)])), GL());
  P(head, merged('vba', () => both(s => [at(fin([[0, 0], [.7, -.5], [.7, -.68], [0, -.3]], .08), s * .28, .25, -.1, 0, 0, s * -.4)])), AU());
  const arms = [-1, 1].map(s => {
    const a = G(); a.position.set(s * .85, 1.05, .05); F.add(a);
    P(a, sph(.3, 14, 10), ME()); seg(a, V3(0, 0, 0), V3(s * .5, -.35, .95), .32, .36, AU()); P(a, sph(.2, 12, 8), ME(), s * .5, -.35, .95);
    seg(a, V3(s * .5, -.35, .95), V3(s * .2, -.1, 1.9), .26, .28, GR());
    if (s > 0) P(a, merged('vbg', () => both(q => [rod(V3(.2, -.1, 1.85), V3(.2 + q * .24, -.1, 2.15), .06, 8), rod(V3(.2 + q * .24, -.1, 2.15), V3(.2 + q * .06, -.1, 2.5), .05, 8)])), D());
    else { P(a, merged('vbs', () => [at(cyl(.42, .42, .06, 24), -.2, -.1, 2.15, 0, 0, Math.PI / 2), ...quad(i => at(cyl(.001, .09, .16, 6), -.2, -.1 + Math.cos(i * .785) * .46, 2.15 + Math.sin(i * .785) * .46, i * .785), 8)]), ME()); P(a, at(cyl(.12, .12, .2, 12), -.2, -.1, 2.15, 0, 0, Math.PI / 2), D()); }
    return a;
  });
  // tail boom
  const N = vNano(body, 1.15, 0, hb + .75, -1.35, -1.75, 1.95, 2.5, 2.2);
  g.userData = {muzzle: N.mz, turret: N.arm, barrel: N.b1, nano: N.tip, anim: (t, w = 1) => {
    spiderWalk(legs, t, 4, w); body.position.y = Math.sin(t * 8) * .03 * w;
    N.arm.rotation.y = Math.sin(t * .8) * .45; N.b2.rotation.x = 1.95 + Math.sin(t * 1.3) * .15; N.tip.scale.setScalar(1 + Math.sin(t * 9) * .2);
    head.rotation.y = Math.sin(t * 1.2) * .3; arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 1.8 + i * 2) * .14; });
  }};
  return g;
}

export function adv_builder_vehicle() {
  const g = G(), h = vHover(g, {len: 9.2, W: 3.9, H: 1.15, y: 1.0, pw: 1.0, ph: .8, podX: 2.3, pods: [[-2.3, .46], [2.2, .46]]}), b = h.b;
  P(b, sph(.6, 18, 12), CAN(), 0, h.top - .22, 2.5).scale.set(1.05, .6, 1.7);
  P(b, loft([{z: -3.9, w: 2.2, h: .5, y: h.top + .1, tt: .3, n: 3}, {z: .9, w: 2.3, h: .5, y: h.top + .1, tt: .3, n: 3}, {z: 1.4, w: 1.6, h: .25, y: h.top, n: 3}]), GR());
  hazard(b, 2.2, .42, 0, h.y + .72, -4.72, Math.PI);
  for (const s of [-1, 1]) hazard(b, 1.7, .34, s * 1.9, h.y + .62, .0, s * Math.PI / 2, 0);
  // feedstock spheres in gold cages
  P(b, merged('vvs', () => [0, 1].map(i => at(sph(.62, 20, 14), 0, h.top + .62, -3.1 + i * 1.5))), GL());
  P(b, merged('vvc', () => [0, 1].flatMap(i => [at(tor(.68, .07, 24), 0, h.top + .62, -3.1 + i * 1.5), at(tor(.68, .07, 24), 0, h.top + .62, -3.1 + i * 1.5, 0, Math.PI / 2), at(tor(.72, .1, 24), 0, h.top + .5, -3.1 + i * 1.5, Math.PI / 2)])), AU());
  const T = G(); T.position.set(0, h.top + .3, .3); b.add(T);
  P(T, lathe([[0, 0], [1.15, 0], [1.1, .3], [.8, .5], [0, .52]], 26), D());
  P(T, loft([{z: -.7, w: .9, h: .7, y: .65, tt: .3}, {z: 0, w: 1.5, h: .9, y: .7, tt: .3, n: 2.6}, {z: .7, w: .9, h: .6, y: .65, tt: .3}]), M());
  const N = [-1, 1].map(s => { const n = vNano(T, 1.25, s * .62, .85, 0, -.95, 1.55, 2.5, 1.8); n.arm.rotation.y = s * .3; return n; });
  // forward cutting frame
  P(b, merged('vvf', () => both(s => [rod(V3(s * .5, 1.5, 4.0), V3(s * .95, 1.05, 5.3), .1), rod(V3(s * .95, 1.05, 5.3), V3(s * .3, .8, 5.9), .08)])), AU());
  P(b, merged('vvg', () => [at(cap(.06, .5), 0, .8, 5.95, 0, 0, Math.PI / 2)]), GL());
  g.userData = {muzzle: N[0].mz, muzzles: N.map(n => n.mz), turret: T, barrel: N[0].b1, nano: N[0].tip, anim: t => {
    hoverAnim(b, 1.8)(t); T.rotation.y = Math.sin(t * .5) * .4;
    N.forEach((n, i) => { n.b1.rotation.x = -.95 + Math.sin(t * 1.1 + i * 2) * .14; n.b2.rotation.x = 1.55 + Math.sin(t * 1.5 + i) * .15; n.tip.scale.setScalar(1 + Math.sin(t * 9 + i) * .2); });
  }};
  return g;
}

// =================== HOVER ARMOUR ===================
// glowing hover wash on the ground, outside the bobbing group
function wash(g, w, l) { const m = P(g, gc('wash', () => cyl(1, 1, .04, 36)), washMat(), 0, .03, 0); m.scale.set(w, 1, l); m.castShadow = false; }
// Ray-shaped tank: crescent wings with two lift rings
export function hover_tank() {
  const g = G(), b = G(); wash(g, 3.3, 4.3); g.add(b); const y = 1.15;
  const W = s => [[.6, 2.4], [2.5, 4.3], [3.05, 4.1], [3.5, 1.4], [3.3, -2.2], [2.3, -4.2], [1.6, -3.6], [.6, -3.2]].map(([a, c]) => [a * s, c]);
  P(b, merged('hvw', () => both(s => [at(wing(s < 0 ? W(s).reverse() : W(s), .62), 0, y + .3, 0)])), M());
  P(b, merged('hvt', () => both(s => { const p = [[2.62, 4.2], [3.1, 4.0], [3.55, 1.4], [3.35, -2.1], [3.12, -2.1], [3.3, 1.35], [2.95, 3.4]].map(([a, c]) => [a * s, c]); return [at(wing(s < 0 ? p.reverse() : p, .24), 0, y + .62, 0)]; })), AU());
  P(b, loft([{z: -4.0, w: 1.0, h: .6, y: y + .45, tt: .3}, {z: -3.2, w: 2.2, h: 1.15, y: y + .5, tt: .4, n: 2.6}, {z: .5, w: 2.4, h: 1.2, y: y + .5, tt: .42, n: 2.6}, {z: 2.6, w: 1.5, h: .75, y: y + .4, tt: .4}, {z: 3.9, w: .3, h: .2, y: y + .25}]), M2());
  P(b, merged('hvi', () => both(s => { const f = (p, d) => { const q = p.map(([a, c]) => [a * s, c]); return at(wing(s < 0 ? q.reverse() : q, .1), 0, y + d, 0); }; return [f([[1.55, 2.5], [2.5, 3.6], [2.55, 1.5], [1.6, 1.2]], .63), f([[1.6, -1.6], [2.7, -1.6], [2.35, -3.4], [1.7, -2.9]], .63)]; })), GR());
  // lift rings through the wings
  P(b, merged('hvr', () => both(s => [at(lathe([[.72, -.42], [.95, -.4], [1.0, 0], [.98, .38], [.86, .46], [.74, .38], [.72, -.42]], 30), s * 2.2, y + .32, -.2)])), GR());
  P(b, merged('hvd', () => both(s => [at(cyl(.76, .76, .1, 28), s * 2.2, y + .6, -.2)])), GL());
  P(b, merged('hvv', () => both(s => quad(i => at(wing([[-.05, .1], [.05, .1], [.09, .78], [-.09, .78]], .06), s * 2.2, y + .68, -.2, 0, i * Math.PI / 3 + .2, 0), 6))), D());
  P(b, merged('hvu', () => both(s => [at(loft([{z: -2.6, w: .7, h: .08, n: 4}, {z: 2.8, w: .7, h: .08, n: 4}]), s * 1.1, y - .08)])), GL());
  P(b, merged('hvf', () => both(s => [at(fin([[0, -2.6], [1.3, -3.6], [1.3, -4.1], [0, -3.8]], .16), s * 2.35, y + .4, 0, 0, 0, s * -.35)])), AU());
  P(b, merged('hve', () => both(s => [at(cyl(.3, .24, .5, 16), s * .55, y + .45, -3.85, Math.PI / 2)])), D()); P(b, merged('hveg', () => both(s => [at(cyl(.21, .21, .06, 14), s * .55, y + .45, -4.12, Math.PI / 2)])), GL());
  P(b, merged('hvh', () => both(s => [at(cap(.05, .5), s * 2.62, y + .38, 4.28, Math.PI / 2, 0, 1.2)])), GLY());
  const T = vGun(b, {w: 2.1, l: 2.9, h: .85, y: y + 1.0, z: -.7, n: 1, cal: .17, blen: 4.6, kind: 'plasma'});
  g.userData = {muzzle: T.mzs[0], turret: T.tur, barrel: T.bar, anim: t => { hoverAnim(b, 2.2)(t); T.tur.rotation.y = Math.sin(t * .7) * .4; }};
  return g;
}

// Three-hulled siege skimmer
export function heavy_hover_tank() {
  const g = G(), b = G(); wash(g, 5.2, 6.6); g.add(b); const y = 1.4;
  P(b, loft([{z: -6.4, w: 1.6, h: 1.0, y: y + .9, tt: .3}, {z: -5.4, w: 3.6, h: 1.9, y: y + .9, tt: .4, n: 2.6}, {z: .5, w: 3.9, h: 2.0, y: y + .9, tt: .42, n: 2.6}, {z: 4.2, w: 2.5, h: 1.3, y: y + .75, tt: .42, n: 2.6}, {z: 7.0, w: .4, h: .3, y: y + .5}]), M());
  P(b, loft([{z: -5.0, w: 2.4, h: .16, y: y + 1.88, n: 4}, {z: .6, w: 2.4, h: .16, y: y + 1.88, n: 4}, {z: 3.6, w: 1.3, h: .12, y: y + 1.5, n: 4}]), GR());
  // bridging wings and outrigger hulls
  P(b, merged('hww', () => both(s => [[2.9, .4], [-2.0, .55]].map(([z, sw]) => { const p = [[1.2, z + .8], [4.2, z + .8 - sw * 2], [4.2, z - .7 - sw * 2], [1.2, z - 1.2]].map(([a, c]) => [a * s, c]); return at(wing(s < 0 ? p.reverse() : p, .55), 0, y + .7, 0); }))), M2());
  P(b, merged('hwo', () => both(s => [at(loft([{z: -5.6, w: .7, h: .6, y: 0, tt: .2}, {z: -4.8, w: 1.5, h: 1.3, y: 0, tt: .3, n: 2.6}, {z: 1.8, w: 1.5, h: 1.25, y: 0, tt: .3, n: 2.6}, {z: 4.6, w: .3, h: .3, y: -.1}]), s * 4.3, y + .5)])), GR());
  P(b, merged('hwt', () => both(s => [at(loft([{z: -4.6, w: 1.54, h: .12, n: 4}, {z: 1.6, w: 1.54, h: .12, n: 4}, {z: 3.2, w: 1.0, h: .1, n: 4}]), s * 4.3, y + .62)])), AU());
  P(b, merged('hwu', () => [...both(s => [at(loft([{z: -4.4, w: 1.0, h: .1, n: 4}, {z: 1.8, w: 1.0, h: .1, n: 4}]), s * 4.3, y - .16)]), at(loft([{z: -4.8, w: 2.0, h: .1, n: 4}, {z: 3.4, w: 1.4, h: .1, n: 4}]), 0, y - .1)]), GL());
  P(b, merged('hwf', () => both(s => [at(fin([[0, -3.0], [2.0, -4.7], [2.0, -5.5], [0, -5.0]], .2), s * 4.3, y + 1.0, 0, 0, 0, s * -.3), at(fin([[0, -3.8], [1.5, -5.2], [1.5, -5.9], [0, -5.5]], .18), s * 1.2, y + 1.6, 0, 0, 0, s * -.25)])), AU());
  P(b, merged('hwe', () => [...both(s => [at(cyl(.42, .34, .7, 18), s * 4.3, y + .5, -5.55, Math.PI / 2)]), ...both(s => [at(cyl(.5, .4, .7, 18), s * .8, y + .9, -6.2, Math.PI / 2)])]), D());
  P(b, merged('hweg', () => [...both(s => [at(cyl(.3, .3, .06, 16), s * 4.3, y + .5, -5.92, Math.PI / 2)]), ...both(s => [at(cyl(.36, .36, .06, 16), s * .8, y + .9, -6.57, Math.PI / 2)])]), GL());
  P(b, merged('hwl', () => both(s => [at(cap(.07, .9), s * .55, y + .85, 5.4, Math.PI / 2 + .22, 0, s * .28)])), GLY());
  const T = vGun(b, {w: 3.5, l: 5.0, h: 1.5, y: y + 1.85, z: -1.2, n: 2, gap: 1.0, cal: .26, blen: 6.8, kind: 'plasma', mat: M2()});
  const S = [-1, 1].map(s => vGun(b, {w: 1.25, l: 1.8, h: .7, x: s * 4.3, y: y + 1.1, z: -.4, n: 1, cal: .11, blen: 2.8, fins: false, mat: M()}));
  const q = [-1, 1].map(s => quiver(T.tur, 2, 2, .36, 2.0, s * 1.95, .95, -.5, -.15));
  g.userData = {muzzle: T.mzs[0], muzzles: [...T.mzs, ...S.flatMap(s => s.mzs), ...q], turret: T.tur, turrets: S.map(s => s.tur), barrel: T.bar, anim: t => { hoverAnim(b, 1.5)(t); T.tur.rotation.y = Math.sin(t * .45) * .35; S.forEach((s, i) => { s.tur.rotation.y = Math.sin(t * .9 + i * 2) * .6; }); }};
  return g;
}

// =================== SEA-FLOOR ARMOUR ===================
export function vTubes(par, n, r, len, x, y, z) {
  const k = [n, r, len].join(), ys = quad(i => (i - (n - 1) / 2) * r * 2.6, n), b = G(); b.position.set(x, y, z); par.add(b);
  P(b, merged('vtb' + k, () => ys.map(v => at(lathe([[r * .8, 0], [r * 1.1, 0], [r * 1.18, len * .5], [r * 1.05, len], [r * .8, len], [r * .8, 0]], 18), 0, v, 0, Math.PI / 2))), D());
  P(b, merged('vtn' + k, () => ys.map(v => at(cap(r * .66, len * .6, 12), 0, v, len * .56, Math.PI / 2))), GL());
  P(b, merged('vtr' + k, () => ys.map(v => at(tor(r * 1.14, r * .16, 18), 0, v, len * .8))), AU());
  return muzzle(b, 0, 0, len + .3);
}
export function amphibious_tank() {
  const g = G(), y = 1.95;
  triTracks(g, .82, .72, [[-1.72, 2.35], [1.72, 2.35], [-1.72, -2.35], [1.72, -2.35]]);
  P(g, merged('avx', () => both(s => [2.35, -2.35].map(z => at(cyl(.24, .24, .9, 14), s * 1.35, 1.26, z, 0, 0, Math.PI / 2)))), ME());
  P(g, loft([{z: -4.8, w: .3, h: .5, y: y + .1}, {z: -3.6, w: 1.9, h: 1.1, y, tt: .2}, {z: -1.0, w: 3.0, h: 1.5, y, tt: .25, n: 2.5}, {z: 1.8, w: 2.9, h: 1.4, y, tt: .28, n: 2.5}, {z: 3.8, w: 1.7, h: .85, y: y - .08, tt: .25}, {z: 4.9, w: .4, h: .25, y: y - .15}]), M());
  P(g, merged('avk', () => both(s => { const p = [[1.1, 1.4], [2.75, -.4], [2.75, -1.1], [1.1, -1.5]].map(([a, c]) => [a * s, c]); return [at(wing(s < 0 ? p.reverse() : p, .24), 0, y + .02, 0)]; })), AU());
  P(g, loft([{z: -3.2, w: 1.2, h: .14, y: y + .62, n: 4}, {z: 2.2, w: 1.6, h: .14, y: y + .68, n: 4}, {z: 3.4, w: .9, h: .1, y: y + .44, n: 4}]), GR());
  P(g, merged('avp', () => both(s => quad(i => at(sph(.11, 10, 8), s * (1.28 - i * .17), y + .24, 2.1 + i * .5), 3))), GL());
  P(g, merged('avh', () => both(s => [at(cap(.05, .45), s * .42, y - .02, 4.35, Math.PI / 2 + .2, 0, s * .35)])), GLY());
  const t = [-1, 1].map(s => vTubes(g, 1, .24, 2.4, s * 1.12, y - .42, 1.9));
  // dorsal sail with snorkel intake
  P(g, fin([[0, -1.9], [1.9, -3.0], [2.1, -3.3], [2.0, -3.9], [0, -3.7]], .4), M2(), 0, y + .5);
  P(g, merged('avs', () => [at(cyl(.13, .15, 1.5, 12), 0, 0, 0), at(cap(.17, .3, 12), 0, .78, .12, Math.PI / 2)]), ME(), 0, y + 2.9, -3.4);
  P(g, merged('avsg', () => [at(sph(.08, 8, 6), 0, .8, .42)]), GL(), 0, y + 2.9, -3.4);
  // tail screw ring
  P(g, lathe([[.52, -.2], [.64, -.2], [.68, 0], [.6, .24], [.52, .24], [.52, -.2]], 24), GR(), 0, y + .05, -4.75, Math.PI / 2);
  const r = G(); r.position.set(0, y + .05, -4.75); g.add(r); P(r, merged('avr', () => [at(sph(.15, 10, 8)), ...quad(i => at(at(wing([[-.1, .06], [.08, .06], [.2, .5], [-.12, .5]], .05), 0, 0, 0, Math.PI / 2 + .4), 0, 0, 0, 0, 0, i * 1.257), 5)]), AU());
  const T = vGun(g, {w: 1.9, l: 2.7, h: .8, y: y + .62, z: -.1, cal: .13, blen: 3.9, fins: false});
  P(g, tor(.82, .12, 26), D(), 0, y + .7, -.1, Math.PI / 2);
  g.userData = {muzzle: T.mzs[0], muzzles: [...T.mzs, ...t], turret: T.tur, barrel: T.bar, anim: q => { T.tur.rotation.y = Math.sin(q * .7) * .45; r.rotation.z = q * 8; }};
  return g;
}

export function heavy_amphibious_tank() {
  const g = G(), y = 2.9;
  triTracks(g, 1.2, 1.15, [[-2.95, 4.0], [2.95, 4.0], [-3.1, 0], [3.1, 0], [-2.95, -4.0], [2.95, -4.0]]);
  P(g, merged('hvx', () => both(s => [4, 0, -4].map(z => at(cyl(.36, .36, 1.5, 16), s * 2.35, 1.85, z, 0, 0, Math.PI / 2)))), ME());
  P(g, loft([{z: -8.0, w: .5, h: .8, y: y + .2}, {z: -6.2, w: 3.4, h: 1.9, y, tt: .2}, {z: -2.0, w: 5.2, h: 2.5, y, tt: .25, n: 2.5}, {z: 2.8, w: 5.0, h: 2.4, y, tt: .28, n: 2.5}, {z: 6.0, w: 3.0, h: 1.5, y: y - .12, tt: .25}, {z: 8.0, w: .7, h: .4, y: y - .25}]), M());
  P(g, merged('hvk', () => both(s => { const p = [[1.8, 2.4], [4.7, -.6], [4.7, -1.8], [1.8, -2.6]].map(([a, c]) => [a * s, c]); return [at(wing(s < 0 ? p.reverse() : p, .36), 0, y + .15, 0)]; })), AU());
  P(g, loft([{z: -5.6, w: 1.9, h: .2, y: y + 1.05, n: 4}, {z: 3.4, w: 2.7, h: .2, y: y + 1.12, n: 4}, {z: 5.6, w: 1.4, h: .14, y: y + .7, n: 4}]), GR());
  P(g, merged('hvp', () => both(s => quad(i => at(sph(.16, 10, 8), s * (2.2 - i * .24), y + .42, 3.4 + i * .75), 4))), GL());
  P(g, merged('hvhl', () => both(s => [at(cap(.08, .7), s * .72, y - .05, 7.05, Math.PI / 2 + .2, 0, s * .35)])), GLY());
  const t = [-1, 1].map(s => vTubes(g, 2, .34, 3.6, s * 2.0, y - .6, 3.0));
  P(g, merged('hvs', () => [at(fin([[0, -3.4], [2.9, -5.0], [3.2, -5.5], [3.0, -6.7], [0, -6.4]], .62), 0, y + .8, 0), ...both(s => [at(fin([[0, -4.6], [1.6, -6.0], [1.6, -6.7], [0, -6.3]], .22), s * 1.0, y + .6, 0, 0, 0, s * -.75)])]), M2());
  P(g, merged('hvsn', () => [0, 1].flatMap(i => [at(cyl(.18, .2, 2.0, 12), 0, y + 4.4, -5.7 - i * .55), at(cap(.23, .4, 12), 0, y + 5.4, -5.55 - i * .55, Math.PI / 2)])), ME());
  P(g, merged('hvsg', () => both(s => [at(cap(.07, 1.4), s * .34, y + 2.7, -5.4, .5)])), GL());
  P(g, merged('hvrg', () => both(s => [at(lathe([[.7, -.3], [.86, -.3], [.92, 0], [.82, .34], [.7, .34], [.7, -.3]], 26), s * 1.15, y + .05, -7.0, Math.PI / 2)])), GR());
  const rot = [-1, 1].map(s => { const r = G(); r.position.set(s * 1.15, y + .05, -7.0); g.add(r); P(r, merged('hvrb', () => [at(sph(.2, 10, 8)), at(barrel(.1, 1.8, 8)), ...quad(i => at(at(wing([[-.14, .08], [.1, .08], [.26, .66], [-.16, .66]], .07), 0, 0, 0, Math.PI / 2 + .4), 0, 0, 0, 0, 0, i * 1.257), 5)]), AU()); return r; });
  const T = vGun(g, {w: 3.2, l: 4.6, h: 1.35, y: y + 1.05, z: -.2, n: 2, gap: .85, cal: .19, blen: 5.6, mat: M2()});
  P(g, tor(1.4, .2, 30), D(), 0, y + 1.15, -.2, Math.PI / 2);
  const q = quiver(T.tur, 3, 2, .34, 1.9, 0, 1.55, -.9, -.5);
  g.userData = {muzzle: T.mzs[0], muzzles: [...T.mzs, ...t, q], turret: T.tur, barrel: T.bar, anim: k => { T.tur.rotation.y = Math.sin(k * .5) * .4; for (const r of rot) r.rotation.z = k * 7; }};
  return g;
}

// =================== ELECTRONIC WARFARE ===================
export function radar_vehicle() {
  const g = G(), h = vHover(g, {len: 7.4, W: 3.0, H: .95, y: .95, pw: .85, ph: .65}), b = h.b;
  P(b, sph(.55, 16, 12), CAN(), 0, h.top - .16, 1.9).scale.set(1, .55, 1.6);
  P(b, loft([{z: -2.9, w: 1.4, h: .5, y: h.top + .15, tt: .3}, {z: -2.2, w: 2.0, h: .9, y: h.top + .2, tt: .35, n: 2.6}, {z: .4, w: 1.9, h: .8, y: h.top + .18, tt: .35, n: 2.6}, {z: 1.0, w: 1.0, h: .4, y: h.top + .05}]), GR());
  P(b, merged('vrl', () => both(s => quad(i => at(cap(.05, .35), s * .86, h.top + .28, -1.7 + i * .6, Math.PI / 2), 3))), GL());
  P(b, merged('vrm', () => [at(lathe([[0, 0], [.55, 0], [.3, .4], [.2, 1.0], [.26, 1.2], [0, 1.2]], 20), 0, h.top + .5, -.9)]), D());
  const S = G(); S.position.set(0, h.top + 2.9, -.9); b.add(S);
  // open crescent frame holding a dish, counter-weighted by a glowing emitter
  P(S, gc('vrd', () => lathe([[0, 0], [.8, .1], [1.45, .42], [1.62, .62], [1.55, .68], [.8, .28], [0, .18]], 34)), AU(), 0, 0, -.3, Math.PI / 2 - .12);
  P(S, tor(1.72, .13, 40), GR(), 0, .07, .28, -.12);
  P(S, merged('vrs', () => [rod(V3(0, -1.65, .2), V3(0, -1.2, 0), .16), ...quad(i => rod(V3(Math.cos(i * 2.094 + .52) * 1.5, Math.sin(i * 2.094 + .52) * 1.5, .3), V3(0, 0, 1.45), .05, 8), 3)]), ME());
  P(S, sph(.2, 14, 10), GL(), 0, .05, 1.5); P(S, tor(1.02, .05, 32), GL(), 0, .02, -.02, -.12);
  P(S, merged('vrf', () => both(s => [at(wing([[0, .3], [s * .9, -.5], [s * .9, -.9], [0, -.5]].slice()[s < 0 ? 'reverse' : 'slice'](), .12), s * 1.65, .05, 0)])), M());
  g.userData = {turret: S, spin: 1.6, muzzle: muzzle(S, 0, 0, 1.6), anim: t => { hoverAnim(b, 2)(t); S.rotation.y = t * 1.6; }};
  return g;
}

export function jammer_vehicle() {
  const g = G(), h = vHover(g, {len: 7.4, W: 3.1, H: 1.0, y: .95, pw: .9, ph: .7, pods: [[-1.8, .46], [1.8, .46]]}), b = h.b;
  P(b, sph(.5, 16, 12), CAN(), 0, h.top - .16, 2.0).scale.set(1, .55, 1.7);
  const y0 = h.top, z0 = -.8;
  P(b, gc('vjb', () => lathe([[0, 0], [1.3, 0], [1.2, .3], [.8, .6], [0, .62]], 28)), D(), 0, y0 - .05, z0);
  // tall two-pronged emitter with arcs of light between the prongs
  const S = G(); S.position.set(0, y0 + .5, z0); b.add(S);
  for (const s of [-1, 1]) { seg(S, V3(s * .3, 0, 0), V3(s * 1.0, 1.3, 0), .55, .42, M(), .8); seg(S, V3(s * 1.0, 1.2, 0), V3(s * .62, 3.4, 0), .5, .4, GR(), .5); }
  P(S, merged('vjk', () => both(s => [at(sph(.27, 14, 10), s * 1.0, 1.25, 0)])), ME());
  P(S, merged('vjf', () => both(s => [at(fin([[0, .1], [1.3, -.5], [1.3, -.8], [0, -.5]], .1), s * 1.05, 1.3, -.1, 0, 0, s * -.5)])), AU());
  const arcs = [1.45, 2.0, 2.55, 3.1].map((y, i) => P(S, gc('vja' + i, () => cap(.06 - i * .006, 1.35 - i * .2, 8)), i % 2 ? GLY() : GL(), 0, y, 0, 0, 0, Math.PI / 2));
  const orb = P(S, gc('vjo', () => sph(.36, 18, 12)), GL(), 0, .75, 0);
  const rings = [1.55, 1.2].map((r, i) => P(b, gc('vjr' + i, () => tor(r, .06, 40)), i ? GLY() : GL(), 0, y0 + 2.0 + i * 1.2, z0, Math.PI / 2));
  g.userData = {turret: S, spin: .9, muzzle: muzzle(S, 0, 3.4, 0), anim: t => {
    hoverAnim(b, 1.8)(t); S.rotation.y = t * .9; orb.scale.setScalar(1 + Math.sin(t * 6) * .12);
    arcs.forEach((a, i) => { a.position.y = 1.35 + ((i * .5 + t * .8) % 2); a.scale.y = 1 - (a.position.y - 1.35) * .22; });
    rings.forEach((r, i) => { r.rotation.x = Math.PI / 2 + Math.sin(t * 1.3 + i * 2) * .25; r.rotation.y = Math.cos(t * 1.1 + i * 2) * .25; });
  }};
  return g;
}

// =================== APEX (T4) ===================
// Commander Mk IV: towering blade-winged command walker. Same family as Mk I-III (rail lance, energy claw, V visor).
export function commander_t4() {
  const g = G(), body = G(); g.add(body);
  const legs = [-1, 1].map(s => vLeg(body, s * 2.35, 9.4, 2.4));
  for (const l of legs) { // layered thigh and shin blades
    const K = l.knee.position;
    P(l.hip, merged('d4t', () => [at(loft([{z: 0, w: .7, h: .25, n: 3}, {z: 1.0, w: 1.7, h: .5, n: 3}, {z: 3.4, w: 1.3, h: .4, n: 3}, {z: 4.2, w: .3, h: .2, n: 3}]), 0, .35, .95, Math.PI / 2 - .67)]), GR());
    P(l.hip, merged('d4tg', () => [at(cap(.09, 1.7), 0, -1.35, 2.52, -.67)]), GL());
    P(l.knee, merged('d4k', () => [at(fin([[-.5, .3], [1.7, -.2], [1.5, -.7], [-.8, -.35]], .35), 0, .2, .75), at(loft([{z: 0, w: 1.0, h: .3, n: 3}, {z: .8, w: 1.35, h: .4, n: 3}, {z: 3.0, w: .7, h: .3, n: 3}, {z: 3.7, w: .2, h: .15, n: 3}]), 0, .1, .75, Math.PI / 2 + .67)]), AU());
  }
  P(body, vloft([{z: 8.4, w: 3.2, h: 2.2}, {z: 9.5, w: 5.2, h: 2.9, n: 2.6}, {z: 10.5, w: 3.2, h: 2.1}]), GR());
  P(body, merged('d4s', () => [at(wing([[-.7, .6], [.7, .6], [.5, -1.4], [0, -2.3], [-.5, -1.4]], .3), 0, 9.2, 1.5, -Math.PI / 2 - .15), ...both(s => [at(fin([[.4, .4], [-.2, -1.2], [-2.6, -2.2], [-3.2, -1.9], [-1.4, .2]], .24), s * 1.4, 9.2, -1.0, 0, 0, s * .12)])]), AU());
  const T = G(); body.add(T);
  P(T, merged('d4w', () => quad(i => at(cyl(1.25 - i * .06, 1.35 - i * .06, .42, 22), 0, 10.4 + i * .46, 0), 3)), ME());
  P(T, vloft([{z: 11.2, w: 2.8, h: 2.3}, {z: 12.4, w: 4.6, h: 3.1, n: 2.5}, {z: 14.4, w: 7.4, h: 4.0, n: 2.5}, {z: 15.7, w: 7.0, h: 3.5, n: 2.5}, {z: 16.5, w: 3.8, h: 2.2}]), M());
  // layered chest plates and core
  P(T, merged('d4c', () => both(s => [at(seg4(), 0, 0, 0, 0, 0, 0, s, 1, 1)])), GR());
  P(T, merged('d4cc', () => both(s => [at(cap(.17, 2.9), s * 1.1, 13.3, 1.78, -.27, 0, s * .72), at(cap(.12, 2.1), s * .85, 12.2, 1.5, -.25, 0, s * .72)])), AU());
  P(T, merged('d4cr', () => [at(tor(.78, .16, 30), 0, 14.4, 2.02, -.12)]), D()); P(T, sph(.68, 20, 14), GL(), 0, 14.4, 1.9).scale.set(1, 1, .5);
  P(T, merged('d4cg', () => both(s => quad(i => at(cap(.07, .9 - i * .15), s * (2.0 + i * .1), 14.95 - i * .42, 1.86 - i * .05, 0, s * .2, Math.PI / 2 - s * .25), 3))), GLY());
  // pointed helm, V visor, five-blade crest
  const head = G(); head.position.set(0, 16.9, .75); head.scale.setScalar(1.4); T.add(head);
  P(head, sph(.75, 16, 12), ME());
  P(head, loft([{z: -1.3, w: 1.2, h: 1.1, y: .75, tt: .3}, {z: -.4, w: 1.8, h: 1.7, y: .8, tt: .35, n: 2.4}, {z: .8, w: 1.5, h: 1.25, y: .7, tt: .4}, {z: 1.9, w: .3, h: .3, y: .38}]), GR());
  P(head, merged('d4v', () => both(s => [at(cap(.11, .85), s * .37, .92, 1.12, -.3, 0, s * 1.0)])), GL());
  P(head, merged('d4cre', () => [at(fin([[0, .4], [2.1, -1.4], [2.2, -2.0], [0, -1.1]], .2), 0, 1.45, 0), ...both(s => [at(fin([[0, .1], [1.7, -1.4], [1.7, -1.9], [0, -.9]], .18), s * .5, 1.25, -.1, 0, 0, s * -.42), at(fin([[0, 0], [1.2, -1.3], [1.2, -1.7], [0, -.8]], .16), s * .75, .9, -.2, 0, 0, s * -.95)])]), AU());
  const mzs = [], turrets = [];
  for (const s of [-1, 1]) {
    // swept triple shoulder blades with a ball-mounted plasma gun on top
    P(T, merged('d4sh' + s, () => [at(loft([{z: 0, w: 1.6, h: 1.5}, {z: 1.0, w: 2.8, h: 1.9, n: 2.5}, {z: 3.0, w: 2.2, h: 1.3, n: 2.5}, {z: 4.6, w: .5, h: .4}]), s * 2.7, 15.8, .2, .05, s * 2.15, 0)]), M());
    P(T, merged('d4sb' + s, () => quad(i => at(fin([[0, .7 - i * .2], [3.4 - i * .7, -2.0], [3.5 - i * .7, -2.8], [0, -1.2]], .28), s * (4.0 - i * .1), 15.6 - i * .7, -.9 - i * .1, 0, 0, s * (-.55 - i * .35)), 3)), AU());
    P(T, merged('d4sa' + s, () => [at(sph(1.0, 18, 12), s * 4.1, 14.7, .1), rod(V3(s * 4.2, 14.4, .1), V3(s * 4.6, 11.9, .7), .6, 16), at(sph(.75, 16, 12), s * 4.6, 11.7, .7)]), ME());
    P(T, merged('d4sp' + s, () => [at(loft([{z: 0, w: .7, h: .5, n: 2.6}, {z: .6, w: 1.5, h: 1.4, n: 2.6}, {z: 2.0, w: 1.3, h: 1.2, n: 2.6}, {z: 2.4, w: .6, h: .5}]), s * 4.25, 14.3, .15, Math.PI / 2 - .2, 0, 0)]), GR());
    const q = vGun(T, {w: 1.7, l: 2.5, h: .9, x: s * 3.5, y: 16.5, z: .3, n: 2, gap: .5, cal: .12, blen: 3.4, mat: GR(), fins: false}); turrets.push(q.tur); mzs.push(...q.mzs);
  }
  // great rail lance (right arm)
  const lance = G(); lance.position.set(-4.7, 11.4, .8); T.add(lance);
  P(lance, loft([{z: -2.8, w: .9, h: 1.0, n: 2.6}, {z: -1.8, w: 1.9, h: 2.2, n: 2.6, tt: .3}, {z: 1.8, w: 1.75, h: 2.0, n: 2.6, tt: .3}, {z: 2.6, w: 1.1, h: 1.2}]), M());
  P(lance, merged('d4lr', () => both(s => [at(loft([{z: 1.2, w: .36, h: 1.25, n: 4}, {z: 9.6, w: .34, h: 1.1, n: 4}, {z: 10.8, w: .14, h: .4, n: 4}]), s * .5)])), D());
  P(lance, merged('d4lg', () => quad(i => at(tor(.78, .13, 20), 0, 0, 2.9 + i * .92), 8)), GL());
  P(lance, gc('d4lc', () => cap(.15, 7.8).rotateX(Math.PI / 2)), GLY(), 0, 0, 5.8);
  P(lance, merged('d4lf', () => [at(fin([[0, 1.4], [-1.9, -.8], [-1.9, -2.2], [0, -2.0]], .24), 0, -.9, .2), at(fin([[0, .8], [1.1, -1.0], [1.1, -2.0], [0, -1.8]], .24), 0, .85, .2)]), AU());
  mzs.unshift(muzzle(lance, 0, 0, 11.0));
  // energy scythe claw (left arm)
  const claw = G(); claw.position.set(4.7, 11.4, .8); T.add(claw);
  P(claw, loft([{z: -2.0, w: .9, h: 1.0, n: 2.6}, {z: -1.2, w: 1.7, h: 1.9, n: 2.6, tt: .3}, {z: 1.9, w: 1.6, h: 1.75, n: 2.6, tt: .3}, {z: 2.6, w: 1.0, h: 1.1}]), M());
  P(claw, merged('d4cb', () => [at(sph(.62, 16, 12), 0, 0, 2.7), ...quad(i => at(fin([[0, -.3], [.75, 1.4], [.35, 3.2], [-.1, 3.7], [.1, 1.5], [-.3, .1]], .22), 0, .25, 2.8, 0, 0, i * 2.094), 3)]), GR());
  P(claw, merged('d4cbg', () => quad(i => at(rod(V3(0, .92, 1.4), V3(0, .5, 3.1), .09, 8), 0, 0, 2.8, 0, 0, i * 2.094), 3)), GL());
  P(claw, sph(.42, 14, 10), GL(), 0, 0, 3.7); mzs.push(muzzle(claw, 0, 0, 4.6));
  // back: core spine, fan of blade-wings, twin beam cannons, missile quivers
  P(T, vloft([{z: 11.8, w: 1.8, h: 1.2, y: 1.9}, {z: 13, w: 2.8, h: 2.0, y: 2.2, n: 2.6}, {z: 15.6, w: 3.4, h: 2.2, y: 2.3, n: 2.6}, {z: 16.6, w: 2.0, h: 1.3, y: 2.1}]), GR());
  P(T, merged('d4bs', () => quad(i => at(cap(.12, .9), 0, 12.9 + i * .8, -3.36, 0, 0, Math.PI / 2), 4)), GL());
  P(T, merged('d4bw', () => both(s => quad(i => at(fin([[0, .5], [5.6 - i * .9, -1.5], [6.4 - i * .9, -2.4], [5.2 - i * .9, -2.3], [0, -.9]], .22), s * (1.2 + i * .15), 15.4 - i * .95, -2.6, 0, 0, s * (-.5 - i * .42)), 4))), M2());
  P(T, merged('d4bg', () => both(s => quad(i => { const a = -.5 - i * .42, L = 5.2 - i * .9; return at(rod(V3(0, .9, -.35), V3(0, L, -1.95), .08, 8), s * (1.2 + i * .15), 15.4 - i * .95, -2.42, 0, 0, s * a); }, 4))), GL());
  for (const s of [-1, 1]) {
    const c = G(); c.position.set(s * 2.35, 17.55, -1.6); T.add(c);
    P(c, merged('d4c1', () => [at(loft([{z: -2.4, w: .9, h: .8, tt: .3}, {z: -1.6, w: 1.4, h: 1.25, tt: .35, n: 2.6}, {z: 1.4, w: 1.3, h: 1.15, tt: .35, n: 2.6}, {z: 2.1, w: .7, h: .65}])), at(cyl(.3, .45, 1.6, 14), 0, -1.0, -.4)]), GR());
    P(c, merged('d4c2', () => [at(barrel(.27, 6.2), 0, 0, 1.6), at(barrel(.42, 1.2), 0, 0, 1.6)]), ME()); P(c, merged('d4c3', () => quad(i => at(tor(.44, .1, 18), 0, 0, 3.4 + i * .95), 4)), GL());
    P(c, at(lathe([[.2, 0], [.42, 0], [.54, .4], [.42, .85], [.2, .9], [.2, 0]], 18), 0, 0, 7.4, Math.PI / 2), D());
    mzs.push(muzzle(c, 0, 0, 8.5)); mzs.push(quiver(T, 2, 3, .5, 2.6, s * 3.4, 17.6, -2.4, -.55, s * .12));
  }
  const ring = G(); ring.position.set(0, 18.2, -.6); T.add(ring);
  P(ring, merged('d4r1', () => quad(i => { const a = i / 5 * Math.PI * 2; return at(loft([{z: -.9, w: .15, h: .15}, {z: 0, w: 1.0, h: .5, n: 2}, {z: .9, w: .15, h: .15}]), Math.cos(a) * 5.6, Math.sin(a * 2) * .3, Math.sin(a) * 5.6, 0, -a, 0); }, 5)), GR());
  P(ring, merged('d4r2', () => quad(i => { const a = i / 5 * Math.PI * 2; return at(sph(.26, 12, 8), Math.cos(a) * 5.6, Math.sin(a * 2) * .3 - .14, Math.sin(a) * 5.6); }, 5)), GL());
  P(ring, merged('d4r3', () => quad(i => { const a = i / 5 * Math.PI * 2; return at(fin([[0, .4], [.8, -.4], [.8, -.8], [0, -.4]], .12), Math.cos(a) * 5.6, Math.sin(a * 2) * .3 + .2, Math.sin(a) * 5.6, 0, -a, 0); }, 5)), AU());
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T, turrets, barrel: lance, anim: (t, w = 1) => {
    body.position.y = walkLegs(legs, t, 2.0, .26, w, true);
    T.rotation.y = Math.sin(t * .7) * .12; head.rotation.y = Math.sin(t * .9) * .25; lance.rotation.x = Math.sin(t * .6) * .05; claw.rotation.x = Math.sin(t * 1.1) * .1; claw.rotation.z = Math.sin(t * .8) * .3;
    ring.rotation.y = t * .9; turrets.forEach((q, i) => { q.rotation.y = Math.sin(t * .9 + i * 2) * .5; });
  }};
  return g;
}
const seg4 = () => gc('seg4', () => loft([{z: 0, w: 1.5, h: .3, n: 3}, {z: .4, w: 2.0, h: .5, n: 3}, {z: 2.3, w: 1.5, h: .45, n: 3}, {z: 2.8, w: .7, h: .25, n: 3}]).rotateX(Math.PI / 2 - .12).rotateZ(-.22).translate(1.75, 15.7, 1.62));

// Colossal four-legged centaur walker, ~28 m
export function apex_walker() {
  const g = G(), body = G(); g.add(body); const hb = 10.5;
  const legs = [.72, 2.42, -.72, -2.42].map(a => spiderLeg(body, a, 3.4, hb, 4.8, 5.2, 4.4, M(), .42));
  for (const l of legs) {
    P(l.hip, merged('e4h', () => [at(loft([{z: 0, w: .8, h: .4, n: 3}, {z: 1.4, w: 2.6, h: .9, n: 3}, {z: 4.6, w: 1.9, h: .7, n: 3}, {z: 6.4, w: .4, h: .3, n: 3}]), 0, 1.7, .3, -.745)]), GR());
    P(l.hip, merged('e4hg', () => both(s => [at(cap(.13, 2.6), s * 1.35, 2.3, 2.6, Math.PI / 2 - .745)])), GL());
    P(l.knee, merged('e4k', () => [at(fin([[-1.2, 1.2], [3.6, 1.0], [3.4, .1], [-.6, -.6]], .5), 0, .5, .4), at(loft([{z: 0, w: 1.6, h: .5, n: 3}, {z: 1.6, w: 2.0, h: .6, n: 3}, {z: 8.0, w: .9, h: .4, n: 3}, {z: 9.6, w: .2, h: .2, n: 3}]), 0, -.6, 1.25, Math.PI / 2 - .14)]), AU());
    P(l.knee, merged('e4f', () => [at(sph(.75, 16, 12), 0, -14.2, 2.06), ...[-1.2, 0, 1.2, Math.PI].map(a => at(loft([{z: 0, w: .7, h: .8, n: 2.6}, {z: 1.6, w: .5, h: .5, y: -.35, n: 2.6}, {z: 2.3, w: .15, h: .15, y: -.55}]), 0, -14.33, 2.1, 0, a, 0))]), D());
  }
  // slung abdomen with reactor rings
  P(body, loft([{z: -9.6, w: 1.2, h: .9, y: hb + 1.4, tt: .3}, {z: -7.6, w: 4.6, h: 3.4, y: hb + .9, tt: .3, n: 2.5}, {z: -2.5, w: 7.0, h: 4.8, y: hb + .3, tt: .35, n: 2.5}, {z: 2.6, w: 6.6, h: 4.6, y: hb + .3, tt: .35, n: 2.5}, {z: 5.2, w: 4.2, h: 3.0, y: hb + .4, tt: .35}, {z: 6.6, w: 1.4, h: 1.0, y: hb + .3}]), M());
  P(body, loft([{z: -7.4, w: 2.4, h: .3, y: hb + 2.55, n: 4}, {z: -2.5, w: 3.9, h: .3, y: hb + 2.72, n: 4}, {z: 2.4, w: 3.7, h: .3, y: hb + 2.6, n: 4}]), GR());
  P(body, merged('e4r', () => [[-7.0, 2.55, 1.95, .95], [-5.7, 2.95, 2.25, .75], [-4.4, 3.3, 2.5, .55]].map(([z, a, b, c]) => at(tor(1, .055, 40), 0, hb + c - .05, z, 0, 0, 0, a, b, 2.2))), GL());
  P(body, merged('e4s', () => both(s => quad(i => at(fin([[0, .8], [2.6 - i * .4, -1.0], [2.6 - i * .4, -1.8], [0, -1.0]], .3), s * 1.5, hb + 2.4, -2.8 - i * 1.6, 0, 0, s * -.4), 4))), AU());
  P(body, merged('e4b', () => both(s => [at(cap(.3, 2.2), s * 1.3, hb - 2.0, 1.2, Math.PI / 2)])), GL());
  const T = G(); T.position.set(0, hb + 2.4, 1.6); body.add(T); // upright torso; heights below are relative to its base
  P(T, merged('e4w', () => quad(i => at(cyl(2.0 - i * .12, 2.15 - i * .12, .6, 24), 0, .1 + i * .6, 0), 4)), ME());
  P(T, vloft([{z: 1.6, w: 3.8, h: 3.2}, {z: 3.4, w: 6.0, h: 4.4, n: 2.5}, {z: 6.2, w: 9.6, h: 5.4, n: 2.5}, {z: 8.0, w: 9.0, h: 4.8, n: 2.5}, {z: 9.2, w: 4.6, h: 3.0}]), M());
  P(T, merged('e4c', () => both(s => [at(seg4().clone().scale(1.35, 1.35, 1.35).translate(0, -13.4, .15), 0, 0, 0, 0, 0, 0, s, 1, 1)])), GR());
  P(T, merged('e4cc', () => both(s => quad(i => at(cap(.2, 3.4 - i * .7), s * (1.45 - i * .25), 5.0 - i * 1.0, 2.5 - i * .27, -.27, 0, s * .72), 3))), AU());
  // chest beam: the main weapon
  const chest = G(); chest.position.set(0, 6.7, 2.4); T.add(chest);
  P(chest, merged('e4cb', () => [at(sph(1.2, 22, 14)), at(lathe([[.8, 0], [1.2, 0], [1.4, .9], [1.15, 2.2], [.85, 2.3], [.8, 0]], 26), 0, 0, .3, Math.PI / 2)]), D());
  P(chest, merged('e4cg', () => [at(cyl(.84, .84, .2, 24), 0, 0, 2.3, Math.PI / 2), at(tor(1.36, .12, 28), 0, 0, 1.0), at(tor(1.34, .12, 28), 0, 0, 1.6)]), GL());
  const mzs = [muzzle(chest, 0, 0, 2.8)], turrets = [];
  // narrow head with a swept crown
  const head = G(); head.position.set(0, 9.3, .7); T.add(head);
  P(head, loft([{z: -1.6, w: 1.4, h: 1.3, y: .8, tt: .3}, {z: -.4, w: 2.3, h: 2.0, y: .9, tt: .35, n: 2.4}, {z: 1.2, w: 1.8, h: 1.4, y: .75, tt: .4}, {z: 2.9, w: .35, h: .35, y: .3}]), GR());
  P(head, merged('e4hv', () => both(s => [at(cap(.13, 1.1), s * .46, 1.02, 1.6, -.3, 0, s * 1.0), at(sph(.13, 8, 6), s * .75, 1.35, .7)])), GL());
  P(head, merged('e4hc', () => [at(fin([[0, .5], [2.9, -1.9], [3.0, -2.6], [0, -1.3]], .26), 0, 1.7, 0), ...both(s => [0, 1].map(i => at(fin([[0, .1], [2.4 - i * .7, -1.9], [2.4 - i * .7, -2.5], [0, -1.1]], .22), s * (.6 + i * .3), 1.45 - i * .45, -.1, 0, 0, s * (-.4 - i * .5))))]), AU());
  for (const s of [-1, 1]) {
    P(T, merged('e4sh' + s, () => [at(loft([{z: 0, w: 2.2, h: 2.0}, {z: 1.4, w: 4.0, h: 2.8, n: 2.5}, {z: 4.0, w: 3.2, h: 2.0, n: 2.5}, {z: 6.2, w: .6, h: .5}]), s * 3.4, 8.2, .3, .05, s * 2.1, 0)]), M());
    P(T, merged('e4sb' + s, () => quad(i => at(fin([[0, .9 - i * .2], [6.2 - i * 1.2, -2.8], [6.6 - i * 1.2, -4.0], [0, -1.6]], .36), s * (4.6 + i * .15), 8.0 - i * 1.0, -1.4, 0, 0, s * (-.45 - i * .4)), 4)), M2());
    P(T, merged('e4sg' + s, () => quad(i => at(rod(V3(0, 1.0, -.7), V3(0, 5.5 - i * 1.15, -3.0), .1, 8), s * (4.6 + i * .15), 8.0 - i * 1.0, -1.15, 0, 0, s * (-.45 - i * .4)), 4)), GL());
    P(T, merged('e4a' + s, () => [at(sph(1.4, 20, 14), s * 5.4, 6.6, .2), rod(V3(s * 5.5, 6.2, .2), V3(s * 6.4, 2.9, 1.4), .85, 16), at(sph(1.1, 18, 12), s * 6.4, 2.6, 1.4)]), ME());
    P(T, merged('e4ap' + s, () => [at(loft([{z: 0, w: 1.0, h: .8, n: 2.6}, {z: .8, w: 2.2, h: 2.0, n: 2.6}, {z: 2.8, w: 1.9, h: 1.7, n: 2.6}, {z: 3.4, w: .8, h: .7}]), s * 5.7, 6.0, .3, Math.PI / 2 - .3, 0, 0)]), GR());
    // forearm: heavy twin plasma lance
    const a = G(); a.position.set(s * 6.4, 2.4, 1.6); T.add(a); a.rotation.y = s * -.04;
    P(a, loft([{z: -3.2, w: 1.2, h: 1.3, n: 2.6}, {z: -2.0, w: 2.6, h: 2.9, n: 2.6, tt: .3}, {z: 2.6, w: 2.4, h: 2.7, n: 2.6, tt: .3}, {z: 3.6, w: 1.5, h: 1.7}]), M());
    P(a, merged('e4af', () => [at(fin([[0, 2.2], [-2.4, -.8], [-2.4, -2.6], [0, -2.4]], .32), 0, -1.1, 0), at(fin([[0, 1.0], [1.5, -1.2], [1.5, -2.6], [0, -2.2]], .32), 0, 1.15, 0)]), AU());
    P(a, merged('e4al', () => both(q => [at(barrel(.36, 7.6), 0, q * .62, 3.0), at(barrel(.52, 1.6), 0, q * .62, 3.0)])), ME());
    P(a, merged('e4ag', () => both(q => quad(i => at(tor(.6, .13, 20), 0, q * .62, 5.2 + i * 1.15), 4))), GL());
    P(a, merged('e4am', () => both(q => [at(lathe([[.28, 0], [.56, 0], [.72, .55], [.56, 1.15], [.28, 1.2], [.28, 0]], 20), 0, q * .62, 10.0, Math.PI / 2)])), D());
    mzs.push(muzzle(a, 0, .62, 11.4), muzzle(a, 0, -.62, 11.4)); turrets.push(a);
    const q = vGun(T, {w: 2.3, l: 3.4, h: 1.2, x: s * 4.3, y: 9.35, z: .7, n: 2, gap: .66, cal: .16, blen: 4.6, mat: GR(), fins: false}); turrets.push(q.tur); mzs.push(...q.mzs);
    mzs.push(quiver(T, 3, 3, .66, 3.4, s * 2.6, 9.9, -2.6, -.6, s * .1));
  }
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T, turrets, barrel: chest, anim: (t, w = 1) => {
    spiderWalk(legs, t, 1.5, w * .8); body.position.y = Math.sin(t * 3) * .1 * w;
    T.rotation.y = Math.sin(t * .5) * .1; T.rotation.x = Math.sin(t * .8) * .015; head.rotation.y = Math.sin(t * .8) * .25; chest.rotation.y = Math.sin(t * .6) * .15;
    turrets.forEach((q, i) => { if (i % 2) q.rotation.y = Math.sin(t * .8 + i) * .4; else q.rotation.x = Math.sin(t * .7 + i * 1.3) * .06; });
  }};
  return g;
}

// Arrow-hulled hovering dreadnought, 36 m
export function land_dreadnought() {
  const g = G(), b = G(), y = 2.6; wash(g, 9.6, 18); g.add(b);
  P(b, loft([{z: -17.5, w: 6.5, h: 2.2, y: y + 2.4, tt: .3}, {z: -16, w: 11.0, h: 4.0, y: y + 2.3, tt: .38, n: 2.7}, {z: -5, w: 11.6, h: 4.3, y: y + 2.3, tt: .4, n: 2.7}, {z: 5, w: 9.0, h: 3.8, y: y + 2.2, tt: .42, n: 2.7}, {z: 13, w: 4.6, h: 2.4, y: y + 1.8, tt: .42, n: 2.6}, {z: 18.4, w: .5, h: .5, y: y + 1.2}]), M());
  P(b, loft([{z: -15.4, w: 6.4, h: .35, y: y + 4.35, n: 4}, {z: -5, w: 6.8, h: .35, y: y + 4.42, n: 4}, {z: 5, w: 5.2, h: .35, y: y + 4.08, n: 4}, {z: 11.5, w: 2.8, h: .3, y: y + 3.15, n: 4}]), GR());
  P(b, loft([{z: -14, w: 7.0, h: .2, y: y + .22, n: 4}, {z: 6, w: 5.4, h: .2, y: y + .34, n: 4}, {z: 12, w: 2.0, h: .2, y: y + .72, n: 4}]), GL());
  // gold belt line and bow blades
  P(b, merged('f4b', () => both(s => { const p = [[5.7, -15.6], [6.1, -5], [4.9, 5], [2.55, 13], [.2, 19.4], [.2, 17.2], [2.0, 12.6], [4.2, 4.8], [5.2, -5], [5.0, -15.6]].map(([a, c]) => [a * s, c]); return [at(wing(s < 0 ? p : p.reverse(), .34), 0, y + 1.75, 0)]; })), AU());
  P(b, merged('f4c', () => both(s => quad(i => { const p = [[.5, 0], [2.6 - i * .5, -2.2], [2.6 - i * .5, -3.1], [.5, -1.0]].map(([a, c]) => [a * s, c]); return at(wing(s < 0 ? p : p.reverse(), .2), 0, y + 2.62 - i * .42, 15.4 + i * 1.1, .16); }, 2))), GR());
  // six hover pods on swept pylons
  const pods = [[6.9, -11.5], [7.1, -3.2], [6.3, 5.0]];
  P(b, merged('f4p', () => both(s => pods.map(([x, z]) => at(loft([{z: -3.8, w: 1.2, h: 1.0}, {z: -2.8, w: 2.7, h: 2.2, n: 2.6, tt: .25}, {z: 2.0, w: 2.6, h: 2.1, n: 2.6, tt: .25}, {z: 4.0, w: .7, h: .6}]), s * x, y + .5, z)))), GR());
  P(b, merged('f4pt', () => both(s => pods.map(([x, z]) => at(loft([{z: -2.7, w: 2.75, h: .22, n: 4}, {z: 1.8, w: 2.65, h: .22, n: 4}, {z: 3.0, w: 1.7, h: .16, n: 4}]), s * x, y + .75, z)))), AU());
  P(b, merged('f4pg', () => both(s => pods.flatMap(([x, z]) => [at(loft([{z: -2.6, w: 1.9, h: .16, n: 4}, {z: 1.9, w: 1.9, h: .16, n: 4}]), s * x, y - .58, z), at(cyl(.42, .42, .08, 18), s * x, y + .5, z - 3.85, Math.PI / 2)]))), GL());
  P(b, merged('f4py', () => both(s => pods.map(([x, z]) => { const p = [[3.6, 1.8], [x, .9], [x, -1.3], [3.6, -2.0]].map(([a, c]) => [a * s, c]); return at(wing(s < 0 ? p : p.reverse(), .7), 0, y + 1.0, z); }))), M2());
  // stern: tail blades, engines
  P(b, merged('f4f', () => both(s => [at(fin([[0, -8.5], [6.5, -13.8], [7.2, -15.6], [6.4, -16.6], [0, -14.8]], .5), s * 4.0, y + 3.4, 0, 0, 0, s * -.42), at(fin([[0, -10], [3.6, -14.4], [3.8, -16.6], [0, -15.6]], .4), s * 4.9, y + 2.6, 0, 0, 0, s * -1.05)])), M2());
  P(b, merged('f4fg', () => both(s => [at(rod(V3(0, 1.0, -9.6), V3(0, 6.3, -14.0), .13, 10), s * 4.0, y + 3.4, 0, 0, 0, s * -.42)])), GL());
  P(b, merged('f4e', () => [-2.6, 0, 2.6].map(x => at(lathe([[.8, 0], [1.15, 0], [1.25, 1.3], [.85, 1.4], [.8, 0]], 24), x, y + 2.4, -17.0, -Math.PI / 2))), D());
  P(b, merged('f4eg', () => [-2.6, 0, 2.6].map(x => at(cyl(.88, .88, .2, 22), x, y + 2.4, -17.9, Math.PI / 2))), GL());
  P(b, merged('f4sl', () => both(s => quad(i => at(cap(.12, 1.5), s * 5.55, y + 2.75, -13.5 + i * 2.5, Math.PI / 2), 4))), GL());
  const mzs = [], turrets = [], sway = [], reg = (q, r, k) => { turrets.push(q.tur); mzs.push(...q.mzs); sway.push([q.tur, r, k]); return q; };
  const base = (r, h, x, yy, z) => P(b, gc(`f4ba${r},${h}`, () => lathe([[0, 0], [r * 1.12, 0], [r, h * .6], [r * .9, h], [0, h]], 30)), D(), x, yy, z);
  // spinal mega rail on a raised ring
  base(3.2, 1.5, 0, y + 4.4, -3.4);
  const main = reg(vGun(b, {w: 6.6, l: 10.4, h: 2.9, y: y + 5.75, z: -3.4, n: 1, cal: .52, blen: 17, mat: M2()}), 0, .16);
  main.mzs[0].position.z -= 1.1;
  P(main.bar, merged('f4mr', () => quad(i => at(tor(1.55, .2, 28), 0, 0, 3.4 + i * 2.6), 5)), GL());
  P(main.bar, merged('f4mf', () => both(s => [at(fin([[0, .8], [2.0, -1.2], [2.0, -2.2], [0, -1.4]], .24), s * .7, .8, 15.4, 0, 0, s * -.6), at(fin([[0, .8], [1.6, -1.2], [1.6, -2.0], [0, -1.4]], .24), s * .7, -.8, 15.4, 0, 0, s * (-Math.PI + .6))])), AU());
  for (const s of [-1, 1]) mzs.push(quiver(main.tur, 3, 3, .72, 4.0, s * 3.9, 1.9, -1.6, -.28));
  // bow twin rails, four plasma side turrets, stern twin plasma
  base(1.7, .7, 0, y + 3.65, 8.0); reg(vGun(b, {w: 3.4, l: 4.8, h: 1.5, y: y + 4.2, z: 8.0, n: 2, gap: 1.0, cal: .22, blen: 6.4, mat: GR()}), 0, .35);
  for (const s of [-1, 1]) for (const z of [-9.4, 1.6]) { base(1.3, .7, s * (z < 0 ? 4.4 : 3.7), y + 3.7, z); reg(vGun(b, {w: 2.5, l: 3.4, h: 1.15, x: s * (z < 0 ? 4.4 : 3.7), y: y + 4.3, z, ry: s * .55, n: 2, gap: .74, cal: .17, blen: 3.8, kind: 'plasma', mat: GR(), fins: false}), s * .55, .4); }
  base(1.7, 1.2, 0, y + 4.3, -12.6); reg(vGun(b, {w: 3.6, l: 5.0, h: 1.6, y: y + 5.3, z: -12.6, ry: Math.PI, n: 2, gap: 1.1, cal: .26, blen: 5.4, kind: 'plasma', mat: M()}), Math.PI, .3);
  // twin anti-air mounts beside the bow deck
  for (const s of [-1, 1]) reg(vGun(b, {w: 1.7, l: 2.2, h: .9, x: s * 2.35, y: y + 4.0, z: 5.0, ry: s * .5, n: 2, gap: .5, cal: .1, blen: 2.6, pitch: .6, fins: false, mat: M()}), s * .5, .5);
  // command crest on the main turret
  P(main.tur, vloft([{z: 2.4, w: 2.2, h: 4.4, y: 1.2}, {z: 3.8, w: 1.8, h: 3.4, y: 1.5, n: 2.5}, {z: 4.6, w: .9, h: 1.8, y: 1.8}]), GR()); P(main.tur, vloft([{z: 3.3, w: 2.08, h: 3.86, y: 1.42}, {z: 3.6, w: 1.98, h: 3.66, y: 1.48, n: 2.5}]), GL());
  const ring = G(); ring.position.set(0, 5.7, -1.8); main.tur.add(ring);
  P(ring, merged('f4r', () => [at(cyl(.1, .16, 1.6, 10), 0, -.6), at(tor(1.6, .13, 34), 0, 0, 0, Math.PI / 2), at(cap(.07, 3.0), 0, 0, 0, 0, 0, Math.PI / 2)]), AU()); P(ring, merged('f4rg', () => both(s => [at(sph(.24, 12, 8), s * 1.6, .1, 0)])), GL());
  g.userData = {muzzle: main.mzs[0], muzzles: mzs, turret: main.tur, turrets, barrel: main.bar, anim: t => {
    b.position.y = Math.sin(t * 1.0) * .16 + .1; b.rotation.z = Math.sin(t * .7) * .012; b.rotation.x = Math.sin(t * .9) * .006; ring.rotation.y = t * 1.4;
    sway.forEach(([q, r, k], i) => { q.rotation.y = r + Math.sin(t * (.25 + k * .5) + i * 1.9) * k; });
  }};
  return g;
}
