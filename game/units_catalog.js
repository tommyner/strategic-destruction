// Lead-owned: combines the unit catalogs.
import {CATALOG as LAND} from './cat_land.js';
import {CATALOG as LAND2} from './cat_land2.js';
import {CATALOG as AIRSEA} from './cat_airsea.js';
import {CATALOG as AIRSEA2} from './cat_airsea2.js';
import {CATALOG as LASER} from './art_laser.js';
import {CATALOG as SEABUILD} from './art_seabuild.js';
import {UNITS as GUNS} from './art_longguns.js';
import {PLANES} from './art_asw.js';
import {SCOUTS} from './art_sonar.js';
import {SUPER} from './art_superfighter.js';
import {PLANES as FLOATS} from './art_seabase.js';
import {coatAll} from './art_skin.js';
import {wrap} from './land5_tags.js';
export const CATALOG = coatAll([...LASER, ...LAND, ...LAND2, ...GUNS.map(e => ({...e, a: wrap(e.id, e.a, 'a'), v: wrap(e.id, e.v, 'v')})), ...AIRSEA, ...AIRSEA2, ...PLANES, ...FLOATS, ...SUPER, ...SCOUTS, ...SEABUILD]);
