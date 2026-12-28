import os,shutil,socket,subprocess,sys,tempfile,time,json
from playwright.sync_api import sync_playwright
src='/home/claude/preview2';site=tempfile.mkdtemp();shutil.copytree(src,site,dirs_exist_ok=True,ignore=shutil.ignore_patterns('tools','*.md'));shutil.copytree('/tmp/pv/node_modules/three',site+'/three')
p=site+'/index.html';s=open(p).read().replace('https://cdn.jsdelivr.net/npm/three@0.160.0/','./three/');open(p,'w').write(s)
so=socket.socket();so.bind(('127.0.0.1',0));port=so.getsockname()[1];so.close()
srv=subprocess.Popen([sys.executable,'-m','http.server',str(port),'-d',site],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.8);errs=[];os.makedirs('/tmp/lead/h',exist_ok=True)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':1300,'height':760});g.on('console',lambda m:m.type=='error' and '404' not in m.text and errs.append(m.text));g.on('pageerror',lambda e:errs.append('PAGE '+str(e)))
    g.goto(f'http://127.0.0.1:{port}/index.html#play');(g.click('[data-go=solo]',timeout=60000),g.click('[data-go=setup]'));g.click('.pl-start');g.wait_for_function("document.body.classList.contains('play-full')",timeout=60000);g.wait_for_timeout(3000)
    g.keyboard.press('h');g.wait_for_timeout(2500);g.screenshot(path='/tmp/lead/h/1.png')
    btns=g.evaluate("[...document.querySelectorAll('.pl-hud button')].map(b=>[b.className,b.title||b.textContent.trim().slice(0,30),b.dataset.id||''])");print(len(btns),btns[:40])
    t=g.query_selector('.pl-hud [data-id=solar_tracker]') 
    print('solar btn',bool(t))
    if t:
      t.click();g.wait_for_timeout(500);g.mouse.move(820,330);g.wait_for_timeout(1500);g.screenshot(path='/tmp/lead/h/2.png');g.mouse.click(820,330);g.wait_for_timeout(1500)
    print(json.dumps(g.evaluate("(()=>{const a=preview.tab('play').api;a.fast(25);return a.debug()})()"))[:700]);g.wait_for_timeout(1500);g.screenshot(path='/tmp/lead/h/3.png')
    b.close()
finally: srv.terminate();shutil.rmtree(site)
print('ERR',errs[:8])
