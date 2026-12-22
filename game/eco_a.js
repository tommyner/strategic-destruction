// Aegis Union economy buildings. Owned by the economy agent.
// Heavy, rounded, armoured; steel blue + light grey-white, dark trim, cyan glow.
import * as THREE from 'three';
import {P, G, toon, toonSoft, glow, glass, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {sunAt, windAt} from './economy.js';
import {beam, shell, ingots} from './eco2_a.js';
import {merge, box} from './factories_a.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

const AC = {main: 0x4f7fc4, light: 0xd8dee6, dark: 0x2c3340, metal: 0x8d96a3, glow: 0x7fe6ff, cell: 0x1d3a6e, rock: 0x4a4440, lava: 0xff8a3a, steam: 0xf4f7fa, hazard: 0xf2c14e};
const M = () => toon(AC.main), L = () => toon(AC.light), D = () => toon(AC.dark), ME = () => toon(AC.metal), GL = () => glow(AC.glow);
const vloft = st => loft(st).rotateX(-Math.PI / 2);
const TAU = Math.PI * 2;
const ease = (cur, tgt, k) => cur + (tgt - cur) * k;
const angLerp = (cur, tgt, max) => { const d = ((tgt - cur + Math.PI * 3) % TAU) - Math.PI; return cur + Math.max(-max, Math.min(max, d)); };

// rounded octagon pad with a blue trim band
function pad(g, r, h = .5) {
  P(g, lathe([[0, 0], [r, 0], [r, h * .6], [r - .35, h], [0, h]], 8), L(), 0, 0, 0, 0, Math.PI / 8);
  P(g, lathe([[r + .04, h * .15], [r + .04, h * .45], [r - .1, h * .45], [r - .1, h * .15]], 8), M(), 0, 0, 0, 0, Math.PI / 8);
  return h;
}
// pulsing glow material (own instance so it can animate)
const pulseMat = c => new THREE.MeshBasicMaterial({color: c, toneMapped: false});
function steamPuffs(par, x, y, z, n = 5, spread = .6) {
  const puffs = [], mat = toonSoft(AC.steam);
  for (let i = 0; i < n; i++) { const m = P(par, sph(1, 12, 8), mat, x, y, z); m.castShadow = false; m.visible = false; /* shown by anim only, so a baked still has no frozen puff */ puffs.push({m, ph: i / n}); }
  return t => { for (const p of puffs) { const k = (t * .35 + p.ph) % 1; p.m.position.set(x + Math.sin(p.ph * 9 + t * .3) * spread * k * 2, y + k * 7, z + Math.cos(p.ph * 7) * spread * k); p.m.scale.setScalar(.35 + k * .95); p.m.visible = k < .92; } };
}

// ---------------- Metal ----------------
// Rocker pump: a nodding beam on an A-frame over a small bore head. The tier 2 drill is a closed dome, tier 3 a tower.
export function metal_extractor() {
  const g = G(), h = pad(g, 3.2), py = h + 3.7;
  P(g, lathe([[0, 0], [1.15, 0], [1.05, .5], [.6, .8], [.6, 1.3], [0, 1.4]], 20), D(), 0, h, 1.95); P(g, tor(.95, .11, 24), GL(), 0, h + .55, 1.95, Math.PI / 2);
  for (const sx of [-1, 1]) { beam(g, V3(sx * 1.15, h, .75), V3(sx * .42, py, 0), .32, .32, M()); beam(g, V3(sx * 1.15, h, -.75), V3(sx * .42, py, 0), .32, .32, M()); }
  P(g, cyl(.3, .3, 1.35, 14), ME(), 0, py, 0, 0, 0, Math.PI / 2);
  // engine house with vents and flywheels
  P(g, loft([{z: -.85, w: 1.7, h: 1.5, y: .75, n: 4}, {z: .75, w: 1.7, h: 1.5, y: .75, n: 4}]), L(), 0, h, -1.95); P(g, loft([{z: -.95, w: 1.85, h: .25, n: 5}, {z: .85, w: 1.85, h: .25, n: 5}]), M(), 0, h + 1.5, -1.95);
  const wheels = G(); wheels.position.set(0, h + .85, -1.95); g.add(wheels);
  for (const sx of [-1, 1]) { P(wheels, cyl(.72, .72, .2, 20), D(), sx * 1.0, 0, 0, 0, 0, Math.PI / 2); P(wheels, cyl(.2, .2, .2, 10), GL(), sx * 1.06, .4, 0, 0, 0, Math.PI / 2); }
  P(g, cyl(.3, .34, 1, 14), D(), 0, h + 1.9, -1.75); const ram = G(); g.add(ram); P(ram, cyl(.15, .15, 1.9, 10), ME(), 0, h + 2.9, -1.75);
  const arm = G(); arm.position.y = py + .2; g.add(arm);
  P(arm, loft([{z: -2.2, w: .42, h: .5, n: 4}, {z: 0, w: .55, h: .85, n: 4}, {z: 1.7, w: .42, h: .55, n: 4}]), M());
  P(arm, loft([{z: 0, w: .5, h: 1.9, n: 4}, {z: .55, w: .5, h: 1.6, n: 3}, {z: .8, w: .46, h: .8, n: 3}]), L(), 0, -.15, 1.45); P(arm, loft([{z: 0, w: 1, h: .9, n: 4}, {z: .8, w: 1, h: .9, n: 4}]), D(), 0, 0, -2.7);
  const rodG = G(); g.add(rodG); P(rodG, cyl(.09, .09, 2.5, 8), ME(), 0, h + 2.35, 1.95);
  P(g, merge([[cyl(.18, .18, 1.7, 10), 1.5, .35, 1.9, 0, 0, Math.PI / 2], [cyl(.18, .18, 3.4, 10), 2.3, .35, .3, Math.PI / 2], [sph(.26, 10, 8), 2.3, .35, 1.9]]), ME(), 0, h, 0);
  g.userData = {footprint: [6, 6], anim: t => { const k = Math.sin(t * 1.9) * .2; arm.rotation.x = k; rodG.position.y = -Math.sin(k) * 1.95; ram.position.y = Math.sin(k) * 1.75; wheels.rotation.x = t * 1.9; }};
  return g;
}

export function adv_metal_extractor() {
  const g = G(), h = pad(g, 4.2, .6);
  P(g, lathe([[0, 0], [3.2, 0], [3.3, .4], [3.1, 2.4], [2.4, 3.2], [1.2, 3.6], [0, 3.6]], 28), M(), 0, h);
  P(g, lathe([[3.15, .6], [3.25, .6], [3.25, 1.2], [3.15, 1.2]], 28), L(), 0, h);
  const pulse = pulseMat(AC.glow);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; P(g, cap(.12, .5, 8), pulse, Math.sin(a) * 3.05, h + 1.9, Math.cos(a) * 3.05, 0, a, 0); }
  // corner pump pistons
  const pistons = [];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + Math.PI / 4, x = Math.sin(a) * 3.7, z = Math.cos(a) * 3.7;
    P(g, cyl(.55, .65, 2.2, 14), D(), x, h + 1.1, z);
    const p = G(); p.position.set(x, h + 2.2, z); g.add(p);
    P(p, cyl(.28, .28, 1.6, 10), ME(), 0, .5); P(p, sph(.42), L(), 0, 1.3);
    pistons.push(p);
    P(g, loft([{z: 0, w: .45, h: .45}, {z: 1.6, w: .45, h: .45}]), M(), x * .62, h + 2.6, z * .62, 0, a + Math.PI, 0);
  }
  const ringA = G(), ringB = G(); ringA.position.y = ringB.position.y = h + 3.9; g.add(ringA, ringB);
  P(ringA, tor(1.9, .28, 32), L(), 0, 0, 0, Math.PI / 2);
  P(ringB, tor(1.3, .22, 28), M(), 0, .3, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; P(ringA, loft([{z: 0, w: .4, h: .5, n: 3}, {z: 1.6, w: .3, h: .4, n: 3}]), D(), 0, 0, 0, 0, a, 0); }
  P(g, cyl(.6, .9, 2.2, 18), D(), 0, h + 4.4);
  P(g, lathe([[0, 0], [.7, 0], [.5, .8], [0, 1]], 16), L(), 0, h + 5.5);
  P(g, sph(.25), GL(), 0, h + 6.5);
  g.userData = {footprint: [8, 8], anim: t => {
    ringA.rotation.y = t * 1.1; ringB.rotation.y = -t * 1.8;
    pistons.forEach((p, i) => { p.position.y = h + 2.0 + Math.max(0, Math.sin(t * 3 + i * Math.PI / 2)) * .7; });
    pulse.color.setHSL(.52, 1, .55 + .2 * Math.sin(t * 4));
  }};
  return g;
}

export function metal_maker() {
  const g = G(), h = pad(g, 4, .5), core = pulseMat(AC.glow);
  // armoured furnace drum
  P(g, lathe([[0, 0], [2.5, 0], [2.65, .35], [2.65, 2.7], [2.1, 3.5], [1.1, 3.8], [0, 3.8]], 32), M(), 0, h, -.7);
  for (const y of [.45, 2.35]) P(g, lathe([[2.55, 0], [2.8, 0], [2.8, .4], [2.55, .4]], 32), L(), 0, h + y, -.7);
  // glowing port
  P(g, cyl(1.05, 1.15, .5, 26), D(), 0, h + 1.65, 1.95, Math.PI / 2); P(g, tor(.95, .13, 26), L(), 0, h + 1.65, 2.2);
  const coreM = P(g, sph(.72, 18, 12), core, 0, h + 1.65, 2.05);
  // energy coils on both sides
  const coil = tor(.6, .15, 18); for (const sx of [-1, 1]) { P(g, cyl(.42, .42, 1.0, 16), D(), sx * 2.9, h + 1.55, -.7, 0, 0, Math.PI / 2); for (let i = 0; i < 3; i++) P(g, coil, ME(), sx * (2.75 + i * .28), h + 1.55, -.7, 0, Math.PI / 2); }
  // two press hammers and the stack
  const presses = [], sleeve = cyl(.55, .6, .7, 18), rod = cyl(.26, .26, 1.5, 12), head = lathe([[0, 0], [.6, 0], [.6, .35], [.35, .6], [0, .6]], 18);
  for (const sx of [-1.15, 1.15]) { P(g, sleeve, D(), sx, h + 3.6, -.3); const p = G(); p.position.set(sx, h + 3.9, -.3); g.add(p); P(p, rod, ME(), 0, .4); P(p, head, L(), 0, 1.0); presses.push(p); }
  P(g, cyl(.42, .55, 2.0, 16), D(), 0, h + 4.4, -1.6); P(g, tor(.46, .1, 16), GL(), 0, h + 5.35, -1.6, Math.PI / 2);
  ingots(g, 0, h, 3.05, 0, 2);
  g.userData = {footprint: [8, 8], anim: t => {
    const k = .5 + .5 * Math.sin(t * 3); coreM.scale.setScalar(.88 + .18 * k); core.color.setHSL(.52, 1, .5 + .2 * k);
    presses.forEach((p, i) => { p.position.y = h + 3.9 - Math.abs(Math.sin(t * 2.2 + i * 1.6)) * .55; });
  }};
  return g;
}

// ---------------- Energy ----------------
// Dual-axis tracker: yaw = azimuth, tilt = elevation. Panels face +y at rest; tilt.rotation.x = PI/2 - elev aims them at the sun.
export function solar_tracker() {
  const g = G(), h = pad(g, 4, .45);
  P(g, lathe([[0, 0], [1.4, 0], [1.4, .4], [1, .7], [.55, 1], [0, 1]], 24), D(), 0, h);
  const yaw = G(); yaw.position.y = h + 1; g.add(yaw);
  P(yaw, cyl(.55, .7, 3.2, 18), L(), 0, 1.6);
  P(yaw, tor(.6, .1, 18), GL(), 0, 2.2, 0, Math.PI / 2);
  P(yaw, sph(.75), M(), 0, 3.4);
  for (const sx of [-1, 1]) P(yaw, loft([{z: 0, w: .45, h: .9, n: 4}, {z: 1.2, w: .35, h: .6, n: 4}]), M(), sx * .7, 3.4, 0, 0, sx * Math.PI / 2, 0);
  const tilt = G(); tilt.position.y = 3.4; yaw.add(tilt);
  P(tilt, cyl(.3, .3, 3.2, 12), ME(), 0, 0, 0, 0, 0, Math.PI / 2);
  P(tilt, loft([{z: -2.6, w: .5, h: .3, n: 4}, {z: 2.6, w: .5, h: .3, n: 4}]), D(), 0, .3);
  const cellM = toon(AC.cell, {}), frame = L();
  const panelGeo = loft([{z: -.95, w: 1.8, h: .12, n: 6}, {z: .95, w: 1.8, h: .12, n: 6}], 20);
  const cellGeo = loft([{z: -.85, w: 1.66, h: .05, n: 8}, {z: .85, w: 1.66, h: .05, n: 8}], 20);
  for (let ix = 0; ix < 3; ix++) for (let iz = 0; iz < 2; iz++) {
    const x = (ix - 1) * 1.95, z = (iz - .5) * 2.05;
    P(tilt, panelGeo, frame, x, .55, z);
    P(tilt, cellGeo, cellM, x, .63, z, 0, 0, 0, false);
    P(tilt, loft([{z: -.85, w: .04, h: .02}, {z: .85, w: .04, h: .02}], 6), glow(0x6fa8ff), x, .67, z, 0, 0, 0, false);
  }
  const st = {az: 0, el: Math.PI / 2, taz: 0, tel: Math.PI / 2, manual: false};
  const apply = () => { yaw.rotation.y = st.az; tilt.rotation.x = Math.PI / 2 - st.el; };
  const sunTrack = (az, elev) => { st.manual = true; st.taz = az; st.tel = elev > 0 ? Math.max(.12, elev) : Math.PI / 2 - .1; };
  let last = 0;
  g.userData = {footprint: [8, 8], sunTrack, yaw, tilt, anim: t => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (!st.manual) { const s = sunAt((.27 + t * .02) % .5 + .25); st.taz = s.az; st.tel = s.elev > 0 ? Math.max(.12, s.elev) : Math.PI / 2; }
    st.az = angLerp(st.az, st.taz, .9 * dt + .002); st.el = ease(st.el, st.tel, Math.min(1, dt * 2)); apply();
  }};
  apply();
  return g;
}

// Classic three-blade turbine on a tapered round tower. setWind(dir, strength): nacelle yaws upwind, rotor spins with strength.
export function wind_turbine() {
  const g = G(), h = pad(g, 3, .45);
  P(g, lathe([[0, 0], [1.3, 0], [1.3, .5], [.9, .9], [0, .9]], 20), D(), 0, h);
  P(g, lathe([[.75, 0], [.68, 4], [.52, 9], [.42, 13.5], [0, 13.6]], 20), L(), 0, h + .8);
  for (const y of [3, 7.5]) P(g, lathe([[.7, 0], [.74, .15], [.7, .3]], 20), M(), 0, h + y - (y > 5 ? 1 : 0));
  P(g, cap(.08, .3, 6), glow(0xff4a3a), .45, h + 12.5, .3, 0, 0, Math.PI / 2);
  const yaw = G(); yaw.position.y = h + 14.4; g.add(yaw);
  P(yaw, loft([{z: -2.2, w: .8, h: .8}, {z: -1.8, w: 1.4, h: 1.4}, {z: 1.0, w: 1.5, h: 1.5}, {z: 1.6, w: 1.2, h: 1.2}]), M());
  P(yaw, loft([{z: -1.6, w: 1.55, h: .3, y: .45, n: 4}, {z: .9, w: 1.6, h: .3, y: .45, n: 4}]), L());
  P(yaw, cyl(.06, .06, .8, 6), D(), -.4, 1.1, -1.4);
  P(yaw, tor(.12, .04, 10), GL(), -.4, 1.5, -1.4);
  const rotor = G(); rotor.position.z = 1.7; yaw.add(rotor);
  P(rotor, lathe([[0, 0], [.6, 0], [.55, .5], [.3, 1], [0, 1.2]], 18), L(), 0, 0, 0, Math.PI / 2);
  const bladeGeo = wing([[-.28, 0], [-.42, 1.2], [-.3, 4.5], [-.08, 6.6], [.1, 6.6], [.25, 3.8], [.3, 1], [.22, 0]], .14);
  for (let i = 0; i < 3; i++) { const b = P(rotor, bladeGeo, L(), 0, 0, .3); b.rotation.order = 'ZYX'; b.rotation.set(Math.PI / 2, .18, i / 3 * TAU); P(b, cyl(.05, .05, .3, 6), M(), 0, 0, 6.2, 0, 0, 0, false); }
  for (let i = 0; i < 3; i++) P(rotor, cyl(.28, .32, .5, 10), M(), Math.sin(i / 3 * TAU) * .45, Math.cos(i / 3 * TAU) * .45, .3, Math.PI / 2, 0, -i / 3 * TAU);
  const st = {yaw: 0, tgt: 0, str: .6, spin: 0, manual: false};
  const setWind = (dir, strength) => { st.manual = true; st.tgt = dir + Math.PI; st.str = strength; };
  let last = 0;
  g.userData = {footprint: [6, 6], setWind, yaw, rotor, anim: t => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (!st.manual) { const w = windAt(t * 6, {dir: 0, strength: .7}); st.tgt = w.dir * 2.2 + Math.PI; st.str = w.strength; }
    st.yaw = angLerp(st.yaw, st.tgt, .25 * dt); yaw.rotation.y = st.yaw;
    const feather = st.str > 1.15 ? 0 : 1; st.spin += dt * (.4 + st.str * 4) * feather; rotor.rotation.z = st.spin;
  }};
  return g;
}

// Pontoon platform; two rotor pods hang below the waterline (y=0) on pylons.
export function tidal_generator() {
  const g = G();
  const deck = G(); g.add(deck);
  for (const sx of [-1, 1]) {
    P(deck, loft([{z: -3.6, w: 1.4, h: .9}, {z: -3, w: 1.8, h: 1.4}, {z: 3, w: 1.8, h: 1.4}, {z: 3.8, w: .9, h: .7}]), M(), sx * 2.8, .1);
    P(deck, loft([{z: -3, w: 1.85, h: .25, y: -.25}, {z: 3, w: 1.85, h: .25, y: -.25}]), L(), sx * 2.8, .1);
  }
  P(deck, loft([{z: -3, w: 6.2, h: .4, y: 1, n: 5}, {z: 3, w: 6.2, h: .4, y: 1, n: 5}]), L());
  P(deck, lathe([[0, 0], [1.7, 0], [1.8, .5], [1.5, 1.7], [.9, 2.2], [0, 2.3]], 22), M(), 0, 1.2);
  P(deck, tor(1.6, .12, 24), GL(), 0, 2.2, 0, Math.PI / 2);
  P(deck, cyl(.15, .15, 2.4, 8), D(), 1.1, 3.4, -.8);
  for (const [x, z] of [[-2.6, 2.6], [2.6, 2.6], [-2.6, -2.6], [2.6, -2.6]]) P(deck, cyl(.1, .1, .8, 6), D(), x, 1.6, z);
  const rotors = [];
  for (const sx of [-1, 1]) {
    P(g, loft([{z: -.5, w: .5, h: 1, n: 3}, {z: .5, w: .3, h: 1, n: 3}]).rotateX(Math.PI / 2), D(), sx * 2.8, -1.6, 0);
    P(g, loft([{z: 0, w: .3, h: 3}, {z: .01, w: .3, h: 3}]), D(), sx * 2.8, -1.4, 0);
    P(g, cyl(.22, .22, 2.6, 10), D(), sx * 2.8, -1.4, 0);
    P(g, loft([{z: -2.2, w: .4, h: .4}, {z: -1.6, w: 1.2, h: 1.2}, {z: 1.4, w: 1.2, h: 1.2}, {z: 2.0, w: .6, h: .6}]), M(), sx * 2.8, -3.1, 0);
    const rt = G(); rt.position.set(sx * 2.8, -3.1, 2.1); g.add(rt);
    P(rt, sph(.35), L());
    for (let i = 0; i < 3; i++) { const b = P(rt, wing([[-.18, 0], [-.22, 1.4], [0, 1.7], [.2, 1.3], [.15, 0]], .1), L()); b.rotation.order = 'ZYX'; b.rotation.set(Math.PI / 2, .35, i / 3 * TAU); }
    P(g, tor(1.85, .1, 24), ME(), sx * 2.8, -3.1, 2.1);
    rotors.push(rt);
  }
  // waterline marker band
  P(g, tor(3.9, .05, 40), glow(0x8fd8ff), 0, 0, 0, Math.PI / 2);
  g.userData = {footprint: [8, 8], waterline: 0, anim: t => { deck.position.y = Math.sin(t * .9) * .08; deck.rotation.z = Math.sin(t * .7) * .015; rotors.forEach((r, i) => r.rotation.z = t * (2.2 + i * .1) * (i ? -1 : 1)); }};
  return g;
}

// Cooling tower + steam turbine hall over a volcanic vent.
export function geothermal_plant() {
  const g = G();
  P(g, lathe([[0, 0], [5.4, 0], [5.0, .5], [3.5, .8], [1.5, .9], [0, .95]], 10), toon(AC.rock));
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; P(g, loft([{z: 0, w: .25, h: .06}, {z: 1.0, w: .12, h: .06}]), glow(AC.lava), Math.sin(a) * 4.0, .74, Math.cos(a) * 4.0, .19, a, 0, false); }
  P(g, lathe([[0, 0], [4.2, 0], [4.2, .4], [3.8, .6], [0, .6]], 8), L(), 0, .8, 0, 0, Math.PI / 8);
  // hyperboloid cooling tower
  P(g, lathe([[2.6, 0], [2.2, 1.6], [1.75, 3.6], [1.7, 4.6], [1.85, 5.6], [1.7, 5.6], [1.55, 4.6], [1.6, 3.6], [2.05, 1.6], [2.45, 0]], 28), L(), -1.4, 1.3, -.8);
  P(g, lathe([[2.62, .3], [2.55, .7], [2.43, .7], [2.5, .3]], 28), M(), -1.4, 1.3, -.8);
  // turbine hall
  P(g, loft([{z: -1.4, w: 2.6, h: 2, y: 1, n: 3.5}, {z: 1.6, w: 2.6, h: 2, y: 1, n: 3.5}, {z: 2, w: 2, h: 1.6, y: .9, n: 3.5}]), M(), 2.1, 1.4, .6);
  P(g, loft([{z: -1.3, w: 2.65, h: .35, y: 2.1, n: 4}, {z: 1.6, w: 2.65, h: .35, y: 2.1, n: 4}]), L(), 2.1, 1.4, .6);
  for (let i = 0; i < 3; i++) P(g, cap(.1, .35, 6), GL(), 3.42, 2.6, -.4 + i * .8, Math.PI / 2);
  // pipes
  P(g, tor(1.1, .22, 14).rotateY(Math.PI / 2), ME(), .6, 2.2, 1.6, 0, 0, 0);
  P(g, cyl(.22, .22, 2.4, 10), ME(), .6, 2.6, 2.7, 0, 0, Math.PI / 2);
  P(g, cyl(.3, .3, 3, 12), D(), .2, 1.6, 2.6, Math.PI / 2, 0, Math.PI / 2);
  P(g, cyl(.35, .45, 1.6, 12), D(), 1.6, 2.2, 3.3);
  P(g, tor(.38, .1, 12), toon(AC.hazard), 1.6, 3.0, 3.3, Math.PI / 2);
  const steam = steamPuffs(g, -1.4, 7, -.8, 6, .5), steam2 = steamPuffs(g, 1.6, 3.2, 3.3, 3, .2);
  g.userData = {footprint: [10, 10], anim: t => { steam(t); steam2(t * 1.3 + .2); }};
  return g;
}

// Tokamak-style reactor: armoured round hall, a ring torus and a glowing core visible through vents; two cooling stacks.
export function fusion_reactor() {
  const g = G(), h = pad(g, 7, .6);
  P(g, lathe([[0, 0], [5.4, 0], [5.6, .6], [5.2, 2.2], [4.4, 2.9], [0, 3]], 32), M(), 0, h);
  P(g, lathe([[5.45, .9], [5.55, .9], [5.4, 1.6], [5.3, 1.6]], 32), L(), 0, h);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; P(g, loft([{z: 0, w: .5, h: .2, n: 4}, {z: .01, w: .5, h: .2, n: 4}]), D(), Math.sin(a) * 5.45, h + 1.25, Math.cos(a) * 5.45, 0, a, 0); }
  const core = pulseMat(AC.glow);
  const torus = G(); torus.position.y = h + 3.6; g.add(torus);
  P(torus, tor(3, .75, 40), L(), 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; P(torus, tor(.85, .14, 14), D(), Math.sin(a) * 3, 0, Math.cos(a) * 3, 0, a, 0); }
  P(torus, tor(3, .3, 40), core, 0, .55, 0, Math.PI / 2);
  const coreM = P(g, sph(1.4, 20, 14), core, 0, h + 3.8);
  P(g, sph(1.75, 20, 14), shell(0xbff3ff), 0, h + 3.8);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; P(g, loft([{z: 0, w: .6, h: .6, n: 3}, {z: 2.4, w: .45, h: .45, n: 3}]), ME(), Math.sin(a) * 1.4, h + 3.1, Math.cos(a) * 1.4, -.5, a, 0); }
  for (const sx of [-1, 1]) {
    P(g, lathe([[1.1, 0], [.95, 2.4], [.8, 5.4], [.88, 6], [0, 6]], 20), L(), sx * 4.7, h, -4.0);
    P(g, tor(.86, .1, 18), GL(), sx * 4.7, h + 5.95, -4.0, Math.PI / 2);
  }
  P(g, loft([{z: 0, w: 2.6, h: 1.8, y: .9, n: 4}, {z: 2, w: 2.6, h: 1.8, y: .9, n: 4}]), D(), 0, h, 4.3);
  P(g, loft([{z: 0, w: 1.8, h: .2, n: 4}, {z: .01, w: 1.8, h: .2, n: 4}]), toon(AC.hazard), 0, h + 1.3, 6.3);
  g.userData = {footprint: [14, 14], anim: t => { torus.rotation.y = t * .5; const k = .5 + .5 * Math.sin(t * 2.4); coreM.scale.setScalar(.9 + .15 * k); core.color.setHSL(.52, 1, .55 + .2 * k); }};
  return g;
}

// Advanced fusion complex: twin gyroscope rings around a big core, four cooling towers, armoured ring wall.
// Two great crescent magnets carry a gyroscope of rings round the core; radiator banks and turbine halls sit low around it.
export function adv_fusion() {
  const g = G(), h = pad(g, 9.6, .8), cy = h + 8.4, core = pulseMat(AC.glow);
  P(g, lathe([[0, 0], [7.8, 0], [7.8, .9], [7, 1.6], [0, 1.6]], 8), M(), 0, h, 0, 0, Math.PI / 8); P(g, lathe([[0, 0], [4.4, 0], [3.2, 1], [0, 1.2]], 32), D(), 0, h + 1.5); P(g, tor(4.7, .13, 40), core, 0, h + 1.68, 0, Math.PI / 2);
  // crescents
  const arc = new THREE.TorusGeometry(6.9, .82, 12, 34, 2.3), clamp = lathe([[.7, -.4], [1.12, -.4], [1.12, .4], [.7, .4], [.7, -.4]], 18), tipG = lathe([[0, 0], [.95, 0], [.6, 1], [0, 1.2]], 16);
  for (const sx of [-1, 1]) {
    const c = G(); c.position.y = cy; c.rotation.y = sx > 0 ? 0 : Math.PI; g.add(c); const a0 = -1.42;
    P(c, arc, L(), 0, 0, 0, 0, 0, a0); P(c, merge([.25, .8, 1.35, 1.9].map(q => [clamp, Math.cos(a0 + q) * 6.9, Math.sin(a0 + q) * 6.9, 0, 0, 0, a0 + q])), M());
    const e = a0 + 2.3; P(c, tipG, D(), Math.cos(e) * 6.9, Math.sin(e) * 6.9, 0, 0, 0, e + .25); P(c, sph(.42, 14, 10), GL(), Math.cos(e + .17) * 6.9, Math.sin(e + .17) * 6.9, 0);
    P(g, loft([{z: -1.7, w: 2.4, h: 2.6, y: 1.3, n: 4}, {z: 1.7, w: 2.4, h: 2.6, y: 1.3, n: 4}]), ME(), sx * 3.4, h + 1.1, 0);
  }
  // radiator banks on the diagonals
  const fin2 = box(.42, 3.2, 2.5); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4, k = G(); k.position.set(Math.sin(a) * 7.1, h, Math.cos(a) * 7.1); k.rotation.y = a; g.add(k); P(k, merge([-1.5, -.5, .5, 1.5].map(x => [fin2, x, 2.2, 0])), L()); P(k, merge([[box(3.7, .5, 2.8), 0, .75, 0], [box(3.7, .3, .5), 0, 3.9, 0]]), D()); }
  // turbine halls front and rear
  for (const s of [-1, 1]) { const k = G(); k.rotation.y = s > 0 ? 0 : Math.PI; g.add(k); P(k, loft([{z: -2.6, w: 2.2, h: 2.2, y: 1.1, n: 4}, {z: -2.3, w: 2.7, h: 2.7, y: 1.35, n: 4}, {z: 2.3, w: 2.7, h: 2.7, y: 1.35, n: 4}, {z: 2.6, w: 2.2, h: 2.2, y: 1.1, n: 4}]).rotateY(Math.PI / 2), M(), 0, h, 7.3); P(k, merge([-1.4, 0, 1.4].map(x => [cap(.12, .6, 6), x, 1.5, 1.33, 0, 0, Math.PI / 2])), GL(), 0, h, 7.35); P(k, merge([-1.2, 0, 1.2].map(x => [cyl(.42, .5, .7, 14), x, 2.9, 0])), ME(), 0, h, 7.3); }
  const coreM = P(g, sph(2.2, 24, 16), core, 0, cy); P(g, sph(2.7, 24, 16), shell(0xbff3ff), 0, cy); P(g, cyl(.45, 1.2, 3.4, 16), ME(), 0, cy - 4.2);
  const ring1 = G(), ring2 = G(), ring3 = G(); for (const r of [ring1, ring2, ring3]) { r.position.y = cy; g.add(r); }
  P(ring1, tor(4.2, .4, 44), L()); P(ring1, merge(Array.from({length: 8}, (_, i) => [sph(.55, 12, 10), Math.sin(i / 8 * TAU) * 4.2, Math.cos(i / 8 * TAU) * 4.2, 0])), M()); P(ring2, tor(3.4, .32, 40), M(), 0, 0, 0, Math.PI / 2); P(ring2, tor(3.4, .12, 40), core, 0, .3, 0, Math.PI / 2);
  P(ring3, tor(5.1, .22, 48), D(), 0, 0, 0, Math.PI / 2); P(ring3, merge(Array.from({length: 6}, (_, i) => { const a = i / 6 * TAU; return [cap(.18, .7, 8), Math.sin(a) * 5.1, 0, Math.cos(a) * 5.1, Math.PI / 2, a, 0]; })), GL());
  g.userData = {footprint: [20, 20], anim: t => {
    ring1.rotation.y = t * .6; ring1.rotation.x = Math.sin(t * .3) * .3; ring2.rotation.x = t * .45; ring3.rotation.y = -t * .25;
    const k = .5 + .5 * Math.sin(t * 2); coreM.scale.setScalar(.92 + .12 * k); core.color.setHSL(.53, 1, .55 + .2 * k);
  }};
  return g;
}

// ---------------- Storage ----------------
// Three armoured cells lying in a stacked rack. The tier 2 store stands upright round a mast.
export function energy_storage() {
  const g = G(), h = pad(g, 4, .5), bands = [], cell = cap(1.02, 3.5, 18).rotateX(Math.PI / 2), strap = cyl(1.1, 1.1, .34, 22).rotateX(Math.PI / 2), lit = cyl(1.06, 1.06, .22, 22).rotateX(Math.PI / 2), face = cyl(.55, .55, .2, 18).rotateX(Math.PI / 2), rim = tor(.6, .1, 20);
  P(g, merge([[box(5.2, .4, 4.9), 0, .2, 0], ...[-1.7, 1.7].flatMap(z => [[box(5, .8, .5), 0, .7, z], [box(.35, 2.6, .5), -2.45, 1.3, z], [box(.35, 2.6, .5), 2.45, 1.3, z]])]), D(), 0, h);
  for (const [x, y] of [[-1.14, 1.6], [1.14, 1.6], [0, 3.55]]) {
    const b = pulseMat(AC.glow); bands.push(b); P(g, cell, L(), x, h + y, 0); P(g, merge([-1.7, 1.7].map(z => [strap, 0, 0, z])), M(), x, h + y, 0); P(g, merge([[lit, 0, 0, -.45], [lit, 0, 0, .45], [face, 0, 0, 2.72]]), b, x, h + y, 0); P(g, rim, ME(), x, h + y, 2.72);
  }
  P(g, lathe([[0, 0], [.55, 0], [.45, 3.4], [.7, 3.5], [.7, 3.8], [.35, 4], [.35, 5], [0, 5]], 16), ME(), 0, h, -3.05); P(g, sph(.36), GL(), 0, h + 5.2, -3.05); P(g, merge([.9, 1.7, 2.5].map(y => [tor(.62, .1, 16), 0, y, 0, Math.PI / 2])), L(), 0, h, -3.05);
  g.userData = {footprint: [8, 8], anim: t => bands.forEach((b, i) => b.color.setHSL(.52, 1, .45 + .3 * Math.max(0, Math.sin(t * 2 - i * 1.2))))};
  return g;
}

// Open ingot yard: three concrete bays under a travelling hoist. The tier 2 store is a closed vault.
export function metal_storage() {
  const g = G(), h = pad(g, 4, .5), ig = loft([{z: -.75, w: .52, h: .34, n: 5, tt: .3}, {z: .75, w: .52, h: .34, n: 5, tt: .3}], 12), it = [];
  P(g, merge([[box(6.2, 2.4, .4), 0, 1.2, -2.3], ...[-2.95, -1, 1, 2.95].map(x => [box(.32, 2.4, 4.4), x, 1.2, -.3])]), L(), 0, h); P(g, merge([[box(6.4, .26, .56), 0, 0, -2.3], ...[-2.95, -1, 1, 2.95].map(x => [box(.48, .26, 4.5), x, 0, -.3])]), M(), 0, h + 2.45);
  [[-1.97, 4], [0, 3], [1.97, 2]].forEach(([x, n]) => { for (let r = 0; r < n; r++) for (const z of [-1.3, .45]) for (const q of r % 2 ? [-.3, .3] : [-.58, 0, .58]) it.push([ig, x + q, .18 + r * .35, z]); }); P(g, merge(it), ME(), 0, h);
  P(g, merge([-2.95, 2.95].flatMap(x => [[box(.3, 2, .3), x, 3.4, -2.2], [box(.3, 2, .3), x, 3.4, 1.7], [box(.36, .3, 4.6), x, 4.5, -.25]])), D(), 0, h);
  const br = G(); br.position.y = h + 4.8; g.add(br); P(br, loft([{z: -3.2, w: .7, h: .55, n: 5}, {z: 3.2, w: .7, h: .55, n: 5}]).rotateY(Math.PI / 2), M()); P(br, merge([[box(4.6, .1, .06), 0, .02, .37]]), toon(AC.hazard));
  const tr = G(); br.add(tr); P(tr, loft([{z: -.5, w: .9, h: .5, n: 4}, {z: .5, w: .9, h: .5, n: 4}]), L(), 0, .45); P(tr, cyl(.05, .05, 1.1, 6), D(), 0, -.7); P(tr, ig, toon(AC.hazard), 0, -1.35);
  P(g, loft([{z: 0, w: 1.3, h: 1.5, y: .75, n: 4}, {z: .9, w: 1.3, h: 1.5, y: .75, n: 4}]), M(), 2.35, h, 2.05); P(g, loft([{z: 0, w: .8, h: .35, n: 4}, {z: .08, w: .8, h: .35, n: 4}]), GL(), 2.35, h + 1, 2.93);
  g.userData = {footprint: [8, 8], anim: t => { br.position.z = -.3 + Math.sin(t * .5) * 1.3; tr.position.x = Math.sin(t * .8 + 1) * 1.9; }};
  return g;
}
