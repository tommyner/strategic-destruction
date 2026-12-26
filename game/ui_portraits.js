// Strategic Destruction unit pictures. Owned by the UI agent.
// createPortraits({renderer, bank, getDef}) renders catalog models once into small images (blob URLs) and keeps them.
//   get(id, f)      -> URL or null (and puts the picture on the list to draw)
//   onReady(fn)     -> fn(id, f, url) whenever a picture is done
//   refresh()       -> all pictures are drawn again; happens by itself when a team colour changes. The old ones stay visible until then
//   tick(now)       -> call once per frame: draws at most two pictures, and never prepares more than one model per 200 ms
//   preload(list, onStep) -> promise: all pictures of [[id, f], …] now (loading screen)
//   dispose()       -> frees GPU and image memory
// It uses the match's own ModelBank and renderer. The pixels come back through a buffer and a fence, so the match never waits for the
// graphics card. Without WebGL 2 or a renderer get() returns null and the HUD keeps showing its line icons.
import * as THREE from 'three';
import {paint} from './play_paint.js';

const W = 160, H = 120, K = 2; // picture size and supersampling
const ENC = '\ngl_FragColor.rgb = mix(1.055 * pow(max(gl_FragColor.rgb, vec3(0.)), vec3(1. / 2.4)) - .055, gl_FragColor.rgb * 12.92, vec3(lessThanEqual(gl_FragColor.rgb, vec3(.0031308))));\n';
const OUT_VS = `uniform float px;uniform vec2 res;void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);vec2 n=(projectionMatrix*vec4(normalize(normalMatrix*normal),0.)).xy*res;
float l=length(n);if(l>1e-5)p.xy+=n/l*px*2./res*p.w;gl_Position=p;}`;

// scenery behind the model: [sky top, sky bottom, ground far, ground near]
const LOOK = {
  land: ['#5f7f96', '#c9d6cf', '#a49a72', '#6f6a4c'],
  building: ['#54697d', '#b4c2cb', '#8c9192', '#585e63'],
  air: ['#3f78ab', '#cfe6f2', null, null],
  sea: ['#5c86a0', '#cfdfe2', '#3e86a0', '#1f5672'],
  sub: ['#2f7f95', '#1c5c75', '#174a63', '#0c2b40']
};
const lookOf = d => { const m = d?.domain; if (m === 'air') return 'air'; if (m === 'sub') return 'sub'; if (m === 'sea' || m === 'water_building' || d?.placement === 'shore') return 'sea'; return d?.kind === 'building' ? 'building' : 'land'; };

export function createPortraits({renderer, bank, getDef = (i, f) => bank?.getDef?.(i, f)} = {}) {
  const gl = renderer?.getContext?.(), able = !!(gl && bank && renderer.capabilities?.isWebGL2 && gl.fenceSync);
  const pics = new Map(), queue = [], fns = new Set(), mats = new Map(), jobs = [];
  let scene = null, cam = null, rt = null, ink = null, lastBake = -1e9, idleAt = 0, dead = false, gen = 0;
  const cc = new THREE.Color(), v = new THREE.Vector3();

  function setup() {
    if (!scene) {
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(20, W / H, 1, 1000);
      const s = new THREE.DirectionalLight(0xfff4e2, 2.55), r = new THREE.DirectionalLight(0xcfe4ff, 1.5); s.position.set(-.55, 1, .75); r.position.set(.9, .35, -.8);
      scene.add(s, r, new THREE.HemisphereLight(0xeaf4ff, 0xa39b8c, 1.8));
      ink = new THREE.ShaderMaterial({uniforms: {px: {value: 1.3 * K}, res: {value: new THREE.Vector2(W * K, H * K)}}, vertexShader: OUT_VS, fragmentShader: 'void main(){gl_FragColor=vec4(.055,.065,.08,1.);}', side: THREE.BackSide});
    }
    if (!rt) rt = new THREE.WebGLRenderTarget(W * K, H * K, {depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter});
  }
  // black tyres, dark steel and dark team colours are lifted, so their shapes stay readable on a picture of a few centimetres; bright colours stay as they are
  function lift(c) { const l = .21 * c.r + .72 * c.g + .07 * c.b, T = .09, B = .034; if (l >= T) return c; const to = B + l * (T - B) / T, k = Math.min(3, to / Math.max(l, 1e-4)), add = Math.max(0, to - l * k); c.multiplyScalar(k); c.r += add * .92; c.g += add; c.b += add * 1.15; return c; }
  // own copy of a model's material: same colours, but a plain shader, so the match materials are never recompiled
  function matOf(m) {
    const role = m.userData?.paint, col = role ? new THREE.Color(paint.css(role[1])[role[0]]) : m.color?.clone() || new THREE.Color(0x999999); // faction paint lives in play_paint.js, not in the material
    const flat = !!m.isMeshBasicMaterial; if (!flat) lift(col); const key = [flat, m.side, m.transparent, m.vertexColors, m.map?.uuid || '', col.getHex(), m.emissive?.getHex() ?? 0, m.opacity, m.gradientMap?.uuid || ''].join(); let q = mats.get(key); if (q) return q;
    const o = {color: col, side: m.side, transparent: m.transparent, opacity: m.opacity, vertexColors: m.vertexColors, map: m.map || null};
    q = flat ? new THREE.MeshBasicMaterial(o) : new THREE.MeshToonMaterial({...o, gradientMap: m.gradientMap || null, emissive: m.emissive?.clone() || new THREE.Color(0), emissiveIntensity: m.emissiveIntensity ?? 1});
    q.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', ENC); }; q.customProgramCacheKey = () => 'shh-pic';
    mats.set(key, q); return q;
  }
  function draw(id, f) {
    const p = bank.proto(id, f), def = getDef(id, f), look = lookOf(def); setup();
    const g = new THREE.Group(); g.rotation.y = def?.domain === 'air' ? .62 : .68; // models look along +z: turned a little to the left, nose towards the viewer
    for (const pt of p.parts) { const m = new THREE.Mesh(pt.geo, pt.ol ? ink : matOf(pt.mat)); m.matrixAutoUpdate = false; if (pt.node >= 0) m.matrix.copy(p.rest[pt.node]); m.frustumCulled = false; g.add(m); }
    scene.add(g); g.updateMatrixWorld(true);
    const c = p.box.getCenter(new THREE.Vector3()).applyMatrix4(g.matrixWorld), R = Math.max(.5, p.box.getSize(v).length() / 2), D = R * 7, el = look === 'air' ? .52 : .44;
    cam.near = D - R * 3; cam.far = D + R * 3; cam.position.set(c.x, c.y + Math.sin(el) * D, c.z + Math.cos(el) * D); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    // crop to what is really there (points of the solid parts, not the loose bounding box)
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const m of g.children) { if (m.material === ink) continue; const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 260)); for (let i = 0; i < a.count; i += st) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).project(cam); if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x; if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y; } }
    if (!(x1 > x0)) { x0 = y0 = -.5; x1 = y1 = .5; }
    const s = 2 * .9 / Math.max(x1 - x0, y1 - y0, .01), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + (look === 'air' ? 0 : .02 / s), crop = new THREE.Matrix4().set(s, 0, 0, -cx * s, 0, s, 0, -cy * s, 0, 0, 1, 0, 0, 0, 0, 1);
    cam.projectionMatrix.premultiply(crop); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    // outline of the model's place on the ground, for its shadow
    const b = p.box, gy = look === 'sea' ? 0 : b.min.y, shade = [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]].map(([x, z]) => { v.set(x, gy, z).applyMatrix4(g.matrixWorld).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; });
    // render, then ask for the pixels without waiting for them
    const old = renderer.getRenderTarget(), oa = renderer.getClearAlpha(), ac = renderer.autoClear; renderer.getClearColor(cc);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.autoClear = true;
    let pbo = null, sync = null;
    try {
      renderer.render(scene, cam); pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * K * K * 4, gl.STREAM_READ);
      gl.readPixels(0, 0, W * K, H * K, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    } finally { renderer.setRenderTarget(old); renderer.setClearColor(cc, oa); renderer.autoClear = ac; scene.remove(g); if (!p.meshes.length) for (const pt of p.parts) pt.geo.dispose(); } // a type that is not in the match gives its graphics memory back
    jobs.push({id, f, look, shade, pbo, sync, gen, n: 0});
  }
  // pixels have arrived: scenery, shadow, model
  function finish(j) {
    const w = W * K, h = H * K, buf = new Uint8Array(w * h * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, j.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, buf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(j.pbo); gl.deleteSync(j.sync);
    const a = document.createElement('canvas'); a.width = w; a.height = h; const ax = a.getContext('2d'), im = ax.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); ax.putImageData(im, 0, 0);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); scenery(x, j.look, j.shade);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, W, H);
    if (j.look === 'sea' || j.look === 'sub') { const y0 = j.look === 'sea' ? H * .82 : 0, q = x.createLinearGradient(0, y0, 0, H); q.addColorStop(0, j.look === 'sea' ? 'rgba(31,86,114,0)' : 'rgba(40,130,160,.18)'); q.addColorStop(1, 'rgba(18,60,84,.55)'); x.fillStyle = q; x.fillRect(0, y0, W, H - y0); }
    c.toBlob(bl => {
      if (dead || !bl) return; const k = j.id + '|' + j.f, P = pics.get(k); if (!P || j.gen !== gen) return; const was = P.url; P.url = URL.createObjectURL(bl); P.busy = false; for (const fn of fns) fn(j.id, j.f, P.url);
      if (was) setTimeout(() => URL.revokeObjectURL(was), 3000);
    }, 'image/png');
  }
  function scenery(x, look, sh) {
    const [a, b, c, d] = LOOK[look], hz = look === 'air' ? H : look === 'sub' ? 0 : H * .46; let q = x.createLinearGradient(0, 0, 0, look === 'air' || look === 'sub' ? H : hz); q.addColorStop(0, a); q.addColorStop(1, b); x.fillStyle = q; x.fillRect(0, 0, W, H);
    if (look === 'air') { x.fillStyle = 'rgba(255,255,255,.5)'; for (const [u, w, r] of [[18, 92, 13], [38, 97, 17], [62, 101, 12], [118, 26, 9], [134, 29, 12], [150, 32, 8]]) { x.beginPath(); x.ellipse(u, w, r * 1.5, r * .55, 0, 0, 7); x.fill(); } return; }
    if (look === 'sub') { q = x.createLinearGradient(0, 0, 0, H); q.addColorStop(0, LOOK.sub[0]); q.addColorStop(1, d); x.fillStyle = q; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(190,240,250,.12)'; for (const u of [22, 66, 112]) { x.beginPath(); x.moveTo(u, 0); x.lineTo(u + 16, 0); x.lineTo(u - 14, H); x.lineTo(u - 44, H); x.fill(); } return; }
    if (look === 'land') { x.fillStyle = '#7f8f86'; x.beginPath(); x.moveTo(0, hz); for (const [u, w] of [[0, 44], [22, 36], [48, 48], [78, 40], [104, 46], [132, 33], [160, 43]]) x.lineTo(u, w); x.lineTo(W, hz + 1); x.lineTo(0, hz + 1); x.fill(); }
    if (look === 'building') { x.fillStyle = 'rgba(60,76,92,.45)'; for (const [u, w, h] of [[6, 14, 16], [26, 10, 24], [40, 20, 11], [112, 12, 20], [128, 22, 13]]) x.fillRect(u, hz - h, w, h); }
    q = x.createLinearGradient(0, hz, 0, H); q.addColorStop(0, c); q.addColorStop(1, d); x.fillStyle = q; x.fillRect(0, hz, W, H - hz);
    if (look === 'building') { x.strokeStyle = 'rgba(20,26,32,.28)'; x.lineWidth = 1; for (const u of [-260, -130, -50, 0, 50, 130, 260]) { x.beginPath(); x.moveTo(80 + u * .25, hz); x.lineTo(80 + u, H); x.stroke(); } for (const y of [62, 74, 93]) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); } }
    if (look === 'sea') { x.strokeStyle = 'rgba(225,245,250,.35)'; x.lineWidth = 1.4; for (const [u, y, l] of [[8, 66, 22], [116, 64, 28], [46, 74, 16], [132, 84, 22], [4, 92, 26], [58, 108, 30], [112, 112, 34]]) { x.beginPath(); x.moveTo(u, y); x.quadraticCurveTo(u + l / 2, y - 2.5, u + l, y); x.stroke(); } }
    x.save(); x.filter = 'blur(3px)'; x.fillStyle = look === 'sea' ? 'rgba(8,34,48,.5)' : 'rgba(14,16,18,.55)'; x.beginPath(); sh.forEach((s, i) => i ? x.lineTo(s[0] + 3, s[1] + 2) : x.moveTo(s[0] + 3, s[1] + 2)); x.fill(); x.restore();
  }

  function collect(max) { // pictures whose pixels have arrived
    for (let i = 0, n = 0; i < jobs.length && n < max; i++) { const j = jobs[i], s = gl.clientWaitSync(j.sync, 0, 0); if (s === gl.TIMEOUT_EXPIRED && ++j.n < 600) continue; jobs.splice(i--, 1); n++; if (s === gl.WAIT_FAILED || s === gl.TIMEOUT_EXPIRED) { gl.deleteBuffer(j.pbo); gl.deleteSync(j.sync); continue; } finish(j); }
  }
  let turn = 0; const off = paint.onChange(() => { clearTimeout(turn); turn = setTimeout(() => api.refresh(), 250); }); // while a colour is dragged only the last one counts
  const api = {
    able,
    get(id, f) {
      if (!able || dead || !id) return null; const k = id + '|' + f; let P = pics.get(k);
      if (!P) { if (!bank.cat?.has(id) && !getDef(id, f)) return null; pics.set(k, P = {id, f, url: null, busy: true}); queue.push(P); } else if (P.busy && !P.url) { const i = queue.indexOf(P); if (i > 0) { queue.splice(i, 1); queue.push(P); } } // asked for again: soon
      return P.url;
    },
    // every picture of the list at once, for the loading screen: works in slices of about 30 ms. onStep(done, all); ends early after `limit` ms, the rest follows during the game
    async preload(list, onStep, limit = 12000) {
      if (!able) return; const t0 = performance.now(), L = list.filter(([id, f]) => { const P = pics.get(id + '|' + f); return !P || !P.url; }); let i = 0;
      while (!dead && (i < L.length || jobs.length)) {
        const s = performance.now(); if (s - t0 > limit) break;
        while (i < L.length && jobs.length < 12 && performance.now() - s < 30) {
          const [id, f] = L[i++], k = id + '|' + f; if (!bank.cat?.has(id) && !getDef(id, f)) continue; const w = queue.findIndex(q => q.id === id && q.f === f); if (w >= 0) queue.splice(w, 1); if (!pics.has(k)) pics.set(k, {id, f, url: null, busy: true});
          try { draw(id, f); } catch (e) { console.warn('picture failed', id, f, e); }
        }
        await new Promise(r => setTimeout(r, 0)); collect(12); onStep?.(i, L.length);
      }
    },
    onReady(fn) { fns.add(fn); return () => fns.delete(fn); },
    refresh() { gen++; queue.length = 0; for (const m of mats.values()) m.dispose(); mats.clear(); for (const P of pics.values()) { P.busy = true; queue.push(P); } },
    tick(now) {
      if (!able || dead || gl.isContextLost()) return;
      collect(2);
      const t0 = performance.now();
      for (let n = 0; queue.length && n < 2 && jobs.length < 6 && performance.now() - t0 < 5; n++) {
        // newest wishes first, models that are already prepared before the others
        let i = queue.length - 1; while (i >= 0 && !bank.protos.has(queue[i].id + '|' + queue[i].f)) i--;
        if (i < 0) { if (now - lastBake < 200) break; i = queue.length - 1; lastBake = now; }
        const P = queue.splice(i, 1)[0]; try { draw(P.id, P.f); } catch (e) { console.warn('picture failed', P.id, P.f, e); } idleAt = now;
      }
      if (rt && !queue.length && !jobs.length && now - idleAt > 4000) { rt.dispose(); rt = null; }
    },
    stats: () => ({ready: [...pics.values()].filter(p => p.url).length, waiting: queue.length + jobs.length}),
    dispose() {
      if (dead) return; dead = true; off(); clearTimeout(turn); rt?.dispose(); ink?.dispose(); for (const m of mats.values()) m.dispose(); for (const j of jobs) { gl.deleteBuffer(j.pbo); gl.deleteSync(j.sync); }
      for (const P of pics.values()) if (P.url) URL.revokeObjectURL(P.url); pics.clear(); mats.clear(); fns.clear(); queue.length = jobs.length = 0;
    }
  };
  return api;
}
