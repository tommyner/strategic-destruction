// Owned by the economy agent (economy buildings). Numbers in the role lines come from economy.js.
import * as A0 from './eco_a.js';
import * as V0 from './eco_v.js';
import {A as NA, V as VN} from './art_eco.js';
import {stat} from './economy.js';

const A = {...A0, ...NA}, V = {...V0, ...VN};
const fmt = n => n >= 10000 ? (n / 1000).toFixed(0) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n);
const size = (id, f) => { const d = stat(id, f); return `${d.footprint[0]}×${d.footprint[1]} m · ${fmt(d.cost.m)} metal, ${fmt(d.cost.e)} energy · ${d.hp} hp`; };
const arm = (id, f) => Math.max(1, Math.min(5, Math.round(Math.log10(stat(id, f).hp) * 2.2 - 4.6)));
const S = (id, f) => [arm(id, f), 0, 0, 0];

function entry(id, cat, tier, label, an, ar, vn, vr) {
  return {id, cat, tier, label, ...(SC[id] ? {sc: SC[id]} : {}),
    a: {name: an, role: ar, stats: S(id, 'a'), size: size(id, 'a'), build: A[id]},
    v: {name: vn, role: vr, stats: S(id, 'v'), size: size(id, 'v'), build: V[id]}};
}

const SC = {wind_turbine: .4, adv_fusion: .5};
export const CATALOG = [
  entry('metal_extractor', 'Metal', 1, 'Metal extractor',
    'Bedrock Pump', `A rocking beam on an A-frame works a small bore. ${stat('metal_extractor', 'a').income.m} metal/s on a node; anywhere on metal-everywhere maps.`,
    'Talon Borer', `Three bent horns grip a fat fluted drill. ${stat('metal_extractor', 'a').income.m} metal/s on a node.`),
  entry('adv_metal_extractor', 'Metal', 2, 'Advanced extractor',
    'Deepcore Excavator', `Upgrade in place: ${stat('adv_metal_extractor', 'a').income.m} metal/s. A toothed ring cutter hangs in an open portal frame; a belt lifts the ore. Costs ${stat('adv_metal_extractor', 'a').upkeep.e} energy/s.`,
    'Maw Extractor', `Upgrade in place: ${stat('adv_metal_extractor', 'a').income.m} metal/s. Crown of blades opens over a molten throat.`),
  entry('metal_maker', 'Metal', 1, 'Metal maker',
    'Forge Converter', `Turns ${stat('metal_maker', 'a').convert.e} energy/s into ${stat('metal_maker', 'a').convert.m} metal/s. A four-post press hammers a glowing billet beside its furnace.`,
    'Crucible Transmuter', `Turns ${stat('metal_maker', 'a').convert.e} energy/s into ${stat('metal_maker', 'a').convert.m} metal/s. Plasma ball over a crucible, ingots on a belt.`),
  entry('solar_tracker', 'Energy', 1, 'Solar tracker',
    'Heliostat Array', `Six-panel dual-axis tracker that follows the sun. Up to ${stat('solar_tracker', 'a').income.e} energy/s; moonlight still gives about 30% of that at night.`,
    'Sunfan Collector', `Six-petal fan on a slim mast, tracks the sun faster. Up to ${stat('solar_tracker', 'a').income.e} energy/s, about 30% by moonlight.`),
  entry('wind_turbine', 'Energy', 1, 'Wind turbine',
    'Skyline Turbine', `Three blades; turns into the wind. Up to ${stat('wind_turbine', 'a').income.e} energy/s, more on high ground, stops in storms.`,
    'Gyre Ducted Turbine', 'Five blades in a ring on an open three-legged mast. Same output, turns into the wind faster.'),
  entry('tidal_generator', 'Energy', 1, 'Tidal generator',
    'Tidewheel Platform', `Two big paddle wheels between three floats. Steady output, up to ${stat('tidal_generator', 'a').income.e} energy/s on water.`,
    'Undertow Kite', `A steep duct ring with turning vanes between two blade floats. Steady output, up to ${stat('tidal_generator', 'a').income.e} energy/s.`),
  entry('steam_generator', 'Energy', 1, 'Steam generator',
    'Kettle Generator', `Pressure dome on a steam vent feeds a turbine drum. ${stat('steam_generator', 'a').income.e} energy/s day and night, only on vents.`,
    'Ventjaw', `Four claws hold a bladed crown over a steam vent. ${stat('steam_generator', 'a').income.e} energy/s day and night, only on vents.`),
  entry('geothermal_plant', 'Energy', 2, 'Geothermal plant',
    'Caldera Plant', `Cooling tower over a steam vent. ${stat('geothermal_plant', 'a').income.e} energy/s, only on vents. Explodes when destroyed.`,
    'Fumarole Spire', `Rising steam drives a wide bladed ring inside a crown of horns. ${stat('geothermal_plant', 'a').income.e} energy/s on vents.`),
  entry('fusion_reactor', 'Energy', 2, 'Fusion reactor',
    'Aurora Fusion Core', `Place anywhere. ${stat('fusion_reactor', 'a').income.e} energy/s but expensive and slow to build. Big blast if destroyed.`,
    'Ember Fusion Core', `Place anywhere. An orange star held between three blades. ${stat('fusion_reactor', 'a').income.e} energy/s.`),
  entry('adv_fusion', 'Energy', 3, 'Advanced fusion',
    'Zenith Fusion Complex', `Late game: ${stat('adv_fusion', 'a').income.e} energy/s. Two crescent magnets hold a gyroscope of rings round the core. Huge blast if destroyed.`,
    'Hourglass Spire', `Late game: ${stat('adv_fusion', 'a').income.e} energy/s. A star caught between two cones, one hanging above the other.`),
  entry('energy_storage', 'Storage', 1, 'Energy storage',
    'Capacitor Bank', `Three armoured cells lying in a stacked rack, +${stat('energy_storage', 'a').storage.e} energy cap.`,
    'Helix Capacitor', `Two coils wind round a burning crystal, +${stat('energy_storage', 'v').storage.e} energy cap.`),
  entry('metal_storage', 'Storage', 1, 'Metal storage',
    'Ingot Yard', `Three open bays of stacked ingots under a travelling hoist, +${stat('metal_storage', 'a').storage.m} metal cap.`,
    'Hex Strongbox', `Six ribs clutch an open stack of gold bars, +${stat('metal_storage', 'v').storage.m} metal cap.`)
];
