"""Real mouse: units and factories led over the minimap, in every interface style."""
import sys
from qa_lib import *
bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m,flush=True); c or bad.append(m)
with game('/tmp/qa_mini',(1300,760)) as g:
    ev=g.ev; m=g.p.mouse; kb=g.p.keyboard; g.p.set_default_timeout(150000); g.open(); g.start(faction='a',map='greenvale',difficulty='easy')
    ev("rich();S.checkWin=()=>{};window.C={x:cmd().x,z:cmd().z};const q=S.findSpot(0,'tank_factory_t1',C.x+60,C.z+20,300);window.f=S.spawn(0,'tank_factory_t1',q.x,q.z,1);S.markBuilding(f,1);window.U=[0,1,2].map(i=>S.spawn(0,'light_tank',C.x+100+i*11,C.z+60,1));A.fast(1);A.camera(C.x+60,C.z+40,160);0"); g.w(600)
    def mm(u,v): b=g.p.locator('.b-mini canvas').bounding_box(); return b['x']+u*b['width'],b['y']+v*b['height']
    W=lambda u,v:ev(f"[S.w.x0+{u}*S.w.size,S.w.z0+{v}*S.w.size]")
    def rc(u,v): q=mm(u,v); m.move(*q); g.w(100); m.click(*q,button='right'); g.w(200)
    near=lambda x,z,p,t=25: abs(x-p[0])<t and abs(z-p[1])<t
    for st in ev("A.styles()"):
        st=st if isinstance(st,str) else st['id']; ev(f"A.hudStyle('{st}');A.select(U.map(u=>u.id));0"); g.w(400)
        rc(.4,.3); o=ev("U[0].orders.map(o=>[o.x,o.z])"); r=len(o)==1 and near(*o[0],W(.4,.3),40)
        kb.down('Shift'); rc(.5,.5); kb.up('Shift'); o=ev("U[0].orders.map(o=>[o.x,o.z])"); r2=len(o)==2 and near(*o[1],W(.5,.5),40)
        if st=='console': g.shot('units')
        ev("A.select([f.id]);0"); g.w(200); rc(.3,.4); a=ev("[f.rally.x,f.rally.z,(f.rally.via||[]).length]"); r3=near(a[0],a[1],W(.3,.4)) and a[2]==0
        kb.down('Shift'); rc(.45,.35); rc(.6,.3); kb.up('Shift'); a=ev("[f.rally.x,f.rally.z,(f.rally.via||[]).length]"); r4=near(a[0],a[1],W(.6,.3)) and a[2]==2
        q=mm(.2,.2); m.move(*q); kb.down('Control'); m.click(*q,button='right'); kb.up('Control'); g.w(150); r5=ev("f.rally.pts?.length")==1; rc(.3,.4); kb.down('Shift'); rc(.45,.35); kb.up('Shift')
        if st=='console': g.shot('fac')
        ok(r and r2 and r3 and r4 and r5,f'{st}: units {r}, more points {r2}, waypoint {r3}, three waypoints {r4}, patrol {r5}')
    ev("S.cmd(0,{k:'make',id:f.id,unit:'light_tank',n:1});window.O=new Set(S.list.map(e=>e.id));A.fast(20);0"); ev("A.fast(20);0"); print(ev("S.list.filter(e=>!O.has(e.id)&&e.team===0).map(e=>[e.type,e.orders.map(o=>o.type+(o.exit?'x':'')).join()])"))
    n=ev("S.list.filter(e=>!O.has(e.id)&&e.team===0&&e.type==='light_tank')[0]?.orders.filter(o=>o.type==='fight').length"); ok(n==2,'a new tank follows both waypoints')
    ev("A.camera(C.x+200,C.z+150,600);A.select([f.id]);0"); g.w(600); g.shot('way')
print('MINIMAP OK' if not bad else bad)
