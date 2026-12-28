"""Shared helper for the TESTER scripts. SRC picks the copy under test (default: the folder this file is in)."""
import os,shutil,socket,subprocess,sys,tempfile,time,json,contextlib
from playwright.sync_api import sync_playwright
SRC=os.environ.get('SRC') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HELP="""()=>{const a=preview.tab('play').api;window.A=a;const def=(n,g)=>Object.defineProperty(window,n,{get:g,configurable:true});def('S',()=>a.sim());def('V',()=>a.view());
 window.px=(x,z)=>{const v=V.camera.position.clone().set(x,Math.max(0,S.ground(x,z)),z).project(V.camera),c=V.renderer.domElement.getBoundingClientRect();return [c.left+(v.x*.5+.5)*c.width,c.top+(-v.y*.5+.5)*c.height]};
 window.mine=t=>S.list.filter(e=>e.alive&&e.team===0&&(!t||e.type===t));window.cmd=()=>S.get(S.teams[0].commander);
 window.rich=()=>{const c=cmd();c.def={...c.def,storage:{m:9e5,e:9e6}};S.teams[0].m=5e5;S.teams[0].e=5e6};window.poor=()=>{S.teams[0].m=0;S.teams[0].e=0};
 window.sel=()=>[...V.selected].map(i=>S.get(i)?.type)}"""
INIT="window.DRAW=false;window.__vw=9999;for(const C of [WebGL2RenderingContext,WebGLRenderingContext]){const v=C.prototype.viewport;C.prototype.viewport=function(x,y,w,h){window.__vw=w;return v.call(this,x,y,w,h)}}for(const C of [WebGL2RenderingContext,WebGLRenderingContext])for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements'])if(C.prototype[k]){const o=C.prototype[k];C.prototype[k]=function(...a){if(window.DRAW||window.__vw<=420)return o.apply(this,a)}};window.FR=0;(function f(){window.FR++;requestAnimationFrame(f)})()"
class G:
    def __init__(s,pw,out,size=(1300,760)):
        os.makedirs(out,exist_ok=True);s.out=out;s.errs=[];s.site=tempfile.mkdtemp(prefix='qa-');shutil.copytree(SRC,s.site,dirs_exist_ok=True,ignore=shutil.ignore_patterns('tools','*.md'));shutil.copytree('/tmp/pv/node_modules/three',s.site+'/three')
        p=s.site+'/index.html';h=open(p).read().replace('https://cdn.jsdelivr.net/npm/three@0.160.0/','./three/');open(p,'w').write(h)
        so=socket.socket();so.bind(('127.0.0.1',0));s.port=so.getsockname()[1];so.close()
        s.srv=subprocess.Popen([sys.executable,'-m','http.server',str(s.port),'-d',s.site],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.8)
        s.b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--js-flags=--expose-gc'])
        s.p=s.b.new_page(viewport={'width':size[0],'height':size[1]},device_scale_factor=float(os.environ.get('DSF','1')))
        s.light=os.environ.get('LIGHT','1')=='1'
        if s.light: s.p.add_init_script(INIT)
        s.p.set_default_timeout(400000)
        s.p.on('console',lambda m:m.type in('error','warning') and '404' not in m.text and 'GPU stall' not in m.text and 'GL Driver' not in m.text and s.errs.append(m.type+': '+m.text[:300]));s.p.on('pageerror',lambda e:s.errs.append('PAGE '+str(e)[:400]))
    def open(s): s.p.goto(f'http://127.0.0.1:{s.port}/index.html#play');(s.p.click('[data-go=solo]',timeout=400000),s.p.click('[data-go=setup]'));s.ev(HELP)
    def pick(s,k,v):
        set_=k in('hud','gfx') # these live on the settings page of the menu
        if set_: s.p.click('[data-go=solo]');s.p.click('[data-go=main]');s.p.click('[data-go=settings]')
        s.p.click(f'.pl-opt[data-k={k}][data-v="{v}"]')
        if set_: s.p.click('[data-go=main]');(s.p.click('[data-go=solo]'),s.p.click('[data-go=setup]'))
    def start(s,**o):
        for k,v in o.items(): s.pick(k,v)
        s.p.click('.pl-start');s.p.wait_for_function("document.body.classList.contains('play-full')",timeout=400000);s.w(2000)
    def ev(s,j): return s.p.evaluate(j)
    def w(s,ms):
        if not s.light: return s.p.wait_for_timeout(ms)
        n=s.ev('FR')+max(2,int(ms/60));s.p.wait_for_function(f'FR>={n}')
    def key(s,k,n=250): s.p.keyboard.press(k);s.w(n)
    def shot(s,n,**k):
        if s.light: s.ev('DRAW=true');s.w(180)
        s.p.screenshot(path=f'{s.out}/{n}.png',**k)
        if s.light: s.ev('DRAW=false')
    def at(s,x,z): return s.ev(f'px({x},{z})')
    def click(s,x,z,**k): q=s.at(x,z);s.p.mouse.move(*q);s.w(450);s.p.mouse.click(q[0],q[1],**k);s.w(400)
    def fast(s,n): return s.ev(f'(A.fast({n}),S.t)')
    def close(s): s.b.close();s.srv.terminate();shutil.rmtree(s.site,ignore_errors=True)
@contextlib.contextmanager
def game(out,size=(1300,760)):
    with sync_playwright() as pw:
        g=G(pw,out,size)
        try: yield g
        finally: g.close();print('CONSOLE',len(g.errs),sorted(set(g.errs))[:12])
