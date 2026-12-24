import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
fac=sys.argv[1];bad=[]
def ok(c,m):
    print('ok  ' if c else 'FAIL',m)
    if not c: bad.append(m)
with game('/tmp/newsea_'+fac,(1280,760)) as g:
    g.p.set_default_timeout(120000);g.open();g.start(faction=fac,map='coral_atolls');g.ev("S.checkWin=()=>{};rich();0")
    W=g.ev("""(()=>{const w=S.w;for(let j=4;j<28;j++)for(let i=4;i<28;i++){const x=w.x0+i/32*w.size,z=w.z0+j/32*w.size;let o=1;for(let a=-1;a<=1;a+=.25)for(let b=-1;b<=1;b+=.25)if(S.ground(x+a*80,z+b*80)>-6)o=0;if(o)return{x,z}}})()""")
    x,z=W['x'],W['z'];m=g.p.mouse
    def click(X,Z,b='left'):
        p=g.ev(f"px({X},{Z})");m.move(p[0],p[1]);g.w(150);m.click(p[0],p[1],button=b);g.w(250)
    g.ev(f"window.yd=S.spawn(0,'sub_yard_t2',{x},{z},1);S.level(yd);S.updateVision();A.camera({x},{z},70);window.I=A.input?.()||A.input;0");g.w(1200)
    click(x,z+3);ok(g.ev("[...V.selected][0]===yd.id"),'click selects the yard under water')
    g.ev("S.cmd(0,{k:'make',id:yd.id,unit:'attack_sub'});0")
    g.p.wait_for_function("S.get(yd.prod)?.built>.45",timeout=90000);g.shot('build');print('sub y',g.ev("S.get(yd.prod)?.y"))
    g.p.wait_for_function("S.list.some(e=>e.type=='attack_sub'&&e.built>=1&&!e.leave)",timeout=120000);ok(True,'submarine left the yard')
    # seaplane base: builder places it with the mouse
    g.ev(f"window.bb=S.spawn(0,'builder_boat',{x+45},{z+20},1);A.select([bb.id]);A.camera({x+60},{z+30},110);0");g.w(900)
    n=g.ev("S.menuOf?0:0");g.ev("I.setPlace?.('seaplane_base_t1');I.place||I.startPlace?.('seaplane_base_t1');0");g.w(300);ok(g.ev("!!I.place"),'placing starts')
    click(x+62,z+45);g.w(700);ok(g.ev("S.plans(0).length>0||S.list.some(e=>e.type=='seaplane_base_t1')"),'base ordered')
    g.p.wait_for_function("S.list.some(e=>e.type=='seaplane_base_t1'&&e.built>=1)",timeout=180000)
    g.ev("window.sb=S.list.find(e=>e.type=='seaplane_base_t1');S.cmd(0,{k:'make',id:sb.id,unit:'float_fighter'});0");g.p.wait_for_function("S.get(sb.prod)?.built>.5",timeout=90000);g.ev("A.camera(sb.x,sb.z,55);0");g.w(600);g.shot('base')
    g.p.wait_for_function("S.list.some(e=>e.type=='float_fighter'&&e.built>=1&&!e.leave)",timeout=120000);ok(True,'seaplane fighter flies')
    # satellite scan with key L and mouse
    g.ev("""(()=>{const h=S.w.starts[0],r=S.findSpot(0,'satellite_uplink',h.x,h.z,500);window.up=S.spawn(0,'satellite_uplink',r.x,r.z,1);S.level(up);const q=S.w.starts[1];window.en=S.spawn(1,'tank_factory_t1',q.x+50,q.z,1);S.level(en);S.updateVision();A.select([up.id]);A.camera(en.x,en.z,190)})()""");g.w(1500)
    ok(g.ev("document.body.innerText.includes('Satellite scan')"),'scan button shown');g.p.keyboard.press('l');g.w(300);ok(g.ev("I.mode")=='scan','L starts scan mode')
    e=g.ev("[en.x,en.z]");p=g.ev(f"px({e[0]},{e[1]})");m.move(p[0],p[1]);g.w(500);g.shot('aim');m.click(p[0],p[1]);g.w(1600);ok(g.ev("!!up.scanA"),'scan runs');ok(g.ev("S.detect(0,en)")==2,'enemy factory seen');g.shot('scan')
    print(bad or 'ALL OK')
