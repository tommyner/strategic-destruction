// Lead-owned: combines the unit catalogs.
import {CATALOG as LAND} from './cat_land.js';
import {CATALOG as LAND2} from './cat_land2.js';
import {CATALOG as AIRSEA} from './cat_airsea.js';
import {CATALOG as AIRSEA2} from './cat_airsea2.js';
export const CATALOG = [...LAND, ...LAND2, ...AIRSEA, ...AIRSEA2];
