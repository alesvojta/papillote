/** Arrangements for the records of Papillote: a round, a quiet jazz in five and a spy groove. Something changes every other time around. */
import type { PapilloteRecordId } from '../game/content'
import type { Moment } from './arranger'
import type { Band } from './band'
import { above, mix, voicing } from './harmony'
import { TUNES } from './tunes'

type Voice = 'marimba' | 'vibes' | 'clarinet' | 'guitar'
const LOUD: Record<Voice, number> = { marimba: 0.17, vibes: 0.15, clarinet: 0.13, guitar: 0.3 }
/** A melody note on any instrument; `part` is a share of its usual loudness. */
function sing(band: Band, who: Voice, midi: number, t: number, len: number, part = 1, pan?: number) {
  const v = LOUD[who] * part
  if (who === 'clarinet') band.clarinet(midi, t, len, v, pan)
  else if (who === 'guitar') band.pluck('guitar', midi, t, Math.max(0.2, len), v)
  else band.mallet(who, midi, t, len, v, pan)
}

/** What all three arrangements share: where the tune is and who can play what within this beat. */
function stand(band: Band, m: Moment, id: PapilloteRecordId) {
  const { key, layers, length } = m, tune = TUNES[id], bars = tune.chords.length
  const count = Math.floor(m.beat / tune.beats), n = count % bars, b = m.beat % tune.beats
  const c = tune.chords[n][0], next = tune.chords[(n + 1) % bars][0], calm = m.mood === 'break'
  const swing = id === 'lanterns' ? mix(0.64, 0.58, calm ? 0 : m.progress) : 0.5
  /** Audio time of a position within this beat; off-beats of the jazz are swung. */
  const at = (x: number) => m.time + length * (x % 1 === 0.5 ? Math.floor(x) + swing : x)
  const human = () => Math.random() * 0.008
  const touch = () => 0.9 + Math.random() * 0.2
  const root = above(c.root, 33), nextRoot = above(next.root, 33)
  return {
    band, key, layers, length, n, b, c, calm, at, touch, root, nextRoot, third: root + c.tones[1], fifth: root + c.tones[2], v: voicing(c, 55),
    /** Half a tone from the root of the next bar. */
    toward: nextRoot + (nextRoot > root ? -1 : 1),
    /** Every other time around the instruments swap, so that the tune does not wear out. */
    swapped: Math.floor(count / bars) % 2 === 1,
    bass: (midi: number, x: number, len: number, v: number) => band.pluck('bass', midi + key, at(x) + human(), len * length, v * touch()),
    guitar: (midi: number, x: number, len: number, v: number) => band.pluck('guitar', midi + key, at(x) + human(), len * length, v * touch()),
    strum: (x: number, len: number, v: number, from = 55) =>
      voicing(c, from).forEach((midi, i) => band.pluck('guitar', midi + key, at(x) + i * 0.011 + human(), len * length, v * touch())),
    /** Plays the notes of a bar that begin within this beat. */
    line(bar: number, share: number, play: (midi: number, t: number, len: number, beats: number) => void) {
      for (const note of tune.melody[bar]) {
        if (Math.floor(note.at) !== b) continue
        const x = note.at - b
        play(note.midi, at(x) + human(), (at(x + note.len) - at(x)) * share, note.len)
      }
    },
    /** The nearest note of the chord at least a third below. */
    under: (midi: number) => [3, 4, 5, 6, 7, 8, 9].map(i => midi - i).find(q => c.tones.some(i => (c.root + i - q) % 12 === 0)),
  }
}
type Stand = ReturnType<typeof stand>

function round({ band, key, layers, n, b, calm, at, touch, swapped, bass, guitar, strum, root, nextRoot, fifth, toward, v, line, under }: Stand) {
  const phrase = Math.floor(n / 4) % 4, figure = v[[0, 1, 2, 1, 2, 1][b]]
  if (calm) {
    if (b === 0) bass(root, 0, 5, 0.3)
    guitar(figure, 0, 3, b % 3 ? 0.1 : 0.15)
    // Call and echo: the clarinet repeats each odd phrase an octave lower.
    if (phrase % 2 === 0) line(n, 0.94, (midi, t, len) => sing(band, 'marimba', midi, t, len, 0.62))
    else line(n - 4, 0.94, (midi, t, len) => sing(band, 'clarinet', midi - 12, t, len, 0.6, -0.2))
    return
  }
  if (b === 0) bass(root, 0, 2.4, 0.4)
  if (b === 3) bass(fifth > 45 ? fifth - 12 : fifth, 0, layers.has('walk') ? 1.8 : 2.4, 0.34)
  if (b === 5 && layers.has('walk') && nextRoot !== root) bass(toward, 0, 0.9, 0.28)
  // A figure that never stops running.
  guitar(figure, 0, 0.9, b % 3 ? 0.12 : 0.08)
  if (layers.has('brush')) band.hiss(at(0), 0.07, b % 3 ? 0.022 : 0.05, 5200, { pan: 0.3 })
  if (layers.has('drive')) {
    if (b % 3 === 0) band.drum(at(0), b ? 0.2 : 0.3)
    if (b % 3 === 2) { band.tap(at(0), 0.06); strum(0, 0.6, 0.06) }
  }
  const [first, chaser] = swapped ? (['clarinet', 'marimba'] as const) : (['marimba', 'clarinet'] as const), lead = layers.has('marimba') ? first : 'guitar'
  line(n, 0.92, (midi, t, len) => {
    sing(band, lead, midi + key, t, len, touch())
    // While the chasers wait for a new ground, the leader brings a second voice.
    const below = under(midi)
    if (below && phrase === 0 && layers.has('third')) sing(band, lead, below + key, t + 0.006, len, 0.5, -0.3)
  })
  if (phrase >= 1 && layers.has('chase')) line(n - 4, 0.92, (midi, t, len) => sing(band, chaser, midi - 12 + key, t, len, 0.72 * touch(), -0.35))
  if (phrase >= 2 && layers.has('third')) line(n - 8, 0.92, (midi, t, len) => sing(band, 'guitar', midi - 12 + key, t, len, 0.62 * touch()))
}

function lanterns({ band, key, layers, length, n, b, c, calm, at, touch, swapped, bass, guitar, strum, root, nextRoot, third, fifth, toward, v, line, under }: Stand) {
  if (calm) {
    if (b === 0) bass(root, 0, 2.8, 0.3)
    if (b === 3) bass(fifth, 0, 1.6, 0.22)
    if (b !== 3) guitar(v[[0, 2, 1, 0, 3][b] % v.length], 0, 2.4, 0.15)
    // Rests for eight bars out of thirty-two.
    if (n < 16 || n >= 24) line(n, 0.96, (midi, t, len) => sing(band, 'vibes', midi, t, len, 0.55))
    return
  }
  if (layers.has('walk')) bass([root, third, fifth, root + 12 > 48 ? fifth : root + 12, nextRoot === root ? fifth : toward][b], 0, 0.92, b % 3 ? 0.32 : 0.4)
  else if (b === 0) bass(root, 0, 2.7, 0.4)
  else if (b === 3) bass(fifth, 0, 1.7, 0.34)
  // Off the beat in the three, on it in the two.
  if (b === 1) strum(0.5, 0.5, 0.12)
  if (b === 4) strum(0, 0.35, 0.11)
  if (layers.has('brush')) {
    if (b === 0) band.sweep(at(0), length * 1.9, 0.045)
    if (b === 2 || b === 4) band.tap(at(0), 0.075)
  }
  if (layers.has('drive')) {
    band.tap(at(0), 0.05)
    if (b === 1 || b === 3) band.tap(at(0.5), 0.045)
    if (b === 0 || b === 3) band.drum(at(0), 0.26)
    if (b === 2) strum(0.5, 0.2, 0.08)
  }
  // A long note of the chord behind every other bar.
  if (layers.has('answer') && b === 0 && n % 2) sing(band, 'clarinet', above(c.root + c.tones[1], 57) + key, at(0), 4.4 * length, 0.34, -0.4)
  const lead = !layers.has('vibes') ? 'guitar' : swapped && n >= 16 && n < 24 ? 'clarinet' : 'vibes'
  line(n, 0.96, (midi, t, len) => {
    sing(band, lead, midi + key, t, len, touch())
    const below = under(midi)
    if (below && layers.has('second')) sing(band, lead, below + key, t + 0.006, len, 0.5, -0.35)
  })
}

function secret({ band, key, layers, n, b, calm, at, touch, swapped, bass, guitar, strum, root, third, fifth, toward, v, line, under }: Stand) {
  if (calm) {
    if (b === 0) bass(root, 0, 1.8, 0.32)
    if (b === 2) bass(fifth, 0, 1.4, 0.24)
    if (b === 3) bass(toward, 0.5, 0.45, 0.2)
    if (b % 2) for (const midi of v.slice(-3)) guitar(midi, 0, 0.9, 0.1)
    if (b === 3) band.snap(at(0), 0.05)
    // Hums a phrase, leaves the next one to the bass.
    if (n % 8 < 4 || n >= 24) line(n, 0.9, (midi, t, len) => sing(band, 'clarinet', midi, t, len, 0.58))
    return
  }
  // The creeping bass: early on the second half, then a chromatic step toward the next bar.
  if (b === 0) bass(root, 0, 0.9, 0.42)
  if (b === 1) bass(root, 0.5, 0.4, 0.3)
  if (b === 2) bass(fifth, 0, 0.85, 0.38)
  if (b === 3) {
    if (layers.has('walk')) bass(third, 0, 0.42, 0.3)
    bass(toward, 0.5, 0.42, 0.34)
  }
  if (b % 2) strum(0, 0.16, 0.13, 57)
  if (layers.has('snap') && b % 2) band.snap(at(0), 0.13)
  if (layers.has('brush')) for (const x of [0, 0.5]) band.hiss(at(x), 0.06, x ? 0.03 : 0.045, 5600, { pan: 0.3 })
  if (layers.has('drive')) {
    if (b % 2 === 0) { band.drum(at(0), 0.3); strum(0.5, 0.12, 0.08, 57) }
    if (b === 1) band.drum(at(0.5), 0.18)
  }
  // The second time around a guitar whispers the outer sections with the clarinet, an octave lower.
  const low = swapped && (n < 16 || n >= 24)
  line(n, 1, (midi, t, whole, beats) => {
    const len = whole * (beats <= 0.5 ? 0.62 : 0.86)
    if (!layers.has('clarinet')) { sing(band, 'guitar', midi + key, t, len, touch()); return }
    sing(band, 'clarinet', midi + key, t, len, (low ? 0.8 : 1) * touch())
    if (low) sing(band, 'guitar', midi - 12 + key, t, len, 0.8 * touch())
    const below = under(midi)
    if (below && layers.has('second') && !low) sing(band, 'clarinet', below + key, t + 0.006, len, 0.5, -0.4)
  })
}

const PLAY = { round, lanterns, secret }
export const playPapilloteBeat = (band: Band, m: Moment, id: PapilloteRecordId) => PLAY[id](stand(band, m, id))

/** Closing cadence of each tune. Returns its length in seconds. */
export function playPapilloteEnding(band: Band, id: PapilloteRecordId, key: number, t: number): number {
  const bass = (midi: number, x: number, len: number, v = 0.4) => band.pluck('bass', midi + key, t + x, len, v)
  const spread = (chord: number[], x: number, len: number, v = 0.2, gap = 0.04) => chord.forEach((midi, i) => band.pluck('guitar', midi + key, t + x + i * gap, len, v))
  const play = (who: Voice, midi: number, x: number, len: number, part?: number, pan?: number) => sing(band, who, midi + key, t + x, len, part, pan)
  if (id === 'round') {
    // The leader runs home, the chaser is one step behind and both arrive together.
    const s = 0.17, run = [71, 75, 78, 81, 78, 75], home = run.length * s
    run.forEach((midi, i) => { play('marimba', midi, i * s, s); if (i) play('clarinet', run[i - 1] - 12, i * s, s * 0.9, 0.7, -0.35) })
    bass(35, 0, s * 2.6)
    bass(42, s * 3, s * 2.6)
    bass(40, home, 1.5, 0.45)
    spread([55, 59, 64], home, 1.6)
    play('marimba', 76, home, 1.4, 0.9)
    play('clarinet', 64, home, 1.3, 0.75, -0.35)
    play('marimba', 88, home + s * 3, 1, 0.45)
    return home + 2.4
  }
  if (id === 'lanterns') {
    // The lights go out one by one: A7 upwards, then a wide D6.
    const s = 0.24, up = [69, 73, 76, 79], home = up.length * s
    up.forEach((midi, i) => play('vibes', midi, i * s, 0.6, 0.85))
    bass(33, 0, home * 0.95)
    bass(38, home, 2, 0.45)
    spread([57, 59, 62, 66], home, 1.8, 0.17, 0.05)
    ;[66, 69, 74].forEach((midi, i) => play('vibes', midi, home + i * 0.07, 2, i === 2 ? 1 : 0.55))
    band.sweep(t + home, 1.4, 0.05)
    return home + 2.7
  }
  // Tiptoes down, a snap in the silence and a last dry step.
  const s = 0.2, home = 6 * s
  ;[78, 77, 76, 73].forEach((midi, i) => { play('clarinet', midi, i * s, s * 0.6); bass([42, 41, 40, 37][i], i * s, s * 0.7) })
  band.snap(t + 5 * s, 0.14)
  bass(35, home, 0.9, 0.46)
  spread([59, 62, 66], home, 0.8, 0.2, 0.012)
  play('clarinet', 71, home, 0.5)
  band.drum(t + home, 0.26)
  return home + 1.6
}
