// Vex Collective Apex (tier 4) factories, footprint 40x40, exits at least 20 wide. Built in vx_land.js / vx_sea.js.
import {botLab, tankFactory, airfield} from './vx_land.js';
import {harbor, subYard, navalPlatform} from './vx_sea.js';
export const botLab4 = () => botLab(4), tankFactory4 = () => tankFactory(4), airfield4 = () => airfield(4);
export const harbor4 = () => harbor(4), subYard4 = () => subYard(4), navalPlatform4 = () => navalPlatform(4);
