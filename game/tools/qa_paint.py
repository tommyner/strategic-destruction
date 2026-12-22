"""PAINT: team colours in the real page. python3 tools/qa_paint.py outdir [--perf]   (--perf: frame cost only, SRC=folder picks the copy)"""
import sys,os
os.environ['LIGHT']='0' if '--perf' in sys.argv else '1'
from qa_lib import *
out=sys.argv[1]; perf='--perf' in sys.argv
SPAWN="""()=>{const c=cmd(),K=['light_tank','main_tank','assault_bot','heavy_bot','rocket_artillery','fighter','heavy_tank','builder_vehicle'];S.checkWin=()=>{};
 for(const t of [0,1])for(let i=0;i<%d;i++)S.spawn(t,K[i%%K.length],c.x+(t?1:-1)*(14+(i/8|0)*11),c.z+30+(i%%8-4)*12,1);A.camera(c.x,c.z+30,170);return S.list.length}"""
def ok(c,m): print(('ok   ' if c else 'FAIL ')+m)
if perf: # the same code with and without the paint shader, measured in turns, so a busy machine hits both
    import qa_lib; on=qa_lib.SRC; off=tempfile.mkdtemp(); shutil.copytree(on,off,dirs_exist_ok=True,ignore=shutil.ignore_patterns('tools','*.md')); q=off+'/play_paint.js'; t=open(q).read(); u=t.replace('export const paintRole = c => ROLE.get(c);','export const paintRole = c => undefined;'); assert t!=u; open(q,'w').write(u)
    with sync_playwright() as pw:
        gs=[]
        for src in (off,on): qa_lib.SRC=src; g=G(pw,out,(900,560)); g.open(); g.start(); g.ev('('+SPAWN%60+')()'); g.p.wait_for_timeout(6000); g.ev('A.pause(true)'); gs.append(g)
        JS="""()=>{const v=V,r=v.renderer,gl=r.getContext(),px=new Uint8Array(4),t=[];for(let i=0;i<6;i++){const a=performance.now();v.frame(.016,1);const b=performance.now();r.render(v.scene,v.camera);const c=performance.now();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);t.push([performance.now()-a,b-a,c-b])}return {t,calls:r.info.render.calls,geos:r.info.memory.geometries,prog:r.info.programs.length}}"""
        R=[[],[]]
        for k in range(6):
            for i in (0,1) if k%2 else (1,0): R[i].append(gs[i].ev(JS))
        for i,n in ((0,'before'),(1,'after ')):
            for j,w in enumerate(('frame','js','submit')): l=sorted(x[j] for q in R[i] for x in q['t']); print(n,w,'best %.1f median %.1f ms'%(l[0],l[len(l)//2]))
            print(n,{k:R[i][-1][k] for k in ('calls','geos','prog')},'errors',gs[i].errs[:3])
        for g in gs: g.close()
    sys.exit()
with game(out,(1200,720)) as g:
    g.open()
    P=".pl-setup fieldset[data-key=%s] "; ok(g.p.locator('.pl-setup .pnt fieldset').count()==2,'setup shows two pickers')
    g.p.click(P%'a'+'[data-c="#ffd500"]'); g.p.click(P%'v'+'[data-c="#7d45c8"]'); g.w(300); g.shot('setup')
    g.p.click(P%'v'+'[data-c="#ffd500"]'); ok('Too close' in g.p.inner_text(P%'v'+'p'),'same colour gives a warning'); g.p.click(P%'v'+'[data-c="#7d45c8"]')
    ok(g.p.inner_text(P%'v'+'p')=='','warning goes away')
    g.start(reveal='x') if False else g.start()
    g.ev("import('./play_paint.js').then(m=>{window.PT=m.paint})"); g.w(200); g.ev('V.setReveal(true)'); print('entities',g.ev('('+SPAWN%24+')()'))
    g.ev("""()=>{const c=cmd();rich();const m=S.list.filter(e=>e.team===1&&!e.def.commander);for(const e of m.slice(0,6))S.damage(e,1e9,0,cmd().id);const own=mine().filter(e=>e.def.kind==='unit').slice(0,10);A.select(own.map(e=>e.id));S.orderGroup(own.map(e=>e.id),'move',c.x-40,c.z+90)}""")
    g.w(900); g.shot('match'); g.ev('A.pause(true)'); g.w(200); M='.pl-modal fieldset[data-key=%s] '
    ok(g.p.locator('.pl-modal .pnt fieldset').count()==2,'pause menu shows two pickers')
    g.p.click(M%'a'+'[data-c="#ee6fb8"]'); g.p.click(M%'v'+'[data-c="#0fa88a"]'); g.w(300)
    ok(g.ev("[...document.querySelectorAll('.pl-modal .pnt [aria-checked=true]')].map(b=>b.dataset.c).join()")=='#ee6fb8,#0fa88a' and 'Pink' in g.p.inner_text(M%'a'+'legend'),'pause menu marks the choice')
    ok(g.ev("PT.color(0)+PT.color(1)")=='#ee6fb8#0fa88a','changed at once in a match'); ok(g.ev("getComputedStyle(document.querySelector('.shh')).getPropertyValue('--acc').trim()===PT.accent(0)"),'interface accent follows')
    g.shot('pause'); g.p.click('.pl-modal [data-a=resume]'); g.w(400); g.shot('match2')
    g.ev("""()=>{PT.match(['a','a'],'a');S.teams[1].faction='a';const c=cmd();for(let i=0;i<8;i++)S.spawn(1,['main_tank','heavy_bot'][i%2],c.x+(i-4)*13,c.z+14,1)}"""); ok(g.ev("PT.color(0)!==PT.color(1)"),'two sides of one faction differ '+g.ev("PT.color(0)+' '+PT.color(1)")); g.w(500); g.shot('mirror')
    g.ev("PT.match(['a','v'],'a')"); g.w(300)
    for t in ('units','structures'):
        g.ev(f"preview.open('{t}')"); g.p.wait_for_selector(f'#panel>div:not([hidden]) .gl-paint summary'); g.p.click('#panel>div:not([hidden]) .gl-paint summary'); g.p.click('#panel>div:not([hidden]) fieldset[data-key=a] [data-c="#ee7a12"]' if t=='units' else '#panel>div:not([hidden]) fieldset[data-key=v] .rs'); g.w(400); g.shot(t)
    g.w(500); g.p.reload(); g.p.wait_for_selector('.gl-paint, .pl-start',timeout=400000); ok('ee7a12' in (g.ev("localStorage.getItem('sh-paint')") or ''),'choice is saved '+str(g.ev("localStorage.getItem('sh-paint')")))
    ok(g.ev("import('./play_paint.js').then(m=>m.paint.color('a'))")=='#ee7a12','choice is back after a reload')
