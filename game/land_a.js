// Aegis Union land units: heavy, rounded, armoured, tracked. Steel blue, white-grey, cyan glow.
// Owned by the land-units agent. Also exports shared helpers used by land_v.js.
import * as THREE from 'three';
import {mergeGeometries, mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {P, G, toon, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {onto} from './art_kit.js';

// ---------- shared helpers ----------
export const vloft = st => loft(st).rotateX(-Math.PI / 2); // loft standing up: station z -> height y, station y -> -z
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
export const muzzle = (par, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); par.add(o); return o; };
const GC = new Map();
export const gc = (k, f) => { let g = GC.get(k); if (!g) { g = f(); GC.set(k, g); } return g; };
// placed copy of a geometry (for merging): position, rotation, scale
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function at(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, ord = 'XYZ') {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', geo.getAttribute('position').clone()); g.setAttribute('normal', geo.getAttribute('normal').clone());
  const n = g.getAttribute('position').count;
  g.setIndex(geo.index ? geo.index.clone() : [...Array(n).keys()]);
  if (sx * sy * sz < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const q = a[i]; a[i] = a[i + 1]; a[i + 1] = q; } } // mirrored copy: keep faces outward
  return g.applyMatrix4(_m4.compose(V3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, ord)), V3(sx, sy, sz)));
}
// many small copies as ONE cached part: list() returns an array of at(...) geometries
export const merged = (key, list) => gc('mg' + key, () => mergeVertices(mergeGeometries(list()), 1e-4));
// capsule from a to b, for merging
export function rod(a, b, r, seg = 10) {
  const d = b.clone().sub(a), g = at(cap(r, Math.max(d.length() - r * .2, .01), seg));
  return g.applyMatrix4(_m4.compose(a.clone().addScaledVector(d, .5), _q.setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1)));
}
// hazard board: dark plate with slanted amber bars. Faces +z, then yawed by ry and leaned back by tilt.
export function hazard(par, w, h, x, y, z, ry = 0, tilt = 0) {
  const b = G(); b.position.set(x, y, z); b.rotation.order = 'YXZ'; b.rotation.set(tilt, ry, 0); par.add(b);
  P(b, gc(`hzb${w},${h}`, () => loft([{z: -.05, w, h, n: 8}, {z: .05, w, h, n: 8}], 24)), toon(0x24272e));
  P(b, gc(`hzs${w},${h}`, () => {
    const hh = h * .4, ww = w * .47, bw = h * .5, sl = h * .8, gs = [];
    for (let u = -ww - sl; u < ww; u += bw * 2) {
      const ed = [[u, -hh], [u + bw, -hh], [u + bw + sl, hh], [u + sl, hh]];
      let pts = ed; // clip the slanted bar against both ends
      for (const s of [-1, 1]) { const o = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], inn = v => v[0] * s <= ww; if (inn(p)) o.push(p); if (inn(p) !== inn(q)) { const k = (s * ww - p[0]) / (q[0] - p[0]); o.push([s * ww, p[1] + (q[1] - p[1]) * k]); } }); pts = o; if (!pts.length) break; }
      if (pts.length > 2) gs.push(at(new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))))));
    }
    return mergeGeometries(gs);
  }), toon(0xf2b632), 0, 0, .075, 0, 0, 0, false);
  return b;
}
export function limb(par, a, b, r, mat) {
  const d = b.clone().sub(a), m = P(par, cap(r, Math.max(d.length() - r * 0.2, .01)), mat);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}
// standing flat plate from an [x, y] outline (faces +z), yaw ry, lean tilt
export function plate(par, pts, th, mat, x, y, z, tilt = 0, ry = 0) {
  const m = P(par, wing(pts, th), mat, x, y, z); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2 + tilt, ry, 0); return m;
}
export const halfDome = r => gc('hd' + r, () => new THREE.SphereGeometry(r, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2));
// partial torus arc centred on +z, lying flat (XZ); use for visors
export const arcBand = (r, t, arc) => gc(`arc${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 8, 26, arc).rotateZ(Math.PI / 2 - arc / 2).rotateX(Math.PI / 2));
// tyre with rounded shoulders, axis along x
export const wheelGeo = (r, w) => gc(`wh${r},${w}`, () => lathe([[0, -w / 2], [r * .62, -w / 2], [r * .9, -w / 2], [r, -w * .28], [r, w * .28], [r * .9, w / 2], [r * .62, w / 2], [0, w / 2]], 22).rotateZ(Math.PI / 2));
export const hubGeo = (r, w) => gc(`hub${r},${w}`, () => cyl(r, r * .9, w, 16).rotateZ(Math.PI / 2));
// track belt: stadium ring in the ZY plane, width along x
export function trackGeo(len, rad, thick, width) {
  return gc(`trk${len},${rad},${thick},${width}`, () => {
    const L = len / 2 - rad, r2 = rad - thick, s = new THREE.Shape(), h = new THREE.Path();
    s.moveTo(-L, -rad); s.lineTo(L, -rad); s.absarc(L, 0, rad, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-L, rad); s.absarc(-L, 0, rad, Math.PI / 2, Math.PI * 1.5, false);
    h.moveTo(-L, -r2); h.absarc(-L, 0, r2, Math.PI * 1.5, Math.PI / 2, true); h.lineTo(L, r2); h.absarc(L, 0, r2, Math.PI / 2, -Math.PI / 2, true); h.lineTo(-L, -r2);
    s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, {depth: width, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 2, curveSegments: 12});
    g.translate(0, 0, -width / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals(); return g;
  });
}
// legs: walk cycle for {hip, knee, foot} groups; reverse = bird knee
export function walkLegs(legs, t, f, amp, walk, reverse = false) {
  const n = legs.length;
  legs.forEach((l, i) => {
    const ph = t * f + (n === 4 ? [0, Math.PI, Math.PI, 0][i] : n === 6 ? (i % 2) * Math.PI + (i >> 1) * .5 : i * Math.PI), s = Math.sin(ph);
    const bend = Math.max(0, Math.cos(ph)) * amp * 1.4 * walk;
    l.hip.rotation.x = -s * amp * walk + (reverse ? bend * .6 : 0);
    if (l.knee) l.knee.rotation.x = reverse ? -bend : bend;
    if (l.foot) l.foot.rotation.x = -(l.hip.rotation.x + (l.knee ? l.knee.rotation.x : 0));
  });
  // height the body must move by so that the lowest foot stands exactly on the ground
  let lift = -1e9;
  for (const l of legs) {
    if (!l.knee || !l.foot) return 0;
    const a = l.hip.rotation.x, b = a + l.knee.rotation.x, K = l.knee.position, A = l.foot.position;
    lift = Math.max(lift, K.y + A.y - (K.y * Math.cos(a) - K.z * Math.sin(a) + A.y * Math.cos(b) - A.z * Math.sin(b)));
  }
  return lift;
}

// full gait: grounded feet, plus a torso that counter-turns and rolls with each step
export function gait(body, legs, t, f, amp, w, reverse = false, torso = null, sway = 1) {
  body.position.y = walkLegs(legs, t, f, amp, w, reverse);
  if (torso) { torso.rotation.z = Math.sin(t * f) * .035 * w * sway; torso.rotation.y += Math.sin(t * f) * .09 * w * sway; }
}

// ---------- Aegis materials ----------
export const AC = {main: 0x4f7fc4, light: 0xd8dee6, dark: 0x2c3340, metal: 0x8d96a3, tread: 0x24272e, glow: 0x7fe6ff, olive: 0x3f6aa8};
export const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal), TR = () => toon(AC.tread);
export const M2 = () => toon(AC.olive);
export const GL = () => glow(AC.glow), HL = () => glow(0xfff1c2), TL = () => glow(0xff5a4a), AMB = () => glow(0xffb43a);

// ---------- Aegis building blocks ----------
export function aLeg(par, x, hipY, s, o = {}) {
  const hip = G(); hip.position.set(x, hipY, 0); par.add(hip);
  const u = hipY * .47, lo = hipY * .42, fh = hipY - u - lo;
  P(hip, sph(.55 * s), ME());
  P(hip, vloft([{z: -u, w: .6 * s, h: .7 * s}, {z: -u * .55, w: .9 * s, h: 1.0 * s, n: 3}, {z: -.15, w: .85 * s, h: .9 * s, n: 3}, {z: .2, w: .6 * s, h: .6 * s}]), o.thigh || M());
  if (o.tasset) plate(hip, [[-.55, .1], [.55, .1], [.45, -1.2], [0, -1.45], [-.45, -1.2]].map(([a, b]) => [a * s, b * s]), .22 * s, L(), 0, -.2 * s, .62 * s, .12);
  const knee = G(); knee.position.y = -u; hip.add(knee);
  P(knee, sph(.46 * s), ME());
  P(knee, sph(.5 * s, 16, 10), o.pad || L(), 0, .12 * s, .32 * s).scale.set(1, 1.15, .75);
  P(knee, vloft([{z: -lo + .14 * s, w: .54 * s, h: .56 * s}, {z: -lo * .7, w: .82 * s, h: 1.05 * s, n: 3, y: -.08 * s}, {z: -lo * .25, w: .9 * s, h: 1.15 * s, n: 3, y: -.1 * s}, {z: -.1, w: .65 * s, h: .8 * s, n: 3}]), o.shin || M());
  if (o.spike) P(knee, cyl(.001, .22 * s, .8 * s, 10), D(), 0, .2 * s, .75 * s, Math.PI / 2);
  const foot = G(); foot.position.y = -lo; knee.add(foot);
  P(foot, sph(Math.min(.36 * s, fh * .97)), ME());
  P(foot, loft([{z: -.75 * s, w: .7 * s, h: fh * .7, y: -fh * .55, n: 3}, {z: -.55 * s, w: 1.0 * s, h: fh, y: -fh * .5, n: 3}, {z: .8 * s, w: 1.05 * s, h: fh * .9, y: -fh * .55, n: 3}, {z: 1.25 * s, w: .8 * s, h: fh * .45, y: -fh * .75, n: 3}]), D());
  P(foot, loft([{z: -.3 * s, w: .8 * s, h: .18 * s, y: -fh * .05, n: 3}, {z: .9 * s, w: .75 * s, h: .14 * s, y: -fh * .2, n: 3}]), o.toe || M());
  return {hip, knee, foot};
}

export function aTracks(par, len, rad, x, width = 1.1, n = 6) {
  const k = [len, rad, x, width, n].join(), wr = rad - .24, Lh = len / 2 - rad, zs = [...Array(n)].map((_, i) => -Lh * .82 + 2 * Lh * .82 * i / (n - 1));
  const two = f => [-1, 1].flatMap(s => f(s * x)), wg = wheelGeo(wr, width * .72);
  P(par, merged('tkb' + k, () => two(q => [at(trackGeo(len, rad, .2, width), q, rad)])), TR());
  // cleats around the belt: evenly spaced, except under the hull where they would sink into the ground
  P(par, merged('tkc' + k, () => {
    const per = 4 * Lh + 2 * Math.PI * rad, m = Math.round(per / (rad * .52)), c = loft([{z: -width * .46, w: .1, h: .09, n: 4}, {z: width * .46, w: .1, h: .09, n: 4}], 6), o = [];
    for (let i = 0; i < m; i++) {
      let u = (i + .5) / m * per, z, y, a;
      if (u < 2 * Lh) { z = Lh - u; y = rad; a = 0; }
      else if ((u -= 2 * Lh) < Math.PI * rad) { a = u / rad; z = -Lh - Math.sin(a) * rad; y = Math.cos(a) * rad; }
      else if ((u -= Math.PI * rad) < 2 * Lh) continue;
      else { a = (u - 2 * Lh) / rad; z = Lh + Math.sin(a) * rad; y = -Math.cos(a) * rad; }
      const r = (rad + .06) / rad; if (y * r < -rad * .9) continue;
      o.push([y * r, a ? (z < 0 ? -Lh + (z + Lh) * r : Lh + (z - Lh) * r) : z, Math.atan2(y, z < 0 ? z + Math.min(Lh, -z) : z - Math.min(Lh, z))]);
    }
    return two(q => o.map(([y, z, a]) => at(at(c, 0, 0, 0, 0, Math.PI / 2, 0), q, rad + y, z, Math.PI / 2 - a)));
  }), D(), 0, 0, 0, 0, 0, 0, false);
  P(par, merged('tks' + k, () => two(q => [-Lh, Lh].flatMap(z => [at(cyl(rad - .08, rad - .08, width * .5, 12).rotateZ(Math.PI / 2), q, rad, z), at(hubGeo((rad - .08) * .3, width * .84), q, rad, z)]))), D());
  P(par, merged('tkw' + k, () => two(q => zs.map(z => at(wg, q, rad - .04, z)))), ME());
  P(par, merged('tkh' + k, () => two(q => zs.map(z => at(hubGeo(wr * .42, width * .8), q, rad - .04, z)))), D());
}

// Tracked hull: returns key heights
export function aHull(par, o) {
  const {len, W, H, rad, n = 6, tw = 1.1, skirt = true, mat = M()} = o;
  const hb = rad * 1.55, yc = hb + H / 2, top = hb + H, tx = W / 2 - tw / 2;
  aTracks(par, len * .97, rad, tx, tw, n);
  P(par, loft([{z: -len / 2 + .4, w: W - 2 * tw, h: hb * .8, y: hb * .62, n: 4}, {z: len / 2 - .5, w: W - 2 * tw, h: hb * .8, y: hb * .62, n: 4}, {z: len / 2 - .1, w: W - 2 * tw - .3, h: hb * .4, y: hb * .85, n: 4}]), D());
  P(par, loft([
    {z: -len / 2 - .05, w: W * .9, h: H * .7, y: yc + H * .06, n: 4},
    {z: -len / 2 + .3, w: W + .1, h: H, y: yc, n: 4},
    {z: len / 2 - H * 1.7 - .3, w: W + .1, h: H, y: yc, n: 4},
    {z: len / 2 - .35, w: W, h: H * .52, y: yc - H * .2, n: 4},
    {z: len / 2 + .08, w: W * .88, h: H * .22, y: yc - H * .3, n: 4}]), mat);
  if (skirt) {
    const sh = rad * .62, ys = hb - sh * .28;
    for (const sx of [-1, 1]) {
      P(par, loft([{z: -len * .44, w: .14, h: sh * .55, y: ys + sh * .2, n: 6}, {z: -len * .42, w: .14, h: sh, y: ys, n: 6}, {z: len * .36, w: .14, h: sh, y: ys, n: 6}, {z: len * .43, w: .14, h: sh * .45, y: ys + sh * .25, n: 6}]), L(), sx * (W / 2 + .1));
      for (let i = 1; i < 4; i++) P(par, loft([{z: 0, w: .17, h: sh * .9, n: 6}, {z: .07, w: .17, h: sh * .9, n: 6}]), D(), sx * (W / 2 + .1), ys, -len * .42 + i * len * .195);
    }
  }
  // deck: engine grilles, exhausts, lights, hatch, tow hooks
  for (const sx of [-1, 1]) {
    P(par, loft([{z: -len / 2 + .5, w: W * .2, h: .1, y: top, n: 6}, {z: -len / 2 + len * .26, w: W * .2, h: .1, y: top, n: 6}]), D(), sx * W * .2);
    P(par, cyl(.17, .2, .55, 12), ME(), sx * W * .3, yc + H * .15, -len / 2 - .12, Math.PI / 2);
    P(par, cyl(.12, .12, .05, 10), D(), sx * W * .3, yc + H * .15, -len / 2 - .4, Math.PI / 2);
    P(par, cyl(.2, .2, .18, 14), L(), sx * W * .36, top - H * .2, len / 2 - .55, Math.PI / 2 - .5);
    P(par, sph(.14, 12, 8), HL(), sx * W * .36, top - H * .16, len / 2 - .46);
    P(par, sph(.09, 8, 6), TL(), sx * W * .42, yc + H * .2, -len / 2 + .05);
    P(par, tor(.14, .05, 12), D(), sx * W * .22, hb + .05, len / 2 - .05);
  }
  P(par, lathe([[0, 0], [.42, 0], [.4, .12], [0, .16]]), D(), -W * .22, top - .06, len / 2 - H * 1.7 + .1);
  P(par, merged('hlv' + [len, W, H, rad], () => [-1, 1].flatMap(sx => [0, 1, 2, 3, 4].map(i => at(loft([{z: -.05, w: W * .17, h: .1, n: 5}, {z: .05, w: W * .17, h: .1, n: 5}], 10), sx * W * .2, top + .05, -len / 2 + .72 + i * (len * .26 - .45) / 4)))), ME());
  P(par, merged('hbx' + [len, W, H, rad], () => [-1, 1].flatMap(sx => [at(loft([{z: -len * .11, w: W * .1, h: .26, n: 5}, {z: len * .11, w: W * .1, h: .26, n: 5}], 16), sx * W * .42, top - .04, -len * .02), at(loft([{z: -len * .05, w: W * .1, h: .22, n: 5}, {z: len * .05, w: W * .1, h: .22, n: 5}], 16), sx * W * .42, top - .06, -len * .24)])), L());
  P(par, merged('hsp' + [len, W, H, rad], () => [-1, 0, 1].map(i => at(loft([{z: -.16, w: W * .1, h: .12, n: 5}, {z: .16, w: W * .1, h: .12, n: 5}], 12), i * W * .115, yc + H * .12, len / 2 - .52, .5))), TR());
  return {hb, yc, top, tx};
}

export function aTurret(par, o) {
  const {w, l, h, y = 0, z = 0, cal = .18, blen = 5, twin = 0, cupola = true, smoke = true, ant = true, brake = true, pitch = 0, mat = M(), bustle = true} = o;
  const tur = G(); tur.position.set(0, y, z); par.add(tur);
  P(tur, cyl(w * .4, w * .44, .3, 24), D(), 0, .05, 0);
  P(tur, loft([
    {z: -l * .56, w: w * .6, h: h * .5, y: h * .58, n: 3},
    {z: -l * .48, w: w * .9, h: h * .86, y: h * .52, n: 3, tt: .12},
    {z: l * .08, w, h, y: h * .5, n: 3, tt: .22},
    {z: l * .38, w: w * .82, h: h * .82, y: h * .46, n: 3, tt: .3},
    {z: l * .5, w: w * .5, h: h * .5, y: h * .42, n: 3}]), mat);
  P(tur, loft([{z: -l * .36, w: w * .48, h: h * .14, y: h * .935, n: 6}, {z: l * .1, w: w * .52, h: h * .14, y: h * .955, n: 6}]), L());
  if (bustle) P(tur, loft([{z: -l * .78, w: w * .62, h: h * .42, y: h * .58, n: 5}, {z: -l * .52, w: w * .7, h: h * .5, y: h * .58, n: 5}]), D());
  P(tur, loft([{z: l * .36, w: w * .42 + twin * 2, h: h * .62, y: h * .45, n: 2.6}, {z: l * .6, w: w * .36 + twin * 2, h: h * .52, y: h * .45, n: 2.6}, {z: l * .64, w: w * .26 + twin * 2, h: h * .38, y: h * .45}]), D());
  const bar = G(); bar.position.set(0, h * .45, l * .58); bar.rotation.x = pitch; tur.add(bar);
  const mzs = [];
  for (const bx of twin ? [-twin, twin] : [0]) {
    P(bar, barrel(cal * 1.35, blen * .24), ME(), bx, 0, 0);
    P(bar, barrel(cal, blen), ME(), bx, 0, 0);
    P(bar, barrel(cal * 1.6, blen * .12), D(), bx, 0, blen * .42);
    if (brake) { P(bar, barrel(cal * 1.5, blen * .09), D(), bx, 0, blen * .925); P(bar, gc('bore' + cal, () => cyl(cal * .8, cal * .8, .04, 16).rotateX(Math.PI / 2)), TR(), bx, 0, blen * 1.015 + .01, 0, 0, 0, false); }
    mzs.push(muzzle(bar, bx, 0, blen + .1));
  }
  P(bar, barrel(.05, .6, 8), D(), w * .17 + twin * .8, .1, .05);
  if (cupola) {
    P(tur, lathe([[0, 0], [.42, 0], [.45, .2], [.36, .34], [0, .38]]), L(), w * .22, h * .97, -l * .14);
    P(tur, cyl(.3, .3, .06, 16), D(), w * .22, h * .97 + .4, -l * .14);
    for (let i = 0; i < 4; i++) P(tur, loft([{z: 0, w: .12, h: .1, n: 4}, {z: .1, w: .12, h: .1, n: 4}]), glass(0x9fd8ff), w * .22 + Math.sin(i * 1.2 - 1.8) * .44, h * .97 + .22, -l * .14 + Math.cos(i * 1.2 - 1.8) * .44, 0, i * 1.2 - 1.8, 0);
    P(tur, cyl(.28, .28, .06, 16), D(), -w * .22, h + .02, -l * .1);
  }
  P(tur, loft([{z: 0, w: .42, h: .36, n: 4}, {z: .55, w: .42, h: .36, n: 4}]), D(), -w * .25, h + .18, l * .1);
  P(tur, sph(.14, 10, 8), glass(0x7fe6ff), -w * .25, h + .18, l * .1 + .56);
  if (ant) { P(tur, cyl(.022, .035, 2.6, 6), D(), -w * .34, h * .86 + 1.3, -l * .4); P(tur, sph(.06, 8, 6), D(), -w * .34, h * .86 + 2.62, -l * .4); }
  if (smoke) for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const m = P(tur, barrel(.07, .34, 8), D(), sx * w * .42, h * .74 + i * .02, l * .14 + i * .16); m.rotation.order = 'YXZ'; m.rotation.set(-.55, sx * .7, 0);
  }
  return {tur, bar, mzs};
}

export function aWheels(par, axles, x, r, w) {
  const k = [axles.join(), x, r, w].join('|'), all = f => axles.flatMap(z => [-1, 1].flatMap(s => f(s * x, z, s)));
  P(par, merged('wht' + k, () => all((q, z) => [at(wheelGeo(r, w), q, r, z)])), TR());
  P(par, merged('whl' + k, () => all((q, z) => [...Array(12)].map((_, i) => at(cyl(r * .055, r * .055, w * .8, 5), q, r + Math.cos(i * .524 + .26) * r * .985, z + Math.sin(i * .524 + .26) * r * .985, 0, 0, Math.PI / 2)))), TR(), 0, 0, 0, 0, 0, 0, false);
  P(par, merged('whh' + k, () => [...all((q, z) => [at(hubGeo(r * .55, w * 1.12), q, r, z)]), ...axles.flatMap(z => [at(cyl(r * .16, r * .16, x * 2, 10), 0, r, z, 0, 0, Math.PI / 2), ...[-1, 1].map(s => at(cyl(r * .2, r * .16, r * .95, 8), s * x * .42, r * 1.4, z))])]), ME()); // hubs, axles and the struts up to the frame
  P(par, merged('whc' + k, () => all((q, z, s) => [at(hubGeo(r * .2, w * 1.2), q, r, z), ...[0, 1, 2, 3, 4].map(i => at(sph(r * .06, 6, 5), q + s * w * .57, r + Math.cos(i * 1.257) * r * .38, z + Math.sin(i * 1.257) * r * .38))])), D());
}
// closed radar dish with a receiver, facing +z; radius r
export function dishOn(par, r) {
  P(par, gc('dsh' + r, () => lathe([[0, 0], [r * .5, r * .07], [r, r * .3], [r * 1.04, r * .36], [r * .98, r * .4], [r * .5, r * .17], [0, r * .1]], 28).rotateX(Math.PI / 2)), L());
  P(par, merged('dsr' + r, () => [rod(V3(0, -r * .7, r * .2), V3(0, 0, r * .75), r * .045, 6), at(sph(r * .12, 10, 8), 0, 0, r * .75), at(sph(r * .22, 12, 8), 0, 0, -r * .02)]), D());
}
// window that follows the hull: rays from o along d find the surface of `cab`, so frame and glass lie flush on slopes and round sides
export function pane(par, cab, o, d, w, h, mat = glass(0x9fd8ff), up) {
  const f = onto(cab, o, d, w + .14, h + .14, {t: .035, up}), q = onto(cab, o, d, w, h, {t: .07, up}), add = (g, m) => { if (!g) return; const p = P(par, g, m, 0, 0, 0, 0, 0, 0, false); p.position.copy(cab.position); p.quaternion.copy(cab.quaternion); };
  add(f, D()); add(q, mat);
}
// windscreen on the sloped front and one window on each side of a cab; [y, z] = middle of the slope, [dy, dz] = its normal
export function glaze(par, cab, [y, z, dy, dz, w, h], side) {
  const x = cab.position.x; pane(par, cab, [0, y + dy * 3, z + dz * 3], [0, -dy, -dz], w, h);
  if (side) for (const s of [-1, 1]) pane(par, cab, [s * 6, side[0], side[1]], [-s, 0, 0], side[2], side[3]);
}
// flat windscreen on a sloped cab front (tilt < 0 leans the top back), with a dark centre post
export function screen(par, w, h, x, y, z, tilt, ry = 0) {
  const b = G(); b.position.set(x, y, z); b.rotation.order = 'YXZ'; b.rotation.set(tilt, ry, 0); par.add(b);
  P(b, gc(`scr${w},${h}`, () => loft([{z: -.05, w: w + .14, h: h + .14, n: 7}, {z: .04, w: w + .14, h: h + .14, n: 7}], 24)), D());
  P(b, merged(`scg${w},${h}`, () => (w > 1.3 ? [-1, 1] : [0]).map(s => at(loft([{z: 0, w: w > 1.3 ? w / 2 - .06 : w, h, n: 8}, {z: .07, w: w > 1.3 ? w / 2 - .06 : w, h, n: 8}], 24), s * w / 4, 0, .01))), toon(0x8fd4f5));
}
// louvre block: n dark slats, lying flat, w across x and length l along z
export const louvre = (w, l, n) => merged(`lv${w},${l},${n}`, () => [...Array(n)].map((_, i) => at(loft([{z: -l / n * .3, w, h: .1, n: 5}, {z: l / n * .3, w, h: .1, n: 5}], 12), 0, 0, (i - (n - 1) / 2) * l / n)));

// =================== COMMANDER (T1 -> T2 -> T3) ===================
function commander(tier) {
  const g = G(), root = G(); g.add(root); root.scale.setScalar([1, 1.26, 1.58][tier - 1]);
  const body = G(); root.add(body);
  const legs = [-1, 1].map(sx => aLeg(body, sx * [1.1, 1.6, 1.45][tier - 1], 4.3, [1.05, 1.35, 1.4][tier - 1], {tasset: tier > 1, spike: tier === 3}));
  P(body, vloft([{z: 3.85, w: 2.2, h: 1.5, n: 3}, {z: 4.4, w: 3.0, h: 1.75, n: 3}, {z: 5.0, w: 2.3, h: 1.5, n: 3}]), D());
  plate(body, [[-.55, .35], [.55, .35], [.32, -.75], [-.32, -.75]], .26, L(), 0, 4.3, .9, .12);
  const torso = G(); body.add(torso);
  P(torso, cyl(.95, 1.05, .9, 18), ME(), 0, 5.05, 0);
  P(torso, vloft([{z: 5.0, w: 2.0, h: 1.4}, {z: 5.55, w: 3.2, h: 2.1, n: 3}, {z: 6.6, w: 3.9, h: 2.5, n: 3}, {z: 7.5, w: 3.5, h: 2.2, n: 3}, {z: 7.95, w: 2.2, h: 1.5, n: 3}]), M());
  P(torso, vloft([{z: 5.65, w: 2.1, h: .5, y: -1.0}, {z: 6.4, w: 2.8, h: .62, y: -1.18}, {z: 7.3, w: 2.6, h: .5, y: -1.05}, {z: 7.65, w: 1.7, h: .36, y: -.9}]), L());
  P(torso, tor(.62, .16, 24), L(), 0, 6.55, 1.5);
  P(torso, sph(.5, 16, 10), GL(), 0, 6.55, 1.36).scale.set(1, 1, .6);
  for (const sx of [-1, 1]) P(torso, cap(.06, .7), GL(), sx * 1.15, 6.55, 1.42, 0, 0, Math.PI / 2);
  P(torso, tor(.8, .22, 24), D(), 0, 7.95, 0, Math.PI / 2);
  // head
  const head = G(); head.position.set(0, 8.35, .2); head.scale.setScalar(1.25); torso.add(head);
  P(head, sph(.38), ME());
  P(head, loft([{z: -.65, w: .8, h: .75, y: .5}, {z: -.4, w: 1.15, h: 1.05, y: .5, n: 2.6}, {z: .3, w: 1.15, h: 1.0, y: .48, n: 2.6}, {z: .62, w: .86, h: .72, y: .4, n: 2.6}, {z: .74, w: .5, h: .4, y: .35}]), L());
  P(head, cap(.09, .72), GL(), 0, .56, .64, 0, 0, Math.PI / 2);
  P(head, fin([[0, .55], [.5, .15], [.5, -.6], [0, -.72]], .15), M(), 0, 1.0, 0);
  // pauldrons
  for (const sx of [-1, 1]) {
    const pg = G(); pg.position.set(sx * [2.15, 2.6, 2.35][tier - 1], [7.2, 7.45, 7.35][tier - 1], 0); pg.rotation.z = sx * -.28; pg.scale.setScalar([.78, 1.28, 1][tier - 1]); torso.add(pg);
    P(pg, halfDome(1.05), M()).scale.set(1.15, 1.0, 1.25);
    P(pg, tor(1.05, .13, 28), L(), 0, 0, 0, Math.PI / 2).scale.set(1.15, 1.25, 1);
    P(pg, halfDome(.7), L(), 0, .25, 0).scale.set(1.1, .9, 1.25);
    if (tier >= 2) P(pg, cap(.06, 1.2), GL(), sx * .7, .55, 0, Math.PI / 2, 0, 0);
    if (tier === 3) for (const z of [-.45, .45]) P(pg, cyl(.001, .2, .8, 10), D(), sx * .3, 1.05, z);
    P(torso, sph(.6), ME(), sx * 2.3, 6.9, 0);
    P(torso, cap(.48, 1.0), M2(), sx * 2.45, 6.05, 0);
    P(torso, sph(.5), ME(), sx * 2.5, 5.25, 0);
  }
  // signature weapon: Aegis "Lance" arm cannon (its right arm, -x)
  const lm = [], lances = (tier === 3 ? [-1, 1] : [-1]).map(side => {
  const lance = G(); lance.position.set(side * 2.5, 5.25, 0); torso.add(lance);
  P(lance, loft([{z: -.9, w: .9, h: 1, n: 3}, {z: -.6, w: 1.3, h: 1.4, n: 3}, {z: 1.3, w: 1.2, h: 1.3, n: 3}, {z: 1.75, w: .85, h: .95, n: 3}]), M());
  P(lance, loft([{z: -.5, w: .6, h: .12, y: .7, n: 5}, {z: 1.2, w: .5, h: .12, y: .66, n: 5}]), L());
  const bx = tier === 3 ? [-.3, .3] : [0], br = tier === 1 ? .28 : .32, bl = [2.9, 3.8, 3.4][tier - 1];
  for (const x of bx) {
    P(lance, barrel(br, bl), ME(), x, 0, 1.6);
    P(lance, barrel(br * 1.45, .65), D(), x, 0, 1.6 + bl - .55);
    lm.push(muzzle(lance, x, 0, 1.75 + bl));
  }
  for (let i = 0; i < tier + 1 && i < 3; i++) P(lance, tor(tier === 3 ? .66 : .44, .1, 20), GL(), 0, 0, 2.2 + i * .62);
  if (tier === 3) P(lance, loft([{z: 1.5, w: 1.0, h: .5, n: 4}, {z: 4.6, w: .9, h: .4, n: 4}]), D());
  P(lance, cap(.14, 1.2), GL(), 0, -.62, .5, Math.PI / 2);
  return lance; }), lance = lances[0];
  if (tier < 3) {
  // left arm (+x): Mk I carries a small buckler with a builder claw, Mk II the great tower shield
  P(torso, loft([{z: -.5, w: .8, h: .85, n: 3}, {z: 1.3, w: .75, h: .8, n: 3}, {z: 1.5, w: .5, h: .5}]), M(), 2.5, 5.25, 0);
  if (tier === 1) {
    P(torso, merged('cm1c', () => [at(sph(.36, 14, 10), 2.5, 5.25, 1.55), ...[0, 1, 2].map(i => at(loft([{z: 0, w: .22, h: .3, n: 3}, {z: .7, w: .26, h: .24, y: .22, n: 3}, {z: 1.4, w: .1, h: .1, y: -.06}], 14), 2.5, 5.25, 1.6, 0, 0, i * 2.094))]), D()); P(torso, sph(.2, 12, 8), GL(), 2.5, 5.25, 1.95);
    P(torso, merged('cm1b', () => [at(lathe([[0, -.02], [.9, -.14], [1.02, -.12], [.95, -.04], [.5, .1], [0, .12]], 26), 3.12, 5.35, .35, 0, 0, -Math.PI / 2)]), L()); P(torso, tor(.55, .08, 24), GL(), 3.24, 5.35, .35, 0, Math.PI / 2);
  } else {
  const sh = G(); sh.position.set(3.15, 5.45, 1.35); sh.rotation.y = .35; sh.scale.setScalar(1.42); torso.add(sh);
  const spts = [[-1, 1.5], [1, 1.5], [1.05, -.2], [.65, -1.5], [0, -2.1], [-.65, -1.5], [-1.05, -.2]];
  plate(sh, spts, .34, L(), 0, 0, 0);
  plate(sh, spts.map(([a, b]) => [a * .78, b * .8 - .02]), .2, M(), 0, 0, .14);
  P(sh, tor(.34, .09, 20), GL(), 0, .3, .26); P(sh, sph(.2, 12, 8), L(), 0, .3, .24);
  } }
  // reactor pack
  P(torso, vloft([{z: 5.4, w: 2.6, h: 1.3, y: 1.55, n: 4}, {z: 7.6, w: 2.8, h: 1.4, y: 1.6, n: 4}, {z: 8.0, w: 2.2, h: 1.1, y: 1.55, n: 4}]), D());
  for (const sx of [-1, 1]) {
    if (tier === 2) { P(torso, cyl(.28, .32, 1.6, 14), ME(), sx * .8, 8.3, -1.7);
    P(torso, cyl(.2, .2, .05, 12), GL(), sx * .8, 9.12, -1.7); }
    P(torso, cap(.08, 1.2), GL(), sx * .6, 6.6, -2.27);
  }
  P(torso, cyl(.03, .05, 3, 6), ME(), -1.1, 9.4, -1.9);
  const mzs = [...lm];
  if (tier >= 2) {
    P(torso, cyl(.03, .05, 2.2, 6), ME(), 1.1, 9.0, -1.9);
    for (const sx of [-1, 1]) P(torso, vloft([{z: 5.7, w: .5, h: 1.6, n: 3}, {z: 7.2, w: .55, h: 1.8, n: 3}, {z: 7.5, w: .4, h: 1.2}]), L(), sx * 1.85, 0, 0);
    const pod = G(); pod.position.set(tier === 2 ? -2.7 : 0, tier === 2 ? 9.35 : 9.0, tier === 2 ? -.2 : -2.3); pod.scale.setScalar(tier === 2 ? 1.3 : 1); if (tier === 3) pod.rotation.x = -.5; torso.add(pod);
    P(pod, cyl(.3, .42, .7, 14), D(), 0, -.6, -.1);
    P(pod, loft([{z: -1, w: 1.25, h: .95, n: 4}, {z: .9, w: 1.3, h: 1.0, n: 4}, {z: 1.05, w: 1.15, h: .85, n: 4}]), M());
    P(pod, loft([{z: .95, w: 1.12, h: .8, n: 6}, {z: 1.09, w: 1.12, h: .8, n: 6}]), D()); // six missile heads in a dark face
    P(pod, merged('cmh', () => [0, 1, 2].flatMap(i => [-.2, .2].map(y => at(cyl(.01, .14, .32, 10), -.36 + i * .36, y, 1.22, Math.PI / 2)))), L()); mzs.push(muzzle(pod, 0, 0, 1.4));
    P(pod, cap(.05, .9), GL(), .67, 0, 0, Math.PI / 2);
  }
  let halo = null;
  if (tier === 3) {
    for (const sx of [-1, 1]) {
      const c = G(); c.position.set(sx * 2.05, 9.35, -1.3); c.scale.setScalar(1.42); torso.add(c);
      P(c, cyl(.32, .5, 1.5, 14), D(), sx * -.2, -.8, -.2);
      P(c, loft([{z: -1.1, w: .8, h: .8, n: 3}, {z: .7, w: .9, h: .9, n: 3}, {z: 1.0, w: .6, h: .6, n: 3}]), M());
      P(c, barrel(.22, 4.2), ME(), 0, 0, .8); P(c, barrel(.32, .6), D(), 0, 0, 4.5);
      mzs.push(muzzle(c, 0, 0, 5.2));
    }
    halo = P(torso, tor(2.0, .11, 44), GL(), 0, 9.6, -2.0);
    for (const sx of [-1, 1]) plate(body, [[-.6, .2], [.6, .2], [.45, -.75], [-.45, -.75]], .2, L(), sx * .8, 4.75, -1.0, -.34, Math.PI);
  }
  g.userData = {muzzle: lm[0], muzzles: mzs, turret: torso, barrel: lance, anim: (t, w = 1) => {
    torso.rotation.y = Math.sin(t * .9) * .12; gait(body, legs, t, 2.4, .32, w, false, torso); lances.forEach((l, i) => { l.rotation.x = Math.sin(t * .7 + i) * .06; });
    if (halo) halo.rotation.z = t * .8;
  }};
  return g;
}
export const commander_t1 = () => commander(1);
export const commander_t2 = () => commander(2);
export const commander_t3 = () => commander(3);

// =================== ROBOTS ===================

// Quad-legged walking fortress
export function titan() {
  const g = G(), body = G(); g.add(body);
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const l = aLeg(body, sx * 4.7, 9.2, 3.0, {pad: L(), toe: L(), spike: true});
    l.hip.position.z = sz * 4.6; l.hip.rotation.z = sx * .06; legs.push(l);
    P(body, sph(1.5, 18, 12), M(), sx * 4.3, 9.4, sz * 4.6);
  }
  P(body, loft([
    {z: -8.2, w: 6, h: 3.4, y: 10.2, n: 3.4}, {z: -7.4, w: 8.6, h: 4.8, y: 10.4, n: 3.4}, {z: 4.6, w: 8.8, h: 5.0, y: 10.5, n: 3.4},
    {z: 7.4, w: 7.6, h: 4.0, y: 10.2, n: 3.4}, {z: 8.4, w: 5.0, h: 2.4, y: 9.9, n: 3}]), M());
  P(body, loft([{z: -7.0, w: 9.0, h: 1.0, y: 9.0, n: 5}, {z: 6.6, w: 9.0, h: 1.0, y: 9.0, n: 5}, {z: 7.6, w: 7.0, h: .8, y: 9.1, n: 5}]), L());
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) P(body, cap(.12, 2.2), GL(), sx * 4.45, 10.6, -4 + i * 1.6, Math.PI / 2);
    P(body, cyl(.5, .6, 2.4, 14), ME(), sx * 2.6, 13.4, -6.6);
    P(body, cyl(.36, .36, .06, 12), GL(), sx * 2.6, 14.62, -6.6);
    P(body, cyl(.05, .08, 5, 6), D(), sx * 3.4, 14.9, -5.4);
  }
  P(body, merged('tta', () => [-1, 1].flatMap(s => [at(loft([{z: -1.9, w: .4, h: 2.4, n: 4.5}, {z: 1.9, w: .4, h: 2.4, n: 4.5}]), s * 4.5, 10.9, -.2)])), L());
  P(body, merged('ttb', () => [-1, 1].flatMap(s => [0, 1, 2].map(i => at(loft([{z: -.95, w: .16, h: .22, n: 5}, {z: .95, w: .16, h: .22, n: 5}], 12), s * 4.72, 10.2 + i * .5, -.7)))), D());
  P(body, merged('ttn', () => [at(loft([{z: -.12, w: 3.9, h: 1.1, n: 6}, {z: .1, w: 3.7, h: 1.0, n: 6}]), 0, 11.72, 7.98, -.8), ...[-1, 1].map(s => at(cyl(.42, .42, .3, 18), s * 2.0, 9.7, 8.3, Math.PI / 2))]), D());
  P(body, merged('ttw', () => [-1.25, 0, 1.25].map(x => at(at(loft([{z: 0, w: 1.05, h: .72, n: 6}, {z: .12, w: 1.05, h: .72, n: 6}], 18), x, 0, .06), 0, 11.72, 7.98, -.8))), toon(0x8fd4f5));
  P(body, merged('tth', () => [-1, 1].map(s => at(sph(.32, 14, 10), s * 2.0, 9.7, 8.4))), HL());
  P(body, merged('tte', () => [at(loft([{z: -.12, w: 4.6, h: 2.2, n: 5}, {z: .1, w: 4.6, h: 2.2, n: 5}]), 0, 10.3, -8.12)]), D());
  P(body, merged('ttf', () => [0, 1, 2, 3].map(i => at(cap(.1, 3.2, 8), 0, 9.6 + i * .46, -8.28, 0, 0, Math.PI / 2))), GL());
  // main turret with twin heavy guns
  const T = aTurret(body, {w: 6.2, l: 6.6, h: 2.6, y: 12.9, z: 1.0, cal: .42, blen: 9, twin: .95, smoke: false, ant: false});
  const mzs = [...T.mzs];
  // secondary turrets
  const sec = [];
  for (const sx of [-1, 1]) {
    const s = G(); s.position.set(sx * 3.6, 12.9, 5.6); body.add(s); sec.push(s);
    P(s, lathe([[0, 0], [1.1, 0], [1.15, .4], [.85, .9], [0, .95]]), L());
    P(s, barrel(.12, 2.6), ME(), sx * -.2, .5, .7); P(s, barrel(.12, 2.6), ME(), sx * .2, .5, .7);
    mzs.push(muzzle(s, 0, .5, 3.4));
  }
  // rear missile box
  const mb = G(); mb.position.set(0, 13.2, -5.2); mb.rotation.x = -.35; body.add(mb);
  P(mb, loft([{z: -1.2, w: 3.4, h: 1.4, n: 4}, {z: 1.2, w: 3.4, h: 1.5, n: 4}]), D());
  P(mb, merged('ttm', () => [0, 1, 2, 3].flatMap(i => [-.32, .32].map(y => at(cyl(.02, .25, .6, 10), -1.2 + i * .8, y, 1.45, Math.PI / 2)))), L());
  mzs.push(muzzle(mb, 0, 0, 1.8));
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T.tur, barrel: T.bar, anim: (t, w = 1) => {
    body.position.y = walkLegs(legs, t, 1.3, .18, w); body.rotation.z = Math.sin(t * 1.3) * .012 * w;
    T.tur.rotation.y = Math.sin(t * .35) * .35; sec.forEach((s, i) => { s.rotation.y = Math.sin(t * .8 + i * 2) * .6; });
  }};
  return g;
}

// =================== VEHICLES ===================

export function rocket_artillery() {
  const g = G();
  aWheels(g, [-2.3, -.9, 2.4], 1.45, .62, .55);
  P(g, loft([{z: -3.4, w: 2.2, h: .5, y: 1.05, n: 4}, {z: 3.6, w: 2.2, h: .5, y: 1.05, n: 4}]), D());
  for (const sx of [-1, 1]) P(g, loft([{z: -3.3, w: .7, h: .22, y: 1.34, n: 4}, {z: 1.6, w: .7, h: .22, y: 1.34, n: 4}]), L(), sx * 1.4);
  // armoured cab
  const cab = P(g, loft([{z: 1.7, w: 2.7, h: 1.6, y: 2.05, n: 3.4}, {z: 3.2, w: 2.7, h: 1.6, y: 2.05, n: 3.4, tt: .1}, {z: 3.9, w: 2.5, h: .9, y: 1.7, n: 3.4}, {z: 4.15, w: 2.2, h: .4, y: 1.45, n: 3}]), M());
  glaze(g, cab, [2.5, 3.55, .7, .7, 2.0, .62], [2.34, 2.55, .9, .54]);
  P(g, merged('rtg', () => [0, 1, 2].map(i => at(cap(.05, 1.1, 8), 0, 1.42 + i * .15, 4.17 - i * .04, 0, 0, Math.PI / 2))), D());
  P(g, merged('rtf', () => [-1, 1].map(s => at(loft([{z: 1.55, w: .62, h: .16, y: 1.12, n: 4}, {z: 1.95, w: .66, h: .2, y: 1.42, n: 4}, {z: 2.85, w: .66, h: .2, y: 1.42, n: 4}, {z: 3.25, w: .62, h: .16, y: 1.12, n: 4}], 16), s * 1.45))), L());
  for (const sx of [-1, 1]) { P(g, sph(.13, 10, 8), HL(), sx * .9, 1.55, 4.1); P(g, sph(.08, 8, 6), TL(), sx * 1.0, 1.35, -3.45); }
  P(g, cyl(.12, .12, .2, 10), AMB(), 0, 2.95, 2.4);
  // launcher
  const tur = G(); tur.position.set(0, 1.4, -1.3); g.add(tur);
  P(tur, cyl(.9, 1.0, .35, 20), ME(), 0, .2);
  const bar = G(); bar.position.set(0, .7, -.6); bar.rotation.x = -.45; tur.add(bar);
  P(bar, loft([{z: -1.6, w: 2.4, h: 1.3, y: .55, n: 4}, {z: 1.9, w: 2.4, h: 1.35, y: .55, n: 4}, {z: 2.05, w: 2.2, h: 1.2, y: .55, n: 4}]), M());
  P(bar, loft([{z: -1.5, w: 2.44, h: .14, y: .9, n: 5}, {z: 1.9, w: 2.44, h: .14, y: .9, n: 5}]), L());
  P(bar, merged('rtr', () => [0, 1, 2].map(i => at(loft([{z: -.09, w: 2.5, h: 1.42, n: 4}, {z: .09, w: 2.5, h: 1.42, n: 4}]), 0, .55, -1.2 + i * 1.35))), M2());
  P(bar, merged('rtb', () => { const o = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) o.push(at(cyl(.12, .12, .1, 10), -.8 + i * .4, .22 + j * .33, -1.62, Math.PI / 2)); return o; }), D());
  // firing side: dark tube plate with fifteen rocket heads
  const cells = f => [0, 1, 2, 3, 4].flatMap(i => [0, 1, 2].map(j => f(-.84 + i * .42, .2 + j * .36)));
  P(bar, merged('rtp', () => [at(loft([{z: 1.9, w: 2.16, h: 1.14, n: 7}, {z: 2.1, w: 2.16, h: 1.14, n: 7}], 24), 0, .56, 0)]), D());
  P(bar, merged('rto', () => cells((x, y) => at(tor(.155, .03, 14), x, y, 2.1))), ME()); P(bar, merged('rth', () => cells((x, y) => at(cyl(.01, .12, .3, 10), x, y, 2.14, Math.PI / 2))), L());
  for (const sx of [-1, 1]) P(bar, cyl(.12, .12, 1.6, 10), ME(), sx * .9, -.3, 0, Math.PI / 2 - .4);
  // high trunnion on two arms, tubes a little forward: the rear end swings free above the bed
  const mz = muzzle(bar, 0, .6, 2.4); for (const c of bar.children) c.position.z += .5; bar.position.y = 1.2; for (const s of [-1, 1]) P(tur, loft([{z: -.95, w: .22, h: 1.0, y: .7, n: 5}, {z: -.25, w: .22, h: 1.0, y: .7, n: 5}]), ME(), s * .75);
  g.userData = {muzzle: mz, turret: tur, barrel: bar, anim: t => { tur.rotation.y = Math.sin(t * .4) * .35; bar.rotation.x = -.45 + Math.sin(t * .7) * .08; }};
  return g;
}

export function siege_artillery() {
  const g = G();
  const W = 8.4, len = 17, rad = .9, H = 1.6;
  aTracks(g, len * .96, rad, W / 2 - .7, 1.3, 8);
  aTracks(g, len * .9, rad, W / 2 - 2.1, 1.2, 8);
  const hb = rad * 1.6, yc = hb + H / 2, top = hb + H;
  P(g, loft([{z: -len / 2, w: W * .9, h: H * .7, y: yc + .2, n: 4}, {z: -len / 2 + .4, w: W, h: H, y: yc, n: 4}, {z: len / 2 - 2.0, w: W, h: H, y: yc, n: 4}, {z: len / 2, w: W * .85, h: H * .4, y: yc - .3, n: 4}]), M());
  // driver cab front
  const cab = P(g, loft([{z: 4.8, w: 3.4, h: 1.4, y: top + .6, n: 3.4}, {z: 7.0, w: 3.2, h: 1.3, y: top + .55, n: 3.4}, {z: 7.8, w: 2.8, h: .6, y: top + .3, n: 3.4}]), L());
  glaze(g, cab, [top + .9, 7.4, .8, .6, 2.3, .62], [top + .72, 6.0, 1.3, .46]);
  for (const sx of [-1, 1]) {
    P(g, loft([{z: -len * .42, w: .2, h: .9, y: hb - .15, n: 6}, {z: len * .4, w: .2, h: .9, y: hb - .15, n: 6}]), L(), sx * (W / 2 + .1));
    // outrigger spades
    const sp = G(); sp.position.set(sx * (W / 2 + .2), yc, -len / 2 + 1.2); sp.rotation.z = sx * -.5; g.add(sp);
    P(sp, loft([{z: -.4, w: .5, h: .5, n: 4}, {z: .4, w: .5, h: .5, n: 4}]), D());
    limb(sp, V3(0, 0, 0), V3(sx * 1.8, -.6, 0), .2, ME());
    plate(sp, [[-.6, .4], [.6, .4], [.7, -.6], [-.7, -.6]], .2, D(), sx * 2.0, -1.0, 0, 0, Math.PI / 2);
    P(g, sph(.2, 10, 8), HL(), sx * 1.2, top + .4, 7.85);
  }
  P(g, loft([{z: -7.6, w: 4.4, h: .9, y: hb - .25, n: 4}, {z: 7.6, w: 4.4, h: .9, y: hb - .25, n: 4}]), D());
  P(g, merged('sgd', () => [-1, 1].flatMap(s => [at(loft([{z: -1.6, w: .9, h: .6, n: 4.5}, {z: 1.6, w: .9, h: .6, n: 4.5}]), s * 3.2, top + .2, 3.2), at(lathe([[0, 0], [.5, 0], [.48, .16], [0, .22]], 18), s * .9, top - .04, 3.6)])), L());
  P(g, merged('sgs', () => [-1, 1].flatMap(s => [-.55, 0, .55].map(x => at(cap(.24, 1.5, 12), s * 3.2 + x * .5, top + .62, 3.2 + 0, Math.PI / 2)))), ME());
  P(g, merged('sgl', () => [-1, 1].flatMap(s => [-3.6, 0, 3.6].map(z => at(cap(.08, 1.4, 8), s * (W / 2 - .02), yc + .1, z, Math.PI / 2)))), GL());
  for (const sx of [-1, 1]) P(g, louvre(1.5, 1.6, 5), D(), sx * 2.6, top + .03, -7.2);
  // gun cradle
  const tur = G(); tur.position.set(0, top, -2.6); g.add(tur);
  P(tur, cyl(2.4, 2.6, .5, 28), D(), 0, .25);
  for (const sx of [-1, 1]) P(tur, loft([{z: -2.8, w: .9, h: 2.2, y: 1.6, n: 4}, {z: 2.2, w: .9, h: 3.0, y: 2.0, n: 4}, {z: 2.8, w: .7, h: 1.8, y: 2.0, n: 4}]), M(), sx * 1.75);
  P(tur, loft([{z: -3.2, w: 2.6, h: 1.2, y: 1.2, n: 4}, {z: -1.6, w: 2.6, h: 1.2, y: 1.2, n: 4}]), L());
  const bar = G(); bar.position.set(0, 2.8, 1.6); bar.rotation.x = -.3; tur.add(bar);
  P(bar, sph(1.3, 20, 14), ME());
  P(bar, loft([{z: -3.2, w: 2.0, h: 2.0, n: 3}, {z: 1.6, w: 1.9, h: 1.9, n: 3}, {z: 2.2, w: 1.5, h: 1.5, n: 3}]), D());
  P(bar, barrel(.6, 17, 22), ME());
  for (const sx of [-1, 1]) P(bar, barrel(.22, 5.5, 12), M(), sx * .9, .5, 0);
  for (const z of [4.5, 9, 13]) P(bar, tor(.68, .14, 22), D(), 0, 0, z);
  P(bar, barrel(.82, 1.6, 22), D(), 0, 0, 16.2);
  for (let i = 0; i < 4; i++) P(bar, cap(.05, .6), GL(), 0, .95, -2.6 + i * 1.1, Math.PI / 2);
  P(tur, cyl(.04, .06, 3.2, 6), D(), -1.8, 3.4, -3.0);
  g.userData = {muzzle: muzzle(bar, 0, 0, 18), turret: tur, barrel: bar, anim: t => { tur.rotation.y = Math.sin(t * .25) * .18; bar.rotation.x = -.3 + Math.sin(t * .45) * .05; }};
  return g;
}
