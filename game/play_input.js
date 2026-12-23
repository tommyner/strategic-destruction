// Playtest input: RTS camera, selection, orders, building placement, control groups. Talks to the sim only via commands.
import * as THREE from 'three';
import {Hint} from './play_aim.js';

// camera keys by their place on the keyboard, so they hold on every layout and Shift or Caps Lock cannot make one hang
const CAMKEY = {KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyQ: 'q', KeyE: 'e'};

export class Input {
  constructor(o) {
    Object.assign(this, o); // dom, overlay, camera, view, sim, team, bank, scene, cb: {onPause, onSelect, onMode, onMsg, onUpgrade, onSpeed, onFlash}
    const w = this.sim.w;
    this.cam = {x: w.starts[this.team].x, z: w.starts[this.team].z, dist: 150, yaw: 0, pitch: .95};
    const c = {x: w.x0 + w.size / 2, z: w.z0 + w.size / 2}; this.cam.yaw = Math.atan2(this.cam.x - c.x, this.cam.z - c.z);
    this.keys = new Set(); this.mouse = {x: -1, y: -1, in: false}; this.box = null; this.groups = {}; this.mode = null; this.place = null;
    this.lastClick = {t: 0, id: 0}; this.drag = null; this.active = true; this.ghost = null; this.edgePan = true;
    this.ray = new THREE.Raycaster(); this.armed = false; this.alt = false; this.hint = new Hint(this); // hint: cursor sign and aiming marks
    // aim: where the camera eases to; vx / vz / vyaw: current speeds. Code outside may still write cam.x, z, dist, yaw, pitch directly.
    this.aim = {dist: this.cam.dist, yaw: this.cam.yaw, pitch: this.cam.pitch, vx: 0, vz: 0, vyaw: 0, vd: 0, px: null, pz: null, glide: null, was: {...this.cam}}; this.edge = {x: 0, y: 0, in: false, ui: false, t: 0};
    const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); (this.offs ||= []).push(() => el.removeEventListener(ev, fn, opt)); };
    on(this.dom, 'pointerdown', e => this.down(e)); on(window, 'pointermove', e => this.move(e)); on(window, 'pointerup', e => this.up(e)); on(window, 'pointercancel', () => this.dropDrag());
    on(this.dom, 'wheel', e => { if (!this.active) return; e.preventDefault(); this.wheel(e); }, {passive: false});
    on(this.dom, 'contextmenu', e => { if (this.active) e.preventDefault(); });
    on(this.dom, 'pointerleave', () => { this.mouse.in = false; });
    on(window, 'keydown', e => this.key(e, true)); on(window, 'keyup', e => this.key(e, false));
    // keys can never hang: everything is released when the page loses the keyboard; a used select box gives the keyboard back
    const free = () => { this.keys.clear(); this.alt = false; this.edge.in = false; this.dropDrag(); };
    on(window, 'blur', free); on(document, 'visibilitychange', () => { if (document.hidden) free(); });
    on(document.documentElement, 'pointerleave', () => { this.edge.in = false; });
    on(window, 'change', e => { if (this.active && e.target?.matches?.('select,input[type=range],input[type=checkbox]')) e.target.blur(); });
  }
  dispose() { for (const f of this.offs || []) f(); this.hint.clear(); this.clearGhost(); }
  dropDrag() { this.drag = null; this.box = null; this.wall = null; }
  // ---------- camera ----------
  wheel(e) {
    const px = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 6 : 1), a = this.aim, w = this.sim.w; // ctrlKey: pinch on a touchpad
    a.dist = Math.max(32, Math.min(w.size * .9, 2000, a.dist * Math.exp(Math.max(-260, Math.min(260, px)) * .00125)));
    const p = this.local(e), g = this.pick(p.x, p.y), c = this.cam, m = c.dist * 1.2, d = g ? Math.hypot(g.x - c.x, g.z - c.z) : 0, k = d > m ? m / d : 1;
    if (g) { a.px = c.x + (g.x - c.x) * k; a.pz = c.z + (g.z - c.z) * k; } else a.px = null; a.glide = null;
  }
  // pan direction from keys and screen edges, -1..1 on both axes
  panWish(dt) {
    const k = this.keys; let fx = 0, fz = 0, ex = 0, ez = 0;
    if (k.has('up')) fz--; if (k.has('down')) fz++; if (k.has('left')) fx--; if (k.has('right')) fx++;
    const E = this.edge;
    if (E.in && this.edgePan && this.active && !this.paused?.() && (!this.drag || this.drag.k === 'wall')) {
      const r = this.dom.getBoundingClientRect(), m = E.ui ? 5 : 12; // over an interface panel only the outermost pixels pan, so its buttons stay easy to hit
      if (E.x < m) ex = -1; else if (E.x > r.width - m) ex = 1; if (E.y < m) ez = -1; else if (E.y > r.height - m) ez = 1;
    }
    E.t = ex || ez ? E.t + dt : 0; if (E.t > (E.ui ? .18 : .04)) { fx += ex; fz += ez; }
    const l = Math.hypot(fx, fz); return l > 1 ? [fx / l, fz / l] : [fx, fz];
  }
  update(dt) {
    const c = this.cam, a = this.aim, w = this.sim.w, now = performance.now(), real = Math.max(dt, Math.min(.5, (now - (this.lastT ?? now)) / 1000)); this.lastT = now; dt = Math.min(real, .1); // a hitch never throws the camera
    if (c.x !== a.was.x || c.z !== a.was.z) { a.vx = a.vz = 0; a.glide = null; a.px = null; this.camGround = undefined; } // moved from outside: be there at once
    for (const k of ['dist', 'yaw', 'pitch']) if (c[k] !== a.was[k]) { a[k] = c[k]; if (k === 'dist') { a.px = null; a.vd = 0; } }
    // zoom: eased in log space, the ground under the cursor stays under the cursor
    const zd = Math.log(c.dist / a.dist), ze = Math.exp(-17 * real), zu = (a.vd + 17 * zd) * real; a.vd = (a.vd - 17 * zu) * ze; const nd = a.dist * Math.exp((zd + zu) * ze), s = nd / c.dist; if (a.px != null) { c.x = a.px + (c.x - a.px) * s; c.z = a.pz + (c.z - a.pz) * s; } c.dist = nd; if (Math.abs(zd) + Math.abs(a.vd) < 1e-4) { c.dist = a.dist; a.vd = 0; a.px = null; }
    // rotation
    const wy = (this.keys.has('q') ? 1.7 : 0) - (this.keys.has('e') ? 1.7 : 0), ky = Math.exp(-11 * dt); a.yaw += wy * dt + (a.vyaw - wy) * (1 - ky) / 11; a.vyaw = wy + (a.vyaw - wy) * ky;
    const kr = 1 - Math.exp(-22 * real); c.yaw += (a.yaw - c.yaw) * kr; c.pitch += (a.pitch - c.pitch) * kr;
    // pan: the speed eases in and out; exact integral, so the way is the same at every frame rate
    const [fx, fz] = this.panWish(dt), sp = c.dist * 1.35 + 12, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), tx = (fz * sn + fx * cs) * sp, tz = (fz * cs - fx * sn) * sp, R = fx || fz ? 10 : 13, k = Math.exp(-R * dt);
    if (fx || fz) a.glide = null;
    if (a.glide) { // critically damped flight to a unit
      const g = a.glide, W = 11, e = Math.exp(-W * real), dx = c.x - g.x, dz = c.z - g.z, ux = (a.vx + W * dx) * real, uz = (a.vz + W * dz) * real; a.vx = (a.vx - W * ux) * e; a.vz = (a.vz - W * uz) * e; c.x = g.x + (dx + ux) * e; c.z = g.z + (dz + uz) * e; if (Math.hypot(c.x - g.x, c.z - g.z) < .3) a.glide = null;
    } else {
      const dx = tx * dt + (a.vx - tx) * (1 - k) / R, dz = tz * dt + (a.vz - tz) * (1 - k) / R; a.vx = tx + (a.vx - tx) * k; a.vz = tz + (a.vz - tz) * k; c.x += dx; c.z += dz; if (a.px != null) { a.px += dx; a.pz += dz; }
      if (Math.abs(a.vx) + Math.abs(a.vz) < .02) a.vx = a.vz = 0;
    }
    const cx = Math.max(w.x0, Math.min(w.x0 + w.size, c.x)), cz = Math.max(w.z0, Math.min(w.z0 + w.size, c.z)); if (cx !== c.x) { c.x = cx; a.vx = 0; } if (cz !== c.z) { c.z = cz; a.vz = 0; }
    // ground height: the average around the view centre, followed by a critically damped spring
    const S = this.sim, q = Math.max(6, Math.min(45, c.dist * .16)); let gy = S.surf(c.x, c.z) * 2; for (let i = 0; i < 8; i++) gy += S.surf(c.x + Math.sin(i * .785) * q, c.z + Math.cos(i * .785) * q); gy /= 10;
    if (this.camGround === undefined) { this.camGround = gy; this.camV = 0; this.camLift = undefined; }
    { const W = 7, e = Math.exp(-W * real), d = this.camGround - gy, u = (this.camV + W * d) * real; this.camV = (this.camV - W * u) * e; this.camGround = gy + (d + u) * e; }
    const pitch = c.pitch * (.75 + .3 * Math.min(1, c.dist / 500)), sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), cp = Math.cos(pitch) * c.dist, sp2 = Math.sin(pitch) * c.dist, cam = this.camera;
    cam.position.set(c.x + sy * cp, this.camGround + sp2, c.z + cy * cp);
    // rise over hills between the camera and what it looks at; looks a moment ahead, so the rise starts before the hill is there
    let lift = 0; const m = Math.min(9, 3 + c.dist * .03);
    for (let h = 0; h < 3; h++) { const ox = a.vx * h * .17, oz = a.vz * h * .17; for (let i = 3; i <= 14; i++) { const t = i / 14; lift = Math.max(lift, (S.surf(c.x + ox + sy * cp * t, c.z + oz + cy * cp * t) + m * t - this.camGround - sp2 * t) / t); } }
    if (this.camLift === undefined) { this.camLift = lift; this.liftV = 0; }
    { const W = lift > this.camLift ? 9 : 3, e = Math.exp(-W * real), d = this.camLift - lift, u = (this.liftV + W * d) * real; this.liftV = (this.liftV - W * u) * e; this.camLift = lift + (d + u) * e; }
    cam.position.y = Math.max(cam.position.y + this.camLift, S.surf(cam.position.x, cam.position.z) + 2);
    cam.lookAt(c.x, this.camGround, c.z); cam.far = Math.max(2500, w.size * 3); cam.near = Math.max(.5, c.dist / 300); cam.updateProjectionMatrix();
    Object.assign(a.was, c); this.view.camYaw = c.yaw; if (this.place && this.mouse.in) this.updateGhost(dt); this.hint.update();
  }
  // fly to a point (units, groups, the commander); jump() is for the minimap
  glide(x, z) { const w = this.sim.w; this.aim.glide = {x: Math.max(w.x0, Math.min(w.x0 + w.size, x)), z: Math.max(w.z0, Math.min(w.z0 + w.size, z))}; this.aim.px = null; }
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
    if (!this.active || this.paused?.()) return; const p = this.local(e); this.alt = e.altKey;
    const f = document.activeElement; if (f && f !== document.body) f.blur?.(); // the map takes the keyboard back from buttons and lists
    if (this.drag && (this.drag.k === 'box' || this.drag.k === 'wall') && e.button !== 0) { if (e.button === 2) { this.cancel(); this.dropDrag(); } return; } // right click drops a started box or wall
    try { this.dom.setPointerCapture(e.pointerId); } catch { /* scripted pointer */ }
    if (e.button === 1) { e.preventDefault(); this.drag = {k: 'rot', x: p.x, y: p.y, yaw: this.aim.yaw, pitch: this.aim.pitch}; return; }
    if (e.button === 2) { this.drag = {k: 'r', x: p.x, y: p.y, g: this.pick(p.x, p.y), alt: e.altKey}; return; }
    if (e.button !== 0) return;
    if (this.place) { const g = this.pick(p.x, p.y); if (!g) return; this.updateGhost(); const pl = this.place, row = !pl.def?.wall; this.drag = {k: 'wall', row, x: p.x, y: p.y, gx: row && pl.ok ? pl.x : g.x, gz: row && pl.ok ? pl.z : g.z, yaw: pl.face}; return; } // a click places one, a drag a row
    if (this.mode === 'ground') { this.drag = {k: 'fire', x: p.x, y: p.y, g: this.pick(p.x, p.y)}; return; }
    if (this.mode) { this.doMode(p, e.shiftKey); return; }
    if (e.altKey && this.hint.guns().length) { this.drag = {k: 'fire', x: p.x, y: p.y, g: this.pick(p.x, p.y)}; return; }
    this.drag = {k: 'box', x: p.x, y: p.y};
  }
  move(e) {
    const p = this.local(e); this.alt = e.altKey; this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.in = p.inside;
    Object.assign(this.edge, {x: p.x, y: p.y, in: p.inside && e.pointerType !== 'touch', ui: e.target !== this.dom && e.target !== this.overlay});
    if (!this.active) return;
    if (this.drag && e.buttons === 0 && e.isTrusted) this.dropDrag(); // the button was released outside the window
    const dpr = this.overlay.width / Math.max(1, this.overlay.clientWidth);
    if (this.drag?.k === 'rot') { this.aim.yaw = this.drag.yaw - (p.x - this.drag.x) * .008; this.aim.pitch = Math.max(.35, Math.min(1.45, this.drag.pitch + (p.y - this.drag.y) * .005)); return; }
    if (this.drag?.k === 'box' && Math.hypot(p.x - this.drag.x, p.y - this.drag.y) > 5) this.box = {x0: Math.min(this.drag.x, p.x) * dpr, y0: Math.min(this.drag.y, p.y) * dpr, x1: Math.max(this.drag.x, p.x) * dpr, y1: Math.max(this.drag.y, p.y) * dpr};
    if (this.drag?.k === 'wall') { const g = this.pick(p.x, p.y), d = this.drag; if (g) this.wall = d.row ? (Math.hypot(p.x - d.x, p.y - d.y) > 12 ? this.rowLine(d, g) : null) : this.wallLine(d, g); return; }
    if (p.inside && !this.drag) { const h = this.pickEntity(p.x, p.y); this.view.hover = h ? h.id : 0; }
  }
  up(e) {
    if (!this.active) { this.dropDrag(); return; }
    const p = this.local(e), d = this.drag; if (!d || e.button !== (d.k === 'rot' ? 1 : d.k === 'r' ? 2 : 0)) return; this.drag = null;
    if (d.k === 'r' && e.button === 2) { if (this.place || this.mode) { this.cancel(); return; } const l = this.fireLine(p, d); if (l) this.fireAt(l, e.shiftKey); else if (d.alt && this.hint.guns().length) this.fireAt(null, e.shiftKey, p); else if (Math.hypot(p.x - d.x, p.y - d.y) < 24) this.command(p, e.shiftKey); return; }
    if (d.k === 'fire') { this.fireAt(this.fireLine(p, d), e.shiftKey, p); if (this.mode && !e.shiftKey) this.setMode(null); return; }
    if (d.k === 'wall' && d.row) { const l = this.wall; this.wall = null; if (l && l.length > 1) this.placeWall(l, e.shiftKey); else this.doPlace(e.shiftKey); return; }
    if (d.k === 'wall') { const l = this.wall || this.wallLine(d, {x: d.gx, z: d.gz}); this.wall = null; this.placeWall(l, e.shiftKey); return; }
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
  // a drag of 40 px or more with armed units is a line of fire: [start, end] on the ground, or null
  fireLine(p = this.mouse, d = this.drag) {
    if (!d?.g || (d.k !== 'r' && d.k !== 'fire') || (d.k === 'r' && (this.mode || this.place)) || Math.hypot(p.x - d.x, p.y - d.y) < 40 || !this.hint.guns().length) return null; const g = this.pick(p.x, p.y); return g ? [d.g, g] : null;
  }
  // attack a place, a line of places, or whatever is under the pointer (own things too, when friendly fire is on)
  fireAt(line, queue, p = null) {
    const s = this.sim, ids = this.sel().filter(e => e.team === this.team && e.def.armed).map(e => e.id); if (!ids.length) return;
    if (line) { s.orderGround(ids, line, queue); for (const q of line) this.cb.onFlash?.(q.x, q.z, '#ff5050'); return; }
    const en = this.pickEntity(p.x, p.y), g = this.pick(p.x, p.y), mine = en?.team === this.team;
    if (en && !(mine && ids.length === 1 && ids[0] === en.id)) { if (mine && !s.ff) { this.cb.onMsg?.('Friendly fire is off in this match', 'warn'); return; } s.order(ids, {type: 'attack', target: en.id, force: mine}, queue); this.cb.onFlash?.(en.x, en.z, '#ff5050'); return; }
    if (g) { s.orderGround(ids, [g], queue); this.cb.onFlash?.(g.x, g.z, '#ff5050'); }
  }
  // right click: smart command
  command(p, queue) {
    const sel = this.sel().filter(x => x.team === this.team); if (!sel.length) return;
    const g = this.pick(p.x, p.y), en = this.pickEntity(p.x, p.y), s = this.sim, ids = sel.map(x => x.id);
    const builders = sel.filter(x => x.def.builder);
    const silo = sel.length === 1 && sel[0].def.silo; if (silo) { this.cb.onMsg?.(s.canLaunch(sel[0].id) ? 'Press L, then left-click the target to launch' : 'The missile is not ready yet', 'info'); return; }
    if (en && en.team !== this.team) { s.order(ids, {type: 'attack', target: en.id}, queue); this.cb.onFlash?.(en.x, en.z, '#ff5050'); return; }
    // builders on a friendly builder, factory, site or upgrade: assist it. On something damaged: repair it.
    const own = en && en.team === this.team ? en : null, helpers = builders.filter(b => b !== en).map(b => b.id);
    if (own && helpers.length && (own.def.builder || own.def.factory || own.built < 1 || own.upgrade || own.hp < own.def.hp)) {
      const help = own.def.builder || own.def.factory || own.built < 1 || own.upgrade; s.order(helpers, {type: help ? 'assist' : 'repair', target: own.id}, queue); if (help) this.cb.onFlash?.(own.x, own.z, '#78e1ff');
      const rest = ids.filter(i => i !== own.id && !helpers.includes(i)); if (rest.length && own.def.kind === 'unit') s.order(rest, {type: 'guard', target: own.id}, queue); return;
    }
    if (!g) return;
    const f = builders.length ? this.pickFeature(g) : null;
    if (f) { s.order(builders.map(b => b.id), {type: 'reclaim', fid: f.id}, queue); return; }
    if (en && en.team === this.team && !this.view.selected.has(en.id) && en.def.kind === 'unit') { s.order(ids, {type: 'guard', target: en.id}, queue); return; }
    s.orderGroup(ids, 'move', g.x, g.z, queue); this.cb.onFlash?.(g.x, g.z, '#7dff8a');
  }
  // all idle builders, for the button and the I key; each press goes to the next one
  idleBuilders() { return this.sim.list.filter(e => e.alive && e.team === this.team && e.def.builder && e.built >= 1 && !e.orders.length && !e.upgrade && !e.work); }
  nextIdle() { const l = this.idleBuilders(); if (!l.length) { this.cb.onMsg?.('No idle builders', 'info'); return; } this.idleI = ((this.idleI ?? -1) + 1) % l.length; const e = l[this.idleI]; this.glide(e.x, e.z); this.setSelection([e.id]); }
  // free / taken metal nodes or vents, shown while a building that needs them is being placed
  spots() {
    const d = this.place?.def, W = this.sim.w; if (!d || (d.placement !== 'node' && d.placement !== 'vent') || (d.placement === 'node' && W.metalKind === 'everywhere')) return null;
    return ((d.placement === 'node' ? W.nodes : W.vents) || []).map(n => ({x: n.x, z: n.z, free: !this.sim.list.some(e => e.alive && e.def.kind === 'building' && this.sim.knows(this.team, e) && Math.abs(e.x - n.x) < 5 && Math.abs(e.z - n.z) < 5 && !(e.team === this.team && e.def.upgradeTo === this.place.id))}));
  }
  setMode(m) { this.mode = m; this.place = null; this.clearGhost(); this.cb.onMode?.(m); }
  doMode(p, queue) {
    const s = this.sim, ids = this.sel().filter(x => x.team === this.team).map(x => x.id), g = this.pick(p.x, p.y), en = this.pickEntity(p.x, p.y), m = this.mode;
    if (!queue) this.setMode(null);
    if (!ids.length) return;
    if (m === 'launch') { if (g) { const t = en && en.team !== this.team ? en : g; for (const id of ids) if (this.sim.canLaunch(id)) { this.sim.launch(id, t.x, t.z); break; } } }
    else if (m === 'attack') { if (en && en.team !== this.team) s.order(ids, {type: 'attack', target: en.id}, queue); else if (g) s.orderGroup(ids, 'fight', g.x, g.z, queue); }
    else if (m === 'move' && g) s.orderGroup(ids, 'move', g.x, g.z, queue);
    else if (m === 'patrol' && g) s.orderGroup(ids, 'patrol', g.x, g.z, queue);
    else if (m === 'guard' && en && en.team === this.team) s.order(ids, {type: 'guard', target: en.id}, queue);
    else if (m === 'assist') { if (en && en.team === this.team && (en.def.builder || en.def.factory || en.built < 1 || en.upgrade)) s.order(ids, {type: 'assist', target: en.id}, queue); else this.cb.onMsg?.('Assist works on a builder, a factory, a building site or an upgrade', 'info'); }
    else if (m === 'repair' && en && en.team === this.team) s.order(ids, {type: 'repair', target: en.id}, queue);
    else if (m === 'reclaim' && en && en.team === this.team && en.def.kind === 'building' && !en.upgrade) {
      s.order(ids, {type: 'reclaim', target: en.id}, queue); this.cb.onMsg?.(`Dismantling ${en.def.label} for ${Math.round(en.def.cost.m * (en.built < 1 ? en.built : s.recycleFrac(this.team)))} metal`, 'info');
    } else if (m === 'reclaim' && g) { const f = this.pickFeature(g); if (f) s.order(ids, {type: 'reclaim', fid: f.id}, queue); else this.areaReclaim(ids, g, queue); }
    if (g) this.cb.onFlash?.(g.x, g.z, m === 'attack' ? '#ff5050' : '#7dff8a');
  }
  areaReclaim(ids, g, queue) {
    const fs = [...this.sim.features.values()].filter(f => Math.hypot(f.x - g.x, f.z - g.z) < 60).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z));
    fs.forEach((f, i) => this.sim.order(ids, {type: 'reclaim', fid: f.id}, queue || i > 0));
  }
  // ---------- building placement ----------
  // wall segments every 4 m along the longer axis, so neighbours always touch
  wallLine(d, g) {
    const sn = v => Math.round(v / 4) * 4, x0 = sn(d.gx), z0 = sn(d.gz), x1 = sn(g.x), z1 = sn(g.z), m = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) / 4, out = [];
    const add = (x, z) => { const r = this.sim.canPlace(this.team, this.place.id, x, z, 0); out.push({x, z, y: r.y ?? this.sim.wallY(x, z), ok: r.ok, reason: r.reason}); }; let px = x0, pz = z0;
    for (let i = 0; i <= Math.min(40, m); i++) { const x = sn(x0 + (x1 - x0) * i / (m || 1)), z = sn(z0 + (z1 - z0) * i / (m || 1)); if (x !== px && z !== pz) add(x, pz); add(x, z); px = x; pz = z; } // a corner piece on diagonals: walls join edge to edge
    return out;
  }
  // a straight row of any building, side by side; deposits and vents: every free one along the line
  rowLine(d, g) {
    const s = this.sim, pl = this.place, def = pl.def, dx = g.x - d.gx, dz = g.z - d.gz, out = [], [w, dd] = s.fp({yaw: d.yaw}, def), add = (x, z) => { const r = s.canPlace(this.team, pl.id, x, z, d.yaw); if (out.some(q => Math.abs(q.x - r.x) * 2 < w && Math.abs(q.z - r.z) * 2 < dd)) return; out.push({x: r.x ?? x, z: r.z ?? z, y: r.y ?? s.padHeight(def, x, z, d.yaw), w, d: dd, yaw: r.yaw ?? d.yaw, ok: r.ok, reason: r.reason}); };
    const spots = def.placement === 'vent' ? s.w.vents : def.placement === 'node' && s.w.metalKind !== 'everywhere' ? s.w.nodes : null;
    if (spots) { const L = Math.hypot(dx, dz) || 1; spots.map(n => ({n, t: ((n.x - d.gx) * dx + (n.z - d.gz) * dz) / L, o: Math.abs((n.x - d.gx) * dz - (n.z - d.gz) * dx) / L})).filter(q => q.t > -14 && q.t < L + 14 && q.o < 16).sort((a, b) => a.t - b.t).slice(0, 20).forEach(q => add(q.n.x, q.n.z)); return out; }
    const ax = Math.abs(dx) >= Math.abs(dz), front = def.factory && Math.abs(ax ? Math.sin(d.yaw) : Math.cos(d.yaw)) > .5, step = (ax ? w : dd) + (front ? 20 : def.factory ? 4 : 1), n = Math.min(19, Math.floor(Math.abs(ax ? dx : dz) / step + .35)), k = Math.sign(ax ? dx : dz) * step;
    for (let i = 0; i <= n; i++) add(d.gx + (ax ? i * k : 0), d.gz + (ax ? 0 : i * k)); return out;
  }
  placeWall(l, shift) {
    const id = this.place?.id, b = this.sel().filter(x => x.team === this.team && x.def.builder && x.def.builds.includes(id)).map(x => x.id), ok = l.filter(q => q.ok), z = l[l.length - 1]; if (!b.length) { this.cancel(); return; }
    if (!ok.length) { this.cb.onMsg?.(`Can't build here: ${l[0]?.reason || 'blocked'}`, 'warn'); return; }
    const yaw = Math.abs(l[0].x - z.x) >= Math.abs(l[0].z - z.z) ? 0 : Math.PI / 2; ok.forEach((q, i) => this.sim.order(b, {type: 'build', id, x: q.x, z: q.z, yaw: q.yaw ?? yaw}, shift || i > 0));
    if (!shift) this.cancel();
  }
  startPlace(id) {
    this.mode = null; this.clearGhost(); const f = this.sim.teams[this.team].faction;
    const c = {x: this.sim.w.x0 + this.sim.w.size / 2, z: this.sim.w.z0 + this.sim.w.size / 2}, st = this.sim.w.starts[this.team];
    const def = this.bank.getDef(id, f), yaw = def.solar || def.wind || def.wall ? 0 : Math.round((def.factory ? this.aim.yaw : Math.atan2(c.x - st.x, c.z - st.z)) / (Math.PI / 2)) * Math.PI / 2; // factory doors face the camera
    this.place = {id, def, yaw, ok: false}; this.ghost = this.bank.ghost(id, f); this.ghost.rotation.y = yaw; this.scene.add(this.ghost); this.frame = this.makeFrame(def); this.scene.add(this.frame.g); this.cb.onMode?.('place'); this.cb.onPlace?.(def);
    if (this.mouse.in) this.updateGhost(); else this.ghost.visible = this.frame.g.visible = false;
  }
  clearGhost() { this.cb.onPlace?.(null); if (this.ghost) this.scene.remove(this.ghost); this.ghost = null; if (this.frame) { this.scene.remove(this.frame.g); this.frame.own.forEach(o => o.dispose()); this.frame = null; } }
  // footprint outline on the ground, an arrow on the side where a factory lets its units out, and a line from the cursor to a ghost that moved away
  makeFrame(def) {
    const n = 40, g = new THREE.Group(), geo = new THREE.BufferGeometry(), idx = [], mat = new THREE.MeshBasicMaterial({color: 0x7dff8a, transparent: true, opacity: .9, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false});
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); for (let i = 0; i < n; i++) { const a = i * 2, b = (i + 1) % n * 2; idx.push(a, b, a + 1, a + 1, b, b + 1); } geo.setIndex(idx);
    const band = new THREE.Mesh(geo, mat), lg = new THREE.BufferGeometry(), lm = new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: .75, depthTest: false, toneMapped: false}); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); const line = new THREE.Line(lg, lm), own = [geo, mat, lg, lm]; let arrow = null;
    if (def.factory) { const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute([-2.6, 0, 0, 2.6, 0, 0, 0, 0, 3.6], 3)); arrow = new THREE.Mesh(s, mat); own.push(s); g.add(arrow); }
    g.add(band, line); g.traverse(o => { o.renderOrder = 6; o.frustumCulled = false; }); return {g, n, geo, mat, lg, line, arrow, own};
  }
  drawFrame(px, pz, yaw, cx, cz) {
    const F = this.frame, s = this.sim, [w, d] = s.fp({yaw}, this.place.def), P = F.geo.attributes.position, wide = Math.max(.35, Math.min(1.1, this.cam.dist * .0028)), k = F.n / 4, y = (x, z) => s.surf(x, z) + .35;
    for (let i = 0; i < F.n; i++) { const e = Math.floor(i / k), t = (i % k) / k * 2 - 1, u = e === 0 ? t : e === 1 ? 1 : e === 2 ? -t : -1, v = e === 0 ? -1 : e === 1 ? t : e === 2 ? 1 : -t; for (const o of [0, 1]) { const x = px + u * (w / 2 + o * wide), z = pz + v * (d / 2 + o * wide); P.setXYZ(i * 2 + o, x, y(x, z), z); } }
    P.needsUpdate = true; F.mat.color.set(this.place.ok ? 0x7dff8a : 0xff5a48);
    if (F.arrow) { const q = this.place.def.footprint[1] / 2 + 2.2, x = px + Math.sin(yaw) * q, z = pz + Math.cos(yaw) * q; F.arrow.position.set(x, y(x, z), z); F.arrow.rotation.y = yaw; }
    const far = this.place.ok && Math.hypot(px - cx, pz - cz) > Math.max(6, Math.min(w, d) * .6); F.line.visible = far; if (far) { const L = F.lg.attributes.position; L.setXYZ(0, cx, y(cx, cz), cz); L.setXYZ(1, px, y(px, pz) + 1, pz); L.needsUpdate = true; }
  }
  // The game looks for the right spot itself: the ghost stands on the nearest legal place around the cursor.
  updateGhost(dt = 0) {
    const pl = this.place, g = this.pick(this.mouse.x, this.mouse.y); if (!g || !this.ghost) return; this.ghost.visible = this.frame.g.visible = true;
    const now = performance.now(), sn = v => Math.round(v / 4) * 4;
    if (!dt || !pl.at || pl.atYaw !== pl.yaw || Math.abs(pl.at.x - g.x) + Math.abs(pl.at.z - g.z) > .6 || now - pl.atT > 250) {
      let r = pl.def.wall ? this.sim.canPlace(this.team, pl.id, sn(g.x), sn(g.z), pl.yaw) : this.sim.snapSpot(this.team, pl.id, g.x, g.z, pl.yaw, pl.atYaw === pl.yaw ? pl.last : null);
      if (pl.def.factory && !pl.turned) r = this.sim.doorYaw(this.team, pl.id, r, pl.yaw); // the camera side is blocked: the door takes a free side
      pl.at = {x: g.x, z: g.z}; pl.atYaw = pl.yaw; pl.atT = now; pl.last = r.ok ? {x: r.x, z: r.z} : null; Object.assign(pl, {x: r.x ?? g.x, z: r.z ?? g.z, face: r.yaw ?? pl.yaw, ok: r.ok, reason: r.reason, yieldF: r.yieldF}); pl.y = r.y ?? this.sim.padHeight(pl.def, pl.x, pl.z, pl.face); this.bank.setGhostOk(this.ghost, r.ok);
    }
    // glide to the spot instead of jumping
    const p = this.ghost.position, k = dt && pl.shown ? 1 - Math.exp(-dt * 22) : 1; pl.shown = true; p.set(p.x + (pl.x - p.x) * k, p.y + (pl.y - p.y) * k, p.z + (pl.z - p.z) * k); this.ghost.rotation.y = pl.face; this.drawFrame(p.x, p.z, pl.face, g.x, g.z);
  }
  doPlace(shift) {
    const pl = this.place; if (!pl) return; this.updateGhost();
    if (!pl.ok) { this.cb.onMsg?.(`Can't build here: ${pl.reason || 'blocked'}`, 'warn'); return; }
    const b = this.sel().filter(x => x.team === this.team && x.def.builder && x.def.builds.includes(pl.id));
    if (!b.length) { this.cancel(); return; }
    this.sim.order(b.map(x => x.id), {type: 'build', id: pl.id, x: pl.x, z: pl.z, yaw: pl.face}, shift);
    this.cb.onFlash?.(pl.x, pl.z, '#7dff8a'); pl.last = null; pl.at = null;
    if (!shift) this.cancel();
  }
  cancel() { this.place = null; this.mode = null; this.wall = null; this.armed = false; this.cb.onArmed?.(false); if (this.drag?.k === 'wall') this.drag = null; this.clearGhost(); this.cb.onMode?.(null); }
  // ---------- keys ----------
  key(e, down) {
    const k = e.key?.length === 1 ? e.key.toLowerCase() : e.key || '', cam = CAMKEY[e.code || (/^[a-z]$/.test(k) ? 'Key' + k.toUpperCase() : k)];
    if (!down) { if (k === 'Alt') this.alt = false; if (cam) this.keys.delete(cam); if (k === 'Meta' || k === 'OS') this.keys.clear(); return; } // a release always counts, whatever has the focus
    if (!this.active || e.target.closest?.('input:not([type=range],[type=checkbox],[type=radio],[type=button]),textarea,[contenteditable]')) return;
    if (k === 'Alt') { this.alt = true; e.preventDefault(); return; } // Alt alone would move the keyboard to the browser menu
    // W A S D and the arrows pan in every situation; Q / E rotate unless the build menu waits for a letter
    if (cam && !e.ctrlKey && !e.metaKey && !e.altKey && !(this.armed && (cam === 'q' || cam === 'e'))) { if (e.code?.startsWith('Arrow') || k.startsWith('Arrow')) e.preventDefault(); if (e.target.matches?.('select')) e.target.blur(); this.keys.add(cam); return; }
    if (e.target.closest?.('select') || (e.repeat && this.armed)) return;
    if (this.armed && (k === 'Tab' || k === 'Escape' || /^[a-z]$/.test(k))) { // B was pressed: the next letter picks a building from the menu
      e.preventDefault(); if (k === 'Tab') { this.cb.onBuildTab?.(e.shiftKey ? -1 : 1); return; }
      this.armed = false; this.cb.onArmed?.(false); if (k !== 'Escape') this.cb.onBuildKey?.(k.toUpperCase()); return;
    }
    if (k === 'Escape') { if (this.place || this.mode) this.cancel(); else if (this.view.selected.size && !this.paused?.()) this.setSelection([]); else this.cb.onPause?.(); return; }
    if (this.paused?.()) return;
    const sel = this.ownUnitsSelected();
    if (/^[0-9]$/.test(k)) {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.groups[k] = [...this.view.selected]; this.cb.onMsg?.(`Group ${k} set (${this.groups[k].length})`, 'info'); }
      else if (this.groups[k]) { const ids = this.groups[k].filter(id => this.sim.get(id)); const now = performance.now(); if (this.lastGroup === k && now - this.lastGroupT < 400 && ids.length) { const u = this.sim.get(ids[0]); this.glide(u.x, u.z); } this.lastGroup = k; this.lastGroupT = now; this.setSelection(ids); }
      return;
    }
    // turn the building that is being placed: R or comma / dot on every keyboard, [ ] too (typed with AltGr on many layouts)
    if (this.place && /^[r\],.[]$/.test(k)) { this.place.turned = true; this.place.yaw = (this.place.face ?? this.place.yaw) + (k === '[' || k === ',' ? -1 : 1) * Math.PI / 2; return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'b') { if (this.sel().some(x => x.team === this.team && (x.def.builder || x.def.factory))) { this.armed = true; this.cb.onArmed?.(true); } return; }
    if (k === 'i' || k === '.') { this.nextIdle(); return; }
    if (k === 'l') { if (this.sel().some(x => x.team === this.team && this.sim.canLaunch(x.id))) this.setMode('launch'); return; }
    if (k === 't' && sel) { this.setMode('repair'); return; }
    if (k === 'f' && sel) { this.setMode('attack'); return; }
    if (k === 'c' && this.hint.guns().length) { this.setMode('ground'); return; }
    if (k === 'x' && this.sel().some(x => x.team === this.team)) { this.sim.order([...this.view.selected], {type: 'stop'}); return; }
    if (k === 'm' && sel) { this.setMode('move'); return; }
    if (k === 'p' && sel) { this.setMode('patrol'); return; }
    if (k === 'g' && sel) { this.setMode('guard'); return; }
    if (k === 'r' && sel) { this.setMode('reclaim'); return; }
    if (k === 'u') { this.cb.onUpgrade?.(); return; }
    if (k === '=' || k === '+') { this.cb.onSpeed?.(1); return; }
    if (k === '-') { this.cb.onSpeed?.(-1); return; }
    if (k === 'Home' || k === 'h') { const c = this.sim.get(this.sim.teams[this.team].commander); if (c) { this.glide(c.x, c.z); this.setSelection([c.id]); } return; }
  }
}
