# Classical guitar arrangements · version 2

Click the orange dot after **Pedder**, then the gear in the loop maker to open
**Instrument**. Choose a preset, adjust brightness, decay and reverb, then
use **Preview** or play the letters. **Beats** returns to the loop grid.
The sound follows new hover notes, held keys and loop attacks. **Reset**
restores the standard keyboard without erasing the beat.

**Advanced** opens the voice and bend selectors and four groups of controls.
Orange values indicate edits. Switching voices recalls each voice’s edits
until you change presets or reset. The live editor uses milliseconds for hold.

The classical presets copy the instrument's starting values. The keys and
records use the same `guitarStrings` synthesis, but a record also supplies its
own rhythm, dynamics, voice changes, room sends and per-note automation.
The player matches level against the original keyboard with rolling RMS
meters. Editing a live sound never rewrites a recording's score.

## A complete example

This short example uses the same six-slot grid as the full piece in
[`recuerdos.js`](recuerdos.js). `hold: 4` lets the first thumb note ring
under three treble attacks. The fourth cell has a second attack, with its
own nail setting. All indices are zero-based.

```js
const study = {
  title: 'Tremolo study', artist: 'Example',
  bpm: 576, beats: 1, swing: 0, tieLead: true,
  dynamics: [.84, .77],
  chords: {mute: 'C3'},
  patterns: {main: ['......', '......']},
  bars: [
    ['mute', 'C3 - - - - -', '......', -40, -3],
    ['mute', 'G4 - - - - .', '......', -40, -3],
    ['mute', 'G4 - - - - .', '......', -40, -3],
    ['mute', 'G4 - - - A4 -', '......', -40, -3],
    ['mute', 'G3 - - - - -', '......', -40, -3],
    ['mute', 'G4 - - - - .', '......', -40, -3],
    ['mute', 'E4 - - - - .', '......', -40, -3],
    ['mute', 'C4+E4+G4 - - - - .', '......', -40, -3]
  ],
  guitar: {
    bend: 'latch',
    preset: {attack: 5, decay: 3.5, release: 350, pluckPosition: .55},
    pattern: ['thumb', 'treble', 'treble', 'treble'],
    chords: {3: ['thumb', 'accompaniment', 'treble']},
    voices: {
      thumb: {velocity: .65, brightness: .3, nail: .2, hold: 4},
      treble: {velocity: .85, brightness: .55, nail: .45},
      accompaniment: {velocity: .6}
    },
    phrases: [
      {from: 0, to: 8, voice: 'treble',
       set: {pluckPosition: .7}, ramp: {pluckPosition: .45}}
    ],
    notes: [
      {cell: 3, slot: 4, voice: 'treble', set: {nail: .28}},
      {cell: 7, index: 1, set: {brightness: .35}}
    ]
  }
};
```

For a new record, load its script before `portfolio.js`, register the record
with `addRecord` in `songPlayer`, and return the score in `current()`. A
bar score opts in with `guitar: {}`. Existing bar arrangements without it
retain their original playback. The classical event format also enables the
panel when the optional `guitar` object is absent.

## Timing and notation

The keys are `C3 E3 G3 A3 C4 D4 E4 G4 A4 C5 D5 E5`. Join simultaneous keys
with `+` in the desired plucking order. Each successive key within a part
is rolled by 9 ms, as in the original player. Keep rolls shorter than the
interval to the next attack. A pitch outside this set must be represented
using the **one shared bend**. Split a chord into successive groups if needed.
There is no per-note pitch offset.

Choose one of two representations:

1. **Bars**: `bars` contains `[chord, melody, drums, space, bend, pattern]`.
   Only the first two fields are required. One row is one cell lasting
   `60 * beats / bpm` seconds. `melody` is a whitespace-separated list of
   evenly spaced slots. A key or chord plucks, `-` holds, `.` releases.
   With `tieLead: true`, leading holds cross cell boundaries. Use a muted
   pattern and a dot for every drum slot for a solo guitar. In Recuerdos,
   one cell is 104.167 ms, one slot is 17.361 ms, and 24 cells form one
   notated measure. `swing` adds a fraction of a slot to odd slots on
   even-length grids. Use zero for straight timing.

   `chord` is a key list or alias in `score.chords`. `score.patterns[name]`
   holds `[bassCodes, keysCodes]`, default name `main`. Each character is
   `.` (rest), `-` (hold), a zero-based chord index, or `*` (all except
   the first key). The legacy fallback plays bass index 0 and the remaining
   keys as accompaniment. `tieLead` is for merged solo writing: a held lead
   skips accompaniment changes too. Drum codes are `.` or `L/M/H` hits.
   `space` is negative reverb percent, default 0. `bend` is semitones,
   default 0; the legacy `[from,to]` glide uses the existing 230 ms bend
   envelope. Use straight integer bends for latched classical writing.

2. **Events** (see [`la-catedral.js`](la-catedral.js)): set `cells`, `bpm`,
   `space` (negative fraction, e.g. `-.29`) and sorted `events` of
   `[startCell, 'keys', bendSemitones, releaseCell]`. One cell lasts
   `60 / bpm` seconds. Fractional releases are supported. For example,
   `[4,'A3+C4+E4',2,7.75]` starts at cell 4 and releases at 7¾.
   Use integer starts for periodic voice patterns. Use non-overlapping
   source events: this format has a single shared release. For overlapping
   sounds use `hold`, decay and release on each voice. The event player
   skips events already completely past their release if the tab stalls.

Both formats take optional `dynamics`, a gain multiplier per **four cells**
(default 1). Existing accent, register and part weights remain in force.
The score clock and slot times never depend on the tone knobs. The orange
dot's range is circular: keep `(spaceFraction² + (bend/12)²) <= 1` or both
coordinates are scaled to the rim. Classical B uses the negative (reverb)
side only. The positive delay side is for the normal non-classical player.

## `score.guitar` reference

All fields are optional. Use plain JSON-compatible data, not functions.

- `bend`: `'latch'` (default) samples the shared bend at excitation.
  `'continuous'` makes ringing B strings follow subsequent shared bends
  with a 12 ms smoothing constant. Vibrato is modulation, not key tuning.
- `preset`: partial parameter map for the piece or movement.
- `voices`: map of role names to partial parameter maps. Roles are
  independent of pitch; additional named roles are allowed.
- `pattern`: repeating array of role names indexed by **cell** for lead
  notes. All slots in a cell share that role unless overridden. Fallback:
  `lead` → `treble`, `bass` → `thumb`, `keys` → `accompaniment`.
- `chords`: map from number of keys in the part to role arrays, in written
  key order. Takes precedence over `pattern`. Distinct from `score.chords`.
- `phrases`: ordered list of `{from, to, voice?, set?, ramp?}`. The interval
  is in cells, inclusive start, exclusive end. Omit `voice` for all roles.
  A single-cell override uses `from: i, to: i+1`. `set` merges values, then
  `ramp` interpolates from the resulting values toward targets using
  `(cell + slot/slotCount - from)/(to - from)`. Event slots are zero.
  Ramps are sampled at each written pluck, not applied retrospectively
  to sustained notes. After `to` the inherited values resume; explicitly
  set the next phrase's starting value for continuity.
- `notes`: list of `{cell, slot?, part?, index?, voice?, set?}`. Omitted
  slot and chord index mean 0, part defaults to `'lead'`. Events always
  use slot 0 and part `'lead'`. The first exact match wins. `voice`
  overrides the role before inheritance; `set` has final authority.

Precedence, low to high: `guitarDefaults` in `classical.js` → piece preset
and its edits → voice profile and its edits → matching phrases in order →
individual note. Tone controls are not pitch, tempo or scheduling controls.

## Expressive guitar parameters

Use numbers in the stated units. Ratios are stored as 0–1 and displayed
as percentages. Values are clamped to these bounds at excitation.

| Key | Range | Default | Effect |
|---|---:|---:|---|
| `velocity` | 0–1 | .85 | Multiplies authored dynamics; affects transient and harmonics. Zero mutes the pluck. |
| `attack` | 1–30 ms | 6 | Fundamental rise time; stronger strokes accelerate upper partials. |
| `decay` | .2–8 s | 3 | Natural fundamental decay to approximately −60 dB after the transient. |
| `hold` | 0–32 cells | 0 | Minimum time from pluck to release. Never shortens a written note or extends natural decay. |
| `release` | 10–2000 ms | 300 | Time for released sound to fade by approximately 60 dB. |
| `brightness` | 0–1 | .5 | Spectral tilt, independent of harmonic nodes. |
| `pluckPosition` | 0–1 | .5 | Bridge toward fingerboard; maps to 5.5–45% of string length. Harmonics cancel at nodes. |
| `nail` | 0–1 | .4 | High-frequency onset and contact click. |
| `bodyResonance` | 0–1 | .65 | Weights partials around 105 and 205 Hz to approximate soundboard modes. |
| `damping` | 0–1 | .2 | Shortens upper partials preferentially. |
| `inharmonicity` | 0–1 | .04 | Stretches upper partials; fundamental stays fixed. |
| `vibratoDepth` | 0–30 cents | 0 | Sine modulation fading in over 180 ms. |
| `vibratoRate` | 0–8 Hz | 5 | Vibrato speed. Zero rate or depth disables vibrato. |
| `stringNoise` | 0–1 | .04 | Contact friction level and duration. |
| `bass` | −9 to +9 dB | 0 | Low shelf at 240 Hz. |
| `reverb` | 0–200% | 100 | Multiplier on written room amount; wet amount capped at 1. A dry score stays dry. |

The guitar uses up to nine partials per pluck, three overlapping excitations
per sounding pitch and sixteen active plucks overall. The oldest excess
voice fades out over 28 ms. Stopping or switching records ends the tails.
Audio follows the global mute control and stops when leaving the tab.

## Export

The hidden `.tone-export` button downloads `gp-instrument` version 1 JSON with the
current live sound, voice, room, bend mode and units.

For score authors, `JSON.stringify(classicalSnapshot(laCatedral))` or
`JSON.stringify(classicalSnapshot([recuerdos]))` produces `gp-classical-sound`
version 2 JSON. It
contains the selected engine, current movement, sample rate, parameter
units, global defaults and `pieces[]`. The full suite exports all three
movements. Each entry includes the source `score` (including automation
and note overrides), sparse `edits`, and `resolved` base, voices and bend
mode. The file is a snapshot of the current settings, not a recording of
slider gestures or device output.

To apply an exported piece programmatically, retain the source automation
and install the resolved profiles:

```js
const {score, resolved} = preset.pieces[0];
const restored = {
  ...score,
  guitar: {
    ...score.guitar, preset: resolved.base,
    voices: resolved.voices, bend: resolved.bend, trims: resolved.trims
  }
};
```

This freezes inherited values for reproduction. To keep inheritance editable,
merge only `edits.preset` and each `edits.voices[name]` into the corresponding
source maps and use `edits.bend` when present.
