/** Small synthesised sounds: wooden knocks, paper rustles and bells. No audio files needed. */
type Wave = OscillatorType
const KEY = 'undercooked.muted'
let ctx: AudioContext | null = null
let muted = localStorage.getItem(KEY) === '1'

export const isMuted = () => muted
export function toggleMute() {
  muted = !muted
  localStorage.setItem(KEY, muted ? '1' : '0')
}
/** Browsers allow sound only after a gesture, so call this from one. */
export function unlock() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
}

function tone(freq: number, at: number, length: number, volume = 0.12, wave: Wave = 'triangle', slideTo = freq) {
  if (!ctx || muted) return
  const t = ctx.currentTime + at
  const osc = ctx.createOscillator(), gain = ctx.createGain()
  osc.type = wave
  osc.frequency.setValueAtTime(freq, t)
  osc.frequency.exponentialRampToValueAtTime(slideTo, t + length)
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + length + 0.02)
}
function rustle(length: number, volume = 0.08, freq = 2400) {
  if (!ctx || muted) return
  const n = Math.floor(ctx.sampleRate * length)
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
  src.buffer = buffer
  filter.type = 'bandpass'
  filter.frequency.value = freq
  gain.gain.value = volume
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
