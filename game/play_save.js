// Saved matches. freeze() takes the whole state of a running match (sim, ground, paths, computer players), thaw() puts it into a freshly
// started match on the same map, which then goes on exactly as the saved one would have (tools/savetest.mjs compares both, second by second).
// The state is written as a list of objects that point at each other by number. Definitions and weapons are written by name, functions never.
const TYPES = {Float32Array, Float64Array, Int32Array, Uint32Array, Uint16Array, Int16Array, Uint8Array, Int8Array, Uint8ClampedArray};
export const FORMAT = 1, SKIP = {sim: ['w', 'events', 'cmds', 'sums', 'nav'], nav: ['q', 'once', 'slow'], ai: ['sim']};

// k: {DEFS ids, getDef}; classes: {name: class} of the helpers that live inside the state (path fields)
function names(k) { const m = new Map(); for (const id of k.ids) for (const f of ['a', 'v']) { const d = k.getDef(id, f); if (!d) continue; m.set(d, ['d', id, f]); d.weapons.forEach((w, i) => m.has(w) || m.set(w, ['w', id, f, i])); } return m; }
const targets = (sim, ais) => [['sim', sim, SKIP.sim], ['nav', sim.nav, sim.nav.job ? ['q'] : SKIP.nav], ...ais.map((a, i) => ['ai' + i, a, SKIP.ai])];

export function freeze(sim, ais, k) {
  const known = names(k), at = new Map(), todo = [], nodes = [], bins = []; let size = 0; const T = targets(sim, ais), cls = Object.entries(k.classes);
  known.set(sim.w, ['x', 'world']); known.set(sim.nav.q, ['x', 'q']); for (const [n, o] of T) known.set(o, ['x', n]);
  const enc = v => {
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return v; if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : ['n', String(Object.is(v, -0) ? '-0' : v)]; if (typeof v !== 'object') return ['u'];
    const q = known.get(v); if (q) return q; let i = at.get(v); if (i === undefined) { at.set(v, i = todo.length); todo.push(v); } return ['r', i];
  };
  const bag = (o, skip = []) => { const out = []; for (const p of Object.keys(o)) if (!skip.includes(p) && o[p] !== undefined && typeof o[p] !== 'function') out.push(p, enc(o[p])); return out; };
  const roots = T.map(([n, o, skip]) => [n, bag(o, skip)]);
  for (let i = 0; i < todo.length; i++) {
    const v = todo[i];
    if (Array.isArray(v)) nodes.push(['a', ...v.map(enc)]); else if (v instanceof Map) { const l = ['m']; for (const [a, b] of v) l.push(enc(a), enc(b)); nodes.push(l); } else if (v instanceof Set) nodes.push(['s', ...[...v].map(enc)]);
    else if (ArrayBuffer.isView(v)) { const pad = (8 - size % 8) % 8; size += pad; nodes.push(['t', v.constructor.name, size, v.length]); bins.push([size, new Uint8Array(v.buffer, v.byteOffset, v.byteLength)]); size += v.byteLength; }
    else { const c = cls.find(([, C]) => v instanceof C); nodes.push(['o', c ? c[0] : 0, ...bag(v)]); }
  }
  const ground = sim.w.dumpGround?.() || null; if (ground) for (const p of ['at', 'y']) { size += (8 - size % 8) % 8; const v = ground[p]; ground[p] = [v.constructor.name, size, v.length]; bins.push([size, new Uint8Array(v.buffer, v.byteOffset, v.byteLength)]); size += v.byteLength; }
  const text = new TextEncoder().encode(JSON.stringify({format: FORMAT, seed: sim.seed, roots, nodes, ground})), head = Math.ceil((text.length + 8) / 8) * 8, out = new Uint8Array(head + size);
  new DataView(out.buffer).setUint32(0, text.length); out.set(text, 8); for (const [o, b] of bins) out.set(b, head + o); return out;
}

// Saves of network matches come from other people: names of fields, types and references are checked, so a made-up file can only fail
const BAD = new Set(['__proto__', 'constructor', 'prototype']);
export function thaw(bytes, sim, ais, k) {
  const ids = new Set(k.ids);
  const b = bytes.byteOffset % 8 ? bytes.slice() : bytes, n = new DataView(b.buffer, b.byteOffset).getUint32(0), S = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), head = Math.ceil((n + 8) / 8) * 8; if (S.format !== FORMAT) throw new Error('This save comes from another version of the game');
  const arr = (t, o, l) => { const C = Object.hasOwn(TYPES, t) && TYPES[t]; if (!C) throw new Error('This save is damaged'); const p = b.byteOffset + head + o; return new C(b.buffer.slice(p, p + l * C.BYTES_PER_ELEMENT)); }, T = targets(sim, ais), stat = {world: sim.w, q: sim.nav.q}; for (const [name, o] of T) stat[name] = o;
  if (S.ground) sim.w.loadGround(arr(...S.ground.at), arr(...S.ground.y));
  const L = S.nodes.map(q => q[0] === 'a' ? [] : q[0] === 'm' ? new Map() : q[0] === 's' ? new Set() : q[0] === 't' ? arr(q[1], q[2], q[3]) : q[1] && Object.hasOwn(k.classes, q[1]) ? Object.create(k.classes[q[1]].prototype) : {});
  const dec = v => { if (!Array.isArray(v)) return v; const [t, a, f, i] = v; if (t === 'r') return L[a]; if (t === 'd' || t === 'w') { const d = ids.has(a) && (f === 'a' || f === 'v') ? k.getDef(a, f) : null; if (!d) throw new Error('This save needs something that is no longer in the game: ' + a); return t === 'd' ? d : d.weapons[i]; } if (t === 'x') return Object.hasOwn(stat, a) ? stat[a] : undefined; if (t === 'n') return a === '-0' ? -0 : Number(a); return undefined; };
  const fill = (o, l, i = 0) => { for (; i < l.length; i += 2) { if (typeof l[i] !== 'string' || BAD.has(l[i]) || typeof o[l[i]] === 'function') throw new Error('This save is damaged'); o[l[i]] = dec(l[i + 1]); } };
  S.nodes.forEach((q, i) => { const o = L[i]; if (q[0] === 'a') for (let j = 1; j < q.length; j++) o.push(dec(q[j])); else if (q[0] === 'm') for (let j = 1; j < q.length; j += 2) o.set(dec(q[j]), dec(q[j + 1])); else if (q[0] === 's') for (let j = 1; j < q.length; j++) o.add(dec(q[j])); else if (q[0] === 'o') fill(o, q, 2); });
  for (const [name, l] of S.roots) { const [, o, skip] = T.find(q => q[0] === name) || []; if (!o) throw new Error('This save has other players'); const have = new Set(l.filter((_, i) => i % 2 === 0)); for (const p of Object.keys(o)) if (!have.has(p) && !skip.includes(p) && typeof o[p] !== 'function') delete o[p]; fill(o, l); }
  sim.events = []; sim.cmds = []; sim.sums = []; return sim;
}

// ---------- packing and the store in the browser ----------
const flow = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
export const squeeze = bytes => flow(bytes, new CompressionStream('gzip')), unsqueeze = bytes => flow(bytes, new DecompressionStream('gzip'));
let dbP = null;
const db = () => dbP ||= new Promise((ok, no) => { const r = indexedDB.open('sh-saves', 1); r.onupgradeneeded = () => { r.result.createObjectStore('info', {keyPath: 'id'}); r.result.createObjectStore('data'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbP = null; no(r.error); }; });
const run = async (mode, f) => { const t = (await db()).transaction(['info', 'data'], mode), q = f(t.objectStore('info'), t.objectStore('data')); return new Promise((ok, no) => { t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('The save could not be written')); }); };
export const store = {
  list: async () => (await run('readonly', i => i.getAll())).sort((a, b) => b.when - a.when),
  put: (info, bytes) => run('readwrite', (i, d) => { i.put(info); d.put(bytes, info.id); }),
  get: id => run('readonly', (i, d) => d.get(id)), info: id => run('readonly', i => i.get(id)),
  remove: id => run('readwrite', (i, d) => { i.delete(id); d.delete(id); })
};
