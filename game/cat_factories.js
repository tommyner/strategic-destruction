// Owned by the factories agent. Factories for both factions, four tiers each.
// Higher tier = bigger footprint: T1 16x16, T2 24x24, T3 32x32, T4 40x40 (world units). userData: footprint, anim, exit.
// Water buildings carry their diorama water in a child group named 'stand' (userData.isStand).
import * as A from './factories_a.js';
import * as V from './factories_v.js';
import * as A4 from './factories4_a.js';
import * as V4 from './factories4_v.js';

const SC = [.4, .34, .3, .26]; // fixed stand scale per tier so the size growth is visible in the gallery
const fp = (t, where) => `Footprint ${A.FOOT[t - 1]}×${A.FOOT[t - 1]} · ${where}`;
const KINDS = [
  {key: 'bot_lab', cat: 'Robot factories', label: 'Robot factory', where: 'land', fn: 'botLab',
    a: ['Forge Hall', 'Vaulted assembly hall with a domed assembly tower. Builds walking robots.', 'Adds a side wing, smoke stacks and roof rails: heavier robots.', 'Twin wings, four nano arms and a radar dish: builds titans.', 'A giant hall opens onto a launch pad between two service towers: builds the apex walker.'],
    v: ['Synth Cradle', 'Faceted hall with a hover materializer pad. Builds fast walkers.', 'Adds a side pod, roof fins and a taller spire: heavier walkers.', 'Twin pods, twin spires and a floating halo over the pad: builds titans.', 'Four pylons carry a great halo over a launch pad: builds the apex walker.']},
  {key: 'tank_factory', cat: 'Tank factories', label: 'Tank factory', where: 'land', fn: 'tankFactory',
    a: ['Iron Works', 'Wide low vault with a gantry crane over the vehicle apron.', 'Second production bay, bigger door: main and heavy tanks, artillery.', 'Three bays and a roof radar: super tanks and siege guns.', 'One colossal vault, two side bays and a heavy gantry: builds land dreadnoughts.'],
    v: ['Glide Foundry', 'Low wedge hall with a glowing hover launch lane.', 'Second hover bay and more exhaust cowls: main and heavy tanks, artillery.', 'Three bays with launch lanes and a spire: super tanks and siege guns.', 'A colossal hall and a broad launch lane under twin arches: builds land dreadnoughts.']},
  {key: 'airfield', cat: 'Airfields', label: 'Airfield', where: 'land', fn: 'airfield',
    a: ['Skyward Field', 'Runway, arched hangar and a control tower.', 'Longer runway, two hangars, tower radar and fuel tanks: advanced aircraft.', 'Full airbase: three hangars, big search radar, fuel farm. Heavy bombers.', 'Heavy runway and a giant hangar with its own launch pad: builds sky fortresses.'],
    v: ['Talon Deck', 'Short chevron strip with a raised VTOL pad and a sensor spire.', 'Two VTOL pads, two hangars and energy cells: advanced aircraft.', 'Three pads and three hangars: heavy bombers and gunships.', 'A giant hover pad in front of a wide hangar: builds sky fortresses.']},
  {key: 'harbor', cat: 'Harbors', label: 'Harbor (shipyard)', where: 'shore', fn: 'harbor',
    a: ['Anchor Yard', 'Quay with a dry dock, pier and tower crane. Builds surface ships.', 'Second crane and a beacon tower: destroyers and cruisers.', 'Gantry crane spanning the dry dock: the biggest surface hulls.', 'A vast building dock under two gantries: carriers and flagships.'],
    v: ['Riptide Slip', 'Quay with a glowing hover slipway and a cantilever crane. Builds surface ships.', 'Second crane and a beacon spire: destroyers and cruisers.', 'Three cranes over a wide slipway: the biggest surface hulls.', 'A vast slipway under twin arches: carriers and flagships.']},
  {key: 'sub_yard', cat: 'Submarine yards', label: 'Submarine yard', where: 'water', fn: 'subYard',
    a: ['Deepwell Pens', 'Thick concrete bunker with an arched submarine pen.', 'Two pens and a roof crane: missile submarines.', 'Three pens, sonar mast and radar.', 'One giant pen, two small ones and a sonar dome: apex submarines.'],
    v: ['Abyss Grotto', 'Sloped manta bunker with a glowing pen mouth.', 'Two pens and a cantilever crane: missile submarines.', 'Three pens and a sonar spire.', 'One giant pen, two small ones and twin spires: apex submarines.']},
  {key: 'naval_platform', cat: 'Naval platforms', label: 'Naval platform', where: 'open water', fn: 'navalPlatform',
    a: ['Bulwark Dock', 'Floating dry dock moored in open water for heavy warships.', 'Bigger dock with two cranes.', 'Huge dock with a gantry crane, helipad and radar: battleships.', 'Fortress dock with two gantries and a command island: flagships.'],
    v: ['Tideforge Rig', 'Hover-hull floating dock with angular walls and glow jets.', 'Bigger rig with two cranes.', 'Huge rig with three cranes, a hover pad and a spire: battleships.', 'Fortress rig with twin arches and a tall bridge: flagships.']}
];
export const CATALOG = [];
for (const k of KINDS) for (const t of [1, 2, 3, 4]) {
  const F4 = {a: A4, v: V4}, F = {a: A, v: V};
  const side = s => {
    const build = t === 4 ? F4[s][k.fn + '4'] : () => F[s][k.fn](t);
    return build && {name: `${k[s][0]} ${['I', 'II', 'III', 'IV'][t - 1]}`, role: t === 1 ? k[s][1] : `${k[s][1].split('.')[0]}. ${k[s][t]}`,
      stats: [s === 'a' ? 5 : 3, 0, 0, 0], size: fp(t, k.where), build};
  };
  CATALOG.push({id: `${k.key}_t${t}`, cat: k.cat, tier: t, label: k.label, sc: SC[t - 1], a: side('a'), v: side('v')});
}
