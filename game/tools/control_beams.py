"""Every builder type of both factions: the beam starts at the emitter, reaches the work, and stops with it. Also power, upgrade and assist pictures. Usage: python3 tools/control_beams.py outdir"""
import sys,json
sys.path.insert(0,__file__.rsplit('/',1)[0])
from qa_lib import game
out=sys.argv[1]
T="""async f=>{const L=[],fr=n=>new Promise(r=>{const k=()=>n--?requestAnimationFrame(k):r();k()}),R=V.renderer,rr=R.render;R.render=()=>{};const c=cmd(),B=['commander_t1','commander_t2','commander_t3','commander_t4','builder_bot','adv_builder_bot','builder_vehicle','adv_builder_vehicle','builder_plane','adv_builder_plane','builder_boat','builder_sub'];const feed=()=>{S.teams[0].m=5e5;S.teams[0].e=5e6};
 A.camera(c.x,c.z,120);const x0=c.x,z0=c.z+50;S.teams[0].faction=f;
 for(const t of B){feed();const e=S.spawn(0,t,x0,z0,1);e.def={...e.def,speed:0};const sea=e.def.sea;const cases={};
  const chk=async(name,prep,stop)=>{const o=prep();let st=null,on=false;for(let i=0;i<60&&!on;i++){feed();await fr(1);on=!!(V.rs.get(e.id)?.nano&&e.nanoOn);}if(on){const p=V.marker(e,'nano'),d=Math.hypot(p.x-e.x,p.z-e.z);st=[+d.toFixed(1),+(p.y-e.y).toFixed(1),+(V.bank.proto(e.type,e.f).h).toFixed(1),!!V.bank.proto(e.type,e.f).nano];}
   const h=V.rs.get(e.id)?.nano;stop(o);let n=0;while(n<30&&(V.rs.get(e.id)?.nano||e.alive&&e.nanoOn)){await fr(1);n++}const off=!V.rs.get(e.id)?.nano&&(!h||h.dead);if(!on||!off||n>8)L.push([f,t,name,'on',on,'off',off,'frames',n]);if(name=='build')cases.st=st;S.order([e.id],{type:'stop'});};
  const site=()=>{const q=S.spawn(0,'fusion_reactor',x0+16,z0,0);S.order([e.id],{type:'repair',target:q.id});return q},rm=q=>S.kill(q,true);
  await chk('build',site,rm);await chk('stop order',site,()=>S.order([e.id],{type:'stop'})||S.list.filter(q=>q.type=='fusion_reactor'&&q.built<1).forEach(rm));
  await chk('reclaim',()=>{const q=S.addFeature({kind:'wreck',x:x0+12,z:z0,m:9e4,e:0,r:4,src:'light_tank',f:'a',size:6});S.order([e.id],{type:'reclaim',fid:q.id});return q},q=>S.features.delete(q.id));
  await chk('repair',()=>{const q=S.spawn(0,'fusion_reactor',x0+16,z0,1);q.hp=9;S.order([e.id],{type:'repair',target:q.id});return q},rm);
  await chk('upgrade',()=>{const q=S.spawn(0,'bot_lab_t1',x0+18,z0,1);q.upgrade={to:'bot_lab_t2',p:0,fit:1,ox:0,oz:0};S.order([e.id],{type:'assist',target:q.id});return q},rm);
  await chk('production',()=>{const q=S.spawn(0,'bot_lab_t1',x0+18,z0,1);q.queue=['heavy_bot','heavy_bot'];q.def={...q.def,produces:['heavy_bot']};S.order([e.id],{type:'assist',target:q.id});return q},rm);
  await chk('killed',site,q=>{S.kill(e,true);rm(q)});L.push([f,t,'emitter side/height/model height/own marker',JSON.stringify(cases.st)]);if(e.alive)S.kill(e,true);await fr(2);}
 R.render=rr;return L}"""
with game(out,(1280,720)) as g:
    g.open();g.p.set_default_timeout(120000);g.start(faction='a',map='greenvale');g.ev('rich()')
    for f in ('a','v'):
        for l in g.p.evaluate(T,f): print(l)
    g.ev("""()=>{S.teams[0].faction='a';const c=cmd(),mk=(t,x,z,b=1)=>S.spawn(0,t,c.x+x,c.z+z,b);S.teams[0].m=5e5;S.teams[0].e=5e6;window.M={};M.site=mk('fusion_reactor',30,-20,.3);M.v=mk('builder_vehicle',50,0);M.b=mk('builder_bot',12,-8);M.p=mk('builder_plane',34,10);S.order([c.id],{type:'repair',target:M.site.id});S.order([M.v.id,M.b.id,M.p.id],{type:'assist',target:c.id});
      M.lab=mk('tank_factory_t1',-45,-20);S.startUpgrade(M.lab.id);M.lab.upgrade.p=.45;M.on=mk('radar_tower',-10,25);M.off=mk('radar_tower',4,30);M.s1=mk('solar_tracker',20,30);M.s2=mk('solar_tracker',32,30);S.setPower([M.off.id,M.s2.id],false);M.t=mk('light_tank',-25,20);M.t.hp*=.5;A.camera(c.x,c.z,110);A.select([M.v.id,M.b.id,M.p.id])}""")
    g.w(6000);g.shot('near');g.ev("A.camera(null,null,230)");g.w(3000);g.shot('far');g.ev("A.select([M.on.id,M.off.id,M.s1.id])");g.key('o',900);print('mixed off',g.ev("[M.on,M.off,M.s1].map(e=>!!e.off)"));g.key('o',900);print('mixed on',g.ev("[M.on,M.off,M.s1].map(e=>!!e.off)"))
    g.ev("A.select([M.b.id])");g.key('v',400);print('assist mode',g.ev("A.input().mode"));g.key('Escape')
    q=g.at(*g.ev("[M.lab.x,M.lab.z]"));g.p.mouse.move(*q);g.w(300);g.p.mouse.click(q[0],q[1],button='right');g.w(400);print('right click',g.ev("JSON.stringify(M.b.orders[0])"),g.ev("M.lab.id"))
    g.ev("M.lab.upgrade.p=.9995");g.w(700);g.shot('finish')
