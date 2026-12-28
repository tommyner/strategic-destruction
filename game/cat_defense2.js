// Round 3 defences and sensors (defence agent). Models: defense2_a.js (Aegis), defense2_v.js (Vex).
// stats: [armour, speed (0 = static, hidden), range, agility]. sc: gallery scale, set where a long barrel or tall mast needs it.
import * as A0 from './defense2_a.js';
import * as NA from './art_def_a.js';
import * as V2 from './defense2_v.js';
import * as VN from './art_def_v.js';
import {aa_turret as vexAA} from './vx_def.js';
import {DEFS} from './economy.js';
import {A as WA, V as WV} from './sea_planes.js';
const A = {...A0, ...NA, air_pad: WA.air_pad};
const V = {...V2, ...VN, aa_turret: vexAA, air_pad: WV.air_pad};
// gallery copies of silos loop their launch sequence: `demo` only matters when something calls userData.anim (the match never does)
const demo = f => () => { const g = f(); g.userData.demo = true; return g; };
const e = (id, cat, tier, label, fp, a, v, o = {}) => {
  const mk = (M, [name, role, stats]) => ({name, role, stats, size: `Footprint ${(DEFS[id]?.footprint || [fp, fp]).join('×')}`, build: o.demo ? demo(M[id]) : M[id]});
  return {id, cat, tier, label, ...(o.sc ? {sc: o.sc} : {}), a: mk(A, a), v: mk(V, v)};
};
const SR = 'Short-range turrets', MR = 'Mid-range defences', LR = 'Long-range guns', AR = 'Area protection', NV = 'Naval defences', SE = 'Sensors', AP = 'Apex weapons';
export const CATALOG = [
  e('gatling_tower', SR, 1, 'Gatling tower', 4,
    ['Sentinel gatling tower', 'Short range. A six-barrel rotary gun on a four-legged watchtower; sees over walls and shreds light units.', [3, 0, 2, 4]],
    ['Wasp twin rotary', 'Short range. Two five-barrel rotary pods on a finned mast; turns very fast.', [2, 0, 2, 5]]),
  e('aa_turret', SR, 1, 'AA gun turret', 4,
    ['Skylark AA gun', 'Air targets only. Cheap twin autocannon in a round parapet; put two or three around whatever bombers would hit first.', [2, 0, 2, 5]],
    ['Nettle AA fan', 'Air targets only. Cheap fan of three light guns; quick to track, best in groups.', [2, 0, 2, 5]]),
  e('wall_segment', SR, 1, 'Wall segment', 4,
    ['Rampart wall', 'Armoured concrete wall. Every side joins the next segment, in lines and corners.', [5, 0, 0, 0]],
    ['Ridgeback barrier', 'Angled armour barrier with a deflecting ridge. Every side joins the next segment, in lines and corners.', [4, 0, 0, 0]]),
  e('laser_turret', MR, 2, 'Laser turret', 6,
    ['Prism laser turret', 'Mid range. An instant beam that never misses fast targets; needs steady power.', [3, 0, 3, 4]],
    ['Glint beam turret', 'Mid range. Three prongs focus a crystal beam; quick to track.', [2, 0, 3, 5]]),
  e('rail_artillery', LR, 3, 'Rail artillery', 12,
    ['Longbow rail gun', 'Very long range. Flat, very fast shots that punch through heavy armour.', [4, 0, 5, 1]],
    ['Harpoon tri-rail', 'Very long range. Three rails around a glowing core; faster turn, slightly shorter reach.', [3, 0, 5, 2]], {sc: .45}),
  e('rapid_howitzer', LR, 3, 'Rapid howitzer', 12,
    ['Drumroll howitzer', 'Long range. Six rotating heavy barrels drop shells without a pause.', [4, 0, 4, 1]],
    ['Cascade howitzer', 'Long range. Six tubes fire one after another in a rolling barrage.', [3, 0, 4, 2]]),
  e('continental_cannon', AP, 4, 'Continental cannon', 20,
    ['Horizonbreaker', 'Crosses the whole map. A giant gun with recoil cradle and its own shell crane. Very slow, very expensive.', [5, 0, 5, 1]],
    ['Farstrike accelerator', 'Crosses the whole map. An open accelerator with seven ring magnets hurls glowing shells.', [4, 0, 5, 1]], {sc: .22}),
  e('apex_turret', AP, 4, 'Apex turret', 16,
    ['Colossus bastion', 'A raised, buttressed keep carries a triple heavy cannon and anti-air missile pods. Holds a front alone.', [5, 0, 4, 2]],
    ['Tyrant spire', 'A plasma lance flanked by two rail guns; the orbs on its shoulders shoot down aircraft.', [4, 0, 4, 3]]),
  e('doomsday_silo', AP, 4, 'Doomsday silo', 24,
    ['Last Dawn silo', 'The ultimate weapon. Sliding blast doors, two gantries and one enormous missile. Takes very long to build.', [5, 0, 5, 0]],
    ['Black Sun silo', 'The ultimate weapon. Six blast petals fold back and three claws release one enormous missile.', [4, 0, 5, 0]], {demo: true}),
  e('shield_generator', AR, 3, 'Shield generator', 8,
    ['Haven shield generator', 'Covers nearby buildings with a dome that absorbs shells, bombs and plasma. Uses a lot of energy.', [3, 0, 3, 0]],
    ['Mirage shield generator', 'A floating crystal projects a protective dome over nearby buildings.', [2, 0, 3, 0]]),
  e('air_pad', AR, 1, 'Air repair pad', 20,
    ['Lee Shore repair pad', 'Four parking places with repair arms. Damaged aircraft land here, on land or at sea.', [3, 0, 1, 0]],
    ['Ember Roost repair pad', 'Four hexagonal perches between two repair thorns. Damaged aircraft land here, on land or at sea.', [2, 0, 1, 0]], {sc: .7}),
  e('anti_missile', AR, 3, 'Anti-missile defence', 10,
    ['Umbrella interceptor battery', 'Shoots down strategic missiles inside its radius. Each interceptor must be built first. A Doomsday missile takes three of these batteries.', [3, 0, 4, 3]],
    ['Swatter interceptor rack', 'Eight interceptors on swept racks stop strategic missiles inside its radius. A Doomsday missile takes three of these batteries.', [2, 0, 4, 4]]),
  e('coastal_gun', NV, 2, 'Coastal gun', 8,
    ['Breakwater twin gun', 'Long range shore battery; reaches further than destroyers and cruisers.', [4, 0, 4, 2]],
    ['Tidefang coastal rail', 'Long range shore gun in a swept shield; fast, accurate shells against ships.', [3, 0, 4, 3]]),
  e('naval_mine_field', NV, 1, 'Naval mine field', 10,
    ['Anchor mine field', 'Six moored mines and a marker buoy. Each mine goes off once under a passing ship or submarine.', [1, 0, 1, 0]],
    ['Barb mine field', 'Six bladed mines that turn slowly in the current. Hard to see without sonar.', [1, 0, 1, 0]]),
  e('sonar_buoy', SE, 1, 'Sonar buoy', 4,
    ['Bobber sonar buoy', 'Cheap, short sonar range. Drop several to watch a coast.', [1, 0, 2, 0]],
    ['Ripple sonar buoy', 'Cheap, short sonar range with a small keel sensor.', [1, 0, 2, 0]]),
  e('advanced_sonar', SE, 2, 'Advanced sonar', 8,
    ['Deepwell sonar platform', 'Long sonar range. Lowers a dipping sensor below the noisy surface water.', [2, 0, 4, 0]],
    ['Trident sonar platform', 'Long sonar range. Three floats carry a keel spike with turning sensor rings.', [2, 0, 4, 0]], {sc: .9}),
  e('radar_jammer', SE, 2, 'Radar jammer', 6,
    ['Hush jamming station', 'Hides nearby friends from enemy radar. Three horns sweep all directions.', [2, 0, 3, 0]],
    ['Static fork jammer', 'Hides nearby friends from enemy radar with a crackling twin fork.', [1, 0, 3, 0]], {sc: 1.15}),
  e('deep_sonar_array', SE, 3, 'Deep sonar array', 12,
    ['Abyssal listening platform', 'Very long sonar range. A sea platform with a transducer column that hears the whole ocean basin.', [4, 0, 5, 0]],
    ['Leviathan ear', 'Very long sonar range. Six deep spines around a glowing keel.', [3, 0, 5, 0]]),
  e('long_range_radar', SE, 3, 'Long-range radar', 12,
    ['Farsight array', 'Very long radar range. A huge tilted panel turns to watch most of the map.', [3, 0, 5, 0]],
    ['Twin crescent radar', 'Very long radar range. Two crescent sails covered in emitter cells.', [2, 0, 5, 0]], {sc: .72}),
  e('orbital_network', SE, 4, 'Orbital network', 20,
    ['Constellation command', 'Radar and sonar over the whole map, plus a regular satellite sweep that shows everything below it.', [4, 0, 5, 0]],
    ['Orrery command', 'Radar and sonar over the whole map, plus a regular satellite sweep from its ring of stealth satellites.', [3, 0, 5, 0]])
];
