"""Clicks beside the plain hit test: minimap, double click, drag box at its edges, right click with each order, something that dies between press and release,
trees and wrecks, other pixel ratios and page zoom. Real mouse. SRC=<game> python3 tools/qa_click2.py [out]"""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
out=sys.argv[1] if len(sys.argv)>1 else '/tmp/qa_click2'; bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m,flush=True); bad.append(m) if not c else None
with game(out,(1280,720)) as g:
    ev=g.ev; m=g.p.mouse; g.open(); ev("A.start({faction:'a',map:'greenvale',hud:'classic',sandbox:true,autoplay:false,unitCap:500})"); g.w(1500)
    ev("""(()=>{S.checkWin=()=>{};S.detect=()=>2;V.setReveal(true);window.I=A.input();window.LOG=[];const c=S.cmd;S.cmd=function(t,q){LOG.push(q);return true};const mk=(t,k,x,z,b=1)=>S.spawn(t,k,x,z,b).id;
      window.U={a:mk(0,'light_tank',-20,0),b:mk(0,'light_tank',10,6),c:mk(0,'light_tank',40,-10),r:mk(0,'rocket_bot',-10,30),bb:mk(0,'builder_bot',20,34),foe:mk(1,'main_tank',60,30),hurt:mk(0,'main_tank',-50,24)};S.get(U.hurt).hp*=.4;for(const i of Object.values(U)){const e=S.get(i);e.def={...e.def,weapons:[...e.def.weapons]};e.think=0}
      const q=S.findSpot(0,'bot_lab_t1',-60,-50,120);U.lab=mk(0,'bot_lab_t1',q.x,q.z);S.markBuilding(S.get(U.lab),1);const s=S.findSpot(0,'solar_tracker',30,-60,120);U.site=mk(0,'solar_tracker',s.x,s.z,.4);S.markBuilding(S.get(U.site),1);A.camera(0,0,170);window.at=id=>{const r=V.rs.get(id),e=S.get(id),p=V.bank.proto(e.type,e.f),c=p.box.min.clone().add(p.box.max).multiplyScalar(.5).applyMatrix4(r.body).project(V.camera),o=I.dom.getBoundingClientRect();return [o.left+(c.x*.5+.5)*o.width,o.top+(-c.y*.5+.5)*o.height]}})()"""); g.w(900)
    at=lambda k: ev(f"at(U.{k})"); sel=lambda: ev("[...V.selected].map(i=>Object.keys(U).find(k=>U[k]===i)||i).sort().join()"); last=lambda: ev("LOG.splice(0).at(-1)||null"); pick=lambda *k: (ev(f"A.select([{','.join('U.'+q for q in k)}])"),g.w(120),ev("LOG.length=0"))
    # double click: all of the type on the screen
    q=at('a'); m.click(*q); g.w(500); m.dblclick(*q); g.w(100); ok(sel()=='a,b,c',f'double click takes every light tank: {sel()}')
    ev("A.select([])"); g.w(600); m.click(*q); m.click(*at('b')); ok(sel()=='b',f'two quick clicks on two tanks are two clicks: {sel()}'); g.w(500)
    # drag box: the body counts, also when only its edge is inside; what lies outside does not
    x,y=at('a'); X,Y=at('b'); m.move(x-40,y-40); m.down(); m.move(x-20,y-10); m.move(x+2,y+30); m.up(); ok(sel()=='a',f'a box over half a tank takes it: {sel()}')
    m.move(x-60,y-40); m.down(); m.move(x-40,y); m.move(x-26,y+30); m.up(); ok(sel()=='',f'a box beside it takes nothing: {sel()}')
    m.move(X+40,Y+30); m.down(); m.move(X,Y); m.move(x-15,y-25); m.up(); ok(sel()=='a,b','a box drawn from the lower right to the upper left')
    # small hand movement is a click
    m.move(x,y); m.down(); m.move(x+4,y+3); m.up(); ok(sel()=='a','5 pixels of movement is still a click')
    # right clicks and modes: the order carries the id of what is drawn there
    pick('a','r'); m.click(*at('foe'),button='right'); r=last(); ok(r and r['o'].get('target')==ev('U.foe') and r['o']['type']=='attack',f'right click attacks the enemy {r}')
    pick('bb'); m.click(*at('hurt'),button='right'); r=last(); ok(r and r['o']['type']=='repair' and r['o']['target']==ev('U.hurt'),'builder repairs the damaged tank')
    m.click(*at('site'),button='right'); r=last(); ok(r and r['o']['type']=='assist' and r['o']['target']==ev('U.site'),'builder helps at the site')
    m.click(*at('lab'),button='right'); r=last(); ok(r and r['o']['type']=='assist' and r['o']['target']==ev('U.lab'),'builder helps the factory')
    for mode,k,want in (('attack','foe','attack'),('guard','c','guard'),('repair','hurt','repair'),('assist','lab','assist')):
        pick('bb','a'); ev(f"I.setMode('{mode}')"); m.move(*at(k)); g.w(200); h=ev('V.hover'); m.click(*at(k)); r=last(); ok(r and r['o']['type']==want and r['o']['target']==ev(f'U.{k}'),f'{mode}: {k} {r and r.get("o")}')
    # reclaim: the tree whose crown is under the pointer
    t=ev("(()=>{const o=I.dom.getBoundingClientRect();let b=null;for(const f of S.features.values()){if(f.kind!=='tree')continue;const v=V.camera.position.clone().set(f.x,f.y+4*(f.s||1),f.z).project(V.camera);if(Math.abs(v.x)<.5&&Math.abs(v.y)<.6&&v.x>-.3&&!b)b=[f.id,o.left+(v.x*.5+.5)*o.width,o.top+(-v.y*.5+.5)*o.height,I.picker.feature((v.x*.5+.5)*o.width,(-v.y*.5+.5)*o.height,null)?.id]}return b})()")
    if t: pick('bb'); m.click(t[1],t[2],button='right'); r=last(); ok(r and r['k']=='order' and r['o'].get('fid')==t[3] and t[3],f'right click on a crown reclaims a tree {t} {r}')
    # press on a tank, it dies before the release: nobody marches there; pressed on the ground, a tank drives in: still the ground
    pick('a'); q=at('foe'); m.move(*q); m.down(button='right'); ev("(window.FF=S.get(U.foe),S.kill(FF,true),0)"); g.w(200); m.up(button='right'); ok(last() is None,'target gone between press and release: no order')
    pick('a'); q=g.at(55,8); m.move(*q); m.down(button='right'); ev("(e=>{e.x=e.px=55;e.z=e.pz=8})(S.get(U.c))"); g.w(400); m.up(button='right'); r=last(); ok(r and r['k']=='group',f'pressed on the ground stays the ground {q} {r}')
    # minimap: looks where it is clicked
    b=ev("(r=>[r.left,r.top,r.width,r.height])(document.querySelector('.pl-hud canvas').getBoundingClientRect())")
    ev("A.select([])"); m.click(b[0]+b[2]*.7,b[1]+b[3]*.3); g.w(200); c=ev("[(I.cam.x-S.w.x0)/S.w.size,(I.cam.z-S.w.z0)/S.w.size]"); ok(abs(c[0]-.7)<.012 and abs(c[1]-.3)<.012,f'minimap click {c}')
    pick('a'); m.click(b[0]+b[2]*.25,b[1]+b[3]*.6,button='right'); r=last(); u=ev("[S.w.x0,S.w.z0,S.w.size]"); ok(r and abs((r['x']-u[0])/u[2]-.25)<.012 and abs((r['z']-u[1])/u[2]-.6)<.012,'minimap order')
    # building placement: the ghost is where the pointer is; a free deposit under the pointer is taken
    ev("A.camera(0,0,150)"); pick('bb'); ev("I.startPlace('mg_turret')"); p=ev("(q=>[q.x,q.z])(S.findSpot(0,'mg_turret',25,-15,60))"); g.w(300); m.move(*g.at(*p)); g.w(300); d=ev("[I.place.x,I.place.z,I.place.ok]"); ok(d[2] and abs(d[0]-p[0])+abs(d[1]-p[1])<5,f'ghost under the pointer {d} {p}'); g.key('Escape')
    n=ev("(n=>[n.x,n.z])(S.w.nodes.filter(n=>!S.list.some(e=>Math.hypot(e.x-n.x,e.z-n.z)<14)).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0])"); ev(f"A.camera({n[0]},{n[1]},150)"); ev("I.startPlace('metal_extractor')"); g.w(500); m.move(*g.at(*n)); g.w(300); d=ev("[I.place.x,I.place.z,I.place.ok]"); ok(d[2] and abs(d[0]-n[0])+abs(d[1]-n[1])<1,'extractor on the deposit under the pointer'); g.key('Escape')
    # page zoom and another window
    ev("A.camera(0,0,170)")
    for z,w,h in ((1.25,1280,720),(.8,1280,720),(1,1000,640)):
        g.p.set_viewport_size({'width':int(w/z),'height':int(h/z)}); g.w(700); ev("A.select([])"); g.w(500); m.click(*at('b')); ok(sel()=='b',f'window {int(w/z)} x {int(h/z)}: {sel()}')
    ok(ev("(()=>{const e=S.get(U.r);S.detect=(t,q)=>q.team===t?2:0;V.setReveal(false);window.X=S.spawn(1,'main_tank',e.x+25,e.z,1).id;return 1})()"),'fog'); g.w(400); pick('a','r'); q=g.at(*ev("(e=>[e.x,e.z])(S.get(X))")); m.move(*q); g.w(200); ok(ev('V.hover')!=ev('X'),'no highlight on what is not seen'); m.click(*q,button='right'); r=last(); ok(not r or r.get('o',{}).get('target')!=ev('X'),'no order on what is not seen')
    ok(not g.errs,f'no page errors {g.errs[:2]}')
print('CLICK2 OK' if not bad else f'CLICK2: {len(bad)} failed'); sys.exit(bool(bad))
