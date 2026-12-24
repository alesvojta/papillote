import { describe, expect, it } from 'vitest'
import { BISTRO_STOCK_IDS, BISTRO_UPGRADE_IDS, DISH_IDS, DISHES, PACE, uses, type DishId } from '../src/bistro/content'
import { bistroUpgradePrice, buyBistroUpgrade, buyDishPortions, canOpenBistro, dishCost, dishPortions, emergencyCost, grownBistro, learnDish, newBistro, rescueBistro, setupOf, type BistroSave } from '../src/bistro/save'
import { BistroShift, doneness, goldBonus, type Party } from '../src/bistro/shift'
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

it('a whole table served at once pays the golden bonus when it leaves', () => {
  const [s, party] = withParty(2)
  for (const w of party.wishes) pack(s, w.id)
  run(s, 11.2)
  takeAll(s)
  expect(s.ready(party)).toBe(true)
  s.call()
  run(s, 6)
  const sum = party.wishes.reduce((n, w) => n + DISHES[w.dish].price, 0)
  expect(party.bill).toBe(Math.round(sum * 1.3))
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
  const parcel = (id: number) => ({ id, dish: 'salmon' as const, wish: null, baked: 0 })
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
  s.rene.carrying = [{ id: 999, dish: second.dish, wish: second.id, baked: 12 }]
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
function playIn(save: BistroSave, delay: number, seed: number) {
  const rng = seeded(seed), s = new BistroShift(save, rng)
  let wait = 0, idle = 0, open = 0
  for (let t = 0; t < 400 && !s.over; t += 0.05) {
    s.tick(0.05)
    s.drain()
    open += 0.05
    wait -= 0.05
    if (wait > 0) continue
    const acted = act(s, rng)
    if (acted) wait = delay * (0.7 + rng() * 0.6)
    else idle += 0.05
  }
  return { ...s.stats, idle: idle / open }
}
function act(s: BistroShift, rng: () => number): boolean {
  const done = s.oven.findIndex(p => p && doneness(p) !== 'raw')
  if (done >= 0 && s.pass.includes(null)) { s.takeOut(done); return true }
  if (!s.calls.length && s.parties.some(p => s.ready(p) && p.wishes.some(w => s.placeOf(w) === 'pass'))) { s.call(); return true }
  if (!s.pass.includes(null) && !s.calls.length && !s.rene.carrying.length) { s.call(); return true }
  if (s.packing?.missing.length) {
    if (s.purse >= emergencyCost(s.packing.missing)) s.buyMissing()
    else s.stopPacking()
    return true
  }
  if (s.packing) {
    const { dish } = s.packing, wrong = rng() < 0.06
    const it = s.packing.items.find(i => !i.picked && uses(dish, i.item) !== wrong)
    if (it) s.pick(it.id)
    return true
  }
  if (s.board) return false
  const next = [...s.parties].filter(p => p.eating === null).sort((a, b) => a.patience - b.patience)
    .flatMap(p => [...p.wishes].sort((a, b) => DISHES[b.dish].bake - DISHES[a.dish].bake)).find(w => s.placeOf(w) === 'wanted' && s.purse >= emergencyCost(DISHES[w.dish].steps.filter(i => !s.stock[i])))
  if (next) s.want(next.id)
  return !!next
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
    s.oven[0] = { id: 999, dish: 'vegetables', wish: null, baked: 0 }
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

/** Portions of one dish worth having for a shift. */
const enough = (b: BistroSave, d: DishId) => d === 'pear' ? 10 : Math.ceil(28 / b.recipes.filter(x => x !== 'pear').length) + 1
it.each([['beginner', 1.4], ['practised player', 0.8]] as const)('paces 25 shifts of a %s from the first table to the grown bistro', (name, delay) => {
  const b = newBistro(), log: string[] = []
  let grown = 0, first = 0, gifts = 0
  for (let n = 1; n <= 25; n++) {
    if (rescueBistro(b)) gifts++
    for (let more = true; more;) more = b.recipes.map(d => dishPortions(b.stock, d) < enough(b, d) && buyDishPortions(b, d, 1)).some(x => x)
    expect(canOpenBistro(b)).toBe(true)
    const st = playIn(b, delay, n * 97)
    const bought: string[] = []
    const offers = [...DISH_IDS.filter(d => !b.recipes.includes(d)).map(d => [d, DISHES[d].cost, () => learnDish(b, d)] as const),
      ...BISTRO_UPGRADE_IDS.map(u => [u, bistroUpgradePrice(b, u) ?? Infinity, () => buyBistroUpgrade(b, u)] as const)].sort((x, y) => x[1] - y[1])
    for (const [what, price, buy] of offers) if (b.coins - price > 200 && buy()) bought.push(what)
    if (bought.length && !first) first = n
    if (!grown && b.recipes.length === 4 && BISTRO_UPGRADE_IDS.every(u => bistroUpgradePrice(b, u) === null)) grown = n
    log.push(`${n}: guests ${st.guests} lost ${st.lost} earned ${st.earned} emergency ${st.emergency} idle ${st.idle.toFixed(2)} coins ${b.coins} ${bought}`)
  }
  console.log(name, '\n' + log.join('\n'), '\ngrown after', grown, 'gifts', gifts)
  expect(gifts).toBe(0)
  expect(first).toBeLessThanOrEqual(2)
  expect(grown).toBeGreaterThanOrEqual(6)
  expect(grown).toBeLessThanOrEqual(20)
})
