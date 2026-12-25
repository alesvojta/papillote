/** Plays the game with a simulated person, to catch balance changes that break the pacing. */
import { expect, it } from 'vitest'
import { COOKS, portionOf, RECIPE_IDS, STOCK_IDS, STOCK_PRICE, TIERS, UPGRADE_IDS, UPGRADES, type RecipeId, type Tier } from '../src/game/content'
import { buyBistro, newBurgers, newSave, newSharedBurgers } from '../src/game/save'
import { playShift, restock, spend } from './burgerPlayer'

it.each([
  ['beginner', 1.4, 1, [23, 29]], ['practised player', 0.8, 1, [18, 23]], ['pair of beginners', 1.4, 2, null], ['practised pair', 0.8, 2, null],
] as const)('paces a %s', (name, delay, players, house) => {
  const game = newSave(), save = players > 1 ? newSharedBurgers() : game.venues.burgers
  const log: string[] = []
  let allRecipesAt = 0, houseAt = 0
  const hired: number[] = []
  const first = { served: 0, lost: 0 }
  for (let n = 1; n <= 30; n++) {
    restock(save, players)
    const before = save.coins
    const st = playShift(save, delay, n * 97, players)
    if (n === 1) Object.assign(first, st)
    log.push(`${n}: served ${st.served} lost ${st.lost} ruined ${st.ruined} earned ${st.earned} (bonus ${st.bonus}) coins ${before}→${save.coins}`)
    const { learned, hired: cook } = spend(save, players)
    if (!allRecipesAt && learned) allRecipesAt = n
    if (cook) hired.push(n)
    // The bistro comes after the cooks, who earn the coins for it.
    if (!houseAt && hired.length === COOKS.prices.length && buyBistro(game)) { houseAt = n; game.venue = 'burgers' }
  }
  console.log(name, '\n' + log.join('\n'), '\nall recipes after shift', allRecipesAt, 'cooks hired after', hired.join(), 'house after', houseAt, JSON.stringify(save.upgrades))
  expect(first.served).toBeGreaterThanOrEqual(6)
  expect(allRecipesAt).toBeGreaterThanOrEqual(7)
  // Luck alone moves a beginner between 17 and 21.
  expect(allRecipesAt).toBeLessThanOrEqual(21)
  // The shift after which the player can afford the bistro; a pair has none.
  if (house) expect(houseAt).toBeGreaterThanOrEqual(house[0])
  expect(houseAt).toBeLessThanOrEqual(house?.[1] ?? 0)
})

/** Coins left after paying for ingredients, on average, with everything learnt and bought. */
function lateShift(cooks: RecipeId[], delay: number, tier: Tier) {
  const shifts = 40, menu: RecipeId[] = ['farmburger', 'mushroomburger', 'fishburger', 'milkshake']
  let sum = 0
  for (let n = 1; n <= shifts; n++) {
    const save = newBurgers()
    save.shifts = 20
    for (const r of RECIPE_IDS) Object.assign(save.recipes[r], { owned: true, onMenu: menu.includes(r), tier, unlocked: 4 })
    for (const u of UPGRADE_IDS) save.upgrades[u] = UPGRADES[u].length
    save.cooks = cooks
    for (const r of menu) for (const i of portionOf(r)) save.stock[i] = 200
    const before = { ...save.stock }
    sum += playShift(save, delay, n * 97, 1).earned
    for (const i of STOCK_IDS) sum -= (before[i] - save.stock[i]) * STOCK_PRICE[i]
  }
  return Math.round(sum / shifts)
}
it.each([['beginner', 1.4, 1], ['practised player', 0.8, 1], ['pair of beginners', 1.4, 2]] as const)('ends the shift of a %s neither in a rush nor with nothing to do', (_, delay, players) => {
  let missed = 0, longest = 0
  for (let n = 1; n <= 40; n++) {
    let waiting = 0, empty = 0
    const save = players > 1 ? newSharedBurgers() : newBurgers()
    for (const i of STOCK_IDS) save.stock[i] = 200
    playShift(save, delay, n * 97, players, s => {
      if (s.over) { missed += s.timeLeft > 0 ? 0 : waiting; return }
      waiting = s.orders.length
      empty = waiting || s.timeLeft > 40 ? 0 : empty + 0.05
      longest = Math.max(longest, empty)
    })
  }
  expect(missed / 40).toBeLessThan(0.5)
  expect(longest).toBeLessThan(2)
})
it('makes cooks worth hiring for a beginner as well as for a practised player', () => {
  for (const [name, delay] of [['beginner', 1.4], ['practised player', 0.8]] as const) for (const tier of TIERS) {
    const [none, one, two] = [[], ['farmburger'], ['farmburger', 'mushroomburger']].map(c => lateShift(c as RecipeId[], delay, tier))
    console.log(`${name}, tier ${tier}: alone ${none}, one cook ${one}, two cooks ${two}`)
    expect(one).toBeGreaterThan(none * 0.97)
    expect(two).toBeGreaterThan(none)
  }
})
