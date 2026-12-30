# Strategic Destruction
An original real-time strategy game: Argan against Cavex, on land, at sea and in the air. Private project.

- `game/` the game itself (three.js, no build step), with its tests in `game/tools/`
- `desktop/` the Windows shell and installer recipe
- `.github/workflows/build.yml` builds the installer on GitHub

## Get the Windows installer
1. Open **Actions**, choose **Build Windows installer**, press **Run workflow**, choose a version and press the green button.
2. After a few minutes it is on the **Releases** page as `Strategic-Destruction-Setup.exe`.

## Go back to an older version
Every version is kept on its own branch, `version/v0.1.0` and so on. Do not change those branches. Run the same workflow with an older version to get its installer, or pick the branch at the top of the **Code** page to see its files.

What changed in each version, in full: [CHANGELOG.md](CHANGELOG.md)

| Version | What it is |
|---|---|
| v0.1.0 | First playable test |
| v0.2.0 | Reworked models, more units |
| v0.3.0 | Test version of December 22 |
| v0.4.0 | Speed bar, construction beams, before the big gameplay fixes (work in progress) |
| v0.5.0 | New names, colours, unit pictures, before bigger maps and lasers (work in progress) |
| v0.6.0 | Bigger maps, lasers, attack a place, six difficulty levels |
| v0.6.1 | Better island AI, faster largest submarine |
| v0.7.0 | Attacks by land and sea on every map, build keys, patrol, seaplanes, carriers, floating guns, long-range cannons, sea maps |
| v0.7.1 | Switching selection never interrupts work, F2/F3, refunds, smoother group routes |
| v0.8.0 | Formations, new boats and submarines, faster AI, text for every gun and unit, pixel build spray, even factories and blocks |
| v0.8.1 | Easy patrol, also from factories; waypoints on the minimap; energy buildings side by side make more; new build spray |
| v0.8.2 | Upgrades for solar, wind, reactors, metal makers and storage; engineers build factories; moonlight; plain deposit and range circles |
| v0.8.3 | Against submarines: two depth charge turrets for the shore and a torpedo plane |
| v0.8.4 | Seaplane base, submarine yards under water, more sonar, the Cataclysm cannon, satellite scan and a unit limit you choose |
| v0.8.5 | The satellite scan works without extra energy storage, the computer uses it too |
| v0.9.0 | New name Strategic Destruction, sandbox mode, maps with their own character, new Cavex commander, satellite passes, sorted build bar |
| v0.14.0 | Worn steel match screen, missile display with the real missiles, stronger computer players with fleets, buildings right beside factories, radar and sonar show everything, full screen |
| v0.13.0 | Four new anti-air units, steam generator for the vents, rebuilt march guns and bombardment ships, ranges on the minimap, sharp loading pictures, shields at tier 3 |
| v0.12.1 | Installer picture with only the two jets, no rockets. Same game as v0.12.0 |
| v0.12.0 | New Maps and units page: picture cards, groups, search, previous / next, simple sections and plain words |
| v0.11.2 | Grey steel menus matched to the moon picture, three planets, installer with two jets and missiles |
| v0.11.1 | Moon battlefield behind all menus and in the installer, menu buttons in one column, smaller title |
| v0.11.0 | Multiplayer without address or password, four-button menu, new loading screen, reworked Cavex and builder models, new bombers, torpedoes on ships, computer players that expand |
| v0.10.6 | One slim bar for speed, clock and units; guide in one line that can be turned off |
| v0.10.5 | Rejoin after a crash, join running matches by invite, clicks hit exactly, instant response, server 1.4.0 |
| v0.10.4 | Input delay in multiplayer cut to about a half or less, server 1.3.0 |
| v0.10.3 | Computers on island and platform maps no longer get stuck at the start, walls stay above ground |
| v0.10.2 | Reworked big units: titan, apex walkers, dreadnoughts, flagships and commanders no longer cut into themselves |
| v0.10.1 | Repaired models: far fewer parts that cut into each other, rebuilt Cavex top reactor |
| v0.10.0 | Skirmish against up to 8 computers, with teams, colours and difficulty for each |
| v0.9.9 | Choose the install folder, guns that aim where they fire, off switch for energy guns, pull the map with the mouse, new deposits and typeface |
| v0.9.8 | Invite links and play over the internet, easier patrol, computer players that commit, help for allies, thinner health bars |
| v0.9.7 | Save and load for single player and multiplayer, smoother multiplayer on Wi-Fi |
| v0.9.6 | Multiplayer, new rules for the sea, super attack, seaplane harbour, super fighter, tier 3 power, ramps and the map Seven Anvils |
| v0.9.5 | Windows setup in steel and energy style, all preview pages in the style of the main menu |
| v0.9.4 | New main menu and setup screens with map pictures, builder planes help without pauses, clean health bars, calmer fights |
| v0.9.3 | New health and build bars, units keep apart, builders face their work, much lighter drawing in big battles |
| v0.9.2 | Long-range AA, real shells and wider blasts, smoother units, new health bars, equal factories, natural dunes, faster big battles |
| v0.9.1 | Many walls in one go, less lag with many construction sites, big guns cost energy by size |

## Play without installing
In the `game` folder run `python3 -m http.server`, then open http://localhost:8000/#play (needs internet for three.js).
