// Strategic Destruction tooltip texts. Owned by the UI agent. infoOf(id, faction) -> {what, use: [special use with its key], hits, rows: [[name, value]], good, bad} from the live definitions. The build tooltip and the plate of a selected unit both show it.
import {getDef, GRID, isPlant} from './play_data.js';
import {ORDERS as OK} from './keys.js';

// button names: short enough for one line under a picture
const SHORT = {
  metal_extractor: 'Extractor', adv_metal_extractor: 'Adv. extractor', apex_extractor: 'Apex extractor', metal_maker: 'Metal maker', adv_metal_maker: 'Adv. maker', solar_tracker: 'Solar tracker', adv_solar: 'Solar array', wind_turbine: 'Wind turbine', adv_wind_turbine: 'Adv. turbine',
  tidal_generator: 'Tidal gen.', geothermal_plant: 'Geothermal', fusion_reactor: 'Fusion reactor', adv_fusion: 'Adv. fusion', energy_storage: 'Energy store', metal_storage: 'Metal store', adv_energy_storage: 'Big en. store', adv_metal_storage: 'Big met. store',
  mg_turret: 'MG turret', cannon_turret: 'Cannon turret', missile_turret: 'Missile turret', aa_turret: 'AA gun', torpedo_launcher: 'Torpedoes', depth_cannon: 'Depth cannon', heavy_depth_cannon: 'Hvy depth can.', torpedo_plane: 'Torpedo plane', float_fighter: 'Sea fighter', heavy_cannon_turret: 'Heavy cannon', mortar_battery: 'Mortars', flak_battery: 'Flak battery', long_cannon: 'Long cannon', plasma_artillery: 'Plasma gun',
  missile_silo: 'Missile silo', long_aa: 'Long-range AA', gatling_tower: 'Gatling gun', wall_segment: 'Wall', naval_mine_field: 'Sea mines', anti_missile: 'Anti-missile', shield_generator: 'Shield', continental_cannon: 'Continental', lone_howitzer: 'Lone howitzer', farreach_cannon: 'Farreach gun', highspan_cannon: 'Highspan gun', worldspan_cannon: 'Worldspan gun', cataclysm_cannon: 'Cataclysm gun', march_artillery: 'March gun', long_range_radar: 'Long radar', advanced_radar: 'Adv. radar', advanced_sonar: 'Adv. sonar', deep_sonar_array: 'Deep sonar', satellite_uplink: 'Satellite link', orbital_network: 'Orbital net', rail_artillery: 'Rail gun', rapid_howitzer: 'Rapid howitzer', siege_artillery: 'Siege gun',
  rocket_bot: 'Rocket robot', flak_bot: 'Flak robot', adv_builder_bot: 'Engineer', adv_builder_vehicle: 'Engineer', adv_builder_plane: 'Engineer', adv_builder_boat: 'Engineer ship', adv_builder_sub: 'Engineer sub', hunter_sub: 'Hunter sub', artillery_ship: 'Bombard. ship', nuclear_sub: 'Nuclear sub', builder_vehicle: 'Builder truck', builder_plane: 'Builder plane', builder_sub: 'Builder sub', aa_vehicle: 'Flak vehicle', aa_buggy: 'AA buggy', aa_boat: 'AA boat', main_tank: 'Main tank',
  heavy_hover_tank: 'Heavy hover', heavy_amphibious_tank: 'Heavy amphib.', amphibious_tank: 'Amphib. tank', rocket_artillery: 'Rocket truck', land_dreadnought: 'Dreadnought', radar_plane: 'Radar plane', patrol_seaplane: 'Patrol seapl.', torpedo_seaplane: 'Torpedo seapl.', flying_boat: 'Flying boat', air_pad: 'Repair pad', attack_sub: 'Attack sub', missile_sub: 'Missile sub', heavy_sub: 'Heavy sub', apex_sub: 'Apex sub', medium_gunship: 'Med. gunship'
};
export function shortName(id, label) { if (SHORT[id]) return SHORT[id]; return String(label || id.replace(/_/g, ' ')).replace(/ ?\(AA\)/, '').replace(/^Advanced /, 'Adv. '); }

const WHAT = {
  metal_extractor: 'Digs metal out of a deposit. Your main source of metal.', adv_metal_extractor: 'A stronger drill for a metal deposit.', apex_extractor: 'The strongest drill for a metal deposit.', solar_tracker: 'Makes energy from sunlight and turns with the sun. Weak at night.', adv_solar: 'Large field of panels that follows the sun. Weak at night.',
  wind_turbine: 'Makes energy from wind. Output changes with the weather and is better on high ground.', adv_wind_turbine: 'Large turbine: more energy from the same wind, best on high ground.', tidal_generator: 'Steady energy from the sea, day and night.', geothermal_plant: 'Steady energy from a steam vent.', fusion_reactor: 'Steady, strong energy. Explodes when destroyed.',
  adv_fusion: 'Very strong, steady energy. Explodes hard when destroyed.', apex_reactor: 'The strongest power plant. Its explosion levels a base.', energy_storage: 'Lets you store more energy.', adv_energy_storage: 'Lets you store much more energy.', metal_storage: 'Lets you store more metal.', adv_metal_storage: 'Lets you store much more metal.',
  radar_tower: 'Shows enemies on the map far beyond sight.', advanced_radar: 'Radar with a much longer reach.', long_range_radar: 'Radar over most of the map.', sonar_station: 'Finds submarines and ships.', coastal_sonar: 'Finds submarines, stands on land.', sonar_vehicle: 'Carries sonar along the shore.', sonar_boat: 'Finds submarines for the whole fleet.', sonar_plane: 'Flying sonar: finds submarines fast.', sonar_buoy: 'Small, cheap ear for submarines.', advanced_sonar: 'Sonar with a longer reach.', deep_sonar_array: 'Sonar over a whole sea.',
  mg_turret: 'Fast gun against light units that come close.', cannon_turret: 'Solid gun against ground attacks.', missile_turret: 'Long-reaching missiles against aircraft.', torpedo_launcher: 'Torpedoes against ships and submarines.', depth_cannon: 'Sinks submarines from the shore, and hears them itself.', heavy_depth_cannon: 'Sinks submarines far out at sea, from the shore.', torpedo_plane: 'Torpedoes ships and submarines from the air.', float_fighter: 'Fighter that lands on water between flights.', heavy_cannon_turret: 'Heavy gun that stops tanks.', mortar_battery: 'Lobs shells over walls and hills at ground units.',
  long_aa: 'Heavy missiles that hit aircraft from very far away. Own radar.', flak_battery: 'Wide air bursts that tear up groups of aircraft.', missile_silo: 'Builds strategic missiles. You choose the target anywhere on the map.', assault_bot: 'Cheap fighter for the first attacks.', rocket_bot: 'Walks with your army and shoots at aircraft.', heavy_bot: 'Tough robot with cannon and rockets.', sniper_bot: 'Hits one target very hard from far away.', titan: 'Giant walker that leads an assault.', apex_walker: 'The largest walker. Fights everything.',
  scout_car: 'Fast and cheap. Finds the enemy.', light_tank: 'Quick, cheap tank for the early game.', aa_vehicle: 'Flak that travels with your tanks.', heavy_tank: 'Slow, thick armour, big gun.', artillery_vehicle: 'Shells buildings from outside their range.', rocket_artillery: 'Fires a salvo of rockets over a wide area.', super_tank: 'Very heavy tank with its own flak.', siege_artillery: 'Very long reach against bases.', march_artillery: 'Moving gun with the reach of a big fixed one.', radar_vehicle: 'Brings radar along with your army.',
  land_dreadnought: 'Rolling fortress with long guns and its own flak.', fighter: 'Shoots down aircraft.', bomber: 'Drops bombs on buildings and ground units.', radar_plane: 'Flying radar with a wide view.', strike_fighter: 'Fights aircraft and strikes ground targets.', heavy_bomber: 'Heavy bomb load with guns for its own defence.', stealth_bomber: 'Bombs targets behind the enemy radar.', sky_fortress: 'Flying battleship. Fights everything.', light_gunship: 'Hovers and fires at ground units.', medium_gunship: 'Stronger gunship with cannon and rockets.', heavy_gunship: 'Armoured gunship that also defends itself in the air.',
  patrol_seaplane: 'Scouts the sea with sonar and a light gun.', torpedo_seaplane: 'Hunts ships and submarines from the air.', flying_boat: 'Flying missile battery of the fleet.', air_pad: 'Repair place for aircraft.', main_tank: 'The backbone of a tank army: good gun, good armour.',
  patrol_boat: 'All-round small ship. Also hunts submarines.', aa_boat: 'Protects ships from aircraft.', destroyer: 'Escort that fights ships, submarines and aircraft.', cruiser: 'Long guns and missiles against ships and shores.', battleship: 'Huge guns that shell the coast from far out.', flagship: 'The largest ship. Leads a fleet and fights everything.', attack_sub: 'Sinks ships unseen. Only sonar finds it.', missile_sub: 'Fires missiles at land from under water.', heavy_sub: 'Heavy torpedoes and long-range missiles.'
};
const num = n => Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-US') : String(+(+n).toFixed(1)), far = r => r >= 50000 ? 'whole map' : `${Math.round(r)} m`;
const kilo = n => n >= 10000 ? num(n / 1000) + 'k' : num(n);
const list = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || '';
const lower = t => String(t || '').replace(/\b[A-Z][a-z]+/g, w => w.toLowerCase()); // AA and MG stay as they are
const cache = new Map();

export function infoOf(id, f = 'a') {
  const d = getDef(id, f); if (!d) return null; const hit = cache.get(id + f); if (hit?.d === d) return hit;
  const ws = d.weapons.filter(w => !w.strategic && !w.interceptor && w.trigger !== 'proximity'), hits = k => ws.some(w => w[k]), rows = [], good = [], bad = [], use = [];
  let what = WHAT[id] || '';
  if (d.commander) what = 'Your leader: builds, repairs and fights. Keep it alive.';
  else if (d.factory) { const l = d.produces.map(p => getDef(p, f)).filter(Boolean).sort((a, b) => b.tier - a.tier), n = [...new Set(l.map(q => lower(q.label).replace(/ ?\(AA\)/, '')))]; what = `Builds ${n.length > 3 ? n.slice(0, 3).join(', ') + ` and ${n.length - 3} more` : list(n)}.${d.repairs ? ' Also repairs what stands beside it.' : ''}`; }
  else if (d.builder) what = `Builds structures, repairs and helps other builders. ${d.tier > 1 ? 'Knows the higher tiers. ' : ''}Unarmed.`;
  if (d.note) what = what ? `${what} ${d.note}` : d.note;
  if (d.income.m) rows.push(['Makes', `+${num(d.income.m)} metal/s`]); if (d.income.e) rows.push(['Makes', `${d.solar || d.wind ? 'up to ' : ''}+${num(d.income.e)} energy/s`]);
  if (d.upkeep.e) rows.push(['Uses', `${num(d.upkeep.e)} energy/s`]);
  if (d.storage.m && !d.commander) rows.push(['Stores', `${num(d.storage.m)} metal`]); if (d.storage.e && !d.commander) rows.push(['Stores', `${num(d.storage.e)} energy`]);
  rows.push(['Health', num(d.hp)]); if (d.kind === 'unit') rows.push(['Speed', num(d.speed)]);
  const wide = k => Math.max(0, ...ws.filter(w => w[k]).map(w => w.range)), rg = Math.max(wide('ground'), wide('sea')), ra = wide('air'), dpsOf = k => ws.reduce((s, w) => s + (k.some(q => w[q]) ? w.dmg * w.salvo / w.reload : 0), 0);
  const bombs = ws.some(w => w.type === 'bomb'); { if (rg) rows.push(['Range', bombs ? 'drops on target' : far(rg)]); if (ra && ra !== rg) rows.push(['Range, air', far(ra)]); if (!rg && !ra && wide('sub')) rows.push(['Range', far(wide('sub'))]); }
  // damage per second against each kind of target: guns that cannot hit it do not count
  { const g = dpsOf(['ground', 'sea']), a = dpsOf(['air']), u = dpsOf(['sub']), torp = !hits('ground') && hits('sea'); if (g) rows.push(['Damage', `${num(g)}/s`]); if (a && Math.abs(a - g) > .5) rows.push([g ? 'Damage, air' : 'Damage', `${num(a)}/s`]); if (u && !torp) rows.push(['Damage, subs', `${num(u)}/s`]); }
  { const E = Math.max(0, ...ws.map(w => w.energyPerShot || 0)), n = Math.max(0, ...ws.map(w => w.minRange || 0)); if (E) rows.push(['Per shot', `${kilo(E)} energy`]); if (n >= 50) rows.push(['Min. range', far(n)]); }
  for (const w of d.weapons) { // weapons that are not fired like a gun: strategic missiles, interceptors, mines
    if (w.strategic) { rows.push([ws.length ? 'Missile range' : 'Range', w.range < 50000 ? far(w.range) : 'whole map'], [ws.length ? 'Missile damage' : 'Damage', num(w.dmg)], ['Blast', `${num(w.aoe)} m`]); if (w.stock) rows.push(['Missile', `${num(w.stock.m)} metal`], ['Missile', `${kilo(w.stock.e)} energy`]); }
    else if (w.interceptor) { rows.push(['Range', far(w.range)]); if (w.stock) rows.push(['Per shot', `${num(w.stock.m)} metal`], ['Per shot', `${kilo(w.stock.e)} energy`]); } else if (w.trigger === 'proximity') rows.push(['Damage', `${num(w.dmg)} per mine`]);
  }
  if (d.sight > 30) rows.push(['Sight', far(d.sight)]);
  if (d.radar) rows.push(['Radar', far(d.radar)]); if (d.sonar) rows.push(['Sonar', far(d.sonar)]); if (d.reveal) rows.push(['Shows subs', `within ${far(d.reveal)}`]); if (d.jam) rows.push(['Hides', `within ${far(d.jam)}`]); if (d.shield) rows.push(['Shield', `${num(d.shield.hp)}, ${far(d.shield.radius)}`]); if (d.buildPower) rows.push(['Build power', num(d.buildPower)]);
  const canHit = d.silo && !ws.length ? 'everything in the blast' : d.antiMissile ? 'strategic missiles, shells of the largest guns' : d.mine ? 'ships, submarines' : [hits('ground') && 'ground', hits('sea') && 'ships', hits('air') && 'aircraft', hits('sub') && 'submarines'].filter(Boolean).join(', ');
  if (ws.length && !hits('ground') && !hits('sea') && !hits('air')) { good.push('submarines'); bad.push('everything above the water'); }
  else if (ws.length) {
    // only what the numbers say: targets, spread, damage per hit, reach
    const land = hits('ground'), air = hits('air'), aa = air && !land && !hits('sea'), torp = !land && hits('sea'), G = ws.filter(w => w.ground || w.sea), main = [...(aa ? ws : G)].sort((a, b) => b.dmg * b.salvo / b.reload - a.dmg * a.salvo / a.reload)[0];
    const slow = /^(shell|artillery)$/.test(main.type) || id === 'plasma_artillery', area = G.some(w => w.aoe >= 10), light = /^mg$/.test(main.type), exact = /^(laser|beam|rail)$/.test(main.type), far0 = Math.max(0, ...G.map(w => w.range));
    if (aa) good.push(ws.some(w => w.aoe >= 5) ? 'groups of aircraft' : 'single aircraft'); else if (torp) good.push('ships and submarines'); else if (bombs) good.push('buildings and slow groups');
    else { if (slow && far0 >= 250) good.push('buildings and turrets'); if (area) good.push('groups (hits an area)'); if (main.type === 'laser' && main.dmg < 150) good.push('fast units (it never misses)'); else if (!area && !light && (exact || main.dmg >= 200)) good.push('strong single targets'); if (light) good.push('light units'); if (!good.length) good.push(d.tier > 1 ? 'tanks and turrets' : 'light tanks and robots'); }
    const airy = air && !bombs && wide('air') >= 150 && dpsOf(['air']) >= (d.tier > 2 ? 100 : 30); if (!aa && airy) good.push('aircraft'); if (!torp && hits('sub')) good.push('submarines');
    if (!air) bad.push('aircraft'); else if (!aa && !airy) bad.push(bombs ? 'fighters' : 'strong air attacks'); if (aa) bad.push('everything on the ground'); if (torp && !d.silo) bad.push('everything on land'); if (light && !aa) bad.push('thick armour'); if (exact && !area) bad.push('large groups');
    if (slow) bad.push('fast units (slow shells)'); if (ws.some(w => w.far)) bad.push('commanders (a quarter of the damage)'); if (d.kind === 'unit' && !d.air && !aa && d.hp < 700 && d.tier === 1) bad.push('turrets'); if (d.air) bad.push('anti-air guns'); if (d.domain === 'sea' && !hits('sub')) bad.push('submarines');
    if (!bad.length) bad.push('guns with a longer reach');
  } else if (d.kind === 'unit') bad.push(d.air ? 'fighters and anti-air guns' : d.domain === 'sub' ? 'torpedoes and depth charges' : 'every armed enemy');
  // special use, with its key
  const key = k => OK[k][1], own = f => Math.max(0, ...ws.filter(w => w.ground).map(w => w.range)) >= f;
  if (d.scan) use.push(`${key('scan')}: aim the satellite at a place, it arrives after ${d.scan.lead} s and shows everything within ${far(d.scan.radius)} for ${d.scan.time} s`);
  if (d.silo) use.push(`${key('launch')}: launch, then click the target`);
  if (d.builder) use.push(`${key('assist')}: help a builder or factory`, `${key('repair')}: repair`, `${key('reclaim')}: take wrecks for metal`);
  if (d.commander) use.push('Its short beam melts what comes close'); if (d.factory) use.push('Right-click: where new units go', `${key('patrol')} or Ctrl+right-click: new units patrol there`);
  if (own(200) && !d.air && !d.commander) use.push(`${key('ground')}: fire at a place`);
  if (d.air && d.kind === 'unit' && !d.builder) use.push(d.seaplane ? `${key('land')}: land on water` : `${key('land')}: land${d.hover ? '' : ', also on a repair pad or carrier'}`);
  if (/^(air_pad|carrier)$/.test(id)) use.push(`Select aircraft, ${key('land')}, click it: they land here`);
  if (d.kind === 'building' && (d.solar || d.wind || d.tidal || d.extractor || d.converter || d.shield || d.income.e > 0 || (d.radar || d.sonar || d.jam || d.sweep || d.armed) && d.upkeep.e > 0)) use.push(`${key('power')}: switch on or off`);
  if (d.solar) use.push('Moonlight: at night it still makes 25 to 35%');
  if (isPlant(d)) use.push(`Side by side with other energy buildings: +${Math.round(GRID.per * 100)}% each, up to +${Math.round(GRID.per * GRID.max * 100)}%`);
  if (d.upgradeTo && getDef(d.upgradeTo, f)) { const u = getDef(d.upgradeTo, f), l = (u.produces || []).filter(i => !(d.produces || []).includes(i)).map(i => getDef(i, f)?.label.toLowerCase()).filter(Boolean); use.push(`${key('upgrade')}: upgrade to tier ${u.tier}${l.length ? ', adds ' + l.join(', ') : ''}`); }
  if (d.reveal) use.push('Submarines close by are shown in full, further out as dots');
  if (d.under) use.push('Lies under water: ships pass over it, only sonar finds it, only torpedoes and depth charges hit it');
  const r = {d, what, use, hits: canHit, rows, good: good.join(', '), bad: bad.join(', ')}; cache.set(id + f, r); return r;
}
