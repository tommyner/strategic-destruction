// Vex Collective economy buildings. Owned by the economy agent.
// Sleek, swept, angular-but-smooth, floating parts; crimson + graphite, gold trim, orange glow.
import * as THREE from 'three';
import {P, G, toon, glow, loft, wing, fin, lathe, cyl, sph, cap, tor} from './lib.js';
import {sunAt, windAt} from './economy.js';
import {claw, shell} from './eco2_v.js';
export {adv_fusion} from './vx_eco.js';

const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e, cell: 0x2a1626, rock: 0x3b3534, lava: 0xff6a2a, steam: 0xf1ece6};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal), GL = () => glow(VC.glow);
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

// ---------------- Metal ----------------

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
    P(pod, tor(.45, .08, 16), GL(), 0, -.5, 0, Math.PI / 2); P(g, lathe([[0, 0], [.6, 0], [.34, .5], [.26, 1.4], [0, 1.4]], 6), GR(), sx * 3.55, h, 0);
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
  const core = pulseMat(VC.glow), ball = P(g, sph(1.15, 22, 14), core, 0, h + 3.55);
  const prongs = G(); prongs.position.y = h + 3.5; g.add(prongs);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; claw(prongs, [[2.7, -.1, .4, .34], [3.0, .8, .34, .3], [2.5, 1.9, .24, .22], [1.6, 2.5, .08, .1]], a, i % 2 ? GR() : M(), 14); P(prongs, sph(.13, 10, 8), GL(), Math.sin(a) * 1.55, 2.5, Math.cos(a) * 1.55); }
  P(g, loft([{z: 1.4, w: 1.3, h: .4, n: 4}, {z: 3.6, w: 1.3, h: .4, n: 4}], 18), D(), 0, h + .22);
  const ig = loft([{z: -.28, w: .72, h: .3, n: 5, tt: .35}, {z: .28, w: .72, h: .3, n: 5, tt: .35}], 14), bars = [];
  for (let i = 0; i < 3; i++) bars.push(P(g, ig, i ? AU() : core, 0, h + .56, 1.9 + i * .65));
  for (const sx of [-1, 1]) P(g, lathe([[0, 0], [.55, 0], [.45, 1.0], [.2, 1.4], [0, 1.4]], 6), ME(), sx * 2.7, h, -.9);
  g.userData = {footprint: [8, 8], anim: t => {
    const k = .5 + .5 * Math.sin(t * 3.4); ball.scale.setScalar(.85 + .2 * k); ball.position.y = h + 3.55 + Math.sin(t * 1.7) * .15; core.color.setHSL(.07, 1, .5 + .15 * k);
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
  for (const y of [4.5, 9]) P(g, tor(1.95 - y * .13, .08, 3), AU(), 0, h + y, 0, Math.PI / 2, 0, Math.PI / 2);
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
  g.userData = {footprint: [10, 10], setWind, yaw, rotor, anim: t => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (!st.manual) { const w = windAt(t * 6, {dir: 0, strength: .7}); st.tgt = w.dir * 2.2 + Math.PI; st.str = w.strength; }
    st.yaw = angLerp(st.yaw, st.tgt, .32 * dt); yaw.rotation.y = st.yaw;
    const feather = st.str > 1.15 ? 0 : 1; st.spin += dt * (.6 + st.str * 6) * feather; rotor.rotation.z = st.spin;
  }};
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

// ---------------- Storage ----------------
