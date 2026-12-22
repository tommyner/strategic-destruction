"""Placement in the browser: smart ghost, line to the cursor, clusters on hills, all-metal map. Usage: python3 tools/qa_place.py [outdir]"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from qa_lib import game
out=sys.argv[1] if len(sys.argv)>1 else '/tmp/place/shots'; fails=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m); c or fails.append(m)
JS="""window.I=()=>A.input?.()||null;window.put=(id,x,z)=>{const r=S.snapSpot(0,id,x,z,0);if(!r.ok)return null;const b=S.spawn(0,id,r.x,r.z,0);S.markBuilding(b,-1);b.yaw=r.yaw;S.markBuilding(b,1);S.level(b);b.built=1;return b.id};
window.steep=()=>{const w=S.w,h=w.starts[0];let b=null,bs=0;for(let k=0;k<4000;k++){const x=w.x0+80+Math.random()*(w.size-160),z=w.z0+80+Math.random()*(w.size-160),g=S.ground(x,z);if(g<3)continue;const q=Math.max(Math.abs(S.ground(x+24,z)-S.ground(x-24,z)),Math.abs(S.ground(x,z+24)-S.ground(x,z-24)));if(q>bs&&q<26){bs=q;b=[x,z]}}return b}"""
with game(out) as g:
    g.open(); g.start(map='greenvale'); g.ev(JS); g.ev('rich()'); g.key('h',900)
    c=g.ev('[cmd().x,cmd().z]')
    def ghost(id,x,z,n):
        g.ev(f"document.querySelector('.pl-hud [data-id={id}]')?.click()"); g.w(300); q=g.at(x,z); g.p.mouse.move(*q); g.w(1500); g.shot(n)
    def tab(n): g.ev(f"document.querySelector('.pl-hud .tabs button:nth-child({n})').click()"); g.w(300)
    tab(2); ghost('bot_lab_t1',c[0]+25,c[1]-15,'1_free'); q=g.at(c[0]+25,c[1]-15); g.p.mouse.click(*q); g.w(300); g.fast(60); ok(g.ev("mine('bot_lab_t1').length")==1,'lab is built where the ghost stood')
    g.key('h',700); tab(2); ghost('tank_factory_t1',c[0]+24,c[1]-13,'2_snapped_beside'); q=g.at(c[0]+24,c[1]-13); g.p.mouse.click(*q); g.fast(70); ok(g.ev("mine('tank_factory_t1').length")==1,'factory finds its own place beside the lab')
    print(g.ev("mine().filter(e=>e.def.factory).map(e=>[e.type,e.x,e.z,e.y])"))
    g.ev("(()=>{S.teams[0].tech=4;for(const e of mine().filter(e=>e.def.factory)){S.startUpgrade(e.id);if(e.upgrade)e.upgrade.p=.55}})()"); g.w(1500); g.shot('3_upgrading')
    g.ev("(()=>{for(let k=0;k<3;k++)for(const e of mine().filter(e=>e.def.factory)){if(!e.upgrade)S.startUpgrade(e.id);if(e.upgrade){e.upgrade.p=1;S.finishUpgrade(e)}}})()"); g.w(2500); g.shot('4_upgraded_t4')
    p=g.ev('steep()'); print('steep',p); g.ev(f"(()=>{{const ids=['solar_tracker','energy_storage','bot_lab_t1','cannon_turret','fusion_reactor','radar_tower','metal_storage','laser_turret'];let n=0;for(let k=0;k<40;k++)if(put(ids[k%8],{p[0]}+(Math.random()-.5)*70,{p[1]}+(Math.random()-.5)*70))n++;window.placed=n;V.reveal=true}})()"); print('placed on the slope',g.ev('placed')); g.ev(f"A.camera({p[0]},{p[1]},170)"); g.w(3000); g.shot('5_hill_cluster')
with game(out) as g:
    g.open(); g.start(map='plated_expanse'); g.ev(JS); g.ev('rich()'); g.key('h',900); c=g.ev('[cmd().x,cmd().z]'); ok(g.ev('S.w.nodes.length')==0,'no nodes on the all-metal map')
    g.ev(f"for(let k=0;k<6;k++)put('metal_extractor',{c[0]}+(k%3)*15-30,{c[1]}-25-(k/3|0)*15)"); g.w(500); g.ev("document.querySelector('.pl-hud [data-id=metal_extractor]').click()"); g.w(300); q=g.at(c[0]+18,c[1]-27); g.p.mouse.move(*q); g.w(1500); g.shot('6_all_metal'); g.p.mouse.click(*q); g.fast(25); ok(g.ev("mine('metal_extractor').length")==7,'extractor in the row')
print('FAILED' if fails else 'ALL OK',fails)
