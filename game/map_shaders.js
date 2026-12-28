// Terrain, water, sky and vegetation shaders (cel look). Owned by the level agent.
import * as THREE from 'three';
import {groundUniforms, groundHelp, groundCode} from './map_ground.js';
import {U as FOW} from './play_fow.js'; // the game's fog of war: {tex, box: (x0, z0, size), on}, read only

const gradTex = vals => { const t = new THREE.DataTexture(new Uint8Array(vals), vals.length, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
export const terrGrad = gradTex([60, 60, 60, 60, 170, 215, 240, 255]);
export const vegGrad = gradTex([80, 165, 235, 255]);

const ENC = 'vec3 enc(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(.0001)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }'; // linear to screen
export const dayU = {value: new THREE.Vector4(1, 1, 1, 1)}; // rgb tint of unlit surfaces by time of day, a = daylight 0..1
export const glintU = {value: 1}; // strength of the light that glitters on the water: 0 while sun and moon change places
// Light of the whole day from the height of the sun (radians): one lamp plays sun and moon and is dark while it changes sides, the sky light fills the gap.
// Shadows fade with the lamp below about 12 degrees. key: lamp, fill: sky light (both 1 at noon), day: tint of sky, haze and water, el/az: where the lamp stands
export function daylight(el, az) {
  const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, s = ss(.1, .4, el), m = ss(.04, .3, -el), sun = el > .03;
  return {sun, key: sun ? s : m * .5, fill: s + m * .9 + (1 - s - m) * 2, day: .3 + .7 * ss(-.25, .5, el), el: sun ? Math.max(.1, el) : .95, az: sun ? az : az + Math.PI, glint: sun ? s : m * .45, warm: 1 - ss(.1, .75, el)};
}
export const sunU = {value: new THREE.Vector3(.4, .8, .4)}; // direction to the sun, follows the game's day cycle
const WDEPTH = 'float wK(float d, float D){ return clamp((1. - exp(-1.7 * max(d, 0.) / D)) / .83, 0., 1.); }'; // depth in metres to 0..1 water colour
const NOISE = `
float mh(vec2 p){ vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// smooth noise on a turned and bent lattice, so no patch ever shows the squares underneath
float mn(vec2 p){ p = vec2(p.x * .84 + p.y * .54, p.y * .84 - p.x * .54); p += .3 * sin(p.yx * vec2(2.1, 1.7) + vec2(1.3, 4.1)); vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mh(i), mh(i + vec2(1., 0.)), f.x), mix(mh(i + vec2(0., 1.)), mh(i + vec2(1., 1.)), f.x), f.y); }
`;

// ---------- Terrain: toon material with a procedural ground blend ----------
// aMask: x lushness (dirt..grass), y metal node, z special (lava crack / glow vein / path), w sand override
export function terrainMaterial(pal, sh) {
  const m = new THREE.MeshToonMaterial({color: 0xffffff, gradientMap: terrGrad});
  const C = c => new THREE.Color(c);
  const u = {
    tG1: {value: C(pal.grass1)}, tG2: {value: C(pal.grass2)}, tDirt: {value: C(pal.dirt)}, tSand: {value: C(pal.sand)},
    tRock: {value: C(pal.rock)}, tRock2: {value: C(pal.rock2)}, tSnow: {value: C(pal.snow)}, tSea: {value: C(pal.seabed)},
    tMetal: {value: C(pal.metal ?? 0x8a96a4)}, tSpec: {value: C(pal.special ?? 0xff6a1a)},
    tP: {value: new THREE.Vector4(sh.water, sh.sandH, sh.snowLine, sh.rockSlope)},
    tQ: {value: new THREE.Vector4(sh.metalAll ? sh.soft ? 2 : 1 : 0, sh.strata ?? .22, sh.glow ?? 0, 0)},
    tR: {value: new THREE.Vector4(sh.specKind ?? 0, sh.snowAll ? 1 : 0, sh.lineDark ?? .3, sh.detail ?? 1)},
    tWS: {value: C(sh.wet?.shallow ?? 0)}, tWD: {value: C(sh.wet?.deep ?? 0)}, tW: {value: new THREE.Vector4(sh.wet ? sh.wet.depth ?? 9 : 0, sh.wet?.murk ?? .9, 0, 0)}, uDay: dayU, uSun: sunU, ...groundUniforms(sh.ground, sh.wind)
  };
  m.userData.u = u; if (sh.ground?.k === 'hull') m.defines = {...m.defines, HEX: 1};
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aMask; varying vec4 vMask; varying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = aMask; vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 tG1, tG2, tDirt, tSand, tRock, tRock2, tSnow, tSea, tMetal, tSpec;
uniform vec3 tWS, tWD; uniform vec4 tP, tQ, tR, tW, uDay; uniform vec3 uSun; varying vec4 vMask; varying vec3 vWP; varying vec3 vWN;
${NOISE}
${WDEPTH}
${groundHelp(sh.ground)}
float eL(float f){ float w = fwidth(f) * 1.3 + 1e-4; return 1. - smoothstep(0., w, abs(f - .5)); }
float S(float x){ return clamp((x - .5) / max(fwidth(x), 1e-4) + .5, 0., 1.); } // edge that stays smooth at every zoom
// deck of uneven panels: 46 m blocks, pushed sideways row by row and cut three times at uneven places. ln: thin seams, worn away in places
vec3 plate(vec2 p, float w, out float ln){
  vec2 b = p / 46.; b.x += mh(vec2(floor(b.y), 3.)); vec2 i = floor(b), f = fract(b), lo = vec2(0.), hi = vec2(1.); float id = mh(i), tn = step(.5, mh(i + 17.));
  for (int k = 0; k < 3; k++) { float r = mh(vec2(id * 97.3, float(k) + 5.)); bool up = mod(float(k) + tn, 2.) < .5; vec2 c = mix(lo, hi, .3 + .4 * r); if (up) { if (f.x < c.x) hi.x = c.x; else { lo.x = c.x; id += .37; } } else { if (f.y < c.y) hi.y = c.y; else { lo.y = c.y; id += .61; } } id = fract(id * 7.13 + r); }
  vec2 g = min(f - lo, hi - f); float d = min(g.x, g.y) * 46.; ln = (1. - smoothstep(.1, .14 + w, d)) * clamp(.4 / w, 0., 1.) * (1. - .75 * smoothstep(.42, .62, mn(p * .023 + 70.)));
  return tMetal * (.95 + .07 * id);
}
// steel walls between two decks: upright panels with thin seams, one tone. q: metres along the wall and up
vec3 steel(vec2 q, float w){
  vec2 c = q / vec2(11., 6.5), g = .5 - abs(fract(c) - .5), aa = vec2(w) / vec2(11., 6.5) + .004; float far = 1. - smoothstep(.7, 2.2, w);
  float ln = max(1. - smoothstep(.012, .012 + aa.x, g.x), 1. - smoothstep(.016, .016 + aa.y, g.y));
  return tRock2 * (1.08 + .06 * mh(floor(c) + 9.) * far) * (1. - .17 * ln * far);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float crackK = 0., faceK = 0.; vec3 faceN = vec3(0., 1., 0.), gEm = vec3(0.); // glowing cracks and other light in the ground, reused by the emissive part
{
  float h = vWP.y; vec3 nn = normalize(vWN); float slope = 1. - nn.y; vec2 p = vWP.xz;
  float fw = max(length(dFdx(p)), length(dFdy(p))), nearK = 1. - smoothstep(.35, 1.1, fw);
  float n1 = mn(p * .035), n2 = mn(p * .16 + 3.1), n3 = .5;
#ifndef LOWQ
  if (nearK > .0) n3 = mix(.5, mn(p * .7 - 1.7), nearK);
#endif
  float line = 0., wall = 0.; vec3 col, wallC = vec3(0.);
  if (tQ.x > .5) {
    faceN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); vec3 fn = faceN * mat3(viewMatrix); float fs = 1. - abs(fn.y), hl = length(nn.xz), ax = tQ.x > 1.5 ? 0. : hl < .03 ? 1. : smoothstep(.975, .995, max(abs(nn.x), abs(nn.z)) / hl); // ax: walls that follow the grid
    wall = smoothstep(tP.w - .015, tP.w + .015, fs) * ax; faceK = max(wall, 1. - smoothstep(.0015, .008, fs)); wall = max(wall, S((slope - tP.w) / .06 + .5) * (1. - ax));
    if (tQ.x > 1.5) wallC = tRock2 * (.86 + .26 * mn(p * .12 + h * .16) + .12 * n2); else wallC = steel(vec2(abs(fn.x) > abs(fn.z) ? p.y : p.x, h), fw);
    float pl = 0.;
#ifdef HEX
    col = tMetal;
#else
    col = plate(p, fw, pl); if (tQ.x > 1.5) pl *= .4 * smoothstep(.45, .6, mn(p * .03 + 11.)); col *= 1. - pl * .24; // battered land: only scraps of the seams are left
#endif
    if (vMask.w > .2) { // ramp: darker worn tread plates between two painted edges
      float m = vMask.w, aw = fwidth(m) + .004, in1 = smoothstep(.5 - aw, .5 + aw, m), wear = smoothstep(.3, .62, mn(p * .11 + 27.) * .6 + n2 * .4);
      col = mix(col, mix(tMetal * .66, tMetal * .84, wear), in1); pl *= 1. - in1 * .6;
      col *= 1. - .13 * in1 * smoothstep(.25, .75, abs(fract(h * 1.1) - .5) * 2.) * nearK; // low treads across the way, only up close
      float ed = in1 * (1. - smoothstep(.565 - aw, .565 + aw, m)); col = mix(col, mix(vec3(.74, .5, .13), tMetal * .8, wear * .55), ed); }
    pl *= 1. - wall;
    float sea = (tP.x - .6 - h) / 1.2 + .5; col = mix(col, tSea * (1. - pl * .3), S(sea)); line += eL(sea);
  } else {
    float lush = clamp(vMask.x + (n1 - .5) * .55, 0., 1.);
    float fG = (lush - .32) / .12 + .5 + (n2 - .5) * 1.7 + (n3 - .5) * .7; // ragged edge, fine tongues of grass
    col = mix(tDirt, tG2, S(fG)); line += eL(fG) * .6;
    float fG1 = (lush - .64) / .1 + .5 + (n2 - .5) * 1.2;
    col = mix(col, tG1, S(fG1)); line += eL(fG1) * .35;
    float fS = max((tP.x + tP.y - h) / 1.1 + .5 + (n2 - .5) * 1.4, (vMask.w - .5) * 3. + .5 + (n2 - .5) * .8);
    col = mix(col, tSand, S(fS)); line = line * (1. - S(fS)) + eL(fS) * .7;
    float fSea = (tP.x - 1.2 - h) / 1.6 + .5 + (n1 - .5) * .8;
    col = mix(col, tSea, S(fSea));
    float fSn = (h - tP.z) / 3. + .5 + (n1 - .5) * 2.4 - slope * 3. + tR.y * 9.;
    col = mix(col, tSnow, S(fSn)); line = line * (1. - S(fSn)) + eL(fSn) * .8;
  }
  float fR = (slope - tP.w) / .07 + .5 + (n2 - .5) * 1.5 + (tQ.x < .5 ? (mn(p * .07 + 90.) - .5) * 2.6 * (1. - smoothstep(tP.w + .06, tP.w + .16, slope)) + (n3 - .5) * .6 : 0.); // gentle rock breaks up into outcrops, steep walls stay whole
  // rock layers: uneven beds instead of regular stripes
  float bd = mn(vec2(h * tQ.y * 2.1 + n1 * 1.6 + n2 * .35, 4.3)), bw = fwidth(h) * tQ.y * 2.1;
  float bands = smoothstep(.42 - bw, .58 + bw, bd) * .6;
#ifndef LOWQ
  bands += smoothstep(.7, .85, mn(vec2(h * tQ.y * 5.3 + n1 * 2., 9.1))) * .25 * (1. - smoothstep(.2, .6, bw));
#endif
  bands *= mix(.25, 1., smoothstep(tP.w + .02, tP.w + .2, slope)) * (.45 + .55 * smoothstep(.35, .6, mn(p * .05 + h * .06 + 31.))); // on gentle ground and here and there the layers are hidden, no contour lines
  vec3 rc = mix(tRock, tRock2, bands); rc *= .94 + .1 * n2;
  if (tQ.x < .5 && fR > 0.) { float rk = abs(mn(p * .11 + h * .07 + 50.) - mn(p * .11 + h * .07 + 81.)); rc *= 1. - .2 * (1. - smoothstep(.008, .02 + fw * .03, rk)) * (1. - smoothstep(.6, 2., fw)); rc *= 1. + .16 * (smoothstep(.45, .55, mn(p * .09 + n2 * .8 + 12.)) - .5); if (tR.y < .5) rc = mix(rc, tG2, smoothstep(.5, .62, mn(p * .13 + 66.) * .7 + n2 * .3) * .5 * (1. - smoothstep(tP.w + .02, tP.w + .14, slope)) * smoothstep(1.5, 3., h - tP.x)); } // clefts, worn faces and moss instead of flat grey
  if (tQ.x < .5) { col = mix(col, rc, S(fR)); line = line * (1. - S(fR)) + eL(fR); }
  // snow dusting on gentle rock above the snow line
  if (tQ.x < .5) { float fRs = (h - tP.z - 6.) / 3. + .5 - slope * 2.5 + (n3 - .5) * 1.5; col = mix(col, tSnow, S(fRs) * S(fR)); line *= 1. - .9 * S(fRs + .4); }
  if (tW.x > .5) col = mix(col, tSea, smoothstep(.1, 1.8, tP.x - h) * .85); // everything under water, cliffs too, turns to sea floor
  // metal node patch
  if (vMask.y > .01 && tQ.x < .5) { // a deposit in open land: grass wears thin, bare soil, then broken rock with thin veins of ore. Everything in the colours of the map
    float e = vMask.y * 1.45 + (n2 - .5) * 1.5 + (n3 - .5) * .8, soil = smoothstep(.45, .95, e), core = smoothstep(.95, 1.35, e);
    col = mix(col, mix(col, mix(tDirt, tRock, .4), .8) * (.8 + .3 * n3), soil * .9); line *= 1. - soil * .8;
    col = mix(col, mix(tRock, tRock2, smoothstep(.42, .58, mn(p * .5 + 13.))) * (.62 + .3 * n3), core * .75);
    float v = abs(mn(p * .3 + 20.) - mn(p * .3 + 61.)); col = mix(col, tMetal * 1.15 + .06, (1. - smoothstep(.018, .04 + fw * .05, v)) * smoothstep(.8, 1.15, e) * .6);
  }
  float fM = tQ.x < .5 ? -9. : vMask.y * 1.6 - .3 + (n3 - .5) * .5;
#ifdef LOWQ
  col = mix(col, tMetal, S(fM)); line += eL(fM);
#else
  { float pl; vec3 mc = plate(p, fw, pl); mc = mix(tMetal, mc, .55) * (1. - pl * .22); col = mix(col, mc, S(fM)); line += eL(fM); }
#endif
  // special: 1 lava cracks, 2 glowing veins, 3 path/scorch
  float fX = vMask.z + (n2 - .5) * .5;
  float fXs = S(fX), fXl = eL(fX), cr = tR.x < .5 ? 1. : abs(mn(p * .22 + h * vec2(.13, .1)) - mn(p * .22 + h * vec2(.13, .1) + 7.3));
  if (tR.x > 2.5) { col = mix(col, tSpec, fXs * .85); line += fXl * .5; }
  else if (tR.x > .5) { crackK = fXs * (1. - smoothstep(.016, .026 + fw * .025, cr)); col = mix(col, tSpec, crackK); }
  ${groundCode(sh.ground)}
  if (vMask.z < -.15 && tQ.x < .5) { // gravel way down to the water, paler than the ground around it, nothing glows on it
    float k = smoothstep(.34, .5, -vMask.z + (n2 - .5) * .25); gEm *= 1. - k; crackK *= 1. - k; col = mix(col, max(tSand * 1.25 + .03, vec3(.21, .19, .17)) * (.9 + .2 * n3), k * .85); }
  if (wall > 0.) { col = mix(col, wallC, wall); gEm *= 1. - wall; if (tW.x > .5) col = mix(col, tSea, smoothstep(.1, 1.8, tP.x - h) * .85); } // steel walls stay clean
  // damp strip where the water laps, so the shore reads clearly
  float wl = h - tP.x; col *= 1. - .2 * smoothstep(-.6, 0., wl) * (1. - smoothstep(.25, .7 + n2 * .5, wl)) * step(.5, tW.x);
  col *= .95 + .07 * n3 + (n1 - .5) * .08 * tR.w;
  if (tQ.x < .5) col *= 1. + .11 * (smoothstep(.42, .58, mn(p * .075 + n2 * .7 + 140.)) - .5); // brushed tones, so no meadow or beach is one flat colour
  col *= 1. - clamp(line, 0., 1.) * tR.z * mix(1., .4, smoothstep(.4, 1.6, fw)); // thinner looking ink from far away
  diffuseColor.rgb *= col;
}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (faceK > 0.) normal = normalize(mix(normal, faceN, faceK));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += tSpec * crackK * tQ.z * (.75 + .25 * sin(tQ.w * 2. + vWP.x * .05)) + gEm;`)
      // cast shadow and slopes turned away from the sun reach the same darkness, so cliffs shade evenly
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*) : 1\.0;/,
        'directLight.color *= mix( min( .235 / max( getGradientIrradiance( geometryNormal, directLight.direction ).r, .235 ), 1. ), 1., ( directLight.visible && receiveShadow ) ? $1 : 1.0 );'))
      // under water the ground takes on the water's own colour, so the surface can stay clear and submerged units show as soft shapes
      .replace('#include <opaque_fragment>', `if (tW.x > .5) { float wd = tP.x - vWP.y, k = wK(wd, tW.x);
  vec3 wc = mix(tWS, tWD, k) * uDay.rgb; outgoingLight = mix(outgoingLight, wc, smoothstep(0., tW.x * .75, wd) * tW.y); }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'terrain-v9' + (sh.ground?.k ?? '');
  return m;
}

// ---------- Water (also lava, swamp, alien sea) ----------
// Field per point (texture inside the map, vertex attribute outside): x ground height or depth, y metres to the shore, zw flow along rivers.
// Everything small fades out once it is only a few pixels wide, so the surface stays calm and still when zoomed out.
export function waterMaterial(o, hTex, size, N) {
  const C = c => new THREE.Color(c);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), wind = o.wind ?? {dir: .6, strength: .5};
  Object.assign(uniforms, {
    uH: {value: hTex}, uSize: {value: size}, uN: {value: N}, uLevel: {value: o.level}, uTime: {value: 0},
    uShallow: {value: C(o.shallow)}, uDeep: {value: C(o.deep)}, uFoam: {value: C(o.foam)}, uTint: {value: C(o.tint ?? 0xffffff)},
    uHalf: {value: size / 2}, uDay: dayU, uSun: sunU, uGlint: glintU, uStyle: {value: o.style}, uAlpha: {value: o.alpha ?? .82}, uDepth: {value: o.depth ?? 9}, uWave: {value: o.wave ?? .25},
    uWind: {value: new THREE.Vector2(Math.sin(wind.dir), Math.cos(wind.dir))}
  });
  return new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: o.style !== 1, depthWrite: o.style === 1, defines: o.vdepth ? {VDEPTH: 1} : {},
    vertexShader: `uniform float uTime, uWave, uHalf, uSize, uN, uLevel; uniform sampler2D uH; varying vec3 vW;
#ifdef VDEPTH
attribute vec4 aW; varying vec4 vF;
#endif
#include <fog_pars_vertex>
void main(){ vec4 w = modelMatrix * vec4(position, 1.);
#ifdef VDEPTH
  vF = aW; float d = aW.x;
#else
  float d = uLevel - texture2D(uH, ((w.xz / uSize + .5) * uN + .5) / (uN + 1.)).r;
#endif
  // only open, deep water heaves (rough seas); shores and the map border stay flat, so nothing flickers there
  float amp = max(uWave - .25, 0.) * smoothstep(3., 8., d) * smoothstep(0., 30., abs(max(abs(w.x), abs(w.z)) - uHalf));
#ifdef VDEPTH
  amp *= 1. - smoothstep(120., 300., max(abs(w.x), abs(w.z)) - uHalf); // the cells get too wide for waves
#endif
  w.y += amp * (sin(w.x * .08 + uTime * .9) * .5 + sin(w.z * .1 - uTime * .7) * .35 + sin((w.x + w.z) * .045 + uTime * .5) * .45);
  vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform sampler2D uH;
#ifdef VDEPTH
varying vec4 vF;
#endif
uniform float uSize, uN, uLevel, uTime, uStyle, uAlpha, uDepth, uWave, uHalf;
uniform float uGlint; uniform vec3 uShallow, uDeep, uFoam, uTint, uSun; uniform vec4 uDay; uniform vec2 uWind; varying vec3 vW;
#include <fog_pars_fragment>
${NOISE}
${ENC}
${WDEPTH}
float soft(float x){ float w = clamp(fwidth(x) * 1.5, .2, .5); return floor(x) + smoothstep(.5 - w, .5 + w, fract(x)); }
// short streaks along the river: a few samples of round noise averaged along the flow
float streak(vec2 q, vec2 dir){ float s = 0.; for (int i = 0; i < 5; i++) s += mn((q + dir * float(i) * 2.6) * .42); return s * .2; }
void main(){
  vec2 p = vW.xz; float t = uTime;
#ifdef VDEPTH
  vec4 T = vF; float d = T.x;
#else
  vec4 T = texture2D(uH, ((p / uSize + .5) * uN + .5) / (uN + 1.)); float d = uLevel - T.r;
#endif
  float sd = T.g; vec2 fl = T.ba; d = max(d, 0.);
  float fw = max(length(dFdx(p)), length(dFdy(p))); // metres per pixel
  float n1 = mn(p * .021 + t * vec2(.012, .009)), n2 = mn(p * .055 - t * vec2(.014, .02));
  vec3 col; float a;
  if (uStyle > .5 && uStyle < 1.5) {
    // lava: slow dark plates with bright seams between them, hottest along the banks
    vec2 q = p + vec2(n2, n1) * 9. + uWind * t * .5;
    float seam = abs(mn(q * .085) - mn(q * .085 + 17.7)), fine = abs(mn(q * .21 + 4.) - mn(q * .21 + 31.));
    float pulse = .5 + .5 * sin(t * .8 + n1 * 9.), aa = fw * .035;
    float hot = 1. - smoothstep(.03, .2 + aa, seam), core = 1. - smoothstep(.0, .055 + aa, seam);
    hot = max(hot, (1. - smoothstep(.0, .06 + aa, fine)) * .35 * (1. - smoothstep(.6, 1.8, fw)));
    float bank = 1. - smoothstep(.5, 6. + n2 * 3., sd);
    vec3 crust = mix(uDeep * .2, uDeep * .42, smoothstep(.35, .7, n2));
    col = mix(crust, mix(uDeep, uShallow, .35 + .3 * pulse), max(hot * .9, bank * .75));
    col = mix(col, uFoam, max(core * .65, (1. - smoothstep(.6, 1.6 + fw, sd)) * .7));
    gl_FragColor = vec4(enc(col), 1.);
  } else {
    float swamp = step(1.5, uStyle) * (1. - step(2.5, uStyle)), alien = step(2.5, uStyle), rough = clamp((uWave - .1) * 2., 0., 1.) * (1. - swamp);
    vec2 fdir = fl / max(length(fl), 1e-3); float flow = smoothstep(.08, .5, length(fl)), openW = (1. - flow) * smoothstep(3., 22., sd);
    // depth colour: gentle bands with soft, wandering edges
    float k = wK(d, uDepth), kb = soft(k * 5. + (n2 - .5) * .9) / 5.; k = clamp(mix(k, kb, .6), 0., 1.);
    col = mix(uShallow, uDeep, k);
    // long slow swell, seen as light and shade only
    float s1 = sin(dot(p, uWind) * .062 - t * .5 + n1 * 5.), s2 = sin(dot(p, vec2(-uWind.y, uWind.x) + uWind * .4) * .037 + t * .31 + n2 * 3.);
    float swell = s1 * .6 + s2 * .4;
    col *= 1. + swell * (.03 + .05 * rough) * openW * (1. - swamp * .7);
    float crest = 0.;
#ifndef LOWQ
    // a few soft crests, running with the wind
    float along = dot(p, uWind) + n1 * 26., across = dot(p, vec2(-uWind.y, uWind.x));
    float c = mn(vec2(along * .6 - t * .7, across * .09)) * .55 + mn(vec2(along * .09 - t * .2 + 5., across * .035 + 9.)) * .45;
    crest = smoothstep(.71 - rough * .05, .82, c) * (.06 + .09 * rough) * openW * (1. - smoothstep(.5, 1.7, fw)) * (1. - swamp);
    // rivers: faint streaks carried along the course, two overlapping phases so nothing stretches
    if (flow > .01) {
      float ph = fract(t * .11), p2 = fract(ph + .5), st = mix(streak(p - fdir * ph * 22., fdir), streak(p + 40. - fdir * p2 * 22., fdir), abs(ph * 2. - 1.));
      crest = max(crest, smoothstep(.53, .72, st) * .3 * flow * smoothstep(1., 5., sd) * (1. - smoothstep(.45, 1.4, fw)));
    }
#endif
    // shore: a clean line that follows the coast, and one faint wave rolling in
    float lap = sin(t * .8 + n2 * 9.) * .35, wid = mix(1.25, .45, swamp) + (n2 - .5) * .9 + lap * (1. - swamp) + rough * .5, aa = max(.4, fw);
    float foam = (1. - smoothstep(wid - aa, wid + aa, sd)) * mix(.88, .4, swamp) * mix(1., .65, flow);
#ifdef VDEPTH
    foam *= 1. - smoothstep(10., 90., max(abs(p.x), abs(p.y)) - uHalf); // the far coast is coarse, no bright line there
#endif
    float ph = fract(t * .085 + n1 * 1.4), r = mix(9., 1.8, ph), roll = (1. - smoothstep(.25, .7 + aa, abs(sd - r))) * sin(ph * 3.1416) * (.3 + .2 * rough) * (1. - swamp) * (1. - flow) * (1. - smoothstep(1., 2.2, fw));
    if (alien > .5) { // glowing sea: broad soft veins, brighter towards the coast
      vec2 q = p + vec2(n2, n1) * 14.; float v = abs(mn(q * .05 + t * .02) - mn(q * .05 + 15.3 - t * .016));
      col += uShallow * (1. - smoothstep(.0, .13 + fw * .03, v)) * .2 * (1. - k * .4);
      col += uShallow * exp(-max(sd, 0.) * .16) * .22;
    }
    if (swamp > .5) { // thin still scum, close to the water colour
      float sc = mn(p * .06 + 3.) * .6 + mn(p * .17 - t * .01) * .4; col = mix(col, uShallow * 1.12, smoothstep(.56, .56 + max(.05, fw * .08), sc) * .3);
    }
    vec3 V = normalize(cameraPosition - vW), L = normalize(uSun);
    float fres = pow(clamp(1. - V.y, 0., 1.), 4.); col = mix(col, mix(col, uFoam, .5), fres * .35 * (1. - swamp * .6));
    float white = max(max(foam, roll), crest);
    col = mix(col, uFoam, white);
    // sun: a soft sheen, with small sparkles only where the sun really mirrors
    float ld = smoothstep(.02, .2, L.y) * uGlint, m = max(dot(reflect(-L, vec3(0., 1., 0.)), V), 0.), sheen = pow(m, 26.) * .13, gl = 0., near = 1. - smoothstep(.12, .3, fw);
#ifndef LOWQ
    if (m > .8 && near > .01) { // sparse round twinkles, each at its own place and moment
      vec2 c0 = p / 2.6 + n1 * 2., id = floor(c0); float h1 = mh(id), h2 = mh(id + 57.);
      float rr = length(fract(c0) - .5 - (vec2(h1, h2) - .5) * .6);
      gl = (1. - smoothstep(.05, .13, rr)) * step(.72, h2) * pow(max(sin(t * (.7 + h1) + h2 * 40.), 0.), 6.) * .7 * near * smoothstep(.84, .97, m) * (1. - rough * .7);
    }
#endif
    float spec = (sheen + gl) * ld * (1. - swamp * .8) * smoothstep(0., 2., sd); col += mix(uFoam, vec3(1., .95, .85), .5) * spec;
    a = mix(.3, uAlpha * .62, smoothstep(0., uDepth * .55, d));
    a = clamp(max(a, white) + spec * .6, 0., 1.);
    gl_FragColor = vec4(enc(col * uTint * mix(uDay.rgb, vec3(1.), alien * .45)), a);
  }
#ifdef USE_FOG
  { float ff = smoothstep(fogNear, fogFar, vFogDepth); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ff); gl_FragColor.a = mix(gl_FragColor.a, 1., ff); }
#endif
}`
  });
}

// ---------- Sky dome: gradient, sun glow, optional stars and aurora ----------
export function skyMaterial(s) {
  const C = c => new THREE.Color(c);
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {top: {value: C(s.top)}, hor: {value: C(s.horizon)}, bot: {value: C(s.bottom ?? s.horizon)}, haze: {value: C(s.fogCol ?? s.horizon)}, uDay: dayU, sunDir: {value: new THREE.Vector3(0, 1, 0)},
      sunCol: {value: C(s.sunGlow ?? s.sunCol ?? 0xffffff)}, stars: {value: s.stars ?? 0}, aurora: {value: s.aurora ?? 0}, flash: {value: 0}, time: {value: 0}},
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: `uniform vec3 top, hor, bot, haze, sunDir, sunCol; uniform vec4 uDay; uniform float stars, aurora, flash, time; varying vec3 vD;
${NOISE}
${ENC}
void main(){ vec3 d = normalize(vD); float y = d.y;
  vec3 c = y > 0. ? mix(hor, top, pow(smoothstep(0., .55, y), .8)) : mix(hor, bot, smoothstep(0., .25, -y));
  float s = max(dot(d, normalize(sunDir)), 0.);
  c += sunCol * (pow(s, 600.) * 2.5 + pow(s, 24.) * .28 + pow(s, 4.) * .12);
  float st = max(stars, (1. - uDay.a) * .9);
  if (st > 0.) { vec2 q = vec2(atan(d.z, d.x) * 60., d.y * 90.); float h = mh(floor(q)); vec2 f = fract(q) - .5;
    c += vec3(step(.985, h) * (1. - smoothstep(.05, .25, length(f))) * st * smoothstep(.0, .2, y)) / max(uDay.rgb, vec3(.05)); }
  if (aurora > 0.) { float b = mn(vec2(atan(d.z, d.x) * 4. + time * .05, time * .1)); float band = (1. - smoothstep(0., .25, abs(y - .32 - b * .18)));
    float rays = .6 + .4 * sin(atan(d.z, d.x) * 70. + b * 10.); c += mix(vec3(.2, 1., .6), vec3(.6, .3, 1.), b) * band * rays * aurora * .55; }
  c = mix(c, haze, (1. - smoothstep(.015, .12, y))); c *= uDay.rgb; // meets the distance fog of the far terrain
  c = mix(c, vec3(.85, .9, 1.), flash);
  gl_FragColor = vec4(enc(c), 1.); }`
  });
}

// ---------- Fog of war beyond the border ----------
// Next to the map it is the game's fog at the nearest border point, then it blends into one even darkness (wfK) over 140 m.
const OUTFOG = `uniform sampler2D wfTex; uniform vec4 wfBox; uniform float wfK;
float outFog(vec2 p){ vec2 c = wfBox.xy + wfBox.z * .5, q = abs(p - c) - wfBox.z * .5; float d = length(max(q, 0.)); vec2 t = clamp((p - wfBox.xy) / wfBox.z, .002, .998);
  return mix(texture2D(wfTex, t).a, wfK, smoothstep(0., 140., d)); }`;
const outU = {wfTex: FOW.tex, wfBox: FOW.box, wfK: {value: 0}};
export const outsideFog = {
  U: outU,
  material: rgb => new THREE.ShaderMaterial({transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: {...outU, c: {value: new THREE.Vector3(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255)}},
    vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 c; varying vec2 vP;\n${OUTFOG}\n${ENC}\nvoid main(){ gl_FragColor = vec4(enc(c), outFog(vP)); }`}),
  // plants outside stand above that sheet: they take the same darkness themselves
  patch(m) {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
    m.onBeforeCompile = function (s, r) {
      prev?.call(m, s, r); Object.assign(s.uniforms, outU);
      s.vertexShader = 'varying vec3 vWf;\n' + s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
{ vec4 wq = vec4(transformed, 1.); float y0 = modelMatrix[3][1];
#ifdef USE_INSTANCING
  wq = instanceMatrix * wq; y0 += instanceMatrix[3][1];
#endif
  wq = modelMatrix * wq; vWf = vec3(wq.xz, wq.y - y0); }`);
      const k = s.fragmentShader.lastIndexOf('}');
      s.fragmentShader = 'varying vec3 vWf;\n' + OUTFOG + '\n' + s.fragmentShader.slice(0, k) + '\nif (wfK > .01) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.194, .240, .310), outFog(vWf.xy) * smoothstep(1.2, 3.6, vWf.z));\n}';
    };
    m.customProgramCacheKey = () => (key ? key() : '') + '|of'; return m;
  }
};

// ---------- Vegetation: toon with wind sway + matching instanced outline ----------
const SWAY = `
#ifdef USE_INSTANCING
  vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
  vec2 ip = vec2(0.);
#endif
  float sw = max(transformed.y, 0.) * vSway;
  transformed.x += sin(vTime * 1.6 + ip.x * .07 + ip.y * .05) * sw * (.6 + vWind);
  transformed.z += cos(vTime * 1.3 + ip.y * .06) * sw * .5 * (.6 + vWind);
`;
export const vegU = {vTime: {value: 0}, vWind: {value: .5}};
const vegMats = new Map();
export function vegMaterial(kind, sway, color = 0xffffff, out = false) { // out: stands outside the map, see outsideFog
  const k = kind + sway + ':' + color + (out ? 'o' : '');
  if (vegMats.has(k)) return vegMats.get(k);
  let m;
  if (kind === 'glow') m = new THREE.MeshBasicMaterial({color, toneMapped: false});
  else m = new THREE.MeshToonMaterial({color, gradientMap: vegGrad, vertexColors: true, side: kind === 'soft' ? THREE.DoubleSide : THREE.FrontSide});
  if (sway > 0 || kind !== 'glow') {
    m.onBeforeCompile = s => {
      // aT: how much of the plant's own colour a vertex takes (crown 1, trunk 0), so trunk and crown are one mesh
      if (kind !== 'glow') s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT;').replace('#include <color_vertex>', `vColor = color;
#ifdef USE_INSTANCING_COLOR
  vColor *= mix(vec3(1.), instanceColor, aT);
#endif`);
      if (sway > 0) Object.assign(s.uniforms, {vTime: vegU.vTime, vWind: vegU.vWind, vSway: {value: sway}});
      if (sway > 0) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float vTime, vWind, vSway;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY);
    };
    m.customProgramCacheKey = () => 'veg2' + kind + sway;
  }
  if (out) outsideFog.patch(m); vegMats.set(k, m); return m;
}
const olMats = new Map();
export function vegOutline(sway, thick = .07, out = false) {
  const k = sway + ':' + thick + (out ? 'o' : '');
  if (olMats.has(k)) return olMats.get(k);
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]);
  Object.assign(u, {vTime: vegU.vTime, vWind: vegU.vWind, vSway: {value: sway}, th: {value: thick}, c: {value: new THREE.Color(0x14161b)}});
  const m = new THREE.ShaderMaterial({
    uniforms: u, fog: true, side: THREE.BackSide,
    vertexShader: `uniform float vTime, vWind, vSway, th;
#include <fog_pars_vertex>
void main(){ vec3 transformed = position + normal * th;
${SWAY}
  vec4 w = vec4(transformed, 1.);
#ifdef USE_INSTANCING
  w = instanceMatrix * w;
#endif
  vec4 mvPosition = modelViewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 c;
#include <fog_pars_fragment>
${ENC}
void main(){ gl_FragColor = vec4(c, 1.);
#ifdef USE_FOG
  { float ff = smoothstep(fogNear, fogFar, vFogDepth); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ff); gl_FragColor.a = mix(gl_FragColor.a, 1., ff); }
#endif
}`
  });
  if (out) outsideFog.patch(m); olMats.set(k, m); return m;
}

// ---------- Particle points (rain is lines, the rest are points) ----------
export function pointsMaterial(o) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {t: {value: 0}, c: {value: new THREE.Color(o.color)}, c2: {value: new THREE.Color(o.color2 ?? o.color)}, ctr: {value: new THREE.Vector3()},
      box: {value: new THREE.Vector3(...o.box)}, vel: {value: new THREE.Vector3(...o.vel)}, sz: {value: o.size}, op: {value: o.opacity ?? .9}, wob: {value: o.wobble ?? 0}, zs: {value: 1}},
    vertexShader: `uniform float t, sz, wob, zs; uniform vec3 ctr, box, vel; attribute float aS; varying float vS; varying float vA;
void main(){ vec3 p = position + vel * t + vec3(sin(t * 1.3 + aS * 40.), 0., cos(t * 1.1 + aS * 30.)) * wob;
  p = mod(p - ctr / zs + box * .5, box) - box * .5; float fy = p.y / box.y + .5; p = p * zs + ctr;
  vS = aS; vA = smoothstep(0., .12, fy) * (1. - smoothstep(.85, 1., fy));
  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = max(sz * zs * (.6 + aS * .8) * 300. / max(-mv.z, 1.), 1.3); }`,
    fragmentShader: `uniform vec3 c, c2; uniform float op, t; varying float vS; varying float vA;
void main(){ vec2 q = gl_PointCoord - .5; float r = length(q); if (r > .5) discard;
  float blink = .55 + .45 * sin(t * 3. + vS * 50.);
  gl_FragColor = vec4(mix(c, c2, step(.5, vS)), op * vA * (1. - smoothstep(.3, .5, r)) * mix(1., blink, step(.7, vS))); }`
  });
}
export function rainMaterial(o) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {t: {value: 0}, c: {value: new THREE.Color(o.color)}, ctr: {value: new THREE.Vector3()}, box: {value: new THREE.Vector3(...o.box)}, vel: {value: new THREE.Vector3(...o.vel)}, len: {value: o.len}, op: {value: o.opacity}, zs: {value: 1}},
    vertexShader: `uniform float t, len, zs; uniform vec3 ctr, box, vel; attribute float aEnd; varying float vA;
void main(){ vec3 p = position + vel * t; p = (mod(p - ctr / zs + box * .5, box) - box * .5) * zs + ctr; p -= normalize(vel) * len * zs * aEnd;
  vA = 1. - aEnd * .8; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: 'uniform vec3 c; uniform float op; varying float vA; void main(){ gl_FragColor = vec4(c, op * vA); }'
  });
}
