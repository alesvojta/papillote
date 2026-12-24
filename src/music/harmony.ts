/** Small sums about pitches that every arrangement needs. */
import type { Chord } from './tunes'

/** Lowest note of a pitch class at or above `from`. */
export const above = (pitch: number, from: number) => from + ((((pitch - from) % 12) + 12) % 12)
export const voicing = (c: Chord, from: number) => c.tones.map(i => above(c.root + i, from)).sort((a, b) => a - b)
export const mix = (a: number, b: number, x: number) => a + (b - a) * x
