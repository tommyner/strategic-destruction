"""Multiplayer in the browser: a page (host, real clicks) against a headless client over a real server. One reload in the middle, equal hashes at the end.
Usage: SRC=<game> python3 tools/mp_ui.py <folder with server.mjs and node_modules> <folder for pictures> [seconds of match] [lobby|match]"""
import json,os,subprocess,sys,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
SRV,OUT,SEC=sys.argv[1],sys.argv[2],int(sys.argv[3]) if len(sys.argv)>3 else 60; ONLY=sys.argv[4] if len(sys.argv)>4 else 'match'
PORT=27514; URL=f'ws://127.0.0.1:{PORT}'; root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(OUT,exist_ok=True); SUMS=OUT+'/sums.json'
srv=subprocess.Popen(['node',SRV+'/server.mjs'],env={**os.environ,'PORT':str(PORT),'HOST':'127.0.0.1','SERVER_PASSWORD':'geheim','COUNTDOWN':'1'},stdout=open('/tmp/mp_ui_server.log','w'),stderr=subprocess.STDOUT); cli=None
def ok(c,t): print(('ok   ' if c else 'FAIL ')+t,flush=True); bad.append(t) if not c else None
bad=[]
try:
  with game(OUT,(1600,900)) as g:
    p=g.p; act=lambda a,v=None: p.click(f'[data-a={a}]'+(f'[data-v="{v}"]' if v else ''))
    snap=lambda n: (g.light and (g.ev('DRAW=true'),p.wait_for_timeout(700)),p.screenshot(path=f'{OUT}/{n}.png'),g.light and g.ev('DRAW=false'))
    p.goto(f'http://127.0.0.1:{g.port}/index.html#play'); p.click('[data-go=net]'); p.wait_for_selector('[name=address]'); g.ev(HELP)
    p.fill('[name=address]',URL); p.fill('[name=name]','<b>Kari</b>'); p.fill('[name=password]','wrong'); act('connect'); p.wait_for_function("/wrong/.test(document.querySelector('.lb .err').textContent)"); snap('1_connect'); ok(True,'wrong password is explained')
    p.fill('[name=password]','geheim'); act('connect'); p.wait_for_selector('[data-a=create]'); ver=g.ev('A.lobby().version()'); print('version',ver)
    ok('geheim' not in g.ev('JSON.stringify(localStorage)'),'the password is not stored'); act('create'); p.wait_for_selector('.sl'); ok(g.ev("!document.querySelector('.sl b b') && document.querySelector('.sl b').textContent.includes('<b>')"),'names are only text')
    act('layout','3v3'); p.wait_for_function("document.querySelectorAll('.sl').length===6"); p.select_option('[data-id=kind1]','hard'); p.wait_for_timeout(400); p.select_option('[data-id=kind3]','brutal'); p.wait_for_timeout(300); p.click('[data-id=fac0]'); p.fill('[name=say]','Hello <img src=x>'); p.keyboard.press('Enter'); p.wait_for_timeout(500); snap('2_room_3v3'); ok(g.ev("!document.querySelector('.log img')"),'chat is only text')
    p.select_option('[data-id=ffa]','8'); p.wait_for_function("document.querySelectorAll('.sl').length===8"); p.click('[data-id=pal0]'); p.wait_for_timeout(200); snap('3_room_ffa'); p.click('.pal [data-v="8"]'); act('maps'); p.wait_for_timeout(900); snap('4_maps'); act('map','greenvale'); p.wait_for_timeout(200)
    act('layout','1v1'); p.wait_for_function("document.querySelectorAll('.sl').length===2"); p.wait_for_timeout(300)
    if g.ev("A.lobby().net.room.settings.slots[1].kind")!='open': p.select_option('[data-id=kind1]','open')
    if g.ev("A.lobby().net.room.settings.mapSize")!='standard': act('size','standard')
    act('cap','100')
    cli=subprocess.Popen(['node',root+'/tools/simtest.mjs','--script',root+'/tools/mp_client.mjs'],env={**os.environ,'SRC':SRC,'WSDIR':SRV,'URL':URL,'WHO':'guest','TICKS':str(SEC*20),'VERSION':ver,'SUMS':SUMS,'LIMIT':'560'})
    p.wait_for_function("(b=>b&&!b.disabled)(document.querySelector('[data-a=start]'))"); snap('5_room_ready')
    if ONLY=='lobby': raise SystemExit
    p.set_default_timeout(90000)
    act('start'); p.wait_for_function("A.net()&&S.tick>20"); g.ev(HELP); snap('6_match'); ok(g.ev('!S.sandbox||S.sandbox<0') and g.ev('A.fast(1)')is None,'no local time lapse')
    # orders with the mouse: the commander is chosen, walks, and builds
    c=g.ev("(c=>[c.x,c.z,c.id])(S.get(S.teams[A.net().team].commander))"); g.click(c[0],c[1]); ok(g.ev('sel()')==['commander_t1'],'a click selects the commander')
    g.click(c[0]+30,c[1]-14,button='right'); p.wait_for_function("S.cmds.some(q=>q.team===A.net().team&&q.c.k==='group')"); ok(True,'a right click went over the server')
    b=g.ev("S.legalBuilds(S.get(S.teams[A.net().team].commander)).find(i=>/^solar|^wind/.test(i))"); p.click(f'.pl-hud .bi[data-id={b}]'); ok(g.ev('A.input().place?.id')==b,'the build bar works: '+b)
    g.w(300); q=g.ev("(()=>{const t=A.net().team,c=S.get(S.teams[t].commander);for(let r=16;r<60;r+=4)for(let a=0;a<12;a++){const p=S.canPlace(t,A.input().place.id,c.x+r*Math.cos(a),c.z+r*Math.sin(a),0);if(p.ok)return[p.x,p.z]}})()"); g.click(*q); p.wait_for_function("S.cmds.some(q=>q.team===A.net().team&&q.c.o?.type==='build')"); ok(True,'a building was placed over the server')
    p.keyboard.press('Escape');p.keyboard.press('Enter'); p.keyboard.type('good luck'); p.keyboard.press('Enter'); g.w(400); p.wait_for_function("/good luck/.test(document.querySelector('.nt-chat').textContent)"); g.w(400); g.shot('7_chat')
    # menu: pause for everybody, and on again
    p.keyboard.press('Escape'); p.keyboard.press('Escape') if g.ev("!document.querySelector('.pl-modal')") else None; p.click('[data-n=pause]'); p.wait_for_function("A.lobby().net.paused"); t0=-1
    for _ in range(20): # turns that were already on their way are still played
        t1=g.ev('S.tick'); p.wait_for_timeout(800)
        if g.ev('S.tick')==t1: break
    t0=g.ev('S.tick'); p.wait_for_timeout(1500); ok(g.ev('S.tick')==t0,'pause stops the match'); snap('8_pause'); g.ev("A.net().pause()"); p.wait_for_function(f"S.tick>{t0+10}")
    # reload: back into the same match
    p.reload(); p.click('[data-go=net]'); g.ev(HELP); p.fill('[name=password]','geheim'); act('resume'); p.wait_for_function("A.net()&&S.tick>20"); g.ev(HELP); p.wait_for_function("A.lobby().net.behind(S.tick)<40"); ok(True,f"back in the match after a reload, tick {g.ev('S.tick')}")
    g.shot('9_after_reload'); c=g.ev("(c=>[c.x,c.z])(S.get(S.teams[A.net().team].commander))"); g.ev(f'A.camera({c[0]},{c[1]},150)'); g.w(300); g.click(*c); g.click(c[0]-25,c[1]+10,button='right')
    n=g.ev('S.cmds.length'); p.wait_for_function(f"S.tick>={SEC*20}"); mine=dict(map(tuple,g.ev('S.sums')))
    r=cli.wait(timeout=60); his=dict(map(tuple,json.load(open(SUMS)))); both=sorted(set(mine)&set(his)); diff=[t for t in both if mine[t]!=his[t]]; ok(r==0 and len(both)>10 and not diff,f'{len(both)} equal hashes up to tick {both[-1] if both else 0}, different: {diff[:5]}, orders {n}')
    # the other one has closed its game: the computer plays on; give up, the end, back to the room
    p.wait_for_function("/AI plays/.test(document.querySelector('.nt-pl').textContent)"); ok(True,'the computer takes over for the one who left')
    p.keyboard.press('Escape'); g.w(200); p.keyboard.press('Escape') if g.ev("!document.querySelector('.pl-modal')") else None; g.w(200); snap('10_menu'); p.click('[data-n=resign]'); p.click('[data-n=resign]'); p.wait_for_function("/Defeat/.test(document.querySelector('.pl-modal h2')?.textContent)"); snap('11_end'); p.click('.pl-modal [data-a=lobby]'); p.wait_for_selector('.sl',state='visible'); p.wait_for_timeout(500); ok(g.ev("A.lobby().net.room.phase")=='lobby','back to the room'); snap('12_room_again')
    ok(not [e for e in g.errs if 'WebSocket' not in e],f'no errors on the page {g.errs[:3]}')
except SystemExit: pass
finally:
  srv.terminate()
  if cli and cli.poll() is None: cli.kill()
print('MP UI FAILED: '+'; '.join(bad) if bad else 'MP UI OK'); sys.exit(1 if bad else 0)
