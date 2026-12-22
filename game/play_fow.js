// Fog of war on standing things: trees and rocks above the fog sheet are tinted by the same fog texture, so nothing shines out of
// unexplored land. Patches the shared vegetation materials once; `U.on` = 0 switches it off (map viewer, revealed map).
export const U = {tex: {value: null}, box: {value: null}, on: {value: 0}};
const done = new WeakSet();

export function patchFogOfWar(root) {
  root?.traverse(o => { const l = Array.isArray(o.material) ? o.material : [o.material]; for (const m of l) if (m && !done.has(m)) patch(m); });
}
function patch(m) {
  done.add(m); const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = function (s, r) {
    prev?.call(m, s, r); if (!s.vertexShader.includes('#include <fog_vertex>')) return;
    s.uniforms.wfTex = U.tex; s.uniforms.wfBox = U.box; s.uniforms.wfOn = U.on;
    s.vertexShader = 'varying vec3 vWf;\n' + s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
{ vec4 wq = vec4(transformed, 1.); float y0 = modelMatrix[3][1];
#ifdef USE_INSTANCING
  wq = instanceMatrix * wq; y0 += instanceMatrix[3][1];
#endif
  wq = modelMatrix * wq; vWf = vec3(wq.xz, wq.y - y0); }`);
    const k = s.fragmentShader.lastIndexOf('}');
    // same colour and strength as the fog sheet (3 m above ground), which already covers the lowest part
    s.fragmentShader = 'uniform sampler2D wfTex; uniform vec4 wfBox; uniform float wfOn; varying vec3 vWf;\n' + s.fragmentShader.slice(0, k) +
      '\nif (wfOn > .5) { float wa = texture2D(wfTex, (vWf.xy - wfBox.xy) / wfBox.z).a * smoothstep(1.2, 3.6, vWf.z); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.194, .240, .310), wa); }\n}';
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '|wf'; m.needsUpdate = true;
}
