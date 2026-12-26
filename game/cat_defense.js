// Defences and sensors catalog (defence agent). Models live in defense_a.js (Aegis) and defense_v.js (Vex).
// stats: [armour, speed (0 = static, hidden), range, agility (turret tracking speed)]
import * as A0 from './defense_a.js';
import * as NA from './art_def_a.js';
import * as V0 from './defense_v.js';
import * as VN from './art_def_v.js';
import {DEFS} from './economy.js';
const A = {...A0, ...NA}, V = {...V0, ...VN};
const fp = (f, id) => { const q = DEFS[id]?.footprint || f; return `Footprint ${q[0]}×${q[1]}`; };
// gallery silos loop their launch; doors are closed by default and the match never calls anim
const demo = f => () => { const g = f(); g.userData.demo = true; return g; };
const e = (id, cat, tier, label, a, v, sc) => ({id, cat, tier, label, ...(sc ? {sc} : {}),
  a: {...a, build: id === 'missile_silo' ? demo(A[id]) : A[id], size: a.size ?? fp(a.fp, id)}, v: {...v, build: id === 'missile_silo' ? demo(V[id]) : V[id], size: v.size ?? fp(v.fp, id)}});
const SR = 'Short-range turrets', MR = 'Mid-range defences', LR = 'Long-range guns', NV = 'Naval defences', SE = 'Sensors';
export const CATALOG = [
  e('mg_turret', SR, 1, 'Machine-gun nest',
    {name: 'Picket MG nest', role: 'Short range. Twin machine guns behind a wedge shield; shreds robots and light vehicles. First defence you can build.', stats: [3, 0, 1, 3], fp: [5, 5]},
    {name: 'Razorwind gatling', role: 'Short range. Two rotary guns under a keel fin on three claws; very fast tracking, lighter armour.', stats: [2, 0, 1, 5], fp: [5, 5]}),
  e('cannon_turret', SR, 1, 'Cannon turret',
    {name: 'Bulwark cannon', role: 'Short range. Open pedestal gun behind a curved shield, ringed with sandbags; stops early armour.', stats: [4, 0, 2, 2], fp: [6.5, 6.5]},
    {name: 'Fang rail turret', role: 'Short range. Tripod helm with one rail; quick shots, slightly shorter reach.', stats: [3, 0, 2, 3], fp: [6.5, 6.5]}),
  e('missile_turret', SR, 1, 'Missile turret',
    {name: 'Skyward launcher', role: 'Short range, anti-air first. A raised eight-cell launcher over its search panel.', stats: [3, 0, 2, 3], fp: [5.5, 5.5]},
    {name: 'Thornspire launcher', role: 'Short range, anti-air first. Six bare missiles fanned out on a gold arc; fast salvo.', stats: [2, 0, 2, 4], fp: [5.5, 5.5]}),
  e('heavy_cannon_turret', MR, 2, 'Heavy cannon turret',
    {name: 'Citadel twin gun', role: 'Mid range. Twin sleeved cannons in a wide wedge turret on a buttressed bastion; holds a choke point.', stats: [5, 0, 3, 2], fp: [9.5, 9.5]},
    {name: 'Scourge twin rail', role: 'Mid range. A tall keel between two coil guns on a bastion; harder hitting per shot, less armour.', stats: [3, 0, 3, 3], fp: [9.5, 9.5]}),
  e('mortar_battery', MR, 2, 'Mortar battery',
    {name: 'Rainmaker mortar pit', role: 'Mid range, indirect fire. Three heavy mortars lob shells over walls and hills.', stats: [4, 0, 3, 1], fp: [10, 10]},
    {name: 'Hailstorm mortar nest', role: 'Mid range, indirect fire. Four hex tubes fire a fast ripple salvo.', stats: [3, 0, 3, 2], fp: [9.5, 9.5]}),
  e('flak_battery', MR, 2, 'Flak battery',
    {name: 'Highwall flak battery', role: 'Mid range anti-air. Open mount with four spread autocannons between side wheels and a fire-control radar; airburst shells.', stats: [4, 0, 3, 3], fp: [8, 8]},
    {name: 'Scatterstorm flak array', role: 'Mid range anti-air. Twin rotary flak pods guided by a sensor orb.', stats: [3, 0, 3, 4], fp: [8, 8]}),
  e('long_cannon', LR, 2, 'Long-range cannon',
    {name: 'Thunderhead cannon', role: 'Long range. One great gun slung between two towers, its loading deck behind; shells bases from far behind the front.', stats: [5, 0, 4, 1], fp: [12, 12]},
    {name: 'Lance rail battery', role: 'Long range. Bare accelerator slung between two A-blades: faster shells, a bit shorter range.', stats: [3, 0, 4, 2], fp: [12, 12]}, .5),
  e('long_aa', LR, 3, 'Long-range AA battery',
    {name: 'Farwatch missile battery', role: 'Long range anti-air. Four tall launch tubes on a turntable with a search radar beside them; two heavy guided missiles per salvo.', stats: [4, 0, 5, 2], fp: [12, 12]},
    {name: 'Talon lance battery', role: 'Long range anti-air. Four bare lances held in an open claw round a burning seeker core.', stats: [3, 0, 5, 3], fp: [12, 12]}, .5),
  e('plasma_artillery', LR, 3, 'Plasma artillery',
    {name: 'Maelstrom plasma gun', role: 'Very long range, late game. A caged plasma core on an open carriage feeds a ringed barrel; shells reach across most of the map.', stats: [5, 0, 5, 1], fp: [15, 15]},
    {name: 'Sunspear plasma lance', role: 'Very long range, late game. Open twin-prong accelerator with a floating ring array.', stats: [3, 0, 5, 2], fp: [15, 15]}, .36),
  e('missile_silo', LR, 3, 'Strategic missile silo',
    {name: 'Sovereign strategic silo', role: 'Map-wide strike. Blast doors open and a heavy missile rises; huge blast, long reload.', stats: [5, 0, 5, 0], fp: [14, 14]},
    {name: 'Nightfall iris silo', role: 'Map-wide strike. Six iris petals fold open to launch; slightly faster reload.', stats: [4, 0, 5, 0], fp: [15, 15]}),
  e('torpedo_launcher', NV, 1, 'Torpedo launcher',
    {name: 'Riptide torpedo platform', role: 'Short-mid range, anti-submarine. Twin-hull raft with a three-tube launcher and a loading deck.', stats: [4, 0, 2, 2], fp: [6, 9]},
    {name: 'Spineray torpedo buoy', role: 'Short-mid range, anti-submarine. Ray-shaped float with two long tubes on its spine.', stats: [3, 0, 2, 3], fp: [7, 7]}),
  e('radar_tower', SE, 1, 'Radar tower',
    {name: 'Watchpost radar mast', role: 'Radar range: medium. Lattice mast with a rotating antenna; reveals units on the minimap.', stats: [2, 0, 3, 0], fp: [5, 5]},
    {name: 'Needle radar spire', role: 'Radar range: medium (a little shorter). Hex spire with a spinning blade antenna.', stats: [1, 0, 3, 0], fp: [5, 5]}),
  e('sonar_station', SE, 1, 'Sonar station',
    {name: 'Listening buoy', role: 'Sonar range: medium. Built on water; a round float with three listening pods on arms.', stats: [2, 0, 3, 0], fp: [7, 7]},
    {name: 'Echo raft', role: 'Sonar range: medium. Twin floats, a turning ear trumpet and a deep sensor lance.', stats: [1, 0, 3, 0], fp: [6, 6]}),
  e('advanced_radar', SE, 2, 'Advanced radar',
    {name: 'Panorama radar dome', role: 'Radar range: long. Geodesic radome plus a large search antenna; sees far beyond the front line.', stats: [3, 0, 4, 0], fp: [11, 8]},
    {name: 'Corona array', role: 'Radar range: long. Rotating phased-array panels under a floating halo ring.', stats: [2, 0, 4, 0], fp: [10, 10]}),
  e('satellite_uplink', SE, 3, 'Satellite uplink',
    {name: 'Skywatch uplink', role: 'End game. Large dish tracks its own satellite: radar coverage over the whole map.', stats: [4, 0, 5, 0], fp: [13, 13]},
    {name: 'Starseer uplink', role: 'End game. Gold-rimmed dish linked to a stealth satellite: whole-map radar.', stats: [3, 0, 5, 0], fp: [14, 14]})
];
