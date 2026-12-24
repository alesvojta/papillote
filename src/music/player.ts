/** The gramophone: plays the wanted tune, follows the shift and falls silent when paused, muted or in a hidden tab. */
import type { RecordId } from '../game/content'
import { audio, gainOf, isMuted } from '../ui/sound'
import { beatLength, layersAt, liftAt, playBeat, playEnding, type Mood } from './arranger'
import { Band } from './band'
import { TUNES, type Layer } from './tunes'

/** Notes are handed to the audio clock this far ahead. */
const AHEAD = 0.18
/** A sample is half of the tune, racing through the build-up of a whole shift. */
const sampleBeats = (id: RecordId) => (TUNES[id].chords.length / 2) * TUNES[id].beats
const SAMPLE_FROM = 0.3

let wanted: { id: RecordId; mood: Mood } | null = null
let sample: { id: RecordId; onEnd: () => void } | null = null
let progress = 0
let paused = false
/** Sounds even where the game is quiet, so that the volume can be set by ear. */
let preview = false
let beat = 0
let layers = new Set<Layer>()
let key = 0
let master: GainNode | null = null
/** The player's volume, behind the compressor so that it does not change the tone. */
let output: GainNode | null = null
/** Exists only while sounding. */
let run: { bus: GainNode; band: Band; next: number } | null = null

function begin(ctx: AudioContext, id: RecordId) {
  if (!master) {
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.ratio.value = 3
    comp.attack.value = 0.008
    comp.release.value = 0.18
    master = ctx.createGain()
    master.gain.value = 1.07
    output = ctx.createGain()
    output.gain.value = gainOf('music')
    master.connect(comp).connect(output).connect(ctx.destination)
  }
  const bus = ctx.createGain()
  bus.connect(master)
  // Always picks up at the start of a bar.
  beat -= beat % TUNES[id].beats
  return (run = { bus, band: new Band(ctx, bus), next: ctx.currentTime + 0.12 })
}
function hush(fade = 0.4) {
  if (!run) return
  const { bus } = run
  run = null
  bus.gain.setTargetAtTime(0, bus.context.currentTime, fade / 3)
  setTimeout(() => bus.disconnect(), fade * 1000 + 300)
}
function restart(fade?: number) {
  hush(fade)
  beat = 0
}

function tick() {
  const ctx = audio()
  if (!ctx) return
  const current: { id: RecordId; mood: Mood } | null = sample ? { id: sample.id, mood: 'shift' } : wanted ?? (preview ? { id: 'tiptoe', mood: 'break' } : null)
  if ((paused && !preview) || document.hidden || isMuted('music') || !current) { hush(); return }
  output?.gain.setTargetAtTime(gainOf('music'), ctx.currentTime, 0.03)
  const { id, mood } = current, { beats } = TUNES[id]
  const now = run ?? begin(ctx, id)
  // A throttled timer may arrive late; carry on from the present instead of rushing.
  if (now.next < ctx.currentTime) now.next = ctx.currentTime + 0.05
  while (now.next < ctx.currentTime + AHEAD) {
    if (sample && beat >= sampleBeats(id)) { endSample(); return }
    const p = sample ? SAMPLE_FROM + (1 - SAMPLE_FROM) * (beat / sampleBeats(id)) : progress
    if (beat % beats === 0) layers = layersAt(id, p)
    if (beat % (beats * 2) === 0) key = liftAt(id, mood, p)
    const length = beatLength(id, mood, p)
    playBeat(now.band, { id, mood, progress: p, layers, key, beat, time: now.next, length })
    now.next += length
    beat++
  }
}
function endSample() {
  const ended = sample
  sample = null
  restart()
  ended?.onEnd()
}
setInterval(tick, 40)
document.addEventListener('visibilitychange', tick)

export const music = {
  /** Keeps going without a break when the same tune already plays in this mood. */
  play(id: RecordId, mood: Mood) {
    const same = !sample && wanted?.id === id && wanted.mood === mood
    sample = null
    paused = false
    wanted = { id, mood }
    if (same) return
    progress = 0
    restart()
  },
  stop() { sample = wanted = null; hush() },
  /** Elapsed share of the shift, 0 to 1. */
  progress(share: number) { progress = share },
  pause(on: boolean) { paused = on },
  preview(on: boolean) { preview = on },
  /** Plays a short sample, then returns to the wanted tune. */
  sample(id: RecordId, onEnd: () => void) {
    sample = { id, onEnd }
    restart()
  },
  stopSample() { if (sample) { sample = null; restart() } },
  get sampling() { return sample?.id ?? null },
  /** Ends the shift tune with a cadence and moves on to its calm version. False when nothing is audible. */
  finish(): boolean {
    const ctx = audio()
    if (!ctx || !wanted) return false
    const { id } = wanted, audible = !!run
    wanted = { id, mood: 'break' }
    restart(0.15)
    if (audible) {
      const now = begin(ctx, id)
      now.next += playEnding(now.band, id, key, now.next)
    }
    return audible
  },
}
