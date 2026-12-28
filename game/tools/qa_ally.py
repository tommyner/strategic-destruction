"""Friends: right click with a builder on a friend's site, damaged thing and factory; guard a friend's tank; no attack on friends. Real mouse."""
from qa_lib import *
bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m,flush=True); c or bad.append(m)
with game('/tmp/qa_ally',(1300,760)) as g:
    ev=g.ev; m=g.p.mouse; kb=g.p.keyboard; g.p.set_default_timeout(150000); g.open(); g.start(faction='a',map='greenvale',difficulty='easy')
    ev("rich();S.checkWin=()=>{};S.sideOf[1]=S.sideOf[0];S.teams[1].m=0;S.teams[1].e=0;window.C={x:cmd().x,z:cmd().z};window.sp=(id,x,z,b=1)=>{const q=/_t1|storage|turret|collector/.test(id)&&!/tank$|bot$/.test(id)?S.findSpot(1,id,C.x+x,C.z+z,200):{x:C.x+x,z:C.z+z};return S.spawn(1,id,q.x,q.z,b)};window.site=sp('metal_storage',90,40,.2);window.hurt=sp('energy_storage',140,40);hurt.hp*=.4;window.fac=sp('tank_factory_t1',100,110);S.markBuilding(fac,1);window.mate=sp('light_tank',150,100);window.B=S.spawn(0,'builder_vehicle',C.x+115,C.z+70,1);window.U=S.spawn(0,'light_tank',C.x+125,C.z+80,1);S.visT=0;A.fast(1);A.camera(C.x+115,C.z+75,230);0"); g.w(900)
    def rc(e,sel):
        ev(f"A.select([{sel}.id]);0"); g.w(150); q=ev(f"px({e}.x,{e}.z)"); m.move(*q); g.w(500); m.click(*q,button='right'); g.w(300); return ev(f"JSON.stringify([{sel}.orders[0]?.type,{sel}.orders[0]?.target===({e}).id])")
    r=rc('site','B'); ok(r=='["assist",true]','builder on a friend\'s building site: '+r); g.shot('site'); m0=ev("S.teams[0].m"); ev("S.sandbox=-1;A.fast(25);0"); ok(ev("site.built")>.9,f"it gets built ({ev('site.built'):.2f}), the friend has nothing to pay with")
    r=rc('hurt','B'); ok(r=='["repair",true]','on a damaged building: '+r); ev("A.fast(25);0"); ok(ev("hurt.hp/hurt.def.hp")>.8,'it is mended')
    r=rc('fac','B'); ok(r=='["assist",true]','on a factory: '+r)
    print(ev('JSON.stringify([!!S.get(mate.id),!!S.get(U.id),mate.orders[0]?.type,U.built])')); ev('S.kill(mate,true);window.mate=sp(\'light_tank\',135,95);S.visT=0;0'); g.w(300); r=rc('mate','U'); ok(r=='["guard",true]','a tank on a friend\'s tank: '+r)
    ev("A.select([B.id]);0"); kb.press('t'); ev("hurt.hp*=.5;0"); q=ev("px(hurt.x,hurt.z)"); m.move(*q); g.w(400); m.click(*q); g.w(300); r=ev("B.orders[0]?.type+(B.orders[0]?.target===hurt.id)"); ok(r=='repairtrue','T and a click: '+r)
print('ALLY OK' if not bad else bad)
