"""The mouse moves the view: wheel button drag keeps the ground under the pointer, screen edge pans, Alt + wheel button turns. Then the power switch of an energy gun, picture by picture."""
from qa_lib import *
bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m,flush=True); c or bad.append(m)
with game('/tmp/qa_pan',(1300,760)) as g:
    ev=g.ev; m=g.p.mouse; g.p.set_default_timeout(150000); g.open(); g.start(faction='a',map='greenvale',difficulty='easy'); ev("rich();S.checkWin=()=>{};window.I=A.input();window.C={x:cmd().x,z:cmd().z};A.camera(C.x+150,C.z+120,260);0"); g.w(900)
    P=lambda x,y: ev(f"(q=>[q.x,q.z])(I.planeAt({x},{y}))"); r=ev("(q=>[q.left,q.top])(I.dom.getBoundingClientRect())")
    a=P(900,420); m.move(900,420); m.down(button='middle'); [ (m.move(900-20*k,420-12*k),g.w(30)) for k in range(1,11)]; g.w(200); b=P(700-r[0],300-r[1]); m.up(button='middle'); a0=P(700,300); ok(abs(a[0]-b[0])+abs(a[1]-b[1])<6,f'the ground stays under the pointer: {a} {b}'); ok(ev("Math.hypot(I.cam.x-C.x-150,I.cam.z-C.z-120)")>30,'the view moved')
    z=ev("[I.cam.x,I.cam.z,I.cam.yaw]"); m.move(1295,400); g.w(700); m.move(800,400); g.w(300); n=ev("[I.cam.x,I.cam.z,I.cam.yaw]"); ok(abs(n[0]-z[0])>20,'right edge pans'); g.p.keyboard.down('Alt'); m.down(button='middle'); m.move(900,420); g.w(300); m.up(button='middle'); g.p.keyboard.up('Alt'); ok(abs(ev("I.cam.yaw")-n[2])>.3,'Alt and wheel button turn')
    ev("window.q=S.findSpot(0,'rail_artillery',C.x+100,C.z+100,200);window.R=S.spawn(0,'rail_artillery',q.x,q.z,1);S.level(R);window.F=S.spawn(1,'metal_storage',q.x+130,q.z+40,1);F.hp=1e9;S.visT=0;A.camera(q.x,q.z,70);A.select([R.id]);0"); g.w(200); ev("A.fast(4);0"); g.w(900); ok(ev("S.canSwitch(R)"),'the gun has a switch'); g.shot('on')
    ev("window.seq=[];window.tm=setInterval(()=>seq.push(G2()),50);window.G2=()=>{const r=V.rs.get(R.id);return [r.pw,r.st.tp,r.st.tr]};0"); g.p.click('[data-id=power]'); g.w(1100); g.shot('half'); g.w(2600); g.shot('off'); s=ev("seq.filter(q=>q[1]!=null)"); ok(max(abs(s[i+1][1]-s[i][1]) for i in range(len(s)-1))<.12 and max(abs(s[i+1][2]-s[i][2]) for i in range(len(s)-1))<.12,f'no jump while it goes off ({s[0]} to {s[-1]})'); c=ev("R.lastFire"); ev("A.fast(15);0"); ok(ev("R.lastFire")==c,'a gun that is off does not fire')
    g.p.click('[data-id=power]'); g.w(2500); ev("A.fast(10);0"); ok(ev("R.lastFire")>c,'on again: it fires')
print('PAN OK' if not bad else bad)
