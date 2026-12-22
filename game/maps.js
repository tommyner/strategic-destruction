// Map builder. Owned by the level agent. Definitions live in map_defs.js.
// export MAPS (metadata) and buildMap(id, opts) -> {group, size, height, waterLevel, isWater, metalAt, slopeAt, nodes, vents, starts,
//   sky, fog, light, wind, energy, sun, hemi, apply(scene), update(dt, t, focus?), dispose()}
// opts: {detail: 0..1 vegetation density (default 1), sky, lights, weather, markers, skirt (diorama sides): all default true, snd (Snd for thunder)}
import * as THREE from 'three';
import {DEFS, TEAM} from './map_defs.js';
import {makeNoise, rng, sm, lerp, clamp} from './map_noise.js';
import {terrainMaterial, waterMaterial, vegU} from './map_shaders.js';
import {instanceKit} from './map_veg.js';
import {buildSky, buildWeather} from './map_weather.js';

export {TEAM};
export const MAPS = DEFS.map(d => ({id: d.id, name: d.name, biome: d.biome, size: d.size, players: d.starts.length, metal: d.metal,
  water: d.waterInfo, weather: d.weatherInfo, blurb: d.blurb, energy: d.energy, gravity: d.gravity ?? 1, tags: d.tags || []}));
const BASE_METAL = {nodes: .06, scarce: .02, rich: .1, everywhere: .75};

export function buildMap(id, opts = {}) {
  const def = DEFS.find(d => d.id === id) || DEFS[0];
  const o = {detail: 1, sky: true, lights: true, weather: true, markers: true, skirt: true, ...opts};
  const S = def.size, half = S / 2, N = def.res || Math.min(196, Math.round(S / 3)), W = N + 1, step = S / N;
  const noise = makeNoise(def.seed), R = rng(def.seed * 13 + 1);
  const hasWater = def.water.style !== 'none', level = hasWater ? (def.water.level ?? 0) : -1000;
  const st = def.prep ? def.prep(noise, rng(def.seed + 77)) : null;
  const H = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = def.height(-1 + 2 * i / N, -1 + 2 * j / N, noise, st);
  const starts = def.starts.map(([u, v]) => ({x: u * half, z: v * half}));
  // flatten start areas (and keep them dry)
  const FR = def.flatR ?? 30;
  for (const s of starts) {
    let sum = 0, c = 0;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = -half + i * step, z = -half + j * step; if ((x - s.x) ** 2 + (z - s.z) ** 2 < 100) { sum += H[j * W + i]; c++; } }
    const tgt = Math.max(c ? sum / c : 4, hasWater ? level + 2.8 : -999);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = -half + i * step, z = -half + j * step, d = Math.hypot(x - s.x, z - s.z);
      if (d < FR) H[j * W + i] = lerp(H[j * W + i], tgt, sm(FR, FR * .5, d));
    }
    s.y = tgt;
  }
  const hAt = (x, z) => {
    const fx = clamp((x + half) / step, 0, N - 1e-4), fz = clamp((z + half) / step, 0, N - 1e-4), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j;
    const k = j * W + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + W] * (1 - a) + H[k + W + 1] * a) * b;
  };
  const slopeAt = (x, z) => { const e = step, dx = (hAt(x + e, z) - hAt(x - e, z)) / (2 * e), dz = (hAt(x, z + e) - hAt(x, z - e)) / (2 * e); return 1 - 1 / Math.sqrt(1 + dx * dx + dz * dz); };
  for (const s of starts) s.y = hAt(s.x, s.z);

  // ---------- metal nodes ----------
  const nc = def.nodes, nodes = [], margin = S * .06;
  const nearAny = (x, z, list, r) => list.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r);
  const okNode = (x, z, sep) => {
    if (Math.abs(x) > half - margin || Math.abs(z) > half - margin) return false;
    const h = hAt(x, z); if (h < level + (nc.water ? -5 : .8)) return false;
    return slopeAt(x, z) < .14 && !nearAny(x, z, nodes, sep);
  };
  for (const s of starts) {
    for (let k = 0, tries = 0; k < nc.perStart && tries < 300; tries++) {
      const a = R() * Math.PI * 2, r = 16 + R() * 22, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
      if (okNode(x, z, 11)) { nodes.push({x, z, amount: nc.amount ?? 1, home: true}); k++; }
    }
  }
  for (const [u, v] of nc.fixed || []) nodes.push({x: u * half, z: v * half, amount: (nc.amount ?? 1) * 1.25});
  for (let k = 0, tries = 0; k < nc.extra && tries < 6000; tries++) {
    const x = (R() - .5) * S, z = (R() - .5) * S;
    if (okNode(x, z, nc.sep ?? 22) && !nearAny(x, z, starts, 45)) { nodes.push({x, z, amount: (nc.amount ?? 1) * (.8 + R() * .5)}); k++; }
  }
  nodes.forEach(n => { n.y = hAt(n.x, n.z); n.amount = +n.amount.toFixed(2); });
  // ---------- geothermal vents ----------
  const vents = [];
  for (const [u, v] of def.ventSpots || []) vents.push({x: u * half, z: v * half});
  for (let k = vents.length, tries = 0; k < (def.vents ?? 3) && tries < 4000; tries++) {
    const x = (R() - .5) * S * .9, z = (R() - .5) * S * .9;
    if (hAt(x, z) > level + 1.2 && slopeAt(x, z) < .12 && !nearAny(x, z, starts, 40) && !nearAny(x, z, nodes, 14) && !nearAny(x, z, vents, 50)) { vents.push({x, z}); k++; }
  }
  vents.forEach(v => { v.y = hAt(v.x, v.z); });
  const metalBase = BASE_METAL[def.metal] ?? .06;
  const metalAt = (x, z) => { let m = metalBase; for (const n of nodes) { const d = Math.hypot(x - n.x, z - n.z); if (d < 8) m = Math.max(m, clamp(n.amount) * sm(8, 3.5, d)); } return +m.toFixed(3); };

  // ---------- terrain mesh ----------
  const root = new THREE.Group(); root.name = 'map:' + def.id;
  const geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2); geo.deleteAttribute('uv');
  const pos = geo.attributes.position, mask = new Float32Array(pos.count * 4);
  for (let k = 0; k < pos.count; k++) {
    const i = k % W, j = Math.floor(k / W), h = H[j * W + i], x = -half + i * step, z = -half + j * step, u = x / half, v = z / half;
    pos.setY(k, h);
    let lush = def.lush ? def.lush(u, v, h, noise) : noise.u01(u * 3 + 10, v * 3 - 4, 3) * .8 + .3 + (def.lushK ?? 0);
    if (hasWater) lush += sm(8, 1, h - level) * .2; lush -= sm(25, 50, h) * .35;
    let mtl = 0; for (const n of nodes) { const d = Math.hypot(x - n.x, z - n.z); if (d < 9) mtl = Math.max(mtl, sm(8.5, 3, d)); }
    mask[k * 4] = clamp(lush); mask[k * 4 + 1] = mtl; mask[k * 4 + 2] = def.special ? def.special(u, v, h, noise) : 0; mask[k * 4 + 3] = def.sandMask ? def.sandMask(u, v, h, noise) : 0;
  }
  geo.setAttribute('aMask', new THREE.BufferAttribute(mask, 4)); geo.computeVertexNormals();
  const sh = {water: level, sandH: 1.6, snowLine: 9999, rockSlope: .28, strata: .22, ...def.shade};
  const tmat = terrainMaterial(def.pal, sh);
  const terrain = new THREE.Mesh(geo, tmat); terrain.receiveShadow = true; terrain.castShadow = true; terrain.name = 'terrain'; root.add(terrain);
  let minH = Infinity; for (let k = 0; k < H.length; k++) minH = Math.min(minH, H[k]);
  // diorama sides
  if (o.skirt) root.add(buildSkirt(H, N, S, Math.min(minH, level) - 14, def.pal, hasWater ? level : null, def.water));
  // ---------- water ----------
  let wmat = null;
  if (hasWater) {
    const hd = new Uint16Array(W * W); for (let k = 0; k < H.length; k++) hd[k] = THREE.DataUtils.toHalfFloat(H[k]);
    const ht = new THREE.DataTexture(hd, W, W, THREE.RedFormat, THREE.HalfFloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true;
    const style = {water: 0, lava: 1, swamp: 2, alien: 3}[def.water.style] ?? 0;
    wmat = waterMaterial({...def.water, level, style}, ht, S, N); wmat.userData.ht = ht;
    const wg = new THREE.PlaneGeometry(S, S, 72, 72); wg.rotateX(-Math.PI / 2);
    const wm = new THREE.Mesh(wg, wmat); wm.position.y = level; wm.renderOrder = 2; wm.name = 'water'; root.add(wm);
    if (style === 1) { const l = new THREE.PointLight(0xff6a20, 2.5, S * .5, 1.2); l.position.set(0, level + 30, 0); root.add(l); }
  }
  // ---------- vegetation ----------
  const exclude = [...starts.map(s => ({...s, r: 26})), ...nodes.map(n => ({...n, r: 8.5})), ...vents.map(v => ({...v, r: 9}))];
  const veg = new THREE.Group(); veg.name = 'vegetation'; root.add(veg);
  let vegCount = 0;
  for (const vs of def.veg) {
    const target = Math.round(vs.n * o.detail), pts = [], cols = (vs.c || [0xffffff]).map(c => new THREE.Color(c));
    const pf = vs.pf ?? 5, ox = R() * 50, oz = R() * 50;
    for (let tries = 0; pts.length < target && tries < target * 14; tries++) {
      const x = (R() - .5) * (S - 4), z = (R() - .5) * (S - 4), h = hAt(x, z), sl = slopeAt(x, z), dep = level - h;
      let y = h;
      if (vs.w === 'on') { if (dep < (vs.d?.[0] ?? 1.5) || dep > (vs.d?.[1] ?? 999)) continue; y = level; }
      else if (vs.w === 'under') { if (dep < (vs.d?.[0] ?? .6) || dep > (vs.d?.[1] ?? 6)) continue; }
      else { const rel = h - level; if (rel < (vs.h?.[0] ?? .7) || rel > (vs.h?.[1] ?? 999) || sl > (vs.sl ?? .2)) continue; }
      let dens = vs.p ?? 1;
      if (vs.patch != null) dens *= sm(vs.patch - .07, vs.patch + .07, noise.u01(x / S * pf + ox, z / S * pf + oz, 3));
      if (vs.f) dens *= vs.f(x / half, z / half, h, sl, noise);
      if (vs.wet) dens *= sm(vs.wet, 0, h - level);
      if (R() > dens) continue;
      const exr = vs.t === 'grass' ? .6 : 1;
      if (exclude.some(e => (e.x - x) ** 2 + (e.z - z) ** 2 < (e.r * exr) ** 2)) continue;
      const s = lerp(vs.sc?.[0] ?? .8, vs.sc?.[1] ?? 1.3, R()), c = cols[Math.floor(R() * cols.length)].clone().multiplyScalar(.9 + R() * .2);
      pts.push({x, y: y - (vs.w === 'on' ? 0 : .15 * s), z, s, ry: R() * Math.PI * 2, c, sy: vs.sy ? lerp(vs.sy[0], vs.sy[1], R()) : 1, tilt: vs.tilt ? [(R() - .5) * vs.tilt, (R() - .5) * vs.tilt] : null});
    }
    vegCount += pts.length;
    veg.add(instanceKit(vs.t, pts));
  }
  // props placed at fixed spots (ruins etc.)
  // ---------- markers: nodes, vents, starts ----------
  const steamMats = [], icons = [];
  if (o.markers) {
    const mk = new THREE.Group(); mk.name = 'markers'; root.add(mk);
    const mc = new THREE.Color(def.pal.ore ?? 0x8a96a8);
    mk.add(instanceKit('ore', nodes.map((n, i) => ({x: n.x, y: n.y - .2, z: n.z, s: .9, ry: i * 1.7, c: mc}))));
    const ringCol = def.metal === 'everywhere' ? 0xffd24a : 0x7fe6ff;
    const ring = new THREE.InstancedMesh(new THREE.RingGeometry(5, 6, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: ringCol, toneMapped: false, transparent: true, opacity: .85, depthWrite: false}), Math.max(1, nodes.length));
    const ico = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1.1, 0), new THREE.MeshBasicMaterial({color: ringCol, toneMapped: false}), Math.max(1, nodes.length));
    const m = new THREE.Matrix4();
    nodes.forEach((n, i) => { m.makeTranslation(n.x, Math.max(n.y, level) + .35, n.z); ring.setMatrixAt(i, m); m.makeTranslation(n.x, Math.max(n.y, level) + 7, n.z); ico.setMatrixAt(i, m); });
    ring.count = ico.count = nodes.length; ring.frustumCulled = ico.frustumCulled = false; mk.add(ring, ico); icons.push(ico);
    // vents: stone ring, glowing core, steam
    if (vents.length) {
      mk.add(instanceKit('rock', vents.flatMap(v => [0, 1, 2, 3, 4, 5].map(k => ({x: v.x + Math.cos(k * 1.05) * 3.2, y: v.y - .3, z: v.z + Math.sin(k * 1.05) * 3.2, s: .55 + (k % 2) * .2, ry: k, c: new THREE.Color(0x4a4440)})))));
      const core = new THREE.InstancedMesh(new THREE.CircleGeometry(2, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xff8a3a, toneMapped: false}), vents.length);
      vents.forEach((v, i) => { m.makeTranslation(v.x, v.y + .25, v.z); core.setMatrixAt(i, m); }); core.frustumCulled = false; mk.add(core);
      mk.add(steam(vents, def.wind, steamMats));
    }
    // start positions: team ring, beacon, number
    if (o.startMarkers !== false) starts.forEach((s, i) => {
      const c = new THREE.Color(TEAM[i % TEAM.length]);
      const r = new THREE.Mesh(new THREE.RingGeometry(16, 18, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: c, toneMapped: false, transparent: true, opacity: .8, depthWrite: false}));
      r.position.set(s.x, s.y + .4, s.z); mk.add(r);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 40, 10, 1, true), new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide, toneMapped: false}));
      b.position.set(s.x, s.y + 20, s.z); mk.add(b);
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
      x.fillStyle = '#' + c.getHexString(); x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#14161b'; x.stroke();
      x.fillStyle = '#fff'; x.font = 'bold 34px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i + 1), 32, 34);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tx, depthTest: false, toneMapped: false})); sp.scale.setScalar(9); sp.position.set(s.x, s.y + 44, s.z); sp.renderOrder = 10; mk.add(sp);
    });
  }
  // ---------- sky, light, fog, weather ----------
  const sk = def.sky, sunDir = new THREE.Vector3(Math.sin(sk.sunAz) * Math.cos(sk.sunEl), Math.sin(sk.sunEl), Math.cos(sk.sunAz) * Math.cos(sk.sunEl)).normalize();
  const hemi = new THREE.HemisphereLight(sk.hemiSky, sk.hemiGround, sk.hemiInt ?? 1.2);
  const sun = new THREE.DirectionalLight(sk.sunCol, sk.sunInt ?? 2.4);
  sun.position.copy(sunDir).multiplyScalar(S * .9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -S * .72, right: S * .72, top: S * .72, bottom: -S * .72, near: 1, far: S * 2.2}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .8;
  if (o.lights) { root.add(hemi, sun, sun.target); }
  let skyG = null; if (o.sky) { skyG = buildSky(def, S, sunDir); root.add(skyG); }
  // fog distances are relative to the map size, offset by a typical overview camera distance
  const fog = new THREE.Fog(sk.fogCol ?? sk.horizon, S * ((sk.fog?.[0] ?? .9) + .45), S * ((sk.fog?.[1] ?? 3.2) + .6));
  const wth = o.weather ? buildWeather(def, S, {height: hAt, snd: o.snd}) : null; if (wth) root.add(wth.group);
  const hemiI = hemi.intensity, sunI = sun.intensity, focus0 = new THREE.Vector3();
  vegU.vWind.value = def.wind.strength;
  return {
    id: def.id, def, group: root, size: S, height: hAt, slopeAt, waterLevel: level, isWater: (x, z) => hasWater && hAt(x, z) < level,
    metalAt, nodes, vents, starts, vegCount,
    sky: {top: new THREE.Color(sk.top), horizon: new THREE.Color(sk.horizon), bottom: new THREE.Color(sk.bottom ?? sk.horizon)}, fog,
    light: {dir: sunDir.clone(), color: new THREE.Color(sk.sunCol), intensity: sunI, ambient: {sky: new THREE.Color(sk.hemiSky), ground: new THREE.Color(sk.hemiGround), intensity: hemiI}, elevation: sk.sunEl, azimuth: sk.sunAz},
    wind: {...def.wind}, energy: {...def.energy}, gravity: def.gravity ?? 1, sun, hemi,
    apply(scene) { scene.fog = fog; scene.background = new THREE.Color(sk.fogCol ?? sk.horizon); },
    update(dt, t, focus = focus0) {
      vegU.vTime.value = t; vegU.vWind.value = def.wind.strength; tmat.userData.u.tQ.value.w = t;
      if (wmat) wmat.uniforms.uTime.value = t;
      if (skyG) { skyG.userData.mat.uniforms.time.value = t; if (skyG.userData.clouds) for (const c of skyG.userData.clouds) c.rotation.y = t * .004; }
      for (const s of steamMats) s.uniforms.t.value = t;
      for (const ic of icons) { ic.position.y = Math.sin(t * 2) * .8; }
      if (wth) {
        wth.update(dt, t, focus);
        const f = wth.flash; hemi.intensity = hemiI * (1 + f * 2.5); sun.intensity = sunI * (1 + f * 1.5);
        if (skyG) skyG.userData.mat.uniforms.flash.value = f * .55;
      }
    },
    dispose() {
      root.traverse(ob => {
        if (ob.geometry && !ob.geometry.userData.keep && !ob.isInstancedMesh) ob.geometry.dispose();
        if (ob.isInstancedMesh && ob.name !== 'keep') ob.dispose?.();
        const mm = ob.material; if (mm && !mm.userData?.shared && (ob === terrain || ob.name === 'water' || ob.name === 'skirt' || ob.isSprite)) { mm.map?.dispose(); mm.dispose(); }
      });
      wmat?.userData.ht?.dispose();
      root.removeFromParent();
    }
  };
}

function buildSkirt(H, N, S, base, pal, level, water) {
  const W = N + 1, half = S / 2, step = S / N, g = new THREE.Group(); g.name = 'skirt';
  const rows = [0, .03, .22, .45, .7, 1], cols = [pal.skirtTop ?? pal.dirt, pal.skirtTop ?? pal.dirt, pal.rock, pal.rock2, pal.rock, pal.skirtBot ?? 0x2a2420].map(c => new THREE.Color(c));
  const edges = [i => [i, 0, 0, -1], i => [N, i, 1, 0], i => [N - i, N, 0, 1], i => [0, N - i, -1, 0]];
  const pos = [], col = [], idx = [], wpos = [], widx = [];
  for (const e of edges) {
    const b0 = pos.length / 3, w0 = wpos.length / 3;
    for (let k = 0; k <= N; k++) {
      const [i, j] = e(k), x = -half + i * step, z = -half + j * step, top = H[j * W + i];
      rows.forEach((r, ri) => { const y = r < .04 ? top - r * 40 : lerp(top - 1.2, base, r); pos.push(x, y, z); col.push(cols[ri].r, cols[ri].g, cols[ri].b); });
      if (level != null) { wpos.push(x, level, z, x, Math.min(top, level), z); }
    }
    const R = rows.length;
    for (let k = 0; k < N; k++) for (let r = 0; r < R - 1; r++) { const a = b0 + k * R + r, b = a + R; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    if (level != null) for (let k = 0; k < N; k++) { const a = w0 + k * 2, b = a + 2; widx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sg.setIndex(idx); sg.computeVertexNormals();
  const sm2 = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide});
  const sk = new THREE.Mesh(sg, sm2); sk.name = 'skirt'; g.add(sk);
  if (level != null) {
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wg.setIndex(widx);
    const wm = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({color: water.style === 'lava' ? 0xd8400c : water.deep, transparent: water.style !== 'lava', opacity: .62, side: THREE.DoubleSide, depthWrite: false}));
    wm.name = 'skirt'; wm.renderOrder = 3; g.add(wm);
  }
  return g;
}

function steam(vents, wind, mats) {
  const n = 36, geo = new THREE.BufferGeometry(), p = [], s = [];
  for (const v of vents) for (let i = 0; i < n; i++) { p.push(v.x, v.y, v.z); s.push(i / n + Math.random() * .02); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {t: {value: 0}, wd: {value: new THREE.Vector2(Math.sin(wind.dir), Math.cos(wind.dir)).multiplyScalar(wind.strength * 8)}},
    vertexShader: `uniform float t; uniform vec2 wd; attribute float aS; varying float vL;
void main(){ float l = fract(t * .22 + aS); vL = l; vec3 p = position + vec3(sin(aS * 91.) * 1.5 * l + wd.x * l, l * 20., cos(aS * 57.) * 1.5 * l + wd.y * l);
  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = (2.5 + l * 8.) * 300. / max(-mv.z, 1.); }`,
    fragmentShader: `varying float vL; void main(){ vec2 q = gl_PointCoord - .5; float r = length(q); if (r > .5) discard;
  float shade = step(.0, -q.x - q.y) * .12; gl_FragColor = vec4(vec3(.95 - shade), (1. - vL) * .75 * (1. - smoothstep(.35, .5, r))); }`
  });
  mats.push(mat); const P = new THREE.Points(geo, mat); P.frustumCulled = false; P.renderOrder = 6; return P;
}
