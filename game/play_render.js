// Playtest renderer: draws the sim state (instanced models, rings, beams, wrecks, fog of war, 2D overlay)
// and turns sim events into fx.js effects and sounds. Reads the sim, never changes game rules.
import * as THREE from 'three';
import {treeMeshes} from './play_world.js';

const V3 = THREE.Vector3, tmpV = new V3(), tmpV2 = new V3(), Mb = new THREE.Matrix4(), Mp = new THREE.Matrix4(), Mr = new THREE.Matrix4(), Ms = new THREE.Matrix4();
const Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new V3(), Pv = new V3();
const WHITE = new THREE.Color(1, 1, 1), FRAME = new THREE.Color(.45, 1, .62), WRECK = new THREE.Color(.2, .19, .18), UPG = new THREE.Color(1, 1, 1);
const TEAMCOL = ['#3fd0ff', '#ff4d4d', '#ffd34d', '#9dff5a'];
const wrapA = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };

export class View {
  constructor(o) {
    Object.assign(this, o); // renderer, scene, camera, sim, bank, fx, snd, team, overlay (canvas), worldLoad
    const s = this.sim;
    this.rs = new Map(); this.screen = new Map(); this.selected = new Set(); this.hover = 0; this.reveal = false; this.time = 0;
    // team / selection rings
    const rg = new THREE.RingGeometry(.82, 1, 32).rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(rg, new THREE.MeshBasicMaterial({transparent: true, opacity: .85, depthWrite: false, toneMapped: false}), 700);
    this.rings.frustumCulled = false; this.rings.count = 0; this.rings.renderOrder = 3; this.rings.setColorAt(0, WHITE); this.scene.add(this.rings);
    // nano beams
    const bg = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5);
    this.beams = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}), 200);
    this.beams.frustumCulled = false; this.beams.count = 0; this.beams.setColorAt(0, WHITE); this.scene.add(this.beams);
    // trees (fallback map features)
    this.trees = treeMeshes((this.worldLoad.trees || []).map(t => ({...t, y: s.surf(t.x, t.z)}))); this.scene.add(this.trees.group);
    // fog of war plane following the terrain
    this.fogTex = new THREE.DataTexture(new Uint8Array(s.fogN * s.fogN * 4), s.fogN, s.fogN, THREE.RGBAFormat);
    this.fogTex.magFilter = this.fogTex.minFilter = THREE.LinearFilter; this.fogTex.needsUpdate = true;
    const n = 128, fg = new THREE.PlaneGeometry(s.w.size, s.w.size, n, n).rotateX(-Math.PI / 2), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i); fp.setY(i, Math.max(0, s.ground(x, z)) + 3); }
    { const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); } // texture row 0 = smallest z
    fg.translate(s.w.x0 + s.w.size / 2, 0, s.w.z0 + s.w.size / 2);
    this.fogMesh = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({map: this.fogTex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}));
    this.fogMesh.renderOrder = 4; this.fogMesh.frustumCulled = false; this.scene.add(this.fogMesh);
    this.fogT = 0; this.ctx = this.overlay.getContext('2d');
    this.lastSnd = {};
  }
  dispose() {
    for (const o of [this.rings, this.beams, this.fogMesh, this.trees.group]) { this.scene.remove(o); o.geometry?.dispose?.(); }
    this.fogTex.dispose();
  }
  setReveal(v) { this.reveal = v; this.fogMesh.visible = !v; }
  vis(e) { return this.reveal ? 2 : this.sim.detect(this.team, e); }
  // interpolated world position of an entity
  pos(e, a, out = new V3()) {
    const x = e.px + (e.x - e.px) * a, z = e.pz + (e.z - e.pz) * a;
    return out.set(x, e.y, z);
  }
  st(e) { let r = this.rs.get(e.id); if (!r) this.rs.set(e.id, r = {aim: 0, ry: e.yaw, bank: 0, y: e.y, born: this.time}); return r; }
  muzzle(e, out = new V3()) {
    const r = this.rs.get(e.id), p = this.bank.proto(e.type, e.f), m = p.muzzles[0];
    if (!r || !r.body || !m) return out.set(e.x, e.y + (e.def.size || 4) * .45, e.z);
    out.copy(m.p); out.applyMatrix4(m.pivot && r.pivot ? r.pivot : r.body); return out;
  }

  frame(dt, alpha) {
    this.time += dt; const s = this.sim, bank = this.bank;
    bank.begin(); let nr = 0, nb = 0;
    const rings = this.rings, beams = this.beams, col = new THREE.Color();
    this.screen.clear();
    const cam = this.camera, w = this.overlay.width, h = this.overlay.height;
    for (const e of s.list) {
      if (!e.alive) continue;
      const v = this.vis(e); if (v < 2) { if (v === 1) this.screen.set(e.id, this.project(e, alpha, 0, w, h, true)); continue; }
      const d = e.def, p = bank.proto(e.type, e.f), r = this.st(e);
      this.pos(e, alpha, Pv);
      // smooth visual yaw / altitude
      r.ry += wrapA(e.yaw - r.ry) * Math.min(1, dt * 12);
      let pitch = 0, roll = 0, bob = 0;
      if (d.domain === 'air') { r.bank += ((e.bank || 0) * .7 - r.bank) * Math.min(1, dt * 4); roll = -r.bank; if (e.built < 1) Pv.y = s.surf(e.x, e.z) + 3; }
      else if (d.kind === 'unit' && e.speedNow > .5 && d.domain === 'land' && /bot|commander|titan/.test(e.type)) bob = Math.abs(Math.sin(this.time * 7 + e.id)) * .25;
      else if (d.domain === 'sea' || d.domain === 'sub') { roll = Math.sin(this.time * .9 + e.id) * .025; }
      E.set(pitch, r.ry, roll); Q.setFromEuler(E);
      let sy = 1; const k = e.built;
      if (k < 1) sy = .08 + .92 * k;
      S.set(p.s, p.s * sy, p.s); Pv.y += p.yOff * sy + bob;
      Mb.compose(Pv, Q, S); r.body = r.body || new THREE.Matrix4(); r.body.copy(Mb);
      // pivot (turret / solar yaw / turbine yaw)
      let piv = null;
      if (p.hasPivot) {
        let want = r.aim;
        if (p.isYaw) { if (d.solar && e.sun) want = (e.sun.az - e.yaw); else if (d.wind) want = (e.turbine + Math.PI - e.yaw); }
        else if (e.wt?.[0] && s.get(e.wt[0])) want = e.aim - e.yaw; else if (d.kind === 'building') want = r.aim + dt * .15; else want = 0;
        r.aim += wrapA(want - r.aim) * Math.min(1, dt * (p.isYaw ? 2 : 6));
        Mr.makeRotationY(r.aim); Mp.multiplyMatrices(Mb, p.pivotM).multiply(Mr); r.pivot = r.pivot || new THREE.Matrix4(); r.pivot.copy(Mp); piv = Mp;
      }
      col.copy(k < 1 ? FRAME : WHITE);
      if (e.upgrade) col.setRGB(.8 + .2 * Math.sin(this.time * 6), 1, .85 + .15 * Math.sin(this.time * 6));
      if (this.time - (e.flashT || -9) < .12) col.setRGB(1.6, 1.4, 1.2);
      bank.add(p, Mb, piv, col);
      // rings for units
      if (nr < 700 && (d.kind === 'unit' || this.selected.has(e.id))) {
        const sel = this.selected.has(e.id), rr = Math.max(2.5, p.r * (d.kind === 'building' ? 1.05 : .75)) * (sel ? 1.1 : 1);
        const gy = d.domain === 'air' ? s.surf(e.x, e.z) + .4 : d.domain === 'sub' ? .3 : Math.max(e.y, d.domain === 'sea' ? 0 : -999) + .35;
        Ms.compose(tmpV.set(Pv.x, gy, Pv.z), Q.identity(), S.set(rr, 1, rr)); rings.setMatrixAt(nr, Ms);
        rings.setColorAt(nr++, col.set(sel ? '#7dff8a' : TEAMCOL[e.team] || '#fff'));
      }
      // nanolathe beams
      if (e.nanoOn && nb < 200 && (d.builder || d.factory || d.commander)) {
        const tg = e.nanoF ? s.features.get(e.nanoF) : s.get(e.nanoT);
        if (tg) {
          const a = this.muzzle(e, tmpV), b = tmpV2.set(tg.x, (tg.y ?? 0) + (tg.def ? Math.max(2, (tg.def.size || 6) * .3 * Math.max(.2, tg.built ?? 1)) : 2), tg.z);
          if (d.factory) a.set(e.x, e.y + (d.size || 16) * .5, e.z);
          b.x += Math.sin(this.time * 9 + e.id) * 1.5; b.z += Math.cos(this.time * 7 + e.id) * 1.5;
          const L = a.distanceTo(b); if (L > .5) {
            Q.setFromUnitVectors(tmpV2.set(0, 0, 1), b.clone().sub(a).normalize()); const wd = .22 + .08 * Math.sin(this.time * 30 + e.id);
            Ms.compose(a, Q, S.set(wd, wd, L)); beams.setMatrixAt(nb, Ms); beams.setColorAt(nb++, col.set(e.f === 'v' ? 0xff9a4a : 0x8ff0ff));
          }
        }
      }
      this.screen.set(e.id, this.project(e, alpha, p.h, w, h, false));
    }
    // wrecks
    for (const f of s.features.values()) {
      if (f.kind !== 'wreck' || !this.reveal && !this.sim.teams[this.team].seen[s.cell(f.x, f.z)]) continue;
      const p = bank.proto(f.src, f.f); E.set(.12, f.yaw || 0, .08); Q.setFromEuler(E);
      const y = Math.max(s.ground(f.x, f.z), -6) + p.yOff - .6; S.set(p.s, p.s * .7, p.s);
      Mb.compose(tmpV.set(f.x, y, f.z), Q, S); bank.add(p, Mb, p.hasPivot ? Mp.multiplyMatrices(Mb, p.pivotM) : null, WRECK);
    }
    bank.end();
    rings.count = nr; rings.instanceMatrix.needsUpdate = true; if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    beams.count = nb; beams.instanceMatrix.needsUpdate = true; if (beams.instanceColor) beams.instanceColor.needsUpdate = true;
    if ((this.fogT -= dt) <= 0) { this.fogT = .25; this.updateFog(); }
    for (const id of this.rs.keys()) if (!s.ents.has(id)) this.rs.delete(id);
  }
  project(e, a, hgt, w, h, blip) {
    this.pos(e, a, tmpV); tmpV.y += hgt; tmpV.project(this.camera);
    const on = tmpV.z < 1 && tmpV.x > -1.1 && tmpV.x < 1.1 && tmpV.y > -1.1 && tmpV.y < 1.1;
    const x = (tmpV.x * .5 + .5) * w, y = (-tmpV.y * .5 + .5) * h;
    this.pos(e, a, tmpV2); tmpV2.project(this.camera);
    const gx = (tmpV2.x * .5 + .5) * w, gy = (-tmpV2.y * .5 + .5) * h;
    const dist = this.camera.position.distanceTo(this.pos(e, a, tmpV));
    const rpx = Math.max(6, (e.def.size || 6) * .7 / dist * h * 1.2);
    return {x, y, gx, gy, r: rpx, on, blip};
  }
  updateFog() {
    const s = this.sim, t = s.teams[this.team], d = this.fogTex.image.data, N = s.fogN;
    for (let i = 0; i < N * N; i++) { const a = t.vis[i] ? 0 : t.seen[i] ? 110 : 215; d[i * 4] = 8; d[i * 4 + 1] = 12; d[i * 4 + 2] = 20; d[i * 4 + 3] = a; }
    this.fogTex.needsUpdate = true;
  }
  // ---------- 2D overlay: health bars, blips, drag box, waypoints ----------
  drawOverlay(ui) {
    const c = this.ctx, w = this.overlay.width, h = this.overlay.height, s = this.sim; c.clearRect(0, 0, w, h);
    const dpr = this.overlay.width / Math.max(1, this.overlay.clientWidth);
    c.save(); c.scale(1, 1);
    for (const [id, p] of this.screen) {
      if (!p.on) continue; const e = s.ents.get(id); if (!e) continue;
      if (p.blip) { c.fillStyle = e.layer === 'sub' ? '#6fd8ff' : '#ff5050'; c.beginPath(); c.arc(p.gx, p.gy, 3 * dpr, 0, 7); c.fill(); continue; }
      const sel = this.selected.has(id), dmg = e.hp < e.def.hp * .999, show = sel || id === this.hover || (dmg && e.team === this.team) || (dmg && this.time - (e.lastHitR || 0) < 4) || e.built < 1 || e.upgrade;
      if (!show) continue;
      const bw = Math.max(18, Math.min(70, p.r * 2)) * (e.def.kind === 'building' ? 1.2 : 1), x = p.x - bw / 2, y = p.y - 8 * dpr;
      const f = Math.max(0, e.hp / e.def.hp);
      c.fillStyle = 'rgba(8,10,14,.75)'; c.fillRect(x - 1, y - 1, bw + 2, 5 * dpr + 2);
      c.fillStyle = f > .6 ? '#5ef07a' : f > .3 ? '#ffd24a' : '#ff4a3a'; c.fillRect(x, y, bw * f, 5 * dpr);
      const prog = e.built < 1 ? e.built : e.upgrade ? e.upgrade.p : e.def.factory && e.prod ? s.get(e.prod)?.built : null;
      if (prog != null) { c.fillStyle = 'rgba(8,10,14,.75)'; c.fillRect(x - 1, y + 6 * dpr, bw + 2, 4 * dpr); c.fillStyle = e.upgrade ? '#d58cff' : '#6fd8ff'; c.fillRect(x, y + 6 * dpr + 1, bw * prog, 3 * dpr - 1); }
      if (sel && e.def.kind === 'unit' && e.orders.length) {
        c.strokeStyle = 'rgba(125,255,138,.55)'; c.lineWidth = 1.5 * dpr; c.setLineDash([5 * dpr, 4 * dpr]); c.beginPath(); c.moveTo(p.gx, p.gy);
        for (const o of e.orders.slice(0, 6)) { const tx = o.x ?? s.get(o.target)?.x ?? s.features.get(o.fid)?.x, tz = o.z ?? s.get(o.target)?.z ?? s.features.get(o.fid)?.z; if (tx == null) continue; tmpV.set(tx, Math.max(0, s.ground(tx, tz)), tz).project(this.camera); c.lineTo((tmpV.x * .5 + .5) * w, (-tmpV.y * .5 + .5) * h); }
        c.stroke(); c.setLineDash([]);
      }
      if (sel && e.def.factory && e.rally) {
        tmpV.set(e.rally.x, Math.max(0, s.ground(e.rally.x, e.rally.z)), e.rally.z).project(this.camera);
        const rx = (tmpV.x * .5 + .5) * w, ry = (-tmpV.y * .5 + .5) * h;
        c.strokeStyle = 'rgba(255,210,74,.7)'; c.lineWidth = 1.5 * dpr; c.beginPath(); c.moveTo(p.gx, p.gy); c.lineTo(rx, ry); c.stroke();
        c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(rx, ry, 4 * dpr, 0, 7); c.fill();
      }
    }
    if (ui?.box) { const b = ui.box; c.strokeStyle = '#7dff8a'; c.lineWidth = 1.5 * dpr; c.fillStyle = 'rgba(125,255,138,.1)'; c.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); c.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); }
    if (ui?.cursorText) { c.font = `${12 * dpr}px system-ui,sans-serif`; c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.strokeText(ui.cursorText, ui.mx + 14 * dpr, ui.my + 20 * dpr); c.fillText(ui.cursorText, ui.mx + 14 * dpr, ui.my + 20 * dpr); }
    c.restore();
  }

  // ---------- sim events -> effects ----------
  events(list, fast) {
    const s = this.sim, fx = this.fx;
    const focus = this.focus || new V3(), range = this.fxRange || 600;
    const near = p => this.reveal || (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2 < range * range;
    const seen = (x, z) => this.reveal || s.teams[this.team].vis[s.cell(x, z)];
    for (const ev of list) {
      try {
        if (ev.k === 'msg') { if (ev.team === this.team || ev.team == null || ev.kind === 'bad') this.onMsg?.(ev.text, ev.kind); continue; }
        if (ev.k === 'over') { this.onOver?.(ev.winner); continue; }
        if (ev.k === 'built' && ev.team === this.team) { this.onMsg?.(`${s.get(ev.id)?.def.label || ev.type} complete`, 'good'); continue; }
        if (ev.k === 'unfeature') { const f = this.featureIdx?.get(ev.id); if (f != null) this.trees.hide(f); continue; }
        if (ev.k === 'treeburn') { const f = this.featureIdx?.get(ev.id); if (f != null) this.trees.burn(f); continue; }
        if (fast) continue;
        if (ev.k === 'shot') this.shot(ev, near, seen);
        else if (ev.k === 'die') {
          if (ev.silent || !near(ev) || !seen(ev.x, ev.z)) continue;
          const p = new V3(ev.x, ev.y, ev.z), sc = Math.min(5, Math.max(.6, ev.size / 8));
          if (ev.domain === 'air') { fx.explode(p, sc, {air: true}); }
          else if (ev.domain === 'sub') { fx.uwBlast ? fx.uwBlast(p, sc * 1.5) : fx.splash(p, sc); }
          else if (ev.domain === 'sea') { fx.explode(p.setY(1.5), sc); fx.splash(p, sc); }
          else if (s.get(ev.id) == null && ev.domain && ev.domain.includes('building') && fx.buildingDestroy) fx.buildingDestroy(p, ev.size);
          else if (ev.size > 10 && fx.unitWreck) fx.unitWreck(p, sc * .8, {dur: 8}); else fx.explode(p.setY(p.y + 1), sc);
        } else if (ev.k === 'bigboom') { if (near(ev)) { const p = new V3(ev.x, ev.y + 2, ev.z); fx.explode(p, Math.min(6, ev.aoe / 25)); fx.shockwave?.(p, ev.aoe / 30); } }
      } catch (e) { console.warn('fx event failed', ev.k, e); }
    }
  }
  sound(name, p, gap = .05) {
    const t = this.time; if (t - (this.lastSnd[name] || -9) < gap) return false; this.lastSnd[name] = t;
    const sn = this.fx.snd; if (typeof sn[name] === 'function') try { sn[name]({p}); } catch (e) { /* sound is optional */ }
    return true;
  }
  shot(ev, near, seen) {
    const s = this.sim, fx = this.fx, src = s.get(ev.src); if (!near(ev.to) && !(src && near(src))) return;
    if (!seen(ev.to.x, ev.to.z) && !(src && seen(src.x, src.z))) return;
    const from = src ? this.muzzle(src, new V3()) : new V3(ev.from.x, ev.from.y, ev.from.z);
    const to = new V3(ev.to.x, ev.to.y, ev.to.z), ty = ev.type, dir = to.clone().sub(from).normalize(), dist = from.distanceTo(to), T = ev.T;
    const sc = Math.min(4, Math.max(.6, (ev.aoe || 4) / 9 + ev.dmg / 600));
    const tgt = s.get(ev.tgt), tgtPos = () => tgt && tgt.alive ? new V3(tgt.x, tgt.y, tgt.z) : to;
    const later = (d, f) => d > 0 ? fx.after(d, f) : f();
    later(ev.delay || 0, () => {
      if (/^mg|machine|gatling|minigun/.test(ty)) { fx.muzzle(from, dir, .35, {noDust: true}); fx.bullet(from, to, Math.max(60, dist / Math.max(.05, T))); this.sound('shot', from, .07); }
      else if (/flak/.test(ty)) { fx.muzzle(from, dir, .8, {noDust: true}); const b = to.clone().add(new V3((Math.random() - .5) * 8, (Math.random() - .5) * 5, (Math.random() - .5) * 8)); fx.bullet(from, b, 260, {col: 0xffb050, w: .11, len: 4, onHit: p => fx.flak(p)}); this.sound('flakGun', from, .12); }
      else if (/beam|laser/.test(ty)) { if (fx.laser) fx.laser(from, tgtPos, {dur: ev.dmg > 1000 ? .7 : .3, col: src?.f === 'v' ? 0xff7a2e : 0x66e8ff, w: ev.dmg > 1000 ? .45 : .13}); else fx.bullet(from, to, 400); }
      else if (/rail|sniper/.test(ty)) { fx.rail ? fx.rail(from, to, {charge: 0, sc: .9}) : fx.bullet(from, to, 400); }
      else if (/plasma/.test(ty)) { if (fx.plasma) fx.plasma(from, to, {arc: dist > 300, speed: dist / Math.max(.2, T), sc: Math.min(2.5, sc), col: src?.f === 'v' ? 'orange' : 'blue'}); else fx.artillery(from, to, sc, T); }
      else if (/torp/.test(ty)) { from.y = Math.min(from.y, -1.5); const p = fx.torpedo(from, new V3(to.x, Math.min(to.y, -1), to.z), {speed: Math.max(20, dist / Math.max(.3, T))}); void p; }
      else if (/depth/.test(ty)) { fx.depthCharge ? fx.depthCharge(from, to, {T}) : fx.splash(to, 1.5); }
      else if (/bomb/.test(ty)) { fx.bomb(from, new V3(ev.vel.x, -2, ev.vel.z), Math.min(3, sc)); }
      else if (ev.dmg > 5000 || /nuke|strategic/.test(ty) || (s.get(ev.src)?.def.weapons[ev.wi]?.strategic)) { if (fx.strategicStrike) fx.strategicStrike(from, to, {T: Math.max(3, T - 1.8), sc: 5}); else fx.missile(from, to, T, 4); }
      else if (/missile|rocket/.test(ty)) { if (ev.air && fx.aaMissile) fx.aaMissile(from, tgtPos, {sc: .6}); else fx.missile(from, to, T, Math.min(2, sc * .8)); }
      else if (/arty|artillery|howitzer|mortar/.test(ty) || (/shell|cannon/.test(ty) && T > 3)) { if (fx.howitzer) fx.howitzer(from, to, {T, sc: Math.min(3.5, sc + .5)}); else { fx.muzzle(from, dir, 2); fx.artillery(from, to, sc, T); } }
      else { fx.muzzle(from, dir, Math.min(1.4, .5 + ev.dmg / 300)); fx.shell(from, to, Math.min(2, sc * .8), {speed: dist / Math.max(.05, T)}); this.sound('cannon', from, .08); }
    });
    if (tgt) tgt.lastHitR = this.time;
  }
}
