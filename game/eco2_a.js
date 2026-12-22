// Aegis Union advanced economy buildings (tier 2-4). Owned by the economy agent.
// Heavy, rounded, armoured; steel blue + light grey-white, dark trim, cyan glow.
import * as THREE from 'three';
import {P, G, toon, glow, loft, wing, lathe, cyl, sph, cap, tor} from './lib.js';
import {sunAt, windAt} from './economy.js';

const AC = {main: 0x4f7fc4, light: 0xd8dee6, dark: 0x2c3340, metal: 0x8d96a3, glow: 0x7fe6ff, cell: 0x1d3a6e, hazard: 0xf2c14e, hot: 0xffa04a};
const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal), GL = () => glow(AC.glow), HZ = () => toon(AC.hazard);
const TAU = Math.PI * 2, PI = Math.PI, sin = Math.sin, cos = Math.cos;
const pulseMat = c => new THREE.MeshBasicMaterial({color: c, toneMapped: false});
export const shell = c => toon(c, {transparent: true, opacity: .28, depthWrite: false}); // thin energy skin: the core stays visible
const angLerp = (cur, tgt, max) => { const d = ((tgt - cur + PI * 3) % TAU) - PI; return cur + Math.max(-max, Math.min(max, d)); };
const ring = (n, fn, off = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + off; fn(a, sin(a), cos(a), i); } };
// rounded beam between two points (both ends sealed inside whatever they touch)
const LM = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), V = (x, y, z) => new THREE.Vector3(x, y, z);
export function beam(par, p, q, w, h, mat, n = 4, w2 = w, h2 = h) {
  const len = p.distanceTo(q), m = P(par, loft([{z: 0, w, h, n}, {z: len, w: w2, h: h2, n}], 20), mat);
  m.position.copy(p); m.quaternion.setFromRotationMatrix(LM.lookAt(q, p, UP)); return m; // local space, so it also works inside turned groups
}
// octagonal pad, blue band, corner lights
function pad(g, r, h = .6) {
  P(g, lathe([[0, 0], [r, 0], [r, h * .6], [r - .4, h], [0, h]], 8), L(), 0, 0, 0, 0, PI / 8);
  P(g, lathe([[r - .1, h * .15], [r + .06, h * .15], [r + .06, h * .45], [r - .1, h * .45]], 8), M(), 0, 0, 0, 0, PI / 8);
  const c = sph(.16, 10, 8); ring(8, (a, s, k) => P(g, c, GL(), s * (r - .75), h + .05, k * (r - .75)), PI / 8);
  return h;
}
// ladder of ingots
export function ingots(g, x, y, z, ry, n = 3) {
  const geo = loft([{z: -.55, w: .8, h: .4, n: 5, tt: .3}, {z: .55, w: .8, h: .4, n: 5, tt: .3}], 16), k = G(); k.position.set(x, y, z); k.rotation.y = ry; g.add(k);
  for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) P(k, geo, ME(), (i - (n - r - 1) / 2) * .92, .2 + r * .4, 0);
}
// shared sun-tracker state: yaw = azimuth, tilt = elevation (panels face +y at rest)
function tracker(yaw, tilt, sp) {
  const st = {az: 0, el: PI / 2, taz: 0, tel: PI / 2, manual: false}; let last = 0;
  const apply = () => { yaw.rotation.y = st.az; tilt.rotation.x = PI / 2 - st.el; };
  return {sunTrack: (az, elev) => { st.manual = true; st.taz = az; st.tel = elev > 0 ? Math.max(.15, elev) : PI / 2 - .1; }, step: t => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (!st.manual) { const s = sunAt((.27 + t * .02) % .5 + .25); st.taz = s.az; st.tel = s.elev > 0 ? Math.max(.15, s.elev) : PI / 2; }
    st.az = angLerp(st.az, st.taz, sp * dt + .002); st.el += (st.tel - st.el) * Math.min(1, dt * 2); apply();
  }};
}

// Mantle rig: four-legged tower over an open bore, a spinning cutter column, two walking pumps. 12x12
export function apex_extractor() {
  const g = G(), h = pad(g, 6.2, .7);
  P(g, lathe([[0, 0], [4.7, 0], [4.8, .5], [4.4, 1.7], [3.5, 2.2], [2.5, 2.2], [2.3, 1.5], [0, 1.5]], 36), M(), 0, h);
  P(g, lathe([[4.6, .55], [4.86, .55], [4.72, 1.1], [4.5, 1.1]], 36), L(), 0, h);
  const pulse = pulseMat(AC.glow);
  P(g, tor(2.6, .13, 36), pulse, 0, h + 2.25, 0, PI / 2);
  // legs and tower head
  const foot = lathe([[0, 0], [1.0, 0], [1.0, .5], [.7, .9], [0, .9]], 18);
  ring(4, (a, s, c) => {
    P(g, foot, D(), s * 4.7, h, c * 4.7);
    beam(g, V(s * 4.6, h + .6, c * 4.6), V(s * 1.7, h + 8.2, c * 1.7), 1.0, 1.0, M(), 4, .8, .8);
    beam(g, V(s * 4.15, h + 2.4, c * 4.15), V(s * 2.6, h + 6.4, c * 2.6), .34, 1.24, L(), 4, .3, 1.02);
  }, PI / 4);
  P(g, lathe([[2.95, 0], [3.2, .1], [3.2, .45], [2.95, .55]], 28), ME(), 0, h + 4.6);
  P(g, lathe([[0, 0], [2.1, 0], [2.5, .5], [2.5, 1.7], [1.8, 2.5], [0, 2.6]], 28), L(), 0, h + 7.7);
  P(g, lathe([[2.42, .7], [2.6, .7], [2.6, 1.4], [2.42, 1.4]], 28), M(), 0, h + 7.7);
  const win = cap(.13, .4, 8); ring(8, (a, s, c) => P(g, win, GL(), s * 2.6, h + 8.75, c * 2.6));
  P(g, cyl(.55, .8, 1.3, 18), D(), 0, h + 10.8); P(g, sph(.42), GL(), 0, h + 11.55);
  // drill column
  const drill = G(); drill.position.y = h; g.add(drill);
  P(drill, cyl(.75, .75, 6.6, 20), ME(), 0, 4.7);
  P(drill, lathe([[0, 0], [1.5, .9], [1.7, 1.7], [1.1, 2.4], [0, 2.5]], 20), D(), 0, .9);
  const tooth = loft([{z: 0, w: .5, h: .7, n: 3}, {z: 1.0, w: .15, h: .3, n: 3}], 14); ring(6, (a, s, c) => P(drill, tooth, L(), s * 1.35, 2.5, c * 1.35, .3, a, 0));
  for (const y of [3.7, 5.2, 6.7]) P(drill, tor(.8, .14, 20), M(), 0, y, 0, PI / 2);
  // pumps on both sides
  const pumps = [];
  for (const sx of [-1, 1]) {
    P(g, lathe([[0, 0], [.95, 0], [.95, 1.5], [.7, 1.9], [0, 1.9]], 18), L(), sx * 4.9, h, 0);
    const p = G(); p.position.set(sx * 4.9, h + 1.8, 0); g.add(p); pumps.push(p);
    P(p, cyl(.35, .35, 2.2, 14), ME(), 0, .4); P(p, lathe([[0, 0], [.7, 0], [.7, .4], [.4, .75], [0, .75]], 16), M(), 0, 1.4);
    beam(g, V(sx * 4.5, h + 1.0, 0), V(sx * 3.4, h + 1.5, 0), .7, .7, D(), 2.4);
  }
  // ore conveyor
  beam(g, V(0, h + 1.9, 3.3), V(0, h + .5, 5.9), 1.7, .45, D(), 5);
  beam(g, V(0, h + 2.12, 3.35), V(0, h + .72, 5.85), 1.15, .16, HZ(), 5);
  g.userData = {footprint: [12, 12], anim: t => { drill.rotation.y = t * 2.4; pumps.forEach((p, i) => { p.position.y = h + 1.5 + .45 * sin(t * 2.6 + i * PI); }); pulse.color.setHSL(.52, 1, .55 + .18 * sin(t * 4)); }};
  return g;
}

// Arc furnace: an open tilting crucible in a yoke, three electrodes on a mast behind it, casting belt in front. 10x10
export function adv_metal_maker() {
  const g = G(), h = pad(g, 5.2, .6), core = pulseMat(AC.glow), hot = pulseMat(AC.hot), py = h + 4.1;
  // yoke that carries the tilting crucible
  for (const sx of [-1, 1]) { beam(g, V(sx * 2.9, h, 1.5), V(sx * 2.55, py, 0), .7, .7, L(), 4, .55, .55); beam(g, V(sx * 2.9, h, -1.5), V(sx * 2.55, py, 0), .7, .7, L(), 4, .55, .55); P(g, cyl(.85, .85, .6, 22), M(), sx * 2.62, py, 0, 0, 0, PI / 2); P(g, cyl(.35, .35, .7, 14), D(), sx * 2.72, py, 0, 0, 0, PI / 2); }
  const cru = G(); cru.position.y = py; g.add(cru);
  P(cru, lathe([[0, -2.7], [1.2, -2.7], [1.75, -2.1], [2.0, 1.0], [2.2, 1.1], [2.2, 1.5], [1.75, 1.5], [1.7, .9], [0, .9]], 32), M()); P(cru, lathe([[1.94, -.35], [2.12, -.35], [2.14, .35], [1.98, .35]], 32), L()); P(cru, cyl(1.68, 1.68, .1, 30), hot, 0, 1.12); P(cru, loft([{z: 0, w: 1.1, h: .4, n: 4}, {z: .8, w: .6, h: .3, n: 4}], 14), D(), 0, 1.3, 1.8);
  P(cru, cyl(.3, .3, 4.6, 12), ME(), 0, 0, 0, 0, 0, PI / 2);
  // electrode mast behind
  P(g, loft([{z: 0, w: 1.7, h: 1.5, n: 4}, {z: 7.4, w: 1.2, h: 1.1, n: 4}], 20).rotateX(-PI / 2), M(), 0, h, -3.4); const el = G(); el.position.y = py + 3.4; g.add(el); beam(el, V(0, 0, -3.6), V(0, 0, .8), .9, .6, L()); 
  ring(3, (a, s, c) => { P(el, cyl(.24, .24, 2.6, 12), D(), s * .72, -.7, c * .72); P(el, cyl(.34, .34, .5, 14), HZ(), s * .72, .35, c * .72); }, 0);
  // transformer houses with cyan ports
  for (const sx of [-1, 1]) { P(g, loft([{z: -1.3, w: 1.5, h: 2.1, y: 1.05, n: 4}, {z: 1.3, w: 1.5, h: 2.1, y: 1.05, n: 4}], 20), L(), sx * 2.9, h, -3.0); P(g, cyl(.45, .45, .16, 18), core, sx * 2.9, h + 1.15, -1.66, PI / 2); P(g, tor(.5, .1, 18), D(), sx * 2.9, h + 1.15, -1.64); for (const z of [-3.6, -2.5]) { P(g, cyl(.16, .2, 1.0, 10), ME(), sx * 2.9, h + 2.5, z); P(g, sph(.2, 10, 8), GL(), sx * 2.9, h + 3.05, z); } }
  // casting belt with fresh ingots
  P(g, loft([{z: 1.1, w: 1.6, h: .6, n: 5}, {z: 5.0, w: 1.6, h: .6, n: 5}], 20), D(), 0, h + .35); P(g, loft([{z: 1.2, w: 1.2, h: .1, n: 5}, {z: 4.9, w: 1.2, h: .1, n: 5}], 16), ME(), 0, h + .68, 0, 0, 0, 0, false); P(g, loft([{z: -.5, w: 1.9, h: 1.0, y: .5, n: 4}, {z: .4, w: 1.9, h: 1.0, y: .5, n: 4}], 18), D(), 0, h, 1.5);
  const ig = loft([{z: -.35, w: .85, h: .36, n: 5, tt: .3}, {z: .35, w: .85, h: .36, n: 5, tt: .3}], 16), belt = []; for (let i = 0; i < 3; i++) belt.push(P(g, ig, i ? ME() : hot, 0, h + .9, 2.3 + i));
  ingots(g, 2.9, h, 3.2, .3); ingots(g, -2.9, h, 3.2, -.3, 2);
  g.userData = {footprint: [10, 10], anim: t => { core.color.setHSL(.52, 1, .56 + .2 * sin(t * 3)); hot.color.setHSL(.075, 1, .6 + .08 * sin(t * 5)); cru.rotation.x = .06 + .1 * sin(t * .6); el.position.y = py + 3.5 + .18 * sin(t * 1.4); belt.forEach((b, i) => { b.position.z = 2.2 + ((t * .3 + i / 3) % 1) * 2.4; }); }};
  return g;
}

// Solar furnace: a big faceted mirror dish that tracks the sun and focuses it on a receiver held by three booms. 14x14
export function adv_solar() {
  const g = G(), h = pad(g, 7, .6);
  P(g, lathe([[0, 0], [2.9, 0], [2.9, .7], [2.2, 1.3], [0, 1.3]], 30), M(), 0, h);
  P(g, lathe([[2.75, .2], [3.0, .2], [3.0, .5], [2.75, .5]], 30), L(), 0, h);
  // heat cells around the base (they carry the night output)
  const cell = cap(.5, .9, 14), band = cyl(.54, .54, .18, 16), hot = pulseMat(AC.hot);
  ring(6, (a, s, c) => { P(g, cell, L(), s * 4.6, h + .9, c * 4.6); P(g, band, hot, s * 4.6, h + .95, c * 4.6); beam(g, V(s * 4.3, h + .35, c * 4.3), V(s * 2.6, h + .35, c * 2.6), .3, .3, ME(), 2.4); }, PI / 6);
  const yaw = G(); yaw.position.y = h + 1.2; g.add(yaw);
  P(yaw, cyl(1.5, 1.9, .8, 26), D(), 0, .4); P(yaw, tor(1.62, .1, 28), GL(), 0, .62, 0, PI / 2);
  for (const sx of [-1, 1]) {
    beam(yaw, V(sx * 1.0, .5, 0), V(sx * 1.7, 5.0, 0), .75, 1.7, M(), 4, .6, 1.0);
    P(yaw, cyl(.75, .75, .5, 20), L(), sx * 1.75, 5.1, 0, 0, 0, PI / 2);
  }
  const tilt = G(); tilt.position.y = 5.1; yaw.add(tilt);
  P(tilt, cyl(.38, .38, 3.6, 16), ME(), 0, 0, 0, 0, 0, PI / 2);
  P(tilt, lathe([[0, -.6], [1.0, -.4], [1.2, .2], [.9, .7], [0, .75]], 24), D());
  // dish: inner cap and 12 trapezoid mirrors on a ribbed shell
  P(tilt, lathe([[0, .55], [2, .75], [4, 1.4], [5.5, 2.35], [5.6, 2.5], [5.4, 2.5], [3.9, 1.62], [2, .98], [0, .78]], 36), L());
  P(tilt, tor(5.5, .16, 48), M(), 0, 2.45, 0, PI / 2);
  const cellM = toon(AC.cell), rib = glow(0x6fa8ff);
  P(tilt, lathe([[.3, .86], [2, 1.05], [3.8, 1.66], [5.25, 2.5]], 12), new THREE.MeshToonMaterial({color: AC.cell, gradientMap: cellM.gradientMap, side: THREE.DoubleSide}), 0, .02, 0, 0, 0, 0, false);
  ring(12, (a, s, c) => { let p = V(s * .5, .95, c * .5); for (const [r, y] of [[2, 1.12], [3.8, 1.74], [5.2, 2.56]]) { const q = V(s * r, y, c * r); const b = beam(tilt, p, q, .06, .06, rib, 2.4); b.children.length = 0; p = q; } });
  // receiver
  P(tilt, lathe([[0, 0], [.75, .15], [.85, .8], [.55, 1.4], [0, 1.45]], 20), M(), 0, 5.2);
  P(tilt, sph(.6, 16, 12), hot, 0, 5.2);
  ring(3, (a, s, c) => beam(tilt, V(s * 5.3, 2.4, c * 5.3), V(s * .6, 5.8, c * .6), .2, .2, D(), 2.4), PI / 3);
  const tr = tracker(yaw, tilt, .7);
  g.userData = {footprint: [14, 14], yaw, tilt, sunTrack: tr.sunTrack, anim: t => { tr.step(t); hot.color.setHSL(.08, 1, .6 + .1 * sin(t * 3)); }};
  return g;
}

// Highland twin: one tall tower, a cross-arm with two counter-turning rotors, service lift and beacon. 10x10
export function adv_wind_turbine() {
  const g = G(), h = pad(g, 4.8, .6), top = h + 19;
  P(g, lathe([[0, 0], [2.3, 0], [2.3, .6], [1.6, 1.4], [0, 1.4]], 26), D(), 0, h);
  P(g, lathe([[1.3, 0], [1.05, 6], [.85, 12], [.72, 17.6], [0, 17.7]], 26), L(), 0, h + 1.1);
  for (const [y, r] of [[4.2, 1.15], [9.6, .97], [15, .82]]) P(g, lathe([[r - .1, 0], [r + .08, .05], [r + .06, .55], [r - .1, .6]], 26), M(), 0, h + y);
  P(g, loft([{z: 0, w: 1.0, h: 1.8, y: .9, n: 4}, {z: .4, w: 1.0, h: 1.8, y: .9, n: 4}], 18), M(), 0, h + 1.2, 1.1);
  ring(3, (a, s, c) => { P(g, loft([{z: -.9, w: 1.3, h: 1.2, y: .6, n: 4}, {z: .9, w: 1.3, h: 1.2, y: .6, n: 4}], 18), L(), s * 3.3, h, c * 3.3, 0, a, 0); P(g, cap(.1, .5, 8), GL(), s * 4.2, h + .75, c * 4.2, 0, a, PI / 2); }, PI);
  const yaw = G(); yaw.position.y = top; g.add(yaw);
  P(yaw, lathe([[0, -.6], [.95, -.5], [1.1, .1], [.8, .8], [0, 1]], 24), D());
  P(yaw, loft([{z: -4.8, w: .7, h: .9, n: 3}, {z: 0, w: 1.0, h: 1.5, n: 3}, {z: 4.8, w: .7, h: .9, n: 3}], 24), M(), 0, .3, 0, 0, PI / 2);
  P(yaw, wing([[-.12, -.4], [-.12, -3.2], [.12, -3.2], [.12, -.4]], .2).rotateZ(PI / 2), L(), 0, 1.2);
  P(yaw, cyl(.05, .05, 1.2, 6), D(), 0, 1.7, .1); P(yaw, sph(.16, 10, 8), glow(0xff4a3a), 0, 2.35, .1);
  const pod = loft([{z: -1.9, w: .6, h: .6}, {z: -1.4, w: 1.35, h: 1.35}, {z: 1.0, w: 1.45, h: 1.45}, {z: 1.4, w: 1.15, h: 1.15}], 24), hub = lathe([[0, 0], [.6, 0], [.55, .5], [.3, .95], [0, 1.1]], 18);
  const blade = wing([[-.26, 0], [-.44, 1.0], [-.32, 3.0], [-.08, 4.3], [.1, 4.3], [.26, 2.8], [.32, .9], [.22, 0]], .14), tip = cyl(.05, .05, .3, 6), rotors = [];
  for (const sx of [-1, 1]) {
    P(yaw, pod, L(), sx * 4.9, .3, 0); P(yaw, tor(.74, .09, 24), GL(), sx * 4.9, .3, .85);
    const rt = G(); rt.position.set(sx * 4.9, .3, 1.45); yaw.add(rt); rotors.push(rt); P(rt, hub, M(), 0, 0, 0, PI / 2);
    for (let i = 0; i < 3; i++) { const b = P(rt, blade, L(), 0, 0, .3); b.rotation.order = 'ZYX'; b.rotation.set(PI / 2, sx * .18, i / 3 * TAU + (sx > 0 ? PI : 0)); P(b, tip, M(), 0, 0, 4.0, 0, 0, 0, false); }
  }
  const st = {yaw: 0, tgt: 0, str: .6, spin: 0, manual: false}; let last = 0;
  g.userData = {footprint: [10, 10], yaw, setWind: (dir, strength) => { st.manual = true; st.tgt = dir + PI; st.str = strength; }, anim: t => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (!st.manual) { const w = windAt(t * 6, {dir: 0, strength: .7}); st.tgt = w.dir * 2 + PI; st.str = w.strength; }
    st.yaw = angLerp(st.yaw, st.tgt, .2 * dt); yaw.rotation.y = st.yaw; st.spin += dt * (st.str > 1.15 ? 0 : .4 + st.str * 3.4); rotors.forEach((r, i) => { r.rotation.z = i ? -st.spin : st.spin; });
  }};
  return g;
}

// Citadel reactor: armoured containment hall, three stacked confinement rings on eight buttresses round a star column,
// four cooling towers and turbine halls. 28x28
export function apex_reactor() {
  const g = G(), h = pad(g, 14, 1), core = pulseMat(AC.glow);
  P(g, lathe([[0, 0], [10.4, 0], [10.6, .8], [10.1, 2.8], [8.9, 3.6], [0, 3.6]], 56), M(), 0, h);
  P(g, lathe([[10.2, 1.1], [10.62, 1.1], [10.35, 2.1], [10, 2.1]], 56), L(), 0, h);
  const port = cap(.17, .7, 8); ring(24, (a, s, c) => P(g, port, GL(), s * 10.5, h + 1.6, c * 10.5, 0, a, PI / 2));
  P(g, lathe([[6.4, 0], [8.5, 0], [8.3, .8], [6.7, .8]], 48), D(), 0, h + 3.5);
  P(g, lathe([[0, 0], [4.4, 0], [3.4, 1.2], [2.2, 1.9], [0, 2]], 36), ME(), 0, h + 3.5);
  // buttresses
  const cy = h + 11;
  ring(8, (a, s, c) => {
    beam(g, V(s * 8.6, h + 2.8, c * 8.6), V(s * 7.4, cy, c * 7.4), 1.5, 1.9, L(), 4, 1.2, 1.5);
    beam(g, V(s * 7.4, cy - .5, c * 7.4), V(s * 3.4, h + 17.6, c * 3.4), 1.15, 1.45, M(), 4, .8, .9);
    P(g, port, GL(), s * 8.35, cy - 2.8, c * 8.35, .12, a, 0);
  }, PI / 8);
  P(g, lathe([[0, 0], [3.6, 0], [4.0, .6], [3.8, 1.5], [2.4, 2.3], [0, 2.4]], 36), L(), 0, h + 16.9);
  P(g, lathe([[3.8, .5], [4.1, .5], [4.1, 1.1], [3.8, 1.1]], 36), M(), 0, h + 16.9);
  P(g, cyl(.5, 1.0, 2.2, 18), D(), 0, h + 20); P(g, sph(.6), GL(), 0, h + 21.3);
  // star column and confinement rings
  P(g, cyl(.7, 1.6, 3, 24), ME(), 0, h + 6.4); P(g, cyl(1.5, .6, 3, 24), ME(), 0, h + 15.6);
  const star = P(g, sph(3.2, 30, 20), core, 0, cy); P(g, sph(3.6, 30, 20), shell(0xbff3ff), 0, cy);
  const rings = [], coil = tor(.72, .16, 14);
  for (const [y, r, m] of [[-3.6, 4.8, L()], [0, 6.0, M()], [3.6, 4.8, L()]]) {
    const k = G(); k.position.y = cy + y; g.add(k); rings.push(k);
    P(k, tor(r, .5, 56), m, 0, 0, 0, PI / 2); P(k, tor(r - .48, .14, 56), core, 0, 0, 0, PI / 2);
    ring(8, (a, s, c) => P(k, coil, D(), s * r, 0, c * r, 0, a, 0));
  }
  // cooling towers on the diagonals, turbine halls on the sides
  const tow = lathe([[2.3, 0], [1.85, 2.4], [1.5, 5.4], [1.5, 7], [1.7, 8.4], [1.5, 8.4], [1.3, 7], [1.3, 5.4], [1.65, 2.4], [2.1, 0]], 30), rim = lathe([[1.62, 0], [1.82, 0], [1.88, .5], [1.6, .5]], 30), skirt = lathe([[2.2, 0], [2.45, 0], [2.3, .8], [2.05, .8]], 30);
  ring(4, (a, s, c) => { const x = s * 12, z = c * 12; P(g, tow, L(), x, h, z); P(g, rim, M(), x, h + 7.7, z); P(g, skirt, D(), x, h, z); P(g, cyl(1.5, 1.5, .1, 24), core, x, h + 7, z); }, PI / 4);
  const hall = loft([{z: -2.6, w: 2.4, h: 2.4, y: 1.2, n: 4}, {z: -2.3, w: 2.8, h: 2.8, y: 1.4, n: 4}, {z: 2.3, w: 2.8, h: 2.8, y: 1.4, n: 4}, {z: 2.6, w: 2.4, h: 2.4, y: 1.2, n: 4}], 24), cab = loft([{z: -2.1, w: 1.5, h: .5, n: 4}, {z: 2.1, w: 1.5, h: .5, n: 4}], 18);
  ring(4, (a, s, c, i) => { const k = G(); k.rotation.y = a; g.add(k); P(k, hall, i ? L() : M(), 0, h, 11.5, 0, PI / 2); P(k, cab, D(), 0, h + 2.85, 11.5, 0, PI / 2); for (let j = -1; j <= 1; j++) P(k, port, GL(), j * 1.4, h + 1.5, 12.95, 0, 0, PI / 2); });
  g.userData = {footprint: [28, 28], anim: t => {
    rings[0].rotation.y = t * .35; rings[1].rotation.y = -t * .5; rings[2].rotation.y = t * .35;
    const k = .5 + .5 * sin(t * 1.8); star.scale.setScalar(.92 + .1 * k); core.color.setHSL(.53, 1, .58 + .16 * k);
  }};
  return g;
}

// Accumulator block: ring of eight armoured cells round a tall discharge mast. 12x12
export function adv_energy_storage() {
  const g = G(), h = pad(g, 6.2, .7), bands = [];
  P(g, lathe([[0, 0], [5.3, 0], [5.4, .5], [5.0, 1.1], [0, 1.1]], 40), M(), 0, h);
  const cell = cap(1.05, 3.6, 18), clamp = cyl(1.12, 1.12, .45, 20), lit = cyl(1.09, 1.09, .26, 20), term = cyl(.3, .36, .7, 12);
  ring(8, (a, s, c, i) => {
    const x = s * 3.9, z = c * 3.9, b = pulseMat(AC.glow); if (i < 4) bands.push(b); const bm = bands[i % 4];
    P(g, cell, L(), x, h + 3.6, z); P(g, clamp, M(), x, h + 2.0, z); P(g, clamp, M(), x, h + 5.1, z);
    for (const y of [2.9, 3.55, 4.2]) P(g, lit, bm, x, h + y, z);
    P(g, term, D(), x, h + 6.6, z); beam(g, V(x, h + 6.75, z), V(s * .9, h + 7.4, c * .9), .26, .26, ME(), 2.4);
  }, PI / 8);
  P(g, lathe([[0, 0], [1.9, 0], [1.7, 3.5], [1.2, 6.2], [1.1, 7.2], [0, 7.2]], 26), D(), 0, h + 1);
  for (let i = 0; i < 3; i++) P(g, tor(.95 - i * .16, .2, 24), L(), 0, h + 8.4 + i * .65, 0, PI / 2);
  P(g, cyl(.35, .6, 2.6, 16), ME(), 0, h + 9.1); const top = pulseMat(AC.glow); P(g, sph(.62), top, 0, h + 10.8);
  g.userData = {footprint: [12, 12], anim: t => { bands.forEach((b, i) => b.color.setHSL(.52, 1, .42 + .3 * Math.max(0, sin(t * 2 - i * 1.4)))); top.color.setHSL(.52, 1, .6 + .2 * sin(t * 7)); }};
  return g;
}

// Bastion vault: a broad domed vault with ribs, a round blast door, loading crane and stacked ingots. 12x12
export function adv_metal_storage() {
  const g = G(), h = pad(g, 6.2, .7);
  P(g, lathe([[0, 0], [5.0, 0], [5.15, .4], [5.0, 3.4], [4.4, 4.5], [3.0, 5.3], [1.4, 5.6], [0, 5.65]], 40), M(), 0, h, -.4);
  P(g, lathe([[4.9, 0], [5.25, 0], [5.25, .6], [4.9, .6]], 40), L(), 0, h + 2.7, -.4);
  const rib = loft([{z: -.35, w: .7, h: 3.7, y: 1.85, n: 4}, {z: .35, w: .55, h: 3.3, y: 1.65, n: 4}], 18);
  ring(10, (a, s, c) => { if (c > .75) return; P(g, rib, L(), s * 5.0, h, c * 5.0 - .4, 0, a, 0); });
  // blast door
  P(g, cyl(2.0, 2.2, 1.0, 34), D(), 0, h + 2.1, 4.4, PI / 2); P(g, tor(1.85, .2, 34), HZ(), 0, h + 2.1, 4.9);
  const door = G(); door.position.set(0, h + 2.1, 4.9); g.add(door);
  P(door, cyl(1.62, 1.62, .35, 32), L(), 0, 0, .05, PI / 2); const sp = cyl(.12, .12, 2.5, 8); for (let i = 0; i < 3; i++) P(door, sp, ME(), 0, 0, .32, 0, 0, i / 3 * PI); P(door, sph(.34), GL(), 0, 0, .35);
  // roof crane
  P(g, cyl(1.5, 1.8, .7, 26), D(), 0, h + 5.8, -.4); P(g, tor(1.5, .1, 26), GL(), 0, h + 6.1, -.4, PI / 2);
  const crane = G(); crane.position.set(0, h + 6.1, -.4); g.add(crane);
  P(crane, lathe([[0, 0], [.9, 0], [.8, 1.1], [0, 1.2]], 20), L());
  beam(crane, V(0, .8, -1.6), V(0, .8, 4.6), .7, .6, M(), 4, .4, .4); P(crane, loft([{z: -.5, w: 1.1, h: .8, n: 4}, {z: .5, w: 1.1, h: .8, n: 4}], 18), D(), 0, .8, -1.7);
  P(crane, cyl(.05, .05, 1.0, 6), D(), 0, .15, 4.3); P(crane, loft([{z: -.5, w: .8, h: .4, n: 5, tt: .3}, {z: .5, w: .8, h: .4, n: 5, tt: .3}], 16), ME(), 0, -.45, 4.3);
  ingots(g, 3.7, h, 4.0, .75); ingots(g, -3.7, h, 4.0, -.75);
  g.userData = {footprint: [12, 12], anim: t => { crane.rotation.y = sin(t * .35) * 1.1; door.rotation.z = sin(t * .5) * .5; }};
  return g;
}
