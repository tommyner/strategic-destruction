// builder aircraft: how steadily they spray in every kind of help, and from where
const {S,W,M,make,D}=T,STEP=S.STEP;let bad=0;
for(const who of ['builder_plane','adv_builder_plane'])for(const kind of ['build','site','builder','commander','factory','upgrade','plane','repair','moving builder']){
 const s=make('plated_expanse',4,{f0:'a',f1:'v',mode:'annihilation'});s.checkWin=()=>{};const t=s.teams[0],c=s.get(t.commander),fill=()=>{t.m=t.mMax=1e6;t.e=t.eMax=1e7};
 const lp=s.findSpot(0,'bot_lab_t2',c.x-90,c.z+60,500),lab=s.spawn(0,'bot_lab_t2',lp.x,lp.z,1);s.markBuilding(lab,1);for(let i=0;i<20;i++){fill();s.step()}
 const P=[0,1,2].map(i=>s.spawn(0,who,c.x+20+i*22,c.z-80,1)),p=s.findSpot(0,'tank_factory_t1',c.x+90,c.z+90,400),ids=P.map(e=>e.id),order=(l,o)=>s.cmd(0,{k:'order',ids:l,o});let site=null;
 const b=s.spawn(0,'builder_vehicle',p.x-30,p.z,1);const mk=(l)=>order(l,{type:'build',id:'tank_factory_t1',x:p.x,z:p.z,yaw:0}),asst=q=>order(ids,{type:'assist',target:q});
 if(kind==='build')mk(ids);if(kind==='site'){site=s.spawn(0,'tank_factory_t1',p.x,p.z,.01);s.markBuilding(site,1);asst(site.id)}if(kind==='builder'){mk([b.id]);asst(b.id)}if(kind==='commander'){mk([c.id]);asst(c.id)}
 if(kind==='factory'){s.cmd(0,{k:'make',id:lab.id,unit:'heavy_bot',n:20});asst(lab.id)}if(kind==='upgrade'){s.cmd(0,{k:'upgrade',id:lab.id});asst(lab.id)}if(kind==='plane'){mk([ids[0]]);order(ids.slice(1),{type:'assist',target:ids[0]})}
 if(kind==='repair'){lab.hp=200;order(ids,{type:'repair',target:lab.id})}if(kind==='moving builder'){for(let i=0;i<8;i++)for(let j=0;j<3;j++)s.cmd(0,{k:'order',ids:[b.id],o:{type:'build',id:'solar_tracker',x:p.x+i*14,z:p.z+j*14,yaw:0},queue:i+j>0});asst(b.id)}
 let n=0,on=0,far=0,hi=0,rise=0,flips=0,was=P.map(()=>0),gone=0,work=0;const tn=new Map();
 for(let i=0;i<70/STEP;i++){fill();if(kind==='repair')lab.hp=Math.min(lab.hp,2000);for(const q of s.list)if(q.team===0&&q.built<1&&q!==lab&&kind!=='factory'&&kind!=='moving builder')q.built=Math.min(q.built,.5);if(lab.upgrade)lab.upgrade.p=Math.min(lab.upgrade.p,.5);s.step();s.events=[];if(i<25/STEP)continue;
  P.forEach((e,k)=>{n++;const v=e.nanoOn&&s.get(e.nanoT)?1:0;on+=v;if(v!==was[k])flips++;was[k]=v;if(v){const g=s.get(e.nanoT);far=Math.max(far,Math.hypot(e.x-g.x,e.z-g.z));hi=Math.max(hi,e.y-s.ground(e.x,e.z))}});}
 const r=on/n;const ok=r>(kind==='moving builder'||kind==='factory'?.6:.93);if(!ok)bad++;console.log(ok?'ok  ':'FAIL',who,kind,`spray ${(r*100).toFixed(0)}% of the time, on/off ${flips} times in 45 s, distance up to ${far|0} m, height up to ${hi|0} m, orders ${P.map(e=>e.orders[0]?.type).join()}`)}
console.log(bad?bad+' FAILED':'AIR NANO OK');
