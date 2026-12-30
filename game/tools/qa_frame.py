"""Work of the browser in a large battle, without the graphics card: JS time of a picture by function, draw calls, triangles, garbage, the longest pictures and what was made for the first time in them.
SRC=... UNITS=400 python3 tools/qa_frame.py outdir [seconds] [heap]"""
import sys,json;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
out=sys.argv[1];secs=int(sys.argv[2]) if len(sys.argv)>2 else 12;N=int(os.environ.get('UNITS','400'));W,H=(int(q) for q in os.environ.get('SIZE','1280x760').split('x'))
SET="""n=>{S.checkWin=()=>{};const K=['light_tank','assault_bot','main_tank','rocket_bot','fighter','artillery_vehicle','light_gunship','main_tank'],c=S.teams.map(t=>S.get(t.commander)),I=A.input();S.unitCap=2000;
 const nt=S.teams.length;for(let i=0;i<n;i++){const t=i%nt,k=i/nt|0,u=S.spawn(t,K[k%K.length],(t?-1:1)*(70+(k/12|0)*13),((k%12)-6)*14,1);if(u)S.order([u.id],{type:'fight',x:(t?1:-1)*50,z:((k%12)-6)*14})}
 I.cam.x=0;I.cam.z=0;I.cam.dist=DIST;V.setReveal(true);
 // time of every picture (all callbacks), without the time in which nothing runs
 window.FT=[];window.INFO=[];const R=V.renderer,rr=R.render.bind(R);R.info.autoReset=false;let c0=0,t0=0;R.render=(a,b)=>{rr(a,b);c0+=R.info.render.calls;t0+=R.info.render.triangles;R.info.reset()};
 const raf=window.requestAnimationFrame;let sum=0,cur=-1;window.requestAnimationFrame=f=>raf(t=>{if(t!==cur){if(cur>=0){FT.push(sum);INFO.push([c0,t0,R.info.programs.length,R.info.memory.geometries,R.info.memory.textures,S.tick])}cur=t;sum=0;c0=t0=0}const a=performance.now();f(t);sum+=performance.now()-a})}""".replace('DIST',os.environ.get('DIST','190'))
with game(out,(W,H)) as g:
    g.open();g.start(map=os.environ.get('MAP','greenvale'));g.p.evaluate(SET,N);cdp=g.p.context.new_cdp_session(g.p);g.w(1500)
    if os.environ.get('SHOT'): g.shot('battle')
    g.ev('(FT.length=0,INFO.length=0,performance.mark("a"))');heap='heap' in sys.argv
    if heap: cdp.send('HeapProfiler.enable');cdp.send('HeapProfiler.startSampling',{'samplingInterval':16384,'includeObjectsCollectedByMajorGC':True,'includeObjectsCollectedByMinorGC':True})
    else: cdp.send('Profiler.enable');cdp.send('Profiler.setSamplingInterval',{'interval':500});cdp.send('Profiler.start')
    cdp.send('Performance.enable',{'timeDomain':'threadTicks'});pm=lambda:{q['name']:q['value'] for q in cdp.send('Performance.getMetrics')['metrics']};p0=pm()
    t=g.ev('[S.tick,performance.now()]');g.p.wait_for_timeout(secs*1000);u=g.ev('[S.tick,performance.now(),FT,INFO,S.list.length]');p1=pm()
    F=u[2];I=u[3];q=sorted(F);n=len(F);print(f"{n} pictures in {(u[1]-t[1])/1000:.0f} s, {u[0]-t[0]} steps, {u[4]} things left; JS of a picture: middle {q[n//2]:.1f} ms, p95 {q[int(n*.95)]:.1f}, longest {q[-1]:.0f}; draw calls middle {sorted(i[0] for i in I)[n//2]}, triangles {sorted(i[1] for i in I)[n//2]/1e6:.2f} M")
    print(f"processor time of the page for a picture (not disturbed by other programs): {(p1['TaskDuration']-p0['TaskDuration'])/n*1000:.1f} ms, scripts {(p1['ScriptDuration']-p0['ScriptDuration'])/n*1000:.1f} ms")
    for k in sorted(range(1,n),key=lambda k:-F[k])[:6]: print(f"  long picture {F[k]:.0f} ms, new programs {I[k][2]-I[k-1][2]}, geometries {I[k][3]-I[k-1][3]}, textures {I[k][4]-I[k-1][4]}, steps {I[k][5]-I[k-1][5]}")
    m={};a=0
    if heap:
        r=cdp.send('HeapProfiler.stopSampling')['profile']['head'];st=[r]
        while st:
            x=st.pop();f=x['callFrame'];k=f"{f['functionName'] or '(anon)'} {f['url'].split('/')[-1]}:{f['lineNumber']+1}";m[k]=m.get(k,0)+x['selfSize'];a+=x['selfSize'];st+=x['children']
        print(f'allocated {a/1e6/n*1000:.0f} KB a picture, {a/1e6/secs:.1f} MB a second')
    else:
        r=cdp.send('Profiler.stop')['profile'];json.dump(r,open(out+'/cpu.json','w'));ids={x['id']:x for x in r['nodes']}
        for s,d in zip(r['samples'],r['timeDeltas']):
            f=ids[s]['callFrame'];k=f"{f['functionName'] or '(anon)'} {f['url'].split('/')[-1]}:{f['lineNumber']+1}"
            if k.startswith(('(idle)','(program)')): continue
            m[k]=m.get(k,0)+d;a+=d
        print(f'JS time {a/1000/n:.1f} ms a picture')
    for k,v in sorted(m.items(),key=lambda q:-q[1])[:int(os.environ.get('TOP','40'))]: print(f"{v/a*100:5.1f} %  {(v/1000/n if not heap else v/1000/n):7.2f} {'KB' if heap else 'ms'}  {k}")
