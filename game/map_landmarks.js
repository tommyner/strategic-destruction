// One recognisable landmark per map: big, original props that give a place its own character. Each kit is two or three draw calls.
// They are map features like trees and rocks (reclaimable, cleared under buildings, no obstacle). Owned by the level agent (WORLD).
import * as THREE from 'three';
import {kit, piece, blob, cyl, cone, merge} from './map_veg.js';
import {rng} from './map_noise.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), TAU = Math.PI * 2, one = (list, tint = false) => ({sway: 0, parts: [{geo: merge(list), tint, outline: true}]});
const glowPart = (list, color) => ({geo: merge(list), kind: 'glow', color});
const sph = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b);
// tapered bar between two points
function bar(a, b, r0, r1, col, seg = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = cyl(r1, r0, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const m = A.add(B).multiplyScalar(.5); return piece(g, col, {x: m.x, y: m.y, z: m.z, shade: .12});
}
// bent tube along points with changing thickness
function tube(pts, rad, col, seg = 7) { const out = []; for (let i = 0; i < pts.length - 1; i++) { out.push(bar(pts[i], pts[i + 1], rad[i], rad[i + 1], col, seg)); if (i) out.push(piece(sph(rad[i] * 1.01, seg, 5), col, {x: pts[i][0], y: pts[i][1], z: pts[i][2]})); } return out; }
const ring = (n, f) => Array.from({length: n}, (_, i) => f(i / n * TAU, i)).flat();

kit('lm_mill', () => one([ // round grain mill with four slatted vanes
  piece(cyl(3.4, 5, 13, 14), 0xe9dfca, {y: 6.5, shade: .1}), piece(cyl(5.3, 5.5, 1.6, 14), 0x8d857a, {y: .6}), piece(cone(4.4, 5, 14), 0xa8543c, {y: 15.4, shade: .15}), piece(cyl(3.75, 3.75, .5, 14), 0x7a5232, {y: 12.9}),
  piece(box(2, 3.4, .5), 0x6a4630, {y: 1.9, z: 4.8, rx: -.12}), piece(box(1.3, 1.6, .4), 0x5a7a92, {y: 8.4, z: 3.95, rx: -.12}), bar([0, 13.6, 2.4], [0, 14, 5.6], .45, .35, 0x6a4630),
  ...[0, 1, 2, 3].flatMap(i => { const a = i * TAU / 4 + .5, c = Math.cos(a), s = Math.sin(a), p = r => [c * r, 14 + s * r, 5.5]; return [bar(p(0), p(9.6), .22, .14, 0x6a4630, 5), piece(box(6.6, 1.9, .14), 0xf2e8d2, {x: c * 6 - s * .95, y: 14 + s * 6 + c * .95, z: 5.5, rz: a})]; }),
  ...[-1, 1].map(k => piece(cyl(1.5, 1.5, 1.9, 12), 0xd9b04a, {x: 6.5 + k, y: .8, z: 3 + k * 2, rx: 1.57, rz: k}))]));
kit('lm_stones', () => { const R = rng(511); return one([ // ring of standing stones with two lintels
  ...ring(9, (a, i) => i === 4 ? [piece(blob(1.7, 1, .2, 530, .5), 0x8f8b84, {x: Math.cos(a) * 11, y: .6, z: Math.sin(a) * 11, sx: 2})] : [piece(cyl(1.05, 1.4, 7 + R() * 2.4, 6), 0x9a968e, {x: Math.cos(a) * 10, y: 3.4, z: Math.sin(a) * 10, ry: -a + R(), rz: (R() - .5) * .14, sz: .62, shade: .16})]),
  piece(box(8.4, 1.3, 1.7), 0xa9a59c, {x: Math.cos(.35) * 9.6, y: 7.5, z: Math.sin(.35) * 9.6, ry: -.35 + 1.57}), piece(cyl(3, 3.4, 1.4, 8), 0xa9a59c, {y: .6}), piece(blob(1.5, 1, .2, 531, 1.2), 0x827e78, {y: 2.4})]); });
kit('lm_temple', () => one([ // overgrown stepped temple
  ...[0, 1, 2, 3].map(i => piece(cyl(11 - i * 2.4 - 1.1, 11 - i * 2.4, 2.8, 4), [0x9a9a80, 0xa8a68c][i & 1], {y: 1.3 + i * 2.8, ry: TAU / 8, shade: .12})), piece(box(3.4, 11.6, 7.4), 0xb7b49a, {y: 4.9, z: 4.5, rx: -.72, sy: .92}),
  piece(box(5, 3.6, 4.4), 0x8e8c74, {y: 13.2}), piece(box(1.8, 2.6, .5), 0x3a3a32, {y: 12.8, z: 2.2}), piece(box(6.2, .9, 5.6), 0xb7b49a, {y: 15.3}), piece(cone(1.6, 2.4, 4), 0xc9a24a, {y: 16.8, ry: TAU / 8}),
  ...[[-6.4, 5.4, 3], [5.2, 8.1, -3.4], [-3, 11, -3.4], [7.6, 2.7, 4.5]].map(([x, y, z], i) => piece(blob(1.7, 1, .25, 540 + i, .7), 0x4f9a38, {x, y, z, shade: .25}))]));
kit('lm_light', () => ({sway: 0, parts: [{geo: merge([ // lighthouse with keeper's house
  ...[0, 1, 2, 3, 4].map(i => piece(cyl(2.9 - i * .32 - .32, 2.9 - i * .32, 4, 14), i % 2 ? 0xc65a4a : 0xf3f0e8, {y: 3 + i * 4})), piece(cyl(3.9, 4.6, 1.6, 14), 0x8a8a8c, {y: .5}), piece(cyl(2.2, 1.7, .6, 14), 0x3a424e, {y: 23.2}), piece(cone(1.7, 1.9, 12), 0x3a424e, {y: 27}), piece(cyl(.12, .12, 2, 5), 0x3a424e, {y: 28.4}),
  ...ring(6, a => [bar([Math.cos(a) * 1.35, 23.4, Math.sin(a) * 1.35], [Math.cos(a) * 1.35, 26.2, Math.sin(a) * 1.35], .1, .1, 0x3a424e, 4)]),
  piece(box(6, 3.4, 4.4), 0xe9e4d8, {x: 6.4, y: 1.6, z: .6}), piece(cyl(.01, 3.5, 2.6, 4), 0x7a5a50, {x: 6.4, y: 4.5, z: .6, ry: TAU / 8, sx: 1.3, sz: .95})]), outline: true}, glowPart([piece(cyl(1.05, 1.05, 2.4, 10), 0xffffff, {y: 24.8})], 0xffe9a0)]}));
kit('lm_wreck', () => { const L = []; // old wooden hull, half buried, ribs bare
  for (let i = 0; i < 9; i++) { const z = -12 + i * 3, w = 4.2 * Math.sin(Math.PI * (i + 1.4) / 11), h = 5 + Math.abs(i - 4) * .5; for (const k of [-1, 1]) if (!(k > 0 && (i === 3 || i === 6))) L.push(...tube([[0, -.6, z], [k * w * .8, .8, z], [k * w, 2.8, z], [k * w * .92, h * (i % 3 ? 1 : .75), z]], [.4, .36, .3, .18], i % 2 ? 0x7c6248 : 0x6c543e, 5)); }
  L.push(piece(box(.8, 1, 28), 0x5e4836, {y: -.4}), bar([0, -.4, 13], [0, 7.4, 17.5], .55, .3, 0x5e4836), bar([0, 0, 2], [3.4, 13.5, 1], .42, .22, 0x8a6e50), bar([-2.4, 10, 1.2], [7, 9.2, 1.4], .2, .14, 0x8a6e50, 5));
  for (const [y, w] of [[1, 3.5], [2.2, 4.1], [3.2, 4.2]]) L.push(piece(box(.24, .85, 17), 0x8a6e50, {x: -w, y, z: -2, rz: .2})); return one(L); });
kit('lm_ribs', () => { const L = [], bone = 0xe6dcc4; // bleached skeleton of a giant grazing beast
  const sp = Array.from({length: 11}, (_, i) => [0, 4.6 + 2.6 * Math.sin(i / 10 * Math.PI) - i * .1, -13 + i * 2.6]); L.push(...tube(sp, sp.map((_, i) => .75 - Math.abs(i - 5) * .06), bone, 6));
  for (let i = 1; i < 9; i++) { const [, y, z] = sp[i], w = 4.6 * Math.sin((i + 1) / 11 * Math.PI) + 1; for (const k of [-1, 1]) if (!(k < 0 && i === 6)) L.push(...tube([[0, y, z], [k * w * .8, y - .5, z + .3], [k * w, y * .5, z + .8], [k * w * .7, -.4, z + 1.1]], [.42, .38, .32, .16], bone, 5)); }
  L.push(piece(blob(2.3, 1, .08, 560, .8), bone, {y: 2.1, z: 16.6, sz: 1.5, shade: .15}), piece(cyl(.5, 1.3, 4, 7), bone, {y: 1.4, z: 20, rx: 1.45})); for (const k of [-1, 1]) L.push(...tube([[k * 1.6, 3.2, 15.6], [k * 4, 4.4, 15.2], [k * 5.2, 6.8, 16.6]], [.55, .4, .1], 0xcfc2a2, 6), piece(sph(.55), 0x4a4238, {x: k * 1.5, y: 2.6, z: 18.4})); return one(L); });
// open bowl facing +y with a feed on three struts: outside, inside, rim
function bowl(r, col, inner) { const cap = new THREE.SphereGeometry(r, 22, 5, 0, TAU, Math.PI - .92, .92), R1 = r * .795, y1 = r * .394; return [piece(cap, col, {y: r}), piece(cap.clone().scale(-1, 1, 1), inner, {y: r * 1.02}), piece(new THREE.TorusGeometry(R1, r * .035, 5, 26), col, {y: y1, rx: 1.5708}),
  ...ring(3, a => [bar([Math.cos(a) * R1 * .96, y1, Math.sin(a) * R1 * .96], [0, r * 1.02, 0], r * .022, r * .016, 0x59626c, 5)]), piece(cyl(r * .05, r * .11, r * .16, 8), 0xd0a040, {y: r * 1.02})]; }
kit('lm_dish', () => ({sway: 0, parts: [{geo: merge([ // silent listening dish of the machine builders
  piece(cyl(5, 6.4, 2.4, 8), 0x6c7682, {y: 1.1}), piece(cyl(2.1, 3, 8, 10), 0x9aa4b0, {y: 6}), piece(sph(2.6, 12, 8), 0x7a8490, {y: 10.4}), merge(bowl(10.5, 0xb7c0ca, 0xdfe6ec)).rotateX(.75).translate(0, 11.8, 1.3),
  ...ring(4, a => [piece(box(1.4, 3.2, 1.4), 0x59626c, {x: Math.cos(a) * 6.6, y: 1.5, z: Math.sin(a) * 6.6, ry: -a})])]), outline: true}, glowPart(ring(4, a => [piece(box(.3, 1.6, .8), 0xffffff, {x: Math.cos(a) * 7.35, y: 1.6, z: Math.sin(a) * 7.35, ry: -a})]), 0xffc86a)]}));
kit('lm_arch', () => one([ // natural rock arch, layered
  ...[-1, 1].flatMap(k => [0, 1, 2, 3].map(i => piece(blob(4.6 - i * .55, 1, .14, 570 + i + k * 9, .72), 0xffffff, {x: k * (10.4 - i * 1.1), y: 1 + i * 3.3, z: k * .6, shade: .14}))),
  ...[-2, -1, 0, 1, 2].map(i => piece(blob(3, 1, .14, 590 + i, .72), 0xffffff, {x: i * 3, y: 14.6 - Math.abs(i) * .8, shade: .14})), piece(blob(2, 1, .3, 598, .6), 0xffffff, {x: 3, y: .5, z: 5}), piece(blob(1.5, 1, .3, 599, .6), 0xffffff, {x: -2, y: .4, z: -6})], true));
kit('lm_hoodoo', () => { const R = rng(601), L = []; // cluster of balanced rock columns
  for (const [x, z, h, r] of [[0, 0, 15, 2.1], [6, 2, 10, 1.7], [-5, 3.6, 12, 1.8], [2, -5.6, 8, 1.6], [-4.4, -4, 6, 1.5]]) { L.push(piece(cyl(r * .62, r * 1.35, h, 9), 0xc26a44, {x, y: h / 2, z, shade: .16}), piece(cyl(r * .98, r * .98, .9, 9), 0xe0a070, {x, y: h * .5, z}), piece(cyl(r * .86, r * .86, .7, 9), 0xe0a070, {x, y: h * .74, z}), piece(blob(r * 1.45, 1, .16, 610 + h, .6), 0x8a4a38, {x: x + R() * .5, y: h + r * .5, z})); } return one(L); });
kit('lm_ice', () => ({sway: 0, parts: [{geo: merge([ // great ice crown
  ...ring(7, (a, i) => { const h = 9 + (i * 37 % 5) * 2, t = .26; return [piece(cone(2.5, h, 6), i % 2 ? 0xc6e4f4 : 0xe4f3fb, {x: Math.cos(a) * 6.4, y: h * .44, z: Math.sin(a) * 6.4, rx: Math.sin(a) * t, rz: -Math.cos(a) * t, shade: .16})]; }), piece(cone(3.4, 20, 7), 0xd6edf8, {y: 9.4, shade: .18}), piece(blob(7.4, 1, .14, 630, .28), 0xeef7fc, {y: .3})]), outline: true}]}));
kit('lm_fangs', () => ({sway: 0, parts: [{geo: merge([ // obsidian fangs bent around a fire bowl
  ...ring(6, (a, i) => { const h = i % 2 ? 12 : 16, c = Math.cos(a), s = Math.sin(a); return tube([[c * 8, -1, s * 8], [c * 9, h * .4, s * 9], [c * 7, h * .78, s * 7], [c * 3.6, h, s * 3.6]], [1.9, 1.5, .9, .08], 0x322c34, 6); }), piece(cyl(4, 5, 1.6, 9), 0x453a3c, {y: .5})]), outline: true}, glowPart([piece(cyl(3.2, 3.2, .3, 9), 0xffffff, {y: 1.35}), piece(blob(1.4, 1, .2, 640, 1.2), 0xffffff, {y: 2.2})], 0xff8a2a)]}));
function giant(trunk, crowns, o = {}) { return {sway: .002, parts: [{geo: merge(trunk), outline: true}, ...(crowns.length ? [{geo: merge(crowns), tint: true, outline: true}] : []), ...(o.extra || [])]}; }
const roots = (n, r, y, col, w = 1) => ring(n, a => tube([[Math.cos(a) * r * .35, y, Math.sin(a) * r * .35], [Math.cos(a) * r * .75, y * .3, Math.sin(a) * r * .75], [Math.cos(a + .25) * r * 1.35, -.5, Math.sin(a + .25) * r * 1.35]], [w, w * .75, w * .3], col, 6));
kit('lm_oldtree', () => giant([...tube([[0, 0, 0], [.6, 6, 0], [-.3, 12, .4]], [2.5, 1.8, 1.4], 0x6e4f38, 9), ...roots(6, 3.6, 2.2, 0x6e4f38, 1), bar([0, 9, 0], [6.5, 14.5, 2], 1, .5, 0x6e4f38), bar([0, 9.6, 0], [-6, 15, -2.4], 1, .5, 0x6e4f38), bar([0, 10, 0], [1, 15, -6], .8, .4, 0x6e4f38)],
  [[0, 19, 0, 6.6], [6.8, 16.4, 2.4, 4.9], [-6.6, 16.8, -2.6, 5], [1.4, 16.6, -6.6, 4.6], [-1.6, 16, 6, 4.6]].map(([x, y, z, r], i) => piece(blob(r, 1, .16, 650 + i, .74), 0xffffff, {x, y, z, shade: .24}))));
kit('lm_hollow', () => giant([...tube([[0, 0, 0], [.8, 5, .4], [-.4, 10, 0], [1.4, 15, -.6]], [3, 2.2, 1.6, .7], 0x5c5044, 9), ...roots(8, 4.6, 3, 0x5c5044, 1.1), ...tube([[0, 9, 0], [5, 12, 1], [8.4, 11.4, 2.6]], [1, .6, .15], 0x5c5044), ...tube([[0, 7, 0], [-5, 10, -2], [-7.4, 13.4, -2]], [1.1, .6, .12], 0x5c5044), ...tube([[0, 11, 0], [1, 14.4, 5], [0, 17, 6.6]], [.8, .5, .1], 0x5c5044), piece(sph(1.5, 9, 7), 0x241f1a, {y: 3.4, z: 2.1, sy: 1.5, sz: .6})],
  [], {extra: [glowPart([[5, 11.2, 1], [-5, 9.2, -2], [2.6, 2.4, 3.4], [-3, 1.6, 3], [0, 3.2, 2.9]].map(([x, y, z]) => piece(sph(.42, 7, 5), 0xffffff, {x, y, z})), 0xc8ff8a)]}));
kit('lm_bottle', () => giant([...tube([[0, 0, 0], [0, 4, 0], [.2, 9, 0], [0, 12, 0]], [2.9, 3.5, 2.7, 1.5], 0xa08468, 10), ...ring(7, (a, i) => tube([[0, 11, 0], [Math.cos(a) * 3.4, 13.6, Math.sin(a) * 3.4], [Math.cos(a + .2) * 6.6, 14.8 + i % 2, Math.sin(a + .2) * 6.6]], [.95, .5, .2], 0xa08468, 5))],
  ring(7, (a, i) => [piece(blob(2.5, 1, .2, 670 + i, .5), 0xffffff, {x: Math.cos(a + .2) * 6.8, y: 15.6 + i % 2, z: Math.sin(a + .2) * 6.8, shade: .25})])));
kit('lm_stilts', () => { const L = [], hut = (x, z, w, y, roof, ry) => { for (const a of [-1, 1]) for (const b of [-1, 1]) L.push(bar([x + a * w * .4, -4, z + b * w * .4], [x + a * w * .36, y, z + b * w * .36], .26, .2, 0x6a4e36, 5)); // river hamlet on stilts
    L.push(piece(box(w * 1.25, .4, w * 1.25), 0x9a7a54, {x, y, z, ry}), piece(box(w * .8, 2.8, w * .8), 0xcdb48a, {x, y: y + 1.6, z, ry}), piece(cyl(.3, w * .84, 2.8, 4), roof, {x, y: y + 4.3, z, ry: ry + TAU / 8, shade: .14}), piece(box(w * .24, 1.9, w * .84), 0x5a4230, {x, y: y + 1.2, z, ry})); };
  hut(0, 0, 6.4, 4, 0xb8643c, 0); hut(9.6, 3, 5, 3, 0x4f8a86, .2); hut(-7.4, 6.6, 4.6, 3.4, 0xc89a3c, -.2); L.push(bar([3.4, 4, 1], [7, 3.2, 2.4], .5, .5, 0x9a7a54, 4), bar([-3.2, 4, 2.4], [-5.6, 3.5, 5], .5, .5, 0x9a7a54, 4), bar([0, 7, 0], [0, 15, 0], .22, .12, 0x6a4e36, 5), piece(box(3, 1.7, .12), 0xe0c050, {x: 1.6, y: 14, z: 0})); return one(L); });
kit('lm_lander', () => ({sway: 0, parts: [{geo: merge([ // abandoned survey lander
  piece(cyl(3.6, 4.4, 3, 8), 0xc8a24a, {y: 5, shade: .12}), piece(cyl(2.3, 3.2, 3.4, 10), 0xd8dce2, {y: 8.2, shade: .1}), piece(sph(2.3, 12, 7), 0xd8dce2, {y: 9.9, sy: .7}), piece(cyl(1.1, 2, 2.2, 10), 0x4a525e, {y: 2.6}), ...ring(4, a => { const c = Math.cos(a), s = Math.sin(a); return [bar([c * 3.6, 5.4, s * 3.6], [c * 7.4, .5, s * 7.4], .28, .24, 0x8a929c, 6), bar([c * 3, 3.8, s * 3], [c * 7, 1, s * 7], .18, .16, 0x8a929c, 5), piece(cyl(1.3, 1.5, .5, 9), 0x8a929c, {x: c * 7.5, y: .3, z: s * 7.5})]; }),
  bar([1.4, 10.4, 0], [2, 15, 0], .14, .08, 0x8a929c, 5), merge(bowl(1.9, 0xc8ccd2, 0xf0f3f6)).rotateZ(-.7).translate(2, 14.8, 0), piece(box(4.4, .16, 6), 0x3a5a9a, {x: -13, y: 1.9, z: 4, rz: .4}), bar([-13, 0, 4], [-13, 1.9, 4], .2, .2, 0x8a929c, 5), piece(box(1.8, 1.4, 1.4), 0xd8dce2, {x: 11, y: .8, z: 6, ry: .5})]), outline: true}, glowPart([piece(box(1.8, .7, .2), 0xffffff, {y: 8.8, z: 2.6})], 0x9adcff)]}));
kit('lm_horns', () => ({sway: 0, parts: [{geo: merge([ // spiral horns of an extinct sea giant
  ...[-1, 1].flatMap(k => { const P = [], r = []; for (let i = 0; i <= 10; i++) { const a = i * .3; P.push([k * (9 - 7.4 * Math.sin(a * .55) + i * .1), i * 2.2 - 1, 3.4 * Math.sin(a * 1.1) * k]); r.push(1.9 * (1 - i / 10.6) + .12); } return tube(P, r, k > 0 ? 0xd8b8e8 : 0xc8a4e0, 8); }), piece(blob(5, 1, .2, 690, .35), 0x5f4a8a, {y: .2, sx: 2})]), outline: true},
  glowPart([-1, 1].flatMap(k => [2, 4, 6, 8].map(i => { const a = i * .3; return piece(sph(2.02 * (1 - i / 10.6) + .16, 10, 3), 0xffffff, {x: k * (9 - 7.4 * Math.sin(a * .55) + i * .1), y: i * 2.2 - 1, z: 3.4 * Math.sin(a * 1.1) * k, sy: .16}); })), 0x7afff0)]}));
kit('lm_prism', () => ({sway: 0, parts: [{geo: merge([[0, 0, 24, 3, .04, .08], [4, 1.6, 15, 2, .16, -.42], [-3.8, 2, 13, 1.8, .3, .44], [.6, -4.2, 11, 1.7, -.46, 0], [-1.6, 4.8, 8, 1.3, .6, .1]].map(([x, z, h, r, rx, rz], i) => { const g = merge([piece(cyl(r, r * .72, h, 6), 0xffffff, {y: h / 2, shade: .3}), piece(cone(r, r * 2.3, 6), 0xffffff, {y: h + r * 1.15})]); return piece(g, [0xa8f4ff, 0xf0a8ec, 0xc4b0ff, 0xa8f4ff, 0xf0a8ec][i], {x, z, rx, rz, shade: .3}); })), outline: true}, glowPart(ring(9, a => [piece(cone(.42, 2.6, 5), 0xffffff, {x: Math.cos(a) * 7.4, y: 1, z: Math.sin(a) * 7.4, rx: Math.sin(a) * .4, rz: -Math.cos(a) * .4})]), 0x9af4ff)]}));
kit('lm_beacon', () => ({sway: 0, parts: [{geo: merge([ // mountain signal tower
  piece(cyl(3.6, 5, 11, 6), 0x8c9098, {y: 5.5, shade: .16}), piece(cyl(4.7, 3.7, 1.5, 6), 0x74787f, {y: 11.6}), ...ring(6, a => [piece(box(1.5, 1.5, 1), 0x8c9098, {x: Math.cos(a) * 3.9, y: 13, z: Math.sin(a) * 3.9, ry: 1.57 - a})]), piece(cyl(1.9, 1.1, 1.6, 8), 0x4a4440, {y: 13.4}), piece(cyl(5.1, 5.6, 1, 6), 0xf2f7fb, {y: .4}), piece(box(1.8, 3, .5), 0x4e3d30, {y: 1.9, z: 4.2, rx: -.12})]), outline: true}, glowPart([piece(cone(1.3, 3.8, 7), 0xffffff, {y: 15.6})], 0xffb04a)]}));

// [radius, height, metal] for the game's feature list
export const MARK = {lm_mill: [5, 17, 30], lm_stones: [11, 8, 30], lm_temple: [9, 16, 60], lm_light: [5, 28, 60], lm_wreck: [8, 13, 40], lm_ribs: [8, 9, 20], lm_dish: [8, 21, 180], lm_arch: [12, 16, 40], lm_hoodoo: [7, 17, 30], lm_ice: [8, 19, 10], lm_fangs: [8, 16, 40], lm_oldtree: [7, 24, 0], lm_hollow: [6, 17, 0], lm_bottle: [6, 17, 0], lm_stilts: [9, 15, 40], lm_lander: [8, 15, 160], lm_horns: [9, 22, 40], lm_prism: [7, 28, 60], lm_beacon: [5, 18, 40]};
