/** Plays received positions back slightly late, so uneven arrival does not show as jerky walking. */
const DELAY = 100

export class Playback {
  private shots: { at: number; spots: number[] }[] = []
  private offsets: number[] = []

  add(at: number, spots: number[], now: number) {
    if (this.shots.length && at < this.shots.at(-1)!.at) this.reset()
    this.shots = [...this.shots, { at, spots }].slice(-60)
    this.offsets = [...this.offsets, now - at].slice(-60)
  }
  /** Forgets the past, so the picture does not catch up in a rush after an outage. */
  reset() { this.shots = []; this.offsets = [] }

  view(now: number): number[] | null {
    const last = this.shots.at(-1)
    if (!last) return null
    // The fastest recent delivery is the best guess at the difference between the clocks.
    const at = now - Math.min(...this.offsets) - DELAY
    if (at >= last.at) return last.spots
    const i = this.shots.findIndex(s => s.at >= at)
    if (i <= 0) return this.shots[0].spots
    const a = this.shots[i - 1], b = this.shots[i]
    const k = (at - a.at) / (b.at - a.at || 1)
    return a.spots.map((v, n) => v + (b.spots[n] - v) * k)
  }
}
