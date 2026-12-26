// Owned by the economy agent (advanced economy buildings, tier 2-4). Numbers in the lines come from economy.js.
import * as A0 from './eco2_a.js';
import * as V0 from './eco2_v.js';
import {A as NA, V as VN} from './art_eco.js';
import {stat, DEFS} from './economy.js';

const A = {...A0, ...NA}, V = {...V0, ...VN};
const fmt = n => n >= 10000 ? (n / 1000).toFixed(0) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n);
const size = (id, f) => { const d = stat(id, f); return `${d.footprint[0]}×${d.footprint[1]} m · ${fmt(d.cost.m)} metal, ${fmt(d.cost.e)} energy · ${fmt(d.hp)} hp`; };
const arm = (id, f) => Math.max(1, Math.min(5, Math.round(Math.log10(stat(id, f).hp) * 2.2 - 4.6)));
const I = id => DEFS[id].income, cap = (id, f, k) => fmt(stat(id, f).storage[k]);
const SC = {adv_wind_turbine: .42};
const entry = (id, cat, label, an, ar, vn, vr) => ({id, cat, tier: DEFS[id].tier, label, ...(SC[id] ? {sc: SC[id]} : {}),
  a: {name: an, role: ar, stats: [arm(id, 'a'), 0, 0, 0], size: size(id, 'a'), build: A[id]},
  v: {name: vn, role: vr, stats: [arm(id, 'v'), 0, 0, 0], size: size(id, 'v'), build: V[id]}});

const mk = DEFS.adv_metal_maker.convert;
export const CATALOG = [
  entry('adv_metal_maker', 'Metal', 'Advanced metal maker',
    'Arc Crucible Works', `Turns ${mk.e} energy/s into ${mk.m} metal/s, more efficient than the basic maker. A tilting crucible under three electrodes pours onto an ingot belt.`,
    'Triad Transmuter', `Turns ${mk.e} energy/s into ${mk.m} metal/s. Three plasma bowls linked by a floating ring.`),
  entry('apex_extractor', 'Metal', 'Apex extractor',
    'Mantle Rig', `Upgrade of the advanced extractor: ${I('apex_extractor').m} metal/s. A drill tower with a spinning cutter column and two pumps.`,
    'Worldpiercer', `Upgrade of the advanced extractor: ${I('apex_extractor').m} metal/s. A three-legged derrick drives a huge fluted cone drill into a molten shaft.`),
  entry('adv_solar', 'Energy', 'Advanced solar array',
    'Solar Furnace', `Up to ${I('adv_solar').e} energy/s, a quarter at night. A mirror dish follows the sun and heats a receiver.`,
    'Sunglider', `Up to ${I('adv_solar').e} energy/s, a quarter at night. Two slatted sails, wide as a glider, turn quickly toward the sun.`),
  entry('adv_wind_turbine', 'Energy', 'Advanced wind turbine',
    'Highland Twin', `Up to ${I('adv_wind_turbine').e} energy/s. Two counter-turning rotors on one tall tower; best on high ground, stops in storms.`,
    'Stormcrown', `Up to ${I('adv_wind_turbine').e} energy/s. Three ringed rotors on a flared three-legged mast; turns into the wind faster.`),
  entry('apex_reactor', 'Energy', 'Apex reactor',
    'Citadel Reactor', `End game: ${fmt(I('apex_reactor').e)} energy/s. A star column inside three confinement rings. Devastating blast if destroyed.`,
    'Captive Sun', `End game: ${fmt(I('apex_reactor').e)} energy/s. A small star in the eye of a colossal upright ring. Devastating blast if destroyed.`),
  entry('adv_energy_storage', 'Storage', 'Advanced energy storage',
    'Accumulator Ring', `Eight armoured cells around a discharge mast, +${cap('adv_energy_storage', 'a', 'e')} energy cap.`,
    'Prism Choir', `Five framed energy columns charge from side to side, +${cap('adv_energy_storage', 'v', 'e')} energy cap.`),
  entry('adv_metal_storage', 'Storage', 'Advanced metal storage',
    'Bastion Vault', `Open eight-sided rack tower, three floors of ingots round a sorting lift, +${cap('adv_metal_storage', 'a', 'm')} metal cap.`,
    'Obsidian Rack', `Three shelves of ingots between armoured end walls, +${cap('adv_metal_storage', 'v', 'm')} metal cap.`)
];
