// Sky dome, clouds, sky bodies and weather (rain, storm lightning, snow, sand, ash, spores, leaves). Owned by the level agent.
import * as THREE from 'three';
import {skyMaterial, pointsMaterial, rainMaterial, vegMaterial, vegOutline} from './map_shaders.js';
import {rng} from './map_noise.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

export function buildSky(def, size, sunDir) {
  const g = new THREE.Group(); g.name = 'sky';
  const sm = skyMaterial(def.sky); sm.uniforms.sunDir.value.copy(sunDir);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(size * 3, 32, 16), sm); dome.renderOrder = -10; dome.frustumCulled = false; g.add(dome);
  const R = rng(def.seed + 5);
  // sky bodies: planets / moons / rings
  for (const b of def.sky.bodies || []) {
    const dir = new THREE.Vector3(Math.sin(b.az) * Math.cos(b.el), Math.sin(b.el), Math.cos(b.az) * Math.cos(b.el)), d = size * 2.6;
    const bm = new THREE.Mesh(new THREE.SphereGeometry(b.r * size, 32, 20), new THREE.MeshToonMaterial({color: b.color, emissive: new THREE.Color(b.color).multiplyScalar(b.glow ?? .25), fog: false}));
    bm.position.copy(dir.multiplyScalar(d)); g.add(bm);
    if (b.ring) { const rg = new THREE.Mesh(new THREE.RingGeometry(b.r * size * 1.4, b.r * size * 2.2, 64), new THREE.MeshBasicMaterial({color: b.ring, side: THREE.DoubleSide, transparent: true, opacity: .7, fog: false})); rg.position.copy(bm.position); rg.rotation.set(1.2, .3, .4); g.add(rg); }
  }
  // clouds: soft toon blobs in a ring outside the map
  const cl = def.sky.clouds;
  if (cl && cl.n) {
    const geo = new THREE.IcosahedronGeometry(1, 2), mat = new THREE.MeshToonMaterial({color: cl.color, gradientMap: vegMaterial('toon', 0).gradientMap, emissive: new THREE.Color(cl.color).multiplyScalar(.25)});
    const n = cl.n * 5, im = new THREE.InstancedMesh(geo, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    let k = 0;
    for (let i = 0; i < cl.n; i++) {
      const a = R() * Math.PI * 2, r = size * Math.max(1.25, cl.inner ?? 1.25) + R() * size * .9, cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = (cl.y ?? .25) * size + R() * size * .12, sc = size * .024 * (cl.scale ?? 1);
      for (let j = 0; j < 5; j++) { const s = sc * (1.6 - Math.abs(j - 2) * .3) * (.7 + R() * .5); m.compose(new THREE.Vector3(cx + (j - 2) * sc * 1.5, cy + R() * sc * .5, cz + (R() - .5) * sc * 1.5), q, new THREE.Vector3(s * 1.3, s * .7, s)); im.setMatrixAt(k++, m); }
    }
    im.frustumCulled = false; g.add(im);
    const og = geo.clone(); og.deleteAttribute('uv'); og.deleteAttribute('normal'); const olg = mergeVertices(og); olg.computeVertexNormals();
    const ol = new THREE.InstancedMesh(olg, vegOutline(0, .022), n);
    ol.instanceMatrix = im.instanceMatrix; ol.frustumCulled = false; g.add(ol);
    g.userData.clouds = [im, ol];
  }
  g.userData.mat = sm; g.userData.dome = dome;
  return g;
}

// weather: returns {group, update(dt, t, focus), flash}
export function buildWeather(def, size, ctx) {
  const g = new THREE.Group(); g.name = 'weather';
  const w = def.weather, R = rng(def.seed + 9), sys = [];
  const box = [Math.min(size, 340), 150, Math.min(size, 340)];
  const pts = (n, o) => {
    const geo = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = (R() - .5) * box[0]; p[i * 3 + 1] = R() * box[1]; p[i * 3 + 2] = (R() - .5) * box[2]; s[i] = R(); }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    const m = pointsMaterial({box, ...o}), P = new THREE.Points(geo, m); P.frustumCulled = false; P.renderOrder = 5; g.add(P); sys.push(m); return P;
  };
  const rain = (n, op, speed) => {
    const geo = new THREE.BufferGeometry(), p = new Float32Array(n * 6), e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = (R() - .5) * box[0], y = R() * box[1], z = (R() - .5) * box[2]; p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('aEnd', new THREE.BufferAttribute(e, 1));
    const m = rainMaterial({box, color: 0xc8d6e6, vel: [def.wind.strength * 18 * Math.sin(def.wind.dir), -speed, def.wind.strength * 18 * Math.cos(def.wind.dir)], len: 3.2, opacity: op});
    const L = new THREE.LineSegments(geo, m); L.frustumCulled = false; L.renderOrder = 5; g.add(L); sys.push(m);
  };
  const wx = Math.sin(def.wind.dir) * def.wind.strength, wz = Math.cos(def.wind.dir) * def.wind.strength;
  if (w === 'rain') rain(3500, .45, 70);
  if (w === 'storm') rain(6000, .55, 95);
  if (w === 'snow') pts(4000, {color: 0xffffff, vel: [wx * 6, -7, wz * 6], size: def.look?.wsize ?? .6, wobble: 2, opacity: .95});
  if (w === 'sand') { pts(5000, {color: 0xe2b77a, color2: 0xc9925a, vel: [wx * 45, -2, wz * 45], size: .45, wobble: 3, opacity: .7}); }
  if (w === 'ash') { pts(1800, {color: 0xff7a2e, color2: 0xffc04a, vel: [wx * 4, 6, wz * 4], size: .45, wobble: 2.5, opacity: 1, add: true}); pts(2500, {color: 0x55504c, vel: [wx * 5, -3, wz * 5], size: .4, wobble: 2, opacity: .8}); }
  if (w === 'spores') pts(1400, {color: def.sporeCol ?? 0xc6ff6a, color2: def.sporeCol2 ?? 0x7ffff0, vel: [wx * 2, .8, wz * 2], size: .55, wobble: 4, opacity: 1, add: true});
  if (w === 'leaves') pts(1600, {color: 0xe8862a, color2: 0xc8402a, vel: [wx * 6, -3.5, wz * 6], size: .6, wobble: 3, opacity: 1});
  if (w === 'fireflies') pts(900, {color: 0xd8ff6a, color2: 0xffe27a, vel: [0, .3, 0], size: .5, wobble: 5, opacity: 1, add: true});
  // lightning
  let bolt = null, flash = 0, next = 2 + R() * 3, boltLife = 0;
  const boltMat = new THREE.MeshBasicMaterial({color: 0xe8f2ff, toneMapped: false, side: THREE.DoubleSide, transparent: true});
  function strike(focus) {
    if (bolt) { g.remove(bolt); bolt.geometry.dispose(); }
    const pos = [], x0 = focus.x + (Math.random() - .5) * size * .8, z0 = focus.z + (Math.random() - .5) * size * .8, gy = ctx.height(x0, z0);
    const seg = (a, b, wdt) => { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, px = -dz / l * wdt, pz = dx / l * wdt;
      pos.push(a.x - px, a.y, a.z - pz, a.x + px, a.y, a.z + pz, b.x + px, b.y, b.z + pz, a.x - px, a.y, a.z - pz, b.x + px, b.y, b.z + pz, b.x - px, b.y, b.z - pz,
        a.x, a.y, a.z - wdt, a.x, a.y, a.z + wdt, b.x, b.y, b.z + wdt, a.x, a.y, a.z - wdt, b.x, b.y, b.z + wdt, b.x, b.y, b.z - wdt); };
    const branch = (a, steps, dy, wdt, depth) => {
      let p = a.clone();
      for (let i = 0; i < steps && p.y > gy; i++) {
        const q = p.clone().add(new THREE.Vector3((Math.random() - .5) * 14, -dy * (.6 + Math.random() * .6), (Math.random() - .5) * 14)); if (q.y < gy) q.y = gy;
        seg(p, q, wdt); if (depth < 2 && Math.random() < .22) branch(q, 4, dy * .8, wdt * .5, depth + 1); p = q;
      }
    };
    branch(new THREE.Vector3(x0 + (Math.random() - .5) * 30, gy + 150, z0 + (Math.random() - .5) * 30), 30, 9, .55, 0);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bolt = new THREE.Mesh(geo, boltMat); bolt.frustumCulled = false; g.add(bolt); boltLife = .35; flash = 1;
    const snd = ctx.snd; if (snd && snd.on && snd.ctx) setTimeout(() => snd.thunder ? snd.thunder({p: new THREE.Vector3(x0, gy, z0)}) : snd.boom(.5 + Math.random() * .4), 300 + Math.random() * 900);
  }
  return {
    group: g,
    get flash() { return flash; },
    // camD: distance of the camera; seen from far above the box of rain or snow would show as a patch, so it fades out
    update(dt, t, focus, camD = 0) {
      const near = 1 - Math.max(0, Math.min(1, (camD - 260) / 160)); for (const p of g.children) if (p.isPoints || p.isLineSegments) { const u = p.material.uniforms.op; p.userData.op ??= u.value; u.value = p.userData.op * near; p.visible = near > .01; }
      for (const m of sys) { m.uniforms.t.value = t; m.uniforms.ctr.value.set(focus.x, focus.y + box[1] * .35, focus.z); }
      if (w === 'storm') {
        next -= dt; if (next < 0) { strike(focus); next = 2.5 + Math.random() * 5; }
        flash = Math.max(0, flash - dt * 3.2); if (boltLife > 0) { boltLife -= dt; boltMat.opacity = (boltLife > .2 || (boltLife > .08 && boltLife < .14)) ? 1 : .15; if (boltLife <= 0 && bolt) bolt.visible = false; }
        if (flash > 0 && flash < .5 && Math.random() < .04) flash = .7;
      }
    }
  };
}
