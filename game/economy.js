// Strategic Destruction economy and tech data. Owned by the economy agent.
// Pure data + pure functions (no three.js), so it ports straight to Godot (GDScript dictionaries / JSON).
//
// UNITS AND CONVENTIONS
//  cost {m, e}     metal and energy, spent continuously while building (flow economy).
//  buildTime       work units. Real seconds = buildTime / buildPower (progress per second = buildPower / buildTime).
//                  In the table below values are written as "seconds at 100 build power" and multiplied by 100 on load.
//                  Drain while building = cost / real seconds (per resource). See buildRate().
//  For upgrades (commander, factories, extractor) the *target's* cost/buildTime is the price of the upgrade,
//  paid while the building upgrades itself with its own build power (helpers may assist).
//  hp, dmg         hit points, damage per hit (salvo = shots per volley). dps = dmg*salvo/reload.
//  speed           m/s; turn rad/s. range, sight, radar, sonar in world units (≈ metres). GLOBAL = whole map.
//  income {m,e}    per second at 100% (multiply by the rule functions below). upkeep {e} per second.
//  storage {m,e}   adds to the resource caps. footprint [w,d] in world units.
//  placement       'land' | 'water' | 'shore' | 'node' (metal extractor, see metalYield) | 'vent' | 'any'.
//  weapons[].type  matches fx.js / combat effect names: mg cannon shell artillery missile rocket bomb torpedo
//                  flak laser rail plasma beam depth_charge interceptor doomsday. Targets: air / ground / sea / sub booleans.
//  domain          land hover (land + water surface) amphib (land + sea floor, submerged under water) air sea sub.
//  jammer {radius} hides friends inside it from enemy radar. shield {radius, hp, regen, energyUpkeep}.
//  visionSweep / sweep {width, depth, pass, gap, sats}  spy satellites: strip of real sight on each pass, seconds over the map and below the horizon (play_orbit.js).
//                  radius = half the width, period = about how often (s) a place is seen, for texts. With 4 strips per map.
//  stockpile {m,e,buildTime}  each round is built before it can be fired (work units, at 100 build power).
import {DMath as Math, sq} from './dmath.js'; // same bits in every browser
export const GLOBAL = 99999;
export const START = {m: 1000, e: 2000, mMax: 1000, eMax: 2000}; // commander storage included in the caps
export const BASE_STORAGE = {m: 0, e: 0}; // caps come from commander + storage buildings
export const TIER_NAMES = {1: 'Tier 1 · Field', 2: 'Tier 2 · Advanced', 3: 'Tier 3 · Experimental', 4: 'Tier 4 · Apex'};
export const TIERS = [1, 2, 3, 4];

// ---------- weapon helper ----------
// W(type, dmg, range, reload, targets 'gsa' = ground/sea/air/u(sub), extra)
function W(type, dmg, range, reload, tg = 'gs', x = {}) {
  return {type, dmg, range, reload, ground: tg.includes('g'), sea: tg.includes('s'), air: tg.includes('a'), sub: tg.includes('u'), ...x};
}
// the commander's super attack: never fires by itself, only on an order from the action bar. It runs along the ground (or the sea floor) and burns everything on its way
const SUPER = (dmg, range, e, width) => W('beam', dmg, range, 5, 'gsu', {manual: true, energyPerShot: e, width});
const U = (o) => ({kind: 'unit', ...o});
const B = (o) => ({kind: 'building', domain: 'building', placement: 'land', ...o});

// ---------- build lists ----------
const ECO1 = ['metal_extractor', 'metal_maker', 'solar_tracker', 'wind_turbine', 'steam_generator', 'energy_storage', 'metal_storage'];
const ECO1W = ['sea_extractor', 'tidal_generator', 'energy_storage', 'metal_storage', 'metal_maker'];
const ECO2 = ['adv_metal_extractor', 'adv_metal_maker', 'adv_solar', 'adv_wind_turbine', 'geothermal_plant', 'fusion_reactor', 'adv_energy_storage', 'adv_metal_storage'];
const ECO2W = ['adv_sea_extractor', 'adv_metal_maker', 'fusion_reactor', 'adv_energy_storage', 'adv_metal_storage'];
const ECO3 = ['apex_extractor', 'adv_fusion', 'solar_tower', 'giant_wind_turbine', 'grand_energy_storage'], ECO3W = ['apex_sea_extractor', 'adv_fusion', 'grand_energy_storage'];
const ECO4 = ['apex_reactor', 'apex_energy_storage'];
const DEF1 = ['mg_turret', 'gatling_tower', 'cannon_turret', 'missile_turret', 'aa_turret', 'depth_cannon', 'wall_segment', 'radar_tower', 'coastal_sonar', 'air_pad'];
const DEF2 = ['heavy_cannon_turret', 'laser_turret', 'mortar_battery', 'flak_battery', 'coastal_gun', 'heavy_depth_cannon', 'long_cannon', 'lone_howitzer', 'advanced_radar', 'radar_jammer'];
const DEF3 = ['rapid_howitzer', 'rail_artillery', 'plasma_artillery', 'farreach_cannon', 'missile_silo', 'long_aa', 'anti_missile', 'shield_generator', 'long_range_radar'];
const DEF4 = ['apex_turret', 'continental_cannon', 'highspan_cannon', 'worldspan_cannon', 'cataclysm_cannon', 'doomsday_silo', 'orbital_network'];
const FAC1 = ['bot_lab_t1', 'tank_factory_t1', 'airfield_t1'];
const FAC1W = ['sub_yard_t1', 'naval_platform_t1', 'seaplane_base_t1'];
const WDEF1 = ['torpedo_launcher', 'naval_mine_field', 'sonar_station', 'sonar_buoy'];
const WDEF2 = ['advanced_sonar'], WDEF3 = ['deep_sonar_array', 'long_aa'];
// the few guns and sensors of the land that also stand on a pontoon at sea (see play_found.js)
const SEA1 = ['cannon_turret', 'missile_turret', 'radar_tower'], SEA2 = ['laser_turret', 'flak_battery'];
const byTier = (t1, t2 = [], t3 = [], t4 = []) => ({1: t1, 2: t2, 3: t3, 4: t4});
// engineers (adv_* builders) start tier 2-4 structures and new factories (below); the other tier 1 buildings are left to the cheap builders and the commander
const ENG = byTier([], [...ECO2, ...DEF2], [...ECO3, ...DEF3], [...ECO4, ...DEF4]);

// ---------- DEFS ----------
export const DEFS = {
  // ===== Commanders (upgrade in place, cannot be built) =====
  commander_t1: U({label: 'Commander', group: 'commander', domain: 'amphib', tier: 1, cost: {m: 0, e: 0}, buildTime: 0, hp: 3500, speed: 5.4, turn: 1.6, sight: 180, radar: 0,
    buildPower: 300, income: {m: 3, e: 30}, storage: {m: 1000, e: 2000}, upgradeTo: 'commander_t2', unique: true, deathAoe: 110,
    weapons: [W('cannon', 60, 140, 1.0, 'gs'), SUPER(6000, 110, 1500, 6)],
    buildsByTier: byTier([...ECO1, ...ECO1W.filter(x => !ECO1.includes(x)), ...DEF1, ...WDEF1, ...FAC1, ...FAC1W])}),
  commander_t2: U({label: 'Commander Mk II', group: 'commander', domain: 'amphib', tier: 2, cost: {m: 2000, e: 25000}, buildTime: 380, hp: 7000, speed: 5, turn: 1.5, sight: 200, radar: 200,
    buildPower: 450, income: {m: 6, e: 60}, storage: {m: 1500, e: 4000}, upgradeTo: 'commander_t3', upgradeFrom: 'commander_t1', unique: true, deathAoe: 140,
    weapons: [W('cannon', 120, 160, 1.0, 'gs'), W('missile', 90, 200, 2, 'a'), SUPER(12000, 120, 3000, 7)],
    buildsByTier: byTier([], [...ECO2, 'adv_sea_extractor', ...DEF2, ...WDEF2])}),
  commander_t3: U({label: 'Commander Mk III', group: 'commander', domain: 'amphib', tier: 3, cost: {m: 6000, e: 85500}, buildTime: 1150, hp: 20000, speed: 4.8, turn: 1.4, sight: 220, radar: 300,
    buildPower: 700, income: {m: 12, e: 120}, storage: {m: 2500, e: 8000}, upgradeTo: 'commander_t4', upgradeFrom: 'commander_t2', unique: true, deathAoe: 180,
    weapons: [W('plasma', 450, 220, 2.2, 'gs', {aoe: 12}), W('missile', 150, 240, 1.6, 'a'), SUPER(30000, 140, 6000, 9)],
    buildsByTier: byTier([], [], [...ECO3, 'apex_sea_extractor', ...DEF3, ...WDEF3])}),
  commander_t4: U({label: 'Commander Mk IV', group: 'commander', domain: 'amphib', tier: 4, size: 20, cost: {m: 24000, e: 330000}, buildTime: 3150, hp: 90000, speed: 4.6, turn: 1.2, sight: 260, radar: 450,
    buildPower: 1000, income: {m: 24, e: 240}, storage: {m: 6000, e: 16000}, upgradeFrom: 'commander_t3', unique: true, deathAoe: 220,
    weapons: [W('plasma', 1100, 260, 2.2, 'gs', {aoe: 18}), W('missile', 220, 280, 1.4, 'a', {salvo: 2}), W('laser', 90, 180, .4, 'gsa'), SUPER(80000, 165, 12000, 12)],
    buildsByTier: byTier([], [], [], [...ECO4, ...DEF4])}),

  // ===== Robots (bot lab) =====
  builder_bot: U({label: 'Builder robot', group: 'builder', domain: 'land', tier: 1, cost: {m: 110, e: 1440}, buildTime: 40, hp: 600, speed: 6.9, turn: 2.6, sight: 110, buildPower: 100,
    weapons: [], buildsByTier: byTier([...ECO1, ...DEF1, ...FAC1, 'naval_platform_t1'])}),
  assault_bot: U({label: 'Assault robot', group: 'robot', domain: 'land', tier: 1, cost: {m: 55, e: 840}, buildTime: 15, hp: 420, speed: 8.1, turn: 3.0, sight: 120,
    weapons: [W('mg', 12, 95, .25, 'gs')]}),
  // laser units: exact, instant beams for single targets, no splash; every shot costs stored energy. `look`: stand-in model until the catalog has one
  laser_buggy: U({label: 'Laser buggy', group: 'vehicle', domain: 'land', tier: 1, size: 6.5, look: 'light_tank', cost: {m: 90, e: 1700}, buildTime: 22, hp: 370, speed: 13, turn: 2.4, sight: 160,
    weapons: [W('laser', 40, 125, .7, 'gs', {energyPerShot: 8, focus: 3})], note: 'Fast and exact: the beam burns stronger the longer it stays on one target. Every shot uses energy.'}),
  laser_bot: U({label: 'Laser robot', group: 'robot', domain: 'land', tier: 2, size: 6.5, look: 'sniper_bot', cost: {m: 300, e: 8200}, buildTime: 68, hp: 1400, speed: 6.9, turn: 2.2, sight: 210,
    weapons: [W('laser', 200, 210, 1.5, 'gs', {energyPerShot: 70, focus: 4})], note: 'Long exact beam that burns stronger the longer it stays on one target. Weak against crowds.'}),
  beam_tank: U({label: 'Beam tank', group: 'vehicle', domain: 'land', tier: 3, size: 15, look: 'super_tank', cost: {m: 2700, e: 52000}, buildTime: 540, hp: 18000, speed: 3.8, turn: .8, sight: 220, deathAoe: 50,
    weapons: [W('beam', 3600, 230, 3.2, 'gs', {energyPerShot: 1800})], note: 'One huge beam: melts big targets one by one. Swarms get around it.'}),
  laser_boat: U({label: 'Laser boat', group: 'ship', domain: 'sea', tier: 2, size: 24, look: 'destroyer', cost: {m: 480, e: 9000}, buildTime: 80, hp: 3400, speed: 9.5, turn: 1.0, sight: 220,
    weapons: [W('laser', 92, 210, .8, 'gsa', {energyPerShot: 45, focus: 4})], note: 'Quick escort with an exact beam that also reaches aircraft.'}),
  laser_gunship: U({label: 'Laser gunship', group: 'gunship', domain: 'air', tier: 3, size: 15, alt: 28, hover: true, look: 'heavy_gunship', cost: {m: 1900, e: 56000}, buildTime: 400, hp: 10500, speed: 16, turn: 1.4, sight: 220,
    weapons: [W('beam', 1300, 190, 2, 'gs', {energyPerShot: 600})], note: 'Hovers and cuts single targets apart. No defence against aircraft.'}),
  rocket_bot: U({label: 'Rocket robot (AA)', group: 'robot', domain: 'land', tier: 1, cost: {m: 85, e: 1200}, buildTime: 20, hp: 380, speed: 7.5, turn: 2.8, sight: 130,
    weapons: [W('missile', 90, 170, 2.2, 'a')]}),
  flak_bot: U({label: 'Flak robot (AA)', group: 'robot', domain: 'land', tier: 1, size: 4.5, cost: {m: 60, e: 900}, buildTime: 15, hp: 420, speed: 7.5, turn: 3.0, sight: 125,
    weapons: [W('flak', 16, 125, .5, 'a', {aoe: 7})], note: 'Short reach, but every burst hurts the whole group.'}),
  missile_bot: U({label: 'Missile robot (AA)', group: 'robot', domain: 'land', tier: 2, size: 6.5, cost: {m: 230, e: 3600}, buildTime: 44, hp: 1500, speed: 6.6, turn: 2.3, sight: 190,
    weapons: [W('missile', 125, 260, 3.2, 'a', {salvo: 2, aoe: 5})], note: 'Long reach: hits aircraft before they are over your army.'}),
  aa_walker: U({label: 'Anti-air walker', group: 'robot', domain: 'land', tier: 3, size: 14, cost: {m: 1550, e: 23500}, buildTime: 290, hp: 12000, speed: 4.8, turn: 1.3, sight: 240, deathAoe: 40,
    weapons: [W('flak', 90, 250, .45, 'a', {aoe: 11}), W('missile', 230, 340, 3.6, 'a', {salvo: 2, aoe: 8})], note: 'Flak for groups and missiles for big targets. Only shoots at aircraft.'}),
  heavy_bot: U({label: 'Heavy robot', group: 'robot', domain: 'land', tier: 2, cost: {m: 290, e: 5400}, buildTime: 57, hp: 2200, speed: 5.6, turn: 2.0, sight: 140,
    weapons: [W('cannon', 140, 130, 1.6, 'gs'), W('rocket', 70, 150, 3, 'gs', {salvo: 2, low: 1})]}),
  sniper_bot: U({label: 'Sniper robot', group: 'robot', domain: 'land', tier: 2, cost: {m: 280, e: 9600}, buildTime: 86, hp: 550, speed: 6.2, turn: 2.2, sight: 200,
    weapons: [W('rail', 1200, 280, 9, 'gs')]}),
  titan: U({label: 'Titan walker', group: 'robot', domain: 'land', tier: 3, cost: {m: 6200, e: 100000}, buildTime: 1100, hp: 48000, speed: 4, turn: 1.0, sight: 260, deathAoe: 120,
    weapons: [W('plasma', 1500, 220, 2.5, 'gs', {aoe: 20}), W('beam', 700, 160, 1, 'gs'), W('missile', 240, 240, .8, 'a')]}),

  adv_builder_bot: U({label: 'Engineer robot', group: 'builder', domain: 'land', tier: 2, size: 6, cost: {m: 400, e: 6800}, buildTime: 80, hp: 1500, speed: 6.2, turn: 2.2, sight: 140, buildPower: 250,
    weapons: [], buildsByTier: ENG}),
  apex_walker: U({label: 'Apex walker', group: 'robot', domain: 'land', tier: 4, size: 28, cost: {m: 30000, e: 475000}, buildTime: 4500, hp: 260000, speed: 3.5, turn: .6, sight: 300, radar: 250, deathAoe: 180,
    weapons: [W('plasma', 4000, 280, 2.6, 'gs', {aoe: 30, salvo: 2}), W('beam', 2600, 200, 1, 'gs'), W('missile', 260, 300, 1.5, 'a', {salvo: 4}), W('flak', 90, 220, .5, 'a', {aoe: 12})]}),

  // ===== Vehicles (tank factory) =====
  builder_vehicle: U({label: 'Builder vehicle', group: 'builder', domain: 'land', tier: 1, cost: {m: 130, e: 1800}, buildTime: 45, hp: 1000, speed: 7, turn: 1.6, sight: 120, buildPower: 130,
    weapons: [], buildsByTier: byTier([...ECO1, ...DEF1, ...FAC1, 'naval_platform_t1'])}),
  scout_car: U({label: 'Scout car', group: 'vehicle', domain: 'land', tier: 1, cost: {m: 30, e: 480}, buildTime: 8, hp: 220, speed: 18, turn: 2.8, sight: 260,
    weapons: [W('mg', 6, 80, .15, 'gs')]}),
  light_tank: U({label: 'Light tank', group: 'vehicle', domain: 'land', tier: 1, cost: {m: 100, e: 1080}, buildTime: 20, hp: 900, speed: 10, turn: 1.8, sight: 140,
    weapons: [W('cannon', 65, 115, 1.4, 'gs')]}),
  aa_buggy: U({label: 'Anti-air buggy', group: 'vehicle', domain: 'land', tier: 1, size: 6, cost: {m: 65, e: 780}, buildTime: 13, hp: 320, speed: 15, turn: 2.8, sight: 190,
    weapons: [W('mg', 7, 150, .2, 'a')], note: 'Fast twin guns: single targets, no burst damage.'}),
  aa_vehicle: U({label: 'Anti-air vehicle', group: 'vehicle', domain: 'land', tier: 1, cost: {m: 110, e: 1320}, buildTime: 22, hp: 700, speed: 9, turn: 1.8, sight: 150,
    weapons: [W('flak', 40, 190, .8, 'a', {aoe: 8})]}),
  flak_tank: U({label: 'Flak tank (AA)', group: 'vehicle', domain: 'land', tier: 2, size: 8, cost: {m: 250, e: 3700}, buildTime: 46, hp: 2300, speed: 7.6, turn: 1.6, sight: 180,
    weapons: [W('flak', 68, 215, .6, 'a', {aoe: 11})], note: 'Armoured, with wide bursts that tear up groups of aircraft. Only shoots at aircraft.'}),
  aa_tank: U({label: 'Heavy anti-air tank', group: 'vehicle', domain: 'land', tier: 3, size: 15, cost: {m: 1700, e: 25000}, buildTime: 310, hp: 14500, speed: 4.4, turn: .9, sight: 240, deathAoe: 45,
    weapons: [W('flak', 120, 260, .5, 'a', {aoe: 14}), W('missile', 200, 330, 4.5, 'a', {salvo: 2, aoe: 8})], note: 'A rolling air defence for the whole army. Only shoots at aircraft.'}),
  main_tank: U({label: 'Main battle tank', group: 'vehicle', domain: 'land', tier: 2, cost: {m: 240, e: 3600}, buildTime: 43, hp: 2400, speed: 8, turn: 1.4, sight: 150,
    weapons: [W('cannon', 180, 140, 1.8, 'gs')]}),
  heavy_tank: U({label: 'Heavy tank', group: 'vehicle', domain: 'land', tier: 2, cost: {m: 440, e: 7800}, buildTime: 71, hp: 4500, speed: 5.5, turn: 1.0, sight: 150,
    weapons: [W('cannon', 320, 160, 2.6, 'gs'), W('mg', 10, 90, .2, 'gs')]}),
  artillery_vehicle: U({label: 'Howitzer', group: 'artillery', domain: 'land', tier: 2, cost: {m: 350, e: 5050}, buildTime: 57, hp: 1200, speed: 6, turn: 1.2, sight: 130,
    weapons: [W('artillery', 240, 280, 5, 'gs', {aoe: 12, minRange: 60})]}),
  rocket_artillery: U({label: 'Rocket artillery', group: 'artillery', domain: 'land', tier: 2, cost: {m: 390, e: 6000}, buildTime: 62, hp: 1100, speed: 7.5, turn: 1.4, sight: 130,
    weapons: [W('rocket', 80, 240, 14, 'gs', {aoe: 8, salvo: 8, minRange: 50})]}),
  super_tank: U({label: 'Super tank', group: 'vehicle', domain: 'land', tier: 3, cost: {m: 3150, e: 45000}, buildTime: 560, hp: 26000, speed: 3.6, turn: .7, sight: 200, deathAoe: 60,
    weapons: [W('cannon', 900, 200, 2.2, 'gs', {salvo: 2, aoe: 6}), W('flak', 60, 220, .8, 'a', {aoe: 10}), W('mg', 14, 110, .15, 'gs')]}),
  siege_artillery: U({label: 'Siege artillery', group: 'artillery', domain: 'land', tier: 3, cost: {m: 3050, e: 57000}, buildTime: 680, hp: 7000, speed: 2.5, turn: .5, sight: 160, deployTime: 4,
    weapons: [W('artillery', 2200, 460, 9, 'gs', {aoe: 30, energyPerShot: 1200, minRange: 100})]}),
  // unfold: seconds it has to stand still before it can aim and fire (half of that to fold up again)
  march_artillery: U({label: 'March gun', group: 'artillery', domain: 'land', tier: 3, size: 20, cost: {m: 9500, e: 150000}, buildTime: 1500, hp: 7500, speed: 2.6, turn: .5, sight: 160, unfold: 5,
    weapons: [W('artillery', 2600, 750, 15, 'gs', {far: 1, aoe: 32, minRange: 220, energyPerShot: 4000})], note: 'Has to stand still for 5 s to unfold before it fires.'}),

  adv_builder_vehicle: U({label: 'Engineer vehicle', group: 'builder', domain: 'land', tier: 2, size: 9, cost: {m: 470, e: 8000}, buildTime: 95, hp: 2600, speed: 6.5, turn: 1.4, sight: 140, buildPower: 300,
    weapons: [], buildsByTier: ENG}),
  hover_tank: U({label: 'Hover tank', group: 'vehicle', domain: 'hover', tier: 2, size: 9, cost: {m: 280, e: 5050}, buildTime: 49, hp: 1900, speed: 11, turn: 1.8, sight: 160,
    weapons: [W('cannon', 150, 135, 1.6, 'gs')], note: 'Crosses land and open water at full speed.'}),
  heavy_hover_tank: U({label: 'Heavy hover tank', group: 'vehicle', domain: 'hover', tier: 3, size: 14, cost: {m: 1920, e: 30500}, buildTime: 340, hp: 13000, speed: 8, turn: 1.2, sight: 190,
    weapons: [W('plasma', 650, 190, 2, 'gs', {aoe: 10}), W('missile', 110, 220, 2, 'a', {salvo: 2})], note: 'Fast heavy strike: lands an assault from any shore.'}),
  amphibious_tank: U({label: 'Amphibious tank', group: 'vehicle', domain: 'amphib', tier: 2, size: 9, cost: {m: 310, e: 4800}, buildTime: 55, hp: 2300, speed: 6.5, turn: 1.2, sight: 150, sonar: 120,
    weapons: [W('cannon', 160, 130, 1.8, 'gs', {surfaceOnly: true}), W('torpedo', 220, 140, 4, 'su', {submergedOnly: true})], note: 'Sealed hull: drives along the sea floor where only sonar finds it. Gun on land, torpedoes under water.'}),
  heavy_amphibious_tank: U({label: 'Heavy amphibious tank', group: 'vehicle', domain: 'amphib', tier: 3, size: 14, cost: {m: 2250, e: 32500}, buildTime: 390, hp: 16000, speed: 4.5, turn: .9, sight: 180, sonar: 180,
    weapons: [W('cannon', 480, 180, 2.4, 'gs', {salvo: 2, aoe: 6, surfaceOnly: true}), W('torpedo', 420, 170, 4, 'su', {salvo: 2, submergedOnly: true}), W('mg', 14, 110, .15, 'gsa', {surfaceOnly: true})], note: 'Sea-floor siege tank: walks up the beach behind the defences.'}),
  radar_vehicle: U({label: 'Mobile radar', group: 'vehicle', domain: 'land', tier: 2, size: 8, cost: {m: 165, e: 6000}, buildTime: 48, hp: 700, speed: 9, turn: 1.6, sight: 180, radar: 300, upkeep: {e: 20},
    weapons: []}),
  sonar_vehicle: U({label: 'Sonar truck', group: 'vehicle', domain: 'land', tier: 2, size: 8, cost: {m: 150, e: 5200}, buildTime: 44, hp: 700, speed: 9, turn: 1.6, sight: 150, sonar: 360, reveal: 210, upkeep: {e: 20},
    weapons: []}),
  jammer_vehicle: U({label: 'Mobile jammer', group: 'vehicle', domain: 'land', tier: 2, size: 8, cost: {m: 200, e: 8400}, buildTime: 57, hp: 700, speed: 9, turn: 1.6, sight: 130, jammer: {radius: 80}, upkeep: {e: 50},
    weapons: [], note: 'Friends within 80 m vanish from enemy radar. Direct sight still sees them.'}),
  land_dreadnought: U({label: 'Land dreadnought', group: 'vehicle', domain: 'land', tier: 4, size: 36, cost: {m: 18500, e: 265000}, buildTime: 3000, hp: 190000, speed: 2.2, turn: .3, sight: 260, radar: 250, deathAoe: 160,
    weapons: [W('shell', 2800, 340, 4.5, 'gs', {aoe: 26, salvo: 3}), W('cannon', 700, 220, 2, 'gs', {salvo: 4, aoe: 6}), W('flak', 90, 260, .5, 'a', {aoe: 12}), W('mg', 18, 130, .1, 'gsa')]}),

  // ===== Aircraft (airfield) =====
  builder_plane: U({label: 'Builder aircraft', group: 'builder', domain: 'air', tier: 1, cost: {m: 145, e: 4800}, buildTime: 60, hp: 300, speed: 30, turn: 2.0, sight: 160, buildPower: 70,
    weapons: [], buildsByTier: byTier([...ECO1, ...DEF1, ...FAC1, 'naval_platform_t1'])}),
  fighter: U({label: 'Fighter jet', group: 'aircraft', domain: 'air', tier: 1, cost: {m: 90, e: 2900}, buildTime: 30, hp: 300, speed: 70, turn: 2.2, sight: 200,
    weapons: [W('missile', 70, 160, 1.2, 'a'), W('missile', 110, 140, 6, 'gs', {structures: true})], note: 'Shoots down aircraft. Carries one light missile at a time against buildings; the strike fighter hits those much harder.'}),
  bomber: U({label: 'Bomber', group: 'aircraft', domain: 'air', tier: 1, cost: {m: 185, e: 6000}, buildTime: 50, hp: 800, speed: 45, turn: 1.2, sight: 180,
    weapons: [W('bomb', 220, 20, 6, 'gs', {aoe: 18, salvo: 4})]}),
  radar_plane: U({label: 'Radar aircraft', group: 'aircraft', domain: 'air', tier: 2, cost: {m: 165, e: 9600}, buildTime: 66, hp: 600, speed: 40, turn: 1.4, sight: 300, radar: 380, sonar: 160,
    weapons: []}),
  sonar_plane: U({label: 'Submarine hunter', group: 'aircraft', domain: 'air', seaplane: true, tier: 2, size: 16, alt: 34, cost: {m: 210, e: 9800}, buildTime: 66, hp: 900, speed: 42, turn: 1.4, sight: 240, sonar: 420, reveal: 260,
    weapons: [W('depth_charge', 260, 90, 5, 'u', {aoe: 14, salvo: 2})], note: 'Hears submarines from far away and drops depth charges on them. Hits nothing else. Put it on patrol over the sea.'}),
  strike_fighter: U({label: 'Strike fighter', group: 'aircraft', domain: 'air', tier: 2, cost: {m: 240, e: 11000}, buildTime: 66, hp: 900, speed: 85, turn: 2.4, sight: 220,
    weapons: [W('missile', 140, 200, 1.4, 'a'), W('missile', 200, 160, 5, 'gs', {salvo: 2})]}),
  super_fighter: U({label: 'Super fighter', group: 'aircraft', domain: 'air', tier: 3, size: 20, cost: {m: 980, e: 44000}, buildTime: 210, hp: 3200, speed: 100, turn: 2.6, sight: 280, radar: 260, stealth: .65,
    weapons: [W('missile', 380, 300, 1.6, 'a', {salvo: 2}), W('missile', 520, 220, 5, 'gs', {salvo: 2, aoe: 6}), W('mg', 26, 130, .1, 'a')], note: 'The best fighter in the sky: hard to see on radar, shoots first and turns tightly. Two heavy missiles for targets on the ground.'}),
  heavy_bomber: U({label: 'Heavy bomber', group: 'aircraft', domain: 'air', tier: 3, cost: {m: 1280, e: 38000}, buildTime: 255, hp: 5500, speed: 38, turn: .8, sight: 220,
    weapons: [W('bomb', 600, 25, 10, 'gs', {aoe: 30, salvo: 8}), W('mg', 12, 120, .15, 'a')]}),
  adv_builder_plane: U({label: 'Engineer aircraft', group: 'builder', domain: 'air', tier: 2, size: 14, cost: {m: 440, e: 15000}, buildTime: 110, hp: 900, speed: 28, turn: 1.8, sight: 180, buildPower: 180,
    weapons: [], buildsByTier: byTier([], [...ECO2, ...DEF2], [...ECO3, ...DEF3], [...ECO4, ...DEF4])}),
  stealth_bomber: U({label: 'Stealth bomber', group: 'aircraft', domain: 'air', tier: 3, size: 23, cost: {m: 1600, e: 57000}, buildTime: 325, hp: 4200, speed: 58, turn: 1.0, sight: 200, stealth: .8,
    weapons: [W('bomb', 1400, 25, 8, 'gs', {aoe: 24, salvo: 4})], note: 'Radar finds it only at a fifth of normal range.'}),
  sky_fortress: U({label: 'Sky fortress', group: 'aircraft', domain: 'air', tier: 4, size: 40, hover: true, cost: {m: 16000, e: 310000}, buildTime: 2700, hp: 100000, speed: 9, turn: .35, sight: 320, radar: 350, deathAoe: 160,
    weapons: [W('plasma', 2000, 260, 2.6, 'gs', {aoe: 26, salvo: 2}), W('cannon', 480, 220, 1.6, 'gs', {salvo: 4, aoe: 6}), W('missile', 240, 320, 1.2, 'a', {salvo: 3}), W('flak', 90, 220, .4, 'a', {aoe: 12})]}),
  light_gunship: U({label: 'Light gunship', group: 'gunship', domain: 'air', tier: 1, cost: {m: 110, e: 3100}, buildTime: 32, hp: 550, speed: 22, turn: 2.6, sight: 170,
    weapons: [W('mg', 9, 100, .12, 'gs'), W('rocket', 50, 120, 3, 'gs', {salvo: 2})]}),
  medium_gunship: U({label: 'Medium gunship', group: 'gunship', domain: 'air', tier: 2, cost: {m: 270, e: 8600}, buildTime: 68, hp: 1800, speed: 18, turn: 2.0, sight: 190,
    weapons: [W('cannon', 110, 140, 1.5, 'gs'), W('rocket', 60, 160, 4, 'gs', {salvo: 4})]}),
  heavy_gunship: U({label: 'Heavy gunship', group: 'gunship', domain: 'air', tier: 3, cost: {m: 2150, e: 50000}, buildTime: 400, hp: 15000, speed: 14, turn: 1.2, sight: 220,
    weapons: [W('cannon', 450, 180, 1.8, 'gs', {aoe: 6}), W('mg', 14, 120, .1, 'gsa'), W('missile', 220, 220, 3.5, 'gs', {salvo: 4})]}),

  // ===== Seaplanes (only from the seaplane base): scout, fighter, submarine hunter, torpedo plane, missile bomber, wave skimmer =====
  float_fighter: U({label: 'Seaplane fighter', group: 'aircraft', domain: 'air', seaplane: true, tier: 1, size: 12, alt: 36, cost: {m: 115, e: 3700}, buildTime: 34, hp: 400, speed: 62, turn: 2.1, sight: 210,
    weapons: [W('missile', 74, 165, 1.2, 'a')], note: 'Against aircraft only. Lands on water when idle and shoots from there too.'}),
  patrol_seaplane: U({label: 'Patrol seaplane', group: 'aircraft', domain: 'air', seaplane: true, tier: 1, size: 13, alt: 34, cost: {m: 105, e: 3400}, buildTime: 36, hp: 480, speed: 42, turn: 1.7, sight: 250, sonar: 220,
    weapons: [W('mg', 11, 115, .16, 'gsa')], note: 'Lands on water when idle: hard to notice there, but ships can hit it.'}),
  torpedo_plane: U({label: 'Torpedo plane', group: 'aircraft', domain: 'air', tier: 1, size: 14, alt: 32, cost: {m: 165, e: 5200}, buildTime: 45, hp: 700, speed: 44, turn: 1.4, sight: 190, sonar: 200,
    weapons: [W('torpedo', 330, 175, 6, 'su')], note: 'One heavy torpedo per pass against ships and submarines, nothing on land. Listens for submarines as it flies.'}),
  torpedo_seaplane: U({label: 'Torpedo seaplane', group: 'aircraft', domain: 'air', seaplane: true, tier: 2, size: 18, alt: 32, cost: {m: 330, e: 11500}, buildTime: 82, hp: 1500, speed: 40, turn: 1.4, sight: 210, sonar: 190,
    weapons: [W('torpedo', 420, 190, 5, 'su', {salvo: 2}), W('mg', 12, 115, .18, 'a')], note: 'Torpedoes hit ships and submarines, nothing on land. Lands on water when idle.'}),
  flying_boat: U({label: 'Flying boat', group: 'aircraft', domain: 'air', seaplane: true, tier: 3, size: 29, alt: 44, cost: {m: 1750, e: 49000}, buildTime: 330, hp: 9000, speed: 32, turn: .85, sight: 260, sonar: 200,
    weapons: [W('missile', 560, 360, 7, 'gs', {aoe: 14, salvo: 3}), W('flak', 34, 170, .8, 'a', {aoe: 8})], note: 'Strikes ships and shores from far out with heavy missiles. Lands on water when idle.'}),

  wave_skimmer: U({label: 'Wave skimmer', group: 'aircraft', domain: 'air', seaplane: true, tier: 3, size: 34, alt: 9, cost: {m: 2500, e: 60000}, buildTime: 420, hp: 14000, speed: 44, turn: .85, sight: 240,
    weapons: [W('missile', 900, 300, 9, 's', {aoe: 14, salvo: 6}), W('flak', 34, 160, .8, 'a', {aoe: 8})], note: 'Races just above the waves and empties six heavy missiles into a ship. Hits only what floats. Wide turns: it needs open sea.'}),

  // ===== Ships (naval platform) =====
  builder_boat: U({label: 'Builder boat', group: 'builder', domain: 'sea', tier: 1, size: 12, cost: {m: 185, e: 1680}, buildTime: 40, hp: 1200, speed: 7, turn: 1.0, sight: 140, buildPower: 150,
    weapons: [], buildsByTier: byTier([...ECO1W, ...WDEF1, ...SEA1, ...FAC1W], [...ECO2W, ...WDEF2, ...SEA2, 'coastal_gun'], [...ECO3W, ...WDEF3], [...ECO4]),
    note: 'Also builds the higher-tier water structures, slower than an engineer ship.'}),
  adv_builder_boat: U({label: 'Engineer ship', group: 'builder', domain: 'sea', tier: 2, size: 18, cost: {m: 620, e: 9200}, buildTime: 115, hp: 3600, speed: 6.5, turn: .8, sight: 160, buildPower: 340,
    weapons: [], buildsByTier: byTier([]), note: 'Builds tier 2 to 4 on the water and on the shore, and sets up the big guns out at sea.'}), // its list: SEA_ENG below
  patrol_boat: U({label: 'Patrol boat', group: 'ship', domain: 'sea', tier: 1, cost: {m: 150, e: 1700}, buildTime: 25, hp: 1100, speed: 11, turn: 1.4, sight: 180, sonar: 160,
    weapons: [W('mg', 10, 110, .2, 'gsa'), W('cannon', 60, 140, 1.6, 'gs'), W('depth_charge', 120, 80, 4, 'u'), W('torpedo', 150, 130, 7, 'su')], note: 'Light escort with guns, depth charges and one torpedo tube.'}),
  sonar_boat: U({label: 'Sonar boat', group: 'ship', domain: 'sea', tier: 1, size: 15, cost: {m: 130, e: 1900}, buildTime: 24, hp: 850, speed: 11.5, turn: 1.5, sight: 170, sonar: 380, reveal: 220,
    weapons: [W('depth_charge', 110, 85, 4, 'u')]}),
  aa_boat: U({label: 'Anti-air boat', group: 'ship', domain: 'sea', tier: 1, size: 13, cost: {m: 95, e: 1150}, buildTime: 18, hp: 750, speed: 12, turn: 1.7, sight: 190,
    weapons: [W('flak', 24, 170, .6, 'a', {aoe: 8})]}),
  destroyer: U({label: 'Destroyer', group: 'ship', domain: 'sea', tier: 2, cost: {m: 560, e: 7000}, buildTime: 85, hp: 5000, speed: 8, turn: .9, sight: 220, sonar: 220,
    weapons: [W('cannon', 200, 220, 2, 'gs', {aoe: 6}), W('depth_charge', 420, 170, 3.6, 'u', {aoe: 14}), W('flak', 35, 180, .9, 'a', {aoe: 8}), W('torpedo', 380, 200, 7, 'su', {salvo: 2})], note: 'Hunts ships and submarines with twin torpedoes.'}),
  cruiser: U({label: 'Cruiser', group: 'ship', domain: 'sea', tier: 2, cost: {m: 1150, e: 14500}, buildTime: 140, hp: 8500, speed: 7, turn: .7, sight: 240, radar: 260, sonar: 160,
    weapons: [W('cannon', 260, 250, 2.4, 'gs', {aoe: 8, salvo: 2}), W('flak', 50, 220, .7, 'a', {aoe: 10}), W('missile', 300, 330, 8, 'gs', {salvo: 2}), W('torpedo', 450, 215, 8, 'su', {salvo: 2})], note: 'Guns, missiles and torpedoes against ships and submarines.'}),
  battleship: U({label: 'Battleship', group: 'ship', domain: 'sea', tier: 3, cost: {m: 4200, e: 57000}, buildTime: 450, hp: 34000, speed: 4.5, turn: .4, sight: 260, radar: 300, deathAoe: 80,
    weapons: [W('shell', 1500, 430, 6, 'gs', {aoe: 20, salvo: 3}), W('flak', 60, 240, .6, 'a', {aoe: 10}), W('mg', 14, 120, .12, 'gsa')]}),

  artillery_ship: U({label: 'Bombardment ship', group: 'ship', domain: 'sea', tier: 3, size: 40, cost: {m: 13500, e: 190000}, buildTime: 1900, hp: 15000, speed: 3.6, turn: .4, sight: 180, unfold: 4,
    weapons: [W('shell', 3300, 900, 18, 'gs', {far: 1, aoe: 34, energyPerShot: 6000, minRange: 150})], note: 'Stops for 4 s to steady itself before it fires. No defence against aircraft or submarines: give it an escort.'}),
  carrier: U({label: 'Carrier', group: 'ship', domain: 'sea', tier: 3, size: 48, cost: {m: 3900, e: 62000}, buildTime: 430, hp: 28000, speed: 5, turn: .4, sight: 300, radar: 500, sonar: 200, deathAoe: 80, repairPower: 700,
    weapons: [W('missile', 260, 430, 1.2, 'a', {salvo: 3}), W('flak', 95, 300, .35, 'a', {aoe: 14}), W('missile', 420, 360, 6, 'gs', {salvo: 3, note: 'deck-launched strike drones'})], note: 'Flight deck: six small or three large aircraft land on it, ride along and are repaired. Radar picket and the strongest air cover at sea: long-range missiles and quick heavy flak.'}),
  flagship: U({label: 'Flagship', group: 'ship', domain: 'sea', tier: 4, size: 65, cost: {m: 24500, e: 340000}, buildTime: 3450, hp: 200000, speed: 3.6, turn: .22, sight: 300, radar: 400, sonar: 250, deathAoe: 180,
    weapons: [W('shell', 3600, 520, 6, 'gs', {aoe: 30, salvo: 6}), W('cannon', 540, 260, 1.8, 'gs', {salvo: 4, aoe: 8}), W('missile', 220, 300, 1.2, 'a', {salvo: 3}), W('flak', 90, 260, .4, 'a', {aoe: 12}), W('depth_charge', 500, 140, 4, 'u', {aoe: 16}), W('torpedo', 1100, 260, 6, 'su', {salvo: 4})]}),

  // ===== Submarines (sub yard) =====
  builder_sub: U({label: 'Builder submarine', group: 'builder', domain: 'sub', tier: 1, size: 18, cost: {m: 200, e: 2150}, buildTime: 45, hp: 900, speed: 6.5, turn: 1.0, sight: 130, sonar: 140, buildPower: 130,
    weapons: [], buildsByTier: byTier([...ECO1W, ...WDEF1, ...SEA1, ...FAC1W], [...ECO2W, ...WDEF2, ...SEA2], [...ECO3W, ...WDEF3], [...ECO4]), note: 'Works submerged, unseen without sonar.'}),
  adv_builder_sub: U({label: 'Engineer submarine', group: 'builder', domain: 'sub', tier: 2, size: 26, cost: {m: 640, e: 10800}, buildTime: 120, hp: 2600, speed: 6, turn: .8, sight: 150, sonar: 200, buildPower: 300,
    weapons: [], buildsByTier: byTier([]), note: 'Builds tier 2 to 4 on the water and on the shore. Works submerged, unseen without sonar.'}),
  attack_sub: U({label: 'Attack submarine', group: 'sub', domain: 'sub', tier: 1, cost: {m: 270, e: 3300}, buildTime: 42, hp: 1500, speed: 8, turn: 1.0, sight: 140, sonar: 180,
    weapons: [W('torpedo', 350, 180, 3.5, 'su')]}),
  missile_sub: U({label: 'Missile submarine', group: 'sub', domain: 'sub', tier: 2, cost: {m: 760, e: 12500}, buildTime: 115, hp: 4200, speed: 6.5, turn: .7, sight: 160, sonar: 220,
    weapons: [W('missile', 900, 420, 10, 'gs', {aoe: 16}), W('torpedo', 300, 160, 4, 'su')]}),

  hunter_sub: U({label: 'Hunter submarine', group: 'sub', domain: 'sub', tier: 2, size: 25, cost: {m: 820, e: 12500}, buildTime: 120, hp: 4600, speed: 9.5, turn: 1.1, sight: 160, sonar: 350, stealth: .35,
    weapons: [W('torpedo', 480, 215, 3.5, 'su', {salvo: 2})], note: 'Fast and quiet, with far-reaching sonar. Hunts ships and submarines; cannot hit land or aircraft.'}),
  heavy_sub: U({label: 'Heavy submarine', group: 'sub', domain: 'sub', tier: 3, size: 34, cost: {m: 3300, e: 50000}, buildTime: 420, hp: 18000, speed: 5.5, turn: .5, sight: 170, sonar: 280,
    weapons: [W('torpedo', 1200, 230, 3.5, 'su', {salvo: 2}), W('missile', 900, 460, 12, 'gs', {aoe: 18, salvo: 2})]}),
  // lieStill: sonar does not find it while it does not move. A launch takes `surface` seconds on the surface, in sight of everybody
  nuclear_sub: U({label: 'Nuclear submarine', group: 'sub', domain: 'sub', tier: 4, size: 44, cost: {m: 12500, e: 175000}, buildTime: 1900, hp: 24000, speed: 3.8, turn: .6, sight: 170, sonar: 220, deathAoe: 120, lieStill: true,
    weapons: [W('torpedo', 380, 180, 4.5, 'su'), W('nuke', 10000, 1800, 0, 'gs', {aoe: 115, surface: 8, stockpile: {m: 1500, e: 30000, buildTime: 300, max: 2}})], note: 'Builds up to two strategic missiles. Surfaces for 8 s to launch, seen by everybody. While it lies still, sonar only finds it at half the reach.'}),
  apex_sub: U({label: 'Apex submarine', group: 'sub', domain: 'sub', tier: 4, size: 50, cost: {m: 20000, e: 325000}, buildTime: 3150, hp: 120000, speed: 4.5, turn: .5, sight: 200, sonar: 450, deathAoe: 180,
    weapons: [W('torpedo', 2600, 280, 3, 'su', {salvo: 4}), W('missile', 3000, 620, 12, 'gs', {aoe: 34, salvo: 4}), W('missile', 200, 260, 2, 'a', {salvo: 2, surfaceOnly: true})], note: 'Silent heavy missile platform; surfaces to use its anti-air cells.'}),

  // ===== Factories (upgrade in place; cost of t2/t3/t4 = upgrade price) =====
  bot_lab_t1: B({label: 'Bot lab', group: 'factory', tier: 1, cost: {m: 400, e: 3000}, buildTime: 60, hp: 2800, sight: 120, footprint: [16, 16], buildPower: 120, upgradeTo: 'bot_lab_t2'}),
  bot_lab_t2: B({label: 'Bot lab T2', group: 'factory', tier: 2, cost: {m: 1540, e: 14000}, buildTime: 170, hp: 6000, sight: 140, footprint: [24, 24], buildPower: 250, upgradeTo: 'bot_lab_t3', upgradeFrom: 'bot_lab_t1'}),
  bot_lab_t3: B({label: 'Bot lab T3', group: 'factory', tier: 3, cost: {m: 4400, e: 56000}, buildTime: 430, hp: 14000, sight: 160, footprint: [32, 32], buildPower: 500, upgradeTo: 'bot_lab_t4', upgradeFrom: 'bot_lab_t2'}),
  bot_lab_t4: B({label: 'Bot lab T4', group: 'factory', tier: 4, cost: {m: 22000, e: 265000}, buildTime: 2160, hp: 42000, sight: 220, footprint: [40, 40], buildPower: 1000, upgradeFrom: 'bot_lab_t3'}),
  tank_factory_t1: B({label: 'Tank factory', group: 'factory', tier: 1, cost: {m: 480, e: 3400}, buildTime: 70, hp: 3200, sight: 120, footprint: [16, 16], buildPower: 120, upgradeTo: 'tank_factory_t2'}),
  tank_factory_t2: B({label: 'Tank factory T2', group: 'factory', tier: 2, cost: {m: 1790, e: 16000}, buildTime: 180, hp: 7000, sight: 140, footprint: [24, 24], buildPower: 250, upgradeTo: 'tank_factory_t3', upgradeFrom: 'tank_factory_t1'}),
  tank_factory_t3: B({label: 'Tank factory T3', group: 'factory', tier: 3, cost: {m: 4900, e: 60000}, buildTime: 460, hp: 16000, sight: 160, footprint: [32, 32], buildPower: 500, upgradeTo: 'tank_factory_t4', upgradeFrom: 'tank_factory_t2'}),
  tank_factory_t4: B({label: 'Tank factory T4', group: 'factory', tier: 4, cost: {m: 24500, e: 295000}, buildTime: 2305, hp: 48000, sight: 220, footprint: [40, 40], buildPower: 1000, upgradeFrom: 'tank_factory_t3'}),
  airfield_t1: B({label: 'Airfield', group: 'factory', tier: 1, cost: {m: 640, e: 5000}, buildTime: 80, hp: 2400, sight: 140, footprint: [16, 16], buildPower: 120, upgradeTo: 'airfield_t2'}),
  airfield_t2: B({label: 'Airfield T2', group: 'factory', tier: 2, cost: {m: 1920, e: 20500}, buildTime: 195, hp: 5200, sight: 160, footprint: [24, 24], buildPower: 250, upgradeTo: 'airfield_t3', upgradeFrom: 'airfield_t1'}),
  airfield_t3: B({label: 'Airfield T3', group: 'factory', tier: 3, cost: {m: 4900, e: 70000}, buildTime: 480, hp: 12000, sight: 180, footprint: [32, 32], buildPower: 500, upgradeTo: 'airfield_t4', upgradeFrom: 'airfield_t2'}),
  airfield_t4: B({label: 'Airfield T4', group: 'factory', tier: 4, cost: {m: 24500, e: 345000}, buildTime: 2375, hp: 36000, sight: 220, footprint: [40, 40], buildPower: 1000, upgradeFrom: 'airfield_t3'}),
  sub_yard_t1: B({label: 'Submarine yard', group: 'factory', under: true, tier: 1, domain: 'water_building', placement: 'water', cost: {m: 620, e: 4200}, buildTime: 75, hp: 2800, sight: 120, sonar: 140, footprint: [16, 16], buildPower: 120, upgradeTo: 'sub_yard_t2'}),
  sub_yard_t2: B({label: 'Submarine yard T2', group: 'factory', under: true, tier: 2, domain: 'water_building', placement: 'water', cost: {m: 1920, e: 18500}, buildTime: 190, hp: 6000, sight: 140, sonar: 200, footprint: [24, 24], buildPower: 250, upgradeTo: 'sub_yard_t3', upgradeFrom: 'sub_yard_t1'}),
  sub_yard_t3: B({label: 'Submarine yard T3', group: 'factory', under: true, tier: 3, domain: 'water_building', placement: 'water', cost: {m: 4000, e: 52000}, buildTime: 420, hp: 13000, sight: 160, sonar: 280, footprint: [32, 32], buildPower: 500, upgradeTo: 'sub_yard_t4', upgradeFrom: 'sub_yard_t2', repairs: true}),
  sub_yard_t4: B({label: 'Submarine yard T4', group: 'factory', under: true, tier: 4, domain: 'water_building', placement: 'water', cost: {m: 21000, e: 265000}, buildTime: 2090, hp: 40000, sight: 220, sonar: 360, footprint: [40, 40], buildPower: 1000, upgradeFrom: 'sub_yard_t3', repairs: true}),
  seaplane_base_t1: B({label: 'Seaplane base', group: 'factory', tier: 1, domain: 'water_building', placement: 'water', cost: {m: 560, e: 4400}, buildTime: 72, hp: 2600, sight: 150, footprint: [16, 16], buildPower: 120, upgradeTo: 'seaplane_base_t2'}),
  seaplane_base_t2: B({label: 'Seaplane base T2', group: 'factory', tier: 2, domain: 'water_building', placement: 'water', cost: {m: 1720, e: 17500}, buildTime: 180, hp: 5800, sight: 180, footprint: [24, 24], buildPower: 250, upgradeTo: 'seaplane_base_t3', upgradeFrom: 'seaplane_base_t1'}),
  seaplane_base_t3: B({label: 'Seaplane base T3', group: 'factory', tier: 3, domain: 'water_building', placement: 'water', cost: {m: 4300, e: 58000}, buildTime: 440, hp: 13500, sight: 220, footprint: [32, 32], buildPower: 500, upgradeFrom: 'seaplane_base_t2'}),
  naval_platform_t1: B({label: 'Naval platform', group: 'factory', tier: 1, domain: 'water_building', placement: 'water', cost: {m: 540, e: 3600}, buildTime: 65, hp: 3400, sight: 140, footprint: [16, 16], buildPower: 120, upgradeTo: 'naval_platform_t2'}),
  naval_platform_t2: B({label: 'Naval platform T2', group: 'factory', tier: 2, domain: 'water_building', placement: 'water', cost: {m: 1660, e: 15000}, buildTime: 175, hp: 7500, sight: 160, footprint: [24, 24], buildPower: 250, upgradeTo: 'naval_platform_t3', upgradeFrom: 'naval_platform_t1'}),
  naval_platform_t3: B({label: 'Naval platform T3', group: 'factory', tier: 3, domain: 'water_building', placement: 'water', cost: {m: 4000, e: 47000}, buildTime: 420, hp: 18000, sight: 200, footprint: [32, 32], buildPower: 500, upgradeTo: 'naval_platform_t4', upgradeFrom: 'naval_platform_t2', repairs: true}),
  naval_platform_t4: B({label: 'Naval platform T4', group: 'factory', tier: 4, domain: 'water_building', placement: 'water', cost: {m: 21000, e: 245000}, buildTime: 2090, hp: 54000, sight: 220, footprint: [40, 40], buildPower: 1000, upgradeFrom: 'naval_platform_t3', repairs: true}),

  // ===== Defences =====
  mg_turret: B({label: 'Machine-gun turret', group: 'defence', tier: 1, range_class: 'short', cost: {m: 65, e: 720}, buildTime: 14, hp: 1100, sight: 140, footprint: [5, 5], placement: 'any',
    weapons: [W('mg', 14, 110, .2, 'gs')]}),
  cannon_turret: B({label: 'Cannon turret', group: 'defence', tier: 1, range_class: 'short', cost: {m: 165, e: 1920}, buildTime: 30, hp: 2600, sight: 170, footprint: [7, 7],
    weapons: [W('cannon', 160, 160, 2.2, 'gs')]}),
  missile_turret: B({label: 'Missile turret (AA)', group: 'defence', tier: 1, range_class: 'short', cost: {m: 100, e: 1560}, buildTime: 22, hp: 1000, sight: 200, footprint: [6, 6], placement: 'any',
    weapons: [W('missile', 110, 220, 1.8, 'a')]}),
  aa_turret: B({label: 'AA gun turret', group: 'defence', tier: 1, range_class: 'short', cost: {m: 55, e: 700}, buildTime: 12, hp: 800, sight: 170, footprint: [4, 4], placement: 'any',
    weapons: [W('flak', 15, 155, .4, 'a', {aoe: 5})], note: 'Cheap close cover. The missile turret reaches much further and hits single planes harder.'}),
  torpedo_launcher: B({label: 'Torpedo launcher', group: 'defence', tier: 1, range_class: 'short', domain: 'water_building', placement: 'water', cost: {m: 200, e: 2150}, buildTime: 30, hp: 1500, sight: 140, sonar: 240, footprint: [7, 9],
    weapons: [W('torpedo', 300, 200, 3, 'su')]}),
  depth_cannon: B({label: 'Depth charge cannon', group: 'defence', tier: 1, range_class: 'short', cost: {m: 230, e: 2600}, buildTime: 36, hp: 2200, sight: 170, sonar: 300, footprint: [7, 7],
    weapons: [W('depth_charge', 260, 250, 3.4, 'u', {aoe: 14, thrown: true})], note: 'Stands on land and throws depth charges far out to sea. Hears submarines with its own sonar. Cannot hit ships or land units.'}),
  heavy_depth_cannon: B({label: 'Heavy depth cannon', group: 'defence', tier: 2, range_class: 'long', cost: {m: 980, e: 13000}, buildTime: 130, hp: 5200, sight: 190, sonar: 520, footprint: [10, 10],
    weapons: [W('depth_charge', 540, 480, 4.2, 'u', {aoe: 18, salvo: 2, thrown: true, minRange: 40})], note: 'Reaches further than a missile submarine and hears it coming. Cannot hit ships or land units.'}),
  heavy_cannon_turret: B({label: 'Heavy cannon turret', group: 'defence', tier: 2, range_class: 'mid', cost: {m: 830, e: 11000}, buildTime: 114, hp: 7000, sight: 220, footprint: [10, 10],
    weapons: [W('cannon', 420, 215, 3, 'gs', {aoe: 6})]}),
  mortar_battery: B({label: 'Mortar battery', group: 'defence', tier: 2, range_class: 'mid', cost: {m: 550, e: 8400}, buildTime: 95, hp: 3500, sight: 180, footprint: [10, 10],
    weapons: [W('artillery', 220, 250, 4, 'gs', {aoe: 16, salvo: 3, minRange: 60})]}),
  flak_battery: B({label: 'Flak battery', group: 'defence', tier: 2, range_class: 'mid', cost: {m: 640, e: 11000}, buildTime: 104, hp: 3600, sight: 260, footprint: [8, 8], placement: 'any',
    weapons: [W('flak', 70, 270, .6, 'a', {aoe: 12})]}),
  long_aa: B({label: 'Long-range AA battery', group: 'defence', tier: 3, range_class: 'long', cost: {m: 2600, e: 52000}, buildTime: 440, hp: 7500, sight: 260, radar: 630, upkeep: {e: 120}, footprint: [12, 12], placement: 'any',
    weapons: [W('missile', 950, 620, 5, 'a', {aoe: 18, salvo: 2, swift: true, energyPerShot: 600})], note: 'Heavy guided missiles that catch bombers long before they reach the base. Has its own radar. Slow to reload: keep flak close by against swarms.'}),
  long_cannon: B({label: 'Long-range cannon', group: 'defence', tier: 2, range_class: 'long', cost: {m: 2950, e: 36000}, buildTime: 360, hp: 6000, sight: 160, footprint: [12, 12],
    weapons: [W('shell', 1100, 340, 7, 'gs', {aoe: 22, energyPerShot: 600, minRange: 90})], note: 'All-round siege gun: heavy shells that crack defences just outside turret range.'}),
  plasma_artillery: B({label: 'Plasma artillery', group: 'defence', tier: 3, range_class: 'long', cost: {m: 9600, e: 115000}, buildTime: 1190, hp: 12000, sight: 180, footprint: [15, 15],
    weapons: [W('plasma', 1800, 700, 4, 'gs', {aoe: 30, energyPerShot: 3000, minRange: 140})], note: 'Steady plasma fire that burns down a whole base from across the front. Slow shells: fast units walk out of the way.'}),
  missile_silo: B({label: 'Strategic missile silo', group: 'defence', tier: 3, range_class: 'global', cost: {m: 6400, e: 85500}, buildTime: 935, hp: 8000, sight: 140, footprint: [15, 15],
    weapons: [W('missile', 12000, GLOBAL, 0, 'gs', {aoe: 120, stockpile: {m: 1500, e: 30000, buildTime: 180}, note: 'each missile is built (stockpiled) before launch'})]}),

  // round-2 defences
  gatling_tower: B({label: 'Gatling tower', group: 'defence', tier: 1, range_class: 'short', cost: {m: 240, e: 2650}, buildTime: 34, hp: 2400, sight: 160, footprint: [4, 4],
    weapons: [W('mg', 9, 130, .07, 'gs')], note: 'Rotary gun: shreds light units, weak against heavy armour at its range.'}),
  wall_segment: B({label: 'Wall segment', group: 'defence', tier: 1, range_class: 'none', cost: {m: 8, e: 0}, buildTime: 2, hp: 2500, sight: 10, footprint: [4, 4], placement: 'land',
    blocksMovement: true, note: 'Cheap armoured block; stops ground units and absorbs direct fire. Chain them into walls.'}),
  naval_mine_field: B({label: 'Naval mine field', group: 'defence', tier: 1, range_class: 'short', domain: 'water_building', placement: 'water', cost: {m: 85, e: 1080}, buildTime: 16, hp: 150, sight: 20, footprint: [10, 10],
    stealth: .9, weapons: [W('depth_charge', 600, 12, 30, 'su', {aoe: 18, trigger: 'proximity', charges: 6})], note: 'Six hidden mines; each detonates once on a passing ship or sub. Revealed by sonar.'}),
  laser_turret: B({label: 'Laser turret', group: 'defence', tier: 2, range_class: 'mid', cost: {m: 540, e: 10000}, buildTime: 95, hp: 3800, sight: 240, footprint: [6, 6],
    weapons: [W('laser', 52, 200, .5, 'gs', {energyPerShot: 20})], note: 'Instant-hit beam, never misses fast units; draws 40 e/s while firing.'}),
  coastal_gun: B({label: 'Coastal gun', group: 'defence', tier: 2, range_class: 'long', placement: 'shore', cost: {m: 1470, e: 17000}, buildTime: 180, hp: 6500, sight: 220, footprint: [8, 8],
    weapons: [W('shell', 500, 360, 5, 'gs', {aoe: 12})], note: 'Shore battery that out-ranges destroyers and cruisers; shells ships and beach landings.'}),
  anti_missile: B({label: 'Anti-missile defence', group: 'defence', tier: 3, range_class: 'area', cost: {m: 2400, e: 47500}, buildTime: 510, hp: 4000, sight: 160, footprint: [10, 10],
    weapons: [W('interceptor', 0, 350, 2, '', {intercepts: ['missile_silo', 'doomsday_silo'], stockpile: {m: 400, e: 12000, buildTime: 60}, note: 'shoots down strategic missiles inside its radius'})],
    note: 'Each stockpiled interceptor destroys one incoming strategic missile within its range; a doomsday missile takes three. Cheaper per shot than the missile it stops.'}),
  shield_generator: B({label: 'Shield generator', group: 'defence', tier: 3, range_class: 'area', cost: {m: 4000, e: 66500}, buildTime: 680, hp: 5000, sight: 160, footprint: [8, 8],
    upkeep: {e: 350}, shield: {radius: 90, hp: 12000, regen: 120, energyUpkeep: 350},
    note: 'Dome that absorbs shells, bombs and plasma; collapses for 20 s when its shield hp hits zero. Does not stop units walking in.'}),

  // long guns, in order: long_cannon (T2 all-round siege) < rapid_howitzer (area saturation) < rail_artillery (one precise shot, kills
  // single heavies) < plasma_artillery (steady base burner) < continental_cannon (T4, crosses the map, few enormous shells)
  rapid_howitzer: B({label: 'Rapid howitzer', group: 'defence', tier: 3, range_class: 'long', cost: {m: 6000, e: 71000}, buildTime: 720, hp: 10000, sight: 170, footprint: [12, 12],
    weapons: [W('artillery', 280, 430, 6, 'gs', {aoe: 18, salvo: 6, spread: 1.6, energyPerShot: 1800, minRange: 110})], note: 'Six barrels fire in sequence: wide saturation that breaks up attack waves, poor against one hard target.'}),
  rail_artillery: B({label: 'Rail artillery', group: 'defence', tier: 3, range_class: 'long', cost: {m: 7600, e: 110000}, buildTime: 980, hp: 9000, sight: 190, footprint: [12, 12],
    weapons: [W('rail', 3200, 550, 9, 'gs', {aoe: 5, velocity: 900, energyPerShot: 2800, minRange: 80})], note: 'Flat, near-instant shot that hits moving targets: hunts titans, super tanks and capital ships. Almost no splash.'}),
  continental_cannon: B({label: 'Continental cannon', group: 'defence', tier: 4, range_class: 'long', cost: {m: 40500, e: 525000}, buildTime: 5250, hp: 45000, sight: 200, footprint: [20, 20], deathAoe: 100,
    weapons: [W('shell', 9000, 1050, 14, 'gs', {aoe: 60, energyPerShot: 16000, minRange: 220})], note: 'Reaches about a kilometre. Every shell levels a block; feed it radar targets and a lot of energy.'}),
  // far: long flight (about 130 m/s), a spread that keeps growing with the distance and no first-strike bonus. Price rises faster than range:
  // 480 m, 950 m, 1700 m, 2700 m. cuttable: anti-missile batteries can shoot the shell down
  lone_howitzer: B({label: 'Lone howitzer', group: 'defence', tier: 2, range_class: 'long', cost: {m: 3400, e: 44000}, buildTime: 420, hp: 4500, sight: 160, footprint: [12, 12],
    weapons: [W('artillery', 1000, 480, 15, 'gs', {far: 1, aoe: 26, energyPerShot: 900, minRange: 130})], note: 'One heavy gun: far reach for little metal, but a slow rate of fire.'}),
  farreach_cannon: B({label: 'Farreach cannon', group: 'defence', tier: 3, range_class: 'long', cost: {m: 17500, e: 230000}, buildTime: 2150, hp: 14000, sight: 180, footprint: [16, 16],
    weapons: [W('shell', 3600, 950, 17, 'gs', {far: 1, aoe: 36, energyPerShot: 8000, minRange: 260})], note: 'Reaches the next base on a large map. Slow, heavy shells that spread wide at full range.'}),
  highspan_cannon: B({label: 'Highspan cannon', group: 'defence', tier: 4, range_class: 'long', cost: {m: 46000, e: 600000}, buildTime: 5900, hp: 48000, sight: 200, footprint: [22, 22], deathAoe: 100, storage: {m: 0, e: 35000},
    weapons: [W('shell', 7000, 1700, 24, 'gs', {far: 1, cuttable: true, aoe: 52, energyPerShot: 30000, minRange: 480})], note: 'For large maps. Needs a lot of energy for every shot and radar to find its targets.'}),
  cataclysm_cannon: B({label: 'Cataclysm cannon', group: 'defence', tier: 4, range_class: 'long', cost: {m: 145000, e: 2100000}, buildTime: 16500, hp: 110000, sight: 220, footprint: [40, 40], deathAoe: 220, upkeep: {e: 1500}, storage: {m: 0, e: 220000},
    weapons: [W('shell', 32000, 6000, 75, 'gs', {far: 1, cuttable: true, aoe: 120, energyPerShot: 200000, minRange: 900})], note: 'The most powerful cannon of all: it reaches everywhere and one shell wipes out a base quarter. Every shot swallows 200,000 energy. Shields and anti-missile batteries can stop the shell.'}),
  worldspan_cannon: B({label: 'Worldspan cannon', group: 'defence', tier: 4, range_class: 'long', cost: {m: 72000, e: 960000}, buildTime: 8900, hp: 65000, sight: 200, footprint: [30, 30], deathAoe: 140, upkeep: {e: 900}, storage: {m: 0, e: 80000},
    weapons: [W('shell', 10000, 2700, 45, 'gs', {far: 1, cuttable: true, aoe: 70, energyPerShot: 70000, minRange: 700})], note: 'The longest gun of all. Needs its own power plants; shields and anti-missile batteries stop its shells.'}),
  apex_turret: B({label: 'Apex turret', group: 'defence', tier: 4, range_class: 'mid', cost: {m: 14500, e: 205000}, buildTime: 2550, hp: 110000, sight: 280, footprint: [16, 16],
    weapons: [W('plasma', 3000, 300, 1.6, 'gs', {aoe: 18, salvo: 2, energyPerShot: 800}), W('laser', 240, 230, .3, 'gs', {energyPerShot: 40}), W('missile', 260, 320, 1.2, 'a', {salvo: 3})], note: 'Anchor of a late base: stops anything short of a T4 assault.'}),
  doomsday_silo: B({label: 'Doomsday silo', group: 'defence', tier: 4, range_class: 'global', cost: {m: 90000, e: 1200000}, buildTime: 9600, hp: 60000, sight: 160, footprint: [24, 24], unique: true, deathAoe: 200, announce: true,
    weapons: [W('doomsday', 60000, GLOBAL, 0, 'gsau', {aoe: 260, minRange: 300, interceptsNeeded: 3, warning: 45, stockpile: {m: 15000, e: 150000, buildTime: 300}, note: 'the ultimate weapon: one missile, built for five minutes, erases a base'})],
    note: 'The final weapon. About 8 minutes to build at 2000 build power plus 5 minutes per missile; every player is warned when it is started and launched.'}),

  // ===== Sensors =====
  sonar_buoy: B({label: 'Sonar buoy', group: 'sensor', tier: 1, domain: 'water_building', placement: 'water', cost: {m: 30, e: 350}, buildTime: 7, hp: 120, sight: 60, sonar: 130, upkeep: {e: 5}, footprint: [4, 4]}),
  advanced_sonar: B({label: 'Advanced sonar', group: 'sensor', tier: 2, domain: 'water_building', placement: 'water', cost: {m: 420, e: 11000}, buildTime: 90, hp: 1500, sight: 140, sonar: 420, reveal: 280, upkeep: {e: 70}, footprint: [8, 8]}),
  radar_jammer: B({label: 'Radar jammer', group: 'sensor', tier: 2, cost: {m: 380, e: 13000}, buildTime: 95, hp: 1200, sight: 100, jammer: {radius: 140}, upkeep: {e: 100}, footprint: [6, 6], note: 'Everything friendly within 140 m disappears from enemy radar.'}),
  long_range_radar: B({label: 'Long-range radar', group: 'sensor', tier: 3, cost: {m: 1800, e: 45000}, buildTime: 420, hp: 4000, sight: 200, radar: 700, upkeep: {e: 250}, footprint: [12, 12], counterJam: .5, note: 'Halves the radius of enemy jammers inside its range.'}),
  deep_sonar_array: B({label: 'Deep sonar array', group: 'sensor', tier: 3, domain: 'water_building', placement: 'water', cost: {m: 1700, e: 42000}, buildTime: 400, hp: 4000, sight: 160, sonar: 750, reveal: 520, upkeep: {e: 230}, footprint: [12, 12]}),
  orbital_network: B({label: 'Orbital network', group: 'sensor', tier: 4, cost: {m: 20000, e: 420000}, buildTime: 4000, hp: 22000, sight: 260, radar: GLOBAL, sonar: GLOBAL, upkeep: {e: 2000}, footprint: [20, 20],
    visionSweep: {radius: 260, period: 28, width: 520, depth: 240, pass: 10, gap: 4, sats: 2}, storage: {m: 0, e: 30000}, scan: {radius: 280, lead: 4, time: 22, cool: 28, e: 20000}, note: 'Whole-map radar and sonar. Two spy satellites cross the map in turn on crossing tracks and show the strip below them. You can aim one at a place: it flies past and shows everything there, even under water and behind jammers.'}),
  air_pad: B({label: 'Air repair pad', group: 'defence', tier: 1, range_class: 'area', cost: {m: 140, e: 1900}, buildTime: 30, hp: 1600, sight: 120, repairPower: 250, footprint: [20, 20], note: 'Four parking places. Aircraft land here and are repaired for a little energy; badly damaged ones come by themselves.'}),
  radar_tower: B({label: 'Radar tower', group: 'sensor', tier: 1, cost: {m: 55, e: 650}, buildTime: 12, hp: 200, sight: 120, radar: 240, upkeep: {e: 20}, footprint: [5, 5]}),
  coastal_sonar: B({label: 'Coastal sonar', group: 'sensor', tier: 1, placement: 'any', cost: {m: 110, e: 1500}, buildTime: 20, hp: 500, sight: 110, sonar: 280, reveal: 160, upkeep: {e: 25}, footprint: [7, 7]}),
  sonar_station: B({label: 'Sonar station', group: 'sensor', tier: 1, domain: 'water_building', placement: 'water', cost: {m: 70, e: 900}, buildTime: 14, hp: 300, sight: 120, sonar: 240, reveal: 120, upkeep: {e: 20}, footprint: [7, 7]}),
  advanced_radar: B({label: 'Advanced radar', group: 'sensor', tier: 2, cost: {m: 400, e: 12000}, buildTime: 90, hp: 1500, sight: 160, radar: 420, upkeep: {e: 80}, footprint: [11, 10]}),

  // ===== Economy =====
  // All tiers of one line cover the same ground: an upgrade always fits, and the same building always has the same size.
  metal_extractor: B({label: 'Metal extractor', group: 'eco', tier: 1, placement: 'node', cost: {m: 50, e: 350}, buildTime: 16, hp: 400, sight: 80, footprint: [8, 8],
    income: {m: 2.5, e: 0}, upkeep: {e: 12}, upgradeTo: 'adv_metal_extractor', rule: 'metal'}),
  adv_metal_extractor: B({label: 'Advanced metal extractor', group: 'eco', tier: 2, placement: 'node', cost: {m: 440, e: 7500}, buildTime: 100, hp: 1800, sight: 100, footprint: [8, 8],
    income: {m: 10, e: 0}, upkeep: {e: 50}, upgradeTo: 'apex_extractor', upgradeFrom: 'metal_extractor', rule: 'metal'}),
  sea_extractor: B({label: 'Underwater extractor', group: 'eco', under: true, tier: 1, placement: 'node', cost: {m: 65, e: 500}, buildTime: 18, hp: 600, sight: 60, footprint: [8, 8],
    income: {m: 2.5, e: 0}, upkeep: {e: 12}, upgradeTo: 'adv_sea_extractor', rule: 'metal', note: 'Stands on the sea floor. Only ships, submarines and the commander can build it.'}),
  adv_sea_extractor: B({label: 'Advanced underwater extractor', group: 'eco', under: true, tier: 2, placement: 'node', cost: {m: 480, e: 8000}, buildTime: 105, hp: 2400, sight: 80, footprint: [8, 8],
    income: {m: 10, e: 0}, upkeep: {e: 50}, upgradeTo: 'apex_sea_extractor', upgradeFrom: 'sea_extractor', rule: 'metal'}),
  apex_sea_extractor: B({label: 'Apex underwater extractor', group: 'eco', under: true, tier: 3, placement: 'node', cost: {m: 2300, e: 36000}, buildTime: 410, hp: 8500, sight: 100, footprint: [8, 8],
    income: {m: 28, e: 0}, upkeep: {e: 180}, upgradeFrom: 'adv_sea_extractor', rule: 'metal'}),
  metal_maker: B({label: 'Metal maker', upgradeTo: 'adv_metal_maker', group: 'eco', tier: 1, placement: 'any', cost: {m: 60, e: 2200}, buildTime: 40, hp: 400, sight: 60, footprint: [8, 8],
    income: {m: 2, e: 0}, upkeep: {e: 100}, convert: {e: 100, m: 2}, rule: 'convert', note: 'Turns 100 energy/s into 2 metal/s; switches itself off below 20% stored energy.'}),
  solar_tracker: B({label: 'Solar tracker', upgradeTo: 'adv_solar', group: 'eco', tier: 1, cost: {m: 90, e: 300}, buildTime: 28, hp: 500, sight: 70, footprint: [12, 12],
    income: {m: 0, e: 40}, trackSpeed: .1, rule: 'solar'}),
  wind_turbine: B({label: 'Wind turbine', upgradeTo: 'adv_wind_turbine', group: 'eco', tier: 1, cost: {m: 50, e: 450}, buildTime: 16, hp: 250, sight: 90, footprint: [12, 12],
    income: {m: 0, e: 36}, yawSpeed: .25, hubHeight: 14, rule: 'wind'}),
  tidal_generator: B({label: 'Tidal generator', group: 'eco', tier: 1, domain: 'water_building', placement: 'water', cost: {m: 80, e: 600}, buildTime: 24, hp: 600, sight: 70, footprint: [8, 8],
    income: {m: 0, e: 26}, rule: 'tidal'}),
  steam_generator: B({label: 'Steam generator', upgradeTo: 'geothermal_plant', group: 'eco', tier: 1, placement: 'vent', cost: {m: 110, e: 900}, buildTime: 30, hp: 700, sight: 80, footprint: [10, 10],
    income: {m: 0, e: 110}, rule: 'vent', note: 'Stands on a steam vent: the smoking holes with an orange ring. Gives the same energy day and night.'}),
  geothermal_plant: B({label: 'Geothermal plant', upgradeFrom: 'steam_generator', group: 'eco', tier: 2, placement: 'vent', cost: {m: 550, e: 9000}, buildTime: 150, hp: 2200, sight: 90, footprint: [10, 10],
    income: {m: 0, e: 300}, deathAoe: 60, rule: 'vent'}),
  fusion_reactor: B({label: 'Fusion reactor', upgradeTo: 'adv_fusion', group: 'eco', tier: 2, placement: 'any', cost: {m: 2600, e: 32000}, buildTime: 380, hp: 4000, sight: 100, footprint: [20, 20],
    income: {m: 0, e: 1000}, storage: {m: 0, e: 2500}, deathAoe: 80, rule: 'flat'}),
  adv_fusion: B({label: 'Advanced fusion reactor', upgradeTo: 'apex_reactor', upgradeFrom: 'fusion_reactor', group: 'eco', tier: 3, placement: 'any', cost: {m: 7600, e: 95000}, buildTime: 1050, hp: 9000, sight: 120, footprint: [20, 20],
    income: {m: 0, e: 2800}, storage: {m: 0, e: 8000}, deathAoe: 130, rule: 'flat'}),
  apex_extractor: B({label: 'Apex extractor', group: 'eco', tier: 3, placement: 'node', cost: {m: 2200, e: 34000}, buildTime: 400, hp: 7000, sight: 120, footprint: [8, 8],
    income: {m: 28, e: 0}, upkeep: {e: 180}, upgradeFrom: 'adv_metal_extractor', rule: 'metal'}),
  adv_metal_maker: B({label: 'Advanced metal maker', upgradeFrom: 'metal_maker', group: 'eco', tier: 2, placement: 'any', cost: {m: 360, e: 14000}, buildTime: 120, hp: 1800, sight: 80, footprint: [8, 8],
    income: {m: 12, e: 0}, upkeep: {e: 500}, convert: {e: 500, m: 12}, rule: 'convert', note: 'Turns 500 energy/s into 12 metal/s (a fifth better than the basic maker); switches itself off below 20% stored energy.'}),
  adv_solar: B({label: 'Advanced solar array', upgradeTo: 'solar_tower', upgradeFrom: 'solar_tracker', group: 'eco', tier: 2, cost: {m: 640, e: 5500}, buildTime: 130, hp: 2200, sight: 80, footprint: [12, 12],
    income: {m: 0, e: 300}, trackSpeed: .12, rule: 'solar'}),
  adv_wind_turbine: B({label: 'Advanced wind turbine', upgradeTo: 'giant_wind_turbine', upgradeFrom: 'wind_turbine', group: 'eco', tier: 2, cost: {m: 350, e: 4000}, buildTime: 100, hp: 1100, sight: 120, footprint: [12, 12],
    income: {m: 0, e: 260}, yawSpeed: .2, hubHeight: 26, rule: 'wind'}),
  solar_tower: B({label: 'Solar tower', upgradeFrom: 'adv_solar', group: 'eco', tier: 3, cost: {m: 2300, e: 24000}, buildTime: 390, hp: 6500, sight: 120, footprint: [12, 12],
    income: {m: 0, e: 1250}, trackSpeed: .12, rule: 'solar', note: 'A field of mirrors aims the sun at a glowing tower. No fuel, no blast when it falls.'}),
  giant_wind_turbine: B({label: 'Giant wind turbine', upgradeFrom: 'adv_wind_turbine', group: 'eco', tier: 3, cost: {m: 1450, e: 17000}, buildTime: 310, hp: 4200, sight: 180, footprint: [12, 12],
    income: {m: 0, e: 1080}, yawSpeed: .15, hubHeight: 34, rule: 'wind'}),
  apex_reactor: B({label: 'Apex reactor', upgradeFrom: 'adv_fusion', group: 'eco', tier: 4, placement: 'any', cost: {m: 36000, e: 360000}, buildTime: 4200, hp: 32000, sight: 150, footprint: [20, 20],
    income: {m: 0, e: 13000}, storage: {m: 0, e: 40000}, deathAoe: 180, rule: 'flat'}),
  adv_energy_storage: B({label: 'Advanced energy storage', upgradeTo: 'grand_energy_storage', upgradeFrom: 'energy_storage', group: 'eco', tier: 2, placement: 'any', cost: {m: 900, e: 9000}, buildTime: 130, hp: 4000, sight: 80, footprint: [10, 10], storage: {m: 0, e: 40000}}),
  grand_energy_storage: B({label: 'Grand energy storage', upgradeTo: 'apex_energy_storage', upgradeFrom: 'adv_energy_storage', group: 'eco', tier: 3, placement: 'any', cost: {m: 3200, e: 34000}, buildTime: 420, hp: 12000, sight: 90, footprint: [10, 10], storage: {m: 0, e: 180000}, deathAoe: 60, note: 'Holds enough for the big energy guns. Blows up when destroyed: keep it away from other buildings.'}),
  apex_energy_storage: B({label: 'Apex energy storage', upgradeFrom: 'grand_energy_storage', group: 'eco', tier: 4, placement: 'any', cost: {m: 11000, e: 120000}, buildTime: 1400, hp: 34000, sight: 100, footprint: [10, 10], storage: {m: 0, e: 700000}, deathAoe: 110, note: 'The largest store of all. Blows up with great force when destroyed.'}),
  adv_metal_storage: B({label: 'Advanced metal storage', upgradeFrom: 'metal_storage', group: 'eco', tier: 2, placement: 'any', cost: {m: 1200, e: 4000}, buildTime: 130, hp: 6000, sight: 80, footprint: [10, 10], storage: {m: 20000, e: 0}}),
  energy_storage: B({label: 'Energy storage', upgradeTo: 'adv_energy_storage', group: 'eco', tier: 1, placement: 'any', cost: {m: 130, e: 1800}, buildTime: 30, hp: 900, sight: 60, footprint: [10, 10], storage: {m: 0, e: 6000}}),
  metal_storage: B({label: 'Metal storage', upgradeTo: 'adv_metal_storage', group: 'eco', tier: 1, placement: 'any', cost: {m: 180, e: 1200}, buildTime: 30, hp: 1500, sight: 60, footprint: [10, 10], storage: {m: 3000, e: 0}})
};

// factory products: what each tier adds; every tier keeps the lower tiers' products.
const PRODUCTS = {
  bot_lab: [['builder_bot', 'assault_bot', 'rocket_bot', 'flak_bot'], ['adv_builder_bot', 'heavy_bot', 'missile_bot', 'sniper_bot', 'laser_bot'], ['aa_walker', 'titan'], ['apex_walker']],
  tank_factory: [['builder_vehicle', 'scout_car', 'light_tank', 'laser_buggy', 'aa_buggy', 'aa_vehicle'], ['adv_builder_vehicle', 'main_tank', 'heavy_tank', 'flak_tank', 'hover_tank', 'amphibious_tank', 'artillery_vehicle', 'rocket_artillery', 'radar_vehicle', 'sonar_vehicle', 'jammer_vehicle'],
    ['heavy_hover_tank', 'heavy_amphibious_tank', 'super_tank', 'aa_tank', 'beam_tank', 'siege_artillery', 'march_artillery'], ['land_dreadnought']],
  airfield: [['builder_plane', 'fighter', 'bomber', 'light_gunship', 'torpedo_plane'], ['adv_builder_plane', 'radar_plane', 'strike_fighter', 'medium_gunship'], ['super_fighter', 'stealth_bomber', 'heavy_bomber', 'heavy_gunship', 'laser_gunship'], ['sky_fortress']],
  seaplane_base: [['patrol_seaplane', 'float_fighter'], ['sonar_plane', 'torpedo_seaplane'], ['flying_boat', 'wave_skimmer']],
  sub_yard: [['builder_sub', 'attack_sub'], ['adv_builder_sub', 'hunter_sub', 'missile_sub'], ['heavy_sub'], ['apex_sub', 'nuclear_sub']],
  naval_platform: [['builder_boat', 'patrol_boat', 'sonar_boat', 'aa_boat'], ['adv_builder_boat', 'destroyer', 'laser_boat', 'cruiser'], ['carrier', 'battleship', 'artillery_ship'], ['flagship']]
};
for (const [fam, adds] of Object.entries(PRODUCTS)) { const all = []; adds.forEach((a, i) => { all.push(...a); DEFS[`${fam}_t${i + 1}`].produces = [...all]; }); }

// What stands in the water is its own list: underwater extractors, tidal and fusion power, stores and makers, a few guns, torpedoes, mines and sonar.
// Everything else belongs on dry land. Only ships, submarines and the commander build in the water (rule: wetBuilder in play_sim.js).
export const FLOATING = [...SEA1, ...SEA2]; for (const id of FLOATING) { DEFS[id].placement = 'any'; DEFS[id].floats = true; }
for (const id of ['mg_turret', 'aa_turret', 'coastal_sonar']) DEFS[id].placement = 'land';
export const SEA_TWIN = {metal_extractor: 'sea_extractor', adv_metal_extractor: 'adv_sea_extractor', apex_extractor: 'apex_sea_extractor'};
// the naval engineers build everything of the higher tiers that stands in the water or at its edge
for (const b of ['adv_builder_boat', 'adv_builder_sub']) DEFS[b].buildsByTier = byTier([], [...ECO2W, ...WDEF2, ...SEA2, 'coastal_gun'], [...ECO3W, ...WDEF3], [...ECO4]);
// every engineer can found a new factory, the same ones its cheaper colleague can
for (const [b, list] of Object.entries({adv_builder_bot: [...FAC1, 'naval_platform_t1'], adv_builder_vehicle: [...FAC1, 'naval_platform_t1'], adv_builder_plane: [...FAC1, 'naval_platform_t1'], adv_builder_boat: FAC1W, adv_builder_sub: FAC1W})) DEFS[b].buildsByTier = {...DEFS[b].buildsByTier, 1: [...(DEFS[b].buildsByTier[1] || []), ...list]};

// flat `builds` lists (spec) from buildsByTier; commanders inherit the lower tiers' lists.
for (const [id, d] of Object.entries(DEFS)) {
  if (!d.buildsByTier) continue;
  if (d.upgradeFrom) { const p = DEFS[d.upgradeFrom]; for (const t of TIERS) d.buildsByTier[t] = [...new Set([...(p.buildsByTier[t] || []), ...d.buildsByTier[t]])]; }
  d.builds = [...new Set(TIERS.flatMap(t => d.buildsByTier[t]))];
}
for (const d of Object.values(DEFS)) {
  d.buildTime = Math.round(d.buildTime * 100);
  for (const w of d.weapons || []) if (w.stockpile) w.stockpile.buildTime = Math.round(w.stockpile.buildTime * 100);
}
for (const d of Object.values(DEFS)) { if (d.radar == null) d.radar = 0; if (d.sonar == null) d.sonar = 0; d.reveal ??= 0; d.weapons ??= []; }

// ---------- factions ----------
// Small raw differences (about ±10%), applied by stat(). Economy buildings and factories cost the same for both sides.
// The real difference is `perks`: one perk per side in each of the six AREAS, meant to be worth the same.
//   by: 'data' = already inside stat(), the game needs no extra code · 'game' = the simulation applies the numbers.
export const AREAS = {armour: 'Armour', attack: 'Attack', economy: 'Economy', building: 'Building', sensors: 'Sensors', signature: 'Signature'};
export const FACTION = {
  a: {name: 'Argan', color: '#4f7fc4', motto: 'Hold', hp: 1.08, cost: 1.04, buildTime: 1.03, speed: .94, turn: .92, range: 1.04, seaRange: 1.0, seaHp: 1.04, dmg: 1.0, sight: 1.0, radar: 1.0, sonar: 1.0,
    ecoHp: 1.08, ecoBuildTime: 1.0, storage: 1.0, stealth: 0, earlyAA: 1,
    summary: 'Rewards standing your ground: units that hold a position hit from further away and take less damage.',
    perks: [
      {id: 'dug_in', area: 'armour', name: 'Dug In', by: 'game', holdTime: 3, reduction: .15, text: 'Units that stand still for 3 s take 15% less damage.'},
      {id: 'steady_aim', area: 'attack', name: 'Steady Aim', by: 'game', holdTime: 3, rangeMult: 1.1, text: 'Units that stand still for 3 s gain 10% weapon range.'},
      {id: 'deep_veins', area: 'economy', name: 'Deep Veins', by: 'game', rampTime: 480, maxBonus: .16, text: 'Extractors dig deeper: their output climbs to +16% over 8 minutes.'},
      {id: 'masonry', area: 'building', name: 'Living Masonry', by: 'game', quietTime: 8, regenFrac: .005, text: 'Buildings left alone for 8 s mend 0.5% of their hit points per second.'},
      {id: 'long_watch', area: 'sensors', name: 'Long Watch', by: 'data', radarMult: 1.25, sonarMult: 1.25, text: 'Radar and sonar reach 25% further.'},
      {id: 'early_dome', area: 'signature', name: 'Strong Dome', by: 'data', shieldHpMult: 1.35, shieldRegenMult: 1.4, shieldCostMult: .7, text: 'Shield generators cost 30% less, hold 35% more and recharge 40% faster.'}
    ]},
  v: {name: 'Cavex', color: '#c63c3c', motto: 'Strike', hp: .94, cost: .95, buildTime: .97, speed: 1.08, turn: 1.1, range: .96, seaRange: 1.0, seaHp: .98, // open water has no cover on the way in: a smaller gap for ships
     dmg: 1.0, sight: 1.0, radar: 1.0, sonar: 1.0,
    ecoHp: .93, ecoBuildTime: 1.0, storage: 1.0, stealth: 0, earlyAA: 1.35, // light hulls, so tier 1 anti-air makes up for it with harder hits at shorter reach
   
    summary: 'Rewards staying on the move: units dodge slow shells, open fights hard and live off what they destroy.',
    perks: [
      {id: 'slipstream', area: 'armour', name: 'Slipstream', by: 'game', minSpeedFrac: .6, reduction: .2, types: ['cannon', 'shell', 'artillery', 'plasma', 'bomb', 'rocket'], text: 'Units moving at 60% speed or more take 20% less damage from shells, plasma, rockets and bombs.'},
      {id: 'first_blood', area: 'attack', name: 'First Blood', by: 'game', quietTime: 6, dmgMult: 1.5, text: 'After 6 s out of combat, the first hit deals 50% more damage.'},
      {id: 'scavengers', area: 'economy', name: 'Scavengers', by: 'game', reclaimMult: 1.5, killShare: .15, text: 'Wrecks give 50% more metal, and every kill pays 15% of its metal price.'},
      {id: 'quick_rise', area: 'building', name: 'Quick Rise', by: 'game', factoryPowerMult: 1.15, recycleFrac: .75, text: 'Factories work 15% faster, and any building can be recycled for 75% of its metal.'},
      {id: 'low_signature', area: 'sensors', name: 'Low Signature', by: 'game', detectMult: .8, text: 'Enemy radar and sonar spot units only at 80% of their normal reach.'},
      {id: 'skimmers', area: 'signature', name: 'Skimmers', by: 'game', boostMult: 1.4, boostTime: 8, hover: ['scout_car', 'main_tank'], text: 'Scout cars and main tanks hover over water, and new units leave the factory 40% faster for 8 s.'}
    ]}
};
// Perk of one side in one area (or by perk id); null if that side does not have it.
export const perk = (faction, key) => FACTION[faction]?.perks.find(p => p.area === key || p.id === key) || null;
// Per-faction tweaks on top of the multipliers (design identity, kept small).
export const FACTION_OVERRIDES = {
  a: {main_tank: {note: 'Tracked, sloped armour.'}},
  v: Object.fromEntries(perk('v', 'skimmers').hover.map(id => [id, {domain: 'hover', note: 'Hover hull: crosses water.'}]))
};

const clone = o => JSON.parse(JSON.stringify(o));
const r = (x, d = 0) => { const k = Math.pow(10, d); return Math.round(x * k) / k; };
// Final stats for one faction. Returns a fresh object (safe to mutate).
export function stat(id, faction = 'a') {
  const base = DEFS[id]; if (!base) return null;
  const F = FACTION[faction] || FACTION.a, d = clone(base), eco = base.group === 'eco';
  d.id = id; d.faction = faction;
  // economy buildings and factories cost the same for both sides, so tech timing and income stay equal
  const fixedCost = eco || base.group === 'factory';
  if (eco) { d.hp = r(d.hp * F.ecoHp); d.buildTime = r(d.buildTime * F.ecoBuildTime); }
  else {
    const sea = base.domain === 'sea' || base.domain === 'sub';
    d.hp = r(d.hp * (sea ? F.seaHp : F.hp));
    if (!fixedCost) { d.cost = {m: r(d.cost.m * F.cost), e: r(d.cost.e * F.cost / 10) * 10}; d.buildTime = r(d.buildTime * F.buildTime); }
    if (d.speed) d.speed = r(d.speed * F.speed, 1);
    if (d.turn) d.turn = r(d.turn * F.turn, 2);
    d.sight = r(d.sight * F.sight);
    const watch = perk(faction, 'long_watch'), rk = F.radar * (watch?.radarMult || 1), sk = F.sonar * (watch?.sonarMult || 1);
    if (d.radar && d.radar < GLOBAL) d.radar = r(d.radar * rk);
    if (d.sonar && d.sonar < GLOBAL) d.sonar = r(d.sonar * sk);
    if (base.group === 'factory') d.buildPower = r(d.buildPower * (perk(faction, 'quick_rise')?.factoryPowerMult || 1));
    const rg = sea ? F.seaRange : F.range;
    for (const w of d.weapons) { if (w.range < GLOBAL) { w.range = r(w.range * rg); if (w.minRange) w.minRange = r(w.minRange * rg); } w.dmg = r(w.dmg * F.dmg * (base.tier === 1 && w.air && !w.ground && !w.sea && base.domain !== 'air' ? F.earlyAA : 1)); }
  }
  if (d.storage) d.storage = {m: r(d.storage.m * F.storage), e: r(d.storage.e * F.storage)};
  if (d.jammer) d.jammer = {radius: r(d.jammer.radius * F.radar)};
  if (d.shield && !eco) {
    const k = perk(faction, 'early_dome');
    d.shield = {...d.shield, hp: r(d.shield.hp * (k?.shieldHpMult || 1)), regen: r(d.shield.regen * (k?.shieldRegenMult || 1))};
    if (k) { d.cost = {m: r(d.cost.m * k.shieldCostMult), e: r(d.cost.e * k.shieldCostMult / 10) * 10}; }
  }
  Object.assign(d, FACTION_OVERRIDES[faction]?.[id] || {});
  if (d.stealth === true) d.stealth = F.stealth;
  return d;
}
export const IDS = Object.keys(DEFS);
export const dps = (d) => (d.weapons || []).reduce((s, w) => s + (w.reload ? w.dmg * (w.salvo || 1) / w.reload : 0), 0);
export const maxRange = (d) => Math.max(0, ...(d.weapons || []).map(w => w.range));

// ---------- build flow ----------
// seconds and per-second drain when `bp` build power works on `id`.
export function buildRate(id, faction = 'a', bp = 100) {
  const d = stat(id, faction); if (!d || !d.buildTime) return {seconds: 0, m: 0, e: 0};
  const seconds = d.buildTime / Math.max(1, bp);
  return {seconds, m: d.cost.m / seconds, e: d.cost.e / seconds};
}
// Highest tech tier a player has = max tier of their commander and factories. Builders may only start items of tier <= this.
export function techTier(ownedIds) { return Math.max(1, ...ownedIds.map(i => (DEFS[i]?.group === 'factory' || DEFS[i]?.group === 'commander') ? DEFS[i].tier : 1)); }
export function canBuild(builderId, itemId, tier) { const b = DEFS[builderId]; return !!b && (b.builds || b.produces || []).includes(itemId) && (DEFS[itemId]?.tier || 1) <= tier; }

// One flow-economy step. res = {m,e,mMax,eMax}; producers = [{m,e}] (already multiplied by the rules);
// consumers = [{e}] upkeep; jobs = [{id, faction, bp, progress 0..1}]. Shortfalls slow every job equally (stall).
export function economyTick(res, producers, consumers, jobs, dt) {
  let mIn = 0, eIn = 0, eUp = 0;
  for (const p of producers) { mIn += p.m || 0; eIn += p.e || 0; }
  for (const c of consumers) eUp += c.e || 0;
  let mWant = 0, eWant = 0;
  const rates = jobs.map(j => { const q = buildRate(j.id, j.faction, j.bp); mWant += q.m; eWant += q.e; return q; });
  const mAvail = res.m + mIn * dt, eAvail = res.e + (eIn - eUp) * dt;
  const f = Math.max(0, Math.min(1, mWant ? mAvail / (mWant * dt) : 1, eWant ? eAvail / (eWant * dt) : 1));
  const done = [];
  jobs.forEach((j, i) => { if (!rates[i].seconds) return; j.progress = Math.min(1, j.progress + f * dt / rates[i].seconds); if (j.progress >= 1) done.push(j); });
  const mOut = mWant * f, eOut = eWant * f + eUp;
  res.m = Math.max(0, Math.min(res.mMax, res.m + (mIn - mOut) * dt));
  res.e = Math.max(0, Math.min(res.eMax, res.e + (eIn - eOut) * dt));
  Object.assign(res, {mIn, mOut, eIn, eOut, stall: 1 - f});
  return done;
}

// ---------- resource rules ----------
// Map metal kinds: 'everywhere' = every tile (land, shore, sea floor) is metal; 'rich' = many nodes;
// 'nodes' = normal; 'scarce' = few, richer nodes.
export const MAP_METAL = {
  everywhere: {label: 'Metal everywhere', onNode: 1.0, offNode: 1.0, blurb: 'The whole map is metal, sea and shore included. Extractors work anywhere at full output.'},
  rich: {label: 'Rich nodes', onNode: 1.0, offNode: .15, blurb: 'Many nodes. Off-node extractors scrape 15%.'},
  nodes: {label: 'Metal nodes', onNode: 1.0, offNode: .1, blurb: 'Standard nodes. Off-node extractors make only 10%.'},
  scarce: {label: 'Scarce nodes', onNode: 1.3, offNode: .05, blurb: 'Few nodes, but each is 30% richer. Off-node is nearly useless (5%).'}
};
// Multiplier on an extractor's income.
//  metalYield(mapKind, onNode:boolean, richness = node amount 0..1+)  or
//  metalYield(mapKind, metalAt:number)  where metalAt = maps.metalAt(x,z) 0..1 (1 = centre of a standard node).
export function metalYield(mapKind, onNode, richness = 1) {
  const k = MAP_METAL[mapKind] || MAP_METAL.nodes;
  if (typeof onNode === 'number') {
    const m = Math.max(0, Math.min(1.5, onNode));
    if (mapKind === 'everywhere') return k.onNode * (.85 + .15 * Math.min(1, m));
    const s = Math.max(0, Math.min(1, (m - .25) / .45)), sm = s * s * (3 - 2 * s);
    return k.offNode + (k.onNode * Math.max(.5, Math.min(1.3, m)) - k.offNode) * sm;
  }
  if (mapKind === 'everywhere') return k.onNode * (.85 + .15 * Math.max(0, Math.min(1, richness)));
  return onNode ? k.onNode * Math.max(.2, richness) : k.offNode;
}

// Sun: dayFrac 0 = midnight, .25 sunrise (east, +x), .5 noon (−z), .75 sunset (west, −x).
// Azimuth uses the same convention as a model yaw: horizontal direction (sin az, 0, cos az).
export function sunAt(dayFrac, maxElevDeg = 65) {
  const az = Math.PI / 2 + (dayFrac - .25) * Math.PI * 2;
  const elev = maxElevDeg * Math.PI / 180 * Math.sin((dayFrac - .25) * Math.PI * 2);
  return {az, elev};
}
export const dirFrom = (az, elev) => [Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev)];
// Cosine between a panel normal (azimuth/elevation it faces) and the sun, 0..1.
export function panelAlign(pAz, pElev, sAz, sElev) {
  const a = dirFrom(pAz, pElev), b = dirFrom(sAz, sElev);
  return Math.max(0, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
}
// Move a tracker one step toward the sun (rad/s), returns new {az, elev}. At night it stows flat (elev 90° = facing up).
export function trackStep(cur, sAz, sElev, dt, speed = .1) {
  const tgtE = sElev > 0 ? sElev : Math.PI / 2, tgtA = sElev > 0 ? sAz : cur.az;
  let da = ((tgtA - cur.az + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const s = speed * dt;
  return {az: cur.az + Math.max(-s, Math.min(s, da)), elev: cur.elev + Math.max(-s, Math.min(s, tgtE - cur.elev))};
}
// Fraction of peak solar output (0..1). elev = sun elevation (rad), align = panelAlign() 0..1, clouds 0..1.
// Uses an air-mass model: low sun passes through more atmosphere, so dawn/dusk light is weak even when aligned.
// The moon feeds the panels too: SOLAR_NIGHT of the peak at dusk and dawn, a tenth more when it stands high. A solar base slows at night but never stalls.
export const SOLAR_NIGHT = .25;
export function solarOutput(elev, align = 1, clouds = 0) {
  const moon = SOLAR_NIGHT + .1 * Math.max(0, Math.sin(-elev)); // moonlight: a small steady flow, a little more while the moon stands high
  if (elev <= 0) return moon;
  const am = 1 / Math.max(.05, Math.sin(elev));
  const beam = Math.pow(.7, Math.pow(am, .678)) / .7;
  const diffuse = .1 * Math.sin(elev);
  return Math.max(SOLAR_NIGHT, Math.min(1, (beam * (1 - .75 * clouds)) * Math.max(0, align) + diffuse * (1 + clouds)));
}

// Wind: dir = direction the wind blows TOWARD (rad, model yaw convention), strength 0..1.
// Turbines face upwind: best yaw = dir + PI. align = cos(yaw error) 0..1.
export function windAt(t, base = {dir: 0, strength: .6}) {
  const dir = base.dir + .5 * Math.sin(t * .021) + .25 * Math.sin(t * .057 + 1.3);
  const gust = .18 * Math.sin(t * .13) + .1 * Math.sin(t * .41 + 2) + .06 * Math.sin(t * 1.7);
  return {dir, strength: Math.max(0, Math.min(1.2, base.strength * (1 + gust)))};
}
export const turbineYaw = windDir => windDir + Math.PI;
export function turbineAlign(yaw, windDir) { return Math.max(0, Math.cos(yaw - turbineYaw(windDir))); }
// Wind power rules: higher ground = faster wind (power-law shear, alpha 0.2). Cut-in 0.15, rated 0.75, cut-out 1.15
// (storm gusts make turbines feather and stop). Yaw misalignment costs cos² of the error.
export const WIND = {cutIn: .15, rated: .75, cutOut: 1.15, shear: .2, hub: 14};
export function windSpeedAt(strength, height = 0) { return strength * Math.pow((WIND.hub + Math.max(0, height)) / WIND.hub, WIND.shear); }
export function windOutput(strength, align = 1, height = 0) {
  const v = windSpeedAt(strength, height);
  if (v < WIND.cutIn || v > WIND.cutOut) return 0;
  const p = Math.min(1, (sq(v) - sq(WIND.cutIn)) / (sq(WIND.rated) - sq(WIND.cutIn)));
  return Math.max(0, p * sq(Math.max(0, align)));
}
// Tidal: steady with a slow tide cycle (0.8..1.0).
export function tidalOutput(t = 0) { return .9 + .1 * Math.sin(t * Math.PI * 2 / 240); }

// Income of one economy building, given its environment. env = {mapKind, onNode, richness, sunElev, align, clouds, wind, windAlign, height, t, onVent}
export function incomeOf(id, faction, env = {}) {
  const d = DEFS[id]; if (!d?.income) return {m: 0, e: 0};
  const i = d.income;
  switch (d.rule) {
    case 'metal': return {m: i.m * metalYield(env.mapKind || 'nodes', env.onNode ?? true, env.richness ?? 1), e: 0};
    case 'solar': return {m: 0, e: i.e * solarOutput(env.sunElev ?? .9, env.align ?? 1, env.clouds ?? 0)};
    case 'wind': return {m: 0, e: i.e * windOutput(env.wind ?? .6, env.windAlign ?? 1, env.height ?? 0)};
    case 'tidal': return {m: 0, e: i.e * tidalOutput(env.t ?? 0)};
    case 'vent': return {m: 0, e: env.onVent === false ? 0 : i.e};
    case 'convert': return {m: i.m, e: 0};
    default: return {m: i.m || 0, e: i.e || 0};
  }
}
// Caps for a set of owned building/commander ids.
export function storageCaps(ownedIds, faction = 'a') {
  let m = BASE_STORAGE.m, e = BASE_STORAGE.e;
  for (const id of ownedIds) { const s = stat(id, faction)?.storage; if (s) { m += s.m; e += s.e; } }
  return {mMax: m, eMax: e};
}
// Validation helper for agents: list roster ids missing here.
export function missing(ids) { return ids.filter(i => !DEFS[i]); }
