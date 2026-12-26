# Vesperfall combat playtest

Run from the project root with Node 22.15+ and Rust’s `wasm32-unknown-unknown` target installed.

```sh
cargo build --release --target wasm32-unknown-unknown
node tests/descent-bots.mjs 24
for weapon in Sword Glaive Greatblade
do
  node tests/descent-bots.mjs 24 --mode nightmare --oaths iron,haste,eclipse,fury --weapon "$weapon" --runs 2
done
```

The positional count sets the number of profiles per case. Each profile starts with a seeded armory. Attempts use consecutive blocks of seeds, retaining gear, mastery and talents on both victory and death. For a single fresh profile with a room-by-room trace, run `node tests/descent-bots.mjs 1 --seed 42 --mode nightmare --style react --weapon glaive --oaths eclipse,fury --json`.

## What the bots do

The harness calls `Engine.load` on the release WASM and drives `Game.play` at 90 Hz. The game creates each room, schedules waves and hazards, awards loot and records results. The harness checks checkpoint validity, death and victory screens, room counts, elapsed time and parries. A room taking 120 seconds stops the test with its seed and combat snapshot.

All bots pursue targets with lock-on, steer around columns, take seeded routes and solve vaults correctly. The `light` bot holds light attack, takes the first relic and skips optional upgrades and flasks. The `build` bot attacks in range, drinks below 53% HP, prioritizes survival and damage relics, equips rarer gear, buys talents, sockets runes and tempers the cheapest slot. The `active` bot adds Leap, weapon art and Echo. The two remaining bots attempt heavy attacks on staggered foes and time guards and rolls from attack, projectile and hazard cues. The `react` bot checks every 133 ms with a 60% chance to act on each observed threat. The `veteran` bot checks every 78 ms with a 90% chance and less timing variation.

## Baseline after the first boss tuning pass

The release WASM fingerprint began with `1efbf4785928`. Each cell gives victories out of 24 fresh profiles on seeds 1–24. The first four rows use swords.

| Difficulty and oaths | light | build | active | react | veteran |
|---|---:|---:|---:|---:|---:|
| Story | 0 | 24 | 24 | 24 | 24 |
| Normal | 0 | 16 | 24 | 24 | 24 |
| Nightmare | 0 | 0 | 21 | 24 | 24 |
| Nightmare, Black Sun and Unforgiven | — | — | 10 | 19 | 21 |
| Nightmare, all four, Sword | 0 | 0 | 1 | 14 | 18 |
| Nightmare, all four, Glaive | 0 | 0 | 3 | 15 | 22 |
| Nightmare, all four, Greatblade | 0 | 0 | 0 | 11 | 19 |

Across 1,152 runs including second attempts, 578 ended in victory and 574 in death. The bots entered 9,112 rooms covering all ten route types. All 1,043 boss encounters in the first command’s sword suite reached an attack or cast, and every defeated boss entered its second phase. On Nightmare without oaths, timing defenses cut the mean hits taken per boss from 4.2 for `active` to 2.0 for `veteran`. With all four oaths, the veteran bots won 71 of 72 second attempts on seeds 25–48. Different seeds and stronger gear both affect that comparison.

These are controlled comparisons. Bots see precise combat state and skip menu time, gate travel and rendering. `winSec` averages in-game time over victories only. Boss metrics include failed fights, and `bossMoves` counts attack and cast starts. Human completion times and success rates need separate playtesting.
