import { describe, expect, it } from 'vitest'
import { beltPoint, PACE, ROLLS, SETUPS, type Kind, type SetupId } from '../src/sushi/content'
import { SushiShift } from '../src/sushi/shift'
import { seeded } from './seeded'

const STEP = 0.02
/** Set to true to see the numbers. */
const SHOW = false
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
  const s = new SushiShift(SETUPS[setup], seeded(1))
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
  const s = new SushiShift(SETUPS.start, seeded(3))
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
  const s = new SushiShift(SETUPS.start, seeded(3))
  run(s, 1)
  ;(s as unknown as { nextIn: number }).nextIn = 1e9
  s.guests[0].wants = ['salmon', 'cucumber']
  slice(s, 'salmon')
  run(s, 70)
  expect(s.coins).toBe(ROLLS.salmon.price)
  expect(s.stats.lost).toBe(1)
})

/** How a person plays: `aim` is the spread of taps in seconds, `think` the pause before choosing a roll. */
const PLAYERS = { beginner: { aim: 0.11, think: 1.6 }, skilled: { aim: 0.05, think: 0.6 } }
function play(setup: SetupId, who: keyof typeof PLAYERS, seed: number) {
  const s = new SushiShift(SETUPS[setup], seeded(seed)), rng = seeded(seed + 500), { aim, think } = PLAYERS[who]
  const normal = () => (rng() + rng() + rng() + rng() - 2) * 1.73
  let wait = think, off = normal() * aim, busy = 0, full = 0, ticks = 0
  while (!s.over) {
    s.tick(STEP)
    ticks++
    if (s.waiting.length) full++
    if (s.roll) {
      busy++
      wait = think
      const r = s.roll, m = r.marks.filter(m => m.cut === null).sort((a, b) => a.at - b.at)
      const at = r.way > 0 ? m[0].at : m[m.length - 1].at, past = (r.knife - at) * r.way * ROLLS[r.kind].sweep
      if (past >= off && r.pause === 0) { s.cut(); off = normal() * aim }
    } else if ((wait -= STEP) < 0) {
      // Whatever is wanted now or soon and is not on the belt.
      const need = (k: Kind) => s.guests.reduce((n, g) => n + (s.craving(g) === k ? 1.5 : 0) + (s.later(g) === k ? 1 : 0), 0) - s.belt.filter(p => p?.kind === k && !p.last).length
      const best = [...s.setup.kinds].sort((a, b) => need(b) - need(a))[0]
      if (need(best) > 0.5) s.choose(best)
    }
  }
  return { ...s.stats, busy: busy / ticks, full: full / ticks }
}
const average = (setup: SetupId, who: keyof typeof PLAYERS) => {
  const all = Array.from({ length: 30 }, (_, i) => play(setup, who, i + 1))
  return Object.fromEntries(Object.keys(all[0]).map(k => [k, Math.round(all.reduce((n, x) => n + x[k as keyof typeof x], 0) / all.length * 100) / 100])) as ReturnType<typeof play>
}
describe('simulated players', () => {
  for (const setup of ['start', 'grown'] as const) it(`skill pays off: ${setup}`, () => {
    const beginner = average(setup, 'beginner'), skilled = average(setup, 'skilled')
    if (SHOW) console.log(setup, { beginner, skilled })
    expect(skilled.earned).toBeGreaterThan(beginner.earned * 1.05)
    expect(beginner.whole).toBeGreaterThan(beginner.guests / 3)
  })
})
