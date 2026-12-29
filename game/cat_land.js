// Owned by the land-units agent. Land roster for both factions (models in land_a.js and land_v.js).
// stats: [armour, speed, range, agility] 0-5
import * as A0 from './land_a.js';
import * as V0 from './land_v.js';
import * as A5 from './land5_a.js';
import * as V5 from './land5_v.js';
import {A as NA, V as VN} from './art_land.js';
import {A as FA, V as FV} from './art_flak.js';
import {wrap} from './land5_tags.js';
const A = {...A0, ...A5, ...NA, ...FA}, V = {...V0, ...V5, ...VN, ...FV}; // the newest design wins
const E = (id, cat, tier, label, a, v) => ({id, cat, tier, label, a: wrap(id, {...a, build: A[id]}, 'a'), v: wrap(id, {...v, build: V[id]}, 'v')});
export const CATALOG = [
  E('commander_t1', 'Commander', 1, 'Commander Mk I',
    {name: 'Warden Commander', role: 'Armoured command walker: Lance arm cannon, forearm buckler and builder claw.', stats: [5, 2, 3, 2], size: '≈ 10 m tall'},
    {name: 'Harrow Commander', role: 'Horned warlord in heavy plate: rail lance and power gauntlet, builds fast.', stats: [3, 4, 4, 4], size: '≈ 10 m tall'}),
  E('commander_t2', 'Commander', 2, 'Commander Mk II',
    {name: 'Warden Vanguard', role: 'Upgrade: great tower shield, broad plating and a shoulder missile pod.', stats: [5, 2, 4, 2], size: '≈ 12 m tall'},
    {name: 'Harrow Ascendant', role: 'Upgrade: longer rail lance, heavier shoulders with double spikes and a plasma pod.', stats: [3, 4, 4, 4], size: '≈ 12 m tall'}),
  E('commander_t3', 'Commander', 3, 'Commander Mk III',
    {name: 'Warden Paragon', role: 'Upgrade: a Lance on each arm, two heavy guns over the shoulders, missile rack and reactor halo.', stats: [5, 2, 5, 2], size: '≈ 15 m tall'},
    {name: 'Harrow Apex', role: 'Upgrade: two beam cannons over the shoulders, a plasma pod on the back and more spikes.', stats: [4, 4, 5, 4], size: '≈ 15 m tall'}),

  E('builder_bot', 'Robots', 1, 'Construction robot',
    {name: 'Mason constructor', role: 'Stooped loader with a folding nozzle arm and a grab.', stats: [2, 2, 1, 2]},
    {name: 'Weaver spider-builder', role: 'Four-legged builder, climbs steep slopes.', stats: [1, 4, 1, 4]}),
  E('assault_bot', 'Robots', 1, 'Assault robot',
    {name: 'Rook trooper', role: 'Wedge-chested walker with a belt-fed twin gun and a riot shield.', stats: [3, 2, 2, 2]},
    {name: 'Skitter strider', role: 'Fast horned raider with a gun on each forearm.', stats: [2, 5, 2, 5]}),
  E('rocket_bot', 'Robots', 1, 'Anti-air robot',
    {name: 'Halberd AA walker', role: 'One wide ten-cell rack across its shoulders and a search bar. Hits aircraft.', stats: [2, 2, 4, 2]},
    {name: 'Quill AA strider', role: 'Two missile racks on armoured shoulders. Hits aircraft.', stats: [1, 4, 3, 4]}),
  E('flak_bot', 'Robots', 1, 'Flak robot',
    {name: 'Drumhead flak robot', role: 'Air targets only. Four short flak barrels burst in the middle of tight groups; short reach, cheap.', stats: [2, 2, 2, 2]},
    {name: 'Bristle flak strider', role: 'Air targets only. A fan of four needle guns over the shoulders; short reach, good against groups.', stats: [1, 4, 2, 4]}),
  E('missile_bot', 'Robots', 2, 'Missile robot',
    {name: 'Lantern missile robot', role: 'Air targets only. Three large missiles on each shoulder and a search panel; long reach.', stats: [3, 2, 4, 2]},
    {name: 'Thornback missile strider', role: 'Air targets only. Six long missiles stand in a fan on its back; long reach.', stats: [2, 3, 4, 3]}),
  E('heavy_bot', 'Robots', 2, 'Heavy assault robot',
    {name: 'Bulwark brawler', role: 'Slab-shouldered brute with two rotary cannons and two rocket mortars on its back.', stats: [5, 1, 2, 1]},
    {name: 'Mauler strider', role: 'Wall of armour with twin shoulder plasma cannons and rocket fists.', stats: [3, 3, 3, 3]}),
  E('sniper_bot', 'Robots', 2, 'Sniper robot',
    {name: 'Sightline marksman', role: 'Lean hooded walker with a rifle longer than itself. Slow shots, huge damage.', stats: [1, 2, 5, 2]},
    {name: 'Heron marksman', role: 'Tall one-eyed walker with a long rail gun, sees over hills.', stats: [1, 3, 5, 3]}),
  E('aa_walker', 'Robots', 3, 'Anti-air walker',
    {name: 'Parapet anti-air walker', role: 'Air targets only. Two pairs of heavy flak guns as arms and eight missiles on the back.', stats: [4, 1, 5, 1], size: '≈ 12 m tall'},
    {name: 'Stormcrown', role: 'Air targets only. Horned giant with a half ring of missiles behind the shoulders and coil flak guns on the arms.', stats: [3, 2, 5, 2], size: '≈ 12 m tall'}),
  E('titan', 'Robots', 3, 'Titan walker',
    {name: 'Citadel quad-walker', role: 'Walking fortress: twin heavy turret, side guns and a missile box.', stats: [5, 1, 4, 1], size: '≈ 17 m tall'},
    {name: 'Arachnae siege walker', role: 'Six-legged giant with a dorsal plasma beam cannon.', stats: [4, 2, 4, 2], size: '≈ 14 m tall'}),

  E('builder_vehicle', 'Light vehicles', 1, 'Construction vehicle',
    {name: 'Foreman crane truck', role: 'Six-wheeled crane truck with a tall nano boom.', stats: [3, 2, 1, 1]},
    {name: 'Loom hover builder', role: 'Three-pointed hover builder with a claw nozzle, works on water too.', stats: [2, 4, 1, 3]}),
  E('scout_car', 'Light vehicles', 1, 'Scout car',
    {name: 'Courier scout car', role: 'Open buggy with a roll cage and a twin gun on the roof ring. Spots for artillery.', stats: [2, 4, 2, 3]},
    {name: 'Flicker skimmer', role: 'One-seat needle on two lift rings, the fastest unit in the game.', stats: [1, 5, 2, 5]}),
  E('aa_buggy', 'Light vehicles', 1, 'Anti-air buggy',
    {name: 'Magpie AA buggy', role: 'Air targets only. Open four-wheeler with long twin guns; races to wherever the raid is.', stats: [1, 4, 2, 4]},
    {name: 'Whisker AA skiff', role: 'Air targets only. Tiny outrigger skiff with two long guns in a V; the fastest anti-air there is.', stats: [1, 5, 2, 5]}),
  E('aa_vehicle', 'Light vehicles', 1, 'Anti-air vehicle',
    {name: 'Canopy flak half-track', role: 'Quad autocannons with a tracking radar dish on a half-track.', stats: [3, 2, 4, 2]},
    {name: 'Spire AA skimmer', role: 'Open crescent hull; two flak pairs stand in the gap on a tall yoke.', stats: [2, 4, 4, 4]}),

  E('light_tank', 'Tanks', 1, 'Light tank',
    {name: 'Picket light tank', role: 'Cheap, fast for an Argan tank, short gun.', stats: [3, 3, 2, 3]},
    {name: 'Glaive light hover tank', role: 'Dart-shaped hover tank with one slim rail gun.', stats: [2, 5, 2, 5]}),
  E('flak_tank', 'Tanks', 2, 'Flak tank',
    {name: 'Rampart flak tank', role: 'Air targets only. Tracked hull with four long flak guns and its own radar.', stats: [4, 2, 4, 2]},
    {name: 'Cinder flak skimmer', role: 'Air targets only. Hover sled with two pairs of coil flak guns on a high yoke.', stats: [3, 4, 4, 4]}),
  E('aa_tank', 'Tanks', 3, 'Heavy anti-air tank',
    {name: 'Skyward battery', role: 'Air targets only. Twin heavy flak, twelve missile cells and a large radar on four track units.', stats: [5, 1, 5, 1], size: '≈ 15 m long'},
    {name: 'Tempest', role: 'Air targets only. Broad hover ray with forked flak batteries and a ring of missiles on its spine.', stats: [4, 2, 5, 2], size: '≈ 15 m long'}),
  E('main_tank', 'Tanks', 2, 'Main battle tank',
    {name: 'Rampart battle tank', role: 'Long skirted hull, arrowhead turret, long gun and smoke dischargers.', stats: [4, 2, 4, 2]},
    {name: 'Scythe hover tank', role: 'Two-pronged hull with twin rail guns; hovers over land and water.', stats: [3, 4, 3, 4]}),
  E('heavy_tank', 'Tanks', 2, 'Heavy tank',
    {name: 'Monolith heavy tank', role: 'Slab hull on four track units, drum turret with twin guns and a remote MG.', stats: [5, 1, 4, 1]},
    {name: 'Ravager heavy hover tank', role: 'Round shell on four lift discs with a big ringed plasma cannon.', stats: [4, 3, 3, 3]}),
  E('super_tank', 'Tanks', 3, 'Super-heavy tank',
    {name: 'Dreadhold super tank', role: 'Ram prow, twin main guns, two flank sponsons and an anti-air tower.', stats: [5, 1, 4, 1], size: '≈ 16 m long'},
    {name: 'Tyrant super hover tank', role: 'Hammerhead hull with a triple rail turret, two wing turrets and an anti-air mount.', stats: [4, 2, 4, 2], size: '≈ 16 m long'}),

  E('artillery_vehicle', 'Artillery', 2, 'Self-propelled howitzer',
    {name: 'Overcast howitzer', role: 'Tracked long-barrel howitzer with recoil spades.', stats: [3, 1, 5, 1]},
    {name: 'Cinder hover howitzer', role: 'Ringed plasma howitzer on a three-pod hull, fires and moves.', stats: [2, 3, 4, 3]}),
  E('rocket_artillery', 'Artillery', 2, 'Rocket artillery',
    {name: 'Hailstorm rocket truck', role: '6×6 truck with a 15-tube rocket box. Saturates an area.', stats: [2, 3, 5, 2]},
    {name: 'Swarmcaster rocket skimmer', role: 'Two blade runners carry a raised fan of nine rockets, ripple fire.', stats: [1, 4, 4, 4]}),
  E('siege_artillery', 'Artillery', 3, 'Siege gun',
    {name: 'Meridian siege gun', role: 'Huge tracked gun with outriggers. Out-ranges every turret.', stats: [4, 1, 5, 1], size: '≈ 26 m with barrel'},
    {name: 'Lancefall siege railgun', role: 'Hovering split-rail cannon, very fast shells.', stats: [3, 2, 5, 2], size: '≈ 25 m with barrel'})
];
