// Upgrade in place, made visible: a glowing work line climbs from the ground; below it stands the new tier, above it what is left of the old one.
import * as THREE from 'three';
import {P, toon, glow} from './lib.js';
import {paint, rowOf} from './play_paint.js';

function mold(p, plane, colorMul, team = -1) {
  const g = new THREE.Group(), mats = new Map();
  for (const pt of p.parts) {
    if (pt.ol) continue; let m = mats.get(pt.mat);
    if (!m) { m = pt.mat.clone(); m.clippingPlanes = [plane]; m.clipShadows = true; m.side = THREE.DoubleSide; if (colorMul !== 1 && m.color) m.color.multiplyScalar(colorMul); if (m.paintRow) m.paintRow.value = rowOf(team, p.f); mats.set(pt.mat, m); }
    const o = new THREE.Mesh(pt.geo, m); if (pt.node >= 0) o.applyMatrix4(p.rest[pt.node]); o.castShadow = !m.transparent; o.receiveShadow = true; g.add(o);
  }
  g.userData.mats = [...mats.values()]; return g;
}
// A glowing square frame of four bars plus a light curtain below it. Unit size; scaled every frame, so it stays visible from far away.
const BAR = new THREE.BoxGeometry(1, 1, 1), WALL = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, true).rotateY(Math.PI / 4).translate(0, -.5, 0);
class WorkFrame {
  constructor(col, curtain = .2) {
    this.g = new THREE.Group(); this.m = new THREE.MeshBasicMaterial({color: col, toneMapped: false, transparent: true, opacity: .95, depthWrite: false});
    this.c = new THREE.MeshBasicMaterial({color: col, toneMapped: false, transparent: true, opacity: curtain, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending}); this.k = curtain;
    this.bars = [0, 1, 2, 3].map(() => new THREE.Mesh(BAR, this.m)); this.wall = new THREE.Mesh(WALL, this.c); this.g.add(...this.bars, this.wall);
  }
  // w, d: size on the ground, th: bar thickness, drop: height of the curtain below the line
  set(w, d, th, drop, a = 1) {
    const [n, s, e, o] = this.bars; n.position.set(0, 0, d / 2); s.position.set(0, 0, -d / 2); n.scale.set(w + th, th, th); s.scale.copy(n.scale); e.position.set(w / 2, 0, 0); o.position.set(-w / 2, 0, 0); e.scale.set(th, th, d + th); o.scale.copy(e.scale);
    this.wall.visible = drop > .05; this.wall.scale.set(w, Math.max(.05, drop), d); this.m.opacity = .95 * a; this.c.opacity = this.k * a;
  }
  dispose() { this.m.dispose(); this.c.dispose(); }
}
// Small construction drones that fly around the work line; their beams are drawn by play_render.js (support).
const droneGeo = {};
function drone(f) {
  const g = new THREE.Group();
  if (f === 'v') { // swept dart with an amber eye
    const D = droneGeo.v ||= {hull: new THREE.ConeGeometry(.42, 1.9, 6).rotateX(Math.PI / 2).scale(1, .55, 1), wing: fin([[0, .5], [1.35, -.7], [1.2, -1], [0, -.55]], .1), eye: new THREE.SphereGeometry(.2, 10, 8)};
    P(g, D.hull, toon(0xc63c3c)); P(g, D.wing, toon(0x34343c), .15, .05); P(g, D.wing, toon(0x34343c), -.15, .05, 0, 0, 0, Math.PI); P(g, D.eye, glow(0xffa04a), 0, -.18, .55);
  } else { // round pod between two ducted rotors
    const D = droneGeo.a ||= {hull: new THREE.SphereGeometry(.55, 14, 10).scale(1, .7, 1.2), duct: new THREE.TorusGeometry(.5, .11, 8, 18).rotateX(Math.PI / 2), arm: new THREE.CylinderGeometry(.08, .08, 1.8, 8).rotateZ(Math.PI / 2), eye: new THREE.SphereGeometry(.22, 10, 8)};
    P(g, D.arm, toon(0x2c3340), 0, .1); P(g, D.hull, toon(0x4f7fc4)); for (const x of [-1.15, 1.15]) P(g, D.duct, toon(0xd8dee6), x, .12); P(g, D.eye, glow(0x7fe6ff), 0, -.22, .5);
  }
  return g;
}
function fin(pts, h) { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); return new THREE.ExtrudeGeometry(s, {depth: h, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 1}).rotateX(-Math.PI / 2); }

export class UpgradeShow {
  constructor(scene, bank) { this.scene = scene; this.bank = bank; this.live = new Map(); this.fin = []; }
  // called every frame for each visible entity that is upgrading; pos = ground position of the entity,
  // o: {fp: [w, d] in world directions (buildings), dist: camera distance, dt, busy: work is going on}
  show(e, pos, q, time, o = {}) {
    let u = this.live.get(e.id); const id = e.upgrade.to, bld = e.def.kind === 'building';
    if (u && u.id !== id) { this.drop(e.id); u = null; }
    if (!u) {
      const a = this.bank.proto(e.type, e.f), b = this.bank.proto(id, e.f), up = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), dn = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), col = e.f === 'v' ? 0xffa04a : 0x8ff0ff;
      u = {id, a, b, up, dn, col, neu: mold(b, up, 1, e.team), old: mold(a, dn, .8, e.team), g: new THREE.Group(), fr: new WorkFrame(col), drones: [], spin: e.id * 1.7, y: null};
      const n = e.def.commander || b.r > 9 ? 4 : 3; for (let i = 0; i < n; i++) { const d = drone(e.f); u.drones.push(d); u.g.add(d); }
      u.g.add(u.neu, u.old, u.fr.g); this.scene.add(u.g); this.live.set(e.id, u);
    }
    const fa = e.fit || 1, fb = e.upgrade.fit || 1, ox = e.upgrade.ox || 0, oz = e.upgrade.oz || 0, ha = u.a.h * fa, hb = u.b.h * fb, H = Math.max(ha, hb) + 1, cut = pos.y - .5 + (H + .5) * Math.min(1, e.upgrade.p), dt = o.dt || .016; u.seen = true; u.g.visible = true; u.cut = cut; u.time = time;
    u.up.constant = cut; u.dn.constant = -cut;
    u.neu.position.set(pos.x, pos.y + u.b.yOff * fb, pos.z); u.neu.quaternion.copy(q); u.neu.scale.setScalar(u.b.s * fb);
    u.old.position.set(pos.x - ox, pos.y + u.a.yOff * fa, pos.z - oz); u.old.quaternion.copy(q); u.old.scale.setScalar(u.a.s * fa);
    u.old.visible = cut < pos.y + ha + .5;
    const w = (bld && o.fp ? o.fp[0] : u.b.r * 1.8) + 1, d = (bld && o.fp ? o.fp[1] : u.b.r * 1.8) + 1, th = Math.max(.3, (o.dist || 100) * .0032); u.w = w; u.d = d; u.pos = pos.clone();
    u.fr.g.position.set(pos.x, cut, pos.z); u.fr.set(w, d, th, Math.min(cut - pos.y, 2 + H * .22), o.busy ? .8 + .2 * Math.sin(time * 7) : .45);
    // drones: circle just above the line while working, wait higher up when the work has stopped
    u.spin += dt * (o.busy ? .75 : .2); const ty = cut + (o.busy ? 2.6 : 6); u.y = u.y == null ? ty : u.y + (ty - u.y) * Math.min(1, dt * 3); const ds = Math.min(2.2, Math.max(.9, u.b.r * .11)) * Math.max(1, Math.min(1.8, (o.dist || 100) / 170));
    u.drones.forEach((g, i) => { const a = u.spin + i / u.drones.length * Math.PI * 2, x = Math.sin(a) * (w * .62 + 2), z = Math.cos(a) * (d * .62 + 2); g.position.set(pos.x + x, u.y + Math.sin(time * 2.3 + i * 2) * .5, pos.z + z); g.rotation.set(.25, Math.atan2(-x, -z), 0); g.scale.setScalar(ds); });
  }
  // beam start under drone i
  emitter(id, i, out) { const u = this.live.get(id); if (!u) return out; const g = u.drones[i % u.drones.length]; return out.copy(g.position).setY(g.position.y - .3 * g.scale.x); }
  // hide what was not shown this frame, drop what no longer upgrades; a finished one leaves a short flash of light behind
  end(sim, time = 0) {
    for (const [id, u] of this.live) { const e = sim.get(id); if (!e?.upgrade) { if (e && e.type === u.id && u.g.visible && u.pos) { const fr = new WorkFrame(u.col, .5); this.scene.add(fr.g); this.fin.push({fr, t: time, w: u.w, d: u.d, x: u.pos.x, y: u.pos.y, z: u.pos.z, h: u.b.h * (e.fit || 1), k: e.def.factory || e.def.kind === 'unit' ? 1 : .3}); } this.drop(id); } else if (!u.seen) u.g.visible = false; u.seen = false; }
    this.fin = this.fin.filter(q => { const k = (time - q.t) / .9; if (k >= 1 || k < 0) { this.scene.remove(q.fr.g); q.fr.dispose(); return false; } const s = 1 + .35 * k * (2 - k), h = q.h * (1 + .5 * k); q.fr.g.position.set(q.x, q.y + h, q.z); q.fr.set(q.w * s, q.d * s, .5 * (1 - k) + .1, h, (1 - k) * (1 - k) * q.k); return true; });
  }
  drop(id) { const u = this.live.get(id); if (!u) return; this.scene.remove(u.g); for (const m of [...u.neu.userData.mats, ...u.old.userData.mats, u.fr]) m.dispose(); this.live.delete(id); }
  dispose() { for (const id of [...this.live.keys()]) this.drop(id); for (const q of this.fin) { this.scene.remove(q.fr.g); q.fr.dispose(); } this.fin = []; }
}

// New construction: a see-through blueprint of the finished thing, with the real one rising inside it along a bright work line.
export class BuildShow {
  constructor(scene, bank, max = 14) { this.scene = scene; this.bank = bank; this.max = max; this.live = new Map(); }
  // false when there is no room for another one (the caller then draws the simple version)
  show(e, pos, q, time, o = {}) {
    let u = this.live.get(e.id);
    if (!u) {
      if (this.live.size >= this.max) return false;
      const b = this.bank.proto(e.type, e.f), up = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), dn = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), col = e.f === 'v' ? 0xffa04a : 0x8ff0ff, g = new THREE.Group();
      const tc = paint.bright(e.team), ghost = new THREE.MeshBasicMaterial({color: tc, transparent: true, opacity: .1, depthWrite: false, toneMapped: false, clippingPlanes: [dn]}), wire = new THREE.LineBasicMaterial({color: tc, transparent: true, opacity: .5, depthWrite: false, toneMapped: false, clippingPlanes: [dn]});
      const neu = mold(b, up, 1, e.team), old = new THREE.Group(), own = [ghost, wire];
      for (const pt of b.parts) {
        if (pt.ol) continue; const o = new THREE.Mesh(pt.geo, ghost); if (pt.node >= 0) o.applyMatrix4(b.rest[pt.node]); old.add(o);
        let eg = pt.geo.userData.edges; if (!eg && (pt.geo.index ? pt.geo.index.count : pt.geo.attributes.position.count) < 90000) eg = pt.geo.userData.edges = new THREE.EdgesGeometry(pt.geo, 38); // kept with the shared model
        if (eg) { const l = new THREE.LineSegments(eg, wire); l.matrix.copy(o.matrix); l.matrix.decompose(l.position, l.quaternion, l.scale); old.add(l); }
      }
      const w = (e.def.kind === 'building' ? Math.max(e.def.size || 4, 3) * .5 : b.r * .8), fr = new WorkFrame(col, .1);
      g.add(neu, old, fr.g); own.push(fr); this.scene.add(g); u = {b, up, dn, neu, old, fr, w, wire, g, own}; this.live.set(e.id, u);
    }
    const b = u.b, bs = b.s * (e.fit || 1), yo = b.yOff * (e.fit || 1), y0 = pos.y + yo + b.box.min.y * bs, y1 = pos.y + yo + b.box.max.y * bs, lo = e.def.kind === 'building' ? Math.max(y0, pos.y - .6) : y0, cut = lo + (y1 - lo + .1) * Math.min(1, e.built); u.seen = true; u.g.visible = true; u.cut = cut;
    u.up.constant = cut; u.dn.constant = -cut;
    for (const m of [u.neu, u.old]) { m.position.set(pos.x, pos.y + yo, pos.z); m.quaternion.copy(q); m.scale.setScalar(bs); }
    const fw = o.fp ? o.fp[0] : u.w * 2, fd = o.fp ? o.fp[1] : u.w * 2; u.fr.g.position.set(pos.x, cut, pos.z); u.fr.set(fw, fd, Math.max(.16, (o.dist || 100) * .0018), Math.min(1.6, Math.max(0, cut - pos.y)), o.busy === false ? .5 : .8 + .2 * Math.sin(time * 7)); u.wire.opacity = .36 + .1 * Math.sin(time * 3); return true;
  }
  end(sim) { for (const [id, u] of this.live) { const e = sim.get(id); if (!e || e.built >= 1) this.drop(id); else if (!u.seen) u.g.visible = false; u.seen = false; } }
  drop(id) { const u = this.live.get(id); if (!u) return; this.scene.remove(u.g); for (const m of [...u.neu.userData.mats, ...u.own]) m.dispose(); this.live.delete(id); }
  dispose() { for (const id of [...this.live.keys()]) this.drop(id); }
}
