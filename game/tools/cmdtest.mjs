// 30,000 broken, foreign and forged commands through sim.cmd(): nothing throws, nothing of the enemy moves, the commander stays.
// Run: node tools/simtest.mjs --script tools/cmdtest.mjs
const {S,make}=T; const s=make('greenvale',3,{mode:'annihilation'}); const J=[NaN,Infinity,-1,null,undefined,'x',{},[],true,0]; let err=new Map(), n=0;
const u=s.spawn(0,'assault_bot',s.w.starts[0].x+30,s.w.starts[0].z), en=s.spawn(1,'assault_bot',s.w.starts[1].x+30,s.w.starts[1].z);
const c=s.teams[0].commander, c1=s.teams[1].commander; const m0=JSON.stringify(s.get(c1).orders);
const kinds=['order','group','ground','patrol','launch','make','unmake','upgrade','power','stay','destroy','dismantle','unplan','__proto__','constructor'];
const types=['stop','move','fight','patrol','attack','guard','assist','repair','reclaim','dock','land','build','ground','launch','__proto__'];
const pick=a=>a[Math.floor(Math.random()*a.length)];
for(let i=0;i<30000;i++){ const v=()=>pick([...J,c,c1,u.id,en.id,50,-200,'commander_t1','silo','nuke_silo']); const cmd={k:pick(kinds),ids:pick([[c],[u.id],[c1],[en.id,c],[v(),v()],v()]),id:v(),x:v(),z:v(),queue:v(),on:v(),n:v(),unit:v(),first:v(),only:v(),type:pick(types),pts:pick([v(),[v()],[{x:v(),z:v()},{x:v(),z:v()}]]),o:pick([v(),{type:pick(types),target:v(),fid:v(),id:v(),x:v(),z:v(),yaw:v(),py:v(),force:v(),pts:v(),gx:v(),spot:v(),eid:v(),saved:v()}])};
 try{ s.cmd(pick([0,0,0,0,2,-1,'0',null]),cmd); if(i%40===0){s.step(.05); n++; if(!s.get(c)) throw Error('commander gone');} }catch(e){ const k=e.stack.split('\n').slice(0,3).join('|'); err.set(k,(err.get(k)||0)+1);} s.events=[]; }
for(const e of s.list) for(const f of ['x','y','z','hp']) if(!Number.isFinite(e[f])) err.set('NaN '+e.type+f,1);
console.log('steps',n,'taken',s.cmds.length,'enemy orders',s.get(c1)?.orders.length,en.alive&&en.orders.length,'team1 cmds',s.cmds.filter(q=>q.team===1).length); for(const [k,v] of err) console.log(v,k);
if (err.size || s.cmds.some(q => q.team !== 0) || s.get(c1)?.orders.length || (en.alive && en.orders.length)) { console.log('COMMAND CHECKS FAILED'); process.exitCode = 1; } else console.log('command checks passed');
