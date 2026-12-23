"""Formations with real keys and mouse: N, button, right-drag preview, control group memory. Usage: qa_form.py [a|v]"""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
F=sys.argv[1] if len(sys.argv)>1 else 'a'; bad=[]
def ok(c,m):
    print('ok  ' if c else 'FAIL',m,flush=True)
    if not c: bad.append(m)
with game('/tmp/r9_form/ui_'+F,(1280,720)) as g:
    ev=g.ev; g.p.set_default_timeout(60000); g.open(); g.start(faction=F,map='greenvale',difficulty='easy'); K=lambda k:(g.p.keyboard.press(k),g.w(90))
    ev("rich();S.checkWin=()=>{};window.I=A.input();window.C={x:cmd().x,z:cmd().z};window.O={x:C.x-Math.sign(C.x)*130,z:C.z-Math.sign(C.z)*130};window.L=['main_tank','main_tank','light_tank','light_tank','light_tank','siege_artillery','aa_vehicle','light_tank'].map((t,i)=>S.spawn(0,t,O.x-24+i%4*13,O.z+30+(i>>2)*13,1).id);window.W=[0,1,2,3,4].map(i=>S.spawn(0,'fighter',O.x+i*16-30,O.z+60,1).id);A.camera(O.x,O.z,230);A.fast(.5);0")
    f="I.formOf()"; lab="document.querySelector('.og [data-id=form] .ol')?.textContent"
    ev("A.select([L[0]])"); g.w(150); ok(ev(lab) is None,'no button for one unit'); ev("A.select(L)"); g.w(150); ok(ev(lab)=='Formation','button '+str(ev(lab)))
    s=[]
    for i in range(5): K('n'); s.append(ev(f))
    ok(s==['line','column','wedge','box',None],f'N steps {s}'); K('Shift+N'); ok(ev(f)=='box','Shift+N back'); K('n'); g.p.click('.og [data-id=form]'); g.w(120); ok(ev(f)=='line' and ev(lab)=='Line','button click '+str(ev(lab)))
    K('Control+4'); ev("A.select(W)"); g.w(100); ok(ev(f) is None,'aircraft have their own'); K('n'); K('n'); K('n'); ok(ev(lab)=='V','aircraft '+str(ev(lab))); K('Control+5'); K('4'); ok(ev(f)=='line','group 4 keeps line'); K('5'); ok(ev(f)=='wedge','group 5 keeps V'); K('4')
    P=lambda dx,dz:g.at(*ev(f"[O.x+{dx},O.z+{dz}]")); a,b=P(-55,-20),P(45,-45); g.p.mouse.move(*a); g.p.mouse.down(button='right'); g.p.mouse.move((a[0]+b[0])/2,(a[1]+b[1])/2,steps=4); g.p.mouse.move(*b,steps=5); g.w(500); ok(ev("I.hint.it?.form?.k")=='line','places shown before release'); g.shot('drag'); n0=ev("S.get(L[0]).orders.length"); ok(n0==0,'no order before release'); g.p.mouse.up(button='right'); g.w(100)
    r=ev("(()=>{const o=L.map(i=>S.get(i).orders[0]);return [o.every(q=>q?.type==='move'&&q.face!=null),Math.max(...o.map(q=>q.x))-Math.min(...o.map(q=>q.x))]})()"); ok(r[0] and r[1]>70,f'right-drag marches in line, {r[1]:.0f} m wide')
    ev("(A.fast(40),0)"); g.w(600); g.shot('there'); r=ev("L.map(i=>{const e=S.get(i);return e.orders.length})"); ok(sum(r)==0,f'arrived {r}')
    K('x'); K('n');K('n');K('n');K('n'); ok(ev(f) is None,'off'); g.p.mouse.move(*a); g.p.mouse.down(button='right'); g.p.mouse.move(*b,steps=6); g.w(200); g.p.mouse.up(button='right'); g.w(100); ok(ev("L.map(i=>S.get(i).orders[0]?.type).includes('ground')"),'without a formation the right drag is a line of fire as before')
    ev("A.select(W)"); c=P(0,-60); g.p.mouse.click(*c,button='right'); g.w(100); ok(ev("W.every(i=>S.get(i).orders[0]?.ff!=null)"),'aircraft get places')
    print('page errors',g.errs[:4]); print(len(bad),'failed'); sys.exit(bool(bad or g.errs))
