"""Invite link with the mouse: one page opens a game and copies the link, a second one joins with it. python3 tools/mp_invite_ui.py <server folder> <pictures>"""
import os,subprocess,sys
from qa_lib import *
SRV,OUT=sys.argv[1],sys.argv[2]; os.makedirs(OUT,exist_ok=True); bad=[]
def ok(c,t): print(('ok   ' if c else 'FAIL ')+t,flush=True); bad.append(t) if not c else None
srv=subprocess.Popen(['node',SRV+'/server.mjs'],env={**os.environ,'PORT':'27515','HOST':'127.0.0.1','SERVER_PASSWORD':'geheim','INSTALLER':'/tmp/inv.exe'},stdout=open('/tmp/inv_server.log','w'),stderr=subprocess.STDOUT)
try:
  with game(OUT,(1600,900)) as g:
    p=g.p; U=f'http://127.0.0.1:{g.port}/index.html#play'; p.goto(U); p.click('[data-go=net]',timeout=200000); p.wait_for_selector('[name=invite]'); p.screenshot(path=OUT+'/connect.png')
    p.evaluate("window.CP='';navigator.clipboard.writeText=t=>{window.CP=t;return Promise.resolve()}")
    p.fill('[name=address]','ws://127.0.0.1:27515'); p.fill('[name=name]','Kari'); p.fill('[name=password]','geheim'); p.click('[data-a=connect]'); p.click('[data-a=create]'); p.click('[data-a=invite]'); p.wait_for_function('window.CP'); link=p.evaluate('window.CP'); ok('/j/' in link,'copied '+link); p.wait_for_timeout(300); p.screenshot(path=OUT+'/room.png')
    q=p.context.browser.new_context().new_page(); q.goto(link); q.set_viewport_size({'width':900,'height':760}); q.screenshot(path=OUT+'/page.png'); ok('Kari' in q.inner_text('h1'),'web page: '+q.inner_text('h1'))
    q.set_viewport_size({'width':1600,'height':900}); q.goto(U); q.click('[data-go=net]',timeout=200000); q.fill('[name=invite]','nonsense'); q.click('[data-a=connect]'); ok('not an invite' in q.inner_text('.lb .err'),'nonsense is explained')
    q.fill('[name=invite]',link); q.fill('[name=name]','Friend'); ok(q.inner_text('[data-a=connect]').upper()=='JOIN','the button says Join'); q.click('[data-a=connect]'); q.wait_for_selector('.sl',timeout=60000); q.wait_for_timeout(600); ok('Friend' in q.inner_text('.lb') and 'Kari' in q.inner_text('.lb'),'both in the room'); q.screenshot(path=OUT+'/joined.png')
finally: srv.kill()
print('INVITE UI OK' if not bad else bad)
