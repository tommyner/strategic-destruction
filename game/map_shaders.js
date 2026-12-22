// Terrain, water, sky and vegetation shaders (cel look). Owned by the level agent.
import * as THREE from 'three';

const gradTex = vals => { const t = new THREE.DataTexture(new Uint8Array(vals), vals.length, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
export const terrGrad = gradTex([88, 160, 220, 255]);
export const vegGrad = gradTex([80, 165, 235, 255]);

const ENC = 'vec3 enc(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(.0001)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }'; // linear to screen
export const dayU = {value: new THREE.Vector4(1, 1, 1, 1)}; // rgb tint of unlit surfaces by time of day, a = daylight 0..1
const NOISE = `
float mh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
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
    tQ: {value: new THREE.Vector4(sh.metalAll ? 1 : 0, sh.strata ?? .22, sh.glow ?? 0, 0)},
    tR: {value: new THREE.Vector4(sh.specKind ?? 0, sh.snowAll ? 1 : 0, sh.lineDark ?? .38, sh.detail ?? 1)}
  };
  m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aMask; varying vec4 vMask; varying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = aMask; vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 tG1, tG2, tDirt, tSand, tRock, tRock2, tSnow, tSea, tMetal, tSpec;
uniform vec4 tP, tQ, tR; varying vec4 vMask; varying vec3 vWP; varying vec3 vWN;
${NOISE}
float eL(float f){ float w = fwidth(f) * 1.3 + 1e-4; return 1. - smoothstep(0., w, abs(f - .5)); }
vec3 plate(vec2 p, float h, out float ln){
  vec2 c = p / 9.; vec2 g = abs(fract(c) - .5); float id = mh(floor(c));
  ln = step(.46, max(g.x, g.y));
  vec3 col = mix(tMetal, tMetal * .82, step(.5, id)); col = mix(col, tRock * 1.1, step(.85, id));
  vec2 b = abs(fract(c) - .5); float bolt = step(.4, b.x) * step(.4, b.y) * step(max(b.x,b.y), .44);
  col = mix(col, tMetal * 1.25, bolt);
  float strip = step(.5, fract((p.x + p.y) * .09)) * (1. - smoothstep(.0, .2, abs(h - tP.x - .8) - 1.4));
  col = mix(col, vec3(.95, .76, .18), strip * .85);
  return col;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float h = vWP.y; vec3 nn = normalize(vWN); float slope = 1. - nn.y; vec2 p = vWP.xz;
  float n1 = mn(p * .035), n2 = mn(p * .16 + 3.1), n3 = mn(p * .7 - 1.7);
  float line = 0.; vec3 col;
  if (tQ.x > .5) {
    float pl; col = plate(p, h, pl);
    col = mix(col, tRock2, step(.5, (slope - tP.w) / .1 + .5));
    col *= 1. - pl * .35;
    float sea = (tP.x - .6 - h) / 1.2 + .5; col = mix(col, tSea * (1. - pl * .3), step(.5, sea)); line += eL(sea);
  } else {
    float lush = clamp(vMask.x + (n1 - .5) * .55, 0., 1.);
    float fG = (lush - .32) / .12 + .5 + (n2 - .5) * .9;
    col = mix(tDirt, tG2, step(.5, fG)); line += eL(fG) * .6;
    float fG1 = (lush - .64) / .1 + .5 + (n2 - .5) * 1.2;
    col = mix(col, tG1, step(.5, fG1)); line += eL(fG1) * .35;
    float fS = max((tP.x + tP.y - h) / 1.1 + .5 + (n2 - .5) * 1.4, (vMask.w - .5) * 3. + .5 + (n2 - .5) * .8);
    col = mix(col, tSand, step(.5, fS)); line += eL(fS) * .7;
    float fSea = (tP.x - 1.2 - h) / 1.6 + .5 + (n1 - .5) * .8;
    col = mix(col, tSea, step(.5, fSea));
    float fSn = (h - tP.z) / 3. + .5 + (n1 - .5) * 2.4 - slope * 3. + tR.y * 9.;
    col = mix(col, tSnow, step(.5, fSn)); line += eL(fSn) * .8;
  }
  float fR = (slope - tP.w) / .07 + .5 + (n2 - .5) * 1.1;
  float bands = step(.5, fract(h * tQ.y + n1 * 1.3 + n3 * .15));
  vec3 rc = mix(tRock, tRock2, bands);
  if (tQ.x < .5) { col = mix(col, rc, step(.5, fR)); line += eL(fR); }
  // snow dusting on gentle rock above the snow line
  if (tQ.x < .5) { float fRs = (h - tP.z - 6.) / 3. + .5 - slope * 2.5 + (n3 - .5) * 1.5; col = mix(col, tSnow, step(.5, fRs) * step(.5, fR)); }
  // metal node patch
  float fM = vMask.y * 1.6 - .3 + (n3 - .5) * .5;
  if (fM > .2) { float pl; vec3 mc = plate(p * 2.2, 99., pl); mc = mix(tMetal, mc, .6) * (1. - pl * .25); col = mix(col, mc, step(.5, fM)); line += eL(fM) * 1.2; }
  // special: 1 lava cracks, 2 glowing veins, 3 path/scorch
  float fX = vMask.z + (n2 - .5) * .5;
  if (tR.x > .5 && fX > .25) {
    float cr = abs(mn(p * .22) - mn(p * .22 + 7.3));
    float k = step(.5, fX) * (1. - step(.06 + fX * .05, cr));
    if (tR.x > 2.5) { col = mix(col, tSpec, step(.5, fX) * .85); line += eL(fX) * .5; }
    else col = mix(col, tSpec, k);
  }
  col *= .93 + .1 * floor(n3 * 2.99) / 2. + (n1 - .5) * .08 * tR.w;
  col *= 1. - clamp(line, 0., 1.) * tR.z;
  diffuseColor.rgb *= col;
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (tR.x > .5 && tR.x < 2.5) {
  vec2 p = vWP.xz; float fX = vMask.z + (mn(p * .16 + 3.1) - .5) * .5;
  float cr = abs(mn(p * .22) - mn(p * .22 + 7.3));
  float k = step(.5, fX) * (1. - step(.06 + fX * .05, cr));
  totalEmissiveRadiance += tSpec * k * tQ.z * (.75 + .25 * sin(tQ.w * 2. + p.x * .05));
}`);
  };
  m.customProgramCacheKey = () => 'terrain-v2';
  return m;
}

// ---------- Water (also lava, swamp, alien sea) ----------
export function waterMaterial(o, hTex, size, N) {
  const C = c => new THREE.Color(c);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]);
  Object.assign(uniforms, {
    uH: {value: hTex}, uSize: {value: size}, uN: {value: N}, uLevel: {value: o.level}, uTime: {value: 0},
    uShallow: {value: C(o.shallow)}, uDeep: {value: C(o.deep)}, uFoam: {value: C(o.foam)}, uTint: {value: C(o.tint ?? 0xffffff)},
    uHalf: {value: size / 2}, uDay: dayU, uStyle: {value: o.style}, uAlpha: {value: o.alpha ?? .82}, uDepth: {value: o.depth ?? 9}, uWave: {value: o.wave ?? .25}
  });
  return new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: o.style !== 1, depthWrite: o.style === 1, defines: o.vdepth ? {VDEPTH: 1} : {},
    vertexShader: `uniform float uTime, uWave, uHalf; varying vec3 vW;
#ifdef VDEPTH
attribute float aDepth; varying float vD;
#endif
#include <fog_pars_vertex>
void main(){ vec4 w = modelMatrix * vec4(position, 1.);
  // waves fade out at the map border so the inner and outer water meet without a crack
  w.y += uWave * smoothstep(0., 30., abs(max(abs(w.x), abs(w.z)) - uHalf)) * (sin(w.x * .08 + uTime * 1.1) * .5 + sin(w.z * .11 - uTime * .9) * .35 + sin((w.x + w.z) * .045 + uTime * .6) * .45);
  vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#ifdef VDEPTH
  vD = aDepth;
#endif
#include <fog_vertex>
}`,
    fragmentShader: `uniform sampler2D uH;
#ifdef VDEPTH
varying float vD;
#endif
 uniform float uSize, uN, uLevel, uTime, uStyle, uAlpha, uDepth;
uniform vec3 uShallow, uDeep, uFoam, uTint; uniform vec4 uDay; varying vec3 vW;
#include <fog_pars_fragment>
${NOISE}
${ENC}
void main(){
  vec2 uv = vW.xz / uSize + .5; vec2 tc = (uv * uN + .5) / (uN + 1.);
#ifdef VDEPTH
  float d = vD;
#else
  float d = uLevel - texture2D(uH, tc).r;
#endif
  vec2 p = vW.xz; float t = uTime;
  float n = mn(p * .05 + t * vec2(.04, .03)) * .6 + mn(p * .17 - t * vec2(.06, .02)) * .4;
  vec3 col; float a;
  if (uStyle > .5 && uStyle < 1.5) {
    // lava: glowing cells under a dark moving crust
    float c1 = mn(p * .09 + vec2(t * .05, -t * .03)), c2 = mn(p * .23 - vec2(t * .08, t * .02));
    float crust = step(.56, c1 * .65 + c2 * .35);
    float heat = 1. - smoothstep(.0, 2.5, d) * .0;
    col = mix(uShallow, uDeep, step(.45, c2));
    col = mix(col, uFoam, step(.82, c1 * .5 + c2 * .5 + .15 * sin(t * 2. + p.x * .1)));
    col = mix(col, vec3(.16, .07, .06), crust * .85);
    col *= 1. + (1. - smoothstep(.0, 1.2, d)) * .6 * heat;
    gl_FragColor = vec4(col, 1.);
  } else {
    float k = clamp(d / uDepth, 0., 1.);
    k = floor(k * 4. + n * .2) / 4.;
    col = mix(uShallow, uDeep, clamp(k, 0., 1.));
    float foam = 1. - smoothstep(.15, .55 + n * .6, d); if (uStyle > 1.5 && uStyle < 2.5) foam = (1. - smoothstep(.03, .1 + n * .1, d)) * .6;
    float ring = step(.8, sin(d * 2.4 - t * 1.7 + n * 4.)) * (1. - smoothstep(.6, 3.2 + n, d));
    float glint = step(.93, sin(p.x * .21 + p.y * .13 + t * 1.4 + n * 7.)) * step(.58, mn(p * .07 + vec2(t * .04, t * .03))) * .55;
    if (uStyle > 2.5) { // alien: glowing caustic lines
      float c = abs(mn(p * .11 + t * .04) - mn(p * .11 + 5.3 - t * .03));
      col = mix(col, uFoam, (1. - step(.018, c)) * .55);
    }
    if (uStyle > 1.5 && uStyle < 2.5) glint *= .2; // murky swamp
    col = mix(col, uFoam, max(max(foam, ring * .75), glint * (1. - k * .3)));
    a = mix(uAlpha * .45, uAlpha, clamp(d / (uDepth * .5), 0., 1.));
    a = max(a, max(foam, ring * .7));
    gl_FragColor = vec4(enc(col * uTint * (uStyle > 2.5 ? mix(vec3(1.), uDay.rgb, .5) : uDay.rgb)), a);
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
  if (aurora > 0.) { float b = mn(vec2(atan(d.z, d.x) * 4. + time * .05, time * .1)); float band = smoothstep(.25, .0, abs(y - .32 - b * .18));
    float rays = .6 + .4 * sin(atan(d.z, d.x) * 70. + b * 10.); c += mix(vec3(.2, 1., .6), vec3(.6, .3, 1.), b) * band * rays * aurora * .55; }
  c = mix(c, haze, smoothstep(.12, .015, y)); c *= uDay.rgb; // meets the distance fog of the far terrain
  c = mix(c, vec3(.85, .9, 1.), flash);
  gl_FragColor = vec4(enc(c), 1.); }`
  });
}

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
export function vegMaterial(kind, sway, color = 0xffffff) {
  const k = kind + sway + ':' + color;
  if (vegMats.has(k)) return vegMats.get(k);
  let m;
  if (kind === 'glow') m = new THREE.MeshBasicMaterial({color, toneMapped: false});
  else m = new THREE.MeshToonMaterial({color, gradientMap: vegGrad, vertexColors: true, side: kind === 'soft' ? THREE.DoubleSide : THREE.FrontSide});
  if (sway > 0) {
    m.onBeforeCompile = s => {
      s.uniforms.vTime = vegU.vTime; s.uniforms.vWind = vegU.vWind; s.uniforms.vSway = {value: sway};
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float vTime, vWind, vSway;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY);
    };
    m.customProgramCacheKey = () => 'veg' + kind + sway;
  }
  vegMats.set(k, m); return m;
}
const olMats = new Map();
export function vegOutline(sway, thick = .07) {
  const k = sway + ':' + thick;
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
  olMats.set(k, m); return m;
}

// ---------- Particle points (rain is lines, the rest are points) ----------
export function pointsMaterial(o) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {t: {value: 0}, c: {value: new THREE.Color(o.color)}, c2: {value: new THREE.Color(o.color2 ?? o.color)}, ctr: {value: new THREE.Vector3()},
      box: {value: new THREE.Vector3(...o.box)}, vel: {value: new THREE.Vector3(...o.vel)}, sz: {value: o.size}, op: {value: o.opacity ?? .9}, wob: {value: o.wobble ?? 0}},
    vertexShader: `uniform float t, sz, wob; uniform vec3 ctr, box, vel; attribute float aS; varying float vS; varying float vA;
void main(){ vec3 p = position + vel * t + vec3(sin(t * 1.3 + aS * 40.), 0., cos(t * 1.1 + aS * 30.)) * wob;
  p = mod(p - ctr + box * .5, box) - box * .5 + ctr;
  vS = aS; float fy = (p.y - ctr.y) / box.y + .5; vA = smoothstep(0., .12, fy) * smoothstep(1., .85, fy);
  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = sz * (.6 + aS * .8) * 300. / max(-mv.z, 1.); }`,
    fragmentShader: `uniform vec3 c, c2; uniform float op, t; varying float vS; varying float vA;
void main(){ vec2 q = gl_PointCoord - .5; float r = length(q); if (r > .5) discard;
  float blink = .55 + .45 * sin(t * 3. + vS * 50.);
  gl_FragColor = vec4(mix(c, c2, step(.5, vS)), op * vA * (1. - smoothstep(.3, .5, r)) * mix(1., blink, step(.7, vS))); }`
  });
}
export function rainMaterial(o) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {t: {value: 0}, c: {value: new THREE.Color(o.color)}, ctr: {value: new THREE.Vector3()}, box: {value: new THREE.Vector3(...o.box)}, vel: {value: new THREE.Vector3(...o.vel)}, len: {value: o.len}, op: {value: o.opacity}},
    vertexShader: `uniform float t, len; uniform vec3 ctr, box, vel; attribute float aEnd; varying float vA;
void main(){ vec3 p = position + vel * t; p = mod(p - ctr + box * .5, box) - box * .5 + ctr; p -= normalize(vel) * len * aEnd;
  vA = 1. - aEnd * .8; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: 'uniform vec3 c; uniform float op; varying float vA; void main(){ gl_FragColor = vec4(c, op * vA); }'
  });
}
