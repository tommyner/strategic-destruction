// long guns while the team's building work eats all energy. IN = income/s, DEM = demand/s
const {S,D,E}=T;
const flat=()=>8;const IN=+(process.env.IN||1200),DEM=+(process.env.DEM||2400);
for(const id of (process.env.IDS||'long_cannon,lone_howitzer,rapid_howitzer,rail_artillery,plasma_artillery,farreach_cannon,continental_cannon,highspan_cannon,worldspan_cannon,march_artillery').split(',')){
 T.seedRandom(5);const d=D.getDef(id,'a'),w=d.weapons[0],size=w.range*2+900;const s=new S.Sim({size,x0:-size/2,z0:-size/2,height:flat,metalAt:()=>0,metalKind:'nodes',nodes:[],vents:[],starts:[{x:-700,z:-700},{x:700,z:700}],wind:{dir:0,strength:.5},trees:[],hasWater:false},[{faction:'a',name:'A'},{faction:'v',name:'B'}],{mode:'annihilation'});
 for(const e of s.list)s.kill(e,true);s.list=[];s.checkWin=()=>{};s.detect=()=>2;
 const g=s.spawn(0,id,0,0,1),t=s.spawn(1,'metal_storage',w.range*.7,0,1);t.def={...t.def,hp:1e9};t.hp=1e9;
 const gen=s.spawn(0,'solar_tracker',-120,0,1);gen.def={...gen.def,solar:false,income:{m:500,e:IN},storage:{m:1e5,e:0}};
 const b=s.spawn(0,'builder_bot',-150,60,1);const j=s.spawn(0,'fusion_reactor',-200,120,.01);const bt=j.def.buildTime;j.def={...j.def,cost:{m:1,e:DEM*1000},buildTime:1000*b.def.buildPower,hp:1e6};if(DEM){s.economy=(ec=>dt=>{b.work=j.id;b.orders=[];return ec(dt)})(s.economy.bind(s));}
 let n=0,e0=0;const fr=s.fire.bind(s);s.fire=(...a)=>{n++;fr(...a)};s.teams[0].e=0;const sec=240;let up=0;for(let k=0;k<sec*20;k++){s.step(.05);s.events=[];up=Math.max(up,s.teams[0].e);}
 console.log(id.padEnd(20),'eps',w.energyPerShot,'reload',w.reload,'shots',n,'of',Math.floor(sec/w.reload),'eMax',s.teams[0].eMax,'eSat',s.teams[0].eSat.toFixed(2),'built+',(j.built-.01).toFixed(3),'peak e',up.toFixed(0));}
