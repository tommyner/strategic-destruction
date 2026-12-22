// Factories for both factions, four tiers each; every tier is a building of its own with its own name and line. Owned by STRUCT-A.
// Higher tier = bigger footprint: T1 16x16, T2 24x24, T3 32x32, T4 40x40 (world units). userData: footprint, anim, exit.
// Models: art_fac_a.js, art_fac_v.js, built around the bay table in factory_bays.js.
import {FOOT} from './art_fac_kit.js';
import {FAC as VN} from './art_fac_v.js';
import {FAC as NA} from './art_fac_a.js';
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
  {key: 'bot_lab', cat: 'Robot factories', label: 'Robot factory', where: 'land',
    a: [
      ['Forge Cradle', 'Service hall under a halo ring on four posts.'],
      ['Forge Rotunda', 'Stepped arch between two culture drums, domed control tower behind.'],
      ['Forge Twin Towers', 'Two unequal towers joined by a high glass bridge over the bay.'],
      ['Forge Cathedral', 'Four leaning pylons carry a crown ring above the bay, a tall keep behind.']],
    v: [
      ['Talon Cradle', 'Four claws lean in and hold a build ring over the pad.'],
      ['Bloom Tower', 'Opened bud: six tall petals round the pad, core over the rear wall.'],
      ['Crescent Loom', 'Crescent of blades round the pad, highest at the back.'],
      ['Monolith Gate', 'Two colossal bent horns hold a burning prism high above the bay.']]},
  {key: 'tank_factory', cat: 'Tank factories', label: 'Tank factory', where: 'land',
    a: [
      ['Iron Works Yard', 'Open shed: gabled roof behind, bare trusses and a crane in front.'],
      ['Iron Works Hall', 'Saw-tooth roof behind, crane way in front, brick chimney.'],
      ['Iron Works Arsenal', 'Glazed barrel vault that opens into bare ribs, stacks at both sides.'],
      ['Iron Works Foundry', 'Buttressed yard with two crane bridges under a towering blast furnace.']],
    v: [
      ['Glide Frame', 'Folding frame: pleated canopy behind, two bare ribs in front.'],
      ['Blade Foundry', 'Five swept roof blades over a low hall, crucible at one side.'],
      ['Split Tower', 'Two leaning towers carry an assembly ring over a long lane.'],
      ['Crown Citadel', 'Stepped ramparts and a crown of blades turning above the keep.']]},
  {key: 'airfield', cat: 'Airfields', label: 'Airfield', where: 'land',
    a: [
      ['Skyward Strip', 'Small runway deck with a shelter and a watch cabin on stilts.'],
      ['Skyward Station', 'Wide deck with a row of workshops and a control tower.'],
      ['Skyward Deck', 'Large deck spanned by two hangar arches, terminal and tower behind.'],
      ['Skyward Terminal', 'Giant round launch field before a terminal with twin control towers.']],
    v: [
      ['Roll-out Field', 'Hexagonal deck under a fan of five upright blades.'],
      ['Delta Deck', 'Swept deck with side fins and a horned watch house.'],
      ['Hive Wall', 'Honeycomb hangar wall under a swept fin.'],
      ['Halo Field', 'Great deck before four horns that hold a burning core.']]},
  {key: 'harbor', cat: 'Harbors', label: 'Harbor (shipyard)', where: 'shore',
    a: [
      ['Anchor Slip', 'Two short piers, a boathouse and a jib crane.'],
      ['Anchor Hall', 'Boat hall: half vault behind, open arches in front.'],
      ['Anchor Dockyard', 'Portal crane rolls over the slip between two workshops.'],
      ['Anchor Citadel', 'Naval keep between two hammerhead cranes.']],
    v: [
      ['Shear-leg Jetty', 'Two finger floats and a curved lift arm.'],
      ['Scale Boathouse', 'Four overlapping shells roof the slip.'],
      ['Rib Cradle', 'Tall ribs arch over the slip with a crane between them.'],
      ['Ring Slip', 'A travelling half ring straddles the slip between giant horns.']]},
  {key: 'sub_yard', cat: 'Submarine yards', label: 'Submarine yard', where: 'water',
    a: [
      ['Deepwell Lift', 'Two cantilever arms and a cradle rail reach over open water.'],
      ['Deepwell Bunker', 'Tilted half shell over a deep pen.'],
      ['Deepwell Base', 'Two pairs of lattice towers lower finished boats into the basin.'],
      ['Deepwell Dome', 'Great ribs of a pressure dome close over one giant pen.']],
    v: [
      ['Plated Shell', 'Curved talons reach out over open water.'],
      ['Ray House', 'Two swept wings hang over the pen.'],
      ['Lift Frame', 'Two leaning towers lower finished boats from a high beam.'],
      ['Leviathan Crest', 'Ten rising ribs close over one giant pen, a trident on top.']]},
  {key: 'naval_platform', cat: 'Naval platforms', label: 'Naval platform', where: 'open water',
    a: [
      ['Bulwark Float', 'Floating dry dock with one light crane.'],
      ['Bulwark Rig', 'Jack-up rig on four lattice legs with a travelling crane.'],
      ['Bulwark Bridge Dock', 'A flight deck bridges the slip, ships grow underneath.'],
      ['Bulwark Sea Fortress', 'Four round bastions and a crown ring above the hull.']],
    v: [
      ['Outrigger Raft', 'Two slim floats and one long lift arm.'],
      ['Open Clam', 'Ribbed fan shells stand open around the dock.'],
      ['High Deck', 'A high deck on four legs, ships grow underneath.'],
      ['Horseshoe Bastion', 'Blade walls climb to a keep whose prow reaches over the ship.']]}
];
export const CATALOG = [];
for (const k of KINDS) for (const t of [1, 2, 3, 4]) {
  const side = s => {
    const build = {a: NA, v: VN}[s][`${k.key}_t${t}`], [name, line] = k[s][t - 1];
    return build && {name, role: line + adds(k.key, t), stats: [s === 'a' ? 5 : 3, 0, 0, 0], size: `Footprint ${FOOT[t - 1]}×${FOOT[t - 1]} · ${k.where}`, build};
  };
  CATALOG.push({id: `${k.key}_t${t}`, cat: k.cat, tier: t, label: k.label, sc: SC[t - 1], a: side('a'), v: side('v')});
}
