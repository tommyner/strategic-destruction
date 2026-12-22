"""TESTER: does every shot leave the barrel, and does the barrel point at the target? SRC=... python3 tools/qa_aim.py outdir a|v land|sea"""
import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
out,fac,dom=sys.argv[1:4];rows=[]
with game(out,(900,560)) as g:
    g.p.set_default_timeout(200000);g.open();g.p.evaluate("document.querySelector('[data-c=reveal]').click()");g.start(faction=fac,map='mirror_lake')
    g.ev("""(()=>{S.checkWin=()=>{};for(const e of S.list)if(e.def.commander)e.def={...e.def,weapons:[],armed:false,storage:{m:9e5,e:9e6}};S.teams[0].m=5e5;S.teams[0].e=5e6;S.detect=()=>2;
      window.R={};const o=V.muzzle.bind(V);V.muzzle=(e,wi=0,to,h,p)=>{const r=o(e,wi,to,h,p);if(to&&e.team===0&&!h&&window.T0&&T0[e.id]){const t=S.get(T0[e.id]),br=Math.atan2(to.x-e.x,to.z-e.z),mb=Math.atan2(r.x-e.x,r.z-e.z),d=Math.hypot(r.x-e.x,r.z-e.z);let a=Math.abs(br-mb);a=Math.min(a,6.2832-a);const k=e.type+'#'+wi+' '+(e.def.weapons[wi]?.type),q=R[k]||={n:0,ang:[],d:[],h:[],size:e.def.size};q.n++;q.ang.push(a*57.3);q.d.push(d);q.h.push(r.y-e.y)}return r}})()""")
    ids=g.ev("""(async()=>{const m=await import('./economy.js'),D=await import('./play_data.js');return Object.keys(m.DEFS).filter(i=>{const d=D.getDef(i,'%s');if(!d||!d.armed||d.mine||d.silo||d.antiMissile)return false;const wet=d.sea||d.placement==='water'||d.placement==='shore'||d.domain==='sub';return %s})})()"""%(fac,'!wet' if dom=='land' else 'wet'))
    print(len(ids),'types')
    C=[-90,300] if dom=='land' else [70,-56]
    for b in range(0,len(ids),6):
        grp=ids[b:b+6]
        g.ev(f"""(()=>{{for(const e of S.list)if(!e.def.commander)S.kill(e,true);window.T0={{}};const ids={json.dumps(grp)};ids.forEach((id,i)=>{{const x={C[0]}+i*36,z={C[1]},e=S.spawn(0,id,x,z,1),W=e.def.weapons.filter(w=>!w.stock),mr=Math.max(0,...W.map(w=>w.minRange||0)),q=Math.max(mr+25,Math.min(70,Math.min(...W.map(w=>w.range))*.7));const air=!W.some(w=>w.ground||w.sea);const wet={'true' if dom=='sea' else 'false'};const t=S.spawn(1,air?'sky_fortress':wet?'battleship':'land_dreadnought',x+(i%2?14:-14),z-q,1);t.def={{...t.def,weapons:[],armed:false,speed:0}};t.hp=1e9;if(e.def.kind=='building')S.level(e);T0[e.id]=t.id;S.order([e.id],{{type:'attack',target:t.id}})}});A.camera({C[0]}+90,{C[1]}-30,150)}})()""")
        g.w(9000);g.shot(f'b{b//6}')
    R=g.ev('R');seen={k.split('#')[0] for k in R}
    print('never fired on screen:',[i for i in ids if i not in seen])
    med=lambda a:sorted(a)[len(a)//2]
    for k,q in sorted(R.items()):
        a,d,h=med(q['ang']),med(q['d']),med(q['h']);f=[]
        if d>q['size']*.25 and a>25: f.append('MUZZLE NOT TOWARD TARGET')
        if d>q['size']*1.1: f.append('FAR FROM BODY')
        print(f"{k:42} n{q['n']:3} angle {a:5.0f} dist {d:5.1f} height {h:5.1f} size {q['size']:.0f} {' '.join(f)}")
