# Steel Horizon preview — shared spec for all agents

Working title: Steel Horizon. Cel-shaded (toon + black outline) RTS in the spirit of 1997 classics, but **every name, design and number is original** (never use Total Annihilation names such as Arm, Core, Big Bertha, Krogoth, or any real brand, product or vehicle name).

The preview is a static web page in `/home/claude/preview2/` (three.js 0.160 via import map, ES modules, no build step). It will later become the Godot 4.8 game, so keep data clean and portable.

## Factions (same unit ids, different designs)
- **Arganium** (`a`): steel blue `#4f7fc4`, light grey-white `#d8dee6`, dark `#2c3340`, cyan glow `#7fe6ff`. Heavy, rounded, armoured, chunky but smooth. Tracks, big turrets, twin engines, classic warships. Slower, tougher, longer range, more expensive.
- **Cavexlion** (`v`): crimson `#c63c3c`, graphite `#34343c`, gold trim `#e9c46a`, orange glow `#ff7a2e`. Sleek, swept, angular-but-smooth, hovering, reverse-knee walkers, delta wings, stealth hulls. Faster, more agile, lighter armour, shorter range, cheaper.
Both factions must be balanced; choose a faction for play style, not power.

## Art rules (apply to every model)
- Use helpers from `lib.js`: `P(parent, geo, mat, x,y,z, rx,ry,rz)` adds a mesh with its outline; `loft()` smooth hulls/bodies (superellipse stations), `wing()`/`fin()` bevelled flat parts, `lathe()`, `cyl()`, `sph()`, `cap()`, `tor()`, `barrel()`; materials `toon(color)`, `glow(color)`, `glass(color)`. Look at `models_a.js` / `models_v.js` for the style (helpers `vloft`, `spinBlade`, and `limb`/`birdLeg` in models_v.js — copy what you need into your own file).
- **Smooth, readable, realistic shapes, never blocky boxes.** Real-looking tanks, robots, jets, ships, subs, buildings, with detail (hatches, vents, antennas, panel lines as thin lofts, lights) but clean silhouettes readable from an RTS camera.
- Do NOT edit `lib.js`, `gallery.js`, `main.js`, `index.html`, `units_catalog.js`, `structures_catalog.js`, `models_a.js`, `models_v.js`. Copy helpers into your own files if you need changes.
- Orientation: model faces **+z**, y is up. Land units/buildings: ground at y = 0. Ships: waterline at y = 0. Subs: centre at y = 0. Aircraft: centre at origin.
- Rough sizes (world units ≈ metres): robot 4–6 tall, commander T1 9–10 tall (T2 ~12, T3 ~15), light vehicle 6, tank 8–10, super tank 16+, fighter 12–15, bomber 20–28, gunships 8–16, ships 20–45, subs 18–32. Buildings: T1 factory footprint ~16×16, T2 ~24×24, T3 ~32×32; turrets 4–10 wide.
- `group.userData` contract: `anim(t, walk)` (idle/walk animation, called every frame; must not move the group's own position — move children), `muzzle` (Object3D at the main barrel tip), optional `muzzles` (array), `turret` (yaw group), `barrel` (pitch group), `footprint: [w, d]` for buildings, `sunTrack(azimuthRad, elevationRad)` for solar, `setWind(dirRad, strength01)` for wind turbines.
- Keep part counts sane (most models < 150 parts; T3 giants can go higher). Reuse geometries inside loops where possible.

## Catalog entries (what the gallery shows)
```js
{id: 'light_tank', cat: 'Vehicles', tier: 1, label: 'Light tank',
 a: {name: 'Aegis name', role: 'One line on what it does.', stats: [armour, speed, range, agility] /* 0-5, 0 hides */, size: 'optional text', build: () => THREE.Group},
 v: {name: 'Vex name', role: '…', stats: [...], build: () => THREE.Group}}
```
The gallery auto-scales each model to fit the stands; set `sc` on an entry only to override.

## Roster (ids are shared by both factions and by the economy data)
**Land — cat_land.js** (land agent): `commander_t1`, `commander_t2`, `commander_t3` (Commander, upgrades in place; must look clearly different from the robots: bigger, unique silhouette, signature weapon); Robots: `builder_bot` T1, `assault_bot` T1, `rocket_bot` T1 (anti-air), `heavy_bot` T2, `sniper_bot` T2, `titan` T3; Vehicles: `builder_vehicle` T1, `scout_car` T1, `light_tank` T1, `aa_vehicle` T1, `main_tank` T2, `heavy_tank` T2, `artillery_vehicle` T2 (howitzer), `rocket_artillery` T2 (rocket launcher truck), `super_tank` T3, `siege_artillery` T3 (huge mobile gun).
**Air and sea — cat_airsea.js** (air-and-naval agent): Aircraft: `builder_plane` T1, `fighter` T1, `bomber` T1, `radar_plane` T2, `strike_fighter` T2, `heavy_bomber` T3; Gunships: `light_gunship` T1, `medium_gunship` T2, `heavy_gunship` T3; Ships: `builder_boat` T1, `patrol_boat` T1, `destroyer` T2, `cruiser` T2, `battleship` T3; Submarines: `attack_sub` T1, `missile_sub` T2. Bombers carry visible bombs.
**Factories — cat_factories.js** (factories agent): `bot_lab_t1/t2/t3`, `tank_factory_t1/t2/t3`, `airfield_t1/t2/t3`, `harbor_t1/t2/t3` (surface ships, on the shore/water), `sub_yard_t1/t2/t3` (in water), `naval_platform_t1/t2/t3` (floating yard for battleships). Higher tier = bigger footprint and more structure.
**Defences and sensors — cat_defense.js** (defence agent): short range `mg_turret` T1, `cannon_turret` T1, `missile_turret` T1; mid range `heavy_cannon_turret` T2, `mortar_battery` T2, `flak_battery` T2; long range `long_cannon` T2, `plasma_artillery` T3, `missile_silo` T3 (map-wide strike); naval `torpedo_launcher` T1 (anti-sub); sensors `radar_tower` T1, `sonar_station` T1, `advanced_radar` T2, `satellite_uplink` T3.
**Economy buildings — cat_eco.js** (economy agent): `metal_extractor` T1, `adv_metal_extractor` T2, `metal_maker` T1, `solar_tracker` T1, `wind_turbine` T1, `tidal_generator` T1, `geothermal_plant` T2, `fusion_reactor` T2, `adv_fusion` T3, `energy_storage` T1, `metal_storage` T1.

## Module APIs other agents and the later playtest will use
- `economy.js` (economy agent): `export const DEFS` keyed by id → `{kind:'unit'|'building', domain:'land'|'hover'|'air'|'sea'|'sub'|'building'|'water_building', tier, cost:{m,e}, buildTime, hp, speed?, turn?, sight, radar?, sonar?, weapons:[{type, dmg, range, reload, aoe?, air?, ground?, sea?, sub?}], buildPower?, builds?:[ids], produces?:[ids], upgradeTo?, income?:{m,e}, upkeep?:{e}, storage?:{m,e}, footprint?:[w,d], placement?:'land'|'water'|'node'|'shore'|'vent'}` plus `export const FACTION = {a:{...multipliers}, v:{...}}`, `export function stat(id, faction)` and the resource rules (`metalYield(mapKind, onNode)`, `solarOutput(elev, align)`, `windOutput(strength, align, height)`).
- `fx.js` (combat agent): keep the existing `FX` and `Snd` methods working (`explode, splash, hitSmall, flak, muzzle, bullet, shell, artillery, missile, bomb, torpedo, update, shakeOffset`, Snd: `init, shot, cannon, arty, boom, whoosh, whistle, splash, flak, jet`). Add more, never remove or rename.
- `maps.js` (level agent): `export const MAPS = [{id, name, biome, size, players, metal:'nodes'|'scarce'|'rich'|'everywhere', water, weather, blurb}]` and `export function buildMap(id, opts) → {group, size, height(x,z), waterLevel, isWater(x,z), metalAt(x,z) /* 0..1 */, nodes:[{x,z,amount}], vents:[{x,z}], starts:[{x,z}], sky, fog, light:{sun dir/colour}, wind:{dir, strength}, update(dt,t), dispose()}`.
- `hud.js` (UI agent): `export const STYLES = [{id, name, blurb}]` and `export function createHUD(root, styleId) → {setResources({m, e, mMax, eMax, mIn, mOut, eIn, eOut}), setSelection(list), setBuildMenu(items, onPick) /* items:{id,label,tier,cost,locked?,queued?} */, setMinimap(drawFn), message(text, kind), setTime({dayFrac, sunElev, windDir, windStrength}), setOrders(buttons, onPick), destroy()}`.

## Testing
`python3 tools/shot.py --tab <units|structures|effects|maps|economy|ui> --out /tmp/<you>/shots --js "<js step>" --js ... --wait 2500`
Each step runs in the page and is followed by a screenshot. In the page: `await preview.open('units')`, `preview.tab('units').api.select('light_tank')`, `preview.tab('effects').api.fire('mg')`. Look at the screenshots (Read the png) and fix what looks wrong. It prints console errors: there must be none. The browser is software-rendered, so it is slow: take few shots.
Also run `node --check` on each file you write (copy to a `.mjs` path first).

## Reporting
When done, reply with: files written, ids covered, anything unfinished, and anything another agent must know. Keep it short.

---
# ROUND 3 (lead: read this fully, it overrides anything above that conflicts)

**This is an ORIGINAL game, Steel Horizon.** Own name, factions, units, art, maps, interface and sound. Never copy names, designs, looks, levels, text or music from any existing game, film or brand, and never describe something as a version of one. Invent.

The playtest now works end to end (setup → build → fight → win/lose). `/home/claude/preview2_good_v3` is the last good copy. **Never leave a file you own in a broken state**: write new content in new files first, then switch the catalog over. The usage limit can cut you off at any moment, so finish and wire up one thing at a time, most important first.

## New ids (both factions, fixed names: use exactly these)
Tiers now go 1–4. Tier 4 = "Apex": huge, slow to build, very expensive.
- **Land** (`cat_land2.js`, models `land2_a.js`/`land2_v.js`): `commander_t4` T4 (~20 tall); `adv_builder_bot` T2, `adv_builder_vehicle` T2 (engineers that build T2–T4); `hover_tank` T2, `heavy_hover_tank` T3; `amphibious_tank` T2, `heavy_amphibious_tank` T3 (sealed "submarine tanks" that drive on the sea floor: snorkel, sealed hull, torpedo tubes + gun; domain `amphib`); `radar_vehicle` T2 (mobile radar), `jammer_vehicle` T2 (hides nearby friends from radar); `apex_walker` T4 (colossal walker ~28 tall), `land_dreadnought` T4 (rolling fortress ~36 long, several turrets).
- **Air and sea** (`cat_airsea2.js`, models `air2_a/v.js`, `sea2_a/v.js`): `adv_builder_plane` T2; `sky_fortress` T4 (flying battleship ~40); `stealth_bomber` T3; `builder_sub` T1 (construction submarine with nano arms, builds underwater/water structures); `heavy_sub` T3; `apex_sub` T4 (~50); `carrier` T3 (radar + AA + flight deck); `flagship` T4 (~65, giant guns).
- **Factories** (`cat_factories.js`, models `factories4_a/v.js`): `bot_lab_t4`, `tank_factory_t4`, `airfield_t4`, `harbor_t4`, `sub_yard_t4`, `naval_platform_t4`, footprint 40×40.
- **Defences and sensors** (`cat_defense2.js`, models `defense2_a/v.js`): `gatling_tower` T1, `wall_segment` T1 (4×4), `naval_mine_field` T1, `laser_turret` T2, `coastal_gun` T2, `shield_generator` T3, `anti_missile` T3; long guns: `rail_artillery` T3 (flat fast shots, very long), `rapid_howitzer` T3 (six-barrel, long), `continental_cannon` T4 (map-crossing giant gun); `apex_turret` T4; `doomsday_silo` T4 (the ultimate weapon: giant silo, `openDoors(k01)`, `userData.missile`); sensors: `sonar_buoy` T1, `advanced_sonar` T2, `radar_jammer` T2, `deep_sonar_array` T3, `long_range_radar` T3, `orbital_network` T4 (whole-map radar + sonar + periodic vision sweep).
- **Economy** (`cat_eco2.js`, models `eco2_a/v.js`): `apex_extractor` T3 (upgrade of adv_metal_extractor), `adv_metal_maker` T2, `adv_solar` T2, `adv_wind_turbine` T2, `apex_reactor` T4, `adv_energy_storage` T2, `adv_metal_storage` T2.

Placement: `sonar_buoy`, `advanced_sonar`, `deep_sonar_array`, `naval_mine_field`: water. `coastal_gun`: shore. Others: land/any. New catalogs export `CATALOG` like the old ones; the lead has already wired empty ones in.
Weapon types available in fx: mg cannon shell artillery missile rocket bomb torpedo flak laser rail plasma beam depth_charge nuke; new: `interceptor`, `doomsday`.

## Quality bar
Smooth, believable, detailed, correct: nothing floating, no gaps, no parts poking through, no z-fighting, barrels leave the turret centre-line, wheels touch the ground, wings symmetrical, outlines even. Every weapon in `economy.js` that a model has must be visible on it. Look at your models from front, side, rear and above.
Performance: the game draws many units, so stay under ~120 parts for common units, ~250 for T4, share geometries (cache them at module level) and materials.

## Tools
`python3 tools/shot.py …` as above. `python3 tools/play_human.py` starts a match with real mouse clicks. Machine has 2 cores shared by everyone: at most ~6 browser runs each, batch your views. Use node for logic tests.

---
# ROUND 4 (overrides anything above that conflicts)
**Steel Horizon is an ORIGINAL game.** Every name, silhouette, colour scheme, map, sound and rule text must be our own invention. Do not imitate or refer to any existing game, film or brand.
Live copy the user plays now: `/home/claude/preview2_live` (never edit). The files must stay playable after EVERY edit: build in new files, switch over last. The usage limit may cut you off at any time, so finish one thing at a time, most visible first.

## Coordination
`TEAM.md` is the shared board. Append short lines: `- [ROLE → OWNER] problem or API note (file, id, how to reproduce)`. Check it at the start, after each big step, and before finishing; fix lines addressed to you and mark them `DONE`. Never edit a file you do not own: write to the board.
Owners: GAMEPLAY play_*.js, main.js, gallery.js · ECONOMY economy.js, economy_tab.js, eco_check.js · SOUND fx_sound.js (+ new snd_*.js) · PROJECTILES fx.js, fx_core.js, fx_big.js, fx_props.js, effects_tab.js · WORLD maps.js, map_*.js, maps_tab.js · STRUCT-A factories_a, factories4_a, defense_a, defense2_a, eco_a, eco2_a, and all cat_factories/cat_defense/cat_defense2/cat_eco/cat_eco2 · STRUCT-V factories_v, factories4_v, defense_v, defense2_v, eco_v, eco2_v · UNITS land*, air*, sea*, cat_land*, cat_airsea* · UI hud.js, ui_*.js (GAMEPLAY owns these this round) · TESTER edits only TEAM.md and tools/qa_*.

## User feedback this round
1. Water looks distorted: harsh white jagged squiggles all over. Wants attractive, calm, readable water and nice maps where everything is easy to see.
2. Upgrading a building looks almost the same (T1→T2→T3 is just a longer version). Each tier must be a clearly different building with its own silhouette, height, roof and signature feature, while still reading as the same faction and purpose.
3. Sounds must line up with what is seen. Projectiles need real design. No glitches, nothing out of place.
4. Economy and tech better balanced.
5. Factions reworked: benefits of similar weight on both sides, but different in kind.

## Faction identity (ECONOMY defines numbers in `FACTION[f].perks`, GAMEPLAY implements)
Raw stat gaps shrink to about ±10%. Each side gets one perk in each of the same six areas, equal in value:
| Area | Arganium "Hold" | Cavexlion "Strike" |
|---|---|---|
| Armour | Brace: standing still 3 s gives damage reduction | Slip: moving at speed gives a chance-free damage reduction vs slow shells |
| Attack | Focus: longer range when braced | Ambush: bonus damage on first hit after 6 s out of combat |
| Economy | Deep bore: extractors yield more on nodes over time | Salvage: more from wrecks, plus a share of killed enemies' metal |
| Building | Fortify: structures repair themselves slowly | Rapid deploy: faster factories, buildings can be recycled for most of their cost |
| Sensors | Overwatch: longer radar and sonar range | Ghost: units are detected later by radar and sonar |
| Signature | Shields available earlier and stronger | Hover vehicles cross water, and units get a short speed burst after leaving a factory |

## Machine limits
2 CPU cores shared by nine people. At most ~6 browser runs each, batch views, prefer node checks. Never kill processes you did not start.

---
# ROUND 5 (overrides anything above that conflicts)
**Steel Horizon is an ORIGINAL game.** Own names, silhouettes, art, maps, interface, sound. Never recreate, imitate or refer to another game, film or brand, and never use one as the yardstick for a design.
Safe copy from before this round: `/home/claude/preview2_r5start`. The game must stay playable after every edit.

## Shared files: several people edit play_sim.js
Use small exact-match edits (Edit tool) inside YOUR functions only. Never rewrite, reformat or restore a whole shared file. Re-read the lines right before editing. If an edit fails, re-read and retry.
| Role | Owns |
|---|---|
| PLACE | play_sim.js: canPlace, laneOf, padOf, findSpot, padHeight, level, buildingY, startUpgrade, markBuilding, fp · play_world.js · play_input.js: building placement section, spots() · maps.js node creation |
| MOVE | play_sim.js: orderGroup, arrived, stalled, paths, move, applyMove, fly, separate, factory · play_path.js · play_input.js: constructor, camera, pointer, keys sections |
| CONTROL | play_sim.js: economy, think, workOn, autoHelp, idle, recycle, vision power checks, new setPower · play_render.js · play_upgrade.js · play_tab.js · hud.js, ui_*.js · play_input.js: command() |
| AI | play_ai.js, play_data.js, economy.js numbers (UNITS adds four anti-air ids there) |
| ART | models and catalogs not being edited by UNITS (see board), play_models.js, lib.js additions, gallery.js, main.js |
| UNITS (running) | flak_bot, aa_buggy, aa_boat, aa_turret: models, catalogs, data, icons |
| SOUND (running) | fx_sound.js, snd_*.js |
| TESTER | TEAM.md, tools/qa_* |
Put questions and API notes on TEAM.md as `[ROLE → ROLE]`. Two CPU cores for everyone: prefer node checks, at most ~6 browser runs each.

## What the player reported while playing
1. Placement is guesswork. The game should find the right spot by itself: the ghost snaps to the nearest legal place, spacing is automatic.
2. "Blocked by a building" and too many restrictions. Factories may stand very close together, and almost any terrain is buildable.
3. Placing a building sometimes makes the ground sink.
4. Beams must be clearly visible while building, repairing or assisting, and stop the moment the work ends.
5. All builders should be able to assist each other.
6. Upgrading commanders and buildings must be easy to recognise.
7. Unit movement is jerky; big groups get stuck or fail to find a way.
8. The camera cuts out while moving. Known cause: W A S D stop panning once a unit is selected.
9. Health bars on units should be shorter and thinner.
10. Switch buildings off and on (solar, wind, reactors, extractors, metal makers, sensors, shields). Extractors use energy.
11. On all-metal maps there should be no metal nodes at all.
12. A sound for everything. More tier 1 anti-air.
