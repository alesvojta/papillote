/** Small synthesised sounds: wooden knocks, paper rustles and bells. No audio files needed. */
type Wave = OscillatorType
export type Channel = 'music' | 'effects'
/** Effects keep the key from when one switch covered everything. */
const KEY: Record<Channel, string> = { effects: 'undercooked.muted', music: 'undercooked.muted.music' }
let ctx: AudioContext | null = null
const stored = (c: Channel) => localStorage.getItem(KEY[c])
const muted: Record<Channel, boolean> = {
  effects: stored('effects') === '1',
  // Whoever had turned everything off gets no music either.
  music: (stored('music') ?? stored('effects')) === '1',
}

const VOLUME: Record<Channel, string> = { effects: 'undercooked.volume.effects', music: 'undercooked.volume.music' }
/** Music starts quieter, so that it stays in the background. */
const DEFAULT: Record<Channel, number> = { effects: 1, music: 0.6 }
const readVolume = (c: Channel) => {
  const v = Number(localStorage.getItem(VOLUME[c]))
  return v > 0 && v <= 1 ? v : DEFAULT[c]
}
/** The chosen volume, kept while muted so that unmuting returns to it. Never zero. */
const volume: Record<Channel, number> = { effects: readVolume('effects'), music: readVolume('music') }

export const isMuted = (c: Channel) => muted[c]
/** Where the slider stands, 0 to 1. */
export const volumeOf = (c: Channel) => muted[c] ? 0 : volume[c]
/** What the sound is multiplied by. Squared, because hearing is not linear. */
export const gainOf = (c: Channel) => volumeOf(c) ** 2
function mute(c: Channel, on: boolean) {
  muted[c] = on
  // Both are stored, so music stops following the old shared switch.
  for (const k of ['music', 'effects'] as const) localStorage.setItem(KEY[k], muted[k] ? '1' : '0')
}
export const toggleMute = (c: Channel) => mute(c, !muted[c])
export function setVolume(c: Channel, v: number) {
  mute(c, v <= 0)
  if (v <= 0) return
  volume[c] = Math.min(1, v)
  localStorage.setItem(VOLUME[c], String(volume[c]))
}
/** The shared audio context; null until the first gesture. */
export const audio = () => ctx
/** Browsers allow sound only after a gesture, so call this from one. */
export function unlock() {
  ctx ??= new AudioContext()
  if (ctx.state !== 'running') void ctx.resume()
}

function tone(freq: number, at: number, length: number, loud = 0.12, wave: Wave = 'triangle', slideTo = freq) {
  if (!ctx || muted.effects) return
  const t = ctx.currentTime + at
  const osc = ctx.createOscillator(), gain = ctx.createGain()
  osc.type = wave
  osc.frequency.setValueAtTime(freq, t)
  osc.frequency.exponentialRampToValueAtTime(slideTo, t + length)
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(loud * gainOf('effects'), t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + length + 0.02)
}
function rustle(length: number, loud = 0.08, freq = 2400) {
  if (!ctx || muted.effects) return
  const n = Math.floor(ctx.sampleRate * length)
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
  src.buffer = buffer
  filter.type = 'bandpass'
  filter.frequency.value = freq
  gain.gain.value = loud * gainOf('effects')
  src.connect(filter).connect(gain).connect(ctx.destination)
  src.start()
}

export const sound = {
  tap: () => tone(420, 0, 0.05, 0.05),
  page: () => rustle(0.22, 0.16),
  /** Rises with each correct ingredient. */
  pick: (n: number) => tone(392 * 2 ** ([0, 2, 4, 7, 9, 12][n % 6] / 12), 0, 0.16, 0.14),
  mistake: () => tone(190, 0, 0.2, 0.14, 'sawtooth', 110),
  cooked: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.07, 0.3, 0.12)),
  ruined: () => [330, 277, 220].forEach((f, i) => tone(f, i * 0.13, 0.28, 0.13)),
  orderIn: () => { tone(1175, 0, 0.5, 0.07, 'sine'); tone(1568, 0.09, 0.5, 0.05, 'sine') },
  orderLost: () => tone(300, 0, 0.4, 0.12, 'triangle', 150),
  take: () => { rustle(0.06, 0.12, 900); tone(500, 0, 0.07, 0.08) },
  served: () => { [784, 988, 1319].forEach((f, i) => tone(f, i * 0.05, 0.35, 0.1, 'sine')); rustle(0.1, 0.05, 5000) },
  bonus: () => tone(1760, 0.18, 0.5, 0.08, 'sine'),
  powerup: {
    espresso: () => [440, 587, 784, 988].forEach((f, i) => tone(f, i * 0.05, 0.16, 0.1)),
    pretzels: () => { rustle(0.12, 0.2, 3200); setTimeout(() => rustle(0.14, 0.2, 2600), 130); tone(660, 0.1, 0.25, 0.08) },
    broom: () => { rustle(0.35, 0.22, 1500); setTimeout(() => rustle(0.3, 0.18, 1900), 200) },
    bell: () => { tone(2093, 0, 1.2, 0.1, 'sine'); tone(4186, 0, 0.6, 0.03, 'sine'); tone(2093, 0.25, 1.2, 0.07, 'sine') },
  },
  buy: () => { tone(880, 0, 0.12, 0.08, 'sine'); tone(1175, 0.07, 0.22, 0.08, 'sine') },
  refused: () => tone(220, 0, 0.09, 0.1),
  tierUp: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.45, 0.1)),
  tick: () => tone(950, 0, 0.03, 0.05, 'square'),
  end: () => [784, 659, 523, 392].forEach((f, i) => tone(f, i * 0.14, 0.5, 0.11)),
}
