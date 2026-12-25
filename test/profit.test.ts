/** Compares the three grown venues, so that no new one is a step back for the purse. */
import { expect, it } from 'vitest'
import { BISTRO_STOCK_IDS, BISTRO_STOCK_PRICE, DISH_IDS } from '../src/bistro/content'
import { grownBistro } from '../src/bistro/save'
import { portionOf, RECIPE_IDS, STOCK_IDS, STOCK_PRICE, UPGRADE_IDS, UPGRADES, type RecipeId, type Tier } from '../src/game/content'
import { newBurgers } from '../src/game/save'
import { KINDS, SUSHI_STOCK_IDS, SUSHI_UPGRADE_IDS, SUSHI_UPGRADES } from '../src/sushi/content'
import { newSushi } from '../src/sushi/save'
import { SushiShift } from '../src/sushi/shift'
import { playIn } from './bistroPlayer'
import { playShift } from './burgerPlayer'
import { PEOPLE, worth, type Person } from './journey'
import { seeded } from './seeded'
import { play } from './sushiPlayer'

/** Set to true to see the numbers. */
const SHOW = false
const SHIFTS = 60
const average = (shift: (n: number) => number) => Array.from({ length: SHIFTS }, (_, i) => shift(i + 1)).reduce((a, b) => a + b, 0) / SHIFTS
/** What the ingredients gone from the stock cost. */
const used = <K extends string>(ids: readonly K[], price: Record<K, number>, before: Record<K, number>, after: Record<K, number>) =>
  ids.reduce((sum, i) => sum + (before[i] - after[i]) * price[i], 0)

/** Coins of one shift after ingredients and fines, with everything learned, bought and hired. */
const burgers = (who: Person, tier: Tier) => average(n => {
  const save = newBurgers(), menu: RecipeId[] = ['farmburger', 'mushroomburger', 'fishburger', 'milkshake']
  save.shifts = 20
  save.cooks = ['farmburger', 'mushroomburger']
  for (const r of RECIPE_IDS) Object.assign(save.recipes[r], { owned: true, onMenu: menu.includes(r), tier, unlocked: 4 })
  for (const u of UPGRADE_IDS) save.upgrades[u] = UPGRADES[u].length
  for (const r of menu) for (const i of portionOf(r)) save.stock[i] = 200
  const before = { ...save.stock }, { earned, waste } = playShift(save, PEOPLE[who].delay, n * 97, 1)
  return earned - waste - used(STOCK_IDS, STOCK_PRICE, before, save.stock)
})
const bistro = (who: Person, tier: Tier) => average(n => {
  const save = grownBistro()
  for (const d of DISH_IDS) Object.assign(save.stars[d], { tier, unlocked: 4 })
  for (const i of BISTRO_STOCK_IDS) save.stock[i] = 200
  const before = { ...save.stock }, { earned, waste } = playIn(save, PEOPLE[who].delay, n * 97)
  return earned - waste - used(BISTRO_STOCK_IDS, BISTRO_STOCK_PRICE, before, save.stock)
})
const sushi = (who: Person, tier: Tier) => average(n => {
  const save = newSushi()
  save.kinds = [...KINDS]
  for (const u of SUSHI_UPGRADE_IDS) save.upgrades[u] = SUSHI_UPGRADES[u].length
  for (const k of KINDS) Object.assign(save.stars[k], { tier, unlocked: 4 })
  for (const i of SUSHI_STOCK_IDS) save.stock[i] = 200
  const before = worth(save)
  play(new SushiShift(save, seeded(n)), PEOPLE[who].habits, seeded(n + 500))
  return worth(save) - before
})

it.each([['beginner', 2], ['skilled', 4]] as [Person, Tier][])('each next grown venue earns a %s about as much as the one before, or slightly more', (who, tier) => {
  const [first, second, third] = [burgers, bistro, sushi].map(f => f(who, tier))
  if (SHOW) console.log(who, first, second, third)
  for (const [before, next] of [[first, second], [second, third]]) {
    expect(next / before).toBeGreaterThan(0.85)
    expect(next / before).toBeLessThan(1.45)
  }
}, 30_000)
