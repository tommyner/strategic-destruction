// Steel Horizon tooltip texts. Owned by the UI agent. infoOf(id, faction) -> {what, rows: [[name, value]], good, bad} from the live definitions.
import {getDef} from './play_data.js';

// button names: short enough for one line under a picture
const SHORT = {
  metal_extractor: 'Extractor', adv_metal_extractor: 'Adv. extractor', apex_extractor: 'Apex extractor', metal_maker: 'Metal maker', adv_metal_maker: 'Adv. maker', solar_tracker: 'Solar tracker', adv_solar: 'Solar array', wind_turbine: 'Wind turbine', adv_wind_turbine: 'Adv. turbine',
  tidal_generator: 'Tidal gen.', geothermal_plant: 'Geothermal', fusion_reactor: 'Fusion reactor', adv_fusion: 'Adv. fusion', energy_storage: 'Energy store', metal_storage: 'Metal store', adv_energy_storage: 'Big en. store', adv_metal_storage: 'Big met. store',
  mg_turret: 'MG turret', cannon_turret: 'Cannon turret', missile_turret: 'Missile turret', aa_turret: 'AA gun', torpedo_launcher: 'Torpedoes', heavy_cannon_turret: 'Heavy cannon', mortar_battery: 'Mortars', flak_battery: 'Flak battery', long_cannon: 'Long cannon', plasma_artillery: 'Plasma gun',
  missile_silo: 'Missile silo', gatling_tower: 'Gatling gun', wall_segment: 'Wall', naval_mine_field: 'Sea mines', anti_missile: 'Anti-missile', shield_generator: 'Shield', continental_cannon: 'Continental', lone_howitzer: 'Lone howitzer', farreach_cannon: 'Farreach gun', highspan_cannon: 'Highspan gun', worldspan_cannon: 'Worldspan gun', march_artillery: 'March gun', long_range_radar: 'Long radar', advanced_radar: 'Adv. radar', advanced_sonar: 'Adv. sonar', deep_sonar_array: 'Deep sonar', satellite_uplink: 'Satellite link', orbital_network: 'Orbital net', rail_artillery: 'Rail gun', rapid_howitzer: 'Rapid howitzer', siege_artillery: 'Siege gun',
  rocket_bot: 'Rocket robot', flak_bot: 'Flak robot', adv_builder_bot: 'Engineer', adv_builder_vehicle: 'Engineer', adv_builder_plane: 'Engineer', builder_vehicle: 'Builder truck', builder_plane: 'Builder plane', builder_sub: 'Builder sub', aa_vehicle: 'Flak vehicle', aa_buggy: 'AA buggy', aa_boat: 'AA boat', main_tank: 'Main tank',
  heavy_hover_tank: 'Heavy hover', heavy_amphibious_tank: 'Heavy amphib.', amphibious_tank: 'Amphib. tank', rocket_artillery: 'Rocket truck', land_dreadnought: 'Dreadnought', radar_plane: 'Radar plane', patrol_seaplane: 'Patrol seapl.', torpedo_seaplane: 'Torpedo seapl.', flying_boat: 'Flying boat', air_pad: 'Repair pad', attack_sub: 'Attack sub', missile_sub: 'Missile sub', heavy_sub: 'Heavy sub', apex_sub: 'Apex sub', medium_gunship: 'Med. gunship'
};
export function shortName(id, label) { if (SHORT[id]) return SHORT[id]; return String(label || id.replace(/_/g, ' ')).replace(/ ?\(AA\)/, '').replace(/^Advanced /, 'Adv. '); }

const WHAT = {
  metal_extractor: 'Digs metal out of a deposit. Your main source of metal.', adv_metal_extractor: 'A stronger drill for a metal deposit.', apex_extractor: 'The strongest drill for a metal deposit.', solar_tracker: 'Makes energy from sunlight and turns with the sun. Weak at night.', adv_solar: 'Large field of panels that follows the sun. Weak at night.',
  wind_turbine: 'Makes energy from wind. Output changes with the weather and is better on high ground.', adv_wind_turbine: 'Large turbine: more energy from the same wind, best on high ground.', tidal_generator: 'Steady energy from the sea, day and night.', geothermal_plant: 'Steady energy from a steam vent.', fusion_reactor: 'Steady, strong energy. Explodes when destroyed.',
  adv_fusion: 'Very strong, steady energy. Explodes hard when destroyed.', apex_reactor: 'The strongest power plant. Its explosion levels a base.', energy_storage: 'Lets you store more energy.', adv_energy_storage: 'Lets you store much more energy.', metal_storage: 'Lets you store more metal.', adv_metal_storage: 'Lets you store much more metal.',
  radar_tower: 'Shows enemies on the map far beyond sight.', advanced_radar: 'Radar with a much longer reach.', long_range_radar: 'Radar over most of the map.', sonar_station: 'Finds submarines and ships.', sonar_buoy: 'Small, cheap ear for submarines.', advanced_sonar: 'Sonar with a longer reach.', deep_sonar_array: 'Sonar over a whole sea.',
  mg_turret: 'Fast gun against light units that come close.', cannon_turret: 'Solid gun against ground attacks.', missile_turret: 'Long-reaching missiles against aircraft.', torpedo_launcher: 'Torpedoes against ships and submarines.', heavy_cannon_turret: 'Heavy gun that stops tanks.', mortar_battery: 'Lobs shells over walls and hills at ground units.',
  flak_battery: 'Wide air bursts that tear up groups of aircraft.', missile_silo: 'Builds strategic missiles. You choose the target anywhere on the map.', assault_bot: 'Cheap fighter for the first attacks.', rocket_bot: 'Walks with your army and shoots at aircraft.', heavy_bot: 'Tough robot with cannon and rockets.', sniper_bot: 'Hits one target very hard from far away.', titan: 'Giant walker that leads an assault.', apex_walker: 'The largest walker. Fights everything.',
  scout_car: 'Fast and cheap. Finds the enemy.', light_tank: 'Quick, cheap tank for the early game.', aa_vehicle: 'Flak that travels with your tanks.', heavy_tank: 'Slow, thick armour, big gun.', artillery_vehicle: 'Shells buildings from outside their range.', rocket_artillery: 'Fires a salvo of rockets over a wide area.', super_tank: 'Very heavy tank with its own flak.', siege_artillery: 'Very long reach against bases.', march_artillery: 'Moving gun with the reach of a big fixed one.', radar_vehicle: 'Brings radar along with your army.',
  land_dreadnought: 'Rolling fortress with long guns and its own flak.', fighter: 'Shoots down aircraft.', bomber: 'Drops bombs on buildings and ground units.', radar_plane: 'Flying radar with a wide view.', strike_fighter: 'Fights aircraft and strikes ground targets.', heavy_bomber: 'Heavy bomb load with guns for its own defence.', stealth_bomber: 'Bombs targets behind the enemy radar.', sky_fortress: 'Flying battleship. Fights everything.', light_gunship: 'Hovers and fires at ground units.', medium_gunship: 'Stronger gunship with cannon and rockets.', heavy_gunship: 'Armoured gunship that also defends itself in the air.',
  patrol_seaplane: 'Scouts the sea with sonar and a light gun. Lands on water.', torpedo_seaplane: 'Torpedoes against ships and submarines. Lands on water.', flying_boat: 'Heavy missiles from long range. Lands on water.', air_pad: 'Repairs landed aircraft. Four places.',
  patrol_boat: 'All-round small ship. Also hunts submarines.', aa_boat: 'Protects ships from aircraft.', destroyer: 'Escort that fights ships, submarines and aircraft.', cruiser: 'Long guns and missiles against ships and shores.', battleship: 'Huge guns that shell the coast from far out.', flagship: 'The largest ship. Leads a fleet.', attack_sub: 'Sinks ships unseen. Only sonar finds it.', missile_sub: 'Fires missiles at land from under water.', heavy_sub: 'Heavy torpedoes and long-range missiles.'
};
const num = n => Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-US') : String(+(+n).toFixed(1)), far = r => r >= 50000 ? 'whole map' : `${Math.round(r)} m`;
const list = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || '';
const cache = new Map();

export function infoOf(id, f = 'a') {
  const d = getDef(id, f); if (!d) return null; const hit = cache.get(id + f); if (hit?.d === d) return hit;
  const ws = d.weapons.filter(w => !w.strategic && !w.interceptor && w.trigger !== 'proximity'), hits = k => ws.some(w => w[k]), rows = [], good = [], bad = [];
  const mobile = d.domain === 'air' ? 'aircraft' : d.domain === 'sea' ? 'ship' : d.domain === 'sub' ? 'submarine' : 'unit';
  let what = WHAT[id] || '';
  if (d.commander) what = 'Your leader: builds, repairs and fights. Keep it alive.';
  else if (d.factory) { const l = d.produces.map(p => getDef(p, f)).filter(Boolean); what = `Builds ${l.length} types: ${list(l.sort((a, b) => b.tier - a.tier).slice(0, 3).map(q => shortName(q.id, q.label).toLowerCase().replace(/^(aa|mg)\b/, s => s.toUpperCase())))}${l.length > 3 ? ' …' : ''}.`; }
  else if (d.builder) what = `Builds structures, repairs and helps other builders. ${d.tier > 1 ? 'Knows the higher tiers. ' : ''}Unarmed.`;
  if (d.note) what = what ? `${what} ${d.note}` : d.note;
  if (d.income.m) rows.push(['Makes', `+${num(d.income.m)} metal/s`]); if (d.income.e) rows.push(['Makes', `+${num(d.income.e)} energy/s`]);
  if (d.upkeep.e) rows.push(['Uses', `${num(d.upkeep.e)} energy/s`]);
  if (d.storage.m && !d.commander) rows.push(['Stores', `${num(d.storage.m)} metal`]); if (d.storage.e && !d.commander) rows.push(['Stores', `${num(d.storage.e)} energy`]);
  rows.push(['Health', num(d.hp)]); if (d.kind === 'unit') rows.push(['Speed', num(d.speed)]);
  const wide = k => Math.max(0, ...ws.filter(w => w[k]).map(w => w.range)), rg = Math.max(wide('ground'), wide('sea')), ra = wide('air'), dps = ws.reduce((s, w) => s + w.dmg * w.salvo / w.reload, 0);
  const bombs = ws.some(w => w.type === 'bomb'); { if (rg) rows.push(['Range', bombs ? 'drops on target' : far(rg)]); if (ra && ra !== rg) rows.push(['Range, air', far(ra)]); if (!rg && !ra && wide('sub')) rows.push(['Range', far(wide('sub'))]); }
  if (ws.length) rows.push(['Damage', `${num(dps)}/s`]);
  { const E = Math.max(0, ...ws.map(w => w.energyPerShot || 0)), n = Math.max(0, ...ws.map(w => w.minRange || 0)); if (E >= 900) rows.push(['Per shot', `${num(E)} energy`]); if (n >= 120) rows.push(['Cannot hit within', far(n)]); }
  if (d.radar) rows.push(['Radar', far(d.radar)]); if (d.sonar) rows.push(['Sonar', far(d.sonar)]); if (d.jam) rows.push(['Hides', `within ${far(d.jam)}`]); if (d.shield) rows.push(['Shield', `${num(d.shield.hp)}, ${far(d.shield.radius)}`]); if (d.buildPower) rows.push(['Build power', num(d.buildPower)]);
  if (ws.length) {
    // only what the numbers say: which targets it can hit, spread, damage per hit, reach
    const t = [hits('ground') && (hits('sea') ? 'ground and ships' : 'ground'), hits('air') && 'aircraft', hits('sea') && !hits('ground') && 'ships', hits('sub') && 'submarines'].filter(Boolean); if (t.length) good.push(t.join(', ') + (t.length === 1 && !hits('ground') ? ' only' : ''));
    if (ws.some(w => w.aoe >= 10)) good.push('groups (hits an area)'); const top = Math.max(...ws.map(w => w.dmg)); if (top >= 200 && ws.every(w => w.aoe < 10)) good.push('strong single targets');
    if (!hits('air')) bad.push('aircraft'); if (!hits('ground') && !hits('sea')) bad.push('anything on the ground');
    if (/^(siege_|plasma_)?artillery|howitzer|mortar|long_cannon|march_artillery|(farreach|highspan|worldspan)_cannon/.test(id)) bad.push('fast units (slow shells)'); if (ws.some(w => w.far)) bad.push('commanders (a quarter of the damage)'); if (d.kind === 'unit' && d.hp < 700 && d.tier === 1) bad.push('turrets');
  } else if (d.kind === 'unit') bad.push(`any armed ${mobile === 'unit' ? 'enemy' : mobile}`);
  const r = {d, what, rows, good: good.join(', '), bad: bad.join(', ')}; cache.set(id + f, r); return r;
}
