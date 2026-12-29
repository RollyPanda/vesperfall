# Vesperfall 1.3.0 playtest

The 1.3 graphics release uses the same Rust combat module as 1.2. The historical balance observations below still refer to that original run. For the rendering checks, see [Moonlit lighting](lighting.md).

## Reproduce the combat comparison

Run from the project root with Node 22.15+ and Rust’s `wasm32-unknown-unknown` target installed. The recorded release WebAssembly SHA-256 starts with `d04133ffc2ef`.

```sh
cargo build --release --target wasm32-unknown-unknown
mkdir -p tests/output/balance
for role in Warrior Paladin Archer Assassin Lancer
do
  node tests/descent-bots.mjs 24 --role "$role" --master --train --json > "tests/output/balance/$role.json" || exit 1
done
```

With `--train`, the four upgrade-capable players spend skill points evenly in Character screen order. The light-only control leaves them unspent. Omit `--train` to run the original allocation policy. Omit `--json` for a summary table. The positional count sets the number of profiles per case. Each case starts fresh. Use `--runs 2` to carry equipment, mastery and talents into a second block of seeds. For a single trace run `node tests/descent-bots.mjs 1 --seed 42 --role Archer --mode nightmare --style react --master --oaths eclipse,fury --json`.

## What the simulation measures

The harness loads the release WebAssembly and calls `Game.play` at 90 Hz. The game schedules enemies, waves and hazards, awards loot and updates checkpoints. The harness checks checkpoint validity, death and victory screens, counts, timing and parries. A room lasting 120 seconds stops the test with a seed and combat snapshot.

Each simulated player computes a direction toward a target and sends movement and aim inputs. The bots can read precise coordinates and see all threats. They steer around pillars, take seeded routes and solve vaults. The first weapon form is used for each class. With `--master` the alternate art is selected when it unlocks.

| Style | Behavior |
| --- | --- |
| light | Holds light attack, takes the first relic and skips upgrades and flasks. |
| build | Attacks in range, drinks below 53% HP, chooses relics, equips gear, buys talents, sockets runes and tempers slots. |
| active | Adds class powers, arts, Echo, melee leaps and spacing for archers and lancers. |
| react | Adds charged punishments, guards and rolls. Checks every 133 ms with a 60% chance to react per observed threat. |
| veteran | Checks every 78 ms with a 90% reaction chance and less timing variation. |

## Release results

The 1.2 run with skill points covered 2,760 descents and 20,246 chamber encounters, with 1,217 victories. The matching 1.1 reference had 1,130 victories and 19,657 encounters. All 480 light-only controls reproduced their original battle sequences. Each cell counts victories across 120 fresh profiles, with 24 seeds per class. The last row adds Black Sun and Unforgiven on Nightmare. Only the three styles that use powers were tested for that combination.

| Difficulty | light | build | active | react | veteran |
| --- | ---: | ---: | ---: | ---: | ---: |
| Story | 0 | 119 | 120 | 120 | 120 |
| Normal | 0 | 0 | 90 | 117 | 118 |
| Nightmare | 0 | 0 | 16 | 94 | 110 |
| Abyss | 0 | 0 | 0 | 28 | 59 |
| Nightmare with both oaths | — | — | 0 | 41 | 65 |

Each value below is out of **24** on the same seed set. On Normal, the defensive player usually survived with every class. Archer had the largest gap between using powers and adding timed defenses. Paladin had the most Abyss victories.

| Class | Normal active | Normal react | Nightmare react | Abyss veteran |
| --- | ---: | ---: | ---: | ---: |
| Warrior | 21 | 24 | 21 | 15 |
| Paladin | 22 | 24 | 22 | 18 |
| Archer | 7 | 22 | 14 | 5 |
| Assassin | 20 | 23 | 19 | 9 |
| Lancer | 20 | 24 | 18 | 12 |

These checks isolate combat changes. The bots skip rendering, reading the menus and traveling to gates. The results cannot predict human completion rates or how aiming feels on a trackpad. `winSec` averages simulated time over victories. Boss metrics include failed encounters.

## Character checks

Run `node tests/attribute-combat.mjs` after the release build. This compares all 14 secondary effects of the seven attributes in the Rust simulation, across the five classes. It includes matched first attacks, movement speed and roll measurements, healing, parries, and high-defense gear with a class trait and an active relic. The Paladin can reach 60% damage reduction before the final Defense rank. Further ranks still lengthen the parry window.

`tests/attributes.test.mjs` covers point budgets, over-allocation, hidden characters in a roster, combining gear with ranks, XP from an unsuccessful fight, training isolation and item preview. `tests/portrait.test.mjs` compares CPU skinning with Three.js. `tests/wardrobe.test.mjs` exercises equipment geometry, dyes, socket changes and actor disposal.

## Browser checks

See the [verification commands](../README.md#verify) for the full sequence. The production checks use a fresh profile and the shipped game. The other browser tests use a separate page to control time and reproduce encounters.

- `tests/release.mjs` uses keyboard input to activate a power, leap, defeat an opponent and resume a chamber after a reload.
- `tests/offline-open.mjs` extracts the Mac ZIP, launches the game, exports a profile, closes Chromium and reopens the character. Set `QUALITY=2` for High. Use `--file` only in a browser environment that allows local files.
- `tests/display.mjs` compares encounter state when switching graphics modes and losing WebGL during a run.
- `node tests/character.mjs` operates the release UI to test turning the hero, gear changes, refunds, saved points, inactive classes, dye and representative laptop window sizes. Run with `NO_GL=1` for the software studio. The portrait and twilight tests also check ambient motion, reduced motion and renderer fallback.
- `node tests/upgrade.mjs path/to/old/Vesperfall.html 1.0` creates a character with the original 1.0 page and reloads the same origin with the 1.3 release. Repeat with the 1.1 or 1.2 page and its version as the last argument. The 1.2 case also trains Strength and Speed before upgrading. A checkout with history can extract the old page with `git show v1.0.0:dist/Vesperfall.html > tests/output/vesperfall-1.0.html` after creating the output directory.
- `tests/classes.mjs` checks intentional misses, manual hits and a camera-directed leap. `tests/field-check.mjs` checks camera collision, danger indicators and a class-specific Echo.
- `node tests/campaign.mjs` plays through the twelve chambers with a fixed clock. `NO_GL=1` selects a browser with WebGL disabled to test the fallback.
- `node tests/campaign.mjs --train` spends the initial two points and every earned rank through the Character menu. It checks the lock on changes during combat, compares the hero's health and stats before and after each purchase, and reloads each level reward before choosing a relic. The run must retain all seven attributes into Endless. Without this flag the Warrior leaves skill points unspent.

On Story seed 15, the Warrior reached level 6 after chamber 10. The trained route spent 12 points and verified nine reloads, including one after each of the five level rewards. The untrained route verified four reloads. Both defeated all three sovereigns and entered Endless. These are automated regression checks on a fixed route.

The Mac launcher checks exercise its Perl and Python server paths. Browser verification on Linux uses Chromium with software WebGL or WebGL disabled. A physical Mac and its GPU still need a player test.
