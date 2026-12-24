/** Arrangements for the records of the sushi bar: Japanese instruments that swap roles every other time around, and a closing of each tune's own. */
import type { SushiRecordId } from '../game/content'
import type { Moment } from './arranger'
import type { Band, PipeOptions, SilkOptions } from './band'
import { above, mix, voicing } from './harmony'
import { TUNES } from './tunes'

type Voice = 'koto' | 'shamisen' | 'shakuhachi' | 'fue'
type Ornaments = SilkOptions & PipeOptions
const LOUD: Record<Voice, number> = { koto: 0.3, shamisen: 0.23, shakuhachi: 0.13, fue: 0.098 }
/** Strings keep ringing under the next notes of a koto; the shamisen is dry. */
const ring = (who: Voice, len: number) => (who === 'koto' ? Math.max(0.45, len * 1.5) : who === 'shamisen' ? Math.max(0.16, len) : len)
/** A melody note on any instrument; `part` is a share of its usual loudness. */
const sing = (band: Band, who: Voice, midi: number, t: number, len: number, part = 1, options?: Ornaments) => band[who](midi, t, ring(who, len), LOUD[who] * part, options)

/** One tone struck faster and faster, the signature of Japanese drums and koto alike. */
function quicken(play: (t: number, share: number) => void, t: number, span: number, hits = 9, ratio = 0.78) {
  for (let i = 0; i < hits; i++) play(t + (span * (1 - ratio ** i)) / (1 - ratio ** hits), mix(1, 0.55, i / hits))
}

/** What all three arrangements share: where the tune is and who can play what within this beat. */
function stand(band: Band, m: Moment, id: SushiRecordId) {
  const { key, layers, length } = m, tune = TUNES[id], bars = tune.chords.length
  const count = Math.floor(m.beat / tune.beats), n = count % bars, b = m.beat % tune.beats, section = Math.floor(n / 8)
  const c = tune.chords[n][0], next = tune.chords[(n + 1) % bars][0], scale = tune.scales[section], calm = m.mood === 'break'
  const swing = id === 'festival' ? mix(0.66, 0.62, calm ? 0 : m.progress) : 0.5
  /** Audio time of a position within this beat; off-beats of the festival are swung. */
  const at = (x: number) => m.time + length * (x % 1 === 0.5 ? Math.floor(x) + swing : x)
  /** Evens out the loudness: the break sits well below the shift, the thin opening would sit too low. */
  const level = {
    sticks: calm ? 1.17 : layers.has('chaser') ? 1.04 : 1.25,
    festival: calm ? 1.28 : layers.has('kane') ? 1.24 : 1.36,
    train: calm ? 1.19 : 1.1,
  }[id]
  const deep = calm ? level : id === 'train' ? 0.8 : id === 'festival' && layers.has('drive') ? 0.72 : 0.86
  const human = () => Math.random() * 0.007
  const touch = () => (0.9 + Math.random() * 0.2) * level

  const bass = (midi: number, x: number, len: number, v: number) => band.pluck('bass', midi + key, at(x) + human(), len * length, v * (0.9 + Math.random() * 0.2) * deep)
  const koto = (midi: number, x: number, len: number, v: number) => band.koto(midi + key, at(x) + human(), len * length, v * touch(), { pan: 0.05 })
  const shamisen = (midi: number, x: number, len: number, v: number) => band.shamisen(midi + key, at(x) + human(), len * length, v * touch())
  const root = above(c.root, 33), nextRoot = above(next.root, 33), fifth = root + 7 > 45 ? root - 5 : root + 7, mid = above(c.root, 48)

  /** Next note of the scale above, for grace notes and presses. */
  const upper = (midi: number) => {
    do midi++; while (!scale.includes(midi % 12))
    return midi
  }
  /** The tune `lag` beats behind, but not from before bar `first`: notes that begin within this beat. */
  const line = (who: Voice, { lag = 0, first = 0, down = 0, part = 1, pan = undefined as number | undefined } = {}) => {
    const place = n * tune.beats + b - lag, beat = place % tune.beats
    if (place < first * tune.beats) return
    for (const note of tune.melody[Math.floor(place / tune.beats)]) {
      if (Math.floor(note.at) !== beat) continue
      const x = note.at - beat, t = at(x) + human(), len = (at(x + note.len) - at(x)) * 0.95, options: Ornaments = pan === undefined ? {} : { pan }
      const ornament = note.len >= 1 && note.at % 2 === 0
      if (ornament && who === 'fue') options.grace = upper(note.midi) - down + key
      if (ornament && who === 'shamisen' && note.len === 1) options.from = -1
      if (note.len >= 1.5 && who === 'koto') options.push = Math.min(2, upper(note.midi) - note.midi)
      sing(band, who, note.midi - down + key, t, len, part * touch(), options)
    }
  }
  /** A pick run over all strings of the koto, from the highest. */
  const glissando = (span: number, from: number, to: number, volume: number) => {
    const strings: number[] = []
    for (let midi = from; midi >= to; midi--) if (scale.some(x => (x + key) % 12 === midi % 12)) strings.push(midi)
    strings.forEach((midi, i) => band.koto(midi, at(0) + span * length * (i / strings.length) ** 0.85, 0.5, volume * mix(0.7, 1, i / strings.length)))
  }
  return {
    band, key, layers, length, tune, n, b, section, c, calm, at, level, human, touch, bass, koto, shamisen, root, fifth, nextRoot, mid, line, glissando,
    /** Every other time around the instruments swap, so that the tune does not wear out. */
    swapped: Math.floor(count / bars) % 2 === 1,
  }
}
type Stand = ReturnType<typeof stand>

function sticks({ band, key, layers, length, tune, n, b, section, calm, at, swapped, bass, koto, shamisen, root, fifth, nextRoot, mid, line, glissando }: Stand) {
  const song = section === 2, belt = [b % 2 ? mid + 12 : mid, mid + 7]
  if (calm) {
    if (b === 0) { bass(root, 0, 3.6, 0.26); if (n % 8 === 0) band.chime(at(0), 0.02) }
    koto(belt[0], 0, 2.6, 0.12)
    if (b % 2) koto(belt[1], 0.5, 2, 0.08)
    // The koto thinks aloud, the bamboo flute answers with every other phrase and keeps its song.
    if (song) line('shakuhachi', { part: 0.62 })
    else if (n % 8 < 4) line('koto', { part: 0.62 })
    else if (section !== 1) line('shakuhachi', { part: 0.5 })
    if (n % 8 === 7 && b === 2) glissando(1.8, 82, 57, 0.06)
    return
  }
  // The belt: open fifths that never stop going around.
  for (const [i, midi] of belt.entries()) koto(midi, i / 2, song ? 1.6 : 0.7, (song ? 0.13 : 0.085) * (i ? 0.75 : 1))
  if (layers.has('bass')) {
    if (b === 0) bass(root, 0, layers.has('taiko') ? 1.3 : 2.4, layers.has('taiko') ? 0.34 : 0.4)
    if (b === 2) bass(fifth, 0, 1, 0.32)
    if (b === 3 && nextRoot !== root) bass(nextRoot + (nextRoot > root ? -2 : 2), 0.5, 0.45, 0.22)
  }
  // Two sticks click where the tune takes a breath.
  if (layers.has('sticks') && !song && b === 3) { band.clack(at(0), 0.07); if (n % 4 === 3) band.clack(at(0.5), 0.05) }
  if (layers.has('bell') && b === 0 && n % 4 === 0) band.chime(at(0), 0.028)
  if (layers.has('taiko')) {
    if (b === 0) band.taiko(at(0), song ? 0.17 : 0.21)
    if (b === 2 && !song) band.taiko(at(n % 2 ? 0 : 0.5), 0.17)
    if (b % 2 && !song) band.shime(at(0), 0.07)
  }
  if (layers.has('drive')) { band.shime(at(0), 0.055); band.shime(at(0.5), 0.045); if (b === 3) band.taiko(at(0.5), 0.2) }
  if (song) {
    line('shakuhachi')
    if (layers.has('chaser') && n >= 20 && b === 3) shamisen(mid + 12, 0, 0.3, 0.12)
  } else {
    const [first, chaser] = swapped ? (['shamisen', 'koto'] as const) : (['koto', 'shamisen'] as const), drop = (who: Voice) => (who === 'shamisen' ? 12 : 0)
    if (n % 8 < 7) {
      line(first, { down: drop(first), part: first === 'shamisen' ? 0.95 : 1 })
      if (layers.has('octave')) line(first, { down: drop(first) + 12, part: 0.36 })
    } else if (b === 0) {
      // The last note of a section is struck faster and faster instead of being held.
      const midi = tune.melody[n][0].midi - drop(first) + key
      quicken((t, v) => sing(band, first, midi, t, 0.3, v * 0.85), at(0), length * 2.7)
    }
    if (layers.has('chaser')) line(chaser, { lag: section === 1 ? 2 : 4, first: section * 8, down: drop(chaser), part: 0.8 })
  }
  if ((n === 15 || n === 23) && b === 2) glissando(1.9, 87, 55, 0.11)
}

function festival({ band, layers, length, n, b, section, c, calm, at, swapped, bass, koto, shamisen, root, fifth, nextRoot, mid, line }: Stand) {
  if (calm) {
    // The festival heard from afar, after midnight.
    koto([mid, mid + 7, mid + 12, mid + 7][b], 0, 2.8, 0.14)
    if (b === 0) bass(root, 0, 3, 0.24)
    if (n % 2 === 1 && b === 2) band.taiko(at(0), 0.1)
    if (n % 4 === 3 && b === 2) band.taiko(at(0.5), 0.07)
    if (n % 8 === 0 && b === 0) band.chime(at(0), 0.02)
    if (section === 2) { line('shakuhachi', { down: 12, part: 0.55 }); line('koto', { lag: 2, first: 16, down: 12, part: 0.5 }) }
    else if (section !== 1) line('shakuhachi', { down: 12, part: 0.58 })
    else line('koto', { down: 12, part: 0.6 })
    return
  }
  const plain = swapped && section === 0, drive = layers.has('drive'), roll = n === 23, loud = drive ? 0.8 : 0.76
  if (!roll || b === 0) {
    // Don, doko don, ka.
    for (const [x, v] of n % 2 ? [[0, 0.25], [0.5, 0.16], [1, 0.22], [2, 0.24], [2.5, 0.18]] : [[0, 0.25], [1, 0.18], [1.5, 0.16], [2, 0.24]]) if (Math.floor(x) === b) band.taiko(at(x - b), v * loud)
    if (b === 3) band.clack(at(0), 0.06)
  } else if (b === 1) quicken((t, v) => band.taiko(t, 0.26 * mix(1.25, 0.7, v)), at(0), length * 2.9, 11, 0.82)
  if (section !== 2) {
    shamisen(b % 2 ? mid + 7 : mid, 0, 0.35, plain ? 0.08 : 0.13)
    shamisen(b === 3 ? mid + (c.root === 0 || c.root === 5 ? 10 : 7) : mid + 12, 0.5, 0.25, 0.085)
  } else line('shamisen', { lag: 2, first: 16, down: 12, part: n % 8 < 6 ? 1 : 0 })
  if (layers.has('kane')) { band.kane(at(0), b % 2 ? 0.014 : 0.024, b % 2 ? 0.07 : 0.32); band.kane(at(0.5), 0.013, 0.05) }
  if (layers.has('bass')) {
    if (b === 0) bass(root, 0, 1.4, 0.4)
    if (b === 2) bass(fifth, 0, 0.9, 0.34)
    if (b === 3 && nextRoot !== root) bass(nextRoot, 0.5, 0.4, 0.24)
  }
  if (layers.has('shime') && !roll) { band.shime(at(0), b % 2 ? 0.1 : 0.05); band.shime(at(0.5), 0.05) }
  if (drive) { if (!roll) band.shime(at(1 / 3), 0.035); if (b === 0 && n % 8 === 0) band.kane(at(0), 0.03, 0.9) }
  // The second time around the shamisen sings the first section and the flute only joins later.
  if (plain) line('shamisen', { down: 12, part: 1.05 })
  else line('fue')
  if (layers.has('second')) {
    if (plain) line('koto', { down: 12, part: 0.45 })
    else if (section % 2) line('shakuhachi', { down: 12, part: 0.6, pan: -0.35 })
    else if (section === 0) line('koto', { down: 12, part: 0.55 })
  }
}

/** Two bars of funk bass: positions, step above the root (null leads to the next chord), length. */
const GROOVE: [x: number, up: number | null, len: number][][] = [
  [[0, 0, 0.8], [1.5, 12, 0.3], [2, 0, 0.45], [2.5, 7, 0.4], [3.25, 10, 0.2], [3.5, null, 0.4]],
  [[0, 0, 0.6], [0.75, 12, 0.2], [1.5, 0, 0.4], [2, 7, 0.45], [2.75, 12, 0.2], [3.5, null, 0.4]],
]
const BREAKDOWN: typeof GROOVE[number] = [[0, 0, 0.7], [1.5, 0, 0.35], [2, 7, 0.6], [3.5, 10, 0.4]]
/** What a funk guitar would play, beat by beat. */
const CHOPS = [[[0.5], [0.75], [], [0.5, 0.75]], [[0.75], [0.5], [0.25], [0.75]]]

function train({ band, key, layers, length, n, b, section, c, calm, at, level, human, touch, swapped, bass, shamisen, root, fifth, nextRoot, line, glissando }: Stand) {
  const v = voicing(c, 53)
  if (calm) {
    if (b === 0) bass(root, 0, 2.6, 0.32)
    if (b === 2) bass(fifth, 0.5, 1.3, 0.22)
    if (b === 0) v.forEach((midi, i) => band.pluck('guitar', midi, at(0) + i * 0.05, length * 3.4, 0.1 * level))
    if (b % 2) band.clack(at(0), 0.018)
    if (n % 8 === 0 && b === 0) band.chime(at(0), 0.02)
    if (section === 2) line('shakuhachi', { down: 12, part: 0.6 })
    else if (section !== 1 || n % 8 >= 4) line('koto', { part: 0.6 })
    return
  }
  const breakdown = section === 3, fill = n % 8 === 7
  for (const [x, up, len] of breakdown ? BREAKDOWN : GROOVE[n % 2]) {
    if (Math.floor(x) !== b) continue
    const midi = up === null ? nextRoot + (nextRoot > root ? -2 : 2) : root + (up === 10 && !c.tones.includes(10) ? 7 : up)
    bass(midi, x - b, len, up === 12 ? 0.26 : 0.38)
  }
  if (layers.has('pad') && !breakdown) {
    if (b === 0) v.forEach((midi, i) => band.pluck('guitar', midi + key, at(0) + i * 0.014 + human(), length * 1.6, 0.105 * touch()))
    if (b === 2) v.slice(1).forEach((midi, i) => band.pluck('guitar', midi + key, at(0.5) + i * 0.01 + human(), length * 0.8, 0.08 * touch()))
  }
  if (layers.has('beat')) {
    if (b % 2 === 0) band.drum(at(0), 0.25)
    if (b === 2 && n % 2) band.drum(at(0.75), 0.19)
    if (b % 2 && !(fill && b === 3)) { band.shime(at(0), 0.1, 0.05); band.hiss(at(0), 0.13, 0.085, 1700) }
    if (fill && b === 3) for (let i = 0; i < 4; i++) band.taiko(at(0) + (length * i) / 4, 0.14 + i * 0.05, i / 5 - 0.3)
  } else if (b % 2) band.clack(at(0), 0.05)
  if (layers.has('hat')) for (const x of [0, 0.25, 0.5, 0.75]) band.hiss(at(x), 0.045, x === 0.5 ? 0.05 : 0.024, 7200, { type: 'highpass', pan: 0.35 })
  if (layers.has('chop') && !breakdown) for (const x of CHOPS[n % 2][b]) { shamisen(v[v.length - 1], x, 0.1, 0.075); shamisen(v[v.length - 2], x, 0.1, 0.06) }
  if (layers.has('drive')) {
    if (b % 2) band.drum(at(0.5), 0.2)
    if (b === 1) band.clack(at(0.75), 0.05)
    if (b === 0 && n % 4 === 0) band.taiko(at(0), 0.18)
  }
  if (n % 8 === 0 && b === 0) band.chime(at(0), 0.025)
  if (section === 2) {
    line('shakuhachi', { part: 0.85 })
    if (layers.has('second')) line('koto', { down: 12, part: 0.65 })
  } else if (breakdown) line(Math.floor(n / 2) % 2 === (swapped ? 0 : 1) ? 'shamisen' : 'koto', { part: 1.05 })
  else {
    const who = swapped && section === 1 ? 'shamisen' : 'koto'
    line(who)
    if (layers.has('second')) line(who, { down: 12, part: 0.4 })
  }
  if (n === 7 && b === 2) glissando(1.8, 89, 53, 0.12)
  if (n === 31 && b === 1) quicken((t, w) => sing(band, 'koto', 72 + key, t, 0.25, w * 0.6), at(0), length * 2.9)
}

const PLAY = { sticks, festival, train }
export const playSushiBeat = (band: Band, m: Moment, id: SushiRecordId) => PLAY[id](stand(band, m, id))

/** Closing cadence of each tune. Returns its length in seconds. */
export function playSushiEnding(band: Band, id: SushiRecordId, key: number, t: number): number {
  const bass = (midi: number, x: number, len: number, v = 0.4) => band.pluck('bass', midi + key, t + x, len, v)
  const play = (who: Voice, midi: number, x: number, len: number, part: number, options?: Ornaments) => sing(band, who, midi + key, t + x, len, part, options)
  if (id === 'sticks') {
    // The chaser is one step behind, both stop on the same plate; then the sticks close the evening.
    const s = 0.16, run = [74, 79, 81, 82, 81, 75], home = run.length * s
    run.forEach((midi, i) => { play('koto', midi, i * s, s, 0.9); if (i) play('shamisen', run[i - 1] - 12, i * s, s, 0.8) })
    bass(33, 0, s * 5)
    bass(38, home, 1.6, 0.44)
    band.taiko(t + home, 0.26)
    ;[62, 69, 74].forEach((midi, i) => play('koto', midi, home + i * 0.03, 1.4, i === 2 ? 0.95 : 0.55))
    play('shamisen', 62, home, 0.5, 0.8)
    band.clack(t + home + 0.75, 0.09)
    band.clack(t + home + 1.1, 0.06)
    return home + 2.2
  }
  if (id === 'festival') {
    // A last shout of the flute, the drum hurries and everybody lands together.
    const s = 0.2, home = s * 6
    ;[79, 82, 84, 87, 82].forEach((midi, i) => play('fue', midi, i * s, i === 4 ? s * 1.6 : s * 0.9, 1))
    quicken((time, v) => band.taiko(time, 0.2 * v), t, home * 0.95, 8)
    bass(43, 0, s * 2.6)
    bass(46, s * 3, s * 2.6)
    bass(36, home, 1.3, 0.44)
    band.taiko(t + home, 0.36)
    band.kane(t + home, 0.028, 0.9)
    for (const midi of [60, 67, 72]) play('shamisen', midi, home, 0.6, 0.55)
    play('fue', 84, home, 0.9, 1, { grace: 87 + key })
    band.taiko(t + home + s * 3, 0.2)
    band.clack(t + home + s * 4, 0.07)
    return home + 2
  }
  // The doors close. A run up the koto, one chord and a wind chime.
  const s = 0.15, run = [65, 68, 70, 72, 75, 77], home = run.length * s + 0.15
  run.forEach((midi, i) => play('koto', midi, i * s, s, 0.85))
  bass(34, 0, 0.4)
  bass(36, 0.52, 0.4)
  bass(41, home, 1.5, 0.44)
  band.drum(t + home, 0.3)
  band.taiko(t + home, 0.2)
  ;[56, 60, 65].forEach((midi, i) => band.pluck('guitar', midi + key, t + home + i * 0.03, 1.5, 0.15))
  play('koto', 77, home, 1.2, 0.9)
  play('shakuhachi', 65, home + 0.05, 1.3, 0.55)
  band.chime(t + home + 0.6, 0.035)
  return home + 2.3
}
