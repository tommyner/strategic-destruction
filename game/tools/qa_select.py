"""UX: changing the selection never interrupts anyone. Real mouse and keys, all five styles. Then every button is reachable at every window size.
Usage: qa_select.py [a|v] sel | [a|v] size 1280x720 853x480 ..."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
F=sys.argv[1] if len(sys.argv)>1 else 'a'; part=sys.argv[2] if len(sys.argv)>2 else 'sel'; bad=[]
def ok(c,m):
    print('ok  ' if c else 'FAIL',m,flush=True)
    if not c: bad.append(m)
with game('/tmp/r9_ux/'+part+F,(1280,720)) as g:
    # the picture is not drawn (a stand-in renderer), so this runs on a busy machine: page, HUD, input and match are the real ones
    q=g.site+'/main.js'; h=open(q).read(); a="new THREE.WebGLRenderer({antialias: true})"; assert a in h
    open(q,'w').write(h.replace(a,"(()=>{const c=document.createElement('canvas');let r=1;return new Proxy({domElement:c,shadowMap:{},capabilities:{isWebGL2:true,getMaxAnisotropy:()=>1},info:{render:{},memory:{}},getContext:()=>null,getPixelRatio:()=>r,setPixelRatio:v=>{r=v},setSize:(w,h)=>{c.width=w;c.height=h;c.style.width=w+'px';c.style.height=h+'px'}},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>(t[k]=v,true)})})()"))
    ev=g.ev; g.p.set_default_timeout(60000); g.open(); g.start(faction=F,map='greenvale',difficulty='easy'); K=lambda k:(g.p.keyboard.press(k),g.w(60))
    ev("rich();S.checkWin=()=>{};window.I=A.input();A.sim().teams[1];window.C={x:cmd().x,z:cmd().z};window.cx=-Math.sign(C.x);window.cz=-Math.sign(C.z);0")
    ev("(()=>{const sp=(t,x,z)=>{const q=S.findSpot(0,t,x,z,200);const e=S.spawn(0,t,q.x,q.z,1);S.markBuilding(e,1);return e.id};window.L={fac:sp('bot_lab_t1',C.x+cx*50,C.z+cz*30),fac2:sp('tank_factory_t1',C.x+cx*10,C.z+cz*85),sol:sp('solar_tracker',C.x+cx*90,C.z+cz*20),b:S.spawn(0,'builder_bot',C.x+cx*30,C.z+cz*60,1).id,t:S.spawn(0,'light_tank',C.x+cx*70,C.z+cz*70,1).id};A.fast(.1)})()")
    ev("A.camera(C.x+cx*50,C.z+cz*50,230)"); g.w(500)
    ev("""window.busy=()=>{for(const id of [cmd().id,L.b]){const e=S.get(id);e.def={...e.def,buildPower:.01,speed:.01};e.orders=[];const q=S.findSpot(0,'solar_tracker',e.x,e.z,160);S.order([id],{type:'build',id:'solar_tracker',x:q.x,z:q.z});S.order([id],{type:'move',x:q.x+5,z:q.z+5},true)}
      S.order([L.t],{type:'patrol',x:C.x+cx*120,z:C.z+cz*120});for(const id of [L.fac,L.fac2]){const f=S.get(id);f.def={...f.def,buildPower:.01};f.queue=[f.def.produces[0],f.def.produces[0],f.def.produces[1]];f.rally={x:C.x+cx*80,z:C.z+cz*80}}};
      window.state=()=>JSON.stringify([cmd().id,L.b,L.t,L.fac,L.fac2,L.sol].map(i=>{const e=S.get(i);return [e.orders.map(o=>o.type==='patrol'?['patrol',o.pts.length]:[o.type,o.id,Math.round(o.x),Math.round(o.z)]),e.queue,e.prod||0,e.rally?.x,!!e.upgrade,!!e.off,!!e.doom,!!e.tear]}))""")
    U=lambda e:ev(f"(e=>{{const p=V.screen.get(e),k=V.overlay.width/V.overlay.clientWidth,r=V.overlay.getBoundingClientRect();return [r.left+(p.x+p.gx)/2/k,r.top+(p.y+p.gy)/2/k]}})({e})")
    free=lambda:g.at(*ev("[C.x+cx*62,C.z+cz*52]"))
    styles=ev("A.styles()")
    if part=='sel':
        ev("busy();A.fast(.3)")
        ev("A.select([L.t])"); K('Control+1'); ev("A.select([L.fac])"); K('Control+2')
        for st in styles:
            ev(f"A.hudStyle('{st}')"); g.w(200); s0=ev("state()"); r=[]
            same=lambda n:(r.append(n),print('   ',n,s0,ev('state()'),sep='\n    ')) if ev("state()")!=s0 and n not in r else None
            for n,a in (('H',lambda:K('h')),('click factory',lambda:g.p.mouse.click(*U('L.fac'))),('F2',lambda:K('F2')),('F2',lambda:K('F2')),('F3',lambda:K('F3')),('F3',lambda:K('F3')),('group 1',lambda:K('1')),('group 2',lambda:K('2')),('Esc',lambda:K('Escape')),('click builder',lambda:g.p.mouse.click(*U('L.b')))): a(); g.w(60); same(n)
            # an order chosen for one, then another selected by key, then a click on the ground
            for sel,key in (('L.t','c'),):
                for to in ('F2',):
                    ev(f"A.select([{sel}])"); K(key); K(to); n=ev(f"![{sel}].includes([...V.selected][0])")
                    if n: g.p.mouse.click(*free()); g.w(50); same(f'{sel} {key} then {to} then click')
                    K('Escape') if ev('!!I.mode') else None
            for to in ('2',):  # a building on the cursor
                ev("A.select([L.b]);I.startPlace('solar_tracker')"); g.p.mouse.move(*free()); g.w(60); K(to)
                if ev("[...V.selected][0]!==L.b"): ok(not ev('!!I.place'),f'{st} ghost gone after {to}') if ev('!!I.place') else None; g.p.mouse.click(*free()); g.w(50); same(f'ghost, {to}, click')
                else: K('Escape')
            ev("A.select([L.b]);I.startPlace('solar_tracker')"); g.p.mouse.move(*U('L.fac')); g.w(60); g.p.mouse.click(*U('L.fac')); g.w(50); same('ghost, click factory'); r+=[] if ev("[...V.selected][0]===L.fac") else ['factory not selected through ghost']
            ev("A.select([L.t])"); g.p.mouse.move(*free()); g.p.mouse.down(button='right'); K('2'); g.p.mouse.up(button='right'); g.w(50); same('right button held, 2')
            # a pressed button must not fire again from the keyboard
            ev("A.select([L.t])"); g.w(80); g.p.click('.og [data-id=move]'); K('F2'); K('Enter'); K('Space'); same('Enter/Space after a button'); r+=['mode came back'] if ev('!!I.mode') else []; K('Escape')
            # a slow press on a button whose text changes
            ev("A.select([L.sol]);S.get(L.sol).doneT=S.t;S.get(L.sol).tear=false"); g.w(300); q=ev("(r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelector('.og [data-id=destroy]').getBoundingClientRect())")
            g.p.mouse.move(*q); g.p.mouse.down(); ev("S.get(L.sol).doom=S.t+2.4"); g.w(700); g.p.mouse.up(); g.w(100); r+=[] if ev("!S.get(L.sol).doom") else ['slow press on Keep lost']; ev("S.destroy([L.sol],false)")
            ok(not r,f'{st}: selection leaves work alone {r}')
            ev("busy()")
    elif part=='flow':
        cl=lambda a:(g.p.click(f'.pl-modal [data-a={a}]'),g.w(200)); inside=lambda s:ev(f"(b=>{{const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return r.bottom<=innerHeight&&b.contains(document.elementFromPoint(x,y))}})(document.querySelector('{s}'))")
        K('Escape'); K('Escape') if not ev("!!document.querySelector('.pl-modal')") else None; ok(ev("!!document.querySelector('.pl-modal')"),'pause opens')
        for w,h in ((1280,720),(1366,650),(853,480)): g.p.set_viewport_size({'width':w,'height':h}); g.w(150); ok(inside('.pl-modal [data-a=quit]') and inside('.pl-modal [data-a=reveal]'),f'pause menu buttons in reach {w}x{h}')
        g.p.screenshot(path='/tmp/r9_ux/pause.png'); g.p.set_viewport_size({'width':1280,'height':720}); t=ev("S.t"); g.w(300); ok(ev("S.t")==t,'time stands still'); ev("(e=>{e.value='.3';e.oninput()})(document.querySelector('[data-vol=effects]'))"); g.p.select_option('.pl-modal [data-gfx]','low'); cl('resume'); g.w(300); ok(ev("S.t")>t,'goes on')
        ev("A.select([L.b]);I.startPlace('solar_tracker');0"); ev("V.onOver(0)"); g.w(200); ok(ev("!I.place&&document.querySelector('.pl-tip').hidden") and 'Victory' in ev("document.querySelector('.pl-modal h2').textContent"),'end card, ghost gone'); ok(inside('.pl-modal [data-a=quit]'),'end buttons in reach'); K('Escape'); ok(ev("!!document.querySelector('.pl-modal [data-a=again]')"),'Esc keeps the end card')
        cl('watch'); t=ev("S.t"); g.w(300); ok(ev("S.t")>t,'keep watching'); ev('A.select([])'); K('Escape'); cl('quit'); ok(ev("!S&&!document.body.classList.contains('play-full')&&!document.querySelector('.pl-setup').hidden"),'back at setup')
        own=ev("localStorage.getItem('sh-setup')"); g.p.click('.pl-quick'); g.p.wait_for_function("document.body.classList.contains('play-full')"); g.w(200); ok(ev("A.config().difficulty")=='normal','quick match is Normal'); d=json.loads(ev("localStorage.getItem('sh-setup')")); ok(d['difficulty']=='easy' and d['gfx']=='low' and d['vol']['effects']==.3,f"own settings stay saved {d['difficulty']} {d['gfx']} {d.get('vol')}")
        ev("V.onOver(-1)"); g.w(150); ok(ev("document.querySelector('.pl-modal h2').textContent")=='Draw','draw'); cl('again'); g.p.wait_for_function("document.body.classList.contains('play-full')&&S&&S.t<30"); ok(ev("document.querySelectorAll('.shh').length")==1 and not ev("!!document.querySelector('.pl-modal')"),'one HUD after play again'); K('Escape'); K('Escape') if not ev("!!document.querySelector('.pl-modal')") else None; cl('quit'); ok(ev("A.config().difficulty")=='easy','own choices back on the setup screen')
        ev("0"); g.p.reload(); (g.p.click('[data-go=solo]'),g.p.click('[data-go=setup]')); ok(ev("document.querySelector('[data-k=difficulty].on').dataset.v")=='easy' and ev("document.querySelector('[data-k=gfx].on').dataset.v")=='low','settings after a reload')
    else:
        CHK="""()=>{const out=[],W=innerWidth,H=innerHeight;for(const b of document.querySelectorAll('.pl-root button')){const r=b.getBoundingClientRect();if(b.disabled||!r.width||!b.offsetParent)continue;const sc=b.closest('.bgrid,.sc,.og,.tabs');let x=r.left+r.width/2,y=r.top+r.height/2;const t=b.closest('.bgrid');if(t){const q=t.getBoundingClientRect();if(y>q.bottom-4||y<q.top+4)continue}
          const e=document.elementFromPoint(x,y);if(x<0||y<0||x>W||y>H||!e||!(b===e||b.contains(e)))out.push((b.dataset.id||b.dataset.v||b.className||b.textContent).slice(0,24)+' under '+(e?e.className||e.tagName:'nothing')+' '+Math.round(x)+','+Math.round(y))}return out}"""
        ev("busy();A.pause(false);S.teams[0].tech=3")
        for w,h in [tuple(map(int,q.split('x'))) for q in sys.argv[3:]]:
            g.p.set_viewport_size({'width':w,'height':h}); g.w(200)
            for st in styles:
                ev(f"A.hudStyle('{st}')"); r=[]
                for n,s in (('commander','[cmd().id]'),('factory','[L.fac]'),('mixed','[L.t,L.b,L.fac]'),('none','[]')):
                    ev(f"A.select({s})"); g.w(260); l=g.p.evaluate(CHK); r+=[(n,l[:4],len(l))] if l else []
                ok(not r,f'{w}x{h} {st} {r}')
                if r: ev("A.select([L.t,L.b,L.fac])"); g.w(200); g.p.screenshot(path=f'/tmp/r9_ux/{w}_{st}.png')
    ok(not g.errs,f'console {g.errs[:3]}'); print('FAILED' if bad else 'ALL OK',bad)
