"""Does every click hit what is drawn under the pointer? Real mouse clicks on a picture that stands still, compared with a second picture
in which every object has its own flat colour (made from the very meshes, poses and camera of that frame, ground in front of them included).
SRC=<game> python3 tools/qa_click.py [out] [scenes: land,sea,hill,move,crowd,build,size] ; DSF=1.5 for another pixel ratio. LIGHT=0 is not needed: the misses are drawn by the script."""
import sys,os,random
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from qa_lib import *
out=sys.argv[1] if len(sys.argv)>1 else '/tmp/qa_click'; ONLY=sys.argv[2].split(',') if len(sys.argv)>2 else ['land','sea','hill','move','crowd','build','size']
GATE="(()=>{const R=window.requestAnimationFrame.bind(window),Q=[];window.FZ=false;window.requestAnimationFrame=f=>R(t=>FZ?Q.push(f):f(t));window.thaw=()=>{FZ=false;Q.splice(0).forEach(f=>R(f))};window.freeze=()=>new Promise(ok=>R(()=>R(()=>{FZ=true;ok()})))})()"
JS=r"""async()=>{const T=await import('three');window.THREE_=T;window.I=A.input();window.LOG=[];
 window.I0=()=>{window.I=A.input();const v=V,b=v.bank;if(v.__w)return;v.__w=1;let cur=null;window.REC=[];
  const pj=v.project,fr=v.frame;v.frame=function(...a){REC=[];cur=null;const r=fr.apply(this,a);cur=null;return r};v.project=function(e,...a){const r=pj.call(this,e,...a);cur=a[4]?null:e;return r}; // the last argument: only a radar dot
  const ad=b.add,ac=b.addCut;b.add=function(p,m,mats,...r){if(cur&&v.rs.get(cur.id)?.body.equals(m)){REC.push({e:cur,p,m:m.clone(),n:mats.map(q=>q.clone()),cut:1e9,sg:1});cur=null}return ad.call(this,p,m,mats,...r)};
  b.addCut=function(p,m,c,t,y,s){const e=cur;if(e)REC.push({e,p,m:m.clone(),n:p.rest,cut:e.built<1?1e9:y,sg:s});return ac.call(this,p,m,c,t,y,s)};
  const sp=v.support;v.support=function(...a){cur=null;return sp.apply(this,a)}};
 const VS='uniform float cut,sg;varying float vy;void main(){vec4 w=modelMatrix*vec4(position,1.);vy=(cut-w.y)*sg;gl_Position=projectionMatrix*viewMatrix*w;}',FS='uniform vec3 id;varying float vy;void main(){if(vy<0.)discard;gl_FragColor=vec4(id,1.);}';
 const mat=(n,cut=1e9,sg=1)=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:FS,side:T.DoubleSide,toneMapped:false,uniforms:{cut:{value:cut},sg:{value:sg},id:{value:new T.Vector3((n>>16&255)/255,(n>>8&255)/255,(n&255)/255)}}}),black=mat(0);
 // the picture with one flat colour for each object: {w, h, a: id per pixel}
 window.truth=()=>{const c=V.renderer.domElement.getBoundingClientRect(),w=Math.round(c.width),h=Math.round(c.height),s=new T.Scene(),cam=V.camera.clone(),ms=[];cam.matrixAutoUpdate=cam.matrixWorldAutoUpdate=false;cam.matrixWorld.copy(V.camera.matrixWorld);cam.matrixWorldInverse.copy(V.camera.matrixWorldInverse);cam.projectionMatrix.copy(V.camera.projectionMatrix);s.matrixWorldAutoUpdate=false;
  const put=(g,m,mt)=>{const o=new T.Mesh(g,mt);o.matrixAutoUpdate=o.matrixWorldAutoUpdate=false;o.matrixWorld.copy(m);o.frustumCulled=false;s.add(o);return o};
  V.scene.traverse(o=>{if(o.isMesh&&o.name==='ground')put(o.geometry,o.matrixWorld,black).frustumCulled=true});
  for(const q of REC){const mt=mat(q.e.id,q.cut,q.sg);ms.push(mt);for(const t of q.p.parts){if(t.ol)continue;const m=q.m.clone();if(t.node>=0)m.multiply(q.n[t.node]);put(t.geo,m,mt)}}
  const R=V.renderer,rt=new T.WebGLRenderTarget(w,h,{colorSpace:T.NoColorSpace}),old=R.getRenderTarget(),sh=R.shadowMap.enabled,dr=window.DRAW,cc=new T.Color(),ca=R.getClearAlpha();R.getClearColor(cc);window.DRAW=true;R.shadowMap.enabled=false;R.setRenderTarget(rt);R.setClearColor(0,1);R.clear();R.render(s,cam);const b=new Uint8Array(w*h*4);R.readRenderTargetPixels(rt,0,0,w,h,b);R.setRenderTarget(old);R.setClearColor(cc,ca);R.shadowMap.enabled=sh;window.DRAW=dr;rt.dispose();ms.forEach(m=>m.dispose());
  const a=new Int32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((h-1-y)*w+x)*4;a[y*w+x]=b[i]<<16|b[i+1]<<8|b[i+2]}window.TR={w,h,a,l:c.left,t:c.top};return REC.length};
 let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
 // points at least m pixels inside a shape, k for each object; tiny ones (no such point) give their middle pixel with tiny: true
 window.points=(k,m=2,gnd=0)=>{const {w,h,a,l,t}=TR,by=new Map(),any=new Map(),out=[],free=[];for(let y=m+1;y<h-m-1;y++)for(let x=m+1;x<w-m-1;x++){const id=a[y*w+x];if(!id){if(gnd&&rnd()<.0004)free.push([x,y]);continue}if(!any.has(id))any.set(id,[]);any.get(id).push([x,y]);let in_=true;for(let j=-m;j<=m&&in_;j++)for(let i=-m;i<=m;i++)if(a[(y+j)*w+x+i]!==id){in_=false;break}if(in_){if(!by.has(id))by.set(id,[]);by.get(id).push([x,y])}}
  const on=(x,y)=>{const e=document.elementFromPoint(l+x+.5,t+y+.5);return e===I.dom||e===I.overlay},add=(id,q,z)=>{if(on(...q))out.push({id,x:l+q[0]+.5,y:t+q[1]+.5,g:z})};
  const name=id=>{const e=S.get(id),d=e.def;return (e.upgrade?'upgrade ':e.built<1?'site ':'')+(d.kind==='building'?'building':d.air?'air':e.layer==='sub'?'submerged':d.sea||d.domain==='sea'?'sea':d.domain)};
  for(const [id,L] of any){const q=by.get(id);if(q)for(let i=0;i<k;i++)add(id,q[rnd()*q.length|0],name(id));else if(L.length>2)add(id,L[L.length>>1],'tiny ones')}
  for(const [x,y] of free.slice(0,400)){let c=true;for(let j=-26;j<=26&&c;j+=2)for(let i=-26;i<=26;i+=2)if(a[Math.max(0,Math.min(h-1,y+j))*w+Math.max(0,Math.min(w-1,x+i))]){c=false;break}if(c&&out.filter(q=>q.g==='ground').length<gnd)add(0,[x,y],'ground')}return out};
 window.RST=()=>{V.selected=new Set(window.KEEP||[]);I.lastClick={t:0,id:0};LOG.length=0;I.hint.css=''};
 window.free=(t,id,x,z,R)=>{const d=S.get(cmd().id)&&0;const q=S.findSpot(t,id,x,z,R||160);return q}}"""
stat={}; miss=[]
def note(sc,g_,good,info):
    for k in ((sc,g_),('all',g_),(sc,'all'),('all','all')) if g_!='tiny ones' else ((sc,g_),('all',g_)):
        s=stat.setdefault(k,[0,0]); s[0]+=good; s[1]+=1
    if not good: miss.append((sc,g_,info))
with game(out,(1280,720)) as g:
    g.p.add_init_script(GATE); g.open(); ev=g.ev; ms=g.p.mouse
    def begin(mp):
        ev(f"A.start({{faction:'a',map:'{mp}',hud:'classic',sandbox:true,autoplay:false,unitCap:900}})"); g.w(900); ev(JS); ev("I0()"); ev("S.checkWin=()=>{};V.setReveal(true);S.detect=()=>2;window.D=null;0")
        ev("import('./play_data.js').then(m=>{window.D=m;return import('./economy.js')}).then(m=>{window.IDS=Object.keys(m.DEFS);return IDS.length})")
    names={}
    def shoot(sc,n,k=2,gnd=4,btn='left',hold=False,pic=True):
        t0=time.time(); ev("freeze()"); ev("truth()"); t1=time.time(); P=ev(f"points({k},2,{gnd})"); random.Random(5).shuffle(P); P=P[:70]; bad=[]; ev('RST()')
        for q in P:
            ms.move(q['x'],q['y'])
            if hold and random.random()<.25: # the button goes down on this picture and up some pictures later
                ms.down(button=btn); ev("thaw()"); g.w(120); ev("freeze()"); ms.move(q['x']+2,q['y']+1); ms.up(button=btn); late=True
            else: ms.click(q['x'],q['y'],button=btn); late=False
            got=ev("(l=>(RST(),l))([...V.selected])") if btn=='left' else ev("(l=>(RST(),l))(LOG.map(c=>c.o?.target??0))"); r=(got[0] if len(got)==1 else -len(got)) if got else 0; good=r==q['id']
            note(sc,q['g'],good,good or f"{n} wanted {ev('(e=>e?e.type+e.f:0)(S.get(%d))'%q['id'])} got {ev('(e=>e?e.type+e.f:0)(S.get(%d))'%r) if r>0 else r} at {q['x']:.0f},{q['y']:.0f}{' late' if late else ''}")
            if not good: bad.append((q,r))
            if late: ev("truth()"); break
        print(f"{n:16} {len(P)-len(bad)} of {len(P)}   picture {t1-t0:.1f} s, clicks {time.time()-t1:.1f} s",flush=True)
        if bad and pic and len(names)<14: # draw the misses on the flat picture
            names[n]=1; ev("window.BAD="+json.dumps([[q['x'],q['y'],q['id'],r] for q,r in bad])); d=ev("(()=>{const {w,h,a,l,t}=TR,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),m=x.createImageData(w,h);for(let i=0;i<w*h;i++){const v=a[i];m.data[i*4]=v?60+v*53%180:18;m.data[i*4+1]=v?60+v*97%180:22;m.data[i*4+2]=v?60+v*151%180:28;m.data[i*4+3]=255}x.putImageData(m,0,0);x.font='11px sans-serif';for(const [X,Y,i,r] of BAD){x.strokeStyle='#f00';x.lineWidth=2;x.strokeRect(X-l-5,Y-t-5,10,10);x.fillStyle='#fff';x.fillText((S.get(i)?.type||'ground')+' > '+(S.get(r)?.type||r),X-l+8,Y-t)}return c.toDataURL('image/png')})()")
            import base64; open(f"{out}/miss_{n}.png",'wb').write(base64.b64decode(d.split(',')[1]))
        ev("thaw()"); g.w(60); return P
    def look(x,z,d,yaw=0,pitch=None): ev(f"(()=>{{A.camera({x},{z},{d});I.cam.dist=I.aim.dist={d};I.cam.yaw=I.aim.yaw={yaw};{f'I.cam.pitch=I.aim.pitch={pitch};' if pitch else ''}}})()"); g.w(240)
    # all types of both sides: what stands on land, then what floats. PUT(f) spawns every fitting type in rows
    PUT="""window.PUT=(f,x0,z0,step,cols)=>{const l=[];for(const t of [0,1])for(const id of IDS){const d=D.getDef(id,S.teams[t].faction);if(!d||!f(d,id))continue;l.push([t,id,d])}l.forEach(([t,id,d],i)=>{const x=x0+(i%cols)*step,z=z0+(i/cols|0)*step;let q={x,z};if(d.kind==='building'){q=S.findSpot(t,id,x,z,260);if(!q)return}const e=S.spawn(t,id,q.x,q.z,1);if(d.kind==='building')S.markBuilding(e,1);e.yaw=d.kind==='building'?e.yaw:i*.7;if(e.pyaw!==undefined)e.pyaw=e.yaw});return l.length};0"""
    def views(sc,sel,dists=(70,170,420,900),n=4):
        L=ev(f"S.list.filter(e=>e.alive&&({sel})(e)).map(e=>[e.x,e.z])"); R=random.Random(3)
        for d in dists:
            for j in range(n if d<500 else 1): x,z=R.choice(L); look(x,z,d,R.choice((0,.8,2.4,-1.3)),R.choice((None,.6,1.2))); shoot(sc,f'{sc}_{d}_{j}')
        look(*L[0],150,0,.95)
    if {'land','size','build','crowd'}&set(ONLY):
        begin('greenvale'); ev(PUT)
        if 'land' in ONLY or 'size' in ONLY: print('land types',ev("PUT((d,id)=>d.kind==='unit'&&d.domain!=='sea'&&d.domain!=='sub'&&!d.seaplane,-200,-120,26,14)"),ev("PUT((d,id)=>d.kind==='building'&&!/water/.test(d.placement)&&d.placement!=='shore'&&d.placement!=='vent',-260,60,34,16)"),flush=True); g.w(600)
        if 'land' in ONLY:
            views('land',"e=>e.def.kind==='unit'",n=5); views('land',"e=>e.def.kind==='building'",n=5)
            # right click with guns in the hand: the order goes to the enemy that is drawn there
            ev("(()=>{const e=S.spawn(0,'rocket_bot',S.w.x0+40,S.w.z0+40,1),m=S.spawn(0,'fighter',S.w.x0+60,S.w.z0+40,1);window.KEEP=[e.id,m.id];window.CMD0=S.cmd;S.cmd=(t,c)=>(LOG.push(c),true);const t=window.points;window.points=(...a)=>t(...a).filter(q=>S.get(q.id)?.team===1&&S.get(q.id).layer!=='sub')})()")
            L=ev("S.list.filter(e=>e.alive&&e.team===1).map(e=>[e.x,e.z])"); R=random.Random(9)
            for d in (80,200,450): x,z=R.choice(L); look(x,z,d,R.choice((0,1.1))); shoot('order',f'order_{d}',btn='right',gnd=0)
            ev("(delete S.cmd,window.KEEP=null,0)"); ev(JS); ev("window.I=A.input();0")
        if 'size' in ONLY:
            c=ev("(e=>[e.x,e.z])(S.list.filter(e=>e.def.kind==='building'&&e.team===1)[8])")
            for w,h in ((1000,600),(1700,950),(853,480)): g.p.set_viewport_size({'width':w,'height':h}); g.w(300); look(*c,190,.5); shoot('size',f'size_{w}')
            g.p.set_viewport_size({'width':1280,'height':720}); g.w(200)
        if 'build' in ONLY: # sites and upgrades at every state
            ev("""(()=>{let k=0;for(const id of IDS){const d=D.getDef(id,'a');if(!d||d.kind!=='building'||/water|shore|vent|node/.test(d.placement)||k>15)continue;const q=S.findSpot(0,id,180+(k%5)*50,-200+(k/5|0)*50,200);if(!q)continue;const e=S.spawn(0,id,q.x,q.z,.15+k*.05);S.markBuilding(e,1);k++}
              for(const e of S.list)if(e.team===0&&e.def.kind==='building'&&e.def.upgradeTo&&e.built>=1&&!e.upgrade&&k<30){S.teams[0].tech=4;if(S.startUpgrade(e.id)){e.upgrade.p=.1+(k%5)*.18;k++}}})()"""); g.w(300)
            views('build',"e=>e.built<1||e.upgrade",(80,190,420),4)
        if 'crowd' in ONLY:
            ev("(()=>{const K=['light_tank','assault_bot','main_tank','rocket_bot','fighter','light_gunship','artillery_vehicle','laser_bot','builder_bot'];for(let i=0;i<150;i++)S.spawn(i%7===0?1:0,K[i%9],-40+(i%14)*7.5,-300+(i/14|0)*7.5,1)})()"); g.w(200); views('crowd',"e=>e.z<-220&&e.z>-310&&e.x>-60&&e.x<80",(60,140,320,700),4)
    if 'sea' in ONLY:
        begin('coral_atolls'); ev(PUT)
        ev("""window.WET=(()=>{let b=null,bd=-1;for(let x=S.w.x0+60;x<S.w.x0+S.w.size-60;x+=30)for(let z=S.w.z0+60;z<S.w.z0+S.w.size-60;z+=30){let m=1e9;for(let a=-120;a<=120;a+=40)for(let c=-120;c<=120;c+=40)m=Math.min(m,-S.ground(x+a,z+c));if(m>bd){bd=m;b=[x,z]}}return b})()""")
        print('sea types',ev("PUT((d,id)=>d.kind==='unit'&&(d.domain==='sea'||d.domain==='sub'||d.seaplane),WET[0]-140,WET[1]-120,34,9)"),ev("PUT((d,id)=>d.kind==='building'&&/water|shore/.test(d.placement),WET[0]-100,WET[1]+60,40,7)"),flush=True); g.w(600); views('sea',"e=>e.def.kind==='unit'&&!e.def.commander",n=5); views('sea',"e=>e.def.kind==='building'",(90,220,500),3)
    if 'hill' in ONLY:
        begin('red_mesa'); ev(PUT); ev("""(()=>{const K=['light_tank','assault_bot','main_tank','hover_tank','builder_bot','fighter','laser_bot'],P=[];for(let x=S.w.x0+50;x<S.w.x0+S.w.size-50;x+=12)for(let z=S.w.z0+50;z<S.w.z0+S.w.size-50;z+=12){const h=S.ground(x,z),s=Math.max(Math.abs(S.ground(x+10,z)-h),Math.abs(S.ground(x,z+10)-h));if(h>0&&s>2.5&&s<14)P.push([s,x,z])}for(let i=0;i<150;i++){const p=P[(i*7919)%P.length];S.spawn(i&1,K[i%7],p[1],p[2],1)}})()"""); g.w(500); views('hill',"e=>e.def.kind==='unit'",(60,150,380,800),6)
    if 'move' in ONLY:
        begin('greenvale'); ev("""(()=>{window.MV=[];const K=['light_tank','assault_bot','fighter','hover_tank','light_gunship','scout_vehicle','main_tank','rocket_bot'].filter(k=>D.getDef(k,'a'));for(let i=0;i<48;i++){const e=S.spawn(0,K[i%K.length],-90+(i%8)*22,-40+(i/8|0)*20,1);MV.push(e.id)}window.GO=k=>{for(const [i,id] of MV.entries()){const e=S.get(id);if(e)S.order([id],{type:'move',x:(k&1?-1:1)*(120+i%5*14)+(i%3)*9,z:-60+i*4})}};GO(0)})()""")
        for k in range(9):
            if k%3==2: ev(f"GO({k//3+1})")
            g.w(700); c=ev("(e=>[e.x,e.z])(S.get(MV[%d]))"%(k*5)); look(*c,(75,160,330)[k%3],.4*k); shoot('move',f'move_{k}',hold=True)
    print(json.dumps({'errors':g.errs[:4]}))
json.dump(miss,open(out+'/miss.json','w'),indent=0)
print(f"{'scene':10}{'group':20}{'hit':>6}{'of':>6}")
for (a,b),(n,m) in sorted(stat.items(),key=lambda q:(q[0][0]!='all',q[0])): print(f'{a:10}{b:20}{n:6}{m:6}  {100*n/m:.1f} %')
for q in miss[:40]: print('miss',*q)
s=stat.get(('all','all'),[0,1]); print('CLICK OK' if s[0]==s[1] else f'CLICK: {s[1]-s[0]} misses'); sys.exit(s[0]!=s[1])
