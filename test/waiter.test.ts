import { describe, expect, it } from 'vitest'
import { applyAction, readAction } from '../src/game/break'
import { PACE, RECIPES, WAITER, type RecipeId } from '../src/game/content'
import { hireWaiter, newSave, parseSave } from '../src/game/save'
import { Shift, type Order, type Plate } from '../src/game/shift'
import { found, readCopy } from '../src/net/shared'
import { DuoBreak } from '../src/net/duoBreak'
import { seeded } from './seeded'

const run = (s: Shift, seconds: number) => { for (let t = 0; t < seconds; t += 0.05) s.tick(0.05) }
const order = (id: number, recipe: RecipeId, patience = 60): Order => ({ id, recipe, patience, maxPatience: 60, bonusLeft: 0, seat: id % 3, face: 0 })
const plate = (id: number, recipe: RecipeId, slot: number): Plate => ({ id, recipe, tier: 1, pay: RECIPES[recipe].price, perfect: false, slot })
/** A shift with a waiter where only the given customers and plates exist. */
function kitchen(orders: Order[], plates: Plate[], cook: RecipeId = 'fries') {
  const save = newSave()
  save.waiter = 'working'
  save.cooks = [cook]
  const s = new Shift(save, seeded(1))
  s.timeLeft = PACE.lastCall
  s.orders = orders
  s.plates = plates
  return s
}

describe('the waiter in a shift', () => {
  it('carries one plate at a time to the pass, slower than the player', () => {
    expect(WAITER.walkSpeed).toBeLessThan(PACE.walkSpeed)
    const s = kitchen([order(901, 'burger'), order(902, 'fries')], [plate(911, 'burger', 0), plate(912, 'fries', 1)])
    run(s, 1.6)
    expect(s.waiter!.carrying).not.toBeNull()
    expect(s.plates).toHaveLength(1)
    run(s, 6)
    expect(s.stats.served).toBe(2)
    expect(s.waiter!.served).toBe(2)
    expect(s.players[0].served).toBe(0)
    expect(s.save.coins).toBe(newSave().coins + RECIPES.burger.price + RECIPES.fries.price)
  })
  it('earns the quick bonus as the player does', () => {
    const s = kitchen([{ ...order(901, 'burger'), bonusLeft: 20 }], [plate(911, 'burger', 0)])
    run(s, 4)
    expect(s.stats.bonus).toBe(Math.round(RECIPES.burger.price * PACE.bonusShare))
  })
  it('starts with the most impatient customer', () => {
    const s = kitchen([order(901, 'burger', 50), order(902, 'fries', 20)], [plate(911, 'burger', 0), plate(912, 'fries', 1)])
    run(s, 1.6)
    expect(s.waiter!.carrying?.recipe).toBe('fries')
  })
  it('leaves a plate nobody ordered', () => {
    const s = kitchen([order(901, 'fries')], [plate(911, 'burger', 0)])
    run(s, 4)
    expect(s.plates).toHaveLength(1)
    expect(s.waiter).toMatchObject({ carrying: null, walking: false })
  })
  it('leaves the player the plate they are going for, and the customer it is for', () => {
    const s = kitchen([order(901, 'burger')], [plate(911, 'burger', 0), plate(912, 'burger', 1)])
    s.send({ kind: 'plate', id: 911 })
    run(s, 4)
    expect(s.carrying.map(p => p.id)).toEqual([911])
    expect(s.waiter!.carrying).toBeNull()
    expect(s.plates.map(p => p.id)).toEqual([912])
  })
  it('puts down a dish whose customer has left when another one is wanted', () => {
    const s = kitchen([order(901, 'burger'), order(902, 'fries')], [plate(911, 'burger', 0)])
    run(s, 1.6)
    expect(s.waiter!.carrying?.recipe).toBe('burger')
    s.orders = s.orders.filter(o => o.id === 902)
    s.plates = [plate(912, 'fries', 2)]
    run(s, 6)
    expect(s.plates).toMatchObject([{ id: 911, slot: 2 }])
    expect(s.waiter!.served).toBe(1)
  })
  it('keeps cooks from making the dish already in the waiter’s hands', () => {
    const s = kitchen([order(901, 'burger')], [plate(911, 'burger', 0)], 'burger')
    while (!s.waiter!.carrying) s.tick(0.05)
    s.tick(0.05)
    expect(s.cooks[0].dish).toBeNull()
  })
  it('brings more customers, but not on a day off', () => {
    const arrivals = (waiter: 'working' | 'off' | null) => {
      const save = newSave()
      save.waiter = waiter
      save.cooks = ['burger']
      const s = new Shift(save, seeded(5))
      let n = 0
      for (let t = 0; t < 130; t += 0.05) { s.tick(0.05); n += s.drain().filter(e => e.type === 'orderIn').length; s.orders = s.orders.slice(-1) }
      return n
    }
    expect(arrivals('working')).toBeGreaterThan(arrivals(null))
    expect(arrivals('off')).toBe(arrivals(null))
    const off = newSave()
    off.waiter = 'off'
    off.cooks = ['burger']
    expect(new Shift(off).waiter).toBeNull()
  })
})

it('stays home when no cook works', () => {
  const save = newSave()
  save.waiter = 'working'
  for (const cooks of [[], [null], ['farmburger']] as (RecipeId | null)[][]) {
    save.cooks = cooks
    expect(new Shift(save).waiter).toBeNull()
  }
  save.cooks = [null, 'burger']
  expect(new Shift(save).waiter).not.toBeNull()
})

describe('hiring the waiter', () => {
  it('is paid once and allows a day off', () => {
    const save = { ...newSave(), coins: WAITER.price }
    expect(applyAction(save, readAction({ do: 'waiter', waiter: 'off' })!)).toBe(false)
    expect(applyAction(save, readAction({ do: 'hireWaiter' })!)).toBe(false)
    save.cooks = [null]
    expect(applyAction(save, readAction({ do: 'hireWaiter' })!)).toBe(true)
    expect(save).toMatchObject({ coins: 0, waiter: 'working' })
    save.coins = 99999
    expect(hireWaiter(save)).toBe(false)
    expect(applyAction(save, readAction({ do: 'waiter', waiter: 'off' })!)).toBe(true)
    expect(save.waiter).toBe('off')
    expect(readAction({ do: 'waiter', waiter: 'x' })).toBeNull()
  })
  it('survives a round trip, older saves and forged files', () => {
    const save = newSave()
    save.waiter = 'off'
    expect(parseSave(JSON.stringify(save))).toEqual(save)
    const { waiter: _, ...old } = newSave()
    expect(parseSave(JSON.stringify(old))).toEqual(newSave())
    expect(parseSave(JSON.stringify({ ...save, waiter: { x: 1 } }))!.waiter).toBeNull()
  })
  it('does not reach a shared restaurant', () => {
    const shared = found({ name: 'A', look: newSave().look })
    shared.save.coins = 9000
    const rest = new DuoBreak(shared, { together: true, online: true, replaced: false, send() {} }, () => {}, () => {}, () => {})
    rest.receiveAct(1, { do: 'hireWaiter' })
    expect(rest.act({ do: 'hireWaiter' })).toBe(false)
    expect(shared.save).toMatchObject({ coins: 9000, waiter: null })
    expect(readCopy({ save: { ...shared.save, waiter: 'working' } })!.save.waiter).toBeNull()
  })
})
