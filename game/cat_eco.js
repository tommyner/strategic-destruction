// Owned by the economy agent (economy buildings). Numbers in the role lines come from economy.js.
import * as A from './eco_a.js';
import * as V from './eco_v.js';
import {stat} from './economy.js';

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
    'Bedrock Drill', 'Rotating three-arm drill head. 2 metal/s on a node; anywhere on metal-everywhere maps.',
    'Talon Borer', 'Tripod over a spinning drill spike, floating gold collar. 2 metal/s on a node.'),
  entry('adv_metal_extractor', 'Metal', 2, 'Advanced extractor',
    'Deepcore Excavator', 'Upgrade in place: 8 metal/s. Pump pistons and counter-rotating rings. Costs 25 energy/s.',
    'Maw Extractor', 'Upgrade in place: 8 metal/s. Crown of blades opens over a molten throat.'),
  entry('metal_maker', 'Metal', 1, 'Metal maker',
    'Forge Converter', 'Turns 60 energy/s into 1 metal/s. Glowing core, press hammers, ingot chute.',
    'Crucible Transmuter', 'Turns 60 energy/s into 1 metal/s. Plasma ball over a crucible, ingots on a belt.'),
  entry('solar_tracker', 'Energy', 1, 'Solar tracker',
    'Heliostat Array', 'Six-panel dual-axis tracker that follows the sun. Up to 40 energy/s; heat cells hold a quarter of that at night.',
    'Sunfan Collector', 'Six-petal fan on a slim mast, tracks the sun faster. Up to 40 energy/s, a quarter at night.'),
  entry('wind_turbine', 'Energy', 1, 'Wind turbine',
    'Skyline Turbine', 'Three blades; turns into the wind. Up to 36 energy/s, more on high ground, stops in storms.',
    'Gyre Ducted Turbine', 'Shrouded five-blade rotor on a tri-pylon mast. Same output, yaws faster.'),
  entry('tidal_generator', 'Energy', 1, 'Tidal generator',
    'Tidewheel Platform', 'Pontoon deck with two underwater rotors. Steady 21–26 energy/s on water.',
    'Undertow Kite', 'Hex float tethered to an underwater ducted kite. Steady 21–26 energy/s.'),
  entry('geothermal_plant', 'Energy', 2, 'Geothermal plant',
    'Caldera Plant', 'Cooling tower over a steam vent. 300 energy/s, only on vents. Explodes when destroyed.',
    'Fumarole Spire', 'Three vent stacks around a crimson spire. 300 energy/s on vents.'),
  entry('fusion_reactor', 'Energy', 2, 'Fusion reactor',
    'Aurora Fusion Core', 'Place anywhere. 1000 energy/s but expensive and slow to build. Big blast if destroyed.',
    'Ember Fusion Core', 'Place anywhere. An orange star held between three blades. 1000 energy/s.'),
  entry('adv_fusion', 'Energy', 3, 'Advanced fusion',
    'Zenith Fusion Complex', 'Late game: 2800 energy/s from twin gyroscope rings. Huge blast if destroyed.',
    'Singularity Spire', 'Late game: 2800 energy/s. Three orbiting rings, floating pylons.'),
  entry('energy_storage', 'Storage', 1, 'Energy storage',
    'Capacitor Bank', 'Three armoured cells, +6600 energy cap (Aegis storage +10%).',
    'Helix Capacitor', 'Floating energy crystal in a cradle, +6000 energy cap.'),
  entry('metal_storage', 'Storage', 1, 'Metal storage',
    'Ingot Vault', 'Round armoured vault with a hatch wheel, +3300 metal cap.',
    'Hex Strongbox', 'Angular vault with a rotating hatch, +3000 metal cap.')
];
