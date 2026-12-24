/** Checks that every kind and upgrade of the sushi bar earns back its price, at the time when a person really buys it. */
import { expect, it } from 'vitest'
import { SUSHI_STOCK_IDS, type SushiUpgradeId } from '../src/sushi/content'
import { newSushi, type SushiSave } from '../src/sushi/save'
import { SushiShift } from '../src/sushi/shift'
import { PEOPLE, worth, type Person } from './journey'
import { seeded } from './seeded'
import { buy, goals, play, priceOf, type Goal } from './sushiPlayer'

/** Set to true to see the numbers. */
const SHOW = false
/** Shifts played before and after each purchase. The less it brings, the more of them it takes to tell that from luck. */
const shiftsFor = (g: Goal) => ({ tuna: 40, stools: 40, covers: 200 } as Partial<Record<Goal, number>>)[g] ?? 25
/** Shifts in which a purchase has to pay for itself. In the bistro most take longer. */
const PAYBACK = 40
/** A beginner has no time for a sixth guest, so no price could make the second stool worth it. */
const NOT_WORTH: Record<Person, string[]> = { beginner: ['stools 2'], skilled: [] }

/** What each of these shifts brings after ingredients and fines, with plenty in stock. */
function profits(s: SushiSave, who: Person, shifts: number) {
  return Array.from({ length: shifts }, (_, i) => {
    const save = structuredClone(s)
    for (const x of SUSHI_STOCK_IDS) save.stock[x] = 200
    const before = worth(save)
    play(new SushiShift(save, seeded(i + 1)), PEOPLE[who].habits, seeded(i + 501))
    return worth(save) - before
  })
}

/** The sushi bar right before each purchase, when a person always buys the cheapest thing. */
function purchases() {
  const s = { ...newSushi(), coins: 1e6 }, all: { name: string; goal: Goal; before: SushiSave }[] = []
  for (let goal = goals(s)[0]; goal; goal = goals(s)[0]) {
    const level = s.upgrades[goal as SushiUpgradeId]
    all.push({ name: level === undefined ? goal : `${goal} ${level + 1}`, goal, before: structuredClone(s) })
    buy(s, goal)
  }
  return all
}
for (const who of ['beginner', 'skilled'] as const) for (const { name, goal, before } of purchases()) {
  it.skipIf(NOT_WORTH[who].includes(name))(`pays off for a ${who}: ${name}`, () => {
    const after = structuredClone(before), price = priceOf(before, goal)!, shifts = shiftsFor(goal)
    buy(after, goal)
    const without = profits(before, who, shifts), more = profits(after, who, shifts).map((x, i) => x - without[i])
    const gain = more.reduce((n, x) => n + x, 0) / shifts
    /** Half of the 95 % interval: a smaller gain could be just luck. */
    const noise = 1.96 * Math.sqrt(more.reduce((n, x) => n + (x - gain) ** 2, 0)) / shifts
    if (SHOW) console.log(who, name, price, `${gain.toFixed(0)} ± ${noise.toFixed(0)}`, `pays off in ${(price / gain).toFixed(0)}`)
    expect(gain).toBeGreaterThan(noise)
    expect(price / gain).toBeLessThan(PAYBACK)
  }, 20_000)
}
