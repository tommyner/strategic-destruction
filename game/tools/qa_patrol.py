"""Real mouse and keys: patrol for units and factories."""
import sys
from qa_lib import *
F=sys.argv[1] if len(sys.argv)>1 else 'a'; bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m,flush=True); c or bad.append(m)
with game('/tmp/qa_patrol_'+F,(1300,760)) as g:
    ev=g.ev; m=g.p.mouse; kb=g.p.keyboard; g.p.set_default_timeout(150000); g.open(); g.start(faction=F,map='greenvale',difficulty='easy')
    ev("rich();S.checkWin=()=>{};window.C={x:cmd().x,z:cmd().z};window.I=A.input?.call?A.input():A.input;const q=S.findSpot(0,'tank_factory_t1',C.x+60,C.z+20,300);window.f=S.spawn(0,'tank_factory_t1',q.x,q.z,1);S.markBuilding(f,1);const r=S.findSpot(0,'airfield_t1',C.x+60,C.z+90,300);window.h=S.spawn(0,'airfield_t1',r.x,r.z,1);S.markBuilding(h,1);window.U=[0,1,2].map(i=>S.spawn(0,'light_tank',C.x+100+i*11,C.z+60,1));A.fast(2);A.camera(C.x+110,C.z+80,230);0"); g.w(900)
    P=lambda e:ev(f"({e}).orders.filter(o=>o.type==='patrol').map(o=>o.pts.length).join()"); mode=lambda:ev("document.querySelector('.b-ord .on,.mtip')?.textContent||''")
    def at(x,z): return ev(f"px(C.x+{x},C.z+{z})")
    def clk(x,z,**k): q=at(x,z); m.move(*q); g.w(200); m.click(q[0],q[1],**k); g.w(300)
    sel=lambda e:(ev(f"A.select({e});0"),g.w(200))
    sel('U.map(u=>u.id)'); kb.press('p'); g.w(200); clk(160,110); ok(all(P(f'U[{i}]')=='1' for i in range(3)),'P and one click: all three patrol'); ok(ev("I.mode")=='patrol','the order stays on for more points')
    clk(170,50); clk(110,20); ok(P('U[0]')=='3','every click adds a point'); g.shot('three')
    q=at(170,50); w=at(190,75); m.move(*q); m.down(); m.move((q[0]+w[0])/2,(q[1]+w[1])/2); g.w(100); m.move(*w); g.w(200); g.shot('pull'); m.up(); g.w(300); ok(P('U[0]')=='3' and ev("Math.hypot(U[0].orders[0].pts[1].mx-C.x-190,U[0].orders[0].pts[1].mz-C.z-75)<6"),'a point can be pulled away')
    q=at(140,90); m.click(*q,button='right'); g.w(200); ok(not ev("I.mode") and P('U[0]')=='3','a right click ends it, the patrol goes on')
    clk(130,150); g.w(200); sel('U.map(u=>u.id)'); ok(P('U[0]')=='3','the next click adds nothing')
    kb.press('p'); clk(160,20); kb.press('Enter'); g.w(200); ok(P('U[0]')=='1' and not ev("I.mode"),'a new route, Enter ends it')
    kb.press('p'); q=at(90,130); w=at(180,60); m.move(*q); m.down(); [ (m.move(q[0]+(w[0]-q[0])*k/8,q[1]+(w[1]-q[1])*k/8),g.w(60)) for k in range(1,9)]; m.up(); g.w(300); ok(P('U[0]')=='2' and not ev("I.mode"),'a drawn line: two points'); g.shot('units')
    kb.down('Control'); [ (m.move(*at(*z)),m.click(*at(*z),button='right'),g.w(250)) for z in ((150,130),(150,60),(100,40))]; kb.up('Control'); g.w(300); ok(P('U[0]')=='3','Ctrl held: three right clicks, three points')
    q=at(150,60); m.move(*q); kb.down('Control'); m.click(*q,button='right'); kb.up('Control'); g.w(300); ok(P('U[0]')=='1','Ctrl again: a new route')
    sel('[f.id]'); g.p.click("text=/^P?\\s*Patrol/ >> nth=0") if False else kb.press('p'); g.w(200); ok(ev("I.mode")=='patrol','P works on a factory'); clk(170,70); ok(ev("f.rally.pts?.length")==1,'factory keeps the patrol'); kb.press('Enter'); g.shot('fac')
    sel('[h.id]'); kb.press('p'); clk(170,30); clk(180,110); clk(120,120); kb.press('Enter'); g.w(200); ok(ev("h.rally.pts?.length")==3,'airfield keeps three points')
    ev("S.cmd(0,{k:'make',id:f.id,unit:'light_tank',n:2});S.cmd(0,{k:'make',id:f.id,unit:'builder_vehicle',n:1});S.cmd(0,{k:'make',id:h.id,unit:h.def.produces.find(p=>/fighter/.test(p)),n:1});window.O=new Set(S.list.map(e=>e.id));0"); ev("window.W=()=>S.list.filter(e=>!O.has(e.id)&&e.team===0&&e.def.kind==='unit'&&e.built>=1);window.trk={};0")
    for i in range(45):
        ev("A.fast(3);for(const e of W()){const o=e.orders[0];if(o?.type==='patrol')(trk[e.type+e.id]||=new Set()).add(o.back?'b':o.leg)};0")
    r=ev("W().map(e=>[e.type,e.orders[0]?.type||'idle',[...(trk[e.type+e.id]||[])].join('')])"); print(r)
    arm=[x for x in r if x[0]!='builder_vehicle']; ok(len(arm)==3 and all(x[1]=='patrol' and len(x[2])>1 for x in arm),'new tanks and the fighter go to and fro by themselves'); ok(any(x[0]=='builder_vehicle' and x[1]!='patrol' for x in r),'a new builder goes there and waits for orders')
    sel('[f.id]'); clk(150,20,button='right'); ok(ev("!f.rally.pts"),'right-click: ordinary waypoint again'); g.shot('end')
print('PATROL OK' if not bad else bad)
