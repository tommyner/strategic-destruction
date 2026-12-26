// Vex Collective advanced economy buildings (tier 2-4). Owned by the economy agent.
// Sleek, swept blades and floating parts; crimson + graphite, gold trim, orange glow.
import * as THREE from 'three';
import {P, G, toon, glow, loft, wing, lathe, cyl, sph, tor} from './lib.js';
import {sunAt, windAt} from './economy.js';
export {apex_extractor, adv_solar, apex_reactor, adv_energy_storage, adv_metal_storage} from './vx_eco.js';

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
export function tracker(yaw, tilt, sp) {
  const st = {az: 0, el: PI / 2, taz: 0, tel: PI / 2, manual: false}; let last = 0;
  const apply = () => { yaw.rotation.y = st.az; tilt.rotation.x = PI / 2 - st.el; };
  return {sunTrack: (az, elev) => { st.manual = true; st.taz = az; st.tel = elev > 0 ? Math.max(.15, elev) : PI / 2 - .1; }, step: t => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t;
    if (!st.manual) { const s = sunAt((.27 + t * .02) % .5 + .25); st.taz = s.az; st.tel = s.elev > 0 ? Math.max(.15, s.elev) : PI / 2; }
    st.az = angLerp(st.az, st.taz, sp * dt + .002); st.el += (st.tel - st.el) * Math.min(1, dt * 2.4); apply();
  }};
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
  const halo = G(); halo.position.y = h + 5.5; g.add(halo); P(halo, tor(2.3, .15, 6), AU(), 0, 0, 0, PI / 2); P(halo, tor(2.05, .07, 36), core, 0, 0, 0, PI / 2); for (let i = 0; i < 3; i++) P(halo, cyl(.08, .08, 4.5, 6), GR(), 0, 0, 0, 0, i * PI / 3, PI / 2);
  P(g, loft([{z: 1.2, w: 1.5, h: .5, n: 4}, {z: 5.0, w: 1.5, h: .5, n: 4}], 18), D(), 0, h + .3);
  const ig = loft([{z: -.32, w: .85, h: .34, n: 5, tt: .35}, {z: .32, w: .85, h: .34, n: 5, tt: .35}], 16), belt = []; for (let i = 0; i < 3; i++) belt.push(P(g, ig, i ? AU() : core, 0, h + .72, 2 + i));
  ingots(g, 2.4, h, 3.0, .5, 2);
  g.userData = {footprint: [10, 10], anim: t => {
    balls.forEach((b, i) => { b.scale.setScalar(.85 + .2 * sin(t * 3 + i * 2)); b.position.y = h + 3.4 + .15 * sin(t * 1.8 + i * 2); });
    core.color.setHSL(.07, 1, .55 + .12 * sin(t * 3)); halo.rotation.y = t * .8; halo.position.y = h + 5.5 + .2 * sin(t * 1.3); belt.forEach((b, i) => { b.position.z = 1.9 + ((t * .3 + i / 3) % 1) * 2.8; });
  }};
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
    const x = s * 2.42, y = c * 2.42; // the outermost point stays inside the 10 m plot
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

