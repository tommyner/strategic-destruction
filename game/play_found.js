// Foundations: where the ground drops away under the edge of a building or wall, a concrete plinth reaches down to it, so nothing
// floats and no floor is seen from below. Guns and other buildings out at sea stand on a floating platform (deck, boat-shaped floats, fenders, corner drums).
// All instanced. Depth: groundDrop() of the sim (also used by tools/qa_ground_build.mjs).
import * as THREE from 'three';
import {toon} from './lib.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Y = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2);
export class Foundations {
  constructor(scene, max = 700, bank = null) {
    this.bank = bank; this.cut = new Map(); this.scene = scene; this.max = max; this.t = 0; this.cache = new Map(); this.mat = toon(0x8b9096); this.geo = new THREE.BoxGeometry(1, 1, 1).translate(0, -.5, 0);
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, max); this.mesh.name = 'foundations'; this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; scene.add(this.mesh);
    // round, six- and eight-sided bases stand on a plinth with cut corners, so that no bare slab corners look out from under them
    this.oct = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(new THREE.Shape([[-.5, -.26], [-.26, -.5], [.26, -.5], [.5, -.26], [.5, .26], [.26, .5], [-.26, .5], [-.5, .26]].map(p => new THREE.Vector2(...p))), {depth: 1, bevelEnabled: false}).rotateX(Math.PI / 2), this.mat, max); this.oct.count = 0; this.oct.frustumCulled = false; this.oct.castShadow = this.oct.receiveShadow = true; scene.add(this.oct);
    const inst = (geo, col, n) => { const m = new THREE.InstancedMesh(geo, toon(col), n); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    // floating platforms: a low deck on boat-shaped floats, rubber fenders along the edges, a drum with a bright collar at every corner (round for a, hexagonal for v), mooring posts
    const box = () => new THREE.BoxGeometry(1, 1, 1).translate(0, -.5, 0), hull = new THREE.ExtrudeGeometry(new THREE.Shape([[-.5, -.38], [-.3, -.5], [.3, -.5], [.5, -.38], [.5, .38], [.22, .5], [-.22, .5], [-.5, .38]].map(p => new THREE.Vector2(...p))), {depth: 1, bevelEnabled: false}).rotateX(Math.PI / 2);
    const drum = n => new THREE.LatheGeometry([[.8, -1], [1, -.85], [1, -.16], [.96, -.05], [.78, 0], [0, 0]].map(p => new THREE.Vector2(...p)), n).toNonIndexed(), collar = n => new THREE.CylinderGeometry(1.06, 1.06, 1, n); { for (const g of [this.d6 = drum(6), this.d16 = drum(16)]) g.computeVertexNormals(); }
    this.pon = {deck: inst(box(), 0x9aa3ab, 300), beam: inst(box(), 0x3f4850, 300), hull: inst(hull, 0x59626f, 1500), fender: inst(new THREE.CylinderGeometry(1, 1, 1, 8).rotateZ(Math.PI / 2), 0x22262e, 1200), da: inst(this.d16, 0x8a9098, 1200), dv: inst(this.d6, 0x5a5a64, 1200), ca: inst(collar(16), 0xf2c230, 1200), cv: inst(collar(6), 0xe9c46a, 1200), post: inst(new THREE.LatheGeometry([[.2, 0], [.17, .42], [.3, .48], [.3, .6], [0, .62]].map(p => new THREE.Vector2(...p)), 8), 0x2c3340, 1500)};
  }
  // does the foot of this building leave the corners of its square free (measured once on the model)
  cutOf(e) {
    const id = e.upgrade ? e.upgrade.to : e.type, key = id + '|' + e.f; let c = this.cut.get(key); if (c !== undefined || !this.bank) return !!c;
    const p = this.bank.proto(id, e.f), q = P.set(0, 0, 0), a = p.footprint || p.def.footprint; let far = 0;
    for (const pt of p.parts) { if (pt.ol || pt.node >= 0 || pt.mat.transparent) continue; const v = pt.geo.attributes.position; for (let i = 0; i < v.count; i++) { q.fromBufferAttribute(v, i); if (q.y * p.s < 1.2) far = Math.max(far, Math.abs(q.x) / a[0] * 2 + Math.abs(q.z) / a[1] * 2); } }
    this.cut.set(key, c = far > .3 && far < 1.54); return c;
  }
  // seen(e): may the player see this building
  update(sim, dt, seen) {
    if ((this.t -= dt) > 0) return; this.t = .3; let n = 0, k = 0, o = 0; const N = {}; for (const q in this.pon) N[q] = 0; const C = this.cache; Q.identity();
    for (const e of sim.list) {
      if (e.alive && e.wet && e.def.kind === 'building' && e.def.placement !== 'water' && !e.def.extractor && !e.def.mine && !e.def.wall && k < 300 && seen(e)) {
        const [w, d] = sim.fp(e), W = w + 2, D = d + 2, y = e.y, f = Math.min(1.5, .55 + Math.min(w, d) * .042), v = e.f === 'v', put = (m, x, h, z, a, b, c, q = Q) => { if (N[m] < this.pon[m].instanceMatrix.count) this.pon[m].setMatrixAt(N[m]++, M.compose(P.set(e.x + x, y + h, e.z + z), q, S.set(a, b, c))); };
        put('deck', 0, -.02, 0, W, .42, D); put('beam', 0, -.44, 0, W * .95, .4, D * .95);
        const long = D >= W, L = long ? D : W, B = long ? W : D, n = Math.max(2, Math.round(B / 7)), hw = Math.min(4.2, B / n * .66); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * (B - hw) / (n - 1); put('hull', long ? o : 0, -.7, long ? 0 : o, hw, 1.5, L * 1.03, long ? Q : Y); }
        for (const s of [-1, 1]) { put('fender', 0, -.26, s * D / 2, W - f, .27, .27); put('fender', s * W / 2, -.26, 0, D - f, .27, .27, Y); const c = Math.max(1, Math.round(D / 9)); for (let i = 0; i < c; i++) put('post', s * (W / 2 - .45), 0, (i - (c - 1) / 2) * D / c, 1, 1, 1); }
        for (const s of [-1, 1]) for (const t of [-1, 1]) { put(v ? 'dv' : 'da', s * W * .5, .42, t * D * .5, f, 2.7, f); put(v ? 'cv' : 'ca', s * W * .5, .06, t * D * .5, f, .22, f); }
        k++; continue;
      }
      if (!e.alive || e.def.kind !== 'building' || e.wet || e.def.mine || n >= this.max || o >= this.max || !seen(e)) continue;
      const key = `${sim.groundVer || 0}|${e.fit || 1}|${e.upgrade ? e.upgrade.to : e.type}|${e.x}|${e.z}`; let c = C.get(e.id); if (!c || c.key !== key) C.set(e.id, c = {key, drop: sim.groundDrop(e)}); if (c.drop < .12) continue;
      const [w, d] = sim.fp(e), cut = this.cutOf(e); M.compose(P.set(e.x, e.y - .02, e.z), Q.setFromAxisAngle(UP, 0), S.set(w * .985, c.drop + .4, d * .985)); if (cut) this.oct.setMatrixAt(o++, M); else this.mesh.setMatrixAt(n++, M);
    }
    for (const [m, c] of Object.entries(this.pon).map(([q, m]) => [m, N[q]])) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; }
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.oct.count = o; this.oct.visible = o > 0; this.oct.instanceMatrix.needsUpdate = true; if (C.size > sim.list.length * 2 + 200) C.clear();
  }
  dispose() { for (const m of Object.values(this.pon)) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose?.(); } this.scene.remove(this.mesh, this.oct); this.oct.geometry.dispose(); this.oct.dispose?.(); this.geo.dispose(); this.mat.dispose(); this.mesh.dispose?.(); }
}
