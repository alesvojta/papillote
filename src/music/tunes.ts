/** The tunes as data: chords, melody, tempo and when each instrument joins during a shift. */
import type { RecordId } from '../game/content'

/** The instrument that takes over the tune from the guitar. */
export type Lead = 'clarinet' | 'accordion'
export type Layer = 'bass' | 'guitar' | 'brush' | Lead | 'walk' | 'rim' | 'wood' | 'second' | 'drive' | 'chop'
/** Root as a pitch class 0-11, tones as semitones above it. */
export interface Chord { root: number; tones: number[] }
/** Start and length in beats within the bar. */
export interface Note { at: number; len: number; midi: number }
export interface Tune {
  /** Beats in a bar. */
  beats: number
  lead: Lead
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
const PITCH: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6, 9],
}
const accidental = (s: string) => (s === '#' ? 1 : s === 'b' ? -1 : 0)

function chord(text: string): Chord {
  const [, letter, sign, quality] = /^([A-G])([#b]?)(.*)$/.exec(text)!
  return { root: (PITCH[letter] + accidental(sign) + 12) % 12, tones: QUALITY[quality] }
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
const melody = (beats: number, ...lines: string[]) => lines.join('|').split('|').map(b => bar(b, beats))

export const TUNES: Record<RecordId, Tune> = {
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
}
