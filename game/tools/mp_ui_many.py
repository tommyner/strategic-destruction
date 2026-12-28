"""Multiplayer in the browser with many teams: free for all with 8 (own team 7), then the same match as a spectator. Usage: SRC=<game> python3 tools/mp_ui_many.py <server folder> <folder for pictures>"""
import os,subprocess,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
SRV,OUT=sys.argv[1],sys.argv[2]; os.makedirs(OUT,exist_ok=True); bad=[]
srv=subprocess.Popen(['node',SRV+'/server.mjs'],env={**os.environ,'PORT':'27516','HOST':'127.0.0.1','COUNTDOWN':'0'},stdout=open('/tmp/mp_many.log','w'),stderr=subprocess.STDOUT)
def ok(c,t): print(('ok   ' if c else 'FAIL ')+t,flush=True); bad.append(t) if not c else None
try:
  with game(OUT,(1600,900)) as g:
    p=g.p; act=lambda a,v=None: p.click(f'[data-a={a}]'+(f'[data-v="{v}"]' if v else '')); tick=lambda n: p.wait_for_function(f'A.net()&&S.tick>{n}')
    p.goto(f'http://127.0.0.1:{g.port}/index.html#play'); p.click('[data-go=net]'); g.ev(HELP); p.set_default_timeout(150000)
    p.fill('[name=name]','Solo'); p.click('[data-a=own]'); p.fill('[name=address]','ws://127.0.0.1:27516'); act('connect'); p.wait_for_selector('[data-a=create]'); act('create'); p.wait_for_selector('.sl'); p.select_option('[data-id=ffa]','8'); p.wait_for_function("document.querySelectorAll('.sl').length===8")
    p.click('[data-a=take][data-i="7"]'); p.wait_for_function("A.lobby().net.slot===7")
    for i in range(7): p.select_option(f'[data-id=kind{i}]','hard'); p.wait_for_function(f"A.lobby().net.room.settings.slots[{i}].kind==='ai'")
    act('start'); tick(60); g.ev(HELP); ok(g.ev('A.net().team')==7,'own team is 7'); ok(g.ev('new Set(S.teams.map(t=>t.home.x+","+t.home.z)).size')==8,'eight different start places'); ok(g.ev("new Set([...document.querySelectorAll('.nt-pl i')].map(i=>i.style.background)).size")==8,'eight different colours')
    p.keyboard.press('h'); g.w(900); ok(g.ev('sel()')==['commander_t1'],'H finds the own commander'); g.shot('m1_team7')
    g.ev("A.net().menuClick('end',{dataset:{sure:1}})"); p.wait_for_selector('.pl-modal [data-a=lobby]'); p.click('.pl-modal [data-a=lobby]'); p.wait_for_function("A.lobby().net.room?.phase==='lobby'")
    g.ev("A.lobby().net.watch()"); p.wait_for_function("A.lobby().net.slot===null"); p.wait_for_timeout(400); p.select_option('[data-id=kind7]','closed'); p.wait_for_function("A.lobby().net.room.settings.slots[7].kind==='closed'"); act('start'); tick(60); g.ev(HELP)
    ok(g.ev('A.net().team')is None and g.ev('V.reveal'),'spectator sees everything'); p.click('.nt-pl button >> nth=3'); g.w(400); ok(g.ev('V.team')==3,'spectator picks a player to look at'); n=g.ev('S.cmds.length'); g.ev("S.cmd(3,{k:'order',ids:[S.teams[3].commander],o:{type:'stop'}})"); g.w(700); ok(g.ev('S.cmds.length')==n,'a spectator cannot give orders'); g.shot('m2_watch')
    ok(not g.errs,f'no errors {g.errs[:3]}')
finally: srv.terminate()
print('MP MANY FAILED: '+'; '.join(bad) if bad else 'MP MANY OK'); sys.exit(1 if bad else 0)
