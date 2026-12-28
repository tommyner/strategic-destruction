// Cataclysm cannon: the biggest gun of the game, one design per faction. Original shapes. +z = forward, y up, ground y = 0, metres.
// The barrel turns on x at HY above the ground. Free space for it: |x| < 4.9 between the cheeks, nothing on the deck above y 6 there (pitch 15..60 degrees plus recoil),
// and everything on the fixed base outside the turning deck stays below y 16.
import * as THREE from 'three';
import {sub, mir, spin, mzl, Kit, G, side, plan, bx, slab, turn as turn0, horn as horn0, bar, prism, TAU, HP} from './art_kit.js';

const FP = 40, HY = 20, TY = 3.4, EL = .42, X = HY - TY;
// drop triangles without area (lathe poles, closed horn tips): this gun is large, so its triangles go where they are seen
const lean = g0 => { const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), keep = [];
  for (let i = 0; i < P.count; i += 3) { A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1).sub(A); C.fromBufferAttribute(P, i + 2).sub(A); if (B.cross(C).length() > 1e-4) keep.push(i, i + 1, i + 2); }
  const o = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) { const d = new Float32Array(keep.length * a.itemSize); keep.forEach((q, j) => { for (let c = 0; c < a.itemSize; c++) d[j * a.itemSize + c] = a.array[q * a.itemSize + c]; }); o.setAttribute(n, new THREE.BufferAttribute(d, a.itemSize)); } return o; };
const turn = (p, n) => lean(turn0(p, n)), turnZ = (p, n) => turn(p, n).rotateX(HP), horn = (p, seg, n) => lean(horn0(p, seg, n));
const turnX = (p, n, s) => turn(p, n).rotateZ(-s * HP);                                      // [r, x] profile that looks outward to side s
const cable = (pts, r, n = 6, seg = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, seg, false);
const done = (g, tur, bG, len, recoil) => { bG.rotation.x = -EL; g.userData = {muzzle: mzl(bG, 0, 0, len), turret: tur, barrel: bG, footprint: [FP, FP], recoil, anim: t => { tur.rotation.y = Math.sin(t * .2) * .35; bG.rotation.x = -EL + Math.sin(t * .33) * .06; }}; return g; };
const arch = (z0, z1, y0, yc, r, n = 7) => { const p = [[z0, y0], [z1, y0]]; for (let i = 0; i <= n; i++) { const a = -.25 + i * (Math.PI + .5) / n; p.push([Math.cos(a) * r, yc + Math.sin(a) * r]); } return p; }; // [z, y] outline: wide foot, round head
const quad = fn => { for (const x of [-1, 1]) for (const z of [-1, 1]) fn(x, z); };

function megaA() { // Meridian breaker: round coil gun fed by four capacitor yards
  const g = G(), k = new Kit(g, 'a');
  k.c2(turn([[19.4, 0], [19.4, 1], [18.8, 1.6], [17, 1.6]], 28)); k.co(turn([[17.4, 1.5], [16.8, 2.9], [12, 2.9]], 28)); k.m(turn([[14.6, 2.8], [14.6, 3.5], [13.3, 3.5]], 28));
  quad((x, z) => { // capacitor yard: four cans, bus bars, a heavy cable to the ring
    const cx = x * 15.2, cz = z * 15.2; k.c2(slab(9, 9, 2.4, 1.8, .2), cx, 0, cz); k.hz(slab(8.2, 8.2, .14, 1.6, 0), cx, 2.35, cz);
    quad((i, j) => { const u = cx + i * 1.85, w = cz + j * 1.85; k.l(turn([[1.65, 0], [1.65, 5.4], [1.2, 6.2], [0, 6.2]], 8), u, 2.4, w); k.g(turn([[1.68, 0], [1.68, .8]], 8), u, 5.6, w); k.m(turn([[1.73, 0], [1.73, 1.5]], 8), u, 2.4, w); });
    k.br(bar([cx - 2.3, 8.8, cz - 2.3], [cx + 2.3, 8.8, cz + 2.3], .7, .7)); k.br(bar([cx - 2.3, 8.8, cz + 2.3], [cx + 2.3, 8.8, cz - 2.3], .7, .7));
    k.k(cable([[cx, 8.8, cz], [x * 13, 9, z * 13], [x * 11, 6.6, z * 11], [x * 9.9, 3, z * 9.9]], .6, 7));
  });
  mir(s => { k.l(bx(3.4, 3.4, 9, .5), s * 17, 3.6, 0); for (const z of [-2.1, 2.1]) { k.d(turn([[1.6, 0], [1.4, .25], [0, .25]], 12), s * 17, 5.25, z); k.g(turn([[1.05, 0], [.7, .05]], 12), s * 17, 5.55, z); } k.d(bx(.3, 1.8, 7.6, 0), s * 18.65, 3.7, 0); }); // coolers
  k.m(bx(6, 2.8, 3, .5), 0, 3.4, 17); k.gs(bx(4.6, .9, .3, 0), 0, 3.9, 18.45); k.l(bx(5, 2.4, 2.6, .4), 0, 3.4, -17); k.hz(bx(3.4, .4, .2, 0), 0, 3.6, -18.3); k.end();
  const tur = sub(g, 'a', 0, TY, 0, k => {
    k.l(turn([[12.9, -.3], [12.9, 1.1], [12.3, 1.8], [11, 1.8]], 28)); k.g(turn([[12.94, .35], [12.94, .8]], 28)); k.m(turn([[11.6, 1.7], [11.2, 2.2], [0, 2.2]], 28)); k.d(slab(9.4, 20, .2, 3, 0), 0, 2.1, 0);
    mir(s => {
      k.l(side(arch(-9.2, 8.4, 2, X, 5), 2.6, .4), s * 6.5); k.m(side(arch(-6.4, 5.8, 3.4, X - 4.6, 3, 4), .5, .12), s * 7.95); for (let i = 0; i < 2; i++) k.g(bx(.2, .5, 6.4 - i * 1.2, 0), s * 8.2, 5 + i * 1.4, -.3);
      k.m(turnX([[4.1, 0], [4.1, .8], [3, .8]], 18, s), s * 7.6, X, 0); k.d(turnX([[3, 0], [2.8, 1.1], [0, 1.1]], 18, s), s * 7.7, X, 0); k.g(turnX([[2.5, 0], [2.5, .15], [1.8, .15]], 18, s), s * 8.75, X, 0); k.l(turnX([[1.3, 0], [1.1, .5], [0, .5]], 10, s), s * 8.85, X, 0); k.me(turnX([[3.2, 0], [3.2, 1.4]], 18, s), s * 4, X, 0); // bearing
      k.m(turn([[1.5, 0], [1.5, 6.6], [1.1, 7.6], [0, 7.9]], 10), s * 9.6, 1.9, -5.6); for (let i = 0; i < 2; i++) k.l(turn([[1.5, 0], [2, .3], [1.5, .6]], 10), s * 9.6, 3.8 + i * 2.4, -5.6); // coolant tank
      k.k(cable([[s * 9.6, 9.4, -5.6], [s * 9.8, 12, -5], [s * 9.4, X - .6, -3.6], [s * 8.2, X, -2.8]], .42)); k.k(cable([[s * 10.6, 1.8, 3], [s * 11, 6, 3.4], [s * 10.4, 11, 2.8], [s * 8.2, X - 2.6, 1.6]], .5));
    });
    k.l(bx(8, 2, 2.6, .5), 0, 2.8, 10); k.gs(bx(5.6, .7, .2, 0), 0, 3.1, 11.3);
  });
  const bG = sub(tur, 'a', 0, X, 0, k => {
    k.m(turnZ([[2.4, 0], [3.8, 1], [4.2, 2.4], [4.2, 14.6], [3.6, 15.6], [2.9, 15.6]], 18), 0, 0, -8); k.d(turnZ([[0, 0], [2, 0], [2.5, 1.2]], 14), 0, 0, -9); k.g(turnZ([[2.35, 0], [2.7, .3]], 18), 0, 0, -8.1); for (const z of [-5.6, 5]) k.l(turnZ([[4.2, 0], [4.55, .2], [4.55, 1], [4.2, 1.2]], 18), 0, 0, z);
    k.l(turnZ([[3.1, 0], [2.7, 11], [2, 11]], 16), 0, 0, 7.5); k.me(turnZ([[2.1, 0], [1.75, 37]], 16), 0, 0, 18);
    for (let i = 0; i < 8; i++) { const z = 10.5 + i * 5.3, r = 3.75 - i * .09; k[i % 2 ? 'l' : 'm'](turnZ([[r - .5, 0], [r, .5], [r, 1.9]], 12), 0, 0, z); k.g(turnZ([[r - .3, 0], [r - .3, .8]], 12), 0, 0, z + 1.8); k.d(turnZ([[1.6, 0], [r - .5, 0]], 12), 0, 0, z); k.d(turnZ([[r, 0], [r - .3, .5], [1.6, .5]], 12), 0, 0, z + 2.5); } // coils
    k.m(turnZ([[1.7, 0], [2.6, .7], [3.1, 5], [2.7, 6], [1.45, 6], [1.45, 1.5]], 16), 0, 0, 54); k.k(turnZ([[1.45, 0], [0, .01]], 16), 0, 0, 55.6); k.g(turnZ([[2.5, 0], [1.75, .06]], 16), 0, 0, 60);
    mir(s => { k.k(turnZ([[.38, 0], [.38, 41], [0, 41]], 5), s * 2.5, -1.7, 7); k.k(turnZ([[.38, 0], [.38, 41], [0, 41]], 5), s * 1.6, -2.5, 7); k.me(turnZ([[0, 0], [.6, 0], [.6, 13]], 6), s * 1.5, 4.5, -5.5); k.l(turnZ([[0, 0], [.9, 0], [.9, 6], [0, 6]], 6), s * 1.5, 4.5, -4.6); }); k.d(bx(4.6, 1.3, 1.2, .2), 0, 4.2, 7);
  });
  return done(g, tur, bG, 60, 4.5);
}

function megaV() { // Worldthorn: a ribbed thorn that grows out of a ring of horns
  const g = G(), k = new Kit(g, 'v'), at = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  k.c2(turn([[20, 0], [19.4, 1.4], [17, 1.4]], 6)); k.co(turn([[18.4, 1.3], [16.4, 3], [11, 3]], 6)); k.g(turn([[13.95, 3.06], [13.2, 3.08]], 18));
  spin(6, (a, s, c) => { // horn, its paint blade and a red-hot vein
    k.d(horn([[...at(a, 16.6, .8), 2.2], [...at(a, 18, 5), 1.8], [...at(a, 18, 11), 1.2], [...at(a, 15.6, 16), .05]], 4, 4)); k.m(prism([[-2.9, 0], [2.9, 0], [1, 5], [0, 8], [-1, 5]], 1, 0).rotateX(-.06), s * 17.7, .9, c * 17.7, 0, a); k.on('g', [s * 26, 5.4, c * 26], [-s, 0, -c], .7, 6, {t: .1});
  }, Math.PI / 6);
  spin(6, (a, s, c) => { // charge core held by claws, tendon cable to the ring
    k.d(turn([[2.1, 0], [1.2, 1.8], [0, 1.8]], 6), s * 15.8, 2, c * 15.8); k.g(turn([[.4, 0], [1.4, 2], [1.3, 3], [0, 5.6]], 6), s * 15.8, 3.4, c * 15.8);
    for (let j = 0; j < 3; j++) { const b = a + j * TAU / 3, S = Math.sin(b), C = Math.cos(b), p = (r, y, w) => [s * 15.8 + S * r, y, c * 15.8 + C * r, w]; k.l(horn([p(1.5, 2.2, .55), p(2.4, 5.6, .5), p(.7, 9.4, .04)], 3, 2)); }
    k.k(cable([at(a, 14.6, 4), at(a, 13.9, 4.8), at(a, 13.1, 3)], .5, 3, 4));
  });
  k.end();
  const tur = sub(g, 'v', 0, TY, 0, k => {
    k.d(turn([[12.6, -.4], [11.4, 1.9], [0, 1.9]], 8)); k.g(turn([[12.24, .45], [12.04, .85]], 8));
    k.m(plan([[0, 12.6], [4.4, 8.6], [10.6, 3], [9.4, -5], [7, -10.4], [4.4, -8], [-4.4, -8], [-7, -10.4], [-9.4, -5], [-10.6, 3], [-4.4, 8.6]], .7, 0), 0, 1.7); k.d(plan([[0, 8], [4, 5], [4, -7], [-4, -7], [-4, 5]], .1, 0), 0, 2.38);
    mir(s => {
      k.d(side([[-9.4, 2], [8, 2], [5.4, 7.4], [4.6, X - 1], [1.6, X + 4], [-3.4, X + 3.2], [-5.2, X - 3], [-6.2, 8]], 2.2, 0), s * 6.2);
      k.m(side([[-8, 2.4], [6.6, 2.4], [3.6, 8], [3.6, X - 1], [5, X + 5.4], [-1, X + 3], [-7.6, X + 5.8], [-4, X - 3], [-4.8, 8]], .8, 0), s * 7.6); k.l(side([[-4.8, 3.2], [3.6, 3.2], [1.2, 8], [-.6, 11.4], [-2.6, 8]], .4, 0), s * 8.1); k.g(side([[-2.8, 4.2], [1.6, 4.2], [-.5, 9.4]], .3, 0), s * 8.35);
      k.d(turnX([[3.4, 0], [3, 1.1], [2.2, 1.1]], 8, s), s * 7.7, X, 0); k.g(turnX([[2.3, 0], [1, .5]], 8, s), s * 8.7, X, 0); k.l(turnX([[1.4, 0], [0, 1.6]], 8, s), s * 8.85, X, 0); k.me(turnX([[2.8, 0], [2.8, 1.8]], 8, s), s * 3.6, X, 0);
      for (let i = 0; i < 2; i++) k.d(horn([[s * 7.2, 5 + i * 5, -5.4 + i, 1.2], [s * 9, 7 + i * 5.2, -9 + i, .9], [s * 9.4, 11 + i * 5.4, -11.6 + i, .05]], 4, 3)); // cooling gills
      k.k(cable([[s * 9.8, 1.8, 3.4], [s * 10.6, 6, 4], [s * 10, 12, 3], [s * 8, X - 1.6, 1.4]], .5, 4, 4)); k.k(cable([[s * 9.8, 1.8, -2], [s * 10.8, 7, -2.6], [s * 10, 13, -2.2], [s * 8, X - 1.2, -1.2]], .5, 4, 4));
    });
  });
  const bG = sub(tur, 'v', 0, X, 0, k => {
    k.d(turnZ([[1.5, .2], [3.5, 3], [4.1, 7], [3.7, 13], [1.4, 18]], 8), 0, 0, -8.4); k.g(turnZ([[0, 0], [1.5, .9], [2.3, 2.6]], 8), 0, 0, -9.6); // furnace heart
    spin(4, (a, s, c) => k.m(horn([[s * 4, c * 4, 3, .8], [s * 4.4, c * 4.4, -3, 1], [s * 1.4, c * 1.4, -10.4, .05]], 4, 4)), Math.PI / 4);
    k.g(turnZ([[1.05, 0], [.8, 48]], 6), 0, 0, 8);
    for (let i = 0; i < 4; i++) k.d(side([[4, 1], [4, 3.7], [14, 3.1], [34, 2.3], [50, 1.9], [56, 3.3], [62, 2.1], [56, 1.7], [48, .7]], .95, 0), 0, 0, 0, 0, 0, Math.PI / 4 + i * HP); // four long blades
    for (let i = 0; i < 7; i++) { const z = 9.5 + i * 6, r = 3.9 - i * .19; k[i % 3 ? 'm' : 'l'](turnZ([[1.25, .2], [r, 0], [r + .25, .7], [1.25, 1.9]], 6), 0, 0, z); k.g(turnZ([[r - .6, 0], [r - .6, .6], [1, 1]], 6), 0, 0, z + 2.5);
      k.d(side([[z, r - .5], [z + 1.7, r - 1], [z - 1.9, r + 2.3 - i * .12]], .55, 0)); if (i % 2) mir(s => k.d(side([[z, r - .5], [z + 1.7, r - 1], [z - 1.5, r + 1.6 - i * .06]], .5, 0), 0, 0, 0, 0, 0, s * 1.9)); }
    spin(4, (a, s, c) => k.l(horn([[s * 2.2, c * 2.2, 50, .6], [s * 3.8, c * 3.8, 55, .6], [s * 1.5, c * 1.5, 62.6, .04]], 3, 3)), Math.PI / 4); k.g(turnZ([[.8, 0], [2, 2.5], [0, 6]], 8), 0, 0, 54);
  });
  return done(g, tur, bG, 61, 4);
}

export const MEGA = [{id: 'cataclysm_cannon', cat: 'Apex weapons', tier: 4, label: 'Cataclysm cannon', sc: .13,
  a: {name: 'Meridian breaker', role: 'The most powerful gun there is. Four capacitor yards charge eight glowing coils for one huge shot; every shot empties a power grid.', stats: [5, 0, 5, 1], size: 'Footprint 40×40', build: megaA},
  v: {name: 'Worldthorn', role: 'The most powerful gun there is. Six burning cores feed a ribbed thorn that throws one terrible shell; every shot empties a power grid.', stats: [5, 0, 5, 1], size: 'Footprint 40×40', build: megaV}}];
