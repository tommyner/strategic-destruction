// Data check for economy.js (economy agent). Run: node eco_check.js   (Node 22+; exit code 1 on any problem)
// Checks references, upgrade chains, tier steps, reachability for both factions, and prints payback and cost tables.
import fs from 'node:fs';
import * as E from './economy.js';
const D = E.DEFS, bad = [], err = m => bad.push(m), pad = (s, n) => String(s).padEnd(n), num = (x, n = 8, d = 0) => (isFinite(x) ? x.toFixed(d) : '-').padStart(n);

// --- roster from SPEC.md ---
const spec = fs.readFileSync(new URL('./SPEC.md', import.meta.url), 'utf8');
const roster = new Set();
for (const line of spec.split('\n')) {
  if (!/^\*\*(Land|Air|Factories|Defences|Economy)|^- \*\*(Land|Air|Factories|Defences|Economy)/.test(line)) continue;
  for (const m of line.matchAll(/`([a-z0-9_/]+)`/g)) {
    const id = m[1]; if (/_[av]$|^openDoors|^amphib$|\.js/.test(id)) continue;
    if (/\/t2/.test(id)) { const b = id.split('_t1')[0]; for (const t of [1, 2, 3]) roster.add(`${b}_t${t}`); } else if (/_/.test(id) || D[id]) roster.add(id);
  }
}
for (const id of ['titan', 'fighter', 'bomber', 'destroyer', 'cruiser', 'battleship', 'carrier', 'flagship']) roster.add(id);
for (const id of [...roster].filter(i => !D[i] && !/\/|2$/.test(i))) err('in SPEC but not in DEFS: ' + id);

// --- references ---
const DOM = {unit: ['land', 'hover', 'amphib', 'air', 'sea', 'sub'], building: ['building', 'water_building']}, WT = 'mg cannon shell artillery missile rocket bomb torpedo flak laser rail plasma beam depth_charge nuke interceptor doomsday'.split(' ');
for (const [id, d] of Object.entries(D)) {
  if (!DOM[d.kind]?.includes(d.domain)) err(`${id}: domain ${d.domain}`);
  if (!E.TIERS.includes(d.tier)) err(`${id}: tier`);
  for (const k of ['hp', 'sight']) if (!(d[k] > 0)) err(`${id}: ${k}`);
  if (d.kind === 'unit' && !(d.speed > 0 && d.turn > 0)) err(`${id}: speed/turn`);
  if (d.kind === 'building' && !(d.footprint?.length === 2 && d.placement)) err(`${id}: footprint/placement`);
  if (id !== 'commander_t1' && !(d.buildTime > 0 && d.cost.m + d.cost.e > 0)) err(`${id}: cost/buildTime`);
  for (const k of [...(d.produces || []), ...(d.builds || [])]) if (!D[k]) err(`${id}: unknown ${k}`);
  for (const k of d.produces || []) if (D[k] && (D[k].kind !== 'unit' || D[k].tier > d.tier)) err(`${id}: produces ${k}`);
  for (const k of d.builds || []) if (D[k] && D[k].kind !== 'building') err(`${id}: builds unit ${k}`);
  if (d.group === 'factory' && !d.produces?.length) err(`${id}: produces nothing`);
  if (d.upgradeTo) { const u = D[d.upgradeTo]; if (!u) err(`${id}: upgradeTo`); else if (u.upgradeFrom !== id || u.tier !== d.tier + 1) err(`${id} -> ${d.upgradeTo}: chain`); }
  if (d.upgradeFrom && D[d.upgradeFrom]?.upgradeTo !== id) err(`${id}: upgradeFrom`);
  for (const w of d.weapons) {
    if (!WT.includes(w.type)) err(`${id}: weapon ${w.type}`);
    if (w.type !== 'interceptor' && !(w.dmg > 0 && w.range > 0 && (w.air || w.ground || w.sea || w.sub))) err(`${id}: weapon data ${w.type}`);
    if (!w.reload && !w.stockpile) err(`${id}: no reload`);
    if (w.minRange >= w.range) err(`${id}: minRange`);
  }
}
// --- reachability: start with the commander and expand; tech tier from commander/factories, as in the game ---
for (const f of ['a', 'v']) {
  const have = new Set(['commander_t1']); let grew = true;
  while (grew) {
    grew = false; const tech = E.techTier([...have]);
    for (const id of [...have]) for (const n of [...(D[id].builds || []), ...(D[id].produces || []), ...(D[id].upgradeTo ? [D[id].upgradeTo] : [])])
      if (!have.has(n) && E.stat(n, f) && (D[n].tier <= tech || (n === D[id].upgradeTo && D[n].tier <= tech + 1))) { have.add(n); grew = true; }
  }
  for (const id of E.IDS) if (!have.has(id)) err(`unreachable for ${f}: ${id}`);
}
// every builder's items must fit where it can go
const WET = ['water', 'any', 'node', 'shore'], DRY = ['land', 'any', 'node', 'vent', 'shore'];
for (const [id, d] of Object.entries(D)) if (d.group === 'builder') for (const k of d.builds)
  if (d.domain !== 'air' && !(['sea', 'sub'].includes(d.domain) ? WET : DRY).includes(D[k].placement) && !/^(naval_platform|seaplane_base)_t1$/.test(k) /* built from the shore */) err(`${id}: cannot reach a site for ${k}`);
// long guns ordered by range for both factions, even Vex versus Aegis one step below
const LONG = ['long_cannon', 'rapid_howitzer', 'lone_howitzer', 'rail_artillery', 'plasma_artillery', 'farreach_cannon', 'continental_cannon', 'highspan_cannon', 'worldspan_cannon', 'cataclysm_cannon'];
for (const f of ['a', 'v']) for (let i = 1; i < LONG.length; i++) if (!(E.maxRange(E.stat(LONG[i], f)) > E.maxRange(E.stat(LONG[i - 1], f)))) err(`long guns out of order: ${LONG[i]} ${f}`);

// tier 1 anti-air: hits aircraft only, cheap, and every tier 1 builder (and factory) that should offer it does
const AA1 = {flak_bot: ['bot_lab_t1'], aa_buggy: ['tank_factory_t1'], aa_boat: ['naval_platform_t1'], aa_turret: ['commander_t1', 'builder_bot', 'builder_vehicle', 'builder_plane', 'builder_boat', 'builder_sub']};
for (const [id, by] of Object.entries(AA1)) {
  if (!D[id] || D[id].tier !== 1 || D[id].weapons.some(w => !w.air || w.ground || w.sea || w.sub)) { err('tier 1 anti-air: ' + id); continue; }
  for (const b of by) if (!(D[b].produces || D[b].builds).includes(id)) err(`${b} does not offer ${id}`);
}

// --- factions: one perk per side in each area, numbers present, raw gaps within 10% of the shared base ---
for (const f of ['a', 'v']) {
  const F = E.FACTION[f], ks = Object.keys(E.AREAS);
  if (F.perks.length !== ks.length || ks.some(k => F.perks.filter(p => p.area === k).length !== 1)) err(`perks of ${f} do not cover the six areas`);
  for (const p of F.perks) { if (!p.id || !p.name || !p.text || !['data', 'game'].includes(p.by)) err('perk incomplete: ' + p.id); for (const [k, v] of Object.entries(p)) if (typeof v === 'number' && !(v > 0)) err(`perk ${p.id}.${k}`); }
  for (const k of ['hp', 'cost', 'buildTime', 'speed', 'turn', 'range', 'dmg', 'sight', 'radar', 'sonar', 'ecoHp', 'ecoBuildTime', 'storage']) if (Math.abs(F[k] - 1) > .101) err(`${f}.${k} gap over 10%`);
}

// --- payback. Energy valued at the best converter of the tier (T1 60:1, T2+ 50:1) ---
let sun = 0; const N = 480; for (let i = 0; i < N; i++) sun += E.solarOutput(E.sunAt(i / N).elev, 1) / N;
const conv = t => t >= 2 ? D.adv_metal_maker.convert.e / D.adv_metal_maker.convert.m : D.metal_maker.convert.e / D.metal_maker.convert.m;
let wind = 0; for (let i = 0; i < N; i++) wind += E.windOutput(E.windAt(i * 7, {dir: 0, strength: .6}).strength, .97, 6) / N;
const AV = {solar: sun, wind, tidal: .9};
console.log(`day-average solar ${(sun * 100).toFixed(0)}%, wind (strength .6) ${(wind * 100).toFixed(0)}%\n\nPAYBACK (seconds until the metal-equivalent price is earned back; upgrades count only the extra income)`);
console.log(pad('item', 22), 'tier   metal   energy   +m/s    +e/s  payback  work-s@BP100');
for (const [id, d] of Object.entries(D)) {
  if (d.group !== 'eco' || !d.income) continue; const from = D[d.upgradeFrom], k = AV[d.rule] ?? 1, c = conv(d.tier);
  const m = d.income.m - (from?.income.m || 0), e = d.income.e * k - (d.upkeep?.e || 0) + (from?.upkeep?.e || 0);
  const pb = (d.cost.m + d.cost.e / c) / (d.rule === 'convert' ? m : m + e / c);
  console.log(pad(id, 22), d.tier, num(d.cost.m), num(d.cost.e), num(m, 7, 1), num(e, 7), num(pb), num(d.buildTime / 100, 10));
  if (d.rule === 'convert' ? pb > 120 : pb < 15 || pb > 420) err(`payback outlier ${id}: ${pb.toFixed(0)} s`);
}
// --- tier steps ---
console.log('\nTIER STEP (T4 price / T3 price, metal)');
for (const [a, b] of [['titan', 'apex_walker'], ['super_tank', 'land_dreadnought'], ['heavy_gunship', 'sky_fortress'], ['battleship', 'flagship'], ['heavy_sub', 'apex_sub'], ['commander_t3', 'commander_t4'], ['adv_fusion', 'apex_reactor'], ['plasma_artillery', 'continental_cannon'],
  ...['bot_lab', 'tank_factory', 'airfield', 'sub_yard', 'naval_platform'].map(f => [f + '_t3', f + '_t4'])]) console.log(pad(`${a} -> ${b}`, 46), num(D[b].cost.m / D[a].cost.m, 6, 1), 'x metal', num(D[b].cost.e / D[a].cost.e, 6, 1), 'x energy');
// --- combat value ---
console.log('\nCOMBAT  hp per metal-equivalent, dps per 100, sqrt(hp*dps)/cost, seconds at typical build power');
const BP = {1: 120, 2: 250, 3: 500, 4: 1000};
for (const [id, d] of Object.entries(D)) {
  const dps = E.dps(d); if (!dps || d.group === 'commander') continue; const c = d.cost.m + d.cost.e / 60;
  console.log(pad(id, 24), d.tier, num(c), num(d.hp), num(dps, 7), num(E.maxRange(d) > 9999 ? NaN : E.maxRange(d), 6), num(d.hp / c, 7, 1), num(dps / c * 100, 7, 1), num(Math.sqrt(d.hp * dps) / c, 7, 2), num(d.buildTime / BP[d.tier], 7));
}
// --- dominated items: something of the same or a lower tier that is at least as good per cost in everything, and moves and hits the same ---
const eq = d => d.cost.m + d.cost.e / 60, tg = d => ['ground', 'sea', 'air', 'sub'].filter(k => d.weapons.some(w => w[k] && !w.stockpile && w.trigger !== 'proximity'));
const go = d => ({hover: ['land', 'hover'], amphib: ['land', 'amphib']}[d.domain] || [d.domain]), extra = d => (d.radar ? 1 : 0) + (d.sonar ? 1 : 0) + (d.stealth ? 1 : 0) + (d.placement === 'any' ? 1 : 0);
for (const f of ['a', 'v']) for (const x of E.IDS) for (const y of E.IDS) {
  const X = E.stat(x, f), Y = E.stat(y, f); if (x === y || X.kind !== Y.kind || !E.dps(X) || !E.dps(Y) || X.group === 'commander' || Y.group === 'commander' || Y.tier > X.tier) continue;
  if (!tg(X).length || !tg(X).every(k => tg(Y).includes(k)) || !go(X).every(k => go(Y).includes(k)) || extra(Y) < extra(X)) continue;
  const sure = d => d.weapons.some(w => ['laser', 'rail', 'beam', 'mg'].includes(w.type) && w.range >= .5 * E.maxRange(d)); if (sure(X) && !sure(Y)) continue; // hits moving targets every time
  const aoe = d => Math.max(0, ...d.weapons.map(w => w.aoe || 0));
  // a bigger unit fights on at full strength until it dies, worth about x1.4 at a tier step (Lanchester with whole units)
  const k = X.tier > Y.tier ? 1.4 : 1;
  if (Y.hp / eq(Y) >= X.hp / eq(X) * k && E.dps(Y) / eq(Y) >= E.dps(X) / eq(X) * k && E.maxRange(Y) >= E.maxRange(X) && (Y.speed || 0) >= (X.speed || 0) && aoe(Y) >= aoe(X)) err(`dominated (${f}): ${x} by ${y}`);
}
// average value of a tier's front-line units compared with the tier below: must not fall by more than the x1.4 a bigger unit is worth
const front = {land: ['assault_bot,light_tank', 'heavy_bot,main_tank,heavy_tank', 'super_tank,titan', 'apex_walker,land_dreadnought'], sea: ['patrol_boat', 'destroyer', 'cruiser,carrier', 'battleship,flagship'], sub: ['attack_sub', 'missile_sub,hunter_sub', 'heavy_sub', 'apex_sub'], gunship: ['light_gunship', 'medium_gunship', 'heavy_gunship', 'sky_fortress']};
console.log('\nFRONT-LINE VALUE BY TIER  sqrt(hp*dps)/cost');
for (const [k, ts] of Object.entries(front)) { const v = ts.map(t => { const l = t.split(','); return l.reduce((a, i) => a + Math.sqrt(D[i].hp * E.dps(D[i])) / eq(D[i]), 0) / l.length; }); console.log(pad(k, 9), v.map(x => num(x, 6, 2)).join(' ')); v.forEach((x, i) => { if (i && x * 1.4 < v[i - 1]) err(`${k}: tier ${i + 1} not worth its price (${x.toFixed(2)} after ${v[i - 1].toFixed(2)})`); }); }
// the silo itself assembles the missile (100 build power), helpers build the silo
const ds = D.doomsday_silo, dt = (E.stat('doomsday_silo', 'v').buildTime / 2000 + ds.weapons[0].stockpile.buildTime / 100) / 60;
console.log(`\ndoomsday: ${dt.toFixed(1)} min from start to first missile (Vex, the faster side) with 2000 build power on the silo`);
if (dt < 12) err('doomsday faster than 12 min');
console.log(bad.length ? '\nPROBLEMS\n' + bad.join('\n') : `\nOK: ${E.IDS.length} items, all references resolve, everything reachable for both factions`);
process.exitCode = bad.length ? 1 : 0;
