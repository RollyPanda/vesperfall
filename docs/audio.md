# Vesperfall audio

The browser builds the entire instrument bank from JavaScript. The game needs no microphone, downloads, external audio files or online audio service. A local Blob worker precomputes 31 mono samples at 24 kHz, about 6.2 MiB of PCM. The Web Audio mixer resamples them at the output device rate. If workers are unavailable, samples are generated on demand. An unavailable Web Audio device leaves the game playable in silence.

## Integration

```js
import { createAudio } from './audio.js'

const audio = createAudio()
audio.settings({ music: .35, sound: .65, muted: false })
audio.scene({ menu: true, paused: false, biome: 0, boss: false, combat: false })

// Call from trusted pointer or key input. Repeating unlock is safe.
window.addEventListener('pointerdown', audio.unlock)
window.addEventListener('keydown', audio.unlock)

// Update when the room, pause or combat state changes.
audio.scene({ menu: false, biome: 1, boss: false, combat: true })

// Release when tearing down the entire game.
window.removeEventListener('pointerdown', audio.unlock)
window.removeEventListener('keydown', audio.unlock)
audio.dispose()
```

`settings` and `scene` accept partial updates. Gains are linear from 0 to 1. Set `menu` for the title and `paused` for a pause menu over a room. The pause mix softens the score while preserving audible interface sounds. A truthy `boss` enables boss music until the encounter ends. A hidden tab suspends audio. No sound starts before unlocking.

### Combat events

Pan is listener relative, from −1 on the left to +1 on the right. A projected horizontal position or the normalized vector from hero to source dotted with camera right works well. Use zero for the hero's own centered sounds.

```js
function eventAudio(event, pan) {
  const { type, id, a, c } = event
  if (type === 'kill' && id === 0) return audio.sfx('death')
  const value = type === 'swing' ? (id === 99 ? -1 : c) :
                type === 'damage' ? c : a
  audio.sfx(type, value, pan)
}
```

Each Rust effect has a cue. Ghost swings, ordinary combos, charged blows, leaping slams, reflected shots, critical hits and boss deaths have distinct layers. Unblockable sweeps have a lower warning sound. A stagger or perfect parry briefly ducks the music. Per-event spacing keeps simultaneous volleys from drowning out a defensive cue.

### Other sounds

| Event | Value |
|---|---|
| `hover`, `select`, `back`, `start` | Once per menu action |
| `step` or `steps` | Speed in m/s on footfall |
| `charge` | Once on entering the charge animation |
| `heartbeat` | Optional low-health warning |
| `flask` | Same sound as `heal`. Use one per recovery |
| `equip`, `forge`, `learn` | On successful action |
| `loot` | Rarity, with an extra chime at 2 or above |
| `chime` | Puzzle tone index 0–5, rising through D G A D F A in the room key |
| `treasure`, `secret`, `clear`, `portal`, `victory`, `death` | Once at the milestone |

## Score

A recurring descending second links the title, four precincts and the boss. The music changes instrumentation across 32 bars, including a sparse interlude and a high response. The combat march uses accents grouped 3 + 3 + 2. It follows the same bar clock as the underlying harmony, so the percussion can enter or recede without restarting a phrase. Switching themes crossfades the previous group and remembers each theme's position.

| Theme | Tempo | Arrangement |
|---|---:|---|
| A Candle in the West | 70 | Title. Lyre, cello and a distant bell |
| The Gate of Evensong | 85 | Cloister. Chimes and open strings |
| Orchard Under Glass | 81 | Grove. Reed and interlocking lyre patterns |
| Furnace Procession | 94 | Foundry. Low brass, embers and anvil accents |
| The Long Eclipse | 77 | Palace. Glass over upper voices |
| The Chapter of Wolves | 108 | Boss. Brass, choir and displaced drum accents in the precinct key |

The lyre uses a damped string delay line. Bowed strings, brass and choir voices each blend two harmonic tables with independent detuning and vibrato. Bells and weapon strikes use independently decaying resonances. A stereo hall impulse, high-pass, compressor and soft ceiling share the final mix.

## Verification

Run `node --test tests/audio.test.mjs` for sample boundaries, score timing, event coverage and unavailable audio behavior. Run `node tests/audio-browser.mjs` for a live Chromium unlock and an accelerated 45-second offline stereo render. An optional output path, such as `node tests/audio-browser.mjs /tmp/vesperfall.wav`, saves the render. Set `CHROME_BIN` to override the Chrome executable. The browser test checks the minified Blob worker, channel separation, mute, peak, simultaneous full-volume effects, context disposal and scheduler cleanup.
