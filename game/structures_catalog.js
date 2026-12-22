// Lead-owned: combines the structure catalogs. Agents edit cat_factories.js, cat_defense.js and cat_eco.js, not this file.
import {CATALOG as FAC} from './cat_factories.js';
import {CATALOG as DEF} from './cat_defense.js';
import {CATALOG as ECO} from './cat_eco.js';
export const CATALOG = [...FAC, ...DEF, ...ECO];
