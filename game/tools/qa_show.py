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
    row(['bot_lab_t1','tank_factory_t1','airfield_t1','bot_lab_t2','tank_factory_t2','airfield_t2'],L,170,'fac12',46,cols=3)
    row(['bot_lab_t3','tank_factory_t3','airfield_t3','bot_lab_t4','tank_factory_t4','airfield_t4'],L,210,'fac34',56,cols=3)
    row(['builder_bot','assault_bot','rocket_bot','heavy_bot','sniper_bot','adv_builder_bot','builder_vehicle','scout_car','light_tank','aa_vehicle','main_tank','heavy_tank'],L,85,'units1',15)
    row(['artillery_vehicle','rocket_artillery','radar_vehicle','jammer_vehicle','hover_tank','amphibious_tank','adv_builder_vehicle','heavy_hover_tank','heavy_amphibious_tank','super_tank','siege_artillery','titan'],L,120,'units2',24)
    row(['commander_t1','commander_t2','commander_t3','commander_t4','apex_walker','land_dreadnought'],L,120,'giants',34)
    row(['builder_plane','fighter','bomber','light_gunship','radar_plane','strike_fighter','medium_gunship','adv_builder_plane','heavy_bomber','heavy_gunship','stealth_bomber','sky_fortress'],L,190,'air',36)
    row(['mg_turret','cannon_turret','missile_turret','gatling_tower','heavy_cannon_turret','mortar_battery','flak_battery','laser_turret','long_cannon','plasma_artillery','anti_missile','shield_generator'],L,120,'def1',22)
    row(['missile_silo','rail_artillery','rapid_howitzer','continental_cannon','apex_turret','doomsday_silo','radar_tower','advanced_radar','radar_jammer','satellite_uplink','long_range_radar','orbital_network'],L,170,'def2',32)
    row(['metal_maker','solar_tracker','wind_turbine','energy_storage','metal_storage','adv_metal_maker','adv_solar','adv_wind_turbine','fusion_reactor','adv_fusion','apex_reactor','adv_energy_storage'],L,130,'eco',26)
    if W:
        row(['builder_boat','patrol_boat','destroyer','cruiser','battleship','carrier','flagship'],W,190,'ships',48,cols=4)
        row(['harbor_t1','sub_yard_t1','naval_platform_t1','harbor_t3','sub_yard_t3','naval_platform_t3'],W,190,'navfac',52,cols=3)
        row(['attack_sub','missile_sub','heavy_sub','apex_sub','builder_sub','sonar_buoy','advanced_sonar','deep_sonar_array','torpedo_launcher','tidal_generator'],W,150,'subs',36,cols=5)
    print('heights',g.ev("0"))
