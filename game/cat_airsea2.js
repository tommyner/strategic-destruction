// Owned by the air-and-naval agent. Round 3 aircraft, ships and submarines for both factions.
// stats: [armour, speed, range, agility] 0-5.
import * as SA from './sea2_a.js';
import * as SV from './sea2_v.js';
import * as AA0 from './air2_a.js';
import {REWORK} from './art_rework.js';
import * as AV from './air2_v.js';
import {A as WA, V as WV} from './sea_planes.js';
import {wrap} from './land5_tags.js';
const AA = {...AA0, ...REWORK.a};
const e = (id, cat, tier, label, a, v) => ({id, cat, tier, label, a: wrap(id, a, 'a'), v: wrap(id, v, 'v')});
export const CATALOG = [
  // ---- aircraft ----
  e('adv_builder_plane', 'Aircraft', 2, 'Advanced builder plane',
    {name: 'Capstone flying crane', role: 'Yellow crane frame under a great double rotor, with a work module and two nano arms; builds advanced structures anywhere.', stats: [4, 2, 1, 2], size: '21 m long, 15 m rotor', build: AA.adv_builder_plane},
    {name: 'Halo loomcraft', role: 'Twin-boom builder with a glowing fabricator ring and a nose emitter.', stats: [2, 4, 1, 4], size: '16 m long, 21 m wide', build: AV.adv_builder_plane}),
  e('stealth_bomber', 'Aircraft', 3, 'Stealth bomber',
    {name: 'Quietus stealth bomber', role: 'Flat facets and a butterfly tail, hard to see on radar; two heavy and four medium bombs.', stats: [3, 3, 4, 2], size: '22 m long, 28 m span', build: AA.stealth_bomber},
    {name: 'Duskfang stealth dart', role: 'Long dark dart that slips past radar and drops six bombs in one pass.', stats: [2, 5, 3, 4], size: '23 m long, 22 m span', build: AV.stealth_bomber}),
  e('sky_fortress', 'Aircraft', 4, 'Sky fortress',
    {name: 'Highmark sky fortress', role: 'Apex flying battleship on six lift fans: nine heavy guns, side turrets, launch cells and a bomb bay.', stats: [5, 1, 5, 1], size: '40 m long', build: AA.sky_fortress},
    {name: 'Cinderwing sky fortress', role: 'Apex crescent warship: rail turrets, launch cells and a plasma lance under a burning reactor.', stats: [4, 3, 4, 3], size: '40 m long, 37 m span', build: AV.sky_fortress}),
  // ---- seaplanes ----
  e('patrol_seaplane', 'Aircraft', 1, 'Patrol seaplane',
    {name: 'Plover canard scout', role: 'Small scout: glass nose in front, wing and propeller at the back; sonar and a light nose gun.', stats: [2, 3, 2, 3], size: '13 m long', build: WA.patrol_seaplane},
    {name: 'Dragonfly scout', role: 'Small scout with four blade wings and two glowing eyes; sonar tail and a light nose gun.', stats: [1, 4, 2, 4], size: '13 m long', build: WV.patrol_seaplane}),
  e('torpedo_seaplane', 'Aircraft', 2, 'Torpedo seaplane',
    {name: 'Harpooner twin-boom', role: 'Sinks ships: two booms on two floats and two heavy torpedoes slung in the open; tail gun against fighters.', stats: [3, 3, 3, 2], size: '18 m long', build: WA.torpedo_seaplane},
    {name: 'Trident torpedo dart', role: 'Sinks ships: needle body on a delta wing with a heavy torpedo at each tip.', stats: [2, 4, 3, 3], size: '18 m long', build: WV.torpedo_seaplane}),
  e('flying_boat', 'Aircraft', 3, 'Flying boat',
    {name: 'Longshoreman flying boat', role: 'Missile bomber: deep boat hull under a four-engined wing, four heavy missiles for ships and shores, and a flak turret.', stats: [5, 2, 5, 1], size: '29 m long, 26 m span', build: WA.flying_boat},
    {name: 'Tidecrest twin-hull', role: 'Missile bomber: two racing hulls under a crescent wing with eight missile cells and three jets.', stats: [4, 3, 5, 2], size: '27 m long, 26 m span', build: WV.flying_boat}),
  e('wave_skimmer', 'Aircraft', 3, 'Wave skimmer',
    {name: 'Breakwater wave skimmer', role: 'Ship killer that rides the air just over the waves: stub wings, four propellers in front and six launch tubes on its back.', stats: [5, 3, 4, 1], size: '34 m long, 23 m wide', build: WA.wave_skimmer},
    {name: 'Riptide wave skimmer', role: 'Ship killer that races just over the waves on six jets; two batteries of three launch tubes.', stats: [4, 4, 4, 2], size: '34 m long, 23 m wide', build: WV.wave_skimmer}),
  // ---- ships ----
  e('carrier', 'Ships', 3, 'Aircraft carrier',
    {name: 'Bastion carrier', role: 'Floating airbase: angled flight deck, wide-area radar and heavy air defence.', stats: [4, 2, 5, 1], size: '56 m long', build: SA.carrier},
    {name: 'Hivemaw twin-hull carrier', role: 'Fast twin-hull drone carrier with a bridge arch over the deck and rail air defence.', stats: [3, 4, 4, 2], size: '56 m long', build: SV.carrier}),
  e('flagship', 'Ships', 4, 'Flagship',
    {name: 'Sovereign flagship', role: 'Apex warship: twelve giant guns, launch cells, four round flank sponsons and depth charges.', stats: [5, 1, 5, 1], size: '65 m long', build: SA.flagship},
    {name: 'Emberthrone flagship', role: 'Apex trimaran: nine giant rails, side batteries and a plasma lance in its crown.', stats: [4, 3, 5, 2], size: '65 m long, 26 m wide', build: SV.flagship}),
  // ---- submarines ----
  e('builder_sub', 'Submarines', 1, 'Construction submarine',
    {name: 'Lanternfish work sub', role: 'Viewing dome, work lights and two folding nano arms; builds on and under the water.', stats: [3, 2, 1, 2], size: '17 m long', build: SA.builder_sub},
    {name: 'Loomray work sub', role: 'Working craft between two ballast floats, with emitter horns and claw arms; quick between sites.', stats: [2, 4, 1, 4], size: '15 m long, 12 m wide', build: SV.builder_sub}),
  e('heavy_sub', 'Submarines', 3, 'Heavy submarine',
    {name: 'Trenchwarden heavy sub', role: 'Three hulls side by side, ten torpedo tubes, eight launch hatches and a twin deck gun.', stats: [5, 2, 4, 1], size: '34 m long', build: SA.heavy_sub},
    {name: 'Riptooth heavy sub', role: 'Blade hull with two torpedo fangs, eight launch hatches and a twin rail turret.', stats: [3, 4, 4, 3], size: '34 m long', build: SV.heavy_sub}),
  e('apex_sub', 'Submarines', 4, 'Apex submarine',
    {name: 'Abyssal Bulwark', role: 'Broad-winged undersea fortress: two triple turrets, sixteen launch cells and fourteen torpedo tubes.', stats: [5, 1, 5, 1], size: '49 m long', build: SA.apex_sub},
    {name: 'Tidereaver', role: 'Winged giant with a split-jaw plasma bow, two triple rail turrets and fourteen launch hatches.', stats: [4, 3, 5, 2], size: '51 m long, 29 m wide', build: SV.apex_sub})
];
