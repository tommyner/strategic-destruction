// what radar and sonar show: every unit type of both sides, moving and still, well inside the reach of a radar tower / sonar station of the other side
const {S,D,W,M}=T; const E=D; let bad=0; const w=W.loadWorld('coral_atolls',M,{size:'standard'}).world;
for (const f of ['a','v']) { const s=new S.Sim(w,[{faction:f==='a'?'v':'a',name:'me',side:1,team:0},{faction:f,name:'foe',side:2,team:1}].map((t,i)=>({...t,start:w.starts[i]})),{mode:'annihilation',seed:3,unitCap:500}); s.teams[0].e=s.teams[0].eMax=1e6; s.checkWin=()=>{};
  let deep=null; for(let r=0;!deep&&r<w.size*.5;r+=15) for(let a=0;a<6.28;a+=.3){ const x=Math.cos(a)*r,z=Math.sin(a)*r; let ok=true; for(let q=0;q<6.28;q+=.5) if(w.height(x+Math.cos(q)*60,z+Math.sin(q)*60)>-9) ok=false; if(ok&&w.starts.every(p=>Math.hypot(p.x-x,p.z-z)>400)){deep={x,z};break;} }
  const land=w.starts[1], miss={};
  for (const id of D.allIds?.()||Object.keys(D.DEFS||T.E?.DEFS||{})) { const d=D.getDef(id,f); if(!d||d.kind!=='unit') continue;
    for (const kind of ['radar','sonar']) { const wet=d.sea||d.domain==='sub'||d.domain==='sea'; if (kind==='sonar'&&!wet&&!d.seaplane) continue; if (kind==='radar'&&d.domain==='sub') continue; const c=wet||d.seaplane?deep:land;
      const e=s.spawn(1,id,c.x,c.z,1); if(!e) continue; const g=s.spawn(0,kind==='radar'?'radar_tower':'sonar_station',c.x+(/stealth_bomber|super_fighter|nuclear_sub/.test(id)?90:150),c.z,1); for (const v of [0,5]) { e.speedNow=v; s.updateVision(); const r=s.detect(0,e); if(!r&&!(kind==='sonar'&&e.layer==='air')){ (miss[`${kind} ${v?'moving':'still'}`]||=[]).push(id+(e.layer?':'+e.layer:'')); bad++; } }
      e.alive=false; g.alive=false; s.list=s.list.filter(o=>o!==e&&o!==g); s.ents.delete(e.id); s.ents.delete(g.id); } }
  console.log(f,JSON.stringify(miss)); }
console.log(bad?'HIDDEN '+bad:'ALL SHOWN');
