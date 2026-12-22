// Playtest data layer: fallback unit/building table, merged with economy.js when it has real data.
// Pure data + functions (no three.js) so it ports straight to Godot.

const W = (type, dmg, range, reload, o = {}) => ({type, dmg, range, reload, ground: true, sea: true, ...o});
const AA = {air: true, ground: false, sea: false};
const T1_BUILD = ['metal_extractor', 'metal_maker', 'solar_tracker', 'wind_turbine', 'tidal_generator', 'energy_storage', 'metal_storage',
  'bot_lab_t1', 'tank_factory_t1', 'airfield_t1', 'harbor_t1', 'sub_yard_t1', 'naval_platform_t1',
  'mg_turret', 'cannon_turret', 'missile_turret', 'torpedo_launcher', 'radar_tower', 'sonar_station'];
const T2_BUILD = ['adv_metal_extractor', 'geothermal_plant', 'fusion_reactor', 'heavy_cannon_turret', 'mortar_battery', 'flak_battery', 'long_cannon', 'advanced_radar'];
const T3_BUILD = ['adv_fusion', 'plasma_artillery', 'missile_silo', 'satellite_uplink'];
export const BUILD_ALL = [...T1_BUILD, ...T2_BUILD, ...T3_BUILD];

const U = (domain, tier, m, e, buildTime, hp, speed, sight, weapons, x = {}) => ({kind: 'unit', domain, tier, cost: {m, e}, buildTime, hp, speed, sight, weapons, ...x});
const B = (tier, m, e, buildTime, hp, fp, x = {}) => ({kind: 'building', domain: x.placement === 'water' ? 'water_building' : 'building', tier, cost: {m, e}, buildTime, hp, speed: 0, sight: 160, weapons: [], footprint: [fp, fp], ...x});

// Fallback numbers (TA-like scale: build time is work units, a builder's buildPower is work units per second).
export const FALLBACK = {
  commander_t1: U('land', 1, 2500, 25000, 75000, 3200, 11, 280, [W('laser', 70, 150, .8)], {commander: true, buildPower: 300, buildRange: 90, builds: BUILD_ALL, upgradeTo: 'commander_t2', income: {m: 1.5, e: 20}, storage: {m: 600, e: 1200}, size: 9.5}),
  commander_t2: U('land', 2, 3000, 30000, 30000, 5600, 10, 320, [W('laser', 120, 170, .8), W('missile', 60, 220, 2.5, AA)], {commander: true, buildPower: 450, buildRange: 100, builds: BUILD_ALL, upgradeTo: 'commander_t3', income: {m: 2.5, e: 35}, storage: {m: 900, e: 1800}, size: 12}),
  commander_t3: U('land', 3, 6000, 60000, 60000, 9500, 9, 360, [W('plasma', 240, 200, 1, {aoe: 10}), W('missile', 90, 260, 2, AA)], {commander: true, buildPower: 650, buildRange: 110, builds: BUILD_ALL, income: {m: 4, e: 60}, storage: {m: 1500, e: 3000}, size: 15}),
  builder_bot: U('land', 1, 110, 1300, 3500, 320, 13, 220, [], {buildPower: 100, buildRange: 70, builds: BUILD_ALL, size: 4.5}),
  assault_bot: U('land', 1, 55, 650, 1200, 340, 15, 230, [W('mg', 11, 100, .25)], {size: 4}),
  rocket_bot: U('land', 1, 110, 1100, 1900, 380, 13, 240, [W('missile', 50, 190, 1.6, AA), W('rocket', 30, 140, 2.4)], {size: 4.5}),
  heavy_bot: U('land', 2, 310, 4000, 7000, 1700, 10, 260, [W('cannon', 75, 150, 1.2), W('mg', 10, 110, .25)], {size: 6}),
  sniper_bot: U('land', 2, 330, 6000, 9000, 520, 11, 360, [W('rail', 380, 320, 6)], {size: 5}),
  titan: U('land', 3, 5500, 70000, 90000, 32000, 7, 360, [W('plasma', 320, 280, 1.5, {aoe: 18}), W('missile', 90, 300, 2, AA), W('cannon', 120, 220, 1)], {size: 22}),
  builder_vehicle: U('land', 1, 140, 1700, 4000, 650, 14, 220, [], {buildPower: 110, buildRange: 60, builds: BUILD_ALL, size: 7}),
  scout_car: U('land', 1, 35, 400, 800, 190, 32, 360, [W('mg', 7, 85, .3)], {size: 5}),
  light_tank: U('land', 1, 120, 1100, 2200, 850, 18, 240, [W('cannon', 48, 125, 1.4)], {size: 7}),
  aa_vehicle: U('land', 1, 130, 1400, 2400, 650, 16, 260, [W('flak', 36, 230, .7, AA)], {size: 7}),
  main_tank: U('land', 2, 320, 4200, 7500, 2400, 13, 260, [W('cannon', 120, 155, 1.6)], {size: 9}),
  heavy_tank: U('land', 2, 600, 7500, 12000, 4400, 9.5, 260, [W('cannon', 210, 170, 2, {aoe: 8}), W('mg', 12, 110, .25)], {size: 11}),
  artillery_vehicle: U('land', 2, 350, 4500, 8000, 900, 10, 260, [W('arty', 170, 540, 5, {aoe: 18, minRange: 60})], {size: 9}),
  rocket_artillery: U('land', 2, 420, 5000, 8500, 800, 12, 260, [W('rocket', 55, 440, 9, {aoe: 12, salvo: 6})], {size: 9}),
  super_tank: U('land', 3, 3500, 45000, 60000, 16000, 8, 300, [W('cannon', 420, 230, 2, {aoe: 12, salvo: 2}), W('flak', 50, 260, .6, AA)], {size: 17}),
  siege_artillery: U('land', 3, 3000, 40000, 55000, 5000, 5, 300, [W('arty', 950, 1300, 9, {aoe: 40, minRange: 150})], {size: 18}),
  builder_plane: U('air', 1, 100, 3500, 7000, 260, 45, 300, [], {buildPower: 70, buildRange: 70, builds: BUILD_ALL, alt: 32, size: 11}),
  fighter: U('air', 1, 90, 2700, 4000, 330, 78, 360, [W('missile', 60, 170, 1.2, AA)], {alt: 48, size: 13}),
  bomber: U('air', 1, 160, 5500, 8000, 950, 52, 320, [W('bomb', 170, 24, 4, {aoe: 22, salvo: 4})], {alt: 46, size: 22}),
  radar_plane: U('air', 2, 140, 6000, 8000, 520, 62, 560, [], {radar: 1500, alt: 62, size: 18}),
  strike_fighter: U('air', 2, 220, 9000, 12000, 950, 88, 380, [W('missile', 100, 230, 1.4, {air: true})], {alt: 50, size: 15}),
  heavy_bomber: U('air', 3, 900, 30000, 40000, 4600, 42, 340, [W('bomb', 420, 24, 5, {aoe: 32, salvo: 6})], {alt: 56, size: 28}),
  light_gunship: U('air', 1, 110, 3000, 4500, 620, 34, 280, [W('mg', 13, 115, .2)], {alt: 24, hover: true, size: 9}),
  medium_gunship: U('air', 2, 280, 8000, 10000, 1500, 30, 300, [W('missile', 70, 170, 1.2), W('mg', 12, 115, .25)], {alt: 26, hover: true, size: 12}),
  heavy_gunship: U('air', 3, 1100, 26000, 34000, 6200, 24, 320, [W('rocket', 90, 220, 3, {aoe: 10, salvo: 4}), W('cannon', 150, 190, 1.5)], {alt: 30, hover: true, size: 16}),
  builder_boat: U('sea', 1, 150, 1500, 4000, 900, 18, 260, [], {buildPower: 110, buildRange: 80, builds: BUILD_ALL, size: 16}),
  patrol_boat: U('sea', 1, 120, 1000, 2500, 1050, 25, 300, [W('cannon', 42, 150, 1), W('flak', 22, 200, .8, AA)], {size: 20}),
  destroyer: U('sea', 2, 500, 5000, 10000, 3900, 18, 340, [W('cannon', 110, 240, 1.5), W('depth', 90, 170, 3, {sub: true, ground: false})], {size: 30, sonar: 400}),
  cruiser: U('sea', 2, 900, 9000, 16000, 6200, 16, 360, [W('missile', 140, 460, 3), W('flak', 60, 280, .5, AA)], {size: 36}),
  battleship: U('sea', 3, 3500, 35000, 50000, 22000, 10, 400, [W('arty', 400, 920, 4, {aoe: 24, salvo: 2}), W('flak', 60, 280, .5, AA)], {size: 45}),
  attack_sub: U('sub', 1, 170, 1600, 4500, 900, 15, 260, [W('torpedo', 230, 230, 3, {sub: true, ground: false})], {size: 22, sonar: 300}),
  missile_sub: U('sub', 2, 700, 9000, 15000, 2200, 13, 300, [W('torpedo', 260, 250, 3, {sub: true, ground: false}), W('missile', 250, 700, 7, {sea: true, aoe: 14})], {size: 30, sonar: 400}),

  bot_lab_t1: B(1, 600, 1200, 6500, 3500, 16, {buildPower: 100, produces: ['builder_bot', 'assault_bot', 'rocket_bot'], upgradeTo: 'bot_lab_t2'}),
  bot_lab_t2: B(2, 1600, 12000, 20000, 6000, 24, {buildPower: 200, produces: ['builder_bot', 'assault_bot', 'rocket_bot', 'heavy_bot', 'sniper_bot'], upgradeTo: 'bot_lab_t3'}),
  bot_lab_t3: B(3, 5000, 40000, 50000, 12000, 32, {buildPower: 400, produces: ['builder_bot', 'assault_bot', 'rocket_bot', 'heavy_bot', 'sniper_bot', 'titan']}),
  tank_factory_t1: B(1, 650, 1300, 7000, 4000, 16, {buildPower: 100, produces: ['builder_vehicle', 'scout_car', 'light_tank', 'aa_vehicle'], upgradeTo: 'tank_factory_t2'}),
  tank_factory_t2: B(2, 1700, 13000, 21000, 7000, 24, {buildPower: 200, produces: ['builder_vehicle', 'scout_car', 'light_tank', 'aa_vehicle', 'main_tank', 'heavy_tank', 'artillery_vehicle', 'rocket_artillery'], upgradeTo: 'tank_factory_t3'}),
  tank_factory_t3: B(3, 5200, 42000, 52000, 13000, 32, {buildPower: 400, produces: ['builder_vehicle', 'light_tank', 'aa_vehicle', 'main_tank', 'heavy_tank', 'artillery_vehicle', 'rocket_artillery', 'super_tank', 'siege_artillery']}),
  airfield_t1: B(1, 800, 2000, 8000, 2500, 16, {buildPower: 100, produces: ['builder_plane', 'fighter', 'bomber', 'light_gunship'], upgradeTo: 'airfield_t2'}),
  airfield_t2: B(2, 2000, 15000, 22000, 4500, 24, {buildPower: 200, produces: ['builder_plane', 'fighter', 'bomber', 'light_gunship', 'radar_plane', 'strike_fighter', 'medium_gunship'], upgradeTo: 'airfield_t3'}),
  airfield_t3: B(3, 5500, 45000, 54000, 9000, 32, {buildPower: 400, produces: ['builder_plane', 'fighter', 'bomber', 'radar_plane', 'strike_fighter', 'medium_gunship', 'heavy_bomber', 'heavy_gunship']}),
  harbor_t1: B(1, 700, 1500, 7000, 4000, 16, {placement: 'shore', buildPower: 100, produces: ['builder_boat', 'patrol_boat'], upgradeTo: 'harbor_t2'}),
  harbor_t2: B(2, 1800, 14000, 21000, 7000, 24, {placement: 'shore', buildPower: 200, produces: ['builder_boat', 'patrol_boat', 'destroyer', 'cruiser'], upgradeTo: 'harbor_t3'}),
  harbor_t3: B(3, 5200, 42000, 52000, 13000, 32, {placement: 'shore', buildPower: 400, produces: ['builder_boat', 'patrol_boat', 'destroyer', 'cruiser', 'battleship']}),
  sub_yard_t1: B(1, 750, 1600, 7500, 3500, 16, {placement: 'water', buildPower: 100, produces: ['attack_sub'], upgradeTo: 'sub_yard_t2'}),
  sub_yard_t2: B(2, 1900, 15000, 22000, 6000, 24, {placement: 'water', buildPower: 200, produces: ['attack_sub', 'missile_sub'], upgradeTo: 'sub_yard_t3'}),
  sub_yard_t3: B(3, 5400, 43000, 52000, 12000, 32, {placement: 'water', buildPower: 400, produces: ['attack_sub', 'missile_sub']}),
  naval_platform_t1: B(1, 800, 1700, 8000, 4500, 16, {placement: 'water', buildPower: 100, produces: ['builder_boat', 'patrol_boat'], upgradeTo: 'naval_platform_t2'}),
  naval_platform_t2: B(2, 2000, 16000, 23000, 8000, 24, {placement: 'water', buildPower: 200, produces: ['patrol_boat', 'destroyer', 'cruiser'], upgradeTo: 'naval_platform_t3'}),
  naval_platform_t3: B(3, 6000, 48000, 56000, 15000, 32, {placement: 'water', buildPower: 400, produces: ['destroyer', 'cruiser', 'battleship']}),

  mg_turret: B(1, 70, 700, 1600, 950, 5, {weapons: [W('mg', 14, 125, .2)]}),
  cannon_turret: B(1, 180, 1800, 3500, 2100, 6, {weapons: [W('cannon', 70, 165, 1.6)]}),
  missile_turret: B(1, 120, 1300, 2500, 850, 5, {weapons: [W('missile', 80, 270, 1.8, AA)]}),
  heavy_cannon_turret: B(2, 700, 7000, 11000, 5200, 8, {weapons: [W('cannon', 230, 240, 2.2, {aoe: 8})]}),
  mortar_battery: B(2, 500, 5000, 8000, 2600, 8, {weapons: [W('arty', 140, 430, 3.5, {aoe: 15, minRange: 50})]}),
  flak_battery: B(2, 650, 9000, 10000, 2600, 8, {weapons: [W('flak', 60, 390, .4, AA)]}),
  long_cannon: B(2, 2800, 30000, 50000, 6200, 10, {weapons: [W('arty', 520, 1150, 7, {aoe: 30, minRange: 150})]}),
  plasma_artillery: B(3, 9000, 100000, 120000, 9500, 14, {weapons: [W('plasma', 900, 2300, 4, {aoe: 40, minRange: 200})]}),
  missile_silo: B(3, 10000, 150000, 160000, 8000, 12, {weapons: [W('nuke', 6000, 99999, 120, {aoe: 150, minRange: 400, buildingsOnly: true})]}),
  torpedo_launcher: B(1, 160, 1500, 3000, 1400, 6, {placement: 'water', weapons: [W('torpedo', 210, 300, 3, {sub: true, ground: false})]}),
  radar_tower: B(1, 55, 600, 1200, 320, 4, {radar: 1100, sight: 220, upkeep: {e: 5}}),
  sonar_station: B(1, 50, 500, 1100, 320, 5, {placement: 'water', sonar: 900, upkeep: {e: 5}}),
  advanced_radar: B(2, 300, 6000, 8000, 950, 8, {radar: 2400, sight: 260, upkeep: {e: 25}}),
  satellite_uplink: B(3, 4000, 60000, 60000, 4200, 14, {radar: 99999, sonar: 99999, sight: 300, upkeep: {e: 150}}),

  metal_extractor: B(1, 50, 520, 1800, 450, 6, {placement: 'node', income: {m: 2}, upkeep: {e: 3}}),
  adv_metal_extractor: B(2, 620, 7000, 14000, 2300, 9, {placement: 'node', income: {m: 8}, upkeep: {e: 25}}),
  metal_maker: B(1, 1, 1200, 2600, 320, 6, {income: {m: 1}, upkeep: {e: 60}, converter: true}),
  solar_tracker: B(1, 150, 0, 2600, 520, 8, {income: {e: 22}, solar: true}),
  wind_turbine: B(1, 40, 180, 1600, 220, 5, {income: {e: 26}, wind: true}),
  tidal_generator: B(1, 90, 600, 2300, 420, 6, {placement: 'water', income: {e: 18}}),
  geothermal_plant: B(2, 500, 5000, 13000, 2300, 10, {placement: 'vent', income: {e: 300}}),
  fusion_reactor: B(2, 3000, 20000, 70000, 4200, 14, {income: {e: 1000}, deathBoom: 4}),
  adv_fusion: B(3, 9000, 65000, 160000, 9500, 20, {income: {e: 3000}, deathBoom: 6}),
  energy_storage: B(1, 170, 1700, 4100, 1500, 8, {storage: {e: 6000}}),
  metal_storage: B(1, 300, 600, 2900, 1800, 8, {storage: {m: 3000}})
};

// ---------- merge with economy.js ----------
let ECO = null;
export function setEconomy(mod) { ECO = mod || null; }
export function ecoReady() { return !!(ECO && ECO.DEFS && Object.keys(ECO.DEFS).length > 20); }
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const cache = new Map();
export function clearDefCache() { cache.clear(); }

function normWeapon(w, fb) {
  if (!w || typeof w !== 'object') return null;
  const o = {...(fb || {}), ...w};
  o.type = String(o.type || fb?.type || 'cannon').toLowerCase();
  o.dmg = num(o.dmg ?? o.damage, fb?.dmg ?? 20); o.range = num(o.range, fb?.range ?? 120); o.reload = num(o.reload, fb?.reload ?? 1);
  if (!(o.reload > 0) && !o.stockpile) o.reload = 1;
  if (!(o.reload > .1) && o.stockpile) { o.reload = num(o.stockpile.buildTime, 12000) / 100; o.energyPerShot = num(o.stockpile.e, 0); o.metalPerShot = num(o.stockpile.m, 0); }
  if (o.range >= 50000) { o.strategic = true; o.buildingsOnly = true; o.minRange = Math.max(o.minRange || 0, 400); }
  o.aoe = num(o.aoe, 0); o.salvo = Math.max(1, Math.round(num(o.salvo ?? o.count, 1)));
  if (o.air === undefined && o.ground === undefined && o.sea === undefined && o.sub === undefined) { o.ground = true; o.sea = true; }
  for (const k of ['air', 'ground', 'sea', 'sub']) o[k] = !!o[k];
  if (o.type.includes('torp') || o.type.includes('depth')) o.sub = true;
  o.reload = Math.max(.08, o.reload);
  if (o.type === 'bomb' && !o.ground && !o.sea) o.ground = o.sea = true;
  return o;
}

// Full definition for id + faction ('a' | 'v'): economy.js data when present, fallback otherwise.
export function getDef(id, f = 'a') {
  const key = id + '|' + f; if (cache.has(key)) return cache.get(key);
  const fb = FALLBACK[id];
  let ext = null;
  if (ECO) {
    try { ext = ECO.stat ? ECO.stat(id, f) : null; } catch (e) { ext = null; }
    if (!ext || typeof ext !== 'object') ext = ECO.DEFS?.[id] || null;
  }
  if (!fb && !ext) { cache.set(key, null); return null; }
  const d = {...(fb || {}), ...(ext || {})};
  d.id = id; d.f = f;
  d.kind = d.kind || (d.speed ? 'unit' : 'building');
  d.domain = d.domain || (d.kind === 'building' ? 'building' : 'land');
  d.tier = num(d.tier, fb?.tier ?? 1);
  d.cost = {m: num(d.cost?.m, fb?.cost.m ?? 100), e: num(d.cost?.e, fb?.cost.e ?? 500)};
  // economy.js and the fallback both use work units (real seconds = buildTime / buildPower)
  const ebt = typeof ext?.buildTime === 'number' ? ext.buildTime : null;
  d.buildTime = Math.max(50, ebt ?? num(fb?.buildTime, 2000));
  d.hp = Math.max(1, num(d.hp, fb?.hp ?? 500));
  d.speed = num(d.speed, fb?.speed ?? 0); d.sight = num(d.sight, fb?.sight ?? 200);
  d.radar = num(d.radar, fb?.radar ?? 0); d.sonar = num(d.sonar, fb?.sonar ?? 0);
  const ws = Array.isArray(ext?.weapons) ? ext.weapons : (fb?.weapons || []);
  d.weapons = ws.map((w, i) => normWeapon(w, Array.isArray(ext?.weapons) ? null : fb?.weapons?.[i])).filter(Boolean);
  d.buildPower = num(d.buildPower, fb?.buildPower ?? 0);
  d.buildRange = num(d.buildRange, fb?.buildRange ?? (d.kind === 'building' ? 0 : 70));
  d.builds = Array.isArray(d.builds) ? d.builds : (fb?.builds || null);
  d.produces = Array.isArray(d.produces) ? d.produces : (fb?.produces || null);
  d.upgradeTo = d.upgradeTo || fb?.upgradeTo || null;
  d.income = {m: num(d.income?.m, 0), e: num(d.income?.e, 0)};
  d.upkeep = {e: num(d.upkeep?.e, 0), m: num(d.upkeep?.m, 0)};
  d.storage = {m: num(d.storage?.m, 0), e: num(d.storage?.e, 0)};
  if (d.kind === 'building') {
    const fp = Array.isArray(d.footprint) ? d.footprint : (fb?.footprint || [8, 8]);
    d.footprint = [num(fp[0], 8), num(fp[1] ?? fp[0], 8)];
    d.placement = d.placement || fb?.placement || (d.domain === 'water_building' ? 'water' : 'land');
    if (d.placement === 'node' && d.domain === 'water_building') d.domain = 'building';
    if (d.placement === 'water' || d.placement === 'shore') d.domain = d.placement === 'water' ? 'water_building' : 'building';
    d.size = Math.max(d.footprint[0], d.footprint[1]);
  } else {
    d.size = num(d.size, fb?.size ?? 8);
    d.turn = num(d.turn, d.domain === 'air' ? 1.6 : d.domain === 'sea' ? .6 : 2.2);
  }
  d.alt = num(d.alt, fb?.alt ?? (d.domain === 'air' ? 40 : 0));
  d.hover = d.hover ?? fb?.hover ?? false;
  d.commander = !!(d.commander || id.startsWith('commander'));
  d.solar = d.rule === 'solar' || (d.solar ?? id.includes('solar')); d.wind = d.rule === 'wind' || (d.wind ?? id.includes('wind'));
  d.converter = d.rule === 'convert' || (d.converter ?? (id === 'metal_maker'));
  d.tidal = d.rule === 'tidal' || id.includes('tidal');
  d.extractor = d.rule === 'metal' || id.includes('metal_extractor') || d.placement === 'node';
  d.deathAoe = num(d.deathAoe, 0); d.stealth = typeof d.stealth === 'number' ? d.stealth : d.stealth ? .35 : 0;
  d.factory = !!(d.produces && d.produces.length);
  d.builder = !!(d.buildPower && d.builds && d.builds.length && d.kind === 'unit');
  d.maxRange = d.weapons.reduce((a, w) => Math.max(a, w.range), 0);
  d.label = d.label || d.name || id.replace(/_/g, ' ').replace(/\bt(\d)\b/, 'T$1').replace(/^./, c => c.toUpperCase());
  cache.set(key, d); return d;
}

// ---------- resource rules (economy.js first, fallback otherwise) ----------
const safe = (fn, args, fb) => { try { const v = fn?.(...args); return typeof v === 'number' && isFinite(v) ? v : fb(); } catch (e) { return fb(); } };
// fraction 0..1 of an extractor's full output at a spot
export function metalYield(mapKind, metalAt) {
  return safe(ECO?.metalYield, [mapKind, metalAt], () => mapKind === 'everywhere' ? 1 : metalAt >= .3 ? Math.min(1.3, metalAt) : metalAt);
}
export function baseStorage() { return ECO?.BASE_STORAGE ? {m: num(ECO.BASE_STORAGE.m, 0), e: num(ECO.BASE_STORAGE.e, 0)} : {m: 0, e: 0}; }
export function startRes() { const s = ECO?.START; return {m: num(s?.m, 1000), e: num(s?.e, 1000)}; }
// sun position: dayFrac 0 midnight, .25 sunrise, .5 noon -> {az, elev}
export function sunAt(day) {
  try { const r = ECO?.sunAt?.(day); if (r && isFinite(r.elev)) return r; } catch (e) { /* fallback */ }
  return {az: Math.PI / 2 + (day - .25) * Math.PI * 2, elev: 65 * Math.PI / 180 * Math.sin((day - .25) * Math.PI * 2)};
}
export function windAt(t, base) {
  try { const r = ECO?.windAt?.(t, base); if (r && isFinite(r.strength)) return r; } catch (e) { /* fallback */ }
  return {dir: base.dir + .5 * Math.sin(t * .021), strength: Math.max(0, Math.min(1.2, base.strength * (1 + .2 * Math.sin(t * .13))))};
}
// solar tracker alignment after one tracking step: state {az, elev}
export function trackSun(st, sun, dt, speed = .1) {
  try { if (ECO?.trackStep && ECO?.panelAlign) { const n = ECO.trackStep(st, sun.az, sun.elev, dt, speed); return {st: n, align: ECO.panelAlign(n.az, n.elev, sun.az, sun.elev)}; } } catch (e) { /* fallback */ }
  const d = ((sun.az - st.az + Math.PI * 3) % (Math.PI * 2)) - Math.PI, n = {az: st.az + Math.max(-speed * dt, Math.min(speed * dt, d)), elev: sun.elev};
  return {st: n, align: Math.max(0, Math.cos(n.az - sun.az))};
}
// wind turbine yaw step (turbines face upwind = dir + PI) -> {yaw, align}
export function trackWind(yaw, dir, dt, speed = .25) {
  const want = dir + Math.PI, d = ((want - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, y = yaw + Math.max(-speed * dt, Math.min(speed * dt, d));
  return {yaw: y, align: safe(ECO?.turbineAlign, [y, dir], () => Math.max(0, Math.cos(y - want)))};
}
export function tidalOutput(t) { return safe(ECO?.tidalOutput, [t], () => .9 + .1 * Math.sin(t * Math.PI * 2 / 240)); }
// solar: elev in radians, align 0..1 (how well the panel faces the sun) → multiplier 0..1
export function solarOutput(elev, align) {
  return safe(ECO?.solarOutput, [elev, align], () => elev <= 0 ? 0 : Math.pow(Math.sin(elev), .7) * (.35 + .65 * align));
}
export function windOutput(strength, align, height) {
  return safe(ECO?.windOutput, [strength, align, height], () => Math.max(0, strength) * (.25 + .75 * align) * (1 + Math.max(0, height) * .004));
}

export const ROLE = {
  army: ['assault_bot', 'rocket_bot', 'heavy_bot', 'sniper_bot', 'titan', 'scout_car', 'light_tank', 'aa_vehicle', 'main_tank', 'heavy_tank', 'artillery_vehicle', 'rocket_artillery', 'super_tank', 'siege_artillery',
    'fighter', 'bomber', 'strike_fighter', 'heavy_bomber', 'light_gunship', 'medium_gunship', 'heavy_gunship', 'patrol_boat', 'destroyer', 'cruiser', 'battleship', 'attack_sub', 'missile_sub'],
  builders: ['builder_bot', 'builder_vehicle', 'builder_plane', 'builder_boat']
};
