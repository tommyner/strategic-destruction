"""Does every text fit? Opens the screens of the game at several window sizes and measures all visible text in the page (ui_fit.js).
Usage: python3 tools/ui_fit.py [--only menu,saves,match,mp,guide] [--sizes 1280x720,...] [--style classic,modern] [--states part of a name,...] [--out folder] [--shots size,size] [--server folder with server.mjs and node_modules]
Reports, per screen and size: frame (nearer than 14 px to the drawn steel of a panel or its cut corner), clip (cut off by its box), dots (shortened with …), split (a word broken without a hyphen), over (touches something that is neither its frame nor part of it),
edge (nearer than 4 px to the edge of its frame, 2 px in badges up to 24 px), out (outside the window), small (under 12 px), pale (contrast below 4.5:1), lone (one word alone on the last line).
Contrast is not judged where the 3D view or a photo is behind the text, nor on disabled buttons. found.json has every finding. CSS=file adds a stylesheet to the page, to test a skin."""
import argparse,collections,json,os,subprocess,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
SIZES='1280x720,1366x768,1536x864@1.25,1600x900,1920x1080,2560x1080,2560x1440'   # 1536x864@1.25 = a 1920x1080 screen with 125 % browser scaling
ap=argparse.ArgumentParser(); arg=ap.add_argument
arg('--only',default='menu,saves,match,mp,guide'); arg('--sizes',default=SIZES); arg('--style',default='classic,modern'); arg('--states',default=''); arg('--out',default='/tmp/ui_fit'); arg('--shots',default=''); arg('--server',default=''); arg('--port',type=int,default=27700); arg('--show',type=int,default=40)
A=ap.parse_args(); sizes=A.sizes.split(','); shots=A.shots.split(',') if A.shots else []; os.makedirs(A.out,exist_ok=True)
DETECT=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'ui_fit.js')).read(); SKIN=open(os.environ['CSS']).read() if os.environ.get('CSS') else ''
SETTLED="()=>{const m=document.querySelector('.pl-setup:not([hidden]) .mn-st');return !m||!m.offsetParent||m.closest('.ls')||Math.abs(new DOMMatrix(getComputedStyle(m).transform).a-Math.max(.42,Math.min(innerWidth/1920,innerHeight/1080)))<.02}"
LIGHT="(()=>{const r=V.renderer,o=r.render.bind(r),c=V.camera;r.render=(s,k)=>{if(k!==c||window.DRAW)o(s,k)};const m=S.step?.bind(S);if(m)S.step=(...a)=>window.STILL?undefined:m(...a)})()" # the 3D picture is only made for screenshots
found=[]; states=[]; errs=[]; bad=[]
def steel(): # inner edge and cut corner of the frame in ui/panel.webp, in pixels of the picture: where the light steel ends and the dark plate begins
    from PIL import Image; im=Image.open(SRC+'/ui/panel.webp').convert('L'); W,H=im.size; P=im.load()
    def edge(f,a=14,b=95): v=[sum(f(d+i) for i in range(-3,0))-sum(f(d+i) for i in range(1,4)) for d in range(a,b)]; m=max(v); return a+v.index(m)
    med=lambda l: sorted(l)[len(l)//2]; mid=lambda n: range(n//2-80,n//2+80,4)
    q=dict(left=med([edge(lambda d:P[d,y],14,45) for y in mid(H)]),right=med([edge(lambda d:P[W-1-d,y],14,45) for y in mid(H)]),top=med([edge(lambda d:P[x,d],14,45) for x in mid(W)]),bottom=med([edge(lambda d:P[x,H-1-d],14,45) for x in mid(W)]))
    q['cut']=med([y+edge(lambda d:P[W-1-d,y],q['right'],80) for y in range(q['top']+6,q['top']+26)]); q['slice']=62; return q
STEEL=steel(); print('steel frame',STEEL)
def vp(g,s):
    q,_,d=s.partition('@'); w,h=map(int,q.split('x'))
    if not hasattr(g,'cdp'): g.cdp=g.p.context.new_cdp_session(g.p)
    g.p.set_viewport_size({'width':w,'height':h}); g.cdp.send('Emulation.setDeviceMetricsOverride',{'width':w,'height':h,'deviceScaleFactor':float(d or 1),'mobile':False})
def scan(g,state,scope=None,redo=None):
    """measure the page as it is now, at every size. redo: brings back what a new size closes (tooltips)"""
    if A.states and not any(s in state for s in A.states.split(',')): return
    states.append(state); n0=len(found)
    if SKIN: g.ev("(c=>{if(!document.getElementById('skin')){const s=document.createElement('style');s.id='skin';s.textContent=c;document.body.append(s)}})("+json.dumps(SKIN)+")")
    for s in sizes:
        vp(g,s); g.p.wait_for_timeout(250); g.p.wait_for_function(SETTLED); g.p.wait_for_timeout(100); redo and redo(); g.p.wait_for_timeout(150)
        g.ev('window.__steel='+json.dumps(STEEL))
        for f in g.ev(f"({DETECT})({json.dumps(scope)})"): found.append([s,state]+f)
        if s in shots:
            g.ev('window.DRAW=true'); g.p.wait_for_timeout(600); g.p.screenshot(path=f"{A.out}/{state.replace(' ','_').replace('/','-').replace(',','')}__{s.split('@')[0]}.png"); g.ev('window.DRAW=false')
    print(f"{state:46s} {len(found)-n0}",flush=True)
    json.dump(found,open(A.out+'/found.json','w'),indent=0,ensure_ascii=False) # also when the run is stopped
def go(g,*l):
    for k in l: g.p.click(f'[data-go={k}]')
    g.p.wait_for_timeout(250)
def home(g,tab='play'):
    g.p.set_default_timeout(150000); g.p.goto('about:blank'); g.p.goto(f'http://127.0.0.1:{g.port}/index.html#{tab}'); tab=='play' and g.p.wait_for_selector('[data-go=solo]')
def menu():
    with game(A.out,(1600,900)) as g:
        home(g); g.p.wait_for_timeout(1200); scan(g,'menu/main'); go(g,'solo'); scan(g,'menu/single player'); go(g,'setup'); scan(g,'menu/setup'); go(g,'solo','sandbox'); scan(g,'menu/sandbox'); go(g,'solo','main','settings'); scan(g,'menu/settings'); go(g,'main','net'); scan(g,'menu/multiplayer without server')
        g.p.click('[data-a=own]'); scan(g,'menu/another server','[data-own] .p')
        g.ev("(()=>{const s=JSON.parse(localStorage.getItem('sh-setup')||'{}');s.foes=Array.from({length:8},(_,i)=>({f:i&1?'v':'a',d:['easy','normal','hard','brutal'][i%4],s:i<2?1:i,c:null}));localStorage.setItem('sh-setup',JSON.stringify(s))})()")
        home(g); go(g,'solo','setup'); g.ev("[...document.querySelectorAll('.ml [data-k=map]')].sort((a,b)=>b.textContent.length-a.textContent.length)[0].click()"); scan(g,'menu/setup with 8 computers'); go(g,'solo','load'); g.p.wait_for_timeout(600); scan(g,'menu/load without saves'); errs.extend(g.errs)
def saves():
    with game(A.out,(1600,900)) as g:
        home(g); go(g,'solo','setup'); g.start(); g.ev(HELP); g.ev("A.save('The long siege of Greenvale, second evening with friends')"); g.p.wait_for_timeout(50); g.ev("A.save('A')"); g.ev("A.stop();0"); g.p.wait_for_timeout(400); go(g,'solo','load'); g.p.wait_for_selector('.sv')
        scan(g,'menu/load'); scan(g,'menu/load, really delete',redo=lambda:g.ev("(b=>b.dataset.sure||b.click())(document.querySelector('[data-drop]'));0")); errs.extend(g.errs)
STRESS="(()=>{const T=S.teams[0],v={m:1250000,mMax:1500000,mIn:1250.4,mOut:12500.2,e:240,eMax:12500000,eIn:1250,eOut:13750,dm:0,de:0,dg:0,up:0};for(const k in v)Object.defineProperty(T,k,{get:()=>v[k],set(){},configurable:true})})()"
STAGE="(()=>{const w=innerWidth,h=innerHeight,k=Math.max(.42,Math.min(w/1920,h/1080)),e=document.querySelector('.ls .mn-st'),s=e.style;s.left=Math.max(0,(w-1920*k)/2)+'px';s.top=Math.max(0,(h-1080*k)/2)+'px';s.transform=`scale(${k})`;s.setProperty('--k',k)})()"
def match():
    for st in A.style.split(','):
        T=lambda n:f'{st}/{n}'
        with game(A.out,(1600,900)) as g:
            ev=g.ev; k=g.p.keyboard; home(g); ev("localStorage.setItem('sh-setup',JSON.stringify({hud:'%s',difficulty:'easy',map:'greenvale'}))"%st); home(g); go(g,'solo','setup')
            ev("new MutationObserver(()=>{const q=document.querySelector('.ls');if(q&&!window.LS)window.LS=q.outerHTML}).observe(document.querySelector('.pl-setup'),{childList:true,subtree:true})"); g.start(); ev(HELP); ev(LIGHT); ev("(async()=>{const q=(await import('./economy.js')).DEFS,{getDef}=await import('./play_data.js');window.D=Object.fromEntries(Object.keys(q).map(id=>[id,{...getDef(id,'a'),id}]))})()")
            ev("S.checkWin=()=>{};rich();window.C={x:cmd().x,z:cmd().z};A.camera(C.x,C.z,170);0")
            def sel(js): ev(f"A.select({js});0"); g.w(300)
            spawn=lambda t,dx,dz,team=0: ev(f"(()=>{{const p={{x:C.x+{dx},z:C.z+{dz}}},q=D['{t}'].kind==='building'&&S.findSpot({team},'{t}',p.x,p.z,400)||p,e=S.spawn({team},'{t}',q.x,q.z,1);if(e.def.kind==='building')S.markBuilding(e,1);return e.id}})()")
            tab=lambda t: ev(f"(b=>b.classList.contains('on')||b.click())(document.querySelector('.b-build .tabs [data-k={t}]'));0")
            tabs=lambda: ev("[...document.querySelectorAll('.b-build .tabs button')].filter(b=>!b.disabled).map(b=>b.dataset.k)")
            box={}
            def step(f): # one thing after the other; what fails is reported and the rest goes on
                try: f()
                except Exception as e: bad.append(T(f.__name__)+': '+str(e)[:300]); print('   FAILED',bad[-1],flush=True)
            @step
            def commander():
                sel('[]'); scan(g,T('nothing selected')); sel('[cmd().id]')
                for t in tabs(): tab(t); scan(g,T(f'commander builds {t}'))
            @step
            def engineer():
                box['eng']=spawn('adv_builder_vehicle',14,20); ev("S.teams[0].tech=3;0"); sel(f"[{box['eng']}]"); low=lambda:ev("(q=>q.scrollTop=q.scrollHeight)(document.querySelector('.bgrid'));0")
                for t in tabs(): tab(t); scan(g,T(f'engineer builds {t}')); low(); scan(g,T(f'engineer builds {t}, scrolled'),redo=low)
            def hov(): g.p.mouse.move(700,250); g.p.locator('.pl-hud .bi').nth(1).hover(); g.p.wait_for_timeout(150)
            @step
            def factory():
                f=spawn('tank_factory_t3',60,20); sel(f'[{f}]'); ev("[...document.querySelectorAll('.pl-hud .bi:not(.lk)')].slice(0,9).map(b=>b.dataset.id).forEach((id,i)=>document.querySelector(`.pl-hud .bi[data-id=${id}]`).dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:i<4})));A.fast(3);0"); g.w(200); scan(g,T('factory with queue')); scan(g,T('tooltip of a unit'),redo=hov)
                for s in sizes: # a tooltip must not lie on the button that it describes
                    vp(g,s); g.p.wait_for_timeout(300); hov(); r=ev("(()=>{const t=document.querySelector('.shh .tip:not(.about)'),b=document.querySelector('.pl-hud .bi:hover');if(!t||t.hidden||!b)return 'no tooltip';const q=t.getBoundingClientRect(),r=b.getBoundingClientRect();return q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top?'tooltip covers its button':q.top<0||q.bottom>innerHeight+1||q.right>innerWidth+1?'tooltip leaves the window':''})()")
                    if r: found.append([s,T('tooltip of a unit'),'over','.tip','tooltip',r])
                g.p.mouse.move(800,300)
            @step
            def one():
                box['u']=spawn('assault_bot',20,30); ev(f"S.get({box['u']}).kills=9;0"); sel(f"[{box['u']}]"); scan(g,T('one unit'))
                for i in ['heavy_amphibious_tank','adv_energy_storage']: q=spawn(i,-60,30); sel(f'[{q}]'); scan(g,T('one thing, '+i))
            @step
            def card():
                sel(f"[{box['u']}]")
                def about(): g.p.mouse.move(800,300); g.p.locator('.pl-hud .cp').hover(); g.p.wait_for_timeout(200)
                scan(g,T('info card'),redo=about); g.p.mouse.move(800,300)
            @step
            def group():
                ev("window.GR=Object.values(D).filter(d=>d.kind==='unit'&&!d.commander&&/^(land|amphib|air)$/.test(d.domain)).slice(0,24).flatMap((d,i)=>Array.from({length:i%3?3:12},(_,j)=>S.spawn(0,d.id,C.x-60+i*7,C.z+50+j*6,1)?.id)).filter(Boolean);0"); sel('GR'); scan(g,T('large mixed group'))
            @step
            def enemy(): ev("window.EN=S.spawn(1,'main_tank',C.x+30,C.z-20,1).id;S.visT=0;A.fast(.2);0"); sel('[EN]'); scan(g,T('enemy selected'))
            @step
            def placing(): sel(f"[{box['eng']}]"); tab('eco'); g.w(150); ev("document.querySelector('.pl-hud .bi:not(.lk)').click()"); g.w(200); g.p.mouse.move(760,420); g.w(300); scan(g,T('placing a building')); k.press('Escape'); g.w(100)
            @step
            def alert(): sid=spawn('missile_silo',-70,40); ev(f"S.get({sid}).ammo=1;S.cmd(0,{{k:'launch',id:{sid},x:C.x+400,z:C.z+400}});A.fast(4);0"); g.w(300); scan(g,T('missile alert')); ev("document.querySelector('.shh .stk')||(()=>{throw Error('no alert')})()"); ev("S.strikes.length=0;0")
            @step
            def numbers(): ev(STRESS); sel('[cmd().id]'); g.w(500); scan(g,T('very large numbers'))
            @step
            def messages(): scan(g,T('messages'),redo=lambda:ev("for(const t of ['Your commander is under attack','Loaded: The long siege of Greenvale, second evening','Not enough room here: the building needs flat ground'])V.onMsg(t,'warn')"))
            @step
            def pause(): ev("A.pause(true);0"); g.w(200); scan(g,T('pause menu'),'.pl-modal'); k.press('Escape'); g.w(150); ev("document.querySelector('.pl-modal')&&(()=>{throw Error('Escape does not close the pause menu')})()")
            @step
            def menubutton():
                g.p.locator('.pl-hud .mbtn').click(); g.w(150); scan(g,T('menu button open'),'.shh .mdrop'); k.press('Escape'); g.w(150)
                if ev("!document.querySelector('.shh .mdrop').hidden"): ev("document.querySelector('.shh .scrim').click();document.querySelector('.pl-modal')&&A.pause(false);0"); raise Exception('Escape does not close the menu of the menu button')
            @step
            def speed(): ev("document.querySelector('.pl-speed').classList.add('open');0"); scan(g,T('speed list')); ev("document.querySelector('.pl-speed').classList.remove('open');0")
            @step
            def victory(): ev("V.onOver(0);0"); g.w(200); scan(g,T('victory'),'.pl-modal')
            @step
            def loading(): ev("(()=>{document.querySelector('.pl-modal')?.remove();const q=document.querySelector('.pl-setup');q.hidden=false;q.innerHTML=window.LS})()"); scan(g,T('loading'),'.ls',redo=lambda:ev(STAGE))
            if os.environ.get('HOOK'): exec(open(os.environ['HOOK']).read(),{**globals(),**locals()})
            errs.extend(g.errs)
def guide():
    with game(A.out,(1600,900)) as g:
        ev=g.ev
        for t in ['units','structures','effects','maps','economy']:
            home(g,t); g.p.wait_for_selector('.gk-nav' if t!='economy' else '.eco',state='attached'); g.p.wait_for_timeout(2000); scan(g,'guide/'+t)
            if t in('units','structures'):
                i=ev("(()=>{const l=[...document.querySelectorAll('.gk-card .t')].sort((a,b)=>b.textContent.length-a.textContent.length)[0].closest('button');l.click();return l.dataset.id})()"); g.p.wait_for_timeout(400); scan(g,f'guide/{t}, {i}'); ev("document.querySelector('[data-seg=side] [data-v=both]').click();document.querySelector('.gl-c').click()"); g.p.wait_for_timeout(300); scan(g,f'guide/{t}, both sides and colours')
            if t=='effects': ev("document.querySelector('.wl button').click()"); g.p.wait_for_timeout(400); scan(g,'guide/effects, firing')
            if t=='economy':
                bs=ev("[...document.querySelectorAll('#panel [data-view]')].map((b,i)=>(b.dataset.fit=i,b.textContent.trim()))"); print('   sections',bs)
                for i,n in list(enumerate(bs))[1:]: ev(f"document.querySelector('#panel [data-fit=\"{i}\"]')?.click()"); g.p.wait_for_timeout(300); scan(g,'guide/economy, '+n[:30])
        errs.extend(g.errs)
def mp():
    if not os.path.exists(A.server+'/node_modules'): bad.append('mp: no server folder (--server), not tested'); return
    env={**os.environ,'PORT':str(A.port),'HOST':'127.0.0.1','SERVER_PASSWORD':'geheim','COUNTDOWN':'1'}; srv=subprocess.Popen(['node',A.server+'/server.mjs'],env=env,stdout=open(A.out+'/server.log','w'),stderr=subprocess.STDOUT); cli=None; root=os.environ.get("ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    try:
        with game(A.out,(1600,900)) as g:
            p=g.p; act=lambda a,v=None: p.click(f'[data-a={a}]'+(f'[data-v="{v}"]' if v else '')); home(g); go(g,'net'); g.ev(HELP)
            p.fill('[name=name]','Kristoffersen_Maxim1'); p.click('[data-a=own]'); p.fill('[name=address]',f'ws://127.0.0.1:{A.port}'); p.fill('[name=password]','wrong'); act('connect'); p.wait_for_function("/wrong/.test(document.querySelector('.lb .err').textContent)"); scan(g,'mp/wrong password')
            p.fill('[name=password]','geheim'); act('connect'); p.wait_for_function("document.querySelector('.lb .st')?.dataset.s==='on'"); scan(g,'mp/online, no games')
            ver=g.ev('A.lobby().version()'); act('create'); p.wait_for_selector('.sl'); act('layout','3v3'); p.wait_for_function("document.querySelectorAll('.sl').length===6"); p.select_option('[data-id=kind1]','hard'); p.wait_for_timeout(300); p.select_option('[data-id=kind3]','brutal'); p.wait_for_timeout(300); p.fill('[name=say]','Hello everybody, are you ready for a long evening?'); p.keyboard.press('Enter'); p.wait_for_timeout(400); scan(g,'mp/room 3v3')
            p.click('[data-id=pal0]'); p.wait_for_timeout(200); scan(g,'mp/colours'); p.click('[data-id=pal0]'); p.wait_for_timeout(200); p.select_option('[data-id=ffa]','8'); p.wait_for_function("document.querySelectorAll('.sl').length===8"); p.wait_for_timeout(300); scan(g,'mp/room for 8'); act('maps'); p.wait_for_timeout(400); scan(g,'mp/map picker','section.p[style*="z-index:5"]'); act('map','greenvale'); p.wait_for_timeout(200); act('layout','1v1'); p.wait_for_function("document.querySelectorAll('.sl').length===2"); p.wait_for_timeout(300)
            if g.ev("A.lobby().net.room.settings.slots[1].kind")!='open': p.select_option('[data-id=kind1]','open')
            cli=subprocess.Popen(['node',root+'/tools/simtest.mjs','--script',root+'/tools/mp_client.mjs'],env={**os.environ,'SRC':SRC,'WSDIR':A.server,'URL':f'ws://127.0.0.1:{A.port}','WHO':'Alexandra_the_Great1','TICKS':'4000','VERSION':ver,'SUMS':A.out+'/sums.json','LIMIT':'500'},stdout=subprocess.DEVNULL)
            p.wait_for_function("(b=>b&&!b.disabled)(document.querySelector('[data-a=start]'))"); scan(g,'mp/room ready'); act('start'); p.wait_for_function("A.net()&&S.tick>10"); g.ev(HELP); g.w(400)
            for st in A.style.split(','):
                g.ev(f"A.hudStyle('{st}');0"); g.w(300); p.keyboard.press('Enter'); p.wait_for_selector('.nt-chat input'); p.keyboard.type('Good luck to everybody, may the best base win tonight'); p.keyboard.press('Enter'); g.w(400)
                if not p.locator('.nt-chat input').is_visible(): p.keyboard.press('Enter'); g.w(200)
                scan(g,f'mp/match {st}, chat open'); p.keyboard.press('Escape'); g.w(200)
            for _ in range(3):
                if g.ev("!document.querySelector('.pl-modal')"): p.keyboard.press('Escape'); g.w(200)
            scan(g,'mp/menu in the match','.pl-modal'); p.click('[data-n=pause]'); p.wait_for_function("A.lobby().net.paused"); p.wait_for_timeout(500); scan(g,'mp/paused'); errs.extend(e for e in g.errs if 'WebSocket' not in e)
    finally: srv.terminate(); cli and cli.poll() is None and cli.kill()
for n in A.only.split(','):
    try: {'menu':menu,'match':match,'saves':saves,'mp':mp,'guide':guide}[n]()
    except Exception as e: bad.append(n+': '+str(e)[:600]); print('STOPPED',bad[-1],flush=True)
json.dump(found,open(A.out+'/found.json','w'),indent=0,ensure_ascii=False)
KIND=['frame','clip','dots','split','over','edge','out','small','pale','lone']; print('\n'+'size'.ljust(16)+''.join(k.rjust(7) for k in KIND)+'    all')
for s in sizes: c=collections.Counter(f[2] for f in found if f[0]==s); print(s.ljust(16)+''.join(str(c[k]).rjust(7) for k in KIND)+str(sum(c.values())).rjust(7))
agg=collections.OrderedDict()
for f in found: agg.setdefault((f[2],f[3]),[]).append(f)
for (k,n),l in sorted(agg.items(),key=lambda q:-len(q[1]))[:A.show]: print(f"{len(l):4d} {k:5s} {n[-80:]} | {l[0][4][:46]!r} | {l[0][5]} | {l[0][1]} | {len(set(x[0] for x in l))} sizes")
print(len(states),'screens x',len(sizes),'sizes; console',sorted(set(errs))[:8]); bad and print('NOT DONE',bad); sys.exit(1 if bad or found else 0)
