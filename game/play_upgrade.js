// Upgrade in place, made visible: a glowing work line climbs from the ground; below it stands the new tier, above it what is left of the old one.
import * as THREE from 'three';

function mold(p, plane, colorMul) {
  const g = new THREE.Group(), mats = new Map();
  for (const pt of p.parts) {
    if (pt.ol) continue; let m = mats.get(pt.mat);
    if (!m) { m = pt.mat.clone(); m.clippingPlanes = [plane]; m.clipShadows = true; m.side = THREE.DoubleSide; if (colorMul !== 1 && m.color) m.color.multiplyScalar(colorMul); mats.set(pt.mat, m); }
    const o = new THREE.Mesh(pt.geo, m); if (pt.node >= 0) o.applyMatrix4(p.rest[pt.node]); o.castShadow = !m.transparent; o.receiveShadow = true; g.add(o);
  }
  g.userData.mats = [...mats.values()]; return g;
}
export class UpgradeShow {
  constructor(scene, bank) { this.scene = scene; this.bank = bank; this.live = new Map(); }
  // called every frame for each visible entity that is upgrading; pos = ground position of the entity
  show(e, pos, q, time) {
    let u = this.live.get(e.id); const id = e.upgrade.to;
    if (u && u.id !== id) { this.drop(e.id); u = null; }
    if (!u) {
      const a = this.bank.proto(e.type, e.f), b = this.bank.proto(id, e.f), up = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), dn = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), col = e.f === 'v' ? 0xffa04a : 0x8ff0ff;
      u = {id, a, b, up, dn, neu: mold(b, up, 1), old: mold(a, dn, .8), g: new THREE.Group()};
      const w = b.r * (e.def.kind === 'building' ? 1.12 : .9), line = new THREE.MeshBasicMaterial({color: col, toneMapped: false, transparent: true, opacity: .95, side: THREE.DoubleSide, depthWrite: false}), veil = new THREE.MeshBasicMaterial({color: col, toneMapped: false, transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false});
      u.ring = new THREE.Group(); const sq = new THREE.RingGeometry(w * 1.36, w * 1.42, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), pl = new THREE.PlaneGeometry(w * 1.96, w * 1.96).rotateX(-Math.PI / 2);
      u.ring.add(new THREE.Mesh(sq, line), new THREE.Mesh(pl, veil)); u.g.add(u.neu, u.old, u.ring); u.own = [sq, pl, line, veil]; this.scene.add(u.g); this.live.set(e.id, u);
    }
    const H = Math.max(u.a.h, u.b.h) + 1, cut = pos.y - .5 + (H + .5) * Math.min(1, e.upgrade.p); u.seen = true; u.g.visible = true;
    u.up.constant = cut; u.dn.constant = -cut;
    for (const [m, p] of [[u.neu, u.b], [u.old, u.a]]) { m.position.set(pos.x, pos.y + p.yOff, pos.z); m.quaternion.copy(q); m.scale.setScalar(p.s); }
    u.old.visible = cut < pos.y + u.a.h + .5; u.ring.position.set(pos.x, cut, pos.z); u.ring.quaternion.copy(q); u.own[2].opacity = .7 + .3 * Math.sin(time * 7);
  }
  // hide what was not shown this frame, drop what no longer upgrades
  end(sim) { for (const [id, u] of this.live) { if (!sim.get(id)?.upgrade) this.drop(id); else if (!u.seen) u.g.visible = false; u.seen = false; } }
  drop(id) { const u = this.live.get(id); if (!u) return; this.scene.remove(u.g); for (const m of [...u.neu.userData.mats, ...u.old.userData.mats, ...u.own]) m.dispose(); this.live.delete(id); }
  dispose() { for (const id of [...this.live.keys()]) this.drop(id); }
}

// New construction: a see-through blueprint of the finished thing, with the real one rising inside it along a bright work line.
export class BuildShow {
  constructor(scene, bank, max = 14) { this.scene = scene; this.bank = bank; this.max = max; this.live = new Map(); }
  // false when there is no room for another one (the caller then draws the simple version)
  show(e, pos, q, time) {
    let u = this.live.get(e.id);
    if (!u) {
      if (this.live.size >= this.max) return false;
      const b = this.bank.proto(e.type, e.f), up = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), dn = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), col = e.f === 'v' ? 0xffa04a : 0x8ff0ff, g = new THREE.Group();
      const ghost = new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: .1, depthWrite: false, toneMapped: false, clippingPlanes: [dn]}), wire = new THREE.LineBasicMaterial({color: col, transparent: true, opacity: .5, depthWrite: false, toneMapped: false, clippingPlanes: [dn]});
      const neu = mold(b, up, 1), old = new THREE.Group(), own = [ghost, wire];
      for (const pt of b.parts) {
        if (pt.ol) continue; const o = new THREE.Mesh(pt.geo, ghost); if (pt.node >= 0) o.applyMatrix4(b.rest[pt.node]); old.add(o);
        let eg = pt.geo.userData.edges; if (!eg && (pt.geo.index ? pt.geo.index.count : pt.geo.attributes.position.count) < 90000) eg = pt.geo.userData.edges = new THREE.EdgesGeometry(pt.geo, 38); // kept with the shared model
        if (eg) { const l = new THREE.LineSegments(eg, wire); l.matrix.copy(o.matrix); l.matrix.decompose(l.position, l.quaternion, l.scale); old.add(l); }
      }
      const w = (e.def.kind === 'building' ? Math.max(e.def.size || 4, 3) * .5 : b.r * .8), sq = new THREE.RingGeometry(w * 1.36, w * 1.44, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), line = new THREE.MeshBasicMaterial({color: col, toneMapped: false, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false}), ring = new THREE.Mesh(sq, line);
      g.add(neu, old, ring); own.push(sq, line); this.scene.add(g); u = {b, up, dn, neu, old, ring, line, wire, g, own}; this.live.set(e.id, u);
    }
    const b = u.b, y0 = pos.y + b.yOff + b.box.min.y * b.s, y1 = pos.y + b.yOff + b.box.max.y * b.s, lo = e.def.kind === 'building' ? Math.max(y0, pos.y - .6) : y0, cut = lo + (y1 - lo + .1) * Math.min(1, e.built); u.seen = true; u.g.visible = true; u.cut = cut;
    u.up.constant = cut; u.dn.constant = -cut;
    for (const m of [u.neu, u.old]) { m.position.set(pos.x, pos.y + b.yOff, pos.z); m.quaternion.copy(q); m.scale.setScalar(b.s); }
    u.ring.position.set(pos.x, cut, pos.z); u.ring.quaternion.copy(q); u.line.opacity = .65 + .3 * Math.sin(time * 7); u.wire.opacity = .36 + .1 * Math.sin(time * 3); return true;
  }
  end(sim) { for (const [id, u] of this.live) { const e = sim.get(id); if (!e || e.built >= 1) this.drop(id); else if (!u.seen) u.g.visible = false; u.seen = false; } }
  drop(id) { const u = this.live.get(id); if (!u) return; this.scene.remove(u.g); for (const m of [...u.neu.userData.mats, ...u.own]) m.dispose(); this.live.delete(id); }
  dispose() { for (const id of [...this.live.keys()]) this.drop(id); }
}
