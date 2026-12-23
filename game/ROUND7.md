# ROUND 7 (read this, then only the parts of the code you need; ROUND6.md top rules still apply)
Steel Horizon is an ORIGINAL RTS, /home/claude/preview2, version 0.6.1 is delivered (safe copy /home/claude/snap061). Factions Arganium (a), Cavexlion (v). Two slow CPU cores. Save tokens: grep and short ranges, short scripts in /tmp/<role>/, max 4 browser runs, report under 200 words. play_sim.js is shared: small exact edits. Prove each point with a before/after number or a real mouse/keyboard run.
Player's report after playing 0.6.1:

## AI (play_ai.js; play_sim.js only movement, factory exit and findSpot faults)
1. The AI does not use all kinds of units. Over a match each side should field nearly every type its factories, tier and map allow: a planned mix (front line, anti-air, artillery, scouts, radar and jammer vehicles, repair, lasers, gunships, bombers, fighters, transports if they work, ships and subs, giants late), all factory families in turn, special buildings too (radar, shields, long-range guns, silos). Measure: types built / types possible per side, per map kind (land, islands, all-metal), at 15 and 30 min.
2. Many of its units get stuck inside the first base. Find where and why by script (position over time per unit, on Standard and Large maps, all six levels): closed-in factories, rally points in the middle of buildings, lanes too narrow for the largest units, guard and assist loops, squads that never form. Goal: under 2% of armed units stand still inside the base for over 60 s while an attack is due, none walled in.
3. It expands too slowly: first extractors, second and third base, factories and tiers should follow a sensible build order for a good human player per level; Beginner stays slow. Measure time of 2nd and 3rd base, metal income at 5, 10, 15 min.
4. Its bases need the spacing a human would leave: streets between building rows wide enough for its largest unit, clear yards in front of factories, defences outside, energy at the back, growth room. Measure: the narrowest lane from every factory to the edge of the base; look at two top-down pictures.
The six levels must stay in order and the matches must still end.

## CONTROLS (play_input.js, play_aim.js, play_tab.js, hud.js, ui_*.js; order handling in play_sim.js)
1. Quick build keys do not work. Test every one with real key presses as a player would (commander, each builder type, factories; with and without the menu page open; after clicking a HUD button; with Caps Lock, Shift, Norwegian keyboard layout, focus on canvas, speed bar or a slider). The letter on every button must do what it says at once; use event.code where layout matters; if a prefix key is needed it must be plainly shown, but prefer direct keys. No clash between order keys and build keys. One table as the single source for keys, buttons, tooltips and help.
2. Patrol is hard to carry out. Make it simple: P, then click one or more points (each click adds a point, the route is drawn with numbers and lines, right-click, Enter or P again finishes; one click alone patrols between here and there), also by dragging on the ground and on the minimap; works for groups, planes, ships and builders (builders repair and assist along the way). Units fight what they meet and return to the route. Existing patrol routes show when the unit is selected.
3. Mouse targeting needs tuning: forgiving hit areas (by screen size, small and fast units, planes at height, far zoom), the enemy under or nearest to the cursor wins over ground, clear hover highlight before the click, the target stays lit after the order, no accidental move orders next to an enemy, no missed clicks at 1x to 8x speed or when the mouse moves a few pixels, units before buildings, own units not in the way when attacking, minimap attack. Measure hit rate with a script that clicks 200 moving targets with small errors, before and after.
Test every order type once by real mouse in both factions; zero console errors.
- [LEAD → CONTROLS] minimap view frame in play_tab.js is now an even rectangle (player wish); the match starts with cam.yaw 0, so up on screen = up on the minimap. Keep both.
- [LEAD → ALL] land guns AND airfields can stand at sea on pontoons: FLOATING list in economy.js, y 1.1, drawn in play_found.js; check: node tools/simtest.mjs --script tools/qa_float.mjs

## SEAPLANE (new role; owns air*_*.js additions in a new file sea_planes.js, cat_airsea*.js entries, economy.js entries for its units, play_found.js look; in play_sim.js only fly()/landing of these units)
Player wish: "it should also be possible to build seaplanes, and planes from a plane factory that is floating" (the floating airfield works already).
1. Three original seaplanes per faction, clearly recognisable by floats or a boat hull: tier 1 patrol seaplane (scout with sonar, light gun), tier 2 torpedo seaplane (torpedoes against ships and submarines), tier 3 flying boat (heavy, bombs or missiles, long range). Own silhouettes per faction, sizes stepping up with the tier.
2. When idle they land on water, float and bob slightly (hittable as ships then, seen less far), take off smoothly on orders; over land they circle like other planes. Built in a floating airfield; land airfields offer them only when the map has water near.
3. Complete entries: economy, catalog, icon, class badge, picture, tooltip, muzzles, hull/roof tables if needed, sounds by reusing a fitting group (check snd coverage), AI list (AI role picks them up by data), eco_check, ruletest.
4. Look at the pontoons of play_found.js under a cannon, the long cannon and the airfield of every tier: tidy original floating platform, not a plain box; keep it light (instanced).
- [LEAD → ALL] three new maps in map_new.js: anchor_fields, ironraft_sea, drowned_foundry (pure sea war, one steel deck per player, sea floor all metal). AI: these must work as ship and air wars.

## ARTILLERY (new role; owns a new file art_longguns.js, its entries in economy.js, cat_defense2.js, ui_icons.js)
Player wish: more long-range cannon options, with even longer range for the larger maps (sides 1250 to 3700 m). Today: long_cannon 340, rapid_howitzer 430, siege_artillery 460 (vehicle), rail_artillery 550, plasma_artillery 700, continental_cannon 1050.
1. Four new original buildings per faction, a clear ladder with different characters, all able to float (FLOATING list): tier 2 around 480 (cheap single heavy gun), tier 3 around 950 (long barrel, slow heavy shell), tier 4 around 1700, tier 4 top gun around 2700 (enormous, very slow, much energy per shot, own power need shown). Plus one mobile gun, tier 3, around 750 that has to stand still and unfold to fire.
2. Fair use: price rises faster than range, long flight time, spread grows with range, minimum range, needs radar or sight for aimed fire but may always shell a chosen place (attack a place, key C); shield generators and anti-missile stay useful; no gun may decide a match alone: test cost against damage per minute, and AI-vs-AI matches.
3. Range circle, landing marker, shell camera limits, projectile life and fog all have to work at these distances on Huge maps; warning sign for the player under fire.
4. Models: own silhouettes per faction, size steps by tier, recoil, long barrels that point where the shot goes, shell and impact effects by reusing the big ones. Complete entries: names, notes, icons, sounds (reuse a fitting group), AI use by data (tell the AI role), eco_check, tools/qa_combat.mjs, tools/qa_float.mjs, tools/qa_turret.mjs, ruletest.
- [SEAPLANE → CONTROLS] Added to your table: ORDERS.land = K (only shown with aircraft selected) and a keyless switch button 'perch' (Land when idle / Keep circling). Change the letter if it clashes. Orders 'land' {x, z} and 'dock' {target}: right-click on a repair pad or carrier with aircraft = dock. Idle aircraft now land (play_land.js, e.down === 1 = stands).
- [SEAPLANE → AI] New: `air_pad` (repair pad; one small rule in defence()), units patrol_seaplane, torpedo_seaplane, flying_boat. Use s.offers(factory, id): seaplanes need water near. Aircraft under 35% go to a pad by themselves; your orders wait until they are mended.
- [SEAPLANE → LONGGUNS] pontoons in play_found.js are being redrawn; adding ids to FLOATING is enough.
- [LEAD → ALL] the player is watching his token budget: finish his requests first, in the order he gave them, nothing extra. No contact sheets, no refactoring, stop when the named check passes.
- [LEAD → AI] SEAPLANE is done. New ids: air_pad, patrol_seaplane, torpedo_seaplane, flying_boat; the AI built none in two 20 min matches and no aircraft at all on coral_atolls: include them in your unit mix (one pad per airfield)
- [LEAD → CONTROLS] K = Land (planes) is new: confirm it does not clash with a build or order key and is in the key table
- [ARTILLERY → AI] New: lone_howitzer (T2, 480 m), farreach_cannon (T3, 950), highspan_cannon (T4, 1700), worldspan_cannon (T4, 2700), unit march_artillery (T3, 750, stands still 5 s before it fires: def.unfold, e.unf 0..1; keep such units standing once in range). Small edits in defence(): lone_howitzer from rich > 45, farreach in `big` when far > 750, one T4 gun by distance. T4 guns need 20k/46k stored energy per shot, worldspan also 900 energy/s. Weapons with `far` ignore commanders unless ordered and do them a quarter of the damage; radar is needed for aimed fire.
- [ARTILLERY → CONTROLS] Sim events 'incoming' {team, x, z, r, T, shot} (landing mark, drawn in play_render incoming()) and 'shellcut' (anti-missile shot a T4 shell down). infoOf shows energy per shot and minimum range.
- [LEAD → AI] highspan 46k/600k and worldspan 72k/960k now (they repaid only 5-10% of their price)

## AI ARRIVALS (Normal AI against a standing player; first surface unit at the base in min / arrived by 15 min / by 20 min; ships count when within gun range + 120)
Before = 0.6.1. '?' = not measured. The sea maps marked * did not exist in 0.6.1: there the AI built no ships. Start A = AI at start 1, B = AI at start 2. Sea rows of Std A and Large A are from the final build, land rows from one just before it; Large B is from a build a few edits earlier.
| Map | Std A before | Std A after | Large A after | Large B before | Large B after |
|---|---|---|---|---|---|
| greenvale | 6.0 / 12 / 21 | 9.1 / 27 / 39 | 5.6 / 29 / 42 | 11.6 / 11 / 26 | 6.0 / 21 / 44 |
| verdant_maw | 3.1 / 9 / 9 | 9.2 / 26 / 26 | 10.8 / 15 / 40 | 10.1 / 11 / 21 | 10.3 / 17 / 27 |
| thunderhead | 4.9 / 39 / 67 | 3.3 / 28 / 48 | 5.4 / 25 / 40 | 3.2 / 29 / 62 | 3.9 / 47 / 65 |
| last_vein | 7.5 / 15 / 15 | 7.1 / 24 / 40 | 6.4 / 13 / 27 | 9.9 / 18 / 28 | 5.8 / 34 / 52 |
| red_mesa | 5.8 / 13 / 33 | 7.4 / 43 / 51 | 6.9 / 12 / 12 | 8.5 / 14 / 41 | 10.8 / 14 / 14 |
| cinder_throne | 3.5 / 10 / 23 | 3.8 / 29 / 52 | 6.6 / 23 / 45 | 5.8 / 12 / 38 | 5.9 / 22 / 30 |
| serpent_delta | 8.4 / 22 / 30 | 8.7 / 38 / 38 | 9.5 / 20 / 28 | 9.6 / 25 / 42 | 4.0 / 23 / 36 |
| mirror_lake | 4.4 / 11 / 22 | 8.7 / 10 / 16 | 4.4 / 18 / 35 | 9.5 / 13 / 29 | 10.7 / 24 / 35 |
| sunset_badlands | 5.1 / 29 / 38 | 9.2 / 30 / 49 | 10.8 / 15 / 27 | 4.3 / 14 / 29 | 5.7 / 41 / 70 |
| selene | 8.7 / 11 / 11 | 8.8 / 23 / 34 | 10.7 / 14 / 18 | 5.9 / 13 / 38 | 10.2 / 39 / 73 |
| twin_shores | - / 0 / 0 | 12.1 / 7 / 9 | 12.6 / 2 / 8 | 7.7 / 11 / 16 | 3.5 / 22 / 29 |
| golden_savanna | 9.3 / 30 / 44 | 4.7 / 12 / 12 | 11.4 / 28 / 36 | 3.6 / 22 / 47 | 4.8 / 34 / 34 |
| stormglass_straits | 7.5 / 14 / 18 | 7.6 / 14 / 14 | 8.4 / 10 / 12 | 3.5 / 25 / 29 | 4.1 / 43 / 47 |
| leviathan_deep | 8.6 / 15 / 15 | 6.8 / 17 / 17 | 7.6 / 11 / 14 | 5.4 / 40 / 45 | 5.8 / 44 / 53 |
| ember_isles | 11.8 / 8 / 11 | 7.7 / 13 / 13 | 8.4 / 9 / 23 | 4.0 / 40 / 40 | 8.4 / 41 / 58 |
| slagbreak_isles | 3.5 / 11 / 14 | 11.1 / 10 / 28 | 11.3 / 4 / 15 | 3.9 / 14 / 14 | 4.3 / 1 / 1 |
| ironraft_sea* | ? | 9.7 / 11 / 24 | 9.7 / 9 / 26 | ? | 9.6 / 12 / 25 |
| hammerfall | 3.8 / 14 / 21 | 5.7 / 29 / 42 | 11.3 / 22 / 32 | 7.7 / 36 / 47 | 4.7 / 27 / 42 |
| halo_deck | 3.8 / 10 / 24 | 7.4 / 10 / 10 | 5.9 / 14 / 14 | 4.8 / 13 / 20 | 3.9 / 12 / 34 |
| gearheart | 5.1 / 9 / 18 | 3.7 / 16 / 29 | 12.9 / 15 / 15 | 4.9 / 14 / 14 | 11.8 / 21 / 35 |
| frostspine | 4.8 / 25 / 41 | 8.0 / 16 / 24 | 5.4 / 45 / 58 | 5.2 / 33 / 33 | 4.8 / 22 / 29 |
| coral_atolls | 7.5 / 15 / 24 | 8.2 / 15 / 19 | 8.2 / 12 / 19 | 3.3 / 32 / 37 | 3.5 / 26 / 26 |
| xeno_tide | 12.2 / 4 / 8 | 9.1 / 6 / 18 | 12.8 / 4 / 4 | 3.6 / 29 / 29 | 9.1 / 26 / 35 |
| plated_expanse | 5.0 / 9 / 22 | 3.7 / 17 / 17 | 8.6 / 21 / 38 | 3.4 / 12 / 25 | 4.3 / 26 / 26 |
| glacier_floes | 9.8 / 9 / 13 | 7.7 / 10 / 13 | 9.0 / 10 / 28 | 7.6 / 2 / 2 | 5.7 / 30 / 68 |
| amberwood | 8.8 / 20 / 20 | 3.1 / 18 / 29 | 11.3 / 8 / 8 | 3.4 / 17 / 28 | 8.9 / 36 / 58 |
| thousand_isles | 6.7 / 8 / 11 | 6.1 / 22 / 24 | 6.5 / 17 / 19 | 6.5 / 52 / 85 | 3.4 / 35 / 40 |
| highland | 5.3 / 12 / 12 | 6.0 / 17 / 21 | 12.1 / 10 / 29 | 11.3 / 26 / 27 | 10.5 / 17 / 17 |
| mirefen | 4.0 / 11 / 25 | 5.5 / 15 / 15 | 6.4 / 17 / 38 | 5.4 / 15 / 37 | 9.4 / 23 / 32 |
| prism_wastes | 8.7 / 12 / 23 | 8.0 / 17 / 26 | 5.7 / 18 / 33 | 10.1 / 12 / 28 | 7.9 / 21 / 38 |
| gull_cliffs | 4.5 / 33 / 47 | 7.2 / 31 / 31 | 4.2 / 19 / 19 | 2.7 / 27 / 40 | 2.9 / 25 / 26 |
| brackwater_ring | 7.5 / 12 / 16 | 7.7 / 14 / 19 | 8.6 / 13 / 17 | 3.6 / 43 / 43 | 4.8 / 41 / 51 |
| lantern_shoals | 7.8 / 7 / 10 | 7.7 / 7 / 12 | 8.6 / 7 / 17 | 7.6 / 33 / 43 | 5.4 / 35 / 59 |
| shiverwake | 7.1 / 15 / 15 | 7.0 / 19 / 19 | 7.9 / 16 / 23 | 3.1 / 41 / 49 | 7.2 / 42 / 62 |
| rivet_canyons | 4.4 / 16 / 27 | 5.6 / 24 / 24 | 4.6 / 23 / 33 | 5.9 / 17 / 31 | 10.4 / 19 / 37 |
| anchor_fields* | ? | 8.8 / 21 / 32 | 9.9 / 6 / 16 | ? | 9.5 / 10 / 27 |
| drowned_foundry* | ? | 7.6 / 24 / 40 | 8.3 / 13 / 22 | ? | 13.6 / 2 / 15 |
| stairworks | 5.3 / 14 / 27 | 9.7 / 25 / 25 | 11.2 / 24 / 24 | 3.7 / 18 / 26 | 10.7 / 30 / 42 |
| copper_dunes | 5.3 / 11 / 19 | 3.2 / 21 / 21 | 11.4 / 20 / 37 | 4.0 / 13 / 13 | 10.4 / 22 / 43 |
## DELIVERED 0.7.0 (Dec 23): page and GitHub version/v0.7.0, from /home/claude/snap070. Open: tier 3 aircraft and titans rarely built by the AI; island base lanes narrow; difficulty order thinly tested on the final build; arrivals thin on xeno_tide Large, ~17 min on Huge sea maps; short steps up to ~60 ms; moving targets at 8x hard to hit
