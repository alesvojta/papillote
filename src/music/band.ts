/** Synthesised acoustic instruments: plucked strings, clarinet, accordion, brushes and wooden knocks. */
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
type Plucked = 'bass' | 'guitar'

/** Sounds computed once for an audio context and shared by every band in it. */
class Kit {
  readonly noise: AudioBuffer
  readonly room: AudioBuffer
  readonly reed: PeriodicWave
  readonly bellows: PeriodicWave
  private strings = new Map<string, { buffer: AudioBuffer; rate: number }>()

  constructor(private ctx: BaseAudioContext) {
    const sr = ctx.sampleRate
    this.noise = ctx.createBuffer(1, sr * 2, sr)
    const noise = this.noise.getChannelData(0)
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1

    const n = Math.floor(sr * 1.1)
    this.room = ctx.createBuffer(2, n, sr)
    for (let c = 0; c < 2; c++) {
      const data = this.room.getChannelData(c)
      let soft = 0
      for (let i = 0; i < n; i++) {
        soft += 0.35 * (Math.random() * 2 - 1 - soft)
        data[i] = soft * (1 - i / n) ** 4
      }
    }
    // Mostly odd harmonics, which is what makes a clarinet sound hollow.
    const harmonics = new Float32Array([0, 1, 0.04, 0.5, 0.05, 0.26, 0.07, 0.13, 0.06, 0.07, 0.03, 0.03])
    this.reed = ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics)
    const bright = new Float32Array([0, 1, 0.62, 0.5, 0.36, 0.28, 0.2, 0.15, 0.11, 0.08, 0.06, 0.04, 0.03])
    this.bellows = ctx.createPeriodicWave(new Float32Array(bright.length), bright)
  }

  /** Karplus-Strong: a burst of noise circulating in a loop as long as the string. */
  string(kind: Plucked, midi: number) {
    const key = kind + midi
    const known = this.strings.get(key)
    if (known) return known
    const sr = this.ctx.sampleRate, f = hz(midi), bass = kind === 'bass'
    const blend = bass ? 0.5 : 0.38, loop = Math.floor(sr / f - blend), length = Math.floor(sr * (bass ? 1.6 : 1.8))
    const buffer = this.ctx.createBuffer(1, length, sr), d = buffer.getChannelData(0)
    const decay = 0.001 ** (1 / (f * (bass ? 2.2 : 2.6)))

    const burst = new Float32Array(loop), softness = bass ? 0.1 : 0.33
    let soft = 0
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < loop; i++) burst[i] = soft += softness * ((pass ? burst[i] : Math.random() * 2 - 1) - soft)
    }
    const mean = burst.reduce((a, b) => a + b, 0) / loop, pluckAt = Math.floor(loop * 0.18)
    for (let i = 0; i < loop; i++) d[i] = burst[i] - mean - 0.8 * (burst[(i - pluckAt + loop) % loop] - mean)
    for (let i = loop; i < length; i++) d[i] = decay * ((1 - blend) * d[i - loop] + blend * (i > loop ? d[i - loop - 1] : 0))

    let peak = 0
    for (const x of d) peak = Math.max(peak, Math.abs(x))
    for (let i = 0; i < length; i++) d[i] *= Math.min(1, i / (sr * 0.002)) * Math.min(1, (length - i) / (sr * 0.1)) / peak
    // The loop is a whole number of samples; playback speed corrects the remaining detuning.
    const made = { buffer, rate: (f * (loop + blend)) / sr }
    this.strings.set(key, made)
    return made
  }
}
const kits = new WeakMap<BaseAudioContext, Kit>()

export class Band {
  private kit: Kit
  private dry: GainNode
  private wet: GainNode

  constructor(private ctx: BaseAudioContext, out: AudioNode) {
    let kit = kits.get(ctx)
    if (!kit) kits.set(ctx, (kit = new Kit(ctx)))
    this.kit = kit
    this.dry = ctx.createGain()
    this.wet = ctx.createGain()
    this.wet.gain.value = 0.22
    const room = ctx.createConvolver()
    room.buffer = kit.room
    this.dry.connect(out)
    this.wet.connect(room).connect(out)
  }

  private out(node: AudioNode, pan: number, echo = true) {
    const p = this.ctx.createStereoPanner()
    p.pan.value = pan
    node.connect(p)
    p.connect(this.dry)
    if (echo) p.connect(this.wet)
  }

  pluck(kind: Plucked, midi: number, t: number, length: number, volume: number) {
    const c = this.ctx, bass = kind === 'bass', { buffer, rate } = this.kit.string(kind, midi)
    const src = c.createBufferSource(), body = c.createBiquadFilter(), gain = c.createGain()
    src.buffer = buffer
    src.playbackRate.value = rate
    body.type = 'peaking'
    body.frequency.value = bass ? 110 : 210
    body.gain.value = 5
    body.Q.value = 0.8
    gain.gain.setValueAtTime(volume, t)
    gain.gain.setTargetAtTime(0, t + length, 0.035)
    src.connect(body).connect(gain)
    this.out(gain, bass ? 0 : -0.28, !bass)
    src.start(t)
    src.stop(t + length + 0.3)
    if (!bass) return
    // Warmth under the string.
    const osc = c.createOscillator(), warm = c.createGain()
    osc.frequency.value = hz(midi)
    warm.gain.setValueAtTime(0, t)
    warm.gain.linearRampToValueAtTime(volume * 0.55, t + 0.012)
    warm.gain.setTargetAtTime(0, t + 0.03, Math.min(0.28, length * 0.5))
    osc.connect(warm)
    this.out(warm, 0, false)
    osc.start(t)
    osc.stop(t + length + 1)
  }

  clarinet(midi: number, t: number, length: number, volume: number, pan = 0.25) {
    const c = this.ctx, f = hz(midi), end = t + Math.max(0.07, length)
    const osc = c.createOscillator(), tone = c.createBiquadFilter(), gain = c.createGain()
    osc.setPeriodicWave(this.kit.reed)
    osc.frequency.setValueAtTime(f * 0.985, t)
    osc.frequency.setTargetAtTime(f, t, 0.018)
    tone.type = 'lowpass'
    tone.Q.value = 0.4
    tone.frequency.setValueAtTime(f * 1.6, t)
    tone.frequency.linearRampToValueAtTime(Math.min(5200, f * 4.5), t + 0.07)
    tone.frequency.setTargetAtTime(f * 3, t + 0.07, 0.3)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + 0.035)
    gain.gain.setTargetAtTime(volume * 0.78, t + 0.035, 0.18)
    gain.gain.setTargetAtTime(0, end - 0.02, 0.028)
    if (length > 0.4) {
      const vibrato = c.createOscillator(), depth = c.createGain()
      vibrato.frequency.value = 5.1
      depth.gain.setValueAtTime(0, t + 0.22)
      depth.gain.linearRampToValueAtTime(f * 0.006, t + 0.55)
      vibrato.connect(depth).connect(osc.frequency)
      vibrato.start(t)
      vibrato.stop(end + 0.3)
    }
    osc.connect(tone).connect(gain)
    this.out(gain, pan)
    osc.start(t)
    osc.stop(end + 0.3)
    this.hiss(t, 0.09, volume * 0.1, f * 3, { pan, attack: 0.01 })
  }

  /** Three reeds slightly out of tune with each other, which gives the musette its shimmer. */
  accordion(midi: number, t: number, length: number, volume: number, pan = 0.2) {
    const c = this.ctx, f = hz(midi), end = t + Math.max(0.07, length)
    const tone = c.createBiquadFilter(), gain = c.createGain()
    tone.type = 'lowpass'
    tone.Q.value = 0.3
    tone.frequency.value = Math.min(4600, f * 5)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume * 0.42, t + 0.03)
    // The bellows push a little into longer notes.
    gain.gain.linearRampToValueAtTime(volume * (length > 0.4 ? 0.5 : 0.4), Math.max(t + 0.04, end - 0.03))
    gain.gain.setTargetAtTime(0, end - 0.02, 0.022)
    for (const cents of [-11, 0, 10]) {
      const osc = c.createOscillator()
      osc.setPeriodicWave(this.kit.bellows)
      osc.frequency.value = f
      osc.detune.value = cents
      osc.connect(tone)
      osc.start(t)
      osc.stop(end + 0.25)
    }
    tone.connect(gain)
    this.out(gain, pan)
  }

  /** Filtered noise: brushes, shaker, claps and breath. */
  hiss(t: number, length: number, volume: number, freq: number, { type = 'bandpass' as BiquadFilterType, pan = 0, attack = 0.002 } = {}) {
    const c = this.ctx, src = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain()
    src.buffer = this.kit.noise
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = 0.7
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    src.connect(filter).connect(gain)
    this.out(gain, pan)
    src.start(t, Math.random())
    src.stop(t + length + 0.02)
  }
  knock(t: number, freq: number, volume: number, length: number, slideTo = freq * 0.94, pan = 0.1) {
    const c = this.ctx, osc = c.createOscillator(), gain = c.createGain()
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(slideTo, t + length)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(gain)
    this.out(gain, pan)
    osc.start(t)
    osc.stop(t + length + 0.02)
  }
  drum(t: number, volume: number) { this.knock(t, 95, volume, 0.16, 46, 0) }
  sweep(t: number, length: number, volume: number) { this.hiss(t, length, volume, 3300, { pan: 0.3, attack: length * 0.45 }) }
  tap(t: number, volume: number) { this.hiss(t, 0.11, volume, 4200, { pan: 0.3 }) }
}
