// Playtest renderer: draws the sim state (instanced models, rings, beams, wrecks, fog of war, 2D overlay)
// and turns sim events into fx.js effects and sounds. Reads the sim, never changes game rules.
import {deckOf} from './play_land.js';
import {badge, icons} from './ui_glyphs.js';
import {Sats} from './play_sat.js';
import * as THREE from 'three';
import {GroundLines} from './play_lines.js';
import {treeMeshes} from './play_world.js';
import {U as FOW, patchFogOfWar} from './play_fow.js';
import {UpgradeShow, BuildShow} from './play_upgrade.js';
import {Foundations} from './play_found.js';
import {paint} from './play_paint.js';
import {hookShadows, used, blocked, CutBatch} from './play_models.js';
import {hullBar, hullBox, workBar} from './play_bars.js';

const V3 = THREE.Vector3, tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(0, 0, 0, 'YXZ'), tmpV = new V3(), tmpV2 = new V3(), Mb = new THREE.Matrix4(), Mp = new THREE.Matrix4(), Mr = new THREE.Matrix4(), Ms = new THREE.Matrix4();
const Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new V3(), Pv = new V3();
const OFFCOL = new THREE.Color(.36, .39, .45), WHITE = new THREE.Color(1, 1, 1), FRAME = new THREE.Color(.45, 1, .62), WRECK = new THREE.Color(.125, .115, .105), MEMORY = new THREE.Color(.42, .46, .54);
const UP = new V3(0, 1, 0), AIRPTS = [[0, 0, 0], [.45, 0, .02], [-.45, 0, .02], [.9, 0, .22], [-.9, 0, .22], [0, .5, .12], [0, -.5, .12], [0, .92, .3], [0, -.92, .3]]; // belly, nose, tail and wing tips: along, across, height
const ORDC = {build: '#ffd24a', fight: '#ff6a5a', attack: '#ff6a5a', reclaim: '#c58cff', repair: '#6fd8ff', patrol: '#6fd8ff', guard: '#6fd8ff', assist: '#78e1ff'};
const wrapA = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };

// round, soft-edged disc
function padTex() {
  const N = 64, d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const r = Math.hypot((i % N) / 31.5 - 1, Math.floor(i / N) / 31.5 - 1), k = Math.max(0, Math.min(1, (1 - r) / .4)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255 * k * k * (3 - 2 * k); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const deckV = new THREE.Vector3();
export class View {
  constructor(o) {
    Object.assign(this, o); // renderer, scene, camera, sim, bank, fx, snd, team, overlay (canvas), worldLoad
    const s = this.sim; hookShadows(this.renderer); if (this.renderer.debug) this.renderer.debug.checkShaderErrors = false; /* asking after errors makes the program wait for the driver */ this.scene.updateMatrix(); this.scene.matrixAutoUpdate = false; // else three.js takes everything below it for moved in every picture
    this.rs = new Map(); this.screen = new Map(); this.selected = new Set(); this.hover = 0; this.reveal = false; this.time = 0;
    // team / selection rings
    const rg = new THREE.RingGeometry(.89, 1, 40).rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(rg, new THREE.MeshBasicMaterial({transparent: true, opacity: .85, depthWrite: false, toneMapped: false}), this.maxRing = Math.max(700, s.unitCap * 2 + 400));
    this.rings.frustumCulled = false; this.rings.count = 0; this.rings.renderOrder = 3; this.rings.setColorAt(0, WHITE); this.scene.add(this.rings);
    // soft pads in the team colour under every unit: they lift it off the ground and say whose it is
    this.pads = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({alphaMap: padTex(), transparent: true, opacity: .46, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}), this.maxRing);
    // the same for units on land: drawn right after the ground and before everything else, well in front of it in depth, so a slope never swallows a part of the glow
    const flat = (geo, o) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({...o, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -1800}), this.maxRing); m.frustumCulled = false; m.count = 0; m.renderOrder = -1; m.setColorAt(0, WHITE); this.scene.add(m); return m; };
    this.padsL = flat(this.pads.geometry, {alphaMap: this.pads.material.alphaMap, opacity: .46}); this.ringsL = flat(rg, {opacity: .9}); this.scene.traverse(o => { if (o.name === 'ground' || o.name === 'surround') o.renderOrder = -2; });
    this.pads.frustumCulled = false; this.pads.count = 0; this.pads.renderOrder = 1; this.pads.setColorAt(0, WHITE); this.scene.add(this.pads);
    this.sats = new Sats(this.scene); this.domes = new Map(); this.proj = new Map(); this.strikes = new Map(); this.pings = []; this.nanos = 0; this.maxNano = 160; this.rate = 1;
    // trees (fallback map features)
    this.trees = treeMeshes((this.worldLoad.trees || []).map(t => ({...t, y: s.surf(t.x, t.z)}))); this.scene.add(this.trees.group);
    // fog of war plane following the terrain
    this.fogTex = new THREE.DataTexture(new Uint8Array(s.fogN * s.fogN * 4), s.fogN, s.fogN, THREE.RGBAFormat);
    this.fogTex.magFilter = this.fogTex.minFilter = THREE.LinearFilter; this.fogTex.needsUpdate = true;
    const n = Math.min(256, Math.round(s.w.size / 7.5)), fg = new THREE.PlaneGeometry(s.w.size, s.w.size, n, n).rotateX(-Math.PI / 2), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i); fp.setY(i, Math.max(0, s.ground(x, z)) + 3); }
    { const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); } // texture row 0 = smallest z
    fg.translate(s.w.x0 + s.w.size / 2, 0, s.w.z0 + s.w.size / 2);
    this.fogMesh = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({map: this.fogTex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}));
    this.fogMesh.renderOrder = 4; this.fogMesh.frustumCulled = false; this.scene.add(this.fogMesh);
    FOW.tex.value = this.fogTex; FOW.box.value = new THREE.Vector4(s.w.x0, s.w.z0, s.w.size, 0); FOW.on.value = 1;
    patchFogOfWar(this.worldLoad.render.group.getObjectByName('vegetation')); patchFogOfWar(this.trees.group);
    this.ups = new UpgradeShow(this.scene, this.bank); this.blds = new BuildShow(this.scene, this.bank); this.found = new Foundations(this.scene, 700, this.bank); this.renderer.localClippingEnabled = true; this.mem = new Map(); this.floats = [];
    this.queue = []; this.fogT = 0; this.ctx = this.overlay.getContext('2d');
    this.lastSnd = {};
  }
  // before the match, behind the loading page: every program of the graphics card that a battle can need is made now (see ModelBank.samples)
  async rehearse(ms = 20000) {
    const t0 = performance.now(), cam = this.camera, M = new THREE.Matrix4().makeScale(1e-5, 1e-5, 1e-5).setPosition(this.focus?.x || 0, 1, this.focus?.z || 0); this.lines ||= new GroundLines(this.scene, (x, z) => this.sim.surf(x, z));
    const B = [...[this.ups.fr, this.blds.fr].flatMap(f => [f.bar, f.wall]), ...this.ups.drones('a'), ...this.ups.drones('v')], ghost = new CutBatch(this.scene, this.blds.fr.bar.src, this.blds.gm), wg = new THREE.InstancedBufferGeometry(), wire = new THREE.LineSegments(wg, this.blds.wm); wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); wg.setAttribute('iM', new THREE.InstancedBufferAttribute(new Float32Array(16), 16)); wg.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); wg.instanceCount = 1; wire.frustumCulled = false; this.scene.add(wire); // sites and upgrades: frames, drones, drawings
    for (const b of [...B, ghost]) { b.add(M, WHITE); b.end(); } const over = () => { for (const b of B) { b.n = 0; b.end(); } ghost.dispose(); this.scene.remove(wire); wg.dispose(); };
    const done = this.bank.samples(M), dome = this.keepDome ||= this.fx.shieldDome?.(new V3(0, -900, 0), .01, 0x7fe6ff); try { cam.updateMatrixWorld(); await Promise.race([this.renderer.compileAsync(this.scene, cam), new Promise(r => setTimeout(r, ms))]); this.renderer.render(this.scene, cam); } catch (e) { console.warn('programs not made ahead', e); } finally { done(); over(); if (dome) dome.visible = false; } this.rehearsed = Math.round(performance.now() - t0);
  }
  dispose() {
    this.lines?.dispose(); if (this.keepDome) this.fx.removeDome?.(this.keepDome);
    FOW.on.value = 0; this.ups.dispose(); this.blds.dispose(); this.found.dispose(); this.sats.dispose();
    for (const m of this.domes.values()) this.fx.removeDome?.(m); this.domes.clear();
    for (const o of [this.rings, this.pads, this.fogMesh, this.trees.group]) { this.scene.remove(o); o.geometry?.dispose?.(); if (o.isInstancedMesh) o.dispose(); }
    this.pads.material.alphaMap?.dispose(); this.fogTex.dispose();
  }
  setReveal(v) { this.reveal = v; this.fogMesh.visible = !v; FOW.on.value = v ? 0 : 1; this.worldLoad.render.raw?.setOutsideFog?.(v ? 0 : .84); }
  now(e) { return this.pend ? this.pend.look(e) : e; } // with the orders that are on their way to the server (play_pend.js)
  vis(e) { return this.reveal ? 2 : this.sim.detect(this.team, e); }
  // interpolated world position of an entity
  pos(e, a, out = new V3()) {
    const x = e.px + (e.x - e.px) * a, z = e.pz + (e.z - e.pz) * a;
    return out.set(x, e.py === undefined ? e.y : e.py + (e.y - e.py) * a, z);
  }
  st(e) { let r = this.rs.get(e.id); if (!r) this.rs.set(e.id, r = {ry: e.yaw, bank: 0, tp: 0, sec: null, nyaw: 0, walkT: (e.id * 1.37) % 7, walk: 0, door: 0, cnt: [], body: new THREE.Matrix4(), st: null, born: this.time}); return r; }
  // refresh the pose matrix of a unit that was not drawn this frame (hidden or just died), so nothing starts at an old place
  bodyOf(e, r, p) {
    if (r.bf === this.fN || !e.alive) return; r.bf = this.fN; r.ry = r.yaw = e.yaw; r.lean = 0; r.ay = e.y; this.pos(e, this.alpha ?? 1, tmpV2); if (e.def.air) tmpV2.y = e.y; tmpV2.y += p.yOff; E.set(0, e.yaw, 0); const s = p.s * (e.fit || 1); r.body.compose(tmpV2, Q.setFromEuler(E), S.set(s, s, s));
    const st = r.st = r.st || {}; if (e.def.armed && e.def.turreted && p.tur.length) { st.aim = true; st.idle = false; st.tr = e.tr + (r.lend || 0); if (e.aimed) r.tp = e.tp; st.tp = r.tp; st.sec = r.sec ?? st.tr; } st.hold = e.def.weapons.length > 0;
  }
  // where a shot at this unit is seen to hit: the drawn (interpolated) place, not the last game step
  aimPoint(e, out) { const r = this.rs.get(e.id), o = this.sim.aimY(e) - e.y; if (!r || r.bf !== this.fN) return out.set(e.x, e.y + o, e.z); const m = r.body.elements, p = this.bank.proto(e.type, e.f); return out.set(m[12], m[13] - p.yOff + o, m[14]); }
  // direction in which that muzzle points (world space), after muzzle() picked it
  muzzleDir(e, wi = 0, to = null, out = new V3()) {
    const p = this.bank.proto(e.type, e.f), r = this.rs.get(e.id); this.muzzle(e, wi, to, true, tmpV2); const m = this.lastM; if (!m || !r) return null;
    if (!p.mdir) { const u = p.ud, L = (u.muzzles?.length ? u.muzzles : u.muzzle ? [u.muzzle] : []).filter(o => o?.isObject3D), iv = new THREE.Matrix4(); p.root.updateMatrixWorld(true); p.mdir = L.map((o, i) => { const n = p.muzzles[i]?.node ?? -1, v = new V3(0, 0, 1).transformDirection(o.matrixWorld); return n >= 0 ? v.transformDirection(iv.copy(p.dyn[n].matrixWorld).invert()) : v; }); }
    const d = p.mdir[p.muzzles.indexOf(m)]; if (!d) return null; out.copy(d); if (m.node >= 0) out.transformDirection(this.bank.pose(p, r.st)[m.node]); return out.transformDirection(r.body);
  }
  // world position of the muzzle that fires weapon wi; to = where it is aimed, hold = do not step to the next barrel
  muzzle(e, wi = 0, to = null, hold = false, out = new V3()) {
    const r = this.rs.get(e.id), p = this.bank.proto(e.type, e.f), M = p.muzzles; this.lastM = null; if (r && M.length) this.bodyOf(e, r, p);
    if (!r || !r.st || !M.length) return out.set(e.x, e.y + (e.def.size || 4) * .4, e.z);
    const main = wi === e.def.mainW, wty = e.def.weapons[wi]?.type; let c = M.filter(m => m.wt && m.wt.includes(wty)); const tagged = c.length > 0; if (!tagged) c = M.filter(m => main ? m.tur?.main : m.tur && !m.tur.main);
    if (!tagged && M.some(m => !m.wt)) { const q = c.filter(m => !m.wt); if (q.length) c = q; }
    if (!c.length) c = M.filter(m => !m.tur); if (!c.length) c = M;
    const at = main ? r.st.tr : r.st.sec ?? r.st.tr; if (c.length > 1 && at !== undefined) { const q = c.filter(m => !m.tur || m.tur === p.tur[0] || m.tur.free || Math.abs(wrapA(at - m.tur.bearing)) < 2.45); if (q.length) c = q; const o = c.filter(m => !m.tur || !blocked(m.tur, at)); if (o.length) c = o; } // a mount with the bridge in its way leaves the shot to another
    if (e.def.weapons[wi]?.torp && c.length > 1) { const lo = Math.min(...c.map(m => m.w.y)); c = c.filter(m => m.w.y < lo + 1.5); }
    if (!main && to && c.length > 1) { // the mount on the side that faces the target
      const a = Math.atan2(to.x - e.x, to.z - e.z) - e.yaw, dx = Math.sin(a), dz = Math.cos(a), sc = c.map(m => m.w.x * dx + m.w.z * dz), mx = Math.max(...sc); c = c.filter((m, i) => sc[i] > mx - p.r * .35); }
    if (!hold) r.cnt[wi] = (r.cnt[wi] || 0) + 1; const m = c[Math.max(0, (r.cnt[wi] || 1) - 1) % c.length];
    this.lastM = m; const mats = this.bank.pose(p, r.st); out.copy(m.p); if (m.node >= 0) out.applyMatrix4(mats[m.node]); return out.applyMatrix4(r.body);
  }
  // emitter i on the gantry of a factory (userData.nanos), or null when the model has none
  emitterOf(id, i, out) {
    const e = this.sim.get(id), r = this.rs.get(id); if (!e || !r?.st) return null; const p = this.bank.proto(e.type, e.f), l = p.nanos; if (!l?.length) return null;
    const m = l[i % l.length], mats = p.shared || !p.dyn.length ? p.mats : this.bank.pose(p, r.st); out.copy(m.p); if (m.node >= 0) out.applyMatrix4(mats[m.node]); return out.applyMatrix4(r.body);
  }
  // world position of a baked marker (nano emitter, bomb bay)
  marker(e, k, out = new V3()) {
    const r = this.rs.get(e.id), p = this.bank.proto(e.type, e.f), m = p[k]; if (r) this.bodyOf(e, r, p); if (!r || !r.st) return out.set(e.x, e.y + 3, e.z);
    if (!m) return k === 'nano' ? (p.muzzles[0] ? this.muzzle(e, 0, null, true, out) : out.set(e.x, e.y + p.h * .7, e.z)) : out.set(e.x, e.y - 1, e.z);
    const mats = this.bank.pose(p, r.st); out.copy(m.p); if (m.node >= 0) out.applyMatrix4(mats[m.node]); return out.applyMatrix4(r.body);
  }

  frame(dt, alpha) {
    this.time += dt; const s = this.sim, bank = this.bank, fx = this.fx, env = s.env; this.fN = (this.fN || 0) + 1; this.alpha = alpha; this.clock0 = s.t + (alpha - 0) * .05 - dt * this.rate; // clock0: game time at which this frame's effects start
    bank.ppu = this.renderer.domElement.height / 2 / Math.tan(this.camera.fov * Math.PI / 360); bank.begin(); let nr = 0, np = 0, nrL = 0, npL = 0;
    const rings = this.rings, col = new THREE.Color();
    this.screen.clear(); (this.VP ||= new THREE.Matrix4()).multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    const w = this.overlay.width, h = this.overlay.height, camP = this.camera.position;
    for (const e of s.list) {
      if (!e.alive) continue;
      const r = this.st(e), v = this.vis(e);
      if (v < 2) { this.stopFx(r); if (v === 1 && !this.mem.has(e.id)) this.screen.set(e.id, this.project(e, alpha, 0, w, h, true)); continue; }
      const d = e.def, p = bank.proto(e.type, e.f), k = e.built;
      if (!this.reveal && d.kind === 'building' && e.team !== this.team) { let q = this.mem.get(e.id); if (!q) this.mem.set(e.id, q = {}); q.x = e.x; q.y = e.y; q.z = e.z; q.yaw = e.yaw; q.type = e.type; q.f = e.f; q.team = e.team; q.k = k; q.size = d.size; q.cell = s.cell(e.x, e.z); }
      this.pos(e, alpha, Pv);
      { const y = e.pyaw === undefined || k < 1 || d.kind === 'building' ? e.yaw : e.pyaw + wrapA(e.yaw - e.pyaw) * alpha, soft = d.kind === 'unit' && k >= 1 && !e.leave && !d.air && dt > 0, gap = Math.abs(Pv.x - (r.sx ?? 1e9)) + Math.abs(Pv.z - (r.sz ?? 1e9));
        // units on the ground and at sea: small pushes and corrections of the traffic are drawn softly (about 80 ms behind), never as jerks
        if (soft && gap < 6 + d.size * .3 && this.fN - (r.sf ?? -9) < 3) { const q = 1 - Math.exp(-dt * this.rate * 13), w = 1 - Math.exp(-dt * this.rate * 9); r.sx += (Pv.x - r.sx) * q; r.sz += (Pv.z - r.sz) * q; r.sy += (Pv.y - r.sy) * q; r.yaw += wrapA(y - r.yaw) * w; Pv.set(r.sx, r.sy, r.sz); } else { r.sx = Pv.x; r.sy = Pv.y; r.sz = Pv.z; r.yaw = y; } r.sf = this.fN; r.ry = r.yaw;
        // an order that is still on its way: the hull already begins to turn towards it, a few degrees, and hands over to the real turn when that comes
        if (soft && this.pend && (this.pend.on || r.lean)) { const q = this.pend.toward(e), g = q ? Math.max(-.16, Math.min(.16, wrapA(Math.atan2(q.x - e.x, q.z - e.z) - r.yaw) * .4)) * (d.sea ? .5 : 1) : 0; r.lean = (r.lean || 0) + (g - (r.lean || 0)) * (1 - Math.exp(-dt * this.rate * (q ? 9 : 3))); if (!q && Math.abs(r.lean) < .002) r.lean = 0; r.ry += r.lean; } }
      // the turret keeps its own direction in the world between two steps of the game, also while the hull turns under it
      if (d.turreted) { if (r.trN !== s.tick) { r.tw0 = r.trN === undefined || s.tick - r.trN > 3 ? e.yaw + e.tr : r.tw1; r.tw1 = e.yaw + e.tr; r.trN = s.tick; } const goal = r.tw0 + wrapA(r.tw1 - r.tw0) * alpha; r.tw = r.tw === undefined || !(dt > 0) ? goal : r.tw + wrapA(goal - r.tw) * (1 - Math.exp(-dt * this.rate * 22)); r.trS = wrapA(r.tw - r.ry); }
      if (p.legs && dt > 0) { const m = Math.hypot(Pv.x - (r.wx ?? Pv.x), Pv.z - (r.wz ?? Pv.z)); r.wx = Pv.x; r.wz = Pv.z; r.way = m < 8 + d.speed * dt * 12 ? m : 0; } // the way it was really drawn: the feet follow it
      let pitch = 0, roll = 0;
      if (d.air) { r.bank += ((e.bank || 0) * .7 - r.bank) * Math.min(1, dt * 4); roll = -r.bank; const inBay = k < 1 || e.leave, wheels = (d.seaplane && e.dock?.k !== 'land' && e.dock?.k !== 'host') || !e.dock ? 0 : e.down === 1 ? 1 : Math.max(0, Math.min(1, 1 - (e.y - e.dock.y) / 12)); if (e.pitch) { pitch = e.pitch; } r.ay = Pv.y; r.gear = inBay ? .3 - p.box.min.y * p.s : wheels ? Math.max((r.gear || 0) * Math.max(0, 1 - dt * this.rate * .7), wheels * (.05 - p.box.min.y * p.s)) : (r.gear || 0) * Math.max(0, 1 - dt * this.rate * .7); if (e.down === 1 && e.roll) roll += e.roll; Pv.y = r.ay + r.gear; } // on the floor of the bay the wheels stand on it, in the air the middle of the plane flies at e.y
      else if (d.domain === 'sea' || d.domain === 'sub') { roll = Math.sin(this.time * .9 + e.id) * .02; pitch = Math.sin(this.time * .7 + e.id * 2) * .012; }
      else if (e.pitch !== undefined) { const a0 = e.ppitch ?? e.pitch, b0 = e.proll ?? (e.roll || 0); pitch = a0 + (e.pitch - a0) * alpha; roll = b0 + ((e.roll || 0) - b0) * alpha; } // the simulation knows how the hull rests on the ground
      E.set(pitch, r.ry, roll); Q.setFromEuler(E);
      const sy = k < 1 ? .08 + .92 * k : 1;
      r.fit = r.fit === undefined ? e.fit || 1 : r.fit + ((e.fit || 1) - r.fit) * Math.min(1, dt * 2.5); 
      // units grow a little with the tier and with the distance, so that they stay readable from high up (picture only, not inside a factory)
      const cd = camP.distanceTo(Pv), zw = d.kind === 'unit' && k >= 1 && !e.leave ? 1 + (.04 * ((d.tier || 1) - 1) * 1.2 + .32 * Math.max(0, Math.min(1, (cd - 70) / 260))) * (d.air || d.sea ? 1 : Math.max(0, Math.min(1, (26 - (d.size || 4)) / 14))) : 1; r.zm = r.zm === undefined ? zw : r.zm + (zw - r.zm) * Math.min(1, dt * 4);
      // on the deck of a carrier: the ship is drawn larger from afar, so the aircraft goes with the drawn deck (place, height and size), blended in during the last metres of the landing
      if (d.air && e.dock?.host) { const ho = s.get(e.dock.host), hz = ho?.def.kind === 'unit' ? this.rs.get(ho.id)?.zm || 1 : 1, dk = hz > 1.001 && deckOf(ho); if (dk) { this.pos(ho, alpha, deckV); const near = Math.max(0, 1 - Math.hypot(Pv.x - deckV.x, Pv.z - deckV.z) / (ho.def.size * 1.1 + 1)), w = e.down === 1 ? 1 : Math.min(1, near * 2) * Math.max(0, Math.min(1, 1 - (Pv.y - dk.y - 2) / 14)); r.dk = r.dk === undefined ? w : r.dk + (w - r.dk) * Math.min(1, dt * 5); const g = (hz - 1) * r.dk; Pv.x += (Pv.x - deckV.x) * g; Pv.z += (Pv.z - deckV.z) * g; Pv.y += dk.y * g; r.zm += (hz - r.zm) * r.dk; } } else r.dk = undefined;
      const ps = p.s * r.fit * r.zm; // a building with little room stands smaller
      S.set(ps, ps * sy, ps); Pv.y += p.yOff * sy * r.fit * r.zm; if (d.air && r.gear) Pv.y += r.gear * (r.fit * r.zm - 1); // a bigger picture has longer legs
      if (d.air && k >= 1 && !e.leave && e.dock?.k !== 'sea') { // close to the ground: belly, nose, tail and wing tips stay above it, whatever the slope and however large the picture is
        const low = Pv.y + p.box.min.y * ps, g0 = s.surf(Pv.x, Pv.z); if (low - g0 < d.size * .5 + 6) {
          const sn = Math.sin(r.ry), cs = Math.cos(r.ry), len = p.r * r.fit * r.zm, wid = Math.max(p.box.max.x, -p.box.min.x) * ps, tall = (p.box.max.y - p.box.min.y) * ps, D = e.dock, deck = D?.k === 'host' && Math.hypot(D.x - Pv.x, D.z - Pv.z) < d.size ? D.y : null; let need = 0;
          for (const [f, l, h] of AIRPTS) { const q = f * len, w = l * wid, y = low + h * tall - Math.sin(pitch) * q + Math.sin(roll) * w; need = Math.max(need, (deck ?? s.surf(Pv.x + sn * q + cs * w, Pv.z + cs * q - sn * w)) + .06 - y); }
          r.up = need > (r.up || 0) ? need : (r.up || 0) + (need - (r.up || 0)) * Math.min(1, dt * this.rate * 3); } else r.up = (r.up || 0) * Math.max(0, 1 - dt * this.rate * 3); Pv.y += r.up;
      }
      if (r.zm > 1.01 && e.pitch !== undefined && !d.air && !d.sea && d.domain !== 'sub') { // the bigger picture needs more room on uneven ground: it stands on its own highest contact point
        if (r.liftT === undefined || (this.fN + e.id) % 3 === 0) { const b = s.hullOf(e.type, e.f, d.size), hv = d.domain === 'hover'; r.liftT = Math.min(d.size * .5, Math.max(0, s.rest(e.x, e.z, e.yaw, b.map(v => v * r.zm), {pitch: e.pitch, roll: e.roll}, 0, e.legs ? .55 : 1, hv) + (hv ? .5 : 0) - e.y)); r.lift ??= r.liftT; }
        r.lift += (r.liftT - r.lift) * Math.min(1, dt * this.rate * 10); Pv.y += r.lift;
      } else r.lift = undefined;
      if (!Number.isFinite(Pv.x + Pv.y + Pv.z + r.ry + pitch + roll + S.x + S.y)) { // a broken number in the soft movement would hide the unit for good: start again from its place in the game
        for (const k of ['sx', 'sy', 'sz', 'dk', 'lift', 'liftT', 'tw', 'trS', 'wx', 'wz']) r[k] = undefined; r.gear = r.up = r.bank = r.walk = r.way = 0; if (!Number.isFinite(r.walkT)) r.walkT = 0; r.fit = e.fit || 1; r.zm = 1; r.ry = r.yaw = e.yaw || 0; r.lean = 0; pitch = roll = 0;
        this.pos(e, 1, Pv); Q.setFromEuler(E.set(0, r.ry, 0)); S.set(p.s * r.fit, p.s * r.fit * sy, p.s * r.fit); Pv.y += p.yOff * sy * r.fit;
      }
      Mb.compose(Pv, Q, S); r.body.copy(Mb); r.bf = this.fN; r.e = e;
      const scr = this.project(e, alpha, p.h * r.fit * r.zm, w, h, false); this.screen.set(e.id, scr);
      const near = cd < 560, mg = 1.25 + Math.min(1.5, p.r * 3 / Math.max(20, cd)), inView = scr.front && Math.abs(scr.nx) < mg && Math.abs(scr.ny) < mg; scr.cd = cd; // well outside the picture: no model, no moving parts (their shadows may still reach in, hence the margin)
      // power switch: a building that is off stands still and dark, and comes back to life while it starts up
      const off = d.kind === 'building' && this.now(e).off, pw = d.kind === 'building' && k >= 1 ? (r.pw = r.pw === undefined ? (off ? 0 : 1) : r.pw + Math.max(-dt * .4, Math.min(dt * .7, (off ? 0 : 1) - r.pw))) : 1, run = pw * pw * (3 - 2 * pw); if (pw < 1) r.lag = (r.lag || 0) + dt * (1 - run); // it runs down softly: everything that moves gets slower, and the gun sinks
      // ---- moving parts ----
      let mats = p.rest; r.pst = null; r.drawn = inView; // pst: the state that this pose was made from, for play_pick.js
      if (k >= 1 && p.dyn.length) {
        const st = r.st = r.st || {}, t0 = s.get(e.wt?.[d.mainW]);
        st.t = this.time - (r.lag || 0) + (d.kind === 'unit' ? (e.id * 1.7) % 9 : 0); /* at every zoom: rotors, dishes and drills never freeze */ st.walk = 0;
        if (e.down === 1 && !e.orders.length) { r.still ??= st.t; st.t = near ? r.still : undefined; } else r.still = undefined; // parked: propellers and jets stand still
        if (p.legs) { const go = (r.way || 0) > dt * this.rate * .4 ? 1 : 0; r.walk += (go - r.walk) * Math.min(1, dt * 6); r.walkT += p.stride > .3 ? (r.way || 0) / (p.stride * ps) : dt * go; st.walk = r.walk; if (go || r.walk > .05) st.t = r.walkT; }
        st.aim = false; st.hold = d.weapons.length > 0; st.fire = s.t - (e.lastFire ?? -9) < .7; if (d.unfold) st.unf = e.unf || 0; if (p.ud.recoil) { const q = s.t - (e.lastFire ?? -9); st.rec = q < .07 ? q / .07 : q < .3 ? 1 : q < 3.3 ? 1 - (u => u * u * (3 - 2 * u))((q - .3) / 3) : 0; /* a hard kick, a short stop, a slow way forward */ }
        if (d.armed && d.turreted && p.tur.length) {
          const T0 = p.tur[0]; r.tp += ((e.aimed ? e.tp : T0.elev || 0) - r.tp) * Math.min(1, dt * (e.aimed ? 9 : 1.5)); st.aim = true; st.tr = r.trS ?? e.tr; st.tp = r.tp; st.idle = false;
          let sec = null; for (let i = 0; i < d.weapons.length; i++) if (i !== d.mainW && e.wt[i]) { const o = s.get(e.wt[i]); if (o) { sec = Math.atan2(o.x - e.x, o.z - e.z) - e.yaw; r.secW = sec + e.yaw; r.secR = Math.hypot(o.x - e.x, o.z - e.z); r.secP = Math.atan2(s.aimY(o) - e.y - p.h * p.s * .6, r.secR); break; } }
          const keep = sec == null && r.secW != null && (d.kind === 'building' || e.aimed || (e.driveT || 0) < 20); if (sec == null && !keep) r.secW = null; if (sec == null && d.kind === 'unit' && r.secW != null && e.speedNow > .5) { r.secD = (r.secD || 0) + dt * this.rate; if (r.secD > 20) r.secW = null; } else r.secD = 0; // side mounts stay on their last target too
          { // a turret whose main gun has no target turns to the target of the other weapons it carries (missile pack, flak), softly in and out
            const own = !t0 && !e.spot && (sec != null || r.lend) && p.tur.length && (p.carry ??= p.muzzles.some(m => m.tur?.main && m.wt && !m.wt.includes(d.weapons[d.mainW]?.type))); r.lend = (r.lend || 0) + wrapA((own ? wrapA((sec ?? (r.secW != null ? r.secW - e.yaw : e.tr)) - e.tr) : 0) - (r.lend || 0)) * Math.min(1, dt * this.rate * 6); if (Math.abs(r.lend) < .002) r.lend = 0; st.tr = (r.trS ?? e.tr) + r.lend; }
          if (sec == null) sec = r.secW != null ? r.secW - e.yaw : e.tr; r.sec = r.sec == null ? sec : r.sec + wrapA(sec - r.sec) * Math.min(1, dt * this.rate * 13); st.sec = r.sec;
          { // aim points as the hull sees them: a hull on a slope or in the swell holds its guns level, and mounts away from the middle still meet at the target
            const o = t0 || e.spot; if (o) r.aimR = Math.hypot(o.x - e.x, o.z - e.z); const iq = tmpQ.setFromEuler(tmpE.set(pitch, 0, roll)).invert(), at = (out, yaw, tilt, R) => { const n = Math.max(p.r * 1.6, (R || 400) / ps), c = Math.cos(tilt); out.set(Math.sin(yaw) * c, Math.sin(tilt), Math.cos(yaw) * c).applyQuaternion(iq); const el = Math.asin(Math.max(-1, Math.min(1, out.y))); out.multiplyScalar(n); return el; };
            st.mA ||= new V3(); st.sA ||= new V3(); if (e.aimed) st.tp = at(st.mA, st.tr, r.tp, r.lend ? 0 : r.aimR); else at(st.mA, st.tr, 0, r.aimR); if (pw < 1) st.tp = at(st.mA, st.tr, e.aimed ? r.tp * run + Math.min(0, r.tp) * (1 - run) : 0, r.aimR);
            r.sp = (r.sp ?? .2) + ((r.secW != null ? r.secP : .2) - (r.sp ?? .2)) * Math.min(1, dt * this.rate * 5); st.sp = at(st.sA, st.sec, r.sp, r.secW != null ? r.secR : r.aimR);
          }
        } else if (d.builder && p.tur.length) { // the construction arm points at its work
          let want = e.speedNow > .4 ? 0 : r.nyaw; if (e.nanoOn) { const o = e.nanoF ? s.features.get(e.nanoF) : s.get(e.nanoT); if (o) want = Math.atan2(o.x - e.x, o.z - e.z) - e.yaw; } r.nyaw += wrapA(want - r.nyaw) * Math.min(1, dt * 5); st.aim = true; st.tr = r.nyaw; st.sec = r.nyaw; st.idle = true; st.tp = 0;
        }
        if (d.solar && e.sun) { const S1 = [e.sun.az - e.yaw, env.sunElev]; if (r.lag && st.sun) { const q = Math.min(1, dt * 1.5) * run; S1[0] = st.sun[0] + wrapA(S1[0] - st.sun[0]) * q; S1[1] = st.sun[1] + (S1[1] - st.sun[1]) * q; } st.sun = S1; } if (d.wind) st.wind = [e.turbine - Math.PI - e.yaw, env.windStrength];
        if (d.silo) { r.door += Math.max(-dt * .4, Math.min(dt * .4, (e.launching ? 1 : 0) - r.door)); st.door = r.door; }
        // factory gates open while a finished unit drives out
        const gate = d.factory && !!p.ud.openDoors; if (gate) { const t = e.out ? 1 : 0; r.door += Math.max(-dt * this.rate * .9, Math.min(dt * this.rate * 1.8, t - r.door)); st.door = r.door; }
        if (!inView) { /* a shot from there works out its own muzzle */ } else if (d.kind === 'building' && !st.aim && !d.silo && !gate && !r.lag) { if (!p.shared) { bank.pose(p, st); p.shared = true; p.st0 = st; } mats = p.mats; r.pst = p.st0; } // identical buildings share one pose per frame
        else { mats = bank.pose(p, st); r.pst = st; }
      } else if (k >= 1) r.st = r.st || {};
      col.copy(k < 1 ? FRAME : WHITE); if (pw < 1) col.lerp(OFFCOL, 1 - pw);
      if (this.time - (r.hitT || -9) < .1) col.setRGB(1.5, 1.35, 1.15);
      if (e.hp < (r.hp ?? e.hp) - 1) r.hitT = this.time; r.hp = e.hp;
      const base = p.yOff * sy * r.fit * r.zm, look = (e.upgrade || k < 1) && {fp: d.kind === 'building' ? s.fp(e) : null, dist: cd, dt: dt * Math.min(2, this.rate), busy: e.upgrade ? e.nanoOn || e.upgrade.rate > 1e-5 : true};
      if (look) { (r.foot ||= new V3()).set(Pv.x, Pv.y - base, Pv.z); r.footN = this.fN; }
      if (e.upgrade && inView) this.ups.show(e, tmpV2.set(Pv.x, Pv.y - base, Pv.z), Q.setFromEuler(E), this.time, look);
      else if (k < 1 && inView && this.blds.show(e, tmpV2.set(Pv.x, Pv.y - base, Pv.z), Q.setFromEuler(E), this.time, look)) { /* drawn as blueprint + rising model */ }
      else if (inView) bank.add(p, Mb, mats, col, cd > (this.inkFar || 1500) || (this.inkFar && cd > 170 && p.r < cd * .012), e.team, cd);
      // team / selection rings
      if (nr + nrL < this.maxRing && np + npL < this.maxRing && (d.kind === 'unit' ? k >= 1 && !(e.leave && !e.leave.out) : this.selected.has(e.id)) && scr.on) {
        const sel = this.selected.has(e.id), rr = Math.max(2.5, p.r * r.zm * (d.kind === 'building' ? 1.15 : .75)) * (sel ? 1.1 : 1);
        const gy = d.air ? s.surf(e.x, e.z) + .4 : e.layer === 'sub' ? (r.keel = this.keel(e, Pv.y, p, ps)) : d.domain === 'sub' ? .3 : Math.max(e.y, d.domain === 'sea' ? 0 : -999) + .35;
        const half = d.kind === 'unit' && p.r > 6 ? Math.min(rr, Math.max(rr * .34, Math.max(Math.abs(p.box.min.x), p.box.max.x) * p.s * r.zm * 1.25 + .8)) : rr; // a long hull gets an oval ring
        const land = d.kind === 'unit' && !d.air && !d.sea && e.layer !== 'sub'; let rp = pitch, rl = roll, ry = gy; if (land && p.legs && e.pitch === undefined) { const g0 = s.surf(e.x + Math.sin(r.ry) * rr, e.z + Math.cos(r.ry) * rr), g1 = s.surf(e.x - Math.sin(r.ry) * rr, e.z - Math.cos(r.ry) * rr), g2 = s.surf(e.x + Math.cos(r.ry) * half, e.z - Math.sin(r.ry) * half), g3 = s.surf(e.x - Math.cos(r.ry) * half, e.z + Math.sin(r.ry) * half); rp = -Math.atan2(g0 - g1, 2 * rr); rl = Math.atan2(g2 - g3, 2 * half); ry = Math.max(gy, (g0 + g1) / 2 + .35, (g2 + g3) / 2 + .35); }
        E.set(land ? rp : 0, r.ry, land ? rl : 0); Ms.compose(tmpV.set(Pv.x, ry, Pv.z), Q.setFromEuler(E), S.set(half * (sel ? 1 : 1.5), 1, rr * (sel ? 1 : 1.4))); // both lie on the slope
        if (!sel) { if (!d.air) { const m = land ? this.padsL : this.pads, i = land ? npL++ : np++; m.setMatrixAt(i, Ms); m.setColorAt(i, col.set(paint.bright(e.team))); } }
        else { const m = land ? this.ringsL : rings, i = land ? nrL++ : nr++; m.setMatrixAt(i, Ms); m.setColorAt(i, col.set(paint.select(e.team))); }
      }
      this.support(e, r, d, cd < 700 && scr.front && Math.abs(scr.nx) < 1.7 && Math.abs(scr.ny) < 1.7);
    }
    this.sats.update(s, this.team, s.t + (alpha - 1) * .05, dt * (this.rate ?? 1), camP); this.ups.end(s, this.time); this.blds.end(s); this.found.update(s, dt, e => this.reveal || e.team === this.team || this.vis(e) === 2 || this.mem.has(e.id));
    // enemy buildings seen earlier stay on the map (dimmed) until their ground is seen again without them
    for (const [id, q] of this.mem) {
      if (this.reveal) break; const e = s.get(id); if (s.teams[this.team].vis[q.cell]) { if (!e) this.mem.delete(id); if (!e || this.vis(e) === 2) continue; }
      if (camP.distanceToSquared(tmpV.set(q.x, 0, q.z)) > 1e6) continue; const p = bank.proto(q.type, q.f), sy = q.k < 1 ? .08 + .92 * q.k : 1; E.set(0, q.yaw, 0); Q.setFromEuler(E); S.set(p.s, p.s * sy, p.s);
      Mb.compose(tmpV.set(q.x, q.y + p.yOff * sy, q.z), Q, S); bank.add(p, Mb, p.rest, MEMORY, true, q.team, camP.distanceTo(tmpV));
    }
    // shot-down aircraft tumble to the ground
    if (this.falls?.length) this.falls = this.falls.filter(q => {
      const k = (s.t - q.t0 + (alpha - 1) * .05) / q.T; if (k >= 1 || k < -.5) return false; const u = Math.max(0, k), p = bank.proto(q.type, q.f);
      q.x = q.a.x + (q.b.x - q.a.x) * u; q.z = q.a.z + (q.b.z - q.a.z) * u; q.y = q.a.y + (q.b.y - q.a.y) * u * u; E.set(u * u * .9, q.yaw + u * q.spin * .4, u * q.spin); Q.setFromEuler(E); S.setScalar(p.s);
      Mb.compose(tmpV.set(q.x, q.y + p.yOff, q.z), Q, S); bank.add(p, Mb, p.rest, WRECK, true, q.team, camP.distanceTo(tmpV)); return true;
    });
    // what goes down at sea: a list to one side, bow or stern first, down to the bottom, where it lies for a while and settles into the mud
    if (this.sinks?.length) this.sinks = this.sinks.filter(q => {
      const t = s.t - q.t0 + (alpha - 1) * .05, k = t / q.T; if (t > q.T + 95) return false; if (t < 0) return true; const p = bank.proto(q.type, q.f), u = Math.min(1, k), e = u * u * (1.6 - .6 * u), out = Math.max(0, t - q.T - 75) / 20;
      const wob = Math.sin(t * 1.3 + q.id) * .05 * (1 - u), y = q.y + (q.bed - q.y) * e - out * (q.high + 1); if (!this.reveal && !this.sim.teams[this.team].seen[s.cell(q.x, q.z)]) return true;
      E.set(q.pitch * Math.sin(Math.min(1, u * 1.15) * Math.PI) + q.lie[0] * u, q.yaw + q.turn * u, q.roll * Math.min(1, u * 1.8) * (1 - .35 * u) + q.lie[1] * u + wob); Q.setFromEuler(E); S.setScalar(p.s);
      Mb.compose(tmpV.set(q.x + q.dx * u, y + p.yOff, q.z + q.dz * u), Q, S); bank.add(p, Mb, p.rest, WRECK, true, q.team, camP.distanceTo(tmpV)); q.px = q.x + q.dx * u; q.py = y; q.pz = q.z + q.dz * u; return true;
    });
    // wrecks
    this.wreckM ||= new Map(); if (this.fN % 600 === 0) this.wreckM.clear();
    for (const f of s.features.values()) {
      if (f.kind !== 'wreck' || f.from > s.t || !this.reveal && !this.sim.teams[this.team].seen[s.cell(f.x, f.z)]) continue;
      if (camP.distanceToSquared(tmpV.set(f.x, 0, f.z)) > 4e6) continue; const p = bank.proto(f.src, f.f);
      if (!f.lay) { // how the wreck lies: along the slope, slightly askew, half a metre deep
        const q = Math.max(1.5, p.r * .6), a = f.yaw || 0, sn = Math.sin(a), cs = Math.cos(a), g = (x, z) => Math.max(-6, s.ground(x, z)), F = g(f.x + sn * q, f.z + cs * q), B = g(f.x - sn * q, f.z - cs * q), R = g(f.x + cs * q, f.z - sn * q), L = g(f.x - cs * q, f.z + sn * q);
        const o = {pitch: 0, roll: 0}, y0 = s.rest?.(f.x, f.z, a, [-(f.size || p.r * 2) * .48, (f.size || p.r * 2) * .48, -(f.size || p.r * 2) * .3, (f.size || p.r * 2) * .3], o); f.lay = y0 !== undefined && s.ground(f.x, f.z) > -5 ? [o.pitch + .04, o.roll + .04, y0 - .3] : [-Math.atan2(F - B, 2 * q) + .06, Math.atan2(R - L, 2 * q) + .05, Math.max(g(f.x, f.z), (F + B) / 2, (R + L) / 2) - .4];
      }
      E.set(f.pitch ?? f.lay[0], f.yaw || 0, f.roll ?? f.lay[1]); Q.setFromEuler(E); const y = f.lay[2] + p.yOff; S.set(p.s, p.s * .7, p.s);
      Mb.compose(tmpV.set(f.x, y, f.z), Q, S); bank.add(p, Mb, p.rest, WRECK, true, f.team ?? -1, camP.distanceTo(tmpV)); const wm = this.wreckM.get(f.id); wm ? wm.copy(Mb) : this.wreckM.set(f.id, Mb.clone());
    }
    bank.end(); this.fx.sprays = this.nanos;
        for (const [m, n] of [[this.pads, np], [rings, nr], [this.padsL, npL], [this.ringsL, nrL]]) { m.count = n; m.visible = n > 0; used(m.instanceMatrix, n); used(m.instanceColor, n); }
    if ((this.fogT -= dt) <= 0) { this.fogT = .08; this.updateFog(); }
    this.flush();
    for (const [id, r] of this.rs) if (!s.ents.has(id)) { this.stopFx(r); this.rs.delete(id); }
    for (const [id, m] of this.domes) if (!s.ents.has(id)) { fx.removeDome?.(m); this.domes.delete(id); }
    this.pings = this.pings.filter(p => this.time - p.t < 6);
  }
  stopFx(r) { if (r.nano) { r.nano.stop?.(); r.nano = null; this.nanos--; } if (r.wake) { r.wake.stop?.(); r.wake = null; } }
  // effects that stay attached to an entity: construction spray, shield dome, underwater wake
  support(e, r, d, near) {
    const s = this.sim, fx = this.fx, on = e.nanoOn && near && e.built >= 1 && (d.builder || d.factory || d.commander || d.repairPower || e.upgrade);
    const tgt = on ? (e.nanoF ? 'f' + e.nanoF : 'e' + e.nanoT) : '';
    if (r.nano && r.nanoK !== tgt) { r.nano.stop?.(); r.nano = null; this.nanos--; }
    if (tgt && !r.nano && this.nanos < this.maxNano && fx.nano) {
      const id = e.id, fid = e.nanoF, tid = e.nanoT, o = fid ? s.features.get(fid) : s.get(tid), hue = e.f === 'v' ? 0xb4ff3c : 0x4dff94, few = this.nanos > 26 ? 3 : this.nanos > 12 ? 4 : 9;
      if (o === e && e.upgrade && fx.construct) { // upgrading itself: the drones do the work
        const n = e.def.commander || this.bank.proto(e.upgrade.to, e.f).r > 9 ? 4 : 3;
        r.nano = fx.construct((i, m, out) => this.ups.emitter(id, i, out), A => { const u = this.ups.live.get(id), q = s.get(id) || e; A.x = q.x; A.z = q.z; A.y = u?.cut ?? q.y + 2; A.r = u ? Math.min(u.w, u.d) * .42 : 4; A.yaw = q.def.kind === 'building' ? 0 : q.yaw; A.h = 1; }, hue, {n, multi: true}); r.nanoK = tgt; if (r.nano) this.nanos++;
      } else if (o && fid && fx.construct) { // taking a tree or wreck apart
        const src = new V3(e.x, e.y + 3, e.z);
        r.nano = fx.construct(() => { const q = s.get(id); return q ? this.marker(q, 'nano', src) : src; }, A => { const q = s.features.get(fid) || o; A.x = q.x; A.z = q.z; A.y = (q.y ?? 0) + 1.2; A.r = Math.min(5, (q.r || 3) * .6); A.yaw = q.yaw || 0; A.h = 2; }, hue, {n: Math.min(few, 4)}); r.nanoK = tgt; if (r.nano) this.nanos++;
      } else
      if (o && !fid && o !== e && fx.construct) { // building, upgrading or repairing: an array of beams over the work line
        const size = o.def.kind === 'building' ? (o.def.size || 6) : (o.def.size || 5) * .8, fac = d.factory && o.def.kind === 'unit', q3 = new V3(), src = new V3(e.x, e.y + 3, e.z);
        const area = A => { const q = s.get(tid); if (!q) return; const id2 = q.upgrade ? q.upgrade.to : q.type, bp = this.bank.proto(id2, q.f), h = Math.max(1.5, bp.h || size * .6), kk = q.built < 1 ? q.built : q.upgrade ? q.upgrade.p : .55 + .3 * Math.sin(this.time * .8), pr = this.rs.get(tid), y0 = q.def.air && q.built < 1 && pr?.ay != null ? pr.ay - h * .5 : q.y ?? 0; A.x = q.x; A.y = (q.upgrade ? this.ups.live.get(tid)?.cut : q.built < 1 ? this.blds.live.get(tid)?.cut : null) ?? Math.max(y0 + .4, y0 + h * Math.min(1, q.scrapT > s.t - .3 ? 1 - (q.scrap || 0) : kk)); A.z = q.z; A.r = size * .5; A.yaw = q.yaw || 0; A.h = h; A.y0 = y0; };
        const one = () => { const q = s.get(id); return q ? this.marker(q, 'nano', src) : src; };
        const gate = (i, n, out) => { const em = this.emitterOf(id, i, out); if (em) return em; const q = s.get(id) || e, t = s.get(tid) || o, w = Math.min((d.size || 16) * .42, size * .5 + 4), sd = i % 2 ? 1 : -1, l = ((i >> 1) - (n / 2 - 1) / 2) * size * .7, cs = Math.cos(q.yaw), sn = Math.sin(q.yaw), pp = this.bank.proto(q.type, q.f); return out.set(t.x + sd * w * cs + l * sn, (q.y ?? 0) + Math.max(4, Math.min(12, (pp.h || 10) * .6)), t.z - sd * w * sn + l * cs); };
        const n = Math.min(few, fac ? 6 : d.commander ? 8 : d.air ? 4 : (d.tier || 1) > 1 ? 7 : 5);
        r.nano = fx.construct(fac ? gate : one, area, e.f === 'v' ? 0xb4ff3c : 0x4dff94, {n, multi: fac}); r.nanoK = tgt; if (r.nano) this.nanos++;
      } else if (o && o !== e) {
        const a = new V3(e.x, e.y + 3, e.z), b = new V3(o.x, o.y || 0, o.z);
        r.nano = fx.nano(() => { const q = s.get(id); return q ? this.marker(q, 'nano', a) : a; }, () => { const q = fid ? s.features.get(fid) : s.get(tid); return q ? b.set(q.x, (q.y ?? 0) + (q.def ? Math.max(1.5, (q.def.size || 6) * .3 * Math.max(.2, q.built ?? 1)) : 1.5), q.z) : b; }, e.f === 'v' ? 0xb4ff3c : 0x4dff94, {dur: Infinity, w: Math.min(6, (o.def?.size || o.r || 5) * .3), sound: false});
        r.nanoK = tgt; if (r.nano) this.nanos++;
      }
    }
    if (d.shield && e.off) { const m = this.domes.get(e.id); if (m) { fx.removeDome?.(m); this.domes.delete(e.id); } } // switched off: no dome
    else if (d.shield && e.built >= 1 && s.powered(e) && fx.shieldDome) {
      let m = this.domes.get(e.id); if (!m) { m = fx.shieldDome(new V3(e.x, e.y, e.z), d.shield.radius, e.f === 'v' ? 0xff7a2e : 0x7fe6ff); if (!m) return; this.domes.set(e.id, m); fx.shieldRaise?.(m, 1); r.domeT = this.time + 1; }
      if (m.userData?.set && this.time > (r.domeT || 0) && !(e.shDown > 0)) m.userData.set(.3 + .7 * e.sh / d.shield.hp);
    }
    if (d.sea && d.kind === 'unit' && fx.underwaterTrail) { // ships and submarines draw a foam wake from the stern while under way
      const go = near && e.built >= 1 && e.speedNow > d.speed * .15; if (go && !r.wake) { const q = new V3(), b = s.hullOf(e.type, e.f, d.size)[3], L = d.size * .42; r.wake = fx.underwaterTrail(() => q.set(e.x - Math.sin(e.yaw) * L, -.4, e.z - Math.cos(e.yaw) * L), {w: Math.max(1.4, Math.min(d.size * .2, b) * (d.domain === 'sub' ? .5 : .9))}); }
      else if (!go && r.wake) { r.wake.stop?.(); r.wake = null; }
    }
    if (d.domain === 'amphib' && fx.underwaterTrail) { const under = e.layer === 'sub' && near; if (under && !r.wake) { const q = new V3(); r.wake = fx.underwaterTrail(() => q.set(e.x, e.y + 1, e.z), {w: d.size * .16}); } else if (!under && r.wake) { r.wake.stop?.(); r.wake = null; } }
  }
  // the answer is kept with the unit and written over in the next picture
  project(e, a, hgt, w, h, blip) {
    const o = this.st(e).scr ||= {x: 0, y: 0, gx: 0, gy: 0, r: 0, on: false, blip: false, nx: 0, ny: 0, front: false, cd: undefined}, V = this.VP;
    this.pos(e, a, tmpV); const px = tmpV.x, py = tmpV.y, pz = tmpV.z, dist = this.camera.position.distanceTo(tmpV); tmpV.y += hgt; tmpV.applyMatrix4(V);
    const on = tmpV.z < 1 && tmpV.x > -1.1 && tmpV.x < 1.1 && tmpV.y > -1.1 && tmpV.y < 1.1;
    const x = (tmpV.x * .5 + .5) * w, y = (-tmpV.y * .5 + .5) * h;
    tmpV2.set(px, py, pz).applyMatrix4(V);
    const gx = (tmpV2.x * .5 + .5) * w, gy = (-tmpV2.y * .5 + .5) * h;
    const rpx = Math.max(6, (e.def.size || 6) * .7 / dist * h * 1.2);
    o.x = x; o.y = y; o.gx = gx; o.gy = gy; o.r = rpx; o.on = on; o.blip = blip; o.nx = tmpV2.x; o.ny = tmpV2.y; o.front = tmpV2.z < 1; o.cd = undefined; return o;
  }
  updateFog() {
    const s = this.sim, t = s.teams[this.team], d = this.fogTex.image.data, N = s.fogN;
    const F = this.fogA ||= new Float32Array(N * N), B = this.fogB ||= new Float32Array(N * N); for (let i = 0; i < N * N; i++) F[i] = t.vis[i] ? 0 : t.seen[i] ? 96 : 215;
    for (let p = 0; p < 2; p++) { // twice a small blur: round edges instead of steps of one cell
      for (let j = 0; j < N; j++) for (let i = 0, q = j * N; i < N; i++, q++) B[q] = (F[i ? q - 1 : q] + 2 * F[q] + F[i < N - 1 ? q + 1 : q]) / 4;
      for (let j = 0; j < N; j++) for (let i = 0, q = j * N; i < N; i++, q++) F[q] = (B[j ? q - N : q] + 2 * B[q] + B[j < N - 1 ? q + N : q]) / 4;
    }
    for (let i = 0; i < N * N; i++) { const a = F[i], c = d[i * 4 + 3], o = this.fogInit ? a - c : 0; d[i * 4] = 8; d[i * 4 + 1] = 12; d[i * 4 + 2] = 20; d[i * 4 + 3] = !this.fogInit || Math.abs(o) < 4 ? a : c + o * .4; } // eases in and out instead of flipping cells
    this.fogInit = true;
    this.fogTex.needsUpdate = true;
  }
  // ---------- 2D overlay: health bars, blips, drag box, waypoints ----------
  // under the hull of something submerged, but not in the sea floor: its circle and its order line lie there
  keel(e, y, p, ps) { return Math.max(this.sim.ground(e.x, e.z) + .35, e.def.domain === 'amphib' ? -1e9 : y + p.box.min.y * ps - .5); }
  drawOverlay(ui) {
    this.lines ||= new GroundLines(this.scene, (x, z) => this.sim.surf(x, z)); this.lines.begin(); let busy = 0; for (const id of this.selected) if (this.now(this.sim.ents.get(id))?.orders.length) busy++;
    const c = this.ctx, w = this.overlay.width, h = this.overlay.height, s = this.sim; c.clearRect(0, 0, w, h);
    const dpr = this.overlay.width / Math.max(1, this.overlay.clientWidth);
    c.save(); c.scale(1, 1);
    const bars = [], told = new Set(); // told: whose helpers already carry a text
    for (const [id, p] of this.screen) {
      if (!p.on) continue; const e = s.ents.get(id); if (!e) continue;
      if (p.blip) { c.fillStyle = e.layer === 'sub' ? '#6fd8ff' : paint.bright(e.team); c.beginPath(); c.arc(p.gx, p.gy, 3 * dpr, 0, 7); c.fill(); continue; }
      const sel = this.selected.has(id), dmg = e.hp < e.def.hp * .995, show = sel || id === this.hover || dmg || e.built < 1 || e.upgrade;
      if (show) bars.push([e, p, sel, (sel || id === this.hover ? 1e6 : 0) + (e.built < 1 || e.upgrade ? 1e5 : 0) + (e.def.commander ? 5e4 : 0) + p.gy]);
    }
    // the important ones first; a bar that would cover another one moves up, or is left out when there is no room
    bars.sort((a, b) => b[3] - a[3]); const used = [], ups = bars.filter(b => b[0].upgrade && b[0].def.kind === 'building' && !b[0].def.factory), crowd = this.barCrowd = bars.length > (this.barCrowd > 1 ? 50 : 60) ? 2 : bars.length > (this.barCrowd ? 18 : 24) ? 1 : 0, many = ups.length > 4, lead = ups[0]?.[0]; // a whole block upgrading: one text for all, the others on pointing at them
    for (const [e, p, sel] of bars) {
      const id = e.id, bld = e.def.kind === 'building', hot = sel || id === this.hover, f = Math.max(0, e.hp / e.def.hp);
      // armour plates for the hull, hazard tape for work (play_bars.js). A site shows its tape alone, unless it was shot at
      const site = e.built < 1, big = bld || e.def.commander, now = this.time, v = e.f === 'v' ? 1 : 0, own = e.team === this.team, hurt = site ? e.hp < e.def.hp * e.built * .93 : f < .995, hull = !site || hurt, make = !site && !e.upgrade && e.def.factory && e.prod ? s.get(e.prod)?.built : null;
      const thin = hot ? 0 : crowd, h1 = Math.max(2, Math.round((big ? [4.5, 4, 3] : [3.6, 3, 2.2])[thin] * dpr)), bw = Math.round([1, .9, .8][thin] * Math.max((bld ? 42 : 27) * dpr, Math.min((bld ? 74 : e.def.commander || e.def.tier > 3 ? 54 : 42) * dpr, p.r * (bld ? 1.3 : 1.1)))), box = hullBox(bw, h1, dpr), h2 = Math.max(1, Math.round((site ? bld ? 7 : 5 : [2.4, 2, 1.6][thin]) * dpr)), gap = Math.round(2 * dpr), fh = (hull ? box.h : 0) + (site ? h2 + 4 * dpr : make != null ? h2 + gap : 0);
      const x0 = Math.round(p.x - box.w / 2), y1 = Math.round(p.y - fh - Math.min(15 * dpr, 3 * dpr + p.r * .22)); let y = y1, free = false; for (let k = 0; k < 4 && !free; k++) { free = !used.some(q => x0 < q[0] + q[2] && x0 + box.w > q[0] && y < q[1] + q[3] && y + fh > q[1]); if (!free) y -= box.h + 1; }
      if (!free) y = y1; // no room: it stays above its unit and may touch another bar, but a damaged unit always shows its own
      if ((free || hot || site || (hurt && (own || f < .75))) && (!e.upgrade || hot || hurt)) {
        used.push([x0, y, box.w, fh]); let yy = y;
        if (hull) {
          const q = this.rs.get(id); let lag = f, heat = 0; if (q) { if (q.barT === undefined || now - q.barT > 1 || f >= q.barF) { q.barF = f; q.barW = 0; } else { q.barW = q.barL === f ? q.barW + now - q.barT : 0; if (q.barW > .3) q.barF = Math.max(f, q.barF - (now - q.barT) * .8); } q.barL = f; q.barT = now; lag = q.barF; heat = 1.2 - q.barW; }
          hullBar(c, {x: x0 + box.l, y: yy + box.t, w: bw, h: h1, v, team: paint.bright(e.team), f, lag, heat, hp: e.def.hp, u: dpr, hot, time: now}); if (hot) this.perkMark(e, x0 - 7 * dpr, yy + box.h / 2, dpr); yy += box.h + (site ? 2 * dpr : gap);
        }
        if (site) workBar(c, {x: Math.round(p.x - bw / 2), y: Math.round(yy + 2 * dpr), w: bw, h: h2, v, team: paint.bright(e.team), p: e.built, u: dpr, time: now, text: bld && bw > 40 * dpr && !thin || hot ? Math.floor(e.built * 100) + '%' : ''});
        else if (make != null) workBar(c, {x: x0 + box.l, y: Math.round(yy), w: bw - Math.round(h1 * .5), h: h2, v, team: '', p: make, kind: 'make', u: dpr, time: now, slim: true});
      }
      if (e.upgrade && (!many || e.def.factory || e.def.kind === 'unit' || id === this.hover || e === lead)) this.upLabel(e, p.x, y - 2 * dpr, dpr, used, p.cd > 900);
      const en = sel ? this.now(e) : e; if (sel && en.orders[0]?.type === 'assist' && e.team === this.team) { const t = en.orders[0].target; this.assistLink(en, p, w, h, dpr, !told.has(t)); told.add(t); }
      if (sel && e.def.mine) this.label(e.x, e.z, `${e.charges} mines left`, '#9fe6ff', 16);
      if (sel && e.sh !== undefined) this.label(e.x, e.z, e.shDown > 0 ? `Shield restarts in ${Math.ceil(e.shDown)} s` : `Shield ${Math.round(e.sh / e.def.shield.hp * 100)}%`, '#9fe6ff', 18);
      if (sel && e.def.kind === 'unit' && en.orders.length && e.team === this.team) {
        const marks = [], way = [[e.x, e.z]]; // the line itself lies on the ground, under the units (play_lines.js)
        for (const o of en.orders.slice(0, 40)) { if (o.type === 'assist' || o.type === 'patrol') continue; const tx = o.x ?? s.get(o.target)?.x ?? s.features.get(o.fid)?.x, tz = o.z ?? s.get(o.target)?.z ?? s.features.get(o.fid)?.z; if (tx == null) continue; way.push([tx, tz]); tmpV.set(tx, Math.max(0, s.ground(tx, tz)), tz).project(this.camera); if (tmpV.z > 1) break; const lx = (tmpV.x * .5 + .5) * w, ly = (-tmpV.y * .5 + .5) * h; const mk = `${lx | 0},${ly | 0}`; if (!told.has(mk)) { told.add(mk); marks.push([lx, ly, o.type]); } }
        this.lines.add(way, paint.bright(e.team), busy > 6 ? Math.max(.4, .85 / Math.sqrt(busy / 6)) : .8, 1.6 * dpr, true, e.layer === 'sub' ? (q => (x, z) => Math.max(q, s.ground(x, z)))(this.rs.get(e.id)?.keel ?? -4) : null);
        for (const [lx, ly, ty] of marks) { c.fillStyle = ORDC[ty] || '#7dff8a'; if (ty === 'build') c.fillRect(lx - 3.5 * dpr, ly - 3.5 * dpr, 7 * dpr, 7 * dpr); else { c.beginPath(); c.arc(lx, ly, 3 * dpr, 0, 7); c.fill(); } }
      }
    }
    // rally points of the selected factories, at every zoom and also when the factory itself is out of the picture
    for (const id of this.selected) {
      const e = this.now(s.ents.get(id)); if (!e?.rally || e.rally.pts || !e.def.factory || e.team !== this.team) continue; const at = (x, z) => tmpV.set(x, Math.max(0, s.ground(x, z)), z).project(this.camera).z < 1 ? [(tmpV.x * .5 + .5) * w, (-tmpV.y * .5 + .5) * h] : null;
      const way = [e, ...(e.rally.via || []), e.rally]; for (let i = 1; i < way.length; i++) { const e = way[i - 1], q = way[i], a = at(e.x, e.z), b = at(q.x, q.z); let A = a, B = b; if (!a && !b) continue; if (!a || !b) { let lo = 0, hi = 1, m = null; for (let n = 0; n < 9; n++) { const u = (lo + hi) / 2, p = a ? at(e.x + (q.x - e.x) * u, e.z + (q.z - e.z) * u) : at(q.x + (e.x - q.x) * u, q.z + (e.z - q.z) * u); if (p) { m = p; lo = u; } else hi = u; } if (a) B = m || a; else A = m || b; } // one end behind the camera
      this.lines.add([[e.x, e.z], [q.x, q.z]], '#141008', .5, 3.8 * dpr, false); this.lines.add([[e.x, e.z], [q.x, q.z]], '#ffd24a', .9, 2 * dpr, false);
      if (b && i < way.length - 1) { c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(...b, 4 * dpr, 0, 7); c.fill(); } else if (b) { const [x, y] = b, u = dpr; c.lineWidth = 1.5 * u; c.strokeStyle = '#141008'; c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(x, y, 3.5 * u, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x, y - 3 * u); c.lineTo(x, y - 20 * u); c.lineTo(x + 12 * u, y - 15.5 * u); c.lineTo(x, y - 11 * u); c.fill(); c.stroke(); } } // a small flag of constant size
    }
    // class badges: above the health bar. Units of one kind that stand or fly close together share one badge with a number, so an
    // icon never drifts away from its units; another kind may step up once. Every unit keeps its own state (leader, place, fade)
    // and changes it only when the picture is clearly different: nothing jumps or flickers in a moving crowd.
    { const B = this.badges ||= new Map(), dt = Math.min(.1, Math.max(0, this.time - (this.badgeT ?? this.time))), far = this.camera.position.distanceTo(this.focus || this.camera.position), ease = 1 - Math.exp(-dt * 10); this.badgeT = this.time;
      this.badgeFar = far > (this.badgeFar ? 128 : 146); const show = icons.mode === 'always' || (icons.mode === 'auto' && this.badgeFar), list = [];
      if (show || B.size) for (const [id, p] of this.screen) { if (!p.on || p.blip) continue; const e = s.ents.get(id); if (e?.def.kind === 'unit' && e.alive && e.built >= 1 && !e.leave) list.push([e, p]); }
      list.sort((a, b) => (b[0].def.tier || 1) - (a[0].def.tier || 1) || a[0].id - b[0].id); const heads = new Map(), kinds = new Map(), bd = dpr * (this.badgeS = list.length > (this.badgeS < 1 ? 26 : 34) ? .76 : 1); // smaller signs in a crowd
      for (const [e, p] of list) {
        const im = badge(e.def, paint.bright(e.team), bd); let b = B.get(e.id); if (!b) { if (!show) continue; B.set(e.id, b = {lead: e.id, a: 0, dy: 0, ox: 0, oy: 0, up: 0, hid: false}); } b.seen = this.time;
        const near = (h, k) => Math.abs(h.p.x - p.x) < im.width * k && Math.abs(h.p.y - p.y) < im.height * k; let h = heads.get(b.lead); if (!(h && h.im === im && near(h, 1.7))) h = (kinds.get(im) || []).find(q => near(q, 1));
        if (h && !e.def.commander) { b.lead = h.e.id; h.n++; h.x += p.x; h.y = Math.min(h.y, p.y); b.a += (0 - b.a) * ease; continue; }
        b.lead = e.id; h = {e, p, b, im, n: 1, x: p.x, y: p.y}; heads.set(e.id, h); if (kinds.has(im)) kinds.get(im).push(h); else kinds.set(im, [h]);
      }
      for (const {p, b, im, n, x: sx, y: sy} of heads.values()) {
        const W = im.width, H = im.height, fresh = b.a < .03; b.ox = fresh ? sx / n - p.x : b.ox + (sx / n - p.x - b.ox) * ease; b.oy = fresh ? sy - p.y : b.oy + (sy - p.y - b.oy) * ease;
        const x = p.x + b.ox - W / 2, y0 = p.y + b.oy - H - 3 * dpr; let y = y0, free = false, up = 0;
        for (; up < 2; up++) { const m = (b.hid || b.up > up ? 6 : -3) * dpr, q = used.find(q => x < q[0] + q[2] + m && x + W + m > q[0] && y < q[1] + q[3] + Math.max(0, m) && y + H + Math.max(0, m) > q[1]); if (!q) { free = true; break; } if (up || y0 - (q[1] - H) > H * 1.3) break; y = q[1] - H - 1; }
        b.hid = !free; if (free) { b.up = up; used.push([x, y, W, H]); } const to = free ? y - y0 : b.dy; b.dy = fresh ? to : b.dy + (to - b.dy) * ease;
        b.a += ((show && free ? 1 : 0) - b.a) * ease; if (b.a < .03) continue; const X = Math.round(x), Y = Math.round(y0 + b.dy); c.globalAlpha = Math.min(1, b.a * 1.05); c.drawImage(im, X, Y);
        if (n > 1) { c.font = `700 ${Math.round(11 * dpr)}px Saira,system-ui,sans-serif`; const t = '' + n, w2 = c.measureText(t).width + 7 * dpr, hh = 14 * dpr, qx = X + W - 7 * dpr, qy = Y - 4 * dpr; c.fillStyle = '#10151ce6'; c.beginPath(); c.roundRect(qx, qy, w2, hh, 4 * dpr); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, qx + w2 / 2, qy + hh / 2 + .5 * dpr); }
      }
      c.globalAlpha = 1; for (const [id, b] of B) if (b.seen !== this.time || (!show && b.a < .03)) B.delete(id); }
    // what is switched off carries a small power sign
    for (const [id, p] of this.screen) { if (!p.on || p.blip || p.cd > 750) continue; const e = s.ents.get(id); if (e?.off && (e.team === this.team || this.reveal)) this.powerMark(p.x, (p.y + p.gy) / 2, dpr); }
    // metal earned by kills and recycling floats up where it happened
    this.floats = this.floats.filter(q => this.time - q.t < 1.6); for (const q of this.floats) { const k = (this.time - q.t) / 1.6; c.globalAlpha = 1 - k * k; this.label(q.x, q.z, q.text, q.col || '#bfe9ff', -14 - k * 26); c.globalAlpha = 1; }
    // ranges of what is selected or being placed
    if (ui?.place?.def) this.rangesOf(ui.place.def, ui.place.x, ui.place.z, true);
    this.incoming();
    // selected things: thin, pale circles without text, for one or two at a time; clear ones with text while a target is being chosen
    { const aim = ['attack', 'ground', 'launch'].includes(ui?.mode), sel = [...this.selected].map(id => s.get(id)).filter(e => e && e.built >= 1); if (sel.length && sel.length <= (aim ? 6 : 2)) { const seenT = new Set(); for (const e of sel) if (!seenT.has(e.type)) { seenT.add(e.type); this.rangesOf(e.def, e.x, e.z, aim && sel.length === 1, e.def.weapons.length ? s.rangeMul(e, e.def.weapons[0]) : 1, !aim); if (sel.length === 1 && e.def.builder && e.team === this.team) this.ring(e.x, e.z, e.def.buildRange + 4, '#7dff8a38', [3, 6], 1); } } }
    // free metal nodes (or vents) while an extractor (or geothermal plant) is being placed
    if (ui?.nodes) for (const n of ui.nodes) this.ring(n.x, n.z, n.free ? 9 : 5, n.free ? '#5fe07a' : 'rgba(255,90,74,.5)', null, n.free ? 2 : 1.2);
    // strategic strikes: where they come down
    for (const q of s.strikes) if (this.showStrike(q)) this.landing(q.x, q.z, q.aoe, q.hit - s.t);
    if (ui?.sup) { const {e, at} = ui.sup, w = e.def.super; this.ring(e.x, e.z, w.range, '#ffb040', [14, 8], 2.5); if (at) { const far = Math.hypot(at.x - e.x, at.z - e.z) > w.range; this.ring(at.x, at.z, w.width + 3, '#ffdf90', null, 3); this.label(at.x, at.z, far ? `Walks closer first · ${w.energyPerShot.toLocaleString('en-US')} energy` : `Fire · ${w.energyPerShot.toLocaleString('en-US')} energy`, '#ffdf90'); } }
    if (ui?.scan) { this.ring(ui.scan.x, ui.scan.z, ui.scan.r, '#8cdcff', [12, 8], 2.5); this.label(ui.scan.x, ui.scan.z, 'Click to aim the satellite', '#bfeeff'); }
    if (ui?.strike) { this.ring(ui.strike.x, ui.strike.z, ui.strike.aoe, '#ff3b2a', [12, 8], 2.5); this.label(ui.strike.x, ui.strike.z, ui.strike.why || 'Click to launch', '#ff8a7a'); }
    this.sats.draw(this); // tracks, strips and targets of the own satellites
    // ordered but not begun: outlines, while a builder is selected or something is being placed
    if (ui?.place || [...this.selected].some(i => s.get(i)?.def.builder)) { if (!(this.planT > this.time - .3 && this.planT <= this.time)) { this.planT = this.time; this.planL = this.pend ? this.pend.plans() : s.plans(this.team); } for (const q of this.planL) this.outline(q, 'rgba(255,210,74,.07)', 'rgba(255,210,74,.75)', dpr); }
    // on its way out: a red cross and the seconds left, or how far the dismantling is
    for (const [id, p] of this.screen) {
      const e = p.on && !p.blip ? this.now(s.ents.get(id)) : null; if (!e || e.team !== this.team || !(e.doom || e.tear)) continue; const x = (p.x + p.gx) / 2, y = (p.y + p.gy) / 2, r = Math.max(8 * dpr, Math.min(26 * dpr, p.r * .5));
      if (e.def.kind === 'building') { const [fw, fd] = s.fp(e); this.outline({x: e.x, z: e.z, w: fw, d: fd}, e.doom ? 'rgba(255,60,40,.16)' : 'rgba(255,160,60,.1)', e.doom ? '#ff4a3a' : '#ffa04a', dpr); }
      if (e.doom) { for (const [lw, cl] of [[6, 'rgba(8,10,14,.7)'], [3, '#ff4a3a']]) { c.strokeStyle = cl; c.lineWidth = lw * dpr; c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke(); } const n = String(Math.max(1, Math.ceil(e.doom - s.t))); c.font = `800 ${18 * dpr}px Saira,system-ui,sans-serif`; c.textAlign = 'center'; c.lineWidth = 4 * dpr; c.strokeStyle = 'rgba(8,10,14,.9)'; c.strokeText(n, x, y - r - 4 * dpr); c.fillStyle = '#fff'; c.fillText(n, x, y - r - 4 * dpr); c.textAlign = 'left'; }
      else if (e.scrap > 0) this.label(e.x, e.z, `${Math.round(e.scrap * 100)}%`, '#ffc27a', 14);
    }
    if (ui?.wall) for (const q of ui.wall) { if (q.w) { c.beginPath(); let on = true; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { tmpV.set(q.x + a * q.w / 2, q.y + .4, q.z + b * q.d / 2).project(this.camera); if (tmpV.z >= 1) on = false; c.lineTo((tmpV.x * .5 + .5) * w, (-tmpV.y * .5 + .5) * h); } c.closePath(); if (on) { c.fillStyle = q.ok ? 'rgba(125,255,138,.22)' : 'rgba(255,80,60,.22)'; c.strokeStyle = q.ok ? '#7dff8a' : '#ff5a48'; c.lineWidth = 2 * dpr; c.fill(); c.stroke(); } continue; } tmpV.set(q.x, (q.y ?? s.surf(q.x, q.z)) + 1, q.z).project(this.camera); if (tmpV.z < 1) { c.fillStyle = q.ok ? 'rgba(125,255,138,.8)' : 'rgba(255,80,60,.8)'; c.fillRect((tmpV.x * .5 + .5) * w - 4 * dpr, (-tmpV.y * .5 + .5) * h - 4 * dpr, 8 * dpr, 8 * dpr); } }
    ui?.hint?.draw(this);
    if (ui?.box) { const b = ui.box; c.strokeStyle = '#7dff8a'; c.lineWidth = 1.5 * dpr; c.fillStyle = 'rgba(125,255,138,.1)'; c.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); c.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); }
    if (ui?.cursorText) { c.font = `${12 * dpr}px Saira,system-ui,sans-serif`; c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.strokeText(ui.cursorText, ui.mx + 14 * dpr, ui.my + 20 * dpr); c.fillText(ui.cursorText, ui.mx + 14 * dpr, ui.my + 20 * dpr); }
    this.lines.end(this.camera.position.distanceTo(this.focus || this.camera.position), w, h);
    c.restore();
  }

  // how an upgrade is coming along: chevron, percentage and time left (or what it is waiting for)
  upLabel(e, x, y, dpr, used, short) {
    const c = this.ctx, u = e.upgrade, own = e.team === this.team, left = u.rate > 1e-5 ? (1 - u.p) / u.rate : -1, sh = this.sim.teams[e.team].short, tm = left < 0 ? (own && this.sim.t - e.lastUp > 1 ? `waiting for ${sh || 'resources'}` : '') : left > 5999 ? '' : `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    if (left >= 0 || e.lastUp === undefined) e.lastUp = this.sim.t;
    const txt = `${Math.floor(u.p * 100)}%${tm && !short ? ' · ' + tm : ''}`, H = Math.round(16 * dpr), h = Math.round(10 * dpr); c.font = `700 ${Math.round(h * .92 + 1.5 * dpr)}px Saira,system-ui,sans-serif`; const w = Math.round((Math.max(short ? 44 : 78, (c.measureText(txt).width / dpr + 16)) * dpr) / 6) * 6, W = w + 24 * dpr, X = Math.round(x - W / 2); let Y = Math.round(y - H);
    for (let k = 0; k < 5 && used.some(q => X < q[0] + q[2] && X + W > q[0] && Y < q[1] + q[3] && Y + H > q[1]); k++) Y -= H + 2; used.push([X, Y, W, H]);
    c.fillStyle = 'rgba(9,12,17,.88)'; c.beginPath(); c.moveTo(X + 10 * dpr, Y - 2 * dpr); c.lineTo(X + 20 * dpr, Y + H / 2); c.lineTo(X + 10 * dpr, Y + H + 2 * dpr); c.lineTo(X, Y + H / 2); c.fill(); c.strokeStyle = '#d58cff'; c.lineWidth = 1.2 * dpr; c.closePath(); c.stroke(); this.chevrons(X + 10 * dpr, Y + H / 2, 4 * dpr, '#ffe28a', 1.8 * dpr);
    workBar(c, {x: X + 22 * dpr, y: Y + 3 * dpr, w, h, v: e.f === 'v' ? 1 : 0, team: paint.bright(e.team), p: u.p, kind: 'up', u: dpr, time: this.time, busy: left >= 0, text: txt});
  }
  chevrons(x, y, k, col, lw, c = this.ctx) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (const o of [-.55, .45]) { c.moveTo(x - k, y + (o + .5) * k); c.lineTo(x, y + (o - .5) * k); c.lineTo(x + k, y + (o + .5) * k); } c.stroke(); }
  powerMark(x, y, dpr) {
    const c = this.ctx, R = 9 * dpr, r = 4.4 * dpr; c.fillStyle = 'rgba(10,13,18,.85)'; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.strokeStyle = '#ff9a6a'; c.lineWidth = 1.6 * dpr; c.stroke();
    c.lineWidth = 1.8 * dpr; c.beginPath(); c.arc(x, y + .4 * dpr, r, -Math.PI / 2 + .7, Math.PI * 1.5 - .7); c.moveTo(x, y - r - .6 * dpr); c.lineTo(x, y); c.stroke();
  }
  // thin line from a helper to the one it assists
  assistLink(e, p, w, h, dpr, text) {
    const c = this.ctx, s = this.sim, t = s.get(e.orders[0].target); if (!t) return; tmpV.set(t.x, t.y + (t.def.size || 6) * .3, t.z).project(this.camera); if (tmpV.z > 1) return;
    const x = (tmpV.x * .5 + .5) * w, y = (-tmpV.y * .5 + .5) * h, a = Math.atan2(y - p.gy, x - p.gx), k = 5 * dpr; c.strokeStyle = 'rgba(120,225,255,.75)'; c.lineWidth = 1.2 * dpr; c.beginPath(); c.moveTo(p.gx, p.gy); c.lineTo(x, y); c.moveTo(x - Math.cos(a - .5) * k, y - Math.sin(a - .5) * k); c.lineTo(x, y); c.lineTo(x - Math.cos(a + .5) * k, y - Math.sin(a + .5) * k); c.stroke();
    if (text) this.label(e.x, e.z, `Assisting ${t.def.label}`, '#9fe6ff', 18);
  }

  // small sign beside the health bar of a selected or hovered unit: shield = dug in, star = first strike ready, arrows = speed boost
  perkMark(e, x, y, dpr) {
    const c = this.ctx, s = this.sim, k = 4.6 * dpr, sign = (col, draw) => { c.beginPath(); draw(); c.closePath(); c.lineWidth = 2.5 * dpr; c.strokeStyle = 'rgba(8,10,14,.85)'; c.stroke(); c.fillStyle = col; c.fill(); };
    if (s.braced(e)) sign('#8fe6ff', () => { c.moveTo(x - k, y - k); c.lineTo(x + k, y - k); c.lineTo(x + k, y + k * .2); c.lineTo(x, y + k * 1.25); c.lineTo(x - k, y + k * .2); });
    else if (s.boosted(e) > 1) for (const o of [-1, .6]) sign('#ffb04a', () => { const q = x + o * k * .8; c.moveTo(q - k * .5, y - k); c.lineTo(q + k * .5, y); c.lineTo(q - k * .5, y + k); });
    else if (s.ambushReady(e)) sign('#ffcf5a', () => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? k * .42 : k * 1.25; c[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * r, y - Math.cos(a) * r); } });
  }

  // ---------- sim events -> effects ----------
  events(list, fast) {
    const s = this.sim, fx = this.fx;
    const focus = this.focus || new V3(), range = this.fxRange || 600;
    const near = p => this.reveal || (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2 < range * range;
    const seen = (x, z) => this.reveal || s.teams[this.team].vis[s.cell(x, z)];
    for (const ev of list) {
      try {
        if (ev.k === 'msg') { if (ev.team === this.team || ev.team == null || ev.kind === 'bad') this.onMsg?.(ev.text, ev.kind); continue; }
        if (ev.k === 'over') { this.onOver?.(ev.winner); continue; }
        if (ev.k === 'built' && ev.team === this.team) { const bd = s.get(ev.id)?.def, first = !(this.known ||= new Set()).has(ev.type); this.known.add(ev.type); if (!bd || bd.wall || (!first && !bd.factory && bd.tier < 2)) continue; /* no message for every solar panel */ this.onMsg?.(`${s.get(ev.id)?.def.label || ev.type} complete`, 'good'); continue; }
        if (ev.k === 'spent') { if (ev.team === this.team && !fast && this.floats.length < 24) this.floats.push({x: ev.x, z: ev.z, t: this.time, col: '#ffd75e', text: `-${ev.e.toLocaleString('en-US')} energy`}); continue; } // a big gun has fired
        if (ev.k === 'gain') { if (ev.team === this.team && !fast && this.floats.length < 24) this.floats.push({x: ev.x, z: ev.z, t: this.time, text: `+${Math.round(ev.m)} metal`}); continue; }
        if (ev.k === 'ambush') { const r = this.rs.get(ev.id); if (r) r.amb = this.time; continue; }
        if (ev.k === 'upgraded') { const e = s.get(ev.id); if (e && !fast && near(e) && seen(e.x, e.z)) { fx.setSide?.(e.f); fx.shockwave?.(new V3(e.x, e.y + 1, e.z), Math.min(2.4, e.def.size / 14), {}); fx.sparks?.(new V3(e.x, e.y + e.def.size * .35, e.z), 16); } continue; }
        if (ev.k === 'land') { if (!fast && near(ev) && seen(ev.x, ev.z)) { const sz = Math.min(2.2, (s.get(ev.id)?.def.size || 12) / 16); if (s.ground(ev.x, ev.z) < -1 && ev.y < .6) fx.splash?.(new V3(ev.x, 0, ev.z), sz * .7); else if (ev.y - s.surf(ev.x, ev.z) < 1) fx.dust?.(new V3(ev.x, ev.y, ev.z), sz * .6); } continue; }
        if (ev.k === 'power') { const e = s.get(ev.id); if (e && ev.on && !fast && near(e) && seen(e.x, e.z)) { fx.setSide?.(e.f); fx.sparks?.(new V3(e.x, e.y + e.def.size * .4, e.z), 8); } continue; }
        if (ev.k === 'clear') { this.worldLoad.veg?.clear(ev.x, ev.z, ev.w, ev.d); continue; }
        if (ev.k === 'scan') { if (ev.team === this.team) { this.pings.push({x: ev.x, z: ev.z, t: this.time}); this.snd?.ui?.('ping'); } continue; }
        if (ev.k === 'alert') { if (ev.team === this.team) this.pings.push({x: ev.x, z: ev.z, t: this.time}); continue; }
        if (ev.k === 'done') { const d = s.get(ev.id)?.def; if (ev.team === this.team && d && (d.tier >= 3 || d.builder)) this.onMsg?.(`${d.label} ready`, 'good'); continue; }
        if (ev.k === 'unfeature') { const f = this.featureIdx?.get(ev.id); if (f != null) (this.worldLoad.veg || this.trees).hide(f); continue; }
        if (ev.k === 'treeburn') { const f = this.featureIdx?.get(ev.id); if (f != null) (this.worldLoad.veg || this.trees).burn(f); continue; }
        if (fast) continue;
        if (ev.k !== 'armed') this.queue.push([ev, ev.at ?? s.t]);
      } catch (e) { console.warn('fx event failed', ev.k, e); }
    }
  }
  // called at the end of frame(): barrels and hulls now stand where they are drawn, so shots start exactly there
  flush() {
    const L = this.queue; if (!L.length) return; this.queue = []; const focus = this.focus || new V3(), range = this.fxRange || 600, s = this.sim;
    const near = p => this.reveal || (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2 < range * range, seen = (x, z) => this.reveal || s.teams[this.team].vis[s.cell(x, z)];
    for (const [ev, at] of L) { const run = () => { try { this.play(ev, near, seen); } catch (e) { console.warn('fx event failed', ev.k, e); } }, d = at - this.clock0; if (d > 1e-4 && this.rate > 0) this.fx.after(d, run); else run(); }
  }
  play(ev, near, seen) {
    const s = this.sim, fx = this.fx;
    if (ev.k === 'shot') this.shot(ev, near, seen);
    else if (ev.k === 'super') this.superBolt(ev, near, seen);
    else if (ev.k === 'incoming') { if (ev.team === this.team) (this.inc ||= []).push({x: ev.x, z: ev.z, r: ev.r, T: ev.T, t1: s.t + ev.T, shot: ev.shot}); }
    else if (ev.k === 'shellcut') {
      if (this.inc) this.inc = this.inc.filter(q => q.shot !== ev.shot); const pr = this.proj.get(ev.shot), src = s.get(ev.src); if (!pr || pr.dead) return; const end = () => { if (pr.dead) return; pr.tick = () => false; this.proj.delete(ev.shot); fx.explode(pr.p.clone(), 1.6, {air: true}); };
      if (src) { fx.setSide?.(src.f); fx.aaMissile(this.muzzle(src, 0), () => pr.p, {T: ev.T, noBlast: true, scale: 1.4, onHit: end}); } else fx.after(ev.T, end);
    }
    else if (ev.k === 'absorb') { if (this.inc) this.inc = this.inc.filter(q => q.shot !== ev.shot);
      const pr = this.proj.get(ev.shot); if (pr) { pr.tick = () => false; this.proj.delete(ev.shot); }
      const e = s.get(ev.id); if (e && near(ev)) fx.shieldHit?.(new V3(ev.x, ev.y, ev.z), new V3(e.x, e.y, e.z), e.def.shield.radius, {col: e.f === 'v' ? 0xff7a2e : 0x7fe6ff, sc: 1.4});
    } else if (ev.k === 'shielddown') { const m = this.domes.get(ev.id); if (m) fx.shieldBreak?.(m); }
    else if (ev.k === 'shieldup') { const m = this.domes.get(ev.id); if (m) { fx.shieldRaise?.(m, 1); const r = this.rs.get(ev.id); if (r) r.domeT = this.time + 1; } }
    else if (ev.k === 'mine') { if (near(ev)) (fx.mineBlast ? fx.mineBlast(new V3(ev.x, 0, ev.z), 1.8) : fx.splash(new V3(ev.x, 0, ev.z), 2)); }
    else if (ev.k === 'liftoff') {
      fx.setSide?.(s.get(ev.src)?.f || 'a'); const src = s.get(ev.src), from = src && this.rs.get(src.id)?.st ? this.muzzle(src, 0) : new V3(ev.from.x, ev.from.y + 8, ev.from.z), to = new V3(ev.to.x, ev.to.y, ev.to.z);
      const pr = ev.doom && fx.doomsday ? fx.doomsday(from, to, ev.T, {sc: 11}) : fx.strategicStrike(from, to, {T: Math.max(3, ev.T - 1.8), sc: 5.5}); if (pr) this.strikes.set(ev.strike, pr);
    } else if (ev.k === 'intercept') {
      const src = s.get(ev.src), pr = this.strikes.get(ev.strike); if (src && pr) { fx.setSide?.(src.f); const from = this.muzzle(src, 0); fx.interceptor ? fx.interceptor(from, pr, {T: ev.T, kill: false, sc: 1.3}) : fx.aaMissile(from, pr, {T: ev.T}); }
    } else if (ev.k === 'nukehit') { this.strikes.delete(ev.strike);
    } else if (ev.k === 'shotdown') { const pr = this.strikes.get(ev.strike); if (pr) { pr.kill ? pr.kill() : (pr.tick = () => false); this.strikes.delete(ev.strike); } }
    else if (ev.k === 'die') {
      if (ev.silent || !near(ev) || !seen(ev.x, ev.z)) return;
      const p = new V3(ev.x, ev.y, ev.z), sc = Math.min(5, Math.max(.6, ev.size / 8)); if (ev.built < .3) { fx.explode(p.setY(p.y + 1), Math.min(1, sc)); return; }
      if (ev.fall ? s.ground(ev.fall.x, ev.fall.z) < -3 : ev.domain !== 'air' && s.ground(ev.x, ev.z) < -3) this.sink(ev, sc);
      if (ev.domain === 'air') { fx.explode(p, sc * (ev.fall ? .7 : 1), {air: true});
        if (ev.fall) { const l = ev.fall, q = {type: ev.type, f: ev.f, team: ev.team, yaw: ev.yaw, spin: (ev.id % 2 ? 1 : -1) * (1.2 + ev.id % 3 * .5), t0: ev.at, T: l.T, a: {x: ev.x, y: ev.y, z: ev.z}, b: l, x: ev.x, y: ev.y, z: ev.z}; (this.falls ||= []).push(q); fx.burn?.(q, l.T, sc * .5);
          fx.after(Math.max(0, l.T - .05), () => { const g = new V3(l.x, l.y + .5, l.z); if (this.sim.ground(l.x, l.z) < 0) fx.splash(g, sc); else { fx.explode(g, sc * .8); fx.dust?.(g, sc * .8); } }); } }
      else if (ev.domain === 'sub') { fx.uwBlast ? fx.uwBlast(p, sc * 1.5) : fx.splash(p, sc); }
      else if (ev.domain === 'sea') { fx.explode(p.setY(1.5), sc); fx.splash(p, sc, false); }
      else if (s.get(ev.id) == null && ev.domain && ev.domain.includes('building') && fx.buildingDestroy) fx.buildingDestroy(p, ev.size);
      else if (ev.size > 10 && fx.unitWreck) fx.unitWreck(p, sc * .8, {dur: 8}); else fx.explode(p.setY(p.y + 1), sc);
    } else if (ev.k === 'bigboom') { if (near(ev)) { const p = new V3(ev.x, ev.y + 2, ev.z); fx.areaBlast(p, ev.aoe * .8, Math.min(8, ev.aoe / 18)); } }
  }
  // the commander's super attack: a white-hot ball that runs along the ground and leaves a burning furrow; under water its light and steam break the surface
  superBolt(ev, near, seen) {
    if (!near(ev) || !(ev.team === this.team || seen(ev.x, ev.z) || seen(ev.x + ev.dx * ev.R * .5, ev.z + ev.dz * ev.R * .5))) return; const s = this.sim, fx = this.fx, e = s.get(ev.id), f = e?.f || 'a', T = ev.R / ev.v, k = .7 + ev.tier * .45, c = f === 'v' ? [0xfff0c8, 0xff8a28, 0xff4a10] : [0xf2fcff, 0x6cc8ff, 0x2a7cff], at = d => { const x = ev.x + ev.dx * d, z = ev.z + ev.dz * d, g = s.ground(x, z); return new V3(x, Math.max(g, g < -2 ? .2 : g) + 1.6 * k, z); };
    fx.setSide?.(f); const m = e ? this.muzzle(e, e.def.superI) : at(4); fx.flash(m, 3 * k, 9 * k, 1, .22, c[0], 9); fx.light(m, 60 * k, c[1], 90, .5); fx.addShake(m, .5 * k); fx.snd?.plasma?.({p: m}); fx.snd?.rail?.({p: m}); let last = 0, lit = 0;
    fx.emit(T, q => { const d = Math.min(ev.R, q * ev.R), p = at(Math.max(3, d)); for (let i = 0; i < 6; i++) { const b = at(Math.max(2, d - i * 3.2 * k)), z = 1 - i / 7; fx.glow(b.x, b.y, b.z, 9 * k * z, i ? c[2] : c[1], .75 * z); } fx.glow(p.x, p.y, p.z, 6.5 * k, c[0], 1); fx.glow(p.x, p.y + .5, p.z, 17 * k, c[1], .35);
      while (last < d) { last += 5; const g = at(last), wet = s.ground(g.x, g.z) < -1; if (wet) { if (last % 10 === 0) fx.splash(g.clone().setY(0), .7 * k, false); } else { g.y = s.ground(g.x, g.z); fx.scorch(g, .9 * k, 14, 1); fx.sparks(g, 5, null, {speed: 16}); if (last % 15 === 0) fx.explode(g.clone().setY(g.y + 1), .55 * k); } }
      if (d - lit > 18) { lit = d; fx.light(p, 34 * k, c[1], 60, .3); } });
    fx.after(T, () => { const p = at(ev.R); s.ground(p.x, p.z) < -1 ? fx.splash(p.setY(0), 1.6 * k) : fx.explode(p, 1.1 * k); });
  }
  // a ship, submarine, floating building or aircraft that came down at sea starts to sink
  sink(ev, sc) {
    const s = this.sim, l = ev.fall, x = l ? l.x : ev.x, z = l ? l.z : ev.z, y = l ? 0 : Math.min(ev.y, .5), p = this.bank.proto(ev.type, ev.f), h = k => { const q = Math.sin(ev.id * 12.9898 + k * 78.233) * 43758.5453; return q - Math.floor(q); }, r = Math.max(2, ev.size * .3);
    const yaw = ev.yaw || 0, go = (h(1) - .3) * r * 1.4, dx = Math.sin(yaw) * go, dz = Math.cos(yaw) * go, X = x + dx, Z = z + dz, g = (a, b) => s.ground(a, b), low = Math.max(-r * 2, p.box.min.y * p.s), high = Math.max(2, p.box.max.y * p.s), sn = Math.sin(yaw), cs = Math.cos(yaw);
    const F = g(X + sn * r, Z + cs * r), B = g(X - sn * r, Z - cs * r), Rr = g(X + cs * r, Z - sn * r), L = g(X - cs * r, Z + sn * r), bed = Math.min(y, Math.max(g(X, Z), (F + B) / 2, (Rr + L) / 2) - low * .8 - .3), T = Math.min(16, Math.max(3.5, 2.5 + (y - bed) / 2.6 + sc * .5));
    const q = {id: ev.id, type: ev.type, f: ev.f, team: ev.team, yaw, x, z, y, dx, dz, bed, high, T, t0: ev.at + (l ? l.T : 0), turn: (h(2) - .5) * .5, pitch: (h(3) < .5 ? -1 : 1) * (.25 + .35 * h(4)), roll: (h(5) < .5 ? -1 : 1) * (.45 + .5 * h(6)), lie: [-Math.atan2(F - B, 2 * r), Math.atan2(Rr - L, 2 * r)], px: x, py: y, pz: z}, sinks = this.sinks ||= [];
    sinks.push(q); if (sinks.length > 70) sinks.shift(); const fx = this.fx; // air and oil come up while it goes down
    fx.emit?.(T + 3 + (l ? l.T : 0), (k, dt) => { const t = s.t - q.t0; if (t < 0 || !fx.pf) return; const f = Math.max(.15, 1 - t / (T + 3)); for (let i = 0, n = fx.chance((5 + 5 * sc) * f, dt); i < n; i++) { const a = Math.random() * 6.283, d = Math.random() * r * 1.1; fx.pf(q.px + Math.cos(a) * d, .25, q.pz + Math.sin(a) * d, Math.cos(a), .5 + Math.random(), Math.sin(a), 1 + Math.random(), .3 * sc, (.8 + Math.random() * .6) * sc, 0xffffff, 0xd6ecf2, 1.5, 0, .8, .55); } });
  }
  sound(name, p, gap = .05) {
    const t = this.time; if (t - (this.lastSnd[name] || -9) < gap) return false; this.lastSnd[name] = t;
    const sn = this.fx.snd; if (typeof sn[name] === 'function') try { sn[name]({p}); } catch (e) { /* sound is optional */ }
    return true;
  }
  // start direction of a guided missile: along its launcher; from a fixed cell or an underwater tube it goes up first
  launchDir(u, ev, to) {
    if (!u) return null; const d = this.muzzleDir(u, ev.wi, to), m = this.lastM; if (!d || !m) return null; const sh = tmpV.set(to.x - ev.from.x, 0, to.z - ev.from.z).normalize();
    if (!m.tur && !u.def.air && d.dot(sh) < .75) d.set(sh.x * .25, 1, sh.z * .25); else if (u.layer === 'sub') d.set(sh.x * .5, 1, sh.z * .5); else if (d.dot(sh) < 0 && !u.def.air) d.addScaledVector(sh, .6 - d.dot(sh));
    d.y += u.def.air ? 0 : .12; return d.normalize();
  }
  shot(ev, near, seen) {
    const s = this.sim, fx = this.fx, src = s.get(ev.src), srcSeen = src && this.vis(src) === 2; if (!near(ev.to) && !(src && near(src)) && !(ev.T > 6 && this.passes(ev, near))) return;
    if (!seen(ev.to.x, ev.to.z) && !srcSeen) return;
    const to = new V3(ev.to.x, ev.to.y, ev.to.z), ty = ev.type, T = ev.T, vex = src?.f === 'v', big = ev.dmg >= 700;
    const sc = Math.min(4, Math.max(.6, (ev.aoe || 4) / 9 + ev.dmg / 600)), last = to.clone();
    // live target position for homing shots; when the target dies they fly on to its last place
    const tgtPos = () => { const t = s.get(ev.tgt); if (t) this.aimPoint(t, last); return last; };
    const keep = pr => { if (pr) { this.proj.set(ev.shot, pr); if (this.proj.size > 600) for (const [k, q] of this.proj) if (q.dead) this.proj.delete(k); } return pr; };
    const go = () => {
      fx.setSide?.(vex ? 'v' : 'a');
      const u = s.get(ev.src) || this.rs.get(ev.src)?.e, from = ev.arc === 'bomb' ? (u && this.bank.proto(u.type, u.f).bay ? this.marker(u, 'bay') : new V3(ev.from.x, ev.from.y, ev.from.z)) : u ? this.muzzle(u, ev.wi, to) : new V3(ev.from.x, ev.from.y, ev.from.z);
      if (u && u.layer !== 'sub' && ev.arc !== 'bomb') from.y = Math.max(from.y, s.ground(from.x, from.z) + .3);
      const dir = to.clone().sub(from), dist = Math.max(.1, dir.length()), spd = dist / Math.max(.05, T); dir.normalize();
      if (ty === 'mg') { fx.muzzle(from, dir, .35, {noDust: true}); keep(fx.bullet(from, to, Math.max(60, spd), {metal: !!ev.tgt, track: ev.tgt ? tgtPos : null})); fx.snd.shot({p: from}); }
      else if (/flak/.test(ty)) { fx.muzzle(from, dir, .8, {noDust: true}); const off = new V3((Math.random() - .5) * 6, (Math.random() - .5) * 4, (Math.random() - .5) * 6), b = to.clone().add(off); keep(fx.bullet(from, b, from.distanceTo(b) / Math.max(.05, T), {...(fx.setSide ? {} : {col: 0xffb050}), w: .13, len: 5, track: ev.tgt ? () => tmpV2.copy(tgtPos()).add(off) : null, onHit: p => fx.flak(p, {side: vex ? 'v' : 'a'})})); this.sound('flakGun', from, .12); }
      else if (/beam|laser/.test(ty)) { const heavy = ev.dmg > 350, a = () => { const q = s.get(ev.src); return q ? this.muzzle(q, ev.wi, to, true, from) : from; }; fx.laser(a, ev.tgt && !ev.cut ? tgtPos : to, {dur: heavy ? .7 : .28, ...(fx.setSide ? {} : {col: vex ? 0xff7a2e : 0x66e8ff}), w: heavy ? Math.min(.8, .3 + ev.dmg / 9000) : .13}); }
      else if (/rail/.test(ty)) { if (ev.arc === 'flat' && fx.railArtillery) keep(fx.railArtillery(from, to, {T, sc: 1.6, ...(fx.setSide ? {} : {col: vex ? 0xff9a4a : 0x7fdcff})})); else if (src?.type === 'sniper_bot' && fx.setSide && fx.sniper) fx.sniper(from, to); else fx.rail(from, to, {charge: 0, sc: .9, ...(fx.setSide ? {} : {col: vex ? 0xff9a4a : 0x7fdcff})}); }
      else if (/torp/.test(ty)) { const sw = () => { const p = tgtPos(); return t0 ? tmpV2.set(p.x, Math.min(p.y, -.9), p.z) : p; }, t0 = s.get(ev.tgt)?.layer !== 'sub'; keep(fx.torpedo(from, ev.tgt ? sw : to, {T, sc: Math.min(3.5, 1.4 + ev.dmg / 700)})); }
      else if (/depth/.test(ty)) fx.depthCharge(from, to, {T: Math.max(.6, T - 1.3), ...(ev.g && ev.g !== 25 && {g: ev.g * (T / Math.max(.6, T - 1.3)) ** 2}), depth: Math.max(2, -to.y), sc: Math.min(2.6, 1.4 + ev.dmg / 400)});
      else if (/bomb/.test(ty)) keep(fx.bomb(from, new V3(ev.vel.x, 0, ev.vel.z), Math.min(3, .7 + sc * .55), {to, T}));
      else if (/missile/.test(ty) || ev.home) keep(fx.aaMissile(from, tgtPos, {T, dir: this.launchDir(u, ev, to), noBlast: !ev.air, sc: ev.air ? Math.min(2, Math.max(.6, sc * .7)) : .05, scale: Math.min(1.8, .8 + ev.dmg / 1800), onHit: ev.air ? undefined : () => { const p = tgtPos().clone(); if (p.y < -1) fx.uwBlast(p, sc); else fx.areaBlast(p, ev.aoe, sc); }}));
      else if (/plasma/.test(ty)) keep(fx.plasma(from, to, {arc: ev.arc === 'lob', g: ev.g, speed: spd, sc: Math.min(3.6, sc * .95), ...(fx.setSide ? {} : {col: vex ? 'orange' : 'blue'}), ...(ev.aoe >= 14 ? {ring: ev.aoe} : {})}));
      else if (/rocket/.test(ty)) keep(fx.missile(from, to, T, Math.min(2, sc * .8), {g: ev.g}));
      else if (ev.arc === 'lob') { if (ev.dmg >= 6000 && fx.continentalCannon) keep(fx.continentalCannon(from, to, {T, h: Math.max(30, ev.g * T * T / 8), sc: Math.min(9, ev.aoe / 11), aoe: ev.aoe})); else keep(fx.howitzer(from, to, {T, g: ev.g, sc, big: ev.dmg >= 900 ? Math.min(3, 1.1 + ev.dmg / 2200) : 0, ...(src?.type === 'mortar_battery' ? {body: 'mortar'} : {}), muzzle: Math.min(4, 1.2 + ev.dmg / 900), onHit: p => fx.areaBlast(p, ev.aoe, sc + .4)})); }
      else { fx.muzzle(from, dir, Math.min(big ? 2.4 : 1.4, .5 + ev.dmg / 300)); keep(fx.shell(from, to, Math.min(2.6, sc * .95), {speed: spd, onHit: ev.aoe >= 8 ? p => fx.areaBlast(p, ev.aoe, sc * .95) : undefined})); fx.snd.cannon({p: from}); }
    };
    const run = () => { fx.snd.source?.({f: src?.f, id: src?.type, type: ty, dmg: ev.dmg}); try { go(); } finally { fx.snd.source?.(null); } };
    if (ev.delay > 0) fx.after(ev.delay, run); else run();
    const t = s.get(ev.tgt); if (t) t.lastHitR = this.time;
  }
  // does a long shot fly over the part of the map in view
  passes(ev, near) { for (let i = 1; i < 12; i++) { const k = i / 12; if (near({x: ev.from.x + (ev.to.x - ev.from.x) * k, z: ev.from.z + (ev.to.z - ev.from.z) * k})) return true; } return false; }
  // where big enemy shells will land among our own things: blast circle, a circle that closes in as time runs out, the seconds left
  // our own missiles show their target until they lift off; a Doomsday missile of somebody else until it lands, so that people can run
  showStrike(q) { return q.up ? q.doom && !this.reveal && !this.sim.ally(q.team, this.team) : q.doom || q.team === this.team || this.reveal; }
  landing(x, z, r, left) { this.ring(x, z, r, 'rgba(255,120,95,.6)', null, 1.3); this.label(x, z, `${Math.max(0, Math.ceil(left))} s`, '#ffb3a3'); } // one thin line and the seconds, nothing that blinks
  incoming() {
    if (!this.inc?.length) return; const s = this.sim; this.inc = this.inc.filter(q => q.t1 > s.t); for (const q of this.inc.slice(-24)) this.landing(q.x, q.z, q.r, q.t1 - s.t);
  }
  // ---------- rings and labels on the ground (2D overlay) ----------
  ring(x, z, R, colr, dash = null, wd = 1.6) {
    const c = this.ctx, w = this.overlay.width, h = this.overlay.height, s = this.sim, n = Math.round(Math.min(240, Math.max(72, R / 10))), dpr = w / Math.max(1, this.overlay.clientWidth); if (!(R > 0) || R > s.w.size * 1.4) return;
    c.strokeStyle = colr; c.lineWidth = wd * dpr; c.setLineDash(dash ? dash.map(q => q * dpr) : []); c.beginPath(); let pen = false;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R; tmpV.set(px, s.surf(px, pz) + 1, pz).project(this.camera); if (tmpV.z > 1) { pen = false; continue; } const X = (tmpV.x * .5 + .5) * w, Y = (-tmpV.y * .5 + .5) * h; pen ? c.lineTo(X, Y) : c.moveTo(X, Y); pen = true; }
    c.stroke(); c.setLineDash([]);
  }
  outline(q, fill, line, dpr) { const c = this.ctx, w = this.overlay.width, h = this.overlay.height; c.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = q.x + a * q.w / 2, z = q.z + b * q.d / 2; tmpV.set(x, this.sim.surf(x, z) + .4, z).project(this.camera); if (tmpV.z >= 1) return; c.lineTo((tmpV.x * .5 + .5) * w, (-tmpV.y * .5 + .5) * h); } c.closePath(); c.fillStyle = fill; c.strokeStyle = line; c.lineWidth = 1.5 * dpr; c.fill(); c.stroke(); }
  label(x, z, text, colr = '#fff', dy = 0) { const c = this.ctx, w = this.overlay.width, h = this.overlay.height, dpr = w / Math.max(1, this.overlay.clientWidth); tmpV.set(x, this.sim.surf(x, z) + 1, z).project(this.camera); if (tmpV.z > 1) return; const X = (tmpV.x * .5 + .5) * w, Y = (-tmpV.y * .5 + .5) * h + dy * dpr; c.font = `600 ${12 * dpr}px Saira,system-ui,sans-serif`; c.textAlign = 'center'; c.lineWidth = 3 * dpr; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(text, X, Y); c.fillStyle = colr; c.fillText(text, X, Y); c.textAlign = 'left'; }
  // every reach of a thing: [metres, colour, name, dash]
  reach(d, mul = 1) {
    const L0 = d.weapons.filter(w => !w.strategic && w.trigger !== 'proximity'), mx = l => l.reduce((a, w) => Math.max(a, w.range), 0), g = mx(L0.filter(w => w.ground)), a = mx(L0.filter(w => w.air)), t = mx(L0.filter(w => !w.ground && !w.air && (w.sea || w.sub))), mn = L0.reduce((q, w) => Math.max(q, w.minRange || 0), 0), ic = d.weapons.find(w => w.interceptor);
    const L = [[g * mul, '#ff6a5a', mul > 1 ? 'steady range' : 'range'], [a * mul, '#ffd24a', 'anti-air'], [t * mul, '#5aa8ff', L0.some(w => w.torp) ? 'torpedo' : 'against submarines'], [mn, '#ff6a5a88', 'minimum', [4, 5]], [d.radar, '#6fe08a', 'radar', [10, 6]], [d.sonar, '#5ad0ff', 'sonar', [10, 6]], [d.jam, '#c58cff', 'jamming', [3, 4]], [d.shield?.radius || 0, '#8fe6ff', 'shield'], [ic ? ic.range : 0, '#9fe6ff', 'missile defence']];
    return L.filter(([R]) => R > 0 && R < 50000);
  }
  rangesOf(d, x, z, names, mul = 1, faint = false) {
    const cy = this.camYaw ?? 0; let k = 0;
    for (const [R, c, nme, dash] of this.reach(d, mul)) { this.ring(x, z, R, faint ? c.slice(0, 7) + '42' : c, dash, faint ? 1 : 1.6); if (names) { const q = cy + (k++ % 3 - 1) * .5; this.label(x + Math.sin(q) * R, z + Math.cos(q) * R, `${nme} ${Math.round(R)}`, c); } }
  }
}
