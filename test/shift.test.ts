import { describe, expect, it } from 'vitest'
import { PACE, RECIPES, portionOf, type RecipeId } from '../src/game/content'
import { buyRecipe, menuOf, newSave, parseSave, rescue, toggleMenu, type Save } from '../src/game/save'
import { Shift, type GameEvent } from '../src/game/shift'
import { seeded } from './seeded'

const run = (s: Shift, seconds: number) => {
  const events: GameEvent[] = []
  for (let t = 0; t < seconds; t += 0.05) { s.tick(0.05); events.push(...s.drain()) }
  return events
}
const only = (save: Save, r: RecipeId) => { for (const m of menuOf(save)) if (m !== r) toggleMenu(save, m); return save }
const cookAll = (s: Shift) => {
  for (const step of RECIPES[s.table!.recipe].steps) s.pick(s.table!.items.find(i => i.item === step && !i.picked)!.id)
}

describe('shift', () => {
  it('goes from order to payment by walking, cooking and delivering', () => {
    const save = only(newSave(), 'burger')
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
    expect(save.coins).toBeGreaterThanOrEqual(newSave().coins + RECIPES.burger.price)
    expect(s.carrying).toHaveLength(0)
  })

  it('pays the quick bonus only while it lasts', () => {
    const earn = (wait: number) => {
      const s = new Shift(only(newSave(), 'burger'), seeded(1))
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

  it('takes any order at tier 1 but only the right one at tier 2', () => {
    const save = newSave()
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
    const save = newSave()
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
    const save = newSave()
    const s = new Shift(save, seeded(4))
    s.cook('fries')
    const events = run(s, 20)
    expect(events.some(e => e.type === 'ruined')).toBe(true)
    for (const i of portionOf('fries')) expect(save.stock[i]).toBe(4)
  })

  it('pays only the base price after peeking, and gives no star progress', () => {
    const save = newSave()
    Object.assign(save.recipes.burger, { tier: 3, unlocked: 3 })
    const s = new Shift(save, seeded(5))
    s.cook('burger')
    s.peek()
    cookAll(s)
    expect(s.plates[0].pay).toBe(RECIPES.burger.price)
    expect(save.recipes.burger.progress).toBe(0)
  })

  it('unlocks the next star after enough dishes', () => {
    const save = newSave()
    const s = new Shift(save, seeded(6))
    for (let i = 0; i < 4; i++) { s.cook('burger'); cookAll(s); s.plates = [] }
    expect(save.recipes.burger.unlocked).toBe(2)
  })

  it('refuses to cook without stock or counter space', () => {
    const save = newSave()
    const s = new Shift(save, seeded(7))
    for (let i = 0; i < PACE.counterSlots; i++) { s.cook('burger'); cookAll(s) }
    expect(s.cook('burger')).toBe(false)
    s.plates = []
    save.stock.patty = 0
    s.drain()
    expect(s.cook('burger')).toBe(false)
    expect(s.drain()).toContainEqual({ type: 'refused', why: 'missing', missing: ['patty'] })
  })

  it('ends by itself once customers are gone', () => {
    const save = newSave()
    const s = new Shift(save, seeded(8))
    run(s, PACE.shiftLength + 70)
    expect(s.over).toBe(true)
    expect(s.stats.lost).toBeGreaterThan(0)
    expect(save.shifts).toBe(1)
  })
})

describe('save', () => {
  it('never leaves the player stuck', () => {
    const save = newSave()
    save.coins = 0
    for (const k of Object.keys(save.stock) as (keyof Save['stock'])[]) save.stock[k] = 0
    expect(rescue(save)).toBeGreaterThan(0)
    expect(rescue(save)).toBe(0)
  })
  it('keeps at least one recipe on the menu', () => {
    const save = only(newSave(), 'fries')
    expect(toggleMenu(save, 'fries')).toBe(false)
  })
  it('converts savings from the version that used crowns', () => {
    const old = { ...newSave(), version: 2, coins: 1400 }
    expect(parseSave(JSON.stringify(old))).toMatchObject({ version: 3, coins: 100 })
  })
  it('cleans up a tampered file', () => {
    const bad = { ...newSave(), coins: 5, look: { skin: '<b>' }, stock: { bun: 'x' }, recipes: { burger: { onMenu: false, tier: 9, unlocked: 2 }, fries: {} } }
    const save = parseSave(JSON.stringify(bad))!
    expect(save.look.skin).toBe(0)
    expect(save.stock.bun).toBe(0)
    expect(save.recipes.burger).toMatchObject({ onMenu: true, tier: 2 })
  })
  it('survives a round trip and rejects junk', () => {
    const save = newSave()
    save.coins = 500
    buyRecipe(save, 'cheeseburger')
    expect(parseSave(JSON.stringify(save))).toEqual(save)
    expect(parseSave('{oops')).toBeNull()
    expect(parseSave(null)).toBeNull()
  })
})
