"""Save and load in the browser: a match is played, saved by hand and by itself, left, loaded from the menu, and must be in the same state. SRC=<game> python3 tools/save_ui.py <folder for pictures>"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
OUT=sys.argv[1]; bad=[]
def ok(c,t): print(('ok   ' if c else 'FAIL ')+t,flush=True); bad.append(t) if not c else None
with game(OUT,(1600,900)) as g:
    p=g.p; p.set_default_timeout(20000); g.open(); g.ev("(async()=>{await A.start({faction:'v',map:'coral_atolls',hud:'modern',sandbox:false,autoplay:false,reveal:false,difficulty:'normal'})})()"); g.w(1200)
    g.ev("""(()=>{const c=S.get(S.teams[0].commander);S.teams[0].m=900;for(const [id,dx,dz] of [['solar_tracker',22,-14],['tank_factory_t1',-40,30],['solar_tracker',34,20]]){const s=S.snapSpot(0,id,c.x+dx,c.z+dz);S.cmd(0,{k:'order',ids:[c.id],o:{type:'build',id,x:s.x,z:s.z},queue:true})}A.input().setSelection([c.id]);A.input().groups[1]=[c.id]})()"""); g.ev("A.fast(200)"); g.w(500)
    p.keyboard.press('Escape'); p.keyboard.press('Escape') if g.ev("!document.querySelector('.pl-modal')") else None; p.wait_for_selector('[data-save]'); p.fill('[data-save] input','My <b>first</b> save'); g.shot('1_pause'); h=g.ev('S.stateHash()'); n=g.ev('S.list.length'); t=g.ev('S.t'); m=g.ev('S.teams[0].m')
    p.click('[data-save] button'); p.wait_for_function("/Saved/.test(document.querySelector('[data-save] button').textContent)"); g.shot('2_saved')
    p.click('.pl-modal [data-a=resume]'); g.ev('A.fast(130)'); g.w(1500); ok(g.ev('(async()=>(await A.saves()).filter(q=>q.auto).length)()')==1,'saved by itself after five minutes')
    p.keyboard.press('Escape'); p.wait_for_selector('.pl-modal') if g.ev("!!document.querySelector('.pl-modal')") else p.keyboard.press('Escape'); p.click('.pl-modal [data-a=quit]'); g.w(500)
    p.goto(f'http://127.0.0.1:{g.port}/index.html#play'); p.reload(); (p.click('[data-go=solo]'),p.click('[data-go=load]')); p.wait_for_selector('[data-load]'); p.wait_for_timeout(500); p.screenshot(path=OUT+'/3_list.png')
    ok(p.evaluate("document.querySelectorAll('.sv').length")==2 and not p.evaluate("!!document.querySelector('.sv b b')"),'both saves are listed after a restart, names are only text')
    p.locator('.sv',has_text='My <b>').locator('[data-load]').click(); p.wait_for_timeout(800); g.ev(HELP); p.wait_for_function("window.S&&S.t>10",timeout=90000)
    g.ev(HELP); print('loaded at',g.ev('S.t'),'saved at',t,'things',n,g.ev('S.list.length')); ok(abs(g.ev('S.t')-t)<15 and g.ev('S.list.length')>=n-3,'the match goes on where it was'); ok(g.ev("A.input().groups[1]?.length")==1,'control groups are back'); ok(g.ev("A.config().faction+A.config().map")=='vcoral_atolls','side and map are right')
    g.w(1500); g.shot('4_loaded'); g.ev('A.fast(60)'); g.w(1500); g.shot('5_later'); ok(not g.errs,'no errors '+str(g.errs[:3]))
    p.keyboard.press('Escape'); p.keyboard.press('Escape') if g.ev("!document.querySelector('.pl-modal')") else None; p.click('.pl-modal [data-a=quit]'); g.w(400); (p.click('[data-go=solo]'),p.click('[data-go=load]')); p.wait_for_selector('[data-drop]'); p.locator('[data-drop]').first.click(); p.locator('[data-drop]').first.click(); p.wait_for_timeout(700); ok(p.evaluate("document.querySelectorAll('.sv').length")==1,'a save can be deleted')
print('SAVE UI OK' if not bad else 'SAVE UI FAILED '+str(bad)); sys.exit(1 if bad else 0)
