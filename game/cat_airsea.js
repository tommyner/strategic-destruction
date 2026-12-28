// Owned by the air-and-naval agent. Aircraft, gunships, ships and submarines for both factions.
// stats: [armour, speed, range, agility] 0-5. Aegis: tougher, longer range, slower. Vex: faster, more agile, lighter.
import * as AA0 from './air_a.js';
import * as AV0 from './air_v.js';
import * as SA0 from './sea_a.js';
import * as SV0 from './sea_v.js';
import {A as NA, V as VN} from './art_airsea.js';
import {REWORK} from './art_rework.js';
import {wrap} from './land5_tags.js';
const AA = {...AA0, ...NA, ...REWORK.a}, SA = {...SA0, ...NA}, AV = {...AV0, ...VN}, SV = {...SV0, ...VN}; // the newest design wins
const e = (id, cat, tier, label, a, v) => ({id, cat, tier, label, a: wrap(id, a, 'a'), v: wrap(id, v, 'v')});
export const CATALOG = [
  // ---- aircraft ----
  e('builder_plane', 'Aircraft', 1, 'Builder plane',
    {name: 'Keystone tilt-rotor', role: 'Hovers over a site and builds with its nano-lathe arm.', stats: [3, 2, 1, 2], size: '12 m long, 13 m span', build: AA.builder_plane},
    {name: 'Weaver lift-craft', role: 'Manta-shaped builder on twin lift fans, quick to reach far sites.', stats: [2, 4, 1, 4], size: '9 m long, 12 m span', build: AV.builder_plane}),
  e('fighter', 'Aircraft', 1, 'Fighter jet',
    {name: 'Falcon twin-jet', role: 'Air superiority: twin engines, twin tails, six air-to-air missiles.', stats: [4, 3, 4, 3], size: '14 m long', build: AA.fighter},
    {name: 'Stiletto delta', role: 'Cranked delta with canards; dogfights and drops two glide bombs.', stats: [2, 5, 3, 5], size: '14 m long', build: AV.fighter}),
  e('bomber', 'Aircraft', 1, 'Bomber',
    {name: 'Anvil bomber', role: 'Deep-bellied twin-jet with a glazed nose and twin tail: six bombs in the bay, two under the wings, tail gun.', stats: [4, 2, 3, 2], size: '22 m long, 25 m span', build: AA.bomber},
    {name: 'Barb bomber', role: 'Cranked-wing raider with canards; fast run-in, bay plus wing glide bombs.', stats: [2, 4, 3, 3], size: '22 m long, 22 m span', build: AV.bomber}),
  e('radar_plane', 'Aircraft', 2, 'Radar plane',
    {name: 'Lookout radar plane', role: 'Turboprop with a rotating radar dome; reveals a huge area.', stats: [3, 2, 5, 1], size: '20 m long, 24 m span', build: AA.radar_plane},
    {name: 'Seer recon jet', role: 'Slim jet inside a diamond ring wing that scans along its edges; fast, smaller radar circle.', stats: [2, 4, 4, 3], size: '19 m long, 17 m span', build: AV.radar_plane}),
  e('strike_fighter', 'Aircraft', 2, 'Strike fighter',
    {name: 'Gauntlet strike jet', role: 'Broad two-seat striker with a V tail; two bombs and six missiles.', stats: [4, 3, 4, 3], size: '16 m long', build: AA.strike_fighter},
    {name: 'Razorwing striker', role: 'Forward-swept wings and vectoring nozzles; agile bomb runs.', stats: [2, 5, 3, 5], size: '16 m long', build: AV.strike_fighter}),
  e('heavy_bomber', 'Aircraft', 3, 'Heavy bomber',
    {name: 'Citadel heavy bomber', role: 'Broad swept-wing giant: engine blocks in the wing roots, eight bombs in the bay, two huge wing bombs, three gun turrets.', stats: [5, 2, 4, 1], size: '33 m long, 36 m span', build: AA.heavy_bomber},
    {name: 'Nightshade flying wing', role: 'Stealth flying wing, hard to see on radar; two bays of heavy bombs.', stats: [3, 4, 3, 2], size: '14 m long, 30 m span', build: AV.heavy_bomber}),
  // ---- gunships ----
  e('light_gunship', 'Gunships', 1, 'Light gunship',
    {name: 'Wren scout copter', role: 'Small glass-nosed helicopter with rocket pods and a chin gun.', stats: [2, 3, 2, 4], size: '10 m long', build: AA.light_gunship},
    {name: 'Dart fan-scout', role: 'One-seat pod riding ahead of a single big lift ring, twin guns and two rockets; very quick.', stats: [1, 5, 2, 5], size: '10 m long', build: AV.light_gunship}),
  e('medium_gunship', 'Gunships', 2, 'Medium gunship',
    {name: 'Halberd attack helicopter', role: 'Twin side-by-side rotors, chin cannon, rocket pods and eight anti-tank missiles.', stats: [4, 3, 3, 3], size: '15 m long', build: AA.medium_gunship},
    {name: 'Mantis fan-craft', role: 'Twin tilt-fan gunship with rocket pods and a twin chin gun.', stats: [2, 4, 3, 5], size: '9 m long, 10 m wide', build: AV.medium_gunship}),
  e('heavy_gunship', 'Gunships', 3, 'Heavy gunship',
    {name: 'Thunderhead tandem-rotor', role: 'Two big rotors; side gatlings, chin cannon and four rocket pods.', stats: [5, 2, 3, 2], size: '18 m long', build: AA.heavy_gunship},
    {name: 'Matriarch quad-fan', role: 'Four lift fans, dorsal twin cannon turret and twelve missiles.', stats: [3, 3, 3, 4], size: '14 m long, 14 m wide', build: AV.heavy_gunship}),
  // ---- ships ----
  e('builder_boat', 'Ships', 1, 'Builder boat',
    {name: 'Mason tender', role: 'Sturdy tug with a nano-lathe crane; builds platforms, sub yards and sea defences.', stats: [3, 2, 1, 2], size: '18 m long', build: SA.builder_boat},
    {name: 'Skimmer tender', role: 'Knife-hulled catamaran with a sweeping crane arch; quick between building sites.', stats: [2, 4, 1, 3], size: '16 m long', build: SV.builder_boat}),
  e('patrol_boat', 'Ships', 1, 'Patrol boat',
    {name: 'Picket patrol boat', role: 'Deck gun and two machine guns; cheap coastal guard.', stats: [3, 3, 3, 3], size: '20 m long', build: SA.patrol_boat},
    {name: 'Needle hydrofoil', role: 'Lance hull on foils; twin rail gun, two missile boxes and depth charges.', stats: [2, 5, 2, 5], size: '20 m long', build: SV.patrol_boat}),
  e('aa_boat', 'Ships', 1, 'Anti-air boat',
    {name: 'Cormorant AA launch', role: 'Air targets only. Stubby launch with four flak barrels in a raised gun tub; shields builders and shipyards.', stats: [2, 3, 3, 3], size: '13 m long', build: SA.aa_boat},
    {name: 'Sawbill AA skimmer', role: 'Air targets only. Twin-float skimmer with a fan of four light flak guns.', stats: [1, 4, 3, 5], size: '13 m long', build: SV.aa_boat}),
  e('destroyer', 'Ships', 2, 'Destroyer',
    {name: 'Paladin destroyer', role: 'Two gun turrets, missile cells, torpedo tubes and a radar mast.', stats: [4, 3, 4, 2], size: '28 m long', build: SA.destroyer},
    {name: 'Shard trimaran', role: 'Stealth trimaran with angled hull and twin rail gun, very fast.', stats: [3, 5, 3, 4], size: '28 m long', build: SV.destroyer}),
  e('cruiser', 'Ships', 2, 'Cruiser',
    {name: 'Vigilant cruiser', role: 'Three twin turrets, radar-array tower, missile cells and wide flak decks amidships.', stats: [5, 2, 4, 2], size: '36 m long', build: SA.cruiser},
    {name: 'Fang cruiser', role: 'Arrowhead hull with stabiliser wings, rail turrets and big missile fields.', stats: [3, 4, 4, 3], size: '34 m long', build: SV.cruiser}),
  e('battleship', 'Ships', 3, 'Battleship',
    {name: 'Monolith battleship', role: 'Nine heavy guns in three triple turrets; outranges every ship.', stats: [5, 1, 5, 1], size: '46 m long', build: SA.battleship},
    {name: 'Maelstrom battleship', role: 'Trimaran giant with nine rail guns and side gun sponsons.', stats: [4, 3, 4, 2], size: '44 m long', build: SV.battleship}),
  // ---- submarines ----
  e('attack_sub', 'Submarines', 1, 'Attack submarine',
    {name: 'Leviathan attack sub', role: 'Big, tough and loud. Heavy torpedoes.', stats: [5, 2, 4, 2], size: '22 m long', build: SA.attack_sub},
    {name: 'Manta stealth sub', role: 'Flat stealth body, hard to find on sonar.', stats: [2, 4, 3, 5], size: '17 m long, 15 m wide', build: SV.attack_sub}),
  e('missile_sub', 'Submarines', 2, 'Missile submarine',
    {name: 'Deepwatch missile sub', role: 'Twelve launch tubes for long-range strikes from under the sea.', stats: [4, 2, 5, 1], size: '30 m long', build: SA.missile_sub},
    {name: 'Siren missile sub', role: 'Long stealth hull with ten hidden launch cells; quiet and fast.', stats: [2, 4, 4, 3], size: '28 m long', build: SV.missile_sub})
];
