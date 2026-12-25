/** The tunes as data: chords, melody, tempo and when each instrument joins during a shift. */
import { RECORDS, type PapilloteRecordId, type RecordId, type SushiRecordId } from '../game/content'

/** The instrument that takes over the tune from the guitar. */
export type Lead = 'clarinet' | 'accordion'
export type Layer = 'bass' | 'guitar' | 'brush' | Lead | 'walk' | 'rim' | 'wood' | 'second' | 'drive' | 'chop'
  | 'belt' | 'sticks' | 'chaser' | 'bell' | 'taiko' | 'octave' | 'riff' | 'fue' | 'kane' | 'shime' | 'pad' | 'koto' | 'beat' | 'hat'
  | 'marimba' | 'chase' | 'third' | 'vibes' | 'answer' | 'snap'
/** Root as a pitch class 0-11, tones as semitones above it. */
export interface Chord { root: number; tones: number[] }
/** Start and length in beats within the bar. */
export interface Note { at: number; len: number; midi: number }
export interface Tune {
  /** Beats in a bar. */
  beats: number
  bpm: [opening: number, closing: number]
  breakBpm: number
  /** Semitones the tune jumps up shortly before closing time. */
  lift: number
  /** One or two chords for each bar. */
  chords: Chord[][]
  melody: Note[][]
  /** Share of the shift after which each instrument plays. */
  layers: Partial<Record<Layer, number>>
  /** Bar whose chord ends the tune. */
  home: number
}
export interface LedTune extends Tune { lead: Lead }
/** The tunes of the sushi bar have arrangements of their own and keep to a scale, one for each eight bars. */
export interface ScaleTune extends Tune { scales: number[][] }

const PITCH: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7], 5: [0, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], mM7: [0, 3, 7, 11], dim: [0, 3, 6, 9], '7sus': [0, 5, 7, 10],
}
const accidental = (s: string) => (s === '#' ? 1 : s === 'b' ? -1 : 0)
const pitch = (text: string) => (PITCH[text[0]] + accidental(text[1]) + 12) % 12

function chord(text: string): Chord {
  const [, root, quality] = /^([A-G][#b]?)(.*)$/.exec(text)!
  return { root: pitch(root), tones: QUALITY[quality] }
}
/** "A4:.5 r:1" is A4 for half a beat, then a rest of one beat. */
function bar(text: string, beats: number): Note[] {
  let at = 0
  const notes: Note[] = []
  for (const part of text.split(' ')) {
    const [, letter, sign, octave, length] = /^(?:r|([A-G])([#b]?)(\d)):([\d.]+)$/.exec(part)!
    const len = Number(length)
    if (letter) notes.push({ at, len, midi: 12 * (Number(octave) + 1) + PITCH[letter] + accidental(sign) })
    at += len
  }
  if (at !== beats) throw new Error(`Bar is ${at} beats long: ${text}`)
  return notes
}
const chords = (text: string) => text.split('|').map(b => b.split(' ').map(chord))
const scale = (text: string) => text.split(' ').map(pitch)
const melody = (beats: number, ...lines: string[]) => lines.join('|').split('|').map(b => bar(b, beats))

export const TUNES: Record<Exclude<RecordId, SushiRecordId | PapilloteRecordId>, LedTune> & Record<SushiRecordId, ScaleTune> & Record<PapilloteRecordId, Tune> = {
  // Mischievous minor polka: speeds up the most and jumps a tone higher before closing.
  tiptoe: {
    beats: 4, lead: 'clarinet', bpm: [100, 178], breakBpm: 72, lift: 2, home: 7,
    chords: chords('Dm|Dm|A7|A7|Gm|Dm|A7|Dm|F|C7|F|A7|Gm|Dm|E7 A7|Dm'),
    melody: melody(4,
      'D5:.5 F5:.5 E5:.5 D5:.5 A4:1 r:1|D5:.5 F5:.5 A5:.5 F5:.5 D5:1 r:1|C#5:.5 E5:.5 G5:.5 E5:.5 C#5:1 A4:1|A4:.5 C#5:.5 E5:.5 G5:.5 E5:1 r:1',
      'Bb5:.5 A5:.5 G5:.5 F5:.5 G5:1 D5:1|A5:.5 G5:.5 F5:.5 E5:.5 F5:1 D5:1|E5:.5 C#5:.5 A4:.5 C#5:.5 E5:.5 G5:.5 C#5:1|D5:1 A4:1 D4:1 r:1',
      'A5:1 F5:.5 A5:.5 C6:1 A5:1|Bb5:.5 G5:.5 E5:1 G5:1 r:1|A5:1 F5:.5 A5:.5 C6:1 A5:1|G5:.5 E5:.5 C#5:1 E5:1 r:1',
      'D5:.5 G5:.5 Bb5:1 A5:.5 G5:.5 D5:1|F5:.5 E5:.5 D5:1 A4:1 r:1|G#4:.5 B4:.5 E5:1 C#5:.5 E5:.5 G5:1|F5:.5 E5:.5 D5:1 r:2',
    ),
    layers: { bass: 0, guitar: 0, wood: 0.12, clarinet: 0.28, brush: 0.45, second: 0.65, drive: 0.82 },
  },
  // Café swing with a walking bass.
  swing: {
    beats: 4, lead: 'clarinet', bpm: [112, 168], breakBpm: 78, lift: 0, home: 7,
    chords: chords('F6|D7|Gm7|C7|F6|D7|Gm7 C7|F6|Bb6|Bdim|F6|D7|G7|G7|Gm7|C7'),
    melody: melody(4,
      'r:.5 A4:.5 C5:.5 D5:.5 C5:1 A4:1|F#4:.5 A4:.5 C5:1 A4:1 r:1|r:.5 Bb4:.5 D5:.5 F5:.5 D5:1 Bb4:1|G4:.5 Bb4:.5 E5:1 C5:1 r:1',
      'r:.5 A4:.5 C5:.5 F5:.5 A5:1 F5:1|F#5:.5 E5:.5 D5:.5 C5:.5 A4:1 r:1|Bb4:.5 D5:.5 G5:1 E5:.5 D5:.5 C5:.5 Bb4:.5|A4:1 C5:.5 F5:1.5 r:1',
      'D5:1.5 F5:.5 G5:1 F5:1|D5:1.5 F5:.5 G#5:1 F5:1|A5:1.5 F5:.5 C5:1 D5:1|C5:.5 A4:.5 F#4:1 A4:1 r:1',
      'B4:.5 D5:.5 F5:1 D5:.5 F5:.5 G5:1|F5:.5 D5:.5 B4:1 D5:1 r:1|Bb4:.5 D5:.5 F5:.5 A5:.5 G5:1 D5:1|E5:.5 D5:.5 C5:.5 Bb4:.5 G4:1 r:1',
    ),
    layers: { bass: 0, guitar: 0, brush: 0.12, clarinet: 0.28, walk: 0.5, second: 0.7, drive: 0.86 },
  },
  // Soft bossa nova: speeds up the least, instruments mark the time.
  bossa: {
    beats: 4, lead: 'clarinet', bpm: [104, 138], breakBpm: 80, lift: 0, home: 14,
    chords: chords('Cmaj7|Cmaj7|Dm7|G7|Em7|A7|Dm7|G7|Fmaj7|Fm6|Em7|A7|Dm7|G7|C6|G7'),
    melody: melody(4,
      'G4:.5 B4:.5 E5:2 D5:1|C5:.5 B4:.5 G4:2 r:1|A4:.5 C5:.5 F5:2 E5:1|D5:.5 B4:.5 G4:2 r:1',
      'B4:.5 D5:.5 G5:2 E5:1|E5:.5 C#5:.5 A4:2 r:1|A4:.5 D5:.5 F5:1.5 E5:.5 D5:1|B4:3 r:1',
      'A5:1.5 G5:.5 E5:2|G#5:1.5 F5:.5 D5:2|G5:1.5 E5:.5 B4:2|C#5:.5 E5:.5 G5:1 E5:1 r:1',
      'F5:1.5 E5:.5 D5:1 A4:1|B4:.5 D5:.5 F5:1 D5:1 r:1|E5:3 r:1|r:4',
    ),
    layers: { bass: 0, guitar: 0, brush: 0.12, clarinet: 0.24, rim: 0.45, second: 0.66, drive: 0.82 },
  },
  // Musette waltz for the bistro: an accordion whirling faster and faster, half a tone higher before closing.
  valse: {
    beats: 3, lead: 'accordion', bpm: [138, 204], breakBpm: 100, lift: 1, home: 30,
    chords: chords('Gm|Gm|D7|D7|D7|D7|Gm|Gm|Cm|Cm|Gm|Gm|A7|A7|D7|D7|Bb|Bb|F7|F7|F7|F7|Bb|D7|Cm|Cm|Gm|Gm|A7|D7|Gm|Gm'),
    melody: melody(3,
      'D5:.5 C#5:.5 D5:.5 G5:.5 Bb5:1|A5:.5 G5:.5 D5:1 r:1|C5:.5 B4:.5 C5:.5 F#5:.5 A5:1|G5:.5 F#5:.5 C5:1 r:1',
      'A4:.5 D5:.5 F#5:.5 A5:.5 C6:1|Bb5:.5 A5:.5 F#5:1 D5:1|G5:.5 F#5:.5 G5:.5 A5:.5 Bb5:1|G5:2 r:1',
      'Eb5:.5 D5:.5 Eb5:.5 G5:.5 C6:1|Bb5:.5 A5:.5 G5:1 Eb5:1|D5:.5 C#5:.5 D5:.5 G5:.5 Bb5:1|A5:.5 G5:.5 D5:1 Bb4:1',
      'C#5:.5 E5:.5 G5:.5 E5:.5 C#5:1|A4:.5 C#5:.5 E5:1 G5:1|F#5:.5 G5:.5 F#5:.5 E5:.5 D5:1|C5:.5 A4:.5 F#4:1 r:1',
      'F5:1.5 G5:.5 F5:1|D5:1 Bb5:2|A5:1.5 Bb5:.5 A5:1|F5:1 Eb5:2',
      'Eb5:1.5 F5:.5 Eb5:1|C5:1 A5:2|Bb5:.5 A5:.5 Bb5:.5 C6:.5 D6:1|C6:.5 A5:.5 F#5:1 D5:1',
      'Eb5:.5 G5:.5 C6:1.5 Bb5:.5|A5:.5 G5:.5 Eb5:1 C5:1|D5:.5 G5:.5 Bb5:1.5 A5:.5|G5:.5 F#5:.5 G5:1 D5:1',
      'E5:.5 G5:.5 C#6:1 A5:1|C6:.5 A5:.5 F#5:.5 D5:.5 C5:1|Bb4:.5 D5:.5 G5:2|r:1.5 A4:.5 Bb4:.5 C5:.5',
    ),
    layers: { bass: 0, guitar: 0, brush: 0.12, accordion: 0.2, walk: 0.45, second: 0.62, drive: 0.82 },
  },
  // Manouche jazz in a minor key, driven by chopped guitars.
  manouche: {
    beats: 4, lead: 'clarinet', bpm: [120, 188], breakBpm: 84, lift: 0, home: 14,
    chords: chords('Am6|Am6|Dm6|Dm6|E7|E7|Am6|E7|Dm6|Dm6|Am6|Am6|B7|E7|Am6|E7'),
    melody: melody(4,
      'A4:.5 C5:.5 E5:.5 A5:.5 F#5:1 E5:1|r:.5 C5:.5 E5:.5 C5:.5 A4:1 r:1|D5:.5 F5:.5 A5:.5 B5:.5 A5:1 F5:1|r:.5 D5:.5 F5:.5 D5:.5 B4:1 r:1',
      'E5:.5 G#5:.5 B5:.5 D6:.5 B5:1 G#5:1|r:.5 F5:.5 E5:.5 D5:.5 B4:1 G#4:1|A4:.5 B4:.5 C5:.5 D#5:.5 E5:1.5 r:.5|r:.5 E5:.5 D5:.5 B4:.5 G#4:1 r:1',
      'A5:1.5 F5:.5 D5:1 F5:1|B5:.5 A5:.5 F5:1 D5:1 r:1|E5:1.5 C5:.5 A4:1 C5:1|F#5:.5 E5:.5 C5:1 A4:1 r:1',
      'B4:.5 D#5:.5 F#5:.5 A5:.5 F#5:1 D#5:1|E5:.5 G#5:.5 B5:1 D5:1 r:1|C5:.5 B4:.5 A4:.5 E5:.5 C5:1 A4:1|r:.5 E5:.5 G#5:.5 B5:.5 E5:1 r:1',
    ),
    layers: { bass: 0, guitar: 0, chop: 0.12, clarinet: 0.2, brush: 0.3, walk: 0.45, second: 0.65, drive: 0.82 },
  },
  // Evening tango over a habanera bass; speeds up little.
  tango: {
    beats: 4, lead: 'accordion', bpm: [104, 140], breakBpm: 76, lift: 0, home: 14,
    chords: chords('Cm|Cm|G7|G7|G7|G7|Cm|C7|Fm|Fm|Cm|Cm|D7|G7|Cm|G7'),
    melody: melody(4,
      'G4:.5 C5:.5 Eb5:.5 D5:.5 C5:1.5 G4:.5|Ab4:.5 G4:.5 Eb5:2 r:1|G4:.5 B4:.5 D5:.5 F5:.5 D5:1.5 B4:.5|C5:.5 B4:.5 F5:2 r:1',
      'F5:1.5 Eb5:.5 D5:1 B4:1|G5:.5 F5:.5 D5:1 B4:1 G4:1|C5:1.5 D5:.5 Eb5:1 G5:1|Bb5:1.5 G5:.5 E5:1 r:1',
      'Ab5:1.5 G5:.5 F5:1 C5:1|F5:.5 G5:.5 Ab5:2 r:1|G5:1.5 F5:.5 Eb5:1 C5:1|Eb5:.5 F5:.5 G5:2 r:1',
      'F#5:1.5 A5:.5 C6:1 A5:1|B5:.5 A5:.5 G5:1 F5:1 D5:1|C5:3 r:1|r:2 D5:.5 F5:.5 D5:.5 B4:.5',
    ),
    layers: { bass: 0, guitar: 0, accordion: 0.2, wood: 0.3, brush: 0.6, second: 0.65, drive: 0.82 },
  },
  // The records of the sushi bar. None of their scales contains E, the pitch of a precise cut (659 Hz), not even after the lift.
  // Koto and shamisen in a canon. The chaser is a bar behind, in the second section only half a bar.
  // Miyako-bushi on D (D Eb G A Bb); the same strings centred on G are hirajoshi. The song in the middle tunes a fourth higher.
  sticks: {
    beats: 4, bpm: [112, 172], breakBpm: 74, lift: 0, home: 0,
    scales: ['D Eb G A Bb', 'G A Bb D Eb', 'G Ab C D Eb', 'D Eb G A Bb'].map(scale),
    chords: chords(['D5|D5|D5|D5|D5|D5|Gm|D5', 'Gm|Gm|Gm|D5|D5|Gm|Gm|Gm', 'C5|G5|Cm|G5|Cm|Ab|Cm|G5', 'D5|D5|D5|D5|Gm|Gm|Gm|D5'].join('|')),
    melody: melody(4,
      'D5:.5 Eb5:.5 D5:.5 Bb4:.5 A4:1 r:1|A4:.5 Bb4:.5 A4:.5 G4:.5 D5:1 r:1|D5:.5 G5:.5 A5:.5 Bb5:.5 A5:1 r:1|A5:.5 Bb5:.5 A5:.5 G5:.5 D5:1 r:1',
      'D5:.5 Eb5:.5 D5:.5 Bb4:.5 A4:1 r:1|A4:.5 Bb4:.5 D5:.5 Eb5:.5 D5:1 r:1|D5:.5 Eb5:.5 G5:.5 Bb5:.5 G5:1 Eb5:1|D5:2 r:2',
      'G4:.5 A4:.5 Bb4:.5 D5:.5 D5:1 Bb4:.5 A4:.5|G4:.5 A4:.5 Bb4:.5 D5:.5 Eb5:1 D5:1|G5:.5 Eb5:.5 D5:.5 Bb4:.5 Bb4:1 G4:1|D5:.5 Eb5:.5 D5:.5 Bb4:.5 A4:1 D5:1',
      'D5:.5 G5:.5 A5:.5 Bb5:.5 A5:1 D5:1|D5:.5 Eb5:.5 G5:.5 A5:.5 Bb5:1 G5:1|G5:.5 Eb5:.5 D5:.5 Bb4:.5 G4:.5 Bb4:.5 D5:1|G4:2 r:2',
      'C5:3 D5:.5 Eb5:.5|D5:2 C5:.5 D5:.5 Ab4:1|G4:3 Ab4:.5 C5:.5|D5:3 r:1',
      'Eb5:2 G5:2|Ab5:1 G5:1 Eb5:1 D5:1|C5:1.5 D5:.5 Eb5:1 Ab4:1|G4:3 r:1',
      'D5:.5 Eb5:.5 D5:.5 Bb4:.5 A4:1 r:1|A4:.5 Bb4:.5 A4:.5 G4:.5 D5:1 r:1|D5:.5 G5:.5 A5:.5 Bb5:.5 A5:1 r:1|A5:.5 Bb5:.5 A5:.5 G5:.5 D5:1 r:1',
      'D5:.5 G5:.5 A5:.5 Bb5:.5 D6:1 r:1|Bb5:.5 G5:.5 D5:.5 Eb5:.5 D5:1 r:1|G5:.5 Eb5:.5 D5:.5 Bb4:.5 Bb4:1 A4:1|D5:2 r:2',
    ),
    layers: { belt: 0, sticks: 0, chaser: 0.07, bass: 0, bell: 0.32, taiko: 0.44, octave: 0.62, drive: 0.82 },
  },
  // Summer festival: a high flute, drums and a hand gong in the lilting "haneru" rhythm. Min'yo scale on C (C Eb F G Bb).
  festival: {
    beats: 4, bpm: [106, 158], breakBpm: 72, lift: 2, home: 0,
    scales: Array(4).fill(scale('C Eb F G Bb')),
    chords: chords(['C5|F5|C5|Bb5|C5|F5|Eb|C5', 'Cm|Eb|Bb5|F5|Cm|Bb5|Eb|C5', 'C5|F5|Cm|F5|Gm|Eb|Bb5|C5', 'Ab5|Eb|Bb5|F5|Cm|Bb5|Eb|C5'].join('|')),
    melody: melody(4,
      'C6:.5 C6:.5 Bb5:.5 G5:.5 C6:1 Eb6:1|F6:.5 Eb6:.5 C6:.5 Bb5:.5 C6:1 r:1|G5:.5 Bb5:.5 C6:.5 Eb6:.5 C6:.5 Bb5:.5 G5:1|F5:.5 G5:.5 Bb5:.5 G5:.5 F5:1 r:1',
      'C6:.5 C6:.5 Bb5:.5 G5:.5 C6:1 Eb6:1|F6:.5 G6:.5 F6:.5 Eb6:.5 C6:1 r:1|Eb6:.5 C6:.5 Bb5:.5 C6:.5 G5:1 Bb5:1|C6:2 r:2',
      'G6:1.5 F6:.5 Eb6:.5 F6:.5 C6:1|Eb6:.5 C6:.5 Bb5:.5 C6:.5 G5:1 r:1|Bb5:.5 C6:.5 Eb6:.5 C6:.5 F6:1 Eb6:1|C6:.5 Eb6:.5 F6:.5 Eb6:.5 C6:1 r:1',
      'G6:1.5 F6:.5 Eb6:.5 F6:.5 G6:1|Bb6:.5 G6:.5 F6:.5 Eb6:.5 F6:1 r:1|Eb6:.5 F6:.5 Eb6:.5 C6:.5 Bb5:.5 C6:.5 G5:1|C6:3 r:1',
      'C6:.5 Eb6:.5 C6:1 r:2|C6:.5 Eb6:.5 F6:1 r:2|G6:.5 F6:.5 Eb6:1 r:2|F6:.5 Eb6:.5 C6:1 r:2',
      'Bb5:.5 C6:.5 Bb5:1 r:2|Bb5:.5 C6:.5 Eb6:1 r:2|F6:.5 F6:.5 Eb6:.5 C6:.5 Bb5:1 G5:1|C6:1 r:3',
      'Eb6:3 F6:.5 Eb6:.5|Bb5:1 C6:1 Eb6:2|F6:3 G6:.5 F6:.5|F6:.5 Eb6:.5 C6:1 C6:1 r:1',
      'G6:2 Eb6:1 F6:1|Bb5:.5 C6:.5 Eb6:1 F6:1 r:1|G5:.5 Bb5:.5 C6:.5 Eb6:.5 Bb5:1 G5:1|C6:2 r:2',
    ),
    layers: { taiko: 0, riff: 0, fue: 0, kane: 0.14, bass: 0, shime: 0.42, second: 0.6, drive: 0.82 },
  },
  // City pop with a koto: the "royal road" IV-V-iii-vi of Japanese pop, a yo pentatonic tune on F (F Ab Bb C Eb)
  // and a breakdown in miyako-bushi on C (C Db F G Ab).
  train: {
    beats: 4, bpm: [92, 122], breakBpm: 74, lift: 2, home: 3,
    scales: ['F Ab Bb C Eb', 'F Ab Bb C Eb', 'F Ab Bb C Eb', 'C Db F G Ab'].map(scale),
    chords: chords(['Dbmaj7|Eb7|Cm7|Fm7|Dbmaj7|Eb7|Fm7|Fm7', 'Dbmaj7|Eb7|Cm7|Fm7|Bbm7|Cm7|Dbmaj7|Eb7', 'Dbmaj7|Eb7|Cm7|Fm7|Dbmaj7|Eb7|Fm7|Ab', 'Fm7|Fm7|Dbmaj7|Dbmaj7|Bbm7|Bbm7|C7sus|C7sus'].join('|')),
    melody: melody(4,
      'r:.5 C5:.5 Eb5:.5 F5:1 Ab5:.5 F5:.5 Eb5:.5|Eb5:.75 C5:.25 Bb4:1 r:.5 Bb4:.5 C5:.5 Eb5:.5|C5:.5 Eb5:.5 C5:.5 Bb4:1 Ab4:.5 Bb4:.5 C5:.5|C5:.75 Bb4:.25 Ab4:1 F4:1 r:1',
      'r:.5 C5:.5 Eb5:.5 F5:1 Ab5:.5 Bb5:.5 Ab5:.5|Bb5:.75 Ab5:.25 F5:.5 Eb5:1 r:.5 Eb5:.5 F5:.5|Ab5:.5 F5:.5 Eb5:.5 C5:1 Bb4:.5 Ab4:.5 Bb4:.5|C5:.5 Ab4:.5 F4:1 r:2',
      'F5:.5 F5:.25 Ab5:.75 F5:.5 C5:1 Eb5:1|Eb5:.75 F5:.25 Eb5:.5 Bb4:1.5 r:1|Eb5:.5 Eb5:.25 F5:.75 Eb5:.5 Bb4:1 C5:1|Ab4:.75 Bb4:.25 C5:.5 Ab4:1.5 r:1',
      'Bb4:.5 C5:.5 F5:1 Ab5:1 F5:.5 Eb5:.5|Eb5:.5 C5:.5 Bb4:1 Bb5:1 Eb5:.5 C5:.5|Ab5:.5 F5:.5 Eb5:.5 F5:1.5 C6:1|Bb5:1.5 C6:.5 Eb6:1 r:1',
      'C6:1.5 Bb5:.5 Ab5:1 F5:1|Bb5:1.5 Ab5:.5 Bb5:1 Eb5:1|Eb6:1.5 C6:.5 Bb5:1 C6:1|Ab5:3 r:.5 F5:.5',
      'C6:1.5 Bb5:.5 Ab5:1 C6:1|Eb6:1.5 F6:.5 Eb6:1 Bb5:1|C6:1 Ab5:.5 Bb5:.5 Ab5:1 F5:1|C6:2 r:2',
      'C5:.5 Db5:.25 C5:.75 Ab4:.5 F4:1 r:1|F4:.5 G4:.5 Ab4:.5 C5:1.5 r:1|Db5:.5 F5:.25 Db5:.75 C5:.5 Ab4:1 r:1|Ab4:.5 C5:.5 Db5:.5 F5:1.5 r:1',
      'F5:.5 G5:.25 F5:.75 Db5:.5 Db5:1 C5:1|Db5:.5 F5:.5 G5:.5 Ab5:1.5 r:1|G5:.5 Ab5:.25 G5:.75 F5:.5 C5:1 Db5:1|C5:2 r:2',
    ),
    layers: { bass: 0, pad: 0, koto: 0, beat: 0.12, chop: 0.28, hat: 0.42, second: 0.6, drive: 0.82 },
  },
  // The records of Papillote, with arrangements of their own.
  // A round in 6/8 (a beat is an eighth). Three sections of four phrases; all phrases of a section share one ground
  // of four bars, so each phrase fits over the one before it and the voices can chase each other.
  round: {
    beats: 6, bpm: [252, 366], breakBpm: 192, lift: 2, home: 0,
    chords: chords(['Em|C|Am|B7', 'Em|C|Am|B7', 'Em|C|Am|B7', 'Em|C|Am|B7', 'G|Em|C|D', 'G|Em|C|D', 'G|Em|C|D', 'G|Em|C|D', 'Em|C|Am|B7', 'Em|C|Am|B7', 'Em|C|Am|B7', 'Em|C|Am|B7'].join('|')),
    melody: melody(6,
      'B4:2 E5:1 G5:2 E5:1|G5:1 F#5:1 E5:1 C5:3|A4:2 C5:1 E5:2 C5:1|D#5:1 E5:1 F#5:1 B4:3',
      'G5:3 B5:3|E5:1 F#5:1 G5:1 E5:3|C6:3 A5:3|B5:1 A5:1 F#5:1 D#5:3',
      'E5:1 F#5:1 G5:1 B5:1 G5:1 E5:1|C5:1 E5:1 G5:1 E5:3|A4:1 B4:1 C5:1 E5:1 C5:1 A4:1|B4:1 D#5:1 F#5:1 A5:3',
      'B5:2 G5:2 E5:2|C6:3 G5:3|A5:2 E5:2 C5:2|F#5:3 r:3',
      'B5:5 A5:1|G5:3 E5:3|E5:2 G5:1 C6:3|A5:3 r:3',
      'D5:1 G5:1 B5:1 D6:3|B5:1 A5:1 G5:1 E5:3|G5:1 E5:1 C5:1 E5:3|F#5:1 A5:1 F#5:1 D5:3',
      'B4:2 D5:1 G5:2 D5:1|E5:2 G5:1 B5:2 G5:1|C5:2 E5:1 G5:2 E5:1|A5:1 G5:1 F#5:1 D5:3',
      'D6:3 B5:3|G5:1 A5:1 B5:1 E5:3|C6:3 G5:3|F#5:2 E5:1 D5:3',
      'B4:2 E5:1 G5:2 E5:1|G5:1 F#5:1 E5:1 C5:3|A4:2 C5:1 E5:2 C5:1|D#5:1 E5:1 F#5:1 B4:3',
      'B5:2 G5:1 E5:2 G5:1|E5:1 D5:1 C5:1 G5:3|E5:2 A5:1 C6:2 A5:1|F#5:1 G5:1 A5:1 D#5:3',
      'E5:3 B4:3|C5:1 E5:1 G5:1 C6:3|A5:1 G5:1 E5:1 C5:3|D#5:1 F#5:1 B5:1 A5:3',
      'G5:2 F#5:1 E5:2 B4:1|C5:2 D5:1 E5:3|C5:1 B4:1 A4:1 E5:3|D#5:2 F#5:1 B4:3',
    ),
    layers: { bass: 0, guitar: 0, marimba: 0.1, chase: 0.22, brush: 0.36, walk: 0.5, third: 0.64, drive: 0.82 },
  },
  // Night-time spy groove: straight eighths, finger snaps and a low clarinet over a descending inner line.
  secret: {
    beats: 4, bpm: [108, 160], breakBpm: 74, lift: 1, home: 30,
    chords: chords(['Bm|BmM7|Bm7|Bm6|Em6|Em6|F#7|Bm', 'Bm|BmM7|Bm7|Bm6|G7|F#7|Bm|Bm', 'Em7|A7|D6|D6|C#7|C#7|F#7|F#7', 'Bm|BmM7|Bm7|Bm6|Em6|F#7|Bm|F#7'].join('|')),
    melody: melody(4,
      'r:1 F#4:.5 B4:.5 D5:1 C#5:.5 B4:.5|A#4:1.5 B4:.5 F#4:1 r:1|r:1 F#4:.5 A4:.5 D5:1 C#5:.5 A4:.5|G#4:1.5 A4:.5 F#4:1 r:1',
      'r:.5 G4:.5 B4:.5 C#5:.5 E5:1.5 D5:.5|C#5:.5 B4:.5 G4:1 E4:1 r:1|F#4:.5 G4:.5 A#4:.5 C#5:.5 E5:1 C#5:1|B4:1.5 r:2.5',
      'r:1 F#4:.5 B4:.5 D5:1 C#5:.5 B4:.5|A#4:1.5 B4:.5 F#4:1 r:1|r:1 B4:.5 D5:.5 F#5:1 E5:.5 D5:.5|G#4:1 B4:.5 D5:.5 F#5:1 r:1',
      'F5:1.5 D5:.5 B4:1 G4:1|E5:1.5 C#5:.5 A#4:1 F#4:1|B4:.5 r:.5 D5:.5 r:.5 F#5:1 r:1|F#5:.5 F5:.5 E5:.5 D5:.5 B4:1 r:1',
      'G5:1.5 F#5:.5 E5:1 B4:1|C#5:.5 E5:.5 G5:1 E5:1 r:1|F#5:1.5 E5:.5 D5:1 A4:1|B4:.5 D5:.5 F#5:1 D5:1 r:1',
      'F5:1.5 F#5:.5 G#5:1 F5:1|B4:.5 C#5:.5 F5:1 C#5:1 r:1|E5:.5 C#5:.5 A#4:.5 C#5:.5 E5:1 F#5:1|F#5:.5 G5:.5 F#5:.5 E5:.5 C#5:1 A#4:1',
      'r:1 F#4:.5 B4:.5 D5:1 C#5:.5 B4:.5|A#4:1.5 B4:.5 F#4:1 r:1|r:1 F#4:.5 A4:.5 D5:1 F#5:1|G#5:1 F#5:.5 D5:.5 B4:1 r:1',
      'E5:.5 G5:.5 E5:.5 C#5:.5 B4:1 G4:1|A#4:.5 C#5:.5 E5:1 C#5:.5 A#4:.5 F#4:1|B4:1 D5:.5 F#4:.5 B4:1 r:1|r:2 F#4:.5 G4:.5 A#4:.5 C#5:.5',
    ),
    layers: { bass: 0, guitar: 0, snap: 0.1, clarinet: 0.2, walk: 0.42, brush: 0.55, second: 0.68, drive: 0.82 },
  },
  // Cool jazz in five (three and two), speeds up the least.
  lanterns: {
    beats: 5, bpm: [124, 158], breakBpm: 88, lift: 0, home: 30,
    chords: chords(['Dmaj7|Gm6|Dmaj7|Gm6|F#m7|B7|Em7|A7', 'Dmaj7|Gm6|Dmaj7|Gm6|Bm7|E7|Em7|A7', 'Bm7|F#7|Bm7|E7|Gmaj7|F#m7|Em7|A7', 'Dmaj7|Gm6|Dmaj7|Gm6|Em7|A7|D6|A7'].join('|')),
    melody: melody(5,
      'F#5:1.5 E5:.5 C#5:1 A4:2|Bb4:1.5 D5:.5 E5:1 G5:2|F#5:1.5 A5:.5 C#5:1 F#5:2|E5:1.5 D5:.5 Bb4:1 G4:1 r:1',
      'A4:.5 C#5:.5 E5:1 G#5:1 E5:2|D#5:1.5 F#5:.5 A5:1 F#5:1 r:1|G5:1.5 F#5:.5 E5:1 B4:2|C#5:1 E5:1 G5:1 r:2',
      'F#5:1.5 E5:.5 C#5:1 A4:2|Bb4:1.5 D5:.5 E5:1 G5:2|A5:1.5 B5:.5 A5:1 F#5:2|G5:1.5 E5:.5 D5:1 Bb4:1 r:1',
      'B4:.5 D5:.5 F#5:1 A5:1 F#5:2|G#5:1.5 F#5:.5 E5:1 D5:1 r:1|G4:1 B4:1 D5:1 E5:2|C#5:3 r:2',
      'r:.5 F#5:.5 B5:1 A5:1 F#5:2|E5:1.5 C#5:.5 A#4:1 F#4:2|r:.5 B4:.5 D5:1 F#5:1 A5:2|G#5:1.5 E5:.5 B4:1 D5:2',
      'B5:1.5 A5:.5 F#5:1 D5:2|A5:1.5 G#5:.5 E5:1 C#5:2|G5:1.5 F#5:.5 D5:1 B4:2|C#5:.5 E5:.5 G5:1 B5:1 A5:2',
      'F#5:1.5 E5:.5 C#5:1 A4:2|Bb4:1.5 D5:.5 E5:1 G5:2|F#5:1.5 A5:.5 C#6:1 A5:2|G5:1.5 E5:.5 D5:1 Bb4:1 r:1',
      'B4:.5 D5:.5 G5:1 F#5:1 E5:2|C#5:1.5 E5:.5 G5:1 C#5:2|D5:4 r:1|r:3 A4:1 C#5:1',
    ),
    layers: { bass: 0, guitar: 0, vibes: 0.1, brush: 0.24, answer: 0.4, walk: 0.55, second: 0.68, drive: 0.82 },
  },
}
/** Whether the record comes from the sushi bar. */
export const isScaleTune = (id: RecordId): id is SushiRecordId => 'scales' in TUNES[id]
export const isPapilloteTune = (id: RecordId): id is PapilloteRecordId => RECORDS[id].venue === 'papillote'
