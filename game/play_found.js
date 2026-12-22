// Foundations: where the ground drops away under the edge of a building or wall, a concrete plinth reaches down to it, so nothing
// floats and no floor is seen from below. Drawn as one instanced box. Depth: groundDrop() of the sim (also used by tools/qa_ground_build.mjs).
import * as THREE from 'three';
import {toon} from './lib.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export class Foundations {
  constructor(scene, max = 700) {
    this.scene = scene; this.max = max; this.t = 0; this.cache = new Map(); this.mat = toon(0x8b9096); this.geo = new THREE.BoxGeometry(1, 1, 1).translate(0, -.5, 0);
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, max); this.mesh.name = 'foundations'; this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; scene.add(this.mesh);
  }
  // seen(e): may the player see this building
  update(sim, dt, seen) {
    if ((this.t -= dt) > 0) return; this.t = .3; let n = 0; const C = this.cache;
    for (const e of sim.list) {
      if (!e.alive || e.def.kind !== 'building' || e.wet || e.def.mine || n >= this.max || !seen(e)) continue;
      const key = `${sim.groundVer || 0}|${e.fit || 1}|${e.upgrade ? e.upgrade.to : e.type}|${e.x}|${e.z}`; let c = C.get(e.id); if (!c || c.key !== key) C.set(e.id, c = {key, drop: sim.groundDrop(e)}); if (c.drop < .12) continue;
      const [w, d] = sim.fp(e); M.compose(P.set(e.x, e.y - .02, e.z), Q.setFromAxisAngle(UP, 0), S.set(w * .985, c.drop + .4, d * .985)); this.mesh.setMatrixAt(n++, M);
    }
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true; if (C.size > sim.list.length * 2 + 200) C.clear();
  }
  dispose() { this.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); this.mesh.dispose?.(); }
}
