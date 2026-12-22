#!/usr/bin/env python3
"""Contact sheets of baked models (play_models.js) as the match shows them, plus a model check.
python3 tools/qa_sheet.py --out /tmp/x [--ids a,b,c | --kind building|unit] [--side av] [--views near,far,close,rear,top] [--cols 8] [--tile 200] [--check]
near = camera 80, far = camera 150 (true match pixels), close/rear/top = fitted to the tile. Writes sheet_<view>_<n>.png and, with --check, check.json"""
import argparse, base64, json, os, shutil, socket, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
ap = argparse.ArgumentParser(); ap.add_argument('--out', required=True); ap.add_argument('--ids', default=''); ap.add_argument('--kind', default='')
ap.add_argument('--side', default='av'); ap.add_argument('--views', default='near,far'); ap.add_argument('--cols', type=int, default=8); ap.add_argument('--rows', type=int, default=6)
ap.add_argument('--tile', type=int, default=200); ap.add_argument('--check', action='store_true'); ap.add_argument('--src', default=''); ap.add_argument('--mode', default=''); ap.add_argument('--paint', default='', help='colours for a and v, e.g. ffd500,7d45c8; several pairs with ; = every model once per pair'); a = ap.parse_args()
src = a.src or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
site = tempfile.mkdtemp(prefix='sheet-'); shutil.copytree(src, site, dirs_exist_ok=True, ignore=shutil.ignore_patterns('tools', '*.md'))
shutil.copytree('/tmp/pv/node_modules/three', os.path.join(site, 'three'))
HTML = '''<!DOCTYPE html><body style="margin:0"><script type="importmap">{"imports":{"three":"./three/build/three.module.js","three/addons/":"./three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import {ModelBank} from './play_models.js'; import * as ECO from './economy.js'; import {setEconomy, getDef} from './play_data.js'; import {toonSoft} from './lib.js'; const PT = await import('./play_paint.js').then(m => m.paint, () => null);
const U = (await import('./units_catalog.js')).CATALOG, S = (await import('./structures_catalog.js')).CATALOG; setEconomy(ECO);
const O = window.OPT, T = O.tile, r = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); r.setSize(T, T); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.localClippingEnabled = true;
const bug = []; const w0 = console.warn; console.warn = (...q) => { bug.push(q.map(String).join(' ')); w0(...q); };
const __t0 = performance.now(), cat = [...S.map(e => [e, 'building']), ...U.map(e => [e, 'unit'])]; let list = cat.filter(([e, k]) => O.ids.length ? O.ids.includes(e.id) : !O.kind || k === O.kind); if (O.ids.length) list.sort((x, y) => O.ids.indexOf(x[0].id) - O.ids.indexOf(y[0].id));
const cells = []; for (const [e] of list) for (const f of O.side) for (const c of O.paint.length ? O.paint : [null]) cells.push([e, f, c]);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x86b866); const bank = new ModelBank(scene, [U, S], getDef);
scene.add(new THREE.HemisphereLight(0xffffff, 0x667755, 1.2)); const sun = new THREE.DirectionalLight(0xfff4e0, 2.4); sun.position.set(-60, 100, 50); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .2; sun.shadow.bias = -.0006; scene.add(sun);
const gm = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), toonSoft(0x86b866)), wm = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), toonSoft(0x3f9ac0, {transparent: true, opacity: .8})); gm.receiveShadow = true; scene.add(gm, wm);
const cam = new THREE.PerspectiveCamera(45, 1, 1, 2000), out = {}, info = {}, VH = 760, WHITE = new THREE.Color(1, 1, 1);
const sheet = n => { const c = document.createElement('canvas'); c.width = T * O.cols; c.height = (T + 16) * n; const x = c.getContext('2d'); x.fillStyle = '#10161d'; x.fillRect(0, 0, c.width, c.height); return [c, x]; };
const per = O.cols * O.rows, pages = Math.ceil(cells.length / per), sh = {}; for (const v of O.views) sh[v] = Array.from({length: pages}, (_, i) => sheet(Math.ceil(Math.min(per, cells.length - i * per) / O.cols)));
for (let i = 0; i < cells.length; i++) {
  const [e, f, pc] = cells[i]; if (pc && PT) { PT.set('a', '#' + pc[0], true); PT.set('v', '#' + (pc[1] || pc[0]), true); }
  const n0 = bug.length, p = bank.proto(e.id, f), d = p.def, wet = d.domain === 'sea' || d.domain === 'sub' || d.domain === 'water_building' || d.placement === 'water' || d.placement === 'shore', air = d.domain === 'air';
  gm.visible = !wet; wm.visible = wet; const y = air ? 8 - p.box.min.y * p.s : d.domain === 'sub' ? 3 : 0;
  if (O.check) { let tri = 0, ol = 0; for (const q of p.parts) { const c = q.geo.index.count / 3; if (q.ol) ol += c; else tri += c; } let nan = false; for (const q of p.parts) if (!isFinite(q.geo.boundingSphere.radius)) nan = true;
    let raw = 0; p.root.traverse(o => { if (o.isMesh && o.material !== undefined && !o.material.isShaderMaterial) raw++; });
    info[e.id + '|' + f] = {src: p.src, s: +p.s.toFixed(2), parts: raw, draws: p.parts.length, dyn: p.dyn.length, tri: Math.round(tri), tur: p.tur.length, bar: !!p.ud.barrel, nm: p.muzzles.length, wt: [...new Set(p.muzzles.flatMap(m => m.wt || ['-']))], weapons: d.weapons.map(w => w.type), nano: !!p.nano, builder: !!d.buildPower, exit: !!p.ud.exit, factory: !!d.produces, box: [...p.box.min.toArray(), ...p.box.max.toArray()].map(v => +v.toFixed(2)), fp: p.footprint, dfp: d.footprint, size: d.size, stride: +p.stride.toFixed(2), badMz: p.muzzles.some(m => !isFinite(m.w.x) || !p.box.clone().expandByScalar(.6).containsPoint(m.w)), nan, warn: bug.slice(n0)}; }
  const pose = d.solar ? {t: 1, sun: [.6, .8]} : {t: 1.3, walk: 0}; const mats = p.dyn.length && O.mode !== 'rest' ? bank.pose(p, pose) : p.rest;
  const body = new THREE.Matrix4().compose(new THREE.Vector3(0, y + p.yOff, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, .6, 0)), new THREE.Vector3(p.s, p.s, p.s));
  bank.begin(); bank.add(p, body, mats || p.mats, WHITE); bank.end();
  const c = new THREE.Vector3((p.box.min.x + p.box.max.x) / 2, 0, (p.box.min.z + p.box.max.z) / 2).multiplyScalar(p.s).applyAxisAngle(new THREE.Vector3(0, 1, 0), .6), sz = p.box.getSize(new THREE.Vector3()), R = sz.length() / 2 * p.s; c.y = y + p.yOff + (p.box.min.y + p.box.max.y) / 2 * p.s; if (wet) c.y = Math.max(c.y, 0);
  const B = R * 1.4 + 6; Object.assign(sun.shadow.camera, {left: -B, right: B, top: B, bottom: -B, near: 1, far: 400}); sun.shadow.camera.updateProjectionMatrix(); sun.target.position.copy(c); sun.target.updateMatrixWorld(); sun.position.copy(c).add(new THREE.Vector3(-60, 100, 50));
  for (const v of O.views) {
    const el = v === 'top' ? 1.5 : v === 'side' || v === 'rear' ? .28 : .9, az = v === 'rear' ? Math.PI + .9 : v === 'side' ? 1.9 : 0; let dist;
    if (v === 'near' || v === 'far') { dist = v === 'near' ? 80 : 150; cam.fov = 2 * Math.atan(Math.tan(45 / 2 * Math.PI / 180) * T / VH) * 180 / Math.PI; const px = R * 2 / (2 * dist * Math.tan(45 / 2 * Math.PI / 180) / VH); if (px > T * 1.05) cam.fov = 2 * Math.atan(R * 1.02 / dist) * 180 / Math.PI; }
    else { cam.fov = 30; dist = R / Math.sin(15 * Math.PI / 180) * .92; }
    cam.updateProjectionMatrix(); cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(c); cam.lookAt(c); cam.far = 3000; r.render(scene, cam);
    const [, x] = sh[v][Math.floor(i / per)], k = i % per, X = (k % O.cols) * T, Y = Math.floor(k / O.cols) * (T + 16); x.drawImage(r.domElement, X, Y); x.fillStyle = f === 'a' ? '#8fc0ff' : '#ff9a8a'; x.font = '12px sans-serif'; x.fillText(e.id + ' ' + f, X + 4, Y + T + 12);
  }
}
console.log('sheet ms', performance.now() - __t0); window.RES = {sheets: Object.fromEntries(Object.entries(sh).map(([k, v]) => [k, v.map(c => c[0].toDataURL('image/png'))])), info, bug};
</script>'''
open(os.path.join(site, 'sheet.html'), 'w').write(HTML)
so = socket.socket(); so.bind(('127.0.0.1', 0)); port = so.getsockname()[1]; so.close()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '-d', site], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.8); errs = []; os.makedirs(a.out, exist_ok=True)
opt = dict(ids=[i for i in a.ids.split(',') if i], kind=a.kind, side=list(a.side), views=a.views.split(','), cols=a.cols, rows=a.rows, tile=a.tile, check=a.check, mode=a.mode, paint=[q.split(',') for q in a.paint.split(';') if q])
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = b.new_page(viewport={'width': 400, 'height': 400}); pg.on('console', lambda m: m.type == 'error' and 'favicon' not in m.text and '404' not in m.text and errs.append(m.text)); pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        pg.add_init_script('window.OPT=' + json.dumps(opt)); pg.goto(f'http://127.0.0.1:{port}/sheet.html'); t = time.time()
        while time.time() - t < 560 and not pg.evaluate('!!window.RES') and not any('PAGEERR' in e for e in errs): pg.wait_for_timeout(1000)
        res = pg.evaluate('window.RES') or {'sheets': {}, 'info': {}, 'bug': []}; b.close()
finally:
    srv.terminate(); shutil.rmtree(site, ignore_errors=True)
for v, l in res['sheets'].items():
    for i, u in enumerate(l): open(os.path.join(a.out, f'sheet_{v}_{i}.png'), 'wb').write(base64.b64decode(u.split(',')[1]))
if a.check: json.dump(res['info'], open(os.path.join(a.out, 'check.json'), 'w'))
print('sheets', {k: len(v) for k, v in res['sheets'].items()}, 'WARN', res['bug'][:10], 'ERRORS', errs[:10] or 'none')
