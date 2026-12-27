"""TESTER: "Play again" must show the loading screen, and the minimap view frame must keep its size while the camera shakes. python3 tools/qa_again.py [outdir]"""
import sys,time;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
bad=[]
def ok(c,m): print('ok  ' if c else 'BUG ',m,flush=True);c or bad.append(m)
HOOK="""window.MS=[];(()=>{const C=CanvasRenderingContext2D.prototype,m=C.moveTo,l=C.lineTo,f=C.fill;C.moveTo=function(x,y){this.__a=x;this.__b=null;return m.call(this,x,y)};C.lineTo=function(x,y){if(this.__b===null)this.__b=x;return l.call(this,x,y)};C.fill=function(...a){if(String(this.fillStyle).startsWith('rgba(255, 255, 255, 0.09'))MS.push(this.__b-this.__a);return f.apply(this,a)}})()"""
with game(sys.argv[1] if len(sys.argv)>1 else '/tmp/again') as g:
    g.open();g.ev("(async()=>{await A.start({faction:'v',map:'copper_dunes',hud:'modern',sandbox:false,mode:'commander',autoplay:false,unitCap:300})})()");g.ev(HOOK)
    g.ev("A.camera(0,0,150)");g.w(1500);g.ev("(()=>{MS=[];const t=S.spawn(1,'fusion_reactor',30,-40,1);S.damage(t,1e9,0)})()");g.w(1800);r=g.ev('MS')
    ok(len(r)>3 and max(r)-min(r)<max(r)*.12,f'minimap frame steady while the camera shakes ({min(r):.1f} to {max(r):.1f}, {len(r)} frames)')
    # a dragged row: one ghost per building, and no loose one at the cursor
    c=g.ev("(()=>{const c=cmd();S.teams[0].m=S.teams[0].e=9e4;A.camera(c.x,c.z,120);A.select([c.id]);return [c.x,c.z]})()");g.w(900);g.ev("document.querySelector('.pl-hud .tabs button:nth-child(2)').click()");g.w(300);g.ev("document.querySelector('.pl-hud [data-id=bot_lab_t1]').click()");g.w(300)
    p,q=g.at(c[0]-40,c[1]-22),g.at(c[0]+40,c[1]-22);g.p.mouse.move(*p);g.p.mouse.down();g.p.mouse.move((p[0]+q[0])/2,p[1]);g.p.mouse.move(*q);g.w(700);r=g.ev("(i=>[i.wall?.length,i.copies?.length,i.ghost.visible])(A.input())");ok(r[0] and r[0]>1 and r[1]==r[0] and not r[2],f'row preview {r}');g.p.keyboard.press('Escape');g.p.mouse.up();g.w(300)
    g.ev("S.damage(S.get(S.teams[1].commander),1e9,0,cmd().id)");g.w(900);g.fast(3);g.w(1500);g.p.click('.pl-modal [data-a=again]',no_wait_after=True);time.sleep(.6)
    ok(g.ev("!!document.querySelector('.ld')?.offsetParent"),'"Play again" shows the loading screen');g.p.wait_for_function("document.body.classList.contains('play-full')");ok(g.ev("!document.querySelector('.pl-modal')&&mine().length===1"),'the new match starts clean')
print('AGAIN OK' if not bad else 'FAILED',bad)
