// Vex Collective advanced economy buildings (tier 2-4). Owned by the economy agent.
// Sleek, swept blades and floating parts; crimson + graphite, gold trim, orange glow.
import * as THREE from 'three';
import {P, G, toon, glow, loft, wing, lathe, cyl, sph, cap, tor} from './lib.js';
import {sunAt, windAt} from './economy.js';

const VC = {main: 0xc63c3c, gra: 0x34343c, gold: 0xe9c46a, dark: 0x1e1e24, metal: 0x707079, glow: 0xff7a2e, cell: 0x2a1626};
const M = () => toon(VC.main), GR = () => toon(VC.gra), AU = () => toon(VC.gold), D = () => toon(VC.dark), ME = () => toon(VC.metal), GL = () => glow(VC.glow);
const TAU = Math.PI * 2, PI = Math.PI, sin = Math.sin, cos = Math.cos;
const pulseMat = c => new THREE.MeshBasicMaterial({color: c, toneMapped: false});
export const shell = c => toon(c, {transparent: true, opacity: .28, depthWrite: false}); // thin energy skin: the core stays visible
const angLerp = (cur, tgt, max) => { const d = ((tgt - cur + PI * 3) % TAU) - PI; return cur + Math.max(-max, Math.min(max, d)); };
const ring = (n, fn, off = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + off; fn(a, sin(a), cos(a), i); } };
const LM = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), V = (x, y, z) => new THREE.Vector3(x, y, z);
// straight beam between two points in the parent's space
export function beam(par, p, q, w, h, mat, n = 3, w2 = w, h2 = h, tt = 0) {
  const len = p.distanceTo(q), m = P(par, loft([{z: 0, w, h, n, tt}, {z: len, w: w2, h: h2, n, tt}], 18), mat);
  m.position.copy(p); m.quaternion.setFromRotationMatrix(LM.lookAt(q, p, UP)); return m;
}
// swept blade that follows a curve in its own [r, y] plane: pts [r, y, width, depth], turned to angle a
export function claw(par, pts, a, mat, seg = 18) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => V(0, p[1], p[0]))), n = 12, pos = [], idx = [], T = V(0, 0, 0), C = V(0, 0, 0);
  for (let i = 0; i <= n; i++) {
    const u = i / n, f = u * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), v = f - k, w = pts[k][2] + (pts[k + 1][2] - pts[k][2]) * v, d = pts[k][3] + (pts[k + 1][3] - pts[k][3]) * v;
    c.getPoint(u, C); c.getTangent(u, T);
    for (let j = 0; j < seg; j++) {
      const q = j / seg * TAU, cq = cos(q), sq = sin(q), x = Math.sign(cq) * Math.abs(cq) ** .7 * w / 2, o = Math.sign(sq) * Math.abs(sq) ** .7 * d / 2;
      pos.push(x, C.y + o * T.z, C.z - o * T.y);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const p = i * seg + j, q = i * seg + (j + 1) % seg; idx.push(p, q, p + seg, q, q + seg, p + seg); }
  const c0 = pos.length / 3; c.getPoint(0, C); pos.push(C.x, C.y, C.z); c.getPoint(1, C); pos.push(C.x, C.y, C.z);
  for (let j = 0; j < seg; j++) { idx.push(c0, (j + 1) % seg, j); idx.push(c0 + 1, n * seg + j, n * seg + (j + 1) % seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return P(par, g, mat, 0, 0, 0, 0, a, 0);
}
// hexagonal pad, gold inlay, orange seam
function pad(g, r, h = .55) {
  P(g, lathe([[0, 0], [r, 0], [r - .2, h * .7], [r - .7, h], [0, h]], 6), GR());
  P(g, lathe([[r - 1.05, h - .05], [r - 1.05, h + .07], [r - .75, h + .07], [r - .75, h - .05]], 6), AU());
  P(g, lathe([[r - .15, h * .25], [r + .04, h * .25], [r + .0, h * .5], [r - .15, h * .5]], 6), GL());
  return h;
}
export function ingots(g, x, y, z, ry, n = 3) {
  const geo = loft([{z: -.55, w: .8, h: .4, n: 5, tt: .35}, {z: .55, w: .8, h: .4, n: 5, tt: .35}], 16), k = G(); k.position.set(x, y, z); k.rotation.y = ry; g.add(k);
  for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) P(k, geo, AU(), (i - (n - r - 1) / 2) * .92, .2 + r * .4, 0);
}
function tracker(yaw, tilt, sp) {
  const st = {az: 0, el: PI / 2, taz: 0, tel: PI / 2, manual: false}; let last = 0;
  const apply = () => { yaw.rotation.y = st.az; tilt.rotation.x = PI / 2 - st.el; };
  return {sunTrack: (az, elev) => { st.manual = true; st.taz = az; st.tel = elev > 0 ? Math.max(.15, elev) : PI / 2 - .1; }, step: t => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (!st.manual) { const s = sunAt((.27 + t * .02) % .5 + .25); st.taz = s.az; st.tel = s.elev > 0 ? Math.max(.15, s.elev) : PI / 2; }
    st.az = angLerp(st.az, st.taz, sp * dt + .002); st.el += (st.tel - st.el) * Math.min(1, dt * 2.4); apply();
  }};
}

// World-borer: six curved talons gripping a molten shaft, a floating drill lance and three gold collars. 12x12
export function apex_extractor() {
  const g = G(), h = pad(g, 6.6, .6), hot = pulseMat(VC.glow);
  P(g, lathe([[0, 0], [5.0, 0], [4.5, 1.2], [3.2, 2.0], [2.5, 2.0], [2.2, 1.2], [0, 1.2]], 6), GR(), 0, h);
  P(g, lathe([[4.75, .5], [4.95, .5], [4.7, 1.0], [4.5, 1.0]], 6), AU(), 0, h);
  P(g, cyl(2.3, 2.3, .16, 30), hot, 0, h + 1.4);
  ring(6, (a, s, c, i) => {
    claw(g, [[5.1, h - .1, 1.3, 1.2], [5.5, h + 2.6, 1.1, 1.1], [4.2, h + 6, .8, .85], [1.9, h + 8.2, .25, .35]], a, i % 2 ? GR() : M());
    if (!(i % 2)) claw(g, [[5.75, h + .8, .3, .3], [6.0, h + 2.7, .3, .3], [4.65, h + 6, .22, .24], [2.9, h + 7.75, .1, .14]], a, AU(), 10);
    P(g, cap(.12, .6, 8), GL(), s * 4.2, h + 1.45, c * 4.2, 0, a, PI / 2);
  }, PI / 6);
  const drill = G(); drill.position.y = h; g.add(drill);
  P(drill, lathe([[0, 1.5], [1.2, 3.2], [1.0, 4.2], [.55, 5.0], [.5, 8.4], [.9, 9.2], [.5, 10.4], [0, 11.6]], 8), ME());
  const flute = loft([{z: 0, w: .16, h: .7, n: 3}, {z: 2.0, w: .1, h: .4, n: 3}], 12); ring(4, (a, s, c) => P(drill, flute, AU(), s * .75, 2.4, c * .75, -1.25, a, 0));
  P(drill, sph(.42, 14, 10), GL(), 0, 11.6);
  const col = [];
  for (let i = 0; i < 3; i++) { const k = G(); k.position.y = h + 4.6 + i * 1.7; g.add(k); col.push(k); const r = 1.9 - i * .3; P(k, tor(r, .2, 6), i === 1 ? M() : AU(), 0, 0, 0, PI / 2); P(k, tor(r - .22, .07, 30), GL(), 0, 0, 0, PI / 2); }
  g.userData = {footprint: [12, 12], anim: t => { drill.rotation.y = t * 3.2; drill.position.y = h + .25 * sin(t * 1.7); col.forEach((k, i) => { k.rotation.y = (i % 2 ? 1 : -1) * t * .9; k.position.y = h + 4.6 + i * 1.7 + .2 * sin(t * 1.6 + i); }); hot.color.setHSL(.06, 1, .52 + .12 * sin(t * 5)); }};
  return g;
}

// Triad transmuter: three crucible bowls round a needle pylon, a plasma ring links them, ingots leave on a belt. 10x10
export function adv_metal_maker() {
  const g = G(), h = pad(g, 5.5, .5), core = pulseMat(VC.glow), balls = [];
  P(g, lathe([[0, 0], [2.0, 0], [1.4, 1.2], [.7, 3.4], [.45, 6.4], [0, 7.6]], 6), M(), 0, h);
  P(g, lathe([[.75, 2.9], [.98, 2.9], [.86, 3.5], [.66, 3.5]], 6), AU(), 0, h); P(g, sph(.32, 12, 10), GL(), 0, h + 7.6);
  const stem = lathe([[0, 0], [1.25, 0], [.8, .8], [.6, 1.6], [0, 1.6]], 6), bowl = lathe([[0, 0], [.7, 0], [1.65, .7], [1.85, 1.5], [1.6, 1.5], [1.4, .85], [0, .5]], 24), lip = tor(1.72, .1, 30), ball = sph(.85, 20, 14);
  ring(3, (a, s, c, i) => {
    const x = s * 3.1, z = c * 3.1;
    P(g, stem, GR(), x, h, z); P(g, bowl, GR(), x, h + 1.5, z); P(g, lip, AU(), x, h + 3.0, z, PI / 2); balls.push(P(g, ball, core, x, h + 3.3, z));
    claw(g, [[4.4, h, .8, .7], [5.2, h + 2.2, .65, .5], [4.6, h + 4.6, .4, .4], [3.5, h + 5.7, .12, .16]], a, M());
    beam(g, V(s * 1.1, h + .6, c * 1.1), V(s * 2.5, h + .6, c * 2.5), .5, .6, D());
  }, PI);
  const halo = G(); halo.position.y = h + 5.5; g.add(halo); P(halo, tor(2.3, .15, 6), AU(), 0, 0, 0, PI / 2); P(halo, tor(2.05, .07, 36), core, 0, 0, 0, PI / 2);
  P(g, loft([{z: 1.2, w: 1.5, h: .5, n: 4}, {z: 5.0, w: 1.5, h: .5, n: 4}], 18), D(), 0, h + .3);
  const ig = loft([{z: -.32, w: .85, h: .34, n: 5, tt: .35}, {z: .32, w: .85, h: .34, n: 5, tt: .35}], 16), belt = []; for (let i = 0; i < 3; i++) belt.push(P(g, ig, i ? AU() : core, 0, h + .72, 2 + i));
  ingots(g, 2.4, h, 3.0, .5, 2);
  g.userData = {footprint: [10, 10], anim: t => {
    balls.forEach((b, i) => { b.scale.setScalar(.85 + .2 * sin(t * 3 + i * 2)); b.position.y = h + 3.4 + .15 * sin(t * 1.8 + i * 2); });
    core.color.setHSL(.07, 1, .55 + .12 * sin(t * 3)); halo.rotation.y = t * .8; halo.position.y = h + 5.5 + .2 * sin(t * 1.3); belt.forEach((b, i) => { b.position.z = 1.9 + ((t * .3 + i / 3) % 1) * 2.8; });
  }};
  return g;
}

// Sunblossom: ten long petals in two layers on a slim gimbal, glowing seed core, tracks the sun quickly. 14x14
export function adv_solar() {
  const g = G(), h = pad(g, 7.4, .5), hot = pulseMat(VC.glow);
  ring(3, (a) => claw(g, [[4.4, h - .1, 1.1, .9], [3.6, h + 1.8, .9, .8], [1.6, h + 3.2, .7, .7], [.3, h + 3.9, .6, .6]], a, GR()));
  ring(3, (a, s, c) => { P(g, lathe([[0, 0], [.9, 0], [.75, 1.3], [.35, 1.9], [0, 2]], 6), M(), s * 4.7, h, c * 4.7); P(g, lathe([[.62, 1.18], [.86, 1.18], [.72, 1.45], [.52, 1.45]], 6), hot, s * 4.7, h, c * 4.7); }, PI / 3);
  const yaw = G(); yaw.position.y = h + 3.5; g.add(yaw);
  P(yaw, lathe([[0, 0], [1.0, 0], [.75, .8], [.45, 2.8], [0, 2.8]], 6), M()); P(yaw, tor(.78, .12, 6), AU(), 0, .85, 0, PI / 2); P(yaw, sph(.75, 18, 12), D(), 0, 2.8);
  const tilt = G(); tilt.position.y = 2.8; yaw.add(tilt);
  P(tilt, lathe([[0, .3], [.9, .4], [1.3, .9], [1.0, 1.2], [0, 1.25]], 10), GR());
  const pet = wing([[-.3, .5], [-1.35, 3.6], [-1.15, 4.9], [0, 6.0], [1.15, 4.9], [1.35, 3.6], [.3, .5]], .16), cell = wing([[-.2, .9], [-1.12, 3.6], [-.95, 4.75], [0, 5.65], [.95, 4.75], [1.12, 3.6], [.2, .9]], .05), vein = loft([{z: .9, w: .07, h: .04}, {z: 5.4, w: .05, h: .04}], 6);
  const inn = wing([[-.25, .3], [-.8, 2.0], [0, 3.3], [.8, 2.0], [.25, .3]], .13), cm = toon(VC.cell);
  for (let i = 0; i < 6; i++) { const p = G(); p.rotation.order = 'YXZ'; p.rotation.set(-.2, i / 6 * TAU, 0); p.position.y = .75; tilt.add(p); P(p, pet, M()); P(p, cell, cm, 0, .1, 0, 0, 0, 0, false); P(p, vein, GL(), 0, .15, 0, 0, 0, 0, false); }
  for (let i = 0; i < 6; i++) { const p = G(); p.rotation.order = 'YXZ'; p.rotation.set(-.5, (i + .5) / 6 * TAU, 0); p.position.y = 1.0; tilt.add(p); P(p, inn, AU()); }
  P(tilt, sph(.72, 18, 12), hot, 0, 1.35);
  const tr = tracker(yaw, tilt, .95);
  g.userData = {footprint: [14, 14], yaw, tilt, sunTrack: tr.sunTrack, anim: t => { tr.step(t); hot.color.setHSL(.07, 1, .55 + .1 * sin(t * 2.6)); }};
  return g;
}

// Stormcrown: a tall blade mast carrying three ducted rotors in a triangle; the whole head turns upwind. 10x10
export function adv_wind_turbine() {
  const g = G(), h = pad(g, 5, .5), top = h + 14.5;
  ring(3, (a, s, c, i) => { claw(g, [[4.0, h - .1, 1.3, .9], [2.6, h + 3.4, .9, .7], [1.0, h + 9, .6, .5], [.25, top, .45, .4]], a, i ? GR() : M()); P(g, sph(.42, 14, 10), AU(), s * 4.05, h + .1, c * 4.05); }, PI / 3);
  for (const [y, r] of [[3.9, 2.45], [8.1, 1.3]]) P(g, tor(r, .13, 6), AU(), 0, h + y, 0, PI / 2);
  P(g, lathe([[0, 0], [.95, 0], [.7, .9], [0, 1]], 6), GR(), 0, top - .4);
  const yaw = G(); yaw.position.y = top + 3.2; g.add(yaw);
  P(yaw, cyl(.32, .4, 3.4, 12), D(), 0, -1.6); P(yaw, loft([{z: -2.4, w: .3, h: .3, y: .1}, {z: -1.5, w: 1.2, h: 1.1, n: 3, tt: .3}, {z: .7, w: 1.4, h: 1.3, n: 3, tt: .3}, {z: 1.3, w: .5, h: .5}], 22), M());
  P(yaw, wing([[.4, -.9], [2.6, -2.9], [2.6, -3.5], [.3, -2.3]], .16).rotateZ(PI / 2), GR());
  const duct = lathe([[2.2, -.6], [2.45, -.45], [2.5, .25], [2.32, .6], [2.14, .5], [2.12, -.5]], 36), lit = tor(2.33, .06, 40), pod = loft([{z: -1.1, w: .2, h: .2}, {z: -.5, w: .8, h: .8}, {z: .35, w: .7, h: .7}], 18), spin = lathe([[0, 0], [.36, 0], [.28, .4], [0, .7]], 14), bl = wing([[-.14, .25], [-.4, 1.1], [-.3, 2.02], [.24, 2.02], [.32, 1.0], [.14, .25]], .09), strut = cyl(.08, .08, 2.0, 6), rotors = [];
  ring(3, (a, s, c, i) => {
    const x = s * 2.95, y = c * 2.95;
    P(yaw, duct, i ? GR() : M(), x, y, .4, PI / 2); P(yaw, lit, GL(), x, y, 1.0); P(yaw, pod, GR(), x, y, .4); beam(yaw, V(s * .3, c * .3, 0), V(s * .85, c * .85, .1), .8, .5, AU());
    ring(3, (b, bs, bc) => P(yaw, strut, D(), x + bs * 1.25, y + bc * 1.25, .05, 0, 0, -b), a);
    const rt = G(); rt.position.set(x, y, .75); yaw.add(rt); rotors.push(rt); P(rt, spin, AU(), 0, 0, 0, PI / 2);
    for (let k = 0; k < 4; k++) { const b = P(rt, bl, k % 2 ? M() : AU(), 0, 0, .05); b.rotation.order = 'ZYX'; b.rotation.set(PI / 2, .45, k / 4 * TAU); }
  });
  const st = {yaw: 0, tgt: 0, str: .6, spin: 0, manual: false}; let last = 0;
  g.userData = {footprint: [10, 10], yaw, setWind: (dir, strength) => { st.manual = true; st.tgt = dir + PI; st.str = strength; }, anim: t => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (!st.manual) { const w = windAt(t * 6, {dir: 0, strength: .7}); st.tgt = w.dir * 2 + PI; st.str = w.strength; }
    st.yaw = angLerp(st.yaw, st.tgt, .27 * dt); yaw.rotation.y = st.yaw; st.spin += dt * (st.str > 1.15 ? 0 : .6 + st.str * 6); rotors.forEach((r, i) => { r.rotation.z = (i % 2 ? -1 : 1) * st.spin; });
  }};
  return g;
}

// Captive sun: six great talons cradle a small star, tilted orbit rings, floating shard pylons, molten channels. 28x28
export function apex_reactor() {
  const g = G(), h = pad(g, 15, .9), core = pulseMat(VC.glow), cy = h + 11.5;
  P(g, lathe([[0, 0], [11.4, 0], [10.6, 1.8], [8.2, 2.9], [6.4, 2.9], [5.8, 1.8], [0, 1.8]], 6), GR(), 0, h);
  P(g, lathe([[10.95, .7], [11.25, .7], [10.85, 1.5], [10.5, 1.5]], 6), AU(), 0, h);
  P(g, cyl(5.9, 5.9, .2, 48), core, 0, h + 2.0);
  P(g, lathe([[0, 0], [3.6, 0], [2.4, 1.3], [1.4, 4.6], [.7, 5.4], [0, 5.5]], 8), M(), 0, h + 1.8); P(g, tor(1.75, .18, 8), AU(), 0, h + 5, 0, PI / 2);
  ring(6, (a, s, c, i) => {
    claw(g, [[10.2, h - .2, 2.4, 2.2], [12.0, h + 5, 2.1, 2.0], [10.4, h + 12.5, 1.5, 1.6], [5.4, h + 19.2, .4, .6]], a, i % 2 ? GR() : M());
    if (!(i % 2)) claw(g, [[11.75, h + 2.2, .5, .4], [12.75, h + 5.4, .5, .4], [11.15, h + 12.6, .36, .34], [7.0, h + 18.6, .12, .16]], a, AU(), 10);
    claw(g, [[9.4, h + 2.7, .3, .3], [10.95, h + 5.6, .3, .3], [9.55, h + 12, .25, .25], [6.6, h + 16.9, .1, .12]], a, GL(), 8);
  }, PI / 6);
  const star = P(g, sph(3.7, 32, 22), core, 0, cy); P(g, sph(4.3, 10, 7), shell(0xffc79a), 0, cy);
  const rings = [];
  for (const [r, th, m] of [[7.4, .36, AU()], [6.3, .3, GR()], [5.2, .26, M()]]) { const k = G(); k.position.y = cy; g.add(k); rings.push(k); P(k, tor(r, th, 8), m, 0, 0, 0, PI / 2); P(k, tor(r * .985, th * .4, 52), GL(), 0, th * .9, 0, PI / 2); }
  rings[0].rotation.set(.3, 0, .1); rings[1].rotation.set(1.2, 0, .5); rings[2].rotation.set(-.8, .4, .9);
  const shard = lathe([[0, -2.6], [.95, -1.2], [.8, 1.5], [0, 3.4]], 6), belt = tor(1.0, .1, 24), sock = lathe([[0, 0], [1.5, 0], [1.2, .7], [.7, 1.0], [0, 1.0]], 6), py = [];
  ring(6, (a, s, c) => { P(g, sock, GR(), s * 12.7, h, c * 12.7); P(g, cyl(.55, .55, .12, 18), core, s * 12.7, h + 1.05, c * 12.7); const k = G(); k.position.set(s * 12.7, h + 4.6, c * 12.7); g.add(k); py.push(k); P(k, shard, M()); P(k, belt, GL(), 0, -.4, 0, PI / 2); });
  g.userData = {footprint: [28, 28], anim: t => {
    rings[0].rotation.set(.3 + .2 * sin(t * .4), t * .4, .1); rings[1].rotation.set(1.2 + t * .5, 0, .5); rings[2].rotation.set(-.8, .4 - t * .7, .9 + t * .4);
    py.forEach((p, i) => { p.position.y = h + 4.6 + .45 * sin(t * 1.2 + i * 1.6); p.rotation.y = t * .5; });
    const k = .5 + .5 * sin(t * 2); star.scale.setScalar(.93 + .1 * k); core.color.setHSL(.07, 1, .53 + .13 * k);
  }};
  return g;
}

// Prism cage: a great energy crystal and four satellites floating between six swept prongs. 12x12
export function adv_energy_storage() {
  const g = G(), h = pad(g, 6.6, .55), cm = pulseMat(VC.glow);
  P(g, lathe([[0, 0], [4.6, 0], [3.9, 1.1], [2.4, 1.7], [0, 1.7]], 6), GR(), 0, h); P(g, lathe([[4.3, .45], [4.52, .45], [4.2, .95], [4.0, .95]], 6), AU(), 0, h);
  ring(6, (a, s, c, i) => claw(g, [[4.3, h, 1.0, .9], [4.9, h + 2.8, .8, .7], [4.0, h + 6.2, .55, .55], [2.2, h + 8.4, .14, .2]], a, i % 2 ? GR() : M()), PI / 6);
  const big = G(); big.position.y = h + 5.4; g.add(big);
  P(big, lathe([[0, -3.3], [1.45, -1.1], [1.45, 1.1], [0, 3.3]], 6), cm); P(big, lathe([[0, -3.5], [1.6, -1.12], [1.6, 1.12], [0, 3.5]], 6), shell(0xffb27a));
  const sat = lathe([[0, -1.1], [.45, -.3], [.45, .3], [0, 1.1]], 6), orb = G(); orb.position.y = h + 4.6; g.add(orb); ring(4, (a, s, c) => P(orb, sat, cm, s * 2.7, 0, c * 2.7));
  P(orb, tor(2.7, .1, 6), AU(), 0, -.05, 0, PI / 2);
  const rr = []; for (let i = 0; i < 3; i++) rr.push(P(g, tor(2.1, .13, 6), AU(), 0, h + 3 + i * 1.6, 0, PI / 2));
  g.userData = {footprint: [12, 12], anim: t => {
    big.rotation.y = t * .5; big.position.y = h + 5.4 + .2 * sin(t * 1.3); orb.rotation.y = -t * .9; cm.color.setHSL(.07, 1, .52 + .14 * sin(t * 3));
    rr.forEach((r, i) => { const k = (t * .3 + i / 3) % 1; r.position.y = h + 2.6 + k * 5; r.scale.setScalar(1.05 - Math.abs(k - .5) * .6); });
  }};
  return g;
}

// Obsidian hoard: stepped hexagonal strongbox with armoured blades, a floating hatch and gold bars on show. 12x12
export function adv_metal_storage() {
  const g = G(), h = pad(g, 6.6, .55), hot = pulseMat(VC.glow);
  P(g, lathe([[0, 0], [5.0, 0], [5.1, .4], [4.5, 2.9], [0, 2.9]], 6), GR(), 0, h); P(g, lathe([[0, 0], [4.1, 0], [3.5, 2.2], [2.4, 2.8], [2.0, 2.8], [2.0, 2.2], [0, 2.2]], 6), M(), 0, h + 2.8);
  P(g, lathe([[4.75, .9], [5.05, .9], [4.88, 1.6], [4.6, 1.6]], 6), AU(), 0, h); P(g, lathe([[3.75, 3.6], [4.02, 3.6], [3.84, 4.2], [3.6, 4.2]], 6), AU(), 0, h);
  ring(6, (a, s, c, i) => { claw(g, [[5.4, h - .1, .7, .8], [5.35, h + 2.2, .6, .7], [4.4, h + 4.6, .45, .5], [3.2, h + 6.2, .12, .18]], a, i % 2 ? GR() : M()); });
  ring(6, (a, s, c) => P(g, cap(.11, .8, 8), GL(), s * 4.22, h + 2.1, c * 4.22, 0, a, PI / 2), PI / 6);
  // bars glowing in the open top, hatch hovering over them
  P(g, cyl(1.8, 1.8, .1, 6), hot, 0, h + 5.05); const bar = loft([{z: -.6, w: .55, h: .36, n: 5, tt: .35}, {z: .6, w: .55, h: .36, n: 5, tt: .35}], 14); for (let i = -1; i <= 1; i++) P(g, bar, AU(), i * .66, h + 5.28, 0);
  const hatch = G(); hatch.position.y = h + 6.6; g.add(hatch); P(hatch, lathe([[0, 0], [2.0, 0], [2.3, .3], [1.5, .9], [0, 1.1]], 6), M()); P(hatch, lathe([[1.9, .12], [2.36, .2], [2.3, .42], [1.9, .42]], 6), AU()); P(hatch, tor(.7, .08, 6), GL(), 0, 1.05, 0, PI / 2);
  g.userData = {footprint: [12, 12], anim: t => { hatch.position.y = h + 6.6 + .3 * sin(t * .9); hatch.rotation.y = t * .3; hot.color.setHSL(.07, 1, .52 + .1 * sin(t * 2.5)); }};
  return g;
}
