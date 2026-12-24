import { describe, expect, it } from 'vitest'
import { BISTRO_STOCK_IDS, BISTRO_TIER, BISTRO_UPGRADE_IDS, DISH_IDS, DISHES, LOOKALIKE, PACE, uses } from '../src/bistro/content'
import { bistroUpgradePrice, buyBistroUpgrade, buyDishPortions, canOpenBistro, chooseDishTier, dishCost, dishPortions, grownBistro, learnDish, newBistro, rescueBistro, setupOf, type BistroSave } from '../src/bistro/save'
import type { Tier } from '../src/game/content'
import { BistroShift, doneness, goldBonus, type Party } from '../src/bistro/shift'
import { newMastery } from '../src/game/mastery'
import { isGrown, playIn, restock, spend } from './bistroPlayer'
import { seeded } from './seeded'

type SetupId = 'start' | 'grown'
/** A bistro with plenty of ingredients. */
function ample(setup: SetupId): BistroSave {
  const b = setup === 'grown' ? grownBistro() : newBistro()
  for (const i of BISTRO_STOCK_IDS) b.stock[i] = 99
  return b
}

const run = (s: BistroShift, seconds: number) => { for (let t = 0; t < seconds; t += 0.05) s.tick(0.05) }
/** Packs one dish without a mistake. */
function pack(s: BistroShift, wish: number) {
  s.want(wish)
  while (s.packing?.wish === wish) s.pick(s.packing.items.find(i => !i.picked && uses(s.packing!.dish, i.item))!.id)
}
/** A shift whose first party has the wanted number of guests. */
function withParty(size: number, setup: SetupId = 'start'): [BistroShift, Party] {
  for (let seed = 1; ; seed++) {
    const s = new BistroShift(ample(setup), seeded(seed))
    run(s, 1.2)
    if (s.parties[0]?.wishes.length === size) return [s, s.parties[0]]
  }
}
const takeAll = (s: BistroShift) => s.oven.forEach((p, i) => { if (p && doneness(p) !== 'raw') s.takeOut(i) })

it('a whole table served at once pays both bonuses when it leaves', () => {
  const [s, party] = withParty(2)
  for (const w of party.wishes) pack(s, w.id)
  run(s, 11.2)
  takeAll(s)
  expect(s.ready(party)).toBe(true)
  s.call()
  run(s, 6)
  const sum = party.wishes.reduce((n, w) => n + DISHES[w.dish].price, 0)
  expect(party.bill).toBe(sum + Math.round(sum * (0.3 + PACE.wholeShare)))
  expect(s.coins).toBe(0)
  run(s, PACE.eat)
  expect(s.coins).toBeGreaterThanOrEqual(party.bill)
})
it('the golden bonus holds for 60 % of its time, then fades to nothing', () => {
  const [, party] = withParty(2), time = PACE.gold + 2 * PACE.goldPerGuest
  const at = (left: number) => goldBonus({ ...party, gold: time * left })
  expect(at(1)).toBeCloseTo(0.3)
  expect(at(0.4)).toBeCloseTo(0.3)
  expect(at(0.2)).toBeCloseTo(0.15)
  expect(at(0)).toBe(0)
})
it('writes off what no guest got by closing time, wherever it is', () => {
  const parcel = (id: number) => ({ id, dish: 'salmon' as const, wish: null, baked: 0, price: 32 })
  const close = (coins: number) => {
    const save = { ...ample('start'), coins }, s = new BistroShift(save, seeded(1))
    s.board = parcel(1)
    s.oven[0] = parcel(2)
    s.pass[0] = parcel(3)
    s.timeLeft = 0
    s.tick(0)
    return { coins: save.coins, ruined: s.stats.ruined, waste: s.stats.waste }
  }
  expect(close(100)).toEqual({ coins: 100 - 3 * dishCost('salmon'), ruined: 3, waste: 3 * dishCost('salmon') })
  expect(close(10)).toEqual({ coins: 0, ruined: 3, waste: 10 })
})
it('fines dishes not served by closing time, once even when René carries them, and the others are paid', () => {
  const [s, party] = withParty(2)
  const [first, second] = party.wishes
  first.served = true
  party.bill = 30
  s.rene.carrying = [{ id: 999, dish: second.dish, wish: second.id, baked: 12, price: 32 }]
  s.timeLeft = 0.01
  s.tick(0.05)
  expect(s.over).toBe(true)
  expect(s.stats).toMatchObject({ lost: 1, ruined: 1, earned: 30, waste: dishCost(second.dish) })
})
it('closes as soon as everybody eats and there is no time for another table', () => {
  const [s, party] = withParty(1)
  party.wishes[0].served = true
  party.eating = PACE.eat
  s.timeLeft = 60
  s.tick(0.05)
  expect(s.over).toBe(false)
  s.parties = [party]
  s.timeLeft = 12
  s.tick(0.05)
  expect(s.over).toBe(true)
})
it('serving in parts calms the guests but loses the bonus', () => {
  const [s, party] = withParty(2)
  pack(s, party.wishes[0].id)
  run(s, 12)
  takeAll(s)
  s.call(party.table)
  const before = party.patience
  run(s, 6)
  expect(party.patience).toBeGreaterThan(before)
  expect([party.gold, party.eating]).toEqual([0, null])
})
it('a parcel forgotten in the oven dries out and pays less', () => {
  const [s, party] = withParty(1)
  const { dish, id } = party.wishes[0]
  pack(s, id)
  s.takeOut(0)
  expect(s.oven[0]).not.toBeNull()
  run(s, DISHES[dish].bake + PACE.juicy + 0.2)
  takeAll(s)
  s.call()
  run(s, 6)
  expect(party.bill).toBeLessThanOrEqual(Math.round(DISHES[dish].price * PACE.dryPay * 1.3))
})
it('a dish whose guests left goes to the next ones who order it, or to the bin', () => {
  const [s, party] = withParty(1)
  pack(s, party.wishes[0].id)
  party.patience = 0.01
  run(s, 0.1)
  expect(s.parties).not.toContain(party)
  s.parties = []
  s.oven[0]!.wish = null
  s.oven[0]!.baked = 12
  s.takeOut(0)
  s.tapPlate(0)
  expect(s.pass[0]).toBeNull()
})

/** `delay` = seconds between clicks: a beginner about 1.4, a practised player 0.8. */
function play(setup: SetupId, delay: number, seed: number) {
  return playIn(ample(setup), delay, seed)
}
it.each([['start', 1.4], ['start', 0.8], ['grown', 1.4], ['grown', 0.8]] as const)('paces %s with %s s between clicks', (setup, delay) => {
  const runs = Array.from({ length: 40 }, (_, i) => play(setup, delay, i * 97 + 1))
  const avg = (k: keyof (typeof runs)[number]) => runs.reduce((n, r) => n + r[k], 0) / runs.length
  const a = Object.fromEntries((Object.keys(runs[0]) as (keyof (typeof runs)[number])[]).map(k => [k, Number(avg(k).toFixed(2))]))
  console.log(setup, delay, JSON.stringify(a))
  expect(a.lost).toBeLessThan(a.guests * 0.25)
  expect(a.idle).toBeLessThan(0.45)
})

it('grows from two tables to three with everything bought', () => {
  expect(setupOf(newBistro())).toEqual({ tables: 2, oven: 3, pass: 3, hands: 2, mains: ['salmon', 'vegetables'], dessert: null })
  expect(setupOf(grownBistro())).toEqual({ tables: 3, oven: 4, pass: 4, hands: 3, mains: ['salmon', 'vegetables', 'chicken'], dessert: 'pear' })
})

describe('stars', () => {
  /** A dish being packed at this tier, all four unlocked. */
  function packing(tier: Tier) {
    const save = ample('start')
    for (const d of DISH_IDS) save.stars[d] = { ...newMastery(), tier, unlocked: 4 }
    const s = new BistroShift(save, seeded(3))
    run(s, 1.2)
    s.want(s.parties[0].wishes[0].id)
    return { s, p: s.packing!, steps: DISHES[s.packing!.dish].steps }
  }
  const take = (s: BistroShift, item: string) => s.pick(s.packing!.items.find(i => i.item === item)!.id)
  const slots = (s: BistroShift) => s.packing!.items.map(i => i.slot).join()

  it('ask for the right order at the second and the fourth one', () => {
    for (const tier of [1, 2, 3, 4] as const) {
      const { s, p, steps } = packing(tier)
      expect(take(s, steps[1])).toBe(tier === 1 || tier === 3)
      expect(p.time < p.maxTime).toBe(tier === 2 || tier === 4)
    }
  })
  it('put lookalikes on the table, and never anything twice', () => {
    for (const tier of [1, 2, 3, 4] as const) {
      const { p, steps } = packing(tier), items = p.items.map(i => i.item)
      expect(items).toHaveLength(steps.length + BISTRO_TIER[tier].decoys)
      expect(new Set(items).size).toBe(items.length)
      const twins = new Set(steps.map(i => LOOKALIKE[i]).filter(i => i && !uses(p.dish, i)))
      expect(items.filter(i => twins.has(i)).length).toBeGreaterThanOrEqual(Math.min(twins.size, BISTRO_TIER[tier].lookalikes))
    }
  })
  it('swap ingredients by the clock at the third one and after each pick at the fourth', () => {
    for (const tier of [1, 2, 3, 4] as const) {
      const { s, steps } = packing(tier), before = slots(s)
      run(s, PACE.swapEvery + 0.1)
      expect(slots(s) !== before).toBe(tier === 3)
      const later = slots(s)
      take(s, steps[0])
      expect(slots(s) !== later).toBe(tier === 4)
    }
  })
  it('make the dish dearer, but not after peeking', () => {
    for (const peek of [false, true]) for (const tier of [1, 2, 3, 4] as const) {
      const { s, p, steps } = packing(tier)
      if (peek) s.peek()
      expect(p.peeked).toBe(peek && tier > 2)
      for (const i of steps) take(s, i)
      const made = [s.board, ...s.oven].find(Boolean)!
      expect(made.price).toBe(Math.round(DISHES[p.dish].price * (p.peeked ? 1 : BISTRO_TIER[tier].pay)))
    }
  })
  it('open one after another, and the save learns of it only at the end of the shift', () => {
    const save = ample('start'), s = new BistroShift(save, seeded(3))
    run(s, 1.2)
    const { dish } = s.parties[0].wishes[0]
    expect(chooseDishTier(save, dish, 2)).toBe(false)
    s.stars[dish].progress = 3
    pack(s, s.parties[0].wishes[0].id)
    expect(s.tierUps).toEqual([{ dish, tier: 2 }])
    expect(save.stars[dish]).toEqual(newMastery())
    s.timeLeft = 0
    s.tick(0)
    expect(save.stars[dish]).toEqual({ tier: 1, unlocked: 2, progress: 0 })
    expect([chooseDishTier(save, dish, 3), chooseDishTier(save, dish, 2), chooseDishTier(save, 'pear', 1)]).toEqual([false, true, false])
  })
})

describe('ingredients', () => {
  /** A shift with one table waiting and nothing in stock. */
  function empty(coins: number) {
    const save = { ...newBistro(), coins }
    for (const i of BISTRO_STOCK_IDS) save.stock[i] = 0
    for (let seed = 1; ; seed++) {
      const s = new BistroShift(save, seeded(seed))
      run(s, 1.2)
      if (s.parties[0]?.wishes[0].dish === 'salmon') return { save, s, wish: s.parties[0].wishes[0].id }
    }
  }
  it('are used up by packing, returned when it is left and lost when the time runs out', () => {
    const save = newBistro(), s = new BistroShift(save, seeded(1))
    run(s, 1.2)
    const { id, dish } = s.parties[0].wishes[0], [first] = DISHES[dish].steps
    s.want(id)
    expect(s.stock[first]).toBe(9)
    s.stopPacking()
    expect(s.stock[first]).toBe(10)
    s.want(id)
    run(s, 13)
    expect([s.packing, s.stock[first], save.stock[first]]).toEqual([null, 9, 10])
    s.timeLeft = 0
    s.tick(0)
    expect(save.stock[first]).toBe(9)
  })
  it('that ran out cost three times as much, and the oven and the bell go on meanwhile', () => {
    const { save, s, wish } = empty(100)
    s.want(wish)
    expect(s.packing).toMatchObject({ missing: DISHES.salmon.steps, items: [] })
    s.oven[0] = { id: 999, dish: 'vegetables', wish: null, baked: 0, price: 32 }
    run(s, 20)
    expect(s.packing).not.toBeNull()
    s.takeOut(0)
    expect(s.pass[0]?.id).toBe(999)
    s.buyMissing()
    expect(s.packing).toMatchObject({ missing: [], dish: 'salmon' })
    expect(s.purse).toBe(100 - 3 * dishCost('salmon'))
    s.buyMissing()
    pack(s, wish)
    expect(s.stock.salmon).toBe(0)
    expect(save.coins).toBe(100)
    const ordered = s.parties.flatMap(p => p.wishes)
    s.timeLeft = 0
    s.tick(0)
    // No table got its order; the vegetables on the pass are meant for one of them.
    expect(save.coins).toBe(100 - 3 * dishCost('salmon') - ordered.reduce((sum, w) => sum + dishCost(w.dish), 0))
  })
  it('that nobody can pay for leave the dish to be closed, and the rest of the plan stays', () => {
    const { s, wish } = empty(5)
    s.want(wish)
    s.buyMissing()
    expect(s.drain().at(-1)).toEqual({ type: 'refused', why: 'noMoney' })
    s.stopPacking()
    expect([s.packing, s.purse, s.stock.salmon]).toEqual([null, 5, 0])
  })
})

describe('the break', () => {
  it('sells dishes, upgrades and ingredients only for the coins of the bistro', () => {
    const b = { ...newBistro(), coins: 0 }
    expect([learnDish(b, 'chicken'), buyBistroUpgrade(b, 'oven'), buyDishPortions(b, 'salmon', 1)]).toEqual([false, false, false])
    b.coins = DISHES.chicken.cost + bistroUpgradePrice(b, 'oven')! + dishCost('chicken') * 5
    expect([buyDishPortions(b, 'pear', 1), learnDish(b, 'chicken'), learnDish(b, 'chicken'), buyBistroUpgrade(b, 'oven'), buyBistroUpgrade(b, 'oven'), buyDishPortions(b, 'chicken', 5)])
      .toEqual([false, true, false, true, false, true])
    expect(b).toMatchObject({ coins: 0, recipes: ['salmon', 'vegetables', 'chicken'], upgrades: { oven: 1 } })
    expect(dishPortions(b.stock, 'chicken')).toBe(5)
  })
  it('leads to the grown bistro by buying everything', () => {
    const b = { ...newBistro(), coins: 1e6 }
    for (const d of DISH_IDS) learnDish(b, d)
    for (const u of BISTRO_UPGRADE_IDS) while (buyBistroUpgrade(b, u));
    expect(setupOf(b)).toEqual(setupOf(grownBistro()))
  })
  it('helps a player without coins and ingredients, but nobody else', () => {
    const b = { ...newBistro(), coins: 3 }
    expect(rescueBistro(b)).toBe(0)
    for (const i of BISTRO_STOCK_IDS) b.stock[i] = 0
    expect(canOpenBistro(b)).toBe(false)
    expect(rescueBistro(b)).toBe(72)
    expect(buyDishPortions(b, 'salmon', 5) && buyDishPortions(b, 'vegetables', 5)).toBe(true)
    expect([canOpenBistro(b), b.coins, rescueBistro(b)]).toEqual([true, 0, 0])
  })
  it('lets only as many guests sit together as René can serve at once', () => {
    for (const tray of [0, 1]) {
      const b = ample('start')
      b.upgrades.tray = tray
      let most = 0
      for (let seed = 1; seed < 30; seed++) { const s = new BistroShift(b, seeded(seed)); run(s, 1.2); most = Math.max(most, s.parties[0]?.wishes.length ?? 0) }
      expect(most).toBe(2 + tray)
    }
  })
})

it.each([['beginner', 1.4, 2], ['practised player', 0.8, 4]] as const)('paces 25 shifts of a %s from the first table to the grown bistro', (name, delay, most) => {
  const b = newBistro(), log: string[] = []
  let grown = 0, first = 0, gifts = 0
  for (let n = 1; n <= 25; n++) {
    if (restock(b)) gifts++
    expect(canOpenBistro(b)).toBe(true)
    const st = playIn(b, delay, n * 97)
    const bought = spend(b, most)
    if (bought.length && !first) first = n
    if (!grown && isGrown(b)) grown = n
    log.push(`${n}: guests ${st.guests} lost ${st.lost} earned ${st.earned} emergency ${st.emergency} idle ${st.idle.toFixed(2)} coins ${b.coins} ${bought}`)
  }
  console.log(name, '\n' + log.join('\n'), '\ngrown after', grown, 'gifts', gifts)
  expect(gifts).toBe(0)
  expect(first).toBeLessThanOrEqual(2)
  expect(grown).toBeGreaterThanOrEqual(6)
  expect(grown).toBeLessThanOrEqual(20)
})
