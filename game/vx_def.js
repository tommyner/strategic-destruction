// Vex Collective defences redesigned in round 4, so that every gun has its own outline: tripod helm, keel tower, open lance frame, sounding raft.
// Conventions: faces +z, ground (or waterline) at y = 0. Negative barrel.rotation.x raises the gun.
import * as THREE from 'three';
import {P, G, loft, cyl, sph, barrel, tor} from './lib.js';
import {plate, ext, cached, merge, box, beam} from './factories_a.js';
import {mz, pingRing} from './defense_a.js';
import {M, GR, AU, D, ME, GL, DR, mir, side, facet, ringG, around} from './vx_kit.js';

const rails = (par, x, len, h, gap, w, r, n) => { // open rail gun along +z: two prongs, inner rod, hex coils
  P(par, cached(`rl${len},${h},${gap}`, () => merge([-1, 1].map(s => [loft([{z: 0, w, h, n: 4}, {z: len * .92, w: w * .95, h, n: 4}, {z: len, w: w * .4, h: h * .5, n: 4}], 10), s * gap, 0, 0]))), D(), x);
  P(par, barrel(gap * .42, len * .88, 8), ME(), x);
  P(par, cached(`rc${len},${r},${n}`, () => merge(Array.from({length: n}, (_, i) => [new THREE.TorusGeometry(r, r * .16, 5, 6), 0, 0, len * (.24 + .6 * i / Math.max(1, n - 1))]))), GL(), x); };

// Fang: a faceted helm on three splayed feet, one rail through a split face shield. 6.5x6.5
export function cannon_turret() {
  const g = G(); P(g, cached('dcb', () => facet([[0, 0], [2.1, 0], [2.0, .6], [1.5, 1.15], [0, 1.15]], 6)), GR()); P(g, ringG(2.02, .1, 6), GL(), 0, .62);
  P(g, cached('dcl', () => merge([0, 1, 2].map(i => { const a = Math.PI + i * Math.PI * 2 / 3; return [side([[1.2, .1], [3, .1], [3.1, .45], [1.3, 1.1]], .9, .08), 0, 0, 0, 0, a]; }))), M()); P(g, cached('dcf', () => around(plate(1.3, 1, .5, 0, .3), 3, 2.85, 0, Math.PI)), AU());
  const tur = G(); tur.position.y = 1.15; g.add(tur); P(tur, cached('dch', () => facet([[0, 0], [1.6, 0], [1.95, .5], [1.75, 1.25], [.9, 1.95], [0, 2.05]], 8)), M()); P(tur, ringG(1.66, .12, 8), AU(), 0, .16); P(tur, cached('dcs', () => side([[-2.1, .5], [-.6, 1.4], [-1.7, 2.9], [-2.5, 2.9]], .3, .07)), GR());
  const bar = G(); bar.position.set(0, .85, 1.1); tur.add(bar); mir(s => P(bar, cached('dcp' + s, () => ext([[s * .4, -.75], [s * 1.5, -.35], [s * 1.75, .55], [s * .95, 1.0], [s * .4, .6]], .3, .07)), DR(), 0, 0, .75, 0, s * .4)); P(bar, plate(1.0, 1.7, .9, 0, .2), GR(), 0, -.45, .1); rails(bar, 0, 4.7, .5, .26, .2, .46, 3);
  g.userData = {muzzle: mz(bar, 0, 0, 4.8), turret: tur, barrel: bar, footprint: [6.5, 6.5], anim: t => { tur.rotation.y = Math.sin(t * .8) * .8; bar.rotation.x = -.05 + Math.sin(t * 1.2) * .06; }};
  return g;
}

// Scourge: a tall keel between two outboard twin-coil guns, on a square bastion with four corner blades. 9.5x9.5
export function heavy_cannon_turret() {
  const g = G(); P(g, plate(9.2, 9.2, .9, 0, 2.3), GR()); P(g, plate(9.4, 9.4, .3, 0, 2.4), AU(), 0, .15); P(g, cached('dhp', () => facet([[0, 0], [3.5, 0], [3.2, 1.0], [2.6, 1.3], [0, 1.3]], 8)), DR(), 0, .85);
  P(g, cached('dhb', () => merge([-1, 1].flatMap(s => [-1, 1].map(q => [side([[-.8, 0], [.9, 0], [1.5, 1.9], [.9, 2.6]], .5, .08), s * 2.6, .8, q * 2.6, 0, Math.atan2(s, q)])))), M()); P(g, cached('dhg', () => around(box(1.8, .1, .2), 4, 4.2, .92)), GL());
  const tur = G(); tur.position.y = 2.15; g.add(tur); P(tur, cached('dht', () => cyl(2.3, 2.5, .4, 8)), D(), 0, .2);
  P(tur, cached('dhk', () => side([[-3, .3], [2.4, .3], [2.7, 1.2], [1.3, 2.4], [-.6, 3.1], [-2.2, 5], [-3.2, 5], [-3.4, 2]], 1.5, .2)), M()); P(tur, cached('dhe', () => merge([[beam([0, 1.25, 2.72], [0, 2.45, 1.4], .3)], [beam([0, 2.45, 1.4], [0, 3.15, -.5], .3)], [beam([0, 3.15, -.5], [0, 5.05, -2.1], .3)]])), AU()); P(tur, cached('dhv', () => merge([-1, 1].flatMap(s => [0, 1, 2].map(i => [box(.12, .22, 1), s * .77, 1.4 + i * .55, -1.6 - i * .2])))), GL());
  const bar = G(); bar.position.set(0, 1.55, .2); tur.add(bar); P(bar, cached('dhx', () => cyl(.5, .5, 3.4, 8).rotateZ(Math.PI / 2)), ME()); const muzzles = [];
  mir(s => { P(bar, cached('dhh', () => loft([{z: -2.4, w: .9, h: .9, n: 4}, {z: -1.8, w: 1.5, h: 1.5, n: 4}, {z: 1.6, w: 1.5, h: 1.5, n: 4}, {z: 2.3, w: 1, h: 1, n: 4}], 12)), GR(), s * 1.95); P(bar, cached('dhc', () => side([[-2.1, .5], [1.9, .5], [1.2, 1.15], [-1.6, 1.15]], 1.2, .1)), DR(), s * 1.95); const q = G(); q.position.set(s * 1.95, 0, 2); bar.add(q); rails(q, 0, 5.1, .62, .3, .24, .56, 4); muzzles.push(mz(bar, s * 1.95, 0, 7.4)); });
  g.userData = {muzzle: muzzles[0], muzzles, turret: tur, barrel: bar, footprint: [9.5, 9.5], anim: t => { tur.rotation.y = Math.sin(t * .6) * .7; bar.rotation.x = -.07 + Math.sin(t) * .06; }};
  return g;
}

// Lance: a bare accelerator slung between two tall A-blades on a round turntable, counterweight behind. 12x12
export function long_cannon() {
  const g = G(); P(g, cached('dlb', () => facet([[0, 0], [5.7, 0], [5.7, .5], [5.1, .8], [0, .8]], 12)), GR()); P(g, ringG(5.74, .14, 12), AU(), 0, .32); P(g, cached('dlg', () => around(box(1.5, .1, .3), 12, 4.6, .82)), GL());
  P(g, cached('dls', () => around(facet([[0, 0], [.6, 0], [.6, 1.1], [0, 1.6]], 6), 4, 5.0, .4, Math.PI / 4)), DR());
  const tur = G(); tur.position.y = .8; g.add(tur); P(tur, cached('dlt', () => cyl(3.7, 3.9, .5, 12)), D(), 0, .25); P(tur, plate(4.6, 6.4, .5, 0, 1), GR(), 0, .45, -.4);
  mir(s => { P(tur, cached('dla', () => side([[-3.3, 0], [-1.7, 0], [-.1, 2.6], [1.3, 0], [2.7, 0], [1.1, 4.9], [-.7, 4.9]], .55, .1)), M(), s * 1.75, .8, 0); P(tur, cached('dlc', () => cyl(.75, .75, .8, 8).rotateZ(Math.PI / 2)), AU(), s * 1.75, 5, .15); P(tur, cached('dle', () => merge([[beam([0, .3, 2.75], [0, 4.9, 1.2], .24)]])), AU(), s * 1.75, .8, 0); });
  const bar = G(); bar.position.set(0, 5, .15); bar.rotation.x = -.42; tur.add(bar); P(bar, cached('dlx', () => cyl(.45, .45, 3, 8).rotateZ(Math.PI / 2)), ME());
  P(bar, cached('dlh', () => loft([{z: -4.2, w: 1.0, h: 1.0, n: 4}, {z: -3.6, w: 2, h: 2, n: 4}, {z: -2, w: 2, h: 2, n: 4}, {z: -1.4, w: 1.3, h: 1.3, n: 4}, {z: 1.8, w: 1.2, h: 1.2, n: 4}], 12)), GR()); P(bar, cached('dlw', () => plate(2.2, 1.5, .5, 0, .3)), DR(), 0, .85, -2.8); P(bar, cached('dlwg', () => box(1, .5, .12)), GL(), 0, 0, -4.2);
  const q = G(); q.position.z = 1.4; bar.add(q); rails(q, 0, 12.2, .7, .42, .3, .85, 6); P(q, cached('dlr', () => merge([[beam([0, .62, .3], [0, .62, 10.6], .16)], [beam([0, -.62, .3], [0, -.62, 10.6], .16)]])), AU());
  g.userData = {muzzle: mz(bar, 0, 0, 13.8), turret: tur, barrel: bar, footprint: [12, 12], anim: t => { tur.rotation.y = Math.sin(t * .4 + 1) * .5; bar.rotation.x = -.42 + Math.sin(t * .6) * .05; }};
  return g;
}

// Echo spike: a slim twin-float raft with a turning ear trumpet and a sensor lance under the water. 6x6
export function sonar_station() {
  const g = G(), b = G(); g.add(b);
  mir(s => { P(b, cached('dsf', () => loft([{z: -2.9, w: .3, h: .5, y: .1}, {z: -2, w: .95, h: 1, n: 3, tb: .3}, {z: 1.8, w: .95, h: 1, n: 3, tb: .3}, {z: 3, w: .15, h: .4, y: .2}], 12)), GR(), s * 1.9); P(b, box(.2, .1, 2.8), AU(), s * 1.9, .52, -.1); P(b, sph(.14, 8, 6), GL(), s * 1.9, .55, 2.1); });
  P(b, cached('dsa', () => ext([[2.2, .1], [1.5, 1.35], [.6, 1.75], [-.6, 1.75], [-1.5, 1.35], [-2.2, .1], [-1.6, .1], [-1.2, .85], [-.5, 1.2], [.5, 1.2], [1.2, .85], [1.6, .1]], 1.7, .1)), M()); P(b, cached('dsk', () => facet([[0, -3.3], [.14, -3.1], [.5, -.4], [.42, 1.4], [0, 1.4]], 6)), DR()); for (const y of [-1.3, -2.3]) P(b, ringG(.5, .08, 6), GL(), 0, y);
  const head = G(); head.position.y = 1.75; b.add(head); P(head, cached('dsn', () => facet([[0, 0], [.6, 0], [.4, .5], [.3, 1], [0, 1]], 6)), GR()); P(head, cached('dsh', () => facet([[0, 0], [.35, 0], [.45, .7], [.85, 1.5], [1.65, 2.1], [1.5, 2.1], [.7, 1.6], [0, 1.2]], 8).rotateX(Math.PI / 2 - .3)), AU(), 0, 1.25, -.7); P(head, sph(.26, 8, 6), GL(), 0, 1.85, 1.25); P(head, cyl(.05, .09, 1.8, 6), GR(), 0, 1.58, .42, Math.PI / 2 - .3); P(head, cached('dst', () => side([[-1.9, .9], [-.6, 1], [-1.2, 2.5], [-1.9, 2.5]], .16, .04)), M());
  const ping = pingRing(b, 0xff7a2e, 3.3); g.userData = {footprint: [6, 6], turret: head, anim: t => { b.position.y = Math.sin(t * .9) * .1; head.rotation.y = t * .9; ping(t); }};
  return g;
}

// Tier 1 AA gun: hexagonal claw foot and a fan of three gold-tipped barrels opening toward the sky. 4x4
export function aa_turret() {
  const g = G(); P(g, cached('daf', () => facet([[0, 0], [1.95, 0], [1.8, .4], [1.1, .75], [0, .75]], 6)), GR()); P(g, ringG(1.83, .08, 6), GL(), 0, .42);
  P(g, cached('dac', () => around(side([[-.35, 0], [.45, 0], [.55, .5], [-.1, 1.35]], .4, .06), 3, 1.42, .1, Math.PI)), M());
  const tur = G(); tur.position.y = .75; g.add(tur); P(tur, cached('dat', () => facet([[0, 0], [.95, 0], [.7, .45], [.36, .7], [.32, 1.25], [0, 1.25]], 6)), D()); P(tur, ringG(.86, .08, 6), AU(), 0, .14);
  const bar = G(); bar.position.set(0, 1.4, 0); bar.rotation.x = -1.3; tur.add(bar);
  P(bar, cached('dak', () => loft([{z: -.8, w: .4, h: .4, n: 3}, {z: -.4, w: 1.2, h: .75, n: 3}, {z: .4, w: 1.4, h: .65, n: 3}, {z: .7, w: 1.1, h: .35, n: 3}], 10)), M());
  const q = [[-.42, -.34], [0, 0], [.42, .34]], n = 3.1;
  P(bar, cached('dab', () => merge(q.flatMap(([x, a]) => [[barrel(.1, n, 8), x, 0, 0, 0, a], [barrel(.18, n * .32, 6), x, 0, 0, 0, a]]))), D());
  P(bar, cached('dag', () => merge(q.map(([x, a]) => [barrel(.17, .55, 6), x + Math.sin(a) * (n - .3), 0, Math.cos(a) * (n - .3), 0, a]))), AU());
  P(bar, cached('dar', () => merge(q.flatMap(([x, a]) => [.45, .62].map(k => [tor(.165, .06, 6), x + Math.sin(a) * n * k, 0, Math.cos(a) * n * k, 0, a])))), GL());
  const muzzles = q.map(([x, a]) => { const m = mz(bar, x + Math.sin(a) * (n + .35), 0, Math.cos(a) * (n + .35)); m.rotation.y = a; return m; });
  g.userData = {muzzle: muzzles[1], muzzles, turret: tur, barrel: bar, footprint: [4, 4], anim: t => { tur.rotation.y = Math.sin(t * .9) * .9; bar.rotation.x = -1.3 + Math.sin(t * 1.4) * .1; }};
  return g;
}
