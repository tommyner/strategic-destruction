// Factories for both factions, four tiers each; every tier is a building of its own with its own name and line. Owned by STRUCT-A.
// Higher tier = bigger footprint: T1 16x16, T2 24x24, T3 32x32, T4 40x40 (world units). userData: footprint, anim, exit.
// Water buildings carry their diorama water in a child group named 'stand' (userData.isStand).
import * as A from './factories_a.js';
import * as V from './factories_v.js';
import * as A4 from './factories4_a.js';
import * as V4 from './factories4_v.js';
import {DEFS} from './economy.js';

const SC = [.4, .34, .3, .26]; // fixed stand scale per tier so the size growth is visible in the gallery
// what a tier adds to the production list, read from the game data
const adds = (key, t) => {
  const all = i => DEFS[`${key}_t${i}`]?.produces || [], old = t > 1 ? all(t - 1) : [], n = all(t).filter(i => !old.includes(i)).map(i => (DEFS[i]?.label || i.replace(/_/g, ' ')).replace(/ \(.*\)/, '').toLowerCase());
  if (!n.length) return ''; const s = n.length > 5 ? n.slice(0, 4) : n, rest = n.length - s.length;
  return ` ${t > 1 ? 'Adds' : 'Builds'}: ${rest ? s.join(', ') + ` and ${rest} more` : s.length > 1 ? s.slice(0, -1).join(', ') + ' and ' + s[s.length - 1] : s[0]}.`;
};
// a, v: [name, line] for tier 1 to 4
const KINDS = [
  {key: 'bot_lab', cat: 'Robot factories', label: 'Robot factory', where: 'land', fn: 'botLab',
    a: [
      ['Forge Cradle', 'Open-air assembly hoops over a round pad, where a bare robot frame gets its armour.'],
      ['Forge Rotunda', 'A ribbed dome with a glowing lantern and a deep arched porch.'],
      ['Forge Twin Towers', 'Two unequal towers joined by a two-floor bridge, with a titan frame hanging in the gate.'],
      ['Forge Cathedral', 'A stepped spire forty metres high with flying buttresses, a turning halo and a giant arched gate.']],
    v: [
      ['Talon Cradle', 'Open field cradle: five talons hold a build ring over the pad.'],
      ['Bloom Tower', 'Closed bud with six opening petals and a burning core.'],
      ['Crescent Loom', 'Half circle of blades with a titan frame hanging over the pad.'],
      ['Monolith Gate', 'Two giant horns part around a colossal doorway and hold a prism.']]},
  {key: 'tank_factory', cat: 'Tank factories', label: 'Tank factory', where: 'land', fn: 'tankFactory',
    a: [
      ['Iron Works Yard', 'Open field workshop: a canopy, a tank on the lift and its turret on the hoist.'],
      ['Iron Works Hall', 'Enclosed assembly hall under a glazed saw-tooth roof, with a brick stack and a rail siding.'],
      ['Iron Works Arsenal', 'A glazed vault rides on an armoured base, fed by a long ore conveyor and watched by a proof tower.'],
      ['Iron Works Foundry', 'A blast furnace behind a fortress gate, with molten channels and a travelling ladle.']],
    v: [
      ['Glide Frame', 'Folding field frame with a pleated canopy over a hover lane.'],
      ['Blade Foundry', 'Hall under five swept roof blades, fed by an open crucible.'],
      ['Split Tower', 'Two leaning towers carry an assembly ring over an open lane.'],
      ['Crown Citadel', 'Terraced gatehouse under a floating crown of blades.']]},
  {key: 'airfield', cat: 'Airfields', label: 'Airfield', where: 'land', fn: 'airfield',
    a: [
      ['Skyward Strip', 'Forward airstrip with striped canvas shelters and a watch cabin on stilts.'],
      ['Skyward Station', 'One wide hangar facing the runway and a tall control tower with radar.'],
      ['Skyward Deck', 'Raised flight deck over three hangars, with a take-off ramp, a plane lift and an island tower.'],
      ['Skyward Terminal', 'Horseshoe terminal round a giant launch pad, with twin catapults and a control spire.']],
    v: [
      ['Roll-out Field', 'Hexagonal mat, folding wind fins and a sensor cart.'],
      ['Delta Deck', 'Raised swept flight deck over a hangar.'],
      ['Hive Wall', 'Honeycomb of hangar cells with two climbing launch ramps.'],
      ['Halo Field', 'Great raised disc between four horns, halo arcs turning above it.']]},
  {key: 'harbor', cat: 'Harbors', label: 'Harbor (shipyard)', where: 'shore', fn: 'harbor',
    a: [
      ['Anchor Slip', 'Boat ramp with a hull on its cradle, a boathouse and a hand derrick.'],
      ['Anchor Hall', 'Vaulted ship hall standing over the water, so hulls grow under cover.'],
      ['Anchor Dockyard', 'Open basin under a giant hammerhead crane, run from a stepped headquarters.'],
      ['Anchor Citadel', 'A travelling portal crane straddles the building dock, guarded by breakwater bastions and a tiered harbour fort.']],
    v: [
      ['Shear-leg Jetty', 'Two folding legs lift hulls over a pair of finger floats.'],
      ['Scale Boathouse', 'Four overlapping shells roof the slip.'],
      ['Rib Cradle', 'Tall ribs arch over a hull held clear of the water.'],
      ['Ring Slip', 'A travelling half ring straddles a vast slip.']]},
  {key: 'sub_yard', cat: 'Submarine yards', label: 'Submarine yard', where: 'water', fn: 'subYard',
    a: [
      ['Deepwell Lift', 'Two floats and two hoist frames that lower a finished boat into the sea.'],
      ['Deepwell Bunker', 'Curved concrete bunker with one deep pen and a conning tower on its back.'],
      ['Deepwell Base', 'Terraced base with three pens and a glass dive tower where a test boat rises and sinks.'],
      ['Deepwell Dome', 'Banded sea dome with a huge sea gate, pressure tanks and a turning sonar crown.']],
    v: [
      ['Plated Shell', 'Overlapping armour bands around one pen.'],
      ['Ray House', 'Two swept wings over a pair of pens.'],
      ['Lift Frame', 'Two towers hoist finished boats out of an open basin.'],
      ['Leviathan Crest', 'Rising arched plates over one giant pen, a trident on top.']]},
  {key: 'naval_platform', cat: 'Naval platforms', label: 'Naval platform', where: 'open water', fn: 'navalPlatform',
    a: [
      ['Bulwark Float', 'Low floating dry dock with one light crane, moored in open water.'],
      ['Bulwark Rig', 'Jack-up rig on four lattice legs: the ship floats in below a high deck with a travelling crane.'],
      ['Bulwark Bridge Dock', 'Tall dock walls joined by a bridge house that ships pass under, with a helipad on top.'],
      ['Bulwark Sea Fortress', 'Four armoured bastions, a stepped citadel and four arching clamps over the hull.']],
    v: [
      ['Outrigger Raft', 'Two slim floats and one long boom.'],
      ['Open Clam', 'Ribbed fan shells stand open around the dock.'],
      ['High Deck', 'A ring deck on four tall legs, ships grow underneath.'],
      ['Horseshoe Bastion', 'Blade towers climb to a keep whose prow reaches over the ship.']]}
];
export const CATALOG = [];
for (const k of KINDS) for (const t of [1, 2, 3, 4]) {
  const F4 = {a: A4, v: V4}, F = {a: A, v: V};
  const side = s => {
    const build = t === 4 ? F4[s][k.fn + '4'] : () => F[s][k.fn](t), [name, line] = k[s][t - 1];
    return build && {name, role: line + adds(k.key, t), stats: [s === 'a' ? 5 : 3, 0, 0, 0], size: `Footprint ${A.FOOT[t - 1]}×${A.FOOT[t - 1]} · ${k.where}`, build};
  };
  CATALOG.push({id: `${k.key}_t${t}`, cat: k.cat, tier: t, label: k.label, sc: SC[t - 1], a: side('a'), v: side('v')});
}
