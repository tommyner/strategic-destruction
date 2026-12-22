// Weapons & effects tab. Owned by the combat agent.
// A small battlefield (Aegis on the left, Vex on the right, sea to the east) with every weapon type on a button.
// Models come from the unit/structure catalogs when they exist, with the first-preview models as fallback.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {P, G, toon, toonSoft, cyl, sph, glow} from './lib.js';
import * as A from './models_a.js';
import * as Vx from './models_v.js';
import * as PR from './fx_props.js';
import {FX, at3} from './fx.js';

const V = THREE.Vector3;
const GROUPS = [
  ['Small arms', [
    ['mg', 'Machine gun', 'Layered burst, tracers every third round, dirt kicks.'],
    ['chaingun', 'Rotary chaingun', 'Spin-up, then a stream walked across a line.'],
    ['sniper', 'Sniper rifle', 'Supersonic crack, vapour line, shock ring.'],
    ['armor', 'Rounds on armour', 'Machine gun on a tank: ricochets and sparks.']]],
  ['Cannons and artillery', [
    ['cannon', 'Tank cannon', 'Blast, dust kicked up, fast shell, armour hit.'],
    ['mortar', 'Mortar battery', 'Short range, very high arc, whistle.'],
    ['howitzer', 'Howitzer', 'Vex mobile howitzer, mid-range arc.'],
    ['arty', 'Long-range artillery', 'High arc, smoke trail, whistle, big blast and scorch.']]],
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
    ['depth_charge', 'Depth charges', 'Lobbed off the stern, sink, blow up under water.']]],
  ['Energy weapons', [
    ['laser', 'Laser beam', 'Sustained beam that tracks its target.'],
    ['rail', 'Rail gun', 'Charge whine, then a bright line and a shock ring.'],
    ['plasma_blue', 'Plasma artillery (blue)', 'Glowing bolts on a high arc.'],
    ['plasma_orange', 'Plasma bolts (orange)', 'Rapid direct-fire plasma.'],
    ['shield', 'Shield hits', 'Rounds splash on a commander\'s shield.']]],
  ['Strategic', [
    ['silo', 'Missile silo strike', 'Launch, smoke column, map-wide arc, huge blast.'],
    ['demolish', 'Building destroyed', 'Secondary blasts, collapse, burning rubble.'],
    ['wreck', 'Unit destroyed', 'Blast, cook-off, smouldering wreck.']]]
];
const ACTIONS = GROUPS.flatMap(g => g[1]);

// ---------- terrain ----------
function hgt(x, z) {
  let h = 1.6 * Math.sin(x * .07) * Math.cos(z * .06) + .8 * Math.sin(x * .15 + z * .1) + 2.2;
  if (x < -75) h += (-75 - x) * .12 * (1 + .5 * Math.sin(z * .05));
  if (x > 32) h -= (x - 32) * .55;
  return Math.max(h, -9);
}
function baseScene(sky) {
  const s = new THREE.Scene(); s.background = new THREE.Color(sky); s.fog = new THREE.Fog(sky, 200, 520);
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
  a_bomber: ['bomber', 'a', A.fighter, 20, -200, 30, E_, 32], a_hbomb: ['heavy_bomber', 'a', big(A.fighter, 1.6), 28, -200, 0, E_, 44],
  v_bot: ['assault_bot', 'v', Vx.robot, 5.5, 6, 24, W_], v_cmd: ['commander_t1', 'v', Vx.commander, 9, 18, 38, W_],
  v_tank: ['main_tank', 'v', Vx.tank, 9.5, 14, 6, W_], v_arty: ['artillery_vehicle', 'v', Vx.artillery, 11, 24, -18, W_],
  v_fac: ['tank_factory_t1', 'v', () => PR.factory('v'), 16, 26, -46, W_], v_heli: ['medium_gunship', 'v', Vx.gunship, 12, -8, 36, -Math.PI * .8, 18],
  v_jet: ['fighter', 'v', Vx.fighter, 13, 40, 0, 0, 34], v_sub: ['attack_sub', 'v', Vx.sub, 22, 74, 34, Math.PI, -3.5]
};
function place(key) {
  const [id, side, fb, size, x, z, ry, y] = SLOTS[key], m = build(id, side, fb);
  const box = new THREE.Box3().setFromObject(m), sz = box.getSize(new V()), k = size / Math.max(sz.x, sz.z, sz.y * .6, .01);
  const h = G(); h.add(m); h.scale.setScalar(k); h.rotation.y = ry; h.position.set(x, y ?? hgt(x, z), z);
  h.userData = {key, id, box: box.clone(), ud: m.userData || {}, home: h.position.clone(), yaw0: ry, aim: null};
  return h;
}

let E = null, renderer, snd, $;
function buildEffects() {
  const s = baseScene(0x9fd6ff), cam = new THREE.PerspectiveCamera(42, 1, .5, 1200);
  cam.position.set(-40, 92, 140);
  const ctl = new OrbitControls(cam, renderer.domElement); ctl.target.set(-12, 0, -4); ctl.enableDamping = true; ctl.maxPolarAngle = 1.4; ctl.minDistance = 25; ctl.maxDistance = 380;
  const geo = new THREE.PlaneGeometry(300, 200, 120, 80).rotateX(-Math.PI / 2), p = geo.attributes.position, col = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = hgt(p.getX(i), p.getZ(i)); p.setY(i, y);
    c.set(y < -.5 ? 0x5f9aa0 : y < .9 ? 0xf0dc9a : y < 2.6 ? 0x7ccf4e : y < 6 ? 0x5fb043 : y < 10 ? 0x6e9e44 : 0x8f8a74); col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ter = new THREE.Mesh(geo, toonSoft(0xffffff, {vertexColors: true})); ter.receiveShadow = true; s.add(ter);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 300).rotateX(-Math.PI / 2), toon(0x3fb5ff, {transparent: true, opacity: .72}));
  water.position.set(162, 0, 0); s.add(water);
  let seed = 3; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const trunk = cyl(.35, .5, 2.4, 8), crown = sph(1.7, 12, 9), crown2 = sph(1.2, 12, 9);
  for (let i = 0; i < 60; i++) {
    const x = -140 + rnd() * 165, z = -90 + rnd() * 180, y = hgt(x, z);
    if (y < 1.2 || Math.abs(z - 8) < 20 && x > -55 && x < 30 || Math.hypot(x + 104, z + 50) < 16 || Math.hypot(x - 26, z + 46) < 14 || Math.hypot(x + 92, z + 6) < 9) continue;
    const t = G(); t.position.set(x, y, z); t.scale.setScalar(.8 + rnd() * .7);
    P(t, trunk, toon(0x7a5232), 0, 1.2); P(t, crown, toon(rnd() < .5 ? 0x4fae3b : 0x66c24a), 0, 3.4); P(t, crown2, toon(0x5fbf45), .9, 4.2); s.add(t);
  }
  const u = {}; for (const k in SLOTS) { u[k] = place(k); s.add(u[k]); }
  u.a_bomber.visible = u.a_hbomb.visible = false;
  const fx = new FX(s, hgt, snd, {waterLevel: 0});
  const dome = fx.shieldDome(u.v_cmd.position.clone().add(new V(0, 4.5, 0)), 7.5, 0xff9a4a); dome.visible = false;
  E = {scene: s, cam, ctl, fx, u, t: 0, battle: false, next: 0, dome, jet: {st: 'fly', a: 0}, focus: null, follow: true, nextSilo: 25};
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
const busy = {}, tmp = new V();
function once(k, dur) { if (busy[k] && busy[k] > E.t) return false; busy[k] = E.t + dur; return true; }

// ---------- actions ----------
function fire(a, auto = false) {
  const {u, fx} = E; snd.setEar?.(E.cam.position, new V(1, 0, 0).applyQuaternion(E.cam.quaternion));
  switch (a) {
    case 'mg': { focus(-12, 20, 70); const t = centre('v_bot', .55); fx.mgBurst(() => mz('a_bot'), t, {n: 14, rate: 11, spread: 1.8}); break; }
    case 'chaingun': { focus(-10, 30, 75); const t = gnd(centre('v_bot').add(new V(-4, 0, 6))); t.y += .5; aim('a_hbot', t); fx.chaingun(() => mz('a_hbot'), t, {dur: 1.8, walk: new V(0, 0, -16), spread: .9}); break; }
    case 'sniper': { focus(-6, 30, 80); fx.sniper(() => mz('v_cmd'), centre('a_bot', .6)); later(.05, () => fx.armorHit(centre('a_bot', .6), new V(-1, 0, 0), {sc: .7})); break; }
    case 'armor': { focus(-12, 6, 70); const t = centre('v_tank', .55); fx.mgBurst(() => mz('a_bot'), t, {n: 16, rate: 12, spread: 1.2, metal: true, cal: 'hmg'}); later(.6, () => fx.armorHit(t, new V(-1, 0, 0), {sc: 1.1})); break; }
    case 'cannon': {
      focus(-14, 6, 70); const t = centre('v_tank', .5); aim('a_tank', t);
      later(.08, () => { const m = mz('a_tank'); fx.muzzle(m, t.clone().sub(m).normalize(), 1.3); snd.cannon({p: m}); fx.shell(m, t, 1, {onHit: p => { fx.armorHit(p, new V(-1, 0, 0), {sc: 1.4}); fx.explode(p, .8); }}); });
      break;
    }
    case 'mortar': { focus(-24, -8, 95); const tg = centre('v_bot');
      for (let i = 0; i < 4; i++) later(i * .45, () => fx.mortar(mz('a_mortar', i), gnd(near(tg, 14)), {sc: 1.1})); break; }
    case 'howitzer': { focus(-20, -6, 120); for (let i = 0; i < 2; i++) later(i * 1.6, () => { const t = gnd(near(new V(-44, 0, -8), 16)); aim('v_arty', t, .5); fx.howitzer(mz('v_arty'), t, {sc: 2}); }); break; }
    case 'arty': { focus(-20, -20, 140); const t = gnd(new V(20 + Math.random() * 14, 0, -14 + (Math.random() - .5) * 16)); aim('a_arty', t, .55); later(.05, () => fx.howitzer(mz('a_arty'), t, {sc: 2.4, T: 3.4})); break; }
    case 'rocket_arty': { focus(-22, -4, 120); aim('a_rock', new V(14, 0, -4), .6); fx.rocketSalvo(() => mz('a_rock', Math.floor(Math.random() * 12)), new V(14, 0, -2), {n: 12, spread: 13, interval: .1, sc: .8}); break; }
    case 'missiles': { focus(-24, 24, 95); for (let i = 0; i < 6; i++) later(i * .16, () => { const t = gnd(near(i % 2 ? u.a_tank.position : u.a_bot.position, 8)); fx.missile(mz('v_heli', i), t, 1.5 + Math.random() * .4); }); break; }
    case 'aa_missile': { if (E.jet.st !== 'fly') return; focus(50, -4, 120);
      for (let i = 0; i < 2; i++) later(i * .5, () => fx.aaMissile(mz('a_ship').add(new V(0, 2, 0)), u.v_jet, {speed: 85, onHit: t => { if (E.jet.st === 'fly') jetDown(); }})); break; }
    case 'flak': { if (E.jet.st !== 'fly') return; focus(50, -4, 120);
      fx.flakSalvo(() => mz('a_ship').add(new V(0, 2, 0)), u.v_jet, {n: 14, interval: .2, spread: 8, hit: u.v_jet, hitR: 3.2, onHit: () => { if (E.jet.st === 'fly' && Math.random() < .5) jetDown(); }}); break; }
    case 'bombs': { if (E.run) return; focus(0, -2, 120); E.run = {t: 0, n: 0}; u.a_bomber.visible = true; snd.jet(3.6, {p: new V(0, 30, 0)}); break; }
    case 'carpet': { if (E.carpet) return; focus(10, 0, 140); E.carpet = {t: 0, dropped: false}; u.a_hbomb.visible = true; snd.jet(5, {p: new V(0, 40, 0), v: 1.3}); break; }
    case 'strafe': { focus(-22, 24, 90); const t = gnd(new V(-30, 0, 30)); t.y += .4;
      fx.chaingun(() => mz('v_heli'), t, {dur: 1.6, walk: new V(0, 0, -20), rate: 22, sc: .6});
      later(.9, () => { for (let i = 0; i < 4; i++) later(i * .12, () => fx.missile(mz('v_heli', i), gnd(near(new V(-30, 0, 14), 10)), .9, .7)); }); break; }
    case 'naval_guns': { focus(46, -16, 120);
      for (let i = 0; i < 4; i++) later(i * .55, () => { const m = mz('a_ship', i), t = gnd(near(new V(22, 0, -16), 16)); aim('a_ship', t); fx.muzzle(m, t.clone().sub(m).normalize(), 1.6); snd.cannon({p: m}); fx.shell(m, t, 1.4, {speed: 110}); }); break; }
    case 'water_miss': { focus(56, -18, 110);
      for (let i = 0; i < 5; i++) later(i * .5, () => { const t = new V(72 + (Math.random() - .5) * 40, 0, -26 + (Math.random() - .5) * 28); if (Math.abs(t.x - 72) < 12 && Math.abs(t.z + 26) < 6) t.z += 12; aim('v_arty', t, .45); fx.howitzer(mz('v_arty'), t, {sc: 1.6, T: 2.4}); }); break; }
    case 'torpedo': { focus(70, 6, 100); const m = mz('v_sub'); m.y = -2.2; fx.torpedo(m, new V(u.a_ship.position.x, -1.5, u.a_ship.position.z + 4)); break; }
    case 'depth_charge': { focus(72, 6, 100);
      for (let i = 0; i < 4; i++) later(i * .4, () => fx.depthCharge(u.a_ship.position.clone().add(new V((Math.random() - .5) * 4, 3, -10)), near(u.v_sub.position, 10), {sc: 1.8, fuse: 1.2 + i * .15})); break; }
    case 'laser': { focus(-14, 18, 80); const tg = u.v_tank; fx.laser(() => mz('a_cmd'), () => centre('v_tank', .6), {dur: 1.8, col: 0x7fe6ff}); break; }
    case 'rail': { focus(-12, 6, 75); const t = centre('a_tank', .5); aim('v_tank', t); fx.rail(() => mz('v_tank'), t, {col: 0xffa04a}); later(.22, () => fx.armorHit(t, new V(1, 0, 0), {sc: 1.2})); break; }
    case 'plasma_blue': { focus(-30, -20, 150); const t = centre('v_fac', .2); aim('a_plasma', t, .5); fx.plasma(() => mz('a_plasma'), gnd(t.clone()), {col: 'blue', n: 3, interval: .45, arc: true, spread: 8, sc: 1.1}); break; }
    case 'plasma_orange': { focus(-12, 22, 75); fx.plasma(() => mz('v_bot'), () => near(centre('a_bot', .5), 2), {col: 'orange', n: 6, interval: .15, speed: 80, sc: .6}); break; }
    case 'shield': { focus(-6, 32, 85); E.dome.visible = true; busy.dome = E.t + 4;
      const c = E.dome.position, t = c.clone().add(new V(-7.5, -1.5, 0));
      fx.mgBurst(() => mz('a_bot'), t, {n: 12, rate: 11, spread: 1.5, hit: false});
      for (let i = 0; i < 12; i++) later(i / 11 + .12, () => fx.shieldHit(t.clone().add(new V(0, (Math.random() - .5) * 4, (Math.random() - .5) * 5)), c, 7.5, {col: 0xff9a4a, sc: .6}));
      aim('a_tank', c); later(.4, () => { const m = mz('a_tank'); fx.muzzle(m, c.clone().sub(m).normalize(), 1.3); snd.cannon({p: m}); fx.shell(m, t, 1, {onHit: p => fx.shieldHit(p, c, 7.5, {col: 0xff9a4a, sc: 1.6})}); }); break; }
    case 'silo': { if (!once('silo', 16)) return; if (E.follow) E.track = true;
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
  updateJet(dt);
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
    const pool = ['mg', 'mg', 'chaingun', 'cannon', 'cannon', 'arty', 'mortar', 'howitzer', 'rocket_arty', 'missiles', 'torpedo', 'flak', 'aa_missile', 'bombs', 'carpet', 'strafe', 'naval_guns', 'water_miss', 'depth_charge', 'laser', 'rail', 'plasma_blue', 'plasma_orange', 'sniper', 'armor', 'shield', 'wreck', 'demolish'];
    let a = pool[Math.floor(Math.random() * pool.length)]; if (E.t > E.nextSilo) { a = 'silo'; E.nextSilo = E.t + 45; }
    const f = E.follow; E.follow = false; fire(a, true); E.follow = f;
  }
  fx.update(dt);
}

export default async function create(ctx) {
  renderer = ctx.renderer; snd = ctx.snd; $ = q => ctx.panel.querySelector(q);
  ctx.panel.innerHTML = '<h2>Fire a weapon</h2>' + GROUPS.map(([g, list]) => `<h3>${g}</h3><div class="acts">` + list.map(([id, n, d]) => `<button class="act" data-a="${id}"><b>${n}</b><span>${d}</span></button>`).join('') + '</div>').join('') +
    '<h3>Loop</h3><div class="acts"><button class="act" data-a="battle"><b>Full battle</b><span>Everything at random, on a loop (silo strike every 45 s).</span></button></div>' +
    '<label class="snd"><input type="checkbox" class="sound" checked> Sound on</label>' +
    '<label class="snd">Volume <input type="range" class="vol" min="0" max="1" step=".05" value=".55" aria-label="Volume"></label>' +
    '<label class="snd"><input type="checkbox" class="follow" checked> Camera follows the action</label>';
  ctx.panel.addEventListener('click', e => { const b = e.target.closest('.act'); if (b) { snd.init(); fire(b.dataset.a); } });
  $('.sound').addEventListener('change', e => { snd.on = e.target.checked; });
  $('.vol').addEventListener('input', e => { snd.setVolume ? snd.setVolume(+e.target.value) : 0; });
  $('.follow').addEventListener('change', e => { E.follow = e.target.checked; if (!E.follow) { E.focus = null; E.track = false; } });
  ctx.overlay.innerHTML = '<div class="hint">Drag to turn · scroll to zoom</div><div class="fxflash" style="position:absolute;inset:0;background:#fffbe8;opacity:0;pointer-events:none"></div>';
  const flash = ctx.overlay.querySelector('.fxflash');
  await loadCatalogs();
  buildEffects();
  return {
    api: {fire, advance(sec) { for (let t = 0; t < sec; t += 1 / 30) tick(1 / 30); }, stats: () => E.fx.stats(), fx: () => E.fx, actions: () => ACTIONS.map(a => a[0])},
    show() { E.ctl.enabled = true; }, hide() { E.ctl.enabled = false; },
    resize(w, h) { E.cam.aspect = w / h; E.cam.updateProjectionMatrix(); },
    frame(dt) {
      tick(dt);
      flash.style.opacity = Math.min(.9, E.fx.screenFlash).toFixed(3);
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
