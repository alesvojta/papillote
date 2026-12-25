import { describe, expect, it } from 'vitest'
import { RECORD_IDS } from '../src/game/content'
import { beatLength, layersAt, liftAt, playBeat, playEnding, sampleBeats, type Mood } from '../src/music/arranger'
import type { Band } from '../src/music/band'
import { isPapilloteTune, isScaleTune, TUNES } from '../src/music/tunes'

interface Played { who: string; midi: number | null; at: number }
const DRUMS = ['drum', 'tap', 'sweep', 'hiss', 'knock', 'taiko', 'shime', 'clack', 'kane', 'chime', 'snap']
/** Instruments that can take over the tune in the arrangements of the later venues. */
const VOICES = ['koto', 'shamisen', 'fue', 'shakuhachi', 'marimba', 'vibes', 'clarinet', 'guitar']
/** Writes down what the band is asked to play. */
function listen(play: (band: Band) => void): Played[] {
  const played: Played[] = []
  play(new Proxy({} as Band, {
    get: (_, who: string) => (...a: number[]) => {
      if (who === 'pluck' || who === 'mallet') played.push({ who: String(a[0]), midi: a[1], at: a[2] })
      else played.push(DRUMS.includes(who) ? { who, midi: null, at: a[0] } : { who, midi: a[0], at: a[1] })
    },
  }))
  return played
}
/** `rounds` times through the whole tune at one point of the shift. */
const perform = (id: typeof RECORD_IDS[number], mood: Mood, progress: number, rounds = 1, from = 0) => listen(band => {
  const { beats, chords } = TUNES[id], length = beatLength(id, mood, progress), all = beats * chords.length
  for (let i = 0; i < rounds * all; i++) playBeat(band, { id, mood, progress, layers: layersAt(id, progress), key: liftAt(id, mood, progress), beat: from * all + i, time: i * length, length })
})

describe.each(RECORD_IDS)('tune %s', id => {
  const tune = TUNES[id]
  it('has chords and melody for every bar', () => {
    expect(tune.melody).toHaveLength(tune.chords.length)
    expect(tune.chords.length % 8).toBe(0)
  })
  it('has a sample about as long as the others', () => {
    const beats = sampleBeats(id)
    let seconds = 0
    for (let i = 0; i < beats; i++) seconds += beatLength(id, 'shift', 0.3 + 0.7 * i / beats)
    // Whole phrases of four bars.
    expect(beats / tune.beats % 4).toBe(0)
    expect(seconds).toBeGreaterThan(12)
    expect(seconds).toBeLessThan(18)
  })
  it('gets faster and fuller toward closing time', () => {
    const steps = [0, 0.25, 0.5, 0.75, 1]
    const tempo = steps.map(p => beatLength(id, 'shift', p)), layers = steps.map(p => layersAt(id, p).size)
    expect(tempo).toEqual([...tempo].sort((a, b) => b - a))
    expect(layers).toEqual([...layers].sort((a, b) => a - b))
    expect(layers[4]).toBe(Object.keys(tune.layers).length)
    expect(beatLength(id, 'break', 0)).toBeGreaterThan(tempo[0])
    expect(perform(id, 'shift', 1).length).toBeGreaterThan(perform(id, 'shift', 0).length)
    expect(perform(id, 'break', 0).length).toBeLessThan(perform(id, 'shift', 1).length)
  })
  it('only asks for notes that can be played', () => {
    const played = [...perform(id, 'shift', 1, 2), ...perform(id, 'break', 0), ...listen(band => playEnding(band, id, tune.lift, 0))]
    for (const { midi, at } of played) {
      expect(at).toBeGreaterThanOrEqual(0)
      if (midi !== null) expect(midi === Math.round(midi) && midi > 20 && midi < 110).toBe(true)
    }
  })
})

describe.each(RECORD_IDS.filter(isScaleTune))('tune %s of the sushi bar', id => {
  const tune = TUNES[id]
  it('has a scale for every eight bars, keeps to it and leaves the sound of a precise cut free', () => {
    expect(tune.scales).toHaveLength(tune.chords.length / 8)
    tune.melody.forEach((bar, i) => { for (const n of bar) expect(tune.scales[Math.floor(i / 8)]).toContain(n.midi % 12) })
    for (const x of tune.scales.flat()) expect([4, 4 - tune.lift]).not.toContain(x)
  })
})

describe.each(RECORD_IDS.filter(r => isScaleTune(r) || isPapilloteTune(r)))('tune %s with an arrangement of its own', id => {
  const tune = TUNES[id]
  it('swaps instruments every other time around', () => {
    const voices = (from: number) => perform(id, 'shift', 0.5, 1, from).filter(n => VOICES.includes(n.who)).map(n => n.who + n.midi)
    expect(voices(1)).not.toEqual(voices(0))
    expect(voices(2)).toEqual(voices(0))
  })
  it('has a closing of its own that comes home, even when lifted', () => {
    const tonic = tune.chords[tune.home][0]
    let length = 0
    const played = listen(band => { length = playEnding(band, id, tune.lift, 0) }), bass = played.filter(n => n.who === 'bass'), last = bass[bass.length - 1]
    expect((last.midi! - tune.lift) % 12).toBe(tonic.root)
    for (const { midi } of played.filter(n => n.at >= last.at)) if (midi !== null) expect(tonic.tones).toContain((midi - tune.lift - tonic.root + 120) % 12)
    expect(Math.max(...played.map(n => n.at))).toBeLessThan(length)
  })
})
