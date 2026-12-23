// Vex Collective land units, round 4: hover vehicles redesigned so that every tier has its own silhouette from the game camera.
// Owned by the units agent. All designs are original to Steel Horizon.
import {P, G, loft, wing, fin, lathe, cyl, sph, cap, tor, barrel} from './lib.js';
import {V3, muzzle, gc, at, merged, rod, gait} from './land_a.js';
import {vLeg, vTurret, hoverAnim, washMat, M, GR, AU, D, ME, M2, GL, GLY, CAN} from './land_v.js';
import {vGun, vTubes, triTracks} from './land2_v.js';

const both = f => [-1, 1].flatMap(f);
// flat part mirrored to both sides from one [x, z] outline
const wings = (pts, th, y, dih = 0) => both(s => { const p = pts.map(([a, c]) => [a * s, c]); return at(wing(s < 0 ? p.reverse() : p, th), 0, y, 0, 0, 0, s * dih); });
function wash(g, w, l, z = 0) { const m = P(g, gc('wash', () => cyl(1, 1, .04, 36)), washMat(), 0, .03, z); m.scale.set(w, 1, l); m.castShadow = false; }
// hover pods: [x, z, length, width, height], x mirrored unless 0. Graphite shell, gold band, glowing keel
function pods(b, key, y, list) {
  const all = f => list.flatMap(q => (q[0] ? [-1, 1] : [1]).map(s => f(s * q[0], ...q.slice(1))));
  P(b, merged('V5p5s' + key, () => all((x, z, l, w, h) => at(loft([{z: -l / 2, w: w * .5, h: h * .5}, {z: -l * .38, w, h, n: 2.6, tt: .25}, {z: l * .22, w, h, n: 2.6, tt: .25}, {z: l / 2, w: w * .3, h: h * .35, y: -h * .05}], 20), x, y, z))), GR());
  P(b, merged('V5p5g' + key, () => all((x, z, l, w, h) => at(loft([{z: -l * .34, w: w * 1.04, h: h * .13, y: h * .16, n: 4}, {z: l * .2, w: w * 1.04, h: h * .13, y: h * .16, n: 4}], 14), x, y, z))), AU());
  P(b, merged('V5p5l' + key, () => all((x, z, l, w, h) => at(loft([{z: -l * .34, w: w * .66, h: .08, y: -h * .5, n: 4}, {z: l * .2, w: w * .66, h: .08, y: -h * .5, n: 4}], 12), x, y, z))), GL());
  P(b, merged('V5p5e' + key, () => all((x, z, l, w, h) => at(cyl(h * .22, h * .18, .16, 12), x, y, z - l / 2 - .02, Math.PI / 2))), GLY());
}

// T1 light hover tank: needle dart on two tail pods, tall tail blade, one slim rail
export function light_tank() {
  const g = G(), b = G(); wash(g, 1.9, 3.1, -.3); g.add(b); const y = 1.0;
  P(b, loft([{z: -2.6, w: .9, h: .5, y: y + .3}, {z: -2.0, w: 1.45, h: .85, y: y + .35, tt: .35, n: 2.6}, {z: .2, w: 1.5, h: .85, y: y + .33, tt: .4, n: 2.6}, {z: 2.2, w: .85, h: .5, y: y + .2, tt: .4}, {z: 3.7, w: .12, h: .12, y: y + .08}]), M());
  P(b, loft([{z: -1.9, w: .9, h: .1, y: y + .78, n: 4}, {z: .2, w: .9, h: .1, y: y + .75, n: 4}, {z: 1.9, w: .45, h: .08, y: y + .46, n: 4}]), GR());
  P(b, merged('V5l5w', () => [...wings([[.4, -.5], [1.7, -1.5], [1.7, -2.3], [.4, -2.1]], .2, y + .3), ...wings([[.3, 2.4], [1.15, 1.75], [1.15, 1.45], [.35, 1.6]], .12, y + .22)]), AU());
  pods(b, 'l', y + .1, [[1.75, -1.75, 2.7, .72, .62]]);
  P(b, merged('V5l5k', () => [at(loft([{z: -1.6, w: .7, h: .08, n: 4}, {z: 2.0, w: .4, h: .08, n: 4}], 12), 0, y - .1)]), GL());
  P(b, fin([[0, -1.0], [1.55, -2.5], [1.6, -3.1], [0, -2.5]], .16), M2(), 0, y + .7);
  P(b, merged('V5l5h', () => both(s => [at(cap(.04, .4), s * .2, y + .26, 2.8, Math.PI / 2, 0, s * .26)])), GLY());
  const T = vTurret(b, {w: 1.25, l: 1.7, h: .55, y: y + .74, z: .1, kind: 'rail', blen: 2.6, cal: .09, mat: GR(), fin: false});
  g.userData = {muzzle: T.mzs[0], turret: T.tur, barrel: T.bar, anim: t => { hoverAnim(b, 2.6)(t); T.tur.rotation.y = Math.sin(t * .8) * .5; }};
  return g;
}

// T2 battle hover tank: two long prongs with open air between them, turret on the bridge, twin rails in the gap
export function main_tank() {
  const g = G(), b = G(); wash(g, 3.0, 4.6); g.add(b); const y = 1.05;
  P(b, merged('V5m5h', () => both(s => [at(loft([{z: -4.0, w: .7, h: .55, y: 0}, {z: -3.4, w: 1.35, h: 1.0, y: 0, n: 2.7, tt: .3}, {z: 1.2, w: 1.3, h: .95, y: 0, n: 2.7, tt: .35}, {z: 3.6, w: .75, h: .55, y: -.08, tt: .3}, {z: 5.0, w: .1, h: .14, y: -.18}]), s * 1.72, y + .35, 0, 0, s * .035)])), M());
  P(b, merged('V5m5g', () => both(s => [at(loft([{z: -3.0, w: .72, h: .1, n: 4}, {z: 1.2, w: .72, h: .1, n: 4}, {z: 3.2, w: .36, h: .08, y: -.24, n: 4}]), s * 1.72, y + .83, 0, 0, s * .035)])), GR());
  P(b, merged('V5m5a', () => both(s => [at(loft([{z: -3.0, w: .1, h: .3, n: 4}, {z: 3.0, w: .1, h: .2, n: 4}]), s * 2.36, y + .42, 0, 0, s * -.05), at(fin([[0, -2.4], [1.3, -3.7], [1.3, -4.3], [0, -3.8]], .16), s * 1.95, y + .7, 0, 0, 0, s * -.4)])), AU());
  P(b, merged('V5m5k', () => both(s => [at(loft([{z: -3.2, w: .85, h: .08, n: 4}, {z: 2.6, w: .6, h: .08, n: 4}]), s * 1.74, y - .14, 0)])), GL());
  P(b, loft([{z: -3.7, w: 2.4, h: .5, y: y + .35, n: 3}, {z: -3.1, w: 2.8, h: .85, y: y + .4, n: 3}, {z: .1, w: 2.8, h: .8, y: y + .4, n: 3}, {z: .8, w: 2.3, h: .4, y: y + .35, n: 3}]), M2());
  P(b, merged('V5m5e', () => both(s => [at(cyl(.26, .2, .5, 14), s * .5, y + .4, -3.75, Math.PI / 2)])), D()); P(b, merged('V5m5eg', () => both(s => [at(cyl(.18, .18, .05, 12), s * .5, y + .4, -4.02, Math.PI / 2), at(cap(.045, .5), s * 1.86, y + .22, 4.1, Math.PI / 2, 0, 0)])), GLY());
  const T = vTurret(b, {w: 2.1, l: 2.8, h: .8, y: y + .78, z: -1.6, kind: 'rail', blen: 4.6, cal: .115, twin: .36});
  g.userData = {muzzle: T.mzs[0], muzzles: T.mzs, turret: T.tur, barrel: T.bar, anim: t => { hoverAnim(b)(t); T.tur.rotation.y = Math.sin(t * .7) * .4; }};
  return g;
}

// T2 heavy hover tank: round shell on four splayed lift discs, ringed plasma mortar-cannon
export function heavy_tank() {
  const g = G(), b = G(); wash(g, 4.3, 4.6); g.add(b); const y = 1.25;
  const spots = [[2.95, 2.75], [2.95, -2.75]];
  P(b, merged('V5h5s', () => spots.flatMap(([x, z]) => both(s => [rod(V3(s * 1.0, y + .75, z * .4), V3(s * x, y + .35, z), .36, 12)]))), ME());
  P(b, merged('V5h5d', () => spots.flatMap(([x, z]) => both(s => [at(lathe([[0, -.5], [1.0, -.5], [1.42, -.1], [1.42, .15], [1.05, .5], [.5, .62], [0, .64]], 26), s * x, y + .1, z)]))), GR());
  P(b, merged('V5h5r', () => spots.flatMap(([x, z]) => both(s => [at(tor(1.42, .1, 30), s * x, y + .13, z, Math.PI / 2)]))), AU());
  P(b, merged('V5h5g', () => spots.flatMap(([x, z]) => both(s => [at(cyl(.95, .9, .08, 24), s * x, y - .42, z), at(cyl(.3, .3, .08, 14), s * x, y + .74, z)]))), GL());
  P(b, loft([{z: -4.3, w: 1.0, h: .7, y: y + .6}, {z: -3.4, w: 2.8, h: 1.3, y: y + .65, tt: .4, n: 2.4}, {z: -.8, w: 4.1, h: 1.7, y: y + .7, tt: .45, n: 2.4}, {z: 1.8, w: 3.5, h: 1.4, y: y + .62, tt: .45, n: 2.4}, {z: 3.8, w: 1.9, h: .8, y: y + .45, tt: .4}, {z: 4.7, w: .7, h: .3, y: y + .3}]), M());
  P(b, merged('V5h5p', () => [...both(s => [0, 1].map(i => at(loft([{z: -1.0, w: .75, h: .12, n: 4}, {z: .9, w: .6, h: .12, n: 4}]), s * 1.35, y + 1.18 - i * .1, -2.0 + i * 2.6, .02, 0, s * -.45)))]), GR());
  P(b, merged('V5h5f', () => both(s => [at(fin([[0, -2.0], [1.2, -3.9], [1.2, -4.6], [0, -3.7]], .18), s * .8, y + 1.0, 0, 0, 0, s * -.5)])), AU());
  P(b, merged('V5h5h', () => both(s => [at(cap(.06, .6), s * .62, y + .5, 4.05, Math.PI / 2 + .15, 0, s * .55)])), GLY());
  const T = vTurret(b, {w: 2.7, l: 3.1, h: 1.15, y: y + 1.42, z: -.5, kind: 'plasma', blen: 4.5, cal: .33, rings: 4, mat: M2(), fin: false});
  const mzs = [...T.mzs];
  P(T.tur, merged('V5h5m', () => both(s => [at(loft([{z: -1.1, w: .4, h: .6, tt: .3, n: 2.6}, {z: .6, w: .4, h: .6, tt: .3, n: 2.6}, {z: .9, w: .25, h: .35}]), s * 1.4, .5, 0)])), GR()); P(T.tur, merged('V5h5n', () => both(s => [at(barrel(.06, 1.1, 8), s * 1.4, .5, .8)])), ME());
  for (const s of [-1, 1]) mzs.push(muzzle(T.tur, s * 1.4, .5, 2.0));
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T.tur, barrel: T.bar, anim: t => { hoverAnim(b, 1.6)(t); T.tur.rotation.y = Math.sin(t * .5) * .35; }};
  return g;
}

// T3 super hover tank: hammerhead. A wide forward wing carries the side turrets, engine nacelles trail behind
export function super_tank() {
  const g = G(), b = G(); wash(g, 5.0, 8.2); g.add(b); const y = 1.5;
  P(b, loft([{z: -7.8, w: 1.6, h: 1.0, y: y + 1.0}, {z: -6.8, w: 3.6, h: 1.9, y: y + 1.0, tt: .35, n: 2.6}, {z: -1.0, w: 4.4, h: 2.2, y: y + 1.0, tt: .4, n: 2.6}, {z: 4.0, w: 3.8, h: 1.8, y: y + .9, tt: .4, n: 2.6}, {z: 7.0, w: 2.2, h: 1.0, y: y + .7, tt: .35}, {z: 8.4, w: .5, h: .3, y: y + .5}]), M());
  P(b, loft([{z: -6.4, w: 2.4, h: .16, y: y + 1.98, n: 4}, {z: -1.0, w: 2.6, h: .16, y: y + 2.1, n: 4}, {z: 4.2, w: 2.1, h: .14, y: y + 1.75, n: 4}, {z: 6.6, w: 1.0, h: .1, y: y + 1.2, n: 4}]), GR());
  // hammer wing
  P(b, merged('V5s5w', () => wings([[1.2, 6.4], [4.4, 5.7], [5.2, 4.6], [5.2, 3.0], [4.2, 2.4], [1.2, 1.2]], .95, y + .75)), M2());
  P(b, merged('V5s5t', () => wings([[1.6, 6.62], [4.5, 5.98], [5.45, 4.7], [5.45, 3.0], [5.15, 3.0], [5.1, 4.5], [4.3, 5.5], [1.6, 6.2]], .3, y + .8)), AU());
  P(b, merged('V5s5d', () => both(s => [at(cyl(1.1, 1.0, .5, 26), s * 3.8, y + .28, 4.0)])), GR()); P(b, merged('V5s5dg', () => both(s => [at(cyl(.85, .8, .1, 24), s * 3.8, y - .0, 4.0)])), GL());
  // nacelles on swept struts
  P(b, merged('V5s5s', () => wings([[1.6, -2.0], [4.0, -3.6], [4.0, -5.4], [1.6, -4.6]], .5, y + .7)), M2());
  pods(b, 's', y + .6, [[4.2, -4.4, 6.4, 1.6, 1.5]]);
  P(b, merged('V5s5f', () => both(s => [at(fin([[0, -4.8], [2.2, -7.0], [2.2, -7.9], [0, -7.0]], .24), s * 4.2, y + 1.1, 0, 0, 0, s * -.35), at(fin([[0, -5.0], [1.5, -6.8], [1.5, -7.6], [0, -6.8]], .2), s * 1.2, y + 1.7, 0, 0, 0, s * -.2)])), AU());
  P(b, merged('V5s5e', () => both(s => [at(cyl(.55, .42, .7, 18), s * .8, y + 1.0, -7.4, Math.PI / 2)])), D()); P(b, merged('V5s5eg', () => [...both(s => [at(cyl(.38, .38, .06, 16), s * .8, y + 1.0, -7.77, Math.PI / 2)]), at(loft([{z: -6, w: 1.8, h: .1, n: 4}, {z: 5.6, w: 1.4, h: .1, n: 4}]), 0, y - .08)]), GL());
  P(b, merged('V5s5h', () => both(s => [at(cap(.08, .9), s * .6, y + .75, 7.5, Math.PI / 2 + .1, 0, s * .55)])), GLY());
  const T = vTurret(b, {w: 3.9, l: 5.0, h: 1.6, y: y + 2.0, z: -1.9, kind: 'rail', blen: 6.6, cal: .19, twin: .72, mat: M2()});
  for (const s of [-1, 1]) P(T.bar, loft([{z: -.3, w: .18, h: .5, n: 4}, {z: 5.6, w: .18, h: .5, n: 4}]), D(), s * .2, .48, 0);
  P(T.bar, cap(.07, 4.8), GL(), 0, .48, 2.9, Math.PI / 2);
  const aa = vTurret(T.tur, {w: 1.2, l: 1.5, h: .6, y: 1.5, z: -.9, kind: 'gun', blen: 1.7, cal: .075, twin: .17, pitch: -.65, fin: false});
  const sec = [], sm = [];
  for (const s of [-1, 1]) { const q = vTurret(b, {w: 1.5, l: 1.9, h: .75, y: y + 1.15, z: 3.8, kind: 'gun', blen: 2.0, cal: .1, twin: .2, fin: false}); q.tur.position.x = s * 3.8; sec.push(q.tur); sm.push(...q.mzs); }
  g.userData = {muzzle: T.mzs[0], muzzles: [...T.mzs, muzzle(T.bar, 0, .48, 5.7), ...sm, ...aa.mzs], turret: T.tur, turrets: [...sec, aa.tur], barrel: T.bar, anim: t => {
    hoverAnim(b, 1.2)(t); T.tur.rotation.y = Math.sin(t * .3) * .3; sec.forEach((s, i) => { s.rotation.y = Math.sin(t * .8 + i * 2.4) * .6; }); aa.tur.rotation.y = Math.sin(t * .9) * 1.2;
  }};
  return g;
}

// T3 sea-floor crawler: broad flat body between six track pods, twin tail sails and a gaping four-tube bow
export function heavy_amphibious_tank() {
  const g = G(), y = 2.6;
  triTracks(g, 1.2, 1.15, [[-3.7, 4.4], [3.7, 4.4], [-4.3, 0], [4.3, 0], [-3.7, -4.4], [3.7, -4.4]]);
  P(g, merged('V5ha5x', () => both(s => [[4.4, 3.7], [0, 4.3], [-4.4, 3.7]].map(([z, x]) => rod(V3(s * 1.4, y + .1, z * .75), V3(s * (x - .3), 1.85, z), .34, 14)))), ME());
  P(g, loft([{z: -7.2, w: 1.6, h: .9, y: y + .2}, {z: -5.6, w: 4.2, h: 1.8, y, tt: .3, n: 2.6}, {z: -1.0, w: 5.6, h: 2.1, y, tt: .35, n: 2.6}, {z: 3.6, w: 5.2, h: 1.9, y, tt: .35, n: 2.6}, {z: 6.2, w: 4.2, h: 1.4, y: y - .1, n: 3, tt: .2}, {z: 6.8, w: 3.6, h: 1.1, y: y - .1, n: 3}]), M());
  P(g, loft([{z: -4.8, w: 2.4, h: .18, y: y + .88, n: 4}, {z: 3.4, w: 3.0, h: .18, y: y + .96, n: 4}, {z: 5.6, w: 2.4, h: .14, y: y + .62, n: 4}]), GR());
  P(g, merged('V5ha5m', () => [...wings([[2.3, 3.0], [3.3, 1.5], [3.3, -1.5], [2.3, -3.0]], .3, y + .3)]), AU());
  P(g, loft([{z: 5.7, w: 4.3, h: .24, y: y + .48, n: 5}, {z: 7.2, w: 3.9, h: .2, y: y + .34, n: 5}]), AU()); // brow over the tubes
  const t = [-1, 1].map(s => [vTubes(g, 1, .34, 2.4, s * 1.35, y - .15, 5.0), vTubes(g, 1, .34, 2.4, s * .46, y - .15, 5.0)]).flat();
  P(g, merged('V5ha5e', () => both(s => [0, 1, 2].map(i => at(sph(.17, 10, 8), s * 2.3, y + .42, 2.6 + i * .85)))), GL());
  P(g, merged('V5ha5s', () => both(s => [at(fin([[0, -2.6], [2.8, -5.0], [3.0, -5.6], [2.8, -6.6], [0, -5.8]], .5), s * 1.5, y + .55, 0, 0, 0, s * -.42)])), M2());
  P(g, merged('V5ha5n', () => both(s => [at(cyl(.17, .2, 1.5, 12), s * 2.55, y + 3.5, -5.7), at(cap(.22, .35, 12), s * 2.55, y + 4.25, -5.55, Math.PI / 2)])), ME());
  P(g, merged('V5ha5r', () => both(s => [at(lathe([[.7, -.3], [.86, -.3], [.92, 0], [.82, .34], [.7, .34], [.7, -.3]], 26), s * 1.0, y + .1, -6.8, Math.PI / 2)])), GR());
  const rot = [-1, 1].map(s => { const r = G(); r.position.set(s * 1.0, y + .1, -6.8); g.add(r); P(r, merged('V5hvrb', () => [at(sph(.2, 10, 8)), at(barrel(.1, 1.8, 8)), ...[0, 1, 2, 3, 4].map(i => at(at(wing([[-.14, .08], [.1, .08], [.26, .66], [-.16, .66]], .07), 0, 0, 0, Math.PI / 2 + .4), 0, 0, 0, 0, 0, i * 1.257))]), AU()); return r; });
  const T = vGun(g, {w: 2.9, l: 4.0, h: 1.2, y: y + .95, z: -.6, n: 2, gap: .85, cal: .19, blen: 5.4, mat: GR(), fins: false}); P(g, tor(1.3, .18, 30), D(), 0, y + 1.0, -.6, Math.PI / 2);
  const mg = G(); mg.position.set(0, 1.18, -.6); T.tur.add(mg); P(mg, merged('V5ha5g', () => [at(cyl(.3, .36, .3, 14), 0, .1), at(loft([{z: -.45, w: .4, h: .4}, {z: .3, w: .45, h: .42}, {z: .5, w: .25, h: .25}], 14), 0, .4)]), D()); P(mg, merged('V5ha5gb', () => both(s => [at(barrel(.05, 1.2, 8), s * .12, .42, .3)])), ME());
  g.userData = {muzzle: T.mzs[0], muzzles: [...T.mzs, ...t, muzzle(mg, 0, .42, 1.6)], turret: T.tur, turrets: [mg], barrel: T.bar, anim: k => { T.tur.rotation.y = Math.sin(k * .5) * .4; mg.rotation.y = Math.sin(k) * .9; for (const r of rot) r.rotation.z = k * 7; }};
  return g;
}

// T2 hover howitzer: thin spine on three pods set in a triangle, gun carried high at the back
export function artillery_vehicle() {
  const g = G(), b = G(); wash(g, 3.4, 4.8); g.add(b); const y = 1.1;
  P(b, loft([{z: -3.6, w: 1.2, h: .8, y: y + .6}, {z: -2.8, w: 2.0, h: 1.1, y: y + .6, tt: .3, n: 2.6}, {z: -.6, w: 1.7, h: 1.0, y: y + .55, tt: .35, n: 2.6}, {z: 1.6, w: .95, h: .7, y: y + .45, tt: .3}, {z: 4.4, w: .8, h: .55, y: y + .35, tt: .3}]), M());
  P(b, merged('V5a5w', () => wings([[.6, -.4], [2.9, -2.0], [2.9, -3.6], [.6, -2.8]], .34, y + .5)), M2());
  pods(b, 'a', y + .2, [[3.0, -2.6, 3.6, .95, .85], [0, 3.6, 3.0, 1.35, .8]]);
  P(b, sph(.42, 16, 12), CAN(), 0, y + .72, 2.5).scale.set(.85, .7, 1.5);
  P(b, merged('V5a5f', () => both(s => [at(fin([[0, -2.4], [1.1, -3.7], [1.1, -4.2], [0, -3.7]], .14), s * 3.0, y + .5, 0, 0, 0, s * -.3)])), AU());
  const T = G(); T.position.set(0, y + 1.05, -1.9); b.add(T);
  P(T, lathe([[0, 0], [1.0, 0], [.85, .3], [.5, .5], [0, .52]], 24), D());
  P(T, merged('V5a5y', () => both(s => [at(loft([{z: -.9, w: .28, h: .7, y: .5, tt: .3}, {z: 0, w: .34, h: 1.5, y: .9, tt: .3, n: 2.6}, {z: .7, w: .24, h: .6, y: .8}]), s * .66, 0, 0), at(fin([[.6, .3], [1.7, -.8], [1.7, -1.2], [.6, -.7]], .12), s * .82, 0, 0, 0, 0, s * -.35)])), GR());
  const bar = G(); bar.position.set(0, 1.15, 0); bar.rotation.x = -.5; T.add(bar);
  P(bar, loft([{z: -2.0, w: .5, h: .5}, {z: -1.5, w: .95, h: .95, n: 2.6}, {z: .5, w: .95, h: .95, n: 2.6}, {z: 1.0, w: .6, h: .6}]), M());
  P(bar, merged('V5a5b', () => [at(barrel(.21, 6.4)), at(barrel(.3, 2.0))]), ME()); P(bar, merged('V5a5r', () => [1.6, 2.5, 3.4, 4.3, 5.2].map((z, i) => at(tor(.42 - i * .02, .085, 20), 0, 0, z))), GL());
  P(bar, lathe([[.14, 0], [.3, 0], [.44, .3], [.34, .62], [.16, .66], [.14, 0]], 20), D(), 0, 0, 6.05, Math.PI / 2);
  g.userData = {muzzle: muzzle(bar, 0, 0, 6.85), turret: T, barrel: bar, anim: t => { hoverAnim(b, 1.8)(t); T.rotation.y = Math.sin(t * .35) * .3; bar.rotation.x = -.5 + Math.sin(t * .6) * .07; }};
  return g;
}

// ---- tier 1 anti-air (all four share one sign: a fan of slim gold-tipped barrels, open like a V against the sky) ----
// gold-tipped needle gun along +z, merged for several positions [x, y, yaw]
function needles(par, key, len, list) {
  P(par, merged('V5nb' + key, () => list.flatMap(([x, y, a]) => [at(at(barrel(.075, len, 8)), x, y, 0, 0, a), at(at(barrel(.14, len * .3, 8)), x, y, 0, 0, a)])), D());
  P(par, merged('V5nt' + key, () => list.map(([x, y, a]) => at(at(loft([{z: 0, w: .2, h: .2}, {z: .14, w: .3, h: .3}, {z: .55, w: .22, h: .22}], 12), 0, 0, len - .3), x, y, 0, 0, a))), AU());
  P(par, merged('V5ng' + key, () => list.flatMap(([x, y, a]) => [.45, .62].map(f => at(at(tor(.14, .04, 12), 0, 0, len * f), x, y, 0, 0, a)))), GL());
  return list.map(([x, y, a]) => { const m = muzzle(par, x + Math.sin(a) * (len + .35), y, Math.cos(a) * (len + .35)); m.rotation.y = a; return m; });
}
// T1 flak strider: small hunched body, a splayed fan of four needle barrels rising from its back
export function flak_bot() {
  const g = G(), body = G(); g.add(body);
  const legs = both(s => [vLeg(body, s * .72, 2.5, .72)]);
  const T = G(); T.position.y = 2.75; body.add(T);
  P(T, loft([{z: -1.3, w: .6, h: .5, y: .1, tt: .2}, {z: -.7, w: 1.5, h: 1.0, y: .1, tt: .3, n: 2.5}, {z: .5, w: 1.4, h: .95, y: .05, tt: .35, n: 2.5}, {z: 1.4, w: .3, h: .25, y: -.1}]), M());
  P(T, merged('V5fbe', () => both(s => [at(cap(.06, .32, 8), s * .28, .08, 1.05, 0, s * .75, Math.PI / 2)])), GL());
  P(T, merged('V5fbr', () => [at(lathe([[0, 0], [.62, 0], [.55, .28], [.3, .42], [0, .44]], 20), 0, .45, -.25)]), GR());
  const bar = G(); bar.position.set(0, .95, -.25); bar.rotation.x = -1.3; T.add(bar);
  P(bar, merged('V5fbk', () => [at(loft([{z: -.6, w: .5, h: .4}, {z: -.2, w: 1.3, h: .6, n: 2.6}, {z: .45, w: 1.5, h: .5, n: 2.6}, {z: .6, w: 1.2, h: .3}], 18))]), GR());
  const mzs = needles(bar, 'f', 2.7, [[-.5, 0, -.42], [-.18, 0, -.14], [.18, 0, .14], [.5, 0, .42]]);
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T, barrel: bar, anim: (t, w = 1) => { T.rotation.y = Math.sin(t * .9) * .25; gait(body, legs, t, 3.9, .34, w, true); bar.rotation.x = -1.3 + Math.sin(t * 1.3) * .1; }};
  return g;
}
// T1 anti-air skiff: one keel, two outrigger floats and a tall yoke with two long guns in a V
export function aa_buggy() {
  const g = G(), b = G(); wash(g, 2.0, 2.9); g.add(b); const y = .9;
  P(b, loft([{z: -2.7, w: .5, h: .4, y: y + .3}, {z: -2.0, w: 1.1, h: .7, y: y + .3, tt: .3, n: 2.6}, {z: .4, w: 1.1, h: .7, y: y + .3, tt: .35, n: 2.6}, {z: 2.0, w: .7, h: .4, y: y + .2, tt: .3}, {z: 3.2, w: .1, h: .1, y: y + .1}]), M());
  pods(b, 'bg', y + .05, [[1.6, .5, 3.2, .55, .5]]);
  P(b, merged('V5bgw', () => both(s => [rod(V3(s * .3, y + .3, .9), V3(s * 1.5, y + .15, .9), .11, 8), rod(V3(s * .3, y + .3, -.5), V3(s * 1.5, y + .15, -.5), .11, 8)])), ME());
  P(b, merged('V5bgk', () => [at(loft([{z: -1.6, w: .6, h: .08, n: 4}, {z: 1.4, w: .4, h: .08, n: 4}], 12), 0, y - .08), at(cyl(.16, .16, .06, 12), 0, y + .3, -2.72, Math.PI / 2)]), GL());
  P(b, sph(.42, 14, 10), CAN(), 0, y + .55, .9).scale.set(.85, .75, 1.6);
  const T = G(); T.position.set(0, y + .62, -1.1); b.add(T);
  P(T, merged('V5bgt', () => [at(lathe([[0, 0], [.55, 0], [.42, .22], [.18, .4], [.16, 1.0], [0, 1.0]], 18))]), D());
  P(T, merged('V5bgy', () => both(s => [at(fin([[.7, .3], [1.0, .1], [1.75, -.5], [1.75, -.85], [.7, -.4]], .12), s * .26, 0, 0, 0, 0, s * -.35)])), AU());
  const bar = G(); bar.position.set(0, 1.15, 0); bar.rotation.x = -1.3; T.add(bar);
  P(bar, merged('V5bgh', () => [at(loft([{z: -.8, w: .3, h: .3}, {z: -.4, w: .8, h: .55, n: 2.6}, {z: .35, w: .9, h: .5, n: 2.6}, {z: .55, w: .7, h: .3}], 18))]), M());
  const mzs = needles(bar, 'b', 3.2, [[-.26, 0, -.03], [.26, 0, .03]]);
  g.userData = {muzzle: mzs[0], muzzles: mzs, turret: T, barrel: bar, anim: t => { hoverAnim(b, 3)(t); T.rotation.y = Math.sin(t * 1.1) * .7; bar.rotation.x = -1.3 + Math.sin(t * 1.4) * .12; }};
  return g;
}
