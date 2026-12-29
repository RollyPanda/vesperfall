# Vesperfall • armory API

Import from `./armory.js`. All exports named. Functions are synchronous, deterministic, DOM-free. Mutators update only the supplied profile, return false on invalid requests with no changes, and never save it. Serialize the profile with the rest of the game. Numbers representing percentages use **percentage points**, e.g. 8 is 8%.

## Lifecycle

- `createArmory(seed=1)` → JSON profile `s`, starts with all three weapon classes, two skill points, one talent point, one unlocked rune and a full set of basic equipment.
- `validArmory(s)` → boolean, reject corrupt imports with no mutation.
- `stats(s, previewItem=null)` → equipment and shared talent sheet with keys `weapon, hp, damage, armor, haste, crit, critDamage, stamina, regen, speed, stagger, dodge, parry, leap, echo, focus, flask, lifesteal, thorns, perks`. The starting sheet has 100 HP, 100 stamina, 22 stamina per second, 6 m/s movement, 22 base damage, 6% crit chance, 160% crit damage and 40 flask healing. Other bonuses start at zero. The weapon type is an integer, the Rust combat engine owns weapon-specific attack factors and timings. Preview replaces just the indicated item including its perk. Runes and forge levels follow the slot.
- `grant(s, options={})` → `{xp, silver, levels, items, runes, autoSalvaged}`. Defaults for a normal room are 1 gear drop, XP and silver scaled to one-based room, and a chance at a rune. All rewards persist. Call once per cleared room. `grant(s,{room:4,boss:'abbot'})` rolls two items with a guaranteed minimum, bonus silver, XP, a rune and an artifact chance. Other boss codes `widow`, `regent`. Options `{room, boss, xp, silver, drops, minRarity, runes, slot}` allow overriding any amount, minimum rarity 0–3, rune count and gear slot. Example pure event payout `grant(s,{xp:0,silver:40,drops:0,runes:0})`. `items` is an array of actual item objects. `runes` is an array of string rune IDs. `levels` = levels gained. At max level XP stops. Start with room=1. Repeat 1–12 each new run. Larger rooms pay at the room 12 rate.
- `xpNext(s)` → XP needed for current level (compare to s.xp), 0 if capped. `MAX_LEVEL`, `MAX_FORGE`, `points(s)` (unspent talent points).
- The UI can read `s.level, s.xp, s.silver, s.bag` (item array incl. equipped), `s.slots[slot]` → `{id, rank, rune}` (equipped item ID, +N forge level, rune ID/null), `s.runes[runeId]` (permanent copy count), `s.talents` (learned string ID array).

## Character progression

- `skillPoints(s)` is `level × 2 − spentPoints(s)`. This includes level one and gives the full allowance to older saves. The level cap is 18. The optional `skills` map only stores positive integer ranks on the active or resting class. Every class uses the same validation rules.
- `ATTRIBUTES` describes each choice and both combat effects. `rankOf(s,id)` returns the current rank. `train(s,id,step)` accepts a single step of +1 or −1. `refundSkills(s)` returns the whole allocation. These actions are independent of `points(s)`, which funds the existing talent tree. A player can use 36 skill points and 18 talent points at maximum level.
- `slotStats(s,slot,preview)` combines the item’s rolled stats, forge and socket. `classes.gearBonuses(save,preview)` also counts matching set thresholds. The on-screen accounting assigns available room under the permanent equipment cap to gear first. Base and other sources include class, talents, mastery and relics.
- For game values, `descent.baseSheet(save,preview,trial)` layers sets, class and ranks, class path and mastery over the equipment sheet. `descent.sheet(save,preview)` adds the current run’s relics and applies final caps. When the damage reduction ceiling of 60% is reached, Defense still adds 2 ms to the parry window. The Character readout compares the completed sheet with the same build without ranks to show the effective gain.
- `classes.appearance(save,preview)` returns the gear, class, weapon and dye for the dungeon and portrait. The portrait and comparison use a candidate item without changing the saved inventory. Equipping goes through `Game.modify`, which keeps missing health proportional to prevent free heals from a refund loop. Training uses a cloned kit and the hall’s temporary choices.
- `descent.endRun` grants 12 XP per enemy killed in a failed uncleared encounter up to 60. This XP-only award does not advance loot rolls, and the run is then closed. A retired run, completed room, training bout or duel earns no such payout.

## Equipment

- `SLOTS` = ['weapon','helm','chest','boots','charm']. `WEAPONS` indexed 0 sword, 1 glaive, 2 greatblade. `RARITIES` + `RARITY_COLORS` are string arrays indexed 0–4 (4 reserved for unique boss charms).
- Items have `{id, key, slot, name, description, rarity, weapon, stats, affix, perk, locked, starter}`. IDs numeric. Template key is a stable string. Weapon is integer or null. `stats` includes affix bonuses, excludes forge/rune. Affix is `{name,stats}` or null. Perk is a bit INDEX 0–11 or null. `PERKS[i]` is a description string. Boss charms occupy the same slot, so their abilities compete. Type `stats` in this doc means sparse objects like `{damage:2, crit:3}` for item/talent/rune bonuses.
- `equipped(s,slot)` → item. `equip(s,id)`, `toggleLock(s,id)` → bool. Equipped, starter and locked gear cannot be melted. `salvageValue(item)` → silver amount. `salvage(s,id)` → silver earned or false. `salvageBulk(s,maxRarity=1)` → total silver earned, skips equipped, locked, starter and artifacts.
- `upgradeCost(s,slot)` → silver cost (null at cap). `upgrade(s,slot)` → bool. `forgeStats(s,slot,extra=0)` → sparse bonus. Pass extra=1 to preview the next bonus. `reforgeCost(s,id)` → silver cost or null if starter, locked or no affix. `reforge(s,id)` → bool. A new affix replaces the old one, preserving base stats and any boss perk.
- `statLines(bonuses)` → string[] like ['+2 damage','+3% crit chance']. `STAT_LABELS[stat]` and `STAT_UNITS[stat]` for full sheet UI.
- `RUNES` → array of `{id,name,slot,stats}`. Unlock at one copy, rank up automatically at `RUNE_THRESHOLDS` copies. `runeRank(s,id)` → 0–4. `runeStats(s,id,slot)` → current sparse bonus (favored slot grants +1 effective rank). `socket(s,slot,idOrNull)` → bool, free swap, one use per rune type, moves it from previous slot automatically. Runes can be used from the start.

## Reward rules

- A five-slot deck ensures one ordinary item per slot before any repeats. Boss vestiges and rewards with a forced slot bypass the deck. An ordinary drop matching the worn template can only roll at higher rarity. Wield a favorite weapon type to give that family double weight in the loot pool. Every eighth roll at worst is Rare or better.
- A boss guarantees Rare or better on the first item and Tempered or better on later ones. The first drop has a 30% chance to become the boss's Vestige, guaranteed on the third eligible clear after two misses. Each boss counts separately. Forcing a non-charm slot disables this chance without advancing the counter.
- The bag limit `MAX_BAG` is 150 items including starter and equipped gear. Upon overflow the incoming item is automatically melted at its regular sale value. The player's only copy of each boss Vestige is exempt, allowing up to 153 items. The result's `items` lists only kept gear, `autoSalvaged` lists converted items, and `silver` already includes all proceeds. Existing items are never melted automatically.
- The first room pays for the first upgrade and grants a level. Room 2 and bosses guarantee a rune. The remaining rooms have an 18% chance each. Maxed runes leave the pool. When every rune is maxed each new rune drop pays 24 silver instead. Counts can be overridden with explicit `runes` and `drops` integers in the range 0–256.
- `STAT_CAPS` limits gear, sets and shared talent bonuses before class, skill ranks, mastery and relics. `AFFIXES` contains possible names and base stats. An affix scales with rarity up to ×3. Only Vestiges grant gear perk flags. Reforging is possible while equipped, except on locked gear. Starter pieces are unsellable and cannot be locked.

## Talents

- `PATHS` string[] (three path names). `TALENTS` array of 18 `{id,name,path,tier,requires,cost,stats,perk,description}`. Six in each path, path index 0–2, tier 0–3 (one root, two branches, two deep, one keystone). `requires` = array of acceptable parent IDs, **any one** suffices. A root has an empty list. `description` includes passive or perk effects. `perk` is bit index or null.
- `canLearn(s,id)`, `learn(s,id)`, `respec(s)` → bool. Free reset. One point per level including level 1. The 18-point cap supports two keystones. A full path costs 10 points. A direct route to a keystone costs 7.

## Rust bits

Read `stats(s).perks & (1 << i)`. All are boolean flags.

0. Third light hit restores 12 stamina on contact.
1. Fully charged heavy swings emit a short piercing wave.
2. Deal 25% more damage to staggered enemies.
3. Perfect parry restores 4 HP.
4. Dodge rolls phase through enemies.
5. Leap slam triggers a second shockwave 0.6s later.
6. Casting Echo restores all stamina.
7. Echo replays two extra attacks.
8. First lethal blow each room leaves 1 HP instead.
9. Abbot charm. Perfect parry bursts in an area.
10. Widow charm. Rolling fires a needle along your aim.
11. Regent charm. Combo finisher sends a ghost slash.

## Measuring the economy

Run `node --test tests/armory.test.mjs` for regression checks and `node tests/armory-balance.mjs` for a 96-seed economy simulation. The simulation assumes successful 12-room clears with only standard payouts. It equips higher rarities and matching runes, preserves each Vestige, sells unused gear and buys the cheapest forge upgrade first. Results exclude combat outcomes, bonus events, run modifiers and reforge spending.

At these settings the first clear yields level 6 and averages about eight gear upgrades. The median character reaches level 18 on clear 15, fills the rune collection on clear 28 and finishes all five forge slots on clear 36.
