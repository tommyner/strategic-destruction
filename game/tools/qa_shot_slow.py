#!/usr/bin/env python3
"""Test harness for the preview. Copies the site with a local three.js, opens a tab, runs JS steps, saves screenshots.
Usage: python3 tools/shot.py --tab units --out /tmp/myshots [--js "await preview.tab('units').api.select('fighter')"] [--wait 2500] [--shots 1] [--every 1500]
Each --js step runs in order; after each step it waits --wait ms and saves a screenshot. Prints console errors at the end."""
import argparse, os, shutil, socket, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
ap = argparse.ArgumentParser(); ap.add_argument('--tab', default='units'); ap.add_argument('--out', required=True)
ap.add_argument('--js', action='append', default=[]); ap.add_argument('--wait', type=int, default=2500)
ap.add_argument('--size', default='1300x760'); a = ap.parse_args()
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
site = tempfile.mkdtemp(prefix='site-'); shutil.copytree(src, site, dirs_exist_ok=True, ignore=shutil.ignore_patterns('tools', '*.md'))
shutil.copytree('/tmp/pv/node_modules/three', os.path.join(site, 'three'))
p = os.path.join(site, 'index.html'); s = open(p).read().replace('https://cdn.jsdelivr.net/npm/three@0.160.0/', './three/'); open(p, 'w').write(s)
so = socket.socket(); so.bind(('127.0.0.1', 0)); port = so.getsockname()[1]; so.close()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '-d', site], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
os.makedirs(a.out, exist_ok=True); time.sleep(.8); errs = []; w, h = map(int, a.size.split('x'))
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.on('console', lambda m: m.type == 'error' and 'favicon' not in m.text and '404' not in m.text and errs.append(m.text))
        pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        pg.goto(f'http://127.0.0.1:{port}/index.html#{a.tab}'); pg.wait_for_timeout(a.wait + 1500)
        pg.screenshot(path=os.path.join(a.out, '0.png'), timeout=120000)
        for i, js in enumerate(a.js, 1):
            try: pg.evaluate(f'(async()=>{{ {js} }})()')
            except Exception as e: errs.append(f'STEP {i} ERR {e}')
            pg.wait_for_timeout(a.wait); pg.screenshot(path=os.path.join(a.out, f'{i}.png'), timeout=120000)
        b.close()
finally:
    srv.terminate(); shutil.rmtree(site, ignore_errors=True)
print('screenshots in', a.out); print('ERRORS:', errs[:15] if errs else 'none')
