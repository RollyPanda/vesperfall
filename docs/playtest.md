# Vesperfall 1.1.0 combat playtest

## Reproduce the comparison

Run from the project root with Node 22.15+ and Rust’s `wasm32-unknown-unknown` target installed. The recorded release WebAssembly SHA-256 starts with `d04133ffc2ef`.

```sh
cargo build --release --target wasm32-unknown-unknown
mkdir -p tests/output/balance
for role in Warrior Paladin Archer Assassin Lancer
do
  node tests/descent-bots.mjs 24 --role "$role" --master --json > "tests/output/balance/$role.json" || exit 1
done
```

Omit `--json` for a summary table. The positional count sets the number of profiles per case. Each case starts fresh. Use `--runs 2` to carry equipment, mastery and talents into a second block of seeds. For a single trace run `node tests/descent-bots.mjs 1 --seed 42 --role Archer --mode nightmare --style react --master --oaths eclipse,fury --json`.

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

There were 2,760 descents, 19,657 chamber encounters and 1,130 victories. Each cell counts victories across 120 fresh profiles, with 24 seeds per class. The last row adds Black Sun and Unforgiven on Nightmare. Only the three styles that use powers were tested for that combination.

| Difficulty | light | build | active | react | veteran |
| --- | ---: | ---: | ---: | ---: | ---: |
| Story | 0 | 118 | 120 | 120 | 120 |
| Normal | 0 | 0 | 74 | 115 | 120 |
| Nightmare | 0 | 0 | 9 | 79 | 100 |
| Abyss | 0 | 0 | 0 | 19 | 50 |
| Nightmare with both oaths | — | — | 0 | 29 | 57 |

Each value below is out of **24** on the same seed set. On Normal, the defensive player usually survived with every class. Archer had the largest gap between using powers and adding timed defenses. Paladin had the most Abyss victories.

| Class | Normal active | Normal react | Nightmare react | Abyss veteran |
| --- | ---: | ---: | ---: | ---: |
| Warrior | 21 | 23 | 20 | 13 |
| Paladin | 20 | 24 | 20 | 17 |
| Archer | 4 | 23 | 8 | 3 |
| Assassin | 10 | 22 | 13 | 6 |
| Lancer | 19 | 23 | 18 | 11 |

These checks isolate combat changes. The bots skip rendering, reading the menus and traveling to gates. The results cannot predict human completion rates or how aiming feels on a trackpad. `winSec` averages simulated time over victories. Boss metrics include failed encounters.

## Browser checks

See the [verification commands](../README.md#verify) for the full sequence. The production checks use a fresh profile and the shipped game. The other browser tests use a separate page to control time and reproduce encounters.

- `tests/release.mjs` uses keyboard input to activate a power, leap, defeat an opponent and resume a chamber after a reload.
- `tests/offline-open.mjs` extracts the Mac ZIP, launches the game, exports a profile, closes Chromium and reopens the character. Set `QUALITY=2` for High. Use `--file` only in a browser environment that allows local files.
- `tests/display.mjs` compares encounter state when switching graphics modes and losing WebGL during a run.
- `node tests/upgrade.mjs path/to/old/Vesperfall.html` creates a character with the original 1.0 page and reloads the same origin with the 1.1 release. A checkout with history can extract the old page with `git show v1.0.0:dist/Vesperfall.html > tests/output/vesperfall-1.0.html` after creating the output directory.
- `tests/classes.mjs` checks intentional misses, manual hits and a camera-directed leap. `tests/field-check.mjs` checks camera collision, danger indicators and a class-specific Echo.
- `tests/campaign.mjs` plays through the twelve chambers with a fixed clock. `NO_GL=1` selects a browser with WebGL disabled to test the fallback.

The Mac launcher checks exercise its Perl and Python server paths. Browser verification on Linux uses Chromium with software WebGL or WebGL disabled. A physical Mac and its GPU still need a player test.
