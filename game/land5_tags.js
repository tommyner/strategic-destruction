// Unit finishing touches applied by every unit catalog: which muzzle belongs to which weapon, and true-scale lengths.
// Owned by the units agent.
//  muzzle.userData.wt = ['missile', ...]  weapon types (economy.js) that leave this muzzle; untagged = the game picks by itself
//  model.userData.refLen = length that the unit's `size` stands for (hull without gun barrels, shields or rotor blades)
import {Vector3} from 'three';
import {DEFS} from './economy.js';
import {FALLBACK} from './play_data.js';

// "types:index,index-index;..." for the models whose weapon mounts cannot be told apart otherwise
const WT = {
  commander_t1: 'cannon,beam:0', commander_t2: 'cannon,beam:0;missile:1',
  commander_t3: {a: 'plasma:0-3;missile:4;beam:5,6', v: 'plasma:0;missile:1;beam:2,3'},
  commander_t4: {a: 'plasma:0-2;laser:3-7;beam:8,10;missile:9,11', v: 'plasma:0;laser:1-4;beam:6,8;missile:7,9'},
  heavy_bot: 'cannon:0,1;rocket:2,3', titan: {a: 'plasma:0,1;beam:2,3;missile:4', v: 'plasma,beam:0;missile:1,2'},
  heavy_tank: {a: 'cannon:0,1;mg:2', v: 'cannon:0;mg:1,2'}, super_tank: {a: 'cannon:0,1;mg:2,3;flak:4', v: 'cannon:0-2;mg:3-6;flak:7,8'},
  heavy_hover_tank: {a: 'plasma:0,1;missile:2,3', v: 'plasma:0,1;missile:4,5'}, amphibious_tank: 'cannon:0;torpedo:1,2',
  heavy_amphibious_tank: {a: 'cannon:0,1;torpedo:2,3;mg:4', v: 'cannon:0,1;torpedo:2-5;mg:6'},
  apex_walker: {a: 'plasma:0-2,6-8;beam:12;missile:4,10;flak:5,11', v: 'beam:0;plasma:1,2,6,7;missile:5,10;flak:3,4,8,9'},
  land_dreadnought: {a: 'shell:0-8;cannon:9-16;flak:21;mg:18,20', v: 'shell:0;cannon:3-14;flak,mg:15-18'},
  light_gunship: {a: 'mg:0;rocket:1,2', v: 'mg:0,1;rocket:2,3'}, medium_gunship: {a: 'cannon:0;rocket:1-10', v: 'cannon:0;rocket:1,2'},
  heavy_gunship: {a: 'cannon:0;mg:3,6;missile:1,2,4,5', v: 'cannon:0,1;mg:2;missile:3-14'},
  heavy_bomber: {a: 'mg:0-5', v: 'bomb:0,1;mg:2,3'}, sky_fortress: {a: 'plasma:0-8;cannon:9-16;flak:17,18;missile:19,20', v: 'plasma:0-5;cannon:6-9;flak:10;missile:11,12'},
  patrol_boat: {a: 'cannon:0;mg:1,2', v: 'cannon,mg:0,1'}, destroyer: 'cannon:0,1', cruiser: 'cannon:0-5',
  battleship: {a: 'shell:0-8;mg:9-16', v: 'shell:0-8'}, carrier: 'flak:0-7;missile:8,9',
  flagship: {a: 'shell:0-11;cannon:12-23;missile:24,25', v: 'shell:0-8;cannon:9-12;missile:13,14'},
  missile_sub: 'missile:0,1;torpedo:2', heavy_sub: {a: 'torpedo:2-11;missile:12,13', v: 'torpedo:2-9;missile:10,11'}, apex_sub: {a: 'torpedo:6-19;missile:20,21', v: 'torpedo:6-14;missile:15,16'}
};
// drawing scale of the model in a match (1 = as modelled); refLen is worked out as size / scale
const SCALE = {
  commander_t1: {a: 1, v: 1.12}, commander_t2: {a: 1, v: 1.1}, commander_t3: {a: .95, v: 1.05}, commander_t4: {a: 1.1, v: 1.08},
  main_tank: {a: .94, v: .96}, heavy_tank: {a: 1.02, v: 1.05}, artillery_vehicle: {a: 1, v: 1}, siege_artillery: {a: .92, v: .95}, super_tank: {a: 1.02, v: 1.05},
  hover_tank: {a: .95, v: .95}, sniper_bot: {a: 1, v: .95}, assault_bot: {a: 1, v: 1.1}, flak_bot: {a: 1, v: 1.05}, aa_buggy: {a: 1.1, v: 1}, heavy_bot: {a: 1, v: 1.15}, apex_walker: {a: 1.05, v: 1.08}, land_dreadnought: {a: .88, v: .98},
  medium_gunship: {a: .81, v: 1}, heavy_gunship: {a: .9, v: 1.14}, attack_sub: {a: 1, v: 1.02}, adv_builder_plane: {a: .85, v: .8}
};
const pick = (t, id, f) => { const q = t[id]; return q === undefined ? null : typeof q === 'object' ? q[f] : q; };
const list = s => s.split(',').flatMap(p => { const [a, b] = p.split('-').map(Number); return b === undefined ? [a] : Array.from({length: b - a + 1}, (_, i) => a + i); });

export function finish(id, f, g) {
  const size = DEFS[id]?.size ?? FALLBACK[id]?.size, u = g.userData, M = (u.muzzles?.length ? [...u.muzzles] : u.muzzle ? [u.muzzle] : []).filter(Boolean), p = new Vector3(), q = new Vector3();
  g.updateMatrixWorld(true);
  // the main muzzle must be one of the muzzles (bomb bays and nose guns of missile fighters excepted)
  if (u.muzzle && !/fighter|bomber|_sub/.test(id) && !M.some(m => m.getWorldPosition(p).distanceTo(u.muzzle.getWorldPosition(q)) < .1)) M.unshift(u.muzzle);
  const t = pick(WT, id, f);
  if (t) for (const part of t.split(';')) { const [types, ix] = part.split(':'); for (const i of list(ix)) if (M[i]) M[i].userData.wt = types.split(','); }
  g.traverse(o => { if (o.userData?.wt && !M.includes(o)) M.push(o); }); // close-in guns, launch cells and charge racks tag themselves
  if (M.length) u.muzzles = M;
  const sc = SCALE[id]?.[f]; if (sc && size) u.refLen = size / sc;
  return g;
}
export const wrap = (id, side, f) => ({...side, build: side.build && (() => finish(id, f, side.build()))});
