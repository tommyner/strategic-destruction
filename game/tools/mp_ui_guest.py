"""Multiplayer in the browser as a guest: 2v2 with a headless host and two AI. Own team is not 0, a friend is on the map; a forced desync heals, a cut connection comes back.
Usage: SRC=<game> python3 tools/mp_ui_guest.py <folder with server.mjs and node_modules> <folder for pictures> [seconds of match]"""
import json,os,subprocess,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
SRV,OUT,SEC=sys.argv[1],sys.argv[2],int(sys.argv[3]) if len(sys.argv)>3 else 80
PORT=27515; URL=f'ws://127.0.0.1:{PORT}'; root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(OUT,exist_ok=True); SUMS=OUT+'/sums2.json'; cli=None; bad=[]
srv=subprocess.Popen(['node',SRV+'/server.mjs'],env={**os.environ,'PORT':str(PORT),'HOST':'127.0.0.1','SERVER_PASSWORD':'geheim','COUNTDOWN':'1'},stdout=open('/tmp/mp_ui_server.log','w'),stderr=subprocess.STDOUT)
def ok(c,t): print(('ok   ' if c else 'FAIL ')+t,flush=True); bad.append(t) if not c else None
try:
  with game(OUT,(1600,900)) as g:
    p=g.p; p.add_init_script("{const W=WebSocket;window.WebSocket=class extends W{constructor(u){super(u);window.lastWs=this}}}")
    p.goto(f'http://127.0.0.1:{g.port}/index.html#play'); p.click('[data-go=net]'); g.ev(HELP); p.set_default_timeout(120000)
    p.fill('[name=name]','Guest'); p.click('[data-a=own]'); p.fill('[name=address]',URL); p.fill('[name=password]','geheim'); p.click('[data-a=connect]'); p.wait_for_selector('[data-a=create]')
    cli=subprocess.Popen(['node',root+'/tools/simtest.mjs','--script',root+'/tools/mp_client.mjs'],env={**os.environ,'SRC':SRC,'WSDIR':SRV,'URL':URL,'WHO':'host','TICKS':str(SEC*20),'VERSION':g.ev('A.lobby().version()'),'SUMS':SUMS,'LIMIT':'500','SPEED':'1'})
    p.wait_for_selector('[data-a=join]:not(:disabled)'); p.screenshot(path=OUT+'/g1_list.png'); p.click('[data-a=join]'); p.wait_for_function("document.querySelectorAll('.sl').length===4"); p.wait_for_timeout(1200); p.click('[data-a=ready]'); p.wait_for_function("A.net()&&S.tick>40"); g.ev(HELP)
    T=g.ev('A.net().team'); ok(T==1,'own team is '+str(T)); ok(g.ev('S.ally(0,1)&&!S.ally(1,2)&&V.vis(S.get(S.teams[0].commander))===2'),'the friend is visible')
    c=g.ev("(c=>[c.x,c.z])(S.get(S.teams[1].commander))"); v=g.ev('[A.input().cam.x,A.input().cam.z]'); ok(abs(c[0]-v[0])+abs(c[1]-v[1])<120,'the view starts at the own commander'); g.click(*c); ok(g.ev('sel()')==['commander_t1'],'own commander selected')
    f=g.ev("(c=>[c.x,c.z])(S.get(S.teams[0].commander))"); g.ev(f'A.camera({f[0]},{f[1]},220)'); g.w(400); hit="S.cmds.some(q=>q.team===1&&['guard','assist','repair'].includes(q.c.o?.type))"
    for k in range(10): # the friend walks about: aim again until the click meets it
        q=g.ev("(e=>{const s=V.screen.get(e.id),d=V.renderer.domElement.getBoundingClientRect(),r=V.overlay.width/V.overlay.clientWidth;return [d.left+s.x/r,d.top+(s.y+s.gy)/2/r]})(S.get(S.teams[0].commander))"); p.mouse.move(*q); p.mouse.click(*q,button='right'); g.w(500)
        if g.ev(hit): break
    if not g.ev(hit): print('cmds',g.ev("JSON.stringify(S.cmds.filter(q=>q.team===1).slice(-4))"),g.ev(f"(e=>e&&[e.type,e.team])(A.input().target({q[0]},{q[1]},'smart'))"),g.ev("(e=>[V.screen.get(e.id),V.rs.get(e.id)?.bf,V.fN,sel()])(S.get(S.teams[0].commander))"),q); g.shot('g_miss')
    p.wait_for_function(hit,timeout=5000); ok(True,'a right click on a friend helps instead of attacking'); g.shot('g2_ally')
    g.ev('lastWs.close()'); p.wait_for_function("A.lobby().net.state!=='online'"); g.w(600); p.screenshot(path=OUT+'/g3_reconnect.png'); p.wait_for_function("A.lobby().net.online"); t=g.ev('S.tick'); p.wait_for_function(f'S.tick>{t+30}'); ok(True,'a cut connection comes back')
    g.ev('window.oldS=S,S.teams[1].m-=337,0'); p.wait_for_function("window.S&&S!==oldS&&A.net()&&S.tick>20"); g.ev(HELP); p.wait_for_function("A.lobby().net.behind(S.tick)<60"); ok(True,'a desync heals by itself'); g.shot('g4_resynced')
    p.wait_for_function(f"S.tick>={SEC*20}"); mine=dict(map(tuple,g.ev('S.sums'))); r=cli.wait(timeout=90); his=dict(map(tuple,json.load(open(SUMS)))); both=sorted(set(mine)&set(his)); diff=[t for t in both if mine[t]!=his[t]]; ok(len(both)>10 and not diff,f'{len(both)} equal hashes up to tick {both[-1] if both else 0}, different: {diff[:5]}')
    ok(not g.errs,f'no errors on the page {g.errs[:3]}')
finally:
  srv.terminate()
  if cli and cli.poll() is None: cli.kill()
print('MP GUEST FAILED: '+'; '.join(bad) if bad else 'MP GUEST OK'); sys.exit(1 if bad else 0)
