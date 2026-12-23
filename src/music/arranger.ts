/** Turns a tune into notes for the band, one beat at a time, so tempo and instruments can change as it plays. */
import type { RecordId } from '../game/content'
import type { Band } from './band'
import { BARS, BEATS, TUNES, type Chord, type Layer } from './tunes'

export type Mood = 'break' | 'shift'
/** Share of the shift after which a tune with a lift moves up. */
const LIFT_AT = 0.84

/** Lowest note of a pitch class at or above `from`. */
const above = (pitch: number, from: number) => from + ((((pitch - from) % 12) + 12) % 12)
const voicing = (c: Chord, from: number) => c.tones.map(i => above(c.root + i, from)).sort((a, b) => a - b)
const mix = (a: number, b: number, x: number) => a + (b - a) * x

/** Length of one beat in seconds; `progress` is the elapsed share of the shift. */
export function beatLength(id: RecordId, mood: Mood, progress: number): number {
  const { bpm, breakBpm } = TUNES[id]
  return 60 / (mood === 'break' ? breakBpm : mix(...bpm, progress ** 1.25))
}
export function layersAt(id: RecordId, progress: number): Set<Layer> {
  const layers = Object.entries(TUNES[id].layers) as [Layer, number][]
  return new Set(layers.filter(([, from]) => progress >= from).map(([layer]) => layer))
}
export const liftAt = (id: RecordId, mood: Mood, progress: number) => (mood === 'shift' && progress > LIFT_AT ? TUNES[id].lift : 0)

export interface Moment {
  id: RecordId
  mood: Mood
  progress: number
  /** Instruments and key change only at the start of a bar, so the caller keeps them. */
  layers: Set<Layer>
  key: number
  /** Beats since the tune began. */
  beat: number
  /** Audio time and length of this beat. */
  time: number
  length: number
}

export function playBeat(band: Band, m: Moment) {
  const { id, key, layers, length } = m
  const tune = TUNES[id], bar = Math.floor(m.beat / BEATS) % BARS, b = m.beat % BEATS
  const inBar = tune.chords[bar], change = inBar.length > 1 && b === 2
  const c = inBar[inBar.length > 1 && b >= 2 ? 1 : 0]
  const calm = m.mood === 'break'
  const swing = id === 'swing' ? mix(0.66, 0.6, calm ? 0 : m.progress) : 0.5

  /** Audio time of a position within this beat; off-beats are swung. */
  const at = (x: number) => m.time + length * (x % 1 === 0.5 ? Math.floor(x) + swing : x)
  const human = () => Math.random() * 0.008
  const touch = () => 0.9 + Math.random() * 0.2
  const bass = (midi: number, x: number, len: number, volume: number) => band.pluck('bass', midi + key, at(x) + human(), len * length, volume * touch())
  const guitar = (midi: number, x: number, len: number, volume: number) => band.pluck('guitar', midi + key, at(x) + human(), len * length, volume * touch())
  const strum = (x: number, len: number, volume: number, from = 55) =>
    voicing(c, from).forEach((midi, i) => band.pluck('guitar', midi + key, at(x) + i * 0.011 + human(), len * length, volume * touch()))

  const root = above(c.root, 33), third = root + c.tones[1], fifth = root + c.tones[2]
  const strong = b === 0 || change

  if (calm) {
    // Slow broken chords.
    const order = { swing: [0, 2, 1, 3], bossa: [0, 1, 3, 2], tiptoe: [0, 2, 1, 2] }[id], v = voicing(c, 55)
    if (b === 0) bass(root, 0, id === 'tiptoe' ? 1.4 : 2.6, 0.32)
    if (b === 2) bass(change ? root : fifth, 0, 1.5, 0.24)
    guitar(v[order[b] % v.length], 0, 2.4, 0.2)
    if (id !== 'tiptoe' || b % 2) guitar(v[order[(b + 2) % 4] % v.length], 0.5, 1.8, 0.13)
  } else if (id === 'swing') {
    if (layers.has('walk')) {
      const next = above(tune.chords[(bar + 1) % BARS][0].root, 33)
      bass(strong ? root : b === 1 ? third : b === 2 ? fifth : next + (next > root ? -1 : 1), 0, 0.92, 0.42)
    } else if (b % 2 === 0) bass(strong ? root : fifth, 0, 1.6, 0.4)
    strum(0, b % 2 ? 0.28 : 0.5, b % 2 ? 0.17 : 0.12)
    if (layers.has('brush')) {
      if (b % 2) { band.tap(at(0), 0.1); band.tap(at(0.5), 0.05) }
      else band.sweep(at(0), length * 0.95, 0.05)
    }
    if (layers.has('drive')) {
      strum(0.5, 0.16, 0.08)
      band.drum(at(0), 0.28)
      if (b % 2) { band.hiss(at(0), 0.13, 0.16, 1500, { pan: -0.2 }); band.hiss(at(0) + 0.012, 0.1, 0.1, 1900, { pan: 0.3 }) }
    }
  } else if (id === 'bossa') {
    if (b % 2) bass(b === 1 ? fifth : root, 0.5, 0.45, 0.28)
    else bass(strong ? root : fifth, 0, 1.4, 0.39)
    // Patterns two bars long; positions are beats within the bar.
    const hits = (even: number[], odd: number[]) => (bar % 2 ? odd : even).filter(x => Math.floor(x) === b).map(x => x - b)
    for (const x of hits([0, 1, 2.5, 3.5], [0.5, 1.5, 3])) strum(x, 0.75, 0.17)
    if (layers.has('brush')) { band.hiss(at(0), 0.09, 0.045, 5200); band.hiss(at(0.5), 0.07, 0.03, 5200) }
    if (layers.has('rim')) for (const x of hits([0, 1.5, 3], [1, 2])) { band.knock(at(x), 1650, 0.1, 0.035); band.hiss(at(x), 0.03, 0.07, 2600) }
    if (layers.has('drive')) {
      for (let q = 0; q < 4; q++) band.hiss(m.time + (length * q) / 4, 0.05, q === 2 ? 0.07 : 0.035, 7000, { type: 'highpass', pan: -0.35, attack: 0.008 })
      if (b % 2 === 0) { band.drum(at(0), 0.26); band.drum(at(1.5), 0.16) }
    }
  } else {
    if (b % 2 === 0) bass(strong ? root : fifth - (root > 38 ? 12 : 0), 0, 0.5, 0.42)
    else strum(0, 0.2, 0.19, 57)
    if (layers.has('wood')) {
      if (b % 2) band.knock(at(0), 1180, 0.1, 0.06)
      if (b === 3) band.knock(at(0.5), 880, 0.09, 0.06)
      if (b === 1 && layers.has('second')) band.knock(at(0.5), 1480, 0.06, 0.05)
    }
    if (layers.has('brush')) { band.tap(at(0), b % 2 ? 0.1 : 0.04); band.tap(at(0.5), 0.045) }
    if (layers.has('drive')) { strum(0.5, 0.13, 0.11, 57); if (b % 2 === 0) band.drum(at(0), 0.3) }
  }

  for (const n of tune.melody[bar]) {
    if (Math.floor(n.at) !== b) continue
    const x = n.at - b, time = at(x) + human()
    const share = id === 'tiptoe' && n.len <= 1 ? 0.55 : id === 'swing' && n.len === 1 ? 0.8 : 0.94
    const len = (at(x + n.len) - at(x)) * share
    if (calm) {
      if (id !== 'tiptoe') band.clarinet(n.midi - (n.midi > 78 ? 12 : 0), time, len, 0.075)
      else if (bar % 4 < 2) band.pluck('guitar', n.midi, time, len * 2, 0.2)
    } else if (!layers.has('clarinet')) band.pluck('guitar', n.midi + key, time, Math.max(0.2, len), 0.32)
    else {
      band.clarinet(n.midi + key, time, len, 0.13 * touch())
      // Second voice: the nearest chord note at least a third below the tune.
      const below = [3, 4, 5, 6, 7, 8, 9].map(i => n.midi - i).find(q => c.tones.some(i => (c.root + i - q) % 12 === 0))
      if (below && layers.has('second')) band.clarinet(below + key, time + 0.006, len, 0.075, -0.4)
    }
  }
}

/** Closing cadence for the moment the last guest leaves. Returns its length in seconds. */
export function playEnding(band: Band, id: RecordId, key: number, t: number): number {
  const c = TUNES[id].chords[TUNES[id].home][0], step = 0.3, last = t + step * 2
  const fifth = above(c.root + 7, 33) + key, top = above(c.root, 72) + key
  band.pluck('bass', fifth, t, step, 0.4)
  band.pluck('bass', fifth + 2, t + step, step, 0.4)
  band.pluck('bass', above(c.root, 33) + key, last, 1.3, 0.45)
  voicing(c, 55).forEach((midi, i) => band.pluck('guitar', midi + key, last + i * 0.04, 1.4, 0.22))
  band.clarinet(top - 5, t, step * 0.8, 0.12)
  band.clarinet(top - 1, t + step, step * 0.8, 0.12)
  band.clarinet(top, last, 1.2, 0.12)
  band.sweep(last, 1, 0.06)
  return step * 2 + 2.2
}
