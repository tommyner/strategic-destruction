// Steel Horizon economy and tech data. Owned by the economy agent.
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
//                  flak laser rail plasma beam depth_charge. Targets: air / ground / sea / sub booleans.
export const GLOBAL = 99999;
export const START = {m: 1000, e: 1000, mMax: 1000, eMax: 1000}; // commander storage included in the caps
export const BASE_STORAGE = {m: 0, e: 0}; // caps come from commander + storage buildings
export const TIER_NAMES = {1: 'Tier 1 · Field', 2: 'Tier 2 · Advanced', 3: 'Tier 3 · Experimental'};

// ---------- weapon helper ----------
// W(type, dmg, range, reload, targets 'gsa' = ground/sea/air/u(sub), extra)
function W(type, dmg, range, reload, tg = 'gs', x = {}) {
  return {type, dmg, range, reload, ground: tg.includes('g'), sea: tg.includes('s'), air: tg.includes('a'), sub: tg.includes('u'), ...x};
}
const U = (o) => ({kind: 'unit', ...o});
const B = (o) => ({kind: 'building', domain: 'building', placement: 'land', ...o});

// ---------- build lists ----------
const ECO1 = ['metal_extractor', 'metal_maker', 'solar_tracker', 'wind_turbine', 'energy_storage', 'metal_storage'];
const ECO1W = ['metal_extractor', 'tidal_generator', 'energy_storage', 'metal_storage', 'metal_maker'];
const ECO2 = ['adv_metal_extractor', 'geothermal_plant', 'fusion_reactor'];
const ECO3 = ['adv_fusion'];
const DEF1 = ['mg_turret', 'gatling_tower', 'cannon_turret', 'missile_turret', 'wall_segment', 'radar_tower'];
const DEF2 = ['heavy_cannon_turret', 'laser_turret', 'mortar_battery', 'flak_battery', 'coastal_gun', 'long_cannon', 'advanced_radar'];
const DEF3 = ['plasma_artillery', 'missile_silo', 'anti_missile', 'shield_generator', 'satellite_uplink'];
const FAC1 = ['bot_lab_t1', 'tank_factory_t1', 'airfield_t1'];
const FAC1W = ['harbor_t1', 'sub_yard_t1', 'naval_platform_t1'];
const WDEF1 = ['torpedo_launcher', 'naval_mine_field', 'sonar_station'];
const byTier = (t1, t2 = [], t3 = []) => ({1: t1, 2: t2, 3: t3});

// ---------- DEFS ----------
export const DEFS = {
  // ===== Commanders (upgrade in place, cannot be built) =====
  commander_t1: U({label: 'Commander', group: 'commander', domain: 'land', tier: 1, cost: {m: 0, e: 0}, buildTime: 0, hp: 3500, speed: 4.5, turn: 1.6, sight: 180, radar: 0,
    buildPower: 300, income: {m: 1.5, e: 20}, storage: {m: 1000, e: 1000}, upgradeTo: 'commander_t2', unique: true, deathAoe: 160,
    weapons: [W('cannon', 60, 140, 1.0, 'gs'), W('beam', 2000, 80, 12, 'gs', {energyPerShot: 600, note: 'signature disintegrator'})],
    buildsByTier: byTier([...ECO1, ...ECO1W.filter(x => !ECO1.includes(x)), ...DEF1, ...WDEF1, ...FAC1, ...FAC1W])}),
  commander_t2: U({label: 'Commander Mk II', group: 'commander', domain: 'land', tier: 2, cost: {m: 2500, e: 25000}, buildTime: 450, hp: 7000, speed: 4.2, turn: 1.5, sight: 220, radar: 300,
    buildPower: 450, income: {m: 3, e: 40}, storage: {m: 1500, e: 1500}, upgradeTo: 'commander_t3', upgradeFrom: 'commander_t1', unique: true, deathAoe: 200,
    weapons: [W('cannon', 120, 160, 1.0, 'gs'), W('missile', 90, 200, 2, 'a'), W('beam', 3000, 90, 10, 'gs', {energyPerShot: 800})],
    buildsByTier: byTier([], [...ECO2, ...DEF2])}),
  commander_t3: U({label: 'Commander Mk III', group: 'commander', domain: 'land', tier: 3, cost: {m: 8000, e: 90000}, buildTime: 1350, hp: 14000, speed: 4.0, turn: 1.4, sight: 260, radar: 600,
    buildPower: 700, income: {m: 6, e: 80}, storage: {m: 2500, e: 2500}, upgradeFrom: 'commander_t2', unique: true, deathAoe: 260,
    weapons: [W('plasma', 450, 220, 2.2, 'gs', {aoe: 12}), W('missile', 150, 240, 1.6, 'a'), W('beam', 5000, 110, 8, 'gs', {energyPerShot: 1000})],
    buildsByTier: byTier([], [], [...ECO3, ...DEF3])}),

  // ===== Robots (bot lab) =====
  builder_bot: U({label: 'Builder robot', group: 'builder', domain: 'land', tier: 1, cost: {m: 120, e: 1200}, buildTime: 40, hp: 600, speed: 5.5, turn: 2.6, sight: 110, buildPower: 100,
    weapons: [], buildsByTier: byTier([...ECO1, ...DEF1, ...FAC1, 'harbor_t1'], [...ECO2, ...DEF2], [...ECO3, 'plasma_artillery', 'anti_missile', 'shield_generator'])}),
  assault_bot: U({label: 'Assault robot', group: 'robot', domain: 'land', tier: 1, cost: {m: 60, e: 700}, buildTime: 15, hp: 420, speed: 6.5, turn: 3.0, sight: 120,
    weapons: [W('mg', 12, 95, .25, 'gs')]}),
  rocket_bot: U({label: 'Rocket robot (AA)', group: 'robot', domain: 'land', tier: 1, cost: {m: 90, e: 1000}, buildTime: 20, hp: 380, speed: 6, turn: 2.8, sight: 130,
    weapons: [W('missile', 90, 170, 2.2, 'a')]}),
  heavy_bot: U({label: 'Heavy robot', group: 'robot', domain: 'land', tier: 2, cost: {m: 320, e: 4500}, buildTime: 60, hp: 2200, speed: 4.5, turn: 2.0, sight: 140,
    weapons: [W('cannon', 140, 130, 1.6, 'gs'), W('rocket', 70, 150, 3, 'gs', {salvo: 2})]}),
  sniper_bot: U({label: 'Sniper robot', group: 'robot', domain: 'land', tier: 2, cost: {m: 300, e: 8000}, buildTime: 90, hp: 550, speed: 5, turn: 2.2, sight: 200,
    weapons: [W('rail', 1200, 280, 9, 'gs')]}),
  titan: U({label: 'Titan walker', group: 'robot', domain: 'land', tier: 3, cost: {m: 9000, e: 120000}, buildTime: 1500, hp: 40000, speed: 3.2, turn: 1.0, sight: 260, deathAoe: 120,
    weapons: [W('plasma', 900, 220, 3, 'gs', {aoe: 20}), W('beam', 400, 160, 1.5, 'gs'), W('missile', 150, 240, 1.2, 'a')]}),

  // ===== Vehicles (tank factory) =====
  builder_vehicle: U({label: 'Builder vehicle', group: 'builder', domain: 'land', tier: 1, cost: {m: 140, e: 1500}, buildTime: 45, hp: 1000, speed: 7, turn: 1.6, sight: 120, buildPower: 130,
    weapons: [], buildsByTier: byTier([...ECO1, ...DEF1, ...FAC1, 'harbor_t1'], [...ECO2, ...DEF2], [...ECO3, ...DEF3])}),
  scout_car: U({label: 'Scout car', group: 'vehicle', domain: 'land', tier: 1, cost: {m: 35, e: 400}, buildTime: 8, hp: 220, speed: 18, turn: 2.8, sight: 260,
    weapons: [W('mg', 6, 80, .15, 'gs')]}),
  light_tank: U({label: 'Light tank', group: 'vehicle', domain: 'land', tier: 1, cost: {m: 110, e: 900}, buildTime: 20, hp: 900, speed: 10, turn: 1.8, sight: 140,
    weapons: [W('cannon', 65, 115, 1.4, 'gs')]}),
  aa_vehicle: U({label: 'Anti-air vehicle', group: 'vehicle', domain: 'land', tier: 1, cost: {m: 120, e: 1100}, buildTime: 22, hp: 700, speed: 9, turn: 1.8, sight: 150,
    weapons: [W('flak', 40, 190, .8, 'a', {aoe: 8})]}),
  main_tank: U({label: 'Main battle tank', group: 'vehicle', domain: 'land', tier: 2, cost: {m: 260, e: 3000}, buildTime: 45, hp: 2400, speed: 8, turn: 1.4, sight: 150,
    weapons: [W('cannon', 180, 140, 1.8, 'gs')]}),
  heavy_tank: U({label: 'Heavy tank', group: 'vehicle', domain: 'land', tier: 2, cost: {m: 480, e: 6500}, buildTime: 75, hp: 4500, speed: 5.5, turn: 1.0, sight: 150,
    weapons: [W('cannon', 320, 160, 2.6, 'gs'), W('mg', 10, 90, .2, 'gs')]}),
  artillery_vehicle: U({label: 'Howitzer', group: 'artillery', domain: 'land', tier: 2, cost: {m: 380, e: 4200}, buildTime: 60, hp: 1200, speed: 6, turn: 1.2, sight: 130,
    weapons: [W('artillery', 240, 420, 5, 'gs', {aoe: 12, minRange: 60})]}),
  rocket_artillery: U({label: 'Rocket artillery', group: 'artillery', domain: 'land', tier: 2, cost: {m: 420, e: 5000}, buildTime: 65, hp: 1100, speed: 7.5, turn: 1.4, sight: 130,
    weapons: [W('rocket', 80, 340, 14, 'gs', {aoe: 8, salvo: 8, minRange: 50})]}),
  super_tank: U({label: 'Super tank', group: 'vehicle', domain: 'land', tier: 3, cost: {m: 4200, e: 50000}, buildTime: 700, hp: 22000, speed: 3.6, turn: .7, sight: 200, deathAoe: 60,
    weapons: [W('cannon', 700, 200, 2.4, 'gs', {salvo: 2, aoe: 6}), W('flak', 60, 220, .8, 'a', {aoe: 10}), W('mg', 14, 110, .15, 'gs')]}),
  siege_artillery: U({label: 'Siege artillery', group: 'artillery', domain: 'land', tier: 3, cost: {m: 3800, e: 60000}, buildTime: 800, hp: 7000, speed: 2.5, turn: .5, sight: 160, deployTime: 4,
    weapons: [W('artillery', 1500, 900, 12, 'gs', {aoe: 30, minRange: 150})]}),

  // ===== Aircraft (airfield) =====
  builder_plane: U({label: 'Builder aircraft', group: 'builder', domain: 'air', tier: 1, cost: {m: 160, e: 4000}, buildTime: 60, hp: 300, speed: 30, turn: 2.0, sight: 160, buildPower: 70,
    weapons: [], buildsByTier: byTier([...ECO1, 'tidal_generator', ...DEF1, 'sonar_station', 'airfield_t1'], [...ECO2, ...DEF2], [...ECO3, 'satellite_uplink', 'shield_generator'])}),
  fighter: U({label: 'Fighter jet', group: 'aircraft', domain: 'air', tier: 1, cost: {m: 100, e: 2400}, buildTime: 30, hp: 300, speed: 70, turn: 2.2, sight: 200,
    weapons: [W('missile', 70, 160, 1.2, 'a')]}),
  bomber: U({label: 'Bomber', group: 'aircraft', domain: 'air', tier: 1, cost: {m: 200, e: 5000}, buildTime: 50, hp: 800, speed: 45, turn: 1.2, sight: 180,
    weapons: [W('bomb', 220, 20, 6, 'gs', {aoe: 18, salvo: 4})]}),
  radar_plane: U({label: 'Radar aircraft', group: 'aircraft', domain: 'air', tier: 2, cost: {m: 180, e: 8000}, buildTime: 70, hp: 600, speed: 40, turn: 1.4, sight: 300, radar: 900, sonar: 250,
    weapons: []}),
  strike_fighter: U({label: 'Strike fighter', group: 'aircraft', domain: 'air', tier: 2, cost: {m: 260, e: 9000}, buildTime: 70, hp: 900, speed: 85, turn: 2.4, sight: 220,
    weapons: [W('missile', 140, 200, 1.4, 'a'), W('missile', 200, 160, 5, 'gs', {salvo: 2})]}),
  heavy_bomber: U({label: 'Heavy bomber', group: 'aircraft', domain: 'air', tier: 3, cost: {m: 1600, e: 40000}, buildTime: 300, hp: 5500, speed: 38, turn: .8, sight: 220,
    weapons: [W('bomb', 600, 25, 10, 'gs', {aoe: 30, salvo: 8}), W('mg', 12, 120, .15, 'a')]}),
  light_gunship: U({label: 'Light gunship', group: 'gunship', domain: 'air', tier: 1, cost: {m: 120, e: 2600}, buildTime: 32, hp: 550, speed: 22, turn: 2.6, sight: 170,
    weapons: [W('mg', 9, 100, .12, 'gs'), W('rocket', 50, 120, 3, 'gs', {salvo: 2})]}),
  medium_gunship: U({label: 'Medium gunship', group: 'gunship', domain: 'air', tier: 2, cost: {m: 340, e: 9000}, buildTime: 80, hp: 1800, speed: 18, turn: 2.0, sight: 190,
    weapons: [W('cannon', 110, 140, 1.5, 'gs'), W('rocket', 60, 160, 4, 'gs', {salvo: 4})]}),
  heavy_gunship: U({label: 'Heavy gunship', group: 'gunship', domain: 'air', tier: 3, cost: {m: 1800, e: 36000}, buildTime: 320, hp: 9000, speed: 14, turn: 1.2, sight: 220,
    weapons: [W('cannon', 300, 180, 2, 'gs', {aoe: 6}), W('mg', 14, 120, .1, 'gsa'), W('missile', 160, 220, 4, 'gs', {salvo: 4})]}),

  // ===== Ships (harbor / naval platform) =====
  builder_boat: U({label: 'Builder boat', group: 'builder', domain: 'sea', tier: 1, cost: {m: 200, e: 1400}, buildTime: 40, hp: 1200, speed: 7, turn: 1.0, sight: 140, buildPower: 150,
    weapons: [], buildsByTier: byTier([...ECO1W, ...WDEF1, ...FAC1W, 'mg_turret', 'missile_turret'], ['adv_metal_extractor', 'fusion_reactor', 'heavy_cannon_turret', 'flak_battery', 'coastal_gun'], ['adv_fusion', 'anti_missile'])}),
  patrol_boat: U({label: 'Patrol boat', group: 'ship', domain: 'sea', tier: 1, cost: {m: 140, e: 1100}, buildTime: 25, hp: 1300, speed: 11, turn: 1.4, sight: 180, sonar: 160,
    weapons: [W('mg', 10, 110, .2, 'gsa'), W('cannon', 60, 140, 1.6, 'gs'), W('depth_charge', 120, 80, 4, 'u')]}),
  destroyer: U({label: 'Destroyer', group: 'ship', domain: 'sea', tier: 2, cost: {m: 900, e: 7000}, buildTime: 110, hp: 5000, speed: 8, turn: .9, sight: 220, sonar: 400,
    weapons: [W('cannon', 200, 220, 2, 'gs', {aoe: 6}), W('depth_charge', 250, 120, 4, 'u'), W('flak', 35, 180, .9, 'a', {aoe: 8})]}),
  cruiser: U({label: 'Cruiser', group: 'ship', domain: 'sea', tier: 2, cost: {m: 1600, e: 14000}, buildTime: 170, hp: 8500, speed: 7, turn: .7, sight: 240, radar: 300, sonar: 200,
    weapons: [W('cannon', 260, 300, 2.4, 'gs', {aoe: 8, salvo: 2}), W('flak', 50, 220, .7, 'a', {aoe: 10}), W('missile', 300, 420, 8, 'gs', {salvo: 2})]}),
  battleship: U({label: 'Battleship', group: 'ship', domain: 'sea', tier: 3, cost: {m: 6000, e: 70000}, buildTime: 600, hp: 30000, speed: 4.5, turn: .4, sight: 260, radar: 400, deathAoe: 80,
    weapons: [W('shell', 1200, 700, 6, 'gs', {aoe: 20, salvo: 3}), W('flak', 60, 240, .6, 'a', {aoe: 10}), W('mg', 14, 120, .12, 'gsa')]}),

  // ===== Submarines (sub yard) =====
  attack_sub: U({label: 'Attack submarine', group: 'sub', domain: 'sub', tier: 1, cost: {m: 300, e: 2500}, buildTime: 45, hp: 1500, speed: 8, turn: 1.0, sight: 140, sonar: 260,
    weapons: [W('torpedo', 350, 180, 3.5, 'su')]}),
  missile_sub: U({label: 'Missile submarine', group: 'sub', domain: 'sub', tier: 2, cost: {m: 1300, e: 16000}, buildTime: 160, hp: 3000, speed: 6.5, turn: .7, sight: 160, sonar: 320,
    weapons: [W('missile', 600, 650, 12, 'gs', {aoe: 16}), W('torpedo', 300, 160, 4, 'su')]}),

  // ===== Factories (upgrade in place; cost of t2/t3 = upgrade price) =====
  bot_lab_t1: B({label: 'Bot lab', group: 'factory', tier: 1, cost: {m: 600, e: 1200}, buildTime: 60, hp: 2800, sight: 120, footprint: [16, 16], buildPower: 120, upgradeTo: 'bot_lab_t2',
    produces: ['builder_bot', 'assault_bot', 'rocket_bot']}),
  bot_lab_t2: B({label: 'Bot lab T2', group: 'factory', tier: 2, cost: {m: 2400, e: 12000}, buildTime: 240, hp: 6000, sight: 140, footprint: [24, 24], buildPower: 250, upgradeTo: 'bot_lab_t3', upgradeFrom: 'bot_lab_t1',
    produces: ['builder_bot', 'assault_bot', 'rocket_bot', 'heavy_bot', 'sniper_bot']}),
  bot_lab_t3: B({label: 'Bot lab T3', group: 'factory', tier: 3, cost: {m: 9000, e: 60000}, buildTime: 720, hp: 14000, sight: 160, footprint: [32, 32], buildPower: 500, upgradeFrom: 'bot_lab_t2',
    produces: ['builder_bot', 'assault_bot', 'rocket_bot', 'heavy_bot', 'sniper_bot', 'titan']}),
  tank_factory_t1: B({label: 'Tank factory', group: 'factory', tier: 1, cost: {m: 700, e: 1400}, buildTime: 70, hp: 3200, sight: 120, footprint: [16, 16], buildPower: 120, upgradeTo: 'tank_factory_t2',
    produces: ['builder_vehicle', 'scout_car', 'light_tank', 'aa_vehicle']}),
  tank_factory_t2: B({label: 'Tank factory T2', group: 'factory', tier: 2, cost: {m: 2800, e: 14000}, buildTime: 260, hp: 7000, sight: 140, footprint: [24, 24], buildPower: 250, upgradeTo: 'tank_factory_t3', upgradeFrom: 'tank_factory_t1',
    produces: ['builder_vehicle', 'scout_car', 'light_tank', 'aa_vehicle', 'main_tank', 'heavy_tank', 'artillery_vehicle', 'rocket_artillery']}),
  tank_factory_t3: B({label: 'Tank factory T3', group: 'factory', tier: 3, cost: {m: 10000, e: 65000}, buildTime: 780, hp: 16000, sight: 160, footprint: [32, 32], buildPower: 500, upgradeFrom: 'tank_factory_t2',
    produces: ['builder_vehicle', 'scout_car', 'light_tank', 'aa_vehicle', 'main_tank', 'heavy_tank', 'artillery_vehicle', 'rocket_artillery', 'super_tank', 'siege_artillery']}),
  airfield_t1: B({label: 'Airfield', group: 'factory', tier: 1, cost: {m: 800, e: 2000}, buildTime: 80, hp: 2400, sight: 140, footprint: [16, 16], buildPower: 120, upgradeTo: 'airfield_t2',
    produces: ['builder_plane', 'fighter', 'bomber', 'light_gunship']}),
  airfield_t2: B({label: 'Airfield T2', group: 'factory', tier: 2, cost: {m: 3000, e: 18000}, buildTime: 280, hp: 5200, sight: 160, footprint: [24, 24], buildPower: 250, upgradeTo: 'airfield_t3', upgradeFrom: 'airfield_t1',
    produces: ['builder_plane', 'fighter', 'bomber', 'light_gunship', 'radar_plane', 'strike_fighter', 'medium_gunship']}),
  airfield_t3: B({label: 'Airfield T3', group: 'factory', tier: 3, cost: {m: 10000, e: 75000}, buildTime: 820, hp: 12000, sight: 180, footprint: [32, 32], buildPower: 500, upgradeFrom: 'airfield_t2',
    produces: ['builder_plane', 'fighter', 'bomber', 'light_gunship', 'radar_plane', 'strike_fighter', 'medium_gunship', 'heavy_bomber', 'heavy_gunship']}),
  harbor_t1: B({label: 'Harbor', group: 'factory', tier: 1, placement: 'shore', cost: {m: 650, e: 1300}, buildTime: 65, hp: 3000, sight: 140, footprint: [16, 16], buildPower: 120, upgradeTo: 'harbor_t2',
    produces: ['builder_boat', 'patrol_boat']}),
  harbor_t2: B({label: 'Harbor T2', group: 'factory', tier: 2, placement: 'shore', cost: {m: 2600, e: 13000}, buildTime: 250, hp: 6500, sight: 160, footprint: [24, 24], buildPower: 250, upgradeTo: 'harbor_t3', upgradeFrom: 'harbor_t1',
    produces: ['builder_boat', 'patrol_boat', 'destroyer']}),
  harbor_t3: B({label: 'Harbor T3', group: 'factory', tier: 3, placement: 'shore', cost: {m: 8000, e: 50000}, buildTime: 700, hp: 14000, sight: 180, footprint: [32, 32], buildPower: 500, upgradeFrom: 'harbor_t2', repairs: true,
    produces: ['builder_boat', 'patrol_boat', 'destroyer', 'cruiser']}),
  sub_yard_t1: B({label: 'Sub yard', group: 'factory', tier: 1, domain: 'water_building', placement: 'water', cost: {m: 750, e: 1600}, buildTime: 75, hp: 2800, sight: 120, sonar: 200, footprint: [16, 16], buildPower: 120, upgradeTo: 'sub_yard_t2',
    produces: ['attack_sub']}),
  sub_yard_t2: B({label: 'Sub yard T2', group: 'factory', tier: 2, domain: 'water_building', placement: 'water', cost: {m: 3000, e: 16000}, buildTime: 270, hp: 6000, sight: 140, sonar: 300, footprint: [24, 24], buildPower: 250, upgradeTo: 'sub_yard_t3', upgradeFrom: 'sub_yard_t1',
    produces: ['attack_sub', 'missile_sub']}),
  sub_yard_t3: B({label: 'Sub yard T3', group: 'factory', tier: 3, domain: 'water_building', placement: 'water', cost: {m: 8000, e: 55000}, buildTime: 700, hp: 13000, sight: 160, sonar: 450, footprint: [32, 32], buildPower: 500, upgradeFrom: 'sub_yard_t2', repairs: true,
    produces: ['attack_sub', 'missile_sub'], note: 'No T3 submarine in the roster yet: T3 doubles build power and repairs docked subs.'}),
  naval_platform_t1: B({label: 'Naval platform', group: 'factory', tier: 1, domain: 'water_building', placement: 'water', cost: {m: 900, e: 2000}, buildTime: 85, hp: 3400, sight: 140, footprint: [16, 16], buildPower: 120, upgradeTo: 'naval_platform_t2',
    produces: ['builder_boat', 'patrol_boat']}),
  naval_platform_t2: B({label: 'Naval platform T2', group: 'factory', tier: 2, domain: 'water_building', placement: 'water', cost: {m: 3400, e: 18000}, buildTime: 290, hp: 7500, sight: 160, footprint: [24, 24], buildPower: 250, upgradeTo: 'naval_platform_t3', upgradeFrom: 'naval_platform_t1',
    produces: ['builder_boat', 'patrol_boat', 'destroyer', 'cruiser']}),
  naval_platform_t3: B({label: 'Naval platform T3', group: 'factory', tier: 3, domain: 'water_building', placement: 'water', cost: {m: 11000, e: 80000}, buildTime: 860, hp: 18000, sight: 200, footprint: [32, 32], buildPower: 500, upgradeFrom: 'naval_platform_t2',
    produces: ['builder_boat', 'patrol_boat', 'destroyer', 'cruiser', 'battleship']}),

  // ===== Defences =====
  mg_turret: B({label: 'Machine-gun turret', group: 'defence', tier: 1, range_class: 'short', cost: {m: 70, e: 600}, buildTime: 14, hp: 1100, sight: 140, footprint: [4, 4], placement: 'any',
    weapons: [W('mg', 14, 110, .2, 'gs')]}),
  cannon_turret: B({label: 'Cannon turret', group: 'defence', tier: 1, range_class: 'short', cost: {m: 180, e: 1600}, buildTime: 30, hp: 2600, sight: 170, footprint: [6, 6],
    weapons: [W('cannon', 160, 160, 2.2, 'gs')]}),
  missile_turret: B({label: 'Missile turret (AA)', group: 'defence', tier: 1, range_class: 'short', cost: {m: 110, e: 1300}, buildTime: 22, hp: 1000, sight: 200, footprint: [4, 4], placement: 'any',
    weapons: [W('missile', 110, 220, 1.8, 'a')]}),
  torpedo_launcher: B({label: 'Torpedo launcher', group: 'defence', tier: 1, range_class: 'short', domain: 'water_building', placement: 'water', cost: {m: 220, e: 1800}, buildTime: 30, hp: 1500, sight: 140, sonar: 240, footprint: [6, 6],
    weapons: [W('torpedo', 300, 200, 3, 'su')]}),
  heavy_cannon_turret: B({label: 'Heavy cannon turret', group: 'defence', tier: 2, range_class: 'mid', cost: {m: 900, e: 9000}, buildTime: 120, hp: 7000, sight: 220, footprint: [8, 8],
    weapons: [W('cannon', 420, 260, 3, 'gs', {aoe: 6})]}),
  mortar_battery: B({label: 'Mortar battery', group: 'defence', tier: 2, range_class: 'mid', cost: {m: 600, e: 7000}, buildTime: 100, hp: 3500, sight: 180, footprint: [8, 8],
    weapons: [W('artillery', 220, 380, 4, 'gs', {aoe: 16, salvo: 3, minRange: 60})]}),
  flak_battery: B({label: 'Flak battery', group: 'defence', tier: 2, range_class: 'mid', cost: {m: 700, e: 9000}, buildTime: 110, hp: 3600, sight: 260, footprint: [6, 6], placement: 'any',
    weapons: [W('flak', 70, 320, .6, 'a', {aoe: 12})]}),
  long_cannon: B({label: 'Long-range cannon', group: 'defence', tier: 2, range_class: 'long', cost: {m: 3200, e: 30000}, buildTime: 380, hp: 6000, sight: 160, footprint: [10, 10],
    weapons: [W('shell', 1100, 1100, 7, 'gs', {aoe: 22, energyPerShot: 600, minRange: 150})]}),
  plasma_artillery: B({label: 'Plasma artillery', group: 'defence', tier: 3, range_class: 'long', cost: {m: 12000, e: 120000}, buildTime: 1400, hp: 12000, sight: 180, footprint: [10, 10],
    weapons: [W('plasma', 1800, 2200, 2.5, 'gs', {aoe: 30, energyPerShot: 1500, minRange: 250})]}),
  missile_silo: B({label: 'Strategic missile silo', group: 'defence', tier: 3, range_class: 'global', cost: {m: 8000, e: 90000}, buildTime: 1100, hp: 8000, sight: 140, footprint: [10, 10],
    weapons: [W('missile', 12000, GLOBAL, 0, 'gs', {aoe: 120, stockpile: {m: 1500, e: 50000, buildTime: 180}, note: 'each missile is built (stockpiled) before launch'})]}),

  // round-2 defences
  gatling_tower: B({label: 'Gatling tower', group: 'defence', tier: 1, range_class: 'short', cost: {m: 260, e: 2200}, buildTime: 34, hp: 2400, sight: 160, footprint: [4, 4],
    weapons: [W('mg', 9, 130, .07, 'gs')], note: 'Rotary gun: shreds light units, weak against heavy armour at its range.'}),
  wall_segment: B({label: 'Wall segment', group: 'defence', tier: 1, range_class: 'none', cost: {m: 8, e: 0}, buildTime: 2, hp: 2500, sight: 10, footprint: [4, 4], placement: 'land',
    blocksMovement: true, note: 'Cheap armoured block; stops ground units and absorbs direct fire. Chain them into walls.'}),
  naval_mine_field: B({label: 'Naval mine field', group: 'defence', tier: 1, range_class: 'short', domain: 'water_building', placement: 'water', cost: {m: 90, e: 900}, buildTime: 16, hp: 150, sight: 20, footprint: [10, 10],
    stealth: .9, weapons: [W('depth_charge', 600, 12, 30, 'su', {aoe: 18, trigger: 'proximity', charges: 6})], note: 'Six hidden mines; each detonates once on a passing ship or sub. Revealed by sonar.'}),
  laser_turret: B({label: 'Laser turret', group: 'defence', tier: 2, range_class: 'mid', cost: {m: 650, e: 9000}, buildTime: 110, hp: 3800, sight: 240, footprint: [6, 6],
    weapons: [W('laser', 45, 240, .5, 'gs', {energyPerShot: 20})], note: 'Instant-hit beam, never misses fast units; draws 40 e/s while firing.'}),
  coastal_gun: B({label: 'Coastal gun', group: 'defence', tier: 2, range_class: 'long', placement: 'shore', cost: {m: 1600, e: 14000}, buildTime: 190, hp: 6500, sight: 220, footprint: [8, 8],
    weapons: [W('shell', 500, 600, 5, 'gs', {aoe: 12})], note: 'Shore battery that out-ranges destroyers and cruisers; shells ships and beach landings.'}),
  anti_missile: B({label: 'Anti-missile defence', group: 'defence', tier: 3, range_class: 'area', cost: {m: 3000, e: 50000}, buildTime: 600, hp: 4000, sight: 160, footprint: [10, 10],
    weapons: [W('interceptor', 0, 900, 2, '', {intercepts: ['missile_silo'], stockpile: {m: 400, e: 12000, buildTime: 60}, note: 'shoots down strategic missiles inside its radius'})],
    note: 'Each stockpiled interceptor destroys one incoming strategic missile within 900 m. Cheaper per shot than the missile it stops.'}),
  shield_generator: B({label: 'Shield generator', group: 'defence', tier: 3, range_class: 'area', cost: {m: 5000, e: 70000}, buildTime: 800, hp: 5000, sight: 160, footprint: [8, 8],
    upkeep: {e: 300}, shield: {radius: 180, hp: 12000, regen: 120, energyUpkeep: 300},
    note: 'Dome that absorbs shells, bombs and plasma; collapses for 20 s when its shield hp hits zero. Does not stop units walking in.'}),

  // ===== Sensors =====
  radar_tower: B({label: 'Radar tower', group: 'sensor', tier: 1, cost: {m: 55, e: 650}, buildTime: 12, hp: 200, sight: 120, radar: 600, upkeep: {e: 15}, footprint: [4, 4]}),
  sonar_station: B({label: 'Sonar station', group: 'sensor', tier: 1, domain: 'water_building', placement: 'water', cost: {m: 70, e: 900}, buildTime: 14, hp: 300, sight: 120, sonar: 500, upkeep: {e: 15}, footprint: [4, 4]}),
  advanced_radar: B({label: 'Advanced radar', group: 'sensor', tier: 2, cost: {m: 400, e: 12000}, buildTime: 90, hp: 1500, sight: 160, radar: 1400, upkeep: {e: 60}, footprint: [6, 6]}),
  satellite_uplink: B({label: 'Satellite uplink', group: 'sensor', tier: 3, cost: {m: 4000, e: 80000}, buildTime: 900, hp: 5000, sight: 200, radar: GLOBAL, sonar: 0, upkeep: {e: 400}, footprint: [10, 10],
    sweep: {radius: 300, period: 40}, note: 'Map-wide radar plus a satellite that reveals full sight in a 300 m circle it sweeps across the map.'}),

  // ===== Economy =====
  metal_extractor: B({label: 'Metal extractor', group: 'eco', tier: 1, placement: 'node', cost: {m: 60, e: 500}, buildTime: 18, hp: 400, sight: 80, footprint: [6, 6],
    income: {m: 2, e: 0}, upkeep: {e: 3}, upgradeTo: 'adv_metal_extractor', rule: 'metal'}),
  adv_metal_extractor: B({label: 'Advanced metal extractor', group: 'eco', tier: 2, placement: 'node', cost: {m: 700, e: 7000}, buildTime: 140, hp: 1800, sight: 100, footprint: [8, 8],
    income: {m: 8, e: 0}, upkeep: {e: 25}, upgradeFrom: 'metal_extractor', rule: 'metal'}),
  metal_maker: B({label: 'Metal maker', group: 'eco', tier: 1, placement: 'any', cost: {m: 1, e: 1300}, buildTime: 30, hp: 300, sight: 60, footprint: [8, 8],
    income: {m: 1, e: 0}, upkeep: {e: 60}, convert: {e: 60, m: 1}, rule: 'convert', note: 'Turns 60 energy/s into 1 metal/s; switches itself off below 20% stored energy.'}),
  solar_tracker: B({label: 'Solar tracker', group: 'eco', tier: 1, cost: {m: 130, e: 0}, buildTime: 28, hp: 500, sight: 70, footprint: [8, 8],
    income: {m: 0, e: 30}, trackSpeed: .1, rule: 'solar'}),
  wind_turbine: B({label: 'Wind turbine', group: 'eco', tier: 1, cost: {m: 45, e: 200}, buildTime: 16, hp: 250, sight: 90, footprint: [6, 6],
    income: {m: 0, e: 36}, yawSpeed: .25, hubHeight: 14, rule: 'wind'}),
  tidal_generator: B({label: 'Tidal generator', group: 'eco', tier: 1, domain: 'water_building', placement: 'water', cost: {m: 90, e: 400}, buildTime: 24, hp: 600, sight: 70, footprint: [8, 8],
    income: {m: 0, e: 20}, rule: 'tidal'}),
  geothermal_plant: B({label: 'Geothermal plant', group: 'eco', tier: 2, placement: 'vent', cost: {m: 550, e: 9000}, buildTime: 150, hp: 2200, sight: 90, footprint: [10, 10],
    income: {m: 0, e: 300}, deathAoe: 60, rule: 'vent'}),
  fusion_reactor: B({label: 'Fusion reactor', group: 'eco', tier: 2, placement: 'any', cost: {m: 3200, e: 24000}, buildTime: 420, hp: 4000, sight: 100, footprint: [14, 14],
    income: {m: 0, e: 1000}, storage: {m: 0, e: 2500}, deathAoe: 120, rule: 'flat'}),
  adv_fusion: B({label: 'Advanced fusion reactor', group: 'eco', tier: 3, placement: 'any', cost: {m: 9000, e: 72000}, buildTime: 1200, hp: 9000, sight: 120, footprint: [20, 20],
    income: {m: 0, e: 3600}, storage: {m: 0, e: 8000}, deathAoe: 220, rule: 'flat'}),
  energy_storage: B({label: 'Energy storage', group: 'eco', tier: 1, cost: {m: 170, e: 1500}, buildTime: 30, hp: 900, sight: 60, footprint: [8, 8], storage: {m: 0, e: 6000}}),
  metal_storage: B({label: 'Metal storage', group: 'eco', tier: 1, cost: {m: 220, e: 600}, buildTime: 30, hp: 1500, sight: 60, footprint: [8, 8], storage: {m: 3000, e: 0}})
};

// flat `builds` lists (spec) from buildsByTier; commanders inherit the lower tiers' lists.
for (const [id, d] of Object.entries(DEFS)) {
  if (!d.buildsByTier) continue;
  if (d.upgradeFrom) { const p = DEFS[d.upgradeFrom]; for (const t of [1, 2, 3]) d.buildsByTier[t] = [...new Set([...(p.buildsByTier[t] || []), ...d.buildsByTier[t]])]; }
  d.builds = [...new Set([1, 2, 3].flatMap(t => d.buildsByTier[t]))];
}
for (const d of Object.values(DEFS)) {
  d.buildTime = Math.round(d.buildTime * 100);
  for (const w of d.weapons || []) if (w.stockpile) w.stockpile.buildTime = Math.round(w.stockpile.buildTime * 100);
}
for (const d of Object.values(DEFS)) { if (d.radar == null) d.radar = 0; if (d.sonar == null) d.sonar = 0; d.weapons ??= []; }

// ---------- factions ----------
// Multipliers applied by stat(). Economy buildings get only hp/buildTime so income is identical for both sides.
export const FACTION = {
  a: {name: 'Aegis Union', color: '#4f7fc4', hp: 1.2, cost: 1.12, buildTime: 1.1, speed: .88, turn: .85, range: 1.1, dmg: 1.0, sight: 1.0, radar: 1.1, sonar: 1.0,
    ecoHp: 1.2, ecoBuildTime: 1.0, storage: 1.1, stealth: 0,
    summary: 'Tougher (+20% hp), longer range (+10%), slower (−12%) and pricier (+12% metal and energy, +10% build time).'},
  v: {name: 'Vex Collective', color: '#c63c3c', hp: .85, cost: .9, buildTime: .9, speed: 1.15, turn: 1.25, range: .92, dmg: 1.0, sight: 1.05, radar: 1.0, sonar: 1.0,
    ecoHp: .9, ecoBuildTime: .9, storage: 1.0, stealth: .35,
    summary: 'Lighter (−15% hp), faster (+15%) and more agile (+25% turn), shorter range (−8%), cheaper (−10%) and quicker to build. Subs are 35% harder to detect.'}
};
// Per-faction tweaks on top of the multipliers (design identity, kept small).
export const FACTION_OVERRIDES = {
  a: {main_tank: {note: 'Tracked, sloped armour.'}, battleship: {hp: 34000}},
  v: {main_tank: {domain: 'hover', note: 'Hover hull: crosses water.'}, scout_car: {domain: 'hover', note: 'Hover hull: crosses water.'}, attack_sub: {stealth: true}, missile_sub: {stealth: true}}
};

const clone = o => JSON.parse(JSON.stringify(o));
const r = (x, d = 0) => { const k = 10 ** d; return Math.round(x * k) / k; };
// Final stats for one faction. Returns a fresh object (safe to mutate).
export function stat(id, faction = 'a') {
  const base = DEFS[id]; if (!base) return null;
  const F = FACTION[faction] || FACTION.a, d = clone(base), eco = base.group === 'eco';
  d.id = id; d.faction = faction;
  // economy buildings and factories cost the same for both sides, so tech timing and income stay equal
  const fixedCost = eco || base.group === 'factory';
  if (eco) { d.hp = r(d.hp * F.ecoHp); d.buildTime = r(d.buildTime * F.ecoBuildTime); }
  else {
    d.hp = r(d.hp * F.hp);
    if (!fixedCost) { d.cost = {m: r(d.cost.m * F.cost), e: r(d.cost.e * F.cost / 10) * 10}; d.buildTime = r(d.buildTime * F.buildTime); }
    if (d.speed) d.speed = r(d.speed * F.speed, 1);
    if (d.turn) d.turn = r(d.turn * F.turn, 2);
    d.sight = r(d.sight * F.sight);
    if (d.radar && d.radar < GLOBAL) d.radar = r(d.radar * F.radar);
    for (const w of d.weapons) { if (w.range < GLOBAL) { w.range = r(w.range * F.range); if (w.minRange) w.minRange = r(w.minRange * F.range); } w.dmg = r(w.dmg * F.dmg); }
  }
  if (d.storage) d.storage = {m: r(d.storage.m * F.storage), e: r(d.storage.e * F.storage)};
  if (d.shield && !eco) d.shield = {...d.shield, hp: r(d.shield.hp * F.hp), radius: r(d.shield.radius * F.range)};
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
export function solarOutput(elev, align = 1, clouds = 0) {
  if (elev <= 0) return 0;
  const am = 1 / Math.max(.05, Math.sin(elev));
  const beam = Math.pow(.7, Math.pow(am, .678)) / .7;
  const diffuse = .1 * Math.sin(elev);
  return Math.max(0, Math.min(1, (beam * (1 - .75 * clouds)) * Math.max(0, align) + diffuse * (1 + clouds)));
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
  const p = Math.min(1, (v ** 3 - WIND.cutIn ** 3) / (WIND.rated ** 3 - WIND.cutIn ** 3));
  return Math.max(0, p * Math.max(0, align) ** 2);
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
