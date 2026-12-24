/** Plays the whole way from the burger bar to a grown sushi bar, to catch changes of prices that break the pacing. */
import { describe, expect, it } from 'vitest'
import { newSushi } from '../src/sushi/save'
import { growSushi, journey, type Person, type Route } from './journey'

/** Set to true to see the numbers. */
const SHOW = false
const SEEDS = [0, 1]

/** Shifts between the grown bistro and the sushi bar. Whoever stays in the bistro waits much longer, a beginner over 30 shifts. */
it.each([
  ['beginner', 'burgers', 16], ['beginner', 'turns', 22], ['skilled', 'burgers', 16], ['skilled', 'turns', 16], ['skilled', 'bistro', 18],
] as [Person, Route, number][])('paces a %s who earns the third house in: %s', (who, route, most) => {
  for (const seed of SEEDS) {
    const { at, days, gifts } = journey(who, route, seed)
    if (SHOW) console.log(who, route, seed, JSON.stringify(at), '\n' + days.map((d, i) => `${i + 1}: ${JSON.stringify(d)}`).join('\n'))
    expect(at.sushi - at.bistroGrown).toBeGreaterThanOrEqual(4)
    expect(at.sushi - at.bistroGrown).toBeLessThanOrEqual(most)
    expect(days.length).toBeGreaterThanOrEqual(8)
    expect(days.length).toBeLessThanOrEqual(16)
    // Something new after the first or the second shift, and never a long wait for the next thing.
    expect(days.slice(0, 2).some(d => d.bought.length)).toBe(true)
    for (let i = 0; i + 4 <= days.length; i++) expect(days.slice(i, i + 4).some(d => d.bought.length)).toBe(true)
    expect(gifts).toBe(0)
  }
})

describe('a beginner in the sushi bar', () => {
  it('earns in every one of the first shifts, fines for spoiled plates included', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { days, gifts } = growSushi(newSushi(), 'beginner', { shifts: 5, seed })
      for (const d of days) expect(d.profit).toBeGreaterThan(100)
      expect(gifts).toBe(0)
    }
  })
})
