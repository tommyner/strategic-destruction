// Aegis Union factories: heavy concrete and steel, rounded hangar roofs, blue/white.
// Also exports the shape helpers that factories_v.js reuses.
import * as THREE from 'three';
import {P, G, toon, glow, glass, loft, lathe, cyl, sph, cap, tor} from './lib.js';
import {AC} from './models_a.js';

export const FOOT = [16, 24, 32];
const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal);
const CON = () => toon(0xb3b7bd), COD = () => toon(0x8a9098), ASP = () => toon(0x4a5059);
const GLW = () => glow(AC.glow), AMB = () => glow(0xffc35a), RED = () => glow(0xff4a3a);

// ---------- shared helpers ----------
export function rrShape(w, d, r = 0, ch = 0) {
  const s = new THREE.Shape(), x = w / 2, z = d / 2;
  if (ch > 0) {
    s.moveTo(-x + ch, -z); s.lineTo(x - ch, -z); s.lineTo(x, -z + ch); s.lineTo(x, z - ch);
    s.lineTo(x - ch, z); s.lineTo(-x + ch, z); s.lineTo(-x, z - ch); s.lineTo(-x, -z + ch);
  } else if (r > 0) {
    r = Math.min(r, x * .99, z * .99);
    s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r); s.lineTo(x, z - r);
    s.quadraticCurveTo(x, z, x - r, z); s.lineTo(-x + r, z); s.quadraticCurveTo(-x, z, -x, z - r);
    s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z);
  } else { s.moveTo(-x, -z); s.lineTo(x, -z); s.lineTo(x, z); s.lineTo(-x, z); }
  s.closePath(); return s;
}
const geoCache = new Map();
const cached = (k, f) => { if (!geoCache.has(k)) geoCache.set(k, f()); return geoCache.get(k); };
// rounded (r) or chamfered (ch) slab, w (x) by d (z), from y=0 up to y=h
export function plate(w, d, h, r = .5, ch = 0, b = .1) {
  return cached(`p${w},${d},${h},${r},${ch},${b}`, () => {
    b = Math.min(b, h * .3, w * .2, d * .2);
    const g = new THREE.ExtrudeGeometry(rrShape(w - 2 * b, d - 2 * b, Math.max(0, r - b), Math.max(0, ch - b * .6)),
      {depth: Math.max(.01, h - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 5});
    g.translate(0, 0, b); g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g;
  });
}
// profile [x,y] points extruded along z, centred on z
export function ext(pts, depth, b = .06) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, {depth: Math.max(.01, depth - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4});
  g.translate(0, 0, -depth / 2 + b); g.computeVertexNormals(); return g;
}
// upper half of a superellipse: rounded arch, from right foot over the top to left foot
export function archPts(w, h, n = 2.2, seg = 18) {
  const p = [];
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI, c = Math.cos(a), s = Math.sin(a);
    p.push([Math.sign(c) * Math.abs(c) ** (2 / n) * w / 2, Math.abs(s) ** (2 / n) * h]);
  }
  return p;
}
export const band = (outer, inner) => outer.concat(inner.slice().reverse());
export function exitAt(par, x, y, z, ry = 0) { const o = new THREE.Object3D(); o.name = 'exit'; o.position.set(x, y, z); o.rotation.y = ry; par.add(o); return o; }
// per-model glow material that can pulse without affecting other models
export function pulse(color) { const m = new THREE.MeshBasicMaterial({color, toneMapped: false}); m.userData.base = new THREE.Color(color); return m; }
export const setPulse = (m, k) => m.color.copy(m.userData.base).multiplyScalar(.35 + .65 * Math.max(0, Math.min(1, k)));
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);
export function limb(par, a, b, r, mat) {
  const d = b.clone().sub(a), m = P(par, cap(r, d.length()), mat);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}
// diorama water block (top at y = 0): lighter surface, deeper body
export function waterBlock(par, w, d, r = 2, round = false, depth = 2.2) {
  if (round) {
    const R = w / 2;
    P(par, lathe([[0, -depth], [R, -depth], [R, -.35], [0, -.35]], 48), toon(0x2c6aa8), 0, 0, 0, 0, 0, 0, false);
    P(par, lathe([[0, -.35], [R + .05, -.35], [R + .05, 0], [0, 0]], 48), toon(0x4aa6e2), 0, 0, 0, 0, 0, 0, false);
  } else {
    P(par, plate(w, d, depth - .35, r, 0, .15), toon(0x2c6aa8), 0, -depth, 0, 0, 0, 0, false);
    P(par, plate(w + .1, d + .1, .35, r, 0, .08), toon(0x4aa6e2), 0, -.35, 0, 0, 0, 0, false);
  }
}
// light wave streaks on a water surface
export function waves(par, w, d, n, seed = 1) {
  const g = cached('wave', () => loft([{z: -.9, w: .05, h: .03}, {z: 0, w: .22, h: .05}, {z: .9, w: .05, h: .03}], 8));
  let s = seed;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < n; i++) P(par, g, toon(0xe4f6ff), (r() - .5) * w, .01, (r() - .5) * d, 0, r() * .6 - .3, 0, false);
}
// nano-construction arm: returns group; animate with arm.userData.swing(t)
export function nanoArm(par, x, y, z, ry, mats, tipMat, s = 1) {
  const a = new THREE.Group(); a.position.set(x, y, z); a.rotation.y = ry; par.add(a);
  P(a, cyl(.55 * s, .7 * s, .5 * s, 16), mats[0]);
  const up = new THREE.Group(); up.position.y = .5 * s; a.add(up);
  P(up, sph(.42 * s, 14, 10), mats[1]);
  limb(up, V3(0, 0, 0), V3(0, 2.4 * s, .6 * s), .24 * s, mats[0]);
  const fore = new THREE.Group(); fore.position.set(0, 2.4 * s, .6 * s); up.add(fore);
  P(fore, sph(.3 * s, 12, 8), mats[1]);
  limb(fore, V3(0, 0, 0), V3(0, -.4 * s, 2 * s), .18 * s, mats[0]);
  P(fore, cyl(.14 * s, .26 * s, .45 * s, 10), mats[1], 0, -.45 * s, 2.15 * s, Math.PI / 2 - .2);
  P(fore, sph(.16 * s, 10, 8), tipMat, 0, -.5 * s, 2.45 * s);
  a.userData.swing = t => { up.rotation.y = Math.sin(t * .9) * .5; up.rotation.x = Math.sin(t * 1.3) * .15; fore.rotation.x = .2 + Math.sin(t * 1.7 + 1) * .3; };
  return a;
}

// ---------- Aegis parts ----------
// rounded hangar: body, ribs, portal frame and door; front faces +z. Returns {g, front}
function hangar(par, w, h, len, x, y, z, o = {}) {
  const g = G(); g.position.set(x, y, z); g.rotation.y = o.ry ?? 0; par.add(g);
  const n = o.n ?? 2.3;
  P(g, ext(archPts(w, h, n), len, .08), o.body ?? L());
  const rib = ext(band(archPts(w + .45, h + .25, n), archPts(w - .05, h - .03, n)), .45, .05);
  const ribs = o.ribs ?? 4;
  for (let i = 0; i < ribs; i++) P(g, rib, o.rib ?? M(), 0, 0, -len / 2 + .3 + i * (len - .6) / (ribs - 1));
  P(g, loft([{z: -len / 2 + .3, w: Math.min(1.4, w * .14), h: .45, n: 4}, {z: len / 2 - .3, w: Math.min(1.4, w * .14), h: .45, n: 4}]), ME(), 0, h + .08);
  const dw = w * (o.door ?? .62), dh = h * (o.doorH ?? .68), dn = o.doorN ?? n;
  P(g, ext(band(archPts(dw + 1.2, dh + .7, dn), archPts(dw, dh, dn)), .7, .08), o.frame ?? M(), 0, 0, len / 2 + .2);
  P(g, ext(archPts(dw, dh, dn), .2, .02), D(), 0, 0, len / 2 + .05);
  const sl = cached(`slat${dw}`, () => loft([{z: -dw * .45, w: .12, h: .12}, {z: dw * .45, w: .12, h: .12}], 8));
  for (let i = 1; i <= 3; i++) P(g, sl, ME(), 0, dh * i / 4.4, len / 2 + .22, 0, Math.PI / 2, 0, false);
  return {g, front: z + len / 2 + .5, dw, dh};
}
function stack(par, x, z, y0, h, r = .7) {
  P(par, lathe([[0, 0], [r * 1.35, 0], [r * 1.3, .6], [r * 1.05, .9], [r, h - .7], [r * 1.12, h - .6], [r * 1.12, h], [r * .8, h], [r * .8, h - .2], [0, h - .2]], 20), L(), x, y0, z);
  P(par, tor(r * 1.02, .09, 20), M(), x, y0 + h * .55, z, Math.PI / 2);
  P(par, tor(r * 1.0, .09, 20), M(), x, y0 + h * .7, z, Math.PI / 2);
  P(par, sph(.12, 8, 6), RED(), x + r * 1.12, y0 + h - .3, z);
}
function radarDish(par, x, y, z, s = 1) {
  const r = G(); r.position.set(x, y, z); par.add(r);
  P(r, cyl(.25 * s, .35 * s, .8 * s, 12), ME(), 0, .4 * s, 0);
  const d = G(); d.position.y = 1 * s; d.rotation.x = -.5; r.add(d);
  P(d, lathe([[0, 0], [1.4 * s, .35 * s], [1.55 * s, .6 * s], [1.45 * s, .62 * s], [0, .18 * s]], 24), L(), 0, 0, 0, Math.PI / 2, 0, 0);
  P(d, cyl(.05 * s, .05 * s, 1.1 * s, 6), ME(), 0, 0, .55 * s, Math.PI / 2);
  P(d, sph(.14 * s, 10, 8), GLW(), 0, 0, 1.1 * s);
  return r;
}
function tower(par, x, z, y0, h, s = 1, o = {}) {
  const t = G(); t.position.set(x, y0, z); par.add(t);
  P(t, lathe([[0, 0], [1.2 * s, 0], [1.0 * s, .5], [.85 * s, h], [0, h]], 20), L());
  P(t, tor(.9 * s, .1, 20), M(), 0, h * .35, 0, Math.PI / 2);
  P(t, lathe([[0, 0], [1.5 * s, 0], [2.2 * s, 1.6 * s], [2.0 * s, 1.75 * s], [0, 1.75 * s]], 24), M(), 0, h);
  P(t, lathe([[2.05 * s, 0], [2.35 * s, 1.0 * s], [1.95 * s, 1.0 * s], [1.7 * s, 0]], 24), glass(0x9fd8ff), 0, h + 1.75 * s);
  P(t, lathe([[0, 0], [2.4 * s, 0], [2.3 * s, .35 * s], [1.2 * s, .7 * s], [0, .75 * s]], 24), L(), 0, h + 2.75 * s);
  P(t, cyl(.06, .06, 2.4 * s, 6), ME(), .5 * s, h + 4.6 * s, 0);
  P(t, sph(.14, 8, 6), RED(), .5 * s, h + 5.85 * s, 0);
  let rad = null;
  if (o.radar) rad = radarDish(t, -.6 * s, h + 3.4 * s, 0, .7 * s);
  return {t, rad, top: h + 3.5 * s};
}
// lattice-look tower crane: returns slewing group
function towerCrane(par, x, z, y0, h, jib, s = 1) {
  const c = G(); c.position.set(x, y0, z); par.add(c);
  P(c, plate(1.6 * s, 1.6 * s, .5, .2), COD());
  const mast = cached(`mast${h}`, () => loft([{z: 0, w: .7, h: .7, n: 6}, {z: h, w: .7, h: .7, n: 6}], 12).rotateX(-Math.PI / 2));
  P(c, mast, M(), 0, .5);
  const br = cached('brace', () => cyl(.06, .06, 1.1, 5));
  for (let i = 0; i < Math.floor(h / 1.4); i++) for (const sx of [-1, 1]) P(c, br, ME(), sx * .36, 1.2 + i * 1.4, 0, 0, 0, .7 * (i % 2 ? 1 : -1), false);
  const sl = G(); sl.position.y = h + .5; c.add(sl);
  P(sl, plate(1.3, 1.6, .7, .2), L(), .9, 0, .2);
  P(sl, plate(.9, .9, .6, .15), glass(0x9fd8ff), 1.0, .05, .95);
  P(sl, loft([{z: -jib * .32, w: .55, h: .6, n: 6}, {z: jib, w: .45, h: .5, n: 6}, {z: jib + .3, w: .2, h: .25, n: 6}]), M(), 0, .9);
  P(sl, plate(1.4, 1.2, 1.0, .2), COD(), 0, .5, -jib * .3);
  P(sl, cyl(.04, .04, 2.2, 6), ME(), 0, 2.0, 0);
  limb(sl, V3(0, 3.1, 0), V3(0, 1.1, jib * .95), .04, ME()); limb(sl, V3(0, 3.1, 0), V3(0, 1.1, -jib * .3), .04, ME());
  const hook = G(); hook.position.set(0, .7, jib * .7); sl.add(hook);
  P(hook, cyl(.03, .03, 3, 5), D(), 0, -1.5, 0);
  P(hook, plate(.5, .3, .4, .1), AMB(), 0, -3.3, 0);
  sl.userData.hook = hook;
  return sl;
}
// gantry crane spanning `span` along x; returns {g, trolley}
function gantry(par, span, h, x, y0, z, s = 1) {
  const g = G(); g.position.set(x, y0, z); par.add(g);
  for (const sx of [-1, 1]) {
    P(g, plate(.7 * s, 2.6 * s, .5, .2), D(), sx * span / 2, 0);
    for (const sz of [-1, 1]) limb(g, V3(sx * span / 2, .4, sz * 1.1 * s), V3(sx * span / 2, h, 0), .2 * s, M());
  }
  P(g, loft([{z: -span / 2 - .5, w: .8 * s, h: .9 * s, n: 5}, {z: span / 2 + .5, w: .8 * s, h: .9 * s, n: 5}]), M(), 0, h + .3, 0, 0, Math.PI / 2);
  P(g, loft([{z: -span / 2 - .3, w: .6 * s, h: .2, n: 4}, {z: span / 2 + .3, w: .6 * s, h: .2, n: 4}]), AMB(), 0, h + .82, 0, 0, Math.PI / 2, 0);
  const tr = G(); tr.position.y = h - .3; g.add(tr);
  P(tr, plate(1.3 * s, 1.5 * s, .8 * s, .2), L(), 0, 0);
  P(tr, cyl(.04, .04, h * .45, 5), D(), 0, -h * .22, 0);
  P(tr, plate(.8 * s, .5, .4, .1), AMB(), 0, -h * .45 - .2, 0);
  return {g, tr};
}
function lamp(par, x, y0, z, mat, h = 2.4) { P(par, cyl(.06, .08, h, 6), D(), x, y0 + h / 2, z); P(par, sph(.16, 8, 6), mat, x, y0 + h + .1, z); }
function base(g, F, extra = 0) {
  P(g, plate(F + .4, F + .4, .28, 1.0 + extra), M());
  P(g, plate(F, F, .5, .9 + extra), CON());
}
const bollardG = () => cached('boll', () => lathe([[0, 0], [.22, 0], [.2, .35], [.3, .45], [0, .5]], 10));
const pileG = () => cached('pile', () => cyl(.28, .28, 3.2, 10));

// ================= ROBOT FACTORY =================
export function botLab(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow), anim = [];
  base(g, F);
  const w = 8.5 + (t - 1) * 2.5, h = 7 + (t - 1) * 2, len = 9 + (t - 1) * 3, zc = -F * .1;
  const hall = hangar(g, w, h, len, 0, .5, zc, {ribs: 3 + t, door: .58, doorH: .66});
  // apron and boot pad in front of the door
  const zf = hall.front, ad = F / 2 - zf - .3;
  P(g, plate(hall.dw + 2, ad, .06, .3), ASP(), 0, .5, zf + ad / 2);
  P(g, lathe([[0, 0], [2.2, 0], [2.2, .08], [0, .08]], 32), COD(), 0, .56, zf + ad * .5);
  P(g, tor(2.0, .07, 32), p, 0, .64, zf + ad * .5, Math.PI / 2);
  // door light bar
  P(hall.g, cap(.13, hall.dw * .55, 8), p, 0, hall.dh + .25, len / 2 + .62, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) P(hall.g, sph(.22, 10, 8), p, sx * (hall.dw / 2 + .35), hall.dh * .35, len / 2 + .62);
  P(hall.g, tor(.55, .12, 20), GLW(), 0, h * .86, len / 2 + .3);
  // signature assembly tower: tall drum with a dome, beside the hall
  const tx = t === 3 ? F / 2 - 3.2 : w / 2 + 1.8, tz = t === 3 ? -F / 2 + 3.2 : zc - len * .2, th = h + 2 + t;
  P(g, lathe([[0, 0], [2.0, 0], [1.8, .6], [1.7, th], [0, th]], 24), L(), tx, .5, tz);
  for (let i = 1; i <= 3; i++) P(g, tor(1.75, .14, 24), M(), tx, .5 + th * i / 4, tz, Math.PI / 2);
  P(g, lathe([[1.9, 0], [1.9, .3], [1.5, 1.4], [.8, 2.1], [0, 2.3], [0, 0]], 24), M(), tx, .5 + th, tz);
  P(g, plate(1.3, .3, 2.2, .1), glass(0x9fd8ff), tx, .5 + th * .55, tz + 1.6);
  P(g, cyl(.05, .05, 2.4, 6), ME(), tx, th + 3.5, tz); P(g, sph(.13, 8, 6), RED(), tx, th + 4.7, tz);
  if (t === 3) anim.push(radarDish(g, tx, .5 + th + 2.2, tz, .9));
  // control annex
  const ax = -(w / 2 + 1.95), az = t === 1 ? zc + len * .15 : F / 2 - 4.2;
  P(g, plate(3.6, 4.2, 3.2, .6), L(), ax, .5, az);
  P(g, plate(3.7, .5, .9, .15), glass(0x9fd8ff), ax, 2.4, az + 1.9);
  P(g, plate(3.8, 4.4, .3, .6), M(), ax, 3.7, az);
  P(g, cyl(.45, .45, .5, 14), ME(), ax - .7, 4, az - .8); P(g, cyl(.45, .45, .5, 14), ME(), ax + .6, 4, az - .8);
  // nano arms flanking the door
  const arms = [];
  const armX = hall.dw / 2 + 1.4;
  for (const sx of [-1, 1]) arms.push(nanoArm(g, sx * armX, .5, zf + .6, sx * -1.2, [M(), ME()], p, 1 + (t - 1) * .15));
  if (t === 3) for (const sx of [-1, 1]) arms.push(nanoArm(g, sx * (armX + 1.8), .5, zf + ad - 1.2, sx * -2.2, [M(), ME()], p, 1.2));
  // tier 2+: side wings, stacks, roof gantry
  if (t >= 2) {
    const w2 = w * .55, h2 = h * .55, l2 = len * .75;
    const sides = t === 3 ? [-1, 1] : [-1];
    for (const sx of sides) {
      const wg = hangar(g, w2, h2, l2, sx * (w / 2 + w2 / 2 + .2), .5, zc - len * .08, {ribs: 3, door: .6, doorH: .62});
      P(wg.g, cap(.1, wg.dw * .5, 6), p, 0, wg.dh + .2, l2 / 2 + .62, 0, 0, Math.PI / 2);
    }
    const ns = t === 3 ? 4 : 2;
    for (let i = 0; i < ns; i++) stack(g, -w * .3 + i * (w * .6) / Math.max(1, ns - 1), zc - len / 2 - 1.6, .5, h * .85 + (i % 2) * 1.2, .65);
    for (const sx of [-1, 1]) P(g, loft([{z: -len / 2, w: .3, h: .3, n: 4}, {z: len / 2, w: .3, h: .3, n: 4}]), D(), sx * w * .22, .5 + h * .97, zc);
  }
  if (t === 3) {
    for (const [x, z] of [[-F / 2 + 1, F / 2 - 1], [F / 2 - 1, F / 2 - 1], [-F / 2 + 1, -F / 2 + 1]]) lamp(g, x, .5, z, p, 3);
  }
  const radars = anim;
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, .56, zf + ad * .5), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 3));
    arms.forEach((a, i) => a.userData.swing(tt + i * 1.7));
    radars.forEach(r => { if (r) r.rotation.y = tt * 1.2; });
  }};
  return g;
}

// ================= TANK FACTORY =================
export function tankFactory(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow);
  base(g, F);
  const w = [11, 13, 15][t - 1], h = [5.2, 6.4, 7.6][t - 1], len = [9.5, 13, 16][t - 1];
  const mx = [0, 2.6, 0][t - 1], zc = -F / 2 + .8 + len / 2;
  const n = 3.4;
  const v = hangar(g, w, h, len, mx, .5, zc, {n, ribs: 3 + t, door: .78, doorH: .78, doorN: 5});
  const zf = v.front, ad = F / 2 - zf - .2;
  P(v.g, cap(.14, v.dw * .7, 8), p, 0, v.dh + .3, len / 2 + .62, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) P(v.g, sph(.2, 10, 8), AMB(), sx * (v.dw / 2 + .4), .8 + i * 1.2, len / 2 + .62);
  // roof skylights
  for (let i = 0; i < 2 + t; i++) P(v.g, plate(w * .35, .9, .25, .2), glass(0x9fd8ff), 0, h * .985, -len / 2 + 1.5 + i * (len - 3) / (1 + t));
  // apron with tread marks and rails for the gantry crane
  P(g, plate(v.dw + 3, ad, .06, .3), ASP(), mx, .5, zf + ad / 2);
  const tread = cached('tread', () => plate(.5, 1.0, .02, .05));
  for (const sx of [-1, 1]) for (let i = 0; i < Math.floor(ad / 1.4); i++) P(g, tread, D(), mx + sx * 1.3, .57, zf + .8 + i * 1.4, 0, 0, 0, false);
  const span = v.dw + 2.4;
  for (const sx of [-1, 1]) P(g, plate(.35, ad, .12, .05), ME(), mx + sx * span / 2, .56, zf + ad / 2);
  const gc = gantry(g, span, h * .9, mx, .56, zf + ad / 2, 1 + (t - 1) * .2);
  // side lean-to sheds with vents
  for (const sx of t === 1 ? [-1, 1] : t === 2 ? [1] : []) {
    const sw = 2.4 + t * .2, sh = h * .5, sl = len * .7;
    const gg = G(); gg.position.set(mx + sx * (w / 2 + sw / 2 - .2), .5, zc - len * .1); g.add(gg);
    P(gg, ext([[sw / 2, 0], [sw / 2, sh * .55], [-sw / 2, sh], [-sw / 2, 0]].map(([x, y]) => [x * -sx, y]), sl, .08), M());
    for (let i = 0; i < 3; i++) P(gg, cyl(.35, .35, .45, 12), ME(), sx * .3, sh * .85, -sl / 3 + i * sl / 3);
  }
  // smoke stacks at the rear
  for (let i = 0; i < t; i++) stack(g, mx + w / 2 - 1.2 - i * 1.9, zc - len / 2 + 1.2, .5 + h * .7, 3.5 + i * .8, .55);
  // parallel production bays for tier 2+
  const bays = t === 2 ? [-1] : t === 3 ? [-1, 1] : [];
  for (const sx of bays) {
    const bw = t === 2 ? 6.2 : 7.2, bh = h * .7, bl = len * .85;
    const bx = mx + sx * (w / 2 + bw / 2 + .3);
    const b = hangar(g, bw, bh, bl, bx, .5, zc - len * .05, {n, ribs: 3, door: .72, doorH: .75, doorN: 5});
    P(b.g, cap(.1, b.dw * .6, 6), p, 0, b.dh + .25, bl / 2 + .62, 0, 0, Math.PI / 2);
    P(g, plate(b.dw + 1, F / 2 - b.front, .06, .2), ASP(), bx, .5, (b.front + F / 2) / 2);
  }
  let rad = null;
  if (t === 3) { rad = radarDish(g, mx - w * .25, .5 + h * .93, zc - len * .3, 1.1); P(g, lathe([[0, 0], [1, 0], [.9, 1], [0, 1]], 16), L(), mx - w * .25, .5 + h * .9, zc - len * .3); }
  if (t >= 2) for (const sx of [-1, 1]) lamp(g, mx + sx * (span / 2 + 1), .5, F / 2 - 1.2, p, 3.2);
  g.userData = {footprint: [F, F], exit: exitAt(g, mx, .56, zf + 1.2), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 2.6));
    gc.g.position.z = zf + ad / 2 + Math.sin(tt * .5) * (ad / 2 - 1.2);
    gc.tr.position.x = Math.sin(tt * .8) * span * .35;
    if (rad) rad.rotation.y = tt * 1.2;
  }};
  return g;
}

// ================= AIRFIELD =================
export function airfield(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow), chase = [];
  base(g, F);
  const rw = 3.2 + t * .9, rl = F - 1.4, rx = F / 2 - rw / 2 - 1.2 - (t - 1) * .5;
  P(g, plate(rw, rl, .08, .4), ASP(), rx, .5, 0);
  P(g, plate(rw + .3, rl + .3, .06, .45), L(), rx, .5, 0);
  const dash = cached('dash', () => plate(.22, 1.2, .03, .05));
  for (let z = -rl / 2 + 3; z < rl / 2 - 2.5; z += 2.2) P(g, dash, L(), rx, .58, z, 0, 0, 0, false);
  const thr = cached('thr' + t, () => plate(.25, 1.6, .03, .05));
  for (const ez of [-1, 1]) for (let i = 0; i < 4; i++) P(g, thr, L(), rx - rw * .35 + i * rw * .7 / 3, .58, ez * (rl / 2 - 1.2), 0, 0, 0, false);
  const lg = cached('rlight', () => sph(.12, 8, 6));
  for (const sx of [-1, 1]) for (let i = 0; i < 6 + t * 2; i++) {
    const m = pulse(i % 2 ? 0xffffff : AC.glow);
    P(g, lg, m, rx + sx * (rw / 2 + .2), .62, -rl / 2 + .6 + i * (rl - 1.2) / (5 + t * 2), 0, 0, 0, false); chase.push([m, i]);
  }
  // taxiway from the hangar row to the runway
  const hx = -F / 2 + 3.6 + (t - 1) * .8, hl0 = 5.5 + t, tx0 = hx + hl0 / 2 + 1.3;
  P(g, plate(2.4, t === 1 ? 6 : F - 3, .07, .2), ASP(), tx0, .5, t === 1 ? -F * .1 : 0);
  P(g, plate(rx - rw / 2 - tx0, 2.2 + t * .3, .07, .2), ASP(), (rx - rw / 2 + tx0) / 2, .5, -F * .1);
  // hangars (doors face the runway)
  const hw = 5 + t * .8, hh = 3.2 + t * .6, hl = 5.5 + t;
  const nh = t, hzs = [];
  for (let i = 0; i < nh; i++) {
    const z = nh === 1 ? -F * .1 : -F / 2 + hw / 2 + 1.2 + i * (F - hw - 2.4) / (nh - 1);
    const hg = hangar(g, hw, hh, hl, hx, .5, z, {ry: Math.PI / 2, ribs: 3, door: .78, doorH: .76, n: 2.6});
    P(hg.g, cap(.08, hg.dw * .6, 6), p, 0, hg.dh + .2, hl / 2 + .62, 0, 0, Math.PI / 2);
    hzs.push(z);
  }
  // control tower
  const tw = tower(g, rx - rw / 2 - 2.6 - (t - 1) * .4, F / 2 - 3.2 - (t - 1) * .6, .5, 4 + t * 2, .8 + t * .15, {radar: t >= 2});
  // windsock
  P(g, cyl(.05, .05, 3, 6), ME(), rx - rw / 2 - 1, 2, -F / 2 + 1.5);
  const sock = G(); sock.position.set(rx - rw / 2 - 1, 3.4, -F / 2 + 1.5); g.add(sock);
  P(sock, loft([{z: 0, w: .45, h: .45, n: 2}, {z: 1.4, w: .25, h: .25, n: 2}], 10), toon(0xf08a3c));
  if (t >= 2) { // fuel tanks
    for (let i = 0; i < t; i++) { P(g, lathe([[0, 0], [1.1, 0], [1.1, 1.6], [.8, 2.0], [0, 2.1]], 20), L(), -4.5 + i * 2.4, .5, F / 2 - 1.8); P(g, tor(1.12, .08, 20), M(), -4.5 + i * 2.4, 1.5, F / 2 - 1.8, Math.PI / 2); }
  }
  let big = null;
  if (t === 3) { big = radarDish(g, 0, .5 + 2.5, -F / 2 + 4, 1.3); P(g, lathe([[0, 0], [1.4, 0], [1.2, 2.5], [0, 2.5]], 16), L(), 0, .5, -F / 2 + 4); }
  g.userData = {footprint: [F, F], exit: exitAt(g, rx, .6, -rl / 2 + 2), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 2.2));
    const k = (tt * 6) % (6 + t * 2);
    chase.forEach(([m, i]) => setPulse(m, Math.abs(i - k) < .8 ? 1 : .25));
    if (tw.rad) tw.rad.rotation.y = tt * 1.5;
    if (big) big.rotation.y = -tt * .8;
    sock.rotation.y = Math.sin(tt * .7) * .5; sock.rotation.x = Math.sin(tt * 3) * .05;
  }};
  return g;
}

// ================= HARBOR (surface shipyard on the shore) =================
export function harbor(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow), cranes = [];
  waterBlock(g, F, F, 1.2);
  const ld = F * .36, qz = -F / 2 + ld; // quay edge z
  P(g, plate(F, ld, 3.2, .8), COD(), 0, -2.2, -F / 2 + ld / 2);
  P(g, plate(F - .2, ld - .2, .3, .7), CON(), 0, .7, -F / 2 + ld / 2);
  P(g, loft([{z: -F / 2 + .2, w: .5, h: .3, n: 4}, {z: F / 2 - .2, w: .5, h: .3, n: 4}]), M(), 0, 1.0, qz - .3, 0, Math.PI / 2, 0);
  for (let i = 0; i < 5 + t * 2; i++) P(g, bollardG(), D(), -F / 2 + 1 + i * (F - 2) / (4 + t * 2), 1.0, qz - .7);
  waves(g, F, F * .55, 6 + t * 3, t);
  // warehouse shed on land
  const sw = 5 + t, sl = Math.min(ld - 1.5, 4 + t);
  hangar(g, sw, 3 + t * .5, sl, -F / 2 + sw / 2 + 1, 1.0, -F / 2 + .6 + sl / 2, {ribs: 3, door: .6, doorH: .6, n: 2.6});
  // dry dock basin: two walls out into the water with a hull under construction
  const dw = 5 + t * 1.6, dl = F - ld - 1.2 + (t === 1 ? 0 : 0), dx = -F * .12;
  for (const sx of [-1, 1]) {
    P(g, plate(1.4, dl, 3.2, .3), CON(), dx + sx * (dw / 2 + .7), -2.2, qz + dl / 2);
    P(g, plate(1.5, dl + .1, .25, .3), M(), dx + sx * (dw / 2 + .7), 1.0, qz + dl / 2);
    for (let i = 0; i < 3; i++) lamp(g, dx + sx * (dw / 2 + 1.2), 1.25, qz + 1 + i * (dl - 2) / 2, p, 2);
  }
  // hull in primer grey with scaffold ribs
  const hl = dl * .8, hw = dw * .62, hz = qz + dl * .48;
  P(g, loft([{z: -hl / 2, w: hw * .8, h: 1.8, y: .2, n: 3, tb: .4}, {z: hl * .2, w: hw, h: 2.0, y: .25, n: 3, tb: .5}, {z: hl * .42, w: hw * .55, h: 2.1, y: .35, n: 3, tb: .8}, {z: hl / 2, w: .1, h: 2.1, y: .45, n: 3, tb: .9}]), toon(0x9aa3ab), dx, 0, hz);
  const rib = cached('hrib' + t, () => new THREE.TorusGeometry(hw * .55, .07, 8, 16, Math.PI));
  for (let i = 0; i < 3 + t; i++) P(g, rib, ME(), dx, .9, hz - hl * .35 + i * hl * .55 / (2 + t), 0, 0, 0);
  // pier with pilings
  const pw = 2.4 + t * .3, px = F / 2 - pw / 2 - 1.2, pl = F - ld - 1;
  P(g, plate(pw, pl, .4, .2), CON(), px, .6, qz + pl / 2);
  for (let i = 0; i < 4 + t; i++) for (const sx of [-1, 1]) P(g, pileG(), D(), px + sx * (pw / 2 - .2), -1.0, qz + .8 + i * (pl - 1.2) / (3 + t));
  for (let i = 0; i < 3 + t; i++) P(g, bollardG(), D(), px - pw / 2 + .3, 1.0, qz + 1 + i * (pl - 2) / (2 + t));
  // cranes
  cranes.push(towerCrane(g, px + pw * .1, qz + pl * .55, 1.0, 7 + t * 2, 5 + t * 1.5));
  if (t >= 2) cranes.push(towerCrane(g, dx - dw / 2 - .7, qz + 1.2, 1.25, 8 + t * 2, 5 + t * 1.5));
  let gc = null;
  if (t === 3) gc = gantry(g, dw + 1.4, 8, dx, 1.25, hz, 1.4);
  if (t >= 2) { const b = G(); b.position.set(F / 2 - 1.8, 1.0, -F / 2 + 1.8); g.add(b); P(b, lathe([[0, 0], [.9, 0], [.7, 5], [0, 5]], 16), L()); for (let i = 0; i < 3; i++) P(b, tor(.8 - i * .06, .12, 16), M(), 0, 1.2 + i * 1.4, 0, Math.PI / 2); P(b, sph(.4, 12, 8), p, 0, 5.3, 0); }
  g.userData = {footprint: [F, F], exit: exitAt(g, dx, 0, F / 2 - .8), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 2.4));
    cranes.forEach((c, i) => { c.rotation.y = Math.sin(tt * .35 + i * 2) * 1.1 + (i ? 1.6 : -.6); c.userData.hook.position.y = .7 + Math.sin(tt * .9 + i) * .6; });
    if (gc) { gc.g.position.z = hz + Math.sin(tt * .4) * hl * .3; gc.tr.position.x = Math.sin(tt * .9) * dw * .3; }
  }};
  return g;
}

// ================= SUBMARINE YARD (pens in the water) =================
function dockedSub(par, x, z, s = 1) {
  const g = G(); g.position.set(x, -.65, z); par.add(g);
  P(g, loft([{z: -4.5 * s, w: .6, h: .6}, {z: -3 * s, w: 1.8 * s, h: 1.8 * s}, {z: 2.8 * s, w: 1.9 * s, h: 1.9 * s}, {z: 4.2 * s, w: 1.2 * s, h: 1.2 * s}, {z: 4.8 * s, w: .3, h: .3}], 18), toon(0x34435a));
  P(g, loft([{z: .3 * s, w: .5 * s, h: 2.6 * s}, {z: 1.8 * s, w: .45 * s, h: 2.3 * s}, {z: 2.0 * s, w: .3 * s, h: 1.9 * s}], 14).rotateX(-Math.PI / 2), toon(0x34435a), 0, 0, 1.2 * s);
  return g;
}
export function subYard(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow), buoys = [];
  waterBlock(g, F, F, 1.6);
  waves(g, F, F, 8 + t * 3, 3 + t);
  const np = t, pw = 5.4 + t * .4, wall = 1.4, bw = np * pw + (np + 1) * wall, bd = F * .55 + (t - 1) * .5, bh = 3.4 + t * .7;
  const bz = -F / 2 + .8 + bd / 2, front = bz + bd / 2;
  // concrete bunker with rounded edges
  P(g, plate(bw, bd, bh + 2, 1.0, 0, .35), CON(), 0, -2, bz);
  P(g, plate(bw + .3, bd + .3, .6, 1.1, 0, .2), COD(), 0, bh - .2, bz);
  P(g, plate(bw - 1.2, bd - 1.2, .7, .8, 0, .25), CON(), 0, bh + .35, bz);
  for (let i = 0; i < 2 + t; i++) P(g, plate(bw - 1.6, .5, .3, .1), M(), 0, bh + 1.0, bz - bd / 2 + 1.5 + i * (bd - 3) / (1 + t));
  // pen mouths (arched openings with dark water) on the front face
  for (let i = 0; i < np; i++) {
    const x = -bw / 2 + wall + pw / 2 + i * (pw + wall);
    P(g, ext(archPts(pw, bh * .78, 3), .3, .03), D(), x, -.01, front + .02);
    P(g, ext(band(archPts(pw + .9, bh * .78 + .45, 3), archPts(pw, bh * .78, 3)), .6, .06), M(), x, -.01, front + .25);
    P(g, cap(.1, pw * .5, 6), p, x, bh * .78 + .7, front + .5, 0, 0, Math.PI / 2);
    if (i % 2 === 0) dockedSub(g, x, front + 1.0, .75 + t * .08);
    // guide buoys
    for (const sx of [-1, 1]) {
      const b = pulse(sx < 0 ? 0xff4a3a : 0x5aff7a);
      P(g, lathe([[0, -.3], [.35, -.3], [.4, .2], [.2, .7], [0, .75]], 12), sx < 0 ? toon(0xd84a3a) : toon(0x3ea65a), x + sx * (pw / 2 + .2), 0, F / 2 - 1.4);
      P(g, sph(.12, 8, 6), b, x + sx * (pw / 2 + .2), .85, F / 2 - 1.4); buoys.push(b);
    }
  }
  // vents, hatches, mast
  for (let i = 0; i < np + 1; i++) {
    const x = -bw / 2 + wall / 2 + i * (pw + wall);
    P(g, lathe([[0, 0], [.6, 0], [.6, 1.2], [.75, 1.3], [.75, 1.6], [0, 1.6]], 14), L(), x, bh + 1.05, bz - bd * .25);
  }
  P(g, plate(2.4, 2.4, 1.8, .4), L(), bw / 2 - 2.2, bh + 1.05, bz + bd * .2);
  P(g, plate(2.5, .4, .6, .1), glass(0x9fd8ff), bw / 2 - 2.2, bh + 2.0, bz + bd * .2 + 1.1);
  let rad = null, cr = null;
  if (t >= 2) cr = towerCrane(g, -bw / 2 + 1.6, bz + bd * .1, bh + 1.05, 5 + t, 4 + t);
  if (t === 3) {
    rad = radarDish(g, bw / 2 - 2.2, bh + 2.85, bz + bd * .2, 1);
    P(g, cyl(.15, .2, 6, 8), ME(), 0, bh + 4.05, bz - bd * .35);
    for (let i = 0; i < 3; i++) P(g, cyl(.04, .04, 1.6 - i * .3, 6), ME(), 0, bh + 3.5 + i * 1.4, bz - bd * .35, 0, 0, Math.PI / 2);
    P(g, sph(.15, 8, 6), RED(), 0, bh + 7.15, bz - bd * .35);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, -bw / 2 + wall + pw / 2 + Math.floor(np / 2) * (pw + wall), -1.0, front + 1.5), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 2));
    buoys.forEach((b, i) => setPulse(b, Math.sin(tt * 3 + i) > .6 ? 1 : .2));
    if (rad) rad.rotation.y = tt * 1.1;
    if (cr) { cr.rotation.y = Math.sin(tt * .3) * 1.2; cr.userData.hook.position.y = .7 + Math.sin(tt) * .5; }
  }};
  return g;
}

// ================= NAVAL PLATFORM (floating yard in open water) =================
export function navalPlatform(t) {
  const F = FOOT[t - 1], g = G(), p = pulse(AC.glow), cranes = [];
  waterBlock(g, F + 1.5, F + 1.5, 0, true, 2.2);
  waves(g, F * .9, F * .9, 10 + t * 3, 7 + t);
  const dw = 5.6 + t * 2.2, dl = F - 3, wt = 1.8 + t * .3, wh = 2.6 + t * .7;
  // two pontoon walls (hull-shaped), joined at the stern, open at the bow (+z)
  const wallG = loft([{z: -dl / 2, w: wt * .85, h: wh + 1.4, y: (wh - 1.4) / 2, n: 4.5, tb: .2}, {z: -dl / 2 + .8, w: wt, h: wh + 1.4, y: (wh - 1.4) / 2, n: 4.5, tb: .2}, {z: dl / 2 - 1.4, w: wt, h: wh + 1.4, y: (wh - 1.4) / 2, n: 4.5, tb: .2}, {z: dl / 2, w: wt * .5, h: wh + 1.2, y: (wh - 1.2) / 2 + .1, n: 4, tb: .4}], 24);
  for (const sx of [-1, 1]) {
    const x = sx * (dw / 2 + wt / 2);
    P(g, wallG, M(), x, 0, 0);
    P(g, plate(wt * .9, dl - 1.6, .25, .3), L(), x, wh, -.3);
    P(g, loft([{z: -dl / 2 + .5, w: wt * 1.02, h: .35, n: 4}, {z: dl / 2 - 1.2, w: wt * 1.02, h: .35, n: 4}]), L(), x, .7, 0);
    for (let i = 0; i < 4 + t; i++) P(g, bollardG(), D(), x - sx * (wt / 2 - .25), wh + .25, -dl / 2 + 1.5 + i * (dl - 3.5) / (3 + t));
    for (let i = 0; i < 3; i++) lamp(g, x + sx * (wt / 2 - .3), wh + .25, -dl / 2 + 2 + i * (dl - 5) / 2, p, 2);
  }
  P(g, plate(dw + .2, 2.2, wh + 1.4, .3), M(), 0, -1.4, -dl / 2 + 1.1);
  P(g, plate(dw + .2, 2.3, .25, .3), L(), 0, wh, -dl / 2 + 1.1);
  // battleship hull under construction inside the dock
  const hl = dl * .78, hw = dw * .66, hz = .6;
  P(g, loft([{z: -hl / 2, w: hw * .78, h: 2.2, y: .5, n: 3, tb: .4}, {z: hl * .15, w: hw, h: 2.4, y: .5, n: 3, tb: .5}, {z: hl * .4, w: hw * .6, h: 2.6, y: .65, n: 3, tb: .8}, {z: hl / 2, w: .1, h: 2.6, y: .8, n: 3, tb: .9}]), toon(0x9aa3ab), 0, 0, hz);
  P(g, plate(hw * .9, hl * .55, .12, .3), toon(0x6f7780), 0, 1.6, hz - hl * .08);
  P(g, plate(hw * .55, hl * .2, 1.6, .2), toon(0xb9c0c7), 0, 1.7, hz - hl * .05);
  const sc = cached('scaf' + t, () => new THREE.TorusGeometry(hw * .58, .07, 8, 16, Math.PI));
  for (let i = 0; i < 2 + t; i++) P(g, sc, ME(), 0, 1.2, hz + hl * .15 + i * 1.6);
  // control house on the stern
  P(g, plate(3.4, 2.0, 2.2, .4), L(), -dw * .2, wh + .25, -dl / 2 + 1.1);
  P(g, plate(3.5, .3, .6, .1), glass(0x9fd8ff), -dw * .2, wh + 1.4, -dl / 2 + 2.0);
  P(g, cyl(.08, .1, 4, 8), ME(), dw * .25, wh + 2.25, -dl / 2 + 1.1);
  P(g, sph(.15, 8, 6), RED(), dw * .25, wh + 4.35, -dl / 2 + 1.1);
  cranes.push(towerCrane(g, dw / 2 + wt / 2, -dl * .15, wh + .25, 4 + t * 2, dw * .75 + 2));
  if (t >= 2) cranes.push(towerCrane(g, -(dw / 2 + wt / 2), dl * .2, wh + .25, 4 + t * 2, dw * .75 + 2));
  let gc = null, rad = null;
  if (t === 3) {
    gc = gantry(g, dw + wt, 8.5, 0, wh + .25, 0, 1.5);
    rad = radarDish(g, dw * .25, wh + 4.4, -dl / 2 + 1.1, .9);
    P(g, lathe([[0, 0], [2.4, 0], [2.4, .25], [0, .25]], 28), D(), -(dw / 2 + wt / 2), wh + .25, -dl * .32);
    P(g, tor(1.8, .08, 28), AMB(), -(dw / 2 + wt / 2), wh + .55, -dl * .32, Math.PI / 2);
  }
  g.userData = {footprint: [F, F], exit: exitAt(g, 0, 0, dl / 2 + 1), anim: tt => {
    setPulse(p, .5 + .5 * Math.sin(tt * 2.4));
    cranes.forEach((c, i) => { c.rotation.y = Math.sin(tt * .3 + i * 2.5) * .9 + (i ? -1.3 : 1.3); c.userData.hook.position.y = .7 + Math.sin(tt * .8 + i) * .6; });
    if (gc) { gc.g.position.z = Math.sin(tt * .35) * dl * .3; gc.tr.position.x = Math.sin(tt * .8) * dw * .35; }
    if (rad) rad.rotation.y = tt * 1.3;
  }};
  return g;
}
