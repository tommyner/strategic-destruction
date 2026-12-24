"""Many cannons at once, with everything drawn: errors, lost picture, step times, memory."""
import os,sys,re
os.environ.setdefault('LIGHT','1')
from qa_lib import *
N=int(sys.argv[1]) if len(sys.argv)>1 else 160
with game('/tmp/qa_salvo',(900,600)) as g:
    ev=g.ev; g.p.set_default_timeout(400000); g.p.on('crash',lambda *_:print('TAB CRASHED',flush=True)); g.open(); g.start(faction='a',map='plated_expanse',difficulty='easy')
    ids=json.dumps([m for m in re.findall(r"^  ([a-z][a-z0-9_]+): [BUF]\w*\(",open(SRC+"/economy.js").read(),re.M)]); ev(f"window.IDS={ids};0")
    ev("""()=>{rich();S.checkWin=()=>{};window.C={x:cmd().x,z:cmd().z};window.lost=0;V.renderer.domElement.addEventListener('webglcontextlost',()=>lost++);
     const f=cmd(),all=[...new Set(IDS)].map(id=>{const e=S.spawn(0,id,C.x-60,C.z-60,1);if(!e)return null;const d=e.def,q=d.weapons?.some(w=>w.ground&&!w.stock)&&!d.commander&&(d.kind==='building'||d.maxRange>150&&!d.air&&!d.sea);S.kill?S.kill(e):S.destroy([e.id],true);return q?id:null}).filter(Boolean);window.kinds=all;window.G=[];
     for(let i=0;i<%d;i++){const t=all[i%%all.length],e=S.spawn(0,t,C.x+40+(i%%20)*24,C.z+40+(i/20|0)*24,1);if(e){G.push(e)}}
     for(let i=0;i<60;i++)S.spawn(1,['light_tank','heavy_tank','assault_bot','bomber'][i%%4],C.x+230+(i%%10)*14,C.z+330+(i/10|0)*14,1);A.camera(C.x+250,C.z+220,330);return 0}"""%N)
    print('kinds',ev("kinds.join()"),'guns',ev("G.length")); H=lambda:ev("(gc?.(),Math.round(performance.memory.usedJSHeapSize/1e6))")
    print('MB before',H())
    for r in range(14):
        ev("S.teams[0].m=5e5;S.teams[0].e=5e6;for(const e of G)for(const k in e.cd||{})e.cd[k]=0;S.cmd(0,{k:'ground',ids:G.map(e=>e.id),pts:[{x:C.x+300,z:C.z+400},{x:C.x+100,z:C.z+420}]});for(let i=0;i<12;i++)S.spawn(1,'light_tank',C.x+230+i*12,C.z+400,1);0")
        t=time.time(); g.p.wait_for_timeout(6000); print(r,'t',ev("S.t.toFixed(1)"),'shots',ev("(S.shots||S.projs||S.proj||[]).length??(S.shots?.size)"),'fx',ev("V.fx.proj.length"),'MB',H(),'geoms',ev("V.renderer.info.memory.geometries"),'lost',ev("lost"),'errors',len(g.errs),round(time.time()-t),flush=True)
    if len(sys.argv)>2: # leak check: the same guns go on without new tanks, then hold fire
        S2="JSON.stringify({ents:S.ents.size,feat:S.features.size,sums:S.sums.length,cmds:S.cmds.length,ev:S.events.length,rs:V.rs.size,trails:V.fx.trails?.list?.length??V.fx.trails?.n,emits:V.fx.emits?.length,geo:V.renderer.info.memory.geometries,tex:V.renderer.info.memory.textures})"
        for r in range(12):
            ev("S.teams[0].m=5e5;S.teams[0].e=5e6;S.cmd(0,{k:'ground',ids:G.map(e=>e.id),pts:[{x:C.x+300,z:C.z+400},{x:C.x+100,z:C.z+420}]});0"); g.p.wait_for_timeout(15000); print('steady',r,'t',ev("S.t|0"),'MB',H(),ev(S2) if r%4==0 else '',flush=True)
        ev("S.cmd(0,{k:'order',ids:G.map(e=>e.id),o:{type:'stop'}});0"); g.p.wait_for_timeout(25000); print('quiet MB',H(),ev(S2))
    g.p.screenshot(path='/tmp/qa_salvo/s.png')
    # the same quickly, without waiting for pictures
    ev("for(let i=0;i<5;i++){S.cmd(0,{k:'ground',ids:G.map(e=>e.id),pts:[{x:C.x+300,z:C.z+400}]});A.fast(12)};0"); g.p.wait_for_timeout(4000); print('after a minute more: t',ev("S.t.toFixed(1)"),'lost',ev("lost"),'MB',H())
