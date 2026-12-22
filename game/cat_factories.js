// Owned by the factories agent. Factories for both factions, three tiers each.
// Higher tier = bigger footprint: T1 16x16, T2 24x24, T3 32x32 (world units). userData: footprint, anim, exit.
import * as A from './factories_a.js';
import * as V from './factories_v.js';

const SC = [.45, .38, .33]; // fixed stand scale per tier so the size growth is visible in the gallery
const T = ['', 'Tier 1', 'Tier 2', 'Tier 3'];
const fp = (t, where) => `Footprint ${A.FOOT[t - 1]}×${A.FOOT[t - 1]} · ${where}`;
const KINDS = [
  {key: 'bot_lab', cat: 'Robot factories', label: 'Robot factory', where: 'land', fn: 'botLab',
    a: ['Forge Hall', 'Vaulted assembly hall with a domed assembly tower. Builds walking robots.', 'Adds a side wing, smoke stacks and roof rails: tier 2 robots.', 'Twin wings, four nano arms and a radar dish: builds titans.'],
    v: ['Synth Cradle', 'Faceted hall with a hover materializer pad. Builds fast walkers.', 'Adds a side pod, roof fins and glow conduits: tier 2 walkers.', 'Twin pods, twin spires and a floating halo over the pad: builds titans.']},
  {key: 'tank_factory', cat: 'Tank factories', label: 'Tank factory', where: 'land', fn: 'tankFactory',
    a: ['Iron Works', 'Wide low vault with a gantry crane over the vehicle apron.', 'Second production bay, bigger door: main and heavy tanks, artillery.', 'Three bays and a roof radar: super tanks and siege guns.'],
    v: ['Glide Foundry', 'Low wedge hall with a glowing hover launch lane.', 'Second hover bay and more exhaust cowls: main and heavy tanks, artillery.', 'Three bays with launch lanes and a spire: super tanks and siege guns.']},
  {key: 'airfield', cat: 'Airfields', label: 'Airfield', where: 'land', fn: 'airfield',
    a: ['Skyward Field', 'Runway, arched hangar and a control tower.', 'Longer runway, two hangars, tower radar and fuel tanks: tier 2 aircraft.', 'Full airbase: three hangars, big search radar, fuel farm. Heavy bombers.'],
    v: ['Talon Deck', 'Short chevron strip with a raised VTOL pad and a sensor spire.', 'Two VTOL pads, two hangars and energy cells: tier 2 aircraft.', 'Three pads and three hangars: heavy bombers and gunships.']},
  {key: 'harbor', cat: 'Harbors', label: 'Harbor (shipyard)', where: 'shore', fn: 'harbor',
    a: ['Anchor Yard', 'Quay with a dry dock, pier and tower crane. Builds surface ships.', 'Second crane and a beacon tower: destroyers and cruisers.', 'Gantry crane spanning the dry dock: the biggest surface hulls.'],
    v: ['Riptide Slip', 'Quay with a glowing hover slipway and a cantilever crane. Builds surface ships.', 'Second crane and a beacon spire: destroyers and cruisers.', 'Three cranes over a wide slipway: the biggest surface hulls.']},
  {key: 'sub_yard', cat: 'Submarine yards', label: 'Submarine yard', where: 'water', fn: 'subYard',
    a: ['Deepwell Pens', 'Thick concrete bunker with an arched submarine pen.', 'Two pens and a roof crane: missile submarines.', 'Three pens, sonar mast and radar.'],
    v: ['Abyss Grotto', 'Sloped manta bunker with a glowing pen mouth.', 'Two pens and a cantilever crane: missile submarines.', 'Three pens and a sonar spire.']},
  {key: 'naval_platform', cat: 'Naval platforms', label: 'Naval platform', where: 'open water', fn: 'navalPlatform',
    a: ['Bulwark Dock', 'Floating dry dock moored in open water for heavy warships.', 'Bigger dock with two cranes.', 'Huge dock with a gantry crane, helipad and radar: battleships.'],
    v: ['Tideforge Rig', 'Hover-hull floating dock with angular walls and glow jets.', 'Bigger rig with two cranes.', 'Huge rig with three cranes, a hover pad and a spire: battleships.']}
];
export const CATALOG = [];
for (const k of KINDS) for (const t of [1, 2, 3]) {
  const side = (s, F) => ({name: `${k[s][0]} ${['I', 'II', 'III'][t - 1]}`, role: t === 1 ? k[s][1] : `${k[s][1].split('.')[0]}. ${k[s][t]}`,
    stats: [s === 'a' ? 5 : 3, 0, 0, 0], size: fp(t, k.where), build: () => F[k.fn](t)});
  CATALOG.push({id: `${k.key}_t${t}`, cat: k.cat, tier: t, label: `${k.label} ${T[t]}`, sc: SC[t - 1], a: side('a', A), v: side('v', V)});
}
