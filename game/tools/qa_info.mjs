// INFO: every description against the data: no empty or wrong text, all targets, numbers in sentences. node tools/qa_info.mjs
import {setEconomy,getDef} from '../play_data.js';import {infoOf} from '../ui_info.js';const E=await import('../economy.js');setEconomy(E);let n=0,bad=[];
for(const id of Object.keys(E.DEFS))for(const f of ['a','v']){const d=getDef(id,f);if(!d)continue;n++;const i=infoOf(id,f),k=id+'|'+f,B=m=>bad.push(k+': '+m),t=[i.what,i.good,i.bad,i.hits,...i.use,...i.rows.flat()].join(' | ');
if(!i.what||i.what.length<12)B('no text');if(/undefined|NaN|null|\[object|Infinity/.test(t))B('junk '+t);if(!/[.!]$/.test(i.what))B('no full stop: '+i.what);if(i.what.split(/[.!] /).length>5)B('long');
const W=d.weapons.filter(w=>!w.strategic&&!w.interceptor&&w.trigger!=='proximity');for(const [q,w] of [['ground','ground'],['sea','ships'],['air','aircraft'],['sub','submarines']])if(W.length&&W.some(x=>x[q])!==i.hits.split(', ').includes(w))B('hits '+w);
if(W.length&&(!i.good||!i.bad||!i.rows.some(r=>/Range/.test(r[0]))||!i.rows.some(r=>/Damage/.test(r[0]))))B('gun facts missing');if(i.good.includes('aircraft')&&i.bad.split(', ').includes('aircraft'))B('contradiction');
const R=(re,v)=>{const m=re.exec(i.what);if(m&&Math.abs(+m[1]-v)>.51)B(`says ${m[1]}, data ${v}`)};
R(/within (\d+) m/,d.jam);R(/(\d+) m circle/,d.sweep&&d.sweep.radius);R(/map every (\d+) s/,d.sweep?.period);if(/once a minute/.test(i.what)&&d.sweep.period!==60)B('period '+d.sweep.period);R(/collapses for (\d+) s/,d.shield?.down);R(/Turns (\d+) energy/,d.upkeep.e);R(/into (\d+) metal/,d.income.m);R(/still for (\d+) s/,d.unfold);
if(/[Rr]adar/.test(i.what)&&/^(radar|adv.*radar|long_range|sat|orb)/.test(id)&&!d.radar&&!d.jam)B('no radar');for(const u of i.use){const m=/upgrade to tier (\d)/.exec(u);if(m&&+m[1]!==d.tier+1)B('upgrade')}}
console.log(n+' texts checked, '+bad.length+' faults');bad.forEach(b=>console.log(' ',b));
