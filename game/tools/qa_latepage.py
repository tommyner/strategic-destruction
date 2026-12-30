"""The page in a long match: loads a state made by qa_late.mjs (MAKE), looks at all of it at game speed 2 and says what the longest pictures were made of.
SRC=... AT=20 DIST=900 SPEED=2 python3 tools/qa_latepage.py outdir [seconds]   env: LATE (folder of the states), MAP SIZE TEAMS LEVEL CAP as in qa_late.mjs, SELECT=1 selects the own units"""
import sys,json,shutil;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
E=os.environ.get;out=sys.argv[1];secs=int(sys.argv[2]) if len(sys.argv)>2 else 40;W,H=(int(q) for q in E('SIZEPX','1280x760').split('x'));N=int(E('TEAMS','7'))
LOAD="""async([at,cfg])=>{const P=await import('./play_save.js'),raw=new Uint8Array(await (await fetch('late.bin')).arrayBuffer()),b=await P.squeeze(raw);const info={id:'late1',name:'late',auto:false,when:Date.now(),map:cfg.map,mapName:cfg.map,t:at*60,faction:'a',units:0,version:'',cfg,view:{cam:{x:0,z:0,dist:900,yaw:0,pitch:1.2},groups:{},forms:[],groupForm:{},mem:[],sleep:false,speed:1,reveal:true,hint:99}};await P.store.put(info,b);await A.load('late1')}"""
HOOK="""(()=>{const R=V.renderer;window.FT=[];const raf=window.requestAnimationFrame;let cur=-1,a0=0,sum=0,s0=0;window.requestAnimationFrame=f=>raf(t=>{if(t!==cur){if(cur>=0)FT.push([a0,sum,S.tick-s0,R.info.programs.length,R.info.memory.geometries,V.bank.protos.size]);cur=t;a0=performance.now();sum=0;s0=S.tick}const a=performance.now();f(t);sum+=performance.now()-a})})()"""
with game(out,(W,H)) as g:
    shutil.copy(f"{E('LATE','/tmp/late')}/{E('AT','20')}.bin",g.site+'/late.bin');g.open()
    cfg=dict(faction='a',map=E('MAP','seven_anvils'),mapSize=E('SIZE','large'),difficulty=E('LEVEL','hard'),mode='annihilation',autoplay=True,reveal=True,friendlyFire=True,unitCap=int(E('CAP','200')),sandbox=False,foes=[dict(f='v' if i%2 else 'a',d=E('LEVEL','hard'),s=i+1,c=None) for i in range(1,N)])
    t=time.time();g.p.evaluate(LOAD,[int(E('AT','20')),cfg]);g.p.wait_for_function("A.sim()&&document.body.classList.contains('play-full')");g.ev(HELP);print(f"loaded in {time.time()-t:.0f} s",flush=True)
    g.w(1500);g.ev(f"(S.checkWin=()=>{{}},A.camera(0,0,{E('DIST','900')}))");g.ev(f"document.querySelector('.pl-speed [data-v=\"{E('SPEED','2')}\"]')?.click()")
    if E('SELECT'): g.ev("A.select(S.list.filter(e=>e.team===0&&e.def.kind==='unit').map(e=>e.id))")
    g.w(1200)
    if E('SHOT'): g.shot('late')
    g.ev(HOOK);cdp=g.p.context.new_cdp_session(g.p);cdp.send('Performance.enable',{'timeDomain':'threadTicks'});pm=lambda:{q['name']:q['value'] for q in cdp.send('Performance.getMetrics')['metrics']}
    cdp.send('Profiler.enable');cdp.send('Profiler.setSamplingInterval',{'interval':1000});cdp.send('Profiler.start');n0=g.ev('performance.now()');p0=pm();k0=g.ev('S.tick');g.p.wait_for_timeout(secs*1000);p1=pm();F=g.ev('FT');k1=g.ev('S.tick');r=cdp.send('Profiler.stop')['profile'];json.dump(r,open(out+'/late.json','w'))
    F=F[1:];n=len(F);q=sorted(f[1] for f in F);things=g.ev("S.list.length");print(f"{things} things; {n} pictures and {k1-k0} steps in {secs} s; JS of a picture middle {q[n//2]:.0f}, p95 {q[int(n*.95)]:.0f}, longest {q[-1]:.0f} ms (clock, other programs run beside); processor time a picture {(p1['TaskDuration']-p0['TaskDuration'])/n*1000:.0f} ms; heap {p1['JSHeapUsedSize']/1e6:.0f} MB")
    ids={x['id']:x for x in r['nodes']};par={c:x['id'] for x in r['nodes'] for c in x.get('children',[])};nm=lambda i:(lambda c:f"{c['functionName'] or '(anon)'} {c['url'].split('/')[-1]}:{c['lineNumber']+1}")(ids[i]['callFrame'])
    T=[];x=r['startTime']/1000;base=None
    for s,d in zip(r['samples'],r['timeDeltas']): x+=d/1000;T.append((x,s,d/1000))
    off=T[0][0]-n0 # the clock of the profile against that of the page
    def inc(a,b,top,skip=('(root)','(program)','(idle)')):
        m={}
        for x,s,d in T:
            if a<=x-off<=b:
                seen=set();i=s
                while i is not None:
                    k=nm(i)
                    if k not in seen: seen.add(k);m[k]=m.get(k,0)+d
                    i=par.get(i)
        return sorted(((v,k) for k,v in m.items() if not k.startswith(skip)),reverse=True)[:top]
    for f in sorted(F,key=lambda f:-f[1])[:7]: print(f"picture of {f[1]:.0f} ms, {f[2]} steps, programs {f[3]}, geometries {f[4]}, models {f[5]}: "+', '.join(f"{k} {v:.0f}" for v,k in inc(f[0],f[0]+f[1],26)[3:]))
    tot=sum(d for _,_,d in T);print('all pictures, with children:');[print(f"{v/tot*100:5.1f} %  {k}") for v,k in inc(-1e12,1e12,int(E('TOP','45')))]
