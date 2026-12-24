"""TESTER: visual tour inside a real match. SRC=... python3 tools/qa_show.py outdir faction(a|v) map"""
import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]);from qa_lib import *
out,fac,mp=sys.argv[1],sys.argv[2],sys.argv[3]
with game(out,(1200,720)) as g:
    g.p.set_default_timeout(120000);g.open();g.p.evaluate("document.querySelector('[data-c=reveal]').click()");g.start(faction=fac,map=mp);g.ev("S.checkWin=()=>{};rich();0")
    g.ev("document.querySelector('.pl-side').style.display='none'")
    # flat land patch and open water patch
    P=g.ev("""(()=>{const w=S.w,f=(test,R)=>{let b=null,bs=1e9;for(let i=6;i<58;i++)for(let j=6;j<58;j++){const x=w.x0+i/64*w.size,z=w.z0+j/64*w.size;let lo=1e9,hi=-1e9;for(let a=-1;a<=1;a+=.25)for(let c=-1;c<=1;c+=.25){const h=S.ground(x+a*R,z+c*R);lo=Math.min(lo,h);hi=Math.max(hi,h)}const s=test(lo,hi);if(s!=null&&s<bs){bs=s;b={x,z}}}return b};
      return {land:f((l,h)=>l>.3?h-l:null,75),sea:f((l,h)=>h<-2.5?h:null,70)||f((l,h)=>h<-2?h:null,40)}})()""");print('patches',P)
    L=P['land'];W=P['sea']
    def row(ids,c,dist,name,gap,yaw=0.6,z0=0,cols=6,up=1):
        if not c: return
        g.ev(f"(()=>{{window.tmp=[];const ids={json.dumps(ids)};ids.forEach((id,i)=>{{const c={cols},n=Math.min(c,ids.length),x={c['x']}+((i%c)-(n-1)/2)*{gap},z={c['z']}+(Math.floor(i/c)-(Math.ceil(ids.length/c)-1)/2)*{gap}+{z0};const e=S.spawn(0,id,x,z,1);if(!e){{console.warn('no spawn '+id);return}}if(e.def.kind!='building')e.yaw={yaw};else S.level(e);tmp.push(e.id)}});A.camera({c['x']},{c['z']}+{z0},{dist})}})()")
        g.w(3500);g.shot(name);g.ev("(()=>{for(const i of tmp){const e=S.get(i);if(e)S.kill(e,true)}A.select([])})()");g.w(400)
    print('depth',g.ev(f"S.ground({W['x']},{W['z']})"))
    row(['sonar_boat','coastal_sonar','sonar_station'],W,38,'s1',17)
    row(['float_fighter','patrol_seaplane','torpedo_seaplane'],W,95,'fly',20,up=36)
    row(['sonar_vehicle','coastal_sonar','radar_vehicle'],L,28,'s2',11)
    row(['sonar_plane','torpedo_seaplane'],W,85,'s3',22)
    row(['cataclysm_cannon','worldspan_cannon'],L,120,'mega',60)
    print('heights',g.ev("0"))
