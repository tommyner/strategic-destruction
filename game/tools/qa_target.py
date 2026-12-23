"""Real mouse and keyboard: attack signs, attack a place (key C, line drag, Alt+click), friendly fire switch. Run: python3 tools/qa_target.py [out]"""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
out=sys.argv[1] if len(sys.argv)>1 else '/tmp/qa_target'; bad=0
def ok(c,m):
    global bad; bad+=not c; print('ok  ' if c else 'FAIL',m)
with sync_playwright() as pw:
    g=G(pw,out); g.open(); ok(g.ev("document.querySelector('[data-c=friendlyFire]').checked"),'friendly fire box in the setup, on by default'); g.start(map='greenvale',difficulty='easy')
    g.ev("""()=>{rich();const c=cmd(),mk=(t,id,x,z)=>{const e=S.spawn(t,id,c.x+x,c.z+z,1);return e.id};S.detect=()=>2;S.checkWin=()=>{};const sx=c.x<0?1:-1;window.U={};let q=S.findSpot(0,'cannon_turret',c.x+sx*40,c.z+10,200);U.tur=S.spawn(0,'cannon_turret',q.x,q.z,1).id;U.arty=[0,1,2].map(i=>mk(0,'artillery_vehicle',sx*20,30+i*14));U.las=mk(0,'laser_bot',sx*45,40);U.own=mk(0,'light_tank',sx*75,75);U.foe=mk(1,'heavy_tank',sx*110,20);const f=S.get(U.foe);f.def={...f.def,weapons:[],armed:false,speed:0,hp:1e6};f.hp=1e6;U.air=mk(1,'medium_gunship',sx*70,-20);const a=S.get(U.air);a.def={...a.def,weapons:[],armed:false,hp:1e6};a.hp=1e6;const I=A.input?.()||A.G?.input;window.I=I;V.input=I}""")
    g.ev("()=>{const w=[...Array(1)];}"); g.w(900)
    print('api',g.ev("Object.keys(A)"))
    css=lambda:g.ev("(()=>{const c=[...document.querySelectorAll('canvas')].map(e=>e.style.cursor).find(x=>x);return c?decodeURIComponent(c).match(/stroke=\"(#[0-9a-f]+)\" stroke-width=\"2.2\"/)?.[1]||c:''})()")
    P=lambda k:g.ev(f"(e=>{{const q=e.def.air&&V.screen.get(e.id),o=V.overlay,r=o.getBoundingClientRect(),k=o.width/o.clientWidth;return q?[r.left+(q.x+q.gx)/2/k,r.top+(q.y+q.gy)/2/k]:px(e.x,e.z)}})(S.get({k}))"); one=lambda k,i='':g.ev(f"V.selected=new Set([].concat({k}))")
    def hover(k): q=P(k); g.p.mouse.move(q[0]+1,q[1]); g.w(150); q=P(k); g.p.mouse.move(*q); g.w(500); return css()
    q=P('U.las'); g.p.mouse.click(*q); g.w(300); ok(g.ev('sel()')==['laser_bot'],'laser robot picked with a click')
    c=hover('U.foe'); ok(c in('#ff4a3a','#ffb13d'),f'attack sign on an enemy: {c}'); g.shot('1_hover')
    one('U.tur'); g.w(300); c=hover('U.air'); ok(c=='#c3ccd6',f'cannot sign on aircraft for a cannon turret: {c} {g.ev("[I.hint.it?.act,V.hover===U.air]")}'); g.shot('1b_air')
    one('U.arty'); g.w(300); spot=g.ev("(()=>{const c=S.get(U.arty[1]),f=S.get(U.foe);window.T0=[c.x+(f.x-c.x)*1.05,c.z+(f.z-c.z)*1.2+30];return T0})()")
    g.key('c'); q=g.at(*spot); g.p.mouse.move(*q); g.w(500); ok(css() in('#ff4a3a','#ffb13d'),'attack-a-place sign: '+css()); g.shot('2_place'); g.p.mouse.click(*q); g.w(400)
    ok(g.ev("U.arty.every(i=>S.get(i).orders[0]?.type==='ground')"),'C + click: all three guns got the place'); g.fast(20); ok(g.ev("U.arty.filter(i=>S.t-(S.get(i).lastFire??-99)<12).length")==3,'and they fire at it')
    g.key('x'); ok(g.ev("U.arty.every(i=>!S.get(i).orders.length)"),'X stops them')
    a=g.at(spot[0]-25,spot[1]-15);b=g.at(spot[0]+25,spot[1]+15); g.p.mouse.move(*a); g.p.mouse.down(button='right'); g.p.mouse.move((a[0]+b[0])/2,(a[1]+b[1])/2); g.p.mouse.move(*b); g.w(500); g.shot('3_line'); g.p.mouse.up(button='right'); g.w(300)
    ok(g.ev("new Set(U.arty.map(i=>Math.round(S.get(i).orders[0]?.x))).size")==3,'right-drag: three different places on the line')
    g.key('x'); q=P('U.own'); g.p.keyboard.down('Alt'); g.p.mouse.move(*q); g.w(500); c=css(); g.shot('4_own'); g.p.mouse.click(*q); g.p.keyboard.up('Alt'); g.w(400)
    ok(g.ev("U.arty.every(i=>S.get(i).orders[0]?.target===U.own)"),f'Alt+click on an own tank is an attack ({c})'); h=g.ev('S.get(U.own)?.hp??0'); g.fast(25); ok(g.ev('S.get(U.own)?.hp??0')<h,'and it takes damage')
    one('U.tur'); g.w(400); q=P('U.foe'); g.p.mouse.click(*q,button='right'); g.fast(10); r=g.ev('S.get(U.tur).tr'); g.ev("(S.get(U.foe).alive&&S.kill(S.get(U.foe),true),S.kill(S.get(U.air),true),1)"); g.fast(20); ok(abs(g.ev('S.get(U.tur).tr')-r)<.2,'turret stays aimed after its target is gone')
    ok(not g.errs,f'no page errors {g.errs[:3]}'); g.close(); print(bad,'failed'); sys.exit(bad>0)
