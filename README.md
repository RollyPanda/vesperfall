# Vesperfall · Echoes of the Crown

A single-player 3D dungeon crawler for a current desktop browser. Cross twelve chambers, fight the three sovereigns, then carry your build into Endless or retire with your crown. A failed descent leaves a reflection of your fighting style in the Mirror Court.

## Play on Mac

Open **dist/Vesperfall.html** in Chrome using **⌘O**. The packaged Mac edition puts the same file at the top level. All art, music, fonts, JavaScript and WebAssembly ship inside the page. No account, runtime installation or network connection is required to play.

For a consistent save location across updates, use **Start.command** in the extracted folder. It serves the game only on this Mac at **http://127.0.0.1:8137/**. Keep the Terminal window open while playing and press **Control+C** when finished. [Mac help](MAC-HELP.txt) includes troubleshooting.

Use a regular window and the same launch method. Browsers store local files and localhost separately. Before moving the file, switching browsers or clearing site data, choose **Options → Saves → Export save**. Import the JSON in the new location.

## Your first run

1. Visit **Armory** to choose a sword, glaive or greatblade. You start with one talent point. Experiment freely in the **Training hall**.
2. Select **Begin descent**. Move with WASD, lock on with Tab and hold J for a three-hit chain. Press Shift just before a hit to parry, then attack for a riposte. Roll through violet attacks.
3. Press F after clearing a chamber. Pick a temporary relic, spend silver at the forge and choose a gate on the map. Bosses guard chambers 4, 8 and 12.
4. For a detour, open the map after chambers 2, 5, 8 or 11. The Hollow Ways has three seal challenges, patrols and a hidden cache. Circle back through the north arch for an additional reward.
5. After a defeat, select **Face your Echo**. The foe adapts your last six actions into a two-phase duel. You can retry freely. Defeating it lets you choose one of up to three lost relics to carry into a future non-daily descent.

| Action | Controls |
| --- | --- |
| Move, sprint | WASD, hold X |
| Turn, mouse look, recenter | Left or right arrow, V, Z |
| Lock on, cycle | Tab, Shift+Tab |
| Light combo, heavy attack | Left click or J, hold and release right click or K |
| Guard and parry, roll | Shift or L, Space |
| Skyfall, weapon art, summon Echo | E, R, Q at full focus |
| Drink flask, interact | C, F |
| Map, equipment, talents | M, I, T |
| Manual, pause | H, Esc or P |

**Options → Play** offers Story, Normal and Nightmare. **Options → Graphics** includes a Performance mode for lower-power machines. A standard gamepad supports combat. Use keyboard or mouse for menus.

## Choose a weapon art

Open **Armory → Arts** and select a technique for each weapon. Press **R** in combat. Your second technique unlocks after 12 kills with that weapon. Select a new one before fighting or once the room is clear. Each weapon remembers its own choice.

| Weapon | Starting art | Mastery art |
| --- | --- | --- |
| Sword | **Crosswind** cuts twice around you. | **Starstep** cuts through a group and leaves a delayed burst at your starting point. Unlock your target to steer with WASD. |
| Glaive | **Star Needle** closes distance and marks enemies. | **Prism Fan** marks nearby enemies and sends five piercing waves across the room. Spread the waves across a group. |
| Greatblade | **Earthsplitter** breaks posture in close combat. | **Faultline** staggers nearby enemies and sends four eruptions down a lane. Line enemies up against an open stretch of floor. |

Try all six in the **Training hall**. Pick a sparring partner, press **I**, switch to **Arts**, then press **Esc** to return. All practice equipment is temporary. Select **Ascended** for level 18 talents, fully tempered gear and maxed runes. Press **F** to see the damage report or change opponents.

## What persists

Gear, silver, forge ranks, runes, weapon arts, mastery, talents, equipment locks, dyes and discoveries survive defeat. Your route, current vitals and bound relics belong to one descent. Reloading during combat returns you to the chamber checkpoint. Beating a patrol or restoring a seal in the Hollow Ways creates a checkpoint there. Opening a chest twice cannot reroll its contents.

The browser stores two alternating, checksummed snapshots. If one fails validation, the game tries the previous revision. A tab that detects newer progress stops writing and offers recovery instructions. Keep a separate exported save. Clearing local data removes both snapshots.

## Build from source

Use stable Rust with the WebAssembly target and Node.js 22.15+ or 24.

```sh
rustup target add wasm32-unknown-unknown
npm ci
npm run build
npm run play
```

The build writes `dist/Vesperfall.html`. Run `python3 tools/package.py` to produce a Mac ZIP and a standalone HTML file one directory above the project. The packager includes licenses and a loopback-only launcher.

## Verify

```sh
cargo fmt --check
cargo clippy --all-targets -- -D warnings
npm test
npm run build
node tools/build.mjs --test
node tests/mac-check.mjs
node tests/release.mjs
node tests/integration.mjs
node tests/ways.mjs
node tests/duel.mjs
node tests/arts.mjs
node tests/campaign.mjs
node tests/postfx.mjs
node tests/menu.mjs
node tests/audio-browser.mjs
node tests/descent-bots.mjs 4
```

Browser tests use Playwright Core with an installed Chromium. Set `CHROME` to the executable path if it differs from `/usr/bin/chromium`. The two local server checks use port 8137 sequentially. The release smoke test operates the actual production build. Other browser scenarios use a separate `dist/Test.html` with a controllable clock. The test build is excluded from the Mac ZIP.

The campaign test uses a fixed clock and a simulated player to win the 12 chambers through normal combat and menu choices. For a render-only preview, run `node tools/footage.mjs` and then `node tools/preview.mjs`. The second command uses FFmpeg, ffprobe and the game's Web Audio instruments to generate `../Vesperfall-Gameplay.mp4`. Rendering may be slow on software graphics.

## Code map

- `src/` contains the 90 Hz Rust simulation, hit detection, enemy patterns, spatial queries and WebAssembly exports. There are no Rust crate dependencies.
- `web/game.js` coordinates chamber entry, combat, inventory and saves. `web/engine.js` decodes the WebAssembly snapshot. `web/descent.js` owns routes and rewards.
- `web/armory.js` owns equipment and skills. `web/maze.js` and `web/expedition.js` run the Hollow Ways. `web/echo.js` captures and resolves lost combat signatures.
- `web/view.js` drives Three.js, procedural environments, skinned actors, particle effects and the lighting stack. `web/audio.js` handles local Web Audio.
- [Armory notes](docs/armory.md), [audio notes](docs/audio.md) and [combat playtests](docs/playtest.md) document the systems and their limitations.

The cover illustration and equipment artwork are generated assets. The 3D models, rooms, animation and music are built in code. Licenses for Three.js, Cinzel and DM Sans are in `art/` and included in the standalone page.

