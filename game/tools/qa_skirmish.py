"""One player against up to 8 computers: setup page, match, save and load, defeat and victory. Run: python3 tools/qa_skirmish.py [out]"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
out=sys.argv[1] if len(sys.argv)>1 else '/tmp/skirmish'; bad=[]
def ok(c,t): print('ok  ' if c else 'FAIL',t,flush=True); c or bad.append(t)
with game(out,(1600,900)) as g:
    p=g.p; ev=g.ev; g.open(); p.click('[data-quick="1v8"]'); g.w(300); g.shot('setup')
    ok(ev("A.config().foes.length")==8 and ev("A.config().mapSize")=='huge','1 v 8 takes the huge map by itself')
    p.click('[data-quick="1v1"]'); ok(ev("A.config().mapSize")!='huge','the chosen size comes back with fewer players')
    for q,n in (('2v2',3),('4v4',7),('ffa',7)): p.click(f'[data-quick="{q}"]'); ok(ev("A.config().foes.length")==n,q)
    p.click('[data-quick="1v8"]'); p.select_option('[data-foe="0"][data-fk=s]','1'); p.select_option('[data-foe="1"][data-fk=d]','brutal' if ev("!!document.querySelector('[data-foe=\"1\"][data-fk=d] option[value=brutal]')") else 'hard')
    t=time.time(); p.click('.pl-start'); p.wait_for_function("document.body.classList.contains('play-full')",timeout=400000); g.w(1500); print('start',round(time.time()-t,1),'s')
    ok(ev("S.teams.length")==9,'nine teams'); ok(ev("S.teams[1].side===S.teams[0].side&&S.teams[2].side!==S.teams[0].side"),'the friend is on our side')
    ok(ev("new Set(S.teams.map(t=>t.start)).size")==9,'nine start places'); ok(ev("Math.min(...S.teams.flatMap((a,i)=>S.teams.slice(i+1).map(b=>{const p=S.get(a.commander),q=S.get(b.commander);return Math.hypot(p.x-q.x,p.z-q.z)})))")>250,'commanders apart')
    g.shot('start')
    for i in range(1,5):
        t=time.time(); g.fast(60); print('minute',i,round((time.time()-t)*1000/1200,1),'ms per step, units',ev("S.teams.map(t=>t.units).join(' ')"),flush=True)
    ok(ev("S.teams.slice(1).every(t=>S.list.filter(e=>e.alive&&e.team===t.i).length>8)"),'all computers build'); g.shot('later')
    was=ev("[S.t,S.teams.map(t=>t.faction+t.side+':'+t.units).join()]"); ev("A.save('skirmish test')"); g.w(600)
    ev("(async()=>{const l=await A.saves();await A.load(l.find(q=>q.name==='skirmish test').id)})()"); g.w(1500); now=ev("[S.t,S.teams.map(t=>t.faction+t.side+':'+t.units).join()]")
    ok(now[1]==was[1] and abs(now[0]-was[0])<9,'saved and loaded with nine teams'); ok(ev("A.config().foes.length")==8,'opponents kept in the save'); g.fast(30); ok(ev("S.t")>now[0]+20,'plays on after loading')
    ev("V.onOver(0)"); g.w(300); g.shot('over'); ok('friend' in ev("document.querySelector('.pl-modal').textContent"),'table of all players')
    print('errors',g.errs[:4])
print('FAILED' if bad else 'all passed',bad)
