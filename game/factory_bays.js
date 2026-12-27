// The assembly bay of every factory (ART): one table for the models, the simulation and the effects. Metres, in the factory's own directions
// (x sideways, z toward the door, 0 = middle), at full size: multiply by e.fit. No three.js here.
//  floor  height of the bay floor above the building's ground (docks: waterline 0; submarine yards lie on the sea floor)
//  back   z of the rear end of the bay. A unit stands at z = max(0, back + its length / 2), so long hulls reach out of the open front
//  door   [width, height] kept free of any part of the model from `back` to the front edge and beyond
const T = (door, floor, back) => ({door, floor, back});
export const BAYS = {
  bot_lab_t1: T([6, 7.6], .6, -3.5), bot_lab_t2: T([8.4, 10], .7, -6), bot_lab_t3: T([16.4, 18.4], .8, -10), bot_lab_t4: T([25, 30.4], .9, -12.5),
  tank_factory_t1: T([7, 8], .6, -4), tank_factory_t2: T([11, 8.4], .6, -6.5), tank_factory_t3: T([14, 12.4], .6, -10), tank_factory_t4: T([20.6, 19.6], .6, -14),
  airfield_t1: T([18, 6.4], .7, -4.5), airfield_t2: T([19.4, 7.6], .8, -7.5), airfield_t3: T([29.4, 8.4], 1, -10.5), airfield_t4: T([40, 18], 1.6, -14),
  seaplane_base_t1: T([10.8, 5.2], .9, -4.5), seaplane_base_t2: T([16, 6.4], 1.1, -7.5), seaplane_base_t3: T([26.8, 10.2], 1.4, -10.5),
  sub_yard_t1: T([13, 2.6], -5, -4.5), sub_yard_t2: T([16.6, 4], -6.4, -7), sub_yard_t3: T([17.6, 5], -7.8, -9.8), sub_yard_t4: T([28, 6], -9.2, -12.6),
  naval_platform_t1: T([8, 9], 0, -5), naval_platform_t2: T([17.8, 16.4], 0, -8), naval_platform_t3: T([20, 18.8], 0, -11), naval_platform_t4: T([25, 26], 0, -14)
};
// [x, floor, z] where a unit of this length is assembled
export function baySpot(id, len = 0) { const b = BAYS[id]; return b ? [0, b.floor, Math.max(0, b.back + len / 2)] : [0, 0, 0]; }
