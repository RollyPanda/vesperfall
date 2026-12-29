# Vesperfall · Echoes of the Crown

**1.3.0 · Moonlit** · A third-person action roguelite for desktop Chrome. Cross twelve chambers, challenge the three sovereigns and take your build into Endless or retire with the crown. A failed descent leaves a reflection of your fighting style in the Mirror Court.

[Download for Mac](https://raw.githubusercontent.com/RollyPanda/vesperfall/downloads/v1.3.0/Vesperfall-Mac.zip) · [Compare 1.2 and 1.3](https://raw.githubusercontent.com/RollyPanda/vesperfall/downloads/v1.3.0/Vesperfall-Compare.zip) · [Release notes](https://github.com/RollyPanda/vesperfall/releases/tag/v1.3.0) · [SHA-256](https://raw.githubusercontent.com/RollyPanda/vesperfall/downloads/v1.3.0/SHA256SUMS.txt)

![A Warrior at the First Seal in Moonfall Cloister, captured on High](docs/moonfall.webp)

## Play on Mac

1. Extract **Vesperfall-Mac.zip** in Finder. Double-click **Start.command** inside the folder. Keep its Terminal window open. The game runs on your Mac at **http://127.0.0.1:8137/**. When you finish, press **Control+C** in Terminal.
2. If macOS blocks the launcher, press **⌘O** in Chrome and choose **Vesperfall.html**. In a source checkout the same page is in **dist/**. The standalone page includes the art, fonts, music, JavaScript and WebAssembly. No installation or network connection is required.
3. Use one regular Chrome profile and the same launch method each time. The web preview, a downloaded file and localhost have separate saves. Before updating or switching, use **Options → Saves → Export save**. Choose **Import save** on the new copy. Import replaces the entire roster and active descent. Export any destination profile you want to keep first.

See [Mac help](MAC-HELP.txt) for launch troubleshooting. The [comparison ZIP](https://raw.githubusercontent.com/RollyPanda/vesperfall/downloads/v1.3.0/Vesperfall-Compare.zip) is optional. Extract it and open **Vesperfall-Compare.html** in Chrome to drag a divider across five matching views from 1.2 and 1.3.

### Graphics

The detailed Three.js renderer is the default. Open **Options → Graphics**, leave **Compatibility graphics** off and set **Detail** to **High** for the full effects. **Balanced** starts with adaptive resolution. **Performance** keeps the same renderer with lighter effects. Scenery detail changes in the next chamber.

**Moonlit** casts cool light across the stone and picks out the edge of armor against the darker chambers. In a fight, press **Esc → Options → Graphics → Preview in chamber**. Adjust **Brightness** or compare **Moonlit** with **Classic** while the encounter stays paused. Classic restores the previous lighting and keeps the new materials and scenery. The changes save automatically.

**Light shafts** use the scene depth and shadows on Balanced and High when the device supports HDR rendering. Turn them off to lessen the glow from the windows. **Ambient motion** also controls the new leaves, sparks and drifting dust. See the [rendering notes](docs/lighting.md) for how the effects work.

Compatibility graphics is a separate low-poly mode. The game can switch to it automatically if WebGL fails. Both modes use the same Rust combat and saves. If you see a WebGL warning, enable graphics acceleration in Chrome, relaunch the browser and check the setting again.

## First descent

- Press **B** at the title to choose a class. Press **U** for Character and assign your first two skill points. Spend your separate talent point in the Armory. Try the Training hall to test equipment or an Ascended build without spending your character's resources.
- Start **Begin descent**. Aim at an enemy’s chest and click to strike. You can strafe away from your target while aiming. Arrows take time to arrive, so lead moving enemies. Hold **Tab** to preview a leap. Turn the camera before pressing **E**.
- Guard just before impact to parry, then punish the opening. Roll through violet attacks. Watch for off-screen warnings and leave stamina for an escape.
- Press **F** after clearing a chamber. Bind a temporary relic, spend silver at the forge and choose a gate on the map. Bosses guard rooms 4, 8 and 12. The Hollow Ways opens after rooms 2, 5, 8 and 11. Restore three seals and return through the north arch.
- After defeat, **Face your Echo** in the Mirror Court. Your fallen character remembers your class and last six actions. Win the duel to recover a relic for a later non-daily descent.

**Options → Play** sets the difficulty for the next descent. Story offers a gentler start. Normal adds flanking and cursed chambers. Nightmare and Abyss increase the pressure and rewards. Read the [first descent guide](docs/first-descent.md) for practice drills.

| Action | Controls |
| --- | --- |
| Move, sprint | WASD, hold X |
| Aim, turn, toggle mouse look, recenter | Pointer, left/right arrows or middle drag, V, Z |
| Light chain, charged heavy | Hold left click or J, hold and release right click or K. Control-click also triggers a heavy attack. |
| Guard or parry, roll | Shift or L, Space |
| Preview Skyfall, leap along camera heading | Hold Tab, E. Walls can shorten the 5.8 m leap. |
| Class power, weapon art, summon Echo at full focus | G, R, Q |
| Drink flask, interact | C, F |
| Character, armory, talents, map | U, I, T, M |
| Manual, pause | H, Esc or P |

A standard gamepad also supports combat. Use the keyboard or mouse for menus.

## Build a character

**U** opens your character between fights. Click a slot on the left and select another item to see it on your hero. Drag the figure or focus it and use the arrow keys. Home restores the original angle. Compare the highlighted stat changes and choose **Equip**, or press **Esc** to cancel. Inspect opens that item at the forge. The cloak swatches use dyes earned across your roster.

A ring around your level tracks XP in combat. Clearing chambers pays XP. If you fall during a fight in an uncleared chamber, each enemy you defeated in that fight earns 12 XP, up to 60. You keep all your levels. The level cap is 18.

Every level, including level one, gives **two skill points** and **one talent point**. Older characters start with all their skill points available. Use **+** to train a rank, **−** to refund it, or **Reset for free** to try a new build. Each attribute has ten ranks. Point changes save immediately outside practice. You can inspect gear and stats during a fight, then change them once the room is clear.

| Attribute | Each rank adds |
| --- | --- |
| Strength | 0.5 damage and 1.5% posture damage |
| Defense | 1% damage reduction and 2 ms of parry time |
| Vitality | 3 maximum HP and 1 HP per flask |
| Speed | 0.08 m/s and 1% less stamina spent on rolls |
| Dexterity | 1% critical chance and 1% attack speed |
| Endurance | 3 stamina and 0.6 stamina per second |
| Spirit | 2% focus gain and 3% Echo damage |

Select any attribute to see its combat value and how much comes from gear and trained ranks. Gear includes item rolls, forge upgrades, sockets and matching armor. **Combat stats, sets & mastery** lists all 18 combat values, matching pieces and weapon experience. The damage reduction ceiling is 60%.

## Choose your class

Each class has three weapon forms, three armor sets and a dedicated power. Two and three matching armor pieces grant bonuses. Alongside the 18 shared talents, each class chooses between two specializations at levels 2, 4 and 6. You can switch classes between descents.

| Class | How to fight | Power | Starting art → mastery art |
| --- | --- | --- | --- |
| Warrior | Break posture with charged blows. | Warcry | Sword · Crosswind → Starstep, glaive · Star Needle → Prism Fan, greatblade · Earthsplitter → Faultline |
| Paladin | Time shield parries to recover 4 HP. Place a seal over a foe and stand in it as it bursts. | Iron Vow | Shield Rush → Consecration |
| Archer | Shoot from beyond 7 m for 30% more damage. Full draws pierce. | Quickdraw | Scattershot → Pinion |
| Assassin | Dash past a foe and turn back to deal 65% more damage from behind. | Shroud | Night Slip → Venom Fan |
| Lancer | Keep targets beyond 2.8 m for 40% more thrust damage. | Long Guard | Javelin → Reaping Hook |

Choose techniques in **Armory → Arts**. A Warrior unlocks each alternate art at 12 kills with the corresponding weapon. Other classes unlock their alternate art at 12 kills across their three forms. Try the 14 arts in the Training hall. Press **F** there for your damage report.

## What persists

Each class keeps its own level, skill ranks, silver, gear, forge ranks, runes, talents, mastery and equipped dye. Discoveries and unlocked dyes travel with you. Earlier single-character saves load as Warriors. Routes, vitals and bound relics belong to a descent. Reloading during combat restarts the chamber from its checkpoint. Restoring a seal or beating a patrol in the Hollow Ways creates a checkpoint there.

The browser stores two alternating, checksummed snapshots. If one fails validation, the game tries the previous revision. A tab that detects newer progress stops writing and offers recovery instructions. Keep a separate export. Clearing site data removes both snapshots.

## Build from source

Use stable Rust with the WebAssembly target and Node.js 22.15+ or 24.

```sh
rustup target add wasm32-unknown-unknown
npm ci
npm run build
npm run play
```

The build writes `dist/Vesperfall.html`. Run `python3 tools/package.py` to produce the Mac ZIP and a standalone HTML file one directory above the project. The package includes licenses and a loopback-only launcher.

## Verify

```sh
cargo fmt --check
cargo clippy --all-targets -- -D warnings
npm test
npm run build
node tools/build.mjs --test
python3 tools/package.py
node tests/mac-check.mjs
node tests/attribute-combat.mjs
node tests/character.mjs
NO_GL=1 node tests/character.mjs
node tests/portrait.mjs
node tests/twilight.mjs
QUALITY=2 node tests/offline-open.mjs
node tests/release.mjs
node tests/display.mjs
node tests/lighting-menu.mjs
node tests/shaft-occlusion.mjs
node tests/lighting.mjs --gallery
node tests/campaign.mjs --train
for test in classes integration ways duel arts campaign menu audio-browser postfx field-check loadout
do
  node "tests/$test.mjs" || exit 1
done
NO_GL=1 node tests/release.mjs
NO_GL=1 node tests/campaign.mjs
NO_GL=1 node tests/campaign.mjs --train
```

Browser tests use Playwright Core with an installed Chromium. Set `CHROME` to its executable path if it differs from `/usr/bin/chromium`. Stop the game server before testing. Run the launcher and release tests sequentially because they use port 8137. The release tests open the production file. Other scenarios use a separate `dist/Test.html` with a controllable clock. The Mac ZIP excludes that test page. See [combat playtests](docs/playtest.md) for reproducible balance checks.

## Code map

- `src/` contains the 90 Hz Rust simulation, hit detection, enemy patterns, spatial queries and WebAssembly exports. It has no external Rust crate dependencies.
- `web/game.js` coordinates combat, inventory and saves. `web/engine.js` decodes the WebAssembly snapshot. `web/descent.js` owns routes and rewards.
- `web/classes.js` manages character switching, armor sets and class talents. `web/armory.js` manages equipment and shared skills. `web/maze.js` and `web/expedition.js` run the Hollow Ways. `web/echo.js` records and resolves lost combat signatures.
- `web/character.js` builds the character sheet. `web/portrait.js` renders the equipped mesh via WebGL or the CPU fallback. `web/twilight.js` animates the painted frontispiece.
- `web/view.js` drives Three.js, procedural rooms, articulated characters, effects and lighting. `web/atmosphere.js` coordinates light, shadows and post-processing. `web/low-view.js` and its supporting modules draw the same simulation on a 2D canvas when compatibility mode is active.
- [Armory notes](docs/armory.md) and [audio notes](docs/audio.md) cover progression and sound.

The cover, class portraits and equipment artwork are generated assets. The 3D models, rooms, animation and music are built in code. Licenses for Three.js, Cinzel and DM Sans are in `art/` and included in the standalone page.
