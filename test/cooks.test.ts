import { describe, expect, it } from 'vitest'
import { applyAction, readAction } from '../src/game/break'
import { COOKS, PACE, portionOf, RECIPES, type RecipeId } from '../src/game/content'
import { assignCook, hireCook, newBurgers, newLook, newSave, parseSave, toggleMenu, type Burgers } from '../src/game/save'
import { Shift, toCook } from '../src/game/shift'
import { found, readCopy } from '../src/net/shared'
import { DuoBreak } from '../src/net/duoBreak'
import { version3 } from './games'
import { seeded } from './seeded'

const run = (s: Shift, seconds: number) => { for (let t = 0; t < seconds; t += 0.05) s.tick(0.05) }
/** One cook making burgers, and nothing else on the menu. */
const withCook = (cooks: (RecipeId | null)[] = ['burger']): Burgers => {
  const save = newBurgers()
  toggleMenu(save, 'fries')
  save.cooks = cooks
  return save
}
const ids = (s: Shift) => s.orders.map(o => o.id)

describe('a cook in a shift', () => {
  it('cooks an ordered dish, slowly and for the standard price, without earning stars', () => {
    const save = withCook(), s = new Shift(save, seeded(1))
    expect(s.cooks[0].dish).toBeNull()
    run(s, 1.2)
    expect(s.cooks[0].dish?.order).toBe(s.orders[0].id)
    for (const i of portionOf('burger')) expect(save.stock[i]).toBe(newBurgers().stock[i] - 1)
    run(s, COOKS.seconds - 1)
    expect(s.plates).toHaveLength(0)
    run(s, 1)
    expect(s.plates).toMatchObject([{ recipe: 'burger', pay: RECIPES.burger.price }])
    expect(save.recipes.burger.progress).toBe(0)
  })
  it('leaves alone an order the player cooks or is walking to cook', () => {
    const save = withCook([null]), s = new Shift(save, seeded(1))
    run(s, 1.2)
    s.cooks.push({ who: 0, recipe: 'burger', dish: null, cooked: 0 })
    s.send({ kind: 'table', recipe: 'burger', order: s.orders[0].id })
    run(s, 0.1)
    expect(s.cooks[0].dish).toBeNull()
    run(s, 1.5)
    expect(s.table?.order).toBe(ids(s)[0])
    expect(s.cooks[0].dish?.order).not.toBe(ids(s)[0])
  })
  it('takes its order off the count of dishes to cook, also once the dish is finished', () => {
    const save = withCook(), s = new Shift(save, seeded(1))
    const alone = new Shift(withCook([null]), seeded(1))
    run(alone, 1.2)
    expect(toCook(alone, 'burger')).toBe(alone.orders.length)
    run(s, 1.2)
    expect(s.cooks[0].dish).not.toBeNull()
    expect(toCook(s, 'burger')).toBe(s.orders.length - 1)
    run(s, COOKS.seconds)
    expect(s.plates).toHaveLength(1)
    expect(toCook(s, 'burger')).toBe(Math.max(0, s.orders.length - 1 - (s.cooks[0].dish ? 1 : 0)))
  })
  it('makes no more dishes than customers wait for', () => {
    const save = withCook(), s = new Shift(save, seeded(3))
    for (const i of portionOf('burger')) save.stock[i] = 50
    for (let t = 0; t < 140; t += 0.05) {
      s.tick(0.05)
      const had = s.cooks[0].cooked + (s.cooks[0].dish ? 1 : 0)
      if (s.stats.lost === 0) expect(had).toBeLessThanOrEqual(s.orders.length)
      expect(s.plates.length + (s.cooks[0].dish ? 1 : 0)).toBeLessThanOrEqual(PACE.counterSlots)
    }
  })
  it('keeps the place on the counter for the dish under way', () => {
    const s = new Shift(withCook(), seeded(1))
    run(s, 1.2)
    for (let i = 0; i < PACE.counterSlots - 1; i++) {
      expect(s.cook('burger')).toBe(true)
      for (const step of RECIPES.burger.steps) s.pick(s.table!.items.find(x => x.item === step)!.id)
    }
    expect(s.cook('burger')).toBe(false)
  })
  it('waits when ingredients are missing', () => {
    const save = withCook(), s = new Shift(save, seeded(1))
    save.stock.patty = 0
    run(s, 5)
    expect(s.cooks[0].dish).toBeNull()
    save.stock.patty = 1
    run(s, 0.1)
    expect(s.cooks[0].dish).not.toBeNull()
  })
  it('returns unfinished ingredients at the end', () => {
    const save = withCook(), s = new Shift(save, seeded(1))
    run(s, 1.2)
    s.timeLeft = 0
    s.tick(0)
    expect(save.stock).toEqual(newBurgers().stock)
  })
  it('gets orders for its dish more often, unless the ingredients ran out', () => {
    const share = (patties: number, cooks: Burgers['cooks']) => {
      let mine = 0, all = 0
      for (let seed = 1; seed <= 100; seed++) {
        const save = newBurgers()
        for (const i of portionOf('burger')) save.stock[i] = 50
        save.stock.patty = patties
        save.cooks = cooks
        const s = new Shift(save, seeded(seed))
        for (let t = 0; t < 130; t += 0.05) {
          s.tick(0.05)
          for (const e of s.drain()) if (e.type === 'orderIn') { all++; if (e.order.recipe === 'burger') mine++ }
          s.plates = []
          s.orders = s.orders.slice(-1)
        }
      }
      return mine / all
    }
    const wanted = share(50, ['burger'])
    expect(wanted).toBeGreaterThan(share(0, ['burger']) + 0.08)
    expect(wanted).toBeGreaterThan(share(50, []) + 0.08)
  })
  it('brings more customers, but not on a day off or without a dish on the menu', () => {
    const arrivals = (cooks: Burgers['cooks']) => {
      const s = new Shift(withCook(cooks), seeded(5))
      let n = 0
      for (let t = 0; t < 130; t += 0.05) { s.tick(0.05); n += s.drain().filter(e => e.type === 'orderIn').length; s.orders = [...s.orders.slice(-1)] }
      return n
    }
    expect(arrivals(['burger'])).toBeGreaterThan(arrivals([]))
    expect(arrivals([null])).toBe(arrivals([]))
    expect(arrivals(['fries'])).toBe(arrivals([]))
  })
})

describe('hiring', () => {
  it('sells two cooks at rising prices and gives each a different dish', () => {
    const save = { ...newBurgers(), coins: COOKS.prices[0] + COOKS.prices[1] }
    expect(hireCook(save)).toBe(true)
    expect(hireCook(save)).toBe(true)
    expect(save).toMatchObject({ coins: 0, cooks: ['burger', 'fries'] })
    save.coins = 99999
    expect(hireCook(save)).toBe(false)
  })
  it('assigns only dishes on the menu that the other cook does not have', () => {
    const save = newBurgers()
    save.cooks = ['burger', 'fries']
    expect(assignCook(save, 0, 'fries')).toBe(false)
    expect(assignCook(save, 0, 'farmburger')).toBe(false)
    expect(assignCook(save, 2, null)).toBe(false)
    expect(applyAction(save, readAction({ do: 'assign', cook: 1, recipe: 'off' })!, [])).toBe(true)
    expect(assignCook(save, 0, 'fries')).toBe(true)
    expect(save.cooks).toEqual(['fries', null])
  })
  it('survives a round trip, older saves and forged files', () => {
    const save = newSave()
    save.venues.burgers.cooks = ['fries', null]
    expect(parseSave(JSON.stringify(save))).toEqual(save)
    const { cooks: _, ...old } = version3(newSave())
    expect(parseSave(JSON.stringify(old))).toEqual(newSave())
    save.venues.burgers.cooks = ['farmburger', 'x', 'burger'] as RecipeId[]
    expect(parseSave(JSON.stringify(save))!.venues.burgers.cooks).toEqual([null, null])
  })
})

describe('a shared restaurant', () => {
  it('has no cooks, whatever the other browser sends', () => {
    const shared = found({ name: 'A', look: newLook() })
    shared.burgers.coins = 5000
    const rest = new DuoBreak(shared, { together: true, online: true, replaced: false, send() {} }, () => {}, () => {}, () => {})
    rest.receiveAct(1, { do: 'hire' })
    expect(rest.act({ do: 'hire' })).toBe(false)
    expect(shared.burgers).toMatchObject({ coins: 5000, cooks: [] })
    expect(readCopy({ save: { version: 3, ...shared.burgers, cooks: ['burger'] } })!.burgers.cooks).toEqual([])
  })
})
