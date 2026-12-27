// What makes the ground of each map its own: flower meadows, rime and cracked ice, moss, dune ripples, leaf litter, cracked earth, glowing alien
// cells, rust and light strips on metal ... Small pieces of shader code that map_shaders.js puts into the terrain shader. Owned by the environment artist.
// A map asks for it with  shade: {ground: {k: 'meadow', a: 0xffffff, b: 0xffd84a, c: 0x.., p: [4 numbers]}}
// Everything small fades out before it is thinner than a pixel, so nothing flickers when zoomed out. Only looks: no heights, no random numbers.
import * as THREE from 'three';

const HELP = `
uniform vec3 gA, gB, gC; uniform vec4 gK; uniform vec2 gW;
// round dots strewn over cells of c metres; dens = share of cells with one, r = radius in cells
// the rows of cells are turned and pushed sideways by a different amount each, and no two dots have the same size, so they never line up
vec2 gRow(vec2 p, float c){ vec2 q = vec2(p.x * .81 + p.y * .59, p.y * .81 - p.x * .59) / c; q.x += mh(vec2(floor(q.y), 7.)) * 5.; return q; }
vec2 gId(vec2 p, float c){ return floor(gRow(p, c)); }
float gSpot(vec2 p, float c, float dens, float r, float fw){ float w = fw / c; if (w > .5) return 0.; vec2 q = gRow(p, c), i = floor(q); if (mh(i + 9.1) > dens) return 0.; r *= .6 + .7 * mh(i + 3.3);
  vec2 o = (vec2(mh(i), mh(i + 31.7)) - .5) * (1. - 2. * r); return (1. - smoothstep(r - w * .8, r + w * .8, length(fract(q) - .5 - o))) * (1. - smoothstep(.2, .5, w)); }
// irregular cells: x = distance to the seam (0 on it), y = a number of the cell
vec2 gCell(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(mh(i + g), mh(i + g + 57.3)) * .8 + .1; float d = length(g + o - f); if (d < a) { b = a; a = d; id = mh(i + g + 13.); } else if (d < b) b = d; }
  return vec2((b - a) * .5, id); }
float gLine(float d, float w, float aa){ return (1. - smoothstep(w, w + aa, d)) * clamp(w * 2.5 / aa, 0., 1.); }
// soft shadows of passing clouds
float gCloud(vec2 p, float t){ vec2 q = p * .0042 - gW * t * .011; return smoothstep(.56, .7, mn(q) * .72 + mn(q * 2.7 + 4.) * .28); }
`;
const clouds = 'col *= 1. - .17 * gCloud(p, tQ.w) * uDay.a;';
// tufts of grass and gusts of wind running over them. gB: colour of the bent grass
const gusts = 'float gu = mn(vec2(dot(p, gW) * .03 - tQ.w * .55, dot(p, vec2(-gW.y, gW.x)) * .012 + n1)) ; col = mix(col, gB, smoothstep(.55, .78, gu) * .3 * gnd);';
const tufts = 'col *= 1. - gSpot(p, 2.7, .55, .12, fw) * .14 * gnd; col *= 1. + gSpot(p + 40., 3.4, .5, .1, fw) * .12 * gnd;';
// green light of the aurora on snow and ice, only at night
const aurora = 'float au = mn(vec2(p.x * .006 + tQ.w * .03, p.y * .0016 - tQ.w * .012)), av = pow(1. - abs(au * 2. - 1.), 5.); gEm += mix(vec3(.05, .5, .3), vec3(.28, .16, .55), mn(p * .004 + tQ.w * .02)) * av * (1. - uDay.a) * .55;';

// [far: always drawn, near: left out on the lowest graphics setting]
const KIND = {
  // flowers in drifts, a and b their colours. p: amount, fallen petals of colour c on the eastern half 0/1
  meadow: [`float fl = smoothstep(.5, .66, mn(p * .021 + 11. + (n2 - .5) * .5)) * gnd * gK.x, fw2 = step(.5, mn(p * .013 + 3. + (n2 - .5) * .35)); col = mix(col, mix(gA, gB, fw2), fl * mix(.07, .22, smoothstep(.18, .8, fw)));
  if (gK.y > .5) col = mix(col, gC, smoothstep(20., 90., p.x) * smoothstep(.45, .62, mn(p * .03 + 70. + (n2 - .5) * .4)) * .34 * gnd);`,
    `{ vec3 fc = mix(gA, gB, fw2); float s = gSpot(p, 1.6, .62, .17, fw); col = mix(col, fc, s * step(.35, fl + (mh(gId(p, 1.6)) - .5) * .6)); float fz = smoothstep(.25, .7, fw); if (fz > 0.) col = mix(col, fc, gSpot(p + 19., 5.2, .5, .22, fw) * fl * fz * .22); col = mix(col, gC, gSpot(p + 71., 5.5, .3, .05, fw) * gnd); } ${tufts} ${clouds}`],
  // steppe and savanna: tall grass moving in gusts, a: bare earth, b: bent grass
  steppe: [`${gusts}`, `col = mix(col, gA, smoothstep(.58, .7, mn(p * .045 + 21. + (n2 - .5) * .5) * .7 + n2 * .3) * .42 * gnd); ${tufts} col = mix(col, gC, gSpot(p + 13., 2.1, .4, .09, fw) * .6 * gnd); ${clouds}`],
  // dry cracked earth, a: crack colour, b: dust. p.x: size of the plates in m, p.y: amount
  crack: [`col = mix(col, gB, smoothstep(.5, .75, mn(p * .017 - 5.)) * .35 * gnd);`,
    `{ float k = smoothstep(.5, .72, mn(p * .02 + 33.) * gK.y + n2 * .12) * gnd; if (k > .01) { vec2 q = p + (vec2(n2, mn(p * .13 + 40.)) - .5) * 9.; float S2 = gK.x * 3.6; vec2 c = gCell(q / S2); float w = .002 + .03 * n2 * n2 * k; col *= mix(1., .95 + .09 * c.y, k); col = mix(col, gA, gLine(c.x, w, fw / S2) * k * .5);
      float kn = k * (1. - smoothstep(.45, 1.1, fw)) * smoothstep(.4, .6, mn(p * .045 + 12.)); if (kn > .01) { c = gCell(q / gK.x + 9.); col = mix(col, gA, gLine(c.x, .004 + .03 * n2 * n2, fw / gK.x) * kn * .55); } } }`],
  // dunes: broad drifts with one sharp crest each, lit on the side to the wind and shaded behind it; they bend, fork and run out. Up close fine wind
  // ripples in patches. a: lit sand, b: tint in the hollows, c: small bits. p.x: spacing of the drifts / 5 in m, p.y strength, p.z: share of a steel floor that lies under sand
  dune: [`float dS = gK.x * 5.; vec2 dq = vec2(dot(p, gW), dot(p, vec2(-gW.y, gW.x))); float cov = 1.;
  { float dw = (mn(p * .0075 + 3.) - .5) * 2.5 + (mn(p * .019 + 17.) - .5) * .8 + (n1 - .5) * .32, u1 = dq.x / dS + dw, u2 = dq.x / (dS * 1.55) + dq.y / (dS * 4.2) - dw * .8 + 4.7;
    float f1 = fract(u1), f2 = fract(u2), e1 = max(fwidth(dq.x / dS) * 1.5, .035), e2 = e1 * .7;
    float r1 = smoothstep(0., .74, f1) * (1. - smoothstep(.76, .76 + e1, f1)), l1 = smoothstep(.76, .76 + e1, f1) * (1. - smoothstep(.8, 1., f1)), r2 = smoothstep(0., .74, f2) * (1. - smoothstep(.76, .76 + e2, f2)), l2 = smoothstep(.76, .76 + e2, f2) * (1. - smoothstep(.8, 1., f2));
    float m1 = smoothstep(.34, .66, mn(p * .013 + 60.)), m2 = smoothstep(.4, .7, mn(p * .009 + 23.)) * (1. - m1 * .8), lit = r1 * r1 * m1 + r2 * r2 * m2, sh = l1 * m1 + l2 * m2, dk = gnd * gK.y, far = 1. - smoothstep(2.5, 6., fw);
    if (gK.z > 0.) { cov = smoothstep(.3, .42, mn(p * .011 + 41.) * .72 + n2 * .16 + n1 * .12 + sh * .1 + lit * .06) * gK.z * gnd; vec3 sand = mix(tMetal * 1.04, gA, .3) * (.95 + .1 * n1); col = mix(col, sand, cov); line *= 1. - cov; }
    col = mix(col, gA, lit * .3 * dk * cov * far); col *= 1. - sh * .24 * dk * cov * far; col = mix(col, gB, smoothstep(.58, .8, mn(p * .017 + 80.) * .7 + n2 * .3) * .3 * dk * (1. - lit) * cov); }`,
    `{ float k = (1. - smoothstep(.16, .5, fw)) * gnd * cov * smoothstep(.42, .62, mn(p * .03 + 5.)); if (k > .01) { float w = dq.x / 1.9 + (n2 - .5) * 2.6 + (n1 - .5) * 5. + (mn(vec2(dq.x * .1, dq.y * .3)) - .5) * 1.6, r = sin(w * 6.2832) * .5 + .5; col *= 1. + (r * r - .4) * .11 * k; } }
    { float s = gSpot(p, 3.4, .16, .09, fw) * gnd * step(.55, mn(p * .03 + 8.)); col = mix(col, gC, s * .6); }`],
  // frost: rime in feathers over the grass, wind-carved snow, frozen puddles with cracks. a: rime, b: ice, c: shade of the snow. p: rime, ice, aurora
  frost: [`{ float nk = 1. - S(fR) * .55, dr = mn(vec2(dot(p, gW) * .022 + n2 * .5, dot(p, vec2(-gW.y, gW.x)) * .1)); col = mix(col, gA, smoothstep(.36, .62, n1 * .45 + n2 * .4 + dr * .2) * gK.x * nk * step(0., wet0)); col = mix(col, gC, smoothstep(.55, .72, dr) * .3 * gnd); }
  float ic = smoothstep(.65, .68, mn(p * .026 + 17. + (n2 - .5) * .4) * .72 + n2 * .28) * (1. - smoothstep(.006, .02, slope)) * gnd * gK.y; col = mix(col, gB, ic * .8); if (gK.z > .5) { ${aurora} }`,
    `if (ic > .01) { vec2 c = gCell(p * .16 + n2 * .3), c2 = gCell(p * .45 + 5.); float ck = max(gLine(c.x, .004 + .016 * n2, fw * .16), gLine(c2.x, .008, fw * .45) * .3 * smoothstep(.45, .65, mn(p * .11 + 3.))); col = mix(col, gA * 1.05, ck * ic * .6); col = mix(col, gA, smoothstep(.0, .5, ic) * (1. - smoothstep(.5, 1., ic)) * .7); }
  { float ri = smoothstep(.62, .8, mn(p * vec2(1.6, .5) + n2 * 3.)) * (1. - smoothstep(.25, .7, fw)); col = mix(col, gA, ri * .5 * gK.x * gnd); }
  { vec2 i = gId(p, 1.9); float s = gSpot(p, 1.9, .16, .06, fw * .5) * pow(max(sin(tQ.w * (.8 + mh(i)) + mh(i + 3.) * 40.), 0.), 5.); col += s * .5 * gnd; }`],
  // jungle floor: moss, wet mud, fallen leaves. a: moss, b: mud, c: flowers
  jungle: [`col = mix(col, gA, smoothstep(.42, .6, mn(p * .03 + 5.) * .7 + n2 * .3) * .6 * gnd); float mu = smoothstep(.63, .67, mn(p * .024 + 41.) * .8 + n2 * .2) * gnd * (1. - smoothstep(.02, .08, slope)); col = mix(col, gB, mu * .55);`,
    `col = mix(col, gB * 1.7, gSpot(p, 1.7, .4, .15, fw) * .45 * gnd); col *= 1. - gSpot(p + 9., 2.3, .6, .2, fw) * .16 * gnd; col = mix(col, gC, gSpot(p + 77., 2.4, .45, .1, fw) * step(.62, mn(p * .04 + 60.)) * gnd); col += gA * mu * smoothstep(.6, .75, mn(p * .5 + tQ.w * .05)) * .3 * nearK;`],
  // autumn: fallen leaves in three colours, thick in drifts
  leaves: [`float lf = smoothstep(.38, .62, mn(p * .028 + 7.) * .75 + n2 * .25) * gnd; col = mix(col, mix(gA, gB, smoothstep(.35, .65, mn(p * .05 + 2.))), lf * mix(.38, .5, smoothstep(.2, .7, fw)));`,
    `{ float d = .25 + lf * .6; col = mix(col, gA, gSpot(p, 1.15, d, .2, fw) * .8 * gnd); col = mix(col, gB, gSpot(p + 33., 1.4, d, .17, fw) * .85 * gnd); col = mix(col, gC, gSpot(p + 65., 1.7, d, .15, fw) * .85 * gnd); } ${clouds}`],
  // ash: grey drifts, soot, embers that glow and die. a: ash, b: soot, c: ember
  ash: [`col = mix(col, gA, smoothstep(.45, .68, mn(vec2(dot(p, gW) * .02, dot(p, vec2(-gW.y, gW.x)) * .05) + n1 * .4)) * .75 * gnd); col = mix(col, gB, smoothstep(.62, .75, mn(p * .035 + 50.)) * .5 * gnd);`,
    `{ vec2 i = gId(p + 5., 4.2); float e = gSpot(p + 5., 4.2, .2, .05, fw * .6) * pow(.5 + .5 * sin(tQ.w * .9 + mh(i) * 30.), 3.) * gnd; gEm += gC * e * 1.4; } { vec2 c = gCell(p * vec2(.05, .036) + (vec2(n1, mn(p * .035 + 21.)) - .5) * 1.5 + n2 * .15); float k = smoothstep(.5, .66, mn(p * .016 + 9.)) * gK.x * smoothstep(.2, .8, wet0), l = gLine(c.x, .002 + .03 * n2 * n2, fw * .045) * k * (1. - S(fR) * .6); col = mix(col, gB * .5, l); gEm += gC * l * (.35 + .25 * sin(tQ.w * .7 + p.x * .04)) * gK.y; }`],
  // alien skin: big soft cells with glowing seams. a: glow, b: cell tint, c: dots
  alien: [`{ vec2 c = gCell(p * vec2(.036, .026) + (vec2(n1, mn(p * .027 + 21.)) - .5) * 1.8); col = mix(col, gB, step(.55, c.y) * .28 * gnd); float l = gLine(c.x, .003 + .03 * n2 * n2, fw * .036 + .006) * gnd * smoothstep(.4, .6, mn(p * .014 + 6.)), pu = .5 + .5 * sin(tQ.w * .8 - length(p) * .03 + c.y * 6.); col = mix(col, gA, l * .45); gEm += gA * l * (.12 + .3 * pu) * (1.25 - .8 * uDay.a); }`,
    `{ float s = gSpot(p, 2.6, .35, .13, fw) * gnd * step(.5, mn(p * .03 + 8.)); col = mix(col, gC, s * .8); gEm += gC * s * .35 * (1.2 - uDay.a); }`],
  // swamp: black pools between moss, scum and duckweed. a: weed, b: pool, c: moss
  swamp: [`col = mix(col, gC, smoothstep(.45, .6, n1 * .6 + n2 * .4) * .5 * gnd); float pl = smoothstep(.62, .65, mn(p * .034 + 3. + (n2 - .5) * .4) * .68 + n2 * .32) * (1. - smoothstep(.01, .035, slope)) * gnd; col = mix(col, gB, pl * .75);`,
    `col = mix(col, gA, max(smoothstep(.3, .5, pl) * (1. - smoothstep(.6, .95, pl)), gSpot(p, 1.5, .5, .2, fw) * smoothstep(.45, .6, n2)) * .7 * gnd); col *= 1. - gSpot(p + 9., 2.3, .55, .2, fw) * .14 * gnd;`],
  // heath in flower: wide purple carpets. a, b: blossom, c: pale lichen
  moor: [`float he = smoothstep(.47, .56, mn(p * .017 + 5.) * .75 + n2 * .25) * gnd; col = mix(col, mix(gA, gB, smoothstep(.4, .6, mn(p * .06))), he * .62);`,
    `col = mix(col, gB * 1.15, gSpot(p, 1.4, .6, .2, fw) * he * .7); col *= 1. - gSpot(p + 20., 2., .5, .2, fw) * he * .2; col = mix(col, gC, gSpot(p + 50., 4.6, .3, .06, fw) * gnd * .5); ${tufts} ${clouds}`],
  // rain: dark soaked ground, puddles with rings of drops. a: sheen, b: puddle
  rain: [`col *= mix(1., .86 + .1 * n2, gnd); float pd = smoothstep(.655, .685, mn(p * .036 + 23. + (n2 - .5) * .5) * .62 + n2 * .38) * (1. - smoothstep(.008, .03, slope)) * gnd; col = mix(col, gB, pd * .8);`,
    `{ float k = 1. - smoothstep(.3, .7, fw); if (k > .01) { float rg = 0.; for (int q = 0; q < 2; q++) { vec2 c = p / 2.6 + float(q) * 7.7, i = floor(c); float tt = tQ.w * 1.1 + mh(i) + float(q) * .5, ph = fract(tt), s = floor(tt); vec2 o = vec2(mh(i + s * 3.1), mh(i + 8. + s * 1.7)); float d = length(fract(c) - .5 - (o - .5) * .5); rg += step(.45, mh(i + s * 5.3 + 2.)) * (1. - smoothstep(.02, .02 + fw * .4, abs(d - ph * .24))) * (1. - ph); } col = mix(col, gA, rg * k * mix(.1, .6, pd) * step(.0, wet0) * .7); } col = mix(col, gA, smoothstep(.4, .8, pd) * (1. - smoothstep(.8, 1., pd)) * .4); } ${tufts}`],
  // airless dust: small old craters lit from one side, bright rays. a: light, b: shade
  moon: [`{ vec2 c = p * .009; c += (mn(p * .02) - .5) * .5; col = mix(col, gB, smoothstep(.5, .72, mn(c)) * .45 * gnd); }
  { vec2 Ls = normalize(uSun.xz + 1e-4); for (int q = 0; q < 3; q++) { float cs = q == 0 ? 74. : q == 1 ? 27. : 9.; if (fw * 9. > cs) break; vec2 u = gRow(p + float(q) * 41., cs), i = floor(u); if (mh(i + 2.) > .4) continue; float r = .08 + .26 * mh(i + 4.) * mh(i + 6.); vec2 o = fract(u) - .5 - (vec2(mh(i), mh(i + 7.)) - .5) * .4; o = vec2(o.x * .81 - o.y * .59, o.y * .81 + o.x * .59);
    float d = length(o) / r * (1. + .16 * (n2 - .5)), sd = dot(o, Ls) / (r * max(d, .001)), k = (1. - smoothstep(.05, .11, fw / cs)) * gnd, inr = 1. - smoothstep(.8, .98, d), out1 = smoothstep(.86, 1., d) * (1. - smoothstep(1., 1.7, d)); // the wall next to the sun lies in shade, the one behind it is lit
    col = mix(col, gB * .8, clamp(inr * (max(sd, 0.) * smoothstep(.2, .85, d) + .16) + out1 * max(-sd, 0.) * .3, 0., 1.) * k); col = mix(col, gA * 1.08, clamp(inr * max(-sd, 0.) * smoothstep(.3, .9, d) * .8 + out1 * (.2 + max(sd, 0.) * .45), 0., 1.) * k); } }`,
    `for (int q = 0; q < 2; q++) { float cs = q == 0 ? 17. : 6.; vec2 u = p / cs + float(q) * 13.3, i = floor(u); float hs = mh(i + 2.); if (hs < .45) { float r = .1 + .22 * mh(i + 4.); vec2 o = fract(u) - .5 - (vec2(mh(i), mh(i + 7.)) - .5) * .35; float d = length(o) / r, sd = dot(o, gW) / (r * max(d, .001)), k = (1. - smoothstep(.4, 1.3, fw * 6. / cs)) * gnd; float inr = 1. - smoothstep(.75, .95, d), rim = smoothstep(.75, .95, d) * (1. - smoothstep(1.05, 1.5, d)); col = mix(col, sd > 0. ? gA : gB, clamp(inr * abs(sd) * d * .9 + rim * max(-sd, 0.) * .0 + rim * .35 * step(sd, 0.), 0., 1.) * k); } }`],
  // crystal ground: flat facets, thin light in the seams. a: glow, b: facet
  crystal: [`{ vec2 c = gCell(p * vec2(.05, .034) + (vec2(n1, mn(p * .03 + 21.)) - .5) * 1.6); col = mix(col, gB, (c.y - .5) * .42 * gnd + .1); float l = gLine(c.x, .001 + .024 * n2 * n2, fw * .045 + .004) * gnd * smoothstep(.5, .7, mn(p * .016 + 6.) * .8 + n1 * .2); col = mix(col, gA, l * .5); gEm += gA * l * (.1 + .35 * (1. - uDay.a)) * (.6 + .4 * sin(tQ.w + c.y * 20.)); }`,
    `{ vec2 i = gId(p, 2.4); float s = gSpot(p, 2.4, .2, .08, fw * .5) * pow(max(sin(tQ.w * (.6 + mh(i)) + mh(i + 3.) * 40.), 0.), 4.); col += gA * s * .7 * gnd; }`],
  // warm islands: rippled sand, tide lines, shells, flowers in the grass. a: ripple shade, b: shell, c: flower
  beach: [`float sa = (1. - smoothstep(tP.y - .2, tP.y + .9, h - tP.x)) * gnd; col = mix(col, gA, smoothstep(.55, .75, mn(p * .05 + 8.)) * .25 * sa);`,
    `{ float r = sin((h - tP.x) * 9. + n1 * 9. + n2 * 4.); col = mix(col, gA, smoothstep(.55, .95, r) * .4 * sa * (1. - smoothstep(.3, .8, fw))); col = mix(col, gB, gSpot(p, 3.1, .35, .06, fw) * sa); } col = mix(col, gC, gSpot(p + 9., 1.8, .5, .13, fw) * step(.56, mn(p * .03 + 30.)) * (1. - sa) * gnd * gK.x); { float g2 = gnd * (1. - sa); col *= 1. - gSpot(p, 2.7, .55, .12, fw) * .12 * g2; } ${clouds}`],
  // metal worlds: stains and streaks, no light lines. b: stain, c: second stain. p: -, stains, -, -
  steel: [`{ float up = 1. - S(fR); float st = smoothstep(.5, .72, mn(p * .021 + 3.) * .7 + n2 * .3) * up; col = mix(col, gB, st * gK.y * .55); col = mix(col, gC, smoothstep(.6, .78, mn(p * .05 + 30.) * .8 + n2 * .2) * gK.y * .4 * up); }`,
    `{ float sc = smoothstep(.74, .8, mn(vec2(p.x * .9 + p.y * .2, p.y * .06 + n1))) * (1. - smoothstep(.2, .5, fw)); col *= 1. - sc * .1 * gnd; }`],
  // hull of a station: six-sided tiles instead of square ones. a: light, b: second tile colour. p as steel, z = size of a tile
  hull: [`{ vec2 q = p / gK.z, r = vec2(1., 1.732), a = mod(q, r) - r * .5, b = mod(q - r * .5, r) - r * .5, gv = dot(a, a) < dot(b, b) ? a : b, id = q - gv; vec2 ag = abs(gv); float e = .5 - max(dot(ag, vec2(.5, .866)), ag.x), up = (1. - S(fR)) * gK.x, hx = mh(floor(id * 2. + .5)), hw = smoothstep(.36, .6, mn(p * .016 + 7.) * .75 + n2 * .25); col = mix(col, gB, smoothstep(.5, 1., hx) * .3 * up); col *= 1. - gLine(e, .009, fw / gK.z) * (.06 + .2 * hw) * up;
  float gl = gLine(abs(e - .06), .008, fw / gK.z) * step(.955, hx) * up; col = mix(col, gA, gl * .7); gEm += gA * gl * (.95 - .5 * uDay.a) * (.6 + .4 * sin(tQ.w * 1.2 + hx * 90.)); }`, ``]
};

export function groundUniforms(g, wind) {
  if (!g) return {}; const C = c => ({value: new THREE.Color(c ?? 0xffffff)}), d = wind?.dir ?? .7;
  return {gA: C(g.a), gB: C(g.b), gC: C(g.c ?? g.a), gK: {value: new THREE.Vector4(...(g.p ?? [1, 1, 1, 1]))}, gW: {value: new THREE.Vector2(Math.sin(d), Math.cos(d))}};
}
export const groundHelp = g => g && KIND[g.k] ? HELP : '';
export const groundCode = g => { const k = g && KIND[g.k]; return k ? `
  { float gnd = (1. - S(fR)) * smoothstep(.15, .9, h - tP.x) * (1. - S(fM)), wet0 = h - tP.x - .3; ${k[0]}
#ifndef LOWQ
  ${k[1]}
#endif
  }` : ''; };
