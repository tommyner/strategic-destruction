// Projectile bodies: one design per weapon class and faction. All point along +z, about 2-4 units long at scale 1.
//   Aegis Union (a): rounded, pale steel and blue, straight cross fins.   Vex Collective (v): faceted graphite needles, crimson and gold, swept fins.
// Owned by PROJECTILES. Colours are baked into vertices; values above 1 stay bright in the dark (seekers, fuzes, hot bands).
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {toon, loft, wing, cyl, tor, P, G} from './lib.js';

const tmp = new THREE.Color(), TAU = Math.PI * 2;
function paint(g, col, k = 1) {
  g = g.index ? g.toNonIndexed() : g; for (const n in g.attributes) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
  tmp.set(col); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = tmp.r * k; a[i * 3 + 1] = tmp.g * k; a[i * 3 + 2] = tmp.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const lat = (st, seg = 12) => loft(st.map(([z, d]) => ({z, w: d, h: d, n: 2})), seg);
// n fins: s span, c chord at the root, t chord at the tip, sw sweep of the tip backwards
function fins(z, r, s, c, t, sw, col, n = 4, th = .07, rot = Math.PI / 4) {
  const out = []; for (let i = 0; i < n; i++) { const g = wing([[0, 0], [s, -sw], [s, -sw - t], [0, -c]], th); g.translate(r, 0, z); g.rotateZ(i / n * TAU + rot); out.push(paint(g, col)); } return out;
}
const band = (z, d, w, col, seg = 12, k = 1) => paint(lat([[z - w / 2, d], [z + w / 2, d]], seg), col, k);
const m = a => mergeGeometries(a);
const A = {hull: 0xe6ebf1, steel: 0x6d7888, dark: 0x2c3340, blue: 0x3f74c6, glow: 0x7fe6ff, brass: 0xc99a4a, warn: 0xe9c23a};
const X = {hull: 0x3a3b45, dark: 0x1d1e25, red: 0xc63c3c, gold: 0xe9b94a, glow: 0xff7a2e, brass: 0xa8652e, light: 0x6a6b76};

let GEO = null;
export function bodies() {
  if (GEO) return GEO;
  const a = {
    shell: m([paint(lat([[-.75, .3], [-.65, .42], [.1, .42], [.45, .3], [.8, .05]]), A.steel), band(-.42, .47, .16, A.brass), band(.12, .44, .12, A.blue)]),
    arty: m([paint(lat([[-1.2, .46], [-1.05, .7], [.15, .72], [.7, .5], [1.2, .14]], 14), A.steel), band(-.8, .78, .22, A.brass, 14), band(.05, .75, .16, A.hull, 14), paint(lat([[1.1, .2], [1.35, .12], [1.45, .03]], 10), A.warn)]),
    mortar: m([paint(lat([[-1.15, .16], [-.55, .2], [-.25, .62], [.2, .72], [.6, .5], [.85, .1]], 14), A.steel), band(.18, .75, .14, A.blue, 14), ...fins(-.72, .06, .34, .5, .36, .04, A.dark, 6)]),
    rocket: m([paint(lat([[-1.25, .3], [-1.15, .36], [.75, .36]]), A.hull), paint(lat([[.74, .36], [1.05, .28], [1.4, .04]]), A.blue), band(-.2, .39, .1, A.blue), ...fins(-.7, .12, .36, .5, .3, .12, A.dark)]),
    missile: m([paint(lat([[-1.45, .26], [-1.3, .36], [.85, .36]]), A.hull), paint(lat([[.84, .35], [1.08, .3], [1.3, .12]]), A.dark), paint(lat([[1.2, .2], [1.36, .05]], 8), A.glow, 1.6), band(.5, .39, .16, A.blue), band(-.85, .39, .1, A.dark), ...fins(.25, .14, .34, .7, .32, .3, A.blue), ...fins(-.85, .14, .46, .55, .4, .12, A.dark)]),
    cruise: m([paint(lat([[-2.1, .4], [-1.9, .56], [1.2, .58], [1.75, .42], [2.1, .08]], 16), A.hull), band(1.05, .62, .2, A.blue, 16), band(-1.5, .6, .14, A.dark, 16), paint(loft([{z: -1.3, w: .3, h: .26}, {z: -.3, w: .36, h: .34}, {z: -.2, w: .3, h: .28}], 12).translate(0, -.36, 0), A.dark), ...fins(.35, .2, 1.15, .62, .38, .3, A.steel, 2, .1, 0), ...fins(-1.35, .2, .6, .6, .4, .2, A.blue)]),
    interceptor: m([paint(lat([[-1.9, .34], [-1.8, .46], [-.5, .46], [-.3, .3]]), A.steel), paint(lat([[-.4, .3], [1.1, .3], [1.9, .03]]), A.hull), band(-.9, .49, .14, A.glow, 12, 1.3), band(.4, .33, .1, A.blue), ...fins(-1.2, .16, .42, .6, .4, .15, A.dark), ...fins(.9, .1, .22, .3, .16, .12, A.dark)]),
    torp: m([paint(lat([[-1.75, .16], [-1.35, .44], [1.35, .5], [1.7, .4], [1.88, .12]], 14), A.steel), band(1.12, .54, .24, A.warn, 14), band(.7, .53, .1, A.hull, 14), ...fins(-1.2, .12, .3, .4, .34, .06, A.dark), paint(tor(.38, .05, 16).translate(0, 0, -1.6), A.dark)]),
    bomb: m([paint(lat([[-1.5, .2], [-.95, .5], [-.3, .82], [.45, .84], [1, .6], [1.3, .14]], 16), 0x5d6a7c), band(.55, .86, .16, A.warn, 16), band(-.15, .87, .1, A.hull, 16), ...fins(-.85, .14, .46, .62, .5, .1, A.dark), paint(tor(.6, .055, 18).translate(0, 0, -1.3), A.dark)]),
    slug: m([paint(lat([[-1.4, .2], [-1.2, .3], [.6, .3], [1.8, .03]], 10), 0xdfe8f2), band(-.5, .36, .3, A.glow, 10, 1.5), ...fins(-.9, .1, .28, .4, .2, .2, A.blue, 3)]),
    dc: m([paint(lat([[-.72, .5], [-.55, .86], [.55, .86], [.72, .5]], 16), 0x66727f), band(0, .92, .24, A.warn, 16), band(.42, .9, .08, A.dark, 16), band(-.42, .9, .08, A.dark, 16), paint(cyl(.12, .16, .24, 10).rotateX(Math.PI / 2).translate(0, 0, .78), A.blue)])
  };
  const s = 6; // few sides: faceted hulls
  const v = {
    shell: m([paint(lat([[-.8, .22], [-.6, .38], [0, .38], [1, .03]], 8), X.hull), band(-.4, .43, .14, X.glow, 8, 1.4), paint(lat([[.55, .2], [1.02, .02]], 8), X.red)]),
    arty: m([paint(lat([[-1.35, .3], [-1, .62], [0, .66], [1.55, .05]], 8), X.hull), band(-.75, .72, .18, X.gold, 8), band(-.1, .7, .12, X.glow, 8, 1.4), ...fins(-.95, .14, .3, .45, .2, .4, X.red, 3)]),
    mortar: m([paint(lat([[-1.2, .14], [-.5, .24], [-.1, .6], [.35, .6], [1, .05]], 8), X.hull), band(.15, .66, .14, X.glow, 8, 1.4), ...fins(-.65, .06, .36, .4, .22, .34, X.red, 3)]),
    rocket: m([paint(lat([[-1.3, .24], [-1.15, .32], [.4, .32], [1.6, .03]], s), X.hull), paint(lat([[.9, .2], [1.62, .02]], s), X.gold), band(-.3, .37, .12, X.red, s), ...fins(-.65, .1, .4, .55, .14, .5, X.red, 3)]),
    missile: m([paint(lat([[-1.45, .2], [-1.25, .32], [.3, .34], [1.75, .03]], s), X.hull), paint(lat([[1.15, .17], [1.78, .02]], s), X.glow, 1.4), band(-.1, .39, .12, X.gold, s), ...fins(.3, .1, .3, .9, .12, .8, X.red), ...fins(-.7, .1, .52, .55, .12, .62, X.gold)]),
    cruise: m([paint(loft([{z: -2, w: .4, h: .3, n: 3}, {z: -1.6, w: .72, h: .5, n: 3}, {z: .8, w: .7, h: .48, n: 3}, {z: 2.4, w: .06, h: .05, n: 3}], 10), X.hull), paint(loft([{z: 1.5, w: .4, h: .28, n: 3}, {z: 2.42, w: .04, h: .04, n: 3}], 10), X.red), band(-.2, .74, .12, X.glow, 10, 1.3), ...fins(.7, .22, 1.05, 1.5, .25, 1.45, X.red, 2, .1, 0), ...fins(-1.2, .16, .6, .6, .16, .6, X.gold, 2, .08, Math.PI / 4), ...fins(-1.2, .16, .6, .6, .16, .6, X.gold, 1, .08, Math.PI * .75)]),
    interceptor: m([paint(lat([[-1.8, .26], [-1.6, .4], [-.4, .34], [2.1, .02]], s), X.light), band(-.8, .42, .16, X.glow, s, 1.5), ...fins(-.7, .12, .55, .9, .14, .9, X.red, 3), paint(lat([[1.3, .14], [2.12, .02]], s), X.gold)]),
    torp: m([paint(lat([[-1.8, .1], [-1.2, .4], [.9, .44], [2, .05]], 8), X.hull), band(.75, .5, .16, X.glow, 8, 1.4), band(.3, .48, .1, X.gold, 8), ...fins(-1, .1, .42, .5, .16, .42, X.red, 3)]),
    bomb: m([paint(lat([[-1.55, .16], [-.8, .5], [.2, .76], [1.5, .06]], 8), X.hull), band(.2, .8, .14, X.glow, 8, 1.3), paint(lat([[.95, .4], [1.52, .05]], 8), X.red), ...fins(-.55, .16, .5, .8, .2, .6, X.gold, 3)]),
    slug: m([paint(lat([[-1.3, .1], [-.9, .3], [2.1, .02]], s), 0x8c8d98), band(-.6, .36, .22, X.glow, s, 1.7), ...fins(-.5, .08, .3, .5, .1, .5, X.red, 3)]),
    dc: m([paint(lat([[-.8, .2], [-.45, .8], [.45, .8], [.8, .2]], 8), X.hull), band(0, .86, .2, X.glow, 8, 1.3), band(.5, .74, .08, X.gold, 8), band(-.5, .74, .08, X.gold, 8)])
  };
  GEO = {}; for (const k in a) { GEO[k + '_a'] = a[k]; GEO[k + '_v'] = v[k]; } for (const k in GEO) GEO[k].computeBoundingSphere(); return GEO;
}

// ---------- the two silo missiles (separate meshes, +y points forward) ----------
const up = (st, seg) => loft(st.map(([z, d]) => ({z, w: d, h: d, n: 2})), seg).rotateX(-Math.PI / 2);
const ringOf = (g, n, off, f) => { for (let i = 0; i < n; i++) { const h = G(); h.rotation.y = i / n * TAU + off; g.add(h); f(h, i); } };
const cache = {};
export function siloMissile(side = 'a') { // about 9 units long, nose at +4.9, nozzle at -4.9
  const k = 'i' + side; if (!cache[k]) {
    const g = G();
    if (side === 'v') {
      const h = toon(0x3a3b45), r = toon(0xc63c3c), y = toon(0xe9b94a), d = toon(0x1d1e25), gl = toon(0xff9a4a);
      P(g, up([[-4.4, .9], [-3.6, 1.3], [-.4, 1.2], [.2, .95], [2.6, .9], [5.2, .05]], 10), h); P(g, up([[3.4, .62], [5.25, .04]], 10), r); P(g, cyl(.62, .62, .28, 10), y, 0, -.1, 0); P(g, cyl(.5, .5, .2, 10), gl, 0, 2.2, 0); P(g, cyl(.3, .5, .6, 10), d, 0, -4.6, 0);
      ringOf(g, 3, 0, q => { P(q, wing([[.35, 1.4], [1.9, -2.4], [1.9, -3], [.35, -1.4]], .12), r, 0, -1.8, 0, -Math.PI / 2, 0, 0); P(q, wing([[.35, .4], [.95, -.8], [.95, -1.1], [.35, -.5]], .1), y, 0, 1.6, 0, -Math.PI / 2, 0, 0); });
    } else {
      const w = toon(0xe6ebf1), b = toon(0x3f74c6), d = toon(0x2c3340), s = toon(0x8d96a3);
      P(g, up([[-4.5, 1.4], [.6, 1.4], [.9, 1.15], [2.7, 1.15], [3, 1.4], [3.9, 1.1], [4.7, .35], [4.9, .06]], 18), w); P(g, cyl(.73, .73, .5, 18), b, 0, .2, 0); P(g, cyl(.73, .73, .3, 18), d, 0, -2.4, 0); P(g, cyl(.6, .6, .3, 18), s, 0, 1.8, 0); P(g, up([[3.1, 1.44], [3.4, 1.4]], 18), b); P(g, up([[4.35, .78], [4.72, .4], [4.94, .08]], 14), toon(0xd8432e)); P(g, cyl(.45, .66, .55, 14), d, 0, -4.7, 0);
      ringOf(g, 4, Math.PI / 4, q => { P(q, wing([[.55, 0], [1.6, -.7], [1.6, -1.9], [.55, -1.9]], .16), b, 0, -2.6, 0, -Math.PI / 2, 0, 0); P(q, up([[-1.1, .34], [.8, .34], [1.2, .06]], 10), s, .74, -1.3, 0); });
    }
    cache[k] = g;
  } return cache[k].clone();
}
export function doomBody(side = 'a') { // about 18 units long, three stages
  const k = 'd' + side; if (!cache[k]) {
    const g = G();
    if (side === 'v') { // three blades of boosters around a black spear
      const h = toon(0x34343c), r = toon(0xb5302a), y = toon(0xe9b94a), n = toon(0x15161b), gl = toon(0xff9a4a);
      P(g, up([[-8.2, 1.7], [-6.8, 2.7], [-1, 2.5], [0, 2], [4.2, 2], [5, 2.7], [6.4, 2.3], [11, .06]], 12), h); P(g, up([[7.8, 1.72], [11.05, .05]], 12), r); P(g, cyl(1.28, 1.36, .4, 12), y, 0, -1.2, 0); P(g, cyl(1.04, 1.04, .9, 12), gl, 0, 2.2, 0); P(g, cyl(1.38, 1.38, .35, 12), y, 0, 5, 0); P(g, cyl(.75, 1.15, 1, 12), n, 0, -8.5, 0);
      ringOf(g, 3, 0, q => { P(q, up([[-5, .5], [-4.2, 1.35], [1.4, 1.2], [4.4, .05]], 8), h, 1.95, -3.4, 0); P(q, up([[2.4, .82], [4.5, .04]], 8), r, 1.95, -3.4, 0); P(q, cyl(.42, .42, .2, 8), gl, 1.95, -1.8, 0); P(q, cyl(.32, .55, .7, 10), n, 1.95, -8.5, 0); P(q, wing([[0, 2.6], [2.6, -3.2], [2.6, -4.2], [0, -2]], .18), r, 2.3, -4.6, 0, -Math.PI / 2, 0, 0); P(q, wing([[0, .8], [1.2, -1.2], [1.2, -1.7], [0, -.8]], .14), y, .95, 5.2, 0, -Math.PI / 2, 0, 0); });
    } else { // heavy white stack with four round boosters
      const w = toon(0xe6ebf1), b = toon(0x3f74c6), d = toon(0x2c3340), s = toon(0x8d96a3), n = toon(0x15171b), y = toon(0xe9c23a);
      P(g, up([[-8, 3], [-1, 3], [-.4, 2.5], [4, 2.5], [4.6, 3.3], [7, 3.1], [8.6, 1.9], [9.6, .5], [9.8, .1]], 22), w); P(g, cyl(1.56, 1.56, .8, 22), b, 0, -2, 0); P(g, cyl(1.56, 1.56, .3, 22), d, 0, -7, 0); P(g, cyl(1.3, 1.3, 1.2, 22), s, 0, 2, 0); P(g, cyl(1.62, 1.68, .6, 22), b, 0, 5.2, 0); P(g, cyl(1.6, 1.62, .2, 22), y, 0, 6, 0); P(g, up([[8, 2.46], [8.62, 1.94], [9.62, .54], [9.85, .1]], 22), toon(0xd8432e)); P(g, cyl(.9, 1.3, 1, 16), n, 0, -8.4, 0);
      ringOf(g, 4, Math.PI / 4, q => { P(q, up([[-4.4, 1.3], [1.8, 1.3], [2.6, 1], [3.2, .2]], 16), w, 2, -3.7, 0); P(q, cyl(.68, .68, .5, 16), b, 2, -3, 0); P(q, cyl(.68, .68, .24, 16), d, 2, -6.6, 0); P(q, cyl(.4, .6, .6, 12), n, 2, -8.3, 0); P(q, wing([[0, 0], [1.4, -1.1], [1.4, -2.7], [0, -2.5]], .2), b, 2.5, -5, 0, -Math.PI / 2, 0, 0); });
    }
    cache[k] = g;
  } return cache[k].clone();
}
