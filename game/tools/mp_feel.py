"""What does a player see, and when, on a slow connection? Two players on a real server, the page with 300 ms of delay there and back. Every order must show at once and stay true:
the same as in the simulation when it is back, and gone after two seconds when it is refused. SRC=<game> python3 tools/mp_feel.py <folder with server.mjs and node_modules> [folder for pictures] [delay in ms]"""
import json,os,subprocess,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
SRV,OUT,LAG=sys.argv[1],sys.argv[2] if len(sys.argv)>2 else '/tmp/mp_feel',int(sys.argv[3]) if len(sys.argv)>3 else 300
PORT=27584; URL=f'ws://127.0.0.1:{PORT}'; root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(OUT,exist_ok=True); cli=None; bad=[]; res={}
srv=subprocess.Popen(['node',SRV+'/server.mjs'],env={**os.environ,'PORT':str(PORT),'HOST':'127.0.0.1','SERVER_PASSWORD':'geheim','COUNTDOWN':'1'},stdout=open('/tmp/mp_feel_server.log','w'),stderr=subprocess.STDOUT)
def ok(c,t): print(('ok   ' if c else 'FAIL ')+t,flush=True); bad.append(t) if not c else None
SLOW="""{const W=WebSocket,D=%d/2;window.WebSocket=class{constructor(u){const w=this.w=new W(u);w.onopen=()=>this.onopen?.();w.onmessage=e=>{const d=e.data;setTimeout(()=>this.onmessage?.({data:d}),window.LAGON?D:0)};w.onclose=e=>this.onclose?.(e);w.onerror=e=>this.onerror?.(e)}get readyState(){return this.w.readyState}send(s){setTimeout(()=>{if(this.w.readyState===1&&!(window.REFUSE&&/"t":"c"/.test(s)&&window.REFUSE--))this.w.send(s)},window.LAGON?D:0)}close(){this.w.close()}}}"""%LAG
PROBE="""window.I=A.input();window.TM=A.net().team;window.me=()=>S.get(S.teams[TM].commander);
 // watch(seen, back): times from the next press of a button to the first picture in which seen() is true, and to the step after which back() is true
 window.watch=(seen,back)=>{const o=window.W_={t0:0,seen:0,back:0};const dn=e=>{if(!o.t0)o.t0=performance.now()};addEventListener('pointerdown',dn,true);addEventListener('keydown',dn,true);o.off=()=>{removeEventListener('pointerdown',dn,true);removeEventListener('keydown',dn,true)};o.f=seen;o.b=back};
 {const r=V.renderer.render.bind(V.renderer);V.renderer.render=(...a)=>{r(...a);const o=window.W_;if(o&&o.t0)queueMicrotask(()=>{const n=performance.now();if(!o.seen&&o.f())o.seen=n-o.t0;if(!o.back&&o.b())o.back=n-o.t0})}}0"""
try:
  with game(OUT,(1280,760)) as g:
    p=g.p; ev=g.ev; p.add_init_script(SLOW); p.goto(f'http://127.0.0.1:{g.port}/index.html#play'); p.click('[data-go=net]'); ev(HELP); p.set_default_timeout(120000)
    p.fill('[name=name]','Slow'); p.click('[data-a=own]'); p.fill('[name=address]',URL); p.fill('[name=password]','geheim'); p.click('[data-a=connect]'); p.wait_for_selector('[data-a=create]'); p.click('[data-a=create]'); p.wait_for_selector('.sl'); p.click('[data-a=layout][data-v="1v1"]'); p.wait_for_function("document.querySelectorAll('.sl').length===2")
    if ev("A.lobby().net.room.settings.slots[1].kind")!='open': p.select_option('[data-id=kind1]','open')
    cli=subprocess.Popen(['node',root+'/tools/simtest.mjs','--script',root+'/tools/mp_client.mjs'],env={**os.environ,'SRC':SRC,'WSDIR':SRV,'URL':URL,'WHO':'guest','TICKS':'20000','VERSION':ev('A.lobby().version()'),'SUMS':OUT+'/s.json','LIMIT':'400'},stdout=subprocess.DEVNULL)
    p.wait_for_function("(b=>b&&!b.disabled)(document.querySelector('[data-a=start]'))"); p.click('[data-a=start]'); p.wait_for_function("A.net()&&S.tick>30"); ev(HELP); ev(PROBE); ev("window.LAGON=true"); g.w(2500)
    c=lambda: ev("(c=>[c.x,c.z])(me())"); sg=ev("[Math.sign(-me().x)||1,Math.sign(-me().z)||1]")
    def feel(n,seen,back,act,shot=None,again=None):
        ev(f"watch(()=>{seen},()=>{back})"); act(); p.wait_for_function("W_.seen>0"); 
        p.wait_for_function("W_.back>0"); r=ev("(W_.off(),[W_.seen,W_.back])"); res[n]=r; ok(r[0]<min(150,r[1]-60) if LAG>=200 else True,f'{n}: seen after {r[0]:.0f} ms, back from the server after {r[1]:.0f} ms'); g.w(300)
        if shot and ev("!!A.net().pend"): ev("(window.REFUSE=1,A.net().pend.age=()=>{},0)"); again and again(); act(); g.w(200); g.shot(shot); ev("(delete A.net().pend.age,A.net().pend.clear(),window.REFUSE=0)"); g.w(200) # a picture of the order while it is on its way
    q=c(); ev(f'A.camera({q[0]},{q[1]},130)'); g.w(600); g.click(*q); ok(ev('V.selected.has(me().id)'),'commander selected')
    # move: the line lies on the ground at once
    q=c(); feel('move order, line on the ground','V.lines?.n>0',"me().orders[0]?.type==='move'",lambda: (lambda q: p.mouse.click(*g.at(q[0]+sg[0]*28,q[1]+sg[1]*16),button='right'))(c()),'1_move')
    # the hull leans into the turn: the picture is never thrown back when the real turn begins
    q=c(); ev("window.Y=[];window.YR=true;(function f(){if(window.YR){Y.push([performance.now(),V.rs.get(me().id).ry,me().yaw]);requestAnimationFrame(f)}})()"); feel('turn towards a new order','Math.abs(V.rs.get(me().id).lean||0)>.01||Math.abs(me().yaw-Y[0][2])>.01',"me().orders[0]?.x<1e9&&Math.hypot(me().orders[0].x-(%f),me().orders[0].z-(%f))<4"%(q[0]-sg[0]*30,q[1]+sg[1]*4),lambda: p.mouse.click(*g.at(q[0]-sg[0]*30,q[1]+sg[1]*4),button='right'))
    g.w(1200); y=ev("(YR=false,Y)"); w=lambda a:(a+3.14159)%6.28318-3.14159; st=[(w(b[1]-a[1]),b[0]-a[0]) for a,b in zip(y,y[1:])]; tot=w(y[-1][1]-y[0][1]); back=sum(-d*(1 if tot>0 else -1) for d,_ in st if d*tot<0); ok(back<.05,f'the drawn turn goes one way: {tot:.2f} rad, back {back:.3f}')
    feel('stop, line gone','!(V.lines?.n>0)',"!me().orders.length",lambda: p.keyboard.press('x'))
    # a building: its place is marked at once, and the next ghost respects it
    b=ev("S.legalBuilds(me()).find(i=>/^solar/.test(i))"); q=c(); z=ev(f"(q=>[q.x,q.z])(S.findSpot(TM,'{b}',{q[0]+sg[0]*22},{q[1]+sg[1]*10},60))"); ev(f"I.startPlace('{b}')"); p.mouse.move(*g.at(*z)); g.w(300); n0="(V.planL||[]).length"
    feel('building planned, outline stays',n0+'>0',"me().orders.some(o=>o.type==='build')",lambda: (p.mouse.down(),p.mouse.up()),'2_plan',lambda: (ev(f"(I.startPlace('{b}'),0)"),p.mouse.move(*g.at(q[0]-sg[0]*20,q[1]+sg[1]*20)),g.w(250)))
    if ev("!!A.net().pend"): # two at nearly the same place, the second before the first is back
        ev(f"(I.startPlace('{b}'),0)"); z2=ev(f"(q=>[q.x,q.z])(S.findSpot(TM,'{b}',{q[0]-sg[0]*4},{q[1]+sg[1]*26},60))"); p.mouse.move(*g.at(*z2)); g.w(250); p.keyboard.down('Shift'); p.mouse.click(*g.at(*z2)); g.w(150); r=ev("[I.place?.ok,I.place?.x,I.place?.z]"); p.keyboard.up('Shift'); ok(not r[0] or abs(r[1]-z2[0])+abs(r[2]-z2[1])>2,f'the next ghost keeps off the place just ordered {r}'); p.keyboard.press('Escape'); g.w(900)
    # a refused order: shown, then taken away again
    if ev("!!A.net().pend"):
        p.keyboard.press('x'); g.w(900); q=c(); ev("window.REFUSE=1"); p.mouse.click(*g.at(q[0]+sg[0]*20,q[1]+sg[1]*20),button='right'); g.w(200); a=ev('V.lines.n'); p.wait_for_function("!A.net().pend.on",timeout=20000); g.w(200); ok(a>0 and ev('V.lines.n')==0 and ev("!me().orders.length"),'an order that never arrives disappears from the screen')
    # factory: numbers on the buttons. One is put on the map in both simulations through the server is not possible, so the queue is looked at in the interface of a made-up one, on this side only, at the very end
    ev("(()=>{const q=S.findSpot(TM,'bot_lab_t1',me().x,me().z,120),e=S.spawn(TM,'bot_lab_t1',q.x,q.z,1);S.markBuilding(e,1);window.FAC=e.id;A.select([e.id]);A.camera(q.x,q.z,130)})()"); g.w(500); u=ev("S.get(FAC).def.produces.find(i=>document.querySelector(`.pl-hud .bi[data-id=${i}]`))"); lab=f"document.querySelector('.pl-hud .bi[data-id={u}]')"; t0=ev(lab+".textContent")
    p.hover(f'.pl-hud .bi[data-id={u}]'); feel('production click counts',f"{lab}.textContent!=={json.dumps(t0)}","S.get(FAC).queue.length+(S.get(FAC).prod?1:0)>0",lambda: (p.mouse.down(),p.mouse.up()),'3_make')
    sw="(q=>q&&q.classList)(document.querySelector('.pl-hud .og [data-id=power]'))"; ev("(()=>{const q=S.findSpot(TM,'solar_tracker',me().x,me().z,120),e=S.spawn(TM,'solar_tracker',q.x,q.z,1);S.markBuilding(e,1);window.SOL=e.id;A.select([e.id]);A.camera(q.x,q.z,110)})()"); g.w(500)
    p.hover('.pl-hud .og [data-id=power]'); feel('power switch',"/Switch on/.test(document.querySelector('.pl-hud .og [data-id=power]').outerHTML)","S.get(SOL).off",lambda: (p.mouse.down(),p.mouse.up()),'4_power')
    ok(not [e for e in g.errs if 'WebSocket' not in e],f'no errors on the page {g.errs[:3]}')
finally:
  srv.terminate()
  if cli and cli.poll() is None: cli.kill()
print(json.dumps(res)); print('MP FEEL FAILED: '+'; '.join(bad) if bad else 'MP FEEL OK'); sys.exit(1 if bad else 0)
