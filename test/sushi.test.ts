import { describe, expect, it } from 'vitest'
import { beltPoint, PACE, ROLLS, type Kind } from '../src/sushi/content'
import { grownSushi, newSushi } from '../src/sushi/save'
import { SushiShift } from '../src/sushi/shift'
import { seeded } from './seeded'
import { play, PLAYERS, STEP } from './sushiPlayer'

/** Set to true to see the numbers. */
const SHOW = false
type SetupId = 'start' | 'grown'
/** The only place where the tests set up a shift. */
const open = (setup: SetupId, seed: number) => new SushiShift(setup === 'grown' ? grownSushi() : newSushi(), seeded(seed))
const run = (s: SushiShift, seconds: number) => { for (let t = 0; t < seconds; t += STEP) s.tick(STEP) }
/** Cuts the whole roll, precisely or far from every mark. */
function slice(s: SushiShift, kind: Kind, well = true) {
  s.choose(kind)
  while (s.roll) {
    s.tick(STEP)
    const near = Math.min(...s.roll.marks.filter(m => m.cut === null).map(m => Math.abs(m.at - s.roll!.knife)))
    if (s.roll.pause === 0 && (well ? near < 0.01 : near > 0.06 && near < 0.1)) s.cut()
  }
}
const empty = (setup: SetupId = 'start') => {
  const s = open(setup, 1)
  ;(s as unknown as { nextIn: number }).nextIn = 1e9
  return s
}

it('the belt is a closed loop without jumps', () => {
  for (let i = 0; i < 1000; i++) {
    const a = beltPoint(i / 1000), b = beltPoint((i + 1) / 1000)
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(2)
  }
})
it('one roll makes four plates, and each bad cut one crooked plate', () => {
  const good = empty(), bad = empty()
  slice(good, 'salmon')
  slice(bad, 'salmon', false)
  expect(good.belt.filter(p => p && !p.crooked)).toHaveLength(4)
  expect(bad.belt.filter(p => p?.crooked)).toHaveLength(3)
})
it('a second tap right after a cut does nothing', () => {
  const s = empty()
  s.choose('salmon')
  run(s, 0.5)
  s.cut()
  s.cut()
  expect(s.roll!.marks.filter(m => m.cut !== null)).toHaveLength(1)
})
it('plates nobody takes disappear after three laps', () => {
  const s = empty()
  slice(s, 'cucumber')
  run(s, PACE.lap * 2.5)
  expect(s.belt.filter(p => p?.last)).toHaveLength(4)
  run(s, PACE.lap * 0.8)
  expect(s.belt.filter(Boolean)).toHaveLength(0)
  expect(s.stats.spoiled).toBe(4)
})
it('a plate on its last lap still passes every guest', () => {
  const s = empty('grown')
  slice(s, 'cucumber')
  const plate = s.belt.find(Boolean)!
  while (!plate.last) s.tick(STEP)
  const from = s.turn
  while (s.belt.includes(plate)) s.tick(STEP)
  expect(s.turn - from).toBeCloseTo(1, 2)
})
it('with a full belt plates wait and nothing else can be cut', () => {
  const s = empty()
  for (let i = 0; i < 4; i++) slice(s, 'cucumber')
  expect(s.belt.every(Boolean)).toBe(true)
  expect(s.waiting).toHaveLength(4)
  s.choose('salmon')
  expect(s.roll).toBeNull()
  expect(s.next).toBe('salmon')
})
it('a guest takes only what they crave, in order, and pays a bonus for a whole stack', () => {
  const s = open('start', 3)
  run(s, 1)
  const g = s.guests[0]
  ;(s as unknown as { nextIn: number }).nextIn = 1e9
  g.wants = ['salmon', 'cucumber']
  slice(s, 'cucumber')
  run(s, 3)
  expect(g.plate).toBeNull()
  slice(s, 'salmon')
  run(s, 50)
  expect(s.guests).toHaveLength(0)
  const sum = ROLLS.salmon.price + ROLLS.cucumber.price
  expect(s.coins).toBe(sum + Math.round(sum * PACE.stackBonus * 2))
})
it('an impatient guest pays only for what they ate', () => {
  const s = open('start', 3)
  run(s, 1)
  ;(s as unknown as { nextIn: number }).nextIn = 1e9
  s.guests[0].wants = ['salmon', 'cucumber']
  slice(s, 'salmon')
  run(s, 70)
  expect(s.coins).toBe(ROLLS.salmon.price)
  expect(s.stats.lost).toBe(1)
})

const average = (setup: SetupId, who: keyof typeof PLAYERS) => {
  const all = Array.from({ length: 60 }, (_, i) => play(open(setup, i + 1), PLAYERS[who], seeded(i + 501)))
  return Object.fromEntries(Object.keys(all[0]).map(k => [k, Math.round(all.reduce((n, x) => n + x[k as keyof typeof x], 0) / all.length * 100) / 100])) as ReturnType<typeof play>
}
describe('simulated players', () => {
  for (const setup of ['start', 'grown'] as const) it(`skill pays off: ${setup}`, () => {
    const beginner = average(setup, 'beginner'), skilled = average(setup, 'skilled')
    if (SHOW) console.log(setup, { beginner, skilled })
    expect(skilled.earned).toBeGreaterThan(beginner.earned * 1.05)
    // Even a beginner makes most guests happy at the start; the grown bar may be too much for them.
    expect(beginner.whole).toBeGreaterThan((beginner.whole + beginner.lost) * (setup === 'start' ? 0.75 : 0.5))
  })
  it('the skilled one does about as well as the user did', () => {
    // The user's shift in the grown bar on 2026-12-24: 80 plates, 24 happy guests, 3 lost, 3 crooked, 8 spoiled, 1658 coins.
    const { plates, whole, lost, crooked, spoiled, earned } = average('grown', 'skilled')
    expect(Math.abs(plates / 80 - 1)).toBeLessThan(0.1)
    expect(Math.abs(earned / 1658 - 1)).toBeLessThan(0.1)
    expect(Math.abs(whole / 24 - 1)).toBeLessThan(0.2)
    for (const few of [lost, crooked]) {
      expect(few).toBeGreaterThan(1)
      expect(few).toBeLessThan(8)
    }
    expect(spoiled).toBeLessThan(18)
  })
})
