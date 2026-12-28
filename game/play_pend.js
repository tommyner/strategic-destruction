// Orders of a network match that are on their way: given here, but not back from the server yet. The screen shows them as if they were carried out already.
// Nothing here touches the simulation: look(e) hands out a copy that reads through to the real thing and only differs in what the order will change.
// An entry goes when the order comes back, or after two seconds, so a refused order never stays on the screen.
import {getDef} from './play_data.js';
const KEEP = 2;
export class Pending {
  constructor(sim, team, changed) { this.sim = sim; this.team = team; this.changed = changed; this.l = []; this.memo = new Map(); this.tick = -1; }
  add(q) {
    const s = this.sim, p = {key: JSON.stringify(q), q, age: 0, ids: new Set(q.ids || (q.id ? [q.id] : []))};
    if (q.k === 'ground' && q.pts.length > 1) { // spread along the line in the same way as orderGround()
      const [a, b] = q.pts, dx = b.x - a.x, dz = b.z - a.z, L = q.ids.map(i => s.get(i)).filter(e => e?.def.armed).sort((p, q) => (p.x - q.x) * dx + (p.z - q.z) * dz); p.at = new Map(L.map((e, i) => { const u = L.length > 1 ? i / (L.length - 1) : .5; return [e.id, {x: a.x + dx * u, z: a.z + dz * u}]; }));
    }
    if (q.k === 'unplan') p.plan = this.plans().find(r => Math.abs(r.x - q.x) * 2 <= r.w + 1 && Math.abs(r.z - q.z) * 2 <= r.d + 1);
    if (q.k === 'dismantle') p.off = q.ids.map(i => s.get(i)).every(e => !e || this.look(e).tear);
    this.l.push(p); this.fresh();
  }
  back(q) { if (!this.l.length) return; const k = JSON.stringify(q), i = this.l.findIndex(p => p.key === k); if (i >= 0) { this.l.splice(i, 1); this.fresh(); } }
  age(dt) { if (!this.l.length) return; const n = this.l.length; for (const p of this.l) p.age += dt; this.l = this.l.filter(p => p.age < KEEP); if (this.l.length < n) this.fresh(); }
  clear() { if (this.l.length) { this.l = []; this.fresh(); } }
  fresh() { this.memo.clear(); this.changed(); }
  get on() { return this.l.length > 0; }
  // something as it will be when all orders under way are carried out; the thing itself when none is meant for it
  look(e) {
    if (!this.l.length || !e || e.team !== this.team) return e; if (this.tick !== this.sim.tick) { this.tick = this.sim.tick; this.memo.clear(); }
    let v = this.memo.get(e.id); if (v) return v; v = e; for (const p of this.l) if (p.ids.has(e.id) || p.plan && e.def.builder) v = this.apply(p, e, v) || v; this.memo.set(e.id, v); return v;
  }
  apply({q, at, plan, off}, e, v) { // e: the real thing, v: how it looks so far
    const d = e.def, s = this.sim, unit = d.kind === 'unit', put = o => Object.assign(Object.create(v), o), go = o => put({orders: q.queue ? [...v.orders, o] : [o]}), done = e.built >= 1;
    switch (q.k) {
      case 'make': return put({queue: [...v.queue, ...Array(q.n).fill(q.unit)].slice(0, 60)});
      case 'unmake': { const l = [...v.queue]; let prod = v.prod; for (let i = 0; i < q.n; i++) { const k = l.lastIndexOf(q.unit); if (k >= 0) l.splice(k, 1); else if (prod && s.get(prod)?.type === q.unit) prod = null; } return put({queue: l, prod}); }
      case 'power': return done && s.canSwitch(e) ? put({off: !q.on}) : null;
      case 'stay': return d.air ? put({stay: q.on}) : null;
      case 'destroy': return d.commander || e.built < 1 || !q.on === !v.doom ? null : put({doom: q.on ? s.t + 3 : 0});
      case 'dismantle': return d.kind === 'building' ? put({tear: !off}) : null;
      case 'upgrade': { const to = getDef(d.upgradeTo, e.f); return !to || v.upgrade || !done || to.tier > s.teams[e.team].tech + (d.factory || d.commander ? 1 : 0) ? null : put({upgrade: {to: d.upgradeTo, p: 0, rate: 1e-4}}); }
      case 'unplan': return plan && v.orders.some(o => o.type === 'build') ? put({orders: v.orders.filter(o => !(o.type === 'build' && !o.eid && o.id === plan.id && o.x === plan.x && o.z === plan.z))}) : null;
      case 'ground': { const p = at ? at.get(e.id) : q.pts[0]; return unit && done && d.armed && p ? go({type: 'ground', x: p.x, z: p.z}) : null; }
      case 'patrol': {
        if (d.factory && done) return put({rally: q.first || !v.rally?.pts ? {x: q.x, z: q.z, pts: [{x: q.x, z: q.z}]} : {...v.rally, pts: [...v.rally.pts, {x: q.x, z: q.z}]}}); if (!unit || !done || v.upgrade) return null;
        const n = {x: q.x, z: q.z, mx: q.x, mz: q.z}, o = !q.first && v.orders.at(-1); return o && o.type === 'patrol' && o.pts ? put({orders: [...v.orders.slice(0, -1), {...o, pts: [...o.pts, n]}]}) : go({type: 'patrol', x: q.x, z: q.z, a: {x: e.x, z: e.z}, pts: [n]});
      }
      case 'group': if (d.factory && done) { const r = v.rally; return put({rally: {x: q.x, z: q.z, ...(q.queue && r && !r.pts && !r.auto && {via: [...(r.via || []), {x: r.x, z: r.z}].slice(-12)})}}); } return unit && done && !v.upgrade ? go({type: q.type, x: q.x, z: q.z}) : null;
      case 'order': {
        const o = q.o, t = o.type; if (!done) return null; if (t === 'stop') return unit ? put({orders: [], doom: 0, ...(v.upgrade && {upgrade: null})}) : put({queue: [], upgrade: null, doom: 0}); if (!unit || v.upgrade || o.target === e.id) return null;
        return (t === 'attack' ? d.armed : t === 'super' ? d.super : t === 'land' || t === 'dock' ? d.air : t === 'guard' ? true : d.builder) ? go({...o}) : null;
      }
    } return null;
  }
  // the simulation as the building tools see it: places that were just ordered count as taken
  get view() { if (!this.l.some(p => p.q.k === 'unplan' || p.q.k === 'order' && p.q.o.type !== 'attack')) return this.sim; const T = this.sim.tick; if (this.vT !== T || !this.memo.has('sim')) { this.vT = T; const list = this.sim.list.map(e => e.def.builder ? this.look(e) : e); this.memo.set('sim', Object.create(this.sim, {list: {value: list}})); } return this.memo.get('sim'); }
  plans() { return this.view.plans(this.team); }
  // where a unit that has just got an order is going to turn: {x, z} or null
  toward(e) { if (!this.l.length) return null; const v = this.look(e); if (v === e) return null; const o = v.orders[0]; if (!o || o === e.orders[0] || o.type === 'patrol' && !o.pts) return null; if (o.x != null) return o; return o.target ? this.sim.get(o.target) : o.fid ? this.sim.features.get(o.fid) : null; }
}
