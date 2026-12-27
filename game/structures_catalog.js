// Lead-owned: combines the structure catalogs.
import {CATALOG as FAC} from './cat_factories.js';
import {CATALOG as DEF} from './cat_defense.js';
import {CATALOG as DEF2} from './cat_defense2.js';
import {CATALOG as GUNS} from './art_longguns.js';
import {CATALOG as ECO} from './cat_eco.js';
import {CATALOG as ECO2} from './cat_eco2.js';
import {SENSORS} from './art_sonar.js';
import {MEGA} from './art_megagun.js';
import {BASES} from './art_seabase.js';
import {SEAECO} from './art_seaeco.js';
import {POWER3} from './art_power3.js';
import {GUNS as ASW} from './art_asw.js';
export const CATALOG = [...ASW, ...MEGA, ...SENSORS, ...FAC, ...BASES, ...DEF, ...DEF2, ...GUNS, ...ECO, ...ECO2, ...POWER3, ...SEAECO];
