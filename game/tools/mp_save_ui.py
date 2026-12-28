"""Save and resume a network match in the browser: the host saves from the menu, loads it from "Load game", connects, starts from the save, reloads the page. Then the message of an old server.
Usage: SRC=<game> python3 tools/mp_save_ui.py <server folder> <folder for pictures> [folder of an old server]"""
import os,subprocess,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
SRV,OUT=sys.argv[1],sys.argv[2]; OLD=sys.argv[3] if len(sys.argv)>3 else None; os.makedirs(OUT,exist_ok=True); bad=[]; P=[]
def server(d,port): q=subprocess.Popen(['node',d+'/server.mjs'],env={**os.environ,'PORT':str(port),'HOST':'127.0.0.1','COUNTDOWN':'0'},stdout=open(f'/tmp/mp_sui_{port}.log','w'),stderr=subprocess.STDOUT); P.append(q); return q
def ok(c,t): print(('ok   ' if c else 'FAIL ')+t,flush=True); bad.append(t) if not c else None
try:
  server(SRV,27518)
  if OLD: server(OLD,27519)
  with game(OUT,(1600,900)) as g:
    p=g.p; act=lambda a: p.click(f'[data-a={a}]'); home=f'http://127.0.0.1:{g.port}/index.html#play'
    def menu():
        p.keyboard.press('Escape'); g.w(200)
        if g.ev("!document.querySelector('.pl-modal')"): p.keyboard.press('Escape')
        p.wait_for_selector('.pl-modal')
    p.goto(home); p.click('[data-go=net]'); g.ev(HELP); p.set_default_timeout(120000); p.fill('[name=name]','Kari'); p.click('[data-a=own]'); p.fill('[name=address]','ws://127.0.0.1:27518'); act('connect'); p.wait_for_selector('[data-a=create]'); act('create'); p.wait_for_selector('.sl')
    p.select_option('[data-id=ffa]','3'); p.wait_for_function("document.querySelectorAll('.sl').length===3")
    p.click('[data-a=take][data-i="2"]'); p.wait_for_function('A.lobby().net.slot===2')
    for i in (0,1): p.select_option(f'[data-id=kind{i}]','easy'); p.wait_for_function(f"A.lobby().net.room.settings.slots[{i}].kind==='ai'")
    act('start'); p.wait_for_function('A.net()&&S.tick>200'); g.ev(HELP); menu(); p.fill('[data-save] input','Night <b>one</b>'); p.click('[data-save] button'); p.wait_for_function("/^Saved/.test(document.querySelector('[data-save] button').textContent)"); g.shot('s1_menu')
    q=g.ev("(async()=>(await A.saves()).map(q=>[q.kind,q.name,q.tick,q.me,q.id]))()"); ok(len(q)==1 and q[0][0]=='net' and q[0][3]==2,f'saved {q}'); tick=q[0][2]; p.click('[data-n=quit]'); p.click('[data-n=quit]'); p.wait_for_selector('[data-a=create]')
    p.goto('about:blank'); p.goto(home); (p.click('[data-go=solo]'),p.click('[data-go=load]')); p.wait_for_selector('[data-load]'); p.wait_for_timeout(400); ok(g.ev("!document.querySelector('.sv b b')&&/Multiplayer/.test(document.querySelector('.sv').textContent)&&/Kari/.test(document.querySelector('.sv').textContent)"),'the list shows tag and names, only as text'); p.screenshot(path=OUT+'/s2_list.png')
    p.click('[data-load]'); p.wait_for_function("/^Opens/.test(document.querySelector('.lb .err')?.textContent)"); g.ev(HELP); p.screenshot(path=OUT+'/s3_connect.png')
    if OLD: p.fill('[name=address]','ws://127.0.0.1:27519'); act('connect'); p.wait_for_function("/needs an update/.test(document.querySelector('.lb').textContent)"); ok(True,'an old server is explained'); p.screenshot(path=OUT+'/s4_old.png'); p.click('[data-go=main]'); p.wait_for_selector('[name=address]'); p.click('[data-go=main]'); (p.click('[data-go=solo]'),p.click('[data-go=load]')); p.click('[data-load]'); p.wait_for_selector('[name=address]')
    p.fill('[name=name]','Somebody else'); p.click('[data-a=own]'); p.fill('[name=address]','ws://127.0.0.1:27518'); act('connect'); p.wait_for_function("A.lobby().net.slot===2"); ok(True,'the room is open and the own seat is taken, with another name too'); p.wait_for_function("(b=>b&&!b.disabled)(document.querySelector('[data-a=start]'))"); p.screenshot(path=OUT+'/s5_room.png')
    act('start'); p.wait_for_function(f'A.net()&&S.tick>={tick}'); g.ev(HELP); n=g.ev('S.tick'); ok(tick<=n<tick+400,f'goes on at tick {n}, saved at {tick}'); ok(g.ev('A.net().team')==2 and g.ev('S.teams.length')==3,'own team and teams'); g.shot('s6_resumed')
    p.wait_for_function(f'S.tick>{tick+60}'); p.reload(); p.click('[data-again="1"]'); g.ev(HELP); p.wait_for_function(f'A.net()&&S.tick>{tick+60}'); g.ev(HELP); p.wait_for_function('A.lobby().net.behind(S.tick)<40'); ok(g.ev('A.net().team')==2,'back in the resumed match after a reload'); c=g.ev("(c=>[c.x,c.z])(S.get(S.teams[2].commander))"); g.ev(f'A.camera({c[0]},{c[1]},150)'); g.w(300); g.click(*c); ok(g.ev('sel()')==['commander_t1'],'units can be ordered'); ok(not g.errs,f'no errors {g.errs[:3]}')
finally:
  for q in P: q.terminate()
print('MP SAVE UI FAILED: '+'; '.join(bad) if bad else 'MP SAVE UI OK'); sys.exit(1 if bad else 0)
