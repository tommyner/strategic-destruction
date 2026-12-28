// Playtest input: RTS camera, selection, orders, building placement, control groups. Talks to the sim only via commands.
import * as THREE from 'three';
import {Hint} from './play_aim.js';
import {ORDERS, GLOBAL, CAMKEY, keyOf} from './keys.js';
import {FORMS, FORM_LABEL, FORM_AIR} from './play_form.js';

const s_can = (inp, x, id) => !!x.def.builds?.includes(id) || inp.sim.sandbox === x.team && !!x.def.builder; // in a sandbox every builder can build everything
export class Input {
  constructor(o) {
    Object.assign(this, o); // dom, overlay, camera, view, sim, team, bank, scene, cb: {onPause, onSelect, onMode, onMsg, onUpgrade, onSpeed, onFlash}
    const w = this.sim.w, at = this.sim.teams[this.team].home || w.starts[this.team];
    this.cam = {x: at.x, z: at.z, dist: 150, yaw: 0, pitch: .95};
    this.keys = new Set(); this.mouse = {x: -1, y: -1, in: false}; this.box = null; this.groups = {}; this.forms = new Map(); this.groupForm = {}; this.mode = null; this.place = null;
    this.lastClick = {t: 0, id: 0}; this.drag = null; this.active = true; this.ghost = null; this.edgePan = true;
    this.ray = new THREE.Raycaster(); this.alt = false; this.route = null; this.hint = new Hint(this); // hint: cursor sign and aiming marks
    // aim: where the camera eases to; vx / vz / vyaw: current speeds. Code outside may still write cam.x, z, dist, yaw, pitch directly.
    this.aim = {dist: this.cam.dist, yaw: this.cam.yaw, pitch: this.cam.pitch, vx: 0, vz: 0, vyaw: 0, vd: 0, px: null, pz: null, glide: null, was: {...this.cam}}; this.edge = {x: 0, y: 0, in: false, ui: false, t: 0};
    const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); (this.offs ||= []).push(() => el.removeEventListener(ev, fn, opt)); };
    on(this.dom, 'pointerdown', e => this.down(e)); on(window, 'pointermove', e => this.move(e)); on(window, 'pointerup', e => this.up(e)); on(window, 'pointercancel', () => this.dropDrag());
    on(window, 'mousedown', e => { const d = this.drag; if (e.button === 2 && d && ['wall', 'box', 'pat', 'pt', 'fire'].includes(d.k) && this.active) { this.dropDrag(); if (d.k !== 'box') this.cancel(); } }); // a second button held with the first sends no pointerdown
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
  dispose() { for (const g of this.copies || []) this.scene.remove(g); for (const f of this.offs || []) f(); this.hint.clear(); this.clearGhost(); }
  dropDrag() { this.drag = null; this.stroke = null; this.box = null; this.wall = null; }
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
      const r = this.dom.getBoundingClientRect(), m = E.ui ? 6 : 16; // over an interface panel only the outermost pixels pan, so its buttons stay easy to hit
      if (E.x < m) ex = -1; else if (E.x > r.width - m) ex = 1; if (E.y < m) ez = -1; else if (E.y > r.height - m) ez = 1;
    }
    E.t = ex || ez ? E.t + dt : 0; if (E.t > (E.ui ? .18 : .04)) { fx += ex; fz += ez; }
    const l = Math.hypot(fx, fz); return l > 1 ? [fx / l, fz / l] : [fx, fz];
  }
  update(dt) {
    if (this.place || this.mode) { const id = this.place?.id; if (!this.sel().some(x => x.team === this.team && (!id || s_can(this, x, id)))) this.cancel(); } // the last unit that could do it is gone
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
    cam.lookAt(c.x, this.camGround, c.z); cam.far = Math.max(2500, w.size * 3); cam.near = Math.max(.5, c.dist / 300); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.camAt = {x: c.x, z: c.z};
    Object.assign(a.was, c); this.view.camYaw = c.yaw; if (this.drag?.k === 'wall' && this.drag.block && !this.drag.moved && this.place) this.blockHold(this.drag); else if (this.place && this.mouse.in && !(this.drag?.block && this.wall) && !(this.drag?.row && this.wall?.length > 1)) this.updateGhost(dt); this.showGhosts(); this.hint.update();
  }
  // fly to a point (units, groups, the commander); jump() is for the minimap
  glide(x, z) { const w = this.sim.w; this.aim.glide = {x: Math.max(w.x0, Math.min(w.x0 + w.size, x)), z: Math.max(w.z0, Math.min(w.z0 + w.size, z))}; this.aim.px = null; }
  jump(x, z) { this.cam.x = x; this.cam.z = z; }
  // world point under a screen pixel (CSS px), by ray-marching the height field
  // where that point of the window lies on the level the camera looks at, also when the view moved since the last picture
  planeAt(px, py) { const r = this.dom.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2(px / r.width * 2 - 1, -(py / r.height) * 2 + 1), this.camera); const o = this.ray.ray.origin, d = this.ray.ray.direction; if (d.y > -.03) return null; const t = Math.min(this.cam.dist * 6, (this.camGround - o.y) / d.y), q = this.camAt || this.cam; return {x: o.x + d.x * t + this.cam.x - q.x, z: o.z + d.z * t + this.cam.z - q.z}; }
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
  // ---------- what is under the pointer ----------
  // the ray through a screen point, with the camera and the poses of the picture that is on screen now
  aimRay(px, py) { const r = this.dom.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2(px / r.width * 2 - 1, -(py / r.height) * 2 + 1), this.camera); return this.ray; }
  // distance along the ray to the drawn model, or Infinity: every triangle counts, so towers and cranes can be clicked and the air beside them cannot
  hitModel(r, p, body, ray) {
    const m = this.probe ||= new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({side: THREE.DoubleSide})), inv = (this.invM ||= new THREE.Matrix4()).copy(body).invert(), R = (this.locR ||= new THREE.Ray()).copy(ray.ray).applyMatrix4(inv), B = (this.locB ||= new THREE.Box3()).copy(p.box).expandByScalar(p.box.max.y * .1 + .1); if (!R.intersectsBox(B)) return Infinity;
    let t = Infinity; for (const q of p.parts) { if (q.ol) continue; m.geometry = q.geo; m.matrixWorld.copy(body); if (q.node >= 0) m.matrixWorld.multiply(p.rest[q.node]); const l = []; m.raycast(ray, l); for (const h of l) t = Math.min(t, h.distance); } return t;
  }
  // distance along the ray to the box around a model, made bigger by a margin in metres on the ground
  hitBox(p, body, ray, grow) {
    const e = body.elements, sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), inv = (this.invM ||= new THREE.Matrix4()).copy(body).invert(), R = (this.locR ||= new THREE.Ray()).copy(ray.ray); R.applyMatrix4(inv);
    const B = (this.locB ||= new THREE.Box3()).copy(p.box); B.min.x -= grow / sx; B.max.x += grow / sx; B.min.z -= grow / sx; B.max.z += grow / sx; B.min.y -= grow / sy; B.max.y += grow / sy; if (B.containsPoint(R.origin)) return 0; const h = R.intersectBox(B, this.locV ||= new THREE.Vector3()); return h ? h.applyMatrix4(body).distanceTo(ray.ray.origin) : Infinity;
  }
  // What a click at this place means; the highlight before the click asks the same question. ctx: 'sel' select, 'smart' right click, 'foe' attack order,
  // 'force' attack anything, 'own' help / guard something of ours. Buildings: the drawn shape. Units: their box plus a margin in screen pixels, so small,
  // fast, high and far ones are as easy to hit as big ones. Enemies win over our own when guns are selected.
  pal(e) { return !!e && this.sim.ally(e.team, this.team); } // own or a friend's
  target(px, py, ctx = 'smart', want = null) {
    const V = this.view, dpr = this.overlay.width / Math.max(1, this.overlay.clientWidth), x = px * dpr, y = py * dpr, s = this.sim, smart = ctx === 'smart', atk = smart || ctx === 'foe', sel = this.sel().filter(e => e.team === this.team), guns = atk ? this.hint.guns() : null, helper = smart && sel.some(e => e.def.builder), silo = sel.some(e => e.def.silo && e.def.kind === 'building');
    const kinds = guns && [...new Map(guns.map(e => [e.type, e])).values()].slice(0, 12), hits = new Map(), canHit = e => { const k = e.type + e.layer; if (!hits.has(k)) hits.set(k, silo || kinds.some(g => s.aimState(g, e) !== 'no')); return hits.get(k); };
    const H = this.overlay.clientHeight || 1, focal = H / 2 / Math.tan(this.camera.fov * Math.PI / 360), ray = this.aimRay(px, py), main = {ray: ray.ray.clone()}, near4 = []; let best = null, bs = 1e9;
    const shoot = (o, fn) => { ray.ray.copy(o.ray); return fn(ray); }, around = () => { if (!near4.length) for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) near4.push({ray: this.aimRay(px + a, py + b).ray.clone()}); return near4; };
    for (const [id, p] of V.screen) {
      if (p.blip && !atk) continue; const e = s.get(id); if (!e) continue; const own = ctx === 'sel' ? e.team === this.team : this.pal(e), unit = e.def.kind === 'unit'; if (unit && e.built < 1) continue; // still in the hands of its factory: the click is for the factory
      if (ctx === 'own' ? !own : ctx === 'foe' && own) continue; if (smart && !own && !guns.length && !silo) continue; // nothing to attack with: the click is meant for the ground
      const r = V.rs.get(id), wide = ctx === 'sel' ? 8 : ctx === 'own' ? 12 : ctx === 'force' ? 10 : own ? 1 : 18, tol = (unit ? wide : 3) + (id === V.hover && unit ? 5 : 0); let t = Infinity, edge = 99, d;
      if (p.blip) { if (!p.on) continue; d = Math.hypot(x - p.gx, y - p.gy) / dpr; edge = d - 6; t = 1e6; }
      else {
        if (!r?.body || r.bf !== V.fN || !p.front) continue; const m = V.bank.proto(e.type, e.f), el = r.body.elements, size = m.r * Math.max(Math.hypot(el[0], el[1], el[2]), Math.hypot(el[4], el[5], el[6])), dist = Math.max(1, p.cd || 1), cx = (p.x + p.gx) / 2, cy = (p.y + p.gy) / 2; d = Math.hypot(x - cx, y - cy) / dpr;
        let tail = 99; if (unit && e.px !== undefined) { // the eye and the hand are a moment late: where it was a sixth of a second ago still counts, which matters at high game speed
          const vx = (e.x - e.px) * 20 * (V.rate || 1) / 6, vz = (e.z - e.pz) * 20 * (V.rate || 1) / 6; if (Math.hypot(vx, vz) > .5) { const q = (this.tailV ||= new THREE.Vector3()).set(el[12] - vx, el[13], el[14] - vz).project(this.camera), qx = (q.x * .5 + .5) * this.overlay.width, qy = (-q.y * .5 + .5) * this.overlay.height, ux = qx - cx, uy = qy - cy, L = ux * ux + uy * uy, u = L ? Math.max(0, Math.min(1, ((x - cx) * ux + (y - cy) * uy) / L)) : 0; tail = Math.hypot(x - cx - ux * u, y - cy - uy * u) / dpr; } }
        const R = size / dist * focal * 1.5; if (tail > tol && d > R + tol + 8 + Math.hypot(p.x - p.gx, p.y - p.gy) / 2 / dpr) continue;
        if (unit) { const g = Math.max(0, 5 - R * .6), box = q => shoot(main, z => this.hitBox(m, r.body, z, q * dist / focal)); if ((t = box(g)) < Infinity) edge = 0; else if ((t = box(g + 4)) < Infinity) edge = 4; else if (tol > 4 && (t = box(g + tol)) < Infinity) edge = tol; else if (tail <= tol) { edge = tol; t = dist; d += 20; } }
        else {
          const f = e.upgrade || e.built < 1 ? 1 : 0; t = shoot(main, z => this.hitModel(r, m, r.body, z)); if (t === Infinity && f) t = shoot(main, z => this.hitBox(m, r.body, z, 0)); // half built or changing: its box
          if (t < Infinity) edge = 0; else for (const q of around()) { t = shoot(q, z => this.hitModel(r, m, r.body, z)); if (t < Infinity) { edge = 3; break; } }
        }
      }
      if (edge > tol) continue; const on = edge <= 0, near = edge <= 4; let g, k = Math.min(.99, d / 400); // lower group wins, then the front-most (direct hits) or the closest
      if (atk && !own) { if (!canHit(e)) { if (!on) continue; g = 3.5; } else g = unit ? (near ? 0 : 1.5) : on ? 1 : 2; if (helper && !near) g += 2; }
      else if (atk) g = unit ? 3 : 3.2;
      else if (ctx === 'own') g = (want && !want(e) ? 5 : 0) + (on ? 0 : unit ? (near ? 1 : 2) : 3);
      else g = on ? 0 : (near ? 1 : 2) + (own ? 0 : ctx === 'force' ? -.2 : .3) + (unit ? 0 : .4);
      if (on && (g === 0 || ctx === 'own')) k = Math.min(.99, Math.max(0, t - (unit ? 3 : 0)) / 1e4);
      const q = g * 10 + k - (id === V.hover && !on ? .02 : 0); if (q < bs) { bs = q; best = e; }
    }
    return best;
  }
  // an enemy the player can see at a place of the map, for the minimap
  foeAt(x, z, r) { let b = null, bd = r; for (const e of this.sim.list) { if (!e.alive || e.team === this.team || !this.view.vis(e)) continue; const d = Math.hypot(e.x - x, e.z - z) - (e.def.kind === 'unit' ? r * .3 : 0); if (d < bd) { bd = d; b = e; } } return b; }
  pickFeature(g) { let best = null, bd = 1e9; for (const f of this.sim.features.values()) { const d = Math.hypot(f.x - g.x, f.z - g.z); if (d < (f.r || 4) + 4 && d < bd) { bd = d; best = f; } } return best; }
  sel() { return [...this.view.selected].map(id => this.sim.get(id)).filter(Boolean); }
  ownUnitsSelected() { return this.sel().some(e => e.team === this.team && e.def.kind === 'unit'); }
  // Only looks at something else: never an order. What was aimed for the old selection (order, ghost, line of fire) is dropped, so the next click cannot send the new one away.
  setSelection(ids) {
    const old = this.view.selected, l = [...new Set(ids)], mine = l.filter(id => this.sim.get(id)?.team === this.team), now = new Set(mine.length ? mine : l), same = now.size === old.size && [...now].every(id => old.has(id)); this.view.selected = now; if (!same) this.route = null;
    if (!same || this.mode === 'patrol') { if (this.drag?.k === 'r' || this.drag?.k === 'fire') this.dropDrag(); if (this.place || this.mode) this.cancel(); }
    this.cb.onSelect?.();
  }
  // ---------- pointer ----------
  local(e) { const r = this.dom.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top, inside: e.clientX >= r.left && e.clientY >= r.top && e.clientX <= r.right && e.clientY <= r.bottom}; }
  down(e) {
    if (!this.active || this.paused?.()) return; const p = this.local(e); this.alt = e.altKey;
    const f = document.activeElement; if (f && f !== document.body) f.blur?.(); // the map takes the keyboard back from buttons and lists
    if (this.drag && (this.drag.k === 'box' || this.drag.k === 'wall') && e.button !== 0) { if (e.button === 2) { this.cancel(); this.dropDrag(); } return; } // right click drops a started box or wall
    try { this.dom.setPointerCapture(e.pointerId); } catch { /* scripted pointer */ }
    if (e.button === 1) { e.preventDefault(); this.drag = e.altKey || e.ctrlKey ? {k: 'rot', x: p.x, y: p.y, yaw: this.aim.yaw, pitch: this.aim.pitch} : {k: 'pull', x: p.x, y: p.y, g: this.planeAt(p.x, p.y)}; this.aim.glide = null; if (this.drag.k === 'pull') this.dom.style.cursor = 'grabbing'; return; }
    if (e.button === 2) { this.drag = {k: 'r', x: p.x, y: p.y, g: this.pick(p.x, p.y), alt: e.altKey, pat: e.ctrlKey || e.metaKey, en: this.target(p.x, p.y, 'smart')?.id}; return; } // what was under the pointer when the button went down counts
    if (e.button !== 0) return;
    // a click right on another own building or factory while a ghost hangs on the cursor means: go there. The builder keeps the work it has.
    if (this.place && !e.shiftKey && this.overOwn(p)) { this.cancel(); this.drag = {k: 'box', x: p.x, y: p.y, t: performance.now(), en: this.target(p.x, p.y, 'sel')?.id}; return; }
    if (this.place) { const g = this.pick(p.x, p.y); if (!g) return; this.updateGhost(); const pl = this.place, row = !pl.def?.wall; this.drag = {k: 'wall', row, x: p.x, y: p.y, gx: row && pl.ok ? pl.x : g.x, gz: row && pl.ok ? pl.z : g.z, yaw: pl.face, sx: g.x, sz: g.z, block: this.blocky(pl.def), t: e.timeStamp || performance.now(), seen: new Map()}; return; } // a click places one, a drag a row
    if (this.mode === 'ground') { this.drag = {k: 'fire', x: p.x, y: p.y, g: this.pick(p.x, p.y)}; return; }
    if (this.mode === 'patrol') {
      const at = this.pointAt(p.x, p.y); if (at && !(at.r.home && !at.k)) { this.drag = {k: 'pt', x: p.x, y: p.y, at}; return; }
      if (this.route) { const u = this.target(p.x, p.y, 'sel'); if (u?.team === this.team && u.def.kind === 'unit' && u.built >= 1 && !this.view.selected.has(u.id)) { this.setMode(null); this.drag = {k: 'box', x: p.x, y: p.y, t: performance.now(), en: u.id}; return; } }
      this.strokeStart(p.x, p.y, this.pick(p.x, p.y), 10); this.drag = {k: 'pat', x: p.x, y: p.y}; return; }
    if (this.mode) { this.doMode(p, e.shiftKey); return; }
    if (e.altKey && this.hint.guns().length) { this.drag = {k: 'fire', x: p.x, y: p.y, g: this.pick(p.x, p.y)}; return; }
    this.drag = {k: 'box', x: p.x, y: p.y, t: performance.now(), en: this.target(p.x, p.y, 'sel')?.id};
  }
  move(e) {
    const p = this.local(e); this.alt = e.altKey; this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.in = p.inside;
    Object.assign(this.edge, {x: p.x, y: p.y, in: p.inside && e.pointerType !== 'touch', ui: e.target !== this.dom && e.target !== this.overlay});
    if (!this.active) return;
    if (this.drag && e.buttons === 0 && e.isTrusted) this.dropDrag(); // the button was released outside the window
    const dpr = this.overlay.width / Math.max(1, this.overlay.clientWidth);
    if (this.drag?.k === 'pull') { const c = this.cam, a = this.aim, g = this.planeAt(p.x, p.y), d = this.drag; if (g && d.g) { const w = this.sim.w; c.x = Math.max(w.x0, Math.min(w.x0 + w.size, c.x + d.g.x - g.x)); c.z = Math.max(w.z0, Math.min(w.z0 + w.size, c.z + d.g.z - g.z)); a.was.x = c.x; a.was.z = c.z; a.vx = a.vz = 0; a.px = null; } return; } // the ground stays under the pointer
    if (this.drag?.k === 'rot') { this.aim.yaw = this.drag.yaw - (p.x - this.drag.x) * .008; this.aim.pitch = Math.max(.35, Math.min(1.45, this.drag.pitch + (p.y - this.drag.y) * .005)); return; }
    if (this.drag?.k === 'pat') { this.strokeAdd(p.x, p.y, this.pick(p.x, p.y)); return; }
    if (this.drag?.k === 'box' && (this.box || Math.hypot(p.x - this.drag.x, p.y - this.drag.y) > (performance.now() - this.drag.t < 220 ? 16 : 8))) this.box = {x0: Math.min(this.drag.x, p.x) * dpr, y0: Math.min(this.drag.y, p.y) * dpr, x1: Math.max(this.drag.x, p.x) * dpr, y1: Math.max(this.drag.y, p.y) * dpr};
    if (this.drag?.k === 'wall') { const g = this.pick(p.x, p.y), d = this.drag; if (Math.hypot(p.x - d.x, p.y - d.y) > 12) d.moved = true; if (g) this.wall = d.row ? (d.block ? (d.moved ? this.blockRect(d, g) : this.wall) : d.moved ? this.rowLine(d, g) : null) : this.wallLine(d, g); return; }
  }
  up(e) {
    if (!this.active) { this.dropDrag(); return; }
    const p = this.local(e), d = this.drag; if (!d || e.button !== (d.k === 'rot' || d.k === 'pull' ? 1 : d.k === 'r' ? 2 : 0)) return; this.drag = null; if (d.k === 'pull') { this.hint.css = null; this.dom.style.cursor = ''; return; }
    if (d.k === 'r' && e.button === 2) { if (this.place && this.unplanAt(p)) return; if (this.place || this.mode) { this.cancel(); return; } if (d.pat) { if (d.g) this.addRoute([d.g], !e.shiftKey && !this.route); return; } /* Ctrl held: every right click adds a point */ const l = this.fireLine(p, d), fl = this.formLine(p, d); if (fl) { const {x, z, ...form} = fl; this.sim.cmd(this.team, {k: 'group', ids: this.marchers().map(q => q.id), type: 'move', x, z, queue: e.shiftKey, form}); this.cb.onFlash?.(x, z, '#7dff8a'); } else if (l) this.fireAt(l, e.shiftKey); else if (d.alt && this.hint.guns().length) this.fireAt(null, e.shiftKey, p); else this.command(d, e.shiftKey, d); return; }
    if (d.k === 'pat') { this.strokeEnd(e.shiftKey); return; }
    if (d.k === 'pt') { const g = this.pick(p.x, p.y); if (Math.hypot(p.x - d.x, p.y - d.y) > 8) { if (g) this.movePoint(d.at, g); } else if (!d.at.k && d.at.r.pts.length > 2 || d.at.k === d.at.r.pts.length - 1) this.setMode(null); return; } // a click on the first or the last point: done
    if (d.k === 'fire') { this.fireAt(this.fireLine(p, d), e.shiftKey, p); if (this.mode && !e.shiftKey) this.setMode(null); return; }
    if (d.k === 'wall' && d.row) { if (d.block && !d.moved) this.blockHold(d, e.timeStamp || performance.now()); const l = this.wall; this.wall = null; if (l && l.length > 1) (d.block ? this.placeBlock(l, e.shiftKey) : this.placeWall(l, e.shiftKey)); else this.doPlace(e.shiftKey); return; }
    if (d.k === 'wall') { const l = this.wall || this.wallLine(d, {x: d.gx, z: d.gz}); this.wall = null; this.placeWall(l, e.shiftKey); return; }
    if (d.k !== 'box' || e.button !== 0) return;
    const own = x => x.team === this.team;
    if (this.box) {
      const b = this.box; this.box = null; const ids = [];
      for (const [id, s] of this.view.screen) { if (!s.on || s.blip) continue; if (s.gx >= b.x0 && s.gx <= b.x1 && s.gy >= b.y0 && s.gy <= b.y1) { const en = this.sim.get(id); if (en && own(en)) ids.push(en); } }
      const units = ids.filter(x => x.def.kind === 'unit' && x.built >= 1), pickIds = (units.length ? units : ids).map(x => x.id);
      this.setSelection(e.shiftKey ? [...this.view.selected, ...pickIds] : pickIds); return;
    }
    const en = this.sim.get(d.en) || this.target(p.x, p.y, 'sel'), now = performance.now();
    if (!en) { if (!e.shiftKey) this.setSelection([]); return; }
    if (en.id === this.lastClick.id && now - this.lastClick.t < 350 && own(en)) {
      const ids = []; for (const [id, s] of this.view.screen) { const o = this.sim.get(id); if (s.on && o && own(o) && o.type === en.type) ids.push(id); }
      this.setSelection(ids);
    } else if (e.shiftKey && own(en)) { const s = new Set(this.view.selected); s.has(en.id) ? s.delete(en.id) : s.add(en.id); this.setSelection([...s]); }
    else this.setSelection([en.id]);
    this.lastClick = {t: now, id: en.id};
  }
  // an own finished building under the pointer that the ghost would not replace or upgrade
  overOwn(p) { const b = this.target(p.x, p.y, 'sel'), q = this.place; return !!b && b.team === this.team && b.def.kind === 'building' && !b.def.wall && !(q?.ok && Math.abs(q.x - b.x) < 3 && Math.abs(q.z - b.z) < 3); }
  // F2 / F3: step through the factories / builders, busy ones too. Only the selection changes; Shift steps back.
  cycle(kind, back) {
    const l = this.sim.list.filter(e => e.alive && e.team === this.team && e.built >= 1 && (kind === 'factory' ? e.def.factory : e.def.builder && e.def.kind === 'unit')).sort((a, b) => a.id - b.id); if (!l.length) { this.cb.onMsg?.(kind === 'factory' ? 'No factory yet' : 'No builder', 'info'); return; }
    if (this.place || this.mode) this.cancel(); const at = l.findIndex(e => this.view.selected.has(e.id)), e = l[((at < 0 ? (back ? 0 : -1) : at) + (back ? -1 : 1) + l.length) % l.length]; this.setSelection([e.id]);
    const s = this.view.screen.get(e.id); if (!s?.on) this.glide(e.x, e.z);
  }
  // ---------- formations: chosen for units, kept by them and by their control group ----------
  marchers() { return this.sel().filter(e => e.team === this.team && e.def.kind === 'unit' && e.built >= 1); }
  formOf(l = this.marchers()) { if (l.length < 2) return null; const n = {}; let b = null; for (const e of l) { const k = this.forms.get(e.id); if (k) { n[k] = (n[k] || 0) + 1; if (!b || n[k] > n[b]) b = k; } } return b && n[b] * 2 >= l.length ? b : null; }
  formName(k, l = this.marchers()) { return (l.every(e => e.def.air) ? FORM_AIR : FORM_LABEL)[k]; }
  setForm(k) {
    const l = this.marchers(); if (l.length < 2) return; for (const e of l) k ? this.forms.set(e.id, k) : this.forms.delete(e.id);
    for (const n in this.groups) { const g = this.groups[n].filter(id => this.sim.get(id)); if (g.length === this.view.selected.size && g.every(id => this.view.selected.has(id))) this.groupForm[n] = k; }
    this.cb.onMsg?.(k ? `Formation ${this.formName(k, l)}: right-click moves in it, right-drag sets width and facing` : 'Formation off', 'info'); this.cb.onMode?.(this.mode);
  }
  nextForm(d = 1) { const L = [null, ...FORMS]; this.setForm(L[(L.indexOf(this.formOf()) + d + L.length) % L.length]); }
  form() { const k = this.formOf(); return k ? {form: {k}} : null; } // extra for a command
  // a right drag with a formation: the front stands on the drawn line, facing away from where the group is. {x, z, k, w, dir} or null
  formLine(p = this.mouse, d = this.drag) {
    if (d?.k !== 'r' || !d.g || d.alt || this.mode || this.place || Math.hypot(p.x - d.x, p.y - d.y) < 28 || (d.en && !this.pal(this.sim.get(d.en)))) return null; const l = this.marchers(), k = this.formOf(l), g = k && this.pick(p.x, p.y); if (!g) return null;
    const dx = g.x - d.g.x, dz = g.z - d.g.z, w = Math.hypot(dx, dz), x = (g.x + d.g.x) / 2, z = (g.z + d.g.z) / 2; if (w < 4) return null; let cx = 0, cz = 0; for (const e of l) { cx += e.x / l.length; cz += e.z / l.length; }
    const nx = dz / w, nz = -dx / w, q = (x - cx) * nx + (z - cz) * nz, s = q < -25 ? -1 : 1; return {x, z, k, w, dir: Math.atan2(nx * s, nz * s)};
  }
  // a drag of 40 px or more with armed units is a line of fire: [start, end] on the ground, or null
  fireLine(p = this.mouse, d = this.drag) {
    if (d?.k === 'r' && !d.alt && this.formOf()) return null; // with a formation a right drag is its front; Alt keeps the line of fire
    if (!d?.g || (d.k !== 'r' && d.k !== 'fire') || (d.k === 'r' && (this.mode || this.place)) || Math.hypot(p.x - d.x, p.y - d.y) < (d.k === 'r' && d.en && !this.pal(this.sim.get(d.en)) ? 90 : 40) || !this.hint.guns().length) return null; const g = this.pick(p.x, p.y); return g ? [d.g, g] : null;
  }
  // attack a place, a line of places, or whatever is under the pointer (own things too, when friendly fire is on)
  fireAt(line, queue, p = null) {
    const s = this.sim, ids = this.sel().filter(e => e.team === this.team && e.def.armed).map(e => e.id); if (!ids.length) return;
    if (line) { s.cmd(this.team, {k: 'ground', ids, pts: line, queue}); for (const q of line) this.cb.onFlash?.(q.x, q.z, '#ff5050'); return; }
    const en = this.target(p.x, p.y, 'force'), g = this.pick(p.x, p.y), mine = this.pal(en);
    if (en && !(mine && ids.length === 1 && ids[0] === en.id)) { if (mine && !s.ff) { this.cb.onMsg?.('Friendly fire is off in this match', 'warn'); return; } s.cmd(this.team, {k: 'order', ids, o: {type: 'attack', target: en.id, force: mine}, queue}); this.hint.light(en); return; }
    if (g) { s.cmd(this.team, {k: 'ground', ids, pts: [g], queue}); this.cb.onFlash?.(g.x, g.z, '#ff5050'); }
  }
  // right click: smart command
  command(p, queue, d = null) {
    const sel = this.sel().filter(x => x.team === this.team); if (!sel.length) return;
    const g = d?.g || this.pick(p.x, p.y), s = this.sim, ids = sel.map(x => x.id), en = d?.en ? s.get(d.en) : this.target(p.x, p.y, 'smart'); if (d?.en && !en) return; // it died during the click: no march to the place where it stood
    const builders = sel.filter(x => x.def.builder);
    if (sel.length === 1 && sel[0].def.scan) { this.cb.onMsg?.(s.canScan(sel[0]) ? 'Press L, then left-click the place to scan' : 'The satellite is not ready yet', 'info'); return; }
    const silo = sel.length === 1 && sel[0].def.silo && sel[0].def.kind === 'building'; if (silo) { this.cb.onMsg?.(s.canLaunch(sel[0].id) ? 'Press L, then left-click the target to launch' : 'The missile is not ready yet', 'info'); return; }
    if (en && !this.pal(en)) { s.cmd(this.team, {k: 'order', ids, o: {type: 'attack', target: en.id}, queue, ...this.form()}); this.hint.light(en); return; }
    if (en && en.team === this.team && en.built >= 1 && s.isDeck(en) && sel.some(x => x.def.air)) { // aircraft on a repair pad or carrier: land there
      const pl = sel.filter(x => x.def.air && !(x.def.builder && en.hp < en.def.hp)).map(x => x.id); if (pl.length) { s.cmd(this.team, {k: 'order', ids: pl, o: {type: 'dock', target: en.id}, queue}); this.cb.onFlash?.(en.x, en.z, '#78e1ff'); const rest = ids.filter(i => !pl.includes(i) && i !== en.id); if (rest.length) s.cmd(this.team, {k: 'order', ids: rest, o: {type: 'guard', target: en.id}, queue}); return; }
    }
    // builders on a friendly builder, factory, site or upgrade: assist it. On something damaged: repair it.
    const own = en || null, helpers = builders.filter(b => b !== en).map(b => b.id);
    if (own && helpers.length && (own.def.builder || own.def.factory || own.built < 1 || own.upgrade || own.hp < own.def.hp)) {
      const help = own.def.builder || own.def.factory || own.built < 1 || own.upgrade; s.cmd(this.team, {k: 'order', ids: helpers, o: {type: help ? 'assist' : 'repair', target: own.id}, queue}); if (help) this.cb.onFlash?.(own.x, own.z, '#78e1ff');
      const rest = ids.filter(i => i !== own.id && !helpers.includes(i)); if (rest.length && own.def.kind === 'unit') s.cmd(this.team, {k: 'order', ids: rest, o: {type: 'guard', target: own.id}, queue}); return;
    }
    if (!g) return;
    const f = builders.length ? this.pickFeature(g) : null;
    if (f) { s.cmd(this.team, {k: 'order', ids: builders.map(b => b.id), o: {type: 'reclaim', fid: f.id}, queue}); return; }
    if (en && !this.view.selected.has(en.id) && en.def.kind === 'unit') { // units guard it; a factory cannot, it takes the place as its rally point
      const go = sel.filter(x => x.def.kind === 'unit').map(x => x.id), fac = sel.filter(x => x.def.factory).map(x => x.id); if (go.length) s.cmd(this.team, {k: 'order', ids: go, o: {type: 'guard', target: en.id}, queue});
      if (fac.length) { s.cmd(this.team, {k: 'group', ids: fac, type: 'move', x: g.x, z: g.z, queue}); this.cb.onFlash?.(g.x, g.z, '#ffd24a'); } return;
    }
    s.cmd(this.team, {k: 'group', ids, type: 'move', x: g.x, z: g.z, queue, ...this.form()}); this.cb.onFlash?.(g.x, g.z, '#7dff8a');
  }
  // all idle builders, for the button and the I key; each press goes to the next one
  idleBuilders() { return this.sim.list.filter(e => e.alive && e.team === this.team && e.def.builder && e.built >= 1 && !e.orders.length && !e.upgrade && !e.work); }
  nextIdle() { const l = this.idleBuilders(); if (!l.length) { this.cb.onMsg?.('No idle builders', 'info'); return; } this.idleI = ((this.idleI ?? -1) + 1) % l.length; const e = l[this.idleI]; this.glide(e.x, e.z); this.setSelection([e.id]); }
  // free / taken metal nodes or vents, shown while a building that needs them is being placed
  spots() {
    const d = this.place?.def, W = this.sim.w; if (!d || (d.placement !== 'node' && d.placement !== 'vent') || (d.placement === 'node' && W.metalKind === 'everywhere')) return null;
    return ((d.placement === 'node' ? (W.nodes || []).filter(n => this.sim.ground(n.x, n.z) < -.3 === !!d.under) : W.vents) || []).map(n => ({x: n.x, z: n.z, free: !this.sim.list.some(e => e.alive && e.def.kind === 'building' && this.sim.knows(this.team, e) && Math.abs(e.x - n.x) < 5 && Math.abs(e.z - n.z) < 5 && !(e.team === this.team && e.def.upgradeTo === this.place.id))}));
  }
  setMode(m) { if (m === 'patrol' && this.mode === 'patrol') m = null; this.route = null; this.stroke = null; this.mode = m; this.place = null; this.clearGhost(); this.cb.onMode?.(m); }
  doMode(p, queue) {
    const s = this.sim, ids = this.sel().filter(x => x.team === this.team).map(x => x.id), g = this.pick(p.x, p.y), m = this.mode, help = e => e.def.builder || e.def.factory || e.built < 1 || e.upgrade, en = m === 'attack' || m === 'launch' || m === 'super' ? this.target(p.x, p.y, 'foe') : m === 'move' ? null : this.target(p.x, p.y, 'own', m === 'assist' ? help : m === 'repair' ? e => e.hp < e.def.hp || e.built < 1 : m === 'reclaim' ? e => e.def.kind === 'building' : null);
    if (!queue) this.setMode(null);
    if (!ids.length) return;
    if (m === 'attack' && en) { s.cmd(this.team, {k: 'order', ids, o: {type: 'attack', target: en.id}, queue, ...this.form()}); this.hint.light(en); return; }
    if (m === 'super') { const t = en && en.team !== this.team ? en : g; if (t) { s.cmd(this.team, {k: 'order', ids, o: {type: 'super', x: t.x, z: t.z}, queue}); this.cb.onFlash?.(t.x, t.z, '#ffb040'); } return; }
    if (m === 'scan') { if (g) this.scanAt(ids, g.x, g.z); return; }
    if (m === 'launch') { if (g) { const t = en && en.team !== this.team ? en : g; for (const id of ids) if (s.canLaunch(id) && s.cmd(this.team, {k: 'launch', id, x: t.x, z: t.z})) break; } } // one that cannot reach it leaves the shot to the next
    else if (m === 'attack') { if (g) s.cmd(this.team, {k: 'group', ids, type: 'fight', x: g.x, z: g.z, queue, ...this.form()}); }
    else if (m === 'move' && g) s.cmd(this.team, {k: 'group', ids, type: 'move', x: g.x, z: g.z, queue, ...this.form()});
    else if (m === 'land' && g) { if (en && en.team === this.team && s.isDeck(en)) s.cmd(this.team, {k: 'order', ids, o: {type: 'dock', target: en.id}, queue}); else s.cmd(this.team, {k: 'order', ids, o: {type: 'land', x: g.x, z: g.z}, queue}); }
    else if (m === 'guard' && en) s.cmd(this.team, {k: 'order', ids, o: {type: 'guard', target: en.id}, queue});
    else if (m === 'assist') { if (en && help(en)) s.cmd(this.team, {k: 'order', ids, o: {type: 'assist', target: en.id}, queue}); else this.cb.onMsg?.('Assist works on a builder, a factory, a building site or an upgrade', 'info'); }
    else if (m === 'repair' && en) s.cmd(this.team, {k: 'order', ids, o: {type: 'repair', target: en.id}, queue});
    else if (m === 'reclaim' && en && en.team === this.team && en.def.kind === 'building') { this.cancel(); this.setSelection([en.id]); this.cb.onMsg?.('To take it down, use Dismantle or Destroy in its panel', 'info'); return; }
    else if (m === 'reclaim' && en && en.team === this.team && en.def.kind === 'building' && !en.upgrade) {
      s.cmd(this.team, {k: 'order', ids, o: {type: 'reclaim', target: en.id}, queue}); this.cb.onMsg?.(`Dismantling ${en.def.label} for ${Math.round(en.def.cost.m * (en.built < 1 ? en.built : s.recycleFrac(this.team)))} metal`, 'info');
    } else if (m === 'reclaim' && g) { const f = this.pickFeature(g); if (f) s.cmd(this.team, {k: 'order', ids, o: {type: 'reclaim', fid: f.id}, queue}); else this.areaReclaim(ids, g, queue); }
    if (g) this.cb.onFlash?.(g.x, g.z, m === 'attack' ? '#ff5050' : '#7dff8a');
  }
  scanAt(ids, x, z) { const s = this.sim; for (const id of ids) if (s.canScan(s.get(id)) && s.cmd(this.team, {k: 'scan', id, x, z})) return true; this.cb.onMsg?.('The satellite is not ready yet', 'warn'); return false; }
  // why no selected silo or submarine reaches this place, for the cursor ('' = one does); same limits as launch() in play_sim.js
  strikeWhy(x, z) {
    let r = ''; for (const e of this.sel()) { if (e.team !== this.team || !this.sim.canLaunch(e.id)) continue; const w = this.sim.strikeWeapon(e), d = Math.hypot(x - e.x, z - e.z); r = d > w.range ? 'Out of range' : d < Math.max((w.minRange || 0) * .5, (w.aoe || 80) + 5) ? 'Too close' : ''; if (!r) return ''; } return r;
  }
  // ---------- patrol: every click adds a point, a drag adds the drawn way; the units start at once ----------
  strokeStart(x, y, g, eps) { this.stroke = {eps, l: g ? [{x, y, g}] : []}; }
  strokeAdd(x, y, g) { const l = this.stroke?.l, q = l?.[l.length - 1]; if (g && l && (!q || Math.hypot(x - q.x, y - q.y) > this.stroke.eps * .5) && l.length < 400) l.push({x, y, g}); }
  // The units start with the first click. The order stays on: every further click adds a point, until a right click, Enter, P, a click on the
  // first point or on an own unit ends it. A drawn way is a whole patrol. A point that is there already can be pulled to another place.
  pointAt(x, y) { const L = this.routes(); for (const r of L) for (let k = r.pts.length - 1; k >= 0; k--) { const g = r.pts[k], p = this.hint.at(this.view, g.x, g.z), q = this.overlay.width / Math.max(1, this.overlay.clientWidth); if (p && Math.hypot(p[0] / q - x, p[1] / q - y) < 14) return {r, k}; } return null; }
  movePoint({r, k}, g) { // the whole route is given again with one place changed. A way there and back starts where the unit stood: that end stays
    const pts = r.pts.map((q, i) => i === k ? g : q), to = r.home ? pts.slice(1) : pts; if (r.home && !k) return; const n = this.route; this.addRoute(to, true); this.route = n || {n: to.length};
  }
  strokeEnd(more) {
    const S = this.stroke; this.stroke = null; if (!S?.l.length || this.mode !== 'patrol') return; const l = S.l, a = l[0], z = l[l.length - 1], done = () => { if (!more && this.mode === 'patrol') this.setMode(null); };
    if (!l.some(q => Math.hypot(q.x - a.x, q.y - a.y) > S.eps * 1.6)) { this.addRoute([a.g]); return; }
    let e = S.eps, out; const cut = (i, j) => { let b = 0, w = 0; const A = l[i], B = l[j], D = Math.hypot(B.x - A.x, B.y - A.y) || 1; for (let k = i + 1; k < j; k++) { const d = D < 2 ? Math.hypot(l[k].x - A.x, l[k].y - A.y) : Math.abs((l[k].x - A.x) * (B.y - A.y) - (l[k].y - A.y) * (B.x - A.x)) / D; if (d > w) { w = d; b = k; } } return w > e ? [...cut(i, b), ...cut(b, j)] : [l[i]]; }; // only the corners of the drawn line
    do { out = [...cut(0, l.length - 1), z]; e *= 1.5; } while (out.length > 12); this.addRoute(out.map(q => q.g)); done();
  }
  // units start at once; a factory keeps the route and sends every new unit on it
  addRoute(pts, first = !this.route) {
    const l = this.sel().filter(x => x.team === this.team && (x.def.kind === 'unit' || (x.def.factory && x.built >= 1))), ids = l.map(x => x.id); if (!ids.length) { this.setMode(null); return; }
    pts.forEach((g, k) => { this.sim.cmd(this.team, {k: 'patrol', ids, x: g.x, z: g.z, first: first && !k}); this.cb.onFlash?.(g.x, g.z, '#6fd8ff'); }); this.route = {n: (this.route?.n || 0) + pts.length};
    if (first && l.every(x => x.def.factory)) this.cb.onMsg?.('New units will patrol here', 'info');
  }
  // routes of the selected units and factories, each once: {pts: [{x, z}], loop}
  routes() {
    const m = new Map(), put = (l, a) => { const k = l.map(q => `${q.mx | 0},${q.mz | 0}`).join(); if (!m.has(k)) m.set(k, {pts: l.length < 2 ? [a, {x: l[0].mx, z: l[0].mz}] : l.map(q => ({x: q.mx, z: q.mz})), loop: l.length > 2, home: l.length < 2}); };
    for (const e of this.sel()) { if (e.team !== this.team) continue; const o = e.orders.find(q => q.type === 'patrol'), r = e.def.factory && e.rally?.pts; if (o?.pts) put(o.pts, {x: o.a.x, z: o.a.z}); else if (r) put(r.map(q => ({mx: q.x, mz: q.z})), {x: e.x, z: e.z}); if (m.size > 11) break; }
    return [...m.values()];
  }
  // ---------- minimap: left click looks there; with an order chosen, or with the right button, it gives the order there ----------
  mini(u, v, e, px = 200) {
    const w = this.sim.w, k = q => Math.max(0, Math.min(1, q)), x = w.x0 + k(u) * w.size, z = w.z0 + k(v) * w.size, t = e?.type || 'pointerdown', g = {x, z}; if (!this.active || (e && this.paused?.())) return;
    if (t === 'pointerdown') {
      this.miniK = !e || (e.button === 0 && (!this.mode || this.place)) ? 'look' : e.button === 2 || this.mode ? 'order' : ''; if (this.miniK === 'look') { this.jump(x, z); return; } if (!this.miniK) return;
      if (e.button === 2 && (this.mode || this.place)) { this.cancel(); this.miniK = ''; return; }
      if (e.button === 2 && (e.ctrlKey || e.metaKey)) { this.addRoute([g], !e.shiftKey && !this.route); this.miniK = ''; return; }
      if (this.mode === 'patrol') { this.miniK = 'pat'; this.strokeStart(u * px, v * px, g, 4); return; }
      const m = e.button === 2 ? null : this.mode, sel = this.sel().filter(q => q.team === this.team), ids = sel.map(q => q.id), q = e.shiftKey, s = this.sim; if (!ids.length) return;
      const guns = this.hint.guns(), foe = guns.length && (!m || m === 'attack') ? this.foeAt(x, z, 8 / px * w.size) : null;
      if (foe && guns.some(a => s.aimState(a, foe) !== 'no')) { s.cmd(this.team, {k: 'order', ids, o: {type: 'attack', target: foe.id}, queue: q, ...this.form()}); this.hint.light(foe); }
      else if (m === 'scan') this.scanAt(ids, x, z); else if (m === 'land') s.cmd(this.team, {k: 'order', ids, o: {type: 'land', x, z}, queue: q}); else if (m === 'ground') s.cmd(this.team, {k: 'ground', ids, pts: [g], queue: q}); else if (m === 'launch') { for (const id of ids) if (s.canLaunch(id) && s.cmd(this.team, {k: 'launch', id, x, z})) break; }
      else if (m === 'reclaim') this.areaReclaim(ids, g, q); else if (!m || m === 'move' || m === 'attack') s.cmd(this.team, {k: 'group', ids, type: m === 'attack' ? 'fight' : 'move', x, z, queue: q, ...this.form()});
      else { this.cb.onMsg?.('Pick the target in the main view', 'info'); return; }
      this.cb.onFlash?.(x, z, m === 'attack' || m === 'ground' || foe ? '#ff5050' : '#7dff8a'); if (m && !q) this.setMode(null); return;
    }
    if (t === 'pointermove') { if (this.miniK === 'look') this.jump(x, z); else if (this.miniK === 'pat') this.strokeAdd(u * px, v * px, g); return; }
    if (this.miniK === 'pat') this.strokeEnd(e.shiftKey); this.miniK = '';
  }
  areaReclaim(ids, g, queue) {
    const fs = [...this.sim.features.values()].filter(f => Math.hypot(f.x - g.x, f.z - g.z) < 60).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z));
    fs.forEach((f, i) => this.sim.cmd(this.team, {k: 'order', ids, o: {type: 'reclaim', fid: f.id}, queue: queue || i > 0}));
  }
  // ---------- building placement ----------
  // may it stand here? Land builders stay out of the water; the switch is only on during the question, so a match stays in step
  can(...a) { const s = this.sim; s.dryOnly = !!this.place?.dry; try { return s.canPlace(this.team, ...a); } finally { s.dryOnly = false; } }
  can2(...a) { const s = this.sim; s.dryOnly = !!this.place?.dry; try { return s.snapSpot(this.team, ...a); } finally { s.dryOnly = false; } }
  // wall segments every 4 m in straight runs, so neighbours always touch
  wallLine(d, g) {
    const sn = v => Math.round(v / 4) * 4, x0 = sn(d.gx), z0 = sn(d.gz), out = []; let x1 = sn(g.x), z1 = sn(g.z); const ax = Math.abs(x1 - x0) >= Math.abs(z1 - z0); if (ax ? Math.abs(z1 - z0) < Math.abs(x1 - x0) * .3 : Math.abs(x1 - x0) < Math.abs(z1 - z0) * .3) { if (ax) z1 = z0; else x1 = x0; } // nearly straight becomes straight
    const add = (x, z) => { const r = this.can( this.place.id, x, z, 0); out.push({x, z, y: r.y ?? this.sim.wallY(x, z), ok: r.ok, reason: r.reason}); }; const run = (xa, za, xb, zb, from) => { const k = Math.max(Math.abs(xb - xa), Math.abs(zb - za)) / 4; for (let i = from; i <= k && out.length < 100; i++) add(xa + (xb - xa) * i / (k || 1), za + (zb - za) * i / (k || 1)); };
    if (ax) { run(x0, z0, x1, z0, 0); run(x1, z0, x1, z1, 1); } else { run(x0, z0, x0, z1, 0); run(x0, z1, x1, z1, 1); } // a slanted drag gives two straight runs with one corner
    return out;
  }
  // a straight row of any building, side by side; deposits and vents: every free one along the line
  rowLine(d, g) {
    const s = this.sim, pl = this.place, def = pl.def, dx = g.x - d.gx, dz = g.z - d.gz, out = [], [w, dd] = s.fp({yaw: d.yaw}, def), add = (x, z) => { const r = this.can(pl.id, x, z, d.yaw); if (out.some(q => Math.abs(q.x - r.x) * 2 < w && Math.abs(q.z - r.z) * 2 < dd)) return; out.push({x: r.x ?? x, z: r.z ?? z, y: r.y ?? s.padHeight(def, x, z, d.yaw), w, d: dd, yaw: r.yaw ?? d.yaw, ok: r.ok, reason: r.reason}); };
    const spots = def.placement === 'vent' ? s.w.vents : def.placement === 'node' && s.w.metalKind !== 'everywhere' ? s.w.nodes : null;
    if (spots) { const L = Math.hypot(dx, dz) || 1; spots.map(n => ({n, t: ((n.x - d.gx) * dx + (n.z - d.gz) * dz) / L, o: Math.abs((n.x - d.gx) * dz - (n.z - d.gz) * dx) / L})).filter(q => q.t > -14 && q.t < L + 14 && q.o < 16).sort((a, b) => a.t - b.t).slice(0, 20).forEach(q => add(q.n.x, q.n.z)); return out; }
    const ax = Math.abs(dx) >= Math.abs(dz), front = def.factory && Math.abs(ax ? Math.sin(d.yaw) : Math.cos(d.yaw)) > .5, pad = def.factory && def.upgradeTo ? s.grownW(def, this.team) : 0, step = pad ? pad + (front && !def.produces.every(p => this.bank.getDef(p, def.f)?.air) ? 14 : 1) : (ax ? w : dd) + (front ? 20 : def.factory ? 4 : 1), n = Math.min(19, Math.floor(Math.abs(ax ? dx : dz) / step + .35)), k = Math.sign(ax ? dx : dz) * step;
    for (let i = 0; i <= n; i++) add(d.gx + (ax ? i * k : 0), d.gz + (ax ? 0 : i * k)); return out;
  }
  // ---------- blocks of economy buildings: hold the button and they multiply, drag and they fill the rectangle ----------
  blocky(def) { return def.group === 'eco' && !def.wall && !def.factory && !def.armed && def.placement !== 'vent' && def.placement !== 'shore' && (def.placement !== 'node' || this.sim.w.metalKind === 'everywhere'); }
  // One even block of up to 12 x 12, then a lane for units, then the next block (the player's wish).
  colSplit(n) { const l = []; for (; n > 12; n -= 12) l.push(12); l.push(n); return l; }
  groupOf(i, n) { let a = 0; for (const [k, m] of this.colSplit(n).entries()) { if (i < a + m) return {k, a, m}; a += m; } return {k: 0, a: 0, m: n}; }
  // offset of column i of n: neighbours one metre apart, a lane between the groups
  cellAt(i, n, w, plate) { const k = Math.abs(i); return Math.sign(i) * (k * (w + 1) + this.groupOf(k, n).k * (plate ? w + 1 : 8)); }
  blockCell(d, i, j, nx, nz) {
    const s = this.sim, pl = this.place, key = [i, j, nx, nz].join(), now = performance.now(), hit = d.seen.get(key); if (hit && now - hit.t < 700) return hit.q; const [w, dd] = s.fp({yaw: d.yaw}, pl.def), plate = pl.def.extractor;
    const x = d.gx + this.cellAt(i, nx, w, plate), z = d.gz + this.cellAt(j, nz, dd, plate), py = this.chunkY(d, i, j, nx, nz, w, dd, plate); s.wantY = py; const r = this.can(pl.id, x, z, d.yaw); s.wantY = null; let ok = r.ok, reason = r.reason; if (ok && Math.abs((r.x ?? x) - x) + Math.abs((r.z ?? z) - z) > .1) { ok = false; reason = 'Another building stands here'; }
    if (ok) { if (!d.plans || now - d.plansT > 700) { d.plans = s.plans(this.team); d.plansT = now; } if (d.plans.some(q => Math.abs(q.x - x) * 2 < q.w + w + 1.9 && Math.abs(q.z - z) * 2 < q.d + dd + 1.9)) { ok = false; reason = 'Already planned here'; } }
    const q = {i, j, x, z, y: r.y ?? s.padHeight(pl.def, x, z, d.yaw), w, d: dd, yaw: d.yaw, ok, reason, py}; d.seen.set(key, {t: now, q}); return q;
  }
  // The buildings between two lanes share one level piece of ground: the height of a neighbour that is there already, or the middle one.
  chunkY(d, i0, j0, nx, nz, w, dd, plate) {
    const m = d.levels ||= new Map(), sx = d.dirX < 0 ? -1 : 1, sz = d.dirZ < 0 ? -1 : 1, a = this.groupOf(Math.abs(i0), nx), b = this.groupOf(Math.abs(j0), nz), key = [nx, nz, a.k, b.k, sx, sz].join(); if (m.has(key)) return m.get(key); const s = this.sim, l = []; let tied = null, bare = 0;
    for (let i = 0; i < a.m; i++) for (let j = 0; j < b.m; j++) { const p = s.padAt(this.place.def, d.gx + this.cellAt(sx * (a.a + i), nx, w, plate), d.gz + this.cellAt(sz * (b.a + j), nz, dd, plate), w, dd); if (p.mode !== 'land' && p.mode !== 'flat') continue; if (p.mode === 'flat') bare++; if (p.tied && !p.reason) tied ??= p.y; l.push(p.y); }
    const y = tied ?? (l.length ? l.sort((p, q) => p - q)[bare === l.length && l[l.length - 1] - l[0] < 1.2 ? l.length - 1 : l.length >> 1] : undefined); m.set(key, y); return y;
  }
  // while the button is held still: 2, 2x2, 2x3, 3x3 ... always a full rectangle up to 12 x 12, about eight a second and faster after 3 s, whatever the game speed
  blockHold(d, now = performance.now()) {
    const n = Math.min(144, 1 + Math.floor(Math.max(0, now - d.t - 200) / 125 + Math.max(0, now - d.t - 3200) / 90)), out = []; if (n < 2) { this.wall = null; return; }
    const a = Math.floor(Math.sqrt(n)), nx = a * (a + 1) <= n ? a + 1 : a; for (let j = 0; j < a; j++) for (let i = 0; i < nx; i++) out.push(this.blockCell(d, i, j, nx, a)); this.wall = this.shoreGap(out);
  }
  blockRect(d, g) {
    const [w, dd] = this.sim.fp({yaw: d.yaw}, this.place.def), plate = this.place.def.extractor, dx = g.x - d.sx, dz = g.z - d.sz, count = (v, s, max) => { let n = 0; while (n < max - 1 && this.cellAt(n + 1, n + 2, s, plate) - (s + 1) * .4 <= Math.abs(v)) n++; return n; };
    let nx = count(dx, w, 24), nz = count(dz, dd, 24); while ((nx + 1) * (nz + 1) > 288) nx > nz ? nx-- : nz--; // two full blocks of 12 x 12 at most
    if (d.dirX !== Math.sign(dx) || d.dirZ !== Math.sign(dz)) { d.dirX = Math.sign(dx); d.dirZ = Math.sign(dz); d.seen.clear(); }
    const out = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) out.push(this.blockCell(d, i * (dx < 0 ? -1 : 1), j * (dz < 0 ? -1 : 1), nx + 1, nz + 1)); return this.shoreGap(out);
  }
  // A block across a shoreline: a building on levelled ground and one on the water cannot share ground points, so the smaller side leaves a gap and every green ghost can really be built.
  shoreGap(l) {
    const s = this.sim, def = this.place.def, W = s.w, st = W.step || 4; if (def.placement === 'water' || def.placement === 'land' || !W.flatten) return l;
    const wet = q => (q.wet ??= s.ground(q.x, q.z) < -.3), ok = l.filter(q => q.ok), a = ok.filter(wet), b = ok.filter(q => !wet(q)); if (!a.length || !b.length) return l;
    const [few, many] = a.length < b.length ? [a, b] : [b, a], bad = new Set(few.filter(q => many.some(o => Math.abs(o.x - q.x) < q.w + 12 && Math.abs(o.z - q.z) < q.d + 12 && s.sharesGround(q.x, q.w, o.x, o.w, W.x0, st) && s.sharesGround(q.z, q.d, o.z, o.d, W.z0, st))));
    return l.map(q => bad.has(q) ? {...q, ok: false, reason: 'Too close to the shoreline of this block'} : q);
  }
  // Rows to and fro, starting at the corner next to the builders. Several builders start at different parts of the same list, then help with the rest.
  placeBlock(l, shift) {
    const id = this.place?.id, s = this.sim, b = this.sel().filter(x => x.team === this.team && x.def.builder && s_can(this, x, id)), ok = l.filter(q => q.ok); if (!b.length) { this.cancel(); return; }
    if (!ok.length) { this.cb.onMsg?.(`Can't build here: ${l[0]?.reason || 'blocked'}`, 'warn'); return; }
    let cx = 0, cz = 0; for (const e of b) { const o = shift && [...e.orders].reverse().find(o => o.x != null) || e; cx += o.x / b.length; cz += o.z / b.length; }
    const xs = ok.map(q => q.x), zs = ok.map(q => q.z), mid = a => (Math.min(...a) + Math.max(...a)) / 2, fx = cx > mid(xs) ? -1 : 1, fz = cz > mid(zs) ? -1 : 1, rows = new Map(); for (const q of ok) { if (!rows.has(q.j)) rows.set(q.j, []); rows.get(q.j).push(q); }
    const way = [...rows.values()].sort((p, q) => (p[0].z - q[0].z) * fz).flatMap((r, k) => r.sort((p, q) => (p.x - q.x) * fx * (k % 2 ? -1 : 1))).sort((p, q) => !!q.wet - !!p.wet), n = way.length, left = [...b]; // the ones on the water first: levelling the bank would fill their ground
    for (let k = 0; k < b.length; k++) { const at = Math.floor(k * n / b.length), q0 = way[at]; left.sort((p, q) => Math.hypot(p.x - q0.x, p.z - q0.z) - Math.hypot(q.x - q0.x, q.z - q0.z)); const e = left.shift(); for (let i = 0; i < n; i++) { const q = way[(at + i) % n]; s.cmd(this.team, {k: 'order', ids: [e.id], o: {type: 'build', id, x: q.x, z: q.z, yaw: q.yaw, grid: true, py: q.py}, queue: shift || i > 0}); } }
    this.cb.onFlash?.(way[0].x, way[0].z, '#7dff8a'); this.place.last = null; this.place.at = null; if (!shift) this.cancel();
  }
  // a ghost model on every planned cell of a row or block; the loose one at the cursor is hidden meanwhile, it lay across the last cell
  showGhosts() {
    const L = (this.drag?.block || this.drag?.row) && this.place && this.wall?.length > 1 ? this.wall : [], P = this.copies ||= []; if (!L.length && !P.length) return; if (P.id !== this.place?.id || !L.length) { for (const g of P) this.scene.remove(g); P.length = 0; P.id = this.place?.id; }
    if (this.ghost && L.length) { this.ghost.visible = false; this.frame.g.visible = false; } while (P.length > L.length) this.scene.remove(P.pop());
    L.forEach((q, i) => { if (!P[i]) { P[i] = this.bank.ghostCopy(this.place.id, this.sim.teams[this.team].faction); this.scene.add(P[i]); } const g = P[i]; g.position.set(q.x, q.y, q.z); g.rotation.y = q.yaw; if (g.userData.ok !== q.ok) { g.userData.ok = q.ok; this.bank.setGhostOk(g, q.ok); } });
  }
  // "9 × Solar panel, 1.3k metal", or why the first cell is refused
  placeText() {
    const pl = this.place, l = this.wall; if (!pl || !l || l.length < 2) return null; const n = l.filter(q => q.ok).length, m = n * pl.def.cost.m; return n ? `${n} × ${pl.def.label}, ${m < 1000 ? Math.round(m) : +(m / 1000).toFixed(1) + 'k'} metal` : l[0].reason || 'blocked';
  }
  // take back a building that is ordered but not begun
  unplanAt(p) { const g = this.pick(p.x, p.y), q = g && this.sim.cmd(this.team, {k: 'unplan', x: g.x, z: g.z}); if (q) this.cb.onMsg?.(`${q.def.label} removed from the plan`, 'info'); return !!q; }
  placeWall(l, shift) {
    const id = this.place?.id, b = this.sel().filter(x => x.team === this.team && x.def.builder && s_can(this, x, id)).map(x => x.id), ok = l.filter(q => q.ok), z = l[l.length - 1]; if (!b.length) { this.cancel(); return; }
    if (!ok.length) { this.cb.onMsg?.(`Can't build here: ${l[0]?.reason || 'blocked'}`, 'warn'); return; }
    // walls: the tool stays in the hand until a right click, and every further line joins the queue. Several builders start at different parts of the line
    const wall = this.place.def?.wall, same = wall && this.sel().some(x => b.includes(x.id) && x.orders.length && x.orders.every(o => o.type === 'build' && o.id === id)), q0 = shift || same;
    const yaw = Math.abs(l[0].x - z.x) >= Math.abs(l[0].z - z.z) ? 0 : Math.PI / 2, n = ok.length, put = (ids, q, queue) => this.sim.cmd(this.team, {k: 'order', ids, o: {type: 'build', id, x: q.x, z: q.z, yaw: q.yaw ?? yaw}, queue});
    if (wall && b.length > 1 && n > 1) b.forEach((e, k) => { const at = Math.floor(k * n / b.length); for (let i = 0; i < n; i++) put([e], ok[(at + i) % n], q0 || i > 0); });
    else ok.forEach((q, i) => put(b, q, q0 || i > 0));
    if (wall) { this.place.at = null; this.cb.onFlash?.(z.x, z.z, '#7dff8a'); if (!this.wallTip) { this.wallTip = true; this.cb.onMsg?.('Keep clicking or dragging to add walls. Right click ends', 'info'); } return; }
    if (!shift) this.cancel();
  }
  startPlace(id) {
    this.mode = null; this.clearGhost(); const f = this.sim.teams[this.team].faction;
    const c = {x: this.sim.w.x0 + this.sim.w.size / 2, z: this.sim.w.z0 + this.sim.w.size / 2}, st = this.sim.teams[this.team].home;
    const def = this.bank.getDef(id, f), yaw = def.solar || def.wind || def.wall ? 0 : Math.round((def.factory ? this.aim.yaw : Math.atan2(c.x - st.x, c.z - st.z)) / (Math.PI / 2)) * Math.PI / 2; // factory doors face the camera
    this.place = {id, def, yaw, ok: false, dry: !this.sel().some(e => e.team === this.team && this.sim.wetOk(e) && (e.def.builds?.includes(id) || this.sim.sandbox === e.team))}; this.ghost = this.bank.ghost(id, f); this.ghost.rotation.y = yaw; this.scene.add(this.ghost); this.frame = this.makeFrame(def); this.scene.add(this.frame.g); this.cb.onMode?.('place'); this.cb.onPlace?.(def);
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
      let r = pl.def.wall ? this.can( pl.id, sn(g.x), sn(g.z), pl.yaw) : this.can2( pl.id, g.x, g.z, pl.yaw, pl.atYaw === pl.yaw ? pl.last : null);
      if (pl.def.factory && !pl.turned) r = this.sim.doorYaw(this.team, pl.id, r, pl.yaw); // the camera side is blocked: the door takes a free side
      pl.at = {x: g.x, z: g.z}; pl.atYaw = pl.yaw; pl.atT = now; pl.last = r.ok ? {x: r.x, z: r.z} : null; Object.assign(pl, {x: r.x ?? g.x, z: r.z ?? g.z, face: r.yaw ?? pl.yaw, ok: r.ok, reason: r.reason, yieldF: r.yieldF}); pl.y = r.y ?? this.sim.padHeight(pl.def, pl.x, pl.z, pl.face); this.bank.setGhostOk(this.ghost, r.ok);
    }
    // glide to the spot instead of jumping
    const p = this.ghost.position, k = dt && pl.shown ? 1 - Math.exp(-dt * 22) : 1; pl.shown = true; p.set(p.x + (pl.x - p.x) * k, p.y + (pl.y - p.y) * k, p.z + (pl.z - p.z) * k); this.ghost.rotation.y = pl.face; this.drawFrame(p.x, p.z, pl.face, g.x, g.z);
  }
  doPlace(shift) {
    const pl = this.place; if (!pl) return; this.updateGhost();
    if (!pl.ok) { this.cb.onMsg?.(`Can't build here: ${pl.reason || 'blocked'}`, 'warn'); return; }
    const b = this.sel().filter(x => x.team === this.team && x.def.builder && s_can(this, x, pl.id));
    if (!b.length) { this.cancel(); return; }
    this.sim.cmd(this.team, {k: 'order', ids: b.map(x => x.id), o: {type: 'build', id: pl.id, x: pl.x, z: pl.z, yaw: pl.face}, queue: shift});
    this.cb.onFlash?.(pl.x, pl.z, '#7dff8a'); pl.last = null; pl.at = null;
    if (!shift) this.cancel();
  }
  cancel() { this.place = null; this.mode = null; this.route = null; this.stroke = null; this.wall = null; if (this.drag?.k === 'wall' || this.drag?.k === 'pat' || this.drag?.k === 'pt') this.drag = null; this.clearGhost(); this.cb.onMode?.(null); }
  // ---------- keys (all from the table in keys.js) ----------
  key(e, down) {
    const k = e.key?.length === 1 ? e.key.toLowerCase() : e.key || '', cam = CAMKEY[e.code || (/^[a-z]$/.test(k) ? 'Key' + k.toUpperCase() : k)];
    if (!down) { if ((k === 'Control' || k === 'Meta') && !this.mode) this.route = null; if (k === 'Alt') this.alt = false; if (cam) this.keys.delete(cam); if (k === 'Meta' || k === 'OS') this.keys.clear(); return; } // a release always counts, whatever has the focus
    if (!this.active || e.target.closest?.('input:not([type=range],[type=checkbox],[type=radio],[type=button]),textarea,[contenteditable]')) return;
    if (k === 'Alt') { this.alt = true; e.preventDefault(); return; } // Alt alone would move the keyboard to the browser menu
    const list = e.target.closest?.('select'); if (list && this.paused?.()) return; if (list) list.blur(); // a list used before must not swallow the keys of the game
    // W A S D and the arrows pan and Q / E rotate in every situation
    if (cam && !e.ctrlKey && !e.metaKey && !e.altKey) { if (e.code?.startsWith('Arrow') || k.startsWith('Arrow')) e.preventDefault(); this.keys.add(cam); return; }
    const K = keyOf(e), speed = K === '=' || K === '+' ? 1 : K === '-' ? -1 : 0; if (e.repeat && !speed) return;
    if (K === 'F2' || K === 'F3') { e.preventDefault(); this.cycle(K === 'F2' ? 'factory' : 'builder', e.shiftKey); return; }
    if (K === 'Escape') { if (this.place || this.mode) this.cancel(); else if (this.view.selected.size && !this.paused?.()) this.setSelection([]); else this.cb.onPause?.(); return; }
    if (this.paused?.()) return;
    if (K === 'Enter' && this.mode === 'patrol') { e.preventDefault(); this.setMode(null); return; }
    const n = /^Digit\d$/.test(e.code || '') ? e.code[5] : /^\d$/.test(K) ? K : '';
    if (n) {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.groups[n] = [...this.view.selected]; this.groupForm[n] = this.formOf(); this.cb.onMsg?.(`Group ${n} set (${this.groups[n].length})`, 'info'); }
      else if (this.groups[n]) { const ids = this.groups[n].filter(id => this.sim.get(id)); const now = performance.now(); if (this.lastGroup === n && now - this.lastGroupT < 400 && ids.length) { const u = this.sim.get(ids[0]); this.glide(u.x, u.z); } this.lastGroup = n; this.lastGroupT = now; const k = this.groupForm[n]; for (const id of ids) k ? this.forms.set(id, k) : this.forms.delete(id); this.setSelection(ids); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (K === GLOBAL.menu[1]) { if (this.cb.onBuildTab?.(e.shiftKey ? -1 : 1)) e.preventDefault(); return; }
    if (this.place && K === 'R') { this.place.turned = true; this.place.yaw = (this.place.face ?? this.place.yaw) + (e.shiftKey ? -1 : 1) * Math.PI / 2; return; } // turn the building that is being placed
    if (K === ORDERS.destroy[1]) { e.preventDefault(); if (!(this.mouse.in && this.unplanAt(this.mouse))) this.cb.onDestroy?.(); return; }
    if (K === ORDERS.form[1] && this.marchers().length > 1) { this.nextForm(e.shiftKey ? -1 : 1); return; }
    if (this.cb.onOrderKey?.(K)) return; // an order button on screen carries this key
    if (this.cb.onBuildKey?.(K, e)) return; // or a build button does
    if (K === GLOBAL.idle[1]) this.nextIdle();
    else if (K === GLOBAL.badges[1]) this.cb.onBadges?.();
    else if (K === ORDERS.upgrade[1]) this.cb.onUpgrade?.();
    else if (speed) this.cb.onSpeed?.(speed);
    else if (K === 'Home' || K === GLOBAL.home[1]) { const c = this.sim.get(this.sim.teams[this.team].commander); if (c) { this.glide(c.x, c.z); this.setSelection([c.id]); } }
  }
}
