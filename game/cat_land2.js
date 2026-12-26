// Owned by the land-units agent. Round 3 land roster for both factions (models in land2_a.js and land2_v.js).
// stats: [armour, speed, range, agility] 0-5
import * as A0 from './land2_a.js';
import * as V0 from './land2_v.js';
import * as A5 from './land5_a.js';
import * as V5 from './land5_v.js';
import {A as NA, V as VN} from './art_land.js';
import {wrap} from './land5_tags.js';
const A = {...A0, ...A5, ...NA}, V = {...V0, ...V5, ...VN}; // the newest design wins
const E = (id, cat, tier, label, a, v) => ({id, cat, tier, label, a: wrap(id, {...a, build: A[id]}, 'a'), v: wrap(id, {...v, build: V[id]}, 'v')});
export const CATALOG = [
  E('commander_t4', 'Commander', 4, 'Commander Mk IV',
    {name: 'Warden Eternal', role: 'Apex upgrade: four legs, triple Lance, great tower shield, twin siege guns, two gun houses and missile banks.', stats: [5, 2, 5, 2], size: '≈ 20 m tall'},
    {name: 'Harrow Umbra', role: 'Apex upgrade: great rail lance, power gauntlet, two laser turrets on the shoulders, twin beam cannons and missile racks.', stats: [4, 4, 5, 4], size: '≈ 20 m tall'}),
  E('adv_builder_bot', 'Robots', 2, 'Advanced construction robot',
    {name: 'Artificer engineer', role: 'Walking engineer with nano arm, crane and welding torch. Builds Tier 2 to 4.', stats: [3, 2, 1, 2]},
    {name: 'Silkmaster engineer', role: 'Six-legged engineer with a tail-mounted nano arm. Climbs steep slopes, builds Tier 2 to 4.', stats: [2, 4, 1, 4]}),
  E('adv_builder_vehicle', 'Light vehicles', 2, 'Advanced construction vehicle',
    {name: 'Groundbreaker engineer', role: 'Tracked heavy crane with dozer blade and a second nano arm. Builds Tier 2 to 4.', stats: [4, 2, 1, 1]},
    {name: 'Heddle engineer', role: 'Hovering engineer with twin nano arms, works on land and water. Builds Tier 2 to 4.', stats: [2, 4, 1, 3]}),
  E('radar_vehicle', 'Light vehicles', 2, 'Mobile radar',
    {name: 'Longwatch radar truck', role: 'Six-wheeled truck with a turning radar reflector. Extends radar cover with your army.', stats: [2, 3, 0, 2]},
    {name: 'Lidless radar skimmer', role: 'Hovering skimmer with an open lattice antenna between two horns, keeps up with raiding parties.', stats: [1, 4, 0, 4]}),
  E('jammer_vehicle', 'Light vehicles', 2, 'Mobile radar jammer',
    {name: 'Hush jammer carrier', role: 'Tracked field coil that hides nearby friends from enemy radar.', stats: [3, 2, 0, 1]},
    {name: 'Murmur jammer skimmer', role: 'Hovering twin-prong emitter that hides nearby friends from enemy radar.', stats: [1, 4, 0, 4]}),
  E('hover_tank', 'Tanks', 2, 'Hover tank',
    {name: 'Breaker air-cushion tank', role: 'Air-cushion tank with a full-size gun. Crosses land and water.', stats: [3, 3, 3, 3]},
    {name: 'Rayfin hover tank', role: 'Flat ray-shaped skimmer with a ringed plasma gun. Crosses land and water.', stats: [2, 5, 3, 5]}),
  E('heavy_hover_tank', 'Tanks', 3, 'Heavy hover tank',
    {name: 'Squallbreaker assault hovercraft', role: 'Four lift fans, twin heavy guns, missile boxes and an AA mount.', stats: [5, 2, 4, 2], size: '≈ 13 m long'},
    {name: 'Trifid siege skimmer', role: 'Three-hulled skimmer with twin plasma cannons, side rails and missiles.', stats: [3, 4, 4, 4], size: '≈ 13 m long'}),
  E('amphibious_tank', 'Tanks', 2, 'Submarine tank',
    {name: 'Bathys submarine tank', role: 'Sealed tank that drives along the sea floor. Snorkel, two torpedo tubes and a gun.', stats: [4, 2, 3, 1]},
    {name: 'Stonefish submarine tank', role: 'Sealed hull on four track pods. Torpedo tubes, rail gun and a snorkel sail.', stats: [2, 4, 3, 3]}),
  E('heavy_amphibious_tank', 'Tanks', 3, 'Heavy submarine tank',
    {name: 'Abyssal submarine tank', role: 'Twin pressure hulls: two guns, four torpedo tubes, a machine-gun mount and a conning fin.', stats: [5, 1, 4, 1], size: '≈ 15 m long'},
    {name: 'Lanternjaw submarine tank', role: 'Six track pods, twin rails, four torpedo tubes in the bow and two tail sails.', stats: [4, 3, 4, 3], size: '≈ 16 m long'}),
  E('apex_walker', 'Robots', 4, 'Apex walker',
    {name: 'Palatine apex walker', role: 'Colossal gun platform on two legs: six main guns, rotary arms, chin beam, missiles and AA.', stats: [5, 1, 5, 1], size: '≈ 27 m tall'},
    {name: 'Empyrean apex walker', role: 'Colossal four-legged walker: chest beam, two twin plasma lances, shoulder rails and missiles.', stats: [5, 2, 5, 2], size: '≈ 27 m tall'}),
  E('land_dreadnought', 'Tanks', 4, 'Land dreadnought',
    {name: 'Bastille land dreadnought', role: 'Rolling fortress: three triple turrets, four side batteries, missile cells and AA.', stats: [5, 1, 5, 1], size: '≈ 36 m long'},
    {name: 'Oblivion hover dreadnought', role: 'Hovering warship: one giant spinal rail gun, six smaller turrets and missile quivers.', stats: [5, 2, 5, 2], size: '≈ 36 m long'})
];
