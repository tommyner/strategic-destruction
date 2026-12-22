// Lead-owned: combines the unit catalogs. Agents edit cat_land.js and cat_airsea.js, not this file.
import {CATALOG as LAND} from './cat_land.js';
import {CATALOG as AIRSEA} from './cat_airsea.js';
export const CATALOG = [...LAND, ...AIRSEA];
