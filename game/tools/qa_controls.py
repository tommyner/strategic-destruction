import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
F=sys.argv[1]; bad=[]
def ok(c,m):
    print('ok  ' if c else 'FAIL',m,flush=True)
    if not c: bad.append(m)
with game('/tmp/qa_controls_'+F,(1200,720)) as g:
    ev=g.ev; g.open(); g.start(faction=F,map='greenvale',difficulty='easy'); ev("rich();S.checkWin=()=>{};window.I=A.input();S.step2=0;0")
    ev("(()=>{const c=cmd();c.def={...c.def,buildPower:1};window.C={x:c.x,z:c.z}})()")
    K=lambda k:(g.p.keyboard.press(k),g.w(70))
    CODES={',':'Comma','.':'Period',';':'Semicolon',"'":'Quote','[':'BracketLeft','\\':'Backslash','Ø':'Semicolon','Æ':'Quote','Å':'BracketLeft'}
    btn="[...document.querySelectorAll('.b-build .bi')].filter(b=>!b.classList.contains('lk')).map(b=>[b.dataset.id,b.querySelector('kbd').textContent])"
    def keys(t,mode=''):
        n=h=0; miss=[]
        pages=ev("[...document.querySelectorAll('.b-build .tabs button')].filter(b=>!b.disabled).length")+1
        done=set()
        for pg in range(pages+1):
            for i,k in ev(btn):
                if i in done: continue
                done.add(i); n+=1
                q0=ev("[...V.selected].map(i=>S.get(i).queue?.length||0)[0]")+ev("S.get([...V.selected][0]).prod?1:0"); key=CODES.get(k,k.lower() if len(k)==1 else k)
                if mode=='caps': g.p.keyboard.press(k if k.isalpha() else key)
                elif mode=='no' and k in CODES: ev("(()=>{window.dispatchEvent(0)})") if False else ev(f"document.body.dispatchEvent(new KeyboardEvent('keydown',{{key:{{Semicolon:'ø',Quote:'æ',BracketLeft:'å',Comma:',',Period:'.',Backslash:\"'\"}}['{key}'],code:'{key}',bubbles:true}}))")
                else: g.p.keyboard.press(key)
                r=ev(f"I.place?.id==='{i}'||(S.get([...V.selected][0]).queue?.length||0)+(S.get([...V.selected][0]).prod?1:0)>{q0 or 0}"); h+=bool(r)
                if not r: miss.append((i,k))
                if ev("!!I.place"): g.p.keyboard.press('Escape')
            K('Tab')
        ok(n and h==n,f'build keys {t} {mode}: {h}/{n} {miss}')
    ev("A.select([cmd().id])"); g.w(200); keys('commander')
    ev("S.teams[0].tech=4;A.select([]);A.select([cmd().id])"); g.w(200); keys('commander T4','caps'); ev("S.teams[0].tech=4"); keys('commander T4','no')
    ev("S.spawn(0,'bot_lab_t2',C.x-60,C.z,1);S.spawn(0,'tank_factory_t2',C.x,C.z-60,1);A.fast(1);0")
    for t in ('builder_bot','builder_vehicle','builder_plane','builder_boat','adv_builder_bot','bot_lab_t2','tank_factory_t2','airfield_t1','naval_platform_t2'):
        ev(f"(()=>{{const e=S.spawn(0,'{t}',C.x+70,C.z,1);A.select([e.id]);window.X=e.id;S.teams[0].tech=2;A.fast(.05);S.teams[0].tech=2;A.select([]);A.select([e.id])}})()"); g.w(120)
        if t=='builder_bot': g.p.hover('.pl-speed'); g.p.click('.pl-speed [data-v="2"]'); g.p.click('.pl-speed [data-v="1"]')
        keys(t); ev("S.kill(S.get(X),true)")
    ev("A.select([cmd().id])"); g.w(200); g.shot('keys'); clash=ev("(()=>{const o=[...document.querySelectorAll('.b-ord kbd,.og kbd')].map(e=>e.textContent),b=[...document.querySelectorAll('.b-build .bi kbd')].map(e=>e.textContent);return b.filter(k=>o.includes(k)||'WASDQEHIJ'.includes(k))})()"); ok(not clash,f'no letter twice {clash}')
    # patrol by mouse
    ev("window.cx=-Math.sign(C.x);window.cz=-Math.sign(C.z);window.O={x:C.x+cx*120,z:C.z+cz*120};A.camera(O.x,O.z,230);window.L={};for(const t of ['light_tank','builder_bot','fighter','light_gunship']){L[t]=[0,1].map(i=>S.spawn(0,t,O.x-20+i*10,O.z+20,1).id)}"); g.w(500)
    P=lambda dx,dz:g.at(*ev(f"[O.x+{dx},O.z+{dz}]"))
    pts="S.get(L.%s[0]).orders.map(o=>o.type+(o.pts?.length||''))"
    for t in ('light_tank','builder_bot','fighter','light_gunship'):
        ev(f"A.select(L.{t})"); g.w(150); K('p')
        for q in ((-40,-30),(40,-30),(40,30)): g.p.mouse.click(*P(*q)); g.w(80)
        K('Enter'); r=ev(pts%t); ok(r==['patrol3'] and not ev('I.mode'),f'patrol {t}: P, 3 clicks, Enter {r}')
    g.shot('patrol'); K('p'); g.p.mouse.click(*P(0,-40)); K('p'); r=ev(pts%'light_gunship'); ok(r==['patrol1'] and not ev('I.mode'),f'one click and P {r}')
    ev("A.select(L.light_tank)"); g.p.click('.og [data-id=patrol]'); a,b,c=P(-50,0),P(0,-40),P(50,0); g.p.mouse.move(*a); g.p.mouse.down(); g.p.mouse.move((a[0]+b[0])/2,(a[1]+b[1])/2,steps=4); g.p.mouse.move(*b,steps=5); g.p.mouse.move(*c,steps=8); g.p.mouse.up(); g.p.mouse.click(*c,button='right'); r=ev(pts%'light_tank'); ok(r and r[0] in('patrol3','patrol4') and not ev('I.mode'),f'button, dragged route, right-click ends {r}')
    mm=ev("(()=>{const r=document.querySelector('.b-mini canvas, .mf canvas').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()"); M=lambda u,v:(mm[0]+u*mm[2],mm[1]+v*mm[3])
    K('p'); g.p.mouse.click(*M(.4,.4)); g.p.mouse.click(*M(.6,.4)); K('Enter'); r=ev(pts%'light_tank'); ok(r==['patrol2'],f'patrol on the minimap {r}')
    # every order type
    ev("L.foe=S.spawn(1,'heavy_tank',O.x+10,O.z-45,1).id;S.get(L.foe).def={...S.get(L.foe).def,weapons:[],armed:false,hp:1e8};S.get(L.foe).hp=1e8;S.detect=()=>2;for(const t of ['fighter','light_gunship'])for(const i of L[t])S.kill(S.get(i),true);A.fast(1)"); ev("S.order(L.light_tank,{type:'stop'})"); g.w(200)
    U=lambda e:ev(f"(e=>{{const p=V.screen.get(e),k=V.overlay.width/V.overlay.clientWidth,r=V.overlay.getBoundingClientRect();return [r.left+(p.x+p.gx)/2/k,r.top+(p.y+p.gy)/2/k]}})({e})")
    od="S.get(L.light_tank[0]).orders[0]?.type"; q=U('L.foe'); g.p.mouse.click(q[0]+12,q[1]+5,button='right'); ok(ev(od)=='attack','right-click beside an enemy attacks'); g.w(200); g.shot('target')
    K('x'); ok(ev(od) is None,'X stops'); u=ev("(L.foe&&[S.get(L.foe).x,S.get(L.foe).z].map((v,i)=>(v-(i?S.w.z0:S.w.x0))/S.w.size))"); g.p.mouse.click(*M(*u),button='right'); ok(ev(od)=='attack','minimap right-click attacks'); K('x'); g.p.mouse.click(*M(.5,.5),button='right'); ok(ev(od)=='move','minimap right-click moves')
    for k,m,w in (('m',(-40,40),'move'),('f',(-40,40),'fight'),('c',(-60,0),'ground')): K(k); g.p.mouse.click(*P(*m)); ok(ev(od)==w,f'{k} then click: {w} {ev(od)}')
    K('f'); q=U('L.foe'); g.p.mouse.click(q[0]+8,q[1]); ok(ev(od)=='attack','F on an enemy attacks')
    ev("S.order(L.builder_bot,{type:'stop'})"); K('g'); q=U('L.builder_bot[0]'); g.p.mouse.click(*q); ok(ev(od)=='guard','guard'); K('x')
    bo="S.get(L.builder_bot[0]).orders[0]?.type"; ev("A.select(L.builder_bot);S.get(L.light_tank[1]).hp*=.5;L.sol=(()=>{const q=S.findSpot(0,'solar_tracker',O.x-30,O.z+10,80);return S.spawn(0,'solar_tracker',q.x,q.z,1).id})()"); g.w(300)
    K('t'); g.p.mouse.click(*U('L.light_tank[1]')); ok(ev(bo)=='repair','repair'); K('x'); K('v'); g.p.mouse.click(*U('L.builder_bot[1]')); ok(ev(bo) in('assist',) or ev("S.get(L.builder_bot[1]).orders[0]?.type")=='assist','assist'); K('x'); K('r'); g.p.mouse.click(*U('L.sol')); ok(ev(bo)=='reclaim','reclaim')
    # destroy and dismantle
    K('x'); ev("A.select([L.sol])"); g.w(300); ok(ev("!!document.querySelector('.og [data-id=dismantle]')&&!!document.querySelector('.og [data-id=destroy]')"),'both buttons'); K('Delete'); g.w(200); g.shot('destroy'); ok(ev("S.get(L.sol).doom>0"),'Delete starts the countdown'); K('Backspace'); ok(ev("!S.get(L.sol).doom"),'again cancels'); g.p.click('.og [data-id=dismantle]'); ok(ev("S.get(L.sol).tear===true"),'dismantle button'); g.p.click('.og [data-id=destroy]'); ev("A.fast(3.5)"); ok(ev("!S.get(L.sol)"),'destroyed')
    ev("A.select([cmd().id])"); K('Delete'); ok(ev("!cmd().doom"),'commander refused')
    print('   view aspect against canvas',ev("(()=>{const r=I.dom.getBoundingClientRect(),o=V.overlay.getBoundingClientRect();return [V.camera.aspect-r.width/r.height,r.left-o.left,r.top-o.top,r.width-o.width,devicePixelRatio]})()"))
    print('   ms per pointer question over a T4 factory',ev("(()=>{const e=S.spawn(0,'tank_factory_t4',O.x-60,O.z-20,1);return new Promise(ok=>setTimeout(()=>{const p=V.screen.get(e.id),k=V.overlay.width/V.overlay.clientWidth;const t=performance.now();for(let i=0;i<20;i++)I.target((p.x+p.gx)/2/k+i,(p.y+p.gy)/2/k,'sel');ok((performance.now()-t)/20)},900))})()"))
    # blocks
    ev("for(const e of [...S.list])if(!e.def.commander)S.kill(e,true);S.features.clear();window.B=[0,1,2].map(i=>S.spawn(0,'builder_bot',O.x-60,O.z+20+i*10,1).id);A.camera(O.x,O.z,260);S.order2=0"); g.w(400)
    def begin(n): ev("for(const e of [...S.list])if(e.def.builder&&e.team===0)e.orders=[];"); ev(f"for(const e of [...S.list])if(e.def.kind==='building')S.kill(e,true);for(const i of B)S.order([i],{{type:'stop'}});A.select(B.slice(0,{n}))"); g.w(150); g.p.click('.b-build .tabs button:nth-child(1)'); g.w(50); k=ev("[...document.querySelectorAll('.b-build .bi')].find(b=>b.dataset.id==='solar_tracker')?.querySelector('kbd').textContent.toLowerCase()"); g.p.keyboard.press(k)
    pl="S.plans(0).length+S.list.filter(e=>e.built<1&&e.alive&&e.team===0&&e.def.kind==='building').length"
    for n in ((1,3) if len(sys.argv)<3 else (3,)):
        for ms in (100,500,1200,3000):
            begin(n); g.p.mouse.move(*P(-10,-10)); g.w(100); g.p.mouse.down(); g.p.wait_for_timeout(ms)
            txt=ev("I.placeText()"); 
            if ms==1200 and n==1: g.shot('hold')
            g.p.mouse.up(); g.w(60); m=ev(pl); print('   hold',ms,'ms,',n,'builders:',m,txt); ok(m>=1 and (ms>100 or m==1) and (ms<1200 or m>=7),f'hold {ms}')
    r=ev("[...new Set(S.plans(0).map(p=>p.x))].length+'x'+[...new Set(S.plans(0).map(p=>p.z))].length"); print('   shape after 3 s',r)
    for d in ((45,40),(-45,40),(45,-40),(-45,-40),(60,0)):
        begin(3); g.p.mouse.move(*P(0,0)); g.w(100); g.p.mouse.down(); g.p.mouse.move(*P(*d),steps=6); g.w(80); g.p.mouse.up(); g.w(50); r=ev("(l=>[l.length,new Set(l.map(p=>p.x)).size,new Set(l.map(p=>p.z)).size])(S.plans(0))"); ok(r[0]>=4 and (d[1]!=0 and r[1]>1 and r[2]>1 or d[1]==0 and r[2]==1),f'drag {d}: {r}')
    begin(3); g.p.mouse.move(*P(0,0)); g.p.mouse.down(); g.p.wait_for_timeout(700); g.p.mouse.down(button='right'); g.p.mouse.up(button='right'); g.p.mouse.up(); ok(ev(pl)==0 and not ev('!!I.place'),'right-click while holding cancels')
    begin(3); g.p.mouse.move(*P(0,0)); g.p.mouse.down(); g.p.mouse.move(*P(18,18),steps=4); g.w(80); g.p.mouse.up(); g.w(50); n=ev(pl); pp=ev("(p=>px(p.x,p.z))(S.plans(0)[0])"); g.p.mouse.move(*pp); K('Delete'); ok(ev(pl)==n-1,'Delete over a planned one'); ev("rich()"); T=ev("S.t"); ev("(()=>{for(let i=0;i<60&&S.plans(0).length+S.list.filter(e=>e.built<1&&e.alive&&e.team===0).length;i++)A.fast(5)})()"); r=ev("S.list.filter(e=>e.type==='solar_tracker'&&e.built>=1).length"); ok(r==8,f'three builders finish {r}/8 in {ev("S.t")-T:.0f} s'); g.w(300); g.shot('block')
    # map edge, slope and water: only legal cells
    ev("A.camera(S.w.x0+40,S.w.z0+40,200)"); g.w(500); begin(1); q=g.at(*ev("[S.w.x0+40,S.w.z0+40]")); g.p.mouse.move(*q); g.w(100); g.p.mouse.down(); g.p.mouse.move(*g.at(*ev("[S.w.x0-5,S.w.z0-5]")),steps=5); g.w(80); print('   edge:',ev("I.wall?.length+' cells, '+I.wall?.filter(q=>!q.ok).length+' red'")); g.shot('edge'); g.p.mouse.up(); g.p.keyboard.press('Escape')
    ok(not g.errs,f'console {g.errs[:3]}'); print('FAILED' if bad else 'ALL OK',bad)
