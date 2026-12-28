// Weapons & effects tab. Owned by the combat agent.
// A small battlefield (Aegis on the left, Vex on the right, sea to the east) with every weapon type on a button.
// Models come from the unit/structure catalogs when they exist, with the first-preview models as fallback.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {G, toon, toonSoft, cyl, sph, outlineGeo, outlineMat} from './lib.js';
import * as A from './models_a.js';
import * as Vx from './models_v.js';
import * as PR from './fx_props.js';
import {FX} from './fx.js';
import {CSS as KIT, chips, mark, nowBar} from './guide_kit.js';

const V = THREE.Vector3;
const GROUPS = [
  ['Small arms', [
    ['mg', 'Machine gun', 'Layered burst, tracers every third round, dirt kicks.'],
    ['gatling', 'Gatling tower', 'Spin-up, dense stream, spent cases, smoking barrels.'],
    ['chaingun', 'Rotary chaingun', 'Spin-up, then a stream walked across a line.'],
    ['sniper', 'Sniper rifle', 'Supersonic crack, vapour line, shock ring.'],
    ['armor', 'Rounds on armour', 'Machine gun on a tank: ricochets and sparks.']]],
  ['Cannons and artillery', [
    ['cannon', 'Tank cannon', 'Blast, dust kicked up, fast shell, armour hit.'],
    ['mortar', 'Mortar battery', 'Short range, very high arc, whistle.'],
    ['howitzer', 'Howitzer', 'Cavex mobile howitzer, mid-range arc.'],
    ['arty', 'Long-range artillery', 'High arc, smoke trail, whistle, big blast and scorch.'],
    ['rail_arty', 'Rail artillery', 'Flat, very fast slug with a vapour lane.'],
    ['continental', 'Continental cannon', 'Giant gun: huge muzzle blast, shell high over the map.']]],
  ['Missiles and rockets', [
    ['rocket_arty', 'Rocket artillery salvo', 'Twelve unguided rockets arcing into an area.'],
    ['missiles', 'Missile salvo', 'Gunship fires guided missiles with smoke trails.'],
    ['aa_missile', 'Anti-air missiles', 'Homing missiles; a hit jet burns and goes down.'],
    ['flak', 'Flak', 'Destroyer fills the sky with flak bursts.']]],
  ['Air strikes', [
    ['bombs', 'Bombing run', 'Bomber drops a stick of bombs.'],
    ['carpet', 'Carpet bombing', 'Heavy bomber walks a line of blasts across the field.'],
    ['strafe', 'Gunship strafing run', 'Chin chaingun plus rockets.']]],
  ['Naval', [
    ['naval_guns', 'Naval guns', 'Destroyer shells the shore.'],
    ['water_miss', 'Shells into the sea', 'Near misses throw up white columns.'],
    ['torpedo', 'Torpedo', 'Bubble trail, wake, underwater blast under the hull.'],
    ['depth_charge', 'Depth charges', 'Lobbed off the stern, sink, blow up under water.'],
    ['mine', 'Naval mine', 'Sharp column of water and steel splinters.'],
    ['amphib', 'Amphibious tank', 'Foam and bubbles above a tank on the sea floor.']]],
  ['Energy weapons', [
    ['laser', 'Laser beam', 'Sustained beam that tracks its target.'],
    ['rail', 'Rail gun', 'Charge whine, then a bright line and a shock ring.'],
    ['plasma_blue', 'Plasma artillery (blue)', 'Glowing bolts on a high arc.'],
    ['plasma_orange', 'Plasma bolts (orange)', 'Rapid direct-fire plasma.'],
    ['shield', 'Shield hits', 'Dome with ripples from every hit.'],
    ['shield_break', 'Shield breaks', 'The dome collapses, then comes back up.']]],
  ['Support', [
    ['bodies', 'Projectile line-up', 'Every shell, rocket, missile, torpedo and bomb: Argan above, Cavex below.'],
    ['nano', 'Construction spray', 'Builder assembles a structure.'],
    ['mine_land', 'Land mine', 'A tall fountain of earth.']]],
  ['Strategic', [
    ['silo', 'Missile silo strike', 'Launch, smoke column, map-wide arc, huge blast.'],
    ['interceptor', 'Interceptor', 'Anti-missile battery kills an incoming warhead in the air.'],
    ['doomsday', 'DOOMSDAY', 'The ultimate weapon: warning glow, white flash, shock dome, towering cloud, ash.'],
    ['demolish', 'Building destroyed', 'Secondary blasts, collapse, burning rubble.'],
    ['wreck', 'Unit destroyed', 'Blast, cook-off, smouldering wreck.']]]
];
const ACTIONS = GROUPS.flatMap(g => g[1]);

// ---------- terrain ----------
function hgt(x, z) {
  let h = 1.3 * Math.sin(x * .07) * Math.cos(z * .06) + .6 * Math.sin(x * .15 + z * .1) + 3.9;
  if (x < -75) h += Math.min(150, -75 - x) * .12 * (1 + .5 * Math.sin(z * .05));
  if (x > 32) h -= (x - 32) * .4;
  const e = Math.max(Math.abs(z) - 210 + 18 * Math.sin(x * .03), -x - 290 + 14 * Math.sin(z * .04)); if (e > 0) h -= e * .45;
  return Math.max(h, -12);
}
// the same height in GLSL, so that beach and foam follow the shore exactly at every pixel
const HGT = `float hgt(vec2 p){ float x = p.x, z = p.y; float h = 1.3 * sin(x * .07) * cos(z * .06) + .6 * sin(x * .15 + z * .1) + 3.9;
  if (x < -75.) h += min(150., -75. - x) * .12 * (1. + .5 * sin(z * .05)); if (x > 32.) h -= (x - 32.) * .4;
  float e = max(abs(z) - 210. + 18. * sin(x * .03), -x - 290. + 14. * sin(z * .04)); if (e > 0.) h -= e * .45; return max(h, -12.); }
float mh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mh(i), mh(i + vec2(1., 0.)), f.x), mix(mh(i + vec2(0., 1.)), mh(i + vec2(1., 1.)), f.x), f.y); }
float edge(float v, float f){ float w = fwidth(v) * 1.2 + f; return smoothstep(-w, w, v); }`;
function groundMat() {
  const m = toonSoft(0xffffff).clone(), C = c => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(4)}, ${k.g.toFixed(4)}, ${k.b.toFixed(4)})`; };
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\n' + HGT).replace('#include <color_fragment>', `
{ vec2 p = vW.xz; float n = mn(p * .045) * .65 + mn(p * .13 + 4.) * .35, n2 = mn(p * .5), h = hgt(p) + (n - .5) * .7;
  vec3 c = mix(${C(0x7cc653)}, ${C(0x69b445)}, edge(n - .53, .02)); c = mix(c, ${C(0x5aa33d)}, edge(n - .7, .02)); c = mix(c, ${C(0xc9b27a)}, edge(mn(p * .03 + 20.) * .7 + n2 * .1 - .6, .015));
  c = mix(c, ${C(0x86a04c)}, edge(h - 11., .2)); float s = edge(1.55 - h, .01); c = mix(c, ${C(0xefdca2)}, s); c *= 1. - .16 * (1. - smoothstep(0., .12, abs(h - 1.6))) * step(-1., h); c = mix(c, ${C(0xd8c185)}, edge(.42 - hgt(p), .02)); c = mix(c, ${C(0x5d9aa0)}, smoothstep(-.4, -3.5, h));
  c *= .965 + .05 * step(.55, n2); diffuseColor.rgb *= c; }`);
  }; m.customProgramCacheKey = () => 'fxground'; return m;
}
function waterMat() {
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]); u.t = {value: 0};
  return new THREE.ShaderMaterial({uniforms: u, fog: true, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `uniform float t; varying vec3 vW;\n#include <fog_pars_fragment>\n${HGT}
void main(){ vec2 p = vW.xz; float d = -hgt(p), n = mn(p * .06 + t * vec2(.05, .03)) * .6 + mn(p * .19 - t * vec2(.07, .02)) * .4; float k = clamp(d / 11., 0., 1.);
  vec3 c = mix(vec3(.36, .82, .90), vec3(.16, .60, .88), edge(k - .16 + (n - .5) * .1, .03)); c = mix(c, vec3(.11, .49, .80), edge(k - .5 + (n - .5) * .16, .03)); c = mix(c, vec3(.09, .43, .74), edge(k - .92 + (n - .5) * .1, .03));
  float foam = 1. - smoothstep(.1 + n * .35, .22 + n * .4, d + .08 * sin(t * 1.3 + p.y * .08)); float w1 = d - 1.1 - .35 * sin(t * .8 + n * 5.); foam = max(foam, (1. - smoothstep(.05, .12, abs(w1))) * step(.42, n) * .7);
  float gl = smoothstep(.55, .95, mn(p * vec2(.035, .11) + t * vec2(.05, .02))) * .1; // calm, broad light bands
  c = mix(c, vec3(1.), max(foam, gl)); float a = max(mix(.45, .84, smoothstep(0., 5., d)), foam);
  gl_FragColor = vec4(c, a);\n#include <fog_fragment>\n}`});
}
function baseScene(sky) {
  const s = new THREE.Scene(); s.background = new THREE.Color(sky); s.fog = new THREE.Fog(sky, 420, 1500);
  s.add(new THREE.HemisphereLight(0xffffff, 0x667755, 1.25));
  const d = new THREE.DirectionalLight(0xfff4e0, 2.6); d.position.set(-60, 110, 50); d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, {left: -140, right: 140, top: 110, bottom: -110, near: 10, far: 360});
  d.shadow.bias = -.0004; d.shadow.normalBias = .3; s.add(d); return s;
}

// ---------- models: catalog first, fallback second ----------
let CAT = {};
async function loadCatalogs() {
  for (const f of ['./units_catalog.js', './structures_catalog.js']) {
    try { const m = await import(f); for (const e of m.CATALOG || []) if (e && e.id) CAT[e.id] = e; } catch (e) { console.warn('catalog not used:', f, e.message); }
  }
}
function build(id, side, fb) {
  const e = CAT[id];
  if (e && side === 'v' && e.a && e.v && e.v.build === e.a.build) return fb(); // placeholder entry: same model for both sides
  if (e && e[side] && typeof e[side].build === 'function') { try { const m = e[side].build(); if (m && m.isObject3D) return m; } catch (err) { console.warn('model fallback for', id, err.message); } }
  return fb();
}
const big = (f, k) => () => { const m = f(); m.scale.multiplyScalar(k); return m; };
// slot: [id, side, fallback, size (longest side), x, z, yaw, y (null = on ground)]
const E_ = Math.PI / 2, W_ = -Math.PI / 2;
const SLOTS = {
  a_bot: ['assault_bot', 'a', A.robot, 5.5, -30, 22, E_], a_hbot: ['heavy_bot', 'a', big(A.robot, 1.3), 7, -26, 38, E_],
  a_cmd: ['commander_t1', 'a', A.commander, 9, -46, 30, E_], a_tank: ['main_tank', 'a', A.tank, 9.5, -40, 6, E_],
  a_rock: ['rocket_artillery', 'a', () => PR.rocketTruck('a'), 9, -58, -6, E_ + .15], a_arty: ['artillery_vehicle', 'a', A.artillery, 12, -70, -24, E_ - .25],
  a_mortar: ['mortar_battery', 'a', () => PR.mortarPit('a'), 8, -48, -30, E_], a_plasma: ['plasma_artillery', 'a', () => PR.plasmaGun('a'), 10, -92, -6, E_],
  a_silo: ['missile_silo', 'a', () => PR.silo('a'), 13, -104, -50, E_], a_ship: ['destroyer', 'a', A.warship, 34, 72, -26, 0, 0],
  a_gat: ['gatling_tower', 'a', () => PR.mortarPit('a'), 6, -20, -18, E_], a_rail: ['rail_artillery', 'a', () => PR.plasmaGun('a'), 14, -80, 20, E_],
  a_cont: ['continental_cannon', 'a', () => PR.plasmaGun('a'), 26, -122, 18, E_], a_doom: ['doomsday_silo', 'a', () => PR.silo('a'), 30, -150, -34, E_],
  a_build: ['builder_vehicle', 'a', A.tank, 7, -64, 48, 0], a_site: ['energy_storage', 'a', () => PR.factory('a'), 9, -64, 66, 0],
  v_am: ['anti_missile', 'v', () => PR.rocketTruck('v'), 10, 2, -76, W_], v_mine: ['naval_mine_field', 'v', null, 9, 62, -4, 0, 0], a_amph: ['amphibious_tank', 'a', A.tank, 9, 54, 74, 0],
  a_bomber: ['bomber', 'a', A.fighter, 20, -200, 30, E_, 32], a_hbomb: ['heavy_bomber', 'a', big(A.fighter, 1.6), 28, -200, 0, E_, 44],
  v_bot: ['assault_bot', 'v', Vx.robot, 5.5, 6, 24, W_], v_cmd: ['commander_t1', 'v', Vx.commander, 9, 18, 38, W_],
  v_tank: ['main_tank', 'v', Vx.tank, 9.5, 14, 6, W_], v_arty: ['artillery_vehicle', 'v', Vx.artillery, 11, 24, -18, W_],
  v_fac: ['tank_factory_t1', 'v', () => PR.factory('v'), 16, 26, -46, W_], v_heli: ['medium_gunship', 'v', Vx.gunship, 12, -8, 36, -Math.PI * .8, 18],
  v_jet: ['fighter', 'v', Vx.fighter, 13, 40, 0, 0, 34], v_sub: ['attack_sub', 'v', Vx.sub, 22, 74, 34, Math.PI, -3.5]
};
function place(key) {
  const [id, side, fb, size, x, z, ry, y] = SLOTS[key], m = build(id, side, fb || (() => { const g = G(), k = new THREE.Mesh(sph(1, 14, 10), toon(0x3a3f46)); k.position.y = -.2; g.add(k); return g; }));
  const box = new THREE.Box3().setFromObject(m), sz = box.getSize(new V()), k = size / Math.max(sz.x, sz.z, sz.y * .6, .01);
  const h = G(); h.add(m); h.scale.setScalar(k); h.rotation.y = ry; h.position.set(x, y ?? hgt(x, z), z);
  h.userData = {key, id, box: box.clone(), ud: m.userData || {}, home: h.position.clone(), yaw0: ry, aim: null, s0: k}; if (m.userData?.demo) m.userData.demo = false; // the gallery's door demo would clash with real launches
  return h;
}

let E = null, renderer, snd, $;
function buildEffects() {
  const s = baseScene(0x9fd6ff), cam = new THREE.PerspectiveCamera(42, 1, 1, 3500);
  cam.position.set(-40, 92, 140);
  const ctl = new OrbitControls(cam, renderer.domElement); ctl.target.set(-12, 0, -4); ctl.enableDamping = true; ctl.maxPolarAngle = 1.45; ctl.minDistance = 20; ctl.maxDistance = 900;
  const geo = new THREE.PlaneGeometry(760, 620, 304, 248).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) - 120); p.setY(i, hgt(p.getX(i), p.getZ(i))); }
  geo.computeVertexNormals(); const ter = new THREE.Mesh(geo, groundMat()); ter.receiveShadow = true; s.add(ter);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x4d8a98})); floor.position.y = -12.2; s.add(floor);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), waterMat()); water.renderOrder = 2; water.name = 'water'; s.add(water);
  // trees: three instanced parts with outlines
  let seed = 3; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }, spots = [];
  for (let i = 0; i < 260 && spots.length < 130; i++) {
    const x = -280 + rnd() * 305, z = -190 + rnd() * 380, y = hgt(x, z); if (y < 2 || Math.abs(z - 8) < 24 && x > -60 && x < 30 || Math.hypot(x - 10, z + 150) < 26) continue;
    let ok = true; for (const k in SLOTS) if (Math.hypot(x - SLOTS[k][4], z - SLOTS[k][5]) < SLOTS[k][3] * .7 + 5) ok = false; if (ok) spots.push([x, y, z, .8 + rnd() * .7, rnd()]);
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color(), tree = (g, dx, dy, cols) => { const m = new THREE.InstancedMesh(g, toon(0xffffff), spots.length), o = new THREE.InstancedMesh(outlineGeo(g), outlineMat, spots.length); spots.forEach(([x, y, z, k, r], i) => { m.setMatrixAt(i, M.compose(new V(x + dx * k, y + dy * k, z), Q, new V(k, k, k))); m.setColorAt(i, c.set(cols[Math.floor(r * cols.length)])); }); o.instanceMatrix = m.instanceMatrix; m.castShadow = m.receiveShadow = true; m.frustumCulled = o.frustumCulled = false; s.add(m, o); };
  tree(cyl(.35, .5, 2.8, 8), 0, 1, [0x7a5232]); tree(sph(1.7, 14, 10), 0, 3.4, [0x4fae3b, 0x66c24a]); tree(sph(1.2, 12, 9), .9, 4.2, [0x5fbf45, 0x55b040]);
  const u = {}; for (const k in SLOTS) { u[k] = place(k); s.add(u[k]); }
  u.a_bomber.visible = u.a_hbomb.visible = false;
  const fx = new FX(s, hgt, snd, {waterLevel: 0, surface: (x, z) => hgt(x, z) < 1.7 ? 'sand' : 'soil'});
  const dome = fx.shieldDome(u.v_cmd.position.clone().add(new V(0, 4.5, 0)), 7.5, 0xff7a2e); dome.visible = false;
  E = {scene: s, cam, ctl, fx, u, water, t: 0, battle: false, next: 0, dome, jet: {st: 'fly', a: 0}, focus: null, follow: true, nextSilo: 25};
}

// ---------- helpers ----------
const wp = o => o.getWorldPosition(new V());
// muzzle world position of a slot; i picks one of several muzzles
function mz(key, i) {
  const h = E.u[key], ud = h.userData.ud;
  if (ud.muzzles && ud.muzzles.length && i != null) return wp(ud.muzzles[i % ud.muzzles.length]);
  if (ud.muzzle && ud.muzzle.isObject3D) return wp(ud.muzzle);
  const b = h.userData.box; h.updateMatrixWorld(); return new V(0, b.max.y * .75, b.max.z).applyMatrix4(h.matrixWorld);
}
const centre = (key, up = .45) => { const h = E.u[key], b = h.userData.box; h.updateMatrixWorld(); return new V((b.min.x + b.max.x) / 2, b.min.y + (b.max.y - b.min.y) * up, (b.min.z + b.max.z) / 2).applyMatrix4(h.matrixWorld); };
const gnd = p => { p.y = hgt(p.x, p.z); return p; };
const near = (p, r) => p.clone().add(new V((Math.random() - .5) * r, 0, (Math.random() - .5) * r));
const later = (dt, f) => E.fx.after(dt, f);
// turn a slot's turret (and barrel) toward a point; kept across animation frames
function aim(key, target, pitch = null) {
  const h = E.u[key], ud = h.userData.ud, t = ud.turret; if (!t || !t.parent) return;
  h.updateMatrixWorld(true); const l = t.parent.worldToLocal(target.clone());
  h.userData.aim = {yaw: Math.atan2(l.x - t.position.x, l.z - t.position.z), pitch};
}
function applyAim(h) {
  const a = h.userData.aim, ud = h.userData.ud; if (!a) return;
  if (ud.turret) ud.turret.rotation.y = a.yaw; if (a.pitch != null && ud.barrel) ud.barrel.rotation.x = -a.pitch;
}
function focus(x, z, dist = 110) { if (E.follow) E.focus = {t: new V(x, 0, z), dist}; }
// swap a model to burnt materials (and back)
const CHAR = toon(0x2b2725), CHAR2 = toon(0x3d3530);
function char(h, on) {
  h.traverse(o => { if (!o.isMesh || o.material === CHAR || o.material.type === 'ShaderMaterial' && !o.userData.m0) return;
    if (on) { if (!o.userData.m0) { o.userData.m0 = o.material; o.material = o.material.isMeshBasicMaterial ? CHAR2 : CHAR; } }
    else if (o.userData.m0) { o.material = o.userData.m0; delete o.userData.m0; } });
}
// silo doors open, the missile leaves with the effect, then the doors close again
function openSilo(h) { const d = h.userData.ud, fx = E.fx; if (!d.openDoors) return; d.demo = false; fx.emit(12, k => { d.openDoors(k < .85 ? 1 : (1 - k) / .15); if (d.missile) d.missile.visible = false; }); }
const busy = {}, tmp = new V();
function once(k, dur) { if (busy[k] && busy[k] > E.t) return false; busy[k] = E.t + dur; return true; }

// ---------- actions ----------
// who fires what in this scene (everything else is Aegis)
const VEX = new Set(['sniper', 'howitzer', 'missiles', 'strafe', 'water_miss', 'torpedo', 'rail', 'plasma_orange', 'interceptor']);
function fire(a, auto = false) {
  const {u, fx} = E; fx.setSide(VEX.has(a) ? 'v' : 'a'); snd.setEar?.(E.cam.position, new V(1, 0, 0).applyQuaternion(E.cam.quaternion));
  switch (a) {
    case 'mg': { focus(-12, 20, 70); const t = centre('v_bot', .55); fx.mgBurst(() => mz('a_bot'), t, {n: 14, rate: 11, spread: 1.8}); break; }
    case 'chaingun': { focus(-10, 30, 75); const t = gnd(centre('v_bot').add(new V(-4, 0, 6))); t.y += .5; aim('a_hbot', t); fx.chaingun(() => mz('a_hbot'), t, {dur: 1.8, walk: new V(0, 0, -16), spread: .9}); break; }
    case 'sniper': { focus(-6, 30, 80); fx.sniper(() => mz('v_cmd'), centre('a_bot', .6)); break; }
    case 'armor': { focus(-12, 6, 70); const t = centre('v_tank', .55); fx.mgBurst(() => mz('a_bot'), t, {n: 16, rate: 12, spread: 1.2, metal: true, cal: 'hmg'}); later(.6, () => fx.armorHit(t, new V(-1, 0, 0), {sc: 1.1})); break; }
    case 'cannon': {
      focus(-14, 6, 70); const t = centre('v_tank', .5); aim('a_tank', t);
      later(.08, () => { const m = mz('a_tank'); fx.muzzle(m, t.clone().sub(m).normalize(), 1.3); snd.cannon({p: m}); fx.shell(m, t, 1, {onHit: p => { fx.armorHit(p, new V(-1, 0, 0), {sc: 1.4}); fx.explode(p, .8); }}); });
      break;
    }
    case 'mortar': { focus(-24, -8, 95); const tg = centre('v_bot');
      for (let i = 0; i < 4; i++) later(i * .45, () => fx.mortar(mz('a_mortar', i), gnd(near(tg, 14)), {sc: 1.1})); break; }
    case 'howitzer': { focus(-20, -6, 120); for (let i = 0; i < 2; i++) later(i * 1.6, () => { const t = gnd(near(new V(-44, 0, -8), 16)); aim('v_arty', t, .5); fx.howitzer(mz('v_arty'), t, {sc: 2, side: 'v'}); }); break; }
    case 'arty': { focus(-20, -20, 140); const t = gnd(new V(20 + Math.random() * 14, 0, -14 + (Math.random() - .5) * 16)); aim('a_arty', t, .55); later(.05, () => fx.howitzer(mz('a_arty'), t, {sc: 2.4, T: 3.4})); break; }
    case 'rocket_arty': { focus(-22, -4, 120); aim('a_rock', new V(14, 0, -4), .6); fx.rocketSalvo(() => mz('a_rock', Math.floor(Math.random() * 12)), new V(14, 0, -2), {n: 12, spread: 13, interval: .1, sc: .8}); break; }
    case 'missiles': { focus(-24, 24, 95); for (let i = 0; i < 6; i++) later(i * .16, () => { const t = gnd(near(i % 2 ? u.a_tank.position : u.a_bot.position, 8)); fx.missile(mz('v_heli', i), t, 1.5 + Math.random() * .4, .8, {side: 'v'}); }); break; }
    case 'aa_missile': { if (E.jet.st !== 'fly') return; focus(50, -4, 120);
      for (let i = 0; i < 2; i++) later(i * .5, () => fx.aaMissile(mz('a_ship').add(new V(0, 7, 0)), u.v_jet, {speed: 85, onHit: t => { if (E.jet.st === 'fly') jetDown(); }})); break; }
    case 'flak': { if (E.jet.st !== 'fly') return; focus(50, -4, 120);
      fx.flakSalvo(() => mz('a_ship').add(new V(0, 2, 0)), u.v_jet, {n: 14, interval: .2, spread: 8, hit: u.v_jet, hitR: 3.2, onHit: () => { if (E.jet.st === 'fly' && Math.random() < .5) jetDown(); }}); break; }
    case 'bombs': { if (E.run) return; focus(0, -2, 120); E.run = {t: 0, n: 0}; u.a_bomber.visible = true; snd.jet(3.6, {p: new V(0, 30, 0)}); break; }
    case 'carpet': { if (E.carpet) return; focus(10, 0, 140); E.carpet = {t: 0, dropped: false}; u.a_hbomb.visible = true; snd.jet(5, {p: new V(0, 40, 0), v: 1.3}); break; }
    case 'strafe': { focus(-22, 24, 90); const t = gnd(new V(-30, 0, 30)); t.y += .4;
      fx.chaingun(() => mz('v_heli'), t, {dur: 1.6, walk: new V(0, 0, -20), rate: 22, sc: .6});
      later(.9, () => { for (let i = 0; i < 4; i++) later(i * .12, () => fx.missile(mz('v_heli', i), gnd(near(new V(-30, 0, 14), 10)), .9, .7, {side: 'v'})); }); break; }
    case 'naval_guns': { focus(46, -16, 120);
      for (let i = 0; i < 4; i++) later(i * .55, () => { const m = mz('a_ship', i), t = gnd(near(new V(22, 0, -16), 16)); aim('a_ship', t); fx.muzzle(m, t.clone().sub(m).normalize(), 1.6); snd.cannon({p: m}); fx.shell(m, t, 1.4, {speed: 110}); }); break; }
    case 'water_miss': { focus(56, -18, 110);
      for (let i = 0; i < 5; i++) later(i * .5, () => { const t = new V(72 + (Math.random() - .5) * 40, 0, -26 + (Math.random() - .5) * 28); if (Math.abs(t.x - 72) < 12 && Math.abs(t.z + 26) < 6) t.z += 12; aim('v_arty', t, .45); fx.howitzer(mz('v_arty'), t, {sc: 1.6, T: 2.4, side: 'v'}); }); break; }
    case 'torpedo': { focus(70, 6, 100); const m = mz('v_sub'); m.y = -2.2; fx.torpedo(m, new V(u.a_ship.position.x, -1.5, u.a_ship.position.z + 4)); break; }
    case 'depth_charge': { focus(72, 6, 100);
      for (let i = 0; i < 4; i++) later(i * .4, () => fx.depthCharge(u.a_ship.position.clone().add(new V(i % 2 ? 3.4 : -3.4, 3, 8)), near(u.v_sub.position, 10), {sc: 1.8, fuse: 1.2 + i * .15})); break; }
    case 'laser': { focus(-14, 18, 80); const tg = u.v_tank; fx.laser(() => mz('a_cmd'), () => centre('v_tank', .6), {dur: 1.8, col: 0x7fe6ff}); break; }
    case 'rail': { focus(-12, 6, 75); const t = centre('a_tank', .5); aim('v_tank', t); fx.rail(() => mz('v_tank'), t, {col: 0xffa04a}); later(.22, () => fx.armorHit(t, new V(1, 0, 0), {sc: 1.2})); break; }
    case 'plasma_blue': { focus(-30, -20, 150); const t = centre('v_fac', .2); aim('a_plasma', t, .5); fx.plasma(() => mz('a_plasma'), gnd(t.clone()), {col: 'blue', n: 3, interval: .45, arc: true, spread: 8, sc: 1.1}); break; }
    case 'plasma_orange': { focus(-12, 22, 75); fx.plasma(() => mz('v_bot'), () => near(centre('a_bot', .5), 2), {col: 'orange', n: 6, interval: .15, speed: 80, sc: .6}); break; }
    case 'shield': { focus(-6, 32, 85); E.dome.userData.set(1); busy.dome = E.t + 4;
      const c = E.dome.position, t = c.clone().add(new V(-7.5, -1.5, 0));
      fx.mgBurst(() => mz('a_bot'), t, {n: 12, rate: 11, spread: 1.5, hit: false});
      for (let i = 0; i < 12; i++) later(i / 11 + .12, () => fx.shieldHit(t.clone().add(new V(0, (Math.random() - .5) * 4, (Math.random() - .5) * 5)), c, 7.5, {col: 0xff7a2e, sc: .6}));
      aim('a_tank', c); later(.4, () => { const m = mz('a_tank'); fx.muzzle(m, c.clone().sub(m).normalize(), 1.3); snd.cannon({p: m}); fx.shell(m, t, 1, {onHit: p => fx.shieldHit(p, c, 7.5, {col: 0xff7a2e, sc: 1.6})}); }); break; }
    case 'gatling': { focus(-8, 4, 75); const t = gnd(centre('v_tank').add(new V(-5, 0, 0))); aim('a_gat', t); fx.gatling(() => mz('a_gat', 0), t, {dur: 1.8, walk: new V(0, 0, 14)}); break; }
    case 'rail_arty': { focus(-26, 0, 130); const t = gnd(new V(18, 0, 16)); aim('a_rail', t, .06); fx.railArtillery(() => mz('a_rail'), t, {charge: .35, T: .22}); break; }
    case 'continental': { if (!once('cont', 6)) return; focus(-50, 0, 210); const t = gnd(new V(4, 0, -140)); aim('a_cont', t, .7); later(.05, () => fx.continentalCannon(mz('a_cont'), t, {T: 5})); later(3.4, () => focus(4, -130, 170)); break; }
    case 'mine': { focus(62, -4, 90); const m = u.v_mine; fx.mineBlast(new V(m.position.x, -1, m.position.z), 1.8); break; }
    case 'mine_land': { focus(-14, -4, 80); fx.mineBlast(gnd(new V(-14, 0, -2)), 1.6); break; }
    case 'amphib': { focus(56, 70, 85); E.amph = 7; if (E.wake) E.wake.stop(); E.wake = fx.underwaterTrail(u.a_amph, {dur: 7}); break; }
    case 'bodies': { fx.showBodies(new V(-12, hgt(-12, 22) + 3, 22), 14); focus(-12, 22, 44); break; }
    case 'nano': { focus(-64, 58, 60); const h = u.a_site; fx.nano(() => mz('a_build'), () => centre('a_site', .5), 0x7fe6ff, {dur: 4, w: 3}); fx.emit(4, k => { h.scale.y = h.userData.s0 * (.08 + .92 * k); }); break; }
    case 'interceptor': { if (!once('silo', 11)) return; focus(-30, -60, 230); openSilo(u.a_silo); const h = fx.strategicStrike(mz('a_silo'), new V(20, 0, -80), {sc: 4.5, T: 6, side: 'a'}); later(5.2, () => fx.interceptor(() => mz('v_am', 0), h, {T: 1.1, side: 'v'})); break; }
    case 'doomsday': { if (!once('doom', 36)) return; if (E.follow) E.track = true; const t = gnd(new V(10, 0, -150)); openSilo(u.a_doom);
      E.silo = fx.doomsday(mz('a_doom'), t, 9, {onImpact: () => { E.track = false; }}); later(5.5, () => { if (E.follow) { E.track = false; E.focus = {t: new V(0, 55, -120), dist: 520}; } }); break; }
    case 'shield_break': { focus(-6, 32, 85); E.dome.visible = true; busy.dome = E.t + 4; E.dome.userData.set(1); later(.6, () => fx.shieldBreak(E.dome)); later(2, () => fx.shieldRaise(E.dome)); break; }
    case 'silo': { if (!once('silo', 16)) return; openSilo(u.a_silo); if (E.follow) E.track = true;
      E.silo = fx.strategicStrike(mz('a_silo'), new V(40, 0, -58), {sc: 4.5, T: 6, onImpact: () => { E.track = false; E.focus = E.follow ? {t: new V(30, 0, -50), dist: 220} : null; }}); break; }
    case 'demolish': { if (!once('fac', 14)) return; focus(20, -40, 110); const h = u.v_fac;
      fx.buildingDestroy(h.position.clone(), 16, {obj: h, h: 9, burn: 12, keep: 11, onRubble: () => { h.visible = false; }});
      later(13, () => { h.visible = true; h.position.copy(h.userData.home); h.rotation.set(0, h.userData.yaw0, 0); }); break; }
    case 'wreck': { if (!once('wreck', 11)) return; focus(0, 6, 75); const h = u.v_tank;
      fx.unitWreck(h.position.clone(), 1.6, {dur: 9}); later(.15, () => { char(h, true); h.rotation.z = .12; h.position.y -= .4; });
      later(10, () => { char(h, false); h.rotation.z = 0; h.position.copy(h.userData.home); fx.dust(h.position, 1); }); break; }
    case 'battle': E.battle = !E.battle; $('[data-a=battle]').classList.toggle('on', E.battle); if (E.battle) E.focus = null; break;
  }
}
function jetDown() {
  const j = E.jet; j.st = 'down'; j.v = new V(-Math.sin(j.a), 0, Math.cos(j.a)).multiplyScalar(26).add(new V(0, -2, 0));
  j.trail = E.fx.aircraftHit(E.u.v_jet, {dur: 8});
}

function updateJet(dt) {
  const j = E.jet, h = E.u.v_jet;
  if (j.st === 'fly') { j.a += dt * .45; h.position.set(40 + Math.cos(j.a) * 28, 34 + Math.sin(E.t) * 2, Math.sin(j.a) * 28); h.rotation.set(0, -j.a, 0); h.children[0].rotation.z = .6; }
  else if (j.st === 'down') {
    j.v.y -= 14 * dt; h.position.addScaledVector(j.v, dt); h.rotation.y = Math.atan2(j.v.x, j.v.z); h.children[0].rotation.z += dt * 3; h.children[0].rotation.x = Math.min(.9, -Math.atan2(j.v.y, 26));
    const top = Math.max(hgt(h.position.x, h.position.z), 0);
    if (h.position.y < top + 1) { j.trail?.stop(); h.visible = false; j.st = 'gone'; j.t = 4;
      if (top <= 0 && hgt(h.position.x, h.position.z) < 0) { E.fx.splash(h.position, 2.2); E.fx.smokeColumn(new V(h.position.x, 0, h.position.z), 5, .8, 0x55555a); }
      else E.fx.unitWreck(new V(h.position.x, top, h.position.z), 1.3, {dur: 10}); }
  } else if (j.st === 'gone') { j.t -= dt; if (j.t < 0) { j.st = 'fly'; h.visible = true; h.children[0].rotation.set(0, 0, 0); } }
}
function updateEffects(dt) {
  E.t += dt; const {u, fx} = E;
  for (const k in u) { const h = u[k], an = h.userData.ud.anim; if (typeof an === 'function' && h.visible) { try { an(E.t, 0); } catch (e) { h.userData.ud.anim = null; } } applyAim(h); }
  if (!u.v_tank.userData.aim) aim('v_tank', u.a_tank.position.clone().add(new V(0, 2, 0)));
  updateJet(dt); E.water.material.uniforms.t.value = E.t;
  if (E.amph > 0) { E.amph -= dt; const h = u.a_amph, d = Math.min(1, E.amph) * 7 * dt; h.position.z -= d; h.rotation.y = Math.PI; h.position.y = hgt(h.position.x, h.position.z); if (E.amph <= 0) { h.position.copy(h.userData.home); } }
  if (E.dome.visible && E.t > (busy.dome || 0)) E.dome.visible = false;
  if (E.run) { // bomber stick
    const r = E.run; r.t += dt; const x = -150 + r.t * 70; u.a_bomber.position.set(x, 32, -2);
    if (x > -8 && r.n < 7 && x > -8 + r.n * 6) { r.n++; fx.bomb(new V(x, 30.5, -2 + (r.n % 2 ? 4 : -2)), new V(55, -2, 0), 1.5); }
    if (x > 170) { E.run = null; u.a_bomber.visible = false; }
  }
  if (E.carpet) { // heavy bomber walks a line across the field
    const c = E.carpet; c.t += dt; const x = -170 + c.t * 38; u.a_hbomb.position.set(x, 46, 4 - x * .12); u.a_hbomb.rotation.y = Math.atan2(38, -38 * .12);
    if (!c.dropped && x > -64) { c.dropped = true; fx.carpetBomb(u.a_hbomb, {n: 18, interval: .09, sc: 1.5, vel: new V(38, 0, -4.6)}); }
    if (x > 190) { E.carpet = null; u.a_hbomb.visible = false; }
  }
  if (E.battle && E.t > E.next) {
    E.next = E.t + .7 + Math.random() * .9;
    const pool = ['mg', 'mg', 'chaingun', 'cannon', 'cannon', 'arty', 'mortar', 'howitzer', 'rocket_arty', 'missiles', 'torpedo', 'flak', 'aa_missile', 'bombs', 'carpet', 'strafe', 'naval_guns', 'water_miss', 'depth_charge', 'laser', 'rail', 'plasma_blue', 'plasma_orange', 'sniper', 'armor', 'shield', 'wreck', 'demolish', 'gatling', 'gatling', 'rail_arty', 'continental', 'mine', 'mine_land', 'nano', 'interceptor'];
    let a = pool[Math.floor(Math.random() * pool.length)]; if (E.t > E.nextSilo) { a = 'silo'; E.nextSilo = E.t + 45; }
    const f = E.follow; E.follow = false; fire(a, true); E.follow = f;
  }
  fx.update(dt);
}

export default async function create(ctx) {
  renderer = ctx.renderer; snd = ctx.snd; $ = q => ctx.overlay.querySelector(q) || ctx.panel.querySelector(q);
  const ALL = GROUPS.flatMap(([g, l]) => l.map(q => ({g, id: q[0], n: q[1], d: q[2]}))), st = {g: 'all'}; let now = null;
  ctx.panel.innerHTML = `<style>${KIT}.wl{display:grid;gap:7px;margin-top:10px}.wl button{display:block;width:100%;text-align:left;font:inherit;color:var(--ink);background:#1d2027;border:2px solid #3b404b;border-radius:7px;padding:10px 13px;cursor:pointer}.wl button:hover{border-color:#a9b0bd}.wl button.on{border-color:var(--acc);background:#33363d}.wl b{display:block;font-size:15px}.wl span{font-size:13px;color:var(--dim)}.wo{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);width:min(560px,calc(100% - 28px));display:grid;grid-template-columns:1fr auto;gap:6px 16px;align-items:center}.wo p{margin:2px 0 0!important}.wo>button{font:700 17px Orbitron,system-ui,sans-serif;background:#e9cfa6;color:#14161c;border:0;border-radius:7px;padding:0 22px;min-height:54px;cursor:pointer}.wo>button:hover{background:#fff0d8}.wo .s{grid-column:1/-1;display:flex;gap:20px;align-items:center;flex-wrap:wrap;font-size:13px;color:var(--dim);border-top:1px solid var(--line);padding-top:9px}.wo .s label{display:flex;gap:8px;align-items:center;cursor:pointer}</style>
    <div class="gk-top"><div class="gk-chips">${chips([['all', 'All', ALL.length], ...GROUPS.map(([g, l]) => [g, g, l.length])], 'all')}</div></div><div class="wl"></div>`;
  ctx.overlay.innerHTML = '<div class="gk-nav">' + nowBar() + '</div><div class="gk-info wo"><div><h3>Choose a weapon</h3><p>Click one on the left to see and hear it on the battlefield.</p></div><button class="again">Fire</button><div class="s"><label><input type="checkbox" class="sound" checked> Sound</label><label>Volume <input type="range" class="vol" min="0" max="1" step=".05" value=".55" aria-label="Volume"></label><label><input type="checkbox" class="follow" checked> Camera follows</label></div></div>';
  const box = ctx.panel.querySelector('.wl'), list = () => ALL.filter(w => st.g === 'all' || w.g === st.g);
  const drawList = () => { let g0 = ''; box.innerHTML = list().map(w => { const h = st.g === 'all' && w.g !== g0 ? `<h3 class="gk-h">${w.g}</h3>` : ''; g0 = w.g; return h + `<button data-a="${w.id}" class="${w === now ? 'on' : ''}"><b>${w.n}</b><span>${w.d}</span></button>`; }).join(''); };
  const bar = () => { const l = list(), i = l.indexOf(now); $('.now b').textContent = now?.n || 'Weapons'; $('.now span').textContent = now ? `${now.g}${i >= 0 ? ` · ${i + 1} of ${l.length}` : ''}` : `${ALL.length} to try`; };
  function use(w, look) { now = w; snd.init(); fire(w.id); $('.wo h3').textContent = w.n; $('.wo p').textContent = w.d; $('.again').textContent = 'Fire again'; for (const b of box.querySelectorAll('button')) { b.classList.toggle('on', b.dataset.a === w.id); if (look && b.dataset.a === w.id) b.scrollIntoView({block: 'nearest'}); } bar(); }
  ctx.panel.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) use(ALL.find(w => w.id === b.dataset.a)); else { st.g = b.dataset.chip; mark(b.parentNode, b); drawList(); bar(); } });
  ctx.overlay.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const l = list(); if (b.dataset.step) use(l[(l.indexOf(now) + +b.dataset.step + l.length + (now ? 0 : b.dataset.step < 0 ? 1 : 0)) % l.length], true); else use(now || l[0], true); });
  $('.sound').addEventListener('change', e => { snd.on = e.target.checked; });
  $('.vol').addEventListener('input', e => { snd.setVolume ? snd.setVolume(+e.target.value) : 0; });
  $('.follow').addEventListener('change', e => { E.follow = e.target.checked; if (!E.follow) { E.focus = null; E.track = false; } });
  drawList(); bar();
  await loadCatalogs();
  buildEffects();
  return {
    api: {fire, advance(sec) { for (let t = 0; t < sec; t += 1 / 30) tick(1 / 30); }, look(x, z, dist = 100, y = 0, pitch = .7, yaw = 0) { E.follow = false; E.focus = null; E.ctl.target.set(x, y, z); E.cam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist); E.ctl.update(); }, stats: () => E.fx.stats(), fx: () => E.fx, actions: () => ACTIONS.map(a => a[0])},
    show() { E.ctl.enabled = true; }, hide() { E.ctl.enabled = false; },
    resize(w, h) { E.cam.aspect = w / h; E.cam.updateProjectionMatrix(); },
    frame(dt) {
      tick(dt);
      const off = E.fx.shakeOffset(); E.cam.position.add(off); renderer.render(E.scene, E.cam); E.cam.position.sub(off);
    }
  };
}
function tick(dt) {
      if (E.track && E.silo && !E.silo.dead) E.focus = {t: E.silo.p.clone(), dist: 170};
      if (E.focus) { // glide the orbit target (and camera with it) toward the action
        const f = E.focus, k = 1 - Math.exp(-dt * 2.2), off = E.cam.position.clone().sub(E.ctl.target);
        tmp.copy(E.ctl.target).lerp(f.t, k); off.setLength(off.length() + (f.dist - off.length()) * k);
        E.ctl.target.copy(tmp); E.cam.position.copy(tmp).add(off);
        if (E.ctl.target.distanceTo(f.t) < .5 && Math.abs(off.length() - f.dist) < 1 && !E.track) E.focus = null;
      }
      E.ctl.update(); updateEffects(dt);
      snd.setEar?.(E.cam.position, tmp.set(1, 0, 0).applyQuaternion(E.cam.quaternion));
}
