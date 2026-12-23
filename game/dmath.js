// Maths that gives the same bits in every browser and version. sin, cos, atan2, exp, pow and ** differ in the last digit between engines (Chrome 158 and
// Chrome 124 already do), and one digit is enough to pull two copies of a match apart. Everything inside the match and the map builder uses this in place of Math:
//   import {DMath as Math, sq} from './dmath.js';      and sq(x) or Math.pow instead of **
// Only + - * / and sqrt are used here: those are exact by the IEEE rules everywhere. The series are the classic fdlibm ones. View code keeps the built-in Math.
const M = globalThis.Math, F = new Float64Array(1), U = new Uint32Array(F.buffer), PI = M.PI, floor = M.floor, sqrt = M.sqrt, abs = M.abs;
export const sq = v => v * v;
const ksin = (x, y) => { const z = x * x, w = z * z, r = 8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * 2.75573137070700676789e-6) + z * w * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10), v = z * x; return x - ((z * (.5 * y - v * r) - y) - v * -1.66666666666666324348e-1); };
const kcos = (x, y) => { const z = x * x, w = z * z, r = z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * 2.48015872894767294178e-5)) + w * w * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)), h = .5 * z, q = 1 - h; return q + (((1 - q) - h) + (z * r - x * y)); };
// x = n quarter turns + (r0, r1)
const trig = (x, k) => {
  if (!(abs(x) < 1e6)) { if (!(abs(x) < 1 / 0)) return NaN; x %= 6.283185307179586; } let n = 0, a = x, b = 0;
  if (abs(x) > .7853981633974483) { n = floor(x * 6.36619772367581382433e-1 + .5); const r = x - n * 1.57079632673412561417, w = n * 6.07710050650619224932e-11; a = r - w; b = (r - a) - w; }
  switch ((n + k) & 3) { case 0: return ksin(a, b); case 1: return kcos(a, b); case 2: return -ksin(a, b); default: return -kcos(a, b); }
};
const sin = x => trig(x, 0), cos = x => trig(x, 1);
const HI = [4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1, 1.57079632679489655800], LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const atan = x => {
  if (x !== x) return NaN; const s = x < 0; let a = s ? -x : x, i = -1; if (a >= 7.378697629483821e19) return s ? -HI[3] - LO[3] : HI[3] + LO[3];
  if (a >= .4375) { if (a < 1.1875) { if (a < .6875) { i = 0; a = (2 * a - 1) / (2 + a); } else { i = 1; a = (a - 1) / (a + 1); } } else if (a < 2.4375) { i = 2; a = (a - 1.5) / (1 + 1.5 * a); } else { i = 3; a = -1 / a; } } else if (a < 1e-9) return x;
  const z = a * a, w = z * z, s1 = z * (3.33333333333329318027e-1 + w * (1.42857142725034663711e-1 + w * (9.09088713343650656196e-2 + w * (6.66107313738753120669e-2 + w * (4.97687799461593236017e-2 + w * 1.62858201153657823623e-2))))),
    s2 = w * (-1.99999999998764832476e-1 + w * (-1.11111104054623557880e-1 + w * (-7.69187620504482999495e-2 + w * (-5.83357013379057348645e-2 + w * -3.65315727442169155270e-2))));
  if (i < 0) { const r = a - a * (s1 + s2); return s ? -r : r; } const r = HI[i] - ((a * (s1 + s2) - LO[i]) - a); return s ? -r : r;
};
const atan2 = (y, x) => {
  if (x !== x || y !== y) return NaN; const up = y > 0 || (y === 0 && 1 / y > 0), right = x > 0 || (x === 0 && 1 / x > 0);
  if (y === 0) return right ? y : up ? PI : -PI; if (x === 0) return up ? PI / 2 : -PI / 2; const ax = abs(x), ay = abs(y);
  if (ax === 1 / 0) { const v = right ? 0 : PI; const r = ay === 1 / 0 ? (right ? PI / 4 : PI * .75) : v; return up ? r : -r; } if (ay === 1 / 0) return up ? PI / 2 : -PI / 2;
  const a = atan(ay / ax), r = right ? a : PI - (a - 1.2246467991473531772e-16); return up ? r : -r;
};
const exp = x => {
  if (x !== x) return NaN; if (x > 709.782712893384) return 1 / 0; if (x < -745.1332191019411) return 0; const k = floor(x * 1.44269504088896338700 + .5), hi = x - k * 6.93147180369123816490e-1, lo = k * 1.90821492927058770002e-10, r = hi - lo, t = r * r,
    c = r - t * (1.66666666666666019037e-1 + t * (-2.77777777770155933842e-3 + t * (6.61375632143793436117e-5 + t * (-1.65339022054652515390e-6 + t * 4.13813679705723846039e-8)))), y = 1 - ((lo - (r * c) / (2 - c)) - hi);
  const p = n => { U[0] = 0; U[1] = (1023 + n) << 20; return F[0]; }; return k > 1000 ? y * p(1000) * p(k - 1000) : k < -1000 ? y * p(-1000) * p(k + 1000) : y * p(k);
};
const log = x => {
  if (!(x >= 0)) return NaN; if (x === 0) return -1 / 0; if (x === 1 / 0) return x; let k = 0; if (x < 2.2250738585072014e-308) { x *= 18014398509481984; k = -54; }
  F[0] = x; k += (U[1] >>> 20) - 1023; U[1] = (U[1] & 0xfffff) | 0x3ff00000; let m = F[0]; if (m > 1.4142135623730951) { m *= .5; k++; } const f = m - 1, s = f / (2 + f), z = s * s, w = z * z,
    R = w * (3.999999999940941908e-1 + w * (2.222219843214978396e-1 + w * 1.531383769920937332e-1)) + z * (6.666666666666735130e-1 + w * (2.857142874366239149e-1 + w * (1.818357216161805012e-1 + w * 1.479819860511658591e-1))), h = .5 * f * f;
  return k * 6.93147180369123816490e-1 - ((h - (s * (h + R) + k * 1.90821492927058770002e-10)) - f);
};
const pow = (x, y) => {
  if (y === 0) return 1; if (y === 1) return x; if (y === 2) return x * x; if (y === .5 && x >= 0) return sqrt(x);
  if (abs(y) <= 1024 && y === floor(y)) { let n = abs(y), b = x, r = 1; while (n) { if (n & 1) r *= b; n >>= 1; if (n) b *= b; } return y < 0 ? 1 / r : r; }
  if (x === 0) return y > 0 ? 0 : 1 / 0; return x < 0 ? NaN : exp(y * log(x));
};
const hypot = (x, y, z) => z === undefined ? sqrt(x * x + y * y) : sqrt(x * x + y * y + z * z); // two or three numbers
// anything that is not in this list is missing on purpose: add it here with exact operations, never as Math.something
export const DMath = Object.freeze({
  PI, E: M.E, SQRT2: M.SQRT2, SQRT1_2: M.SQRT1_2, LN2: M.LN2, LN10: M.LN10, abs, min: M.min, max: M.max, floor, ceil: M.ceil, round: M.round, trunc: M.trunc, sign: M.sign, sqrt, imul: M.imul, fround: M.fround, clz32: M.clz32,
  sin, cos, tan: x => sin(x) / cos(x), atan, atan2, asin: x => atan2(x, sqrt(1 - x * x)), acos: x => atan2(sqrt(1 - x * x), x), exp, log, log2: x => log(x) / M.LN2, log10: x => log(x) / M.LN10, pow, hypot,
  random: () => M.random() // for seeds and pictures only, never inside the match (sim.rnd)
});
