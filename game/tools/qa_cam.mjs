// Camera check without a browser: a scripted path (keys, edges, wheel, rotation, glide, focus loss) over rough maps.
// node tools/simtest.mjs --script tools/qa_cam.mjs   → no frame may move further than the speed allows, same end point at every frame rate
import {fileURLToPath} from 'node:url';
const {make} = T, src = process.env.SRC || fileURLToPath(new URL('..', import.meta.url)); let fail = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) fail++; };
const mk = () => { const L = {}; return {L, addEventListener: (e, f) => (L[e] ||= []).push(f), removeEventListener() {}, fire(e, o = {}) { for (const f of L[e] || []) f({preventDefault() {}, isTrusted: true, ...o}); }}; };
const win = globalThis.window = mk(), doc = globalThis.document = Object.assign(mk(), {documentElement: mk(), body: {}, activeElement: null, hidden: false});
const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), {pathToFileURL} = await import('node:url'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cam-')); process.on('exit', () => fs.rmSync(dir, {recursive: true, force: true}));
fs.copyFileSync(path.join(src, 'play_input.js'), dir + '/i.mjs'); fs.writeFileSync(dir + '/package.json', '{"type":"module"}'); for (const f of ['play_aim.js', 'keys.js']) if (fs.existsSync(path.join(src, f))) fs.copyFileSync(path.join(src, f), path.join(dir, f)); fs.symlinkSync('/tmp/pv/node_modules', dir + '/node_modules'); const {Input} = await import(pathToFileURL(dir + '/i.mjs').href), THREE = await import(pathToFileURL('/tmp/pv/node_modules/three/build/three.module.js').href);
const key = (code, k, down) => win.fire(down ? 'keydown' : 'keyup', {code, key: k, target: {closest: () => null, matches: () => false}});
function rig(map) {
  const sim = make(map, 1), dom = Object.assign(mk(), {getBoundingClientRect: () => ({left: 0, top: 0, right: 1280, bottom: 720, width: 1280, height: 720}), setPointerCapture() {}}); for (const o of [win, doc, doc.documentElement]) for (const k in o.L) delete o.L[k];
  const camera = new THREE.PerspectiveCamera(50, 1280 / 720, 1, 5000), inp = new Input({dom, overlay: {width: 1280, clientWidth: 1280}, camera, view: {selected: new Set(), screen: new Map()}, sim, team: 0, bank: {}, scene: {}, cb: {}, paused: () => false}); return {sim, dom, inp, camera};
}
const near = (x, y, o = {}) => win.fire('pointermove', {clientX: x, clientY: y, buttons: 0, target: o.ui ? {} : cur.dom, ...o}); let cur;
function path1(map, fps, hitch) {
  const r = cur = rig(map), {inp, camera, dom} = r, u = r.sim.teams[0].commander; inp.view.selected = new Set([u]); inp.update(1 / fps); inp.lastT = undefined; const P = []; let t = 0, n = 0;
  const S = [[.2, () => key('KeyW', 'w', 1)], [1.2, () => key('KeyD', 'd', 1)], [1.6, () => key('KeyW', 'W', 0)], [2, () => dom.fire('wheel', {deltaY: 300, clientX: 900, clientY: 300})], [2.3, () => key('KeyD', 'd', 0)], [2.5, () => key('KeyE', 'e', 1)], [3, () => key('KeyE', 'e', 0)], [3, () => key('ArrowUp', 'ArrowUp', 1)], [3.5, () => dom.fire('wheel', {deltaY: -400, clientX: 400, clientY: 500})], [4.5, () => key('ArrowUp', 'ArrowUp', 0)], [5, () => near(1279, 300, {ui: true})], [6, () => near(600, 300)], [6.5, () => key('KeyH', 'h', 1)], [8, () => key('KeyS', 's', 1)], [9, () => key('KeyS', 's', 0)]]; let i = 0;
  while (t < 10) { while (i < S.length && S[i][0] <= t + 1e-6) S[i++][1](); let dt = 1 / fps; if (hitch && ++n % 40 === 0) dt = .18; inp.lastT = performance.now() + 1e6; inp.update(dt); t += dt; P.push({x: camera.position.x, y: camera.position.y, z: camera.position.z, cx: inp.cam.x, cz: inp.cam.z, d: inp.cam.dist, dt, gl: !!inp.aim.glide, t, g: inp.camGround, l: inp.camLift}); }
  return {P, inp, r};
}
for (const map of ['highland', 'red_mesa', 'gull_cliffs']) {
  const {P, inp} = path1(map, 60, false); let worst = 0, acc = 0, dy = 0, ay = 0, w = null;
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], q = Math.hypot(b.cx - a.cx, b.cz - a.cz) / b.dt / (b.d * 1.35 + 12); if (!b.gl && !a.gl) worst = Math.max(worst, q); dy = Math.max(dy, Math.abs(b.y - a.y) / b.d); if (i > 1) { const o = P[i - 2], s = Math.hypot(b.x - 2 * a.x + o.x, b.z - 2 * a.z + o.z) / b.d; if (!b.gl && !a.gl && !o.gl) acc = Math.max(acc, s); const v = Math.abs(b.y - 2 * a.y + o.y) / b.d; if (v > ay) { ay = v; w = b; } } }
  ok(worst < 1.9, `${map}: fastest view move ${worst.toFixed(2)} × pan speed`); ok(dy < .06, `${map}: height change per frame at most ${(dy * 100).toFixed(1)}% of the distance`); ok(acc < .035, `${map}: speed change per frame sideways ${(acc * 100).toFixed(2)}%`); ok(ay < .03, `${map}: speed change per frame in height ${(ay * 100).toFixed(2)}% (t ${w.t.toFixed(2)})`);
  const at = P => P.find(p => p.t >= 6.4), A = at(path1(map, 30, false).P), B = at(P), C = at(path1(map, 144, false).P); ok(Math.max(Math.hypot(A.cx - B.cx, A.cz - B.cz), Math.hypot(C.cx - B.cx, C.cz - B.cz)) < B.d * .12, `${map}: end point 30 / 60 / 144 fps differs by ${Math.hypot(A.cx - B.cx, A.cz - B.cz).toFixed(1)} / ${Math.hypot(C.cx - B.cx, C.cz - B.cz).toFixed(1)} of ${B.d.toFixed(0)}`);
  const H = path1(map, 60, true).P; let j = 0; for (let i = 1; i < H.length; i++) if (!H[i].gl && !H[i - 1].gl) j = Math.max(j, Math.hypot(H[i].cx - H[i - 1].cx, H[i].cz - H[i - 1].cz) / H[i].d); ok(j < .3, `${map}: with 180 ms hitches one frame moves at most ${(j * 100).toFixed(0)}% of the distance`);
}
{ // keys never hang and never get lost
  const {inp, r} = path1('greenvale', 60, false), run = n => { const a = {...inp.cam}; for (let i = 0; i < n; i++) inp.update(1 / 60); return Math.hypot(inp.cam.x - a.x, inp.cam.z - a.z); }; inp.jump(0, 0); run(60);
  ok(run(30) < .01, 'camera rests without input'); key('KeyW', 'w', 1); ok(run(30) > 20, 'W pans with a unit selected'); key('KeyB', 'b', 1); ok(run(30) > 20, 'still pans after B'); inp.armed = false; key('ShiftLeft', 'Shift', 1); key('KeyW', 'W', 0); run(60); ok(run(30) < .01, 'W released while Shift is held');
  key('KeyA', 'a', 1); win.fire('blur'); run(60); ok(run(30) < .01, 'focus lost: stops'); key('KeyA', 'a', 1); ok(run(30) > 20, 'auto repeat picks up again'); inp.active = false; key('KeyA', 'a', 0); inp.active = true; run(60); ok(run(30) < .01, 'release counts while the tab is hidden');
  inp.jump(1e5, 1e5); key('KeyD', 'd', 1); run(120); const w = r.sim.w; ok(inp.cam.x <= w.x0 + w.size && inp.cam.z <= w.z0 + w.size, 'clamped at the map edge'); key('KeyD', 'd', 0);
  inp.jump(0, 0); run(30); const p0 = inp.pick(900, 250); r.dom.fire('wheel', {deltaY: -500, clientX: 900, clientY: 250}); run(90); const p1 = inp.pick(900, 250); ok(p0 && p1 && Math.hypot(p0.x - p1.x, p0.z - p1.z) < inp.cam.dist * .12, `zoom keeps the point under the cursor (${p0 && p1 ? Math.hypot(p0.x - p1.x, p0.z - p1.z).toFixed(1) : '?'} off)`);
}
process.exitCode = fail ? 1 : 0;
