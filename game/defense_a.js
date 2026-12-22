// Aegis Union defences and sensors: heavy concrete bunkers, blue/white armour, cyan glow.
// Also exports small shared helpers used by defense_v.js.
import * as THREE from 'three';
import {P, G, toon, glow, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';

export const C = {main: 0x4f7fc4, light: 0xd8dee6, dark: 0x2c3340, metal: 0x8d96a3, glow: 0x7fe6ff, navy: 0x8996a6,
  con: 0xaaa89f, con2: 0x8b8981, haz: 0xf2c230, red: 0xe0463b, white: 0xf1f3f6, panel: 0x27477f, foil: 0xd8b25a};
const M = () => toon(C.main), L = () => toon(C.light), D = () => toon(C.dark), ME = () => toon(C.metal);
const CO = () => toon(C.con), CO2 = () => toon(C.con2), GL = () => glow(C.glow), RED = () => glow(0xff4a3a);

// ---------- shared helpers ----------
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const UP = V3(0, 1, 0);
export const vloft = st => loft(st).rotateX(-Math.PI / 2);
export const mz = (par, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); par.add(o); return o; };
export const halfDome = r => new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
export const clamp01 = k => Math.min(1, Math.max(0, k));
export const ease = k => { k = clamp01(k); return k * k * (3 - 2 * k); };
// rounded, slightly bevelled box (length along z)
export function rbox(w, h, d, n = 4, b = .1) {
  return loft([{z: -d / 2, w: w - b * 2, h: h - b * 2, n}, {z: -d / 2 + b, w, h, n}, {z: d / 2 - b, w, h, n}, {z: d / 2, w: w - b * 2, h: h - b * 2, n}]);
}
// bunker footing from y=0 up to h, top edge chamfered inward by `inset`
export function footing(w, d, h, inset = .4, n = 4) {
  return vloft([{z: 0, w, h: d, n}, {z: h * .65, w, h: d, n}, {z: h, w: w - inset * 2, h: d - inset * 2, n}]);
}
export const octPad = (r, h) => lathe([[0, 0], [r, 0], [r, h * .6], [r * .9, h], [0, h]], 8);
// cylinder rod between two points
export function rod(par, a, b, r, mat, seg = 8) {
  const d = b.clone().sub(a), m = P(par, cyl(r, r, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}
// parabolic dish opening toward +y (rotate x by PI/2 to face +z)
export const dish = (R, depth, th = .2, seg = 32) => lathe([[0, 0], [R * .4, depth * .16], [R * .75, depth * .56], [R, depth], [R * 1.02, depth + th], [R * .75, depth * .56 + th], [R * .4, depth * .16 + th], [0, th]], seg);
// curved radar antenna: length along x, height along y, concave toward +z
export function curvedBar(len, hgt, th, bow) {
  const st = [];
  for (let i = 0; i <= 10; i++) { const u = i / 10 * 2 - 1; st.push({z: u * len / 2, w: hgt * (1 - .25 * u * u), h: th, y: bow * u * u, n: 4}); }
  return loft(st, 16).rotateY(Math.PI / 2).rotateX(Math.PI / 2);
}
export const noseGeo = lathe([[.2, 0], [.19, .2], [.13, .42], [.05, .55], [0, .58]], 12).rotateX(Math.PI / 2);
// expanding sonar ping ring on the water surface
export function pingRing(par, color, r, y = .06) {
  const mat = new THREE.MeshBasicMaterial({color, transparent: true, opacity: .6, depthWrite: false, toneMapped: false});
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, .08, 6, 56), mat); m.rotation.x = Math.PI / 2; m.position.y = y; par.add(m);
  return t => { const f = ((t * .45) % 1 + 1) % 1; m.scale.setScalar(1 + f * 2.2); mat.opacity = .75 * (1 - f); };
}
// satellite uplink: orbit the satellite, aim the dish (yaw/pitch groups) at it and draw the data beam from the feed tip
export function uplinkRig({g, orbit, sat, yaw, pit, tip, color, speed = .22}) {
  const bm = new THREE.MeshBasicMaterial({color, transparent: true, opacity: .3, depthWrite: false, toneMapped: false});
  const beam = new THREE.Mesh(cyl(.16, .16, 1, 10), bm); g.add(beam);
  const pulse = new THREE.Mesh(sph(.34, 10, 8), glow(color)); g.add(pulse);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), pv = new THREE.Vector3(), d = new THREE.Vector3();
  return t => {
    orbit.rotation.y = t * speed; sat.position.y = Math.sin(t * 1.3) * .35; sat.rotation.z = Math.sin(t * .7) * .08;
    sat.getWorldPosition(b); g.worldToLocal(b); pit.getWorldPosition(pv); g.worldToLocal(pv);
    const dx = b.x - pv.x, dy = b.y - pv.y, dz = b.z - pv.z;
    yaw.rotation.y = Math.atan2(dx, dz); pit.rotation.x = -Math.atan2(dy, Math.hypot(dx, dz));
    tip.getWorldPosition(a); g.worldToLocal(a);
    d.copy(b).sub(a); const len = d.length();
    beam.position.copy(a).addScaledVector(d, .5); beam.quaternion.setFromUnitVectors(UP, d.divideScalar(len)); beam.scale.set(1, len, 1);
    pulse.position.copy(a).lerp(b, ((t * .8) % 1 + 1) % 1);
  };
}
const blink = (m, t, rate = 2, ph = 0) => m.scale.setScalar(Math.sin(t * rate + ph) > 0 ? 1 : .35);
// small concrete footing with dark plinth band
function bunkerBase(g, w, d, h) { P(g, footing(w, d, h, .4), CO()); P(g, footing(w + .12, d + .12, .3, 0), CO2()); }

// ---------- SHORT RANGE ----------
export function mg_turret() {
  const g = G();
  bunkerBase(g, 5, 5, 1.5);
  P(g, rbox(2.6, .32, .3, 6, .05), D(), 0, .85, 2.45);
  for (const sx of [-1, 1]) P(g, rbox(.9, .2, 1.6, 4, .06), CO2(), sx * 1.6, 1.52, -.8);
  const tur = G(); tur.position.y = 1.5; g.add(tur);
  P(tur, cyl(1.55, 1.7, .35, 28), ME(), 0, .17);
  P(tur, halfDome(1.45), M(), 0, .3).scale.set(1, .8, 1.05);
  P(tur, tor(1.44, .09, 32), L(), 0, .36, 0, Math.PI / 2);
  P(tur, lathe([[0, 0], [.42, 0], [.44, .22], [.3, .42], [0, .45]], 16), L(), -.45, 1.3, -.35);
  P(tur, rbox(.7, .8, 1.0, 4, .1), toon(0x5f6b4c), -1.5, .7, -.2);
  P(tur, cyl(.03, .03, 1.6, 6), D(), .75, 1.6, -.75);
  P(tur, sph(.09, 10, 8), GL(), .75, 2.42, -.75);
  const bar = G(); bar.position.set(0, .75, 1.05); tur.add(bar);
  P(bar, rbox(1.5, .75, 1.0, 3, .12), L(), 0, 0, .1);
  const muzzles = [];
  for (const sx of [-1, 1]) {
    P(bar, barrel(.08, 2.3, 10), D(), sx * .36, 0, .5);
    P(bar, barrel(.13, .5, 12), ME(), sx * .36, 0, 2.4);
    P(bar, rbox(.28, .35, .8, 3, .05), D(), sx * .9, -.05, -.1);
    muzzles.push(mz(bar, sx * .36, 0, 3));
  }
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [5, 5],
    anim: t => { tur.rotation.y = Math.sin(t * .7) * .9; bar.rotation.x = -.08 + Math.sin(t * 1.3) * .08; }};
  return g;
}

// open pedestal gun: curved shield in front, breech and crew deck visible from behind
export function cannon_turret() {
  const g = G();
  P(g, octPad(3.3, 1.0), CO(), 0, 0, 0, 0, Math.PI / 8); P(g, lathe([[3.33, .12], [3.33, .42], [3.05, .42], [3.05, .12]], 8), M(), 0, 0, 0, 0, Math.PI / 8);
  for (let i = 0; i < 7; i++) { const a = .75 + i * .8; P(g, cap(.3, .75, 10), CO2(), Math.sin(a) * 2.75, 1.15, Math.cos(a) * 2.75, Math.PI / 2, a + Math.PI / 2, 0).rotation.order = 'YXZ'; }
  const tur = G(); tur.position.y = 1.0; g.add(tur);
  P(tur, cyl(1.75, 1.95, .35, 28), ME(), 0, .17); P(tur, lathe([[0, 0], [.95, 0], [.7, .5], [.7, .9], [0, .9]], 20), D(), 0, .3);
  P(tur, new THREE.LatheGeometry([[1.72, .3], [1.98, .3], [1.98, 1.3], [1.7, 2.5], [1.46, 2.5], [1.72, 1.3], [1.72, .3]].map(([r, y]) => new THREE.Vector2(r, y)), 22, -1.25, 2.5), M());
  P(tur, new THREE.LatheGeometry([[1.95, 1.05], [2.05, 1.05], [2.05, 1.35], [1.95, 1.35], [1.95, 1.05]].map(([r, y]) => new THREE.Vector2(r, y)), 22, -1.27, 2.54), L());
  for (const sx of [-1, 1]) { const x = sx * Math.sin(1.25), z = Math.cos(1.25); rod(tur, V3(x * 1.85, .3, z * 1.85), V3(x * 1.85, 1.3, z * 1.85), .15, L()); rod(tur, V3(x * 1.85, 1.3, z * 1.85), V3(x * 1.58, 2.5, z * 1.58), .15, L()); P(tur, rbox(.3, 1.5, 1.0, 4, .08), L(), sx * .62, 1.25, .1); }
  P(tur, rbox(1.5, .16, 1.3, 5, .04), D(), 0, .45, -1.1); P(tur, rbox(.55, .5, .8, 4, .08), toon(0x5f6b4c), -1.05, .65, -.85); for (let i = 0; i < 3; i++) P(tur, cyl(.12, .12, .75, 10), toon(0xc9a24a), -1.25 + i * .2, 1.1, -.85);
  P(tur, rbox(.35, .3, .5, 4, .05), D(), .85, 1.95, .3); P(tur, sph(.1, 10, 8), GL(), .85, 1.95, .02); P(tur, cyl(.03, .03, 1.6, 6), D(), -.95, 2.9, .9);
  const bar = G(); bar.position.set(0, 1.45, .2); tur.add(bar);
  P(bar, rbox(.8, .85, 1.7, 4, .12), ME(), 0, 0, -.45); P(bar, rbox(.6, .6, .3, 4, .06), D(), 0, 0, -1.4); P(bar, sph(.6), L(), 0, 0, 1.6); P(bar, barrel(.2, 6.2), ME(), 0, 0, .3); P(bar, barrel(.12, 2.4, 10), D(), 0, .38, .2); P(bar, barrel(.29, .7), D(), 0, 0, 3.2); P(bar, barrel(.33, .7), D(), 0, 0, 6.3);
  g.userData = {muzzle: mz(bar, 0, 0, 7.1), turret: tur, barrel: bar, footprint: [6.5, 6.5],
    anim: t => { tur.rotation.y = Math.sin(t * .5) * .7; bar.rotation.x = -.05 + Math.sin(t * .9) * .06; }};
  return g;
}

export function missile_turret() {
  const g = G();
  bunkerBase(g, 5.2, 5.2, 1.3);
  const tur = G(); tur.position.y = 1.3; g.add(tur);
  P(tur, cyl(1.3, 1.6, .6, 24), ME(), 0, .3);
  P(tur, lathe([[0, 0], [1.1, 0], [1.1, .9], [.8, 1.3], [0, 1.35]], 24), M(), 0, .6);
  for (const sx of [-1, 1]) P(tur, rbox(.35, 1.8, 1.2, 4, .08), L(), sx * 1.0, 1.6, 0);
  const bar = G(); bar.position.set(0, 2.1, 0); bar.rotation.x = -.35; tur.add(bar);
  P(bar, cyl(.25, .25, 2.4, 12), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  const muzzles = [];
  for (const sx of [-1, 1]) {
    const px = sx * 1.85;
    P(bar, rbox(1.4, 1.4, 2.8, 4, .15), L(), px, 0, .1);
    P(bar, rbox(1.46, .3, 2.2, 5, .05), M(), px, 0, -.1);
    for (let i = 0; i < 4; i++) {
      const x = px + (i % 2 - .5) * .62, y = (Math.floor(i / 2) - .5) * .62;
      P(bar, cyl(.25, .25, .1, 12), D(), x, y, 1.5, Math.PI / 2);
      P(bar, noseGeo, toon(C.red), x, y, 1.5);
      muzzles.push(mz(bar, x, y, 2.1));
    }
  }
  P(tur, cyl(.08, .1, 1.4, 8), ME(), 0, 2.6, -1.0);
  const rad = G(); rad.position.set(0, 3.3, -1.0); tur.add(rad);
  P(rad, dish(.7, .25, .1, 20), L(), 0, 0, 0, Math.PI / 2.3);
  P(rad, cyl(.03, .03, .6, 6), D(), 0, .25, .3, Math.PI / 2);
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [5.5, 5.5],
    anim: t => { tur.rotation.y = Math.sin(t * .6) * .8; bar.rotation.x = -.35 + Math.sin(t * 1.1) * .1; rad.rotation.y = t * 3; }};
  return g;
}

// ---------- MID RANGE ----------
export function heavy_cannon_turret() {
  const g = G();
  P(g, octPad(4.7, 1.0), CO2(), 0, 0, 0, 0, Math.PI / 8);
  P(g, octPad(3.9, 2.0), CO(), 0, 0, 0, 0, Math.PI / 8);
  P(g, lathe([[3.83, 1.0], [3.83, 1.3], [3.6, 1.3], [3.6, 1.0]], 8), M(), 0, 0, 0, 0, Math.PI / 8);
  for (let i = 0; i < 4; i++) P(g, rbox(.9, .5, .6, 4, .08), CO2(), Math.sin(i * Math.PI / 2 + .8) * 4.2, 1.2, Math.cos(i * Math.PI / 2 + .8) * 4.2, 0, i * Math.PI / 2 + .8);
  const tur = G(); tur.position.y = 2.0; g.add(tur);
  P(tur, cyl(2.6, 2.8, .45, 32), ME(), 0, .22);
  P(tur, loft([{z: -3.0, w: 3.6, h: 1.3, y: 1.3, n: 3}, {z: -2.6, w: 4.8, h: 1.9, y: 1.35, n: 3}, {z: 1.4, w: 5.0, h: 1.9, y: 1.35, n: 3}, {z: 2.6, w: 3.8, h: 1.5, y: 1.3, n: 3}, {z: 3.0, w: 2.6, h: .9, y: 1.25, n: 3}]), M());
  P(tur, loft([{z: -2.6, w: 4.9, h: .24, y: 2.2, n: 5}, {z: 1.4, w: 5.05, h: .24, y: 2.2, n: 5}]), L());
  for (let i = 0; i < 3; i++) P(tur, rbox(3.2, .14, .14, 4, .03), D(), 0, 1.0 + i * .4, -3.05);
  for (const sx of [-1, 1]) {
    P(tur, loft([{z: -2.4, w: .26, h: 1.3, n: 4}, {z: 1.6, w: .26, h: 1.3, n: 4}, {z: 2.2, w: .2, h: .7, n: 4}]), L(), sx * 2.6, 1.3);
    for (let i = 0; i < 3; i++) P(tur, cyl(.13, .13, .55, 8), D(), sx * 2.0, 2.35, -2.2 + i * .32, .6);
  }
  P(tur, lathe([[0, 0], [.55, 0], [.58, .3], [.4, .55], [0, .58]], 16), L(), -1.2, 2.3, -1.1);
  P(tur, sph(.1, 10, 8), GL(), -1.2, 2.95, -.8);
  P(tur, cyl(.03, .03, 2.2, 6), D(), 1.6, 3.3, -2.2);
  const bar = G(); bar.position.set(0, 1.35, 2.6); tur.add(bar);
  P(bar, rbox(2.8, 1.3, 1.0, 3, .15), L(), 0, 0, .1);
  const muzzles = [];
  for (const sx of [-1, 1]) {
    const x = sx * .7;
    P(bar, barrel(.22, 7.2), ME(), x, 0, .4);
    P(bar, barrel(.33, 1.0), D(), x, 0, 3.0);
    P(bar, barrel(.35, .7), D(), x, 0, 7.3);
    muzzles.push(mz(bar, x, 0, 8.1));
  }
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [9.5, 9.5],
    anim: t => { tur.rotation.y = Math.sin(t * .4) * .6; bar.rotation.x = -.08 + Math.sin(t * .8) * .06; }};
  return g;
}

export function mortar_battery() {
  const g = G();
  P(g, octPad(4.9, .5), CO2(), 0, 0, 0, 0, Math.PI / 8);
  P(g, lathe([[3.7, .4], [4.6, .4], [4.6, 1.2], [4.25, 1.75], [3.8, 1.75], [3.7, 1.35], [3.7, .4]], 8), CO(), 0, 0, 0, 0, Math.PI / 8);
  P(g, lathe([[4.63, .6], [4.63, .85], [4.4, .85], [4.4, .6]], 8), M(), 0, 0, 0, 0, Math.PI / 8);
  P(g, cyl(3.75, 3.75, .1, 8), CO2(), 0, .48, 0, 0, Math.PI / 8);
  for (const [x, z, r] of [[-2.6, -1.8, .4], [2.6, -1.8, -.4], [-2.4, 2.0, -.3]]) {
    P(g, rbox(1.2, .7, .8, 4, .08), toon(0x5f6b4c), x, .9, z, 0, r);
    for (let i = 0; i < 3; i++) P(g, cyl(.14, .14, .7, 10), toon(0xc9a24a), x + (i - 1) * .3, 1.6, z, 0, r);
  }
  const tur = G(); tur.position.y = .5; g.add(tur);
  P(tur, cyl(2.0, 2.2, .4, 28), ME(), 0, .2);
  P(tur, rbox(3.6, .6, 2.6, 4, .1), M(), 0, .65, 0);
  for (const sx of [-1, 1]) P(tur, rbox(.4, 1.9, 1.1, 3, .1), L(), sx * 1.65, 1.6, 0);
  const bar = G(); bar.position.set(0, 2.15, 0); bar.rotation.x = -1.05; tur.add(bar);
  P(bar, cyl(.22, .22, 3.6, 12), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  const muzzles = [];
  for (const i of [-1, 0, 1]) {
    P(bar, barrel(.42, 3.4, 18), D(), i * 1.0, 0, -1.0);
    P(bar, barrel(.52, .5, 18), ME(), i * 1.0, 0, -1.2);
    P(bar, barrel(.5, .35, 18), L(), i * 1.0, 0, 2.1);
    muzzles.push(mz(bar, i * 1.0, 0, 2.6));
  }
  g.userData = {muzzle: muzzles[1], muzzles, turret: tur, barrel: bar, footprint: [10, 10],
    anim: t => { tur.rotation.y = Math.sin(t * .35) * .5; bar.rotation.x = -1.05 + Math.sin(t * .9) * .08; }};
  return g;
}

// open quad mount: four spread barrels between two great side wheels, ammunition drums and radar behind
export function flak_battery() {
  const g = G();
  P(g, octPad(3.9, 1.2), CO(), 0, 0, 0, 0, Math.PI / 8); P(g, lathe([[3.93, .12], [3.93, .4], [3.6, .4], [3.6, .12]], 8), M(), 0, 0, 0, 0, Math.PI / 8);
  P(g, lathe([[0, 0], [1.9, 0], [1.5, .9], [0, .9]], 24), CO2(), 0, 1.1);
  const tur = G(); tur.position.y = 1.95; g.add(tur);
  P(tur, cyl(1.9, 2.0, .35, 28), ME(), 0, .17); P(tur, rbox(4.6, .5, 2.6, 4, .1), M(), 0, .55, -.3);
  for (const sx of [-1, 1]) {
    P(tur, vloft([{z: 0, w: .5, h: 2.2, n: 4}, {z: 1.9, w: .45, h: 1.4, n: 4}]), M(), sx * 1.95, .6, 0); P(tur, cyl(1.15, 1.15, .4, 28), L(), sx * 2.35, 2.2, 0, 0, 0, Math.PI / 2); P(tur, tor(1.0, .1, 28), M(), sx * 2.56, 2.2, 0, 0, Math.PI / 2); P(tur, cyl(.35, .35, .5, 14), D(), sx * 2.4, 2.2, 0, 0, 0, Math.PI / 2);
    P(tur, cyl(.72, .72, .8, 20), L(), sx * 1.05, 1.35, -1.5, 0, 0, Math.PI / 2); P(tur, cyl(.3, .3, .86, 12), D(), sx * 1.05, 1.35, -1.5, 0, 0, Math.PI / 2);
  }
  const bar = G(); bar.position.set(0, 2.2, 0); bar.rotation.x = -.6; tur.add(bar);
  P(bar, cyl(.32, .32, 4.2, 14), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  const muzzles = [], sleeve = barrel(.24, 1.5, 12), tube = barrel(.12, 4.2, 10), cone = lathe([[.1, 0], [.16, 0], [.3, .6], [.24, .6]], 14).rotateX(Math.PI / 2);
  for (const sx of [-1, 1]) P(bar, rbox(.7, 1.9, 1.7, 4, .12), L(), sx * 1.05, 0, -.1);
  for (const [x, y] of [[-1.05, .55], [1.05, .55], [-1.05, -.55], [1.05, -.55]]) { P(bar, sleeve, D(), x, y, .6); P(bar, tube, ME(), x, y, .8); P(bar, cone, D(), x, y, 4.8); muzzles.push(mz(bar, x, y, 5.5)); }
  P(bar, rbox(.7, .5, .6, 4, .08), D(), 0, .35, .4); P(bar, sph(.16, 10, 8), GL(), 0, .35, .74);
  P(tur, cyl(.1, .14, 2.4, 8), ME(), 0, 2.0, -1.9);
  const rad = G(); rad.position.set(0, 3.3, -1.9); tur.add(rad); P(rad, curvedBar(2.4, .7, .12, .25), L(), 0, .2, 0, -.2); P(rad, sph(.12, 10, 8), GL(), 0, .65, 0);
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [8, 8],
    anim: t => { tur.rotation.y = Math.sin(t * .9) * 1.0; bar.rotation.x = -.6 + Math.sin(t * 1.4) * .1; rad.rotation.y = t * 4 - tur.rotation.y; }};
  return g;
}

// ---------- LONG RANGE ----------
// refined from the original preview artillery (same silhouette and style)
// armoured cupola: a ribbed dome with a firing slot, one very long gun, loading house as counterweight
export function long_cannon() {
  const g = G();
  P(g, octPad(6.0, .5), CO2(), 0, 0, 0, 0, Math.PI / 8); P(g, lathe([[0, 0], [5.2, 0], [5.2, .6], [4.6, .9], [4.4, 1.4], [0, 1.4]], 32), toon(0x9b9a92)); P(g, lathe([[5.23, .15], [5.23, .45], [4.9, .45], [4.9, .15]], 32), M());
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .5; P(g, sph(.12, 8, 6), GL(), Math.sin(a) * 4.5, 1.42, Math.cos(a) * 4.5); }
  const tur = G(); tur.position.y = 1.4; g.add(tur); const R = 3.5;
  P(tur, cyl(3.7, 3.85, .4, 36), ME(), 0, .2); P(tur, lathe([[0, 0], [R, 0], [R, .8], [0, .8]], 36), M(), 0, .35);
  P(tur, new THREE.SphereGeometry(R, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(), 0, 1.1); P(tur, lathe([[R - .1, 0], [R + .2, 0], [R + .2, .4], [R - .1, .4]], 36), L(), 0, .95);
  for (const a of [.62, -.62]) P(tur, new THREE.TorusGeometry(R + .02, .15, 8, 28, Math.PI), L(), 0, 1.1, 0, 0, a + Math.PI / 2, 0);
  P(tur, new THREE.SphereGeometry(R + .05, 6, 10, Math.PI / 2 - .24, .48, .42, 1.1), D(), 0, 1.1, 0, 0, 0, 0, false);
  P(tur, rbox(3.2, 2.5, 2.4, 4, .2), L(), 0, 1.7, -3.7); P(tur, rbox(3.36, .4, 2.56, 5, .06), M(), 0, 2.88, -3.7); P(tur, rbox(1.8, .6, .2, 4, .05), D(), 0, 1.9, -4.95); for (const sx of [-1, 1]) P(tur, rbox(.1, .5, 1.3, 4, .03), GL(), sx * 1.62, 1.8, -3.7);
  P(tur, lathe([[0, 0], [.6, 0], [.62, .35], [.4, .6], [0, .62]], 16), L(), -1.3, 4.05, -1.0); P(tur, sph(.1, 10, 8), GL(), -1.3, 4.7, -.7); P(tur, cyl(.03, .03, 2.6, 6), D(), 1.1, 4.2, -3.2);
  const bar = G(); bar.position.set(0, 1.9, 1.3); bar.rotation.x = -.42; tur.add(bar);
  P(bar, lathe([[0, 0], [.95, 0], [.95, 1.4], [.8, 1.6], [.8, 3.8], [.62, 4.2], [.55, 8.6], [.48, 9], [.48, 13.4], [0, 13.4]], 24).rotateX(Math.PI / 2), ME(), 0, 0, .4); for (const sx of [-1, 1]) P(bar, barrel(.22, 4.4), D(), sx * .85, .5, 1.2);
  P(bar, barrel(.92, .7), M(), 0, 0, 5.0); P(bar, barrel(.7, .4), L(), 0, 0, 9.2); P(bar, lathe([[.4, 0], [.72, .1], [.8, 1.3], [.6, 1.5], [.4, 1.5]], 20).rotateX(Math.PI / 2), D(), 0, 0, 12.7);
  g.userData = {muzzle: mz(bar, 0, 0, 14.3), turret: tur, barrel: bar, footprint: [12, 12],
    anim: t => { tur.rotation.y = Math.sin(t * .4) * .5; bar.rotation.x = -.42 + Math.sin(t * .5) * .05; }};
  return g;
}

export function plasma_artillery() {
  const g = G();
  P(g, octPad(7.8, .7), CO2(), 0, 0, 0, 0, Math.PI / 8);
  P(g, lathe([[0, 0], [6.6, 0], [6.6, 1.0], [6.0, 1.5], [5.6, 2.2], [0, 2.2]], 40), CO(), 0, .3);
  P(g, lathe([[6.63, .55], [6.63, .9], [6.3, .9], [6.3, .55]], 40), M(), 0, .3);
  P(g, lathe([[4.7, 2.2], [5.0, 2.2], [5.0, 2.27], [4.7, 2.27]], 40), GL(), 0, .3);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; P(g, rbox(1.0, 1.4, 1.4, 4, .1), CO2(), Math.sin(a) * 6.7, 1.0, Math.cos(a) * 6.7, 0, a); }
  const tur = G(); tur.position.y = 2.5; g.add(tur);
  P(tur, cyl(3.6, 3.9, .5, 36), ME(), 0, .25); P(tur, lathe([[0, 0], [4.3, 0], [4.3, .6], [3.9, .9], [0, .9]], 40), M(), 0, .5);
  // open carriage: a caged plasma core between two cheeks, fed by standing tanks
  for (const sx of [-1, 1]) {
    P(tur, vloft([{z: 0, w: .9, h: 5.6, y: -.2, n: 4}, {z: 1.8, w: .85, h: 4.4, y: -1, n: 4}, {z: 3.2, w: .7, h: 2.0, y: -2.2, n: 4}]), M(), sx * 2.35, 1.2, .6); P(tur, cyl(1.0, 1.0, .35, 24), L(), sx * 2.85, 2.6, 2.6, 0, 0, Math.PI / 2); P(tur, cyl(.45, .45, .5, 14), D(), sx * 2.85, 2.6, 2.6, 0, 0, Math.PI / 2);
    P(tur, cyl(.8, .8, 4.2, 20), L(), sx * 2.5, 3.3, -3.0); P(tur, lathe([[0, 0], [.8, 0], [.65, .4], [0, .55]], 20), M(), sx * 2.5, 5.4, -3.0); for (const y of [2.2, 3.4, 4.6]) P(tur, tor(.84, .09, 24), GL(), sx * 2.5, y, -3.0, Math.PI / 2); rod(tur, V3(sx * 2.3, 4.4, -2.6), V3(sx * 1.0, 3.9, -1.4), .2, ME());
  }
  const orb = P(tur, sph(1.45, 24, 16), GL(), 0, 3.3, -.8); P(tur, sph(1.75, 24, 16), toon(C.glow, {transparent: true, opacity: .3, depthWrite: false}), 0, 3.3, -.8); for (const r of [0, Math.PI / 2]) P(tur, tor(1.95, .16, 36), L(), 0, 3.3, -.8, 0, r); P(tur, tor(1.95, .16, 36), D(), 0, 3.3, -.8, Math.PI / 2);
  P(tur, rbox(2.2, .9, 2.4, 4, .12), D(), 0, 1.5, -.8); P(tur, rbox(3.0, 1.5, 1.0, 4, .15), D(), 0, 2.0, -3.9);
  const bar = G(); bar.position.set(0, 2.6, 2.6); bar.rotation.x = -.32; tur.add(bar); P(bar, cyl(.5, .5, 5.2, 16), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  P(bar, sph(1.5, 24, 16), ME());
  P(bar, barrel(.7, 17, 24), ME(), 0, 0, .5);
  P(bar, barrel(1.0, 1.6, 24), D(), 0, 0, 1.0);
  P(bar, barrel(.95, 1.0, 24), L(), 0, 0, 8.6);
  const coils = [];
  for (let i = 0; i < 6; i++) coils.push(P(bar, tor(.84, .17, 28), GL(), 0, 0, 3.4 + i * 2.1));
  P(bar, lathe([[.72, 0], [1.1, .4], [1.3, 1.4], [1.05, 1.65], [.55, 1.3], [0, 1.3]], 24), L(), 0, 0, 17.2, Math.PI / 2);
  const core = P(bar, sph(.55, 16, 12), GL(), 0, 0, 18.6);
  g.userData = {muzzle: mz(bar, 0, 0, 19.2), turret: tur, barrel: bar, footprint: [15, 15],
    anim: t => {
      tur.rotation.y = Math.sin(t * .3) * .45; bar.rotation.x = -.32 + Math.sin(t * .45) * .04;
      coils.forEach((c, i) => c.scale.setScalar(1 + .1 * Math.max(0, Math.sin(t * 5 - i * .9))));
      core.scale.setScalar(1 + .15 * Math.sin(t * 7)); orb.scale.setScalar(1 + .06 * Math.sin(t * 4));
    }};
  return g;
}

export function missile_silo() {
  const g = G();
  P(g, footing(14, 14, .8, .3), CO2());
  P(g, footing(11, 11, 1.6, .6), CO());
  P(g, cyl(4.1, 4.1, .06, 32), D(), 0, 1.62, 0);
  P(g, lathe([[4.1, 1.55], [4.7, 1.55], [4.7, 1.8], [4.1, 1.8]], 32), M());
  // control hut, beacons
  P(g, rbox(1.9, 1.4, 1.9, 4, .15), L(), -4.0, 2.3, -4.0);
  P(g, rbox(1.95, .3, 1.95, 4, .08), M(), -4.0, 3.0, -4.0);
  P(g, rbox(1.0, .25, .06, 4, .03), GL(), -4.0, 2.5, -3.04);
  P(g, cyl(.04, .04, 2.6, 6), D(), -4.5, 4.3, -4.5);
  const beacons = [];
  for (const [x, z] of [[4.2, 4.2], [-4.2, 4.2], [4.2, -4.2]]) { P(g, cyl(.12, .16, .7, 8), ME(), x, 1.95, z); beacons.push(P(g, sph(.2, 10, 8), RED(), x, 2.4, z)); }
  // blast doors hinged at the outer edges
  const doors = [];
  for (const sx of [-1, 1]) {
    P(g, cyl(.24, .24, 8.4, 12), ME(), sx * 4.3, 1.85, 0, Math.PI / 2);
    const h = G(); h.position.set(sx * 4.3, 1.8, 0); g.add(h);
    P(h, loft([{z: -4.25, w: 4.3, h: .42, n: 4}, {z: 4.25, w: 4.3, h: .42, n: 4}]), L(), -sx * 2.15, .22, 0);
    P(h, loft([{z: -4.1, w: .55, h: .44, n: 4}, {z: 4.1, w: .55, h: .44, n: 4}]), toon(C.haz), -sx * 3.95, .23, 0);
    for (const j of [-2.6, -.9, .9, 2.6]) P(h, rbox(.22, .45, .9, 4, .03), D(), -sx * 3.95, .23, j, 0, sx * .6);
    P(h, rbox(1.6, .3, 3.0, 4, .1), M(), -sx * 2.0, .45, 0);
    doors.push([h, sx]);
  }
  // missile on its launch lift
  const mis = G(); g.add(mis);
  P(mis, lathe([[0, 0], [1.05, 0], [1.05, 7.2], [.95, 8.2], [.65, 9.2], [.28, 9.9], [0, 10.05]], 24), toon(C.white));
  for (const y of [1.0, 6.2]) P(mis, cyl(1.07, 1.07, .45, 24), M(), 0, y);
  P(mis, sph(.3, 12, 8), toon(C.red), 0, 9.85);
  P(mis, cyl(.75, 1.0, .5, 20), D(), 0, -.2);
  const fg = wing([[1.0, 0], [2.0, 0], [2.0, -.7], [1.0, -2.4]], .16).rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) P(mis, fg, M(), 0, .3, 0, 0, i * Math.PI / 2 + Math.PI / 4);
  const top = 1.0, rest = top - 10.4;
  const openDoors = k => {
    const kd = ease(k / .55), km = ease((k - .45) / .55);
    for (const [h, sx] of doors) h.rotation.z = -sx * 1.9 * kd;
    mis.visible = km > .001; mis.position.y = mis.visible ? rest + (top - rest) * km : top; // hidden missile parks inside the bounds
  };
  openDoors(0);
  const u = g.userData = {muzzle: mz(mis, 0, 10.2, 0), missile: mis, openDoors, footprint: [14, 14], demo: false,
    anim: t => {
      if (u.demo) openDoors(clamp01((.5 - .5 * Math.cos(t * .55)) * 1.5 - .25));
      beacons.forEach((b, i) => blink(b, t, 5, i * 2));
    }};
  return g;
}

// ---------- NAVAL ----------
export function torpedo_launcher() {
  const g = G(), b = G(); g.add(b);
  P(b, loft([{z: -4, w: 3.6, h: 1.4, y: .1, n: 3, tb: .4}, {z: -3.4, w: 5.6, h: 1.8, y: 0, n: 3, tb: .5}, {z: 2.6, w: 5.6, h: 1.8, y: 0, n: 3, tb: .5}, {z: 3.8, w: 3.4, h: 1.6, y: .1, n: 3, tb: .6}, {z: 4.3, w: 1.2, h: 1.2, y: .2, n: 3, tb: .7}]), toon(C.navy));
  P(b, loft([{z: -3.45, w: 5.7, h: .3, y: .1, n: 3}, {z: 2.6, w: 5.7, h: .3, y: .1, n: 3}, {z: 3.8, w: 3.5, h: .3, y: .15, n: 3}]), M());
  P(b, wing([[-2.7, -3.3], [2.7, -3.3], [2.7, 2.5], [1.6, 3.7], [-1.6, 3.7], [-2.7, 2.5]], .15), CO(), 0, .9);
  P(b, sph(.9, 20, 12), L(), 0, -1.0, 2.4).scale.set(1, .8, 1.5);
  P(b, footing(3.4, 1.6, .75, .2), L(), 0, .95, -2.6);
  P(b, footing(3.0, 1.25, .2, .1), M(), 0, 1.68, -2.6);
  P(b, rbox(2.2, .2, .1, 4, .03), GL(), 0, 1.35, -1.8);
  P(b, cyl(.07, .1, 3.8, 8), ME(), 2.3, 2.8, -3.05);
  const beacon = P(b, sph(.14, 10, 8), RED(), 2.3, 4.78, -3.05);
  const rad = G(); rad.position.set(2.3, 4.2, -3.05); b.add(rad);
  P(rad, curvedBar(1.4, .3, .08, .12), L());
  for (const [x, z] of [[-2.4, -2.9], [2.4, -2.0], [-2.4, 2.1], [2.4, 2.1]]) P(b, cyl(.14, .16, .4, 10), D(), x, 1.15, z);
  P(b, lathe([[0, 0], [1.6, 0], [1.3, .85], [0, .85]], 28), L(), 0, .95, .6);
  const tur = G(); tur.position.set(0, 1.8, .6); b.add(tur);
  P(tur, cyl(1.4, 1.5, .4, 24), ME(), 0, .2);
  P(tur, loft([{z: -1.5, w: 2.4, h: .9, y: .7, n: 3}, {z: -1.1, w: 3.0, h: 1.1, y: .75, n: 3}, {z: .6, w: 3.0, h: 1.1, y: .75, n: 3}, {z: 1.1, w: 2.2, h: .8, y: .7, n: 3}]), M());
  const bar = G(); bar.position.set(0, .85, .5); bar.rotation.x = .1; tur.add(bar);
  const muzzles = [];
  for (const i of [-1, 0, 1]) {
    P(bar, barrel(.3, 3.3, 16), L(), i * .68, 0, 0);
    P(bar, barrel(.36, .3, 16), D(), i * .68, 0, 3.0);
    P(bar, cyl(.26, .26, .05, 14), D(), i * .68, 0, 3.32, Math.PI / 2);
    muzzles.push(mz(bar, i * .68, 0, 3.6));
  }
  g.userData = {muzzle: muzzles[1], muzzles, turret: tur, barrel: bar, footprint: [6, 9],
    anim: t => {
      b.position.y = Math.sin(t * .9) * .08; b.rotation.z = Math.sin(t * .7) * .02;
      tur.rotation.y = Math.sin(t * .6) * .6; rad.rotation.y = t * 2.5; blink(beacon, t, 3);
    }};
  return g;
}

// ---------- SENSORS ----------
export function radar_tower() {
  const g = G();
  bunkerBase(g, 5, 5, .9);
  const y0 = .9, y1 = 10.5, base = [], topc = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { base.push(V3(sx * 1.7, y0, sz * 1.7)); topc.push(V3(sx * .55, y1, sz * .55)); }
  const at = (i, y) => base[i].clone().lerp(topc[i], (y - y0) / (y1 - y0));
  for (let i = 0; i < 4; i++) { rod(g, base[i], topc[i], .14, M()); P(g, rbox(.6, .3, .6, 4, .06), D(), base[i].x, y0 + .12, base[i].z); }
  const lv = [y0 + .2, 3.4, 5.8, 8.2, y1 - .1];
  for (let l = 1; l < lv.length; l++) for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    rod(g, at(i, lv[l]), at(j, lv[l]), .07, L(), 6);
    rod(g, at(i, lv[l - 1]), at(j, lv[l]), .055, L(), 6);
  }
  P(g, cyl(1.5, 1.3, .3, 24), L(), 0, y1 + .1);
  P(g, tor(1.45, .05, 24), D(), 0, y1 + .7, 0, Math.PI / 2);
  P(g, rbox(1.4, 1.0, 1.2, 4, .12), M(), .1, y1 + .75, -.2);
  const head = G(); head.position.set(0, y1 + 1.25, 0); g.add(head);
  P(head, cyl(.32, .42, .6, 14), ME(), 0, .3);
  P(head, rbox(.5, .9, .6, 4, .08), D(), 0, .9, -.1);
  P(head, curvedBar(4.6, 1.05, .2, .5), L(), 0, 1.25, .1, -.15);
  P(head, barrel(.08, .9, 8), D(), 0, .95, -.1);
  P(head, cyl(.12, .2, .35, 10), D(), 0, .95, .85, Math.PI / 2);
  P(head, cyl(.03, .03, 1.7, 6), D(), 0, 2.0, -.2);
  const beacon = P(head, sph(.13, 10, 8), RED(), 0, 2.9, -.2);
  g.userData = {footprint: [5, 5], turret: head,
    anim: t => { head.rotation.y = t * 1.4; blink(beacon, t, 3); }};
  return g;
}

export function sonar_station() {
  const g = G(), b = G(); g.add(b);
  P(b, tor(2.9, .55, 40), toon(C.navy), 0, 0, 0, Math.PI / 2);
  P(b, tor(2.92, .2, 40), M(), 0, .35, 0, Math.PI / 2);
  P(b, cyl(2.95, 2.95, .3, 36), CO(), 0, .45);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; P(b, cyl(.15, .18, .5, 10), D(), Math.sin(a) * 2.5, .8, Math.cos(a) * 2.5); }
  P(b, footing(2.6, 2.6, 1.6, .3), L(), 0, .6);
  P(b, footing(2.1, 2.1, .3, .15), M(), 0, 2.2);
  P(b, rbox(1.6, .22, .06, 4, .03), GL(), 0, 1.5, 1.31);
  P(b, cyl(.12, .15, 3.0, 8), ME(), 0, 3.7);
  const head = G(); head.position.set(0, 5.2, 0); b.add(head);
  P(head, dish(.7, .24, .1, 20), L(), 0, 0, 0, Math.PI / 2.4);
  P(head, cyl(.03, .03, .7, 6), D(), 0, .2, .3, Math.PI / 2);
  const light = P(b, sph(.12, 10, 8), GL(), 0, 5.9, 0);
  P(b, cyl(.03, .03, 1.0, 6), D(), 0, 5.6, 0);
  P(b, cyl(.28, .28, 2.4, 12), ME(), 0, -1.2);
  P(b, sph(1.0, 22, 14), L(), 0, -2.7).scale.set(1, .8, 1);
  P(b, tor(1.0, .1, 28), GL(), 0, -2.7, 0, Math.PI / 2);
  const ping = pingRing(b, C.glow, 3.5);
  g.userData = {footprint: [7, 7], turret: head,
    anim: t => { b.position.y = Math.sin(t * .8) * .1; head.rotation.y = t * 1.2; blink(light, t, 4); ping(t); }};
  return g;
}

export function advanced_radar() {
  const g = G();
  P(g, footing(11, 8, 2.4, .4), CO()); P(g, footing(11.12, 8.12, .3, 0), CO2());
  P(g, footing(9.8, 6.8, .35, .15), M(), 0, 2.4);
  P(g, rbox(4.2, .3, .06, 4, .03), GL(), -2.2, 1.4, 4.0);
  P(g, rbox(1.4, 1.7, .25, 4, .06), D(), 3.0, .85, 3.95);
  P(g, cyl(2.4, 2.6, 1.0, 28), L(), -2.6, 3.2);
  const ico = new THREE.IcosahedronGeometry(2.8, 1); ico.computeVertexNormals();
  P(g, ico, toon(C.white), -2.6, 4.9);
  P(g, cyl(.04, .04, 1.4, 6), D(), -2.6, 8.2);
  const lt = P(g, sph(.13, 10, 8), RED(), -2.6, 8.95);
  P(g, cyl(.32, .45, 3.6, 12), ME(), 2.8, 4.4, -.6);
  P(g, cyl(1.1, 1.1, .25, 20), L(), 2.8, 6.3, -.6);
  const head = G(); head.position.set(2.8, 6.45, -.6); g.add(head);
  P(head, cyl(.35, .45, .5, 14), ME(), 0, .25);
  P(head, rbox(.6, 1.4, .7, 4, .08), D(), 0, 1.0, -.15);
  P(head, curvedBar(6.4, 1.4, .24, .7), L(), 0, 1.25, .15, -.15);
  P(head, curvedBar(5.0, .35, .12, .5), M(), 0, 2.02, .05, -.1);
  P(head, cyl(.12, .22, .45, 10), D(), 0, .8, 1.2, Math.PI / 2);
  rod(head, V3(0, .55, .1), V3(0, .8, 1.15), .07, ME(), 6);
  const sd = G(); sd.position.set(4.2, 2.75, 2.4); g.add(sd);
  P(sd, cyl(.15, .2, .5, 10), ME(), 0, .25);
  P(sd, dish(.9, .3, .1, 22), L(), 0, .55, 0, Math.PI / 2 - .7);
  g.userData = {footprint: [11, 8], turret: head,
    anim: t => { head.rotation.y = t * .9; sd.rotation.y = Math.sin(t * .3) * 1.2; blink(lt, t, 2.5); }};
  return g;
}

export function satellite_uplink() {
  const g = G();
  P(g, footing(13, 13, .9, .3), CO2());
  P(g, footing(10, 10, 1.8, .5), CO(), 0, .8);
  P(g, footing(8.6, 8.6, .25, .1), M(), 0, 2.55);
  for (const sx of [-1, 1]) {
    P(g, rbox(1.0, 1.1, 2.6, 4, .1), L(), sx * 5.75, 1.45, 2.6);
    P(g, rbox(.06, .2, 1.6, 4, .02), GL(), sx * 6.26, 1.6, 2.6);
  }
  P(g, cyl(3.0, 3.2, .5, 36), ME(), 0, 3.05);
  const yaw = G(); yaw.position.y = 3.3; g.add(yaw);
  P(yaw, cyl(2.6, 2.7, .5, 32), L(), 0, .25);
  for (const sx of [-1, 1]) P(yaw, vloft([{z: 0, w: .9, h: 2.4, n: 4}, {z: 3.0, w: .8, h: 1.6, n: 4}, {z: 3.6, w: .6, h: 1.0, n: 4}]), M(), sx * 2.0, .5, 0);
  P(yaw, rbox(1.8, 1.2, 1.6, 4, .12), D(), 0, 1.1, -1.4);
  const pit = G(); pit.position.y = 3.7; yaw.add(pit);
  P(pit, cyl(.42, .42, 4.6, 14), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  P(pit, rbox(2.2, 1.3, 1.3, 4, .12), D(), 0, 0, -1.3);
  const dg = G(); dg.position.z = 1.2; pit.add(dg);
  P(dg, dish(5.4, 1.6, .26, 40), L(), 0, 0, 0, Math.PI / 2);
  P(dg, tor(5.45, .17, 56), M(), 0, 0, 1.68);
  P(dg, cyl(1.3, .7, 1.0, 20), D(), 0, 0, -.35, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 2; rod(dg, V3(Math.cos(a) * 5.0, Math.sin(a) * 5.0, 1.65), V3(0, 0, 5.3), .07, ME(), 6); }
  P(dg, cyl(.35, .6, .9, 14), D(), 0, 0, 5.6, Math.PI / 2);
  P(dg, sph(.26, 12, 8), GL(), 0, 0, 6.05);
  const tip = mz(dg, 0, 0, 6.2);
  // satellite in orbit
  const orbit = G(); orbit.position.y = 19.5; g.add(orbit);
  const sat = G(); sat.position.x = 7; orbit.add(sat);
  P(sat, rbox(1.1, 1.1, 1.7, 4, .14), toon(C.foil));
  P(sat, rbox(1.16, .3, 1.76, 4, .06), L(), 0, .45);
  for (const sx of [-1, 1]) {
    P(sat, cyl(.05, .05, .9, 6), ME(), sx * .95, 0, 0, 0, 0, Math.PI / 2);
    const pts = [[1.4, -.6], [3.6, -.6], [3.6, .6], [1.4, .6]];
    P(sat, wing(sx > 0 ? pts : pts.map(([x, z]) => [-x, z]).reverse(), .07), toon(C.panel));
    for (const x of [2.1, 2.85]) P(sat, rbox(.05, .1, 1.22, 4, .02), L(), sx * x, 0, 0);
  }
  P(sat, dish(.5, .17, .06, 18), L(), 0, -.65, 0, Math.PI);
  P(sat, cyl(.025, .025, 1.1, 6), D(), .3, .95, -.4);
  P(sat, sph(.09, 8, 6), GL(), .3, 1.5, -.4);
  const rig = uplinkRig({g, orbit, sat, yaw, pit, tip, color: C.glow, speed: .22});
  rig(0);
  g.userData = {footprint: [13, 13], turret: yaw, barrel: pit, muzzle: tip, satellite: sat, anim: t => rig(t)};
  return g;
}
