/** Synthesised acoustic instruments: plucked strings, clarinet, accordion, mallets, brushes, wooden knocks and the Japanese instruments of the sushi bar. */
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
type Plucked = 'bass' | 'guitar'
type Silk = 'koto' | 'shamisen'
type Pipe = 'shakuhachi' | 'fue'
type Mallet = 'marimba' | 'vibes'
/** `from`: semitones the pitch starts away and slides in. `push`: semitones the left hand briefly presses the string up. */
export interface SilkOptions { pan?: number; from?: number; push?: number }
/** `grace`: a pitch touched for a moment before the note. */
export interface PipeOptions { pan?: number; grace?: number }

const STRINGS = {
  // Silk strings over a long hollow body, plucked by ivory picks near the bridge: bright start, long clean ring.
  koto: { seconds: 2.6, ring: 3.4, blend: 0.3, at: 0.11, slope: 0.75, pick: 0.16, skin: 0, buzz: 0 },
  // A big plectrum hits the string and the skin below at once: a dry snap, a short tone and a buzzing low bridge.
  shamisen: { seconds: 1.1, ring: 0.95, blend: 0.24, at: 0.1, slope: 0.7, pick: 0.24, skin: 0.36, buzz: 0.3 },
}
const PIPES = {
  // Bamboo flute blown over an edge: nearly pure tone in a lot of breath, slides into notes, slow wide vibrato.
  shakuhachi: { waves: [0, 1, 0.24, 0.13, 0.04, 0.02], breath: 0.5, scoop: 1.1, glide: 0.045, attack: 0.055, vibrato: 4.7, depth: 0.011 },
  // Small festival flute: clear and piercing, quick grace notes, faster vibrato.
  fue: { waves: [0, 1, 0.4, 0.16, 0.08, 0.03], breath: 0.22, scoop: 0.35, glide: 0.02, attack: 0.022, vibrato: 5.9, depth: 0.007 },
}
// Partials as [multiple of the pitch, strength, seconds to fade at A4]; a bar rings longer the lower it is.
const MALLETS: Record<Mallet, { partials: number[][]; tremolo: number }> = {
  marimba: { partials: [[1, 1, 0.34], [3.93, 0.2, 0.09], [9.2, 0.05, 0.03]], tremolo: 0 },
  vibes: { partials: [[1, 1, 0.95], [4, 0.13, 0.4], [10, 0.025, 0.06]], tremolo: 0.22 },
}
/** Always the same "random" numbers, so that a string sounds the same after every start. */
const dice = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31 - 1
const peakOf = (data: Float32Array) => data.reduce((peak, x) => Math.max(peak, Math.abs(x)), 0)

/** Sounds computed once for an audio context and shared by every band in it. */
class Kit {
  readonly noise: AudioBuffer
  readonly room: AudioBuffer
  readonly reed: PeriodicWave
  readonly bellows: PeriodicWave
  private strings = new Map<string, { buffer: AudioBuffer; rate: number }>()
  private pipes = new Map<Pipe, PeriodicWave>()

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

  /** Like `string`, but the loop starts from chosen harmonics, so every string has the same colour. */
  silk(kind: Silk, midi: number) {
    const key = kind + midi
    const known = this.strings.get(key)
    if (known) return known
    const { seconds, ring, at, slope, pick, skin, buzz } = STRINGS[kind], sr = this.ctx.sampleRate, f = hz(midi)
    // The filter in the loop is applied once a period; high strings need a lighter one to ring at all.
    const blend = STRINGS[kind].blend * Math.min(1, 300 / f), loop = Math.floor(sr / f - blend), length = Math.floor(sr * seconds)
    const buffer = this.ctx.createBuffer(1, length, sr), d = buffer.getChannelData(0), random = dice(midi * 7919 + kind.length)
    for (let k = 1; k < loop / 2 && k * f < 11000; k++) {
      // A string plucked at a tenth of its length lacks every tenth harmonic.
      const strength = Math.abs(Math.sin(Math.PI * k * at)) / k ** slope, phase = Math.PI * random()
      for (let i = 0; i < loop; i++) d[i] += strength * Math.sin((2 * Math.PI * k * i) / loop + phase)
    }
    // Shorter strings fade sooner.
    const decay = 0.001 ** (1 / (f * ring * (330 / f) ** 0.35))
    for (let i = loop; i < length; i++) d[i] = decay * ((1 - blend) * d[i - loop] + blend * (i > loop ? d[i - loop - 1] : d[loop - 1]))
    const swing = peakOf(d)
    let low = 0
    for (let i = 0; i < length; i++) {
      const s = i / sr
      let x = d[i] / swing
      if (buzz) {
        // The string touching the neck adds a rattle that lives only while it swings widely.
        const rattle = Math.tanh(7 * x)
        low += 0.25 * (rattle - low)
        x += buzz * (rattle - low) * Math.min(1, Math.abs(x) * 3)
      }
      x += pick * random() * Math.exp(-s / 0.004) + skin * Math.sin(2 * Math.PI * 205 * s) * Math.exp(-s / 0.022)
      d[i] = x * Math.min(1, s / 0.0012) * Math.min(1, (length - i) / (sr * 0.15))
    }
    const peak = peakOf(d)
    for (let i = 0; i < length; i++) d[i] /= peak
    const made = { buffer, rate: (f * (loop + blend)) / sr }
    this.strings.set(key, made)
    return made
  }
  pipe(kind: Pipe): PeriodicWave {
    const { waves } = PIPES[kind], wave = this.pipes.get(kind) ?? this.ctx.createPeriodicWave(new Float32Array(waves.length), new Float32Array(waves))
    this.pipes.set(kind, wave)
    return wave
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

  /** Bars of wood (marimba) or metal (vibraphone) struck with soft sticks. */
  mallet(kind: Mallet, midi: number, t: number, length: number, volume: number, pan = 0.22) {
    const c = this.ctx, f = hz(midi), { partials, tremolo } = MALLETS[kind], slower = (440 / f) ** 0.6
    // The marimba rings on, the vibraphone is damped by its pedal.
    const damp = t + (kind === 'vibes' ? Math.max(0.3, length) : 2), stop = Math.min(damp + 0.5, t + 5 * partials[0][2] * slower), out = c.createGain()
    out.gain.setValueAtTime(1, t)
    out.gain.setTargetAtTime(0, damp, 0.09)
    for (const [ratio, strength, fade] of partials) {
      if (f * ratio > 9000) continue
      const osc = c.createOscillator(), gain = c.createGain()
      osc.frequency.value = f * ratio
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(volume * strength, t + 0.004)
      gain.gain.setTargetAtTime(0, t + 0.004, fade * slower)
      osc.connect(gain).connect(out)
      osc.start(t)
      osc.stop(stop)
    }
    if (tremolo) {
      // The slowly turning discs under the bars.
      const motor = c.createOscillator(), depth = c.createGain()
      motor.frequency.value = 4.4
      depth.gain.value = tremolo
      motor.connect(depth).connect(out.gain)
      motor.start(t)
      motor.stop(stop)
    }
    this.out(out, pan)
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
  /** Snap of the fingers. */
  snap(t: number, volume: number) {
    this.hiss(t, 0.07, volume, 2300, { pan: -0.15 })
    this.hiss(t + 0.009, 0.04, volume * 0.5, 3600, { pan: -0.15 })
  }
  tap(t: number, volume: number) { this.hiss(t, 0.11, volume, 4200, { pan: 0.3 }) }

  private silk(kind: Silk, midi: number, t: number, length: number, volume: number, { pan = 0, from = 0, push = 0 }: SilkOptions) {
    const c = this.ctx, { buffer, rate } = this.kit.silk(kind, midi), koto = kind === 'koto', end = t + length
    const src = c.createBufferSource(), body = c.createBiquadFilter(), gain = c.createGain(), at = (semis: number) => rate * 2 ** (semis / 12)
    src.buffer = buffer
    src.playbackRate.setValueAtTime(at(from), t)
    if (from) src.playbackRate.setTargetAtTime(rate, t + 0.035, 0.022)
    if (push) {
      src.playbackRate.setTargetAtTime(at(push), t + 0.16, 0.025)
      src.playbackRate.setTargetAtTime(rate, t + 0.28, 0.035)
    }
    body.type = 'peaking'
    body.frequency.value = koto ? 330 : 1250
    body.gain.value = koto ? 4 : 5
    body.Q.value = 0.8
    gain.gain.setValueAtTime(volume, t)
    gain.gain.setTargetAtTime(0, end, koto ? 0.11 : 0.045)
    src.connect(body).connect(gain)
    this.out(gain, pan)
    src.start(t)
    src.stop(end + (koto ? 0.8 : 0.35))
  }
  koto(midi: number, t: number, length: number, volume: number, options?: SilkOptions) { this.silk('koto', midi, t, length, volume, { pan: 0.18, ...options }) }
  shamisen(midi: number, t: number, length: number, volume: number, options?: SilkOptions) { this.silk('shamisen', midi, t, length, volume, { pan: -0.3, ...options }) }

  private blow(kind: Pipe, midi: number, t: number, length: number, volume: number, { pan = 0, grace }: PipeOptions) {
    const c = this.ctx, f = hz(midi), { breath, scoop, glide, attack, vibrato, depth } = PIPES[kind], end = t + Math.max(0.09, length), stop = end + 0.35
    const osc = c.createOscillator(), tone = c.createGain(), gain = c.createGain()
    osc.setPeriodicWave(this.kit.pipe(kind))
    osc.frequency.setValueAtTime(grace ? hz(grace) : f * 2 ** (-scoop / 12), t)
    osc.frequency.setTargetAtTime(f, grace ? t + 0.055 : t, grace ? 0.007 : glide)
    // Breath: a puff at the start, then a whisper around the tone.
    const air = c.createBufferSource(), edge = c.createBiquadFilter(), wind = c.createGain()
    air.buffer = this.kit.noise
    air.loop = true
    edge.type = 'bandpass'
    edge.frequency.value = Math.min(5200, f * 2.1)
    edge.Q.value = 1.1
    wind.gain.setValueAtTime(breath, t)
    wind.gain.setTargetAtTime(breath * 0.3, t + 0.03, 0.06)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + attack)
    gain.gain.setTargetAtTime(volume * 0.8, t + attack, 0.2)
    gain.gain.setTargetAtTime(0, end - 0.03, 0.035)
    if (length > 0.45) {
      // The head shakes: pitch and loudness sway together, wider and wider.
      const sway = c.createOscillator()
      sway.frequency.value = vibrato
      for (const [amount, to] of [[f * depth, osc.frequency], [0.16, tone.gain]] as const) {
        const width = c.createGain()
        // A gain starts at 1: without this the sway would tear the start of the note apart.
        width.gain.value = 0
        width.gain.setValueAtTime(0, t + 0.2)
        width.gain.linearRampToValueAtTime(amount, t + Math.max(0.6, Math.min(1.2, length)))
        sway.connect(width).connect(to)
      }
      sway.start(t)
      sway.stop(stop)
    }
    osc.connect(tone).connect(gain)
    air.connect(edge).connect(wind).connect(gain)
    this.out(gain, pan)
    osc.start(t)
    osc.stop(stop)
    air.start(t, Math.random())
    air.stop(stop)
  }
  shakuhachi(midi: number, t: number, length: number, volume: number, options?: PipeOptions) { this.blow('shakuhachi', midi, t, length, volume, { pan: -0.12, ...options }) }
  fue(midi: number, t: number, length: number, volume: number, options?: PipeOptions) { this.blow('fue', midi, t, length, volume, { pan: 0.15, ...options }) }

  /** Big barrel drum: the skin drops in pitch, a second mode and the slap of the stick on top. */
  taiko(t: number, volume: number, pan = 0) {
    this.knock(t, 98, volume, 0.95, 64, pan)
    this.knock(t, 176, volume * 0.42, 0.3, 124, pan)
    this.hiss(t, 0.045, volume * 0.3, 420, { type: 'lowpass', pan })
  }
  /** Small tightly laced drum. */
  shime(t: number, volume: number, pan = 0.25) {
    this.knock(t, 415, volume, 0.11, 360, pan)
    this.hiss(t, 0.05, volume * 0.55, 1900, { pan })
  }
  /** Two hardwood sticks struck together (hyoshigi); also the rim of the big drum. */
  clack(t: number, volume: number, pan = -0.15) {
    this.knock(t, 1930, volume, 0.07, 1915, pan)
    this.knock(t, 2870, volume * 0.55, 0.04, 2850, pan)
    this.hiss(t, 0.012, volume * 0.5, 4200, { pan })
  }
  /** Small brass gong held in the hand (kane); damped by the palm when `ring` is short. */
  kane(t: number, volume: number, ring = 0.3, pan = -0.35) {
    for (const [f, part, fade] of [[1780, 1, 1], [2890, 0.6, 0.7], [4350, 0.4, 0.45]]) this.knock(t, f, volume * part, ring * fade, f * 0.999, pan)
  }
  /** Glass wind chime (furin). */
  chime(t: number, volume: number, pan = 0.35) {
    for (const [f, part, fade] of [[2093, 1, 1.5], [5650, 0.3, 0.6]]) this.knock(t, f, volume * part, fade, f, pan)
  }
}
