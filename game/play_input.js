// Playtest input: RTS camera, selection, orders, building placement, control groups. Talks to the sim only via commands.
import * as THREE from 'three';

export class Input {
  constructor(o) {
    Object.assign(this, o); // dom, overlay, camera, view, sim, team, bank, scene, cb: {onPause, onSelect, onMode, onMsg, onUpgrade, onSpeed, onFlash}
    const w = this.sim.w;
    this.cam = {x: w.starts[this.team].x, z: w.starts[this.team].z, dist: 150, yaw: 0, pitch: .95};
    const c = {x: w.x0 + w.size / 2, z: w.z0 + w.size / 2}; this.cam.yaw = Math.atan2(this.cam.x - c.x, this.cam.z - c.z);
    this.keys = new Set(); this.mouse = {x: -1, y: -1, in: false}; this.box = null; this.groups = {}; this.mode = null; this.place = null;
    this.lastClick = {t: 0, id: 0}; this.drag = null; this.active = true; this.ghost = null; this.edgePan = true;
    this.ray = new THREE.Raycaster();
    const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); (this.offs ||= []).push(() => el.removeEventListener(ev, fn, opt)); };
    on(this.dom, 'pointerdown', e => this.down(e)); on(window, 'pointermove', e => this.move(e)); on(window, 'pointerup', e => this.up(e));
    on(this.dom, 'wheel', e => { if (!this.active) return; e.preventDefault(); this.cam.dist = Math.max(40, Math.min(w.size * .95, this.cam.dist * (e.deltaY > 0 ? 1.12 : 1 / 1.12))); }, {passive: false});
    on(this.dom, 'contextmenu', e => { if (this.active) e.preventDefault(); });
    on(this.dom, 'pointerleave', () => { this.mouse.in = false; });
    on(window, 'keydown', e => this.key(e, true)); on(window, 'keyup', e => this.key(e, false));
    on(window, 'blur', () => this.keys.clear());
  }
  dispose() { for (const f of this.offs || []) f(); this.clearGhost(); }
  // ---------- camera ----------
  update(dt) {
    const c = this.cam, w = this.sim.w, sp = c.dist * 1.4 * dt; let fx = 0, fz = 0;
    const k = this.keys, sel = this.ownUnitsSelected();
    if (k.has('ArrowUp') || k.has('w')) fz -= 1; if (k.has('ArrowDown') || (k.has('s') && !sel)) fz += 1;
    if (k.has('ArrowLeft') || (k.has('a') && !sel)) fx -= 1; if (k.has('ArrowRight') || k.has('d')) fx += 1;
    if (this.mouse.in && this.edgePan && !this.drag) {
      const r = this.dom.getBoundingClientRect(), m = 12;
      if (this.mouse.x < m) fx -= 1; else if (this.mouse.x > r.width - m) fx += 1;
      if (this.mouse.y < m) fz -= 1; else if (this.mouse.y > r.height - m) fz += 1;
    }
    if (k.has('q')) c.yaw += dt * 1.6; if (k.has('e')) c.yaw -= dt * 1.6;
    const fwdx = -Math.sin(c.yaw), fwdz = -Math.cos(c.yaw); // camera looks along this on the ground
    c.x += (-fz * fwdx - fx * fwdz) * sp; c.z += (-fz * fwdz + fx * fwdx) * sp;
    c.x = Math.max(w.x0, Math.min(w.x0 + w.size, c.x)); c.z = Math.max(w.z0, Math.min(w.z0 + w.size, c.z));
    const pitch = c.pitch * (.75 + .3 * Math.min(1, c.dist / 500)), gy = Math.max(0, this.sim.ground(c.x, c.z));
    this.camGround = gy + ((this.camGround ?? gy) - gy) * Math.exp(-dt * 4);
    const cam = this.camera;
    cam.position.set(c.x + Math.sin(c.yaw) * Math.cos(pitch) * c.dist, this.camGround + Math.sin(pitch) * c.dist, c.z + Math.cos(c.yaw) * Math.cos(pitch) * c.dist);
    cam.lookAt(c.x, this.camGround, c.z); cam.far = Math.max(2500, w.size * 3); cam.near = Math.max(.5, c.dist / 300); cam.updateProjectionMatrix();
    if (this.place && this.mouse.in) this.updateGhost();
  }
  jump(x, z) { this.cam.x = x; this.cam.z = z; }
  // world point under a screen pixel (CSS px), by ray-marching the height field
  pick(px, py) {
    const r = this.dom.getBoundingClientRect(), ndc = new THREE.Vector2(px / r.width * 2 - 1, -(py / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera); const o = this.ray.ray.origin, d = this.ray.ray.direction, s = this.sim;
    let t = 0, prev = 0, hit = false; const maxT = this.cam.dist * 8 + 2000;
    for (let i = 0; i < 700 && t < maxT; i++) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y <= Math.max(0, s.ground(x, z))) { let a = prev, b = t; for (let j = 0; j < 12; j++) { const m = (a + b) / 2; if (o.y + d.y * m <= Math.max(0, s.ground(o.x + d.x * m, o.z + d.z * m))) b = m; else a = m; } t = b; hit = true; break; }
      prev = t; t += Math.max(1.5, t * .01);
    }
    if (!hit) return null;
    return {x: o.x + d.x * t, z: o.z + d.z * t};
  }
  pickEntity(px, py) {
    const dpr = this.overlay.width / Math.max(1, this.overlay.clientWidth), x = px * dpr, y = py * dpr; let best = null, bd = 1e9;
    for (const [id, p] of this.view.screen) {
      if (!p.on || p.blip) continue;
      const cx = (p.x + p.gx) / 2, cy = (p.y + p.gy) / 2, rr = Math.max(p.r, Math.abs(p.gy - p.y) / 2) + 6 * dpr;
      const d = Math.hypot(x - cx, y - cy); if (d < rr && d < bd) { bd = d; best = id; }
    }
    return best ? this.sim.get(best) : null;
  }
  pickFeature(g) { let best = null, bd = 1e9; for (const f of this.sim.features.values()) { const d = Math.hypot(f.x - g.x, f.z - g.z); if (d < (f.r || 4) + 4 && d < bd) { bd = d; best = f; } } return best; }
  sel() { return [...this.view.selected].map(id => this.sim.get(id)).filter(Boolean); }
  ownUnitsSelected() { return this.sel().some(e => e.team === this.team && e.def.kind === 'unit'); }
  setSelection(ids) { this.view.selected = new Set(ids); this.cb.onSelect?.(); }
  // ---------- pointer ----------
  local(e) { const r = this.dom.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top, inside: e.clientX >= r.left && e.clientY >= r.top && e.clientX <= r.right && e.clientY <= r.bottom}; }
  down(e) {
    if (!this.active || this.paused?.()) return; const p = this.local(e);
    if (e.button === 1) { e.preventDefault(); this.drag = {k: 'rot', x: p.x, y: p.y, yaw: this.cam.yaw, pitch: this.cam.pitch}; return; }
    if (e.button === 2) { this.drag = {k: 'r', x: p.x, y: p.y}; return; }
    if (e.button !== 0) return;
    if (this.place) { this.doPlace(e.shiftKey); return; }
    if (this.mode) { this.doMode(p, e.shiftKey); return; }
    this.drag = {k: 'box', x: p.x, y: p.y};
  }
  move(e) {
    const p = this.local(e); this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.in = p.inside;
    if (!this.active) return;
    const dpr = this.overlay.width / Math.max(1, this.overlay.clientWidth);
    if (this.drag?.k === 'rot') { this.cam.yaw = this.drag.yaw - (p.x - this.drag.x) * .008; this.cam.pitch = Math.max(.35, Math.min(1.45, this.drag.pitch + (p.y - this.drag.y) * .005)); return; }
    if (this.drag?.k === 'box' && Math.hypot(p.x - this.drag.x, p.y - this.drag.y) > 5) this.box = {x0: Math.min(this.drag.x, p.x) * dpr, y0: Math.min(this.drag.y, p.y) * dpr, x1: Math.max(this.drag.x, p.x) * dpr, y1: Math.max(this.drag.y, p.y) * dpr};
    if (p.inside && !this.drag) { const h = this.pickEntity(p.x, p.y); this.view.hover = h ? h.id : 0; }
  }
  up(e) {
    if (!this.active) { this.drag = null; this.box = null; return; }
    const p = this.local(e), d = this.drag; this.drag = null;
    if (!d) return;
    if (d.k === 'r' && e.button === 2) { if (this.place || this.mode) { this.cancel(); return; } if (Math.hypot(p.x - d.x, p.y - d.y) < 8) this.command(p, e.shiftKey); return; }
    if (d.k !== 'box' || e.button !== 0) return;
    const own = x => x.team === this.team;
    if (this.box) {
      const b = this.box; this.box = null; const ids = [];
      for (const [id, s] of this.view.screen) { if (!s.on || s.blip) continue; if (s.gx >= b.x0 && s.gx <= b.x1 && s.gy >= b.y0 && s.gy <= b.y1) { const en = this.sim.get(id); if (en && own(en)) ids.push(en); } }
      const units = ids.filter(x => x.def.kind === 'unit' && x.built >= 1), pickIds = (units.length ? units : ids).map(x => x.id);
      this.setSelection(e.shiftKey ? [...this.view.selected, ...pickIds] : pickIds); return;
    }
    const en = this.pickEntity(p.x, p.y), now = performance.now();
    if (!en) { if (!e.shiftKey) this.setSelection([]); return; }
    if (en.id === this.lastClick.id && now - this.lastClick.t < 350 && own(en)) {
      const ids = []; for (const [id, s] of this.view.screen) { const o = this.sim.get(id); if (s.on && o && own(o) && o.type === en.type) ids.push(id); }
      this.setSelection(ids);
    } else if (e.shiftKey && own(en)) { const s = new Set(this.view.selected); s.has(en.id) ? s.delete(en.id) : s.add(en.id); this.setSelection([...s]); }
    else this.setSelection([en.id]);
    this.lastClick = {t: now, id: en.id};
  }
  // right click: smart command
  command(p, queue) {
    const sel = this.sel().filter(x => x.team === this.team); if (!sel.length) return;
    const g = this.pick(p.x, p.y), en = this.pickEntity(p.x, p.y), s = this.sim, ids = sel.map(x => x.id);
    const builders = sel.filter(x => x.def.builder);
    if (en && en.team !== this.team) { s.order(ids, {type: 'attack', target: en.id}, queue); this.cb.onFlash?.(en.x, en.z, '#ff5050'); return; }
    if (en && en.team === this.team && builders.length && (en.built < 1 || en.hp < en.def.hp || en.upgrade || (en.def.factory && en.prod))) { s.order(builders.map(b => b.id), {type: en.def.factory && en.built >= 1 ? 'guard' : 'repair', target: en.id}, queue); return; }
    if (!g) return;
    const f = builders.length ? this.pickFeature(g) : null;
    if (f) { s.order(builders.map(b => b.id), {type: 'reclaim', fid: f.id}, queue); return; }
    if (en && en.team === this.team && !this.view.selected.has(en.id) && en.def.kind === 'unit') { s.order(ids, {type: 'guard', target: en.id}, queue); return; }
    s.orderGroup(ids, 'move', g.x, g.z, queue); this.cb.onFlash?.(g.x, g.z, '#7dff8a');
  }
  setMode(m) { this.mode = m; this.place = null; this.clearGhost(); this.cb.onMode?.(m); }
  doMode(p, queue) {
    const s = this.sim, ids = this.sel().filter(x => x.team === this.team).map(x => x.id), g = this.pick(p.x, p.y), en = this.pickEntity(p.x, p.y), m = this.mode;
    if (!queue) this.setMode(null);
    if (!ids.length) return;
    if (m === 'attack') { if (en && en.team !== this.team) s.order(ids, {type: 'attack', target: en.id}, queue); else if (g) s.orderGroup(ids, 'fight', g.x, g.z, queue); }
    else if (m === 'move' && g) s.orderGroup(ids, 'move', g.x, g.z, queue);
    else if (m === 'patrol' && g) s.orderGroup(ids, 'patrol', g.x, g.z, queue);
    else if (m === 'guard' && en && en.team === this.team) s.order(ids, {type: 'guard', target: en.id}, queue);
    else if (m === 'repair' && en && en.team === this.team) s.order(ids, {type: 'repair', target: en.id}, queue);
    else if (m === 'reclaim' && g) { const f = this.pickFeature(g); if (f) s.order(ids, {type: 'reclaim', fid: f.id}, queue); else this.areaReclaim(ids, g, queue); }
    if (g) this.cb.onFlash?.(g.x, g.z, m === 'attack' ? '#ff5050' : '#7dff8a');
  }
  areaReclaim(ids, g, queue) {
    const fs = [...this.sim.features.values()].filter(f => Math.hypot(f.x - g.x, f.z - g.z) < 60).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z));
    fs.forEach((f, i) => this.sim.order(ids, {type: 'reclaim', fid: f.id}, queue || i > 0));
  }
  // ---------- building placement ----------
  startPlace(id) {
    this.mode = null; this.clearGhost(); const f = this.sim.teams[this.team].faction;
    const c = {x: this.sim.w.x0 + this.sim.w.size / 2, z: this.sim.w.z0 + this.sim.w.size / 2}, st = this.sim.w.starts[this.team];
    const yaw = Math.round(Math.atan2(c.x - st.x, c.z - st.z) / (Math.PI / 2)) * Math.PI / 2;
    this.place = {id, yaw, ok: false}; this.ghost = this.bank.ghost(id, f); this.ghost.rotation.y = yaw; this.scene.add(this.ghost); this.cb.onMode?.('place');
    if (this.mouse.in) this.updateGhost(); else this.ghost.visible = false;
  }
  clearGhost() { if (this.ghost) this.scene.remove(this.ghost); this.ghost = null; }
  updateGhost() {
    const g = this.pick(this.mouse.x, this.mouse.y); if (!g || !this.ghost) return; this.ghost.visible = true;
    const x = Math.round(g.x / 2) * 2, z = Math.round(g.z / 2) * 2, r = this.sim.canPlace(this.team, this.place.id, x, z, this.place.yaw);
    Object.assign(this.place, {x: r.x ?? x, z: r.z ?? z, ok: r.ok, reason: r.reason, yieldF: r.yieldF});
    const d = this.bank.getDef(this.place.id, this.sim.teams[this.team].faction);
    this.ghost.position.set(this.place.x, d?.placement === 'water' ? 0 : Math.max(0, this.sim.ground(this.place.x, this.place.z)), this.place.z);
    this.ghost.rotation.y = this.place.yaw; this.bank.setGhostOk(this.ghost, r.ok);
  }
  doPlace(shift) {
    const pl = this.place; if (!pl) return; this.updateGhost();
    if (!pl.ok) { this.cb.onMsg?.(`Can't build here: ${pl.reason || 'blocked'}`, 'warn'); return; }
    const b = this.sel().filter(x => x.team === this.team && x.def.builder && x.def.builds.includes(pl.id));
    if (!b.length) { this.cancel(); return; }
    this.sim.order(b.map(x => x.id), {type: 'build', id: pl.id, x: pl.x, z: pl.z, yaw: pl.yaw}, shift);
    this.cb.onFlash?.(pl.x, pl.z, '#7dff8a');
    if (!shift) this.cancel();
  }
  cancel() { this.place = null; this.mode = null; this.clearGhost(); this.cb.onMode?.(null); }
  // ---------- keys ----------
  key(e, down) {
    if (!this.active || e.target.closest?.('input,select,textarea')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!down) { this.keys.delete(k); return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
    if (k === 'Escape') { if (this.place || this.mode) this.cancel(); else this.cb.onPause?.(); return; }
    if (this.paused?.()) return;
    const sel = this.ownUnitsSelected();
    if (/^[0-9]$/.test(k)) {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.groups[k] = [...this.view.selected]; this.cb.onMsg?.(`Group ${k} set (${this.groups[k].length})`, 'info'); }
      else if (this.groups[k]) { const ids = this.groups[k].filter(id => this.sim.get(id)); const now = performance.now(); if (this.lastGroup === k && now - this.lastGroupT < 400 && ids.length) { const u = this.sim.get(ids[0]); this.jump(u.x, u.z); } this.lastGroup = k; this.lastGroupT = now; this.setSelection(ids); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'a' && sel) { this.setMode('attack'); return; }
    if (k === 's' && sel) { this.sim.order([...this.view.selected], {type: 'stop'}); return; }
    if (k === 'm' && sel) { this.setMode('move'); return; }
    if (k === 'p' && sel) { this.setMode('patrol'); return; }
    if (k === 'g' && sel) { this.setMode('guard'); return; }
    if (k === 'r' && sel) { this.setMode('reclaim'); return; }
    if (k === 'u') { this.cb.onUpgrade?.(); return; }
    if (k === '[' && this.place) { this.place.yaw -= Math.PI / 2; return; }
    if (k === ']' && this.place) { this.place.yaw += Math.PI / 2; return; }
    if (k === '=' || k === '+') { this.cb.onSpeed?.(1); return; }
    if (k === '-') { this.cb.onSpeed?.(-1); return; }
    if (k === 'Home' || k === 'h') { const c = this.sim.get(this.sim.teams[this.team].commander); if (c) { this.jump(c.x, c.z); this.setSelection([c.id]); } return; }
    this.keys.add(k);
  }
}
