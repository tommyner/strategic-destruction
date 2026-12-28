// Third look at single units that were too plain, too old-fashioned or too much like their counterpart on the other side.
import * as THREE from 'three';
import {Kit, sub, mir, mzl, G, loft, sph, prism, side, plan, bx, slab, bar, turn, turnZ, tubeX, tubeZ, ringZ, dome, sym, spin} from './art_kit.js';
import {bay, aBomb, pylon, flyBob, fanGeo, V3, mz} from './air_a.js';
import {P, glow, toon, tor, cyl} from './lib.js';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
const A = {}, V = {};
// solid with flat facets: stations {z, p: [[x, y], ...]} from tail to nose, half outline from the top middle round to the bottom middle, mirrored
export function facet(st) {
  const ring = st.map(({z, p}) => [...p, ...p.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z])), n = ring[0].length, pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let r = 0; r + 1 < ring.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = ring[r][i], b = ring[r][j], c = ring[r + 1][j], d = ring[r + 1][i]; tri(a, c, b); tri(a, d, c); }
  for (const [R, f] of [[ring[0], 0], [ring[ring.length - 1], 1]]) for (let i = 1; i + 1 < n; i++) f ? tri(R[0], R[i + 1], R[i]) : tri(R[0], R[i], R[i + 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const pair = (k, c, pts, h, y, dih = 0, x0 = 0, b = .08) => mir(s => { const g = plan(pts, h, b); g.rotateZ(dih); if (s < 0) { g.scale(-1, 1, 1); const p = g.attributes.position.array, n = g.attributes.normal.array; for (const a of [p, n]) for (let i = 0; i < a.length; i += 9) for (let q = 0; q < 3; q++) { const t = a[i + 3 + q]; a[i + 3 + q] = a[i + 6 + q]; a[i + 6 + q] = t; } } k[c](g, s * x0, y, 0); });
const flame = L => t => { const f = 1 + Math.sin(t * 31) * .06 + Math.sin(t * 47) * .04; for (const o of L) o.scale.set(1, 1, f); };

// ---------- Argan heavy bomber: a broad swept-wing carrier with engine blocks in the wing roots ----------
A.heavy_bomber = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a');
  const H = (z, w, t, c, m, y = 0) => ({z, p: [[0, t + y], [w * .42, t + y], [w, c + y], [w * .8, m + y], [0, m + y]]});
  k.l(facet([H(-15.5, .7, 1.3, .8, .4, .3), H(-10, 2.3, 2.1, .5, -1.1), H(-3, 3.0, 2.5, .3, -1.75), H(6, 3.0, 2.5, .2, -1.75), H(10.5, 2.5, 2.1, 0, -1.5), H(14.2, 1.5, 1.05, -.3, -1.1), H(17, .35, -.1, -.35, -.6)]));
  // chine, main wing, tailplane; the wing is one deep arrow with a kinked trailing edge
  pair(k, 'm', [[1.6, 12.6], [3.4, 6.2], [17.2, -6.2], [17.8, -9.0], [16.4, -9.2], [9.4, -5.6], [5.4, -7.6], [1.6, -7.2]], .62, -.35, .035);
  pair(k, 'm2', [[4.6, 3.6], [15.6, -6.2], [9.4, -4.5], [5.4, -5.9]], .1, .3, .035, 0, .03);
  pair(k, 'l', [[3.4, 6.35], [17.2, -6.05], [17.35, -6.9], [3.7, 5.0]], .12, .28, .035, 0, .03);
  pair(k, 'd', [[9.6, -4.75], [16.2, -7.9], [16.2, -8.9], [9.5, -5.45]], .12, .28, .035, 0, .03); pair(k, 'd', [[6.0, -6.3], [9.0, -4.85], [9.0, -5.5], [6.0, -7.1]], .12, .28, .035, 0, .03);
  pair(k, 'm', [[.6, -11.4], [6.2, -14.6], [6.2, -16.2], [.6, -15.0]], .34, .55); pair(k, 'l', [[4.7, -13.5], [6.35, -14.5], [6.35, -16.3], [4.7, -15.95]], .4, .53);
  mir(s => {
    // twin fins, leaning out
    const fin = side([[-10.6, 0], [-14.2, 4.6], [-16.3, 4.6], [-15.2, 0]], .34, .08).rotateZ(-s * .42); k.m(fin, s * 1.9, 1.0, 0); const tip = side([[-13.4, 3.6], [-14.3, 4.75], [-16.4, 4.75], [-16.1, 3.6]], .42, .08).rotateZ(-s * .42); k.l(tip, s * 1.9, 1.0, 0);
    // engine block in the wing root: wedge intake, two square nozzles, cooling slats
    k.m(side([[3.6, -1.9], [5.0, .5], [3.8, 1.35], [-6.4, 1.35], [-8.6, .7], [-8.6, -1.3], [-6.2, -1.9]], 3.5, .18), s * 4.9, 0, 0); k.d(side([[3.7, -1.5], [4.7, .35], [3.9, .95], [3.0, .95], [3.0, -1.5]], 2.9, .05), s * 4.9, 0, .22); k.l(side([[3.35, 1.3], [3.9, 1.3], [5.15, .5], [4.8, .3]], 3.7, .05), s * 4.9, .05, 0); k.l(bx(.28, 1.9, .5, .05), s * 4.9, -.4, 3.95);
    k.d(slab(2.5, 5.6, .16, .4), s * 4.9, 1.3, -2.2); for (let i = 0; i < 5; i++) k.me(bx(2.1, .14, .3, .04), s * 4.9, 1.5, -.4 - i * .85);
    for (const x of [-.86, .86]) { k.d(bx(1.5, 1.45, 1.2, .16), s * 4.9 + x, -.25, -8.9); }
    k.l(side([[2.0, 1.35], [-5.8, 1.35], [-5.2, 1.65], [1.2, 1.65]], .2, .04), s * 6.35, 0, 0);
    // second pair of engines, in slim pods under the outer wing
    k.l(loft([{z: -6.4, w: 1.1, h: 1.1, n: 4}, {z: -4.6, w: 1.75, h: 1.7, n: 4}, {z: -.4, w: 1.8, h: 1.75, n: 4}, {z: .9, w: 1.6, h: 1.5, n: 4}], 16), s * 9.9, -1.0, -1.4); k.d(loft([{z: .7, w: 1.3, h: 1.2, n: 4}, {z: .98, w: 1.3, h: 1.2, n: 4}], 16), s * 9.9, -1.0, -1.4); k.d(bx(.3, .9, 4, .08), s * 9.9, -.3, -3.0);
    pylon(b, s * 7.6, -.75, .4, -.4, .4, toon(0x2c3340)); aBomb(b, s * 7.6, -2.0, -2.0, 1.35);
    k.g(bx(.12, .16, 5.4, .03), s * 2.92, .52, 2.4); k.d(slab(1.0, 3.2, .1, .25), s * 1.5, 1.85, -6.4); P(b, sph(.17, 10, 8), glow(s > 0 ? 0x55ff77 : 0xff4a4a), s * 17.6, .55, -7.6);
  });
  // spine, deck armour, flight deck windows, nose sensor
  k.m(facet([{z: -9.6, p: [[0, 2.3], [.5, 2.3], [.8, 1.9], [0, 1.9]]}, {z: -7, p: [[0, 3.05], [.75, 3.05], [1.3, 2.2], [0, 2.2]]}, {z: 5.2, p: [[0, 3.05], [.75, 3.05], [1.3, 2.3], [0, 2.3]]}, {z: 8.6, p: [[0, 2.4], [.4, 2.4], [.9, 2.1], [0, 2.1]]}])); k.d(slab(.9, 8, .12, .2), 0, 3.0, -1.6); for (let i = 0; i < 4; i++) k.g(bx(.5, .1, .5, .03), 0, 3.13, -4.6 + i * 2);
  k.gs(facet([{z: 9.3, p: [[0, 2.42], [1.0, 2.42], [1.75, 1.75], [0, 1.6]]}, {z: 10.6, p: [[0, 2.5], [.95, 2.5], [1.8, 1.5], [0, 1.3]]}, {z: 13.2, p: [[0, 1.35], [.6, 1.3], [1.35, .55], [0, .5]]}])); k.d(bx(.14, .3, 3.6, .04), 0, 2.1, 11.4, .34); for (const [z, w] of [[8.9, 2.62], [3.2, 3.06], [-3.0, 3.06], [-8.6, 2.6]]) k.d(facet([{z: z - .07, p: [[0, 2.5 - (z > 8 ? .22 : z < -8 ? .25 : 0)], [w * .43, 2.52 - (z > 8 ? .22 : z < -8 ? .25 : 0)], [w, .3], [w * .82, -1.74 + (z < -8 ? .5 : 0)], [0, -1.74 + (z < -8 ? .5 : 0)]]}, {z: z + .07, p: [[0, 2.5 - (z > 8 ? .24 : z < -8 ? .22 : 0)], [w * .43, 2.52 - (z > 8 ? .24 : z < -8 ? .22 : 0)], [w, .3], [w * .82, -1.74 + (z < -8 ? .5 : 0)], [0, -1.74 + (z < -8 ? .5 : 0)]]}]));
  k.d(turnZ([[0, 0], [.62, 0], [.5, .5], [0, .7]], 10), 0, -.85, 14.9); k.g(sph(.24, 10, 8), 0, -.88, 15.55); k.end();
  const hot = []; mir(s => { for (const x of [-.86, .86]) hot.push(P(b, bx(1.15, 1.05, .3, .1), glow(0x7fe6ff), s * 4.9 + x, -.25, -9.5)); hot.push(P(b, turnZ([[0, 0], [.42, 0], [.3, .3], [0, .3]], 12).rotateY(Math.PI), glow(0x7fe6ff), s * 9.9, -1.0, -7.75)); });
  const bombBay = bay(b, -1.7, -7.6, 5.4, 1.1, .9, toon(0x2c3340), toon(0xd8dee6), toon(0x4f7fc4)); for (const z of [-6.0, -2.8, .4, 3.6]) mir(s => aBomb(b, s * .55, -2.05, z, .93));
  const turs = [[7.2, 2.35, 0, 1], [-11.6, 1.95, Math.PI, 1], [9.4, -1.6, Math.PI, 1]].map(([z, y, ry]) => { const low = y < 0, t = sub(b, 'a', 0, y, z, q => { q.d(turn([[0, 0], [.95, 0], [.9, .2], [0, .2]], 14)); q.m(facet([{z: -.8, p: [[0, .75], [.4, .75], [.7, .2], [0, .2]]}, {z: .1, p: [[0, 1.0], [.45, 1.0], [.85, .2], [0, .2]]}, {z: .9, p: [[0, .5], [.35, .5], [.6, .2], [0, .2]]}])); mir(s => { q.d(bx(.26, .26, 1, .05), s * .32, .45, .7); q.me(tubeZ(.09, 1.7, 8), s * .32, .45, 1.6); }); }); t.rotation.set(0, ry, low ? Math.PI : 0, 'YXZ'); return t; });
  const m = turs.flatMap(t => [mz(t, -.32, .45, 2.5), mz(t, .32, .45, 2.5)]), burn = flame(hot);
  g.userData = {muzzle: m[1], muzzles: m, bombBay, turrets: turs, anim: t => { flyBob(b, t, .45); burn(t); turs[0].rotation.y = Math.sin(t * .5) * .8; turs[1].rotation.y = Math.PI + Math.sin(t * .6) * .5; }}; return g;
};

// ---------- Argan stealth bomber: flat facets, stepped back, butterfly tail. (The Cavex one is a smooth kite) ----------
A.stealth_bomber = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a'), S = (z, tx, ty, cx, cy, by) => ({z, p: [[0, ty], [tx, ty], [cx, cy], [cx * .55, by], [0, by]]});
  k.sub(facet([S(-8.4, 1.2, .55, 3.2, .1, -.25), S(-5.6, 1.7, 1.25, 4.6, .05, -.7), S(-.4, 1.35, 2.35, 4.4, 0, -1.05), S(2.6, .8, 2.6, 3.6, 0, -1.05), S(5.6, .55, 1.65, 2.35, 0, -.85), S(11.4, .05, .12, .12, 0, -.12)]));
  // straight, narrow, strongly swept wings, sawtooth trailing edge between them
  pair(k, 'sub', [[2.2, 5.4], [4.3, 1.4], [14.2, -7.6], [13.4, -9.4], [11.9, -9.0], [5.0, -3.4], [3.0, -6.2]], .42, -.28, .02);
  pair(k, 'm', [[4.4, 1.55], [14.1, -7.4], [13.9, -8.1], [4.5, .55]], .1, .14, .02, 0, .03); pair(k, 'm2', [[5.2, -.6], [10.6, -5.6], [9.6, -5.9], [5.2, -2.6]], .08, .15, .02, 0, .03); pair(k, 'd', [[6.0, -3.7], [11.9, -8.3], [11.9, -8.9], [5.8, -4.0]], .1, .14, .02, 0, .03);
  k.sub(plan([[-3.2, -7.6], [-2.2, -9.8], [-1.1, -8.4], [0, -10.2], [1.1, -8.4], [2.2, -9.8], [3.2, -7.6]], .3, .05), 0, -.12, 0);
  mir(s => {
    const w = [[-5.4, 0], [-9.6, 3.4], [-11.0, 3.4], [-8.6, 0]]; k.sub(side(w, .24, .06).rotateZ(-s * .74), s * 1.5, .55, 0); k.m(side([[-8.7, 2.7], [-9.65, 3.5], [-11.1, 3.5], [-10.5, 2.7]], .3, .06).rotateZ(-s * .74), s * 1.5, .55, 0);
    // gridded intakes on the shoulders, slot exhausts far back on the top
    k.d(facet([{z: -.2, p: [[0, 1.62], [.6, 1.42], [.75, .85], [0, .9]]}, {z: 2.0, p: [[0, 1.5], [.55, 1.32], [.7, .75], [0, .8]]}]), s * 2.35, .12, 0); for (let i = 0; i < 4; i++) k.me(bx(1.2, .06, .08, .02), s * 2.4, 1.62 - i * .02, .15 + i * .5, 0, 0, -s * .33);
    k.m2(facet([{z: -4.8, p: [[0, .2], [.6, .16], [.8, 0], [0, 0]]}, {z: -1.0, p: [[0, .22], [.5, .18], [.72, 0], [0, 0]]}]).rotateZ(-s * .37), s * 2.65, 1.12, 0);
    k.g(bx(.09, .09, 2.6, .02), s * 1.5, 1.98, 1.6, .06, -s * .2); P(b, sph(.14, 10, 8), glow(s > 0 ? 0x55ff77 : 0xff4a4a), s * 13.7, .1, -8.4);
  });
  // faceted cabin with framed panes, plate joints
  k.gs(facet([{z: 1.9, p: [[0, 2.85], [.62, 2.72], [1.25, 1.9], [0, 1.8]]}, {z: 3.0, p: [[0, 2.8], [.6, 2.66], [1.25, 1.7], [0, 1.6]]}, {z: 5.3, p: [[0, 1.78], [.3, 1.75], [.8, 1.2], [0, 1.1]]}])); k.sub(bx(.12, .2, 2.7, .03), 0, 2.36, 4.1, .43); k.sub(facet([{z: 2.9, p: [[0, 2.88], [.63, 2.74], [1.32, 1.7], [0, 1.6]]}, {z: 3.1, p: [[0, 2.83], [.62, 2.69], [1.32, 1.64], [0, 1.5]]}]));
  k.d(facet([{z: -3.6, p: [[0, 1.95], [.9, 1.95], [1.2, 1.5], [0, 1.5]]}, {z: -.9, p: [[0, 2.42], [.8, 2.42], [1.2, 1.9], [0, 1.9]]}])); k.l(slab(.5, 2.2, .1, .15), 0, 2.38, -2.0, .17); k.end();
  const hot = [-1, 1].map(s => P(b, bx(1.7, .16, .22, .05), glow(0x7fe6ff), s * 2.1, .42, -7.5));
  const bombBay = bay(b, -1.05, -4.4, 4.0, 1.15, .85, toon(0x2c3340), toon(0x35496b), toon(0x4f7fc4)); mir(s => { aBomb(b, s * .52, -1.5, 1.9, .95); aBomb(b, s * .52, -1.45, -.9, .7); aBomb(b, s * .52, -1.45, -3.2, .62); });
  g.userData = {muzzle: bombBay, muzzles: [mz(b, -.52, -2.0, 1), mz(b, .52, -2.0, 1)], bombBay, anim: t => { flyBob(b, t, .45); flame(hot)(t); }}; return g;
};

// ---------- Argan advanced builder: a flying crane. One great double rotor, open yellow frame, slung work module ----------
A.adv_builder_plane = () => {
  const g = G(), b = G(); g.add(b); const k = new Kit(b, 'a'), R = {t: 2.55, m: -.2};
  // cabin: glazed box with a brow and lamps
  k.l(facet([{z: 3.2, p: [[0, 2.1], [1.2, 2.1], [1.75, 1.2], [1.6, -1.3], [0, -1.3]]}, {z: 5.6, p: [[0, 2.1], [1.2, 2.1], [1.75, 1.1], [1.6, -1.3], [0, -1.3]]}, {z: 7.2, p: [[0, .95], [1.0, .9], [1.45, .2], [1.3, -1.15], [0, -1.15]]}, {z: 7.9, p: [[0, -.1], [.8, -.1], [1.1, -.4], [.9, -1.0], [0, -1.0]]}]));
  k.gs(facet([{z: 5.3, p: [[0, 2.0], [1.05, 2.0], [1.82, 1.0], [1.72, -.1], [0, -.1]]}, {z: 5.7, p: [[0, 2.14], [1.1, 2.12], [1.8, 1.0], [1.7, -.1], [0, -.1]]}, {z: 7.35, p: [[0, 1.0], [.95, .95], [1.45, .25], [1.4, -.2], [0, -.2]]}])); k.m(slab(3.0, 2.2, .3, .4), 0, 2.05, 4.3); mir(s => { k.d(bx(.12, 1.5, .14, .03), s * 1.05, 1.0, 6.6, .75); k.g(bx(.5, .25, .15, .05), s * .8, -.6, 7.75); });
  // open spine: four longerons with cross braces, engine house, tail boom and ringed tail rotor
  mir(s => { for (const y of [1.55, .15]) k.hz(bar([s * .85, y, 3.4], [s * .7, y, -5.4], .26)); for (let i = 0; i < 4; i++) { const z = 2.6 - i * 2.1; k.me(bar([s * .84, 1.5, z], [s * .8, .2, z - 1.05], .16)); k.me(bar([s * .8, .2, z - 1.05], [s * .78, 1.5, z - 2.1], .16)); } }); for (const z of [3.0, .9, -1.2, -3.3, -5.3]) for (const y of [1.55, .15]) k.d(bx(1.8, .2, .24, .05), 0, y, z);
  k.m(side([[2.2, 1.6], [-3.4, 1.6], [-3.9, 2.3], [-2.4, 3.1], [1.2, 3.1], [2.4, 2.4]], 2.5, .2)); k.d(side([[1.9, 1.95], [2.55, 2.35], [1.5, 2.85], [1.2, 2.5]], 1.9, .05)); mir(s => { k.d(tubeZ(.38, 1.5, 12), s * .75, 2.5, -4.0); k.g(tubeZ(.24, .1, 10), s * .75, 2.5, -4.76); k.l(slab(.5, 3.4, .12, .15), s * .85, 3.05, -.7); k.d(bx(.08, .7, 1.6, .03), s * 1.27, 2.35, -.9); });
  k.m(loft([{z: -11.4, w: .5, h: .6, y: 1.5, n: 4}, {z: -9, w: .8, h: .9, y: 1.2, n: 4}, {z: -5.2, w: 1.7, h: 1.6, y: .85, n: 4}], 16)); for (const z of [-6.6, -7.2]) k.hz(loft([{z: z - .16, w: 1.52 + (z + 6.6) * .23, h: 1.46 + (z + 6.6) * .2, y: 1.0 - (z + 6.6) * .09, n: 4}, {z: z + .16, w: 1.6 + (z + 6.6) * .23, h: 1.54 + (z + 6.6) * .2, y: .97 - (z + 6.6) * .09, n: 4}], 16));
  k.l(side([[-10.4, 1.8], [-12.2, 4.4], [-13.3, 4.4], [-12.4, .6], [-11.4, .4]], .3, .08)); k.hz(side([[-11.6, 3.55], [-12.25, 4.5], [-13.4, 4.5], [-13.1, 3.55]], .36, .08)); k.l(bx(5.2, .2, 1.1, .06), 0, 1.5, -10.4); mir(s => k.m(bx(.18, 1.4, 1.3, .06), s * 2.6, 1.6, -10.5));
  // work module under the frame: container with striped ends, fabricator window, claws that hold it
  k.l(bx(3.0, 2.1, 6.0, .22), 0, -1.35, -1.6); k.m(bx(3.12, .5, 6.12, .1), 0, -.55, -1.6); mir(s => { for (const z of [.9, -4.1]) { k.hz(bx(3.16, 2.16, .5, .1), 0, -1.36, z); } k.g(bx(.08, .5, 2.6, .02), s * 1.53, -1.6, -1.6); for (let i = 0; i < 5; i++) k.d(bx(.1, 1.0, .16, .03), s * 1.52, -1.5, -3.3 + i * .0 + (i < 2 ? i * .5 : 2.4 + (i - 2) * .5)); for (const z of [1.7, -4.9]) { k.d(bar([s * .8, .2, z], [s * 1.8, -.3, z], .26)); k.d(bar([s * 1.8, -.3, z], [s * 2.1, -3.0, z], .24)); k.k(bx(.7, .22, 1.3, .06), s * 2.1, -3.05, z); } }); for (const z of [.9, -4.1]) for (let i = -1; i < 3; i++) k.k(bx(.34, .06, .54, .02), -1.1 + i * .75 + .4, -.27, z, 0, .5);
  k.d(turn([[0, 0], [.55, 0], [.4, .9], [0, .9]], 14), 0, 3.1, -.6); k.g(sph(.28, 12, 8), 0, 4.75, -.6); k.end();
  const rot = (y, dir) => { const r = sub(b, 'a', 0, y, -.6, q => { q.d(turn([[0, 0], [.6, 0], [.5, .22], [0, .3]], 14)); spin(4, (a, x, z) => { const n = bx(.62, .09, 6.0, .03).translate(0, .1, 3.8).rotateY(a), e = bx(.64, .1, .9, .03).translate(0, .1, 7.0).rotateY(a), c = bx(.26, .16, 1.3, .04).translate(0, .1, .9).rotateY(a); q.k(n); q.hz(e); q.me(c); }); }); return t => { r.rotation.y = dir * t * 13; }; }, r1 = rot(3.75, 1), r2 = rot(4.35, -1);
  const tail = sub(b, 'a', .3, 1.1, -11.9, q => { q.k(fanGeo(7, .12, .8, .22)); q.me(tubeZ(.2, .3, 10)); }); tail.rotation.y = Math.PI / 2;
  const arms = [-1, 1].map(s => {
    const a = G(); a.position.set(s * 1.0, -1.2, 5.0); b.add(a); const e = V3(s * 1.0, -.9, 1.7), w = V3(s * .3, -1.9, 3.7);
const u = new Kit(a, 'a'), E = e.toArray(), W2 = w.toArray(); u.d(sph(.42, 14, 10)); u.hz(bar([0, 0, 0], E, .42)); u.d(sph(.34, 14, 10), ...E); u.l(bar(E, W2, .3)); u.me(bar([s * .2, .15, .3], [s * .95, -.55, 1.5], .12)); u.end(); const h = G(); h.position.copy(w); h.rotation.x = .55; h.scale.setScalar(1.4); a.add(h); const q = new Kit(h, 'a'); q.d(turnZ([[0, 0], [.26, 0], [.3, .25], [.16, .7], [0, .7]], 12)); q.g(sph(.15, 10, 8), 0, 0, .74); spin(3, (r, x, y) => q.me(bar([x * .26, y * .26, .2], [x * .34, y * .34, .85], .09))); q.end(); return {a, tip: mz(h, 0, 0, .95)};
  });
  P(b, sph(.24, 12, 8), glow(0xffb020), 0, 2.55, 3.6); mir(s => P(b, sph(.14, 10, 8), glow(s > 0 ? 0x55ff77 : 0xff4a4a), s * 2.75, 1.6, -10.4));
  g.userData = {muzzle: arms[0].tip, muzzles: arms.map(a => a.tip), nano: arms[0].tip, nanos: arms.map(a => a.tip), anim: t => { flyBob(b, t, .4); r1(t); r2(t); tail.rotation.z = t * 20; arms.forEach((a, i) => { a.a.rotation.x = Math.sin(t * 1.3 + i * 1.7) * .13; a.a.rotation.y = Math.sin(t * .9 + i) * .14; }); }}; return g;
};

// ---------- the Cavex beam fork, finished: clamped prongs, coils, a core that burns between them ----------
const fork = (k, l, r) => {
  k.d(side([[-l * .12, -r * .75], [l * .2, -r * .7], [l * .3, 0], [l * .2, r * .75], [-l * .12, r * .8], [-l * .2, 0]], r * 1.75, .07)); k.m(side([[-l * .06, r * .7], [l * .18, r * .66], [l * .12, r * 1.0], [-l * .04, r * 1.0]], r * 1.3, .05));
  mir(s => { k.m(side([[l * .12, -r * .62], [l * .7, -r * .4], [l * .98, -r * .02], [l * .74, r * .3], [l * .12, r * .66]], r * .4, .06), s * r * .82); k.d(side([[l * .24, -r * .3], [l * .66, -r * .2], [l * .74, r * .06], [l * .24, r * .34]], r * .1, .02), s * r * 1.05); k.g(side([[l * .3, -r * .06], [l * .62, -r * .03], [l * .62, r * .05], [l * .3, r * .1]], r * .06, .01), s * r * 1.12); k.l(side([[l * .74, -r * .34], [l, 0], [l * .76, r * .28], [l * .8, 0]], r * .46, .04), s * r * .82); });
  for (const e of [.34, .48, .62]) { k.d(bx(r * 1.9, r * .16, l * .05, .02), 0, r * .52 * (1.2 - e * .5), l * e); k.l(bx(r * .5, r * .2, l * .055, .02), 0, r * .58 * (1.2 - e * .5), l * e); }
  k.g(turnZ([[0, 0], [r * .4, l * .06], [r * .3, l * .46], [0, l * .66]], 10), 0, 0, l * .2); k.me(ringZ(r * .5, r * .09, 14), 0, 0, l * .32);
};
const wheel = (k, x, y, z, r, w) => { const s = Math.sign(x); k.k(turn([[r * .55, -w * .5], [r * .88, -w * .5], [r, -w * .3], [r, w * .3], [r * .88, w * .5], [r * .55, w * .5]], 20).rotateZ(Math.PI / 2), x, y, z); spin(12, (a, c, d) => mir(q => k.d(bx(w * .4, r * .1, r * .22, .02).rotateX(a), x + q * w * .22, y + d * r * .99, z + c * r * .99))); k.d(tubeX(r * .62, w * .72, 16), x, y, z); spin(5, (a, c, d) => k.l(bx(.07, r * .5, r * .17, .02).rotateX(a), x + s * w * .4, y + d * r * .3, z + c * r * .3)); k.g(tubeX(r * .15, w * .96, 10), x, y, z); };

// ---------- Cavex laser buggy: a low raider with armoured arches, a caged seat and an engine at the back ----------
V.laser_buggy = () => {
  const g = G(), k = new Kit(g, 'v');
  k.d(side([[-2.9, .62], [2.7, .55], [3.1, .85], [2.6, 1.0], [-2.9, 1.1]], 1.7, .1));
  k.m(facet([{z: -3.0, p: [[0, 1.75], [.5, 1.75], [.95, 1.25], [.8, .85], [0, .85]]}, {z: -1.2, p: [[0, 2.0], [.7, 2.0], [1.15, 1.3], [.95, .8], [0, .8]]}, {z: .5, p: [[0, 1.85], [.65, 1.85], [1.1, 1.25], [.9, .8], [0, .8]]}, {z: 2.4, p: [[0, 1.25], [.5, 1.2], [.8, .95], [.65, .7], [0, .7]]}, {z: 3.35, p: [[0, .9], [.3, .88], [.45, .8], [.35, .68], [0, .68]]}]));
  k.m2(facet([{z: .7, p: [[0, 1.92], [.38, 1.9], [.5, 1.6], [0, 1.6]]}, {z: 2.5, p: [[0, 1.33], [.28, 1.31], [.4, 1.05], [0, 1.05]]}])); k.gs(facet([{z: .25, p: [[0, 2.2], [.3, 2.18], [.55, 1.75], [0, 1.7]]}, {z: .75, p: [[0, 2.12], [.28, 2.08], [.55, 1.7], [0, 1.65]]}, {z: 1.5, p: [[0, 1.68], [.18, 1.66], [.4, 1.5], [0, 1.45]]}]));
  mir(s => {
    wheel(k, s * 1.72, .85, -1.75, .85, .72); wheel(k, s * 1.55, .7, 1.85, .7, .55);
    // arches over the wheels, wishbones, dampers, side pods with light
    k.m(side([[-3.0, 1.35], [-2.75, 1.9], [-1.5, 2.05], [-.65, 1.6], [-.75, 1.45], [-1.6, 1.82], [-2.6, 1.7]], .84, .06), s * 1.74); k.l(side([[-2.5, 1.97], [-1.5, 2.08], [-1.5, 2.14], [-2.5, 2.04]], .3, .02), s * 1.74); k.m(side([[.95, 1.2], [1.3, 1.62], [2.2, 1.62], [2.85, 1.05], [2.75, .98], [2.1, 1.44], [1.4, 1.44]], .66, .06), s * 1.56);
    for (const [x, y, z] of [[1.35, .7, 1.85], [1.4, .85, -1.75]]) { k.me(bar([s * .7, y + .05, z + .45], [s * x, y, z], .12)); k.me(bar([s * .7, y + .05, z - .45], [s * x, y, z], .12)); k.l(bar([s * .8, 1.45, z], [s * x, y + .1, z], .16)); }
    k.d(side([[-.75, .6], [.95, .6], [1.05, 1.0], [.7, 1.3], [-.5, 1.3], [-.8, 1.0]], .5, .07), s * 1.25); k.g(side([[-.45, .92], [.65, .92], [.65, 1.0], [-.45, 1.0]], .56, .01), s * 1.25);
    // ram tusks, lamps, exhausts, tail blades
    k.l(bar([s * .5, .8, 3.0], [s * .8, .75, 3.9], .16)); k.l(bar([s * .8, .75, 3.9], [s * .55, 1.0, 4.25], .11)); k.g(bx(.26, .1, .12, .02), s * .5, 1.02, 2.95); k.me(tubeZ(.17, 1.0, 10), s * .5, 1.5, -3.2); k.g(tubeZ(.11, .06, 8), s * .5, 1.5, -3.23); k.l(side([[-2.4, 1.9], [-3.3, 2.9], [-3.6, 2.9], [-3.15, 1.8]], .1, .03).rotateZ(-s * .22), s * .75);
    k.d(bar([s * .72, 1.8, -.75], [s * .5, 2.2, -.15], .1));
  });
  k.d(slab(1.5, 1.3, .3, .2), 0, 1.75, -2.35); for (let i = 0; i < 3; i++) k.g(bx(.9, .06, .13, .02), 0, 2.06, -2.75 + i * .36); k.d(bx(1.5, .2, .2, .05), 0, .72, 3.1); k.end();
  const t = sub(g, 'v', 0, 2.0, -1.15, q => { q.d(turn([[0, 0], [.72, 0], [.6, .28], [0, .28]], 12)); mir(s => q.m(side([[-.65, .2], [.35, .2], [.5, .75], [-.2, 1.05], [-.8, .75]], .2, .05), s * .62)); q.l(bx(1.3, .1, .16, .03), 0, 1.0, -.35); }), b = sub(t, 'v', 0, .62, .1, q => fork(q, 2.9, .46));
  g.userData = {refLen: 6.5, muzzle: mzl(b, 0, 0, 2.95, 'laser'), turret: t, barrel: b}; g.userData.muzzles = [g.userData.muzzle]; return g;
};

// ---------- Cavex laser gunship: a wasp. Shelled abdomen, scythe wings with fans sunk into them ----------
V.laser_gunship = () => {
  const g = G(), k = new Kit(g, 'v'), F = [];
  k.m(facet([{z: -1.8, p: [[0, 1.3], [.6, 1.25], [1.3, .3], [.9, -.9], [0, -1.0]]}, {z: .6, p: [[0, 1.7], [.8, 1.6], [1.7, .4], [1.2, -1.0], [0, -1.15]]}, {z: 2.6, p: [[0, 1.35], [.7, 1.25], [1.4, .2], [1.0, -.95], [0, -1.05]]}, {z: 4.0, p: [[0, .55], [.5, .5], [.9, -.1], [.7, -.75], [0, -.85]]}]));
  k.gs(facet([{z: 1.6, p: [[0, 1.85], [.4, 1.78], [.85, 1.1], [0, 1.0]]}, {z: 2.6, p: [[0, 1.62], [.38, 1.55], [.9, .85], [0, .8]]}, {z: 3.8, p: [[0, .82], [.25, .78], [.6, .35], [0, .3]]}])); k.d(bx(.1, .16, 2.4, .03), 0, 1.45, 2.75, .47);
  // abdomen: four shells, each with a gold rim, light between them, a sting at the end
  for (let i = 0; i < 4; i++) { const w = 2.3 - i * .42, h = 2.0 - i * .36, z = -1.7 - i * 1.35, y = .15 + i * .22; k[i & 1 ? 'd' : 'm'](loft([{z: z - 1.35, w: w * .7, h: h * .7, y: y + .1, n: 2.6}, {z: z - .9, w: w * .95, h: h * .95, y: y + .05, n: 2.6}, {z, w, h, y, n: 2.6}], 16)); k.l(loft([{z: z - .1, w: w + .1, h: h + .1, y, n: 2.6}, {z: z + .04, w: w + .1, h: h + .1, y, n: 2.6}], 16)); } k.l(bar([0, .95, -7.0], [0, .55, -8.6], .2)); k.g(sph(.2, 10, 8), 0, .95, -7.05);
  mir(s => {
    const w = [[.9, 2.4], [3.2, 2.9], [5.6, 2.2], [7.4, -.4], [7.9, -3.6], [6.9, -2.2], [5.2, -1.2], [3.4, -1.6], [2.4, -3.2], [.9, -1.4]].map(([x, z]) => [s * x, z]); k.d(plan(w, .5, .1), 0, .3, 0);
    k.m(plan([[.9, 2.45], [3.2, 2.98], [5.7, 2.28], [7.5, -.4], [8.0, -3.7], [7.2, -.6], [5.4, 1.5], [3.2, 2.1], [.9, 1.7]].map(([x, z]) => [s * x, z]), .62, .08), 0, .25, 0); k.l(plan([[2.6, -2.9], [3.5, -1.55], [5.2, -1.15], [6.8, -2.1], [5.2, -.85], [3.3, -1.2]].map(([x, z]) => [s * x, z]), .58, .04), 0, .28, 0);
    for (const [x, z, r] of [[4.3, .55, 1.45]]) { k.l(turn([[r * .92, -.75], [r * 1.12, -.75], [r * 1.16, .42], [r * .98, .55], [r * .92, .42]], 22), s * x, .7, z); k.g(turn([[0, 0], [r * .94, 0], [r * .94, .04], [0, .04]], 18), s * x, .82, z); F.push(sub(g, 'v', s * x, .95, z, q => { spin(5, a => q.d(bx(r * .26, .07, r * .8, .02).translate(0, 0, r * .48).rotateY(a))); q.me(dome(r * .22, r * .24, 10)); })); }
    // small rear fan on a strut, lances of the tail, side strakes with light
    k.d(bar([s * .6, .6, -3.4], [s * 2.6, 1.3, -4.6], .34)); k.l(turn([[.78, -.26], [.96, -.26], [1.0, .26], [.84, .32], [.78, .26]], 18), s * 3.2, 1.4, -4.9); k.g(turn([[0, 0], [.76, 0], [.76, .03], [0, .03]], 14), s * 3.2, 1.2, -4.9); F.push(sub(g, 'v', s * 3.2, 1.42, -4.9, q => { spin(4, a => q.d(bx(.24, .06, .7, .02).translate(0, 0, .4).rotateY(a))); q.me(dome(.17, .2, 8)); }));
    k.m(side([[-.8, 1.1], [-2.6, 2.9], [-3.3, 2.9], [-2.4, 1.0]], .16, .04).rotateZ(-s * .5), s * .4); k.l(side([[-2.1, 2.4], [-2.65, 3.0], [-3.4, 3.0], [-3.1, 2.4]], .2, .04).rotateZ(-s * .5), s * .4); k.g(bx(.08, .12, 1.7, .02), s * 1.56, .55, 1.2, 0, -s * .2); k.d(slab(.7, 1.6, .12, .15), s * .75, 1.5, -.3); for (let i = 0; i < 3; i++) k.g(bx(.45, .05, .12, .01), s * .75, 1.65, -.75 + i * .4);
  }); k.end(); sub(g, 'v', 0, -.25, 3.5, q => fork(q, 4.7, .82)); const m = mzl(g, 0, -.25, 8.2, 'laser');
  g.userData = {refLen: 15, muzzle: m, muzzles: [m], anim: t => F.forEach((o, i) => { o.rotation.y = t * (i & 1 ? 14 : -14); })}; return g;
};
export const forkV = fork;
export const REWORK = {a: A, v: V};
