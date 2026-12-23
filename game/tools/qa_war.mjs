// Firing range: every armed unit and building of both sides against every kind of target its weapons allow.
// Run: node tools/simtest.mjs --script tools/qa_combat.mjs    env: ONLY=id,id  V=1 (all lines)  PART=range|air|rules
const {S, D, E} = T, STEP = S.STEP, env = process.env, only = env.ONLY?.split(','), part = env.PART || 'range,air,rules';
let bad = 0, n = 0; const groups = new Map(), fail = (k, m) => { bad++; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }, ok = (c, m) => { n++; if (!c) fail('rule', m); else if (env.V) console.log('ok  ', m); };
const mk = (height, o = {}) => {
  T.seedRandom(o.seed || 5); const size = o.size || 1600, s = new S.Sim({size, x0: -size / 2, z0: -size / 2, height, metalAt: () => 0, metalKind: 'nodes', nodes: [], vents: [], starts: [{x: -700, z: -700}, {x: 700, z: 700}], wind: {dir: 0, strength: .5}, trees: [], hasWater: true}, [{faction: o.f || 'a', name: 'A'}, {faction: o.g || 'v', name: 'B'}], {mode: 'annihilation'});
  for (const e of s.list) s.kill(e, true); s.list = []; s.events = []; s.checkWin = () => {}; if (o.see !== false) s.detect = () => 2;
  const ec = s.economy.bind(s); s.economy = dt => { for (const t of s.teams) { t.m = 1e6; t.e = 1e7; } ec(dt); for (const t of s.teams) { t.m = 1e6; t.e = 1e7; t.eSat = 1; } }; return s;
};
const run = (s, sec, fn) => { for (let i = 0, k = Math.round(sec / STEP); i < k; i++) { s.step(STEP); fn?.(s); for (const ev of s.events) (s.log ||= []).push(ev); s.events = []; } };
const flat = () => 8, up = x => 60 + x * .2, down = x => 60 - x * .2, sea = () => -30, shore = b => x => x < b - 6 ? 5 : x > b + 6 ? -30 : 5 - (x - b + 6) / 12 * 35, coast = b => x => x < b - 6 ? -30 : x > b + 6 ? 5 : -30 + (x - b + 6) / 12 * 35;
// two bases, equal income, the same random unit mix for both, waves until one core falls. No AI: measures units + perks only
const val=d=>d.cost.m+d.cost.e/60,TB=Date.now();
const MIX={land:[[['light_tank',5],['assault_bot',5],['laser_buggy',2],['aa_vehicle',2],['light_gunship',1],['bomber',1],['fighter',1]],[['main_tank',5],['heavy_tank',4],['heavy_bot',3],['laser_bot',2],['artillery_vehicle',2],['rocket_artillery',1],['aa_vehicle',3],['medium_gunship',1],['sniper_bot',1]],[['super_tank',3],['heavy_tank',4],['main_tank',3],['beam_tank',1],['siege_artillery',1],['aa_vehicle',3],['heavy_gunship',1],['heavy_bomber',1],['titan',1]]],
 sea:[[['patrol_boat',6],['aa_boat',2],['attack_sub',2],['bomber',1]],[['destroyer',5],['cruiser',3],['laser_boat',2],['patrol_boat',2],['aa_boat',2],['attack_sub',2],['missile_sub',1],['torpedo_seaplane',1]],[['battleship',2],['cruiser',4],['destroyer',4],['heavy_sub',1],['aa_boat',2],['laser_boat',1]]]};
const kind=env.KIND||'land',from=+(env.FROM||1),N=+(env.N||6);const res={a:0,v:0,draw:0},times=[],TY={},lost={a:0,v:0};
for(let sd=from;sd<from+N&&Date.now()-TB<75000;sd++)for(const f of ['a','v']){
 const fs=[f,f==='a'?'v':'a'],s=mk(kind==='sea'?sea:flat,{f:fs[0],g:fs[1],size:1600,seed:sd});let r=sd*7919;const rnd=()=>{r=(r*1103515245+12345)&0x7fffffff;return r/0x7fffffff;};
 const ki=s.kill.bind(s);s.kill=(e,...a)=>{if(e.alive&&e.def.kind==='unit'&&s.t>1){lost[fs[e.team]]+=val(e.def);const k=e.type,q=TY[k]??={a:0,v:0,ka:0,kv:0};q[fs[e.team]]+=val(e.def);const by=s.get(e.retal);if(by&&by.team!==e.team){const z=TY[by.type]??={a:0,v:0,ka:0,kv:0};z['k'+fs[by.team]]+=val(e.def);}}ki(e,...a)};const core=[0,1].map(t=>{const x=t?600:-600;const c=s.spawn(t,'metal_storage',x,0,1);c.def={...c.def,hp:25000};c.hp=25000;if(kind==='land')for(const z of [-60,0,60])s.spawn(t,'cannon_turret',x+(t?-60:60),z,1);for(const z of [-40,40]){s.spawn(t,'missile_turret',x,z,1);}return c;});
 const bank=[0,0],q=[[],[]],inc=[0,0];let W=null,wv=0;const share=[[],[]];
 for(let k=0;k<+(env.MAXW||26);k++){const tier=k<8?0:k<16?1:2,pool=MIX[kind][tier],sum=pool.reduce((a,b)=>a+b[1],0);const seq=[];for(let i=0;i<60;i++){let z=rnd()*sum;for(const [id,w] of pool)if((z-=w)<0){seq.push(id);break;}}
  for(const t of [0,1]){const F=fs[t],base=(env.BASE||"400,1000,3200").split(",").map(Number)[tier];bank[t]+=base*(F==='a'?1+.12*Math.min(1,k/12):1);let i=0,l=[];while(i<60){const d=D.getDef(seq[i],F);if(val(d)>bank[t]){if(bank[t]<300||i>20)break;i++;continue;}bank[t]-=val(d);l.push(seq[i++]);}
   const c=Math.ceil(Math.sqrt(l.length*2));l.forEach((id,i)=>{const x=t?540:-540;const e=s.spawn(t,id,x-(t?-1:1)*Math.floor(i/c)*22,((i%c)-(c-1)/2)*24,1);e.yaw=t?-Math.PI/2:Math.PI/2;share[t].push(e.id);});
   const go=s.list.filter(e=>e.alive&&e.team===t&&e.def.kind==='unit');s.orderGroup(go.map(e=>e.id),'fight',t?-580:580,0);}
  run(s,40,()=>{for(const ev of s.events)if(ev.k==='gain')bank[ev.team]+=ev.m;});s.log=[];
  if(!core[0].alive||!core[1].alive){W=core[0].alive?0:core[1].alive?1:null;wv=k;break;}
  if(env.VV)console.log("w",k,((Date.now()-TB)/1000).toFixed(0)+"s",s.list.length,core.map(c=>c.hp|0).join());if(Date.now()-TB>84000){W=-1;break;}}
 if(W===-1)break;if(W==null){const v=[0,1].map(t=>s.list.filter(e=>e.alive&&e.team===t).reduce((a,e)=>a+val(e.def),0));if(Math.max(...v)>1.5*Math.min(...v))W=v[0]>v[1]?0:1;}
 res[W==null?'draw':fs[W]]++;times.push((wv*40/60).toFixed(0));}
console.log(kind,'seed',from,JSON.stringify(res),'lost a/v',(lost.a/lost.v).toFixed(2),'min',times.join(','));

for(const [k,q] of Object.entries(TY))console.log('TY',k,Object.values(q).map(Math.round).join(' '));
