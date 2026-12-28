"""Plays the playtest with real mouse and keyboard input and checks that the game reacts. Usage: python3 tools/play_ui.py [outdir]"""
# TESTER: play_ui.py that waits for game frames instead of wall time and skips drawing except for pictures, so a busy machine cannot fail it
import os,shutil,socket,subprocess,sys,tempfile,time,json
from playwright.sync_api import sync_playwright
out=sys.argv[1] if len(sys.argv)>1 else '/tmp/play_ui';os.makedirs(out,exist_ok=True);src=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));site=tempfile.mkdtemp();shutil.copytree(src,site,dirs_exist_ok=True,ignore=shutil.ignore_patterns('tools','*.md'));shutil.copytree('/tmp/pv/node_modules/three',site+'/three')
p=site+'/index.html';s=open(p).read().replace('https://cdn.jsdelivr.net/npm/three@0.160.0/','./three/');open(p,'w').write(s)
so=socket.socket();so.bind(('127.0.0.1',0));port=so.getsockname()[1];so.close()
srv=subprocess.Popen([sys.executable,'-m','http.server',str(port),'-d',site],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.8);errs=[];fails=[]
def ok(c,m):
    print(('ok   ' if c else 'FAIL ')+m)
    if not c: fails.append(m)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':1100,'height':660});g.on('console',lambda m:m.type=='error' and '404' not in m.text and errs.append(m.text));g.on('pageerror',lambda e:errs.append('PAGE '+str(e)))
    g.set_default_timeout(400000);g.add_init_script("window.DRAW=false;window.__vw=9999;for(const C of [WebGL2RenderingContext,WebGLRenderingContext]){const v=C.prototype.viewport;C.prototype.viewport=function(x,y,w,h){window.__vw=w;return v.call(this,x,y,w,h)}}for(const C of [WebGL2RenderingContext,WebGLRenderingContext])for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements'])if(C.prototype[k]){const o=C.prototype[k];C.prototype[k]=function(...a){if(window.DRAW||window.__vw<=420)return o.apply(this,a)}};window.FR=0;(function f(){window.FR++;requestAnimationFrame(f)})()");g.goto(f'http://127.0.0.1:{port}/index.html#play');(g.click('[data-go=solo]',timeout=400000),g.click('[data-go=setup]'));g.click('.pl-start');g.wait_for_function("document.body.classList.contains('play-full')",timeout=400000);g.wait_for_timeout(2500)
    g.evaluate("""()=>{const a=preview.tab('play').api;window.A=a;window.S=a.sim();window.V=a.view();
      window.px=(x,z)=>{const v=V.camera.position.clone().set(x,Math.max(0,S.ground(x,z)),z).project(V.camera),c=V.renderer.domElement.getBoundingClientRect();return [c.left+(v.x*.5+.5)*c.width,c.top+(-v.y*.5+.5)*c.height]};
      window.mine=t=>S.list.filter(e=>e.alive&&e.team===0&&e.type===t);window.rich=()=>{for(const e of S.list)if(e.def.commander&&e.team===0)e.def={...e.def,storage:{m:9e5,e:9e6}};S.teams[0].m=5e5;S.teams[0].e=5e6}}""")
    _w=g.wait_for_timeout
    def fw(ms):
        n=g.evaluate("FR")+max(3,int(ms/60));g.wait_for_function(f"FR>={n}",timeout=240000)
    g.wait_for_timeout=fw;_s=g.screenshot
    def shot(**k): g.evaluate("DRAW=true");fw(120);_s(**k);g.evaluate("DRAW=false")
    g.screenshot=shot
    ev=g.evaluate;px=lambda x,z:ev(f'px({x},{z})')
    def click(x,z,**k): q=px(x,z);g.mouse.move(q[0],q[1]);g.wait_for_timeout(700);g.mouse.click(q[0],q[1],**k);g.wait_for_timeout(500)
    ev('rich()');g.keyboard.press('h');g.wait_for_timeout(900);ok(ev("V.selected.size")==1,'H selects the commander')
    g.click('.pl-hud [data-id=metal_extractor]');g.wait_for_timeout(700);c=ev("(()=>{const c=S.get(S.teams[0].commander);return [c.x,c.z]})()")
    ns=ev("(()=>{const c=S.get(S.teams[0].commander),r=V.renderer.domElement.getBoundingClientRect();return S.w.nodes.map(n=>[n.x,n.z,...px(n.x,n.z)]).filter(q=>q[2]>r.left+260&&q[2]<r.right-280&&q[3]>r.top+60&&q[3]<r.bottom-40).slice(0,2)})()");print('nodes on screen',len(ns))
    g.screenshot(path=out+'/1_nodes.png');click(ns[0][0],ns[0][1]);ok(ev("S.get(S.teams[0].commander).orders[0]?.id")=='metal_extractor','extractor order from a click on a node');ev('A.fast(25)');ok(ev("mine('metal_extractor').length")==1,'extractor is built')
    g.keyboard.press('h');g.wait_for_timeout(500);g.keyboard.press('b');g.wait_for_timeout(200);g.keyboard.press(ev("document.querySelector('.pl-hud [data-id=solar_tracker] kbd').textContent.toLowerCase()"));g.wait_for_timeout(500);click(c[0]+22,c[1]-14);ev('A.fast(20)');ok(ev("mine('solar_tracker').length")==1,'B then the shown letter builds a solar tracker')
    g.click('.pl-hud .tabs button:nth-child(2)');g.wait_for_timeout(300);g.click('.pl-hud [data-id=bot_lab_t1]');g.wait_for_timeout(500);g.mouse.move(*px(c[0]-20,c[1]+30));g.wait_for_timeout(900);g.screenshot(path=out+'/2_lab.png')
    sp=ev("(()=>{const c=S.get(S.teams[0].commander);const r=S.findSpot(0,'bot_lab_t1',c.x,c.z,60,0);return r&&[r.x,r.z]})()");click(*sp);ev('A.fast(45)');ok(ev("mine('bot_lab_t1').length")==1,'bot lab is built')
    g.screenshot(path=sys.argv[1]+'/labfail.png');print('DIAG',ev("JSON.stringify({t:S.t,short:S.teams[0].short,m:S.teams[0].m,e:S.teams[0].e,labs:mine('bot_lab_t1').length,blds:S.list.filter(e=>e.team===0&&e.def.kind==='building').map(e=>[e.type,+e.built.toFixed(2)]),cmd:S.list.filter(e=>e.team===0&&e.def.commander).map(e=>[e.orders,e.x,e.z]),feed:[...document.querySelectorAll('[data-k]')].map(x=>x.textContent).slice(0,8)})"))
    g.keyboard.press('Escape');lab=ev("(()=>{const e=mine('bot_lab_t1')[0];return e&&[e.x,e.z]})()");click(*lab);g.wait_for_timeout(600);ok(ev("[...V.selected].map(i=>S.get(i)?.type)[0]")=='bot_lab_t1','click selects the lab')
    g.click('.pl-hud [data-id=builder_bot]');g.click('.pl-hud [data-id=assault_bot]',modifiers=['Shift']);g.wait_for_timeout(300);ok(ev("mine('bot_lab_t1')[0].queue.length")>=5,'units are queued');g.click('.pl-hud [data-id=assault_bot]',button='right');g.wait_for_timeout(300)
    ev('rich();A.fast(200)');ok(ev("mine('assault_bot').length")>=3,'assault bots roll out');ok(ev("mine('builder_bot').length")==1,'builder bot rolls out');g.wait_for_timeout(800);g.screenshot(path=out+'/3_units.png')
    g.keyboard.press('i');g.wait_for_timeout(500);ok(ev("[...V.selected].map(i=>S.get(i)).every(e=>e&&e.def.builder)")==True,'I selects an idle builder')
    g.keyboard.press('h');g.wait_for_timeout(600);g.click('.pl-hud .tabs button:nth-child(3)');g.wait_for_timeout(300);g.click('.pl-hud [data-id=wall_segment]');g.wait_for_timeout(400);c=ev("(()=>{const c=S.get(S.teams[0].commander);return [c.x,c.z]})()")
    a=px(c[0]-16,c[1]-22);z=px(c[0]+16,c[1]-22);g.mouse.move(*a);g.wait_for_timeout(300);g.mouse.down();g.mouse.move((a[0]+z[0])/2,(a[1]+z[1])/2);g.mouse.move(*z);g.wait_for_timeout(900);g.screenshot(path=out+'/4_wall.png');g.mouse.up();g.wait_for_timeout(500);ev('A.fast(40)');n=ev("mine('wall_segment').length");ok(n>=4,f'dragging builds a wall line ({n} segments)')
    ev("(()=>{const e=S.spawn(0,'missile_silo',S.w.starts[0].x-70,S.w.starts[0].z+40,1);e.ammo=1;A.camera(e.x,e.z,120);A.select([e.id]);window.silo=e.id})()");g.wait_for_timeout(700);ok(g.query_selector('.pl-hud [data-id=launch]') is not None,'silo shows a launch button');g.keyboard.press('l');g.wait_for_timeout(300);ev("A.camera(0,0,200)");g.wait_for_timeout(500);click(0,0);ok(ev('S.strikes.length')==1,'L and a click launch the missile');g.screenshot(path=out+'/5_launch.png')
    g.keyboard.press('Escape');g.wait_for_timeout(300);g.keyboard.press('Escape');g.wait_for_timeout(500);ok(g.query_selector('.pl-modal') is not None,'Escape opens the pause menu');g.click('.pl-modal [data-a=resume]');g.wait_for_timeout(400);ok(g.query_selector('.pl-modal') is None,'resume works')
    b.close()
finally: srv.terminate();shutil.rmtree(site)
print('console errors',errs[:6]);print('FAILED' if fails or errs else 'ALL OK',fails);sys.exit(1 if fails or errs else 0)
