// Order lines on the ground: dashed strips of constant width on screen, drawn into the scene, so units and buildings cover them.
// begin() · add(points [[x, z], ...], colour, alpha, px, dashed) · end(camera, height in px)
import * as THREE from 'three';
const MAX = 6000, col = new THREE.Color();
export class GroundLines {
  constructor(scene, surf) {
    this.surf = surf; this.n = 0; const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (k, w) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * w), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.A = at('a0', 4); this.B = at('b0', 4); this.C = at('c0', 4); g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {res: {value: new THREE.Vector2(1, 1)}, dash: {value: 6}},
      vertexShader: `attribute vec4 a0, b0, c0; uniform vec2 res; varying vec4 vC; varying float vD, vS;
        void main() { vec4 p = projectionMatrix * viewMatrix * vec4(a0.xyz, 1.), q = projectionMatrix * viewMatrix * vec4(b0.xyz, 1.); float n = .5; if (p.w < n) p = mix(q, p, clamp((q.w - n) / max(1e-4, q.w - p.w), 0., 1.)); if (q.w < n) q = mix(p, q, clamp((p.w - n) / max(1e-4, p.w - q.w), 0., 1.));
          vec2 d = (q.xy / q.w - p.xy / p.w) * res; d = length(d) > 1e-4 ? normalize(d) : vec2(1., 0.); vec4 r = position.x > .5 ? q : p; float w = abs(b0.w); r.xy += vec2(-d.y, d.x) * position.y * w / res * r.w; r.z -= .0006 * r.w; gl_Position = r; vC = c0; vS = b0.w; vD = a0.w + position.x * distance(a0.xz, b0.xz); }`,
      fragmentShader: `uniform float dash; varying vec4 vC; varying float vD, vS; void main() { float a = vC.a; if (vS > 0.) { float f = fract(vD / dash), e = fwidth(vD / dash); a *= smoothstep(0., e, f) * (1. - smoothstep(.56 - e, .56, f)); } if (a < .02) discard; gl_FragColor = vec4(vC.rgb, a); #include <colorspace_fragment> }`.replace('#include', '\n#include').replace('fragment> }', 'fragment>\n}')});
    const m = this.mesh = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m);
  }
  begin() { this.n = 0; }
  add(pts, colour, alpha = .7, px = 1.5, dashed = true, at = null) { // at(x, z): another height than the ground or the waves
    const surf = at || this.surf;
    col.set(colour); let d = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < .5) continue; const n = Math.min(48, Math.max(1, Math.ceil(L / 9))); let x = x0, z = z0, y = surf(x0, z0) + .7;
      for (let k = 1; k <= n && this.n < MAX; k++) { const u = k / n, X = x0 + (x1 - x0) * u, Z = z0 + (z1 - z0) * u, Y = surf(X, Z) + .7, j = this.n++ * 4; this.A.array.set([x, y, z, d], j); this.B.array.set([X, Y, Z, dashed ? px : -px], j); this.C.array.set([col.r, col.g, col.b, alpha], j); d += L / n; x = X; y = Y; z = Z; }
    }
  }
  end(dist, w, h) { const n = this.n; this.mesh.visible = n > 0; this.geo.instanceCount = n; if (!n) return; for (const a of [this.A, this.B, this.C]) { a.clearUpdateRanges?.(); a.addUpdateRange?.(0, n * 4); a.needsUpdate = true; } this.mat.uniforms.res.value.set(w, h); this.mat.uniforms.dash.value = Math.max(1.5, dist * .014); }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}
