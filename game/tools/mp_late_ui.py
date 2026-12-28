"""Into a running match with the mouse: an invite from inside the match, take over from a computer player, restart the game, "Back to your match". python3 tools/mp_late_ui.py <server folder> <pictures>"""
import os,subprocess,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
SRV,OUT=sys.argv[1],sys.argv[2]; os.makedirs(OUT,exist_ok=True); bad=[]
def fresh(p): q=p.context.browser.new_context().new_page(); q.add_init_script(INIT); return q
def pic(q,n): q.evaluate('window.DRAW=true'); q.wait_for_timeout(2500); q.screenshot(path=f'{OUT}/{n}.png'); q.evaluate('window.DRAW=false')
def ok(c,t): print(('ok   ' if c else 'FAIL ')+t,flush=True); bad.append(t) if not c else None
srv=subprocess.Popen(['node',SRV+'/server.mjs'],env={**os.environ,'PORT':'27516','HOST':'127.0.0.1','SERVER_PASSWORD':'geheim','COUNTDOWN':'0'},stdout=open('/tmp/late_ui_server.log','w'),stderr=subprocess.STDOUT)
try:
  with game(OUT,(1600,900)) as g:
    p=g.p; p.set_default_timeout(240000); U=f'http://127.0.0.1:{g.port}/index.html#play'; clip="window.CP='';navigator.clipboard.writeText=t=>{window.CP=t;return Promise.resolve()}"
    p.goto(U); p.click('[data-go=net]'); p.evaluate(clip); p.fill('[name=name]','Kari'); p.click('[data-a=own]'); p.fill('[name=address]','ws://127.0.0.1:27516'); p.fill('[name=password]','geheim'); p.click('[data-a=connect]'); p.click('[data-a=create]'); p.click('[data-a=layout][data-v="2v2"]'); p.wait_for_timeout(500)
    for i in (1,2,3): p.select_option(f'select[data-c=kind][data-i="{i}"]','easy'); p.wait_for_timeout(250)
    p.click('[data-a=start]'); p.wait_for_function("document.body.classList.contains('play-full')&&!document.querySelector('.pl-wait')"); ok(True,'the match runs'); p.wait_for_timeout(1500)
    (p.hover('.pl-speed'),p.click('.pl-speed button[data-v="4"]')); p.wait_for_timeout(35000); (p.hover('.pl-speed'),p.click('.pl-speed button[data-v="1"]')); p.keyboard.press('Escape'); p.wait_for_selector('[data-n=invite]'); p.screenshot(path=OUT+'/1_menu.png'); p.click('[data-n=invite]'); p.wait_for_function('window.CP'); link=p.evaluate('window.CP'); ok('/j/' in link,'invite from the running match'); 
    p.wait_for_timeout(300); (p.keyboard.press('Escape') if p.query_selector('.pl-modal') else None)
    q=fresh(p); q.set_default_timeout(240000); q.set_viewport_size({'width':1600,'height':900}); errs=[]; q.on('pageerror',lambda e:errs.append(str(e)[:200])); q.goto(U); q.click('[data-go=net]'); q.fill('[name=invite]',link); q.fill('[name=name]','Ola'); q.click('[data-a=joinlink]')
    q.wait_for_selector('[data-a=claim]'); q.wait_for_timeout(500); q.screenshot(path=OUT+'/2_choose.png'); ok(len(q.query_selector_all('[data-a=claim]'))==3 and len(q.query_selector_all('[data-a=share]'))==1,'three places to take over, one to play together')
    t=time.time(); q.click('[data-a=claim]'); q.wait_for_function("document.body.classList.contains('play-full')&&!document.querySelector('.pl-wait')"); q.wait_for_function("window.PLAY?.net?.()?1:document.querySelector('.nt-pl')"); q.wait_for_function("[...document.querySelectorAll('.nt-pl div')].some(d=>/Ola/.test(d.textContent)&&!/AI/.test(d.textContent))"); print('seconds',round(time.time()-t,1)); pic(q,'3_in')
    ok('Ola' in p.inner_text('.nt-pl'),'the host sees the new player: '+p.inner_text('.nt-pl').replace('\n',' '))
    q.reload(); q.wait_for_selector('[data-again="1"]'); q.wait_for_timeout(800); q.screenshot(path=OUT+'/4_again.png'); t=time.time(); q.click('[data-again="1"]'); q.wait_for_function("document.body.classList.contains('play-full')&&!document.querySelector('.pl-wait')"); q.wait_for_function("[...document.querySelectorAll('.nt-pl div')].some(d=>/Ola/.test(d.textContent)&&!/AI/.test(d.textContent))"); ok(True,f'back in the match after a restart, {time.time()-t:.1f} s')
    r=fresh(p); r.set_default_timeout(240000); r.set_viewport_size({'width':1600,'height':900}); r.goto(U); r.click('[data-go=net]'); r.fill('[name=invite]',link); r.fill('[name=name]','Per'); r.click('[data-a=joinlink]'); r.click('[data-a=share][data-i="0"]'); p.wait_for_selector('.nt-ask'); pic(p,'5_ask'); p.click('.nt-ask button'); r.wait_for_function("document.body.classList.contains('play-full')&&!document.querySelector('.pl-wait')"); r.wait_for_function("[...document.querySelectorAll('.nt-pl div')].some(d=>/Kari \\+ Per/.test(d.textContent))"); ok(True,'two players command one army')
    ok(not errs and not g.errs,f'no errors {errs[:2]} {g.errs[:2]}')
finally: srv.kill()
print('LATE UI OK' if not bad else bad)
