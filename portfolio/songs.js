'use strict';

// Write the keys you press, BEFORE the orange dot bends the whole piano:
//   G  e  o  r  g  e  | P  e  d  d  e  r
//   C3 E3 G3 A3 C4 D4 | E4 G4 A4 C5 D5 E5
//
// Each bar: [shape, melody, drums, space %, bend in semitones, optional pattern]
//   ['C', 'E4 - G4 C5 - .', 'L...H.', -30, 5]
// plays an F chord (C raised five semitones), with A4, C5, F5 above it.
// Use [4,5] for a short slide into +5. All three parts share ONE bend.
// Space: negative = reverb, positive = delay. Stay inside the dot's circle:
// (space / 100)² + (bend / 12)² <= 1.
//
// Melody: equal slots separated by spaces. '+' together, '-' hold, '.' lift.
// Drums: one character per slot, L/M/H = dark/mid/light landscape, '.' rest.
// Patterns: [bass, accompaniment]. Digits index notes in the shape from zero,
// '*' plays everything above the bass. '-' and '.' work as in the melody.
// Dynamics: one volume multiplier per four bars. Swing delays offbeat slots.

const seasonalSongs = {
  Spring: {
    title: 'First Shoots', bpm: 116, beats: 3,
    dynamics: [.88, 1, .82, 1.04],
    chords: {
      C: 'C3+G3+C4+E4', Am: 'A3+C4+E4', 'C/E': 'E3+G3+C4',
      open: 'C3+G3+C4', sus: 'G3+C4+D4'
    },
    patterns: {
      main: ['0---..','..*.*.'],       // waltz: bass, chord, lighter chord
      climb:['0-----','.12321'],
      air:  ['0-----','..*---'],
      end:  ['0-----','*-----']
    },
    bars: [
      // A: a rising sixth, answered a step lower.
      ['C',    'E4 G4 C5 - A4 G4',    'L...H.', -24, 0],
      ['open', 'E4 - D4 - C4 .',      '..M...', -30, 7],
      ['Am',   'E4 G4 A4 - C5 D5',    'L...H.', -18, 0],
      ['C',    'E5 - - D5 C5 .',      '..H...',  24, [-1,0], 'climb'],

      ['C',    'E4 G4 C5 - A4 G4',    'L...H.',  34, 5],
      ['C/E',  'E5 - D5 C5 G4 .',     '..M.H.',  15, 0],
      ['Am',   'A4 - G4 E4 D4 .',     'L..H..', -24, 5, 'air'],
      ['sus',  'D5 - C5 - G4 A4',     'M.....', -42, 0],

      // B: rolling left hand under a longer, higher line.
      ['C',    'C5 - - - D5 E5',      'H.....', -36, 5, 'climb'],
      ['C',    'E5 - - D5 C5 G4',     'L...H.', -25, 0, 'climb'],
      ['Am',   'A4 - C5 - E5 -',      '..M...',  26, 0, 'air'],
      ['open', 'C5 - A4 G4 E4 .',     'L..M.H',  38, 7, 'air'],

      ['C',    'E4 G4 C5 - A4 G4',    'L...H.',  16, 0],
      ['C',    'E4 G4 A4 - G4 E4',    '..M.H.', -18, 5],
      ['open', 'G4 - E4 D4 C4 .',     'L...H.', -34, 7],
      ['C',    'G4+C5 - - - - -',     'H.....', -52, 0, 'end']
    ]
  },

  Summer: {
    title: 'Long Light', bpm: 114, beats: 4, swing: .07,
    dynamics: [.9, 1, .84, 1.04],
    chords: {
      six: 'C3+G3+A3+E4', nine: 'C3+G3+D4+E4',
      minor: 'A3+E4+G4+C4', major: 'C3+G3+C4+E4', 'C/E': 'E3+G3+C4+E4'
    },
    patterns: {
      main: ['0-.1.0-.','..*..*..'],
      push: ['0..1-..0','.*..*.*.'],
      break:['0---..1.','...*--..'],
      end:  ['0-------','*-------']
    },
    bars: [
      // F6 – Gadd9 – Em7 – Am7. Short offbeat chords leave room for the hook.
      ['six',   '. G4 A4 . C5 - A4 G4', 'L.H.M..H',  18, 5],
      ['nine',  'E4 . G4 A4 - . G4 .',  'L..HM.H.',  31, 7, 'push'],
      ['minor', 'C5 - . A4 C5 D5 . C5', 'L.H.M..H',  24, -5],
      ['minor', 'A4 . C5 . E5 - D5 C5', 'L..MM.H.', -16, 0, 'push'],

      ['six',   '. G4 A4 . C5 - A4 G4', 'L.H.M..H', -22, 5],
      ['nine',  'E4 . G4 A4 - G4 E4 .', 'L..HM.H.',  25, 7, 'push'],
      ['C/E',   'E5 - D5 . C5 . G4 A4', 'L.H.M.H.',  42, [-1,0]],
      ['major', 'C5 - - . . . G4 E4',   'L.....MH',  36, 0, 'break'],

      // Half-time break, then climb back into the refrain.
      ['minor', 'A4 - - - C5 . A4 .',   'L...M...', -28, 0, 'break'],
      ['minor', 'E5 - D5 - C5 . . .',   'L...M..H', -35, -5, 'break'],
      ['six',   'E4 . G4 . A4 C5 - .',  'L.H.M.H.',  18, 5, 'push'],
      ['nine',  'E4 G4 . A4 C5 . D5 .', 'L.M.H.MM',  32, 7],

      ['six',   '. G4 A4 . C5 - A4 G4', 'L.H.M..H',  24, 5],
      ['nine',  'E4 . G4 A4 - . G4 .',  'L..HM.H.',  33, 7, 'push'],
      ['minor', 'E5 - D5 C5 . A4 G4 .', 'L.H.M.MH', -15, 0],
      ['six',   'G4+C5 - - - - - . .',  'L...H...', -34, 0, 'end']
    ]
  },

  Autumn: {
    title: 'Copper Paths', bpm: 88, beats: 4, swing: .29,
    dynamics: [.88, .98, 1.02, .82],
    chords: {
      Am7: 'A3+E4+G4+C4', Am: 'A3+E4+C4',
      C: 'C3+G3+C4+E4', six: 'C3+G3+A3+E4', open: 'C3+G3+C4', 'C/E': 'E3+G3+C4'
    },
    patterns: {
      main: ['0---1-..','..*-.*-.'],
      walk: ['0-1-2-1-','.*-..*-.'],
      hush: ['0-------','...*---.'],
      end:  ['0-------','*-------']
    },
    bars: [
      // Minor refrain. The E major turnaround borrows G# by lifting C four steps.
      ['Am7',  'E5 - . D5 C5 - A4 .',   'M..H.M..', -30, 0],
      ['Am7',  'D5 - C5 . A4 - . C5',   'L..M..H.', -38, -5],
      ['six',  'A4 - G4 E4 . G4 A4 .',  'M..H.M..', -22, 5, 'walk'],
      ['open', 'G4 - E4 - C4 - . .',    'L..M....',  28, [3,4], 'hush'],

      ['Am7',  'E5 - . D5 C5 - A4 .',   'M..H.M..',  32, 0],
      ['C/E',  'G4 . A4 C5 - G4 E4 .',  'L..M..H.',  16, 0, 'walk'],
      ['Am7',  'C5 - A4 . C5 - . A4',   'M..H.M..', -26, 5],
      ['open', 'G4 - E4 D4 E4 - . .',   'L..M.H..', -38, 4],

      ['C',    '. E4 G4 A4 C5 - A4 G4', 'M..H.M..', -28, 5, 'walk'],
      ['C',    'G4 - E4 . G4 A4 C5 .',  'L..M..H.',  22, 7],
      ['Am7',  'E5 - - D5 C5 - A4 .',   'M..H.M..',  36, 0],
      ['Am7',  'C5 - A4 . . . A4 C5',   'L...M..H',  21, -5, 'hush'],

      ['Am7',  'E5 - . D5 C5 - A4 .',   'M..H.M..', -25, 0],
      ['Am',   'A4 - G4 . E4 - D4 .',   'L..M..H.', -36, 5],
      ['open', 'G4 - E4 - . D4 C4 -',   'M..H....', -44, 4, 'hush'],
      ['Am',   'A4+C5 - - - - - - -',   'L.......', -58, 0, 'end']
    ]
  },

  Winter: {
    title: 'Glass Air', bpm: 68, beats: 3,
    dynamics: [.78, .88, .98, .74],
    chords: {
      open: 'C3+G3+C4+E4', minor: 'A3+C4+E4+G4', 'C/E': 'E3+G3+C4+E4',
      sus: 'G3+C4+D4+G4', nine: 'C3+G3+D4+E4'
    },
    patterns: {
      main: ['0-----','.1-23-'],
      drift:['0-----','..3.21'],
      still:['0-----','..*---'],
      end:  ['0-----','*-----']
    },
    bars: [
      // D, B minor, G and A. Let the echo answer the falling bells.
      ['open',  'E5 - - D5 - .',     '....H.', -64, 2],
      ['minor', 'C5 - - - . A4',     'L.....', -53, 2, 'drift'],
      ['nine',  'G4 - - E4 - .',     '...H..',  38, 7],
      ['sus',   'A4 - - - . .',      '......',  56, 2, 'still'],

      ['open',  'E5 - - D5 - .',     '....H.',  35, 2],
      ['minor', 'C5 - A4 - G4 .',    'L.....', -35, 2],
      ['open',  'G4 A4 C5 - - .',    '..H...', -57, 7, 'drift'],
      ['open',  'C5 - - G4 - .',     'M.....', -46, -3, 'still'],

      ['minor', 'A4 C5 E5 - D5 .',   'L...H.', -42, 2],
      ['nine',  'C5 - - A4 G4 .',    '...H..',  28, 7],
      ['C/E',   'E5 - D5 C5 - .',    'L.....',  46, [1,2]],
      ['sus',   'A4 - - - - .',      '......',  54, 2, 'still'],

      ['open',  'E5 - - D5 - .',     '....H.', -42, 2],
      ['nine',  'G4 - - E4 - .',     'M.....', -58, 7, 'drift'],
      ['open',  'C5 - D5 - E5 .',    '...H..', -52, -3, 'still'],
      ['nine',  'G4+C5 - - - - -',   '......', -72, 2, 'end']
    ]
  }
};
