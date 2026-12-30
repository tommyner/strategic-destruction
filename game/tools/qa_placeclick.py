"""Placing beside buildings with a real mouse: click on the rim of a building or on ground that its roof hides, the kept ground of a factory, the reason text. Usage: python3 tools/qa_placeclick.py [outdir]"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from qa_lib import game
out=sys.argv[1] if len(sys.argv)>1 else '/tmp/sim_shots'; fails=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m); c or fails.append(m)
JS="""window.I=()=>A.input?.()||null;window.put=(id,x,z)=>{const r=S.snapSpot(0,id,x,z,0);const b=S.spawn(0,id,r.x,r.z,0);S.markBuilding(b,-1);b.yaw=r.yaw;S.markBuilding(b,1);S.level(b);b.built=1;return b.id};1"""
with game(out) as g:
    g.open(); g.start(map='greenvale'); g.ev(JS); g.ev('rich()'); g.key('h',900)
    x,z=g.ev('[cmd().x,cmd().z]'); g.ev(f"put('tank_factory_t1',{x+30},{z})"); g.ev(f"put('solar_tracker',{x-28},{z-6})"); fx,fz=g.ev("(e=>[e.x,e.z])(mine('tank_factory_t1')[0])"); sx,sz=g.ev("(e=>[e.x,e.z])(mine('solar_tracker')[0])")
    def arm(id):
        g.ev("I().cancel();I().setSelection([cmd().id])"); g.w(300); g.ev(f"I().startPlace('{id}')"); g.w(200)
    def at(x,z): g.p.mouse.move(*g.at(x,z)); g.w(1200); return g.ev("(p=>p&&{x:p.x,z:p.z,ok:p.ok,why:p.why||null,far:Math.hypot(p.x-I().pick(I().mouse.x,I().mouse.y).x,p.z-I().pick(I().mouse.x,I().mouse.y).z)})(I().place)")
    arm('mg_turret'); q=at(fx-12,fz); print(q); g.shot('1_beside_factory'); ok(q['ok'] and q['far']<4,'a turret 1.5 m beside a factory stands at the cursor')
    arm('tank_factory_t1'); q=at(fx-26,fz); print(q); g.shot('2_factory_row'); ok(q['ok'] and bool(q['why']) == (q['far']>4),'a moved ghost says why')
    arm('solar_tracker'); n=g.ev('cmd().orders.length'); q=at(sx+5,sz); print(q); g.p.mouse.down(); g.p.mouse.up(); g.w(500); ok(q['ok'] and g.ev("cmd().orders.some(o=>o.type==='build')||mine('solar_tracker').length>1"),'a click on the rim of a building places the next one beside it')
    g.ev("S.order([cmd().id],{type:'stop'})"); arm('solar_tracker'); q=at(sx,sz); g.p.mouse.down(); g.p.mouse.up(); g.w(500); print(g.ev('sel()')); ok(g.ev('sel()')==['solar_tracker'],'a click on its middle selects it')
print('PLACE CLICK','FAILED' if fails else 'OK',fails); sys.exit(bool(fails))
