// Satellites of uplink and orbital network: a small spacecraft high over the place it watches and a pale cone of light down to the ground. Drawing only.
import * as THREE from 'three';
const H = 120, N = 10;
export class Sats {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.renderOrder = 5; scene.add(this.g); this.pool = [];
    this.cone = new THREE.CylinderGeometry(.012, 1, 1, 48, 1, true).translate(0, .5, 0); this.box = new THREE.BoxGeometry(1, 1, 1); this.dish = new THREE.ConeGeometry(1, .7, 14, 1, true);
    this.body = new THREE.MeshBasicMaterial({color: 0xe8eef4}); this.wing = new THREE.MeshBasicMaterial({color: 0x2f62b8}); this.gold = new THREE.MeshBasicMaterial({color: 0xd9a83a, side: THREE.DoubleSide});
  }
  one() {
    const o = new THREE.Group(), sat = new THREE.Group(), add = (geo, m, x, y, z, a, b, c) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.scale.set(a, b, c); sat.add(q); return q; };
    add(this.box, this.body, 0, 0, 0, 3, 3, 4); add(this.box, this.gold, 0, 0, 0, 3.1, 1.2, 3); for (const s of [-1, 1]) { add(this.box, this.wing, s * 7.2, 0, 0, 9, .25, 3.4); add(this.box, this.body, s * 2.2, 0, 0, 1.6, .4, .4); } add(this.dish, this.gold, 0, -2.4, 0, 1.8, 1.8, 1.8);
    const beam = new THREE.Mesh(this.cone, new THREE.MeshBasicMaterial({color: 0x8cdcff, transparent: true, opacity: .08, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false}));
    o.add(sat, beam); o.sat = sat; o.beam = beam; this.g.add(o); return o;
  }
  // list: [{x, z, y ground, r, k 0..1 strength, scan}]
  update(list, time) {
    for (let i = 0; i < Math.max(this.pool.length, Math.min(N, list.length)); i++) {
      const q = list[i], o = this.pool[i] ??= this.one(); o.visible = !!q && i < N; if (!o.visible) continue;
      o.position.set(q.x, q.y, q.z); o.sat.position.y = H + Math.sin(time * .7 + i) * 1.5; o.sat.rotation.y = time * .12 + i; o.beam.scale.set(q.r, H, q.r); o.beam.material.opacity = (q.scan ? .11 + .035 * Math.sin(time * 5) : .035) * q.k; o.beam.material.color.setHex(q.scan ? 0x9df0ff : 0x8cdcff);
    }
  }
  dispose() { this.g.parent?.remove(this.g); for (const o of this.pool) o.beam.material.dispose(); for (const q of [this.cone, this.box, this.dish, this.body, this.wing, this.gold]) q.dispose(); }
}
