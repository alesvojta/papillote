import { describe, expect, it } from 'vitest'
import { MENU_SIZE, PACE, RECIPE_IDS, RECIPES, TIERS, portionOf, type RecipeId, type Tier } from '../src/game/content'
import { buyRecipe, buyRecord, chooseRecord, menuOf, newBurgers, newSave, nextRecord, parseSave, portionCost, rescue, toggleMenu, type Burgers } from '../src/game/save'
import { quickBonus, Shift, type GameEvent } from '../src/game/shift'
import { version3, withPlayer, withVenues } from './games'
import { seeded } from './seeded'

const run = (s: Shift, seconds: number) => {
  const events: GameEvent[] = []
  for (let t = 0; t < seconds; t += 0.05) { s.tick(0.05); events.push(...s.drain()) }
  return events
}
/** The burger bar after its game was stored and loaded. */
const stored = (burgers: Burgers) => parseSave(JSON.stringify(withVenues(newSave(), { burgers })))!.venues.burgers
const only = (save: Burgers, r: RecipeId) => { for (const m of menuOf(save)) if (m !== r) toggleMenu(save, m); return save }
const cookAll = (s: Shift) => {
  for (const step of RECIPES[s.table!.recipe].steps) s.pick(s.table!.items.find(i => i.item === step && !i.picked)!.id)
}

describe('shift', () => {
  it('goes from order to payment by walking, cooking and delivering', () => {
    const save = only(newBurgers(), 'burger')
    const s = new Shift(save, seeded(1))
    run(s, 1.2)
    expect(s.orders).toHaveLength(1)
    s.send({ kind: 'table', recipe: 'burger' })
    run(s, 2)
    cookAll(s)
    expect(s.plates).toHaveLength(1)
    s.send({ kind: 'plate', id: s.plates[0].id })
    s.send({ kind: 'pass' })
    const events = run(s, 3)
    expect(events.some(e => e.type === 'served')).toBe(true)
    expect(save.coins).toBeGreaterThanOrEqual(newBurgers().coins + RECIPES.burger.price)
    expect(s.carrying).toHaveLength(0)
  })

  it('pays the quick bonus only while it lasts', () => {
    const earn = (wait: number) => {
      const s = new Shift(only(newBurgers(), 'burger'), seeded(1))
      run(s, 1.2 + wait)
      s.cook('burger')
      cookAll(s)
      s.send({ kind: 'plate', id: s.plates[0].id })
      s.send({ kind: 'pass' })
      const served = run(s, 3).find(e => e.type === 'served')
      return served?.type === 'served' ? served : null
    }
    const quick = earn(0)!, slow = earn(25)!
    expect(quick.bonus).toBeGreaterThan(0)
    expect(slow.bonus).toBe(0)
    expect(slow.earned).toBe(slow.plate.pay)
  })

  it('keeps the whole quick bonus for 60 % of its time, then fades it to nothing', () => {
    const order = (bonusLeft: number) => ({ id: 1, recipe: 'burger' as const, patience: 50, maxPatience: 50, bonusLeft, seat: 0, face: 0 })
    const time = 14
    expect(quickBonus(order(time))).toBeCloseTo(0.3)
    expect(quickBonus(order(time * 0.4))).toBeCloseTo(0.3)
    expect(quickBonus(order(time * 0.2))).toBeCloseTo(0.15)
    expect(quickBonus(order(0))).toBe(0)
  })

  it('takes any order at tier 1 but only the right one at tier 2', () => {
    const save = newBurgers()
    const s = new Shift(save, seeded(2))
    const pickNamed = (n: string) => s.pick(s.table!.items.find(i => i.item === n)!.id)
    s.cook('burger')
    expect(pickNamed('bunTop')).toBe(true)
    s.leaveTable()
    save.recipes.burger.tier = 2
    s.cook('burger')
    expect(pickNamed('bunTop')).toBe(false)
    expect(s.table!.mistakes).toBe(1)
    expect(pickNamed('bunBottom')).toBe(true)
  })

  it('returns untouched ingredients when leaving, loses the used ones', () => {
    const save = newBurgers()
    const s = new Shift(save, seeded(3))
    const before = { ...save.stock }
    s.cook('burger')
    s.leaveTable()
    expect(save.stock).toEqual(before)
    s.cook('burger')
    for (const n of ['patty', 'bunTop']) s.pick(s.table!.items.find(i => i.item === n)!.id)
    s.leaveTable()
    expect(save.stock).toEqual({ ...before, patty: before.patty - 1, bun: before.bun - 1 })
  })

  it('ruins the dish and spends its stock when time runs out', () => {
    const save = newBurgers()
    const s = new Shift(save, seeded(4))
    s.cook('fries')
    const events = run(s, 20)
    expect(events.some(e => e.type === 'ruined')).toBe(true)
    for (const i of portionOf('fries')) expect(save.stock[i]).toBe(4)
  })

  it('pays only the base price after peeking, and gives no star progress', () => {
    const save = newBurgers()
    Object.assign(save.recipes.burger, { tier: 3, unlocked: 3 })
    const s = new Shift(save, seeded(5))
    s.cook('burger')
    s.peek()
    cookAll(s)
    expect(s.plates[0].pay).toBe(RECIPES.burger.price)
    expect(save.recipes.burger.progress).toBe(0)
  })

  it('unlocks the next star after enough dishes', () => {
    const save = newBurgers()
    const s = new Shift(save, seeded(6))
    for (let i = 0; i < 4; i++) { s.cook('burger'); cookAll(s); s.plates = [] }
    expect(save.recipes.burger.unlocked).toBe(2)
  })

  describe('swapping on the table', () => {
    const cooking = (tier: Tier) => {
      const save = newBurgers()
      Object.assign(save.recipes.burger, { tier, unlocked: 4 })
      const s = new Shift(save, seeded(8))
      s.cook('burger')
      s.drain()
      return s
    }
    const swaps = (events: GameEvent[]) => events.filter(e => e.type === 'swap').length
    const slots = (s: Shift) => new Map(s.table!.items.map(i => [i.id, i.slot]))
    const pickNamed = (s: Shift, n: string) => { s.pick(s.table!.items.find(i => i.item === n)!.id); return swaps(s.drain()) }

    it('never happens at tiers 1 and 2', () => {
      for (const tier of [1, 2] as const) {
        const s = cooking(tier)
        expect(pickNamed(s, 'bunBottom')).toBe(0)
        expect(swaps(run(s, 5))).toBe(0)
      }
    })

    it('comes with time at tier 3, not with picks', () => {
      const s = cooking(3)
      expect(pickNamed(s, 'patty')).toBe(0)
      expect(swaps(run(s, PACE.swapEvery - 0.2))).toBe(0)
      expect(swaps(run(s, 0.4))).toBe(1)
      expect(swaps(run(s, PACE.swapEvery))).toBe(1)
    })

    it('comes with each right pick but the last at tier 4, not with time or mistakes', () => {
      const s = cooking(4)
      expect(swaps(run(s, 2))).toBe(0)
      expect(pickNamed(s, 'bunTop')).toBe(0)
      const before = slots(s)
      expect(pickNamed(s, 'bunBottom')).toBe(1)
      const moved = s.table!.items.filter(i => i.slot !== before.get(i.id))
      expect(moved).toHaveLength(2)
      expect(moved.some(i => i.picked)).toBe(false)
      expect(pickNamed(s, 'patty')).toBe(1)
      expect(pickNamed(s, 'lettuce')).toBe(1)
      expect(pickNamed(s, 'bunTop')).toBe(0)
      expect(s.plates).toHaveLength(1)
    })
  })

  it('refuses to cook without stock or counter space', () => {
    const save = newBurgers()
    const s = new Shift(save, seeded(7))
    for (let i = 0; i < PACE.counterSlots; i++) { s.cook('burger'); cookAll(s) }
    expect(s.cook('burger')).toBe(false)
    s.plates = []
    save.stock.patty = 0
    s.drain()
    expect(s.cook('burger')).toBe(false)
    expect(s.drain()).toContainEqual({ type: 'refused', why: 'missing', missing: ['patty'], who: 0 })
  })

  it('puts a dish back on the counter, first the one nobody ordered', () => {
    const save = newBurgers()
    save.upgrades.tray = 1
    const s = new Shift(save, seeded(1))
    run(s, 1.2)
    const wanted = s.orders[0].recipe, other = wanted === 'burger' ? 'fries' : 'burger'
    for (const r of [other, wanted] as const) { s.cook(r); cookAll(s) }
    s.orders = s.orders.slice(0, 1)
    for (const p of [...s.plates]) s.send({ kind: 'plate', id: p.id })
    s.send({ kind: 'counter', slot: 2 })
    for (let t = 0; t < 4 && s.queue.length; t += 0.05) { s.tick(0.05); s.orders = s.orders.slice(0, 1) }
    expect(s.plates).toMatchObject([{ recipe: other, slot: 2 }])
    expect(s.carrying).toMatchObject([{ recipe: wanted }])
  })
  it('refuses to put a dish back on a full counter', () => {
    const s = new Shift(newBurgers(), seeded(1))
    for (let i = 0; i < PACE.counterSlots; i++) { s.cook('burger'); cookAll(s) }
    s.send({ kind: 'plate', id: s.plates[0].id })
    run(s, 2)
    s.cook('fries')
    cookAll(s)
    s.send({ kind: 'counter', slot: 0 })
    expect(run(s, 1)).toContainEqual({ type: 'refused', why: 'counterFull', who: 0 })
    expect(s.carrying).toHaveLength(1)
  })

  it('writes off finished dishes that nobody got, on the counter and in hands', () => {
    const close = (coins: number) => {
      const save = { ...newBurgers(), coins }, s = new Shift(save, seeded(3))
      for (const r of ['burger', 'fries'] as const) { s.cook(r); cookAll(s) }
      s.players[0].carrying = s.plates.splice(0, 1)
      s.timeLeft = 0
      s.tick(0)
      return { coins: save.coins, ruined: s.stats.ruined, waste: s.stats.waste, left: s.plates.length + s.carrying.length }
    }
    const fine = portionCost('burger') + portionCost('fries')
    expect(close(100)).toEqual({ coins: 100 - fine, ruined: 2, waste: fine, left: 0 })
    expect(close(2)).toEqual({ coins: 0, ruined: 2, waste: 2, left: 0 })
  })

  it('fines orders not served by closing time, but only once when their dish is ready', () => {
    const close = (cooked: RecipeId[]) => {
      const save = { ...only(newBurgers(), 'burger'), coins: 100 }, s = new Shift(save, seeded(1))
      run(s, 1.2)
      for (const r of cooked) { s.cook(r); cookAll(s) }
      s.timeLeft = 0.01
      run(s, 0.05)
      return { over: s.over, lost: s.stats.lost, ruined: s.stats.ruined, waste: s.stats.waste, coins: save.coins }
    }
    const fine = portionCost('burger')
    expect(close([])).toEqual({ over: true, lost: 1, ruined: 0, waste: fine, coins: 100 - fine })
    expect(close(['burger'])).toEqual({ over: true, lost: 1, ruined: 1, waste: fine, coins: 100 - fine })
    expect(close(['burger', 'burger'])).toMatchObject({ lost: 1, ruined: 2, waste: 2 * fine })
  })

  it('lets nobody in shortly before the end while others wait, and closes at once when all are served', () => {
    const s = new Shift(only(newBurgers(), 'burger'), seeded(1))
    run(s, 1.2)
    s.timeLeft = 20
    expect(run(s, 15).filter(e => e.type === 'orderIn')).toHaveLength(0)
    expect(s.over).toBe(false)
    s.orders = []
    run(s, 0.05)
    expect(s.over).toBe(true)
    expect(s.timeLeft).toBeGreaterThan(4)
  })

  it('ends with the clock even when customers still wait', () => {
    const save = newBurgers()
    const s = new Shift(save, seeded(8))
    run(s, PACE.shiftLength + 0.1)
    expect(s.over).toBe(true)
    expect(s.stats.lost).toBeGreaterThan(0)
    expect(save.shifts).toBe(1)
  })
})

describe('recipes', () => {
  it.each(RECIPE_IDS)('%s can be laid out and cooked at every tier', r => {
    for (const tier of TIERS) for (let seed = 1; seed <= 30; seed++) {
      const save = newBurgers()
      Object.assign(save.recipes[r], { owned: true, tier, unlocked: 4 })
      for (const i of portionOf(r)) save.stock[i] = 1
      const s = new Shift(save, seeded(seed))
      expect(s.cook(r)).toBe(true)
      const items = s.table!.items
      expect(items.length).toBeLessThanOrEqual(PACE.tableSlots)
      expect(new Set(items.map(i => i.item)).size).toBe(items.length)
      cookAll(s)
      expect(s.plates).toHaveLength(1)
      expect(portionOf(r).every(i => save.stock[i] === 0)).toBe(true)
    }
  })
  it('offers a limited number at once', () => {
    const save = { ...newBurgers(), coins: 99999 }
    for (const r of RECIPE_IDS) buyRecipe(save, r)
    expect(menuOf(save)).toEqual(RECIPE_IDS.slice(0, MENU_SIZE))
    expect(toggleMenu(save, 'farmburger')).toBe(false)
    toggleMenu(save, 'burger')
    expect(toggleMenu(save, 'farmburger')).toBe(true)
    expect(stored(save)).toEqual(save)
    for (const r of RECIPE_IDS) save.recipes[r].onMenu = true
    expect(menuOf(stored(save))).toHaveLength(MENU_SIZE)
  })
  it('from the time of power-ups loads without them', () => {
    const save = newSave()
    expect(parseSave(JSON.stringify({ ...version3(save), powerups: { espresso: 3, pretzels: 1, broom: 0, bell: 2 }, loadout: ['bell', 'espresso'] }))).toEqual(save)
  })
  it('never needs more crates than the pantry holds', () => {
    let most = 0
    const pick = (from: number, chosen: RecipeId[]) => {
      most = Math.max(most, new Set(chosen.flatMap(portionOf)).size)
      if (chosen.length < MENU_SIZE) for (let i = from; i < RECIPE_IDS.length; i++) pick(i + 1, [...chosen, RECIPE_IDS[i]])
    }
    pick(0, [])
    expect(most).toBeLessThanOrEqual(16)
  })
})

describe('save', () => {
  it('never leaves the player stuck', () => {
    const save = newBurgers()
    save.coins = 0
    for (const k of Object.keys(save.stock) as (keyof Burgers['stock'])[]) save.stock[k] = 0
    expect(rescue(save)).toBeGreaterThan(0)
    expect(rescue(save)).toBe(0)
  })
  it('keeps at least one recipe on the menu', () => {
    const save = only(newBurgers(), 'fries')
    expect(toggleMenu(save, 'fries')).toBe(false)
  })
  it('converts savings from the version that used crowns', () => {
    const old = { ...newBurgers(), version: 2, coins: 1400 }
    expect(parseSave(JSON.stringify(old))).toMatchObject({ version: 4, venues: { burgers: { coins: 100 } } })
  })
  it('cleans up a tampered file', () => {
    const burgers = { ...newBurgers(), coins: 5, stock: { bun: 'x' }, recipes: { burger: { onMenu: false, tier: 9, unlocked: 2 }, fries: {} } }
    const save = parseSave(JSON.stringify({ ...newSave(), player: { look: { skin: '<b>' } }, venues: { burgers } }))!, bar = save.venues.burgers
    expect(save.player.look.skin).toBe(0)
    expect(bar.stock.bun).toBe(0)
    expect(bar.recipes.burger).toMatchObject({ onMenu: true, tier: 2 })
  })
  it('survives a round trip and rejects junk', () => {
    const save = newBurgers()
    save.coins = 500
    buyRecipe(save, 'cheeseburger')
    expect(stored(save)).toEqual(save)
    expect(parseSave('{oops')).toBeNull()
    expect(parseSave(null)).toBeNull()
  })
})

describe('gramophone', () => {
  it('sells a record once and puts it on', () => {
    const save = newSave(), at = save.venues.burgers
    at.coins = 150
    expect(buyRecord(save, 'bossa', at)).toBe(false)
    expect(buyRecord(save, 'swing', at)).toBe(true)
    expect(buyRecord(save, 'swing', at)).toBe(false)
    expect(at).toMatchObject({ coins: 50, gramophone: 'swing', playing: 'swing' })
    expect(save.player.records).toEqual(['tiptoe', 'swing'])
  })
  it('plays the chosen record, or never the same one twice in a row', () => {
    const save = newSave(), { player } = save, at = save.venues.burgers
    at.coins = 300
    expect(chooseRecord(player.records, 'mix', at)).toBe(false)
    expect(nextRecord(player.records, at)).toBe('tiptoe')
    buyRecord(save, 'swing', at)
    buyRecord(save, 'bossa', at)
    expect(chooseRecord(player.records, 'mix', at)).toBe(true)
    const random = seeded(3), heard = new Set<string>()
    for (let i = 0, last = at.playing; i < 40; i++) {
      const now = nextRecord(player.records, at, random)
      expect(now).not.toBe(last)
      heard.add(last = now)
    }
    expect(heard.size).toBe(3)
  })
  it('gives older saves the first record and ignores records that are not owned', () => {
    const { records: _r, gramophone: _g, playing: _p, ...old } = version3(newSave())
    expect(parseSave(JSON.stringify(old))).toEqual(newSave())
    const forged = withPlayer(withVenues(newSave(), { burgers: { ...newBurgers(), gramophone: 'bossa', playing: 'bossa' } }), { records: ['swing', 'x'] })
    expect(parseSave(JSON.stringify(forged))).toMatchObject({ player: { records: ['tiptoe', 'swing'] }, venues: { burgers: { gramophone: 'tiptoe', playing: 'tiptoe' } } })
  })
})
