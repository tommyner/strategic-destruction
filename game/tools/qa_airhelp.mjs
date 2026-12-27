// idle builder aircraft help nearby work without a break (their spray blinked once every 1.5 s)
const {make}=T;let bad=0;const ok=(c,t)=>{console.log((c?'ok   ':'FAIL ')+t);if(!c)bad++};
for(const id of ['builder_plane','adv_builder_plane','builder_bot'])for(const job of ['site','upgrade','factory','repair']){
 const s=make('greenvale',5,{mode:'annihilation'});s.checkWin=()=>{};s.teams[0].tech=4;s.teams[0].eMax=s.teams[0].mMax=1e7;s.teams[0].e=s.teams[0].m=1e7;const h=s.w.starts[0],r=s.findSpot?null:null;
 let b;for(let i=0;i<200&&!b;i++){const x=h.x+60+(i%14)*8,z=h.z+50+Math.floor(i/14)*8,k=job==='factory'||job==='upgrade'?'bot_lab_t1':'fusion_reactor';if(s.canPlace(0,k,x,z,0).ok)b=s.spawn(0,k,x,z,1)}s.level(b);
 const p=s.spawn(0,id,b.x+(id==='builder_bot'?30:95),b.z+25,1);for(let i=0;i<20*12;i++)s.step(.05);
 if(job==='site'){b.built=.05;b.hp=b.def.hp*.05}else if(job==='upgrade')s.startUpgrade(b.id);else if(job==='repair')b.hp=b.def.hp*.1;else for(let i=0;i<6;i++)b.queue.push('assault_bot');
 let on=0,flips=0,was=false,first=-1,n=0;for(let i=0;i<20*20;i++){s.step(.05);s.events=[];const w=!!p.nanoOn&&(p.nanoT===b.id||b.prod===p.nanoT);if(w&&first<0)first=i/20;if(first>=0&&(b.built<1||b.upgrade||b.prod||b.hp<b.def.hp*.97)){n++;if(w)on++;if(w!==was)flips++}was=w}
 ok(first>=0&&first<9&&flips<=8&&on>n*.85,`${id} ${job}: starts after ${first} s, works ${(on/Math.max(1,n)*100).toFixed(0)}% of the time, ${flips} changes`)}
console.log(bad?bad+' failed':'all ok');
