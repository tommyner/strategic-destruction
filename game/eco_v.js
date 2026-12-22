// Vex Collective economy buildings. Owned by the economy agent.
// Sleek, swept, angular-but-smooth, floating parts; crimson + graphite, gold trim, orange glow.
import * as THREE from 'three';
import {P, G, toon, toonSoft, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {sunAt, windAt} from './economy.js';
import {beam, claw, shell} from './eco2_v.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e, cell: 0x2a1626, rock: 0x3b3534, lava: 0xff6a2a, steam: 0xf1ece6};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal), GL = () => glow(VC.glow);
const vloft = st => loft(st).rotateX(-Math.PI / 2);
const TAU = Math.PI * 2;
const ease = (cur, tgt, k) => cur + (tgt - cur) * k;
const angLerp = (cur, tgt, max) => { const d = ((tgt - cur + Math.PI * 3) % TAU) - Math.PI; return cur + Math.max(-max, Math.min(max, d)); };
const pulseMat = c => new THREE.MeshBasicMaterial({color: c, toneMapped: false});

// hexagonal pad with gold inlay and an orange glow seam
function pad(g, r, h = .5) {
  P(g, lathe([[0, 0], [r, 0], [r - .2, h * .7], [r - .6, h], [0, h]], 6), GR());
  P(g, lathe([[r - .55, h], [r - .55, h + .06], [r - .9, h + .06], [r - .9, h]], 6), AU());
  P(g, lathe([[r + .02, h * .25], [r + .02, h * .4], [r - .1, h * .4], [r - .1, h * .25]], 6), GL());
  return h;
}
// angular blade-like strut (tapered, top narrowed)
const strut = (len, w, d) => loft([{z: 0, w, h: d, n: 3, tt: .35}, {z: len * .7, w: w * .8, h: d * .8, n: 3, tt: .35}, {z: len, w: w * .3, h: d * .4, n: 3}]);
// strut standing on a ring of radius r at angle a, leaning inward by `lean` rad (negative = outward)
function lean(par, geo, mat, a, r, y, ln) { const k = G(); k.rotation.y = a; par.add(k); return P(k, geo, mat, 0, y, r, -Math.PI / 2 - ln, 0, 0); }
function steamPuffs(par, x, y, z, n = 5, spread = .5) {
  const puffs = [], mat = toonSoft(VC.steam);
  for (let i = 0; i < n; i++) { const m = P(par, sph(1, 12, 8), mat, x, y, z); m.castShadow = false; m.visible = false; /* shown by anim only, so a baked still has no frozen puff */ puffs.push({m, ph: i / n}); }
  return t => { for (const p of puffs) { const k = (t * .4 + p.ph) % 1; p.m.position.set(x + Math.sin(p.ph * 9 + t * .3) * spread * k * 2, y + k * 6.5, z + Math.cos(p.ph * 7) * spread * k); p.m.scale.setScalar(.3 + k * .85); p.m.visible = k < .92; } };
}

// ---------------- Metal ----------------
// Tripod borer: three swept legs over the node, a spinning drill spike, floating gold collar.
export function metal_extractor() {
  const g = G(), h = pad(g, 3.2, .4);
  P(g, lathe([[0, 0], [1.7, 0], [1.4, .55], [1.0, .55], [.9, .3], [0, .3]], 6), GR(), 0, h);
  P(g, cyl(.95, .95, .1, 20), GL(), 0, h + .33);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU + Math.PI / 3, s = Math.sin(a), c = Math.cos(a);
    claw(g, [[2.35, h - .1, .75, .7], [2.55, h + 1.3, .62, .6], [1.7, h + 3.0, .5, .45], [.65, h + 3.7, .4, .4]], a, M());
    claw(g, [[2.66, h + .4, .2, .2], [2.86, h + 1.4, .2, .2], [1.95, h + 3.1, .16, .16], [1.0, h + 3.8, .1, .12]], a, AU(), 10);
    P(g, sph(.3, 14, 10), AU(), s * 2.4, h + .12, c * 2.4);
  }
  P(g, lathe([[0, 0], [.75, 0], [.95, .4], [.7, 1.0], [0, 1.1]], 6), GR(), 0, h + 3.2);
  const drill = G(); drill.position.y = h; g.add(drill);
  P(drill, lathe([[0, .1], [.7, .95], [.62, 1.5], [.3, 1.9], [.28, 3.4], [0, 3.4]], 8), ME());
  const fl = loft([{z: 0, w: .1, h: .4, n: 3}, {z: 1.0, w: .06, h: .25, n: 3}], 12); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; P(drill, fl, AU(), Math.sin(a) * .45, .6, Math.cos(a) * .45, -1.25, a, 0); }
  const collar = G(); collar.position.y = h + 4.9; g.add(collar);
  P(collar, tor(.85, .13, 6), AU(), 0, 0, 0, Math.PI / 2); P(collar, tor(.62, .07, 24), GL(), 0, 0, 0, Math.PI / 2);
  P(g, sph(.2, 12, 8), GL(), 0, h + 4.35);
  g.userData = {footprint: [6, 6], anim: t => { drill.rotation.y = t * 4; collar.position.y = h + 4.9 + Math.sin(t * 1.6) * .15; collar.rotation.y = -t; }};
  return g;
}

// Maw extractor: big angular housing with a fanned crown of blades that open and close, glowing magma throat.
export function adv_metal_extractor() {
  const g = G(), h = pad(g, 4.2, .5);
  P(g, lathe([[0, 0], [3.4, 0], [3.0, 1.6], [2.3, 2.6], [1.6, 2.9], [0, 2.9]], 6), GR(), 0, h);
  P(g, lathe([[3.05, .5], [3.36, .5], [3.2, 1.1], [2.9, 1.1]], 6), AU(), 0, h);
  const throat = pulseMat(VC.glow);
  P(g, cyl(1.3, 1.0, .4, 18), throat, 0, h + 2.85);
  const petals = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU, p = G(); p.position.set(Math.sin(a) * 1.5, h + 2.8, Math.cos(a) * 1.5); p.rotation.y = a; g.add(p);
    const blade = G(); p.add(blade);
    claw(blade, [[0, -.2, 1.15, .4], [.75, 1.1, 1.0, .34], [.6, 2.4, .7, .28], [-.25, 3.4, .12, .12]], 0, M());
    claw(blade, [[.2, -.1, .2, .12], [.93, 1.15, .2, .12], [.75, 2.4, .16, .1], [.05, 3.2, .06, .06]], 0, AU(), 10);
    petals.push(blade);
  }
  // side intake pods hovering
  const pods = [];
  for (const sx of [-1, 1]) {
    const pod = G(); pod.position.set(sx * 3.55, h + 1.5, 0); g.add(pod);
    P(pod, loft([{z: -1.4, w: .4, h: .4}, {z: -1, w: 1.1, h: .9, n: 3, tt: .3}, {z: 1, w: 1.1, h: .9, n: 3, tt: .3}, {z: 1.5, w: .3, h: .3}]), M());
    P(pod, tor(.45, .08, 16), GL(), 0, -.5, 0, Math.PI / 2);
    pods.push(pod);
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; P(g, cap(.09, .5, 8), GL(), Math.sin(a) * 2.52, h + 1.45, Math.cos(a) * 2.52, 0, a, Math.PI / 2); }
  g.userData = {footprint: [8, 8], anim: t => {
    const o = .25 + .25 * Math.sin(t * 1.2);
    petals.forEach(b => { b.rotation.x = o; });
    throat.color.setHSL(.06, 1, .5 + .15 * Math.sin(t * 5));
    pods.forEach((p, i) => { p.position.y = h + 1.6 + Math.sin(t * 1.8 + i * 2) * .2; });
  }};
  return g;
}

// Transmuter: angled crucible bowl on a hex pylon; ring of energy prongs feeds an orange plasma ball that drips ingots.
export function metal_maker() {
  const g = G(), h = pad(g, 4, .45);
  P(g, lathe([[0, 0], [2.4, 0], [1.6, 1.0], [1.2, 1.9], [0, 1.9]], 6), GR(), 0, h);
  P(g, lathe([[0, 0], [1.1, 0], [2.5, .8], [2.9, 1.8], [2.65, 1.8], [2.25, 1.0], [0, .6]], 28), M(), 0, h + 1.8);
  P(g, tor(2.78, .14, 36), AU(), 0, h + 3.6, 0, Math.PI / 2);
  P(g, tor(1.62, .1, 6), GL(), 0, h + 1.1, 0, Math.PI / 2);
  const core = pulseMat(VC.glow), ball = P(g, sph(1.15, 22, 14), core, 0, h + 4.0);
  const prongs = G(); prongs.position.y = h + 3.5; g.add(prongs);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; claw(prongs, [[2.7, -.1, .4, .34], [3.0, .8, .34, .3], [2.5, 1.9, .24, .22], [1.6, 2.5, .08, .1]], a, i % 2 ? GR() : M(), 14); P(prongs, sph(.13, 10, 8), GL(), Math.sin(a) * 1.55, 2.5, Math.cos(a) * 1.55); }
  P(g, loft([{z: 1.4, w: 1.3, h: .4, n: 4}, {z: 3.6, w: 1.3, h: .4, n: 4}], 18), D(), 0, h + .22);
  const ig = loft([{z: -.28, w: .72, h: .3, n: 5, tt: .35}, {z: .28, w: .72, h: .3, n: 5, tt: .35}], 14), bars = [];
  for (let i = 0; i < 3; i++) bars.push(P(g, ig, i ? AU() : core, 0, h + .56, 1.9 + i * .65));
  for (const sx of [-1, 1]) P(g, lathe([[0, 0], [.55, 0], [.45, 1.0], [.2, 1.4], [0, 1.4]], 6), ME(), sx * 2.7, h, -.9);
  g.userData = {footprint: [8, 8], anim: t => {
    const k = .5 + .5 * Math.sin(t * 3.4); ball.scale.setScalar(.85 + .2 * k); ball.position.y = h + 4.0 + Math.sin(t * 1.7) * .15; core.color.setHSL(.07, 1, .5 + .15 * k);
    prongs.rotation.y = t * .5; bars.forEach((m, i) => { m.position.z = 1.75 + ((t * .4 + i / 3) % 1) * 1.6; });
  }};
  return g;
}

// ---------------- Energy ----------------
// Sunfan: five tapered petals forming a fan on a slim angular mast; whole fan yaws and tilts toward the sun.
export function solar_tracker() {
  const g = G(), h = pad(g, 4, .4);
  for (let i = 0; i < 3; i++) lean(g, strut(2.6, .7, .5), GR(), i / 3 * TAU, 1.5, h, .5);
  P(g, lathe([[0, 0], [.8, 0], [.6, .5], [0, .6]], 6), M(), 0, h + 2.2);
  const yaw = G(); yaw.position.y = h + 2.6; g.add(yaw);
  P(yaw, lathe([[.4, 0], [.3, 1.6], [.18, 2.4], [0, 2.4]], 6), GR());
  P(yaw, tor(.42, .07, 6), AU(), 0, .5, 0, Math.PI / 2);
  P(yaw, sph(.45, 12, 8), AU(), 0, 2.4);
  const tilt = G(); tilt.position.y = 2.4; yaw.add(tilt);
  // fan in tilt's XZ plane, normal +y; petals radiate from the hinge toward +z half disk and -z
  const petalGeo = wing([[-.25, 0], [-.85, 3.0], [-.45, 3.5], [.45, 3.5], [.85, 3.0], [.25, 0]], .12);
  const cellGeo = wing([[-.2, .35], [-.7, 2.9], [-.38, 3.3], [.38, 3.3], [.7, 2.9], [.2, .35]], .05);
  const cellM = toon(VC.cell), fr = M();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const p = G(); p.rotation.y = a; tilt.add(p);
    P(p, petalGeo, fr, 0, .2, .25);
    P(p, cellGeo, cellM, 0, .29, .25, 0, 0, 0, false);
    P(p, loft([{z: .4, w: .05, h: .03}, {z: 3.2, w: .05, h: .03}], 6), glow(VC.glow), 0, .33, .25, 0, 0, 0, false);
  }
  P(tilt, cyl(.55, .55, .3, 6), AU(), 0, .25);
  P(tilt, sph(.25, 10, 8), GL(), 0, .5);
  const st = {az: 0, el: Math.PI / 2, taz: 0, tel: Math.PI / 2, manual: false};
  const apply = () => { yaw.rotation.y = st.az; tilt.rotation.x = Math.PI / 2 - st.el; };
  const sunTrack = (az, elev) => { st.manual = true; st.taz = az; st.tel = elev > 0 ? Math.max(.12, elev) : Math.PI / 2 - .1; };
  let last = 0;
  g.userData = {footprint: [8, 8], sunTrack, yaw, tilt, anim: t => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (!st.manual) { const s = sunAt((.27 + t * .02) % .5 + .25); st.taz = s.az; st.tel = s.elev > 0 ? Math.max(.12, s.elev) : Math.PI / 2; }
    st.az = angLerp(st.az, st.taz, 1.1 * dt + .002); st.el = ease(st.el, st.tel, Math.min(1, dt * 2.4)); apply();
  }};
  apply();
  return g;
}

// Ducted turbine: tri-pylon lattice mast, sleek nacelle with a shrouded five-blade rotor and glow ring.
export function wind_turbine() {
  const g = G(), h = pad(g, 3, .4);
  const top = h + 13.2;
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU, bx = Math.sin(a) * 1.9, bz = Math.cos(a) * 1.9;
    const len = Math.hypot(1.7, top - h), m = P(g, loft([{z: 0, w: .5, h: .4, n: 3, tt: .3}, {z: len, w: .22, h: .2, n: 3}], 10), i ? GR() : M());
    m.position.set(bx, h, bz); m.lookAt(Math.sin(a) * .2, top, Math.cos(a) * .2);
    P(g, sph(.3), AU(), bx, h + .1, bz);
  }
  for (const y of [4.5, 9]) P(g, tor(1.9 - y * .17, .07, 3), AU(), 0, h + y, 0, Math.PI / 2, 0, Math.PI / 6);
  P(g, lathe([[.45, 0], [.3, 1], [0, 1.1]], 6), GR(), 0, top - .2);
  const yaw = G(); yaw.position.y = top + .9; g.add(yaw);
  P(yaw, loft([{z: -2.8, w: .2, h: .3, y: .1}, {z: -2.2, w: .9, h: .8, n: 3, tt: .35}, {z: .8, w: 1.2, h: 1.1, n: 3, tt: .35}, {z: 1.3, w: 1, h: .9}]), M());
  P(yaw, fin([[0, -2.9], [1.5, -3.4], [1.5, -2.9], [0, -1.6]], .12), GR(), 0, .2);
  P(yaw, loft([{z: -1.8, w: .2, h: .06, y: .55}, {z: .6, w: .2, h: .06, y: .62}]), AU());
  const rotor = G(); rotor.position.z = 1.6; yaw.add(rotor);
  // shroud
  P(yaw, lathe([[2.85, -.5], [3.05, -.2], [3.1, .3], [2.95, .6], [2.75, .6], [2.75, -.5]], 32), GR(), 0, 0, 1.6, Math.PI / 2);
  P(yaw, tor(2.98, .06, 40), GL(), 0, 0, 2.25);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + Math.PI / 2; const s = P(yaw, cyl(.07, .07, 2.4, 6), D(), Math.cos(a) * 1.6, Math.sin(a) * 1.6, 1.3); s.rotation.z = a + Math.PI / 2; }
  P(rotor, lathe([[0, 0], [.5, 0], [.4, .5], [0, .9]], 14), AU(), 0, 0, 0, Math.PI / 2);
  const bladeGeo = wing([[-.2, .3], [-.5, 1.4], [-.35, 2.7], [.3, 2.7], [.4, 1.2], [.2, .3]], .1);
  for (let i = 0; i < 5; i++) { const b = P(rotor, bladeGeo, i % 2 ? M() : GR(), 0, 0, .2); b.rotation.order = 'ZYX'; b.rotation.set(Math.PI / 2, .45, i / 5 * TAU); }
  const st = {yaw: 0, tgt: 0, str: .6, spin: 0, manual: false};
  const setWind = (dir, strength) => { st.manual = true; st.tgt = dir + Math.PI; st.str = strength; };
  let last = 0;
  g.userData = {footprint: [6, 6], setWind, yaw, rotor, anim: t => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (!st.manual) { const w = windAt(t * 6, {dir: 0, strength: .7}); st.tgt = w.dir * 2.2 + Math.PI; st.str = w.strength; }
    st.yaw = angLerp(st.yaw, st.tgt, .32 * dt); yaw.rotation.y = st.yaw;
    const feather = st.str > 1.15 ? 0 : 1; st.spin += dt * (.6 + st.str * 6) * feather; rotor.rotation.z = st.spin;
  }};
  return g;
}

// Riptide kite: a sleek hexagonal float with a big ducted turbine ring tethered below the waterline.
export function tidal_generator() {
  const g = G(), float = G(); g.add(float);
  P(float, lathe([[0, -.6], [3.4, -.6], [3.8, -.1], [3.6, .5], [2.6, .9], [0, 1]], 6), GR(), 0, 0, 0, 0, Math.PI / 6);
  P(float, lathe([[3.62, .3], [3.7, .1], [3.4, .1], [3.3, .3]], 6), AU(), 0, 0, 0, 0, Math.PI / 6);
  P(float, lathe([[0, 0], [1.6, 0], [1.2, 1.4], [.5, 2.2], [0, 2.3]], 6), M(), 0, .9);
  P(float, cyl(.08, .08, 2.6, 6), D(), .9, 3.3, -.5);
  P(float, sph(.16), GL(), .9, 4.6, -.5);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; P(float, cap(.08, .4, 6), GL(), Math.sin(a) * 3.55, .2, Math.cos(a) * 3.55, 0, a, Math.PI / 2); }
  // tether + kite below waterline
  const kite = G(); kite.position.y = -4.2; g.add(kite);
  for (const sx of [-1, 1]) { const s = P(g, cyl(.06, .06, 3.8, 6), D(), sx * .9, -2.3, 0); s.rotation.z = sx * -.25; }
  P(kite, lathe([[2.4, -.8], [2.7, -.3], [2.65, .6], [2.4, .9], [2.25, .9], [2.25, -.8]], 32), M(), 0, 0, 0, Math.PI / 2);
  P(kite, tor(2.5, .06, 36), GL(), 0, 0, .9);
  P(kite, wing([[-4.2, -.6], [-2.4, .5], [2.4, .5], [4.2, -.6], [2.4, -.9], [-2.4, -.9]], .18), GR(), 0, 1.6, 0, 0, 0, 0);
  const rotor = G(); kite.add(rotor);
  P(rotor, sph(.5, 12, 10), AU());
  for (let i = 0; i < 4; i++) { const b = P(rotor, wing([[-.25, .3], [-.4, 2.1], [.25, 2.1], [.2, .3]], .09), GR()); b.rotation.order = 'ZYX'; b.rotation.set(Math.PI / 2, .5, i / 4 * TAU); }
  g.userData = {footprint: [8, 8], waterline: 0, anim: t => { float.position.y = Math.sin(t * 1.1) * .1; kite.rotation.y = Math.sin(t * .4) * .25; kite.position.x = Math.sin(t * .4) * .5; rotor.rotation.z = t * 2.6; }};
  return g;
}

// Fumarole spire: three angular vent stacks around a central crimson spire, gold pressure rings, steam.
export function geothermal_plant() {
  const g = G();
  P(g, lathe([[0, 0], [5.4, 0], [5.0, .5], [3.6, .8], [1.4, .9], [0, .95]], 9), toon(VC.rock));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5; P(g, loft([{z: 0, w: .22, h: .06}, {z: 1.3, w: .1, h: .06}]), glow(VC.lava), Math.sin(a) * 3.65, .8, Math.cos(a) * 3.65, .19, a, 0, false); }
  P(g, lathe([[0, 0], [4, 0], [3.7, .4], [3.3, .55], [0, .55]], 6), GR(), 0, .8);
  P(g, lathe([[.0, 0], [1.6, 0], [1.2, 3.5], [.6, 6.5], [0, 7.4]], 6), M(), 0, 1.3);
  P(g, lathe([[1.42, 1.4], [1.48, 1.4], [1.38, 2], [1.32, 2]], 6), AU(), 0, 1.3);
  P(g, sph(.3, 10, 8), GL(), 0, 8.7);
  const steams = [];
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU + Math.PI / 3, x = Math.sin(a) * 2.7, z = Math.cos(a) * 2.7;
    P(g, lathe([[.75, 0], [.6, 2.5], [.5, 4], [.55, 4.2], [.4, 4.2]], 6), GR(), x, 1.3, z);
    P(g, tor(.6, .09, 6), AU(), x, 3.3, z, Math.PI / 2);
    P(g, tor(.5, .06, 12), GL(), x, 5.4, z, Math.PI / 2);
    P(g, loft([{z: 0, w: .3, h: .3}, {z: 1.6, w: .25, h: .25}]), D(), x * .55, 3.0, z * .55, 0, a + Math.PI, 0);
    steams.push(steamPuffs(g, x, 5.6, z, 3, .25));
  }
  g.userData = {footprint: [10, 10], anim: t => steams.forEach((s, i) => s(t + i * .33))};
  return g;
}

// Ember core: a vertical angular cradle with an orange star floating between three blades, two counter-rotating rings.
export function fusion_reactor() {
  const g = G(), h = pad(g, 7, .55);
  P(g, lathe([[0, 0], [5.4, 0], [4.9, 1.2], [3.6, 1.9], [3.0, 1.9], [2.7, 1.3], [0, 1.3]], 6), GR(), 0, h);
  P(g, lathe([[5.0, .4], [5.32, .4], [5.08, 1.0], [4.8, 1.0]], 6), AU(), 0, h);
  const core = pulseMat(VC.glow), cy = h + 6;
  P(g, cyl(2.75, 2.75, .12, 30), core, 0, h + 1.4);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + Math.PI / 6;
    if (i % 2) { claw(g, [[4.6, h - .1, 1.5, 1.2], [5.6, h + 3, 1.25, 1.05], [4.7, h + 7, .85, .8], [2.2, h + 9.6, .2, .3]], a, M()); claw(g, [[5.1, h + .9, .28, .24], [6.1, h + 3.2, .28, .24], [5.12, h + 7.1, .2, .2], [3.2, h + 9.1, .08, .1]], a, AU(), 10); }
    else { P(g, lathe([[0, 0], [1.0, 0], [.8, 1.4], [.4, 2.1], [0, 2.2]], 6), GR(), Math.sin(a) * 5.0, h, Math.cos(a) * 5.0); P(g, tor(.62, .09, 18), GL(), Math.sin(a) * 5.0, h + 1.75, Math.cos(a) * 5.0, Math.PI / 2); }
  }
  P(g, lathe([[0, 0], [1.3, 0], [.7, 1.2], [.35, 2.1], [0, 2.2]], 6), M(), 0, h + 1.3);
  const coreM = P(g, sph(1.7, 24, 16), core, 0, cy); P(g, sph(2.05, 8, 6), shell(0xffc79a), 0, cy);
  const r1 = G(), r2 = G(); r1.position.y = r2.position.y = cy; g.add(r1, r2); r1.rotation.x = .25; r2.rotation.x = 1.1;
  P(r1, tor(3.3, .2, 8), AU(), 0, 0, 0, Math.PI / 2); P(r1, tor(3.28, .08, 40), GL(), 0, .2, 0, Math.PI / 2); P(r2, tor(2.6, .16, 8), GR());
  g.userData = {footprint: [14, 14], anim: t => {
    r1.rotation.set(.25 * Math.sin(t * .5), t * .8, 0); r2.rotation.set(1.1 - t * .9, t * .3, 0);
    const k = .5 + .5 * Math.sin(t * 2.6); coreM.scale.setScalar(.9 + .14 * k); core.color.setHSL(.07, 1, .52 + .15 * k);
  }};
  return g;
}

// Singularity spire: tall angular cradle of six blades, three nested orbiting rings, floating pylons with glow.
export function adv_fusion() {
  const g = G(), h = pad(g, 9.6, .7);
  P(g, lathe([[0, 0], [8.4, 0], [7.6, 1.8], [5.8, 2.6], [0, 2.6]], 6), GR(), 0, h);
  P(g, lathe([[7.8, .5], [8.2, .5], [7.95, 1.2], [7.5, 1.2]], 6), AU(), 0, h);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + Math.PI / 6;
    claw(g, [[7.1, h - .1, 1.7, 1.5], [8.3, h + 4, 1.5, 1.35], [7.4, h + 10, 1.05, 1.05], [4.0, h + 15, .25, .4]], a, i % 2 ? M() : GR());
    if (i % 2) claw(g, [[7.8, h + 1.4, .34, .3], [9.0, h + 4.3, .34, .3], [7.95, h + 10.1, .26, .24], [5.2, h + 14.4, .1, .12]], a, AU(), 10);
  }
  // floating pylons around the base
  const pylons = [];
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU, p = G(); p.position.set(Math.sin(a) * 8.6, h + 4, Math.cos(a) * 8.6); g.add(p);
    P(p, lathe([[0, -1.8], [.8, -1], [.7, 1.2], [0, 2.2]], 6), M());
    P(p, tor(.8, .08, 18), GL(), 0, -.4, 0, Math.PI / 2);
    pylons.push(p);
  }
  const core = pulseMat(VC.glow), cy = h + 11;
  const coreM = P(g, sph(2.4, 24, 16), core, 0, cy);
  P(g, sph(2.85, 10, 7), shell(0xffc79a), 0, cy);
  const rings = [];
  for (const [r, th, mat] of [[5.4, .32, AU()], [4.4, .26, GR()], [3.5, .2, M()]]) {
    const ring = G(); ring.position.y = cy; g.add(ring);
    P(ring, tor(r, th, 6), mat, 0, 0, 0, Math.PI / 2);
    P(ring, tor(r, th * .35, 40), GL(), 0, th, 0, Math.PI / 2);
    rings.push(ring);
  }
  g.userData = {footprint: [20, 20], anim: t => {
    rings[0].rotation.set(Math.sin(t * .4) * .35, t * .5, 0);
    rings[1].rotation.set(t * .7, 0, Math.sin(t * .3) * .4);
    rings[2].rotation.set(0, -t * .9, t * .6);
    pylons.forEach((p, i) => { p.position.y = h + 4 + Math.sin(t * 1.3 + i * 2) * .4; p.rotation.y = t * .5; });
    const k = .5 + .5 * Math.sin(t * 2.2); coreM.scale.setScalar(.9 + .14 * k); core.color.setHSL(.07, 1, .52 + .2 * k);
  }};
  return g;
}

// ---------------- Storage ----------------
// Helix capacitor: a faceted energy crystal floating in a three-prong cradle, charge rings climbing it.
export function energy_storage() {
  const g = G(), h = pad(g, 4, .45);
  P(g, lathe([[0, 0], [2.6, 0], [2.0, .9], [0, 1]], 6), GR(), 0, h);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + Math.PI / 3; claw(g, [[2.5, h - .1, .9, .8], [3.0, h + 2, .75, .65], [2.5, h + 4.4, .5, .5], [1.4, h + 6.2, .12, .18]], a, M()); claw(g, [[2.85, h + .5, .2, .18], [3.31, h + 2.1, .2, .18], [2.74, h + 4.5, .16, .14], [1.9, h + 5.85, .06, .08]], a, AU(), 10); }
  const crystal = G(); crystal.position.y = h + 4; g.add(crystal);
  const cm = pulseMat(VC.glow);
  P(crystal, lathe([[0, -2.4], [1.2, -.6], [1.2, .6], [0, 2.4]], 6), cm);
  P(crystal, lathe([[0, -2.6], [1.36, -.62], [1.36, .62], [0, 2.6]], 6), shell(0xffb27a));
  const rings = [];
  for (let i = 0; i < 3; i++) { const r = P(g, tor(1.7, .1, 6), AU(), 0, h + 2.6 + i * 1.3, 0, Math.PI / 2); rings.push(r); }
  g.userData = {footprint: [8, 8], anim: t => {
    crystal.rotation.y = t * .7; crystal.position.y = h + 4 + Math.sin(t * 1.4) * .2;
    rings.forEach((r, i) => { const k = (t * .35 + i / 3) % 1; r.position.y = h + 2 + k * 4; r.scale.setScalar(1 - Math.abs(k - .5) * .7); });
    cm.color.setHSL(.07, 1, .5 + .15 * Math.sin(t * 3));
  }};
  return g;
}

// Hex strongbox: stacked angular vault with gold bands and a sliding top hatch.
export function metal_storage() {
  const g = G(), h = pad(g, 4, .45);
  P(g, lathe([[0, 0], [2.95, 0], [3.05, .3], [2.75, 2.0], [0, 2.0]], 6), GR(), 0, h);
  P(g, lathe([[0, 0], [2.5, 0], [2.1, 1.4], [1.5, 1.7], [0, 1.7]], 6), M(), 0, h + 1.9);
  P(g, lathe([[2.75, .7], [3.02, .7], [2.93, 1.2], [2.65, 1.2]], 6), AU(), 0, h);
  P(g, lathe([[2.15, 2.6], [2.38, 2.6], [2.24, 3.0], [2.0, 3.0]], 6), AU(), 0, h);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU, b = a + Math.PI / 6;
    claw(g, [[3.25, h - .1, .5, .5], [3.25, h + 1.4, .42, .44], [2.6, h + 3.0, .3, .32], [1.8, h + 4.1, .08, .12]], a, i % 2 ? GR() : M(), 14);
    P(g, cap(.09, .55, 8), GL(), Math.sin(b) * 2.55, h + 1.55, Math.cos(b) * 2.55, 0, b, Math.PI / 2);
  }
  const hatch = G(); hatch.position.y = h + 3.7; g.add(hatch);
  P(hatch, lathe([[0, 0], [1.25, 0], [1.4, .18], [.9, .55], [0, .65]], 6), GR()); P(hatch, tor(.5, .07, 6), GL(), 0, .62, 0, Math.PI / 2);
  g.userData = {footprint: [8, 8], anim: t => { hatch.rotation.y = Math.sin(t * .5) * .5; hatch.position.y = h + 3.7 + Math.max(0, Math.sin(t * .5)) * .3; }};
  return g;
}
